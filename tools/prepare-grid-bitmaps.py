#!/usr/bin/env python3
"""
S9 · grid_core 位图美术准备脚本（把水彩生成稿裁成游戏内使用的位图）

输入（--src，默认读取工作目录里的 grid_gen/）：
  cat_plant_1..6.png  糖果工坊 6 种烤炉卡面（4:5，左上留空编号板、底部留空文字区）
  cls_plant_1..6.png  电力公司 6 种电厂卡面
  cat_fuel_1..4.png / cls_fuel_1..4.png  燃料贴纸（白底）
  cat_fuel_2-2.png / cat_fuel_1-2.png 备用稿（不使用）

输出（themes/<theme>/assets/grid_core/）：
  plants/card_<kind>.jpg   整张卡面（市场 2×2 展示，叠字用）  480×598
  plants/thumb_<kind>.jpg  只裁插画区（列表缩略图）            300×236
  fuels/icon_fuel_<n>.png  去白边、圆形羽化的燃料图标          220×220

用法：python3 tools/prepare-grid-bitmaps.py [--src <grid_gen 目录>]
"""
import sys
import os
import argparse
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
KINDS = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4', 'hybrid', 'eco']

THEMES = {
    'cat_patisserie': 'cat',
    'classic_grid': 'cls',
}

# 卡面归一化几何（由生成稿网格测量得到）
CARD_SIZE = (480, 598)
CARD_QUALITY = 86
THUMB_CROP = (0.05, 0.235, 0.95, 0.80)  # 只留插画区（避开左上编号板与底部文字区）
THUMB_SIZE = (300, 235)
THUMB_QUALITY = 85
FUEL_SIZE = 220


def find_src(arg):
    if arg:
        return arg
    cand = [
        os.environ.get('GRID_GEN_DIR', ''),
        '/Users/leandroliu/WorkBuddy/2026-12-23-15-25-18/grid_gen',
        os.path.join(ROOT, '..', 'grid_gen'),
    ]
    for c in cand:
        if c and os.path.isdir(c):
            return c
    raise SystemExit('找不到 grid_gen 目录，请用 --src 指定')


def prep_cards(src, theme_dir, prefix):
    out = os.path.join(theme_dir, 'assets', 'grid_core', 'plants')
    os.makedirs(out, exist_ok=True)
    for i, kind in enumerate(KINDS, start=1):
        im = Image.open(os.path.join(src, f'{prefix}_plant_{i}.png')).convert('RGB')
        w, h = im.size
        # 整卡
        card = im.resize(CARD_SIZE, Image.LANCZOS)
        card.save(os.path.join(out, f'card_{kind}.jpg'), 'JPEG', quality=CARD_QUALITY, optimize=True)
        # 插画缩略
        crop = im.crop((int(w * THUMB_CROP[0]), int(h * THUMB_CROP[1]), int(w * THUMB_CROP[2]), int(h * THUMB_CROP[3])))
        crop = crop.resize(THUMB_SIZE, Image.LANCZOS)
        crop.save(os.path.join(out, f'thumb_{kind}.jpg'), 'JPEG', quality=THUMB_QUALITY, optimize=True)
        print('  plant', kind, 'card', os.path.getsize(os.path.join(out, f'card_{kind}.jpg')) // 1024, 'KB',
              'thumb', os.path.getsize(os.path.join(out, f'thumb_{kind}.jpg')) // 1024, 'KB')


def content_bbox(im):
    """按“与白底的差异”估算贴纸内容外接框（对带噪点底色的 cls_fuel_3 也稳健）"""
    g = im.convert('RGB')
    w, h = g.size
    small = g.resize((256, 256), Image.BILINEAR)
    px = small.load()
    minx, miny, maxx, maxy = 255, 255, 0, 0
    for y in range(256):
        for x in range(256):
            r, gg, b = px[x, y]
            # 背景：接近白，或亮度高且低饱和（灰白噪点）
            lum = (r * 30 + gg * 59 + b * 11) // 100
            sat = max(r, gg, b) - min(r, gg, b)
            if lum < 232 or sat > 26:
                if x < minx: minx = x
                if y < miny: miny = y
                if x > maxx: maxx = x
                if y > maxy: maxy = y
    if maxx <= minx or maxy <= miny:
        return 0, 0, w, h
    return int(minx / 256 * w), int(miny / 256 * h), int((maxx + 1) / 256 * w), int((maxy + 1) / 256 * h)


def prep_fuels(src, theme_dir, prefix):
    out = os.path.join(theme_dir, 'assets', 'grid_core', 'fuels')
    os.makedirs(out, exist_ok=True)
    for i in range(1, 5):
        im = Image.open(os.path.join(src, f'{prefix}_fuel_{i}.png')).convert('RGB')
        w, h = im.size
        x0, y0, x1, y1 = content_bbox(im)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        side = max(x1 - x0, y1 - y0) * 1.08
        sx0 = int(max(0, cx - side / 2))
        sy0 = int(max(0, cy - side / 2))
        sx1 = int(min(w, sx0 + side))
        sy1 = int(min(h, sy0 + side))
        crop = im.crop((sx0, sy0, sx1, sy1)).resize((FUEL_SIZE, FUEL_SIZE), Image.LANCZOS).convert('RGBA')
        # 圆形羽化 alpha：中心实、边缘渐隐（把白底裁成柔和贴纸）
        n = FUEL_SIZE * 4
        mask = Image.new('L', (n, n), 0)
        d = ImageDraw.Draw(mask)
        d.ellipse((0, 0, n - 1, n - 1), fill=255)
        mask = mask.resize((FUEL_SIZE, FUEL_SIZE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(FUEL_SIZE * 0.035))
        crop.putalpha(mask)
        crop.save(os.path.join(out, f'icon_fuel_{i}.png'), 'PNG', optimize=True)
        print('  fuel', i, os.path.getsize(os.path.join(out, f'icon_fuel_{i}.png')) // 1024, 'KB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default='')
    args = ap.parse_args()
    src = find_src(args.src)
    print('[prepare-grid-bitmaps] src =', src)
    for theme_id, prefix in THEMES.items():
        theme_dir = os.path.join(ROOT, 'themes', theme_id)
        print(theme_id)
        prep_cards(src, theme_dir, prefix)
        prep_fuels(src, theme_dir, prefix)
    print('[prepare-grid-bitmaps] done')


if __name__ == '__main__':
    main()
