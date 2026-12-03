#!/usr/bin/env bash
# One-off: copy/transcode the supplied media in included-media/ into the
# web-ready assets/ tree. Re-runnable; originals are never modified.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/included-media"
IMG="$ROOT/assets/img"
VID="$ROOT/assets/video"
DOC="$ROOT/assets/docs"
mkdir -p "$IMG" "$VID" "$DOC"

# --- images (already web-sized webp; copied under descriptive names) ---
declare -A IMAGES=(
  [280E8202-B2AE-4E99-B5E0-565A95834BCA.webp]=msh-storyboard-1.webp
  [2FB8CDC0-0DE3-4C9C-AFE7-C8982843363D.webp]=msh-storyboard-2.webp
  [539E5F9F-E0C1-43AF-ABE8-CBABD6894CE0.webp]=msh-storyboard-3.webp
  [BE8B1173-AD3D-4EA6-B1B8-57424408CCA9.webp]=msh-storyboard-4.webp
  [DE957232-D51A-444A-A16A-6CB9D46BD1B9.webp]=msh-storyboard-5.webp
  [E47F38A8-BA6E-42B0-9ACF-363934988B4E.webp]=msh-storyboard-6.webp
  [MSHRIDER_POSTER.webp]=msh-poster-1.webp
  [logo_F.webp]=mshc-identity.webp
  [WhatsApp_Image_2026-09-26_at_12.13.21_AM.webp]=padel-logo.webp
  [IMG_2987.webp]=padel-post-1.webp
  [IMG_2988.webp]=padel-post-2.webp
  [Gemini_Generated_Image_urcfz4urcfz4urcf.webp]=kidly-logo.webp
  [62AEF8FC-C45E-4886-B103-B6F1A1FBE6B3.webp]=kidly-site-home.webp
  [IMG_2989.webp]=kidly-social-1.webp
  [IMG_2990.webp]=kidly-social-2.webp
  [IMG_2998.webp]=kidly-social-3.webp
  [IMG_3001.webp]=kidly-identity.webp
  [WhatsApp_Image_2026-09-27_at_10.15.42_PM.webp]=mshc-logo.webp
  [IMG_2995.webp]=crown-logo.webp
)
for src in "${!IMAGES[@]}"; do
  cp -f "$SRC/$src" "$IMG/${IMAGES[$src]}"
done

# The Msh Rider logo file has wide white margins; trim them (keeping a small
# pad) so the logo fills its frame on the site.
python3 - "$IMG/mshc-logo.webp" <<'PY'
import sys
from PIL import Image, ImageChops
path = sys.argv[1]
img = Image.open(path).convert("RGB")
bbox = ImageChops.difference(img, Image.new("RGB", img.size, "white")).point(lambda v: 255 if v > 24 else 0).getbbox()
if bbox:
    pad = int(max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * 0.12)
    l, t, r, b = bbox
    img = img.crop((max(l - pad, 0), max(t - pad, 0), min(r + pad, img.width), min(b + pad, img.height)))
    img.save(path, quality=92)
PY

# --- videos: H.264 720x1280 (portrait), faststart, plus a mid-point poster ---
# IMG_0077 (1).MOV is a byte-identical duplicate of IMG_0077.MOV and is skipped.
declare -A VIDEOS=(
  [IMG_0077.MOV]=padel-game-on
  [IMG_6373.MP4]=mshc-ride-1
  [WhatsApp_Video_2026-09-14_at_8.03.43_PM.mp4]=mshc-ride-2
  [IMG_8697.mp4]=crown-oz
  [IMG_8704.mp4]=crown-cabana
  [WhatsApp_Video_2025-12-09_at_9.09.04_AM_1.mp4]=crown-karaz
)
# Poster frame position as a fraction of duration (default 0.5 = midpoint).
declare -A POSTER_AT=(
  [padel-game-on]=0.625   # the midpoint frame is a grainy transition
)
for src in "${!VIDEOS[@]}"; do
  name="${VIDEOS[$src]}"
  ffmpeg -v error -y -i "$SRC/$src" \
    -vf "scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,setsar=1" \
    -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -profile:v high \
    -c:a aac -b:a 96k -movflags +faststart "$VID/$name.mp4"
  duration="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VID/$name.mp4")"
  at="$(awk -v d="$duration" -v f="${POSTER_AT[$name]:-0.5}" 'BEGIN { printf "%.2f", d * f }')"
  ffmpeg -v error -y -ss "$at" -i "$VID/$name.mp4" -frames:v 1 -q:v 3 "$IMG/$name.jpg"
  echo "video  $name.mp4  $(du -h "$VID/$name.mp4" | cut -f1)"
done

# --- documents ---
cp -f "$SRC/مجموعو الوالي المحترمين.pdf.pdf" "$DOC/crown-media-certificate.pdf"
cp -f "$SRC/Mish_Rider_Case_Study.pdf" "$DOC/Mish_Rider_Case_Study.pdf"
# cover page of the English case study as the film page's Case Study card thumbnail
pdftoppm -f 1 -l 1 -r 60 -jpeg -jpegopt quality=85 -singlefile "$DOC/Mish_Rider_Case_Study.pdf" "$IMG/msh-case-study"
cp -f "$SRC/Mish_Rider_Screenplay_EN.pdf" "$DOC/Mish_Rider_Screenplay_EN.pdf"
pdftoppm -f 1 -l 1 -r 70 -jpeg -jpegopt quality=85 -singlefile "$DOC/Mish_Rider_Screenplay_EN.pdf" "$IMG/msh-screenplay"
cp -f "$SRC/Mish_Rider_Shot_List.pdf" "$DOC/Mish_Rider_Shot_List.pdf"
# the shot list is one very tall page; render just its top as the thumbnail
pdftoppm -f 1 -l 1 -r 50 -jpeg -jpegopt quality=85 -singlefile -H 1100 "$DOC/Mish_Rider_Shot_List.pdf" "$IMG/msh-shot-list"
cp -f "$SRC/mish-rider-moodboard-en.html" "$DOC/msh-rider-moodboard.html"
# Kidly Pop brand identity page; assets/img/kidly-brand-identity.jpg is a
# 1280x800 browser screenshot of its top, taken when the file was added
cp -f "$ROOT/assets/ref/kidlypop-brand-identity-en.html" "$DOC/kidly-pop-brand-identity.html"
cp -f "$SRC/27.09.2026 - 2250 .pdf" "$DOC/ahmad-alrefai-cv.pdf"

# moodboard stills + logo cutouts for the hero stage
python3 "$ROOT/tools/build_assets.py"

echo "done: $(ls "$IMG" | wc -l) images, $(ls "$VID" | wc -l) videos"
