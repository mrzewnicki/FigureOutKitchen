"""Generate Android launcher mipmaps from assets/branding/app-icon.png."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MASTER = ROOT / "assets" / "branding" / "app-icon.png"
JS_COPY = ROOT / "src" / "assets" / "branding" / "app-icon.png"

SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}


def main() -> None:
    if not MASTER.exists():
        raise SystemExit(f"Brak pliku źródłowego: {MASTER}")

    im = Image.open(MASTER).convert("RGBA")
    # Always rewrite master as real PNG (source may be JPEG with .png extension).
    im.save(MASTER, format="PNG", optimize=True)

    JS_COPY.parent.mkdir(parents=True, exist_ok=True)
    im.save(JS_COPY, format="PNG", optimize=True)

    res = ROOT / "android" / "app" / "src" / "main" / "res"

    for folder, size in SIZES.items():
        out_dir = res / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        resized = im.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(out_dir / "ic_launcher.png", format="PNG", optimize=True)
        resized.save(out_dir / "ic_launcher_round.png", format="PNG", optimize=True)
        print(f"{folder}: {size}x{size}")

    im.resize((512, 512), Image.Resampling.LANCZOS).save(
        MASTER.parent / "app-icon-512.png",
        format="PNG",
        optimize=True,
    )
    print("JS copy:", JS_COPY)


if __name__ == "__main__":
    main()
