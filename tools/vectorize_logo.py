"""Rebuild the Msh Rider creative-project logo as a crisp SVG.

The only source file is a ~180px raster, which looks pixelated when shown
large. This cleans it (upscale + smooth + snap every pixel to the logo's flat
colours) and traces each colour into vector shapes with potrace.

Layers are stacked so neighbouring colours can never show hairline gaps:
the whole silhouette is filled dark first, then green and orange on top.

Needs `potracer` + numpy (pure Python; the compiled `vtracer` wheel segfaults
on Python 3.14):
    python3 -m venv /tmp/vt && /tmp/vt/bin/pip install potracer numpy pillow
    /tmp/vt/bin/python tools/vectorize_logo.py
"""
from pathlib import Path

import numpy as np
import potrace
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "included-media" / "WhatsApp_Image_2026-09-27_at_10.15.42_PM.webp"
OUT = ROOT / "assets" / "img" / "mshc-logo.svg"

SCALE = 8   # trace at 8x the source resolution
PAD = 6     # source pixels of margin kept around the logo


def crop_to_logo(img):
    diff = ImageChops.difference(img, Image.new("RGB", img.size, "white"))
    l, t, r, b = diff.point(lambda v: 255 if v > 24 else 0).getbbox()
    return img.crop((max(l - PAD, 0), max(t - PAD, 0), min(r + PAD, img.width), min(b + PAD, img.height)))


def sample_palette(px):
    """Median colour of each flat region, sampled from the source pixels."""
    r, g, b = px[..., 0].astype(int), px[..., 1].astype(int), px[..., 2].astype(int)
    masks = {
        "dark": np.maximum(np.maximum(r, g), b) < 95,
        "green": (g > 90) & (g > r + 10) & (g > b + 30),
        "orange": (r > 150) & (g > 60) & (g < 170) & (b < 110) & (r > g + 25),
    }
    palette = {name: tuple(int(v) for v in np.median(px[m], axis=0)) for name, m in masks.items()}
    palette["white"] = (255, 255, 255)
    return palette


def snap(img, palette):
    """Upscale, smooth the stair-steps, and label each pixel with its nearest flat colour."""
    big = img.resize((img.width * SCALE, img.height * SCALE), Image.LANCZOS)
    big = np.asarray(big.filter(ImageFilter.GaussianBlur(SCALE * 0.45)), dtype=np.int32)
    names = list(palette)
    refs = np.array([palette[n] for n in names], dtype=np.int32)
    dist = ((big[:, :, None, :] - refs[None, None, :, :]) ** 2).sum(axis=3)
    # Grey anti-aliasing between dark and white sits nearer orange/green than
    # either end, which traced as a coloured ring around every dark shape.
    # Low-saturation pixels may only become dark or white.
    greyish = (big.max(axis=2) - big.min(axis=2)) < 45
    for name in ("green", "orange"):
        dist[..., names.index(name)][greyish] = np.iinfo(np.int32).max
    return names, dist.argmin(axis=2)


def trace(mask):
    """potrace one boolean mask into SVG path data (evenodd holes)."""
    # potracer treats False as ink, so the shape we want traced must be False
    plist = potrace.Bitmap(~mask).trace(turdsize=24, alphamax=1.0, opticurve=True, opttolerance=0.25)
    parts = []
    for curve in plist.curves:
        start = curve.start_point
        d = [f"M{start.x:.1f},{start.y:.1f}"]
        for seg in curve.segments:
            if seg.is_corner:
                d.append(f"L{seg.c.x:.1f},{seg.c.y:.1f}L{seg.end_point.x:.1f},{seg.end_point.y:.1f}")
            else:
                d.append(
                    f"C{seg.c1.x:.1f},{seg.c1.y:.1f} {seg.c2.x:.1f},{seg.c2.y:.1f} "
                    f"{seg.end_point.x:.1f},{seg.end_point.y:.1f}"
                )
        parts.append("".join(d) + "Z")
    return "".join(parts)


def main():
    img = crop_to_logo(Image.open(SRC).convert("RGB"))
    palette = sample_palette(np.asarray(img))
    print("palette:", {k: "#%02x%02x%02x" % v for k, v in palette.items()})

    names, labels = snap(img, palette)
    index = {n: i for i, n in enumerate(names)}
    h, w = labels.shape

    # Only the white *around* the logo is background. White enclosed by it
    # (the RIDER letters cut into the black bar) must stay white, or those
    # letters vanish on a dark page. Flood the white from the corners.
    white = labels == index["white"]
    # .copy(): an image made from a numpy array is read-only, and floodfill
    # silently does nothing on it
    flood = Image.fromarray(np.where(white, 255, 0).astype(np.uint8)).copy()
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if flood.getpixel(corner) == 255:
            ImageDraw.floodfill(flood, corner, 128)
    background = np.asarray(flood) == 128
    inner_white = white & ~background

    layers = [
        ("dark", ~background),                # whole silhouette as the base
        ("white", inner_white),
        ("green", labels == index["green"]),
        ("orange", labels == index["orange"]),
    ]
    paths = []
    for name, mask in layers:
        fill = "#%02x%02x%02x" % palette[name]
        paths.append(f'<path fill="{fill}" fill-rule="evenodd" d="{trace(mask)}"/>')

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="Msh Rider logo">'
        + "".join(paths) + "</svg>\n"
    )
    OUT.write_text(svg)
    print(f"wrote {OUT.relative_to(ROOT)} ({len(svg) // 1024} KB, viewBox {w}x{h})")


if __name__ == "__main__":
    main()
