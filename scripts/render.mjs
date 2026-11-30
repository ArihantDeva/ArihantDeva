// Draws every image in assets/ and regenerates README.md from README.tmpl.md.
// No image service, no GIFs, no JavaScript at view time: plain SVG with CSS
// keyframes, the Geist faces subset to the exact characters each image draws
// and inlined, so nothing depends on a third-party font CDN when viewed.
//
//   node scripts/render.mjs             # draw + write README.md
//   node scripts/render.mjs --no-readme
//
// Two passes: pass 1 records which glyphs each image needs, the subsetter
// builds only those, pass 2 inlines them. Without that, every SVG would carry
// all six faces (~339 KB) and the page would load ~6 MB of font data.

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
  panel: "#101013",
  panelHi: "#16161B",
  border: "#212128",
  borderHi: "#2E2E38",
  text: "#EDEDF0",
  muted: "#86868F",
  dim: "#5A5A63",
  amber: "#F5B544",
  blue: "#7C93FF",
  green: "#5FD08A",
  red: "#FF6B6B",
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

// pass-1 state: image name → face key → Set of characters
let collecting = null;
let activeImage = null;
const charsets = new Map();

function record(family, weight, str) {
  if (!collecting) return;
  const key = `${family}:${weight}`;
  const image = activeImage;
  if (!charsets.has(image)) charsets.set(image, new Map());
  const perImage = charsets.get(image);
  if (!perImage.has(key)) perImage.set(key, new Set());
  const set = perImage.get(key);
  for (const ch of String(str)) set.add(ch);
}

function faceCSS(family, weight, chars) {
  const stem = FACES[`${family}:${weight}`];
  if (!stem) throw new Error(`no face for ${family}:${weight}`);
  const hash = [...chars].sort().join("").length + "-" +
    // stable short digest of the character set
    [...chars].sort().reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);
  const file = join(CACHE, `${stem}-${hash}.ttf`);
  if (!existsSync(file)) return null;
  const b64 = readFileSync(file).toString("base64");
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
}

/* ── svg primitives ─────────────────────────────────────────────────────── */

// Motion collapses to a static, final-state image when the viewer has reduced
// motion on: every element is laid out at its end position and the keyframe
// only supplies the entrance.
const MOTION = `
@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes wipe{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

function frame(width, height, body, { title, extraCSS = "" } = {}) {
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
text{font-kerning:normal}
${MOTION}
${extraCSS}
</style>
<linearGradient id="g-hero" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.panel}"/>
  <stop offset="0.55" stop-color="${C.bg}"/>
  <stop offset="1" stop-color="#0C0C10"/>
</linearGradient>
<linearGradient id="g-rule" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.amber}" stop-opacity="0.9"/>
  <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="g-card" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${C.panelHi}"/>
  <stop offset="1" stop-color="${C.panel}"/>
</linearGradient>
<pattern id="p-grid" width="40" height="40" patternUnits="userSpaceOnUse">
  <path d="M40 0H0V40" fill="none" stroke="${C.border}" stroke-width="1" stroke-opacity="0.5"/>
</pattern>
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

// Rough advance-width estimate for greedy wrapping. Deliberately slightly wide:
// wrapping one word early is better than overrunning a card edge.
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

function rule(x, y, w, { color = C.border, h = 1, opacity = 1 } = {}) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${
    opacity === 1 ? "" : ` opacity="${opacity}"`
  }/>`;
}

// Geist has no star glyph, so a star is drawn, never typed.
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

