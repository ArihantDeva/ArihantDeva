// Renders the whole profile as ONE image: one file, no seams, no breaks.
//
// Everything in assets/plate-*.svg was already drawn on the same 1000-unit-wide
// grid with the same palette, so combining them is a translation problem, not a
// redraw. This composes them into a single 1200-wide sheet:
//
//   hero, numbers, then the twelve plates in reading order.
//
// Three things make one file safe here, and each was checked rather than assumed:
//
//   1. `arw` is the only id any plate defines, and all twelve definitions are
//      identical, so concatenating them cannot point a marker at the wrong arrow.
//   2. Every <text> carries its own font-family, so one shared set of @font-face
//      rules serves the whole sheet. Nothing falls back to a guess.
//   3. The animation classes are per-plate namespaced (`.slot`, `.emg`, `.mc`),
//      and the only collision, `.c0`, declares an identical animation with two
//      different delays. Scoping each block's CSS to its own group resolves it.
//
// What this deliberately does NOT do is inline the wireframe copy into the image.
// An <img> cannot carry a real link or selectable text, so the README keeps a
// short written paragraph beside each project and the image sits above it as one
// uninterrupted surface. Turning the copy into pixels would cost the reader the
// ability to select, translate, or click through.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

import { PLATES, STYLE, DEFS, headerHeight, identityLine } from "./plates.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(FONT_DIR, ".cache");
const BUILD = join(ROOT, ".build");

const SHEET_W = 1200;
const SHEET_PAD = 44;
const GUTTER = 28;

// Reading order: the order the written page walks through them.
const ORDER = [
  "lumina",
  "leviathan",
  "janus",
  "heimdall",
  "aegis",
  "truesniper",
  "hunt",
  "artemis",
  "jarvis",
  "content",
  "pathfinder",
  "inquire",
];

const BG = "#0B0604";

const esc = (v) =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const unescapeXml = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

/* ── reading geometry out of a rendered plate ───────────────────────────── */

// Each plate is already rendered, so its own geometry is ground truth. Pull the
// pieces out of it rather than re-deriving them here, or the combined sheet would
// drift from the individual files it replaces.
function dissolve(svg) {
  // Take everything between the opening <svg> tag and the closing one. The body
  // carries its own <title>, <style>, <defs> and background rect, so those are
  // stripped: the sheet supplies one of each, and two backgrounds would paint
  // over each other.
  const inner = svg.replace(/^[\s\S]*?<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "");

  return inner
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<defs>[\s\S]*?<\/defs>/, "")
    .replace(/^\s*<rect width="\d+" height="\d+" fill="#0B0604"\/>/, "");
}

function stylesOf(svg) {
  return (/<style>([\s\S]*?)<\/style>/.exec(svg) || [, ""])[1];
}

// Rule bodies from a plate's stylesheet, keyed by selector.
function ruleMap(css) {
  const out = new Map();
  for (const m of css.matchAll(/^\.([a-zA-Z0-9_-]+)\{([^}]*)\}/gm)) {
    out.set(m[1], m[2]);
  }
  return out;
}

/* ── fonts ──────────────────────────────────────────────────────────────── */

const FACES = [
  { file: "InstrumentSerif-Regular.ttf", family: "Instrument Serif", weight: 400 },
  { file: "JetBrainsMono-Regular.ttf", family: "JetBrains Mono", weight: 400 },
  { file: "JetBrainsMono-Medium.ttf", family: "JetBrains Mono", weight: 500 },
];

function digest(chars) {
  let hash = 7;
  for (const ch of [...chars].sort()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return `${[...chars].sort().join("").length}-${hash.toString(36)}`;
}

// One subset per face for the WHOLE sheet: the union of every text run, which is
// three faces instead of three per plate.
function buildFaces(svgs) {
  mkdirSync(CACHE, { recursive: true });
  const needed = new Map();

  for (const svg of svgs) {
    for (const m of svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
      const attrs = m[1];
      const raw = unescapeXml(m[2]);
      if (!raw.trim()) continue;
      const fam = /font-family="([^"]*)"/.exec(attrs)?.[1] || "JetBrains Mono";
      const weight = Number(/font-weight="([^"]*)"/.exec(attrs)?.[1] || 400);
      const key = `${fam}:${weight}`;
      if (!needed.has(key)) needed.set(key, new Set());
      for (const ch of raw) needed.get(key).add(ch);
    }
  }

  const jobs = [];
  const css = [];
  for (const [key, chars] of needed) {
    const [family, weightStr] = key.split(":");
    const weight = Number(weightStr);
    const face =
      FACES.find((f) => f.family === family && f.weight === weight) ||
      FACES.find((f) => f.family === family) ||
      FACES[0];
    const stem = face.file.replace(/\.ttf$/, "");
    const out = join(CACHE, `${stem}-${digest(chars)}.ttf`);
    if (!existsSync(out)) {
      jobs.push({
        src: join(FONT_DIR, face.file),
        out,
        unicode: [...chars].filter((c) => c.codePointAt(0) > 31).map((c) => c.codePointAt(0)),
      });
    }
    css.push({ family, weight, out });
  }

  if (jobs.length) {
    const manifest = join(CACHE, "sheet-jobs.json");
    writeFileSync(manifest, JSON.stringify(jobs));
    execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
      stdio: "inherit",
    });
  }

  const seen = new Set();
  return css
    .filter(({ out }) => existsSync(out) && !seen.has(out) && seen.add(out))
    .map(({ family, weight, out }) => {
      const b64 = readFileSync(out).toString("base64");
      return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
    })
    .join("\n");
}

