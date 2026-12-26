/**
 * S11 · island（喵喵庄园 / 波多黎各，对应官方 Puerto Rico 规则）分包的主题适配层
 *
 * 数据来源：src/generated/island-theme-data.ts（由 tools/theme-pipeline.mjs 从两套主题的 packs/island_core.json 生成）。
 * 把词表（terms / ui / goods / islandTiles / buildings / roles）、甜品与田块配色、日志模板、资产路径
 * 统一成渲染器可消费的 API。
 */
import {
  BUILDINGS,
  BUILDING_IDS,
  GOOD_IDS,
  type BuildingDef,
  type BuildingId,
  type GoodId,
  type IslandEvent,
  type RoleId,
} from '@boardgame/island-core';
import {
  ISLAND_THEME_DATA,
  ISLAND_THEME_ORDER,
  type IslandColorPair,
  type IslandLabelDesc,
  type IslandThemeData,
} from '../../generated/island-theme-data.ts';

export type LogCtx = { playerName: (pid: string) => string };
export type RawLogPart = { kind: 'text'; text: string };

export function fillTemplate(tpl: string, params?: Record<string, string | number>): string {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}

export class IslandTheme {
  readonly themeId: string;
  readonly data: IslandThemeData;
  /** dist 相对路径 → 已加载 Image（由渲染器注入） */
  images: Record<string, any> = {};

  constructor(themeId: string) {
    const id = ISLAND_THEME_DATA[themeId] ? themeId : ISLAND_THEME_ORDER[0];
    this.themeId = id;
    this.data = ISLAND_THEME_DATA[id];
  }

  get isClassic(): boolean {
    return this.themeId === 'classic_grid';
  }

  get assets(): Record<string, any> {
    return this.data.assets || {};
  }

  get art(): Record<string, any> {
    return (this.assets && this.assets.art) || {};
  }

  get uiColors(): Record<string, string> {
    return this.data.uiColors || {};
  }

