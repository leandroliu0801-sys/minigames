import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  RESOURCE_IDS,
  tokenToCssVars,
  type BonusResourceId,
  type ResourceId,
  type ThemeManifest,
  type TierId,
} from '@boardgame/shared';
import { fillTemplate } from './templates';

/** 日志渲染片段：文本或资源小图标（图标由游戏界面按主题资源绘制） */
export type LogPart = { kind: 'text'; text: string } | { kind: 'icon'; res: ResourceId };

export interface LogContext {
  playerName: (playerId: string) => string;
  cardById: (cardId: string) => { id: string; tier: TierId; bonus: BonusResourceId } | undefined;
}

export interface ThemeApi {
  manifest: ThemeManifest;
  skinId: string;
  /** 句子级文案槽位（vocabulary.ui） */
  t: (key: string, params?: Record<string, string | number>) => string;
  raw: (key: string) => string | undefined;
  /** 主题资源绝对路径（/themes/<skinId>/<rel>） */
  asset: (rel: string) => string;
  resIcon: (id: ResourceId) => string;
  resChip: (id: ResourceId) => string;
  cardArt: (card: { id: string; tier: TierId; bonus: BonusResourceId }) => string;
  cardBack: (tier: TierId) => string;
  cardFrame: (tier: TierId) => string;
  patronPortrait: (patronId: string) => string;
  resLabel: (id: ResourceId) => string;
  resShort: (id: ResourceId) => string;
  tierName: (tier: TierId) => string;
  cardName: (card: { id: string; tier: TierId; bonus: BonusResourceId }) => string;
  patronName: (patronId: string) => string;
  scoreUnit: string;
  fuelLabel: (id: string) => string;
  fuelShort: (id: string) => string;
  fuelEmoji: (id: string) => string;
  regionName: (id: string) => string;
  cityName: (id: string) => string;
  formatEvent: (
    env: { seq: number; event: { type: string; [k: string]: unknown } },
    ctx: LogContext,
  ) => LogPart[];
}

const ThemeContext = createContext<ThemeApi | null>(null);

const TIER_INDEX: Record<TierId, 0 | 1 | 2> = { tier_1: 0, tier_2: 1, tier_3: 2 };

