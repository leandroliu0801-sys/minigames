#!/usr/bin/env python3
"""
S9 前置 · 《糖果工坊》(cat_patisserie) / 《电力公司》(classic_grid) UI 评审稿 v1
归档副本 + 评审合图

输入：工作区 grid_gen/*.png（ImageGen 原始大图）
输出：
  1) specs/minigame/assets/grid/<theme>/fuels/fuel_{1..4}.png   (512x512)
     specs/minigame/assets/grid/<theme>/plants/{fuel_1..4,hybrid,eco}.png (640x800)
     specs/minigame/assets/grid/<theme>/map.png                 (1600x1168)
     specs/minigame/assets/grid/<theme>/pages/{1..5}_*.jpg      (720x1260)
  2) grid_gen/grid_review_cat_patisserie.png / grid_review_classic_grid.png
  3) verify/S9_UI评审_糖果工坊.png / S9_UI评审_电力公司.png（合图副本）

用法（boardgame-hub 根目录）：
  python3 specs/minigame/exports/prepare_grid_review.py [工作区根目录]
"""
from pathlib import Path
import shutil
import sys
from PIL import Image, ImageDraw, ImageFont

REPO = Path(__file__).resolve().parents[3]
WS = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO.parent / '2026-12-23-15-25-18'
if not (WS / 'grid_gen').is_dir():
    WS = REPO.parents[0]
GEN = WS / 'grid_gen'
OUT = REPO / 'specs/minigame/assets/grid'
VERIFY = WS / 'verify'
FONT = REPO / 'specs/minigame/assets/fonts/ZCOOLKuaiLe-Regular.ttf'

CAT = dict(
    key='cat',
    board='grid_review_cat_patisserie.png',
    verify='S9_UI评审_糖果工坊.png',
    title='糖果工坊 · UI 评审稿 v1',
    sub='喵喵主题《糖果工坊》（cat_patisserie）· 四种糖料图标（4）· 六种烤炉卡面（6）· 地图底图（1）· 页面（5）· 待评审',
    bg=(255, 246, 236), card=(255, 253, 249), border=(243, 224, 208),
    ink=(91, 70, 54), soft=(156, 136, 120), accent=(240, 127, 152), accent2=(107, 170, 112),
    fuels=[('cat_fuel_1.png', 'fuel_1.png', '糖块', '燃料 1 · 粉 #f2a6c0 · 糖块烤炉用'),
           ('cat_fuel_2.png', 'fuel_2.png', '糖浆', '燃料 2 · 琥珀 #d98a3c · 糖浆汽水机用'),
           ('cat_fuel_3.png', 'fuel_3.png', '糖纸', '燃料 3 · 蓝紫 #8b8fc7 · 糖纸焚化炉用'),
           ('cat_fuel_4.png', 'fuel_4.png', '跳跳糖', '燃料 4 · 玫红 #e2557f · 跳跳糖反应堆用')],
    plants=[('cat_plant_1.png', 'fuel_1.png', '糖块烤炉', '燃料：糖块'),
            ('cat_plant_2.png', 'fuel_2.png', '糖浆汽水机', '燃料：糖浆'),
            ('cat_plant_3.png', 'fuel_3.png', '糖纸焚化炉', '燃料：糖纸'),
            ('cat_plant_4.png', 'fuel_4.png', '跳跳糖反应堆', '燃料：跳跳糖'),
            ('cat_plant_5.png', 'hybrid.png', '双拼烤炉', '燃料：糖块 + 糖浆'),
            ('cat_plant_6.png', 'eco.png', '阳光风车', '环保 · 免糖料')],
    map=('cat_map.png', '糖果大陆 · 地图底图'),
    map_notes=[
        '用途：地图页签底图 / 城市建造抽屉背景；甜点大陆分 6 个口味区：草莓丘、薄荷原、蜂蜜田、蜜桃园、蓝莓山、汽水湖',
        '底图只画地形与装饰小路，不含 42 个甜品镇节点与糖管；节点坐标、糖管由代码叠加（对齐主题包 cityNodes）',
        '城镇节点：奶油圆点 + 棕描边；已开店压糖果屋小棋子（粉 / 蓝 / 绿 / 黄四色对应 4 位玩家）',
        '可开店：绿色虚线圈；已建糖管：按玩家色描粗的条纹糖管；拖动 / 缩放 / 复位同地图页签',
        '落地：压成 1000×760 底图替换 themes/cat_patisserie/assets/grid_core/board/usa.svg（现为占位）',
    ],
    pages=[('cat_page_plants.png', '① 对局主屏 · 烤炉页签', '顶栏 / 回合条 / 四页签 / 当前市场 4 张 + 未来市场 / 我的烤炉 / 对手 / 底栏主按钮「提名并开价」'),
           ('cat_page_fuel.png', '② 对局主屏 · 糖料页签', '四种糖料逐行：图标 + 存量 + 单价 + 价格轨道；展开购买步进（− / 数量 / + / 确认购买 / 取消）；底栏「结束采购」'),
           ('cat_page_map.png', '③ 对局主屏 · 地图页签', '地图可拖动缩放；城镇节点 + 糖果屋 + 糖管；图例 + 复位；底栏「结束铺设」'),
           ('cat_page_build.png', '④ 城市建造抽屉', '底部抽屉：店铺位 / 糖管费用 / 店铺位费用 / 合计 / 现金变化；底栏「确认开店」+「关闭」'),
           ('cat_page_result.png', '⑤ 结算页', '对局结束 / 按可供电小镇数排名 / 每名「小镇 · 现金 · 烤炉」/「再来一局」+「返回大厅」')],
    foot='说明：本稿为无文字底板 + 后期排字评审稿（卡号 / 燃料 / 产能 / 页签文字最终由代码用词表排字）；图内页面文字为示意，最终以 themes/cat_patisserie/packs/grid_core.json 词表为准。',
)

