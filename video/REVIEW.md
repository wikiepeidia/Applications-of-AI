# Review — 2026-12-05

`hyperframes check`: ok (lint, runtime, layout, motion, contrast, craft). Remaining info items are intended: the Ken Burns photos overflow their frames, and the cover eyebrow overlaps itself across the s01 → s02 swap because both scenes show it.

Looked at: the review sheets (scene starts and middles, every seam ±0.2 s, phone width) and each scene's finished state just before it leaves (19.1, 46.6, 91.3, 117.4, 168.5, 199.1, 238.5, 264.3, 303.1, 337.1, 380.4, 389.8, 400.8 s).

Fixed in this pass
- P1 · 13 stretches of 3.4–7.5 s with nothing moving while the voice explains → a camera float on every scene (`Deck.camera`: 5 × 4 px ellipse, 23 s period, scale 1.011–1.021), driven by film time so overlapping scenes stay aligned at every seam.
- P1 · s12 · the takeaway line was on screen 3.7 s for 17 words → it now holds about 5.8 s after its last word before the closing card.
- P1 · eyebrows, labels, s09 English terms and s11 chips under the 28 px floor → raised to 28 px; s11 chips widened to fit. The running footer (folio, page number) is marked `data-layout-ignore`.
- P0 · s06 lint error (template-literal selectors) → selectors built from elements.
- P0 · s10/s11 footer overlap error at the swap → footer ignored by the layout audit (it is the same footer in both scenes).

Not changed
- Frame 0 is black (the film fades in from black). Fine for a class video; a platform thumbnail would be black.
- Audio was measured, not heard.
