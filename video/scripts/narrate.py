"""Make the narration: one voice file and one word-timing file per slide, from ../script.md.

    python scripts/narrate.py            # all slides
    python scripts/narrate.py 3 5        # only slides 3 and 5

Writes assets/voice/slide-NN.mp3 and assets/voice/slide-NN.words.json ([{text, start, end}] in seconds),
then run `node scripts/sync.mjs` to retime the scenes.
A real recording wins: put recordings/slide-NN.mp3 (or .wav/.m4a) here and that slide is skipped (see README.md).
Needs: pip install edge-tts, and ffmpeg on PATH. The voice is Microsoft's vi-VN-HoaiMyNeural, synthesised online.

The service gives sentence timings only for Vietnamese, so word times are estimated: each sentence is split
into clauses at its commas, each clause is pinned to the pauses ffmpeg hears, and the syllables inside a
clause share its time (Vietnamese is syllable-timed, so this lands within about 0.2 s).
"""
import asyncio
import json
import re
import subprocess
import sys
from pathlib import Path

import edge_tts

VOICE = "vi-VN-HoaiMyNeural"
RATE = "-10%"  # slower than default: a classroom, not an ad
PAUSE = 0.35  # extra breath between sentences, seconds
SR = 24000  # the service's sample rate
ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT.parent / "script.md"
OUT = ROOT / "assets" / "voice"
REC = ROOT / "recordings"


def sections():
    text = SCRIPT.read_text(encoding="utf-8")
    parts = re.split(r"^## Slide (\d+)\b.*$", text, flags=re.M)
    found = {int(n): body.strip() for n, body in zip(parts[1::2], parts[2::2])}
    assert sorted(found) == list(range(1, 13)), f"script.md must have slides 1-12, got {sorted(found)}"
    return found


async def synth(text):
    for attempt in range(12):  # the free service drops connections at random; retrying always got through
        try:
            audio, sentences = bytearray(), []
            async for c in edge_tts.Communicate(text, VOICE, rate=RATE).stream():
                if c["type"] == "audio":
                    audio += c["data"]
                elif c["type"] == "SentenceBoundary":
                    sentences.append((c["offset"] / 1e7, c["duration"] / 1e7, c["text"]))
            return bytes(audio), sentences
        except edge_tts.exceptions.EdgeTTSException as e:
            print(f"  retry {attempt + 1}: {type(e).__name__}")
            await asyncio.sleep(2 + attempt)
    raise SystemExit("edge-tts kept failing; try again later")


def silences(path):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"],
                         capture_output=True, text=True, encoding="utf-8").stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(starts, ends))


def spread(tokens, t0, t1):
    weights = [1 + 0.1 * len(tok) for tok in tokens]
    total, t, out = sum(weights), t0, []
    for tok, w in zip(tokens, weights):
        dt = (t1 - t0) * w / total
        out.append({"text": tok, "start": round(t, 3), "end": round(t + dt, 3)})
        t += dt
    return out


def words_for(sentences, quiet):
    words = []
    for s, d, text in sentences:
        e = s + d
        # trim the silence at either edge of the sentence span
        for a, b in quiet:
            if a <= s + 0.05 < b: s = b
            if a < e - 0.05 <= b: e = a
        clauses, cur = [], []
        for tok in text.split():
            cur.append(tok)
            if tok[-1] in ",;:":
                clauses.append(cur); cur = []
        if cur: clauses.append(cur)
        inner = [(a, b) for a, b in quiet if s + 0.2 < a and b < e - 0.1]
        if len(inner) == len(clauses) - 1:
            edges = [s] + [x for pair in inner for x in pair] + [e]
            for k, cl in enumerate(clauses):
                words += spread(cl, edges[2 * k], edges[2 * k + 1])
        else:
            words += spread([t for cl in clauses for t in cl], s, e)
    return words


def breathe(mp3, sentences, quiet):
    """Lengthen the pause between sentences by PAUSE seconds, cutting in the middle of each pause.
    Rewrites mp3 in place and returns the cut times (on the original clock)."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(mp3), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    cuts = []
    for s, _, _ in sentences[1:]:
        gap = next(((a + b) / 2 for a, b in quiet if a <= s <= b), s)
        cuts.append(gap)
    out, prev = bytearray(), 0
    for c in cuts:
        i = int(c * SR) * 2
        out += raw[prev:i] + bytes(int(PAUSE * SR) * 2)
        prev = i
    out += raw[prev:]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ac", "1", "-ar", str(SR), "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "96k", str(mp3)], input=bytes(out), check=True)
    return cuts


async def main(only):
    OUT.mkdir(parents=True, exist_ok=True)
    for n, text in sections().items():
        if only and n not in only:
            continue
        if any(REC.glob(f"slide-{n:02d}.*")):
            print(f"slide {n:02d}: recording found, skipped")
            continue
        audio, sentences = await synth(text)
        assert sentences, f"slide {n}: no sentence timings came back"
        mp3 = OUT / f"slide-{n:02d}.mp3"
        mp3.write_bytes(audio)
        quiet = silences(mp3)
        words = words_for(sentences, quiet)
        cuts = breathe(mp3, sentences, quiet)
        for w in words:
            shift = PAUSE * sum(c <= w["start"] for c in cuts)
            w["start"], w["end"] = round(w["start"] + shift, 3), round(w["end"] + shift, 3)
        assert len(words) == len(text.split()), f"slide {n}: {len(words)} timed words for {len(text.split())} in the script"
        (OUT / f"slide-{n:02d}.words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
        print(f"slide {n:02d}: {len(sentences)} sentences, {len(words)} words, {words[-1]['end']:.1f} s")


if __name__ == "__main__":
    asyncio.run(main({int(a) for a in sys.argv[1:]}))
