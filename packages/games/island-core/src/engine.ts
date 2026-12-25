import {
  createRng,
  type ApplyActionResult,
  type GameEndResult,
  type GameEventBase,
  type GamePlugin,
  type SetupContext,
  type TurnInfo,
  type ValidActionDescriptor,
} from '@boardgame/engine-core';
import {
  BUILDINGS, BUILDING_IDS, BUILDING_INDEX, CAPTAIN_FIRST_LOAD_VP, CITY_HALL_PER_VIOLET, CITY_SPACES,
  COLUMN_QUARRY_LIMIT, CUSTOMS_HOUSE_DIVISOR, DEFAULT_CONFIG, DEFAULT_SKIN_ID, DEFAULT_TURN_TIMEOUT,
  FACTORY_INCOME, FORTRESS_DIVISOR, GAME_ID, GOOD_OF_PLANT, GOOD_PRICE, GOOD_IDS, GUILD_HALL_WEIGHTS,
  HARBOR_VP, ISLAND_SPACES, LARGE_BUILDING_IDS, LARGE_MARKET_BONUS, LARGE_PRODUCTION_IDS, MAX_PLAYERS,
  MAX_PER_BUILDING, MIN_PLAYERS, PLANTATION_IDS, PLANT_OF_GOOD, PLAYER_COUNT_RULES, PRODUCTION_BUILDING,
  PRODUCTION_BUILDINGS_BY_GOOD, RESIDENCE_BONUS, ROLE_IDS, ROLES_IN_PLAY_NO_PROSPECTOR,
  ROLES_IN_PLAY_WITH_PROSPECTOR, SMALL_MARKET_BONUS, SMALL_PRODUCTION_IDS, TRADING_HOUSE_CAPACITY,
  TURN_TIMEOUT_OPTIONS, UNSELECTED_ROLE_BONUS, WAREHOUSE_SLOTS, WHARF_CAPACITY, WHARF_USES_PER_PHASE,
  buildingCapacity, buildingSpaces, buildingSupplyCount, roleQuotaFor,
} from './data';
import type {
  BuildableItem, BuilderState, CaptainState, CargoShipState, CraftsmanState, Difficulty, GoodId, IslandAction,
  IslandConfig, IslandHints, IslandPlayerState, IslandPlayerView, IslandPlayerViewEntry, IslandRoleState,
  IslandState, IslandTileId, LoadOption, MayorState, PlantationId, RoleId, SellableItem, SettlerState,
  TraderState,
} from './types';

const VALID_TIMEOUTS: readonly number[] = TURN_TIMEOUT_OPTIONS;
export const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

export function normalizeConfig(raw: unknown): IslandConfig {
  const src = (raw ?? {}) as Partial<IslandConfig>;
  const t = Number(src.turnTimeoutSeconds);
  const df = String((src as Record<string, unknown>).difficulty ?? '');
  return {
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(t) ? t : DEFAULT_TURN_TIMEOUT,
    difficulty: (VALID_DIFFICULTIES as string[]).includes(df) ? (df as Difficulty) : DEFAULT_CONFIG.difficulty,
  };
}

/* ------------------------------------------------------------ pure helpers */

interface IllegalMarker {
  readonly illegal: true;
  readonly code: string;
}

function illegal(code: string): IllegalMarker {
  return { illegal: true, code };
}

function isIllegal(e: unknown): e is IllegalMarker {
  return !!e && typeof e === 'object' && (e as IllegalMarker).illegal === true;
}

function validate(cond: unknown, code: string): asserts cond {
  if (!cond) throw illegal(code);
}

function cloneState(s: IslandState): IslandState {
  return JSON.parse(JSON.stringify(s)) as IslandState;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function zeroGoods(): Record<GoodId, number> {
  const o = {} as Record<GoodId, number>;
  for (const g of GOOD_IDS) o[g] = 0;
  return o;
}

function zeroPlant(): Record<PlantationId, number> {
  const o = {} as Record<PlantationId, number>;
  for (const t of PLANTATION_IDS) o[t] = 0;
  return o;
}

export function islandFilled(p: IslandPlayerState): number {
  return p.island.quarries + PLANTATION_IDS.reduce((a, t) => a + p.island.plantations[t], 0);
}

export function totalColonists(p: IslandPlayerState): number {
  return (
    PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) +
    p.staffed.quarries +
    p.buildings.reduce((a, b) => a + b.colonists, 0) +
    p.sanJuan
  );
}

function ownedBuilding(p: IslandPlayerState, id: string): { id: string; colonists: number } | null {
  return p.buildings.find((b) => b.id === id) || null;
}

export function hasStaffed(p: IslandPlayerState, id: string): boolean {
  const b = ownedBuilding(p, id);
  return !!(b && b.colonists >= 1);
}

export function totalCircles(p: IslandPlayerState): number {
  return islandFilled(p) + p.buildings.reduce((a, b) => a + buildingCapacity(b.id), 0);
}

export function goodsCount(p: IslandPlayerState): number {
  return GOOD_IDS.reduce((a, g) => a + p.goods[g], 0);
}

export function warehouseSlots(p: IslandPlayerState): number {
  return (
    (hasStaffed(p, 'bld_small_warehouse') ? WAREHOUSE_SLOTS.small : 0) +
    (hasStaffed(p, 'bld_large_warehouse') ? WAREHOUSE_SLOTS.large : 0)
  );
}

function chooserIdOf(state: IslandState): string | null {
  return state.roleState && state.roleState.chooserId ? state.roleState.chooserId : null;
}

function copyGoods(o: Partial<Record<GoodId, number>>): Partial<Record<GoodId, number>> {
  const out: Partial<Record<GoodId, number>> = {};
  for (const g of GOOD_IDS) if (o[g]) out[g] = o[g];
  return out;
}

/* ==========================================================================
 * setup
 * ========================================================================== */

export function setup(ctx: SetupContext<IslandConfig>): IslandState {
  const roster = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = roster.length;
  const rules = PLAYER_COUNT_RULES[n];
  if (!rules) throw new Error('unsupported player count: ' + n);
  const seed = String(ctx.rngSeed == null ? 'island-seed' : ctx.rngSeed);
  const s: IslandState = {
    seed,
    config: normalizeConfig(ctx.config),
    phase: 'ROLE_SELECT',
    round: 1,
    governorSeat: 0,
    selectorCursorSeat: 0,
    picksThisRound: {},
    activeSeat: 0,
    currentRole: null,
    roleState: null,
    actionSeq: 0,
    players: [],
    roles: {} as IslandState['roles'],
    faceup: [],
    plantationDeck: [],
    plantationDiscard: [],
    reshuffleCount: 0,
    quarrySupply: rules.quarryCount,
    goodsSupply: { ...rules.goodsSupply },
    buildingSupply: {} as IslandState['buildingSupply'],
    tradingHouse: [],
    ships: [],
    colonistSupply: rules.colonistSupply,
    colonistShip: n,
    vpPool: rules.vpPool,
    endTriggered: false,
    endReasons: [],
  };
  for (let i = 0; i < n; i += 1) {
    s.players.push({
      id: roster[i].id,
      nickname: roster[i].nickname,
      seat: i,
      doubloons: rules.startDoubloons,
      vp: 0,
      island: { plantations: zeroPlant(), quarries: 0 },
      staffed: { plantations: zeroPlant(), quarries: 0 },
      buildings: [],
      citySpacesUsed: 0,
      sanJuan: 0,
      goods: zeroGoods(),
    });
  }
  rules.startingPlantations.forEach((tile, i) => {
    s.players[i].island.plantations[tile] += 1;
  });

  const pool: PlantationId[] = [];
  for (const t of PLANTATION_IDS) {
    const used = rules.startingPlantations.filter((x) => x === t).length;
    const left = rules.plantationCounts[t] - used;
    for (let i = 0; i < left; i += 1) pool.push(t);
  }
  s.plantationDeck = createRng(s.seed).shuffle(pool);
  for (let i = 0; i < rules.faceupCount; i += 1) s.faceup.push(s.plantationDeck.shift() as PlantationId);

  for (const id of BUILDING_IDS) s.buildingSupply[id] = buildingSupplyCount(id, n);
  for (const r of ROLE_IDS) s.roles[r] = { doubloons: 0, selectedBy: null };
  for (const p of s.players) s.picksThisRound[p.id] = 0;
  s.ships = rules.shipCapacities.map((cap) => ({ capacity: cap, kind: null, count: 0 }));
  return s;
}

/* ==========================================================================
 * shared flow helpers
 * ========================================================================== */

function addEndReason(state: IslandState, reason: IslandState['endReasons'][number]): void {
  if (!state.endReasons.includes(reason)) state.endReasons.push(reason);
  state.endTriggered = true;
}

function drawPlantTiles(state: IslandState, count: number): PlantationId[] {
  const drawn: PlantationId[] = [];
  for (let i = 0; i < count; i += 1) {
    if (state.plantationDeck.length === 0 && state.plantationDiscard.length > 0) {
      state.reshuffleCount += 1;
      const rng = createRng(state.seed + ':reshuffle:' + state.reshuffleCount);
      state.plantationDeck = rng.shuffle(state.plantationDiscard);
      state.plantationDiscard = [];
    }
    if (state.plantationDeck.length === 0) break;
    const t = state.plantationDeck.shift() as PlantationId;
    state.faceup.push(t);
    drawn.push(t);
  }
  return drawn;
}

function takeColonistFromSupplyOrShip(state: IslandState): 'supply' | 'ship' | null {
  if (state.colonistSupply > 0) {
    state.colonistSupply -= 1;
    return 'supply';
  }
  if (state.colonistShip > 0) {
    state.colonistShip -= 1;
    return 'ship';
  }
  return null;
}

/* ==========================================================================
 * role: settler
 * ========================================================================== */

export function settlerPickOptions(state: IslandState, p: IslandPlayerState): IslandTileId[] {
  const opts: IslandTileId[] = [];
  for (const t of PLANTATION_IDS) if (state.faceup.includes(t)) opts.push(t);
  const chooserId = state.roleState ? state.roleState.chooserId : null;
  const canQuarry = p.id === chooserId || hasStaffed(p, 'bld_construction_hut');
  if (canQuarry && state.quarrySupply > 0) opts.push('quarry');
  return opts;
}

function finishSettler(state: IslandState, events: GameEventBase[]): void {
  const discarded = state.faceup.slice();
  state.plantationDiscard.push(...discarded);
  state.faceup = [];
  const drawn = drawPlantTiles(state, state.players.length + 1);
  events.push({ type: 'TILES_REPLENISHED', discarded, drawn });
  afterRolePhase(state, events);
}

function advanceSettler(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as SettlerState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (islandFilled(p) >= ISLAND_SPACES) {
      rs.actorIndex += 1;
      rs.step = 'hacienda';
      continue;
    }
    if (rs.step === 'hacienda') {
      if (hasStaffed(p, 'bld_hacienda') && state.plantationDeck.length > 0) {
        state.phase = 'SETTLER_HACIENDA';
        state.activeSeat = seat;
        return;
      }
      rs.step = 'pick';
    }
    if (settlerPickOptions(state, p).length > 0) {
      state.phase = 'SETTLER_PICK';
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
    rs.step = 'hacienda';
  }
  finishSettler(state, events);
}

function applySettlerHacienda(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'SETTLER_HACIENDA' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as SettlerState;
  validate(hasStaffed(p, 'bld_hacienda') && state.plantationDeck.length > 0, 'NO_HACIENDA');
  validate(islandFilled(p) < ISLAND_SPACES, 'NO_SPACE');
  validate(typeof action.draw === 'boolean', 'INVALID_ACTION');
  if (action.draw) {
    const tile = state.plantationDeck.shift() as PlantationId;
    p.island.plantations[tile] += 1;
    events.push({ type: 'HACIENDA_TILE', actorId: p.id, tile });
  }
  rs.step = 'pick';
  advanceSettler(state, events);
}