CLS = dict(
    key='cls',
    board='grid_review_classic_grid.png',
    verify='S9_UI评审_电力公司.png',
    title='电力公司 · UI 评审稿 v1',
    sub='经典主题《电力公司》（classic_grid）· 四种燃料图标（4）· 六种电厂卡面（6）· 地图底图（1）· 页面（5）· 待评审',
    bg=(246, 234, 208), card=(251, 243, 223), border=(203, 177, 136),
    ink=(51, 38, 26), soft=(143, 122, 94), accent=(169, 60, 44), accent2=(63, 125, 79),
    fuels=[('cls_fuel_1.png', 'fuel_1.png', '煤炭', '燃料 1 · 煤棕 #6a5140 · 煤炭电厂用'),
           ('cls_fuel_2.png', 'fuel_2.png', '石油', '燃料 2 · 钢蓝灰 #3b4852 · 石油电厂用'),
           ('cls_fuel_3.png', 'fuel_3.png', '垃圾', '燃料 3 · 赭金 #c49a2c · 垃圾电厂用'),
           ('cls_fuel_4.png', 'fuel_4.png', '铀', '燃料 4 · 砖红 #b0402f · 核电厂用')],
    plants=[('cls_plant_1.png', 'fuel_1.png', '煤炭电厂', '燃料：煤炭'),
            ('cls_plant_2.png', 'fuel_2.png', '石油电厂', '燃料：石油'),
            ('cls_plant_3.png', 'fuel_3.png', '垃圾电厂', '燃料：垃圾'),
            ('cls_plant_4.png', 'fuel_4.png', '核电厂', '燃料：铀'),
            ('cls_plant_5.png', 'hybrid.png', '混合电厂', '燃料：煤炭 + 石油'),
            ('cls_plant_6.png', 'eco.png', '环保电厂', '免燃料')],
    map=('cls_map.png', '美国地图 · 地图底图'),
    map_notes=[
        '用途：地图页签底图 / 城市建造抽屉背景；6 个区域用低沉复古色：紫、绿、赭金、砖红、棕、橄榄',
        '底图只画州界、山脉、河流与大湖，不含 42 个城市节点与连接线；节点坐标由代码叠加（对齐主题包 cityNodes）',
        '城市节点：羊皮纸圆点 + 深棕描边；已建城压小房屋（砖红 / 钢蓝 / 绿 / 赭金四色对应 4 位玩家）',
        '可建造：绿色虚线圈；已建连接：按玩家色描粗的墨线；拖动 / 缩放 / 复位同地图页签',
        '落地：压成 1000×760 底图替换 themes/classic_grid/assets/grid_core/board/usa.svg（现为程序化占位）',
    ],
    pages=[('cls_page_plants.png', '① 对局主屏 · 电厂页签', '顶栏 / 回合条 / 四页签 / 当前市场 4 张 + 未来市场 / 我的电厂 / 对手 / 底栏主按钮「提名并开价」'),
           ('cls_page_fuel.png', '② 对局主屏 · 燃料页签', '四种燃料逐行：图标 + 存量 + 单价 + 价格轨道；展开购买步进（− / 数量 / + / 确认购买 / 取消）；底栏「结束采购」'),
           ('cls_page_map.png', '③ 对局主屏 · 地图页签', '地图可拖动缩放；城市节点 + 房屋 + 连接线；图例 + 复位；底栏「结束铺设」'),
           ('cls_page_build.png', '④ 城市建造抽屉', '底部抽屉：建筑位 / 连接费用 / 建筑位费用 / 合计 / 现金变化；底栏「确认建造」+「关闭」'),
           ('cls_page_result.png', '⑤ 结算页', '对局结束 / 按可供电城市数排名 / 每名「城市 · 现金 · 电厂」/「再来一局」+「返回大厅」')],
    foot='说明：本稿为无文字底板 + 后期排字评审稿（卡号 / 燃料 / 产能 / 页签文字最终由代码用词表排字）；图内页面文字为示意，最终以 themes/classic_grid/packs/grid_core.json 词表为准。',
)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT), size)


