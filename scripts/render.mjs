// Draws every image in assets/ and regenerates README.md from README.tmpl.md.
//
// GitHub renders these as <img>, which means: no JavaScript, no hover, no
// scroll-driven animation, no form controls. The only motion available is
// ambient CSS that loops on its own. So every image here is built around an
// ongoing loop — a terminal that retypes itself, a packet descending the
// stack, a light sweep across each card — rather than a one-shot entrance that
// is finished before anyone looks at it.
//
//   node scripts/render.mjs             # draw + write README.md
//   node scripts/render.mjs --no-readme
//
// Fonts: two passes. Pass 1 records which glyphs each image needs, the
// subsetter builds only those, pass 2 inlines them. Without that every SVG
// would carry all six faces (~339 KB).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(ROOT, "scripts/fonts/.cache");

/* ── design tokens ──────────────────────────────────────────────────────── */

const C = {
  bg: "#08080A",
  bgAlt: "#0B0B0F",
  panel: "#101014",
  panelHi: "#17171D",
  panelTop: "#1C1C24",
  border: "#22222B",
  borderHi: "#32323E",
  text: "#EDEDF1",
  muted: "#8B8B96",
  dim: "#5C5C67",
  faint: "#3A3A44",
  amber: "#F5B544",
  amberDim: "#8A6420",
  blue: "#7C93FF",
  blueDim: "#3D4A85",
  green: "#5FD08A",
  red: "#FF6B6B",
  violet: "#A98BFF",
};

// Emil Kowalski's curve tokens: built-ins are too weak to read as intentional.
const EASE = {
  out: "cubic-bezier(0.23,1,0.32,1)",
  inOut: "cubic-bezier(0.77,0,0.175,1)",
  drawer: "cubic-bezier(0.32,0.72,0,1)",
  soft: "cubic-bezier(0.4,0,0.2,1)",
};

const SANS = "Geist";
const MONO = "Geist Mono";

const n = (v) => Number(v).toLocaleString("en-US");
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* ── fonts ──────────────────────────────────────────────────────────────── */

const FACES = {
  [`${SANS}:400`]: "Geist-Regular",
  [`${SANS}:500`]: "Geist-Medium",
  [`${SANS}:600`]: "Geist-SemiBold",
  [`${SANS}:700`]: "Geist-Bold",
  [`${MONO}:400`]: "GeistMono-Regular",
  [`${MONO}:500`]: "GeistMono-Medium",
};

let collecting = null;
let activeImage = null;
const charsets = new Map();

