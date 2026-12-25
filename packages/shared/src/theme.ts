/**
 * ThemePack v2 类型（规范见 docs/06-theme-first-architecture.md 第 5 节）。
 * 同时被服务端 Catalog、前端 Theme Runtime 与 tools 校验脚本消费。
 *
 * v2.1 增量（docs/design/theme-grid-classic.md 第 4 节）：为支持 grid_core 玩法，
 * 只追加可选字段；旧皮肤（gems_core.*）不填这些字段时行为完全不变。
 */
import type { ResourceId } from './types';

export type StyleTag = 'soft-cute' | 'flat-cute' | 'plush' | 'pixel' | 'retro-fantasy';
export type SkinRarity = 'standard' | 'premium' | 'limited';
export type SkinPrice =
  | { type: 'free' }
  | { type: 'points'; points: number }
  | { type: 'cash'; cents: number };

export interface ThemeVocabulary {
  gameTitle: string;
  scoreUnit?: string;
  tiers?: [string, string, string];
  patronTitle?: string;
  terms: Record<string, string>;
  resources?: Record<string, { label: string; short: string }>;
  cardNamePattern?: string;
  cardNames?: Record<string, string>;
  patronNames?: Record<string, string>;
  phrases?: {
    goldGained?: string;
    [k: string]: string | undefined;
  };
  /**
   * 玩法界面骨架所需的句子级文案（扩展槽位）。
   * 游戏组件不允许硬编码任何玩法词汇，全部通过这里的 key 读取。
   */
  ui?: Record<string, string>;
  /** v2.1：grid_core 燃料词表（键 = fuel_1..fuel_4） */
  fuels?: Record<string, { label: string; short: string; emoji?: string }>;
  /** v2.1：grid_core 区域名（键 = region_1..region_6） */
  regions?: Record<string, string>;
  /** v2.1：grid_core 城市名（键 = city_01..city_42） */
  cities?: Record<string, string>;
  /** v3.1：habitat_core 六色地形词表（键 = terr_*） */
  terrains?: Record<string, { label: string; short: string }>;
  /** v3.1：habitat_core 机器人昵称池 */
  botNames?: string[];
  /** v3.1：habitat_core 机器人局内闲聊句池 */
  botChat?: string[];
  /** v3.3：island_core 货物词表（键 = good_*，5 键） */
  goods?: Record<string, { label: string; short: string }>;
  /** v3.3：island_core 岛屿板块词表（键 = plant_* / quarry，6 键） */
  islandTiles?: Record<string, { label: string; short: string }>;
  /** v3.3：island_core 建筑词表（键 = bld_*，23 键） */
  buildings?: Record<string, { label: string; short: string; desc: string }>;
  /** v3.3：island_core 角色词表（键 = role_*，7 键） */
  roles?: Record<string, { label: string; short: string; desc: string }>;
}

export interface ThemeTokens {
  color: {
    bg: string;
    bgGradient?: string;
    frame?: string;
    surface: string;
    surfaceAlt: string;
    text: string;
    textMuted: string;
    primary: string;
    onPrimary: string;
    accent: string;
    accentAlt?: string;
    success: string;
    warning: string;
    danger: string;
    /** gems_core 资源色（v2.1 起可选，旧主题仍提供） */
    resource?: Record<ResourceId, { main: string; soft: string }>;
    /** v2.1：grid_core 燃料色（键 = fuel_1..fuel_4） */
    fuel?: Record<string, { main: string; soft: string }>;
    /** v2.1：grid_core 区域主色（键 = region_1..region_6） */
    region?: Record<string, string>;
    /** v2.1：grid_core 区域柔和色 */
    regionSoft?: Record<string, string>;
    /** v2.1：grid_core 4 位玩家房屋颜色（座位 0..3） */
    player?: string[];
    /** v2.1：grid_core 4 位玩家柔和色 */
    playerSoft?: string[];
    /** v3.1：habitat_core 六色地形（键 = terr_*，各配 main/soft） */
    terrain?: Record<string, { main: string; soft: string }>;
    /** v3.3：island_core 货物色（键 = good_*，各配 main/soft） */
    goods?: Record<string, { main: string; soft: string }>;
    /** v3.3：island_core 岛屿板块色（键 = plant_* / quarry，各配 main/soft） */
    tiles?: Record<string, { main: string; soft: string }>;
    /**
     * v3.4：island_core 界面调色板（键 = 语义名，如 ink / cream / pink-deep，或纸雕水彩色族 paper-01 / rose-03 …）。
     * 对应 CSS 变量 --g-ui-<key>，让玩法界面样式不出现任何字面色值。
     */
    ui?: Record<string, string>;
  };
  font: { display: string; body: string };
  radius: { sm: string; md: string; lg: string; pill: string };
  shadow: { card: string; float: string; pop: string };
  border: { card: string; cardAffordable: string; cardGold: string };
  motion: { fast: string; normal: string };
}

