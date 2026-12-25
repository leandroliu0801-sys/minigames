import type { GameMeta, BonusResourceId, ResourceId, TierId } from '@boardgame/shared';
import { BONUS_RESOURCE_IDS, RESOURCE_IDS, TIER_IDS } from '@boardgame/shared';
import { createRng, type GamePlugin, type SetupContext, type ValidActionDescriptor } from '@boardgame/engine-core';
import { ALL_CARDS, ALL_PATRONS } from './data';
import type {
  Difficulty,
  GemsAction,
  GemsCardAfford,
  GemsCardDef,
  GemsConfig,
  GemsEvent,
  GemsHints,
  GemsPatronDef,
  GemsPhase,
  GemsPlayerState,
  GemsPlayerView,
  GemsRanking,
  GemsReservedCard,
  GemsState,
} from './types';

export const GAME_ID = 'gems_core';
export const DEFAULT_SKIN_ID = 'gems_core.cat_patisserie';
export const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';
export const DEFAULT_CONFIG: GemsConfig = { targetPoints: 15, turnTimeoutSeconds: 120, difficulty: DEFAULT_DIFFICULTY };
const VALID_TARGET_POINTS = [12, 15, 18];
const VALID_TIMEOUTS = [60, 120, 180, 300];
export const HAND_LIMIT = 10;
export const MAX_RESERVED = 3;
export const BOARD_SIZE = 4;

const CARD_BY_ID: Record<string, GemsCardDef> = {};
for (const c of ALL_CARDS) CARD_BY_ID[c.id] = c;

// ---------------------------------------------------------------------------
// 纯工具函数
// ---------------------------------------------------------------------------
export function normalizeConfig(raw: unknown): GemsConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tp = Number(r.targetPoints);
  const tt = Number(r.turnTimeoutSeconds);
  const df = String(r.difficulty ?? '');
  return {
    targetPoints: VALID_TARGET_POINTS.includes(tp) ? tp : DEFAULT_CONFIG.targetPoints,
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? tt : DEFAULT_CONFIG.turnTimeoutSeconds,
    difficulty: (VALID_DIFFICULTIES as string[]).includes(df) ? (df as Difficulty) : DEFAULT_CONFIG.difficulty,
  };
}

export function emptyResources(): Record<ResourceId, number> {
  return { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0, wild: 0 };
}

export function totalResources(p: GemsPlayerState): number {
  return RESOURCE_IDS.reduce((s, id) => s + (p.resources[id] ?? 0), 0);
}

export function computeBonuses(p: GemsPlayerState): Record<BonusResourceId, number> {
  const b: Record<BonusResourceId, number> = { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0 };
  for (const c of p.purchasedCards) b[c.bonus] += 1;
  return b;
}

export function currentPlayer(state: GemsState): GemsPlayerState {
  const p = state.players.find((x) => x.seat === state.currentSeat);
  if (!p) throw new Error('current player missing');
  return p;
}

export function paymentFor(card: GemsCardDef, p: GemsPlayerState): GemsCardAfford {
  const b = computeBonuses(p);
  const pay: Partial<Record<BonusResourceId, number>> = {};
  let shortage = 0;
  let total = 0;
  for (const c of BONUS_RESOURCE_IDS) {
    const cost = card.cost[c] ?? 0;
    const need = Math.max(0, cost - b[c]);
    const paid = Math.min(p.resources[c] ?? 0, need);
    if (paid > 0) pay[c] = paid;
    shortage += need - paid;
    total += paid;
  }
  const goldNeeded = shortage;
  total += shortage;
  const status = shortage === 0 ? 'free' : shortage <= (p.resources.wild ?? 0) ? 'withGold' : 'no';
  return { status, goldNeeded, shortage, total, pay };
}

function cloneState<T>(x: T): T {
  return structuredClone(x);
}

// ---------------------------------------------------------------------------
// 开局
// ---------------------------------------------------------------------------
function setup(ctx: SetupContext<GemsConfig>): GemsState {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < 2 || n > 4) throw new Error('player count must be 2..4');
  const rng = createRng(ctx.rngSeed);
  const base = n === 2 ? 4 : n === 3 ? 5 : 7;
  const bank = emptyResources();
  for (const id of BONUS_RESOURCE_IDS) bank[id] = base;
  bank.wild = 5;

  const decks: Record<TierId, GemsCardDef[]> = { tier_1: [], tier_2: [], tier_3: [] };
  for (const tier of TIER_IDS) {
    decks[tier] = rng.shuffle(ALL_CARDS.filter((c) => c.tier === tier));
  }
  const boardCards: Record<TierId, Array<GemsCardDef | null>> = { tier_1: [], tier_2: [], tier_3: [] };
  for (const tier of TIER_IDS) {
    for (let i = 0; i < BOARD_SIZE; i++) boardCards[tier].push(decks[tier].pop() ?? null);
  }
  const patrons: GemsPatronDef[] = rng
    .sample(ALL_PATRONS, n + 1)
    .map((p) => structuredClone(p));
  const startingSeat = rng.int(n);

  return {
    config: normalizeConfig(ctx.config),
    phase: 'MAIN_ACTION',
    round: 1,
    startingSeat,
    currentSeat: startingSeat,
    finalRoundTriggered: false,
    bank,
    decks,
    boardCards,
    patrons,
    players: players.map((m, i) => ({
      id: m.id,
      nickname: m.nickname,
      seat: i,
      resources: emptyResources(),
      purchasedCards: [],
      reservedCards: [],
      patrons: [],
      points: 0,
    })),
    eligiblePatronIds: null,
  };
}

