import fs from 'node:fs';
import path from 'node:path';
import {
  THEME_SCHEMA_VERSION,
  composeThemeManifest,
  type GameCatalogEntry,
  type ThemeGamePack,
  type ThemeManifest,
  type ThemePackInfo,
  type ThemePackManifest,
} from '@boardgame/shared';
import { config } from './config';
import type { EntitlementService } from './entitlement';
import type { Store } from './store';

export interface LoadedTheme {
  manifest: ThemePackManifest;
  dir: string;
  /** gameId -> 游戏内容包（术语 / 日志模板 / 扩展色 / 专属资产） */
  packs: Map<string, ThemeGamePack>;
}

/**
 * Catalog（ThemePack v3）：启动时扫描 themes 目录：
 *   themes/<themeId>/manifest.json       主题级清单（设计系统 + 品牌 + 价格）
 *   themes/<themeId>/packs/<gameId>.json 游戏内容包（一个主题支持多款游戏）
 * 不参与渲染，不维护第二份商品数据。
 */
export class Catalog {
  private themes = new Map<string, LoadedTheme>();

  constructor(
    private themesDir = config.themesDir,
    private store: Store,
  ) {
    this.scan();
  }

  scan(): void {
    this.themes.clear();
    if (!fs.existsSync(this.themesDir)) return;
    for (const name of fs.readdirSync(this.themesDir)) {
      const dir = path.join(this.themesDir, name);
      if (!fs.statSync(dir).isDirectory()) continue;
      const mf = path.join(dir, 'manifest.json');
      if (!fs.existsSync(mf)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(mf, 'utf8')) as ThemePackManifest;
        if (manifest.schemaVersion !== THEME_SCHEMA_VERSION || manifest.themeId !== name) {
          console.warn(`[catalog] 跳过非法主题包 ${name}（schemaVersion/themeId 不匹配）`);
          continue;
        }
        const packs = new Map<string, ThemeGamePack>();
        const packsDir = path.join(dir, 'packs');
        if (fs.existsSync(packsDir)) {
          for (const file of fs.readdirSync(packsDir)) {
            if (!file.endsWith('.json')) continue;
            const gameId = file.slice(0, -'.json'.length);
            const pack = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8')) as ThemeGamePack;
            if (pack.gameId !== gameId) {
              console.warn(`[catalog] 跳过非法内容包 ${name}/packs/${file}（gameId 不匹配）`);
              continue;
            }
            packs.set(gameId, pack);
          }
        }
        this.themes.set(manifest.themeId, { manifest, dir, packs });
      } catch (e) {
        console.warn(`[catalog] 解析 ${name}/manifest.json 失败：`, (e as Error).message);
      }
    }
  }

  getTheme(themeId: string): LoadedTheme | undefined {
    return this.themes.get(themeId);
  }

  getPack(themeId: string, gameId: string): ThemeGamePack | undefined {
    return this.themes.get(themeId)?.packs.get(gameId);
  }

  supportsGame(themeId: string, gameId: string): boolean {
    return Boolean(this.themes.get(themeId)?.packs.has(gameId));
  }

  /** 运行时合成清单：主题级 tokens/品牌 + 该游戏的 pack（术语/日志/资产/扩展色） */
  composedManifest(themeId: string, gameId: string): ThemeManifest | undefined {
    const t = this.themes.get(themeId);
    const pack = t?.packs.get(gameId);
    if (!t || !pack) return undefined;
    return composeThemeManifest(t.manifest, pack);
  }

  allThemes(): LoadedTheme[] {
    return [...this.themes.values()].sort((a, b) => {
      const ad = a.manifest.isDefault ? 0 : 1;
      const bd = b.manifest.isDefault ? 0 : 1;
      if (ad !== bd) return ad - bd;
      const ap = a.manifest.price.type === 'free' ? 0 : 1;
      const bp = b.manifest.price.type === 'free' ? 0 : 1;
      return ap - bp || a.manifest.name.localeCompare(b.manifest.name);
    });
  }

  /** 支持某款游戏的主题（默认主题排前） */
  themesForGame(gameId: string): LoadedTheme[] {
    return this.allThemes().filter((t) => t.packs.has(gameId));
  }

  /**
   * 全局默认主题：主题级 manifest.isDefault（喵喵甜品屋）。
   * 用户没有主动装备过主题时（store 里无记录）一律用它，与当前玩法的 pack.isDefault 无关——
   * 主题全局优先：选喵喵甜品屋后三款桌游都保持喵喵甜品屋，除非用户在左下角主题入口主动切换。
   */
  globalDefaultThemeId(): string {
    const list = this.allThemes();
    return (list.find((t) => t.manifest.isDefault) ?? list[0])?.manifest.themeId ?? '';
  }

  /** 某款游戏在「主题不支持它」时的兜底主题：优先 pack.isDefault 标记，否则取支持该游戏的首个主题 */
  defaultThemeId(gameId: string): string | undefined {
    const list = this.themesForGame(gameId);
    return (list.find((t) => t.packs.get(gameId)?.isDefault) ?? list[0])?.manifest.themeId;
  }

  themeInfos(userId: string | null, entitlement: EntitlementService): ThemePackInfo[] {
    const equippedTheme =
      (userId ? this.store.getEquippedTheme(userId) : undefined) || this.globalDefaultThemeId();
    return this.allThemes().map(({ manifest: m, packs }) => ({
      themeId: m.themeId,
      name: m.name,
      tagline: m.tagline,
      styleTag: m.styleTag,
      rarity: m.rarity,
      price: m.price,
      preview: {
        cover: `/themes/${m.themeId}/${m.preview.cover}`,
        screenshots: m.preview.screenshots.map((p) => `/themes/${m.themeId}/${p}`),
      },
      manifestVersion: m.version,
      games: [...packs.keys()],
      gameTitles: Object.fromEntries([...packs.entries()].map(([gid, p]) => [gid, p.vocabulary.gameTitle])),
      gameTaglines: Object.fromEntries([...packs.entries()].map(([gid, p]) => [gid, p.brand?.tagline ?? m.tagline])),
      gameCovers: Object.fromEntries(
        [...packs.entries()].map(([gid, p]) => [gid, `/themes/${m.themeId}/${p.brand?.preview?.cover ?? m.preview.cover}`]),
      ),
      isDefault: Boolean(m.isDefault),
      owned: entitlement.has(userId, m.themeId),
      equipped: equippedTheme === m.themeId,
    }));
  }

  /** 玩法目录：每个玩法列出支持它的主题（默认主题 + 其它可选主题） */
  gameCatalog(
    games: Array<{ gameId: string; minPlayers: number; maxPlayers: number; configOptions?: Record<string, unknown> }>,
    userId: string | null,
    entitlement: EntitlementService,
  ): GameCatalogEntry[] {
    return games.map((g) => ({
      gameId: g.gameId,
      minPlayers: g.minPlayers,
      maxPlayers: g.maxPlayers,
      defaultThemeId: this.defaultThemeId(g.gameId) ?? '',
      configOptions: g.configOptions,
      themes: this.themesForGame(g.gameId).map(({ manifest: m, packs }) => ({
        themeId: m.themeId,
        name: m.name,
        tagline: packs.get(g.gameId)?.brand?.tagline ?? m.tagline,
        owned: entitlement.has(userId, m.themeId),
      })),
    }));
  }
}
