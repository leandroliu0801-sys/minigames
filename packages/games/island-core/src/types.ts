import type { RankingEntry } from '@boardgame/shared';

/** All ids are abstract; player-facing wording comes from the theme pack. */
export type GoodId = 'good_corn' | 'good_indigo' | 'good_sugar' | 'good_tobacco' | 'good_coffee';
export type PlantationId = 'plant_corn' | 'plant_indigo' | 'plant_sugar' | 'plant_tobacco' | 'plant_coffee';
export type IslandTileId = PlantationId | 'quarry';
export type RoleId =
  | 'role_settler'
  | 'role_mayor'
  | 'role_builder'
  | 'role_craftsman'
  | 'role_trader'
  | 'role_captain'
  | 'role_prospector';
export type BuildingId =
  | 'bld_small_indigo'
  | 'bld_small_sugar'
  | 'bld_indigo'
  | 'bld_sugar'
  | 'bld_tobacco'
  | 'bld_coffee'
  | 'bld_small_market'
  | 'bld_hacienda'
  | 'bld_construction_hut'
  | 'bld_small_warehouse'
  | 'bld_hospice'
  | 'bld_office'
  | 'bld_large_market'
  | 'bld_large_warehouse'
  | 'bld_factory'
  | 'bld_university'
  | 'bld_harbor'
  | 'bld_wharf'
  | 'bld_guild_hall'
  | 'bld_residence'
  | 'bld_fortress'
  | 'bld_customs_house'
  | 'bld_city_hall';
export type EndReason = 'colonists' | 'city12' | 'vp_pool';
export type BuildingCategory = 'production' | 'small_violet' | 'large_violet';

export type Phase =
  | 'ROLE_SELECT'
  | 'SETTLER_HACIENDA'
  | 'SETTLER_PICK'
  | 'MAYOR_TAKE'
  | 'MAYOR_PLACE'
  | 'BUILDER'
  | 'CRAFTSMAN'
  | 'TRADER'
  | 'CAPTAIN'
  | 'CAPTAIN_STORE'
  | 'GAME_OVER';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface IslandConfig {
  turnTimeoutSeconds: number;
  /** AI 难度：easy = 原版托管策略；normal = 正常智力；hard = 高智力 */
  difficulty: Difficulty;
}

export interface BuildingDef {
  id: BuildingId;
  cat: BuildingCategory;
  cost: number;
  vp: number;
  col: 1 | 2 | 3 | 4;
  cap: number;
  spaces: 1 | 2;
}

export interface PlayerCountRule {
  startDoubloons: number;
  startingPlantations: readonly PlantationId[];
  faceupCount: number;
  quarryCount: number;
  plantationCounts: Record<PlantationId, number>;
  goodsSupply: Record<GoodId, number>;
  roleTypesInPlay: readonly RoleId[];
  roleQuota: number;
  shipCapacities: readonly number[];
  colonistSupply: number;
  vpPool: number;
}

export interface IslandPlayerState {
  id: string;
  nickname: string;
  seat: number;
  doubloons: number;
  /** VP chips + accounting VP after the pool runs out (hidden from other players). */
  vp: number;
  island: { plantations: Record<PlantationId, number>; quarries: number };
  /** Tiles that currently hold at least one colonist. */
  staffed: { plantations: Record<PlantationId, number>; quarries: number };
  /** Built order; at most one of each id per player. */
  buildings: Array<{ id: BuildingId; colonists: number }>;
  citySpacesUsed: number;
  sanJuan: number;
  goods: Record<GoodId, number>;
}

export interface RoleCardState {
  doubloons: number;
  selectedBy: string | null;
}

export interface CargoShipState {
  capacity: number;
  kind: GoodId | null;
  count: number;
}

export interface SettlerState {
  chooserId: string;
  chooserSeat: number;
  actorIndex: number;
  step: 'hacienda' | 'pick';
}

export interface MayorState {
  chooserId: string;
  chooserSeat: number;
  stage: 'take' | 'place';
  takeCursorSeat: number;
  passed: string[];
  placeIndex: number;
}

export interface BuilderState {
  chooserId: string;
  chooserSeat: number;
  actorIndex: number;
}

export interface CraftsmanState {
  chooserId: string;
  chooserSeat: number;
  produced: Record<string, Partial<Record<GoodId, number>>>;
  totals: Record<string, number>;
  raws: Record<string, Partial<Record<GoodId, number>>>;
}

