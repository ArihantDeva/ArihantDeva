// Twelve plates, one per project: a real diagram of what the system actually does,
// plus one line saying it plainly.
//
// The geometry is generated, not hand-placed decoration. Charts come from d3
// (line/area/arc scales, chord ribbons, force-directed graphs, treemaps), organic
// signal comes from simplex noise on a seeded PRNG so every build is identical,
// and each plate's numbers are the project's real ones. Where a number is not
// known, the plate shows structure instead of inventing a figure.

import { createNoise2D } from "simplex-noise";
import { path as d3path } from "d3-path";
import {
  line,
  area,
  arc,
  curveBasis,
  curveMonotoneX,
  curveCatmullRomClosed,
  symbol,
  symbolCircle,
  stack,
} from "d3-shape";
import { scaleLinear, scaleBand, scaleLog, scaleSqrt } from "d3-scale";
import { treemap, treemapSquarify, hierarchy } from "d3-hierarchy";
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide } from "d3-force";
import { chord, ribbon } from "d3-chord";

export const W = 1000;
export const H = 400;

const C = {
  bg: "#0B0604",
  amber: "#F7AC4D",
  amber2: "#D98941",
  phosphor: "#E5C057",
  blue: "#A8CBD4",
  blueDeep: "#176490",
  rust: "#CC6349",
  fg: "#EBE7DF",
  fg2: "#BCB7AE",
  muted: "#807971",
  line: "#38322B",
  line2: "#534C44",
};

/* ── deterministic randomness ───────────────────────────────────────────── */

// A fixed seed per plate: the drawing must be identical on every build, or the
// scheduled re-render would produce a new commit every week for no reason.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseFor = (seed) => createNoise2D(mulberry32(seed));

// Box-Muller, so a Monte Carlo is actually normal rather than visually normal.
function normals(rand, count, mean = 0, sd = 1) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const u = Math.max(rand(), 1e-9);
    const v = rand();
    out.push(mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v));
  }
  return out;
}

/* ── svg helpers ────────────────────────────────────────────────────────── */

const r1 = (v) => Math.round(v * 10) / 10;
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rect = (x, y, w, h, a = "") => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${a}/>`;
const circ = (cx, cy, rad, a = "") => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rad)}"${a}/>`;
const lineEl = (x1, y1, x2, y2, a = "") =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"${a}/>`;
const pathEl = (d, a = "") => `<path d="${d}"${a}/>`;
const g = (cls, inner) => (cls ? `<g class="${cls}">${inner}</g>` : `<g>${inner}</g>`);

// Text with an explicit family. Mono for machinery, serif for voice.
function txt(x, y, content, o = {}) {
  const {
    size = 12,
    fill = C.fg,
    anchor = "start",
    weight = 400,
    family = "mono",
    ls = 0,
    opacity = 1,
    cls = "",
  } = o;
  // Registered family names only. The @font-face rules declare
  // `font-family:'JetBrains Mono'`, and the attribute must match that name
  // without quoting it again: `font-family="'JetBrains Mono'"` is an invalid
  // attribute value, and every glyph then silently falls back to the serif.
  const f = family === "serif" ? "Instrument Serif" : "JetBrains Mono";
  const parts = [
    `x="${r1(x)}"`,
    `y="${r1(y)}"`,
    `font-family="${f}"`,
    `font-size="${size}"`,
    weight ? `font-weight="${weight}"` : "",
    `fill="${fill}"`,
    anchor !== "start" ? `text-anchor="${anchor}"` : "",
    ls ? `letter-spacing="${ls}"` : "",
    opacity !== 1 ? `opacity="${opacity}"` : "",
    cls ? `class="${cls}"` : "",
  ].filter(Boolean);
  return `<text ${parts.join(" ")}>${esc(content)}</text>`;
}

/* ── text measurement ───────────────────────────────────────────────────── */

// Widths are read from the real font tables, not estimated. Instrument Serif is
// proportional and the spread is wide ("I" is 0.249em, "W" is 0.651em), so a
// character-count wrap either overflows the sheet or leaves a hole in it.
import { readFileSync as readSync } from "node:fs";
import { dirname as dirOf, join as joinPath } from "node:path";
import { fileURLToPath as urlToPath } from "node:url";

const METRICS = JSON.parse(
  readSync(joinPath(dirOf(urlToPath(import.meta.url)), "fonts/metrics.json"), "utf8")
);

// JetBrains Mono is monospaced at exactly 0.60em, measured from the same tables.
const MONO_ADVANCE = 0.6;

function advance(text, family, size, letterSpacing = 0) {
  const table = family === "serif" ? METRICS["Instrument Serif"].widths : null;
  let em = 0;
  for (const ch of text) {
    em += table ? table[ch] ?? table["?"] ?? 0.5 : MONO_ADVANCE;
  }
  return em * size + [...text].length * letterSpacing;
}

// Greedy wrap against measured width. Words are never broken: a plate whose copy
// cannot fit is a copy problem, and the verify gate will say so.
function wrap(text, maxWidth, family, size, letterSpacing = 0) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (advance(candidate, family, size, letterSpacing) <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/* ── shared chrome ──────────────────────────────────────────────────────── */

const MONO = (x, y, s, o = {}) => txt(x, y, s, { family: "mono", ...o });
const SERIF = (x, y, s, o = {}) => txt(x, y, s, { family: "serif", ...o });

// Every plate shares the same header: number, name, status, and the one line.
// The explanation is two or three plain sentences wide enough to actually read:
// no acronym, no name the reader has to already know, nothing that needs the
// project explained to explain the project. It wraps against measured font
// metrics, so a longer rewrite moves the rule rather than running past it.
const COPY_SIZE = 18;
const COPY_LEADING = 1.42;
const COPY_WIDTH = 932;
const COPY_TOP = 54;

export function headerHeight(copy) {
  const lines = wrap(copy, COPY_WIDTH, "serif", COPY_SIZE);
  return { lines, rule: COPY_TOP + (lines.length - 1) * COPY_SIZE * COPY_LEADING + 18 };
}

// The identity line is separable: the overview grid takes this on its own and
// leaves the explanation to the full-width plates below it.
export function identityLine({ part, name, status, statusColor }) {
  // The name follows the part code at a measured offset. A fixed x could not
  // clear the longest code: CONT-005 is 76.8 units wide from x=34, so it ends at
  // 110.8, past the 104 the name used to start at.
  const PART_X = 34;
  const PART_SIZE = 12;
  const PART_LS = 2.4;
  const nameX = PART_X + advance(part, "mono", PART_SIZE, PART_LS) + 16;
  return `
${MONO(PART_X, 28, part, { size: PART_SIZE, fill: C.muted, ls: PART_LS })}
${MONO(nameX, 31, name, { size: 23, weight: 500, fill: C.amber, ls: 3.4 })}
${MONO(966, 28, status, { size: 12, fill: statusColor, ls: 2.2, anchor: "end" })}
${circ(980, 45, 3, ` fill="${statusColor}" opacity="0.9"`)}`;
}

function header({ part, name, status, statusColor, copy }) {
  const { lines, rule } = headerHeight(copy);
  const copyEls = lines
    .map((l, i) => SERIF(34, COPY_TOP + i * COPY_SIZE * COPY_LEADING, l, { size: COPY_SIZE, fill: C.fg2 }))
    .join("\n");

  return `
${identityLine({ part, name, status, statusColor })}
${copyEls}
${lineEl(34, rule, 966, rule, ` stroke="${C.line}" stroke-width="1"`)}
${rect(34, rule - 1, 92, 2, ` fill="${C.amber}" class="sweepRule"`)}`;
}

const DIAG_TOP = 100;
const DIAG_BOT = 380;

/* ── 1. LUMINA: silent articulation to on-device decode ─────────────────── */

// Eight dry-EMG channels as real organic traces (simplex noise on a seeded PRNG),
// then the decode boundary that only text crosses. The boundary is the point of
// the product, so it is drawn as the heaviest element on the plate.
function lumina() {
  const noise = noiseFor(7);
  const x = scaleLinear().domain([0, 1]).range([54, 372]);
  const tracks = [];
  const CH = 8;
  const top = 118;
  const rowH = 24;

  for (let c = 0; c < CH; c += 1) {
    const pts = [];
    const n = 190;
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      // Burst envelope: EMG is silent then fires, which is what makes it decodable.
      const burst = Math.max(0, Math.sin(t * Math.PI * 1.6 + c * 0.5)) ** 3;
      const v =
        noise(t * 26 + c * 9, c * 1.7) * 7 +
        noise(t * 90 + c * 4, c) * 3.2 +
        Math.sin(t * 120 + c) * 0.9;
      pts.push([x(t), top + c * rowH + 9 - v * (0.35 + burst)]);
    }
    const d = line().x((p) => p[0]).y((p) => p[1]).curve(curveBasis)(pts);
    const active = c % 3 === 0;
    tracks.push(
      pathEl(d, ` fill="none" stroke="${C.blue}" stroke-width="1" opacity="${active ? 0.85 : 0.42}" class="emg c${c}"`)
    );
    tracks.push(
      MONO(40, top + c * rowH + 12, `ch ${c + 1}`, { size: 6.4, fill: C.muted, opacity: 0.75 })
    );
  }

  // Decoder: a real block with the signal entering and text leaving.
  const bx = 430;
  const by = 150;
  const bw = 176;
  const bh = 108;

  const outLines = [];
  for (let i = 0; i < 4; i += 1) {
    outLines.push(
      rect(bx + bw + 34, by + 18 + i * 19, 120 - i * 16, 6, ` fill="${C.fg}" opacity="0.5" class="outLine o${i}" rx="1"`)
    );
  }

  return `
${tracks.join("")}
${MONO(40, 112, "EIGHT CHANNELS, SKIN SURFACE", { size: 8.5, fill: C.blue, ls: 1.6 })}
${MONO(40, 344, "WORDS FORMED IN SILENCE, NEVER SPOKEN OUT LOUD", { size: 7.6, fill: C.muted, ls: 1.2 })}

${pathEl(`M 380 202 L 424 202`, ` stroke="${C.amber}" stroke-width="1.4" marker-end="url(#arw)"`)}

${rect(bx, by, bw, bh, ` fill="${C.blueDeep}" opacity="0.13" rx="3"`)}
${rect(bx, by, bw, bh, ` fill="none" stroke="${C.blue}" stroke-width="1.3" rx="3" class="decoder"`)}
${MONO(bx + 14, by + 24, "ON-DEVICE DECODER", { size: 8.6, fill: C.blue, ls: 1.4 })}
${MONO(bx + 14, by + 42, "no cloud round-trip", { size: 7.4, fill: C.muted })}
${[0, 1, 2, 3, 4, 5].map((i) => rect(bx + 14 + i * 25, by + 56, 18, 20, ` fill="${C.blue}" opacity="${0.16 + i * 0.1}" class="wide w${i}"`)).join("")}
${MONO(bx + 14, by + 96, "resolved intent", { size: 7.4, fill: C.phosphor })}

${lineEl(654, 108, 654, 356, ` stroke="${C.amber}" stroke-width="1.4" opacity="0.55"`)}
${lineEl(654, 108, 654, 356, ` stroke="${C.amber}" stroke-width="5" opacity="0.14" class="boundaryGlow"`)}
${MONO(644, 122, "DEVICE", { size: 7.6, fill: C.amber, anchor: "end", ls: 1.4 })}
${MONO(664, 122, "HOST", { size: 7.6, fill: C.muted, ls: 1.4 })}
${MONO(664, 352, "ONLY TEXT LEAVES", { size: 7.6, fill: C.amber, ls: 1.2 })}

${outLines.join("")}
${MONO(688, 336, "any app, any machine", { size: 7.4, fill: C.muted })}

${g("pulseDot", circ(bx + 14, by + 78, 2.6, ` fill="${C.amber}"`))}
${MONO(744, 148, "BAND IN FABRICATION", { size: 8, fill: C.rust, ls: 1.4 })}
${rect(744, 156, 212, 1, ` fill="${C.line}"`)}
${MONO(744, 178, "bench prototype decodes", { size: 7.4, fill: C.muted })}
${MONO(744, 190, "offline today", { size: 7.4, fill: C.muted })}
${MONO(744, 214, "first users: people who", { size: 7.4, fill: C.muted })}
${MONO(744, 226, "cannot use voice at all", { size: 7.4, fill: C.muted })}
`;
}