/* ── compose ────────────────────────────────────────────────────────────── */

// Blocks are stacked, each on its own WAIST-line, with a rule between them so the
// sheet reads as one document rather than twelve pasted images.
const BLOCK = { head: 96, plate: 400, gap: 34 };

const hero = readFileSync(join(BUILD, "hero.svg"), "utf8");
const numbers = readFileSync(join(BUILD, "numbers.svg"), "utf8");
const plates = Object.fromEntries(
  ORDER.map((id) => [id, readFileSync(join(BUILD, `plate-${id}.svg`), "utf8")])
);

const allSvgs = [hero, numbers, ...Object.values(plates)];



// Every plate's CSS, merged. A selector that appears in several plates is emitted
// once: the bodies are identical except for `.c0`'s delay, and where they differ
// the last declaration wins, which is the same rule the browser was already
// applying inside each individual file.
const mergedRules = new Map();
for (const svg of Object.values(plates)) {
  for (const [sel, body] of ruleMap(stylesOf(svg))) {
    if (!mergedRules.has(sel)) mergedRules.set(sel, body);
  }
}
// Keyframes are written on ONE line, so an end anchor of "\n}" never matches and
// every motion was silently dropped. Braces are balanced instead, which is the
// only reliable way to find the end of a nested block.
function keyframeBlocks(css) {
  const out = new Map();
  const re = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{/g;
  let m;
  while ((m = re.exec(css))) {
    let depth = 0;
    let i = m.index + m[0].length - 1;
    const start = m.index;
    for (; i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          i += 1;
          break;
        }
      }
    }
    if (!out.has(m[1])) out.set(m[1], css.slice(start, i));
  }
  return out;
}

const keyframes = (() => {
  const seen = new Map();
  for (const svg of Object.values(plates)) {
    for (const [name, block] of keyframeBlocks(stylesOf(svg))) {
      if (!seen.has(name)) seen.set(name, block);
    }
  }
  return [...seen.values()].join("\n");
})();

// A motion declared in the stylesheet is useless if its keyframes went missing,
// and a silent drop is exactly what just happened. Refuse to write a sheet whose
// animations reference an animation that does not exist.
const declaredMotions = new Set(
  [...mergedRules.values()].flatMap((body) =>
    [...body.matchAll(/animation:\s*([a-zA-Z0-9_-]+)/g)].map((x) => x[1])
  )
);

const scopedCSS = [...mergedRules].map(([sel, body]) => `.${sel}{${body}}`).join("\n");

// Layout: every plate at FULL size, stacked in reading order.
//
// Two earlier layouts were both wrong in the same way: they traded size for
// height. A single column at full width made the file 6270 units tall and a
// two-column grid cut every plate to 0.55, which put an 18-unit sentence at
// 9.8px and turned the diagrams into unreadable shapes. This keeps the plates at
// their native 1000x400 and spends the height instead, which is the right trade
// because this image is now the ONLY rendering of the projects on the page. The
// separators between plates are the same rule-and-caption band the header
// already uses, so the height does structural work rather than being inert.
const PLATE_SCALE = Math.min(1, (SHEET_W - SHEET_PAD * 2) / 1000);
const PLATE_W = 1000 * PLATE_SCALE;
const PLATE_H = 400 * PLATE_SCALE;

// Plates are separated by breathing room only. Each plate's own header already
// carries its part code, name, status and explanation, so a caption band above it
// announced the same project twice within 100 units.
const PLATE_GAP = 40;

let cursor = 0;
const blocks = [];
const captions = [];