export interface ThemeAssets {
  logo: string;
  background?: string;
  tablePattern?: string;
  // ---- gems_core 槽位（v2.1 起可选）----
  resourceIcons?: Record<ResourceId, string>;
  resourceChips?: Record<ResourceId, string>;
  cardFrames?: Record<string, string>;
  cardBacks?: Record<string, string>;
  cardArtByTier?: Record<string, string>;
  cardArtByTierResource?: Record<string, string>;
  cardArtByCard?: Record<string, string>;
  patronPortrait?: string;
  patronPortraits?: Record<string, string>;
  // v2.1：gems 用 emptySlot/star/victory，grid 用 emptySlot/coin/bolt/trophy，全部可选
  decor?: { emptySlot?: string; star?: string; victory?: string; coin?: string; bolt?: string; trophy?: string };
  audio?: { bgm?: string; click?: string; buy?: string; win?: string };
  // ---- v2.1 grid_core 槽位（全部可选）----
  boardMap?: string;
  fuelIcons?: Record<string, string>;
  fuelTokens?: Record<string, string>;
  plantFrame?: string;
  plantBack?: string;
  plantArtByKind?: Record<string, string>;
  houseTokens?: string[];
  step3Card?: string;
  citySlot?: { empty10: string; empty15: string; empty20: string; house: string };
  /** 城市节点在 boardMap 上的坐标（与 boardMap 的 viewBox 同一坐标系，经典电网为 1000×760）；lx/ly/anchor 可选：城市名标签落点与对齐 */
  cityNodes?: Record<string, { x: number; y: number; lx?: number; ly?: number; anchor?: 'start' | 'middle' | 'end' }>;
  /** grid_core 区域色块形状（键 = region_1..region_6，SVG path d；已裁进国境轮廓，用于未入选区域降饱和） */
  regionShapes?: Record<string, string>;
  /** grid_core 连接线费用数字牌落点（键 = `${cityA}|${cityB}`，与 cityNodes 同坐标系） */
  linkLabels?: Record<string, { x: number; y: number; w?: number }>;
  // ---- v3.1 habitat_core 槽位（全部可选，旧玩法不填行为不变）----
  /** 视觉基准：原型 HTML 的水彩分件，键名与 art.js 的 hexArt/terrIcon/cardArt/pawIcon 对应 */
  habitat?: {
    /** 六色水彩六边形贴片（键 = terr_*，贴进蜂窝格） */
    terrainHexes?: Record<string, string>;
    /** 六色锯齿水彩徽章（键 = terr_*） */
    terrainIcons?: Record<string, string>;
    /** 六色速览筹码（键 = terr_*，与 terrainIcons 同源） */
    terrainChips?: Record<string, string>;
    /** 动物插画池（键 = 分件名，如 cat / bear / fox） */
    cardArtPool?: Record<string, string>;
    /** 每色代表插画（键 = colorHint，即 terr_*） */
    cardArtByHint?: Record<string, string>;
    /** 玩家色爪印（键 = blue/cream/green/pink/purple/yellow） */
    pawIcons?: Record<string, string>;
    /** 蕾丝 / 和纸胶带 / 缎带 / 花枝 / 头像 / 布袋等纸张装饰 */
    paper?: Record<string, string>;
    /** 19 格蜂窝版图底图 */
    boardHex?: string;
    /** 动物卡框 / 卡背 */
    cardFrame?: string;
    cardBack?: string;
    /** 动物方块图标（爪印） */
    cubeIcon?: string;
    /** 蜂窝格位坐标（A 面 river：23 格；与 boardHex 的 viewBox 同一坐标系） */
    cellNodes?: Record<string, { x: number; y: number }>;
    /** 蜂窝格位坐标（B 面 island：25 格） */
    cellNodesIsland?: Record<string, { x: number; y: number }>;
  };
  // ---- v3.3 island_core 槽位（全部可选，旧玩法不填行为不变）----
  /** 货物图标（键 = good_*） */
  goodsIcons?: Record<string, string>;
  /** 岛屿板块图标（键 = plant_* / quarry） */
  tileIcons?: Record<string, string>;
  /** 建筑图标（键 = bld_*，23 键） */
  buildingIcons?: Record<string, string>;
  /** 角色图标（键 = role_*，7 键） */
  roleIcons?: Record<string, string>;
  /** 货船 / 殖民者船（帮工船）/ 私港（小码头）插画 */
  ships?: { cargo?: string; colonist?: string; wharf?: string };
  /** 零散图标：硬币 / 分数筹码 / 殖民者 / 总督 / 贸易站 / 风车 / 牌堆背 / 空槽 */
  misc?: {
    coin?: string;
    vp?: string;
    colonist?: string;
    governor?: string;
    tradingHouse?: string;
    windrose?: string;
    deckBack?: string;
    emptySlot?: string;
  };
}

