#!/usr/bin/env python3
"""Dump per-character advance widths from the faces the plates use.

The plate copy has to wrap, and wrapping by character count is wrong for a
proportional serif: "I" and "W" are not the same width, so a fixed-count wrap
either overflows the sheet or leaves a ragged hole in it. This writes the real
advance widths, in em units, so the JS can measure a candidate line exactly the
way a browser will.

    python3 scripts/font-metrics.py

Writes scripts/fonts/metrics.json. Mono is not dumped: JetBrains Mono is
monospaced at exactly 0.60em, which plates.mjs uses directly.
"""

import json
import os

from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
OUT = os.path.join(FONTS, "metrics.json")

FACES = {
    "Instrument Serif": "InstrumentSerif-Regular.ttf",
}

# ASCII plus the punctuation and symbols the copy actually uses.
CHARS = (
    "".join(chr(c) for c in range(32, 127))
    + "·→←×°‘’“”—–…éá"
)


def main():
    metrics = {}
    for family, filename in FACES.items():
        path = os.path.join(FONTS, filename)
        font = TTFont(path)
        upem = font["head"].unitsPerEm
        cmap = font.getBestCmap()
        hmtx = font["hmtx"]
        widths = {}
        for ch in CHARS:
            name = cmap.get(ord(ch))
            if name is None:
                continue
            widths[ch] = round(hmtx[name][0] / upem, 5)
        metrics[family] = {"upem": upem, "widths": widths}
        print(f"{family}: {len(widths)} glyph widths from {upem} units/em")

    with open(OUT, "w") as fh:
        json.dump(metrics, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
