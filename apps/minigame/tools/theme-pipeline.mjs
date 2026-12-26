#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 主题资产管线 + 主题元数据生成（S2）
 *
 * 构建期（tools/build.mjs 调用）做三件事：
 *   1) 资产物化：按 `themes/<themeId>/manifest.json` 的 `preview.cover` 与各 pack 的
 *      `brand.preview.cover` 声明的封面，经 assets.mjs 栅格化/复制到 `src/images/`：
 *        - 主题封面：cover_<themeId>.png
 *        - 玩法品牌封面（个别主题为某个玩法单独声明，如经典主题的自然和弦/波多黎各）：
 *          cover_<themeId>_<gameId>.png
 *      各玩法的盘面/卡牌等 pack.assets 资产由 S5 起在对应分包内用同一个 materializeAsset 物化。
 *   2) 主题校验（theme:check 逻辑接入构建）：逐主题检查必需 token 与 pack 词汇 key；
 *      缺失的 key 回退到默认主题（cat_patisserie）并打印告警，绝不因缺 key 让构建失败或运行时白屏。
 *   3) 生成 `src/generated/theme-meta.ts`：把两套主题的 tokens（解析成 Canvas 可直接用的数值/结构）、
 *      封面/资产路径、各玩法 pack 的大厅词汇（gameTitle / tagline / lobby.meta / lobby.section）
 *      打包成可被 esbuild 打进主包的 TS 模块（运行时由 src/theme/ 消费）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT, REPO_ROOT, SRC_IMAGES, materializeAsset } from './assets.mjs';

export const THEME_IDS = ['cat_patisserie', 'classic_grid'];
export const GAME_ORDER = ['gems_core', 'grid_core', 'habitat_core', 'island_core', 'gizmos_core'];

/** 对齐 apps/web/src/platform/i18n.ts 的 skins.style.* 文案 */
const STYLE_LABELS = {
  'soft-cute': '软萌手绘',
  'flat-cute': '扁平可爱',
  plush: '毛毡质感',
  pixel: '像素风',
  'retro-fantasy': '复古奇幻',
};

/** 必需 token 路径（缺失 → 回退默认主题 + 告警） */
const REQUIRED_TOKEN_PATHS = [
  'color.bg',
  'color.bgGradient',
  'color.surface',
  'color.surfaceAlt',
  'color.text',
  'color.textMuted',
  'color.primary',
  'color.onPrimary',
  'color.accent',
  'color.success',
  'color.warning',
  'color.danger',
  'font.display',
  'font.body',
  'radius.sm',
  'radius.md',
  'radius.lg',
  'radius.pill',
  'shadow.card',
  'shadow.float',
  'shadow.pop',
  'border.card',
  'border.cardAffordable',
  'border.cardGold',
  'motion.fast',
  'motion.normal',
  'preview.cover',
];

/** 连默认主题都缺 key 时的最后兜底（取自 cat_patisserie 的真实 tokens，保证不白屏） */
const HARD_FALLBACK_TOKENS = {
  color: {
    bg: '#FFF4E8',
    bgGradient: 'linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%)',
    surface: '#FFFDF9',
    surfaceAlt: '#FFF1E3',
    text: '#5B4636',
    textMuted: '#9C8878',
    primary: '#FF8FA3',
    onPrimary: '#FFFFFF',
    accent: '#FFC857',
    success: '#7BC47F',
    warning: '#F6B26B',
    danger: '#F28B82',
  },
  font: {
    display: '"PingFang SC", sans-serif',
    body: '"PingFang SC", sans-serif',
  },
  radius: { sm: '12px', md: '18px', lg: '26px', pill: '999px' },
  shadow: {
    card: '0 2px 0 rgba(155, 120, 90, .18)',
    float: '0 8px 24px rgba(255, 143, 163, .25)',
    pop: '0 12px 32px rgba(91, 70, 54, .18)',
  },
  border: {
    card: '2px solid #EAD6C4',
    cardAffordable: '2.5px solid #7BC47F',
    cardGold: '2.5px dashed #F2B544',
  },
  motion: { fast: '120ms ease-out', normal: '220ms cubic-bezier(.34,1.56,.64,1)' },
  preview: { cover: 'preview/cover.svg' },
};

function getPath(obj, p) {
  return p.split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);
}

/** 顶层逗号切分（尊重括号内的逗号，如 rgba(1, 2, 3, .5)） */
function splitTopLevel(str) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      out.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(str.slice(start).trim());
  return out.filter(Boolean);
}

/** 把 `.18` 这种省略前导 0 的 alpha 规范化成 `0.18`，Canvas 颜色解析更稳 */
function normalizeColor(color) {
  return color.replace(/(^|[\s,(])\.(\d+)/g, '$10.$2').trim();
}

/** linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%) → { raw, angle, stops } */
function parseGradient(str) {
  const raw = String(str).trim();
  const m = raw.match(/^linear-gradient\((.*)\)$/i);
  const fallback = { raw, angle: 160, stops: [{ at: 0, color: '#FFF7EC' }, { at: 1, color: '#FFE9D6' }] };
  if (!m) return fallback;
  const parts = splitTopLevel(m[1]);
  let angle = 160;
  const stops = [];
  for (const part of parts) {
    const am = part.match(/^(-?\d+(?:\.\d+)?)deg$/);
    if (am) {
      angle = Number(am[1]);
      continue;
    }
    const sm = part.match(/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-zA-Z]+)\s+(-?\d+(?:\.\d+)?)%$/);
    if (sm) {
      stops.push({ at: Number(sm[2]) / 100, color: normalizeColor(sm[1]) });
    } else if (/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-zA-Z]+)$/.test(part)) {
      stops.push({ at: null, color: normalizeColor(part) });
    }
  }
  if (!stops.length) return fallback;
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].at === null) stops[i].at = stops.length === 1 ? 0 : i / (stops.length - 1);
  }
  if (stops.length === 1) stops.push({ ...stops[0], at: 1 });
  return { raw, angle, stops };
}

/** "12px" → 12；"999px" → 999；纯数字直接返回 */
function parseRadiusPx(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const m = String(v ?? '').match(/^(-?\d+(?:\.\d+)?)px$/);
  return m ? Number(m[1]) : fallback;
}

/**
 * CSS box-shadow → ShadowLayer[]（Canvas 近似绘制用）
 * "0 2px 0 rgba(155, 120, 90, .18)" → [{ inset:false, x:0, y:2, blur:0, spread:0, color }]
 * "inset 0 0 0 2px #fbf3df, inset 0 0 0 3px rgba(176,106,51,.32), 0 2px 0 rgba(60,40,20,.2)"
 */
function parseShadow(str) {
  const raw = String(str).trim();
  const layers = [];
  for (const part of splitTopLevel(raw)) {
    const inset = /(^|\s)inset(\s|$)/.test(part);
    // 颜色 = hex 或 rgb()/rgba()（可能在开头或结尾）
    let color = '';
    let rest = part;
    const colorMatch = rest.match(/(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))/);
    if (colorMatch) {
      color = normalizeColor(colorMatch[1]);
      rest = rest.replace(colorMatch[0], ' ');
    } else {
      const named = rest.replace(/(^|\s)inset(\s|$)/, ' ').match(/\b(black|white|gray|grey|red|blue|green|yellow|orange|purple|pink|brown|transparent)\b/i);
      if (named) {
        color = named[1];
        rest = rest.replace(named[0], ' ');
      } else {
        color = '#000000';
      }
    }
    const nums = rest
      .replace(/(^|\s)inset(\s|$)/, ' ')
      .match(/-?\d+(?:\.\d+)?(?:px)?/g)
      ?.map((n) => Number(n.replace('px', ''))) ?? [];
    const [x = 0, y = 0, blur = 0, spread = 0] = nums;
    layers.push({ inset, x, y, blur, spread, color });
  }
  return layers.length ? layers : [{ inset: false, x: 0, y: 2, blur: 0, spread: 0, color: 'rgba(0,0,0,0.2)' }];
}

/** "2.5px dashed #F2B544" → { width, style, color } */
function parseBorder(str) {
  const raw = String(str).trim();
  const m = raw.match(/^(\d+(?:\.\d+)?)px\s+(solid|dashed|dotted)\s+(.+)$/i);
  if (!m) return { width: 2, style: 'solid', color: normalizeColor(raw) || '#7a4d28' };
  return { width: Number(m[1]), style: m[2].toLowerCase(), color: normalizeColor(m[3]) };
}

/**
 * 把 manifest 归一化成 Canvas 可用的 tokens；缺 key 用默认主题（或硬兜底）补齐并记入 fallbacks。
 * 纯函数，不读写文件——便于自检与单测。
 */
function normalizeThemeTokens(manifest, defaultManifest) {
  const fallbacks = [];
  const pid = manifest && manifest.themeId ? manifest.themeId : '(unknown)';
  const pick = (p) => {
    const isRootPath = p === 'preview.cover';
    const own = isRootPath ? getPath(manifest, p) : getPath(manifest && manifest.tokens, p);
    if (own !== undefined && own !== null && own !== '') return own;
    const def = isRootPath ? getPath(defaultManifest, p) : getPath(defaultManifest && defaultManifest.tokens, p);
    const hard = getPath(HARD_FALLBACK_TOKENS, p);
    fallbacks.push({ key: p, fallback: def !== undefined && def !== null && def !== '' ? '默认主题' : '硬兜底' });
    return def !== undefined && def !== null && def !== '' ? def : hard;
  };

  // 逐个必需 key 过一遍（即使不缺失也保持稳定顺序；缺的会 push 到 fallbacks）
  const values = {};
  for (const p of REQUIRED_TOKEN_PATHS) values[p] = pick(p);

  const color = { ...(HARD_FALLBACK_TOKENS.color), ...((defaultManifest && defaultManifest.tokens && defaultManifest.tokens.color) || {}), ...((manifest && manifest.tokens && manifest.tokens.color) || {}) };
  for (const p of REQUIRED_TOKEN_PATHS) {
    if (p.startsWith('color.')) color[p.slice('color.'.length)] = values[p];
  }

  const gradient = parseGradient(values['color.bgGradient']);
  const radius = {
    sm: parseRadiusPx(values['radius.sm'], 12),
    md: parseRadiusPx(values['radius.md'], 18),
    lg: parseRadiusPx(values['radius.lg'], 26),
    pill: parseRadiusPx(values['radius.pill'], 999),
  };

  const tokens = {
    bgGradient: gradient,
    color,
    font: { display: String(values['font.display']), body: String(values['font.body']) },
    radius,
    shadow: {
      card: parseShadow(values['shadow.card']),
      float: parseShadow(values['shadow.float']),
      pop: parseShadow(values['shadow.pop']),
    },
    border: {
      card: parseBorder(values['border.card']),
      cardAffordable: parseBorder(values['border.cardAffordable']),
      cardGold: parseBorder(values['border.cardGold']),
    },
    motion: { fast: String(values['motion.fast']), normal: String(values['motion.normal']) },
  };

  return { tokens, fallbacks, themeId: pid };
}