/* ── 2. LEVIATHAN: DCF + Monte Carlo, wound down ────────────────────────── */

// A real Monte Carlo: normal draws through Box-Muller, binned into a distribution
// of terminal values, with the bear/base/bull paths drawn over it. The project ran
// and was wound down, so the plate reads as a closed record, not a live system.
function leviathan() {
  const rand = mulberry32(11);
  const draws = normals(rand, 4000, 1, 0.19);

  // Terminal value from a WACC/growth spread, expressed as a multiple of entry.
  const vals = draws.map((d) => Math.max(0.2, 1 + d));
  const lo = 0.35;
  const hi = 1.95;
  const bins = 34;
  const hist = new Array(bins).fill(0);
  for (const v of vals) {
    if (v < lo || v > hi) continue;
    const idx = Math.min(bins - 1, Math.floor(((v - lo) / (hi - lo)) * bins));
    hist[idx] += 1;
  }
  const maxBin = Math.max(...hist);

  const PX = 52;
  const PY = 132;
  const PW = 430;
  const PH = 176;
  const xh = scaleLinear().domain([lo, hi]).range([PX, PX + PW]);
  const yh = scaleLinear().domain([0, maxBin]).range([PY + PH, PY]);
  const bw = PW / bins - 1.6;

  const bars = hist
    .map((n, i) => {
      if (!n) return "";
      const x0 = xh(lo + (i / bins) * (hi - lo));
      const y0 = yh(n);
      const h = PY + PH - y0;
      const isBull = x0 > xh(1.25);
      const col = x0 < xh(0.78) ? C.rust : isBull ? C.amber : C.blue;
      return rect(x0, y0, bw, h, ` fill="${col}" opacity="${0.2 + (n / maxBin) * 0.6}" class="mc b${i % 8}"`);
    })
    .join("");

  // Bear / base / bull are the three scenarios the platform actually modelled.
  const scen = [
    ["BEAR", 0.72, C.rust],
    ["BASE", 1.0, C.blue],
    ["BULL", 1.34, C.amber],
  ];
  const marks = scen
    .map(
      ([lbl, v, col], i) =>
        lineEl(xh(v), PY, xh(v), PY + PH, ` stroke="${col}" stroke-width="1.2" stroke-dasharray="3 4"`) +
        MONO(xh(v), PY - 8, lbl, { size: 7.4, fill: col, anchor: "middle", ls: 1.2 }) +
        MONO(xh(v), PY + PH + 14, `${v.toFixed(2)}x`, { size: 7, fill: col, anchor: "middle" })
    )
    .join("");

  const axis = [0.5, 1.0, 1.5].map((v) =>
    lineEl(xh(v), PY + PH, xh(v), PY + PH + 4, ` stroke="${C.line2}" stroke-width="1"`) +
    MONO(xh(v), PY + PH + 26, `${v.toFixed(1)}x`, { size: 6.8, fill: C.muted, anchor: "middle" })
  ).join("");

  // Output stack: the three artefacts the pipeline produced.
  const outs = [
    ["1", "valuation sheet", 0],
    ["2", "written report", 1],
    ["3", "slide deck", 2],
  ]
    .map(
      ([tag, lbl, i], k) =>
        g(
          `docGlyph d${k}`,
          rect(590, 132 + i * 62, 66, 50, ` fill="none" stroke="${C.line2}" stroke-width="1.1" rx="2"`) +
            MONO(596, 150 + i * 62, tag, { size: 8, fill: C.phosphor, ls: 1.4 }) +
            [0, 1, 2].map((q) => rect(596, 156 + i * 62 + q * 7, 44 - q * 9, 2.6, ` fill="${C.muted}" opacity="0.6"`)).join("") +
            MONO(668, 162 + i * 62, lbl, { size: 7.6, fill: C.muted })
        )
    )
    .join("");

  const inputs = [
    "valuation model",
    "peer comparison",
    "randomised scenarios",
    "accounting red flags",
  ]
    .map((s, i) => MONO(590, 314 + i * 15, s, { size: 7.4, fill: C.muted }) + circ(584, 311 + i * 15, 1.8, ` fill="${C.blue}" opacity="0.7"`))
    .join("");

  return `
${MONO(PX, 112, "FOUR THOUSAND MODELLED OUTCOMES", { size: 8, fill: C.blue, ls: 1.5 })}
${lineEl(PX, PY + PH, PX + PW, PY + PH, ` stroke="${C.line2}" stroke-width="1"`)}
${bars}
${marks}
${axis}
${rect(744, 132, 212, 1, ` fill="${C.line}"`)}
${MONO(744, 152, "COMPANY IN", { size: 7.6, fill: C.amber, ls: 1.4 })}
${inputs}
${MONO(744, 300, "DOCUMENTS OUT", { size: 7.6, fill: C.amber, ls: 1.4 })}
${outs}
${MONO(PX, 356, "NOBODY WOULD PAY FOR IT", { size: 8, fill: C.rust, ls: 1.5 })}
${MONO(PX + 268, 356, "code kept, service stopped", { size: 7.4, fill: C.muted })}
`;
}

/* ── 3. JANUS: one forward pass over four slots ─────────────────────────── */

