"""喵喵甜品屋 · 大厅主页设计稿 v1（奶油可爱风）合成脚本 —— 规范先行产物（2026-12-23）。

用法： python3 specs/minigame/exports/compose_lobby_v1.py
输入： assets/pages/boot-loading-v1-art.png（加载页水彩插画底图，裁切作主卡片封面 + 猫脸缩略图）
      assets/fonts/ZCOOLKuaiLe-Regular.ttf（站酷快乐体，SIL OFL）
      assets/fonts/Baloo2.ttf（Baloo 2，SIL OFL）
      macOS 系统字体 Hiragino Sans GB.ttc（正文；非 macOS 可替换为任一中文无衬线字体）
输出： assets/pages/lobby-v1.png（780×1688 RGB）
方法： 4x 逻辑坐标（390×844）PIL 合成 → LANCZOS 缩至 780×1688；随机数固定 Random(11)，输出可复现。
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import math, random
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = HERE.parent                       # specs/minigame
ASSETS = SPEC / 'assets'
S = 4
W, H = 390 * S, 844 * S
PW, PH = 780, 1688
OUT = str(ASSETS / 'pages' / 'lobby-v1.png')
ART = str(ASSETS / 'pages' / 'boot-loading-v1-art.png')
CUTE = str(ASSETS / 'fonts' / 'ZCOOLKuaiLe-Regular.ttf')
BRAND = str(ASSETS / 'fonts' / 'Baloo2.ttf')
HEITI = '/System/Library/Fonts/Hiragino Sans GB.ttc'


def hx(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mixc(a, pa, b):
    return tuple(round(a[i] * pa + b[i] * (1 - pa)) for i in range(3))


def with_a(c, a):
    return (c[0], c[1], c[2], a)


PRIMARY = hx('#FF8FA3')
PRIMARY_LIGHT = hx('#FFC3CF')
PRIMARY_TOP = hx('#FFB6C5')
PRIMARY_DEEP = hx('#F0728A')
PRIMARY_LIP = hx('#D95C76')
PRIMARY_TEXT = hx('#7A3F4C')
PRIMARY_TEXT_SOFT = hx('#A65C6D')

HONEY = hx('#FFC857')
HONEY_TOP = hx('#FFE7A6')
HONEY_BOT = hx('#FFD07A')
HONEY_LIP = hx('#E2A643')
HONEY_TEXT = hx('#825A24')

SURFACE = hx('#FFFDF9')
CREAM_TOP = hx('#FFFCF6')
CREAM_BOT = hx('#FFF3E6')
CREAM_BORDER = hx('#F4DECC')
TEXT = hx('#5B4636')
MUTED = hx('#9C8878')
SOFT = hx('#B6A08F')
GOLD = hx('#F6BE52')

MINT = hx('#8FD6B4')
MINT_DEEP = hx('#63AE86')

img = Image.new('RGBA', (W, H), (255, 255, 255, 255))


def font_cute(size):
    return ImageFont.truetype(CUTE, int(round(size * S)))


def font_body(size, weight='W6'):
    return ImageFont.truetype(HEITI, int(round(size * S)), index=2 if weight == 'W6' else 0)


def font_brand(size):
    f = ImageFont.truetype(BRAND, int(round(size * S)))
    try:
        f.set_variation_by_name('ExtraBold')
    except Exception:
        pass
    return f


def rr_mask(w, h, r):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), radius=int(round(r)), fill=255)
    return m


def grad_rr_layer(w, h, r, top, bottom, horizontal=False):
    grad = Image.new('RGB', (w, h))
    gd = ImageDraw.Draw(grad)
    if horizontal:
        for x in range(w):
            t = x / max(1, w - 1)
            gd.line([(x, 0), (x, h)], fill=tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    else:
        for y in range(h):
            t = y / max(1, h - 1)
            gd.line([(0, y), (w, y)], fill=tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(grad, (0, 0), rr_mask(w, h, r))
    return out


def comp(layer, x, y):
    img.alpha_composite(layer, (int(round(x)), int(round(y))))


def shadow_rr(box, radius, blur, offset, color):
    x0, y0, x1, y1 = [int(round(v * S)) for v in box]
    w, h = x1 - x0, y1 - y0
    blur_px = blur * S
    ox, oy = int(round(offset[0] * S)), int(round(offset[1] * S))
    pad = int(blur_px * 3 + abs(ox) + abs(oy) + 8)
    layer = Image.new('RGBA', (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle((pad + ox, pad + oy, pad + ox + w, pad + oy + h), radius=int(round(radius * S)), fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(blur_px))
    img.alpha_composite(layer, (x0 - pad, y0 - pad))


def grad_rr(box, radius, top, bottom, horizontal=False):
    x0, y0, x1, y1 = [int(round(v * S)) for v in box]
    w, h = x1 - x0, y1 - y0
    layer = grad_rr_layer(w, h, radius * S, top, bottom, horizontal)
    comp(layer, x0, y0)


def stroke_rr(box, radius, color, width):
    x0, y0, x1, y1 = [int(round(v * S)) for v in box]
    w, h = x1 - x0, y1 - y0
    layer = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle((1, 1, w, h), radius=int(round(radius * S)), outline=color, width=max(1, int(round(width * S))))
    comp(layer, x0 - 1, y0 - 1)


def gloss_layer(w, h, r, alpha=80, inset=4, height_ratio=0.42, spec=True, spec_alpha=130):
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ix = int(inset * S)
    iy = int(inset * S * 0.75)
    bh = int(h * height_ratio)
    if bh > 2 * iy:
        ld.rounded_rectangle((ix, iy, w - ix, iy + bh), radius=max(2, bh // 2), fill=(255, 255, 255, alpha))
    if spec:
        sx0 = int(w * 0.13)
        sy0 = int(h * 0.13)
        ld.ellipse((sx0, sy0, sx0 + int(w * 0.2), sy0 + int(h * 0.14)), fill=(255, 255, 255, spec_alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(1.6 * S))
    m = rr_mask(w, h, r)
    a = ImageChops.multiply(layer.getchannel('A'), m)
    layer.putalpha(a)
    return layer


def add_gloss(box, radius, **kw):
    x0, y0, x1, y1 = [int(round(v * S)) for v in box]
    w, h = x1 - x0, y1 - y0
    comp(gloss_layer(w, h, radius * S, **kw), x0, y0)


def glossy_pill(box, radius, top, bottom, lip_color=None, lip_h=0, border=(255, 255, 255, 240), border_w=2.0,
                shadow_color=(216, 112, 134, 95), shadow_blur=14, shadow_dy=6, hard_shadow=True,
                gloss_alpha=82, gloss_inset=4, gloss_ratio=0.42, spec=True):
    x0, y0, x1, y1 = box
    body_box = (x0, y0, x1, y1)
    if lip_h > 0:
        shadow_rr((x0, y0 + lip_h, x1, y1 + lip_h), radius, shadow_blur, (0, shadow_dy), shadow_color)
    else:
        shadow_rr(body_box, radius, shadow_blur, (0, shadow_dy), shadow_color)
    if hard_shadow:
        base_y = lip_h if lip_h > 0 else 0
        shadow_rr((x0, y0 + base_y + 1.2, x1, y1 + base_y + 1.2), radius, 2.2, (0, 0.8), (120, 78, 68, 52))
    if lip_h > 0 and lip_color is not None:
        grad_rr((x0, y0 + lip_h, x1, y1 + lip_h), radius, lip_color, mixc(lip_color, 0.85, (0, 0, 0)))
    grad_rr(body_box, radius, top, bottom)
    add_gloss(body_box, radius, alpha=gloss_alpha, inset=gloss_inset, height_ratio=gloss_ratio, spec=spec)
    if border_w > 0:
        stroke_rr(body_box, radius, border, border_w)


def cream_pill(box, radius, top=(255, 255, 255), bottom=CREAM_BOT, border=CREAM_BORDER, border_w=1.6,
               shadow=True, shadow_blur=10, shadow_dy=4, gloss=True, gloss_alpha=95, outer_white=0):
    x0, y0, x1, y1 = box
    if outer_white > 0:
        grad_rr((x0 - outer_white, y0 - outer_white, x1 + outer_white, y1 + outer_white), radius + outer_white, (255, 255, 255), (255, 251, 245))
    if shadow:
        shadow_rr((x0, y0, x1, y1), radius + outer_white, shadow_blur, (0, shadow_dy), (158, 106, 86, 48))
        shadow_rr((x0, y0, x1, y1), radius + outer_white, 2.0, (0, 1.2), (150, 110, 86, 46))
    grad_rr(box, radius, top, bottom)
    if gloss:
        add_gloss(box, radius, alpha=gloss_alpha, inset=3.5, height_ratio=0.4, spec=False)
    if border_w > 0:
        stroke_rr(box, radius, border, border_w)


# ============================================================================
# 1) Background: cream gradient + soft pastel blobs + grain + sprinkles
# ============================================================================

STOPS = [(0.0, hx('#FFFCF6')), (0.42, hx('#FFF4E6')), (0.74, hx('#FFEADC')), (1.0, hx('#FFE1D1'))]
bg = Image.new('RGB', (W, H))
bgd = ImageDraw.Draw(bg)
for y in range(H):
    t = y / max(1, H - 1)
    for i in range(len(STOPS) - 1):
        if STOPS[i][0] <= t <= STOPS[i + 1][0]:
            f = (t - STOPS[i][0]) / max(1e-6, STOPS[i + 1][0] - STOPS[i][0])
            c = tuple(round(STOPS[i][1][k] + (STOPS[i + 1][1][k] - STOPS[i][1][k]) * f) for k in range(3))
            break
    bgd.line([(0, y), (W, y)], fill=c)

# subtle paper grain
rnd = random.Random(11)
gw, gh = W // 5, H // 5
grain_small = Image.new('L', (gw, gh))
gp = grain_small.load()
for yy in range(gh):
    for xx in range(gw):
        gp[xx, yy] = 128 + rnd.randint(-7, 7)
grain = grain_small.resize((W, H), Image.BICUBIC)
chans = list(bg.split())
for i in range(3):
    chans[i] = ImageChops.add(chans[i], grain, scale=1.0, offset=-128)
bg = Image.merge('RGB', chans)
img.paste(bg, (0, 0))
img = img.convert('RGBA')


def soft_blob(cx, cy, rx, ry, color, alpha, blur):
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).ellipse((int((cx - rx) * S), int((cy - ry) * S), int((cx + rx) * S), int((cy + ry) * S)), fill=alpha)
    mask = mask.filter(ImageFilter.GaussianBlur(blur * S))
    layer = Image.new('RGBA', (W, H), color + (0,))
    layer.putalpha(mask)
    img.alpha_composite(layer)


soft_blob(360, 90, 180, 150, hx('#FFD4DE'), 150, 60)
soft_blob(10, 300, 150, 180, hx('#FFEEC8'), 110, 65)
soft_blob(390, 600, 170, 200, hx('#FFD6C0'), 130, 70)
soft_blob(-10, 800, 190, 150, hx('#FFE3B8'), 110, 65)
soft_blob(330, 830, 140, 110, hx('#D6F0E1'), 90, 60)
soft_blob(60, 520, 90, 110, hx('#FFE0E8'), 80, 55)

# decorative sprinkles + tiny sparkles (background only)
ov_bg = Image.new('RGBA', (W, H), (0, 0, 0, 0))
db = ImageDraw.Draw(ov_bg)


def capsule(d, cx, cy, length, width, angle_deg, fill):
    a = math.radians(angle_deg)
    dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
    r = width / 2
    p0 = (cx - dx, cy - dy)
    p1 = (cx + dx, cy + dy)
    steps = 12
    pts = []
    for i in range(steps + 1):
        ang = a + math.pi / 2 + math.pi * i / steps
        pts.append((p1[0] + math.cos(ang) * r, p1[1] + math.sin(ang) * r))
    for i in range(steps + 1):
        ang = a - math.pi / 2 + math.pi * i / steps
        pts.append((p0[0] + math.cos(ang) * r, p0[1] + math.sin(ang) * r))
    d.polygon(pts, fill=fill)


def icon_sparkle(d, cx, cy, r, fill):
    tips = [(0, -r), (r, 0), (0, r), (-r, 0)]
    pts = []
    for i in range(4):
        p0 = tips[i]
        p2 = tips[(i + 1) % 4]
        for t in range(0, 13):
            tt = t / 12
            x = (1 - tt) ** 2 * p0[0] + tt ** 2 * p2[0]
            y = (1 - tt) ** 2 * p0[1] + tt ** 2 * p2[1]
            pts.append((cx + x, cy + y))
    d.polygon(pts, fill=fill)


def icon_star(d, cx, cy, r, fill, points=5, inner=0.46):
    pts = []
    for i in range(points * 2):
        rr = r if i % 2 == 0 else r * inner
        a = -math.pi / 2 + i * math.pi / points
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    d.polygon(pts, fill=fill)


def icon_heart(d, cx, cy, size, fill):
    r = size * 0.29
    top = cy - size * 0.40
    d.ellipse((cx - size * 0.50, top, cx - size * 0.50 + 2 * r, top + 2 * r), fill=fill)
    d.ellipse((cx + size * 0.50 - 2 * r, top, cx + size * 0.50, top + 2 * r), fill=fill)
    d.polygon([(cx - size * 0.47, cy - size * 0.02), (cx + size * 0.47, cy - size * 0.02), (cx, cy + size * 0.50)], fill=fill)


# scattered background sprinkles (logical coords, away from text blocks where possible)
SPRINKLES = [
    (22, 44, 10, 3.0, 35, (255, 255, 255, 210)),
    (372, 38, 9, 2.8, -30, with_a(PRIMARY_LIGHT, 190)),
    (16, 208, 9, 2.6, 55, with_a(HONEY_TOP, 220)),
    (374, 214, 8, 2.6, -48, (255, 255, 255, 200)),
    (30, 728, 9, 2.6, 25, with_a(PRIMARY_LIGHT, 180)),
    (364, 734, 10, 3.0, -35, with_a(MINT, 190)),
    (200, 716, 6, 2.4, 65, with_a(HONEY_TOP, 200)),
    (368, 472, 8, 2.4, 40, (255, 255, 255, 190)),
    (18, 560, 8, 2.4, -25, with_a(PRIMARY_LIGHT, 170)),
]
for (sx, sy, ln, wd, ang, col) in SPRINKLES:
    capsule(db, sx * S, sy * S, ln * S, wd * S, ang, col)
# tiny background sparkles
for (sx, sy, sr, col) in [(364, 190, 8, with_a(GOLD, 235)), (341, 204, 4, with_a(GOLD, 200)), (22, 196, 5, (255, 255, 255, 230)),
                          (367, 330, 6, (255, 255, 255, 220)), (26, 322, 4.5, with_a(GOLD, 190)), (352, 742, 5, with_a(GOLD, 200))]:
    icon_sparkle(db, sx * S, sy * S, sr * S, col)
# tiny dots around section title
for (dx, dy) in [(300, 172), (374, 232), (20, 240), (180, 212)]:
    r = 1.6 * S
    db.ellipse((dx * S - r, dy * S - r, dx * S + r, dy * S + r), fill=with_a(PRIMARY, 120))
img.alpha_composite(ov_bg)

# ============================================================================
# 2) Icons (stroke / fill) — drawn on shared RGBA overlay
# ============================================================================
ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)


def line_round(dr, pts, color, width):
    wpx = max(1, int(round(width * S)))
    dr.line([(p[0] * S, p[1] * S) for p in pts], fill=color, width=wpx, joint='curve')
    r = wpx / 2
    for p in (pts[0], pts[-1]):
        dr.ellipse((p[0] * S - r, p[1] * S - r, p[0] * S + r, p[1] * S + r), fill=color)


def icon_key(dr, cx, cy, size, color):
    lw = size * 0.11
    r = size * 0.19
    kx = cx - size * 0.16
    dr.ellipse(((kx - r) * S, (cy - r) * S, (kx + r) * S, (cy + r) * S), outline=color, width=max(1, int(round(lw * S))))
    line_round(dr, [(kx + r, cy), (cx + size * 0.42, cy)], color, lw)
    line_round(dr, [(cx + size * 0.2, cy), (cx + size * 0.2, cy + size * 0.17)], color, lw)
    line_round(dr, [(cx + size * 0.36, cy), (cx + size * 0.36, cy + size * 0.12)], color, lw)


def icon_pencil(dr, cx, cy, size, color):
    lw = size * 0.14
    line_round(dr, [(cx - size * 0.32, cy + size * 0.32), (cx + size * 0.30, cy - size * 0.30)], color, lw)
    # tip
    dr.polygon([((cx - size * 0.42) * S, (cy + size * 0.42) * S), ((cx - size * 0.34) * S, (cy + size * 0.14) * S),
                ((cx - size * 0.14) * S, (cy + size * 0.34) * S)], fill=color)
    # top eraser dot
    line_round(dr, [(cx + size * 0.24, cy - size * 0.36), (cx + size * 0.34, cy - size * 0.26)], color, lw * 0.9)


def icon_hanger(dr, cx, cy, size, color):
    lw = size * 0.11
    # hook
    dr.arc(((cx - size * 0.15) * S, (cy - size * 0.42) * S, (cx + size * 0.15) * S, (cy - size * 0.08) * S), 150, 400, fill=color, width=max(1, int(round(lw * S))))
    line_round(dr, [(cx, cy - size * 0.10), (cx, cy + size * 0.04)], color, lw)
    line_round(dr, [(cx, cy + size * 0.04), (cx + size * 0.42, cy + size * 0.32), (cx + size * 0.32, cy + size * 0.38),
                    (cx - size * 0.32, cy + size * 0.38), (cx - size * 0.42, cy + size * 0.32), (cx, cy + size * 0.04)], color, lw)


def icon_users(dr, cx, cy, size, color):
    lw = size * 0.11
    r = size * 0.15
    dr.ellipse(((cx - lw * 0.4 - r) * S, (cy - size * 0.34 - r) * S, (cx - lw * 0.4 + r) * S, (cy - size * 0.34 + r) * S), outline=color, width=max(1, int(round(lw * S))))
    dr.arc(((cx - size * 0.36 - lw * 0.4) * S, (cy + size * 0.02) * S, (cx + size * 0.36 - lw * 0.4) * S, (cy + size * 0.72) * S), 180, 360, fill=color, width=max(1, int(round(lw * S))))
    r2 = size * 0.11
    dr.ellipse(((cx + size * 0.18 - r2) * S, (cy - size * 0.30 - r2) * S, (cx + size * 0.18 + r2) * S, (cy - size * 0.30 + r2) * S), outline=color, width=max(1, int(round(lw * 0.9 * S))))
    dr.arc(((cx + size * 0.08) * S, (cy + size * 0.08) * S, (cx + size * 0.52) * S, (cy + size * 0.56) * S), 285, 360, fill=color, width=max(1, int(round(lw * 0.9 * S))))


def icon_clock(dr, cx, cy, size, color):
    lw = size * 0.11
    r = size * 0.38
    dr.ellipse(((cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S), outline=color, width=max(1, int(round(lw * S))))
    line_round(dr, [(cx, cy - size * 0.22), (cx, cy), (cx + size * 0.17, cy + size * 0.10)], color, lw)


def icon_gamepad(dr, cx, cy, size, color):
    lw = size * 0.11
    r = size * 0.22
    box = ((cx - size * 0.42) * S, (cy - size * 0.28) * S, (cx + size * 0.42) * S, (cy + size * 0.30) * S)
    dr.rounded_rectangle(box, radius=int(r * S), outline=color, width=max(1, int(round(lw * S))))
    lcc = (cx - size * 0.18, cy + size * 0.02)
    line_round(dr, [(lcc[0] - size * 0.10, lcc[1]), (lcc[0] + size * 0.10, lcc[1])], color, lw * 0.95)
    line_round(dr, [(lcc[0], lcc[1] - size * 0.10), (lcc[0], lcc[1] + size * 0.10)], color, lw * 0.95)
    rr = size * 0.045
    dr.ellipse(((cx + size * 0.14 - rr) * S, (cy - size * 0.06 - rr) * S, (cx + size * 0.14 + rr) * S, (cy - size * 0.06 + rr) * S), fill=color)
    dr.ellipse(((cx + size * 0.28 - rr) * S, (cy + size * 0.06 - rr) * S, (cx + size * 0.28 + rr) * S, (cy + size * 0.06 + rr) * S), fill=color)


def icon_paw(dr, cx, cy, size, fill):
    dr.ellipse(((cx - size * 0.30) * S, (cy - size * 0.02) * S, (cx + size * 0.30) * S, (cy + size * 0.40) * S), fill=fill)
    for dx, dy, rr in [(-0.33, -0.18, 0.16), (-0.12, -0.36, 0.17), (0.12, -0.36, 0.17), (0.33, -0.18, 0.16)]:
        dr.ellipse(((cx + (dx - rr) * size) * S, (cy + (dy - rr) * size) * S, (cx + (dx + rr) * size) * S, (cy + (dy + rr) * size) * S), fill=fill)


def text_l(dr, x, y, s, font, fill, anchor='lm', stroke=0, stroke_fill=None, shadow=None):
    if shadow:
        dr.text((x * S, (y + shadow[0]) * S), s, font=font, fill=shadow[1], anchor=anchor)
    dr.text((x * S, y * S), s, font=font, fill=fill, anchor=anchor, stroke_width=int(round(stroke * S)), stroke_fill=stroke_fill)


def fit_text(dr, s, font, max_w_logical):
    if dr.textlength(s, font=font) <= max_w_logical * S:
        return s
    chars = list(s)
    while len(chars) > 1 and dr.textlength(''.join(chars) + '…', font=font) > max_w_logical * S:
        chars.pop()
    return ''.join(chars) + '…'


def draw_layer(local, x, y):
    comp(local, x * S, y * S)


# ============================================================================
# 3) Background sections on `img` (shadows + gradients), then icons/text on `ov`
# ============================================================================

# ---------- TopBar ----------
AV_CX, AV_CY, AV_R = 40, 84, 23
# avatar cookie badge
shadow_rr((AV_CX - AV_R - 2, AV_CY - AV_R - 2, AV_CX + AV_R + 2, AV_CY + AV_R + 2), AV_R + 2, 10, (0, 4), (190, 110, 110, 80))
grad_rr((AV_CX - AV_R - 2, AV_CY - AV_R - 2, AV_CX + AV_R + 2, AV_CY + AV_R + 2), AV_R + 2, (255, 255, 255), (255, 247, 240))
grad_rr((AV_CX - AV_R, AV_CY - AV_R, AV_CX + AV_R, AV_CY + AV_R), AV_R, hx('#FFD6DF'), hx('#FFA1B4'))
add_gloss((AV_CX - AV_R, AV_CY - AV_R, AV_CX + AV_R, AV_CY + AV_R), AV_R, alpha=110, inset=3, height_ratio=0.42, spec=True, spec_alpha=120)
stroke_rr((AV_CX - AV_R, AV_CY - AV_R, AV_CX + AV_R, AV_CY + AV_R), AV_R, (255, 255, 255, 220), 1.6)

# points honey pill
f_pts = font_body(10.5, 'W6')
pts_txt = '0 积分'
pts_w = d.textlength(pts_txt, font=f_pts) / S
pts_box = (76, 88, 76 + 12 + 10 + 4 + pts_w + 9, 108)
grad_rr(pts_box, 10, (255, 247, 224), (255, 236, 194))
stroke_rr(pts_box, 10, (255, 236, 205, 255), 1.2)

# theme pill (top right)
f_pill = font_cute(12.5)
theme_txt = '主题'
tw = d.textlength(theme_txt, font=f_pill) / S
tp_w = 5 + 24 + 6 + tw + 12
tp_box = (376 - tp_w, 66, 376, 102)
cream_pill(tp_box, 18, top=(255, 255, 255), bottom=(255, 245, 235), border=CREAM_BORDER, border_w=1.8, shadow_blur=14, shadow_dy=5, outer_white=2.2)
# hanger icon circle
hb_cx, hb_cy, hb_r = tp_box[0] + 5 + 12, 84, 12
grad_rr((hb_cx - hb_r, hb_cy - hb_r, hb_cx + hb_r, hb_cy + hb_r), hb_r, PRIMARY_TOP, PRIMARY)
stroke_rr((hb_cx - hb_r, hb_cy - hb_r, hb_cx + hb_r, hb_cy + hb_r), hb_r, (255, 255, 255, 220), 1.4)

# edit mini button
f_name = font_cute(16.5)
name_w = d.textlength('玩家1234', font=f_name) / S
ed_cx, ed_cy, ed_r = 76 + name_w + 15, 75, 10.5
shadow_rr((ed_cx - ed_r, ed_cy - ed_r, ed_cx + ed_r, ed_cy + ed_r), ed_r, 5, (0, 2), (190, 110, 110, 75))
grad_rr((ed_cx - ed_r, ed_cy - ed_r, ed_cx + ed_r, ed_cy + ed_r), ed_r, hx('#FFE7ED'), hx('#FFC9D5'))
add_gloss((ed_cx - ed_r, ed_cy - ed_r, ed_cx + ed_r, ed_cy + ed_r), ed_r, alpha=110, inset=2, height_ratio=0.45, spec=False)
stroke_rr((ed_cx - ed_r, ed_cy - ed_r, ed_cx + ed_r, ed_cy + ed_r), ed_r, (255, 255, 255, 230), 1.4)

# ---------- Join row ----------
JX0, JY0, JY1 = 14, 122, 164
J_IN_W = 278
# recessed input
shadow_rr((JX0, JY0 + 1.5, JX0 + J_IN_W, JY1 + 1.5), 21, 6, (0, 3), (160, 110, 90, 42))
grad_rr((JX0, JY0, JX0 + J_IN_W, JY1), 21, hx('#FFF1E4'), hx('#FFFBF4'))
# inner top shadow (soft dark band clipped)
iw, ih = int(J_IN_W * S), int((JY1 - JY0) * S)
inner = Image.new('RGBA', (iw, ih), (0, 0, 0, 0))
ImageDraw.Draw(inner).rounded_rectangle((0, 0, iw - 1, ih - 1), radius=int(21 * S), outline=(255, 255, 255, 200), width=int(1.6 * S))
comp(inner, JX0 * S, JY0 * S)
stroke_rr((JX0, JY0, JX0 + J_IN_W, JY1), 21, hx('#F3DDCC'), 1.7)
# recessed inner top shadow (tactile pressed-in look)
_in_w, _in_h = int(J_IN_W * S), int((JY1 - JY0) * S)
_shade = Image.new('RGBA', (_in_w, _in_h), (0, 0, 0, 0))
_shd = ImageDraw.Draw(_shade)
for _yy in range(0, int(_in_h * 0.42)):
    _t = 1 - _yy / max(1, int(_in_h * 0.42))
    _shd.line([(0, _yy), (_in_w, _yy)], fill=(150, 108, 86, int(46 * _t * _t)))
_shade.putalpha(ImageChops.multiply(_shade.getchannel('A'), rr_mask(_in_w, _in_h, 21 * S)))
comp(_shade, JX0 * S, JY0 * S)
# key icon badge in input
kx_c, ky_c, kx_r = JX0 + 23, (JY0 + JY1) / 2, 12.5
grad_rr((kx_c - kx_r, ky_c - kx_r, kx_c + kx_r, ky_c + kx_r), kx_r, hx('#FFE9EE'), hx('#FFD2DD'))

# join button (honey glossy)
JB_X0, JB_X1 = JX0 + J_IN_W + 8, 376
JB_Y0, JB_Y1 = JY0 + 1, JY1 - 1
glossy_pill((JB_X0, JB_Y0, JB_X1, JB_Y1), 20, HONEY_TOP, HONEY_BOT, lip_color=HONEY_LIP, lip_h=3.2, border=(255, 252, 240, 245), border_w=2.0,
            shadow_color=(214, 158, 74, 105), shadow_blur=12, shadow_dy=5, gloss_alpha=95, gloss_inset=3.2, gloss_ratio=0.44)

# ---------- Game chips ----------
CHIP_XS = [14, 137, 260]
CHIP_W = 116
ROW_Y = [216, 272]
CHIP_H = 48
GAMES = [
    ('喵喵甜品屋', '和猫猫一起烘焙美味星！'),
    ('糖果工坊', '和猫猫一起烘焙美味星！'),
    ('喵喵林间', '和猫猫一起烘焙美味星！'),
    ('喵喵庄园', '和猫猫一起烘焙美味星！'),
    ('爆珠糖屋', '和猫猫一起烘焙美味星！'),
]
# draw all pills first
for i, (gtitle, gsub) in enumerate(GAMES):
    x = CHIP_XS[i % 3]
    y = ROW_Y[i // 3]
    box = (x, y, x + CHIP_W, y + CHIP_H)
    if i == 0:
        glossy_pill(box, 18, hx('#FFE6EC'), hx('#FFC6D4'), lip_color=hx('#F0A0B4'), lip_h=2.6, border=(255, 255, 255, 248), border_w=2.4,
                    shadow_color=(240, 120, 145, 110), shadow_blur=13, shadow_dy=5, gloss_alpha=105, gloss_inset=3.5, gloss_ratio=0.42, spec=True)
    else:
        cream_pill(box, 18, top=(255, 255, 255), bottom=(255, 242, 231), border=CREAM_BORDER, border_w=1.6, shadow_blur=8, shadow_dy=3.5, outer_white=1.6, gloss_alpha=85)

# ---------- Main card ----------
CX0, CY0, CX1, CY1 = 14, 336, 376, 708
CR = 30
COVER_H = 232
# layered shadows
shadow_rr((CX0 - 3, CY0 - 3, CX1 + 3, CY1 + 3), CR + 3, 26, (0, 16), (196, 122, 104, 78))
shadow_rr((CX0 - 3, CY0 - 3, CX1 + 3, CY1 + 3), CR + 3, 8, (0, 4), (150, 104, 84, 66))
# white sticker frame
grad_rr((CX0 - 3, CY0 - 3, CX1 + 3, CY1 + 3), CR + 3, (255, 255, 255), (255, 250, 243))
# card body cream gradient
grad_rr((CX0, CY0, CX1, CY1), CR, hx('#FFFDF9'), hx('#FFF4E8'))
stroke_rr((CX0, CY0, CX1, CY1), CR, hx('#F5E0CE'), 1.6)

# ---------- cover art panel ----------
cov_x0, cov_y0, cov_x1, cov_y1 = CX0 + 2, CY0 + 2, CX1 - 2, CY0 + COVER_H
cov_w_px, cov_h_px = int((cov_x1 - cov_x0) * S), int((cov_y1 - cov_y0) * S)
art_src = Image.open(ART).convert('RGB')
art_crop = art_src.crop((0, 620, 1536, 1960))  # 1536 x 1340
art_h = cov_h_px
art_w = int(round(art_crop.width * art_h / art_crop.height))
art_r = art_crop.resize((art_w, art_h), Image.LANCZOS)
panel = Image.new('RGB', (cov_w_px, cov_h_px))
# side extension: blurred edge strips to blend the watercolor bg to full width
side_w = (cov_w_px - art_w) // 2
left_strip = art_r.crop((0, 0, max(2, 36), art_h)).resize((max(1, side_w + 24), art_h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(10 * S))
right_strip = art_r.crop((art_w - max(2, 36), 0, art_w, art_h)).resize((max(1, side_w + 24), art_h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(10 * S))
panel.paste(left_strip, (0, 0))
panel.paste(right_strip, (cov_w_px - side_w - 24, 0))
panel.paste(art_r, (side_w, 0))
# soften the joins slightly
panel_rgba = panel.convert('RGBA')
# clip to top-rounded rect
cover_mask = Image.new('L', (cov_w_px, cov_h_px), 0)
cmd = ImageDraw.Draw(cover_mask)
cmd.rounded_rectangle((0, 0, cov_w_px - 1, cov_h_px + CR * S * 2), radius=int((CR - 2) * S), fill=255)
panel_rgba.putalpha(cover_mask)
comp(panel_rgba, cov_x0 * S, cov_y0 * S)

# subtle bottom shade on cover for frosting transition
shade = Image.new('RGBA', (cov_w_px, cov_h_px), (0, 0, 0, 0))
sd = ImageDraw.Draw(shade)
for yy in range(int(cov_h_px * 0.7), cov_h_px):
    t = (yy - cov_h_px * 0.7) / (cov_h_px * 0.3)
    sd.line([(0, yy), (cov_w_px, yy)], fill=(255, 247, 238, int(70 * t)))
shade.putalpha(ImageChops.multiply(shade.getchannel('A'), cover_mask))
comp(shade, cov_x0 * S, cov_y0 * S)

# ---------- frosting drip along cover bottom (cream layer) ----------
DRIP_BASE_Y = cov_y1 - 2  # logical
drip_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
dd = ImageDraw.Draw(drip_layer)
# base band
band_top = int((DRIP_BASE_Y - 7) * S)
band_bot = int((DRIP_BASE_Y + 4) * S)
dd.rectangle((int((cov_x0 - 1) * S), band_top, int((cov_x1 + 1) * S), band_bot), fill=(255, 251, 244, 255))
drips = [(28, 10, 6), (62, 13, 3), (102, 8, -2), (150, 15, 4), (198, 10, -1), (242, 13, 5), (284, 9, -2), (322, 14, 3), (352, 9, -1)]
for rx, rdrop, off in drips:
    cx = cov_x0 + rx
    cy = DRIP_BASE_Y + 4 + off
    r = rdrop
    dd.ellipse((int((cx - r) * S), int((cy - r * 0.35) * S), int((cx + r) * S), int((cy + r * 1.05) * S)), fill=(255, 251, 244, 255))
# shadow under cream drip (blurred copy offset down)
drip_mask = drip_layer.getchannel('A')
drop_shadow = Image.new('RGBA', (W, H), (150, 100, 80, 0))
drop_shadow.putalpha(drip_mask.point(lambda v: int(v * 0.20)))
drop_shadow = drop_shadow.filter(ImageFilter.GaussianBlur(2.2 * S))
comp(drop_shadow, 0, int(1.4 * S))
img.alpha_composite(drip_layer)
# tiny white frosting highlight dots on drips
ov_hl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
dhl = ImageDraw.Draw(ov_hl)
for rx, rdrop, off in drips[::2]:
    cx = cov_x0 + rx - rdrop * 0.25
    cy = DRIP_BASE_Y + 3 + off
    dhl.ellipse((int((cx - rdrop * 0.3) * S), int((cy - rdrop * 0.2) * S), int((cx + rdrop * 0.3) * S), int((cy + rdrop * 0.25) * S)), fill=(255, 255, 255, 150))
img.alpha_composite(ov_hl.filter(ImageFilter.GaussianBlur(0.6 * S)))

# ---------- Action buttons (draw before text) ----------
BTN_Y0, BTN_Y1 = 652, 696
PR_BOX = (30, BTN_Y0, 211, BTN_Y1)
GH_BOX = (219, BTN_Y0, 360, BTN_Y1)
glossy_pill(PR_BOX, 22, PRIMARY_TOP, PRIMARY, lip_color=PRIMARY_LIP, lip_h=3.6, border=(255, 255, 255, 245), border_w=2.4,
            shadow_color=(226, 110, 132, 125), shadow_blur=16, shadow_dy=7, gloss_alpha=95, gloss_inset=4, gloss_ratio=0.40, spec=True)
cream_pill(GH_BOX, 22, top=(255, 255, 255), bottom=(255, 243, 233), border=hx('#F2DECF'), border_w=1.8, shadow_blur=10, shadow_dy=4.5, outer_white=2.2, gloss_alpha=95)

# paw badge on primary button
PW_CX, PW_CY, PW_R = PR_BOX[0] + 24, (BTN_Y0 + BTN_Y1) / 2, 13
grad_rr((PW_CX - PW_R, PW_CY - PW_R, PW_CX + PW_R, PW_CY + PW_R), PW_R, (255, 255, 255), (255, 244, 247))
stroke_rr((PW_CX - PW_R, PW_CY - PW_R, PW_CX + PW_R, PW_CY + PW_R), PW_R, (255, 255, 255, 255), 1.6)

# ---------- FABs ----------
FAB_Y0, FAB_Y1, FAB_H = 756, 800, 44
# theme fab width based on text
f_fab_title = font_cute(12.5)
f_fab_sub = font_body(9, 'W6')
fab_name = '喵喵甜品屋'
fab_tw = d.textlength(fab_name, font=f_fab_title) / S
FAB_X0 = 14
FAB_W = 5 + 34 + 8 + max(48, fab_tw) + 7 + 22 + 9
TF_BOX = (FAB_X0, FAB_Y0, FAB_X0 + FAB_W, FAB_Y1)
cream_pill(TF_BOX, FAB_H / 2, top=(255, 255, 255), bottom=(255, 243, 233), border=CREAM_BORDER, border_w=1.7, shadow_blur=16, shadow_dy=6, outer_white=2.2, gloss_alpha=100)
# circular thumbnail (watercolor face crop)
thumb_d = 34
face_crop = art_src.crop((768 - 300, 1216 - 300, 768 + 300, 1216 + 300)).resize((int(thumb_d * S), int(thumb_d * S)), Image.LANCZOS)
tcm = Image.new('L', (int(thumb_d * S), int(thumb_d * S)), 0)
ImageDraw.Draw(tcm).ellipse((0, 0, int(thumb_d * S) - 1, int(thumb_d * S) - 1), fill=255)
face_rgba = face_crop.convert('RGBA')
face_rgba.putalpha(tcm)
thumb_cx, thumb_cy = FAB_X0 + 5 + thumb_d / 2, (FAB_Y0 + FAB_Y1) / 2
comp(face_rgba, int((thumb_cx - thumb_d / 2) * S), int((thumb_cy - thumb_d / 2) * S))
# sticker ring around thumb
ring = Image.new('RGBA', (int((thumb_d + 6) * S), int((thumb_d + 6) * S)), (0, 0, 0, 0))
ImageDraw.Draw(ring).ellipse((2, 2, int((thumb_d + 6) * S) - 3, int((thumb_d + 6) * S) - 3), outline=(255, 255, 255, 255), width=int(2.2 * S))
comp(ring, int((thumb_cx - thumb_d / 2 - 3) * S), int((thumb_cy - thumb_d / 2 - 3) * S))
# hanger bubble in theme fab
hn_cx, hn_cy, hn_r = TF_BOX[2] - 9 - 11, (FAB_Y0 + FAB_Y1) / 2, 11
grad_rr((hn_cx - hn_r, hn_cy - hn_r, hn_cx + hn_r, hn_cy + hn_r), hn_r, hx('#FFE7ED'), hx('#FFCBD8'))
stroke_rr((hn_cx - hn_r, hn_cy - hn_r, hn_cx + hn_r, hn_cy + hn_r), hn_r, (255, 255, 255, 235), 1.4)

# me fab
f_me = font_cute(13)
me_tw = d.textlength('我的', font=f_me) / S
ME_W = 5 + 34 + 7 + me_tw + 14
ME_BOX = (376 - ME_W, FAB_Y0, 376, FAB_Y1)
cream_pill(ME_BOX, FAB_H / 2, top=(255, 255, 255), bottom=(255, 243, 233), border=CREAM_BORDER, border_w=1.7, shadow_blur=16, shadow_dy=6, outer_white=2.2, gloss_alpha=100)
ma_cx, ma_cy, ma_r = ME_BOX[0] + 5 + 15, (FAB_Y0 + FAB_Y1) / 2, 15
grad_rr((ma_cx - ma_r, ma_cy - ma_r, ma_cx + ma_r, ma_cy + ma_r), ma_r, hx('#FFD6DF'), hx('#FFA1B4'))
add_gloss((ma_cx - ma_r, ma_cy - ma_r, ma_cx + ma_r, ma_cy + ma_r), ma_r, alpha=105, inset=2.5, height_ratio=0.42, spec=False)
stroke_rr((ma_cx - ma_r, ma_cy - ma_r, ma_cx + ma_r, ma_cy + ma_r), ma_r, (255, 255, 255, 240), 2.0)

# ============================================================================
# 4) Icons & text overlay
# ============================================================================
# TopBar text
text_l(d, 76, 75, '玩家1234', f_name, TEXT, anchor='lm')
# avatar letter
f_av = font_cute(19)
text_l(d, AV_CX, AV_CY - 1, '玩', f_av, (255, 255, 255), anchor='mm', shadow=(0.8, with_a(PRIMARY_LIP, 150)))
# edit icon
icon_pencil(d, ed_cx, ed_cy - 0.4, 11, hx('#D96A83'))
# points
icon_star(d, pts_box[0] + 11, 98, 5.2, GOLD)
text_l(d, pts_box[0] + 19, 98, '0 积分', f_pts, hx('#A3742C'), anchor='lm')
# theme pill icon + text
icon_hanger(d, hb_cx, hb_cy + 0.5, 13, (255, 255, 255))
text_l(d, tp_box[0] + 5 + 24 + 6, 84.5, theme_txt, f_pill, TEXT, anchor='lm')

# Join row
icon_key(d, kx_c, ky_c, 13, hx('#E2768D'))
f_join_ph = font_body(14, 'W6')
text_l(d, JX0 + 44, (JY0 + JY1) / 2 + 0.4, '输入 6 位房号', f_join_ph, SOFT, anchor='lm')
f_join = font_cute(13.5)
text_l(d, (JB_X0 + JB_X1) / 2, (JY0 + JY1) / 2 - 0.6, '加入', f_join, HONEY_TEXT, anchor='mm', shadow=(0.7, (255, 255, 255, 130)))

# Section title
f_sec = font_cute(20)
sec_txt = '今天想开哪一局？'
# brush underline swipe behind text (pink translucent)
sw = d.textlength(sec_txt, font=f_sec) / S
grad_rr((17, 190, 17 + sw * 0.62, 196), 3, with_a(PRIMARY_LIGHT, 200), with_a(PRIMARY_LIGHT, 200))
text_l(d, 16, 184, sec_txt, f_sec, TEXT, anchor='lm', stroke=1.9, stroke_fill=(255, 253, 248, 235), shadow=(1.2, with_a((150, 110, 86), 70)))
# label
grad_rr((17, 203.6, 25, 206.8), 1.6, PRIMARY, PRIMARY)
f_lab = font_body(10.5, 'W6')
text_l(d, 30, 205, '选择玩法', f_lab, MUTED, anchor='lm')
# sparkles right of title
icon_sparkle(d, 358, 181, 8.5, GOLD)
icon_sparkle(d, 343, 192, 4.2, with_a(GOLD, 220))

# Game chips text
f_chip_t = font_cute(14)
f_chip_s = font_body(9.2, 'W6')
for i, (gtitle, gsub) in enumerate(GAMES):
    x = CHIP_XS[i % 3]
    y = ROW_Y[i // 3]
    if i == 0:
        text_l(d, x + 12, y + 18, gtitle, f_chip_t, PRIMARY_TEXT, anchor='lm', shadow=(0.6, (255, 255, 255, 140)))
        text_l(d, x + 12, y + 34, fit_text(d, gsub, f_chip_s, CHIP_W - 24), f_chip_s, PRIMARY_TEXT_SOFT, anchor='lm')
        # heart badge top-right
        icon_heart(d, x + CHIP_W - 13, y + 13, 9, (255, 255, 255, 235))
    else:
        text_l(d, x + 12, y + 18, gtitle, f_chip_t, hx('#6A5141'), anchor='lm')
        text_l(d, x + 12, y + 34, fit_text(d, gsub, f_chip_s, CHIP_W - 24), f_chip_s, SOFT, anchor='lm')

# ---------- Cover overlays: free badge + strawberry sticker ----------
# free badge
f_free = font_cute(11)
free_txt = '免费'
fw = d.textlength(free_txt, font=f_free) / S
FB = (CX0 + 14, CY0 + 14, CX0 + 14 + 26 + 11 + fw + 12, CY0 + 14 + 25)
glossy_pill(FB, 12.5, hx('#FF9CB0'), hx('#FF7490'), lip_color=hx('#DA5874'), lip_h=2.6, border=(255, 255, 255, 248), border_w=2.2,
            shadow_color=(210, 90, 112, 110), shadow_blur=9, shadow_dy=4, gloss_alpha=100, gloss_inset=3, gloss_ratio=0.42, spec=True)
icon_sparkle(d, FB[0] + 14.5, (FB[1] + FB[3]) / 2, 4.8, (255, 255, 255, 245))
text_l(d, FB[0] + 23, (FB[1] + FB[3]) / 2 - 0.6, free_txt, f_free, (255, 255, 255), anchor='lm', shadow=(0.7, with_a(hx('#C04763'), 160)))

# glossy strawberry sticker at card top-right (drawn on local patch, rotated slightly)
SW_PATCH = 120
straw = Image.new('RGBA', (int(SW_PATCH * S), int(SW_PATCH * S)), (0, 0, 0, 0))
sdw = ImageDraw.Draw(straw)
ccx, ccy = SW_PATCH / 2, SW_PATCH / 2


def sp(x, y):
    return ((ccx + x) * S, (ccy + y) * S)


def ell(dr, cx, cy, rx, ry, **kw):
    dr.ellipse(((ccx + cx - rx) * S, (ccy + cy - ry) * S, (ccx + cx + rx) * S, (ccy + cy + ry) * S), **kw)


# soft shadow under sticker
ell(sdw, 0, 21, 25, 8, fill=(150, 100, 84, 62))
straw = straw.filter(ImageFilter.GaussianBlur(2.2 * S))
sdw = ImageDraw.Draw(straw)
# cream dollop behind the strawberry
ell(sdw, -15, 6, 15, 12, fill=(255, 252, 246, 255))
ell(sdw, 15, 9, 13, 10, fill=(255, 248, 238, 255))
# white sticker mask: leaves + body
leaf_shapes = [
    [sp(0, -10), sp(-16, -25), sp(-3, -21)],
    [sp(0, -10), sp(14, -26), sp(2, -21)],
    [sp(0, -10), sp(-12, -5), sp(-16, -18)],
    [sp(0, -10), sp(9, -5), sp(16, -17)],
]
sticker_mask = Image.new('L', straw.size, 0)
sm = ImageDraw.Draw(sticker_mask)
for poly in leaf_shapes:
    sm.polygon(poly, fill=255)
bm = ImageDraw.Draw(sticker_mask)
bm.ellipse(((ccx - 21) * S, (ccy - 15) * S, (ccx + 3) * S, (ccy + 11) * S), fill=255)
bm.ellipse(((ccx - 3) * S, (ccy - 15) * S, (ccx + 21) * S, (ccy + 11) * S), fill=255)
bm.polygon([sp(-19, 4), sp(-12, 18), sp(0, 28), sp(12, 18), sp(19, 4), sp(0, 10)], fill=255)
# smooth white sticker outline via blur + threshold
outline_mask = sticker_mask.filter(ImageFilter.GaussianBlur(2.4 * S)).point(lambda v: 255 if v > 34 else 0)
white_layer = Image.new('RGBA', straw.size, (255, 255, 255, 255))
white_layer.putalpha(outline_mask)
straw.alpha_composite(white_layer)
# leaves (on top of white)
sdw = ImageDraw.Draw(straw)
leaf_col = hx('#8FCD9E')
leaf_dark = hx('#6DB483')
sdw.polygon(leaf_shapes[2], fill=leaf_col + (255,))
sdw.polygon(leaf_shapes[3], fill=leaf_dark + (255,))
sdw.polygon(leaf_shapes[0], fill=leaf_col + (255,))
sdw.polygon(leaf_shapes[1], fill=leaf_dark + (255,))
sdw.polygon([sp(-8, -15), sp(-2, -19), sp(-1, -14)], fill=(196, 238, 205, 170))
sdw.polygon([sp(5, -15), sp(10, -19), sp(7, -13)], fill=(160, 214, 172, 150))
# strawberry body gradient
body_mask = Image.new('L', straw.size, 0)
bmm = ImageDraw.Draw(body_mask)
bmm.ellipse(((ccx - 21) * S, (ccy - 15) * S, (ccx + 3) * S, (ccy + 11) * S), fill=255)
bmm.ellipse(((ccx - 3) * S, (ccy - 15) * S, (ccx + 21) * S, (ccy + 11) * S), fill=255)
bmm.polygon([sp(-19, 4), sp(-12, 18), sp(0, 28), sp(12, 18), sp(19, 4), sp(0, 10)], fill=255)
grad = grad_rr_layer(straw.size[0], straw.size[1], 1, hx('#FF9AAF'), hx('#FF5A7B'))
body_layer = grad.copy()
body_layer.putalpha(body_mask)
straw.alpha_composite(body_layer)
# seeds + gloss
sdw = ImageDraw.Draw(straw)
for (sx, sy) in [(-9, -2), (0, -4), (9, -2), (-12, 8), (-4, 10), (4, 10), (12, 8), (-6, 18), (2, 18)]:
    ell(sdw, sx, sy, 1.35, 2.1, fill=(255, 236, 190, 235))
ell(sdw, -9, -8, 5.5, 3.2, fill=(255, 255, 255, 150))
ell(sdw, -14, 3, 2.6, 4.6, fill=(255, 255, 255, 90))
# top highlight arc on body
ell(sdw, 8, -7, 3.0, 1.8, fill=(255, 255, 255, 85))
# rotate & paste at card top-right corner
rot = straw.rotate(-8, resample=Image.BICUBIC, expand=False)
st_cx, st_cy = CX1 - 34, CY0 + 36
comp(rot, (st_cx - SW_PATCH / 2) * S, (st_cy - SW_PATCH / 2) * S)
# tiny sparkles around strawberry
for (sx, sy, sr, col) in [(CX1 - 72, CY0 + 20, 5, (255, 255, 255, 235)), (CX1 - 14, CY0 + 74, 4.5, with_a(GOLD, 240)), (CX1 - 68, CY0 + 60, 3.2, with_a(GOLD, 220))]:
    icon_sparkle(d, sx, sy, sr, col)

# ---------- Card body text ----------
body_top = cov_y1
# title
f_card_title = font_cute(24)
text_l(d, CX0 + 16, body_top + 29, '喵喵甜品屋', f_card_title, TEXT, anchor='lm', shadow=(1.0, (255, 255, 255, 150)))
# tagline pill right
f_tag = font_body(10.5, 'W6')
tag_txt = '和猫猫一起烘焙美味星！'
tag_w = d.textlength(tag_txt, font=f_tag) / S
TG_W = 10 + 10 + 4 + tag_w + 11
TG = (CX1 - 14 - TG_W, body_top + 16, CX1 - 14, body_top + 42)
shadow_rr(TG, 13, 5, (0, 2), (200, 110, 130, 50))
grad_rr(TG, 13, hx('#FFF0F3'), hx('#FFE1E9'))
stroke_rr(TG, 13, (255, 255, 255, 235), 1.6)

# meta pills
f_meta = font_body(10.5, 'W6')
META = [('users', '2-4 位甜点师', hx('#FFE3EA'), hx('#E0778E')), ('clock', '约 25 分钟', hx('#FFF0CE'), hx('#D6A03F')), ('gamepad', '软萌轻策略', hx('#E4F4E9'), hx('#63A97B'))]
mx = CX0 + 16
META_GEOM = []
for icon, label, tint_bg, tint_fg in META:
    tw_meta = d.textlength(label, font=f_meta) / S
    mw = 4 + 16 + 4 + tw_meta + 9
    box = (mx, body_top + 50, mx + mw, body_top + 74)
    shadow_rr(box, 12, 4, (0, 2), (160, 110, 90, 42))
    grad_rr(box, 12, (255, 255, 255), hx('#FFF6EC'))
    stroke_rr(box, 12, hx('#F5E2D3'), 1.4)
    grad_rr((mx + 4, body_top + 54, mx + 20, body_top + 70), 8, mixc(tint_bg, 0.75, (255, 255, 255)), tint_bg)
    META_GEOM.append((mx, label, icon, tint_fg))
    mx += mw + 6

# button texts
f_btn = font_cute(16)
text_l(d, (PR_BOX[0] + PR_BOX[2]) / 2 + 11, (BTN_Y0 + BTN_Y1) / 2 - 0.4, '开一局', f_btn, (255, 255, 255), anchor='mm', shadow=(1.0, with_a(hx('#C7526C'), 170)))
f_ghost = font_cute(14.2)
text_l(d, (GH_BOX[0] + GH_BOX[2]) / 2, (BTN_Y0 + BTN_Y1) / 2 - 0.4, '玩法速览', f_ghost, TEXT, anchor='mm', shadow=(0.7, (255, 255, 255, 170)))

# more hint
f_more = font_body(10.5, 'W6')
more_txt = '更多玩法与主题正在准备中…'
mw = d.textlength(more_txt, font=f_more) / S
mx0 = 195 - mw / 2
icon_sparkle(d, mx0 - 12, 724, 5, with_a(GOLD, 230))
text_l(d, 195, 724, more_txt, f_more, MUTED, anchor='mm')
icon_sparkle(d, 195 + mw / 2 + 12, 724, 5, with_a(GOLD, 230))

# fab texts
text_l(d, FAB_X0 + 5 + 34 + 8, (FAB_Y0 + FAB_Y1) / 2 - 7, '当前主题', f_fab_sub, MUTED, anchor='lm')
text_l(d, FAB_X0 + 5 + 34 + 8, (FAB_Y0 + FAB_Y1) / 2 + 7, fab_name, f_fab_title, TEXT, anchor='lm')
icon_hanger(d, hn_cx, hn_cy + 0.5, 12, hx('#E2768D'))
text_l(d, ma_cx, ma_cy - 0.5, '玩', font_cute(13), (255, 255, 255), anchor='mm', shadow=(0.7, with_a(PRIMARY_LIP, 140)))
text_l(d, ME_BOX[0] + 5 + 34 + 7, (FAB_Y0 + FAB_Y1) / 2 - 0.4, '我的', f_me, TEXT, anchor='lm')

# version
f_ver = font_cute(9.5)
text_l(d, 195, 806, 'v0.1.0 · 大厅设计稿 v1 · 奶油可爱', f_ver, with_a(hx('#8C7666'), 215), anchor='mm')

# composite icon/text overlay then meta icons
img.alpha_composite(ov)
# meta icons need drawing on fresh overlay after (or draw before composite) -> draw now
ov2 = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d2 = ImageDraw.Draw(ov2)
for mx_i, label, icon, tint_fg in META_GEOM:
    cx_i, cy_i = mx_i + 12, body_top + 62
    if icon == 'users':
        icon_users(d2, cx_i, cy_i, 11, tint_fg)
    elif icon == 'clock':
        icon_clock(d2, cx_i, cy_i, 11, tint_fg)
    else:
        icon_gamepad(d2, cx_i, cy_i, 11, tint_fg)
    text_l(d2, mx_i + 24, cy_i + 0.3, label, f_meta, hx('#8D7868'), anchor='lm')
# paw icon on primary button
icon_paw(d2, PW_CX, PW_CY + 0.3, 15, PRIMARY)
# tagline heart icon
icon_heart(d2, TG[0] + 13, (TG[1] + TG[3]) / 2, 9.5, hx('#F07F98'))
text_l(d2, TG[0] + 21, (TG[1] + TG[3]) / 2 + 0.2, tag_txt, f_tag, hx('#B95970'), anchor='lm')
img.alpha_composite(ov2)

final = img.convert('RGB').resize((PW, PH), Image.LANCZOS)
final.save(OUT, optimize=True)
print('saved', OUT, final.size)
