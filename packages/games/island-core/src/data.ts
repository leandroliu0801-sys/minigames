import type {
  BuildingCategory,
  BuildingDef,
  BuildingId,
  EndReason,
  GoodId,
  IslandConfig,
  IslandTileId,
  PlantationId,
  PlayerCountRule,
  RoleId,
} from './types';

/** Every number here is transcribed 1:1 from docs/games/island-core/data-appendix.md. */

export const GAME_ID = 'island_core';
export const DEFAULT_SKIN_ID = 'island_core.cat_patisserie';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export const TURN_TIMEOUT_OPTIONS: readonly number[] = [60, 120, 180, 300];
export const DEFAULT_TURN_TIMEOUT = 120;
export const DEFAULT_CONFIG: IslandConfig = { turnTimeoutSeconds: DEFAULT_TURN_TIMEOUT, difficulty: 'normal' };

export const GOOD_IDS: readonly GoodId[] = ['good_corn', 'good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee'];
export const PLANTATION_IDS: readonly PlantationId[] = [
  'plant_corn',
  'plant_indigo',
  'plant_sugar',
  'plant_tobacco',
  'plant_coffee',
];
export const ISLAND_TILE_IDS: readonly IslandTileId[] = [...PLANTATION_IDS, 'quarry'];
export const ROLE_IDS: readonly RoleId[] = [
  'role_settler',
  'role_mayor',
  'role_builder',
  'role_craftsman',
  'role_trader',
  'role_captain',
  'role_prospector',
];
export const BUILDING_IDS: readonly BuildingId[] = [
  'bld_small_indigo',
  'bld_small_sugar',
  'bld_indigo',
  'bld_sugar',
  'bld_tobacco',
  'bld_coffee',
  'bld_small_market',
  'bld_hacienda',
  'bld_construction_hut',
  'bld_small_warehouse',
  'bld_hospice',
  'bld_office',
  'bld_large_market',
  'bld_large_warehouse',
  'bld_factory',
  'bld_university',
  'bld_harbor',
  'bld_wharf',
  'bld_guild_hall',
  'bld_residence',
  'bld_fortress',
  'bld_customs_house',
  'bld_city_hall',
];
export const END_REASONS: readonly EndReason[] = ['colonists', 'city12', 'vp_pool'];

/* ---------------------------------------------------------------- goods */

export const GOOD_PRICE: Record<GoodId, number> = {
  good_corn: 0,
  good_indigo: 1,
  good_sugar: 2,
  good_tobacco: 3,
  good_coffee: 4,
};

export const PLANT_OF_GOOD: Record<GoodId, PlantationId> = {
  good_corn: 'plant_corn',
  good_indigo: 'plant_indigo',
  good_sugar: 'plant_sugar',
  good_tobacco: 'plant_tobacco',
  good_coffee: 'plant_coffee',
};

export const GOOD_OF_PLANT: Record<PlantationId, GoodId> = {
  plant_corn: 'good_corn',
  plant_indigo: 'good_indigo',
  plant_sugar: 'good_sugar',
  plant_tobacco: 'good_tobacco',
  plant_coffee: 'good_coffee',
};

/** Standard production building of each good (corn needs none). */
export const PRODUCTION_BUILDING: Partial<Record<GoodId, BuildingId>> = {
  good_indigo: 'bld_indigo',
  good_sugar: 'bld_sugar',
  good_tobacco: 'bld_tobacco',
  good_coffee: 'bld_coffee',
};

/** Every building that can produce the good (small + large), in matching order. */
export const PRODUCTION_BUILDINGS_BY_GOOD: Record<GoodId, readonly BuildingId[]> = {
  good_corn: [],
  good_indigo: ['bld_small_indigo', 'bld_indigo'],
  good_sugar: ['bld_small_sugar', 'bld_sugar'],
  good_tobacco: ['bld_tobacco'],
  good_coffee: ['bld_coffee'],
};

export const SMALL_PRODUCTION_IDS: readonly BuildingId[] = ['bld_small_indigo', 'bld_small_sugar'];
export const LARGE_PRODUCTION_IDS: readonly BuildingId[] = ['bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee'];
export const LARGE_BUILDING_IDS: readonly BuildingId[] = [
  'bld_guild_hall',
  'bld_residence',
  'bld_fortress',
  'bld_customs_house',
  'bld_city_hall',
];

/* ------------------------------------------------------------ buildings */

