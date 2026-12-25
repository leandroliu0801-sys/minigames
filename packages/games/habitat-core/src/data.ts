/* eslint-disable */
/**
 * habitat-core 数据表（S10）：严格对齐官方规则 Harmonies (Libellud, 2024)
 *
 * 本文件由 tools/gen-data.py 从 data/official-cards.json 生成，请勿手改。
 *  
 * 版图（官方个人版图双面）：
 *  - A 面 river（河流）：23 格，5 列 5-4-5-4-5（轴向 q=0..4，r 自 -(q>>1) 起 5-(q&1) 格）；
 *  - B 面 island（岛屿）：25 格，7 列 4-3-4-3-4-3-4（轴向 q=0..6，r 自 -(q>>1) 起 4-(q&1) 格）。
 *  坐标：尖顶六边形，行 = q（y = 1.5R·q），行内 x = √3R·(r + q/2)，R = CELL_SIZE = 37。
 *  邻接：轴向六方向 (1,0)(-1,0)(0,1)(0,-1)(1,-1)(-1,1)。
 *  
 * 动物卡：官方 32 张（编号 01–32）；points 自上而下 [满分…0]，points[cubesLeft] = 当前分；
 * pattern 为相对爪印格（anchor）的轴向偏移，6 向旋转（不镜像）匹配；building 表示红片叠在红/棕/灰上。
 */
import type { BoardSide, HabitatConfig } from './types';

export const GAME_ID = 'habitat_core';
export const DEFAULT_SKIN_ID = 'cat_patisserie';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export type TerrId = 'terr_grey' | 'terr_blue' | 'terr_brown' | 'terr_green' | 'terr_yellow' | 'terr_red';
export const TERR_IDS: readonly TerrId[] = ['terr_grey','terr_blue','terr_brown','terr_green','terr_yellow','terr_red'];
/** 官方配件：23 灰 / 23 蓝 / 21 棕 / 19 绿 / 19 黄 / 15 红 = 120 枚地形片 */
export const TERR_COUNTS: Record<TerrId, number> = { terr_grey: 23, terr_blue: 23, terr_brown: 21, terr_green: 19, terr_yellow: 19, terr_red: 15 };

export const CELL_SIZE = 37;

