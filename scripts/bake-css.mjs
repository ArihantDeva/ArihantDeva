// Strip the site's runtime CSS out of a rendered schematic and bake in real
// values.
//
// The plates on arihantdeva.com are drawn with `var(--mono)`,
// `var(--blueprint-line)` and `var(--amber)` because they render inside a page
// that defines those tokens. A standalone SVG has no such page: GitHub serves
// the file raw, so every var() resolves to nothing and the plate renders with
// default black text and no colour. They also use oklch(), which older SVG
// renderers drop outright.
//
// So: substitute the tokens with the sRGB values of the exact OKLCH tokens the
// site defines, and flatten every oklch() fill/stop into a hex plus opacity.

const C = {
  blueprintLine: "#A8CBD4",
  mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace",
  serif: "'Instrument Serif',Georgia,serif",
  amber: "#F7AC4D",
  bg: "#0B0604",
};

// OKLCH → sRGB, matching scripts/oklch.py exactly.
function _parse(s) {
  const inner = s.slice(s.indexOf("(") + 1, s.lastIndexOf(")")).replace(",", " ");
  const parts = inner.split(/\s+/);
  const L = parts[0].endsWith("%") ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
  return [L, parseFloat(parts[1]), parseFloat(parts[2])];
}

function oklchToHex(str) {
  const [L, Cc, H] = _parse(str);
  const h = (H * Math.PI) / 180;
  const a = Cc * Math.cos(h);
  const b = Cc * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const cl = l_ ** 3;
  const cm = m_ ** 3;
  const cs = s_ ** 3;

  const rgb = [
    4.0767416621 * cl - 3.3077115913 * cm + 0.2309699292 * cs,
    -1.2684380046 * cl + 2.6097574011 * cm - 0.3413193965 * cs,
    -0.0041960863 * cl - 0.7034186147 * cm + 1.707614701 * cs,
  ].map((v) => {
    const x = Math.max(0, Math.min(1, v));
    const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(g * 255);
  });

  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0").toUpperCase()).join("");
}

export function bake(svg) {
  let out = svg;

  // 1. CSS custom properties → literal values.
  out = out.replaceAll("var(--blueprint-line)", C.blueprintLine);
  out = out.replaceAll("var(--amber)", C.amber);
  out = out.replaceAll("var(--mono)", C.mono);
  out = out.replaceAll("var(--serif)", C.serif);

  // 2. oklch(...) → the hex its own value resolves to, and an opacity attribute
  //    from the alpha channel. Attribute-level so no renderer has to support
  //    oklch() or the `color / alpha` syntax.
  out = out.replace(
    /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)\s*)?\)/g,
    (_m, L, Cc, H, alpha) => {
      const hex = oklchToHex(`oklch(${L} ${Cc} ${H})`);
      return alpha ? `opacity:${alpha};fill:${hex}` : hex;
    }
  );

  // A substitution of the form `style="opacity:.55;fill:#020A13"` is not valid
  // where the attribute was a plain fill. Normalise those into fill + opacity.
  out = out.replace(
    /fill="opacity:([\d.]+);fill:(#[0-9A-F]{6})"/g,
    (_m, a, hex) => `fill="${hex}" fill-opacity="${a}"`
  );
  out = out.replace(
    /stroke="opacity:([\d.]+);fill:(#[0-9A-F]{6})"/g,
    (_m, a, hex) => `stroke="${hex}" stroke-opacity="${a}"`
  );

  return out;
}
