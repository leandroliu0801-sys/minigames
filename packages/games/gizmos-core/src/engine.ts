import {
  createRng,
  hashSeed,
  type GamePlugin,
  type SetupContext,
  type ValidActionDescriptor,
} from '@boardgame/engine-core';
import { chooseBotAction } from './ai';
import {
  CARD_POOL,
  GEM_COLORS,
  LEVEL3_KEEP,
  STARTING_CARD,
  cardById,
  type Card,
  type CardLevel,
  type Effect,
  type GemColor,
} from './cards';
import {
  basePoints,
  currentPlayer,
  effectiveCost,
  emptyGems,
  findInDisplay,
  gemTotal,
  matchesTrigger,
  nextPick,
  payOptions,
  removeFromDisplay,
  totalPoints,
} from './rules';
import type {
  Difficulty,
  GizmosAction,
  GizmosConfig,
  GizmosEvent,
  GizmosPhase,
  GizmosPlayer,
  GizmosPlayerView,
  GizmosRanking,
  GizmosState,
  GizmosViewPlayer,
  PayOption,
  TriggerEvent,
} from './types';

export const GAME_ID = 'gizmos_core';
export const DEFAULT_SKIN_ID = 'gizmos_core.cat_patisserie';
const VALID_TIMEOUTS = [60, 120, 180, 300];
const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const DEFAULT_CONFIG: GizmosConfig = { turnTimeoutSeconds: 120, difficulty: 'normal' };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

const DISPLAY_SIZE: Record<CardLevel, number> = { 1: 4, 2: 3, 3: 2 };
const POOL_SIZE = 6;
export const GEM_LIMIT_BASE = 5;
export const STORAGE_BASE = 1;
export const RESEARCH_BASE = 3;

export function normalizeConfig(raw: unknown): GizmosConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tt = Number(r.turnTimeoutSeconds);
  const df = String(r.difficulty || '');
  return {
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? tt : DEFAULT_CONFIG.turnTimeoutSeconds,
    difficulty: (VALID_DIFFICULTIES as string[]).includes(df) ? (df as Difficulty) : DEFAULT_CONFIG.difficulty,
  };
}

export function isDifficulty(x: string): x is Difficulty {
  return (VALID_DIFFICULTIES as string[]).includes(x);
}

/* ---------------------------------------------------------------- setup */

function setup(ctx: SetupContext<GizmosConfig>): GizmosState {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error('player count must be 2..4');
  const rng = createRng(ctx.rngSeed);

  const decks: Record<CardLevel, Card[]> = {
    1: rng.shuffle(CARD_POOL[1]),
    2: rng.shuffle(CARD_POOL[2]),
    // official rule: level 3 deck keeps a random 16 of the 36 cards
    3: rng.shuffle(CARD_POOL[3]).slice(0, LEVEL3_KEEP),
  };
  const display: Record<CardLevel, Card[]> = { 1: [], 2: [], 3: [] };
  for (const level of [1, 2, 3] as CardLevel[]) {
    display[level] = decks[level].splice(0, DISPLAY_SIZE[level]);
  }
  const gemPool: GemColor[] = Array.from({ length: POOL_SIZE }, () => GEM_COLORS[rng.int(GEM_COLORS.length)]);

  const ps: GizmosPlayer[] = players.map((m, i) => ({
    id: m.id,
    name: m.nickname || m.id,
    seat: i,
    gems: emptyGems(),
    cards: [{ ...STARTING_CARD, id: `start-${m.id}` }],
    filed: [],
    upgrades: { storage: STORAGE_BASE, research: RESEARCH_BASE, gemLimit: GEM_LIMIT_BASE },
    tokens: 0,
    bonusPoints: 0,
    forbidden: [],
  }));

  return {
    config: normalizeConfig(ctx.config),
    decks,
    display,
    gemPool,
    players: ps,
    current: 0,
    phase: 'action',
    researchLevel: null,
    researchPool: [],
    pendingExtra: [],
    researchIsExtra: false,
    pendingPicks: 0,
    pendingColors: 0,
    triggered: [],
    turn: 1,
    endBy: null,
    remainingTurns: 0,
    rngState: hashSeed(ctx.rngSeed) || 0x9e3779b9,
  };
}

