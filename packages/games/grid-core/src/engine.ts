import type { GameMeta } from '@boardgame/shared';
import {
  createRng,
  type ApplyActionResult,
  type GameEndResult,
  type GamePlugin,
  type SetupContext,
  type TurnInfo,
  type ValidActionDescriptor,
} from '@boardgame/engine-core';
import {
  ALL_CITIES,
  ALL_LINKS,
  ALL_PLANTS,
  ALL_REGIONS,
  CITY_BY_ID,
  DEFAULT_SKIN_ID,
  FUEL_CAP,
  FUEL_IDS,
  GAME_ID,
  HOUSE_COST,
  INITIAL_FUEL_MARKET,
  INITIAL_FUEL_SUPPLY,
  INITIAL_MARKET,
  PAYMENT_TABLE,
  PLANT_BY_NUMBER,
  PLAYER_COUNT_RULES,
  REGION_ADJACENCY,
  REGION_IDS,
  RESTOCK,
  TOP_PLANT,
  URANIUM_PRICES,
  type PlayerCountRule,
} from './data';
import type {
  AuctionState,
  CityId,
  Difficulty,
  FuelId,
  GridAction,
  GridBuildHint,
  GridConfig,
  GridEvent,
  GridHints,
  GridPlayerState,
  GridPlayerStorage,
  GridPlayerView,
  GridRankingEntry,
  GridState,
  PlantKind,
  RegionId,
  Step,
} from './types';

export const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

export const DEFAULT_CONFIG: GridConfig = {
  mapId: 'usa',
  turnTimeoutSeconds: 120,
  twoPlayerVariant: 'classic',
  regionsMode: 'auto',
  regions: [],
  difficulty: DEFAULT_DIFFICULTY,
};

const VALID_TIMEOUTS = [60, 120, 180, 300];

function normalizeRegions(raw: unknown): RegionId[] {
  if (!Array.isArray(raw)) return [];
  const out: RegionId[] = [];
  for (const x of raw) {
    if (typeof x === 'string' && (REGION_IDS as string[]).includes(x) && !out.includes(x as RegionId)) out.push(x as RegionId);
  }
  return out.sort();
}

export function normalizeConfig(raw: unknown): GridConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tt = Number(r.turnTimeoutSeconds);
  const manual = r.regionsMode === 'manual';
  const df = String(r.difficulty ?? '');
  return {
    mapId: 'usa',
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? (tt as GridConfig['turnTimeoutSeconds']) : DEFAULT_CONFIG.turnTimeoutSeconds,
    twoPlayerVariant: 'classic',
    regionsMode: manual ? 'manual' : 'auto',
    regions: manual ? normalizeRegions(r.regions) : [],
    difficulty: (VALID_DIFFICULTIES as string[]).includes(df) ? (df as Difficulty) : DEFAULT_CONFIG.difficulty,
  };
}

// ---------------------------------------------------------------------------
// 基础查询
// ---------------------------------------------------------------------------
export function variantOf(state: GridState): PlayerCountRule {
  return PLAYER_COUNT_RULES[state.players.length] ?? PLAYER_COUNT_RULES[3];
}

export function getPlayer(state: GridState, id: string): GridPlayerState {
  const p = state.players.find((x) => x.id === id);
  if (!p) throw new Error('player missing');
  return p;
}

export function cityCount(state: GridState, playerId: string): number {
  let n = 0;
  for (const cid of Object.keys(state.cities)) {
    if (state.cities[cid as CityId].houses.includes(playerId)) n += 1;
  }
  return n;
}

export function playerCities(state: GridState, playerId: string): CityId[] {
  return (Object.keys(state.cities) as CityId[]).filter((cid) => state.cities[cid].houses.includes(playerId));
}

export function maxCities(state: GridState): number {
  let m = 0;
  for (const p of state.players) {
    const c = cityCount(state, p.id);
    if (c > m) m = c;
  }
  return m;
}

export function highestPlant(state: GridState, playerId: string): number {
  const p = getPlayer(state, playerId);
  return p.plants.length ? Math.max(...p.plants) : 0;
}

export function isSingleRowMarket(state: GridState): boolean {
  return state.step === 3 || (state.step3Pending && !state.step3CardInMarket);
}

export function currentMarket(state: GridState): number[] {
  return isSingleRowMarket(state) ? state.market.slice() : state.market.slice(0, 4);
}

export function futureMarket(state: GridState): number[] {
  return isSingleRowMarket(state) ? [] : state.market.slice(4);
}

export function slotLimit(step: Step): number {
  return step === 1 ? 1 : step === 2 ? 2 : 3;
}

