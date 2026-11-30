// schematic-text.js -- deterministic text metrics for the Projects schematics.
//
// WHY THIS EXISTS: every label in the plates used to size itself by CHARACTER
// COUNT (`label.length > 18 ? 11 : 14`). A character count is not a width.
// Against real label strings that rule left 12 boxes with text spilling past
// the border ("VERDICTS" sub measured 233px inside a 176px box) and callout
// labels running off the sheet entirely ("audit gate, source-true, no invented
// numbers" reached x=1255 on a 1000-wide canvas).
//
// SVG text has no layout engine and gives no overflow signal, so the width has
// to be computed before render. JetBrains Mono is monospaced with an advance
// width of exactly 0.60em, which makes that exact rather than estimated:
//
//     width = chars * (fontSize * 0.60 + letterSpacing)
//
// Loaded as a plain script before Projects.jsx; also importable by tests
// (no JSX, no DOM access at load time).

(function (root) {
  var MONO_ADVANCE = 0.6;

  /** Rendered width of `str` in SVG user units. */
  function monoWidth(str, size, ls) {
    var n = str == null ? 0 : String(str).length;
    return n * (size * MONO_ADVANCE + (ls || 0));
  }

  /**
   * Pick the first candidate that fits `maxWidth`.
   *
   * Candidates are ordered largest -> smallest as { size, ls } pairs, and
   * letter-spacing is part of the candidate: tracking is a real cost at small
   * sizes ("STRONG · WEAK · STALE · REBUILT" is 202px at 8px/1.5 tracking but
   * 154px at 8px/0 tracking, inside a 160px box). Returns the last candidate
   * when nothing fits, so the caller can detect an unfit result -- a label that
   * genuinely cannot fit should fail a build check, not silently overflow.
   */
  function fitMono(str, candidates, maxWidth) {
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (monoWidth(str, c.size, c.ls) <= maxWidth) return c;
    }
    return candidates[candidates.length - 1];
  }

  /** True when `fitMono` found a real fit (as opposed to hitting the floor). */
  function fits(str, candidates, maxWidth) {
    var c = fitMono(str, candidates, maxWidth);
    return monoWidth(str, c.size, c.ls) <= maxWidth;
  }

  var api = {
    MONO_ADVANCE: MONO_ADVANCE,
    monoWidth: monoWidth,
    fitMono: fitMono,
    fits: fits,
    // Candidate ladders, largest first. Shared so the plates and the tests
    // cannot disagree about what "smallest allowed" means.
    BLOCK_LABEL: [
      { size: 14, ls: 2 },
      { size: 12, ls: 1 },
      { size: 11, ls: 1 },
      { size: 10, ls: 0.5 },
      { size: 9, ls: 0 },
    ],
    BLOCK_SUB: [
      { size: 10, ls: 1.5 },
      { size: 9, ls: 1 },
      { size: 8, ls: 0.5 },
      { size: 8, ls: 0 },
    ],
    // THUMBNAIL ladders. A card draws the same 1000x970 sheet into roughly
    // 368px, so one user unit is ~0.37 CSS px: a 14u label lands at 5.2px and
    // reads as grey mush. Rather than hide the annotation (which is what the
    // plates used to do), the ladder scales UP so the SAME labels land above
    // the legibility floor. Measured on production: the 14u ladder put the
    // median card label at 5.2px; this ladder puts it at ~11px.
    //
    // These are deliberately not applied via a CSS override: SVG font-size
    // attributes lose to CSS, but letterSpacing is the other half of the fit
    // decision, and a CSS-only scale would change the size without resizing
    // the tracked run -- labels would then overflow their boxes again.
    // These are SUPERSETS of the detail ladders, not replacements: the extra
    // steps up front are the larger sizes that only make sense at card render
    // scale, and the detail steps stay at the end as the floor. A 31-character
    // sub-label ("STRONG · WEAK · STALE · REBUILT") does not fit any large step
    // inside a 176u box, and without the tail it would overflow.
    BLOCK_LABEL_THUMB: [
      { size: 30, ls: 1 },
      { size: 28, ls: 1 },
      { size: 26, ls: 0.5 },
      { size: 24, ls: 0.5 },
      { size: 22, ls: 0 },
      { size: 20, ls: 0 },
      { size: 18, ls: 0 },
      { size: 16, ls: 0 },
      { size: 14, ls: 2 },
      { size: 12, ls: 1 },
      { size: 11, ls: 1 },
      { size: 10, ls: 0.5 },
      { size: 9, ls: 0 },
    ],
    BLOCK_SUB_THUMB: [
      { size: 16, ls: 0.5 },
      { size: 14, ls: 0.5 },
      { size: 13, ls: 0 },
      { size: 12, ls: 0 },
      { size: 11, ls: 0 },
      { size: 10, ls: 1.5 },
      { size: 9, ls: 1 },
      { size: 8, ls: 0.5 },
      { size: 8, ls: 0 },
    ],
    CALLOUT_THUMB: [
      { size: 24, ls: 0.5 },
      { size: 22, ls: 0.5 },
      { size: 20, ls: 0 },
      { size: 18, ls: 0 },
      { size: 16, ls: 0 },
      { size: 10.5, ls: 0.5 },
      { size: 10, ls: 0.5 },
      { size: 9, ls: 0.25 },
      { size: 8.5, ls: 0 },
    ],
    CALLOUT: [
      { size: 10.5, ls: 0.5 },
      { size: 10, ls: 0.5 },
      { size: 9, ls: 0.25 },
      { size: 8.5, ls: 0 },
    ],
  };

  if (typeof window !== "undefined") window.SchematicText = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
