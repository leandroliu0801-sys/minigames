// habitat_core 原型数据（设计稿：docs/games/habitat-core/data-appendix.md 的 JS 镜像，仅供原型使用）
// 排版专用字段（cellPx 坐标等）只影响原型排版，不得回流产品数据。
const HAB_DATA = {
  // 地形片（data-appendix §1）
  terrains: [
    { id: 'terr_grey',   label: '岩峰',   short: '岩', color: '#8a8a96', soft: '#e3e3e8', count: 23 },
    { id: 'terr_blue',   label: '河流',   short: '河', color: '#4a7fb5', soft: '#dce8f4', count: 23 },
    { id: 'terr_brown',  label: '树干',   short: '干', color: '#8a5a3c', soft: '#ecdcc9', count: 21 },
    { id: 'terr_green',  label: '树冠',   short: '冠', color: '#4d8a4f', soft: '#dcead9', count: 19 },
    { id: 'terr_yellow', label: '草甸',   short: '草', color: '#c9a23a', soft: '#f3e8c3', count: 19 },
    { id: 'terr_red',    label: '屋舍',   short: '屋', color: '#b8483a', soft: '#f0d9d4', count: 15 },
  ],
  terrIds: ['terr_grey', 'terr_blue', 'terr_brown', 'terr_green', 'terr_yellow', 'terr_red'],

  // 蜂窝版图：19 格大六边形蜂窝团（3-4-5-4-3 行布局，对齐概念图）。
  // 逻辑坐标仍为 odd-q 列 A–E（q = 列、r = 列内序号，邻接与图案偏移都基于 (q,r)）；
  // 画面按参考图旋转 90° 排布：q 作行号（共 5 行，3-4-5-4-3），r 作行内序号，尖顶六边形。
  // 几何：外接圆半径 R，宽 √3·R，高 2R；同行相邻格中心距 √3·R，相邻行中心距 1.5R 且横向错半格。
  // cellPx 为原型排版字段（只影响原型排版）。
  cols: ['A', 'B', 'C', 'D', 'E'],
  cellRows: [3, 4, 5, 4, 3],
  cellPx: { size: 37, pad: 4 },
  cells: (() => {
    const cells = {};
    const R = 37, pad = 4, hexW = Math.sqrt(3) * R;
    const lens = [3, 4, 5, 4, 3];
    for (let q = 0; q < lens.length; q++) {
      for (let r = 0; r < lens[q]; r++) {
        const id = 'cell_' + 'ABCDE'[q] + (r + 1);
        cells[id] = {
          id, q, r,
          x: pad + ((5 - lens[q]) / 2) * hexW + (r + 0.5) * hexW,
          y: pad + R + q * 1.5 * R,
        };
      }
    }
    return cells;
  })(),
  cellIds: null, // 由 cells 生成（见下方）

  // 邻接（由坐标计算：中心距 = √3·R 即相邻；与画面完全一致）
  neighbors(a, b) {
    return (HAB_DATA.nb[a.id] || []).includes(b.id);
  },

  // 动物卡（data-appendix §3，32 张原创卡表）
  // habitat 格：{dq, dr, terr, h}（相对锚点的 odd-q 偏移；terr 'red_top' 表示建筑：红片叠在恰好 1 枚红/棕/灰片上，恒为 2 层、红在顶）
  // anchor：动物居住格 = habitat 数组下标（对应规则文档的 anchor 相对坐标）。
  //   图案在版图上匹配成功（可旋转 6 向）后，动物方块落在旋转后的这一格（带爪印格），其余格只作居住条件。
  // points 自顶向下，长度 = cubes + 1，末位 0（全满 0 分）
  cards: [
    { id: 'card_01', cubes: 1, anchor: 0, points: [3, 0], colorHint: 'terr_grey',   habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 1 }] },
    { id: 'card_02', cubes: 1, anchor: 0, points: [3, 0], colorHint: 'terr_green',  habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 1 }] },
    { id: 'card_03', cubes: 1, anchor: 0, points: [2, 0], colorHint: 'terr_yellow', habitat: [{ dq: 0, dr: 0, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_04', cubes: 1, anchor: 0, points: [2, 0], colorHint: 'terr_blue',   habitat: [{ dq: 0, dr: 0, terr: 'terr_blue', h: 1 }] },
    { id: 'card_05', cubes: 1, anchor: 0, points: [4, 0], colorHint: 'terr_grey',   habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 2 }] },
    { id: 'card_06', cubes: 1, anchor: 0, points: [4, 0], colorHint: 'terr_green',  habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 2 }] },
    { id: 'card_07', cubes: 1, anchor: 0, points: [5, 0], colorHint: 'terr_red',    habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }] },
    { id: 'card_08', cubes: 2, anchor: 0, points: [6, 3, 0], colorHint: 'terr_grey',   habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 1, dr: 0, terr: 'terr_grey', h: 1 }] },
    { id: 'card_09', cubes: 2, anchor: 0, points: [6, 3, 0], colorHint: 'terr_green',  habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 1 }, { dq: 1, dr: 0, terr: 'terr_green', h: 1 }] },
    { id: 'card_10', cubes: 2, anchor: 0, points: [5, 2, 0], colorHint: 'terr_yellow', habitat: [{ dq: 0, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_11', cubes: 2, anchor: 0, points: [5, 2, 0], colorHint: 'terr_blue',   habitat: [{ dq: 0, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }] },
    { id: 'card_12', cubes: 2, anchor: 0, points: [7, 3, 0], colorHint: 'terr_grey',   habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 2 }, { dq: 1, dr: 0, terr: 'terr_grey', h: 1 }] },
    { id: 'card_13', cubes: 2, anchor: 0, points: [7, 3, 0], colorHint: 'terr_green',  habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 2 }, { dq: 1, dr: 0, terr: 'terr_green', h: 1 }] },
    { id: 'card_14', cubes: 2, anchor: 0, points: [8, 4, 0], colorHint: 'terr_red',    habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_15', cubes: 2, anchor: 0, points: [8, 4, 0], colorHint: 'terr_red',    habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }] },
    { id: 'card_16', cubes: 3, anchor: 1, points: [9, 5, 2, 0], colorHint: 'terr_grey',   habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 1, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 2, dr: 0, terr: 'terr_grey', h: 1 }] },
    { id: 'card_17', cubes: 3, anchor: 1, points: [9, 5, 2, 0], colorHint: 'terr_green',  habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 1 }, { dq: 1, dr: 0, terr: 'terr_green', h: 1 }, { dq: 2, dr: 0, terr: 'terr_green', h: 1 }] },
    { id: 'card_18', cubes: 3, anchor: 1, points: [8, 4, 1, 0], colorHint: 'terr_yellow', habitat: [{ dq: 0, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 2, dr: 0, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_19', cubes: 3, anchor: 1, points: [8, 4, 1, 0], colorHint: 'terr_blue',   habitat: [{ dq: 0, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 2, dr: 0, terr: 'terr_blue', h: 1 }] },
    { id: 'card_20', cubes: 3, anchor: 0, points: [11, 6, 2, 0], colorHint: 'terr_grey',  habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 3 }] },
    { id: 'card_21', cubes: 3, anchor: 0, points: [11, 6, 2, 0], colorHint: 'terr_green', habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 3 }] },
    { id: 'card_22', cubes: 3, anchor: 0, points: [10, 5, 2, 0], colorHint: 'terr_red',   habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 0, dr: 1, terr: 'terr_blue', h: 1 }] },
    { id: 'card_23', cubes: 3, anchor: 0, points: [10, 5, 2, 0], colorHint: 'terr_red',   habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 0, dr: 1, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_24', cubes: 3, anchor: 2, points: [9, 4, 1, 0], colorHint: 'terr_yellow', habitat: [{ dq: 0, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 0, dr: 1, terr: 'terr_green', h: 1 }] },
    { id: 'card_25', cubes: 4, anchor: 3, points: [12, 8, 4, 1, 0], colorHint: 'terr_grey',  habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 1, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 0, dr: 1, terr: 'terr_grey', h: 1 }, { dq: 1, dr: 1, terr: 'terr_grey', h: 1 }] },
    { id: 'card_26', cubes: 4, anchor: 3, points: [12, 8, 4, 1, 0], colorHint: 'terr_green', habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 1 }, { dq: 1, dr: 0, terr: 'terr_green', h: 1 }, { dq: 0, dr: 1, terr: 'terr_green', h: 1 }, { dq: 1, dr: 1, terr: 'terr_green', h: 1 }] },
    { id: 'card_27', cubes: 4, anchor: 3, points: [11, 7, 3, 1, 0], colorHint: 'terr_yellow', habitat: [{ dq: 0, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 0, dr: 1, terr: 'terr_yellow', h: 1 }, { dq: 1, dr: 1, terr: 'terr_yellow', h: 1 }] },
    { id: 'card_28', cubes: 4, anchor: 3, points: [11, 7, 3, 1, 0], colorHint: 'terr_blue',   habitat: [{ dq: 0, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 1, dr: 0, terr: 'terr_blue', h: 1 }, { dq: 0, dr: 1, terr: 'terr_blue', h: 1 }, { dq: 1, dr: 1, terr: 'terr_blue', h: 1 }] },
    { id: 'card_29', cubes: 4, anchor: 0, points: [13, 8, 4, 1, 0], colorHint: 'terr_grey',  habitat: [{ dq: 0, dr: 0, terr: 'terr_grey', h: 2 }, { dq: 1, dr: 0, terr: 'terr_grey', h: 1 }, { dq: 0, dr: 1, terr: 'terr_grey', h: 1 }, { dq: 1, dr: 1, terr: 'terr_grey', h: 1 }] },
    { id: 'card_30', cubes: 4, anchor: 0, points: [13, 8, 4, 1, 0], colorHint: 'terr_green', habitat: [{ dq: 0, dr: 0, terr: 'terr_green', h: 2 }, { dq: 1, dr: 0, terr: 'terr_green', h: 1 }, { dq: 0, dr: 1, terr: 'terr_green', h: 1 }, { dq: 1, dr: 1, terr: 'terr_green', h: 1 }] },
    { id: 'card_31', cubes: 4, anchor: 0, points: [12, 7, 3, 1, 0], colorHint: 'terr_red',   habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 0, dr: 1, terr: 'terr_blue', h: 1 }, { dq: 1, dr: 1, terr: 'terr_green', h: 1 }] },
    { id: 'card_32', cubes: 4, anchor: 0, points: [14, 9, 4, 1, 0], colorHint: 'terr_red',   habitat: [{ dq: 0, dr: 0, terr: 'red_top', h: 2 }, { dq: 1, dr: 0, terr: 'terr_yellow', h: 1 }, { dq: 0, dr: 1, terr: 'terr_blue', h: 1 }] },
  ],

  // 计分表（data-appendix §5）
  treeScores: { 1: 1, 2: 3, 3: 7 },
  mountainScores: { 1: 1, 2: 3, 3: 7 },
  fieldScore: 5,
  buildingScore: 5,
  riverScores: { 2: 2, 3: 5, 4: 8, 5: 11, 6: 15 }, // >6 每枚 +4
  islandScore: 5,

  // 人数变体（data-appendix §4：2/3/4 人无差异）
  variants: { 2: { zones: 5, perZone: 3, market: 5 }, 3: { zones: 5, perZone: 3, market: 5 }, 4: { zones: 5, perZone: 3, market: 5 } },

  // 原型排版字段（只影响原型排版）
  playerColors: ['#b8483a', '#3c6da4', '#4d8a4f', '#d2a32e'],
  playerSoft: ['#f2d7cf', '#d7e1ee', '#d9e7d0', '#f4e8c2'],
};
HAB_DATA.cellIds = Object.keys(HAB_DATA.cells);

