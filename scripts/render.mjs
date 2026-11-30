// Draws every image in assets/ and regenerates README.md from README.tmpl.md.
//
// Two things govern this file.
//
// 1. Visual language comes from arihantdeva.com, not from taste. The palette is
//    that site's OKLCH tokens converted to sRGB by scripts/oklch.py, and the
//    type is its two families: Instrument Serif for voice (headlines, prose),
//    JetBrains Mono for machinery (labels, data). Nothing else.
//
// 2. GitHub renders these as <img>: no JavaScript, no hover, no scroll. The
//    only motion available is ambient CSS that loops on its own, so every image
//    is built around an ongoing loop rather than an entrance that is finished
//    before anyone looks at it.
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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(ROOT, "scripts/fonts/.cache");

/* ── palette: arihantdeva.com :root, OKLCH → sRGB ───────────────────────── */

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
  blueprintBg: "#092B44",
  blueprintLine: "#A8CBD4",
  rust: "#CC6349",
};

// The site's own curve character: unhurried, mechanical, no bounce.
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

/* ── shared motion ──────────────────────────────────────────────────────── */

// Base state is always the finished frame; keyframes only add entrance or
// ambient drift, so reduced motion still lands on a correct, readable image.
const BASE_CSS = `
text{font-kerning:normal}
@keyframes rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes blink{0%,48%{opacity:1}49%,100%{opacity:0}}
@keyframes scan{0%{transform:translateX(-30%)}100%{transform:translateX(430%)}}
@keyframes driftGlow{0%,100%{transform:translate(0,0);opacity:.5}50%{transform:translate(14px,-8px);opacity:.8}}
@keyframes gridShift{from{transform:translate(0,0)}to{transform:translate(-36px,-36px)}}
@keyframes breathe{0%,100%{opacity:.35}50%{opacity:.9}}
@keyframes hairline{0%,100%{opacity:.25}50%{opacity:.7}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transform:none!important}}
`;

function frame(width, height, body, { title, extraCSS = "", defs = "" } = {}) {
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
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.22"/>
  <stop offset="0.55" stop-color="${C.amber}" stop-opacity="0.04"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="g-cool" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.blueprint}" stop-opacity="0.20"/>
  <stop offset="0.6" stop-color="${C.blueprint}" stop-opacity="0.04"/>
  <stop offset="1" stop-color="${C.blueprint}" stop-opacity="0"/>
</radialGradient>
<linearGradient id="g-rule" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.85"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="g-fade" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.phosphor}" stop-opacity="0"/>
  <stop offset="0.5" stop-color="${C.phosphor}" stop-opacity="0.75"/>
  <stop offset="1" stop-color="${C.phosphor}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="g-panel" x1="0" y1="0" x2="0.4" y2="1">
  <stop offset="0" stop-color="${C.surface2}"/>
  <stop offset="1" stop-color="${C.surface}"/>
</linearGradient>
<pattern id="p-grid" width="48" height="48" patternUnits="userSpaceOnUse">
  <path d="M48 0H0V48" fill="none" stroke="${C.line}" stroke-width="1" stroke-opacity="0.45"/>
</pattern>
<pattern id="p-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
  <line x1="0" y1="0" x2="0" y2="7" stroke="${C.line}" stroke-width="1" stroke-opacity="0.55"/>
</pattern>
${defs}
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
    cls = "",
    upper = false,
  } = o;
  const label = upper ? String(str).toUpperCase() : String(str);
  record(family, weight, style, label);
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}"${
    style === "italic" ? ' font-style="italic"' : ""
  }${opacity === 1 ? "" : ` opacity="${opacity}"`}${
    cls ? ` class="${cls}"` : ""
  }>${esc(label)}</text>`;
}

// Serif headline with one phrase in italic — the site's editorial voice.
function headline(x, y, parts, { size = 46, fill = C.fg } = {}) {
  let cx = x;
  // Advance estimates only for layout: mono is exact, serif is measured wide.
  for (const p of parts) {
    const fam = p.italic ? SERIF : p.mono ? MONO : SERIF;
    const weight = p.mono ? 400 : 400;
    t(cx, y, p.text, {
      family: fam,
      size,
      weight,
      style: p.italic ? "italic" : "normal",
      fill: p.color || fill,
    });
    const factor = p.mono ? 0.6 : 0.47;
    cx += p.text.length * size * factor + (p.gap || 0);
  }
}

// Greedy wrap on a conservative advance estimate.
function wrap(str, maxWidth, size, factor) {
  const limit = maxWidth / (size * factor);
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > limit && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const rule = (x, y, w, { color = C.line, h = 1, opacity = 1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${
    opacity === 1 ? "" : ` opacity="${opacity}"`
  }/>`;

