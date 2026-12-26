/**
 * S10 · habitat 分包的主题适配层
 *
 * 数据来源：src/generated/habitat-theme-data.ts（由 tools/theme-pipeline.mjs 从两套主题的 packs/habitat_core.json 生成）。
 * 把词汇、地形/玩家配色、日志模板与资产路径统一成渲染器可消费的 API。
 */
import type { AnimalCardDef, BoardSide, HabitatEvent } from '@boardgame/habitat-core';
import {
  HABITAT_THEME_DATA,
  HABITAT_THEME_ORDER,
  type HabitatTerrainColor,
  type HabitatThemeData,
} from '../../generated/habitat-theme-data.ts';

export type LogCtx = { playerName: (pid: string) => string };
export type RawLogPart = { kind: 'text'; text: string };

export function fillTemplate(tpl: string, params?: Record<string, string | number>): string {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}

/* ------------------------------------------------------------------ 卡面插图 */

/** 与 H5 端 helpers.ts 一致的确定性插图挑选（同一张卡在两端口径一致） */
const CARD_POOL: Record<string, string[]> = {
  terr_grey: ['cat', 'rabbit', 'duck'],
  terr_blue: ['duck', 'rabbit', 'cat', 'bunny'],
  terr_brown: ['squirrel', 'bear', 'hedgehog'],
  terr_green: ['hedgehog', 'bunny', 'squirrel'],
  terr_yellow: ['bear', 'squirrel', 'fox'],
  terr_red: ['fox', 'bear', 'cat'],
};
const ALL_ART = ['cat', 'rabbit', 'squirrel', 'fox', 'bear', 'hedgehog', 'duck', 'bunny'];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export class HabitatTheme {
  readonly themeId: string;
  readonly data: HabitatThemeData;
  /** dist 相对路径 → 已加载 Image（由渲染器注入） */
  images: Record<string, any> = {};

  constructor(themeId: string) {
    const id = HABITAT_THEME_DATA[themeId] ? themeId : HABITAT_THEME_ORDER[0];
    this.themeId = id;
    this.data = HABITAT_THEME_DATA[id];
  }

  get assets(): Record<string, any> {
    return this.data.assets || {};
  }

  get habitatAssets(): Record<string, any> {
    return (this.assets && this.assets.habitat) || {};
  }

  t(key: string, params?: Record<string, string | number>): string {
    const tpl = this.data.ui[key];
    if (tpl === undefined) return key;
    return fillTemplate(tpl, params);
  }

  has(key: string): boolean {
    return this.data.ui[key] !== undefined;
  }

  errText(code: string): string {
    const own = this.data.ui[`err.${code}`];
    if (own !== undefined) return own;
    const fallback = this.data.ui['err.DEFAULT'];
    return fallback !== undefined ? fallback : code;
  }

  get scoreUnit(): string {
    return this.data.scoreUnit || '';
  }

  get gameTitle(): string {
    return this.data.gameTitle || '';
  }

  get terms(): Record<string, string> {
    return this.data.terms || {};
  }

  get botNames(): string[] {
    return Array.isArray(this.data.botNames) ? this.data.botNames.filter((x) => typeof x === 'string' && x) : [];
  }

  get botChatLines(): string[] {
    return Array.isArray(this.data.botChat) ? this.data.botChat.filter((x) => typeof x === 'string' && x) : [];
  }

  /* ---------- 地形 / 玩家 ---------- */

  terrLabel(terr: string): string {
    if (terr === 'red_top') return this.t('sheet.redTop');
    return this.data.terrains[terr]?.label ?? String(terr);
  }

  terrShort(terr: string): string {
    if (terr === 'red_top') return this.data.terrains.terr_red?.short ?? this.terrLabel(terr);
    return this.data.terrains[terr]?.short ?? this.terrLabel(terr);
  }

  terrColor(terr: string): string {
    const key = terr === 'red_top' ? 'terr_red' : terr;
    const c: HabitatTerrainColor | undefined = this.data.terrainColors[key];
    return (c && c.main) || '#9C6B4E';
  }

  terrSoft(terr: string): string {
    const key = terr === 'red_top' ? 'terr_red' : terr;
    const c: HabitatTerrainColor | undefined = this.data.terrainColors[key];
    return (c && c.soft) || '#EBD9C9';
  }

  cardName(cardId: string): string {
    return this.data.cardNames[cardId] ?? cardId;
  }

  playerColor(seat: number): string {
    return this.data.playerColors[((seat % 4) + 4) % 4] || '#B8483A';
  }

  playerSoft(seat: number): string {
    return this.data.playerSoft[((seat % 4) + 4) % 4] || '#F2D7CF';
  }

  /* ---------- 资产路径（dist 相对路径） ---------- */

  asset(path: string): string {
    return path || '';
  }

  logoPath(): string {
    return this.asset(this.assets.logo || '');
  }

  backgroundPath(): string {
    return this.asset(this.assets.background || '');
  }

  /** 联机房间等待页的背景场景图（整个主题一张：围坐桌边的插画场景） */
  roomScenePath(): string {
    return this.asset(this.assets.roomScene || '');
  }

  boardHexPath(): string {
    return this.asset(this.habitatAssets.boardHex || '');
  }

  cardFramePath(): string {
    return this.asset(this.habitatAssets.cardFrame || '');
  }

  cardBackPath(): string {
    return this.asset(this.habitatAssets.cardBack || '');
  }

  cubeIconPath(): string {
    return this.asset(this.habitatAssets.cubeIcon || this.habitatAssets.pawIcons?.pink || '');
  }

  terrainHex(terr: string): string {
    const key = terr === 'red_top' ? 'terr_red' : terr;
    return this.asset(this.habitatAssets.terrainHexes?.[key] || '');
  }

  terrainIcon(terr: string): string {
    const key = terr === 'red_top' ? 'terr_red' : terr;
    return this.asset(this.habitatAssets.terrainIcons?.[key] || '');
  }

  terrainChip(terr: string): string {
    const key = terr === 'red_top' ? 'terr_red' : terr;
    return this.asset(this.habitatAssets.terrainChips?.[key] || '');
  }

  pawIcon(color: string): string {
    return this.asset(this.habitatAssets.pawIcons?.[color] || '');
  }

  paperPath(name: string): string {
    return this.asset(this.habitatAssets.paper?.[name] || '');
  }

  /** 花园面板背景（按地图面：river = 奶油河/河流，island = 布丁岛/岛屿；缺省返回空串走纯色底） */
  boardBgPath(side: string): string {
    const bg = this.habitatAssets.boardBg;
    if (bg && typeof bg === 'object') {
      const p = side === 'island' ? bg.island : bg.river;
      if (typeof p === 'string' && p) return this.asset(p);
    }
    return '';
  }

  decorPath(name: string): string {
    return this.asset(this.assets.decor?.[name] || '');
  }

  cardArt(def: AnimalCardDef): string {
    const h = this.habitatAssets;
    const pool = h.cardArtPool || {};
    // 经典主题（自然和弦）：按卡号映射到 12 种写实铜版画（cardSpecies）；猫主题仍按 colorHint 从 8 张水彩里挑
    const sp = h.cardSpecies && h.cardSpecies[def.id];
    if (sp && pool[sp]) return this.asset(pool[sp]);
    const names = CARD_POOL[def.colorHint] ?? ALL_ART;
    const name = names[(def.no + hashStr(def.colorHint)) % names.length];
    return this.asset(pool[name] || h.cardArtByHint?.[def.colorHint] || '');
  }

  /** 写实铜版画物种图（bear/bird/cat/deer/dove/fox/goose/mole/otter/rabbit/sheep/squirrel）；主题无图版返回空串 */
  animalPlate(species: string): string {
    const pool = this.habitatAssets.cardArtPool || {};
    const p = pool[species];
    return typeof p === 'string' ? this.asset(p) : '';
  }

  /** 是否写实铜版画主题（经典主题 自然和弦） */
  get hasPlates(): boolean {
    return !!this.habitatAssets.cardSpecies;
  }

  /** 棋盘几何：优先用 pack.assets.habitat.cellNodes / cellNodesIsland（打包时原样保留） */
  cellNodes(side: BoardSide): Record<string, { x: number; y: number }> {
    const h = this.habitatAssets;
    const raw = side === 'island' ? h.cellNodesIsland : h.cellNodes;
    return raw && typeof raw === 'object' ? raw : {};
  }

  zoneLabel(zoneId: string): string {
    const n = Number(String(zoneId || '').replace(/[^\d]/g, '')) || 1;
    return this.t(`zone.${n}`);
  }

  allAssetPaths(): string[] {
    const out: string[] = [];
    const passthrough = ['cellNodes', 'cellNodesIsland', 'cardSpecies'];
    const walk = (node: any, key: string): void => {
      if (passthrough.indexOf(key) >= 0) return;
      if (typeof node === 'string') {
        if (node && out.indexOf(node) < 0) out.push(node);
        return;
      }
      if (node && typeof node === 'object') {
        for (const k of Object.keys(node)) walk(node[k], k);
      }
    };
    walk(this.assets, '');
    return out;
  }

  /* ---------- 日志事件 → 文本 ---------- */

  formatEvent(env: { seq: number; event: HabitatEvent | { type: string; [k: string]: unknown } }, ctx: LogCtx): RawLogPart[] {
    const e = env.event as any;
    const tpl = this.data.logTemplates[e.type];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : '';
    const sep = this.t('list.sep');
    const tokens = Array.isArray(e.tokens) ? e.tokens.map((t: string) => this.terrShort(t)).join(sep) : '';
    const values: Record<string, string | number> = {
      player: actorId ? ctx.playerName(actorId) : '',
      zone: typeof e.zone === 'string' ? this.zoneLabel(e.zone) : '',
      tokens,
      token: typeof e.terr === 'string' ? this.terrLabel(e.terr) : '',
      count: e.count !== undefined ? Number(e.count) : '',
      cardName: typeof e.cardId === 'string' ? this.cardName(e.cardId) : '',
      round: e.round !== undefined ? Number(e.round) : '',
      reason: typeof e.reason === 'string' ? this.t(`reason.${e.reason}`) : '',
    };
    return [{ kind: 'text', text: fillTemplate(tpl, values) }];
  }
}

export function defaultBotNamesFor(theme: HabitatTheme): string[] {
  const names = theme.botNames.slice(0, 3);
  return names.length ? names : ['布丁', '奶盖', '可可'];
}
