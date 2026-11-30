#!/usr/bin/env python3
"""Verify every rendered SVG without looking at it.

A screenshot proves one viewport; these checks prove the image for every
viewport, because they measure the actual font metrics that produced the text.

  - text runs past its viewBox (clipped on the page)
  - text runs past the container it is drawn inside (card edge, pill edge)
  - a character the subset font has no glyph for (renders as tofu)
  - a <text> at a weight whose face was never embedded (silent fallback)
  - two text runs overlapping on the same baseline

    python3 scripts/verify-svg.py
"""

import glob
import os
import re
import sys
import xml.etree.ElementTree as ET

from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASSETS = os.path.join(ROOT, "assets")
FONT_DIR = os.path.join(HERE, "fonts")

NS = "{http://www.w3.org/2000/svg}"

# Full faces, used for metrics: the subset has identical advances.
FACES = {
    ("Geist", "400"): "Geist-Regular.ttf",
    ("Geist", "500"): "Geist-Medium.ttf",
    ("Geist", "600"): "Geist-SemiBold.ttf",
    ("Geist", "700"): "Geist-Bold.ttf",
    ("Geist Mono", "400"): "GeistMono-Regular.ttf",
    ("Geist Mono", "500"): "GeistMono-Medium.ttf",
}

_font_cache = {}
_cmap_cache = {}


def face(family, weight):
    path = FACES.get((family, weight))
    if path is None:
        return None
    if path not in _font_cache:
        f = TTFont(os.path.join(FONT_DIR, path))
        _font_cache[path] = (f, f["head"].unitsPerEm, f["hmtx"])
        _cmap_cache[path] = set(f.getBestCmap())
    return _font_cache[path]


def has_glyph(family, weight, ch):
    path = FACES.get((family, weight))
    if path is None:
        return False
    face(family, weight)  # warm the cmap
    return ord(ch) in _cmap_cache[path]


def advance(family, weight, size, text, letter_spacing=0.0):
    """Width of a text run in user units."""
    got = face(family, weight)
    if got is None:
        # unknown face: fall back to a conservative average advance
        return len(text) * size * 0.6
    font, upem, hmtx = got
    cmap = font.getBestCmap()
    total = 0
    for ch in text:
        gname = cmap.get(ord(ch))
        if gname is None:
            total += upem * 0.6
        else:
            total += hmtx[gname][0]
    width = total / upem * size
    if letter_spacing:
        width += letter_spacing * max(len(text) - 1, 0)
    return width


def num(v, default=0.0):
    if v is None:
        return default
    try:
        return float(re.sub(r"[^0-9eE+\-.]", "", v))
    except ValueError:
        return default


def parse_style(css):
    """Map font-family/weight → set of embedded faces from @font-face rules."""
    embedded = set()
    for m in re.finditer(r"font-family:'([^']+)';[^}]*?font-weight:(\d+)", css):
        embedded.add((m.group(1), m.group(2)))
    return embedded


def parse_subset_cmap(css_b64, issues, name):
    """Characters covered by every embedded font, unioned."""
    import base64
    import binascii
    import io

    covered = set()
    for i, b64 in enumerate(css_b64):
        try:
            data = base64.b64decode(b64, validate=True)
            f = TTFont(io.BytesIO(data))
            covered |= set(f.getBestCmap())
        except (binascii.Error, ValueError, Exception) as e:  # noqa: BLE001
            issues.append(
                (name, "font-corrupt", f"embedded face #{i + 1} unreadable: {type(e).__name__}")
            )
    return covered