// Carets drawn, never typed: a mono caret in a serif line reads as a stray box.
function caret(x, y, h = 18) {
  return `<path d="M${x} ${y} L${x + 7} ${y + h / 2} L${x} ${y + h}" fill="none" stroke="${C.amber}" stroke-width="1.6" stroke-linecap="round"/>`;
}

/* ── hero ───────────────────────────────────────────────────────────────── */

function hero() {
  const W = 1200;
  const H = 330;

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<g class="grid"><rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="url(#p-grid)"/></g>
<g class="glowA"><ellipse cx="1020" cy="40" rx="340" ry="220" fill="url(#g-cool)"/></g>
<g class="glowB"><ellipse cx="90" cy="310" rx="360" ry="200" fill="url(#g-warm)"/></g>

<g class="e1">
  ${t(64, 56, "A R I H A N T   D E V A", {
    family: MONO,
    size: 11.5,
    weight: 500,
    fill: C.amber,
  })}
  ${t(1138, 56, "SHORT HILLS, NEW JERSEY", {
    family: MONO,
    size: 11,
    fill: C.muted,
    anchor: "end",
  })}
</g>

<g class="e2">
  ${t(62, 118, "I build the machine", { family: SERIF, size: 52, fill: C.fg })}
  ${t(62, 186, "an agent runs on.", { family: SERIF, size: 52, fill: C.fg })}
</g>

<g class="e3">
  ${t(62, 224, "Memory it can search and trust, judgment on whether a tool call failed,", {
    family: SERIF,
    size: 20,
    fill: C.fg2,
  })}
  ${t(62, 250, "a boundary it cannot step over, and finally a band that reads the words", {
    family: SERIF,
    size: 20,
    fill: C.fg2,
  })}
  ${t(62, 276, "you form without speaking them.", { family: SERIF, size: 20, fill: C.fg2 })}
</g>

<g class="e4">
  ${rule(62, 302, 700, { color: C.line, h: 1 })}
  ${rule(62, 302, 88, { color: C.amber, h: 1 })}
  <rect x="62" y="301.2" width="700" height="1.6" fill="url(#g-fade)" class="scanBar"/>
</g>

<g class="e5">
  ${t(1138, 124, "OPEN SOURCE SINCE 2024", {
    family: MONO,
    size: 10.5,
    fill: C.muted,
    anchor: "end",
  })}
  ${t(1138, 146, "MIT", { family: MONO, size: 10.5, fill: C.muted, anchor: "end" })}
</g>
`;
  return frame(W, H, body, {
    title:
      "Arihant Deva: I build the machine an agent runs on. Memory, judgment, boundary, and hardware for AI agents.",
    extraCSS: `
.grid{animation:gridShift 30s ${EASE.lin} infinite}
.glowA{transform-box:fill-box;transform-origin:center;animation:driftGlow 21s ${EASE.inOut} infinite}
.glowB{transform-box:fill-box;transform-origin:center;animation:driftGlow 26s ${EASE.inOut} infinite reverse}
.scanBar{transform-box:fill-box;transform-origin:left center;animation:scanBar 6s ${EASE.inOut} infinite}
@keyframes scanBar{0%{transform:translateX(0) scaleX(.2);opacity:.9}50%{transform:translateX(500px) scaleX(.55);opacity:.45}100%{transform:translateX(0) scaleX(.2);opacity:.9}}
.e1{animation:fade 1s ${EASE.out} both}
.e2{animation:rise 1s ${EASE.out} both;animation-delay:.08s}
.e3{animation:rise 1s ${EASE.out} both;animation-delay:.22s}
.e4{animation:fade 1s ${EASE.out} both;animation-delay:.4s}
.e5{animation:fade 1s ${EASE.out} both;animation-delay:.5s}
`,
  });
}

/* ── nav pills ──────────────────────────────────────────────────────────── */

function navPill(label, index) {
  const W = 176;
  const H = 32;
  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="2" fill="none" stroke="${C.line}" stroke-width="1"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="2" fill="none" stroke="${C.amber2}" stroke-opacity="0" class="ring"/>
<rect x="0" y="0" width="3" height="${H}" fill="${C.amber}" class="tick" opacity="0.75"/>
${t(16, 20, label, {
  family: MONO,
  size: 11,
  weight: 500,
  fill: C.fg2,
  upper: true,
  ls: 1.2,
})}
<circle cx="${W - 14}" cy="${H / 2}" r="2" fill="${C.phosphor}" class="dot"/>
`;
  return frame(W, H, body, {
    title: `Jump to ${label}`,
    // Continuous, no rest phase: a pill that sits still for most of its cycle
    // is a still image to anyone glancing at it.
    extraCSS: `
.ring{animation:ringPulse 3.4s ${EASE.inOut} infinite;animation-delay:${(index * 0.32).toFixed(2)}s}
@keyframes ringPulse{0%,100%{stroke-opacity:0;stroke:${C.amber2}}50%{stroke-opacity:.7;stroke:${C.amber}}}
.dot{animation:dotBlink 2.4s ${EASE.inOut} infinite;animation-delay:${(index * 0.19).toFixed(2)}s;transform-box:fill-box;transform-origin:center}
@keyframes dotBlink{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1.25)}}
.tick{animation:hairline 3.8s ${EASE.inOut} infinite;animation-delay:${(index * 0.27).toFixed(2)}s}
`,
  });
}

