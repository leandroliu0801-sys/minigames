/**
 * 主题资源生成脚本（Phase 1 矢量版）
 * - 读取 docs/design/prototype 的插画工厂（art.js），为《喵喵甜品屋》导出独立 SVG 资产文件
 * - 为《几何小星球》程序化生成极简几何 SVG 资产（零美术成本换皮验证）
 * 用法：node tools/gen-theme-assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROTO = path.join(ROOT, 'docs/design/prototype');
const THEMES = path.join(ROOT, 'themes');
const CAT_THEME = path.join(THEMES, 'cat_patisserie');
const CAT = path.join(CAT_THEME, 'assets', 'gems_core');

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

/** 把 art.js 返回的 `<svg ...>inner</svg>` 规范化为独立文件（保留原 viewBox，避免插画缩到左上角） */
function standalone(svg, attrs = {}) {
  const m = svg.match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/);
  if (!m) throw new Error('not an svg');
  const inner = m[2];
  const vb = /viewBox="([^"]+)"/.exec(m[1]);
  const merged = { ...(vb && attrs.viewBox === undefined ? { viewBox: vb[1] } : {}), ...attrs };
  const extra = Object.entries(merged)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg"${extra}>${inner}</svg>`;
}

// ---------------------------------------------------------------------------
// 载入原型数据与插画工厂
// ---------------------------------------------------------------------------
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(PROTO, 'data.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(PROTO, 'art.js'), 'utf8'), sandbox);
const ProtoArt = sandbox.window.ProtoArt;
const PROTO_DATA = sandbox.window.PROTO_DATA;
const RES_IDS = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];
const RES_COLORS = {
  res_1: ['#FFF1D6', '#E3B778'],
  res_2: ['#8E9BFF', '#5C64C9'],
  res_3: ['#9BD48A', '#5F9E55'],
  res_4: ['#FF7A93', '#E2677F'],
  res_5: ['#9C6B4E', '#7B4B33'],
  wild: ['#FFC857', '#E0A22E'],
};

