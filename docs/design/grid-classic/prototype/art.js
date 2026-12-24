/* grid_core 原型内联 SVG 美术（设计稿示意插画，不是产品资产）
   风格：手绘水彩桌游 —— 深棕墨线描边 + 水粉平涂 + 羊皮纸/铜/黄铜/蜡封红 */
const Art = (() => {
  const INK = '#33261a';
  const COPPER = '#b06a33';
  const CREAM = '#fbf3df';

  function wrap(vb, inner, cls) {
    return `<svg class="${cls || ''}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  /* ---------- 燃料图标（48×48） ---------- */
  function fuelIcon(id, cls) {
    if (id === 'fuel_1') {
      // 煤炭：三块煤堆
      return wrap('0 0 48 48', `
        <ellipse cx="24" cy="40" rx="17" ry="4" fill="#dccbaa"/>
        <path d="M9 36 L15 20 L25 18 L30 30 L27 38 L12 39 Z" fill="#5b4636" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M24 36 L28 24 L38 22 L41 33 L36 39 L26 39 Z" fill="#6d5340" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M18 33 L21 25 L28 24" fill="none" stroke="#8a6c53" stroke-width="2" stroke-linecap="round"/>
        <circle cx="17" cy="30" r="1.8" fill="#a8866a"/><circle cx="33" cy="31" r="1.8" fill="#a8866a"/>`, cls);
    }
    if (id === 'fuel_2') {
      // 石油：油桶 + 油滴
      return wrap('0 0 48 48', `
        <ellipse cx="22" cy="41" rx="14" ry="3.5" fill="#dccbaa"/>
        <rect x="9" y="14" width="24" height="26" rx="4" fill="#3b4753" stroke="${INK}" stroke-width="2.4"/>
        <ellipse cx="21" cy="14" rx="12" ry="4" fill="#55636f" stroke="${INK}" stroke-width="2.4"/>
        <path d="M9 22 H33 M9 31 H33" stroke="${INK}" stroke-width="1.8" opacity=".6"/>
        <path d="M36 22 C36 22 42 29 42 32.5 A6 6 0 0 1 30 32.5 C30 29 36 22 36 22 Z" fill="#2a333c" stroke="${INK}" stroke-width="2"/>`, cls);
    }
    if (id === 'fuel_3') {
      // 垃圾：回收包 + 循环箭头
      return wrap('0 0 48 48', `
        <ellipse cx="24" cy="41" rx="16" ry="3.5" fill="#dccbaa"/>
        <path d="M10 22 L16 12 L32 12 L38 22 L36 39 L12 39 Z" fill="#e3b23c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M16 12 L20 18 M32 12 L28 18 M14 22 H34" stroke="${INK}" stroke-width="2" fill="none" opacity=".7"/>
        <path d="M19 30 L24 23 L29 30 Z" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M27.5 31.5 L24 36 L20.5 31.5" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`, cls);
    }
    // 铀：红色罐体 + 三叶符号
    return wrap('0 0 48 48', `
      <ellipse cx="24" cy="41" rx="13" ry="3.5" fill="#dccbaa"/>
      <rect x="12" y="13" width="24" height="27" rx="5" fill="#b0402f" stroke="${INK}" stroke-width="2.4"/>
      <rect x="17" y="8" width="14" height="7" rx="2.5" fill="#8f2f22" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="24" cy="27" r="3" fill="#f6d7a8" stroke="${INK}" stroke-width="1.6"/>
      <path d="M24 20 L28.5 24.5 L19.5 24.5 Z M24 34 L28.5 29.5 L19.5 29.5 Z M18 26 L23 23 L23 31 Z M30 26 L25 23 L25 31 Z" fill="#f6d7a8" opacity=".95"/>`, cls);
  }

  /* 燃料指示物（小圆片） */
  function fuelToken(id) {
    const f = GRID_DATA.fuels.find((x) => x.id === id);
    return `<span class="fuel-token" style="background:${f.soft};border-color:${f.color}"><span class="fuel-token-dot" style="background:${f.color}"></span></span>`;
  }

  /* ---------- 电厂类型插画（200×120） ---------- */
  function plantArt(kind) {
    const ground = `<rect x="0" y="98" width="200" height="22" fill="#e2d2ae"/><path d="M0 98 H200" stroke="${INK}" stroke-width="2" opacity=".35"/>`;
    if (kind === 'fuel_1') {
      return wrap('0 0 200 120', `${ground}
        <rect x="42" y="52" width="106" height="46" rx="3" fill="#c0683a" stroke="${INK}" stroke-width="3"/>
        <path d="M36 52 L95 30 L154 52 Z" fill="#8f4a26" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="58" y="22" width="16" height="34" rx="2" fill="#7c5a44" stroke="${INK}" stroke-width="3"/>
        <rect x="112" y="14" width="16" height="42" rx="2" fill="#7c5a44" stroke="${INK}" stroke-width="3"/>
        <path d="M66 20 C58 12 74 8 66 0 M120 12 C112 4 128 0 120 -8" fill="none" stroke="#a89880" stroke-width="5" stroke-linecap="round" opacity=".8"/>
        <rect x="58" y="66" width="16" height="16" rx="2" fill="#f6d9a0" stroke="${INK}" stroke-width="2"/>
        <rect x="84" y="66" width="16" height="16" rx="2" fill="#f6d9a0" stroke="${INK}" stroke-width="2"/>
        <rect x="110" y="66" width="24" height="32" rx="2" fill="#7a3d1f" stroke="${INK}" stroke-width="2.5"/>`, 'plant-art'); }
    if (kind === 'fuel_2') {
      return wrap('0 0 200 120', `${ground}
        <rect x="34" y="56" width="52" height="42" rx="10" fill="#4a5763" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="60" cy="56" rx="26" ry="8" fill="#65727e" stroke="${INK}" stroke-width="3"/>
        <rect x="106" y="46" width="44" height="52" rx="8" fill="#3d4854" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="128" cy="46" rx="22" ry="7" fill="#586572" stroke="${INK}" stroke-width="3"/>
        <path d="M86 70 H106 M86 84 H106" stroke="${INK}" stroke-width="4"/>
        <path d="M150 62 H174 V98" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M168 58 C168 58 176 50 176 44 C176 38 160 38 160 44 C160 50 168 58 168 58 Z" fill="#2a333c" stroke="${INK}" stroke-width="2.2"/>`, 'plant-art'); }
    if (kind === 'fuel_3') {
      return wrap('0 0 200 120', `${ground}
        <rect x="44" y="54" width="112" height="44" rx="3" fill="#c9a23a" stroke="${INK}" stroke-width="3"/>
        <rect x="36" y="44" width="128" height="14" rx="3" fill="#a9852a" stroke="${INK}" stroke-width="3"/>
        <rect x="118" y="18" width="16" height="30" rx="2" fill="#7c5a44" stroke="${INK}" stroke-width="3"/>
        <path d="M126 12 C116 2 132 -6 122 -14" fill="none" stroke="#a89880" stroke-width="5" stroke-linecap="round" opacity=".8"/>
        <path d="M70 96 C62 84 68 70 80 66 C78 76 86 80 84 96 Z" fill="#e8742a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M80 96 C76 88 80 80 88 78 C87 86 92 88 90 96 Z" fill="#f6c65a" stroke="${INK}" stroke-width="2"/>
        <rect x="102" y="68" width="18" height="16" rx="2" fill="#f6d9a0" stroke="${INK}" stroke-width="2"/>`, 'plant-art'); }
    if (kind === 'fuel_4') {
      return wrap('0 0 200 120', `${ground}
        <path d="M62 98 C56 74 66 54 72 40 H128 C134 54 144 74 138 98 Z" fill="#cfc7ba" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="40" rx="28" ry="8" fill="#e6dfd3" stroke="${INK}" stroke-width="3"/>
        <circle cx="100" cy="72" r="13" fill="#f6d7a8" stroke="${INK}" stroke-width="2.5"/>
        <path d="M100 60 L108 72 L92 72 Z M100 84 L108 72 L92 72 Z" fill="#b0402f" opacity=".9"/>
        <rect x="148" y="70" width="26" height="28" rx="3" fill="#b0402f" stroke="${INK}" stroke-width="2.5"/>
        <path d="M154 76 H168 M154 82 H168" stroke="#f6d7a8" stroke-width="3"/>`, 'plant-art'); }
    if (kind === 'hybrid') {
      return wrap('0 0 200 120', `${ground}
        <rect x="34" y="60" width="46" height="38" rx="9" fill="#4a5763" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="57" cy="60" rx="23" ry="7" fill="#65727e" stroke="${INK}" stroke-width="3"/>
        <rect x="92" y="50" width="66" height="48" rx="3" fill="#c0683a" stroke="${INK}" stroke-width="3"/>
        <path d="M86 50 L125 32 L164 50 Z" fill="#8f4a26" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="108" y="24" width="14" height="28" rx="2" fill="#7c5a44" stroke="${INK}" stroke-width="3"/>
        <rect x="134" y="30" width="14" height="22" rx="2" fill="#7c5a44" stroke="${INK}" stroke-width="3"/>
        <rect x="104" y="66" width="14" height="14" rx="2" fill="#f6d9a0" stroke="${INK}" stroke-width="2"/>
        <rect x="130" y="66" width="14" height="14" rx="2" fill="#f6d9a0" stroke="${INK}" stroke-width="2"/>
        <path d="M80 76 H92" stroke="${INK}" stroke-width="4"/>`, 'plant-art'); }
    // eco：风机 + 叶子
    return wrap('0 0 200 120', `${ground}
      <path d="M28 98 C50 78 92 80 112 98 Z" fill="#b9d3a0" stroke="${INK}" stroke-width="2.5"/>
      <rect x="96" y="44" width="9" height="54" rx="3" fill="#e8e0d0" stroke="${INK}" stroke-width="3"/>
      <g stroke="${INK}" stroke-width="3" fill="#fffaf0" stroke-linejoin="round">
        <path d="M100 44 L84 12 L96 10 Z"/>
        <path d="M100 44 L134 54 L130 66 Z"/>
        <path d="M100 44 L72 66 L62 56 Z"/>
      </g>
      <circle cx="100" cy="44" r="7" fill="${COPPER}" stroke="${INK}" stroke-width="3"/>
      <path d="M146 92 C140 74 150 62 168 60 C166 78 160 88 146 92 Z" fill="#7fb069" stroke="${INK}" stroke-width="2.5"/>
      <path d="M146 92 C150 82 156 74 164 66" fill="none" stroke="${INK}" stroke-width="2"/>`, 'plant-art');
  }

  /* ---------- 房屋（28×28）：圆角五边形小房子 + 高光/暗面 + 笑脸 ---------- */
  function house(color) {
    return `<svg class="house-svg" width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M3.8 12.3 C3.8 11.3 4.4 10.4 5.2 9.7 L11.9 4.4 C13.2 3.4 14.8 3.4 16.1 4.4 L22.8 9.7 C23.6 10.4 24.2 11.3 24.2 12.3 V21.8 C24.2 23.6 22.8 25 21 25 H7 C5.2 25 3.8 23.6 3.8 21.8 Z" fill="${color}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M22.6 12.8 V21.6 C22.6 23 21.5 24.1 20.1 24.1 H17.6 C20 19.8 21.5 16.2 22.6 12.8 Z" fill="#1c1208" opacity=".18"/>
      <path d="M6.4 11.6 C6.4 11 6.9 10.4 7.4 10 L12.9 5.7 C13.8 5 14.5 5 15.4 5.7" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
      <circle cx="10.4" cy="15.3" r="1.5" fill="${INK}"/><circle cx="17.6" cy="15.3" r="1.5" fill="${INK}"/>
      <circle cx="9.9" cy="14.8" r=".55" fill="#fff"/><circle cx="17.1" cy="14.8" r=".55" fill="#fff"/>
      <path d="M10.3 19.4 C12.2 21.6 15.8 21.6 17.7 19.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }

  /* ---------- 品牌：黄铜仪表盘（呼应参考图顶栏刻度盘） ---------- */
  function logo(size) {
    return wrap('0 0 64 64', `
      <circle cx="32" cy="32" r="29" fill="#c9983a" stroke="${INK}" stroke-width="3"/>
      <circle cx="32" cy="32" r="25.5" fill="none" stroke="#f6e3b4" stroke-width="1.6" opacity=".8"/>
      <circle cx="32" cy="32" r="22" fill="#fbf3df" stroke="${INK}" stroke-width="2.2"/>
      <path d="M25.29 47.07 A16.5 16.5 0 0 1 15.59 30.28" fill="none" stroke="#b0402f" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M15.99 28.01 A16.5 16.5 0 0 1 30.85 15.54" fill="none" stroke="#d9a520" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M33.15 15.54 A16.5 16.5 0 0 1 48.01 28.01" fill="none" stroke="#5c8a4a" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M48.41 30.28 A16.5 16.5 0 0 1 38.71 47.07" fill="none" stroke="#3d7a66" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M32 33 L46.5 17.5" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M32 33 L46.5 17.5" stroke="#c85a43" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="32" cy="33" r="5" fill="#c9983a" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="30.4" cy="31.4" r="1.3" fill="#f6e3b4"/>
      <circle cx="7.5" cy="32" r="1.8" fill="#7c441e"/><circle cx="56.5" cy="32" r="1.8" fill="#7c441e"/>`, 'logo-svg');
  }

  function coin(size) {
    return wrap('0 0 24 24', `
      <circle cx="12" cy="12" r="10" fill="#c9983a" stroke="${INK}" stroke-width="2"/>
      <circle cx="12" cy="12" r="7.2" fill="#e3b455" stroke="#8a5a1c" stroke-width="1.2"/>
      <path d="M13 6 L8.5 12.5 H11.5 L10.5 18 L15.5 11 H12.4 Z" fill="#fff3d6" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`, 'coin-svg');
  }

  function bolt(size) {
    return wrap('0 0 24 24', `<path d="M13.5 2 L5.5 13.5 H10.8 L9.6 22 L18.5 10.2 H13 Z" fill="#f2bc45" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, 'bolt-svg');
  }

  const ICONS = {
    back: '<path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    clock: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7 V12 L16 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    close: '<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    plus: '<path d="M12 5 V19 M5 12 H19" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    minus: '<path d="M5 12 H19" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    check: '<path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 11 V8 A4 4 0 0 1 16 8 V11" fill="none" stroke="currentColor" stroke-width="2.2"/>',
    info: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 11 V17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.4" fill="currentColor"/>',
    users: '<circle cx="9" cy="9" r="3.4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3 19 C3 15 5.6 13.4 9 13.4 C12.4 13.4 15 15 15 19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="17" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 14.2 C18.8 14.4 21 16 21 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    hammer: '<path d="M4 20 L11 13 M13 5 L19 11 L16 14 L10 8 Z M9 9 L12 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    map: '<path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z M9 4 V18 M15 6 V20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
    gavel: '<path d="M4 20 L11 13 M13 5 L19 11 L16 14 L10 8 Z M9 9 L12 6 M14 14 L20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    card: '<rect x="4" y="5" width="16" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 9 H16 M8 13 H13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  function icon(name, cls) {
    return `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  return { fuelIcon, fuelToken, plantArt, house, logo, coin, bolt, icon, INK, COPPER, CREAM };
})();