/* ── numbers strip ──────────────────────────────────────────────────────── */

function numbers(s) {
  const W = 1200;
  const H = 150;
  const cells = [
    { v: n(s.totals.stars), l: "GitHub stars", sub: "on these projects", color: C.amber, pct: 1.0 },
    { v: n(s.totals.npmDownloads), l: "npm downloads / month", sub: "heimdall + janus", color: C.phosphor, pct: 0.72 },
    { v: n(s.totals.ownRepos), l: "own public repos", sub: `${s.totals.forkRepos} forks kept apart`, color: C.blueprintLine, pct: 0.55 },
    { v: "36,550", l: "job boards mapped", sub: "hunt, MIT", color: C.rust, pct: 0.88 },
  ];
  const pad = 44;
  const gap = 18;
  const cw = (W - pad * 2 - gap * 3) / 4;

  const cols = cells
    .map((c, i) => {
      const x = pad + i * (cw + gap);
      const y = 14;
      const barW = Math.round((cw - 44) * c.pct);
      return `<g class="n${i}">
${rule(x, y, cw, { color: C.line, h: 1 })}
${rule(x, y, Math.round(cw * 0.34), { color: c.color, h: 1 })}
${t(x, y + 46, c.v, { family: SERIF, size: 36, fill: C.fg })}
${t(x, y + 68, c.l, { family: MONO, size: 10.5, fill: C.fg2 })}
${t(x, y + 88, c.sub, { family: MONO, size: 9.5, fill: C.muted })}
${rule(x, y + 104, cw - 44, { color: C.line, h: 1 })}
<rect x="${x}" y="${y + 103}" width="${barW}" height="3" fill="${c.color}" opacity="0.8" class="bar${i}"/>
</g>`;
    })
    .join("\n");

  return frame(W, H, `<rect width="${W}" height="${H}" fill="${C.bg}"/>\n${cols}`, {
    title: `By the numbers: ${n(s.totals.stars)} GitHub stars, ${n(
      s.totals.npmDownloads
    )} npm downloads a month, ${s.totals.ownRepos} own public repos.`,
    extraCSS: cells
      .map(
        (_, i) => `
.n${i}{animation:rise .8s ${EASE.out} both;animation-delay:${(0.06 + i * 0.08).toFixed(2)}s}
.bar${i}{transform-box:fill-box;transform-origin:left center;animation:barSweep 5.5s ${EASE.inOut} infinite;animation-delay:${(i * 0.3).toFixed(2)}s}
@keyframes barSweep{0%{transform:scaleX(.25);opacity:.45}50%{transform:scaleX(1);opacity:1}100%{transform:scaleX(.25);opacity:.45}}`
      )
      .join("\n"),
  });
}

/* ── project card ───────────────────────────────────────────────────────── */

