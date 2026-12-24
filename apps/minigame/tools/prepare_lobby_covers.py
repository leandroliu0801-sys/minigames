#!/usr/bin/env python3
"""
BoardGame Hub 小游戏版 · 喵喵主题四款玩法大厅封面预处理（S4 返工：喵喵主题四玩法封面）

来源：specs/minigame/assets/covers/*-v2.png（1074×684，已通过用户评审；原始大图 2496×1664）
产物：apps/minigame/src/images/lobby_cover_<gameId>.jpg（1074×684 JPEG q88，与 lobby_cover.jpg 同规格）
  - grid_core    糖果工坊（暹罗猫）   ← candy-workshop-v2.png
  - habitat_core 喵喵林间（缅因猫）   ← kitty-grove-v2.png
  - island_core  喵喵庄园（布偶猫）   ← kitty-manor-v2.png
  - gizmos_core  爆珠糖屋（矮脚猫）   ← popping-house-v2.png
gems_core 喵喵甜品屋继续用 tools/prepare_lobby_cover.py 从加载页插画裁出的 lobby_cover.jpg。

说明：
- PNG 归档 ~1MB/张，JPEG(q88) ~120KB/张，适合放进 4MB 主包。
- 运行时由 main.ts 的 LOBBY_ART_COVERS 按当前玩法取图（缺图回退 lobby_cover.jpg）。
- 依赖 Pillow（仅离线预处理用）。

用法（在 boardgame-hub 根目录）：python3 apps/minigame/tools/prepare_lobby_covers.py
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
APP_ROOT = HERE.parent
REPO_ROOT = APP_ROOT.parent.parent
SRC_DIR = REPO_ROOT / 'specs/minigame/assets/covers'
OUT_DIR = APP_ROOT / 'src/images'

PANEL_W, PANEL_H = 1074, 684
QUALITY = 88

SOURCES = [
    ('candy-workshop-v2.png', 'lobby_cover_grid_core.jpg', '糖果工坊 · 暹罗猫'),
    ('kitty-grove-v2.png', 'lobby_cover_habitat_core.jpg', '喵喵林间 · 缅因猫'),
    ('kitty-manor-v2.png', 'lobby_cover_island_core.jpg', '喵喵庄园 · 布偶猫'),
    ('popping-house-v2.png', 'lobby_cover_gizmos_core.jpg', '爆珠糖屋 · 矮脚猫'),
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for src_name, out_name, label in SOURCES:
        src = SRC_DIR / src_name
        if not src.is_file():
            raise SystemExit(f'[lobby_covers] 缺少源文件：{src}')
        im = Image.open(src).convert('RGB')
        if im.size != (PANEL_W, PANEL_H):
            # 居中裁切到面板比例后缩放（源规格不符时兜底）
            ar = PANEL_W / PANEL_H
            w, h = im.size
            if w / h > ar:
                nw = round(h * ar)
                x0 = (w - nw) // 2
                im = im.crop((x0, 0, x0 + nw, h))
            else:
                nh = round(w / ar)
                y0 = (h - nh) // 2
                im = im.crop((0, y0, w, y0 + nh))
            im = im.resize((PANEL_W, PANEL_H), Image.LANCZOS)
        out = OUT_DIR / out_name
        im.save(out, 'JPEG', quality=QUALITY, optimize=True, subsampling=2, progressive=False)
        kb = out.stat().st_size / 1024
        total += kb
        print(f'[lobby_covers] {src_name} -> {out.relative_to(REPO_ROOT)} ({label}) {PANEL_W}x{PANEL_H}, {kb:.1f} KB')
    print(f'[lobby_covers] 完成：{len(SOURCES)} 张，共 {total:.1f} KB')


if __name__ == '__main__':
    main()
