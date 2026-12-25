import type { RankingEntry } from '@boardgame/shared';

export type FuelId = 'fuel_1' | 'fuel_2' | 'fuel_3' | 'fuel_4';
export type PlantKind = FuelId | 'hybrid' | 'eco';
export type RegionId = 'region_1' | 'region_2' | 'region_3' | 'region_4' | 'region_5' | 'region_6';
export type CityId =
  | 'city_01' | 'city_02' | 'city_03' | 'city_04' | 'city_05' | 'city_06' | 'city_07'
  | 'city_08' | 'city_09' | 'city_10' | 'city_11' | 'city_12' | 'city_13' | 'city_14'
  | 'city_15' | 'city_16' | 'city_17' | 'city_18' | 'city_19' | 'city_20' | 'city_21'
  | 'city_22' | 'city_23' | 'city_24' | 'city_25' | 'city_26' | 'city_27' | 'city_28'
  | 'city_29' | 'city_30' | 'city_31' | 'city_32' | 'city_33' | 'city_34' | 'city_35'
  | 'city_36' | 'city_37' | 'city_38' | 'city_39' | 'city_40' | 'city_41' | 'city_42';
export type Step = 1 | 2 | 3;
export type MapId = 'usa';

export interface GridPlantDef {
  number: number;
  kind: PlantKind;
  fuelCost: number;
  capacity: number;
  storage: number;
}

export interface GridLinkDef {
  a: CityId;
  b: CityId;
  cost: number;
}

export interface GridCityDef {
  id: CityId;
  region: RegionId;
  nameKey: string;
}

export interface GridBoardDef {
  id: MapId;
  regions: RegionId[];
  regionAdjacency: Record<RegionId, RegionId[]>;
  cities: GridCityDef[];
  links: GridLinkDef[];
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface GridConfig {
  mapId: MapId;
  turnTimeoutSeconds: 60 | 120 | 180 | 300;
  twoPlayerVariant: 'classic';
  /** 在玩区域：auto = 开局随机抽选相连区域；manual = 使用 regions 指定的区域（需数量正确且彼此相连） */
  regionsMode: 'auto' | 'manual';
  /** 自选模式下的在玩区域（去重升序）；auto 模式为空数组 */
  regions: RegionId[];
  /** AI 难度：easy = 原版托管策略；normal = 正常智力；hard = 高智力 */
  difficulty: Difficulty;
}

export interface GridPlayerState {
  id: string;
  nickname: string;
  seat: number;
  money: number;
  plants: number[];
  fuel: Record<FuelId, number>;
}

export type GridPhase =
  | 'AUCTION'
  | 'AUCTION_DISCARD'
  | 'BUY_FUEL'
  | 'DISCARD_FUEL'
  | 'BUILD'
  | 'BUREAUCRACY'
  | 'GAME_OVER';

export interface AuctionState {
  plantNumber: number;
  nominator: string;
  highestBid: number;
  highestBidder: string;
  ring: string[];
  currentBidder: string | null;
}

export interface Phase2State {
  cursor: string | null;
  bought: string[];
  optedOut: string[];
  anyBought: boolean;
  auction: AuctionState | null;
  lastWinner: string | null;
  lastNominator: string | null;
}

export interface GridPlayerPowerResult {
  powered: number;
  income: number;
}

export interface GridRankingEntry extends RankingEntry {
  playerId: string;
  rank: number;
  score: number;
  details: {
    cities: number;
    money: number;
    plantCount: number;
    powered: number;
    seat: number;
  };
}

export interface GridState {
  config: GridConfig;
  seed: string;
  phase: GridPhase;
  round: number;
  step: Step;
  step3Pending: boolean;
  step3CardInMarket: boolean;

  order: string[];
  players: GridPlayerState[];

  phase2: Phase2State;
  pendingDiscardPlant: { playerId: string; newPlantNumber: number } | null;
  pendingDiscardFuel: { playerId: string } | null;

  activeIndex: number;

  market: number[];
  deck: number[];
  step3Stash: number[];

  fuelMarket: Record<FuelId, number>;
  fuelSupply: Record<FuelId, number>;

  regionsInPlay: RegionId[];
  cities: Record<CityId, { houses: string[] }>;

