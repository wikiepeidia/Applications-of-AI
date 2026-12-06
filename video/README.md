# Video: AI trong Khoa học Tự nhiên và Kỹ thuật

A ~7-minute narrated video of the deck, made with [HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP rendered to MP4).
The voice is Lê Hoàng Mai's recording ([../audios/](../audios/), take 2) of [../script.md](../script.md); every animation is timed to the words she says.

## Layout

| Path | What |
| --- | --- |
| `index.html` | Root: 12 scene hosts, 12 voice clips (timings written by `sync.mjs`) |
| `compositions/sNN.html` | One scene per slide; each has a `/* CUES */` block written by `sync.mjs` |
| `assets/deck.css`, `assets/deck.js` | Shared look (palette, type) and motion helpers (rise, words, photo, focus, transitions, camera float) |
| `assets/voice/` | `slide-NN.mp3` narration and `slide-NN.words.json` word timings |
| `cues.json` | Which spoken phrase triggers which on-screen element, per slide |
| `captions.srt` | Vietnamese subtitles, generated from the word timings |
| `scripts/recording.py` | Splits the full recording into the per-slide voice files, word-timed to the script |
| `recordings/take2.asr.json` | Word timings of take 2 (faster-whisper large-v3, Vietnamese) |
| `scripts/narrate.py` | Fallback only: text-to-speech (Microsoft Edge neural voice `vi-VN-HoaiMyNeural`) for each `## Slide N` of the script |
| `scripts/sync.mjs` | Retimes scenes, cues and captions to the voice files |
| `scripts/finish.sh` | After the render: loudness to -16 LUFS and the subtitles as a switchable track (uses the ffmpeg-skill scripts) |

## Rebuild

```bash
curl -sfLo assets/rnnoise/sh.rnnn --create-dirs https://raw.githubusercontent.com/richardpl/arnndn-models/master/sh.rnnn
ffmpeg -i ../audios/*"2).m4a" -af "highpass=f=80,aresample=48000,arnndn=m=assets/rnnoise/sh.rnnn,aresample=44100" recordings/take2.dn.wav
python ~/.claude/skills/ffmpeg-skill/scripts/audio.py recordings/take2.dn.wav --voice light -o recordings/take2.clean.wav
python scripts/recording.py recordings/take2.clean.wav recordings/take2.asr.json   # assets/voice/slide-NN.*
node scripts/sync.mjs                # scene lengths, cue times, captions
npx hyperframes check                # must print ok
npx hyperframes render -q delivery -o renders/mai-take2.mp4
bash scripts/finish.sh renders/mai-take2.mp4 "../out/AI trong Khoa học Tự nhiên & Kỹ thuật.mp4"   # -16 LUFS + Vietnamese subtitle track + .srt
```

The take's file name is stored in decomposed Unicode, so a typed name may not match it: the glob above avoids that. Noise: RNNoise (ffmpeg `arnndn`, model `sh`) takes the room noise in the pauses from about -42 to -65 dBFS; ffmpeg-skill's `--voice light` then adds gentle compression. Neither changes the timing, so the word timings stay valid. The model file is downloaded, not committed.
`recording.py` aligns the transcript to `script.md` and prints how many script words it found (take 2: 1096 of 1142; the rest are words the recogniser misheard, like "AlphaFold").
It cuts nothing from the take. If `script.md` changes, the recording no longer matches it: record again, transcribe the new take, and re-run.

## Synthetic voice (fallback)

`python scripts/narrate.py` overwrites `assets/voice/` with the Microsoft voice `vi-VN-HoaiMyNeural` (`pip install edge-tts`; the service drops connections often, the script retries).
If a cue phrase in `cues.json` no longer appears in the text, `sync.mjs` stops and names it.
