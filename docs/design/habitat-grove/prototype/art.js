/* habitat_core 原型美术（设计稿示意插画，不是产品资产）
   画风来源：docs/design/habitat-grove/style-board.png 与 game-screen-concept.png 概念图拆件
   徽章 / 动物卡 / 爪印 / 六边形地形 / 顶部头像布袋 均为概念图裁切的分件 PNG，放在 prototype/assets/ 下；
   功能图标为内联线条 SVG，保证小尺寸清晰。
   风格：奶油粉彩 + 水彩手绘 + 圆润描边 + 蜂窝花园（1:1 对齐概念图） */
const Art = (() => {
  const A = 'assets/';
  /* HTML <img> 用相对路径；内联 SVG <image> 需绝对 URL，否则浏览器不解码 */
  const ABS = new URL(A, document.baseURI).href;
  const INK = '#5B4636';

  /* 8 张水彩动物卡按 colorHint 池化，seed 用卡 ID 做确定性轮换 */
  const CARD_POOL = {
    terr_grey: ['cat', 'rabbit', 'duck'],
    terr_blue: ['duck', 'rabbit', 'cat', 'bunny'],
    terr_brown: ['squirrel', 'bear', 'hedgehog'],
    terr_green: ['hedgehog', 'bunny', 'squirrel'],
    terr_yellow: ['bear', 'squirrel', 'fox'],
    terr_red: ['fox', 'bear', 'cat'],
  };
  const ALL_CARDS = ['cat', 'rabbit', 'squirrel', 'fox', 'bear', 'hedgehog', 'duck', 'bunny'];
  function hash(s) {
    let h = 0;
    const str = String(s);
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  }
  function wrap(vb, inner, cls) {
    return `<svg class="${cls || ''}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  /* ---------- 地形片：概念图锯齿水彩徽章（已去底透明 PNG） ---------- */
  function terrIcon(id, cls) {
    return `<img class="terr-chip ${cls || ''}" src="${A}badges/${id}.png" alt="" draggable="false">`;
  }
  /* 棋盘内用（SVG <image>），返回 SVG 片段 */
  function badgeImage(id, x, y, w, cls) {
    return `<image class="${cls || ''}" pointer-events="none" href="${ABS}badges/${id}.png" x="${x}" y="${y}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  /* 花园格：概念图六边形水彩地形（282×324 透明底，贴进 SVG 与蜂窝严丝合缝） */
  function hexArt(terr, x, y, w, h, cls) {
    return `<image class="${cls || ''}" pointer-events="none" href="${ABS}hexes/${terr}.png" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  }
  function hexAbs(terr) {
    return `${ABS}hexes/${terr}.png`;
  }

  /* ---------- 动物卡插画 ---------- */
  function cardArt(hint, cls, seed) {
    const pool = CARD_POOL[hint] || ALL_CARDS;
    const num = parseInt(String(seed || '').replace(/\D/g, ''), 10) || 0;
    const name = pool[(num + hash(hint)) % pool.length];
    return `<img class="card-illu ${cls || ''}" src="${A}cards/${name}.png" alt="" draggable="false">`;
  }

  /* ---------- 动物方块：透明底水彩爪印 ---------- */
  function cubeIcon(cls) {
    return `<image class="${cls || ''}" pointer-events="none" href="${ABS}paws/paw_pink-cutout.png" x="0" y="0" width="20" height="20"/>`;
  }
  function pawIcon(name, cls) {
    return `<img class="paw-icon ${cls || ''}" src="${A}paws/${name}-cutout.png" alt="" draggable="false">`;
  }

  /* ---------- 功能图标（线条 / 实心 SVG） ---------- */
  function icon(name, cls) {
    const paths = {
      back: '<path d="M15 4 L7 12 L15 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      close: '<path d="M5 5 L15 15 M15 5 L5 15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
      minus: '<path d="M5 10 H15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
      plus: '<path d="M10 5 V15 M5 10 H15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
      check: '<path d="M4 10.5 L8.5 15 L16 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
      info: '<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9 V14 M10 6.2 V6.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      star: '<path d="M10 2.6 L12.4 7.4 L17.8 8.1 L13.8 11.9 L14.9 17.4 L10 14.7 L5.1 17.4 L6.2 11.9 L2.2 8.1 L7.6 7.4 Z" fill="currentColor"/>',
      crown: '<path d="M3 15.5 L2 6.5 L6.6 9.8 L10 4 L13.4 9.8 L18 6.5 L17 15.5 Z" fill="currentColor"/><rect x="3" y="16.4" width="14" height="2" rx="1" fill="currentColor"/>',
      heart: '<path d="M10 17 C4 13 2.4 10.2 2.4 7.6 A3.8 3.8 0 0 1 10 6 A3.8 3.8 0 0 1 17.6 7.6 C17.6 10.2 16 13 10 17 Z" fill="currentColor"/>',
      robot: '<rect x="5" y="7" width="10" height="8" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.2" cy="11" r="1.1" fill="currentColor"/><circle cx="11.8" cy="11" r="1.1" fill="currentColor"/><path d="M10 7 V4.6 M10 4.4 V4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      users: '<circle cx="7.5" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 15.5 C3.5 12.8 5.2 11.4 7.5 11.4 C9.8 11.4 11.5 12.8 11.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="13.5" cy="8.4" r="2.1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 11.6 C15.4 11.6 16.7 13 16.7 15.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      clock: '<circle cx="10" cy="10" r="7.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 5.8 V10 L12.8 11.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      cards: '<rect x="4" y="5.5" width="9" height="12" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 7 L17.6 7.6 L14.6 17.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      map: '<path d="M3.5 5.5 L8 4 L12 5.5 L16.5 4 V14.5 L12 16 L8 14.5 L3.5 16 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 4 V14.5 M12 5.5 V16" stroke="currentColor" stroke-width="1.4" opacity=".7"/>',
      bag: '<path d="M6.5 8 H13.5 L15 16.5 H5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.6 8 C7.6 5.8 8.6 4.4 10 4.4 C11.4 4.4 12.4 5.8 12.4 8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
      paw: '<circle cx="6.6" cy="7.6" r="1.9" fill="currentColor"/><circle cx="13.4" cy="7.6" r="1.9" fill="currentColor"/><circle cx="3.9" cy="11.4" r="1.7" fill="currentColor"/><circle cx="16.1" cy="11.4" r="1.7" fill="currentColor"/><path d="M10 10.4 C12.8 10.4 14.6 12.4 14.6 14.4 C14.6 16.2 13 17.2 10 17.2 C7 17.2 5.4 16.2 5.4 14.4 C5.4 12.4 7.2 10.4 10 10.4Z" fill="currentColor"/>',
      leaf: '<path d="M15.5 4.5 C9 5 4.5 9 4.5 14.5 C10 14.5 14.5 10.5 15.5 4.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 14.5 C7 11 10.5 8 14 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
      dice: '<rect x="3.2" y="3.2" width="13.6" height="13.6" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="7" cy="7" r="1.25" fill="currentColor"/><circle cx="13" cy="7" r="1.25" fill="currentColor"/><circle cx="10" cy="10" r="1.25" fill="currentColor"/><circle cx="7" cy="13" r="1.25" fill="currentColor"/><circle cx="13" cy="13" r="1.25" fill="currentColor"/>',
      search: '<circle cx="8.8" cy="8.8" r="5.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.8 12.8 L17 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
      scroll: '<path d="M5 4.5 H15 V15.5 H5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.6 8 H12.4 M7.6 11 H12.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    };
    return wrap('0 0 20 20', paths[name] || paths.info, cls);
  }

  /* ---------- 品牌 logo：树冠徽章 ---------- */
  function logo(cls) {
    return `<img class="brand-logo ${cls || ''}" src="${A}badges/terr_green.png" alt="" draggable="false">`;
  }

  return { terrIcon, badgeImage, hexArt, hexAbs, cardArt, cubeIcon, pawIcon, icon, logo };
})();
