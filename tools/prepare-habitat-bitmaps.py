"""
prepare-habitat-bitmaps.py — 把 habitat_core 高保真原型的水彩分件槽位化进主题资产目录。

视觉基准：docs/design/habitat-grove/prototype/index.html + styles.css + art.js
（用户 2026-12-20 裁决：UI 按该 HTML 原型来，不采用程序化扁平 SVG 画风）

用法（由 tools/gen-habitat-assets.mjs 调用）：
  python tools/prepare-habitat-bitmaps.py --proto <prototype 目录> --theme <themes/<themeId>> --mode original|sepia

- original：喵喵甜品屋 /《喵喵林间》，直接沿用原型水彩分件
- sepia：经典主题 /《自然和弦》，同版式做复古博物志羊皮纸+墨线调色
输出：theme/assets/habitat_core/bitmaps/**.png、theme/preview/habitat-screen-{1,2}.png
"""
import argparse
import os
from PIL import Image, ImageEnhance, ImageOps

# 源目录 -> (目标子目录, 目标尺寸, 文件名 glob 后缀)
JOBS = [
    ("badges", "terrain/badges", (120, 145), ".png"),
    ("hexes", "terrain/hexes", (141, 162), ".png"),
    ("cards", "cards/art", (155, 168), ".png"),
    ("paws", "paws", (70, 73), "-cutout.png"),
    ("decor", "decor", None, ".png"),
    ("top", "brand", None, ".png"),
]
DECOR_SIZE = {
    "lace-top.png": (832, 48),
    "tape-pink.png": (120, 90),
    "tape-mint.png": (120, 90),
    "ribbon.png": (240, 78),
    "flower-sprig.png": (160, 87),
    "hex-garden.png": (205, 185),
}
TOP_SIZE = {"avatar-cat.png": (100, 100), "pouch.png": (60, 101)}
SEPIA_DARK = (58, 44, 31)
SEPIA_LIGHT = (243, 230, 200)
SHOTS = ["18-garden-phone.png", "15-phone-confirmed.png"]


def sepia(im, contrast=1.04):
    """保留 alpha，把 RGB 按亮度映射到羊皮纸/墨线两色，得到铜版博物志质感。"""
    alpha = im.getchannel("A") if im.mode == "RGBA" else None
    rgb = im.convert("RGB")
    g = ImageEnhance.Contrast(ImageOps.grayscale(rgb)).enhance(contrast)
    out = ImageOps.colorize(g, SEPIA_DARK, SEPIA_LIGHT).convert("RGB")
    if alpha is not None:
        out.putalpha(alpha)
    return out


def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # FASTOCTREE 支持 RGBA，水彩渐层在 256 色下仍平滑且体积显著下降
    out = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE) if im.mode in ("RGB", "RGBA") else im
    out.save(path, "PNG", optimize=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--proto", required=True)
    ap.add_argument("--theme", required=True)
    ap.add_argument("--mode", choices=["original", "sepia"], required=True)
    a = ap.parse_args()
    src = os.path.join(a.proto, "assets")
    dest = os.path.join(a.theme, "assets", "habitat_core", "bitmaps")
    n = 0
    for folder, sub, size, suffix in JOBS:
        d = os.path.join(src, folder)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if not name.endswith(suffix):
                continue
            im = Image.open(os.path.join(d, name))
            im.load()
            target = size or DECOR_SIZE.get(name) or TOP_SIZE.get(name) or im.size
            im = im.resize(target, Image.LANCZOS)
            if a.mode == "sepia":
                im = sepia(im)
            out_name = name.replace("-cutout", "")
            save(im, os.path.join(dest, sub, out_name))
            n += 1
    # 预览图 = 原型 HTML 的实际手机截图（同版式，sepia 模式调色）
    for i, shot in enumerate(SHOTS, 1):
        p = os.path.join(a.proto, "screenshots", shot)
        im = Image.open(p).convert("RGB")
        if a.mode == "sepia":
            im = sepia(im, contrast=0.96)
        out = os.path.join(a.theme, "preview", f"habitat-screen-{i}.png")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, "PNG", optimize=True)
    print(f"[prepare-habitat-bitmaps] {a.mode}: {n} 位图 + {len(SHOTS)} 预览图 -> {a.theme}")


if __name__ == "__main__":
    main()