def check(path):
    issues = []
    tree = ET.parse(path)
    root = tree.getroot()
    name = os.path.basename(path)

    vb = root.get("viewBox", "").split()
    if len(vb) != 4:
        return [(name, "error", "no viewBox")]
    vw, vh = float(vb[2]), float(vb[3])

    # embedded faces + their glyph coverage
    css_text = ""
    b64s = []
    for el in root.iter(f"{NS}style"):
        raw = el.text or ""
        css_text += raw
        b64s += re.findall(r"base64,([A-Za-z0-9+/=]+)", raw)
    embedded = parse_style(css_text)
    covered = parse_subset_cmap(b64s, issues, name) if b64s else set()

    # every rect, to test "text inside its container"
    rects = []
    for el in root.iter(f"{NS}rect"):
        rects.append(
            (
                num(el.get("x")),
                num(el.get("y")),
                num(el.get("width")),
                num(el.get("height")),
                num(el.get("rx")),
            )
        )

    runs = []
    for el in root.iter(f"{NS}text"):
        text = (el.text or "").strip()
        if not text:
            continue
        x = num(el.get("x"))
        y = num(el.get("y"))
        size = num(el.get("font-size"), 16)
        weight = str(int(num(el.get("font-weight"), 400)))
        family = (el.get("font-family") or "Geist").strip().strip("'\"")
        anchor = el.get("text-anchor", "start")
        ls = num(el.get("letter-spacing"), 0)

        if (family, weight) not in embedded:
            issues.append((name, "face-missing", f"'{text[:28]}' wants {family} {weight}"))

        for ch in text:
            if ch in " \u00a0":
                continue
            if ch in "\u2605\u21c4\u25b8":
                issues.append((name, "tofu", f"'{text[:28]}' has {ch!r} (not in Geist)"))
                break
            if covered and ord(ch) not in covered:
                issues.append((name, "tofu", f"'{text[:28]}' has {ch!r} not in subset"))
                break

        w = advance(family, weight, size, text, ls)
        if anchor == "middle":
            x0 = x - w / 2
        elif anchor == "end":
            x0 = x - w
        else:
            x0 = x
        x1 = x0 + w
        asc, desc = size * 0.78, size * 0.22

        if x0 < -1 or x1 > vw + 1:
            issues.append(
                (name, "overflow-x", f"'{text[:34]}' spans {x0:.0f}..{x1:.0f} in 0..{vw:.0f}")
            )
        if y - asc < -1 or y + desc > vh + 1:
            issues.append(
                (name, "overflow-y", f"'{text[:34]}' baseline {y:.0f} in 0..{vh:.0f}")
            )

        # inside a container rect: the smallest rect that starts left of x0
        hosts = [
            r
            for r in rects
            if r[2] > 40
            and r[3] > 16
            and r[0] - 1 <= x0
            and r[0] + r[2] + 1 >= x1
            and r[1] - 1 <= y - asc
            and r[1] + r[3] + 1 >= y + desc
        ]
        if rects and not hosts:
            near = [
                r
                for r in rects
                if abs(r[1] - y) < 400 and r[0] <= x0 <= r[0] + r[2] + 30
            ]
            if near:
                r = min(near, key=lambda q: abs(q[1] + q[3] / 2 - y))
                if x1 > r[0] + r[2]:
                    issues.append(
                        (
                            name,
                            "spill",
                            f"'{text[:34]}' ends {x1 - (r[0] + r[2]):.0f}u past its container",
                        )
                    )

        runs.append((y, x0, x1, text))

    # overlaps on a shared baseline
    runs.sort()
    for i in range(len(runs) - 1):
        y1, a0, a1, t1 = runs[i]
        y2, b0, b1, t2 = runs[i + 1]
        if abs(y1 - y2) < 1 and not (a1 <= b0 + 0.5 or b1 <= a0 + 0.5):
            issues.append((name, "overlap", f"'{t1[:22]}' vs '{t2[:22]}'"))

    return issues


def main():
    paths = sorted(glob.glob(os.path.join(ASSETS, "*.svg")))
    if not paths:
        sys.exit("no assets/*.svg — run scripts/render.mjs first")

    all_issues = []
    for p in paths:
        all_issues.extend(check(p))

    by_kind = {}
    for name, kind, msg in all_issues:
        by_kind.setdefault(kind, []).append((name, msg))

    total_text = sum(1 for p in paths for e in ET.parse(p).getroot().iter(f"{NS}text"))

    if not all_issues:
        print(f"PASS  {len(paths)} SVGs, {total_text} text runs, 0 issues")
        print("      checked: viewBox overflow, container spill, tofu glyphs,")
        print("               missing font faces, same-baseline collisions")
        return 0

    print(f"FAIL  {len(all_issues)} issues across {len(paths)} SVGs\n")
    for kind, items in sorted(by_kind.items()):
        print(f"{kind}  ({len(items)})")
        for name, msg in items[:12]:
            print(f"  {name:24} {msg}")
        if len(items) > 12:
            print(f"  … {len(items) - 12} more")
        print()
    return 1


if __name__ == "__main__":
    sys.exit(main())