export function emptyFuel(): Record<FuelId, number> {
  return { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
}

// ---------------------------------------------------------------------------
// 燃料价格与储存
// ---------------------------------------------------------------------------
export function unitPrice(fuel: FuelId, stock: number): number {
  if (fuel === 'fuel_4') return URANIUM_PRICES[stock - 1] ?? 0;
  return 8 - Math.floor((stock - 1) / 3);
}

export function buyCost(fuel: FuelId, stock: number, count: number): number {
  let cost = 0;
  for (let i = 0; i < count; i += 1) cost += unitPrice(fuel, stock - i);
  return cost;
}

export function storageCaps(plants: number[]): GridPlayerStorage & { coalOilCap: number } {
  let coalOnly = 0;
  let oilOnly = 0;
  let hybrid = 0;
  let garbage = 0;
  let uranium = 0;
  for (const num of plants) {
    const d = PLANT_BY_NUMBER[num];
    if (!d) continue;
    if (d.kind === 'fuel_1') coalOnly += d.storage;
    else if (d.kind === 'fuel_2') oilOnly += d.storage;
    else if (d.kind === 'hybrid') hybrid += d.storage;
    else if (d.kind === 'fuel_3') garbage += d.storage;
    else if (d.kind === 'fuel_4') uranium += d.storage;
  }
  return {
    coalOnlyCap: coalOnly,
    oilOnlyCap: oilOnly,
    garbageCap: garbage,
    uraniumCap: uranium,
    coalOilCap: coalOnly + oilOnly + hybrid,
  };
}

export function isStorageFeasible(plants: number[], fuel: Record<FuelId, number>): boolean {
  const c = storageCaps(plants);
  const hybrid = c.coalOilCap - c.coalOnlyCap - c.oilOnlyCap;
  return (
    fuel.fuel_3 <= c.garbageCap &&
    fuel.fuel_4 <= c.uraniumCap &&
    fuel.fuel_1 <= c.coalOnlyCap + hybrid &&
    fuel.fuel_2 <= c.oilOnlyCap + hybrid &&
    fuel.fuel_1 + fuel.fuel_2 <= c.coalOilCap
  );
}

export function maxStorableFuel(plants: number[]): number {
  const c = storageCaps(plants);
  const hybrid = c.coalOilCap - c.coalOnlyCap - c.oilOnlyCap;
  return c.coalOnlyCap + c.oilOnlyCap + hybrid + c.garbageCap + c.uraniumCap;
}

export function minimalFuelDiscard(plants: number[], fuel: Record<FuelId, number>): Partial<Record<FuelId, number>> {
  const rest: Record<FuelId, number> = { ...fuel };
  const out: Partial<Record<FuelId, number>> = {};
  let guard = 0;
  while (!isStorageFeasible(plants, rest) && guard < 200) {
    guard += 1;
    let pick: FuelId | null = null;
    for (const f of FUEL_IDS) {
      if (rest[f] > 0 && (pick === null || rest[f] > rest[pick])) pick = f;
    }
    if (!pick) break;
    rest[pick] -= 1;
    out[pick] = (out[pick] ?? 0) + 1;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 最大可供电方案
// ---------------------------------------------------------------------------
export function plantFuelOptions(plantNumber: number): Array<Partial<Record<FuelId, number>>> {
  const d = PLANT_BY_NUMBER[plantNumber];
  if (!d) return [];
  if (d.kind === 'eco') return [{}];
  if (d.kind === 'hybrid') {
    const opts: Array<Partial<Record<FuelId, number>>> = [];
    for (let i = 0; i <= d.fuelCost; i += 1) {
      const f: Partial<Record<FuelId, number>> = {};
      if (i > 0) f.fuel_1 = i;
      if (d.fuelCost - i > 0) f.fuel_2 = d.fuelCost - i;
      opts.push(f);
    }
    return opts;
  }
  const f: Partial<Record<FuelId, number>> = {};
  f[d.kind] = d.fuelCost;
  return [f];
}

export interface PowerPlanItem {
  plantNumber: number;
  fuel: Partial<Record<FuelId, number>>;
}

export function maxPowerable(
  plants: number[],
  fuel: Record<FuelId, number>,
): { powered: number; plan: PowerPlanItem[] } {
  let best: { powered: number; plan: PowerPlanItem[] } = { powered: 0, plan: [] };
  const dfs = (i: number, used: Record<FuelId, number>, powered: number, plan: PowerPlanItem[]): void => {
    if (i === plants.length) {
      if (powered > best.powered) best = { powered, plan: plan.map((x) => ({ plantNumber: x.plantNumber, fuel: { ...x.fuel } })) };
      return;
    }
    dfs(i + 1, used, powered, plan);
    const num = plants[i];
    const d = PLANT_BY_NUMBER[num];
    if (!d) return;
    for (const opt of plantFuelOptions(num)) {
      const nu: Record<FuelId, number> = { ...used };
      let ok = true;
      for (const k of Object.keys(opt) as FuelId[]) {
        nu[k] = (nu[k] ?? 0) + (opt[k] ?? 0);
        if (nu[k] > (fuel[k] ?? 0)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      plan.push({ plantNumber: num, fuel: { ...opt } });
      dfs(i + 1, nu, powered + d.capacity, plan);
      plan.pop();
    }
  };
  dfs(0, emptyFuel(), 0, []);
  return best;
}

// ---------------------------------------------------------------------------
// 地图：区域抽选与最短路
// ---------------------------------------------------------------------------
export function pickRegions(n: number, rngSeed: string): RegionId[] {
  const rng = createRng(rngSeed);
  const pick: RegionId[] = [ALL_REGIONS[rng.int(ALL_REGIONS.length)]];
  let guard = 0;
  while (pick.length < n && guard < 200) {
    guard += 1;
    const frontier: RegionId[] = [];
    for (const r of pick) {
      for (const nb of REGION_ADJACENCY[r]) {
        if (!pick.includes(nb) && !frontier.includes(nb)) frontier.push(nb);
      }
    }
    if (!frontier.length) break;
    pick.push(frontier[rng.int(frontier.length)]);
  }
  return pick.sort();
}

/**
 * 校验自选区域是否可用于本局：数量等于 count、均为合法区域 ID、互不重复、且彼此连通。
 * 用于房间界面提示与 setup 防御（不合法时 setup 回退到随机抽选）。
 */
export function isValidRegionSelection(regions: readonly RegionId[], count: number): boolean {
  if (!Array.isArray(regions) || count <= 0 || regions.length !== count) return false;
  const uniq = new Set<RegionId>();
  for (const r of regions) {
    if (!(REGION_IDS as readonly string[]).includes(r)) return false;
    uniq.add(r);
  }
  if (uniq.size !== regions.length) return false;
  const seen = new Set<RegionId>([regions[0]]);
  const queue: RegionId[] = [regions[0]];
  while (queue.length) {
    const cur = queue.shift() as RegionId;
    for (const nb of REGION_ADJACENCY[cur] ?? []) {
      if (uniq.has(nb) && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return seen.size === uniq.size;
}

interface RegionGraph {
  ids: CityId[];
  index: Record<string, number>;
  dist: number[][];
  next: number[][];
}

const GRAPH_CACHE = new Map<string, RegionGraph>();

export function regionGraph(regionsInPlay: RegionId[]): RegionGraph {
  const key = regionsInPlay.slice().sort().join(',');
  const cached = GRAPH_CACHE.get(key);
  if (cached) return cached;
  const inPlay = new Set(regionsInPlay);
  const ids = ALL_CITIES.filter((c) => inPlay.has(c.region)).map((c) => c.id);
  const index: Record<string, number> = {};
  ids.forEach((c, i) => (index[c] = i));
  const n = ids.length;
  const INF = Number.POSITIVE_INFINITY;
  const dist: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(INF));
  const next: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(-1));
  for (let i = 0; i < n; i += 1) {
    dist[i][i] = 0;
    next[i][i] = i;
  }
  for (const l of ALL_LINKS) {
    const ia = index[l.a];
    const ib = index[l.b];
    if (ia === undefined || ib === undefined) continue;
    if (l.cost < dist[ia][ib]) {
      dist[ia][ib] = l.cost;
      dist[ib][ia] = l.cost;
      next[ia][ib] = ib;
      next[ib][ia] = ia;
    }
  }
  for (let k = 0; k < n; k += 1) {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (dist[i][k] + dist[k][j] < dist[i][j]) {
          dist[i][j] = dist[i][k] + dist[k][j];
          next[i][j] = next[i][k];
        }
      }
    }
  }
  const g: RegionGraph = { ids, index, dist, next };
  GRAPH_CACHE.set(key, g);
  return g;
}

export function shortestPath(g: RegionGraph, from: CityId, to: CityId): CityId[] | null {
  const i = g.index[from];
  const j = g.index[to];
  if (i === undefined || j === undefined) return null;
  if (!Number.isFinite(g.dist[i][j])) return null;
  const path: CityId[] = [g.ids[i]];
  let cur = i;
  let guard = 0;
  while (cur !== j && guard < 100) {
    guard += 1;
    cur = g.next[cur][j];
    if (cur < 0) return null;
    path.push(g.ids[cur]);
  }
  return path;
}

export function linkCostTo(state: GridState, playerId: string, cityId: CityId): { cost: number; path?: CityId[] } {
  const my = playerCities(state, playerId);
  if (!my.length) return { cost: 0 };
  const g = regionGraph(state.regionsInPlay);
  const ti = g.index[cityId];
  if (ti === undefined) return { cost: Number.POSITIVE_INFINITY };
  let best = Number.POSITIVE_INFINITY;
  let bestFrom: CityId | null = null;
  for (const c of my) {
    const ci = g.index[c];
    if (ci === undefined) continue;
    if (g.dist[ci][ti] < best) {
      best = g.dist[ci][ti];
      bestFrom = c;
    }
  }
  if (!Number.isFinite(best) || !bestFrom) return { cost: best };
  const path = shortestPath(g, bestFrom, cityId) ?? undefined;
  return { cost: best, path };
}

export function buildQuoteFor(state: GridState, playerId: string, cityId: CityId): GridBuildHint | null {
  if (!CITY_BY_ID[cityId]) return null;
  const c = state.cities[cityId];
  if (!c) return null;
  const def = CITY_BY_ID[cityId];
  if (!state.regionsInPlay.includes(def.region)) return null;
  if (c.houses.includes(playerId)) return null;
  const slot = c.houses.length;
  if (slot >= slotLimit(state.step)) return null;
  const link = linkCostTo(state, playerId, cityId);
  if (!Number.isFinite(link.cost)) return null;
  const houseCost = HOUSE_COST[slot];
  const total = houseCost + link.cost;
  const p = getPlayer(state, playerId);
  return { houseCost, linkCost: link.cost, total, slot, affordable: total <= p.money, path: link.path };
}

// ---------------------------------------------------------------------------
// 回合顺序 / 行动者
// ---------------------------------------------------------------------------
export function activePlayerId(state: GridState): string | null {
  if (state.phase === 'GAME_OVER') return null;
  if (state.phase === 'AUCTION') return state.phase2.auction ? state.phase2.auction.currentBidder : state.phase2.cursor;
  if (state.phase === 'AUCTION_DISCARD') return state.pendingDiscardPlant ? state.pendingDiscardPlant.playerId : null;
  if (state.phase === 'DISCARD_FUEL') return state.pendingDiscardFuel ? state.pendingDiscardFuel.playerId : null;
  if (state.phase === 'BUY_FUEL' || state.phase === 'BUILD' || state.phase === 'BUREAUCRACY') {
    return state.activeIndex >= 0 ? (state.order[state.activeIndex] ?? null) : null;
  }
  return null;
}

export function nextEligible(state: GridState, afterId: string | null): string | null {
  const n = state.order.length;
  const start = afterId ? (state.order.indexOf(afterId) + 1) % n : 0;
  for (let i = 0; i < n; i += 1) {
    const id = state.order[(start + i) % n];
    if (!state.phase2.bought.includes(id) && !state.phase2.optedOut.includes(id)) return id;
  }
  return null;
}

export function sortOrder(state: GridState): void {
  const prev = state.order.slice();
  state.order.sort((a, b) => {
    const ca = cityCount(state, a);
    const cb = cityCount(state, b);
    if (cb !== ca) return cb - ca;
    const ha = highestPlant(state, a);
    const hb = highestPlant(state, b);
    if (hb !== ha) return hb - ha;
    return prev.indexOf(a) - prev.indexOf(b);
  });
}

function sortPlayers(players: GridPlayerState[]): void {
  players.sort((a, b) => a.seat - b.seat);
}

// ---------------------------------------------------------------------------
// 开局
// ---------------------------------------------------------------------------
function setup(ctx: SetupContext<GridConfig>): GridState {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < 2 || n > 4) throw new Error('player count must be 2..4');
  const v = PLAYER_COUNT_RULES[n];
  const cfg = normalizeConfig(ctx.config);
  const rng = createRng(ctx.rngSeed);
  const manualRegions = cfg.regionsMode === 'manual' && isValidRegionSelection(cfg.regions, v.regionsInPlay) ? cfg.regions.slice().sort() : null;
  const regionsInPlay = manualRegions ?? pickRegions(v.regionsInPlay, ctx.rngSeed);
  const pool = ALL_PLANTS.map((p) => p.number).filter((num) => !INITIAL_MARKET.includes(num) && num !== TOP_PLANT);
  const shuffled = rng.shuffle(pool);
  const kept = shuffled.slice(v.plantsToRemove);
  const deck = [TOP_PLANT, ...kept];
  const order = rng.shuffle(players.map((p) => p.id));
  const cities = {} as GridState['cities'];
  for (const c of ALL_CITIES) cities[c.id] = { houses: [] };

  const state: GridState = {
    config: cfg,
    seed: ctx.rngSeed,
    phase: 'AUCTION',
    round: 1,
    step: 1,
    step3Pending: false,
    step3CardInMarket: false,
    order,
    players: players.map((m, i) => ({
      id: m.id,
      nickname: m.nickname,
      seat: i,
      money: 50,
      plants: [],
      fuel: emptyFuel(),
    })),
    phase2: { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null },
    pendingDiscardPlant: null,
    pendingDiscardFuel: null,
    activeIndex: -1,
    market: INITIAL_MARKET.slice(),
    deck,
    step3Stash: [],
    fuelMarket: { ...INITIAL_FUEL_MARKET },
    fuelSupply: { ...INITIAL_FUEL_SUPPLY },
    regionsInPlay,
    cities,
    powerResults: {},
  };
  state.phase2.cursor = nextEligible(state, null);
  resolveCursorDefense(state, []);
  return state;
}

function startRound(s: GridState, events: GridEvent[]): void {
  s.phase = 'AUCTION';
  s.phase2 = { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null };
  s.pendingDiscardPlant = null;
  s.pendingDiscardFuel = null;
  s.activeIndex = -1;
  s.powerResults = {};
  s.phase2.cursor = nextEligible(s, null);
  resolveCursorDefense(s, events);
  events.push({ type: 'ROUND_START', round: s.round, step: s.step, order: s.order.slice(), step3Pending: s.step3Pending });
}

/** R13: first round every player must buy; if a candidate cannot afford any market plant, mark as opted out to avoid deadlock. */
function resolveCursorDefense(s: GridState, events: GridEvent[]): void {
  if (s.phase !== 'AUCTION' || s.phase2.auction) return;
  let guard = 0;
  while (s.phase === 'AUCTION' && !s.phase2.auction && s.phase2.cursor && guard < 12) {
    guard += 1;
    const cid = s.phase2.cursor;
    if (s.round === 1) {
      const p = getPlayer(s, cid);
      const affordable = currentMarket(s).some((num) => num <= p.money);
      if (!affordable) {
        s.phase2.optedOut.push(cid);
        events.push({ type: 'AUCTION_PASS', actorId: cid });
        const nx = nextEligible(s, cid);
        if (!nx) {
          endPhase2(s, events);
          return;
        }
        s.phase2.cursor = nx;
        continue;
      }
    }
    break;
  }
}

// ---------------------------------------------------------------------------
// 拍卖（阶段 2）
// ---------------------------------------------------------------------------
function finishAuctionTurn(s: GridState, events: GridEvent[]): void {
  s.phase = 'AUCTION';
  s.pendingDiscardPlant = null;
  s.pendingDiscardFuel = null;
  const winner = s.phase2.lastWinner;
  const nominator = s.phase2.lastNominator;
  let cursor: string | null;
  if (winner === nominator) {
    cursor = nextEligible(s, winner);
  } else {
    const nomStill = !!nominator && !s.phase2.bought.includes(nominator) && !s.phase2.optedOut.includes(nominator);
    cursor = nomStill ? nominator : nextEligible(s, nominator);
  }
  if (!cursor) {
    endPhase2(s, events);
    return;
  }
  s.phase2.cursor = cursor;
  resolveCursorDefense(s, events);
}

function resolveAuction(s: GridState, events: GridEvent[]): void {
  const a = s.phase2.auction;
  if (!a) return;
  const winner = a.highestBidder;
  const price = a.highestBid;
  const plantNumber = a.plantNumber;
  const nominator = a.nominator;
  const p = getPlayer(s, winner);
  p.money -= price;
  s.market = s.market.filter((num) => num !== plantNumber);
  p.plants.push(plantNumber);
  p.plants.sort((x, y) => x - y);
  s.phase2.bought.push(winner);
  s.phase2.anyBought = true;
  s.phase2.auction = null;
  s.phase2.lastWinner = winner;
  s.phase2.lastNominator = nominator;
  events.push({ type: 'PLANT_WON', actorId: winner, plantNumber, price });
  drawPlant(s, 'PHASE2', events);
  if (p.plants.length > variantOf(s).maxPlants) {
    s.pendingDiscardPlant = { playerId: winner, newPlantNumber: plantNumber };
    s.phase = 'AUCTION_DISCARD';
    return;
  }
  finishAuctionTurn(s, events);
}

function nominate(s: GridState, pid: string, plantNumber: number, bid: number, events: GridEvent[]): string | null {
  if (s.phase !== 'AUCTION' || s.phase2.auction || s.phase2.cursor !== pid) return 'NOT_YOUR_TURN';
  if (!currentMarket(s).includes(plantNumber)) return 'PLANT_NOT_IN_MARKET';
  const p = getPlayer(s, pid);
  if (!Number.isInteger(bid) || bid < plantNumber) return 'BID_TOO_LOW';
  if (bid > p.money) return 'NOT_ENOUGH_MONEY';
  const eligible = s.order.filter((id) => !s.phase2.bought.includes(id) && !s.phase2.optedOut.includes(id));
  const idx = eligible.indexOf(pid);
  if (idx < 0) return 'NOT_ELIGIBLE';
  const ring = eligible.slice(idx).concat(eligible.slice(0, idx));
  const auction: AuctionState = {
    plantNumber,
    nominator: pid,
    highestBid: bid,
    highestBidder: pid,
    ring,
    currentBidder: ring.length > 1 ? ring[1] : null,
  };
  s.phase2.auction = auction;
  events.push({ type: 'AUCTION_START', actorId: pid, plantNumber, bid });
  if (ring.length === 1) resolveAuction(s, events);
  return null;
}

function bid(s: GridState, pid: string, amount: number, events: GridEvent[]): string | null {
  const a = s.phase2.auction;
  if (s.phase !== 'AUCTION' || !a || a.currentBidder !== pid) return 'NOT_YOUR_TURN';
  if (!Number.isInteger(amount) || amount < a.highestBid + 1) return 'BID_TOO_LOW';
  if (amount > getPlayer(s, pid).money) return 'NOT_ENOUGH_MONEY';
  a.highestBid = amount;
  a.highestBidder = pid;
  const i = a.ring.indexOf(pid);
  a.currentBidder = a.ring[(i + 1) % a.ring.length];
  events.push({ type: 'BID', actorId: pid, plantNumber: a.plantNumber, amount });
  return null;
}

function bidPass(s: GridState, pid: string, events: GridEvent[]): string | null {
  const a = s.phase2.auction;
  if (s.phase !== 'AUCTION' || !a || a.currentBidder !== pid) return 'NOT_YOUR_TURN';
  events.push({ type: 'BID_PASS', actorId: pid, plantNumber: a.plantNumber });
  const i = a.ring.indexOf(pid);
  if (i >= 0) a.ring.splice(i, 1);
  if (a.ring.length <= 1) {
    resolveAuction(s, events);
    return null;
  }
  a.currentBidder = a.ring[i % a.ring.length];
  return null;
}

function auctionPass(s: GridState, pid: string, events: GridEvent[]): string | null {
  if (s.phase !== 'AUCTION' || s.phase2.auction || s.phase2.cursor !== pid) return 'NOT_YOUR_TURN';
  if (s.round === 1) return 'FIRST_ROUND_MUST_BID';
  s.phase2.optedOut.push(pid);
  events.push({ type: 'AUCTION_PASS', actorId: pid });
  s.phase2.cursor = nextEligible(s, pid);
  if (!s.phase2.cursor) {
    endPhase2(s, events);
    return null;
  }
  resolveCursorDefense(s, events);
  return null;
}

function discardPlant(s: GridState, pid: string, plantNumber: number, events: GridEvent[]): string | null {
  const pending = s.pendingDiscardPlant;
  if (s.phase !== 'AUCTION_DISCARD' || !pending || pending.playerId !== pid) return 'NOT_YOUR_TURN';
  const p = getPlayer(s, pid);
  if (plantNumber === pending.newPlantNumber) return 'CANNOT_DISCARD_NEW_PLANT';
  if (!p.plants.includes(plantNumber)) return 'PLANT_NOT_OWNED';
  p.plants = p.plants.filter((num) => num !== plantNumber);
  events.push({ type: 'PLANT_DISCARDED', actorId: pid, plantNumber });
  s.pendingDiscardPlant = null;
  if (!isStorageFeasible(p.plants, p.fuel)) {
    s.phase = 'DISCARD_FUEL';
    s.pendingDiscardFuel = { playerId: pid };
    return null;
  }
  finishAuctionTurn(s, events);
  return null;
}

function discardFuel(s: GridState, pid: string, amounts: Partial<Record<FuelId, number>>, events: GridEvent[]): string | null {
  const pending = s.pendingDiscardFuel;
  if (s.phase !== 'DISCARD_FUEL' || !pending || pending.playerId !== pid) return 'NOT_YOUR_TURN';
  const p = getPlayer(s, pid);
  const raw = (amounts && typeof amounts === 'object' ? amounts : {}) as Record<string, unknown>;
  const clean: Partial<Record<FuelId, number>> = {};
  let total = 0;
  for (const k of Object.keys(raw)) {
    if (!(FUEL_IDS as string[]).includes(k)) return 'INVALID_FUEL';
    const n = raw[k];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return 'INVALID_AMOUNT';
    if (n > p.fuel[k as FuelId]) return 'FUEL_NOT_OWNED';
    if (n > 0) {
      clean[k as FuelId] = n;
      total += n;
    }
  }
  if (total <= 0) return 'NO_FUEL_DISCARDED';
  for (const f of FUEL_IDS) {
    const n = clean[f] ?? 0;
    if (n > 0) {
      p.fuel[f] -= n;
      s.fuelSupply[f] += n;
    }
  }
  events.push({ type: 'FUEL_DISCARDED', actorId: pid, fuel: clean });
  if (isStorageFeasible(p.plants, p.fuel)) {
    s.pendingDiscardFuel = null;
    finishAuctionTurn(s, events);
  }
  return null;
}

function endPhase2(s: GridState, events: GridEvent[]): void {
  s.phase2.cursor = null;
  s.phase2.auction = null;
  if (s.round > 1 && !s.phase2.anyBought) {
    const lowest = currentMarket(s)[0];
    if (lowest !== undefined) {
      s.market.shift();
      events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'no_purchase' });
      drawPlant(s, 'PHASE2', events);
    }
  }
  // R17：Step 3 卡早于 Step 2 出现时，先补做 Step 2 的一次性市场调整（移除最低实牌并补 1 张）
  if (s.step3CardInMarket) {
    applyStep2BeforeStep3(s, 'PHASE2', events);
    const lowest = s.market[0];
    if (lowest !== undefined) {
      s.market.shift();
      events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'step3' });
    }
    s.step3CardInMarket = false;
  }
  if (s.round === 1) sortOrder(s);
  s.phase = 'BUY_FUEL';
  s.activeIndex = s.order.length - 1;
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: 'STEP_CHANGED', step: 3, reason: 'step3_card' });
  }
}