// 邻接表：按像素坐标计算（相邻格中心距 = √3·R），保证逻辑邻接与画面一致
HAB_DATA.nb = (() => {
  const nb = {};
  const ids = HAB_DATA.cellIds;
  const d = Math.sqrt(3) * HAB_DATA.cellPx.size;
  for (const a of ids) {
    nb[a] = ids.filter((b) => b !== a && Math.hypot(HAB_DATA.cells[a].x - HAB_DATA.cells[b].x, HAB_DATA.cells[a].y - HAB_DATA.cells[b].y) < d * 1.05);
  }
  return nb;
})();

// 版图 SVG 画布尺寸（含内边距）
HAB_DATA.board = (() => {
  const R = HAB_DATA.cellPx.size, pad = HAB_DATA.cellPx.pad, hexW = Math.sqrt(3) * R;
  return { w: pad * 2 + 5 * hexW, h: pad * 2 + 8 * R };
})();

// 动物卡图案 → 像素偏移（以中部格为基准把 (dq,dr) 偏移换算成像素；旋转时用像素旋转才准确）
HAB_DATA.habitatPx = function (card) {
  const lens = HAB_DATA.cellRows;
  const canon = (dq, dr) => {
    for (const q of [2, 1, 3, 0, 4]) {
      const r = 1;
      const a = HAB_DATA.cells['cell_' + HAB_DATA.cols[q] + (r + 1)];
      const q2 = q + dq, r2 = r + dr;
      if (!a || q2 < 0 || q2 > 4 || r2 < 0 || r2 >= lens[q2]) continue;
      const b = HAB_DATA.cells['cell_' + HAB_DATA.cols[q2] + (r2 + 1)];
      return [b.x - a.x, b.y - a.y];
    }
    return [0, 0];
  };
  return card.habitat.map((h) => canon(h.dq, h.dr));
};
