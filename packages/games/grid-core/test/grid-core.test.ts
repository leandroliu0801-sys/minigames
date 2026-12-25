import { describe, expect, it } from 'vitest';
import { GameRuntime } from '@boardgame/engine-core';
import {
  ALL_CITIES,
  ALL_LINKS,
  ALL_PLANTS,
  ALL_REGIONS,
  FUEL_IDS,
  HOUSE_COST,
  INITIAL_FUEL_MARKET,
  INITIAL_FUEL_SUPPLY,
  INITIAL_MARKET,
  PAYMENT_TABLE,
  PLANT_BY_NUMBER,
  PLAYER_COUNT_RULES,
  REGION_ADJACENCY,
  RESTOCK,
  activePlayerId,
  buyCost,
  cityCount,
  computeRankings,
  currentMarket,
  futureMarket,
  gridCoreInternals,
  gridCorePlugin,
  isSingleRowMarket,
  isStorageFeasible,
  isValidRegionSelection,
  maxPowerable,
  normalizeConfig,
  pickRegions,
  unitPrice,
  type CityId,
  type FuelId,
  type GridAction,
  type GridEvent,
  type GridPlayerView,
  type GridState,
  type RegionId,
} from '@boardgame/grid-core';

// ---------------------------------------------------------------------------
// 测试辅助
// ---------------------------------------------------------------------------
function mkState(n: number, seed = 'seed-1'): GridState {
  return gridCorePlugin.setup({
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i })),
    config: normalizeConfig({}),
    rngSeed: seed,
  });
}

function clone<T>(x: T): T {
  return structuredClone(x);
}

function act(state: GridState, pid: string, action: GridAction) {
  return gridCorePlugin.applyAction(state, pid, action);
}

function must(state: GridState, pid: string, action: GridAction) {
  const r = act(state, pid, action);
  expect(r.valid, `action ${action.type} rejected: ${r.errorCode}`).toBe(true);
  return { state: r.nextState as GridState, events: (r.events ?? []) as GridEvent[] };
}

function eventsOfType<T extends GridEvent['type']>(events: GridEvent[], type: T): Array<Extract<GridEvent, { type: T }>> {
  return events.filter((e) => e.type === type) as Array<Extract<GridEvent, { type: T }>>;
}

function giveCities(state: GridState, pid: string, cities: CityId[]): void {
  for (const c of cities) state.cities[c].houses.push(pid);
}

function setRegions(state: GridState, regions: RegionId[]): void {
  state.regionsInPlay = regions.slice();
}

/** 让对局快速进入指定阶段（直接改写状态字段，仅用于单测构造场景） */
function toPhase(state: GridState, phase: GridState['phase'], activeIndex = -1): void {
  state.phase = phase;
  state.activeIndex = activeIndex;
  state.phase2.cursor = null;
  state.phase2.auction = null;
}

const P1 = 'p1';
const P2 = 'p2';
const P3 = 'p3';
const P4 = 'p4';

// ---------------------------------------------------------------------------
// 附录 G：数据校验摘要
// ---------------------------------------------------------------------------
describe('data integrity (appendix G)', () => {
  it('42 plants with expected number set and kind stats', () => {
    expect(ALL_PLANTS).toHaveLength(42);
    const nums = ALL_PLANTS.map((p) => p.number).sort((a, b) => a - b);
    const expected = [...Array.from({ length: 38 }, (_, i) => i + 3), 42, 44, 46, 50];
    expect(nums).toEqual(expected);
    const stats: Record<string, number> = {};
    for (const p of ALL_PLANTS) {
      stats[p.kind] = (stats[p.kind] ?? 0) + 1;
      expect(p.storage).toBe(p.kind === 'eco' ? 0 : p.fuelCost * 2);
    }
    expect(stats).toEqual({ fuel_1: 9, fuel_2: 8, fuel_3: 6, fuel_4: 6, hybrid: 5, eco: 8 });
    expect(PLANT_BY_NUMBER[13]).toMatchObject({ kind: 'eco', fuelCost: 0, capacity: 1, storage: 0 });
  });

  it('42 cities in 6 regions x 7, 87 links, 3 zero-cost links, 9 adjacency pairs', () => {
    expect(ALL_CITIES).toHaveLength(42);
    for (const r of ALL_REGIONS) expect(ALL_CITIES.filter((c) => c.region === r)).toHaveLength(7);
    expect(ALL_LINKS).toHaveLength(87);
    expect(ALL_LINKS.filter((l) => l.cost === 0).map((l) => `${l.a}-${l.b}`).sort()).toEqual([
      'city_05-city_07',
      'city_33-city_34',
      'city_39-city_40',
    ]);
    let pairs = 0;
    for (const r of ALL_REGIONS) {
      for (const nb of REGION_ADJACENCY[r]) {
        if (r < nb) pairs += 1;
      }
    }
    expect(pairs).toBe(9);
    // Miami (city_42) degree 1
    expect(ALL_LINKS.filter((l) => l.a === 'city_42' || l.b === 'city_42')).toHaveLength(1);
    // adjacency symmetric
    for (const r of ALL_REGIONS) {
      for (const nb of REGION_ADJACENCY[r]) expect(REGION_ADJACENCY[nb]).toContain(r);
    }
    // every link connects valid distinct cities
    for (const l of ALL_LINKS) {
      expect(l.a).not.toBe(l.b);
      expect(ALL_CITIES.some((c) => c.id === l.a)).toBe(true);
      expect(ALL_CITIES.some((c) => c.id === l.b)).toBe(true);
    }
  });

  it('tables: payment / player-count rules / restock / house cost', () => {
    expect(PAYMENT_TABLE).toHaveLength(21);
    expect(PAYMENT_TABLE[0]).toBe(10);
    expect(PAYMENT_TABLE[20]).toBe(150);
    expect(PAYMENT_TABLE[10]).toBe(105);
    expect(PLAYER_COUNT_RULES).toEqual({
      2: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 4, step2Cities: 10, endCities: 21 },
      3: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 3, step2Cities: 7, endCities: 17 },
      4: { regionsInPlay: 4, plantsToRemove: 4, maxPlants: 3, step2Cities: 7, endCities: 17 },
    });
    expect(RESTOCK).toEqual({
      2: { 1: [3, 2, 1, 1], 2: [4, 2, 2, 1], 3: [3, 4, 3, 1] },
      3: { 1: [4, 2, 1, 1], 2: [5, 3, 2, 1], 3: [3, 4, 3, 1] },
      4: { 1: [5, 3, 2, 1], 2: [6, 4, 3, 2], 3: [4, 5, 4, 2] },
    });
    expect(HOUSE_COST).toEqual([10, 15, 20]);
    expect(INITIAL_MARKET).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(INITIAL_FUEL_MARKET).toEqual({ fuel_1: 24, fuel_2: 18, fuel_3: 6, fuel_4: 2 });
    expect(INITIAL_FUEL_SUPPLY).toEqual({ fuel_1: 0, fuel_2: 6, fuel_3: 18, fuel_4: 10 });
  });
});

// ---------------------------------------------------------------------------
// §9 规则边界用例
// ---------------------------------------------------------------------------
describe('case 1-3: setup', () => {
  it('case 1: 2/3/4 players setup invariants', () => {
    for (const n of [2, 3, 4]) {
      const s = mkState(n, `setup-${n}`);
      const rule = PLAYER_COUNT_RULES[n];
      expect(s.regionsInPlay).toHaveLength(rule.regionsInPlay);
      const inPlayCities = ALL_CITIES.filter((c) => s.regionsInPlay.includes(c.region));
      expect(inPlayCities).toHaveLength(rule.regionsInPlay * 7);
      expect(s.deck.length).toBe(n === 4 ? 30 : 26);
      expect(s.deck[0]).toBe(13);
      expect(s.market).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
      expect(s.deck.filter((x) => s.market.includes(x))).toEqual([]);
      expect(new Set(s.deck).size).toBe(s.deck.length);
      expect(s.phase).toBe('AUCTION');
      expect(s.round).toBe(1);
      expect(s.step).toBe(1);
      expect(s.step3Pending).toBe(false);
      expect(s.step3CardInMarket).toBe(false);
      expect(s.players).toHaveLength(n);
      for (const p of s.players) {
        expect(p.money).toBe(50);
        expect(p.plants).toEqual([]);
        expect(p.fuel).toEqual({ fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 });
      }
      expect(s.order.slice().sort()).toEqual(s.players.map((p) => p.id).sort());
      expect(Object.keys(s.cities)).toHaveLength(42);
      for (const cid of Object.keys(s.cities)) expect(s.cities[cid as CityId].houses).toEqual([]);
      // 2/3/4 人牌堆 + 市场 + 移出 = 42
      const removed = 42 - 8 - s.deck.length;
      expect(removed).toBe(rule.plantsToRemove);
      expect(gridCoreInternals.variantOf(s)).toEqual(rule);
    }
  });

  it('case 1b: same seed reproduces identical setup', () => {
    const a = mkState(3, 'repro');
    const b = mkState(3, 'repro');
    expect(a).toEqual(b);
    const c = mkState(3, 'other');
    expect(JSON.stringify(a.deck)).not.toBe(JSON.stringify(c.deck));
  });

  it('case 2: initial fuel market, supply and prices', () => {
    const s = mkState(2);
    expect(s.fuelMarket).toEqual({ fuel_1: 24, fuel_2: 18, fuel_3: 6, fuel_4: 2 });
    expect(s.fuelSupply).toEqual({ fuel_1: 0, fuel_2: 6, fuel_3: 18, fuel_4: 10 });
    const view = gridCorePlugin.getPlayerView(s, P1);
    expect(view.fuelPrices).toEqual({ fuel_1: 1, fuel_2: 3, fuel_3: 7, fuel_4: 14 });
    for (const f of FUEL_IDS) expect(s.fuelMarket[f] + s.fuelSupply[f]).toBe(f === 'fuel_4' ? 12 : 24);
  });

  it('case 3: initial market and current market', () => {
    const s = mkState(3);
    expect(s.market).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(currentMarket(s)).toEqual([3, 4, 5, 6]);
    expect(futureMarket(s)).toEqual([7, 8, 9, 10]);
    expect(isSingleRowMarket(s)).toBe(false);
  });
});