function applySettlerPick(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'SETTLER_PICK' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as SettlerState;
  validate(islandFilled(p) < ISLAND_SPACES, 'NO_SPACE');
  const tile = action.tile;
  if (tile === null) {
    rs.actorIndex += 1;
    rs.step = 'hacienda';
    advanceSettler(state, events);
    return;
  }
  validate(tile === 'quarry' || PLANTATION_IDS.includes(tile as PlantationId), 'TILE_NOT_AVAILABLE');
  const chooserId = rs.chooserId;
  let where: 'plantation' | 'quarry';
  let id: string;
  let placedTile: PlantationId | null = null;
  if (tile === 'quarry') {
    const allowed = p.id === chooserId || hasStaffed(p, 'bld_construction_hut');
    validate(allowed && state.quarrySupply > 0, 'QUARRY_UNAVAILABLE');
    state.quarrySupply -= 1;
    p.island.quarries += 1;
    where = 'quarry';
    id = 'quarry';
    events.push({ type: 'TILE_TAKEN', actorId: p.id, tile: 'quarry', source: 'quarry' });
  } else {
    const pt = tile as PlantationId;
    const idx = state.faceup.indexOf(pt);
    validate(idx >= 0, 'TILE_NOT_AVAILABLE');
    state.faceup.splice(idx, 1);
    p.island.plantations[pt] += 1;
    where = 'plantation';
    id = pt;
    placedTile = pt;
    events.push({ type: 'TILE_TAKEN', actorId: p.id, tile: pt, source: 'faceup' });
  }
  // hospice: a colonist joins the tile acquired through the normal pick (supply first, then ship)
  if (hasStaffed(p, 'bld_hospice')) {
    const from = takeColonistFromSupplyOrShip(state);
    if (from) {
      if (where === 'quarry') p.staffed.quarries += 1;
      else if (placedTile) p.staffed.plantations[placedTile] += 1;
      events.push({ type: 'COLONIST_PLACED', actorId: p.id, where, id, from, reason: 'hospice' });
    }
  }
  rs.actorIndex += 1;
  rs.step = 'hacienda';
  advanceSettler(state, events);
}

/* ==========================================================================
 * role: mayor
 * ========================================================================== */

function zeroStaffedAndFill(p: IslandPlayerState): void {
  for (const t of PLANTATION_IDS) p.staffed.plantations[t] = 0;
  p.staffed.quarries = 0;
  for (const b of p.buildings) b.colonists = 0;
}

function fillAllCircles(p: IslandPlayerState): void {
  for (const t of PLANTATION_IDS) p.staffed.plantations[t] = p.island.plantations[t];
  p.staffed.quarries = p.island.quarries;
  for (const b of p.buildings) b.colonists = buildingCapacity(b.id);
}

function advanceMayorTake(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as MayorState;
  const n = state.players.length;
  if (state.colonistShip <= 0) {
    advanceMayorPlace(state, events);
    return;
  }
  for (let k = 0; k < n; k += 1) {
    const seat = (rs.takeCursorSeat + k) % n;
    const pid = state.players[seat].id;
    if (!rs.passed.includes(pid)) {
      rs.takeCursorSeat = seat;
      rs.stage = 'take';
      state.phase = 'MAYOR_TAKE';
      state.activeSeat = seat;
      return;
    }
  }
  advanceMayorPlace(state, events);
}

function advanceMayorPlace(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as MayorState;
  const n = state.players.length;
  rs.stage = 'place';
  while (rs.placeIndex < n) {
    const seat = (rs.chooserSeat + rs.placeIndex) % n;
    const p = state.players[seat];
    const T = totalColonists(p);
    const C = totalCircles(p);
    if (T === 0 || C === 0 || T >= C) {
      if (T === 0) {
        zeroStaffedAndFill(p);
        p.sanJuan = 0;
      } else if (C === 0) {
        zeroStaffedAndFill(p);
        p.sanJuan = T;
      } else {
        fillAllCircles(p);
        p.sanJuan = T - C;
      }
      events.push({ type: 'COLONISTS_PLACED', actorId: p.id, placed: Math.min(T, C), sanJuan: p.sanJuan });
      rs.placeIndex += 1;
      continue;
    }
    state.phase = 'MAYOR_PLACE';
    state.activeSeat = seat;
    return;
  }
  finishMayor(state, events);
}

function finishMayor(state: IslandState, events: GameEventBase[]): void {
  const n = state.players.length;
  let emptyBuildingCircles = 0;
  for (const p of state.players) {
    for (const b of p.buildings) emptyBuildingCircles += buildingCapacity(b.id) - b.colonists;
  }
  const need = Math.max(n, emptyBuildingCircles);
  if (state.colonistSupply < need) {
    addEndReason(state, 'colonists');
    const added = state.colonistSupply;
    state.colonistShip += added;
    state.colonistSupply = 0;
    events.push({ type: 'COLONIST_SHIP_REFILLED', need, added, shortfall: true });
  } else {
    state.colonistShip += need;
    state.colonistSupply -= need;
    events.push({ type: 'COLONIST_SHIP_REFILLED', need, added: need, shortfall: false });
  }
  afterRolePhase(state, events);
}

export function suggestMayorPlacement(state: IslandState, p: IslandPlayerState): IslandAction & { type: 'MAYOR_PLACE' } {
  const T = totalColonists(p);
  const C = totalCircles(p);
  const P = Math.min(T, C);
  const plants = zeroPlant();
  const blds: Partial<Record<string, number>> = {};
  for (const t of PLANTATION_IDS) plants[t] = Math.min(p.staffed.plantations[t] || 0, p.island.plantations[t]);
  let quarries = Math.min(p.staffed.quarries || 0, p.island.quarries);
  for (const b of p.buildings) blds[b.id] = Math.min(b.colonists || 0, buildingCapacity(b.id));
  const sumNow = () =>
    PLANTATION_IDS.reduce((a, t) => a + plants[t], 0) +
    quarries +
    Object.keys(blds).reduce((a, id) => a + (blds[id] || 0), 0);
  if (P === 0) return { type: 'MAYOR_PLACE', plantations: plants, quarries: 0, buildings: blds };
  if (T >= C) {
    for (const t of PLANTATION_IDS) plants[t] = p.island.plantations[t];
    quarries = p.island.quarries;
    for (const b of p.buildings) blds[b.id] = buildingCapacity(b.id);
    return { type: 'MAYOR_PLACE', plantations: plants, quarries, buildings: blds };
  }
  let extra = P - sumNow();
  let guard = 0;
  while (extra > 0 && guard < 60) {
    guard += 1;
    let best: { score: number; kind: 'building' | 'plantation' | 'quarry'; id: string } | null = null;
    for (const b of p.buildings) {
      const def = BUILDINGS[b.id];
      const cur = blds[b.id] || 0;
      if (cur >= def.cap) continue;
      let score = 1;
      if (def.cat === 'production') {
        const g: GoodId =
          b.id === 'bld_small_indigo' || b.id === 'bld_indigo'
            ? 'good_indigo'
            : b.id === 'bld_small_sugar' || b.id === 'bld_sugar'
              ? 'good_sugar'
              : b.id === 'bld_tobacco'
                ? 'good_tobacco'
                : 'good_coffee';
        const pt = PLANT_OF_GOOD[g];
        const staffedT = plants[pt] || 0;
        if (staffedT > cur) score = 6;
        else if ((p.island.plantations[pt] || 0) > staffedT) score = 4;
        else score = 1;
      } else {
        score = 3;
      }
      if (!best || score > best.score + 1e-9) best = { score, kind: 'building', id: b.id };
    }
    for (const g of GOOD_IDS) {
      const t = PLANT_OF_GOOD[g];
      if (plants[t] >= p.island.plantations[t]) continue;
      let score = 1;
      if (t === 'plant_corn') score = 3.5;
      else {
        const pb = PRODUCTION_BUILDING[g];
        const owned = pb ? !!ownedBuilding(p, pb) : false;
        if (owned && pb) {
          const cols = blds[pb] || 0;
          if (cols > 0 && cols < buildingCapacity(pb)) score = 5;
          else score = 1.5;
        } else score = 1;
      }
      if (!best || score > best.score + 1e-9) best = { score, kind: 'plantation', id: t };
    }
    if (quarries < p.island.quarries) {
      if (!best || 1 > best.score + 1e-9) best = { score: 1, kind: 'quarry', id: 'quarry' };
    }
    if (!best) break;
    if (best.kind === 'building') blds[best.id] = (blds[best.id] || 0) + 1;
    else if (best.kind === 'plantation') plants[best.id as PlantationId] += 1;
    else quarries += 1;
    extra -= 1;
  }
  return { type: 'MAYOR_PLACE', plantations: plants, quarries, buildings: blds };
}

function applyMayorPlace(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'MAYOR_PLACE' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as MayorState;
  const T = totalColonists(p);
  const C = totalCircles(p);
  const P = Math.min(T, C);
  const plIn: Record<string, unknown> =
    action.plantations === undefined ? {} : (action.plantations as Record<string, unknown>);
  validate(isPlainObject(plIn), 'INVALID_PLACEMENT');
  const newPl = zeroPlant();
  let total = 0;
  for (const key of Object.keys(plIn)) {
    validate(PLANTATION_IDS.includes(key as PlantationId), 'INVALID_PLACEMENT');
    const v = plIn[key];
    validate(typeof v === 'number' && Number.isInteger(v) && v >= 0, 'INVALID_PLACEMENT');
    validate((v as number) <= p.island.plantations[key as PlantationId], 'INVALID_PLACEMENT');
    newPl[key as PlantationId] = v as number;
    total += v as number;
  }
  const q = action.quarries === undefined ? 0 : action.quarries;
  validate(typeof q === 'number' && Number.isInteger(q) && q >= 0 && q <= p.island.quarries, 'INVALID_PLACEMENT');
  total += q;
  const bIn: Record<string, unknown> = action.buildings === undefined ? {} : (action.buildings as Record<string, unknown>);
  validate(isPlainObject(bIn), 'INVALID_PLACEMENT');
  const ownedIds: string[] = p.buildings.map((b) => b.id);
  const bCounts: Record<string, number> = {};
  for (const b of p.buildings) bCounts[b.id] = 0;
  for (const key of Object.keys(bIn)) {
    validate(!!BUILDINGS[key as keyof typeof BUILDINGS], 'INVALID_PLACEMENT');
    const v = bIn[key];
    validate(typeof v === 'number' && Number.isInteger(v) && v >= 0, 'INVALID_PLACEMENT');
    if (!ownedIds.includes(key)) {
      validate(v === 0, 'INVALID_PLACEMENT');
      continue;
    }
    validate((v as number) <= buildingCapacity(key as keyof typeof BUILDINGS), 'INVALID_PLACEMENT');
    bCounts[key] = v as number;
    total += v as number;
  }
  validate(total === P, 'INVALID_PLACEMENT');
  p.staffed.plantations = newPl;
  p.staffed.quarries = q;
  for (const b of p.buildings) b.colonists = bCounts[b.id] || 0;
  p.sanJuan = T - total;
  events.push({ type: 'COLONISTS_PLACED', actorId: p.id, placed: total, sanJuan: p.sanJuan });
  rs.placeIndex += 1;
  advanceMayorPlace(state, events);
}

/* ==========================================================================
 * role: builder
 * ========================================================================== */

export function buildCostFields(
  p: IslandPlayerState,
  id: keyof typeof BUILDINGS,
  isChooser: boolean,
): { baseCost: number; quarryDiscount: number; privilegeDiscount: number; cost: number; spaces: 1 | 2 } {
  const def = BUILDINGS[id];
  const baseCost = def.cost;
  const quarryDiscount = Math.min(p.staffed.quarries, COLUMN_QUARRY_LIMIT[def.col - 1]);
  const privilegeDiscount = isChooser ? 1 : 0;
  const cost = Math.max(0, baseCost - quarryDiscount - privilegeDiscount);
  return { baseCost, quarryDiscount, privilegeDiscount, cost, spaces: def.spaces };
}

export function buildableList(state: IslandState, p: IslandPlayerState): BuildableItem[] {
  const chooserId = state.roleState ? state.roleState.chooserId : null;
  const isChooser = p.id === chooserId;
  const free = CITY_SPACES - p.citySpacesUsed;
  const out: BuildableItem[] = [];
  for (const id of BUILDING_IDS) {
    if (state.buildingSupply[id] <= 0) continue;
    if (ownedBuilding(p, id)) continue;
    if (buildingSpaces(id) > free) continue;
    const c = buildCostFields(p, id, isChooser);
    if (c.cost > p.doubloons) continue;
    out.push({
      buildingId: id,
      cost: c.cost,
      baseCost: c.baseCost,
      quarryDiscount: c.quarryDiscount,
      privilegeDiscount: c.privilegeDiscount,
      spaces: c.spaces,
    });
  }
  out.sort((a, b) => a.cost - b.cost || BUILDING_INDEX[a.buildingId] - BUILDING_INDEX[b.buildingId]);
  return out;
}

function advanceBuilder(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as BuilderState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (buildableList(state, p).length > 0) {
      state.phase = 'BUILDER';
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
  }
  afterRolePhase(state, events);
}