export interface BoardCellDef { id: string; q: number; r: number; x: number; y: number }
export const BOARD_SIDES: readonly BoardSide[] = ['river', 'island'];
const RIVER_CELLS: readonly BoardCellDef[] = [
  { id: 'cell_A1', q: 0, r: 0, x: 0.0, y: 0.0 },
  { id: 'cell_A2', q: 0, r: 1, x: 64.0859, y: 0.0 },
  { id: 'cell_A3', q: 0, r: 2, x: 128.1718, y: 0.0 },
  { id: 'cell_A4', q: 0, r: 3, x: 192.2576, y: 0.0 },
  { id: 'cell_A5', q: 0, r: 4, x: 256.3435, y: 0.0 },
  { id: 'cell_B1', q: 1, r: 0, x: 32.0429, y: 55.5 },
  { id: 'cell_B2', q: 1, r: 1, x: 96.1288, y: 55.5 },
  { id: 'cell_B3', q: 1, r: 2, x: 160.2147, y: 55.5 },
  { id: 'cell_B4', q: 1, r: 3, x: 224.3006, y: 55.5 },
  { id: 'cell_C1', q: 2, r: -1, x: 0.0, y: 111.0 },
  { id: 'cell_C2', q: 2, r: 0, x: 64.0859, y: 111.0 },
  { id: 'cell_C3', q: 2, r: 1, x: 128.1718, y: 111.0 },
  { id: 'cell_C4', q: 2, r: 2, x: 192.2576, y: 111.0 },
  { id: 'cell_C5', q: 2, r: 3, x: 256.3435, y: 111.0 },
  { id: 'cell_D1', q: 3, r: -1, x: 32.0429, y: 166.5 },
  { id: 'cell_D2', q: 3, r: 0, x: 96.1288, y: 166.5 },
  { id: 'cell_D3', q: 3, r: 1, x: 160.2147, y: 166.5 },
  { id: 'cell_D4', q: 3, r: 2, x: 224.3006, y: 166.5 },
  { id: 'cell_E1', q: 4, r: -2, x: 0.0, y: 222.0 },
  { id: 'cell_E2', q: 4, r: -1, x: 64.0859, y: 222.0 },
  { id: 'cell_E3', q: 4, r: 0, x: 128.1718, y: 222.0 },
  { id: 'cell_E4', q: 4, r: 1, x: 192.2576, y: 222.0 },
  { id: 'cell_E5', q: 4, r: 2, x: 256.3435, y: 222.0 },
];
const ISLAND_CELLS: readonly BoardCellDef[] = [
  { id: 'cell_A1', q: 0, r: 0, x: 0.0, y: 0.0 },
  { id: 'cell_A2', q: 0, r: 1, x: 64.0859, y: 0.0 },
  { id: 'cell_A3', q: 0, r: 2, x: 128.1718, y: 0.0 },
  { id: 'cell_A4', q: 0, r: 3, x: 192.2576, y: 0.0 },
  { id: 'cell_B1', q: 1, r: 0, x: 32.0429, y: 55.5 },
  { id: 'cell_B2', q: 1, r: 1, x: 96.1288, y: 55.5 },
  { id: 'cell_B3', q: 1, r: 2, x: 160.2147, y: 55.5 },
  { id: 'cell_C1', q: 2, r: -1, x: 0.0, y: 111.0 },
  { id: 'cell_C2', q: 2, r: 0, x: 64.0859, y: 111.0 },
  { id: 'cell_C3', q: 2, r: 1, x: 128.1718, y: 111.0 },
  { id: 'cell_C4', q: 2, r: 2, x: 192.2576, y: 111.0 },
  { id: 'cell_D1', q: 3, r: -1, x: 32.0429, y: 166.5 },
  { id: 'cell_D2', q: 3, r: 0, x: 96.1288, y: 166.5 },
  { id: 'cell_D3', q: 3, r: 1, x: 160.2147, y: 166.5 },
  { id: 'cell_E1', q: 4, r: -2, x: 0.0, y: 222.0 },
  { id: 'cell_E2', q: 4, r: -1, x: 64.0859, y: 222.0 },
  { id: 'cell_E3', q: 4, r: 0, x: 128.1718, y: 222.0 },
  { id: 'cell_E4', q: 4, r: 1, x: 192.2576, y: 222.0 },
  { id: 'cell_F1', q: 5, r: -2, x: 32.0429, y: 277.5 },
  { id: 'cell_F2', q: 5, r: -1, x: 96.1288, y: 277.5 },
  { id: 'cell_F3', q: 5, r: 0, x: 160.2147, y: 277.5 },
  { id: 'cell_G1', q: 6, r: -3, x: 0.0, y: 333.0 },
  { id: 'cell_G2', q: 6, r: -2, x: 64.0859, y: 333.0 },
  { id: 'cell_G3', q: 6, r: -1, x: 128.1718, y: 333.0 },
  { id: 'cell_G4', q: 6, r: 0, x: 192.2576, y: 333.0 },
];

