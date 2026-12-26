/**
 * S8 · gizmos 分包的主题适配层（只消费构建期生成的数据与主题 tokens）
 *
 * 数据来源：src/generated/gizmos-theme-data.ts（由 tools/theme-pipeline.mjs 从两套主题的 packs/gizmos_core.json 生成）。
 * 这里把卡牌的触发 / 效果 / 资源 / 日志事件渲染成当前主题词表的玩家可读文本：
 *   t / resLabel / resShort / tierName / cardName / typeName / errText / resColor / 资产路径 / triggerText / effectText / formatEvent。
 */
import type { CardType, Effect, GemColor, Trigger } from '@boardgame/gizmos-core';
import { GIZMOS_THEME_DATA, GIZMOS_THEME_ORDER, type GizmosResColor, type GizmosThemeData } from '../../generated/gizmos-theme-data.ts';

export const GEM_COLOR_ORDER: GemColor[] = ['red', 'yellow', 'blue', 'black'];

const FALLBACK_RES_COLOR: Record<string, GizmosResColor> = {
  red: { main: '#FF7A93', soft: '#FFE4EA', deep: '#D95B75' },
  yellow: { main: '#FFC857', soft: '#FFF3D1', deep: '#D9A032' },
  blue: { main: '#8E9BFF', soft: '#E6E9FF', deep: '#6B79E0' },
  black: { main: '#9C6B4E', soft: '#F0E2D8', deep: '#6E4A35' },
};

export type RawLogPart = { kind: 'text'; text: string } | { kind: 'icon'; color: GemColor };

export type LogCtx = {
  playerName: (pid: string) => string;
};

export function fillTemplate(tpl: string, params?: Record<string, string | number>): string {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}

/** 一个主题下 gizmos 的词汇 / 资产 / 文案 API */
export class GizmosTheme {
  readonly themeId: string;
  readonly data: GizmosThemeData;
  /** 当前主题已加载的图片（由渲染器注入：dist 相对路径 → Image） */
  images: Record<string, any> = {};

  constructor(themeId: string) {
    const id = GIZMOS_THEME_DATA[themeId] ? themeId : GIZMOS_THEME_ORDER[0];
    this.themeId = id;
    this.data = GIZMOS_THEME_DATA[id];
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
    if (id === 'any') return this.t('game.pay.any');
    return this.data.resources[id]?.label ?? id;
  }

  resShort(id: string): string {
    return this.data.resources[id]?.short ?? this.resLabel(id);
  }

  /** 卡牌名（cardNames 覆盖 73 个 id；起始卡副本 id 形如 start-p1 归一为 start；未知回退 id） */
  cardName(cardId: string): string {
    const raw = String(cardId || '');
    const id = raw === 'start' || raw.indexOf('start-') === 0 ? 'start' : raw;
    return this.data.cardNames[id] ?? raw;
  }

  typeName(type: CardType | string): string {
    return this.data.cardTypeNames[type] ?? String(type);
  }

  tierName(level: number): string {
    return this.data.tiers[Math.max(0, Math.min(2, level - 1))] ?? `${level}`;
  }

  levelText(level: number): string {
    return this.t('game.level', { n: level });
  }

  statText(stat: string): string {
    const terms = this.data.terms || {};
    if (stat === 'storage') return terms.archive || 'archive';
    if (stat === 'research') return terms.research || 'research';
    return terms.gems || 'gems';
  }

  actionText(action: string): string {
    const terms = this.data.terms || {};
    if (action === 'file') return terms.file || 'file';
    if (action === 'research') return terms.research || 'research';
    return terms.pick || 'pick';
  }

  get botNames(): string[] {
    return Array.isArray(this.data.botNames) && this.data.botNames.length ? this.data.botNames : [];
  }

  get botChatLines(): string[] {
    return Array.isArray(this.data.botChat) ? this.data.botChat.filter((x) => typeof x === 'string' && x) : [];
  }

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

  resColor(id: string): GizmosResColor {
    return this.data.resColors[id] || FALLBACK_RES_COLOR[id] || FALLBACK_RES_COLOR.red;
  }

  /* ---------- 资产路径（dist 相对路径） ---------- */

  asset(path: string): string {
    return path || '';
  }