function applyBuilderBuild(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'BUILDER_BUILD' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as BuilderState;
  const id = action.buildingId;
  validate(typeof id === 'string' && !!BUILDINGS[id], 'BUILDING_UNAVAILABLE');
  const def = BUILDINGS[id];
  validate(state.buildingSupply[id] > 0, 'BUILDING_UNAVAILABLE');
  validate(!ownedBuilding(p, id), 'ALREADY_OWNED');
  validate(CITY_SPACES - p.citySpacesUsed >= def.spaces, 'NOT_ENOUGH_SPACES');
  const c = buildCostFields(p, id, p.id === rs.chooserId);
  validate(c.cost <= p.doubloons, 'NOT_ENOUGH_MONEY');
  const hadUniversity = hasStaffed(p, 'bld_university');
  p.doubloons -= c.cost;
  state.buildingSupply[id] -= 1;
  const built = { id, colonists: 0 };
  p.buildings.push(built);
  p.citySpacesUsed += def.spaces;
  events.push({
    type: 'BUILDING_BUILT',
    actorId: p.id,
    buildingId: id,
    paid: c.cost,
    quarryDiscount: c.quarryDiscount,
    privilegeDiscount: c.privilegeDiscount,
  });
  if (hadUniversity) {
    const from = takeColonistFromSupplyOrShip(state);
    if (from) {
      built.colonists = 1;
      events.push({ type: 'COLONIST_PLACED', actorId: p.id, where: 'building', id, from, reason: 'university' });
    }
  }
  if (p.citySpacesUsed === CITY_SPACES) addEndReason(state, 'city12');
  rs.actorIndex += 1;
  advanceBuilder(state, events);
}

/* ==========================================================================
 * role: craftsman
 * ========================================================================== */

export function rawProductionFor(p: IslandPlayerState): Record<GoodId, number> {
  const raw = zeroGoods();
  raw.good_corn = p.staffed.plantations.plant_corn;
  for (const g of ['good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee'] as const) {
    const pt = PLANT_OF_GOOD[g];
    let circles = 0;
    for (const bid of PRODUCTION_BUILDINGS_BY_GOOD[g]) {
      circles += p.buildings.filter((b) => b.id === bid).reduce((a, b) => a + b.colonists, 0);
    }
    raw[g] = Math.min(p.staffed.plantations[pt], circles);
  }
  return raw;
}

function craftsmanOptions(state: IslandState, rs: CraftsmanState, chooser: IslandPlayerState): GoodId[] {
  return GOOD_IDS.filter((g) => {
    const raw = rs.raws[chooser.id];
    return !!raw && (raw[g] || 0) >= 1 && state.goodsSupply[g] > 0;
  });
}

function enterCraftsman(state: IslandState, events: GameEventBase[]): void {
  const n = state.players.length;
  const chooserSeat = state.selectorCursorSeat;
  const chooserId = state.players[chooserSeat].id;
  const rs: CraftsmanState = { chooserId, chooserSeat, produced: {}, totals: {}, raws: {} };
  state.roleState = rs;
  const blockedBy: Record<string, Partial<Record<GoodId, number>>> = {};
  for (let k = 0; k < n; k += 1) {
    const seat = (chooserSeat + k) % n;
    const p = state.players[seat];
    const raw = rawProductionFor(p);
    const got = zeroGoods();
    for (const g of GOOD_IDS) {
      got[g] = Math.min(raw[g], state.goodsSupply[g]);
      state.goodsSupply[g] -= got[g];
      p.goods[g] += got[g];
    }
    rs.raws[p.id] = copyGoods(raw);
    rs.produced[p.id] = copyGoods(got);
    rs.totals[p.id] = GOOD_IDS.reduce((a, g) => a + got[g], 0);
    const blockedOut: Partial<Record<GoodId, number>> = {};
    for (const g of GOOD_IDS) if (raw[g] > got[g]) blockedOut[g] = raw[g] - got[g];
    blockedBy[p.id] = blockedOut;
  }
  for (let k = 0; k < n; k += 1) {
    const seat = (chooserSeat + k) % n;
    const p = state.players[seat];
    const produced = rs.produced[p.id] || {};
    const kinds = GOOD_IDS.filter((g) => (produced[g] || 0) > 0).length;
    const factoryIncome = hasStaffed(p, 'bld_factory') ? FACTORY_INCOME[kinds] : 0;
    if (factoryIncome > 0) p.doubloons += factoryIncome;
    const producedOut: Partial<Record<GoodId, number>> = {};
    for (const g of GOOD_IDS) if ((produced[g] || 0) > 0) producedOut[g] = produced[g];
    const blockedOut = blockedBy[p.id];
    const blocked = blockedOut && Object.keys(blockedOut).length > 0 ? { blocked: blockedOut } : {};
    events.push({ type: 'GOODS_PRODUCED', actorId: p.id, produced: producedOut, ...blocked, factoryIncome });
  }
  const chooser = state.players[chooserSeat];
  const opts = craftsmanOptions(state, rs, chooser);
  if ((rs.totals[chooser.id] || 0) >= 1 && opts.length > 0) {
    state.phase = 'CRAFTSMAN';
    state.activeSeat = chooserSeat;
    return;
  }
  afterRolePhase(state, events);
}

function applyCraftsmanExtra(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'CRAFTSMAN_EXTRA' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as CraftsmanState;
  const good = action.good;
  if (good !== null) {
    validate(typeof good === 'string' && GOOD_IDS.includes(good), 'GOOD_NOT_PRODUCIBLE');
    const raw = rs.raws[p.id];
    validate(!!raw && (raw[good] || 0) >= 1, 'GOOD_NOT_PRODUCIBLE');
    validate(state.goodsSupply[good] > 0, 'SUPPLY_EMPTY');
    state.goodsSupply[good] -= 1;
    p.goods[good] += 1;
    events.push({ type: 'EXTRA_GOOD_TAKEN', actorId: p.id, good });
  }
  afterRolePhase(state, events);
}

/* ==========================================================================
 * role: trader
 * ========================================================================== */

export function traderPrice(state: IslandState, p: IslandPlayerState, g: GoodId): SellableItem {
  const chooserId = chooserIdOf(state);
  const privileged = p.id === chooserId ? 1 : 0;
  const marketBonus =
    (hasStaffed(p, 'bld_small_market') ? SMALL_MARKET_BONUS : 0) +
    (hasStaffed(p, 'bld_large_market') ? LARGE_MARKET_BONUS : 0);
  return {
    good: g,
    price: GOOD_PRICE[g] + privileged + marketBonus,
    basePrice: GOOD_PRICE[g],
    privileged: privileged === 1,
    marketBonus,
  };
}

export function sellableList(state: IslandState, p: IslandPlayerState): SellableItem[] {
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) return [];
  const out: SellableItem[] = [];
  for (const g of GOOD_IDS) {
    if (p.goods[g] <= 0) continue;
    if (state.tradingHouse.includes(g) && !hasStaffed(p, 'bld_office')) continue;
    out.push(traderPrice(state, p, g));
  }
  return out;
}

function advanceTrader(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as TraderState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
      finishTrader(state, events);
      return;
    }
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (sellableList(state, p).length > 0) {
      state.phase = 'TRADER';
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
  }
  finishTrader(state, events);
}

function finishTrader(state: IslandState, events: GameEventBase[]): void {
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
    const goods = state.tradingHouse.slice();
    for (const g of goods) state.goodsSupply[g] += 1;
    state.tradingHouse = [];
    events.push({ type: 'TRADING_HOUSE_EMPTIED', goods });
  }
  afterRolePhase(state, events);
}

function applyTraderSell(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'TRADER_SELL' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as TraderState;
  const good = action.good;
  if (good === null) {
    rs.actorIndex += 1;
    advanceTrader(state, events);
    return;
  }
  validate(typeof good === 'string' && GOOD_IDS.includes(good), 'GOOD_NOT_AVAILABLE');
  validate(p.goods[good] > 0, 'GOOD_NOT_AVAILABLE');
  validate(state.tradingHouse.length < TRADING_HOUSE_CAPACITY, 'TRADE_HOUSE_FULL');
  validate(!state.tradingHouse.includes(good) || hasStaffed(p, 'bld_office'), 'DUPLICATE_GOOD');
  const pr = traderPrice(state, p, good);
  p.goods[good] -= 1;
  state.tradingHouse.push(good);
  p.doubloons += pr.price;
  events.push({ type: 'GOOD_SOLD', actorId: p.id, good, price: pr.price, privileged: pr.privileged, marketBonus: pr.marketBonus });
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
    finishTrader(state, events);
  } else {
    rs.actorIndex += 1;
    advanceTrader(state, events);
  }
}

/* ==========================================================================
 * role: captain
 * ========================================================================== */

export function legalLoadOptions(state: IslandState, p: IslandPlayerState): LoadOption[] {
  const rs = state.roleState;
  /* advanceCaptainLoading also scans while phase is not CAPTAIN yet, so check currentRole */
  if (!rs || state.currentRole !== 'role_captain') return [];
  const cap = rs as CaptainState;
  const opts: LoadOption[] = [];
  const harbor = hasStaffed(p, 'bld_harbor');
  const captainBonus = p.id === cap.chooserId && !cap.firstLoadDone;
  const vpOf = (count: number) => count + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  for (const g of GOOD_IDS) {
    const held = p.goods[g];
    if (held <= 0) continue;
    const sameIdx = state.ships.findIndex((s) => s.kind === g);
    if (sameIdx >= 0) {
      const s = state.ships[sameIdx];
      if (s.count < s.capacity) {
        const k = Math.min(held, s.capacity - s.count);
        opts.push({ kind: 'ship', good: g, shipIndex: sameIdx, count: k, vp: vpOf(k) });
      }
    } else {
      const empties: number[] = [];
      state.ships.forEach((s, i) => {
        if (s.kind === null) empties.push(i);
      });
      if (empties.length > 0) {
        const ks = empties.map((i) => Math.min(held, state.ships[i].capacity));
        const kmax = Math.max(...ks);
        if (kmax >= 1) {
          empties.forEach((idx, j) => {
            if (ks[j] === kmax) opts.push({ kind: 'ship', good: g, shipIndex: idx, count: kmax, vp: vpOf(kmax) });
          });
        }
      }
    }
    if (hasStaffed(p, 'bld_wharf') && !(cap.wharfUsed && cap.wharfUsed[p.id])) {
      opts.push({ kind: 'wharf', good: g, count: held, vp: vpOf(held) });
    }
  }
  return opts;
}

function awardVp(state: IslandState, p: IslandPlayerState, amount: number): void {
  if (amount <= 0) return;
  const fromPool = Math.min(amount, state.vpPool);
  state.vpPool -= fromPool;
  p.vp += amount;
  if (state.vpPool === 0 && !state.endReasons.includes('vp_pool')) addEndReason(state, 'vp_pool');
}

function advanceCaptainLoading(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as CaptainState;
  const n = state.players.length;
  for (let k = 0; k < n; k += 1) {
    const seat = (rs.cursorSeat + k) % n;
    const p = state.players[seat];
    if (legalLoadOptions(state, p).length > 0) {
      rs.cursorSeat = seat;
      state.phase = 'CAPTAIN';
      state.activeSeat = seat;
      return;
    }
  }
  advanceCaptainStore(state, events);
}

export function keepAllPossible(p: IslandPlayerState): boolean {
  const held = GOOD_IDS.filter((g) => p.goods[g] > 0);
  const h = held.length;
  if (h === 0) return true;
  const W = warehouseSlots(p);
  if (h <= W) return true;
  if (h === W + 1 && held.some((g) => p.goods[g] === 1)) return true;
  return false;
}

function advanceCaptainStore(state: IslandState, events: GameEventBase[]): void {
  const rs = state.roleState as CaptainState;
  const n = state.players.length;
  while (rs.storeIndex < n) {
    const seat = (rs.chooserSeat + rs.storeIndex) % n;
    const p = state.players[seat];
    if (!keepAllPossible(p)) {
      state.phase = 'CAPTAIN_STORE';
      state.activeSeat = seat;
      return;
    }
    rs.storeIndex += 1;
  }
  finishCaptain(state, events);
}

function lexLess(a: readonly GoodId[], b: readonly GoodId[]): boolean {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const ia = GOOD_IDS.indexOf(a[i]);
    const ib = GOOD_IDS.indexOf(b[i]);
    if (ia !== ib) return ia < ib;
  }
  return a.length < b.length;
}