  powerResults: Record<string, GridPlayerPowerResult>;
  rankings?: GridRankingEntry[];
}

export type GridAction =
  | { type: 'NOMINATE'; plantNumber: number; bid: number }
  | { type: 'BID'; amount: number }
  | { type: 'BID_PASS' }
  | { type: 'AUCTION_PASS' }
  | { type: 'DISCARD_PLANT'; plantNumber: number }
  | { type: 'DISCARD_FUEL'; fuel: Partial<Record<FuelId, number>> }
  | { type: 'BUY_FUEL'; fuel: FuelId; count: number }
  | { type: 'END_BUY' }
  | { type: 'BUILD_CITY'; cityId: CityId }
  | { type: 'END_BUILD' }
  | { type: 'POWER_PLANTS'; plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }> };

export type PlantRemovedReason = 'no_purchase' | 'step2' | 'obsolete' | 'step3' | 'end_of_step3_round';

export type GridEvent =
  | { type: 'ROUND_START'; round: number; step: Step; order: string[]; step3Pending: boolean }
  | { type: 'AUCTION_PASS'; actorId: string }
  | { type: 'AUCTION_START'; actorId: string; plantNumber: number; bid: number }
  | { type: 'BID'; actorId: string; plantNumber: number; amount: number }
  | { type: 'BID_PASS'; actorId: string; plantNumber: number }
  | { type: 'PLANT_WON'; actorId: string; plantNumber: number; price: number }
  | { type: 'PLANT_DISCARDED'; actorId: string; plantNumber: number }
  | { type: 'FUEL_DISCARDED'; actorId: string; fuel: Partial<Record<FuelId, number>> }
  | { type: 'PLANT_REMOVED'; plantNumber: number; reason: PlantRemovedReason }
  | { type: 'PLANT_ADDED'; plantNumber: number }
  | { type: 'STEP3_CARD_DRAWN'; phase: 'PHASE2' | 'PHASE4' | 'PHASE5' }
  | { type: 'STEP_CHANGED'; step: Step; reason: 'step2_cities' | 'step3_card' }
  | { type: 'FUEL_BOUGHT'; actorId: string; fuel: FuelId; count: number; cost: number }
  | { type: 'CITY_BUILT'; actorId: string; cityId: CityId; slot: number; houseCost: number; linkCost: number; totalCost: number }
  | { type: 'PLANTS_POWERED'; actorId: string; plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>; powered: number; income: number }
  | { type: 'MARKET_RESTOCKED'; added: Partial<Record<FuelId, number>> }
  | { type: 'GAME_OVER'; rankings: GridRankingEntry[] };

export interface GridPlayerStorage {
  coalOilCap: number;
  coalOnlyCap: number;
  oilOnlyCap: number;
  garbageCap: number;
  uraniumCap: number;
}

export interface GridBuildHint {
  houseCost: number;
  linkCost: number;
  total: number;
  slot: number;
  affordable: boolean;
  path?: CityId[];
}

export interface GridHints {
  nominatablePlants: number[];
  bidRange: { min: number; max: number } | null;
  canPassAuction: boolean;
  buildable: Partial<Record<CityId, GridBuildHint>>;
  fuelBuyCost: Record<FuelId, Array<{ count: number; cost: number }>>;
  autoPowerPlan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>;
  maxPowerable: number;
  incomePreview: number[];
  discardFuelOverflow: number;
}

export interface GridPlayerViewPlayer {
  id: string;
  nickname: string;
  seat: number;
  money: number;
  plants: number[];
  fuel: Record<FuelId, number>;
  cities: CityId[];
  maxPlants: number;
  storage: GridPlayerStorage;
}

export interface GridPlayerView {
  gameId: 'grid_core';
  youId: string;
  phase: GridPhase;
  round: number;
  step: Step;
  step3Pending: boolean;
  step3CardInMarket: boolean;
  order: string[];
  activePlayerId: string | null;
  players: GridPlayerViewPlayer[];
  market: number[];
  deckCount: number;
  step3StashCount: number;
  fuelMarket: Record<FuelId, number>;
  fuelSupply: Record<FuelId, number>;
  fuelPrices: Record<FuelId, number | null>;
  cities: Record<CityId, { houses: string[] }>;
  regionsInPlay: RegionId[];
  auction: AuctionState | null;
  phase2: { bought: string[]; optedOut: string[] };
  pendingDiscardPlant: { playerId: string; newPlantNumber: number } | null;
  discardFuelMin?: Partial<Record<FuelId, number>>;
  powerResults: Record<string, GridPlayerPowerResult>;
  rankings?: GridRankingEntry[];
  hints: GridHints;
}
