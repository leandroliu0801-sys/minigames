/**
 * classic_grid 主题 gems_core 内容包生成脚本
 * 生成 themes/classic_grid/packs/gems_core.json（复古工坊风《璀璨宝石》）
 * 与 themes/classic_grid/assets/gems_core/ 全套 SVG 资产。
 *
 * 风格对齐 classic_grid 既有资产：墨线描边(#33261a) + 羊皮纸(#f1e3c4) + 铜(#b06a33)
 * + 黄铜(#c9983a) + 蜡封红(#a93c2c) + 楷体标题。玩法词汇用「珍宝/工坊」体系，
 * 不出现原版 IP 词汇。
 *
 * 用法：node tools/gen-classic-gems.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEME_DIR = path.join(ROOT, 'themes', 'classic_grid');
const DIR = path.join(THEME_DIR, 'assets', 'gems_core');

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

// ---------------------------------------------------------------------------
// 色板（与 classic_grid 主题 tokens 一致）
// ---------------------------------------------------------------------------
const INK = '#33261a';
const CREAM = '#fbf3df';
const PARCHMENT = '#f1e3c4';
const PARCHMENT_DARK = '#e2d2ae';
const COPPER = '#b06a33';
const BRASS = '#c9983a';
const GOLD = '#e3b23c';
const SEAL = '#a93c2c';
const SEAL_LIGHT = '#c45a43';
const TEAL = '#1d383a';

// 5 种珍宝 + 1 万能（复古宝石配色，主色 + 描边色）
const RES_COLORS = {
  res_1: { main: '#e8dcc0', edge: '#a89468', name: '白水晶' }, // 水晶白
  res_2: { main: '#4a6d9c', edge: '#2f4a70', name: '蓝琉璃' }, // 琉璃蓝
  res_3: { main: '#4d8a4f', edge: '#33613a', name: '翡翠' }, // 翡翠绿
  res_4: { main: '#b8483a', edge: '#8a2f26', name: '红玛瑙' }, // 玛瑙红
  res_5: { main: '#4a4a52', edge: '#2c2c33', name: '黑曜石' }, // 曜石黑
  wild: { main: '#e3b23c', edge: '#a87c1e', name: '鎏金锭' }, // 鎏金
};

const RES_IDS = Object.keys(RES_COLORS);

// ---------------------------------------------------------------------------
// 1. 资源图标（128×128，viewBox 24，多切面宝石）
// ---------------------------------------------------------------------------
function gemIconSvg(resId) {
  const c = RES_COLORS[resId];
  if (resId === 'wild') {
    // 鎏金锭：梯形金锭
    return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
  <path d="M5.5 9 L18.5 9 L21 16 Q21 18 19 18 L5 18 Q3 18 3 16 Z" fill="${c.main}" stroke="${c.edge}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M5.5 9 L18.5 9 L17.5 12 L6.5 12 Z" fill="#f2cd6e" stroke="${c.edge}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M7 13.5 L17 13.5" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
  <path d="M6.5 15.5 L17.5 15.5" stroke="${c.edge}" stroke-width="1" stroke-linecap="round" opacity=".4"/>
</svg>`;
  }
  // 通用多切面宝石：上冠 + 下亭 + 高光
  const hi = resId === 'res_5' ? '#8a8a96' : '#ffffff';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
  <path d="M7 4.5 L17 4.5 L21 9.5 L12 20 L3 9.5 Z" fill="${c.main}" stroke="${c.edge}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M7 4.5 L17 4.5 L14.5 9.5 L9.5 9.5 Z" fill="${hi}" opacity=".38"/>
  <path d="M3 9.5 L21 9.5 M9.5 9.5 L12 20 M14.5 9.5 L12 20" stroke="${c.edge}" stroke-width="1.1" opacity=".75"/>
  <path d="M7 4.5 L9.5 9.5 M17 4.5 L14.5 9.5" stroke="${c.edge}" stroke-width="1.1" opacity=".75"/>
  <ellipse cx="9" cy="7.4" rx="2" ry="1" fill="${hi}" opacity=".5" transform="rotate(-24 9 7.4)"/>
</svg>`;
}

for (const id of RES_IDS) {
  write(path.join(DIR, `resources/${id}.svg`), gemIconSvg(id));
}

// ---------------------------------------------------------------------------
// 2. 筹码底图（128×128：黄铜圆环 + 宝石）
// ---------------------------------------------------------------------------
function chipSvg(resId) {
  const c = RES_COLORS[resId];
  const icon = gemIconSvg(resId)
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>$/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <circle cx="64" cy="67" r="55" fill="${INK}" opacity=".22"/>
  <circle cx="64" cy="63" r="54" fill="${PARCHMENT_DARK}" stroke="${INK}" stroke-width="4"/>
  <circle cx="64" cy="63" r="46" fill="${CREAM}" stroke="${COPPER}" stroke-width="2.4" opacity=".9"/>
  <circle cx="64" cy="63" r="40" fill="none" stroke="${BRASS}" stroke-width="2" stroke-dasharray="6 5"/>
  <g transform="translate(32 31) scale(2.67)">${icon}</g>
</svg>`;
}

for (const id of RES_IDS) {
  write(path.join(DIR, `chips/${id}.svg`), chipSvg(id));
}

// ---------------------------------------------------------------------------
// 3. 卡框（192×256，三档色带：铜 / 黄铜 / 蜡封红）
// ---------------------------------------------------------------------------
const FRAME_COLORS = {
  tier_1: { bg: PARCHMENT, edge: COPPER },
  tier_2: { bg: CREAM, edge: BRASS },
  tier_3: { bg: '#f6e7c8', edge: SEAL },
};
for (const [tier, fc] of Object.entries(FRAME_COLORS)) {
  write(
    path.join(DIR, `cards/frames/${tier}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="256" viewBox="0 0 192 256">
  <rect x="4" y="4" width="184" height="248" rx="14" fill="${fc.bg}" stroke="${INK}" stroke-width="4"/>
  <rect x="15" y="15" width="162" height="226" rx="9" fill="none" stroke="${fc.edge}" stroke-width="2.4" opacity=".8"/>
  <circle cx="26" cy="26" r="4" fill="${BRASS}" stroke="${INK}" stroke-width="1.4"/>
  <circle cx="166" cy="26" r="4" fill="${BRASS}" stroke="${INK}" stroke-width="1.4"/>
  <circle cx="26" cy="230" r="4" fill="${BRASS}" stroke="${INK}" stroke-width="1.4"/>
  <circle cx="166" cy="230" r="4" fill="${BRASS}" stroke="${INK}" stroke-width="1.4"/>
</svg>`,
  );
}

// ---------------------------------------------------------------------------
// 4. 卡背（192×256：深青底 + 黄铜罗盘星 + 珍宝剪影）
// ---------------------------------------------------------------------------
for (const tier of ['tier_1', 'tier_2', 'tier_3']) {
  write(
    path.join(DIR, `cards/backs/${tier}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="256" viewBox="0 0 192 256">
  <rect x="4" y="4" width="184" height="248" rx="14" fill="${TEAL}" stroke="${INK}" stroke-width="4"/>
  <rect x="15" y="15" width="162" height="226" rx="9" fill="none" stroke="${BRASS}" stroke-width="2" opacity=".8"/>
  <circle cx="96" cy="128" r="44" fill="none" stroke="${BRASS}" stroke-width="2.6" opacity=".85"/>
  <path d="M96 92 L105 119 L133 128 L105 137 L96 164 L87 137 L59 128 L87 119 Z" fill="${BRASS}" opacity=".9"/>
  <path d="M96 106 L101.5 122.5 L118 128 L101.5 133.5 L96 150 L90.5 133.5 L74 128 L90.5 122.5 Z" fill="${PARCHMENT}" opacity=".55"/>
  <circle cx="96" cy="128" r="8" fill="${SEAL}" stroke="${INK}" stroke-width="2"/>
</svg>`,
  );
}

// ---------------------------------------------------------------------------
// 5. 卡面池插画（15 张：tier × resource，工坊珍宝陈列风）
// ---------------------------------------------------------------------------
const ART_BG = `<ellipse cx="60" cy="88" rx="36" ry="6" fill="${PARCHMENT_DARK}" opacity=".55"/>
  <ellipse cx="60" cy="86" rx="33" ry="4.6" fill="${CREAM}"/>
  <path d="M22 24 Q22 28 26 28 Q22 28 22 32 Q22 28 18 28 Q22 28 22 24Z" fill="${BRASS}" opacity=".8"/>
  <path d="M100 60 Q100 64 104 64 Q100 64 100 68 Q100 64 96 64 Q100 64 100 60Z" fill="${BRASS}" opacity=".8"/>
  <path d="M88 10 Q88 14 92 14 Q88 14 88 18 Q88 14 84 14 Q88 14 88 10Z" fill="${BRASS}" opacity=".8"/>`;

/** 通用切面宝石主体（可缩放/位移） */
function gemBody(cx, cy, r, c, hi = '#ffffff') {
  const s = r / 8;
  return `<g transform="translate(${cx} ${cy}) scale(${s})">
  <path d="M-5 -7.5 L5 -7.5 L9 -2.5 L0 10.5 L-9 -2.5 Z" fill="${c.main}" stroke="${c.edge}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M-5 -7.5 L5 -7.5 L2.5 -2.5 L-2.5 -2.5 Z" fill="${hi}" opacity=".4"/>
  <path d="M-9 -2.5 L9 -2.5 M-2.5 -2.5 L0 10.5 M2.5 -2.5 L0 10.5 M-5 -7.5 L-2.5 -2.5 M5 -7.5 L2.5 -2.5" stroke="${c.edge}" stroke-width="1" opacity=".75"/>
</g>`;
}

