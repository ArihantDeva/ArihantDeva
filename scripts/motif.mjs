// One animation per project, named, with no annotation.
//
// The site's engineering plates label everything: box names, sub-labels, callout
// leaders, a dimension band, a title block. At the size a profile README shows
// them, that annotation is unreadable, and it carried the Callout bug documented
// in KNOWN_UPSTREAM. So each project gets a single named motion instead: the idea
// of the system as movement, on a shared grid and a shared palette, in the same
// 1000x480 frame so the README table stays aligned.
//
// Every motif is pure ambient CSS. Nothing is one-shot: the frame you land on is
// mid-cycle, and with prefers-reduced-motion the element rests on the designed
// plus-one state rather than a blank or empty one.

const VIEW_W = 1000;
const VIEW_H = 480;

const C = {
  bg: "#0B0604",
  amber: "#F7AC4D",
  phosphor: "#E5C057",
  blue: "#A8CBD4",
  rust: "#CC6349",
  line: "#38322B",
  fg: "#EBE7DF",
};

/* ── primitives ─────────────────────────────────────────────────────────── */

const r = (x, y, w, h, a = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${a}/>`;
const ci = (cx, cy, rad, a = "") => `<circle cx="${cx}" cy="${cy}" r="${rad}"${a}/>`;
const ln = (x1, y1, x2, y2, a = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${a}/>`;
const pa = (d, a = "") => `<path d="${d}"${a}/>`;
const gp = (cls, inner) => `<g class="${cls}">${inner}</g>`;

// Grid: 8 columns x 3 rows, so every motif sits on the same rhythm.
const GX = (c) => 40 + c * 115;
const GY = (row) => 62 + row * 100;
const CELL_W = 115;
const CELL_H = 100;

/* ── motifs ─────────────────────────────────────────────────────────────── */

// Signal chain: eight silent channels, decoded on the device, text leaving.
function emg() {
  const bars = [];
  for (let i = 0; i < 8; i += 1) {
    const x = 60 + i * 34;
    const h = [26, 44, 33, 58, 40, 62, 36, 50][i];
    bars.push(
      r(x, 300 - h, 22, h, ` fill="${C.blue}" opacity="0.75" class="emgBar b${i}"`)
    );
  }
  return `
${gp("emgBars", bars.join(""))}
${ln(40, 300, 340, 300, ` stroke="${C.line}" stroke-width="1"`)}
${pa("M 350 240 L 400 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${gp(
  "emgChip",
  r(410, 190, 150, 110, ` fill="none" stroke="${C.blue}" stroke-width="1.2" rx="3"`) +
    r(424, 204, 122, 82, ` fill="${C.blue}" opacity="0.1"`) +
    ln(470, 245, 500, 245, ` stroke="${C.blue}" stroke-width="1" opacity="0.5"`) +
    ci(485, 245, 5, ` fill="${C.amber}"`)
)}
${pa("M 570 240 L 620 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${gp(
  "emgOut",
  [0, 1, 2]
    .map((i) => r(640, 216 + i * 22, 200 - i * 34, 7, ` fill="${C.fg}" opacity="0.55" class="out i${i}"`))
    .join("")
)}
${gp("emgLock", pa("M 880 236 l 12 13 l 24 -28", ` fill="none" stroke="${C.amber}" stroke-width="3"`))}
`;
}

// A token approaches the gate. Nothing gets past it without a verdict.
function orbit() {
  const nodes = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    nodes.push(
      ci(500 + Math.cos(a) * 330, 250 + Math.sin(a) * 175, 5, ` fill="${C.blue}" opacity="0.6" class="nd n${i}"`)
    );
  }
  return `
${gp("orbitPulse", ci(500, 250, 90, ` fill="${C.amber}" opacity="0.07"`))}
${ci(500, 250, 34, ` fill="none" stroke="${C.amber}" stroke-width="1.2" opacity="0.7"`)}
${ci(500, 250, 10, ` fill="${C.amber}"`)}
${gp("orbitRing", `<ellipse cx="500" cy="250" rx="330" ry="175" fill="none" stroke="${C.line}" stroke-width="1" stroke-dasharray="3 9"/>`)}
${ln(60, 250, 170, 250, ` stroke="${C.line}" stroke-width="1" opacity="0.5"`)}
${ln(830, 250, 940, 250, ` stroke="${C.line}" stroke-width="1" opacity="0.5"`)}
${nodes.join("")}
${gp(
  "orbitGate",
  r(470, 34, 60, 26, ` fill="none" stroke="${C.phosphor}" stroke-width="1.4" rx="2"`) +
    ln(486, 47, 514, 47, ` stroke="${C.phosphor}" stroke-width="2"`)
)}
${gp("orbitTok", ci(500, 120, 7, ` fill="${C.phosphor}"`))}
${gp("orbitVerdict", ci(500, 250, 58, ` fill="none" stroke="${C.phosphor}" stroke-width="1.5"`))}
`;
}