/**
 * 归一化单个玩法的 pack 大厅词汇；pack 或其中 key 缺失时回退默认主题的同名 pack，并记录 fallbacks。
 */
function normalizePack(themeId, gameId, pack, defaultPack, manifestTagline, defaultManifestTagline) {
  const fallbacks = [];
  const warn = (key) => fallbacks.push({ key: `packs.${gameId}.${key}`, fallback: defaultPack ? '默认主题' : '硬兜底' });
  const vocab = (pack && pack.vocabulary) || {};
  const ui = vocab.ui || {};
  const dVocab = (defaultPack && defaultPack.vocabulary) || {};
  const dUi = dVocab.ui || {};

  const gameTitleRaw = vocab.gameTitle;
  const gameTitle = gameTitleRaw || dVocab.gameTitle || gameId;
  if (!gameTitleRaw) warn('vocabulary.gameTitle');

  const metaRaw = ui['lobby.meta'];
  const meta = metaRaw || dUi['lobby.meta'] || '';
  if (!metaRaw) warn('vocabulary.ui["lobby.meta"]');

  const sectionRaw = ui['lobby.section'];
  const section = sectionRaw || dUi['lobby.section'] || '今天想开哪一局？';
  if (!sectionRaw) warn('vocabulary.ui["lobby.section"]');

  const brand = pack && pack.brand ? pack.brand : null;
  const taglineRaw = brand && typeof brand.tagline === 'string' ? brand.tagline : null;
  const tagline = taglineRaw || manifestTagline || defaultManifestTagline || '';
  if (!tagline) warn('tagline');

  const brandCover = brand && brand.preview && typeof brand.preview.cover === 'string' ? brand.preview.cover : null;

  return {
    pack: {
      gameId,
      gameTitle,
      tagline,
      meta,
      section,
      brandCoverRel: brandCover,
      vocab: {
        gameTitle,
        tagline,
        'lobby.meta': meta,
        'lobby.section': section,
      },
    },
    fallbacks,
  };
}

/** 连默认主题都缺资源色时的硬兜底（取自 cat_patisserie packs/gems_core.json） */
const HARD_RES_COLORS = {
  res_1: { main: '#FFE9C7', soft: '#FFF6E6' },
  res_2: { main: '#8E9BFF', soft: '#E6E9FF' },
  res_3: { main: '#9BD48A', soft: '#E8F6E2' },
  res_4: { main: '#FF7A93', soft: '#FFE4EA' },
  res_5: { main: '#9C6B4E', soft: '#F0E2D8' },
  wild: { main: '#FFC857', soft: '#FFF3D1' },
};

const GEMS_ASSET_IDS = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];

/** gems 分包资产栅格化宽度（按 pack.assets 的一级 key 取；未列出的 128） */
const GEMS_ASSET_WIDTHS = {
  background: 500,
  logo: 160,
  resourceIcons: 64,
  resourceChips: 96,
  cardFrames: 192,
  cardBacks: 96,
  cardArtByTier: 192,
  cardArtByTierResource: 192,
  cardArtByCard: 192,
  patronPortrait: 96,
  patronPortraits: 96,
  decor: 72,
};

const GEMS_ASSET_PREFIX = 'assets/gems_core/';

/**
 * S5：gems 分包的资产物化 + 游戏内主题数据（src/generated/gems-theme-data.ts）
 *  - 把两套主题 packs/gems_core.json 的 pack.assets 全部物化到 src/games/gems/assets/<themeId>/（SVG → PNG，位图原样复制）；
 *  - 汇总游戏内词汇（vocabulary.ui / resources / tiers / terms / patronNames / phrases / scoreUnit）、
 *    日志模板 logTemplates、资源色 tokens.color.resource、资产路径表（dist 相对路径）；
 *  - 缺 key 一律回退默认主题 pack 并记入告警（与主题管线同口径）。
 *  只被 gems 分包（src/games/gems/*）消费，不进主包。
 */