function artSvg(kind, resId) {
  const c = RES_COLORS[resId];
  const hi = resId === 'res_5' ? '#8a8a96' : '#ffffff';
  let body = '';
  if (kind === 'tier_1') {
    // 单件珍宝置于托架
    body = `
  <path d="M38 74 L82 74 L78 84 Q60 89 42 84 Z" fill="${COPPER}" opacity=".85" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M42 77 L78 77" stroke="${CREAM}" stroke-width="1.4" opacity=".5"/>
  ${gemBody(60, 56, 17, c, hi)}`;
  } else if (kind === 'tier_2') {
    // 双件珍宝 + 黄铜秤盘
    body = `
  <path d="M30 76 Q60 88 90 76 L86 84 Q60 93 34 84 Z" fill="${BRASS}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  ${gemBody(46, 58, 13, c, hi)}
  ${gemBody(74, 62, 10, c, hi)}`;
  } else {
    // 三件珍宝陈列于多层架
    body = `
  <rect x="30" y="78" width="60" height="5" rx="2.5" fill="${COPPER}" stroke="${INK}" stroke-width="1.4"/>
  <rect x="36" y="62" width="48" height="4.4" rx="2.2" fill="${BRASS}" stroke="${INK}" stroke-width="1.3"/>
  ${gemBody(45, 54, 9.5, c, hi)}
  ${gemBody(60, 55, 10.5, c, hi)}
  ${gemBody(75, 54, 9.5, c, hi)}
  ${gemBody(52, 71, 8, c, hi)}
  ${gemBody(68, 71, 8, c, hi)}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 5 104 94" width="320" height="290">
  <defs>
    <radialGradient id="ga-${kind}-${resId}" cx=".38" cy=".32" r=".8">
      <stop offset="0" stop-color="${c.main}"/>
      <stop offset="1" stop-color="${c.edge}"/>
    </radialGradient>
  </defs>
  ${ART_BG}
  ${body}
</svg>`;
}

for (const tier of ['tier_1', 'tier_2', 'tier_3']) {
  for (const res of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5']) {
    write(path.join(DIR, `cards/art/${tier}.${res}.svg`), artSvg(tier, res));
  }
}

// ---------------------------------------------------------------------------
// 6. 美食家 → 行会大师头像（10 位 + 默认；复古徽章风人像）
// ---------------------------------------------------------------------------
// 复古人像：圆形羊皮纸底 + 铜环 + 简笔人物（发型/肤色/衣领各异）
const MASTERS = [
  { hair: '#8a8a96', skin: '#e8c9a8', coat: SEAL }, // 银发老会长
  { hair: '#5a4632', skin: '#f0d4b0', coat: '#3d7a66' }, // 深发鉴定师
  { hair: '#c9983a', skin: '#e8c9a8', coat: '#4a6d9c' }, // 金发珠宝匠
  { hair: '#2c2c33', skin: '#d9b08c', coat: '#7a4d28' }, // 短发锻造师
  { hair: '#a89468', skin: '#f0d4b0', coat: '#6a5140' }, // 灰发收藏家
  { hair: '#8a2f26', skin: '#e8c9a8', coat: '#33613a' }, // 红发估价师
  { hair: '#4a4a52', skin: '#d9b08c', coat: TEAL }, // 黑发切磨师
  { hair: '#b06a33', skin: '#f0d4b0', coat: '#5a4632' }, // 棕发商行主
  { hair: '#e8dcc0', skin: '#e8c9a8', coat: '#8a2f26' }, // 白发掌柜
  { hair: '#33613a', skin: '#d9b08c', coat: '#8a68a6' }, // 绿发学徒
];

function masterSvg(i) {
  const m = MASTERS[i];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="160" height="160">
  <circle cx="24" cy="24" r="22" fill="${PARCHMENT}" stroke="${COPPER}" stroke-width="2.6"/>
  <circle cx="24" cy="24" r="18.5" fill="none" stroke="${BRASS}" stroke-width="1.2" opacity=".8"/>
  <path d="M13 38 Q15 30 24 30 Q33 30 35 38 Q30 41 24 41 Q18 41 13 38Z" fill="${m.coat}" stroke="${INK}" stroke-width="1.6"/>
  <path d="M21 30 L24 34 L27 30" fill="none" stroke="${CREAM}" stroke-width="1.4"/>
  <circle cx="24" cy="21.5" r="7.6" fill="${m.skin}" stroke="${INK}" stroke-width="1.5"/>
  <path d="M16.5 20.5 Q16 13.5 24 13 Q32 13.5 31.5 20.5 Q28 17.5 24 17.8 Q20 17.5 16.5 20.5Z" fill="${m.hair}" stroke="${INK}" stroke-width="1.3"/>
  <circle cx="21" cy="21.8" r="1.1" fill="${INK}"/>
  <circle cx="27" cy="21.8" r="1.1" fill="${INK}"/>
  <path d="M21.6 25.6 Q24 27 26.4 25.6" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;
}

for (let i = 0; i < 10; i++) {
  const id = `p-${String(i + 1).padStart(2, '0')}`;
  const file = path.join(DIR, `patrons/${id}.svg`);
  // 已经替换为 AI 生图油画头像（内嵌 base64 jpg）时不再用占位徽章覆盖
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('data:image/jpeg;base64,')) continue;
  write(file, masterSvg(i));
}
write(path.join(DIR, 'patrons/default.svg'), masterSvg(0));