export const BOARD_CELLS: Record<BoardSide, readonly BoardCellDef[]> = { river: RIVER_CELLS, island: ISLAND_CELLS };
export const BOARD_CELL_IDS: Record<BoardSide, readonly string[]> = {
  river: RIVER_CELLS.map((c) => c.id),
  island: ISLAND_CELLS.map((c) => c.id),
};
const qrKey = (q: number, r: number): string => `${q},${r}`;
export const BOARD_CELL_BY_QR: Record<BoardSide, Record<string, BoardCellDef>> = {
  river: {
    '0,0': { id: 'cell_A1', q: 0, r: 0, x: 0.0, y: 0.0 },
    '0,1': { id: 'cell_A2', q: 0, r: 1, x: 64.0859, y: 0.0 },
    '0,2': { id: 'cell_A3', q: 0, r: 2, x: 128.1718, y: 0.0 },
    '0,3': { id: 'cell_A4', q: 0, r: 3, x: 192.2576, y: 0.0 },
    '0,4': { id: 'cell_A5', q: 0, r: 4, x: 256.3435, y: 0.0 },
    '1,0': { id: 'cell_B1', q: 1, r: 0, x: 32.0429, y: 55.5 },
    '1,1': { id: 'cell_B2', q: 1, r: 1, x: 96.1288, y: 55.5 },
    '1,2': { id: 'cell_B3', q: 1, r: 2, x: 160.2147, y: 55.5 },
    '1,3': { id: 'cell_B4', q: 1, r: 3, x: 224.3006, y: 55.5 },
    '2,-1': { id: 'cell_C1', q: 2, r: -1, x: 0.0, y: 111.0 },
    '2,0': { id: 'cell_C2', q: 2, r: 0, x: 64.0859, y: 111.0 },
    '2,1': { id: 'cell_C3', q: 2, r: 1, x: 128.1718, y: 111.0 },
    '2,2': { id: 'cell_C4', q: 2, r: 2, x: 192.2576, y: 111.0 },
    '2,3': { id: 'cell_C5', q: 2, r: 3, x: 256.3435, y: 111.0 },
    '3,-1': { id: 'cell_D1', q: 3, r: -1, x: 32.0429, y: 166.5 },
    '3,0': { id: 'cell_D2', q: 3, r: 0, x: 96.1288, y: 166.5 },
    '3,1': { id: 'cell_D3', q: 3, r: 1, x: 160.2147, y: 166.5 },
    '3,2': { id: 'cell_D4', q: 3, r: 2, x: 224.3006, y: 166.5 },
    '4,-2': { id: 'cell_E1', q: 4, r: -2, x: 0.0, y: 222.0 },
    '4,-1': { id: 'cell_E2', q: 4, r: -1, x: 64.0859, y: 222.0 },
    '4,0': { id: 'cell_E3', q: 4, r: 0, x: 128.1718, y: 222.0 },
    '4,1': { id: 'cell_E4', q: 4, r: 1, x: 192.2576, y: 222.0 },
    '4,2': { id: 'cell_E5', q: 4, r: 2, x: 256.3435, y: 222.0 },
  },
  island: {
    '0,0': { id: 'cell_A1', q: 0, r: 0, x: 0.0, y: 0.0 },
    '0,1': { id: 'cell_A2', q: 0, r: 1, x: 64.0859, y: 0.0 },
    '0,2': { id: 'cell_A3', q: 0, r: 2, x: 128.1718, y: 0.0 },
    '0,3': { id: 'cell_A4', q: 0, r: 3, x: 192.2576, y: 0.0 },
    '1,0': { id: 'cell_B1', q: 1, r: 0, x: 32.0429, y: 55.5 },
    '1,1': { id: 'cell_B2', q: 1, r: 1, x: 96.1288, y: 55.5 },
    '1,2': { id: 'cell_B3', q: 1, r: 2, x: 160.2147, y: 55.5 },
    '2,-1': { id: 'cell_C1', q: 2, r: -1, x: 0.0, y: 111.0 },
    '2,0': { id: 'cell_C2', q: 2, r: 0, x: 64.0859, y: 111.0 },
    '2,1': { id: 'cell_C3', q: 2, r: 1, x: 128.1718, y: 111.0 },
    '2,2': { id: 'cell_C4', q: 2, r: 2, x: 192.2576, y: 111.0 },
    '3,-1': { id: 'cell_D1', q: 3, r: -1, x: 32.0429, y: 166.5 },
    '3,0': { id: 'cell_D2', q: 3, r: 0, x: 96.1288, y: 166.5 },
    '3,1': { id: 'cell_D3', q: 3, r: 1, x: 160.2147, y: 166.5 },
    '4,-2': { id: 'cell_E1', q: 4, r: -2, x: 0.0, y: 222.0 },
    '4,-1': { id: 'cell_E2', q: 4, r: -1, x: 64.0859, y: 222.0 },
    '4,0': { id: 'cell_E3', q: 4, r: 0, x: 128.1718, y: 222.0 },
    '4,1': { id: 'cell_E4', q: 4, r: 1, x: 192.2576, y: 222.0 },
    '5,-2': { id: 'cell_F1', q: 5, r: -2, x: 32.0429, y: 277.5 },
    '5,-1': { id: 'cell_F2', q: 5, r: -1, x: 96.1288, y: 277.5 },
    '5,0': { id: 'cell_F3', q: 5, r: 0, x: 160.2147, y: 277.5 },
    '6,-3': { id: 'cell_G1', q: 6, r: -3, x: 0.0, y: 333.0 },
    '6,-2': { id: 'cell_G2', q: 6, r: -2, x: 64.0859, y: 333.0 },
    '6,-1': { id: 'cell_G3', q: 6, r: -1, x: 128.1718, y: 333.0 },
    '6,0': { id: 'cell_G4', q: 6, r: 0, x: 192.2576, y: 333.0 },
  },
};
export const BOARD_NEIGHBORS: Record<BoardSide, Record<string, readonly string[]>> = {
  river: {
    cell_A1: ["cell_B1", "cell_A2"],
    cell_A2: ["cell_B2", "cell_A3", "cell_A1", "cell_B1"],
    cell_A3: ["cell_B3", "cell_A4", "cell_A2", "cell_B2"],
    cell_A4: ["cell_B4", "cell_A5", "cell_A3", "cell_B3"],
    cell_A5: ["cell_A4", "cell_B4"],
    cell_B1: ["cell_C2", "cell_A1", "cell_B2", "cell_C1", "cell_A2"],
    cell_B2: ["cell_C3", "cell_A2", "cell_B3", "cell_B1", "cell_C2", "cell_A3"],
    cell_B3: ["cell_C4", "cell_A3", "cell_B4", "cell_B2", "cell_C3", "cell_A4"],
    cell_B4: ["cell_C5", "cell_A4", "cell_B3", "cell_C4", "cell_A5"],
    cell_C1: ["cell_D1", "cell_C2", "cell_B1"],
    cell_C2: ["cell_D2", "cell_B1", "cell_C3", "cell_C1", "cell_D1", "cell_B2"],
    cell_C3: ["cell_D3", "cell_B2", "cell_C4", "cell_C2", "cell_D2", "cell_B3"],
    cell_C4: ["cell_D4", "cell_B3", "cell_C5", "cell_C3", "cell_D3", "cell_B4"],
    cell_C5: ["cell_B4", "cell_C4", "cell_D4"],
    cell_D1: ["cell_E2", "cell_C1", "cell_D2", "cell_E1", "cell_C2"],
    cell_D2: ["cell_E3", "cell_C2", "cell_D3", "cell_D1", "cell_E2", "cell_C3"],
    cell_D3: ["cell_E4", "cell_C3", "cell_D4", "cell_D2", "cell_E3", "cell_C4"],
    cell_D4: ["cell_E5", "cell_C4", "cell_D3", "cell_E4", "cell_C5"],
    cell_E1: ["cell_E2", "cell_D1"],
    cell_E2: ["cell_D1", "cell_E3", "cell_E1", "cell_D2"],
    cell_E3: ["cell_D2", "cell_E4", "cell_E2", "cell_D3"],
    cell_E4: ["cell_D3", "cell_E5", "cell_E3", "cell_D4"],
    cell_E5: ["cell_D4", "cell_E4"],
  },
  island: {
    cell_A1: ["cell_B1", "cell_A2"],
    cell_A2: ["cell_B2", "cell_A3", "cell_A1", "cell_B1"],
    cell_A3: ["cell_B3", "cell_A4", "cell_A2", "cell_B2"],
    cell_A4: ["cell_A3", "cell_B3"],
    cell_B1: ["cell_C2", "cell_A1", "cell_B2", "cell_C1", "cell_A2"],
    cell_B2: ["cell_C3", "cell_A2", "cell_B3", "cell_B1", "cell_C2", "cell_A3"],
    cell_B3: ["cell_C4", "cell_A3", "cell_B2", "cell_C3", "cell_A4"],
    cell_C1: ["cell_D1", "cell_C2", "cell_B1"],
    cell_C2: ["cell_D2", "cell_B1", "cell_C3", "cell_C1", "cell_D1", "cell_B2"],
    cell_C3: ["cell_D3", "cell_B2", "cell_C4", "cell_C2", "cell_D2", "cell_B3"],
    cell_C4: ["cell_B3", "cell_C3", "cell_D3"],
    cell_D1: ["cell_E2", "cell_C1", "cell_D2", "cell_E1", "cell_C2"],
    cell_D2: ["cell_E3", "cell_C2", "cell_D3", "cell_D1", "cell_E2", "cell_C3"],
    cell_D3: ["cell_E4", "cell_C3", "cell_D2", "cell_E3", "cell_C4"],
    cell_E1: ["cell_F1", "cell_E2", "cell_D1"],
    cell_E2: ["cell_F2", "cell_D1", "cell_E3", "cell_E1", "cell_F1", "cell_D2"],
    cell_E3: ["cell_F3", "cell_D2", "cell_E4", "cell_E2", "cell_F2", "cell_D3"],
    cell_E4: ["cell_D3", "cell_E3", "cell_F3"],
    cell_F1: ["cell_G2", "cell_E1", "cell_F2", "cell_G1", "cell_E2"],
    cell_F2: ["cell_G3", "cell_E2", "cell_F3", "cell_F1", "cell_G2", "cell_E3"],
    cell_F3: ["cell_G4", "cell_E3", "cell_F2", "cell_G3", "cell_E4"],
    cell_G1: ["cell_G2", "cell_F1"],
    cell_G2: ["cell_F1", "cell_G3", "cell_G1", "cell_F2"],
    cell_G3: ["cell_F2", "cell_G4", "cell_G2", "cell_F3"],
    cell_G4: ["cell_F3", "cell_G3"],
  },
};
/** 兼容旧引用：默认指向 A 面（river）；B 面请按 boardSide 取 BOARD_CELLS / BOARD_NEIGHBORS。 */
export const CELL_IDS: readonly string[] = BOARD_CELL_IDS.river;
export const CELL_COORDS: Record<string, { x: number; y: number; q: number; r: number }> = Object.fromEntries(
  RIVER_CELLS.map((c) => [c.id, { x: c.x, y: c.y, q: c.q, r: c.r }]),
);
export const CELL_NEIGHBORS: Record<string, readonly string[]> = BOARD_NEIGHBORS.river;

