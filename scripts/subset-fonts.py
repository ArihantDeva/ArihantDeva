#!/usr/bin/env python3
"""Subset Geist faces down to the exact glyphs the SVGs draw.

Inlining a full Geist face costs ~1 MB per weight per image; a subset of only
the characters an image actually renders is a few KB. render.mjs records the
characters per image and calls this with a manifest, so nothing here needs to
know any text.

    python3 scripts/subset-fonts.py --manifest scripts/fonts/.cache/jobs.json

Manifest is a list of {src, out, unicode:[codepoint, ...]}.
"""

import argparse
import json
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "fonts", ".cache")


def subset_one(src, out, codepoints):
    font = TTFont(src)
    cmap = font.getBestCmap()
    available = sorted({u for u in codepoints if u in cmap})
    missing = sorted({u for u in codepoints if u not in cmap})

    if not available:
        return None, missing

    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.name_legacy = True
    opts.notdef_outline = True
    opts.drop_tables += ["DSIG", "meta"]

    subsetter = subset.Subsetter(options=opts)
    subsetter.populate(unicodes=available)
    subsetter.subset(font)
    font.flavor = None

    tmp = out + ".tmp"
    font.save(tmp)
    os.replace(tmp, out)
    return os.path.getsize(out), missing


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", help="JSON manifest of subset jobs")
    ap.add_argument("--all", action="store_true", help="rebuild every job in the cache")
    args = ap.parse_args()

    if not args.manifest:
        sys.exit("pass --manifest <jobs.json> (render.mjs writes it)")

    os.makedirs(CACHE, exist_ok=True)
    jobs = json.load(open(args.manifest))

    done = 0
    skipped = 0
    missing_all = set()
    total = 0

    for job in jobs:
        out, unicode_points = job["out"], job["unicode"]
        if os.path.exists(out) and not args.all:
            skipped += 1
            total += os.path.getsize(out)
            continue
        size, missing = subset_one(job["src"], out, unicode_points)
        missing_all.update(missing)
        if size is None:
            print(f"  !! no glyph coverage: {os.path.basename(job['src'])}", file=sys.stderr)
            continue
        done += 1
        total += size

    print(
        f"  fonts: {done} subset, {skipped} cached, "
        f"{total / 1024:.1f} KB total on disk"
    )
    if missing_all:
        print(
            "  glyphs with no coverage in Geist (must be drawn as paths): "
            + ", ".join(f"U+{u:04X}" for u in sorted(missing_all))
        )


if __name__ == "__main__":
    main()