function bld(
  id: BuildingId,
  cat: BuildingCategory,
  cost: number,
  vp: number,
  col: 1 | 2 | 3 | 4,
  cap: number,
  spaces: 1 | 2,
): BuildingDef {
  return { id, cat, cost, vp, col, cap, spaces };
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  bld_small_indigo: bld('bld_small_indigo', 'production', 1, 1, 1, 1, 1),
  bld_small_sugar: bld('bld_small_sugar', 'production', 2, 1, 1, 1, 1),
  bld_indigo: bld('bld_indigo', 'production', 3, 2, 2, 3, 1),
  bld_sugar: bld('bld_sugar', 'production', 4, 2, 2, 3, 1),
  bld_tobacco: bld('bld_tobacco', 'production', 5, 3, 3, 3, 1),
  bld_coffee: bld('bld_coffee', 'production', 6, 3, 3, 2, 1),
  bld_small_market: bld('bld_small_market', 'small_violet', 1, 1, 1, 1, 1),
  bld_hacienda: bld('bld_hacienda', 'small_violet', 2, 1, 1, 1, 1),
  bld_construction_hut: bld('bld_construction_hut', 'small_violet', 2, 1, 1, 1, 1),
  bld_small_warehouse: bld('bld_small_warehouse', 'small_violet', 3, 1, 1, 1, 1),
  bld_hospice: bld('bld_hospice', 'small_violet', 4, 2, 2, 1, 1),
  bld_office: bld('bld_office', 'small_violet', 5, 2, 2, 1, 1),
  bld_large_market: bld('bld_large_market', 'small_violet', 5, 2, 2, 1, 1),
  bld_large_warehouse: bld('bld_large_warehouse', 'small_violet', 6, 2, 2, 1, 1),
  bld_factory: bld('bld_factory', 'small_violet', 7, 3, 3, 1, 1),
  bld_university: bld('bld_university', 'small_violet', 8, 3, 3, 1, 1),
  bld_harbor: bld('bld_harbor', 'small_violet', 8, 3, 3, 1, 1),
  bld_wharf: bld('bld_wharf', 'small_violet', 9, 3, 3, 1, 1),
  bld_guild_hall: bld('bld_guild_hall', 'large_violet', 10, 4, 4, 1, 2),
  bld_residence: bld('bld_residence', 'large_violet', 10, 4, 4, 1, 2),
  bld_fortress: bld('bld_fortress', 'large_violet', 10, 4, 4, 1, 2),
  bld_customs_house: bld('bld_customs_house', 'large_violet', 10, 4, 4, 1, 2),
  bld_city_hall: bld('bld_city_hall', 'large_violet', 10, 4, 4, 1, 2),
};

export const BUILDING_INDEX: Record<BuildingId, number> = BUILDING_IDS.reduce(
  (acc, id, i) => {
    acc[id] = i;
    return acc;
  },
  {} as Record<BuildingId, number>,
);

/* ------------------------------------------------- derived rule numbers */

export const COLUMN_QUARRY_LIMIT: readonly number[] = [1, 2, 3, 4];
/** Index = number of kinds actually produced (0..5). */
export const FACTORY_INCOME: readonly number[] = [0, 0, 1, 2, 3, 5];
/** Index = filled island tiles (0..12): <=9 -> 4, 10 -> 5, 11 -> 6, 12 -> 7. */
export const RESIDENCE_BONUS: readonly number[] = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7];
export const GUILD_HALL_WEIGHTS = { small: 1, large: 2 } as const;
export const FORTRESS_DIVISOR = 3;
export const CUSTOMS_HOUSE_DIVISOR = 4;
export const CITY_HALL_PER_VIOLET = 1;
export const HARBOR_VP = 1;
export const CAPTAIN_FIRST_LOAD_VP = 1;
export const WHARF_USES_PER_PHASE = 1;
export const WHARF_CAPACITY = 11;
export const WAREHOUSE_SLOTS = { small: 1, large: 2, windrose: 1 } as const;
export const TRADING_HOUSE_CAPACITY = 4;
export const ISLAND_SPACES = 12;
export const CITY_SPACES = 12;
export const MAX_PER_BUILDING = 1;
export const SMALL_MARKET_BONUS = 1;
export const LARGE_MARKET_BONUS = 2;
export const ROLE_QUOTA: Record<number, number> = { 2: 3, 3: 1, 4: 1 };
export const UNSELECTED_ROLE_BONUS = 1;

/** Full physical sets (for the conservation summary; 2/3/4 players use subsets). */
export const VP_POOL_ALL = 122;
export const DOUBLOONS_ALL = 86;
export const COLONISTS_ALL = 100;

export function buildingCapacity(id: BuildingId): number {
  return BUILDINGS[id] ? BUILDINGS[id].cap : 0;
}

export function buildingSpaces(id: BuildingId): 1 | 2 | 0 {
  return BUILDINGS[id] ? BUILDINGS[id].spaces : 0;
}

/* ------------------------------------------------------- player counts */

export const GOODS_SUPPLY_34: Record<GoodId, number> = {
  good_corn: 10,
  good_indigo: 11,
  good_sugar: 11,
  good_tobacco: 9,
  good_coffee: 9,
};
export const GOODS_SUPPLY_2: Record<GoodId, number> = {
  good_corn: 8,
  good_indigo: 9,
  good_sugar: 9,
  good_tobacco: 7,
  good_coffee: 7,
};
export const PLANT_COUNTS_34: Record<PlantationId, number> = {
  plant_corn: 10,
  plant_indigo: 12,
  plant_sugar: 11,
  plant_tobacco: 9,
  plant_coffee: 8,
};
export const PLANT_COUNTS_2: Record<PlantationId, number> = {
  plant_corn: 7,
  plant_indigo: 9,
  plant_sugar: 8,
  plant_tobacco: 6,
  plant_coffee: 5,
};
export const ROLES_IN_PLAY_NO_PROSPECTOR: readonly RoleId[] = [
  'role_settler',
  'role_mayor',
  'role_builder',
  'role_craftsman',
  'role_trader',
  'role_captain',
];
export const ROLES_IN_PLAY_WITH_PROSPECTOR: readonly RoleId[] = [...ROLES_IN_PLAY_NO_PROSPECTOR, 'role_prospector'];