/* ---------------------------------------------------------------- helpers that emit events */

function refillDisplay(G: GizmosState, level: CardLevel): void {
  while (G.display[level].length < DISPLAY_SIZE[level]) {
    const card = G.decks[level].shift();
    if (!card) break;
    G.display[level].push(card);
  }
}

function gainGem(G: GizmosState, p: GizmosPlayer, color: GemColor, amount: number, events: GizmosEvent[]): void {
  const room = p.upgrades.gemLimit - gemTotal(p);
  const gain = Math.max(0, Math.min(amount, room));
  if (gain <= 0) {
    events.push({ type: 'GEM_WASTED', actorId: p.id, color });
    return;
  }
  p.gems[color] += gain;
  events.push({ type: 'GAIN_GEM', actorId: p.id, color, amount: gain });
}

function leastColor(p: GizmosPlayer): GemColor {
  let best: GemColor = GEM_COLORS[0];
  let min = Number.POSITIVE_INFINITY;
  for (const c of GEM_COLORS) {
    if (p.gems[c] < min) {
      min = p.gems[c];
      best = c;
    }
  }
  return best;
}

function payWithOption(G: GizmosState, p: GizmosPlayer, option: PayOption, events: GizmosEvent[]): void {
  for (const [color, n] of Object.entries(option.spend)) {
    p.gems[color as GemColor] -= n ?? 0;
  }
  for (const id of option.converters) {
    if (!G.triggered.includes(id)) G.triggered.push(id);
    events.push({ type: 'CONVERTER_USED', actorId: p.id, cardId: id });
  }
}

function applyEffect(G: GizmosState, p: GizmosPlayer, effect: Effect, events: GizmosEvent[]): void {
  switch (effect.kind) {
    case 'randomGem': {
      // Draw random Energy one at a time; cannot draw while at the Storage Limit.
      for (let i = 0; i < effect.amount; i++) {
        if (gemTotal(p) >= p.upgrades.gemLimit) {
          events.push({ type: 'GEM_WASTED', actorId: p.id, color: nextPick(G, GEM_COLORS) });
          continue;
        }
        const color = nextPick(G, GEM_COLORS);
        gainGem(G, p, color, 1, events);
      }
      break;
    }
    case 'points':
      p.bonusPoints += effect.amount;
      p.tokens += effect.amount;
      events.push({ type: 'GAIN_POINTS', actorId: p.id, amount: effect.amount });
      break;
    case 'upgrades':
      for (const u of effect.list) {
        p.upgrades[u.stat] += u.amount;
        events.push({ type: 'UPGRADE', actorId: p.id, stat: u.stat, amount: u.amount });
      }
      break;
    case 'forbid':
      if (!p.forbidden.includes(effect.action)) p.forbidden.push(effect.action);
      events.push({ type: 'FORBID', actorId: p.id, action: effect.action });
      break;
    case 'extraAction':
      if (effect.action === 'pick') G.pendingPicks += effect.times;
      else for (let i = 0; i < effect.times; i++) G.pendingExtra.push({ kind: effect.action });
      break;
    case 'freeBuild':
      G.pendingExtra.push({ kind: 'free-build' });
      break;
    case 'discount':
    case 'convert':
    case 'scorePerGem':
    case 'scorePerToken':
      break;
    default:
      break;
  }
}

function fireTrigger(
  G: GizmosState,
  p: GizmosPlayer,
  ev: TriggerEvent,
  events: GizmosEvent[],
  excludeId?: string,
): void {
  const queue: Card[] = [];
  const collect = (event: TriggerEvent, exclude?: string): void => {
    for (const card of p.cards) {
      if (exclude && card.id === exclude) continue;
      if (G.triggered.includes(card.id)) continue;
      if (card.effect.kind === 'convert') continue;
      if (!matchesTrigger(card.trigger, event)) continue;
      G.triggered.push(card.id);
      queue.push(card);
    }
  };

  collect(ev, excludeId);

  let guard = 0;
  while (queue.length > 0 && guard++ < 60) {
    const card = queue.shift() as Card;
    events.push({ type: 'TRIGGER', actorId: p.id, cardId: card.id, effect: card.effect });
    applyEffect(G, p, card.effect, events);
  }
}