function record(family, weight, str) {
  if (!collecting) return;
  const key = `${family}:${weight}`;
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

function faceCSS(family, weight, chars) {
  const stem = FACES[`${family}:${weight}`];
  if (!stem) throw new Error(`no face for ${family}:${weight}`);
  const file = join(CACHE, `${stem}-${digest(chars)}.ttf`);
  if (!existsSync(file)) return null;
  const b64 = readFileSync(file).toString("base64");
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
}

/* ── shared motion primitives ───────────────────────────────────────────── */

// Everything here is a loop. Reduced motion does not blank the page: base
// state is always the finished, correct frame, and keyframes only supply
// entrance or ambient drift.
const BASE_CSS = `
text{font-kerning:normal}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes draw{from{stroke-dashoffset:var(--len,400)}to{stroke-dashoffset:0}}
@keyframes blink{0%,48%{opacity:1}49%,100%{opacity:0}}
@keyframes sweep{0%{transform:translateX(-40%)}55%,100%{transform:translateX(160%)}}
@keyframes drift{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(18px,-10px,0) scale(1.08)}100%{transform:translate3d(0,0,0) scale(1)}}
@keyframes pulseGlow{0%,100%{opacity:.28}50%{opacity:.62}}
@keyframes gridDrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-40px,-40px,0)}}
@keyframes spine{0%{transform:scaleY(0)}18%,82%{transform:scaleY(1)}100%{transform:scaleY(0)}}
@keyframes softSwap{0%,45%{opacity:1}55%,90%{opacity:.35}100%{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transform:none!important}}
`;

function frame(width, height, body, { title, extraCSS = "", grads = "" } = {}) {
  const perImage = collecting ? null : charsets.get(activeImage);
  const faces = perImage
    ? [...perImage.entries()]
        .map(([key, chars]) => {
          const [family, weight] = key.split(":");
          const css = faceCSS(family, Number(weight), chars);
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
<linearGradient id="g-hero" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.panel}"/>
  <stop offset="0.5" stop-color="${C.bg}"/>
  <stop offset="1" stop-color="${C.bgAlt}"/>
</linearGradient>
<linearGradient id="g-rule" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.95"/>
  <stop offset="0.7" stop-color="${C.amber}" stop-opacity="0.18"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="g-card" x1="0" y1="0" x2="0.35" y2="1">
  <stop offset="0" stop-color="${C.panelTop}"/>
  <stop offset="0.6" stop-color="${C.panel}"/>
  <stop offset="1" stop-color="${C.bgAlt}"/>
</linearGradient>
<linearGradient id="g-sheen" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/>
  <stop offset="0.45" stop-color="#fff" stop-opacity="0.16"/>
  <stop offset="0.55" stop-color="#fff" stop-opacity="0.16"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>
<linearGradient id="g-fade" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0"/>
  <stop offset="0.5" stop-color="${C.amber}" stop-opacity="0.9"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</linearGradient>
<radialGradient id="g-glowAmber" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.5"/>
  <stop offset="0.6" stop-color="${C.amber}" stop-opacity="0.09"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="g-glowBlue" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.blue}" stop-opacity="0.42"/>
  <stop offset="0.6" stop-color="${C.blue}" stop-opacity="0.08"/>
  <stop offset="1" stop-color="${C.blue}" stop-opacity="0"/>
</radialGradient>
<pattern id="p-grid" width="40" height="40" patternUnits="userSpaceOnUse">
  <path d="M40 0H0V40" fill="none" stroke="${C.border}" stroke-width="1" stroke-opacity="0.55"/>
</pattern>
<pattern id="p-dots" width="22" height="22" patternUnits="userSpaceOnUse">
  <circle cx="1.5" cy="1.5" r="1" fill="${C.border}" fill-opacity="0.7"/>
</pattern>
${grads}
</defs>
${body}
</svg>`;
}

function t(x, y, str, o = {}) {
  const {
    size = 16,
    weight = 400,
    family = SANS,
    fill = C.text,
    anchor = "start",
    ls = 0,
    opacity = 1,
    cls = "",
    upper = false,
  } = o;
  const label = upper ? String(str).toUpperCase() : String(str);
  record(family, weight, label);
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}"${
    opacity === 1 ? "" : ` opacity="${opacity}"`
  }${cls ? ` class="${cls}"` : ""}>${esc(label)}</text>`;
}

// Greedy wrap on estimated advance width. Slightly conservative: wrapping one
// word early is better than overrunning a card edge.
function wrap(str, maxWidth, size, weight = 400) {
  const factor = weight >= 600 ? 0.55 : 0.522;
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

const rule = (x, y, w, { color = C.border, h = 1, opacity = 1 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${
    opacity === 1 ? "" : ` opacity="${opacity}"`
  }/>`;

// Geist carries no star glyph, so a star is drawn, never typed.
function starPath(x, y, r = 7, fill = C.amber) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(x + rad * Math.cos(a)).toFixed(2)} ${(y + rad * Math.sin(a)).toFixed(2)}`);
  }
  return `<path d="M${pts.join("L")}Z" fill="${fill}"/>`;
}

/* ── hero ───────────────────────────────────────────────────────────────── */

function hero() {
  const W = 1200;
  const H = 320;

  // Dots flowing down the baseline rule: data moving through the stack.
  const dots = Array.from({ length: 7 }, (_, i) => {
    const delay = (i * 0.85).toFixed(2);
    return `<circle cx="0" cy="285.5" r="2.6" fill="${C.amber}" class="flow" style="animation-delay:${delay}s"/>`;
  }).join("\n");

  const body = `
<rect width="${W}" height="${H}" fill="url(#g-hero)"/>

<g class="grid">
  <rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="url(#p-grid)" opacity="0.42"/>
</g>

<g class="drift1"><ellipse cx="980" cy="60" rx="300" ry="200" fill="url(#g-glowBlue)"/></g>
<g class="drift2"><ellipse cx="120" cy="300" rx="320" ry="190" fill="url(#g-glowAmber)"/></g>

<rect x="0" y="0" width="${W}" height="2" fill="url(#g-rule)" class="topline"/>

<g class="r1">
  ${t(64, 60, "DEVA", { family: MONO, size: 12, weight: 500, ls: 3.6, fill: C.amber })}
  ${t(118, 60, "open source, one layer at a time", { family: MONO, size: 12, ls: 0.4, fill: C.dim })}
</g>

<g class="r2">
  ${t(62, 150, "I build the machine an agent runs on.", { size: 50, weight: 600, ls: -1.5 })}
</g>

<g class="r3">
  ${t(62, 194, "Down the stack from software: memory the agent can search and trust, judgment on", {
    size: 20,
    fill: C.muted,
  })}
  ${t(62, 221, "whether a tool call failed, a boundary it cannot step over, and finally a band that", {
    size: 20,
    fill: C.muted,
  })}
  ${t(62, 248, "reads the words you form without speaking them.", { size: 20, fill: C.muted })}
</g>

<g class="r4">
  ${rule(62, 284, 670, { color: C.border, h: 1.5 })}
  ${rule(62, 284, 92, { color: C.amber, opacity: 0.9 })}
  <rect x="62" y="283.2" width="670" height="2.6" fill="url(#g-fade)" class="scan"/>
</g>
<g class="r4">${dots}</g>

<g class="r1">
  ${t(1138, 60, "SHORT HILLS, NEW JERSEY", { family: MONO, size: 11, ls: 2, fill: C.dim, anchor: "end" })}
  ${t(1138, 82, "RUTGERS · MIT · PUBLIC", { family: MONO, size: 11, ls: 2, fill: C.dim, anchor: "end" })}
</g>

<g class="badge">
  <rect x="1042" y="112" width="96" height="26" rx="13" fill="${C.panel}" stroke="${C.borderHi}" stroke-width="1"/>
  <circle cx="1057" cy="125" r="3" fill="${C.green}" class="live"/>
  ${t(1068, 129, "shipping", { family: MONO, size: 10.5, fill: C.muted, ls: 0.8 })}
</g>
`;
  return frame(W, H, body, {
    title:
      "Arihant Deva: I build the machine an agent runs on. Memory, judgment, boundary, and hardware for AI agents.",
    extraCSS: `
.grid{animation:gridDrift 26s linear infinite}
.drift1{transform-box:fill-box;transform-origin:center;animation:drift 19s ${EASE.inOut} infinite}
.drift2{transform-box:fill-box;transform-origin:center;animation:drift 23s ${EASE.inOut} infinite reverse}
.topline{transform-box:fill-box;transform-origin:left center;animation:wipeIn 1.3s ${EASE.out} both}
@keyframes wipeIn{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.scan{transform-box:fill-box;transform-origin:left center;animation:scanX 5.2s ${EASE.inOut} infinite}
@keyframes scanX{0%{transform:translateX(0) scaleX(.28);opacity:.9}50%{transform:translateX(490px) scaleX(.6);opacity:.5}100%{transform:translateX(0) scaleX(.28);opacity:.9}}
.flow{animation:flowDot 5.2s linear infinite}
@keyframes flowDot{0%{transform:translateX(62px);opacity:0}8%{opacity:1}92%{opacity:1}100%{transform:translateX(724px);opacity:0}}
.r1{animation:fade .9s ${EASE.out} both}
.r2{animation:rise .9s ${EASE.out} both;animation-delay:.06s}
.r3{animation:rise .9s ${EASE.out} both;animation-delay:.2s}
.r4{animation:fade 1s ${EASE.out} both;animation-delay:.42s}
.badge{animation:fade 1s ${EASE.out} both;animation-delay:.6s}
.live{animation:pulseGlow 2.4s ease-in-out infinite}
`,
  });
}

/* ── nav pills ──────────────────────────────────────────────────────────── */

function navPill(label, index) {
  const W = 172;
  const H = 36;
  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="18" fill="${C.panel}" stroke="${C.borderHi}" stroke-width="1"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.amber}" stroke-opacity="0.5" class="pillRing"/>
<g clip-path="inset(0 round 18px)">
  <rect x="-46" y="0" width="46" height="${H}" fill="url(#g-sheen)" class="pillSheen"/>
</g>
<circle cx="17" cy="18" r="2.6" fill="${C.amber}" class="pillDot"/>
${t(32, 23, label, {
  family: MONO,
  size: 12,
  weight: 500,
  ls: 1.7,
  fill: C.muted,
  upper: true,
})}
`;
  return frame(W, H, body, {
    title: `Jump to ${label}`,
    // The sheen runs a continuous linear loop with no rest phase: a pill that
    // sits still for most of its cycle fails the motion gate, and rightly.
    extraCSS: `
.pillSheen{animation:pillRun 4.6s linear infinite;animation-delay:${(index * 0.55).toFixed(2)}s}
@keyframes pillRun{from{transform:translateX(${W + 46}px)}to{transform:translateX(0)}}
.pillDot{animation:dotBreathe 2.2s ${EASE.soft} infinite;animation-delay:${(index * 0.18).toFixed(2)}s;transform-box:fill-box;transform-origin:center}
@keyframes dotBreathe{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.35)}}
.pillRing{animation:ringBreathe 3.8s ${EASE.inOut} infinite;animation-delay:${(index * 0.31).toFixed(2)}s}
@keyframes ringBreathe{0%,100%{stroke-opacity:.12}50%{stroke-opacity:.55}}
`,
  });
}

/* ── numbers strip ──────────────────────────────────────────────────────── */

function numbers(s) {
  const W = 1200;
  const H = 156;
  const cells = [
    { v: n(s.totals.stars), l: "GitHub stars", sub: "on these projects", color: C.amber, pct: 1.0 },
    { v: n(s.totals.npmDownloads), l: "npm downloads / month", sub: "heimdall + janus", color: C.blue, pct: 0.72 },
    { v: n(s.totals.ownRepos), l: "own public repos", sub: `${s.totals.forkRepos} forks kept apart`, color: C.green, pct: 0.55 },
    { v: "36,550", l: "job boards mapped", sub: "hunt, MIT", color: C.violet, pct: 0.88 },
  ];
  const pad = 44;
  const gap = 20;
  const cw = (W - pad * 2 - gap * (cells.length - 1)) / cells.length;

  const cols = cells
    .map((c, i) => {
      const x = pad + i * (cw + gap);
      const barW = (cw - 48) * c.pct;
      return `<g class="n${i}">
