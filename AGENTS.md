# Applications of AI — presentation project

Coursework: pick one field and make a **slide deck + narrated video** on applications of AI and digital technology in that field.
Fields (see [README.md](README.md)): natural science & engineering, social science/humanities/arts, languages & education, economics & law, health & life sciences.
Current draft: natural science & engineering, in `Ứng dụng AI.docx` (the source outline; do not overwrite it).

## Rules
- Content language is **Vietnamese**. Keep full diacritics; before building a whole deck or video, render one slide/frame and check that Vietnamese text displays correctly (fonts, line breaks, captions).
- The audience is a teacher grading a student presentation: clear, visually clean, little text per slide, one idea per slide. The owner's sister wants it **beautiful**: prefer strong layout, consistent palette, real visuals over bullet walls.
- Facts come from the docx outline. Do not invent statistics, names or citations; if a number is needed, flag it for the user to verify.
- Generated outputs go in `out/` (gitignored). Keep sources (outline, scripts, slide source) at the repo root or in clearly named folders.

## Pipeline
1. Outline: the docx -> slide-by-slide outline with a short narration script per slide.
2. Slides: `slides` / `slideshow` skills (HTML), or the pptx skill if a `.pptx` is required; Canva (connector) is the pick for prettiest design.
3. Video: record/render slides with narration, then edit with `ffmpeg-skill` (cuts, Vietnamese SRT captions, music ducking, export) or `hyperframes` (HTML-to-video animation).

## Skills
Skills are installed locally, not committed: `.claude/skills/` (Claude) and `.agents/skills/` (Codex, Gemini). Video skills (`ffmpeg-skill`, `hyperframes`, `media-use`) are global.
Use the matching skill instead of improvising when the task is slides or video.

## Git
- Commit instructions, sources and outline only; never skills, secrets or large renders (`.gitignore` covers them).
- Every commit message must end with a blank line followed by `Co-authored-by:` trailers (GitHub syntax): `chuchoagaran` first, then the other members of group 32, then the AI co-author trailer(s):
  ```text
  Co-authored-by: chuchoagaran <halinhp2008@gmail.com>
  Co-authored-by: Lê Gia Long <26090224@vnu.edu.vn>
  Co-authored-by: Trần Khánh Ly <26090225@vnu.edu.vn>
  Co-authored-by: Lê Hoàng Mai <26090226@vnu.edu.vn>
  Co-authored-by: Nguyễn Xuân Mai <26090227@vnu.edu.vn>
  ```
  Followed by the AI's `Co-authored-by: <Name> <email>` trailer.