// Geometry that cannot collide. Text is laid out top-down with a running
// cursor; nothing is placed at a fixed y that the description can reach.
function card({ layer, name, desc, meta, accent = C.amber, glyphKind, w = 420, h = 200 }) {
  const PAD = 26;
  const inner = w - PAD * 2 - 46; // right gutter holds the glyph
  const lines = wrap(desc, inner, 13, 0.5).slice(0, 3);

  let y = 30;
  const layerY = y + 10;
  y = 52;
  const nameY = y + 22;
  y = nameY + 10;
  const ruleY = y + 4;
  y = ruleY + 18;
  const descStart = y + 8;
  const descLineH = 19;

  const descSVG = lines
    .map((l, i) =>
      t(PAD, descStart + i * descLineH, l, { family: SERIF, size: 13, fill: C.fg2 })
    )
    .join("\n");

  const metaY = h - 18;

  return frame(
    w,
    h,
    `
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="url(#g-panel)" stroke="${C.line}" stroke-width="1"/>
<rect x="0.5" y="0.5" width="${w - 1}" height="2" fill="${accent}" opacity="0.55"/>
<rect x="0" y="0" width="${w}" height="${h}" fill="url(#g-warm)" opacity="0.10" class="glow"/>
${t(PAD, layerY, layer, { family: MONO, size: 9.5, weight: 500, ls: 1.6, fill: accent, upper: true })}
${t(PAD, nameY, name, { family: MONO, size: 21, weight: 700, fill: C.fg, ls: -0.4 })}
<g transform="translate(${w - 62}, 22)" class="glyph">${glyph(glyphKind, 0, 0)}</g>
${rule(PAD, ruleY, w - PAD * 2, { color: C.line, h: 1 })}
${descSVG}
${rule(PAD, metaY - 16, w - PAD * 2, { color: C.line, h: 1, opacity: 0.6 })}
${t(PAD, metaY, meta, { family: MONO, size: 9.5, fill: C.muted })}
`,
    {
      title: `${name}: ${desc}`,
      extraCSS: `
.glow{animation:breathe 7s ${EASE.inOut} infinite}
.glyph{animation:glyphFloat 8s ${EASE.inOut} infinite}
@keyframes glyphFloat{0%,100%{transform:translate(${w - 62}px,22px)}50%{transform:translate(${w - 62}px,18px)}}
`,
    }
  );
}

