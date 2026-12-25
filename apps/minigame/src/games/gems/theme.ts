/**
 * S5 · gems 分包的主题适配层（只消费构建期生成的数据与主题 tokens）
 *
 * 数据来源：src/generated/gems-theme-data.ts（由 tools/theme-pipeline.mjs 从两套主题的 packs/gems_core.json 生成）。
 * 这里复刻 H5 apps/web/src/theme/ThemeContext.tsx 的 buildApi / formatEvent 口径：
 *   t / resLabel / resShort / tierName / cardName / patronName / resIcon / resChip / cardArt / cardBack / patronPortrait，
 *   以及把日志事件按 logTemplates 渲染成「文本 + 内联资源图标」片段（播报条 / 对局记录用）。
 */
import type { BonusResourceId, ResourceId, TierId } from '@boardgame/shared';
import type { GemsCardDef } from '@boardgame/gems-core';
import { GEMS_THEME_DATA, GEMS_THEME_ORDER, type GemsResColor, type GemsThemeData } from '../../generated/gems-theme-data.ts';

export const BONUS_RES: BonusResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'];
export const ALL_RES: ResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];
export const TIER_ORDER: TierId[] = ['tier_3', 'tier_2', 'tier_1'];
export const TIER_NO: Record<TierId, number> = { tier_1: 1, tier_2: 2, tier_3: 3 };
const TIER_INDEX: Record<TierId, 0 | 1 | 2> = { tier_1: 0, tier_2: 1, tier_3: 2 };

const FALLBACK_RES_COLOR: Record<string, GemsResColor> = {
  res_1: { main: '#FFE9C7', soft: '#FFF6E6' },
  res_2: { main: '#8E9BFF', soft: '#E6E9FF' },
  res_3: { main: '#9BD48A', soft: '#E8F6E2' },
  res_4: { main: '#FF7A93', soft: '#FFE4EA' },
  res_5: { main: '#9C6B4E', soft: '#F0E2D8' },
  wild: { main: '#FFC857', soft: '#FFF3D1' },
};

export type RawLogPart = { kind: 'text'; text: string } | { kind: 'icon'; res: ResourceId };

export type LogCtx = {
  playerName: (pid: string) => string;
  cardById: (id: string) => GemsCardDef | undefined;
};

export function fillTemplate(tpl: string, params?: Record<string, string | number>): string {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}

export function totalRes(res: Partial<Record<ResourceId, number>>): number {
  return ALL_RES.reduce((s, id) => s + (res[id] ?? 0), 0);
}

/** 一个主题下 gems 的词汇 / 资产 / 日志模板 API（对应 H5 的 ThemeApi 子集） */
export class GemsTheme {
  readonly themeId: string;
  readonly data: GemsThemeData;
  /** 当前主题已加载的图片（由渲染器注入：dist 相对路径 → Image） */
  images: Record<string, any> = {};

  constructor(themeId: string) {
    const id = GEMS_THEME_DATA[themeId] ? themeId : GEMS_THEME_ORDER[0];
    this.themeId = id;
    this.data = GEMS_THEME_DATA[id];
  }

  get assets(): Record<string, any> {
    return this.data.assets || {};
  }

  t(key: string, params?: Record<string, string | number>): string {
    const tpl = this.data.ui[key];
    if (tpl === undefined) return key;
    return fillTemplate(tpl, params);
  }

  resLabel(id: string): string {
    return this.data.resources[id]?.label ?? id;
  }

  resShort(id: string): string {
    return this.data.resources[id]?.short ?? this.resLabel(id);
  }

  tierName(tier: TierId): string {
    return this.data.tiers[TIER_INDEX[tier]] ?? tier;
  }

  cardName(card: { id: string; tier: TierId; bonus: BonusResourceId }): string {
    return fillTemplate(this.data.cardNamePattern || '{tier}·{resource}', {
      tier: this.tierName(card.tier),
      resource: this.resLabel(card.bonus),
    });
  }

  patronName(patronId: string): string {
    return this.data.patronNames[patronId] ?? this.data.patronTitle ?? '';
  }

  /** 单机对局里的 AI 对手昵称（来自主题词表 vocabulary.botNames） */
  get botNames(): string[] {
    return Array.isArray(this.data.botNames) && this.data.botNames.length ? this.data.botNames : [];
  }

  /** 局内聊天：AI 对手的短句（来自主题词表 vocabulary.botChat，用于模拟对方发言弹幕） */
  get botChatLines(): string[] {
    return Array.isArray(this.data.botChat) ? this.data.botChat.filter((x) => typeof x === 'string' && x) : [];
  }

  /** 引擎错误码 → 当前主题词表里的玩家可读提示（缺少该 key 时回退通用无效操作文案） */
  errText(code: string): string {
    const key = `game.err.${code}`;
    const own = this.data.ui[key];
    if (own !== undefined) return own;
    const fallback = this.data.ui['game.err.INVALID_ACTION'];
    return fallback !== undefined ? fallback : code;
  }

  get scoreUnit(): string {
    return this.data.scoreUnit || '';
  }

  resColor(id: string): GemsResColor {
    return this.data.resColors[id] || FALLBACK_RES_COLOR[id] || FALLBACK_RES_COLOR.res_1;
  }

  /* ---------- 资产路径（dist 相对路径，指向分包内物化后的 PNG/JPG） ---------- */