export interface TraderState {
  chooserId: string;
  chooserSeat: number;
  actorIndex: number;
}

export interface CaptainState {
  chooserId: string;
  chooserSeat: number;
  cursorSeat: number;
  firstLoadDone: boolean;
  wharfUsed: Record<string, boolean>;
  /** Goods shipped through each player's wharf in this Captain phase (display info; cleared with the phase). */
  wharfCargo?: Record<string, { good: GoodId; count: number; vp: number }>;
  storeIndex: number;
}

export type IslandRoleState =
  | SettlerState
  | MayorState
  | BuilderState
  | CraftsmanState
  | TraderState
  | CaptainState;

export interface IslandState {
  seed: string;
  config: IslandConfig;
  phase: Phase;
  round: number;
  governorSeat: number;
  selectorCursorSeat: number;
  picksThisRound: Record<string, number>;
  activeSeat: number | null;
  currentRole: RoleId | null;
  roleState: IslandRoleState | null;
  actionSeq: number;
  players: IslandPlayerState[];
  roles: Record<RoleId, RoleCardState>;
  faceup: PlantationId[];
  plantationDeck: PlantationId[];
  plantationDiscard: PlantationId[];
  reshuffleCount: number;
  quarrySupply: number;
  goodsSupply: Record<GoodId, number>;
  buildingSupply: Record<BuildingId, number>;
  tradingHouse: GoodId[];
  ships: CargoShipState[];
  colonistSupply: number;
  colonistShip: number;
  vpPool: number;
  endTriggered: boolean;
  endReasons: EndReason[];
  rankings?: RankingEntry[];
}

export type IslandAction =
  | { type: 'SELECT_ROLE'; role: RoleId }
  | { type: 'SETTLER_HACIENDA'; draw: boolean }
  | { type: 'SETTLER_PICK'; tile: IslandTileId | null }
  | { type: 'MAYOR_TAKE'; take: boolean }
  | {
      type: 'MAYOR_PLACE';
      plantations?: Partial<Record<PlantationId, number>>;
      quarries?: number;
      buildings?: Partial<Record<BuildingId, number>>;
    }
  | { type: 'BUILDER_BUILD'; buildingId: BuildingId }
  | { type: 'BUILDER_PASS' }
  | { type: 'CRAFTSMAN_EXTRA'; good: GoodId | null }
  | { type: 'TRADER_SELL'; good: GoodId | null }
  | { type: 'CAPTAIN_LOAD'; good: GoodId; shipIndex: number }
  | { type: 'CAPTAIN_WHARF'; good: GoodId }
  | { type: 'CAPTAIN_STORE'; warehouseKinds: GoodId[]; windroseGood?: GoodId };

export type IslandEvent =
  | { type: 'ROUND_START'; round: number; governorId: string }
  | { type: 'ROLE_SELECTED'; actorId: string; role: RoleId; doubloonsTaken: number }
  | { type: 'HACIENDA_TILE'; actorId: string; tile: PlantationId }
  | { type: 'TILE_TAKEN'; actorId: string; tile: IslandTileId; source: 'faceup' | 'quarry' }
  | { type: 'TILES_REPLENISHED'; discarded: PlantationId[]; drawn: PlantationId[] }
  | {
      type: 'COLONIST_PLACED';
      actorId: string;
      where: 'plantation' | 'quarry' | 'building';
      id: string;
      from: 'supply' | 'ship';
      reason: 'hospice' | 'university';
    }
  | { type: 'COLONIST_TAKEN'; actorId: string; from: 'supply' | 'ship'; reason: 'privilege' | 'ship' }
  | { type: 'COLONISTS_PLACED'; actorId: string; placed: number; sanJuan: number }
  | { type: 'COLONIST_SHIP_REFILLED'; need: number; added: number; shortfall: boolean }
  | {
      type: 'BUILDING_BUILT';
      actorId: string;
      buildingId: BuildingId;
      paid: number;
      quarryDiscount: number;
      privilegeDiscount: number;
    }
  | {
      type: 'GOODS_PRODUCED';
      actorId: string;
      produced: Partial<Record<GoodId, number>>;
      /** Raw output that could not be produced because the general supply was already empty (display/diagnostic only). */
      blocked?: Partial<Record<GoodId, number>>;
      factoryIncome: number;
    }
  | { type: 'EXTRA_GOOD_TAKEN'; actorId: string; good: GoodId }
  | { type: 'GOOD_SOLD'; actorId: string; good: GoodId; price: number; privileged: boolean; marketBonus: number }
  | { type: 'TRADING_HOUSE_EMPTIED'; goods: GoodId[] }
  | {
      type: 'GOODS_SHIPPED';
      actorId: string;
      good: GoodId;
      shipIndex: number;
      count: number;
      vp: number;
      harbor: boolean;
      captainBonus: boolean;
    }
  | { type: 'WHARF_USED'; actorId: string; good: GoodId; count: number; vp: number; harbor: boolean; captainBonus: boolean }
  | {
      type: 'GOODS_STORED';
      actorId: string;
      kept: Partial<Record<GoodId, number>>;
      returned: Partial<Record<GoodId, number>>;
    }
  | { type: 'SHIPS_UNLOADED'; ships: Array<{ index: number; good: GoodId; count: number }> }
  | { type: 'ROUND_ENDED'; round: number; nextGovernorId: string; unselected: RoleId[] }
  | { type: 'GAME_OVER'; rankings: RankingEntry[] };

