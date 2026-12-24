import type { GameMeta, BonusResourceId, ResourceId, TierId } from '@boardgame/shared';
import { BONUS_RESOURCE_IDS, RESOURCE_IDS, TIER_IDS } from '@boardgame/shared';
import { createRng, type GamePlugin, type SetupContext, type ValidActionDescriptor } from '@boardgame/engine-core';
import { ALL_CARDS, ALL_PATRONS } from './data';
import type {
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
export const DEFAULT_CONFIG: GemsConfig = { targetPoints: 15, turnTimeoutSeconds: 120 };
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
  return {
    targetPoints: VALID_TARGET_POINTS.includes(tp) ? tp : DEFAULT_CONFIG.targetPoints,
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? tt : DEFAULT_CONFIG.turnTimeoutSeconds,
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

function endTurn(state: GemsState, p: GemsPlayerState, events: GemsEvent[]): void {
  state.eligiblePatronIds = null;
  if (p.points >= state.config.targetPoints && !state.finalRoundTriggered) {
    state.finalRoundTriggered = true;
    events.push({ type: 'FINAL_ROUND', actorId: p.id, score: p.points });
  }
  const n = state.players.length;
  const nextSeat = (state.currentSeat + 1) % n;
  if (nextSeat === state.startingSeat) {
    if (state.finalRoundTriggered) {
      state.phase = 'GAME_OVER';
      events.push({ type: 'GAME_OVER' });
      return;
    }
    state.round += 1;
  }
  state.currentSeat = nextSeat;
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

function pickBotAction(state: GemsState, playerId: string): GemsAction {
  const p = currentPlayer(state);
  if (p.id !== playerId) throw new Error('not bot turn');
  if (state.phase === 'DISCARD_RESOURCES') return botDiscard(state, p);
  if (state.phase === 'CHOOSE_PATRON') {
    const id = (state.eligiblePatronIds ?? [])[0];
    if (!id) throw new Error('no eligible patron');
    return { type: 'CHOOSE_PATRON', patronId: id };
  }
  const action = botMainAction(state, p);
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
