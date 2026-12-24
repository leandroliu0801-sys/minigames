import { describe, expect, it } from 'vitest';
import {
  ANIMAL_CARDS, CARD_BY_ID, CELL_COORDS, CELL_IDS, CELL_NEIGHBORS, DEFAULT_CONFIG,
  GAME_ID, habitatCoreInternals as I, habitatCorePlugin as P, TERR_COUNTS, TERR_IDS,
  type HabitatAction, type HabitatConfig, type HabitatState,
} from '../src/index';

const PB = 'p1';
function players(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), nickname: 'P' + (i + 1), seat: i }));
}
function mk(n = 3, rngSeed = 'seed-1', config: HabitatConfig = { ...DEFAULT_CONFIG }): HabitatState {
  return P.setup({ players: players(n), config, rngSeed });
}
function apply(s: HabitatState, a: HabitatAction, pid = PB): HabitatState {
  const r = P.applyAction(s, pid, a);
  expect(r.valid, `${a.type} should be valid: ${r.errorCode}`).toBe(true);
  return r.nextState as HabitatState;
}
function illegal(s: HabitatState, a: HabitatAction, code?: string, pid = PB) {
  const before = JSON.stringify(s);
  const r = P.applyAction(s, pid, a);
  expect(r.valid).toBe(false);
  if (code) expect(r.errorCode).toBe(code);
  expect(r.nextState).toBeUndefined();
  expect(JSON.stringify(s)).toBe(before);
}
function edit(s: HabitatState, fn: (x: HabitatState) => void): HabitatState {
  const c = structuredClone(s);
  fn(c);
  return c;
}
function put(s: HabitatState, cells: Record<string, string[]>, pid = PB): HabitatState {
  return edit(s, (c) => {
    const p = c.players.find((x) => x.id === pid)!;
    for (const [cid, st] of Object.entries(cells)) p.board[cid].stack = st.slice();
  });
}
function giveCard(s: HabitatState, cardId: string, cubesLeft?: number, pid = PB): HabitatState {
  return edit(s, (c) => {
    const p = c.players.find((x) => x.id === pid)!;
    const def = CARD_BY_ID[cardId];
    const di = c.deck.indexOf(cardId);
    if (di >= 0) c.deck.splice(di, 1);
    else { const mi = c.market.indexOf(cardId); if (mi >= 0) c.market.splice(mi, 1); }
    const left = cubesLeft ?? def.cubes;
    c.cubePool -= left;
    p.hand.push({ cardId, cubesLeft: left });
  });
}
function takeAndPlace(s: HabitatState, zone?: string): HabitatState {
  const z = zone ?? Object.keys(s.zones).find((k) => s.zones[k].length === 3)!;
  let out = apply(s, { type: 'TAKE_TOKENS', zone: z });
  for (let k = 0; k < 3; k++) {
    const p = out.players.find((x) => x.id === out.activePlayerId)!;
    const terr = p.pending[0];
    const cell = CELL_IDS.find((c) => !p.board[c].cube && I.effStack(p, c).length < 3 && I.canStackOn(I.effStack(p, c), terr))!;
    out = apply(out, { type: 'PLACE_TOKEN', cell, terr });
  }
  return out;
}
function runBotGame(n: number, seed: string): HabitatState {
  let state = mk(n, seed);
  let guard = 0;
  while (!P.checkGameEnd(state).ended) {
    guard += 1;
    if (guard > 3000) throw new Error(`bot game ${n}p/${seed} did not terminate`);
    const active = P.getTurnInfo(state).activePlayerIds[0];
    const action = P.pickBotAction(state, active);
    const r = P.applyAction(state, active, action);
    expect(r.valid, `bot action ${action.type} rejected: ${r.errorCode}`).toBe(true);
    state = r.nextState as HabitatState;
    expect(I.checkInvariants(state)).toEqual([]);
  }
  return state;
}

