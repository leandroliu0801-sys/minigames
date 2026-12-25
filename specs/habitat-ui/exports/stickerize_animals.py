"""stickerize_animals.py — 把《喵喵林间》旧版 155×168 方框水彩动物图处理成 512×512 透明模切贴纸。

流程：裁剪掉场景道具 → macOS Vision 主体抠图（match_cutout.swift）→ 平滑轮廓
→ 白色模切边 + 轻投影 → 居中放在 512×512 透明画布。

用法（在 specs/habitat-ui 下）：
    # 1. 编译抠图工具（仅 macOS，需要 swiftc）
    swiftc -O exports/match_cutout.swift -o /tmp/match_cutout
    # 2. 处理旧图目录 → 覆盖/输出到指定目录
    python exports/stickerize_animals.py --in <旧的 155×168 动物图目录> --out exports/mock/art/animals

依赖：Pillow；macOS Vision（VNGenerateForegroundInstanceMaskRequest）。
"""
import argparse, subprocess, sys, os, tempfile
from PIL import Image, ImageFilter, ImageChops

SRC = os.path.join(os.path.dirname(__file__), 'mock/art/animals')
TMP = os.path.join(tempfile.gettempdir(), 'habitat_sticker_tmp')
REMBG = os.environ.get('MATCH_CUTOUT', '/tmp/match_cutout')

CROPS = {
    # 原图为 155×168 圆角方框图；fox / hedgehog 原图带场景道具，需先裁剪到角色本体
    'bear': None, 'bunny': None, 'cat': None, 'duck': None,
    'fox': (0, 0, 108, 168),
    'hedgehog': (12, 14, 143, 154),
    'rabbit': None, 'squirrel': None,
}
CANVAS = 512
SUBJECT_MAX = 400

def smoothstep(v, t0, t1):
    if v <= t0: return 0
    if v >= t1: return 255
    x = (v - t0) / (t1 - t0)
    return int(255 * x * x * (3 - 2 * x))

def lut(t0, t1):
    tbl = [smoothstep(v, t0, t1) for v in range(256)]
    return tbl

def cutout(name):
    im = Image.open(f'{SRC}/{name}.png').convert('RGB')
    box = CROPS[name]
    if box: im = im.crop(box)
    p, o = f'{TMP}/{name}_in.png', f'{TMP}/{name}_cut.png'
    im.save(p)
    r = subprocess.run([REMBG, p, o], capture_output=True, text=True)
    if r.returncode != 0: raise SystemExit(f'{name}: rembg fail {r.stdout} {r.stderr}')
    return Image.open(o).convert('RGBA')

def sticker(rgba):
    a0 = rgba.split()[3]
    # 去噪点：开运算后取主体包围盒
    m = a0.point(lambda v: 255 if v > 110 else 0)
    m = m.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
    bbox = m.getbbox() or a0.getbbox()
    if not bbox: raise SystemExit('empty cutout')
    rgba = rgba.crop(bbox); m = m.crop(bbox)
    w, h = rgba.size
    scale = SUBJECT_MAX / max(w, h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    art = rgba.resize((nw, nh), Image.LANCZOS)
    # 用原始软 alpha 放大，再平滑取阈值 → 平滑轮廓
    soft = a0.crop(bbox).resize((nw, nh), Image.LANCZOS)
    soft = soft.filter(ImageFilter.GaussianBlur(max(0.8, scale * 0.35)))
    alpha = soft.point(lut(96, 186))
    # 内部填实（避免浅色区域变半透明）+ 主体包围盒限定
    keep = m.resize((nw, nh), Image.LANCZOS).point(lambda v: 255 if v > 40 else 0)
    keep = keep.filter(ImageFilter.MaxFilter(3))
    alpha = ImageChops.darker(alpha, keep) if False else alpha
    rgb = art.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.8, percent=85, threshold=2))
    art = rgb.convert('RGBA'); art.putalpha(alpha)

    border = max(9, round(SUBJECT_MAX * 0.052))
    outline = alpha.filter(ImageFilter.GaussianBlur(border * 0.62)).point(lut(30, 118))

    pad = border + 22
    W, H = nw + pad * 2, nh + pad * 2
    def on_canvas(mask):
        c = Image.new('L', (W, H), 0); c.paste(mask, (pad, pad)); return c
    base = on_canvas(outline)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sh = base.filter(ImageFilter.GaussianBlur(border * 0.55))
    sh_layer = Image.new('RGBA', (W, H), (150, 106, 92, 0))
    sh_layer.putalpha(ImageChops.offset(sh.point(lambda v: int(v * 0.26)), 0, max(2, border // 2)))
    wl = Image.new('RGBA', (W, H), (255, 252, 246, 0)); wl.putalpha(base)
    canvas.alpha_composite(sh_layer); canvas.alpha_composite(wl); canvas.alpha_composite(art, (pad, pad))
    out = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
    out.alpha_composite(canvas, (max(0, (CANVAS - W) // 2), max(0, (CANVAS - H) // 2)))
    return out

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--in', dest='src', default=SRC, help='旧版 155×168 动物图目录')
    ap.add_argument('--out', dest='outdir', default=os.path.join(os.path.dirname(__file__), 'mock/art/animals'))
    ap.add_argument('--preview', default='', help='另存一张 8 只拼图预览到该路径')
    args = ap.parse_args()
    if args.src != SRC:
        SRC = args.src
    os.makedirs(TMP, exist_ok=True)
    outdir = args.outdir
    os.makedirs(outdir, exist_ok=True)
    for name in CROPS:
        st = sticker(cutout(name)); st.save(f'{outdir}/{name}.png'); print(name, st.size)
    names = list(CROPS); cols, cell = 4, 260
    sheet = Image.new('RGBA', (cols*cell, ((len(names)+cols-1)//cols)*cell), (255, 238, 242, 255))
    for i, n in enumerate(names):
        im = Image.open(f'{outdir}/{n}.png').resize((cell-16, cell-16), Image.LANCZOS)
        sheet.alpha_composite(im, ((i % cols)*cell + 8, (i // cols)*cell + 8))
    sheet.convert('RGB').save(f'{TMP}/sticker_sheet.png')
    if args.preview:
        sheet.convert('RGB').save(args.preview)
    print('sheet ok')