// ===========================================================================
// 1. 《喵喵甜品屋》 assets
// ===========================================================================
{
  // 资源图标 128×128
  for (let i = 0; i < 6; i++) {
    write(path.join(CAT, `resources/${RES_IDS[i]}.svg`), standalone(ProtoArt.resIcon(i), { width: 128, height: 128, viewBox: '0 0 24 24' }));
  }
  // 筹码底图 128×128：圆形马卡龙底 + 图标
  for (let i = 0; i < 6; i++) {
    const [main, edge] = RES_COLORS[RES_IDS[i]];
    const icon = ProtoArt.resIcon(i).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <circle cx="64" cy="66" r="56" fill="${edge}" opacity=".28"/>
  <circle cx="64" cy="62" r="54" fill="${main}" stroke="${edge}" stroke-width="5"/>
  <circle cx="64" cy="62" r="45" fill="none" stroke="#fff" stroke-width="3" opacity=".55"/>
  <ellipse cx="48" cy="38" rx="16" ry="9" fill="#fff" opacity=".35" transform="rotate(-24 48 38)"/>
  <g transform="translate(32 30) scale(2.67)">${icon}</g>
</svg>`;
    write(path.join(CAT, `chips/${RES_IDS[i]}.svg`), svg);
  }
  // 卡框 192×256（界面用 CSS 绘制为主，此处提供兜底资源）
  const frameColor = { 1: ['#EAF7E1', '#BFE3B0'], 2: ['#FFF0F4', '#F4BCCB'], 3: ['#FFF7E4', '#EFC77E'] };
  for (const t of [1, 2, 3]) {
    const [bg, edge] = frameColor[t];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="256" viewBox="0 0 192 256">
  <rect x="3" y="3" width="186" height="250" rx="26" fill="${bg}" stroke="${edge}" stroke-width="5"/>
  <rect x="15" y="15" width="162" height="226" rx="18" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7"/>
</svg>`;
    write(path.join(CAT, `cards/frames/tier_${t}.svg`), svg);
  }
  // 卡背
  for (const t of [1, 2, 3]) {
    write(path.join(CAT, `cards/backs/tier_${t}.svg`), standalone(ProtoArt.cardBack(t), { width: 192, height: 256 }));
  }
  // 卡牌池插画：tier × resource（15 张）
  const seq = { 1: 0, 2: 0, 3: 0 };
  const cards = PROTO_DATA.cards.map(([tier, bonus, points, cost]) => {
    seq[tier] += 1;
    return { id: 't' + tier + '-' + String(seq[tier]).padStart(2, '0'), tier, bonus, points, cost };
  });
  for (let t = 1; t <= 3; t++) {
    for (let b = 0; b < 5; b++) {
      const group = cards.filter((c) => c.tier === t && c.bonus === b);
      const pick = group.find((c) => c.points > 0) || group[0];
      const svg = ProtoArt.cardArt({ id: pick.id, tier: pick.tier, bonus: pick.bonus, points: pick.points });
      write(path.join(CAT, `cards/art/tier_${t}.res_${b + 1}.svg`), standalone(svg, { width: 320, height: 290 }));
    }
  }
  // 美食家头像 10 + 默认
  for (let i = 1; i <= 10; i++) {
    const id = 'p-' + String(i).padStart(2, '0');
    write(path.join(CAT, `patrons/${id}.svg`), standalone(ProtoArt.catAvatar('', id), { width: 160, height: 160 }));
  }
  write(path.join(CAT, 'patrons/default.svg'), standalone(ProtoArt.catAvatar('', 'chef'), { width: 160, height: 160 }));
  // 品牌 logo / 背景 / 装饰 / 封面
  write(path.join(CAT, 'brand/logo.svg'), standalone(ProtoArt.catAvatar('', 'chef'), { width: 96, height: 96, viewBox: '0 0 48 48' }));
  write(
    path.join(CAT, 'bg/table.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="1624" viewBox="0 0 750 1624" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#FFF7EC"/><stop offset=".55" stop-color="#FFE6EE"/><stop offset="1" stop-color="#FFE9D6"/></linearGradient>
    <pattern id="dots" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="3" fill="#fff" opacity=".5"/></pattern>
  </defs>
  <rect width="750" height="1624" fill="url(#bg)"/>
  <rect width="750" height="1624" fill="url(#dots)"/>
</svg>`,
  );
  write(
    path.join(CAT, 'decor/star.svg'),
    standalone(ProtoArt.uiIcon('star'), { width: 64, height: 64, viewBox: '0 0 20 20', color: '#FFC857' }),
  );
  write(
    path.join(CAT, 'decor/empty-slot.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200" viewBox="0 0 160 200">
  <rect x="8" y="8" width="144" height="184" rx="28" fill="#FFF7EE" stroke="#E8D6C4" stroke-width="4" stroke-dasharray="10 9"/>
  <g fill="#E3CDBB"><ellipse cx="80" cy="112" rx="18" ry="14"/><circle cx="60" cy="94" r="7"/><circle cx="74" cy="82" r="7"/><circle cx="88" cy="82" r="7"/><circle cx="100" cy="94" r="7"/></g>
</svg>`,
  );
  write(path.join(CAT, 'decor/victory.svg'), standalone(ProtoArt.victory(), { width: 750, height: 290 }));
  // 预览封面：把大厅封面场景铺进 750×1000
  const heroSvg = ProtoArt.hero().replace('<svg class="hero-svg"', '<svg width="750" height="1000"');
  write(path.join(CAT_THEME, 'preview/cover.svg'), heroSvg);
  fs.copyFileSync(path.join(CAT_THEME, 'preview/cover.svg'), path.join(CAT_THEME, 'preview/screen-1.svg'));
  write(
    path.join(CAT_THEME, 'ART_LOG.md'),
    `# ART_LOG · 喵喵甜品屋

- Phase 1 采用**矢量 SVG 资产**（由 \`tools/gen-theme-assets.mjs\` 从原型插画工厂 \`docs/design/prototype/art.js\` 导出），保证任意分辨率清晰、单文件极小。
- 正式手绘质感（WebP、15 张池插画 + 10 位美食家头像 + 背景）按 \`docs/design/theme-cat-patisserie.md\` 第 5、6 节在美术迭代阶段替换同路径文件即可，无需改代码。
- 单卡专属插画（\`assets.cardArtByCard\`）为 P2，当前由 15 张「等级 × 资源」池插画覆盖。
`,
  );
}

console.log('[gen-theme-assets] done:', CAT);
