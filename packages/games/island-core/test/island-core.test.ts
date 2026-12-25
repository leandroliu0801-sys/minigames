import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, BUILDING_IDS, DEFAULT_CONFIG, GAME_ID, GOOD_IDS, GOOD_PRICE, PLANTATION_IDS, PLAYER_COUNT_RULES, ROLE_IDS,
  TRADING_HOUSE_CAPACITY, checkDataConservation, islandCoreInternals as I, islandCorePlugin as P,
  type BuildingId, type CaptainState, type EndReason, type GoodId, type IslandAction, type IslandConfig, type IslandPlayerState,
  type IslandRoleState, type IslandState, type IslandTileId, type Phase, type PlantationId, type RoleId,
} from '../src/index';

/* ------------------------------------------------------------ helpers */

function players(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: 'p' + i, nickname: 'P' + i, seat: i }));
}

function mk(n = 3, seed = 'seed-1', config: Partial<IslandConfig> = {}): IslandState {
  return P.setup({ players: players(n), config: { ...DEFAULT_CONFIG, ...config }, rngSeed: seed });
}

function activeId(s: IslandState): string {
  if (s.activeSeat === null) throw new Error('no active player');
  return s.players[s.activeSeat].id;
}

function apply(s: IslandState, a: IslandAction, pid: string = activeId(s)): IslandState {
  const r = P.applyAction(s, pid, a);
  expect(r.valid, `${a.type} should be valid: ${r.errorCode}`).toBe(true);
  const next = r.nextState as IslandState;
  expect(next.actionSeq).toBe(s.actionSeq + 1);
  return next;
}

function applyEv(s: IslandState, a: IslandAction, pid: string = activeId(s)): { next: IslandState; events: Array<Record<string, unknown>> } {
  const r = P.applyAction(s, pid, a);
  expect(r.valid, `${a.type} should be valid: ${r.errorCode}`).toBe(true);
  return { next: r.nextState as IslandState, events: (r.events || []) as unknown as Array<Record<string, unknown>> };
}

function illegal(s: IslandState, a: IslandAction, code?: string, pid: string = activeId(s)): void {
  const before = JSON.stringify(s);
  const r = P.applyAction(s, pid, a);
  expect(r.valid).toBe(false);
  if (code) expect(r.errorCode).toBe(code);
  expect(r.nextState).toBeUndefined();
  expect(JSON.stringify(s)).toBe(before);
}

function edit(s: IslandState, fn: (c: IslandState) => void): IslandState {
  const c = structuredClone(s);
  fn(c);
  return c;
}

function player(s: IslandState, pid: string): IslandPlayerState {
  const p = s.players.find((x) => x.id === pid);
  if (!p) throw new Error('no player ' + pid);
  return p;
}

function addBuilding(s: IslandState, pid: string, id: BuildingId, colonists = 0): IslandState {
  return edit(s, (c) => {
    const p = player(c, pid);
    p.buildings.push({ id, colonists });
    p.citySpacesUsed += BUILDINGS[id].spaces;
    c.buildingSupply[id] -= 1;
    if (colonists > 0) c.colonistSupply -= colonists;
  });
}

/** Removes `count` copies of a plantation tile from the real pools (face-up, discard, deck). */
function takeFromPool(c: IslandState, tile: PlantationId, count = 1): void {
  let need = count;
  for (const list of [c.faceup, c.plantationDiscard, c.plantationDeck] as PlantationId[][]) {
    for (let i = list.length - 1; i >= 0 && need > 0; i -= 1) {
      if (list[i] === tile) {
        list.splice(i, 1);
        need -= 1;
      }
    }
  }
  if (need > 0) throw new Error('tile pool exhausted for ' + tile);
}

/** Adds island tiles (taken from the real pools) and optionally places colonists (from the supply) on them. */
function giveTile(s: IslandState, pid: string, tile: IslandTileId, count = 1, staff = 0): IslandState {
  return edit(s, (c) => {
    const p = player(c, pid);
    if (tile === 'quarry') {
      c.quarrySupply -= count;
      p.island.quarries += count;
      p.staffed.quarries += staff;
    } else {
      takeFromPool(c, tile, count);
      p.island.plantations[tile] += count;
      p.staffed.plantations[tile] += staff;
    }
    c.colonistSupply -= staff;
  });
}

/** Moves goods from the supply to a player (keeps conservation intact). */
function giveGoodsTo(s: IslandState, pid: string, goods: Partial<Record<GoodId, number>>): IslandState {
  return edit(s, (c) => {
    const p = player(c, pid);
    for (const g of GOOD_IDS) {
      const n = goods[g];
      if (n !== undefined && n > 0) {
        p.goods[g] += n;
        c.goodsSupply[g] -= n;
      }
    }
  });
}

/** Moves every barrel of a good from the supply into a player's store. */
function drainSupply(s: IslandState, good: GoodId, pid = 'p2'): IslandState {
  return edit(s, (c) => {
    const n = c.goodsSupply[good];
    c.goodsSupply[good] = 0;
    player(c, pid).goods[good] += n;
  });
}

/** Puts goods into the trading house by taking them from the supply. */
function fillHouse(s: IslandState, goods: GoodId[]): IslandState {
  return edit(s, (c) => {
    c.tradingHouse = [];
    for (const g of goods) {
      c.goodsSupply[g] -= 1;
      c.tradingHouse.push(g);
    }
  });
}

/** Sets a player's goods to exact amounts, moving the difference to/from the supply (conservation intact). */
function setGoods(s: IslandState, pid: string, goods: Partial<Record<GoodId, number>>): IslandState {
  return edit(s, (c) => {
    const p = player(c, pid);
    for (const g of GOOD_IDS) {
      const want = goods[g] || 0;
      const delta = want - p.goods[g];
      p.goods[g] = want;
      c.goodsSupply[g] -= delta;
    }
  });
}

function setPhase(
  s: IslandState,
  phase: Phase,
  seat: number,
  role: RoleId | null,
  roleState: IslandRoleState | null,
): IslandState {
  return edit(s, (c) => {
    c.phase = phase;
    c.activeSeat = seat;
    c.currentRole = role;
    c.roleState = roleState;
  });
}

function satisfyAllQuota(c: IslandState): void {
  const q = PLAYER_COUNT_RULES[c.players.length].roleQuota;
  for (const p of c.players) c.picksThisRound[p.id] = q;
}

function stepBot(s: IslandState): { next: IslandState; events: Array<Record<string, unknown>> } {
  const pid = activeId(s);
  const r = P.applyAction(s, pid, P.pickBotAction(s, pid));
  if (!r.valid) throw new Error('bot rejected: ' + r.errorCode);
  return { next: r.nextState as IslandState, events: (r.events || []) as unknown as Array<Record<string, unknown>> };
}

function runUntil(s: IslandState, pred: (x: IslandState) => boolean, maxSteps = 4000): IslandState {
  let cur = s;
  let i = 0;
  while (!pred(cur)) {
    i += 1;
    if (i > maxSteps) throw new Error('runUntil exceeded ' + maxSteps);
    cur = stepBot(cur).next;
  }
  return cur;
}

function runBotGame(n: number, seed: string): { final: IslandState; steps: number; log: Array<Record<string, unknown>> } {
  let state = mk(n, seed);
  let steps = 0;
  const log: Array<Record<string, unknown>> = [];
  while (state.phase !== 'GAME_OVER') {
    steps += 1;
    if (steps > 2000) throw new Error(`bot game ${n}p/${seed} did not terminate`);
    const active = activeId(state);
    expect(P.getTurnInfo(state).activePlayerIds).toEqual([active]);
    const r = stepBot(state);
    for (const ev of r.events) log.push(ev);
    state = r.next;
    expect(I.checkInvariants(state)).toEqual([]);
  }
  return { final: state, steps, log };
}

/* ==========================================================================
 * data & setup
 * ========================================================================== */

describe('data tables & setup', () => {
  it('static tables satisfy the data appendix conservation summary', () => {
    expect(checkDataConservation()).toEqual([]);
    expect(GOOD_IDS.length).toBe(5);
    expect(PLANTATION_IDS.length).toBe(5);
    expect(ROLE_IDS.length).toBe(7);
    expect(BUILDING_IDS.length).toBe(23);
    expect(GOOD_IDS.join()).toBe('good_corn,good_indigo,good_sugar,good_tobacco,good_coffee');
    expect(ROLE_IDS).toContain('role_prospector');
  });

  it('E1: meta and 2/3/4 player setup', () => {
    expect(P.meta.id).toBe(GAME_ID);
    expect(P.meta.minPlayers).toBe(2);
    expect(P.meta.maxPlayers).toBe(4);
    expect(P.meta.defaultSkinId).toBe('island_core.cat_patisserie');
    expect(P.meta.defaultConfig).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect((P.meta.configOptions as { turnTimeoutSeconds: number[] }).turnTimeoutSeconds).toEqual([60, 120, 180, 300]);
    expect((P.meta.configOptions as { difficulty: string[] }).difficulty).toEqual(['easy', 'normal', 'hard']);

    const exp: Record<number, { coins: number; faceup: number; deck: number; quarry: number; ship: number[]; supply: number; vp: number; buildings: number; roles: number }> = {
      2: { coins: 3, faceup: 3, deck: 30, quarry: 5, ship: [4, 6], supply: 40, vp: 65, buildings: 29, roles: 7 },
      3: { coins: 2, faceup: 4, deck: 43, quarry: 8, ship: [4, 5, 6], supply: 55, vp: 75, buildings: 49, roles: 6 },
      4: { coins: 3, faceup: 5, deck: 41, quarry: 8, ship: [5, 6, 7], supply: 75, vp: 100, buildings: 49, roles: 7 },
    };
    for (const n of [2, 3, 4]) {
      const s = mk(n);
      const e = exp[n];
      const rules = PLAYER_COUNT_RULES[n];
      expect(s.phase).toBe('ROLE_SELECT');
      expect(s.round).toBe(1);
      expect(s.governorSeat).toBe(0);
      expect(s.selectorCursorSeat).toBe(0);
      expect(s.activeSeat).toBe(0);
      expect(s.actionSeq).toBe(0);
      expect(s.endTriggered).toBe(false);
      expect(s.faceup.length).toBe(e.faceup);
      expect(s.plantationDeck.length).toBe(e.deck);
      expect(s.plantationDiscard).toEqual([]);
      expect(s.quarrySupply).toBe(e.quarry);
      expect(s.ships.map((x) => x.capacity)).toEqual(e.ship);
      expect(s.ships.every((x) => x.kind === null && x.count === 0)).toBe(true);
      expect(s.colonistSupply).toBe(e.supply);
      expect(s.colonistShip).toBe(n);
      expect(s.vpPool).toBe(e.vp);
      expect(s.roles.role_settler).toEqual({ doubloons: 0, selectedBy: null });
      expect(rules.roleTypesInPlay.length).toBe(e.roles);
      expect(rules.roleTypesInPlay.includes('role_prospector')).toBe(n === 2 || n === 4);
      let bTotal = 0;
      for (const id of BUILDING_IDS) bTotal += s.buildingSupply[id];
      expect(bTotal).toBe(e.buildings);
      expect(s.buildingSupply.bld_small_indigo).toBe(n === 2 ? 2 : 4);
      expect(s.buildingSupply.bld_small_market).toBe(n === 2 ? 1 : 2);
      expect(s.buildingSupply.bld_city_hall).toBe(1);
      for (const p of s.players) {
        expect(p.doubloons).toBe(e.coins);
        expect(p.vp).toBe(0);
        expect(p.sanJuan).toBe(0);
        expect(p.buildings).toEqual([]);
        expect(p.staffed.quarries).toBe(0);
        expect(GOOD_IDS.every((g) => p.goods[g] === 0)).toBe(true);
      }
      expect(s.players.reduce((a, p) => a + p.island.plantations.plant_indigo, 0)).toBe(n === 2 ? 1 : 2);
      expect(s.players.reduce((a, p) => a + p.island.plantations.plant_corn, 0)).toBe(n === 4 ? 2 : 1);
      expect(s.players[0].island.plantations.plant_indigo).toBe(1);
      expect(s.players[0].island.plantations.plant_sugar).toBe(0);
      expect(s.players.reduce((a, p) => a + I.islandFilled(p), 0)).toBe(n);
      expect(s.faceup.every((t) => PLANTATION_IDS.includes(t))).toBe(true);
    }
  });

  it('E2: same seed reproduces the state, different seed changes the deck', () => {
    expect(JSON.stringify(mk(3, 'seed-a'))).toBe(JSON.stringify(mk(3, 'seed-a')));
    const a = mk(3, 'seed-a');
    const b = mk(3, 'seed-b');
    expect(a.plantationDeck.join()).not.toBe(b.plantationDeck.join());
    expect(a.faceup.join()).not.toBe(b.faceup.join());
  });

  it('E3: conservation invariants hold right after setup for 2/3/4 players', () => {
    for (const n of [2, 3, 4]) expect(I.checkInvariants(mk(n, 'inv-' + n))).toEqual([]);
  });

  it('E4: normalizeConfig keeps legal timeouts and falls back to 120', () => {
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 60 })).toEqual({ turnTimeoutSeconds: 60, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 120 })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 180 })).toEqual({ turnTimeoutSeconds: 180, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 300 })).toEqual({ turnTimeoutSeconds: 300, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 45 })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 'abc' })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.normalizeConfig!(null)).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.normalizeConfig!(42)).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.normalizeConfig!({ turnTimeoutSeconds: 180, difficulty: 'hard' })).toEqual({ turnTimeoutSeconds: 180, difficulty: 'hard' });
    expect(P.normalizeConfig!({ difficulty: 'godmode' })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(mk(3, 'cfg', { turnTimeoutSeconds: 180 }).config.turnTimeoutSeconds).toBe(180);
    expect(mk(3, 'cfg', { turnTimeoutSeconds: 999 }).config.turnTimeoutSeconds).toBe(120);
  });

  it('players can be passed in any order (sorted by seat) and keep their ids', () => {
    const roster = [
      { id: 'zoe', nickname: 'Zoe', seat: 2 },
      { id: 'amy', nickname: 'Amy', seat: 0 },
      { id: 'bob', nickname: 'Bob', seat: 1 },
    ];
    const s = P.setup({ players: roster, config: { ...DEFAULT_CONFIG }, rngSeed: 'order' });
    expect(s.players.map((p) => p.id)).toEqual(['amy', 'bob', 'zoe']);
    expect(s.players.map((p) => p.seat)).toEqual([0, 1, 2]);
    expect(P.getTurnInfo(s).activePlayerIds).toEqual(['amy']);
  });
});

/* ==========================================================================
 * role selection
 * ========================================================================== */