export function useTheme(): ThemeApi {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

export function useOptionalTheme(): ThemeApi | null {
  return useContext(ThemeContext);
}

function buildApi(manifest: ThemeManifest, assets: Map<string, string>): ThemeApi {
  const skinId = manifest.skinId;
  const v = manifest.vocabulary;
  const a = manifest.assets;
  // 优先使用内联包生成的 blob URL（一次请求拿到全部矢量资源），缺失时回退到静态文件 URL
  const asset = (rel: string) => {
    if (!rel) return '';
    const key = rel.replace(/^\/+/, '');
    return assets.get(key) ?? `/themes/${skinId}/${key}`;
  };

  const resLabel = (id: ResourceId): string => v.resources?.[id]?.label ?? id;
  const resShort = (id: ResourceId): string => v.resources?.[id]?.short ?? resLabel(id);
  const tierName = (tier: TierId): string => v.tiers?.[TIER_INDEX[tier]] ?? tier;

  const cardName = (card: { id: string; tier: TierId; bonus: BonusResourceId }): string => {
    if (v.cardNames && v.cardNames[card.id]) return v.cardNames[card.id];
    return fillTemplate(v.cardNamePattern ?? '{tier}·{resource}', {
      tier: tierName(card.tier),
      resource: resLabel(card.bonus),
    });
  };

  const patronName = (patronId: string): string =>
    v.patronNames?.[patronId] ?? v.patronTitle ?? v.terms?.patron ?? '';

  const t = (key: string, params?: Record<string, string | number>): string => {
    const tpl = v.ui?.[key];
    if (tpl === undefined) return key;
    return fillTemplate(tpl, params);
  };

  const resIcon = (id: ResourceId): string => asset(a.resourceIcons?.[id] ?? a.resourceIcons?.res_1 ?? '');
  const resChip = (id: ResourceId): string =>
    asset(a.resourceChips?.[id] ?? a.resourceIcons?.[id] ?? a.resourceIcons?.res_1 ?? '');

  const cardArt = (card: { id: string; tier: TierId; bonus: BonusResourceId }): string => {
    const byCard = a.cardArtByCard?.[card.id];
    if (byCard) return asset(byCard);
    const byTierRes = a.cardArtByTierResource?.[`${card.tier}.${card.bonus}`];
    if (byTierRes) return asset(byTierRes);
    const byTier = a.cardArtByTier?.[card.tier];
    if (byTier) return asset(byTier);
    return '';
  };

  const cardBack = (tier: TierId): string => {
    const rel = a.cardBacks?.[tier] ?? a.cardBacks?.tier_1 ?? '';
    return rel ? asset(rel) : '';
  };

  const cardFrame = (tier: TierId): string => {
    const rel = a.cardFrames?.[tier] ?? a.cardFrames?.tier_1 ?? '';
    return rel ? asset(rel) : '';
  };

  const patronPortrait = (patronId: string): string =>
    asset(a.patronPortraits?.[patronId] ?? a.patronPortrait ?? '');

  // ---- v2.1：grid_core 词汇辅助（旧皮肤不填时回退到抽象 ID）----
  const fuelLabel = (id: string): string => v.fuels?.[id]?.label ?? id;
  const fuelShort = (id: string): string => v.fuels?.[id]?.short ?? fuelLabel(id);
  const fuelEmoji = (id: string): string => v.fuels?.[id]?.emoji ?? '';
  const regionName = (id: string): string => v.regions?.[id] ?? id;
  const cityName = (id: string): string => {
    if (v.cities?.[id]) return v.cities[id];
    const num = String(Number(String(id).replace(/\D/g, '')) || 0).padStart(2, '0');
    return fillTemplate(v.ui?.['city.fallbackPattern'] ?? '{city} {n}', {
      city: v.terms?.city ?? 'city',
      n: num,
    });
  };

  const resourceParts = (res: Partial<Record<ResourceId, number>>): LogPart[] => {
    const parts: LogPart[] = [];
    let first = true;
    for (const id of RESOURCE_IDS) {
      const n = res[id] ?? 0;
      if (!n) continue;
      if (!first) parts.push({ kind: 'text', text: '、' });
      first = false;
      parts.push({ kind: 'icon', res: id });
      parts.push({ kind: 'text', text: `×${n}` });
    }
    return parts;
  };

  const formatEvent = (
    env: { seq: number; event: { type: string; [k: string]: unknown } },
    ctx: LogContext,
  ): LogPart[] => {
    const e = env.event as { type: string; [k: string]: unknown };
    let key = e.type;
    if (e.type === 'RESERVE_CARD' && typeof e.source === 'string') {
      const sub = `${e.type}.${e.source}`;
      if (manifest.logTemplates[sub] !== undefined) key = sub;
    }
    const tpl = manifest.logTemplates[key];
    if (!tpl) return [];
    const actorId = typeof e.actorId === 'string' ? e.actorId : '';
    const scoreUnit = v.scoreUnit ?? '';
    const pointsNote = typeof e.points === 'number' && e.points > 0 ? `（+${e.points} ${scoreUnit}）` : '';
    const ui = v.ui ?? {};
    const plantName = (num: unknown) =>
      fillTemplate(ui['plant.namePattern'] ?? '{number}', { number: num === undefined || num === null ? '' : String(num) });
    const fuelOf = (f: unknown) => (typeof f === 'string' ? fuelLabel(f) : '');
    const fuelListOf = (obj: unknown, itemKey: string, fallback: string) => {
      if (!obj || typeof obj !== 'object') return '';
      const entries = Object.entries(obj as Record<string, unknown>).filter(([, n]) => typeof n === 'number' && n > 0);
      return entries
        .map(([f, n]) => fillTemplate(ui[itemKey] ?? fallback, { n: String(n), fuel: fuelOf(f) }))
        .join(ui['list.sep'] ?? '、');
    };

    const values: Record<string, string | LogPart[]> = {
      player: ctx.playerName(actorId),
      count: e.count === undefined ? '' : String(e.count),
      score: e.score === undefined ? '' : String(e.score),
      points: e.points === undefined ? '' : String(e.points),
      pointsNote,
      tier: typeof e.tier === 'string' ? tierName(e.tier as TierId) : '',
      resource: resLabel('wild'),
      // ---- grid_core 事件占位符 ----
      round: e.round === undefined ? '' : String(e.round),
      stepLabel: e.step === undefined ? '' : (ui[`step.${e.step}`] ?? String(e.step)),
      plant: plantName(e.plantNumber),
      number: e.plantNumber === undefined ? '' : String(e.plantNumber),
      bid: e.bid === undefined ? '' : String(e.bid),
      amount: e.amount === undefined ? '' : String(e.amount),
      price: e.price === undefined ? '' : String(e.price),
      reasonLabel: typeof e.reason === 'string' ? (ui[`reason.${e.reason}`] ?? e.reason) : '',
      fuel: fuelOf(e.fuel),
      city: typeof e.cityId === 'string' ? cityName(e.cityId) : '',
      houseCost: e.houseCost === undefined ? '' : String(e.houseCost),
      linkCost: e.linkCost === undefined ? '' : String(e.linkCost),
      totalCost: e.totalCost === undefined ? '' : String(e.totalCost),
      powered: e.powered === undefined ? '' : String(e.powered),
      income: e.income === undefined ? '' : String(e.income),
      cost: e.cost === undefined ? '' : String(e.cost),
      fuelList: '',
    };

    if (e.type === 'TAKE_RESOURCES' || e.type === 'DISCARD_RESOURCES') {
      values.resources = resourceParts((e.resources ?? {}) as Partial<Record<ResourceId, number>>);
    }
    if (e.type === 'RESERVE_CARD') {
      if (typeof e.cardId === 'string') {
        const card = ctx.cardById(e.cardId);
        values.cardName = card ? cardName(card) : e.cardId;
      } else {
        values.cardName = '';
      }
      const goldGained = typeof e.gainedWild === 'boolean' ? e.gainedWild : false;
      values.goldNote = goldGained
        ? fillTemplate(v.phrases?.goldGained ?? '', { resource: resLabel('wild') })
        : '';
    }
    if (e.type === 'BUY_CARD') {
      const card = typeof e.cardId === 'string' ? ctx.cardById(e.cardId) : undefined;
      values.cardName = card ? cardName(card) : String(e.cardId ?? '');
    }
    if (e.type === 'CLAIM_PATRON') {
      values.patronName = patronName(String(e.patronId ?? ''));
    }
    if (e.type === 'FUEL_DISCARDED') {
      values.fuelList = fuelListOf(e.fuel, 'fuel.listItem', '{n} {fuel}');
    }
    if (e.type === 'MARKET_RESTOCKED') {
      values.fuelList = fuelListOf(e.added, 'fuel.restockItem', '{fuel}+{n}');
    }

    // 模板切分为文本 / 片段数组
    const out: LogPart[] = [];
    const re = /\{(\w+)\}/g;
    let last = 0;
    let m: RegExpExecArray | null;
    const pushText = (text: string) => {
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
  };

  return {
    manifest,
    skinId,
    t,
    raw: (key: string) => v.ui?.[key],
    asset,
    resIcon,
    resChip,
    cardArt,
    cardBack,
    cardFrame,
    patronPortrait,
    resLabel,
    resShort,
    tierName,
    cardName,
    patronName,
    scoreUnit: v.scoreUnit ?? '',
    fuelLabel,
    fuelShort,
    fuelEmoji,
    regionName,
    cityName,
    formatEvent,
  };
}

interface ThemeProviderProps {
  /** 主题 id（ThemePack v3：themes/<themeId>） */
  themeId: string;
  /** 当前玩法 id：决定读取该主题下哪个游戏内容包（packs/<gameId>.json） */
  gameId: string;
  children: ReactNode;
}

interface ThemeBundle {
  skinId: string;
  files?: Record<string, { type: string; text: string }>;
}

interface LoadedTheme {
  manifest: ThemeManifest;
  assets: Map<string, string>;
}

/** 拉取主题包：合成清单（主题级 tokens + 该游戏 pack）+ 该游戏的内联矢量资源包（并行） */
async function loadTheme(themeId: string, gameId: string): Promise<LoadedTheme> {
  const enc = encodeURIComponent(themeId);
  const encGame = encodeURIComponent(gameId);
  const [mfRes, bundleRes] = await Promise.all([
    fetch(`/api/themes/${enc}/manifest?gameId=${encGame}`),
    fetch(`/api/themes/${enc}/bundle?gameId=${encGame}`).catch(() => null),
  ]);
  if (!mfRes.ok) throw new Error(`HTTP ${mfRes.status}`);
  const manifest = (await mfRes.json()) as ThemeManifest;
  const assets = new Map<string, string>();
  if (bundleRes && bundleRes.ok) {
    try {
      const bundle = (await bundleRes.json()) as ThemeBundle;
      for (const [rel, f] of Object.entries(bundle.files ?? {})) {
        assets.set(rel, URL.createObjectURL(new Blob([f.text], { type: f.type || 'image/svg+xml' })));
      }
    } catch {
      /* 内联资源解析失败不阻塞：asset() 会回退到 /themes/<skinId>/<rel> */
    }
  }
  return { manifest, assets };
}

/**
 * Theme Runtime：按 skinId 加载主题包 manifest.json + 内联矢量资源包，
 * 把 tokens 写成 --g-* CSS 变量，并向组件树提供词汇表 / 资产解析 / 日志模板渲染。
 */
export function ThemeProvider({ themeId, gameId, children }: ThemeProviderProps) {
  const [loaded, setLoaded] = useState<LoadedTheme | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const cacheRef = useRef<Map<string, LoadedTheme>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `${themeId}:${gameId}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setLoaded(cached);
      setError(null);
      return;
    }
    setError(null);
    loadTheme(themeId, gameId)
      .then((theme) => {
        if (cancelled) return;
        cacheRef.current.set(cacheKey, theme);
        setLoaded(theme);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [themeId, gameId, reloadNonce]);

  const manifest = loaded?.manifest ?? null;

  useEffect(() => {
    if (!manifest) return;
    const vars = tokenToCssVars(manifest);
    const root = document.documentElement;
    for (const [k, val] of Object.entries(vars)) root.style.setProperty(k, val);
    root.style.setProperty('--g-skin-id', manifest.skinId);
    root.setAttribute('data-skin', manifest.skinId);
    document.body.style.background = manifest.tokens.color.bg;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', manifest.tokens.color.bg);
    return () => {
      root.removeAttribute('data-skin');
    };
  }, [manifest]);

  const api = useMemo(
    () => (loaded ? buildApi(loaded.manifest, loaded.assets) : null),
    [loaded],
  );

  if (!api) {
    return (
      <div className="boot-screen">
        {error ? (
          <div className="boot-card">
            <p className="boot-title">主题加载失败</p>
            <p className="boot-sub">{themeId} · {error}</p>
            <button type="button" className="p-btn p-btn-primary" onClick={() => setReloadNonce((n) => n + 1)}>
              重试
            </button>
          </div>
        ) : (
          <div className="boot-card">
            <div className="boot-spinner" />
            <p className="boot-sub">正在加载主题…</p>
          </div>
        )}
      </div>
    );
  }

  return <ThemeContext.Provider value={api}>{children}</ThemeContext.Provider>;
}
