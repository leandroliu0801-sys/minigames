/**
 * S9 · grid 分包的主题适配层
 *
 * 数据来源：src/generated/grid-theme-data.ts（由 tools/theme-pipeline.mjs 从两套主题的 packs/grid_core.json 生成）。
 * 把词汇、燃料/区域/玩家配色、日志模板与资产路径统一成渲染器可消费的 API。
 */
import type { CityId, FuelId, GridEvent, PlantKind, RegionId, Step } from '@boardgame/grid-core';
import { GRID_THEME_DATA, GRID_THEME_ORDER, type GridFuelColor, type GridThemeData } from '../../generated/grid-theme-data.ts';

export const FUEL_ORDER: FuelId[] = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4'];

export type LogCtx = { playerName: (pid: string) => string };
export type RawLogPart = { kind: 'text'; text: string };

export function fillTemplate(tpl: string, params?: Record<string, string | number>): string {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}

export class GridTheme {
  readonly themeId: string;
  readonly data: GridThemeData;
  /** dist 相对路径 → 已加载 Image（由渲染器注入） */
  images: Record<string, any> = {};

  constructor(themeId: string) {
    const id = GRID_THEME_DATA[themeId] ? themeId : GRID_THEME_ORDER[0];
    this.themeId = id;
    this.data = GRID_THEME_DATA[id];
  }

