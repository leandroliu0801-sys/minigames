import type { HabitatConfig } from './types';

export const GAME_ID = 'habitat_core';
export const DEFAULT_SKIN_ID = 'cat_patisserie';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export type TerrId =
  | "terr_grey"
  | "terr_blue"
  | "terr_brown"
  | "terr_green"
  | "terr_yellow"
  | "terr_red";
export const TERR_IDS: readonly TerrId[] = ["terr_grey","terr_blue","terr_brown","terr_green","terr_yellow","terr_red"];
export const TERR_COUNTS: Record<TerrId, number> = {
  "terr_grey": 23,
  "terr_blue": 23,
  "terr_brown": 21,
  "terr_green": 19,
  "terr_yellow": 19,
  "terr_red": 15,
};

export const CELL_IDS: readonly string[] = ["cell_A1","cell_A2","cell_A3","cell_B1","cell_B2","cell_B3","cell_B4","cell_C1","cell_C2","cell_C3","cell_C4","cell_C5","cell_D1","cell_D2","cell_D3","cell_D4","cell_E1","cell_E2","cell_E3"];
/** Logical centre coordinates of the 19 pointy-top cells (prototype layout geometry). */
export const CELL_COORDS: Record<string, { x: number; y: number; q: number; r: number }> = {
  "cell_A1": { x: 100.12881982007268, y: 41, q: 0, r: 0 },
  "cell_A2": { x: 164.21469970012112, y: 41, q: 0, r: 1 },
  "cell_A3": { x: 228.30057958016957, y: 41, q: 0, r: 2 },
  "cell_B1": { x: 68.08587988004845, y: 96.5, q: 1, r: 0 },
  "cell_B2": { x: 132.1717597600969, y: 96.5, q: 1, r: 1 },
  "cell_B3": { x: 196.25763964014533, y: 96.5, q: 1, r: 2 },
  "cell_B4": { x: 260.3435195201938, y: 96.5, q: 1, r: 3 },
  "cell_C1": { x: 36.042939940024226, y: 152, q: 2, r: 0 },
  "cell_C2": { x: 100.12881982007268, y: 152, q: 2, r: 1 },
  "cell_C3": { x: 164.21469970012112, y: 152, q: 2, r: 2 },
  "cell_C4": { x: 228.3005795801696, y: 152, q: 2, r: 3 },
  "cell_C5": { x: 292.386459460218, y: 152, q: 2, r: 4 },
  "cell_D1": { x: 68.08587988004845, y: 207.5, q: 3, r: 0 },
  "cell_D2": { x: 132.1717597600969, y: 207.5, q: 3, r: 1 },
  "cell_D3": { x: 196.25763964014533, y: 207.5, q: 3, r: 2 },
  "cell_D4": { x: 260.3435195201938, y: 207.5, q: 3, r: 3 },
  "cell_E1": { x: 100.12881982007268, y: 263, q: 4, r: 0 },
  "cell_E2": { x: 164.21469970012112, y: 263, q: 4, r: 1 },
  "cell_E3": { x: 228.30057958016957, y: 263, q: 4, r: 2 },
};
export const CELL_NEIGHBORS: Record<string, readonly string[]> = {
  "cell_A1": ["cell_A2","cell_B1","cell_B2"],
  "cell_A2": ["cell_A1","cell_A3","cell_B2","cell_B3"],
  "cell_A3": ["cell_A2","cell_B3","cell_B4"],
  "cell_B1": ["cell_A1","cell_B2","cell_C1","cell_C2"],
  "cell_B2": ["cell_A1","cell_A2","cell_B1","cell_B3","cell_C2","cell_C3"],
  "cell_B3": ["cell_A2","cell_A3","cell_B2","cell_B4","cell_C3","cell_C4"],
  "cell_B4": ["cell_A3","cell_B3","cell_C4","cell_C5"],
  "cell_C1": ["cell_B1","cell_C2","cell_D1"],
  "cell_C2": ["cell_B1","cell_B2","cell_C1","cell_C3","cell_D1","cell_D2"],
  "cell_C3": ["cell_B2","cell_B3","cell_C2","cell_C4","cell_D2","cell_D3"],
  "cell_C4": ["cell_B3","cell_B4","cell_C3","cell_C5","cell_D3","cell_D4"],
  "cell_C5": ["cell_B4","cell_C4","cell_D4"],
  "cell_D1": ["cell_C1","cell_C2","cell_D2","cell_E1"],
  "cell_D2": ["cell_C2","cell_C3","cell_D1","cell_D3","cell_E1","cell_E2"],
  "cell_D3": ["cell_C3","cell_C4","cell_D2","cell_D4","cell_E2","cell_E3"],
  "cell_D4": ["cell_C4","cell_C5","cell_D3","cell_E3"],
  "cell_E1": ["cell_D1","cell_D2","cell_E2"],
  "cell_E2": ["cell_D2","cell_D3","cell_E1","cell_E3"],
  "cell_E3": ["cell_D3","cell_D4","cell_E2"],
};
export const CELL_SIZE = 37;