function runGemsSubpackagePipeline(manifests, defaultId, warn) {
  const outputs = [];
  const warnings = [];
  const assetsRoot = path.join(APP_ROOT, 'src/games/gems/assets');
  fs.rmSync(assetsRoot, { recursive: true, force: true });
  fs.mkdirSync(assetsRoot, { recursive: true });

  const cache = new Map();
  const materializeOne = (themeId, srcRel, width) => {
    const key = `${themeId}|${srcRel}|${width}`;
    if (cache.has(key)) return cache.get(key);
    const srcAbs = path.join(REPO_ROOT, 'themes', themeId, srcRel);
    const rel = srcRel.startsWith(GEMS_ASSET_PREFIX) ? srcRel.slice(GEMS_ASSET_PREFIX.length) : srcRel.replace(/^[^/]+\//, '');
    const ext = path.extname(rel).toLowerCase();
    const outRel = ext === '.svg' ? `${rel.slice(0, -4)}.png` : rel;
    const dstAbs = path.join(assetsRoot, themeId, outRel);
    const out = materializeAsset(srcAbs, dstAbs, { width });
    const distRel = `games/gems/assets/${themeId}/${outRel}`;
    outputs.push({ themeId, gameId: 'gems_core', asset: `games/gems/assets/${themeId}/${outRel}`, from: `themes/${themeId}/${srcRel}`, ...out });
    cache.set(key, distRel);
    return distRel;
  };

  /** 递归遍历 pack.assets：一级 key 决定栅格化宽度，叶子路径替换为 dist 相对路径 */
  const mapAssets = (themeId, node, topKey) => {
    if (typeof node === 'string') return node ? materializeOne(themeId, node, GEMS_ASSET_WIDTHS[topKey] || 128) : '';
    if (node && typeof node === 'object') {
      const out = {};
      for (const k of Object.keys(node)) out[k] = mapAssets(themeId, node[k], topKey || k);
      return out;
    }
    return node;
  };

  const readPack = (themeId) => {
    const file = path.join(REPO_ROOT, 'themes', themeId, 'packs/gems_core.json');
    return fs.existsSync(file) ? readJson(file) : null;
  };
  const defaultPack = readPack(defaultId);
  if (!defaultPack) throw new Error(`[theme-pipeline] 找不到默认主题 ${defaultId} 的 packs/gems_core.json`);

  const gemsThemes = {};
  const order = [];
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const pack = readPack(id);
    if (!pack) {
      warn(`${id} 缺少 packs/gems_core.json，gems 分包该主题回退默认主题数据`);
      continue;
    }
    const ownWarn = (label) => {
      warn(`${id} 的 gems_core pack 缺少 ${label}，已回退默认主题 ${defaultId}`);
    };

    const V = pack.vocabulary || {};
    const DV = defaultPack.vocabulary || {};
    const pick = (label, getter, fallback) => {
      const own = getter(V);
      if (own !== undefined && own !== null && own !== '') return own;
      ownWarn(`vocabulary.${label}`);
      const def = getter(DV);
      return def !== undefined && def !== null && def !== '' ? def : fallback;
    };

    // ui 文案：以默认主题为底、本主题覆盖；本主题缺 key 记告警（运行时取到的是默认主题文案）
    const ownUi = V.ui || {};
    const defUi = DV.ui || {};
    const ui = { ...defUi, ...ownUi };
    for (const k of Object.keys(defUi)) {
      if (ownUi[k] === undefined) ownWarn(`vocabulary.ui["${k}"]`);
    }
    const ownLog = pack.logTemplates || {};
    const defLog = defaultPack.logTemplates || {};
    const logTemplates = { ...defLog, ...ownLog };
    for (const k of Object.keys(defLog)) {
      if (ownLog[k] === undefined) ownWarn(`logTemplates.${k}`);
    }

    // 资源色 tokens.color.resource
    const ownRes = (pack.tokens && pack.tokens.color && pack.tokens.color.resource) || {};
    const defRes = (defaultPack.tokens && defaultPack.tokens.color && defaultPack.tokens.color.resource) || {};
    const resColors = {};
    for (const rid of GEMS_ASSET_IDS) {
      const own = ownRes[rid];
      if (own && own.main && own.soft) {
        resColors[rid] = { main: String(own.main), soft: String(own.soft) };
      } else {
        ownWarn(`tokens.color.resource.${rid}`);
        const def = defRes[rid];
        resColors[rid] = def ? { main: String(def.main), soft: String(def.soft) } : { ...HARD_RES_COLORS[rid] };
      }
    }

    // 资产物化（pack.assets 缺失时回退默认主题的 pack.assets）
    let srcPack = pack;
    let assetTheme = id;
    if (!pack.assets || !Object.keys(pack.assets).length) {
      ownWarn('assets');
      srcPack = defaultPack;
      assetTheme = defaultId;
    }
    const assets = mapAssets(assetTheme, srcPack.assets || {}, '');

    gemsThemes[id] = {
      themeId: id,
      gameTitle: pick('gameTitle', (v) => v.gameTitle, id),
      scoreUnit: pick('scoreUnit', (v) => v.scoreUnit, ''),
      patronTitle: pick('patronTitle', (v) => v.patronTitle, ''),
      tiers: pick('tiers', (v) => v.tiers, ['1', '2', '3']),
      terms: pick('terms', (v) => v.terms, {}),
      resources: pick('resources', (v) => v.resources, {}),
      cardNamePattern: pick('cardNamePattern', (v) => v.cardNamePattern, '{tier}·{resource}'),
      patronNames: pick('patronNames', (v) => v.patronNames, {}),
      botNames: pick('botNames', (v) => v.botNames, ['小满', '栗子', '阿柚']),
      botChat: pick('botChat', (v) => v.botChat, ['大家好呀～']),
      phrases: pick('phrases', (v) => v.phrases, {}),
      ui,
      logTemplates,
      resColors,
      assets,
    };
    order.push(id);
    log(`gems 分包管线 ${id}: 物化资产 ${[...cache.keys()].filter((k) => k.startsWith(`${assetTheme}|`)).length} 项引用 → src/games/gems/assets/${id}（词表 ${Object.keys(ui).length} 条）`);
  }

  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const file = path.join(generatedDir, 'gems-theme-data.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */
/* 数据来源：themes/{${order.join(',')}}/packs/gems_core.json（仅被 gems 分包消费，不进主包） */
export type GemsResColor = { main: string; soft: string };
export type GemsThemeData = {
  themeId: string;
  gameTitle: string;
  scoreUnit: string;
  patronTitle: string;
  tiers: string[];
  terms: Record<string, string>;
  resources: Record<string, { label: string; short: string }>;
  cardNamePattern: string;
  patronNames: Record<string, string>;
  botNames: string[];
  botChat: string[];
  phrases: Record<string, string>;
  ui: Record<string, string>;
  logTemplates: Record<string, string>;
  resColors: Record<string, GemsResColor>;
  assets: Record<string, any>;
};
export const GEMS_THEME_ORDER: string[] = ${JSON.stringify(order)};
export const GEMS_THEME_DATA: Record<string, GemsThemeData> = ${JSON.stringify(gemsThemes, null, 2)};
`;
  fs.writeFileSync(file, content);
  const totalBytes = outputs.filter((o) => o.asset.startsWith('games/gems/assets/')).reduce((n, o) => n + o.bytes, 0);
  log(`生成 src/generated/gems-theme-data.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${order.length} 套主题，物化 gems 资产 ${outputs.filter((o) => o.asset.startsWith('games/gems/assets/')).length} 个文件共 ${(totalBytes / 1024).toFixed(1)} KB）`);
  return { outputs, warnings, order };
}


const GIZMOS_COLORS = ['red', 'yellow', 'blue', 'black'];
const GIZMOS_ASSET_WIDTHS = {
  background: 500,
  logo: 160,
  resourceIcons: 64,
  resourceChips: 128,
  cardFrames: 192,
  cardBacks: 192,
  decor: 96,
  cardArt: 480,
};
const GIZMOS_ASSET_PREFIX = 'assets/gizmos_core/';

/**
 * S8：gizmos 分包的资产物化 + 游戏内主题数据（src/generated/gizmos-theme-data.ts）
 *  - 把两套主题 packs/gizmos_core.json 的 pack.assets 全部物化到 src/games/gizmos/assets/<themeId>/（SVG → PNG，位图原样复制）；
 *  - 汇总游戏内词汇（vocabulary.ui / resources / tiers / terms / cardNames / cardTypeNames / templates / botNames / botChat / scoreUnit）、
 *    日志模板 logTemplates、爆珠色 tokens.color.gem、资产路径表（dist 相对路径）；
 *  - 缺 key 一律回退默认主题 pack 并记入告警（与主题管线同口径）。
 *  只被 gizmos 分包（src/games/gizmos/*）消费，不进主包。
 */
function runGizmosSubpackagePipeline(manifests, defaultId, warn) {
  const outputs = [];
  const assetsRoot = path.join(APP_ROOT, 'src/games/gizmos/assets');
  fs.rmSync(assetsRoot, { recursive: true, force: true });
  fs.mkdirSync(assetsRoot, { recursive: true });

  const cache = new Map();
  const materializeOne = (themeId, srcRel, width) => {
    const key = `${themeId}|${srcRel}|${width}`;
    if (cache.has(key)) return cache.get(key);
    const srcAbs = path.join(REPO_ROOT, 'themes', themeId, srcRel);
    const rel = srcRel.startsWith(GIZMOS_ASSET_PREFIX)
      ? srcRel.slice(GIZMOS_ASSET_PREFIX.length)
      : srcRel.replace(/^[^/]+\//, '');
    const ext = path.extname(rel).toLowerCase();
    const outRel = ext === '.svg' ? `${rel.slice(0, -4)}.png` : rel;
    const dstAbs = path.join(assetsRoot, themeId, outRel);
    const out = materializeAsset(srcAbs, dstAbs, { width });
    const distRel = `games/gizmos/assets/${themeId}/${outRel}`;
    outputs.push({ themeId, gameId: 'gizmos_core', asset: distRel, from: `themes/${themeId}/${srcRel}`, ...out });
    cache.set(key, distRel);
    return distRel;
  };

  const mapAssets = (themeId, node, topKey) => {
    if (typeof node === 'string') return node ? materializeOne(themeId, node, GIZMOS_ASSET_WIDTHS[topKey] || 128) : '';
    if (node && typeof node === 'object') {
      const out = {};
      for (const k of Object.keys(node)) out[k] = mapAssets(themeId, node[k], topKey || k);
      return out;
    }
    return node;
  };

  const readPack = (themeId) => {
    const file = path.join(REPO_ROOT, 'themes', themeId, 'packs/gizmos_core.json');
    return fs.existsSync(file) ? readJson(file) : null;
  };
  const defaultPack = readPack(defaultId);
  if (!defaultPack) throw new Error(`[theme-pipeline] 找不到默认主题 ${defaultId} 的 packs/gizmos_core.json`);

  const gizmosThemes = {};
  const order = [];
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const pack = readPack(id);
    if (!pack) {
      warn(`${id} 缺少 packs/gizmos_core.json，gizmos 分包该主题回退默认主题数据`);
      continue;
    }
    const ownWarn = (label) => {
      warn(`${id} 的 gizmos_core pack 缺少 ${label}，已回退默认主题 ${defaultId}`);
    };

    const V = pack.vocabulary || {};
    const DV = defaultPack.vocabulary || {};
    const pick = (label, getter, fallback) => {
      const own = getter(V);
      if (own !== undefined && own !== null && own !== '') return own;
      ownWarn(`vocabulary.${label}`);
      const def = getter(DV);
      return def !== undefined && def !== null && def !== '' ? def : fallback;
    };

    const ownUi = V.ui || {};
    const defUi = DV.ui || {};
    const ui = { ...defUi, ...ownUi };
    for (const k of Object.keys(defUi)) {
      if (ownUi[k] === undefined) ownWarn(`vocabulary.ui["${k}"]`);
    }
    const ownLog = pack.logTemplates || {};
    const defLog = defaultPack.logTemplates || {};
    const logTemplates = { ...defLog, ...ownLog };
    for (const k of Object.keys(defLog)) {
      if (ownLog[k] === undefined) ownWarn(`logTemplates.${k}`);
    }

    const ownRes = (pack.tokens && pack.tokens.color && pack.tokens.color.gem) || {};
    const defRes = (defaultPack.tokens && defaultPack.tokens.color && defaultPack.tokens.color.gem) || {};
    const resColors = {};
    for (const c of GIZMOS_COLORS) {
      const own = ownRes[c];
      if (own && own.main && own.soft) {
        resColors[c] = { main: String(own.main), soft: String(own.soft), deep: String(own.deep || own.main) };
      } else {
        ownWarn(`tokens.color.gem.${c}`);
        const def = defRes[c];
        resColors[c] = def
          ? { main: String(def.main), soft: String(def.soft), deep: String(def.deep || def.main) }
          : { main: '#FF7A93', soft: '#FFE4EA', deep: '#D95B75' };
      }
    }

    let srcPack = pack;
    let assetTheme = id;
    if (!pack.assets || !Object.keys(pack.assets).length) {
      ownWarn('assets');
      srcPack = defaultPack;
      assetTheme = defaultId;
    }
    const assets = mapAssets(assetTheme, srcPack.assets || {}, '');

    gizmosThemes[id] = {
      themeId: id,
      gameTitle: pick('gameTitle', (v) => v.gameTitle, id),
      scoreUnit: pick('scoreUnit', (v) => v.scoreUnit, ''),
      tiers: pick('tiers', (v) => v.tiers, ['1', '2', '3']),
      terms: pick('terms', (v) => v.terms, {}),
      resources: pick('resources', (v) => v.resources, {}),
      cardNames: pick('cardNames', (v) => v.cardNames, {}),
      cardTypeNames: pick('cardTypeNames', (v) => v.cardTypeNames, {}),
      templates: pick('templates', (v) => v.templates, { trigger: {}, effect: {} }),
      botNames: pick('botNames', (v) => v.botNames, ['小满', '栗子', '阿柚']),
      botChat: pick('botChat', (v) => v.botChat, ['大家好呀～']),
      ui,
      logTemplates,
      resColors,
      assets,
    };
    order.push(id);
    log(`gizmos 分包管线 ${id}: 物化资产 ${[...cache.keys()].filter((k) => k.startsWith(`${assetTheme}|`)).length} 项引用 → src/games/gizmos/assets/${id}（词表 ${Object.keys(ui).length} 条，卡名 ${Object.keys(gizmosThemes[id].cardNames).length} 个）`);
  }

  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const file = path.join(generatedDir, 'gizmos-theme-data.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */
/* 数据来源：themes/{${order.join(',')}}/packs/gizmos_core.json（仅被 gizmos 分包消费，不进主包） */
export type GizmosResColor = { main: string; soft: string; deep: string };
export type GizmosThemeData = {
  themeId: string;
  gameTitle: string;
  scoreUnit: string;
  tiers: string[];
  terms: Record<string, string>;
  resources: Record<string, { label: string; short: string }>;
  cardNames: Record<string, string>;
  cardTypeNames: Record<string, string>;
  templates: { trigger: Record<string, string>; effect: Record<string, string> };
  botNames: string[];
  botChat: string[];
  ui: Record<string, string>;
  logTemplates: Record<string, string>;
  resColors: Record<string, GizmosResColor>;
  assets: Record<string, any>;
};
export const GIZMOS_THEME_ORDER: string[] = ${JSON.stringify(order)};
export const GIZMOS_THEME_DATA: Record<string, GizmosThemeData> = ${JSON.stringify(gizmosThemes, null, 2)};
`;
  fs.writeFileSync(file, content);
  const gOutputs = outputs.filter((o) => o.asset.startsWith('games/gizmos/assets/'));
  const totalBytes = gOutputs.reduce((n, o) => n + o.bytes, 0);
  log(`生成 src/generated/gizmos-theme-data.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${order.length} 套主题，物化 gizmos 资产 ${gOutputs.length} 个文件共 ${(totalBytes / 1024).toFixed(1)} KB）`);
  return { outputs, warnings: [], order };
}

const GRID_FUELS = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4'];
const GRID_REGIONS = ['region_1', 'region_2', 'region_3', 'region_4', 'region_5', 'region_6'];
const GRID_ASSET_WIDTHS = {
  logo: 360,
  background: 750,
  boardMap: 1600,
  fuelIcons: 64,
  fuelTokens: 48,
  plantFrame: 240,
  plantBack: 200,
  plantArtByKind: 320,
  plantCards: 480,
  houseTokens: 56,
  step3Card: 200,
  decor: 96,
};
/** 地图几何数据不物化，原样进生成数据 */
const GRID_PASSTHROUGH_ASSETS = ['cityNodes', 'regionShapes', 'linkLabels'];
const GRID_ASSET_PREFIX = 'assets/grid_core/';
const HARD_GRID_COLORS = {
  fuel: {
    fuel_1: { main: '#6a5140', soft: '#e7dbc8' },
    fuel_2: { main: '#3b4852', soft: '#d6dde1' },
    fuel_3: { main: '#c49a2c', soft: '#f3e8c3' },
    fuel_4: { main: '#b0402f', soft: '#f0d5cc' },
  },
  region: { region_1: '#8a68a6', region_2: '#3f7a62', region_3: '#c79a3a', region_4: '#b4553f', region_5: '#7b5638', region_6: '#7d9450' },
  regionSoft: { region_1: '#e3d6e6', region_2: '#d2e2d8', region_3: '#f0e2bb', region_4: '#eed4c6', region_5: '#e4d5c2', region_6: '#e3e8cb' },
  player: ['#b8483a', '#3c6da4', '#4d8a4f', '#d2a32e'],
  playerSoft: ['#f2d7cf', '#d7e1ee', '#d9e7d0', '#f4e8c2'],
};

/**
 * S9：grid 分包的资产物化 + 游戏内主题数据（src/generated/grid-theme-data.ts）
 *  - 把两套主题 packs/grid_core.json 的 pack.assets 物化到 src/games/grid/assets/<themeId>/；
 *    cityNodes / regionShapes / linkLabels 为地图几何数据，原样保留；
 *  - 汇总词汇（ui / terms / fuels / regions / cities / botNames / botChat）、日志模板、燃料/区域/玩家色、
 *    资产路径表（dist 相对路径）；缺 key 一律回退默认主题 pack 并记入告警。
 *  只被 grid 分包（src/games/grid/*）消费，不进主包。
 */
function runGridSubpackagePipeline(manifests, defaultId, warn) {
  const outputs = [];
  const assetsRoot = path.join(APP_ROOT, 'src/games/grid/assets');
  fs.rmSync(assetsRoot, { recursive: true, force: true });
  fs.mkdirSync(assetsRoot, { recursive: true });

  const cache = new Map();
  const materializeOne = (themeId, srcRel, width) => {
    const key = `${themeId}|${srcRel}|${width}`;
    if (cache.has(key)) return cache.get(key);
    const srcAbs = path.join(REPO_ROOT, 'themes', themeId, srcRel);
    const rel = srcRel.startsWith(GRID_ASSET_PREFIX) ? srcRel.slice(GRID_ASSET_PREFIX.length) : srcRel.replace(/^[^/]+\//, '');
    const ext = path.extname(rel).toLowerCase();
    const outRel = ext === '.svg' ? `${rel.slice(0, -4)}.png` : rel;
    const dstAbs = path.join(assetsRoot, themeId, outRel);
    const out = materializeAsset(srcAbs, dstAbs, { width });
    const distRel = `games/grid/assets/${themeId}/${outRel}`;
    outputs.push({ themeId, gameId: 'grid_core', asset: distRel, from: `themes/${themeId}/${srcRel}`, ...out });
    cache.set(key, distRel);
    return distRel;
  };

  const mapAssets = (themeId, node, topKey) => {
    if (GRID_PASSTHROUGH_ASSETS.indexOf(topKey) >= 0) return node;
    if (typeof node === 'string') return node ? materializeOne(themeId, node, GRID_ASSET_WIDTHS[topKey] || 128) : '';
    if (node && typeof node === 'object') {
      const out = {};
      for (const k of Object.keys(node)) out[k] = mapAssets(themeId, node[k], topKey || k);
      return out;
    }
    return node;
  };

  const readPack = (themeId) => {
    const file = path.join(REPO_ROOT, 'themes', themeId, 'packs/grid_core.json');
    return fs.existsSync(file) ? readJson(file) : null;
  };
  const defaultPack = readPack(defaultId);
  if (!defaultPack) throw new Error(`[theme-pipeline] 找不到默认主题 ${defaultId} 的 packs/grid_core.json`);

  const gridThemes = {};
  const order = [];
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const pack = readPack(id);
    if (!pack) {
      warn(`${id} 缺少 packs/grid_core.json，grid 分包该主题回退默认主题数据`);
      continue;
    }
    const ownWarn = (label) => {
      warn(`${id} 的 grid_core pack 缺少 ${label}，已回退默认主题 ${defaultId}`);
    };

    const V = pack.vocabulary || {};
    const DV = defaultPack.vocabulary || {};
    const pick = (label, getter, fallback) => {
      const own = getter(V);
      if (own !== undefined && own !== null && own !== '') return own;
      ownWarn(`vocabulary.${label}`);
      const def = getter(DV);
      return def !== undefined && def !== null && def !== '' ? def : fallback;
    };

    const ownUi = V.ui || {};
    const defUi = DV.ui || {};
    const ui = { ...defUi, ...ownUi };
    for (const k of Object.keys(defUi)) {
      if (ownUi[k] === undefined) ownWarn(`vocabulary.ui["${k}"]`);
    }
    const ownLog = pack.logTemplates || {};
    const defLog = defaultPack.logTemplates || {};
    const logTemplates = { ...defLog, ...ownLog };
    for (const k of Object.keys(defLog)) {
      if (ownLog[k] === undefined) ownWarn(`logTemplates.${k}`);
    }

    const ownColor = (pack.tokens && pack.tokens.color) || {};
    const defColor = (defaultPack.tokens && defaultPack.tokens.color) || {};
    const fuelColors = {};
    for (const f of GRID_FUELS) {
      const own = ownColor.fuel && ownColor.fuel[f];
      if (own && own.main && own.soft) {
        fuelColors[f] = { main: String(own.main), soft: String(own.soft) };
      } else {
        ownWarn(`tokens.color.fuel.${f}`);
        const def = defColor.fuel && defColor.fuel[f];
        fuelColors[f] = def ? { main: String(def.main), soft: String(def.soft) } : { ...HARD_GRID_COLORS.fuel[f] };
      }
    }
    const regionColors = {};
    const regionSoft = {};
    for (const r of GRID_REGIONS) {
      const ownMain = ownColor.region && ownColor.region[r];
      const ownSoft = ownColor.regionSoft && ownColor.regionSoft[r];
      if (ownMain && ownSoft) {
        regionColors[r] = String(ownMain);
        regionSoft[r] = String(ownSoft);
      } else {
        if (!ownMain) ownWarn(`tokens.color.region.${r}`);
        if (!ownSoft) ownWarn(`tokens.color.regionSoft.${r}`);
        regionColors[r] = String((defColor.region && defColor.region[r]) || HARD_GRID_COLORS.region[r]);
        regionSoft[r] = String((defColor.regionSoft && defColor.regionSoft[r]) || HARD_GRID_COLORS.regionSoft[r]);
      }
    }
    const pickPlayerColors = (label) => {
      const own = ownColor[label];
      const def = defColor[label];
      const hard = HARD_GRID_COLORS[label];
      if (Array.isArray(own) && own.length === 4 && own.every((x) => typeof x === 'string' && x)) return own.map(String);
      ownWarn(`tokens.color.${label}`);
      return Array.isArray(def) && def.length === 4 ? def.map(String) : hard.slice();
    };
    const playerColors = pickPlayerColors('player');
    const playerSoft = pickPlayerColors('playerSoft');

    let srcPack = pack;
    let assetTheme = id;
    if (!pack.assets || !Object.keys(pack.assets).length) {
      ownWarn('assets');
      srcPack = defaultPack;
      assetTheme = defaultId;
    }
    const assets = mapAssets(assetTheme, srcPack.assets || {}, '');

    gridThemes[id] = {
      themeId: id,
      gameTitle: pick('gameTitle', (v) => v.gameTitle, id),
      scoreUnit: pick('scoreUnit', (v) => v.scoreUnit, ''),
      terms: pick('terms', (v) => v.terms, {}),
      fuels: pick('fuels', (v) => v.fuels, {}),
      regions: pick('regions', (v) => v.regions, {}),
      cities: pick('cities', (v) => v.cities, {}),
      botNames: pick('botNames', (v) => v.botNames, ['铁塔', '铜线', '小铆钉']),
      botChat: pick('botChat', (v) => v.botChat, ['大家好呀～']),
      ui,
      logTemplates,
      fuelColors,
      regionColors,
      regionSoft,
      playerColors,
      playerSoft,
      assets,
    };
    order.push(id);
    log(`grid 分包管线 ${id}: 物化资产 ${[...cache.keys()].filter((k) => k.startsWith(`${assetTheme}|`)).length} 项引用 → src/games/grid/assets/${id}（词表 ${Object.keys(ui).length} 条，城市 ${Object.keys(gridThemes[id].cities).length} 座）`);
  }

  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const file = path.join(generatedDir, 'grid-theme-data.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */
/* 数据来源：themes/{${order.join(',')}}/packs/grid_core.json（仅被 grid 分包消费，不进主包） */
export type GridFuelColor = { main: string; soft: string };
export type GridThemeData = {
  themeId: string;
  gameTitle: string;
  scoreUnit: string;
  terms: Record<string, string>;
  fuels: Record<string, { label: string; short: string; emoji?: string }>;
  regions: Record<string, string>;
  cities: Record<string, string>;
  botNames: string[];
  botChat: string[];
  ui: Record<string, string>;
  logTemplates: Record<string, string>;
  fuelColors: Record<string, GridFuelColor>;
  regionColors: Record<string, string>;
  regionSoft: Record<string, string>;
  playerColors: string[];
  playerSoft: string[];
  assets: Record<string, any>;
};
export const GRID_THEME_ORDER: string[] = ${JSON.stringify(order)};
export const GRID_THEME_DATA: Record<string, GridThemeData> = ${JSON.stringify(gridThemes, null, 2)};
`;
  fs.writeFileSync(file, content);
  const gOutputs = outputs.filter((o) => o.asset.startsWith('games/grid/assets/'));
  const totalBytes = gOutputs.reduce((n, o) => n + o.bytes, 0);
  log(`生成 src/generated/grid-theme-data.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${order.length} 套主题，物化 grid 资产 ${gOutputs.length} 个文件共 ${(totalBytes / 1024).toFixed(1)} KB）`);
  return { outputs, warnings: [], order };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/* ========================================================================== *
 * S10：habitat（自然和弦）分包资产物化 + 游戏内主题数据
 * ========================================================================== */

const HABITAT_TERRAINS = ['terr_grey', 'terr_blue', 'terr_brown', 'terr_green', 'terr_yellow', 'terr_red'];
/** 按 pack.assets 里的键名取栅格化宽度（只对 SVG 生效；位图原样复制） */
const HABITAT_ASSET_WIDTHS = {
  logo: 360,
  background: 750,
  boardHex: 400,
  cardFrame: 480,
  cardBack: 240,
  emptySlot: 160,
  terrainHexes: 128,
  terrainIcons: 96,
  terrainChips: 128,
  cardArtPool: 192,
  pawIcons: 64,
  cubeIcon: 64,
  laceTop: 600,
  tape: 96,
  tapeMint: 96,
  ribbon: 300,
  flower: 120,
  hexGarden: 400,
  boardBg: 1100,
  avatar: 160,
  pouch: 160,
};
/** 棋盘几何数据不物化，原样进生成数据 */
const HABITAT_PASSTHROUGH_ASSETS = ['cellNodes', 'cellNodesIsland', 'cardSpecies'];
const HABITAT_ASSET_PREFIX = 'assets/habitat_core/';
const HARD_HABITAT_COLORS = {
  terrain: {
    terr_grey: { main: '#E3B778', soft: '#F7E9CF' },
    terr_blue: { main: '#8E9BFF', soft: '#E4E7FF' },
    terr_brown: { main: '#9C6B4E', soft: '#EBD9C9' },
    terr_green: { main: '#9BD48A', soft: '#E2F1D9' },
    terr_yellow: { main: '#FFE08A', soft: '#FFF4D2' },
    terr_red: { main: '#FF7A93', soft: '#FFE1E7' },
  },
  player: ['#B8483A', '#3C6DA4', '#4D8A4F', '#D2A32E'],
  playerSoft: ['#F2D7CF', '#D7E1EE', '#D9E7D0', '#F4E8C2'],
};

/**
 * S10：habitat 分包的资产物化 + 游戏内主题数据（src/generated/habitat-theme-data.ts）
 *  - 把两套主题 packs/habitat_core.json 的 pack.assets 物化到 src/games/habitat/assets/<themeId>/；
 *    cellNodes / cellNodesIsland 为棋盘几何数据，原样保留；
 *  - 汇总词汇（ui / terms / terrains / cardNames / botNames / botChat / scoreUnit）、日志模板、
 *    地形/玩家色、资产路径表（dist 相对路径）；缺 key 一律回退默认主题 pack 并记入告警。
 *  只被 habitat 分包（src/games/habitat/*）消费，不进主包。
 */
function runHabitatSubpackagePipeline(manifests, defaultId, warn) {
  const outputs = [];
  const assetsRoot = path.join(APP_ROOT, 'src/games/habitat/assets');
  fs.rmSync(assetsRoot, { recursive: true, force: true });
  fs.mkdirSync(assetsRoot, { recursive: true });

  const cache = new Map();
  const materializeOne = (themeId, srcRel, width) => {
    const key = `${themeId}|${srcRel}|${width}`;
    if (cache.has(key)) return cache.get(key);
    const srcAbs = path.join(REPO_ROOT, 'themes', themeId, srcRel);
    const rel = srcRel.startsWith(HABITAT_ASSET_PREFIX) ? srcRel.slice(HABITAT_ASSET_PREFIX.length) : srcRel.replace(/^[^/]+\//, '');
    const ext = path.extname(rel).toLowerCase();
    const outRel = ext === '.svg' ? `${rel.slice(0, -4)}.png` : rel;
    const dstAbs = path.join(assetsRoot, themeId, outRel);
    const out = materializeAsset(srcAbs, dstAbs, { width });
    const distRel = `games/habitat/assets/${themeId}/${outRel}`;
    outputs.push({ themeId, gameId: 'habitat_core', asset: distRel, from: `themes/${themeId}/${srcRel}`, ...out });
    cache.set(key, distRel);
    return distRel;
  };

  const mapAssets = (themeId, node, key) => {
    if (HABITAT_PASSTHROUGH_ASSETS.indexOf(key) >= 0) return node;
    if (typeof node === 'string') return node ? materializeOne(themeId, node, HABITAT_ASSET_WIDTHS[key] || 128) : '';
    if (node && typeof node === 'object') {
      const out = {};
      for (const k of Object.keys(node)) out[k] = mapAssets(themeId, node[k], k);
      return out;
    }
    return node;
  };

  const readPack = (themeId) => {
    const file = path.join(REPO_ROOT, 'themes', themeId, 'packs/habitat_core.json');
    return fs.existsSync(file) ? readJson(file) : null;
  };
  const defaultPack = readPack(defaultId);
  if (!defaultPack) throw new Error(`[theme-pipeline] 找不到默认主题 ${defaultId} 的 packs/habitat_core.json`);

  const habitatThemes = {};
  const order = [];
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const pack = readPack(id);
    if (!pack) {
      warn(`${id} 缺少 packs/habitat_core.json，habitat 分包该主题回退默认主题数据`);
      continue;
    }
    const ownWarn = (label) => {
      warn(`${id} 的 habitat_core pack 缺少 ${label}，已回退默认主题 ${defaultId}`);
    };

    const V = pack.vocabulary || {};
    const DV = defaultPack.vocabulary || {};
    const pick = (label, getter, fallback) => {
      const own = getter(V);
      if (own !== undefined && own !== null && own !== '') return own;
      ownWarn(`vocabulary.${label}`);
      const def = getter(DV);
      return def !== undefined && def !== null && def !== '' ? def : fallback;
    };

    const ownUi = V.ui || {};
    const defUi = DV.ui || {};
    const ui = { ...defUi, ...ownUi };
    for (const k of Object.keys(defUi)) {
      if (ownUi[k] === undefined) ownWarn(`vocabulary.ui["${k}"]`);
    }
    const ownLog = pack.logTemplates || {};
    const defLog = defaultPack.logTemplates || {};
    const logTemplates = { ...defLog, ...ownLog };
    for (const k of Object.keys(defLog)) {
      if (ownLog[k] === undefined) ownWarn(`logTemplates.${k}`);
    }

    const ownColor = (pack.tokens && pack.tokens.color) || {};
    const defColor = (defaultPack.tokens && defaultPack.tokens.color) || {};
    const terrainColors = {};
    for (const t of HABITAT_TERRAINS) {
      const own = ownColor.terrain && ownColor.terrain[t];
      if (own && own.main && own.soft) {
        terrainColors[t] = { main: String(own.main), soft: String(own.soft) };
      } else {
        ownWarn(`tokens.color.terrain.${t}`);
        const def = defColor.terrain && defColor.terrain[t];
        terrainColors[t] = def ? { main: String(def.main), soft: String(def.soft) } : { ...HARD_HABITAT_COLORS.terrain[t] };
      }
    }
    const pickPlayerColors = (label) => {
      const own = ownColor[label];
      const def = defColor[label];
      const hard = HARD_HABITAT_COLORS[label];
      if (Array.isArray(own) && own.length === 4 && own.every((x) => typeof x === 'string' && x)) return own.map(String);
      ownWarn(`tokens.color.${label}`);
      return Array.isArray(def) && def.length === 4 ? def.map(String) : hard.slice();
    };
    const playerColors = pickPlayerColors('player');
    const playerSoft = pickPlayerColors('playerSoft');

    let srcPack = pack;
    let assetTheme = id;
    if (!pack.assets || !Object.keys(pack.assets).length) {
      ownWarn('assets');
      srcPack = defaultPack;
      assetTheme = defaultId;
    }
    const assets = mapAssets(assetTheme, srcPack.assets || {}, '');

    habitatThemes[id] = {
      themeId: id,
      gameTitle: pick('gameTitle', (v) => v.gameTitle, id),
      scoreUnit: pick('scoreUnit', (v) => v.scoreUnit, ''),
      terms: pick('terms', (v) => v.terms, {}),
      terrains: pick('terrains', (v) => v.terrains, {}),
      cardNames: pick('cardNames', (v) => v.cardNames, {}),
      botNames: pick('botNames', (v) => v.botNames, ['布丁', '奶盖', '可可']),
      botChat: pick('botChat', (v) => v.botChat, ['大家好呀～']),
      ui,
      logTemplates,
      terrainColors,
      playerColors,
      playerSoft,
      assets,
    };
    order.push(id);
    log(`habitat 分包管线 ${id}: 物化资产 ${[...cache.keys()].filter((k) => k.startsWith(`${assetTheme}|`)).length} 项引用 → src/games/habitat/assets/${id}（词表 ${Object.keys(ui).length} 条，动物卡 ${Object.keys(habitatThemes[id].cardNames).length} 张）`);
  }

  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const file = path.join(generatedDir, 'habitat-theme-data.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */
/* 数据来源：themes/{${order.join(',')}}/packs/habitat_core.json（仅被 habitat 分包消费，不进主包） */
export type HabitatTerrainColor = { main: string; soft: string };
export type HabitatThemeData = {
  themeId: string;
  gameTitle: string;
  scoreUnit: string;
  terms: Record<string, string>;
  terrains: Record<string, { label: string; short: string }>;
  cardNames: Record<string, string>;
  botNames: string[];
  botChat: string[];
  ui: Record<string, string>;
  logTemplates: Record<string, string>;
  terrainColors: Record<string, HabitatTerrainColor>;
  playerColors: string[];
  playerSoft: string[];
  assets: Record<string, any>;
};
export const HABITAT_THEME_ORDER: string[] = ${JSON.stringify(order)};
export const HABITAT_THEME_DATA: Record<string, HabitatThemeData> = ${JSON.stringify(habitatThemes, null, 2)};
`;
  fs.writeFileSync(file, content);
  const gOutputs = outputs.filter((o) => o.asset.startsWith('games/habitat/assets/'));
  const totalBytes = gOutputs.reduce((n, o) => n + o.bytes, 0);
  log(`生成 src/generated/habitat-theme-data.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${order.length} 套主题，物化 habitat 资产 ${gOutputs.length} 个文件共 ${(totalBytes / 1024).toFixed(1)} KB）`);
  return { outputs, warnings: [], order };
}

/* ========================================================================== *
 * S11：island（喵喵庄园 / 波多黎各）分包资产物化 + 游戏内主题数据
 * ========================================================================== */

const ISLAND_GOODS = ['good_corn', 'good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee'];
const ISLAND_TILES = ['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'quarry'];
/** 按 pack.assets 里的键名取栅格化宽度（只对 SVG 生效） */
const ISLAND_ASSET_WIDTHS = {
  logo: 360,
  background: 750,
  goodsIcons: 128,
  tileIcons: 128,
  buildingIcons: 128,
  roleIcons: 128,
  ships: 420,
  misc: 96,
};
const ISLAND_ASSET_PREFIX = 'assets/island_core/';
/** 设计稿美术（specs/island-ui/assets/art 的 92 张插画）中界面直接用到的小图与大场景图，复制进分包（不含与 pack 图标重复的卡面） */
const ISLAND_ART_THEME_KEY = { cat_patisserie: 'cat', classic_grid: 'classic' };
const ISLAND_ART_FILES = {
  tabs: { players: 'tabs/tab_players.jpg', island: 'tabs/tab_island.jpg', city: 'tabs/tab_city.jpg', goods: 'tabs/tab_goods.jpg' },
  avatars: { me: 'avatars/avatar_me.jpg', captain: 'avatars/avatar_captain.jpg', merchant: 'avatars/avatar_merchant.jpg', artisan: 'avatars/avatar_artisan.jpg' },
  scenes: { shopWindow: 'scenes/shop_window.jpg', ship: 'scenes/ship.jpg' },
  mascot: 'misc/mascot.jpg',
  drawerBg: 'misc/drawer_bg.jpg',
  bg: 'misc/bg.jpg',
};
const HARD_ISLAND_COLORS = {
  goods: {
    good_corn: { main: '#FFD66B', soft: '#FFF3CF' },
    good_indigo: { main: '#8E9BFF', soft: '#E4E7FF' },
    good_sugar: { main: '#FF9FB2', soft: '#FFE3E9' },
    good_tobacco: { main: '#C98B5A', soft: '#F3E0CE' },
    good_coffee: { main: '#8C6248', soft: '#E6D5C7' },
  },
  tiles: {
    plant_corn: { main: '#FFD66B', soft: '#FFF3CF' },
    plant_indigo: { main: '#8E9BFF', soft: '#E4E7FF' },
    plant_sugar: { main: '#FF9FB2', soft: '#FFE3E9' },
    plant_tobacco: { main: '#C98B5A', soft: '#F3E0CE' },
    plant_coffee: { main: '#8C6248', soft: '#E6D5C7' },
    quarry: { main: '#C9AE8E', soft: '#F0E3D0' },
  },
  player: ['#F2AFC0', '#F4B49B', '#9CC3DD', '#A6CE9B'],
  playerSoft: ['#FDE9EE', '#FDE6DD', '#E3F0F8', '#E4F1DF'],
};

/**
 * S11：island 分包的资产物化 + 游戏内主题数据（src/generated/island-theme-data.ts）
 *  - 把两套主题 packs/island_core.json 的 pack.assets（logo/背景/船/杂项 13 个 SVG）物化到 src/games/island/assets/<themeId>/；
 *  - 货物 / 田块 / 建筑 / 职业图标改用设计稿美术包 specs/island-ui/assets/art/<key>/{goods,tiles,buildings,roles}/<id>.jpg
 *    （384px JPEG 按 192px q84 缩图入包），旧 SVG 线稿仅在同 id 缺美术时兜底；
 *  - 设计稿界面美术 tabs / avatars / scenes / mascot 原样复制到 assets/<themeId>/art/；
 *  - 汇总词汇（ui / terms / goods / islandTiles / buildings / roles / botNames / botChat / scoreUnit）、
 *    日志模板、甜品/田块/玩家配色与界面调色板（tokens.color.ui）、资产路径表（dist 相对路径）。
 *  只被 island 分包（src/games/island/*）消费，不进主包。
 */
function runIslandSubpackagePipeline(manifests, defaultId, warn) {
  const outputs = [];
  const assetsRoot = path.join(APP_ROOT, 'src/games/island/assets');
  fs.rmSync(assetsRoot, { recursive: true, force: true });
  fs.mkdirSync(assetsRoot, { recursive: true });

  const cache = new Map();
  const materializeOne = (themeId, srcRel, width) => {
    const key = `${themeId}|${srcRel}|${width}`;
    if (cache.has(key)) return cache.get(key);
    const srcAbs = path.join(REPO_ROOT, 'themes', themeId, srcRel);
    const rel = srcRel.startsWith(ISLAND_ASSET_PREFIX) ? srcRel.slice(ISLAND_ASSET_PREFIX.length) : srcRel.replace(/^[^/]+\//, '');
    const ext = path.extname(rel).toLowerCase();
    const outRel = ext === '.svg' ? `${rel.slice(0, -4)}.png` : rel;
    const dstAbs = path.join(assetsRoot, themeId, outRel);
    const out = materializeAsset(srcAbs, dstAbs, { width });
    const distRel = `games/island/assets/${themeId}/${outRel}`;
    outputs.push({ themeId, gameId: 'island_core', asset: distRel, from: `themes/${themeId}/${srcRel}`, ...out });
    cache.set(key, distRel);
    return distRel;
  };

  const mapAssets = (themeId, node, key) => {
    if (typeof node === 'string') return node ? materializeOne(themeId, node, ISLAND_ASSET_WIDTHS[key] || 128) : '';
    if (node && typeof node === 'object') {
      const out = {};
      for (const k of Object.keys(node)) out[k] = mapAssets(themeId, node[k], k);
      return out;
    }
    return node;
  };

  const readPack = (themeId) => {
    const file = path.join(REPO_ROOT, 'themes', themeId, 'packs/island_core.json');
    return fs.existsSync(file) ? readJson(file) : null;
  };
  const defaultPack = readPack(defaultId);
  if (!defaultPack) throw new Error(`[theme-pipeline] 找不到默认主题 ${defaultId} 的 packs/island_core.json`);

  const islandThemes = {};
  const order = [];
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const pack = readPack(id);
    if (!pack) {
      warn(`${id} 缺少 packs/island_core.json，island 分包该主题回退默认主题数据`);
      continue;
    }
    const ownWarn = (label) => {
      warn(`${id} 的 island_core pack 缺少 ${label}，已回退默认主题 ${defaultId}`);
    };

    const V = pack.vocabulary || {};
    const DV = defaultPack.vocabulary || {};
    const pick = (label, getter, fallback) => {
      const own = getter(V);
      if (own !== undefined && own !== null && own !== '') return own;
      ownWarn(`vocabulary.${label}`);
      const def = getter(DV);
      return def !== undefined && def !== null && def !== '' ? def : fallback;
    };

    const ownUi = V.ui || {};
    const defUi = DV.ui || {};
    const ui = { ...defUi, ...ownUi };
    for (const k of Object.keys(defUi)) {
      if (ownUi[k] === undefined) ownWarn(`vocabulary.ui["${k}"]`);
    }
    const ownLog = pack.logTemplates || {};
    const defLog = defaultPack.logTemplates || {};
    const logTemplates = { ...defLog, ...ownLog };
    for (const k of Object.keys(defLog)) {
      if (ownLog[k] === undefined) ownWarn(`logTemplates.${k}`);
    }

    const ownColor = (pack.tokens && pack.tokens.color) || {};
    const defColor = (defaultPack.tokens && defaultPack.tokens.color) || {};
    const pickColors = (group, ids, hard) => {
      const out = {};
      for (const g of ids) {
        const own = ownColor[group] && ownColor[group][g];
        if (own && own.main && own.soft) {
          out[g] = { main: String(own.main), soft: String(own.soft) };
        } else {
          ownWarn(`tokens.color.${group}.${g}`);
          const def = defColor[group] && defColor[group][g];
          out[g] = def ? { main: String(def.main), soft: String(def.soft) } : { ...hard[g] };
        }
      }
      return out;
    };
    const goodsColors = pickColors('goods', ISLAND_GOODS, HARD_ISLAND_COLORS.goods);
    const tileColors = pickColors('tiles', ISLAND_TILES, HARD_ISLAND_COLORS.tiles);
    const pickPlayerColors = (label) => {
      const own = ownColor[label];
      const def = defColor[label];
      const hard = HARD_ISLAND_COLORS[label];
      if (Array.isArray(own) && own.length === 4 && own.every((x) => typeof x === 'string' && x)) return own.map(String);
      ownWarn(`tokens.color.${label}`);
      return Array.isArray(def) && def.length === 4 ? def.map(String) : hard.slice();
    };
    const playerColors = pickPlayerColors('player');
    const playerSoft = pickPlayerColors('playerSoft');
    const uiColors = {};
    const rawUiColors = { ...(defColor.ui || {}), ...(ownColor.ui || {}) };
    for (const k of Object.keys(rawUiColors)) uiColors[k] = String(rawUiColors[k]);

    let srcPack = pack;
    let assetTheme = id;
    if (!pack.assets || !Object.keys(pack.assets).length) {
      ownWarn('assets');
      srcPack = defaultPack;
      assetTheme = defaultId;
    }
    // 设计稿界面美术：tabs / avatars / scenes / mascot + 货物/田块/建筑/职业图标（jpg；缺文件则留空由旧 SVG 或渲染器兜底）
    const artKey = ISLAND_ART_THEME_KEY[id] || id;
    const artSrcRoot = path.join(REPO_ROOT, 'specs/island-ui/assets/art', artKey);
    const copyArt = (rel, opts) => {
      if (!rel) return '';
      const srcAbs = path.join(artSrcRoot, rel);
      if (!fs.existsSync(srcAbs)) return '';
      const outRel = `art/${rel}`;
      const dstAbs = path.join(assetsRoot, id, outRel);
      const out = materializeAsset(srcAbs, dstAbs, opts || { width: 0 });
      outputs.push({ themeId: id, gameId: 'island_core', asset: `games/island/assets/${id}/${outRel}`, from: `specs/island-ui/assets/art/${artKey}/${rel}`, ...out });
      return `games/island/assets/${id}/${outRel}`;
    };
    // 先算图标美术：pack.assets 里的 goodsIcons/tileIcons/buildingIcons/roleIcons 各 id 对应 art/<artKey>/<group>/<id>.jpg
    // 全部 id 都有美术时不再物化旧 SVG（省包体）；缺失的 id 继续用 pack 里的旧 SVG 栅格化兜底
    const rawPackAssets = { ...(srcPack.assets || {}) };
    const ICON_ART_GROUPS = [
      ['goodsIcons', 'goods'],
      ['tileIcons', 'tiles'],
      ['buildingIcons', 'buildings'],
      ['roleIcons', 'roles'],
    ];
    const artIconMap = {};
    for (const [group, dir] of ICON_ART_GROUPS) {
      const ids = Object.keys(rawPackAssets[group] || {});
      const own = {};
      for (const gid of ids) {
        const p = copyArt(`${dir}/${gid}.jpg`, { maxSide: 192, quality: 84 });
        if (p) own[gid] = p;
      }
      artIconMap[group] = own;
      if (ids.length && Object.keys(own).length === ids.length) delete rawPackAssets[group];
    }
    const assets = mapAssets(assetTheme, rawPackAssets, '');
    for (const [group] of ICON_ART_GROUPS) {
      const old = assets[group] && typeof assets[group] === 'object' ? assets[group] : {};
      assets[group] = { ...old, ...artIconMap[group] };
    }
    const art = { tabs: {}, avatars: {}, scenes: {} };
    for (const k of Object.keys(ISLAND_ART_FILES.tabs)) art.tabs[k] = copyArt(ISLAND_ART_FILES.tabs[k]);
    for (const k of Object.keys(ISLAND_ART_FILES.avatars)) art.avatars[k] = copyArt(ISLAND_ART_FILES.avatars[k]);
    for (const k of Object.keys(ISLAND_ART_FILES.scenes)) art.scenes[k] = copyArt(ISLAND_ART_FILES.scenes[k]);
    art.mascot = copyArt(ISLAND_ART_FILES.mascot);
    art.drawerBg = copyArt(ISLAND_ART_FILES.drawerBg);
    art.bg = copyArt(ISLAND_ART_FILES.bg);
    if (assets && typeof assets === 'object') assets.art = art;

    islandThemes[id] = {
      themeId: id,
      gameTitle: pick('gameTitle', (v) => v.gameTitle, id),
      scoreUnit: pick('scoreUnit', (v) => v.scoreUnit, ''),
      terms: pick('terms', (v) => v.terms, {}),
      goods: pick('goods', (v) => v.goods, {}),
      islandTiles: pick('islandTiles', (v) => v.islandTiles, {}),
      buildings: pick('buildings', (v) => v.buildings, {}),
      roles: pick('roles', (v) => v.roles, {}),
      botNames: pick('botNames', (v) => v.botNames, ['布丁船长', '奶油商人', '方糖建筑师']),
      botChat: pick('botChat', (v) => v.botChat, ['大家好呀～']),
      ui,
      logTemplates,
      goodsColors,
      tileColors,
      playerColors,
      playerSoft,
      uiColors,
      assets,
    };
    order.push(id);
    log(`island 分包管线 ${id}: 物化资产 ${[...cache.keys()].filter((k) => k.startsWith(`${assetTheme}|`)).length} 项引用 → src/games/island/assets/${id}（词表 ${Object.keys(ui).length} 条，店铺 ${Object.keys(islandThemes[id].buildings).length} 间，界面色 ${Object.keys(uiColors).length} 项）`);
  }

  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const file = path.join(generatedDir, 'island-theme-data.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */
/* 数据来源：themes/{${order.join(',')}}/packs/island_core.json（仅被 island 分包消费，不进主包） */
export type IslandColorPair = { main: string; soft: string };
export type IslandLabelDesc = { label: string; short: string; desc?: string };
export type IslandThemeData = {
  themeId: string;
  gameTitle: string;
  scoreUnit: string;
  terms: Record<string, string>;
  goods: Record<string, { label: string; short: string }>;
  islandTiles: Record<string, { label: string; short: string }>;
  buildings: Record<string, IslandLabelDesc>;
  roles: Record<string, IslandLabelDesc>;
  botNames: string[];
  botChat: string[];
  ui: Record<string, string>;
  logTemplates: Record<string, string>;
  goodsColors: Record<string, IslandColorPair>;
  tileColors: Record<string, IslandColorPair>;
  playerColors: string[];
  playerSoft: string[];
  uiColors: Record<string, string>;
  assets: Record<string, any>;
};
export const ISLAND_THEME_ORDER: string[] = ${JSON.stringify(order)};
export const ISLAND_THEME_DATA: Record<string, IslandThemeData> = ${JSON.stringify(islandThemes, null, 2)};
`;
  fs.writeFileSync(file, content);
  const gOutputs = outputs.filter((o) => o.asset.startsWith('games/island/assets/'));
  const totalBytes = gOutputs.reduce((n, o) => n + o.bytes, 0);
  log(`生成 src/generated/island-theme-data.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${order.length} 套主题，物化 island 资产 ${gOutputs.length} 个文件共 ${(totalBytes / 1024).toFixed(1)} KB）`);
  return { outputs, warnings: [], order };
}

function log(msg) {
  console.log(`[theme-pipeline] ${msg}`);
}

/**
 * 缺 key 回退自检（自检不读写文件）：
 *  - 构造一个缺 color.primary / font.body 的主题 manifest → 必须回退默认主题并产生告警
 *  - 构造一个缺 gameTitle / lobby.meta 的 pack → 必须回退默认主题 pack 并产生告警
 *  - 构造一个全空 manifest → 必须回退硬兜底，不抛错
 */
export function runFallbackSelfTest() {
  const full = readJson(path.join(REPO_ROOT, 'themes/cat_patisserie/manifest.json'));
  const broken = JSON.parse(JSON.stringify(full));
  broken.themeId = '__selftest_missing_keys__';
  delete broken.tokens.color.primary;
  delete broken.tokens.font.body;
  delete broken.tokens.shadow.pop;
  const normalized = normalizeThemeTokens(broken, full);
  const keys = normalized.fallbacks.map((f) => f.key).sort();
  const expected = ['color.primary', 'font.body', 'shadow.pop'];
  if (JSON.stringify(keys) !== JSON.stringify(expected)) {
    throw new Error(`[theme:check] 自检失败：缺 key 回退记录不符 ${JSON.stringify(keys)}`);
  }
  if (normalized.tokens.color.primary !== full.tokens.color.primary) {
    throw new Error('[theme:check] 自检失败：缺失的 primary 未回退默认主题');
  }
  if (normalized.tokens.font.body !== full.tokens.font.body) {
    throw new Error('[theme:check] 自检失败：缺失的 font.body 未回退默认主题');
  }

  const empty = normalizeThemeTokens({ themeId: '__selftest_empty__' }, {});
  if (empty.tokens.color.primary !== HARD_FALLBACK_TOKENS.color.primary || empty.fallbacks.length < REQUIRED_TOKEN_PATHS.length) {
    throw new Error('[theme:check] 自检失败：全空 manifest 未回退硬兜底');
  }

  const packOk = readJson(path.join(REPO_ROOT, 'themes/cat_patisserie/packs/gems_core.json'));
  const packBroken = JSON.parse(JSON.stringify(packOk));
  packBroken.vocabulary.gameTitle = '';
  delete packBroken.vocabulary.ui['lobby.meta'];
  const packRes = normalizePack('classic_grid', 'gems_core', packBroken, packOk, '经典主题', full.tagline);
  const pkeys = packRes.fallbacks.map((f) => f.key).sort();
  const pexp = ['packs.gems_core.vocabulary.gameTitle', 'packs.gems_core.vocabulary.ui["lobby.meta"]'];
  if (JSON.stringify(pkeys) !== JSON.stringify(pexp)) {
    throw new Error(`[theme:check] 自检失败：pack 缺 key 回退记录不符 ${JSON.stringify(pkeys)}`);
  }
  if (packRes.pack.gameTitle !== packOk.vocabulary.gameTitle) {
    throw new Error('[theme:check] 自检失败：缺失的 gameTitle 未回退默认主题 pack');
  }

  console.warn('[theme:check] ⚠ 自检告警示例：__selftest_missing_keys__ 缺少 color.primary / font.body / shadow.pop，已回退默认主题 cat_patisserie');
  console.warn('[theme:check] ⚠ 自检告警示例：__selftest_empty__ 缺少全部必需 token，已回退内置兜底值（不白屏）');
  console.warn('[theme:check] ⚠ 自检告警示例：classic_grid 的 packs.gems_core.vocabulary.gameTitle / lobby.meta 缺失，已回退默认主题 cat_patisserie 的 pack');
  return {
    checked: REQUIRED_TOKEN_PATHS.length,
    cases: [
      { name: '缺 token key → 回退默认主题', missing: expected, resolved: true },
      { name: '全空 manifest → 回退硬兜底', missing: empty.fallbacks.length, resolved: true },
      { name: 'pack 缺词汇 key → 回退默认主题 pack', missing: pkeys, resolved: true },
    ],
  };
}

/**
 * 运行完整管线：校验 + 物化封面资产 + 生成 src/generated/theme-meta.ts
 */
export function runThemePipeline() {
  // 0) 自检：证明缺 key 时回退默认主题而不是崩/白屏
  const selftest = runFallbackSelfTest();
  log(`theme:check 缺 key 回退自检通过（${selftest.checked} 个必需 token 路径 + ${selftest.cases.length} 个缺 key 场景）`);

  const warnings = [];
  const outputs = [];
  const warn = (msg) => {
    warnings.push(msg);
    console.warn(`[theme:check] ⚠ ${msg}`);
  };

  const manifests = {};
  for (const id of THEME_IDS) {
    const file = path.join(REPO_ROOT, 'themes', id, 'manifest.json');
    if (!fs.existsSync(file)) {
      warn(`themes/${id}/manifest.json 不存在，跳过该主题`);
      continue;
    }
    manifests[id] = readJson(file);
  }
  const defaultId = THEME_IDS.find((id) => manifests[id] && manifests[id].isDefault) || THEME_IDS[0];
  const defaultManifest = manifests[defaultId];
  if (!defaultManifest) throw new Error('[theme-pipeline] 找不到默认主题 manifest');
  const defaultTokens = normalizeThemeTokens(defaultManifest, defaultManifest);

  const themeOrder = [];
  const themes = {};
  /** 各主题封面产物（coverKey / cover 相对路径，随 manifest.preview.cover 的扩展名而定） */
  const themeCover = {};
  for (const id of THEME_IDS) {
    const manifest = manifests[id];
    if (!manifest) continue;
    const themeDir = path.join(REPO_ROOT, 'themes', id);
    const isDefault = id === defaultId;
    const normalized = isDefault ? { tokens: defaultTokens.tokens, fallbacks: [] } : normalizeThemeTokens(manifest, defaultManifest);
    for (const f of normalized.fallbacks) {
      warn(`${id} 缺少 ${f.key}，已回退${f.fallback === '默认主题' ? '默认主题 ' + defaultId : '内置兜底值'}`);
    }

    // 1) 主题封面（manifest.preview.cover）：SVG 栅格化为 PNG；位图（AI 插画 JPEG）保持原扩展名直出，避免照片质感 PNG 撑爆主包
    const coverRel = getPath(manifest, 'preview.cover') || HARD_FALLBACK_TOKENS.preview.cover;
    const coverSrc = path.join(themeDir, coverRel);
    const coverSrcExt = path.extname(coverSrc).toLowerCase();
    const coverExt = coverSrcExt === '.svg' ? '.png' : coverSrcExt;
    const coverAsset = `cover_${id}${coverExt}`;
    // 清理同名旧扩展名产物（如 svg→jpg 切换后残留的 .png 封面）
    for (const e of ['.png', '.jpg', '.jpeg', '.webp']) {
      if (e !== coverExt) fs.rmSync(path.join(SRC_IMAGES, `cover_${id}${e}`), { force: true });
    }
    const coverDst = path.join(SRC_IMAGES, coverAsset);
    const coverOut = materializeAsset(coverSrc, coverDst);
    outputs.push({ themeId: id, asset: coverAsset, from: `themes/${id}/${coverRel}`, ...coverOut });
    themeCover[id] = { coverKey: `cover_${id}`, cover: `images/${coverAsset}` };
    log(`物化主题封面 ${id}: ${coverRel} → src/images/${coverAsset}（${coverOut.width ? `${coverOut.width}×${coverOut.height}，` : ''}${(coverOut.bytes / 1024).toFixed(1)} KB，${coverOut.kind}）`);

    // 2) 各玩法 pack（大厅词汇 + brand 封面）
    const packsDir = path.join(themeDir, 'packs');
    const packFiles = fs.existsSync(packsDir) ? fs.readdirSync(packsDir).filter((f) => f.endsWith('.json')) : [];
    const packIds = [
      ...GAME_ORDER.filter((g) => packFiles.includes(`${g}.json`)),
      ...packFiles.filter((f) => !GAME_ORDER.includes(f.replace(/\.json$/, ''))).map((f) => f.replace(/\.json$/, '')),
    ];
    const packs = {};
    for (const gameId of packIds) {
      const pack = readJson(path.join(packsDir, `${gameId}.json`));
      const defPack = isDefault ? null : fs.existsSync(path.join(REPO_ROOT, 'themes', defaultId, 'packs', `${gameId}.json`)) ? readJson(path.join(REPO_ROOT, 'themes', defaultId, 'packs', `${gameId}.json`)) : null;
      const { pack: normalizedPack, fallbacks } = normalizePack(id, gameId, pack, defPack, manifest.tagline || '', defaultManifest.tagline || '');
      for (const f of fallbacks) {
        warn(`${id} 的 ${f.key} 缺失，已回退${f.fallback === '默认主题' ? `默认主题 ${defaultId} 的 pack` : '硬兜底值'}`);
      }
      let coverKey = themeCover[id].coverKey;
      let cover = themeCover[id].cover;
      if (normalizedPack.brandCoverRel) {
        const brandSrc = path.join(themeDir, normalizedPack.brandCoverRel);
        // SVG 封面栅格化为 PNG；位图封面（经典五玩法的 AI 插画 JPEG）保持原扩展名直出，避免照片质感 PNG 撑爆主包
        const brandExt = path.extname(brandSrc).toLowerCase();
        const outExt = brandExt === '.svg' ? '.png' : brandExt;
        coverKey = `cover_${id}_${gameId}`;
        cover = `images/${coverKey}${outExt}`;
        // 清理同名旧扩展名产物（如 svg→jpg 切换后残留的 .png 封面），避免主包里留过期图
        for (const e of ['.png', '.jpg', '.jpeg', '.webp']) {
          if (e !== outExt) fs.rmSync(path.join(SRC_IMAGES, `${coverKey}${e}`), { force: true });
        }
        const out = materializeAsset(brandSrc, path.join(SRC_IMAGES, `${coverKey}${outExt}`));
        outputs.push({ themeId: id, gameId, asset: `${coverKey}${outExt}`, from: `themes/${id}/${normalizedPack.brandCoverRel}`, ...out });
        log(`物化玩法品牌封面 ${id}/${gameId}: ${normalizedPack.brandCoverRel} → src/images/${coverKey}${outExt}（${out.width ? `${out.width}×${out.height}，` : ''}${(out.bytes / 1024).toFixed(1)} KB，${out.kind}）`);
      }
      packs[gameId] = {
        gameId,
        gameTitle: normalizedPack.gameTitle,
        tagline: normalizedPack.tagline,
        meta: normalizedPack.meta,
        section: normalizedPack.section,
        coverKey,
        cover,
        vocab: normalizedPack.vocab,
      };
    }
    // 尚未提供 pack 的玩法不在生成数据里，由运行时按主题占位（小游戏当前仅 gizmos_core 补齐前会走占位）
    const missingPlanned = GAME_ORDER.filter((g) => !packs[g]);
    if (missingPlanned.length) {
      log(`${id} 暂无 pack 的玩法：${missingPlanned.join(', ')}（运行时使用占位标题/文案）`);
    }

    themes[id] = {
      themeId: id,
      name: manifest.name || id,
      tagline: manifest.tagline || '',
      styleTag: manifest.styleTag || 'soft-cute',
      styleLabel: STYLE_LABELS[manifest.styleTag] || manifest.styleTag || '',
      isDefault,
      rarity: manifest.rarity || 'standard',
      coverKey: themeCover[id].coverKey,
      cover: themeCover[id].cover,
      tokens: normalized.tokens,
      packs,
      fallbacks: normalized.fallbacks.map((f) => f.key),
    };
    themeOrder.push(id);
  }

  // 3) 生成 src/generated/theme-meta.ts
  const generatedDir = path.join(APP_ROOT, 'src/generated');
  fs.mkdirSync(generatedDir, { recursive: true });
  const meta = { defaultThemeId: defaultId, themeOrder, themes };
  const file = path.join(generatedDir, 'theme-meta.ts');
  const content = `/* AUTO-GENERATED by apps/minigame/tools/theme-pipeline.mjs — 不要手改。运行 npm run build:minigame 重新生成。 */\n/* 数据来源：themes/{${themeOrder.join(',')}}/manifest.json + packs/*.json（tokens 已解析为 Canvas 可用结构） */\nexport const THEME_META = ${JSON.stringify(meta, null, 2)};\n`;
  fs.writeFileSync(file, content);
  log(`生成 src/generated/theme-meta.ts（${(fs.statSync(file).size / 1024).toFixed(1)} KB，${themeOrder.length} 套主题，${Object.values(themes).reduce((n, t) => n + Object.keys(t.packs).length, 0)} 个 pack）`);

  // 4) S5：gems 分包资产物化 + 游戏内主题数据（src/generated/gems-theme-data.ts）
  const gems = runGemsSubpackagePipeline(manifests, defaultId, warn);
  // 5) S8：gizmos 分包资产物化 + 游戏内主题数据（src/generated/gizmos-theme-data.ts）
  const gizmos = runGizmosSubpackagePipeline(manifests, defaultId, warn);
  // 6) S9：grid 分包资产物化 + 游戏内主题数据（src/generated/grid-theme-data.ts）
  const grid = runGridSubpackagePipeline(manifests, defaultId, warn);
  // 7) S10：habitat 分包资产物化 + 游戏内主题数据（src/generated/habitat-theme-data.ts）
  const habitat = runHabitatSubpackagePipeline(manifests, defaultId, warn);
  // 8) S11：island 分包资产物化 + 游戏内主题数据（src/generated/island-theme-data.ts）
  const island = runIslandSubpackagePipeline(manifests, defaultId, warn);

  log(`theme:check 完成：${themeOrder.length} 套主题，${warnings.length} 条缺 key 告警${warnings.length ? '（已回退默认主题/兜底值）' : ''}`);
  return { defaultThemeId: defaultId, themeOrder, themes, outputs, warnings, gems, gizmos, grid, habitat, island };
}

// 直接运行（node tools/theme-pipeline.mjs）时执行管线，便于单独验证
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  runThemePipeline();
}