<rect x="${x}" y="16" width="${cw}" height="${H - 36}" rx="14" fill="url(#g-card)" stroke="${C.border}" stroke-width="1"/>
<g clip-path="inset(0 round 14px)"><rect x="${x - 60}" y="16" width="60" height="${H - 36}" fill="url(#g-sheen)" class="sheen${i}"/></g>
<rect x="${x}" y="16" width="${cw}" height="3" rx="1.5" fill="${c.color}" opacity="0.8"/>
${t(x + 24, 64, c.v, { size: 33, weight: 600, ls: -0.8 })}
${t(x + 24, 90, c.l, { size: 14, opacity: 0.92 })}
${t(x + 24, 111, c.sub, { family: MONO, size: 11, fill: C.dim })}
<rect x="${x + 24}" y="${H - 26}" width="${cw - 48}" height="2" rx="1" fill="${C.border}"/>
<rect x="${x + 24}" y="${H - 26}" width="${barW}" height="2" rx="1" fill="${c.color}" opacity="0.85" class="bar${i}"/>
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
.n${i}{animation:rise .8s ${EASE.out} both;animation-delay:${(0.08 + i * 0.09).toFixed(2)}s}
.sheen${i}{animation:sweep 7s ${EASE.inOut} infinite;animation-delay:${(i * 0.9).toFixed(2)}s}
.bar${i}{transform-box:fill-box;transform-origin:left center;animation:growBar 6s ${EASE.inOut} infinite;animation-delay:${(i * 0.25).toFixed(2)}s}
@keyframes growBar{0%,100%{transform:scaleX(1);opacity:.85}50%{transform:scaleX(.995);opacity:1}}`
      )
      .join("\n"),
  });
}

/* ── per-card micro glyph ───────────────────────────────────────────────── */

function glyph(kind, x, y) {
  // 34x34 box anchored at x,y. Each one has its own ambient loop.
  if (kind === "memory") {
    const rows = [0, 1, 2]
      .map(
        (i) =>
          `<rect x="${x}" y="${y + 6 + i * 8}" width="30" height="5" rx="2.5" fill="${C.blue}" class="mem${i}"/>`
      )
      .join("\n");
    return `<g>${rows}</g><style>