export function suggestCaptainStore(state: IslandState, p: IslandPlayerState): IslandAction & { type: 'CAPTAIN_STORE' } {
  const W = warehouseSlots(p);
  const held = GOOD_IDS.filter((g) => p.goods[g] > 0);
  const val = (g: GoodId) => 1 + GOOD_PRICE[g];
  const holder: { best: { score: number; subset: GoodId[]; win: GoodId | null } | null } = { best: null };
  const checkSubset = (subset: GoodId[]) => {
    if (subset.length > W) return;
    const remaining = held.filter((g) => !subset.includes(g));
    // windrose: keep 1 barrel of the most valuable remaining kind (ties by GOOD_IDS order)
    let win: GoodId | null = null;
    for (const g of remaining) {
      if (win === null || val(g) > val(win)) win = g;
    }
    const score = subset.reduce((a, g) => a + p.goods[g] * val(g), 0) + (win ? val(win) : 0);
    const cur = holder.best;
    if (
      !cur ||
      score > cur.score + 1e-9 ||
      (Math.abs(score - cur.score) < 1e-9 &&
        (subset.length < cur.subset.length || (subset.length === cur.subset.length && lexLess(subset, cur.subset))))
    ) {
      holder.best = { score, subset: subset.slice(), win };
    }
  };
  const nHeld = held.length;
  for (let mask = 0; mask < 1 << nHeld; mask += 1) {
    const subset: GoodId[] = [];
    held.forEach((g, i) => {
      if (mask & (1 << i)) subset.push(g);
    });
    if (subset.length <= W) checkSubset(subset);
  }
  const chosen = holder.best;
  const action: IslandAction & { type: 'CAPTAIN_STORE' } = {
    type: 'CAPTAIN_STORE',
    warehouseKinds: chosen ? chosen.subset.slice() : [],
  };
  if (chosen && chosen.win) action.windroseGood = chosen.win;
  return action;
}

function applyCaptainLoad(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'CAPTAIN_LOAD' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as CaptainState;
  const opts = legalLoadOptions(state, p);
  const opt = opts.find((o) => o.kind === 'ship' && o.good === action.good && o.shipIndex === action.shipIndex);
  validate(!!opt, 'ILLEGAL_LOAD');
  const k = opt.count;
  const ship = state.ships[action.shipIndex];
  p.goods[action.good] -= k;
  ship.kind = action.good;
  ship.count += k;
  const harbor = hasStaffed(p, 'bld_harbor');
  const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
  const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  if (captainBonus) rs.firstLoadDone = true;
  awardVp(state, p, vp);
  events.push({
    type: 'GOODS_SHIPPED',
    actorId: p.id,
    good: action.good,
    shipIndex: action.shipIndex,
    count: k,
    vp,
    harbor,
    captainBonus,
  });
  rs.cursorSeat = (p.seat + 1) % state.players.length;
  advanceCaptainLoading(state, events);
}

function applyCaptainWharf(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'CAPTAIN_WHARF' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as CaptainState;
  validate(typeof action.good === 'string' && GOOD_IDS.includes(action.good), 'ILLEGAL_LOAD');
  const allowed = hasStaffed(p, 'bld_wharf') && !rs.wharfUsed[p.id] && p.goods[action.good] > 0;
  validate(allowed, 'WHARF_UNAVAILABLE');
  const k = p.goods[action.good];
  p.goods[action.good] = 0;
  state.goodsSupply[action.good] += k;
  rs.wharfUsed[p.id] = true;
  const harbor = hasStaffed(p, 'bld_harbor');
  const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
  const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  if (captainBonus) rs.firstLoadDone = true;
  if (!rs.wharfCargo) rs.wharfCargo = {};
  rs.wharfCargo[p.id] = { good: action.good, count: k, vp };
  awardVp(state, p, vp);
  events.push({ type: 'WHARF_USED', actorId: p.id, good: action.good, count: k, vp, harbor, captainBonus });
  rs.cursorSeat = (p.seat + 1) % state.players.length;
  advanceCaptainLoading(state, events);
}

function applyCaptainStore(
  state: IslandState,
  p: IslandPlayerState,
  action: Extract<IslandAction, { type: 'CAPTAIN_STORE' }>,
  events: GameEventBase[],
): void {
  const rs = state.roleState as CaptainState;
  const W = warehouseSlots(p);
  const wk = action.warehouseKinds;
  validate(Array.isArray(wk), 'INVALID_STORAGE');
  const uniq: GoodId[] = [];
  for (const g of wk) {
    validate(typeof g === 'string' && GOOD_IDS.includes(g), 'INVALID_STORAGE');
    validate(!uniq.includes(g), 'INVALID_STORAGE');
    validate(p.goods[g] > 0, 'INVALID_STORAGE');
    uniq.push(g);
  }
  validate(uniq.length <= W, 'INVALID_STORAGE');
  const win = action.windroseGood;
  if (win !== undefined && win !== null) {
    validate(typeof win === 'string' && GOOD_IDS.includes(win), 'INVALID_STORAGE');
    validate(p.goods[win] > 0, 'INVALID_STORAGE');
    validate(!uniq.includes(win), 'INVALID_STORAGE');
  }
  const kept: Partial<Record<GoodId, number>> = {};
  const returned: Partial<Record<GoodId, number>> = {};
  for (const g of GOOD_IDS) {
    const keep = uniq.includes(g) ? p.goods[g] : win === g ? 1 : 0;
    const back = p.goods[g] - keep;
    p.goods[g] = keep;
    state.goodsSupply[g] += back;
    if (keep > 0) kept[g] = keep;
    if (back > 0) returned[g] = back;
  }
  events.push({ type: 'GOODS_STORED', actorId: p.id, kept, returned });
  rs.storeIndex += 1;
  advanceCaptainStore(state, events);
}

function finishCaptain(state: IslandState, events: GameEventBase[]): void {
  const unloaded: Array<{ index: number; good: GoodId; count: number }> = [];
  state.ships.forEach((s, i) => {
    if (s.kind !== null && s.count === s.capacity) {
      state.goodsSupply[s.kind] += s.count;
      unloaded.push({ index: i, good: s.kind, count: s.count });
      s.kind = null;
      s.count = 0;
    }
  });
  if (unloaded.length > 0) events.push({ type: 'SHIPS_UNLOADED', ships: unloaded });
  afterRolePhase(state, events);
}

/* ==========================================================================
 * scoring / round end / role transitions
 * ========================================================================== */

export function scorePlayer(
  state: IslandState,
  p: IslandPlayerState,
): { score: number; details: Record<string, number>; tiebreak: number } {
  let buildingVp = 0;
  for (const b of p.buildings) buildingVp += BUILDINGS[b.id].vp;
  let largeBonus = 0;
  const occupied = (id: string) => p.buildings.some((b) => b.id === id && b.colonists >= 1);
  if (occupied('bld_guild_hall')) {
    const small = p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id)).length;
    const large = p.buildings.filter((b) => LARGE_PRODUCTION_IDS.includes(b.id)).length;
    largeBonus += GUILD_HALL_WEIGHTS.small * small + GUILD_HALL_WEIGHTS.large * large;
  }
  if (occupied('bld_residence')) {
    largeBonus += RESIDENCE_BONUS[Math.min(12, islandFilled(p))];
  }
  if (occupied('bld_fortress')) {
    largeBonus += Math.floor(totalColonists(p) / FORTRESS_DIVISOR);
  }
  if (occupied('bld_customs_house')) {
    largeBonus += Math.floor(p.vp / CUSTOMS_HOUSE_DIVISOR);
  }
  if (occupied('bld_city_hall')) {
    const violet = p.buildings.filter(
      (b) => BUILDINGS[b.id].cat === 'small_violet' || BUILDINGS[b.id].cat === 'large_violet',
    ).length;
    largeBonus += CITY_HALL_PER_VIOLET * violet;
  }
  const score = p.vp + buildingVp + largeBonus;
  const gCount = goodsCount(p);
  const tiebreak = p.doubloons + gCount;
  return {
    score,
    details: {
      vp: p.vp,
      buildingVp,
      largeBonus,
      doubloons: p.doubloons,
      goodsCount: gCount,
      tiebreak,
      islandFilled: islandFilled(p),
      buildings: p.buildings.length,
      colonists: totalColonists(p),
      citySpaces: p.citySpacesUsed,
    },
    tiebreak,
  };
}

export function buildRankings(state: IslandState) {
  const rows = state.players.map((p) => {
    const sc = scorePlayer(state, p);
    return { playerId: p.id, seat: p.seat, score: sc.score, tiebreak: sc.tiebreak, details: sc.details };
  });
  rows.sort((a, b) => b.score - a.score || b.tiebreak - a.tiebreak || a.seat - b.seat);
  let prev: { rank: number; score: number; tiebreak: number } | null = null;
  const out: Array<{ playerId: string; rank: number; score: number; details: Record<string, number> }> = [];
  rows.forEach((r, i) => {
    let rank = i + 1;
    if (prev && prev.score === r.score && prev.tiebreak === r.tiebreak) rank = prev.rank;
    const entry = { playerId: r.playerId, rank, score: r.score, details: r.details };
    out.push(entry);
    prev = { rank, score: r.score, tiebreak: r.tiebreak };
  });
  return out;
}

function finishRound(state: IslandState, events: GameEventBase[]): void {
  const n = state.players.length;
  const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
  const unselected: RoleId[] = [];
  for (const role of inPlay) {
    if (state.roles[role].selectedBy === null) {
      state.roles[role].doubloons += UNSELECTED_ROLE_BONUS;
      unselected.push(role);
    }
  }
  for (const role of ROLE_IDS) state.roles[role].selectedBy = null;
  state.governorSeat = (state.governorSeat + 1) % n;
  state.selectorCursorSeat = state.governorSeat;
  for (const p of state.players) state.picksThisRound[p.id] = 0;
  events.push({
    type: 'ROUND_ENDED',
    round: state.round,
    nextGovernorId: state.players[state.governorSeat].id,
    unselected,
  });
  if (state.endTriggered) {
    const rankings = buildRankings(state);
    state.rankings = rankings;
    state.phase = 'GAME_OVER';
    state.activeSeat = null;
    state.currentRole = null;
    state.roleState = null;
    events.push({ type: 'GAME_OVER', rankings });
  } else {
    state.round += 1;
    state.phase = 'ROLE_SELECT';
    state.activeSeat = state.governorSeat;
    state.currentRole = null;
    state.roleState = null;
    events.push({ type: 'ROUND_START', round: state.round, governorId: state.players[state.governorSeat].id });
  }
}

function afterRolePhase(state: IslandState, events: GameEventBase[]): void {
  const n = state.players.length;
  const quota = roleQuotaFor(n);
  const allDone = state.players.every((p) => (state.picksThisRound[p.id] || 0) >= quota);
  if (allDone) {
    finishRound(state, events);
    return;
  }
  for (let k = 1; k <= n; k += 1) {
    const seat = (state.selectorCursorSeat + k) % n;
    const pid = state.players[seat].id;
    if ((state.picksThisRound[pid] || 0) < quota) {
      state.selectorCursorSeat = seat;
      state.phase = 'ROLE_SELECT';
      state.activeSeat = seat;
      state.currentRole = null;
      state.roleState = null;
      return;
    }
  }
  finishRound(state, events);
}

function beginRole(state: IslandState, role: RoleId, events: GameEventBase[]): void {
  const chooserSeat = state.selectorCursorSeat;
  const chooserId = state.players[chooserSeat].id;
  if (role === 'role_settler') {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0, step: 'hacienda' };
    advanceSettler(state, events);
  } else if (role === 'role_mayor') {
    const rs: MayorState = { chooserId, chooserSeat, stage: 'take', takeCursorSeat: chooserSeat, passed: [], placeIndex: 0 };
    state.roleState = rs;
    if (state.colonistSupply > 0) {
      state.colonistSupply -= 1;
      state.players[chooserSeat].sanJuan += 1;
      events.push({ type: 'COLONIST_TAKEN', actorId: chooserId, from: 'supply', reason: 'privilege' });
    }
    advanceMayorTake(state, events);
  } else if (role === 'role_builder') {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
    advanceBuilder(state, events);
  } else if (role === 'role_craftsman') {
    enterCraftsman(state, events);
  } else if (role === 'role_trader') {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
    advanceTrader(state, events);
  } else if (role === 'role_captain') {
    state.roleState = { chooserId, chooserSeat, cursorSeat: chooserSeat, firstLoadDone: false, wharfUsed: {}, wharfCargo: {}, storeIndex: 0 };
    advanceCaptainLoading(state, events);
  } else {
    // prospector has no action phase
    afterRolePhase(state, events);
  }
}

/* ==========================================================================
 * applyAction (single active player; invalid actions never touch the input state)
 * ========================================================================== */