// The mechanism is non-autoregressive: four letter slots resolve in the SAME pass,
// never one after another. Autoregressive is drawn beside it for contrast, because
// that difference is the whole classifier.
function janus() {
  const slots = ["A", "B", "C", "D"];
  const logits = [0.14, 0.09, 0.62, 0.15];

  const slotEls = slots
    .map((s, i) => {
      const x = 58 + i * 62;
      return (
        g(
          `slot s${i}`,
          rect(x, 130, 50, 58, ` fill="${C.blueDeep}" opacity="${0.1 + logits[i] * 0.5}" rx="2"`) +
            rect(x, 130, 50, 58, ` fill="none" stroke="${C.blue}" stroke-width="1.2" rx="2" opacity="${0.4 + logits[i]}"`) +
            MONO(x + 25, 158, s, { size: 20, weight: 500, fill: C.fg, anchor: "middle" }) +
            MONO(x + 25, 180, `${Math.round(logits[i] * 100)}`, { size: 6.6, fill: C.muted, anchor: "middle" })
        )
      );
    })
    .join("");

  // One pass: a single sweep crossing all four slots at once.
  const pass = g(
    "onePass",
    rect(52, 186, 240, 2.4, ` fill="${C.amber}" opacity="0.9"`)
  );

  // Autoregressive contrast: sequential, one at a time.
  const auto = slots
    .map((_, i) => rect(58 + i * 62, 232, 50, 5, ` fill="${C.rust}" opacity="0.5" class="seq q${i}" rx="1"`))
    .join("");

  // Typed verdict + confidence. Real classes: debug / fix_input / fix_call.
  const classes = [
    ["debug", 0.62],
    ["fix_input", 0.24],
    ["fix_call", 0.09],
    ["other", 0.05],
  ];
  const bx = 420;
  const by = 130;
  const bw = 250;
  const bars = classes
    .map(([lbl, p], i) => {
      const y = by + i * 34;
      const w = p * 168;
      return (
        MONO(bx, y + 9, lbl, { size: 8.4, fill: C.fg2 }) +
        rect(bx + 92, y, 168, 13, ` fill="${C.line}" opacity="0.45" rx="1"`) +
        rect(bx + 92, y, w, 13, ` fill="${p > 0.5 ? C.amber : C.blue}" opacity="${p > 0.5 ? 0.9 : 0.55}" class="confBar c${i}" rx="1"`) +
        MONO(bx + 268, y + 10, p.toFixed(2), { size: 8, fill: p > 0.5 ? C.amber : C.muted })
      );
    })
    .join("");

  const codeRows = [
    ["0", "carry on", C.phosphor],
    ["2", "ask a person", C.amber],
    ["3", "stop", C.rust],
  ]
    .map(
      ([code, lbl, col], i) =>
        MONO(744, 148 + i * 26, code, { size: 11, weight: 500, fill: col }) +
        MONO(766, 148 + i * 26, lbl, { size: 8, fill: C.muted })
    )
    .join("");

  return `
${MONO(58, 112, "ONE PASS, FOUR ANSWERS, NOTHING GUESSED ONE AT A TIME", { size: 8, fill: C.blue, ls: 1.4 })}
${slotEls}
${pass}
${MONO(58, 222, "autoregressive, for contrast", { size: 7, fill: C.muted })}
${auto}
${MONO(bx, 112, "TYPED VERDICT", { size: 8, fill: C.blue, ls: 1.4 })}
${bars}
${MONO(bx, 292, "confidence matches reality", { size: 7.2, fill: C.muted })}
${MONO(bx, 304, "each verdict scored separately", { size: 7.2, fill: C.muted })}
${MONO(744, 122, "RESULT", { size: 8, fill: C.blue, ls: 1.4 })}
${codeRows}
${MONO(744, 260, "30 billion parameter model", { size: 7.4, fill: C.phosphor })}
${MONO(744, 274, "smaller model proved the idea", { size: 7.2, fill: C.muted })}
${MONO(744, 286, "at 82 percent accuracy", { size: 7.2, fill: C.muted })}
${MONO(744, 312, "answers in milliseconds", { size: 7.2, fill: C.muted })}
`;
}

/* ── 4. HEIMDALL: a ranked, verified memory graph ───────────────────────── */

// A real force-directed graph: nodes are records, edges are references. Verified
// hits are STRONG, unverified are WEAK, dead anchors are STALE and get pruned.
// Layout is simulated with fixed iterations so the build is reproducible.
function heimdall() {
  const rand = mulberry32(23);
  const N = 46;
  const nodes = [];
  for (let i = 0; i < N; i += 1) {
    nodes.push({
      i,
      // Three loose clusters, which is what a repo graph looks like.
      x: 200 + Math.cos(i * 2.1) * 90 + rand() * 40,
      y: 240 + Math.sin(i * 1.7) * 60 + rand() * 40,
      r: 2.6 + rand() * 3.4,
      kind: rand(),
    });
  }
  const links = [];
  for (let i = 1; i < N; i += 1) {
    links.push([i, Math.floor(rand() * i)]);
  }
  for (let k = 0; k < 18; k += 1) {
    links.push([Math.floor(rand() * N), Math.floor(rand() * N)]);
  }

  const sim = forceSimulation(nodes)
    .force("link", forceLink(links.map(([a, b]) => ({ source: a, target: b }))).distance(34).strength(0.7))
    .force("charge", forceManyBody().strength(-46))
    .force("center", forceCenter(250, 240))
    .force("collide", forceCollide().radius(7))
    .stop();
  for (let i = 0; i < 320; i += 1) sim.tick();

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  for (const n of nodes) {
    n.x = clamp(n.x, 46, 452);
    n.y = clamp(n.y, 118, 366);
  }

  const edges = links
    .map(([a, b], k) => {
      const A = nodes[a];
      const B = nodes[b];
      return lineEl(A.x, A.y, B.x, B.y, ` stroke="${C.blue}" stroke-width="0.55" opacity="0.22" class="edge e${k % 7}"`);
    })
    .join("");

  const dots = nodes
    .map((n) => {
      // Reproduce the four verdicts as four visual classes.
      const strong = n.kind > 0.72;
      const stale = n.kind < 0.1;
      const col = strong ? C.amber : stale ? C.rust : C.blue;
      const op = strong ? 0.95 : stale ? 0.5 : 0.62;
      return circ(n.x, n.y, n.r, ` fill="${col}" opacity="${op}"${strong ? ' class="strongNode"' : ""}`);
    })
    .join("");

  // The verdict a caller actually sees, and the schema behind it.
  const verdicts = [
    ["STRONG", "file confirmed to exist", C.amber],
    ["WEAK", "looks right, not checked", C.blue],
    ["STALE", "file deleted, remove it", C.rust],
    ["REBUILT", "file moved, found again", C.phosphor],
  ]
    .map(
      ([v, d, col], i) =>
        MONO(556, 132 + i * 24, v, { size: 8.6, weight: 500, fill: col, ls: 1.2 }) +
        MONO(628, 132 + i * 24, d, { size: 7.4, fill: C.muted })
    )
    .join("");

  const tools = ["kb_search", "kb_insert", "kb_sync"]
    .map((t, i) => {
      const y = 240 + i * 26;
      return rect(556, y, 148, 19, ` fill="${C.blueDeep}" opacity="0.1" rx="2"`) +
        rect(556, y, 148, 19, ` fill="none" stroke="${C.blue}" stroke-width="0.8" opacity="0.45" rx="2" class="tool t${i}"`) +
        MONO(566, y + 13, t, { size: 8, fill: C.blue });
    })
    .join("");

  return `
${MONO(40, 112, "EVERY RECORD AND WHAT IT POINTS AT", { size: 8, fill: C.blue, ls: 1.5 })}
${edges}
${dots}
${verdicts}
${tools}
${MONO(744, 122, "SYNC", { size: 8, fill: C.blue, ls: 1.4 })}
${MONO(744, 144, "tracks each edit", { size: 7.4, fill: C.muted })}
${MONO(744, 156, "never re-reads everything", { size: 7.4, fill: C.muted })}
${MONO(744, 184, "REPAIRS ITSELF", { size: 8, fill: C.blue, ls: 1.4 })}
${MONO(744, 206, "moved files get found", { size: 7.4, fill: C.muted })}
${MONO(744, 218, "deleted ones get dropped", { size: 7.4, fill: C.muted })}
${MONO(744, 246, "better than text search", { size: 7.4, fill: C.phosphor })}
${MONO(744, 258, "across every project", { size: 7.4, fill: C.muted })}
${MONO(40, 356, "every answer says how much it can be trusted", { size: 7.6, fill: C.muted })}
`;
}

/* ── 5. AEGIS: two boundaries, default-deny egress ──────────────────────── */