export const PLAYER_COUNT_RULES: Record<number, PlayerCountRule> = {
  2: {
    startDoubloons: 3,
    startingPlantations: ['plant_indigo', 'plant_corn'],
    faceupCount: 3,
    quarryCount: 5,
    plantationCounts: PLANT_COUNTS_2,
    goodsSupply: GOODS_SUPPLY_2,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: ROLE_QUOTA[2],
    shipCapacities: [4, 6],
    colonistSupply: 40,
    vpPool: 65,
  },
  3: {
    startDoubloons: 2,
    startingPlantations: ['plant_indigo', 'plant_indigo', 'plant_corn'],
    faceupCount: 4,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_NO_PROSPECTOR,
    roleQuota: ROLE_QUOTA[3],
    shipCapacities: [4, 5, 6],
    colonistSupply: 55,
    vpPool: 75,
  },
  4: {
    startDoubloons: 3,
    startingPlantations: ['plant_indigo', 'plant_indigo', 'plant_corn', 'plant_corn'],
    faceupCount: 5,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: ROLE_QUOTA[4],
    shipCapacities: [5, 6, 7],
    colonistSupply: 75,
    vpPool: 100,
  },
};

/** Copies per building for a table of n players. */
export function buildingSupplyCount(id: BuildingId, n: number): number {
  const b = BUILDINGS[id];
  if (b.cat === 'large_violet') return 1;
  if (b.cat === 'small_violet') return n === 2 ? 1 : 2;
  if (n === 2) return 2;
  if (id === 'bld_small_indigo' || id === 'bld_small_sugar') return 4;
  return 3;
}

export function roleQuotaFor(n: number): number {
  return PLAYER_COUNT_RULES[n].roleQuota;
}

export function rolesInPlay(n: number): readonly RoleId[] {
  return PLAYER_COUNT_RULES[n].roleTypesInPlay;
}

/* ------------------------------------------------- data sanity (tests) */

/** Returns a list of conservation violations; empty means the static tables are consistent. */
export function checkDataConservation(): string[] {
  const errs: string[] = [];
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const expected = (cond: boolean, msg: string) => {
    if (!cond) errs.push(msg);
  };
  if (GOOD_IDS.length !== 5) errs.push('GOOD_IDS != 5');
  if (PLANTATION_IDS.length !== 5) errs.push('PLANTATION_IDS != 5');
  if (ISLAND_TILE_IDS.length !== 6) errs.push('ISLAND_TILE_IDS != 6');
  if (ROLE_IDS.length !== 7) errs.push('ROLE_IDS != 7');
  if (BUILDING_IDS.length !== 23) errs.push('BUILDING_IDS != 23');
  if (new Set(BUILDING_IDS).size !== 23) errs.push('duplicate building id');
  for (const n of [2, 3, 4]) {
    const r = PLAYER_COUNT_RULES[n];
    const goodsTotal = sum(r.goodsSupply);
    expected(goodsTotal === (n === 2 ? 40 : 50), `goods supply total ${n}p = ${goodsTotal}`);
    const plantTotal = sum(r.plantationCounts);
    expected(plantTotal === (n === 2 ? 35 : 50), `plantation total ${n}p = ${plantTotal}`);
    expected(r.faceupCount === n + 1, `faceupCount ${n}p`);
    expected(r.roleQuota === ROLE_QUOTA[n], `roleQuota ${n}p`);
    let bTotal = 0;
    for (const id of BUILDING_IDS) bTotal += buildingSupplyCount(id, n);
    expected(bTotal === (n === 2 ? 29 : 49), `building supply total ${n}p = ${bTotal}`);
    const picked = n * r.roleQuota;
    expected(r.roleTypesInPlay.length >= picked, `roles in play ${n}p`);
    expected(r.roleTypesInPlay.length === (n === 3 ? 6 : 7), `roles in play count ${n}p`);
  }
  expected(sum(GOOD_PRICE as Record<string, number>) === 0 + 1 + 2 + 3 + 4, 'good prices');
  expected(FACTORY_INCOME.join() === '0,0,1,2,3,5', 'factory income');
  expected(RESIDENCE_BONUS[9] === 4 && RESIDENCE_BONUS[10] === 5 && RESIDENCE_BONUS[11] === 6 && RESIDENCE_BONUS[12] === 7, 'residence bonus');
  expected(32 * 1 + 18 * 5 === VP_POOL_ALL, 'vp pool all');
  expected(46 + 8 * 5 === DOUBLOONS_ALL, 'doubloons all');
  return errs;
}