export function applyAction(
  state: IslandState,
  playerId: string,
  action: IslandAction,
): ApplyActionResult<IslandState, IslandAction> {
  let next: IslandState;
  const events: GameEventBase[] = [];
  try {
    next = cloneState(state);
    const actorSeat = next.players.findIndex((p) => p.id === playerId);
    validate(actorSeat >= 0, 'NOT_YOUR_TURN');
    validate(next.phase !== 'GAME_OVER' && next.activeSeat !== null && actorSeat === next.activeSeat, 'NOT_YOUR_TURN');
    validate(!!action && typeof action === 'object' && typeof action.type === 'string', 'INVALID_ACTION');
    const p = next.players[actorSeat];
    const type = action.type;
    switch (next.phase) {
      case 'ROLE_SELECT': {
        validate(type === 'SELECT_ROLE', 'INVALID_ACTION');
        const a = action as Extract<IslandAction, { type: 'SELECT_ROLE' }>;
        const n = next.players.length;
        const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
        const role = a.role;
        validate(typeof role === 'string' && inPlay.includes(role), 'ROLE_NOT_AVAILABLE');
        validate(next.roles[role].selectedBy === null, 'ROLE_ALREADY_TAKEN');
        const taken = next.roles[role].doubloons + (role === 'role_prospector' ? 1 : 0);
        p.doubloons += taken;
        next.roles[role].doubloons = 0;
        next.roles[role].selectedBy = p.id;
        next.picksThisRound[p.id] = (next.picksThisRound[p.id] || 0) + 1;
        events.push({ type: 'ROLE_SELECTED', actorId: p.id, role, doubloonsTaken: taken });
        next.currentRole = role;
        next.roleState = null;
        if (role === 'role_prospector') {
          next.currentRole = null;
          afterRolePhase(next, events);
        } else {
          beginRole(next, role, events);
        }
        break;
      }
      case 'SETTLER_HACIENDA': {
        validate(type === 'SETTLER_HACIENDA', 'INVALID_ACTION');
        applySettlerHacienda(next, p, action as Extract<IslandAction, { type: 'SETTLER_HACIENDA' }>, events);
        break;
      }
      case 'SETTLER_PICK': {
        validate(type === 'SETTLER_PICK', 'INVALID_ACTION');
        applySettlerPick(next, p, action as Extract<IslandAction, { type: 'SETTLER_PICK' }>, events);
        break;
      }
      case 'MAYOR_TAKE': {
        validate(type === 'MAYOR_TAKE', 'INVALID_ACTION');
        const a = action as Extract<IslandAction, { type: 'MAYOR_TAKE' }>;
        const rs = next.roleState as MayorState;
        validate(typeof a.take === 'boolean', 'INVALID_ACTION');
        validate(next.colonistShip > 0, 'SHIP_EMPTY');
        if (a.take) {
          next.colonistShip -= 1;
          p.sanJuan += 1;
          rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
          events.push({ type: 'COLONIST_TAKEN', actorId: p.id, from: 'ship', reason: 'ship' });
        } else {
          if (!rs.passed.includes(p.id)) rs.passed.push(p.id);
          rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
        }
        advanceMayorTake(next, events);
        break;
      }
      case 'MAYOR_PLACE': {
        validate(type === 'MAYOR_PLACE', 'INVALID_ACTION');
        applyMayorPlace(next, p, action as Extract<IslandAction, { type: 'MAYOR_PLACE' }>, events);
        break;
      }
      case 'BUILDER': {
        validate(type === 'BUILDER_BUILD' || type === 'BUILDER_PASS', 'INVALID_ACTION');
        if (type === 'BUILDER_BUILD') {
          applyBuilderBuild(next, p, action as Extract<IslandAction, { type: 'BUILDER_BUILD' }>, events);
        } else {
          (next.roleState as BuilderState).actorIndex += 1;
          advanceBuilder(next, events);
        }
        break;
      }
      case 'CRAFTSMAN': {
        validate(type === 'CRAFTSMAN_EXTRA', 'INVALID_ACTION');
        applyCraftsmanExtra(next, p, action as Extract<IslandAction, { type: 'CRAFTSMAN_EXTRA' }>, events);
        break;
      }
      case 'TRADER': {
        validate(type === 'TRADER_SELL', 'INVALID_ACTION');
        applyTraderSell(next, p, action as Extract<IslandAction, { type: 'TRADER_SELL' }>, events);
        break;
      }
      case 'CAPTAIN': {
        validate(type === 'CAPTAIN_LOAD' || type === 'CAPTAIN_WHARF', 'INVALID_ACTION');
        if (type === 'CAPTAIN_LOAD') applyCaptainLoad(next, p, action as Extract<IslandAction, { type: 'CAPTAIN_LOAD' }>, events);
        else applyCaptainWharf(next, p, action as Extract<IslandAction, { type: 'CAPTAIN_WHARF' }>, events);
        break;
      }
      case 'CAPTAIN_STORE': {
        validate(type === 'CAPTAIN_STORE', 'INVALID_ACTION');
        applyCaptainStore(next, p, action as Extract<IslandAction, { type: 'CAPTAIN_STORE' }>, events);
        break;
      }
      default: {
        validate(false, 'INVALID_ACTION');
      }
    }
    next.actionSeq = (next.actionSeq || 0) + 1;
    return { valid: true, nextState: next, events };
  } catch (e) {
    if (isIllegal(e)) {
      return { valid: false, errorCode: e.code, error: e.code };
    }
    throw e;
  }
}

/* ==========================================================================
 * getValidActions
 * ========================================================================== */

export function getValidActions(state: IslandState, playerId: string): ValidActionDescriptor<IslandAction>[] {
  if (!state || state.phase === 'GAME_OVER') return [];
  const seat = state.players.findIndex((p) => p.id === playerId);
  if (seat < 0 || state.activeSeat !== seat) return [];
  const p = state.players[seat];
  const push = (action: IslandAction, label: string): ValidActionDescriptor<IslandAction> => ({
    type: action.type,
    label,
    action,
  });
  const out: ValidActionDescriptor<IslandAction>[] = [];
  switch (state.phase) {
    case 'ROLE_SELECT': {
      const inPlay = PLAYER_COUNT_RULES[state.players.length].roleTypesInPlay;
      for (const role of inPlay) {
        if (state.roles[role].selectedBy === null) out.push(push({ type: 'SELECT_ROLE', role }, 'SELECT_ROLE:' + role));
      }
      break;
    }
    case 'SETTLER_HACIENDA': {
      out.push(push({ type: 'SETTLER_HACIENDA', draw: true }, 'SETTLER_HACIENDA:true'));
      out.push(push({ type: 'SETTLER_HACIENDA', draw: false }, 'SETTLER_HACIENDA:false'));
      break;
    }
    case 'SETTLER_PICK': {
      for (const tile of settlerPickOptions(state, p)) out.push(push({ type: 'SETTLER_PICK', tile }, 'SETTLER_PICK:' + tile));
      out.push(push({ type: 'SETTLER_PICK', tile: null }, 'SETTLER_PICK:null'));
      break;
    }
    case 'MAYOR_TAKE': {
      out.push(push({ type: 'MAYOR_TAKE', take: true }, 'MAYOR_TAKE:true'));
      out.push(push({ type: 'MAYOR_TAKE', take: false }, 'MAYOR_TAKE:false'));
      break;
    }
    case 'MAYOR_PLACE': {
      out.push(push(suggestMayorPlacement(state, p), 'MAYOR_PLACE:suggested'));
      break;
    }
    case 'BUILDER': {
      for (const item of buildableList(state, p)) {
        out.push(push({ type: 'BUILDER_BUILD', buildingId: item.buildingId }, 'BUILDER_BUILD:' + item.buildingId));
      }
      out.push(push({ type: 'BUILDER_PASS' }, 'BUILDER_PASS'));
      break;
    }
    case 'CRAFTSMAN': {
      const rs = state.roleState as CraftsmanState;
      for (const g of craftsmanOptions(state, rs, p)) out.push(push({ type: 'CRAFTSMAN_EXTRA', good: g }, 'CRAFTSMAN_EXTRA:' + g));
      out.push(push({ type: 'CRAFTSMAN_EXTRA', good: null }, 'CRAFTSMAN_EXTRA:null'));
      break;
    }
    case 'TRADER': {
      for (const s of sellableList(state, p)) out.push(push({ type: 'TRADER_SELL', good: s.good }, 'TRADER_SELL:' + s.good));
      out.push(push({ type: 'TRADER_SELL', good: null }, 'TRADER_SELL:null'));
      break;
    }
    case 'CAPTAIN': {
      for (const o of legalLoadOptions(state, p)) {
        if (o.kind === 'ship') {
          out.push(push({ type: 'CAPTAIN_LOAD', good: o.good, shipIndex: o.shipIndex as number }, 'CAPTAIN_LOAD:' + o.good + ':' + o.shipIndex));
        } else {
          out.push(push({ type: 'CAPTAIN_WHARF', good: o.good }, 'CAPTAIN_WHARF:' + o.good));
        }
      }
      break;
    }
    case 'CAPTAIN_STORE': {
      out.push(push(suggestCaptainStore(state, p), 'CAPTAIN_STORE:suggested'));
      break;
    }
    default:
      break;
  }
  return out;
}

/* ==========================================================================
 * getHints
 * ========================================================================== */

export function getHints(state: IslandState, playerId: string): IslandHints {
  const p = state.players.find((x) => x.id === playerId) || state.players[0];
  const isActive =
    state.activeSeat !== null && !!state.players[state.activeSeat] && state.players[state.activeSeat].id === p.id;
  const hints: IslandHints = {
    canAct: isActive && state.phase !== 'GAME_OVER',
    activeSeat: state.activeSeat,
    selectableRoles: [],
    settler: { canHacienda: false, pickOptions: [], islandFree: ISLAND_SPACES - islandFilled(p) },
    mayor: {
      totalColonists: totalColonists(p),
      totalCircles: totalCircles(p),
      mustPlace: Math.min(totalColonists(p), totalCircles(p)),
      emptyCircles: 0,
    },
    builder: { freeSpaces: CITY_SPACES - p.citySpacesUsed, buildable: buildableList(state, p) },
    craftsman: { production: {}, privilegeOptions: [] },
    trader: { sellable: sellableList(state, p), tradeHouseFull: state.tradingHouse.length >= TRADING_HOUSE_CAPACITY },
    captain: { loads: [], wharfAvailable: false, storeNeeded: !keepAllPossible(p), warehouseSlots: warehouseSlots(p) },
  };
  if (state.phase === 'ROLE_SELECT' && isActive) {
    const inPlay = PLAYER_COUNT_RULES[state.players.length].roleTypesInPlay;
    hints.selectableRoles = inPlay.filter((r) => state.roles[r].selectedBy === null);
  }
  if (state.phase === 'SETTLER_HACIENDA' && isActive) hints.settler.canHacienda = true;
  if (state.phase === 'SETTLER_PICK' && isActive) hints.settler.pickOptions = settlerPickOptions(state, p);
  // mayor
  const T = totalColonists(p);
  const C = totalCircles(p);
  hints.mayor.totalColonists = T;
  hints.mayor.totalCircles = C;
  hints.mayor.mustPlace = Math.min(T, C);
  const used =
    PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) +
    p.staffed.quarries +
    p.buildings.reduce((a, b) => a + b.colonists, 0);
  hints.mayor.emptyCircles = C - used;
  if (state.roleState && state.roleState.chooserId && state.phase === 'MAYOR_PLACE') {
    hints.mayor.suggested = suggestMayorPlacement(state, p);
  }
  // craftsman
  if (state.currentRole === 'role_craftsman' && state.roleState) {
    const rs = state.roleState as CraftsmanState;
    const prod = rs.produced ? rs.produced[p.id] : undefined;
    if (prod) {
      const raws = rs.raws[p.id] || {};
      for (const g of GOOD_IDS) {
        const raw = raws[g] || 0;
        const got = prod[g] || 0;
        if (raw > 0 || got > 0) hints.craftsman.production[g] = { raw, got };
      }
      if (state.phase === 'CRAFTSMAN' && rs.chooserId === p.id) {
        hints.craftsman.privilegeOptions = craftsmanOptions(state, rs, p);
      }
    }
  }
  // trader
  hints.trader.sellable = sellableList(state, p);
  // captain
  const chId = chooserIdOf(state);
  const harbor = hasStaffed(p, 'bld_harbor');
  const cap = state.currentRole === 'role_captain' && state.roleState ? (state.roleState as CaptainState) : null;
  const capBonus = chId === p.id && !!cap && !cap.firstLoadDone;
  hints.captain.loads = legalLoadOptions(state, p).map((o) => ({
    ...o,
    vp: o.count + (harbor ? HARBOR_VP : 0) + (capBonus ? CAPTAIN_FIRST_LOAD_VP : 0),
  }));
  hints.captain.wharfAvailable = hasStaffed(p, 'bld_wharf') && !(cap && cap.wharfUsed && cap.wharfUsed[p.id]);
  hints.captain.storeNeeded = !keepAllPossible(p);
  hints.captain.warehouseSlots = warehouseSlots(p);
  if (hints.captain.storeNeeded) hints.captain.suggestedStore = suggestCaptainStore(state, p);
  return hints;
}

