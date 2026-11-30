#!/usr/bin/env python3
"""Convert the site's OKLCH design tokens to the sRGB hex an SVG needs.

oklch() is not safe to hand-write into an SVG: GitHub serves the file with no
CSS preprocessor, and older renderers drop the value entirely, leaving black
text on a black canvas. So the site's tokens are authored once here and the
renderer consumes the hex.

    python3 scripts/oklch.py            # print the palette as JS
    python3 scripts/oklch.py --json     # machine readable
"""

import json
import sys

# Copied verbatim from arihantdeva.com's :root block. Keep this list and that
# block in step: the whole point is that the profile matches the site.
TOKENS = {
    "bg": "oklch(13% 0.012 60)",
    "bg2": "oklch(16% 0.013 60)",
    "surface": "oklch(19% 0.014 60)",
    "surface2": "oklch(23% 0.014 65)",
    "line": "oklch(32% 0.014 70)",
    "line2": "oklch(42% 0.015 70)",
    "fg": "oklch(93% 0.012 85)",
    "fg2": "oklch(78% 0.014 80)",
    "muted": "oklch(58% 0.015 75)",
    "dim": "oklch(42% 0.013 70)",
    "amber": "oklch(80% 0.14 70)",
    "amber2": "oklch(70% 0.13 60)",
    "phosphor": "oklch(82% 0.13 90)",
    "blueprint": "oklch(48% 0.10 240)",
    "blueprintBg": "oklch(28% 0.06 245)",
    "blueprintLine": "oklch(82% 0.04 215)",
    "rust": "oklch(62% 0.14 35)",
}


def _parse(s):
    inner = s[s.index("(") + 1 : s.rindex(")")]
    parts = inner.replace(",", " ").split()
    L = float(parts[0].rstrip("%")) / 100 if parts[0].endswith("%") else float(parts[0])
    C = float(parts[1])
    H = float(parts[2])
    return L, C, H


def oklab_to_linear_srgb(L, a, b):
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b

    l, m, s = l_**3, m_**3, s_**3

    r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return r, g, bl


def gamma(x):
    x = max(0.0, min(1.0, x))
    return 12.92 * x if x <= 0.0031308 else 1.055 * (x ** (1 / 2.4)) - 0.055


def oklch_to_hex(s):
    import math

    L, C, H = _parse(s)
    h = math.radians(H)
    a, b = C * math.cos(h), C * math.sin(h)
    r, g, bl = oklab_to_linear_srgb(L, a, b)
    rgb = [round(gamma(v) * 255) for v in (r, g, bl)]
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def main():
    out = {k: oklch_to_hex(v) for k, v in TOKENS.items()}

    if "--json" in sys.argv:
        print(json.dumps({"source": TOKENS, "hex": out}, indent=2))
        return

    if "--js" in sys.argv or True:
        print("// generated from arihantdeva.com :root — do not hand-edit")
        print("export const PALETTE = {")
        for k, v in out.items():
            print(f'  {k}: "{v}",')
        print("};")

    # Contrast sanity: the design lives or dies on whether fg is readable on bg.
    def lum(hexstr):
        r, g, b = (int(hexstr[i : i + 2], 16) / 255 for i in (1, 3, 5))
        f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

    def ratio(a, b):
        la, lb = lum(a), lum(b)
        hi, lo = max(la, lb), min(la, lb)
        return (hi + 0.05) / (lo + 0.05)

    pairs = [
        ("fg", "bg"),
        ("fg2", "bg"),
        ("muted", "bg"),
        ("dim", "bg"),
        ("amber", "bg"),
        ("phosphor", "bg"),
        ("fg", "surface"),
        ("muted", "surface"),
        ("dim", "surface"),
        ("blueprint", "bg"),
    ]
    print("\n// contrast against their background", file=sys.stderr)
    for a, b in pairs:
        r = ratio(out[a], out[b])
        flag = "OK " if r >= 4.5 else ("AA-large" if r >= 3.0 else "LOW")
        print(f"//   {a:14} on {b:8} {r:5.2f}:1  {flag}", file=sys.stderr)


if __name__ == "__main__":
    main()