// ---------------------------------------------------------------------------
// 回合信息与合法操作
// ---------------------------------------------------------------------------
function getTurnInfo(state: GemsState) {
  return {
    round: state.round,
    phase: state.phase,
    activePlayerIds: state.phase === 'GAME_OVER' ? [] : [currentPlayer(state).id],
  };
}

function getValidActions(state: GemsState, playerId: string): ValidActionDescriptor<GemsAction>[] {
  if (state.phase === 'GAME_OVER') return [];
  const p = currentPlayer(state);
  if (p.id !== playerId) return [];
  const out: ValidActionDescriptor<GemsAction>[] = [];

  if (state.phase === 'DISCARD_RESOURCES') {
    out.push({ type: 'DISCARD', label: 'DISCARD', action: botDiscard(state, p) });
    return out;
  }
  if (state.phase === 'CHOOSE_PATRON') {
    for (const id of state.eligiblePatronIds ?? []) {
      out.push({ type: 'CHOOSE_PATRON', label: `CHOOSE_PATRON:${id}`, action: { type: 'CHOOSE_PATRON', patronId: id } });
    }
    return out;
  }

  // MAIN_ACTION
  const available = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
  if (available.length >= 3) {
    for (let a = 0; a < available.length; a++) {
      for (let b = a + 1; b < available.length; b++) {
        for (let c = b + 1; c < available.length; c++) {
          const resources: BonusResourceId[] = [available[a], available[b], available[c]];
          out.push({ type: 'TAKE_THREE', label: `TAKE_THREE:${resources.join('+')}`, action: { type: 'TAKE_THREE', resources } });
        }
      }
    }
  } else if (available.length > 0) {
    out.push({ type: 'TAKE_THREE', label: `TAKE_THREE:${available.join('+')}`, action: { type: 'TAKE_THREE', resources: available.slice() } });
  }
  for (const id of BONUS_RESOURCE_IDS) {
    if (state.bank[id] >= 4) {
      out.push({ type: 'TAKE_TWO', label: `TAKE_TWO:${id}`, action: { type: 'TAKE_TWO', resource: id } });
    }
  }
  if (p.reservedCards.length < MAX_RESERVED) {
    for (const tier of TIER_IDS) {
      state.boardCards[tier].forEach((card, index) => {
        if (card) out.push({ type: 'RESERVE_BOARD', label: `RESERVE_BOARD:${tier}:${index}`, action: { type: 'RESERVE_BOARD', tier, index } });
      });
      if (state.decks[tier].length > 0) {
        out.push({ type: 'RESERVE_DECK', label: `RESERVE_DECK:${tier}`, action: { type: 'RESERVE_DECK', tier } });
      }
    }
  }
  for (const tier of TIER_IDS) {
    state.boardCards[tier].forEach((card, index) => {
      if (card && paymentFor(card, p).status !== 'no') {
        out.push({ type: 'BUY_BOARD', label: `BUY_BOARD:${card.id}`, action: { type: 'BUY_BOARD', tier, index } });
      }
    });
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== 'no') {
      out.push({ type: 'BUY_RESERVED', label: `BUY_RESERVED:${r.card.id}`, action: { type: 'BUY_RESERVED', cardId: r.card.id } });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 执行操作（纯函数）
// ---------------------------------------------------------------------------
interface ApplyResult {
  valid: boolean;
  errorCode?: string;
  nextState?: GemsState;
  events?: GemsEvent[];
}

function fail(errorCode: string): ApplyResult {
  return { valid: false, errorCode };
}

function drawFromDeck(state: GemsState, tier: TierId): GemsCardDef | null {
  return state.decks[tier].pop() ?? null;
}

function grantWild(state: GemsState, p: GemsPlayerState): boolean {
  if (state.bank.wild > 0) {
    state.bank.wild -= 1;
    p.resources.wild += 1;
    return true;
  }
  return false;
}

function settlePayment(state: GemsState, p: GemsPlayerState, card: GemsCardDef): void {
  const afford = paymentFor(card, p);
  for (const c of BONUS_RESOURCE_IDS) {
    const paid = afford.pay[c] ?? 0;
    if (paid > 0) {
      p.resources[c] -= paid;
      state.bank[c] += paid;
    }
  }
  if (afford.goldNeeded > 0) {
    p.resources.wild -= afford.goldNeeded;
    state.bank.wild += afford.goldNeeded;
  }
}

function claimPatron(state: GemsState, p: GemsPlayerState, patron: GemsPatronDef, events: GemsEvent[]): void {
  state.patrons = state.patrons.filter((x) => x.id !== patron.id);
  p.patrons.push(patron);
  p.points += patron.points;
  events.push({ type: 'CLAIM_PATRON', actorId: p.id, patronId: patron.id, points: patron.points });
}

function computeRankings(state: GemsState): GemsRanking[] {
  const rows = state.players.map((p) => ({
    playerId: p.id,
    rank: 0,
    score: p.points,
    details: {
      cards: p.purchasedCards.length,
      cardPoints: p.purchasedCards.reduce((s, c) => s + c.points, 0),
      patronPoints: p.patrons.reduce((s, x) => s + x.points, 0),
      seat: p.seat,
    },
  }));
  rows.sort(
    (a, b) =>
      b.score - a.score ||
      a.details.cards - b.details.cards ||
      a.details.seat - b.details.seat,
  );
  let prev: { score: number; cards: number; rank: number } | null = null;
  rows.forEach((row, i) => {
    if (prev && prev.score === row.score && prev.cards === row.details.cards) row.rank = prev.rank;
    else row.rank = i + 1;
    prev = { score: row.score, cards: row.details.cards, rank: row.rank };
  });
  return rows;
}

/** 兜底：该玩家在主动作阶段是否至少有一个合法动作（防软锁：全桌无宝石可取、保留位满又买不起时结束对局）。 */
function canActInMain(state: GemsState, p: GemsPlayerState): boolean {
  if (BONUS_RESOURCE_IDS.some((id) => state.bank[id] >= 1)) return true;
  if (p.reservedCards.length < MAX_RESERVED) {
    for (const tier of TIER_IDS) {
      if (state.decks[tier].length > 0 || state.boardCards[tier].some((c) => c !== null)) return true;
    }
  }
  for (const tier of TIER_IDS) {
    for (const card of state.boardCards[tier]) {
      if (card && paymentFor(card, p).status !== 'no') return true;
    }
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== 'no') return true;
  }
  return false;
}

function endTurn(state: GemsState, p: GemsPlayerState, events: GemsEvent[]): void {
  state.eligiblePatronIds = null;
  if (p.points >= state.config.targetPoints && !state.finalRoundTriggered) {
    state.finalRoundTriggered = true;
    events.push({ type: 'FINAL_ROUND', actorId: p.id, score: p.points });
  }
  const n = state.players.length;
  const nextSeat = (state.currentSeat + 1) % n;
  let seat = nextSeat;
  let skipped = false;
  while (!canActInMain(state, state.players[seat])) {
    if (seat === state.startingSeat) {
      if (state.finalRoundTriggered) {
        state.phase = 'GAME_OVER';
        events.push({ type: 'GAME_OVER' });
        return;
      }
      state.round += 1;
    }
    seat = (seat + 1) % n;
    skipped = true;
    if (seat === nextSeat) {
      // 全桌都无法行动：直接按当前分数结算，避免对局卡死
      state.phase = 'GAME_OVER';
      events.push({ type: 'GAME_OVER' });
      return;
    }
  }
  if (!skipped && nextSeat === state.startingSeat) {
    if (state.finalRoundTriggered) {
      state.phase = 'GAME_OVER';
      events.push({ type: 'GAME_OVER' });
      return;
    }
    state.round += 1;
  }
  state.currentSeat = seat;
  state.phase = 'MAIN_ACTION';
}

function resolvePatrons(state: GemsState, p: GemsPlayerState, events: GemsEvent[]): void {
  const b = computeBonuses(p);
  const eligible = state.patrons.filter((pt) =>
    BONUS_RESOURCE_IDS.every((c) => b[c] >= (pt.requirements[c] ?? 0)),
  );
  if (eligible.length === 0) {
    endTurn(state, p, events);
    return;
  }
  if (eligible.length === 1) {
    claimPatron(state, p, eligible[0], events);
    endTurn(state, p, events);
    return;
  }
  state.phase = 'CHOOSE_PATRON';
  state.eligiblePatronIds = eligible.map((x) => x.id);
  events.push({ type: 'PROMPT_PATRON', actorId: p.id, count: eligible.length });
}

function afterMainAction(state: GemsState, p: GemsPlayerState, events: GemsEvent[]): void {
  if (totalResources(p) > HAND_LIMIT) {
    state.phase = 'DISCARD_RESOURCES';
    state.eligiblePatronIds = null;
    events.push({ type: 'PROMPT_DISCARD', actorId: p.id, count: totalResources(p) - HAND_LIMIT });
    return;
  }
  resolvePatrons(state, p, events);
}

function applyMainAction(state: GemsState, p: GemsPlayerState, action: GemsAction, events: GemsEvent[]): string | null {
  switch (action.type) {
    case 'TAKE_THREE': {
      const raw = Array.isArray(action.resources) ? action.resources : [];
      const picks = Array.from(new Set(raw));
      if (picks.length === 0 || picks.length !== raw.length) return 'INVALID_PICK_DUPLICATE';
      if (picks.some((id) => !BONUS_RESOURCE_IDS.includes(id))) return 'INVALID_RESOURCE';
      if (picks.some((id) => state.bank[id] < 1)) return 'BANK_EMPTY';
      const avail = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
      if (avail.length >= 3) {
        if (picks.length !== 3) return 'MUST_TAKE_THREE';
      } else if (picks.length !== avail.length || !avail.every((id) => picks.includes(id))) {
        return 'MUST_TAKE_ALL_AVAILABLE';
      }
      const counts: Partial<Record<BonusResourceId, number>> = {};
      for (const id of picks) {
        state.bank[id] -= 1;
        p.resources[id] += 1;
        counts[id] = (counts[id] ?? 0) + 1;
      }
      events.push({ type: 'TAKE_RESOURCES', actorId: p.id, resources: counts });
      break;
    }
    case 'TAKE_TWO': {
      const id = action.resource;
      if (!BONUS_RESOURCE_IDS.includes(id)) return 'INVALID_RESOURCE';
      if (state.bank[id] < 4) return 'BANK_TOO_LOW';
      state.bank[id] -= 2;
      p.resources[id] += 2;
      events.push({ type: 'TAKE_RESOURCES', actorId: p.id, resources: { [id]: 2 } });
      break;
    }
    case 'RESERVE_BOARD': {
      if (p.reservedCards.length >= MAX_RESERVED) return 'RESERVED_FULL';
      const row = state.boardCards[action.tier];
      const card = row?.[action.index];
      if (!row || !card) return 'NO_CARD';
      row[action.index] = drawFromDeck(state, action.tier);
      p.reservedCards.push({ card, fromDeck: false });
      const gainedWild = grantWild(state, p);
      events.push({ type: 'RESERVE_CARD', actorId: p.id, tier: action.tier, source: 'board', cardId: card.id, gainedWild });
      break;
    }
    case 'RESERVE_DECK': {
      if (p.reservedCards.length >= MAX_RESERVED) return 'RESERVED_FULL';
      if (!state.decks[action.tier]?.length) return 'DECK_EMPTY';
      const card = drawFromDeck(state, action.tier)!;
      p.reservedCards.push({ card, fromDeck: true });
      const gainedWild = grantWild(state, p);
      // 隐私红线：盲抽保留事件不带 cardId
      events.push({ type: 'RESERVE_CARD', actorId: p.id, tier: action.tier, source: 'deck', gainedWild });
      break;
    }
    case 'BUY_BOARD': {
      const row = state.boardCards[action.tier];
      const card = row?.[action.index];
      if (!row || !card) return 'NO_CARD';
      if (paymentFor(card, p).status === 'no') return 'NOT_ENOUGH_RESOURCES';
      settlePayment(state, p, card);
      row[action.index] = drawFromDeck(state, action.tier);
      p.purchasedCards.push(card);
      p.points += card.points;
      events.push({ type: 'BUY_CARD', actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: 'board' });
      break;
    }
    case 'BUY_RESERVED': {
      const idx = p.reservedCards.findIndex((r) => r.card.id === action.cardId);
      if (idx < 0) return 'NOT_RESERVED';
      const card = p.reservedCards[idx].card;
      if (paymentFor(card, p).status === 'no') return 'NOT_ENOUGH_RESOURCES';
      settlePayment(state, p, card);
      p.reservedCards.splice(idx, 1);
      p.purchasedCards.push(card);
      p.points += card.points;
      events.push({ type: 'BUY_CARD', actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: 'reserved' });
      break;
    }
    default:
      return 'ACTION_NOT_ALLOWED_IN_PHASE';
  }
  afterMainAction(state, p, events);
  return null;
}

function applyDiscard(state: GemsState, p: GemsPlayerState, action: Extract<GemsAction, { type: 'DISCARD' }>, events: GemsEvent[]): string | null {
  const excess = totalResources(p) - HAND_LIMIT;
  if (excess <= 0) return 'NOTHING_TO_DISCARD';
  const raw = action.resources;
  if (!raw || typeof raw !== 'object') return 'INVALID_DISCARD';
  let sum = 0;
  const clean: Partial<Record<ResourceId, number>> = {};
  for (const id of RESOURCE_IDS) {
    const n = raw[id] ?? 0;
    if (!Number.isInteger(n) || n < 0) return 'INVALID_DISCARD';
    if (n > p.resources[id]) return 'DISCARD_EXCEEDS_OWNED';
    if (n > 0) clean[id] = n;
    sum += n;
  }
  if (sum !== excess) return 'DISCARD_COUNT_MISMATCH';
  for (const id of RESOURCE_IDS) {
    const n = clean[id] ?? 0;
    if (n > 0) {
      p.resources[id] -= n;
      state.bank[id] += n;
    }
  }
  events.push({ type: 'DISCARD_RESOURCES', actorId: p.id, resources: clean });
  state.phase = 'MAIN_ACTION';
  resolvePatrons(state, p, events);
  return null;
}

function applyChoosePatron(state: GemsState, p: GemsPlayerState, action: Extract<GemsAction, { type: 'CHOOSE_PATRON' }>, events: GemsEvent[]): string | null {
  const eligible = state.eligiblePatronIds ?? [];
  if (!eligible.includes(action.patronId)) return 'PATRON_NOT_ELIGIBLE';
  const patron = state.patrons.find((x) => x.id === action.patronId);
  if (!patron) return 'PATRON_NOT_FOUND';
  claimPatron(state, p, patron, events);
  endTurn(state, p, events);
  return null;
}

function applyAction(state: GemsState, playerId: string, action: GemsAction): ApplyResult {
  if (state.phase === 'GAME_OVER') return fail('GAME_OVER');
  const current = currentPlayer(state);
  if (current.id !== playerId) return fail('NOT_YOUR_TURN');
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') return fail('INVALID_ACTION');

  const next = cloneState(state);
  const p = next.players.find((x) => x.id === playerId)!;
  const events: GemsEvent[] = [];
  let err: string | null = null;

  if (next.phase === 'MAIN_ACTION') {
    err = applyMainAction(next, p, action, events);
  } else if (next.phase === 'DISCARD_RESOURCES') {
    if (action.type !== 'DISCARD') err = 'ACTION_NOT_ALLOWED_IN_PHASE';
    else err = applyDiscard(next, p, action, events);
  } else if (next.phase === 'CHOOSE_PATRON') {
    if (action.type !== 'CHOOSE_PATRON') err = 'ACTION_NOT_ALLOWED_IN_PHASE';
    else err = applyChoosePatron(next, p, action, events);
  } else {
    err = 'ACTION_NOT_ALLOWED_IN_PHASE';
  }

  if (err) return fail(err);
  return { valid: true, nextState: next, events };
}

// ---------------------------------------------------------------------------
// 视角投影
// ---------------------------------------------------------------------------
function hintsFor(state: GemsState, p: GemsPlayerState | undefined): GemsHints {
  const empty: GemsHints = {
    canTakeThree: false,
    takeThreeMax: 0,
    takeTwoColors: [],
    canReserve: false,
    canBlindReserve: { tier_1: false, tier_2: false, tier_3: false },
    board: {},
    reserved: {},
    affordableBoardCardIds: [],
    affordableReservedCardIds: [],
  };
  if (!p || state.phase !== 'MAIN_ACTION') return empty;
  const available = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
  empty.takeThreeMax = available.length;
  empty.canTakeThree = available.length > 0;
  empty.takeTwoColors = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 4);
  empty.canReserve = p.reservedCards.length < MAX_RESERVED;
  for (const tier of TIER_IDS) {
    empty.canBlindReserve[tier] = empty.canReserve && state.decks[tier].length > 0;
    for (const card of state.boardCards[tier]) {
      if (!card) continue;
      const a = paymentFor(card, p);
      empty.board[card.id] = a;
      if (a.status !== 'no') empty.affordableBoardCardIds.push(card.id);
    }
  }
  for (const r of p.reservedCards) {
    const a = paymentFor(r.card, p);
    empty.reserved[r.card.id] = a;
    if (a.status !== 'no') empty.affordableReservedCardIds.push(r.card.id);
  }
  return empty;
}