// ---------------------------------------------------------------------------
// 补牌与废弃检查
// ---------------------------------------------------------------------------
type DrawContext = 'PHASE2' | 'PHASE4' | 'PHASE5';

function drawPlant(s: GridState, context: DrawContext, events: GridEvent[]): number | null {
  if (s.deck.length) {
    const num = s.deck.shift() as number;
    s.market.push(num);
    s.market.sort((a, b) => a - b);
    events.push({ type: 'PLANT_ADDED', plantNumber: num });
    obsoleteLoop(s, context, events);
    return num;
  }
  if (s.step3Pending) return null;
  s.step3Pending = true;
  events.push({ type: 'STEP3_CARD_DRAWN', phase: context });
  if (context === 'PHASE2') {
    s.step3CardInMarket = true;
    s.deck = createRng(`${s.seed}:step3`).shuffle(s.step3Stash);
    s.step3Stash = [];
    return null;
  }
  // 先把 Step 3 卡下压着的电厂洗回牌堆（作为新牌堆），再按官方规则先补做 Step 2 的一次性调整，最后执行 Step 3 的移除
  s.deck = createRng(`${s.seed}:step3`).shuffle(s.step3Stash);
  s.step3Stash = [];
  applyStep2BeforeStep3(s, context, events);
  const lowest = s.market[0];
  if (lowest !== undefined) {
    s.market.shift();
    events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'step3' });
  }
  if (context === 'PHASE4') obsoleteLoop(s, context, events);
  return null;
}

