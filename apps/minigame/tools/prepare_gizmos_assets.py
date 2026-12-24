#!/usr/bin/env python3
"""
BoardGame Hub 小游戏版 · 《爆珠糖屋》（gizmos_core · 喵喵主题）素材预处理

来源（已通过用户评审「素材通过，填充到界面」，2026-12-24）：specs/minigame/assets/gizmos/gizmo-*.png
  - gizmo-gem-{red,yellow,blue,black}.png  → 圆形透明糖果（去白底 + 白边贴纸环保留）→ themes/cat_patisserie/assets/gizmos_core/resources/<c>.png (192×192 PNG)
  - gizmo-card-{start,l1p1,l1b1,l2b3,l2r2,l3b1}.png → 发明卡面 480×600 JPEG q84 → themes/cat_patisserie/assets/gizmos_core/cards/art/<cardId>.jpg
  - gizmo-card-archive.png → 存档卡背 360×450 JPEG q86 → themes/cat_patisserie/assets/gizmos_core/decor/archive.jpg

爆珠去底算法：以「明显有颜色（chroma>48）或偏暗（max<200）」的像素求圆心与最大半径（含顶部绿叶蒂 / 糖霜星点），
外扩少量留白后做圆形alpha蒙版（512 空间 2× 超采样 + 0.8 高斯羽化），因此保留一圈白边贴纸感，放在奶油底/粉底上都是圆糖贴纸。

依赖 Pillow（仅离线预处理用）。用法（boardgame-hub 根目录）：
  python3 apps/minigame/tools/prepare_gizmos_assets.py
"""
from pathlib import Path
import math
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
APP_ROOT = HERE.parent
REPO_ROOT = APP_ROOT.parent.parent
SRC_DIR = REPO_ROOT / 'specs/minigame/assets/gizmos'
OUT_ROOT = REPO_ROOT / 'themes/cat_patisserie/assets/gizmos_core'

GEM_SRC = [
    ('gizmo-gem-red.png', 'red.png', '草莓糖'),
    ('gizmo-gem-yellow.png', 'yellow.png', '柠檬糖'),
    ('gizmo-gem-blue.png', 'blue.png', '蓝莓糖'),
    ('gizmo-gem-black.png', 'black.png', '可可糖'),
]
GEM_SIZE = 192
GEM_PAD_FRAC = 0.02

CARD_SRC = [
    ('gizmo-card-start.png', 'start.jpg', '糖屋小火炉（起始）'),
    ('gizmo-card-l1p1.png', 'l1-p1.jpg', '草莓糖勺（1 级·收集）'),
    ('gizmo-card-l1b1.png', 'l1-b1.jpg', '糖霜裱花台（1 级·建造）'),
    ('gizmo-card-l2b3.png', 'l2-b3.jpg', '大烤炉（2 级·建造）'),
    ('gizmo-card-l2r2.png', 'l2-r2.jpg', '蓝莓研究套件（2 级·研究）'),
    ('gizmo-card-l3b1.png', 'l3-b1.jpg', '糖屋总装线（3 级·建造）'),
]
# 第二批：随机分配给其余 67 张发明卡的补充卡面（2026-12-24 用户「就用这些吧，随机分给 73 张发明」）
# 原图归档在 specs/minigame/assets/gizmos/cards2/card_<cardId>.png；同样压成 480×600 JPEG q84
CARD2_DIR = SRC_DIR / 'cards2'
CARD2_IDS = ['l1-p2', 'l1-p3', 'l1-p4', 'l1-b2', 'l1-b3', 'l1-b4', 'l1-f1', 'l1-f2', 'l1-f3', 'l1-f4']
CARD_SIZE = (480, 600)
CARD_QUALITY = 84
ARCHIVE_SRC = ('gizmo-card-archive.png', 'archive.jpg', '档案夹卡背（存档图）')
ARCHIVE_SIZE = (360, 450)
ARCHIVE_QUALITY = 86


def cut_gem(src: Path, dst: Path) -> None:
    im = Image.open(src).convert('RGBA').resize((512, 512), Image.LANCZOS)
    px = im.load()
    xs, ys = [], []
    for y in range(512):
        for x in range(512):
            r, g, b, _ = px[x, y]
            if (max(r, g, b) - min(r, g, b)) > 48 or max(r, g, b) < 200:
                xs.append(x)
                ys.append(y)
    if not xs:
        raise SystemExit(f'[gizmos] 找不到糖果主体：{src}')
    cx = (min(xs) + max(xs)) / 2
    cy = (min(ys) + max(ys)) / 2
    rad = max(math.hypot(x - cx, y - cy) for x, y in zip(xs, ys)) + 512 * GEM_PAD_FRAC
    # 2x 超采样圆形蒙版 + 羽化
    mask = Image.new('L', (1024, 1024), 0)
    ImageDraw.Draw(mask).ellipse((cx * 2 - rad * 2, cy * 2 - rad * 2, cx * 2 + rad * 2, cy * 2 + rad * 2), fill=255)
    mask = mask.resize((512, 512), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(mask)
    half = int(math.ceil(rad)) + 2
    box = (int(cx - half), int(cy - half), int(cx + half), int(cy + half))
    out = im.crop(box).resize((GEM_SIZE, GEM_SIZE), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, optimize=True)
    print(f'[gizmos] 爆珠 {dst.relative_to(REPO_ROOT)}  {out.size}  {dst.stat().st_size / 1024:.1f} KB')


def convert(src: Path, dst: Path, size, quality: int, label: str) -> None:
    im = Image.open(src).convert('RGB')
    if im.size != size:
        im = im.resize(size, Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, 'JPEG', quality=quality, optimize=True, progressive=True)
    print(f'[gizmos] {label} {dst.relative_to(REPO_ROOT)}  {im.size}  {dst.stat().st_size / 1024:.1f} KB')


def main() -> None:
    if not SRC_DIR.is_dir():
        raise SystemExit(f'[gizmos] 缺少评审归档目录：{SRC_DIR}')
    for s, d, _ in GEM_SRC:
        cut_gem(SRC_DIR / s, OUT_ROOT / 'resources' / d)
    for s, d, label in CARD_SRC:
        convert(SRC_DIR / s, OUT_ROOT / 'cards/art' / d, CARD_SIZE, CARD_QUALITY, label)
    for cid in CARD2_IDS:
        convert(CARD2_DIR / f'card_{cid}.png', OUT_ROOT / 'cards/art' / f'{cid}.jpg', CARD_SIZE, CARD_QUALITY, f'补充卡面 {cid}')
    s, d, label = ARCHIVE_SRC
    convert(SRC_DIR / s, OUT_ROOT / 'decor' / d, ARCHIVE_SIZE, ARCHIVE_QUALITY, label)


if __name__ == '__main__':
    main()
