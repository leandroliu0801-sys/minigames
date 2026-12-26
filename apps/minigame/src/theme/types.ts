/**
 * 主题运行时类型（S2）
 *
 * Raw*：构建期由 tools/theme-pipeline.mjs 生成到 src/generated/theme-meta.ts 的原始数据形状。
 * ThemeRuntime：运行时合并默认主题兜底后、供 Canvas 绘制直接消费的样式对象。
 */

/** 解析后的 CSS box-shadow 单层（Canvas 近似绘制用） */
export type ShadowLayer = {
  inset: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
};

/** 解析后的 CSS border（如 "2px solid #EAD6C4"） */
export type BorderSpec = {
  width: number;
  style: string;
  color: string;
};

export type GradientStop = { at: number; color: string };

export type RawTokens = {
  bgGradient: { raw: string; angle: number; stops: GradientStop[] };
  color: Record<string, string>;
  font: { display: string; body: string };
  radius: { sm: number; md: number; lg: number; pill: number };
  shadow: { card: ShadowLayer[]; float: ShadowLayer[]; pop: ShadowLayer[] };
  border: { card: BorderSpec; cardAffordable: BorderSpec; cardGold: BorderSpec };
  motion: { fast: string; normal: string };
};

export type RawPackMeta = {
  gameId: string;
  gameTitle: string;
  tagline: string;
  meta: string;
  section: string;
  coverKey: string;
  cover: string;
  vocab: Record<string, string>;
};

export type RawThemeMeta = {
  themeId: string;
  name: string;
  tagline: string;
  styleTag: string;
  styleLabel: string;
  isDefault: boolean;
  rarity: string;
  coverKey: string;
  cover: string;
  tokens: RawTokens;
  packs: Record<string, RawPackMeta>;
  fallbacks?: string[];
};

export type ThemeMetaFile = {
  defaultThemeId: string;
  themeOrder: string[];
  themes: Record<string, RawThemeMeta>;
};

/** 大厅里的一个玩法（由当前主题的 pack 派生；无 pack 时用占位数据） */
export type LobbyGame = {
  gameId: string;
  /** 玩法标题（随主题变：喵喵甜品屋 ↔ 璀璨宝石） */
  title: string;
  /** 副标题 / 卡片 tagline 胶囊（pack.brand.tagline ?? 主题 tagline） */
  sub: string;
  /** 卡片 meta 胶囊（已按 " · " 拆段并补齐 {n} / 第 3 枚类型标签） */
  meta: string[];
  /** 玩法分区标题（pack ui["lobby.section"] ?? 基础文案） */
  section: string;
  /** 封面图路径（pack.brand.preview.cover ?? 主题封面） */
  cover: string;
  coverKey: string;
  /** 该玩法在当前主题下是否有真实 pack（gizmos_core 在 S8 前为 false） */
  hasPack: boolean;
  /** 原始词汇表（供 t(key) 查询与缺省回退） */
  vocab: Record<string, string>;
};

/** 运行时主题对象：既有 S1 绘制用的扁平字段，也有完整的 tokens 结构 */
export type ThemeRuntime = {
  themeId: string;
  name: string;
  tagline: string;
  styleTag: string;
  styleLabel: string;
  isDefault: boolean;
  rarity: string;

  /** 主题封面路径（images/cover_<themeId>.png） */
  cover: string;
  coverKey: string;

  /** 背景渐变 */
  bgGradient: string;
  bgStops: GradientStop[];
  bgAngle: number;

  /** 颜色 tokens（含 cat 的 warning/danger 与 classic 的 frame/accentAlt 等扩展色） */
  colors: Record<string, string>;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;

  /** 圆角 tokens（px） */
  radius: { sm: number; md: number; lg: number; pill: number };
  radiusSm: number;
  radiusMd: number;
  radiusLg: number;

  /** 阴影 / 描边 / 动效 tokens */
  shadow: { card: ShadowLayer[]; float: ShadowLayer[]; pop: ShadowLayer[] };
  border: { card: BorderSpec; cardAffordable: BorderSpec; cardGold: BorderSpec };
  motion: { fast: string; normal: string };

  /** 字体栈 */
  font: { display: string; body: string };
  fontDisplay: string;
  fontBody: string;

  /** 当前主题下的 5 个玩法（按注册表顺序） */
  games: LobbyGame[];

  /** 该主题是否有缺 key 回退（构建期记录；运行时也会追加） */
  fallbacks: string[];
};
