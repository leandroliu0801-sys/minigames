import { createRng, type ApplyActionResult, type GameEndResult, type GamePlugin, type SetupContext, type TurnInfo, type ValidActionDescriptor } from '@boardgame/engine-core';
import {
  ANIMAL_CARDS, BUILDING_SCORE, CARD_BY_ID, CELL_COORDS, CELL_IDS, CELL_NEIGHBORS,
  CELL_SIZE, DEFAULT_CONFIG, DEFAULT_SKIN_ID, ENDGAME_EMPTY_CELLS, FIELD_SCORE,
  GAME_ID, HAND_LIMIT, ISLAND_SCORE, MAX_PLAYERS, MAX_STACK, MIN_PLAYERS,
  MOUNTAIN_SCORES, PLAYER_COUNT_RULES, RIVER_SCORES, TERR_COUNTS, TERR_IDS,
  TOKENS_PER_TURN, TOTAL_CUBES, TOTAL_CARDS, TREE_SCORES, ZONE_IDS,
  type AnimalCardDef,
} from './data';
import type {
  CellSummary, HabitatAction, HabitatConfig, HabitatEvent, HabitatHints,
  HabitatPlayerState, HabitatPlayerView, HabitatPlayerViewData, HabitatState,
} from './types';

const VALID_TIMEOUTS = [60, 120, 180, 300];
const NEAREST_EPS = CELL_SIZE * 0.1;

export function normalizeConfig(raw: unknown): HabitatConfig {
  const src = (raw ?? {}) as Partial<HabitatConfig>;
  const side = src.boardSide === 'island' ? 'island' : 'river';
  const t = Number(src.turnTimeoutSeconds);
  return { boardSide: side, turnTimeoutSeconds: VALID_TIMEOUTS.includes(t) ? t : DEFAULT_CONFIG.turnTimeoutSeconds };
}

/* ------------------------------------------------------------ pure helpers */

export function canStackOn(stack: readonly string[], terr: string): boolean {
  const n = stack.length;
  if (n === 0) return true;
  if (n >= MAX_STACK) return false;
  const top = stack[n - 1];
  if (terr === 'terr_red') return n === 1 && (top === 'terr_red' || top === 'terr_brown' || top === 'terr_grey');
  if (terr === 'terr_green') return top === 'terr_brown' && n <= 2;
  if (terr === 'terr_grey') return top === 'terr_grey';
  if (terr === 'terr_brown') return top === 'terr_brown' && n === 1;
  return false;
}

export function isBuildingStack(stack: readonly string[]): boolean {
  return stack.length === 2 && stack[1] === 'terr_red' && (stack[0] === 'terr_red' || stack[0] === 'terr_brown' || stack[0] === 'terr_grey');
}

export function stagedTerrs(p: HabitatPlayerState, cell: string): string[] {
  return p.staged.filter((s) => s.cell === cell).map((s) => s.terr);
}

export function effStack(p: HabitatPlayerState, cell: string): string[] {
  return p.board[cell].stack.concat(stagedTerrs(p, cell));
}

export function getPlayer(state: HabitatState, id: string): HabitatPlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

export function emptyCells(p: HabitatPlayerState): number {
  return CELL_IDS.filter((c) => !p.board[c].stack.length && !p.board[c].cube).length;
}

function topAt(p: HabitatPlayerState, cell: string): string | null {
  const s = p.board[cell].stack;
  return s.length ? s[s.length - 1] : null;
}

const COORD_INDEX = new Map<string, string>();
for (const cid of CELL_IDS) COORD_INDEX.set(`${CELL_COORDS[cid].x.toFixed(4)},${CELL_COORDS[cid].y.toFixed(4)}`, cid);

function nearestCell(x: number, y: number): string | null {
  const hit = COORD_INDEX.get(`${x.toFixed(4)},${y.toFixed(4)}`);
  if (hit) return hit;
  let best: string | null = null, bd = Infinity;
  for (const cid of CELL_IDS) {
    const c = CELL_COORDS[cid];
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bd) { bd = d; best = cid; }
  }
  return bd < NEAREST_EPS ? best : null;
}