function getPlayerView(state: GemsState, viewerId: string | null): GemsPlayerView {
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : undefined;
  const current = state.phase === 'GAME_OVER' ? undefined : currentPlayer(state);
  const rankings = state.phase === 'GAME_OVER' ? computeRankings(state) : undefined;
  return {
    gameId: GAME_ID,
    config: { ...state.config },
    phase: state.phase,
    round: state.round,
    startingSeat: state.startingSeat,
    currentSeat: state.currentSeat,
    finalRoundTriggered: state.finalRoundTriggered,
    bank: { ...state.bank },
    boardCards: {
      tier_1: state.boardCards.tier_1.map((c) => c),
      tier_2: state.boardCards.tier_2.map((c) => c),
      tier_3: state.boardCards.tier_3.map((c) => c),
    },
    deckCounts: {
      tier_1: state.decks.tier_1.length,
      tier_2: state.decks.tier_2.length,
      tier_3: state.decks.tier_3.length,
    },
    patrons: state.patrons.map((x) => structuredClone(x)),
    players: state.players.map((p) => {
      const isSelf = viewerId !== null && p.id === viewerId;
      const reservedCards = isSelf
        ? p.reservedCards.map((r) => structuredClone(r))
        : p.reservedCards.map((r) => ({ tier: r.card.tier, hidden: true as const }));
      return {
        id: p.id,
        nickname: p.nickname,
        seat: p.seat,
        resources: { ...p.resources },
        points: p.points,
        cardCount: p.purchasedCards.length,
        purchasedCards: p.purchasedCards.map((c) => ({ id: c.id, tier: c.tier, bonus: c.bonus, points: c.points, cost: { ...c.cost } })),
        bonuses: computeBonuses(p),
        reservedCards,
        patrons: p.patrons.map((x) => structuredClone(x)),
      };
    }),
    viewerId,
    hints: hintsFor(state, viewer),
    mustDiscard: current && viewer && current.id === viewer.id && state.phase === 'DISCARD_RESOURCES'
      ? totalResources(viewer) - HAND_LIMIT
      : 0,
    eligiblePatronIds:
      current && viewer && current.id === viewer.id && state.phase === 'CHOOSE_PATRON'
        ? (state.eligiblePatronIds ?? []).slice()
        : [],
    rankings,
  };
}