// Memory: three columns of records, one row surfacing at a time.
function index_() {
  const cols = [];
  for (let c = 0; c < 3; c += 1) {
    for (let i = 0; i < 9; i += 1) {
      const x = 180 + c * 250;
      const y = 90 + i * 33;
      const w = 90 + ((i * 37 + c * 23) % 100);
      cols.push(
        r(x, y, w, 9, ` fill="${C.blue}" opacity="0.28" class="rec c${c} r${i}"`)
      );
    }
  }
  return `
${ci(96, 240, 50, ` fill="none" stroke="${C.amber}" stroke-width="1.4"`)}
${ci(96, 240, 20, ` fill="${C.amber}" opacity="0.85" class="idxCore"`)}
${pa("M 152 240 L 172 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${cols.join("")}
${gp("idxScan", r(170, 78, 700, 2, ` fill="${C.amber}" opacity="0.9"`))}
${gp(
  "idxHit",
  r(176, 176, 250, 14, ` fill="none" stroke="${C.phosphor}" stroke-width="1.6" rx="2"`)
)}
`;
}

// A funnel: everything goes in, one call comes out, the rest falls away.
function gate() {
  const input = [];
  for (let i = 0; i < 5; i += 1) {
    input.push(r(60, 150 + i * 36, 150, 18, ` fill="${C.blue}" opacity="0.5" class="in g${i}"`));
  }
  return `
${input.join("")}
${pa("M 240 240 L 430 240", ` stroke="${C.blue}" stroke-width="1.2" opacity="0.6" class="flowA"`)}
${pa("M 430 110 L 430 370", ` stroke="${C.amber}" stroke-width="1.4"`)}
${pa("M 430 190 L 470 240 L 430 290", ` fill="none" stroke="${C.amber}" stroke-width="2"`)}
${pa("M 470 240 L 700 240", ` stroke="${C.line}" stroke-width="1"`)}
${gp("gatePass", r(700, 224, 210, 32, ` fill="${C.amber}" opacity="0.85" rx="2"`))}
${gp("gateDrop", r(700, 300, 130, 18, ` fill="${C.rust}" opacity="0.6" rx="2"`))}
${gp("gateDrop2", r(700, 336, 90, 14, ` fill="${C.rust}" opacity="0.35" rx="2"`))}
`;
}

// Boundary: the sandbox holds, and the arrow out hits the wall.
function grid() {
  const dots = [];
  for (let x = 0; x < 6; x += 1) {
    for (let y = 0; y < 3; y += 1) {
      dots.push(ci(120 + x * 62, 150 + y * 70, 4, ` fill="${C.blue}" opacity="0.55" class="cap d${(x + y) % 4}"`));
    }
  }
  return `
${gp(
  "boundary",
  r(70, 100, 430, 280, ` fill="none" stroke="${C.blue}" stroke-width="1.6" rx="4"`) +
    r(70, 100, 430, 280, ` fill="${C.blue}" opacity="0.04" rx="4"`)
)}
${dots.join("")}
${ln(120, 240, 470, 240, ` stroke="${C.line}" stroke-width="1" opacity="0.5"`)}
${gp("egress", pa("M 470 240 L 700 240", ` stroke="${C.rust}" stroke-width="2" marker-end="url(#arwR)"`))}
${gp("wallHit", ci(700, 240, 16, ` fill="none" stroke="${C.rust}" stroke-width="1.5"`))}
${pa("M 760 100 L 760 380", ` stroke="${C.amber}" stroke-width="1.6"`)}
${gp("wallPulse", ln(760, 100, 760, 380, ` stroke="${C.amber}" stroke-width="6" opacity="0.35"`))}
${r(800, 200, 150, 80, ` fill="none" stroke="${C.line}" stroke-width="1" stroke-dasharray="4 6"`)}
`;
}