describe('case 4: region picking connectivity', () => {
  it('2/3/4 players x 100 seeds: connected, unique, in-play only buildable', () => {
    const connected = (regions: RegionId[]): boolean => {
      const seen = new Set<RegionId>([regions[0]]);
      const stack = [regions[0]];
      while (stack.length) {
        const cur = stack.pop() as RegionId;
        for (const nb of REGION_ADJACENCY[cur]) {
          if (regions.includes(nb) && !seen.has(nb)) {
            seen.add(nb);
            stack.push(nb);
          }
        }
      }
      return seen.size === regions.length;
    };
    for (const n of [2, 3, 4]) {
      const want = PLAYER_COUNT_RULES[n].regionsInPlay;
      for (let i = 0; i < 100; i += 1) {
        const picked = pickRegions(want, `region-${n}-${i}`);
        expect(picked).toHaveLength(want);
        expect(new Set(picked).size).toBe(want);
        expect(connected(picked)).toBe(true);
      }
    }
    // 未入选区域不可建造、不可作连接中转
    const s = mkState(3, 'r-test');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    const outCity = ALL_CITIES.find((c) => !s.regionsInPlay.includes(c.region))!.id;
    toPhase(s, 'BUILD', 0);
    s.order = [P1, P2, P3];
    s.activeIndex = 0;
    const r = act(s, P1, { type: 'BUILD_CITY', cityId: outCity });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('REGION_NOT_IN_PLAY');
    // 连接不可穿未入选区域：San Francisco (region_2) 到 Salt Lake City (region_2) 若仅 region_1 在玩不可达
    const s2 = mkState(3, 'r-test-2');
    setRegions(s2, ['region_1']);
    s2.order = [P1, P2, P3];
    toPhase(s2, 'BUILD', 0);
    giveCities(s2, P1, ['city_07']);
    const view = gridCorePlugin.getPlayerView(s2, P1);
    expect(view.hints.buildable['city_08' as CityId]).toBeUndefined();
    expect(view.hints.buildable['city_05' as CityId]).toBeDefined();
  });
});

describe('case 5-11: auction', () => {
  it('case 5: first round cannot pass nomination', () => {
    const s = mkState(3, 'auc-5');
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    const r = act(s, P1, { type: 'AUCTION_PASS' });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('FIRST_ROUND_MUST_BID');
    const actions = gridCorePlugin.getValidActions(s, P1);
    expect(actions.some((a) => a.type === 'AUCTION_PASS')).toBe(false);
    expect(actions.filter((a) => a.type === 'NOMINATE').map((a) => a.action)).toEqual([
      { type: 'NOMINATE', plantNumber: 3, bid: 3 },
      { type: 'NOMINATE', plantNumber: 4, bid: 4 },
      { type: 'NOMINATE', plantNumber: 5, bid: 5 },
      { type: 'NOMINATE', plantNumber: 6, bid: 6 },
    ]);
    // 防御性跳过：唯一候选现金低于最低电厂 → 自动放弃避免死锁
    const d = clone(s);
    d.players[0].money = 1;
    d.phase2.cursor = P1;
    const evs: GridEvent[] = [];
    gridCoreInternals.resolveCursorDefense(d, evs);
    expect(d.phase2.optedOut).toContain(P1);
    expect(d.phase2.cursor).toBe(P2);
    expect(evs.some((e) => e.type === 'AUCTION_PASS')).toBe(true);
  });

  it('case 6: nomination validation', () => {
    const s = mkState(3, 'auc-6');
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    expect(act(s, P1, { type: 'NOMINATE', plantNumber: 7, bid: 7 }).errorCode).toBe('PLANT_NOT_IN_MARKET');
    expect(act(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 2 }).errorCode).toBe('BID_TOO_LOW');
    expect(act(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 51 }).errorCode).toBe('NOT_ENOUGH_MONEY');
    expect(act(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3.5 }).errorCode).toBe('BID_TOO_LOW');
    expect(act(s, P2, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).errorCode).toBe('NOT_YOUR_TURN');
  });

  it('case 7: solo nominator wins immediately at opening bid', () => {
    const s = mkState(3, 'auc-7');
    s.order = [P1, P2, P3];
    s.phase2.bought = [P2, P3];
    s.phase2.cursor = P1;
    const { state, events } = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 4 });
    expect(eventsOfType(events, 'AUCTION_START')[0]).toMatchObject({ actorId: P1, plantNumber: 3, bid: 4 });
    expect(eventsOfType(events, 'PLANT_WON')[0]).toMatchObject({ actorId: P1, plantNumber: 3, price: 4 });
    expect(state.players[0].money).toBe(46);
    expect(state.players[0].plants).toEqual([3]);
    expect(state.market).not.toContain(3);
    expect(state.market).toHaveLength(8);
    expect(eventsOfType(events, 'PLANT_ADDED')).toHaveLength(1);
    expect(state.phase).toBe('BUY_FUEL');
    expect(state.activeIndex).toBe(2);
  });

  it('case 8: bid ring and win', () => {
    const s = mkState(3, 'auc-8');
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    const r1 = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 });
    let st = r1.state;
    expect(st.phase2.auction?.currentBidder).toBe(P2);
    expect(activePlayerId(st)).toBe(P2);
    expect(act(st, P2, { type: 'BID', amount: 3 }).errorCode).toBe('BID_TOO_LOW');
    expect(act(st, P2, { type: 'BID', amount: 51 }).errorCode).toBe('NOT_ENOUGH_MONEY');
    const r2 = must(st, P2, { type: 'BID', amount: 4 });
    st = r2.state;
    expect(activePlayerId(st)).toBe(P3);
    const r3 = must(st, P3, { type: 'BID', amount: 5 });
    st = r3.state;
    expect(activePlayerId(st)).toBe(P1);
    const r4 = must(st, P1, { type: 'BID_PASS' });
    st = r4.state;
    expect(eventsOfType(r4.events, 'BID_PASS')[0]).toMatchObject({ actorId: P1, plantNumber: 3 });
    expect(st.phase2.auction?.ring).toEqual([P2, P3]);
    expect(activePlayerId(st)).toBe(P2);
    // P1 已退出本场，不能再出价
    expect(act(st, P1, { type: 'BID', amount: 6 }).errorCode).toBe('NOT_YOUR_TURN');
    const r5 = must(st, P2, { type: 'BID', amount: 6 });
    st = r5.state;
    expect(activePlayerId(st)).toBe(P3);
    const r6 = must(st, P3, { type: 'BID_PASS' });
    st = r6.state;
    expect(eventsOfType(r6.events, 'PLANT_WON')[0]).toMatchObject({ actorId: P2, plantNumber: 3, price: 6 });
    expect(st.players[1].money).toBe(44);
    expect(st.players[1].plants).toEqual([3]);
    expect(st.phase2.bought).toEqual([P2]);
    // 赢家非提名者 → 提名者 P1 仍有资格
    expect(st.phase).toBe('AUCTION');
    expect(st.phase2.cursor).toBe(P1);
  });

  it('case 9: outbid then re-bid / pass', () => {
    const s = mkState(2, 'auc-9');
    s.order = [P1, P2];
    s.phase2.cursor = P1;
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID', amount: 4 }).state;
    expect(activePlayerId(st)).toBe(P1);
    st = must(st, P1, { type: 'BID', amount: 5 }).state;
    expect(st.phase2.auction?.highestBid).toBe(5);
    expect(activePlayerId(st)).toBe(P2);
    const r = must(st, P2, { type: 'BID_PASS' });
    expect(eventsOfType(r.events, 'PLANT_WON')[0]).toMatchObject({ actorId: P1, plantNumber: 3, price: 5 });
    expect(r.state.players[0].money).toBe(45);
    // 另一个分支：A 放弃则 B 成交
    let st2 = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st2 = must(st2, P2, { type: 'BID', amount: 4 }).state;
    const r2 = must(st2, P1, { type: 'BID_PASS' });
    expect(eventsOfType(r2.events, 'PLANT_WON')[0]).toMatchObject({ actorId: P2, price: 4 });
  });

  it('case 10: non-nominator wins, nominator continues', () => {
    const s = mkState(3, 'auc-10');
    s.round = 2;
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID', amount: 4 }).state;
    st = must(st, P3, { type: 'BID_PASS' }).state;
    st = must(st, P1, { type: 'BID_PASS' }).state;
    expect(st.phase).toBe('AUCTION');
    expect(st.phase2.cursor).toBe(P1);
    expect(st.phase2.auction).toBeNull();
    // 提名者可以再次提名
    const r = must(st, P1, { type: 'NOMINATE', plantNumber: 4, bid: 4 });
    expect(r.events[0]).toMatchObject({ type: 'AUCTION_START', actorId: P1, plantNumber: 4 });
    // 也可以放弃提名（第 2 回合起）
    const pass = must(st, P1, { type: 'AUCTION_PASS' });
    expect(pass.state.phase2.optedOut).toContain(P1);
    expect(pass.state.phase2.cursor).toBe(P3);
  });

  it('case 11: each player buys at most one plant per round', () => {
    const s = mkState(3, 'auc-11');
    s.round = 2;
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    // P1 提名，P2 加价，P1 放弃 → P2 买到
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID', amount: 4 }).state;
    st = must(st, P3, { type: 'BID_PASS' }).state;
    st = must(st, P1, { type: 'BID_PASS' }).state;
    expect(st.phase2.bought).toEqual([P2]);
    // 提名者 P1 仍可提名；环中不再有 P2
    const r = must(st, P1, { type: 'NOMINATE', plantNumber: 4, bid: 4 });
    expect(r.state.phase2.auction?.ring).toEqual([P1, P3]);
    expect(r.state.phase2.auction?.currentBidder).toBe(P3);
  });

  it('case 12: round 2+ nobody buys → lowest removed and replaced', () => {
    const s = mkState(3, 'auc-12');
    s.round = 2;
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    let st = must(s, P1, { type: 'AUCTION_PASS' }).state;
    st = must(st, P2, { type: 'AUCTION_PASS' }).state;
    const r = must(st, P3, { type: 'AUCTION_PASS' });
    const removed = eventsOfType(r.events, 'PLANT_REMOVED');
    expect(removed[0]).toMatchObject({ plantNumber: 3, reason: 'no_purchase' });
    expect(eventsOfType(r.events, 'PLANT_ADDED')).toHaveLength(1);
    expect(r.state.market).not.toContain(3);
    expect(r.state.market).toHaveLength(8);
    expect(r.state.phase).toBe('BUY_FUEL');
    expect(r.state.phase2.anyBought).toBe(false);
  });
});