export interface ThemeManifest {
  schemaVersion: 1;
  skinId: string;
  gameId: string;
  version: string;
  name: string;
  tagline: string;
  styleTag: StyleTag;
  rarity: SkinRarity;
  price: SkinPrice;
  preview: { cover: string; screenshots: string[] };
  minAppVersion?: string;
  vocabulary: ThemeVocabulary;
  logTemplates: Record<string, string>;
  tokens: ThemeTokens;
  assets: ThemeAssets;
}

export const DEFAULT_SKIN_ID = 'cat_patisserie';
/** 默认主题 id（= 默认皮肤的 skinId） */
export const DEFAULT_THEME_ID = DEFAULT_SKIN_ID;

// ---------------------------------------------------------------------------
// ThemePack v3（主题化）：一个主题 = 设计系统 + 品牌 + 每游戏内容包
//   themes/<themeId>/manifest.json      主题级（ThemePackManifest）
//   themes/<themeId>/packs/<gameId>.json 游戏内容包（ThemeGamePack）
// 运行时由 composeThemeManifest() 合成为前端使用的 ThemeManifest（skinId = themeId）。
// ---------------------------------------------------------------------------
export const THEME_SCHEMA_VERSION = 3;

/** 主题级清单：色板/字体/圆角/阴影/动效等设计系统与品牌信息，所有支持的游戏共享 */
export interface ThemePackManifest {
  schemaVersion: 3;
  themeId: string;
  version: string;
  name: string;
  tagline: string;
  styleTag: StyleTag;
  rarity: SkinRarity;
  price: SkinPrice;
  preview: { cover: string; screenshots: string[] };
  /** 同游戏多主题时的默认主题标记（免费默认主题为 true） */
  isDefault?: boolean;
  minAppVersion?: string;
  /** 基础设计 Token（不含游戏专属扩展色；扩展色放在各游戏 pack.tokens 中） */
  tokens: ThemeTokens;
}

/**
 * 游戏内容包对主题品牌的局部覆盖（ThemePack v3.2 可选增量）。
 * 主题级品牌（name / tagline / preview）描述整套主题；当某款游戏在同一主题下需要
 * 自己的封面与标语时（例如《经典主题》下的《林语秘境》），在该游戏的 pack 里填 brand，
 * 由 composeThemeManifest() 合并到合成清单，旧 pack 不填时行为完全不变。
 */
export interface ThemeGameBrand {
  /** 该游戏在本主题下的标语（覆盖主题级 tagline） */
  tagline?: string;
  /** 该游戏在本主题下的预览图（相对主题目录的路径；只覆盖填写的项） */
  preview?: { cover?: string; screenshots?: string[] };
}

/** 游戏内容包：某主题下某一款游戏的术语、日志模板、扩展色与专属资产 */
export interface ThemeGamePack {
  gameId: string;
  /** 该主题是否为这款游戏的默认主题（同一 gameId 下至多一个 pack 标记；未装备主题/装备的主题不支持该游戏时回退到它） */
  isDefault?: boolean;
  /** 该游戏在本主题下的品牌覆盖（可选；不填时沿用主题级 tagline / preview） */
  brand?: ThemeGameBrand;
  vocabulary: ThemeVocabulary;
  logTemplates: Record<string, string>;
  /** 游戏专属扩展色（如 fuel / region / player / resource），合并到主题基础 tokens 之上 */
  tokens?: { color?: Partial<ThemeTokens['color']> };
  assets: ThemeAssets;
}

/** 把主题级清单与游戏内容包合成为运行时 ThemeManifest（前端 ThemeContext 消费的形状） */
export function composeThemeManifest(theme: ThemePackManifest, pack: ThemeGamePack): ThemeManifest {
  const brand = pack.brand;
  return {
    schemaVersion: 1,
    skinId: theme.themeId,
    gameId: pack.gameId,
    version: theme.version,
    name: theme.name,
    tagline: brand?.tagline ?? theme.tagline,
    styleTag: theme.styleTag,
    rarity: theme.rarity,
    price: theme.price,
    preview: {
      cover: brand?.preview?.cover ?? theme.preview.cover,
      screenshots: brand?.preview?.screenshots ?? theme.preview.screenshots,
    },
    vocabulary: pack.vocabulary,
    logTemplates: pack.logTemplates,
    tokens: {
      ...theme.tokens,
      color: { ...theme.tokens.color, ...(pack.tokens?.color ?? {}) },
    },
    assets: pack.assets,
  };
}