.mem0{animation:memPulse 3.6s ${EASE.inOut} infinite}
.mem1{animation:memPulse 3.6s ${EASE.inOut} infinite;animation-delay:.22s}
.mem2{animation:memPulse 3.6s ${EASE.inOut} infinite;animation-delay:.44s}
@keyframes memPulse{0%,100%{opacity:.35;transform:translateX(0)}45%{opacity:1;transform:translateX(4px)}}
</style>`;
  }
  if (kind === "verdict") {
    return `<g>
<circle cx="${x + 15}" cy="${y + 15}" r="14" fill="none" stroke="${C.blueDim}" stroke-width="1.5"/>
<path d="M${x + 8} ${y + 15.5} L${x + 13} ${y + 21} L${x + 23} ${y + 9}" fill="none" stroke="${C.blue}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" class="tick"/>
</g><style>
.tick{animation:tickDraw 4.4s ${EASE.inOut} infinite}
@keyframes tickDraw{0%,8%{stroke-dashoffset:1;opacity:.25}35%,78%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:1;opacity:.25}}
</style>`;
  }
  if (kind === "shield") {
    return `<g>
<path d="M${x + 15} ${y + 2} L${x + 27} ${y + 8} V${y + 17} C${x + 27} ${y + 24} ${x + 21} ${y + 28} ${x + 15} ${y + 30} C${x + 9} ${y + 28} ${x + 3} ${y + 24} ${x + 3} ${y + 17} V${y + 8} Z" fill="none" stroke="${C.amberDim}" stroke-width="1.5" pathLength="1" stroke-dasharray="1" class="shieldLine"/>
<path d="M${x + 15} ${y + 2} L${x + 27} ${y + 8} V${y + 17} C${x + 27} ${y + 24} ${x + 21} ${y + 28} ${x + 15} ${y + 30} C${x + 9} ${y + 28} ${x + 3} ${y + 24} ${x + 3} ${y + 17} V${y + 8} Z" fill="${C.amber}" opacity="0.08" class="shieldFill"/>
</g><style>
.shieldLine{animation:shieldDraw 5s ${EASE.inOut} infinite}
@keyframes shieldDraw{0%,10%{stroke-dashoffset:1;stroke:${C.amberDim}}40%,80%{stroke-dashoffset:0;stroke:${C.amber}}100%{stroke-dashoffset:1;stroke:${C.amberDim}}}
.shieldFill{animation:pulseGlow 5s ease-in-out infinite}
</style>`;
  }
  if (kind === "wire") {
    // job boards: nodes lighting up along a bus
    const nodes = [0, 1, 2, 3]
      .map(
        (i) =>
          `<circle cx="${x + 5 + i * 8}" cy="${y + (i % 2 === 0 ? 12 : 20)}" r="3" fill="${C.violet}" class="node${i}"/>`
      )
      .join("\n");
    return `<g>
<path d="M${x + 5} ${y + 12} L${x + 13} ${y + 20} L${x + 21} ${y + 12} L${x + 29} ${y + 20}" fill="none" stroke="${C.violet}" stroke-opacity="0.4" stroke-width="1.2"/>
${nodes}
</g><style>
.node0{animation:nodeOn 3.2s ${EASE.inOut} infinite}
.node1{animation:nodeOn 3.2s ${EASE.inOut} infinite;animation-delay:.2s}
.node2{animation:nodeOn 3.2s ${EASE.inOut} infinite;animation-delay:.4s}
.node3{animation:nodeOn 3.2s ${EASE.inOut} infinite;animation-delay:.6s}
@keyframes nodeOn{0%,100%{opacity:.25;r:3}40%{opacity:1;r:3.8}}
</style>`;
  }
  // waveform (Lumina): bars breathing like a signal
  const bars = Array.from({ length: 9 }, (_, i) => {
    const h = 4 + ((i * 7) % 13);
    return `<rect x="${x + i * 4}" y="${y + 17 - h / 2}" width="2.2" height="${h}" rx="1.1" fill="${C.amber}" class="wv" style="animation-delay:${(i * 0.11).toFixed(2)}s"/>`;
  }).join("\n");
  return `<g>${bars}</g><style>