describe('case 13-14: over-buy, discard plant & fuel', () => {
  it('case 13-14: 4th plant → AUCTION_DISCARD → DISCARD_FUEL → back to AUCTION', () => {
    const s = mkState(3, 'auc-13');
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    const p1 = s.players[0];
    p1.plants = [11, 12, 20]; // uranium1(storage2), hybrid2(storage4), coal3(storage6)
    p1.fuel = { fuel_1: 5, fuel_2: 4, fuel_3: 0, fuel_4: 0 };
    p1.money = 100;
    expect(isStorageFeasible(p1.plants, p1.fuel)).toBe(true);
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID_PASS' }).state;
    st = must(st, P3, { type: 'BID_PASS' }).state;
    // 成交 → 第 4 座 → AUCTION_DISCARD
    expect(st.phase).toBe('AUCTION_DISCARD');
    expect(st.pendingDiscardPlant).toEqual({ playerId: P1, newPlantNumber: 3 });
    expect(activePlayerId(st)).toBe(P1);
    // 弃置新买的电厂非法
    expect(act(st, P1, { type: 'DISCARD_PLANT', plantNumber: 3 }).errorCode).toBe('CANNOT_DISCARD_NEW_PLANT');
    expect(act(st, P1, { type: 'DISCARD_PLANT', plantNumber: 14 }).errorCode).toBe('PLANT_NOT_OWNED');
    expect(act(st, P2, { type: 'DISCARD_PLANT', plantNumber: 11 }).errorCode).toBe('NOT_YOUR_TURN');
    // 弃置 20（煤 6）→ 煤上限只剩 4 < 5 → 进入 DISCARD_FUEL
    const r1 = must(st, P1, { type: 'DISCARD_PLANT', plantNumber: 20 });
    st = r1.state;
    expect(eventsOfType(r1.events, 'PLANT_DISCARDED')[0]).toMatchObject({ actorId: P1, plantNumber: 20 });
    expect(st.phase).toBe('DISCARD_FUEL');
    expect(st.pendingDiscardFuel).toEqual({ playerId: P1 });
    expect(st.players[0].plants).toEqual([3, 11, 12]);
    // 弃置的电厂永久移出游戏
    expect(st.market).not.toContain(20);
    expect(st.deck).not.toContain(20);
    expect(st.step3Stash).not.toContain(20);
    // 退回数量非法
    expect(act(st, P1, { type: 'DISCARD_FUEL', fuel: { fuel_1: 6 } }).errorCode).toBe('FUEL_NOT_OWNED');
    expect(act(st, P1, { type: 'DISCARD_FUEL', fuel: {} }).errorCode).toBe('NO_FUEL_DISCARDED');
    const supplyBefore = st.fuelSupply.fuel_1;
    const marketBefore = st.fuelMarket.fuel_1;
    // 退 1 个煤 → 煤 4 ≤ 4 可行 → 回到 AUCTION
    const r3 = must(st, P1, { type: 'DISCARD_FUEL', fuel: { fuel_1: 1 } });
    st = r3.state;
    expect(eventsOfType(r3.events, 'FUEL_DISCARDED')[0]).toMatchObject({ actorId: P1, fuel: { fuel_1: 1 } });
    expect(st.phase).toBe('AUCTION');
    expect(st.pendingDiscardFuel).toBeNull();
    expect(st.players[0].fuel.fuel_1).toBe(4);
    expect(st.fuelSupply.fuel_1).toBe(supplyBefore + 1);
    expect(st.fuelMarket.fuel_1).toBe(marketBefore);
    expect(st.phase2.bought).toEqual([P1]);
    expect(st.phase2.cursor).toBe(P2);
    // 退料进入供应堆而非市场
    expect(st.players[0].money).toBe(97);
  });
});