/** Match a card pattern on the board with 6 rotations; return the animal home cell. */
export function matchHabitat(p: HabitatPlayerState, card: AnimalCardDef): string | null {
  const hi = card.anchor;
  for (const anchorId of CELL_IDS) {
    const A = CELL_COORDS[anchorId];
    for (let k = 0; k < 6; k++) {
      const ang = Math.PI / 3 * k, cos = Math.cos(ang), sin = Math.sin(ang);
      const [hx, hy] = card.px[hi];
      const home = nearestCell(A.x + hx * cos - hy * sin, A.y + hx * sin + hy * cos);
      if (!home || p.board[home].cube) continue;
      let ok = true;
      for (let i = 0; i < card.habitat.length; i++) {
        const [dx, dy] = card.px[i];
        const cell = nearestCell(A.x + dx * cos - dy * sin, A.y + dx * sin + dy * cos);
        if (!cell) { ok = false; break; }
        const stack = effStack(p, cell);
        if (!stack.length) { ok = false; break; }
        const h = card.habitat[i];
        if (h.terr === 'red_top') {
          if (!isBuildingStack(stack)) { ok = false; break; }
        } else if (stack[stack.length - 1] !== h.terr || stack.length !== h.h) { ok = false; break; }
      }
      if (ok) return home;
    }
  }
  return null;
}

/* ----------------------------------------------------------------- scoring */

export interface ScoreDetail {
  tree: number; mountain: number; field: number; building: number; water: number; animal: number; total: number;
}

export function scorePlayer(p: HabitatPlayerState, boardSide: 'river' | 'island'): ScoreDetail {
  const detail = { tree: 0, mountain: 0, field: 0, building: 0, water: 0, animal: 0 };
  const mountainCells: string[] = [];
  for (const cid of CELL_IDS) {
    const st = p.board[cid].stack;
    if (!st.length) continue;
    const top = st[st.length - 1], h = st.length;
    if (top === 'terr_green') detail.tree += TREE_SCORES[Math.min(h, 3)] || 0;
    if (top === 'terr_grey') { detail.mountain += MOUNTAIN_SCORES[h] || 0; mountainCells.push(cid); }
    if (top === 'terr_red' && isBuildingStack(st)) {
      const colors = new Set<string>(['terr_red']);
      for (const nid of CELL_NEIGHBORS[cid] || []) if (p.board[nid].stack.length) colors.add(topAt(p, nid) as string);
      if (colors.size >= 3) detail.building += BUILDING_SCORE;
    }
  }
  for (const cid of mountainCells) {
    let adj = false;
    for (const nid of CELL_NEIGHBORS[cid] || []) if (topAt(p, nid) === 'terr_grey') { adj = true; break; }
    if (!adj) detail.mountain -= MOUNTAIN_SCORES[p.board[cid].stack.length] || 0;
  }
  const seen = new Set<string>();
  for (const cid of CELL_IDS) {
    if (seen.has(cid) || topAt(p, cid) !== 'terr_yellow') continue;
    const stack = [cid]; seen.add(cid); let size = 0;
    while (stack.length) {
      const c = stack.pop() as string; size += 1;
      for (const nid of CELL_NEIGHBORS[c] || []) if (!seen.has(nid) && topAt(p, nid) === 'terr_yellow') { seen.add(nid); stack.push(nid); }
    }
    if (size >= 2) detail.field += FIELD_SCORE;
  }
  const blue = CELL_IDS.filter((c) => topAt(p, c) === 'terr_blue');
  if (boardSide === 'river' && blue.length >= 2) {
    let best = 0;
    for (const a of blue) {
      const dist: Record<string, number> = { [a]: 1 };
      const queue = [a];
      while (queue.length) {
        const c = queue.shift() as string;
        for (const nid of CELL_NEIGHBORS[c] || []) if (topAt(p, nid) === 'terr_blue' && dist[nid] === undefined) { dist[nid] = dist[c] + 1; queue.push(nid); }
      }
      for (const k of Object.keys(dist)) best = Math.max(best, dist[k]);
    }
    if (best >= 2) detail.water += best <= 6 ? RIVER_SCORES[best] || 0 : 15 + (best - 6) * 4;
  } else if (boardSide === 'island') {
    let islands = 0;
    const seenIsland = new Set<string>();
    for (const c of CELL_IDS) {
      if (topAt(p, c) === 'terr_blue' || seenIsland.has(c)) continue;
      islands += 1;
      const queue = [c]; seenIsland.add(c);
      while (queue.length) {
        const x = queue.pop() as string;
        for (const nid of CELL_NEIGHBORS[x] || []) if (!seenIsland.has(nid) && topAt(p, nid) !== 'terr_blue') { seenIsland.add(nid); queue.push(nid); }
      }
    }
    detail.water += Math.max(1, islands) * ISLAND_SCORE;
  }
  for (const hc of p.hand) { const def = CARD_BY_ID[hc.cardId]; if (def) detail.animal += def.points[hc.cubesLeft] ?? 0; }
  for (const cid of p.completed) { const def = CARD_BY_ID[cid]; if (def) detail.animal += def.points[0] ?? 0; }
  return { ...detail, total: detail.tree + detail.mountain + detail.field + detail.building + detail.water + detail.animal };
}