// ---------------------------------------------------------------------------
// 托管 AI
// ---------------------------------------------------------------------------
function needScore(state: GemsState, p: GemsPlayerState): Record<BonusResourceId, number> {
  const b = computeBonuses(p);
  const need: Record<BonusResourceId, number> = { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0 };
  for (const tier of TIER_IDS) {
    for (const card of state.boardCards[tier]) {
      if (!card) continue;
      const w = 1 + card.points * 2;
      for (const c of BONUS_RESOURCE_IDS) {
        const d = Math.max(0, (card.cost[c] ?? 0) - b[c] - p.resources[c]);
        if (d > 0) need[c] += Math.min(d, 3) * w * 0.3;
      }
    }
  }
  for (const pt of state.patrons) {
    for (const c of BONUS_RESOURCE_IDS) {
      const d = Math.max(0, (pt.requirements[c] ?? 0) - b[c]);
      if (d > 0) need[c] += d * 1.5;
    }
  }
  return need;
}

function buyScore(state: GemsState, p: GemsPlayerState, card: GemsCardDef): number {
  const b = computeBonuses(p);
  let score = card.points * 10;
  for (const pt of state.patrons) {
    if ((pt.requirements[card.bonus] ?? 0) > b[card.bonus]) {
      const before = BONUS_RESOURCE_IDS.reduce((s, c) => s + Math.max(0, (pt.requirements[c] ?? 0) - b[c]), 0);
      score += before - 1 <= 0 ? 12 : 3;
    }
  }
  score -= BONUS_RESOURCE_IDS.reduce((s, c) => s + (card.cost[c] ?? 0), 0) * 0.2;
  return score;
}

