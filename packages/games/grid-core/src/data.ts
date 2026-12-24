import type {
  CityId,
  FuelId,
  GridBoardDef,
  GridCityDef,
  GridLinkDef,
  GridPlantDef,
  RegionId,
  Step,
} from './types';

export const GAME_ID = 'grid_core';
export const DEFAULT_SKIN_ID = 'grid_core.classic_grid';

export const FUEL_IDS: FuelId[] = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4'];
export const REGION_IDS: RegionId[] = ['region_1', 'region_2', 'region_3', 'region_4', 'region_5', 'region_6'];

export const FUEL_CAP: Record<FuelId, number> = {
  fuel_1: 24,
  fuel_2: 24,
  fuel_3: 24,
  fuel_4: 12,
};

export const INITIAL_FUEL_MARKET: Record<FuelId, number> = {
  fuel_1: 24,
  fuel_2: 18,
  fuel_3: 6,
  fuel_4: 2,
};

export const INITIAL_FUEL_SUPPLY: Record<FuelId, number> = {
  fuel_1: 0,
  fuel_2: 6,
  fuel_3: 18,
  fuel_4: 10,
};

export const URANIUM_PRICES: number[] = [16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

export const HOUSE_COST: [number, number, number] = [10, 15, 20];

export const INITIAL_MARKET: number[] = [3, 4, 5, 6, 7, 8, 9, 10];
export const TOP_PLANT = 13;

export const PAYMENT_TABLE: number[] = [10, 22, 33, 44, 54, 64, 73, 82, 90, 98, 105, 112, 118, 124, 129, 134, 138, 142, 145, 148, 150];

export interface PlayerCountRule {
  regionsInPlay: number;
  plantsToRemove: number;
  maxPlants: number;
  step2Cities: number;
  endCities: number;
}

export const PLAYER_COUNT_RULES: Record<number, PlayerCountRule> = {
  2: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 4, step2Cities: 10, endCities: 21 },
  3: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 3, step2Cities: 7, endCities: 17 },
  4: { regionsInPlay: 4, plantsToRemove: 4, maxPlants: 3, step2Cities: 7, endCities: 17 },
};

export const RESTOCK: Record<number, Record<Step, [number, number, number, number]>> = {
  2: { 1: [3, 2, 1, 1], 2: [4, 2, 2, 1], 3: [3, 4, 3, 1] },
  3: { 1: [4, 2, 1, 1], 2: [5, 3, 2, 1], 3: [3, 4, 3, 1] },
  4: { 1: [5, 3, 2, 1], 2: [6, 4, 3, 2], 3: [4, 5, 4, 2] },
};

function plant(number: number, kind: GridPlantDef['kind'], fuelCost: number, capacity: number): GridPlantDef {
  return { number, kind, fuelCost, capacity, storage: kind === 'eco' ? 0 : fuelCost * 2 };
}

export const ALL_PLANTS: GridPlantDef[] = [
  plant(3, 'fuel_2', 2, 1),
  plant(4, 'fuel_1', 2, 1),
  plant(5, 'hybrid', 2, 1),
  plant(6, 'fuel_3', 1, 1),
  plant(7, 'fuel_2', 3, 2),
  plant(8, 'fuel_1', 3, 2),
  plant(9, 'fuel_2', 1, 1),
  plant(10, 'fuel_1', 2, 2),
  plant(11, 'fuel_4', 1, 2),
  plant(12, 'hybrid', 2, 2),
  plant(13, 'eco', 0, 1),
  plant(14, 'fuel_3', 2, 2),
  plant(15, 'fuel_1', 2, 3),
  plant(16, 'fuel_2', 2, 3),
  plant(17, 'fuel_4', 1, 2),
  plant(18, 'eco', 0, 2),
  plant(19, 'fuel_3', 2, 3),
  plant(20, 'fuel_1', 3, 5),
  plant(21, 'hybrid', 2, 4),
  plant(22, 'eco', 0, 2),
  plant(23, 'fuel_4', 1, 3),
  plant(24, 'fuel_3', 2, 4),
  plant(25, 'fuel_1', 2, 5),
  plant(26, 'fuel_2', 2, 5),
  plant(27, 'eco', 0, 3),
  plant(28, 'fuel_4', 1, 4),
  plant(29, 'hybrid', 1, 4),
  plant(30, 'fuel_3', 3, 6),
  plant(31, 'fuel_1', 3, 6),
  plant(32, 'fuel_2', 3, 6),
  plant(33, 'eco', 0, 4),
  plant(34, 'fuel_4', 1, 5),
  plant(35, 'fuel_2', 1, 5),
  plant(36, 'fuel_1', 3, 7),
  plant(37, 'eco', 0, 4),
  plant(38, 'fuel_3', 3, 7),
  plant(39, 'fuel_4', 1, 6),
  plant(40, 'fuel_2', 2, 6),
  plant(42, 'fuel_1', 2, 6),
  plant(44, 'eco', 0, 5),
  plant(46, 'hybrid', 3, 7),
  plant(50, 'eco', 0, 6),
];

