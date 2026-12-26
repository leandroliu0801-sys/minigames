#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Build the 20 final page images for specs/habitat-ui and the review showcase.

Source of truth for the visuals is exports/mock/template.html
(?screen=table|card|chat|atlas|result & theme=cat|classic & shot=1).

Each page is rendered in a headless Chromium (Edge/Chrome) at device scale 2
inside a fixed 375x812 iframe, then cropped to 750x1624 px to match
contracts/asset-manifest.yaml.

Usage (from specs/habitat-ui):
    python exports/build_screens.py                  # 5 screens (table/card/chat/atlas/result, card=6 samples) x 2 themes + showcase
    python exports/build_screens.py --theme cat      # only one theme
    python exports/build_screens.py --screen table   # only one screen type
    python exports/build_screens.py --screen card --card card_07  # one card variant (both themes or one)
    python exports/build_screens.py --preview        # write to exports/build/ instead of assets/pages
    python exports/build_screens.py --showcase-only  # rebuild showcase html only
    python exports/build_screens.py --clean          # remove temp files in exports/build/
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # specs/habitat-ui
EXPORTS = ROOT / "exports"
MOCK = EXPORTS / "mock" / "template.html"
BUILD = EXPORTS / "build"
PAGES = ROOT / "assets" / "pages"
SHOWCASE = EXPORTS / "habitat-ui-showcase.html"

SCREENS = [
    ("table", "habitat-table"),
    ("card", "habitat-card-sheet"),
    ("chat", "habitat-chat"),
    ("atlas", "habitat-atlas"),
    ("result", "habitat-result"),
]
THEMES = ["cat", "classic"]
# 6 sample animal cards shown in the card-sheet screen (id, number, 喵喵名, 林语名, state label)
CARDS = [
    ("card_01", "01", "布丁鼠", "岩羊", "待领养 · 领取这张卡"),
    ("card_07", "07", "焦糖猫", "猞猁", "待客栏 · 尝试放动物"),
    ("card_10", "10", "蜜桃鸽", "斑鸠", "待领养 · 领取这张卡"),
    ("card_16", "16", "栗子松鼠", "松鼠", "已暂放 · 按钮禁用"),
    ("card_26", "26", "星糖兔", "雪兔", "待客栏 · 尝试放动物"),
    ("card_32", "32", "月桂狐", "沙狐", "待领养 · 领取这张卡"),
]
W, H = 375, 812          # logical viewport
SCALE = 2                # -> 750 x 1624
OUT_W, OUT_H = W * SCALE, H * SCALE

SHOT_HTML = """<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#fff;overflow:hidden}
iframe{position:fixed;left:0;top:0;width:375px;height:812px;border:0;display:block}
</style></head><body><iframe id="f"></iframe><script>
var p=new URLSearchParams(location.search);
document.getElementById('f').src='../mock/template.html?screen='+(p.get('screen')||'table')+'&theme='+(p.get('theme')||'cat')+'&card='+(p.get('card')||'')+'&shot=1';
</script></body></html>
"""

BROWSER_CANDIDATES = [
    os.environ.get("HABITAT_BROWSER", ""),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
]


def find_browser() -> str:
    for c in BROWSER_CANDIDATES:
        if c and Path(c).exists():
            return c
    sys.exit("[build_screens] no Chromium browser found; set HABITAT_BROWSER to msedge/chrome")


def ensure_mock() -> None:
    if not MOCK.exists():
        sys.exit(f"[build_screens] missing mock: {MOCK}")