function glyph(kind, x, y) {
  if (kind === "memory") {
    const rows = [0, 1, 2]
      .map(
        (i) =>
          `<rect x="${x}" y="${y + 4 + i * 7}" width="28" height="3" fill="${C.amber}" class="mem${i}"/>`
      )
      .join("\n");
    return `<g>${rows}</g><style>
.mem0{animation:memGrow 3.2s ${EASE.inOut} infinite}
.mem1{animation:memGrow 3.2s ${EASE.inOut} infinite;animation-delay:.18s}
.mem2{animation:memGrow 3.2s ${EASE.inOut} infinite;animation-delay:.36s}
@keyframes memGrow{0%,100%{transform:scaleX(.35);opacity:.35;transform-origin:left}45%{transform:scaleX(1);opacity:1;transform-origin:left}}
</style>`;
  }
  if (kind === "verdict") {
    return `<g>
<rect x="${x}" y="${y + 2}" width="26" height="18" fill="none" stroke="${C.blueprintLine}" stroke-width="1"/>
<path d="M${x + 6} ${y + 11} L${x + 11} ${y + 16} L${x + 20} ${y + 5}" fill="none" stroke="${C.phosphor}" stroke-width="1.8" stroke-linecap="round" pathLength="1" stroke-dasharray="1" class="tick"/>
</g><style>
.tick{animation:tickDraw 4s ${EASE.inOut} infinite}
@keyframes tickDraw{0%,6%{stroke-dashoffset:1;opacity:.2}32%,80%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:1;opacity:.2}}
</style>`;
  }
  if (kind === "shield") {
    return `<g>
<path d="M${x + 13} ${y} L${x + 25} ${y + 6} V${y + 15} C${x + 25} ${y + 21} ${x + 20} ${y + 25} ${x + 13} ${y + 27} C${x + 6} ${y + 25} ${x + 1} ${y + 21} ${x + 1} ${y + 15} V${y + 6} Z" fill="none" stroke="${C.rust}" stroke-width="1.3" pathLength="1" stroke-dasharray="1" class="shield"/>
<rect x="${x + 1}" y="${y}" width="24" height="27" fill="url(#p-hatch)" opacity="0.35" class="hatch"/>
</g><style>
.shield{animation:shieldDraw 4.6s ${EASE.inOut} infinite}
@keyframes shieldDraw{0%,8%{stroke-dashoffset:1}38%,82%{stroke-dashoffset:0}100%{stroke-dashoffset:1}}
.hatch{animation:breathe 4.6s ease-in-out infinite}
</style>`;
  }
  if (kind === "wire") {
    const nodes = [0, 1, 2, 3]
      .map(
        (i) =>
          `<circle cx="${x + 4 + i * 7}" cy="${y + (i % 2 === 0 ? 8 : 17)}" r="2.4" fill="${C.rust}" class="nd${i}"/>`
      )
      .join("\n");
    return `<g>
<path d="M${x + 4} ${y + 8} L${x + 11} ${y + 17} L${x + 18} ${y + 8} L${x + 25} ${y + 17}" fill="none" stroke="${C.rust}" stroke-opacity="0.45" stroke-width="1"/>
${nodes}
</g><style>
.nd0{animation:nodeOn 3s ${EASE.inOut} infinite}
.nd1{animation:nodeOn 3s ${EASE.inOut} infinite;animation-delay:.18s}
.nd2{animation:nodeOn 3s ${EASE.inOut} infinite;animation-delay:.36s}
.nd3{animation:nodeOn 3s ${EASE.inOut} infinite;animation-delay:.54s}
@keyframes nodeOn{0%,100%{opacity:.25}40%{opacity:1}}
</style>`;
  }
  // waveform (Lumina)
  const bars = Array.from({ length: 8 }, (_, i) => {
    const bh = 4 + ((i * 5) % 12);
    return `<rect x="${x + i * 3.6}" y="${y + 14 - bh / 2}" width="1.8" height="${bh}" fill="${C.amber}" class="wv" style="animation-delay:${(i * 0.1).toFixed(2)}s"/>`;
  }).join("\n");
  return `<g>${bars}</g><style>
.wv{transform-box:fill-box;transform-origin:center;animation:wave 2.4s ${EASE.inOut} infinite}
@keyframes wave{0%,100%{transform:scaleY(.4);opacity:.45}45%{transform:scaleY(1);opacity:1}}
</style>`;
}

/* ── the stack, with a packet descending ────────────────────────────────── */