// Seats open, the sweep crosses them, one locks.
function seat() {
  const rows = [];
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 9; x += 1) {
      const filled = (x + y * 3) % 4 === 0;
      rows.push(
        r(120 + x * 78, 110 + y * 78, 54, 46, ` fill="${filled ? C.blue : "none"}"${
          filled ? ' opacity="0.3"' : ` stroke="${C.line}" stroke-width="1"`
        } class="seat s${(x + y) % 5}"`)
      );
    }
  }
  return `
${rows.join("")}
${gp("seatScan", r(96, 100, 3, 350, ` fill="${C.amber}" opacity="0.85"`))}
${gp(
  "seatLock",
  r(432, 266, 54, 46, ` fill="${C.amber}" opacity="0.9" rx="2"`) +
    pa("M 444 289 l 12 12 l 22 -25", ` fill="none" stroke="${C.bg}" stroke-width="3"`)
)}
`;
}

// A field of company boards, consolidating into one index.
function boards() {
  const cells = [];
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      cells.push(
        r(80 + x * 34, 90 + y * 42, 22, 22, ` fill="${C.blue}" opacity="0.22" class="bd b${(x * y + x) % 7}"`)
      );
    }
  }
  return `
${cells.join("")}
${pa("M 420 90 L 420 380", ` stroke="${C.line}" stroke-width="1" stroke-dasharray="5 7"`)}
${pa("M 470 240 L 560 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${gp("bdStack1", r(590, 180, 300, 22, ` fill="${C.amber}" opacity="0.85" rx="2"`))}
${gp("bdStack2", r(590, 214, 240, 18, ` fill="${C.blue}" opacity="0.5" rx="2"`))}
${gp("bdStack3", r(590, 246, 180, 14, ` fill="${C.blue}" opacity="0.3" rx="2"`))}
${gp("bdCount", r(590, 286, 120, 6, ` fill="${C.phosphor}" opacity="0.7"`))}
`;
}

// Five applicant systems feed one submission.
function flow() {
  const sys = [];
  for (let i = 0; i < 5; i += 1) {
    sys.push(r(70, 120 + i * 54, 130, 30, ` fill="none" stroke="${C.blue}" stroke-width="1.2" rx="2" class="sys f${i}"`));
  }
  return `
${sys.join("")}
${gp(
  "flowJoin",
  [0, 1, 2, 3, 4]
    .map((i) => pa(`M 200 ${135 + i * 54} C 300 ${135 + i * 54}, 300 240, 400 240`, ` fill="none" stroke="${C.blue}" stroke-width="1" opacity="0.45"`))
    .join("")
)}
${gp(
  "flowCore",
  ci(430, 240, 34, ` fill="${C.amber}" opacity="0.12"`) +
    ci(430, 240, 20, ` fill="none" stroke="${C.amber}" stroke-width="1.4"`)
)}
${pa("M 466 240 L 610 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${gp(
  "flowDoc",
  r(620, 140, 180, 200, ` fill="none" stroke="${C.fg}" stroke-width="1.2" opacity="0.7" rx="2"`) +
    [0, 1, 2, 3, 4]
      .map((i) => r(640, 168 + i * 32, 140 - (i % 3) * 26, 7, ` fill="${C.fg}" opacity="0.4"`))
      .join("")
)}
${gp("flowSeal", pa("M 740 320 l 14 15 l 28 -33", ` fill="none" stroke="${C.amber}" stroke-width="3"`))}
`;
}

// Wake word: the band hears a shape in the air, then answers.
function wave() {
  const bars = [];
  for (let i = 0; i < 40; i += 1) {
    const h = 8 + Math.round(Math.sin(i / 4) ** 2 * 30 + (i % 3) * 5);
    bars.push(
      r(90 + i * 21, 240 - h / 2, 10, h, ` fill="${C.blue}" opacity="0.7" class="wv v${i % 8}"`)
    );
  }
  return `
${gp("wakeRing", ci(120, 120, 20, ` fill="none" stroke="${C.amber}" stroke-width="1.5"`))}
${gp("wakeRing2", ci(120, 120, 20, ` fill="none" stroke="${C.amber}" stroke-width="1.5"`))}
${ci(120, 120, 7, ` fill="${C.amber}"`)}
${bars.join("")}
${ln(90, 240, 910, 240, ` stroke="${C.line}" stroke-width="1" opacity="0.5"`)}
${gp(
  "wakeReply",
  r(660, 320, 240, 36, ` fill="${C.amber}" opacity="0.85" rx="18"`) +
    r(700, 334, 150, 8, ` fill="${C.bg}" opacity="0.75" rx="4"`)
)}
`;
}