// ---------------------------------------------------------------------------
// 7. 品牌 logo（720×360 铭牌）+ 背景（750×1624）+ 装饰
// ---------------------------------------------------------------------------
write(
  path.join(DIR, 'brand/logo.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360" viewBox="0 0 720 360"><rect x="6" y="6" width="708" height="348" rx="30" fill="${PARCHMENT}" stroke="${TEAL}" stroke-width="10"/>
  <rect x="22" y="22" width="676" height="316" rx="22" fill="none" stroke="${COPPER}" stroke-width="3" opacity=".7"/>
  <g transform="translate(46 92) scale(2.75)">
    <path d="M7 4.5 L17 4.5 L21 9.5 L12 20 L3 9.5 Z" fill="#4d8a4f" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M7 4.5 L17 4.5 L14.5 9.5 L9.5 9.5 Z" fill="#fff" opacity=".4"/>
    <path d="M3 9.5 L21 9.5 M9.5 9.5 L12 20 M14.5 9.5 L12 20" stroke="${INK}" stroke-width="1.6" opacity=".7"/>
  </g>
  <text x="252" y="168" font-family="'KaiTi', 'STKaiti', 'Kaiti SC', 'Noto Serif SC', serif" font-size="84" font-weight="700" fill="${INK}">璀璨宝石</text>
  <text x="256" y="226" font-family="'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif" font-size="25" fill="${INK}" opacity=".72">收集珍宝、赢得行会大师的青睐</text>
  <path d="M256 252 H650" stroke="${COPPER}" stroke-width="2.5" opacity=".55"/>
  <g fill="${BRASS}" stroke="${INK}" stroke-width="1.4">
    <circle cx="46" cy="46" r="5"/><circle cx="674" cy="46" r="5"/><circle cx="46" cy="314" r="5"/><circle cx="674" cy="314" r="5"/>
  </g></svg>`,
);

write(
  path.join(DIR, 'bg/table.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="1624" viewBox="0 0 750 1624" preserveAspectRatio="xMidYMid slice"><defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
    <stop offset="0" stop-color="#f1e3c4"/><stop offset=".5" stop-color="#f1e3c4"/><stop offset="1" stop-color="#e2d2ae"/>
  </linearGradient>
  <pattern id="grain" width="26" height="26" patternUnits="userSpaceOnUse">
    <circle cx="4" cy="5" r="1.1" fill="${INK}" opacity=".07"/><circle cx="16" cy="14" r="1.3" fill="${INK}" opacity=".06"/><circle cx="9" cy="21" r="0.9" fill="${INK}" opacity=".07"/>
  </pattern>
</defs>
<rect width="750" height="1624" fill="${TEAL}"/>
<rect x="14" y="14" width="722" height="1596" rx="34" fill="url(#bg)" stroke="${BRASS}" stroke-width="4"/>
<rect x="26" y="26" width="698" height="1572" rx="26" fill="none" stroke="${COPPER}" stroke-width="2" opacity=".55"/>
<rect x="14" y="14" width="722" height="1596" rx="34" fill="url(#grain)"/>
<g fill="${BRASS}" stroke="${INK}" stroke-width="1.6">
  <circle cx="44" cy="44" r="6"/><circle cx="706" cy="44" r="6"/><circle cx="44" cy="1580" r="6"/><circle cx="706" cy="1580" r="6"/>
</g></svg>`,
);

write(
  path.join(DIR, 'decor/star.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 20 20" color="${BRASS}"><path d="M10 2.6 L12.4 7.4 L17.8 8.1 L13.8 11.9 L14.9 17.4 L10 14.7 L5.1 17.4 L6.2 11.9 L2.2 8.1 L7.6 7.4 Z" fill="currentColor" stroke="${INK}" stroke-width=".5" stroke-linejoin="round"/></svg>`,
);

write(
  path.join(DIR, 'decor/empty-slot.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200" viewBox="0 0 160 200">
  <rect x="8" y="8" width="144" height="184" rx="14" fill="none" stroke="${COPPER}" stroke-width="3" stroke-dasharray="8 8" opacity=".7"/>
  <path d="M80 76 L92 92 L112 96 L98 110 L102 130 L80 120 L58 130 L62 110 L48 96 L68 92 Z" fill="none" stroke="${COPPER}" stroke-width="2.4" stroke-linejoin="round" opacity=".5"/>
</svg>`,
);

write(
  path.join(DIR, 'decor/victory.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 92" width="750" height="290">
  <circle cx="18" cy="14" r="3" fill="${BRASS}"/>
  <path d="M200 6 l4 4 -4 4 -4 -4z" fill="${SEAL_LIGHT}"/>
  <circle cx="226" cy="20" r="3" fill="#4a6d9c"/>
  <path d="M8 32 l4 4 -4 4 -4 -4z" fill="${GOLD}"/>
  <ellipse cx="120" cy="86" rx="74" ry="7" fill="${PARCHMENT_DARK}" opacity=".6"/>
  <g transform="translate(52 14) scale(1.35)">
    <path d="M7 4.5 L17 4.5 L21 9.5 L12 20 L3 9.5 Z" fill="#4d8a4f" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7 4.5 L17 4.5 L14.5 9.5 L9.5 9.5 Z" fill="#fff" opacity=".42"/>
    <path d="M3 9.5 L21 9.5 M9.5 9.5 L12 20 M14.5 9.5 L12 20" stroke="${INK}" stroke-width="1.2" opacity=".7"/>
  </g>
  <g transform="translate(120 14) scale(1.35)">
    <path d="M7 4.5 L17 4.5 L21 9.5 L12 20 L3 9.5 Z" fill="#b8483a" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7 4.5 L17 4.5 L14.5 9.5 L9.5 9.5 Z" fill="#fff" opacity=".42"/>
    <path d="M3 9.5 L21 9.5 M9.5 9.5 L12 20 M14.5 9.5 L12 20" stroke="${INK}" stroke-width="1.2" opacity=".7"/>
  </g>
  <g transform="translate(188 14) scale(1.35)">
    <path d="M7 4.5 L17 4.5 L21 9.5 L12 20 L3 9.5 Z" fill="#4a6d9c" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7 4.5 L17 4.5 L14.5 9.5 L9.5 9.5 Z" fill="#fff" opacity=".42"/>
    <path d="M3 9.5 L21 9.5 M9.5 9.5 L12 20 M14.5 9.5 L12 20" stroke="${INK}" stroke-width="1.2" opacity=".7"/>
  </g>
  <text x="120" y="76" text-anchor="middle" font-family="'KaiTi', 'STKaiti', 'Kaiti SC', 'Noto Serif SC', serif" font-size="20" font-weight="700" fill="${INK}">行会大师的青睐已至</text>
</svg>`,
);

// ---------------------------------------------------------------------------
// 8. 内容包 packs/gems_core.json
// ---------------------------------------------------------------------------
const P = (rel) => `assets/gems_core/${rel}`;

const pack = {
  gameId: 'gems_core',
  vocabulary: {
    gameTitle: '璀璨宝石',
    scoreUnit: '声望',
    tiers: ['学徒之作', '匠师精品', '传世珍品'],
    patronTitle: '行会大师',
    terms: {
      card: '珍宝',
      bonus: '行会折扣',
      bank: '珍宝柜',
      deck: '暗匣',
      reservedArea: '预留匣',
      patron: '行会大师',
      take: '收集',
      buy: '收入囊中',
      reserve: '预留',
      discard: '归还',
    },
    resources: {
      res_1: { label: '白水晶', short: '晶' },
      res_2: { label: '蓝琉璃', short: '琉' },
      res_3: { label: '翡翠', short: '翠' },
      res_4: { label: '红玛瑙', short: '瑙' },
      res_5: { label: '黑曜石', short: '曜' },
      wild: { label: '鎏金锭', short: '金' },
    },
    cardNamePattern: '{tier}·{resource}',
    patronNames: {
      'p-01': '银须会长',
      'p-02': '翠玉鉴定师',
      'p-03': '金瞳珠宝匠',
      'p-04': '铁腕锻造师',
      'p-05': '灰袍收藏家',
      'p-06': '赤霞估价师',
      'p-07': '玄石切磨师',
      'p-08': '琥珀商行主',
      'p-09': '白霜掌柜',
      'p-10': '青梧学徒',
    },
    phrases: {
      goldGained: '，还得到 1 块{resource}',
    },
    ui: {
      'lobby.meta': '2-4 位珍宝商 · 约 25 分钟 · 经典轻策略',
      'lobby.section': '今天想开哪一局？',
      'room.waiting': '等小伙伴入座，一起开门迎客～',
      'game.turnMe': '轮到你掌柜，想收集点什么？',
      'game.turnOther': '{player} 的回合',
      'game.turnDiscard': '珍宝拿太多啦，请归还 {count} 份',
      'game.turnPatron': '有 {count} 位行会大师同时到访，选 1 位吧',
      'game.finalBanner': '终局倒计时：{player} 已收得 {score} {scoreUnit}，本轮结束后结算！',
      'game.autoPill': '学徒正在帮你照看铺面～',
      'game.autoReturn': '点我回来',
      'game.selectedPrefix': '已选：',
      'game.btnTake': '收集！',
      'game.btnReserve': '放进预留匣',
      'game.btnBuy': '收入囊中！',
      'game.cannotAfford': '珍宝还差 {n} 份，再去收集一点吧',
      'game.reservedFull': '预留匣满啦（3/3）',
      'game.slotEmpty': '空',
      'game.deck': '暗匣',
      'game.deckLeft': '余 {n}',
      'game.deckEmpty': '空',
      'game.strip.patron': '行会大师',
      'game.assets.score': '声望',
      'game.assets.hand': '珍宝',
      'game.assets.bonus': '折扣',
      'game.assets.none': '暂无',
      'game.assets.reserved': '预留匣',
      'game.opp.cards': '珍宝 {n}',
      'game.opp.reserved': '预留 {n}',
      'game.sheet.cost': '原价费用',
      'game.sheet.pay': '行会折扣抵扣',
      'game.sheet.need': '需要 {need} = 实付 {pay}',
      'game.sheet.have': '你有 {have}，缺 {need}',
      'game.sheet.enough': '珍宝充足',
      'game.sheet.insufficient': '珍宝不足（还差 {n} 份）',
      'game.sheet.reserved': '已在你预留匣',
      'game.sheet.bonusFrom': '行会折扣 {resource} +1',
      'game.sheet.originBoard': '宝石陈列',
      'game.sheet.originReserved': '来自预留匣',
      'game.sheet.originDeck': '暗匣取出',
      'game.discard.title': '珍宝拿太多啦（{have}/10），请归还 {n} 份',
      'game.discard.confirm': '归还这些',
      'game.discard.left': '还需归还 {n} 份',
      'game.patron.title': '有 {count} 位行会大师同时到访！',
      'game.patron.sub': '先接待哪一位？（本回合只能选 1 位）',
      'game.patron.claim': '接待这位',
      'game.blind.title': '从「{tier}」暗匣里预留 1 件神秘珍宝？',
      'game.blind.desc': '只有你能看到它的真容；其他人只知道你预留了一件',
      'game.blind.ok': '取出并预留',
      'game.log.title': '对局记录',
      'game.rules.title': '玩法速览 · {title}',
      'game.rules.body':
        '1. 轮到你时四选一：收集 3 种不同珍宝；同一种拿 2 个（柜里至少 4 个）；预留 1 件珍宝并附赠 1 块鎏金锭；或收入一件买得起的珍宝。\n2. 收入珍宝会永久获得 1 份行会折扣，之后收购同类珍宝可抵扣 1 份；鎏金锭可 1:1 抵任何缺的珍宝。\n3. 手头珍宝（含鎏金锭）超过 10 份时，要归还多余的再结束回合。\n4. 行会折扣满足行会大师的要求时，会自动获得 1 位大师的青睐；同时满足多位时只能选 1 位。\n5. 任意玩家达到目标声望后触发终局倒计时，本轮所有人走完后结算：声望高者胜，同声望时珍宝更少者胜。',
      'game.exit.title': '要离开璀璨宝石吗？',
      'game.exit.body': '离开后本局仍会继续，由学徒帮你照看铺面哦',
      'game.exit.leave': '离开',
      'game.patron.req': '需要 {resources}',
      'game.patron.points': '+{points} {scoreUnit}',
      'game.result.title': '打烊啦！',
      'game.result.sub': '本局声望结算',
      'game.result.again': '再来一局',
      'game.result.back': '返回大厅',
      'game.result.cards': '珍宝 {cards} 件',
      'game.result.patrons': '行会大师 {patrons} 位',
      'game.turnTimer': '思考中…',
      'game.round': '第 {round} 轮',
      'game.ruleHint': '点珍宝柜收集，或点珍宝查看详情',
      'game.patron.none': '还没有行会大师到访',
      'game.you': '你',
    },
  },
  logTemplates: {
    TAKE_RESOURCES: '{player} 收集了 {resources}',
    'RESERVE_CARD.board': '{player} 把「{cardName}」放进了预留匣{goldNote}',
    'RESERVE_CARD.deck': '{player} 从{tier}暗匣里预留了 1 件神秘珍宝{goldNote}',
    BUY_CARD: '{player} 将「{cardName}」收入囊中{pointsNote}',
    DISCARD_RESOURCES: '{player} 把 {resources} 归还了珍宝柜',
    CLAIM_PATRON: '{player} 获得了{patronName}的青睐！{pointsNote}',
    FINAL_ROUND: '终局倒计时：{player} 已收得 {score} 声望，本轮结束后结算',
    GAME_OVER: '打烊啦！正在结算声望…',
    PROMPT_DISCARD: '珍宝拿太多啦，请归还 {count} 份',
    PROMPT_PATRON: '有 {count} 位行会大师同时到访，选 1 位吧',
  },
  tokens: {
    color: {
      resource: {
        res_1: { main: '#e8dcc0', soft: '#f4eedd' },
        res_2: { main: '#4a6d9c', soft: '#dde5ef' },
        res_3: { main: '#4d8a4f', soft: '#dcead9' },
        res_4: { main: '#b8483a', soft: '#f0d9d4' },
        res_5: { main: '#4a4a52', soft: '#dfdfe3' },
        wild: { main: '#e3b23c', soft: '#f6e8c3' },
      },
    },
  },
  assets: {
    logo: P('brand/logo.svg'),
    background: P('bg/table.svg'),
    resourceIcons: Object.fromEntries(RES_IDS.map((r) => [r, P(`resources/${r}.svg`)])),
    resourceChips: Object.fromEntries(RES_IDS.map((r) => [r, P(`chips/${r}.svg`)])),
    cardFrames: Object.fromEntries(['tier_1', 'tier_2', 'tier_3'].map((t) => [t, P(`cards/frames/${t}.svg`)])),
    cardBacks: Object.fromEntries(['tier_1', 'tier_2', 'tier_3'].map((t) => [t, P(`cards/backs/${t}.svg`)])),
    // 卡面插画：两主题统一走 AI 生图 jpg（tier × resource 共 15 张，位于 cards/art/tier_N.res_M.jpg，非本脚本生成）
    cardArtByTier: Object.fromEntries(['tier_1', 'tier_2', 'tier_3'].map((t) => [t, P(`cards/art/${t}.res_1.jpg`)])),
    cardArtByTierResource: Object.fromEntries(
      ['tier_1', 'tier_2', 'tier_3'].flatMap((t) =>
        ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'].map((r) => [`${t}.${r}`, P(`cards/art/${t}.${r}.jpg`)]),
      ),
    ),
    patronPortrait: P('patrons/default.svg'),
    patronPortraits: Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`p-${String(i + 1).padStart(2, '0')}`, P(`patrons/p-${String(i + 1).padStart(2, '0')}.svg`)]),
    ),
    decor: {
      emptySlot: P('decor/empty-slot.svg'),
      star: P('decor/star.svg'),
      victory: P('decor/victory.svg'),
    },
  },
};