describe('meta / setup / data', () => {
  it('case 1: meta, 2/3/4 player setup', () => {
    expect(P.meta.id).toBe(GAME_ID);
    expect(P.meta.minPlayers).toBe(2);
    expect(P.meta.maxPlayers).toBe(4);
    expect(P.meta.defaultSkinId).toBe('cat_patisserie');
    expect(P.meta.defaultConfig).toEqual(DEFAULT_CONFIG);
    for (const n of [2, 3, 4]) {
      const s = mk(n);
      expect(s.bag.length).toBe(105);
      expect(Object.keys(s.zones).length).toBe(5);
      for (const z of Object.keys(s.zones)) expect(s.zones[z].length).toBe(3);
      expect(s.market.length).toBe(5);
      expect(s.deck.length).toBe(27);
      expect(s.cubePool).toBe(66);
      expect(s.players.map((p) => p.id)).toEqual(players(n).map((p) => p.id));
      expect(s.phase).toBe('TOKEN_TAKE');
      expect(s.activePlayerId).toBe('p1');
      expect(I.checkInvariants(s)).toEqual([]);
    }
  });

  it('case 33: same rngSeed reproduces identical state', () => {
    expect(JSON.stringify(mk(3, 'abc'))).toBe(JSON.stringify(mk(3, 'abc')));
    expect(JSON.stringify(mk(3, 'abc'))).not.toBe(JSON.stringify(mk(3, 'abd')));
  });

  it('R1: 19 cells, symmetric neighbours, degree 3-6, rotation self-map', () => {
    expect(CELL_IDS.length).toBe(19);
    for (const a of CELL_IDS) {
      expect(CELL_NEIGHBORS[a].length).toBeGreaterThanOrEqual(3);
      expect(CELL_NEIGHBORS[a].length).toBeLessThanOrEqual(6);
      for (const b of CELL_NEIGHBORS[a]) expect(CELL_NEIGHBORS[b]).toContain(a);
    }
    const cx = 5 * Math.sqrt(3) * 37 / 2 + 4, cy = (8 * 37) / 2 + 4;
    for (const a of CELL_IDS) {
      const A = CELL_COORDS[a];
      for (let k = 1; k < 6; k++) {
        const ang = Math.PI / 3 * k, c = Math.cos(ang), s = Math.sin(ang);
        const x = cx + (A.x - cx) * c - (A.y - cy) * s;
        const y = cy + (A.x - cx) * s + (A.y - cy) * c;
        const best = Math.min(...CELL_IDS.map((b) => Math.hypot(CELL_COORDS[b].x - x, CELL_COORDS[b].y - y)));
        expect(best).toBeLessThan(0.001);
      }
    }
  });

  it('R8/R11: 32 original cards, points.length = cubes+1, anchor valid', () => {
    expect(ANIMAL_CARDS.length).toBe(32);
    for (const c of ANIMAL_CARDS) {
      expect(c.points.length).toBe(c.cubes + 1);
      expect(c.points[c.points.length - 1]).toBe(0);
      expect(c.anchor).toBeGreaterThanOrEqual(0);
      expect(c.anchor).toBeLessThan(c.habitat.length);
      expect(c.px.length).toBe(c.habitat.length);
      expect(c.id).toMatch(/^card_\d\d$/);
    }
    expect(ANIMAL_CARDS.reduce((s, c) => s + c.cubes, 0)).toBe(82);
    expect(Object.values(TERR_COUNTS).reduce((a, b) => a + b, 0)).toBe(120);
    expect(TERR_IDS.length).toBe(6);
  });

  it('R9: normalizeConfig validates boardSide and timeout', () => {
    expect(P.normalizeConfig!({ boardSide: 'island', turnTimeoutSeconds: 120 })).toEqual({ boardSide: 'island', turnTimeoutSeconds: 120 });
    expect(P.normalizeConfig!({ boardSide: 'bad', turnTimeoutSeconds: 999 })).toEqual(DEFAULT_CONFIG);
    expect(P.meta.configOptions).toEqual({ turnTimeoutSeconds: [60, 120, 180, 300], boardSide: ['river', 'island'] });
    expect(mk(2, 's', { boardSide: 'island', turnTimeoutSeconds: 120 }).boardSide).toBe('island');
  });
});