/**
 * R17：官方规则「极少数情况下 Step 3 会早于 Step 2 开始——此时先完成 Step 2 的全部变更，再继续 Step 3 的变更」。
 * Step 2 的「全部变更」中需要在此处落实的是：进入 Step 2，并且一次性从当前市场移除最低编号实牌、从牌堆补 1 张。
 * 其余（第二座房屋 15 元、补充表中列）由 Step 3 的规则自然覆盖（Step 3 允许三座房屋、使用右列补充）。
 */
function applyStep2BeforeStep3(s: GridState, context: DrawContext, events: GridEvent[]): void {
  if (s.step !== 1) return;
  s.step = 2;
  events.push({ type: 'STEP_CHANGED', step: 2, reason: 'step2_cities' });
  const lowest = currentMarket(s)[0];
  if (lowest !== undefined) {
    s.market.shift();
    events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'step2' });
    drawPlant(s, context, events);
  }
}

function obsoleteLoop(s: GridState, context: DrawContext, events: GridEvent[]): void {
  let guard = 0;
  while (guard < 60) {
    guard += 1;
    const actual = currentMarket(s);
    if (!actual.length) break;
    const lowest = actual[0];
    if (lowest > maxCities(s)) break;
    s.market.shift();
    events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'obsolete' });
    drawPlant(s, context, events);
  }
}

// ---------------------------------------------------------------------------
// 阶段 3：购买燃料
// ---------------------------------------------------------------------------
function buyFuel(s: GridState, pid: string, fuel: FuelId, count: number, events: GridEvent[]): string | null {
  if (s.phase !== 'BUY_FUEL' || activePlayerId(s) !== pid) return 'NOT_YOUR_TURN';
  if (!(FUEL_IDS as string[]).includes(fuel)) return 'INVALID_FUEL';
  const p = getPlayer(s, pid);
  if (!Number.isInteger(count) || count < 1) return 'INVALID_AMOUNT';
  if (s.fuelMarket[fuel] < count) return 'FUEL_NOT_AVAILABLE';
  const cost = buyCost(fuel, s.fuelMarket[fuel], count);
  if (cost > p.money) return 'NOT_ENOUGH_MONEY';
  const nf: Record<FuelId, number> = { ...p.fuel, [fuel]: p.fuel[fuel] + count };
  if (!isStorageFeasible(p.plants, nf)) return 'STORAGE_EXCEEDED';
  p.money -= cost;
  s.fuelMarket[fuel] -= count;
  p.fuel = nf;
  events.push({ type: 'FUEL_BOUGHT', actorId: pid, fuel, count, cost });
  return null;
}

function endBuy(s: GridState, pid: string, events: GridEvent[]): string | null {
  if (s.phase !== 'BUY_FUEL' || activePlayerId(s) !== pid) return 'NOT_YOUR_TURN';
  s.activeIndex -= 1;
  if (s.activeIndex < 0) {
    s.phase = 'BUILD';
    s.activeIndex = s.order.length - 1;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 阶段 4：铺设城市
// ---------------------------------------------------------------------------
function buildCity(s: GridState, pid: string, cityId: CityId, events: GridEvent[]): string | null {
  if (s.phase !== 'BUILD' || activePlayerId(s) !== pid) return 'NOT_YOUR_TURN';
  if (!CITY_BY_ID[cityId]) return 'UNKNOWN_CITY';
  const def = CITY_BY_ID[cityId];
  if (!s.regionsInPlay.includes(def.region)) return 'REGION_NOT_IN_PLAY';
  const c = s.cities[cityId];
  if (c.houses.includes(pid)) return 'CITY_ALREADY_OWNED';
  const slot = c.houses.length;
  if (slot >= slotLimit(s.step)) return 'CITY_FULL';
  const link = linkCostTo(s, pid, cityId);
  if (!Number.isFinite(link.cost)) return 'CITY_NOT_CONNECTED';
  const houseCost = HOUSE_COST[slot];
  const total = houseCost + link.cost;
  const p = getPlayer(s, pid);
  if (total > p.money) return 'NOT_ENOUGH_MONEY';
  p.money -= total;
  c.houses.push(pid);
  events.push({ type: 'CITY_BUILT', actorId: pid, cityId, slot, houseCost, linkCost: link.cost, totalCost: total });
  obsoleteLoop(s, 'PHASE4', events);
  return null;
}

function endBuild(s: GridState, pid: string, events: GridEvent[]): string | null {
  if (s.phase !== 'BUILD' || activePlayerId(s) !== pid) return 'NOT_YOUR_TURN';
  s.activeIndex -= 1;
  if (s.activeIndex < 0) {
    endPhase4(s, events);
    return null;
  }
  return null;
}

function endPhase4(s: GridState, events: GridEvent[]): void {
  const v = variantOf(s);
  if (s.players.some((p) => cityCount(s, p.id) >= v.endCities)) {
    gameOver(s, events);
    return;
  }
  if (s.step === 1 && maxCities(s) >= v.step2Cities) {
    s.step = 2;
    events.push({ type: 'STEP_CHANGED', step: 2, reason: 'step2_cities' });
    const lowest = currentMarket(s)[0];
    if (lowest !== undefined) {
      s.market.shift();
      events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'step2' });
      drawPlant(s, 'PHASE4', events);
    }
  }
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: 'STEP_CHANGED', step: 3, reason: 'step3_card' });
  }
  s.phase = 'BUREAUCRACY';
  s.activeIndex = 0;
  s.powerResults = {};
}

