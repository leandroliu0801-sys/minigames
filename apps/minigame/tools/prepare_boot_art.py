#!/usr/bin/env python3
"""
BoardGame Hub 小游戏版 · 加载页插画预处理（S1 返工 v2）

来源：specs/minigame/assets/pages/boot-loading-v1-art.png（1536×2688，ImageGen 生成的加载页水彩底图）
产物：apps/minigame/src/images/boot_art.jpg（780 宽，裁到上方 80% 高度，底部由 Canvas 渐变延展）

说明：
- 原图底部约 27% 是空白桃色渐变；裁到 80% 足够保留台面与留白，再由 Canvas 用
  boot_art 底边平均色 → #F8CEAA 的竖向渐变补到屏幕底部，既减体积又适配各种屏高。
- 原图 PNG 约 3.2 MB，转 JPEG(q85) 后约 0.2 MB，适合放进 4 MB 主包。
- 依赖 Pillow（仅离线预处理用，不参与小游戏运行时）。

用法（在 boardgame-hub 根目录）：python3 apps/minigame/tools/prepare_boot_art.py
"""
from PIL import Image
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP_ROOT = HERE.parent
REPO_ROOT = APP_ROOT.parent.parent
SRC = REPO_ROOT / 'specs/minigame/assets/pages/boot-loading-v1-art.png'
OUT = APP_ROOT / 'src/images/boot_art.jpg'

TARGET_WIDTH = 780
CROP_RATIO = 0.80
QUALITY = 85


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(SRC).convert('RGB')
    w, h = im.size
    crop_h = round(h * CROP_RATIO)
    im = im.crop((0, 0, w, crop_h))
    out_h = round(TARGET_WIDTH * crop_h / w)
    im = im.resize((TARGET_WIDTH, out_h), Image.LANCZOS)
    im.save(OUT, 'JPEG', quality=QUALITY, optimize=True, subsampling=2, progressive=False)
    # 采样底边 8px 平均色，供 Canvas 接续渐变使用
    strip = im.crop((0, out_h - 8, TARGET_WIDTH, out_h)).resize((1, 1), Image.BOX).getpixel((0, 0))
    print(f'[boot_art] {SRC.name} -> {OUT.relative_to(REPO_ROOT)}: {TARGET_WIDTH}x{out_h}, '
          f'{OUT.stat().st_size / 1024:.1f} KB, bottom color rgb{strip}')


if __name__ == '__main__':
    main()