export interface AnimalCardDef {
  id: string;
  cubes: number;
  anchor: number;
  points: readonly number[];
  colorHint: string;
  habitat: readonly { terr: string; h: number }[];
  px: readonly (readonly [number, number])[];
}
export const ANIMAL_CARDS: readonly AnimalCardDef[] = [
  { id: "card_01", cubes: 1, anchor: 0, points: [4,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_02", cubes: 1, anchor: 0, points: [4,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_03", cubes: 1, anchor: 0, points: [3,0], colorHint: "terr_yellow", habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_04", cubes: 1, anchor: 0, points: [3,0], colorHint: "terr_blue", habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_05", cubes: 1, anchor: 0, points: [5,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_06", cubes: 1, anchor: 0, points: [5,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_07", cubes: 1, anchor: 0, points: [5,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_08", cubes: 2, anchor: 0, points: [6,3,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_09", cubes: 2, anchor: 0, points: [6,3,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_10", cubes: 2, anchor: 0, points: [5,2,0], colorHint: "terr_yellow", habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_11", cubes: 2, anchor: 0, points: [5,2,0], colorHint: "terr_blue", habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_12", cubes: 2, anchor: 0, points: [7,3,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_13", cubes: 2, anchor: 0, points: [7,3,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_14", cubes: 2, anchor: 0, points: [8,4,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_15", cubes: 2, anchor: 0, points: [8,4,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_16", cubes: 3, anchor: 1, points: [9,5,2,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 111]] },
  { id: "card_17", cubes: 3, anchor: 1, points: [9,5,2,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 111]] },
  { id: "card_18", cubes: 3, anchor: 1, points: [8,4,1,0], colorHint: "terr_yellow", habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 111]] },
  { id: "card_19", cubes: 3, anchor: 1, points: [8,4,1,0], colorHint: "terr_blue", habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 111]] },
  { id: "card_20", cubes: 3, anchor: 0, points: [11,6,2,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 3 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_21", cubes: 3, anchor: 0, points: [11,6,2,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 3 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5]] },
  { id: "card_22", cubes: 3, anchor: 0, points: [10,5,2,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0]] },
  { id: "card_23", cubes: 3, anchor: 0, points: [10,5,2,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_blue", h: 1 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0]] },
  { id: "card_24", cubes: 3, anchor: 2, points: [9,4,1,0], colorHint: "terr_yellow", habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0]] },
  { id: "card_25", cubes: 4, anchor: 3, points: [12,8,4,1,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_26", cubes: 4, anchor: 3, points: [12,8,4,1,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_27", cubes: 4, anchor: 3, points: [11,7,3,1,0], colorHint: "terr_yellow", habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_28", cubes: 4, anchor: 3, points: [11,7,3,1,0], colorHint: "terr_blue", habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_29", cubes: 4, anchor: 0, points: [13,8,4,1,0], colorHint: "terr_grey", habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_30", cubes: 4, anchor: 0, points: [13,8,4,1,0], colorHint: "terr_green", habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_31", cubes: 4, anchor: 0, points: [12,7,3,1,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_green", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0], [96.1288, 55.5]] },
  { id: "card_32", cubes: 4, anchor: 0, points: [14,9,4,1,0], colorHint: "terr_red", habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }], px: [[0, 0], [32.0429, 55.5], [64.0859, 0]] },
];
export const CARD_BY_ID: Record<string, AnimalCardDef> = Object.fromEntries(ANIMAL_CARDS.map((c) => [c.id, c]));

export const TREE_SCORES: Record<number, number> = {"1":1,"2":3,"3":7};
export const MOUNTAIN_SCORES: Record<number, number> = {"1":1,"2":3,"3":7};
export const FIELD_SCORE = 5;
export const BUILDING_SCORE = 5;
export const RIVER_SCORES: Record<number, number> = {"2":2,"3":5,"4":8,"5":11,"6":15};
export const ISLAND_SCORE = 5;

export const ZONE_IDS: readonly string[] = ["zone_1","zone_2","zone_3","zone_4","zone_5"];
export const PLAYER_COUNT_RULES: Record<number, { zones: number; perZone: number; market: number }> = {
  2: {"zones":5,"perZone":3,"market":5},
  3: {"zones":5,"perZone":3,"market":5},
  4: {"zones":5,"perZone":3,"market":5},
};

export const TOTAL_TOKENS = 120;
export const TOTAL_CUBES = 66;
export const TOTAL_CARDS = 32;
export const TOKENS_PER_TURN = 3;
export const HAND_LIMIT = 4;
export const MAX_STACK = 3;
export const ENDGAME_EMPTY_CELLS = 2;

export const DEFAULT_CONFIG: HabitatConfig = { boardSide: 'river', turnTimeoutSeconds: 120 };
