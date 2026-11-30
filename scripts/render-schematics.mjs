// Draws the project schematics by executing arihantdeva.com's own JSX.
//
// These are NOT redrawn here. scripts/sync-schematics.mjs copies the site's
// src/Projects.jsx and src/schematic-text.js into scripts/site/, slices out the
// draw functions and primitives verbatim, and this file runs them with a small
// React shim and serialises the result to SVG. If the site's plates change,
// re-sync and re-render; the profile follows the site instead of approximating
// it.
//
// Why Bun: the source is JSX and Bun transpiles it natively. No bundler, no
// Babel config, no dependencies.
//
//   node scripts/sync-schematics.mjs && bun scripts/render-schematics.mjs

import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { bake } from "./bake-css.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = join(ROOT, "scripts/site");
const FONT_DIR = join(ROOT, "scripts/fonts");
const CACHE = join(FONT_DIR, ".cache");
const ASSETS = join(ROOT, "assets");

const C = {
  bg: "#0B0604",
  phosphor: "#E5C057",
  amber: "#F7AC4D",
  blueprintLine: "#A8CBD4",
};

/* ── React shim ─────────────────────────────────────────────────────────── */

function makeReact() {
  return {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat(Infinity) };
    },
    // DrawContext carries the compact flag. The site's Schematic wraps its body
    // in DrawContext.Provider value={compact}; primitives read it here to pick
    // the thumbnail size ladder. A constant `false` silently renders every
    // plate in detail-mode typography at card size.
    useContext: (ctx) => (ctx && ctx._value !== undefined ? ctx._value : false),
    createContext: (v) => {
      const ctx = { _default: v, _value: undefined, Provider: null };
      const Provider = ({ value, children }) => children;
      Provider.__provider = true;
      Provider.ctx = ctx;
      ctx.Provider = Provider;
      return ctx;
    },
    useState: (v) => [typeof v === "function" ? v() : v, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    Fragment: "__fragment__",
  };
}

/* ── element → SVG ──────────────────────────────────────────────────────── */

const ATTRS = {
  className: "class",
  strokeWidth: "stroke-width",
  strokeOpacity: "stroke-opacity",
  strokeDasharray: "stroke-dasharray",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeMiterlimit: "stroke-miterlimit",
  fillOpacity: "fill-opacity",
  fillRule: "fill-rule",
  fontFamily: "font-family",
  fontSize: "font-size",
  fontWeight: "font-weight",
  letterSpacing: "letter-spacing",
  textAnchor: "text-anchor",
  dominantBaseline: "dominant-baseline",
  markerEnd: "marker-end",
  markerStart: "marker-start",
  clipPath: "clip-path",
  clipRule: "clip-rule",
  patternUnits: "patternUnits",
  patternTransform: "patternTransform",
  preserveAspectRatio: "preserveAspectRatio",
  gradientUnits: "gradientUnits",
  stopColor: "stop-color",
  stopOpacity: "stop-opacity",
  viewBox: "viewBox",
  refX: "refX",
  refY: "refY",
  markerWidth: "markerWidth",
  markerHeight: "markerHeight",
};

const unescapeXml = (s) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function styleAttr(v) {
  if (!v || typeof v !== "object") return null;
  return Object.entries(v)
    .map(([k, val]) => `${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${val}`)
    .join(";");
}

function serialize(node, out = []) {
  if (node == null || node === false || node === true) return out;
  if (Array.isArray(node)) {
    for (const n of node) serialize(n, out);
    return out;
  }
  if (typeof node === "string" || typeof node === "number") {
    out.push(esc(node));
    return out;
  }

  const { type, props, children } = node;

  if (type === "__fragment__") {
    serialize(children, out);
    return out;
  }
  // React context. The site wraps the sheet body in
  // <DrawContext.Provider value={compact}>, and Block/Callout read it via
  // useContext to choose the thumbnail size ladder. Emulating it here keeps the
  // generated geometry identical to the site's at the same compact flag.
  if (type && type.__provider) {
    const prev = type.ctx._value;
    type.ctx._value = props && props.value;
    serialize(children, out);
    type.ctx._value = prev;
    return out;
  }
  if (typeof type === "function") {
    serialize(type({ ...props, children }), out);
    return out;
  }

  const attrs = [];
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "children" || k === "key" || k === "_owner" || k === "_store") continue;
    if (k === "style") {
      const s = styleAttr(v);
      if (s) attrs.push(`style="${esc(s)}"`);
      continue;
    }
    if (typeof v === "function" || typeof v === "object") continue;
    attrs.push(`${ATTRS[k] || k}="${esc(v)}"`);
  }

  const open = `<${type}${attrs.length ? " " + attrs.join(" ") : ""}`;

  const kids = [];
  if (Array.isArray(children)) kids.push(...children);
  else if (children != null) kids.push(children);
  if (props && props.children != null) kids.push(props.children);

  const inner = [];
  serialize(kids, inner);
  const text = inner.join("");

  out.push(!text ? `${open}/>` : `${open}>${text}</${type}>`);
  return out;
}

/* ── embedded fonts ─────────────────────────────────────────────────────── */

// The plates are ~14px mono inside a 1000-unit viewBox rendered at card size,
// so the type has to be embedded rather than left to a system fallback: every
// glyph would otherwise be measured in whatever mono the viewer happens to have.
const FACE_SOURCES = [
  { file: "JetBrainsMono-Regular.ttf", family: "JetBrains Mono", weight: 400 },
  { file: "JetBrainsMono-Medium.ttf", family: "JetBrains Mono", weight: 500 },
  { file: "JetBrainsMono-Bold.ttf", family: "JetBrains Mono", weight: 600 },
  { file: "InstrumentSerif-Regular.ttf", family: "Instrument Serif", weight: 400 },
];