def render_png(browser: str, screen: str, theme: str, dest: Path, card: str = "") -> None:
    BUILD.mkdir(parents=True, exist_ok=True)
    (BUILD / "_shot.html").write_text(SHOT_HTML, encoding="utf-8")
    raw = BUILD / f"_raw_{screen}_{card or 'x'}_{theme}.png"
    url = (BUILD / "_shot.html").as_uri() + f"?screen={screen}&theme={theme}" + (f"&card={card}" if card else "")
    profile = tempfile.mkdtemp(prefix="habitat-shot-")
    cmd = [
        browser,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--disable-extensions",
        "--hide-scrollbars",
        "--allow-file-access-from-files",
        f"--user-data-dir={profile}",
        f"--force-device-scale-factor={SCALE}",
        "--window-size=500,900",
        "--virtual-time-budget=4500",
        f"--screenshot={raw}",
        url,
    ]
    # 部分 Chrome/Chromium 版本在写出截图后进程不退出：改为轮询输出文件，写完即结束进程
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        import time
        deadline = time.time() + 45
        last_size = -1
        stable = 0
        while time.time() < deadline:
            if proc.poll() is not None:
                break
            if raw.exists():
                size = raw.stat().st_size
                if size > 0 and size == last_size:
                    stable += 1
                    if stable >= 4:
                        break
                else:
                    stable = 0
                last_size = size
            time.sleep(0.25)
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    if not raw.exists():
        sys.exit(f"[build_screens] screenshot failed: {screen}/{theme}")
    from PIL import Image
    im = Image.open(raw).convert("RGB")
    if im.size[0] < OUT_W or im.size[1] < OUT_H:
        sys.exit(f"[build_screens] screenshot too small {im.size} (expected >= {OUT_W}x{OUT_H})")
    im.crop((0, 0, OUT_W, OUT_H)).save(dest, "PNG", optimize=True)
    raw.unlink(missing_ok=True)


# --------------------------------------------------------------------------- showcase
PALETTES = {
    "cat": ("#FFF4E8", "#FF8FA3", "#FFC857", "#FFFDF9", "#5B4636"),
    "classic": ("#f1e3c4", "#a93c2c", "#b06a33", "#fbf3df", "#33261a"),
}
TERRAIN_ROWS = [
    ("terr_grey", "奶油山丘/山", "岩峰/岩", "#E3B778", "#6a5140", "可叠至 3 层"),
    ("terr_blue", "蓝莓溪流/溪", "河流/河", "#8E9BFF", "#3b4852", "不可叠放"),
    ("terr_brown", "饼干树干/干", "树干/干", "#9C6B4E", "#7c5a44", "可叠至 2 层"),
    ("terr_green", "抹茶树冠/冠", "树冠/冠", "#9BD48A", "#4d8a4f", "叠在树干上"),
    ("terr_yellow", "蛋糕田野/田", "草甸/草", "#FFE08A", "#c49a2c", "不可叠放"),
    ("terr_red", "草莓小屋/屋", "屋舍/屋", "#FF7A93", "#b8483a", "2 层红顶"),
]

CAPTIONS = [
    ("table", "对局桌面",
     "19 格 3-4-5-4-3 尖顶蜂窝棋盘：可落子格绿描边高亮，橙色虚线格为暂放区；上方 5 张可领养明卡、下方 5 区采集篮与待客栏，主按钮始终提示「还可做什么 + 还剩几枚」。明卡与待客栏手牌都不写动物名：顶端一行放「可领 + 分值」胶囊（不再压住插图），中间 48px 插图区完整展示动物贴纸，下接栖息地图案与爪印方块数；待客栏 4 张手牌等宽铺满、插图放大；采集篮的 3 枚地形徽章放大到 34×37（当前可拿篮在标题行显示「可拿」药丸）；顶栏新增带未读角标的聊天圆钮。"),
    ("card", "动物卡 · 居住条件",
     "版式照搬 antigravity_workspace 的 CardSheet：胶带 / 朱红栖印 + 标题 + 关闭钮 → 居中卡面（喵喵林间为水彩动物卡，自然和弦为 204px 博物图鉴插画图版）→ 名称签 → 栖息地面板（左六边形图案、右条件要点）→ 三行数据（住哪格 / 需要几只 / 分值）→ 单枚通栏主按钮。六张示例覆盖待领养 / 待客 / 已暂放三种按钮态。"),
    ("chat", "局内聊天",
     "主屏顶栏聊天圆钮（未读角标 2）打开底部抽屉：丝带标题「局内聊天」+ 关闭钮、提示「仅同桌可见 · 一句最多 30 字 · 5 秒内只能发一条」、气泡消息列表（对手左、自己右、领养/收录系统提示居中）、6 枚快捷语胶囊、底部输入框 + 发送钮。背景主屏压暗保留，不暂停对局。"),
    ("atlas", "区域图鉴",
     "一页看全：六种地形区（名称 + 简称 + 叠放规则）、五个采集篮的固定token构成、已解锁动物卡图版。"),
    ("result", "结算",
     "名次条 + 我的得分明细（树/山/田/屋/水/动物六类），一屏收束，主按钮「再来一局」。"),
]