/** 按轴向坐标取格（不存在返回 null） */
export function cellAt(side: BoardSide, q: number, r: number): BoardCellDef | null {
  return BOARD_CELL_BY_QR[side][qrKey(q, r)] || null;
}
export function cellsOf(side: BoardSide): readonly BoardCellDef[] {
  return BOARD_CELLS[side];
}
export function neighborsOf(side: BoardSide, cid: string): readonly string[] {
  return BOARD_NEIGHBORS[side][cid] || [];
}

export interface CardPatternCell {
  /** 相对爪印格（anchor）的轴向偏移 */
  dq: number;
  dr: number;
  /** 该格顶端地形 */
  terr: TerrId;
  /** 该格叠放高度（1–3） */
  h: number;
  /** 建筑：恰好 2 层、红在顶、底为红/棕/灰（任意底） */
  building: boolean;
}
export interface AnimalCardDef {
  id: string;
  /** 官方卡号 1–32 */
  no: number;
  /** 卡上方块格数（= 该卡最多可放下的动物方块数） */
  cubes: number;
  /** 爪印落点格（居住格）在 pattern / habitat / px 中的下标 */
  anchor: number;
  /** 分值自上而下：[满分, …, 0]；points[cubesLeft] 为当前得分 */
  points: readonly number[];
  /** 卡面条纹色 = 爪印格的顶端地形色 */
  colorHint: string;
  /** 栖息地各格条件（与 pattern 同序；红顶建筑写作 red_top） */
  habitat: readonly { terr: string; h: number }[];
  /** 相对爪印格的轴向偏移（引擎匹配用） */
  pattern: readonly CardPatternCell[];
  /** 各格相对 pattern[0] 的像素偏移（与 BOARD 坐标同基向量；H5 小卡图案绘制用） */
  px: readonly (readonly [number, number])[];
}
export const ANIMAL_CARDS: readonly AnimalCardDef[] = [
  {
    id: 'card_01', no: 1, cubes: 3, anchor: 2, colorHint: 'terr_blue',
    points: [15, 9, 4, 0],
    habitat: [{ terr: 'terr_green', h: 3 }, { terr: 'terr_blue', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_green', h: 3, building: false },
      { dq: 1, dr: 0, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_02', no: 2, cubes: 3, anchor: 2, colorHint: 'terr_blue',
    points: [16, 10, 4, 0],
    habitat: [{ terr: 'terr_grey', h: 1 }, { terr: 'terr_grey', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_grey', h: 1, building: false },
      { dq: 0, dr: 1, terr: 'terr_grey', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [32.0429, -55.5], [-32.0429, -55.5]],
  },
  {
    id: 'card_03', no: 3, cubes: 4, anchor: 1, colorHint: 'terr_blue',
    points: [16, 10, 6, 3, 0],
    habitat: [{ terr: 'terr_grey', h: 3 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_grey', h: 3, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_04', no: 4, cubes: 3, anchor: 2, colorHint: 'terr_blue',
    points: [16, 10, 5, 0],
    habitat: [{ terr: 'terr_green', h: 1 }, { terr: 'terr_green', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 1, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_05', no: 5, cubes: 5, anchor: 1, colorHint: 'terr_blue',
    points: [15, 10, 6, 4, 2, 0],
    habitat: [{ terr: 'terr_green', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_06', no: 6, cubes: 4, anchor: 1, colorHint: 'terr_blue',
    points: [13, 8, 4, 2, 0],
    habitat: [{ terr: 'red_top', h: 2 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_07', no: 7, cubes: 3, anchor: 1, colorHint: 'terr_blue',
    points: [16, 10, 4, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_blue', h: 1 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 1, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_08', no: 8, cubes: 3, anchor: 2, colorHint: 'terr_red',
    points: [16, 10, 5, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_yellow', h: 1 }, { terr: 'red_top', h: 2 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_red', h: 2, building: true },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_09', no: 9, cubes: 3, anchor: 1, colorHint: 'terr_red',
    points: [17, 10, 5, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'red_top', h: 2 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: -1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_10', no: 10, cubes: 3, anchor: 1, colorHint: 'terr_red',
    points: [17, 10, 5, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'red_top', h: 2 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: -1, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_11', no: 11, cubes: 3, anchor: 1, colorHint: 'terr_red',
    points: [15, 9, 4, 0],
    habitat: [{ terr: 'terr_green', h: 3 }, { terr: 'red_top', h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 3, building: false },
      { dq: 0, dr: 0, terr: 'terr_red', h: 2, building: true },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_12', no: 12, cubes: 2, anchor: 1, colorHint: 'terr_red',
    points: [12, 5, 0],
    habitat: [{ terr: 'terr_green', h: 2 }, { terr: 'red_top', h: 2 }, { terr: 'terr_green', h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 2, building: false },
      { dq: 0, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: 0, dr: 1, terr: 'terr_green', h: 2, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_13', no: 13, cubes: 2, anchor: 1, colorHint: 'terr_green',
    points: [18, 8, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_green', h: 2 }, { terr: 'terr_yellow', h: 1 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 2, building: false },
      { dq: -1, dr: 1, terr: 'terr_yellow', h: 1, building: false },
      { dq: -1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-32.0429, -55.5], [-96.1288, -55.5]],
  },
  {
    id: 'card_14', no: 14, cubes: 2, anchor: 1, colorHint: 'terr_green',
    points: [11, 5, 0],
    habitat: [{ terr: 'terr_grey', h: 2 }, { terr: 'terr_green', h: 1 }, { terr: 'terr_grey', h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_grey', h: 2, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 1, terr: 'terr_grey', h: 2, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_15', no: 15, cubes: 3, anchor: 2, colorHint: 'terr_green',
    points: [17, 10, 5, 0],
    habitat: [{ terr: 'red_top', h: 2 }, { terr: 'terr_green', h: 1 }, { terr: 'terr_green', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: 1, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_16', no: 16, cubes: 3, anchor: 1, colorHint: 'terr_green',
    points: [14, 9, 4, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'terr_green', h: 2 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 2, building: false },
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_17', no: 17, cubes: 3, anchor: 1, colorHint: 'terr_green',
    points: [13, 8, 4, 0],
    habitat: [{ terr: 'red_top', h: 2 }, { terr: 'terr_green', h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_red', h: 2, building: true },
      { dq: 0, dr: 0, terr: 'terr_green', h: 2, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_18', no: 18, cubes: 4, anchor: 1, colorHint: 'terr_green',
    points: [15, 10, 6, 3, 0],
    habitat: [{ terr: 'terr_green', h: 1 }, { terr: 'terr_green', h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 2, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_19', no: 19, cubes: 3, anchor: 1, colorHint: 'terr_green',
    points: [16, 10, 4, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_green', h: 3 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 3, building: false },
      { dq: 0, dr: 1, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_20', no: 20, cubes: 3, anchor: 1, colorHint: 'terr_green',
    points: [18, 11, 5, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'terr_green', h: 3 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_green', h: 3, building: false },
      { dq: -1, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_21', no: 21, cubes: 3, anchor: 1, colorHint: 'terr_grey',
    points: [16, 10, 4, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'terr_grey', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 1, building: false },
      { dq: -1, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_22', no: 22, cubes: 4, anchor: 1, colorHint: 'terr_grey',
    points: [15, 10, 6, 3, 0],
    habitat: [{ terr: 'terr_green', h: 3 }, { terr: 'terr_grey', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 3, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_23', no: 23, cubes: 3, anchor: 2, colorHint: 'terr_grey',
    points: [16, 9, 4, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_grey', h: 1 }, { terr: 'terr_grey', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 1, dr: 0, terr: 'terr_grey', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_24', no: 24, cubes: 2, anchor: 1, colorHint: 'terr_grey',
    points: [11, 5, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'terr_grey', h: 2 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 2, building: false },
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [32.0429, -55.5]],
  },
  {
    id: 'card_25', no: 25, cubes: 2, anchor: 1, colorHint: 'terr_grey',
    points: [11, 5, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_grey', h: 3 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 3, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_26', no: 26, cubes: 4, anchor: 1, colorHint: 'terr_grey',
    points: [14, 9, 5, 2, 0],
    habitat: [{ terr: 'terr_yellow', h: 1 }, { terr: 'terr_grey', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_grey', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_27', no: 27, cubes: 2, anchor: 1, colorHint: 'terr_yellow',
    points: [9, 4, 0],
    habitat: [{ terr: 'red_top', h: 2 }, { terr: 'terr_yellow', h: 1 }, { terr: 'red_top', h: 2 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_red', h: 2, building: true },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: -1, dr: 0, terr: 'terr_red', h: 2, building: true },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_28', no: 28, cubes: 2, anchor: 2, colorHint: 'terr_yellow',
    points: [12, 5, 0],
    habitat: [{ terr: 'terr_grey', h: 2 }, { terr: 'terr_yellow', h: 1 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_grey', h: 2, building: false },
      { dq: 1, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
  {
    id: 'card_29', no: 29, cubes: 3, anchor: 1, colorHint: 'terr_yellow',
    points: [17, 10, 5, 0],
    habitat: [{ terr: 'terr_green', h: 2 }, { terr: 'terr_yellow', h: 1 }, { terr: 'terr_green', h: 2 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_green', h: 2, building: false },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: -1, dr: 0, terr: 'terr_green', h: 2, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-96.1288, -55.5]],
  },
  {
    id: 'card_30', no: 30, cubes: 2, anchor: 1, colorHint: 'terr_yellow',
    points: [12, 6, 0],
    habitat: [{ terr: 'terr_blue', h: 1 }, { terr: 'terr_yellow', h: 1 }, { terr: 'terr_blue', h: 1 }, { terr: 'terr_blue', h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: 'terr_blue', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
      { dq: -1, dr: 1, terr: 'terr_blue', h: 1, building: false },
      { dq: -1, dr: 0, terr: 'terr_blue', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-64.0859, 0.0], [-32.0429, -55.5], [-96.1288, -55.5]],
  },
  {
    id: 'card_31', no: 31, cubes: 5, anchor: 1, colorHint: 'terr_yellow',
    points: [17, 12, 8, 5, 2, 0],
    habitat: [{ terr: 'terr_green', h: 1 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: 'terr_green', h: 1, building: false },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5]],
  },
  {
    id: 'card_32', no: 32, cubes: 2, anchor: 2, colorHint: 'terr_yellow',
    points: [11, 5, 0],
    habitat: [{ terr: 'terr_green', h: 2 }, { terr: 'terr_green', h: 2 }, { terr: 'terr_yellow', h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: 'terr_green', h: 2, building: false },
      { dq: 1, dr: 0, terr: 'terr_green', h: 2, building: false },
      { dq: 0, dr: 0, terr: 'terr_yellow', h: 1, building: false },
    ],
    px: [[0.0, 0.0], [-32.0429, -55.5], [-64.0859, -111.0]],
  },
];
export const CARD_BY_ID: Record<string, AnimalCardDef> = Object.fromEntries(ANIMAL_CARDS.map((c) => [c.id, c]));

/** 树（1 绿 + 0/1/2 棕）：高度 1/2/3 → 1/3/7；无绿 0 分 */
export const TREE_SCORES: Record<number, number> = { 1: 1, 2: 3, 3: 7 };
/** 山（1–3 灰）：高度 1/2/3 → 1/3/7；孤立（无相邻山）0 分 */
export const MOUNTAIN_SCORES: Record<number, number> = { 1: 1, 2: 3, 3: 7 };
/** 田野：≥2 枚相连黄色 → 每片 5 分（更大仍只 5 分；单黄 0 分） */
export const FIELD_SCORE = 5;
/** 建筑：2 层红顶（底红/棕/灰）+ 相邻格顶层颜色 ≥3 种 → 5 分 */
export const BUILDING_SCORE = 5;
export const BUILDING_MIN_COLORS = 3;
/** A 面河流：最短路径长度 2/3/4/5/6 → 2/5/8/11/15；超过 6 每多 1 枚 +4；单蓝/无蓝 0 分 */
export const RIVER_SCORES: Record<number, number> = { 2: 2, 3: 5, 4: 8, 5: 11, 6: 15 };
export const RIVER_EXTRA_PER_TOKEN = 4;
/** B 面岛屿：每座（被蓝片分隔出的每组非蓝格，含空格）5 分；至少 1 座 */
export const ISLAND_SCORE = 5;

export const ZONE_IDS: readonly string[] = ['zone_1', 'zone_2', 'zone_3', 'zone_4', 'zone_5'];
/** 2–4 人：中央版图 5 区 × 3 枚；明卡 5 张 */
export const PLAYER_COUNT_RULES: Record<number, { zones: number; perZone: number; market: number }> = {
  2: { zones: 5, perZone: 3, market: 5 },
  3: { zones: 5, perZone: 3, market: 5 },
  4: { zones: 5, perZone: 3, market: 5 },
};

export const TOTAL_TOKENS = 120;
/** 盒内琥珀色动物方块 66 颗；官方 FAQ：用完可用替代品，相当于不限量。 */
export const BOX_CUBES = 66;
/** 引擎按「32 张动物卡的全部方块格数」作为公共储备上限（= 96），避免因 66 颗实物上限拦截合法领卡。 */
export const TOTAL_CUBES = 96;
export const TOTAL_CARDS = 32;
/** 每回合必做：从中央版图任一区取 3 枚并全部放到个人版图 */
export const TOKENS_PER_TURN = 3;
/** 个人版图上方未完成动物卡上限 4 张（完成卡移出版图旁，不占名额） */
export const HAND_LIMIT = 4;
/** 每回合最多拿 1 张动物卡；动物方块任意时机可放多次 */
export const CARD_TAKE_PER_TURN = 1;
export const MAX_STACK = 3;
/** 终局触发：任一玩家回合结束时个人版图空格 ≤ 2 */
export const ENDGAME_EMPTY_CELLS = 2;

export const DEFAULT_CONFIG: HabitatConfig = { boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'normal' };