/** Neutral hints for spectators (viewerId === null or unknown). */
export function emptyHints(state: IslandState): IslandHints {
  return {
    canAct: false,
    activeSeat: state.activeSeat,
    selectableRoles: [],
    settler: { canHacienda: false, pickOptions: [], islandFree: 0 },
    mayor: { totalColonists: 0, totalCircles: 0, mustPlace: 0, emptyCircles: 0 },
    builder: { freeSpaces: 0, buildable: [] },
    craftsman: { production: {}, privilegeOptions: [] },
    trader: { sellable: [], tradeHouseFull: state.tradingHouse.length >= TRADING_HOUSE_CAPACITY },
    captain: { loads: [], wharfAvailable: false, storeNeeded: false, warehouseSlots: 0 },
  };
}

/* ==========================================================================
 * getPlayerView
 * ========================================================================== */

export function getPlayerView(state: IslandState, viewerId: string | null): IslandPlayerView {
  const rules = PLAYER_COUNT_RULES[state.players.length];
  const inPlay = rules.roleTypesInPlay;
  const gameOver = state.phase === 'GAME_OVER';
  const youId = viewerId ?? '';
  const you = viewerId ? state.players.find((p) => p.id === viewerId) || null : null;
  const players: IslandPlayerViewEntry[] = state.players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    seat: p.seat,
    doubloons: p.doubloons,
    vp: gameOver || (you !== null && p.id === you.id) ? p.vp : null,
    island: { plantations: { ...p.island.plantations }, quarries: p.island.quarries },
    staffed: { plantations: { ...p.staffed.plantations }, quarries: p.staffed.quarries },
    buildings: p.buildings.map((b) => ({ id: b.id, colonists: b.colonists })),
    citySpacesUsed: p.citySpacesUsed,
    sanJuan: p.sanJuan,
    goods: { ...p.goods },
    totalColonists: totalColonists(p),
    islandFilled: islandFilled(p),
  }));
  const roles = {} as IslandPlayerView['roles'];
  for (const r of ROLE_IDS) {
    roles[r] = {
      doubloons: state.roles[r].doubloons,
      selectedBy: state.roles[r].selectedBy,
      inPlay: inPlay.includes(r),
    };
  }
  const view: IslandPlayerView = {
    youId,
    phase: state.phase,
    round: state.round,
    governorId: state.players[state.governorSeat].id,
    selectorId: state.phase === 'ROLE_SELECT' ? state.players[state.selectorCursorSeat].id : null,
    currentRole: state.currentRole,
    activePlayerId: state.activeSeat === null ? null : state.players[state.activeSeat].id,
    actionSeq: state.actionSeq,
    roleQuota: rules.roleQuota,
    picksThisRound: { ...state.picksThisRound },
    players,
    roles,
    roleState: state.roleState ? (JSON.parse(JSON.stringify(state.roleState)) as IslandRoleState) : null,
    faceup: state.faceup.slice(),
    quarrySupply: state.quarrySupply,
    deckCount: state.plantationDeck.length,
    discardCount: state.plantationDiscard.length,
    goodsSupply: { ...state.goodsSupply },
    buildingSupply: { ...state.buildingSupply },
    tradingHouse: state.tradingHouse.slice(),
    ships: state.ships.map((s) => ({ ...s })),
    colonistSupply: state.colonistSupply,
    colonistShip: state.colonistShip,
    vpPool: state.vpPool,
    endTriggered: state.endTriggered,
    endReasons: state.endReasons.slice(),
    hints: you ? getHints(state, you.id) : emptyHints(state),
  };
  if (state.rankings) view.rankings = state.rankings;
  return view;
}

/* ==========================================================================
 * bot AI (deterministic; always returns a valid action when one exists)
 * ========================================================================== */

function productionBuildingsOwned(p: IslandPlayerState, g: GoodId): boolean {
  return PRODUCTION_BUILDINGS_BY_GOOD[g].some((bid) => ownedBuilding(p, bid));
}

function builderValue(state: IslandState, p: IslandPlayerState, id: keyof typeof BUILDINGS): number {
  const def = BUILDINGS[id];
  const matchPlantations = (good: GoodId) => p.island.plantations[PLANT_OF_GOOD[good]] || 0;
  const staffedPlantations = (good: GoodId) => p.staffed.plantations[PLANT_OF_GOOD[good]] || 0;
  if (id === 'bld_small_indigo') return 2.2 + (matchPlantations('good_indigo') > 0 ? 1 : -0.5);
  if (id === 'bld_small_sugar') return 2.2 + (matchPlantations('good_sugar') > 0 ? 1 : -0.5);
  if (id === 'bld_indigo') {
    return 3.2 + (staffedPlantations('good_indigo') > 0 && !ownedBuilding(p, 'bld_indigo') ? 1 : 0) + (matchPlantations('good_indigo') === 0 ? -1 : 0);
  }
  if (id === 'bld_sugar') return 3.2 + (staffedPlantations('good_sugar') > 0 ? 1 : 0) + (matchPlantations('good_sugar') === 0 ? -1 : 0);
  if (id === 'bld_tobacco') return 3.2 + (staffedPlantations('good_tobacco') > 0 ? 1 : 0) + (matchPlantations('good_tobacco') === 0 ? -1 : 0);
  if (id === 'bld_coffee') return 3.2 + (staffedPlantations('good_coffee') > 0 ? 1 : 0) + (matchPlantations('good_coffee') === 0 ? -1 : 0);
  switch (id) {
    case 'bld_small_market':
      return 2.4;
    case 'bld_large_market':
      return 4.2;
    case 'bld_office':
      return 3 + (state.tradingHouse.length > 0 ? 1 : 0);
    case 'bld_small_warehouse':
      return 1.8;
    case 'bld_large_warehouse':
      return 3.2;
    case 'bld_hacienda':
      return 2 + (state.plantationDeck.length >= 5 ? 1 : 0);
    case 'bld_construction_hut':
      return state.quarrySupply > 0 && p.island.quarries < 2 ? 3 : 1.6;
    case 'bld_hospice':
      return 2.6;
    case 'bld_factory': {
      const kinds = ['bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee', 'bld_small_indigo', 'bld_small_sugar'].filter((b) =>
        hasStaffed(p, b),
      ).length;
      return kinds >= 2 ? 5 : 3.5;
    }
    case 'bld_university':
      return 3;
    case 'bld_harbor':
      return 3.5;
    case 'bld_wharf':
      return 4.8;
    case 'bld_guild_hall':
      return def.vp + (1 + p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id) || LARGE_PRODUCTION_IDS.includes(b.id)).length) * 0.6;
    case 'bld_residence':
      return def.vp + Math.min(4, islandFilled(p) * 0.45) * 0.6;
    case 'bld_fortress':
      return def.vp + Math.floor(totalColonists(p) / 3) * 0.6;
    case 'bld_customs_house':
      return def.vp + Math.floor(p.vp / 4) * 0.6;
    case 'bld_city_hall':
      return def.vp + p.buildings.filter((b) => BUILDINGS[b.id].cat === 'small_violet' || BUILDINGS[b.id].cat === 'large_violet').length * 0.6;
    default:
      return def.vp;
  }
}

function pickBotActionEasy(state: IslandState, actorId: string): IslandAction {
  const seat = state.players.findIndex((p) => p.id === actorId);
  const firstValid = (): IslandAction | null => {
    const va = getValidActions(state, actorId);
    return va.length ? va[0].action : null;
  };
  if (seat < 0) return firstValid() as IslandAction;
  const p = state.players[seat];
  const n = state.players.length;
  let action: IslandAction | null = null;
  try {
    switch (state.phase) {
      case 'ROLE_SELECT': {
        const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay.filter((r) => state.roles[r].selectedBy === null);
        const free = ISLAND_SPACES - islandFilled(p);
        let best: RoleId | null = null;
        let bestScore = -1e9;
        for (const role of inPlay) {
          let s = 0;
          if (role === 'role_settler') {
            s = free >= 1 ? 5 : 0.5;
            if (free >= 1 && p.buildings.length > 0) s += 1;
          } else if (role === 'role_mayor') {
            const T = totalColonists(p);
            const C = totalCircles(p);
            s = 2 + 0.35 * Math.max(0, C - Math.min(T, C)) + (state.colonistShip >= n ? 1.5 : 0) - (state.colonistSupply < 2 * n ? 2 : 0);
          } else if (role === 'role_builder') {
            const bl = buildableList(state, p);
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === 'production');
            s = 1 + (bl.length ? 3 : 0) + (p.doubloons >= 8 ? 1 : 0) - (islandFilled(p) < 4 && !hasProd ? 1 : 0);
          } else if (role === 'role_craftsman') {
            const raw = rawProductionFor(p);
            const totalRaw = GOOD_IDS.reduce((a, g) => a + raw[g], 0);
            const kinds = GOOD_IDS.filter((g) => raw[g] > 0).length;
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === 'production' && b.colonists > 0);
            s = 0.5 + totalRaw * 0.8 + (kinds >= 2 && hasStaffed(p, 'bld_factory') ? 2 : 0) - (!hasProd ? 3 : 0);
          } else if (role === 'role_trader') {
            const sl = sellableList(state, p);
            const maxPrice = sl.reduce((a, x) => Math.max(a, x.price), 0);
            s =
              0.5 +
              (maxPrice > 0 && state.tradingHouse.length < TRADING_HOUSE_CAPACITY ? maxPrice * 0.7 : 0) +
              (state.tradingHouse.length >= 1 && state.tradingHouse.length <= 2 ? 0.5 : 0);
          } else if (role === 'role_captain') {
            const held = goodsCount(p);
            s = 1 + (held >= 3 ? held * 0.35 : 0) + (hasStaffed(p, 'bld_wharf') ? 1.5 : 0) - (held === 0 ? 1 : 0);
          } else if (role === 'role_prospector') {
            s = 1.5 + (p.doubloons < 4 ? 1.5 : 0) + state.roles[role].doubloons * 0.5;
          }
          s += state.roles[role].doubloons * 0.35;
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = role;
          }
        }
        action = { type: 'SELECT_ROLE', role: best || inPlay[0] };
        break;
      }
      case 'SETTLER_HACIENDA': {
        const free = ISLAND_SPACES - islandFilled(p);
        let draw = false;
        if (free >= 2) draw = true;
        else if (free === 1) {
          const raw = rawProductionFor(p);
          let deficit = false;
          for (const g of GOOD_IDS) {
            const t = PLANT_OF_GOOD[g];
            if ((p.island.plantations[t] || 0) > (p.staffed.plantations[t] || 0) && raw[g] > 0) {
              deficit = true;
              break;
            }
            if (g === 'good_corn' && (p.island.plantations.plant_corn || 0) > (p.staffed.plantations.plant_corn || 0)) {
              deficit = true;
              break;
            }
          }
          draw = deficit;
        }
        action = { type: 'SETTLER_HACIENDA', draw };
        break;
      }
      case 'SETTLER_PICK': {
        const opts = settlerPickOptions(state, p);
        let best: IslandTileId | null = null;
        let bestScore = -1e9;
        for (const t of opts) {
          let s = 0;
          if (t === 'plant_corn') {
            const unstaffed = (p.island.plantations.plant_corn || 0) - (p.staffed.plantations.plant_corn || 0);
            s = p.island.plantations.plant_corn === 0 && unstaffed === 0 ? 7 : 4;
          } else if (t === 'quarry') {
            s = 6 + (p.doubloons >= 6 || p.buildings.length >= 1 ? 2 : 0);
            if (p.staffed.quarries + p.island.quarries >= 3) s = 4;
          } else {
            const g = GOOD_OF_PLANT[t];
            const owned = productionBuildingsOwned(p, g);
            const unstaffed = (p.island.plantations[t] || 0) - (p.staffed.plantations[t] || 0);
            if (owned) {
              let cols = 0;
              for (const bid of PRODUCTION_BUILDINGS_BY_GOOD[g]) {
                const b = ownedBuilding(p, bid);
                if (b && b.colonists) cols += b.colonists;
              }
              s = 6 + (cols - (p.staffed.plantations[t] || 0)) + (unstaffed > 0 ? 1 : 0);
            } else if (unstaffed === 0) {
              s = 3;
            } else s = 2;
          }
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = t;
          }
        }
        action = { type: 'SETTLER_PICK', tile: best };
        break;
      }
      case 'MAYOR_TAKE': {
        action = { type: 'MAYOR_TAKE', take: state.colonistShip > 0 };
        break;
      }
      case 'MAYOR_PLACE': {
        action = suggestMayorPlacement(state, p);
        break;
      }
      case 'BUILDER': {
        const list = buildableList(state, p);
        if (!list.length) {
          action = { type: 'BUILDER_PASS' };
          break;
        }
        let best: BuildableItem | null = null;
        let bestNet = -1e9;
        let allLow = true;
        for (const item of list) {
          const val = builderValue(state, p, item.buildingId);
          const net = val - item.cost * 0.3;
          if (p.doubloons - item.cost >= 3 || val >= 4) allLow = false;
          if (net > bestNet + 1e-9) {
            bestNet = net;
            best = item;
          }
        }
        if (allLow || bestNet <= 0 || !best) action = { type: 'BUILDER_PASS' };
        else action = { type: 'BUILDER_BUILD', buildingId: best.buildingId };
        break;
      }
      case 'CRAFTSMAN': {
        const rs = state.roleState as CraftsmanState;
        const opts = craftsmanOptions(state, rs, p);
        if (!opts.length) {
          action = { type: 'CRAFTSMAN_EXTRA', good: null };
          break;
        }
        opts.sort((a, b) => GOOD_PRICE[b] - GOOD_PRICE[a] || state.goodsSupply[a] - state.goodsSupply[b]);
        action = { type: 'CRAFTSMAN_EXTRA', good: opts[0] };
        break;
      }
      case 'TRADER': {
        const sl = sellableList(state, p);
        if (!sl.length) {
          action = { type: 'TRADER_SELL', good: null };
          break;
        }
        sl.sort((a, b) => b.price - a.price || GOOD_IDS.indexOf(a.good) - GOOD_IDS.indexOf(b.good));
        const top = sl[0];
        if (top.price === 0 && state.tradingHouse.length < 3) action = { type: 'TRADER_SELL', good: null };
        else action = { type: 'TRADER_SELL', good: top.good };
        break;
      }
      case 'CAPTAIN': {
        const loads = legalLoadOptions(state, p).slice();
        loads.sort(
          (a, b) =>
            b.vp - a.vp ||
            (b.kind === 'wharf' ? 1 : 0) - (a.kind === 'wharf' ? 1 : 0) ||
            b.count - a.count ||
            (a.shipIndex == null ? -1 : a.shipIndex) - (b.shipIndex == null ? -1 : b.shipIndex),
        );
        const top = loads[0];
        if (!top) {
          action = firstValid();
          break;
        }
        if (top.kind === 'ship') action = { type: 'CAPTAIN_LOAD', good: top.good, shipIndex: top.shipIndex as number };
        else action = { type: 'CAPTAIN_WHARF', good: top.good };
        break;
      }
      case 'CAPTAIN_STORE': {
        action = suggestCaptainStore(state, p);
        break;
      }
      default:
        action = firstValid();
    }
  } catch (e) {
    action = firstValid();
  }
  if (!action) action = firstValid();
  return action as IslandAction;
}