// One source, many channels, each carrying something.
function channels() {
  const outs = [];
  for (let i = 0; i < 4; i += 1) {
    const y = 130 + i * 68;
    outs.push(
      pa(`M 380 240 C 480 240, 500 ${y}, 600 ${y}`, ` fill="none" stroke="${C.blue}" stroke-width="1.4" opacity="0.6"`) +
        r(600, y - 13, 240, 26, ` fill="${C.blue}" opacity="0.2" rx="2"`) +
        r(600, y - 13, 240, 26, ` fill="none" stroke="${C.blue}" stroke-width="1" opacity="0.5" rx="2"`) +
        r(610, y - 4, 150, 7, ` fill="${C.fg}" opacity="0.35" class="ch c${i}"`)
    );
  }
  return `
${gp(
  "chSrc",
  r(90, 200, 130, 80, ` fill="none" stroke="${C.amber}" stroke-width="1.4" rx="3"`) +
    r(106, 216, 98, 12, ` fill="${C.amber}" opacity="0.7"`) +
    r(106, 240, 70, 10, ` fill="${C.amber}" opacity="0.4"`)
)}
${pa("M 224 240 L 372 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${outs.join("")}
${gp("chSplit", ci(380, 240, 10, ` fill="${C.amber}" opacity="0.8"`))}
`;
}

// A graph is traversed, not flattened: the route lights up as it is walked.
function graph_() {
  const pts = [
    [160, 130], [320, 90], [300, 300], [480, 190], [520, 370],
    [660, 120], [700, 290], [840, 210], [860, 380], [560, 60],
    [200, 380], [110, 250],
  ];
  const edges = [
    [0, 1], [1, 3], [0, 2], [2, 3], [3, 6], [4, 6], [1, 9], [9, 5],
    [5, 7], [6, 7], [7, 8], [4, 8], [3, 5], [2, 10], [10, 11], [11, 0],
  ];
  const paths = edges
    .map(([a, b], i) => {
      const [x1, y1] = pts[a];
      const [x2, y2] = pts[b];
      return ln(x1, y1, x2, y2, ` stroke="${C.line}" stroke-width="1" class="edge e${i % 6}"`);
    })
    .join("");
  const route = "M 160 130 L 320 90 L 480 190 L 700 290 L 840 210";
  return `
${paths}
${pts.map(([x, y]) => ci(x, y, 6, ` fill="${C.blue}" opacity="0.7"`)).join("")}
${gp("route", pa(route, ` fill="none" stroke="${C.amber}" stroke-width="2.4" stroke-dasharray="440 440"`))}
${gp("routeHead", ci(160, 130, 9, ` fill="${C.amber}"`))}
${ci(160, 130, 12, ` fill="none" stroke="${C.phosphor}" stroke-width="1.4" opacity="0.7"`)}
${ci(840, 210, 12, ` fill="none" stroke="${C.amber}" stroke-width="1.6"`)}
`;
}

// A question goes in, grounded answers come back.
function interrogate() {
  const rows = [];
  for (let i = 0; i < 4; i += 1) {
    rows.push(
      r(620, 120 + i * 62, 300, 44, ` fill="none" stroke="${C.blue}" stroke-width="1" opacity="0.5" rx="2"`) +
        r(638, 138 + i * 62, 120 - (i % 2) * 30, 8, ` fill="${C.fg}" opacity="0.35" class="ans a${i}"`) +
        ci(896, 142 + i * 62, 7, ` fill="${C.amber}" opacity="0.85" class="mark m${i}"`)
    );
  }
  return `
${gp(
  "qSrc",
  r(80, 186, 150, 108, ` fill="none" stroke="${C.amber}" stroke-width="1.5" rx="3"`) +
    pa("M 104 216 l 22 0 m -22 18 l 46 0 m -46 18 l 34 0", ` stroke="${C.amber}" stroke-width="2.5" opacity="0.8" class="qText"`)
)}
${pa("M 234 240 L 340 240", ` stroke="${C.amber}" stroke-width="1.5" marker-end="url(#arw)"`)}
${gp("qSpread", [0, 1, 2, 3].map((i) => pa(`M 350 240 C 440 240, 460 ${142 + i * 62}, 610 ${142 + i * 62}`, ` fill="none" stroke="${C.blue}" stroke-width="1" opacity="0.4"`)).join(""))}
${rows.join("")}
${gp("qCore", ci(360, 240, 16, ` fill="none" stroke="${C.amber}" stroke-width="1.4"`))}
`;
}