describe('token taking / staging / confirming (R12, case 2/38/39/40/30)', () => {
  it('case 2: TAKE_TOKENS moves 3 tokens to pending and clears zone', () => {
    const s = mk();
    const z = Object.keys(s.zones)[0];
    const toks = s.zones[z].slice();
    const out = apply(s, { type: 'TAKE_TOKENS', zone: z });
    expect(out.phase).toBe('TOKEN_PLACE');
    expect(out.players[0].pending).toEqual(toks);
    expect(out.zones[z]).toEqual([]);
    expect(I.checkInvariants(out)).toEqual([]);
  });

  it('case 38: staged tokens do not touch the board, block cubes and END_TURN', () => {
    let s = apply(mk(), { type: 'TAKE_TOKENS', zone: Object.keys(mk().zones)[0] });
    const p = s.players[0];
    const cid = CELL_IDS.find((c) => I.canStackOn(p.board[c].stack, p.pending[0]))!;
    s = giveCard(s, 'card_01');
    s = apply(s, { type: 'PLACE_TOKEN', cell: cid, terr: p.pending[0] });
    expect(s.players[0].board[cid].stack).toEqual([]);
    expect(s.players[0].staged.length).toBe(1);
    expect(s.players[0].pending.length).toBe(2);
    illegal(s, { type: 'PLACE_CUBE', cardId: 'card_01' }, 'STAGED_PENDING');
    illegal(s, { type: 'END_TURN' }, 'WRONG_PHASE');
    expect(I.checkInvariants(s)).toEqual([]);
  });

  it('case 39: UNDO_TOKEN (last / by cell / all) returns tokens to pending', () => {
    let s = apply(mk(), { type: 'TAKE_TOKENS', zone: Object.keys(mk().zones)[0] });
    const p = s.players[0];
    const cid = CELL_IDS.find((c) => I.canStackOn(p.board[c].stack, p.pending[0]))!;
    s = apply(s, { type: 'PLACE_TOKEN', cell: cid, terr: p.pending[0] });
    s = apply(s, { type: 'UNDO_TOKEN' });
    expect(s.players[0].staged.length).toBe(0);
    expect(s.players[0].pending.length).toBe(3);
    s = apply(s, { type: 'PLACE_TOKEN', cell: cid, terr: s.players[0].pending[0] });
    s = apply(s, { type: 'UNDO_TOKEN', cell: cid });
    expect(s.players[0].staged.length).toBe(0);
    illegal(s, { type: 'UNDO_TOKEN', cell: 'cell_A1' }, 'NO_STAGED');
    expect(I.checkInvariants(s)).toEqual([]);
  });

  it('case 40: CONFIRM_PLACEMENT writes in staged order and emits TOKEN_PLACED', () => {
    let s = takeAndPlace(mk());
    expect(s.players[0].staged.length).toBe(3);
    expect(s.players[0].pending.length).toBe(0);
    const r = P.applyAction(s, PB, { type: 'CONFIRM_PLACEMENT' });
    expect(r.valid).toBe(true);
    const out = r.nextState as HabitatState;
    expect(out.phase).toBe('TURN_END');
    expect(out.players[0].staged).toEqual([]);
    expect(CELL_IDS.reduce((n, c) => n + out.players[0].board[c].stack.length, 0)).toBe(3);
    expect(r.events!.filter((e) => e.type === 'TOKEN_PLACED').length).toBe(3);
    expect(r.events!.some((e) => e.type === 'PLACEMENT_CONFIRMED')).toBe(true);
    expect(I.checkInvariants(out)).toEqual([]);
  });

  it('case 30 / R12: END_TURN rejected before confirm, CONFIRM rejected when incomplete', () => {
    let s = apply(mk(), { type: 'TAKE_TOKENS', zone: 'zone_1' });
    illegal(s, { type: 'CONFIRM_PLACEMENT' }, 'NOT_ALL_STAGED');
    illegal(s, { type: 'END_TURN' }, 'WRONG_PHASE');
    s = takeAndPlace(mk());
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    expect(s.phase).toBe('TURN_END');
    expect(P.applyAction(s, PB, { type: 'END_TURN' }).valid).toBe(true);
  });
});