function subsetFont(file, chars) {
  const stem = file.replace(/\.ttf$/, "");
  const digest =
    [...chars].sort().join("").length +
    "-" +
    [...chars].sort().reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);
  const out = join(CACHE, `${stem}-${digest}.ttf`);
  return { out, src: join(FONT_DIR, file), digest, stem };
}

function buildFaceCSS(charsUsed) {
  mkdirSync(CACHE, { recursive: true });
  const jobs = [];
  const css = [];

  for (const face of FACE_SOURCES) {
    // Per-sheet subsets: sizing each plate's face to the characters that plate
    // actually draws is the difference between ~9 KB and ~210 KB per file.
    const perSheet = charsUsed.get(face.family);
    if (!perSheet) continue;
    for (const [id, chars] of perSheet) {
      if (!chars || !chars.size) continue;
      const { out, src } = subsetFont(face.file, chars);
      if (!existsSync(out)) {
        jobs.push({ src, out, unicode: [...chars].map((c) => c.codePointAt(0)) });
      }
      css.push({ key: `${face.family}:${face.weight}:${id}`, out, face });
    }
  }

  if (jobs.length) {
    const manifest = join(CACHE, "schematic-jobs.json");
    writeFileSync(manifest, JSON.stringify(jobs));
    execFileSync("python3", [join(ROOT, "scripts/subset-fonts.py"), "--manifest", manifest], {
      stdio: "inherit",
    });
  }

  return css;
}

function faceCSSText(entries) {
  return entries
    .filter(({ out }) => existsSync(out))
    .map(({ out, face }) => {
      const b64 = readFileSync(out).toString("base64");
      return `@font-face{font-family:'${face.family}';font-style:normal;font-weight:${face.weight};src:url(data:font/ttf;base64,${b64}) format('truetype')}`;
    })
    .join("\n");
}

/* ── main ───────────────────────────────────────────────────────────────── */

const RENDERED = [
  ["lumina", "Lumina"],
  ["leviathan", "Leviathan"],
  ["janus", "Janus"],
  ["jarvis", "Jarvis"],
  ["artemis", "Artemis"],
  ["aegis", "Aegis"],
  ["heimdall", "Heimdall"],
  ["hunt", "Hunt"],
  ["truesniper", "TrueSniper"],
  ["pathfinder", "Nexus Pathfinder"],
  ["content", "Content Engines"],
  ["inquire", "Inquire"],
];

const W = 1000;
const H = 760;

async function main() {
  globalThis.React = makeReact();
  globalThis.window = globalThis;
  const { renderSheet } = await import(
    join(SRC_DIR, "schematic-extract.js") + "?v=" + Date.now()
  );

  const sheets = [];
  const charsUsed = new Map();
  for (const [id, label] of RENDERED) {
    const tree = renderSheet(id);
    if (!tree) {
      console.warn(`  !! no schematic for ${id}`);
      continue;
    }
    const body = bake(serialize(tree).join(""));

    // Record which characters THIS sheet draws, per family.
    //
    // The body is already XML-escaped, so a bare `"` appears as `&quot;` and
    // `<`/`>` as entities. Collecting the escaped text would subset `&quot;`
    // (six ASCII chars the plate never draws) and omit the quote glyph the
    // plate very much does draw -- which showed up as tofu quotes on Jarvis.
    // Unescape first, then record the real codepoints.
    if (!charsUsed.has("JetBrains Mono")) charsUsed.set("JetBrains Mono", new Map());
    const chars = new Set();
    for (const m of body.matchAll(/<text[^>]*>([^<]*)<\/text>/g)) {
      const real = unescapeXml(m[1]);
      for (const ch of real) chars.add(ch);
    }
    charsUsed.get("JetBrains Mono").set(id, chars);
    // Strip the site's own font-family declarations; the wrapper supplies the
    // real stack once, so 250 attributes cannot disagree with the embed.
    const cleaned = body.replace(/\sfont-family="[^"]*"/g, "");
    sheets.push({ id, label, body: cleaned });
  }

  const faceEntries = buildFaceCSS(charsUsed);

  mkdirSync(ASSETS, { recursive: true });
  let total = 0;

  for (const { id, label, body } of sheets) {
    const faceCSS = faceCSSText(faceEntries.filter((e) => e.key.endsWith(":" + id)));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(
      label
    )} engineering schematic">
<title>${esc(label)} schematic</title>
<style>
${faceCSS}
text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-kerning:normal}
.sweepbar{animation:sweepY 8s cubic-bezier(.65,0,.35,1) infinite}
@keyframes sweepY{0%{transform:translateY(0);opacity:0}8%{opacity:.5}92%{opacity:.5}100%{transform:translateY(720px);opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transform:none!important}}
</style>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
${body}
<g class="sweepbar" opacity="0.45">
  <rect x="30" y="0" width="940" height="1" fill="${C.phosphor}" opacity="0.3"/>
</g>
</svg>`;

    writeFileSync(join(ASSETS, `schematic-${id}.svg`), svg);
    const bytes = Buffer.byteLength(svg);
    total += bytes;
    console.log(`  assets/schematic-${id.padEnd(14)} ${(bytes / 1024).toFixed(1).padStart(7)} KB`);
  }

  console.log(`  ${"total".padEnd(31)} ${(total / 1024).toFixed(1).padStart(7)} KB`);
}

main().catch((e) => {
  console.error("render-schematics failed:", e.message);
  console.error(e.stack);
  process.exit(1);
});
