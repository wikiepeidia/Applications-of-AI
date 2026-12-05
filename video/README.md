# Video: AI trong Khoa học Tự nhiên và Kỹ thuật

A ~7-minute narrated video of the deck, made with [HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP rendered to MP4).
The narration text is [../script.md](../script.md); every animation is timed to the words the voice says.

## Layout

| Path | What |
| --- | --- |
| `index.html` | Root: 12 scene hosts, 12 voice clips (timings written by `sync.mjs`) |
| `compositions/sNN.html` | One scene per slide; each has a `/* CUES */` block written by `sync.mjs` |
| `assets/deck.css`, `assets/deck.js` | Shared look (palette, type) and motion helpers (rise, words, photo, focus, transitions, camera float) |
| `assets/voice/` | `slide-NN.mp3` narration and `slide-NN.words.json` word timings |
| `cues.json` | Which spoken phrase triggers which on-screen element, per slide |
| `captions.srt` | Vietnamese subtitles, generated from the word timings |
| `scripts/narrate.py` | Text-to-speech (Microsoft Edge neural voice `vi-VN-HoaiMyNeural`) for each `## Slide N` of the script |
| `scripts/sync.mjs` | Retimes scenes, cues and captions to the voice files |
| `scripts/finish.sh` | After the render: loudness to -16 LUFS and the subtitles as a switchable track (uses the ffmpeg-skill scripts) |

## Rebuild

```bash
python scripts/narrate.py            # all slides (or: python scripts/narrate.py 3 5  for slides 3 and 5)
node scripts/sync.mjs                # scene lengths, cue times, captions
npx hyperframes check                # must print ok
npx hyperframes render -q delivery -o renders/voice-only.mp4
bash scripts/finish.sh renders/voice-only.mp4 "../out/AI trong Khoa học Tự nhiên & Kỹ thuật.mp4"   # -16 LUFS + Vietnamese subtitle track + .srt
```

`narrate.py` needs `pip install edge-tts` and ffmpeg on PATH; the Microsoft service drops connections often, the script retries.
After editing `script.md`, re-run the slides you changed, then `sync.mjs`. If a cue phrase in `cues.json` no longer appears in the new text, `sync.mjs` stops and names it.

## Using a real recording instead of the synthetic voice

`narrate.py` skips any slide that has `recordings/slide-NN.(mp3|wav|m4a)`.
For such a slide, put the audio at `assets/voice/slide-NN.mp3` and its word timings at `assets/voice/slide-NN.words.json`
(`[{"text": "...", "start": 0.12, "end": 0.40}, ...]`, one entry per word of that slide's text in `script.md`),
for example from `npx hyperframes transcribe`, then run `sync.mjs`. This path has not been tried yet.