describe('stacking rules (case 6-9/35, R7/R13)', () => {
  const cases: Array<[string[], string, boolean]> = [
    [[], 'terr_blue', true], [[], 'terr_red', true],
    [['terr_brown'], 'terr_green', true], [['terr_brown', 'terr_brown'], 'terr_green', true],
    [['terr_green'], 'terr_green', false], [['terr_grey'], 'terr_green', false],
    [['terr_grey'], 'terr_grey', true], [['terr_grey', 'terr_grey'], 'terr_grey', true],
    [['terr_grey', 'terr_grey', 'terr_grey'], 'terr_grey', false],
    [['terr_brown'], 'terr_red', true], [['terr_grey'], 'terr_red', true], [['terr_red'], 'terr_red', true],
    [['terr_brown', 'terr_brown'], 'terr_red', false], [['terr_red'], 'terr_blue', false],
    [['terr_blue'], 'terr_grey', false], [['terr_yellow'], 'terr_brown', false],
    [['terr_brown'], 'terr_brown', true], [['terr_brown', 'terr_brown'], 'terr_brown', false],
  ];
  it.each(cases)('canStackOn(%j, %s) = %s', (stack, terr, want) => {
    expect(I.canStackOn(stack, terr)).toBe(want);
  });

  it('case 35: brown on brown then green forms a height-3 tree', () => {
    expect(I.canStackOn(['terr_brown', 'terr_brown', 'terr_green'], 'terr_green')).toBe(false);
    expect(I.canStackOn(['terr_brown', 'terr_brown'], 'terr_green')).toBe(true);
    expect(I.isBuildingStack(['terr_brown', 'terr_red'])).toBe(true);
    expect(I.isBuildingStack(['terr_red'])).toBe(false);
  });

  it('case 10: a cell with a cube rejects PLACE_TOKEN', () => {
    let s = apply(mk(), { type: 'TAKE_TOKENS', zone: 'zone_1' });
    s = edit(s, (c) => { c.players[0].board['cell_A1'].cube = true; });
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: s.players[0].pending[0] }, 'CELL_HAS_CUBE');
  });

  it('R7: building patterns require a 2-layer red-top building', () => {
    const p = mk().players[0];
    const card = CARD_BY_ID['card_07'];
    expect(card.habitat[0].terr).toBe('red_top');
    expect(I.matchHabitat(p, card)).toBeNull();
    const single = put(mk(), { cell_C3: ['terr_red'], cell_D3: ['terr_green'] });
    expect(I.matchHabitat(single.players[0], card)).toBeNull();
    const building = put(mk(), { cell_C3: ['terr_brown', 'terr_red'], cell_D3: ['terr_green'] });
    expect(I.matchHabitat(building.players[0], card)).not.toBeNull();
  });
});