function hero(s) {
  const W = 1200;
  const H = 320;
  const body = `
<rect width="${W}" height="${H}" fill="url(#g-hero)"/>
<rect width="${W}" height="${H}" fill="url(#p-grid)" opacity="0.32"/>
<rect x="0" y="0" width="${W}" height="2" fill="url(#g-rule)" class="sweepline"/>

<g class="r1">
${t(64, 62, "DEVA", { family: MONO, size: 12, weight: 500, ls: 3.6, fill: C.amber })}
${t(116, 62, "open source, one layer at a time", { family: MONO, size: 12, ls: 0.4, fill: C.dim })}
</g>

<g class="r2">
${t(62, 152, "I build the machine an agent runs on.", {
  size: 50,
  weight: 600,
  ls: -1.5,
})}
</g>

<g class="r3">
${t(62, 196, "Down the stack from software: memory the agent can search and trust, judgment on", {
  size: 20,
  fill: C.muted,
})}
${t(62, 223, "whether a tool call failed, a boundary it cannot step over, and finally a band that", {
  size: 20,
  fill: C.muted,
})}
${t(62, 250, "reads the words you form without speaking them.", { size: 20, fill: C.muted })}
</g>

<g class="r4">
${rule(62, 284, 92, { color: C.amber, opacity: 0.85 })}
${rule(154, 284, 984, { color: C.border })}
</g>

<g class="r1">
${t(1138, 62, "SHORT HILLS, NEW JERSEY", { family: MONO, size: 11, ls: 2, fill: C.dim, anchor: "end" })}
${t(1138, 84, "RUTGERS · MIT · PUBLIC", { family: MONO, size: 11, ls: 2, fill: C.dim, anchor: "end" })}
</g>
`;
  return frame(W, H, body, {
    title:
      "Arihant Deva: I build the machine an agent runs on. Memory, judgment, boundary, and hardware for AI agents.",
    extraCSS: `
.r1{animation:fade .8s ease-out both}
.r2{animation:rise .8s cubic-bezier(.2,.7,.3,1) both;animation-delay:.06s}
.r3{animation:rise .8s cubic-bezier(.2,.7,.3,1) both;animation-delay:.2s}
.r4{animation:fade 1s ease-out both;animation-delay:.44s}
.sweepline{transform-origin:left center;animation:wipe 1.4s cubic-bezier(.2,.7,.3,1) both}
`,
  });
}

/* ── nav pills ──────────────────────────────────────────────────────────── */

function navPill(label) {
  const W = 170;
  const H = 36;
  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="18" fill="${C.panel}" stroke="${C.borderHi}" stroke-width="1"/>
<circle cx="17" cy="18" r="2.5" fill="${C.amber}" opacity="0.85"/>
${t(32, 23, label, {
  family: MONO,
  size: 12,
  weight: 500,
  ls: 1.7,
  fill: C.muted,
  upper: true,
})}
`;
  return frame(W, H, body, { title: `Jump to ${label}` });
}

/* ── numbers strip ──────────────────────────────────────────────────────── */

function numbers(s) {
  const W = 1200;
  const H = 152;
  const cells = [
    { v: n(s.totals.stars), l: "GitHub stars", sub: "on these projects", color: C.amber, star: true },
    { v: n(s.totals.npmDownloads), l: "npm downloads / month", sub: "heimdall + janus", color: C.blue },
    { v: n(s.totals.ownRepos), l: "own public repos", sub: `${s.totals.forkRepos} forks kept apart`, color: C.green },
    { v: "36,550", l: "job boards mapped", sub: "hunt, MIT", color: C.muted },
  ];
  const pad = 44;
  const gap = 20;
  const cw = (W - pad * 2 - gap * (cells.length - 1)) / cells.length;

  const cols = cells
    .map((c, i) => {
      const x = pad + i * (cw + gap);
      return `<g class="n${i}">
<rect x="${x}" y="16" width="${cw}" height="${H - 36}" rx="14" fill="url(#g-card)" stroke="${C.border}" stroke-width="1"/>
<rect x="${x}" y="16" width="${cw}" height="3" rx="1.5" fill="${c.color}" opacity="0.7"/>
${t(x + 24, 66, c.v, { size: 33, weight: 600, ls: -0.8 })}
${t(x + 24, 92, c.l, { size: 14, opacity: 0.92 })}
${t(x + 24, 113, c.sub, { family: MONO, size: 11, fill: C.dim })}
</g>`;
    })
    .join("\n");

  return frame(W, H, `<rect width="${W}" height="${H}" fill="${C.bg}"/>\n${cols}`, {
    title: `By the numbers: ${n(s.totals.stars)} GitHub stars, ${n(
      s.totals.npmDownloads
    )} npm downloads a month, ${s.totals.ownRepos} own public repos.`,
    extraCSS: cells
      .map(
        (_, i) =>
          `.n${i}{animation:rise .8s cubic-bezier(.2,.7,.3,1) both;animation-delay:${
            0.08 + i * 0.09
          }s}`
      )
      .join("\n"),
  });
}

/* ── project card ───────────────────────────────────────────────────────── */

function card({ layer, name, desc, meta, accent = C.amber, w = 410, h = 182 }) {
  const lines = wrap(desc, w - 56, 14, 400).slice(0, 3);
  const descSVG = lines
    .map((l, i) => t(28, 104 + i * 21, l, { size: 14, fill: C.muted }))
    .join("\n");

  const body = `
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="url(#g-card)" stroke="${C.border}" stroke-width="1"/>
<rect x="0.5" y="0.5" width="${w - 1}" height="3" rx="1.5" fill="${accent}" opacity="0.75"/>
${t(28, 36, layer, { family: MONO, size: 11, weight: 500, ls: 1.9, fill: accent, upper: true })}
${t(28, 74, name, { size: 26, weight: 600, ls: -0.7 })}
${descSVG}
${rule(28, h - 44, w - 56, { color: C.border })}
${t(28, h - 22, meta, { family: MONO, size: 11.5, fill: C.dim })}
`;
  return frame(w, h, body, { title: `${name}: ${desc}` });
}

/* ── the stack ──────────────────────────────────────────────────────────── */

function stack() {
  const W = 1200;
  const H = 356;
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
  const y0 = 40;

  const rows = layers
    .map(([id, name, what, frac, accent], i) => {
      const y = y0 + i * (rowH + gap);
      const w = Math.round(wMax * frac);
      return `<g class="l${i}">
<rect x="${x0}" y="${y}" width="${w}" height="${rowH}" rx="9" fill="${C.panel}" stroke="${C.border}" stroke-width="1"/>
<rect x="${x0}" y="${y}" width="3" height="${rowH}" rx="1.5" fill="${accent}" opacity="${(0.5 + i * 0.08).toFixed(2)}"/>
${t(x0 + 20, y + 25, id, { family: MONO, size: 13, weight: 500, fill: accent, ls: 1 })}
${t(x0 + 60, y + 25, name, { size: 15.5, weight: 600 })}
${t(x0 + 196, y + 25, what, { size: 13.5, fill: C.muted })}
</g>`;
    })
    .join("\n");

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
${t(64, 24, "six layers, six repos you can clone", { family: MONO, size: 11, ls: 2, fill: C.dim, upper: true })}
${rows}
`;
  return frame(W, H, body, {
    title: "The stack, top to bottom: surface, now, memory, judgment, boundary, hardware.",
    extraCSS: layers
      .map(
        (_, i) =>
          `.l${i}{animation:rise .7s cubic-bezier(.2,.7,.3,1) both;animation-delay:${
            0.06 + i * 0.1
          }s}`
      )
      .join("\n"),
  });
}

