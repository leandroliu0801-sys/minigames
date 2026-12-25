#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Render the island-ui design mockups (4 tabs x 2 themes) to PNG + overview sheet.

Source of truth: exports/mock/template.html?screen=players|island|city|goods&theme=cat|classic
Each page renders in headless Chrome at 375x812 @2x -> cropped to 750x1624.

Usage (from anywhere):
    python3 specs/island-ui/exports/build_screens.py            # 8 pages + overview
    python3 specs/island-ui/exports/build_screens.py --theme cat
    python3 specs/island-ui/exports/build_screens.py --screen city
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # specs/island-ui
EXPORTS = ROOT / "exports"
MOCK = EXPORTS / "mock" / "template.html"
BUILD = EXPORTS / "build"
PAGES = ROOT / "assets" / "pages"
SHOWCASE = EXPORTS / "island-ui-showcase.html"

SCREENS = [
    ("players", "玩家页签", "7 张职业卡（带职业能力说明与卡上金币）+ 同桌 4 人卡片；内容超出可上下滑动，下滑看到同桌卡片与提示。"),
    ("island", "庄园页签", "上半屏 12 格水彩农田（有帮工的田才带帮工徽章），下半屏 12 格小镇（大型铺占 2 格）；海洋暖色场景垫底，一屏放得下。"),
    ("city", "店铺页签", "23 种店铺库存卡（4 列 6 行不滚动）：左侧色条区分生产/小公共/大公共，右上「已拥有」粉标、售罄置灰、余量 ×N；第 24 格为我的小镇入口。"),
    ("goods", "甜品页签", "公共储备 → 我的甜品 → 甜品橱窗大图（3/4，4 格）→ 三艘货船大图（每艘一行、船身内按载量放货格）→ 今日行情表；整页可上下滑动。"),
]

PALETTES = {
    "cat": ("#FFF4E8", "#FF8FA3", "#FFC857", "#FFFDF9", "#5B4636"),
    "classic": ("#f1e3c4", "#a93c2c", "#b06a33", "#fbf3df", "#33261a"),
}

SHOT_HTML = """<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#fff;overflow:hidden}
iframe{position:fixed;left:0;top:0;width:375px;height:812px;border:0;display:block}
</style></head><body><iframe id="f"></iframe><script>
var p=new URLSearchParams(location.search);
document.getElementById('f').src='../mock/template.html?screen='+(p.get('screen')||'players')+'&theme='+(p.get('theme')||'cat')+(p.get('scroll')?('&scroll='+p.get('scroll')):'');
</script></body></html>
"""

BROWSER_CANDIDATES = [
    os.environ.get("ISLAND_UI_BROWSER", ""),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
]

SCALE = 2
OUT_W, OUT_H = 375 * SCALE, 812 * SCALE


def find_browser() -> str:
    for c in BROWSER_CANDIDATES:
        if c and Path(c).exists():
            return c
    sys.exit("[build_screens] no Chromium browser found; set ISLAND_UI_BROWSER")