// The first system, wound down and kept as a record.
function windDown() {
  const ticks = [];
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    const r1 = long ? 150 : 162;
    ticks.push(
      ln(
        500 + Math.cos(a) * r1,
        240 + Math.sin(a) * r1,
        500 + Math.cos(a) * 178,
        240 + Math.sin(a) * 178,
        ` stroke="${C.blue}" stroke-width="${long ? 1.6 : 0.8}" opacity="${long ? 0.75 : 0.35}"`
      )
    );
  }
  return `
${gp("windRing", ci(500, 240, 124, ` fill="none" stroke="${C.line}" stroke-width="1"`))}
${ticks.join("")}
${gp(
  "windArc",
  pa("M 500 62 A 178 178 0 1 1 322 366", ` fill="none" stroke="${C.amber}" stroke-width="2" stroke-dasharray="300 580"`)
)}
${ci(500, 240, 30, ` fill="none" stroke="${C.amber}" stroke-width="1.4" opacity="0.8"`)}
${gp("windCore", ci(500, 240, 12, ` fill="${C.amber}"`))}
${ln(60, 240, 300, 240, ` stroke="${C.line}" stroke-width="1" opacity="0.6"`)}
${ln(700, 240, 940, 240, ` stroke="${C.line}" stroke-width="1" opacity="0.6"`)}
${gp("windBars", [0,1,2,3].map((i) => r(60 + i * 26, 300 - i * 18, 14, 60 + i * 18, ` fill="${C.blue}" opacity="0.22" class="wb w${i}"`)).join(""))}
${gp("windBars2", [0,1,2,3].map((i) => r(800 + i * 26, 300 - i * 18, 14, 60 + i * 18, ` fill="${C.blue}" opacity="0.22" class="wb w${i}"`)).join(""))}
`;
}

/* ── registry ───────────────────────────────────────────────────────────── */

export const MOTIFS = {
  lumina: { name: "LUMINA", anim: "Signal Chain", draw: emg },
  janus: { name: "JANUS", anim: "The Gate", draw: orbit },
  heimdall: { name: "HEIMDALL", anim: "Index Surfacing", draw: index_ },
  aegis: { name: "AEGIS", anim: "Boundary Hold", draw: grid },
  truesniper: { name: "TRUESNIPER", anim: "Seat Lock", draw: seat },
  hunt: { name: "HUNT", anim: "Board Field", draw: boards },
  artemis: { name: "ARTEMIS", anim: "Five Systems", draw: flow },
  jarvis: { name: "JARVIS", anim: "Wake Shape", draw: wave },
  content: { name: "CONTENT ENGINES", anim: "One To Many", draw: channels },
  pathfinder: { name: "NEXUS PATHFINDER", anim: "Route Lit", draw: graph_ },
  inquire: { name: "INQUIRE", anim: "Grounded Answers", draw: interrogate },
  leviathan: { name: "LEVIATHAN", anim: "Record Kept", draw: windDown },
};

/* ── shared styles ──────────────────────────────────────────────────────── */

