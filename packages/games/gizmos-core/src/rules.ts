import { GEM_COLORS, type Card, type GemColor, type Trigger } from './cards';
import type { GizmosPlayer, GizmosState, PayOption, TriggerEvent } from './types';

export function emptyGems(): Record<GemColor, number> {
  return { red: 0, yellow: 0, blue: 0, black: 0 };
}

export function gemTotal(p: GizmosPlayer): number {
  return GEM_COLORS.reduce((s, c) => s + p.gems[c], 0);
}

export function basePoints(p: GizmosPlayer): number {
  return p.cards.reduce((s, c) => s + c.points, 0) + p.bonusPoints;
}

export function totalPoints(p: GizmosPlayer): number {
  let score = basePoints(p);
  for (const c of p.cards) {
    if (c.effect.kind === 'scorePerGem') score += gemTotal(p);
    if (c.effect.kind === 'scorePerToken') score += p.tokens;
  }
  return score;
}

/** Next deterministic [0,1) value; mutates the rng state stored in the game state. */
export function nextRandom(G: { rngState: number }): number {
  G.rngState = (G.rngState + 0x6d2b79f5) | 0;
  let t = G.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(G: { rngState: number }, max: number): number {
  return Math.floor(nextRandom(G) * max);
}

export function nextPick<T>(G: { rngState: number }, arr: readonly T[]): T {
  return arr[Math.min(arr.length - 1, nextInt(G, arr.length))];
}

/** Cost after discounts */
export function effectiveCost(
  p: GizmosPlayer,
  card: Card,
  fromArchive: boolean,
  fromResearch: boolean,
): number {
  let cost = card.cost.amount;
  for (const c of p.cards) {
    if (c.effect.kind !== 'discount') continue;
    if (c.effect.scope === 'level2' && card.level === 2) cost -= c.effect.amount;
    if (c.effect.scope === 'archive' && fromArchive) cost -= c.effect.amount;
    if (c.effect.scope === 'research' && fromResearch) cost -= c.effect.amount;
  }
  return Math.max(0, cost);
}

const MAX_PAY_OPTIONS = 48;
const MAX_PAY_STATES = 30000;

/**
 * All feasible payment options (direct payment + converter-based payment).
 *
 * Official rules: spend exactly `cost` energy of the card's energy type (or, for a Generic
 * Gizmo, any combination of exactly `cost` energy). Active Converter Gizmos may be applied
 * (each at most once per turn; the "up to 2" converters twice per payment) in any order:
 *   - 1 [color] → 1 any energy            (to 'any', produce 1)
 *   - up to 2 [color] → 1 any each        (to 'any', produce 1, maxUses 2)
 *   - 1 [color] → 2 [same color]          (to 'same', produce 2)
 *   - 1 any → 1 any, 1 [c1 or c2] → 1 any (from 'any' / from colors[])
 */
export function payOptions(
  G: GizmosState,
  p: GizmosPlayer,
  card: Card,
  fromArchive = false,
  fromResearch = false,
): PayOption[] {
  const cost = effectiveCost(p, card, fromArchive, fromResearch);
  const generic = card.cost.color === 'any';
  const target = card.cost.color as GemColor | 'any';
  const out: PayOption[] = [];
  if (cost <= 0) return [{ spend: {}, converters: [] }];

  const convs = p.cards.filter(
    (c) => c.effect.kind === 'convert' && !G.triggered.includes(c.id),
  );
  const convEffects = convs.map((c) => c.effect);
  // colors that later converters (index > i) can consume — used to prune pointless productions
  const usefulAfter: GemColor[][] = [];
  for (let i = 0; i <= convs.length; i++) {
    const s = new Set<GemColor>();
    if (target !== 'any') s.add(target);
    for (let j = i; j < convs.length; j++) {
      const e = convEffects[j];
      if (e.kind !== 'convert') continue;
      if (e.from === 'any') for (const c of GEM_COLORS) s.add(c);
      else if (Array.isArray(e.from)) for (const c of e.from) s.add(c);
      else s.add(e.from);
    }
    usefulAfter.push([...s]);
  }

  const seen = new Set<string>();
  const emit = (spent: number[], uses: string[]): void => {
    if (out.length >= MAX_PAY_OPTIONS) return;
    const spend: Partial<Record<GemColor, number>> = {};
    let key = '';
    for (let i = 0; i < 4; i++) {
      const n = spent[i];
      if (n > p.gems[GEM_COLORS[i]]) return;
      if (n > 0) {
        spend[GEM_COLORS[i]] = n;
        key += `${GEM_COLORS[i]}${n},`;
      }
    }
    const uk = [...uses].sort().join(',');
    key += '|' + uk;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ spend, converters: [...uses] });
  };

  const visited = new Set<string>();
  let states = 0;

  const dfs = (idx: number, avail: number[], power: number[], spent: number[], uses: string[]): void => {
    if (out.length >= MAX_PAY_OPTIONS || states > MAX_PAY_STATES) return;
    if (idx === convs.length) {
      // finalize with normal (non-converted) energy from hand
      if (generic) {
        const total = power[0] + power[1] + power[2] + power[3];
        if (total > cost) return;
        let need = cost - total;
        const spent2 = spent.slice();
        const avail2 = avail.slice();
        // spend the most abundant colors first (canonical choice)
        while (need > 0) {
          let best = -1;
          for (let c = 0; c < 4; c++) if (avail2[c] > 0 && (best < 0 || avail2[c] > avail2[best])) best = c;
          if (best < 0) return;
          avail2[best] -= 1;
          spent2[best] += 1;
          need -= 1;
        }
        emit(spent2, uses);
        return;
      }
      const t = GEM_COLORS.indexOf(target as GemColor);
      for (let c = 0; c < 4; c++) if (c !== t && power[c] > 0) return;
      if (power[t] > cost) return;
      const need = cost - power[t];
      if (avail[t] < need) return;
      const spent2 = spent.slice();
      spent2[t] += need;
      emit(spent2, uses);
      return;
    }
    const key = `${idx}|${avail.join('')}|${power.join('')}`;
    if (visited.has(key)) return;
    visited.add(key);
    states += 1;

    const e = convEffects[idx];
    const id = convs[idx].id;
    // option 1: skip this converter
    dfs(idx + 1, avail, power, spent, uses);
    if (e.kind !== 'convert') return;

    let sources: GemColor[];
    if (e.from === 'any') sources = GEM_COLORS;
    else if (Array.isArray(e.from)) sources = e.from;
    else sources = [e.from];

    let maxUses = Math.max(1, e.maxUses);
    // cap uses by available energy of the allowed source colors and by cost
    let fuel = 0;
    for (const sc of sources) {
      const si = GEM_COLORS.indexOf(sc);
      fuel += avail[si] + power[si];
    }
    maxUses = Math.min(maxUses, fuel, cost);

    const applyMore = (used: number, av: number[], pw: number[], sp: number[], us: string[]): void => {
      if (used >= maxUses) return;
      for (const sc of sources) {
        const si = GEM_COLORS.indexOf(sc);
        if (av[si] + pw[si] <= 0) continue;
        const targets: GemColor[] = e.to === 'same' ? [sc] : usefulAfter[idx + 1];
        for (const tc of targets) {
          const ti = GEM_COLORS.indexOf(tc);
          const av2 = av.slice();
          const pw2 = pw.slice();
          const sp2 = sp.slice();
          // consume one source energy: produced energy first, then hand
          if (pw2[si] > 0) pw2[si] -= 1;
          else {
            av2[si] -= 1;
            sp2[si] += 1;
          }
          pw2[ti] += e.produce;
          // prune: never accumulate more energy of a color than the card total cost
          if (pw2[ti] > cost) continue;
          let total = 0;
          for (let c = 0; c < 4; c++) total += pw2[c];
          if (total > cost + 4) continue;
          const us2 = [...us, id];
          dfs(idx + 1, av2, pw2, sp2, us2);
          applyMore(used + 1, av2, pw2, sp2, us2);
        }
      }
    };
    applyMore(0, avail, power, spent, uses);
  };

  dfs(0, [p.gems.red, p.gems.yellow, p.gems.blue, p.gems.black], [0, 0, 0, 0], [0, 0, 0, 0], []);
  return out;
}

