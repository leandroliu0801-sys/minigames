import {
  BONUS_RESOURCE_IDS,
  RESOURCE_IDS,
  type BonusResourceId,
  type ResourceId,
  type TierId,
} from '@boardgame/shared';
import type { GemsCardDef, GemsPlayerView } from '@boardgame/gems-core';
import type { ThemeApi } from '../../../theme/ThemeContext';

export const TIER_ORDER: TierId[] = ['tier_3', 'tier_2', 'tier_1'];
export const TIER_NO: Record<TierId, number> = { tier_1: 1, tier_2: 2, tier_3: 3 };
export const BASE_RES: BonusResourceId[] = BONUS_RESOURCE_IDS;
export const ALL_RES: ResourceId[] = RESOURCE_IDS;

export type ViewPlayer = GemsPlayerView['players'][number];

export function totalRes(res: Partial<Record<ResourceId, number>>): number {
  return RESOURCE_IDS.reduce((s, id) => s + (res[id] ?? 0), 0);
}

export const ERROR_TEXT: Record<string, string> = {
  INVALID_PICK_DUPLICATE: '不能重复选择同一种资源',
  BANK_EMPTY: '这种资源已经被拿光啦',
  MUST_TAKE_THREE: '资源充足时，要拿 3 种不同资源',
  MUST_TAKE_ALL_AVAILABLE: '柜里只剩几种资源，要全部拿取',
  RESERVED_FULL: '预留位已经满啦（3/3）',
  NO_CARD: '这里已经没有卡牌啦',
  DECK_EMPTY: '牌堆已经空啦',
  NOT_ENOUGH_RESOURCES: '资源不足，再去收集一点吧',
  NOT_RESERVED: '你没有预留这张卡牌',
  DISCARD_COUNT_MISMATCH: '要恰好归还多余的资源',
  PATRON_NOT_ELIGIBLE: '当前不满足这位的要求',
  PATRON_NOT_FOUND: '这位已经不在了',
  ACTION_NOT_ALLOWED_IN_PHASE: '现在不能进行这个操作',
  NOT_YOUR_TURN: '还没轮到你哦',
  VERSION_CONFLICT: '状态已更新，请重试',
  DUPLICATE_ACTION: '操作重复，请稍候',
  GAME_ALREADY_ENDED: '对局已经结束啦',
  GAME_NOT_ACTIVE: '对局未在进行中',
  INVALID_ACTION: '操作无效',
};

export interface SelectionInfo {
  total: number;
  legal: boolean;
  hint: string;
  picked: BonusResourceId[];
}

export function selectionInfo(
  g: GemsPlayerView,
  sel: Partial<Record<BonusResourceId, number>>,
  theme: ThemeApi,
): SelectionInfo {
  const picked = BONUS_RESOURCE_IDS.filter((id) => (sel[id] ?? 0) > 0);
  const total = picked.reduce((s, id) => s + (sel[id] ?? 0), 0);
  if (!total) return { total: 0, legal: false, hint: '', picked: [] };
  const bankName = theme.manifest.vocabulary.terms.bank;
  if (picked.length === 1 && sel[picked[0]] === 2) {
    const ok = g.bank[picked[0]] >= 4;
    return {
      total,
      legal: ok,
      hint: ok ? '' : `${theme.resLabel(picked[0])} ${bankName}只剩 ${g.bank[picked[0]]} 份`,
      picked,
    };
  }
  if (picked.some((id) => (sel[id] ?? 0) > 1)) {
    return { total, legal: false, hint: '同一种最多拿 2 份，不能再混搭其他资源', picked };
  }
  const avail = BONUS_RESOURCE_IDS.filter((id) => g.bank[id] > 0);
  if (avail.length >= 3) {
    return {
      total,
      legal: picked.length === 3,
      hint: picked.length === 3 ? '' : `再选 ${3 - picked.length} 种不同资源`,
      picked,
    };
  }
  const all = picked.length === avail.length && avail.every((id) => picked.includes(id));
  return {
    total,
    legal: all,
    hint: all ? '' : `${bankName}只剩 ${avail.length} 种，要全部选上`,
    picked,
  };
}

export function findOnBoard(
  g: GemsPlayerView,
  cardId: string,
): { card: GemsCardDef; tier: TierId; index: number } | null {
  for (const tier of TIER_ORDER) {
    const row = g.boardCards[tier] ?? [];
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c && c.id === cardId) return { card: c, tier, index: i };
    }
  }
  return null;
}

export function visibleReserved(p: ViewPlayer): Array<{ card: GemsCardDef; fromDeck: boolean }> {
  const out: Array<{ card: GemsCardDef; fromDeck: boolean }> = [];
  for (const r of p.reservedCards) {
    if ('card' in r && r.card) out.push({ card: r.card, fromDeck: r.fromDeck });
  }
  return out;
}