function stack() {
  const W = 1200;
  const H = 372;
  const layers = [
    ["L0", "Surface", "the page, the pitch, the CLI", 0.42],
    ["L1", "Now", "what I am actually working on", 0.50],
    ["L2", "Memory", "heimdall — search it, then trust the hit", 0.58],
    ["L3", "Judgment", "janus — did that tool call fail?", 0.66],
    ["L4", "Boundary", "Aegis — egress off, container dropped", 0.74],
    ["L5", "Hardware", "Lumina — words read without speech", 0.82],
  ];
  const x0 = 64;
  const wMax = W - 128;
  const rowH = 40;
  const gap = 8;
  const y0 = 50;
  const rowY = (i) => y0 + i * (rowH + gap);

  const rows = layers
    .map(([id, name, what, frac], i) => {
      const y = rowY(i);
      const w = Math.round(wMax * frac);
      const accent = i >= 4 ? C.amber : C.blueprintLine;
      return `<g class="l${i}">
<rect x="${x0}" y="${y}" width="${w}" height="${rowH}" fill="${C.surface}" stroke="${C.line}" stroke-width="1"/>
<rect x="${x0}" y="${y}" width="2" height="${rowH}" fill="${accent}" opacity="0.7" class="lb${i}"/>
${t(x0 + 18, y + 25, id, { family: MONO, size: 12, weight: 500, fill: accent })}
${t(x0 + 56, y + 25, name, { family: MONO, size: 13, weight: 700, fill: C.fg })}
${t(x0 + 186, y + 25, what, { family: SERIF, size: 14, fill: C.fg2 })}
</g>`;
    })
    .join("\n");

  const stops = layers.map((_, i) => rowY(i) + rowH / 2);
  const travel = stops[stops.length - 1] - stops[0];

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
${t(64, 30, "SIX LAYERS, SIX REPOS YOU CAN CLONE", {
    family: MONO,
    size: 10,
    fill: C.muted,
    ls: 1.6,
  })}
<rect x="${x0 - 20}" y="${stops[0]}" width="1" height="${travel}" fill="${C.line}"/>
${rows}
<g class="packet">
  <rect x="${x0 - 30}" y="${stops[0] - 3}" width="21" height="6" fill="${C.amber}"/>
</g>
`;
  return frame(W, H, body, {
    title: "The stack, top to bottom: surface, now, memory, judgment, boundary, hardware.",
    extraCSS: `
${layers
  .map(
    (_, i) => `
.l${i}{animation:rise .7s ${EASE.out} both;animation-delay:${(0.05 + i * 0.08).toFixed(2)}s}
.lb${i}{animation:hairline 4s ${EASE.inOut} infinite;animation-delay:${(i * 0.3).toFixed(2)}s}`
  )
  .join("\n")}
.packet{animation:descend 8.4s ${EASE.inOut} infinite}
@keyframes descend{
  0%{transform:translateY(0)}
  ${layers
    .map(
      (_, i) =>
        `${(10 + i * 14).toFixed(0)}%{transform:translateY(${(stops[i] - stops[0]).toFixed(1)}px)}`
    )
    .join("\n  ")}
  94%,100%{transform:translateY(${travel.toFixed(1)}px)}
}
`,
  });
}

/* ── agent loop ─────────────────────────────────────────────────────────── */

function loopDiagram() {
  const W = 1200;
  const H = 296;
  const cx = W / 2;
  const cy = 150;
  const R = 88;
  // Clockwise from the top: 0 → top, 90 → right, 180 → bottom, 270 → left.
  const nodes = [
    ["plan", 0],
    ["build", 90],
    ["review", 180],
    ["verify", 270],
  ].map(([label, deg]) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return { label, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
  });

  const nodeSVG = nodes
    .map(
      ({ label, x, y }, i) => `<g>
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="30" fill="${C.surface}" stroke="${C.line2}" stroke-width="1" class="nc${i}"/>
${t(x.toFixed(1), (y + 4).toFixed(1), label, {
  family: MONO,
  size: 11,
  fill: C.fg2,
  anchor: "middle",
})}
</g>`
    )
    .join("\n");

  const arcs = nodes
    .map((a, i) => {
      const b = nodes[(i + 1) % nodes.length];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const dx = mx - cx;
      const dy = my - cy;
      const L = Math.hypot(dx, dy) || 1;
      const qx = mx + (dx / L) * 16;
      const qy = my + (dy / L) * 16;
      return `<path d="M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${qx.toFixed(1)} ${qy.toFixed(
        1
      )} ${b.x.toFixed(1)} ${b.y.toFixed(1)}" fill="none" stroke="${C.blueprint}" stroke-width="1.2" class="arc${i}"/>`;
    })
    .join("\n");

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.line}" stroke-width="1" stroke-dasharray="2 6"/>
${arcs}
<g class="orbit"><rect x="${cx - 2}" y="${cy - R - 2}" width="4" height="4" fill="${C.phosphor}"/></g>
${nodeSVG}
${t(cx, 26, "THE LOOP EVERY STEP RUNS THROUGH", {
    family: MONO,
    size: 10,
    fill: C.muted,
    anchor: "middle",
    ls: 1.8,
  })}
${t(cx, H - 14, "each step leaves an artefact the next one can check", {
    family: SERIF,
    size: 14,
    fill: C.muted,
    anchor: "middle",
  })}
`;
  return frame(W, H, body, {
    title:
      "The agent loop: plan, build, review, verify, and around again. Every step leaves an artefact the next one can check.",
    extraCSS: `
.orbit{transform-box:fill-box;transform-origin:center;animation:spin 8s ${EASE.lin} infinite}
@keyframes spin{to{transform:rotate(360deg)}}
${nodes
  .map(
    (_, i) => `
.nc${i}{animation:ncLit 8s ${EASE.inOut} infinite;animation-delay:${(i * 2).toFixed(2)}s}
@keyframes ncLit{0%,100%{stroke:${C.line2};fill:${C.surface}}14%{stroke:${C.amber};fill:${C.surface2}}32%{stroke:${C.line2};fill:${C.surface}}}`
  )
  .join("\n")}
