"""Review grid for a clip (Phase 8): rows = the rendered keys, columns = front / 45° / side / back, from the renders
duo_review.py wrote (<render dir>/<id>-kNN-<view>.png). Each cell is cropped to the figures so they stay readable.

    python3 scripts/motion3d/review_sheet.py <render dir> <clip id> <out.png>
"""
import os
import re
import sys

from PIL import Image, ImageChops

VIEWS = ["front", "q45", "side", "back"]
CELL = (260, 210)


def crop_to_figures(im, bg_sample=(4, 4), pad=18):
    """Crop away the empty backdrop (the figures are the only thing that differs from the background colour)."""
    bg = Image.new(im.mode, im.size, im.getpixel(bg_sample))
    box = ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 12 else 0).getbbox()
    if not box:
        return im
    x0, y0, x1, y1 = box
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def main():
    src, cid, out = sys.argv[1], sys.argv[2], sys.argv[3]
    keys = sorted({m.group(1) for f in os.listdir(src) for m in [re.match(rf"{re.escape(cid)}-k(\d+)-", f)] if m}, key=int)
    if not keys:
        raise SystemExit(f"no renders for {cid} in {src}")
    bg = None
    sheet = None
    for r, k in enumerate(keys):
        for c, v in enumerate(VIEWS):
            p = os.path.join(src, f"{cid}-k{k}-{v}.png")
            if not os.path.exists(p):
                continue
            im = Image.open(p).convert("RGB")
            if sheet is None:
                bg = im.getpixel((4, 4))
                sheet = Image.new("RGB", (CELL[0] * len(VIEWS), CELL[1] * len(keys)), bg)
            fig = crop_to_figures(im)
            fig.thumbnail(CELL)
            sheet.paste(fig, (c * CELL[0] + (CELL[0] - fig.width) // 2, r * CELL[1] + (CELL[1] - fig.height) // 2))
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    sheet.save(out, optimize=True)
    print("SHEET", out, sheet.size, "keys", ",".join(keys))


if __name__ == "__main__":
    main()