export function computeRankings(state: HabitatState) {
  const ranked = state.players.map((p) => ({ p, s: scorePlayer(p, state.boardSide) }));
  ranked.sort((a, b) => b.s.total - a.s.total || b.p.cubesPlaced - a.p.cubesPlaced || a.p.seat - b.p.seat);
  return ranked.map((r, i) => ({
    playerId: r.p.id, rank: i + 1, score: r.s.total,
    details: { tree: r.s.tree, mountain: r.s.mountain, field: r.s.field, building: r.s.building, water: r.s.water, animal: r.s.animal, cubes: r.p.cubesPlaced },
  }));
}

/* ------------------------------------------------------------- invariants */

export function checkInvariants(state: HabitatState): string[] {
  const errs: string[] = [];
  const count: Record<string, number> = {};
  for (const t of TERR_IDS) count[t] = 0;
  for (const t of state.bag) count[t] = (count[t] || 0) + 1;
  for (const z of ZONE_IDS) for (const t of state.zones[z] || []) count[t] = (count[t] || 0) + 1;
  for (const p of state.players) {
    for (const t of p.pending) count[t] = (count[t] || 0) + 1;
    for (const st of p.staged) count[st.terr] = (count[st.terr] || 0) + 1;
    for (const cid of CELL_IDS) for (const t of p.board[cid].stack) count[t] = (count[t] || 0) + 1;
  }
  for (const t of TERR_IDS) if (count[t] !== TERR_COUNTS[t]) errs.push(`token conservation ${t}: ${count[t]} != ${TERR_COUNTS[t]}`);
  const cards = state.market.length + state.deck.length + state.players.reduce((s, p) => s + p.hand.length + p.completed.length, 0);
  if (cards !== TOTAL_CARDS) errs.push(`card conservation: ${cards} != ${TOTAL_CARDS}`);
  const cubes = state.cubePool + state.players.reduce((s, p) => s + p.hand.reduce((a, h) => a + h.cubesLeft, 0) + p.cubesPlaced, 0);
  if (cubes !== TOTAL_CUBES) errs.push(`cube conservation: ${cubes} != ${TOTAL_CUBES}`);
  if (state.cubePool < 0) errs.push('cube pool negative');
  for (const p of state.players) {
    if (p.pending.length + p.staged.length > TOKENS_PER_TURN) errs.push('pending overflow');
    if (p.hand.length > HAND_LIMIT) errs.push('hand overflow');
    const sim: Record<string, string[]> = {};
    for (const st of p.staged) {
      const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
      if (p.board[st.cell].cube) errs.push(`staged on cube cell ${st.cell}`);
      if (!canStackOn(base, st.terr)) errs.push(`illegal staged stack ${st.cell}`);
      base.push(st.terr);
    }
    for (const cid of CELL_IDS) {
      const st = p.board[cid].stack;
      if (st.length > MAX_STACK) errs.push(`stack overflow ${cid}`);
      for (let i = 1; i < st.length; i++) if (!canStackOn(st.slice(0, i), st[i])) errs.push(`illegal stack ${cid}[${i}]`);
    }
  }
  if (state.phase !== 'GAME_OVER') {
    const cp = state.players.find((p) => p.id === state.activePlayerId);
    if (cp) {
      const left = cp.pending.length + cp.staged.length;
      if (state.phase === 'TOKEN_PLACE' && left !== TOKENS_PER_TURN) errs.push('TOKEN_PLACE token count');
      if (state.phase === 'TURN_END' && left !== 0) errs.push('TURN_END leftover tokens');
      if (state.phase === 'TOKEN_TAKE' && left !== 0) errs.push('TOKEN_TAKE leftover tokens');
    }
  }
  return errs;
}

