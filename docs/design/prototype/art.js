/* ==========================================================================
 * ProtoArt · 原型用内联 SVG 插画工厂（纯设计稿，不依赖任何外部图片）
 * - 每张卡牌按「层级 + 常备资源 + 同组序号」生成不同的甜点插画与配色
 * - 食材图标 / 猫猫头像 / 大厅封面 / 结算头图 / 盲盒卡背 全部为矢量绘制
 * ========================================================================== */
(function () {
  'use strict';

  let uid = 0;
  const nid = (p) => p + (++uid);
  const CREAM = '#FFF9EE';
  const CREAM_S = '#F1D9B8';
  const cache = {};

  // ---------------------------------------------------------------------
  // 调色板：5 种资源 × 3 套变体（a 浅 / b 主 / c 深 / d 点缀）
  // ---------------------------------------------------------------------
  const PAL = [
    [ // 奶油
      { a: '#FFF3DC', b: '#F6C97F', c: '#DE9F58', d: '#FF8FA3' },
      { a: '#FFE3BD', b: '#F0A95A', c: '#C97A38', d: '#8FD3A8' },
      { a: '#FFF7D6', b: '#EBCF7C', c: '#C4A244', d: '#FF9FB8' },
    ],
    [ // 蓝莓
      { a: '#DCE0FF', b: '#8E98F2', c: '#5C64C9', d: '#FFE08A' },
      { a: '#EADBFF', b: '#AC8FEF', c: '#7052BF', d: '#FFC7DC' },
      { a: '#D2E8FF', b: '#78B4F2', c: '#4884C2', d: '#FFF0B3' },
    ],
    [ // 抹茶
      { a: '#E6F5DA', b: '#9CD58B', c: '#5F9E55', d: '#FF9FB0' },
      { a: '#F1F7CF', b: '#C4DB79', c: '#8A9F45', d: '#FFE08A' },
      { a: '#D6F3E4', b: '#7ED2A8', c: '#469470', d: '#FFB7C5' },
    ],
    [ // 草莓
      { a: '#FFE1E9', b: '#FF9DB2', c: '#E2677F', d: '#FFF0B3' },
      { a: '#FFE8D0', b: '#FFAE78', c: '#E07A45', d: '#FF8FA8' },
      { a: '#FBD6E2', b: '#EE6F93', c: '#C24265', d: '#FFE08A' },
    ],
    [ // 可可
      { a: '#EBD5C6', b: '#B27E5E', c: '#7B4B33', d: '#FFE08A' },
      { a: '#F6E2C8', b: '#CF9B6A', c: '#95603C', d: '#FF9FB0' },
      { a: '#D8C2B6', b: '#8E604A', c: '#5A3826', d: '#FFF0B3' },
    ],
  ];

  // 每张卡在其 (tier, bonus) 组内的序号 → 决定配色变体与装饰差异
  const GROUP = {};
  (function () {
    const seq = { 1: 0, 2: 0, 3: 0 };
    const cnt = {};
    ((window.PROTO_DATA && window.PROTO_DATA.cards) || []).forEach(([tier, bonus]) => {
      seq[tier] += 1;
      const id = 't' + tier + '-' + String(seq[tier]).padStart(2, '0');
      const k = tier + '-' + bonus;
      GROUP[id] = { g: cnt[k] || 0, s: seq[tier] };
      cnt[k] = (cnt[k] || 0) + 1;
    });
  })();

  // ---------------------------------------------------------------------
  // 通用小零件
  // ---------------------------------------------------------------------
  function lin(c1, c2, vert) {
    const id = nid('lg');
    const def = '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vert === false ? 1 : 0) + '" y2="' + (vert === false ? 0 : 1) + '"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>';
    return { id, def };
  }
  const plate = (rx) => {
    const r = rx || 32;
    return '<ellipse cx="60" cy="89" rx="' + r + '" ry="6" fill="#D9B49C" opacity=".38"/>' +
      '<ellipse cx="60" cy="87.4" rx="' + (r - 2.4) + '" ry="5" fill="#FFFDF9"/>' +
      '<ellipse cx="60" cy="87" rx="' + (r - 9) + '" ry="3.2" fill="#FFF1E2"/>';
  };
  const sparkle = (x, y, s, col) => '<path d="M' + x + ' ' + (y - s) + ' Q' + x + ' ' + y + ' ' + (x + s) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y + s) + ' Q' + x + ' ' + y + ' ' + (x - s) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y - s) + 'Z" fill="' + (col || '#FFD86B') + '"/>';
  const starShape = (x, y, s, fill, stroke) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 -9 L2.6 -2.8 L9.2 -2.4 L4.2 1.9 L5.7 8.4 L0 4.8 L-5.7 8.4 L-4.2 1.9 L-9.2 -2.4 L-2.6 -2.8 Z" fill="' + (fill || '#FFD25E') + '" stroke="' + (stroke || '#E9A93A') + '" stroke-width="1.2" stroke-linejoin="round"/><path d="M-3.4 -1.6 L0 -3.8" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/></g>';
  const sparkles = (d, color) => {
    const arr = [[22, 30], [99, 24], [101, 66], [18, 62], [88, 14], [34, 16]];
    const n = d.star ? 3 : 2;
    let s = '';
    for (let k = 0; k < n; k++) {
      const a = arr[(d.i + k * 2) % arr.length];
      s += sparkle(a[0], a[1], 2.6 + ((d.i + k) % 3) * 1.2, color || '#FFD86B');
    }
    return s;
  };
  const cherry = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#FF6F86"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="#DE4E68" stroke-width="1"/><ellipse cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.35) + '" rx="' + (r * 0.32) + '" ry="' + (r * 0.22) + '" fill="#fff" opacity=".65"/><path d="M' + x + ' ' + (y - r) + ' q1 -3 3.4 -3.4" stroke="#7CC46B" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  const mint = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0 C-2 -6 -8 -8 -11 -7 C-10 -3 -6 0 0 0Z" fill="#8FD48C" stroke="#63AD64" stroke-width="1" stroke-linejoin="round"/><path d="M0 0 C2 -6 8 -8 11 -7 C10 -3 6 0 0 0Z" fill="#A6E0A0" stroke="#63AD64" stroke-width="1" stroke-linejoin="round"/></g>';
  const dollop = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-13 8 C-17 1 -12 -6 -6 -5 C-6 -12 4 -14 6 -7 C12 -9 18 -2 13 8 C8 12 -8 12 -13 8Z" fill="' + CREAM + '" stroke="' + CREAM_S + '" stroke-width="1.2" stroke-linejoin="round"/><path d="M-6 -1 C-2 2 3 1 6 -2" stroke="' + CREAM_S + '" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>';

  // ---------------------------------------------------------------------
  // 15 种甜点（按 tier × bonus 映射；同组序号带来配色与装饰差异）
  // ---------------------------------------------------------------------
  function cupcake(p, d) {
    const w = lin(p.b, p.c, true), f = lin(p.a, p.b, true);
    const cl = nid('cl');
    const defs = w.def + f.def + '<clipPath id="' + cl + '"><path d="M41 64 L79 64 L73 86 Q60 90 47 86 Z"/></clipPath>';
    const cols = ['#FF8FA3', '#8FD3A8', '#FFE08A', '#8E9BFF'];
    let sp = '';
    for (let k = 0; k < 6; k++) {
      const x = 46 + ((k * 11 + d.i * 5) % 27), y = 43 + ((k * 7 + d.i * 3) % 19);
      sp += '<rect x="' + x + '" y="' + y + '" width="4.6" height="2" rx="1" fill="' + cols[(k + d.i) % 4] + '" transform="rotate(' + (-30 + k * 23) + ' ' + (x + 2) + ' ' + (y + 1) + ')"/>';
    }
    return {
      defs,
      body: plate(32) + sparkles(d) +
        '<path d="M41 64 L79 64 L73 86 Q60 90 47 86 Z" fill="url(#' + w.id + ')"/>' +
        '<g clip-path="url(#' + cl + ')" opacity=".35"><path d="M49 64 L46 88 M57 64 L56 90 M65 64 L66 90 M73 64 L76 88" stroke="#fff" stroke-width="2"/></g>' +
        '<path d="M41 64 C38 55 45 49 52 51 C50 41 58 34 64 38 C70 32 79 38 76 48 C83 49 84 58 79 64 C73 69 47 69 41 64Z" fill="url(#' + f.id + ')" stroke="' + p.b + '" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M48 58 C54 55 60 59 66 56 C71 54 75 57 77 56" stroke="' + p.b + '" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"/>' +
        '<path d="M52 47 C56 43 62 45 64 42" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".7"/>' +
        sp +
        (d.star ? starShape(60, 24, 0.62) : cherry(60, 34, 5.6))
    };
  }

  function cookie(p, d) {
    const g = nid('g');
    const defs = '<radialGradient id="' + g + '" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#F7CF92"/><stop offset="1" stop-color="#E2A860"/></radialGradient>';
    const pos = [[50, 56], [64, 52], [72, 64], [58, 68], [46, 70], [68, 76], [54, 80], [78, 56]];
    let chips = '';
    for (let k = 0; k < 6; k++) {
      const q = pos[(k + d.i) % pos.length];
      chips += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + (2.5 + (k % 2) * 0.7) + '" fill="#8B5A3C"/><circle cx="' + (q[0] - 0.8) + '" cy="' + (q[1] - 0.8) + '" r=".7" fill="#C79A7A" opacity=".8"/>';
    }
    return {
      defs,
      body: plate(32) + sparkles(d) +
        '<circle cx="60" cy="66" r="25" fill="url(#' + g + ')" stroke="#D1954E" stroke-width="1.4"/>' +
        '<path d="M39 58 C41 48 49 42 58 41" stroke="#FBE2BC" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>' +
        chips +
        dollop(60, 36, 0.85) +
        (d.star ? starShape(60, 18, 0.55) : cherry(60, 30, 4.6))
    };
  }

  function macaron(p, d) {
    const t = lin(p.a, p.b, true), b = lin(p.b, p.c, true);
    return {
      defs: t.def + b.def,
      body: plate(32) + sparkles(d) +
        '<path d="M40 66 C40 78 50 84 60 84 C70 84 80 78 80 66 C80 64 78 63 75 63 L45 63 C42 63 40 64 40 66Z" fill="url(#' + b.id + ')"/>' +
        '<rect x="41" y="57.5" width="38" height="7.5" rx="3.7" fill="#FFF7EA" stroke="' + p.b + '" stroke-width="1"/>' +
        '<g fill="' + p.b + '"><ellipse cx="46" cy="59" rx="5" ry="3"/><ellipse cx="55.5" cy="59.6" rx="5" ry="3"/><ellipse cx="65" cy="59.2" rx="5" ry="3"/><ellipse cx="74" cy="58.6" rx="4.6" ry="2.8"/></g>' +
        '<path d="M40 52 C40 38 50 30 60 30 C70 30 80 38 80 52 C80 55 78 56 75 56 L45 56 C42 56 40 55 40 52Z" fill="url(#' + t.id + ')" stroke="' + p.b + '" stroke-width="1.1"/>' +
        '<ellipse cx="52" cy="40" rx="8" ry="3.6" fill="#fff" opacity=".5" transform="rotate(-14 52 40)"/>' +
        '<circle cx="75" cy="25" r="6" fill="#6C76E6"/><circle cx="75" cy="25" r="6" fill="none" stroke="#4F58BE" stroke-width="1"/><ellipse cx="73" cy="23" rx="1.8" ry="1.2" fill="#fff" opacity=".55"/><path d="M75 19l1.6 1.6-1.6.8-1.6-.8z" fill="#4048A6"/>' +
        (d.star ? starShape(40, 27, 0.52) : mint(38, 33, 0.9))
    };
  }

  function donut(p, d) {
    const dg = nid('dg'), ic = lin(p.a, p.b, true), mk = nid('mk');
    const defs = '<radialGradient id="' + dg + '" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#F2C68C"/><stop offset="1" stop-color="#DCA265"/></radialGradient>' + ic.def +
      '<mask id="' + mk + '"><rect x="0" y="0" width="120" height="100" fill="#000"/><circle cx="60" cy="61" r="26" fill="#fff"/><circle cx="60" cy="61" r="9" fill="#000"/></mask>';
    const cols = ['#FF8FA3', '#FFE08A', '#8FD3A8', '#8E9BFF'];
    let sp = '';
    for (let k = 0; k < 10; k++) {
      const ang = (k * 36 + d.i * 14) * Math.PI / 180, rr = 15 + (k % 3) * 3.2;
      const x = (60 + Math.cos(ang) * rr).toFixed(1), y = (60 + Math.sin(ang) * rr).toFixed(1);
      sp += '<rect x="' + (x - 3) + '" y="' + (y - 1.2) + '" width="6" height="2.4" rx="1.2" fill="' + cols[(k + d.i) % 4] + '" transform="rotate(' + ((k * 47 + d.i * 20) % 180) + ' ' + x + ' ' + y + ')"/>';
    }
    return {
      defs,
      body: plate(34) + sparkles(d) +
        '<g mask="url(#' + mk + ')"><circle cx="60" cy="61" r="26" fill="url(#' + dg + ')"/>' +
        '<path d="M36 60 C36 44 46 34 60 34 C74 34 84 44 84 60 C82 66 79 62 76 65 C73 70 69 66 66 68 C63 72 57 72 54 68 C51 66 47 70 44 65 C41 62 38 66 36 60Z" fill="url(#' + ic.id + ')"/>' + sp + '</g>' +
        '<circle cx="60" cy="61" r="9" fill="none" stroke="' + p.c + '" stroke-width="1.6" opacity=".3"/>' +
        '<path d="M42 48 C46 41 53 37 60 37" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".55"/>' +
        (d.star ? starShape(90, 32, 0.5) : '')
    };
  }

  function brownie(p, d) {
    const g = lin(p.b, p.c, true);
    return {
      defs: g.def,
      body: plate(32) + sparkles(d) +
        '<rect x="35" y="52" width="50" height="32" rx="7" fill="url(#' + g.id + ')" stroke="' + p.c + '" stroke-width="1.4"/>' +
        '<path d="M35 60 C40 56 44 64 50 59 C56 54 60 63 66 58 C72 54 76 62 82 58" stroke="' + p.a + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>' +
        '<rect x="38" y="73" width="44" height="6" rx="3" fill="' + p.a + '" opacity=".28"/>' +
        '<g transform="rotate(-10 52 46)"><rect x="45" y="39" width="14" height="14" rx="3" fill="#8B5A3C" stroke="#5E3A28" stroke-width="1.2"/><path d="M48 43 h8 M48 47 h8" stroke="#B0805E" stroke-width="1.6" stroke-linecap="round"/></g>' +
        mint(75, 50, 0.9) +
        '<circle cx="70" cy="79" r="1.2" fill="#FFF6E6" opacity=".8"/><circle cx="42" cy="67" r="1.1" fill="#FFF6E6" opacity=".7"/>' +
        (d.star ? starShape(84, 33, 0.5) : '')
    };
  }

  function roll(p, d) {
    const s = lin(p.a, p.b, true), f = lin('#FFF9EE', '#F4E3CB', true);
    return {
      defs: s.def + f.def,
      body: plate(36) + sparkles(d) +
        '<rect x="30" y="42" width="54" height="42" rx="21" fill="url(#' + s.id + ')" stroke="' + p.c + '" stroke-width="1.4"/>' +
        '<circle cx="74" cy="63" r="21" fill="url(#' + f.id + ')" stroke="' + p.c + '" stroke-width="1.4"/>' +
        '<path d="M74 63 C74 59 80 59 80 64 C80 71 70 73 68 65 C66 55 80 51 86 62 C90 72 81 80 71 79" stroke="' + p.b + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="74" cy="63" r="2.4" fill="' + p.b + '"/>' +
        dollop(44, 38, 0.8) +
        (d.star ? starShape(44, 20, 0.55) : cherry(44, 31, 4.6))
    };
  }

  function mousse(p, d) {
    const cl = nid('cl');
    const a = lin(p.c, p.b, true), b = lin(p.b, p.a, true), c = lin(p.a, '#FFF9EE', true);
    return {
      defs: '<clipPath id="' + cl + '"><path d="M42 40 L78 40 L72 84 C66 88 54 88 48 84Z"/></clipPath>' + a.def + b.def + c.def,
      body: plate(30) + sparkles(d) +
        '<path d="M42 40 L78 40 L72 84 C66 88 54 88 48 84Z" fill="#fff" opacity=".55"/>' +
        '<g clip-path="url(#' + cl + ')"><rect x="40" y="72" width="40" height="16" fill="url(#' + a.id + ')"/><rect x="40" y="60" width="40" height="14" fill="url(#' + b.id + ')"/><rect x="40" y="50" width="40" height="12" fill="url(#' + c.id + ')"/><rect x="40" y="38" width="40" height="14" fill="' + CREAM + '"/></g>' +
        '<path d="M42 40 L78 40 L72 84 C66 88 54 88 48 84Z" fill="none" stroke="#C9D2F0" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M50 46 L54 82" stroke="#fff" stroke-width="2.4" opacity=".5" stroke-linecap="round"/>' +
        dollop(60, 34, 0.82) +
        '<circle cx="51" cy="22" r="5" fill="#5F69DA"/><ellipse cx="49.4" cy="20.4" rx="1.6" ry="1" fill="#fff" opacity=".55"/><circle cx="69" cy="24" r="4.4" fill="#6C76E6"/><ellipse cx="67.6" cy="22.6" rx="1.4" ry=".9" fill="#fff" opacity=".55"/>' +
        (d.star ? starShape(84, 30, 0.5) : mint(78, 32, 0.85))
    };
  }

  function slice(p, d) {
    const cl = nid('cl'), sp = lin(p.b, p.c, true);
    return {
      defs: '<clipPath id="' + cl + '"><path d="M32 84 L88 84 L72 42 L48 42 Z"/></clipPath>' + sp.def,
      body: plate(36) + sparkles(d) +
        '<g clip-path="url(#' + cl + ')"><rect x="28" y="40" width="64" height="46" fill="' + CREAM + '"/>' +
        '<rect x="28" y="40" width="64" height="9" fill="url(#' + sp.id + ')"/><rect x="28" y="57" width="64" height="9" fill="url(#' + sp.id + ')"/><rect x="28" y="74" width="64" height="10" fill="url(#' + sp.id + ')"/>' +
        '<rect x="28" y="49" width="64" height="2.2" fill="' + p.c + '" opacity=".22"/><rect x="28" y="66" width="64" height="2.2" fill="' + p.c + '" opacity=".22"/></g>' +
        '<path d="M32 84 L88 84 L72 42 L48 42 Z" fill="none" stroke="' + p.c + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        dollop(60, 36, 0.8) +
        (d.star ? starShape(60, 19, 0.55) : cherry(60, 29, 4.8)) +
        mint(75, 40, 0.85)
    };
  }

  function fruitTart(p, d) {
    const cr = lin('#F3C98C', '#DDA45F', true), cu = lin(p.a, '#FFF1D0', true);
    const berry = (x, y, r) => '<path d="M' + x + ' ' + (y + r * 1.15) + ' C' + (x - r * 1.1) + ' ' + (y + r * 0.3) + ' ' + (x - r * 1.05) + ' ' + (y - r * 0.75) + ' ' + x + ' ' + (y - r * 0.85) + ' C' + (x + r * 1.05) + ' ' + (y - r * 0.75) + ' ' + (x + r * 1.1) + ' ' + (y + r * 0.3) + ' ' + x + ' ' + (y + r * 1.15) + 'Z" fill="#FF6F86" stroke="#DE4E68" stroke-width="1"/><ellipse cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.2) + '" rx="' + (r * 0.28) + '" ry="' + (r * 0.18) + '" fill="#fff" opacity=".55"/><path d="M' + (x - r * 0.5) + ' ' + (y - r * 0.85) + ' L' + x + ' ' + (y - r * 1.15) + ' L' + (x + r * 0.5) + ' ' + (y - r * 0.85) + 'Z" fill="#7CC46B"/>';
    return {
      defs: cr.def + cu.def,
      body: plate(36) + sparkles(d) +
        '<path d="M34 62 L86 62 L80 84 C74 88 46 88 40 84 Z" fill="url(#' + cr.id + ')" stroke="#C98F52" stroke-width="1.3" stroke-linejoin="round"/>' +
        '<path d="M43 64 L46 85 M52 64 L53 87 M60 64 L60 88 M68 64 L67 87 M77 64 L74 85" stroke="#B57B40" stroke-width="1.4" opacity=".35"/>' +
        '<ellipse cx="60" cy="62" rx="26" ry="8" fill="url(#' + cu.id + ')" stroke="' + p.b + '" stroke-width="1.2"/>' +
        '<ellipse cx="60" cy="62" rx="20" ry="5.6" fill="#FFE9A8" opacity=".55"/>' +
        berry(46, 56, 6.2) + berry(60, 53, 6.8) + berry(74, 56, 6.2) +
        '<circle cx="53" cy="62" r="3.2" fill="#5F69DA"/><circle cx="67" cy="62" r="3.2" fill="#5F69DA"/>' +
        mint(60, 46, 0.8) +
        (d.star ? starShape(92, 34, 0.5) : '')
    };
  }

  function puff(p, d) {
    const b = lin(p.b, p.c, true), t = lin(p.c, p.b, true);
    return {
      defs: b.def + t.def,
      body: plate(32) + sparkles(d) +
        '<ellipse cx="60" cy="72" rx="24" ry="12" fill="url(#' + b.id + ')" stroke="' + p.c + '" stroke-width="1.2"/>' +
        '<ellipse cx="60" cy="67" rx="22" ry="7" fill="#FFF6E6" stroke="' + p.a + '" stroke-width="1"/>' +
        '<path d="M36 64 C31 52 40 42 50 44 C52 34 68 32 72 42 C82 40 90 50 85 62 C83 69 77 69 72 67 C64 73 56 73 48 67 C44 70 38 69 36 64Z" fill="url(#' + t.id + ')" stroke="' + p.c + '" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M42 56 C48 52 52 60 58 56 C64 52 68 60 74 56 C78 54 80 56 82 55" stroke="' + p.a + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="49" cy="46" rx="6" ry="3" fill="#fff" opacity=".32" transform="rotate(-20 49 46)"/>' +
        (d.star ? starShape(60, 26, 0.55) : cherry(60, 33, 4.8))
    };
  }

  function layerCake(p, d) {
    const a = lin(p.a, p.b, true), b = lin(p.b, p.c, true);
    const scallops = (x0, n, y, r) => {
      let s = '';
      for (let k = 0; k < n; k++) s += '<circle cx="' + (x0 + k * (2 * r) + r) + '" cy="' + y + '" r="' + r + '" fill="' + CREAM + '"/>';
      return s
    };
    return {
      defs: a.def + b.def,
      body: plate(40) + sparkles(d) +
        '<rect x="27" y="58" width="66" height="26" rx="8" fill="url(#' + b.id + ')" stroke="' + p.c + '" stroke-width="1.3"/>' +
        '<rect x="27" y="68" width="66" height="5" rx="2.5" fill="' + CREAM + '"/>' +
        scallops(30.4, 6, 58.6, 5.2) +
        '<rect x="41" y="34" width="38" height="26" rx="7" fill="url(#' + a.id + ')" stroke="' + p.b + '" stroke-width="1.3"/>' +
        '<rect x="41" y="46" width="38" height="5" rx="2.5" fill="' + CREAM + '"/>' +
        scallops(43, 4, 34.6, 4.6) +
        '<circle cx="48" cy="30" r="4.6" fill="#FF6F86"/><ellipse cx="46.8" cy="28.6" rx="1.4" ry="1" fill="#fff" opacity=".6"/>' +
        '<circle cx="72" cy="30" r="4.6" fill="#FF6F86"/><ellipse cx="70.8" cy="28.6" rx="1.4" ry="1" fill="#fff" opacity=".6"/>' +
        (d.star ? starShape(60, 19, 0.62) : '<circle cx="60" cy="29" r="4.8" fill="#FF6F86"/><ellipse cx="58.8" cy="27.6" rx="1.4" ry="1" fill="#fff" opacity=".6"/>') +
        '<rect x="36" y="76" width="5" height="2.2" rx="1.1" fill="' + p.d + '" transform="rotate(-24 38 77)"/><rect x="78" y="76" width="5" height="2.2" rx="1.1" fill="#FFE08A" transform="rotate(20 80 77)"/>'
    };
  }

  function parfait(p, d) {
    const cl = nid('cl');
    return {
      defs: '<clipPath id="' + cl + '"><path d="M44 20 L76 20 L70 84 C64 88 56 88 50 84Z"/></clipPath>',
      body: plate(28) + sparkles(d) +
        '<path d="M44 20 L76 20 L70 84 C64 88 56 88 50 84Z" fill="#fff" opacity=".5"/>' +
        '<g clip-path="url(#' + cl + ')">' +
          '<rect x="40" y="74" width="40" height="16" fill="' + p.c + '"/>' +
          '<rect x="40" y="63" width="40" height="13" fill="' + p.b + '"/>' +
          '<rect x="40" y="54" width="40" height="10" fill="' + CREAM + '"/>' +
          '<rect x="40" y="44" width="40" height="11" fill="' + p.a + '"/>' +
          '<rect x="40" y="30" width="40" height="15" fill="' + p.c + '"/>' +
        '</g>' +
        '<path d="M44 20 L76 20 L70 84 C64 88 56 88 50 84Z" fill="none" stroke="#C9D2F0" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M50 26 L53 80" stroke="#fff" stroke-width="2.4" opacity=".55" stroke-linecap="round"/>' +
        dollop(60, 18, 0.78) +
        '<circle cx="52" cy="10" r="4.6" fill="#5F69DA"/><ellipse cx="50.6" cy="8.8" rx="1.4" ry=".9" fill="#fff" opacity=".55"/>' +
        '<g transform="rotate(18 74 22)"><rect x="72" y="4" width="4.4" height="22" rx="2" fill="#F2C078" stroke="#D9A05B" stroke-width="1"/><path d="M72.6 8 h3.2 M72.6 12 h3.2" stroke="#D9A05B" stroke-width=".9"/></g>' +
        (d.star ? starShape(88, 28, 0.5) : '')
    };
  }

  function dome(p, d) {
    const g = nid('g');
    return {
      defs: '<radialGradient id="' + g + '" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="' + p.a + '"/><stop offset=".55" stop-color="' + p.b + '"/><stop offset="1" stop-color="' + p.c + '"/></radialGradient>',
      body: plate(38) + sparkles(d) +
        '<path d="M31 80 A29 29 0 0 1 89 80 Z" fill="url(#' + g + ')" stroke="' + p.c + '" stroke-width="1.4"/>' +
        '<path d="M36 72 C42 78 46 68 52 74 C58 80 62 68 68 74 C74 80 78 70 84 74" stroke="' + p.a + '" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".85"/>' +
        '<path d="M44 58 C48 52 54 48 60 48" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".45"/>' +
        '<rect x="28" y="78" width="64" height="9" rx="4.5" fill="#EDBE82" stroke="#C98F52" stroke-width="1.2"/>' +
        '<path d="M38 79 v7 M48 79 v7 M58 79 v7 M68 79 v7 M78 79 v7" stroke="#B57B40" stroke-width="1.4" opacity=".35"/>' +
        (d.star ? starShape(60, 32, 0.6) : cherry(60, 42, 5.4)) +
        mint(74, 46, 0.85)
    };
  }

  function tallCake(p, d) {
    const sp = lin('#FFE7C7', '#F5C288', true);
    return {
      defs: sp.def,
      body: plate(38) + sparkles(d) +
        '<rect x="35" y="44" width="50" height="40" rx="9" fill="url(#' + sp.id + ')" stroke="#E0A868" stroke-width="1.3"/>' +
        '<rect x="35" y="60" width="50" height="11" fill="' + CREAM + '"/>' +
        '<g fill="#FF8FA3"><circle cx="45" cy="65.5" r="3.2"/><circle cx="55" cy="65.5" r="3.2"/><circle cx="65" cy="65.5" r="3.2"/><circle cx="75" cy="65.5" r="3.2"/></g>' +
        '<g fill="#FFB9C6"><circle cx="44" cy="64.3" r="1" opacity=".8"/><circle cx="54" cy="64.3" r="1" opacity=".8"/><circle cx="64" cy="64.3" r="1" opacity=".8"/><circle cx="74" cy="64.3" r="1" opacity=".8"/></g>' +
        dollop(46, 43, 0.78) + dollop(60, 40, 0.88) + dollop(74, 43, 0.78) +
        '<path d="M60 32 C56 30 53.6 26 53.6 21.6 C53.6 17.6 56.8 15.6 60 16.6 C63.2 15.6 66.4 17.6 66.4 21.6 C66.4 26 64 30 60 32Z" fill="#FF6F86" stroke="#DE4E68" stroke-width="1"/>' +
        '<path d="M56 16.6 L60 13.6 L64 16.6 L62 17.6 L60 16 L58 17.6Z" fill="#7CC46B"/>' +
        '<ellipse cx="57.8" cy="20.4" rx="1.2" ry=".8" fill="#fff" opacity=".55"/>' +
        (d.star ? starShape(82, 28, 0.55) : '') +
        mint(86, 44, 0.8)
    };
  }

  function pancakeTower(p, d) {
    const ys = [78, 69, 60, 51];
    let stack = '';
    ys.forEach((y) => {
      stack += '<ellipse cx="60" cy="' + (y + 4) + '" rx="27" ry="8.6" fill="#E0A860"/><ellipse cx="60" cy="' + y + '" rx="27" ry="8.6" fill="#F8D192" stroke="#E8B26A" stroke-width="1"/>';
    });
    return {
      defs: '',
      body: plate(38) + sparkles(d) + stack +
        '<path d="M37 46 C40 40 50 40 54 43 C58 38 68 38 70 43 C76 40 84 44 82 50 C81 56 78 60 75 54 C73 58 70 62 67 54 C64 59 60 59 57 53 C54 58 51 58 48 53 C45 58 42 54 40 51 C37 50 36 48 37 46Z" fill="' + p.b + '" stroke="' + p.c + '" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M44 46 C50 43 56 46 62 44" stroke="' + p.a + '" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>' +
        '<g transform="rotate(-8 60 36)"><rect x="52" y="31" width="16" height="10" rx="2.6" fill="#FFF1BC" stroke="#E8C86A" stroke-width="1.1"/><path d="M55 34 h10" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>' +
        '<circle cx="83" cy="45" r="5" fill="#FF6F86"/><ellipse cx="81.6" cy="43.6" rx="1.4" ry="1" fill="#fff" opacity=".55"/>' +
        mint(85, 41, 0.8) +
        (d.star ? starShape(33, 31, 0.6) : '')
    };
  }

  const KIND = {
    1: [cookie, macaron, donut, cupcake, brownie],
    2: [roll, mousse, slice, fruitTart, puff],
    3: [layerCake, parfait, dome, tallCake, pancakeTower],
  };

  // ---------------------------------------------------------------------
  // 卡面插画（缓存）
  // ---------------------------------------------------------------------
  function cardArt(card) {
    const key = card.id;
    if (cache[key]) return cache[key];
    const info = GROUP[card.id] || { g: 0, s: 0 };
    const p = PAL[card.bonus][info.g % 3];
    const d = { i: info.g, star: card.points > 0 };
    const parts = KIND[card.tier][card.bonus](p, d);
    const html = '<svg class="art-svg" viewBox="8 5 104 94" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' + (parts.defs || '') + '</defs>' + parts.body + '</svg>';
    cache[key] = html;
    return html;
  }

  // 盲盒 / 牌堆卡背
  function cardBack(tier) {
    const key = 'back' + tier;
    if (cache[key]) return cache[key];
    const c = {
      1: ['#EAF7E1', '#C4E8B6', '#9BD18C', '#5E9E55', '#FFF9EE'],
      2: ['#FFE9EF', '#FBC0D1', '#F29AB4', '#C9647F', '#FFF9EE'],
      3: ['#FFF3D6', '#F9D98C', '#EEC163', '#B07C22', '#FFF9EE'],
    }[tier];
    const g = nid('bk');
    const emblem = tier === 1
      ? '<circle cx="30" cy="40" r="12" fill="#E8B26A" stroke="#C98F52" stroke-width="1.6"/><circle cx="25" cy="37" r="2.2" fill="#8B5A3C"/><circle cx="34" cy="36" r="2.2" fill="#8B5A3C"/><circle cx="31" cy="45" r="2.2" fill="#8B5A3C"/><circle cx="24" cy="45" r="1.8" fill="#8B5A3C"/>'
      : tier === 2
        ? '<path d="M18 52 L42 52 L37 26 L23 26 Z" fill="' + CREAM + '" stroke="' + c[3] + '" stroke-width="1.6" stroke-linejoin="round"/><rect x="19" y="33" width="22" height="5" fill="' + c[2] + '"/><rect x="18" y="44" width="24" height="5" fill="' + c[2] + '"/><circle cx="30" cy="21" r="4.4" fill="#FF6F86" stroke="#DE4E68" stroke-width="1"/>'
        : '<rect x="17" y="42" width="26" height="14" rx="4" fill="' + c[2] + '" stroke="' + c[3] + '" stroke-width="1.4"/><rect x="23" y="28" width="14" height="15" rx="3.5" fill="' + c[1] + '" stroke="' + c[3] + '" stroke-width="1.4"/><circle cx="26" cy="24" r="2.6" fill="#FF6F86"/><circle cx="34" cy="24" r="2.6" fill="#FF6F86"/>' + starShape(30, 15, 0.42);
    const html = '<svg class="art-svg back-svg" viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs>' +
      '<rect x="1.5" y="1.5" width="57" height="81" rx="10" fill="url(#' + g + ')" stroke="' + c[2] + '" stroke-width="3"/>' +
      '<rect x="6.5" y="6.5" width="47" height="71" rx="7" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3.5 3.5" opacity=".85"/>' +
      '<circle cx="30" cy="40" r="21" fill="#FFFDF9" opacity=".72"/>' + emblem +
      '<circle cx="11" cy="12" r="2" fill="#fff" opacity=".7"/><circle cx="49" cy="12" r="1.4" fill="#fff" opacity=".6"/><circle cx="49" cy="72" r="2" fill="#fff" opacity=".6"/><circle cx="11" cy="72" r="1.4" fill="#fff" opacity=".6"/>' +
      '</svg>';
    cache[key] = html;
    return html;
  }

  // ---------------------------------------------------------------------
  // 食材图标（24×24）
  // ---------------------------------------------------------------------
  const RES_SVG = [
    // 奶油：裱花奶油
    '<path d="M12 2.8c1.5 0 2.5 1 2.6 2.2 1.8.4 3 1.6 3 3 0 .5-.2 1-.5 1.4 1.4.6 2.2 1.6 2.2 2.7 0 1.9-2.3 3.4-5.2 3.4H9.9c-2.9 0-5.2-1.5-5.2-3.4 0-1.1.8-2.1 2.2-2.7-.3-.4-.5-.9-.5-1.4 0-1.4 1.2-2.6 3-3C9.5 3.8 10.5 2.8 12 2.8z" fill="#FFF7E8" stroke="#E3B87C" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M7.2 11.4c1.5.9 3.1 1.3 4.8 1.3s3.3-.4 4.8-1.3M8 15c1.3.7 2.6 1 4 1s2.7-.3 4-1" fill="none" stroke="#EFD2A0" stroke-width="1.1" stroke-linecap="round"/>' +
      '<path d="M9.4 7c.7-.5 1.5-.7 2.6-.7" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M12 20.4c1.8 0 3.4-.6 4.6-1.6" fill="none" stroke="#EED4AC" stroke-width="1.2" stroke-linecap="round"/>',
    // 蓝莓：两颗蓝莓 + 叶子
    '<circle cx="9" cy="14.4" r="5.4" fill="#7B85F0" stroke="#565FC4" stroke-width="1.1"/>' +
      '<path d="M9 8.8l1.4 1.6-1.4.7-1.4-.7z" fill="#4E57B8"/>' +
      '<ellipse cx="7.2" cy="12.4" rx="1.6" ry="1" fill="#fff" opacity=".55" transform="rotate(-25 7.2 12.4)"/>' +
      '<circle cx="16.4" cy="16" r="4" fill="#5F69DA" stroke="#4952B4" stroke-width="1"/>' +
      '<path d="M16.4 12l1.1 1.2-1.1.5-1.1-.5z" fill="#3F47A6"/>' +
      '<ellipse cx="15.1" cy="14.5" rx="1.1" ry=".75" fill="#fff" opacity=".5" transform="rotate(-25 15.1 14.5)"/>' +
      '<path d="M12.6 6.4c1.7-.7 3.6-.4 4.8.9-.9.5-1.9 1.4-2.3 2.4-1.4-.3-2.3-1.6-2.5-3.3z" fill="#8FD48C" stroke="#63AD64" stroke-width=".9" stroke-linejoin="round"/>',
    // 抹茶：茶碗 + 茶筅
    '<path d="M4 10.4h16c0 4.8-2.7 8.4-8 8.4s-8-3.6-8-8.4z" fill="#FFFDF8" stroke="#C9B79C" stroke-width="1.2"/>' +
      '<ellipse cx="12" cy="10.4" rx="8" ry="2.7" fill="#93D280" stroke="#5E9E55" stroke-width="1.1"/>' +
      '<ellipse cx="9.8" cy="10.1" rx="3.2" ry="1" fill="#BFE8AC" opacity=".85"/>' +
      '<path d="M12.4 10.2c1.4-2.4 3.8-3.6 6.6-3.4-.7 2.1-2.2 3.7-4.4 4.6" fill="#7CC46B" stroke="#5E9E55" stroke-width="1" stroke-linejoin="round"/>' +
      '<path d="M8.6 14.4c2 1 4.8 1 6.8 0" fill="none" stroke="#E6D9C4" stroke-width="1.2" stroke-linecap="round"/>',
    // 草莓
    '<path d="M12 20.8c-3.8-1.7-6.4-4.6-6.4-8.3 0-2.1 1.5-3.7 3.7-4 1 .6 1.8 1 2.7 1s1.7-.4 2.7-1c2.2.3 3.7 1.9 3.7 4 0 3.7-2.6 6.6-6.4 8.3z" fill="#FF6F86" stroke="#D94A66" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M12 8.6c-1.7 0-3-.6-4-1.8 1.6-.2 2.8-.8 3.5-1.6l.5-1.6.5 1.6c.7.8 1.9 1.4 3.5 1.6-1 1.2-2.3 1.8-4 1.8z" fill="#7CC46B" stroke="#5A9E52" stroke-width="1" stroke-linejoin="round"/>' +
      '<ellipse cx="9.5" cy="12.8" rx=".7" ry="1" fill="#FFE08A"/><ellipse cx="14.5" cy="12.8" rx="1" ry="1" fill="#FFE08A" transform="rotate(20 14.5 12.8)"/>' +
      '<ellipse cx="12" cy="15.6" rx=".7" ry="1" fill="#FFE08A"/><ellipse cx="9" cy="16.4" rx=".7" ry="1" fill="#FFE08A"/><ellipse cx="15" cy="16.4" rx=".7" ry="1" fill="#FFE08A"/>' +
      '<ellipse cx="9.4" cy="11.4" rx="1.4" ry="1" fill="#fff" opacity=".4"/>',
    // 可可：巧克力块
    '<g transform="rotate(-10 12 12)">' +
      '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="2.8" fill="#8B5A3C" stroke="#63402A" stroke-width="1.2"/>' +
      '<rect x="6.3" y="6.3" width="5" height="5" rx="1.2" fill="#A56E4B"/><rect x="12.7" y="6.3" width="5" height="5" rx="1.2" fill="#A56E4B"/>' +
      '<rect x="6.3" y="12.7" width="5" height="5" rx="1.2" fill="#A56E4B"/><rect x="12.7" y="12.7" width="5" height="5" rx="1.2" fill="#A56E4B"/>' +
      '<path d="M7.2 8h2.8M13.6 8h2.6" stroke="#CD9B78" stroke-width="1" stroke-linecap="round"/>' +
      '</g>',
    // 金蜂蜜：蜂蜜罐
    '<path d="M6.2 9.4h11.6c.9 1.3 1.4 3 1.4 4.8 0 3-2.4 5.3-7.2 5.3s-7.2-2.3-7.2-5.3c0-1.8.5-3.5 1.4-4.8z" fill="#FFC857" stroke="#DFA032" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<rect x="6.2" y="5.8" width="11.6" height="3.8" rx="1.7" fill="#FFE4A6" stroke="#DFA032" stroke-width="1.1"/>' +
      '<path d="M8.2 12.6c0 2.3 1 3.9 2.7 4.7" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M12 13.4c.9 0 1.5.7 1.5 1.5 0 1.1-.7 2-1.5 2.6-.8-.6-1.5-1.5-1.5-2.6 0-.8.6-1.5 1.5-1.5z" fill="#FFF3D1" opacity=".9"/>',
  ];
  function resIcon(i) {
    const k = 'ri' + i;
    if (!cache[k]) cache[k] = '<svg class="ico-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + (RES_SVG[i] || '') + '</svg>';
    return cache[k];
  }

  // ---------------------------------------------------------------------
  // 猫猫头像（48×48，透明底；圆形底色由外层 .avatar / .patron-face 提供）
  // ---------------------------------------------------------------------
  const CATS = {
    'me': { fur: '#FFB26B', fur2: '#EF924C', light: '#FFF1E2', acc: 'bow', accColor: '#FF8FA3', eyes: 'open', stripes: true },
    'chef': { fur: '#FFB26B', fur2: '#EF924C', light: '#FFF1E2', acc: 'chef', accColor: '#FF8FA3', eyes: 'happy', stripes: true },
    '🐈': { fur: '#C99772', fur2: '#A97955', light: '#FBEEDF', acc: 'bowtie', accColor: '#8E9BFF', eyes: 'open', stripes: true },
    '🐈‍⬛': { fur: '#6B5B67', fur2: '#4E404B', light: '#DCD0D8', acc: 'glasses', accColor: '#FFD86B', eyes: 'open' },
    '😺': { fur: '#F2D2A8', fur2: '#DDB684', light: '#FFF7EC', acc: 'none', accColor: '#B07C5C', eyes: 'open' },
    '😸': { fur: '#E8B77E', fur2: '#CE9A62', light: '#FFF3E2', acc: 'stache', accColor: '#8B5A3C', eyes: 'happy' },
    '😻': { fur: '#FFC2D1', fur2: '#F29CB4', light: '#FFF4F7', acc: 'flower', accColor: '#FF8FA3', eyes: 'star' },
    '😽': { fur: '#8E6552', fur2: '#6F4C3D', light: '#E9D3C6', acc: 'bun', accColor: '#FF8FA3', eyes: 'happy' },
    '😼': { fur: '#FFD1DC', fur2: '#F0A3B8', light: '#FFF6F8', acc: 'bow', accColor: '#E8657F', eyes: 'wink' },
    '🦁': { fur: '#F2C069', fur2: '#D9A24A', light: '#FFF1D6', acc: 'glasses', accColor: '#8B5A3C', eyes: 'happy', mane: true },
    '😹': { fur: '#B9C0D6', fur2: '#98A0BC', light: '#F0F2F9', acc: 'beret', accColor: '#FF8FA3', eyes: 'happy' },
    'p-01': { fur: '#F2D2A8', fur2: '#DDB684', light: '#FFF7EC', acc: 'glasses', accColor: '#B07C5C', eyes: 'happy' },
    'p-02': { fur: '#DDF2E4', fur2: '#B7DFC7', light: '#FFFFFF', acc: 'bow', accColor: '#7BC8A4', eyes: 'star' },
    'p-03': { fur: '#E8B77E', fur2: '#CE9A62', light: '#FFF3E2', acc: 'stache', accColor: '#8B5A3C', eyes: 'happy' },
    'p-04': { fur: '#C99772', fur2: '#A97955', light: '#FBEEDF', acc: 'bowtie', accColor: '#8E9BFF', eyes: 'open', stripes: true },
    'p-05': { fur: '#8E6552', fur2: '#6F4C3D', light: '#E9D3C6', acc: 'glasses', accColor: '#FFD86B', eyes: 'happy', bun: true },
    'p-06': { fur: '#FFE3EA', fur2: '#F5B8C8', light: '#FFFFFF', acc: 'flower', accColor: '#FF8FA3', eyes: 'open' },
    'p-07': { fur: '#6B5B67', fur2: '#4E404B', light: '#DCD0D8', acc: 'beret', accColor: '#8E9BFF', eyes: 'open' },
    'p-08': { fur: '#FFD1DC', fur2: '#F0A3B8', light: '#FFF6F8', acc: 'bow', accColor: '#E8657F', eyes: 'wink' },
    'p-09': { fur: '#F2C069', fur2: '#D9A24A', light: '#FFF1D6', acc: 'glasses', accColor: '#8B5A3C', eyes: 'happy', mane: true },
    'p-10': { fur: '#B9C0D6', fur2: '#98A0BC', light: '#F0F2F9', acc: 'beret', accColor: '#FF8FA3', eyes: 'happy' },
    'bot-奶糖': { fur: '#C99772', fur2: '#A97955', light: '#FBEEDF', acc: 'bowtie', accColor: '#8E9BFF', eyes: 'open', stripes: true },
    'bot-布丁': { fur: '#F2D2A8', fur2: '#DDB684', light: '#FFF7EC', acc: 'flower', accColor: '#FFB26B', eyes: 'open' },
    'bot-芝麻': { fur: '#6B5B67', fur2: '#4E404B', light: '#DCD0D8', acc: 'none', accColor: '#FFD86B', eyes: 'open' },
    'bot-年糕': { fur: '#FFC2D1', fur2: '#F29CB4', light: '#FFF4F7', acc: 'bow', accColor: '#FF8FA3', eyes: 'star' },
  };

  function catBody(c) {
    const f = c.fur, f2 = c.fur2, li = c.light;
    let s = '';
    if (c.mane) {
      s += '<g fill="' + f2 + '"><circle cx="24" cy="27" r="18"/><circle cx="9" cy="20" r="6"/><circle cx="39" cy="20" r="6"/><circle cx="8" cy="32" r="6"/><circle cx="40" cy="32" r="6"/></g>';
    }
    // ears
    s += '<path d="M10.5 21 L8 8.6 Q7.8 6.2 10 7 L21 12.6 Z" fill="' + f + '"/>' +
      '<path d="M37.5 21 L40 8.6 Q40.2 6.2 38 7 L27 12.6 Z" fill="' + f + '"/>' +
      '<path d="M12 18.6 L10.8 10.6 L18 14 Z" fill="#FFC2CC"/>' +
      '<path d="M36 18.6 L37.2 10.6 L30 14 Z" fill="#FFC2CC"/>';
    // head + cheeks
    s += '<ellipse cx="24" cy="27" rx="15.6" ry="13.6" fill="' + f + '"/>' +
      '<circle cx="10.6" cy="30" r="5.2" fill="' + f + '"/><circle cx="37.4" cy="30" r="5.2" fill="' + f + '"/>';
    if (c.stripes) {
      s += '<path d="M24 14.6v4M19.4 15.4l.9 3.6M28.6 15.4l-.9 3.6" stroke="' + f2 + '" stroke-width="1.8" stroke-linecap="round"/>';
    }
    // muzzle
    s += '<ellipse cx="24" cy="32.4" rx="7.6" ry="5.6" fill="' + li + '"/>';
    // eyes
    const eye = (x, kind) => {
      if (kind === 'happy') return '<path d="M' + (x - 3.2) + ' 26.6 Q' + x + ' 22.8 ' + (x + 3.2) + ' 26.6" stroke="#4A3A33" stroke-width="2.1" fill="none" stroke-linecap="round"/>';
      if (kind === 'star') return '<ellipse cx="' + x + '" cy="25.8" rx="3" ry="3.6" fill="#4A3A33"/><circle cx="' + (x - 1) + '" cy="24.4" r="1.3" fill="#fff"/><circle cx="' + (x + 1.1) + '" cy="27" r=".8" fill="#FFD86B"/>';
      return '<ellipse cx="' + x + '" cy="25.8" rx="2.8" ry="3.4" fill="#4A3A33"/><circle cx="' + (x - 0.9) + '" cy="24.4" r="1.05" fill="#fff"/>'
    };
    const lk = c.eyes === 'wink' ? 'happy' : c.eyes;
    const rk = c.eyes;
    s += eye(17.6, lk) + eye(30.4, rk);
    // blush
    s += '<ellipse cx="13.6" cy="31.6" rx="2.7" ry="1.8" fill="#FF8FA3" opacity=".35"/><ellipse cx="34.4" cy="31.6" rx="2.7" ry="1.8" fill="#FF8FA3" opacity=".35"/>';
    // nose & mouth
    s += '<path d="M22 29.6 Q24 28.8 26 29.6 Q25.2 31.4 24 31.6 Q22.8 31.4 22 29.6Z" fill="#F28BA0"/>' +
      '<path d="M24 31.6 Q24 34 21.4 33.8 M24 31.6 Q24 34 26.6 33.8" stroke="#6B4F3A" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    // whiskers
    s += '<path d="M9.6 28.6 L4 27.6 M9.4 31.6 L4 32.6 M38.4 28.6 L44 27.6 M38.6 31.6 L44 32.6" stroke="#C9A48A" stroke-width="1" stroke-linecap="round" opacity=".75"/>';
    // accessories
    const a = c.acc, ac = c.accColor || '#FF8FA3';
    if (a === 'chef') {
      s += '<g><path d="M13 12 C9 11 9 5.4 13.6 5.4 C14.2 1.8 20 1.8 20.8 4.8 C22.6 1.8 28.6 2.6 28.4 6.4 C33 5.8 35 11 31 12.2Z" fill="#fff" stroke="#E6D6CA" stroke-width="1.1" stroke-linejoin="round"/><rect x="13.4" y="10.6" width="17.2" height="4.6" rx="2" fill="#FFFDF9" stroke="#E6D6CA" stroke-width="1.1"/></g>';
    } else if (a === 'bow') {
      s += '<g transform="translate(35.6 11.6) rotate(18)"><path d="M0 0 C-3 -4.4 -8 -4 -7.6 0 C-8 4 -3 4.4 0 0Z" fill="' + ac + '"/><path d="M0 0 C3 -4.4 8 -4 7.6 0 C8 4 3 4.4 0 0Z" fill="' + ac + '"/><circle cx="0" cy="0" r="1.9" fill="#fff"/></g>';
    } else if (a === 'bowtie') {
      s += '<g transform="translate(24 41.4)"><path d="M0 0 L-6.4 -3.6 L-6.4 3.6Z" fill="' + ac + '"/><path d="M0 0 L6.4 -3.6 L6.4 3.6Z" fill="' + ac + '"/><circle cx="0" cy="0" r="2" fill="#fff"/></g>';
    } else if (a === 'glasses') {
      s += '<g fill="none" stroke="#6B4F3A" stroke-width="1.5"><circle cx="17.6" cy="25.8" r="5.2" fill="#fff" fill-opacity=".28"/><circle cx="30.4" cy="25.8" r="5.2" fill="#fff" fill-opacity=".28"/><path d="M22.8 25.4 Q24 24.2 25.2 25.4"/></g>';
    } else if (a === 'flower') {
      s += '<g transform="translate(11.6 12.4)"><g fill="' + ac + '"><circle cx="0" cy="-3.4" r="2.6"/><circle cx="3.2" cy="-1" r="2.6"/><circle cx="2" cy="2.8" r="2.6"/><circle cx="-2" cy="2.8" r="2.6"/><circle cx="-3.2" cy="-1" r="2.6"/></g><circle cx="0" cy="0" r="2" fill="#FFE08A"/></g>';
    } else if (a === 'beret') {
      s += '<g><ellipse cx="24" cy="8.6" rx="11.4" ry="5" fill="' + ac + '" transform="rotate(-8 24 8.6)"/><path d="M24 3.8 q1 -2.6 3.2 -2.2" stroke="' + ac + '" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="10.4" rx="12.2" ry="2.2" fill="' + ac + '" opacity=".55"/></g>';
    } else if (a === 'bun') {
      s += '<g><circle cx="24" cy="7.6" r="4.6" fill="' + f + '"/><circle cx="24" cy="7.6" r="4.6" fill="none" stroke="' + f2 + '" stroke-width="1"/><path d="M20 6.4 q4 -2.6 8 0" stroke="' + ac + '" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>';
    } else if (a === 'stache') {
      s += '<path d="M24 31.4 C21.4 29.4 17 29.8 16 32.6 C19.4 33.8 22.4 33.2 24 32 C25.6 33.2 28.6 33.8 32 32.6 C31 29.8 26.6 29.4 24 31.4Z" fill="' + ac + '" opacity=".9"/>';
    }
    if (c.bun && a !== 'bun') {
      s += '<g><circle cx="24" cy="7.6" r="4.6" fill="' + f + '"/><circle cx="24" cy="7.6" r="4.6" fill="none" stroke="' + f2 + '" stroke-width="1"/></g>';
    }
    return s;
  }

  function catAvatar(emoji, key) {
    const ck = 'cat-' + (key || '') + '-' + (emoji || '');
    if (cache[ck]) return cache[ck];
    const cfg = (key && CATS[key]) || CATS[emoji] || CATS['me'];
    const html = '<svg class="cat-svg" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + catBody(cfg) + '</svg>';
    cache[ck] = html;
    return html;
  }

  // ---------------------------------------------------------------------
  // 大厅封面插画（340×118 场景）
  // ---------------------------------------------------------------------
  function hero() {
    if (cache.hero) return cache.hero;
    const g = nid('hw');
    const chef = Object.assign({}, CATS.me, { acc: 'chef' });
    let bunting = '';
    const flags = ['#FF9DB2', '#FFD86B', '#9CD58B', '#8E98F2', '#FFB26B'];
    for (let k = 0; k < 10; k++) {
      const x = 14 + k * 34, y = 10 + Math.sin(k * 0.7) * 4;
      bunting += '<path d="M' + x + ' ' + y.toFixed(1) + ' l13 ' + (1 + Math.cos(k) * 1.5).toFixed(1) + ' l-6.5 12 Z" fill="' + flags[k % flags.length] + '" opacity=".9"/>';
    }
    let html = '<svg class="hero-svg" viewBox="0 0 340 176" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFDCE6"/><stop offset="1" stop-color="#FFEBD2"/></linearGradient></defs>' +
      '<circle cx="288" cy="40" r="50" fill="#FFF6DA" opacity=".55"/><circle cx="36" cy="136" r="52" fill="#FFE1EA" opacity=".55"/>' +
      // bunting
      '<path d="M0 8 Q170 40 340 10" stroke="#E8B7A6" stroke-width="1.6" fill="none"/>' + bunting +
      // counter
      '<path d="M0 156 Q170 144 340 156 L340 176 L0 176 Z" fill="#FFF7EC"/>' +
      '<path d="M0 156 Q170 144 340 156 L340 162 Q170 150 0 162 Z" fill="#FFE3D0"/>' +
      // cake stand + cake (right, enlarged)
      '<g transform="translate(258 158) scale(1.28) translate(-258 -102)">' +
        '<ellipse cx="258" cy="102" rx="46" ry="6" fill="#E9CDBB" opacity=".45"/>' +
        '<rect x="254" y="88" width="8" height="14" rx="3" fill="#F5D9C2" stroke="#E0BFA4" stroke-width="1"/>' +
        '<ellipse cx="258" cy="88" rx="42" ry="6.5" fill="#FFFDF9" stroke="#F0D6C2" stroke-width="1.2"/>' +
        '<rect x="228" y="61" width="60" height="26" rx="8" fill="#FFD9E2" stroke="#EBA5B8" stroke-width="1.5"/>' +
        '<rect x="228" y="72" width="60" height="5.5" fill="#FFF9EE"/>' +
        '<g fill="#FFF9EE"><circle cx="239.6" cy="61.5" r="5.6"/><circle cx="250.8" cy="61.5" r="5.6"/><circle cx="262" cy="61.5" r="5.6"/><circle cx="273.2" cy="61.5" r="5.6"/><circle cx="284.4" cy="61.5" r="5.6"/></g>' +
        '<rect x="242" y="39" width="32" height="22" rx="6.5" fill="#FFF1D6" stroke="#E9BE8C" stroke-width="1.5"/>' +
        '<rect x="242" y="48" width="32" height="4.6" fill="#FFF9EE"/>' +
        '<g fill="#FFF9EE"><circle cx="250.1" cy="39.6" r="4.6"/><circle cx="259.3" cy="39.6" r="4.6"/><circle cx="268.5" cy="39.6" r="4.6"/></g>' +
        '<circle cx="250" cy="35" r="4.4" fill="#FF6F86"/><circle cx="266" cy="35" r="4.4" fill="#FF6F86"/>' +
        starShape(258, 24, 0.56) +
      '</g>' +
      // cat chef behind counter (left-center, enlarged)
      '<g transform="translate(58 49.75) scale(2.5)">' + catBody(chef) + '</g>' +
      // cat paws resting on counter
      '<ellipse cx="91" cy="155" rx="11" ry="6.5" fill="#FFB26B"/><ellipse cx="145.5" cy="155" rx="11" ry="6.5" fill="#FFB26B"/>' +
      '<path d="M87 153v3.6M91.4 153v3.6M95.8 153v3.6M141.5 153v3.6M145.9 153v3.6M150.3 153v3.6" stroke="#EF924C" stroke-width="1.6" stroke-linecap="round"/>' +
      // floating goodies
      '<g transform="rotate(-14 46 92)"><circle cx="46" cy="92" r="11.5" fill="#FFC2D1" stroke="#F29CB4" stroke-width="1.5"/><circle cx="46" cy="92" r="4.4" fill="#FFF9EE"/><circle cx="42.2" cy="88.2" r="1.8" fill="#fff" opacity=".7"/></g>' +
      '<g transform="rotate(12 202 52)"><rect x="192" y="44" width="21" height="15" rx="3.6" fill="#9CD58B" stroke="#6BAE63" stroke-width="1.3"/><path d="M197 48.5 h11 M197 53.5 h11" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>' +
      '<g transform="translate(56 50) scale(1.4)"><path d="M0 0 C-3 4 -5 6 -5 9 a5 5 0 0 0 10 0 C5 6 3 4 0 0Z" fill="#FF9DB2"/></g>' +
      '<g transform="translate(322 84) scale(1.4)"><path d="M0 0 C-3 4 -5 6 -5 9 a5 5 0 0 0 10 0 C5 6 3 4 0 0Z" fill="#FFD86B"/></g>' +
      sparkle(214, 118, 5) + sparkle(30, 122, 4.4, '#fff') + sparkle(326, 112, 4.6) + sparkle(190, 28, 3.8, '#fff') + sparkle(76, 70, 3.4) +
      '</svg>';
    cache.hero = html;
    return html;
  }

  // ---------------------------------------------------------------------
  // 结算页头图（240×92）
  // ---------------------------------------------------------------------
  function victory() {
    if (cache.victory) return cache.victory;
    const chef = Object.assign({}, CATS.me, { acc: 'chef' });
    const cols = ['#FF9DB2', '#FFD86B', '#9CD58B', '#8E98F2', '#FFB26B'];
    let conf = '';
    const pts = [[18, 14], [44, 8], [200, 10], [226, 20], [26, 56], [216, 58], [70, 4], [176, 6], [8, 36], [234, 42], [56, 72], [190, 74]];
    pts.forEach((q, k) => {
      if (k % 3 === 0) conf += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3" fill="' + cols[k % 5] + '"/>';
      else if (k % 3 === 1) conf += '<rect x="' + (q[0] - 3.6) + '" y="' + (q[1] - 1.8) + '" width="7.2" height="3.6" rx="1.6" fill="' + cols[k % 5] + '" transform="rotate(' + (k * 37) + ' ' + q[0] + ' ' + q[1] + ')"/>';
      else conf += '<path d="M' + q[0] + ' ' + (q[1] - 4) + ' l4 4 -4 4 -4 -4z" fill="' + cols[k % 5] + '"/>';
    });
    const html = '<svg class="victory-svg" viewBox="0 0 240 92" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      conf +
      '<ellipse cx="120" cy="86" rx="74" ry="7" fill="#E9CDBB" opacity=".45"/>' +
      // cat chef left
      '<g transform="translate(52 16) scale(1.3)">' + catBody(chef) + '</g>' +
      // big cake right
      '<g transform="translate(104 8)">' +
        '<ellipse cx="42" cy="76" rx="40" ry="6" fill="#FFFDF9" stroke="#F0D6C2" stroke-width="1.2"/>' +
        '<rect x="14" y="50" width="56" height="24" rx="8" fill="#FFD9E2" stroke="#EBA5B8" stroke-width="1.4"/>' +
        '<rect x="14" y="59" width="56" height="5.5" fill="#FFF9EE"/>' +
        '<g fill="#FFF9EE"><circle cx="20" cy="50" r="5.4"/><circle cx="31" cy="50" r="5.4"/><circle cx="42" cy="50" r="5.4"/><circle cx="53" cy="50" r="5.4"/><circle cx="64" cy="50" r="5.4"/></g>' +
        '<rect x="26" y="30" width="32" height="21" rx="6" fill="#FFF1D6" stroke="#E9BE8C" stroke-width="1.4"/>' +
        '<rect x="26" y="38" width="32" height="4.5" fill="#FFF9EE"/>' +
        '<g fill="#FFF9EE"><circle cx="30" cy="30.6" r="4.2"/><circle cx="38.4" cy="30.6" r="4.2"/><circle cx="46.8" cy="30.6" r="4.2"/><circle cx="54" cy="30.6" r="3.8"/></g>' +
        '<circle cx="32" cy="26" r="4.4" fill="#FF6F86"/><circle cx="52" cy="26" r="4.4" fill="#FF6F86"/>' +
        starShape(42, 14, 0.55) +
      '</g>' +
      sparkle(30, 26, 4) + sparkle(210, 32, 4.2) + sparkle(96, 10, 3.2, '#fff') + sparkle(166, 8, 3, '#fff') +
      '</svg>';
    cache.victory = html;
    return html;
  }

  // ---------------------------------------------------------------------
  // 装扮商城封面（52×52）
  // ---------------------------------------------------------------------
  function skinCover(id) {
    const k = 'sk' + id;
    if (cache[k]) return cache[k];
    let inner = '';
    if (id === 'cat') {
      inner = '<g transform="translate(4 5) scale(.92)">' + catBody(Object.assign({}, CATS.me, { acc: 'chef' })) + '</g>';
    } else if (id === 'geo') {
      inner = '<circle cx="26" cy="27" r="12" fill="#8E98F2"/><path d="M10 30 Q26 38 42 26" stroke="#FFF3D1" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="21" cy="22" r="3.4" fill="#C9CEFF" opacity=".8"/><circle cx="38" cy="12" r="2.2" fill="#FFE08A"/><circle cx="13" cy="13" r="1.6" fill="#fff"/>';
    } else if (id === 'candy') {
      inner = '<path d="M12 32 C8 32 7 25 12 24 C12 17 21 15 24 20 C28 15 38 18 36 24 C42 25 41 32 36 32 Z" fill="#fff" stroke="#BFD9F2" stroke-width="1.6"/><circle cx="19" cy="34" r="5" fill="#FFB7D5"/><path d="M24 34 a5 5 0 1 0 0 -0.1" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M33 36 l5 3 M33 36 l-5 3" stroke="#FFD86B" stroke-width="2.4" stroke-linecap="round"/>';
    } else if (id === 'plush') {
      inner = '<circle cx="14" cy="15" r="6" fill="#C99A76"/><circle cx="38" cy="15" r="6" fill="#C99A76"/><circle cx="26" cy="28" r="14" fill="#DDB48E"/><ellipse cx="26" cy="33" rx="7" ry="5.4" fill="#F8E8D6"/><circle cx="21" cy="25" r="1.8" fill="#5B4636"/><circle cx="31" cy="25" r="1.8" fill="#5B4636"/><ellipse cx="26" cy="30" rx="2.2" ry="1.6" fill="#6B4F3A"/><path d="M26 31.6 Q26 34 23.6 33.8 M26 31.6 Q26 34 28.4 33.8" stroke="#6B4F3A" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    } else {
      inner = '<g fill="#7C6BD6"><rect x="14" y="16" width="6" height="6"/><rect x="32" y="16" width="6" height="6"/><rect x="8" y="22" width="36" height="6"/><rect x="8" y="28" width="6" height="8"/><rect x="20" y="28" width="4" height="6"/><rect x="28" y="28" width="4" height="6"/><rect x="38" y="28" width="6" height="8"/><rect x="14" y="36" width="6" height="5"/><rect x="32" y="36" width="6" height="5"/></g><rect x="16" y="24" width="4" height="4" fill="#FFE08A"/><rect x="32" y="24" width="4" height="4" fill="#FFE08A"/>';
    }
    const html = '<svg class="skin-svg" viewBox="0 0 52 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
    cache[k] = html;
    return html;
  }

  // ---------------------------------------------------------------------
  // 小图标（线性 20×20）
  // ---------------------------------------------------------------------
  const UI = {
    back: '<path d="M12.5 4.5 L7 10 L12.5 15.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    log: '<rect x="5" y="3" width="10" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 7h4M8 10h4M8 13h2.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    chat: '<path d="M4 6.2C4 4.6 5.3 3.4 6.9 3.4h6.2c1.6 0 2.9 1.2 2.9 2.8v4.6c0 1.6-1.3 2.8-2.9 2.8H9.4L5.6 16.4v-3.2C4.6 12.7 4 11.8 4 10.6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.8" cy="8.4" r="1" fill="currentColor"/><circle cx="10" cy="8.4" r="1" fill="currentColor"/><circle cx="12.2" cy="8.4" r="1" fill="currentColor"/>',
    home: '<path d="M3.6 9.4 L10 3.6 L16.4 9.4 V15.4 C16.4 16.2 15.8 16.8 15 16.8 H12 V12.4 H8 V16.8 H5 C4.2 16.8 3.6 16.2 3.6 15.4 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    friends: '<circle cx="7.6" cy="7.6" r="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="13.4" cy="8.4" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.8 16c.4-2.8 2.3-4.4 4.8-4.4s4.4 1.6 4.8 4.4M12.4 11.8c2 .2 3.6 1.5 4 3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    paw: '<ellipse cx="10" cy="12.6" rx="4" ry="3.2" fill="currentColor"/><circle cx="5.2" cy="8.6" r="1.7" fill="currentColor"/><circle cx="8.6" cy="5.8" r="1.7" fill="currentColor"/><circle cx="11.4" cy="5.8" r="1.7" fill="currentColor"/><circle cx="14.8" cy="8.6" r="1.7" fill="currentColor"/>',
    hanger: '<path d="M10 4.2a1.8 1.8 0 1 1 1.8 1.8c-.9 0-1.3.5-1.3 1.2v.8l7 4.6c.7.5.4 1.6-.5 1.6H3c-.9 0-1.2-1.1-.5-1.6l7-4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    key: '<circle cx="7.2" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M10.8 10H17M14.4 10v2.8M17 10v2.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    star: '<path d="M10 2.8 L12.4 7.8 L17.8 8.4 L13.8 12.2 L14.9 17.6 L10 14.9 L5.1 17.6 L6.2 12.2 L2.2 8.4 L7.6 7.8 Z" fill="currentColor"/>',
    users: '<circle cx="8" cy="7.6" r="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 16.2c.4-2.8 2.2-4.4 5-4.4s4.6 1.6 5 4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    clock: '<circle cx="10" cy="10" r="6.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 6.2V10l2.6 1.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    cake: '<path d="M4 10.4h12v4.4c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 11.6c1.4 0 1.4-1.4 2.8-1.4s1.4 1.4 2.8 1.4 1.4-1.4 2.8-1.4 1.4 1.4 2.8 1.4 1.4-1.4 2.8-1.4M10 10.4V6.8M10 4.6v1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    share: '<circle cx="14.6" cy="5.2" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="5.4" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="14.6" cy="14.8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7.4 9l5.2-2.8M7.4 11l5.2 2.8" stroke="currentColor" stroke-width="1.8"/>',
    robot: '<rect x="4" y="7" width="12" height="9" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 7V4.6M8 4.6h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.8" cy="11.2" r="1.2" fill="currentColor"/><circle cx="12.2" cy="11.2" r="1.2" fill="currentColor"/><path d="M8.2 13.6h3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    star: '<path d="M10 2.6 L12.4 7.4 L17.8 8.1 L13.8 11.9 L14.9 17.4 L10 14.7 L5.1 17.4 L6.2 11.9 L2.2 8.1 L7.6 7.4 Z" fill="currentColor"/>',
    sparkle: '<path d="M9 2 C9 6.4 11.6 9 16 9 C11.6 9 9 11.6 9 16 C9 11.6 6.4 9 2 9 C6.4 9 9 6.4 9 2Z" fill="currentColor"/><path d="M15.6 12.6 C15.6 14.6 16.8 15.8 18.8 15.8 C16.8 15.8 15.6 17 15.6 19 C15.6 17 14.4 15.8 12.4 15.8 C14.4 15.8 15.6 14.6 15.6 12.6Z" fill="currentColor"/>',
    crown: '<path d="M3.4 14.2 L2.4 6.4 L6.6 9.4 L10 4.2 L13.4 9.4 L17.6 6.4 L16.6 14.2 Z" fill="currentColor"/><rect x="3.6" y="15.2" width="12.8" height="2.2" rx="1.1" fill="currentColor"/>',
    flame: '<path d="M10 2.4 C12.6 5.6 15.4 8 15.4 11.6 A5.4 5.4 0 0 1 4.6 11.6 C4.6 9.4 5.6 7.8 7 6.2 C7.2 7.8 8 8.6 9 8.8 C8.6 6.6 9 4.4 10 2.4Z" fill="currentColor"/>',
    check: '<path d="M4.2 10.4 L8.4 14.4 L15.8 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="M5.4 5.4 L14.6 14.6 M14.6 5.4 L5.4 14.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    chart: '<rect x="3.4" y="10" width="3.2" height="6.6" rx="1.2" fill="currentColor"/><rect x="8.4" y="6" width="3.2" height="10.6" rx="1.2" fill="currentColor"/><rect x="13.4" y="3.4" width="3.2" height="13.2" rx="1.2" fill="currentColor"/>',
    scale: '<path d="M10 3.6v12.8M5.2 6.4h9.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M5.2 6.4 L2.8 11.2 h4.8 Z M14.8 6.4 L12.4 11.2 h4.8 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><rect x="7" y="16.2" width="6" height="1.8" rx=".9" fill="currentColor"/>',
    heart: '<path d="M10 16.6 C4 12.6 2.6 9.4 2.6 7.2 A3.8 3.8 0 0 1 10 5.2 A3.8 3.8 0 0 1 17.4 7.2 C17.4 9.4 16 12.6 10 16.6Z" fill="currentColor"/>',
    alert: '<path d="M10 3.2 L17.8 16.4 H2.2 Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M10 7.6v4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14" r="1.1" fill="currentColor"/>',
    bulb: '<path d="M10 2.8a5 5 0 0 0-3 9v1.6h6V11.8a5 5 0 0 0-3-9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.2 16h3.6M9 18h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  };
  function uiIcon(name) {
    return '<svg class="ui-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + (UI[name] || '') + '</svg>';
  }

  window.ProtoArt = {
    resIcon,
    cardArt,
    cardBack,
    catAvatar,
    hero,
    victory,
    skinCover,
    uiIcon,
    cat: catAvatar, // 别名
  };
})();
