// Draws every image in assets/ and regenerates README.md from README.tmpl.md.
//
// Shape: hero, then a strip of numbers. The projects are not drawn here, they
// are arihantdeva.com's own schematics, executed from the site's Projects.jsx by
// scripts/render-schematics.mjs, so the two pages cannot disagree about what a
// project is or what it looks like.
//
// GitHub renders these as <img>: no JavaScript, no hover, no scroll. The only
// motion available is ambient CSS that loops, so every image is built around a
// loop rather than an entrance that has finished before anyone looks.
//
//   node scripts/render.mjs             # draw + write README.md
//   node scripts/render.mjs --no-readme
//
// Fonts: two passes. Pass 1 records which glyphs each image needs, the
// subsetter builds only those, pass 2 inlines them.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { heroBody } from "./hero.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const BUILD = join(ROOT, ".build");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(ROOT, "scripts/fonts/.cache");

/* ── palette: arihantdeva.com :root, OKLCH → sRGB (scripts/oklch.py) ────── */

const C = {
  bg: "#0B0604",
  bg2: "#110C08",
  surface: "#19120E",
  surface2: "#221C16",
  line: "#38322B",
  line2: "#534C44",
  fg: "#EBE7DF",
  fg2: "#BCB7AE",
  muted: "#807971",
  dim: "#524C46",
  amber: "#F7AC4D",
  amber2: "#D98941",
  phosphor: "#E5C057",
  blueprint: "#176490",
  blueprintLine: "#A8CBD4",
  rust: "#CC6349",
};

const EASE = {
  out: "cubic-bezier(0.22,1,0.36,1)",
  inOut: "cubic-bezier(0.65,0,0.35,1)",
  lin: "linear",
};

const SERIF = "Instrument Serif";
const MONO = "JetBrains Mono";

const n = (v) => Number(v).toLocaleString("en-US");
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* ── fonts ──────────────────────────────────────────────────────────────── */

const FACES = {
  [`${SERIF}:400:normal`]: "InstrumentSerif-Regular",
  [`${SERIF}:400:italic`]: "InstrumentSerif-Italic",
  [`${MONO}:400:normal`]: "JetBrainsMono-Regular",
  [`${MONO}:500:normal`]: "JetBrainsMono-Medium",
  [`${MONO}:700:normal`]: "JetBrainsMono-Bold",
};

let collecting = null;
let activeImage = null;
const charsets = new Map();

function record(family, weight, style, str) {
  if (!collecting) return;
  const key = `${family}:${weight}:${style}`;
  if (!charsets.has(activeImage)) charsets.set(activeImage, new Map());
  const perImage = charsets.get(activeImage);
  if (!perImage.has(key)) perImage.set(key, new Set());
  const set = perImage.get(key);
  for (const ch of String(str)) set.add(ch);
}

const digest = (chars) =>
  [...chars].sort().join("").length +
  "-" +
  [...chars].sort().reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);

function faceCSS(key, chars) {
  const stem = FACES[key];
  if (!stem) throw new Error(`no face for ${key}`);
  const file = join(CACHE, `${stem}-${digest(chars)}.ttf`);
  if (!existsSync(file)) return null;
  const [family, weight, style] = key.split(":");
  const b64 = readFileSync(file).toString("base64");
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
}

/* ── motion ─────────────────────────────────────────────────────────────── */

const BASE_CSS = `
text{font-kerning:normal}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes blink{0%,48%{opacity:1}49%,100%{opacity:0}}
@keyframes driftGlow{0%,100%{transform:translate(0,0);opacity:.45}50%{transform:translate(12px,-7px);opacity:.75}}
@keyframes gridShift{from{transform:translate(0,0)}to{transform:translate(-36px,-36px)}}
@keyframes breathe{0%,100%{opacity:.3}50%{opacity:.85}}
@keyframes hairline{0%,100%{opacity:.22}50%{opacity:.7}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transform:none!important}}
`;