/* ------------------------------------------------------------------- setup */

function setup(ctx: SetupContext<HabitatConfig>): HabitatState {
  const config = normalizeConfig(ctx.config);
  const rng = createRng(ctx.rngSeed);
  const players = [...ctx.players].sort((a, b) => a.seat - b.seat).map((p) => ({
    id: p.id, nickname: p.nickname, seat: p.seat,
    board: Object.fromEntries(CELL_IDS.map((c) => [c, { stack: [], cube: false }])),
    pending: [], staged: [], hand: [], completed: [], cardTaken: false, cubesPlaced: 0,
  }));
  const bag: string[] = [];
  for (const t of TERR_IDS) for (let i = 0; i < TERR_COUNTS[t]; i++) bag.push(t);
  const shuffled = rng.shuffle(bag);
  const rule = PLAYER_COUNT_RULES[Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, players.length))];
  const zones: Record<string, string[]> = {};
  for (const z of ZONE_IDS.slice(0, rule.zones)) zones[z] = [];
  for (const z of Object.keys(zones)) for (let i = 0; i < rule.perZone; i++) zones[z].push(shuffled.pop() as string);
  const deck = rng.shuffle(ANIMAL_CARDS.map((c) => c.id));
  const market = deck.splice(0, rule.market);
  return {
    round: 1, phase: 'TOKEN_TAKE', activePlayerId: players[0]?.id ?? null, startingSeat: 0,
    seed: ctx.rngSeed, boardSide: config.boardSide, turnTimeoutSeconds: config.turnTimeoutSeconds,
    players, bag: shuffled, zones, market, deck, cubePool: TOTAL_CUBES,
    pendingEndGame: false, endReason: null,
  };
}

/* ------------------------------------------------------- action validation */

function invalid(errorCode: string): ApplyActionResult<HabitatState, HabitatAction> {
  return { valid: false, error: errorCode, errorCode };
}

function canTakeCard(s: HabitatState, p: HabitatPlayerState, cardId: string): boolean {
  if (s.phase !== 'TOKEN_PLACE' && s.phase !== 'TURN_END') return false;
  if (p.cardTaken || p.hand.length >= HAND_LIMIT) return false;
  if (!s.market.includes(cardId)) return false;
  const def = CARD_BY_ID[cardId];
  return !!def && s.cubePool >= def.cubes;
}

function canPlaceCube(s: HabitatState, p: HabitatPlayerState, cardId: string): string | null {
  if (s.phase !== 'TOKEN_PLACE' && s.phase !== 'TURN_END') return null;
  if (p.staged.length) return null;
  const hc = p.hand.find((h) => h.cardId === cardId);
  const def = CARD_BY_ID[cardId];
  if (!hc || hc.cubesLeft <= 0 || !def) return null;
  return matchHabitat(p, def);
}