.wv{transform-box:fill-box;transform-origin:center;animation:waveBreathe 2.6s ${EASE.inOut} infinite}
@keyframes waveBreathe{0%,100%{transform:scaleY(.45);opacity:.5}45%{transform:scaleY(1);opacity:1}}
</style>`;
}

/* ── project card ───────────────────────────────────────────────────────── */

function card({ layer, name, desc, meta, accent = C.amber, glyphKind, w = 410, h = 186 }) {
  const lines = wrap(desc, w - 56, 14, 400).slice(0, 3);
  const descSVG = lines
    .map((l, i) => t(28, 116 + i * 21, l, { size: 14, fill: C.muted }))
    .join("\n");
  const uid = name.replace(/[^a-z0-9]/gi, "");

  const body = `
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="url(#g-card)" stroke="${C.border}" stroke-width="1"/>
<g clip-path="inset(0 round 16px)">
  <rect x="-70" y="0" width="70" height="${h}" fill="url(#g-sheen)" class="csheen"/>
  <rect x="0" y="0" width="${w}" height="${h}" fill="url(#g-glow${accent === C.amber ? "Amber" : "Blue"})" opacity="0.1" class="cglow"/>
</g>
<rect x="0.5" y="0.5" width="${w - 1}" height="3" rx="1.5" fill="${accent}" opacity="0.8"/>
<rect x="0.5" y="0.5" width="86" height="3" rx="1.5" fill="${accent}" class="ctop"/>

${t(28, 36, layer, { family: MONO, size: 11, weight: 500, ls: 1.9, fill: accent, upper: true })}
${t(28, 78, name, { size: 25, weight: 600, ls: -0.7 })}

<g transform="translate(${w - 66}, 26)" class="cglyph">${glyph(glyphKind, 0, 0)}</g>

${descSVG}
${rule(28, h - 44, w - 56, { color: C.border })}
${t(28, h - 22, meta, { family: MONO, size: 11.5, fill: C.dim })}
`;
  return frame(w, h, body, {
    title: `${name}: ${desc}`,
    extraCSS: `
.csheen{animation:sweep 8.5s ${EASE.inOut} infinite;animation-delay:${(name.length % 4) * 0.8}s}
.cglow{animation:pulseGlow 6.5s ease-in-out infinite}
.ctop{transform-box:fill-box;transform-origin:left center;animation:ctopGrow 5.5s ${EASE.inOut} infinite}
@keyframes ctopGrow{0%,100%{transform:scaleX(1);opacity:.55}45%{transform:scaleX(1.55);opacity:1}}
.cglyph{animation:glyphFloat 7s ${EASE.inOut} infinite}
@keyframes glyphFloat{0%,100%{transform:translate(0,0)}50%{transform:translate(0,-3px)}}
`,
  });
}

/* ── the stack: a packet descending the layers ──────────────────────────── */

function stack() {
  const W = 1200;
  const H = 364;
  const layers = [
    ["L0", "Surface", "the page, the pitch, the CLI", 0.44, C.blue],
    ["L1", "Now", "what I am actually working on", 0.51, C.blue],
    ["L2", "Memory", "heimdall — search it, trust the hit", 0.58, C.blue],
    ["L3", "Judgment", "janus — did that tool call fail?", 0.65, C.blue],
    ["L4", "Boundary", "Aegis — egress off, container dropped", 0.72, C.amber],
    ["L5", "Hardware", "Lumina — words read without speech", 0.79, C.amber],
  ];
  const x0 = 64;
  const wMax = W - 128;
  const rowH = 40;
  const gap = 9;
  const y0 = 44;
  const rowY = (i) => y0 + i * (rowH + gap);

  const rows = layers
    .map(([id, name, what, frac, accent], i) => {
      const y = rowY(i);
      const w = Math.round(wMax * frac);
      return `<g class="l${i}">
<rect x="${x0}" y="${y}" width="${w}" height="${rowH}" rx="9" fill="${C.panel}" stroke="${C.border}" stroke-width="1"/>
<g clip-path="inset(0 round 9px)"><rect x="${x0 - 120}" y="${y}" width="120" height="${rowH}" fill="url(#g-sheen)" class="lsheen${i}"/></g>
<rect x="${x0}" y="${y}" width="3" height="${rowH}" rx="1.5" fill="${accent}" opacity="${(0.5 + i * 0.08).toFixed(2)}" class="lbar${i}"/>
${t(x0 + 20, y + 25, id, { family: MONO, size: 13, weight: 500, fill: accent, ls: 1 })}
${t(x0 + 60, y + 25, name, { size: 15.5, weight: 600 })}
${t(x0 + 196, y + 25, what, { size: 13.5, fill: C.muted })}
</g>`;
    })
    .join("\n");

  // A packet that descends one layer at a time, pausing on each, then resets.
  const stops = layers.map((_, i) => rowY(i) + rowH / 2);
  const travel = stops[stops.length - 1] - stops[0];
  const packet = `