def build_showcase() -> None:
    from html import escape

    def theme_block(key: str) -> str:
        name = "喵喵林间" if key == "cat" else "自然和弦"
        en = "CAT PATISSERIE · 圆体贴纸" if key == "cat" else "CLASSIC GRID · 楷体书页"
        vibe = ("奶油色糖霜底、粉色果冻按钮、贴纸白描边与硬边投影；地形是甜点与软糖。"
                if key == "cat" else
                "深青书壳包住羊皮纸内页，砖红蜡封按钮与双线墨框；动物卡面与六边形地形都是图像生成的 19 世纪博物图鉴手绘插画（岩峰 / 河流 / 树干 / 树冠 / 草甸 / 屋舍）。")
        pal = PALETTES[key]
        sw = "".join(
            f'<span class="sw"><i style="background:{c}"></i>{c}</span>' for c in pal
        )
        cards = []
        for s, title, desc in CAPTIONS:
            fn = f"habitat-{ {'table':'table','card':'card-26','chat':'chat','atlas':'atlas','result':'result'}[s] }-{key}.png"
            cards.append(f"""
        <figure class="shot">
          <img src="../assets/pages/{fn}" width="750" height="1624" alt="{escape(name)} · {escape(title)}" loading="lazy">
          <figcaption><b>{escape(title)}</b><span>{escape(desc)}</span></figcaption>
        </figure>""")
        card_shots = []
        for _cid, num, cn, cc, state in CARDS:
            cname = cn if key == "cat" else cc
            card_shots.append(f"""
          <figure class="shot small">
            <img src="../assets/pages/habitat-card-{num}-{key}.png" width="750" height="1624" alt="{escape(name)} · No.{num} {escape(cname)}" loading="lazy">
            <figcaption><b>No.{num} · {escape(cname)}</b><span>{escape(state)}</span></figcaption>
          </figure>""")
        return f"""
      <section class="theme {key}" id="{key}">
        <header class="thead">
          <div class="tname"><span class="tn">{escape(name)}</span><span class="te">{en}</span></div>
          <p class="tvibe">{vibe}</p>
          <div class="swatches">{sw}</div>
        </header>
        <div class="shots">{''.join(cards)}</div>
        <div class="cards-block">
          <div class="cb-title"><b>动物卡 · 六张示例</b><span>同一版式只换卡面、名称签、栖息地图案与三行数据；主按钮随状态切换：领取这张卡 / 尝试放动物（找栖息地）/ 先确认放置地形，再放动物（禁用）</span></div>
          <div class="cards-row">{''.join(card_shots)}</div>
        </div>
      </section>"""

    terr = "".join(
        f"""<tr><td><i style="background:{ct}"></i><b>{escape(nt.split('/')[0])}</b><small>{escape(nt.split('/')[1])}</small></td>
            <td><i style="background:{cc}"></i><b>{escape(nc.split('/')[0])}</b><small>{escape(nc.split('/')[1])}</small></td>
            <td class="rule">{escape(rule)}</td></tr>"""
        for _tid, nt, nc, ct, cc, rule in TERRAIN_ROWS
    )

    html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>自然和弦 · 栖息地核心 UI 重设计（两主题 × 五屏）</title>