function frame(width, height, body, { title, extraCSS = "" } = {}) {
  const perImage = collecting ? null : charsets.get(activeImage);
  const faces = perImage
    ? [...perImage.entries()]
        .map(([key, chars]) => {
          const css = faceCSS(key, chars);
          if (!css) throw new Error(`missing subset for ${key} in ${activeImage}`);
          return css;
        })
        .join("\n")
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(
    title || ""
  )}">
<title>${esc(title || "")}</title>
<defs>
<style>
${faces}
${BASE_CSS}
${extraCSS}
</style>
<radialGradient id="g-warm" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.20"/>
  <stop offset="0.55" stop-color="${C.amber}" stop-opacity="0.04"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="g-cool" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.blueprintLine}" stop-opacity="0.14"/>
  <stop offset="1" stop-color="${C.blueprintLine}" stop-opacity="0"/>
</radialGradient>
<linearGradient id="g-fade" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.phosphor}" stop-opacity="0"/>
  <stop offset="0.5" stop-color="${C.phosphor}" stop-opacity="0.7"/>
  <stop offset="1" stop-color="${C.phosphor}" stop-opacity="0"/>
</linearGradient>
<pattern id="p-grid" width="48" height="48" patternUnits="userSpaceOnUse">
  <path d="M48 0H0V48" fill="none" stroke="${C.line}" stroke-width="1" stroke-opacity="0.4"/>
</pattern>
</defs>
${body}
</svg>`;
}

function t(x, y, str, o = {}) {
  const {
    size = 16,
    weight = 400,
    family = MONO,
    style = "normal",
    fill = C.fg,
    anchor = "start",
    ls = 0,
    opacity = 1,
    upper = false,
  } = o;
  const label = upper ? String(str).toUpperCase() : String(str);
  record(family, weight, style, label);
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}"${
    style === "italic" ? ' font-style="italic"' : ""
  }${opacity === 1 ? "" : ` opacity="${opacity}"`}>${esc(label)}</text>`;
}