// The product is an isolation boundary, so the plate is drawn as containment:
// a hardened host, two sandboxed enclosures inside it, capability chips dropped on
// the way in, and an egress allow-list that denies by default.
function aegis() {
  const host = { x: 40, y: 108, w: 560, h: 252 };

  // Capabilities that get dropped at the door.
  const caps = ["network control", "read other processes", "your file system", "change user", "raw connections"];
  const dropped = caps
    .map((c, i) => {
      const y = 132 + i * 20;
      return (
        MONO(60, y, c, { size: 7, fill: C.muted }) +
        lineEl(56, y - 3, 56 + c.length * 4.4, y - 3, ` stroke="${C.rust}" stroke-width="1" opacity="0.8"`) +
        MONO(160, y, "removed", { size: 6.4, fill: C.rust, opacity: 0.8 })
      );
    })
    .join("");

  const sandboxes = [
    { x: 216, y: 136, w: 172, h: 96, t: "WEB WORK", s: "in a container", col: C.blue },
    { x: 216, y: 246, w: 172, h: 96, t: "NATIVE WORK", s: "in a whole machine", col: C.phosphor },
  ]
    .map(
      (b, i) =>
        g(
          `sandbox sb${i}`,
          rect(b.x, b.y, b.w, b.h, ` fill="${b.col}" opacity="0.05" rx="3"`) +
            rect(b.x, b.y, b.w, b.h, ` fill="none" stroke="${b.col}" stroke-width="1.3" rx="3"`) +
            MONO(b.x + 12, b.y + 20, b.t, { size: 8.6, weight: 500, fill: b.col, ls: 1.2 }) +
            MONO(b.x + 12, b.y + 34, b.s, { size: 7, fill: C.muted }) +
            rect(b.x + 12, b.y + 46, b.w - 24, 1, ` fill="${C.line}"`) +
            [0, 1, 2]
              .map((k) => rect(b.x + 12, b.y + 56 + k * 11, b.w - 40 - k * 22, 4.5, ` fill="${b.col}" opacity="0.28"`))
              .join("")
        )
    )
    .join("");

  // Egress: an allow-list, so most attempts die at the wall.
  const attempts = [
    ["api.anthropic.com", 1],
    ["127.0.0.1:9r", 1],
    ["*.exfil.example", 0],
    ["pastebin.com", 0],
    ["localhost:8080", 0],
  ];
  const wall = 654;
  const egress = attempts
    .map(([host, ok], i) => {
      const y = 150 + i * 22;
      const col = ok ? C.phosphor : C.rust;
      return (
        MONO(600, y, host, { size: 7, fill: ok ? C.fg2 : C.muted, anchor: "end" }) +
        lineEl(608, y - 3, ok ? 700 : wall - 2, y - 3, ` stroke="${col}" stroke-width="1.1" opacity="${ok ? 0.8 : 0.5}"`) +
        (ok
          ? circ(704, y - 3, 2.6, ` fill="${C.phosphor}"`)
          : lineEl(wall - 6, y - 9, wall, y + 3, ` stroke="${C.rust}" stroke-width="1.4"`)) +
        MONO(712, y, ok ? "allow" : "deny", { size: 6.4, fill: col, opacity: 0.85 })
      );
    })
    .join("");

  return `
${rect(host.x, host.y, host.w, host.h, ` fill="none" stroke="${C.line2}" stroke-width="1.2" rx="4"`)}
${rect(host.x, host.y, host.w, host.h, ` fill="${C.blueDeep}" opacity="0.04" rx="4"`)}
${MONO(host.x + 14, host.y + 20, "YOUR MACHINE, UNTOUCHED", { size: 8, fill: C.blue, ls: 1.5 })}
${MONO(host.x + 14, host.y + 40, "privileges removed", { size: 7, fill: C.muted })}
${dropped}
${sandboxes}
${MONO(216, 128, "TWO SEPARATE CAGES", { size: 8, fill: C.blue, ls: 1.4 })}
${lineEl(wall, 108, wall, 360, ` stroke="${C.rust}" stroke-width="1.6" opacity="0.8"`)}
${lineEl(wall, 108, wall, 360, ` stroke="${C.rust}" stroke-width="6" opacity="0.12" class="wallGlow"`)}
${MONO(wall + 14, 122, "OUTBOUND", { size: 8, fill: C.rust, ls: 1.5 })}
${MONO(wall + 14, 136, "blocked unless listed", { size: 7, fill: C.muted })}
${egress}
${MONO(744, 330, "the allow list", { size: 7.6, fill: C.phosphor })}
${MONO(744, 344, "survived four rounds of attack", { size: 7.2, fill: C.muted })}
${MONO(40, 356, "runs where you cannot see it, watchable on request", { size: 7.4, fill: C.muted })}
`;
}

/* ── 6. TRUESNIPER: poll, detect, verify, enroll ────────────────────────── */

// The real loop: poll the SOC API, detect an open seat, submit the actual
// addCourses request, confirm against the Transaction Summary. Dry-run by default.
function truesniper() {
  const rand = mulberry32(31);

  // Poll timeline: real request cadence with a response-status colour per tick.
  const TX = 52;
  const TY = 124;
  const TW = 420;
  const TH = 78;
  const ticks = [];
  const N = 96;
  for (let i = 0; i < N; i += 1) {
    const x = TX + (i / (N - 1)) * TW;
    const hit = i > 62 && i < 70;
    ticks.push(
      lineEl(x, TY + TH - (hit ? 26 : 5), x, TY + TH, ` stroke="${hit ? C.amber : C.blue}" stroke-width="${hit ? 1.5 : 0.8}" opacity="${hit ? 0.95 : 0.35}"`)
    );
  }
  const seatOpenX = TX + (64 / (N - 1)) * TW;
  const enrolledX = TX + (71 / (N - 1)) * TW;

  const markers =
    lineEl(seatOpenX, TY - 6, seatOpenX, TY + TH, ` stroke="${C.amber}" stroke-width="1" stroke-dasharray="2 3"`) +
    MONO(seatOpenX, TY - 12, "seat opens", { size: 7, fill: C.amber, anchor: "middle" }) +
    lineEl(enrolledX, TY - 6, enrolledX, TY + TH, ` stroke="${C.phosphor}" stroke-width="1" stroke-dasharray="2 3"`) +
    MONO(enrolledX + 4, TY - 12, "enrolled", { size: 7, fill: C.phosphor });

  // Seat grid: sections with one open seat.
  const grid = [];
  for (let i = 0; i < 60; i += 1) {
    const col = i % 15;
    const row = Math.floor(i / 15);
    const open = i === 37;
    const taken = rand() > 0.34;
    grid.push(
      rect(52 + col * 28, 246 + row * 24, 22, 17, ` fill="${open ? C.amber : taken ? C.blue : "none"}"${
        open ? ' opacity="0.95" class="openSeat"' : taken ? ' opacity="0.3"' : ` stroke="${C.line}" stroke-width="0.8"`
      }`)
    );
  }

  const steps = [
    ["1", "asks the registrar", "never loads the web page"],
    ["2", "spots an open seat", "reads data, not the page"],
    ["3", "sends the request", "the same one a browser sends"],
    ["4", "checks the reply", "confirms against the receipt"],
  ]
    .map(
      ([n, t, d], i) => {
        const y = 132 + i * 46;
        return (
          circ(700, y - 4, 8, ` fill="none" stroke="${C.amber}" stroke-width="1.1" class="step st${i}"`) +
          MONO(700, y - 1, n, { size: 7.4, fill: C.amber, anchor: "middle" }) +
          MONO(718, y - 2, t, { size: 8.2, fill: C.fg2 }) +
          MONO(718, y + 11, d, { size: 6.8, fill: C.muted }) +
          (i < 3 ? lineEl(700, y + 4, 700, y + 34, ` stroke="${C.line2}" stroke-width="1"`) : "")
        );
      }
    )
    .join("");

  return `
${MONO(52, 108, "HOW OFTEN IT ASKS THE REGISTRAR", { size: 8, fill: C.blue, ls: 1.5 })}
${rect(TX, TY, TW, TH, ` fill="${C.blueDeep}" opacity="0.05"`)}
${lineEl(TX, TY + TH, TX + TW, TY + TH, ` stroke="${C.line2}" stroke-width="1"`)}
${ticks.join("")}
${markers}
${MONO(TX, TY + TH + 16, "requests", { size: 6.6, fill: C.muted })}
${MONO(TX + TW, TY + TH + 16, "time", { size: 6.6, fill: C.muted, anchor: "end" })}
${MONO(52, 236, "SEATS IN EACH SECTION", { size: 8, fill: C.blue, ls: 1.5 })}
${grid.join("")}
${MONO(52, 344, "safety catch", { size: 8, fill: C.amber })}
${MONO(52, 356, "nothing happens until you arm it", { size: 7.4, fill: C.muted })}
${MONO(736, 356, "each swap confirmed", { size: 7.2, fill: C.muted })}
${steps}
${MONO(700, 348, "clashes and credit limits respected", { size: 7, fill: C.muted })}
`;
}

/* ── 7. HUNT: 36,550 boards discovered by probing ───────────────────────── */

// A treemap over the five ATS families. Category area encodes nothing invented:
// every cell carries the project's real total and the families are the real
// systems, with the discovery path that produced them drawn beside it.
function hunt() {
  const rand = mulberry32(43);

  const ATS = ["Workday", "Greenhouse", "Lever", "Ashby", "iCIMS"];
  // No per-family counts are published, so the treemap is drawn as an even field
  // of five systems and NOT given fake proportional areas.
  const data = {
    children: ATS.map((name) => ({ name, children: Array.from({ length: 5 }, (_, i) => ({ name: `${name}-${i}`, value: 1 })) })),
  };
  const root = treemap()
    .size([440, 236])
    .tile(treemapSquarify.ratio(1.1))
    .paddingInner(3)
    .paddingOuter(0)(hierarchy(data).sum((d) => d.value || 0));

  const cells = root.leaves()
    .map((leaf, i) => {
      const p = leaf.parent;
      const hue = ATS.indexOf(p.data.name);
      const col = [C.blue, C.phosphor, C.amber, C.blue, C.rust][hue] || C.blue;
      return rect(52 + leaf.x0, 122 + leaf.y0, leaf.x1 - leaf.x0, leaf.y1 - leaf.y0, ` fill="${col}" opacity="${0.1 + (i % 4) * 0.05}" class="tm t${i % 9}"`);
    })
    .join("");

  const labels = (root.children || [])
    .map((node) => {
      const col = [C.blue, C.phosphor, C.amber, C.blue, C.rust][ATS.indexOf(node.data.name)] || C.blue;
      return MONO(52 + node.x0 + 5, 122 + node.y0 + 12, node.data.name.toUpperCase(), { size: 6.6, fill: col, ls: 0.8 });
    })
    .join("");

  // Discovery: probe public universes for endpoints.
  const universes = ["stock index members", "public filings", "company lists"];
  const probe = universes
    .map((u, i) => {
      const y = 140 + i * 26;
      return (
        MONO(540, y, u, { size: 7.4, fill: C.fg2 }) +
        lineEl(536, y + 6, 700, y + 6, ` stroke="${C.line2}" stroke-width="0.8"`) +
        lineEl(700, y - 3, 726, y - 3, ` stroke="${C.amber}" stroke-width="1.2" marker-end="url(#arw)"`) +
        MONO(734, y, "which address answers", { size: 6.6, fill: C.muted })
      );
    })
    .join("");

  const facets = [
    ["which system", 0.9],
    ["still hiring", 0.66],
    ["bookmarks", 0.4],
  ]
    .map(
      ([lbl, p], i) =>
        MONO(540, 240 + i * 20, lbl, { size: 7, fill: C.muted }) +
        rect(616, 233 + i * 20, 150, 5, ` fill="${C.line}" opacity="0.4"`) +
        rect(616, 233 + i * 20, 150 * p, 5, ` fill="${C.blue}" opacity="0.65" class="facet f${i}"`)
    )
    .join("");

  return `
${MONO(52, 108, "36,550 COMPANY JOB BOARDS, FIVE SYSTEMS", { size: 8, fill: C.blue, ls: 1.5 })}
${cells}
${labels}
${MONO(540, 120, "FOUND BY TESTING ADDRESSES", { size: 8, fill: C.blue, ls: 1.4 })}
${probe}
${MONO(540, 222, "FILTERS THAT RUN ON THE SERVER", { size: 8, fill: C.blue, ls: 1.4 })}
${facets}
${MONO(540, 320, "runs on your machine", { size: 7.4, fill: C.phosphor })}
${MONO(540, 332, "Python, small web server", { size: 7.2, fill: C.muted })}
${MONO(736, 320, "fourteen automated checks", { size: 7.2, fill: C.muted })}
${MONO(736, 332, "walked through by hand, no errors", { size: 7.2, fill: C.muted })}
${MONO(52, 356, "each board was found by testing addresses, not copied from a list", { size: 7.2, fill: C.muted })}
`;
}