function botMainAction(state: GemsState, p: GemsPlayerState): GemsAction | null {
  const options: Array<{ score: number; action: GemsAction }> = [];
  for (const tier of TIER_IDS) {
    state.boardCards[tier].forEach((card, index) => {
      if (card && paymentFor(card, p).status !== 'no') {
        options.push({ score: buyScore(state, p, card), action: { type: 'BUY_BOARD', tier, index } });
      }
    });
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== 'no') {
      options.push({ score: buyScore(state, p, r.card), action: { type: 'BUY_RESERVED', cardId: r.card.id } });
    }
  }
  if (options.length) {
    options.sort((a, b) => b.score - a.score);
    return options[0].action;
  }
  const avail = BONUS_RESOURCE_IDS.filter((i) => state.bank[i] > 0);
  if (totalResources(p) <= 7 && avail.length > 0) {
    const need = needScore(state, p);
    const picks = avail.slice().sort((a, b) => need[b] - need[a]).slice(0, Math.min(3, avail.length));
    return { type: 'TAKE_THREE', resources: picks };
  }
  const two = BONUS_RESOURCE_IDS.filter((i) => state.bank[i] >= 4);
  if (two.length && totalResources(p) <= 8) {
    const need = needScore(state, p);
    two.sort((a, b) => need[b] - need[a]);
    return { type: 'TAKE_TWO', resource: two[0] };
  }
  if (p.reservedCards.length < MAX_RESERVED) {
    let best: { s: number; action: GemsAction } | null = null;
    for (const tier of TIER_IDS) {
      state.boardCards[tier].forEach((card, index) => {
        if (!card) return;
        const s = card.points * 10 + (tier === 'tier_3' ? 2 : 0) - BONUS_RESOURCE_IDS.reduce((a, c) => a + (card.cost[c] ?? 0), 0) * 0.1;
        if (!best || s > best.s) best = { s, action: { type: 'RESERVE_BOARD', tier, index } };
      });
    }
    const picked = best as { s: number; action: GemsAction } | null;
    if (picked) return picked.action;
    for (const tier of TIER_IDS) {
      if (state.decks[tier].length) return { type: 'RESERVE_DECK', tier };
    }
  }
  if (avail.length > 0) return { type: 'TAKE_THREE', resources: avail.slice(0, Math.min(3, avail.length)) };
  for (const tier of TIER_IDS) {
    if (state.decks[tier].length) return { type: 'RESERVE_DECK', tier };
  }
  return null;
}