describe('cards, cubes and habitat matching (case 11-21, R2/R3/R4/R8)', () => {
  it('case 11/12/13: hand limit 4, one card per turn, cubes added on take', () => {
    let s = takeAndPlace(mk());
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    const first = s.market[0];
    const def = CARD_BY_ID[first];
    s = apply(s, { type: 'TAKE_CARD', cardId: first });
    expect(s.players[0].hand[0]).toEqual({ cardId: first, cubesLeft: def.cubes });
    expect(s.cubePool).toBe(66 - def.cubes);
    illegal(s, { type: 'TAKE_CARD', cardId: s.market[0] }, 'CARD_NOT_AVAILABLE');
    let full = edit(s, (c) => {
      const extra = c.deck.splice(0, 3);
      c.cubePool -= extra.reduce((n, id) => n + CARD_BY_ID[id].cubes, 0);
      c.players[0].hand = [c.players[0].hand[0], ...extra.map((id) => ({ cardId: id, cubesLeft: CARD_BY_ID[id].cubes }))];
      c.players[0].cardTaken = false;
    });
    illegal(full, { type: 'TAKE_CARD', cardId: full.market[0] }, 'CARD_NOT_AVAILABLE');
    expect(I.checkInvariants(apply(full, { type: 'END_TURN' }))).toEqual([]);
  });

  it('case 14/15/36: 6 rotations, exact height and colour required', () => {
    const card = CARD_BY_ID['card_08'];
    expect(card.habitat.length).toBe(2);
    const p = mk().players[0];
    expect(I.matchHabitat(p, card)).toBeNull();
    const off = card.px[1];
    const ax = CELL_COORDS['cell_C3'].x, ay = CELL_COORDS['cell_C3'].y;
    const b = CELL_IDS.find((c) => Math.abs(CELL_COORDS[c].x - (ax + off[0])) < 0.01 && Math.abs(CELL_COORDS[c].y - (ay + off[1])) < 0.01)!;
    let s = put(mk(), { cell_C3: ['terr_grey'], [b]: ['terr_grey'] });
    expect(I.matchHabitat(s.players[0], card)).not.toBeNull();
    s = put(mk(), { cell_C3: ['terr_grey'], [b]: ['terr_grey', 'terr_grey'] });
    expect(I.matchHabitat(s.players[0], card)).toBeNull();
    expect(I.matchHabitat(put(mk(), { cell_C3: ['terr_grey', 'terr_grey', 'terr_grey'], cell_D3: ['terr_grey'] }).players[0], CARD_BY_ID['card_20'])).not.toBeNull();
    expect(I.matchHabitat(put(mk(), { cell_C3: ['terr_brown', 'terr_brown', 'terr_green'], cell_D3: ['terr_blue'] }).players[0], CARD_BY_ID['card_21'])).not.toBeNull();
  });

  it('case 17/18/20: cube placement is final, uses a free home cell, completes card', () => {
    let s = takeAndPlace(mk());
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    s = giveCard(s, 'card_01', 1);
    const stack = put(s, { cell_C3: ['terr_grey', 'terr_grey'], cell_D3: ['terr_grey'] });
    const before = stack.players[0].board['cell_C3'].cube;
    expect(before).toBe(false);
    const out = apply(stack, { type: 'PLACE_CUBE', cardId: 'card_01' });
    expect(out.players[0].completed).toContain('card_01');
    expect(out.players[0].cubesPlaced).toBe(1);
    const cubeCell = CELL_IDS.find((c) => out.players[0].board[c].cube)!;
    expect(CELL_IDS.some((c) => out.players[0].board[c].cube)).toBe(true);
    const covered = edit(out, (c) => { c.players[0].board[cubeCell].stack.push('terr_grey'); });
    expect(covered.players[0].board[cubeCell].cube).toBe(true);
    illegal(covered, { type: 'PLACE_CUBE', cardId: 'card_01' }, 'NO_HABITAT');
  });

  it('R4 / case 19: one terrain tile can serve several habitat patterns', () => {
    let s = takeAndPlace(mk());
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    s = giveCard(s, 'card_01', 1);
    s = giveCard(s, 'card_05', 1);
    s = put(s, { cell_C3: ['terr_grey', 'terr_grey'], cell_D3: ['terr_blue'] });
    expect(I.matchHabitat(s.players[0], CARD_BY_ID['card_05'])).not.toBeNull();
    expect(P.getValidActions(s, PB).some((a) => a.type === 'PLACE_CUBE')).toBe(true);
  });

  it('case 21 / R8: animal card score uses the top uncovered slot', () => {
    const s = giveCard(mk(), 'card_16', 2);
    expect(I.scorePlayer(s.players[0], 'river').animal).toBe(CARD_BY_ID['card_16'].points[2]);
    const done = edit(s, (c) => { c.players[0].hand = []; c.players[0].completed = ['card_16']; });
    expect(I.scorePlayer(done.players[0], 'river').animal).toBe(CARD_BY_ID['card_16'].points[0]);
    const empty = giveCard(mk(), 'card_16', 3);
    expect(I.scorePlayer(empty.players[0], 'river').animal).toBe(0);
  });

  it('R2: card and cube actions coexist with token actions in getValidActions', () => {
    let s = takeAndPlace(mk());
    const types = P.getValidActions(s, PB).map((a) => a.type);
    expect(types).toContain('CONFIRM_PLACEMENT');
    expect(types).toContain('TAKE_CARD');
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    expect(P.getValidActions(s, PB).map((a) => a.type)).toContain('END_TURN');
    expect(P.getTurnInfo(s).activePlayerIds).toEqual([PB]);
  });
});