describe('role selection', () => {
  it('E5: illegal role picks (not your turn, taken role, prospector in 3p, unknown role)', () => {
    const s = mk(3);
    illegal(s, { type: 'SELECT_ROLE', role: 'role_settler' }, 'NOT_YOUR_TURN', 'p1');
    illegal(s, { type: 'SELECT_ROLE', role: 'role_prospector' }, 'ROLE_NOT_AVAILABLE');
    illegal(s, { type: 'SELECT_ROLE', role: 'role_unknown' as RoleId }, 'ROLE_NOT_AVAILABLE');
    illegal(s, { type: 'BUILDER_PASS' }, 'INVALID_ACTION');
  });

  it('E6/E7: selecting a role takes its coins; prospector gives +1 from the bank and has no action phase', () => {
    const s2 = edit(mk(2), (c) => {
      c.roles.role_settler.doubloons = 2;
    });
    const t = apply(s2, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(player(t, 'p0').doubloons).toBe(3 + 2);
    expect(t.roles.role_settler.doubloons).toBe(0);
    expect(t.roles.role_settler.selectedBy).toBe('p0');
    expect(t.picksThisRound.p0).toBe(1);

    const s4 = edit(mk(4), (c) => {
      c.roles.role_prospector.doubloons = 2;
    });
    const r = applyEv(s4, { type: 'SELECT_ROLE', role: 'role_prospector' });
    expect(player(r.next, 'p0').doubloons).toBe(3 + 2 + 1);
    expect(r.next.roles.role_prospector.doubloons).toBe(0);
    expect(r.next.currentRole).toBeNull();
    expect(r.next.phase).toBe('ROLE_SELECT');
    expect(r.next.activeSeat).toBe(1);
    expect(r.next.picksThisRound.p0).toBe(1);
    expect(r.events.map((e) => e.type)).toEqual(['ROLE_SELECTED']);
  });

  it('E8: 3-player round ends after everyone picked once; unselected roles gain 1 coin; governor moves', () => {
    let s = mk(3, 'round-3p');
    const picked: RoleId[] = [];
    const seen: number[] = [];
    let roundEnded = false;
    let guard = 0;
    while (!roundEnded && guard < 600) {
      guard += 1;
      expect(s.phase).not.toBe('GAME_OVER');
      if (s.phase === 'ROLE_SELECT') seen.push(s.activeSeat as number);
      const r = stepBot(s);
      for (const ev of r.events) {
        if (ev.type === 'ROLE_SELECTED') picked.push(ev.role as RoleId);
        if (ev.type === 'ROUND_ENDED') {
          roundEnded = true;
          expect(ev.unselected).toHaveLength(3);
          expect(ev.nextGovernorId).toBe('p1');
          expect(r.events.some((e) => e.type === 'ROUND_START')).toBe(true);
        }
      }
      s = r.next;
    }
    expect(seen).toEqual([0, 1, 2]);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(s.round).toBe(2);
    expect(s.governorSeat).toBe(1);
    expect(s.activeSeat).toBe(1);
    expect(s.phase).toBe('ROLE_SELECT');
    expect(P.getTurnInfo(s).phase).toBe('ROLE_SELECT');
    expect(ROLE_IDS.filter((r) => s.roles[r].doubloons > 0)).toHaveLength(3);
    expect(ROLE_IDS.every((r) => s.roles[r].selectedBy === null)).toBe(true);
  });

  it('E9: 2-player variant quota 3 — order G,O,G,O,G,O, one unselected role +1 coin', () => {
    let s = mk(2, 'round-2p');
    const seen: string[] = [];
    let roundEnds = 0;
    let unselectedLen = -1;
    while (s.round === 1 && s.phase !== 'GAME_OVER') {
      if (s.phase === 'ROLE_SELECT') seen.push(activeId(s));
      const r = stepBot(s);
      for (const ev of r.events) {
        if (ev.type === 'ROUND_ENDED') {
          roundEnds += 1;
          unselectedLen = (ev.unselected as unknown[]).length;
        }
      }
      s = r.next;
    }
    expect(seen).toEqual(['p0', 'p1', 'p0', 'p1', 'p0', 'p1']);
    expect(roundEnds).toBe(1);
    expect(unselectedLen).toBe(1);
    if (s.phase !== 'GAME_OVER' && s.phase === 'ROLE_SELECT') {
      expect(s.picksThisRound.p0).toBe(0);
      expect(s.picksThisRound.p1).toBe(0);
      const coins = s.roles.role_settler.doubloons + s.roles.role_mayor.doubloons + s.roles.role_builder.doubloons +
        s.roles.role_craftsman.doubloons + s.roles.role_trader.doubloons + s.roles.role_captain.doubloons + s.roles.role_prospector.doubloons;
      expect(coins).toBeGreaterThanOrEqual(1);
    }
  });

  it('E10: a role already taken this round cannot be taken again', () => {
    let s = mk(3, 'taken');
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
    // finish settler phase via bots
    s = runUntil(s, (x) => x.phase === 'ROLE_SELECT');
    expect(s.activeSeat).toBe(1);
    expect(s.roles.role_settler.selectedBy).toBe('p0');
    illegal(s, { type: 'SELECT_ROLE', role: 'role_settler' }, 'ROLE_ALREADY_TAKEN');
  });

  it('E11: non-selector cannot pick a role', () => {
    const s = mk(3, 'noturn');
    illegal(s, { type: 'SELECT_ROLE', role: 'role_mayor' }, 'NOT_YOUR_TURN', 'p2');
  });

  it('every role can be selected in a 4p game and every phase stays reachable', () => {
    const s4 = mk(4, 'all-roles');
    for (const role of ROLE_IDS) {
      const t = apply(s4, { type: 'SELECT_ROLE', role });
      expect(I.checkInvariants(t)).toEqual([]);
      expect(t.roles[role].selectedBy).toBe('p0');
    }
  });
});

/* ==========================================================================
 * settler
 * ========================================================================== */

describe('settler', () => {
  function settlerStart(s: IslandState, seat = 0): IslandState {
    return edit(s, (c) => {
      c.selectorCursorSeat = seat;
      c.activeSeat = seat;
    });
  }

  it('E12: chooser may take a quarry tile; a plain non-chooser may not', () => {
    const s0 = settlerStart(mk(3, 'settler-1'));
    const s1 = apply(s0, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s1.phase).toBe('SETTLER_PICK');
    expect(s1.activeSeat).toBe(0);
    expect(s1.faceup).toHaveLength(4);
    const faceBefore = s1.faceup.slice();
    const r = applyEv(s1, { type: 'SETTLER_PICK', tile: 'quarry' });
    expect(r.next.quarrySupply).toBe(7);
    expect(player(r.next, 'p0').island.quarries).toBe(1);
    expect(r.events[0]).toMatchObject({ type: 'TILE_TAKEN', actorId: 'p0', tile: 'quarry', source: 'quarry' });
    expect(r.next.phase).toBe('SETTLER_PICK');
    expect(r.next.activeSeat).toBe(1);
    expect(r.next.faceup).toEqual(faceBefore);
    illegal(r.next, { type: 'SETTLER_PICK', tile: 'quarry' }, 'QUARRY_UNAVAILABLE');
    const faceTile = r.next.faceup[0];
    const countBefore = r.next.faceup.filter((t) => t === faceTile).length;
    const r2 = apply(r.next, { type: 'SETTLER_PICK', tile: faceTile });
    expect(r2.faceup.filter((t) => t === faceTile).length).toBe(countBefore - 1);
    expect(r2.faceup.length).toBe(r.next.faceup.length - 1);
    expect(player(r2, 'p1').island.plantations[faceTile]).toBe(player(s1, 'p1').island.plantations[faceTile] + 1);
  });

  it('E13: construction hut lets a non-chooser take a quarry; empty supply or unstaffed hut does not', () => {
    const base = settlerStart(mk(3, 'settler-hut'));
    let s = apply(base, { type: 'SELECT_ROLE', role: 'role_settler' });
    s = apply(s, { type: 'SETTLER_PICK', tile: null });
    expect(s.activeSeat).toBe(1);
    illegal(s, { type: 'SETTLER_PICK', tile: 'quarry' }, 'QUARRY_UNAVAILABLE');

    const hut = addBuilding(base, 'p1', 'bld_construction_hut', 0);
    let s2 = apply(hut, { type: 'SELECT_ROLE', role: 'role_settler' });
    s2 = apply(s2, { type: 'SETTLER_PICK', tile: null });
    expect(s2.activeSeat).toBe(1);
    illegal(s2, { type: 'SETTLER_PICK', tile: 'quarry' }, 'QUARRY_UNAVAILABLE'); // hut has no colonist

    const staffedHut = addBuilding(base, 'p1', 'bld_construction_hut', 1);
    let s3 = apply(staffedHut, { type: 'SELECT_ROLE', role: 'role_settler' });
    s3 = apply(s3, { type: 'SETTLER_PICK', tile: null });
    expect(I.settlerPickOptions(s3, player(s3, 'p1'))).toContain('quarry');
    const before = s3.quarrySupply;
    const s4 = apply(s3, { type: 'SETTLER_PICK', tile: 'quarry' });
    expect(s4.quarrySupply).toBe(before - 1);
    expect(player(s4, 'p1').island.quarries).toBe(1);

    const noQuarry = edit(staffedHut, (c) => {
      c.quarrySupply = 0;
    });
    let s5 = apply(noQuarry, { type: 'SELECT_ROLE', role: 'role_settler' });
    s5 = apply(s5, { type: 'SETTLER_PICK', tile: null });
    expect(I.settlerPickOptions(s5, player(s5, 'p1'))).not.toContain('quarry');
    illegal(s5, { type: 'SETTLER_PICK', tile: 'quarry' }, 'QUARRY_UNAVAILABLE');
  });

  it('E14: each player picks once clockwise starting from the chooser; passing is legal', () => {
    let s = settlerStart(mk(3, 'settler-order'));
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
    const seats: number[] = [];
    while (s.phase === 'SETTLER_PICK') {
      seats.push(s.activeSeat as number);
      s = apply(s, { type: 'SETTLER_PICK', tile: null });
    }
    expect(seats).toEqual([0, 1, 2]);
    expect(s.phase).toBe('ROLE_SELECT');
    expect(s.activeSeat).toBe(1);
  });

  it('E15: unpicked face-up tiles are discarded and n+1 new tiles are drawn', () => {
    let s = settlerStart(mk(3, 'settler-refill'));
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
    const faceBefore = s.faceup.slice();
    const deckBefore = s.plantationDeck.slice();
    s = apply(s, { type: 'SETTLER_PICK', tile: null });
    s = apply(s, { type: 'SETTLER_PICK', tile: null });
    const r = applyEv(s, { type: 'SETTLER_PICK', tile: null });
    const rep = r.events.find((e) => e.type === 'TILES_REPLENISHED') as { discarded: string[]; drawn: string[] };
    expect(rep.discarded).toEqual(faceBefore);
    expect(rep.drawn).toEqual(deckBefore.slice(0, 4));
    expect(r.next.faceup).toEqual(deckBefore.slice(0, 4));
    expect(r.next.plantationDeck).toEqual(deckBefore.slice(4));
    expect(r.next.plantationDiscard).toEqual(faceBefore);
    expect(r.next.actionSeq).toBe(s.actionSeq + 1);
  });

  it('E16: an empty deck reshuffles the discard pile deterministically; both empty leaves the row short', () => {
    let s = settlerStart(mk(3, 'settler-reshuffle'));
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
    s = apply(s, { type: 'SETTLER_PICK', tile: null });
    s = apply(s, { type: 'SETTLER_PICK', tile: null });
    const lowDeck = edit(s, (c) => {
      c.plantationDiscard = ['plant_corn', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'plant_corn'];
      c.plantationDeck = [];
    });
    const r = applyEv(lowDeck, { type: 'SETTLER_PICK', tile: null });
    expect(r.next.reshuffleCount).toBe(lowDeck.reshuffleCount + 1);
    expect(r.next.faceup).toHaveLength(4);
    // 5 injected discard tiles + the 4 discarded face-up tiles = 9 shuffled, 4 drawn, 5 left in the deck
    expect(r.next.plantationDeck).toHaveLength(5);
    expect(r.next.plantationDiscard).toEqual([]);
    expect(r.next.plantationDeck.length + r.next.faceup.length + r.next.plantationDiscard.length).toBe(9);
    const again = apply(lowDeck, { type: 'SETTLER_PICK', tile: null });
    expect(again.faceup).toEqual(r.next.faceup);
    expect(again.plantationDeck).toEqual(r.next.plantationDeck);

    const emptyBoth = edit(s, (c) => {
      c.plantationDiscard = [];
      c.plantationDeck = [];
      c.faceup = [];
    });
    const r2 = applyEv(emptyBoth, { type: 'SETTLER_PICK', tile: null });
    const rep2 = r2.events.find((e) => e.type === 'TILES_REPLENISHED') as { discarded: string[]; drawn: string[] };
    expect(rep2.discarded).toEqual([]);
    expect(rep2.drawn).toEqual([]);
    expect(r2.next.faceup).toEqual([]);
    expect(r2.next.plantationDeck).toEqual([]);
  });

  it('E17: a player with 12 island tiles is skipped automatically', () => {
    const s0 = edit(mk(3, 'settler-full'), (c) => {
      c.selectorCursorSeat = 0;
    });
    const full = edit(s0, (c) => {
      const p = player(c, 'p0');
      p.island.plantations.plant_corn = 10;
      p.island.plantations.plant_indigo = 2;
    });
    expect(I.islandFilled(player(full, 'p0'))).toBe(12);
    const s = apply(full, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s.phase).toBe('SETTLER_PICK');
    expect(s.activeSeat).toBe(1);
    illegal(s, { type: 'SETTLER_PICK', tile: s.faceup[0] }, 'NOT_YOUR_TURN', 'p0');
  });

  it('E18: hacienda draws the deck top onto the island and never triggers hospice', () => {
    const base = addBuilding(edit(mk(3, 'hacienda'), (c) => { c.selectorCursorSeat = 0; }), 'p0', 'bld_hacienda', 1);
    const s = apply(base, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s.phase).toBe('SETTLER_HACIENDA');
    expect(s.activeSeat).toBe(0);
    const deckBefore = s.plantationDeck.slice();
    const filledBefore = I.islandFilled(player(s, 'p0'));
    illegal(s, { type: 'SETTLER_HACIENDA', draw: 'yes' as unknown as boolean }, 'INVALID_ACTION');
    const r = applyEv(s, { type: 'SETTLER_HACIENDA', draw: true });
    expect(player(r.next, 'p0').island.plantations[deckBefore[0]]).toBe(player(s, 'p0').island.plantations[deckBefore[0]] + 1);
    expect(I.islandFilled(player(r.next, 'p0'))).toBe(filledBefore + 1);
    expect(r.next.plantationDeck).toEqual(deckBefore.slice(1));
    expect(r.next.faceup).toEqual(s.faceup);
    expect(r.events[0]).toEqual({ type: 'HACIENDA_TILE', actorId: 'p0', tile: deckBefore[0] });
    expect(r.next.phase).toBe('SETTLER_PICK');
    expect(player(r.next, 'p0').staffed.plantations[deckBefore[0]]).toBe(0);

    const skip = applyEv(s, { type: 'SETTLER_HACIENDA', draw: false });
    expect(skip.events).toEqual([]);
    expect(skip.next.phase).toBe('SETTLER_PICK');
    expect(skip.next.plantationDeck).toEqual(deckBefore);

    const emptyDeck = edit(base, (c) => {
      c.plantationDeck = [];
    });
    const s2 = apply(emptyDeck, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s2.phase).toBe('SETTLER_PICK');
    illegal(s2, { type: 'SETTLER_HACIENDA', draw: true }, 'INVALID_ACTION');
  });

  it('E19: hacienda + construction hut chooser draws first and still takes only one tile', () => {
    const base = edit(mk(3, 'hac-hut'), (c) => { c.selectorCursorSeat = 0; });
    let s = addBuilding(base, 'p0', 'bld_hacienda', 1);
    s = addBuilding(s, 'p0', 'bld_construction_hut', 1);
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s.phase).toBe('SETTLER_HACIENDA');
    const qBefore = s.quarrySupply;
    s = apply(s, { type: 'SETTLER_HACIENDA', draw: true });
    expect(s.phase).toBe('SETTLER_PICK');
    expect(s.quarrySupply).toBe(qBefore);
    const opts = I.settlerPickOptions(s, player(s, 'p0'));
    expect(opts.filter((t) => t === 'quarry')).toHaveLength(1);
    const r = apply(s, { type: 'SETTLER_PICK', tile: 'quarry' });
    expect(r.quarrySupply).toBe(qBefore - 1);
    expect(player(r, 'p0').island.quarries).toBe(1);
    expect(r.activeSeat).toBe(1);
  });

  it('E20: hacienda drawing the 12th tile skips the normal pick', () => {
    const base = addBuilding(edit(mk(3, 'hac-12'), (c) => { c.selectorCursorSeat = 0; }), 'p0', 'bld_hacienda', 1);
    const nearFull = edit(base, (c) => {
      const p = player(c, 'p0');
      p.island.plantations.plant_corn = 10;
      p.island.plantations.plant_indigo = 1;
    });
    let s = apply(nearFull, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s.phase).toBe('SETTLER_HACIENDA');
    s = apply(s, { type: 'SETTLER_HACIENDA', draw: true });
    expect(I.islandFilled(player(s, 'p0'))).toBe(12);
    expect(s.activeSeat).toBe(1);
    expect(s.phase).toBe('SETTLER_PICK');
    illegal(s, { type: 'SETTLER_PICK', tile: null }, 'NOT_YOUR_TURN', 'p0');
  });

  it('E21: hospice puts a colonist on the normally picked tile (supply first, then ship)', () => {
    const base = edit(mk(3, 'hospice'), (c) => { c.selectorCursorSeat = 0; });
    const withHospice = addBuilding(base, 'p0', 'bld_hospice', 1);
    let s = apply(withHospice, { type: 'SELECT_ROLE', role: 'role_settler' });
    const tile = s.faceup[0];
    const supplyBefore = s.colonistSupply;
    const r = applyEv(s, { type: 'SETTLER_PICK', tile });
    expect(r.next.colonistSupply).toBe(supplyBefore - 1);
    expect(player(r.next, 'p0').staffed.plantations[tile]).toBe(1);
    const placed = r.events.find((e) => e.type === 'COLONIST_PLACED') as Record<string, unknown>;
    expect(placed).toMatchObject({ actorId: 'p0', where: 'plantation', id: tile, from: 'supply', reason: 'hospice' });

    const shipOnly = edit(withHospice, (c) => {
      c.colonistSupply = 0;
    });
    let s2 = apply(shipOnly, { type: 'SELECT_ROLE', role: 'role_settler' });
    const t2 = s2.faceup[0];
    const shipBefore = s2.colonistShip;
    const r2 = applyEv(s2, { type: 'SETTLER_PICK', tile: t2 });
    expect(r2.next.colonistShip).toBe(shipBefore - 1);
    expect((r2.events.find((e) => e.type === 'COLONIST_PLACED') as Record<string, unknown>).from).toBe('ship');

    const none = edit(withHospice, (c) => {
      c.colonistSupply = 0;
      c.colonistShip = 0;
    });
    let s3 = apply(none, { type: 'SELECT_ROLE', role: 'role_settler' });
    const r3 = applyEv(s3, { type: 'SETTLER_PICK', tile: s3.faceup[0] });
    expect(r3.events.some((e) => e.type === 'COLONIST_PLACED')).toBe(false);
    expect(player(r3.next, 'p0').staffed.plantations[s3.faceup[0]]).toBe(0);

    // quarry pick also receives the hospice colonist
    let s4 = apply(withHospice, { type: 'SELECT_ROLE', role: 'role_settler' });
    const r4 = applyEv(s4, { type: 'SETTLER_PICK', tile: 'quarry' });
    expect(player(r4.next, 'p0').staffed.quarries).toBe(1);
    expect(r4.events.find((e) => e.type === 'COLONIST_PLACED')).toMatchObject({ where: 'quarry', id: 'quarry' });

    // hacienda draw itself does not trigger hospice
    const both = addBuilding(withHospice, 'p0', 'bld_hacienda', 1);
    let s5 = apply(both, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(s5.phase).toBe('SETTLER_HACIENDA');
    const r5 = applyEv(s5, { type: 'SETTLER_HACIENDA', draw: true });
    expect(r5.events.some((e) => e.type === 'COLONIST_PLACED')).toBe(false);
    const r6 = applyEv(r5.next, { type: 'SETTLER_PICK', tile: r5.next.faceup[0] });
    expect(r6.events.filter((e) => e.type === 'COLONIST_PLACED')).toHaveLength(1);
  });

  it('E22: island tiles are never removed and staffed values never exceed island values', () => {
    let s = mk(3, 'mono');
    let prevTiles = s.players.map((p) => I.islandFilled(p));
    let prevTotal = prevTiles.reduce((a, b) => a + b, 0) + s.quarrySupply +
      PLANTATION_IDS.reduce((a, t) => a + s.plantationDeck.filter((x) => x === t).length + s.plantationDiscard.filter((x) => x === t).length + s.faceup.filter((x) => x === t).length, 0);
    let steps = 0;
    while (s.phase !== 'GAME_OVER' && steps < 60) {
      steps += 1;
      const r = stepBot(s);
      s = r.next;
      const tiles = s.players.map((p) => I.islandFilled(p));
      for (let i = 0; i < tiles.length; i += 1) expect(tiles[i]).toBeGreaterThanOrEqual(prevTiles[i]);
      const total = tiles.reduce((a, b) => a + b, 0) + s.quarrySupply +
        PLANTATION_IDS.reduce((a, t) => a + s.plantationDeck.filter((x) => x === t).length + s.plantationDiscard.filter((x) => x === t).length + s.faceup.filter((x) => x === t).length, 0);
      expect(total).toBe(prevTotal);
      prevTiles = tiles;
      prevTotal = total;
    }
  });
});

/* ==========================================================================
 * mayor
 * ========================================================================== */

describe('mayor', () => {
  function mayorStart(s: IslandState): IslandState {
    return edit(s, (c) => {
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
  }
  function mayorSelected(s: IslandState): { next: IslandState; events: Array<Record<string, unknown>> } {
    return applyEv(mayorStart(s), { type: 'SELECT_ROLE', role: 'role_mayor' });
  }

  it('E23: chooser takes 1 colonist from the supply as privilege; supply 0 means no privilege', () => {
    const r = mayorSelected(mk(3, 'mayor-priv'));
    expect(r.next.colonistSupply).toBe(54);
    expect(player(r.next, 'p0').sanJuan).toBe(1);
    expect(r.next.phase).toBe('MAYOR_TAKE');
    expect(r.next.activeSeat).toBe(0);
    expect(r.events.find((e) => e.type === 'COLONIST_TAKEN')).toMatchObject({ actorId: 'p0', from: 'supply', reason: 'privilege' });

    const noSupply = edit(mk(3, 'mayor-priv-0'), (c) => {
      c.colonistSupply = 0;
      c.selectorCursorSeat = 0;
    });
    const r2 = applyEv(noSupply, { type: 'SELECT_ROLE', role: 'role_mayor' });
    expect(player(r2.next, 'p0').sanJuan).toBe(0);
    expect(r2.events.some((e) => e.type === 'COLONIST_TAKEN')).toBe(false);
    expect(r2.next.phase).toBe('MAYOR_TAKE');
    expect(r2.next.colonistSupply).toBe(0);
  });

  it('E24: colonist ship picks go clockwise; passing removes the player from the take stage', () => {
    let s = mayorSelected(mk(3, 'mayor-take')).next;
    const seats: number[] = [];
    let r = applyEv(s, { type: 'MAYOR_TAKE', take: true });
    seats.push(s.activeSeat as number);
    expect(r.next.colonistShip).toBe(2);
    expect(player(r.next, 'p0').sanJuan).toBe(2);
    s = r.next;
    illegal(s, { type: 'MAYOR_TAKE', take: 'yes' as unknown as boolean }, 'INVALID_ACTION');
    r = applyEv(s, { type: 'MAYOR_TAKE', take: false });
    seats.push(s.activeSeat as number);
    s = r.next;
    expect(s.activeSeat).toBe(2);
    expect(I.checkInvariants(s)).toEqual([]);
    r = applyEv(s, { type: 'MAYOR_TAKE', take: false });
    seats.push(s.activeSeat as number);
    s = r.next;
    expect(s.activeSeat).toBe(0); // p1 and p2 passed, p0 is still eligible
    expect((s.roleState as { passed: string[] }).passed).toEqual(['p1', 'p2']);
    expect(s.colonistShip).toBe(2);
    expect(seats).toEqual([0, 1, 2]);
    // p0 drains the rest of the ship
    r = applyEv(s, { type: 'MAYOR_TAKE', take: true });
    expect(r.next.colonistShip).toBe(1);
    expect(r.next.activeSeat).toBe(0);
    r = applyEv(r.next, { type: 'MAYOR_TAKE', take: true });
    // the ship is empty now: p0 is auto-placed (T = 1 privilege + 3 taken = 4 >= 1 circle)
    // and the ship is refilled with need = max(3, 0) = 3
    expect(r.next.phase).toBe('ROLE_SELECT');
    expect(player(r.next, 'p0').staffed.plantations.plant_indigo).toBe(1);
    expect(player(r.next, 'p0').sanJuan).toBe(3);
    expect(r.next.colonistShip).toBe(3);
    expect(I.checkInvariants(r.next)).toEqual([]);
  });

  it('E25: leftover colonists stay on the ship when everyone passes; the refill is added on top', () => {
    let s = mayorSelected(mk(3, 'mayor-pass')).next;
    s = apply(s, { type: 'MAYOR_TAKE', take: false });
    s = apply(s, { type: 'MAYOR_TAKE', take: false });
    const r = applyEv(s, { type: 'MAYOR_TAKE', take: false });
    expect(r.next.colonistShip).toBe(6); // 3 left + need 3
    expect(r.next.colonistSupply).toBe(54 - 3);
    const refill = r.events.find((e) => e.type === 'COLONIST_SHIP_REFILLED');
    expect(refill).toMatchObject({ need: 3, added: 3, shortfall: false });
    expect(player(r.next, 'p0').sanJuan).toBe(0); // 1 privilege colonist placed on the island
    expect(r.next.phase).toBe('ROLE_SELECT');
  });

  it('E26: automatic placements (T >= C, T === 0, C === 0) create no MAYOR_PLACE decision', () => {
    // T >= C for p0: 1 privilege + 3 taken = 4 colonists, 1 circle (starting indigo)
    let s = mayorSelected(mk(3, 'mayor-auto')).next;
    s = apply(s, { type: 'MAYOR_TAKE', take: true }); // T = 2
    s = apply(s, { type: 'MAYOR_TAKE', take: false }); // p1 passes
    s = apply(s, { type: 'MAYOR_TAKE', take: false }); // p2 passes
    s = apply(s, { type: 'MAYOR_TAKE', take: true }); // T = 3, ship = 1
    const r = applyEv(s, { type: 'MAYOR_TAKE', take: true }); // T = 4, ship = 0 -> auto
    expect(player(r.next, 'p0').staffed.plantations.plant_indigo).toBe(1);
    expect(player(r.next, 'p0').staffed.plantations.plant_corn).toBe(0);
    expect(player(r.next, 'p0').staffed.quarries).toBe(0);
    expect(player(r.next, 'p0').sanJuan).toBe(3); // 4 - 1 circle
    expect(r.events.find((e) => e.type === 'COLONISTS_PLACED' && e.actorId === 'p0')).toMatchObject({ placed: 1, sanJuan: 3 });
    expect(r.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(r.next)).toEqual([]);

    // T === 0 for p1 and p2 (they pass and own no colonists): auto 0 once the take stage ends
    let s2 = mayorSelected(mk(3, 'mayor-zero')).next;
    s2 = apply(s2, { type: 'MAYOR_TAKE', take: false }); // p0 passes
    s2 = apply(s2, { type: 'MAYOR_TAKE', take: false }); // p1 passes
    expect(s2.phase).toBe('MAYOR_TAKE');
    expect(s2.activeSeat).toBe(2);
    const r2 = applyEv(s2, { type: 'MAYOR_TAKE', take: false }); // p2 passes -> take stage ends
    expect(r2.events.find((e) => e.type === 'COLONISTS_PLACED' && e.actorId === 'p1')).toMatchObject({ actorId: 'p1', placed: 0, sanJuan: 0 });
    expect(r2.events.find((e) => e.type === 'COLONISTS_PLACED' && e.actorId === 'p2')).toMatchObject({ actorId: 'p2', placed: 0, sanJuan: 0 });
    expect(r2.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(r2.next)).toEqual([]);

    // C === 0 with T > 0 for p0: all colonists go to San Juan
    let s3 = edit(mk(3, 'mayor-nocircle'), (c) => {
      c.selectorCursorSeat = 0;
      const p0 = player(c, 'p0');
      p0.island.plantations.plant_indigo -= 1;
      c.plantationDeck.push('plant_indigo');
      p0.sanJuan = 1; // one colonist already waiting in San Juan
      c.colonistSupply -= 1;
    });
    s3 = apply(s3, { type: 'SELECT_ROLE', role: 'role_mayor' }); // privilege -> T = 2
    s3 = apply(s3, { type: 'MAYOR_TAKE', take: false });
    s3 = apply(s3, { type: 'MAYOR_TAKE', take: false });
    const r3 = applyEv(s3, { type: 'MAYOR_TAKE', take: false });
    expect(r3.events.find((e) => e.type === 'COLONISTS_PLACED' && e.actorId === 'p0')).toMatchObject({ actorId: 'p0', placed: 0, sanJuan: 2 });
    expect(r3.next.phase).not.toBe('MAYOR_PLACE');
    expect(I.checkInvariants(r3.next)).toEqual([]);
  });

  it('E27: MAYOR_PLACE requires P = min(T, C) and rejects every malformed allocation without touching state', () => {
    // p0: T = 1 (privilege only), C = 3 (give 2 more fields) -> 0 < T < C -> decision at p0
    let s = giveTile(mk(3, 'mayor-place'), 'p0', 'plant_corn', 2);
    s = mayorSelected(s).next;
    s = apply(s, { type: 'MAYOR_TAKE', take: false });
    s = apply(s, { type: 'MAYOR_TAKE', take: false });
    const r = applyEv(s, { type: 'MAYOR_TAKE', take: false });
    expect(r.next.phase).toBe('MAYOR_PLACE');
    expect(r.next.activeSeat).toBe(0);
    s = r.next;
    const hints = I.getHints(s, 'p0');
    expect(hints.mayor.mustPlace).toBe(1);
    expect(hints.mayor.suggested).toBeTruthy();
    illegal(s, { type: 'MAYOR_PLACE', plantations: {} }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', plantations: { plant_indigo: 2 } }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', plantations: { plant_corn: 2 } }, 'INVALID_PLACEMENT'); // P = 1, got 2
    illegal(s, { type: 'MAYOR_PLACE', plantations: { plant_corn: 0.5 } }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', plantations: { plant_indigo: -1 } }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', plantations: { plant_tomato: 1 } as never }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', buildings: { bld_indigo: 1 } }, 'INVALID_PLACEMENT');
    illegal(s, { type: 'MAYOR_PLACE', quarries: 1 }, 'INVALID_PLACEMENT');
    const ok = apply(s, { type: 'MAYOR_PLACE', plantations: { plant_indigo: 1 } });
    expect(player(ok, 'p0').staffed.plantations.plant_indigo).toBe(1);
    expect(player(ok, 'p0').staffed.plantations.plant_corn).toBe(0);
    expect(player(ok, 'p0').sanJuan).toBe(0);
    expect(I.checkInvariants(ok)).toEqual([]);
    const suggested = I.suggestMayorPlacement(s, player(s, 'p0'));
    expect(I.checkInvariants(apply(s, suggested))).toEqual([]);
  });

  it('E27b: reassigning old staffed colonists (including removing them from a tile) is legal', () => {
    // p0: indigo + sugar + corn fields (C = 3), one old colonist on corn; privilege -> T = 2 < C
    let s0 = giveTile(giveTile(mk(3, 'mayor-reassign'), 'p0', 'plant_sugar', 1), 'p0', 'plant_corn', 1, 1);
    s0 = mayorSelected(s0).next;
    s0 = apply(s0, { type: 'MAYOR_TAKE', take: false });
    s0 = apply(s0, { type: 'MAYOR_TAKE', take: false });
    s0 = apply(s0, { type: 'MAYOR_TAKE', take: false });
    expect(s0.phase).toBe('MAYOR_PLACE');
    expect(player(s0, 'p0').sanJuan).toBe(1); // privilege colonist
    expect(player(s0, 'p0').staffed.plantations.plant_corn).toBe(1); // old colonist
    // P = min(T, C) = 2: move the old corn colonist to sugar, put the privilege colonist on indigo
    const ok = apply(s0, { type: 'MAYOR_PLACE', plantations: { plant_sugar: 1, plant_indigo: 1 } });
    expect(player(ok, 'p0').staffed.plantations.plant_corn).toBe(0);
    expect(player(ok, 'p0').staffed.plantations.plant_sugar).toBe(1);
    expect(player(ok, 'p0').staffed.plantations.plant_indigo).toBe(1);
    expect(player(ok, 'p0').sanJuan).toBe(0);
    expect(I.checkInvariants(ok)).toEqual([]);
  });

  it('E28: the ship refill need is max(players, empty building circles)', () => {
    // p1 owns a full and a small production building (3 + 3 empty circles); everybody passes the take stage,
    // so those circles stay empty and drive the refill need: max(3, 6) = 6
    let s = addBuilding(mk(3, 'mayor-need'), 'p1', 'bld_indigo', 0);
    s = addBuilding(s, 'p1', 'bld_sugar', 0);
    let cur = applyEv(mayorStart(s), { type: 'SELECT_ROLE', role: 'role_mayor' }).next; // ship 3, supply 54
    let lastEvents: Array<Record<string, unknown>> = [];
    while (cur.phase === 'MAYOR_TAKE') {
      const r = applyEv(cur, { type: 'MAYOR_TAKE', take: false });
      cur = r.next;
      lastEvents = r.events;
    }
    const refill = lastEvents.find((e) => e.type === 'COLONIST_SHIP_REFILLED');
    expect(refill).toMatchObject({ need: 6, added: 6, shortfall: false });
    expect(cur.colonistShip).toBe(3 + 6);
    expect(cur.colonistSupply).toBe(54 - 6);
    expect(cur.endTriggered).toBe(false);
    expect(cur.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(cur)).toEqual([]);

    // every small violet building has exactly 1 colonist circle: office + factory add only 1 + 1 empty circles,
    // so the need stays at the minimum (number of players = 3)
    let sv = addBuilding(mk(3, 'mayor-need-violet'), 'p1', 'bld_office', 0);
    sv = addBuilding(sv, 'p1', 'bld_factory', 0);
    let vcur = applyEv(mayorStart(sv), { type: 'SELECT_ROLE', role: 'role_mayor' }).next;
    let vEvents: Array<Record<string, unknown>> = [];
    while (vcur.phase === 'MAYOR_TAKE') {
      const r = applyEv(vcur, { type: 'MAYOR_TAKE', take: false });
      vcur = r.next;
      vEvents = r.events;
    }
    expect(vEvents.find((e) => e.type === 'COLONIST_SHIP_REFILLED')).toMatchObject({ need: 3, added: 3, shortfall: false });
    expect(vcur.colonistShip).toBe(3 + 3);
  });

  it('E29: supply below need triggers the colonists end condition and moves the rest onto the ship', () => {
    let s = addBuilding(mk(3, 'mayor-short'), 'p1', 'bld_indigo', 0);
    s = addBuilding(s, 'p1', 'bld_sugar', 0);
    s = edit(s, (c) => {
      const extra = c.colonistSupply - 2;
      c.colonistSupply = 2;
      c.colonistShip += extra; // park the missing colonists on the ship, conservation intact
    });
    let cur = applyEv(mayorStart(s), { type: 'SELECT_ROLE', role: 'role_mayor' }).next; // privilege: supply 1
    expect(cur.colonistSupply).toBe(1);
    const shipBefore = cur.colonistShip;
    let lastEvents: Array<Record<string, unknown>> = [];
    while (cur.phase === 'MAYOR_TAKE') {
      const r = applyEv(cur, { type: 'MAYOR_TAKE', take: false });
      cur = r.next;
      lastEvents = r.events;
    }
    expect(lastEvents.find((e) => e.type === 'COLONIST_SHIP_REFILLED')).toMatchObject({ need: 6, added: 1, shortfall: true });
    expect(cur.colonistSupply).toBe(0);
    expect(cur.colonistShip).toBe(shipBefore + 1); // the ship keeps its barrels + the last 1 from the supply
    expect(cur.endTriggered).toBe(true);
    expect(cur.endReasons).toContain('colonists');
    expect(cur.phase).toBe('ROLE_SELECT'); // the round still finishes normally
    expect(I.checkInvariants(cur)).toEqual([]);
  });

  it('E30: colonist conservation holds after every mayor action', () => {
    let s = mayorSelected(mk(3, 'mayor-inv')).next;
    expect(I.checkInvariants(s)).toEqual([]);
    while (s.phase === 'MAYOR_TAKE' || s.phase === 'MAYOR_PLACE') {
      const r = stepBot(s);
      s = r.next;
      expect(I.checkInvariants(s)).toEqual([]);
    }
  });
});

/* ==========================================================================
 * builder
 * ========================================================================== */

describe('builder', () => {
  function builderState(s: IslandState, seat = 0): IslandState {
    return setPhase(s, 'BUILDER', seat, 'role_builder', { chooserId: 'p' + seat, chooserSeat: seat, actorIndex: 0 });
  }

  it('E31: cost = max(0, base - min(quarries, column limit) - chooser)', () => {
    const s = edit(mk(3, 'bld-cost'), (c) => {
      player(c, 'p0').staffed.quarries = 3;
    });
    const p = player(s, 'p0');
    expect(I.buildCostFields(p, 'bld_construction_hut', false).cost).toBe(1);
    expect(I.buildCostFields(p, 'bld_office', false).cost).toBe(3);
    expect(I.buildCostFields(p, 'bld_harbor', false).cost).toBe(5);
    expect(I.buildCostFields(p, 'bld_city_hall', false).cost).toBe(7);
    expect(I.buildCostFields(p, 'bld_harbor', true)).toMatchObject({ baseCost: 8, quarryDiscount: 3, privilegeDiscount: 1, cost: 4 });
    expect(I.buildCostFields(p, 'bld_city_hall', true).cost).toBe(6);
    expect(I.buildCostFields(p, 'bld_construction_hut', true).cost).toBe(0);
    const oneQuarry = edit(mk(3, 'bld-cost-1'), (c) => {
      player(c, 'p0').staffed.quarries = 1;
    });
    expect(I.buildCostFields(player(oneQuarry, 'p0'), 'bld_small_indigo', true).cost).toBe(0);
    expect(I.buildCostFields(player(oneQuarry, 'p0'), 'bld_small_indigo', false).cost).toBe(0);
    expect(I.buildCostFields(player(oneQuarry, 'p0'), 'bld_small_sugar', true).cost).toBe(0); // 2 - 1 - 1
    expect(I.buildCostFields(player(oneQuarry, 'p0'), 'bld_small_sugar', false).cost).toBe(1); // 2 - 1
    // column limits still cap the discount for columns 1..3
    const capped = edit(mk(3, 'bld-cost-cap'), (c) => {
      player(c, 'p0').staffed.quarries = 3;
    });
    expect(I.buildCostFields(player(capped, 'p0'), 'bld_small_market', false)).toMatchObject({ quarryDiscount: 1, cost: 0 });
    expect(I.buildCostFields(player(capped, 'p0'), 'bld_hospice', false)).toMatchObject({ quarryDiscount: 2, cost: 2 });
    expect(I.buildCostFields(player(capped, 'p0'), 'bld_factory', false)).toMatchObject({ quarryDiscount: 3, cost: 4 });
  });

  it('E32: builder order clockwise, pass is legal, chooser pass gets no coin, broke players skip', () => {
    let s = mk(3, 'bld-order');
    s = edit(s, (c) => {
      player(c, 'p0').doubloons = 5;
      player(c, 'p1').doubloons = 5;
      player(c, 'p2').doubloons = 5;
    });
    s = apply(s, { type: 'SELECT_ROLE', role: 'role_builder' });
    expect(s.phase).toBe('BUILDER');
    expect(s.activeSeat).toBe(0);
    const coin0 = player(s, 'p0').doubloons;
    s = apply(s, { type: 'BUILDER_PASS' });
    expect(s.activeSeat).toBe(1);
    s = apply(s, { type: 'BUILDER_PASS' });
    expect(s.activeSeat).toBe(2);
    s = apply(s, { type: 'BUILDER_PASS' });
    expect(player(s, 'p0').doubloons).toBe(coin0); // no +1 coin for the chooser passing
    expect(s.phase).toBe('ROLE_SELECT');
    expect(s.activeSeat).toBe(1);

    const broke = edit(mk(3, 'bld-skip'), (c) => {
      player(c, 'p0').doubloons = 5;
      player(c, 'p1').doubloons = 0;
      player(c, 'p2').doubloons = 0;
    });
    let b = apply(broke, { type: 'SELECT_ROLE', role: 'role_builder' });
    expect(b.activeSeat).toBe(0);
    b = apply(b, { type: 'BUILDER_PASS' });
    expect(b.phase).toBe('ROLE_SELECT');
    expect(b.activeSeat).toBe(1);
  });

  it('E33: illegal builds (unknown id, no supply, already owned, no money, no spaces) leave state untouched', () => {
    const base = edit(builderState(mk(3, 'bld-illegal')), (c) => {
      player(c, 'p0').doubloons = 20;
    });
    illegal(base, { type: 'BUILDER_BUILD', buildingId: 'bld_unknown' as BuildingId }, 'BUILDING_UNAVAILABLE');
    const noSupply = edit(base, (c) => {
      c.buildingSupply.bld_small_sugar = 0;
    });
    illegal(noSupply, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' }, 'BUILDING_UNAVAILABLE');
    const owned = addBuilding(base, 'p0', 'bld_hacienda', 0);
    illegal(owned, { type: 'BUILDER_BUILD', buildingId: 'bld_hacienda' }, 'ALREADY_OWNED');
    const broke = edit(base, (c) => {
      player(c, 'p0').doubloons = 0;
    });
    illegal(broke, { type: 'BUILDER_BUILD', buildingId: 'bld_hacienda' }, 'NOT_ENOUGH_MONEY');
    const full = edit(base, (c) => {
      player(c, 'p0').citySpacesUsed = 11;
    });
    illegal(full, { type: 'BUILDER_BUILD', buildingId: 'bld_city_hall' }, 'NOT_ENOUGH_SPACES');
    const zero = edit(base, (c) => {
      player(c, 'p0').citySpacesUsed = 12;
    });
    illegal(zero, { type: 'BUILDER_BUILD', buildingId: 'bld_hacienda' }, 'NOT_ENOUGH_SPACES');
    illegal(base, { type: 'TRADER_SELL', good: null }, 'INVALID_ACTION');
  });

  it('E34: building pays the discounted cost, consumes supply, takes city spaces and emits discounts', () => {
    const base = edit(builderState(mk(3, 'bld-pay')), (c) => {
      player(c, 'p0').doubloons = 2;
      player(c, 'p1').doubloons = 0;
      player(c, 'p2').doubloons = 0;
    });
    const r = applyEv(base, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(player(r.next, 'p0').doubloons).toBe(1); // 2 - 1 (chooser privilege)
    expect(r.next.buildingSupply.bld_small_sugar).toBe(3); // 4 - 1
    expect(player(r.next, 'p0').buildings).toEqual([{ id: 'bld_small_sugar', colonists: 0 }]);
    expect(player(r.next, 'p0').citySpacesUsed).toBe(1);
    expect(r.events.find((e) => e.type === 'BUILDING_BUILT')).toEqual({
      type: 'BUILDING_BUILT',
      actorId: 'p0',
      buildingId: 'bld_small_sugar',
      paid: 1,
      quarryDiscount: 0,
      privilegeDiscount: 1,
    });
    expect(I.checkInvariants(r.next)).toEqual([]);

    const nonChooser = edit(
      setPhase(mk(3, 'bld-pay2'), 'BUILDER', 1, 'role_builder', { chooserId: 'p0', chooserSeat: 0, actorIndex: 1 }),
      (c) => {
        player(c, 'p0').doubloons = 50;
        player(c, 'p1').doubloons = 5;
        player(c, 'p2').doubloons = 0;
      },
    );
    const r2 = applyEv(nonChooser, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(player(r2.next, 'p1').doubloons).toBe(3); // 5 - 2, no privilege
    expect(r2.events.find((e) => e.type === 'BUILDING_BUILT')).toMatchObject({ paid: 2, privilegeDiscount: 0 });
  });

  it('E35: filling the 12th city space triggers the city12 end condition, game continues then ends', () => {
    let s = builderState(mk(3, 'bld-city12'));
    for (const id of ['bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house', 'bld_factory', 'bld_university'] as BuildingId[]) {
      s = addBuilding(s, 'p0', id, 0); // 4 x 2 spaces + 1 + 1 = 10 used
    }
    s = edit(s, (c) => {
      player(c, 'p0').doubloons = 10;
      player(c, 'p1').doubloons = 0;
      player(c, 'p2').doubloons = 0;
    });
    expect(player(s, 'p0').citySpacesUsed).toBe(10);
    const r = applyEv(s, { type: 'BUILDER_BUILD', buildingId: 'bld_city_hall' });
    expect(player(r.next, 'p0').citySpacesUsed).toBe(12);
    expect(r.next.endTriggered).toBe(true);
    expect(r.next.endReasons).toEqual(['city12']);
    expect(r.next.phase).toBe('ROLE_SELECT');
    expect(r.next.activeSeat).toBe(1);
    s = r.next;
    const final = runUntil(s, (x) => x.phase === 'GAME_OVER');
    expect(final.endReasons).toContain('city12');
    expect(final.rankings).toBeTruthy();
    expect(I.checkInvariants(final)).toEqual([]);
  });

  it('E36: building supplies are conserved per id and copies are limited', () => {
    for (const n of [2, 3, 4]) {
      let s = mk(n, 'bld-supply-' + n);
      for (const id of BUILDING_IDS) {
        expect(s.buildingSupply[id]).toBeGreaterThanOrEqual(1);
      }
      for (let i = 0; i < n; i += 1) {
        s = addBuilding(s, 'p' + i, 'bld_small_indigo', 0);
        expect(s.buildingSupply.bld_small_indigo).toBe((n === 2 ? 2 : 4) - (i + 1));
      }
      expect(I.checkInvariants(s)).toEqual([]);
      expect(s.buildingSupply.bld_city_hall).toBe(1);
      expect(s.buildingSupply.bld_small_market).toBe((n === 2 ? 1 : 2) - 0);
    }
  });

  it('E37: a staffed university gives the new building 1 colonist (supply, then ship); multi-circle gets 1', () => {
    let base = edit(builderState(mk(3, 'bld-uni')), (c) => {
      player(c, 'p0').doubloons = 20;
      player(c, 'p1').doubloons = 0;
      player(c, 'p2').doubloons = 0;
    });
    base = addBuilding(base, 'p0', 'bld_university', 1);
    const supplyBefore = base.colonistSupply;
    const r = applyEv(base, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(player(r.next, 'p0').buildings.find((b) => b.id === 'bld_small_sugar')).toEqual({ id: 'bld_small_sugar', colonists: 1 });
    expect(r.next.colonistSupply).toBe(supplyBefore - 1);
    expect(r.events.find((e) => e.type === 'COLONIST_PLACED')).toMatchObject({ where: 'building', id: 'bld_small_sugar', from: 'supply', reason: 'university' });
    expect(I.checkInvariants(r.next)).toEqual([]);

    const big = applyEv(base, { type: 'BUILDER_BUILD', buildingId: 'bld_sugar' });
    expect(player(big.next, 'p0').buildings.find((b) => b.id === 'bld_sugar')).toEqual({ id: 'bld_sugar', colonists: 1 });

    const shipOnly = edit(base, (c) => {
      c.colonistSupply = 0;
    });
    const r2 = applyEv(shipOnly, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(r2.next.colonistShip).toBe(shipOnly.colonistShip - 1);
    expect(r2.events.find((e) => e.type === 'COLONIST_PLACED')).toMatchObject({ from: 'ship' });

    const none = edit(base, (c) => {
      c.colonistSupply = 0;
      c.colonistShip = 0;
    });
    const r3 = applyEv(none, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(player(r3.next, 'p0').buildings.find((b) => b.id === 'bld_small_sugar')).toEqual({ id: 'bld_small_sugar', colonists: 0 });
    expect(r3.events.some((e) => e.type === 'COLONIST_PLACED')).toBe(false);

    const unstaffed = addBuilding(
      edit(builderState(mk(3, 'bld-uni-0')), (c) => {
        player(c, 'p0').doubloons = 20;
      }),
      'p0',
      'bld_university',
      0,
    );
    const r4 = applyEv(unstaffed, { type: 'BUILDER_BUILD', buildingId: 'bld_small_sugar' });
    expect(player(r4.next, 'p0').buildings.find((b) => b.id === 'bld_small_sugar')).toEqual({ id: 'bld_small_sugar', colonists: 0 });
  });
});

/* ==========================================================================
 * craftsman
 * ========================================================================== */

describe('craftsman', () => {
  function roleSelect(s: IslandState, seat = 0): IslandState {
    return edit(s, (c) => {
      c.phase = 'ROLE_SELECT';
      c.activeSeat = seat;
      c.selectorCursorSeat = seat;
      c.currentRole = null;
      c.roleState = null;
    });
  }
  function sugarWorks(s: IslandState, pid: string, fields: number, colonists: number): IslandState {
    // adds `fields` sugar fields on top of what the player already owns, staffs all of them,
    // and gives the player a bld_sugar with `colonists` colonists (all taken from the real pools)
    const existing = player(s, pid).island.plantations.plant_sugar;
    const add = Math.max(0, fields - existing);
    const staffNeed = Math.max(0, fields - player(s, pid).staffed.plantations.plant_sugar);
    let out = giveTile(s, pid, 'plant_sugar', add, staffNeed);
    out = addBuilding(out, pid, 'bld_sugar', colonists);
    return out;
  }

  it('E38: production raw = corn fields, or min(staffed fields, staffed production building circles)', () => {
    let s = sugarWorks(mk(3, 'craft-raw'), 'p0', 4, 3);
    s = giveTile(s, 'p0', 'plant_corn', 2, 2);
    const raw = I.rawProductionFor(player(s, 'p0'));
    expect(raw.good_sugar).toBe(3);
    expect(raw.good_corn).toBe(2);
    expect(raw.good_indigo).toBe(0);

    const small = addBuilding(mk(3, 'craft-raw-small'), 'p0', 'bld_small_indigo', 1);
    const indigoOnly = giveTile(small, 'p0', 'plant_indigo', 2, 3); // 1 starting + 2 = 3 fields
    expect(I.rawProductionFor(player(indigoOnly, 'p0')).good_indigo).toBe(1);
  });

  it('E38b: selecting the craftsman resolves production clockwise and starts CRAFTSMAN only for the chooser', () => {
    let s = sugarWorks(mk(3, 'craft-flow'), 'p0', 4, 3);
    s = roleSelect(s);
    const r = applyEv(s, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(player(r.next, 'p0').goods.good_sugar).toBe(3);
    expect(r.next.goodsSupply.good_sugar).toBe(11 - 3);
    expect(r.next.phase).toBe('CRAFTSMAN');
    expect(r.next.activeSeat).toBe(0);
    expect(r.events.find((e) => e.type === 'GOODS_PRODUCED')).toMatchObject({ actorId: 'p0', produced: { good_sugar: 3 }, factoryIncome: 0 });
  });

  it('E39: supply is handed out first-come-first-served in clockwise order', () => {
    let s = sugarWorks(mk(3, 'craft-supply'), 'p0', 3, 3);
    s = sugarWorks(s, 'p1', 2, 2);
    s = edit(s, (c) => {
      const moved = c.goodsSupply.good_sugar - 4;
      c.goodsSupply.good_sugar = 4;
      player(c, 'p2').goods.good_sugar += moved; // barrels moved to another store, conservation intact
    });
    s = roleSelect(s);
    const p2Sugar = player(s, 'p2').goods.good_sugar;
    const r = applyEv(s, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(player(r.next, 'p0').goods.good_sugar).toBe(3);
    expect(player(r.next, 'p1').goods.good_sugar).toBe(1);
    expect(player(r.next, 'p2').goods.good_sugar).toBe(p2Sugar);
    expect(r.next.goodsSupply.good_sugar).toBe(0);
    expect(r.next.phase).not.toBe('CRAFTSMAN'); // chooser produced, but supply is empty for the extra pick
  });

  it('E39b: corn needs no production building; empty corn supply is reported as blocked raw output', () => {
    let s = giveTile(mk(3, 'craft-corn-block'), 'p0', 'plant_corn', 1, 1);
    s = roleSelect(s);
    const cur = apply(s, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(I.getHints(cur, 'p0').craftsman.production.good_corn).toEqual({ raw: 1, got: 1 });
    expect(cur.phase).toBe('CRAFTSMAN');
    expect(player(cur, 'p0').goods.good_corn).toBe(1);

    const starved = drainSupply(s, 'good_corn');
    const r = applyEv(starved, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(player(r.next, 'p0').goods.good_corn).toBe(0);
    expect(r.events.find((e) => e.type === 'GOODS_PRODUCED' && e.actorId === 'p0')).toMatchObject({
      produced: {},
      blocked: { good_corn: 1 },
    });
    expect(r.next.phase).not.toBe('CRAFTSMAN');
    expect(I.checkInvariants(r.next)).toEqual([]);
  });

  it('E40: privilege extra pick requires own production and remaining supply; null passes; illegal goods rejected', () => {
    let s = giveTile(mk(3, 'craft-priv'), 'p0', 'plant_corn', 2, 2);
    s = roleSelect(s);
    const cur = apply(s, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(cur.phase).toBe('CRAFTSMAN');
    expect(I.getHints(cur, 'p0').craftsman.privilegeOptions).toEqual(['good_corn']);
    expect(I.getHints(cur, 'p0').craftsman.production.good_corn).toEqual({ raw: 2, got: 2 });
    expect(I.checkInvariants(cur)).toEqual([]);
    illegal(cur, { type: 'CRAFTSMAN_EXTRA', good: 'good_sugar' }, 'GOOD_NOT_PRODUCIBLE');
    illegal(cur, { type: 'CRAFTSMAN_EXTRA', good: 'good_indigo' }, 'GOOD_NOT_PRODUCIBLE'); // no production of it
    const pass = apply(cur, { type: 'CRAFTSMAN_EXTRA', good: null });
    expect(player(pass, 'p0').goods.good_corn).toBe(2);
    expect(pass.phase).not.toBe('CRAFTSMAN');
    expect(pass.currentRole).toBeNull();
    expect(I.checkInvariants(pass)).toEqual([]);

    const took = applyEv(cur, { type: 'CRAFTSMAN_EXTRA', good: 'good_corn' });
    expect(player(took.next, 'p0').goods.good_corn).toBe(3);
    expect(took.next.goodsSupply.good_corn).toBe(10 - 2 - 1);
    expect(took.events.find((e) => e.type === 'EXTRA_GOOD_TAKEN')).toMatchObject({ actorId: 'p0', good: 'good_corn' });
    expect(I.checkInvariants(took.next)).toEqual([]);

    // raw production exists but the supply is empty -> the extra pick is rejected with SUPPLY_EMPTY
    const withSupply = drainSupply(cur, 'good_corn', 'p1');
    illegal(withSupply, { type: 'CRAFTSMAN_EXTRA', good: 'good_corn' }, 'SUPPLY_EMPTY');
    expect(I.checkInvariants(withSupply)).toEqual([]);

    const noProduction = drainSupply(roleSelect(sugarWorks(mk(3, 'craft-none'), 'p0', 3, 3)), 'good_sugar');
    const r2 = applyEv(noProduction, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(player(r2.next, 'p0').goods.good_sugar).toBe(0);
    expect(r2.next.phase).not.toBe('CRAFTSMAN');
    expect(r2.next.currentRole).toBeNull();
    expect(r2.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(r2.next)).toEqual([]);
  });

  it('E41: factory income follows the number of kinds actually produced', () => {
    const build = (kinds: number, supply?: Partial<Record<GoodId, number>>): IslandState => {
      let s = mk(3, 'craft-factory-' + kinds);
      s = addBuilding(s, 'p0', 'bld_factory', 1);
      if (kinds >= 1) s = giveTile(s, 'p0', 'plant_corn', 1, 1);
      if (kinds >= 2) s = sugarWorks(s, 'p0', 1, 1);
      if (kinds >= 3) {
        s = addBuilding(s, 'p0', 'bld_indigo', 1);
        s = giveTile(s, 'p0', 'plant_indigo', 1, 1);
      }
      s = roleSelect(s);
      if (supply) {
        s = edit(s, (c) => {
          for (const g of GOOD_IDS) {
            if (supply[g] === undefined) continue;
            const target = supply[g] as number;
            const moved = c.goodsSupply[g] - target;
            if (moved < 0) throw new Error('cannot create goods out of thin air: ' + g);
            c.goodsSupply[g] = target;
            player(c, 'p2').goods[g] += moved; // park the removed barrels, conservation intact
          }
        });
      }
      return s;
    };
    for (const [kinds, income] of [[0, 0], [1, 0], [2, 1], [3, 2]] as const) {
      const s = build(kinds);
      const before = player(s, 'p0').doubloons;
      const r = applyEv(s, { type: 'SELECT_ROLE', role: 'role_craftsman' });
      expect(player(r.next, 'p0').doubloons - before).toBe(income);
      expect(r.events.find((e) => e.type === 'GOODS_PRODUCED')).toMatchObject({ actorId: 'p0', factoryIncome: income });
      expect(I.checkInvariants(r.next)).toEqual([]);
    }
    // actual production (not raw) decides: corn supply 0 → only 1 kind produced → 0 income
    const blocked = build(2, { good_corn: 0 });
    const r = applyEv(blocked, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(r.events.find((e) => e.type === 'GOODS_PRODUCED')).toMatchObject({ actorId: 'p0', factoryIncome: 0 });
    // unstaffed factory gives nothing
    let unstaffed = addBuilding(roleSelect(sugarWorks(mk(3, 'craft-factory-off'), 'p0', 1, 1)), 'p0', 'bld_factory', 0);
    const beforeU = player(unstaffed, 'p0').doubloons;
    const rU = applyEv(unstaffed, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(player(rU.next, 'p0').doubloons).toBe(beforeU);
  });
});

/* ==========================================================================
 * trader
 * ========================================================================== */

describe('trader', () => {
  function traderPhase(s: IslandState, seat = 0, chooserSeat = 0, actorIndex = 0): IslandState {
    return edit(s, (c) => {
      satisfyAllQuota(c);
      c.phase = 'TRADER';
      c.activeSeat = seat;
      c.currentRole = 'role_trader';
      c.roleState = { chooserId: 'p' + chooserSeat, chooserSeat, actorIndex };
    });
  }
  function giveGoods(s: IslandState, pid: string, goods: Partial<Record<GoodId, number>>): IslandState {
    return edit(s, (c) => {
      const p = player(c, pid);
      for (const g of GOOD_IDS) {
        if (goods[g] !== undefined) {
          p.goods[g] += goods[g] as number;
          c.goodsSupply[g] -= goods[g] as number;
        }
      }
    });
  }

  it('E42: sell price = base + chooser + small market + large market; non-choosers get no bonus', () => {
    let s = mk(3, 'trader-price');
    s = addBuilding(s, 'p0', 'bld_small_market', 1);
    s = addBuilding(s, 'p0', 'bld_large_market', 1);
    s = giveGoods(s, 'p0', { good_indigo: 1, good_corn: 1 });
    s = giveGoods(s, 'p1', { good_corn: 1 });
    s = traderPhase(s);
    expect(I.traderPrice(s, player(s, 'p0'), 'good_indigo')).toEqual({ good: 'good_indigo', price: 5, basePrice: 1, privileged: true, marketBonus: 3 });
    expect(I.traderPrice(s, player(s, 'p0'), 'good_corn')).toEqual({ good: 'good_corn', price: 4, basePrice: 0, privileged: true, marketBonus: 3 });
    expect(I.traderPrice(s, player(s, 'p1'), 'good_indigo')).toEqual({ good: 'good_indigo', price: 1, basePrice: 1, privileged: false, marketBonus: 0 });
    const r = applyEv(s, { type: 'TRADER_SELL', good: 'good_indigo' });
    expect(player(r.next, 'p0').doubloons).toBe(2 + 5);
    expect(r.next.tradingHouse).toEqual(['good_indigo']);
    expect(r.events.find((e) => e.type === 'GOOD_SOLD')).toEqual({
      type: 'GOOD_SOLD',
      actorId: 'p0',
      good: 'good_indigo',
      price: 5,
      privileged: true,
      marketBonus: 3,
    });
    // p1 sells corn at base 0 without privileges; the phase moves straight on to p1
    expect(r.next.phase).toBe('TRADER');
    expect(r.next.activeSeat).toBe(1);
    const r2 = applyEv(r.next, { type: 'TRADER_SELL', good: 'good_corn' });
    expect(r2.events.find((e) => e.type === 'GOOD_SOLD')).toMatchObject({ actorId: 'p1', good: 'good_corn', price: 0, privileged: false, marketBonus: 0 });
    expect(player(r2.next, 'p1').doubloons).toBe(2);
    expect(r2.next.tradingHouse).toEqual(['good_indigo', 'good_corn']);
    expect(r2.next.phase).toBe('ROLE_SELECT'); // p2 has nothing to sell and the round quota is filled
  });

  it('E43: duplicate goods need a staffed office; the 4th barrel ends the phase immediately', () => {
    let s = giveGoods(mk(3, 'trader-dup'), 'p1', { good_sugar: 1 });
    s = edit(s, (c) => {
      const moved = 1;
      c.goodsSupply.good_sugar -= moved;
      c.tradingHouse = ['good_sugar'];
    });
    s = traderPhase(s, 1, 0, 1);
    expect(I.sellableList(s, player(s, 'p1'))).toEqual([]);
    illegal(s, { type: 'TRADER_SELL', good: 'good_sugar' }, 'DUPLICATE_GOOD');
    const withOffice = addBuilding(s, 'p1', 'bld_office', 1);
    expect(I.sellableList(withOffice, player(withOffice, 'p1'))).toHaveLength(1);
    const ok = apply(withOffice, { type: 'TRADER_SELL', good: 'good_sugar' });
    expect(ok.tradingHouse).toEqual(['good_sugar', 'good_sugar']);
    expect(player(ok, 'p1').doubloons).toBe(2 + 2); // base 2, not chooser

    // 4th barrel: phase ends at once even though p1 still has goods
    let f = giveGoods(mk(3, 'trader-full'), 'p0', { good_coffee: 1 });
    f = giveGoods(f, 'p1', { good_corn: 1 });
    f = fillHouse(f, ['good_corn', 'good_indigo', 'good_sugar']);
    f = traderPhase(f, 0, 0, 0);
    expect(f.tradingHouse).toHaveLength(3);
    const r = applyEv(f, { type: 'TRADER_SELL', good: 'good_coffee' });
    expect(r.next.tradingHouse).toEqual([]);
    expect(r.events.some((e) => e.type === 'TRADING_HOUSE_EMPTIED')).toBe(true);
    expect(r.next.phase).not.toBe('TRADER');
    expect(player(r.next, 'p1').goods.good_corn).toBe(1); // p1 never got a turn
    expect(I.checkInvariants(r.next)).toEqual([]);
  });

  it('E44: trade house empties and returns all barrels only when it ends with exactly 4', () => {
    const f = giveGoods(traderPhase(mk(3, 'trader-empty')), 'p0', { good_coffee: 1 });
    const s0 = fillHouse(f, ['good_corn', 'good_indigo', 'good_sugar', 'good_corn']);
    // 4 barrels already → no sellable options at all
    expect(I.sellableList(s0, player(s0, 'p0'))).toEqual([]);
    let s1 = fillHouse(f, ['good_corn', 'good_indigo', 'good_sugar']);
    const supplyBefore = s1.goodsSupply.good_corn + s1.goodsSupply.good_indigo + s1.goodsSupply.good_sugar;
    const r = applyEv(s1, { type: 'TRADER_SELL', good: 'good_coffee' });
    expect(r.next.tradingHouse).toEqual([]);
    const emp = r.events.find((e) => e.type === 'TRADING_HOUSE_EMPTIED') as { goods: string[] };
    expect(emp.goods).toEqual(['good_corn', 'good_indigo', 'good_sugar', 'good_coffee']);
    const supplyAfter = r.next.goodsSupply.good_corn + r.next.goodsSupply.good_indigo + r.next.goodsSupply.good_sugar;
    expect(supplyAfter).toBe(supplyBefore + 3);
    expect(I.checkInvariants(r.next)).toEqual([]);

    // fewer than 4 stays
    const under = applyEv(f, { type: 'TRADER_SELL', good: 'good_coffee' });
    expect(under.next.tradingHouse).toEqual(['good_coffee']);
    expect(under.events.some((e) => e.type === 'TRADING_HOUSE_EMPTIED')).toBe(false);
    expect(I.checkInvariants(under.next)).toEqual([]);
    expect(under.next.tradingHouse.length).toBe(1);
  });

  it('E45: trader order clockwise, pass ends that player only, players without goods are skipped', () => {
    let s = mk(3, 'trader-order');
    s = giveGoods(s, 'p0', { good_corn: 1 });
    s = giveGoods(s, 'p2', { good_sugar: 1 });
    s = traderPhase(s);
    expect(s.activeSeat).toBe(0);
    const a = apply(s, { type: 'TRADER_SELL', good: 'good_corn' });
    expect(a.activeSeat).toBe(2); // p1 has nothing to sell and is skipped
    expect(a.tradingHouse).toEqual(['good_corn']);
    const b = apply(a, { type: 'TRADER_SELL', good: null }); // p2 passes
    expect(b.phase).toBe('ROLE_SELECT'); // p0 has no goods left, p1 empty → phase finishes, quota filled → round ends
    expect(b.round).toBe(2);
    expect(b.activeSeat).toBe(1); // next governor
    expect(b.tradingHouse).toEqual(['good_corn']);
    illegal(s, { type: 'TRADER_SELL', good: 'good_coffee' }, 'GOOD_NOT_AVAILABLE');
    illegal(s, { type: 'TRADER_SELL', good: 'good_sugar' }, 'NOT_YOUR_TURN', 'p2');
  });
});

/* ==========================================================================
 * captain
 * ========================================================================== */

describe('captain', () => {
  function captainState(s: IslandState, seat = 0, over: Partial<CaptainState> = {}): IslandState {
    return edit(s, (c) => {
      c.phase = 'CAPTAIN';
      c.activeSeat = seat;
      c.currentRole = 'role_captain';
      c.roleState = {
        chooserId: 'p' + seat,
        chooserSeat: seat,
        cursorSeat: seat,
        firstLoadDone: false,
        wharfUsed: {},
        storeIndex: 0,
        ...over,
      };
    });
  }

  function captainStoreState(s: IslandState, seat = 0, chooserSeat = 0, storeIndex = seat): IslandState {
    return edit(s, (c) => {
      c.phase = 'CAPTAIN_STORE';
      c.activeSeat = seat;
      c.currentRole = 'role_captain';
      c.roleState = {
        chooserId: 'p' + chooserSeat,
        chooserSeat,
        cursorSeat: chooserSeat,
        firstLoadDone: true,
        wharfUsed: {},
        storeIndex,
      };
    });
  }

  /** Returns a ROLE_SELECT state ready for the captain to be chosen (all picks still open). */
  function roleSelectWithCaptain(s: IslandState, seat = 0): IslandState {
    return edit(s, (c) => {
      c.phase = 'ROLE_SELECT';
      c.activeSeat = seat;
      c.selectorCursorSeat = seat;
      c.currentRole = null;
      c.roleState = null;
    });
  }

  function fillAllShips(s: IslandState): IslandState {
    // 3-player ships are 4 / 5 / 6; takes the barrels out of the supply so conservation stays intact
    return edit(s, (c) => {
      c.goodsSupply.good_corn -= 4;
      c.goodsSupply.good_sugar -= 5;
      c.goodsSupply.good_indigo -= 6;
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 4 };
      c.ships[1] = { capacity: 5, kind: 'good_sugar', count: 5 };
      c.ships[2] = { capacity: 6, kind: 'good_indigo', count: 6 };
    });
  }

  it('E46: basic loading is mandatory, one good per load, barrels are fixed by the option', () => {
    let s = setGoods(mk(3, 'cap-basic'), 'p0', { good_corn: 3, good_sugar: 2 });
    s = setGoods(s, 'p1', { good_indigo: 1 });
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const opts = I.legalLoadOptions(s, player(s, 'p0'));
    expect(opts).toHaveLength(6);
    const corn = opts.filter((o) => o.good === 'good_corn');
    expect(corn).toHaveLength(3); // all three empty ships tie at 3 barrels
    expect(corn.every((o) => o.kind === 'ship' && o.count === 3 && o.vp === 4)).toBe(true); // 3 + chooser bonus
    const sugar = opts.filter((o) => o.good === 'good_sugar');
    expect(sugar).toHaveLength(3);
    expect(sugar.every((o) => o.count === 2 && o.vp === 3)).toBe(true);

    // there is no pass / skip action during loading
    expect([...new Set(P.getValidActions(s, 'p0').map((d) => d.action.type))]).toEqual(['CAPTAIN_LOAD']);
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: [] }, 'INVALID_ACTION');
    illegal(s, { type: 'TRADER_SELL', good: null }, 'INVALID_ACTION');

    const r = applyEv(s, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 });
    expect(player(r.next, 'p0').goods.good_sugar).toBe(0);
    expect(player(r.next, 'p0').goods.good_corn).toBe(3);
    expect(r.next.ships[0]).toEqual({ kind: 'good_sugar', count: 2, capacity: 4 });
    expect(player(r.next, 'p0').vp).toBe(3);
    expect(r.next.vpPool).toBe(75 - 3);
    expect(r.events.find((e) => e.type === 'GOODS_SHIPPED')).toEqual({
      type: 'GOODS_SHIPPED',
      actorId: 'p0',
      good: 'good_sugar',
      shipIndex: 0,
      count: 2,
      vp: 3,
      harbor: false,
      captainBonus: true,
    });
    expect((r.next.roleState as CaptainState).firstLoadDone).toBe(true);
    expect(r.next.phase).toBe('CAPTAIN');
    expect(r.next.activeSeat).toBe(1);
    expect(I.checkInvariants(r.next)).toEqual([]);

    // p1 loads 1 indigo (empty ships 5 and 6 tie at 1 barrel, ship 0 already carries sugar)
    const p1opts = I.legalLoadOptions(r.next, player(r.next, 'p1'));
    expect(p1opts).toEqual([
      { kind: 'ship', good: 'good_indigo', shipIndex: 1, count: 1, vp: 1 },
      { kind: 'ship', good: 'good_indigo', shipIndex: 2, count: 1, vp: 1 },
    ]);
    const r2 = applyEv(r.next, { type: 'CAPTAIN_LOAD', good: 'good_indigo', shipIndex: 2 });
    expect(r2.next.ships[2]).toEqual({ kind: 'good_indigo', count: 1, capacity: 6 });
    expect(player(r2.next, 'p1').vp).toBe(1);
    expect((r2.events.find((e) => e.type === 'GOODS_SHIPPED') as Record<string, unknown>).captainBonus).toBe(false);
    expect(r2.next.activeSeat).toBe(0); // p2 has nothing, p0 still holds corn

    // p0 loads 3 corn onto the only empty ship (index 1, capacity 5); no captain bonus a second time
    const r3 = applyEv(r2.next, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 });
    expect(r3.next.ships[1]).toEqual({ kind: 'good_corn', count: 3, capacity: 5 });
    expect(player(r3.next, 'p0').vp).toBe(6);
    expect(r3.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 3, vp: 3, captainBonus: false });
    // nobody can load any more; nobody holds goods -> straight to unload (no ship is full) and the round goes on
    expect(r3.next.phase).toBe('ROLE_SELECT');
    expect(r3.next.activeSeat).toBe(1);
    expect(r3.events.some((e) => e.type === 'SHIPS_UNLOADED')).toBe(false);
    expect(I.checkInvariants(r3.next)).toEqual([]);
  });

  it('E47: a good already on a ship can only go to that ship; full and mixed ships reject loads', () => {
    let s = setGoods(mk(3, 'cap-same'), 'p0', { good_corn: 3, good_sugar: 1 });
    s = edit(s, (c) => {
      c.goodsSupply.good_corn -= 2;
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 2 };
    });
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const opts = I.legalLoadOptions(s, player(s, 'p0'));
    expect(opts.filter((o) => o.good === 'good_corn')).toEqual([
      { kind: 'ship', good: 'good_corn', shipIndex: 0, count: 2, vp: 3 }, // min(3 held, 2 free) + chooser bonus
    ]);
    expect(opts.filter((o) => o.good === 'good_sugar').map((o) => o.shipIndex).sort()).toEqual([1, 2]);
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 }, 'ILLEGAL_LOAD'); // never split one good over two ships
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 2 }, 'ILLEGAL_LOAD');
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 }, 'ILLEGAL_LOAD'); // ship 0 already carries corn
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_coffee', shipIndex: 1 }, 'ILLEGAL_LOAD'); // not held
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 9 }, 'ILLEGAL_LOAD');

    // filling the corn ship (4 of 4) blocks corn entirely, even though empty ships exist
    const fullCorn = edit(s, (c) => {
      c.goodsSupply.good_corn -= 2;
      c.ships[0].count = c.ships[0].capacity;
    });
    expect(I.checkInvariants(fullCorn)).toEqual([]);
    expect(I.legalLoadOptions(fullCorn, player(fullCorn, 'p0')).some((o) => o.good === 'good_corn')).toBe(false);
    illegal(fullCorn, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 }, 'ILLEGAL_LOAD');
    // the other loadable good is still playable
    const r = applyEv(fullCorn, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 1 });
    expect(r.next.ships[1]).toEqual({ kind: 'good_sugar', count: 1, capacity: 5 });
    expect(player(r.next, 'p0').vp).toBe(2); // 1 + chooser bonus
  });

  it('E48: among several empty ships a good must go to the one that takes the most barrels; ties are free', () => {
    // 4-player ships 5 / 6 / 7; ship 6 already carries 3 corn; p0 holds 2 corn + 6 sugar
    let s = setGoods(mk(4, 'cap-max'), 'p0', { good_corn: 2, good_sugar: 6 });
    s = edit(s, (c) => {
      c.goodsSupply.good_corn -= 3;
      c.ships[1] = { capacity: 6, kind: 'good_corn', count: 3 };
    });
    s = captainState(s);
    const opts = I.legalLoadOptions(s, player(s, 'p0'));
    expect(opts).toHaveLength(2);
    expect(opts.find((o) => o.good === 'good_sugar')).toEqual({ kind: 'ship', good: 'good_sugar', shipIndex: 2, count: 6, vp: 7 });
    expect(opts.find((o) => o.good === 'good_corn')).toEqual({ kind: 'ship', good: 'good_corn', shipIndex: 1, count: 2, vp: 3 });
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 }, 'ILLEGAL_LOAD'); // 5-ship would leave 1 barrel behind
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 }, 'ILLEGAL_LOAD');
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 1 }, 'ILLEGAL_LOAD');

    // tie: holding 3 sugar means both the 5-ship and the 7-ship take all 3 barrels
    const tie = edit(s, (c) => {
      c.goodsSupply.good_sugar += 3;
      player(c, 'p0').goods.good_sugar = 3;
    });
    const tieOpts = I.legalLoadOptions(tie, player(tie, 'p0')).filter((o) => o.good === 'good_sugar');
    expect(tieOpts.map((o) => o.shipIndex).sort()).toEqual([0, 2]);
    expect(tieOpts.every((o) => o.count === 3 && o.vp === 4)).toBe(true);
    const r = applyEv(tie, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 });
    expect(r.next.ships[0]).toEqual({ kind: 'good_sugar', count: 3, capacity: 5 });
    expect(player(r.next, 'p0').vp).toBe(4);
    expect(I.checkInvariants(r.next)).toEqual([]);
  });

  it('E49: clockwise rotation, skipped players and repeated turns follow the rulebook example (R18/R30)', () => {
    // Anna p0: 2 corn + 6 sugar | Bob p1: 2 sugar + 3 tobacco | Chris p2: 2 corn + 1 tobacco | David p3: 1 corn + 5 coffee
    let s = setGoods(mk(4, 'cap-example'), 'p0', { good_corn: 2, good_sugar: 6 });
    s = setGoods(s, 'p1', { good_sugar: 2, good_tobacco: 3 });
    s = setGoods(s, 'p2', { good_corn: 2, good_tobacco: 1 });
    s = setGoods(s, 'p3', { good_corn: 1, good_coffee: 5 });
    s = edit(s, (c) => {
      c.goodsSupply.good_corn -= 3;
      c.ships[1] = { capacity: 6, kind: 'good_corn', count: 3 }; // the 6-ship starts half loaded with corn
    });
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const actors: string[] = [];
    const vps: number[] = [];
    const loads: Array<[string, number, number]> = [];
    const step = (action: IslandAction) => {
      const actor = activeId(s);
      const r = applyEv(s, action);
      actors.push(actor);
      const ev = r.events.find((e) => e.type === 'GOODS_SHIPPED') as unknown as Record<string, unknown>;
      vps.push(ev.vp as number);
      loads.push([ev.good as string, ev.shipIndex as number, ev.count as number]);
      expect(I.checkInvariants(r.next)).toEqual([]);
      s = r.next;
    };
    step({ type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 2 }); // Anna: 6 sugar on the 7-ship -> 6 + 1 = 7 VP
    step({ type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 2 }); // Bob: 1 sugar fills the 7-ship -> 1 VP
    step({ type: 'CAPTAIN_LOAD', good: 'good_tobacco', shipIndex: 0 }); // Chris: 1 tobacco on the 5-ship -> 1 VP
    step({ type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 }); // David: 1 corn on the 6-ship -> 1 VP
    step({ type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 }); // Anna again: 2 corn fill it -> 2 VP, no second bonus
    step({ type: 'CAPTAIN_LOAD', good: 'good_tobacco', shipIndex: 0 }); // Bob again: 3 tobacco -> 3 VP
    expect(actors).toEqual(['p0', 'p1', 'p2', 'p3', 'p0', 'p1']);
    expect(loads).toEqual([
      ['good_sugar', 2, 6],
      ['good_sugar', 2, 1],
      ['good_tobacco', 0, 1],
      ['good_corn', 1, 1],
      ['good_corn', 1, 2],
      ['good_tobacco', 0, 3],
    ]);
    expect(vps).toEqual([7, 1, 1, 1, 2, 3]);
    expect(player(s, 'p0').vp).toBe(9);
    expect(player(s, 'p1').vp).toBe(4);
    expect(player(s, 'p2').vp).toBe(1);
    expect(player(s, 'p3').vp).toBe(1);

    // nobody can load any more: full ships and no empty ship for coffee / sugar
    expect(I.legalLoadOptions(s, player(s, 'p0'))).toEqual([]);
    expect(I.legalLoadOptions(s, player(s, 'p1'))).toEqual([]);
    expect(I.legalLoadOptions(s, player(s, 'p2'))).toEqual([]);
    expect(I.legalLoadOptions(s, player(s, 'p3'))).toEqual([]);
    // storage starts with Chris (first from the chooser who cannot keep everything: 2 corn, W = 0)
    expect(s.phase).toBe('CAPTAIN_STORE');
    expect(s.activeSeat).toBe(2);
    expect(I.getHints(s, 'p2').captain.storeNeeded).toBe(true);
    expect(I.getHints(s, 'p2').captain.suggestedStore).toEqual({ type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_corn' });
    const st1 = applyEv(s, { type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_corn' });
    expect(player(st1.next, 'p2').goods.good_corn).toBe(1); // keeps 1 on the windmill, returns 1
    expect(st1.next.goodsSupply.good_corn).toBe(2 + 1);
    expect(st1.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p2',
      kept: { good_corn: 1 },
      returned: { good_corn: 1 },
    });
    expect(st1.next.phase).toBe('CAPTAIN_STORE');
    expect(st1.next.activeSeat).toBe(3); // Bob holds a single sugar barrel and keeps it automatically
    const st2 = applyEv(st1.next, { type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_coffee' });
    expect(player(st2.next, 'p3').goods.good_coffee).toBe(1);
    expect(st2.next.goodsSupply.good_coffee).toBe(4 + 4);

    // full ships are emptied (6 corn + 7 sugar); the partially loaded 5-ship stays in port
    const unloaded = st2.events.find((e) => e.type === 'SHIPS_UNLOADED') as unknown as {
      ships: Array<{ index: number; good: string; count: number }>;
    };
    expect(unloaded.ships).toEqual([
      { index: 1, good: 'good_corn', count: 6 },
      { index: 2, good: 'good_sugar', count: 7 },
    ]);
    expect(st2.next.ships).toEqual([
      { kind: 'good_tobacco', count: 4, capacity: 5 },
      { kind: null, count: 0, capacity: 6 },
      { kind: null, count: 0, capacity: 7 },
    ]);
    expect(player(st2.next, 'p1').goods.good_sugar).toBe(1);
    expect(st2.next.phase).toBe('ROLE_SELECT');
    expect(st2.next.activeSeat).toBe(1);
    expect(I.checkInvariants(st2.next)).toEqual([]);
  });

  it('E50: the captain bonus (+1 VP) applies only to the chooser and only to the first load', () => {
    // the chooser never loads anything -> no bonus for anyone
    let s = setGoods(mk(3, 'cap-bonus-none'), 'p1', { good_corn: 2 });
    s = captainState(s, 1, { chooserId: 'p0', chooserSeat: 0, cursorSeat: 1 });
    const r = applyEv(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 });
    expect(player(r.next, 'p1').vp).toBe(2); // 2 barrels, non-chooser
    expect(player(r.next, 'p0').vp).toBe(0);
    expect(r.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 2, vp: 2, captainBonus: false });
    expect(r.next.phase).toBe('ROLE_SELECT');

    // the chooser loads twice (two kinds): bonus on the first load only
    let s2 = setGoods(mk(3, 'cap-bonus-two'), 'p0', { good_corn: 1, good_sugar: 1 });
    s2 = captainState(s2);
    const a = applyEv(s2, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 });
    expect(player(a.next, 'p0').vp).toBe(2); // 1 + 1
    expect(a.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 1, vp: 2, captainBonus: true });
    // after p1/p2 are skipped it is p0's turn again (sugar goes to an empty ship)
    const b = applyEv(a.next, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 1 });
    expect(player(b.next, 'p0').vp).toBe(3); // +1 only
    expect(b.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 1, vp: 1, captainBonus: false });
  });

  it('E51: a staffed harbor adds +1 VP to every load (ships and wharf); an unstaffed harbor does not', () => {
    let s = setGoods(mk(3, 'cap-harbor'), 'p0', { good_corn: 1, good_sugar: 1 });
    s = setGoods(s, 'p1', { good_indigo: 1 });
    s = addBuilding(s, 'p0', 'bld_harbor', 1);
    s = captainState(s, 1, { chooserId: 'p1', chooserSeat: 1, cursorSeat: 1 });
    let r = applyEv(s, { type: 'CAPTAIN_LOAD', good: 'good_indigo', shipIndex: 0 });
    expect(player(r.next, 'p1').vp).toBe(2); // 1 + chooser bonus
    expect(r.next.activeSeat).toBe(0);
    // p0 loads corn: 1 barrel + harbor, no chooser bonus
    r = applyEv(r.next, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 1 });
    expect(player(r.next, 'p0').vp).toBe(2);
    expect(r.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 1, vp: 2, harbor: true, captainBonus: false });
    // p0 loads sugar later in the same phase: harbor applies again
    expect(r.next.activeSeat).toBe(0);
    r = applyEv(r.next, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 2 });
    expect(player(r.next, 'p0').vp).toBe(4);
    expect(r.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ count: 1, vp: 2, harbor: true });

    // unstaffed harbor: only the chooser bonus remains
    let u = setGoods(mk(3, 'cap-harbor-off'), 'p0', { good_corn: 2 });
    u = addBuilding(u, 'p0', 'bld_harbor', 0);
    u = captainState(u);
    const ru = applyEv(u, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 });
    expect(player(ru.next, 'p0').vp).toBe(3); // 2 + chooser bonus, no harbor
    expect(ru.events.find((e) => e.type === 'GOODS_SHIPPED')).toMatchObject({ vp: 3, harbor: false, captainBonus: true });

    // harbor also applies to wharf shipments, and stacks with the captain bonus
    let w = setGoods(mk(3, 'cap-harbor-wharf'), 'p0', { good_sugar: 2 });
    w = addBuilding(w, 'p0', 'bld_harbor', 1);
    w = addBuilding(w, 'p0', 'bld_wharf', 1);
    w = captainState(w);
    const wr = applyEv(w, { type: 'CAPTAIN_WHARF', good: 'good_sugar' });
    expect(player(wr.next, 'p0').vp).toBe(4); // 2 + harbor 1 + captain 1
    expect(wr.events.find((e) => e.type === 'WHARF_USED')).toEqual({
      type: 'WHARF_USED',
      actorId: 'p0',
      good: 'good_sugar',
      count: 2,
      vp: 4,
      harbor: true,
      captainBonus: true,
    });
  });

  it('E52: emptying the VP pool triggers the vp_pool end condition; later VP is still scored without retriggering (R21)', () => {
    let s = setGoods(mk(3, 'cap-vppool'), 'p0', { good_corn: 3 });
    s = edit(s, (c) => {
      c.vpPool = 2;
      player(c, 'p0').vp = 73; // 73 + 2 = 75 = rules.vpPool
    });
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const r = applyEv(s, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 }); // 3 + 1 = 4 VP
    expect(player(r.next, 'p0').vp).toBe(77);
    expect(r.next.vpPool).toBe(0);
    expect(r.next.endTriggered).toBe(true);
    expect(r.next.endReasons).toEqual(['vp_pool']);
    expect(r.next.phase).toBe('ROLE_SELECT'); // the round still finishes
    expect(I.checkInvariants(r.next)).toEqual([]);

    // a later captain load still scores in full, the pool stays at 0, the reason is not duplicated
    let later = setGoods(r.next, 'p1', { good_sugar: 2 });
    later = captainState(later, 1, { chooserId: 'p1', chooserSeat: 1, cursorSeat: 1 });
    const r2 = applyEv(later, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 1 });
    expect(player(r2.next, 'p1').vp).toBe(3); // 2 + chooser bonus
    expect(r2.next.vpPool).toBe(0);
    expect(r2.next.endReasons).toEqual(['vp_pool']);
    expect(I.checkInvariants(r2.next)).toEqual([]);
  });

  it('E53: a staffed wharf ships one whole kind home once per phase; options, validation and usage flag', () => {
    let s = setGoods(mk(3, 'cap-wharf'), 'p0', { good_corn: 3, good_sugar: 2 });
    s = addBuilding(s, 'p0', 'bld_wharf', 1);
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const opts = I.legalLoadOptions(s, player(s, 'p0'));
    expect(opts.filter((o) => o.kind === 'wharf')).toEqual([
      { kind: 'wharf', good: 'good_corn', count: 3, vp: 4 },
      { kind: 'wharf', good: 'good_sugar', count: 2, vp: 3 },
    ]);
    expect(opts.filter((o) => o.kind === 'ship')).toHaveLength(6); // the public ships remain an option too
    expect(I.getHints(s, 'p0').captain.wharfAvailable).toBe(true);
    expect(I.getHints(s, 'p0').captain.loads.filter((o) => o.kind === 'wharf')).toHaveLength(2);
    illegal(s, { type: 'CAPTAIN_WHARF', good: 'good_coffee' }, 'WHARF_UNAVAILABLE'); // not held
    illegal(s, { type: 'CAPTAIN_WHARF', good: 'nope' as GoodId }, 'ILLEGAL_LOAD'); // unknown good id

    const r = applyEv(s, { type: 'CAPTAIN_WHARF', good: 'good_corn' });
    expect(player(r.next, 'p0').goods.good_corn).toBe(0);
    expect(player(r.next, 'p0').goods.good_sugar).toBe(2);
    expect(r.next.goodsSupply.good_corn).toBe(10); // 3 barrels returned to the supply
    expect(player(r.next, 'p0').vp).toBe(4);
    expect((r.next.roleState as CaptainState).wharfUsed).toEqual({ p0: true });
    expect((r.next.roleState as CaptainState).wharfCargo).toEqual({ p0: { good: 'good_corn', count: 3, vp: 4 } });
    expect(r.next.ships.every((sh) => sh.kind === null)).toBe(true); // the wharf uses no public ship
    expect(r.events.find((e) => e.type === 'WHARF_USED')).toEqual({
      type: 'WHARF_USED',
      actorId: 'p0',
      good: 'good_corn',
      count: 3,
      vp: 4,
      harbor: false,
      captainBonus: true,
    });
    // p0's next turn (p1 and p2 hold nothing): wharf is spent, only public ship loads remain
    expect(r.next.phase).toBe('CAPTAIN');
    expect(r.next.activeSeat).toBe(0);
    expect(I.legalLoadOptions(r.next, player(r.next, 'p0')).every((o) => o.kind === 'ship')).toBe(true);
    expect(I.getHints(r.next, 'p0').captain.wharfAvailable).toBe(false);
    expect(P.getValidActions(r.next, 'p0').every((d) => d.action.type === 'CAPTAIN_LOAD')).toBe(true);
    illegal(r.next, { type: 'CAPTAIN_WHARF', good: 'good_sugar' }, 'WHARF_UNAVAILABLE');
    expect(I.checkInvariants(r.next)).toEqual([]);

    // the wharf works on a kind that is already on a public ship as well
    let same = setGoods(mk(3, 'cap-wharf-same'), 'p0', { good_corn: 1 });
    same = addBuilding(same, 'p0', 'bld_wharf', 1);
    same = edit(same, (c) => {
      c.goodsSupply.good_corn -= 2;
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 2 };
    });
    same = captainState(same);
    const sameOpts = I.legalLoadOptions(same, player(same, 'p0'));
    expect(sameOpts.map((o) => o.kind).sort()).toEqual(['ship', 'wharf']);
    const rs = applyEv(same, { type: 'CAPTAIN_WHARF', good: 'good_corn' });
    expect(player(rs.next, 'p0').goods.good_corn).toBe(0);
    expect(rs.next.ships[0]).toEqual({ capacity: 4, kind: 'good_corn', count: 2 }); // public ship untouched
    expect(player(rs.next, 'p0').vp).toBe(2); // 1 + chooser bonus
    expect(rs.next.phase).toBe('ROLE_SELECT'); // nothing left to load, nothing to store
    expect(I.checkInvariants(rs.next)).toEqual([]);

    // unstaffed wharf: no wharf option and the action is rejected
    let off = setGoods(mk(3, 'cap-wharf-off'), 'p0', { good_corn: 1 });
    off = addBuilding(off, 'p0', 'bld_wharf', 0);
    off = captainState(off);
    expect(I.legalLoadOptions(off, player(off, 'p0')).some((o) => o.kind === 'wharf')).toBe(false);
    expect(I.getHints(off, 'p0').captain.wharfAvailable).toBe(false);
    illegal(off, { type: 'CAPTAIN_WHARF', good: 'good_corn' }, 'WHARF_UNAVAILABLE');

    // holding nothing: the wharf cannot be used even when it is the player's turn
    let idle = setGoods(mk(3, 'cap-wharf-idle'), 'p1', { good_corn: 1 });
    idle = addBuilding(idle, 'p0', 'bld_wharf', 1);
    idle = captainState(idle, 0, { cursorSeat: 0 });
    expect(I.legalLoadOptions(idle, player(idle, 'p0'))).toEqual([]);
    illegal(idle, { type: 'CAPTAIN_WHARF', good: 'good_corn' }, 'WHARF_UNAVAILABLE');
  });

  it('E54: the wharf stays usable when no public ship can take anything, keeping the phase alive (R29)', () => {
    let s = setGoods(mk(3, 'cap-wharf-full'), 'p0', { good_corn: 2, good_coffee: 1 });
    s = addBuilding(s, 'p0', 'bld_wharf', 1);
    s = fillAllShips(s);
    s = captainState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    const opts = I.legalLoadOptions(s, player(s, 'p0'));
    expect(opts.every((o) => o.kind === 'wharf')).toBe(true);
    expect(opts.map((o) => o.good).sort()).toEqual(['good_coffee', 'good_corn']);
    expect(opts.find((o) => o.good === 'good_coffee')).toEqual({ kind: 'wharf', good: 'good_coffee', count: 1, vp: 2 });

    const r = applyEv(s, { type: 'CAPTAIN_WHARF', good: 'good_coffee' });
    expect(player(r.next, 'p0').vp).toBe(2); // 1 barrel + chooser bonus
    // wharf is spent, 2 corn still cannot go anywhere -> p0 must choose what to store
    expect(r.next.phase).toBe('CAPTAIN_STORE');
    expect(r.next.activeSeat).toBe(0);
    const fin = applyEv(r.next, { type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_corn' });
    const unloaded = fin.events.find((e) => e.type === 'SHIPS_UNLOADED') as unknown as {
      ships: Array<{ index: number; good: string; count: number }>;
    };
    expect(unloaded.ships.map((x) => x.index)).toEqual([0, 1, 2]);
    expect(player(fin.next, 'p0').goods.good_corn).toBe(1);
    expect(fin.next.ships.every((sh) => sh.kind === null && sh.count === 0)).toBe(true);
    expect(fin.next.phase).toBe('ROLE_SELECT');
    expect(fin.next.activeSeat).toBe(1);
    expect(I.checkInvariants(fin.next)).toEqual([]);
  });

  it('E55: a full scan without any legal load ends loading, going to storage or straight to unloading', () => {
    // (a) goods cannot all be kept -> CAPTAIN_STORE for the chooser
    let a = setGoods(mk(3, 'cap-end-a'), 'p0', { good_corn: 2 });
    a = fillAllShips(a);
    const selA = applyEv(roleSelectWithCaptain(a), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(selA.next.currentRole).toBe('role_captain');
    expect(selA.next.phase).toBe('CAPTAIN_STORE');
    expect(selA.next.activeSeat).toBe(0);
    expect(selA.events.some((e) => e.type === 'GOODS_SHIPPED')).toBe(false);
    expect(I.checkInvariants(selA.next)).toEqual([]);

    // (b) no legal load but everything can be kept -> straight to unload and back to ROLE_SELECT
    let b = setGoods(mk(3, 'cap-end-b'), 'p0', { good_corn: 1 });
    b = fillAllShips(b);
    const selB = applyEv(roleSelectWithCaptain(b), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(selB.next.phase).toBe('ROLE_SELECT');
    expect(selB.next.activeSeat).toBe(1);
    expect(player(selB.next, 'p0').goods.good_corn).toBe(1);
    expect(selB.events.some((e) => e.type === 'SHIPS_UNLOADED')).toBe(true);
    expect(selB.next.ships.every((sh) => sh.kind === null && sh.count === 0)).toBe(true);
    expect(I.checkInvariants(selB.next)).toEqual([]);
  });

  it('E56: keepAllPossible follows the warehouse / windmill table and skips storage automatically', () => {
    const keep = (buildings: BuildingId[], goods: Partial<Record<GoodId, number>>): boolean => {
      let s = mk(3, 'cap-keep');
      for (const id of buildings) s = addBuilding(s, 'p0', id, 1);
      s = setGoods(s, 'p0', goods);
      expect(I.checkInvariants(s)).toEqual([]);
      return I.keepAllPossible(player(s, 'p0'));
    };
    // no warehouse (W = 0): at most one single barrel
    expect(keep([], {})).toBe(true);
    expect(keep([], { good_corn: 1 })).toBe(true);
    expect(keep([], { good_corn: 2 })).toBe(false);
    expect(keep([], { good_corn: 1, good_indigo: 1 })).toBe(false);
    // small warehouse only (W = 1)
    expect(I.warehouseSlots(player(addBuilding(mk(3, 'cap-w'), 'p0', 'bld_small_warehouse', 1), 'p0'))).toBe(1);
    expect(keep(['bld_small_warehouse'], { good_corn: 5 })).toBe(true);
    expect(keep(['bld_small_warehouse'], { good_corn: 2, good_indigo: 2 })).toBe(false);
    expect(keep(['bld_small_warehouse'], { good_corn: 1, good_indigo: 3 })).toBe(true); // 1 barrel on the windmill
    expect(keep(['bld_small_warehouse'], { good_corn: 1, good_indigo: 1 })).toBe(true);
    expect(keep(['bld_small_warehouse'], { good_corn: 1, good_indigo: 1, good_sugar: 1 })).toBe(false);
    // large warehouse only (W = 2)
    expect(keep(['bld_large_warehouse'], { good_corn: 3, good_indigo: 3 })).toBe(true);
    expect(keep(['bld_large_warehouse'], { good_corn: 2, good_indigo: 2, good_sugar: 2 })).toBe(false);
    expect(keep(['bld_large_warehouse'], { good_corn: 1, good_indigo: 2, good_sugar: 2 })).toBe(true);
    expect(keep(['bld_large_warehouse'], { good_corn: 1, good_indigo: 1, good_sugar: 1 })).toBe(true);
    // both warehouses (W = 3)
    expect(I.warehouseSlots(player(addBuilding(addBuilding(mk(3, 'cap-w2'), 'p0', 'bld_small_warehouse', 1), 'p0', 'bld_large_warehouse', 1), 'p0'))).toBe(3);
    expect(keep(['bld_small_warehouse', 'bld_large_warehouse'], { good_corn: 4, good_indigo: 4, good_sugar: 4 })).toBe(true);
    expect(keep(['bld_small_warehouse', 'bld_large_warehouse'], { good_corn: 2, good_indigo: 2, good_sugar: 2, good_coffee: 2 })).toBe(false);
    expect(keep(['bld_small_warehouse', 'bld_large_warehouse'], { good_corn: 2, good_indigo: 2, good_sugar: 2, good_coffee: 1 })).toBe(true);
    expect(keep(['bld_small_warehouse', 'bld_large_warehouse'], { good_corn: 2, good_indigo: 2, good_sugar: 1, good_coffee: 2 })).toBe(true);
    // unstaffed warehouses do not count
    const unstaffed = addBuilding(mk(3, 'cap-w3'), 'p0', 'bld_small_warehouse', 0);
    expect(I.keepAllPossible(player(setGoods(unstaffed, 'p0', { good_corn: 2, good_indigo: 1 }), 'p0'))).toBe(false);

    // small warehouse + 2 kinds where one is a single barrel -> no CAPTAIN_STORE decision, goods untouched
    let auto = mk(3, 'cap-keep-auto');
    auto = addBuilding(auto, 'p0', 'bld_small_warehouse', 1);
    auto = setGoods(auto, 'p0', { good_sugar: 1, good_coffee: 1 });
    auto = fillAllShips(auto);
    const sel = applyEv(roleSelectWithCaptain(auto), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(sel.next.phase).toBe('ROLE_SELECT');
    expect(player(sel.next, 'p0').goods.good_sugar).toBe(1);
    expect(player(sel.next, 'p0').goods.good_coffee).toBe(1);
    expect(sel.events.some((e) => e.type === 'GOODS_STORED')).toBe(false);
    expect(sel.events.some((e) => e.type === 'SHIPS_UNLOADED')).toBe(true);
    expect(I.checkInvariants(sel.next)).toEqual([]);

    // small warehouse + 2 kinds of 2 barrels each -> decision required
    let need = mk(3, 'cap-keep-need');
    need = addBuilding(need, 'p0', 'bld_small_warehouse', 1);
    need = setGoods(need, 'p0', { good_sugar: 2, good_coffee: 2 });
    need = fillAllShips(need);
    const sel2 = applyEv(roleSelectWithCaptain(need), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(sel2.next.phase).toBe('CAPTAIN_STORE');
    expect(sel2.next.activeSeat).toBe(0);
    expect(I.checkInvariants(sel2.next)).toEqual([]);
  });

  it('E57: storage validation, kept/returned amounts and the suggested fallback action', () => {
    // W = 0, 3 barrels of one kind -> must decide
    let s = setGoods(mk(3, 'cap-store'), 'p0', { good_sugar: 3 });
    s = captainStoreState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    expect(P.getValidActions(s, 'p0').map((d) => d.action)).toEqual([I.suggestCaptainStore(s, player(s, 'p0'))]);
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar'] }, 'INVALID_STORAGE'); // 1 > W = 0
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: ['nope' as GoodId] }, 'INVALID_STORAGE');
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: [] as GoodId[], windroseGood: 'good_coffee' }, 'INVALID_STORAGE'); // not held
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: [] as GoodId[], windroseGood: 'nope' as GoodId }, 'INVALID_STORAGE');
    illegal(s, { type: 'CAPTAIN_STORE' } as unknown as IslandAction, 'INVALID_STORAGE');
    illegal(s, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 }, 'INVALID_ACTION');
    const keepOne = applyEv(s, { type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_sugar' });
    expect(player(keepOne.next, 'p0').goods.good_sugar).toBe(1);
    expect(keepOne.next.goodsSupply.good_sugar).toBe(11 - 3 + 2);
    expect(keepOne.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: { good_sugar: 1 },
      returned: { good_sugar: 2 },
    });
    expect(keepOne.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(keepOne.next)).toEqual([]);

    // voluntary extra returns are accepted: nothing kept at all
    const keepNone = applyEv(s, { type: 'CAPTAIN_STORE', warehouseKinds: [] });
    expect(player(keepNone.next, 'p0').goods.good_sugar).toBe(0);
    expect(keepNone.next.goodsSupply.good_sugar).toBe(11);
    expect(keepNone.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: {},
      returned: { good_sugar: 3 },
    });

    // small warehouse (W = 1): validation of duplicates, over-capacity and windmill overlap
    let w = setGoods(mk(3, 'cap-store-w'), 'p0', { good_sugar: 3, good_coffee: 2 });
    w = addBuilding(w, 'p0', 'bld_small_warehouse', 1);
    w = captainStoreState(w);
    expect(I.checkInvariants(w)).toEqual([]);
    illegal(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar', 'good_coffee'] }, 'INVALID_STORAGE'); // 2 > W = 1
    illegal(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar', 'good_sugar'] }, 'INVALID_STORAGE'); // duplicate
    illegal(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar'], windroseGood: 'good_sugar' }, 'INVALID_STORAGE'); // overlap
    illegal(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_indigo'] }, 'INVALID_STORAGE'); // not held
    illegal(w, { type: 'CAPTAIN_STORE', warehouseKinds: 'good_sugar' as unknown as GoodId[] }, 'INVALID_STORAGE');

    const a = applyEv(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar'] });
    expect(player(a.next, 'p0').goods.good_sugar).toBe(3);
    expect(player(a.next, 'p0').goods.good_coffee).toBe(0);
    expect(a.next.goodsSupply.good_coffee).toBe(9 - 2 + 2);
    expect(a.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: { good_sugar: 3 },
      returned: { good_coffee: 2 },
    });
    expect(I.checkInvariants(a.next)).toEqual([]);

    const b = applyEv(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar'], windroseGood: 'good_coffee' });
    expect(player(b.next, 'p0').goods.good_sugar).toBe(3);
    expect(player(b.next, 'p0').goods.good_coffee).toBe(1);
    expect(b.next.goodsSupply.good_coffee).toBe(9 - 2 + 1);
    expect(b.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: { good_sugar: 3, good_coffee: 1 },
      returned: { good_coffee: 1 },
    });

    const c = applyEv(w, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_coffee'], windroseGood: 'good_sugar' });
    expect(player(c.next, 'p0').goods.good_coffee).toBe(2);
    expect(player(c.next, 'p0').goods.good_sugar).toBe(1);
    expect(c.events.find((e) => e.type === 'GOODS_STORED')).toMatchObject({
      kept: { good_sugar: 1, good_coffee: 2 },
      returned: { good_sugar: 2 },
    });
    expect(I.checkInvariants(c.next)).toEqual([]);
  });

  it('E58: both warehouses keep three kinds in full plus one windmill barrel of the fourth kind', () => {
    let s = setGoods(mk(3, 'cap-store-dual'), 'p0', { good_corn: 3, good_indigo: 2, good_sugar: 4, good_coffee: 2 });
    s = addBuilding(s, 'p0', 'bld_small_warehouse', 1);
    s = addBuilding(s, 'p0', 'bld_large_warehouse', 1);
    s = captainStoreState(s);
    expect(I.checkInvariants(s)).toEqual([]);
    expect(I.keepAllPossible(player(s, 'p0'))).toBe(false);
    illegal(s, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_corn', 'good_indigo', 'good_sugar', 'good_coffee'] }, 'INVALID_STORAGE'); // 4 > W = 3
    const r = applyEv(s, {
      type: 'CAPTAIN_STORE',
      warehouseKinds: ['good_corn', 'good_indigo', 'good_sugar'],
      windroseGood: 'good_coffee',
    });
    const p = player(r.next, 'p0');
    expect(p.goods).toEqual({ good_corn: 3, good_indigo: 2, good_sugar: 4, good_tobacco: 0, good_coffee: 1 });
    expect(r.next.goodsSupply.good_coffee).toBe(9 - 2 + 1);
    expect(r.next.goodsSupply.good_corn).toBe(10 - 3);
    expect(r.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: { good_corn: 3, good_indigo: 2, good_sugar: 4, good_coffee: 1 },
      returned: { good_coffee: 1 },
    });
    expect(r.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(r.next)).toEqual([]);
    // the suggested plan maximises value: corn 3 + sugar 4 + coffee 2 = 25, plus 1 indigo on the windmill = 27
    const sug = I.suggestCaptainStore(s, player(s, 'p0'));
    expect(sug.warehouseKinds.slice().sort()).toEqual(['good_coffee', 'good_corn', 'good_sugar']);
    expect(sug.windroseGood).toBe('good_indigo');
    const sugApplied = applyEv(s, sug);
    expect(sugApplied.events.find((e) => e.type === 'GOODS_STORED')).toEqual({
      type: 'GOODS_STORED',
      actorId: 'p0',
      kept: { good_corn: 3, good_indigo: 1, good_sugar: 4, good_coffee: 2 },
      returned: { good_indigo: 1 },
    });
    expect(I.checkInvariants(sugApplied.next)).toEqual([]);
  });

  it('E59: only exactly full ships are unloaded at the end of the captain phase; partial and empty ships stay', () => {
    let s = mk(3, 'cap-unload');
    s = edit(s, (c) => {
      c.goodsSupply.good_corn -= 4;
      c.goodsSupply.good_sugar -= 3;
      c.goodsSupply.good_indigo -= 6;
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 4 }; // full
      c.ships[1] = { capacity: 5, kind: 'good_sugar', count: 3 }; // partial
      c.ships[2] = { capacity: 6, kind: 'good_indigo', count: 6 }; // full
    });
    expect(I.checkInvariants(s)).toEqual([]);
    const sel = applyEv(roleSelectWithCaptain(s), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(sel.next.phase).toBe('ROLE_SELECT');
    expect(sel.next.activeSeat).toBe(1);
    const unloaded = sel.events.find((e) => e.type === 'SHIPS_UNLOADED') as unknown as {
      ships: Array<{ index: number; good: string; count: number }>;
    };
    expect(unloaded.ships).toEqual([
      { index: 0, good: 'good_corn', count: 4 },
      { index: 2, good: 'good_indigo', count: 6 },
    ]);
    expect(sel.next.ships).toEqual([
      { kind: null, count: 0, capacity: 4 },
      { kind: 'good_sugar', count: 3, capacity: 5 },
      { kind: null, count: 0, capacity: 6 },
    ]);
    expect(sel.next.goodsSupply.good_corn).toBe(10);
    expect(sel.next.goodsSupply.good_sugar).toBe(11 - 3);
    expect(sel.next.goodsSupply.good_indigo).toBe(11);
    expect(I.checkInvariants(sel.next)).toEqual([]);

    // nothing full -> no SHIPS_UNLOADED event at all
    let none = mk(3, 'cap-unload-none');
    none = edit(none, (c) => {
      c.goodsSupply.good_sugar -= 2;
      c.ships[1] = { capacity: 5, kind: 'good_sugar', count: 2 };
    });
    const sel2 = applyEv(roleSelectWithCaptain(none), { type: 'SELECT_ROLE', role: 'role_captain' });
    expect(sel2.events.some((e) => e.type === 'SHIPS_UNLOADED')).toBe(false);
    expect(sel2.next.ships[1]).toEqual({ kind: 'good_sugar', count: 2, capacity: 5 });
    expect(sel2.next.phase).toBe('ROLE_SELECT');
    expect(I.checkInvariants(sel2.next)).toEqual([]);
  });
});

/* ==========================================================================
 * scoring, rankings and game end
 * ========================================================================== */

/** Sets a player's VP, keeping the VP pool in step so conservation holds. */
function setVp(s: IslandState, pid: string, vp: number): IslandState {
  return edit(s, (c) => {
    const p = player(c, pid);
    const delta = vp - p.vp;
    p.vp = vp;
    c.vpPool -= delta;
  });
}

/** Moves `n` colonists from the supply into a player's San Juan. */
function giveSanJuan(s: IslandState, pid: string, n: number): IslandState {
  return edit(s, (c) => {
    player(c, pid).sanJuan += n;
    c.colonistSupply -= n;
  });
}

/** Adds fields (real tiles from the pools) to p0 up to a desired islandFilled count. */
function fillIslandTo(s: IslandState, filled: number): IslandState {
  const mix: PlantationId[] = ['plant_corn', 'plant_indigo', 'plant_sugar'];
  let out = s;
  let guard = 0;
  while (I.islandFilled(player(out, 'p0')) < filled && guard < 20) {
    guard += 1;
    out = giveTile(out, 'p0', mix[guard % mix.length], 1);
  }
  expect(I.islandFilled(player(out, 'p0'))).toBe(filled);
  return out;
}

function continueToEnd(s: IslandState, maxSteps = 800): { final: IslandState; log: Array<Record<string, unknown>> } {
  let cur = s;
  const log: Array<Record<string, unknown>> = [];
  let steps = 0;
  while (cur.phase !== 'GAME_OVER') {
    steps += 1;
    if (steps > maxSteps) throw new Error('game did not finish within ' + maxSteps + ' steps');
    const r = stepBot(cur);
    for (const ev of r.events) log.push(ev);
    cur = r.next;
    expect(I.checkInvariants(cur)).toEqual([]);
  }
  return { final: cur, log };
}

describe('scoring and rankings', () => {
  it('E60a: printed building VP counts whether or not a building is staffed; unstaffed large buildings add nothing', () => {
    let s = addBuilding(mk(3, 'score-base'), 'p0', 'bld_guild_hall', 0);
    s = setVp(s, 'p0', 10);
    expect(I.checkInvariants(s)).toEqual([]);
    const sc = I.scorePlayer(s, player(s, 'p0'));
    expect(sc.score).toBe(14); // 10 VP + 4 printed VP + 0 bonus
    expect(sc.details).toEqual({
      vp: 10,
      buildingVp: 4,
      largeBonus: 0,
      doubloons: 2,
      goodsCount: 0,
      tiebreak: 2,
      islandFilled: 1,
      buildings: 1,
      colonists: 0,
      citySpaces: 2,
    });

    // small production buildings alone give printed VP only
    let s2 = addBuilding(mk(3, 'score-small'), 'p0', 'bld_small_indigo', 0);
    s2 = addBuilding(s2, 'p0', 'bld_small_sugar', 0);
    s2 = addBuilding(s2, 'p0', 'bld_indigo', 0);
    s2 = addBuilding(s2, 'p0', 'bld_sugar', 0);
    s2 = addBuilding(s2, 'p0', 'bld_tobacco', 0);
    s2 = addBuilding(s2, 'p0', 'bld_coffee', 0);
    const sc2 = I.scorePlayer(s2, player(s2, 'p0'));
    expect(sc2.details.buildingVp).toBe(1 + 1 + 2 + 2 + 3 + 3);
    expect(sc2.details.largeBonus).toBe(0);
    expect(sc2.score).toBe(12);
  });

  it('E60b: Guild Hall = 1 x small production + 2 x large production (owned, not staffed), only when occupied', () => {
    const ids: BuildingId[] = ['bld_small_indigo', 'bld_small_sugar', 'bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee'];
    let g = mk(3, 'score-guild');
    for (const id of ids) g = addBuilding(g, 'p0', id, 0);
    g = addBuilding(g, 'p0', 'bld_guild_hall', 1);
    g = setVp(g, 'p0', 0);
    expect(I.checkInvariants(g)).toEqual([]);
    const sc = I.scorePlayer(g, player(g, 'p0'));
    expect(sc.details.buildingVp).toBe(16); // 1+1+2+2+3+3 printed + 4 for the Guild Hall itself
    expect(sc.details.largeBonus).toBe(10); // 2 small x 1 + 4 large x 2
    expect(sc.score).toBe(26);
    // ownership is what matters: staffed or not, the production buildings count
    const staffedProd = addBuilding(mk(3, 'score-guild2'), 'p0', 'bld_small_indigo', 0);
    const another = addBuilding(staffedProd, 'p0', 'bld_guild_hall', 1);
    expect(I.scorePlayer(another, player(another, 'p0')).details.largeBonus).toBe(1);

    // unstaffed Guild Hall: no bonus at all
    let off = mk(3, 'score-guild-off');
    for (const id of ids) off = addBuilding(off, 'p0', id, 0);
    off = addBuilding(off, 'p0', 'bld_guild_hall', 0);
    const scOff = I.scorePlayer(off, player(off, 'p0'));
    expect(scOff.details.buildingVp).toBe(16); // 1+1+2+2+3+3 printed + 4 for the unstaffed Guild Hall itself
    expect(scOff.details.largeBonus).toBe(0);
  });

  it('E60c: Residence = 4 for <= 9 filled island tiles, 5 / 6 / 7 for 10 / 11 / 12, only when occupied', () => {
    const bonus = (filled: number, occupied: boolean): number => {
      let s = addBuilding(mk(3, 'score-res'), 'p0', 'bld_residence', occupied ? 1 : 0);
      s = fillIslandTo(s, filled);
      expect(I.checkInvariants(s)).toEqual([]);
      return I.scorePlayer(s, player(s, 'p0')).details.largeBonus;
    };
    expect(bonus(1, true)).toBe(4);
    expect(bonus(9, true)).toBe(4);
    expect(bonus(10, true)).toBe(5);
    expect(bonus(11, true)).toBe(6);
    expect(bonus(12, true)).toBe(7);
    expect(bonus(12, false)).toBe(0);
    // Residence with a quarry counted as a filled tile
    let q = addBuilding(mk(3, 'score-res-q'), 'p0', 'bld_residence', 1);
    q = fillIslandTo(q, 9);
    q = giveTile(q, 'p0', 'quarry', 1);
    expect(I.islandFilled(player(q, 'p0'))).toBe(10);
    expect(I.scorePlayer(q, player(q, 'p0')).details.largeBonus).toBe(5);
  });

  it('E60d: Fortress = floor(all colonists / 3) including San Juan; Customs House = floor(VP / 4); City Hall = violet buildings incl. itself', () => {
    // Fortress: 20 colonists (1 on the Fortress + 19 in San Juan) -> floor(20 / 3) = 6
    let f = addBuilding(mk(3, 'score-fortress'), 'p0', 'bld_fortress', 1);
    f = giveSanJuan(f, 'p0', 19);
    expect(I.totalColonists(player(f, 'p0'))).toBe(20);
    const sf = I.scorePlayer(f, player(f, 'p0'));
    expect(sf.details.colonists).toBe(20);
    expect(sf.details.largeBonus).toBe(6);
    expect(I.checkInvariants(f)).toEqual([]);
    // unstaffed Fortress: no bonus even with 19 colonists in San Juan
    let f0 = addBuilding(mk(3, 'score-fortress-off'), 'p0', 'bld_fortress', 0);
    f0 = giveSanJuan(f0, 'p0', 19);
    expect(I.scorePlayer(f0, player(f0, 'p0')).details.largeBonus).toBe(0);

    // Customs House: 23 VP -> floor(23 / 4) = 5
    let c = addBuilding(mk(3, 'score-customs'), 'p0', 'bld_customs_house', 1);
    c = setVp(c, 'p0', 23);
    expect(I.checkInvariants(c)).toEqual([]);
    expect(I.scorePlayer(c, player(c, 'p0')).details.largeBonus).toBe(5);
    // only VP counts: printed building VP of an unstaffed City Hall is ignored
    let c2 = addBuilding(mk(3, 'score-customs2'), 'p0', 'bld_customs_house', 1);
    c2 = addBuilding(c2, 'p0', 'bld_city_hall', 0);
    c2 = setVp(c2, 'p0', 11);
    const sc2 = I.scorePlayer(c2, player(c2, 'p0'));
    expect(sc2.details.buildingVp).toBe(8);
    expect(sc2.details.largeBonus).toBe(2); // floor(11 / 4)
    expect(sc2.score).toBe(21);
    let c0 = addBuilding(mk(3, 'score-customs-off'), 'p0', 'bld_customs_house', 0);
    c0 = setVp(c0, 'p0', 23);
    expect(I.scorePlayer(c0, player(c0, 'p0')).details.largeBonus).toBe(0);

    // City Hall: every owned violet building, including itself and unstaffed ones
    let ch = addBuilding(mk(3, 'score-cityhall'), 'p0', 'bld_city_hall', 1);
    ch = addBuilding(ch, 'p0', 'bld_small_market', 0);
    ch = addBuilding(ch, 'p0', 'bld_small_warehouse', 0);
    ch = addBuilding(ch, 'p0', 'bld_large_market', 0);
    ch = addBuilding(ch, 'p0', 'bld_residence', 0);
    ch = addBuilding(ch, 'p0', 'bld_indigo', 0); // production, not violet
    ch = setVp(ch, 'p0', 0);
    expect(I.checkInvariants(ch)).toEqual([]);
    const sch = I.scorePlayer(ch, player(ch, 'p0'));
    expect(sch.details.buildingVp).toBe(4 + 1 + 1 + 2 + 4 + 2);
    expect(sch.details.largeBonus).toBe(5); // City Hall + 3 small violet + Residence
    expect(sch.score).toBe(19);
    // unstaffed City Hall gives nothing
    let chOff = mk(3, 'score-cityhall-off');
    chOff = addBuilding(chOff, 'p0', 'bld_city_hall', 0);
    chOff = addBuilding(chOff, 'p0', 'bld_small_market', 0);
    expect(I.scorePlayer(chOff, player(chOff, 'p0')).details.largeBonus).toBe(0);
  });

  it('E60e: total score = VP + printed building VP + occupied large-building bonuses', () => {
    let s = mk(3, 'score-total');
    s = addBuilding(s, 'p0', 'bld_city_hall', 1);
    s = addBuilding(s, 'p0', 'bld_residence', 1);
    s = addBuilding(s, 'p0', 'bld_small_market', 1);
    s = setVp(s, 'p0', 23);
    expect(I.checkInvariants(s)).toEqual([]);
    const sc = I.scorePlayer(s, player(s, 'p0'));
    // buildingVp = 4 + 4 + 1 = 9; bonuses: City Hall (3 violet: city_hall + residence + small_market) = 3, Residence (1 tile) = 4
    expect(sc.details).toMatchObject({ vp: 23, buildingVp: 9, largeBonus: 7, islandFilled: 1, buildings: 3, citySpaces: 5 });
    expect(sc.score).toBe(23 + 9 + 7);
    expect(sc.score).toBe(39);
  });

  it('E61: ties are broken by doubloons + goods barrels; exact ties share a rank and skip the next (1,1,3)', () => {
    let s = mk(3, 'rank-tie');
    s = setVp(s, 'p0', 10);
    s = setVp(s, 'p1', 10);
    s = setVp(s, 'p2', 8);
    s = edit(s, (c) => {
      player(c, 'p0').doubloons = 2;
      player(c, 'p1').doubloons = 3;
      player(c, 'p2').doubloons = 9;
    });
    expect(I.checkInvariants(s)).toEqual([]);
    let rows = I.buildRankings(s);
    expect(rows.map((r) => [r.playerId, r.rank, r.score])).toEqual([
      ['p1', 1, 10],
      ['p0', 2, 10],
      ['p2', 3, 8],
    ]);
    expect(rows[0].details.tiebreak).toBe(3);
    expect(rows[1].details.tiebreak).toBe(2);

    // goods count as one doubloon each in the tiebreak
    let g = edit(s, (c) => {
      player(c, 'p0').doubloons = 0;
      c.goodsSupply.good_sugar -= 3;
      player(c, 'p0').goods.good_sugar = 3; // tiebreak 3 > p1's 3? equal -> still tied
    });
    g = edit(g, (c) => {
      player(c, 'p1').doubloons = 2; // p1 tiebreak 2
    });
    rows = I.buildRankings(g);
    expect(rows.map((r) => [r.playerId, r.rank])).toEqual([
      ['p0', 1],
      ['p1', 2],
      ['p2', 3],
    ]);
    expect(rows[0].details).toMatchObject({ doubloons: 0, goodsCount: 3, tiebreak: 3 });

    // both score and tiebreak identical -> shared rank, next rank skips (1,1,3)
    let tie = mk(3, 'rank-exact-tie');
    tie = setVp(tie, 'p0', 10);
    tie = setVp(tie, 'p1', 10);
    tie = setVp(tie, 'p2', 10);
    tie = edit(tie, (c) => {
      player(c, 'p0').doubloons = 2;
      player(c, 'p1').doubloons = 2;
      player(c, 'p2').doubloons = 1;
    });
    rows = I.buildRankings(tie);
    expect(rows.map((r) => [r.playerId, r.rank])).toEqual([
      ['p0', 1],
      ['p1', 1],
      ['p2', 3],
    ]);
    expect(rows[0].details).toEqual({
      vp: 10,
      buildingVp: 0,
      largeBonus: 0,
      doubloons: 2,
      goodsCount: 0,
      tiebreak: 2,
      islandFilled: 1,
      buildings: 0,
      colonists: 0,
      citySpaces: 0,
    });
    expect(rows[1].details).toEqual(rows[0].details);

    // tie at the bottom: (1,2,2)
    let low = mk(3, 'rank-low-tie');
    low = setVp(low, 'p0', 12);
    low = setVp(low, 'p1', 8);
    low = setVp(low, 'p2', 8);
    low = edit(low, (c) => {
      player(c, 'p0').doubloons = 0;
      player(c, 'p1').doubloons = 4;
      player(c, 'p2').doubloons = 4;
    });
    expect(I.buildRankings(low).map((r) => [r.playerId, r.rank])).toEqual([
      ['p0', 1],
      ['p1', 2],
      ['p2', 2],
    ]);
  });

  it('E66: each end trigger lets the round finish, then GAME_OVER follows ROUND_ENDED; untriggered rounds just continue', () => {
    // (1) colonists: E29-style shortfall during the mayor phase
    let m = addBuilding(mk(3, 'end-colonists'), 'p1', 'bld_indigo', 0);
    m = addBuilding(m, 'p1', 'bld_sugar', 0);
    m = edit(m, (c) => {
      const extra = c.colonistSupply - 2;
      c.colonistSupply = 2;
      c.colonistShip += extra;
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    let cur = applyEv(m, { type: 'SELECT_ROLE', role: 'role_mayor' }).next;
    while (cur.phase === 'MAYOR_TAKE') cur = applyEv(cur, { type: 'MAYOR_TAKE', take: false }).next;
    expect(cur.endTriggered).toBe(true);
    expect(cur.endReasons).toContain('colonists');
    expect(cur.phase).toBe('ROLE_SELECT'); // the round continues with the remaining role picks
    let chase = continueToEnd(cur);
    let picksBeforeEnd = 0;
    const roundEndIdx = chase.log.findIndex((e) => e.type === 'ROUND_ENDED');
    const overIdx = chase.log.findIndex((e) => e.type === 'GAME_OVER');
    for (let i = 0; i < roundEndIdx; i += 1) if (chase.log[i].type === 'ROLE_SELECTED') picksBeforeEnd += 1;
    expect(picksBeforeEnd).toBeGreaterThanOrEqual(1); // the rest of the round was still played
    expect(roundEndIdx).toBeGreaterThan(0);
    expect(overIdx).toBe(roundEndIdx + 1); // GAME_OVER immediately follows ROUND_ENDED
    expect(chase.final.phase).toBe('GAME_OVER');
    expect(chase.final.endReasons).toContain('colonists');
    expect(chase.final.activeSeat).toBeNull();
    expect(chase.final.rankings).toBeTruthy();

    // (2) city12: 10 -> 12 city spaces with a 2-space large building
    let b = setPhase(mk(3, 'end-city12'), 'BUILDER', 0, 'role_builder', { chooserId: 'p0', chooserSeat: 0, actorIndex: 0 });
    for (const id of ['bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house', 'bld_factory', 'bld_university'] as BuildingId[]) {
      b = addBuilding(b, 'p0', id, 0); // 4 x 2 spaces + 1 + 1 = 10 used
    }
    b = edit(b, (c) => {
      player(c, 'p0').doubloons = 10;
      player(c, 'p1').doubloons = 0;
      player(c, 'p2').doubloons = 0;
    });
    expect(I.checkInvariants(b)).toEqual([]);
    const b2 = applyEv(b, { type: 'BUILDER_BUILD', buildingId: 'bld_city_hall' });
    expect(player(b2.next, 'p0').citySpacesUsed).toBe(12);
    expect(b2.next.endTriggered).toBe(true);
    expect(b2.next.endReasons).toEqual(['city12']);
    expect(b2.next.phase).toBe('ROLE_SELECT'); // the round still finishes
    expect(b2.next.activeSeat).toBe(1);
    const chase2 = continueToEnd(b2.next);
    const re2 = chase2.log.findIndex((e) => e.type === 'ROUND_ENDED');
    const go2 = chase2.log.findIndex((e) => e.type === 'GAME_OVER');
    expect(re2).toBeGreaterThanOrEqual(0);
    expect(go2).toBe(re2 + 1);
    let picks2 = 0;
    for (let i = 0; i < re2; i += 1) if (chase2.log[i].type === 'ROLE_SELECTED') picks2 += 1;
    expect(picks2).toBeGreaterThanOrEqual(1);
    expect(chase2.final.endReasons).toContain('city12');
    expect(chase2.final.rankings).toBeTruthy();

    // (3) vp_pool: E52 style pool drain
    let v = setGoods(mk(3, 'end-vppool'), 'p0', { good_corn: 3 });
    v = edit(v, (c) => {
      c.vpPool = 2;
      player(c, 'p0').vp = 73;
      c.phase = 'CAPTAIN';
      c.activeSeat = 0;
      c.currentRole = 'role_captain';
      c.roleState = { chooserId: 'p0', chooserSeat: 0, cursorSeat: 0, firstLoadDone: false, wharfUsed: {}, storeIndex: 0 };
    });
    const vpDone = applyEv(v, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 });
    expect(vpDone.next.endTriggered).toBe(true);
    expect(vpDone.next.endReasons).toEqual(['vp_pool']);
    expect(vpDone.next.phase).toBe('ROLE_SELECT');
    const chase3 = continueToEnd(vpDone.next);
    const re3 = chase3.log.findIndex((e) => e.type === 'ROUND_ENDED');
    const go3 = chase3.log.findIndex((e) => e.type === 'GAME_OVER');
    expect(go3).toBe(re3 + 1);
    expect(chase3.final.endReasons).toContain('vp_pool');
    expect(chase3.final.rankings).toBeTruthy();

    // (4) no trigger: ROUND_ENDED is followed by ROUND_START and the next round begins with a new governor
    let n = edit(mk(3, 'end-none'), (c) => {
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    let guard = 0;
    let startedRound = false;
    while (guard < 500 && !startedRound) {
      guard += 1;
      const r = stepBot(n);
      const types = r.events.map((e) => e.type);
      const idx = types.indexOf('ROUND_ENDED');
      if (idx >= 0) {
        expect(types[idx + 1]).toBe('ROUND_START');
        expect(r.next.endTriggered).toBe(false);
        expect(r.next.round).toBe(n.round + 1);
        expect(r.next.governorSeat).toBe((n.governorSeat + 1) % 3);
        expect(r.next.phase).toBe('ROLE_SELECT');
        startedRound = true;
      }
      n = r.next;
    }
    expect(startedRound).toBe(true);
  });
});

/* ==========================================================================
 * player views (hidden information, R9)
 * ========================================================================== */

describe('player views', () => {
  it('E62: only the viewer and the game-over table see VP; spectators see nothing hidden; no deck contents leak', () => {
    let s = mk(3, 'view-hidden');
    s = setVp(s, 'p0', 7);
    s = setVp(s, 'p1', 9);
    s = setVp(s, 'p2', 5);
    s = edit(s, (c) => {
      player(c, 'p0').doubloons = 4;
      player(c, 'p1').doubloons = 1;
      player(c, 'p2').doubloons = 0;
    });
    const snapshot = JSON.stringify(s);

    const v0 = P.getPlayerView(s, 'p0');
    expect(v0.youId).toBe('p0');
    expect(v0.players[0].vp).toBe(7);
    expect(v0.players[1].vp).toBeNull();
    expect(v0.players[2].vp).toBeNull();
    // everything else is public
    expect(v0.players.map((p) => p.doubloons)).toEqual([4, 1, 0]);
    expect(v0.players[0].island).toEqual(player(s, 'p0').island);
    expect(v0.players[0].goods).toEqual(player(s, 'p0').goods);
    expect(v0.phase).toBe('ROLE_SELECT');
    expect(v0.round).toBe(1);
    expect(v0.governorId).toBe('p0');
    expect(v0.selectorId).toBe('p0');
    expect(v0.activePlayerId).toBe('p0');
    expect(v0.actionSeq).toBe(0);
    expect(v0.roleQuota).toBe(1);
    expect(v0.faceup).toEqual(s.faceup);
    expect(v0.hints).toEqual(I.getHints(s, 'p0'));
    expect(v0.hints.selectableRoles.length).toBe(6);
    expect('rankings' in v0).toBe(false);

    // deck and discard are counts only
    expect('plantationDeck' in v0).toBe(false);
    expect('plantationDiscard' in v0).toBe(false);
    expect('seed' in v0).toBe(false);
    expect(v0.deckCount).toBe(s.plantationDeck.length);
    expect(v0.discardCount).toBe(s.plantationDiscard.length);
    expect(JSON.stringify(v0)).not.toContain(JSON.stringify(s.plantationDeck));

    // the other players' views: each sees only their own VP, and their own hints
    const v1 = P.getPlayerView(s, 'p1');
    expect(v1.players.map((p) => p.vp)).toEqual([null, 9, null]);
    expect(v1.hints).toEqual(I.getHints(s, 'p1'));
    expect(v1.hints.canAct).toBe(false);
    expect(v1.hints.selectableRoles).toEqual([]);
    expect(v1.youId).toBe('p1');

    // spectator: nobody sees any VP, neutral hints
    const vs = P.getPlayerView(s, null);
    expect(vs.youId).toBe('');
    expect(vs.players.map((p) => p.vp)).toEqual([null, null, null]);
    expect(vs.hints).toEqual(I.emptyHints(s));
    expect(vs.hints.canAct).toBe(false);
    // unknown viewer behaves like a spectator
    const vg = P.getPlayerView(s, 'ghost');
    expect(vg.players.map((p) => p.vp)).toEqual([null, null, null]);
    expect(vg.hints).toEqual(I.emptyHints(s));

    // views are snapshots: mutating them never changes the authoritative state
    v0.players[0].goods.good_corn = 99;
    v0.players[0].island.quarries = 9;
    (v0.faceup as PlantationId[]).push('plant_coffee');
    (v0.ships[0] as { count: number }).count = 77;
    expect(JSON.stringify(s)).toBe(snapshot);

    // at GAME_OVER everything is public
    const { final } = runBotGame(3, 'view-over');
    const over0 = P.getPlayerView(final, 'p0');
    expect(over0.players.every((p) => typeof p.vp === 'number')).toBe(true);
    expect(over0.rankings).toEqual(final.rankings);
    const overSpec = P.getPlayerView(final, null);
    expect(overSpec.players.every((p) => typeof p.vp === 'number')).toBe(true);
    expect(overSpec.rankings).toEqual(final.rankings);
    expect(overSpec.hints.canAct).toBe(false);
    expect(over0.activePlayerId).toBeNull();
    expect(over0.selectorId).toBeNull();
  });
});

/* ==========================================================================
 * illegal actions in every phase (R33)
 * ========================================================================== */

describe('illegal actions leave the state untouched (E63)', () => {
  it('every phase rejects at least two malformed actions without side effects', () => {
    // ROLE_SELECT
    const sel = mk(3, 'ill-role');
    illegal(sel, { type: 'SELECT_ROLE', role: 'role_settler' }, 'NOT_YOUR_TURN', 'p1');
    illegal(sel, { type: 'SELECT_ROLE', role: 'role_prospector' }, 'ROLE_NOT_AVAILABLE'); // not in play with 3 players
    illegal(sel, { type: 'SELECT_ROLE', role: 'role_nope' as RoleId }, 'ROLE_NOT_AVAILABLE');
    illegal(sel, { type: 'MAYOR_TAKE', take: true }, 'INVALID_ACTION');
    expect(sel.phase).toBe('ROLE_SELECT');

    // SETTLER_HACIENDA / SETTLER_PICK
    let hac = addBuilding(mk(3, 'ill-settler'), 'p0', 'bld_hacienda', 1);
    hac = edit(hac, (c) => {
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    hac = apply(hac, { type: 'SELECT_ROLE', role: 'role_settler' });
    expect(hac.phase).toBe('SETTLER_HACIENDA');
    illegal(hac, { type: 'SETTLER_HACIENDA', draw: 'yes' as unknown as boolean }, 'INVALID_ACTION');
    illegal(hac, { type: 'SETTLER_PICK', tile: null }, 'INVALID_ACTION');
    illegal(hac, { type: 'SETTLER_HACIENDA', draw: true }, 'NOT_YOUR_TURN', 'p1');
    const pick = apply(hac, { type: 'SETTLER_HACIENDA', draw: false });
    expect(pick.phase).toBe('SETTLER_PICK');
    const missing = PLANTATION_IDS.find((t) => !pick.faceup.includes(t)) as PlantationId;
    illegal(pick, { type: 'SETTLER_PICK', tile: missing }, 'TILE_NOT_AVAILABLE');
    illegal(pick, { type: 'SETTLER_PICK', tile: 123 as unknown as IslandTileId }, 'TILE_NOT_AVAILABLE');
    illegal(pick, { type: 'SETTLER_HACIENDA', draw: true }, 'INVALID_ACTION');

    // MAYOR_TAKE / MAYOR_PLACE
    let mt = edit(mk(3, 'ill-mayor'), (c) => {
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    mt = apply(mt, { type: 'SELECT_ROLE', role: 'role_mayor' });
    expect(mt.phase).toBe('MAYOR_TAKE');
    illegal(mt, { type: 'MAYOR_TAKE', take: 1 as unknown as boolean }, 'INVALID_ACTION');
    illegal(mt, { type: 'MAYOR_PLACE', plantations: {} }, 'INVALID_ACTION');
    illegal(mt, { type: 'MAYOR_TAKE', take: true }, 'NOT_YOUR_TURN', 'p1');
    let mp = giveTile(mk(3, 'ill-mayor-place'), 'p0', 'plant_corn', 2);
    mp = edit(mp, (c) => {
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    mp = apply(mp, { type: 'SELECT_ROLE', role: 'role_mayor' });
    mp = apply(mp, { type: 'MAYOR_TAKE', take: false });
    mp = apply(mp, { type: 'MAYOR_TAKE', take: false });
    mp = apply(mp, { type: 'MAYOR_TAKE', take: false });
    expect(mp.phase).toBe('MAYOR_PLACE');
    illegal(mp, { type: 'MAYOR_PLACE', plantations: {} }, 'INVALID_PLACEMENT');
    illegal(mp, { type: 'MAYOR_PLACE', plantations: { plant_corn: 2 } }, 'INVALID_PLACEMENT');
    illegal(mp, { type: 'MAYOR_PLACE', quarries: 1 }, 'INVALID_PLACEMENT');
    illegal(mp, { type: 'MAYOR_TAKE', take: true }, 'INVALID_ACTION');

    // BUILDER
    let bld = setPhase(mk(3, 'ill-builder'), 'BUILDER', 0, 'role_builder', { chooserId: 'p0', chooserSeat: 0, actorIndex: 0 });
    bld = edit(bld, (c) => {
      player(c, 'p0').doubloons = 20;
      player(c, 'p0').citySpacesUsed = 11;
    });
    illegal(bld, { type: 'BUILDER_BUILD', buildingId: 'bld_unknown' as BuildingId }, 'BUILDING_UNAVAILABLE');
    illegal(bld, { type: 'BUILDER_BUILD', buildingId: 'bld_city_hall' }, 'NOT_ENOUGH_SPACES');
    illegal(bld, { type: 'BUILDER_BUILD', buildingId: 'bld_fortress' }, 'NOT_ENOUGH_SPACES');
    illegal(bld, { type: 'BUILDER_PASS' }, 'NOT_YOUR_TURN', 'p1');
    illegal(bld, { type: 'TRADER_SELL', good: null }, 'INVALID_ACTION');

    // CRAFTSMAN
    let cr = giveTile(mk(3, 'ill-craftsman'), 'p0', 'plant_corn', 2, 2);
    cr = edit(cr, (c) => {
      c.phase = 'ROLE_SELECT';
      c.activeSeat = 0;
      c.selectorCursorSeat = 0;
      c.currentRole = null;
      c.roleState = null;
    });
    cr = apply(cr, { type: 'SELECT_ROLE', role: 'role_craftsman' });
    expect(cr.phase).toBe('CRAFTSMAN');
    illegal(cr, { type: 'CRAFTSMAN_EXTRA', good: 'good_sugar' }, 'GOOD_NOT_PRODUCIBLE');
    illegal(cr, { type: 'CRAFTSMAN_EXTRA', good: 'good_tobacco' }, 'GOOD_NOT_PRODUCIBLE');
    illegal(cr, { type: 'CRAFTSMAN_EXTRA', good: null }, 'NOT_YOUR_TURN', 'p1');
    illegal(cr, { type: 'BUILDER_PASS' }, 'INVALID_ACTION');

    // TRADER
    let tr = setGoods(mk(3, 'ill-trader'), 'p0', { good_indigo: 1 });
    tr = edit(tr, (c) => {
      satisfyAllQuota(c);
      c.phase = 'TRADER';
      c.activeSeat = 0;
      c.currentRole = 'role_trader';
      c.roleState = { chooserId: 'p0', chooserSeat: 0, actorIndex: 0 };
    });
    illegal(tr, { type: 'TRADER_SELL', good: 'good_coffee' }, 'GOOD_NOT_AVAILABLE');
    illegal(tr, { type: 'TRADER_SELL', good: 'nope' as GoodId }, 'GOOD_NOT_AVAILABLE');
    illegal(tr, { type: 'TRADER_SELL', good: 'good_indigo' }, 'NOT_YOUR_TURN', 'p1');
    illegal(tr, { type: 'CRAFTSMAN_EXTRA', good: null }, 'INVALID_ACTION');

    // CAPTAIN
    let cap = setGoods(mk(3, 'ill-captain'), 'p0', { good_corn: 2 });
    cap = edit(cap, (c) => {
      c.phase = 'CAPTAIN';
      c.activeSeat = 0;
      c.currentRole = 'role_captain';
      c.roleState = { chooserId: 'p0', chooserSeat: 0, cursorSeat: 0, firstLoadDone: false, wharfUsed: {}, storeIndex: 0 };
    });
    illegal(cap, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 9 }, 'ILLEGAL_LOAD');
    illegal(cap, { type: 'CAPTAIN_LOAD', good: 'good_coffee', shipIndex: 0 }, 'ILLEGAL_LOAD');
    illegal(cap, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 }, 'NOT_YOUR_TURN', 'p1');
    illegal(cap, { type: 'CAPTAIN_STORE', warehouseKinds: [] }, 'INVALID_ACTION');

    // CAPTAIN_STORE
    let st = setGoods(mk(3, 'ill-store'), 'p0', { good_sugar: 3 });
    st = edit(st, (c) => {
      c.phase = 'CAPTAIN_STORE';
      c.activeSeat = 0;
      c.currentRole = 'role_captain';
      c.roleState = { chooserId: 'p0', chooserSeat: 0, cursorSeat: 0, firstLoadDone: true, wharfUsed: {}, storeIndex: 0 };
    });
    illegal(st, { type: 'CAPTAIN_STORE', warehouseKinds: ['good_sugar'] }, 'INVALID_STORAGE');
    illegal(st, { type: 'CAPTAIN_STORE', warehouseKinds: [], windroseGood: 'good_coffee' }, 'INVALID_STORAGE');
    illegal(st, { type: 'CAPTAIN_STORE', warehouseKinds: [] }, 'NOT_YOUR_TURN', 'p1');
    illegal(st, { type: 'CAPTAIN_LOAD', good: 'good_sugar', shipIndex: 0 }, 'INVALID_ACTION');

    // GAME_OVER
    const { final } = runBotGame(3, 'ill-over');
    expect(P.getValidActions(final, 'p0')).toEqual([]);
    illegal(final, { type: 'SELECT_ROLE', role: 'role_settler' }, 'NOT_YOUR_TURN', 'p0');
    illegal(final, { type: 'BUILDER_PASS' }, 'NOT_YOUR_TURN', 'p1');
    expect(final.phase).toBe('GAME_OVER');
  });
});

/* ==========================================================================
 * bot games, determinism, invariants, performance
 * ========================================================================== */

describe('hosted bot games (E64/E65)', () => {
  it.each([2, 3, 4])('E64: %i-player bot games reach GAME_OVER across 20 seeds with invariants after every step', (n) => {
    for (let i = 0; i < 20; i += 1) {
      const seed = `bot-${n}p-${i}`;
      const { final, steps } = runBotGame(n, seed);
      expect(steps).toBeGreaterThan(10);
      expect(steps).toBeLessThan(2000);
      expect(final.phase).toBe('GAME_OVER');
      expect(final.activeSeat).toBeNull();
      expect(final.endTriggered).toBe(true);
      expect(final.endReasons.length).toBeGreaterThanOrEqual(1);
      expect(I.checkInvariants(final)).toEqual([]);
      const rankings = final.rankings as unknown as Array<{ playerId: string; rank: number; score: number; details: Record<string, number> }>;
      expect(rankings).toHaveLength(n);
      expect(new Set(rankings.map((r) => r.playerId)).size).toBe(n);
      expect(rankings[0].rank).toBe(1);
      for (let k = 1; k < rankings.length; k += 1) {
        expect(rankings[k].rank).toBeGreaterThanOrEqual(rankings[k - 1].rank);
        const better = rankings[k - 1];
        const worse = rankings[k];
        if (worse.rank > better.rank) {
          const ok = better.score > worse.score || (better.score === worse.score && better.details.tiebreak >= worse.details.tiebreak);
          expect(ok).toBe(true);
        }
      }
      expect(P.getTurnInfo(final)).toEqual({ round: final.round, phase: 'GAME_OVER', activePlayerIds: [] });
      expect(P.checkGameEnd(final).ended).toBe(true);
      expect(P.getValidActions(final, final.players[0].id)).toEqual([]);
    }
  }, 60000);

  it('E65: 2-player variant plays 6 role picks per round (3 each), 1 unselected card, 2 ships and ends properly', () => {
    // static 2-player shape
    const init = mk(2, 'variant-shape');
    expect(init.ships.map((s) => s.capacity)).toEqual([4, 6]);
    expect(init.ships.every((s) => s.kind === null && s.count === 0)).toBe(true);
    expect(init.colonistShip).toBe(2);
    expect(init.faceup).toHaveLength(3);
    expect(init.players.map((p) => p.doubloons)).toEqual([3, 3]);
    expect(PLAYER_COUNT_RULES[2].roleQuota).toBe(3);
    expect(PLAYER_COUNT_RULES[2].roleTypesInPlay).toHaveLength(7);
    expect(init.players.map((p) => I.islandFilled(p))).toEqual([1, 1]);
    expect(init.players[0].island.plantations.plant_indigo).toBe(1);
    expect(init.players[1].island.plantations.plant_corn).toBe(1);

    for (let i = 0; i < 6; i += 1) {
      const { final, log } = runBotGame(2, `variant-2p-${i}`);
      let picksInRound = 0;
      let roundEnds = 0;
      let perPlayer: Record<string, number> = { p0: 0, p1: 0 };
      const pickOrder: string[] = [];
      for (const ev of log) {
        if (ev.type === 'ROLE_SELECTED') {
          picksInRound += 1;
          perPlayer[ev.actorId as string] += 1;
          pickOrder.push(ev.actorId as string);
        } else if (ev.type === 'ROUND_ENDED') {
          roundEnds += 1;
          expect(picksInRound).toBe(6);
          expect(perPlayer).toEqual({ p0: 3, p1: 3 });
          expect((ev.unselected as string[]).length).toBe(1);
          // governor, other, governor, other, governor, other (R28)
          expect(pickOrder[0]).toBe(pickOrder[2]);
          expect(pickOrder[0]).toBe(pickOrder[4]);
          expect(pickOrder[1]).toBe(pickOrder[3]);
          expect(pickOrder[0]).not.toBe(pickOrder[1]);
          picksInRound = 0;
          perPlayer = { p0: 0, p1: 0 };
          pickOrder.length = 0;
        }
      }
      expect(roundEnds).toBeGreaterThan(0);
      expect(picksInRound).toBe(0);
      expect(final.phase).toBe('GAME_OVER');
      expect(final.rankings).toBeTruthy();
      expect((final.rankings as unknown[]).length).toBe(2);
    }
  }, 60000);
});

describe('determinism and seeding (R25/R31)', () => {
  it('identical seeds and actions reproduce identical states, events and rankings; other seeds diverge', () => {
    expect(JSON.stringify(mk(3, 'det-a'))).toBe(JSON.stringify(mk(3, 'det-a')));
    expect(JSON.stringify(mk(3, 'det-a').plantationDeck)).not.toBe(JSON.stringify(mk(3, 'det-b').plantationDeck));
    expect(JSON.stringify(mk(4, 'det-a'))).toBe(JSON.stringify(mk(4, 'det-a')));

    const a1 = runBotGame(3, 'det-game-1');
    const a2 = runBotGame(3, 'det-game-1');
    expect(a1.steps).toBe(a2.steps);
    expect(JSON.stringify(a1.final)).toBe(JSON.stringify(a2.final));
    expect(JSON.stringify(a1.log)).toBe(JSON.stringify(a2.log));
    const b = runBotGame(3, 'det-game-2');
    expect(JSON.stringify(b.final)).not.toBe(JSON.stringify(a1.final));
    expect(JSON.stringify(b.log)).not.toBe(JSON.stringify(a1.log));

    // 2-player games are deterministic too
    const t1 = runBotGame(2, 'det-2p');
    const t2 = runBotGame(2, 'det-2p');
    expect(JSON.stringify(t1.final)).toBe(JSON.stringify(t2.final));
    expect(JSON.stringify(t1.log)).toBe(JSON.stringify(t2.log));
  }, 30000);

  it('reshuffle order derives from seed + reshuffle counter (R31)', () => {
    const build = (seed: string): IslandState => {
      let s = mk(3, seed);
      s = edit(s, (c) => {
        c.phase = 'ROLE_SELECT';
        c.activeSeat = 0;
        c.selectorCursorSeat = 0;
        c.currentRole = null;
        c.roleState = null;
      });
      s = apply(s, { type: 'SELECT_ROLE', role: 'role_settler' });
      s = apply(s, { type: 'SETTLER_PICK', tile: null });
      s = apply(s, { type: 'SETTLER_PICK', tile: null });
      return edit(s, (c) => {
        c.plantationDiscard = ['plant_corn', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'plant_corn'];
        c.plantationDeck = [];
      });
    };
    const r1 = applyEv(build('reshuffle-a'), { type: 'SETTLER_PICK', tile: null });
    const r2 = applyEv(build('reshuffle-a'), { type: 'SETTLER_PICK', tile: null });
    const r3 = applyEv(build('reshuffle-b'), { type: 'SETTLER_PICK', tile: null });
    expect(r1.next.reshuffleCount).toBe(1);
    expect(r1.next.faceup).toEqual(r2.next.faceup);
    expect(r1.next.plantationDeck).toEqual(r2.next.plantationDeck);
    expect(JSON.stringify(r1.next.plantationDeck) + JSON.stringify(r1.next.faceup)).not.toBe(
      JSON.stringify(r3.next.plantationDeck) + JSON.stringify(r3.next.faceup),
    );
  });
});

describe('checkInvariants tamper detection', () => {
  it('flags every one of the 12 conservation / consistency rules when a single field is corrupted', () => {
    const base = runUntil(
      mk(3, 'tamper-base'),
      (x) => x.round === 2 && x.phase === 'ROLE_SELECT' && x.vpPool > 0 && !x.endTriggered,
      600,
    );
    expect(I.checkInvariants(base)).toEqual([]);
    const expectErr = (fn: (c: IslandState) => void, needle: string) => {
      const bad = edit(base, fn);
      const errs = I.checkInvariants(bad);
      expect(errs.length, `expected an invariant error containing "${needle}"`).toBeGreaterThan(0);
      expect(errs.join(' | ')).toContain(needle);
    };
    // 1 goods
    expectErr((c) => {
      c.goodsSupply.good_corn += 1;
    }, 'goods conservation good_corn');
    expectErr((c) => {
      c.goodsSupply.good_sugar -= 1;
    }, 'goods conservation good_sugar');
    // 2 colonists
    expectErr((c) => {
      c.colonistSupply += 1;
    }, 'colonist conservation');
    expectErr((c) => {
      c.colonistShip -= 1;
    }, 'colonist conservation');
    // 3 plantations & quarry
    expectErr((c) => {
      c.plantationDeck.push('plant_corn');
    }, 'plantation conservation plant_corn');
    expectErr((c) => {
      c.quarrySupply += 1;
    }, 'quarry conservation');
    // 4 VP pool
    expectErr((c) => {
      player(c, 'p0').vp += 1;
    }, 'vp conservation');
    expectErr((c) => {
      c.vpPool += 1;
    }, 'vp conservation');
    // 5 buildings
    expectErr((c) => {
      c.buildingSupply.bld_small_market += 1;
    }, 'building conservation bld_small_market');
    expectErr((c) => {
      player(c, 'p0').buildings.push({ id: 'bld_small_market', colonists: 0 });
      player(c, 'p0').buildings.push({ id: 'bld_small_market', colonists: 0 });
    }, 'duplicate building bld_small_market');
    expectErr((c) => {
      player(c, 'p0').citySpacesUsed += 1;
    }, 'citySpacesUsed mismatch p0');
    // 6 island / staffed ranges
    expectErr((c) => {
      const p = player(c, 'p0');
      p.island.plantations.plant_indigo += 1;
      p.staffed.plantations.plant_indigo = p.island.plantations.plant_indigo + 1;
    }, 'staffed plantations out of range p0 plant_indigo');
    expectErr((c) => {
      const p = player(c, 'p0');
      p.island.quarries = 0;
      p.staffed.quarries = 1;
    }, 'staffed quarries out of range p0');
    expectErr((c) => {
      player(c, 'p0').sanJuan = -1;
    }, 'sanJuan negative p0');
    // 7 roles & picks
    expectErr((c) => {
      c.picksThisRound.p0 = 5;
    }, 'picksThisRound out of range p0');
    expectErr((c) => {
      c.roles.role_settler.selectedBy = 'p0';
      c.roles.role_settler.doubloons = 3;
    }, 'selected role has coins role_settler');
    expectErr((c) => {
      c.roles.role_prospector.doubloons = 1; // not in play with 3 players
    }, 'inactive role not idle role_prospector');
    // 8 active seat / GAME_OVER shape
    expectErr((c) => {
      c.activeSeat = null;
    }, 'activeSeat invalid');
    expectErr((c) => {
      c.rankings = [];
    }, 'rankings before GAME_OVER');
    expectErr((c) => {
      c.endTriggered = true;
      c.endReasons = [];
    }, 'endTriggered without reason');
    // 9 ships
    expectErr((c) => {
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 99 };
    }, 'ship count out of range 0');
    expectErr((c) => {
      c.ships[0] = { capacity: 4, kind: 'good_corn', count: 0 };
    }, 'ship kind/count mismatch 0');
    // 10 trading house
    expectErr((c) => {
      c.tradingHouse = ['good_corn', 'good_corn', 'good_corn', 'good_corn', 'good_corn'];
    }, 'tradingHouse > 4');
    // 11 duplicate end reason
    expectErr((c) => {
      c.endReasons = ['city12', 'city12'];
      c.endTriggered = true;
    }, 'duplicate endReason city12');
    // 12 actionSeq
    expectErr((c) => {
      c.actionSeq = -1;
    }, 'actionSeq invalid');

    // GAME_OVER shape checks
    const { final } = runBotGame(3, 'tamper-over');
    expect(I.checkInvariants(final)).toEqual([]);
    const badRank = edit(final, (c) => {
      delete (c as { rankings?: unknown }).rankings;
    });
    expect(I.checkInvariants(badRank).join(' | ')).toContain('rankings missing at GAME_OVER');
    const badSeat = edit(final, (c) => {
      c.activeSeat = 0;
    });
    expect(I.checkInvariants(badSeat).join(' | ')).toContain('activeSeat not null at GAME_OVER');

    // good states never report anything
    expect(I.checkInvariants(mk(2, 'tamper-clean'))).toEqual([]);
    expect(I.checkInvariants(mk(4, 'tamper-clean'))).toEqual([]);
  }, 30000);
});

describe('performance (E67)', () => {
  it('4-player bot step < 5ms, whole game < 500ms and serialized player views < 8KB', () => {
    const state0 = mk(4, 'perf-4p');
    let cur = state0;
    let steps = 0;
    let maxStepMs = 0;
    const t0 = performance.now();
    const sizes: number[] = [];
    while (cur.phase !== 'GAME_OVER' && steps < 2000) {
      const pid = activeId(cur);
      const tStep = performance.now();
      const action = P.pickBotAction(cur, pid);
      const r = P.applyAction(cur, pid, action);
      const dt = performance.now() - tStep;
      expect(r.valid, 'bot action valid: ' + r.errorCode).toBe(true);
      if (dt > maxStepMs) maxStepMs = dt;
      cur = r.nextState as IslandState;
      steps += 1;
      if (steps % 25 === 0) {
        for (const vid of ['p0', 'p1', 'p2', 'p3', null]) sizes.push(JSON.stringify(P.getPlayerView(cur, vid)).length);
      }
    }
    const total = performance.now() - t0;
    expect(cur.phase).toBe('GAME_OVER');
    expect(steps).toBeGreaterThan(50);
    expect(maxStepMs).toBeLessThan(5);
    expect(total).toBeLessThan(500);
    for (const st of [state0, cur]) {
      for (const vid of ['p0', 'p1', 'p2', 'p3', null]) sizes.push(JSON.stringify(P.getPlayerView(st, vid)).length);
    }
    expect(Math.max(...sizes)).toBeLessThan(8 * 1024);
  }, 30000);
});

/* ==========================================================================
 * plugin contract & rulings sweep
 * ========================================================================== */

describe('plugin contract & rulings sweep', () => {
  it('normalizeConfig accepts only the four allowed timeout values (R27) and meta matches the contract', () => {
    expect(P.normalizeConfig).toBeTypeOf('function');
    expect(I.normalizeConfig(undefined)).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig(null)).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({})).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({ turnTimeoutSeconds: 30 })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({ turnTimeoutSeconds: 'abc' })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({ turnTimeoutSeconds: 90 })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    for (const t of [60, 120, 180, 300]) expect(I.normalizeConfig({ turnTimeoutSeconds: t })).toEqual({ turnTimeoutSeconds: t, difficulty: 'normal' });
    expect(P.meta).toEqual({
      id: 'island_core',
      minPlayers: 2,
      maxPlayers: 4,
      defaultSkinId: 'island_core.cat_patisserie',
      defaultConfig: { turnTimeoutSeconds: 120, difficulty: 'normal' },
      configOptions: { turnTimeoutSeconds: [60, 120, 180, 300], difficulty: ['easy', 'normal', 'hard'] },
    });
    // setup rejects unsupported player counts and normalises the config
    expect(() => P.setup({ players: players(1), config: { ...DEFAULT_CONFIG }, rngSeed: 'x' })).toThrow();
    expect(() => P.setup({ players: players(5), config: { ...DEFAULT_CONFIG }, rngSeed: 'x' })).toThrow();
    const odd = P.setup({ players: players(3), config: { turnTimeoutSeconds: 999 as never, difficulty: 'normal' }, rngSeed: 'cfg' });
    expect(odd.config).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    // seats are ordered regardless of the input order (R6)
    const shuffled = P.setup({ players: players(3).slice().reverse(), config: { ...DEFAULT_CONFIG }, rngSeed: 'seat' });
    expect(shuffled.players.map((p) => p.id)).toEqual(['p0', 'p1', 'p2']);
    expect(shuffled.players.map((p) => p.seat)).toEqual([0, 1, 2]);
    expect(P.getTurnInfo(shuffled)).toEqual({ round: 1, phase: 'ROLE_SELECT', activePlayerIds: ['p0'] });
    expect(P.checkGameEnd(shuffled)).toEqual({ ended: false });
  });

  it('R1/R32 data anchors: printed building table (cost / VP / column / colonist circles / city spaces), corn price 0, factory income ladder', () => {
    // R1: 2002 printed values, no balance patches (Factory 7 / University 8 as printed).
    // Colonist circles: production 1/1/3/3/3/2; ALL 12 small violet + all 5 large violet have exactly 1 circle.
    const expected: Record<BuildingId, { cat: string; cost: number; vp: number; col: number; cap: number; spaces: number }> = {
      bld_small_indigo: { cat: 'production', cost: 1, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_small_sugar: { cat: 'production', cost: 2, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_indigo: { cat: 'production', cost: 3, vp: 2, col: 2, cap: 3, spaces: 1 },
      bld_sugar: { cat: 'production', cost: 4, vp: 2, col: 2, cap: 3, spaces: 1 },
      bld_tobacco: { cat: 'production', cost: 5, vp: 3, col: 3, cap: 3, spaces: 1 },
      bld_coffee: { cat: 'production', cost: 6, vp: 3, col: 3, cap: 2, spaces: 1 },
      bld_small_market: { cat: 'small_violet', cost: 1, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_hacienda: { cat: 'small_violet', cost: 2, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_construction_hut: { cat: 'small_violet', cost: 2, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_small_warehouse: { cat: 'small_violet', cost: 3, vp: 1, col: 1, cap: 1, spaces: 1 },
      bld_hospice: { cat: 'small_violet', cost: 4, vp: 2, col: 2, cap: 1, spaces: 1 },
      bld_office: { cat: 'small_violet', cost: 5, vp: 2, col: 2, cap: 1, spaces: 1 },
      bld_large_market: { cat: 'small_violet', cost: 5, vp: 2, col: 2, cap: 1, spaces: 1 },
      bld_large_warehouse: { cat: 'small_violet', cost: 6, vp: 2, col: 2, cap: 1, spaces: 1 },
      bld_factory: { cat: 'small_violet', cost: 7, vp: 3, col: 3, cap: 1, spaces: 1 },
      bld_university: { cat: 'small_violet', cost: 8, vp: 3, col: 3, cap: 1, spaces: 1 },
      bld_harbor: { cat: 'small_violet', cost: 8, vp: 3, col: 3, cap: 1, spaces: 1 },
      bld_wharf: { cat: 'small_violet', cost: 9, vp: 3, col: 3, cap: 1, spaces: 1 },
      bld_guild_hall: { cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
      bld_residence: { cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
      bld_fortress: { cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
      bld_customs_house: { cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
      bld_city_hall: { cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
    };
    expect(BUILDING_IDS.slice().sort()).toEqual(Object.keys(expected).sort());
    for (const id of BUILDING_IDS) {
      expect(BUILDINGS[id], id).toMatchObject(expected[id]);
    }
    for (const id of BUILDING_IDS) {
      if (BUILDINGS[id].cat !== 'production') expect(BUILDINGS[id].cap, `${id} circle`).toBe(1);
    }
    expect(GOOD_PRICE).toEqual({ good_corn: 0, good_indigo: 1, good_sugar: 2, good_tobacco: 3, good_coffee: 4 });
    // R32: pure automatic abilities are applied by the engine without a decision
    //  - small market +1 on every sale, large market +2, office allows duplicates, harbor +1 per load (covered above)

    // R33 / R26: actionSeq grows by exactly one per accepted action and every decision point has one active player
    let s = mk(3, 'r33');
    for (let i = 0; i < 40 && s.phase !== 'GAME_OVER'; i += 1) {
      const info = P.getTurnInfo(s);
      expect(info.activePlayerIds).toHaveLength(1);
      const pid = info.activePlayerIds[0];
      const before = s.actionSeq;
      const r = P.applyAction(s, pid, P.pickBotAction(s, pid));
      expect(r.valid).toBe(true);
      s = r.nextState as IslandState;
      expect(s.actionSeq).toBe(before + 1);
    }
    // R8: selecting a role takes all coins on the card immediately, even for the chooser who will pass
    let r8 = mk(3, 'r8');
    r8 = edit(r8, (c) => {
      c.roles.role_builder.doubloons = 3;
      c.selectorCursorSeat = 0;
      c.activeSeat = 0;
    });
    const r8b = applyEv(r8, { type: 'SELECT_ROLE', role: 'role_builder' });
    expect(player(r8b.next, 'p0').doubloons).toBe(2 + 3);
    expect(r8b.next.roles.role_builder.doubloons).toBe(0);
    expect(r8b.events.find((e) => e.type === 'ROLE_SELECTED')).toMatchObject({ actorId: 'p0', role: 'role_builder', doubloonsTaken: 3 });
    expect(r8b.next.phase).toBe('BUILDER');
    // the chooser passes and gets no extra coin (R8)
    const r8c = applyEv(r8b.next, { type: 'BUILDER_PASS' });
    expect(player(r8c.next, 'p0').doubloons).toBe(5);
  });
});

describe('AI 难度三档（easy / normal / hard）', () => {
  type Diff = 'easy' | 'normal' | 'hard';
  const DIFFS: Diff[] = ['easy', 'normal', 'hard'];
  function play2(seed: string, diffs: [Diff, Diff]) {
    const roster = [
      { id: 'p1', nickname: 'P1', seat: 0 },
      { id: 'p2', nickname: 'P2', seat: 1 },
    ];
    let state = P.setup({ players: roster, config: { ...DEFAULT_CONFIG, difficulty: 'normal' }, rngSeed: seed });
    for (let step = 0; step < 20000; step++) {
      const end = P.checkGameEnd(state);
      if (end.ended) return end.rankings as Array<{ playerId: string; rank: number; score: number }>;
      const pid = P.getTurnInfo(state).activePlayerIds[0];
      const idx = pid === 'p1' ? 0 : 1;
      const proxy = { ...state, config: { ...state.config, difficulty: diffs[idx] } };
      const a = P.pickBotAction(proxy, pid);
      const r = P.applyAction(state, pid, a);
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
    expect(P.meta.configOptions?.difficulty).toEqual(DIFFS);
    expect(P.normalizeConfig!({ difficulty: 'hard' }).difficulty).toBe('hard');
    expect(P.normalizeConfig!({ difficulty: 'whatever' }).difficulty).toBe('normal');
  });
  it('三档都能合法托管打完 2 人局，平均得分 normal > easy、hard > normal', () => {
    const ne = avgScores('normal', 'easy');
    expect(ne.a).toBeGreaterThan(ne.b);
    const hn = avgScores('hard', 'normal');
    expect(hn.a).toBeGreaterThan(hn.b);
  });
});