// ---------------------------------------------------------------------------
// 阶段 5：发电
// ---------------------------------------------------------------------------
function validatePowerPlan(
  s: GridState,
  p: GridPlayerState,
  plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>,
): { code: string | null; used: Record<FuelId, number>; raw: number } {
  const used = emptyFuel();
  let raw = 0;
  if (!Array.isArray(plan)) return { code: 'INVALID_PLAN', used, raw };
  const seen = new Set<number>();
  for (const item of plan) {
    if (!item || typeof item !== 'object') return { code: 'INVALID_PLAN', used, raw };
    const num = item.plantNumber;
    if (typeof num !== 'number' || seen.has(num) || !p.plants.includes(num)) return { code: 'PLANT_NOT_OWNED', used, raw };
    seen.add(num);
    const d = PLANT_BY_NUMBER[num];
    if (!d) return { code: 'PLANT_NOT_OWNED', used, raw };
    const f = (item.fuel && typeof item.fuel === 'object' ? item.fuel : {}) as Record<string, unknown>;
    const entries: Array<[FuelId, number]> = [];
    for (const k of Object.keys(f)) {
      if (!(FUEL_IDS as string[]).includes(k)) return { code: 'INVALID_FUEL', used, raw };
      const n = f[k];
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return { code: 'INVALID_AMOUNT', used, raw };
      if (n > 0) entries.push([k as FuelId, n]);
    }
    const kind: PlantKind = d.kind;
    if (kind === 'eco') {
      if (entries.length) return { code: 'ECO_NEEDS_NO_FUEL', used, raw };
    } else if (kind === 'hybrid') {
      if (entries.some(([k]) => k !== 'fuel_1' && k !== 'fuel_2')) return { code: 'WRONG_FUEL_TYPE', used, raw };
      const sum = entries.reduce((a, [, n]) => a + n, 0);
      if (sum !== d.fuelCost) return { code: 'WRONG_FUEL_AMOUNT', used, raw };
    } else {
      if (entries.length !== 1 || entries[0][0] !== kind || entries[0][1] !== d.fuelCost) {
        return { code: 'WRONG_FUEL_TYPE', used, raw };
      }
    }
    for (const [k, n] of entries) used[k] += n;
    raw += d.capacity;
  }
  for (const f of FUEL_IDS) {
    if (used[f] > p.fuel[f]) return { code: 'FUEL_NOT_ENOUGH', used, raw };
  }
  return { code: null, used, raw };
}

function power(s: GridState, pid: string, plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>, events: GridEvent[]): string | null {
  if (s.phase !== 'BUREAUCRACY' || activePlayerId(s) !== pid) return 'NOT_YOUR_TURN';
  const p = getPlayer(s, pid);
  const check = validatePowerPlan(s, p, plan);
  if (check.code) return check.code;
  const cities = cityCount(s, pid);
  const powered = Math.min(check.raw, cities);
  const income = PAYMENT_TABLE[Math.min(powered, 20)];
  for (const f of FUEL_IDS) {
    const n = check.used[f];
    if (n > 0) {
      p.fuel[f] -= n;
      s.fuelSupply[f] += n;
    }
  }
  p.money += income;
  s.powerResults[pid] = { powered, income };
  events.push({
    type: 'PLANTS_POWERED',
    actorId: pid,
    plan: plan.map((x) => ({ plantNumber: x.plantNumber, fuel: { ...x.fuel } })),
    powered,
    income,
  });
  s.activeIndex += 1;
  if (s.activeIndex >= s.order.length) endPhase5(s, events);
  return null;
}

function endPhase5(s: GridState, events: GridEvent[]): void {
  // R17：若本阶段抽牌会翻出 Step 3 卡且尚未进入 Step 2，则本次补充按 Step 2 列执行（官方：Step 3 卡在阶段 5 翻出时补充按中列最后执行一次）
  const willDrawStep3 = s.step === 1 && !s.step3Pending && s.deck.length === 0;
  const table = RESTOCK[s.players.length][willDrawStep3 ? 2 : s.step];
  const added: Partial<Record<FuelId, number>> = {};
  FUEL_IDS.forEach((f, i) => {
    const add = Math.max(0, Math.min(table[i], FUEL_CAP[f] - s.fuelMarket[f], s.fuelSupply[f]));
    s.fuelMarket[f] += add;
    s.fuelSupply[f] -= add;
    added[f] = add;
  });
  events.push({ type: 'MARKET_RESTOCKED', added });
  if (s.step < 3 && !s.step3Pending) {
    const highest = s.market[s.market.length - 1];
    if (highest !== undefined) {
      s.market.pop();
      s.step3Stash.push(highest);
      drawPlant(s, 'PHASE5', events);
    }
  } else if (s.step === 3) {
    const lowest = s.market.shift();
    if (lowest !== undefined) events.push({ type: 'PLANT_REMOVED', plantNumber: lowest, reason: 'end_of_step3_round' });
    if (s.deck.length) drawPlant(s, 'PHASE5', events);
  }
  s.round += 1;
  sortOrder(s);
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: 'STEP_CHANGED', step: 3, reason: 'step3_card' });
  }
  startRound(s, events);
}

// ---------------------------------------------------------------------------
// 终局
// ---------------------------------------------------------------------------
export function computeRankings(s: GridState): GridRankingEntry[] {
  const rows = s.players.map((p) => {
    const best = maxPowerable(p.plants, p.fuel);
    const cities = cityCount(s, p.id);
    const powered = Math.min(best.powered, cities);
    return {
      playerId: p.id,
      seat: p.seat,
      powered,
      cities,
      money: p.money,
      plantCount: p.plants.length,
    };
  });
  rows.sort((a, b) => b.powered - a.powered || b.money - a.money || b.cities - a.cities || a.seat - b.seat);
  let rank = 0;
  let prev: string | null = null;
  const out: GridRankingEntry[] = [];
  rows.forEach((r, i) => {
    const key = `${r.powered}|${r.money}|${r.cities}`;
    if (key !== prev) {
      rank = i + 1;
      prev = key;
    }
    out.push({
      playerId: r.playerId,
      rank,
      score: r.powered,
      details: { cities: r.cities, money: r.money, plantCount: r.plantCount, powered: r.powered, seat: r.seat },
    });
  });
  return out;
}

function gameOver(s: GridState, events: GridEvent[]): void {
  s.phase = 'GAME_OVER';
  s.activeIndex = -1;
  const rankings = computeRankings(s);
  s.rankings = rankings;
  events.push({ type: 'GAME_OVER', rankings });
}

// ---------------------------------------------------------------------------
// 合法动作与提示
// ---------------------------------------------------------------------------
function emptyHints(): GridHints {
  return {
    nominatablePlants: [],
    bidRange: null,
    canPassAuction: false,
    buildable: {},
    fuelBuyCost: { fuel_1: [], fuel_2: [], fuel_3: [], fuel_4: [] },
    autoPowerPlan: [],
    maxPowerable: 0,
    incomePreview: [],
    discardFuelOverflow: 0,
  };
}

function hintsFor(s: GridState, viewer: GridPlayerState | null): GridHints {
  if (!viewer) return emptyHints();
  const h = emptyHints();
  const active = activePlayerId(s);
  const isActive = active === viewer.id;

  if (s.phase === 'AUCTION' && isActive) {
    if (s.phase2.auction) {
      if (s.phase2.auction.currentBidder === viewer.id) {
        h.bidRange = { min: s.phase2.auction.highestBid + 1, max: viewer.money };
      }
    } else {
      h.nominatablePlants = currentMarket(s).filter((num) => num <= viewer.money);
      h.canPassAuction = s.round > 1;
    }
  }

  for (const c of ALL_CITIES) {
    const q = buildQuoteFor(s, viewer.id, c.id);
    if (q) h.buildable[c.id] = q;
  }

  for (const f of FUEL_IDS) {
    const list: Array<{ count: number; cost: number }> = [];
    const stock = s.fuelMarket[f];
    for (let count = 1; count <= stock; count += 1) {
      const cost = buyCost(f, stock, count);
      if (cost > viewer.money) break;
      const nf: Record<FuelId, number> = { ...viewer.fuel, [f]: viewer.fuel[f] + count };
      if (!isStorageFeasible(viewer.plants, nf)) break;
      list.push({ count, cost });
    }
    h.fuelBuyCost[f] = list;
  }

  const best = maxPowerable(viewer.plants, viewer.fuel);
  h.autoPowerPlan = best.plan;
  const cities = cityCount(s, viewer.id);
  h.maxPowerable = Math.min(best.powered, cities);
  const maxIncomeCities = Math.min(cities, 20);
  for (let i = 0; i <= maxIncomeCities; i += 1) h.incomePreview.push(PAYMENT_TABLE[i]);
  h.discardFuelOverflow = Math.max(
    0,
    FUEL_IDS.reduce((sum, f) => sum + viewer.fuel[f], 0) - maxStorableFuel(viewer.plants),
  );
  return h;
}

