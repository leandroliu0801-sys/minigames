#!/usr/bin/env python3
"""
《爆珠糖屋》(gizmos_core · 喵喵主题) 素材重设计 v1 · 评审稿归档与合图

输入：工作区 gizmos_gen/*.png（ImageGen 原始大图，1824x2272 卡面 / 2048x2048 爆珠）
输出：
  1) specs/minigame/assets/gizmos/gizmo-gem-*.png  (512x512 归档副本)
     specs/minigame/assets/gizmos/gizmo-card-*.png (800x1000 归档副本)
  2) gizmos_gen/gizmos_review_board.png（22: 标题 + 三组素材 + 中文标注的评审合图）

用法（boardgame-hub 根目录）：
  python3 specs/minigame/exports/prepare_gizmos_review.py [工作区根目录]
"""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

REPO = Path(__file__).resolve().parents[3]
WS = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO.parent / '2026-12-23-15-25-18'
if not (WS / 'gizmos_gen').is_dir():
    WS = REPO.parents[0]
GEN = WS / 'gizmos_gen'
OUT = REPO / 'specs/minigame/assets/gizmos'
FONT = REPO / 'specs/minigame/assets/fonts/ZCOOLKuaiLe-Regular.ttf'

GEMS = [
    ('gem_red.png', 'gizmo-gem-red.png', '草莓糖', 'red · 收集/花费'),
    ('gem_yellow.png', 'gizmo-gem-yellow.png', '柠檬糖', 'yellow · 收集/花费'),
    ('gem_blue.png', 'gizmo-gem-blue.png', '蓝莓糖', 'blue · 收集/花费'),
    ('gem_black.png', 'gizmo-gem-black.png', '可可糖', 'black · 收集/花费'),
]
CARDS = [
    ('card_start.png', 'gizmo-card-start.png', '糖屋小火炉', '起始发明 · 蛋蜜框'),
    ('card_l1p1.png', 'gizmo-card-l1p1.png', '草莓糖勺', '1 级 · 收集 · 薄荷框'),
    ('card_l1b1.png', 'gizmo-card-l1b1.png', '糖霜裱花台', '1 级 · 建造 · 薄荷框'),
    ('card_l2b3.png', 'gizmo-card-l2b3.png', '大烤炉', '2 级 · 建造 · 奶油黄框'),
    ('card_l2r2.png', 'gizmo-card-l2r2.png', '蓝莓研究套件', '2 级 · 研究 · 奶油黄框'),
    ('card_l3b1.png', 'gizmo-card-l3b1.png', '糖屋总装线', '3 级 · 建造 · 樱花粉金边框'),
]
ARCHIVE = ('card_archive.png', 'gizmo-card-archive.png', '档案夹卡背（存档图）', '已存档发明 / 档案夹列表 / 结算页')

CREAM = (255, 246, 236)
INK = (91, 70, 54)
SOFT = (156, 136, 120)
ACCENT = (240, 127, 152)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT), size)


def fit(im: Image.Image, w: int, h: int) -> Image.Image:
    im = im.convert('RGB')
    r = min(w / im.width, h / im.height)
    nw, nh = round(im.width * r), round(im.height * r)
    return im.resize((nw, nh), Image.LANCZOS)


def put(dst: Image.Image, src: Image.Image, x: int, y: int, w: int, h: int, radius: int = 24) -> None:
    """把 src 等比缩进 (w,h) 居中并圆角贴到 dst 的 (x,y)。"""
    im = fit(src, w, h)
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=radius, fill=255)
    dst.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2), mask)


