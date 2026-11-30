// Projects: engineering schematic plates.
// Index: 2×2 grid of blueprint plates. Click a plate → detail view with full schematic + data.
// Schematics are geometric block diagrams (rects + lines + leader callouts): no illustration.

const { useState, useEffect } = React;

// `compact` is read by primitive components deep inside the draw routines.
// Threading it as a prop would mean touching all ~100 `<Block>` call sites and
// every draw function signature; a context carries it down the tree unchanged
// while the call sites stay exactly as drawn.
//
// Declared at the top because `Schematic` (below) renders its Provider: a
// `const` declared further down would still work at call time, but only until
// the first module-load-time evaluation, which is not a load-bearing guarantee.
const DrawContext = React.createContext(false);

function Projects({ initialDetail, onNavigate, fromHome }) {
  const [detail, setDetail] = useState(initialDetail || null);

  useEffect(() => { setDetail(initialDetail || null); }, [initialDetail]);

  // Render leader bar at body level so it isn't clipped by the world mask
  useEffect(() => {
    if (!fromHome) return;
    const line = document.createElement("div");
    line.setAttribute("data-anim", "leader-projects");
    const bar = document.createElement("div");
    bar.setAttribute("data-anim", "leader-projects-bar");
    document.body.appendChild(line);
    document.body.appendChild(bar);
    const t = setTimeout(() => {
      line.remove();
      bar.remove();
    }, 4200);
    return () => { clearTimeout(t); line.remove(); bar.remove(); };
  }, [fromHome]);

  // Two plates are archived: out of the index grid, still reachable at their own
  // URL. Everything that reports a COUNT reads from activeProjects -- otherwise
  // the lede, the index title block and the per-plate SHEET value all claim 14
  // while 12 cards render. Lookups stay on the full PROJECTS array so
  // /projects/knowledgebase still renders its detail view instead of 404ing.
  const activeProjects = PROJECTS.filter((p) => !p.archived);
  const total = activeProjects.length;

  const open = (id) => {
    setDetail(id);
    onNavigate({ world: "projects", detail: id });
  };
  const close = () => {
    setDetail(null);
    onNavigate({ world: "projects" });
  };

  return (
    <div className={`world-enter ${fromHome ? "entry-fresh" : ""}`} data-world="projects" style={pStyles.root}>

      {/* header */}
      <header style={pStyles.header}>
        <div>
          <div className="mono" style={{ color: "var(--phosphor)", fontSize: 11, letterSpacing: ".22em" }}>
            // WORLD 01, PROJECTS
          </div>
          <h1 style={pStyles.h1}>Engineering schematics</h1>
          <p style={pStyles.lede}>
            {activeProjects.length} plates. Each one's a thing I built and shipped, or a thing currently running on a server
            somewhere. Click a plate for the detail drawing.
          </p>
        </div>
        <div style={pStyles.titleBlock}>
          <TitleBlock
            sheet={detail ? `${activeProjects.findIndex(p=>p.id===detail)+1} / ${total}` : `INDEX / ${total}`}
            drawn="A. DEVA"
            rev="REV C"
            scale={detail ? "1 : 1" : "1 : 4"}
            title={detail ? PROJECTS.find(p=>p.id===detail).name.toUpperCase() : "PROJECTS, INDEX"}
            part={detail ? PROJECTS.find(p=>p.id===detail).part : "IDX-2026"}
          />
        </div>
      </header>

      {/* body */}
      {!detail && (
        <div style={pStyles.platesGrid}>
          {activeProjects.map((p, i) => (
            <div key={p.id} data-anim="plate-card" style={{ "--i": i, "--from-x": `${(i % 2 === 0 ? -60 : 60)}px`, "--from-y": `${(i < 2 ? -40 : 40)}px`, "--from-r": `${(i % 2 === 0 ? -2 : 2)}deg` }}>
              <PlateCard p={p} onOpen={() => open(p.id)} />
            </div>
          ))}
        </div>
      )}

      {detail && (
        <PlateDetail
          p={PROJECTS.find(x => x.id === detail)}
          onBack={close}
        />
      )}
    </div>
  );
}

// ----- title block (drafting convention) -----------------------------------
function TitleBlock({ sheet, drawn, rev, scale, title, part }) {
  return (
    <div style={tbStyles.box}>
      <div style={tbStyles.row}>
        <TBField label="DRAWING" value={title} />
        <TBField label="PART NO." value={part} last />
      </div>
      <div style={{ ...tbStyles.row, borderBottom: 0 }}>
        <TBField label="DRAWN BY" value={drawn} />
        <TBField label="SHEET" value={sheet} />
        <TBField label="SCALE" value={scale} />
        <TBField label="REV" value={rev} last />
      </div>
    </div>
  );
}
function TBField({ label, value, last }) {
  return (
    <div style={{ ...tbStyles.field, borderRight: last ? 0 : "1px solid var(--blueprint-line)" }}>
      <div className="mono" style={tbStyles.fieldLabel}>{label}</div>
      <div className="mono" style={tbStyles.fieldValue}>{value}</div>
    </div>
  );
}

// ----- plate card (index thumbnail) ----------------------------------------
function PlateCard({ p, onOpen }) {
  return (
    <button onClick={onOpen} style={pcStyles.card}>
      <div style={pcStyles.cardInner}>
        <div style={pcStyles.cardHead}>
          <span className="mono" style={{ color: "var(--blueprint-line)", fontSize: 11, letterSpacing: ".22em" }}>
            PLATE {p.plate} · {p.part}
          </span>
          <span className="mono" style={{ ...pcStyles.statusPill, color: "var(--blueprint-line)" }}>
            {p.status}
          </span>
        </div>

        <div style={pcStyles.diagram}>
          <Schematic projectId={p.id} compact />
        </div>

        <div style={pcStyles.cardFoot}>
          <div style={pcStyles.cardFootText}>
            <div
              style={{ fontFamily: "var(--serif)", fontSize: 30, color: "#eef0f5", lineHeight: 1.15 }}
            >
              {p.name}
            </div>
            {/* clamp to 2 lines + ellipsis: long descriptors used to run flush
                into OPEN DETAIL (Leviathan, Pathfinder, Aegis) */}
            <div className="mono" style={pcStyles.kind}>
              {p.kind.toUpperCase()}
            </div>
          </div>
          <div className="mono" style={pcStyles.openDetail}>
            OPEN DETAIL →
          </div>
        </div>
      </div>
    </button>
  );
}

// ----- plate detail view ---------------------------------------------------
function PlateDetail({ p, onBack }) {
  return (
    <div style={pdStyles.wrap}>
      <button onClick={onBack} className="mono" style={pdStyles.back}>
        ← BACK TO INDEX
      </button>

      <div className="pd-layout" style={pdStyles.layout}>
        {/* big schematic */}
        <div style={pdStyles.diagBox}>
          <div style={pdStyles.diagHead}>
            <span className="mono" style={{ color: "var(--blueprint-line)", letterSpacing: ".22em", fontSize: 11 }}>
              FIG. 1, {p.name.toUpperCase()} · BLOCK DIAGRAM
            </span>
            <span className="mono" style={{ color: "var(--blueprint-line)", fontSize: 11, letterSpacing: ".22em" }}>
              SHEET 1/1 · SCALE 1:1
            </span>
          </div>
          <div style={pdStyles.diagFrame}>
            <Schematic projectId={p.id} />
          </div>
        </div>

        {/* spec stack */}
        <aside style={pdStyles.specs}>
          <div>
            <div className="mono" style={pdStyles.kicker}>ONE-LINER</div>
            <p style={pdStyles.oneliner}>{p.one}</p>
          </div>

          <SpecRow label="STATUS" value={<span style={{ color: "var(--amber)" }}>● {p.status}</span>} />
          <Section title="STACK" items={p.stack} mono />
          <Section title="WHAT'S INSIDE" items={p.inside} />
          {p.beyond?.length ? <Section title="BEYOND SINGLE-TICKER" items={p.beyond} dim /> : null}
          <Section title="DATA SOURCES" items={p.data} mono />
          <Section title="PLATFORM" items={p.platform} />
        </aside>
      </div>
    </div>
  );
}

function SpecRow({ label, value }) {
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "baseline", paddingBottom: 8, borderBottom: "1px dashed var(--line)" }}>
      <div className="mono" style={pdStyles.kicker}>{label}</div>
      <div className="mono" style={{ fontSize: 13, color: "var(--fg)" }}>{value}</div>
    </div>
  );
}

