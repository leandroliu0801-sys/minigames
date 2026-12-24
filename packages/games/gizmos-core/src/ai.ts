/**
 * gizmos_core AI — three difficulty tiers (rules v3, same evaluation model as the original duel build).
 *
 * Principles:
 *  1. No cheating: reads public information only (display, own panel, opponent boards), never deck order.
 *  2. Difficulty is layered by strategy quality, not by deliberate blunders.
 *       easy   = only looks at card points + high noise + no research / archive
 *       normal = full board evaluation + low noise + uses research / archive
 *       hard   = full evaluation + denial + synergy + zero noise
 *  3. Evaluates "score" and "engine strength" separately for tuning.
 */
import { GEM_COLORS, type Card, type CardLevel, type Effect, type GemColor } from './cards';
import { gemTotal, payOptions, totalPoints } from './rules';
import type { Difficulty, GizmosAction, GizmosPlayer, GizmosState } from './types';

interface Params {
  noise: number;
  denial: boolean;
  naive: boolean;
  advanced: boolean;
  synergy?: boolean;
  rubberBand?: boolean;
}

interface Candidate {
  action: GizmosAction;
  score: number;
  kind: 'build' | 'pick' | 'file' | 'research' | 'resolve' | 'pass';
}

function effectValue(p: GizmosPlayer, e: Effect | undefined): number {
  if (!e) return 0;
  switch (e.kind) {
    case 'randomGem': {
      const room = p.upgrades.gemLimit - gemTotal(p);
      return Math.min(e.amount, Math.max(0, room)) * 1.1;
    }
    case 'points':
      return e.amount * 1.6;
    case 'upgrades': {
      let v = 0;
      for (const u of e.list) {
        if (u.stat === 'gemLimit') v += u.amount * 0.5;
        else if (u.stat === 'research') v += u.amount * 1.4;
        else v += u.amount * 1.0;
      }
      return v;
    }
    case 'extraAction':
      return e.times * 1.6;
    case 'freeBuild':
      return 1.6;
    case 'discount':
      return 1.1;
    case 'convert':
      return 1.2;
    case 'scorePerGem':
      return 1.3 + gemTotal(p) * 0.12;
    case 'scorePerToken':
      return 0.9 + p.tokens * 0.12;
    case 'forbid':
      return -3.5;
    default:
      return 0;
  }
}

export function cardValue(_G: GizmosState, p: GizmosPlayer, card: Card): number {
  let v = card.points * 1.7;
  if (card.trigger.action === 'onBuild') {
    v += effectValue(p, card.effect);
  } else {
    const remaining = Math.max(1, 18 - p.cards.length);
    v += effectValue(p, card.effect) * Math.min(remaining, 9) * 0.5;
  }
  return v;
}

function costOf(card: Card): number {
  return card.cost.amount;
}

function canPay(G: GizmosState, p: GizmosPlayer, card: Card): boolean {
  return payOptions(G, p, card).length > 0;
}

function deficit(p: GizmosPlayer, card: Card): number {
  if (card.cost.color === 'any') return Math.max(0, card.cost.amount - gemTotal(p));
  return Math.max(0, card.cost.amount - p.gems[card.cost.color]);
}

function allDisplay(G: GizmosState): Card[] {
  return ([1, 2, 3] as CardLevel[]).flatMap((lv) => G.display[lv]);
}

function opponentsOf(G: GizmosState): GizmosPlayer[] {
  return G.players.filter((_, i) => i !== G.current);
}

/** How much would this gem help me complete a card? */
function gemValue(G: GizmosState, p: GizmosPlayer, color: GemColor): number {
  let best = 0.45;
  for (const card of allDisplay(G)) {
    if (card.cost.color !== color && card.cost.color !== 'any') continue;
    if (canPay(G, p, card)) continue;
    const d = deficit(p, card);
    if (d === 1) best = Math.max(best, cardValue(G, p, card) * 0.6);
    else if (d === 2) best = Math.max(best, cardValue(G, p, card) * 0.3);
  }
  const room = p.upgrades.gemLimit - gemTotal(p);
  if (room <= 0) return 0;
  if (room === 1) best *= 0.35;
  else if (room === 2) best *= 0.7;
  return best;
}

/** How much does denying this card to an opponent matter? */
function denialValue(G: GizmosState, card: Card): number {
  let v = 0;
  for (const opp of opponentsOf(G)) {
    if (!canPay(G, opp, card)) continue;
    v = Math.max(v, cardValue(G, opp, card) * 0.45);
  }
  return v;
}