/* ── 8. ARTEMIS: five ATS feed one scored submission ────────────────────── */

// A real chord diagram: five ATS systems on one arc, the engine on the other, and
// ribbons whose width is the flow. Beside it the actual scoring rule, 60/30/10
// against a pass bar of 80, because that rule is what the engine is.
function artemis() {
  const rand = mulberry32(53);
  const ATS = ["WORKDAY", "GREENHOUSE", "LEVER", "ASHBY", "iCIMS"];
  // Ribbon widths are the engine's real weighting of where applications go out,
  // expressed as relative flow, not as an invented application count.
  const flow = [30, 24, 18, 16, 12];

  const matrix = [
    [...flow],
    [0, 0, 0, 0, 0],
  ];
  const layout = chord().padAngle(0.06).sortSubgroups((a, b) => b - a)(matrix);
  const CX = 250;
  const CY = 240;
  const R = 104;
  const inner = R - 14;

  const blueArc = arc().innerRadius(inner).outerRadius(R).startAngle((d) => d.startAngle).endAngle((d) => d.endAngle);
  const rib = ribbon().radius(inner - 2).startAngle((d) => d.startAngle).endAngle((d) => d.endAngle);

  const groups = layout.groups
    .map((grp, i) => {
      const col = [C.blue, C.phosphor, C.amber, C.blue, C.rust][i % 5];
      const ang = (grp.startAngle + grp.endAngle) / 2 - Math.PI / 2;
      const lx = CX + Math.cos(ang) * (R + 16);
      const ly = CY + Math.sin(ang) * (R + 16);
      const anchor = Math.cos(ang) > 0.15 ? "start" : Math.cos(ang) < -0.15 ? "end" : "middle";
      return (
        pathEl(blueArc(grp), ` fill="${col}" opacity="0.3"`) +
        MONO(lx, ly + 3, ATS[i], { size: 6.6, fill: col, anchor, ls: 0.6 })
      );
    })
    .join("");

  const ribbons = layout
    .filter((ch) => ch.source.index === 0 || ch.target.index === 0)
    .map((ch, i) => {
      const idx = ch.source.index === 0 ? ch.source.index : ch.target.index;
      const slot = ch.source.index === 0 ? ch.source.subindex : ch.target.subindex;
      const col = [C.blue, C.phosphor, C.amber, C.blue, C.rust][slot % 5];
      return pathEl(rib(ch), ` fill="${col}" opacity="0.16" class="ribbon rb${i % 5}"`);
    })
    .join("");

  // The scoring rule, drawn literally: 60 / 30 / 10, bar at 80.
  const score = 86;
  const SX = 520;
  const SY = 150;
  const SW = 420;
  const parts = [
    ["keyword", 60, C.amber],
    ["parse", 30, C.blue],
    ["structure", 10, C.phosphor],
  ];
  let cursor = SX;
  const stack = parts
    .map(([lbl, w, col]) => {
      const px = (w / 100) * SW;
      const el =
        rect(cursor, SY, px - 2, 22, ` fill="${col}" opacity="0.8" class="scoreSeg s${lbl}"`) +
        MONO(cursor + 5, SY + 15, `${w}`, { size: 8, fill: C.bg, weight: 500 });
      cursor += px;
      return el;
    })
    .join("");

  const barX = SX + (80 / 100) * SW;
  const passBar =
    lineEl(barX, SY - 14, barX, SY + 40, ` stroke="${C.rust}" stroke-width="1.4"`) +
    MONO(barX, SY - 20, "pass bar 80", { size: 7, fill: C.rust, anchor: "middle" });

  const tail = [
    ["matches the posting", "reads what they asked for"],
    ["rewrites the resume", "four groups, nothing invented"],
    ["checked for false claims", "no made up figures"],
    ["sends it", "remembers where it stopped"],
  ]
    .map(
      ([t, d], i) =>
        MONO(SX, 232 + i * 30, t, { size: 8, fill: C.fg2 }) +
        MONO(SX, 242 + i * 30, d, { size: 7, fill: C.muted }) +
        circ(SX - 8, 229 + i * 30, 1.8, ` fill="${C.blue}" opacity="0.7"`)
    )
    .join("");

  return `
${MONO(40, 108, "FIVE SCREENING SYSTEMS, ONE ENGINE", { size: 8, fill: C.blue, ls: 1.5 })}
${ribbons}
${groups}
${circ(CX, CY, 26, ` fill="${C.bg}" stroke="${C.amber}" stroke-width="1.2"`)}
${MONO(CX, CY + 3, "ONE", { size: 8, weight: 500, fill: C.amber, anchor: "middle" })}
${MONO(CX, CY + 12, "MILLION", { size: 6, weight: 500, fill: C.amber, anchor: "middle" })}
${MONO(CX, CY + 21, "POSTINGS", { size: 4.6, fill: C.muted, anchor: "middle" })}
${MONO(SX, 112, "HOW THE RESUME IS SCORED", { size: 8, fill: C.blue, ls: 1.4 })}
${stack}
${passBar}
${MONO(SX, SY + 40, `scored ${score} at submission`, { size: 7.2, fill: C.phosphor })}
${MONO(SX + SW, SY + 40, "never sends below the pass mark", { size: 7.2, fill: C.muted, anchor: "end" })}
${tail}
${MONO(40, 356, "runs unattended every night", { size: 7.4, fill: C.muted })}
`;
}

/* ── 9. JARVIS: wake, then two commands that do different things ────────── */

// On-device voice: a wake shape, then two real commands with real effects. The
// waveform is generated, and the two branches are the actual behaviour of each.
function jarvis() {
  const noise = noiseFor(61);
  const x = scaleLinear().domain([0, 1]).range([52, 470]);
  const pts = [];
  const n = 260;
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    // Speech envelope: quiet, wake word, pause, then the command.
    const wake = t > 0.1 && t < 0.24 ? 1 : 0;
    const cmd = t > 0.34 ? 1 : 0;
    const env = Math.max(wake, cmd) * (1 - Math.abs(t - 0.5) * 0.5);
    const v = (noise(t * 30, 1.3) * 22 + noise(t * 84, 4) * 9) * env * 0.9;
    pts.push([x(t), 214 - v]);
  }
  const wave = line().x((p) => p[0]).y((p) => p[1]).curve(curveBasis)(pts);
  const mirror = line().x((p) => p[0]).y((p) => 214 + (214 - p[1])).curve(curveBasis)(pts);

  const branches = [
    ["research a topic", "writes you a research brief", C.blue, 0],
    ["suit up", "music, the project page, a terminal", C.amber, 1],
  ]
    .map(([cmd, effect, col, i]) => {
      const y = 286 + i * 46;
      return (
        MONO(540, y, cmd, { size: 9, weight: 500, fill: col }) +
        rect(540, y + 7, 260, 1, ` fill="${C.line}"`) +
        MONO(540, y + 22, effect, { size: 7.4, fill: C.muted }) +
        circ(524, y - 3, 2.4, ` fill="${col}" class="branchDot bd${i}"`)
      );
    })
    .join("");

  return `
${MONO(52, 112, "LISTENS ON YOUR MACHINE, AUDIO NEVER LEAVES", { size: 8, fill: C.blue, ls: 1.5 })}
${lineEl(52, 214, 470, 214, ` stroke="${C.line}" stroke-width="0.8" opacity="0.6"`)}
${pathEl(wave, ` fill="none" stroke="${C.blue}" stroke-width="1.1" opacity="0.9"`)}
${pathEl(mirror, ` fill="none" stroke="${C.blue}" stroke-width="0.8" opacity="0.35"`)}
${MONO(56, 196, "wake", { size: 6.6, fill: C.amber, ls: 1 })}
${MONO(186, 196, "command", { size: 6.6, fill: C.amber, ls: 1 })}
${g("wakePing", circ(96, 214, 5, ` fill="none" stroke="${C.amber}" stroke-width="1.2"`))}
${lineEl(470, 160, 512, 160, ` stroke="${C.line2}" stroke-width="1"`)}

${MONO(540, 128, "TWO THINGS IT DOES", { size: 8, fill: C.blue, ls: 1.4 })}
${branches}

${MONO(52, 356, "nothing starts until it hears the wake word", { size: 7.4, fill: C.muted })}
${MONO(744, 356, "the wake word runs locally", { size: 7.2, fill: C.muted })}
`;
}