  asset(path: string): string {
    return path || '';
  }

  resIcon(id: string): string {
    return this.asset(this.assets.resourceIcons?.[id] || this.assets.resourceIcons?.res_1 || '');
  }

  resChip(id: string): string {
    return this.asset(this.assets.resourceChips?.[id] || this.assets.resourceIcons?.[id] || this.assets.resourceIcons?.res_1 || '');
  }

  cardArt(card: { id: string; tier: TierId; bonus: BonusResourceId }): string {
    const a = this.assets;
    return this.asset(
      a.cardArtByCard?.[card.id] ||
        a.cardArtByTierResource?.[`${card.tier}.${card.bonus}`] ||
        a.cardArtByTier?.[card.tier] ||
        '',
    );
  }

  cardBack(tier: TierId): string {
    const a = this.assets;
    return this.asset(a.cardBacks?.[tier] || a.cardBacks?.tier_1 || '');
  }

  cardFrame(tier: TierId): string {
    const a = this.assets;
    return this.asset(a.cardFrames?.[tier] || a.cardFrames?.tier_1 || '');
  }

  patronPortrait(patronId: string): string {
    const a = this.assets;
    return this.asset(a.patronPortraits?.[patronId] || a.patronPortrait || '');
  }

  backgroundPath(): string {
    return this.asset(this.assets.background || '');
  }

  /** 联机房间等待页的背景场景图（整个主题一张：围坐桌边的插画场景） */
  roomScenePath(): string {
    return this.asset(this.assets.roomScene || '');
  }

  /** 当前主题全部资产路径（去重；用于分包内图片预加载） */
  allAssetPaths(): string[] {
    const out: string[] = [];
    const walk = (node: any): void => {
      if (typeof node === 'string') {
        if (node && out.indexOf(node) < 0) out.push(node);
        return;
      }
      if (node && typeof node === 'object') {
        for (const k of Object.keys(node)) walk(node[k]);
      }
    };
    walk(this.assets);
    return out;
  }

  /* ---------- 日志事件 → 渲染片段（复刻 H5 ThemeContext.formatEvent） ---------- */

  formatEvent(env: { seq: number; event: { type: string; [k: string]: unknown } }, ctx: LogCtx): RawLogPart[] {
    const e = env.event;
    let key = e.type;
    if (e.type === 'RESERVE_CARD' && typeof e.source === 'string') {
      const sub = `${e.type}.${e.source}`;
      if (this.data.logTemplates[sub] !== undefined) key = sub;
    }
    const tpl = this.data.logTemplates[key];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : '';
    const pointsNote = typeof e.points === 'number' && e.points > 0 ? `（+${e.points} ${this.scoreUnit}）` : '';
    const values: Record<string, string | RawLogPart[]> = {
      player: ctx.playerName(actorId),
      count: e.count === undefined ? '' : String(e.count),
      score: e.score === undefined ? '' : String(e.score),
      points: e.points === undefined ? '' : String(e.points),
      pointsNote,
      tier: typeof e.tier === 'string' ? this.tierName(e.tier as TierId) : '',
      resource: this.resLabel('wild'),
    };
    if (e.type === 'TAKE_RESOURCES' || e.type === 'DISCARD_RESOURCES') {
      const parts: RawLogPart[] = [];
      let first = true;
      const res = (e.resources ?? {}) as Partial<Record<ResourceId, number>>;
      for (const id of ALL_RES) {
        const n = res[id] ?? 0;
        if (!n) continue;
        if (!first) parts.push({ kind: 'text', text: '、' });
        first = false;
        parts.push({ kind: 'icon', res: id });
        parts.push({ kind: 'text', text: `×${n}` });
      }
      values.resources = parts;
    }
    if (e.type === 'RESERVE_CARD') {
      if (typeof e.cardId === 'string') {
        const card = ctx.cardById(e.cardId);
        values.cardName = card ? this.cardName(card) : e.cardId;
      } else {
        values.cardName = '';
      }
      const goldGained = typeof e.gainedWild === 'boolean' ? e.gainedWild : false;
      values.goldNote = goldGained ? fillTemplate(this.data.phrases?.goldGained ?? '', { resource: this.resLabel('wild') }) : '';
    }
    if (e.type === 'BUY_CARD') {
      const card = typeof e.cardId === 'string' ? ctx.cardById(e.cardId) : undefined;
      values.cardName = card ? this.cardName(card) : String(e.cardId ?? '');
    }
    if (e.type === 'CLAIM_PATRON') {
      values.patronName = this.patronName(String(e.patronId ?? ''));
    }

    const out: RawLogPart[] = [];
    const re = /\{(\w+)\}/g;
    let last = 0;
    let m: RegExpExecArray | null;
    const pushText = (text: string): void => {
      if (!text) return;
      const prev = out[out.length - 1];
      if (prev && prev.kind === 'text') prev.text += text;
      else out.push({ kind: 'text', text });
    };
    while ((m = re.exec(tpl))) {
      pushText(tpl.slice(last, m.index));
      last = m.index + m[0].length;
      const val = values[m[1]];
      if (Array.isArray(val)) for (const p of val) out.push({ ...p });
      else if (val !== undefined) pushText(String(val));
      else pushText(m[0]);
    }
    pushText(tpl.slice(last));
    return out;
  }
}