<g class="packetG">
  <circle cx="${x0 - 22}" cy="${stops[0]}" r="9" fill="url(#g-glowAmber)" opacity="0.9" class="packetGlow"/>
  <circle cx="${x0 - 22}" cy="${stops[0]}" r="3" fill="${C.amber}"/>
</g>`;

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect width="${W}" height="${H}" fill="url(#p-dots)" opacity="0.5"/>
${t(64, 26, "six layers, six repos you can clone", {
    family: MONO,
    size: 11,
    ls: 2,
    fill: C.dim,
    upper: true,
  })}
<g class="spineG">
  <rect x="${x0 - 23}" y="${stops[0]}" width="2" height="${travel}" rx="1" fill="${C.amber}" opacity="0.22"/>
</g>
${rows}
${packet}
`;
  return frame(W, H, body, {
    title: "The stack, top to bottom: surface, now, memory, judgment, boundary, hardware.",
    extraCSS: `
${layers
  .map(
    (_, i) => `
.l${i}{animation:rise .7s ${EASE.out} both;animation-delay:${(0.06 + i * 0.09).toFixed(2)}s}
.lsheen${i}{animation:sweep 9s ${EASE.inOut} infinite;animation-delay:${(i * 1.1).toFixed(2)}s}
.lbar${i}{animation:pulseGlow 4.2s ease-in-out infinite;animation-delay:${(i * 0.35).toFixed(2)}s}`
  )
  .join("\n")}
.spineG{transform-box:fill-box;transform-origin:top center;animation:spine 9s ${EASE.inOut} infinite}
.packetG{animation:descend 9s ${EASE.inOut} infinite}
@keyframes descend{
  0%{transform:translateY(0);opacity:0}
  6%{opacity:1}
  ${layers
    .map(
      (_, i) =>
        `${(8 + i * 13).toFixed(0)}%{transform:translateY(${(stops[i] - stops[0]).toFixed(1)}px);opacity:1}`
    )
    .join("\n  ")}
  88%{transform:translateY(${travel.toFixed(1)}px);opacity:1}
  100%{transform:translateY(${travel.toFixed(1)}px);opacity:0}
}
.packetGlow{transform-box:fill-box;transform-origin:center;animation:packetPulse 1.1s ease-in-out infinite}
@keyframes packetPulse{0%,100%{transform:scale(1);opacity:.7}50%{transform:scale(1.5);opacity:1}}
`,
  });
}

/* ── agent loop (the signature diagram) ─────────────────────────────────── */

function loopDiagram() {
  const W = 1200;
  const H = 300;
  const cx = W / 2;
  const cy = 152;
  const R = 96;
  // Clockwise from the top, so the travelling highlight runs the same direction
  // as the orbit dot. deg=0 → top, 90 → right, 180 → bottom, 270 → left.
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
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="34" fill="${C.panel}" stroke="${C.borderHi}" stroke-width="1" class="nodeC${i}"/>
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="34" fill="url(#g-glowBlue)" opacity="0.35" class="nodeG${i}"/>
${t(x.toFixed(1), (y + 4).toFixed(1), label, {
  family: MONO,
  size: 12,
  fill: C.muted,
  anchor: "middle",
  ls: 0.6,
})}
</g>`
    )
    .join("\n");

  // Arrows between consecutive nodes, drawn with a dash flow.
  const arcs = nodes
    .map((a, i) => {
      const b = nodes[(i + 1) % nodes.length];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const dx = mx - cx;
      const dy = my - cy;
      const len = Math.hypot(dx, dy) || 1;
      const ctrlX = mx + (dx / len) * 22;
      const ctrlY = my + (dy / len) * 22;
      return `<path d="M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${ctrlX.toFixed(1)} ${ctrlY.toFixed(
        1
      )} ${b.x.toFixed(1)} ${b.y.toFixed(1)}" fill="none" stroke="${C.blueDim}" stroke-width="1.6" class="arc${i}"/>`;
    })
    .join("\n");

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.border}" stroke-width="1" stroke-dasharray="3 7" class="dashRing"/>
<circle cx="${cx}" cy="${cy}" r="${R - 1}" fill="none" stroke="${C.border}" stroke-width="1" opacity="0.4"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#g-glowBlue)" opacity="0.16"/>
${arcs}
<g class="orbit">
  <circle cx="${cx}" cy="${cy - R}" r="5" fill="${C.amber}"/>
  <circle cx="${cx}" cy="${cy - R}" r="11" fill="url(#g-glowAmber)" class="orbitGlow"/>
</g>
${nodeSVG}
${t(cx, 26, "the loop every step of mine runs through", {
    family: MONO,
    size: 11,
    ls: 2,
    fill: C.dim,
    anchor: "middle",
    upper: true,
  })}
${t(cx, H - 18, "every step leaves an artefact the next one can check", {
    family: MONO,
    size: 11.5,
    fill: C.faint,
    anchor: "middle",
  })}
`;
  return frame(W, H, body, {
    title:
      "The agent loop: plan, build, review, verify, and around again. Every step leaves an artefact the next one can check.",
    extraCSS: `