/* ── terminal replay ────────────────────────────────────────────────────── */

function terminal() {
  const W = 1200;
  const H = 328;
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
  const top = 74;
  const x0 = 40;

  const rows = lines
    .map(([kind, text], i) => {
      const y = top + i * lineH;
      if (kind === "cmd") {
        return `<g class="t${i}">
${t(x0, y, "deva@local ~", { family: MONO, size: 14, fill: C.green })}
${t(x0 + 112, y, "$", { family: MONO, size: 14, fill: C.dim })}
${t(x0 + 132, y, text, { family: MONO, size: 14 })}
</g>`;
      }
      const fill = kind === "ok" ? C.blue : C.muted;
      return `<g class="t${i}">${t(x0 + 132, y, text, { family: MONO, size: 14, fill })}</g>`;
    })
    .join("\n");

  const lastY = top + lines.length * lineH;
  const caret = `<g class="t${lines.length}">
${t(x0, lastY, "deva@local ~", { family: MONO, size: 14, fill: C.green })}
${t(x0 + 112, lastY, "$", { family: MONO, size: 14, fill: C.dim })}
<rect x="${x0 + 132}" y="${lastY - 13}" width="9" height="17" fill="${C.amber}" class="caret"/>
</g>`;

  const body = `
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="#0B0B0E" stroke="${C.border}" stroke-width="1"/>
<path d="M0.5 16.5a16 16 0 0 1 16-16h${W - 33}a16 16 0 0 1 16 16v26.5h-${W - 1}z" fill="${C.panel}"/>
${rule(0.5, 43, W - 1, { color: C.border })}
<circle cx="28" cy="22" r="5.5" fill="${C.red}" opacity="0.9"/>
<circle cx="48" cy="22" r="5.5" fill="${C.amber}" opacity="0.9"/>
<circle cx="68" cy="22" r="5.5" fill="${C.green}" opacity="0.9"/>
${t(W / 2, 27, "deva@local — zsh", { family: MONO, size: 12, fill: C.dim, anchor: "middle" })}
${rows}
${caret}
`;
  return frame(W, H, body, {
    title:
      "A replay of the deva terminal: whoami, layers, a heimdall search, and sudo hire me.",
    extraCSS: `
${lines
  .map(
    ([, _], i) =>
      `.t${i}{animation:fade .5s ease-out both;animation-delay:${(0.25 + i * 0.3).toFixed(2)}s}`
  )
  .join("\n")}
.t${lines.length}{animation:fade .5s ease-out both;animation-delay:${(
    0.25 +
    lines.length * 0.3
  ).toFixed(2)}s}
.caret{animation:blink 1.1s steps(1,end) infinite}
`,
  });
}