export function payTotal(option: PayOption): number {
  return Object.values(option.spend).reduce((s, n) => s + (n ?? 0), 0);
}

export function matchesTrigger(t: Trigger, ev: TriggerEvent): boolean {
  if (t.action !== ev.action) return false;
  const c = t.condition;
  if (!c) return true;
  switch (c.kind) {
    case 'color':
      return ev.color === c.color || ev.generic === true;
    case 'anyOf':
      return (!!ev.color && c.colors.includes(ev.color)) || ev.generic === true;
    case 'level':
      return ev.level === c.level;
    case 'fromArchive':
      return ev.fromArchive === true;
    default:
      return false;
  }
}

export function findInDisplay(G: GizmosState, cardId: string): Card | null {
  for (const level of [1, 2, 3] as const) {
    const found = G.display[level].find((c) => c.id === cardId);
    if (found) return found;
  }
  return null;
}

export function removeFromDisplay(G: GizmosState, cardId: string): void {
  for (const level of [1, 2, 3] as const) {
    const idx = G.display[level].findIndex((c) => c.id === cardId);
    if (idx >= 0) {
      G.display[level].splice(idx, 1);
      return;
    }
  }
}

export function currentPlayer(G: GizmosState): GizmosPlayer {
  return G.players[G.current];
}