function botDiscard(state: GemsState, p: GemsPlayerState): Extract<GemsAction, { type: 'DISCARD' }> {
  const excess = totalResources(p) - HAND_LIMIT;
  const order: ResourceId[] = [...BONUS_RESOURCE_IDS].sort((a, b) => p.resources[b] - p.resources[a]);
  order.push('wild');
  const out: Partial<Record<ResourceId, number>> = {};
  let left = excess;
  for (const id of order) {
    if (left <= 0) break;
    const take = Math.min(p.resources[id], left);
    if (take > 0) out[id] = take;
    left -= take;
  }
  return { type: 'DISCARD', resources: out };
}

/**
 * 中等 / 困难档 AI：对「当前全部合法主动作」做 1 步模拟，用局面评估函数打分选最优。
 *  - 评估维度：声望、贵族进度（按缺口折算）、可购买目标卡的完成度、宝石引擎（加成）与资源储备；
 *  - hard 额外减去「对手下一手能立刻兑现的最大收益」（卡位 / 封锁），
 *    并在弃宝石时保留更关键的资源。
 */
function simulateAction(state: GemsState, playerId: string, action: GemsAction): GemsState | null {
  const r = applyAction(state, playerId, action);
  return r.valid && r.nextState ? r.nextState : null;
}