${nodes
  .map(
    (_, i) => `
.arc${i}{stroke-dasharray:5 9;animation:arcRun 2s ${EASE.lin} infinite;animation-delay:${(i * 0.33).toFixed(2)}s}
@keyframes arcRun{from{stroke-dashoffset:28}to{stroke-dashoffset:0}}`
  )
  .join("\n")}
`,
  });
}

/* ── terminal replay ────────────────────────────────────────────────────── */

function terminal() {
  const W = 1200;
  const H = 344;
  const lines = [
    ["cmd", "whoami"],
    ["out", "deva — builds the machine an agent runs on"],
    ["cmd", "layers --count"],
    ["out", "6  surface · now · memory · judgment · boundary · hardware"],
    ["cmd", "heimdall search 'where is auth handled'"],
    ["ok", "[STRONG] src/auth/session.ts:41 — verified on disk"],
    ["cmd", "sudo hire me"],
    ["out", "opening mail to arihantdeva@gmail.com"],
  ];

  const lineH = 27;
  const top = 84;
  const x0 = 34;
  const TEXT_X = x0 + 140;
  const CYCLE = 18;
  const TYPE_START = 0.5;
  const PER_LINE = 1.75;

  let svgLines = "";
  let cssLines = "";

  lines.forEach(([kind, text], i) => {
    const y = top + i * lineH;
    const isCmd = kind === "cmd";
    const nChars = text.length;
    const tStart = TYPE_START + i * PER_LINE;
    const tEnd = tStart + Math.min(1.1, 0.4 + nChars * 0.018);

    const inner = isCmd
      ? `${t(x0, y, "deva@local", { family: MONO, size: 12, fill: C.phosphor })}
${t(x0 + 88, y, "$", { family: MONO, size: 12, fill: C.muted })}
${t(TEXT_X, y, text, { family: MONO, size: 12, fill: C.fg })}`
      : `${t(TEXT_X, y, text, {
          family: MONO,
          size: 12,
          fill: kind === "ok" ? C.blueprintLine : C.fg2,
        })}`;

    const pStart = ((tStart / CYCLE) * 100).toFixed(2);
    const pEnd = ((tEnd / CYCLE) * 100).toFixed(2);
    const lineW = Math.ceil(nChars * 7.25) + 6;
    const steps = Math.max(2, Math.min(52, nChars));

    // Base state is the FINISHED frame: with reduced motion the animation is
    // disabled, and the line must be fully visible rather than zero-width.
    svgLines += `<clipPath id="cl${i}"><rect x="${TEXT_X}" y="${y - 15}" width="${lineW}" height="20" class="cr${i}"/></clipPath>\n`;
    svgLines += `<g clip-path="url(#cl${i})">${inner}</g>\n`;
    svgLines += `<rect x="${TEXT_X}" y="${y - 10}" width="6" height="13" fill="${C.amber}" class="ca${i}" opacity="0"/>\n`;

    cssLines += `
.cr${i}{animation:cr${i} ${CYCLE}s steps(${steps},end) infinite}
@keyframes cr${i}{0%,${pStart}%{width:0} ${pEnd}%,100%{width:${lineW}px}}
.ca${i}{animation:ca${i} ${CYCLE}s steps(${steps},end) infinite}
@keyframes ca${i}{
  0%,${pStart}%{transform:translateX(0);opacity:0}
  ${pStart}%{transform:translateX(0);opacity:1}
  ${pEnd}%{transform:translateX(${lineW}px);opacity:1}
  ${pEnd}%{transform:translateX(${lineW}px);opacity:0}
}`;
  });

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${C.bg2}" stroke="${C.line}" stroke-width="1"/>
${rule(0.5, 38, W - 1, { color: C.line })}
<circle cx="24" cy="19" r="4" fill="${C.rust}" opacity="0.85"/>
<circle cx="42" cy="19" r="4" fill="${C.amber2}" opacity="0.85"/>
<circle cx="60" cy="19" r="4" fill="${C.phosphor}" opacity="0.7"/>
${t(W / 2, 23, "deva@local — zsh", {
    family: MONO,
    size: 10.5,
    fill: C.muted,
    anchor: "middle",
  })}
${svgLines}
<rect x="${TEXT_X}" y="${top + lines.length * lineH - 10}" width="6" height="13" fill="${C.amber}" class="liveCaret"/>
`;
  return frame(W, H, body, {
    title:
      "A replay of the deva terminal: whoami, layers, a heimdall search, and sudo hire me.",
    extraCSS: `
${cssLines}
.liveCaret{animation:blink 1.15s steps(1,end) infinite}
`,
  });
}