describe('scoring (case 22-28, R10)', () => {
  function sc(cells: Record<string, string[]>, side: 'river' | 'island' = 'river') {
    return I.scorePlayer(put(mk(), cells).players[0], side);
  }
  it('case 22: tree scores 1/3/7', () => {
    expect(sc({ cell_C3: ['terr_green'] }).tree).toBe(1);
    expect(sc({ cell_C3: ['terr_brown', 'terr_green'] }).tree).toBe(3);
    expect(sc({ cell_C3: ['terr_brown', 'terr_brown', 'terr_green'] }).tree).toBe(7);
  });
  it('case 23: mountain 1/3/7, isolated mountain = 0', () => {
    expect(sc({ cell_C3: ['terr_grey'] }).mountain).toBe(0);
    expect(sc({ cell_C3: ['terr_grey', 'terr_grey'] }).mountain).toBe(0);
    const nb = CELL_NEIGHBORS['cell_C3'][0];
    expect(sc({ cell_C3: ['terr_grey'], [nb]: ['terr_grey'] }).mountain).toBe(2);
  });
  it('R10 / case 24: field connected components >= 2 score 5 each', () => {
    expect(sc({ cell_C3: ['terr_yellow'] }).field).toBe(0);
    const nb = CELL_NEIGHBORS['cell_C3'];
    expect(sc({ cell_C3: ['terr_yellow'], [nb[0]]: ['terr_yellow'] }).field).toBe(5);
    expect(sc({ cell_C3: ['terr_yellow'], [nb[0]]: ['terr_yellow'], [nb[1]]: ['terr_yellow'], [nb[2]]: ['terr_yellow'] }).field).toBe(5);
  });
  it('case 25 / 37: building needs >= 3 top colours including red', () => {
    const nb = CELL_NEIGHBORS['cell_C3'];
    expect(sc({ cell_C3: ['terr_brown', 'terr_red'] }).building).toBe(0);
    expect(sc({ cell_C3: ['terr_brown', 'terr_red'], [nb[0]]: ['terr_blue'], [nb[1]]: ['terr_yellow'] }).building).toBe(5);
    expect(sc({ cell_C3: ['terr_red'], [nb[0]]: ['terr_blue'], [nb[1]]: ['terr_yellow'] }).building).toBe(0);
  });
  it('case 26/27: river length via shortest path (loop does not crash)', () => {
    const nb = CELL_NEIGHBORS['cell_C3'];
    expect(sc({ cell_C3: ['terr_blue'] }).water).toBe(0);
    expect(sc({ cell_C3: ['terr_blue'], [nb[0]]: ['terr_blue'] }).water).toBe(2);
    const loop: Record<string, string[]> = {};
    for (const c of nb) loop[c] = ['terr_blue'];
    loop['cell_C3'] = ['terr_blue'];
    expect(sc(loop).water).toBeGreaterThan(0);
    expect(Number.isFinite(sc(loop).water)).toBe(true);
  });
  it('case 28: island side gives at least one island', () => {
    expect(sc({}, 'island').water).toBe(5);
    expect(sc({ cell_C3: ['terr_blue'] }, 'island').water).toBe(5);
  });
  it('case 34: tie break uses cubesPlaced then seat', () => {
    const s = edit(mk(2), (c) => { c.players[1].cubesPlaced = 3; c.phase = 'GAME_OVER'; });
    expect(P.checkGameEnd(s).rankings![0].playerId).toBe('p2');
  });
});