export interface BuildableItem {
  buildingId: BuildingId;
  cost: number;
  baseCost: number;
  quarryDiscount: number;
  privilegeDiscount: number;
  spaces: 1 | 2;
}

export interface SellableItem {
  good: GoodId;
  price: number;
  basePrice: number;
  privileged: boolean;
  marketBonus: number;
}

export interface LoadOption {
  kind: 'ship' | 'wharf';
  good: GoodId;
  shipIndex?: number;
  count: number;
  vp: number;
}

export interface IslandHints {
  canAct: boolean;
  activeSeat: number | null;
  selectableRoles: RoleId[];
  settler: {
    canHacienda: boolean;
    pickOptions: IslandTileId[];
    islandFree: number;
  };
  mayor: {
    totalColonists: number;
    totalCircles: number;
    mustPlace: number;
    emptyCircles: number;
    suggested?: IslandAction & { type: 'MAYOR_PLACE' };
  };
  builder: {
    freeSpaces: number;
    buildable: BuildableItem[];
  };
  craftsman: {
    production: Partial<Record<GoodId, { raw: number; got: number }>>;
    privilegeOptions: GoodId[];
  };
  trader: {
    sellable: SellableItem[];
    tradeHouseFull: boolean;
  };
  captain: {
    loads: LoadOption[];
    wharfAvailable: boolean;
    storeNeeded: boolean;
    warehouseSlots: number;
    suggestedStore?: IslandAction & { type: 'CAPTAIN_STORE' };
  };
}

export interface IslandPlayerViewEntry {
  id: string;
  nickname: string;
  seat: number;
  doubloons: number;
  vp: number | null;
  island: { plantations: Record<PlantationId, number>; quarries: number };
  staffed: { plantations: Record<PlantationId, number>; quarries: number };
  buildings: Array<{ id: BuildingId; colonists: number }>;
  citySpacesUsed: number;
  sanJuan: number;
  goods: Record<GoodId, number>;
  totalColonists: number;
  islandFilled: number;
}

export interface IslandPlayerView {
  youId: string;
  phase: Phase;
  round: number;
  governorId: string;
  selectorId: string | null;
  currentRole: RoleId | null;
  activePlayerId: string | null;
  actionSeq: number;
  roleQuota: number;
  picksThisRound: Record<string, number>;
  players: IslandPlayerViewEntry[];
  roles: Record<RoleId, { doubloons: number; selectedBy: string | null; inPlay: boolean }>;
  roleState: IslandRoleState | null;
  faceup: PlantationId[];
  quarrySupply: number;
  deckCount: number;
  discardCount: number;
  goodsSupply: Record<GoodId, number>;
  buildingSupply: Record<BuildingId, number>;
  tradingHouse: GoodId[];
  ships: CargoShipState[];
  colonistSupply: number;
  colonistShip: number;
  vpPool: number;
  endTriggered: boolean;
  endReasons: EndReason[];
  rankings?: RankingEntry[];
  hints: IslandHints;
}

export type { RankingEntry };