/* ==========================================================================
 * bot AI（中等 / 困难档）：比 easy 档更重视现金流、生产链与建筑协同，
 * 困难档还会按对手需求做 plantations / 角色 / 装货层面的卡位。
 * ========================================================================== */

function builderValueSmart(state: IslandState, p: IslandPlayerState, id: keyof typeof BUILDINGS, level: number): number {
  const def = BUILDINGS[id];
  let val = builderValue(state, p, id);
  if (level < 2) return val;
  // 生产建筑：按对应种植园（含已驻守）与产能缺口加权
  for (const g of GOOD_IDS) {
    const list = PRODUCTION_BUILDINGS_BY_GOOD[g] || [];
    if (!list.some((b) => b === id)) continue;
    const t = PLANT_OF_GOOD[g];
    const staffedPlant = p.staffed.plantations[t] ?? 0;
    const rawPlant = p.island.plantations[t] ?? 0;
    val += Math.min(staffedPlant, 2) * 0.4 + (rawPlant > 0 ? 0.3 : -0.25);
    if (def.cat === 'production') val += 0.5;
  }
  const free = CITY_SPACES - p.citySpacesUsed;
  if (def.cat === 'large_violet') {
    if (free <= def.spaces + 1) val += 1.1; // 城格快满时大建筑更省格
    else if (free >= 7) val -= 0.3;
  }
  if (def.cat === 'small_violet' && free <= 2) val += 0.3;
  if (level >= 3 && def.cat === 'production') {
    // 有对应驻守生产建筑时，同系小建筑连锁更值钱
    if (ownedBuilding(p, id)) val -= 2; // 不会重复出现，仅保底
  }
  return val;
}

/** 困难档：估算把某块种植园让给对手的收益（对手已有驻守产能却缺这类种植园）。 */
function opponentDenyPlantation(state: IslandState, me: IslandPlayerState, tile: PlantationId, good: GoodId): number {
  let worst = 0;
  for (const o of state.players) {
    if (o.id === me.id) continue;
    let staffedCap = 0;
    for (const bid of PRODUCTION_BUILDINGS_BY_GOOD[good] || []) {
      const b = ownedBuilding(o, bid);
      if (b && b.colonists > 0) staffedCap += b.colonists;
    }
    const havePlant = o.island.plantations[tile] ?? 0;
    const staffedPlant = o.staffed.plantations[tile] ?? 0;
    const demand = staffedCap - staffedPlant + (havePlant === 0 ? 0.4 : 0);
    if (demand > 0) worst = Math.max(worst, Math.min(demand, 3));
  }
  return worst;
}

function pickBotActionSmart(state: IslandState, actorId: string, difficulty: 'normal' | 'hard'): IslandAction {
  const level = difficulty === 'hard' ? 3 : 2;
  const seat = state.players.findIndex((p) => p.id === actorId);
  const firstValid = (): IslandAction | null => {
    const va = getValidActions(state, actorId);
    return va.length ? va[0].action : null;
  };
  if (seat < 0) return firstValid() as IslandAction;
  const p = state.players[seat];
  const n = state.players.length;
  const opponents = state.players.filter((x) => x.id !== actorId);
  let action: IslandAction | null = null;
  try {
    switch (state.phase) {
      case 'ROLE_SELECT': {
        const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay.filter((r) => state.roles[r].selectedBy === null);
        const free = ISLAND_SPACES - islandFilled(p);
        const bl = buildableList(state, p);
        let best: RoleId | null = null;
        let bestScore = -1e9;
        for (const role of inPlay) {
          let s = 0;
          if (role === 'role_settler') {
            s = free >= 1 ? 5.5 + Math.min(free, 5) * 0.35 : 0.5;
            if (free >= 1 && p.buildings.length > 0) s += 0.8;
            if (level >= 3) {
              // 有可取的采石场/急需的种植园时更值
              const hasQuarry = state.quarrySupply > 0 && p.island.quarries < 2 && p.doubloons >= 5;
              if (free >= 1 && hasQuarry) s += 0.6;
            }
          } else if (role === 'role_mayor') {
            const T = totalColonists(p);
            const C = totalCircles(p);
            const gap = Math.max(0, C - T);
            s = 2.2 + gap * 0.75 + (state.colonistShip >= n ? 1.2 : 0) - (state.colonistSupply < 2 * n ? 2 : 0);
          } else if (role === 'role_builder') {
            let bestNet = 0;
            for (const item of bl) {
              const val = builderValueSmart(state, p, item.buildingId, level);
              bestNet = Math.max(bestNet, val - item.cost * 0.4);
            }
            s = 1 + (bl.length ? 2.4 + Math.min(bestNet, 6) : 0) + (p.doubloons >= 8 ? 0.8 : 0) - (p.doubloons < 4 ? 1 : 0);
            if (islandFilled(p) < 4 && !p.buildings.some((b) => BUILDINGS[b.id].cat === 'production')) s -= 0.8;
          } else if (role === 'role_craftsman') {
            const raw = rawProductionFor(p);
            let income = 0;
            let kinds = 0;
            for (const g of GOOD_IDS) {
              const r = raw[g] || 0;
              if (r <= 0) continue;
              kinds += 1;
              const usable = Math.min(r, state.goodsSupply[g] ?? 0);
              income += usable * (GOOD_PRICE[g] / 3 + 0.6);
            }
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === 'production' && b.colonists > 0);
            s = 0.5 + income + (kinds >= 2 && hasStaffed(p, 'bld_factory') ? 2 : 0) - (!hasProd ? 3 : 0);
          } else if (role === 'role_trader') {
            const sl = sellableList(state, p);
            const maxPrice = sl.reduce((a, x) => Math.max(a, x.price), 0);
            s =
              0.5 +
              (maxPrice > 0 && state.tradingHouse.length < TRADING_HOUSE_CAPACITY ? maxPrice * 0.8 : 0) +
              (state.tradingHouse.length >= 1 && state.tradingHouse.length <= 2 ? 0.4 : 0);
          } else if (role === 'role_captain') {
            const held = goodsCount(p);
            let oppHeld = 0;
            for (const o of opponents) oppHeld += goodsCount(o);
            s = 1 + (held >= 3 ? held * 0.4 : 0) + (hasStaffed(p, 'bld_wharf') ? 1.5 : 0) - (held === 0 ? 1.2 : 0);
          } else if (role === 'role_prospector') {
            s = 1.5 + (p.doubloons < 4 ? 1.6 : 0) + state.roles[role].doubloons * 0.5;
          }
          s += state.roles[role].doubloons * (level >= 3 ? 0.55 : 0.4);
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = role;
          }
        }
        action = { type: 'SELECT_ROLE', role: best || inPlay[0] };
        break;
      }
      case 'SETTLER_HACIENDA': {
        const free = ISLAND_SPACES - islandFilled(p);
        let draw = false;
        if (free >= 2) draw = true;
        else if (free === 1) {
          const raw = rawProductionFor(p);
          for (const g of GOOD_IDS) {
            const t = PLANT_OF_GOOD[g];
            if ((p.island.plantations[t] || 0) > (p.staffed.plantations[t] || 0) && raw[g] > 0) {
              draw = true;
              break;
            }
          }
        }
        action = { type: 'SETTLER_HACIENDA', draw };
        break;
      }
      case 'SETTLER_PICK': {
        const opts = settlerPickOptions(state, p);
        let best: IslandTileId | null = null;
        let bestScore = -1e9;
        for (const t of opts) {
          let s = 0;
          if (t === 'plant_corn') {
            const unstaffed = (p.island.plantations.plant_corn || 0) - (p.staffed.plantations.plant_corn || 0);
            s = p.island.plantations.plant_corn === 0 && unstaffed === 0 ? 7.4 : 4.2;
          } else if (t === 'quarry') {
            s = 6.2 + (p.doubloons >= 6 || p.buildings.length >= 1 ? 1.8 : 0);
            if (p.staffed.quarries + p.island.quarries >= 3) s = 4;
            if (p.island.quarries < 2 && p.doubloons >= 5) s += 0.8;
            if (p.buildings.length >= 3 && p.doubloons < 5) s -= 0.8;
          } else {
            const pt = t as PlantationId;
            const g = GOOD_OF_PLANT[pt];
            const owned = productionBuildingsOwned(p, g);
            const unstaffed = (p.island.plantations[pt] || 0) - (p.staffed.plantations[pt] || 0);
            if (owned) {
              let cols = 0;
              for (const bid of PRODUCTION_BUILDINGS_BY_GOOD[g]) {
                const b = ownedBuilding(p, bid);
                if (b && b.colonists) cols += b.colonists;
              }
              s = 6 + (cols - (p.staffed.plantations[pt] || 0)) + (unstaffed > 0 ? 0.8 : 0);
            } else if (unstaffed === 0) {
              s = 3 + (p.doubloons >= 3 ? 0.4 : 0);
            } else s = 2;
            if (level >= 3) s += opponentDenyPlantation(state, p, pt, g) * 1.5;
          }
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = t;
          }
        }
        action = { type: 'SETTLER_PICK', tile: best };
        break;
      }
      case 'MAYOR_TAKE': {
        action = { type: 'MAYOR_TAKE', take: state.colonistShip > 0 };
        break;
      }
      case 'MAYOR_PLACE': {
        action = suggestMayorPlacement(state, p);
        break;
      }
      case 'BUILDER': {
        const list = buildableList(state, p);
        if (!list.length) {
          action = { type: 'BUILDER_PASS' };
          break;
        }
        let best: BuildableItem | null = null;
        let bestNet = -1e9;
        let allLow = true;
        const costWeight = 0.2;
        for (const item of list) {
          const val = builderValueSmart(state, p, item.buildingId, level);
          const net = val - item.cost * costWeight;
          if (p.doubloons - item.cost >= 1 || val >= 4) allLow = false;
          if (net > bestNet + 1e-9) {
            bestNet = net;
            best = item;
          }
        }
        const minNet = 0.1;
        if (allLow || bestNet <= minNet || !best) action = { type: 'BUILDER_PASS' };
        else action = { type: 'BUILDER_BUILD', buildingId: best.buildingId };
        break;
      }
      case 'CRAFTSMAN': {
        const rs = state.roleState as CraftsmanState;
        const opts = craftsmanOptions(state, rs, p);
        if (!opts.length) {
          action = { type: 'CRAFTSMAN_EXTRA', good: null };
          break;
        }
        opts.sort((a, b) => {
          const sa = GOOD_PRICE[a] + Math.min(4, state.goodsSupply[a] ?? 0) * 0.2;
          const sb = GOOD_PRICE[b] + Math.min(4, state.goodsSupply[b] ?? 0) * 0.2;
          return sb - sa || state.goodsSupply[a] - state.goodsSupply[b];
        });
        action = { type: 'CRAFTSMAN_EXTRA', good: opts[0] };
        break;
      }
      case 'TRADER': {
        const sl = sellableList(state, p);
        if (!sl.length) {
          action = { type: 'TRADER_SELL', good: null };
          break;
        }
        sl.sort((a, b) => b.price - a.price || GOOD_IDS.indexOf(a.good) - GOOD_IDS.indexOf(b.good));
        const top = sl[0];
        if (top.price === 0 && state.tradingHouse.length < 3) action = { type: 'TRADER_SELL', good: null };
        else action = { type: 'TRADER_SELL', good: top.good };
        break;
      }
      case 'CAPTAIN': {
        const loads = legalLoadOptions(state, p).slice();
        const oppHold = (good: GoodId): number => {
          let c = 0;
          for (const o of opponents) c += o.goods[good] ?? 0;
          return c;
        };
        loads.sort((a, b) => {
          if (b.vp !== a.vp) return b.vp - a.vp;
          if (level >= 3) {
            const d = oppHold(a.good) - oppHold(b.good);
            if (d !== 0) return d;
          }
          return (
            (b.kind === 'wharf' ? 1 : 0) - (a.kind === 'wharf' ? 1 : 0) ||
            b.count - a.count ||
            (a.shipIndex == null ? -1 : a.shipIndex) - (b.shipIndex == null ? -1 : b.shipIndex)
          );
        });
        const top = loads[0];
        if (!top) {
          action = firstValid();
          break;
        }
        if (top.kind === 'ship') action = { type: 'CAPTAIN_LOAD', good: top.good, shipIndex: top.shipIndex as number };
        else action = { type: 'CAPTAIN_WHARF', good: top.good };
        break;
      }
      case 'CAPTAIN_STORE': {
        action = suggestCaptainStore(state, p);
        break;
      }
      default:
        action = firstValid();
    }
  } catch (e) {
    action = firstValid();
  }
  if (!action) action = firstValid();
  return action as IslandAction;
}