function checkEndTrigger(G: GizmosState): boolean {
  return G.players.some(
    (p) => p.cards.length >= 16 || p.cards.filter((c) => c.level === 3).length >= 4,
  );
}

/* ---------------------------------------------------------------- turn flow */

function afterAction(G: GizmosState, p: GizmosPlayer, events: GizmosEvent[]): void {
  if (G.pendingPicks > 0 && gemTotal(p) < p.upgrades.gemLimit && G.gemPool.length > 0) {
    G.phase = 'extra-pick';
    return;
  }
  G.pendingPicks = 0;
  if (G.pendingColors > 0) {
    G.phase = 'choose-color';
    return;
  }
  while (G.pendingExtra.length > 0) {
    const next = G.pendingExtra.shift() as { kind: 'file' | 'research' | 'free-build' };
    if (next.kind === 'file') {
      // extra File is unavailable when filing is forbidden or the archive is full
      if (p.forbidden.includes('file') || p.filed.length >= p.upgrades.storage) continue;
      G.phase = 'extra-file';
      return;
    }
    if (next.kind === 'research') {
      if (p.forbidden.includes('research')) continue;
      if (G.decks[1].length + G.decks[2].length + G.decks[3].length === 0) continue;
      G.phase = 'extra-research';
      return;
    }
    // free-build: needs an available Level 1 Gizmo in the display or the player's archive
    const hasL1 = G.display[1].length > 0 || p.filed.some((c) => c.level === 1);
    if (!hasL1) continue;
    G.phase = 'free-build';
    return;
  }
  G.phase = 'action';
  finishTurn(G, p, events);
}

function finishTurn(G: GizmosState, p: GizmosPlayer, events: GizmosEvent[]): void {
  const allEmpty = ([1, 2, 3] as CardLevel[]).every(
    (lv) => G.decks[lv].length === 0 && G.display[lv].length === 0,
  );
  if (allEmpty) {
    G.phase = 'ended';
    return;
  }

  if (G.endBy === null && checkEndTrigger(G)) {
    G.endBy = G.current;
    G.remainingTurns = G.players.length - 1;
    events.push({ type: 'END_TRIGGER', actorId: p.id });
    G.triggered = [];
    G.pendingPicks = 0;
    G.pendingColors = 0;
    G.turn += 1;
    G.current = (G.current + 1) % G.players.length;
    return;
  }

  G.triggered = [];
  G.pendingPicks = 0;
  G.pendingColors = 0;
  G.turn += 1;

  if (G.endBy !== null) {
    G.remainingTurns -= 1;
    if (G.remainingTurns <= 0) {
      G.phase = 'ended';
      events.push({ type: 'GAME_OVER' });
      return;
    }
  }

  G.current = (G.current + 1) % G.players.length;
}

/* ---------------------------------------------------------------- moves */

interface ApplyResult {
  valid: boolean;
  errorCode?: string;
  nextState?: GizmosState;
  events?: GizmosEvent[];
}

function fail(errorCode: string): ApplyResult {
  return { valid: false, errorCode };
}

function doBuildCard(
  G: GizmosState,
  p: GizmosPlayer,
  card: Card,
  fromArchive: boolean,
  fromResearch: boolean,
  optionIndex: number,
  events: GizmosEvent[],
): string | null {
  const options = payOptions(G, p, card, fromArchive, fromResearch);
  if (options.length === 0) return 'NOT_ENOUGH_ENERGY';
  const idx = Math.min(optionIndex, options.length - 1);
  const option = options[Math.max(0, idx)];
  if (fromArchive) {
    p.filed = p.filed.filter((x) => x.id !== card.id);
  } else if (!fromResearch) {
    removeFromDisplay(G, card.id);
    refillDisplay(G, card.level);
  }
  payWithOption(G, p, option, events);
  p.cards.push(card);
  events.push({
    type: 'BUILD_CARD',
    actorId: p.id,
    cardId: card.id,
    level: card.level,
    points: card.points,
    fromArchive,
    fromResearch,
  });
  if (card.trigger.action === 'onBuild') {
    applyEffect(G, p, card.effect, events);
  }
  const generic = card.cost.color === 'any';
  fireTrigger(
    G,
    p,
    { action: 'build', color: generic ? undefined : (card.cost.color as GemColor), generic, level: card.level, fromArchive },
    events,
    card.id,
  );
  return null;
}