.dashRing{transform-box:fill-box;transform-origin:center;animation:spin 40s linear infinite}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
.orbit{transform-box:fill-box;transform-origin:center;animation:spin 9s linear infinite}
.orbitGlow{animation:pulseGlow 1.6s ease-in-out infinite}
${nodes
  .map(
    (_, i) => `
.nodeC${i}{animation:nodeLit 9s ${EASE.inOut} infinite;animation-delay:${(i * 2.25).toFixed(2)}s}
.nodeG${i}{animation:nodeGlow 9s ${EASE.inOut} infinite;animation-delay:${(i * 2.25).toFixed(2)}s}
@keyframes nodeLit{0%,100%{stroke:${C.borderHi};fill:${C.panel}}12%{stroke:${C.amber};fill:${C.panelHi}}30%{stroke:${C.borderHi};fill:${C.panel}}}
@keyframes nodeGlow{0%,100%{opacity:.12}12%{opacity:.85}30%{opacity:.12}}`
  )
  .join("\n")}
${nodes
  .map(
    (_, i) => `
.arc${i}{stroke-dasharray:6 10;animation:arcFlow 2.2s linear infinite;animation-delay:${(i * 0.4).toFixed(2)}s}
@keyframes arcFlow{from{stroke-dashoffset:32}to{stroke-dashoffset:0}}`
  )
  .join("\n")}
`,
  });
}

/* ── terminal replay: it retypes itself, forever ────────────────────────── */

function terminal() {
  const W = 1200;
  const H = 340;
  const lines = [
    ["cmd", "whoami"],
    ["out", "deva — builds the machine an agent runs on"],
    ["cmd", "layers --count"],
    ["out", "6  surface · now · memory · judgment · boundary · hardware"],
    ["cmd", "heimdall search 'where is auth handled'"],
    ["ok", "[STRONG] src/auth/session.ts:41 — verified on disk"],
    ["cmd", "cat now.txt"],
    ["out", "Lumina — a band that reads silently formed words, decoded on device"],
    ["cmd", "sudo hire me"],
    ["out", "opening mail to arihantdeva@gmail.com"],
  ];

  const lineH = 25;
  const top = 78;
  const x0 = 40;
  const CMD_X = x0 + 132;

  const CYCLE = 20; // seconds for one full replay
  const TYPE_START = 0.6; // leave room for the fade-in
  const PER_LINE = 1.5;
  const HOLD = 3.2;

  let svgLines = "";
  let cssLines = "";

  lines.forEach(([kind, text], i) => {
    const y = top + i * lineH;
    const isCmd = kind === "cmd";
    const nChars = text.length;
    const tStart = TYPE_START + i * PER_LINE;
    const tEnd = tStart + Math.min(1.05, 0.38 + nChars * 0.016);

    // Typed reveal: each line is fully present in the document (screen
    // readers and glyph metrics need it) and clipped open, character by
    // character, with a steps() timing so it reads as typing.
    const body = isCmd
      ? `${t(x0, y, "deva@local ~", { family: MONO, size: 14, fill: C.green })}
${t(x0 + 112, y, "$", { family: MONO, size: 14, fill: C.dim })}
${t(CMD_X, y, text, { family: MONO, size: 14 })}`
      : `${t(CMD_X, y, text, {
          family: MONO,
          size: 14,
          fill: kind === "ok" ? C.blue : C.muted,
        })}`;

    svgLines += `<g clip-path="url(#clip${i})">${body}</g>\n`;

    const pStart = ((tStart / CYCLE) * 100).toFixed(2);
    const pEnd = ((tEnd / CYCLE) * 100).toFixed(2);

    // Character-by-character reveal. clip-path has no "width in ch", so the
    // line is wrapped in a clipPath whose rect width is animated in user units,
    // stepped once per character so it reads as typing rather than a wipe.
    const lineW = Math.ceil(nChars * 8.45) + 6;
    const steps = Math.max(2, Math.min(48, nChars));
    const cid = `clip${i}`;
    svgLines += `<clipPath id="${cid}"><rect x="${CMD_X}" y="${y - 18}" width="0" height="24" class="cr${i}"/></clipPath>\n`;

    cssLines += `
.cr${i}{animation:cr${i} ${CYCLE}s steps(${steps},end) infinite}
@keyframes cr${i}{
  0%,${pStart}%{width:0}
  ${pEnd}%,100%{width:${lineW}px}
}`;

    // A caret that rides the leading edge while the line types.
    svgLines += `<rect x="${CMD_X}" y="${y - 12}" width="8" height="15" fill="${C.amber}" class="caret${i}" opacity="0"/>\n`;
    cssLines += `