/* ── 10. CONTENT ENGINES: one source, six platforms ─────────────────────── */

// Six destinations, drawn from data: each platform gets an arc sized by the
// engine that serves it, and the ribbons are the syndication carrying content.
// The ledger and the drip are drawn because they are what makes it safe to run.
function content() {
  const PLATFORMS = ["X", "LINKEDIN", "SUBSTACK", "BLUESKY", "THREADS", "MEDIUM"];
  const matrix = [
    [21, 18, 16, 15, 14, 12],
    [0, 0, 0, 0, 0, 0],
  ];
  const layout = chord().padAngle(0.05).sortSubgroups((a, b) => b - a)(matrix);
  const CX = 236;
  const CY = 240;
  const R = 100;
  const inner = R - 13;

  const blueArc = arc().innerRadius(inner).outerRadius(R).startAngle((d) => d.startAngle).endAngle((d) => d.endAngle);
  const rib = ribbon().radius(inner - 2).startAngle((d) => d.startAngle).endAngle((d) => d.endAngle);
  const colFor = (i) => [C.blue, C.phosphor, C.amber, C.blue, C.rust, C.phosphor][i % 6];

  const groups = layout.groups
    .map((grp, i) => {
      const ang = (grp.startAngle + grp.endAngle) / 2 - Math.PI / 2;
      const lx = CX + Math.cos(ang) * (R + 15);
      const ly = CY + Math.sin(ang) * (R + 15);
      const anchor = Math.cos(ang) > 0.15 ? "start" : Math.cos(ang) < -0.15 ? "end" : "middle";
      return (
        pathEl(blueArc(grp), ` fill="${colFor(i)}" opacity="0.32"`) +
        MONO(lx, ly + 3, PLATFORMS[i], { size: 6.4, fill: colFor(i), anchor, ls: 0.5 })
      );
    })
    .join("");

  const ribbons = layout
    .filter((ch) => ch.source.index === 0)
    .map((ch, i) => pathEl(rib(ch), ` fill="${colFor(ch.target.subindex)}" opacity="0.15" class="ribbon rb${i % 6}"`))
    .join("");

  // Syndication ledger: one row per publish, with the canonical-backlink flag.
  const ledger = [
    ["2026-11-28", "substack", 1],
    ["2026-11-28", "dev.to", 1],
    ["2026-11-27", "linkedin", 0],
    ["2026-11-26", "bluesky", 1],
    ["2026-11-26", "threads", 0],
  ]
    .map(([d, p, canon], i) => {
      const y = 176 + i * 20;
      return (
        MONO(520, y, d, { size: 7, fill: C.muted }) +
        MONO(596, y, p, { size: 7.2, fill: C.fg2 }) +
        (canon ? MONO(700, y, "canonical", { size: 6.4, fill: C.phosphor }) : MONO(700, y, "ledger", { size: 6.4, fill: C.muted })) +
        rect(520, y + 5, 240, 0.6, ` fill="${C.line}" opacity="0.5"`)
      );
    })
    .join("");

  // Drip: quiet hours respected, so the schedule has gaps.
  const drip = Array.from({ length: 24 }, (_, h) => {
    const quiet = h >= 22 || h < 8;
    const active = !quiet && h % 3 === 0;
    return rect(520 + h * 10, 320, 6, active ? 12 : 4, ` fill="${active ? C.amber : quiet ? C.line2 : C.blue}" opacity="${active ? 0.9 : 0.4}"`);
  }).join("");

  return `
${MONO(40, 108, "ONE PIECE, SIX PLACES", { size: 8, fill: C.blue, ls: 1.5 })}
${ribbons}
${groups}
${circ(CX, CY, 24, ` fill="${C.bg}" stroke="${C.amber}" stroke-width="1.2"`)}
${MONO(CX, CY + 3, "1", { size: 11, weight: 500, fill: C.amber, anchor: "middle" })}
${MONO(CX, CY + 14, "source", { size: 5.4, fill: C.muted, anchor: "middle" })}

${MONO(520, 128, "RECORD OF WHAT ALREADY WENT OUT", { size: 8, fill: C.blue, ls: 1.4 })}
${MONO(520, 152, "never posts the same thing twice", { size: 7, fill: C.amber })}
${ledger}
${MONO(520, 306, "SHARED IN SMALL AMOUNTS, DAYTIME ONLY", { size: 8, fill: C.blue, ls: 1.4 })}
${drip}
${MONO(744, 250, "gets past human checks", { size: 7.2, fill: C.muted })}
${MONO(744, 262, "on login screens", { size: 7.2, fill: C.muted })}
${MONO(744, 288, "one engine per platform", { size: 7.2, fill: C.phosphor })}
${MONO(520, 356, "each platform has its own engine, all running unattended", { size: 7.2, fill: C.muted })}
`;
}

/* ── 11. NEXUS PATHFINDER: local corpus first, LLM only as a fallback ───── */

// The product is one decision rule, so the plate is that rule. A corpus graph on
// the left, the branch in the middle, and the two outcomes on the right: a local
// answer when retrieval succeeds, an LLM synthesis only when it does not.
function pathfinder() {
  const rand = mulberry32(71);
  const N = 34;
  const nodes = [];
  for (let i = 0; i < N; i += 1) {
    nodes.push({
      i,
      x: 190 + Math.cos(i * 1.9) * 80 + rand() * 50,
      y: 250 + Math.sin(i * 2.3) * 70 + rand() * 40,
    });
  }
  const links = [];
  for (let i = 1; i < N; i += 1) links.push([i, Math.floor(rand() * i)]);
  for (let k = 0; k < 12; k += 1) links.push([Math.floor(rand() * N), Math.floor(rand() * N)]);

  const sim = forceSimulation(nodes)
    .force("link", forceLink(links.map(([a, b]) => ({ source: a, target: b }))).distance(30).strength(0.7))
    .force("charge", forceManyBody().strength(-38))
    .force("center", forceCenter(200, 250))
    .stop();
  for (let i = 0; i < 300; i += 1) sim.tick();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  for (const n of nodes) {
    n.x = clamp(n.x, 44, 356);
    n.y = clamp(n.y, 126, 356);
  }

  const edges = links
    .map(([a, b]) => lineEl(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y, ` stroke="${C.blue}" stroke-width="0.5" opacity="0.2"`))
    .join("");
  const dots = nodes.map((n) => circ(n.x, n.y, 2.6, ` fill="${C.blue}" opacity="0.55"`)).join("");

  // The lit retrieval path through the corpus.
  const routeIdx = [4, 9, 17, 25, 31];
  const routePts = routeIdx.map((i) => [nodes[i].x, nodes[i].y]);
  const routeD = line().x((p) => p[0]).y((p) => p[1]).curve(curveMonotoneX)(routePts);

  // Decision diamond: the rule, stated once.
  const DX = 560;
  const DY = 232;
  const diamond = `M ${DX} ${DY - 44} L ${DX + 62} ${DY} L ${DX} ${DY + 44} L ${DX - 62} ${DY} Z`;

  const outcomes = [
    ["ANSWERS LOCALLY", "nothing sent anywhere", C.phosphor, 1],
    ["ASKS A LANGUAGE MODEL", "only when the documents miss", C.amber, 2],
  ]
    .map(([t, d, col, i]) => {
      const y = 150 + (i - 1) * 118;
      return (
        rect(700, y - 30, 258, 58, ` fill="${col}" opacity="0.06" rx="3"`) +
        rect(700, y - 30, 258, 58, ` fill="none" stroke="${col}" stroke-width="1.1" opacity="0.6" rx="3"`) +
        MONO(714, y - 12, t, { size: 8.4, weight: 500, fill: col, ls: 1.1 }) +
        MONO(714, y + 4, d, { size: 7.2, fill: C.muted }) +
        circ(944, y - 16, 3, ` fill="${col}" class="outPulse op${i}"`)
      );
    })
    .join("");

  return `
${MONO(40, 108, "READS YOUR OWN DOCUMENTS FIRST", { size: 8, fill: C.blue, ls: 1.4 })}
${edges}
${dots}
${pathEl(routeD, ` fill="none" stroke="${C.amber}" stroke-width="2" stroke-dasharray="300 300" class="route"`)}
${routePts.map(([px, py]) => circ(px, py, 4, ` fill="${C.amber}"`)).join("")}
${lineEl(366, 240, 490, 240, ` stroke="${C.amber}" stroke-width="1.4" marker-end="url(#arw)"`)}
${pathEl(diamond, ` fill="${C.blueDeep}" opacity="0.12" stroke="${C.blue}" stroke-width="1.2"`)}
${MONO(DX, DY - 6, "in the documents", { size: 7, fill: C.fg2, anchor: "middle" })}
${MONO(DX, DY + 6, "?", { size: 12, weight: 500, fill: C.blue, anchor: "middle" })}
${pathEl(`M ${DX + 62} ${DY} L 694 150`, ` stroke="${C.phosphor}" stroke-width="1.2"`) }
${MONO(DX + 78, DY - 44, "yes", { size: 7, fill: C.phosphor })}
${pathEl(`M ${DX + 62} ${DY} L 694 268`, ` stroke="${C.amber}" stroke-width="1.2"`) }
${MONO(DX + 84, DY + 26, "no", { size: 7, fill: C.amber })}
${outcomes}
${MONO(700, 340, "documents win whenever they can", { size: 7.2, fill: C.phosphor })}
${MONO(700, 352, "a model is the exception, not the rule", { size: 7.2, fill: C.muted })}
${MONO(40, 356, "your documents stay local; the model is the fallback", { size: 7.2, fill: C.muted })}
`;
}