function getValidActions(state: GridState, playerId: string): ValidActionDescriptor<GridAction>[] {
  if (state.phase === 'GAME_OVER') return [];
  if (activePlayerId(state) !== playerId) return [];
  const out: ValidActionDescriptor<GridAction>[] = [];
  const p = getPlayer(state, playerId);

  if (state.phase === 'AUCTION') {
    const a = state.phase2.auction;
    if (a) {
      if (a.currentBidder === playerId) {
        const min = a.highestBid + 1;
        if (min <= p.money) out.push({ type: 'BID', label: `BID:${min}`, action: { type: 'BID', amount: min } });
        out.push({ type: 'BID_PASS', label: 'BID_PASS', action: { type: 'BID_PASS' } });
      }
    } else {
      for (const num of currentMarket(state)) {
        if (num <= p.money) {
          out.push({ type: 'NOMINATE', label: `NOMINATE:${num}`, action: { type: 'NOMINATE', plantNumber: num, bid: num } });
        }
      }
      if (state.round > 1) out.push({ type: 'AUCTION_PASS', label: 'AUCTION_PASS', action: { type: 'AUCTION_PASS' } });
    }
    return out;
  }

  if (state.phase === 'AUCTION_DISCARD') {
    const pending = state.pendingDiscardPlant;
    if (pending) {
      for (const num of p.plants) {
        if (num === pending.newPlantNumber) continue;
        out.push({ type: 'DISCARD_PLANT', label: `DISCARD_PLANT:${num}`, action: { type: 'DISCARD_PLANT', plantNumber: num } });
      }
    }
    return out;
  }

  if (state.phase === 'DISCARD_FUEL') {
    const min = minimalFuelDiscard(p.plants, p.fuel);
    if (Object.keys(min).length > 0) {
      out.push({ type: 'DISCARD_FUEL', label: 'DISCARD_FUEL', action: { type: 'DISCARD_FUEL', fuel: min } });
    }
    return out;
  }

  if (state.phase === 'BUY_FUEL') {
    for (const f of FUEL_IDS) {
      const stock = state.fuelMarket[f];
      for (let count = 1; count <= stock; count += 1) {
        const cost = buyCost(f, stock, count);
        if (cost > p.money) break;
        const nf: Record<FuelId, number> = { ...p.fuel, [f]: p.fuel[f] + count };
        if (!isStorageFeasible(p.plants, nf)) break;
        out.push({ type: 'BUY_FUEL', label: `BUY_FUEL:${f}:${count}`, action: { type: 'BUY_FUEL', fuel: f, count } });
      }
    }
    out.push({ type: 'END_BUY', label: 'END_BUY', action: { type: 'END_BUY' } });
    return out;
  }

  if (state.phase === 'BUILD') {
    for (const c of ALL_CITIES) {
      const q = buildQuoteFor(state, playerId, c.id);
      if (q && q.affordable) {
        out.push({ type: 'BUILD_CITY', label: `BUILD_CITY:${c.id}`, action: { type: 'BUILD_CITY', cityId: c.id } });
      }
    }
    out.push({ type: 'END_BUILD', label: 'END_BUILD', action: { type: 'END_BUILD' } });
    return out;
  }

  if (state.phase === 'BUREAUCRACY') {
    const best = maxPowerable(p.plants, p.fuel);
    out.push({ type: 'POWER_PLANTS', label: 'POWER_PLANTS', action: { type: 'POWER_PLANTS', plan: best.plan } });
    return out;
  }

  return out;
}

function getTurnInfo(state: GridState): TurnInfo {
  const active = activePlayerId(state);
  return { round: state.round, phase: state.phase, activePlayerIds: active ? [active] : [] };
}

// ---------------------------------------------------------------------------
// 执行动作（纯函数）
// ---------------------------------------------------------------------------
function fail(code: string): ApplyActionResult<GridState, GridAction> {
  return { valid: false, errorCode: code, error: code };
}

function applyAction(state: GridState, playerId: string, action: GridAction): ApplyActionResult<GridState, GridAction> {
  if (state.phase === 'GAME_OVER') return fail('GAME_OVER');
  const a = action as GridAction | null;
  if (!a || typeof a !== 'object' || typeof a.type !== 'string') return fail('BAD_ACTION');
  if (activePlayerId(state) !== playerId) return fail('NOT_YOUR_TURN');

  const s = structuredClone(state);
  const events: GridEvent[] = [];
  let err: string | null = null;

  switch (a.type) {
    case 'NOMINATE':
      if (s.phase !== 'AUCTION') return fail('WRONG_PHASE');
      err = nominate(s, playerId, a.plantNumber, a.bid, events);
      break;
    case 'BID':
      if (s.phase !== 'AUCTION') return fail('WRONG_PHASE');
      err = bid(s, playerId, a.amount, events);
      break;
    case 'BID_PASS':
      if (s.phase !== 'AUCTION') return fail('WRONG_PHASE');
      err = bidPass(s, playerId, events);
      break;
    case 'AUCTION_PASS':
      if (s.phase !== 'AUCTION') return fail('WRONG_PHASE');
      err = auctionPass(s, playerId, events);
      break;
    case 'DISCARD_PLANT':
      if (s.phase !== 'AUCTION_DISCARD') return fail('WRONG_PHASE');
      err = discardPlant(s, playerId, a.plantNumber, events);
      break;
    case 'DISCARD_FUEL':
      if (s.phase !== 'DISCARD_FUEL') return fail('WRONG_PHASE');
      err = discardFuel(s, playerId, a.fuel, events);
      break;
    case 'BUY_FUEL':
      if (s.phase !== 'BUY_FUEL') return fail('WRONG_PHASE');
      err = buyFuel(s, playerId, a.fuel, a.count, events);
      break;
    case 'END_BUY':
      if (s.phase !== 'BUY_FUEL') return fail('WRONG_PHASE');
      err = endBuy(s, playerId, events);
      break;
    case 'BUILD_CITY':
      if (s.phase !== 'BUILD') return fail('WRONG_PHASE');
      err = buildCity(s, playerId, a.cityId, events);
      break;
    case 'END_BUILD':
      if (s.phase !== 'BUILD') return fail('WRONG_PHASE');
      err = endBuild(s, playerId, events);
      break;
    case 'POWER_PLANTS':
      if (s.phase !== 'BUREAUCRACY') return fail('WRONG_PHASE');
      err = power(s, playerId, a.plan, events);
      break;
    default:
      return fail('UNKNOWN_ACTION');
  }
  if (err) return fail(err);
  sortPlayers(s.players);
  return { valid: true, nextState: s, events };
}

// ---------------------------------------------------------------------------
// 玩家视角
// ---------------------------------------------------------------------------
function getPlayerView(state: GridState, viewerId: string | null): GridPlayerView {
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) ?? null : null;
  const v = variantOf(state);
  const fuelPrices: Record<FuelId, number | null> = {
    fuel_1: state.fuelMarket.fuel_1 > 0 ? unitPrice('fuel_1', state.fuelMarket.fuel_1) : null,
    fuel_2: state.fuelMarket.fuel_2 > 0 ? unitPrice('fuel_2', state.fuelMarket.fuel_2) : null,
    fuel_3: state.fuelMarket.fuel_3 > 0 ? unitPrice('fuel_3', state.fuelMarket.fuel_3) : null,
    fuel_4: state.fuelMarket.fuel_4 > 0 ? unitPrice('fuel_4', state.fuelMarket.fuel_4) : null,
  };
  const cities = {} as GridState['cities'];
  for (const cid of Object.keys(state.cities) as CityId[]) cities[cid] = { houses: state.cities[cid].houses.slice() };
  const view: GridPlayerView = {
    gameId: 'grid_core',
    youId: viewer ? viewer.id : '',
    phase: state.phase,
    round: state.round,
    step: state.step,
    step3Pending: state.step3Pending,
    step3CardInMarket: state.step3CardInMarket,
    order: state.order.slice(),
    activePlayerId: activePlayerId(state),
    players: state.players.map((p) => {
      const caps = storageCaps(p.plants);
      return {
        id: p.id,
        nickname: p.nickname,
        seat: p.seat,
        money: p.money,
        plants: p.plants.slice(),
        fuel: { ...p.fuel },
        cities: playerCities(state, p.id),
        maxPlants: v.maxPlants,
        storage: {
          coalOilCap: caps.coalOilCap,
          coalOnlyCap: caps.coalOnlyCap,
          oilOnlyCap: caps.oilOnlyCap,
          garbageCap: caps.garbageCap,
          uraniumCap: caps.uraniumCap,
        },
      };
    }),
    market: state.market.slice(),
    deckCount: state.deck.length,
    step3StashCount: state.step3Stash.length,
    fuelMarket: { ...state.fuelMarket },
    fuelSupply: { ...state.fuelSupply },
    fuelPrices,
    cities,
    regionsInPlay: state.regionsInPlay.slice(),
    auction: state.phase2.auction
      ? { ...state.phase2.auction, ring: state.phase2.auction.ring.slice() }
      : null,
    phase2: { bought: state.phase2.bought.slice(), optedOut: state.phase2.optedOut.slice() },
    pendingDiscardPlant: state.pendingDiscardPlant ? { ...state.pendingDiscardPlant } : null,
    powerResults: structuredClone(state.powerResults),
    hints: hintsFor(state, viewer),
  };
  if (state.phase === 'DISCARD_FUEL' && state.pendingDiscardFuel) {
    const dp = state.players.find((p) => p.id === state.pendingDiscardFuel?.playerId);
    if (dp) view.discardFuelMin = minimalFuelDiscard(dp.plants, dp.fuel);
  }
  if (state.rankings) view.rankings = structuredClone(state.rankings);
  return view;
}

