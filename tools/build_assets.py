"""Derived assets for the site, built from files already in assets/img
and included-media/. Called by tools/prepare_media.sh; safe to re-run.

- Film stills pulled out of the moodboard HTML (embedded base64 JPEGs).
- Logo cutouts on transparent backgrounds for the hero "stage".
"""
import base64
import io
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "included-media"
IMG = ROOT / "assets" / "img"

MOODBOARD = SRC / "mish-rider-moodboard-en.html"

# index in the moodboard (0 = header still) -> output name
STILLS = {
    0: "msh-still-ride-hero",
    1: "msh-still-aerial",
    2: "msh-still-counter",
    6: "msh-still-sunset-bikes",
    13: "msh-still-road",
    16: "msh-still-logo-sun",
}

PADEL_NAVY = (0x1C, 0x1E, 0x3D)


def extract_stills() -> None:
    html = MOODBOARD.read_text(encoding="utf-8")
    blobs = re.findall(r"data:image/jpeg;base64,([A-Za-z0-9+/=]+)", html)
    for index, name in STILLS.items():
        raw = base64.b64decode(blobs[index] + "=" * (-len(blobs[index]) % 4))
        Image.open(io.BytesIO(raw)).convert("RGB").save(IMG / f"{name}.jpg", quality=88)


def padel_cutout() -> None:
    """Key out the flat navy background, with a soft edge for anti-aliasing."""
    img = Image.open(IMG / "padel-logo.webp").convert("RGB")
    alpha = Image.new("L", img.size)
    px, ap = img.load(), alpha.load()
    for y in range(img.height):
        for x in range(img.width):
            dist = sum(abs(c - k) for c, k in zip(px[x, y], PADEL_NAVY))
            ap[x, y] = max(0, min(255, (dist - 40) * 3))
    out = img.copy()
    out.putalpha(alpha)
    out.crop(alpha.getbbox()).save(IMG / "padel-logo-cut.png", optimize=True)


def kidly_cutout() -> None:
    """Cut the round badge out of its dark backdrop with a circular mask."""
    img = Image.open(IMG / "kidly-logo.webp").convert("RGB")
    # the badge is the only saturated, bright region; its bbox is the circle
    sat = img.convert("HSV").split()[1].point(lambda v: 255 if v > 90 else 0)
    left, top, right, bottom = sat.filter(ImageFilter.MedianFilter(5)).getbbox()
    size = max(right - left, bottom - top)
    cx, cy = (left + right) // 2, (top + bottom) // 2
    box = (cx - size // 2, cy - size // 2, cx + size // 2, cy + size // 2)
    badge = img.crop(box)
    scale = 4  # supersampled mask for a smooth edge
    mask = Image.new("L", (badge.width * scale, badge.height * scale))
    ImageDraw.Draw(mask).ellipse((0, 0, mask.width - 1, mask.height - 1), fill=255)
    badge.putalpha(mask.resize(badge.size, Image.LANCZOS))
    badge.save(IMG / "kidly-logo-cut.png", optimize=True)


def mshc_cutout() -> None:
    """Remove the white background from the Msh Rider logo.

    Alpha comes from how far each pixel is from white; colours are then
    un-mixed from white so anti-aliased edges don't keep a light fringe.
    """
    img = Image.open(IMG / "mshc-logo.webp").convert("RGB")
    out = Image.new("RGBA", img.size)
    src, dst = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b = src[x, y]
            a = min(255, max(0, (255 - min(r, g, b) - 12) * 255 // 150))
            if a == 0:
                dst[x, y] = (0, 0, 0, 0)
                continue
            k = a / 255
            unmix = [max(0, min(255, round((c - (1 - k) * 255) / k))) for c in (r, g, b)]
            dst[x, y] = (*unmix, a)
    out = out.crop(out.getbbox())
    # the source is small; a 2x LANCZOS copy keeps edges smooth when shown large
    out = out.resize((out.width * 2, out.height * 2), Image.LANCZOS)
    out.save(IMG / "mshc-logo-cut.png", optimize=True)


if __name__ == "__main__":
    extract_stills()
    padel_cutout()
    kidly_cutout()
    mshc_cutout()
    built = [*STILLS.values(), "padel-logo-cut", "kidly-logo-cut", "mshc-logo-cut"]
    print("built:", ", ".join(built), file=sys.stderr)