  get assets(): Record<string, any> {
    return this.data.assets || {};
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

  /* ---------- 燃料 / 区域 / 城市 / 玩家 ---------- */

  fuelLabel(fuel: FuelId | string): string {
    return this.data.fuels[fuel]?.label ?? String(fuel);
  }

  fuelShort(fuel: FuelId | string): string {
    return this.data.fuels[fuel]?.short ?? this.fuelLabel(fuel);
  }

  fuelColor(fuel: FuelId | string): string {
    return this.data.fuelColors[fuel]?.main ?? '#6a5140';
  }

  fuelSoft(fuel: FuelId | string): string {
    return this.data.fuelColors[fuel]?.soft ?? '#e7dbc8';
  }

  regionName(region: RegionId | string): string {
    return this.data.regions[region] ?? String(region);
  }

  regionColor(region: RegionId | string): string {
    return this.data.regionColors[region] ?? '#8a68a6';
  }

  regionSoft(region: RegionId | string): string {
    return this.data.regionSoft[region] ?? '#e3d6e6';
  }

  cityName(cityId: CityId | string): string {
    const name = this.data.cities[cityId];
    if (name) return name;
    const num = String(cityId || '').replace(/^city_/, '');
    return this.t('city.fallbackPattern', { n: Number(num) || num });
  }

  playerColor(seat: number): string {
    return this.data.playerColors[((seat % 4) + 4) % 4] || '#b8483a';
  }

  playerSoft(seat: number): string {
    return this.data.playerSoft[((seat % 4) + 4) % 4] || '#f2d7cf';
  }

  plantName(num: number): string {
    return this.t('plant.namePattern', { number: num });
  }

  kindName(kind: PlantKind | string): string {
    return this.t(`kind.${kind}`);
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

  boardMapPath(): string {
    return this.asset(this.assets.boardMap || '');
  }

  fuelIcon(fuel: FuelId | string): string {
    return this.asset(this.assets.fuelIcons?.[fuel] || '');
  }

  fuelToken(fuel: FuelId | string): string {
    return this.asset(this.assets.fuelTokens?.[fuel] || '');
  }

  plantFramePath(): string {
    return this.asset(this.assets.plantFrame || '');
  }

  plantBackPath(): string {
    return this.asset(this.assets.plantBack || '');
  }

  plantArt(kind: PlantKind | string): string {
    return this.asset(this.assets.plantArtByKind?.[kind] || '');
  }

  /** 整张卡面（带装饰边框与留白编号板/文字区的水彩卡）；缺省回退插画缩略 */
  plantCard(kind: PlantKind | string): string {
    return this.asset(this.assets.plantCards?.[kind] || this.assets.plantArtByKind?.[kind] || '');
  }

  houseToken(seat: number): string {
    const raw = this.assets.houseTokens;
    const n = ((seat % 4) + 4) % 4;
    if (Array.isArray(raw) && raw.length) return this.asset(raw[n % raw.length] || '');
    // 主题管线物化后的数据可能是 {"0": path, ...} 形式的映射
    if (raw && typeof raw === 'object') {
      const direct = raw[String(n)] ?? raw[n];
      if (typeof direct === 'string' && direct) return this.asset(direct);
      const vals = Object.keys(raw)
        .sort((a, b) => Number(a) - Number(b))
        .map((key) => raw[key])
        .filter((v) => typeof v === 'string' && v);
      if (vals.length) return this.asset(vals[n % vals.length]);
    }
    return '';
  }

  step3CardPath(): string {
    return this.asset(this.assets.step3Card || '');
  }

  decorPath(name: string): string {
    return this.asset(this.assets.decor?.[name] || '');
  }

  cityNodes(): Record<string, { x: number; y: number; lx?: number; ly?: number; anchor?: string }> {
    return this.assets.cityNodes || {};
  }

  regionShapes(): Record<string, string> {
    return this.assets.regionShapes || {};
  }

  linkLabels(): Record<string, { x: number; y: number; w?: number }> {
    return this.assets.linkLabels || {};
  }

  allAssetPaths(): string[] {
    const out: string[] = [];
    const passthrough = ['cityNodes', 'regionShapes', 'linkLabels'];
    const walk = (node: any, topKey: string): void => {
      if (passthrough.indexOf(topKey) >= 0) return;
      if (typeof node === 'string') {
        if (node && out.indexOf(node) < 0) out.push(node);
        return;
      }
      if (node && typeof node === 'object') {
        for (const k of Object.keys(node)) walk(node[k], topKey || k);
      }
    };
    walk(this.assets, '');
    return out;
  }

  /* ---------- 日志事件 → 文本片段 ---------- */

  private fuelListText(obj: any): string {
    if (!obj || typeof obj !== 'object') return '';
    return FUEL_ORDER.filter((f) => Number(obj[f] || 0) > 0)
      .map((f) => this.t('fuel.listItem', { fuel: this.fuelShort(f), n: Number(obj[f]) }))
      .join(this.t('list.sep'));
  }

  formatEvent(env: { seq: number; event: GridEvent | { type: string; [k: string]: unknown } }, ctx: LogCtx): RawLogPart[] {
    const e = env.event as any;
    const tpl = this.data.logTemplates[e.type];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : '';
    const step = typeof e.step === 'number' ? (e.step as Step) : 1;
    const values: Record<string, string | number> = {
      player: actorId ? ctx.playerName(actorId) : '',
      plant: e.plantNumber !== undefined ? this.plantName(Number(e.plantNumber)) : '',
      number: e.plantNumber !== undefined ? Number(e.plantNumber) : '',
      bid: e.bid !== undefined ? Number(e.bid) : '',
      amount: e.amount !== undefined ? Number(e.amount) : '',
      price: e.price !== undefined ? Number(e.price) : '',
      count: e.count !== undefined ? Number(e.count) : '',
      cost: e.cost !== undefined ? Number(e.cost) : '',
      houseCost: e.houseCost !== undefined ? Number(e.houseCost) : '',
      linkCost: e.linkCost !== undefined ? Number(e.linkCost) : '',
      totalCost: e.totalCost !== undefined ? Number(e.totalCost) : '',
      powered: e.powered !== undefined ? Number(e.powered) : '',
      income: e.income !== undefined ? Number(e.income) : '',
      round: e.round !== undefined ? Number(e.round) : '',
      stepLabel: this.t(`step.${step}`),
      reasonLabel: typeof e.reason === 'string' ? this.t(`reason.${e.reason}`) : '',
      fuel: typeof e.fuel === 'string' ? this.fuelLabel(e.fuel) : '',
      fuelList: e.type === 'FUEL_DISCARDED' ? this.fuelListText(e.fuel) : e.type === 'MARKET_RESTOCKED' ? this.fuelListText(e.added) : '',
      city: typeof e.cityId === 'string' ? this.cityName(e.cityId) : '',
    };
    return [{ kind: 'text', text: fillTemplate(tpl, values) }];
  }
}

export function defaultBotNamesFor(theme: GridTheme): string[] {
  const names = theme.botNames.slice(0, 3);
  return names.length ? names : ['铁塔', '铜线', '小铆'];
}