  /** 界面调色板取色（缺省回退硬编码） */
  c(name: string, fallback: string): string {
    const v = this.uiColors[name];
    return typeof v === 'string' && v ? v : fallback;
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

  /** 名词：term('colonist') → 帮工 / 殖民者 */
  term(key: string): string {
    return this.terms[key] || key;
  }

  get botNames(): string[] {
    return Array.isArray(this.data.botNames) ? this.data.botNames.filter((x) => typeof x === 'string' && x) : [];
  }

  get botChatLines(): string[] {
    return Array.isArray(this.data.botChat) ? this.data.botChat.filter((x) => typeof x === 'string' && x) : [];
  }

  /* ---------- 词汇 ---------- */

  goodLabel(id: string): string {
    return this.data.goods[id]?.label ?? String(id);
  }

  goodShort(id: string): string {
    return this.data.goods[id]?.short ?? this.goodLabel(id);
  }

  tileLabel(id: string): string {
    return this.data.islandTiles[id]?.label ?? String(id);
  }

  tileShort(id: string): string {
    return this.data.islandTiles[id]?.short ?? this.tileLabel(id);
  }

  buildingLabel(id: string): string {
    return this.data.buildings[id]?.label ?? String(id);
  }

  buildingShort(id: string): string {
    return this.data.buildings[id]?.short ?? this.buildingLabel(id);
  }

  buildingDesc(id: string): string {
    return this.data.buildings[id]?.desc ?? '';
  }

  buildingDef(id: string): BuildingDef | null {
    return BUILDINGS[id as BuildingId] || null;
  }

  roleLabel(id: string): string {
    return this.data.roles[id]?.label ?? String(id);
  }

  roleShort(id: string): string {
    return this.data.roles[id]?.short ?? this.roleLabel(id);
  }

  roleDesc(id: string): string {
    return this.data.roles[id]?.desc ?? '';
  }

  /* ---------- 配色 ---------- */

  playerColor(seat: number): string {
    return this.data.playerColors[((seat % 4) + 4) % 4] || '#F2AFC0';
  }

  playerSoft(seat: number): string {
    return this.data.playerSoft[((seat % 4) + 4) % 4] || '#FDE9EE';
  }

  goodColor(good: string): string {
    return this.data.goodsColors[good]?.main || '#FFD66B';
  }

  goodSoft(good: string): string {
    return this.data.goodsColors[good]?.soft || '#FFF3CF';
  }

  tileColor(tile: string): string {
    return this.data.tileColors[tile]?.main || '#C9AE8E';
  }

  tileSoft(tile: string): string {
    return this.data.tileColors[tile]?.soft || '#F0E3D0';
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

  goodIcon(id: string): string {
    return this.asset(this.assets.goodsIcons?.[id] || '');
  }

  tileIcon(id: string): string {
    return this.asset(this.assets.tileIcons?.[id] || '');
  }

  buildingIcon(id: string): string {
    return this.asset(this.assets.buildingIcons?.[id] || '');
  }

  roleIcon(id: string): string {
    return this.asset(this.assets.roleIcons?.[id] || '');
  }

  shipIcon(kind: 'cargo' | 'colonist' | 'wharf'): string {
    return this.asset(this.assets.ships?.[kind] || '');
  }

  miscIcon(name: string): string {
    return this.asset(this.assets.misc?.[name] || '');
  }

  tabArt(name: 'players' | 'island' | 'city' | 'goods'): string {
    return this.asset(this.art.tabs?.[name] || '');
  }

  /** 座位头像：0=me 1=captain 2=merchant 3=artisan（设计稿四只角色猫 / 四位总督） */
  avatarArt(seat: number): string {
    const keys = ['me', 'captain', 'merchant', 'artisan'];
    const k = keys[((seat % 4) + 4) % 4];
    return this.asset(this.art.avatars?.[k] || '');
  }

  /** 按扮演角色取头像立绘（me/captain/merchant/artisan；波多黎各房间里玩家自选的角色） */
  avatarArtByKey(key: 'me' | 'captain' | 'merchant' | 'artisan'): string {
    return this.asset(this.art.avatars?.[key] || '');
  }

  sceneArt(name: 'shopWindow' | 'ship'): string {
    return this.asset(this.art.scenes?.[name] || '');
  }

  mascotPath(): string {
    return this.asset(this.art.mascot || '');
  }

  /** 抽屉内衬纹样背景图（猫猫：奶油甜点印花 / 经典：羊皮纸航海图） */
  drawerBgPath(): string {
    return this.asset(this.art.drawerBg || '');
  }

  /** 四个页签内容区整屏底图（经典：羊皮纸航海图壁纸 / 猫猫：奶油甜点壁纸） */
  bgArtPath(): string {
    return this.asset(this.art.bg || '');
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

  /* ---------- 日志事件 → 文本 ---------- */

  private goodsList(map: Partial<Record<string, number>> | undefined): string {
    const sep = this.t('log.listSep');
    const parts: string[] = [];
    for (const g of GOOD_IDS) {
      const n = map ? Number(map[g] || 0) : 0;
      if (n > 0) parts.push(`${this.goodShort(g)}×${n}`);
    }
    return parts.length ? parts.join(sep) : this.t('log.none');
  }

  private idsList(list: readonly string[] | undefined, label: (id: string) => string): string {
    const sep = this.t('log.listSep');
    const arr = (list || []).map((x) => label(x));
    return arr.length ? arr.join(sep) : this.t('log.none');
  }

  formatEvent(env: { seq: number; event: IslandEvent | { type: string; [k: string]: unknown } }, ctx: LogCtx): RawLogPart[] {
    const e = env.event as any;
    const tpl = this.data.logTemplates[e.type];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : typeof e.governorId === 'string' ? e.governorId : typeof e.nextGovernorId === 'string' ? e.nextGovernorId : '';
    const player = actorId ? ctx.playerName(actorId) : '';
    let building = '';
    if (e.type === 'COLONIST_PLACED') {
      if (e.where === 'plantation') building = this.tileLabel(String(e.id || ''));
      else if (e.where === 'quarry') building = this.tileLabel('quarry');
      else building = this.buildingLabel(String(e.id || ''));
    } else if (e.type === 'BUILDING_BUILT') {
      building = this.buildingLabel(String(e.buildingId || ''));
    }
    const values: Record<string, string | number> = {
      player,
      role: typeof e.role === 'string' ? this.roleLabel(e.role) : '',
      coins: e.doubloonsTaken !== undefined ? Number(e.doubloonsTaken) : e.paid !== undefined ? Number(e.paid) : '',
      tile: typeof e.tile === 'string' ? this.tileLabel(e.tile) : '',
      source: typeof e.source === 'string' ? this.t(`reason.source.${e.source}`) : '',
      reason:
        typeof e.reason === 'string'
          ? this.t(e.type === 'COLONIST_TAKEN' ? `reason.take.${e.reason}` : `reason.${e.reason}`)
          : '',
      building,
      n: e.n !== undefined ? Number(e.n) : e.count !== undefined ? Number(e.count) : 0,
      m: e.m !== undefined ? Number(e.m) : 0,
      placed: e.placed !== undefined ? Number(e.placed) : 0,
      sanJuan: e.sanJuan !== undefined ? Number(e.sanJuan) : 0,
      added: e.added !== undefined ? Number(e.added) : 0,
      need: e.need !== undefined ? Number(e.need) : 0,
      shortfall: e.shortfall ? this.t('log.shortfall') : '',
      list:
        e.type === 'SHIPS_UNLOADED'
          ? this.idsList(
              (Array.isArray(e.ships) ? e.ships : []).map((s: any) => `${s && s.good ? this.goodShort(String(s.good)) : ''}×${Number(s && s.count) || 0}`),
              (x) => x,
            )
          : this.goodsList(e.produced),
      blocked: e.blocked ? this.t('log.produceBlocked', { list: this.goodsList(e.blocked) }) : '',
      factory: e.factoryIncome ? this.t('log.factory', { n: Number(e.factoryIncome) }) : '',
      good: typeof e.good === 'string' ? this.goodLabel(e.good) : '',
      count: e.count !== undefined ? Number(e.count) : 0,
      vp: e.vp !== undefined ? Number(e.vp) : 0,
      price: e.price !== undefined ? Number(e.price) : 0,
      kept: this.goodsList(e.kept),
      returned: this.goodsList(e.returned),
      round: e.round !== undefined ? Number(e.round) : '',
      nextGovernor: typeof e.nextGovernorId === 'string' ? ctx.playerName(e.nextGovernorId) : '',
      unselected: this.idsList(e.unselected, (r) => this.roleShort(r)),
      roles: this.idsList(e.unselected, (r) => this.roleShort(r)),
    };
    return [{ kind: 'text', text: fillTemplate(tpl, values) }];
  }
}

export function defaultBotNamesFor(theme: IslandTheme): string[] {
  const names = theme.botNames.slice(0, 3);
  return names.length ? names : ['布丁船长', '奶油商人', '方糖建筑师'];
}

export { BUILDING_IDS, GOOD_IDS };
export type { BuildingId, GoodId, IslandLabelDesc, IslandColorPair, RoleId };