def render_png(browser: str, screen: str, theme: str, dest: Path, scroll: str = "", quiet: bool = False) -> None:
    BUILD.mkdir(parents=True, exist_ok=True)
    (BUILD / "_shot.html").write_text(SHOT_HTML, encoding="utf-8")
    raw = BUILD / f"_raw_{screen}_{theme}{'_s2' if scroll else ''}.png"
    url = (BUILD / "_shot.html").as_uri() + f"?screen={screen}&theme={theme}" + (f"&scroll={scroll}" if scroll else "")
    ok = False
    for attempt in range(3):
        profile = tempfile.mkdtemp(prefix="island-shot-")
        cmd = [
            browser,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--no-first-run",
            "--disable-extensions",
            "--hide-scrollbars",
            "--allow-file-access-from-files",
            f"--user-data-dir={profile}",
            f"--force-device-scale-factor={SCALE}",
            "--window-size=430,860",
            "--virtual-time-budget=5000",
            f"--screenshot={raw}",
            url,
        ]
        try:
            subprocess.run(cmd, check=True, timeout=40, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            ok = raw.exists()
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            ok = False
        finally:
            shutil.rmtree(profile, ignore_errors=True)
        if ok:
            break
    if not ok:
        sys.exit(f"[build_screens] screenshot failed after retries: {screen}/{theme}")
    if not raw.exists():
        sys.exit(f"[build_screens] screenshot failed: {screen}/{theme}")
    from PIL import Image
    im = Image.open(raw).convert("RGB")
    if im.size[0] < OUT_W or im.size[1] < OUT_H:
        sys.exit(f"[build_screens] screenshot too small {im.size} (expected >= {OUT_W}x{OUT_H})")
    im.crop((0, 30 * SCALE, OUT_W, 30 * SCALE + OUT_H)).save(dest, "PNG", optimize=True) if False else im.crop((0, 0, OUT_W, OUT_H)).save(dest, "PNG", optimize=True)
    raw.unlink(missing_ok=True)
    if not quiet:
        print(f"[build_screens] {dest.relative_to(ROOT)}  {OUT_W}x{OUT_H}  {dest.stat().st_size/1024:.0f} KB")


def render_scrolled(browser: str, screen: str, theme: str, top_dest: Path) -> bool:
    """Render the bottom-scrolled state; save *-s2.png only when the page actually scrolls."""
    from PIL import Image, ImageChops
    tmp = BUILD / "_s2.png"
    render_png(browser, screen, theme, tmp, scroll="bottom", quiet=True)
    s2 = PAGES / f"island-{screen}-{theme}-s2.png"
    a = Image.open(tmp).convert("RGB")
    b = Image.open(top_dest).convert("RGB")
    hist = ImageChops.difference(a, b).convert("L").histogram()
    changed = sum(hist[16:])
    total = a.size[0] * a.size[1]
    if changed / total < 0.0005:
        tmp.unlink(missing_ok=True)
        s2.unlink(missing_ok=True)
        return False
    tmp.replace(s2)
    print(f"[build_screens] {s2.relative_to(ROOT)}  (下滑后)")
    return True


def build_showcase() -> None:
    from html import escape
    from PIL import Image, ImageDraw, ImageFont

    font_path = "/System/Library/Fonts/Hiragino Sans GB.ttc"
    def font(sz, bold=False):
        try:
            return ImageFont.truetype(font_path, size=sz, index=1 if bold else 0)
        except Exception:
            return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Unicode.ttf", size=sz)

    # ---- overview PNG (each page scaled to 50%: 375x812; pages that scroll also get a scrolled shot)
    pw, ph = 375, 812
    gap_x, gap_y = 34, 74
    margin_x, head = 64, 214
    block_gap = 74
    S2_LABEL_H = 36
    W = margin_x * 2 + pw * 4 + gap_x * 3
    themes = ["cat", "classic"]
    has_s2 = {th: [sc for sc, _t, _d in SCREENS if (PAGES / f"island-{sc}-{th}-s2.png").exists()] for th in themes}
    block_h = {th: (ph + 52 + (S2_LABEL_H + ph + 52 if has_s2[th] else 0) + 40) for th in themes}
    H = head + sum(block_h.values()) - 20
    canvas = Image.new("RGB", (W, H), (250, 246, 238))
    dr = ImageDraw.Draw(canvas)
    dr.text((margin_x, 36), "《喵喵庄园》《新大陆总督》· 主页四页签 UI 设计稿（波多黎各 island-core）", font=font(46, True), fill=(62, 46, 34))
    dr.text((margin_x, 104), "同一套布局骨架，两套主题只换材质 / 配色 / 字体 / 插图；玩家 / 甜品页内容较多，整页可上下滑动（每套主题第二排为「下滑后」）。", font=font(21), fill=(122, 104, 88))

    def paste_page(img_path: Path, x: int, y: int) -> None:
        im = Image.open(img_path).convert("RGB").resize((pw, ph), Image.LANCZOS)
        sh = Image.new("RGBA", (pw + 24, ph + 24), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([10, 12, pw + 14, ph + 16], radius=28, fill=(60, 40, 20, 34))
        canvas.paste(sh, (x - 12, y - 12), sh)
        mask = Image.new("L", (pw, ph), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, pw - 1, ph - 1], radius=24, fill=255)
        canvas.paste(im, (x, y), mask)

    theme_titles = {"cat": "喵喵庄园 · 奶油草莓茶会", "classic": "新大陆总督 · 铜版画羊皮纸"}
    y = head
    for th in themes:
        theme = th
        dr.text((margin_x, y - 46), theme_titles[theme], font=font(32, True), fill=(74, 52, 36) if theme == "cat" else (40, 44, 38))
        sub = "tab_players / tab_island / tab_city / tab_goods" if theme == "cat" else "同布局 · 羊皮纸 + 深青书框 + 衬线字体"
        dr.text((margin_x + 500, y - 38), sub, font=font(20), fill=(140, 120, 100))
        for c, (screen, _t, _d) in enumerate(SCREENS):
            x = margin_x + c * (pw + gap_x)
            paste_page(PAGES / f"island-{screen}-{theme}.png", x, y)
            dr.text((x + 4, y + ph + 12), f"{_t}  ·  {screen}", font=font(24, True), fill=(84, 62, 44))
        y += ph + 52
        if has_s2[theme]:
            dr.text((margin_x, y + 2), "↕ 下滑后（玩家 / 甜品页内容超出时整页上下滑动）", font=font(22, True), fill=(150, 86, 60))
            y += S2_LABEL_H
            for c, (screen, _t, _d) in enumerate(SCREENS):
                f = PAGES / f"island-{screen}-{theme}-s2.png"
                if not f.exists():
                    continue
                x = margin_x + c * (pw + gap_x)
                paste_page(f, x, y)
                dr.text((x + 4, y + ph + 12), f"{_t}  ·  {screen}  ·  下滑后", font=font(24, True), fill=(120, 96, 72))
            y += ph + 52
        y += 40
    out = PAGES / "island-ui-showcase.png"
    canvas.save(out, "PNG", optimize=True)
    print(f"[build_screens] {out.relative_to(ROOT)}  {canvas.size}  {out.stat().st_size/1024:.0f} KB")

    # ---- showcase html
    def theme_html(theme: str) -> str:
        name = "喵喵庄园" if theme == "cat" else "新大陆总督"
        en = "CAT PATISSERIE · 奶油草莓茶会 / 圆体贴纸" if theme == "cat" else "CLASSIC GRID · 羊皮纸铜版画 / 深青书框"
        vibe = ("奶油糖霜底 + 粉色果冻按钮 + 贴纸白描边；页签与插画用同一套水彩猫咪贴纸，角色卡是圆形肖像、货品是布丁罐与糖袋。"
                if theme == "cat" else
                "旧羊皮纸 + 深青书框 + 砖红蜡封按钮 + 宋体标题；角色卡是铜版画肖像章、建筑与岛屿是 19 世纪博物志手绘。")
        pal = PALETTES[theme]
        sw = "".join(f'<span class="sw"><i style="background:{c}"></i>{c}</span>' for c in pal)
        shots = "".join(f"""
        <figure class="shot">
          <img src="../assets/pages/island-{s}-{theme}.png" width="750" height="1624" alt="{escape(name)} · {escape(t)}" loading="lazy">
          <figcaption><b>{escape(t)}</b><span>{escape(d)}</span></figcaption>
        </figure>""" for s, t, d in SCREENS)
        s2_items = [(s, t, d) for s, t, d in SCREENS if (PAGES / f"island-{s}-{theme}-s2.png").exists()]
        s2_block = ""
        if s2_items:
            s2_figs = "".join(f"""
        <figure class="shot">
          <img src="../assets/pages/island-{s}-{theme}-s2.png" width="750" height="1624" alt="{escape(name)} · {escape(t)} · 下滑后" loading="lazy">
          <figcaption><b>{escape(t)} · 下滑后 ↕</b><span>{escape(d)}</span></figcaption>
        </figure>""" for s, t, d in s2_items)
            s2_block = f'<h3 class="s2head">↕ 下滑后（页签内容超出时可上下滑动）</h3><div class="shots s2">{s2_figs}</div>'
        return f"""
      <section class="theme {theme}" id="{theme}">
        <header class="thead">
          <div class="tname"><span class="tn">{escape(name)}</span><span class="te">{en}</span></div>
          <p class="tvibe">{escape(vibe)}</p>
          <div class="swatches">{sw}</div>
        </header>
        <div class="shots">{shots}</div>{s2_block}
      </section>"""

    html = f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>island-ui · 波多黎各主页四页签设计稿总览</title>
<style>
body{{margin:0;background:#f7f2e8;color:#3e2e22;font-family:"PingFang SC","Hiragino Sans GB",sans-serif}}
.wrap{{max-width:1620px;margin:0 auto;padding:34px 28px 60px}}
h1{{font-size:30px;margin:0 0 8px;letter-spacing:.5px}}
.lead{{color:#7a6656;font-size:14px;line-height:1.7;margin:0 0 26px}}
.theme{{margin:30px 0 10px;padding:22px 24px 26px;border-radius:20px;background:#fffdf9;box-shadow:0 10px 30px rgba(120,90,60,.10)}}
.theme.classic{{background:#fbf3df}}
.thead{{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px 18px;margin-bottom:16px}}
.tn{{font-size:24px;font-weight:800}}
.te{{font-size:13px;color:#9c8878;letter-spacing:.5px}}
.tvibe{{flex-basis:100%;margin:0;font-size:13px;color:#7a6656;line-height:1.65}}
.swatches{{flex-basis:100%;display:flex;gap:10px;flex-wrap:wrap}}
.sw{{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#8a7565;background:#f5ecdd;padding:3px 8px 3px 4px;border-radius:999px}}
.sw i{{width:14px;height:14px;border-radius:50%;display:inline-block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}}
.shots{{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}}
.s2head{{margin:26px 0 12px;font-size:15px;color:#96603e}}
.shots.s2{{grid-template-columns:repeat(4,1fr)}}
.shot{{margin:0;background:#fff;border-radius:14px;padding:10px 10px 12px;box-shadow:0 4px 14px rgba(120,90,60,.10)}}
.shot img{{width:100%;height:auto;border-radius:10px;display:block}}
.shot figcaption{{padding:10px 4px 0;display:flex;flex-direction:column;gap:5px}}
.shot b{{font-size:14px}}
.shot span{{font-size:12px;color:#7a6656;line-height:1.6}}
</style></head><body><div class="wrap">
<h1>波多黎各（island-core）· 主页四页签 UI 设计稿</h1>
<p class="lead">同一局面（第 3 圈 · 选角阶段 · 4 人）下四个页签：玩家 / 庄园 / 店铺 / 甜品（经典主题对应 玩家 / 岛屿 / 城市 / 货物）。插图全部来自 92 张美术包（4 页签 + 1 吉祥物 + 23 建筑 + 7 角色 + 6 田块 + 5 货物，每主题 46 张）；布局骨架两主题完全一致，只换材质、配色、字体与插图。</p>
{theme_html('cat')}
{theme_html('classic')}
</div></body></html>"""
    SHOWCASE.write_text(html, encoding="utf-8")
    print(f"[build_screens] {SHOWCASE.relative_to(ROOT)}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--theme", choices=["cat", "classic"])
    ap.add_argument("--screen", choices=[s[0] for s in SCREENS])
    ap.add_argument("--showcase-only", action="store_true")
    args = ap.parse_args()
    PAGES.mkdir(parents=True, exist_ok=True)
    if not args.showcase_only:
        browser = find_browser()
        for theme in ([args.theme] if args.theme else ["cat", "classic"]):
            for screen, _t, _d in SCREENS:
                if args.screen and screen != args.screen:
                    continue
                dest = PAGES / f"island-{screen}-{theme}.png"
                render_png(browser, screen, theme, dest)
                render_scrolled(browser, screen, theme, dest)
    if not args.screen:
        build_showcase()


if __name__ == "__main__":
    main()