// ---------------------------------------------------------------------------
// 托管 AI
// ---------------------------------------------------------------------------
function plantValue(p: GridPlayerState, num: number): number {
  const d = PLANT_BY_NUMBER[num];
  const totalCap = p.plants.reduce((sum, n) => sum + (PLANT_BY_NUMBER[n]?.capacity ?? 0), 0);
  return (
    d.capacity / (num + 2) +
    (d.kind === 'eco' ? 0.6 : 0) +
    (d.kind === 'hybrid' ? 0.3 : 0) +
    (d.capacity > totalCap ? 1 : 0)
  );
}

function pickBotActionEasy(state: GridState, playerId: string): GridAction {
  const p = getPlayer(state, playerId);
  const v = variantOf(state);

  if (state.phase === 'AUCTION') {
    const a = state.phase2.auction;
    if (a) {
      const d = PLANT_BY_NUMBER[a.plantNumber];
      const limit = Math.min(p.money, Math.floor(a.plantNumber * 1.4) + d.capacity * 2);
      if (a.highestBid + 1 <= limit) return { type: 'BID', amount: a.highestBid + 1 };
      return { type: 'BID_PASS' };
    }
    const cands = currentMarket(state)
      .filter((num) => num <= p.money)
      .sort((x, y) => plantValue(p, y) - plantValue(p, x) || x - y);
    if (state.round === 1) {
      if (!cands.length) return { type: 'AUCTION_PASS' };
      return { type: 'NOMINATE', plantNumber: cands[0], bid: cands[0] };
    }
    const best = cands[0];
    if (best !== undefined && p.money - best >= 15 && (plantValue(p, best) >= 1.2 || p.plants.length < v.maxPlants)) {
      return { type: 'NOMINATE', plantNumber: best, bid: best };
    }
    return { type: 'AUCTION_PASS' };
  }

  if (state.phase === 'AUCTION_DISCARD') {
    const pending = state.pendingDiscardPlant;
    if (!pending) return { type: 'END_BUILD' };
    const existing = p.plants
      .filter((num) => num !== pending.newPlantNumber)
      .sort(
        (x, y) =>
          (PLANT_BY_NUMBER[x]?.capacity ?? 0) - (PLANT_BY_NUMBER[y]?.capacity ?? 0) ||
          (PLANT_BY_NUMBER[y]?.fuelCost ?? 0) - (PLANT_BY_NUMBER[x]?.fuelCost ?? 0) ||
          x - y,
      );
    return { type: 'DISCARD_PLANT', plantNumber: existing[0] ?? pending.newPlantNumber };
  }

  if (state.phase === 'DISCARD_FUEL') {
    return { type: 'DISCARD_FUEL', fuel: minimalFuelDiscard(p.plants, p.fuel) };
  }

  if (state.phase === 'BUY_FUEL') {
    const need = emptyFuel();
    const sorted = p.plants.slice().sort((x, y) => (PLANT_BY_NUMBER[y]?.capacity ?? 0) - (PLANT_BY_NUMBER[x]?.capacity ?? 0));
    for (const num of sorted) {
      const d = PLANT_BY_NUMBER[num];
      if (!d || d.kind === 'eco') continue;
      if (d.kind === 'hybrid') {
        const coalCheaper =
          state.fuelMarket.fuel_1 > 0 &&
          (state.fuelMarket.fuel_2 <= 0 ||
            unitPrice('fuel_1', state.fuelMarket.fuel_1) <= unitPrice('fuel_2', state.fuelMarket.fuel_2));
        need[coalCheaper ? 'fuel_1' : 'fuel_2'] += d.fuelCost;
      } else {
        need[d.kind] += d.fuelCost;
      }
    }
    const cities = cityCount(state, playerId);
    const reserve = cities >= 1 && cities < v.endCities ? 10 : 0;
    for (const f of FUEL_IDS) {
      const missing = need[f] - p.fuel[f];
      if (missing <= 0 || state.fuelMarket[f] <= 0) continue;
      for (let c = Math.min(missing, state.fuelMarket[f]); c >= 1; c -= 1) {
        const cost = buyCost(f, state.fuelMarket[f], c);
        const nf: Record<FuelId, number> = { ...p.fuel, [f]: p.fuel[f] + c };
        if (cost <= p.money - reserve && isStorageFeasible(p.plants, nf)) {
          return { type: 'BUY_FUEL', fuel: f, count: c };
        }
      }
    }
    if (p.money >= 30) {
      const order = FUEL_IDS.filter((f) => state.fuelMarket[f] > 0).sort(
        (x, y) => unitPrice(x, state.fuelMarket[x]) - unitPrice(y, state.fuelMarket[y]),
      );
      for (const f of order) {
        const nf: Record<FuelId, number> = { ...p.fuel, [f]: p.fuel[f] + 1 };
        if (unitPrice(f, state.fuelMarket[f]) <= p.money && isStorageFeasible(p.plants, nf)) {
          return { type: 'BUY_FUEL', fuel: f, count: 1 };
        }
      }
    }
    return { type: 'END_BUY' };
  }

  if (state.phase === 'BUILD') {
    const quotes = ALL_CITIES.map((c) => ({ cityId: c.id, q: buildQuoteFor(state, playerId, c.id) }))
      .filter((x): x is { cityId: CityId; q: GridBuildHint } => !!x.q && x.q.affordable)
      .sort((a, b) => a.q.total - b.q.total || a.cityId.localeCompare(b.cityId));
    if (!quotes.length) return { type: 'END_BUILD' };
    const pick = quotes[0];
    if (cityCount(state, playerId) >= 3 && p.money - pick.q.total < 10) return { type: 'END_BUILD' };
    return { type: 'BUILD_CITY', cityId: pick.cityId };
  }

  if (state.phase === 'BUREAUCRACY') {
    return { type: 'POWER_PLANTS', plan: maxPowerable(p.plants, p.fuel).plan };
  }

  return { type: 'AUCTION_PASS' };
}

/* ---------------------------------------------------------------------------
 * 中等 / 困难档 AI：按「电厂价值 = 容量 + 环保/混合溢价 − 燃料成本」估值出价与建厂，
 * 只为本回合真正要发电的电厂备燃料，并在低价时囤 1–2 枚；困难档更保守地留现金、
 * 更积极地冲刺终局城市数。easy 档保持原策略不变。
 * ------------------------------------------------------------------------- */

function plantWorthSmart(state: GridState, p: GridPlayerState, num: number, level: number): number {
  const d = PLANT_BY_NUMBER[num];
  if (!d) return 0;
  const cities = cityCount(state, p.id);
  const totalCap = p.plants.reduce((s, n) => s + (PLANT_BY_NUMBER[n]?.capacity ?? 0), 0);
  let worth = d.capacity * 3.2;
  if (d.kind === 'eco') worth += 3.0;
  else if (d.kind === 'hybrid') worth += 1.5;
  else worth -= d.fuelCost * 0.5;
  if (d.capacity > totalCap) worth += 1.6;
  if (cities > 0 && totalCap >= cities + 2) worth -= 1.2;
  if (state.step === 3 && d.kind === 'eco') worth += 1.0;
  if (level >= 3) {
    const px = d.kind === 'eco' ? 0 : d.kind === 'hybrid' ? 1 : state.fuelMarket[d.kind] > 0 ? unitPrice(d.kind, state.fuelMarket[d.kind]) : 8;
    worth -= px * 0.25 * d.fuelCost;
  }
  return worth;
}

function smartBidCeiling(state: GridState, p: GridPlayerState, num: number, level: number): number {
  const worth = plantWorthSmart(state, p, num, level);
  const reserve = p.plants.length === 0 ? 1 : level >= 3 ? 10 : 8;
  const moneyCap = Math.max(0, p.money - reserve);
  const worthCap = Math.floor(worth * (level >= 3 ? 1.75 : 1.9));
  return Math.min(moneyCap, worthCap);
}

function openNeighborCount(state: GridState, cityId: CityId): number {
  let n = 0;
  for (const l of ALL_LINKS) {
    const other = l.a === cityId ? l.b : l.b === cityId ? l.a : null;
    if (!other) continue;
    const houses = state.cities[other]?.houses ?? [];
    if (!houses.length) n += 1;
  }
  return n;
}