describe('case 15-18: fuel market', () => {
  it('case 15: merged pool storage limits', () => {
    expect(isStorageFeasible([4], { fuel_1: 4, fuel_2: 0, fuel_3: 0, fuel_4: 0 })).toBe(true);
    expect(isStorageFeasible([4], { fuel_1: 0, fuel_2: 1, fuel_3: 0, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([5], { fuel_1: 2, fuel_2: 2, fuel_3: 0, fuel_4: 0 })).toBe(true);
    expect(isStorageFeasible([5], { fuel_1: 3, fuel_2: 2, fuel_3: 0, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([6], { fuel_1: 0, fuel_2: 0, fuel_3: 2, fuel_4: 0 })).toBe(true);
    expect(isStorageFeasible([6], { fuel_1: 0, fuel_2: 0, fuel_3: 3, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([11], { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 2 })).toBe(true);
    expect(isStorageFeasible([11], { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 3 })).toBe(false);
    expect(isStorageFeasible([13], { fuel_1: 1, fuel_2: 0, fuel_3: 0, fuel_4: 0 })).toBe(false);
    // 通过 applyAction 买油失败
    const s = mkState(2, 'fuel-15');
    s.order = [P1, P2];
    toPhase(s, 'BUY_FUEL', 1); // activeIndex 1 → P2
    s.order = [P1, P2];
    s.activeIndex = 1;
    s.players[1].plants = [4];
    s.players[1].fuel = { fuel_1: 4, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    expect(act(s, P2, { type: 'BUY_FUEL', fuel: 'fuel_2', count: 1 }).errorCode).toBe('STORAGE_EXCEEDED');
    // 混合电厂可存煤 + 油 ≤ 2×cost
    const s2 = clone(s);
    s2.players[1].plants = [5];
    s2.players[1].fuel = { fuel_1: 2, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    const r = must(s2, P2, { type: 'BUY_FUEL', fuel: 'fuel_2', count: 2 });
    expect(r.state.players[1].fuel).toMatchObject({ fuel_1: 2, fuel_2: 2 });
    expect(act(r.state, P2, { type: 'BUY_FUEL', fuel: 'fuel_2', count: 1 }).errorCode).toBe('STORAGE_EXCEEDED');
  });

  it('case 16: fuel price ladder', () => {
    expect(unitPrice('fuel_1', 24)).toBe(1);
    expect(unitPrice('fuel_1', 22)).toBe(1);
    expect(unitPrice('fuel_1', 21)).toBe(2);
    expect(unitPrice('fuel_1', 1)).toBe(8);
    expect(unitPrice('fuel_2', 18)).toBe(3);
    expect(unitPrice('fuel_3', 6)).toBe(7);
    expect(unitPrice('fuel_4', 2)).toBe(14);
    expect(unitPrice('fuel_4', 1)).toBe(16);
    expect(unitPrice('fuel_4', 12)).toBe(1);
    expect(buyCost('fuel_1', 24, 1)).toBe(1);
    expect(buyCost('fuel_1', 24, 3)).toBe(3);
    expect(buyCost('fuel_1', 24, 4)).toBe(5);
    expect(buyCost('fuel_4', 2, 2)).toBe(30);
    expect(buyCost('fuel_2', 18, 3)).toBe(9);
    // 存量不足
    const s = mkState(2, 'fuel-16');
    s.order = [P1, P2];
    s.phase = 'BUY_FUEL';
    s.activeIndex = 1;
    s.players[1].plants = [11];
    expect(act(s, P2, { type: 'BUY_FUEL', fuel: 'fuel_4', count: 3 }).errorCode).toBe('FUEL_NOT_AVAILABLE');
    expect(act(s, P2, { type: 'BUY_FUEL', fuel: 'fuel_4', count: 0 }).errorCode).toBe('INVALID_AMOUNT');
  });

  it('case 17: fuel purchase conservation', () => {
    const s = mkState(2, 'fuel-17');
    s.order = [P1, P2];
    s.phase = 'BUY_FUEL';
    s.activeIndex = 1;
    s.players[1].plants = [4, 6, 11];
    s.players[1].money = 40;
    const supplyBefore = { ...s.fuelSupply };
    const r = must(s, P2, { type: 'BUY_FUEL', fuel: 'fuel_1', count: 4 });
    expect(r.state.players[1].money).toBe(40 - 5);
    expect(r.state.fuelMarket.fuel_1).toBe(20);
    expect(r.state.players[1].fuel.fuel_1).toBe(4);
    expect(r.state.fuelSupply).toEqual(supplyBefore);
    expect(eventsOfType(r.events, 'FUEL_BOUGHT')[0]).toMatchObject({ actorId: P2, fuel: 'fuel_1', count: 4, cost: 5 });
    expect(act(r.state, P2, { type: 'BUY_FUEL', fuel: 'fuel_1', count: 1 }).errorCode).toBe('STORAGE_EXCEEDED');
  });

  it('case 18: phase 3 acts in reverse order then build resets pointer', () => {
    const s = mkState(3, 'fuel-18');
    s.order = [P1, P2, P3];
    s.phase2.anyBought = true;
    s.phase2.bought = [P1, P2, P3];
    // 直接走 endPhase2：所有人已买 → BUY_FUEL
    toPhase(s, 'AUCTION');
    s.phase2.cursor = null;
    // 触发 endPhase2 的合法入口：无候选人时 endPhase2 会被调用；这里用 round 2 无人买不可用，改为手工模拟
    // 用 AUCTION_PASS 让唯一未买者放弃不可行 → 用 applyAction 构造：P3 未买，P1/P2 已买，P3 放弃 → endPhase2
    const s2 = mkState(3, 'fuel-18b');
    s2.round = 2;
    s2.order = [P1, P2, P3];
    s2.phase2.bought = [P1, P2];
    s2.phase2.cursor = P3;
    const r = must(s2, P3, { type: 'AUCTION_PASS' });
    let st = r.state;
    expect(st.phase).toBe('BUY_FUEL');
    expect(st.activeIndex).toBe(2);
    expect(activePlayerId(st)).toBe(P3);
    st = must(st, P3, { type: 'END_BUY' }).state;
    expect(st.activeIndex).toBe(1);
    expect(activePlayerId(st)).toBe(P2);
    st = must(st, P2, { type: 'END_BUY' }).state;
    expect(activePlayerId(st)).toBe(P1);
    st = must(st, P1, { type: 'END_BUY' }).state;
    expect(st.phase).toBe('BUILD');
    expect(st.activeIndex).toBe(2);
    expect(activePlayerId(st)).toBe(P3);
  });
});

describe('case 19-23: building', () => {
  function buildState(seed = 'build'): GridState {
    const s = mkState(3, seed);
    setRegions(s, ['region_1', 'region_2', 'region_3', 'region_4']);
    s.order = [P1, P2, P3];
    s.phase = 'BUILD';
    s.activeIndex = 0;
    s.step = 1;
    for (const p of s.players) p.money = 100;
    return s;
  }

  it('case 19: opening network costs 10 anywhere in play; out-of-play illegal', () => {
    const s = buildState('build-19');
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' });
    expect(eventsOfType(r.events, 'CITY_BUILT')[0]).toMatchObject({
      actorId: P1,
      cityId: 'city_01',
      slot: 0,
      houseCost: 10,
      linkCost: 0,
      totalCost: 10,
    });
    expect(r.state.players[0].money).toBe(90);
    expect(r.state.cities.city_01.houses).toEqual([P1]);
    // 未入选区域
    const outCity = ALL_CITIES.find((c) => !s.regionsInPlay.includes(c.region))!.id;
    expect(act(s, P1, { type: 'BUILD_CITY', cityId: outCity }).errorCode).toBe('REGION_NOT_IN_PLAY');
  });

  it('case 20: link cost via shortest path, pass-through opponent cities, no pass-through out-of-play', () => {
    const s = buildState('build-20');
    setRegions(s, ['region_1', 'region_2', 'region_3', 'region_4']);
    giveCities(s, P1, ['city_07']); // Denver
    giveCities(s, P2, ['city_05']); // Cheyenne owned by opponent (0-cost edge Denver-Cheyenne)
    s.players[0].money = 200;
    const v = gridCorePlugin.getPlayerView(s, P1);
    // Step 1: Cheyenne 已被对手占满，不可再建
    expect(v.hints.buildable.city_05).toBeUndefined();
    // Seattle: Denver→Cheyenne(0)→Billings(9)→Seattle(9) = 18 (passes through opponent city)
    expect(v.hints.buildable.city_01).toMatchObject({ houseCost: 10, linkCost: 18, total: 28 });
    expect(v.hints.buildable.city_01?.path?.[0]).toBe('city_07');
    expect(v.hints.buildable.city_01?.path).toContain('city_05');
    // Billings: 9
    expect(v.hints.buildable.city_04?.linkCost).toBe(9);
    // Step 2 时可建 Cheyenne 第二座：连接 0，建筑位 15
    const sStep2 = clone(s);
    sStep2.step = 2;
    expect(gridCorePlugin.getPlayerView(sStep2, P1).hints.buildable.city_05).toMatchObject({
      houseCost: 15,
      linkCost: 0,
      total: 15,
      slot: 1,
      affordable: true,
    });
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_04' });
    expect(r.state.players[0].money).toBe(200 - 19);
    // 不可穿未入选区域：仅 region_1 在玩时，region_2 城市不可建
    const s2 = clone(s);
    setRegions(s2, ['region_1']);
    const v2 = gridCorePlugin.getPlayerView(s2, P1);
    expect(v2.hints.buildable.city_08).toBeUndefined();
  });

  it('case 21: house slot price & capacity by step', () => {
    // Step 1: only slot 0 (10), second player rejected
    const s = buildState('build-21');
    let st = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' }).state;
    expect(act(st, P1, { type: 'BUILD_CITY', cityId: 'city_01' }).errorCode).toBe('CITY_ALREADY_OWNED');
    // P2 same city: step 1 full
    st = clone(st);
    st.activeIndex = 1;
    expect(act(st, P2, { type: 'BUILD_CITY', cityId: 'city_01' }).errorCode).toBe('CITY_FULL');
    // Step 2: second slot 15
    const s2 = buildState('build-21b');
    s2.step = 2;
    giveCities(s2, P1, ['city_01']);
    s2.activeIndex = 1;
    const r2 = must(s2, P2, { type: 'BUILD_CITY', cityId: 'city_01' });
    expect(eventsOfType(r2.events, 'CITY_BUILT')[0]).toMatchObject({ slot: 1, houseCost: 15, linkCost: 0, totalCost: 15 });
    // Step 3: third slot 20, fourth rejected
    const s3 = buildState('build-21c');
    s3.step = 3;
    giveCities(s3, P1, ['city_01']);
    giveCities(s3, P2, ['city_01']);
    s3.activeIndex = 2;
    const r3 = must(s3, P3, { type: 'BUILD_CITY', cityId: 'city_01' });
    expect(eventsOfType(r3.events, 'CITY_BUILT')[0]).toMatchObject({ slot: 2, houseCost: 20, totalCost: 20 });
    // full at 3 houses
    const s4 = clone(r3.state);
    s4.activeIndex = 0;
    expect(act(s4, P1, { type: 'BUILD_CITY', cityId: 'city_01' }).errorCode).toBe('CITY_ALREADY_OWNED');
    const s5 = mkState(4, 'build-21d');
    setRegions(s5, ['region_1', 'region_2', 'region_3', 'region_4']);
    s5.order = [P1, P2, P3, P4];
    s5.phase = 'BUILD';
    s5.activeIndex = 0;
    s5.step = 3;
    s5.players[0].money = 100;
    s5.cities.city_02.houses = [P2, P3, P4];
    expect(act(s5, P1, { type: 'BUILD_CITY', cityId: 'city_02' }).errorCode).toBe('CITY_FULL');
  });

  it('case 22: insufficient cash rejected without state change', () => {
    const s = buildState('build-22');
    giveCities(s, P1, ['city_07']);
    s.players[0].money = 20;
    const before = clone(s);
    const r = act(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' }); // 10 + 18 = 28 > 20
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('NOT_ENOUGH_MONEY');
    expect(s).toEqual(before);
    // affordable: false in hints
    expect(gridCorePlugin.getPlayerView(s, P1).hints.buildable.city_01?.affordable).toBe(false);
  });

  it('case 23: obsolete plant chain after build', () => {
    const s = buildState('build-23');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    giveCities(s, P1, ['city_05', 'city_06', 'city_07']); // 3 cities
    s.players[0].money = 100;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' });
    const removed = eventsOfType(r.events, 'PLANT_REMOVED');
    expect(removed.map((e) => [e.plantNumber, e.reason])).toEqual([
      [3, 'obsolete'],
      [4, 'obsolete'],
    ]);
    const added = eventsOfType(r.events, 'PLANT_ADDED').map((e) => e.plantNumber);
    expect(added[0]).toBe(13);
    expect(r.state.market).not.toContain(3);
    expect(r.state.market).not.toContain(4);
    expect(r.state.market).toContain(13);
    expect(r.state.market[0]).toBeGreaterThan(4);
    expect(r.state.market).toHaveLength(8);
  });
});

describe('case 24-29: steps & step3 card', () => {
  it('case 24: step 2 triggers at end of phase 4, restock uses step 2 table, next round allows 2nd house', () => {
    const s = mkState(3, 'step-24');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    s.order = [P1, P2, P3];
    s.phase = 'BUILD';
    s.activeIndex = 0;
    s.step = 1;
    giveCities(s, P1, ['city_02', 'city_03', 'city_04', 'city_05', 'city_06', 'city_07']); // 6 cities
    s.players[0].money = 200;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    let st = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' }).state; // 7th city (link 3 + 10)
    expect(cityCount(st, P1)).toBe(7);
    expect(st.step).toBe(1);
    st = must(st, P1, { type: 'END_BUILD' }).state;
    expect(st.phase).toBe('BUREAUCRACY');
    expect(st.step).toBe(2);
    expect(st.market).not.toContain(3);
    expect(st.market).toHaveLength(8);
    // 阶段 5 用 Step 2 补充表
    const r2 = must(st, P1, { type: 'POWER_PLANTS', plan: [] });
    expect(eventsOfType(r2.events, 'PLANTS_POWERED')[0]).toMatchObject({ powered: 0, income: 10 });
    st = r2.state;
    st = must(st, P2, { type: 'POWER_PLANTS', plan: [] }).state;
    const r3 = must(st, P3, { type: 'POWER_PLANTS', plan: [] });
    const restock = eventsOfType(r3.events, 'MARKET_RESTOCKED')[0];
    expect(restock.added).toEqual({ fuel_1: 0, fuel_2: 3, fuel_3: 2, fuel_4: 1 });
    st = r3.state;
    expect(st.round).toBe(2);
    expect(st.step).toBe(2);
    expect(st.phase).toBe('AUCTION');
    // 下一轮起可建第二座房屋（15）
    const s2 = clone(st);
    s2.phase = 'BUILD';
    s2.activeIndex = 1;
    s2.order = [P1, P2, P3];
    s2.players[1].money = 200;
    const r4 = must(s2, P2, { type: 'BUILD_CITY', cityId: 'city_01' });
    expect(eventsOfType(r4.events, 'CITY_BUILT')[0]).toMatchObject({ slot: 1, houseCost: 15, linkCost: 0, totalCost: 15 });
  });

  it('case 25: step 2 only triggers once', () => {
    const s = mkState(3, 'step-25');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    s.order = [P1, P2, P3];
    s.phase = 'BUILD';
    s.activeIndex = 0;
    s.step = 2;
    s.market = [5, 6, 7, 8, 9, 10, 12, 13];
    giveCities(s, P1, ['city_02', 'city_03', 'city_04', 'city_05', 'city_06', 'city_07', 'city_01']);
    s.players[0].money = 200;
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_08' });
    const stepEvents = eventsOfType(r.events, 'STEP_CHANGED');
    expect(stepEvents).toEqual([]);
    expect(eventsOfType(r.events, 'PLANT_REMOVED').filter((e) => e.reason === 'step2')).toEqual([]);
  });

  it('case 26: step3 card drawn in phase 2', () => {
    const s = mkState(3, 'step-26');
    s.round = 2;
    s.step = 2;
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    s.deck = [];
    s.step3Stash = [20, 21, 22];
    s.players[0].money = 100;
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID_PASS' }).state;
    const r = must(st, P3, { type: 'BID_PASS' });
    st = r.state;
    expect(eventsOfType(r.events, 'STEP3_CARD_DRAWN')[0]).toEqual({ type: 'STEP3_CARD_DRAWN', phase: 'PHASE2' });
    expect(st.step3Pending).toBe(true);
    expect(st.step3CardInMarket).toBe(true);
    expect(st.step).toBe(2);
    expect(st.deck.length).toBe(3);
    expect(st.step3Stash).toEqual([]);
    expect(st.market).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(isSingleRowMarket(st)).toBe(false);
    expect(currentMarket(st)).toEqual([4, 5, 6, 7]);
    expect(st.phase).toBe('AUCTION');
    expect(st.phase2.cursor).toBe(P2);
    // 阶段 2 继续：P2/P3 放弃
    st = must(st, P2, { type: 'AUCTION_PASS' }).state;
    const r3 = must(st, P3, { type: 'AUCTION_PASS' });
    st = r3.state;
    expect(eventsOfType(r3.events, 'PLANT_REMOVED').map((e) => [e.plantNumber, e.reason])).toEqual([[4, 'step3']]);
    expect(st.step3CardInMarket).toBe(false);
    expect(st.market).toEqual([5, 6, 7, 8, 9, 10]);
    expect(st.step).toBe(3);
    expect(eventsOfType(r3.events, 'STEP_CHANGED')[0]).toEqual({ type: 'STEP_CHANGED', step: 3, reason: 'step3_card' });
    expect(st.phase).toBe('BUY_FUEL');
    expect(isSingleRowMarket(st)).toBe(true);
    expect(currentMarket(st)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(futureMarket(st)).toEqual([]);
  });

  it('case 26b: step3 card drawn in phase 2 while still in step 1 applies step 2 change first (R17)', () => {
    const s = mkState(3, 'step-26b');
    s.round = 2;
    s.step = 1;
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    s.deck = [];
    s.step3Stash = [20, 21, 22];
    s.players[0].money = 100;
    let st = must(s, P1, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).state;
    st = must(st, P2, { type: 'BID_PASS' }).state;
    st = must(st, P3, { type: 'BID_PASS' }).state;
    expect(st.step3CardInMarket).toBe(true);
    expect(st.step).toBe(1);
    st = must(st, P2, { type: 'AUCTION_PASS' }).state;
    const r = must(st, P3, { type: 'AUCTION_PASS' });
    st = r.state;
    // 阶段 2 结束：先补做 Step 2（移除 4 并补 1 张），再移除 Step 3 卡与最低实牌 5、不补
    const removed = eventsOfType(r.events, 'PLANT_REMOVED').map((e) => [e.plantNumber, e.reason]);
    expect(removed).toEqual([
      [4, 'step2'],
      [5, 'step3'],
    ]);
    expect(st.market).toHaveLength(6);
    expect(st.market).not.toContain(4);
    expect(st.market).not.toContain(5);
    expect(st.market.some((n) => [20, 21, 22].includes(n))).toBe(true);
    expect(st.deck.length).toBe(2);
    expect(st.step3CardInMarket).toBe(false);
    expect(st.step).toBe(3);
    expect(st.phase).toBe('BUY_FUEL');
    expect(eventsOfType(r.events, 'STEP_CHANGED').map((e) => e.step)).toEqual([2, 3]);
  });

  it('case 27: step3 card drawn in phase 4 (obsolete draw)', () => {
    const s = mkState(3, 'step-27');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    s.order = [P1, P2, P3];
    s.phase = 'BUILD';
    s.activeIndex = 0;
    s.step = 2;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    s.deck = [];
    s.step3Stash = [20, 21, 22];
    s.step3Pending = false;
    s.step3CardInMarket = false;
    giveCities(s, P1, ['city_05', 'city_06', 'city_07']);
    s.players[0].money = 100;
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_01' });
    const st = r.state;
    expect(eventsOfType(r.events, 'STEP3_CARD_DRAWN')[0]).toEqual({ type: 'STEP3_CARD_DRAWN', phase: 'PHASE4' });
    expect(st.step3Pending).toBe(true);
    expect(st.market).toEqual([5, 6, 7, 8, 9, 10]);
    expect(st.deck.length).toBe(3);
    expect(st.step3Stash).toEqual([]);
    expect(st.step).toBe(2); // still step 2 during phase 4
    let s2 = must(st, P1, { type: 'END_BUILD' }).state;
    expect(s2.phase).toBe('BUREAUCRACY');
    expect(s2.step).toBe(3);
    // restock uses step 3 table
    const r2 = must(s2, P1, { type: 'POWER_PLANTS', plan: [] });
    s2 = must(r2.state, P2, { type: 'POWER_PLANTS', plan: [] }).state;
    const r3 = must(s2, P3, { type: 'POWER_PLANTS', plan: [] });
    expect(eventsOfType(r3.events, 'MARKET_RESTOCKED')[0].added).toEqual({ fuel_1: 0, fuel_2: 4, fuel_3: 3, fuel_4: 1 });
    // 阶段 5：step 3 移除最低（5）并补 1 张
    expect(r3.state.market).not.toContain(5);
    expect(r3.state.market).toHaveLength(6);
    expect(r3.state.deck.length).toBe(2);
    expect(r3.state.round).toBe(2);
    expect(r3.state.phase).toBe('AUCTION');
  });

  it('case 28: step3 card drawn in phase 5', () => {
    const s = mkState(2, 'step-28');
    s.order = [P1, P2];
    s.phase = 'BUREAUCRACY';
    s.activeIndex = 0;
    s.round = 2;
    s.step = 2;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    s.deck = [];
    s.step3Stash = [20, 21, 22];
    s.step3Pending = false;
    s.step3CardInMarket = false;
    let st = must(s, P1, { type: 'POWER_PLANTS', plan: [] }).state;
    const r = must(st, P2, { type: 'POWER_PLANTS', plan: [] });
    st = r.state;
    expect(eventsOfType(r.events, 'MARKET_RESTOCKED')[0].added).toEqual({ fuel_1: 0, fuel_2: 2, fuel_3: 2, fuel_4: 1 });
    expect(eventsOfType(r.events, 'STEP3_CARD_DRAWN')[0]).toEqual({ type: 'STEP3_CARD_DRAWN', phase: 'PHASE5' });
    expect(st.market).toEqual([4, 5, 6, 7, 8, 9]);
    expect(st.deck.length).toBe(4);
    expect(st.deck).toContain(10);
    expect(st.step3Stash).toEqual([]);
    expect(st.step).toBe(3);
    expect(st.round).toBe(3);
    expect(st.phase).toBe('AUCTION');
    expect(eventsOfType(r.events, 'ROUND_START')[0]).toMatchObject({ round: 3, step: 3, step3Pending: true });
  });

  it('case 28b: step3 card drawn while still in step 1 applies step 2 change first (R17)', () => {
    const s = mkState(2, 'step-28b');
    s.order = [P1, P2];
    s.phase = 'BUREAUCRACY';
    s.activeIndex = 0;
    s.round = 2;
    s.step = 1;
    s.market = [3, 4, 5, 6, 7, 8, 9, 10];
    s.deck = [];
    s.step3Stash = [20, 21, 22];
    s.step3Pending = false;
    s.step3CardInMarket = false;
    let st = must(s, P1, { type: 'POWER_PLANTS', plan: [] }).state;
    const r = must(st, P2, { type: 'POWER_PLANTS', plan: [] });
    st = r.state;
    // Step 2 列补充（2 人 Step 2：4/2/2/1）而不是 Step 1 列（3/2/1/1）
    expect(eventsOfType(r.events, 'MARKET_RESTOCKED')[0].added).toEqual({ fuel_1: 0, fuel_2: 2, fuel_3: 2, fuel_4: 1 });
    expect(eventsOfType(r.events, 'STEP3_CARD_DRAWN')[0]).toEqual({ type: 'STEP3_CARD_DRAWN', phase: 'PHASE5' });
    // Step 2 一次性调整：移除最低实牌 3 并补 1 张（来自洗回的 4 张），随后 Step 3 移除最低实牌 4，不补
    const removed = eventsOfType(r.events, 'PLANT_REMOVED').map((e) => [e.plantNumber, e.reason]);
    expect(removed).toEqual([
      [3, 'step2'],
      [4, 'step3'],
    ]);
    expect(st.market).toHaveLength(6);
    expect(st.market).not.toContain(3);
    expect(st.market).not.toContain(4);
    expect(st.deck.length).toBe(3);
    expect(st.step3Stash).toEqual([]);
    expect(st.step).toBe(3);
    expect(st.round).toBe(3);
    expect(st.phase).toBe('AUCTION');
    const steps = eventsOfType(r.events, 'STEP_CHANGED').map((e) => e.step);
    expect(steps).toEqual([2, 3]);
  });

  it('case 29: step 3 single-row market & phase 5 shrink', () => {
    const s = mkState(2, 'step-29');
    s.order = [P1, P2];
    s.step = 3;
    s.market = [10, 12, 14, 16, 18, 20];
    s.deck = [];
    s.phase2.cursor = P1;
    expect(currentMarket(s)).toEqual([10, 12, 14, 16, 18, 20]);
    const actions = gridCorePlugin.getValidActions(s, P1);
    expect(actions.filter((a) => a.type === 'NOMINATE').map((a) => a.action)).toHaveLength(6);
    // 阶段 5：牌堆空 → 移除最低且不补，市场逐回合缩小
    s.phase = 'BUREAUCRACY';
    s.activeIndex = 0;
    let st = must(s, P1, { type: 'POWER_PLANTS', plan: [] }).state;
    const r = must(st, P2, { type: 'POWER_PLANTS', plan: [] });
    expect(r.state.market).toEqual([12, 14, 16, 18, 20]);
    expect(r.state.round).toBe(2);
    expect(r.state.step).toBe(3);
    expect(r.state.phase).toBe('AUCTION');
  });
});

describe('case 30-34: bureaucracy & end game', () => {
  function powerState(seed = 'power'): GridState {
    const s = mkState(3, seed);
    s.order = [P1, P2, P3];
    s.phase = 'BUREAUCRACY';
    s.activeIndex = 0;
    s.step = 2;
    return s;
  }

  it('case 30: power plants, hybrid mix, fuel to supply, income table, empty plan', () => {
    const s = powerState('power-30');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    const p1 = s.players[0];
    p1.plants = [12]; // hybrid cost 2 cap 2
    p1.fuel = { fuel_1: 1, fuel_2: 1, fuel_3: 0, fuel_4: 0 };
    p1.money = 50;
    giveCities(s, P1, ['city_01', 'city_02', 'city_03']);
    const r = must(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 12, fuel: { fuel_1: 1, fuel_2: 1 } }] });
    expect(eventsOfType(r.events, 'PLANTS_POWERED')[0]).toMatchObject({ actorId: P1, powered: 2, income: 33 });
    expect(r.state.players[0].money).toBe(83);
    expect(r.state.players[0].fuel).toMatchObject({ fuel_1: 0, fuel_2: 0 });
    expect(r.state.fuelSupply.fuel_1).toBe(1);
    expect(r.state.fuelSupply.fuel_2).toBe(7);
    expect(r.state.powerResults[P1]).toEqual({ powered: 2, income: 33 });
    expect(r.state.activeIndex).toBe(1);
    // powered = min(capacity sum, cities)
    const s2 = powerState('power-30b');
    s2.players[0].plants = [20, 31]; // 5 + 6 = 11 cap
    s2.players[0].fuel = { fuel_1: 6, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    s2.players[0].money = 50;
    const r2 = must(s2, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 20, fuel: { fuel_1: 3 } }, { plantNumber: 31, fuel: { fuel_1: 3 } }] });
    expect(eventsOfType(r2.events, 'PLANTS_POWERED')[0]).toMatchObject({ powered: 0, income: 10 });
    // 空计划合法（0 城收入 10）
    const s3 = powerState('power-30c');
    const r3 = must(s3, P1, { type: 'POWER_PLANTS', plan: [] });
    expect(eventsOfType(r3.events, 'PLANTS_POWERED')[0]).toMatchObject({ powered: 0, income: 10 });
    expect(r3.state.players[0].money).toBe(60);
    // 收入表查值：供 10 城 = 105
    const s4 = powerState('power-30d');
    s4.players[0].plants = [36]; // coal 3 cap 7
    s4.players[0].fuel = { fuel_1: 3, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    s4.players[0].money = 0;
    giveCities(s4, P1, ['city_01', 'city_02', 'city_03', 'city_04', 'city_05', 'city_06', 'city_07', 'city_08', 'city_09', 'city_10']);
    const r4 = must(s4, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 36, fuel: { fuel_1: 3 } }] });
    expect(eventsOfType(r4.events, 'PLANTS_POWERED')[0]).toMatchObject({ powered: 7, income: 82 });
  });

  it('case 30b: invalid power plans rejected', () => {
    const s = powerState('power-30e');
    const p1 = s.players[0];
    p1.plants = [12, 13, 4];
    p1.fuel = { fuel_1: 1, fuel_2: 1, fuel_3: 0, fuel_4: 0 };
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 13, fuel: { fuel_1: 1 } }] }).errorCode).toBe('ECO_NEEDS_NO_FUEL');
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 12, fuel: { fuel_1: 1 } }] }).errorCode).toBe('WRONG_FUEL_AMOUNT');
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 12, fuel: { fuel_1: 2 } }] }).errorCode).toBe('FUEL_NOT_ENOUGH');
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 4, fuel: { fuel_2: 2 } }] }).errorCode).toBe('WRONG_FUEL_TYPE');
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 4, fuel: { fuel_1: 2 } }] }).errorCode).toBe('FUEL_NOT_ENOUGH');
    expect(
      act(s, P1, {
        type: 'POWER_PLANTS',
        plan: [
          { plantNumber: 12, fuel: { fuel_1: 1, fuel_2: 1 } },
          { plantNumber: 12, fuel: { fuel_1: 1, fuel_2: 1 } },
        ],
      }).errorCode,
    ).toBe('PLANT_NOT_OWNED');
    expect(act(s, P1, { type: 'POWER_PLANTS', plan: [{ plantNumber: 20, fuel: {} }] }).errorCode).toBe('PLANT_NOT_OWNED');
    // 合法：环保电厂免燃料
    const ok = must(s, P1, {
      type: 'POWER_PLANTS',
      plan: [
        { plantNumber: 13, fuel: {} },
        { plantNumber: 12, fuel: { fuel_1: 1, fuel_2: 1 } },
      ],
    });
    expect(eventsOfType(ok.events, 'PLANTS_POWERED')[0].plan).toHaveLength(2);
  });

  it('case 31: restock clipped by cap and supply', () => {
    const s = mkState(2, 'restock-31');
    s.order = [P1, P2];
    s.phase = 'BUREAUCRACY';
    s.activeIndex = 0;
    s.step = 1;
    s.fuelMarket = { fuel_1: 24, fuel_2: 24, fuel_3: 6, fuel_4: 2 };
    s.fuelSupply = { fuel_1: 0, fuel_2: 1, fuel_3: 18, fuel_4: 10 };
    const st = must(s, P1, { type: 'POWER_PLANTS', plan: [] }).state;
    const r = must(st, P2, { type: 'POWER_PLANTS', plan: [] });
    expect(eventsOfType(r.events, 'MARKET_RESTOCKED')[0].added).toEqual({ fuel_1: 0, fuel_2: 0, fuel_3: 1, fuel_4: 1 });
    expect(r.state.fuelMarket).toEqual({ fuel_1: 24, fuel_2: 24, fuel_3: 7, fuel_4: 3 });
    expect(r.state.fuelSupply).toEqual({ fuel_1: 0, fuel_2: 1, fuel_3: 17, fuel_4: 9 });
    // 表值：4 人 Step 1 为 [5,3,2,1]
    expect(RESTOCK[4][1]).toEqual([5, 3, 2, 1]);
  });

  it('case 32: game ends at end of phase 4 when endCities reached; no mid-turn end, no step2', () => {
    const s = mkState(2, 'end-32');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    s.order = [P1, P2];
    s.phase = 'BUILD';
    s.activeIndex = 0;
    s.step = 3;
    s.market = [10, 12, 14, 16, 18, 20];
    const twenty: CityId[] = [
      ...ALL_CITIES.filter((c) => c.region === 'region_1').map((c) => c.id),
      ...ALL_CITIES.filter((c) => c.region === 'region_2').map((c) => c.id),
      ...ALL_CITIES.filter((c) => c.region === 'region_3').map((c) => c.id).slice(0, 6),
    ];
    expect(twenty).toHaveLength(20);
    giveCities(s, P1, twenty);
    s.players[0].money = 500;
    const r = must(s, P1, { type: 'BUILD_CITY', cityId: 'city_21' });
    expect(cityCount(r.state, P1)).toBe(21);
    expect(r.state.phase).toBe('BUILD');
    expect(gridCorePlugin.checkGameEnd(r.state).ended).toBe(false);
    const r2 = must(r.state, P1, { type: 'END_BUILD' });
    expect(r2.state.phase).toBe('GAME_OVER');
    expect(r2.state.step).toBe(3);
    expect(eventsOfType(r2.events, 'GAME_OVER')).toHaveLength(1);
    expect(r2.state.rankings).toHaveLength(2);
    const end = gridCorePlugin.checkGameEnd(r2.state);
    expect(end.ended).toBe(true);
    expect(end.rankings).toHaveLength(2);
    // GAME_OVER 后不再接受动作
    expect(act(r2.state, P2, { type: 'POWER_PLANTS', plan: [] }).errorCode).toBe('GAME_OVER');
  });

  it('case 33: final ranking order and ties', () => {
    const s = mkState(4, 'rank-33');
    setRegions(s, ['region_1', 'region_2', 'region_3']);
    const [p1, p2, p3, p4] = s.players;
    // p1: 5 cities, plant 36 (coal3 cap7) fuel 3 → powered 5
    giveCities(s, p1.id, ['city_01', 'city_02', 'city_03', 'city_04', 'city_05']);
    p1.plants = [36];
    p1.fuel = { fuel_1: 3, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    p1.money = 10;
    // p2: 5 cities, plant 36-like: plant 50 eco cap 6 → powered 5, same money 10 → tie with p1? cities equal → tie
    giveCities(s, p2.id, ['city_08', 'city_09', 'city_10', 'city_11', 'city_12']);
    p2.plants = [50];
    p2.fuel = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    p2.money = 10;
    // p3: 3 cities, plant 20 (coal3 cap5) fuel 3 → powered 3, money 30
    giveCities(s, p3.id, ['city_15', 'city_16', 'city_17']);
    p3.plants = [20];
    p3.fuel = { fuel_1: 3, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    p3.money = 30;
    // p4: 2 cities, no plants → powered 0, money 99
    giveCities(s, p4.id, ['city_22', 'city_23']);
    p4.money = 99;
    const before = clone(s);
    const rankings = computeRankings(s);
    expect(s).toEqual(before); // 不消耗燃料、不发钱
    expect(rankings.map((r) => [r.playerId, r.rank, r.score])).toEqual([
      [P1, 1, 5],
      [P2, 1, 5],
      [P3, 3, 3],
      [P4, 4, 0],
    ]);
    expect(rankings[0].details).toMatchObject({ cities: 5, money: 10, plantCount: 1, powered: 5 });
    // 同分时现金高者优先
    const s2 = clone(s);
    s2.players[1].money = 20;
    const r2 = computeRankings(s2);
    expect(r2.map((r) => [r.playerId, r.rank])).toEqual([
      [P2, 1],
      [P1, 2],
      [P3, 3],
      [P4, 4],
    ]);
    // maxPowerable 混合配比
    const best = maxPowerable([12], { fuel_1: 2, fuel_2: 0, fuel_3: 0, fuel_4: 0 });
    expect(best.powered).toBe(2);
    expect(best.plan[0].fuel).toEqual({ fuel_1: 2 });
  });

  it('case 34: order re-sorting after phase 2 (round 1) and at round start', () => {
    const s = mkState(3, 'order-34');
    s.order = [P1, P2, P3];
    s.round = 1;
    s.phase2.bought = [P1, P2, P3];
    // 直接调用 sortOrder 验证排序键
    s.players[0].plants = [20];
    s.players[1].plants = [10];
    s.players[2].plants = [];
    gridCoreInternals.sortOrder(s);
    expect(s.order).toEqual([P1, P2, P3]);
    // 第 2 回合：城市数优先
    giveCities(s, P2, ['city_01', 'city_02']);
    giveCities(s, P1, ['city_08']);
    gridCoreInternals.sortOrder(s);
    expect(s.order).toEqual([P2, P1, P3]);
    // 第 1 回合阶段 2 结束时自动重排
    const s2 = mkState(3, 'order-34b');
    s2.order = [P3, P1, P2];
    s2.round = 1;
    s2.phase2.bought = [P3, P1];
    s2.phase2.cursor = P2;
    s2.phase2.optedOut = [];
    s2.players[0].plants = [20];
    s2.players[1].plants = [12];
    s2.players[2].plants = [7];
    const r = must(s2, P2, { type: 'NOMINATE', plantNumber: 3, bid: 3 });
    // P2 买到 3 号后：最高电厂 P1=20 > P2=7 > P3=[] → order [P1, P2, P3]
    expect(r.state.phase).toBe('BUY_FUEL');
    expect(r.state.order).toEqual([P1, P2, P3]);
    expect(r.state.activeIndex).toBe(2);
  });
});

