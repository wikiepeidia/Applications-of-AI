// Retime the film to its narration: run after scripts/narrate.py (or after replacing a voice file).
//   node scripts/sync.mjs
// For each slide it reads assets/voice/slide-NN.mp3 + .words.json and cues.json, then rewrites:
//   - the CUE block in compositions/sNN.html (when each element appears, seconds from scene start)
//   - the scene hosts and voice clips in index.html (data-start / data-duration) and the root duration
//   - captions.srt (Vietnamese subtitles for the whole film)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(ROOT, "cues.json"), "utf8"));
const FPS = 30;
const frame = (t) => Math.round(t * FPS) / FPS;
const r3 = (t) => Math.round(t * 1000) / 1000;
const norm = (s) => s.normalize("NFC").toLowerCase().replace(/[.,;:!?–—"“”()]/g, " ").split(/\s+/).filter(Boolean);

function duration(file) {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }));
}

function find(words, phrase, slide) {
  const want = norm(phrase);
  const toks = words.map((w) => norm(w.text).join(" "));
  for (let i = 0; i + want.length <= toks.length; i++) {
    if (want.every((p, k) => toks[i + k] === p)) return words[i].start;
  }
  throw new Error(`slide ${slide}: cue phrase "${phrase}" not found in the narration`);
}

const ids = Object.keys(cfg.slides).map(Number).sort((a, b) => a - b);
let index = readFileSync(join(ROOT, "index.html"), "utf8");
let t = 0;
const srt = [];

function setAttr(html, id, attrs) {
  const re = new RegExp(`<[a-z]+[^>]*\\sid="${id}"[^>]*>`);
  const tag = html.match(re);
  if (!tag) throw new Error(`index.html has no element with id="${id}"`);
  let out = tag[0];
  for (const [k, v] of Object.entries(attrs)) {
    out = out.includes(` ${k}="`) ? out.replace(new RegExp(` ${k}="[^"]*"`), ` ${k}="${v}"`) : out.replace(/>$/, ` ${k}="${v}">`);
  }
  return html.replace(tag[0], out);
}

for (const n of ids) {
  const { id, cues } = cfg.slides[n];
  const nn = String(n).padStart(2, "0");
  const words = JSON.parse(readFileSync(join(ROOT, `assets/voice/slide-${nn}.words.json`), "utf8"));
  const vo = duration(join(ROOT, `assets/voice/slide-${nn}.mp3`));
  const dur = r3(frame(cfg.lead + vo + (n === ids.at(-1) ? cfg.lastTail : cfg.tail)));
  const CUE = {};
  for (const [name, phrase] of Object.entries(cues)) CUE[name] = r3(Math.max(0.3, cfg.lead + find(words, phrase, n) - cfg.early));

  const file = join(ROOT, `compositions/${id}.html`);
  const src = readFileSync(file, "utf8");
  const block = `/* CUES */ const CUE = ${JSON.stringify(CUE)}; const DUR = ${dur}; const VO_END = ${r3(cfg.lead + vo)}; const T0 = ${r3(t)}; /* /CUES */`;
  if (!/\/\* CUES \*\/.*\/\* \/CUES \*\//.test(src)) throw new Error(`${id}.html has no /* CUES */ block`);
  writeFileSync(file, src.replace(/\/\* CUES \*\/.*\/\* \/CUES \*\//, block));

  // scenes overlap by cfg.overlap: the next one arrives on top (z-index) while this one ends
  index = setAttr(index, id, { "data-start": r3(t), "data-duration": dur, "data-track-index": (n - 1) % 2, style: `z-index: ${n}` });
  index = setAttr(index, `vo-${id}`, { "data-start": r3(t + cfg.lead), "data-duration": r3(vo) });

  // subtitles: break at punctuation or after 8 words
  let group = [];
  const flush = () => {
    if (!group.length) return;
    srt.push({ a: t + cfg.lead + group[0].start, b: t + cfg.lead + group.at(-1).end + 0.25, text: group.map((w) => w.text).join(" ") });
    group = [];
  };
  for (const w of words) {
    group.push(w);
    if (/[.,;:!?]$/.test(w.text) || group.length >= 8) flush();
  }
  flush();
  console.log(`${id}: start ${r3(t)} s, ${dur} s, ${Object.keys(CUE).length} cues`);
  t = r3(t + dur - (n === ids.at(-1) ? 0 : cfg.overlap));
}

index = setAttr(index, "root", { "data-duration": r3(t) });
writeFileSync(join(ROOT, "index.html"), index);

const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const p = (v, w = 2) => String(v).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
for (let i = 0; i < srt.length - 1; i++) srt[i].b = Math.min(srt[i].b, srt[i + 1].a - 0.01);
writeFileSync(join(ROOT, "captions.srt"), srt.map((c, i) => `${i + 1}\n${stamp(c.a)} --> ${stamp(c.b)}\n${c.text}\n`).join("\n"));
console.log(`total ${r3(t)} s (${Math.floor(t / 60)} min ${Math.round(t % 60)} s), ${srt.length} subtitles`);