/** 主题 Token → CSS 变量名（--g-*） */
export function tokenToCssVars(m: ThemeManifest): Record<string, string> {
  const c = m.tokens.color;
  const vars: Record<string, string> = {
    '--g-bg': c.bg,
    '--g-surface': c.surface,
    '--g-surface-alt': c.surfaceAlt,
    '--g-text': c.text,
    '--g-text-muted': c.textMuted,
    '--g-primary': c.primary,
    '--g-on-primary': c.onPrimary,
    '--g-accent': c.accent,
    '--g-success': c.success,
    '--g-warning': c.warning,
    '--g-danger': c.danger,
    '--g-font-display': m.tokens.font.display,
    '--g-font-body': m.tokens.font.body,
    '--g-radius-sm': m.tokens.radius.sm,
    '--g-radius-md': m.tokens.radius.md,
    '--g-radius-lg': m.tokens.radius.lg,
    '--g-radius-pill': m.tokens.radius.pill,
    '--g-shadow-card': m.tokens.shadow.card,
    '--g-shadow-float': m.tokens.shadow.float,
    '--g-shadow-pop': m.tokens.shadow.pop,
    '--g-border-card': m.tokens.border.card,
    '--g-border-card-affordable': m.tokens.border.cardAffordable,
    '--g-border-card-gold': m.tokens.border.cardGold,
    '--g-motion-fast': m.tokens.motion.fast,
    '--g-motion-normal': m.tokens.motion.normal,
  };
  if (c.bgGradient) vars['--g-bg-gradient'] = c.bgGradient;
  if (c.frame) vars['--g-frame'] = c.frame;
  if (c.accentAlt) vars['--g-accent-alt'] = c.accentAlt;
  for (const [id, v] of Object.entries(c.resource ?? {})) {
    vars[`--g-res-${id}-main`] = v.main;
    vars[`--g-res-${id}-soft`] = v.soft;
  }
  for (const [id, v] of Object.entries(c.fuel ?? {})) {
    const n = id.replace(/^fuel_/, '');
    vars[`--g-fuel-${n}-main`] = v.main;
    vars[`--g-fuel-${n}-soft`] = v.soft;
  }
  for (const [id, v] of Object.entries(c.region ?? {})) {
    const n = id.replace(/^region_/, '');
    vars[`--g-region-${n}`] = v;
  }
  for (const [id, v] of Object.entries(c.regionSoft ?? {})) {
    const n = id.replace(/^region_/, '');
    vars[`--g-region-${n}-soft`] = v;
  }
  (c.player ?? []).forEach((v, i) => {
    vars[`--g-player-${i + 1}`] = v;
  });
  (c.playerSoft ?? []).forEach((v, i) => {
    vars[`--g-player-${i + 1}-soft`] = v;
  });
  /** v3.1：habitat_core 六色地形（--g-terrain-<terrId 去掉前缀>-main/soft） */
  for (const [id, v] of Object.entries(c.terrain ?? {})) {
    const n = id.replace(/^terr_/, '');
    vars[`--g-terrain-${n}-main`] = v.main;
    vars[`--g-terrain-${n}-soft`] = v.soft;
  }
  /** v3.3：island_core 货物色（--g-good-<goodId 去掉 good_->-main/soft） */
  for (const [id, v] of Object.entries(c.goods ?? {})) {
    const n = id.replace(/^good_/, '');
    vars[`--g-good-${n}-main`] = v.main;
    vars[`--g-good-${n}-soft`] = v.soft;
  }
  /** v3.3：island_core 岛屿板块色（--g-tile-<tileId 去掉 plant_->-main/soft） */
  for (const [id, v] of Object.entries(c.tiles ?? {})) {
    const n = id.replace(/^plant_/, '');
    vars[`--g-tile-${n}-main`] = v.main;
    vars[`--g-tile-${n}-soft`] = v.soft;
  }
  /** v3.4：island_core 界面调色板（--g-ui-<key>） */
  for (const [k, v] of Object.entries(c.ui ?? {})) {
    vars[`--g-ui-${k}`] = v;
  }
  return vars;
}