def tile(dst: Image.Image, d: ImageDraw.ImageDraw, img: Image.Image, x: int, y: int, w: int, img_h: int, name: str, sub: str) -> None:
    # 白色贴纸底
    d.rounded_rectangle((x, y, x + w, y + img_h + 96), radius=28, fill=(255, 253, 249), outline=(243, 224, 208), width=3)
    put(dst, img, x + 14, y + 14, w - 28, img_h - 28)
    d.text((x + w // 2, y + img_h + 6), name, font=font(28), fill=INK, anchor='mt')
    d.text((x + w // 2, y + img_h + 46), sub, font=font(19), fill=SOFT, anchor='mt')


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    # 1) 归档副本
    for src, dst, _, _ in GEMS:
        Image.open(GEN / src).convert('RGB').resize((512, 512), Image.LANCZOS).save(OUT / dst, optimize=True)
    for src, dst, _, _ in CARDS + [ARCHIVE]:
        Image.open(GEN / src).convert('RGB').resize((800, 1000), Image.LANCZOS).save(OUT / dst, optimize=True)

    # 2) 评审合图
    W = 2200
    pad = 64
    H = 2500
    board = Image.new('RGB', (W, H), CREAM)
    d = ImageDraw.Draw(board)
    # 顶部柔光色斑
    for (cx, cy, r, col) in [(260, 120, 320, (255, 225, 233)), (1950, 200, 360, (255, 236, 200)), (1100, 2460, 420, (255, 228, 214))]:
        ov = Image.new('RGB', (r * 2, r * 2), CREAM)
        mask = Image.new('L', (r * 2, r * 2), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, r * 2 - 1, r * 2 - 1), fill=90)
        board.paste(Image.blend(Image.new('RGB', (r * 2, r * 2), CREAM), Image.new('RGB', (r * 2, r * 2), col), 0.85), (cx - r, cy - r), mask)

    d.text((pad, 46), '爆珠糖屋 · 素材重设计 v1', font=font(66), fill=INK)
    d.text((pad, 136), '喵喵主题《爆珠糖屋》· 糖果当作爆珠（4 颗）· 发明卡面（6 张）· 存档图（1 张）· 待评审', font=font(28), fill=SOFT)
    d.line((pad, 188, W - pad, 188), fill=(243, 214, 200), width=3)

    # 区 1：爆珠
    y = 214
    d.text((pad, y), '一、爆珠（糖当作爆珠）—— 替换爆珠池 / 费用圆徽 / 常备小图标', font=font(36), fill=ACCENT)
    y += 64
    gw = (W - pad * 2 - 3 * 24) // 4
    for i, (src, _, name, sub) in enumerate(GEMS):
        im = Image.open(GEN / src)
        tile(board, d, im, pad + i * (gw + 24), y, gw, gw, name, sub)
    y += gw + 96 + 48

    # 区 2：发明卡面
    d.text((pad, y), '二、发明卡面（无文字底板；卡名 / 费用 / 分数 / 触发 / 效果由代码后期排字）', font=font(36), fill=ACCENT)
    y += 64
    cw = (W - pad * 2 - 5 * 18) // 6
    for i, (src, _, name, sub) in enumerate(CARDS):
        im = Image.open(GEN / src)
        tile(board, d, im, pad + i * (cw + 18), y, cw, int(cw * 1.25), name, sub)
    y += int(cw * 1.25) + 96 + 48

    # 区 3：存档图
    d.text((pad, y), '三、存档图 —— 已存档的发明盖在档案袋里', font=font(36), fill=ACCENT)
    y += 64
    im = Image.open(GEN / ARCHIVE[0])
    aw = cw * 2 + 18
    put(board, im, pad, y, aw, int(aw * 1.25))
    tx = pad + aw + 60
    d.text((tx, y + 60), ARCHIVE[2], font=font(46), fill=INK)
    for i, line in enumerate([
        '用途：档案夹列表 / 角色「存档」动作 / 结算页「档案 n 张」/ 研究区存档提示',
        '设计：樱花粉奶油竖条纹 + 波点底、糖纸档案袋露出卡角、缎带蝴蝶结、糖果火漆章',
        '下方留白条：后期叠「已存档」等短字；同一张卡背也用于「对手档案（隐藏）」',
        '通过后：去白底 → 写入 themes/cat_patisserie/assets/gizmos_core/ → 对局屏重排',
    ]):
        d.text((tx, y + 150 + i * 52), '· ' + line, font=font(25), fill=INK if i == 0 else SOFT)

    board = board.crop((0, 0, W, min(H, y + int(aw * 1.25) + 80)))
    board.save(GEN / 'gizmos_review_board.png', optimize=True)
    print('archived:', len(list(OUT.glob('gizmo-*.png'))), 'files ->', OUT)
    print('board:', board.size, '->', GEN / 'gizmos_review_board.png')


if __name__ == '__main__':
    main()
