#!/usr/bin/env python3
"""
BoardGame Hub 小游戏版 · 大厅专属封面预处理（S2 返工：大厅奶油可爱风）

来源：specs/minigame/assets/pages/boot-loading-v1-art.png（1536×2688，加载页水彩底图）
产物：apps/minigame/src/images/lobby_cover.jpg
      主卡片封面面板 1074×684（= 设计稿封面框 358×228 的 3x），内容与
      specs/minigame/exports/compose_lobby_v1.py 的封面合成一致：
        - 裁切水彩插画 (0, 620, 1536, 1960)（1536×1340，橘猫厨师 + 烘焙台面）
        - 按面板高度等比缩放后居中，两侧用 36px 边缘条放大 + 高斯模糊补宽（x 方向无缝）
        - 底部 30% 叠奶油白渐隐（rgba(255,247,238,0 → 0.275)），供 Canvas 再叠奶油滴落层
      同时打印猫脸缩略图的源矩形比例（供 Canvas 从本图裁圆形头像）：
        FACE 中心 (0.5w, 0.44478h)，半径 0.22388h —— 猫脸源裁切 (468,916,1068,1516) 经裁切偏移换算而来

说明：
- 原图 PNG 3.2MB；面板 JPEG(q86) 约 0.1MB，放进 4MB 主包无压力。
- Canvas 里直接 drawImage(img, x+2, y+2, w-4, 228) 铺满封面框，不再需要运行时补边。
- 依赖 Pillow（仅离线预处理用，不参与小游戏运行时）。

用法（在 boardgame-hub 根目录）：python3 apps/minigame/tools/prepare_lobby_cover.py
"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP_ROOT = HERE.parent
REPO_ROOT = APP_ROOT.parent.parent
SRC = REPO_ROOT / 'specs/minigame/assets/pages/boot-loading-v1-art.png'
OUT = APP_ROOT / 'src/images/lobby_cover.jpg'

# 设计稿封面框（逻辑 358×230，见 compose_lobby_v1.py cov_x0..cov_y1）→ 面板 3x
PANEL_W, PANEL_H = 1074, 684
CROP = (0, 620, 1536, 1960)
SIDE_STRIP_SRC = 36      # compose: art_r.crop 的 36px（4x 面板 px）；面板 3x → 27
SIDE_STRIP_EXTRA = 24    # compose: 侧条向插画下方多盖 24px（4x）；3x → 18
BLUR = 30                # compose: GaussianBlur(10*4) on 4x；3x → 30
QUALITY = 86


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    art = Image.open(SRC).convert('RGB').crop(CROP)  # 1536×1340
    # 插画按面板高度等比缩放
    art_w = round(art.width * PANEL_H / art.height)
    art_r = art.resize((art_w, PANEL_H), Image.LANCZOS)
    panel = Image.new('RGB', (PANEL_W, PANEL_H))
    side_w = (PANEL_W - art_w) // 2
    # 左右侧条：取插画左右边缘 27px 横向拉伸 + 高斯模糊 30px，盖到插画下方 18px
    strip_src = round(SIDE_STRIP_SRC * PANEL_W / 1432)  # 36 * 0.75 = 27
    strip_dst = side_w + round(SIDE_STRIP_EXTRA * PANEL_W / 1432)  # side + 18
    left = art_r.crop((0, 0, strip_src, PANEL_H)).resize((strip_dst, PANEL_H), Image.BICUBIC)
    left = left.filter(ImageFilter.GaussianBlur(BLUR))
    right = art_r.crop((art_w - strip_src, 0, art_w, PANEL_H)).resize((strip_dst, PANEL_H), Image.BICUBIC)
    right = right.filter(ImageFilter.GaussianBlur(BLUR))
    panel.paste(left, (0, 0))
    panel.paste(right, (PANEL_W - strip_dst, 0))
    panel.paste(art_r, (side_w, 0))
    # 底部 30% 奶油白渐隐（与 compose 的 shade 一致）
    shade = Image.new('RGBA', (PANEL_W, PANEL_H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for yy in range(int(PANEL_H * 0.7), PANEL_H):
        t = (yy - PANEL_H * 0.7) / (PANEL_H * 0.3)
        sd.line([(0, yy), (PANEL_W, yy)], fill=(255, 247, 238, int(70 * t)))
    panel = Image.alpha_composite(panel.convert('RGBA'), shade).convert('RGB')
    panel.save(OUT, 'JPEG', quality=QUALITY, optimize=True, subsampling=2, progressive=False)

    # 猫脸缩略图源矩形比例（原图裁切 (468,916,1068,1516) → 在裁切图内的相对位置）
    cx = (768 - CROP[0]) / (CROP[2] - CROP[0])      # 0.5
    cy = (1216 - CROP[1]) / (CROP[3] - CROP[1])     # 0.44478
    r = 300 / (CROP[3] - CROP[1])                   # 0.22388
    print(f'[lobby_cover] {SRC.name} -> {OUT.relative_to(REPO_ROOT)}: {PANEL_W}x{PANEL_H}, '
          f'{OUT.stat().st_size / 1024:.1f} KB')
    print(f'[lobby_cover] FACE cx={cx:.5f}*w  cy={cy:.5f}*h  r={r:.5f}*h  (side={side_w}, art_w={art_w})')


if __name__ == '__main__':
    main()