function researchValue(G: GizmosState, p: GizmosPlayer, level: CardLevel, hard: boolean): number {
  const deckSize = G.decks[level].length;
  if (deckSize === 0) return -10;
  const n = Math.min(p.upgrades.research, deckSize);
  const shown = G.display[level];
  if (shown.length > 0) {
    const affordable = shown.filter((c) => canPay(G, p, c)).length;
    if (affordable === 0) return 0.15;
    if (affordable <= 1 && p.cards.length < 3) return 0.5;
  }
  return 0.7 + Math.min(n, 6) * 0.3 + (hard ? 0.4 : 0);
}

function synergyValue(p: GizmosPlayer, card: Card): number {
  const action = card.trigger.action;
  if (action === 'onBuild') return 0;
  const counts: Record<string, number> = { pick: 0, build: 0, file: 0, research: 0 };
  for (const c of p.cards) {
    if (c.trigger.action !== 'onBuild') counts[c.trigger.action] += 1;
  }
  const min = Math.min(...Object.values(counts));
  return counts[action] === min ? 1.8 : 0;
}

function buildCandidates(G: GizmosState, p: GizmosPlayer, opts: { denial: boolean; synergy: boolean }): Candidate[] {
  const out: Candidate[] = [];
  for (const card of allDisplay(G)) {
    const options = payOptions(G, p, card);
    if (!options.length) continue;
    let score = cardValue(G, p, card) - costOf(card) * 0.12;
    if (p.cards.length < 4) score += 0.9;
    if (opts.synergy) score += synergyValue(p, card);
    if (opts.denial) score += Math.min(denialValue(G, card), cardValue(G, p, card) * 0.5);
    // Prefer payment plans that preserve gems (converters) when available.
    let bestIdx = 0;
    let bestLeft = -1;
    options.forEach((o, i) => {
      const left = GEM_COLORS.reduce((s, c) => s + p.gems[c] - (o.spend[c] ?? 0), 0);
      if (left > bestLeft) {
        bestLeft = left;
        bestIdx = i;
      }
    });
    out.push({ action: { type: 'BUILD_CARD', cardId: card.id, optionIndex: bestIdx }, score, kind: 'build' });
  }
  return out;
}

function pickCandidates(G: GizmosState, p: GizmosPlayer): Candidate[] {
  // Official rule: a player at the Energy Storage Limit cannot Pick any more Energy.
  if (gemTotal(p) >= p.upgrades.gemLimit) return [];
  return G.gemPool.map((color, i) => ({
    action: { type: 'PICK_GEM', index: i } as GizmosAction,
    score: gemValue(G, p, color),
    kind: 'pick' as const,
  }));
}

function fileCandidates(G: GizmosState, p: GizmosPlayer): Candidate[] {
  if (p.forbidden.includes('file')) return [];
  if (p.filed.length >= p.upgrades.storage) return [];
  return allDisplay(G).map((card) => ({
    action: { type: 'FILE_CARD', cardId: card.id } as GizmosAction,
    score: cardValue(G, p, card) * 0.62 - costOf(card) * 0.05,
    kind: 'file' as const,
  }));
}

function researchCandidates(G: GizmosState, p: GizmosPlayer, hard: boolean): Candidate[] {
  if (p.forbidden.includes('research')) return [];
  return ([1, 2, 3] as CardLevel[])
    .filter((level) => G.decks[level].length > 0)
    .map((level) => ({
      action: { type: 'START_RESEARCH', level } as GizmosAction,
      score: researchValue(G, p, level, hard),
      kind: 'research' as const,
    }));
}

function chooseResearch(G: GizmosState, p: GizmosPlayer, hard: boolean): GizmosAction {
  let best: { card: Card; score: number } | null = null;
  for (const card of G.researchPool) {
    const options = payOptions(G, p, card, false, true);
    if (!options.length) continue;
    const score = cardValue(G, p, card) + (hard ? denialValue(G, card) : 0);
    if (!best || score > best.score) best = { card, score };
  }
  if (best) return { type: 'RESOLVE_RESEARCH', cardId: best.card.id, mode: 'build', optionIndex: 0 };
  if (!p.forbidden.includes('file') && p.filed.length < p.upgrades.storage && G.researchPool.length > 0) {
    const top = [...G.researchPool].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return { type: 'RESOLVE_RESEARCH', cardId: top.id, mode: 'file' };
  }
  return { type: 'CANCEL_RESEARCH' };
}