function validActions(s: HabitatState, playerId: string): ValidActionDescriptor<HabitatAction>[] {
  if (s.phase === 'GAME_OVER' || s.activePlayerId !== playerId) return [];
  const p = getPlayer(s, playerId);
  if (!p) return [];
  const out: ValidActionDescriptor<HabitatAction>[] = [];
  const add = (a: HabitatAction) => out.push({ type: a.type, label: a.type, action: a });
  if (s.phase === 'TOKEN_TAKE') {
    for (const z of Object.keys(s.zones)) if (s.zones[z].length === TOKENS_PER_TURN) add({ type: 'TAKE_TOKENS', zone: z });
  }
  if (s.phase === 'TOKEN_PLACE') {
    for (const terr of p.pending) {
      for (const cid of CELL_IDS) {
        if (p.board[cid].cube) continue;
        if (canStackOn(effStack(p, cid), terr)) add({ type: 'PLACE_TOKEN', cell: cid, terr });
      }
    }
    if (p.staged.length) {
      add({ type: 'UNDO_TOKEN' });
      for (const cid of new Set(p.staged.map((x) => x.cell))) add({ type: 'UNDO_TOKEN', cell: cid });
    }
    if (p.pending.length === 0 && p.staged.length === TOKENS_PER_TURN) add({ type: 'CONFIRM_PLACEMENT' });
  }
  if (s.phase === 'TOKEN_PLACE' || s.phase === 'TURN_END') {
    for (const cardId of s.market) if (canTakeCard(s, p, cardId)) add({ type: 'TAKE_CARD', cardId });
    for (const hc of p.hand) if (canPlaceCube(s, p, hc.cardId)) add({ type: 'PLACE_CUBE', cardId: hc.cardId });
  }
  if (s.phase === 'TURN_END') add({ type: 'END_TURN' });
  return out;
}

/* ----------------------------------------------------------- action effects */

function doTakeTokens(s: HabitatState, p: HabitatPlayerState, zone: string, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TOKEN_TAKE') return 'WRONG_PHASE';
  const toks = s.zones[zone];
  if (!toks || toks.length !== TOKENS_PER_TURN) return 'BAD_ZONE';
  p.pending = toks.slice();
  s.zones[zone] = [];
  s.phase = 'TOKEN_PLACE';
  events.push({ type: 'TOKENS_TAKEN', actorId: p.id, zone, tokens: p.pending.slice() });
  return null;
}

function doPlaceToken(s: HabitatState, p: HabitatPlayerState, cell: string, terr: string): string | null {
  if (s.phase !== 'TOKEN_PLACE') return 'WRONG_PHASE';
  const idx = p.pending.indexOf(terr);
  if (idx < 0) return 'NO_TOKEN';
  const cs = p.board[cell];
  if (!cs) return 'BAD_CELL';
  if (cs.cube) return 'CELL_HAS_CUBE';
  if (!canStackOn(effStack(p, cell), terr)) return 'BAD_STACK';
  p.staged.push({ cell, terr });
  p.pending.splice(idx, 1);
  return null;
}

function doUndoToken(s: HabitatState, p: HabitatPlayerState, cell: string | undefined): string | null {
  if (s.phase !== 'TOKEN_PLACE' || !p.staged.length) return 'NO_STAGED';
  let idx = p.staged.length - 1;
  if (cell !== undefined) {
    idx = -1;
    for (let i = p.staged.length - 1; i >= 0; i--) if (p.staged[i].cell === cell) { idx = i; break; }
    if (idx < 0) return 'NO_STAGED';
  }
  const st = p.staged.splice(idx, 1)[0];
  p.pending.push(st.terr);
  return null;
}