describe('case 35-39: view, safety, bot, config, performance', () => {
  it('case 35: view clipping hides deck, stash, seed and removed plants', () => {
    const s = mkState(3, 'view-35');
    s.deck = [11, 12, 14, 15];
    s.step3Stash = [16, 17];
    const view = gridCorePlugin.getPlayerView(s, P1);
    expect(view.gameId).toBe('grid_core');
    expect(view.youId).toBe(P1);
    expect(view.deckCount).toBe(4);
    expect(view.step3StashCount).toBe(2);
    const keys = Object.keys(view);
    expect(keys).not.toContain('deck');
    expect(keys).not.toContain('step3Stash');
    expect(keys).not.toContain('seed');
    expect(keys).not.toContain('config');
    expect(view.players[0].maxPlants).toBe(3);
    expect(view.players[0].storage).toMatchObject({ coalOilCap: 0, garbageCap: 0, uraniumCap: 0 });
    // 观战视角
    const spec = gridCorePlugin.getPlayerView(s, null);
    expect(spec.youId).toBe('');
    expect(spec.hints.buildable).toEqual({});
    expect(spec.hints.autoPowerPlan).toEqual([]);
    expect(spec.deckCount).toBe(4);
    // 提示：可提名、出价区间、建城、燃料、发电
    const v1 = gridCorePlugin.getPlayerView(s, s.phase2.cursor ?? P1);
    expect(v1.hints.nominatablePlants).toEqual([3, 4, 5, 6]);
    expect(v1.hints.canPassAuction).toBe(false);
    expect(v1.hints.incomePreview[0]).toBe(10);
    // 燃料购买累计价
    const fuelState = clone(s);
    fuelState.phase = 'BUY_FUEL';
    fuelState.order = [P1, P2, P3];
    fuelState.activeIndex = 0;
    fuelState.players[0].plants = [4];
    const v2 = gridCorePlugin.getPlayerView(fuelState, P1);
    expect(v2.hints.fuelBuyCost.fuel_1.slice(0, 5)).toEqual([
      { count: 1, cost: 1 },
      { count: 2, cost: 2 },
      { count: 3, cost: 3 },
      { count: 4, cost: 5 },
    ]);
    expect(v2.hints.fuelBuyCost.fuel_2).toEqual([]); // 仅煤电厂不能买油
  });

  it('case 36: illegal actions never mutate state', () => {
    const s = mkState(3, 'illegal-36');
    s.order = [P1, P2, P3];
    s.phase2.cursor = P1;
    const before = clone(s);
    const bad: Array<[string, GridAction]> = [
      [P2, { type: 'NOMINATE', plantNumber: 3, bid: 3 }],
      [P1, { type: 'BID', amount: 4 }],
      [P1, { type: 'BUILD_CITY', cityId: 'city_01' }],
      [P1, { type: 'END_BUY' }],
      [P1, { type: 'END_BUILD' }],
      [P1, { type: 'POWER_PLANTS', plan: [] }],
      [P1, { type: 'DISCARD_PLANT', plantNumber: 3 }],
      [P1, { type: 'DISCARD_FUEL', fuel: { fuel_1: 1 } }],
      [P1, { type: 'AUCTION_PASS' }],
      [P1, { type: 'NOMINATE', plantNumber: 7, bid: 7 }],
      [P1, { type: 'NOMINATE', plantNumber: 3, bid: 2 }],
      [P1, { type: 'UNKNOWN' } as unknown as GridAction],
    ];
    for (const [pid, action] of bad) {
      const r = act(s, pid, action);
      expect(r.valid).toBe(false);
      expect(s).toEqual(before);
    }
    // 非行动者的 getValidActions 为空
    expect(gridCorePlugin.getValidActions(s, P2)).toEqual([]);
    // 动作类型与阶段不匹配
    const s2 = clone(s);
    toPhase(s2, 'BUY_FUEL', 2);
    expect(act(s2, P3, { type: 'NOMINATE', plantNumber: 3, bid: 3 }).errorCode).toBe('WRONG_PHASE');
  });

  it('case 37: bot games finish legally for 2/3/4 players', () => {
    for (const n of [2, 3, 4]) {
      for (let i = 0; i < 6; i += 1) {
        let state = mkState(n, `bot-${n}-${i}`);
        let steps = 0;
        while (state.phase !== 'GAME_OVER' && steps < 5000) {
          const pid = activePlayerId(state);
          expect(pid).toBeTruthy();
          const action = gridCorePlugin.pickBotAction(state, pid as string);
          const r = act(state, pid as string, action);
          if (!r.valid) {
            throw new Error(`bot action rejected (${n}p seed ${i} step ${steps}): ${action.type} ${r.errorCode} phase=${state.phase}`);
          }
          state = r.nextState as GridState;
          steps += 1;
        }
        expect(state.phase).toBe('GAME_OVER');
        expect(steps).toBeLessThan(5000);
        expect(state.rankings?.length).toBe(n);
        expect(gridCorePlugin.checkGameEnd(state).ended).toBe(true);
        // 终局排名分数 = 可供电城市数，不超过拥有城市数
        for (const rk of state.rankings ?? []) {
          expect(rk.score).toBeLessThanOrEqual(rk.details.cities);
        }
      }
    }
  });

  it('case 37b: GameRuntime integration with botStep', () => {
    for (const n of [2, 3, 4]) {
      const rt = GameRuntime.start(
        gridCorePlugin,
        {
          players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i })),
          config: normalizeConfig({}),
          rngSeed: `runtime-${n}`,
        },
      );
      let guard = 0;
      while (!rt.isEnded() && guard < 6000) {
        const turn = rt.getTurnInfo();
        const pid = turn.activePlayerIds[0];
        expect(pid).toBeTruthy();
        const out = rt.botStep(pid);
        expect(out.ok, `runtime botStep failed: ${out.ok ? '' : out.errorCode}`).toBe(true);
        guard += 1;
      }
      expect(rt.isEnded()).toBe(true);
      expect(rt.getEndResult()?.rankings?.length).toBe(n);
      expect(rt.getView('p1').phase).toBe('GAME_OVER');
    }
  });

  it('case 38: config normalization falls back to defaults', () => {
    expect(normalizeConfig(undefined)).toEqual({ mapId: 'usa', turnTimeoutSeconds: 120, twoPlayerVariant: 'classic', regionsMode: 'auto', regions: [], difficulty: 'normal' });
    expect(normalizeConfig({ turnTimeoutSeconds: 60 })).toMatchObject({ turnTimeoutSeconds: 60 });
    expect(normalizeConfig({ turnTimeoutSeconds: 300 })).toMatchObject({ turnTimeoutSeconds: 300 });
    expect(normalizeConfig({ turnTimeoutSeconds: 180, mapId: 'germany', twoPlayerVariant: 'trust', regionsMode: 'manual' })).toEqual({
      mapId: 'usa',
      turnTimeoutSeconds: 180,
      twoPlayerVariant: 'classic',
      regionsMode: 'manual',
      regions: [],
      difficulty: 'normal',
    });
    expect(normalizeConfig({ difficulty: 'hard' }).difficulty).toBe('hard');
    expect(normalizeConfig({ difficulty: 'easy' }).difficulty).toBe('easy');
    expect(normalizeConfig({ difficulty: 'god' as never }).difficulty).toBe('normal');
    expect(gridCorePlugin.meta.configOptions?.difficulty).toEqual(['easy', 'normal', 'hard']);
    expect(normalizeConfig({ turnTimeoutSeconds: 45 }).turnTimeoutSeconds).toBe(120);
    expect(normalizeConfig({ turnTimeoutSeconds: 30 }).turnTimeoutSeconds).toBe(120);
    expect(gridCorePlugin.meta).toMatchObject({
      id: 'grid_core',
      minPlayers: 2,
      maxPlayers: 4,
      defaultSkinId: 'grid_core.classic_grid',
    });
    expect(() => mkState(1)).toThrow();
    expect(() => mkState(5)).toThrow();
  });

  it('case 39: performance budget (bot step < 5ms, full game < 500ms)', () => {
    const s = mkState(4, 'perf-39');
    const t0 = performance.now();
    const pid = activePlayerId(s) as string;
    gridCorePlugin.pickBotAction(s, pid);
    const t1 = performance.now();
    expect(t1 - t0).toBeLessThan(5);
    const t2 = performance.now();
    let state = mkState(4, 'perf-39b');
    let steps = 0;
    while (state.phase !== 'GAME_OVER' && steps < 5000) {
      const cur = activePlayerId(state) as string;
      const action = gridCorePlugin.pickBotAction(state, cur);
      const r = act(state, cur, action);
      state = r.nextState as GridState;
      steps += 1;
    }
    const t3 = performance.now();
    expect(state.phase).toBe('GAME_OVER');
    expect(t3 - t2).toBeLessThan(500);
  });
});

