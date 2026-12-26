#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 经典主题五玩法封面合成（大厅玩法封面返工）
 *
 * 背景：经典主题大厅的玩法封面此前是手绘 SVG（线稿 + 平涂），和联机房间里的场景插画风格不统一、显得单薄。
 * 现改为「AI 生成插画 + 经典主题卡框/毛笔标题」合成 720×960 竖版封面，画风对齐各玩法
 * games/<g>/assets/classic_grid/room/scene.jpg（复古故事书风：墨线淡彩、暖灯、青绿木色）。
 *
 * 源图：specs/minigame/assets/covers/classic/<game>.png（1100×1100，AI 生成插画，无文字）
 * 产物：themes/classic_grid/preview/<game>-cover.jpg（720×960 JPEG q86，直接由 themes 物化到主包）
 *   - gems    璀璨宝石   ← gems.png
 *   - grid    电力公司   ← grid.png
 *   - habitat 自然和弦   ← habitat.png
 *   - island  波多黎各   ← island.png
 *   - gizmos  爆珠发明   ← gizmos.png
 *
 * 依赖：@resvg/resvg-js（排版 + 圆角裁切 + 系统字体楷/宋）+ jpeg-js（PNG→JPEG 瘦身，避免主包膨胀）。
 * 用法（在 boardgame-hub 根目录）：node apps/minigame/tools/prepare_classic_covers.mjs
 */
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const SRC_DIR = path.join(REPO_ROOT, 'specs/minigame/assets/covers/classic');
const OUT_DIR = path.join(REPO_ROOT, 'themes/classic_grid/preview');

const W = 720;
const H = 960;
const QUALITY = 86;

const FONT_TITLE = 'KaiTi, STKaiti, Kaiti SC, Noto Serif SC, Songti SC, SimSun, serif';
const FONT_BODY = 'Noto Serif SC, Songti SC, STSong, SimSun, serif';

const GAMES = [
  { game: 'gems', title: '璀璨宝石', tagline: '收集宝石 · 购买宝石卡 · 赢得贵族青睐', caption: '矿脉 · 工坊 · 皇室' },
  { game: 'grid', title: '电力公司', tagline: '竞拍电厂 · 囤积燃料 · 点亮整张版图', caption: '电厂 · 燃料 · 电网' },
  { game: 'habitat', title: '自然和弦', tagline: '采集地形 · 拼出栖息地 · 记录物种见闻', caption: '地形 · 栖息地 · 物种' },
  { game: 'island', title: '波多黎各', tagline: '经营庄园 · 装船贸易 · 比拼声望', caption: '庄园 · 贸易 · 声望' },
  { game: 'gizmos', title: '爆珠发明', tagline: '连锁爆珠 · 点亮工坊', caption: '齿轮 · 弹珠 · 连锁' },
];

/** 经典主题封面模板：深青外框 + 奶油卡纸 + 金线描边 + 毛笔标题 + 插画窗 + 底部题字 */
function coverSvg(title, tagline, caption, artB64) {
  // 标题/副标题/题字为居中排版：字距会让最后一个字右侧多出半个字距，x 补半个字距做视觉居中
  const titleLs = 12;
  const tagLs = 3;
  const capLs = 5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<linearGradient id="paper" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#f4e8cb"/><stop offset="1" stop-color="#e4d3ae"/></linearGradient>
<clipPath id="card"><rect x="18" y="18" width="684" height="924" rx="36"/></clipPath>
<clipPath id="art"><rect x="56" y="282" width="608" height="560" rx="20"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="#1d383a"/>
<rect x="18" y="18" width="684" height="924" rx="36" fill="url(#paper)" stroke="#c9983a" stroke-width="5"/>
<rect x="38" y="38" width="644" height="884" rx="24" fill="none" stroke="#b06a33" stroke-width="2" opacity=".45"/>
<g clip-path="url(#card)">
<g fill="#b06a33" opacity=".45">
<path d="M84 77 L91 84 L84 91 L77 84 Z"/><path d="M636 77 L643 84 L636 91 L629 84 Z"/>
<path d="M84 879 L91 886 L84 893 L77 886 Z"/><path d="M636 879 L643 886 L636 893 L629 886 Z"/>
</g>
</g>
<g fill="none" stroke="#b06a33" stroke-width="2.4" opacity=".8"><path d="M186 92 H314"/><path d="M406 92 H534"/></g>
<path d="M360 78 L372 92 L360 106 L348 92 Z" fill="#c9983a" stroke="#33261a" stroke-width="2.4"/>
<circle cx="332" cy="92" r="3.4" fill="#b06a33"/><circle cx="388" cy="92" r="3.4" fill="#b06a33"/>
<text x="${360 + titleLs / 2}" y="208" text-anchor="middle" font-family="${FONT_TITLE}" font-size="90" font-weight="700" letter-spacing="${titleLs}" fill="#33261a">${title}</text>
<text x="${360 + tagLs / 2}" y="250" text-anchor="middle" font-family="${FONT_BODY}" font-size="23" fill="#6b5844" letter-spacing="${tagLs}">${tagline}</text>
<rect x="56" y="288" width="608" height="560" rx="20" fill="#33261a" opacity=".18"/>
<image href="data:image/png;base64,${artB64}" x="56" y="282" width="608" height="560" preserveAspectRatio="xMidYMid slice" clip-path="url(#art)"/>
<rect x="56" y="282" width="608" height="560" rx="20" fill="none" stroke="#33261a" stroke-width="3.4"/>
<rect x="62.6" y="288.6" width="594.8" height="546.8" rx="14.5" fill="none" stroke="#fbf3df" stroke-width="1.3" opacity=".42"/>
<g fill="none" stroke="#b06a33" stroke-width="2" opacity=".7"><path d="M226 874 H334"/><path d="M386 874 H494"/></g>
<path d="M360 867 L367 874 L360 881 L353 874 Z" fill="#c9983a" stroke="#33261a" stroke-width="1.8"/>
<text x="${360 + capLs / 2}" y="906" text-anchor="middle" font-family="${FONT_BODY}" font-size="21" fill="#7a6b55" letter-spacing="${capLs}">${caption}</text>
</svg>`;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let total = 0;
  for (const { game, title, tagline, caption } of GAMES) {
    const src = path.join(SRC_DIR, `${game}.png`);
    if (!fs.existsSync(src)) throw new Error(`[classic_covers] 缺少源图：${src}`);
    const artB64 = fs.readFileSync(src).toString('base64');
    const svg = coverSvg(title, tagline, caption, artB64);
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: true } });
    const img = resvg.render();
    const jpg = jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, QUALITY);
    const out = path.join(OUT_DIR, `${game}-cover.jpg`);
    fs.writeFileSync(out, jpg.data);
    const kb = jpg.data.length / 1024;
    total += kb;
    console.log(`[classic_covers] ${game}.png → ${path.relative(REPO_ROOT, out)}（${title}，${img.width}×${img.height}，${kb.toFixed(1)} KB）`);
  }
  console.log(`[classic_covers] 完成：${GAMES.length} 张，共 ${total.toFixed(1)} KB`);
}

main();