function doConfirm(s: HabitatState, p: HabitatPlayerState, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TOKEN_PLACE') return 'WRONG_PHASE';
  if (p.pending.length !== 0 || p.staged.length !== TOKENS_PER_TURN) return 'NOT_ALL_STAGED';
  const sim: Record<string, string[]> = {};
  for (const st of p.staged) {
    if (p.board[st.cell].cube) return 'CELL_HAS_CUBE';
    const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
    if (!canStackOn(base, st.terr)) return 'BAD_STACK';
    base.push(st.terr);
  }
  for (const st of p.staged) {
    const cs = p.board[st.cell];
    cs.stack.push(st.terr);
    events.push({ type: 'TOKEN_PLACED', actorId: p.id, cell: st.cell, terr: st.terr, height: cs.stack.length });
  }
  events.push({ type: 'PLACEMENT_CONFIRMED', actorId: p.id, count: p.staged.length });
  p.staged = [];
  s.phase = 'TURN_END';
  return null;
}

function doTakeCard(s: HabitatState, p: HabitatPlayerState, cardId: string, events: HabitatEvent[]): string | null {
  if (!canTakeCard(s, p, cardId)) return 'CARD_NOT_AVAILABLE';
  const def = CARD_BY_ID[cardId];
  s.market.splice(s.market.indexOf(cardId), 1);
  s.cubePool -= def.cubes;
  p.hand.push({ cardId, cubesLeft: def.cubes });
  p.cardTaken = true;
  events.push({ type: 'CARD_TAKEN', actorId: p.id, cardId });
  return null;
}

function doPlaceCube(s: HabitatState, p: HabitatPlayerState, cardId: string, events: HabitatEvent[]): string | null {
  if (p.staged.length) return 'STAGED_PENDING';
  const cell = canPlaceCube(s, p, cardId);
  if (!cell) return 'NO_HABITAT';
  const hc = p.hand.find((h) => h.cardId === cardId) as { cardId: string; cubesLeft: number };
  p.board[cell].cube = true;
  hc.cubesLeft -= 1;
  p.cubesPlaced += 1;
  events.push({ type: 'CUBE_PLACED', actorId: p.id, cardId, cell });
  if (hc.cubesLeft === 0) {
    p.hand = p.hand.filter((h) => h.cardId !== cardId);
    p.completed.push(cardId);
    events.push({ type: 'CARD_COMPLETED', actorId: p.id, cardId });
  }
  return null;
}

function doEndTurn(s: HabitatState, p: HabitatPlayerState, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TURN_END') return 'WRONG_PHASE';
  if (p.pending.length || p.staged.length) return 'PENDING_LEFT';
  events.push({ type: 'TURN_ENDED', actorId: p.id, round: s.round });
  for (const z of Object.keys(s.zones)) {
    while (s.zones[z].length < TOKENS_PER_TURN) {
      if (!s.bag.length) { s.pendingEndGame = true; s.endReason = s.endReason || 'pouch_empty'; break; }
      s.zones[z].push(s.bag.pop() as string);
    }
    if (s.pendingEndGame) break;
  }
  while (s.market.length < PLAYER_COUNT_RULES[s.players.length].market && s.deck.length) s.market.push(s.deck.shift() as string);
  if (emptyCells(p) <= ENDGAME_EMPTY_CELLS) { s.pendingEndGame = true; s.endReason = s.endReason || 'board_full'; }
  if (s.pendingEndGame) events.push({ type: 'ENDGAME_TRIGGERED', reason: s.endReason as string });
  const idx = s.players.findIndex((x) => x.id === p.id);
  const next = (idx + 1) % s.players.length;
  if (s.pendingEndGame && next === s.startingSeat) {
    s.phase = 'GAME_OVER';
    s.activePlayerId = null;
    events.push({ type: 'GAME_OVER', rankings: computeRankings(s) });
    return null;
  }
  s.activePlayerId = s.players[next].id;
  if (next === s.startingSeat) { s.round += 1; events.push({ type: 'ROUND_START', round: s.round }); }
  s.players[next].cardTaken = false;
  s.players[next].pending = [];
  s.players[next].staged = [];
  s.phase = 'TOKEN_TAKE';
  return null;
}