  resIcon(id: string): string {
    return this.asset(this.assets.resourceIcons?.[id] || this.assets.resourceIcons?.red || '');
  }

  resChip(id: string): string {
    return this.asset(this.assets.resourceChips?.[id] || this.assets.resourceIcons?.[id] || this.assets.resourceIcons?.red || '');
  }

  /** 万能爆珠（any 通用费用）专属贴纸：只有单独提供 resourceIcons.any 的主题才返回（否则空串，回退四色小爆珠簇/圆点） */
  resAnyIcon(): string {
    const a = this.assets.resourceIcons;
    return a && a.any ? this.asset(a.any) : '';
  }

  cardFrame(level: number): string {
    const a = this.assets;
    const key = `tier_${level}`;
    return this.asset(a.cardFrames?.[key] || a.cardFrames?.tier_1 || '');
  }

  cardBack(level: number): string {
    const a = this.assets;
    const key = `tier_${level}`;
    return this.asset(a.cardBacks?.[key] || a.cardBacks?.tier_1 || '');
  }

  logoPath(): string {
    return this.asset(this.assets.logo || '');
  }

  backgroundPath(): string {
    return this.asset(this.assets.background || '');
  }

  /**
   * 对局屏整屏背景图（壳模型 background → 主包 drawCover 铺满整屏）。
   * 目前只有经典主题换成插画羊皮纸底图（bg/table.jpg）；喵喵主题保持原渐变底（已验收视觉，不动）。
   */
  tableBackground(): string {
    return this.themeId === 'classic_grid' ? this.backgroundPath() : '';
  }

  /** 联机房间等待页的背景场景图（整个主题一张：围坐桌边的插画场景） */
  roomScenePath(): string {
    return this.asset(this.assets.roomScene || '');
  }

  decorPath(name: string): string {
    return this.asset(this.assets.decor?.[name] || '');
  }

  /** 卡面插画（按卡牌基础 id；无插画的卡由渲染器回退程序化底板） */
  cardArt(cardId: string): string {
    return this.asset(this.assets.cardArt?.[cardId] || '');
  }

  hasCardArt(): boolean {
    const a = this.assets.cardArt;
    return !!(a && typeof a === 'object' && Object.keys(a).length);
  }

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

  /* ---------- 卡牌触发 / 效果文案 ---------- */

  triggerText(trigger: Trigger | undefined): string {
    if (!trigger) return '';
    const tpl = this.data.templates?.trigger || {};
    const cond = trigger.condition;
    if (trigger.action === 'pick') {
      if (cond && cond.kind === 'color') return fillTemplate(tpl.pickColor || '', { color: this.resLabel(cond.color) });
      if (cond && cond.kind === 'anyOf') {
        return fillTemplate(tpl.pickAnyOf || '', { colors: cond.colors.map((c) => this.resLabel(c)).join('/') });
      }
      return tpl.pick || '';
    }
    if (trigger.action === 'build') {
      if (cond && cond.kind === 'color') return fillTemplate(tpl.buildColor || '', { color: this.resLabel(cond.color) });
      if (cond && cond.kind === 'anyOf') {
        return fillTemplate(tpl.buildAnyOf || tpl.build || '', { colors: cond.colors.map((c) => this.resLabel(c)).join('或') });
      }
      if (cond && cond.kind === 'level') return fillTemplate(tpl.buildLevel || '', { level: cond.level });
      if (cond && cond.kind === 'fromArchive') return tpl.buildArchive || '';
      return tpl.build || '';
    }
    if (trigger.action === 'file') return tpl.file || '';
    if (trigger.action === 'research') return tpl.research || '';
    return '';
  }