describe('manual region selection (config)', () => {
  it('isValidRegionSelection checks count, ids, duplicates and connectivity', () => {
    expect(isValidRegionSelection(['region_1', 'region_2', 'region_3'], 3)).toBe(true);
    expect(isValidRegionSelection(['region_2', 'region_4', 'region_6'], 3)).toBe(true);
    expect(isValidRegionSelection(['region_1', 'region_2', 'region_3', 'region_4'], 4)).toBe(true);
    expect(isValidRegionSelection(['region_1', 'region_2'], 3)).toBe(false);
    expect(isValidRegionSelection(['region_1', 'region_2', 'region_3'], 4)).toBe(false);
    expect(isValidRegionSelection(['region_1', 'region_5', 'region_6'], 3)).toBe(false);
    expect(isValidRegionSelection(['region_2', 'region_5', 'region_6'], 3)).toBe(false);
    expect(isValidRegionSelection(['region_1', 'region_1', 'region_2'], 3)).toBe(false);
    expect(isValidRegionSelection(['region_1', 'region_2', 'region_9' as RegionId], 3)).toBe(false);
    expect(isValidRegionSelection([], 0)).toBe(false);
  });

  it('setup honors a valid manual selection regardless of seed', () => {
    const players = Array.from({ length: 3 }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i }));
    const cfg = normalizeConfig({ regionsMode: 'manual', regions: ['region_6', 'region_2', 'region_4'] });
    expect(cfg.regions).toEqual(['region_2', 'region_4', 'region_6']);
    const a = gridCorePlugin.setup({ players, config: cfg, rngSeed: 'seed-a' });
    const b = gridCorePlugin.setup({ players, config: cfg, rngSeed: 'seed-b' });
    expect(a.regionsInPlay).toEqual(['region_2', 'region_4', 'region_6']);
    expect(b.regionsInPlay).toEqual(['region_2', 'region_4', 'region_6']);
    expect(a.config.regionsMode).toBe('manual');
    const p4 = Array.from({ length: 4 }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i }));
    const c = gridCorePlugin.setup({
      players: p4,
      config: normalizeConfig({ regionsMode: 'manual', regions: ['region_1', 'region_3', 'region_5', 'region_6'] }),
      rngSeed: 'seed-c',
    });
    expect(c.regionsInPlay).toEqual(['region_1', 'region_3', 'region_5', 'region_6']);
  });

  it('setup falls back to auto picking when manual selection is invalid for the player count', () => {
    const players = Array.from({ length: 3 }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i }));
    const s1 = gridCorePlugin.setup({
      players,
      config: normalizeConfig({ regionsMode: 'manual', regions: ['region_1', 'region_5', 'region_6'] }),
      rngSeed: 'seed-x',
    });
    expect(s1.regionsInPlay).toHaveLength(3);
    expect(s1.regionsInPlay).not.toEqual(['region_1', 'region_5', 'region_6']);
    const s2 = gridCorePlugin.setup({
      players,
      config: normalizeConfig({ regionsMode: 'manual', regions: ['region_1', 'region_2'] }),
      rngSeed: 'seed-x',
    });
    expect(s2.regionsInPlay).toHaveLength(3);
    const s3 = gridCorePlugin.setup({ players, config: normalizeConfig({}), rngSeed: 'seed-x' });
    expect(s2.regionsInPlay).toEqual(s3.regionsInPlay);
    expect(s1.regionsInPlay).toEqual(s3.regionsInPlay);
  });

  it('normalizeConfig keeps manual mode and sanitizes the region list', () => {
    expect(normalizeConfig({ regionsMode: 'manual', regions: ['region_3', 'bogus', 'region_1', 'region_3', 5] })).toMatchObject({
      regionsMode: 'manual',
      regions: ['region_1', 'region_3'],
    });
    expect(normalizeConfig({ regionsMode: 'manual' }).regions).toEqual([]);
    expect(normalizeConfig({ regionsMode: 'auto', regions: ['region_1', 'region_2', 'region_3'] }).regions).toEqual([]);
    expect(normalizeConfig({ regionsMode: 'weird', regions: ['region_1'] })).toMatchObject({ regionsMode: 'auto', regions: [] });
  });

  it('meta exposes regionSelection metadata for the room UI', () => {
    const sel = (gridCorePlugin.meta as unknown as { configOptions: Record<string, any> }).configOptions.regionSelection;
    expect(sel.items).toEqual(ALL_REGIONS);
    expect(sel.countByPlayers).toEqual({ '2': 3, '3': 3, '4': 4 });
    expect(sel.adjacency.region_1).toEqual(REGION_ADJACENCY.region_1);
    expect(sel.optionKey).toBe('regions');
    expect(sel.modeKey).toBe('regionsMode');
  });
});