<style>
  :root {{
    --ink:#3d2f26; --muted:#8a7666; --paper:#fdf8f0; --line:#e7d9c8;
    --cat:#FF8FA3; --cat-bg:#FFF4E8; --cls:#a93c2c; --cls-bg:#f1e3c4;
  }}
  * {{ box-sizing:border-box; }}
  html {{ -webkit-text-size-adjust:100%; }}
  body {{
    margin:0; color:var(--ink); background:#efe7dc;
    font-family:"PingFang SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;
    background-image:radial-gradient(rgba(120,90,60,.10) 1px, transparent 1px);
    background-size:22px 22px;
  }}
  .wrap {{ max-width:1480px; margin:0 auto; padding:44px 36px 80px; }}
  .hero {{ display:flex; align-items:flex-end; gap:28px; flex-wrap:wrap; margin-bottom:34px; }}
  .hero .eyebrow {{ font-size:12px; letter-spacing:.28em; font-weight:800; color:#b06a33; }}
  .hero h1 {{ margin:8px 0 10px; font-size:40px; line-height:1.12; letter-spacing:.5px; font-weight:900; }}
  .hero p {{ margin:0; max-width:720px; font-size:14px; line-height:1.75; color:#6f5c4c; }}
  .hero .meta {{ margin-left:auto; display:flex; gap:10px; flex-wrap:wrap; }}
  .pill {{ font-size:12px; font-weight:700; padding:7px 13px; border-radius:999px; background:#fff; border:1px solid var(--line); box-shadow:0 1px 0 rgba(90,60,30,.08); }}
  .pill.cat {{ background:var(--cat-bg); border-color:#ffd0d9; color:#b2425c; }}
  .pill.cls {{ background:#e7ebe6; border-color:#b9c7bd; color:#23463f; }}

  .theme {{ border-radius:28px; padding:26px 26px 30px; margin-top:26px; position:relative; }}
  .theme.cat {{ background:linear-gradient(180deg,#FFF4E8,#FFEEDF); border:1px solid #ffd9c4; box-shadow:0 2px 0 #fff inset, 0 18px 40px -24px rgba(190,110,80,.45); }}
  .theme.classic {{ background:linear-gradient(180deg,#f1e3c4,#ead8b4); border:1px solid #c9b184; box-shadow:0 2px 0 rgba(255,255,255,.55) inset, 0 18px 40px -24px rgba(70,45,20,.5); }}
  .thead {{ display:flex; align-items:center; gap:22px; flex-wrap:wrap; margin-bottom:20px; }}
  .tname {{ display:flex; align-items:baseline; gap:12px; }}
  .tn {{ font-size:28px; font-weight:900; letter-spacing:1px; }}
  .theme.cat .tn {{ color:#5B4636; }}
  .theme.classic .tn {{ color:#1d383a; font-family:"KaiTi","STKaiti","Kaiti SC","SimSun",serif; }}
  .te {{ font-size:11px; font-weight:700; letter-spacing:.16em; color:var(--muted); }}
  .tvibe {{ margin:0; font-size:13px; color:#6f5c4c; max-width:520px; line-height:1.6; flex:1 1 320px; }}
  .swatches {{ display:flex; gap:8px; flex-wrap:wrap; margin-left:auto; }}
  .sw {{ display:inline-flex; align-items:center; gap:5px; font-size:11px; font-family:ui-monospace,Consolas,monospace; color:#6f5c4c; background:rgba(255,255,255,.6); padding:3px 8px 3px 4px; border-radius:999px; border:1px solid rgba(120,90,60,.14); }}
  .sw i {{ width:14px; height:14px; border-radius:50%; border:1px solid rgba(0,0,0,.12); display:inline-block; }}

  .shots {{ display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:16px; align-items:start; }}
  .shot {{ margin:0; }}
  .shot img {{ width:100%; height:auto; display:block; border-radius:22px; background:#fff;
    box-shadow:0 0 0 1px rgba(60,40,20,.08), 0 22px 38px -20px rgba(60,30,20,.5), 0 2px 0 rgba(255,255,255,.7) inset; }}
  .theme.classic .shot img {{ border-radius:12px; }}
  .shot figcaption {{ margin-top:12px; padding:0 4px; }}
  .shot figcaption b {{ display:block; font-size:14px; margin-bottom:5px; letter-spacing:.3px; }}
  .shot figcaption span {{ display:block; font-size:11.5px; line-height:1.65; color:#7a6757; }}

  .cards-block {{ margin-top:24px; padding-top:20px; border-top:1px dashed rgba(120,90,60,.25); }}
  .cb-title {{ display:flex; align-items:baseline; gap:14px; flex-wrap:wrap; margin-bottom:14px; }}
  .cb-title b {{ font-size:16px; letter-spacing:.4px; }}
  .theme.classic .cb-title b {{ font-family:"KaiTi","STKaiti","SimSun",serif; }}
  .cb-title span {{ font-size:11.5px; color:#7a6757; line-height:1.6; flex:1 1 380px; }}
  .cards-row {{ display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:14px; align-items:start; }}
  .shot.small img {{ border-radius:16px; }}
  .theme.classic .shot.small img {{ border-radius:9px; }}
  .shot.small figcaption {{ margin-top:8px; text-align:center; }}
  .shot.small figcaption b {{ font-size:12.5px; margin-bottom:2px; }}
  .shot.small figcaption span {{ font-size:10.5px; color:#8a7666; }}

  .legend {{ margin-top:30px; background:#fffdf8; border:1px solid var(--line); border-radius:22px; padding:24px 26px 20px; box-shadow:0 18px 40px -26px rgba(90,60,30,.4); }}
  .legend h2 {{ margin:0 0 4px; font-size:20px; letter-spacing:.4px; }}
  .legend p {{ margin:0 0 14px; font-size:12.5px; color:#7a6757; line-height:1.7; }}
  table {{ width:100%; border-collapse:collapse; font-size:12.5px; }}
  th, td {{ text-align:left; padding:9px 10px; border-bottom:1px solid #efe4d4; }}
  th {{ font-size:11px; letter-spacing:.08em; color:#9a8573; font-weight:700; }}
  td i {{ display:inline-block; width:16px; height:16px; border-radius:5px; vertical-align:-3px; margin-right:7px; border:1px solid rgba(0,0,0,.12); }}
  td b {{ font-weight:800; }}
  td small {{ margin-left:4px; font-size:11px; color:#9a8573; }}
  td.rule {{ color:#7a6757; }}
  .foot {{ margin-top:26px; font-size:11.5px; color:#9a8573; line-height:1.8; }}
  .foot a {{ color:#a93c2c; font-weight:700; text-decoration:none; border-bottom:1px solid rgba(169,60,44,.35); }}

  @media (max-width:1100px) {{
    .wrap {{ padding:30px 18px 60px; }}
    .shots {{ grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }}
    .cards-row {{ grid-template-columns:repeat(3,minmax(0,1fr)); }}
    .hero h1 {{ font-size:30px; }}
  }}
  @media (max-width:620px) {{
    .shots {{ grid-template-columns:1fr; }}
    .cards-row {{ grid-template-columns:repeat(2,minmax(0,1fr)); }}
    .swatches {{ margin-left:0; }}
  }}
  @media print {{
    body {{ background:#fff; }}
    .theme {{ break-inside:avoid; }}
  }}
</style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <div>
        <div class="eyebrow">HABITAT CORE · UI REWORK · 2026-12</div>
        <h1>自然和弦 · 栖息地核心<br>两套主题，五屏 + 六张动物卡</h1>
        <p>依据 game-ui-design-workflow 链路重设计：先定风格契约（配色 / 字体 / 圆角 / 材质母题），再把「对局桌面 → 动物卡详情 → 局内聊天 → 区域图鉴 → 结算」五屏各出一套猫主题与经典主题的定稿图；动物卡详情直接参照 antigravity_workspace 的 CardSheet 排版（底部抽屉 / 居中卡面 / 栖息地面板 / 三行数据 / 单枚通栏主按钮），并逐张生成六张不同栖息条件的卡。主屏动物卡按 habitat-core AnimalCard 排版：不写名字，图下直接给栖息地图案（含爪印居住格）与爪印方块数，点击才看完整信息。所有画面来自同一个可交互模板，尺寸 750 × 1624（375 × 812 @2x）。</p>
      </div>
      <div class="meta">
        <span class="pill cat">喵喵林间 · cat_patisserie</span>
        <span class="pill cls">自然和弦 · classic_grid</span>
        <span class="pill">5 屏 × 2 主题 + 6 张动物卡示例 × 2 主题 = 20 张定稿</span>
      </div>
    </section>

{theme_block('cat')}
{theme_block('classic')}

    <section class="legend">
      <h2>六种地形区 · 两套主题的命名与配色</h2>
      <p>同一套规则（叠放关系），两种世界观叫法。色块为各主题在主屏棋盘与图鉴里实际使用的 token 色。</p>
      <table>
        <thead><tr><th style="width:26%">喵喵林间（猫主题）</th><th style="width:26%">自然和弦（经典主题）</th><th>叠放 / 相邻规则</th></tr></thead>
        <tbody>
          {terr}
        </tbody>
      </table>
      <div style="height:14px"></div>
      <h2 style="font-size:16px;margin-bottom:6px">五种区域（采集篮）与动物卡</h2>
      <p>棋盘下方五个采集篮为公共取料区：第 1 篮固定 1 枚绿色（可拿，粉/红描边高亮），第 2–5 篮各 3 枚，按轮次轮换补充。动物卡 32 张，每张由「栖息地图案（相邻格 + 叠层高度 + 爪印格）+ 分值序列 + 所需动物方块」定义；卡详情版式取自 antigravity CardSheet，本页展示 6 张不同难度与地形的示例。</p>
    </section>

    <div class="foot">
      逐屏可交互原型：<a href="mock/template.html?screen=table&amp;theme=cat" target="_blank">mock/template.html</a>（改 <code>screen=table|card|chat|atlas|result</code>、<code>theme=cat|classic</code>，卡详情再加 <code>card=card_07</code> 等六张示例）。<br>
      重建图片：<code>python exports/build_screens.py</code>；契约与提示词位于 <code>contracts/</code> 与 <code>prompts/pages/</code>。
    </div>
  </div>
</body>
</html>
"""
    SHOWCASE.write_text(html, encoding="utf-8")
    print(f"[build_screens] showcase -> {SHOWCASE}")


def clean() -> None:
    """Remove every generated scratch file in exports/build/ (none of them are deliverables)."""
    if BUILD.exists():
        for p in BUILD.iterdir():
            if p.is_file():
                p.unlink()
    print("[build_screens] scratch files in exports/build cleaned")


def main() -> None:
    ap = argparse.ArgumentParser(description="Render habitat-ui page screenshots")
    ap.add_argument("--screen", choices=[s for s, _ in SCREENS], help="single screen")
    ap.add_argument("--theme", choices=THEMES, help="single theme")
    ap.add_argument("--card", choices=[c[0] for c in CARDS], help="single card variant for --screen card")
    ap.add_argument("--preview", action="store_true", help="write previews to exports/build/ instead of assets/pages")
    ap.add_argument("--showcase-only", action="store_true", help="only rebuild exports/habitat-ui-showcase.html")
    ap.add_argument("--clean", action="store_true", help="remove temporary screenshots in exports/build/")
    ap.add_argument("--no-showcase", action="store_true")
    args = ap.parse_args()

    if args.clean:
        clean()
        return
    if args.showcase_only:
        build_showcase()
        return

    ensure_mock()
    browser = find_browser()
    screens = [s for s in SCREENS if not args.screen or s[0] == args.screen]
    themes = [t for t in THEMES if not args.theme or t == args.theme]
    cards = [c for c in CARDS if not args.card or c[0] == args.card]
    out_dir = BUILD if args.preview else PAGES
    out_dir.mkdir(parents=True, exist_ok=True)
    from PIL import Image

    for s, stem in screens:
        for t in themes:
            if s == "card":
                for cid, num, _cn, _cc, _st in cards:
                    dest = out_dir / (f"_preview_habitat-card-{num}-{t}.png" if args.preview else f"habitat-card-{num}-{t}.png")
                    render_png(browser, s, t, dest, cid)
                    print(f"[build_screens] {dest.relative_to(ROOT)}  {Image.open(dest).size}")
            else:
                dest = out_dir / (
                    f"_preview_{stem.replace('habitat-', '')}-{t}.png" if args.preview else f"habitat-{stem.replace('habitat-', '')}-{t}.png"
                )
                render_png(browser, s, t, dest)
                print(f"[build_screens] {dest.relative_to(ROOT)}  {Image.open(dest).size}")

    if not args.preview and not args.no_showcase and not args.screen and not args.theme and not args.card:
        build_showcase()


if __name__ == "__main__":
    main()