function Section({ title, items, mono, dim }) {
  return (
    <div>
      <div className="mono" style={pdStyles.kicker}>{title}</div>
      <ul style={pdStyles.list}>
        {items.map((it, i) => (
          <li key={i} style={{
            ...pdStyles.li,
            fontFamily: mono ? "var(--mono)" : "var(--serif)",
            fontSize: mono ? 13 : 16,
            color: dim ? "var(--fg-2)" : "var(--fg)",
            lineHeight: mono ? 1.6 : 1.45,
          }}>
            <span style={pdStyles.tick}>·</span>{it}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ===========================================================================
// SCHEMATIC: block diagrams per project (SVG of rectangles + lines + labels)
// ===========================================================================

function Schematic({ projectId, compact }) {
  // TWO SHEET WINDOWS. The card draws 1000x760 (blocks, arrows, dimension
  // band); the detail view draws 1000x970 (same drawing + the title block).
  const W = 1000;
  const H = compact ? 760 : 970;

  // THUMBNAIL vs DRAWING. A card renders this sheet at ~368px wide, which put
  // the old 14-unit labels at 5.2px -- so every `<text>` in the card was hidden
  // in CSS, and the plates read as empty boxes. The annotation is NOT
  // suppressed now: `compact` reaches the Block and Callout primitives, which
  // pick a scaled-up size ladder and fit it against the SAME box geometry. The
  // only difference between the two views is which sizes are worth trying at
  // that render scale, so there is still exactly one fit rule.

  // pick a block-diagram per project
  const draw = {
    lumina: drawLumina,
    leviathan: drawLeviathan,
    janus: drawJanus,
    artemis: drawArtemis,
    aegis: drawAegis,
    jarvis: drawJarvis,
    inquire: drawInquire,
    content: drawContent,
    pathfinder: drawPathfinder,
    hunt: drawHunt,
    heimdall: drawHeimdall,
    truesniper: drawTruesniper,
    knowledgebase: drawKnowledgeBase,
    easyapply: drawEasyApply,
  }[projectId];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: "block" }}>
      {/* engineering hatch background */}
      <defs>
        <pattern id={`hatch-${projectId}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--blueprint-line)" strokeOpacity="0.06" strokeWidth="1"/>
        </pattern>
        <pattern id={`grid-${projectId}`} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--blueprint-line)" strokeOpacity="0.08" strokeWidth="0.6"/>
        </pattern>
        <marker id={`arrow-${projectId}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--blueprint-line)" />
        </marker>
        <marker id={`dot-${projectId}`} viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6">
          <circle cx="4" cy="4" r="3" fill="var(--blueprint-line)" />
        </marker>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill={`url(#grid-${projectId})`} />
      <g data-schematic-body={compact ? "thumb" : "full"}>
        <DrawContext.Provider value={!!compact}>
          {draw && draw({ W, H, compact, id: projectId })}
        </DrawContext.Provider>
      </g>

      {/* shared dimension band: present in both windows */}
      <g stroke="var(--blueprint-line)" fill="none">
        <line x1="40" y1="700" x2="960" y2="700" strokeWidth="0.6" strokeOpacity="0.5"/>
        <line x1="60" y1="735" x2="940" y2="735" strokeWidth="0.8" strokeOpacity="0.7"/>
        <path d="M 60 729 L 60 741 M 940 729 L 940 741" strokeWidth="0.8" strokeOpacity="0.7"/>
        <path d="M 60 735 L 72 729 M 60 735 L 72 741" strokeWidth="0.8" strokeOpacity="0.7"/>
        <path d="M 940 735 L 928 729 M 940 735 L 928 741" strokeWidth="0.8" strokeOpacity="0.7"/>
      </g>
      <text x="500" y="728" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="2.5">DIM · 1000 × 970  ·  TOL ±0.001  ·  ALL DIMENSIONS IN ARBITRARY UNITS</text>

      {/* vertical dimension marker on the right */}
      <g stroke="var(--blueprint-line)" strokeWidth="0.8" strokeOpacity="0.5" fill="none">
        <line x1="975" y1="60" x2="975" y2="690"/>
        <path d="M 970 60 L 980 60 M 970 690 L 980 690"/>
        <path d="M 975 60 L 969 72 M 975 60 L 981 72"/>
        <path d="M 975 690 L 969 678 M 975 690 L 981 678"/>
      </g>
      <text x="975" y="375" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="2" transform="rotate(-90 975 375)">630 U</text>

      {/* The sheet title block only exists on the full sheet. The card has no
          band for it, and drawing it there is what forced the whole sheet to be
          squeezed until the annotation dissolved. */}
      {!compact && <SheetTitleBlock projectId={projectId} />}
    </svg>
  );
}

// ----- sheet title block (SVG footer) --------------------------------------
// Every cell is MEASURED, then sized: the column table below is derived from
// the widest string each cell actually has to hold, so the block grows to fit
// its content instead of clipping it. The previous version hardcoded column
// x-positions (50/290/530/770, 240u apart) and let long values run under the
// next divider -- the NOTES line was 785u wide inside a 215u cell.
const SHEET_TB = {
  x: 40, y: 770, w: 920, h: 190,
  padX: 10,          // left inset of the label/value column
  padY: 17,          // baseline offset of the label within its row
  valueDy: 23,       // baseline offset of the value below its label
  rowH: [50, 50, 50, 40],
  labelSize: 9, labelLs: 2.2,
  valueSize: 13, valueLs: 1.5,
  noteSize: 9.5, noteLs: 1.0,
  noteDrop: 9,       // baseline lift off the block's bottom edge, so descenders clear it
  colGap: 22,        // minimum whitespace between columns
};

/**
 * Sheet title block: a 4-column engineering table whose column widths are
 * derived from the widest content in each column.
 */
function SheetTitleBlock({ projectId }) {
  const name = (projectId || "").toUpperCase();
  const rows = [
    [
      { label: "DRAWING", value: name },
      { label: "PART NO.", value: `${name}-001` },
      { label: "DRAWN BY", value: "A. DEVA" },
      { label: "DATE", value: "2026 · REV C" },
    ],
    [
      { label: "MATERIAL", value: "SOFTWARE" },
      { label: "FINISH", value: "SHIPPED · IN-USE" },
      { label: "SHEET", value: "1 / 1" },
      { label: "SCALE", value: "1 : 1" },
    ],
    [
      { label: "PROJECTION", value: "3RD ANGLE" },
      { label: "TOLERANCE", value: "±0.001" },
      { label: "UNITS", value: "ARBITRARY" },
      { label: "STATUS", value: "● APPROVED" },
    ],
  ];
  const notes = "UNLESS OTHERWISE SPECIFIED · NDA / CONFIDENTIAL WHERE INDICATED · ALL TRADES DESIGNED + ENGINEERED BY A. DEVA";

  const T = SHEET_TB;
  const cols = rows[0].length;

  // Measure: the widest of (label, value) per column. Letter-spacing is part of
  // a mono run's width, and the two line types track differently.
  const need = rows[0].map((_, c) => {
    let w = 0;
    for (const row of rows) {
      const cell = row[c];
      w = Math.max(
        w,
        monoWidth(cell.label, T.labelSize, T.labelLs),
        monoWidth(cell.value, T.valueSize, T.valueLs),
      );
    }
    return w;
  });

  // Distribute: each column gets what it needs, then the LEFTOVER is shared out
  // proportionally so the table still spans the sheet. A column is never
  // narrower than its content -- that was the bug.
  const pad = T.padX * 2;
  const totalNeed = need.reduce((a, b) => a + b + pad, 0) + T.colGap * (cols - 1);
  const spare = Math.max(0, T.w - totalNeed);
  const widths = need.map((n) => n + pad + spare / cols);

  // If the content genuinely cannot fit the sheet, scale the type down rather
  // than let it run off. Scaling the whole table keeps the ratios intact.
  const sumW = widths.reduce((a, b) => a + b, 0);
  const squeeze = sumW > T.w ? T.w / sumW : 1;
  const finalW = widths.map((w) => w * squeeze);

  const xs = [];
  let cursor = T.x;
  for (let c = 0; c < cols; c++) { xs.push(cursor); cursor += finalW[c]; }

  // Row baselines.
  const rowTops = [T.y];
  for (let r = 0; r < T.rowH.length; r++) rowTops.push(rowTops[r] + T.rowH[r]);

  const labels = [], dividers = [];

  rows.forEach((row, r) => {
    const top = rowTops[r];
    row.forEach((cell, c) => {
      const usab = finalW[c] - pad;
      // A column is never narrower than its content, but the sheet is finite:
      // if the whole table had to be squeezed, shrink the value type to match
      // rather than let it run under the next divider.
      const vFit = monoWidth(cell.value, T.valueSize, T.valueLs) <= usab
        ? T.valueSize
        : Math.max(6, T.valueSize * (usab / monoWidth(cell.value, T.valueSize, T.valueLs)));
      labels.push(
        <text key={`l${r}${c}`} x={xs[c] + T.padX} y={top + T.padY}
              fontSize={T.labelSize} letterSpacing={T.labelLs}>{cell.label}</text>,
        <text key={`v${r}${c}`} x={xs[c] + T.padX} y={top + T.padY + T.valueDy}
              fill={cell.value.startsWith("●") ? "var(--amber)" : "#eef2f8"}
              fontSize={vFit} letterSpacing={T.valueLs}>{cell.value}</text>,
      );
    });
  });

  // Horizontal rules: one under EVERY data row, plus the rule that closes the
  // data table and opens the NOTES band. The old guard stopped at
  // rows.length - 1, which drew 820 and 870 but never 920 -- so NOTES had no
  // divider above it at all and read as part of the table's last row.
  rows.forEach((row, r) => {
    dividers.push(<line key={`hr${r}`} x1={T.x} y1={rowTops[r + 1]} x2={T.x + T.w} y2={rowTops[r + 1]} />);
  });

  // Column dividers sit between columns only (the block border draws the outer
  // edges) and stop at the NOTES rule. Running them the full height drew
  // vertical lines straight through the notes string.
  const tableBottom = rowTops[rows.length];
  for (let c = 1; c < cols; c++) {
    dividers.push(<line key={`vr${c}`} x1={xs[c]} y1={T.y} x2={xs[c]} y2={tableBottom} />);
  }

  // NOTES band: its own horizontal section, separated by the tableBottom rule.
  // Baselines are derived from the BOTTOM of the band upwards. The old code
  // stacked label+value down from the band top, which put the value baseline
  // exactly on the block's bottom edge -- ink ended at 962.6, 2.6u outside the
  // 960 border. A full-width band also means the note no longer has to fit a
  // single column's width.
  const notesTop = tableBottom;
  const notesBottom = T.y + T.h;
  const notesLabelBase = notesTop + T.padY;
  const notesValueBase = notesBottom - T.noteDrop;
  const notesUsab = T.w - T.padX * 2;
  const notesFit = monoWidth(notes, T.noteSize, T.noteLs) <= notesUsab
    ? T.noteSize
    : Math.max(5, T.noteSize * (notesUsab / monoWidth(notes, T.noteSize, T.noteLs)));

  return (
    <g>
      <g stroke="var(--blueprint-line)" strokeWidth="0.8" strokeOpacity="0.6" fill="none">
        <rect x={T.x} y={T.y} width={T.w} height={T.h}/>
        {dividers}
      </g>
      <g fontFamily="var(--mono)" fill="var(--blueprint-line)">
        {labels}
        <text x={T.x + T.padX} y={notesLabelBase} fontSize={T.labelSize} letterSpacing={T.labelLs}>NOTES</text>
        <text x={T.x + T.padX} y={notesValueBase} fill="#eef2f8"
              fontSize={notesFit} letterSpacing={T.noteLs}>{notes}</text>
      </g>

      {/* third-angle projection symbol, tucked into the NOTES band's left edge
          above the note text */}
      <g transform={`translate(${T.x + 140} ${notesTop + 13}) scale(0.55)`} stroke="var(--blueprint-line)" strokeWidth="0.8" strokeOpacity="0.7" fill="none">
        <circle cx="0" cy="0" r="6"/>
        <ellipse cx="14" cy="0" rx="3" ry="6"/>
      </g>
    </g>
  );
}

// ----- text metrics ------------------------------------------------------
// SVG text has no layout engine and reports no overflow, so widths are measured
// before render. See src/schematic-text.js for why a char count was not enough.
const {
  monoWidth, fitMono,
  BLOCK_LABEL, BLOCK_SUB, CALLOUT,
  BLOCK_LABEL_THUMB, BLOCK_SUB_THUMB, CALLOUT_THUMB,
} = window.SchematicText;

// Card frame ratio. The thumbnail box and the sheet window must share it, so
// `meet` fills the frame exactly instead of cropping (slice) or letterboxing
// (meet against a mismatched ratio). 1000x970 is the sheet's own viewBox; the
// card drops the title-block band, which no longer exists in compact mode, so
// 1000x760 is the actual drawing window there.
const THUMB_ASPECT = 1000 / 760;
const FULL_ASPECT = 1000 / 970;

// `compact` reaches the draw primitives through this context (see the top of
// the file). Default false keeps every existing call site rendering the full
// sheet exactly as before.

// ----- shared block primitive ----------------------------------------------

// Vertical layout constants. Cap height / descender are mono metrics in em.
const CAP = 0.72, DESC = 0.22, LINE_GAP = 3;

/** Height of a label(+sub) ink stack at a given candidate pair. */
function stackHeight(lab, sb) {
  return lab.size * CAP + (sb ? LINE_GAP + sb.size * (CAP + DESC) : 0);
}

/**
 * Largest candidate pair that fits BOTH the box width and the box height.
 *
 * Width alone is not enough once the thumbnail ladder goes up to 30u: a
 * 30u label inside a 28u-tall box passes the width test and then bleeds out
 * of the rect. Candidates are ordered largest-first, so the first pair that
 * satisfies both is the largest legible one.
 */
function fitBlockText(label, sub, usable, boxH, ladder, subLadder) {
  const floorH = boxH - 8; // 4u inset ring top and bottom
  for (let i = 0; i < ladder.length; i++) {
    const lab = ladder[i];
    if (monoWidth(label, lab.size, lab.ls) > usable) continue;
    if (!sub) {
      if (lab.size * CAP <= floorH) return { lab, sb: null };
      continue;
    }
    for (let j = 0; j < subLadder.length; j++) {
      const sb = subLadder[j];
      if (monoWidth(sub, sb.size, sb.ls) > usable) continue;
      if (stackHeight(lab, sb) <= floorH) return { lab, sb };
    }
  }
  // Nothing fits: fall back to the smallest steps so the caller still renders
  // text (and the fit tests have something to grade).
  return {
    lab: ladder[ladder.length - 1],
    sb: sub ? subLadder[subLadder.length - 1] : null,
  };
}

function Block({ x, y, w, h, label, sub, accent }) {
  // 16 user units of horizontal padding: the 4px inset ring on each side plus
  // breathing room, so text never touches the double border.
  const usable = w - 16;
  // ONE fit path. `compact` (from context) selects a scaled-up ladder, not a
  // different rule: the label must fit its box in both views, the only thing
  // that changes is the range of sizes worth trying at that render scale.
  const compact = React.useContext(DrawContext);
  const ladder = compact ? BLOCK_LABEL_THUMB : BLOCK_LABEL;
  const subLadder = compact ? BLOCK_SUB_THUMB : BLOCK_SUB;
  const { lab, sb } = fitBlockText(label, sub || null, usable, h, ladder, subLadder);

  const labCap = lab.size * CAP;
  const subCap = sb ? sb.size * CAP : 0;
  const subDesc = sb ? sb.size * DESC : 0;
  const stackH = stackHeight(lab, sb);

  // Vertical layout. The old offsets (label at h/2-4, sub at h/2+14) were tuned
  // for 80px boxes; on the 40px Artemis source blocks the sub-label descender
  // landed ON the inset ring at 36.2 against a 36 floor. Anchor the pair to the
  // box centre instead, using real cap height and descender so a short box
  // tightens the gap rather than overrunning.
  const labelBase = h / 2 - stackH / 2 + labCap;
  const subBase = labelBase + LINE_GAP + subCap;

  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="oklch(28% 0.06 245 / 0.65)" stroke="var(--blueprint-line)" strokeWidth="1.2"/>
      <rect x={x+4} y={y+4} width={w-8} height={h-8} fill="none" stroke="var(--blueprint-line)" strokeOpacity="0.25" strokeWidth="0.8"/>
      <text x={x + w/2} y={y + labelBase} textAnchor="middle" fontFamily="var(--mono)" fontSize={lab.size} fontWeight="600" fill={accent ? "var(--amber)" : "#eef2f8"} letterSpacing={lab.ls}>{label}</text>
      {sub && (
        <text x={x + w/2} y={y + subBase} textAnchor="middle" fontFamily="var(--mono)" fontSize={sb.size} fill="var(--blueprint-line)" letterSpacing={sb.ls}>{sub}</text>
      )}
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, id, dashed, label, labelAt = 0.5, labelDx = 0, labelDy = -6 }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2}
        stroke="var(--blueprint-line)" strokeWidth="1.2"
        strokeDasharray={dashed ? "4 4" : null}
        markerEnd={`url(#arrow-${id})`} />
      {label && (
        <text x={x1 + (x2-x1) * labelAt + labelDx} y={y1 + (y2-y1) * labelAt + labelDy}
              fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5" textAnchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

// Callout labels are anchored outward from the numbered bubble (start when it
// points right, end when it points left), so their extent depends on text
// WIDTH -- which was never checked. Measured: "audit gate, source-true, no
// invented numbers" ran to x=1255 on a 1000-wide canvas, and "hotword model ·
// ~kB" started at x=-85. Fit the size, then clamp the x so the run stays
// inside the sheet.
const SHEET_W = 1000;
const SHEET_PAD = 10;

function Callout({ x, y, lx, ly, tx, ty, num, text, id }) {
  const compact = React.useContext(DrawContext);
  const pointsRight = tx > lx;
  // Same budget-and-clamp rule in both views; the card only tries larger sizes,
  // because everything it draws is scaled down by ~0.46.
  const fit = fitMono(text, compact ? CALLOUT_THUMB : CALLOUT, compact ? 420 : 260);
  const runW = monoWidth(text, fit.size, fit.ls);
  const rawX = tx + (pointsRight ? 26 : -26);
  // Clamp so the whole run stays on the sheet. The anchor never flips -- a
  // callout whose leader points right must keep reading rightward -- so a run
  // that would cross the edge slides back instead.
  const textX = pointsRight
    ? Math.min(rawX, SHEET_W - SHEET_PAD - runW)
    : Math.max(rawX, SHEET_PAD + runW);
  return (
    <g>
      <line x1={x} y1={y} x2={lx} y2={ly} stroke="var(--blueprint-line)" strokeWidth="0.8" markerStart={`url(#dot-${id})`}/>
      <line x1={lx} y1={ly} x2={tx} y2={ty} stroke="var(--blueprint-line)" strokeWidth="0.8"/>
      <circle cx={tx + (pointsRight ? 12 : -12)} cy={ty} r="10" fill="oklch(20% 0.05 245)" stroke="var(--amber)" strokeWidth="1"/>
      <text x={tx + (pointsRight ? 12 : -12)} y={ty + 3.5} textAnchor="middle" fontFamily="var(--mono)" fontSize="10" fontWeight="600" fill="var(--amber)">{num}</text>
      <text x={textX} y={ty + 3.5} textAnchor={pointsRight ? "start" : "end"} fontFamily="var(--mono)" fontSize={fit.size} fill="#eef2f8" letterSpacing={fit.ls}>{text}</text>
    </g>
  );
}

// ---------- LUMINA --------------------------------------------------------
// Signal chain: silent articulation → dry EMG → on-device decode → resolved
// intent → action in unmodified software. Hardware is in fabrication, so the
// sheet shows the chain, not the bill of materials.
function drawLumina({ W, H, id }) {
  return (
    <g>
      {/* input: the words you form and never say */}
      <Block x={40} y={250} w={170} h={80} label="SILENT FORM" sub="WHISPER · MOUTH · THINK" accent/>

      {/* sensing + decode */}
      <Block x={260} y={250} w={150} h={80} label="DRY EMG" sub="8 CHANNELS"/>
      <Block x={460} y={250} w={170} h={80} label="ON-DEVICE DECODER" sub="NO CLOUD ROUND-TRIP"/>
      <Block x={680} y={250} w={130} h={80} label="TEXT" sub="ONLY TEXT LEAVES" accent/>

      <Arrow id={id} x1={210} y1={290} x2={260} y2={290}/>
      <Arrow id={id} x1={410} y1={290} x2={460} y2={290}/>
      <Arrow id={id} x1={630} y1={290} x2={680} y2={290}/>

      {/* actuation: intent performed in unmodified software */}
      <Block x={680} y={400} w={280} h={60} label="RESOLVED INTENT"/>
      <Block x={380} y={400} w={260} h={60} label="ANY APP, ANY MACHINE" sub="UNMODIFIED SOFTWARE" accent/>
      <Arrow id={id} x1={745} y1={330} x2={745} y2={400}/>
      <Arrow id={id} x1={680} y1={430} x2={640} y2={430}/>

      {/* privacy boundary around sensing + decode + actuation */}
      <g fill="none" stroke="var(--blueprint-line)" strokeOpacity="0.5" strokeWidth="1">
        <rect x="235" y="215" width="750" height="285" strokeDasharray="6 4"/>
      </g>
      <text x="250" y="205" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">PRIVACY BOUNDARY · NOTHING BUT TEXT CROSSES IT</text>

      {/* form factor */}
      <text x="40" y="510" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">FORM, EAR HOOK · THE PAD RESTS OVER THE MUSCLES OF SPEECH · NO IMPLANT, NO GEL, NO SOUND</text>
      <line x1="40" y1="522" x2="960" y2="522" stroke="var(--blueprint-line)" strokeOpacity="0.3"/>

      {/* status strip */}
      <rect x="40" y="540" width="920" height="30" fill="url(#hatch-lumina)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="55" y="560" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">PLATE A · LUM-001 · HARDWARE IN FABRICATION, SPECIFICATIONS ARE ENGINEERING TARGETS, NOT MEASURED VALUES</text>
    </g>
  );
}

// ---------- LEVIATHAN ------------------------------------------------------
// Wound down after pilots found no product-market fit: the internals stay
// withheld, so the plate remains a sealed sheet.
function drawLeviathan({ W, H, id }) {
  return (
    <g>
      {/* sealed envelope: hatched fill + a single "REDACTED" stamp */}
      <rect x="40" y="60" width="920" height="480" fill="url(#hatch-leviathan)" stroke="var(--blueprint-line)" strokeWidth="1.2" strokeDasharray="6 4"/>
      <rect x="60" y="80" width="880" height="440" fill="oklch(14% 0.025 245 / 0.55)" stroke="var(--blueprint-line)" strokeOpacity="0.4"/>

      {/* envelope corner ticks */}
      <g stroke="var(--blueprint-line)" strokeWidth="1.2" fill="none">
        <path d="M 90 110 L 60 110 L 60 80"/>
        <path d="M 910 110 L 940 110 L 940 80"/>
        <path d="M 90 490 L 60 490 L 60 520"/>
        <path d="M 910 490 L 940 490 L 940 520"/>
      </g>

      {/* "redacted" stamp: angled, framed. The rotation pushes the corners of
          this box past the sheet edge, so the run is measure-fitted to the
          frame and the frame narrowed to stay inside the safe area. */}
      <g transform="translate(500 290) rotate(-6)">
        <rect x="-220" y="-46" width="440" height="92" fill="none" stroke="var(--amber)" strokeWidth="2.5" strokeOpacity="0.85"/>
        <rect x="-214" y="-40" width="428" height="80" fill="none" stroke="var(--amber)" strokeWidth="0.8" strokeOpacity="0.5"/>
        <text x="0" y="6" textAnchor="middle" fontFamily="var(--mono)" fontSize="34" fontWeight="600" fill="var(--amber)" letterSpacing="8">SUNSET</text>
        <text x="0" y="30" textAnchor="middle" fontFamily="var(--mono)" fontSize="8.5" fill="var(--amber)" letterSpacing="2.4">LVT-001 · NO PRODUCT-MARKET FIT</text>
      </g>

      {/* technical strip at bottom */}
      <rect x="60" y="540" width="880" height="30" fill="url(#hatch-leviathan)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="75" y="560" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">PLATE B · SHEET WITHHELD · WOUND DOWN AFTER PILOTS FOUND NO PRODUCT-MARKET FIT</text>
    </g>
  );
}

// ---------- JANUS ----------------------------------------------------------
function drawJanus({ W, H, id }) {
  return (
    <g>
      <rect x="30" y="70" width="240" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="48" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">FAILURE TEXT</text>
      <Block x={52} y={120} w={196} h={56} label="TOOL CALL FAILED" sub="Bash · exit != 0" />
      <Block x={52} y={210} w={196} h={56} label="GLIMMER 30B" sub="QLoRA · 1 fwd pass" accent />
      <Block x={52} y={300} w={196} h={56} label="A / B / C / D" sub="single-token slots" />
      <Block x={52} y={390} w={196} h={56} label="SOFTMAX" sub="p(class) · no decode" accent />
      <rect x="480" y="70" width="470" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="498" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">TYPED VERDICTS, thresholded in code</text>
      <Block x={505} y={120} w={200} h={64} label="DEBUG" sub="the code is broken" />
      <Block x={505} y={220} w={200} h={64} label="FIX_INPUT" sub="path/handle absent" />
      <Block x={505} y={320} w={200} h={64} label="FIX_CALL" sub="arguments wrong" accent />
      <Block x={505} y={420} w={200} h={64} label="EXIT 0 / 2 / 3" sub="allow · ask · block" accent />
      <Arrow id={id} x1={248} y1={238} x2={505} y2={238} label="1 pass" />
      <Arrow id={id} x1={248} y1={418} x2={505} y2={452} />
      <Arrow id={id} x1={605} y1={184} x2={605} y2={220} />
      <Arrow id={id} x1={605} y1={284} x2={605} y2={320} />
      <Arrow id={id} x1={605} y1={384} x2={605} y2={420} dashed label=" calib" />
      <rect x="30" y="510" width="920" height="40" fill="url(#hatch-janus)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="48" y="532" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">JANUS, 30B SYSTEM-1 GUARD, MS ON GPU VS ~800 FRONTIER TOKENS</text>
    </g>
  );
}

// ---------- JARVIS ---------------------------------------------------------
function drawJarvis({ W, H, id }) {
  return (
    <g>
      {/* main voice loop */}
      <Block x={60}  y={250} w={120} h={70} label="WAKE" sub="PORCUPINE" accent/>
      <Block x={210} y={250} w={120} h={70} label="VAD" sub="SILERO" />
      <Block x={360} y={250} w={120} h={70} label="STT" sub="WHISPER.CPP" />
      <Block x={510} y={250} w={150} h={70} label="LLM" sub="llama3.1:8b" />
      <Block x={690} y={250} w={120} h={70} label="TTS" sub="PIPER" />
      <Block x={840} y={250} w={120} h={70} label="SPKR" sub="OUT" accent/>

      <Arrow id={id} x1={180} y1={285} x2={210} y2={285}/>
      <Arrow id={id} x1={330} y1={285} x2={360} y2={285}/>
      <Arrow id={id} x1={480} y1={285} x2={510} y2={285}/>
      <Arrow id={id} x1={660} y1={285} x2={690} y2={285}/>
      <Arrow id={id} x1={810} y1={285} x2={840} y2={285}/>

      {/* loop arrow back */}
      <path d="M 900 320 Q 900 410 500 410 Q 100 410 100 320" stroke="var(--blueprint-line)" strokeWidth="1" strokeDasharray="4 4" fill="none" markerEnd={`url(#arrow-${id})`}/>
      <text x="500" y="430" textAnchor="middle" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">LOOP, all on-device · zero cloud round-trip</text>

      {/* side outputs */}
      <Block x={510} y={120} w={170} h={50} label='"research <topic>"'/>
      <Block x={700} y={120} w={140} h={50} label="PDF.brief" accent/>
      <Arrow id={id} x1={595} y1={170} x2={595} y2={250}/>
      <Arrow id={id} x1={680} y1={145} x2={700} y2={145}/>

      <Block x={40}  y={120} w={150} h={50} label='"suit up"'/>
      <Block x={210} y={75}  w={210} h={28} label="MUSIC"/>
      <Block x={210} y={113} w={210} h={28} label="luminawearables.com"/>
      <Block x={210} y={151} w={210} h={28} label="tmux attach"/>
      <Arrow id={id} x1={190} y1={145} x2={210} y2={89}/>
      <Arrow id={id} x1={190} y1={145} x2={210} y2={127}/>
      <Arrow id={id} x1={190} y1={145} x2={210} y2={165}/>
      <Arrow id={id} x1={115} y1={170} x2={115} y2={250}/>

      {/* daemon banner */}
      <rect x="60" y="490" width="880" height="50" fill="url(#hatch-jarvis)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="80" y="510" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">DAEMON</text>
      <text x="80" y="528" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">$ jarvis start   $ jarvis stop   $ jarvis status</text>

      <Callout id={id} x={780} y={250} lx={780} ly={210} tx={830} ty={40} num="1" text="200ms wake → speak" />
      <Callout id={id} x={120} y={250} lx={120} ly={220} tx={70}  ty={40} num="2" text="hotword model · ~kB" />
    </g>
  );
}

// ---------- INQUIRE --------------------------------------------------------
function drawInquire({ W, H, id }) {
  return (
    <g>
      {/* two zones */}
      <rect x="40"  y="60" width="380" height="430" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="60" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">ZONE / portal, TENANT</text>

      <rect x="580" y="60" width="380" height="430" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="600" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">ZONE / admin, LANDLORD</text>

      {/* tenant flow */}
      <Block x={70}  y={120} w={140} h={60} label="INTAKE" sub="form"/>
      <Block x={250} y={120} w={140} h={60} label="SELF-RATE" sub="urgency"/>
      <Block x={70}  y={210} w={320} h={60} label="MESSAGES" sub="threads · attachments"/>
      <Block x={70}  y={310} w={150} h={60} label="STATUS"/>
      <Block x={240} y={310} w={150} h={60} label="AUDIT" sub="log"/>
      <Arrow id={id} x1={210} y1={150} x2={250} y2={150}/>
      <Arrow id={id} x1={230} y1={180} x2={230} y2={210}/>
      <Arrow id={id} x1={150} y1={270} x2={150} y2={310}/>
      <Arrow id={id} x1={310} y1={270} x2={310} y2={310}/>

      {/* center: AI triage */}
      <Block x={430} y={220} w={120} h={100} label="AI" sub="TRIAGE" accent/>
      <text x="490" y="335" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="1">urgency · reason</text>

      <Arrow id={id} x1={395} y1={270} x2={430} y2={270}/>
      <Arrow id={id} x1={550} y1={270} x2={580} y2={270}/>

      {/* admin */}
      <Block x={610} y={120} w={140} h={60} label="CONSOLE"/>
      <Block x={790} y={120} w={140} h={60} label="OVERRIDE"/>
      <Block x={610} y={210} w={320} h={60} label="13 TABLES" sub="Drizzle / Neon" accent/>
      <Block x={610} y={310} w={150} h={60} label="INVITES"/>
      <Block x={780} y={310} w={150} h={60} label="ACCOUNT"/>
      <Arrow id={id} x1={750} y1={150} x2={790} y2={150}/>
      <Arrow id={id} x1={770} y1={180} x2={770} y2={210}/>
      <Arrow id={id} x1={690} y1={270} x2={690} y2={310}/>
      <Arrow id={id} x1={855} y1={270} x2={855} y2={310}/>

      {/* foundation */}
      <rect x="40" y="525" width="920" height="50" fill="url(#hatch-inquire)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="60" y="546" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">STACK</text>
      <text x="60" y="563" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">Next.js 16 · React 19 · Drizzle ORM · Neon Postgres · NextAuth 5 (beta) · Argon2 · Vercel</text>

      <Callout id={id} x={490} y={220} lx={490} ly={130} tx={500} ty={40} num="1" text="model: urgency + reasoning + admin override" />
    </g>
  );
}

// ---------- ARTEMIS -------------------------------------------------------
function drawArtemis({ W, H, id }) {
  return (
    <g>
      <text x="60" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">INPUTS, JOB SOURCES</text>
      <Block x={45} y={100} w={150} h={40} label="LINKEDIN" sub="easy-apply" />
      <Block x={45} y={152} w={150} h={40} label="HANDSHAKE" sub="auto-apply" />
      <Block x={45} y={204} w={150} h={40} label="INDEED" sub="external" />
      <Block x={45} y={256} w={150} h={40} label="WORKDAY" sub="form engine" />
      <Block x={45} y={308} w={150} h={40} label="CAREERS" sub="direct ATS" />
      <Arrow id={id} x1={195} y1={120} x2={250} y2={160} />
      <Arrow id={id} x1={195} y1={172} x2={250} y2={185} />
      <Arrow id={id} x1={195} y1={224} x2={250} y2={210} />
      <Arrow id={id} x1={195} y1={276} x2={250} y2={230} />
      <Arrow id={id} x1={195} y1={328} x2={250} y2={245} />
      <Block x={250} y={130} w={190} h={120} label="1M JOB" sub="active universe" accent />
      <Arrow id={id} x1={440} y1={190} x2={490} y2={190} />
      <Block x={490} y={130} w={180} h={120} label="DISCOVERY" sub="sweep · dedup · rank" accent />
      <Arrow id={id} x1={580} y1={250} x2={580} y2={300} />
      <Block x={490} y={300} w={180} h={100} label="TAILORING" sub="ATS detect · resume · score ≥ 80" accent />
      <Arrow id={id} x1={580} y1={400} x2={580} y2={450} />
      <Block x={490} y={450} w={180} h={90} label="SUBMISSION" sub="LLM fill · cover · ledger" accent />
      <Block x={760} y={140} w={170} h={70} label="UNIVERSE" sub="scored ≥ 80" />
      <Block x={760} y={300} w={170} h={70} label="COVER" sub="JD-matched draft" />
      <Block x={760} y={450} w={170} h={70} label="APPLIED" sub="✓ ledgered" />
      <Arrow id={id} x1={670} y1={175} x2={760} y2={175} />
      <Arrow id={id} x1={670} y1={350} x2={760} y2={335} />
      <Arrow id={id} x1={670} y1={495} x2={760} y2={485} />
      <Callout id={id} x={580} y={350} lx={860} ly={420} tx={930} ty={500} num="1" text="audit gate, source-true, no invented numbers" />
      <rect x="40" y="560" width="920" height="30" fill="url(#hatch-artemis)" stroke="var(--blueprint-line)" strokeOpacity="0.5" />
      <text x="60" y="579" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">MODEL-AGNOSTIC · 65+ MODULES · 500+ FNS · NIGHTLY · QUIET-HOURS DRIP</text>
    </g>
  );
}

// ---------- AEGIS ---------------------------------------------------------
function drawAegis({ W, H, id }) {
  return (
    <g>
      <rect x="40" y="60" width="920" height="470" fill="oklch(22% 0.05 245 / 0.25)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="60" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">HOST, UNTOUCHED</text>
      <rect x="80" y="120" width="380" height="150" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="4 4"/>
      <text x="100" y="144" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">WEB TASKS</text>
      <Block x={100} y={160} w={150} h={60} label="DOCKER" sub="cap-dropped · ephemeral" />
      <Block x={270} y={160} w={170} h={60} label="EGRESS" sub="default-deny · allow-list" />
      <rect x="540" y="120" width="380" height="150" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="4 4"/>
      <text x="560" y="144" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">NATIVE MACOS</text>
      <Block x={560} y={160} w={340} h={60} label="TART VM" sub="isolated · clone · ssh" />
      <Block x={350} y={380} w={300} h={80} label="sandbox" sub="one CLI · recipes · agent runner" accent />
      <Arrow id={id} x1={440} y1={380} x2={280} y2={270} />
      <Arrow id={id} x1={560} y1={380} x2={720} y2={270} />
      <text x="270" y="300" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="1">off-screen by construction</text>
      <text x="730" y="300" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="1">isolated from host</text>
      <rect x="40" y="545" width="920" height="36" fill="url(#hatch-aegis)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="60" y="567" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">OPEN SOURCE · MIT · github.com/ArihantDeva/Aegis</text>
    </g>
  );
}

// ---------- CONTENT ENGINES -----------------------------------------------
function drawContent({ W, H, id }) {
  return (
    <g>
      <Block x={400} y={230} w={200} h={130} label="ENGINE CORE" sub="ledger · scheduler · dedup" accent />
      <Block x={50} y={90}  w={170} h={54} label="X-ENGINE" sub="twitter" />
      <Block x={50} y={200} w={170} h={54} label="LINKEDIN" sub="posts + scrape" />
      <Block x={50} y={310} w={170} h={54} label="SUBSTACK" sub="mirror" />
      <Block x={50} y={420} w={170} h={54} label="BLUESKY" sub="AT protocol" />
      <Arrow id={id} x1={220} y1={117} x2={400} y2={250} />
      <Arrow id={id} x1={220} y1={227} x2={400} y2={265} />
      <Arrow id={id} x1={220} y1={337} x2={400} y2={280} />
      <Arrow id={id} x1={220} y1={447} x2={400} y2={295} />
      <Block x={770} y={90}  w={180} h={54} label="THREADS" sub="engine" />
      <Block x={770} y={200} w={180} h={54} label="MEDIUM" sub="full republish" />
      <Block x={770} y={310} w={180} h={54} label="DEV.TO" sub="canonical backlink" />
      <Block x={770} y={420} w={180} h={54} label="AMPLIFY" sub="hook + link" />
      <Arrow id={id} x1={600} y1={250} x2={770} y2={117} />
      <Arrow id={id} x1={600} y1={265} x2={770} y2={227} />
      <Arrow id={id} x1={600} y1={280} x2={770} y2={337} />
      <Arrow id={id} x1={600} y1={295} x2={770} y2={447} />
      <rect x="40" y="530" width="920" height="36" fill="url(#hatch-content)" stroke="var(--blueprint-line)" strokeOpacity="0.5" />
      <text x="60" y="552" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">7 PLATFORMS · DEDUP LEDGERS · EVERY PUBLISH DRY-RUN-ABLE</text>
    </g>
  );
}

// ---------- NEXUS PATHFINDER ----------------------------------------------
function drawPathfinder({ W, H, id }) {
  return (
    <g>
      <Block x={40} y={225} w={140} h={70} label="QUERY" sub="crisis Q" accent />
      <Block x={230} y={130} w={200} h={90} label="LOCAL CORPUS" sub="retrieve · rank" accent />
      <Block x={230} y={370} w={200} h={70} label="LOCAL ANSWER" sub="grounded · cited" />
      <Block x={500} y={210} w={140} h={110} label="GATE" sub="retrieval OK?" />
      <Block x={700} y={130} w={210} h={80} label="LLM SYNTHESIS" sub="Fireworks · optional" />
      <Block x={700} y={350} w={210} h={70} label="SYNTH ANSWER" sub="synthesized" />
      <Arrow id={id} x1={180} y1={260} x2={230} y2={175} />
      <Arrow id={id} x1={430} y1={175} x2={500} y2={235} />
      <Arrow id={id} x1={570} y1={320} x2={330} y2={405} label="hit" labelDy={-10} />
      <Arrow id={id} x1={640} y1={265} x2={700} y2={170} label="miss →" labelDy={-10} />
      <Arrow id={id} x1={805} y1={210} x2={805} y2={350} />
      <Block x={230} y={480} w={200} h={50} label="FASTAPI · PYDANTIC" />
      <Block x={500} y={480} w={200} h={50} label="NEXT.JS 14 · TAILWIND" />
      <Arrow id={id} x1={330} y1={440} x2={330} y2={480} />
      <Arrow id={id} x1={805} y1={420} x2={600} y2={480} />
      <rect x="40" y="560" width="920" height="30" fill="url(#hatch-pathfinder)" stroke="var(--blueprint-line)" strokeOpacity="0.5" />
      <text x="60" y="579" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="1.5">LOCAL-FIRST, CORPUS WINS · LLM ONLY WHEN RETRIEVAL FALLS SHORT</text>
    </g>
  );
}

// ---------- HEIMDALL ------------------------------------------------------
function drawHeimdall({ W, H, id }) {
  return (
    <g>
      <rect x="30" y="70" width="220" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="48" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">AGENT SESSION</text>
      <Block x={52} y={120} w={176} h={56} label="EDIT LOG" sub="write · insert · sync" />
      <Block x={52} y={210} w={176} h={56} label="kb_search" sub="ranked + verified" accent />
      <Block x={52} y={300} w={176} h={56} label="kb_insert" sub="record reusable work" />
      <Block x={52} y={390} w={176} h={56} label="VERDICTS" sub="STRONG · WEAK · STALE · REBUILT" accent />
      <rect x="480" y="70" width="490" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="498" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">MEMORY LAYER, local · zero-token</text>
      <Block x={505} y={120} w={200} h={64} label="RECONCILER" sub="single-writer · level-triggered" />
      <Block x={505} y={220} w={200} h={64} label="GRAPH" sub="Graft · code graph" />
      <Block x={505} y={320} w={200} h={64} label="EMBEDDINGS" sub="bge-m3 · cpu-only" />
      <Block x={505} y={420} w={200} h={64} label="INDEX" sub="sqlite · ann · per-repo" accent />
      <rect x="740" y="120" width="210" height="320" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="758" y="144" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">REPOS</text>
      <Block x={762} y={170} w={166} h={52} label="REPO A" sub="~/work/quant-bot" />
      <Block x={762} y={250} w={166} h={52} label="REPO B" sub="~/work/reports" />
      <Block x={762} y={330} w={166} h={52} label="REPO C" sub="~/work/api" />
      <Arrow id={id} x1={228} y1={148} x2={505} y2={148} label="hint" labelAt={0.3} />
      <Arrow id={id} x1={605} y1={184} x2={605} y2={220} />
      <Arrow id={id} x1={605} y1={284} x2={605} y2={320} />
      <Arrow id={id} x1={605} y1={384} x2={605} y2={420} />
      <Arrow id={id} x1={228} y1={238} x2={505} y2={238} />
      <Arrow id={id} x1={228} y1={418} x2={228} y2={390} />
      <Arrow id={id} x1={705} y1={450} x2={740} y2={280} dashed label="rebuild" />
      <path d="M 228 390 L 30 390 L 30 238 L 52 238" stroke="var(--blueprint-line)" strokeWidth="1" strokeDasharray="4 4" fill="none" markerEnd={`url(#arrow-${id})`}/>
      <text x="150" y="382" textAnchor="middle" fontFamily="var(--mono)" fontSize="9" fill="var(--blueprint-line)" letterSpacing="1">hits feed back, corpus learns</text>
      <rect x="30" y="510" width="920" height="40" fill="url(#hatch-heimdall)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="48" y="532" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">HEIMDALL, CROSS-REPO MEMORY, ZERO TOKENS</text>
    </g>
  );
}

// ---------- HUNT ----------------------------------------------------------
function drawHunt({ W, H, id }) {
  return (
    <g>
      <text x="60" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">UNIVERSE, 36,550 DISCOVERED CAREER BOARDS</text>
      <Block x={45} y={110} w={160} h={52} label="WORKDAY" sub="careers portal" />
      <Block x={45} y={185} w={160} h={52} label="GREENHOUSE" sub="ATS" />
      <Block x={45} y={260} w={160} h={52} label="LEVER" sub="ATS" />
      <Block x={45} y={335} w={160} h={52} label="ASHBY" sub="ATS" />
      <Block x={45} y={410} w={160} h={52} label="iCIMS" sub="ATS" />
      <Arrow id={id} x1={205} y1={136} x2={270} y2={170} />
      <Arrow id={id} x1={205} y1={211} x2={270} y2={195} />
      <Arrow id={id} x1={205} y1={286} x2={270} y2={220} />
      <Arrow id={id} x1={205} y1={361} x2={270} y2={245} />
      <Arrow id={id} x1={205} y1={436} x2={270} y2={265} />
      <Block x={270} y={140} w={200} h={120} label="DISCOVERY" sub="probe · probe ATS endpoints" accent />
      <Arrow id={id} x1={470} y1={200} x2={520} y2={200} />
      <Block x={520} y={140} w={200} h={120} label="SEED DB" sub="SQLite · 6MB" accent />
      <Arrow id={id} x1={620} y1={260} x2={620} y2={310} />
      <Block x={520} y={310} w={200} h={100} label="DASHBOARD" sub="search · facets · bookmarks" />
      <Block x={760} y={150} w={170} h={70} label="API" sub="search + facets" />
      <Block x={760} y={310} w={170} h={70} label="SETTINGS" sub="persist" />
      <Arrow id={id} x1={720} y1={185} x2={760} y2={185} />
      <Arrow id={id} x1={720} y1={360} x2={760} y2={345} />
      <Callout id={id} x={520} y={310} lx={760} ly={420} tx={860} ty={520} num="1" text="self-hosted · open source · MIT" />
      <rect x="30" y="520" width="940" height="40" fill="url(#hatch-hunt)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="48" y="542" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">HUNT, 36,550 BOARDS · OPEN SOURCE · github.com/ArihantDeva/hunt</text>
    </g>
  );
}

// ---------- KNOWLEDGE BASE ------------------------------------------------
// Cross-project semantic memory: many repos write edit logs, one daemon
// reconciles them, and a ranked/verified index answers kb_search. The point of
// the drawing is the ONE-WAY write path and the verdict gate on the way out.
function drawKnowledgeBase({ W, H, id }) {
  return (
    <g>
      <text x="50" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">SOURCES, EVERY PROJECT ON THE MACHINE</text>
      <Block x={45} y={110} w={170} h={50} label="REPO A" sub="~/work/quant-bot" />
      <Block x={45} y={180} w={170} h={50} label="REPO B" sub="~/work/reports" />
      <Block x={45} y={250} w={170} h={50} label="REPO C" sub="~/work/api" />
      <Arrow id={id} x1={215} y1={135} x2={280} y2={165} />
      <Arrow id={id} x1={215} y1={205} x2={280} y2={205} />
      <Arrow id={id} x1={215} y1={275} x2={280} y2={245} />

      <Block x={280} y={140} w={200} h={130} label="EDIT LOG" sub="write · insert · sync" accent />
      <Arrow id={id} x1={480} y1={205} x2={530} y2={205} />
      <Block x={530} y={140} w={200} h={130} label="RECONCILER" sub="single-writer · level-triggered" accent />
      <Arrow id={id} x1={730} y1={205} x2={780} y2={205} />
      <Block x={780} y={140} w={170} h={130} label="GRAPH + INDEX" sub="nodes · edges · sqlite ANN" accent />

      {/* the corpus, one level down */}
      <Arrow id={id} x1={865} y1={270} x2={865} y2={330} />
      <Block x={700} y={330} w={250} h={80} label="CORPUS" sub="per-repo graph · embeddings" />
      <Block x={400} y={330} w={250} h={80} label="VERDICTS" sub="STRONG · WEAK · STALE · REBUILT" accent />
      <Arrow id={id} x1={700} y1={370} x2={650} y2={370} />

      {/* read path back into an agent session, gated by the verdict */}
      <Arrow id={id} x1={400} y1={370} x2={340} y2={450} />
      <Block x={45} y={450} w={295} h={70} label="kb_search" sub="ranked + verified hits" accent />
      <Arrow id={id} x1={192} y1={450} x2={192} y2={400} />
      <Block x={45} y={330} w={295} h={60} label="AGENT SESSION" sub="reuses instead of redoing" />
      <Block x={400} y={450} w={550} h={70} label="kb_insert" sub="record reusable work, so the next session starts further ahead" />
      <Callout id={id} x={530} y={205} lx={530} ly={120} tx={560} ty={40} num="1" text="memory layer, local · zero tokens" />

      <rect x="40" y="545" width="920" height="40" fill="url(#hatch-knowledgebase)" stroke="var(--blueprint-line)" strokeOpacity="0.5" />
      <text x="58" y="567" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">KNOWLEDGE BASE, 12,219 NODES · 321,358 EDGES · ~84% RETRIEVAL HIT RATE</text>
    </g>
  );
}

// ---------- EASYAPPLY -----------------------------------------------------
// Personal job-application automation: one persistent browser context per ATS,
// an LLM filling free-text fields, and a ledger so nothing is applied twice.
function drawEasyApply({ W, H, id }) {
  return (
    <g>
      <text x="50" y="84" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">APPLICATION SURFACES</text>
      <Block x={45} y={110} w={170} h={52} label="LINKEDIN" sub="easy apply" />
      <Block x={45} y={185} w={170} h={52} label="HANDSHAKE" sub="external" />
      <Block x={45} y={260} w={170} h={52} label="INDEED" sub="form engine" />
      <Block x={45} y={335} w={170} h={52} label="WORKDAY" sub="multi-step" />

      <Arrow id={id} x1={215} y1={136} x2={280} y2={170} />
      <Arrow id={id} x1={215} y1={211} x2={280} y2={195} />
      <Arrow id={id} x1={215} y1={286} x2={280} y2={220} />
      <Arrow id={id} x1={215} y1={361} x2={280} y2={245} />

      <Block x={280} y={140} w={210} h={120} label="BROWSER" sub="persistent context / site" accent />
      <Arrow id={id} x1={490} y1={200} x2={540} y2={200} />
      <Block x={540} y={140} w={210} h={120} label="FORM FILL" sub="LLM · free text" accent />
      <Arrow id={id} x1={645} y1={260} x2={645} y2={310} />
      <Block x={540} y={310} w={210} h={90} label="RESUME + JD" sub="prompt pair" />
      <Arrow id={id} x1={750} y1={355} x2={790} y2={355} />
      <Block x={750} y={140} w={200} h={90} label="COVER LETTER" sub="drafted, not invented" />
      <Arrow id={id} x1={750} y1={140} x2={645} y2={200} label="attach" />

      <Block x={400} y={450} w={550} h={70} label="LEDGER" sub="every submission recorded, so nothing is applied twice" accent />
      <Arrow id={id} x1={645} y1={400} x2={645} y2={450} />

      <Callout id={id} x={490} y={200} lx={490} ly={110} tx={520} ty={40} num="1" text="one profile per site · not a product" />
      <rect x="40" y="545" width="920" height="40" fill="url(#hatch-easyapply)" stroke="var(--blueprint-line)" strokeOpacity="0.5" />
      <text x="58" y="567" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">EASYAPPLY, PERSONAL TOOL · MODEL-AGNOSTIC LLM · PLAYWRIGHT</text>
    </g>
  );
}

// ---------- TRUESNIPER ----------------------------------------------------
function drawTruesniper({ W, H, id }) {
  return (
    <g>
      <rect x="30" y="70" width="280" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="48" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">SEAT WATCH, direct HTTP</text>
      <Block x={52} y={120} w={236} h={56} label="SOC POLL" sub="300ms + jitter" accent />
      <Block x={52} y={210} w={236} h={56} label="SEAT OPEN?" sub="level-triggered re-fire" />
      <Block x={52} y={300} w={236} h={56} label="CONFLICT GATE" sub="groups · credit cap" />
      <Block x={52} y={390} w={236} h={56} label="CLAIM" sub="locks seat index" accent />
      <rect x="340" y="70" width="300" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="358" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">ENROLL, real addCourses</text>
      <Block x={362} y={120} w={256} h={64} label="ADD POST" sub="slot0 = target index" accent />
      <Block x={362} y={220} w={256} h={64} label="TXN VERIFY" sub="Transaction Summary" />
      <Block x={362} y={320} w={256} h={64} label="SCHEDULE CHECK" sub="index on schedule" />
      <Block x={362} y={420} w={256} h={64} label="DROP LADDER" sub="verified swap drops" />
      <rect x="670" y="70" width="300" height="420" fill="oklch(22% 0.05 245 / 0.3)" stroke="var(--blueprint-line)" strokeDasharray="6 4"/>
      <text x="688" y="94" fontFamily="var(--mono)" fontSize="10" fill="var(--blueprint-line)" letterSpacing="2">SESSION + ALERTS</text>
      <Block x={692} y={120} w={256} h={56} label="CAS + DUO" sub="persistent Chrome · CDP" />
      <Block x={692} y={210} w={256} h={56} label="NOTIFY FAN-OUT" sub="never blocks snipe" accent />
      <Block x={692} y={300} w={256} h={56} label="4 CHANNELS" sub="terminal · desktop · discord · email" />
      <Block x={692} y={390} w={256} h={56} label="DRY-RUN DEFAULT" sub="--armed enrolls" />
      <Arrow id={id} x1={170} y1={176} x2={170} y2={210} />
      <Arrow id={id} x1={170} y1={266} x2={170} y2={300} />
      <Arrow id={id} x1={170} y1={356} x2={170} y2={390} />
      <Arrow id={id} x1={490} y1={184} x2={490} y2={220} />
      <Arrow id={id} x1={490} y1={284} x2={490} y2={320} />
      <Arrow id={id} x1={490} y1={384} x2={490} y2={420} />
      <Arrow id={id} x1={820} y1={176} x2={820} y2={210} />
      <Arrow id={id} x1={820} y1={266} x2={820} y2={300} />
      <Arrow id={id} x1={820} y1={356} x2={820} y2={390} />
      <Arrow id={id} x1={288} y1={250} x2={362} y2={250} label="seat opens" />
      <Arrow id={id} x1={618} y1={250} x2={692} y2={250} label="outcome" />
      <rect x="30" y="520" width="940" height="40" fill="url(#hatch-truesniper)" stroke="var(--blueprint-line)" strokeOpacity="0.5"/>
      <text x="48" y="542" fontFamily="var(--mono)" fontSize="11" fill="#eef2f8" letterSpacing="2">TRUESNIPER, TAKES THE SEAT · OPEN SOURCE · github.com/ArihantDeva/TrueSniper</text>
    </g>
  );
}

// ---------- STYLES --------------------------------------------------------

const pStyles = {
  root: {
    position: "absolute", inset: 0,
    color: "var(--fg)",
    overflowY: "auto",
    overflowX: "hidden",
    paddingBottom: 120,
    background:
      "linear-gradient(oklch(70% 0.05 220 / 0.05) 1px, transparent 1px)," +
      "linear-gradient(90deg, oklch(70% 0.05 220 / 0.05) 1px, transparent 1px)," +
      "radial-gradient(ellipse at 20% 0%, oklch(24% 0.06 245 / 0.65) 0%, transparent 50%)," +
      "radial-gradient(ellipse at 100% 90%, oklch(22% 0.04 245 / 0.45) 0%, transparent 55%)," +
      "linear-gradient(180deg, oklch(15% 0.025 245) 0%, oklch(12% 0.015 250) 100%)",
    backgroundSize: "40px 40px, 40px 40px, auto, auto, auto",
  },
  header: {
    position: "relative",
    zIndex: 2,
    padding: "clamp(28px, 4vw, 48px) clamp(18px, 4vw, 56px) 24px",
    display: "grid",
    // The title block is a fixed 420px. With `1fr auto` it held its width while
    // the headline column starved, so between ~820px and ~1100px the lede was
    // crushed into a narrow ribbon. A minmax floor lets the block wrap under
    // the headline before that happens.
    gridTemplateColumns: "minmax(280px, 1fr) auto",
    gap: "clamp(16px, 3vw, 40px)",
    alignItems: "end",
  },
  h1: {
    fontFamily: "var(--serif)",
    fontSize: "clamp(36px, 4.0vw, 50px)",
    fontStyle: "italic",
    fontWeight: 400,
    margin: "16px 0 12px",
    letterSpacing: "-0.01em",
    lineHeight: 1.05,
    color: "var(--fg)",
  },
  lede: {
    margin: 0,
    fontFamily: "var(--serif)",
    fontSize: "clamp(15px, 1.1vw, 17px)",
    lineHeight: 1.5,
    color: "var(--fg-2)",
    maxWidth: "62ch",
  },
  // The block is measured, not pinned. It used to be min(420px, 100%), which
  // collapsed the grid track to 360px at a 1440px viewport and squeezed six
  // cells into it. A max bound still keeps it from dominating the header on an
  // ultra-wide display, but it is wider than anything the six cells need, so
  // the table renders at its content width in practice.
  titleBlock: { width: "100%", maxWidth: "min(560px, 100%)" },
  platesGrid: {
    position: "relative",
    zIndex: 2,
    padding: "16px clamp(18px, 4vw, 56px) calc(var(--terminal-h) + 24px)",
    display: "grid",
    // Intrinsic wrap instead of a hard 2-up: below ~340px per column the card
    // footer (name + 58-char descriptor + OPEN DETAIL) had nowhere to go and
    // the descriptor was clamped mid-word. `auto-fit` + a track floor drops to
    // one column when two stop fitting, at whatever viewport that actually is.
    gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))",
    gap: 24,
  },
};

const tbStyles = {
  box: {
    border: "1px solid var(--blueprint-line)",
    background: "oklch(14% 0.02 245 / 0.7)",
    backdropFilter: "blur(4px)",
    fontFamily: "var(--mono)",
  },
  row: {
    display: "flex",
    borderBottom: "1px solid var(--blueprint-line)",
    alignItems: "stretch",
    // Cells size to their own content and share whatever width is left over.
    // With `flex: 1` on every cell the columns were all equal regardless of
    // what they held, so "DRAWN BY" (63.4px of label) got the same 61px as
    // "REV" (24px) and wrapped, while REV sat half empty.
    flexWrap: "wrap",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 6,
    padding: "10px 14px",
    // Floor at the content width, then grow into the leftover space. `minWidth:
    // 0` lets the cell shrink below its content, which is exactly the clipping
    // this is fixing, so the floor is the content and the growth is the share.
    flex: "1 1 auto",
    minWidth: "max-content",
  },
  fieldLabel: {
    fontSize: 9,
    color: "var(--blueprint-line)",
    letterSpacing: ".28em",
    textTransform: "uppercase",
    fontWeight: 500,
    // Tracking makes these labels wider than their glyphs; never let the row
    // decide to break mid-word.
    whiteSpace: "nowrap",
    overflowWrap: "break-word",
  },
  fieldValue: {
    fontSize: 14,
    color: "#eef2f8",
    letterSpacing: ".04em",
    fontWeight: 500,
    // No ellipsis, no nowrap: a long value wraps instead of disappearing. The
    // cell grows to fit it, so in practice it does not need to wrap at all.
    overflowWrap: "anywhere",
    wordBreak: "break-word",
    lineHeight: 1.25,
  },
};

const pcStyles = {
  card: {
    appearance: "none",
    background: "oklch(18% 0.04 245 / 0.55)",
    border: "1px solid var(--blueprint-line)",
    color: "var(--fg)",
    padding: 0,
    textAlign: "left",
    cursor: "pointer",
    transition: "transform 200ms ease, border-color 200ms ease, background 200ms ease",
    boxShadow: "0 10px 40px oklch(0% 0 0 / 0.4)",
    // A `<button>` is inline-block, so it shrink-wraps its content and left a
    // 496px grid track rendering a 364px card. Filling the track hands the
    // schematic ~130px more width, which is the difference between the labels
    // landing at ~5px and at ~7px at the same breakpoint.
    display: "block",
    width: "100%",
  },
  cardInner: {
    padding: 18,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  cardHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    // The plate id and the status pill are both mono tracking and both fixed
    // text; on the narrowest usable card they met in the middle.
    flexWrap: "wrap",
  },
  statusPill: {
    fontSize: 10,
    border: "1px solid var(--blueprint-line)",
    padding: "2px 8px",
    letterSpacing: ".22em",
    flexShrink: 0,
    whiteSpace: "nowrap",
  },
  diagram: {
    // The card used to pin `height: 360` with a fluid width. Any width/height
    // pair that is not 1000:760 crops or letterboxes the sheet, and at 3-across
    // it cropped straight through the drawing. An aspect ratio pinned to the
    // sheet window makes `meet` fill the frame exactly at EVERY width, so there
    // is nothing to tune per breakpoint.
    aspectRatio: "1000 / 760",
    width: "100%",
    background: "oklch(16% 0.04 245 / 0.6)",
    border: "1px dashed var(--blueprint-line)",
    overflow: "hidden",
  },
  cardFoot: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 6,
    gap: 16, // hard floor: the descriptor can never touch OPEN DETAIL
    // When the column is too narrow for both, the affordance drops to its own
    // line instead of squeezing the name/descriptor into a two-word ribbon.
    flexWrap: "wrap",
  },
  cardFootText: {
    minWidth: 0, // lets the flex child shrink below its content width
    flex: "1 1 auto",
  },
  kind: {
    fontFamily: "var(--mono)",
    fontSize: 11,
    color: "var(--blueprint-line)",
    marginTop: 6,
    letterSpacing: ".1em",
    lineHeight: 1.4,
    // Clamp instead of overflow -- the longest descriptor is 58 chars
    // ("DETERMINISTIC RAG CONSOLE FOR SUPPLY-CHAIN CRISIS RESPONSE"), which is
    // 2 lines at >=340px and would otherwise run under OPEN DETAIL.
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    overflowWrap: "break-word",
  },
  openDetail: {
    fontFamily: "var(--mono)",
    fontSize: 11,
    color: "var(--blueprint-line)",
    letterSpacing: ".22em",
    textAlign: "right",
    flexShrink: 0, // the affordance keeps its width; the label yields
    whiteSpace: "nowrap",
    marginLeft: "auto", // stays right-aligned when it wraps to its own line
  },
};