write(path.join(THEME_DIR, 'packs', 'gems_core.json'), JSON.stringify(pack, null, 2) + '\n');

// ---------------------------------------------------------------------------
// 9. ART_LOG 补记
// ---------------------------------------------------------------------------
const artLogPath = path.join(THEME_DIR, 'ART_LOG.md');
const artLogAddition = `\n\n## gems_core 内容包《璀璨宝石》（2026-12-20）\n\n- \`assets/gems_core/\` 全套矢量 SVG 由 \`tools/gen-classic-gems.mjs\` 程序化生成，风格对齐经典电网：墨线描边 + 羊皮纸 + 铜/黄铜/蜡封红 + 楷体标题。\n- 资源 = 5 种切面宝石（白水晶/蓝琉璃/翡翠/红玛瑙/黑曜石）+ 鎏金锭（万能）；卡面 = 托架/秤盘/多层架三档陈列插画（tier × resource 共 15 张）。\n- 行会大师头像 = 复古徽章风圆形人像（10 位 + 默认）；美术迭代时替换同路径文件即可，改完跑 \`npm run theme:check\`。\n`;
fs.appendFileSync(artLogPath, artLogAddition, 'utf8');

const size = (p) => {
  let n = 0;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const f = path.join(p, e.name);
    n += e.isDirectory() ? size(f) : fs.statSync(f).size;
  }
  return n;
};
console.log(`[gen-classic-gems] done: ${DIR} (${(size(DIR) / 1024).toFixed(1)} KB), pack ${(fs.statSync(path.join(THEME_DIR, 'packs', 'gems_core.json')).size / 1024).toFixed(1)} KB`);