function evalGemsPosition(state: GemsState, pId: string): number {
  const p = state.players.find((x) => x.id === pId);
  if (!p) return -1e9;
  const b = computeBonuses(p);
  let score = p.points * 100;
  if (state.phase === 'CHOOSE_PATRON' && currentPlayer(state).id === pId) {
    let bestPt = 0;
    for (const id of state.eligiblePatronIds ?? []) {
      const pt = state.patrons.find((x) => x.id === id);
      if (pt) bestPt = Math.max(bestPt, pt.points);
    }
    score += bestPt * 100;
  }
  for (const pt of state.patrons) {
    if (state.phase === 'CHOOSE_PATRON' && (state.eligiblePatronIds ?? []).includes(pt.id)) continue;
    let missing = 0;
    for (const c of BONUS_RESOURCE_IDS) missing += Math.max(0, (pt.requirements[c] ?? 0) - b[c]);
    // 贵族进度：只作为「潜在价值」，权重明显低于已到手分数，避免为追贵族而不买卡
    score += pt.points * (missing === 0 ? 60 : 26 / (1 + missing));
  }
  // 目标卡进度：越接近买得起 / 分数越高的卡，潜在价值越大（只看最有希望的一张 + 其余折半）
  let bestTarget = 0;
  let rest = 0;
  const consider = (card: GemsCardDef, weight = 1): void => {
    const rawCost = BONUS_RESOURCE_IDS.reduce((s, c) => s + Math.max(0, (card.cost[c] ?? 0) - b[c]), 0);
    const have = BONUS_RESOURCE_IDS.reduce(
      (s, c) => s + Math.min(p.resources[c] ?? 0, Math.max(0, (card.cost[c] ?? 0) - b[c])),
      0,
    );
    const deficit = Math.max(0, rawCost - have - (p.resources.wild ?? 0));
    const worth = card.points * 10 + 7;
    const est = ((worth * (deficit === 0 ? 1.15 : 1)) / (1 + deficit * 1.15)) * weight;
    if (est > bestTarget) {
      rest += bestTarget * 0.3;
      bestTarget = est;
    } else rest += est * 0.3;
  };
  for (const tier of TIER_IDS) for (const card of state.boardCards[tier]) if (card) consider(card);
  for (const r of p.reservedCards) consider(r.card, 0.55);
  score += (bestTarget + rest) * 1.0;
  score += BONUS_RESOURCE_IDS.reduce((s, c) => s + b[c], 0) * 22;
  score += (p.resources.wild ?? 0) * 5;
  for (const c of BONUS_RESOURCE_IDS) {
    const n = p.resources[c] ?? 0;
    score += Math.min(n, 2) * 1.5 + Math.max(0, Math.min(n, 3) - 2) * 0.6;
  }
  // 手牌接近上限时溢出风险与「囤着不买」要扣分，逼 AI 把资源换成永久收益（买卡 / 拿加成）
  const total = totalResources(p);
  if (total >= 10) score -= (total - 9) * 4;
  // 保留位占用惩罚：避免 AI 把「多一个可追目标」当成收益而滥保留
  score -= p.reservedCards.length * 2.5;
  return score;
}

/** 对手下一手能立刻兑现的最大收益（困难档卡位 / 封锁评估）。 */
function opponentThreat(state: GemsState, pId: string): number {
  let worst = 0;
  let sum = 0;
  for (const o of state.players) {
    if (o.id === pId) continue;
    let t = 0;
    for (const tier of TIER_IDS) {
      for (const card of state.boardCards[tier]) {
        if (!card || paymentFor(card, o).status === 'no') continue;
        t = Math.max(t, card.points * 12 + 6);
      }
    }
    const ob = computeBonuses(o);
    for (const pt of state.patrons) {
      let missing = 0;
      for (const c of BONUS_RESOURCE_IDS) missing += Math.max(0, (pt.requirements[c] ?? 0) - ob[c]);
      if (missing === 0) t += pt.points * 55;
      else if (missing === 1) t += pt.points * 8;
    }
    worst = Math.max(worst, t);
    sum += t;
  }
  return worst + sum * 0.2;
}

/** 主动作结束后若还有本玩家自己的强制子阶段（弃宝石 / 选贵族），先走完再评估。 */
function settleOwnForced(state: GemsState, pId: string): GemsState {
  let s = state;
  for (let i = 0; i < 4; i++) {
    if (s.phase === 'DISCARD_RESOURCES' && currentPlayer(s).id === pId) {
      const cur = currentPlayer(s);
      const r = applyAction(s, pId, botDiscardSmart(s, cur));
      if (!r.valid || !r.nextState) break;
      s = r.nextState;
    } else if (s.phase === 'CHOOSE_PATRON' && currentPlayer(s).id === pId) {
      const id = botChoosePatron(s);
      if (!id) break;
      const r = applyAction(s, pId, { type: 'CHOOSE_PATRON', patronId: id });
      if (!r.valid || !r.nextState) break;
      s = r.nextState;
    } else break;
  }
  return s;
}

function botChoosePatron(state: GemsState): string | null {
  const ids = state.eligiblePatronIds ?? [];
  if (!ids.length) return null;
  let bestId = ids[0];
  let bestPts = -1;
  for (const id of ids) {
    const pt = state.patrons.find((x) => x.id === id);
    const pts = pt ? pt.points : 0;
    if (pts > bestPts) {
      bestPts = pts;
      bestId = id;
    }
  }
  return bestId;
}