describe('endgame, views, illegal actions and bot games', () => {
  it('case 3/4/5: refill conservation, pouch-empty and board-full endgame', () => {
    const empty = edit(mk(2), (c) => { c.bag = []; });
    let s = empty;
    let guard = 0;
    while (!P.checkGameEnd(s).ended && guard++ < 60) {
      const a = P.getTurnInfo(s).activePlayerIds[0];
      s = apply(s, P.pickBotAction(s, a), a);
    }
    expect(P.checkGameEnd(s).ended).toBe(true);
    expect(s.endReason).toBe('pouch_empty');
    const real = runBotGame(2, 'endgame-real');
    expect(real.endReason).toBeTruthy();
    expect(I.checkInvariants(real)).toEqual([]);
    const full = edit(mk(2), (c) => {
      for (const cid of CELL_IDS) c.players[0].board[cid].stack = ['terr_blue'];
    });
    expect(I.emptyCells(full.players[0])).toBe(0);
  });

  it('case 29: every illegal action returns no nextState and leaves state untouched', () => {
    const s = mk(3);
    illegal(s, { type: 'NOPE' } as never, 'INVALID_ACTION');
    illegal(s, { type: 'TAKE_TOKENS', zone: 'zone_99' }, 'BAD_ZONE', PB);
    illegal(s, { type: 'CONFIRM_PLACEMENT' }, 'WRONG_PHASE');
    illegal(s, { type: 'END_TURN' }, 'WRONG_PHASE');
    illegal(s, { type: 'TAKE_CARD', cardId: s.market[0] }, 'WRONG_PHASE');
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: 'terr_grey' }, 'WRONG_PHASE');
    illegal(s, { type: 'TAKE_TOKENS', zone: 'zone_1' }, 'NOT_YOUR_TURN', 'p2');
    const staged = takeAndPlace(mk());
    illegal(staged, { type: 'CONFIRM_PLACEMENT' }, undefined, 'p2');
  });

  it('case 32 / R6: player view hides bag contents, staged tokens only for viewer', () => {
    let s = takeAndPlace(mk(3));
    const v = P.getPlayerView(s, 'p2');
    expect(v.bagCount).toBeGreaterThanOrEqual(0);
    expect(Object.keys(v)).not.toContain('bag');
    expect(v.players[0].staged).toEqual([]);
    expect(v.players[0].pending).toEqual([]);
    expect(v.players[0].pendingCount).toBe(3);
    expect(P.getPlayerView(s, PB).players[0].staged.length).toBe(3);
    expect(P.getPlayerView(s, PB).players[0].pending).toEqual([]);
    expect(P.getPlayerView(s, null).you).toBeNull();
    expect(v.yourTurn).toBe(false);
    expect(P.getPlayerView(s, PB).yourTurn).toBe(true);
  });

  it('case 41 / R12: viewer sees own pendingTokens (palette source) and others do not', () => {
    let s = mk(3);
    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    const taken = s.players[0].pending.slice();
    expect(taken.length).toBe(3);
    const mine = P.getPlayerView(s, PB).players[0];
    expect(mine.pending).toEqual(taken);
    expect(mine.pendingCount).toBe(3);
    expect(mine.staged).toEqual([]);
    // 暂放一枚后：pending 减一、staged 加一，二者之和保持 3
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_C3', terr: taken[0] });
    const after = P.getPlayerView(s, PB).players[0];
    expect(after.pending).toEqual(taken.slice(1));
    expect(after.staged).toEqual([{ cell: 'cell_C3', terr: taken[0] }]);
    expect(after.pendingCount).toBe(3);
    // 其他玩家 / 观战者看不到暂存明细
    for (const viewer of ['p2', null]) {
      const other = P.getPlayerView(s, viewer).players[0];
      expect(other.pending).toEqual([]);
      expect(other.staged).toEqual([]);
      expect(other.pendingCount).toBe(3);
    }
  });

  it('R5: endgame finishes the current round before GAME_OVER', () => {
    const s = runBotGame(3, 'r5');
    expect(s.phase).toBe('GAME_OVER');
    expect(P.checkGameEnd(s).rankings!.length).toBe(3);
    expect(P.getTurnInfo(s).activePlayerIds).toEqual([]);
    expect(P.getPlayerView(s, PB).rankings.length).toBe(3);
    expect(P.applyAction(s, PB, { type: 'END_TURN' }).errorCode).toBe('GAME_ALREADY_ENDED');
  });

  it('R6/hints: hints expose placeable, staged, canConfirm, cubeTargets, emptyCells', () => {
    let s = takeAndPlace(mk());
    const h = I.getHints(s, PB);
    expect(h.canConfirm).toBe(true);
    expect(h.staged.length).toBe(3);
    expect(h.emptyCells).toBeGreaterThan(0);
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    expect(I.getHints(s, PB).placeable).toEqual({});
  });

  it('case 31: 2/3/4 player bot games, 25 seeds each, all terminate legally', () => {
    for (const n of [2, 3, 4]) {
      for (let i = 0; i < 25; i++) {
        const s = runBotGame(n, `bot-${n}-${i}`);
        expect(s.phase).toBe('GAME_OVER');
        expect(P.checkGameEnd(s).rankings!.length).toBe(n);
      }
    }
  }, 180000);
});