// 避免未使用告警：类型占位
export type _Unused = GridPlayerView | FuelId;

describe('AI 难度三档（easy / normal / hard）', () => {
  type Diff = 'easy' | 'normal' | 'hard';
  const DIFFS: Diff[] = ['easy', 'normal', 'hard'];
  function play2(seed: string, diffs: [Diff, Diff]) {
    const roster = [
      { id: 'p1', nickname: 'P1', seat: 0 },
      { id: 'p2', nickname: 'P2', seat: 1 },
    ];
    let state = gridCorePlugin.setup({ players: roster, config: normalizeConfig({ difficulty: 'normal' }), rngSeed: seed });
    for (let step = 0; step < 20000; step++) {
      const end = gridCorePlugin.checkGameEnd(state);
      if (end.ended) return end.rankings as Array<{ playerId: string; rank: number; score: number }>;
      const pid = gridCorePlugin.getTurnInfo(state).activePlayerIds[0];
      const idx = pid === 'p1' ? 0 : 1;
      const proxy = { ...state, config: { ...state.config, difficulty: diffs[idx] } };
      const a = gridCorePlugin.pickBotAction(proxy, pid);
      const r = gridCorePlugin.applyAction(state, pid, a);
      expect(r.valid, `${diffs[idx]} 档 ${pid} 在 ${state.phase} 返回了非法动作 ${JSON.stringify(a)}`).toBe(true);
      state = r.nextState as typeof state;
    }
    throw new Error(`对局未结束：${diffs.join(' vs ')} / ${seed}`);
  }
  function avgScores(a: Diff, b: Diff): { a: number; b: number } {
    let sa = 0;
    let sb = 0;
    let n = 0;
    for (let i = 0; i < 24; i += 1) {
      for (const swap of [false, true]) {
        const diffs: [Diff, Diff] = swap ? [b, a] : [a, b];
        const rk = play2(`ai-diff-${i}`, diffs);
        const aId = diffs[0] === a ? 'p1' : 'p2';
        const bId = aId === 'p1' ? 'p2' : 'p1';
        sa += rk.find((r) => r.playerId === aId)!.score;
        sb += rk.find((r) => r.playerId === bId)!.score;
        n += 1;
      }
    }
    return { a: sa / n, b: sb / n };
  }
  it('meta 提供三档难度选项，任意非法难度回落 normal', () => {
    expect(gridCorePlugin.meta.configOptions?.difficulty).toEqual(DIFFS);
    expect(gridCorePlugin.normalizeConfig!({ difficulty: 'hard' }).difficulty).toBe('hard');
    expect(gridCorePlugin.normalizeConfig!({ difficulty: 'whatever' }).difficulty).toBe('normal');
  });
  it('三档都能合法托管打完 2 人局，平均得分 normal > easy、hard > normal', () => {
    const ne = avgScores('normal', 'easy');
    expect(ne.a).toBeGreaterThan(ne.b);
    const hn = avgScores('hard', 'normal');
    expect(hn.a).toBeGreaterThan(hn.b);
  });
});