const rule = (x, y, w, { color = C.line, h = 1, opacity = 1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${
    opacity === 1 ? "" : ` opacity="${opacity}"`
  }/>`;

/* ── hero ───────────────────────────────────────────────────────────────── */

// Restored from the version you preferred; see scripts/hero.mjs.
function hero() {
  const h = heroBody({ t, rule });
  return frame(h.W, h.H, h.body, { title: h.title, extraCSS: h.css });
}


function numbers(s) {
  const W = 1200;
  const H = 104;
  const cells = [
    { v: n(s.totals.stars), l: "GitHub stars", color: C.amber },
    { v: n(s.totals.npmDownloads), l: "npm downloads / month", color: C.phosphor },
    { v: "12", l: "shipped projects", color: C.blueprintLine },
    { v: "36,550", l: "job boards mapped", color: C.rust },
  ];
  const pad = 44;
  const gap = 18;
  const cw = (W - pad * 2 - gap * 3) / 4;

  const cols = cells
    .map(
      (c, i) => `<g class="n${i}">
${rule(pad + i * (cw + gap), 16, cw, { color: C.line, h: 1 })}
<rect x="${pad + i * (cw + gap)}" y="15" width="${Math.round(cw * 0.32)}" height="3" fill="${c.color}" class="acc${i}"/>
${t(pad + i * (cw + gap), 60, c.v, { family: SERIF, size: 32, fill: C.fg })}
${t(pad + i * (cw + gap), 82, c.l, { family: MONO, size: 10.5, fill: C.fg2 })}
</g>`
    )
    .join("\n");

  return frame(W, H, `<rect width="${W}" height="${H}" fill="${C.bg}"/>\n${cols}`, {
    title: `${n(s.totals.stars)} GitHub stars, ${n(
      s.totals.npmDownloads
    )} npm downloads a month, 12 shipped projects.`,
    extraCSS: cells
      .map(
        (_, i) => `
.n${i}{animation:rise .7s ${EASE.out} both;animation-delay:${(0.05 + i * 0.07).toFixed(2)}s}
.acc${i}{transform-box:fill-box;transform-origin:left center;animation:accRun 4.8s ${EASE.inOut} infinite;animation-delay:${(i * 0.32).toFixed(2)}s}
@keyframes accRun{0%{transform:scaleX(.3);opacity:.4}50%{transform:scaleX(1);opacity:1}100%{transform:scaleX(.3);opacity:.4}}`
      )
      .join("\n"),
  });
}

/* ── manifest ───────────────────────────────────────────────────────────── */

function assets(s) {
  return [
    ["hero.svg", () => hero()],
    ["numbers.svg", () => numbers(s)],
  ];
}

/* ── main ───────────────────────────────────────────────────────────────── */

function pass1(list) {
  collecting = true;
  charsets.clear();
  for (const [name, fn] of list) {
    activeImage = name;
    fn();
  }
  collecting = false;
  activeImage = null;
}

function subsetAll() {
  mkdirSync(CACHE, { recursive: true });
  const jobs = [];
  const seen = new Set();
  for (const [, perImage] of charsets) {
    for (const [key, chars] of perImage) {
      const stem = FACES[key];
      const out = join(CACHE, `${stem}-${digest(chars)}.ttf`);
      if (seen.has(out) || existsSync(out)) continue;
      seen.add(out);
      jobs.push({
        src: join(FONT_DIR, `${stem}.ttf`),
        out,
        unicode: [...chars].map((c) => c.codePointAt(0)),
      });
    }
  }
  if (!jobs.length) {
    console.log("fonts: cache hit, nothing to subset");
    return;
  }
  const manifest = join(CACHE, "jobs.json");
  writeFileSync(manifest, JSON.stringify(jobs));
  execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
    stdio: "inherit",
  });
}

// These are the blocks at the top of the combined sheet, so they are build
// intermediates rather than published assets: the sheet is the only image the
// page shows, and writing these to assets/ published them a second time.
function pass2(list) {
  mkdirSync(BUILD, { recursive: true });
  let total = 0;
  for (const [name, fn] of list) {
    activeImage = name;
    const svg = fn();
    writeFileSync(join(BUILD, name), svg);
    const bytes = Buffer.byteLength(svg);
    total += bytes;
    console.log(`  .build/${name.padEnd(16)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
  }
  console.log(`  ${"total".padEnd(23)} ${(total / 1024).toFixed(1).padStart(7)} KB`);
}

function regenerateReadme(s) {
  const tmplPath = join(ROOT, "README.tmpl.md");
  if (!existsSync(tmplPath)) return;
  const toks = {
    DATE: s.generatedAt,
    STARS: n(s.totals.stars),
    NPM: n(s.totals.npmDownloads),
    STAR_HEIMDALL: n(s.repos.heimdall?.stars ?? 0),
  };
  let out = readFileSync(tmplPath, "utf8");
  for (const [k, v] of Object.entries(toks)) out = out.split(`{{${k}}}`).join(v);
  const header =
    "<!-- AUTOGENERATED. Edit README.tmpl.md; scripts/render.mjs regenerates this file and draws everything in assets/. -->\n\n";
  writeFileSync(join(ROOT, "README.md"), header + out);
  const left = out.match(/\{\{[A-Z_]+\}\}/g);
  if (left) console.warn("  !! unreplaced tokens:", [...new Set(left)].join(", "));
  console.log(`  README.md ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB`);
}

function main() {
  const argv = process.argv.slice(2);
  const statsPath = join(ROOT, "data/stats.json");
  if (!existsSync(statsPath)) {
    console.error("data/stats.json missing, run scripts/stats.mjs first");
    process.exit(1);
  }
  const s = JSON.parse(readFileSync(statsPath, "utf8"));
  const list = assets(s);
  console.log("pass 1: recording glyphs");
  pass1(list);
  console.log("pass 2: subsetting fonts");
  subsetAll();
  console.log("drawing:");
  pass2(list);
  if (!argv.includes("--no-readme")) regenerateReadme(s);
}

main();