.caret${i}{animation:caret${i} ${CYCLE}s steps(${steps},end) infinite}
@keyframes caret${i}{
  0%,${pStart}%{transform:translateX(0);opacity:0}
  ${pStart}%{transform:translateX(0);opacity:1}
  ${pEnd}%{transform:translateX(${lineW}px);opacity:1}
  ${pEnd}%{transform:translateX(${lineW}px);opacity:0}
}`;
  });

  // Everything clears at the top of the cycle, then the replay begins again.
  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect width="${W}" height="${H}" fill="url(#p-dots)" opacity="0.28"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="#0B0B0E" stroke="${C.border}" stroke-width="1"/>
<path d="M0.5 16.5a16 16 0 0 1 16-16h${W - 33}a16 16 0 0 1 16 16v26.5h-${W - 1}z" fill="${C.panel}"/>
${rule(0.5, 43, W - 1, { color: C.border })}
<circle cx="28" cy="22" r="5.5" fill="${C.red}" opacity="0.9"/>
<circle cx="48" cy="22" r="5.5" fill="${C.amber}" opacity="0.9"/>
<circle cx="68" cy="22" r="5.5" fill="${C.green}" opacity="0.9"/>
${t(W / 2, 27, "deva@local — zsh", {
    family: MONO,
    size: 12,
    fill: C.dim,
    anchor: "middle",
  })}
<rect x="${CMD_X}" y="${top + lines.length * lineH - 12}" width="9" height="16" fill="${C.amber}" class="liveCaret"/>
${svgLines}
`;
  return frame(W, H, body, {
    title:
      "A replay of the deva terminal: whoami, layers, a heimdall search, and sudo hire me.",
    extraCSS: `
${cssLines}
.liveCaret{animation:blink 1.1s steps(1,end) infinite}
`,
  });
}

/* ── asset manifest ─────────────────────────────────────────────────────── */

function assets(s) {
  const list = [];
  const add = (name, fn) => list.push([name, fn]);

  add("hero.svg", () => hero());
  add("numbers.svg", () => numbers(s));
  add("stack.svg", () => stack());
  add("loop.svg", () => loopDiagram());
  add("terminal.svg", () => terminal());

  const pills = [
    ["l0", "Surface"],
    ["l1", "Now"],
    ["l2", "Memory"],
    ["l3", "Judgment"],
    ["l4", "Boundary"],
    ["l5", "Hardware"],
  ];
  pills.forEach(([id, label], i) => add(`nav-${id}.svg`, () => navPill(label, i)));

  const cards = {
    heimdall: {
      layer: "L2 · Memory",
      name: "heimdall",
      desc: "Agent memory that beats grep. Ranked, verified hits across every repo on the machine, each carrying a trust verdict so an agent never acts on a dead path or a hallucinated match.",
      meta: `stars ${s.repos.heimdall?.stars ?? 0} · JavaScript · MCP · edit-log sync`,
      accent: C.blue,
      glyphKind: "memory",
    },
    janus: {
      layer: "L3 · Judgment",
      name: "janus",
      desc: "A calibrated 30B classifier that reads a failed agent tool call and returns a typed verdict in one forward pass. No sampling, no reasoning trace. Honest negatives kept.",
      meta: "single-token masking · PyTorch · 175 tests",
      accent: C.blue,
      glyphKind: "verdict",
    },
    aegis: {
      layer: "L4 · Boundary",
      name: "Aegis",
      desc: "Off-screen computer-use sandbox: an ephemeral, capability-dropped container with default-deny egress, plus an isolated Tart VM for the macOS apps that cannot live in Docker.",
      meta: "Docker · Tart VM · default-deny egress",
      accent: C.amber,
      glyphKind: "shield",
    },
    partner: {
      layer: "L2 · Memory",
      name: "agent-partner",
      desc: "A collaborative agent that never forgets you. Persistent, auditable memory exposed as honest [STRONG] and [WEAK] verdicts instead of confident guesses.",
      meta: "Gemini · GenAI SDK · Cloud Run",
      accent: C.blue,
      glyphKind: "memory",
    },
    hunt: {
      layer: "L3 · Judgment",
      name: "hunt",
      desc: "Open job-board explorer. 36,550 discovered company career boards across Workday, Greenhouse, Lever, Ashby and iCIMS, behind a self-hosted FastAPI dashboard.",
      meta: "FastAPI · 36,550 boards · MIT",
      accent: C.violet,
      glyphKind: "wire",
    },
    lumina: {
      layer: "L5 · Hardware",
      name: "Lumina",
      desc: "A wearable band that reads words you form silently, mouth or whisper, decodes them on the device, and performs the intent inside software you already use. Only text leaves it.",
      meta: "8-channel dry EMG · on-device decode",
      accent: C.amber,
      glyphKind: "wave",
    },
  };
  for (const [k, cfg] of Object.entries(cards)) add(`card-${k}.svg`, () => card(cfg));

  return list;
}

/* ── main: two passes ───────────────────────────────────────────────────── */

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
  if (!existsSync(tmplPath)) {
    console.log("no README.tmpl.md — skipping README");
    return;
  }
  const toks = {
    DATE: s.generatedAt,
    STARS: n(s.totals.stars),
    NPM: n(s.totals.npmDownloads),
    REPOS: n(s.totals.ownRepos),
    FOLLOWERS: n(s.user.followers),
    STAR_HEIMDALL: n(s.repos.heimdall?.stars ?? 0),
    STAR_JANUS: n(s.repos.janus?.stars ?? 0),
    STAR_AEGIS: n(s.repos.Aegis?.stars ?? 0),
    STAR_PARTNER: n(s.repos["agent-partner"]?.stars ?? 0),
    STAR_HUNT: n(s.repos.hunt?.stars ?? 0),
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