  effectText(effect: Effect | undefined): string {
    if (!effect) return '';
    const tpl = this.data.templates?.effect || {};
    switch (effect.kind) {
      case 'randomGem':
        return fillTemplate((effect.amount > 1 ? tpl.randomGemUpTo : tpl.randomGem) || '', { n: effect.amount });
      case 'points':
        return fillTemplate(tpl.points || '', { n: effect.amount });
      case 'upgrades':
        return effect.list
          .map((u) => {
            const key = u.stat === 'gemLimit' ? 'upgradeGemLimit' : u.stat === 'storage' ? 'upgradeStorage' : 'upgradeResearch';
            return fillTemplate(tpl[key] || '', { n: u.amount });
          })
          .join('，');
      case 'discount':
        return (
          (effect.scope === 'level2' ? tpl.discountLevel2 : effect.scope === 'archive' ? tpl.discountArchive : tpl.discountResearch) || ''
        );
      case 'forbid':
        return (effect.action === 'file' ? tpl.forbidFile : tpl.forbidResearch) || '';
      case 'extraAction':
        return fillTemplate(tpl[effect.action === 'pick' ? 'extraPick' : effect.action === 'file' ? 'extraFile' : 'extraResearch'] || '', {
          n: effect.times,
        });
      case 'freeBuild':
        return tpl.freeBuild || '';
      case 'convert': {
        const fromAny = effect.from === 'any';
        const fromArr = Array.isArray(effect.from) ? effect.from : null;
        const colors = fromArr ? fromArr.map((c) => this.resLabel(c)).join('或') : fromAny ? '' : this.resLabel(effect.from as string);
        if (fromAny) return tpl.convertAny || '';
        if (effect.to === 'same') {
          if (fromArr) return fillTemplate(tpl.convertDoubleAnyOf || '', { colors });
          return fillTemplate(tpl.convertDouble || '', { color: colors });
        }
        if (fromArr) return fillTemplate(tpl.convertFromAnyOf || '', { colors });
        if (effect.maxUses > 1) return fillTemplate(tpl.convertFromUpTo || '', { color: colors });
        return fillTemplate(tpl.convertFrom || '', { color: colors });
      }
      case 'scorePerGem':
        return tpl.scorePerGem || '';
      case 'scorePerToken':
        return tpl.scorePerToken || '';
      default:
        return '';
    }
  }

  /* ---------- 日志事件 → 渲染片段（文本 + 内联爆珠图标） ---------- */

  formatEvent(env: { seq: number; event: { type: string; [k: string]: unknown } }, ctx: LogCtx): RawLogPart[] {
    const e = env.event;
    let key = e.type;
    if (e.type === 'BUILD_CARD') {
      if (e.fromArchive === true && this.data.logTemplates['BUILD_CARD.archive'] !== undefined) key = 'BUILD_CARD.archive';
      else if (e.fromResearch === true && this.data.logTemplates['BUILD_CARD.research'] !== undefined) key = 'BUILD_CARD.research';
    } else if (e.type === 'RESEARCH_START' && e.extra === true && this.data.logTemplates['RESEARCH_START.extra'] !== undefined) {
      key = 'RESEARCH_START.extra';
    } else if (e.type === 'RESOLVE_RESEARCH' && e.mode === 'skip' && this.data.logTemplates['RESOLVE_RESEARCH.skip'] !== undefined) {
      key = 'RESOLVE_RESEARCH.skip';
    }
    const tpl = this.data.logTemplates[key];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : '';
    const pointsNote = typeof e.points === 'number' && e.points > 0 ? `（+${e.points} ${this.scoreUnit}）` : '';
    const values: Record<string, string> = {
      player: ctx.playerName(actorId),
      color: typeof e.color === 'string' ? this.resLabel(e.color) : '',
      n: String((e.amount !== undefined ? e.amount : e.count !== undefined ? e.count : e.times !== undefined ? e.times : '') ?? ''),
      count: e.count === undefined ? '' : String(e.count),
      card: typeof e.cardId === 'string' ? this.cardName(e.cardId) : '',
      pointsNote,
      level: e.level !== undefined ? String(e.level) : '',
      effect: e.effect && typeof e.effect === 'object' ? this.effectText(e.effect as Effect) : '',
      stat: typeof e.stat === 'string' ? this.statText(e.stat) : '',
      action: typeof e.action === 'string' ? this.actionText(e.action) : '',
    };
    const out: RawLogPart[] = [];
    const re = /\{(\w+)\}/g;
    let last = 0;
    let m: RegExpExecArray | null;
    const pushText = (text: string): void => {
      if (!text) return;
      out.push({ kind: 'text', text });
    };
    while ((m = re.exec(tpl))) {
      pushText(tpl.slice(last, m.index));
      last = m.index + m[0].length;
      const val = values[m[1]];
      pushText(val !== undefined ? String(val) : m[0]);
    }
    pushText(tpl.slice(last));
    return out;
  }
}