const pdStyles = {
  wrap: { position: "relative", zIndex: 2, padding: "12px clamp(18px, 4vw, 56px) calc(var(--terminal-h) + 24px)" },
  back: {
    background: "transparent",
    border: "1px solid var(--blueprint-line)",
    color: "var(--blueprint-line)",
    padding: "8px 14px",
    fontSize: 11,
    letterSpacing: ".22em",
    cursor: "pointer",
    marginBottom: 16,
  },
  layout: {
    display: "grid",
    // The drawing leads: it gets the larger share and a hard minimum, because
    // the plate is a fixed 1000x970 sheet whose labels scale with it. At a 1fr
    // split the drawing came out at 0.53 scale, rendering its 10-unit labels at
    // 5.4px. Collapse to one column only when the schematic would fall under a
    // legible ~560px; then the sidebar takes the full width beneath it.
    gridTemplateColumns: "minmax(0, 1.7fr) minmax(260px, 1fr)",
    gap: 28,
    alignItems: "start",
  },
  layoutStacked: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: 28,
    alignItems: "start",
  },
  diagBox: {
    background: "oklch(16% 0.04 245 / 0.65)",
    border: "1px solid var(--blueprint-line)",
    padding: 18,
    display: "flex",
    flexDirection: "column",
  },
  diagFrame: {
    flex: 1,
    minHeight: 0,
    width: "100%",
  },
  diagHead: {
    display: "flex",
    justifyContent: "space-between",
    paddingBottom: 10,
    marginBottom: 10,
    borderBottom: "1px dashed var(--blueprint-line)",
  },
  specs: {
    display: "flex",
    flexDirection: "column",
    gap: 22,
    paddingTop: 4,
  },
  kicker: { fontSize: 10, letterSpacing: ".22em", color: "var(--blueprint-line)", marginBottom: 8 },
  oneliner: {
    fontFamily: "var(--serif)",
    fontStyle: "italic",
    fontSize: 24,
    lineHeight: 1.35,
    color: "var(--fg)",
    margin: 0,
    // 24px italic serif overruns a one-column sidebar; the widest copy here is
    // 202 chars. Scale with the frame rather than pinning a size that only
    // works at one viewport.
    textWrap: "pretty",
    overflowWrap: "break-word",
  },
  list: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 },
  li: { display: "flex", gap: 10 },
  tick: { color: "var(--blueprint-line)", flexShrink: 0 },
};

window.Projects = Projects;
