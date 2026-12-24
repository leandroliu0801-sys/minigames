// @ts-nocheck
/* 水彩纸雕图形库（移植自 docs/design/island-harbor/prototype/art.js；全部内联 SVG，无外链） */
const __artRoot: any = {};
(function (root) {
  'use strict';

  var UID = 0;

  /* ---------- 颜色工具 ---------- */
  function rgb(c) {
    c = String(c).replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }
  function hex(r, g, b) {
    function h(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(r) + h(g) + h(b);
  }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
  }
  /* 同色系描边：向暖棕靠一点，保持彩色描边但轮廓清楚 */
  function ln(c, t) { return mix(c, '#9C6840', t == null ? 0.42 : t); }
  function dk(c, t) { return mix(c, '#6E462C', t == null ? 0.34 : t); }

  /* ---------- 调色板（奶油水彩 · 明快三档：高光 / 主色 / 暗部） ---------- */
  var C = {
    cream: ['#FFFEF6', '#FFF0D6', '#EACFAA'],
    pink: ['#FFD3E0', '#FA9BB6', '#E47496'],
    yellow: ['#FFECA6', '#FBCF5E', '#DDA030'],
    blue: ['#D6F0FE', '#93CFF0', '#63AADB'],
    green: ['#D6EEB4', '#9AD67B', '#69B255'],
    violet: ['#E7DCFF', '#B49DEE', '#8368CC'],
    orange: ['#FFDBBB', '#F8B079', '#DD7F4B'],
    wood: ['#F1CD9C', '#CC9560', '#A06E42'],
    furWhite: ['#FFFEFB', '#FBF1E3', '#ECDBC6'],
    furCream: ['#FFF7E2', '#FAE6BC', '#E9CC99'],
    furOrange: ['#FFE4BC', '#F7C284', '#E09754'],
    furBlue: ['#F1F6FB', '#D2E1EF', '#ADC4D9'],
    furPink: ['#FFF3F1', '#FFD9D4', '#F4B8B5']
  };

  /* ---------- SVG 构造器（收集 defs，保证 id 唯一） ---------- */
  function P(size, vb) {
    var u = 'p' + (++UID), defs = '', n = 0;
    function id(k) { return u + k + (++n); }
    function stops(a) {
      var s = '', i;
      for (i = 0; i < a.length; i++) s += '<stop offset="' + a[i][0] + '%" stop-color="' + a[i][1] + '"' + (a[i][2] != null ? ' stop-opacity="' + a[i][2] + '"' : '') + '/>';
      return s;
    }
    var api = {
      id: id,
      /* 纵向 / 横向渐变：dir 'h' 或 [x1,y1,x2,y2] */
      lg: function (st, dir) {
        var g = id('g'), x1 = '0%', y1 = '0%', x2 = '0%', y2 = '100%';
        if (dir === 'h') { x1 = '0%'; y1 = '0%'; x2 = '100%'; y2 = '0%'; }
        else if (dir && dir.length === 4) { x1 = dir[0]; y1 = dir[1]; x2 = dir[2]; y2 = dir[3]; }
        defs += '<linearGradient id="' + g + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + stops(st) + '</linearGradient>';
        return 'url(#' + g + ')';
      },
      rg: function (st, cx, cy, r, fx, fy) {
        var g = id('r');
        defs += '<radialGradient id="' + g + '" cx="' + (cx || '50%') + '" cy="' + (cy || '50%') + '" r="' + (r || '60%') + '" fx="' + (fx || cx || '50%') + '" fy="' + (fy || cy || '50%') + '">' + stops(st) + '</radialGradient>';
        return 'url(#' + g + ')';
      },
      /* 柔光投影 filter */
      ds: function (dy, std, op, col) {
        var f = id('f');
        defs += '<filter id="' + f + '" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="' + (dy == null ? 1.2 : dy) + '" stdDeviation="' + (std == null ? 1.2 : std) + '" flood-color="' + (col || '#9A6A4A') + '" flood-opacity="' + (op == null ? 0.26 : op) + '"/></filter>';
        return 'url(#' + f + ')';
      },
      /* 模糊光晕 */
      blur: function (std) {
        var f = id('b');
        defs += '<filter id="' + f + '" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="' + (std == null ? 2 : std) + '"/></filter>';
        return 'url(#' + f + ')';
      },
      ax: function (w, body, box) {
        var v = box || vb || 48;
        return '<svg class="ic-svg" xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + w + '" viewBox="0 0 ' + v + ' ' + v + '" aria-hidden="true" focusable="false"><defs>' + defs + '</defs>' + body + '</svg>';
      },
      /* 非方形 viewBox（场景插画用，尺寸由 CSS 控制 100%） */
      axvb: function (vw, vh, body, cls) {
        return '<svg class="' + (cls || 'ic-svg') + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vw + ' ' + vh + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>' + defs + '</defs>' + body + '</svg>';
      }
    };
    return api;
  }

  /* ---------- 基础形状 ---------- */
  function sp(x, y, r, c, o) {
    return '<path d="M' + x + ' ' + (y - r) + ' Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + ' Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + ' Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + ' Z" fill="' + c + '" opacity="' + (o == null ? 0.9 : o) + '"/>';
  }
  function flower(x, y, r, c) {
    var s = '', i, a;
    for (i = 0; i < 5; i++) {
      a = (i * 72 - 90) * Math.PI / 180;
      s += '<circle cx="' + (x + Math.cos(a) * r * 0.9).toFixed(1) + '" cy="' + (y + Math.sin(a) * r * 0.9).toFixed(1) + '" r="' + (r * 0.62).toFixed(1) + '" fill="' + c + '"/>';
    }
    return s + '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.44).toFixed(1) + '" fill="#FFE28A"/>';
  }
  /* 无描边灌木（靠体积与高光成形，像水彩） */
  function softBush(p, cx, cy, r, col) {
    col = col || C.green;
    var f = p.rg([[0, col[0]], [70, col[1]], [100, col[2]]], '38%', '30%', '78%');
    var s = '';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 0.72) + '" fill="#8FA85F" opacity=".16"/>';
    s += '<circle cx="' + (cx - r * 0.44).toFixed(1) + '" cy="' + (cy - r * 0.06).toFixed(1) + '" r="' + (r * 0.64).toFixed(1) + '" fill="' + f + '"/>';
    s += '<circle cx="' + (cx + r * 0.46).toFixed(1) + '" cy="' + (cy - r * 0.02).toFixed(1) + '" r="' + (r * 0.58).toFixed(1) + '" fill="' + f + '"/>';
    s += '<circle cx="' + cx + '" cy="' + (cy - r * 0.5).toFixed(1) + '" r="' + (r * 0.72).toFixed(1) + '" fill="' + f + '"/>';
    s += '<ellipse cx="' + (cx - r * 0.2).toFixed(1) + '" cy="' + (cy - r * 0.72).toFixed(1) + '" rx="' + (r * 0.42).toFixed(1) + '" ry="' + (r * 0.24).toFixed(1) + '" fill="rgba(255,255,255,.5)"/>';
    return s;
  }
  function cloudShape(p, cx, cy, s, col) {
    var f = p.lg([[0, col || '#FFFFFF'], [100, '#E7F3FB']]);
    return '<g opacity=".96">' +
      '<ellipse cx="' + (cx - s * 0.5) + '" cy="' + cy + '" rx="' + (s * 0.62) + '" ry="' + (s * 0.46) + '" fill="' + f + '"/>' +
      '<ellipse cx="' + (cx + s * 0.55) + '" cy="' + (cy + s * 0.08) + '" rx="' + (s * 0.58) + '" ry="' + (s * 0.42) + '" fill="' + f + '"/>' +
      '<ellipse cx="' + cx + '" cy="' + (cy - s * 0.34) + '" rx="' + (s * 0.56) + '" ry="' + (s * 0.5) + '" fill="' + f + '"/>' +
      '<ellipse cx="' + (cx - s * 0.2) + '" cy="' + (cy - s * 0.52) + '" rx="' + (s * 0.32) + '" ry="' + (s * 0.16) + '" fill="rgba(255,255,255,.85)"/>' +
      '</g>';
  }

  /* ==========================================================================
   * 猫脸（100 空间，中心 50,58）—— 后续所有角色/头像/帮工都复用它
   * ========================================================================== */
  function catHeadG(p, fur, opt) {
    opt = opt || {};
    fur = fur || C.furWhite;
    var fill = p.lg([[0, fur[0]], [58, fur[1]], [100, fur[2]]]);
    var lc = ln(fur[2], 0.4);
    var s = '';
    /* 耳朵（含内耳粉） */
    s += '<path d="M17 46 Q10 18 20 12 Q33 14 40 32 Z" fill="' + fill + '" stroke="' + lc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M83 46 Q90 18 80 12 Q67 14 60 32 Z" fill="' + fill + '" stroke="' + lc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M23 40 Q20 25 23 20 Q30 22 34 33 Z" fill="#FFB6C4" opacity=".9"/>';
    s += '<path d="M77 40 Q80 25 77 20 Q70 22 66 33 Z" fill="#FFB6C4" opacity=".9"/>';
    /* 头 */
    s += '<path d="M50 25 C73 25 86 39 86 57 C86 79 71 92 50 92 C29 92 14 79 14 57 C14 39 27 25 50 25 Z" fill="' + fill + '" stroke="' + lc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    /* 顶部柔光 + 下缘阴影 */
    s += '<ellipse cx="42" cy="38" rx="18" ry="9" fill="rgba(255,255,255,.55)"/>';
    s += '<path d="M22 74 C30 88 70 88 78 74 C70 82 30 82 22 74 Z" fill="' + dk(fur[2], 0.08) + '" opacity=".35"/>';
    if (opt.patch) s += '<path d="M60 31 C74 33 84 44 85 58 C79 47 70 40 58 37 Z" fill="' + opt.patch + '" opacity=".7"/>';
    /* 腮红 */
    s += '<ellipse cx="29" cy="66" rx="7.5" ry="4.4" fill="#FFAEBE" opacity=".55"/>';
    s += '<ellipse cx="71" cy="66" rx="7.5" ry="4.4" fill="#FFAEBE" opacity=".55"/>';
    /* 眼睛 */
    var eye = opt.eye || '#5E4232';
    s += '<ellipse cx="38" cy="57" rx="4.7" ry="5.8" fill="' + eye + '"/>';
    s += '<ellipse cx="62" cy="57" rx="4.7" ry="5.8" fill="' + eye + '"/>';
    s += '<circle cx="39.7" cy="54.8" r="1.6" fill="#fff"/><circle cx="63.7" cy="54.8" r="1.6" fill="#fff"/>';
    s += '<circle cx="36.4" cy="59.4" r="0.9" fill="rgba(255,255,255,.6)"/><circle cx="60.4" cy="59.4" r="0.9" fill="rgba(255,255,255,.6)"/>';
    /* 鼻 + 嘴 */
    s += '<path d="M47.2 64 Q50 62.2 52.8 64 Q52.2 66.8 50 67.4 Q47.8 66.8 47.2 64 Z" fill="#F58AA2"/>';
    s += '<path d="M42.4 70 Q46.2 73.4 50 70 Q53.8 73.4 57.6 70" fill="none" stroke="' + lc + '" stroke-width="2.1" stroke-linecap="round"/>';
    /* 胡须 */
    s += '<g stroke="' + lc + '" stroke-width="1.5" stroke-linecap="round" opacity=".5"><path d="M7 59 Q13 59 19 60"/><path d="M6 68 Q12 67 18 66"/><path d="M93 59 Q87 59 81 60"/><path d="M94 68 Q88 67 82 66"/></g>';
    return s;
  }

  /* ==========================================================================
   * 品牌徽标 / 吉祥物 / 玩家头像
   * ========================================================================== */
  function logo(size) {
    var p = P(size, 48);
    var gold = p.rg([[0, '#FFF4C8'], [55, '#FBD268'], [100, '#E9AE44']], '40%', '32%', '76%');
    var pink = p.lg([[0, '#FFE1E8'], [55, '#FBAABF'], [100, '#EE86A2']]);
    var b = '';
    b += '<g filter="' + p.ds(1.4, 1.3, 0.26) + '">';
    b += '<circle cx="24" cy="24" r="21" fill="' + pink + '" stroke="' + ln('#EE86A2', 0.28) + '" stroke-width="2"/>';
    b += '<circle cx="24" cy="24" r="17.4" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="1.3" stroke-dasharray="2.2 2.6"/>';
    b += '<circle cx="24" cy="24" r="13.6" fill="' + gold + '" stroke="' + ln('#E9AE44', 0.3) + '" stroke-width="1.6"/>';
    b += '<path d="M24 14.4 L27.4 20.6 L34.4 21.6 L29.2 26.4 L30.4 33.4 L24 30.1 L17.6 33.4 L18.8 26.4 L13.6 21.6 L20.6 20.6 Z" fill="#FFF9E6" stroke="' + ln('#E9AE44', 0.22) + '" stroke-width="1.2" stroke-linejoin="round"/>';
    b += '<ellipse cx="16.6" cy="13.6" rx="6" ry="3.4" fill="rgba(255,255,255,.55)" transform="rotate(-32 16.6 13.6)"/>';
    b += sp(37.4, 36.6, 3.1, '#FFF6D8', 0.95) + sp(33.8, 40.2, 1.7, '#FFE9A8', 0.9);
    b += '</g>';
    return p.ax(size || 28, b);
  }

  function mascot(size, hat) {
    var p = P(size, 48);
    var gold = hat === 'gold';
    var b = '<g transform="scale(.48)">';
    b += '<g filter="' + p.ds(1.6, 1.5, 0.22) + '">';
    b += '<g transform="translate(-3,3)">' + catHeadG(p, C.furWhite, { patch: '#FFE9D2' }) + '</g>';
    /* 贝雷帽（默认蓝水手帽；hat='gold' 为蜂蜜色） */
    var cap = gold ? p.lg([[0, '#FFF0C2'], [52, '#F9CE6C'], [100, '#E0A83C']]) : p.lg([[0, '#D2ECFB'], [52, '#93CCEE'], [100, '#6CABDA']]);
    var capBand = gold ? p.lg([[0, '#F7C858'], [100, '#D89C30']]) : p.lg([[0, '#84BFE6'], [100, '#5E99C8']]);
    var capLine = gold ? ln('#D89C30', 0.34) : ln('#5E99C8', 0.32);
    b += '<path d="M18 30 C20 11 37 4 51 5 C68 6 82 16 83 32 C67 23 36 23 18 30 Z" fill="' + cap + '" stroke="' + capLine + '" stroke-width="2.6" stroke-linejoin="round"/>';
    b += '<path d="M18 30 C35 22 66 22 83 32 C82 38 77 40 72 38 C59 33 41 33 29 38 C23 40 18 37 18 30 Z" fill="' + capBand + '" stroke="' + capLine + '" stroke-width="2.4" stroke-linejoin="round"/>';
    b += '<path d="M30 17 C38 11 47 9 57 10" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3.2" stroke-linecap="round"/>';
    b += '<circle cx="50" cy="4.4" r="4.6" fill="' + p.rg([[0, '#FFF3C4'], [100, '#F3BE50']], '40%', '35%', '70%') + '" stroke="' + ln('#E5AA3E', 0.3) + '" stroke-width="2"/>';
    b += '</g></g>';
    return p.ax(size || 48, b);
  }

  var SEAT = [
    { bg: ['#FFE9EF', '#F9A9BD', '#E27E99'], fur: C.furCream },
    { bg: ['#FFEFE2', '#F8B58E', '#DB8B62'], fur: C.furOrange },
    { bg: ['#E7F4FC', '#9DCBE9', '#6DA3C6'], fur: C.furBlue },
    { bg: ['#ECF6E2', '#A9D593', '#79AE63'], fur: C.furPink }
  ];

  function catFace(seat, size) {
    var sIdx = ((seat | 0) % 4 + 4) % 4, col = SEAT[sIdx];
    var p = P(size, 48);
    var b = '<g filter="' + p.ds(1.2, 1.2, 0.24) + '">';
    b += '<circle cx="24" cy="24" r="21.4" fill="' + p.lg([[0, col.bg[0]], [55, col.bg[1]], [100, col.bg[2]]]) + '" stroke="' + ln(col.bg[2], 0.24) + '" stroke-width="1.8"/>';
    b += '<circle cx="24" cy="24" r="18.4" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="1.2" stroke-dasharray="2 2.6"/>';
    b += '<ellipse cx="15.6" cy="13.4" rx="6.4" ry="3.4" fill="rgba(255,255,255,.5)" transform="rotate(-32 15.6 13.4)"/>';
    b += '<g transform="translate(8.6,7.4) scale(.33)">' + catHeadG(p, col.fur) + '</g>';
    b += '</g>';
    return p.ax(size || 32, b);
  }

  /* ==========================================================================
   * 五种甜品（100 空间）
   * ========================================================================== */
  function good_corn(p) {
    var husk = p.lg([[0, '#DDF2AE'], [100, '#8EC56A']]);
    var cob = p.lg([[0, '#FFF0A2'], [55, '#FCCE58'], [100, '#E8A732']]);
    var lc = ln('#E8A732', 0.28), hc = ln('#8EC56A', 0.28);
    var s = '';
    s += '<path d="M50 94 C31 88 18 72 15 48 C34 55 47 70 50 94 Z" fill="' + husk + '" stroke="' + hc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M50 94 C69 88 82 72 85 48 C66 55 53 70 50 94 Z" fill="' + husk + '" stroke="' + hc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M50 95 C34 77 30 45 40 21 C46 11 54 11 60 21 C70 45 66 77 50 95 Z" fill="' + cob + '" stroke="' + lc + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<g stroke="#DE9622" stroke-width="1.8" fill="none" opacity=".45"><path d="M40 38 H60"/><path d="M37 51 H63"/><path d="M38 64 H62"/><path d="M42 77 H58"/><path d="M50 24 V88"/></g>';
    s += '<path d="M44 32 C44.6 23 46 17 49.4 13" fill="none" stroke="rgba(255,255,255,.72)" stroke-width="4.2" stroke-linecap="round"/>';
    return s;
  }
  function good_indigo(p) {
    var berry = p.rg([[0, '#CFD2FF'], [50, '#9196F2'], [100, '#5C62CE']], '34%', '28%', '72%');
    var lc = ln('#5C62CE', 0.3);
    var leaf = p.lg([[0, '#C4E79A'], [100, '#74B25F']]);
    var lc2 = ln('#74B25F', 0.3);
    function b(x, y, r) {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + berry + '" stroke="' + lc + '" stroke-width="2.6"/>' +
        '<ellipse cx="' + (x - r * 0.34) + '" cy="' + (y - r * 0.4) + '" rx="' + (r * 0.3) + '" ry="' + (r * 0.2) + '" fill="rgba(255,255,255,.6)"/>';
    }
    var s = '';
    s += '<path d="M50 22 Q64 30 70 46" fill="none" stroke="' + lc2 + '" stroke-width="3" stroke-linecap="round"/>';
    s += '<path d="M48 30 C36 14 18 16 12 30 C24 40 40 38 48 30 Z" fill="' + leaf + '" stroke="' + lc2 + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M52 28 C64 12 84 14 90 28 C78 38 60 38 52 28 Z" fill="' + leaf + '" stroke="' + lc2 + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += b(34, 48, 15) + b(60, 44, 14) + b(48, 68, 16) + b(72, 64, 12.5) + b(28, 70, 11.5);
    s += '<path d="M46 28 Q48 36 50 44" fill="none" stroke="' + lc2 + '" stroke-width="3" stroke-linecap="round"/>';
    return s;
  }
  function good_sugar(p) {
    var cube = p.lg([[0, '#FFFCFA'], [55, '#FFE7EC'], [100, '#FFC3D2']]);
    var lc = ln('#F0A3B8', 0.32);
    var s = '';
    function cb(x, y, w, h, r) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + cube + '" stroke="' + lc + '" stroke-width="2.6"/>' +
        '<rect x="' + (x + 5) + '" y="' + (y + 5) + '" width="' + (w - 10) + '" height="' + (h * 0.3) + '" rx="' + (r * 0.6) + '" fill="rgba(255,255,255,.72)"/>';
    }
    s += cb(14, 50, 38, 36, 9) + cb(44, 30, 40, 40, 10);
    s += '<path d="M30 86 Q48 92 66 86" fill="none" stroke="rgba(240,163,184,.5)" stroke-width="3" stroke-linecap="round"/>';
    s += sp(80, 22, 7.5, '#FFFFFF', 0.95) + sp(90, 44, 4, '#FFE6B0', 0.95) + sp(22, 32, 4.6, '#FFD9E3', 0.9);
    return s;
  }
  function good_tobacco(p) {
    var body = p.rg([[0, '#F8DAB2'], [58, '#DCA571'], [100, '#BC8150']], '38%', '32%', '76%');
    var lc = ln('#B87B4B', 0.26);
    var s = '';
    s += '<circle cx="50" cy="52" r="35" fill="' + body + '" stroke="' + lc + '" stroke-width="2.8"/>';
    s += '<path d="M50 51 C50 45 57 45 57 51 C57 61 43 61 43 51 C43 36 67 36 67 51 C67 72 33 72 33 51 C33 22 75 20 76 52" fill="none" stroke="#FFEBCB" stroke-width="5.6" stroke-linecap="round"/>';
    s += '<path d="M50 51 C50 45 57 45 57 51 C57 61 43 61 43 51 C43 36 67 36 67 51 C67 72 33 72 33 51" fill="none" stroke="#E9B784" stroke-width="2" stroke-linecap="round" opacity=".65"/>';
    s += '<ellipse cx="34" cy="32" rx="11" ry="5" fill="rgba(255,255,255,.42)" transform="rotate(-32 34 32)"/>';
    s += sp(78, 78, 5.5, '#FFF2D2', 0.95) + sp(18, 74, 3.4, '#FFF2D2', 0.9);
    return s;
  }
  function good_coffee(p) {
    /* 可可粉木碗（对齐概念图行情栏第 4 行） */
    var wood = p.lg([[0, '#F0CFA4'], [55, '#CF9C6C'], [100, '#A8774C']], 'h');
    var wl = ln('#A07044', 0.32);
    var powder = p.rg([[0, '#B98A66'], [55, '#8A5C3E'], [100, '#5E3A28']], '40%', '34%', '72%');
    var s = '';
    s += '<ellipse cx="50" cy="88" rx="34" ry="6.4" fill="#B98A62" opacity=".25"/>';
    s += '<path d="M14 52 H86 Q84 82 64 88 H36 Q16 82 14 52 Z" fill="' + wood + '" stroke="' + wl + '" stroke-width="2.8" stroke-linejoin="round"/>';
    s += '<path d="M20 64 Q50 70 80 64" fill="none" stroke="' + wl + '" stroke-width="2.2" opacity=".45"/>';
    s += '<path d="M26 58 Q28 74 40 82" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"/>';
    s += '<ellipse cx="50" cy="52" rx="36" ry="9" fill="' + p.lg([[0, '#FBE6C2'], [100, '#E0B98C']]) + '" stroke="' + wl + '" stroke-width="2.6"/>';
    s += '<path d="M22 52 Q26 34 50 28 Q74 34 78 52 Q64 57 50 57 Q36 57 22 52 Z" fill="' + powder + '" stroke="' + ln('#5E3A28', 0.3) + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M34 44 Q44 34 58 33" fill="none" stroke="rgba(255,255,255,.38)" stroke-width="3" stroke-linecap="round"/>';
    s += sp(74, 42, 4, '#8A5C3E', 0.85) + sp(82, 54, 2.6, '#B98A66', 0.9) + sp(22, 46, 3, '#C79A72', 0.9);
    return s;
  }

  var G_ART = { good_corn: good_corn, good_indigo: good_indigo, good_sugar: good_sugar, good_tobacco: good_tobacco, good_coffee: good_coffee };

  function goodIcon(g, size) {
    var p = P(size || 24, 48);
    var fn = G_ART[g] || good_corn;
    return p.ax(size || 24, '<g transform="scale(.48)" filter="' + p.ds(1.1, 1.1, 0.24) + '">' + fn(p) + '</g>');
  }

  /* ==========================================================================
   * 六种地块（100 空间，自带小场景）
   * ========================================================================== */
  function soil(p, cx, cy, rx, ry) {
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + p.rg([[0, '#C79E72'], [100, '#A87B50']], '45%', '40%', '70%') + '" opacity=".9"/>' +
      '<ellipse cx="' + cx + '" cy="' + (cy - 1) + '" rx="' + (rx * 0.82) + '" ry="' + (ry * 0.6) + '" fill="rgba(255,255,255,.16)"/>';
  }
  function plant_corn(p) {
    var s = soil(p, 50, 82, 34, 10);
    s += '<g transform="translate(4,10) scale(.62)">' + good_corn(p) + '</g>';
    s += '<g transform="translate(46,22) scale(.52) rotate(10 50 50)">' + good_corn(p) + '</g>';
    s += '<path d="M20 78 C20 62 22 50 26 40" fill="none" stroke="' + ln('#8EC56A', 0.3) + '" stroke-width="3" stroke-linecap="round"/>';
    s += '<path d="M82 80 C84 66 82 54 78 44" fill="none" stroke="' + ln('#8EC56A', 0.3) + '" stroke-width="3" stroke-linecap="round"/>';
    s += sp(14, 26, 5, '#FFF3C2', 0.9) + sp(86, 30, 4, '#FFFFFF', 0.9);
    return s;
  }
  function plant_indigo(p) {
    var s = soil(p, 50, 82, 34, 10);
    s += '<circle cx="50" cy="48" r="34" fill="' + p.rg([[0, '#C6E79E'], [70, '#95CA7C'], [100, '#75AE61']], '40%', '34%', '78%') + '"/>';
    s += '<g transform="translate(8,6) scale(.86)">' + good_indigo(p) + '</g>';
    s += '<path d="M22 76 C26 68 28 62 30 56" fill="none" stroke="' + ln('#74B25F', 0.3) + '" stroke-width="2.6" stroke-linecap="round"/>';
    s += '<path d="M78 74 C74 68 72 62 70 56" fill="none" stroke="' + ln('#74B25F', 0.3) + '" stroke-width="2.6" stroke-linecap="round"/>';
    return s;
  }
  function plant_sugar(p) {
    var cane = p.lg([[0, '#FFE8EC'], [55, '#FFB4C4'], [100, '#EC7F99']], 'h');
    var lc = ln('#E27B93', 0.32);
    var leaf = p.lg([[0, '#CBEBA2'], [100, '#7FBA66']]);
    var lc2 = ln('#79B25F', 0.3);
    var s = soil(p, 50, 82, 34, 10);
    function stalk(x, h, w) {
      var t = '', i;
      t += '<rect x="' + (x - w / 2) + '" y="' + (86 - h) + '" width="' + w + '" height="' + h + '" rx="' + (w / 2) + '" fill="' + cane + '" stroke="' + lc + '" stroke-width="2.6"/>';
      for (i = 1; i < 4; i++) t += '<path d="M' + x + ' ' + (86 - h * i / 4).toFixed(1) + ' h' + w + '" stroke="' + lc + '" stroke-width="2" opacity=".55"/>';
      return t;
    }
    s += '<path d="M48 28 C34 12 16 14 12 30 C26 40 42 38 48 28 Z" fill="' + leaf + '" stroke="' + lc2 + '" stroke-width="2.6"/>';
    s += '<path d="M54 26 C68 10 86 14 90 30 C76 40 60 38 54 26 Z" fill="' + leaf + '" stroke="' + lc2 + '" stroke-width="2.6"/>';
    s += '<path d="M50 30 C42 16 48 6 54 6 C62 14 60 24 54 32 Z" fill="' + leaf + '" stroke="' + lc2 + '" stroke-width="2.6"/>';
    s += stalk(34, 54, 13) + stalk(52, 66, 14) + stalk(70, 48, 12);
    s += sp(18, 54, 4.6, '#FFF6D8', 0.95) + sp(84, 62, 3.6, '#FFFFFF', 0.9);
    return s;
  }
  function plant_tobacco(p) {
    var leaf = p.lg([[0, '#D3EFA6'], [100, '#7FB565']], 'h');
    var lc = ln('#74A85A', 0.32);
    var trunk = p.lg([[0, '#D8AA7C'], [100, '#A9794E']], 'h');
    var lc2 = ln('#A9794E', 0.3);
    var s = soil(p, 50, 82, 34, 10);
    s += '<path d="M50 84 C46 68 46 54 50 42" fill="none" stroke="' + lc2 + '" stroke-width="8" stroke-linecap="round"/>';
    s += '<path d="M50 84 C46 68 46 54 50 42" fill="none" stroke="' + trunk + '" stroke-width="4.4" stroke-linecap="round"/>';
    function clump(cx, cy, r) {
      return '<circle cx="' + (cx - r * 0.5) + '" cy="' + cy + '" r="' + (r * 0.72) + '" fill="' + leaf + '" stroke="' + lc + '" stroke-width="2.4"/>' +
        '<circle cx="' + (cx + r * 0.5) + '" cy="' + (cy + 1) + '" r="' + (r * 0.66) + '" fill="' + leaf + '" stroke="' + lc + '" stroke-width="2.4"/>' +
        '<circle cx="' + cx + '" cy="' + (cy - r * 0.5) + '" r="' + (r * 0.8) + '" fill="' + leaf + '" stroke="' + lc + '" stroke-width="2.4"/>' +
        '<ellipse cx="' + (cx - r * 0.3) + '" cy="' + (cy - r * 0.62) + '" rx="' + (r * 0.36) + '" ry="' + (r * 0.2) + '" fill="rgba(255,255,255,.5)"/>';
    }
    s += clump(50, 24, 21) + clump(24, 42, 17) + clump(76, 42, 17);
    s += '<g transform="translate(24,58) scale(.48)">' + good_tobacco(p) + '</g>';
    s += '<g transform="translate(52,56) scale(.42)">' + good_tobacco(p) + '</g>';
    return s;
  }
  function plant_coffee(p) {
    var leaf = p.lg([[0, '#CBEAA6'], [100, '#7AAE66']], 'h');
    var lc = ln('#6FA25C', 0.32);
    var pod = p.rg([[0, '#D8A27C'], [55, '#A9704C'], [100, '#7A4A30']], '36%', '30%', '72%');
    var lc2 = ln('#7A4A30', 0.3);
    var s = soil(p, 50, 82, 34, 10);
    s += '<path d="M50 86 C50 66 50 46 50 28" fill="none" stroke="' + ln('#8C6242', 0.3) + '" stroke-width="7" stroke-linecap="round"/>';
    function lf(x, y, rx, ry, rot) {
      return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + leaf + '" stroke="' + lc + '" stroke-width="2.6" transform="rotate(' + rot + ' ' + x + ' ' + y + ')"/>' +
        '<path d="M' + (x - rx * 0.7) + ' ' + y + ' H' + (x + rx * 0.7) + '" stroke="' + lc + '" stroke-width="1.6" opacity=".5" transform="rotate(' + rot + ' ' + x + ' ' + y + ')"/>';
    }
    s += lf(26, 44, 20, 11, -24) + lf(74, 44, 20, 11, 24) + lf(30, 70, 16, 9, 18) + lf(70, 70, 16, 9, -18) + lf(50, 22, 15, 10, 0);
    function bean(x, y, r, rot) {
      return '<g transform="rotate(' + rot + ' ' + x + ' ' + y + ')"><ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 1.25) + '" fill="' + pod + '" stroke="' + lc2 + '" stroke-width="2.2"/><path d="M' + (x - r * 0.5) + ' ' + (y - r * 0.7) + ' Q' + x + ' ' + y + ' ' + (x + r * 0.5) + ' ' + (y + r * 0.7) + '" fill="none" stroke="rgba(255,235,210,.7)" stroke-width="1.8"/></g>';
    }
    s += bean(40, 54, 7, -14) + bean(62, 56, 7, 16) + bean(50, 66, 6.4, 4);
    s += sp(84, 24, 4.6, '#FFF4D2', 0.95) + sp(16, 30, 3.6, '#FFFFFF', 0.9);
    return s;
  }
  function quarry_art(p) {
    var stone = p.lg([[0, '#F2ECDF'], [55, '#D6C8B2'], [100, '#AC9A80']]);
    var lc = ln('#A08D73', 0.3);
    var s = soil(p, 50, 84, 34, 9);
    function rock(x, y, w, h) {
      return '<path d="M' + (x - w / 2) + ' ' + (y + h / 2) + ' Q' + (x - w / 2 - 3) + ' ' + (y - h / 4) + ' ' + (x - w / 6) + ' ' + (y - h / 2) + ' Q' + (x + w / 3) + ' ' + (y - h / 2 - 3) + ' ' + (x + w / 2) + ' ' + (y - h / 8) + ' Q' + (x + w / 2 + 2) + ' ' + (y + h / 3) + ' ' + (x + w / 4) + ' ' + (y + h / 2) + ' Z" fill="' + stone + '" stroke="' + lc + '" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<path d="M' + (x - w / 5) + ' ' + (y - h / 2 + 6) + ' Q' + (x + w / 3) + ' ' + (y - h / 2 + 2) + ' ' + (x + w / 2 - 4) + ' ' + (y - h / 8) + '" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2.6" stroke-linecap="round"/>';
    }
    s += rock(34, 74, 34, 30) + rock(66, 76, 30, 26) + rock(50, 54, 30, 26);
    s += '<path d="M62 58 L84 26" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="6" stroke-linecap="round"/>';
    s += '<path d="M62 58 L84 26" stroke="#D8AA7C" stroke-width="3" stroke-linecap="round"/>';
    s += '<path d="M72 20 Q86 18 92 30 Q84 34 76 32 Q72 28 72 20 Z" fill="' + p.lg([[0, '#E3ECF5'], [100, '#9FB6CC']]) + '" stroke="' + ln('#8FA6BC', 0.35) + '" stroke-width="2.4" stroke-linejoin="round"/>';
    s += sp(16, 30, 5, '#FFF6D8', 0.95) + sp(88, 46, 3.6, '#FFFFFF', 0.9);
    return s;
  }

  var T_ART = {
    plant_corn: plant_corn, plant_indigo: plant_indigo, plant_sugar: plant_sugar,
    plant_tobacco: plant_tobacco, plant_coffee: plant_coffee, quarry: quarry_art
  };
  function tileIcon(id, size) {
    var p = P(size || 32, 48);
    var fn = T_ART[id] || quarry_art;
    return p.ax(size || 32, '<g transform="scale(.48)" filter="' + p.ds(1.1, 1.1, 0.22) + '">' + fn(p) + '</g>');
  }

  /* ==========================================================================
   * 建筑（100 空间，参数化：墙/屋顶/门窗/招牌/装饰）
   * ========================================================================== */
  function markGlyph(p, kind, cx, cy, s) {
    var g = '', i, a;
    if (kind === 'star') {
      g = '<path d="M50 12 L61 38 L90 41 L68 61 L75 90 L50 75 L25 90 L32 61 L10 41 L39 38 Z" fill="' + p.rg([[0, '#FFF6C4'], [100, '#F6C650']], '40%', '35%', '75%') + '" stroke="' + ln('#E5AA3E', 0.3) + '" stroke-width="5" stroke-linejoin="round"/>';
    } else if (kind === 'coin') {
      g = '<circle cx="50" cy="50" r="38" fill="' + p.rg([[0, '#FFF4C8'], [100, '#EFB244']], '38%', '32%', '74%') + '" stroke="' + ln('#E0A63C', 0.3) + '" stroke-width="5"/><path d="M50 26 L58 43 L77 45 L63 58 L67 77 L50 68 L33 77 L37 58 L23 45 L42 43 Z" fill="#FFF9E2"/>';
    } else if (kind === 'gear') {
      g = '<circle cx="50" cy="50" r="26" fill="' + p.lg([[0, '#D9E2EC'], [100, '#9FB2C6']]) + '" stroke="' + ln('#8FA3B8', 0.3) + '" stroke-width="5"/><circle cx="50" cy="50" r="10" fill="#FFFDF6" stroke="' + ln('#8FA3B8', 0.3) + '" stroke-width="4"/>';
      for (i = 0; i < 8; i++) {
        a = i * 45 * Math.PI / 180;
        g += '<rect x="' + (50 + Math.cos(a) * 31 - 5).toFixed(1) + '" y="' + (50 + Math.sin(a) * 31 - 5).toFixed(1) + '" width="10" height="10" rx="3" fill="#B9C8D8" stroke="' + ln('#8FA3B8', 0.3) + '" stroke-width="3" transform="rotate(' + (i * 45) + ' ' + (50 + Math.cos(a) * 31).toFixed(1) + ' ' + (50 + Math.sin(a) * 31).toFixed(1) + ')"/>';
      }
    } else if (kind === 'paw') {
      g = '<ellipse cx="50" cy="62" rx="20" ry="16" fill="#F7A9BD"/><ellipse cx="26" cy="40" rx="9" ry="11" fill="#F7A9BD"/><ellipse cx="43" cy="28" rx="9" ry="12" fill="#F7A9BD"/><ellipse cx="61" cy="28" rx="9" ry="12" fill="#F7A9BD"/><ellipse cx="76" cy="40" rx="9" ry="11" fill="#F7A9BD"/>';
    } else if (kind === 'anchor') {
      g = '<circle cx="50" cy="18" r="9" fill="none" stroke="#6FA8CE" stroke-width="8"/><path d="M50 28 V84 M30 44 H70 M22 62 Q26 88 50 88 Q74 88 78 62" fill="none" stroke="#6FA8CE" stroke-width="8" stroke-linecap="round"/>';
    } else if (kind === 'heart') {
      g = '<path d="M50 86 C20 64 14 44 26 32 C38 22 48 32 50 40 C52 32 62 22 74 32 C86 44 80 64 50 86 Z" fill="' + p.lg([[0, '#FFB6C8'], [100, '#EE7E9C']]) + '" stroke="' + ln('#E06F8E', 0.3) + '" stroke-width="5"/>';
    } else if (kind === 'book') {
      g = '<path d="M14 30 Q50 20 86 30 V78 Q50 68 14 78 Z" fill="#FFFDF4" stroke="' + ln('#D9BE9E', 0.35) + '" stroke-width="5" stroke-linejoin="round"/><path d="M50 26 V74" stroke="' + ln('#D9BE9E', 0.35) + '" stroke-width="4"/><path d="M24 42 H42 M58 42 H76 M24 56 H42 M58 56 H76" stroke="#E0C7A8" stroke-width="4" stroke-linecap="round"/>';
    } else if (kind === 'crown') {
      g = '<path d="M16 76 L12 30 L34 50 L50 18 L66 50 L88 30 L84 76 Z" fill="' + p.lg([[0, '#FFF1B4'], [100, '#F3BE4E']]) + '" stroke="' + ln('#DDA43C', 0.3) + '" stroke-width="5" stroke-linejoin="round"/>';
    } else if (kind === 'crate') {
      g = '<rect x="16" y="26" width="68" height="52" rx="8" fill="' + p.lg([[0, '#EBC398'], [100, '#C08F60']]) + '" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="5"/><path d="M16 44 H84 M16 60 H84 M46 26 V78" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="4"/>';
    } else if (kind === 'indigo') {
      g = '<circle cx="36" cy="46" r="18" fill="#8E93F2"/><circle cx="64" cy="42" r="17" fill="#7479E0"/><circle cx="50" cy="68" r="18" fill="#6A6FD8"/><circle cx="30" cy="40" r="5" fill="rgba(255,255,255,.6)"/>';
    } else if (kind === 'sugar') {
      g = '<rect x="18" y="46" width="36" height="34" rx="8" fill="#FFE1E9" stroke="#EDA5B8" stroke-width="4"/><rect x="46" y="22" width="38" height="38" rx="9" fill="#FFF4F7" stroke="#EDA5B8" stroke-width="4"/>';
    } else if (kind === 'tobacco') {
      g = '<circle cx="50" cy="52" r="32" fill="#DDA572" stroke="#B87B4B" stroke-width="5"/><path d="M50 51 C50 44 58 44 58 51 C58 62 42 62 42 51 C42 34 68 34 68 51 C68 74 32 74 32 51" fill="none" stroke="#FFEBCB" stroke-width="6" stroke-linecap="round"/>';
    } else if (kind === 'coffee') {
      g = '<ellipse cx="50" cy="52" rx="24" ry="30" fill="#9A6544" stroke="#7A4A30" stroke-width="5" transform="rotate(-18 50 52)"/><path d="M38 32 Q52 52 62 74" fill="none" stroke="#F6DCC0" stroke-width="5" stroke-linecap="round"/>';
    } else {
      g = '<circle cx="50" cy="50" r="22" fill="rgba(255,255,255,.7)"/>';
    }
    return '<g transform="translate(' + (cx - 50 * s).toFixed(1) + ',' + (cy - 50 * s).toFixed(1) + ') scale(' + s + ')">' + g + '</g>';
  }

  function barrel(p, x, y, r) {
    var w = r * 1.7, h = r * 2.1;
    return '<rect x="' + (x - w / 2).toFixed(1) + '" y="' + (y - h / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + (w * 0.3).toFixed(1) + '" fill="' + p.lg([[0, '#EBC398'], [60, '#CE9A6A'], [100, '#A9794E']], 'h') + '" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="2.4"/>' +
      '<path d="M' + (x - w / 2).toFixed(1) + ' ' + (y - h * 0.22).toFixed(1) + ' H' + (x + w / 2).toFixed(1) + ' M' + (x - w / 2).toFixed(1) + ' ' + (y + h * 0.22).toFixed(1) + ' H' + (x + w / 2).toFixed(1) + '" stroke="#8C623E" stroke-width="2" opacity=".65"/>' +
      '<ellipse cx="' + (x - w * 0.18).toFixed(1) + '" cy="' + (y - h * 0.26).toFixed(1) + '" rx="' + (w * 0.12).toFixed(1) + '" ry="' + (h * 0.16).toFixed(1) + '" fill="rgba(255,255,255,.4)"/>';
  }
  function crate(p, x, y, r) {
    return '<rect x="' + (x - r).toFixed(1) + '" y="' + (y - r).toFixed(1) + '" width="' + (r * 2).toFixed(1) + '" height="' + (r * 2).toFixed(1) + '" rx="' + (r * 0.35).toFixed(1) + '" fill="' + p.lg([[0, '#F1CDA4'], [100, '#C9986A']]) + '" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="2.4"/>' +
      '<path d="M' + (x - r).toFixed(1) + ' ' + (y - r * 0.15).toFixed(1) + ' H' + (x + r).toFixed(1) + ' M' + x + ' ' + (y - r).toFixed(1) + ' V' + (y + r).toFixed(1) + '" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="2" opacity=".65"/>';
  }

  /* 建筑主体 */
  function house(p, c) {
    var w = c.w || 52, x0 = 50 - w / 2, x1 = x0 + w, top = c.top || 48, base = 88;
    var wall = p.lg([[0, c.wall[0]], [100, c.wall[1]]]);
    var wl = ln(c.wall[2] || c.wall[1], 0.36);
    var rf = p.lg([[0, c.roof[0]], [55, c.roof[1]], [100, c.roof[2]]]);
    var rl = ln(c.roof[2], 0.4);
    var dec = c.decor || [];
    function has(k) { return dec.indexOf(k) >= 0; }
    var s = '', i;

    /* 地面投影 + 两侧灌木 */
    s += '<ellipse cx="50" cy="89" rx="' + (w / 2 + 14) + '" ry="6" fill="#B98A62" opacity=".22"/>';
    if (w < 62) {
      s += softBush(p, x0 - 5, 84, 10, C.green);
      s += softBush(p, x1 + 5, 85, 9, C.green);
    } else {
      s += softBush(p, x0 - 3, 85, 8, C.green);
      s += softBush(p, x1 + 3, 85, 8, C.green);
    }

    /* 烟囱（先画在屋顶后面） */
    if (has('chimney')) {
      var cx = x1 - 16;
      s += '<rect x="' + cx + '" y="' + (top - 30) + '" width="10" height="26" rx="3.4" fill="' + p.lg([[0, c.wall[1]], [100, dk(c.wall[1], 0.12)]]) + '" stroke="' + wl + '" stroke-width="2.4"/>';
      s += '<rect x="' + (cx - 2) + '" y="' + (top - 33) + '" width="14" height="6" rx="3" fill="' + c.roof[2] + '" stroke="' + rl + '" stroke-width="2"/>';
      if (has('smoke')) {
        s += '<g opacity=".7"><circle cx="' + (cx + 5) + '" cy="' + (top - 40) + '" r="5" fill="#fff"/><circle cx="' + (cx + 11) + '" cy="' + (top - 48) + '" r="6.4" fill="#fff" opacity=".8"/><circle cx="' + (cx + 6) + '" cy="' + (top - 57) + '" r="4.4" fill="#fff" opacity=".55"/></g>';
      }
    }

    /* 墙体 */
    s += '<path d="M' + x0 + ' ' + base + ' V' + (top + 8) + ' Q' + x0 + ' ' + top + ' ' + (x0 + 8) + ' ' + top + ' H' + (x1 - 8) + ' Q' + x1 + ' ' + top + ' ' + x1 + ' ' + (top + 8) + ' V' + base + ' Z" fill="' + wall + '" stroke="' + wl + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M' + (x0 + 5) + ' ' + (top + 12) + ' V' + (base - 6) + '" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round"/>';

    /* 屋顶 */
    if (c.type === 'gable') {
      var ry = top + 3, apex = top - 22;
      s += '<path d="M' + (x0 - 6) + ' ' + (ry + 12) + ' Q' + (x0 - 10) + ' ' + (ry + 2) + ' ' + (x0 - 2) + ' ' + (ry) + ' L50 ' + apex + ' L' + (x1 + 2) + ' ' + (ry) + ' Q' + (x1 + 10) + ' ' + (ry + 2) + ' ' + (x1 + 6) + ' ' + (ry + 12) + ' Z" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<path d="M' + (x0 + 8) + ' ' + (ry - 1) + ' Q50 ' + (apex + 9) + ' ' + (x1 - 8) + ' ' + (ry - 1) + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (c.type === 'dome') {
      s += '<path d="M' + (x0 - 4) + ' ' + (top + 4) + ' Q' + (x0 - 2) + ' ' + (top - 28) + ' 50 ' + (top - 28) + ' Q' + (x1 + 2) + ' ' + (top - 28) + ' ' + (x1 + 4) + ' ' + (top + 4) + ' Z" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<path d="M' + (x0 - 3) + ' ' + (top + 1) + ' H' + (x1 + 3) + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.8" stroke-linecap="round"/>';
      s += '<circle cx="50" cy="' + (top - 32) + '" r="5.4" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.4"/>';
    } else if (c.type === 'tower') {
      s += '<path d="M' + (x0 - 7) + ' ' + (top + 4) + ' Q' + (x0 - 4) + ' ' + (top - 16) + ' 50 ' + (top - 26) + ' Q' + (x1 + 4) + ' ' + (top - 16) + ' ' + (x1 + 7) + ' ' + (top + 4) + ' Z" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.6" stroke-linejoin="round"/>';
    } else if (c.type === 'flat') {
      s += '<rect x="' + (x0 - 5) + '" y="' + (top - 9) + '" width="' + (w + 10) + '" height="13" rx="5.4" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.6"/>';
      if (w >= 58) s += '<rect x="' + (x0 - 1) + '" y="' + (top - 17) + '" width="12" height="10" rx="3" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.2"/><rect x="' + (x1 - 11) + '" y="' + (top - 17) + '" width="12" height="10" rx="3" fill="' + rf + '" stroke="' + rl + '" stroke-width="2.2"/>';
    } else if (c.type === 'awning') {
      var ay = top - 8, aw = w + 14, ax0 = x0 - 7;
      var cid = p.id('clip');
      s += '<clipPath id="' + cid + '"><rect x="' + ax0 + '" y="' + ay + '" width="' + aw + '" height="19" rx="7"/></clipPath>';
      s += '<g clip-path="url(#' + cid + ')"><rect x="' + ax0 + '" y="' + ay + '" width="' + aw + '" height="19" fill="' + c.roof[0] + '"/>';
      var n = 6, sw = aw / n;
      for (i = 1; i < n; i += 2) s += '<rect x="' + (ax0 + sw * i).toFixed(1) + '" y="' + ay + '" width="' + sw.toFixed(1) + '" height="19" fill="' + c.roof[1] + '"/>';
      s += '</g>';
      s += '<rect x="' + ax0 + '" y="' + ay + '" width="' + aw + '" height="19" rx="7" fill="none" stroke="' + rl + '" stroke-width="2.6"/>';
      s += '<path d="M' + (ax0 + 4) + ' ' + (ay + 4) + ' H' + (ax0 + aw - 4) + '" stroke="rgba(255,255,255,.6)" stroke-width="2.4" stroke-linecap="round"/>';
    }

    /* 门窗 */
    var wing = p.lg([[0, '#E6F5FE'], [100, '#A9D8F1']]);
    var wgl = ln('#8CC2E2', 0.42);
    var doorC = c.door || ['#FFE0E7', '#F59BB2'];
    var dr = p.lg([[0, doorC[0]], [100, doorC[1]]]);
    var dl = ln(doorC[1], 0.3);

    if (w >= 44 && c.type !== 'tower') {
      var wy = top + 17, ww = Math.min(14, w * 0.24), wh = Math.min(17, 88 - wy - 14);
      var lx = x0 + w * 0.16, rx = x1 - w * 0.16 - ww;
      s += '<rect x="' + lx.toFixed(1) + '" y="' + wy + '" width="' + ww.toFixed(1) + '" height="' + wh.toFixed(1) + '" rx="' + (ww * 0.42).toFixed(1) + '" fill="' + wing + '" stroke="' + wgl + '" stroke-width="2.2"/>';
      s += '<rect x="' + rx.toFixed(1) + '" y="' + wy + '" width="' + ww.toFixed(1) + '" height="' + wh.toFixed(1) + '" rx="' + (ww * 0.42).toFixed(1) + '" fill="' + wing + '" stroke="' + wgl + '" stroke-width="2.2"/>';
      s += '<path d="M' + (lx + ww / 2).toFixed(1) + ' ' + wy + ' V' + (wy + wh).toFixed(1) + ' M' + (lx + 1).toFixed(1) + ' ' + (wy + wh * 0.52).toFixed(1) + ' H' + (lx + ww - 1).toFixed(1) + '" stroke="rgba(255,255,255,.85)" stroke-width="1.8"/>';
      s += '<path d="M' + (rx + ww / 2).toFixed(1) + ' ' + wy + ' V' + (wy + wh).toFixed(1) + ' M' + (rx + 1).toFixed(1) + ' ' + (wy + wh * 0.52).toFixed(1) + ' H' + (rx + ww - 1).toFixed(1) + '" stroke="rgba(255,255,255,.85)" stroke-width="1.8"/>';
      s += '<rect x="' + (lx - 2).toFixed(1) + '" y="' + (wy + wh).toFixed(1) + '" width="' + (ww + 4).toFixed(1) + '" height="4" rx="2" fill="' + c.wall[1] + '" stroke="' + wl + '" stroke-width="1.8"/>';
      s += '<rect x="' + (rx - 2).toFixed(1) + '" y="' + (wy + wh).toFixed(1) + '" width="' + (ww + 4).toFixed(1) + '" height="4" rx="2" fill="' + c.wall[1] + '" stroke="' + wl + '" stroke-width="1.8"/>';
    } else if (c.type === 'tower') {
      s += '<rect x="42" y="' + (top + 16) + '" width="16" height="20" rx="7" fill="' + wing + '" stroke="' + wgl + '" stroke-width="2.2"/>';
    }

    /* 门 */
    if (c.type !== 'tower') {
      var dw = Math.min(15, w * 0.3), dx = 50 - dw / 2, dh = Math.min(21, 88 - top - 22);
      s += '<path d="M' + dx + ' ' + base + ' V' + (base - dh + 4) + ' Q' + dx + ' ' + (base - dh - 4) + ' ' + (dx + 4) + ' ' + (base - dh - 4) + ' H' + (dx + dw - 4) + ' Q' + (dx + dw) + ' ' + (base - dh - 4) + ' ' + (dx + dw) + ' ' + (base - dh + 4) + ' V' + base + ' Z" fill="' + dr + '" stroke="' + dl + '" stroke-width="2.2" stroke-linejoin="round"/>';
      s += '<circle cx="' + (dx + dw - 4) + '" cy="' + (base - dh / 2 - 2) + '" r="1.9" fill="#FFF3C2" stroke="' + dl + '" stroke-width="1.1"/>';
      s += '<rect x="' + (dx - 3) + '" y="' + (base - 3) + '" width="' + (dw + 6) + '" height="5" rx="2.5" fill="' + c.wall[1] + '" stroke="' + wl + '" stroke-width="1.8"/>';
    }

    /* 招牌圆徽 */
    if (c.mark && c.type !== 'tower') {
      var sy = top + (c.type === 'awning' ? 16 : 12);
      s += '<circle cx="50" cy="' + sy + '" r="11" fill="' + p.rg([[0, '#FFFDF6'], [100, '#F4E3C9']], '40%', '35%', '72%') + '" stroke="' + rl + '" stroke-width="2.2"/>';
      s += markGlyph(p, c.mark, 50, sy, 0.15);
    }
    if (c.mark && c.type === 'tower') {
      s += '<circle cx="50" cy="' + (top - 6) + '" r="9" fill="' + p.rg([[0, '#FFFDF6'], [100, '#F4E3C9']], '40%', '35%', '72%') + '" stroke="' + rl + '" stroke-width="2"/>';
      s += markGlyph(p, c.mark, 50, top - 6, 0.12);
    }

    /* 装饰物 */
    if (has('barrels')) s += barrel(p, x0 - 1, 81, 6.4) + barrel(p, x1 + 1, 82, 5.8);
    if (has('crates')) s += crate(p, x0 - 2, 82, 6) + crate(p, x0 + 6, 84, 4.6);
    if (has('flag')) {
      s += '<path d="M50 ' + (top - 28) + ' V' + (top - 50) + '" stroke="' + ln('#C9A57F', 0.3) + '" stroke-width="2.6" stroke-linecap="round"/>';
      s += '<path d="M50 ' + (top - 50) + ' Q60 ' + (top - 54) + ' 66 ' + (top - 47) + ' Q58 ' + (top - 43) + ' 50 ' + (top - 45) + ' Z" fill="' + p.lg([[0, '#FFC6D5'], [100, '#F58AA6']]) + '" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="2"/>';
    }
    if (has('flower')) s += flower(x0 - 8, 88, 3, '#FFC0D0') + flower(x1 + 8, 89, 2.6, '#FFE08A') + flower(x0 + 5, 91, 2.2, '#FFFFFF');
    return s;
  }

  var BLD = {
    bld_small_indigo: { wall: C.cream, roof: C.blue, type: 'gable', mark: 'indigo', decor: ['barrels'], w: 46 },
    bld_small_sugar: { wall: C.cream, roof: C.pink, type: 'gable', mark: 'sugar', decor: ['crates'], w: 46 },
    bld_indigo: { wall: C.cream, roof: C.blue, type: 'gable', mark: 'indigo', decor: ['barrels', 'chimney'], w: 58 },
    bld_sugar: { wall: C.cream, roof: C.pink, type: 'gable', mark: 'sugar', decor: ['crates', 'chimney'], w: 58 },
    bld_tobacco: { wall: C.cream, roof: C.orange, type: 'gable', mark: 'tobacco', decor: ['barrels'], w: 58 },
    bld_coffee: { wall: C.cream, roof: C.wood, type: 'gable', mark: 'coffee', decor: ['crates'], w: 58 },
    bld_small_market: { wall: C.cream, roof: C.pink, type: 'awning', mark: 'coin', decor: ['crates'], w: 50 },
    bld_hacienda: { wall: C.violet, roof: C.violet, type: 'dome', mark: 'star', decor: ['flower'], w: 54 },
    bld_construction_hut: { wall: C.wood, roof: C.wood, type: 'flat', mark: 'gear', decor: ['crates'], w: 46 },
    bld_small_warehouse: { wall: C.wood, roof: C.orange, type: 'gable', mark: 'crate', decor: ['crates'], w: 48 },
    bld_hospice: { wall: C.cream, roof: C.pink, type: 'dome', mark: 'heart', decor: ['flower'], w: 50 },
    bld_office: { wall: C.cream, roof: C.blue, type: 'gable', mark: 'coin', decor: ['flower'], w: 52 },
    bld_large_market: { wall: C.cream, roof: C.yellow, type: 'awning', mark: 'coin', decor: ['crates', 'barrels'], w: 68 },
    bld_large_warehouse: { wall: C.wood, roof: C.orange, type: 'gable', mark: 'crate', decor: ['crates', 'barrels'], w: 70 },
    bld_factory: { wall: ['#F6F8FB', '#DCE5EF', '#B9C6D4'], roof: C.blue, type: 'gable', mark: 'gear', decor: ['chimney', 'smoke'], w: 62 },
    bld_university: { wall: C.cream, roof: C.violet, type: 'dome', mark: 'book', decor: ['flower'], w: 60 },
    bld_harbor: { wall: C.cream, roof: C.blue, type: 'awning', mark: 'anchor', decor: ['crates'], w: 56 },
    bld_wharf: { wall: C.wood, roof: C.wood, type: 'flat', mark: 'anchor', decor: ['barrels'], w: 50 },
    bld_guild_hall: { wall: C.cream, roof: C.orange, type: 'gable', mark: 'paw', decor: ['flower'], w: 54 },
    bld_residence: { wall: C.cream, roof: C.pink, type: 'gable', mark: 'star', decor: ['flower', 'chimney'], w: 56 },
    bld_fortress: { wall: ['#F4F2EF', '#DCD5CB', '#BEB4A6'], roof: C.wood, type: 'flat', mark: 'crown', decor: ['flag'], w: 64 },
    bld_customs_house: { wall: C.cream, roof: C.blue, type: 'dome', mark: 'coin', decor: ['crates'], w: 58 },
    bld_city_hall: { wall: C.cream, roof: C.pink, type: 'dome', mark: 'star', decor: ['flag', 'flower'], w: 62 }
  };

  function buildingIcon(id, size) {
    var c = BLD[id] || BLD.bld_small_indigo;
    var p = P(size || 28, 48);
    return p.ax(size || 28, '<g transform="scale(.48)" filter="' + p.ds(1.1, 1.1, 0.22) + '">' + house(p, c) + '</g>');
  }

  /* ---------- 小镇 5 座地标（更大、带灌木与花） ---------- */
  var TOWN = {
    hall: { wall: C.cream, roof: C.pink, type: 'dome', mark: 'star', decor: ['flag', 'flower'], w: 46, top: 50 },
    bakery: { wall: C.cream, roof: C.orange, type: 'gable', mark: 'tobacco', decor: ['chimney', 'smoke', 'flower'], w: 44, top: 52 },
    stall: { wall: C.cream, roof: C.pink, type: 'awning', mark: 'coin', decor: ['crates', 'flower'], w: 48, top: 52 },
    harbor: { wall: C.cream, roof: C.blue, type: 'gable', mark: 'anchor', decor: ['crates', 'flower'], w: 46, top: 52 },
    tower: { wall: C.cream, roof: C.pink, type: 'tower', mark: 'star', decor: ['flag'], w: 26, top: 42 }
  };
  function townIcon(kind, size) {
    var c = TOWN[kind] || TOWN.hall;
    var p = P(size || 48, 48);
    var b = '<g transform="scale(.48)">' + house(p, c);
    if (kind === 'hall') b += sp(14, 22, 6, '#FFF3C0', 0.95) + sp(86, 28, 4.6, '#FFE0EA', 0.95);
    if (kind === 'bakery') b += sp(18, 30, 5, '#FFF3C0', 0.9);
    if (kind === 'stall') b += sp(84, 26, 5.4, '#FFE08A', 0.95) + sp(14, 34, 4, '#FFFFFF', 0.9);
    if (kind === 'harbor') b += sp(16, 32, 4.6, '#D8F0FF', 0.95);
    if (kind === 'tower') b += sp(76, 24, 5.4, '#FFE9F0', 0.95) + sp(22, 34, 4, '#FFF3C0', 0.9);
    b += '</g>';
    return p.ax(size || 48, b);
  }

  /* ==========================================================================
   * 船与码头（100 空间）
   * ========================================================================== */
  function ship_cargo(p) {
    var hull = p.lg([[0, '#E7BD92'], [55, '#C99364'], [100, '#A2704A']]);
    var hl = ln('#9A6A44', 0.32);
    var s = '';
    s += '<ellipse cx="52" cy="88" rx="40" ry="6" fill="#5C9BC6" opacity=".28"/>';
    s += '<path d="M8 62 Q10 84 24 86 H72 Q88 82 92 60 Q72 68 50 68 Q26 68 8 62 Z" fill="' + hull + '" stroke="' + hl + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M14 70 Q50 76 88 68" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M20 78 Q50 83 80 77" fill="none" stroke="rgba(120,80,50,.35)" stroke-width="2" stroke-linecap="round"/>';
    s += '<rect x="52" y="44" width="22" height="20" rx="4" fill="' + p.lg([[0, '#F5D3AA'], [100, '#D0A070']]) + '" stroke="' + hl + '" stroke-width="2.4"/>';
    s += '<path d="M52 54 H74 M63 44 V64" stroke="' + hl + '" stroke-width="2" opacity=".7"/>';
    s += '<rect x="32" y="50" width="18" height="16" rx="3.6" fill="' + p.lg([[0, '#FBE3C4'], [100, '#E0B488']]) + '" stroke="' + hl + '" stroke-width="2.4"/>';
    s += '<g transform="translate(10,26) scale(.3)">' + catHeadG(p, C.furCream) + '</g>';
    s += '<path d="M86 56 Q90 48 94 52 Q94 58 88 62" fill="none" stroke="' + hl + '" stroke-width="3" stroke-linecap="round"/>';
    return s;
  }
  function ship_sail(p) {
    var hull = p.lg([[0, '#C9E6F8'], [55, '#96C6E6'], [100, '#6FA8CF']]);
    var hl = ln('#5F97BE', 0.32);
    var sail = p.lg([[0, '#FFFFFF'], [60, '#FFF8EC'], [100, '#F2E3CE']]);
    var sl = ln('#D9BE9E', 0.35);
    var s = '';
    s += '<ellipse cx="52" cy="88" rx="40" ry="6" fill="#5C9BC6" opacity=".28"/>';
    s += '<path d="M48 14 V76" stroke="' + ln('#B98C64', 0.3) + '" stroke-width="4.4" stroke-linecap="round"/>';
    s += '<path d="M50 18 Q82 36 84 60 Q66 62 50 58 Z" fill="' + sail + '" stroke="' + sl + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M50 26 Q66 38 74 56" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M46 24 Q26 38 24 58 Q40 60 46 56 Z" fill="' + p.lg([[0, '#FFE6EC'], [100, '#FBB6C8']]) + '" stroke="' + ln('#EFA0B6', 0.35) + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M48 14 Q58 10 64 17 Q56 21 48 19 Z" fill="#F58AA6" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="2"/>';
    s += '<path d="M12 66 Q14 84 28 86 H74 Q86 82 90 64 Q70 72 50 72 Q28 72 12 66 Z" fill="' + hull + '" stroke="' + hl + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M18 72 Q50 78 86 70" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.6" stroke-linecap="round"/>';
    s += '<g transform="translate(52,52) scale(.26)">' + catHeadG(p, C.furWhite) + '</g>';
    return s;
  }
  function ship_wharf(p) {
    var wood = p.lg([[0, '#F0CFA6'], [55, '#D2A070'], [100, '#AC7E52']]);
    var wl = ln('#A07044', 0.32);
    var s = '';
    s += '<g fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity=".55"><path d="M6 92 Q16 88 26 92"/><path d="M74 93 Q84 89 94 93"/></g>';
    s += '<rect x="14" y="62" width="10" height="26" rx="4.4" fill="' + wood + '" stroke="' + wl + '" stroke-width="2.4"/>';
    s += '<rect x="76" y="62" width="10" height="26" rx="4.4" fill="' + wood + '" stroke="' + wl + '" stroke-width="2.4"/>';
    s += '<rect x="4" y="56" width="92" height="16" rx="6" fill="' + wood + '" stroke="' + wl + '" stroke-width="2.6"/>';
    s += '<path d="M14 56 V72 M26 56 V72 M38 56 V72 M50 56 V72 M62 56 V72 M74 56 V72 M86 56 V72" stroke="' + wl + '" stroke-width="2" opacity=".55"/>';
    s += '<path d="M8 60 H92" stroke="rgba(255,255,255,.5)" stroke-width="2.6" stroke-linecap="round"/>';
    s += '<ellipse cx="23" cy="52" rx="9" ry="4.6" fill="none" stroke="' + ln('#C99364', 0.3) + '" stroke-width="3"/>';
    return s;
  }
  var S_ART = { cargo: ship_cargo, colonist: ship_sail, wharf: ship_wharf };
  function shipIcon(kind, size) {
    var p = P(size || 32, 48);
    var fn = S_ART[kind] || ship_cargo;
    return p.ax(size || 32, '<g transform="scale(.48)" filter="' + p.ds(1.2, 1.2, 0.24) + '">' + fn(p) + '</g>');
  }

  /* ==========================================================================
   * 小图标（奶油币 / 星 / 粉花星 / 帮工 / 爪印 / 红心 / 牌堆 / 空位 / 仓 / 风车）
   * ========================================================================== */
  function m_coin(p) {
    return '<circle cx="24" cy="24" r="19.4" fill="' + p.rg([[0, '#FFF6CE'], [55, '#FBD469'], [100, '#E9AE42']], '38%', '32%', '76%') + '" stroke="' + ln('#DE9F34', 0.3) + '" stroke-width="2.4"/>' +
      '<circle cx="24" cy="24" r="14.6" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="1.3"/>' +
      '<path d="M24 14 L27.4 20.4 L34.4 21.4 L29.2 26.2 L30.4 33.2 L24 29.9 L17.6 33.2 L18.8 26.2 L13.6 21.4 L20.6 20.4 Z" fill="#FFF9E6" stroke="' + ln('#DE9F34', 0.2) + '" stroke-width="1" stroke-linejoin="round"/>' +
      '<ellipse cx="16.4" cy="13.6" rx="5.4" ry="3" fill="rgba(255,255,255,.55)" transform="rotate(-32 16.4 13.6)"/>';
  }
  function starShape(cx, cy, R, r, n) {
    var d = '', i, a, rr;
    for (i = 0; i < n * 2; i++) {
      a = (i * 180 / n - 90) * Math.PI / 180;
      rr = i % 2 ? r : R;
      d += (i ? ' L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return d + ' Z';
  }
  function m_star(p) {
    return '<path d="' + starShape(24, 25, 20.6, 9.4, 5) + '" fill="' + p.rg([[0, '#FFF8CF'], [55, '#FCD86E'], [100, '#F0B94A']], '40%', '32%', '74%') + '" stroke="' + ln('#E0A63C', 0.3) + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="' + starShape(24, 25, 12.4, 5.6, 5) + '" fill="rgba(255,255,255,.42)"/>';
  }
  function m_starPink(p) {
    var s = '', i, a;
    for (i = 0; i < 5; i++) {
      a = (i * 72 - 90) * Math.PI / 180;
      s += '<ellipse cx="' + (24 + Math.cos(a) * 10).toFixed(1) + '" cy="' + (24 + Math.sin(a) * 10).toFixed(1) + '" rx="9.4" ry="8.2" fill="' + p.lg([[0, '#FFC8D6'], [100, '#F07E9C']]) + '" stroke="' + ln('#E06F8E', 0.32) + '" stroke-width="2.1" transform="rotate(' + (i * 72) + ' ' + (24 + Math.cos(a) * 10).toFixed(1) + ' ' + (24 + Math.sin(a) * 10).toFixed(1) + ')"/>';
    }
    s += '<circle cx="24" cy="24" r="8.4" fill="' + p.rg([[0, '#FFF6C8'], [100, '#F6C452']], '40%', '35%', '72%') + '" stroke="' + ln('#E0A63C', 0.3) + '" stroke-width="2"/>';
    s += '<path d="M24 19.6 L25.6 22.8 L29 23.3 L26.5 25.7 L27.1 29.1 L24 27.4 L20.9 29.1 L21.5 25.7 L19 23.3 L22.4 22.8 Z" fill="#FFFBE8"/>';
    return s;
  }
  function m_colonist(p) {
    return '<circle cx="24" cy="24" r="20.6" fill="' + p.lg([[0, '#FFF2F5'], [55, '#FFD3DE'], [100, '#F6A2B8']]) + '" stroke="' + ln('#E88AA4', 0.3) + '" stroke-width="2.2"/>' +
      '<g transform="translate(6.6,6.2) scale(.35)">' + catHeadG(p, C.furCream) + '</g>' +
      '<path d="M13 34 Q24 40 35 34" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="2.4" stroke-linecap="round"/>';
  }
  function m_paw(p) {
    return '<g fill="#F7A9BD"><ellipse cx="24" cy="31" rx="10.4" ry="8.6"/><ellipse cx="11.6" cy="20.4" rx="4.8" ry="6"/><ellipse cx="19.6" cy="13.4" rx="4.8" ry="6.4"/><ellipse cx="28.4" cy="13.4" rx="4.8" ry="6.4"/><ellipse cx="36.4" cy="20.4" rx="4.8" ry="6"/></g>';
  }
  function m_heart(p) {
    return '<path d="M24 41 C10 31 7 21 12.6 15.4 C18 10.6 22.4 15 24 19 C25.6 15 30 10.6 35.4 15.4 C41 21 38 31 24 41 Z" fill="' + p.lg([[0, '#FFC0D0'], [100, '#EE7E9C']]) + '" stroke="' + ln('#E06F8E', 0.3) + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<ellipse cx="16.6" cy="20" rx="3.4" ry="2.2" fill="rgba(255,255,255,.6)" transform="rotate(-30 16.6 20)"/>';
  }
  function m_deckBack(p) {
    var card = p.lg([[0, '#FFFBF2'], [100, '#F6E4C8']]);
    var lc = ln('#D9BE9E', 0.35);
    return '<g transform="rotate(-10 24 24)"><rect x="10" y="13" width="26" height="26" rx="6" fill="' + p.lg([[0, '#FFE0E7'], [100, '#F7B4C4']]) + '" stroke="' + ln('#EFA0B6', 0.35) + '" stroke-width="2"/></g>' +
      '<g transform="rotate(6 24 24)"><rect x="11.6" y="11.6" width="26" height="26" rx="6" fill="' + p.lg([[0, '#E2F1FB'], [100, '#B7DAF0']]) + '" stroke="' + ln('#9AC6E0', 0.35) + '" stroke-width="2"/></g>' +
      '<g transform="rotate(-2 24 24)"><rect x="10.6" y="12.6" width="26" height="26" rx="6" fill="' + card + '" stroke="' + lc + '" stroke-width="2.2"/>' +
      '<ellipse cx="23.6" cy="29" rx="5.2" ry="4.2" fill="#F7A9BD"/><ellipse cx="17.6" cy="23.6" rx="2.4" ry="3" fill="#F7A9BD"/><ellipse cx="22.6" cy="20.2" rx="2.4" ry="3" fill="#F7A9BD"/><ellipse cx="27.8" cy="21.4" rx="2.4" ry="3" fill="#F7A9BD"/></g>';
  }
  function m_emptySlot(p) {
    return '<rect x="6" y="6" width="36" height="36" rx="10" fill="rgba(255,255,255,.42)" stroke="#D9C2A4" stroke-width="2.2" stroke-dasharray="4 3.4"/>' +
      '<path d="M24 17 V31 M17 24 H31" stroke="#E0CDB2" stroke-width="3" stroke-linecap="round"/>';
  }
  function m_warehouse(p) {
    var w = p.lg([[0, '#F3D4AC'], [60, '#D6A676'], [100, '#B08256']], 'h');
    var lc = ln('#A07044', 0.32);
    return '<ellipse cx="24" cy="40.6" rx="18" ry="4" fill="#B98A62" opacity=".25"/>' +
      '<rect x="6" y="14" width="36" height="25" rx="6" fill="' + w + '" stroke="' + lc + '" stroke-width="2.4"/>' +
      '<path d="M6 22 H42 M6 31 H42 M15 14 V39 M33 14 V39" stroke="' + lc + '" stroke-width="2" opacity=".6"/>' +
      '<rect x="4" y="9" width="40" height="8" rx="3.4" fill="' + p.lg([[0, '#FFE2BC'], [100, '#DFAE7E']]) + '" stroke="' + lc + '" stroke-width="2.2"/>' +
      '<ellipse cx="24" cy="27" rx="5.6" ry="4.6" fill="#FFF3E0" opacity=".8"/>';
  }
  function m_windrose(p) {
    var cols = ['#FBA6BC', '#FBD46A', '#9DD1EE', '#AFDB95'];
    var s = '<path d="M24 26 V43" stroke="' + ln('#C9A57F', 0.3) + '" stroke-width="3" stroke-linecap="round"/>', i;
    for (i = 0; i < 4; i++) {
      s += '<g transform="rotate(' + (i * 90 - 90) + ' 24 24)"><path d="M24 24 Q30 12 24 5 Q18 12 24 24 Z" fill="' + cols[i] + '" stroke="' + ln(cols[i], 0.28) + '" stroke-width="1.8" stroke-linejoin="round"/></g>';
    }
    s += '<circle cx="24" cy="24" r="4" fill="#FFF6DC" stroke="' + ln('#E0B070', 0.3) + '" stroke-width="2"/>';
    return s;
  }

  var MISC = {
    coin: m_coin, star: m_star, starPink: m_starPink, colonist: m_colonist, paw: m_paw, heart: m_heart,
    deckBack: m_deckBack, emptySlot: m_emptySlot, warehouse: m_warehouse, windrose: m_windrose
  };
  function miscIcon(name, size) {
    var p = P(size || 16, 48);
    var fn = MISC[name] || m_emptySlot;
    return p.ax(size || 16, '<g filter="' + p.ds(0.9, 0.9, 0.2) + '">' + fn(p) + '</g>');
  }

  /* ==========================================================================
   * 界面图标（奶油粗线 + 微渐变）
   * ========================================================================== */
  function icStroke(c, w) { return 'fill="none" stroke="' + (c || '#B98C6A') + '" stroke-width="' + (w || 4) + '" stroke-linecap="round" stroke-linejoin="round"'; }
  var ICONS = {
    clock: function (p) {
      return '<circle cx="24" cy="25" r="18" fill="' + p.rg([[0, '#FFFDF6'], [100, '#F5E3C8']], '38%', '32%', '74%') + '" stroke="' + ln('#D9B48A', 0.32) + '" stroke-width="3.6"/>' +
        '<path d="M24 13 V25 L32 30" ' + icStroke('#B98C6A', 3.6) + '/><circle cx="24" cy="25" r="2.6" fill="#B98C6A"/>';
    },
    crown: function (p) {
      return '<path d="M9 36 L6 15 L17 25 L24 9 L31 25 L42 15 L39 36 Z" fill="' + p.lg([[0, '#FFF3BC'], [100, '#F3BE4E']]) + '" stroke="' + ln('#DDA43C', 0.3) + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<circle cx="24" cy="26" r="2.4" fill="#F58AA2"/><circle cx="14" cy="29" r="1.8" fill="#8FC6EC"/><circle cx="34" cy="29" r="1.8" fill="#8FC6EC"/>';
    },
    book: function (p) {
      return '<path d="M6 13 Q24 9 24 13 V38 Q24 34 6 37 Z" fill="#FFFDF4" stroke="' + ln('#D9BE9E', 0.35) + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M42 13 Q24 9 24 13 V38 Q24 34 42 37 Z" fill="#FFFDF4" stroke="' + ln('#D9BE9E', 0.35) + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M11 20 Q17 19 21 21 M11 27 Q17 26 21 28 M27 21 Q31 19 37 20 M27 28 Q31 26 37 27" ' + icStroke('#E0C7A8', 2.4) + '/>';
    },
    scroll: function (p) {
      return '<rect x="10" y="10" width="28" height="28" rx="5" fill="' + p.lg([[0, '#FFFBF0'], [100, '#F3E1C4']]) + '" stroke="' + ln('#D9BE9E', 0.35) + '" stroke-width="3"/>' +
        '<path d="M10 16 Q6 16 6 20 Q6 24 10 24 M38 16 Q42 16 42 20 Q42 24 38 24" ' + icStroke('#C9A57F', 3) + '/>' +
        '<path d="M17 19 H31 M17 26 H31 M17 32 H26" ' + icStroke('#D0AE88', 2.6) + '/>';
    },
    chev: function (p) { return '<path d="M15 10 L31 24 L15 38" ' + icStroke('#C9A57F', 5.4) + '/>'; },
    back: function (p) { return '<path d="M31 10 L16 24 L31 38 M18 24 H40" ' + icStroke('#A9794E', 5) + '/>'; },
    chat: function (p) {
      return '<path d="M9 10 H39 A5 5 0 0 1 44 15 V29 A5 5 0 0 1 39 34 H22 L12 41 V34 H9 A5 5 0 0 1 4 29 V15 A5 5 0 0 1 9 10 Z" fill="' + p.lg([[0, '#FFFDF6'], [100, '#F5E3C8']]) + '" stroke="' + ln('#B98C6A', 0.35) + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M14 19 H34 M14 26 H28" ' + icStroke('#C9A57F', 3.6) + '/>';
    },
    close: function (p) { return '<path d="M13 13 L35 35 M35 13 L13 35" ' + icStroke('#A9794E', 5) + '/>'; },
    lock: function (p) {
      return '<rect x="11" y="21" width="26" height="20" rx="7" fill="' + p.lg([[0, '#FFF3BC'], [100, '#EFB444']]) + '" stroke="' + ln('#D79E3A', 0.3) + '" stroke-width="3"/>' +
        '<path d="M17 21 V16 Q17 8 24 8 Q31 8 31 16 V21" ' + icStroke('#B98C6A', 3.6) + '/><circle cx="24" cy="30" r="2.8" fill="#B98C6A"/>';
    },
    minus: function (p) { return '<path d="M11 24 H37" ' + icStroke('#A9794E', 5.4) + '/>'; },
    plus: function (p) { return '<path d="M11 24 H37 M24 11 V37" ' + icStroke('#A9794E', 5.4) + '/>'; },
    check: function (p) { return '<path d="M9 25 L20 36 L40 12" ' + icStroke('#5FA35A', 6) + '/>'; },
    gear: function (p) {
      var s = '<circle cx="24" cy="24" r="12.6" fill="' + p.lg([[0, '#FFFDF6'], [100, '#F0DDC2']]) + '" stroke="' + ln('#C9A57F', 0.32) + '" stroke-width="3.4"/>', i, a, x, y;
      for (i = 0; i < 8; i++) {
        a = i * 45 * Math.PI / 180;
        x = 24 + Math.cos(a) * 16.4; y = 24 + Math.sin(a) * 16.4;
        s += '<rect x="' + (x - 3.4).toFixed(1) + '" y="' + (y - 3.4).toFixed(1) + '" width="6.8" height="6.8" rx="2.2" fill="#FFF8EC" stroke="' + ln('#C9A57F', 0.32) + '" stroke-width="3" transform="rotate(' + (i * 45) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
      }
      s += '<circle cx="24" cy="24" r="5" fill="#FFFDF6" stroke="' + ln('#C9A57F', 0.32) + '" stroke-width="3"/>';
      return s;
    },
    swirl: function (p) {
      return '<path d="M24 24 Q24 18 29 18 Q36 18 36 25 Q36 34 26 34 Q14 34 14 23 Q14 10 27 10 Q38 10 40 19" ' + icStroke('#C9A57F', 4) + '/>';
    },
    shipMini: function (p) {
      return '<g filter="' + p.ds(0.9, 0.9, 0.26, '#9A3E56') + '">' +
        '<path d="M12 10 V31" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M13.4 11 Q23 13 27.6 19 Q21.4 22 13.4 21 Z" fill="#FFFFFF" stroke="#FFE6E0" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M4 30 Q6 41 14 42 H34 Q42 40 44 30 Q34 34 24 34 Q14 34 4 30 Z" fill="#FFFFFF" stroke="#FFE6E0" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M9 36 Q24 40 39 36" fill="none" stroke="#FFD3DE" stroke-width="1.8" stroke-linecap="round"/>' +
        '<g transform="translate(15.4,14.6) scale(.27)">' + catHeadG(p, C.furWhite, { patch: '#FFE9D2' }) + '</g>' +
        '</g>';
    },
    cup: function (p) {
      var lc = '#A9794E';
      return '<path d="M12 20 H34 V30 Q34 38 28 38 H18 Q12 38 12 30 Z" fill="' + p.lg([[0, '#FFFDF6'], [100, '#FFEFD8']]) + '" stroke="' + lc + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M34 23 Q42 23 41 28 Q40 33 34 32" fill="none" stroke="' + lc + '" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M9 41 H37" ' + icStroke('#C9A57F', 3.2) + '/>' +
        '<path d="M19 15 Q17 11 20 7 M27 15 Q25 11 28 7" fill="none" stroke="#FFF9EC" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>';
    }
  };
  function icon(name, size) {
    var p = P(size || 20, 48);
    var fn = ICONS[name] || ICONS.clock;
    return p.ax(size || 20, fn(p));
  }

  /* ==========================================================================
   * 4 个页签插画（48 盒，占满卡片，画风对齐概念图）
   * ========================================================================== */
  var TABS = {
    players: function (p) {
      var s = '<g filter="' + p.ds(1, 1, 0.2) + '">';
      s += '<g transform="translate(22.6,13.2) scale(.3)">' + catHeadG(p, C.furOrange) + '</g>';
      s += '<g transform="translate(4,17.4) scale(.31)">' + catHeadG(p, C.furCream) + '</g>';
      s += '<path d="M36.4 8.8 C34 6.4 34.8 4.4 36.6 5.1 C38.4 4.4 39.2 6.4 36.4 8.8 Z" fill="#F58AA6"/>';
      s += '</g>';
      return s;
    },
    island: function (p) {
      var s = '<g filter="' + p.ds(1, 1, 0.2) + '">';
      s += '<ellipse cx="24" cy="38" rx="21" ry="7.6" fill="' + p.lg([[0, '#CDEFFC'], [100, '#8FCBED']]) + '" stroke="' + ln('#7FBCE0', 0.3) + '" stroke-width="1.8"/>';
      s += '<path d="M6 38 Q11 35.4 16 38 M32 41 Q37 38.6 42 41" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.8" stroke-linecap="round"/>';
      s += '<ellipse cx="24" cy="34" rx="16.4" ry="7.4" fill="' + p.lg([[0, '#FBEBC6'], [100, '#EDD4A4']]) + '" stroke="' + ln('#DDBE8E', 0.3) + '" stroke-width="1.6"/>';
      s += '<ellipse cx="24" cy="31" rx="12.6" ry="5.4" fill="' + p.lg([[0, '#C9E9A6'], [100, '#8FC776']]) + '" stroke="' + ln('#7FB86A', 0.28) + '" stroke-width="1.6"/>';
      s += '<path d="M26 31 C27 25 29 21 32 18" fill="none" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="2.6" stroke-linecap="round"/>';
      s += '<path d="M32 18 Q24 14 16 19 Q24 22 32 18 Z" fill="' + p.lg([[0, '#BFE294'], [100, '#7CB566']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="1.4"/>';
      s += '<path d="M32 18 Q40 12 45 17 Q38 22 32 18 Z" fill="' + p.lg([[0, '#CBE9A2'], [100, '#84BC6C']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="1.4"/>';
      s += '<path d="M32 18 Q32 10 28 7 Q34 5 36 12 Z" fill="' + p.lg([[0, '#D5EFA9'], [100, '#8CC273']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="1.4"/>';
      s += '<circle cx="30" cy="19" r="1.7" fill="#B9835A"/><circle cx="33.4" cy="19.6" r="1.6" fill="#B9835A"/>';
      s += '<circle cx="14" cy="30" r="1.3" fill="#FFD0DC"/><circle cx="19" cy="27" r="1.1" fill="#FFF0A8"/><circle cx="36" cy="34" r="1.2" fill="#FFD0DC"/>';
      s += '</g>';
      return s;
    },
    city: function (p) {
      var s = '<g filter="' + p.ds(1, 1, 0.2) + '">';
      s += softBush(p, 10, 40, 6.4, C.green) + softBush(p, 39, 40.4, 5.6, C.green);
      s += '<rect x="13" y="25" width="22" height="16" rx="4" fill="' + p.lg([[0, '#FFFCF2'], [100, '#F6E6CC']]) + '" stroke="' + ln('#DDBE96', 0.32) + '" stroke-width="1.8"/>';
      s += '<path d="M8.6 26.6 Q7 25 9.4 23.6 L24 11 L38.6 23.6 Q41 25 39.4 26.6 Z" fill="' + p.lg([[0, '#FFC9D7'], [60, '#F9A2B8'], [100, '#EE85A2']]) + '" stroke="' + ln('#E07A96', 0.32) + '" stroke-width="1.8" stroke-linejoin="round"/>';
      s += '<path d="M32 18 V11.4 H36.6 V21.6" fill="#F9A2B8" stroke="' + ln('#E07A96', 0.32) + '" stroke-width="1.6"/>';
      s += '<rect x="19.6" y="21.6" width="8.8" height="8" rx="2.6" fill="' + p.lg([[0, '#E6F6FE'], [100, '#A9D8F1']]) + '" stroke="' + ln('#8CC2E2', 0.35) + '" stroke-width="1.5"/>';
      s += '<path d="M20.6 30 V33.4 Q20.6 36 24 36 Q27.4 36 27.4 33.4 V30 Z" fill="' + p.lg([[0, '#FFE8C6'], [100, '#F1B77C']]) + '" stroke="' + ln('#DDA05C', 0.3) + '" stroke-width="1.5"/>';
      s += flower(11, 38.4, 1.8, '#FFC0D0') + flower(38, 38, 1.6, '#FFE08A');
      s += '</g>';
      return s;
    },
    goods: function (p) {
      var s = '<g filter="' + p.ds(1, 1, 0.2) + '">';
      s += '<rect x="9" y="25" width="30" height="16" rx="4" fill="' + p.lg([[0, '#F3D4AC'], [60, '#D6A676'], [100, '#B68A5C']]) + '" stroke="' + ln('#A07044', 0.3) + '" stroke-width="1.8"/>';
      s += '<path d="M9 33 H39 M19 25 V41 M29 25 V41" stroke="' + ln('#A07044', 0.3) + '" stroke-width="1.5" opacity=".65"/>';
      s += '<g transform="translate(7.4,8.4) scale(.24)">' + good_tobacco(p) + '</g>';
      s += '<rect x="24.6" y="14" width="10" height="12" rx="3.4" fill="' + p.lg([[0, '#D8D4FF'], [100, '#8F8CF0']], 'h') + '" stroke="' + ln('#6E6AD2', 0.3) + '" stroke-width="1.6"/>';
      s += '<rect x="26.4" y="11.6" width="6.4" height="3.6" rx="1.6" fill="#F58AA2" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="1.3"/>';
      s += '<circle cx="15.6" cy="22.6" r="4.4" fill="' + p.rg([[0, '#FFD3C2'], [100, '#F08C7A']], '36%', '30%', '72%') + '" stroke="' + ln('#DE7460', 0.3) + '" stroke-width="1.5"/>';
      s += '<path d="M15.6 18.4 Q17 16 19 16.4" fill="none" stroke="' + ln('#74B25F', 0.3) + '" stroke-width="1.8" stroke-linecap="round"/>';
      s += '<path d="M33.6 12.4 C31.4 10.2 32.2 8.4 33.8 9 C35.4 8.4 36.2 10.2 33.6 12.4 Z" fill="#F58AA6"/>';
      s += '</g>';
      return s;
    }
  };
  function tabIcon(tab, size) {
    var p = P(size || 24, 48);
    var fn = TABS[tab] || TABS.players;
    return p.ax(size || 24, fn(p));
  }

  /* ==========================================================================
   * 7 个职业猫（圆形徽章 + 专属帽饰 + 角标）
   * ========================================================================== */
  function hatG(p, kind) {
    var s = '';
    if (kind === 'straw') {
      s += '<path d="M14 32 C16 12 34 4 50 4 C66 4 84 12 86 32 Z" fill="' + p.lg([[0, '#FFF2BE'], [100, '#EDBB58']]) + '" stroke="' + ln('#DFA63C', 0.32) + '" stroke-width="2.6"/>';
      s += '<ellipse cx="50" cy="32" rx="42" ry="11" fill="' + p.lg([[0, '#FFF0B4'], [100, '#E7B04A']]) + '" stroke="' + ln('#DFA63C', 0.32) + '" stroke-width="2.6"/>';
      s += '<path d="M17 31 C34 24 66 24 83 31 L83 36 C66 29 34 29 17 36 Z" fill="#F58AA2" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="2"/>';
    } else if (kind === 'crown') {
      s += '<path d="M24 34 L20 12 L35 23 L50 6 L65 23 L80 12 L76 34 Z" fill="' + p.lg([[0, '#FFF5C8'], [100, '#F3BE4E']]) + '" stroke="' + ln('#DDA43C', 0.32) + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<circle cx="50" cy="24" r="3.4" fill="#F58AA2" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="1.4"/><circle cx="31" cy="27" r="2.8" fill="#8FC6EC"/><circle cx="69" cy="27" r="2.8" fill="#8FC6EC"/>';
    } else if (kind === 'hard') {
      s += '<path d="M18 32 C18 14 32 5 50 5 C68 5 82 14 82 32 Z" fill="' + p.lg([[0, '#FFE2B8'], [100, '#F3AE5E']]) + '" stroke="' + ln('#D98E3C', 0.32) + '" stroke-width="2.6"/>';
      s += '<path d="M10 32 H90 Q92 39 84 39 H16 Q8 39 10 32 Z" fill="' + p.lg([[0, '#FFD9A4'], [100, '#E9A052']]) + '" stroke="' + ln('#D98E3C', 0.32) + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<path d="M50 6 V30" stroke="' + ln('#D98E3C', 0.25) + '" stroke-width="2.4"/><circle cx="50" cy="18" r="4" fill="#FFF3C0"/>';
    } else if (kind === 'chef') {
      var cf = p.lg([[0, '#FFFFFF'], [100, '#F3E6D4']]);
      var cl = ln('#DCC6A8', 0.35);
      s += '<circle cx="32" cy="18" r="13" fill="' + cf + '" stroke="' + cl + '" stroke-width="2.6"/>';
      s += '<circle cx="68" cy="18" r="13" fill="' + cf + '" stroke="' + cl + '" stroke-width="2.6"/>';
      s += '<circle cx="50" cy="11" r="15" fill="' + cf + '" stroke="' + cl + '" stroke-width="2.6"/>';
      s += '<path d="M26 30 H74 V37 Q74 43 66 43 H34 Q26 43 26 37 Z" fill="#FFFFFF" stroke="' + cl + '" stroke-width="2.6"/>';
      s += '<path d="M27 37 H73" stroke="#F58AA2" stroke-width="4" stroke-linecap="round"/>';
      s += '<ellipse cx="43" cy="8" rx="6" ry="2.6" fill="rgba(255,255,255,.9)"/>';
    } else if (kind === 'visor') {
      s += '<path d="M18 30 C18 12 34 4 50 4 C66 4 82 12 82 30 Z" fill="' + p.lg([[0, '#DDEEFF'], [100, '#8FC0E8']]) + '" stroke="' + ln('#6FA4CC', 0.32) + '" stroke-width="2.6"/>';
      s += '<path d="M18 30 H84 Q94 30 94 35 Q94 40 84 40 H22 Q14 40 14 35 Q14 30 18 30 Z" fill="' + p.lg([[0, '#B9DDF6'], [100, '#6FA8D4']]) + '" stroke="' + ln('#5E96C2', 0.32) + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<circle cx="50" cy="15" r="4.4" fill="#FFF3C0" stroke="' + ln('#E0B44C', 0.3) + '" stroke-width="1.8"/>';
    } else if (kind === 'sailor') {
      s += '<path d="M20 30 C20 12 34 4 50 4 C66 4 80 12 80 30 Z" fill="' + p.lg([[0, '#FFFFFF'], [100, '#EFE3D2']]) + '" stroke="' + ln('#D4BE9E', 0.35) + '" stroke-width="2.6"/>';
      s += '<path d="M18 30 H82 V38 Q82 44 74 44 H26 Q18 44 18 38 Z" fill="' + p.lg([[0, '#9BCDEB'], [100, '#5F9CC5']]) + '" stroke="' + ln('#4F8AB2', 0.32) + '" stroke-width="2.6"/>';
      s += '<path d="M50 22 V36 M42 28 H58 M41 32 Q42 38 50 38 Q58 38 59 32" fill="none" stroke="#FFF6DC" stroke-width="2.4" stroke-linecap="round"/>';
      s += '<circle cx="50" cy="5" r="4.4" fill="#F58AA2" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="1.8"/>';
    } else if (kind === 'miner') {
      s += '<path d="M18 32 C18 13 32 5 50 5 C68 5 82 13 82 32 Z" fill="' + p.lg([[0, '#FFF0B8'], [100, '#F0C055']]) + '" stroke="' + ln('#D9A23C', 0.32) + '" stroke-width="2.6"/>';
      s += '<path d="M10 32 H90 Q92 39 84 39 H16 Q8 39 10 32 Z" fill="' + p.lg([[0, '#FFE49A'], [100, '#E3B24A']]) + '" stroke="' + ln('#D9A23C', 0.32) + '" stroke-width="2.6" stroke-linejoin="round"/>';
      s += '<circle cx="50" cy="21" r="10" fill="' + p.rg([[0, '#FFFDF0'], [55, '#FFE894'], [100, '#F7C452']], '42%', '38%', '70%') + '" stroke="' + ln('#D9A23C', 0.32) + '" stroke-width="2.4"/>';
      s += '<circle cx="50" cy="21" r="4.4" fill="#FFFEF6"/>';
    }
    return s;
  }
  var ROLE_STYLE = {
    role_settler: { bg: ['#E6F5DA', '#B7DD9E', '#8FC274'], fur: C.furCream, hat: 'straw', mark: 'sprout' },
    role_mayor: { bg: ['#FFF5D6', '#FBDC8E', '#EFBE5A'], fur: C.furWhite, hat: 'crown', mark: 'crown' },
    role_builder: { bg: ['#FFEBDC', '#F9C19C', '#E99A6C'], fur: C.furOrange, hat: 'hard', mark: 'hammer' },
    role_craftsman: { bg: ['#FFE6ED', '#FBB9CB', '#EF8FA9'], fur: C.furPink, hat: 'chef', mark: 'bowl' },
    role_trader: { bg: ['#E4F4FE', '#A9D7F2', '#7CB9DD'], fur: C.furBlue, hat: 'visor', mark: 'coin' },
    role_captain: { bg: ['#EEE8FF', '#C6B4F1', '#9A82D6'], fur: C.furWhite, hat: 'sailor', mark: 'anchor' },
    role_prospector: { bg: ['#F8EFDF', '#E4CFAF', '#C5AC88'], fur: C.furCream, hat: 'miner', mark: 'pick' }
  };
  function roleMark(p, kind) {
    if (kind === 'sprout') {
      return '<path d="M50 86 V44" stroke="#5E9A52" stroke-width="9" stroke-linecap="round"/><path d="M50 52 C28 52 20 36 20 22 C40 22 50 34 50 52 Z" fill="#A6D98C" stroke="#6AA85C" stroke-width="6"/><path d="M50 60 C72 60 80 44 80 30 C60 30 50 42 50 60 Z" fill="#C0E6A2" stroke="#6AA85C" stroke-width="6"/>';
    }
    if (kind === 'crown') return '<path d="M16 74 L12 34 L32 50 L50 22 L68 50 L88 34 L84 74 Z" fill="#FBD268" stroke="#DDA43C" stroke-width="7" stroke-linejoin="round"/>';
    if (kind === 'hammer') return '<path d="M28 82 L64 46" stroke="#B9835A" stroke-width="13" stroke-linecap="round"/><path d="M44 30 L70 56 L84 42 L58 16 Z" fill="#C9D6E2" stroke="#8FA2B4" stroke-width="6" stroke-linejoin="round"/>';
    if (kind === 'bowl') return '<path d="M14 52 H86 Q84 84 50 84 Q16 84 14 52 Z" fill="#FFE0E8" stroke="#E07D98" stroke-width="7" stroke-linejoin="round"/><path d="M24 40 Q30 26 42 30 Q48 18 60 26 Q72 28 74 42" fill="#FFF6E2" stroke="#E0B88A" stroke-width="7" stroke-linecap="round"/>';
    if (kind === 'coin') return '<circle cx="50" cy="52" r="34" fill="#FBD268" stroke="#DDA43C" stroke-width="7"/><path d="M50 28 L58 45 L77 47 L63 60 L67 79 L50 70 L33 79 L37 60 L23 47 L42 45 Z" fill="#FFF8E0"/>';
    if (kind === 'anchor') return '<circle cx="50" cy="20" r="10" fill="none" stroke="#5F9CC5" stroke-width="8"/><path d="M50 30 V84 M28 46 H72 M20 64 Q24 90 50 90 Q76 90 80 64" fill="none" stroke="#5F9CC5" stroke-width="8" stroke-linecap="round"/>';
    return '<path d="M62 86 L34 40" stroke="#B9835A" stroke-width="11" stroke-linecap="round"/><path d="M30 14 Q52 16 66 40 Q48 48 34 42 Q28 28 30 14 Z" fill="#D8E2EC" stroke="#8FA2B4" stroke-width="6" stroke-linejoin="round"/>';
  }
  function roleIcon(role, size) {
    var st = ROLE_STYLE[role] || ROLE_STYLE.role_settler;
    var p = P(size || 36, 48);
    var b = '<g transform="scale(.48)">';
    b += '<g filter="' + p.ds(1.3, 1.3, 0.26) + '">';
    b += '<circle cx="50" cy="50" r="45" fill="' + p.lg([[0, st.bg[0]], [58, st.bg[1]], [100, st.bg[2]]]) + '" stroke="' + ln(st.bg[2], 0.28) + '" stroke-width="4.4"/>';
    b += '<circle cx="50" cy="50" r="39" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="3" stroke-dasharray="5 6"/>';
    b += '<ellipse cx="32" cy="24" rx="18" ry="9" fill="rgba(255,255,255,.42)" transform="rotate(-32 32 24)"/>';
    b += '<g transform="translate(15,19) scale(.7)">' + catHeadG(p, st.fur) + hatG(p, st.hat) + '</g>';
    b += '<circle cx="82" cy="82" r="17" fill="' + p.rg([[0, '#FFFDF6'], [100, '#F4E3C8']], '40%', '35%', '72%') + '" stroke="' + ln(st.bg[2], 0.3) + '" stroke-width="3.4"/>';
    b += '<g transform="translate(69.8,69.8) scale(.244)">' + roleMark(p, st.mark) + '</g>';
    b += '</g></g>';
    return p.ax(size || 36, b);
  }

  /* ==========================================================================
   * 场景装饰（云 / 太阳 / 棕榈）
   * ========================================================================== */
  var DECO = {
    cloud: function (p) { return cloudShape(p, 24, 27, 14); },
    sun: function (p) {
      var s = '', i, a;
      for (i = 0; i < 8; i++) {
        a = i * 45 * Math.PI / 180;
        s += '<path d="M' + (24 + Math.cos(a) * 15.6).toFixed(1) + ' ' + (24 + Math.sin(a) * 15.6).toFixed(1) + ' L' + (24 + Math.cos(a) * 21.4).toFixed(1) + ' ' + (24 + Math.sin(a) * 21.4).toFixed(1) + '" stroke="#FFD766" stroke-width="4.4" stroke-linecap="round"/>';
      }
      s += '<circle cx="24" cy="24" r="18" fill="#FFF3B8" opacity=".55"/>';
      s += '<circle cx="24" cy="24" r="13.6" fill="' + p.rg([[0, '#FFF8CF'], [55, '#FCDC78'], [100, '#F3BD4A']], '38%', '32%', '74%') + '" stroke="' + ln('#E5AA3E', 0.25) + '" stroke-width="2.4"/>';
      s += '<ellipse cx="19" cy="18.6" rx="5" ry="3" fill="rgba(255,255,255,.72)" transform="rotate(-30 19 18.6)"/>';
      return s;
    },
    palm: function (p) {
      var s = '';
      s += '<ellipse cx="26" cy="44" rx="15" ry="3.6" fill="#7FA85A" opacity=".3"/>';
      s += '<path d="M26 22 Q12 14 4 24 Q14 30 26 24 Z" fill="' + p.lg([[0, '#C6E79A'], [100, '#7FB768']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="2.2"/>';
      s += '<path d="M26 22 Q40 10 47 20 Q38 28 26 24 Z" fill="' + p.lg([[0, '#D3EFA8'], [100, '#88BE70']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="2.2"/>';
      s += '<path d="M26 22 Q30 8 22 3 Q18 12 24 24 Z" fill="' + p.lg([[0, '#DCF3B2'], [100, '#8FC476']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="2.2" stroke-linejoin="round"/>';
      s += '<path d="M26 24 Q38 28 42 40 Q32 34 24 26 Z" fill="' + p.lg([[0, '#BFE294'], [100, '#78B262']]) + '" stroke="' + ln('#6FA85C', 0.3) + '" stroke-width="2.2"/>';
      s += '<path d="M24 44 C23 36 23 28 26 21 L31 22 C29 29 30 37 31 44 Z" fill="' + p.lg([[0, '#E9C08E'], [100, '#B8855A']], 'h') + '" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="2.2" stroke-linejoin="round"/>';
      s += '<path d="M24.6 36 H30.4 M25.4 29 H29.8" stroke="' + ln('#A9794E', 0.3) + '" stroke-width="1.8" opacity=".7"/>';
      s += '<circle cx="27" cy="24" r="3.4" fill="#B9835A" stroke="' + ln('#8F5E3C', 0.3) + '" stroke-width="1.8"/><circle cx="32" cy="26" r="3" fill="#C58F62" stroke="' + ln('#8F5E3C', 0.3) + '" stroke-width="1.8"/>';
      return s;
    }
  };
  function deco(kind, size) {
    var p = P(size || 40, 48);
    var fn = DECO[kind] || DECO.cloud;
    return p.ax(size || 40, '<g filter="' + p.ds(1.1, 1.2, 0.2) + '">' + fn(p) + '</g>');
  }

  /* ==========================================================================
   * v5 概念图还原专用图形
   *   badgeStar / badgeFlower（顶栏两枚徽章）· flagMini（顶栏胶囊小旗）
   *   islandScene（岛屿面板整幅水彩场景，260×236 空间）
   *   handArt（底部手牌 3 张建筑大插画：chapel / market / workshop）
   * ========================================================================== */
  function badgeStar(size) {
    var p = P(size || 28, 48);
    var pink = p.rg([[0, '#FFE3EB'], [55, '#FBA6BC'], [100, '#EC7E9C']], '40%', '32%', '74%');
    var gold = p.rg([[0, '#FFF6CC'], [55, '#FBD264'], [100, '#E9AE42']], '40%', '32%', '72%');
    var b = '<g filter="' + p.ds(1.2, 1.2, 0.24) + '">';
    b += '<circle cx="24" cy="24" r="21" fill="' + pink + '" stroke="' + ln('#E27E9A', 0.34) + '" stroke-width="2.4"/>';
    b += '<circle cx="24" cy="24" r="17.4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-dasharray="2.4 2.8"/>';
    b += '<ellipse cx="16" cy="12.6" rx="6.4" ry="3.2" fill="rgba(255,255,255,.55)" transform="rotate(-32 16 12.6)"/>';
    b += '<path d="' + starShape(24, 24.6, 12.8, 6.2, 5) + '" fill="' + gold + '" stroke="' + ln('#DE9F34', 0.36) + '" stroke-width="2.2" stroke-linejoin="round"/>';
    b += '<path d="' + starShape(24, 24.6, 6.2, 3, 5) + '" fill="rgba(255,255,255,.35)"/>';
    b += '</g>';
    return p.ax(size || 28, b);
  }

  function badgeFlower(size) {
    var p = P(size || 28, 48);
    var petal = p.lg([[0, '#FFD0DD'], [55, '#F890AC'], [100, '#E2708F']]);
    var b = '<g filter="' + p.ds(1.2, 1.2, 0.24) + '">';
    var i, a, cx, cy;
    for (i = 0; i < 8; i++) {
      a = i * 45 * Math.PI / 180;
      cx = 24 + Math.cos(a) * 13.6; cy = 24 + Math.sin(a) * 13.6;
      b += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="7.2" ry="6.4" fill="' + petal + '" stroke="' + ln('#DE7492', 0.36) + '" stroke-width="2.1" transform="rotate(' + (i * 45) + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')"/>';
    }
    b += '<circle cx="24" cy="24" r="11.4" fill="' + p.rg([[0, '#FFFDF4'], [100, '#FCEBD2']], '40%', '34%', '72%') + '" stroke="' + ln('#E8B45A', 0.32) + '" stroke-width="2"/>';
    b += '<path d="' + starShape(24, 24.6, 8.6, 4.2, 5) + '" fill="' + p.rg([[0, '#FFE0E8'], [100, '#F58FA9']], '40%', '34%', '72%') + '" stroke="' + ln('#E07A96', 0.34) + '" stroke-width="1.6" stroke-linejoin="round"/>';
    b += '<ellipse cx="14.6" cy="11.4" rx="5" ry="2.6" fill="rgba(255,255,255,.55)" transform="rotate(-32 14.6 11.4)"/>';
    b += '</g>';
    return p.ax(size || 28, b);
  }

  function flagMini(size) {
    var p = P(size || 14, 48);
    var fl = p.lg([[0, '#FFC4D3'], [55, '#F890AC'], [100, '#E2708F']]);
    var b = '<g filter="' + p.ds(0.8, 0.8, 0.22) + '">';
    b += '<path d="M15 44 V12" stroke="' + ln('#C9A57F', 0.34) + '" stroke-width="4" stroke-linecap="round"/>';
    b += '<circle cx="15" cy="10" r="4.6" fill="' + p.rg([[0, '#FFF3C4'], [100, '#F3BE50']], '40%', '35%', '70%') + '" stroke="' + ln('#E5AA3E', 0.34) + '" stroke-width="2"/>';
    b += '<path d="M18 15 Q34 16 43 25 Q34 34 18 35 Z" fill="' + fl + '" stroke="' + ln('#E27E9A', 0.36) + '" stroke-width="2.4" stroke-linejoin="round"/>';
    b += '<path d="M21 20 Q30 22 36 25" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-linecap="round"/>';
    b += '</g>';
    return p.ax(size || 14, b);
  }

  /* ---------- 岛屿面板整幅场景（300×280 横幅：庄园页上半屏「农田 + 小镇」布局；xMidYMid slice 铺满不拉伸） ---------- */
  function islandScene() {
    var p = P(300, 280);
    var s = '';
    /* 海面浪花（四周边角，避开中央岛屿与底部船只） */
    s += '<g fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity=".72">';
    s += '<path d="M12 18 q7 -5 14 0"/><path d="M44 44 q7 -5 14 0"/><path d="M252 58 q7 -5 14 0"/>';
    s += '<path d="M4 86 q7 -5 14 0"/><path d="M282 108 q7 -5 14 0"/><path d="M4 148 q7 -5 14 0"/>';
    s += '<path d="M278 186 q7 -5 14 0"/><path d="M4 214 q7 -5 14 0"/><path d="M74 252 q7 -5 14 0"/>';
    s += '<path d="M148 266 q7 -5 14 0"/><path d="M262 258 q7 -5 14 0"/>';
    s += '<path d="M92 14 q5 -3.6 10 0"/><path d="M188 22 q5 -3.6 10 0"/><path d="M262 40 q5 -3.6 10 0"/>';
    s += '</g>';
    /* 海上光点 / 贝壳 / 浮叶 */
    s += '<g fill="#FFFFFF" opacity=".65"><circle cx="18" cy="62" r="2"/><circle cx="284" cy="74" r="2"/><circle cx="12" cy="182" r="1.8"/><circle cx="288" cy="150" r="1.8"/><circle cx="96" cy="262" r="1.6"/><circle cx="228" cy="34" r="1.6"/></g>';
    s += '<g opacity=".9"><ellipse cx="20" cy="232" rx="5.6" ry="3.4" fill="#FFE6C4" stroke="#DDBE96" stroke-width="1.4" transform="rotate(-28 20 232)"/><ellipse cx="286" cy="234" rx="5.2" ry="3.2" fill="#FFE0EA" stroke="#E5A8BA" stroke-width="1.4" transform="rotate(24 286 234)"/></g>';

    /* 岛屿：沙滩 + 草地（中心 (150,141)，约 244×182 的沙滩），12 格农田网格居中覆盖其上 */
    s += '<g transform="translate(150 141) scale(1.27 1.15) translate(-129 -112)">';
    var sand = p.lg([[0, '#FDEFCF'], [55, '#F8DFAE'], [100, '#EFCB92']]);
    s += '<path d="M128 33 C176 33 222 58 224 104 C226 144 196 180 152 187 C116 192 78 188 54 170 C34 155 30 126 34 98 C40 62 84 33 128 33 Z" fill="' + sand + '" stroke="' + ln('#DDB57C', 0.36) + '" stroke-width="2"/>';
    var grass = p.lg([[0, '#CDEC96'], [50, '#A8DA80'], [100, '#82C368']]);
    s += '<path d="M128 42 C170 42 208 62 212 100 C215 134 190 164 152 172 C118 178 82 174 62 158 C44 144 42 118 46 94 C52 64 88 42 128 42 Z" fill="' + grass + '" stroke="' + ln('#77B25E', 0.34) + '" stroke-width="2"/>';
    s += '<ellipse cx="96" cy="68" rx="28" ry="10" fill="rgba(255,255,255,.2)"/><ellipse cx="176" cy="156" rx="24" ry="8.6" fill="rgba(255,246,180,.2)"/>';
    s += '</g>';

    /* 岛缘灌木 / 小花 / 光点（避开中间 12 格田块） */
    s += softBush(p, 34, 110, 7, C.green) + softBush(p, 266, 108, 7, C.green) + softBush(p, 36, 172, 6, C.green) + softBush(p, 264, 170, 6, C.green);
    s += flower(48, 88, 3, '#FFB7C9') + flower(252, 86, 3, '#FFB7C9') + flower(50, 196, 2.6, '#FFFFFF') + flower(250, 194, 2.6, '#FFE08A') + flower(150, 60, 2.2, '#FFFFFF');
    s += sp(42, 134, 2, '#FFF3C0', 0.9) + sp(258, 130, 2, '#FFE0EA', 0.9) + sp(150, 214, 1.8, '#FFF3C0', 0.9) + sp(200, 62, 1.8, '#FFE0EA', 0.9);

    /* 棕榈（左右各一） */
    s += '<g transform="translate(12, 98) scale(.84)">' + DECO.palm(p) + '</g>';
    s += '<g transform="translate(288, 96) scale(-.84, .84)">' + DECO.palm(p) + '</g>';

    /* 船与码头（底部海面） */
    s += '<g transform="translate(12, 216) scale(.62)">' + ship_cargo(p) + '</g>';
    s += '<g transform="translate(112, 226) scale(.56)">' + ship_wharf(p) + '</g>';
    s += '<g transform="translate(222, 214) scale(.64)">' + ship_sail(p) + '</g>';

    /* 云 + 太阳 */
    s += cloudShape(p, 40, 30, 11);
    s += cloudShape(p, 118, 20, 7);
    s += '<g transform="translate(244, 6) scale(.78)">' + DECO.sun(p) + '</g>';
    return p.axvb(300, 280, s, 'scene-svg');
  }

  /* ---------- 底部手牌 3 张建筑大插画（100 空间） ---------- */
  function hand_chapel(p) {
    var s = '';
    var gold = p.rg([[0, '#FFF4C6'], [55, '#FBD264'], [100, '#E9AE42']], '40%', '32%', '72%');
    s += '<ellipse cx="50" cy="92" rx="40" ry="5.6" fill="#B98A62" opacity=".2"/>';
    s += softBush(p, 14, 84, 9, C.green) + softBush(p, 88, 86, 8, C.green);
    /* 烟囱 */
    s += '<rect x="66" y="24" width="10" height="26" rx="3.4" fill="' + p.lg([[0, '#FFF3E0'], [100, '#EBCDA8']]) + '" stroke="' + ln('#DDBE96', 0.4) + '" stroke-width="2.4"/>';
    s += '<rect x="63.6" y="20" width="14.8" height="6.4" rx="3.2" fill="#F890AC" stroke="' + ln('#E07A96', 0.36) + '" stroke-width="2"/>';
    /* 墙体 */
    s += '<path d="M22 88 V55 Q22 47 30 47 H70 Q78 47 78 55 V88 Z" fill="' + p.lg([[0, '#FFFCF2'], [100, '#F7E4C8']]) + '" stroke="' + ln('#DDBE96', 0.42) + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M27 60 V82" stroke="rgba(255,255,255,.7)" stroke-width="2.6" stroke-linecap="round"/>';
    /* 圆顶 */
    s += '<path d="M15 55 Q17 25 50 21 Q83 25 85 55 Z" fill="' + p.lg([[0, '#FFD3DF'], [55, '#F890AC'], [100, '#E47496']]) + '" stroke="' + ln('#DF7694', 0.4) + '" stroke-width="2.8" stroke-linejoin="round"/>';
    s += '<path d="M50 22 Q35 33 33 53 M50 22 Q65 33 67 53" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.2" stroke-linecap="round"/>';
    s += '<path d="M16 54 H84" stroke="#FFE2B0" stroke-width="5" stroke-linecap="round"/>';
    s += '<path d="M16 54 H84" stroke="' + ln('#E0A060', 0.3) + '" stroke-width="1.4" stroke-linecap="round" opacity=".5"/>';
    /* 顶饰 */
    s += '<circle cx="50" cy="15.6" r="5.4" fill="' + gold + '" stroke="' + ln('#DE9F34', 0.36) + '" stroke-width="2"/>';
    /* 圆窗 */
    s += '<circle cx="50" cy="60" r="9.6" fill="#FFF8E6" stroke="' + ln('#E5AA3E', 0.36) + '" stroke-width="2.4"/>';
    s += markGlyph(p, 'star', 50, 60, 0.125);
    /* 侧窗 */
    s += '<rect x="27" y="62" width="8.4" height="13" rx="4.2" fill="' + p.lg([[0, '#E6F5FE'], [100, '#A9D8F1']]) + '" stroke="' + ln('#8CC2E2', 0.42) + '" stroke-width="2"/>';
    s += '<rect x="64.6" y="62" width="8.4" height="13" rx="4.2" fill="' + p.lg([[0, '#E6F5FE'], [100, '#A9D8F1']]) + '" stroke="' + ln('#8CC2E2', 0.42) + '" stroke-width="2"/>';
    /* 门 */
    s += '<path d="M42 88 V75 Q42 68 50 68 Q58 68 58 75 V88 Z" fill="' + p.lg([[0, '#FFC2D3'], [100, '#EE86A2']]) + '" stroke="' + ln('#E07A96', 0.36) + '" stroke-width="2.4" stroke-linejoin="round"/>';
    s += '<circle cx="55" cy="78.6" r="1.8" fill="#FFF3C2" stroke="' + ln('#E07A96', 0.3) + '" stroke-width="0.9"/>';
    s += '<rect x="39" y="86" width="22" height="4.4" rx="2.2" fill="#F3DCBE" stroke="' + ln('#DDBE96', 0.4) + '" stroke-width="1.6"/>';
    /* 花 */
    s += flower(13, 91, 2.8, '#FFC0D0') + flower(89, 92, 2.4, '#FFE08A');
    return s;
  }
  function hand_market(p) {
    var s = '';
    var wood = p.lg([[0, '#F3D4AC'], [60, '#D6A676'], [100, '#B68A5C']]);
    var wl = ln('#A07044', 0.34);
    s += '<ellipse cx="50" cy="92" rx="40" ry="5.6" fill="#B98A62" opacity=".2"/>';
    s += softBush(p, 12, 84, 9, C.green) + softBush(p, 90, 86, 8, C.green);
    /* 立柱 */
    s += '<rect x="18" y="46" width="5.6" height="42" rx="2.8" fill="' + wood + '" stroke="' + wl + '" stroke-width="2"/>';
    s += '<rect x="76.4" y="46" width="5.6" height="42" rx="2.8" fill="' + wood + '" stroke="' + wl + '" stroke-width="2"/>';
    /* 柜台 */
    s += '<rect x="22" y="62" width="56" height="26" rx="5" fill="' + p.lg([[0, '#FFF7E6'], [100, '#F0D8B4']]) + '" stroke="' + ln('#D9B88C', 0.4) + '" stroke-width="2.4"/>';
    s += '<rect x="20" y="58" width="60" height="8" rx="4" fill="' + wood + '" stroke="' + wl + '" stroke-width="2.2"/>';
    /* 柜台上的货：水果箱 + 麻袋 */
    s += '<rect x="28" y="44" width="22" height="15" rx="3.6" fill="' + p.lg([[0, '#F5D8B0'], [100, '#D2A070']]) + '" stroke="' + wl + '" stroke-width="2"/>';
    s += '<circle cx="34" cy="47" r="4" fill="' + p.rg([[0, '#FFE0A8'], [100, '#F2A64C']], '38%', '32%', '72%') + '" stroke="' + ln('#E0903C', 0.3) + '" stroke-width="1.5"/>';
    s += '<circle cx="43" cy="46" r="4.2" fill="' + p.rg([[0, '#D6F0A8'], [100, '#8CC46A']], '38%', '32%', '72%') + '" stroke="' + ln('#74B25F', 0.3) + '" stroke-width="1.5"/>';
    s += '<circle cx="39" cy="53" r="3.8" fill="' + p.rg([[0, '#FFE9A0'], [100, '#F7C84E']], '38%', '32%', '72%') + '" stroke="' + ln('#E0A63C', 0.3) + '" stroke-width="1.5"/>';
    s += '<path d="M54 58 Q53 48 58 44 Q64 47 64 58 Z" fill="' + p.lg([[0, '#FBE7C4'], [100, '#E0BE90']]) + '" stroke="' + ln('#C9A272', 0.38) + '" stroke-width="2"/>';
    s += '<path d="M55 47 Q59 45 63 47" fill="none" stroke="' + ln('#C9A272', 0.38) + '" stroke-width="2"/>';
    /* 遮阳棚（蓝白条纹） */
    var cid = p.id('clip');
    s += '<clipPath id="' + cid + '"><path d="M13 30 Q50 22 87 30 L85 48 Q50 42 15 48 Z"/></clipPath>';
    s += '<g clip-path="url(#' + cid + ')"><rect x="10" y="20" width="80" height="34" fill="#FFFFFF"/>';
    var i;
    for (i = 0; i < 5; i++) s += '<rect x="' + (13 + i * 15) + '" y="20" width="8" height="34" fill="' + p.lg([[0, '#A9D8F4'], [100, '#6FAAD8']]) + '"/>';
    s += '</g>';
    s += '<path d="M13 30 Q50 22 87 30 L85 48 Q50 42 15 48 Z" fill="none" stroke="' + ln('#6FA8D4', 0.4) + '" stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M16 33 Q50 26 84 33" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.4" stroke-linecap="round"/>';
    /* 扇贝边 */
    s += '<path d="M15 48 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 10 -1" fill="none" stroke="' + ln('#6FA8D4', 0.4) + '" stroke-width="2.4" stroke-linecap="round"/>';
    /* 星星招牌 */
    s += '<path d="' + starShape(80, 27, 9.6, 4.8, 5) + '" fill="' + p.rg([[0, '#FFF4C0'], [100, '#F7C44E']], '40%', '34%', '72%') + '" stroke="' + ln('#E0A63C', 0.36) + '" stroke-width="2" stroke-linejoin="round"/>';
    /* 花与星点 */
    s += flower(14, 91, 2.8, '#FFC0D0') + flower(88, 92, 2.4, '#FFE08A');
    return s;
  }
  function hand_workshop(p) {
    var s = '';
    var gold = p.rg([[0, '#FFF4C6'], [55, '#FBD264'], [100, '#E9AE42']], '40%', '32%', '72%');
    s += '<ellipse cx="50" cy="92" rx="40" ry="5.6" fill="#B98A62" opacity=".2"/>';
    s += softBush(p, 12, 84, 9, C.green) + softBush(p, 90, 86, 8, C.green);
    /* 旗 */
    s += '<path d="M64 22 V8" stroke="' + ln('#C9A57F', 0.34) + '" stroke-width="3" stroke-linecap="round"/>';
    s += '<path d="M65 9 Q76 10 82 15 Q75 20 65 20 Z" fill="#F890AC" stroke="' + ln('#E07A96', 0.36) + '" stroke-width="1.8" stroke-linejoin="round"/>';
    /* 墙体 */
    s += '<path d="M24 88 V56 Q24 48 32 48 H68 Q76 48 76 56 V88 Z" fill="' + p.lg([[0, '#FFFCF2'], [100, '#F7E4C8']]) + '" stroke="' + ln('#DDBE96', 0.42) + '" stroke-width="2.6" stroke-linejoin="round"/>';
    /* 黄色屋顶 */
    s += '<path d="M13 55 Q11 50 17 48 L50 20 L83 48 Q89 50 87 55 Z" fill="' + p.lg([[0, '#FFE79A'], [55, '#FBCF5E'], [100, '#E3A93A']]) + '" stroke="' + ln('#DDA236', 0.4) + '" stroke-width="2.8" stroke-linejoin="round"/>';
    s += '<path d="M22 46 L50 23 L78 46" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M14 54 H86" stroke="#FFE9B0" stroke-width="4.4" stroke-linecap="round"/>';
    s += '<circle cx="50" cy="18.6" r="4.6" fill="' + gold + '" stroke="' + ln('#DE9F34', 0.36) + '" stroke-width="1.8"/>';
    /* 齿轮（墙面中央） */
    s += markGlyph(p, 'gear', 50, 62, 0.27);
    /* 门 */
    s += '<path d="M43 88 V76 Q43 69 50 69 Q57 69 57 76 V88 Z" fill="' + p.lg([[0, '#EBC398'], [100, '#C08F60']]) + '" stroke="' + ln('#A9794E', 0.36) + '" stroke-width="2.4" stroke-linejoin="round"/>';
    s += '<circle cx="54" cy="79" r="1.7" fill="#FFF3C2"/>';
    /* 两侧木桶 */
    s += barrel(p, 17, 82, 8.4) + barrel(p, 83, 82, 8.4);
    s += flower(13, 91, 2.8, '#FFC0D0') + flower(90, 92, 2.4, '#FFE08A');
    return s;
  }
  var HAND_ART = { chapel: hand_chapel, market: hand_market, workshop: hand_workshop };
  function handArt(kind, size) {
    var p = P(size || 84, 100);
    var fn = HAND_ART[kind] || HAND_ART.chapel;
    var b = '<g transform="scale(1)" filter="' + p.ds(1.3, 1.3, 0.22) + '">' + fn(p) + '</g>';
    return p.ax(size || 84, b, 100);
  }

  /* 结果缓存：同参数图标只生成一次（每次渲染会重建整屏 DOM，避免重复拼接大段 SVG） */
  var CACHE = {};
  function cached(name, fn) {
    return function (a, b) {
      var k = name + '|' + a + '|' + (b == null ? '' : b);
      if (!(k in CACHE)) CACHE[k] = fn(a, b);
      return CACHE[k];
    };
  }
  root.Art = {
    logo: cached('logo', logo), mascot: cached('mascot', mascot), icon: cached('icon', icon),
    tabIcon: cached('tabIcon', tabIcon), roleIcon: cached('roleIcon', roleIcon), catFace: cached('catFace', catFace),
    tileIcon: cached('tileIcon', tileIcon), buildingIcon: cached('buildingIcon', buildingIcon),
    goodIcon: cached('goodIcon', goodIcon), shipIcon: cached('shipIcon', shipIcon),
    miscIcon: cached('miscIcon', miscIcon), deco: cached('deco', deco), townIcon: cached('townIcon', townIcon),
    badgeStar: cached('badgeStar', badgeStar), badgeFlower: cached('badgeFlower', badgeFlower),
    flagMini: cached('flagMini', flagMini), islandScene: cached('islandScene', islandScene),
    handArt: cached('handArt', handArt)
  };
}(__artRoot));
export const Art: any = __artRoot.Art;
export type ArtFn = (a?: any, b?: any) => string;