export const PLANT_BY_NUMBER: Record<number, GridPlantDef> = {};
for (const p of ALL_PLANTS) PLANT_BY_NUMBER[p.number] = p;

export const ALL_REGIONS: RegionId[] = [...REGION_IDS];

export const REGION_ADJACENCY: Record<RegionId, RegionId[]> = {
  region_1: ['region_2', 'region_3', 'region_4'],
  region_2: ['region_1', 'region_4'],
  region_3: ['region_1', 'region_4', 'region_5', 'region_6'],
  region_4: ['region_1', 'region_2', 'region_3', 'region_6'],
  region_5: ['region_3', 'region_6'],
  region_6: ['region_3', 'region_4', 'region_5'],
};

export const ALL_CITIES: GridCityDef[] = [
  { id: 'city_01', region: 'region_1', nameKey: 'city_01' },
  { id: 'city_02', region: 'region_1', nameKey: 'city_02' },
  { id: 'city_03', region: 'region_1', nameKey: 'city_03' },
  { id: 'city_04', region: 'region_1', nameKey: 'city_04' },
  { id: 'city_05', region: 'region_1', nameKey: 'city_05' },
  { id: 'city_06', region: 'region_1', nameKey: 'city_06' },
  { id: 'city_07', region: 'region_1', nameKey: 'city_07' },
  { id: 'city_08', region: 'region_2', nameKey: 'city_08' },
  { id: 'city_09', region: 'region_2', nameKey: 'city_09' },
  { id: 'city_10', region: 'region_2', nameKey: 'city_10' },
  { id: 'city_11', region: 'region_2', nameKey: 'city_11' },
  { id: 'city_12', region: 'region_2', nameKey: 'city_12' },
  { id: 'city_13', region: 'region_2', nameKey: 'city_13' },
  { id: 'city_14', region: 'region_2', nameKey: 'city_14' },
  { id: 'city_15', region: 'region_3', nameKey: 'city_15' },
  { id: 'city_16', region: 'region_3', nameKey: 'city_16' },
  { id: 'city_17', region: 'region_3', nameKey: 'city_17' },
  { id: 'city_18', region: 'region_3', nameKey: 'city_18' },
  { id: 'city_19', region: 'region_3', nameKey: 'city_19' },
  { id: 'city_20', region: 'region_3', nameKey: 'city_20' },
  { id: 'city_21', region: 'region_3', nameKey: 'city_21' },
  { id: 'city_22', region: 'region_4', nameKey: 'city_22' },
  { id: 'city_23', region: 'region_4', nameKey: 'city_23' },
  { id: 'city_24', region: 'region_4', nameKey: 'city_24' },
  { id: 'city_25', region: 'region_4', nameKey: 'city_25' },
  { id: 'city_26', region: 'region_4', nameKey: 'city_26' },
  { id: 'city_27', region: 'region_4', nameKey: 'city_27' },
  { id: 'city_28', region: 'region_4', nameKey: 'city_28' },
  { id: 'city_29', region: 'region_5', nameKey: 'city_29' },
  { id: 'city_30', region: 'region_5', nameKey: 'city_30' },
  { id: 'city_31', region: 'region_5', nameKey: 'city_31' },
  { id: 'city_32', region: 'region_5', nameKey: 'city_32' },
  { id: 'city_33', region: 'region_5', nameKey: 'city_33' },
  { id: 'city_34', region: 'region_5', nameKey: 'city_34' },
  { id: 'city_35', region: 'region_5', nameKey: 'city_35' },
  { id: 'city_36', region: 'region_6', nameKey: 'city_36' },
  { id: 'city_37', region: 'region_6', nameKey: 'city_37' },
  { id: 'city_38', region: 'region_6', nameKey: 'city_38' },
  { id: 'city_39', region: 'region_6', nameKey: 'city_39' },
  { id: 'city_40', region: 'region_6', nameKey: 'city_40' },
  { id: 'city_41', region: 'region_6', nameKey: 'city_41' },
  { id: 'city_42', region: 'region_6', nameKey: 'city_42' },
];

export const CITY_BY_ID: Record<string, GridCityDef> = {};
for (const c of ALL_CITIES) CITY_BY_ID[c.id] = c;

