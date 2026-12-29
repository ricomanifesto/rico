#!/usr/bin/env python3
"""Generate the small Latin font files the site uses.

Each file keeps only SITE_CHARACTERS from a full Latin file in node_modules, and Open Sans
keeps only the weights the site uses. The same packages and tool versions give the same bytes.
Run this again after changing SITE_CHARACTERS or updating a font package, then copy the printed
unicode-range into the matching faces in src/index.css. With --check, it writes nothing and fails
when the committed files or ranges are out of date.
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools import subset
from fontTools.varLib import instancer

REPO_ROOT = Path(__file__).resolve().parents[1]
PACKAGES = REPO_ROOT / "node_modules"
OUTPUT = REPO_ROOT / "src" / "assets" / "fonts"
STYLESHEET = REPO_ROOT / "src" / "index.css"
COMMAND = "uv run --locked python scripts/generate-site-fonts.py"

PRINTABLE_ASCII = "".join(map(chr, range(0x20, 0x7F)))
SITE_CHARACTERS = PRINTABLE_ASCII + "\u00a0©·×–‘’“”…"
OPEN_SANS_WEIGHTS = (400, 700)
# Kerning, joined characters, fractions and digit widths. The site does not use others,
# such as old-style digits.
LAYOUT_FEATURES = ["ccmp", "dnom", "frac", "kern", "liga", "locl", "numr", "pnum", "tnum"]

OPEN_SANS = PACKAGES / "@fontsource-variable/open-sans/files/open-sans-latin-wght-normal.woff2"
ROBOTO_SLAB = PACKAGES / "@fontsource/roboto-slab/files"
SOURCES = {
    "open-sans-latin-site-wght-normal.woff2": OPEN_SANS,
    "roboto-slab-latin-site-400-normal.woff2": ROBOTO_SLAB / "roboto-slab-latin-400-normal.woff2",
    "roboto-slab-latin-site-500-normal.woff2": ROBOTO_SLAB / "roboto-slab-latin-500-normal.woff2",
}


def write_font(source: Path, target: Path) -> None:
    options = subset.Options(
        flavor="woff2",
        glyph_names=True,
        layout_features=LAYOUT_FEATURES,
        name_IDs=["*"],
        notdef_outline=True,
    )
    font = subset.load_font(source, options)
    # Without glyph names, Chrome hints Open Sans differently on 1x screens and text pixels change.
    # The packages leave the names out, so store the ones fontTools works out from the characters.
    font.getGlyphOrder()
    vars(font["post"]).update(formatType=2.0, extraNames=[], mapping={})
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=SITE_CHARACTERS)
    subsetter.subset(font)
    missing = {ord(character) for character in SITE_CHARACTERS} - set(font.getBestCmap())
    if missing:
        raise SystemExit(f"{source.name} has no glyph for {unicode_range(missing)}")

    if "fvar" in font:
        instancer.instantiateVariableFont(font, {"wght": OPEN_SANS_WEIGHTS}, inplace=True)
    subset.save_font(font, target, options)


def unicode_range(code_points: set[int]) -> str:
    spans: list[list[int]] = []
    for code_point in sorted(code_points):
        if spans and code_point == spans[-1][1] + 1:
            spans[-1][1] = code_point
        else:
            spans.append([code_point, code_point])
    return ", ".join(
        f"U+{first:04X}" if first == last else f"U+{first:04X}-{last:04X}" for first, last in spans
    )


def same_font(committed: Path, generated: Path) -> bool:
    return committed.is_file() and committed.read_bytes() == generated.read_bytes()


def check(site_range: str) -> None:
    faces = re.findall(r"@font-face\s*{[^}]*}", STYLESHEET.read_text(encoding="utf-8"))
    stale = []
    with TemporaryDirectory() as folder:
        for name, source in SOURCES.items():
            generated = Path(folder) / name
            write_font(source, generated)
            if not same_font(OUTPUT / name, generated):
                stale.append(f"src/assets/fonts/{name} differs from a new copy")
            if not any(name in face and f"unicode-range: {site_range};" in face for face in faces):
                stale.append(f"src/index.css has another unicode-range for {name}")
    if stale:
        advice = f"Run: {COMMAND}\nThen copy the unicode-range it prints into src/index.css."
        raise SystemExit("\n".join([*stale, advice]))
    print("Site font files are up to date.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate the small Latin font files.")
    parser.add_argument("--check", action="store_true", help="compare without writing")
    site_range = unicode_range({ord(character) for character in SITE_CHARACTERS})
    if parser.parse_args().check:
        check(site_range)
        return

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, source in SOURCES.items():
        target = OUTPUT / name
        write_font(source, target)
        print(f"{name}: {source.stat().st_size} to {target.stat().st_size} bytes")
    print(f"unicode-range: {site_range};")


if __name__ == "__main__":
    main()