/* -------------------------------------------------------------- applyAction */

function applyAction(state: HabitatState, playerId: string, action: HabitatAction): ApplyActionResult<HabitatState, HabitatAction> {
  if (state.phase === 'GAME_OVER') return invalid('GAME_ALREADY_ENDED');
  const a = action as HabitatAction | null;
  if (!a || typeof a !== 'object' || typeof a.type !== 'string') return invalid('INVALID_ACTION');
  if (state.activePlayerId !== playerId) return invalid('NOT_YOUR_TURN');
  if (!getPlayer(state, playerId)) return invalid('NOT_YOUR_TURN');
  const s = structuredClone(state);
  const sp = getPlayer(s, playerId) as HabitatPlayerState;
  const events: HabitatEvent[] = [];
  let err: string | null = null;
  if ((a.type === 'TAKE_CARD' || a.type === 'PLACE_CUBE') && s.phase !== 'TOKEN_PLACE' && s.phase !== 'TURN_END') return invalid('WRONG_PHASE');
  switch (a.type) {
    case 'TAKE_TOKENS': err = doTakeTokens(s, sp, a.zone, events); break;
    case 'PLACE_TOKEN': err = doPlaceToken(s, sp, a.cell, a.terr); break;
    case 'UNDO_TOKEN': err = doUndoToken(s, sp, a.cell); break;
    case 'CONFIRM_PLACEMENT': err = doConfirm(s, sp, events); break;
    case 'TAKE_CARD': err = doTakeCard(s, sp, a.cardId, events); break;
    case 'PLACE_CUBE': err = doPlaceCube(s, sp, a.cardId, events); break;
    case 'END_TURN': err = doEndTurn(s, sp, events); break;
    default: err = 'INVALID_ACTION';
  }
  if (err) return { valid: false, error: err, errorCode: err };
  return { valid: true, nextState: s, events };
}

/* ------------------------------------------------------------- player view */

function summarize(p: HabitatPlayerState): Record<string, CellSummary> {
  return Object.fromEntries(CELL_IDS.map((c) => [c, {
    top: p.board[c].stack.length ? p.board[c].stack[p.board[c].stack.length - 1] : null,
    height: p.board[c].stack.length, cube: p.board[c].cube,
  }]));
}

function getPlayerView(state: HabitatState, viewerId: string | null): HabitatPlayerViewData {
  const players: HabitatPlayerView[] = state.players.map((p) => ({
    id: p.id, nickname: p.nickname, seat: p.seat,
    board: summarize(p),
    hand: p.hand.map((h) => ({ ...h })),
    completed: p.completed.slice(),
    cubesPlaced: p.cubesPlaced,
    pending: p.id === viewerId ? p.pending.slice() : [],
    pendingCount: p.pending.length + p.staged.length,
    staged: p.id === viewerId ? p.staged.map((x) => ({ ...x })) : [],
  }));
  return {
    round: state.round, phase: state.phase, activePlayerId: state.activePlayerId,
    boardSide: state.boardSide, you: viewerId, yourTurn: viewerId !== null && state.activePlayerId === viewerId,
    players, bagCount: state.bag.length,
    zones: Object.fromEntries(Object.entries(state.zones).map(([k, v]) => [k, v.slice()])),
    market: state.market.slice(), deckCount: state.deck.length, cubePool: state.cubePool,
    endReason: state.endReason,
    rankings: state.phase === 'GAME_OVER' ? computeRankings(state) : [],
  };
}

/* ---------------------------------------------------------------- bot logic */