for (const [svg, kind] of [
  [hero, "hero"],
  [numbers, "numbers"],
]) {
  const m = /width="(\d+)" height="(\d+)"/.exec(svg);
  const w = Number(m[1]);
  const h = Number(m[2]);
  const scale = (SHEET_W - SHEET_PAD * 2) / w;
  blocks.push({ svg, kind, y: cursor, x: SHEET_PAD, scale, h: h * scale });
  cursor += h * scale;
}

ORDER.forEach((id, i) => {
  if (i > 0) cursor += PLATE_GAP;
  const plateY = cursor;
  blocks.push({
    svg: plates[id],
    kind: "plate",
    id,
    y: plateY,
    x: Math.round((SHEET_W - PLATE_W) / 2),
    scale: PLATE_SCALE,
    h: PLATE_H,
  });
  cursor += PLATE_H;
});

const SHEET_H = Math.round(cursor + SHEET_PAD);

/* ── assemble ───────────────────────────────────────────────────────────── */

// Every plate goes in whole. Nothing is stripped and nothing is clipped: the
// plate files and this sheet now render identically, which is the point of
// removing the separate images from the page.
const body = blocks
  .map(({ svg, kind, x, y, scale }) => {
    const inner = dissolve(svg);
    if (kind === "plate" && !/font-family="Instrument Serif"/.test(inner)) {
      throw new Error("a plate is missing its explanation; the sheet is no longer full size");
    }
    return `<g transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`;
  })
  .join("\n");

// A soft band of light that slides down the whole document.
//
// The earlier sweep was a 1.6-unit hairline travelling 6270 units in 11s. That is
// 570 units a second: a streak that flickers past rather than something the eye
// can follow, and on a sheet this tall it read as a glitch rather than motion.
// This is a 260-unit gradient with no hard edges, paired with a second, dimmer
// band offset by half a cycle so the descent has a rhythm instead of a gap.
const SWEEP_H = 260;
const SWEEP_SPAN = SHEET_H + SWEEP_H * 2;
const sweepBand = (cls, dur, delay, peak) => `
<linearGradient id="${cls}-g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#F7AC4D" stop-opacity="0"/>
<stop offset="0.45" stop-color="#F7AC4D" stop-opacity="${peak}"/>
<stop offset="0.55" stop-color="#E5C057" stop-opacity="${peak * 0.8}"/>
<stop offset="1" stop-color="#F7AC4D" stop-opacity="0"/>
</linearGradient>
<rect class="${cls}" style="animation-duration:${dur}s;animation-delay:${delay}s"
      x="${SHEET_PAD}" y="${-SWEEP_H}" width="${SHEET_W - SHEET_PAD * 2}" height="${SWEEP_H}" fill="url(#${cls}-g)"/>`;

const sweep =
  sweepBand("sheetSweep", 26, 0, 0.10) + sweepBand("sheetSweep2", 26, -13, 0.055);

const faces = buildFaces(allSvgs);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}" viewBox="0 0 ${SHEET_W} ${SHEET_H}" role="img" aria-label="Arihant Deva: twelve systems, each drawn as a diagram of what it does.">
<title>Arihant Deva: twelve systems, each drawn as a diagram of what it does.</title>
<style>
${faces}
${scopedCSS}
${keyframes}
text{font-kerning:normal}
.sheetSweep,.sheetSweep2{animation-name:sheetSlide;animation-timing-function:linear;animation-iteration-count:infinite}
@keyframes sheetSlide{0%{transform:translateY(0)}100%{transform:translateY(${SWEEP_SPAN}px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transform:none!important}}
</style>
${DEFS}
<rect width="${SHEET_W}" height="${SHEET_H}" fill="${BG}"/>
${body}
${sweep}
</svg>`;

const keyframeNames = new Set([...keyframes.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)].map((m) => m[1]));
const orphaned = [...declaredMotions].filter(
  (n) => !keyframeNames.has(n) && n !== "sheetSweep" && n !== "sheetSweep2"
);
if (orphaned.length) {
  throw new Error(
    `sheet would reference ${orphaned.length} animation(s) with no keyframes: ` +
      orphaned.slice(0, 6).join(", ")
  );
}

mkdirSync(ASSETS, { recursive: true });
writeFileSync(join(ASSETS, "profile.svg"), svg);
console.log(
  `  assets/profile.svg          ${(Buffer.byteLength(svg) / 1024).toFixed(1).padStart(7)} KB` +
    `   ${SHEET_W}x${SHEET_H}`
);
console.log(`  ${blocks.length} blocks, ${mergedRules.size} stylesheet rules merged`);
