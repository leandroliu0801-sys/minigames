// @ts-nocheck
/* 经典桌面风格图形库（新大陆总督 · 仿原版航海殖民版画/羊皮纸/黄铜/木雕质感；纯内联 SVG，无 emoji） */
const __classicRoot: any = {};
(function (root) {
  'use strict';

  var UID = 0;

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

  /* Classic Puerto Rico Tabletop Palette */
  var K = {
    ink: '#2C1E12',
    inkSoft: '#4E3520',
    parch: ['#FAF3E2', '#EFE1C0', '#DAC596'],
    brass: ['#F3DA8D', '#C99B3B', '#8A6218'],
    gold: ['#FCE9A6', '#D9A732', '#9B6F14'],
    mahog: ['#7D4D2E', '#57331D', '#371E10'],
    wood: ['#C99765', '#9A693D', '#6B4323'],
    crimson: ['#CE5E4E', '#9B3024', '#6A1B13'],
    sea: ['#3D8394', '#235E6D', '#143944'],
    teal: ['#73AAB5', '#427E8C', '#24525D'],
    olive: ['#86AC5E', '#527837', '#334E21'],
    plum: ['#9B72AC', '#664376', '#3F254B'],
    stone: ['#D6D1C6', '#A7A194', '#726C61'],
    corn: ['#F5D770', '#D4A12A', '#9A6F10'],
    indigo: ['#5C8EC4', '#2B5B8C', '#18375A'],
    sugar: ['#FFFFFF', '#EBE6DC', '#B8B09F'],
    tobacco: ['#B88456', '#8A5830', '#583519'],
    coffee: ['#7A5038', '#4A2B1C', '#2B160C'],
    terracotta: ['#D68252', '#A8562A', '#733415'],
    // Player seat colors (dignified heraldic wax tones)
    seats: [
      ['#C85546', '#9B3024', '#6A1B13'],
      ['#4A7DA8', '#2A557A', '#18344E'],
      ['#6E984B', '#4B722E', '#2F4A1A'],
      ['#C99A3B', '#9E7322', '#6B4A10']
    ]
  };

  function P(size, vb) {
    var u = 'c' + (++UID), defs = '', n = 0;
    function id(k) { return u + k + (++n); }
    function stops(a) {
      var s = '';
      for (var i = 0; i < a.length; i++) {
        s += '<stop offset="' + a[i][0] + '%" stop-color="' + a[i][1] + '"' + (a[i][2] != null ? ' stop-opacity="' + a[i][2] + '"' : '') + '/>';
      }
      return s;
    }
    return {
      id: id,
      lg: function (st, dir) {
        var g = id('g'), x1 = '0%', y1 = '0%', x2 = '0%', y2 = '100%';
        if (dir === 'h') { x1 = '0%'; y1 = '0%'; x2 = '100%'; y2 = '0%'; }
        else if (dir === 'd') { x1 = '0%'; y1 = '0%'; x2 = '100%'; y2 = '100%'; }
        else if (dir && dir.length === 4) { x1 = dir[0]; y1 = dir[1]; x2 = dir[2]; y2 = dir[3]; }
        defs += '<linearGradient id="' + g + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + stops(st) + '</linearGradient>';
        return 'url(#' + g + ')';
      },
      rg: function (st, cx, cy, r, fx, fy) {
        var g = id('r');
        defs += '<radialGradient id="' + g + '" cx="' + (cx || '50%') + '" cy="' + (cy || '50%') + '" r="' + (r || '60%') + '" fx="' + (fx || cx || '50%') + '" fy="' + (fy || cy || '50%') + '">' + stops(st) + '</radialGradient>';
        return 'url(#' + g + ')';
      },
      ds: function (dy, std, op, col) {
        var f = id('f');
        defs += '<filter id="' + f + '" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="' + (dy == null ? 1.4 : dy) + '" stdDeviation="' + (std == null ? 1.1 : std) + '" flood-color="' + (col || '#2C1E12') + '" flood-opacity="' + (op == null ? 0.30 : op) + '"/></filter>';
        return 'url(#' + f + ')';
      },
      ax: function (w, body, box) {
        var v = box || vb || 48;
        return '<svg class="ic-svg" xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + w + '" viewBox="0 0 ' + v + ' ' + v + '" aria-hidden="true" focusable="false"><defs>' + defs + '</defs>' + body + '</svg>';
      },
      axvb: function (vw, vh, body, cls) {
        return '<svg class="' + (cls || 'ic-svg') + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vw + ' ' + vh + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>' + defs + '</defs>' + body + '</svg>';
      }
    };
  }

  /* ---------- 辅助：木桶 ---------- */
  function barrel(p, col, emblem) {
    var bodyG = p.lg([[0, col[0]], [35, col[1]], [80, col[2]], [100, mix(col[2], '#180E06', 0.35)]], 'h');
    var topG = p.rg([[0, mix(col[0], '#FFFFFF', 0.35)], [100, col[1]]], '42%', '40%', '70%');
    var hoop = p.lg([[0, '#808488'], [45, '#52565A'], [100, '#2C2F32']], 'h');
    var s = '<ellipse cx="24" cy="40.5" rx="12.5" ry="3.6" fill="#2C1E12" opacity=".24"/>';
    s += '<path d="M13 14 C9 20 9 30 13 38 C17 41.2 31 41.2 35 38 C39 30 39 20 35 14 Z" fill="' + bodyG + '" stroke="' + K.ink + '" stroke-width="1.5"/>';
    // staves
    s += '<path d="M18.5 16 C16.5 23 16.5 31 18.5 39.2 M24 16.6 V39.8 M29.5 16 C31.5 23 31.5 31 29.5 39.2" stroke="' + K.ink + '" stroke-width="0.7" opacity=".32" fill="none"/>';
    // iron hoops
    s += '<path d="M10.8 20.5 Q24 23.4 37.2 20.5 L37.5 22.8 Q24 25.8 10.5 22.8 Z" fill="' + hoop + '" stroke="' + K.ink + '" stroke-width=".6"/>';
    s += '<path d="M10.8 31.8 Q24 34.8 37.2 31.8 L36.8 34.2 Q24 37.2 11.2 34.2 Z" fill="' + hoop + '" stroke="' + K.ink + '" stroke-width=".6"/>';
    // top lid
    s += '<ellipse cx="24" cy="14" rx="11.2" ry="4.4" fill="' + topG + '" stroke="' + K.ink + '" stroke-width="1.4"/>';
    s += '<ellipse cx="24" cy="14" rx="8.8" ry="3.1" fill="none" stroke="' + K.ink + '" stroke-width=".6" opacity=".45"/>';
    if (emblem) s += emblem;
    // specular highlight
    s += '<path d="M15.4 17.5 C13.5 23 13.5 29 15.2 35.5" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".26" fill="none"/>';
    return s;
  }

  /* ---------- 5 种货物 ---------- */
  function goodIcon(id, size) {
    var p = P(size || 48, 48);
    var s = '';
    if (id === 'good_corn') {
      // golden corn cob inside wooden barrel
      var cob = '<g transform="translate(24,13) rotate(-14)">'
        + '<path d="M-4.5 -8 C-4.8 -12.5 4.8 -12.5 4.5 -8 L3.8 1.5 H-3.8 Z" fill="' + K.corn[0] + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M-2.2 -9 V1 M0 -10 V1 M2.2 -9 V1 M-4 -6 H4 M-4.2 -3 H4.2" stroke="' + K.corn[2] + '" stroke-width=".6" opacity=".65"/>'
        + '<path d="M-4.5 1 C-7 -1 -8.5 -5 -6 -8 C-4.5 -5 -3.5 -2 -3 1 Z" fill="' + K.olive[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<path d="M4.5 1 C7 -1 8.5 -5 6 -8 C4.5 -5 3.5 -2 3 1 Z" fill="' + K.olive[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '</g>';
      s = barrel(p, K.corn, cob);
    } else if (id === 'good_indigo') {
      var dye = '<ellipse cx="24" cy="14" rx="7.6" ry="2.4" fill="' + K.indigo[2] + '"/>'
        + '<path d="M18 14 C19 9 23 7 24 4.5 C25.5 7 29.5 9 30 14" fill="' + p.rg([[0, '#85B3E3'], [100, K.indigo[1]]], '40%', '35%', '75%') + '" stroke="' + K.ink + '" stroke-width="1.1"/>';
      s = barrel(p, K.indigo, dye);
    } else if (id === 'good_sugar') {
      var heap = '<path d="M15.5 14 Q24 3 32.5 14 Z" fill="' + p.lg([[0, '#FFFFFF'], [100, '#DFD8CA']]) + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<circle cx="21" cy="10.5" r=".9" fill="#FFFFFF"/><circle cx="25.5" cy="9" r=".8" fill="#FFFFFF"/><circle cx="23.5" cy="12" r=".7" fill="#C9C0AF"/>';
      s = barrel(p, K.sugar, heap);
    } else if (id === 'good_tobacco') {
      var leaf = '<g transform="translate(24,13)">'
        + '<path d="M-8 0 C-7 -5.5 -2 -9 0 -9 C2 -9 7 -5.5 8 0 C4 1 -4 1 -8 0 Z" fill="' + K.tobacco[0] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<path d="M0 -8.5 V0.5 M-4 -4.2 L0 -2 M4 -4.2 L0 -2" stroke="' + K.ink + '" stroke-width=".65" opacity=".55" fill="none"/>'
        + '</g>';
      s = barrel(p, K.tobacco, leaf);
    } else {
      var beans = '<g transform="translate(24,13)">'
        + '<ellipse cx="-3.8" cy="-1.2" rx="3.4" ry="2.3" transform="rotate(-24 -3.8 -1.2)" fill="' + K.coffee[0] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<path d="M-6.4 -1.2 Q-3.8 -1.8 -1.2 -1.2" transform="rotate(-24 -3.8 -1.2)" stroke="' + K.ink + '" stroke-width=".65" fill="none"/>'
        + '<ellipse cx="3.8" cy="-1.4" rx="3.4" ry="2.3" transform="rotate(20 3.8 -1.4)" fill="' + K.coffee[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<path d="M1.2 -1.4 Q3.8 -0.8 6.4 -1.4" transform="rotate(20 3.8 -1.4)" stroke="' + K.ink + '" stroke-width=".65" fill="none"/>'
        + '</g>';
      s = barrel(p, K.coffee, beans);
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 6 种种植园 / 采石场 ---------- */
  function tileIcon(id, size) {
    var p = P(size || 48, 48);
    var bg = K.parch;
    var s = '';
    if (id === 'quarry') {
      var qBg = p.lg([[0, '#EAE6DC'], [100, '#BFB9AB']]);
      s = '<rect x="3" y="3" width="42" height="42" rx="6" fill="' + qBg + '" stroke="' + K.mahog[1] + '" stroke-width="2"/>'
        + '<rect x="5.5" y="5.5" width="37" height="37" rx="4" fill="none" stroke="' + K.brass[1] + '" stroke-width=".8" opacity=".6"/>'
        // terraced quarry blocks
        + '<path d="M8 36 L14 20 L28 16 L39 24 L40 36 Z" fill="' + p.lg([[0, '#9E9A90'], [100, '#6B675E']]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<path d="M14 20 L20 26 L32 23 L39 24" fill="none" stroke="' + K.ink + '" stroke-width="1" opacity=".55"/>'
        + '<path d="M16 16 L26 11 L35 16 L26 20 Z" fill="#D5D0C5" stroke="' + K.ink + '" stroke-width="1.1"/>'
        // cut ashlar block foreground
        + '<path d="M12 31 L20 28 L27 31 L27 38 L20 40 L12 37 Z" fill="#E3DFD4" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M20 28 V40 M12 31 L20 34 L27 31" stroke="' + K.ink + '" stroke-width=".8" opacity=".5" fill="none"/>'
        // pickaxe accent
        + '<path d="M30 35 L38 27" stroke="' + K.wood[2] + '" stroke-width="2" stroke-linecap="round"/>'
        + '<path d="M34 25 Q38.5 25.5 40.5 30" stroke="#4D5156" stroke-width="2.2" stroke-linecap="round" fill="none"/>';
      return p.ax(size || 48, s, 48);
    }

    var map = {
      plant_corn: ['#F7E9B8', '#DEC16C', K.corn],
      plant_indigo: ['#DAE6F2', '#9DB7D4', K.indigo],
      plant_sugar: ['#E9EEDB', '#BAC88B', K.olive],
      plant_tobacco: ['#EFE0D0', '#CCA67B', K.tobacco],
      plant_coffee: ['#E8DBD2', '#BDA08B', K.coffee]
    };
    var cfg = map[id] || map.plant_corn;
    s = '<rect x="3" y="3" width="42" height="42" rx="6" fill="' + p.lg([[0, cfg[0]], [100, cfg[1]]]) + '" stroke="' + K.mahog[1] + '" stroke-width="2"/>'
      + '<rect x="5.5" y="5.5" width="37" height="37" rx="4" fill="none" stroke="' + K.brass[1] + '" stroke-width=".8" opacity=".6"/>';
    // soil furrows
    s += '<path d="M7 33 Q24 29 41 33 M7 38 Q24 34 41 38" stroke="' + K.wood[2] + '" stroke-width="1.2" opacity=".32" fill="none"/>';

    if (id === 'plant_corn') {
      for (var i = 0; i < 3; i++) {
        var cx = 14 + i * 10;
        s += '<path d="M' + cx + ' 37 V14" stroke="' + K.olive[2] + '" stroke-width="2.1" stroke-linecap="round"/>';
        s += '<path d="M' + cx + ' 26 C' + (cx - 6) + ' 23 ' + (cx - 7) + ' 18 ' + (cx - 3) + ' 17 M' + cx + ' 29 C' + (cx + 6) + ' 26 ' + (cx + 7) + ' 21 ' + (cx + 3) + ' 20" stroke="' + K.olive[1] + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
        s += '<ellipse cx="' + (cx + 1.5) + '" cy="18.5" rx="2.7" ry="5.5" fill="' + K.corn[1] + '" stroke="' + K.ink + '" stroke-width=".9"/>';
        s += '<circle cx="' + (cx + 0.9) + '" cy="16.5" r=".7" fill="' + K.corn[0] + '"/>';
      }
    } else if (id === 'plant_indigo') {
      for (var j = 0; j < 3; j++) {
        var ix = 13 + j * 11;
        s += '<path d="M' + ix + ' 36 C' + (ix - 4) + ' 28 ' + (ix - 2) + ' 20 ' + ix + ' 14" stroke="' + K.olive[2] + '" stroke-width="1.8" fill="none"/>';
        s += '<ellipse cx="' + (ix - 3.5) + '" cy="23" rx="3" ry="1.8" transform="rotate(-25 ' + (ix - 3.5) + ' 23)" fill="' + K.indigo[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
        s += '<ellipse cx="' + (ix + 3.2) + '" cy="20" rx="3" ry="1.8" transform="rotate(20 ' + (ix + 3.2) + ' 20)" fill="' + K.indigo[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
        s += '<circle cx="' + ix + '" cy="14" r="3" fill="' + K.indigo[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
        s += '<circle cx="' + (ix - 1) + '" cy="13" r=".9" fill="#9BC3EC"/>';
      }
    } else if (id === 'plant_sugar') {
      for (var k = 0; k < 4; k++) {
        var sx = 12 + k * 8;
        s += '<path d="M' + sx + ' 38 L' + (sx + 2) + ' 11" stroke="' + K.olive[0] + '" stroke-width="3.2" stroke-linecap="round"/>';
        s += '<path d="M' + sx + ' 38 L' + (sx + 2) + ' 11" stroke="' + K.ink + '" stroke-width=".7" fill="none"/>';
        s += '<path d="M' + (sx - 1.5) + ' 20 H' + (sx + 2.5) + ' M' + (sx - 1.8) + ' 28 H' + (sx + 2.2) + '" stroke="' + K.olive[2] + '" stroke-width="1"/>';
        s += '<path d="M' + (sx + 2) + ' 12 C' + (sx + 6) + ' 9 ' + (sx + 7) + ' 12 ' + (sx + 5) + ' 14" stroke="' + K.olive[1] + '" stroke-width="1.3" fill="none"/>';
      }
    } else if (id === 'plant_tobacco') {
      s += '<g transform="translate(24,25)">'
        + '<path d="M0 13 C-10 10 -14 0 -10 -11 C-4 -8 -1 -1 0 13 Z" fill="' + K.tobacco[1] + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M0 13 C10 10 14 0 10 -11 C4 -8 1 -1 0 13 Z" fill="' + K.tobacco[0] + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M0 13 C-6 2 -5 -10 0 -15 C5 -10 6 2 0 13 Z" fill="' + mix(K.olive[1], K.tobacco[0], 0.45) + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M0 -13 V12" stroke="' + K.ink + '" stroke-width=".8" opacity=".45"/>'
        + '</g>';
    } else {
      // coffee bush with cherries
      s += '<ellipse cx="24" cy="25" rx="13" ry="10.5" fill="' + K.olive[1] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<ellipse cx="21" cy="22" rx="8" ry="6" fill="' + K.olive[0] + '" opacity=".65"/>'
        + '<circle cx="17" cy="22" r="2.6" fill="' + K.crimson[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<circle cx="24" cy="18" r="2.7" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<circle cx="30" cy="23" r="2.5" fill="' + K.crimson[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<circle cx="22" cy="28" r="2.5" fill="' + K.coffee[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<circle cx="28" cy="29" r="2.3" fill="' + K.coffee[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 23 座建筑 ---------- */
  function buildingIcon(id, size) {
    var p = P(size || 48, 48);
    var isProd = /^bld_(small_indigo|small_sugar|indigo|sugar|tobacco|coffee)$/.test(id);
    var isLarge = /^bld_(guild_hall|residence|fortress|customs_house|city_hall)$/.test(id);
    var bgTop = isProd ? '#EAF0DF' : isLarge ? '#F7EBD5' : '#EFE7F3';
    var bgBot = isProd ? '#CFDDBB' : isLarge ? '#E5CEA3' : '#DAC9E2';
    var frame = isProd ? K.olive[1] : isLarge ? K.brass[2] : K.plum[1];
    var roof = isProd ? K.terracotta : isLarge ? K.crimson : K.plum;
    var wall = isLarge ? '#F2E5C9' : '#ECE3CE';

    if (id === 'bld_small_indigo' || id === 'bld_indigo') roof = K.indigo;
    else if (id === 'bld_small_sugar' || id === 'bld_sugar') roof = ['#D9D2C4', '#A7A091', '#6E685C'];
    else if (id === 'bld_tobacco') roof = K.tobacco;
    else if (id === 'bld_coffee') roof = K.coffee;

    var s = '<rect x="3" y="3" width="42" height="42" rx="6" fill="' + p.lg([[0, bgTop], [100, bgBot]]) + '" stroke="' + frame + '" stroke-width="2"/>'
      + '<rect x="5.5" y="5.5" width="37" height="37" rx="4" fill="none" stroke="' + K.brass[1] + '" stroke-width=".7" opacity=".55"/>'
      // ground shadow
      + '<ellipse cx="24" cy="39" rx="15" ry="2.8" fill="' + K.ink + '" opacity=".18"/>';

    if (isProd) {
      var wide = !/^bld_small_/.test(id);
      if (wide) {
        // Large factory with tall smokestack & gable roof
        s += '<rect x="30" y="10" width="5.5" height="16" fill="' + K.stone[1] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
          + '<rect x="29" y="9" width="7.5" height="2.4" fill="' + K.inkSoft + '"/>'
          + '<path d="M32.5 8 Q35 5.5 38 6.5" stroke="#8C867B" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".65"/>'
          + '<rect x="9" y="21" width="26" height="17" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
          + '<polygon points="7,22 22,12 37,22" fill="' + p.lg([[0, roof[0]], [100, roof[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
          + '<rect x="14" y="27" width="6" height="11" rx="3" fill="' + K.mahog[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
          + '<rect x="23" y="25" width="4.5" height="4.5" fill="' + K.inkSoft + '" stroke="' + K.brass[1] + '" stroke-width=".7"/>'
          + '<rect x="29" y="25" width="4.5" height="4.5" fill="' + K.inkSoft + '" stroke="' + K.brass[1] + '" stroke-width=".7"/>';
      } else {
        // Small cottage workshop
        s += '<rect x="13" y="23" width="22" height="15" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
          + '<polygon points="10,24 24,13 38,24" fill="' + p.lg([[0, roof[0]], [100, roof[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
          + '<rect x="21" y="28" width="6" height="10" rx="2.5" fill="' + K.mahog[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
          + '<rect x="15.5" y="27" width="3.8" height="3.8" fill="' + K.corn[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>'
          + '<rect x="28.7" y="27" width="3.8" height="3.8" fill="' + K.corn[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>';
      }
      // small crop badge
      s += '<circle cx="38" cy="11" r="4.2" fill="' + roof[1] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else if (id === 'bld_fortress') {
      // Star fortress bastion
      s += '<rect x="10" y="19" width="28" height="19" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<path d="M10 19 V14 H14 V17 H18 V14 H22 V17 H26 V14 H30 V17 H34 V14 H38 V19 Z" fill="' + K.stone[1] + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<rect x="20" y="27" width="8" height="11" rx="4" fill="' + K.mahog[2] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<rect x="13" y="22" width="4" height="6" rx="1" fill="' + K.inkSoft + '"/>'
        + '<rect x="31" y="22" width="4" height="6" rx="1" fill="' + K.inkSoft + '"/>'
        + '<path d="M24 14 V8" stroke="' + K.ink + '" stroke-width="1.4"/>'
        + '<polygon points="24,8 32,10.5 24,13" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width=".7"/>';
    } else if (id === 'bld_city_hall' || id === 'bld_guild_hall' || id === 'bld_customs_house') {
      // Neoclassical colonnaded palace
      s += '<rect x="8" y="20" width="32" height="18" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<polygon points="6,20 24,10 42,20" fill="' + p.lg([[0, roof[0]], [100, roof[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<rect x="11" y="21" width="3.2" height="15" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<rect x="18.5" y="21" width="3.2" height="15" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<rect x="26.3" y="21" width="3.2" height="15" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<rect x="33.8" y="21" width="3.2" height="15" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<rect x="7" y="36" width="34" height="3" fill="' + K.brass[1] + '" stroke="' + K.ink + '" stroke-width=".9"/>'
        + '<circle cx="24" cy="15.5" r="2.3" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
    } else if (id === 'bld_residence') {
      // Colonial governor's villa with courtyard
      s += '<rect x="9" y="21" width="30" height="17" fill="#F6E9CE" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<polygon points="7,21 24,11 41,21" fill="' + p.lg([[0, K.crimson[0]], [100, K.crimson[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<rect x="18" y="25" width="12" height="13" rx="6" fill="' + K.mahog[1] + '" stroke="' + K.brass[1] + '" stroke-width="1.1"/>'
        + '<rect x="12" y="25" width="4" height="6" rx="1" fill="' + K.sea[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>'
        + '<rect x="32" y="25" width="4" height="6" rx="1" fill="' + K.sea[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>'
        + '<path d="M9 21 H39" stroke="' + K.brass[0] + '" stroke-width="1.2"/>';
    } else if (id === 'bld_harbor' || id === 'bld_wharf') {
      // Coastal pier + wooden warehouse
      s += '<rect x="6" y="32" width="36" height="8" rx="1" fill="' + p.lg([[0, K.sea[0]], [100, K.sea[2]]]) + '"/>'
        + '<rect x="9" y="27" width="30" height="6" fill="' + K.wood[1] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<rect x="12" y="33" width="3" height="6" fill="' + K.mahog[2] + '"/>'
        + '<rect x="22.5" y="33" width="3" height="6" fill="' + K.mahog[2] + '"/>'
        + '<rect x="33" y="33" width="3" height="6" fill="' + K.mahog[2] + '"/>'
        + '<rect x="12" y="16" width="14" height="11" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<polygon points="10,16 19,10 28,16" fill="' + p.lg([[0, roof[0]], [100, roof[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        // harbor crane
        + '<path d="M31 27 V14 L38 18" stroke="' + K.mahog[1] + '" stroke-width="2" fill="none" stroke-linecap="round"/>'
        + '<path d="M37 18 V24" stroke="' + K.ink + '" stroke-width="1" stroke-dasharray="2,1"/>'
        + '<rect x="34.5" y="23.5" width="5" height="3.5" fill="' + K.corn[1] + '" stroke="' + K.ink + '" stroke-width=".7"/>';
    } else if (id === 'bld_university') {
      // Domed university clocktower
      s += '<path d="M15 21 C15 11 33 11 33 21 Z" fill="' + p.lg([[0, K.plum[0]], [100, K.plum[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<path d="M24 11 V7" stroke="' + K.brass[1] + '" stroke-width="1.6"/>'
        + '<circle cx="24" cy="7" r="1.8" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>'
        + '<rect x="10" y="21" width="28" height="17" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<rect x="20" y="28" width="8" height="10" rx="4" fill="' + K.mahog[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<circle cx="24" cy="24" r="2.6" fill="' + K.parch[0] + '" stroke="' + K.brass[2] + '" stroke-width="1"/>';
    } else if (id === 'bld_factory') {
      // Industrial gear factory
      s += '<rect x="10" y="20" width="28" height="18" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<path d="M10 20 L17 13 L17 20 L24 13 L24 20 L31 13 L31 20 H38" fill="' + p.lg([[0, K.plum[0]], [100, K.plum[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<circle cx="24" cy="29" r="5.5" fill="' + K.brass[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<circle cx="24" cy="29" r="2.2" fill="' + K.stone[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
    } else {
      // Market / Hacienda / Hut / Warehouse / Hospice / Office
      s += '<rect x="11" y="21" width="26" height="17" fill="' + wall + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<polygon points="8,21 24,11 40,21" fill="' + p.lg([[0, roof[0]], [100, roof[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<rect x="20" y="27" width="8" height="11" rx="3" fill="' + K.mahog[1] + '" stroke="' + K.ink + '" stroke-width="1"/>';
      if (id === 'bld_small_market' || id === 'bld_large_market') {
        s += '<path d="M10 21 H38 L36 25 H12 Z" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width=".9"/>'
          + '<path d="M16 21 V25 M24 21 V25 M32 21 V25" stroke="' + K.parch[0] + '" stroke-width="2"/>';
      } else if (id === 'bld_hospice') {
        s += '<path d="M24 13.5 V19.5 M21 16.5 H27" stroke="' + K.crimson[0] + '" stroke-width="2.4" stroke-linecap="round"/>';
      } else if (id === 'bld_small_warehouse' || id === 'bld_large_warehouse') {
        s += '<rect x="14" y="31" width="6" height="6" fill="' + K.wood[1] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
          + '<rect x="28" y="31" width="6" height="6" fill="' + K.wood[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>';
      }
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 7 个角色徽章 ---------- */
  function roleIcon(role, size) {
    var p = P(size || 48, 48);
    var cfg = {
      role_settler: ['#6A8A45', '#3D5723'],
      role_mayor: ['#8A4D87', '#522950'],
      role_builder: ['#C27B3B', '#804B1B'],
      role_craftsman: ['#5A8E8C', '#2E5857'],
      role_trader: ['#C79836', '#876015'],
      role_captain: ['#3A6F8C', '#1F4258'],
      role_prospector: ['#9A7045', '#5C3E1E']
    }[role] || ['#9A693D', '#5C3E1E'];

    var s = '<circle cx="24" cy="24" r="21" fill="' + p.lg([[0, cfg[0]], [100, cfg[1]]]) + '" stroke="' + K.brass[1] + '" stroke-width="2.4"/>'
      + '<circle cx="24" cy="24" r="17.8" fill="none" stroke="' + K.brass[0] + '" stroke-width=".9" opacity=".7"/>';

    if (role === 'role_settler') {
      // Compass & spade
      s += '<path d="M18 33 L29 18" stroke="' + K.parch[0] + '" stroke-width="2.8" stroke-linecap="round"/>'
        + '<path d="M27 14 C31 12 35 16 33 20 L27 22 Z" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<path d="M13 31 C16 26 22 25 26 29 C22 33 17 34 13 31 Z" fill="' + K.corn[1] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else if (role === 'role_mayor') {
      // Governor tricorn hat & ribbon
      s += '<path d="M10 27 Q24 14 38 27 Q24 31 10 27 Z" fill="' + K.ink + '" stroke="' + K.brass[0] + '" stroke-width="1.2"/>'
        + '<path d="M16 22 Q24 11 32 22" fill="' + K.inkSoft + '" stroke="' + K.brass[1] + '" stroke-width="1"/>'
        + '<circle cx="24" cy="20" r="2.8" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width=".8"/>'
        + '<path d="M15 33 H33" stroke="' + K.brass[0] + '" stroke-width="2" stroke-linecap="round"/>';
    } else if (role === 'role_builder') {
      // Drafting square & trowel
      s += '<path d="M14 33 V15 H19 V28 H34 V33 Z" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<path d="M24 22 L33 13" stroke="' + K.parch[0] + '" stroke-width="2.4" stroke-linecap="round"/>'
        + '<path d="M31 11 L36 16 L32 18 Z" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else if (role === 'role_craftsman') {
      // Artisan hammer & wooden barrel mark
      s += '<path d="M16 33 L31 17" stroke="' + K.wood[0] + '" stroke-width="3" stroke-linecap="round"/>'
        + '<rect x="23" y="11" width="12" height="6.5" rx="1.5" transform="rotate(42 29 14)" fill="' + K.stone[0] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<circle cx="17" cy="20" r="4" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else if (role === 'role_trader') {
      // Balance scale of commerce
      s += '<path d="M24 13 V34 M18 34 H30 M13 18 H35" stroke="' + K.gold[0] + '" stroke-width="2.2" stroke-linecap="round"/>'
        + '<path d="M13 18 L10 26 H16 Z M35 18 L32 26 H38 Z" fill="' + K.parch[0] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<circle cx="24" cy="13" r="2.2" fill="' + K.brass[0] + '"/>';
    } else if (role === 'role_captain') {
      // Helm wheel
      s += '<circle cx="24" cy="24" r="9" fill="none" stroke="' + K.gold[0] + '" stroke-width="2.6"/>'
        + '<circle cx="24" cy="24" r="3" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<path d="M24 11 V37 M11 24 H37 M14.8 14.8 L33.2 33.2 M33.2 14.8 L14.8 33.2" stroke="' + K.gold[0] + '" stroke-width="2.2" stroke-linecap="round"/>';
    } else {
      // Pickaxe & gold nugget
      s += '<path d="M15 33 L30 18" stroke="' + K.wood[0] + '" stroke-width="2.8" stroke-linecap="round"/>'
        + '<path d="M22 14 Q30 14 34 22" stroke="' + K.stone[0] + '" stroke-width="3.2" stroke-linecap="round" fill="none"/>'
        + '<polygon points="15,23 20,19 24,23 20,27" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 船只 ---------- */
  function shipIcon(kind, size) {
    var p = P(size || 48, 48);
    var s = '';
    if (kind === 'wharf') {
      s = '<rect x="4" y="30" width="40" height="12" rx="3" fill="' + K.sea[1] + '"/>'
        + '<rect x="8" y="23" width="32" height="6" fill="' + K.wood[1] + '" stroke="' + K.ink + '" stroke-width="1.3"/>'
        + '<rect x="11" y="29" width="4" height="8" fill="' + K.mahog[2] + '"/>'
        + '<rect x="22" y="29" width="4" height="8" fill="' + K.mahog[2] + '"/>'
        + '<rect x="33" y="29" width="4" height="8" fill="' + K.mahog[2] + '"/>'
        + '<rect x="13" y="16" width="8" height="7" fill="' + K.corn[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<rect x="25" y="14" width="9" height="9" fill="' + K.indigo[1] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else {
      var sailCol = kind === 'colonist' ? '#F3DCE8' : K.parch[0];
      var flagCol = kind === 'colonist' ? K.plum[1] : K.crimson[1];
      s = '<ellipse cx="24" cy="39" rx="17" ry="3.2" fill="' + K.sea[2] + '" opacity=".25"/>'
        // waves
        + '<path d="M4 36 Q10 33 16 36 T28 36 T40 36 T46 35" stroke="' + K.sea[0] + '" stroke-width="2" fill="none" stroke-linecap="round"/>'
        // hull
        + '<path d="M8 29 H40 L35 37 H13 Z" fill="' + p.lg([[0, K.mahog[0]], [100, K.mahog[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.4"/>'
        + '<path d="M10 31.5 H38" stroke="' + K.brass[1] + '" stroke-width="1" opacity=".8"/>'
        // masts & sails
        + '<path d="M22 29 V9 M31 29 V14" stroke="' + K.mahog[2] + '" stroke-width="1.8"/>'
        + '<path d="M22 12 C13 15 13 24 22 27 Z" fill="' + sailCol + '" stroke="' + K.ink + '" stroke-width="1.1"/>'
        + '<path d="M31 16 C37 18 37 25 31 27 Z" fill="' + sailCol + '" stroke="' + K.ink + '" stroke-width="1"/>'
        // flag
        + '<polygon points="22,8 30,10.5 22,13" fill="' + flagCol + '" stroke="' + K.ink + '" stroke-width=".7"/>';
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 玩家徽记 / 殖民者木盘（无猫脸） ---------- */
  function catFace(seat, size) {
    var sz = size || 32;
    var p = P(sz, 48);
    var col = K.seats[(Number(seat) || 0) % K.seats.length];
    var s = '<circle cx="24" cy="24" r="21" fill="' + p.rg([[0, col[0]], [70, col[1]], [100, col[2]]], '38%', '32%', '68%') + '" stroke="' + K.brass[1] + '" stroke-width="2.6"/>'
      + '<circle cx="24" cy="24" r="16.5" fill="none" stroke="' + K.parch[0] + '" stroke-width="1" opacity=".55"/>'
      // heraldic shield silhouette inside
      + '<path d="M24 12 L33 16 V25 C33 31 24 36 24 36 C24 36 15 31 15 25 V16 Z" fill="' + col[2] + '" opacity=".45" stroke="' + K.parch[0] + '" stroke-width="1.3"/>'
      + '<path d="M24 15 L25.8 20.4 H31.4 L26.9 23.7 L28.6 29 L24 25.7 L19.4 29 L21.1 23.7 L16.6 20.4 H22.2 Z" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width=".7"/>';
    return p.ax(sz, s, 48);
  }

  /* ---------- 顶栏吉祥物位 -> 黄铜罗盘徽章 ---------- */
  function mascot(size) {
    var p = P(size || 48, 48);
    var s = '<circle cx="24" cy="24" r="21" fill="' + p.rg([[0, K.parch[0]], [80, K.parch[2]]], '42%', '35%', '65%') + '" stroke="' + K.brass[1] + '" stroke-width="3"/>'
      + '<circle cx="24" cy="24" r="17.2" fill="none" stroke="' + K.mahog[1] + '" stroke-width="1" opacity=".5"/>'
      // 8-point compass rose
      + '<polygon points="24,6 27.5,20.5 42,24 27.5,27.5 24,42 20.5,27.5 6,24 20.5,20.5" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
      + '<polygon points="24,6 27.5,20.5 24,24" fill="' + K.gold[0] + '"/>'
      + '<polygon points="42,24 27.5,27.5 24,24" fill="' + K.gold[1] + '"/>'
      + '<polygon points="24,42 20.5,27.5 24,24" fill="' + K.gold[0] + '"/>'
      + '<polygon points="6,24 20.5,20.5 24,24" fill="' + K.gold[1] + '"/>'
      + '<circle cx="24" cy="24" r="3.4" fill="' + K.mahog[0] + '" stroke="' + K.gold[0] + '" stroke-width="1.2"/>';
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 杂项标记 ---------- */
  function miscIcon(kind, size) {
    var p = P(size || 48, 48);
    var s = '';
    if (kind === 'coin') {
      s = '<circle cx="24" cy="24" r="19" fill="' + p.rg([[0, K.gold[0]], [65, K.gold[1]], [100, K.gold[2]]], '36%', '30%', '72%') + '" stroke="' + K.ink + '" stroke-width="1.6"/>'
        + '<circle cx="24" cy="24" r="14.5" fill="none" stroke="' + K.gold[2] + '" stroke-width="1.2" opacity=".7"/>'
        + '<circle cx="24" cy="24" r="11" fill="none" stroke="' + K.gold[0] + '" stroke-width=".9" opacity=".6"/>'
        + '<path d="M24 14 V34 M19 19 C19 16 29 16 29 20 C29 24 19 24 19 28 C19 32 29 32 29 29" stroke="' + K.mahog[2] + '" stroke-width="2.4" stroke-linecap="round" fill="none"/>';
    } else if (kind === 'vp' || kind === 'star') {
      // Classic hexagonal VP chip
      s = '<polygon points="24,4 41,14 41,34 24,44 7,34 7,14" fill="' + p.lg([[0, K.gold[0]], [100, K.brass[2]]]) + '" stroke="' + K.ink + '" stroke-width="1.6"/>'
        + '<polygon points="24,9 36.5,16.2 36.5,31.8 24,39 11.5,31.8 11.5,16.2" fill="none" stroke="' + K.parch[0] + '" stroke-width="1" opacity=".6"/>'
        + '<path d="M24 13 L27.1 20.3 H35 L28.6 24.9 L31 32.2 L24 27.7 L17 32.2 L19.4 24.9 L13 20.3 H20.9 Z" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width="1"/>';
    } else if (kind === 'colonist' || kind === 'paw') {
      // Classic brown wooden colonist disc
      s = '<ellipse cx="24" cy="28" rx="16" ry="12" fill="' + K.mahog[2] + '"/>'
        + '<ellipse cx="24" cy="21" rx="16" ry="12" fill="' + p.rg([[0, K.wood[0]], [70, K.wood[1]], [100, K.wood[2]]], '38%', '32%', '70%') + '" stroke="' + K.ink + '" stroke-width="1.6"/>'
        + '<ellipse cx="24" cy="21" rx="11" ry="7.8" fill="none" stroke="' + K.mahog[2] + '" stroke-width="1" opacity=".4"/>';
    } else if (kind === 'warehouse') {
      s = '<rect x="8" y="20" width="32" height="20" fill="' + K.wood[1] + '" stroke="' + K.ink + '" stroke-width="1.5"/>'
        + '<polygon points="5,20 24,9 43,20" fill="' + K.terracotta[1] + '" stroke="' + K.ink + '" stroke-width="1.5"/>'
        + '<rect x="19" y="26" width="10" height="14" fill="' + K.mahog[2] + '" stroke="' + K.ink + '" stroke-width="1.1"/>';
    } else if (kind === 'windrose') {
      s = '<circle cx="24" cy="24" r="19" fill="' + K.parch[1] + '" stroke="' + K.brass[1] + '" stroke-width="2"/>'
        + '<polygon points="24,7 27,21 41,24 27,27 24,41 21,27 7,24 21,21" fill="' + K.sea[1] + '" stroke="' + K.ink + '" stroke-width="1"/>'
        + '<circle cx="24" cy="24" r="3" fill="' + K.gold[0] + '" stroke="' + K.ink + '" stroke-width=".9"/>';
    } else if (kind === 'deckBack') {
      s = '<rect x="6" y="6" width="36" height="36" rx="5" fill="' + K.mahog[1] + '" stroke="' + K.brass[1] + '" stroke-width="2"/>'
        + '<rect x="10" y="10" width="28" height="28" rx="3" fill="none" stroke="' + K.brass[0] + '" stroke-width="1" stroke-dasharray="3,2"/>'
        + '<circle cx="24" cy="24" r="6" fill="' + K.brass[1] + '" opacity=".8"/>';
    } else if (kind === 'check') {
      s = '<circle cx="24" cy="24" r="19" fill="' + K.olive[1] + '" stroke="' + K.ink + '" stroke-width="1.5"/>'
        + '<path d="M14 25 L21 32 L35 17" stroke="' + K.parch[0] + '" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    } else {
      s = '<rect x="8" y="8" width="32" height="32" rx="5" fill="none" stroke="' + K.wood[1] + '" stroke-width="2" stroke-dasharray="4,3"/>';
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 通用 UI 图标 ---------- */
  function icStroke(col, w) {
    return 'stroke="' + col + '" stroke-width="' + (w || 4.4) + '" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  }
  function icon(name, size) {
    var p = P(size || 48, 48);
    var s = '';
    if (name === 'clock') {
      s = '<circle cx="24" cy="25" r="17" fill="' + K.parch[0] + '" stroke="' + K.brass[2] + '" stroke-width="2.8"/>'
        + '<path d="M24 14 V25 L31 29" ' + icStroke(K.mahog[1], 3.4) + '/>';
    } else if (name === 'crown') {
      s = '<path d="M8 34 L11 16 L20 24 L24 12 L28 24 L37 16 L40 34 Z" fill="' + K.gold[1] + '" stroke="' + K.ink + '" stroke-width="2" stroke-linejoin="round"/>';
    } else if (name === 'cup') {
      s = '<path d="M14 11 H34 V21 C34 28 29 31 24 31 C19 31 14 28 14 21 Z" fill="' + K.gold[1] + '" stroke="' + K.ink + '" stroke-width="2"/>'
        + '<path d="M24 31 V37 M17 37 H31" ' + icStroke(K.ink, 3) + '/>';
    } else if (name === 'chev') {
      s = '<path d="M15 10 L31 24 L15 38" ' + icStroke(K.mahog[1], 5) + '/>';
    } else if (name === 'back') {
      s = '<path d="M30 10 L15 24 L30 38 M17 24 H39" ' + icStroke(K.mahog[1], 4.8) + '/>';
    } else if (name === 'chat') {
      s = '<path d="M10 13 H38 Q40 13 40 16 V30 Q40 33 38 33 H22 L13 40 V33 H10 Q8 33 8 30 V16 Q8 13 10 13 Z" fill="' + K.parch[0] + '" stroke="' + K.mahog[1] + '" stroke-width="2.6" stroke-linejoin="round"/>'
        + '<circle cx="18" cy="23" r="2.2" fill="' + K.mahog[1] + '"/><circle cx="24" cy="23" r="2.2" fill="' + K.mahog[1] + '"/><circle cx="30" cy="23" r="2.2" fill="' + K.mahog[1] + '"/>';
    } else if (name === 'close') {
      s = '<path d="M13 13 L35 35 M35 13 L13 35" ' + icStroke(K.mahog[1], 4.8) + '/>';
    } else if (name === 'lock') {
      s = '<rect x="11" y="21" width="26" height="20" rx="4" fill="' + K.brass[1] + '" stroke="' + K.ink + '" stroke-width="2"/>'
        + '<path d="M16 21 V16 C16 10 32 10 32 16 V21" ' + icStroke(K.ink, 3) + '/>';
    } else if (name === 'minus') {
      s = '<path d="M11 24 H37" ' + icStroke(K.mahog[1], 5) + '/>';
    } else if (name === 'plus') {
      s = '<path d="M11 24 H37 M24 11 V37" ' + icStroke(K.mahog[1], 5) + '/>';
    } else if (name === 'check') {
      s = '<path d="M9 25 L20 36 L40 12" ' + icStroke(K.olive[1], 5.6) + '/>';
    } else if (name === 'gear') {
      s = '<circle cx="24" cy="24" r="10" fill="' + K.brass[1] + '" stroke="' + K.ink + '" stroke-width="2.4"/>'
        + '<circle cx="24" cy="24" r="4.5" fill="' + K.parch[0] + '" stroke="' + K.ink + '" stroke-width="1.8"/>';
    } else if (name === 'swirl') {
      s = '<path d="M11 19 H33 L27 13 M37 29 H15 L21 35" ' + icStroke(K.sea[1], 4) + '/>';
    } else if (name === 'shipMini') {
      s = '<path d="M8 29 H40 L35 37 H13 Z" fill="' + K.mahog[1] + '" stroke="' + K.ink + '" stroke-width="2"/>'
        + '<path d="M24 29 V11 M24 13 L35 23 H24 Z" fill="' + K.parch[0] + '" stroke="' + K.ink + '" stroke-width="2" stroke-linejoin="round"/>';
    } else {
      s = '<rect x="10" y="9" width="28" height="30" rx="3" fill="' + K.parch[0] + '" stroke="' + K.mahog[1] + '" stroke-width="2.4"/>'
        + '<path d="M16 18 H32 M16 25 H32 M16 32 H26" ' + icStroke(K.mahog[1], 2.6) + '/>';
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 4 个页签图标 ---------- */
  function tabIcon(tab, size) {
    var p = P(size || 48, 48);
    var s = '';
    if (tab === 'players') {
      s = '<path d="M24 7 L38 13 V25 C38 33 24 41 24 41 C24 41 10 33 10 25 V13 Z" fill="' + K.crimson[1] + '" stroke="' + K.brass[1] + '" stroke-width="2.4"/>'
        + '<path d="M24 14 L26.5 21 H34 L28 25.5 L30.2 32.5 L24 28 L17.8 32.5 L20 25.5 L14 21 H21.5 Z" fill="' + K.gold[0] + '"/>';
    } else if (tab === 'island') {
      s = '<circle cx="24" cy="24" r="19" fill="' + K.sea[1] + '" stroke="' + K.brass[1] + '" stroke-width="2.2"/>'
        + '<path d="M9 28 Q16 19 24 21 Q32 16 39 27 Q31 36 20 35 Q13 34 9 28 Z" fill="' + K.olive[1] + '" stroke="' + K.ink + '" stroke-width="1.2"/>'
        + '<circle cx="24" cy="25" r="3" fill="' + K.corn[0] + '"/>';
    } else if (tab === 'city') {
      s = '<rect x="10" y="21" width="28" height="19" fill="' + K.parch[0] + '" stroke="' + K.ink + '" stroke-width="1.8"/>'
        + '<polygon points="7,21 24,9 41,21" fill="' + K.plum[1] + '" stroke="' + K.ink + '" stroke-width="1.8"/>'
        + '<rect x="20" y="28" width="8" height="12" rx="4" fill="' + K.mahog[1] + '"/>';
    } else {
      return goodIcon('good_corn', size || 48);
    }
    return p.ax(size || 48, s, 48);
  }

  /* ---------- 顶栏徽章 ---------- */
  function badgeStar(size) {
    return miscIcon('vp', size || 28);
  }
  function badgeFlower(size) {
    var p = P(size || 28, 48);
    var s = '<circle cx="24" cy="24" r="19" fill="' + K.crimson[1] + '" stroke="' + K.brass[1] + '" stroke-width="2.5"/>'
      + '<circle cx="24" cy="24" r="13.5" fill="none" stroke="' + K.gold[0] + '" stroke-width="1.2" opacity=".7"/>'
      + '<path d="M24 13 L26.9 20 H34.5 L28.4 24.4 L30.7 31.5 L24 27.1 L17.3 31.5 L19.6 24.4 L13.5 20 H21.1 Z" fill="' + K.gold[0] + '"/>';
    return p.ax(size || 28, s, 48);
  }
  function flagMini(size) {
    var p = P(size || 12, 24);
    var s = '<path d="M4 21 V3" stroke="' + K.mahog[2] + '" stroke-width="2.2" stroke-linecap="round"/>'
      + '<polygon points="5,4 20,8 5,13" fill="' + K.crimson[1] + '" stroke="' + K.ink + '" stroke-width=".9"/>';
    return p.ax(size || 12, s, 24);
  }

  /* ---------- 航海地图岛屿背景 ---------- */
  function islandScene() {
    var p = P(256, 404);
    var seaG = p.lg([[0, '#1B4B59'], [50, '#235E6D'], [100, '#163D48']]);
    var landG = p.rg([[0, '#789E4A'], [68, '#537733'], [100, '#3C5924']], '50%', '48%', '62%');
    var sandG = p.lg([[0, '#ECD6A3'], [100, '#C9A86C']]);
    var s = '<rect width="256" height="404" fill="' + seaG + '"/>';
    // subtle nautical rhumb lines
    s += '<g stroke="#E9D7B0" stroke-width=".6" opacity=".14">'
      + '<line x1="0" y1="0" x2="256" y2="404"/><line x1="256" y1="0" x2="0" y2="404"/>'
      + '<line x1="128" y1="0" x2="128" y2="404"/><line x1="0" y1="202" x2="256" y2="202"/>'
      + '<line x1="40" y1="0" x2="216" y2="404"/><line x1="216" y1="0" x2="40" y2="404"/>'
      + '</g>';
    // wave ripples
    s += '<g stroke="#8BC2CD" stroke-width="1" fill="none" opacity=".24">'
      + '<path d="M18 68 Q34 62 50 68"/><path d="M192 52 Q210 46 228 52"/>'
      + '<path d="M16 334 Q36 326 56 334"/><path d="M184 352 Q204 344 224 352"/>'
      + '<path d="M88 378 Q112 371 136 378"/>'
      + '</g>';
    // coastline sand shadow
    s += '<path d="M22 126 C18 86 68 62 128 60 C190 58 236 86 238 134 C242 204 238 272 228 310 C214 342 174 348 128 348 C78 348 34 334 22 292 C12 246 25 170 22 126 Z" fill="' + sandG + '" stroke="' + K.ink + '" stroke-width="1.4" opacity=".95"/>';
    // lush island plateau
    s += '<path d="M30 132 C27 96 74 72 128 70 C184 68 228 95 230 139 C233 203 230 264 220 298 C207 328 171 334 128 334 C82 334 41 322 31 284 C22 242 33 172 30 132 Z" fill="' + landG + '" stroke="' + K.olive[2] + '" stroke-width="1.2"/>';
    // distant compass rose in bottom corner
    s += '<g transform="translate(42,366) scale(.55)" opacity=".55">'
      + '<circle cx="0" cy="0" r="24" fill="none" stroke="#E9D7B0" stroke-width="1.5"/>'
      + '<polygon points="0,-24 5,-5 24,0 5,5 0,24 -5,5 -24,0 -5,-5" fill="#E9D7B0"/>'
      + '</g>';
    // small sailing caravel in top-right sea
    s += '<g transform="translate(202,22) scale(.72)" opacity=".85">'
      + '<path d="M6 26 H34 L30 32 H10 Z" fill="' + K.mahog[1] + '"/>'
      + '<path d="M20 26 V8 L30 20 H20 Z" fill="' + K.parch[0] + '"/>'
      + '<path d="M20 11 L11 21 H20 Z" fill="' + K.parch[1] + '"/>'
      + '</g>';
    return p.axvb(256, 404, s, 'isl-scene-svg');
  }

  function logo(size) {
    return mascot(size || 40);
  }
  function deco() { return ''; }
  function townIcon(id, size) { return buildingIcon(id, size); }
  function handArt(kind, size) { return buildingIcon(kind === 'chapel' ? 'bld_city_hall' : kind === 'market' ? 'bld_large_market' : 'bld_factory', size); }

  root.ArtClassic = {
    logo: logo,
    mascot: mascot,
    icon: icon,
    tabIcon: tabIcon,
    roleIcon: roleIcon,
    catFace: catFace,
    tileIcon: tileIcon,
    buildingIcon: buildingIcon,
    goodIcon: goodIcon,
    shipIcon: shipIcon,
    miscIcon: miscIcon,
    deco: deco,
    townIcon: townIcon,
    badgeStar: badgeStar,
    badgeFlower: badgeFlower,
    flagMini: flagMini,
    islandScene: islandScene,
    handArt: handArt
  };
}(__classicRoot));
export const ArtClassic: any = __classicRoot.ArtClassic;
