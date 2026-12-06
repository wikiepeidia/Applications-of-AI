"""Turn one full narration recording into the per-slide voice files the video is timed to.

  python scripts/recording.py recordings/take2.clean.wav recordings/take2.asr.json

The ASR file is faster-whisper word timings ([{text, start, end, p}], large-v3, language vi) of the
same recording. Its words are aligned to script.md, so the timings land on the script's own words
(the captions keep the script's spelling) and each `## Slide N` section becomes its own clip.
Nothing is cut from the take: check the alignment report for real slips before using a new recording.
Writes assets/voice/slide-NN.mp3 + slide-NN.words.json, replacing the synthetic voice; then run sync.mjs.
"""
import difflib, json, re, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "voice"
SR = 44100
HEAD, TAIL, FADE = 0.20, 0.45, 0.012  # kept before the first / after the last word of a slide; edge fade

norm = lambda w: re.sub(r"[^\w]", "", unicodedata.normalize("NFC", w).lower())


def script_words():
    secs = re.split(r"^## Slide (\d+).*$", (ROOT.parent / "script.md").read_text(encoding="utf-8"), flags=re.M)
    return [(int(secs[i]), w) for i in range(1, len(secs), 2) for w in secs[i + 1].split() if norm(w)]


def quietest(x, t, span=0.15):
    """Move a cut to the quietest 10 ms around t, so it never lands inside a syllable."""
    w = int(0.01 * SR)
    a, b = max(0, int((t - span) * SR)), min(len(x) - w, int((t + span) * SR))
    if b <= a:
        return t
    e = np.convolve(x[a:b + w] ** 2, np.ones(w), "valid")
    return (a + int(np.argmin(e)) + w // 2) / SR


def main(rec, asr):
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", rec, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                                     capture_output=True, check=True).stdout, np.float32)
    script = script_words()
    S = [norm(w) for _, w in script]
    R = [(norm(p), w["start"], w["end"]) for w in json.loads(Path(asr).read_text(encoding="utf-8")) for p in w["text"].split() if norm(p)]
    sm = difflib.SequenceMatcher(None, S, [r[0] for r in R], autojunk=False)
    m = {blk.a + k: blk.b + k for blk in sm.get_matching_blocks() for k in range(blk.size)}
    print(f"{len(m)}/{len(S)} script words heard in the recording")
    assert len(m) > 0.9 * len(S), f"only {len(m)}/{len(S)} script words found in the recording: wrong file?"

    # every script word gets a time: its recognised word, else spread between its timed neighbours
    t = [None] * len(S)
    for i, j in m.items():
        t[i] = [R[j][1], R[j][2]]
    known = [i for i in range(len(S)) if t[i]]
    for i in range(len(S)):
        if t[i] is None:
            lo = max((k for k in known if k < i), default=None)
            hi = min((k for k in known if k > i), default=None)
            a = t[lo][1] if lo is not None else t[hi][0] - 0.3
            b = t[hi][0] if hi is not None else t[lo][1] + 0.3
            n = (hi if hi is not None else len(S)) - (lo if lo is not None else -1)
            p = i - (lo if lo is not None else -1)
            t[i] = [a + (b - a) * (p - 1) / n, a + (b - a) * p / n]

    slides = sorted({s for s, _ in script})
    idx = {s: [i for i, (k, _) in enumerate(script) if k == s] for s in slides}
    OUT.mkdir(parents=True, exist_ok=True)
    for n, s in enumerate(slides):
        first, last = idx[s][0], idx[s][-1]
        a = quietest(x, t[first][0] - HEAD, 0.1)
        # words said after the slide's last script word (an ad-libbed "từ mọi người") stay in its clip
        nxt = t[idx[slides[n + 1]][0]][0] if n + 1 < len(slides) else float("inf")
        spoken = max([t[last][1]] + [r[2] for r in R if t[last][1] < r[1] < nxt])
        b = quietest(x, spoken + TAIL, 0.1)
        if n + 1 < len(slides):
            b = min(b, nxt - 0.05)
        clip = x[int(a * SR):int(b * SR)].copy()
        f = int(FADE * SR)
        clip[:f] *= np.linspace(0, 1, f); clip[-f:] *= np.linspace(1, 0, f)
        shift = lambda v: v - a
        words = [{"text": script[i][1], "start": round(max(0.0, shift(t[i][0])), 3), "end": round(max(0.0, shift(t[i][1])), 3)} for i in idx[s]]
        assert all(w["start"] <= w["end"] for w in words) and words[-1]["end"] <= len(clip) / SR + 0.05 and b <= len(x) / SR, f"slide {s}: timings out of the clip"
        mp3 = OUT / f"slide-{s:02d}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-c:a", "libmp3lame", "-b:a", "128k", str(mp3)], input=clip.tobytes(), check=True)
        (OUT / f"slide-{s:02d}.words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
        print(f"slide {s:02d}: {len(clip) / SR:.1f} s, {len(words)} words")


if __name__ == "__main__":
    main(*sys.argv[1:3])
