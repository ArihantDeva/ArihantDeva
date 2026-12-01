// Renders the twelve project plates to assets/plate-<id>.svg.
//
// Geometry comes from scripts/plates.mjs, which draws each project with real
// charting: d3 shapes and scales, a force layout, chord ribbons and a treemap,
// plus simplex noise on a seeded PRNG for the organic signal traces. This file
// only handles what every plate shares: the two embedded fonts, subset per plate
// to the glyphs that plate actually draws, and the write.
//
//   node scripts/render-plates.mjs

import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

import { PLATES, plate } from "./plates.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const BUILD = join(ROOT, ".build");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(FONT_DIR, ".cache");

const FACES = [
  { file: "InstrumentSerif-Regular.ttf", family: "Instrument Serif", weight: 400 },
  { file: "JetBrainsMono-Regular.ttf", family: "JetBrains Mono", weight: 400 },
  { file: "JetBrainsMono-Medium.ttf", family: "JetBrains Mono", weight: 500 },
];

// Entities have to be decoded before the glyphs can be collected: a plate that
// draws a quote emits `&quot;`, and subsetting the six characters of that entity
// instead of the quote glyph produces tofu.
function unescapeXml(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

// Which family and weight each run of text asks for, read back off the markup
// rather than guessed, so a plate that grows a serif line subsets the serif.
function glyphsByFace(svg) {
  const out = new Map();
  for (const m of svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
    const attrs = m[1];
    const raw = unescapeXml(m[2]);
    if (!raw.trim()) continue;
    const fam = /font-family="([^"]*)"/.exec(attrs)?.[1] || "JetBrains Mono";
    const weight = Number(/font-weight="([^"]*)"/.exec(attrs)?.[1] || 400);
    const key = `${fam}:${weight}`;
    if (!out.has(key)) out.set(key, new Set());
    for (const ch of raw) out.get(key).add(ch);
  }
  return out;
}

function digest(chars) {
  let hash = 7;
  for (const ch of [...chars].sort()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return `${[...chars].sort().join("").length}-${hash.toString(36)}`;
}

// One subset per (face, glyph-set), so two plates drawing the same characters
// share a file on disk and get it back from cache.
function subsetPath(face, chars) {
  const stem = face.file.replace(/\.ttf$/, "");
  return join(CACHE, `${stem}-${digest(chars)}.ttf`);
}

function faceFor(family, weight) {
  return (
    FACES.find((f) => f.family === family && f.weight === weight) ||
    FACES.find((f) => f.family === family) ||
    FACES[0]
  );
}

function buildFaces(needed) {
  mkdirSync(CACHE, { recursive: true });
  const jobs = [];
  const css = [];

  for (const [key, chars] of needed) {
    const [family, weightStr] = key.split(":");
    const face = faceFor(family, Number(weightStr));
    const out = subsetPath(face, chars);
    if (!existsSync(out)) {
      jobs.push({
        src: join(FONT_DIR, face.file),
        out,
        unicode: [...chars].filter((c) => c.codePointAt(0) > 31).map((c) => c.codePointAt(0)),
      });
    }
    css.push({ family, weight: Number(weightStr), out, src: face });
  }

  if (jobs.length) {
    const manifest = join(CACHE, "plate-jobs.json");
    writeFileSync(manifest, JSON.stringify(jobs));
    execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
      stdio: "inherit",
    });
  }

  // One @font-face per (family, weight), each carrying its own subset. A plate
  // whose copy is shorter gets a proportionally smaller face.
  const seen = new Set();
  return css
    .filter(({ out }) => {
      if (seen.has(out)) return false;
      seen.add(out);
      return true;
    })
    .filter(({ out }) => existsSync(out))
    .map(({ family, weight, out }) => {
      const b64 = readFileSync(out).toString("base64");
      return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
    })
    .join("\n");
}

/* ── main ───────────────────────────────────────────────────────────────── */

// Subset PER PLATE, not per build. Embedding the union of all twelve plates'
// glyphs put 47 KB of faces in every file; sizing each plate's face to the
// characters that plate draws is the difference between ~77 KB and ~25 KB.
function facesFor(svg) {
  const needed = glyphsByFace(svg);
  mkdirSync(CACHE, { recursive: true });
  const jobs = [];
  const entries = [];

  for (const [key, chars] of needed) {
    const [family, weightStr] = key.split(":");
    const face = faceFor(family, Number(weightStr));
    const out = subsetPath(face, chars);
    if (!existsSync(out)) {
      jobs.push({
        src: join(FONT_DIR, face.file),
        out,
        unicode: [...chars].filter((c) => c.codePointAt(0) > 31).map((c) => c.codePointAt(0)),
      });
    }
    entries.push({ family, weight: Number(weightStr), out });
  }

  if (jobs.length) {
    const manifest = join(CACHE, `plate-jobs-${process.pid}.json`);
    writeFileSync(manifest, JSON.stringify(jobs));
    execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
      stdio: "inherit",
    });
  }

  const seen = new Set();
  return entries
    .filter(({ out }) => existsSync(out) && !seen.has(out) && seen.add(out))
    .map(({ family, weight, out }) => {
      const b64 = readFileSync(out).toString("base64");
      return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
    })
    .join("\n");
}

// The per-plate files are an intermediate product, not a published asset.
//
// They used to be committed alongside the combined sheet and every one of them
// was also shown in the README, so the same twelve diagrams existed twice on the
// page and twice in the repo. Now render-sheet.mjs reads them from here and
// composes the only image the page uses, so they are written to the gitignored
// build directory instead of assets/.
mkdirSync(BUILD, { recursive: true });

let total = 0;
for (const id of Object.keys(PLATES)) {
  const p = plate(id);
  const svg = p.svg.replace("__FACES__", facesFor(p.svg));
  const file = `plate-${id}.svg`;
  writeFileSync(join(BUILD, file), svg);
  const bytes = Buffer.byteLength(svg);
  total += bytes;
  console.log(`  .build/${file.padEnd(24)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
}
console.log(`  ${"total".padEnd(31)} ${(total / 1024).toFixed(1).padStart(7)} KB`);