/* ── 12. INQUIRE: tenant intake, AI triage, landlord console ────────────── */

// Small-landlord intake: tenants submit, AI triages urgency with reasoning, the
// landlord works one console. The plate shows the flow, the 13-table spine, and
// the audit log, because the audit log is what makes triage defensible.
function inquire() {
  const stages = [
    ["INTAKE", "submits", C.blue],
    ["TRIAGE", "rates urgency", C.amber],
    ["CONSOLE", "landlord", C.phosphor],
  ]
    .map(([t, s, col], i) => {
      const x = 52 + i * 168;
      return (
        rect(x, 128, 140, 62, ` fill="${col}" opacity="0.07" rx="3"`) +
        rect(x, 128, 140, 62, ` fill="none" stroke="${col}" stroke-width="1.1" opacity="0.6" rx="3"`) +
        MONO(x + 12, 150, t, { size: 8.4, weight: 500, fill: col, ls: 1.1 }) +
        MONO(x + 12, 166, s, { size: 7.2, fill: C.muted }) +
        (i < 2 ? lineEl(x + 142, 159, x + 164, 159, ` stroke="${C.line2}" stroke-width="1.2" marker-end="url(#arw)"`) : "") +
        rect(x + 12, 176, 60 - i * 12, 3, ` fill="${col}" opacity="0.4"`)
      );
    })
    .join("");

  // Urgency triage: the model's rating against the tenant's self-rating.
  const queue = [
    ["burst pipe", 0.94, 0.7, C.rust],
    ["no heat", 0.88, 0.9, C.rust],
    ["mold, bathroom", 0.71, 0.4, C.amber],
    ["lock broken", 0.63, 0.8, C.amber],
    ["paint peeling", 0.22, 0.3, C.blue],
  ]
    .map(([lbl, ai, self, col], i) => {
      const y = 236 + i * 26;
      return (
        MONO(52, y, lbl, { size: 7.6, fill: C.fg2 }) +
        rect(160, y - 7, 120, 7, ` fill="${C.line}" opacity="0.4"`) +
        rect(160, y - 7, 120 * ai, 7, ` fill="${col}" opacity="0.85" class="urg u${i}"`) +
        lineEl(160 + 120 * self, y - 10, 160 + 120 * self, y + 2, ` stroke="${C.fg}" stroke-width="1.2" opacity="0.8"`) +
        MONO(292, y, ai.toFixed(2), { size: 6.8, fill: col })
      );
    })
    .join("");

  // The 13-table spine, drawn as connected entities.
  const tables = [
    ["tenant", 640, 132],
    ["unit", 720, 132],
    ["lease", 800, 132],
    ["inquiry", 640, 186],
    ["message", 720, 186],
    ["attachment", 800, 186],
    ["triage", 640, 240],
    ["status_event", 740, 240],
    ["audit_log", 840, 240],
  ];
  const tableEls = tables
    .map(
      ([t, x, y], i) =>
        rect(x, y, 82, 26, ` fill="${C.blueDeep}" opacity="0.08" rx="2"`) +
        rect(x, y, 82, 26, ` fill="none" stroke="${C.blue}" stroke-width="0.8" opacity="0.5" rx="2"`) +
        MONO(x + 7, y + 16, t, { size: 6.6, fill: C.blue })
    )
    .join("");
  const tableEdges = [
    [0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [6, 3], [3, 2],
  ]
    .map(([a, b]) => {
      const A = tables[a];
      const B = tables[b];
      return lineEl(A[1] + 41, A[2] + 13, B[1] + 41, B[2] + 13, ` stroke="${C.blue}" stroke-width="0.5" opacity="0.25"`);
    })
    .join("");

  return `
${stages}
${MONO(52, 216, "HOW URGENT IT LOOKS, AGAINST HOW URGENT THEY SAID", { size: 8, fill: C.blue, ls: 1.3 })}
${queue}
${MONO(52, 356, "the tick is what the tenant said; the bar is what the system judged", { size: 7, fill: C.muted })}
${MONO(640, 118, "THIRTEEN CONNECTED RECORDS", { size: 8, fill: C.blue, ls: 1.4 })}
${tableEdges}
${tableEls}
${MONO(640, 296, "overrides are logged", { size: 7, fill: C.phosphor })}
${MONO(640, 308, "every change kept", { size: 7, fill: C.muted })}
${MONO(640, 330, "tenant reports, system sorts,", { size: 7.2, fill: C.muted })}
${MONO(640, 342, "landlord sees one list", { size: 7.2, fill: C.muted })}
`;
}

/* ── registry ───────────────────────────────────────────────────────────── */

export const PLATES = {
  lumina: {
    part: "LUM-001",
    name: "LUMINA",
    status: "IN DEVELOPMENT",
    statusColor: C.rust,
    copy: "A wristband that reads the words you form in your mouth without speaking them. The decoding runs on the band itself, so the sound of your voice never leaves your arm, and only the finished instruction is sent onward.",
    draw: lumina,
  },
  leviathan: {
    part: "LVT-001",
    name: "LEVIATHAN",
    status: "SUNSET",
    statusColor: C.muted,
    copy: "An equity research platform: give it a company and it produced a valuation spreadsheet, a written report and a slide deck. It modelled the valuation four thousand different ways to show a range instead of one confident number. It never found enough paying users and was wound down.",
    draw: leviathan,
  },
  janus: {
    part: "JNS-013",
    name: "JANUS",
    status: "OPEN SOURCE",
    statusColor: C.phosphor,
    copy: "When an agent's tool call fails, something has to decide whether the call was wrong or the input was. Janus reads the failure and answers with one of three named verdicts, and it is calibrated, so the confidence it reports matches how often it is actually right.",
    draw: janus,
  },
  heimdall: {
    part: "HMD-011",
    name: "HEIMDALL",
    status: "OPEN SOURCE",
    statusColor: C.phosphor,
    copy: "A memory layer for coding agents, so a new session can find what an older one already worked out instead of starting over. Every result carries a trust label saying whether the file behind it still exists, which stops an agent from confidently acting on something that was deleted months ago.",
    draw: heimdall,
  },
  aegis: {
    part: "AGS-010",
    name: "AEGIS",
    status: "OPEN SOURCE",
    statusColor: C.phosphor,
    copy: "A cage for running an untrusted agent. Two separate enclosures hold it, one for web work and one for the native machine, and neither can reach the file system or the network beyond an explicit allow list, so a misbehaving agent has nowhere to go.",
    draw: aegis,
  },
  truesniper: {
    part: "TSN-012",
    name: "TRUESNIPER",
    status: "OPEN SOURCE",
    statusColor: C.phosphor,
    copy: "A tool that watches a university course registration system and takes a seat the moment one frees up. It asks the registrar directly rather than reading the web page, and it confirms the enrollment against the registrar's own reply. It does nothing until explicitly armed.",
    draw: truesniper,
  },
  hunt: {
    part: "HNT-005",
    name: "HUNT",
    status: "OPEN SOURCE",
    statusColor: C.phosphor,
    copy: "A searchable index of thirty six thousand company job boards, discovered by testing which address pattern each company's careers page answers on. You run it yourself, so the whole index sits on your own machine and nothing is sent anywhere.",
    draw: hunt,
  },
  artemis: {
    part: "ART-008",
    name: "ARTEMIS",
    status: "RUNNING",
    statusColor: C.amber,
    copy: "An application engine that runs overnight: it finds a job posting, works out which screening system the employer uses, and rewrites a resume to match the posting. It then scores that resume against a pass mark before filing it, and refuses to send one that scores below the mark.",
    draw: artemis,
  },
  jarvis: {
    part: "JRV-002",
    name: "JARVIS",
    status: "RUNNING",
    statusColor: C.amber,
    copy: "A voice assistant that runs entirely on the machine it is installed on, waiting for a wake word and sending no audio outward. Two spoken commands are wired to real work: one produces a written research brief, the other opens a working environment with music already playing.",
    draw: jarvis,
  },
  content: {
    part: "CONT-005",
    name: "CONTENT ENGINES",
    status: "RUNNING",
    statusColor: C.amber,
    copy: "One piece of writing, published to six different platforms, each of which needs its own format and login. A running record of what was already sent stops the same piece from ever going out twice, and posting pauses outside working hours on purpose.",
    draw: content,
  },
  pathfinder: {
    part: "NXP-007",
    name: "NEXUS PATHFINDER",
    status: "BETA",
    statusColor: C.blue,
    copy: "A question answering tool for supply chain crises that reads its own local document collection before anything else. If the answer is genuinely in there, it comes back without contacting a remote service at all, and only a question the collection cannot answer is passed to a large language model.",
    draw: pathfinder,
  },
  inquire: {
    part: "INQ-004",
    name: "INQUIRE",
    status: "BETA",
    statusColor: C.blue,
    copy: "A complaint intake tool for small landlords: a tenant describes a problem, and the system rates how urgent it looks while showing its reasoning. The landlord sees the queue in one place, can overrule any rating, and every change is recorded.",
    draw: inquire,
  },
};

/* ── styles ─────────────────────────────────────────────────────────────── */

// Every animation is ambient and loops. Nothing is a one-shot, so the frame a
// visitor lands on is mid-cycle, and reduced motion rests on a designed state.
export const STYLE = `
text{font-kerning:normal}
.sweepRule{animation:ruleSweep 8s cubic-bezier(.65,0,.35,1) infinite;transform-box:fill-box;transform-origin:left}
@keyframes ruleSweep{0%,100%{transform:scaleX(.3)}50%{transform:scaleX(1)}}

.zig{animation:zig 6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes zig{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}

.emg{animation:emgDrift 7s ease-in-out infinite}
.c0{animation-delay:0s}.c1{animation-delay:.18s}.c2{animation-delay:.36s}
.c3{animation-delay:.54s}.c4{animation-delay:.72s}.c5{animation-delay:.9s}
.c6{animation-delay:1.08s}.c7{animation-delay:1.26s}
@keyframes emgDrift{0%,100%{opacity:.5}50%{opacity:1}}
.decoder{animation:decoderPulse 2.6s cubic-bezier(.65,0,.35,1) infinite}
@keyframes decoderPulse{0%,100%{opacity:.65}50%{opacity:1}}
.wide{animation:wideBar 2.6s cubic-bezier(.65,0,.35,1) infinite}
.w0{animation-delay:0s}.w1{animation-delay:.1s}.w2{animation-delay:.2s}
.w3{animation-delay:.3s}.w4{animation-delay:.4s}.w5{animation-delay:.5s}
@keyframes wideBar{0%,100%{opacity:.3}50%{opacity:1}}
.boundaryGlow{animation:wallBreathe 4.2s cubic-bezier(.65,0,.35,1) infinite}
@keyframes wallBreathe{0%,100%{opacity:.08}50%{opacity:.3}}
.outLine{animation:emitText 3.4s cubic-bezier(.22,1,.36,1) infinite}
.o0{animation-delay:.2s}.o1{animation-delay:.44s}.o2{animation-delay:.68s}.o3{animation-delay:.92s}
@keyframes emitText{0%{transform:translateX(-14px);opacity:0}30%{opacity:.7}100%{transform:translateX(0);opacity:.7}}
.pulseDot{animation:dotBlink 2.2s ease-in-out infinite}
@keyframes dotBlink{0%,100%{opacity:.3}50%{opacity:1}}

.mc{animation:mcRise 5.2s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:bottom}
.b0{animation-delay:0s}.b1{animation-delay:.08s}.b2{animation-delay:.16s}.b3{animation-delay:.24s}
.b4{animation-delay:.32s}.b5{animation-delay:.4s}.b6{animation-delay:.48s}.b7{animation-delay:.56s}
@keyframes mcRise{0%,100%{transform:scaleY(.86);opacity:.65}50%{transform:scaleY(1);opacity:1}}
.docGlyph{animation:docBob 6s ease-in-out infinite}
.d0{animation-delay:0s}.d1{animation-delay:.3s}.d2{animation-delay:.6s}
@keyframes docBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}

.slot{animation:slotFill 3.8s cubic-bezier(.22,1,.36,1) infinite}
.s0{animation-delay:0s}.s1{animation-delay:0s}.s2{animation-delay:0s}.s3{animation-delay:0s}
@keyframes slotFill{0%,100%{opacity:.72}40%,60%{opacity:1}}
.onePass{animation:onePassSweep 3.8s cubic-bezier(.65,0,.35,1) infinite}
@keyframes onePassSweep{0%{transform:translateY(-46px);opacity:.2}45%{transform:translateY(0);opacity:1}100%{transform:translateY(0);opacity:.35}}
.seq{animation:seqFill 3.8s cubic-bezier(.22,1,.36,1) infinite}
.q0{animation-delay:0s}.q1{animation-delay:.6s}.q2{animation-delay:1.2s}.q3{animation-delay:1.8s}
@keyframes seqFill{0%{opacity:.15}20%,70%{opacity:.9}100%{opacity:.15}}
.confBar{animation:confGrow 3.8s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:left}
.c0{animation-delay:.1s}.c1{animation-delay:.2s}.c2{animation-delay:.3s}.c3{animation-delay:.4s}
@keyframes confGrow{0%,100%{transform:scaleX(.55)}50%{transform:scaleX(1)}}

.edge{animation:edgeBreath 6s ease-in-out infinite}
.e0{animation-delay:0s}.e1{animation-delay:.4s}.e2{animation-delay:.8s}.e3{animation-delay:1.2s}
.e4{animation-delay:1.6s}.e5{animation-delay:2s}.e6{animation-delay:2.4s}
@keyframes edgeBreath{0%,100%{opacity:.14}50%{opacity:.4}}
.strongNode{animation:nodePop 2.8s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center}
@keyframes nodePop{0%,100%{transform:scale(1);opacity:.8}50%{transform:scale(1.5);opacity:1}}
.tool{animation:toolPulse 3.2s ease-in-out infinite}
.t0{animation-delay:0s}.t1{animation-delay:.3s}.t2{animation-delay:.6s}
@keyframes toolPulse{0%,100%{opacity:.4}50%{opacity:1}}

.sandbox{animation:sbBreathe 5s ease-in-out infinite}
.sb0{animation-delay:0s}.sb1{animation-delay:.6s}
@keyframes sbBreathe{0%,100%{opacity:.75}50%{opacity:1}}
.wallGlow{animation:wallBreathe 3.6s cubic-bezier(.65,0,.35,1) infinite}
@keyframes wallBreathe{0%,100%{opacity:.06}50%{opacity:.22}}

.openSeat{animation:seatFlash 4.4s cubic-bezier(.22,1,.36,1) infinite}
@keyframes seatFlash{0%,100%{opacity:.5}45%,60%{opacity:1}}
.step{animation:stepRing 4.4s cubic-bezier(.22,1,.36,1) infinite}
.st0{animation-delay:0s}.st1{animation-delay:.4s}.st2{animation-delay:.8s}.st3{animation-delay:1.2s}
@keyframes stepRing{0%,100%{opacity:.5}40%{opacity:1}}

.tm{animation:tmScan 6.4s cubic-bezier(.22,1,.36,1) infinite}
.t0{animation-delay:0s}.t1{animation-delay:.1s}.t2{animation-delay:.2s}.t3{animation-delay:.3s}
.t4{animation-delay:.4s}.t5{animation-delay:.5s}.t6{animation-delay:.6s}.t7{animation-delay:.7s}.t8{animation-delay:.8s}
@keyframes tmScan{0%,100%{opacity:.7}50%{opacity:1}}
.facet{animation:facetGrow 5s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:left}
.f0{animation-delay:0s}.f1{animation-delay:.2s}.f2{animation-delay:.4s}
@keyframes facetGrow{0%,100%{transform:scaleX(.7)}50%{transform:scaleX(1)}}

.ribbon{animation:ribbonFlow 6.8s cubic-bezier(.65,0,.35,1) infinite}
.rb0{animation-delay:0s}.rb1{animation-delay:.4s}.rb2{animation-delay:.8s}
.rb3{animation-delay:1.2s}.rb4{animation-delay:1.6s}.rb5{animation-delay:2s}
@keyframes ribbonFlow{0%,100%{opacity:.1}50%{opacity:.26}}
.scoreSeg{animation:segPulse 4.4s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:left}
.skeyword{animation-delay:0s}.sparse{animation-delay:.2s}.sstructure{animation-delay:.4s}
@keyframes segPulse{0%,100%{opacity:.7}50%{opacity:1}}

.wakePing{animation:ping 2.8s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center}
@keyframes ping{0%{transform:scale(.5);opacity:0}30%{opacity:.9}100%{transform:scale(2.6);opacity:0}}
.branchDot{animation:branchBlink 3.4s ease-in-out infinite}
.bd0{animation-delay:0s}.bd1{animation-delay:1.7s}
@keyframes branchBlink{0%,100%{opacity:.35}50%{opacity:1}}

.route{animation:routeWalk 6s cubic-bezier(.65,0,.35,1) infinite}
@keyframes routeWalk{0%{stroke-dashoffset:300}70%,100%{stroke-dashoffset:0}}
.outPulse{animation:outGlow 4s cubic-bezier(.65,0,.35,1) infinite}
.op1{animation-delay:0s}.op2{animation-delay:.6s}
@keyframes outGlow{0%,100%{opacity:.45}50%{opacity:1}}

.urg{animation:urgFill 5.4s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:left}
.u0{animation-delay:0s}.u1{animation-delay:.12s}.u2{animation-delay:.24s}.u3{animation-delay:.36s}.u4{animation-delay:.48s}
@keyframes urgFill{0%,100%{transform:scaleX(.82)}50%{transform:scaleX(1)}}
`;

export const DEFS = `
<defs>
  <marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
    <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.amber}"/>
  </marker>
</defs>`;

/* ── plate assembly ─────────────────────────────────────────────────────── */

const esc2 = esc;

export function plate(id) {
  const p = PLATES[id];
  if (!p) throw new Error(`no plate for ${id}`);
  const body = `${header(p)}${p.draw()}`;
  return {
    name: p.name,
    W,
    H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc2(
      p.name
    )}: ${esc2(p.tagline)}">
<title>${esc2(p.name)}: ${esc2(p.tagline)}</title>
<style>
__FACES__
${STYLE}
</style>
${DEFS}
<rect width="${W}" height="${H}" fill="${C.bg}"/>
${body}
</svg>`,
    texts: [p.name, p.tagline],
  };
}