/* ── asset manifest ─────────────────────────────────────────────────────── */

function assets(s) {
  const list = [];
  const add = (name, fn) => list.push([name, fn]);

  add("hero.svg", () => hero(s));
  add("numbers.svg", () => numbers(s));
  add("stack.svg", () => stack());
  add("terminal.svg", () => terminal());

  for (const [id, label] of [
    ["l0", "Surface"],
    ["l1", "Now"],
    ["l2", "Memory"],
    ["l3", "Judgment"],
    ["l4", "Boundary"],
    ["l5", "Hardware"],
  ]) {
    add(`nav-${id}.svg`, () => navPill(label));
  }

  const cards = {
    heimdall: {
      layer: "L2 · Memory",
      name: "heimdall",
      desc: "Agent memory that beats grep. Ranked, verified hits across every repo on the machine, each carrying a trust verdict so an agent never acts on a dead path or a hallucinated match.",
      meta: `stars ${s.repos.heimdall?.stars ?? 0} · JavaScript · MCP · edit-log sync`,
      accent: C.blue,
    },
    janus: {
      layer: "L3 · Judgment",
      name: "janus",
      desc: "A calibrated 30B classifier that reads a failed agent tool call and returns a typed verdict in one forward pass. No sampling, no reasoning trace. Honest negatives kept.",
      meta: "single-token masking · PyTorch · 175 tests",
      accent: C.blue,
    },
    aegis: {
      layer: "L4 · Boundary",
      name: "Aegis",
      desc: "Off-screen computer-use sandbox: an ephemeral, capability-dropped container with default-deny egress, plus an isolated Tart VM for the macOS apps that cannot live in Docker.",
      meta: "Docker · Tart VM · default-deny egress",
      accent: C.amber,
    },
    partner: {
      layer: "L2 · Memory",
      name: "agent-partner",
      desc: "A collaborative agent that never forgets you. Persistent, auditable memory exposed as honest [STRONG] and [WEAK] verdicts instead of confident guesses.",
      meta: "Gemini · GenAI SDK · Cloud Run",
      accent: C.blue,
    },
    hunt: {
      layer: "L3 · Judgment",
      name: "hunt",
      desc: "Open job-board explorer. 36,550 discovered company career boards across Workday, Greenhouse, Lever, Ashby and iCIMS, behind a self-hosted FastAPI dashboard.",
      meta: "FastAPI · 36,550 boards · MIT",
      accent: C.blue,
    },
    lumina: {
      layer: "L5 · Hardware",
      name: "Lumina",
      desc: "A wearable band that reads words you form silently, mouth or whisper, decodes them on the device, and performs the intent inside software you already use. Only text leaves it.",
      meta: "8-channel dry EMG · on-device decode",
      accent: C.amber,
    },
  };
  for (const [k, cfg] of Object.entries(cards)) {
    add(`card-${k}.svg`, () => card(cfg));
  }
  return list;
}

/* ── main: both passes ──────────────────────────────────────────────────── */

function pass1(list) {
  collecting = true;
  charsets.clear();
  for (const [name, fn] of list) {
    activeImage = name;
    fn(); // draws into the void, records characters
  }
  collecting = false;
  activeImage = null;
}

function subsetAll() {
  mkdirSync(CACHE, { recursive: true });
  // one manifest the python subsetter can consume in a single spawn
  const jobs = [];
  for (const [image, perImage] of charsets) {
    for (const [key, chars] of perImage) {
      const [family, weight] = key.split(":");
      const stem = FACES[key];
      const hash = [...chars].sort().join("").length + "-" +
        [...chars].sort().reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);
      jobs.push({
        src: join(FONT_DIR, `${stem}.ttf`),
        out: join(CACHE, `${stem}-${hash}.ttf`),
        unicode: [...chars].map((c) => c.codePointAt(0)),
      });
    }
  }
  // dedupe identical (stem, hash) work
  const seen = new Set();
  const unique = jobs.filter((j) => {
    const k = j.out;
    if (seen.has(k) || existsSync(k)) return false;
    seen.add(k);
    return true;
  });
  if (!unique.length) {
    console.log("fonts: cache hit, nothing to subset");
    return;
  }
  const manifest = join(CACHE, "jobs.json");
  writeFileSync(manifest, JSON.stringify(unique));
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
