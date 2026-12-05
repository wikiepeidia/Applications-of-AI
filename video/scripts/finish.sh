#!/usr/bin/env bash
# Finish a render with ffmpeg-skill: loudness to -16 LUFS / -1 dBTP (video stream copied),
# then the Vietnamese subtitles from captions.srt as a switchable track.
# Usage (from video/): scripts/finish.sh renders/voice-only.mp4 "../out/AI trong Khoa học Tự nhiên & Kỹ thuật.mp4"
set -euo pipefail
FF="${FFMPEG_SKILL:-$HOME/.claude/skills/ffmpeg-skill/scripts}"
in="$1"; out="$2"
tmp="renders/.finish"; mkdir -p "$tmp"
python "$FF/loudness.py" "$in" -I -16 --tp -1 -o "$tmp/loud.mp4" --overwrite
python "$FF/caption.py" "$tmp/loud.mp4" --mode mux --srt "captions.srt:vie" -o "$out" --overwrite
# caption.py wraps and lengthens short cues; the sidecar .srt is the same text as the embedded track
mv -f "${out%.*}_adjusted.srt" "${out%.*}.srt"
rm -rf "$tmp"
