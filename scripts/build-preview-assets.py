#!/usr/bin/env python3
"""Generate the website's preview WebP assets from App Store posters.

English posters go to public/assets/screenshots/<platform>/.
Simplified Chinese posters go to public/assets/screenshots/zh/<platform>/.
The index template selects the directory from the page language.
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "screenshots"
PLATFORMS = ["mac", "iphone", "ipad", "iphone-duo-outer", "iphone-duo-inner"]
FEATURES = [
    "01-hero-dark",
    "02-tasks",
    "03-approval",
    "04-choice",
    "05-trajectory",
    "06-files",
]
WIDTHS = [480, 960]


def generate(source: Path, target: Path, quality: int) -> int:
    count = 0
    for platform in PLATFORMS:
        for feature in FEATURES:
            src = source / platform / f"{feature}.png"
            if not src.exists():
                raise SystemExit(f"missing source poster: {src}")
            image = Image.open(src).convert("RGB")
            for width in WIDTHS:
                height = round(image.height * width / image.width)
                resized = image.resize((width, height), Image.LANCZOS)
                dest = target / platform / f"{feature}-{width}.webp"
                dest.parent.mkdir(parents=True, exist_ok=True)
                resized.save(dest, "WEBP", quality=quality, method=6)
                count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--en", type=Path, required=True, help="English appstore/screenshots directory")
    parser.add_argument("--zh", type=Path, required=True, help="Chinese appstore/screenshots-zh directory")
    parser.add_argument("--quality", type=int, default=82)
    args = parser.parse_args()
    english = generate(args.en, OUT, args.quality)
    chinese = generate(args.zh, OUT / "zh", args.quality)
    print(f"generated {english} English and {chinese} Chinese WebP files")


if __name__ == "__main__":
    main()