export function pickBotAction(state: IslandState, actorId: string): IslandAction {
  const difficulty: Difficulty = state.config?.difficulty ?? 'normal';
  if (difficulty === 'easy') return pickBotActionEasy(state, actorId);
  return pickBotActionSmart(state, actorId, difficulty);
}

/* ==========================================================================
 * checkInvariants (12 conservation / consistency rules; tests run after every step)
 * ========================================================================== */

export function checkInvariants(state: IslandState): string[] {
  const errs: string[] = [];
  const n = state.players.length;
  const rules = PLAYER_COUNT_RULES[n];
  if (!rules) return ['bad player count'];
  // 1 goods
  for (const g of GOOD_IDS) {
    let total = state.goodsSupply[g] || 0;
    total += state.tradingHouse.filter((x) => x === g).length;
    for (const s of state.ships) if (s.kind === g) total += s.count;
    for (const p of state.players) total += p.goods[g] || 0;
    if (total !== rules.goodsSupply[g]) errs.push(`goods conservation ${g}: ${total} != ${rules.goodsSupply[g]}`);
  }
  // 2 colonists
  let colTotal = state.colonistSupply + state.colonistShip;
  for (const p of state.players) colTotal += totalColonists(p);
  if (colTotal !== rules.colonistSupply + n) errs.push(`colonist conservation: ${colTotal} != ${rules.colonistSupply + n}`);
  // 3 plantations / quarry
  for (const t of PLANTATION_IDS) {
    let total =
      state.plantationDeck.filter((x) => x === t).length +
      state.plantationDiscard.filter((x) => x === t).length +
      state.faceup.filter((x) => x === t).length;
    for (const p of state.players) total += p.island.plantations[t] || 0;
    if (total !== rules.plantationCounts[t]) errs.push(`plantation conservation ${t}: ${total} != ${rules.plantationCounts[t]}`);
  }
  let qTotal = state.quarrySupply;
  for (const p of state.players) qTotal += p.island.quarries;
  if (qTotal !== rules.quarryCount) errs.push(`quarry conservation: ${qTotal} != ${rules.quarryCount}`);
  // 4 VP
  let vpSum = 0;
  for (const p of state.players) vpSum += p.vp;
  if (state.vpPool > 0) {
    if (state.vpPool + vpSum !== rules.vpPool) errs.push(`vp conservation: pool ${state.vpPool} + players ${vpSum} != ${rules.vpPool}`);
  } else if (vpSum < rules.vpPool) errs.push(`vp accounting after pool empty: ${vpSum} < ${rules.vpPool}`);
  if (state.vpPool < 0) errs.push('vpPool negative');
  // 5 buildings
  for (const id of BUILDING_IDS) {
    let owners = 0;
    for (const p of state.players) {
      const mine = p.buildings.filter((b) => b.id === id).length;
      owners += mine;
      if (mine > MAX_PER_BUILDING) errs.push(`duplicate building ${id} player ${p.id}`);
    }
    const expected = buildingSupplyCount(id, n);
    if ((state.buildingSupply[id] || 0) + owners !== expected) {
      errs.push(`building conservation ${id}: ${(state.buildingSupply[id] || 0) + owners} != ${expected}`);
    }
  }
  for (const p of state.players) {
    let spaces = 0;
    for (const b of p.buildings) {
      const def = BUILDINGS[b.id];
      if (!def) {
        errs.push(`unknown building ${b.id}`);
        continue;
      }
      spaces += def.spaces;
      if (b.colonists < 0 || b.colonists > def.cap) errs.push(`building colonists out of range ${p.id} ${b.id}`);
    }
    if (spaces !== p.citySpacesUsed) errs.push(`citySpacesUsed mismatch ${p.id}: ${p.citySpacesUsed} != ${spaces}`);
    if (p.citySpacesUsed > CITY_SPACES) errs.push(`citySpacesUsed > 12 ${p.id}`);
    // 6 island
    for (const t of PLANTATION_IDS) {
      const s = p.staffed.plantations[t] || 0;
      if (s < 0 || s > (p.island.plantations[t] || 0)) errs.push(`staffed plantations out of range ${p.id} ${t}`);
    }
    if (p.staffed.quarries < 0 || p.staffed.quarries > p.island.quarries) errs.push(`staffed quarries out of range ${p.id}`);
    if (islandFilled(p) > ISLAND_SPACES) errs.push(`islandFilled > 12 ${p.id}`);
    if (p.sanJuan < 0) errs.push(`sanJuan negative ${p.id}`);
    const fill =
      PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) +
      p.staffed.quarries +
      p.buildings.reduce((a, b) => a + b.colonists, 0) +
      p.sanJuan;
    if (fill !== totalColonists(p)) errs.push(`totalColonists mismatch ${p.id}`);
  }
  // 7 roles
  const quota = rules.roleQuota;
  let picksSum = 0;
  for (const p of state.players) {
    const pk = state.picksThisRound[p.id] || 0;
    if (pk < 0 || pk > quota) errs.push(`picksThisRound out of range ${p.id}: ${pk}`);
    picksSum += pk;
  }
  let selectedCount = 0;
  for (const r of ROLE_IDS) {
    const card = state.roles[r];
    if (card.selectedBy !== null) {
      selectedCount += 1;
      if (card.doubloons !== 0) errs.push(`selected role has coins ${r}`);
    }
    if (!rules.roleTypesInPlay.includes(r)) {
      if (card.doubloons !== 0 || card.selectedBy !== null) errs.push(`inactive role not idle ${r}`);
    }
  }
  if (selectedCount !== picksSum) errs.push(`role picks mismatch: selected ${selectedCount} != picks ${picksSum}`);
  if (state.phase === 'ROLE_SELECT' && state.activeSeat !== null) {
    const pid = state.players[state.activeSeat].id;
    if ((state.picksThisRound[pid] || 0) >= quota) errs.push('ROLE_SELECT active player already at quota');
  }
  // 8 active player / GAME_OVER
  if (state.phase !== 'GAME_OVER') {
    if (state.activeSeat === null || state.activeSeat < 0 || state.activeSeat >= n) errs.push('activeSeat invalid');
    if (state.rankings) errs.push('rankings before GAME_OVER');
  } else {
    if (state.activeSeat !== null) errs.push('activeSeat not null at GAME_OVER');
    if (!state.rankings) errs.push('rankings missing at GAME_OVER');
    if (!state.endTriggered) errs.push('GAME_OVER without endTriggered');
  }
  // 9 ships
  if (state.ships.length !== rules.shipCapacities.length) errs.push('ship count mismatch');
  const shipKinds: Record<string, boolean> = {};
  state.ships.forEach((s, i) => {
    if (s.count < 0 || s.count > s.capacity) errs.push(`ship count out of range ${i}`);
    if ((s.kind === null) !== (s.count === 0)) errs.push(`ship kind/count mismatch ${i}`);
    if (s.kind !== null) {
      if (shipKinds[s.kind]) errs.push(`good ${s.kind} on multiple ships`);
      shipKinds[s.kind] = true;
    }
  });
  // 10 trading house
  if (state.tradingHouse.length > TRADING_HOUSE_CAPACITY) errs.push('tradingHouse > 4');
  // 11 endTriggered / reasons
  const seen: Record<string, boolean> = {};
  for (const r of state.endReasons) {
    if (seen[r]) errs.push(`duplicate endReason ${r}`);
    seen[r] = true;
  }
  if (state.endTriggered && state.endReasons.length === 0) errs.push('endTriggered without reason');
  // 12 actionSeq
  if (typeof state.actionSeq !== 'number' || state.actionSeq < 0) errs.push('actionSeq invalid');
  return errs;
}

/* ==========================================================================
 * plugin
 * ========================================================================== */

function getTurnInfo(state: IslandState): TurnInfo {
  return {
    round: state.round,
    phase: state.phase,
    activePlayerIds: state.activeSeat === null ? [] : [state.players[state.activeSeat].id],
  };
}

function checkGameEnd(state: IslandState): GameEndResult {
  if (state.phase !== 'GAME_OVER') return { ended: false };
  return { ended: true, rankings: state.rankings || buildRankings(state) };
}

const plugin: GamePlugin<IslandState, IslandAction, IslandConfig, IslandPlayerView> = {
  meta: {
    id: GAME_ID,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    defaultSkinId: DEFAULT_SKIN_ID,
    defaultConfig: { ...DEFAULT_CONFIG },
    configOptions: { turnTimeoutSeconds: TURN_TIMEOUT_OPTIONS, difficulty: VALID_DIFFICULTIES },
  },
  normalizeConfig,
  setup,
  getTurnInfo,
  getValidActions,
  applyAction,
  getPlayerView,
  checkGameEnd,
  pickBotAction,
};

export { plugin as islandCorePlugin };

export const islandCoreInternals = {
  buildRankings,
  scorePlayer,
  buildableList,
  buildCostFields,
  legalLoadOptions,
  sellableList,
  traderPrice,
  suggestMayorPlacement,
  suggestCaptainStore,
  settlerPickOptions,
  rawProductionFor,
  islandFilled,
  totalColonists,
  totalCircles,
  keepAllPossible,
  warehouseSlots,
  goodsCount,
  hasStaffed,
  getHints,
  emptyHints,
  checkInvariants,
  normalizeConfig,
};