function stateNoise(state: GizmosState, tag: string): number {
  let h = 2166136261;
  const s = `${state.turn}|${state.current}|${state.players[state.current].cards.length}|${state.gemPool.join('')}|${tag}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function scoreAll(G: GizmosState, p: GizmosPlayer, params: Params): Candidate[] {
  if (params.naive) {
    const out: Candidate[] = [];
    for (const card of allDisplay(G)) {
      if (!canPay(G, p, card)) continue;
      out.push({
        action: { type: 'BUILD_CARD', cardId: card.id, optionIndex: 0 },
        score: card.points * 2 + card.level * 0.5,
        kind: 'build',
      });
    }
    if (gemTotal(p) < p.upgrades.gemLimit) {
      for (let i = 0; i < G.gemPool.length; i++) {
        out.push({ action: { type: 'PICK_GEM', index: i }, score: 0.4, kind: 'pick' });
      }
    }
    if (!out.length) out.push({ action: { type: 'PASS' }, score: -1, kind: 'pass' });
    return out;
  }
  const cands: Candidate[] = [
    ...buildCandidates(G, p, { denial: params.denial, synergy: !!params.synergy }),
    ...pickCandidates(G, p),
  ];
  if (params.advanced) {
    cands.push(...fileCandidates(G, p));
    cands.push(...researchCandidates(G, p, params.denial));
  }
  if (!cands.length) cands.push({ action: { type: 'PASS' }, score: -1, kind: 'pass' });
  return cands;
}

function pickBest(cands: Candidate[], noise: number, roll: number, roll2: number): Candidate | null {
  if (!cands.length) return null;
  if (roll < noise) {
    return cands[Math.floor(roll2 * cands.length)];
  }
  return [...cands].sort((a, b) => b.score - a.score)[0];
}

function paramsFor(difficulty: Difficulty): Params {
  if (difficulty === 'easy') return { noise: 0.38, denial: false, naive: true, advanced: false };
  if (difficulty === 'normal') return { noise: 0.12, denial: false, naive: false, advanced: true };
  return { noise: 0, denial: true, naive: false, advanced: true, synergy: true, rubberBand: false };
}

/** Pick one legal action for the bot controlling `state.current` (throws if the game is over). */
export function chooseBotAction(state: GizmosState, difficulty: Difficulty = 'normal'): GizmosAction {
  const G = state;
  const params = paramsFor(difficulty);
  const p = G.players[G.current];
  const hard = params.denial;

  if (G.phase === 'ended') throw new Error('game over');
  if (G.phase === 'research') return chooseResearch(G, p, hard);
  if (G.phase === 'extra-file') {
    if (p.forbidden.includes('file') || p.filed.length >= p.upgrades.storage) return { type: 'RESOLVE_EXTRA_FILE' };
    const best = [...allDisplay(G)].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return best ? { type: 'RESOLVE_EXTRA_FILE', cardId: best.id } : { type: 'RESOLVE_EXTRA_FILE' };
  }
  if (G.phase === 'extra-research') {
    const lv = ([1, 2, 3] as CardLevel[]).find((l) => G.decks[l].length > 0) || 1;
    return { type: 'START_EXTRA_RESEARCH', level: lv };
  }
  if (G.phase === 'extra-pick') {
    if (gemTotal(p) >= p.upgrades.gemLimit || G.gemPool.length === 0) return { type: 'RESOLVE_EXTRA_PICK' };
    let bestIdx = 0;
    let bestScore = -1;
    G.gemPool.forEach((color, i) => {
      const sc = gemValue(G, p, color);
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = i;
      }
    });
    return { type: 'RESOLVE_EXTRA_PICK', index: bestIdx };
  }
  if (G.phase === 'free-build') {
    const options: Card[] = [...G.display[1], ...p.filed.filter((c) => c.level === 1)];
    if (!options.length) return { type: 'RESOLVE_FREE_BUILD' };
    const best = [...options].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return { type: 'RESOLVE_FREE_BUILD', cardId: best.id };
  }
  if (G.phase === 'choose-color') {
    const color = GEM_COLORS.reduce((a, b) => (p.gems[a] <= p.gems[b] ? a : b));
    return { type: 'CHOOSE_COLOR', color };
  }

  const cands = scoreAll(G, p, params);
  const r1 = stateNoise(G, difficulty);
  const r2 = stateNoise(G, `${difficulty}-b`);
  if (params.rubberBand) {
    const my = totalPoints(p);
    const opp = Math.max(...opponentsOf(G).map((o) => totalPoints(o)));
    if (my - opp >= 10 && cands.length > 1) {
      const sorted = [...cands].sort((a, b) => a.score - b.score);
      const band = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.4)));
      return band[Math.floor(r2 * band.length)].action;
    }
  }
  const best = pickBest(cands, params.noise, r1, r2);
  if (!best) return { type: 'PASS' };
  return best.action;
}