/* ── manifest ───────────────────────────────────────────────────────────── */

function assets(s) {
  const list = [];
  const add = (name, fn) => list.push([name, fn]);

  add("hero.svg", () => hero());
  add("numbers.svg", () => numbers(s));
  add("stack.svg", () => stack());
  add("loop.svg", () => loopDiagram());
  add("terminal.svg", () => terminal());

  [
    ["l0", "Surface"],
    ["l1", "Now"],
    ["l2", "Memory"],
    ["l3", "Judgment"],
    ["l4", "Boundary"],
    ["l5", "Hardware"],
  ].forEach(([id, label], i) => add(`nav-${id}.svg`, () => navPill(label, i)));

  const cards = {
    heimdall: {
      layer: "L2 · Memory",
      name: "heimdall",
      desc: "Agent memory that beats grep. Ranked, verified hits across every repo on the machine, each carrying a trust verdict so an agent never acts on a dead path.",
      meta: `${s.repos.heimdall?.stars ?? 0} stars · MCP · edit-log sync`,
      accent: C.amber,
      glyphKind: "memory",
    },
    janus: {
      layer: "L3 · Judgment",
      name: "janus",
      desc: "A calibrated 30B classifier that reads a failed agent tool call and returns a typed verdict in one forward pass. No sampling, no reasoning trace.",
      meta: "single-token masking · 175 tests",
      accent: C.blueprintLine,
      glyphKind: "verdict",
    },
    aegis: {
      layer: "L4 · Boundary",
      name: "Aegis",
      desc: "Off-screen computer-use sandbox: an ephemeral, capability-dropped container with default-deny egress, plus an isolated VM for the macOS apps.",
      meta: "Docker · Tart VM · default-deny egress",
      accent: C.rust,
      glyphKind: "shield",
    },
    partner: {
      layer: "L2 · Memory",
      name: "agent-partner",
      desc: "A collaborative agent that never forgets you. Persistent, auditable memory exposed as honest STRONG and WEAK verdicts instead of guesses.",
      meta: "Gemini · GenAI SDK · Cloud Run",
      accent: C.amber2,
      glyphKind: "memory",
    },
    hunt: {
      layer: "L3 · Judgment",
      name: "hunt",
      desc: "Open job-board explorer. 36,550 company career boards across Workday, Greenhouse, Lever, Ashby and iCIMS, behind a self-hosted dashboard.",
      meta: "FastAPI · 36,550 boards · MIT",
      accent: C.rust,
      glyphKind: "wire",
    },
    lumina: {
      layer: "L5 · Hardware",
      name: "Lumina",
      desc: "A wearable band that reads words you form silently, mouth or whisper, decodes them on the device, and performs the intent in software you already use.",
      meta: "8-channel dry EMG · on-device decode",
      accent: C.phosphor,
      glyphKind: "wave",
    },
  };
  for (const [k, cfg] of Object.entries(cards)) add(`card-${k}.svg`, () => card(cfg));

  return list;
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

function pass2(list) {
  mkdirSync(ASSETS, { recursive: true });
  let total = 0;
  for (const [name, fn] of list) {
    activeImage = name;
    const svg = fn();
    writeFileSync(join(ASSETS, name), svg);
    const bytes = Buffer.byteLength(svg);
    total += bytes;
    console.log(`  assets/${name.padEnd(22)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
  }
  console.log(`  ${"total".padEnd(29)} ${(total / 1024).toFixed(1).padStart(7)} KB`);
}

function regenerateReadme(s) {
  const tmplPath = join(ROOT, "README.tmpl.md");
  if (!existsSync(tmplPath)) return;
  const toks = {
    DATE: s.generatedAt,
    STARS: n(s.totals.stars),
    NPM: n(s.totals.npmDownloads),
    REPOS: n(s.totals.ownRepos),
    FOLLOWERS: n(s.user.followers),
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
    console.error("data/stats.json missing — run scripts/stats.mjs first");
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