/** Build a Level 1 Gizmo for free (from the display or the player's archive); fires Build triggers. */
function doFreeBuild(G: GizmosState, p: GizmosPlayer, card: Card, events: GizmosEvent[]): void {
  const fromArchive = p.filed.some((x) => x.id === card.id);
  if (fromArchive) {
    p.filed = p.filed.filter((x) => x.id !== card.id);
  } else {
    removeFromDisplay(G, card.id);
    refillDisplay(G, 1);
  }
  p.cards.push(card);
  events.push({ type: 'FREE_BUILD', actorId: p.id, cardId: card.id });
  events.push({
    type: 'BUILD_CARD',
    actorId: p.id,
    cardId: card.id,
    level: card.level,
    points: card.points,
    fromArchive,
    fromResearch: false,
  });
  if (card.trigger.action === 'onBuild') applyEffect(G, p, card.effect, events);
  const generic = card.cost.color === 'any';
  fireTrigger(
    G,
    p,
    { action: 'build', color: generic ? undefined : (card.cost.color as GemColor), generic, level: card.level, fromArchive },
    events,
    card.id,
  );
}

function applyMove(G: GizmosState, p: GizmosPlayer, action: GizmosAction, events: GizmosEvent[]): string | null {
  switch (action.type) {
    case 'PICK_GEM': {
      if (G.phase !== 'action') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      const index = action.index;
      if (typeof index !== 'number' || index < 0 || index >= G.gemPool.length) return 'INVALID_GEM_INDEX';
      if (gemTotal(p) >= p.upgrades.gemLimit) return 'GEM_LIMIT_REACHED';
      const color = G.gemPool[index];
      G.gemPool.splice(index, 1);
      G.gemPool.push(nextPick(G, GEM_COLORS));
      gainGem(G, p, color, 1, events);
      events.push({ type: 'PICK_GEM', actorId: p.id, color });
      fireTrigger(G, p, { action: 'pick', color }, events);
      afterAction(G, p, events);
      return null;
    }
    case 'BUILD_CARD': {
      if (G.phase !== 'action') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      const cardId = action.cardId;
      if (!cardId) return 'MISSING_CARD_ID';
      if (cardId.startsWith('start-')) return 'START_CARD_NOT_BUILDABLE';
      const fromArchive = p.filed.some((x) => x.id === cardId);
      const card = fromArchive ? p.filed.find((x) => x.id === cardId) : findInDisplay(G, cardId);
      if (!card) return 'CARD_NOT_BUILDABLE';
      const idx = typeof action.optionIndex === 'number' ? action.optionIndex : 0;
      const err = doBuildCard(G, p, card, fromArchive, false, idx, events);
      if (err) return err;
      afterAction(G, p, events);
      return null;
    }
    case 'FILE_CARD': {
      if (G.phase !== 'action') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      if (p.forbidden.includes('file')) return 'ARCHIVE_FORBIDDEN';
      const cardId = action.cardId;
      if (!cardId) return 'MISSING_CARD_ID';
      if (p.filed.length >= p.upgrades.storage) return 'ARCHIVE_FULL';
      const card = findInDisplay(G, cardId);
      if (!card) return 'CARD_NOT_IN_DISPLAY';
      removeFromDisplay(G, cardId);
      refillDisplay(G, card.level);
      p.filed.push(card);
      events.push({ type: 'FILE_CARD', actorId: p.id, level: card.level, hidden: true });
      fireTrigger(G, p, { action: 'file' }, events);
      afterAction(G, p, events);
      return null;
    }
    case 'START_RESEARCH': {
      if (G.phase !== 'action') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      if (p.forbidden.includes('research')) return 'RESEARCH_FORBIDDEN';
      const level = action.level;
      if (!level || ![1, 2, 3].includes(level)) return 'INVALID_LEVEL';
      const pool: Card[] = [];
      for (let i = 0; i < p.upgrades.research; i++) {
        const card = G.decks[level].shift();
        if (card) pool.push(card);
        else break;
      }
      if (pool.length === 0) return 'DECK_EMPTY';
      G.researchPool = pool;
      G.researchLevel = level;
      G.phase = 'research';
      events.push({ type: 'RESEARCH_START', actorId: p.id, level, count: pool.length, extra: false });
      return null;
    }
    case 'RESOLVE_RESEARCH': {
      if (G.phase !== 'research') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      const lv = (G.researchLevel || 1) as CardLevel;
      const putBack = (): void => {
        const rest = G.researchPool;
        G.decks[lv].push(...rest);
        G.researchPool = [];
        G.researchLevel = null;
        G.phase = 'action';
      };
      if (action.mode === 'skip') {
        putBack();
        events.push({ type: 'RESOLVE_RESEARCH', actorId: p.id, mode: 'skip' });
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      if (!cardId) return 'MISSING_CARD_ID';
      const card = G.researchPool.find((x) => x.id === cardId);
      if (!card) return 'INVALID_RESEARCH_CARD';
      if (action.mode === 'build') {
        const idx = typeof action.optionIndex === 'number' ? action.optionIndex : 0;
        const err = doBuildCard(G, p, card, false, true, idx, events);
        if (err) return err;
      } else if (action.mode === 'file') {
        if (p.forbidden.includes('file')) return 'ARCHIVE_FORBIDDEN';
        if (p.filed.length >= p.upgrades.storage) return 'ARCHIVE_FULL';
        p.filed.push(card);
        events.push({ type: 'FILE_CARD', actorId: p.id, level: card.level, hidden: true });
        fireTrigger(G, p, { action: 'file' }, events);
      } else {
        return 'INVALID_MODE';
      }
      G.researchPool = G.researchPool.filter((x) => x.id !== card.id);
      putBack();
      G.researchIsExtra = false;
      events.push({ type: 'RESOLVE_RESEARCH', actorId: p.id, mode: action.mode });
      fireTrigger(G, p, { action: 'research' }, events);
      afterAction(G, p, events);
      return null;
    }
    case 'RESOLVE_EXTRA_FILE': {
      if (G.phase !== 'extra-file') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      if (p.filed.length >= p.upgrades.storage || p.forbidden.includes('file')) {
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      if (!cardId) {
        afterAction(G, p, events);
        return null;
      }
      const card = findInDisplay(G, cardId);
      if (!card) return 'CARD_NOT_IN_DISPLAY';
      removeFromDisplay(G, cardId);
      refillDisplay(G, card.level);
      p.filed.push(card);
      events.push({ type: 'EXTRA_FILE', actorId: p.id, level: card.level, hidden: true });
      fireTrigger(G, p, { action: 'file' }, events);
      afterAction(G, p, events);
      return null;
    }
    case 'START_EXTRA_RESEARCH': {
      if (G.phase !== 'extra-research') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      const level = action.level;
      if (!level || ![1, 2, 3].includes(level)) return 'INVALID_LEVEL';
      const pool: Card[] = [];
      for (let i = 0; i < p.upgrades.research; i++) {
        const card = G.decks[level].shift();
        if (card) pool.push(card);
        else break;
      }
      if (pool.length === 0) {
        afterAction(G, p, events);
        return null;
      }
      G.researchPool = pool;
      G.researchLevel = level;
      G.researchIsExtra = true;
      G.phase = 'research';
      events.push({ type: 'RESEARCH_START', actorId: p.id, level, count: pool.length, extra: true });
      return null;
    }
    case 'RESOLVE_EXTRA_PICK': {
      if (G.phase !== 'extra-pick') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      if (typeof action.index !== 'number') {
        // player may stop picking at any time ("up to twice")
        G.pendingPicks = 0;
        G.phase = 'action';
        afterAction(G, p, events);
        return null;
      }
      const index = action.index;
      if (index < 0 || index >= G.gemPool.length) return 'INVALID_GEM_INDEX';
      if (gemTotal(p) >= p.upgrades.gemLimit) {
        G.pendingPicks = 0;
        G.phase = 'action';
        afterAction(G, p, events);
        return null;
      }
      const color = G.gemPool[index];
      G.gemPool.splice(index, 1);
      G.gemPool.push(nextPick(G, GEM_COLORS));
      gainGem(G, p, color, 1, events);
      events.push({ type: 'EXTRA_PICK', actorId: p.id, color });
      fireTrigger(G, p, { action: 'pick', color }, events);
      G.pendingPicks -= 1;
      if (G.pendingPicks > 0 && gemTotal(p) < p.upgrades.gemLimit) {
        // stay in extra-pick
        return null;
      }
      G.pendingPicks = 0;
      G.phase = 'action';
      afterAction(G, p, events);
      return null;
    }
    case 'RESOLVE_FREE_BUILD': {
      if (G.phase !== 'free-build') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      if (!action.cardId) {
        G.phase = 'action';
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      const inDisplay = G.display[1].find((c) => c.id === cardId);
      const inArchive = p.filed.find((c) => c.id === cardId);
      const card = inDisplay || inArchive;
      if (!card || card.level !== 1) return 'CARD_NOT_BUILDABLE';
      G.phase = 'action';
      doFreeBuild(G, p, card, events);
      afterAction(G, p, events);
      return null;
    }
    case 'CHOOSE_COLOR': {
      if (G.phase !== 'choose-color') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      const color = action.color;
      if (!color || !GEM_COLORS.includes(color)) return 'INVALID_COLOR';
      gainGem(G, p, color, 1, events);
      G.pendingColors -= 1;
      events.push({ type: 'CHOOSE_COLOR', actorId: p.id, color });
      afterAction(G, p, events);
      return null;
    }
    case 'PASS': {
      if (G.phase !== 'action') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      events.push({ type: 'PASS', actorId: p.id });
      afterAction(G, p, events);
      return null;
    }
    case 'CANCEL_RESEARCH': {
      if (G.phase !== 'research') return 'ACTION_NOT_ALLOWED_IN_PHASE';
      G.decks[(G.researchLevel || 1) as CardLevel].push(...G.researchPool);
      G.researchPool = [];
      G.researchLevel = null;
      G.phase = 'action';
      G.researchIsExtra = false;
      events.push({ type: 'RESEARCH_CANCEL', actorId: p.id });
      fireTrigger(G, p, { action: 'research' }, events);
      afterAction(G, p, events);
      return null;
    }
    default:
      return 'INVALID_ACTION';
  }
}

function applyAction(state: GizmosState, playerId: string, action: GizmosAction): ApplyResult {
  if (state.phase === 'ended') return fail('GAME_OVER');
  const current = currentPlayer(state);
  if (current.id !== playerId) return fail('NOT_YOUR_TURN');
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') return fail('INVALID_ACTION');
  const next = structuredClone(state) as GizmosState;
  const p = next.players.find((x) => x.id === playerId) as GizmosPlayer;
  const events: GizmosEvent[] = [];
  const err = applyMove(next, p, action, events);
  if (err) return fail(err);
  return { valid: true, nextState: next, events };
}

/* ---------------------------------------------------------------- valid actions */

function getValidActions(state: GizmosState, playerId: string): ValidActionDescriptor<GizmosAction>[] {
  if (state.phase === 'ended') return [];
  const p = currentPlayer(state);
  if (p.id !== playerId) return [];
  const out: ValidActionDescriptor<GizmosAction>[] = [];
  const push = (type: string, action: GizmosAction): void => {
    out.push({ type, label: type, action });
  };

  if (state.phase === 'choose-color') {
    for (const color of GEM_COLORS) push('CHOOSE_COLOR', { type: 'CHOOSE_COLOR', color });
    return out;
  }
  if (state.phase === 'research') {
    for (const card of state.researchPool) {
      const opts = payOptions(state, p, card, false, true);
      opts.forEach((_, i) => push('RESOLVE_RESEARCH', { type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'build', optionIndex: i }));
      if (!p.forbidden.includes('file') && p.filed.length < p.upgrades.storage) {
        push('RESOLVE_RESEARCH', { type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'file' });
      }
    }
    push('RESOLVE_RESEARCH', { type: 'RESOLVE_RESEARCH', mode: 'skip' });
    push('CANCEL_RESEARCH', { type: 'CANCEL_RESEARCH' });
    return out;
  }
  if (state.phase === 'extra-pick') {
    if (gemTotal(p) < p.upgrades.gemLimit) {
      state.gemPool.forEach((_, i) => push('RESOLVE_EXTRA_PICK', { type: 'RESOLVE_EXTRA_PICK', index: i }));
    }
    push('RESOLVE_EXTRA_PICK', { type: 'RESOLVE_EXTRA_PICK' });
    return out;
  }
  if (state.phase === 'free-build') {
    for (const card of state.display[1]) push('RESOLVE_FREE_BUILD', { type: 'RESOLVE_FREE_BUILD', cardId: card.id });
    for (const card of p.filed) {
      if (card.level === 1) push('RESOLVE_FREE_BUILD', { type: 'RESOLVE_FREE_BUILD', cardId: card.id });
    }
    push('RESOLVE_FREE_BUILD', { type: 'RESOLVE_FREE_BUILD' });
    return out;
  }
  if (state.phase === 'extra-file') {
    const all = ([1, 2, 3] as CardLevel[]).flatMap((lv) => state.display[lv]);
    for (const card of all) push('RESOLVE_EXTRA_FILE', { type: 'RESOLVE_EXTRA_FILE', cardId: card.id });
    push('RESOLVE_EXTRA_FILE', { type: 'RESOLVE_EXTRA_FILE' });
    return out;
  }
  if (state.phase === 'extra-research') {
    const levels = ([1, 2, 3] as CardLevel[]).filter((lv) => state.decks[lv].length > 0);
    for (const lv of levels.length ? levels : ([1] as CardLevel[])) {
      push('START_EXTRA_RESEARCH', { type: 'START_EXTRA_RESEARCH', level: lv });
    }
    return out;
  }

  // action phase
  if (gemTotal(p) < p.upgrades.gemLimit) {
    state.gemPool.forEach((_, i) => push('PICK_GEM', { type: 'PICK_GEM', index: i }));
  }
  for (const lv of [1, 2, 3] as CardLevel[]) {
    for (const card of state.display[lv]) {
      payOptions(state, p, card).forEach((_, i) => push('BUILD_CARD', { type: 'BUILD_CARD', cardId: card.id, optionIndex: i }));
    }
  }
  for (const card of p.filed) {
    payOptions(state, p, card, true).forEach((_, i) => push('BUILD_CARD', { type: 'BUILD_CARD', cardId: card.id, optionIndex: i }));
  }
  if (!p.forbidden.includes('file') && p.filed.length < p.upgrades.storage) {
    for (const lv of [1, 2, 3] as CardLevel[]) {
      for (const card of state.display[lv]) push('FILE_CARD', { type: 'FILE_CARD', cardId: card.id });
    }
  }
  if (!p.forbidden.includes('research')) {
    for (const lv of [1, 2, 3] as CardLevel[]) {
      if (state.decks[lv].length > 0) push('START_RESEARCH', { type: 'START_RESEARCH', level: lv });
    }
  }
  push('PASS', { type: 'PASS' });
  return out;
}

/* ---------------------------------------------------------------- views & results */

function computeRankings(state: GizmosState): GizmosRanking[] {
  const rows = state.players.map((p) => {
    const score = totalPoints(p);
    const cardPoints = p.cards.reduce((s, c) => s + c.points, 0);
    return {
      playerId: p.id,
      rank: 0,
      score,
      details: {
        cards: p.cards.length,
        cardPoints,
        tokens: p.tokens,
        gems: gemTotal(p),
        seat: p.seat,
      },
    };
  });
  rows.sort(
    (a, b) =>
      b.score - a.score ||
      b.details.cards - a.details.cards ||
      b.details.gems - a.details.gems ||
      a.details.seat - b.details.seat,
  );
  let prev: { score: number; cards: number; gems: number; rank: number } | null = null;
  rows.forEach((row, i) => {
    if (prev && prev.score === row.score && prev.cards === row.details.cards && prev.gems === row.details.gems) {
      row.rank = prev.rank;
    } else {
      row.rank = i + 1;
    }
    prev = { score: row.score, cards: row.details.cards, gems: row.details.gems, rank: row.rank };
  });
  return rows;
}

function getPlayerView(state: GizmosState, viewerId: string | null): GizmosPlayerView {
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) || null : null;
  const current = state.phase === 'ended' ? null : currentPlayer(state);
  const isViewerCurrent = !!viewer && !!current && viewer.id === current.id;

  const players: GizmosViewPlayer[] = state.players.map((p) => {
    const isSelf = !!viewer && p.id === viewer.id;
    const filed: GizmosViewPlayer['filed'] = isSelf
      ? p.filed.map((c) => structuredClone(c))
      : p.filed.map((c) => ({ hidden: true as const, id: c.id, level: c.level }));
    return {
      id: p.id,
      name: p.name,
      seat: p.seat,
      gems: { ...p.gems },
      cards: p.cards.map((c) => structuredClone(c)),
      filed,
      filedCount: p.filed.length,
      upgrades: { ...p.upgrades },
      tokens: p.tokens,
      bonusPoints: p.bonusPoints,
      forbidden: p.forbidden.slice(),
      points: totalPoints(p),
      gemTotal: gemTotal(p),
    };
  });

  const researchPool: Card[] =
    isViewerCurrent && state.phase === 'research' ? state.researchPool.map((c) => structuredClone(c)) : [];

  const buildOptions: Record<string, PayOption[]> = {};
  if (viewer) {
    const addOpts = (card: Card, fromArchive: boolean, fromResearch: boolean): void => {
      if (buildOptions[card.id]) return;
      const opts = payOptions(state, viewer, card, fromArchive, fromResearch);
      if (opts.length) buildOptions[card.id] = opts.map((o) => ({ spend: { ...o.spend }, converters: o.converters.slice() }));
    };
    for (const lv of [1, 2, 3] as CardLevel[]) {
      for (const card of state.display[lv]) addOpts(card, false, false);
    }
    for (const card of viewer.filed) addOpts(card, true, false);
    if (isViewerCurrent && state.phase === 'research') {
      for (const card of state.researchPool) addOpts(card, false, true);
    }
  }

  return {
    gameId: GAME_ID,
    config: { ...state.config },
    phase: state.phase,
    turn: state.turn,
    currentId: current ? current.id : null,
    currentSeat: state.current,
    endBy: state.endBy === null ? null : state.players[state.endBy]?.id ?? null,
    remainingTurns: state.remainingTurns,
    gemPool: state.gemPool.slice(),
    display: {
      1: state.display[1].map((c) => structuredClone(c)),
      2: state.display[2].map((c) => structuredClone(c)),
      3: state.display[3].map((c) => structuredClone(c)),
    },
    deckCounts: {
      1: state.decks[1].length,
      2: state.decks[2].length,
      3: state.decks[3].length,
    },
    researchLevel: state.researchLevel,
    researchPool,
    researchIsExtra: state.researchIsExtra,
    pendingColors: isViewerCurrent ? state.pendingColors : 0,
    pendingPicks: isViewerCurrent ? state.pendingPicks : 0,
    pendingExtraCount: isViewerCurrent ? state.pendingExtra.length : 0,
    triggered: state.triggered.slice(),
    players,
    viewerId,
    buildOptions,
    rankings: state.phase === 'ended' ? computeRankings(state) : undefined,
  };
}

function getTurnInfo(state: GizmosState) {
  return {
    round: state.turn,
    phase: state.phase as GizmosPhase,
    activePlayerIds: state.phase === 'ended' ? [] : [currentPlayer(state).id],
  };
}

function checkGameEnd(state: GizmosState) {
  if (state.phase !== 'ended') return { ended: false };
  return { ended: true, rankings: computeRankings(state) };
}

function pickBotAction(state: GizmosState, playerId: string): GizmosAction {
  const p = currentPlayer(state);
  if (p.id !== playerId) throw new Error('not bot turn');
  const difficulty = state.config && state.config.difficulty ? state.config.difficulty : 'normal';
  return chooseBotAction(state, difficulty);
}

const meta = {
  id: GAME_ID,
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  defaultSkinId: DEFAULT_SKIN_ID,
  defaultConfig: { ...DEFAULT_CONFIG },
  configOptions: {
    turnTimeoutSeconds: VALID_TIMEOUTS,
    difficulty: VALID_DIFFICULTIES,
  },
};

export const gizmosCorePlugin: GamePlugin<GizmosState, GizmosAction, GizmosConfig, GizmosPlayerView> = {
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

export const gizmosCoreInternals = {
  computeRankings,
  payOptions,
  effectiveCost,
  totalPoints,
  basePoints,
  gemTotal,
  cardById,
  chooseBotAction,
  DISPLAY_SIZE,
};