function botDiscardSmart(state: GemsState, p: GemsPlayerState): Extract<GemsAction, { type: 'DISCARD' }> {
  const excess = totalResources(p) - HAND_LIMIT;
  const need = needScore(state, p);
  const order: ResourceId[] = [...BONUS_RESOURCE_IDS].sort(
    (a, b) => p.resources[b] - need[b] * 3 - (p.resources[a] - need[a] * 3),
  );
  order.push('wild');
  const out: Partial<Record<ResourceId, number>> = {};
  let left = excess;
  for (const id of order) {
    if (left <= 0) break;
    const take = Math.min(p.resources[id], left);
    if (take > 0) out[id] = take;
    left -= take;
  }
  return { type: 'DISCARD', resources: out };
}

function botMainActionSmart(state: GemsState, p: GemsPlayerState, difficulty: 'normal' | 'hard'): GemsAction | null {
  const level = difficulty === 'hard' ? 3 : 2;
  const valid = getValidActions(state, p.id).filter(
    (v) => v.action.type !== 'DISCARD' && v.action.type !== 'CHOOSE_PATRON',
  );
  const candidates: Array<{ action: GemsAction; score: number; threat: number }> = [];
  for (const v of valid) {
    let sc: number;
    let th: number;
    if (v.action.type === 'RESERVE_DECK') {
      // 盲抽不知道牌面：只按「拿到 1 枚黄金 + 占 1 个保留位」估分
      sc = evalGemsPosition(state, p.id) + (state.bank.wild > 0 ? 5 : 0) - 3.5;
      th = level >= 3 ? opponentThreat(state, p.id) : 0;
    } else {
      const raw = simulateAction(state, p.id, v.action);
      if (!raw) continue;
      const ns = settleOwnForced(raw, p.id);
      sc = evalGemsPosition(ns, p.id);
      th = level >= 3 ? opponentThreat(ns, p.id) : 0;
    }
    sc += v.action.type === 'BUY_BOARD' || v.action.type === 'BUY_RESERVED' ? 1.5 : v.action.type === 'TAKE_THREE' || v.action.type === 'TAKE_TWO' ? 0.8 : 0.2;
    candidates.push({ action: v.action, score: sc, threat: th });
  }
  if (!candidates.length) return botMainAction(state, p);
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (level >= 2) {
    // 中等档：正常发挥但偶尔走一步次优（漏看一步 / 贪心），让玩家有喘息空间；
    // 困难档：始终走最优，并在评分接近的候选里优先选「对手下一步威胁最小」的一手。
    if (level === 2) {
      let h = 2166136261;
      const key = `${p.id}|${p.points}|${totalResources(p)}|${p.reservedCards.length}|${p.resources.wild ?? 0}|${p.resources.res_1 ?? 0}|${p.resources.res_2 ?? 0}|${p.resources.res_3 ?? 0}|${p.resources.res_4 ?? 0}|${p.resources.res_5 ?? 0}`;
      for (let i = 0; i < key.length; i++) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      const bl = 8;
      if (bl > 0 && (h >>> 0) % bl === 0 && candidates.length > 1) {
        const margin = 12;
        const pool = candidates.slice(1).filter((c) => c.score >= best.score - margin);
        if (pool.length) return pool[(h >>> 4) % pool.length].action;
      }
    } else {
      const tolerance = Math.max(3, Math.abs(best.score) * 0.025);
      let pick = best;
      for (const c of candidates) {
        if (c.score < best.score - tolerance) break;
        if (c.threat < pick.threat) pick = c;
      }
      return pick.action;
    }
  }
  return best.action;
}

function pickBotAction(state: GemsState, playerId: string): GemsAction {
  const p = currentPlayer(state);
  if (p.id !== playerId) throw new Error('not bot turn');
  const difficulty: Difficulty = state.config?.difficulty ?? DEFAULT_DIFFICULTY;
  if (state.phase === 'DISCARD_RESOURCES') return difficulty === 'easy' ? botDiscard(state, p) : botDiscardSmart(state, p);
  if (state.phase === 'CHOOSE_PATRON') {
    const id = difficulty === 'easy' ? (state.eligiblePatronIds ?? [])[0] : botChoosePatron(state);
    if (!id) throw new Error('no eligible patron');
    return { type: 'CHOOSE_PATRON', patronId: id };
  }
  let action: GemsAction | null = difficulty === 'easy' ? botMainAction(state, p) : botMainActionSmart(state, p, difficulty);
  if (!action) {
    const va = getValidActions(state, p.id);
    action = va.length ? va[0].action : null;
  }
  if (!action) throw new Error('no bot action');
  return action;
}

function checkGameEnd(state: GemsState) {
  if (state.phase !== 'GAME_OVER') return { ended: false };
  return { ended: true, rankings: computeRankings(state) };
}

const meta: GameMeta & { defaultConfig: GemsConfig } = {
  id: GAME_ID,
  minPlayers: 2,
  maxPlayers: 4,
  defaultSkinId: DEFAULT_SKIN_ID,
  defaultConfig: { ...DEFAULT_CONFIG },
  configOptions: {
    targetPoints: VALID_TARGET_POINTS,
    turnTimeoutSeconds: VALID_TIMEOUTS,
    difficulty: VALID_DIFFICULTIES,
  },
};

export const gemsCorePlugin: GamePlugin<GemsState, GemsAction, GemsConfig, GemsPlayerView> = {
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

export const gemsCoreInternals = {
  computeBonuses,
  computeRankings,
  paymentFor,
  totalResources,
  hintsFor,
  currentPlayer,
  CARD_BY_ID,
};