// One stylesheet for every plate. Each motif contributes classes only, so the
// CSS is written once and moves the same way wherever it appears.
export const STYLE = `
text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500}
.nm{letter-spacing:3.2px}
.rl{animation:ruleSweep 7s cubic-bezier(.65,0,.35,1) infinite}
@keyframes ruleSweep{0%,100%{transform:scaleX(.06)}50%{transform:scaleX(1)}}

/* lumina: eight channels breathing in sequence, chip decoding, text leaving */
.emgBar{transform-box:fill-box;transform-origin:bottom;animation:emgUp 1.9s cubic-bezier(.22,1,.36,1) infinite}
.b0{animation-delay:0s}.b1{animation-delay:.09s}.b2{animation-delay:.18s}.b3{animation-delay:.27s}
.b4{animation-delay:.36s}.b5{animation-delay:.45s}.b6{animation-delay:.54s}.b7{animation-delay:.63s}
@keyframes emgUp{0%,100%{transform:scaleY(.45);opacity:.5}45%{transform:scaleY(1.25);opacity:1}}
.emgChip{animation:chipPulse 1.9s cubic-bezier(.65,0,.35,1) infinite}
@keyframes chipPulse{0%,100%{opacity:.55}50%{opacity:1}}
.emgOut .out{animation:emit 1.9s cubic-bezier(.22,1,.36,1) infinite}
.out.i0{animation-delay:.5s}.out.i1{animation-delay:.66s}.out.i2{animation-delay:.82s}
@keyframes emit{0%{transform:translateX(-18px);opacity:0}35%{opacity:1}100%{transform:translateX(0);opacity:.75}}
.emgLock{animation:lockIn 1.9s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.1s;opacity:.5}
@keyframes lockIn{0%,40%{opacity:.2;transform:scale(.85)}60%,100%{opacity:1;transform:scale(1)}}

/* janus: a token approaches and cannot pass */
.orbitPulse{transform-box:fill-box;transform-origin:center;animation:breathe 3.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes breathe{0%,100%{transform:scale(.8);opacity:.5}50%{transform:scale(1.25);opacity:.9}}
.orbitRing{transform-box:fill-box;transform-origin:center;animation:spin 24s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.orbitTok{animation:approach 3.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes approach{0%{transform:translateY(-26px);opacity:.2}55%{transform:translateY(30px);opacity:1}70%,100%{transform:translateY(26px);opacity:.85}}
.orbitGate{animation:gateGlow 3.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes gateGlow{0%,100%{opacity:.45}60%{opacity:1}}
.orbitVerdict{transform-box:fill-box;transform-origin:center;animation:verdict 3.4s cubic-bezier(.22,1,.36,1) infinite}
@keyframes verdict{0%,62%{transform:scale(.6);opacity:0}80%,100%{transform:scale(1);opacity:.75}}
.nd{animation:blink 2.6s ease-in-out infinite}
.n0{animation-delay:0s}.n1{animation-delay:.16s}.n2{animation-delay:.32s}.n3{animation-delay:.48s}
.n4{animation-delay:.64s}.n5{animation-delay:.8s}.n6{animation-delay:.96s}.n7{animation-delay:1.12s}
@keyframes blink{0%,100%{opacity:.25}50%{opacity:.95}}

/* heimdall: records surface a row at a time */
.rec{animation:surface 4.4s cubic-bezier(.22,1,.36,1) infinite}
.c0{animation-delay:0s}.c1{animation-delay:.22s}.c2{animation-delay:.44s}
.r1{animation-delay:.3s}.r2{animation-delay:.6s}.r3{animation-delay:.9s}.r4{animation-delay:1.2s}
.r5{animation-delay:1.5s}.r6{animation-delay:1.8s}.r7{animation-delay:2.1s}.r8{animation-delay:2.4s}
@keyframes surface{0%,100%{opacity:.2}45%{opacity:.95}}
.idxCore{animation:coreBeat 2.2s cubic-bezier(.65,0,.35,1) infinite}
@keyframes coreBeat{0%,100%{opacity:.55;transform:scale(.9)}50%{opacity:1;transform:scale(1.1)}}
.idxScan{animation:scanY 4.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes scanY{0%{transform:translateY(0);opacity:0}10%{opacity:.9}90%{opacity:.9}100%{transform:translateY(290px);opacity:0}}
.idxHit{animation:hit 4.4s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.3s}
@keyframes hit{0%,35%{opacity:0;transform:scaleX(.9)}50%,85%{opacity:1;transform:scaleX(1)}100%{opacity:.5}}
.idxManaged{transform-box:fill-box;transform-origin:center}

/* aegis: the boundary holds */
.boundary{animation:hold 4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes hold{0%,100%{opacity:.75}50%{opacity:1}}
.cap{animation:capFloat 3.2s cubic-bezier(.65,0,.35,1) infinite}
.d0{animation-delay:0s}.d1{animation-delay:.4s}.d2{animation-delay:.8s}.d3{animation-delay:1.2s}
@keyframes capFloat{0%,100%{opacity:.4;transform:translateY(0)}50%{opacity:.85;transform:translateY(-6px)}}
.egress{animation:pushOut 4s cubic-bezier(.22,1,.36,1) infinite}
@keyframes pushOut{0%,100%{opacity:.35;transform:translateX(-10px)}50%{opacity:1;transform:translateX(6px)}}
.wallHit{transform-box:fill-box;transform-origin:center;animation:hitRing 4s cubic-bezier(.22,1,.36,1) infinite}
@keyframes hitRing{0%,40%{transform:scale(.5);opacity:0}65%{transform:scale(1.15);opacity:.9}100%{transform:scale(1);opacity:.25}}
.wallPulse{animation:wallPulse 4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes wallPulse{0%,100%{opacity:.1}50%{opacity:.5}}

/* truesniper: sweep then lock */
.seat{animation:seatPulse 5s cubic-bezier(.22,1,.36,1) infinite}
.s0{animation-delay:0s}.s1{animation-delay:.3s}.s2{animation-delay:.6s}.s3{animation-delay:.9s}.s4{animation-delay:1.2s}
@keyframes seatPulse{0%,100%{opacity:.45}50%{opacity:.9}}
.seatScan{animation:seatSweep 5s cubic-bezier(.65,0,.35,1) infinite}
@keyframes seatSweep{0%{transform:translateX(0);opacity:.9}55%{transform:translateX(740px);opacity:.9}70%,100%{transform:translateX(740px);opacity:0}}
.seatLock{animation:seatLockIn 5s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.6s}
@keyframes seatLockIn{0%,30%{opacity:0;transform:scale(.7)}45%,100%{opacity:1;transform:scale(1)}}

/* hunt: the field consolidates */
.bd{animation:bdLight 3.6s cubic-bezier(.22,1,.36,1) infinite}
.b0{animation-delay:0s}.b1{animation-delay:.18s}.b2{animation-delay:.36s}.b3{animation-delay:.54s}
.b4{animation-delay:.72s}.b5{animation-delay:.9s}.b6{animation-delay:1.08s}
@keyframes bdLight{0%,100%{opacity:.15}45%{opacity:.75}}
.bdStack1{animation:stackIn 3.6s cubic-bezier(.22,1,.36,1) infinite;animation-delay:.9s}
.bdStack2{animation:stackIn 3.6s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.1s}
.bdStack3{animation:stackIn 3.6s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.3s}
@keyframes stackIn{0%,35%{opacity:0;transform:translateX(-16px)}55%,100%{opacity:1;transform:translateX(0)}}
.bdCount{animation:countUp 3.6s cubic-bezier(.65,0,.35,1) infinite;animation-delay:1.5s}
@keyframes countUp{0%,45%{transform:scaleX(0);opacity:0}70%,100%{transform:scaleX(1);opacity:.85}}

/* artemis: five systems feed one document */
.sys{animation:sysFeed 4.2s cubic-bezier(.22,1,.36,1) infinite}
.f0{animation-delay:0s}.f1{animation-delay:.2s}.f2{animation-delay:.4s}.f3{animation-delay:.6s}.f4{animation-delay:.8s}
@keyframes sysFeed{0%,100%{opacity:.4}40%{opacity:1}}
.flowJoin{animation:joinFlow 4.2s cubic-bezier(.65,0,.35,1) infinite}
@keyframes joinFlow{0%,100%{opacity:.4}50%{opacity:.9}}
.flowCore{transform-box:fill-box;transform-origin:center;animation:coreSpun 4.2s cubic-bezier(.65,0,.35,1) infinite}
@keyframes coreSpun{0%,100%{transform:scale(.85);opacity:.6}50%{transform:scale(1.15);opacity:1}}
.flowDoc{animation:docBuild 4.2s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1s}
@keyframes docBuild{0%,30%{opacity:.2}60%,100%{opacity:.9}}
.flowSeal{animation:sealIn 4.2s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.8s}
@keyframes sealIn{0%,55%{opacity:0;transform:scale(.8)}75%,100%{opacity:1;transform:scale(1)}}

/* jarvis: a wake shape, then a reply */
.wv{transform-box:fill-box;transform-origin:center;animation:wvPulse 2.4s cubic-bezier(.65,0,.35,1) infinite}
.v0{animation-delay:0s}.v1{animation-delay:.08s}.v2{animation-delay:.16s}.v3{animation-delay:.24s}
.v4{animation-delay:.32s}.v5{animation-delay:.4s}.v6{animation-delay:.48s}.v7{animation-delay:.56s}
@keyframes wvPulse{0%,100%{transform:scaleY(.5);opacity:.45}50%{transform:scaleY(1.35);opacity:1}}
.wakeRing{transform-box:fill-box;transform-origin:center;animation:wakeOut 3.2s cubic-bezier(.22,1,.36,1) infinite}
.wakeRing2{transform-box:fill-box;transform-origin:center;animation:wakeOut 3.2s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.6s}
@keyframes wakeOut{0%{transform:scale(.5);opacity:0}25%{opacity:.9}100%{transform:scale(3.2);opacity:0}}
.wakeReply{animation:replyIn 3.2s cubic-bezier(.22,1,.36,1) infinite;animation-delay:1.1s}
@keyframes replyIn{0%,30%{opacity:0;transform:translateY(8px)}55%,100%{opacity:1;transform:translateY(0)}}

/* content engines: one source, many channels */
.chSrc{animation:srcPulse 4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes srcPulse{0%,100%{opacity:.7}50%{opacity:1}}
.ch{animation:chSend 4s cubic-bezier(.22,1,.36,1) infinite}
.c0{animation-delay:.2s}.c1{animation-delay:.5s}.c2{animation-delay:.8s}.c3{animation-delay:1.1s}
@keyframes chSend{0%,100%{transform:translateX(-14px);opacity:.2}45%{transform:translateX(0);opacity:.8}}
.chSplit{transform-box:fill-box;transform-origin:center;animation:splitBeat 4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes splitBeat{0%,100%{transform:scale(.75);opacity:.55}50%{transform:scale(1.15);opacity:1}}

/* pathfinder: the route is walked, not flattened */
.edge{animation:edgeBreath 5s cubic-bezier(.65,0,.35,1) infinite}
.e0{animation-delay:0s}.e1{animation-delay:.3s}.e2{animation-delay:.6s}
.e3{animation-delay:.9s}.e4{animation-delay:1.2s}.e5{animation-delay:1.5s}
@keyframes edgeBreath{0%,100%{opacity:.35}50%{opacity:.85}}
.route{animation:walk 5s cubic-bezier(.65,0,.35,1) infinite}
@keyframes walk{0%{stroke-dashoffset:440}70%,100%{stroke-dashoffset:0}}
.routeHead{animation:headWalk 5s cubic-bezier(.65,0,.35,1) infinite}
@keyframes headWalk{
  0%{transform:translate(0,0)}18%{transform:translate(160px,-40px)}
  38%{transform:translate(320px,60px)}58%{transform:translate(540px,160px)}
  72%,100%{transform:translate(680px,80px)}}

/* inquire: one question, grounded answers */
.qSrc{animation:qPulse 4.6s cubic-bezier(.65,0,.35,1) infinite}
@keyframes qPulse{0%,100%{opacity:.65}50%{opacity:1}}
.qText{animation:qType 4.6s steps(4,end) infinite}
@keyframes qType{0%{stroke-dasharray:0 120}40%,100%{stroke-dasharray:120 120}}
.qSpread{animation:qFlow 4.6s cubic-bezier(.65,0,.35,1) infinite}
@keyframes qFlow{0%,100%{opacity:.3}50%{opacity:.85}}
.qCore{transform-box:fill-box;transform-origin:center;animation:coreSpun 4.6s cubic-bezier(.65,0,.35,1) infinite}
.ans{animation:ansIn 4.6s cubic-bezier(.22,1,.36,1) infinite}
.a0{animation-delay:.4s}.a1{animation-delay:.7s}.a2{animation-delay:1s}.a3{animation-delay:1.3s}
@keyframes ansIn{0%,100%{transform:translateX(-10px);opacity:.2}45%{transform:translateX(0);opacity:.7}}
.mark{transform-box:fill-box;transform-origin:center;animation:markIn 4.6s cubic-bezier(.22,1,.36,1) infinite}
.m0{animation-delay:.6s}.m1{animation-delay:.9s}.m2{animation-delay:1.2s}.m3{animation-delay:1.5s}
@keyframes markIn{0%,30%{transform:scale(0);opacity:0}55%,100%{transform:scale(1);opacity:.9}}

/* leviathan: kept as a record */
.windRing{animation:windFade 8s cubic-bezier(.65,0,.35,1) infinite}
@keyframes windFade{0%,100%{opacity:.25}50%{opacity:.6}}
.windArc{animation:windTurn 8s cubic-bezier(.65,0,.35,1) infinite}
@keyframes windTurn{0%{stroke-dashoffset:580;opacity:.4}50%{stroke-dashoffset:150;opacity:1}100%{stroke-dashoffset:0;opacity:.5}}
.windCore{transform-box:fill-box;transform-origin:center;animation:coreBeat 5s cubic-bezier(.65,0,.35,1) infinite}
`;

/* ── frame ──────────────────────────────────────────────────────────────── */

// The name is the only text on the plate. It sits at the top left with a rule
// that sweeps, so the frame still reads as a drawing without any annotation.
export function motifBody(id) {
  const m = MOTIFS[id];
  if (!m) throw new Error(`no motif for ${id}`);

  return {
    W: VIEW_W,
    H: VIEW_H,
    name: m.name,
    body: `
${m.draw()}
${gp(
  "rl",
  r(40, 44, 120, 2, ` fill="${C.amber}"`)
)}
<text class="nm" x="40" y="32" font-size="13" font-weight="500" fill="${C.amber}">${m.name}</text>
`,
  };
}

export const DEFS = `
<defs>
  <marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.amber}"/>
  </marker>
  <marker id="arwR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.rust}"/>
  </marker>
</defs>`;