export const ALL_LINKS: GridLinkDef[] = [
  { a: 'city_01', b: 'city_02', cost: 3 },
  { a: 'city_01', b: 'city_04', cost: 9 },
  { a: 'city_01', b: 'city_03', cost: 12 },
  { a: 'city_02', b: 'city_03', cost: 13 },
  { a: 'city_03', b: 'city_04', cost: 12 },
  { a: 'city_03', b: 'city_05', cost: 24 },
  { a: 'city_04', b: 'city_05', cost: 9 },
  { a: 'city_05', b: 'city_06', cost: 14 },
  { a: 'city_05', b: 'city_07', cost: 0 },
  { a: 'city_02', b: 'city_08', cost: 24 },
  { a: 'city_03', b: 'city_08', cost: 23 },
  { a: 'city_03', b: 'city_14', cost: 8 },
  { a: 'city_07', b: 'city_14', cost: 21 },
  { a: 'city_08', b: 'city_14', cost: 27 },
  { a: 'city_08', b: 'city_11', cost: 14 },
  { a: 'city_08', b: 'city_09', cost: 9 },
  { a: 'city_09', b: 'city_11', cost: 9 },
  { a: 'city_09', b: 'city_10', cost: 3 },
  { a: 'city_10', b: 'city_11', cost: 9 },
  { a: 'city_10', b: 'city_12', cost: 14 },
  { a: 'city_11', b: 'city_12', cost: 15 },
  { a: 'city_11', b: 'city_14', cost: 18 },
  { a: 'city_11', b: 'city_13', cost: 27 },
  { a: 'city_12', b: 'city_13', cost: 18 },
  { a: 'city_14', b: 'city_13', cost: 28 },
  { a: 'city_07', b: 'city_13', cost: 13 },
  { a: 'city_04', b: 'city_15', cost: 17 },
  { a: 'city_04', b: 'city_17', cost: 18 },
  { a: 'city_05', b: 'city_17', cost: 18 },
  { a: 'city_06', b: 'city_17', cost: 8 },
  { a: 'city_06', b: 'city_18', cost: 13 },
  { a: 'city_15', b: 'city_16', cost: 6 },
  { a: 'city_15', b: 'city_17', cost: 6 },
  { a: 'city_16', b: 'city_17', cost: 5 },
  { a: 'city_16', b: 'city_18', cost: 12 },
  { a: 'city_17', b: 'city_18', cost: 8 },
  { a: 'city_18', b: 'city_19', cost: 10 },
  { a: 'city_18', b: 'city_20', cost: 7 },
  { a: 'city_19', b: 'city_20', cost: 12 },
  { a: 'city_20', b: 'city_21', cost: 6 },
  { a: 'city_13', b: 'city_25', cost: 21 },
  { a: 'city_13', b: 'city_24', cost: 16 },
  { a: 'city_13', b: 'city_23', cost: 15 },
  { a: 'city_13', b: 'city_22', cost: 16 },
  { a: 'city_07', b: 'city_22', cost: 16 },
  { a: 'city_06', b: 'city_22', cost: 5 },
  { a: 'city_18', b: 'city_22', cost: 8 },
  { a: 'city_19', b: 'city_22', cost: 6 },
  { a: 'city_19', b: 'city_26', cost: 7 },
  { a: 'city_22', b: 'city_23', cost: 8 },
  { a: 'city_23', b: 'city_24', cost: 3 },
  { a: 'city_24', b: 'city_25', cost: 5 },
  { a: 'city_22', b: 'city_26', cost: 12 },
  { a: 'city_23', b: 'city_26', cost: 14 },
  { a: 'city_24', b: 'city_26', cost: 12 },
  { a: 'city_24', b: 'city_27', cost: 12 },
  { a: 'city_25', b: 'city_27', cost: 8 },
  { a: 'city_26', b: 'city_27', cost: 7 },
  { a: 'city_26', b: 'city_28', cost: 6 },
  { a: 'city_27', b: 'city_28', cost: 11 },
  { a: 'city_16', b: 'city_29', cost: 15 },
  { a: 'city_18', b: 'city_29', cost: 7 },
  { a: 'city_20', b: 'city_29', cost: 4 },
  { a: 'city_20', b: 'city_31', cost: 7 },
  { a: 'city_29', b: 'city_30', cost: 7 },
  { a: 'city_29', b: 'city_31', cost: 6 },
  { a: 'city_30', b: 'city_33', cost: 8 },
  { a: 'city_30', b: 'city_31', cost: 7 },
  { a: 'city_31', b: 'city_35', cost: 6 },
  { a: 'city_32', b: 'city_33', cost: 3 },
  { a: 'city_33', b: 'city_34', cost: 0 },
  { a: 'city_34', b: 'city_35', cost: 3 },
  { a: 'city_27', b: 'city_40', cost: 16 },
  { a: 'city_28', b: 'city_40', cost: 9 },
  { a: 'city_28', b: 'city_36', cost: 3 },
  { a: 'city_19', b: 'city_36', cost: 12 },
  { a: 'city_21', b: 'city_36', cost: 5 },
  { a: 'city_20', b: 'city_38', cost: 15 },
  { a: 'city_31', b: 'city_38', cost: 7 },
  { a: 'city_35', b: 'city_37', cost: 5 },
  { a: 'city_37', b: 'city_38', cost: 3 },
  { a: 'city_36', b: 'city_38', cost: 7 },
  { a: 'city_36', b: 'city_39', cost: 7 },
  { a: 'city_38', b: 'city_39', cost: 7 },
  { a: 'city_39', b: 'city_40', cost: 0 },
  { a: 'city_40', b: 'city_41', cost: 4 },
  { a: 'city_41', b: 'city_42', cost: 4 },
];

export const USA_BOARD: GridBoardDef = {
  id: 'usa',
  regions: ALL_REGIONS,
  regionAdjacency: REGION_ADJACENCY,
  cities: ALL_CITIES,
  links: ALL_LINKS,
};

export const BOARDS: Record<string, GridBoardDef> = { usa: USA_BOARD };