function botScore(state: HabitatState, p: HabitatPlayerState, a: HabitatAction): number {
  if (a.type === 'CONFIRM_PLACEMENT') return 1000;
  if (a.type === 'END_TURN') return 1;
  if (a.type === 'TAKE_TOKENS') {
    const toks = state.zones[a.zone] || [];
    return 100 + toks.reduce((s, t) => s + (t === 'terr_green' || t === 'terr_grey' ? 3 : t === 'terr_brown' || t === 'terr_red' ? 2 : 1), 0);
  }
  if (a.type === 'PLACE_TOKEN') {
    let sc = 10 + effStack(p, a.cell).length * 2;
    if (p.hand.length) {
      const trial = { ...p, staged: [...p.staged, { cell: a.cell, terr: a.terr }] };
      for (const hc of trial.hand) {
        const def = CARD_BY_ID[hc.cardId];
        if (def && matchHabitat(trial, def)) { sc += 40; break; }
      }
    }
    return sc;
  }
  if (a.type === 'TAKE_CARD') {
    const def = CARD_BY_ID[a.cardId];
    if (!def) return 0;
    let sc = 20 + def.cubes * 0.5;
    for (const h of def.habitat) for (const cid of CELL_IDS) {
      const st = p.board[cid].stack;
      if (st.length && st[st.length - 1] === (h.terr === 'red_top' ? 'terr_red' : h.terr)) sc += 1;
    }
    return sc;
  }
  if (a.type === 'PLACE_CUBE') return 60;
  if (a.type === 'UNDO_TOKEN') return 0;
  return 0;
}

function pickBotAction(state: HabitatState, playerId: string): HabitatAction {
  const valid = validActions(state, playerId);
  if (!valid.length) return { type: 'END_TURN' };
  const p = getPlayer(state, playerId) as HabitatPlayerState;
  let best = valid[0].action, bestScore = -Infinity;
  for (const v of valid) {
    const sc = botScore(state, p, v.action);
    if (sc > bestScore) { bestScore = sc; best = v.action; }
  }
  return best;
}

/* ------------------------------------------------------------------ hints */

export function getHints(state: HabitatState, playerId: string): HabitatHints {
  const p = getPlayer(state, playerId);
  const placeable: Record<string, string[]> = {};
  const cubeTargets: Array<{ cardId: string; cell: string }> = [];
  if (p) {
    if (state.phase === 'TOKEN_PLACE') {
      for (const cid of CELL_IDS) {
        if (p.board[cid].cube) continue;
        placeable[cid] = p.pending.filter((t) => canStackOn(effStack(p, cid), t));
      }
    }
    if (!p.staged.length) for (const hc of p.hand) {
      const cell = canPlaceCube(state, p, hc.cardId);
      if (cell) cubeTargets.push({ cardId: hc.cardId, cell });
    }
  }
  return {
    placeable, staged: p ? p.staged.map((x) => ({ ...x })) : [],
    canConfirm: !!p && state.phase === 'TOKEN_PLACE' && p.pending.length === 0 && p.staged.length === TOKENS_PER_TURN,
    cubeTargets, emptyCells: p ? emptyCells(p) : 0,
  };
}

/* ------------------------------------------------------------------ plugin */

const plugin: GamePlugin<HabitatState, HabitatAction, HabitatConfig, HabitatPlayerViewData> = {
  meta: {
    id: GAME_ID, minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS,
    defaultSkinId: DEFAULT_SKIN_ID, defaultConfig: { ...DEFAULT_CONFIG },
    configOptions: { turnTimeoutSeconds: VALID_TIMEOUTS, boardSide: ['river', 'island'] },
  },
  normalizeConfig,
  setup,
  getTurnInfo(state: HabitatState): TurnInfo {
    return { round: state.round, phase: state.phase, activePlayerIds: state.activePlayerId ? [state.activePlayerId] : [] };
  },
  getValidActions: validActions,
  applyAction,
  getPlayerView,
  checkGameEnd(state: HabitatState): GameEndResult {
    if (state.phase !== 'GAME_OVER') return { ended: false };
    return { ended: true, rankings: computeRankings(state) };
  },
  pickBotAction,
};

export { plugin as habitatCorePlugin };
export const habitatCoreInternals = {
  canStackOn, isBuildingStack, effStack, matchHabitat, scorePlayer, computeRankings,
  checkInvariants, getHints, normalizeConfig, emptyCells, getPlayer,
};
