// Draws every image in assets/ and regenerates README.md from README.tmpl.md.
//
// Shape: hero, a strip of numbers, one grid of projects. No layer conceit —
// the projects are the page, and they mirror arihantdeva.com's project list,
// same names, same codes, same statuses, so the two can never disagree.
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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");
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

function hero() {
  const W = 1200;
  const H = 232;
  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<g class="grid"><rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="url(#p-grid)"/></g>
<g class="glowA"><ellipse cx="1010" cy="20" rx="300" ry="170" fill="url(#g-cool)"/></g>
<g class="glowB"><ellipse cx="100" cy="230" rx="330" ry="170" fill="url(#g-warm)"/></g>

<g class="e1">
  ${t(64, 54, "ARIHANT DEVA", { family: MONO, size: 11, weight: 500, fill: C.amber, ls: 2.6 })}
  ${t(1136, 54, "SHORT HILLS, NEW JERSEY", { family: MONO, size: 11, fill: C.muted, anchor: "end" })}
</g>

<g class="e2">
  ${t(62, 122, "Things I build.", { family: SERIF, size: 54, fill: C.fg })}
</g>

<g class="e3">
  ${t(62, 160, "Research systems, trading systems, and wearable hardware. Currently a band that reads", {
    family: SERIF,
    size: 20,
    fill: C.fg2,
  })}
  ${t(62, 185, "the words you form silently. Everything below is open, or was, or is still running.", {
    family: SERIF,
    size: 20,
    fill: C.fg2,
  })}
</g>

<g class="e4">
  ${rule(62, 210, 660, { color: C.line, h: 1 })}
  ${rule(62, 210, 84, { color: C.amber, h: 1 })}
  <rect x="62" y="209.2" width="660" height="1.6" fill="url(#g-fade)" class="scanBar"/>
</g>
`;
  return frame(W, H, body, {
    title:
      "Arihant Deva builds research systems, trading systems, and wearable hardware. Lumina, Leviathan, Janus, Heimdall and more.",
    extraCSS: `
.grid{animation:gridShift 30s ${EASE.lin} infinite}
.glowA{transform-box:fill-box;transform-origin:center;animation:driftGlow 22s ${EASE.inOut} infinite}
.glowB{transform-box:fill-box;transform-origin:center;animation:driftGlow 27s ${EASE.inOut} infinite reverse}
.scanBar{transform-box:fill-box;transform-origin:left center;animation:scanBar 6s ${EASE.inOut} infinite}
@keyframes scanBar{0%{transform:translateX(0) scaleX(.2);opacity:.9}50%{transform:translateX(470px) scaleX(.55);opacity:.4}100%{transform:translateX(0) scaleX(.2);opacity:.9}}
.e1{animation:fade 1s ${EASE.out} both}
.e2{animation:rise 1s ${EASE.out} both;animation-delay:.08s}
.e3{animation:rise 1s ${EASE.out} both;animation-delay:.2s}
.e4{animation:fade 1s ${EASE.out} both;animation-delay:.36s}
`,
  });
}

/* ── numbers ────────────────────────────────────────────────────────────── */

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

/* ── project grid ───────────────────────────────────────────────────────── */

// One image, every project. Mirrors arihantdeva.com's list exactly: same
// names, codes and statuses, so the two pages cannot drift apart.
function projects() {
  const projects = [
    ["LUM-001", "Lumina", "Wearable intent interface: reads words you form silently", "In development", C.amber],
    ["JNS-013", "Janus", "Non-autoregressive guard for agent tool calls", "Open source", C.blueprintLine],
    ["HMD-011", "Heimdall", "Agent memory that beats grep, with trust verdicts", "Open source", C.blueprintLine],
    ["AGS-010", "Aegis", "Hardened off-screen computer-use sandbox", "Open source", C.rust],
    ["TSN-012", "TrueSniper", "Rust WebReg sniper that enrolls, at 6:00 sharp", "Open source", C.rust],
    ["HNT-005", "Hunt", "Job-board explorer over 36,550 company boards", "Open source", C.rust],
    ["ART-008", "Artemis", "Autonomous application engine, tailors and files", "Running", C.phosphor],
    ["JRV-002", "Jarvis", "Local voice agent, entirely on-device", "Running", C.phosphor],
    ["CONT-005", "Content Engines", "Content automation monorepo across five platforms", "Running", C.phosphor],
    ["NXP-007", "Nexus Pathfinder", "Deterministic RAG console for logistics routing", "Beta", C.fg2],
    ["INQ-004", "Inquire", "Tenant management platform", "Beta", C.fg2],
    ["LVT-001", "Leviathan", "Autonomous equity research: ticker in, deck out", "Sunset", C.muted],
  ];

  const cols = 2;
  const PAD = 44;
  const cw = (1200 - PAD * 2 - 28) / cols;
  const ch = 62;
  const gapY = 6;
  const top = 44;

  const rows = projects
    .map(([code, name, line, status, accent], i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = PAD + col * (cw + 28);
      const y = top + row * (ch + gapY);
      return `<g class="p${i}">
${rule(x, y, cw, { color: C.line, h: 1, opacity: 0.7 })}
<rect x="${x}" y="${y + 1}" width="2.5" height="${ch - 10}" fill="${accent}" opacity="0.75" class="bar${i}"/>
${t(x + 16, y + 24, name, { family: MONO, size: 15, weight: 700, fill: C.fg, ls: -0.3 })}
${t(x + cw - 12, y + 24, code, { family: MONO, size: 9.5, fill: C.dim, anchor: "end" })}
${t(x + 16, y + 43, line, { family: SERIF, size: 13.5, fill: C.fg2 })}
${t(x + cw - 12, y + 43, status, { family: MONO, size: 9.5, fill: accent, anchor: "end", opacity: 0.9 })}
</g>`;
    })
    .join("\n");

  const H = top + 6 * (ch + gapY) + 14;

  return frame(
    1200,
    H,
    `
<rect width="1200" height="${H}" fill="${C.bg}"/>
${t(44, 28, "TWELVE PROJECTS, MOSTLY OPEN SOURCE", { family: MONO, size: 10, fill: C.muted, ls: 1.6 })}
${rows}
`,
    {
      title:
        "Twelve projects: Lumina, Janus, Heimdall, Aegis, TrueSniper, Hunt, Artemis, Jarvis, Content Engines, Nexus Pathfinder, Inquire, Leviathan.",
      extraCSS: projects
        .map(
          (_, i) => `
.p${i}{animation:rise .6s ${EASE.out} both;animation-delay:${(0.04 + i * 0.045).toFixed(3)}s}
.bar${i}{animation:hairline 4.5s ${EASE.inOut} infinite;animation-delay:${(i * 0.23).toFixed(2)}s}`
        )
        .join("\n"),
    }
  );
}

/* ── manifest ───────────────────────────────────────────────────────────── */

function assets(s) {
  return [
    ["hero.svg", () => hero()],
    ["numbers.svg", () => numbers(s)],
    ["projects.svg", () => projects()],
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

function pass2(list) {
  mkdirSync(ASSETS, { recursive: true });
  let total = 0;
  for (const [name, fn] of list) {
    activeImage = name;
    const svg = fn();
    writeFileSync(join(ASSETS, name), svg);
    const bytes = Buffer.byteLength(svg);
    total += bytes;
    console.log(`  assets/${name.padEnd(16)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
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