function pickBotAction(state: GridState, playerId: string): GridAction {
  const difficulty: Difficulty = state.config?.difficulty ?? DEFAULT_DIFFICULTY;
  if (difficulty === 'easy') return pickBotActionEasy(state, playerId);
  const level = difficulty === 'hard' ? 3 : 2;
  const p = getPlayer(state, playerId);
  const v = variantOf(state);
  const cities = cityCount(state, playerId);

  if (state.phase === 'AUCTION') {
    const a = state.phase2.auction;
    if (a) {
      const limit = smartBidCeiling(state, p, a.plantNumber, level);
      if (a.highestBidder === p.id) return { type: 'BID_PASS' };
      const next = a.highestBid + 1;
      if (next <= limit && next <= p.money) return { type: 'BID', amount: next };
      return { type: 'BID_PASS' };
    }
    const reserve = p.plants.length === 0 ? 1 : level >= 3 ? 10 : 8;
    const scored = currentMarket(state)
      .filter((num) => num <= p.money - reserve)
      .map((num) => ({ num, score: plantWorthSmart(state, p, num, level) - num * 0.35 }))
      .sort((x, y) => y.score - x.score || x.num - y.num);
    if (state.round === 1) {
      if (!scored.length) {
        const fallback = currentMarket(state)
          .filter((num) => num <= p.money)
          .sort((x, y) => plantWorthSmart(state, p, y, level) - plantWorthSmart(state, p, x, level) || x - y);
        if (!fallback.length) return { type: 'AUCTION_PASS' };
        return { type: 'NOMINATE', plantNumber: fallback[0], bid: fallback[0] };
      }
      return { type: 'NOMINATE', plantNumber: scored[0].num, bid: scored[0].num };
    }
    const best = scored[0];
    if (best && best.score >= 2.2 && (p.plants.length < v.maxPlants || best.score >= 4.5)) {
      return { type: 'NOMINATE', plantNumber: best.num, bid: best.num };
    }
    return { type: 'AUCTION_PASS' };
  }

  if (state.phase === 'AUCTION_DISCARD') {
    const pending = state.pendingDiscardPlant;
    if (!pending) return { type: 'END_BUILD' };
    const existing = p.plants
      .filter((num) => num !== pending.newPlantNumber)
      .sort(
        (x, y) =>
          plantWorthSmart(state, p, x, level) - plantWorthSmart(state, p, y, level) ||
          (PLANT_BY_NUMBER[x]?.capacity ?? 0) - (PLANT_BY_NUMBER[y]?.capacity ?? 0) ||
          x - y,
      );
    return { type: 'DISCARD_PLANT', plantNumber: existing[0] ?? pending.newPlantNumber };
  }

  if (state.phase === 'DISCARD_FUEL') {
    return { type: 'DISCARD_FUEL', fuel: minimalFuelDiscard(p.plants, p.fuel) };
  }

  if (state.phase === 'BUY_FUEL') {
    // 只给本回合打算发电的电厂备燃料：按容量从大到小凑够 cities 座城市所需产能
    const sorted = p.plants
      .slice()
      .sort((x, y) => (PLANT_BY_NUMBER[y]?.capacity ?? 0) - (PLANT_BY_NUMBER[x]?.capacity ?? 0));
    const need = emptyFuel();
    let capSum = 0;
    for (const num of sorted) {
      const d = PLANT_BY_NUMBER[num];
      if (!d) continue;
      if (cities > 0 && capSum >= cities) break;
      capSum += d.capacity;
      if (d.kind === 'eco') continue;
      if (d.kind === 'hybrid') {
        const coalCheaper =
          state.fuelMarket.fuel_1 > 0 &&
          (state.fuelMarket.fuel_2 <= 0 ||
            unitPrice('fuel_1', state.fuelMarket.fuel_1) <= unitPrice('fuel_2', state.fuelMarket.fuel_2));
        need[coalCheaper ? 'fuel_1' : 'fuel_2'] += d.fuelCost;
      } else {
        need[d.kind] += d.fuelCost;
      }
    }
    const reserve = cities >= 1 && cities < v.endCities ? 10 : 0;
    // 按当前单价从便宜到贵买「必需的量」
    const units: Array<{ f: FuelId; price: number }> = [];
    for (const f of FUEL_IDS) {
      const missing = need[f] - p.fuel[f];
      for (let i = 0; i < Math.min(missing, state.fuelMarket[f]); i += 1) {
        units.push({ f, price: unitPrice(f, state.fuelMarket[f] - i) });
      }
    }
    units.sort((a, b) => a.price - b.price);
    const fuelNow: Record<FuelId, number> = { ...p.fuel };
    const bought: Record<FuelId, number> = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    let money = p.money - reserve;
    for (const u of units) {
      if (u.price > money) continue;
      const nf: Record<FuelId, number> = { ...fuelNow, [u.f]: fuelNow[u.f] + 1 };
      if (!isStorageFeasible(p.plants, nf)) continue;
      fuelNow[u.f] += 1;
      money -= u.price;
      bought[u.f] += 1;
    }
    for (const f of FUEL_IDS) {
      if (bought[f] > 0) return { type: 'BUY_FUEL', fuel: f, count: bought[f] };
    }
    // 必需量已备齐：低价时顺手囤 1–2 枚留给下回合
    const extraCap = level >= 3 ? 2 : 1;
    const cheapMax = level >= 3 ? 6 : 5;
    const keepMoney = Math.max(reserve, 15);
    const order = FUEL_IDS.filter((f) => state.fuelMarket[f] > 0).sort(
      (x, y) => unitPrice(x, state.fuelMarket[x]) - unitPrice(y, state.fuelMarket[y]),
    );
    for (const f of order) {
      if (unitPrice(f, state.fuelMarket[f]) > cheapMax) continue;
      let count = 0;
      let nf: Record<FuelId, number> = { ...p.fuel };
      let cost = 0;
      while (count < extraCap && count < state.fuelMarket[f]) {
        const px = unitPrice(f, state.fuelMarket[f] - count);
        const attempt: Record<FuelId, number> = { ...nf, [f]: nf[f] + 1 };
        if (cost + px > p.money - keepMoney) break;
        if (!isStorageFeasible(p.plants, attempt)) break;
        nf = attempt;
        cost += px;
        count += 1;
      }
      if (count > 0) return { type: 'BUY_FUEL', fuel: f, count };
    }
    return { type: 'END_BUY' };
  }

  if (state.phase === 'BUILD') {
    const scoredQuotes = ALL_CITIES.map((c) => ({ cityId: c.id, q: buildQuoteFor(state, playerId, c.id) }))
      .filter((x): x is { cityId: CityId; q: GridBuildHint } => !!x.q && x.q.affordable)
      .map((x) => ({
        ...x,
        sortKey: level >= 3 ? x.q.total - 0.6 * openNeighborCount(state, x.cityId) : x.q.total,
      }))
      .sort((a, b) => a.sortKey - b.sortKey || a.q.total - b.q.total || a.cityId.localeCompare(b.cityId));
    if (!scoredQuotes.length) return { type: 'END_BUILD' };
    const pick = scoredQuotes[0];
    const nextCount = cities + 1;
    const endgamePush = nextCount >= v.endCities || (level >= 3 && nextCount >= v.endCities - 1);
    const keep = level >= 3 ? 8 : 6;
    if (!endgamePush && cities >= 2 && p.money - pick.q.total < keep) return { type: 'END_BUILD' };
    return { type: 'BUILD_CITY', cityId: pick.cityId };
  }

  if (state.phase === 'BUREAUCRACY') {
    return { type: 'POWER_PLANTS', plan: maxPowerable(p.plants, p.fuel).plan };
  }

  return { type: 'AUCTION_PASS' };
}

function checkGameEnd(state: GridState): GameEndResult {
  if (state.phase !== 'GAME_OVER') return { ended: false };
  return { ended: true, rankings: state.rankings ?? computeRankings(state) };
}

const meta: GameMeta & { defaultConfig: GridConfig } = {
  id: GAME_ID,
  minPlayers: 2,
  maxPlayers: 4,
  defaultSkinId: DEFAULT_SKIN_ID,
  defaultConfig: { ...DEFAULT_CONFIG },
  configOptions: {
    turnTimeoutSeconds: VALID_TIMEOUTS,
    difficulty: VALID_DIFFICULTIES,
    regionSelection: {
      optionKey: 'regions',
      modeKey: 'regionsMode',
      items: REGION_IDS,
      adjacency: REGION_ADJACENCY,
      countByPlayers: Object.fromEntries(Object.entries(PLAYER_COUNT_RULES).map(([n, rule]) => [n, rule.regionsInPlay])),
    },
  },
};

export const gridCorePlugin: GamePlugin<GridState, GridAction, GridConfig, GridPlayerView> = {
  meta,
  normalizeConfig,
  setup,
  getTurnInfo,
  getValidActions,
  applyAction,
  getPlayerView,
  checkGameEnd,
  pickBotAction,
};

export const gridCoreInternals = {
  pickRegions,
  unitPrice,
  buyCost,
  storageCaps,
  isStorageFeasible,
  maxPowerable,
  maxStorableFuel,
  minimalFuelDiscard,
  computeRankings,
  currentMarket,
  futureMarket,
  activePlayerId,
  nextEligible,
  regionGraph,
  shortestPath,
  linkCostTo,
  buildQuoteFor,
  hintsFor,
  cityCount,
  playerCities,
  maxCities,
  variantOf,
  sortOrder,
  resolveCursorDefense,
  ALL_PLANTS,
  ALL_LINKS,
  ALL_CITIES,
  PLANT_BY_NUMBER,
};
