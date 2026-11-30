// The hero, restored verbatim from the version you preferred: two-line serif
// headline, the stack sentence, a scanning rule, and the corner labels.
//
// It lives in its own module so restoring or restyling the hero never touches
// the project plates again.

const SERIF = "Instrument Serif";
const MONO = "JetBrains Mono";

const C = {
  bg: "#0B0604",
  line: "#38322B",
  fg: "#EBE7DF",
  fg2: "#BCB7AE",
  muted: "#807971",
  amber: "#F7AC4D",
};

const EASE = {
  out: "cubic-bezier(0.22,1,0.36,1)",
  inOut: "cubic-bezier(0.65,0,0.35,1)",
  lin: "linear",
};

export function heroBody({ t, rule }) {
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

  const css = `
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
`;

  return {
    W,
    H,
    body,
    css,
    title:
      "Arihant Deva: I build the machine an agent runs on. Memory, judgment, boundary, and hardware for AI agents.",
  };
}
