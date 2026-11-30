// Draws one named animation per project.
//
// These are NOT arihantdeva.com's engineering plates any more. Those label every
// box, callout and dimension, which is unreadable at the size a README renders
// them, and the callout primitive carried a real collision bug. Each project now
// gets a single named motion instead: the idea of the system as movement, on one
// shared grid and palette, at one shared frame size.
//
// The two fonts are loaded once from the subset cache that render.mjs already
// maintains, so a plate costs its geometry plus two small embedded faces rather
// than a face per weight.

import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

import { MOTIFS, STYLE, DEFS, motifBody } from "./motif.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(FONT_DIR, ".cache");

const BG = "#0B0604";

const FACES = [
  { file: "JetBrainsMono-Medium.ttf", family: "JetBrains Mono", weight: 500 },
];

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ── font subsetting ────────────────────────────────────────────────────── */

// Every plate draws its name only, so the subset is the union of the names plus
// the few glyphs used for decoration. One face serves all of them.
function nameChars() {
  const chars = new Set();
  for (const { name } of Object.values(MOTIFS)) {
    for (const ch of name) chars.add(ch);
  }
  return chars;
}

function digest(chars) {
  let hash = 7;
  for (const ch of [...chars].sort()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return [...chars].sort().join("").length + "-" + hash.toString(36);
}

function ensureSubset(face, chars) {
  mkdirSync(CACHE, { recursive: true });
  const stem = face.file.replace(/\.ttf$/, "");
  const out = join(CACHE, `${stem}-${digest(chars)}.ttf`);
  if (existsSync(out)) return out;

  const manifest = join(CACHE, "motif-jobs.json");
  writeFileSync(
    manifest,
    JSON.stringify([
      {
        src: join(FONT_DIR, face.file),
        out,
        unicode: [...chars].map((c) => c.codePointAt(0)),
      },
    ])
  );
  execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
    stdio: "inherit",
  });
  return out;
}

function faceCSS(chars) {
  return FACES.map((face) => {
    const out = ensureSubset(face, chars);
    const b64 = readFileSync(out).toString("base64");
    return `@font-face{font-family:'${face.family}';font-weight:${face.weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
  }).join("\n");
}

/* ── main ───────────────────────────────────────────────────────────────── */

const chars = nameChars();
const faces = faceCSS(chars);

mkdirSync(ASSETS, { recursive: true });
let total = 0;

for (const [id, m] of Object.entries(MOTIFS)) {
  const { W, H, body } = motifBody(id);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(
    m.name
  )}: ${esc(m.anim)}">
<title>${esc(m.name)}: ${esc(m.anim)}</title>
<style>
${faces}
${STYLE}
</style>
${DEFS}
<rect width="${W}" height="${H}" fill="${BG}"/>
${body}
</svg>`;

  const file = `motif-${id}.svg`;
  writeFileSync(join(ASSETS, file), svg);
  const bytes = Buffer.byteLength(svg);
  total += bytes;
  console.log(`  assets/${file.padEnd(24)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
}

console.log(`  ${"total".padEnd(31)} ${(total / 1024).toFixed(1).padStart(7)} KB`);