def fit(im: Image.Image, w: int, h: int) -> Image.Image:
    im = im.convert('RGB')
    r = min(w / im.width, h / im.height)
    nw, nh = round(im.width * r), round(im.height * r)
    return im.resize((nw, nh), Image.LANCZOS)


def put(dst: Image.Image, src: Image.Image, x: int, y: int, w: int, h: int, radius: int = 24) -> None:
    im = fit(src, w, h)
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=radius, fill=255)
    dst.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2), mask)


def wrap(d: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, max_w: int):
    lines, cur = [], ''
    for ch in text:
        if ch == '\n':
            lines.append(cur)
            cur = ''
            continue
        if d.textlength(cur + ch, font=f) > max_w and cur:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def sub_block(d, text, cx, y, f, fill, max_w, line_gap=6, center=True):
    """居中绘多行小字，返回结束 y。"""
    lines = wrap(d, text, f, max_w)
    lh = f.size + line_gap
    for i, ln in enumerate(lines):
        x = cx if center else cx
        d.text((x, y + i * lh), ln, font=f, fill=fill, anchor='mt' if center else 'lt')
    return y + len(lines) * lh


def tile(d, dst, img, x, y, w, img_h, name, sub, c, sub_font=19, lines=2) -> int:
    """白/奶油贴纸底 + 圆角图 + 名称 + 多行小字；返回卡片总高。"""
    f_name, f_sub = font(27), font(sub_font)
    lh = sub_font + 6
    sub_h = lh * lines
    total = img_h + 60 + sub_h + 14
    d.rounded_rectangle((x, y, x + w, y + total), radius=28, fill=c['card'], outline=c['border'], width=3)
    put(dst, img, x + 14, y + 14, w - 28, img_h - 28)
    d.text((x + w // 2, y + img_h + 2), name, font=f_name, fill=c['ink'], anchor='mt')
    sub_block(d, sub, x + w // 2, y + img_h + 42, f_sub, c['soft'], w - 24, line_gap=6, center=True)
    return total


def archive(c: dict) -> None:
    theme_dir = OUT / ('cat_patisserie' if c['key'] == 'cat' else 'classic_grid')
    for sub in ['fuels', 'plants', 'pages']:
        (theme_dir / sub).mkdir(parents=True, exist_ok=True)
    for src, dst, _, _ in c['fuels']:
        Image.open(GEN / src).convert('RGB').resize((512, 512), Image.LANCZOS).save(theme_dir / 'fuels' / dst, optimize=True)
    for src, dst, _, _ in c['plants']:
        Image.open(GEN / src).convert('RGB').resize((640, 800), Image.LANCZOS).save(theme_dir / 'plants' / dst, optimize=True)
    Image.open(GEN / c['map'][0]).convert('RGB').resize((1600, 1168), Image.LANCZOS).save(theme_dir / 'map.png', optimize=True)
    for i, (src, _, _) in enumerate(c['pages'], 1):
        Image.open(GEN / src).convert('RGB').resize((720, 1260), Image.LANCZOS).save(
            theme_dir / 'pages' / f'{i:02d}.jpg', quality=88, optimize=True)


def build_board(c: dict) -> Image.Image:
    W, pad = 2200, 64
    H0 = 6200
    board = Image.new('RGB', (W, H0), c['bg'])
    d = ImageDraw.Draw(board)
    y = 0

    # 标题
    d.text((pad, 46), c['title'], font=font(66), fill=c['ink'])
    d.text((pad, 136), c['sub'], font=font(28), fill=c['soft'])
    d.line((pad, 188, W - pad, 188), fill=c['border'], width=3)
    y = 214

    # 一、资源
    d.text((pad, y), '一、四种' + ('糖料' if c['key'] == 'cat' else '燃料') + ' —— 用于电厂卡底栏、市场行图标、工坊页燃料池（图标）', font=font(36), fill=c['accent'])
    y += 62
    gw = (W - pad * 2 - 3 * 24) // 4
    for i, (src, _, name, sub) in enumerate(c['fuels']):
        im = Image.open(GEN / src)
        tile(d, board, im, pad + i * (gw + 24), y, gw, gw, name, sub, c, sub_font=19, lines=1)
    y += gw + 60 + 25 + 14 + 44

    # 二、电厂卡面
    d.text((pad, y), '二、六种' + ('烤炉' if c['key'] == 'cat' else '电厂') + '卡面（4:5 · 无文字底板；卡号 / 燃料 / 产能由代码后期排字）', font=font(36), fill=c['accent'])
    y += 62
    cw = (W - pad * 2 - 5 * 18) // 6
    img_h = int(cw * 1.25) + 22
    for i, (src, _, name, sub) in enumerate(c['plants']):
        im = Image.open(GEN / src)
        tile(d, board, im, pad + i * (cw + 18), y, cw, img_h, name, sub, c, sub_font=18, lines=1)
    y += img_h + 60 + 24 + 14 + 44

    # 三、地图
    d.text((pad, y), '三、' + c['map'][1] + ('（4:3 · 不含城镇节点与连接线）' if c['key'] == 'cat' else '（4:3 · 不含城市节点与连接线）'), font=font(36), fill=c['accent'])
    y += 62
    mw, mh = 1180, 890
    im = Image.open(GEN / c['map'][0])
    d.rounded_rectangle((pad, y, pad + mw, y + mh), radius=28, fill=c['card'], outline=c['border'], width=3)
    put(board, im, pad + 16, y + 16, mw - 32, mh - 32)
    tx = pad + mw + 44
    tw = W - pad - tx
    d.text((tx, y + 8), c['map'][1], font=font(34), fill=c['ink'])
    ty = y + 66
    for i, line in enumerate(c['map_notes']):
        d.text((tx, ty), f'{i + 1}.', font=font(23), fill=c['accent2'] if c['key'] == 'cat' else c['accent'])
        ty = sub_block(d, line, tx + 34, ty, font(23), c['ink'] if i == 0 else c['soft'], tw - 34, line_gap=7, center=False)
        ty += 16
    y += mh + 46

    # 四、页面
    d.text((pad, y), '四、页面（9:16 竖屏 · 按 Web 版布局：顶栏 / 回合条 / 四页签 / 内容区 / 底部行动条 / 底部抽屉）', font=font(36), fill=c['accent'])
    y += 62
    pw = (W - pad * 2 - 4 * 20) // 5
    ph = int(pw * 2688 / 1536)
    name_f, sub_f = font(25), font(18)
    # 计算本区统一卡片高度（按最长小字行数）
    max_lines = 1
    tmp_d = ImageDraw.Draw(board)
    for _, _, sub in c['pages']:
        max_lines = max(max_lines, len(wrap(tmp_d, sub, sub_f, pw - 24)))
    lh = 18 + 6
    card_h = ph + 54 + lh * max_lines + 18
    for i, (src, name, sub) in enumerate(c['pages']):
        x = pad + i * (pw + 20)
        im = Image.open(GEN / src)
        d.rounded_rectangle((x, y, x + pw, y + card_h), radius=28, fill=c['card'], outline=c['border'], width=3)
        put(board, im, x + 12, y + 12, pw - 24, ph - 24)
        d.text((x + pw // 2, y + ph + 4), name, font=name_f, fill=c['ink'], anchor='mt')
        sub_block(d, sub, x + pw // 2, y + ph + 42, sub_f, c['soft'], pw - 24, line_gap=6, center=True)
    y += card_h + 40

    # 脚注
    for ln in wrap(d, c['foot'], font(21), W - pad * 2):
        d.text((pad, y), ln, font=font(21), fill=c['soft'])
        y += 30
    y += 28

    return board.crop((0, 0, W, y)), y


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    VERIFY.mkdir(parents=True, exist_ok=True)
    for c in (CAT, CLS):
        archive(c)
        board, h = build_board(c)
        board.save(GEN / c['board'], optimize=True)
        shutil.copyfile(GEN / c['board'], VERIFY / c['verify'])
        print('board:', c['board'], board.size, '->', VERIFY / c['verify'])
    for c in (CAT, CLS):
        theme = 'cat_patisserie' if c['key'] == 'cat' else 'classic_grid'
        files = sorted((OUT / theme).rglob('*'))
        print(theme, sum(1 for f in files if f.is_file()), 'files')


if __name__ == '__main__':
    main()
