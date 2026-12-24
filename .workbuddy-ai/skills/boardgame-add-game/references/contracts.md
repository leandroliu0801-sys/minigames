# 平台契约与接入点（contracts）

本文件是编码阶段（阶段 C）的事实依据，所有签名与路径均取自 BoardGame Hub 当前仓库实现。若仓库代码与本文件不一致，以仓库代码为准，并在阶段 D 回填时更新本文件。

## 1. 仓库结构与接入点总览

```
boardgame-hub/
├── packages/
│   ├── shared/                  # 平台类型与主题包类型（新玩法不改）
│   ├── engine-core/             # GamePlugin 契约、GameRuntime、RNG（新玩法不改语义）
│   └── games/
│       ├── gems-core/           # 参考实现 1（璀璨宝石）
│       └── grid-core/           # 参考实现 2（电力公司）
│           ├── package.json
│           ├── src/{types,data,engine,index}.ts
│           └── test/grid-core.test.ts
├── apps/
│   ├── server/src/rooms.ts      # GAME_PLUGINS 注册（新玩法加一条）
│   ├── server/package.json      # 依赖 @boardgame/<kebab>
│   └── web/src/
│       ├── games/registry.ts    # GAME_SCREENS 注册（新玩法加一条）
│       ├── games/<kebab>/ui/    # 玩法界面
│       ├── theme/ThemeContext.tsx
│       └── platform/            # 平台外壳（新玩法不改）
├── themes/<themeId>/            # 主题包 v3（manifest.json + packs/<gameId>.json + assets/<gameId>/ + preview/）
├── tools/
│   ├── vocab-check.ts           # 架构边界扫描（新增玩法词表）
│   ├── theme-check.ts           # 主题包校验（新增 gameId 分组）
│   ├── e2e-server.ts / e2e-grid.ts
│   └── gen-grid-assets.mjs      # 主题资产生成脚本模板
├── docs/
│   ├── 07-new-game-onboarding.md
│   ├── README.md
│   ├── games/<id>/{rules-and-state-spec,data-appendix,ui-wireframes}.md
│   └── design/<game>/{style-board.png,game-screen-concept.png,board-map-concept.png,prototype/}
├── tsconfig.json                # paths + include
├── vitest.config.ts             # alias
└── package.json                 # scripts
```

`<id>` 例：`grid_core`；`<kebab>` = `<id>` 把下划线换连字符，例：`grid-core`；包名 `@boardgame/<kebab>`。主题目录 `themes/<themeId>/`（`manifest.json` 的 `themeId` 必须与目录名一致）；该玩法在某主题下的内容包为 `themes/<themeId>/packs/<id>.json`（`gameId` 必须与文件名一致，资产路径以 `assets/<id>/` 开头）；该玩法的默认主题由对应 pack 的 `isDefault: true` 标记（每个 gameId 至多一个）。

## 2. GamePlugin 契约（`packages/engine-core/src/types.ts`）

```ts
export interface GamePlayerInit { id: string; nickname: string; seat: number; }

export interface SetupContext<TConfig> {
  players: GamePlayerInit[];
  config: TConfig;
  rngSeed: string;
}

export interface ValidActionDescriptor<TAction = unknown> {
  type: string;
  label: string;
  action: TAction;
}

export interface TurnInfo { round: number; phase: string; activePlayerIds: string[]; }

export interface GameEndResult { ended: boolean; rankings?: RankingEntry[]; }

export interface ApplyActionResult<TState, TAction> {
  valid: boolean;
  error?: string;
  errorCode?: string;
  nextState?: TState;
  events?: GameEventBase[];
}

export interface GamePlugin<TState, TAction, TConfig, TPlayerView> {
  meta: GameMeta & { defaultConfig: TConfig };
  normalizeConfig?(raw: unknown): TConfig;
  setup(ctx: SetupContext<TConfig>): TState;
  getTurnInfo(state: TState): TurnInfo;
  getValidActions(state: TState, playerId: string): ValidActionDescriptor<TAction>[];
  applyAction(state: TState, playerId: string, action: TAction): ApplyActionResult<TState, TAction>;
  getPlayerView(state: TState, viewerId: string | null): TPlayerView;
  checkGameEnd(state: TState): GameEndResult;
  pickBotAction(state: TState, playerId: string): TAction;
}
```

要点：

- `setup` 是唯一初始化入口，玩家顺序取 `ctx.players` 的 `seat`；随机只从 `ctx.rngSeed` 派生，不直接调用 `Math.random`。
- `applyAction` 必须**无副作用**：返回 `nextState` 新对象，`valid: false` 时不返回 `nextState`，并给出 `errorCode`（如 `'NOT_YOUR_TURN'`、`'INVALID_ACTION'`，或玩法自定义码，界面用 `toast.*` / `err.*` 文案映射）。
- `events` 只放抽象 ID 与数值（`type` 对应主题 `logTemplates` 的 key，`actorId` 为操作者），由主题层 `formatEvent` 渲染文案。
- `getPlayerView(state, viewerId)`：`viewerId === null` 时返回观战视图；隐藏信息（手牌、牌库顺序等）不得出现在他人视图中。
- `getTurnInfo` 的 `phase` 是界面默认页签映射的依据（`defaultTabFor(phase)`）。
- `checkGameEnd` 返回 `{ ended, rankings }`；`RankingEntry = { playerId, rank, score, details?: Record<string, string | number> }`，`details` 只放抽象 ID 与数值，结算界面用主题词表渲染。
- `pickBotAction` 必须对任意 `getValidActions` 非空的局面返回合法动作，且能推进到终局（不得出现僵持循环）。
- 引擎层约束（`vocab:check` 强制）：规则包 `src` 无中文、无 `@boardgame/server|web` 或主题依赖、无 `Date.now / Math.random / setTimeout / setInterval / fetch / XMLHttpRequest / document. / window.`。

## 3. GameMeta（`packages/shared/src/types.ts`）

```ts
export interface GameMeta {
  id: string;                    // 内部代号，不直接展示
  minPlayers: number;
  maxPlayers: number;
  defaultSkinId: string;         // 默认皮肤 skinId，如 'grid_core.classic_grid'
  configOptions?: Record<string, unknown>;  // 平台透传给房间创建界面
}
```

- 平台展示名来自主题 `vocabulary.gameTitle`，`meta.id` 不展示给玩家。
- `configOptions` 是平台已支持的通用声明通道（`apps/web/src/platform/RoomScreen.tsx` 消费）：
  - `turnTimeoutSeconds: number[]`：可选回合超时档位。
  - `targetPoints: number[]`：可选目标分档位（`gems_core` 使用）。
  - `regionSelection: { optionKey, modeKey, items, adjacency, countByPlayers }`：可选「可选区域」配置（`grid_core` 使用），`optionKey/modeKey` 是配置字段名，`items` 为抽象 ID 列表，`adjacency` 为邻接表，`countByPlayers` 为人数 → 入选区域数。
  新玩法需要的房间选项优先用这两个通用机制；都不适用时才在平台加**可选**字段，并保证旧玩法行为不变。

## 4. 服务端接入

- `apps/server/src/rooms.ts`：

```ts
import { <camel>Plugin } from '@boardgame/<kebab>';
export const GAME_PLUGINS = {
  gems_core: gemsCorePlugin,
  grid_core: gridCorePlugin,
  <id>: <camel>Plugin,          // 新增这一条
} as const;
export type SupportedGameId = keyof typeof GAME_PLUGINS;
```

- `apps/server/package.json`：`dependencies` 增加 `"@boardgame/<kebab>": "*"`。
- 服务端只通过 `GamePlugin` 泛型接口工作，不得出现任何玩法词汇（`vocab:check` 扫描 `apps/server/src`）。
- 目录服务 `apps/server/src/catalog.ts` 按 `manifest.gameId` 过滤主题包，无需为新玩法改代码。

## 5. 前端接入

### 5.1 注册表（`apps/web/src/games/registry.ts`）

```ts
export interface GameScreenProps {
  room: RoomStatePayload;
  view: GameViewPayload | null;
  ended: GameEndedPayload | null;
  connection: ConnectionState;
  submitAction: (action: unknown) => void;
  toggleAuto: (enabled: boolean) => void;
  restart: () => void;
  leaveRoom: () => void;
  openChat: () => void;
  actionError: { code: string; nonce: number } | null;
  skinId: string;
}

export const GAME_SCREENS: Record<string, ComponentType<GameScreenProps>> = {
  gems_core: GemsGameScreen,
  grid_core: GridGameScreen,
  <id>: <Name>GameScreen,       // 新增这一条
};
```

### 5.2 玩法界面组织（参考 `apps/web/src/games/grid-core/ui/`）

- `<Name>GameScreen.tsx`：外壳与状态编排，调用 `helpers.ts` 计算默认页签与自动抽屉。
- `GridMap.tsx` 类组件：有版图的玩法把版图拆成独立组件（坐标、区域、节点、标签均来自主题 `assets`）。
- `parts.tsx` / `dialogs.tsx` / `icons.tsx`：纯展示组件与内联 SVG 图标。
- `helpers.ts`：`defaultTabFor(phase)`（phase → 默认页签）、`autoSheetFor(g, selfId)`（决策点 → 自动弹出的抽屉）、`decisionKey(g)`（决策点标识，只在变化时应用默认页签/抽屉，避免玩家操作中被打断）。
- `grid.css` 类独立样式文件：只用 `var(--g-*)` 与主题变量，不写 `#hex` 字面色值。

### 5.3 主题运行时（`apps/web/src/theme/ThemeContext.tsx`）

```ts
export interface ThemeApi {
  manifest: ThemeManifest;
  skinId: string;
  t: (key: string, params?: Record<string, string | number>) => string;   // 读 vocabulary.ui[key] 等
  asset: (rel: string) => string;        // /themes/<skinId>/<rel>
  resIcon: (id: ResourceId) => string;
  cardArt / patronPortrait / resShort;   // gems 专用便捷方法
  fuelShort: (id: string) => string;     // v2.1 grid 便捷方法
  scoreUnit: string;
  formatEvent: (env) => LogPart[];       // 按 logTemplates 渲染日志
}
export function useTheme(): ThemeApi;
```

- 玩法界面里所有玩家可见文字必须来自 `t('game.xxx')` 或 `t('phase.xxx')` 等主题 `vocabulary.ui` key，不得在 `.tsx` 里硬编码玩法中文。
- 有版图/复杂布局的玩法：坐标、区域色块路径、连接标签落点写进主题 `assets.cityNodes / regionShapes / linkLabels`，组件只读取，不在代码里写死坐标。

## 6. 文件改动清单（新增玩法时必须核对）

| 文件 | 改动 |
| --- | --- |
| `packages/games/<kebab>/package.json` | 新建：`"name": "@boardgame/<kebab>"`、`"main"/"types": "./src/index.ts"`、`"exports": { ".": "./src/index.ts" }`、deps `@boardgame/shared: "*"`、`@boardgame/engine-core: "*"` |
| `packages/games/<kebab>/src/{types,data,engine,index}.ts` | 新建；`index.ts` 重新导出 `types`、`data` 常量与插件对象 |
| `packages/games/<kebab>/test/<kebab>.test.ts` | 新建；vitest 自动发现 `packages/**/test/**/*.test.ts` |
| `tsconfig.json` | `paths` 加 `"@boardgame/<kebab>": ["packages/games/<kebab>/src/index.ts"]`（有单独 data 子路径时再加一条）；`include` 加 `"packages/games/<kebab>/src"` |
| `vitest.config.ts` | `resolve.alias` 加 `'@boardgame/<kebab>': r('./packages/games/<kebab>/src/index.ts')` |
| `apps/server/package.json` | `dependencies` 加 `"@boardgame/<kebab>": "*"` |
| `apps/server/src/rooms.ts` | import 插件，`GAME_PLUGINS` 加一条 |
| `apps/web/src/games/<kebab>/ui/*` | 新建玩法界面与 CSS |
| `apps/web/src/games/registry.ts` | import 界面组件，`GAME_SCREENS` 加一条 |
| `themes/<themeId>/packs/<id>.json` + `themes/<themeId>/assets/<id>/` | 为每个要支持新玩法的主题新增 pack（`vocabulary` / `logTemplates` / `tokens.color` 扩展色 / `assets`）与资产；默认主题的 pack 标 `isDefault: true`；如新建主题，再写主题级 `manifest.json`（`schemaVersion: 3`）与 `preview/` |
| `tools/gen-<kebab>-assets.mjs` | 新建主题资产与 pack 生成脚本（写 `themes/<themeId>/assets/<id>/**`、`themes/<themeId>/packs/<id>.json` 与 `preview/*.svg`；从原型 `data.js` 取布局字段，与 `src/data.ts` 对齐校验） |
| `tools/vocab-check.ts` | `GAMEPLAY_WORDS` 追加新玩法中文词（会被服务端 / 界面 / 平台外壳共同检查）；界面特有词追加到 `UI_FORBIDDEN`，平台禁止词追加到 `PLATFORM_FORBIDDEN` |
| `tools/theme-check.ts` | 新增 `<GAME>_TERMS`、`<GAME>_REQUIRED_UI_KEYS`、`<GAME>_REQUIRED_LOG_TEMPLATES` 等常量，并在 pack 循环里加 `if (gameId === '<id>') { ... }` 分组校验词表、扩展色、资产存在性与体积（资产路径须以 `assets/<id>/` 开头，`MAX_THEME_BYTES = 8MB`） |
| `tools/e2e-<kebab>.ts` | 新建端到端脚本（复制 `tools/e2e-grid.ts`，端口避开 8787/8790/8798 等已用端口，例如 8799） |
| `package.json`（根） | `scripts` 加 `"e2e:<kebab>": "tsx tools/e2e-<kebab>.ts"` |
| `docs/README.md` | 文档地图与进展记录回填 |

## 7. ThemePack v3 清单（`packages/shared/src/theme.ts`）

一个主题 = 主题级清单 `ThemePackManifest`（`themes/<themeId>/manifest.json`）+ 每游戏内容包 `ThemeGamePack`（`themes/<themeId>/packs/<gameId>.json`）；运行时由 `composeThemeManifest(theme, pack)` 合成前端消费的 `ThemeManifest`（`schemaVersion: 1`、`skinId = themeId`、`gameId = pack.gameId`、`tokens.color = { ...theme.tokens.color, ...pack.tokens.color }`、`vocabulary / logTemplates / assets` 来自 pack）。

```ts
export const THEME_SCHEMA_VERSION = 3;

export interface ThemePackManifest {
  schemaVersion: 3;
  themeId: string;               // 必须等于 themes/ 下的目录名
  version: string;
  name: string;
  tagline: string;
  styleTag: 'soft-cute' | 'flat-cute' | 'plush' | 'pixel' | 'retro-fantasy';
  rarity: 'standard' | 'premium' | 'limited';
  price: { type: 'free' } | { type: 'points'; points: number } | { type: 'cash'; cents: number };
  preview: { cover: string; screenshots: string[] };   // 相对主题目录
  isDefault?: boolean;           // 平台默认主题（全局唯一）
  minAppVersion?: string;
  tokens: ThemeTokens;           // 基础设计 Token（不含游戏扩展色）
}

export interface ThemeGamePack {
  gameId: string;                // 必须等于 packs/ 下的文件名
  isDefault?: boolean;           // 该主题是否为这款游戏的默认主题（每个 gameId 至多一个）
  vocabulary: ThemeVocabulary;
  logTemplates: Record<string, string>;
  tokens?: { color?: Partial<ThemeTokens['color']> };  // 游戏扩展色（resource / fuel / region / ...）
  assets: ThemeAssets;           // 路径必须以 assets/<gameId>/ 开头
}
```

### 7.1 vocabulary

- 通用：`gameTitle`、`scoreUnit`、`terms: Record<string, string>`、`ui?: Record<string, string>`。
- gems 槽位（v2.1 起可选）：`tiers`、`patronTitle`、`resources`、`cardNamePattern`、`cardNames`、`patronNames`、`phrases`。
- grid 槽位（v2.1 可选）：`fuels: Record<fuel_1.., { label, short, emoji? }>`、`regions: Record<region_1.., string>`、`cities: Record<city_01.., string>`。
- 以上 `vocabulary` 写在 `packs/<gameId>.json` 中；新玩法新增词表槽位时，只能**追加可选字段**，旧 pack 不填时行为不变（v2.1 增量原则）。

### 7.2 tokens → CSS 变量（`tokenToCssVars`）

- 必需（写在主题级 `manifest.json` 的 `tokens`）：`color.{bg,surface,surfaceAlt,text,textMuted,primary,onPrimary,accent,success,warning,danger}`、`font.{display,body}`、`radius.{sm,md,lg,pill}`、`shadow.{card,float,pop}`、`border.{card,cardAffordable,cardGold}`、`motion.{fast,normal}`。
- 可选：`color.{bgGradient,frame,accentAlt}`。
- 产出变量：`--g-bg`、`--g-surface`、`--g-surface-alt`、`--g-text`、`--g-text-muted`、`--g-primary`、`--g-on-primary`、`--g-accent`、`--g-success`、`--g-warning`、`--g-danger`、`--g-font-display`、`--g-font-body`、`--g-radius-sm/md/lg/pill`、`--g-shadow-card/float/pop`、`--g-border-card/card-affordable/card-gold`、`--g-motion-fast/normal`，以及可选的 `--g-bg-gradient`、`--g-frame`、`--g-accent-alt`。
- 玩法扩展色（写在 `pack.tokens.color`，合成时合并到主题基础 `tokens.color` 之上）：`color.resource` → `--g-res-<id>-main/soft`；`color.fuel` → `--g-fuel-<n>-main/soft`；`color.region` → `--g-region-<n>`；`color.regionSoft` → `--g-region-<n>-soft`；`color.player[]` → `--g-player-<1..4>`；`color.playerSoft[]` → `--g-player-<1..4>-soft`。
- 新玩法需要新的语义色（如轨距、轨色）时，按同样方式在 `ThemeTokens.color` 追加**可选**字段并在 `tokenToCssVars` 输出，旧皮肤不受影响。

### 7.3 assets

- 通用必需：`logo`；可选：`background`、`tablePattern`、`decor`（`emptySlot/star/victory/coin/bolt/trophy`）、`audio`。
- gems 槽位：`resourceIcons`、`resourceChips`、`cardFrames`、`cardBacks`、`cardArtByTier`、`cardArtByTierResource`、`cardArtByCard`、`patronPortrait`、`patronPortraits`。
- grid 槽位（v2.1）：`boardMap`、`fuelIcons`、`fuelTokens`、`plantFrame`、`plantBack`、`plantArtByKind`、`houseTokens[]`、`step3Card`、`citySlot.{empty10,empty15,empty20,house}`、`cityNodes`（城市节点坐标 + 标签落点）、`regionShapes`（SVG path d）、`linkLabels`（连接费用牌落点）。
- 主题目录结构：`themes/<themeId>/{manifest.json, ART_LOG.md, packs/<gameId>.json, assets/<gameId>/{brand,bg,board,fuels,plants,houses,decor,...}, preview/{cover.svg,screen-1.svg,screen-2.svg}}`；pack 内资产路径统一写 `assets/<gameId>/...`（相对主题目录）；目录内禁止任何 `.ts/.tsx/.js/.mjs/.cjs` 代码文件。
- 装备与回退：装备是全局的（`UserProfile.equippedTheme`，同时只装备一个主题）；某玩家在某款游戏里生效的主题 = 已装备且支持该游戏的主题，否则回退到该游戏默认主题（`catalog.defaultThemeId(gameId)` = 支持该游戏且 pack 标 `isDefault` 的主题，如 gems→`cat_patisserie`、grid→`classic_grid`）。新玩法无需改服务端/前端代码，只要在某主题下加 pack。

## 8. 工具脚本接入细节

### 8.1 `tools/vocab-check.ts`

- 扫描 5 类范围：规则包 `src`（无中文/无禁止依赖/无时间随机 DOM 网络）、服务端（无玩法词）、玩法界面（无玩法词、CSS 无 `#hex`）、平台外壳与主题运行时（无玩法词）、`themes/`（无代码文件）。
- 顶部词表：`GAMEPLAY_WORDS`（基础词，同时作用于服务端与界面）、`UI_FORBIDDEN = [...GAMEPLAY_WORDS, ...界面特有词]`、`PLATFORM_FORBIDDEN = [...GAMEPLAY_WORDS, ...更严格平台词]`。新增玩法时把它的玩法名词/皮肤名/专有名词加进 `GAMEPLAY_WORDS`；注意**不要**把平台通用词（如「回合」「分数」「玩家」）加进去。

### 8.2 `tools/theme-check.ts`

- 扫描主题级 `themes/<themeId>/manifest.json`（`schemaVersion === 3`、`themeId === 目录名`、必填字段、基础 tokens、`preview` 文件、`isDefault` 全局唯一）与 `themes/<themeId>/packs/*.json`（`gameId === 文件名`、每游戏至多一个 `isDefault`、`assets` 路径前缀 `assets/<gameId>/`）。
- 按 `pack.gameId` 分组：为每个玩法写一组常量（`<GAME>_TERMS`、`<GAME>_REQUIRED_UI_KEYS`、`<GAME>_REQUIRED_LOG_TEMPLATES`、词表 ID 列表），并在 pack 循环里加 `if (gameId === '<id>') { ... }` 校验：`vocabulary.gameTitle/scoreUnit`、`terms`、玩法词表（fuels/regions/cities 等）、`vocabulary.ui` 必需 key、`logTemplates`、`pack.tokens.color` 扩展色、`assets` 必需文件存在且非空、目录总大小 ≤ 8MB、目录内无代码文件。
- `vocabulary.ui` 的 key 必须与玩法界面里 `t('...')` 用到的 key 完全一致：先写界面，再 grep `t('` 收集 key，回填到 `theme-check.ts` 与该玩法在各主题下的 `packs/<id>.json`。

### 8.3 端到端脚本模板（`tools/e2e-grid.ts`）

- 直接 `import { createServer } from '../apps/server/src/app'`，监听专用端口（grid 用 8798），`check(name, ok, detail?)` 累计失败数。
- 覆盖：`/api/games` 暴露新玩法（`defaultThemeId` 与支持的 `themes`）→ 各主题下该玩法的合成清单（`/api/themes/:themeId/manifest?gameId=`）与内联包（`/bundle?gameId=`）可访问且只含 `assets/<id>/` 资源 → 1 真人 + 机器人 2/3/4 人整局到结算（校验结算明细字段）→ 双真人各装备不同主题互不干扰（`PUT /api/me/equipped-theme`）→ 回合超时自动托管。新玩法复制后把游戏 ID、主题 ID、视图类型、动作提交逻辑替换为本玩法即可。

### 8.4 主题资产生成脚本模板（`tools/gen-grid-assets.mjs`）

- 读取原型 `docs/design/<game>/prototype/data.js`（用 `Function` 求值 `const XXX_DATA = {...}`）→ 与 `packages/games/<kebab>/src/data.ts` 做 ID 对齐校验（数量、ID 集合）→ 生成 `themes/<themeId>/assets/<gameId>/**/*.svg`、`preview/*.svg` 与 `themes/<themeId>/packs/<gameId>.json`（含布局字段 `cityNodes / regionShapes / linkLabels` 与 `isDefault` 标记）；如需新主题再写主题级 `manifest.json`。
- 只写入主题布局字段，不得修改规则包数据文件；生成后运行 `npm run theme:check`。

## 9. 常用命令

```bash
npm run typecheck      # tsc --noEmit
npm run test           # vitest run（含 packages/**/test、apps/server/test、tools/test）
npm run vocab:check    # 架构边界扫描
npm run theme:check    # 主题包完整性/资产/体积
npm run e2e:server     # 平台端到端（gems_core 等）
npm run e2e:grid       # grid_core 端到端
npm run e2e:<kebab>    # 新玩法端到端
npm run build          # 构建 web
npm run gen:themes     # 重新生成主题资产（如适用）
```

本地起服务：`npm run start`（默认 8787，数据目录可用 `BGH_DATA_DIR` 指定）；Windows 一键启动为仓库根 `start-game.bat`。端口 8790/8798 等被验证脚本占用时，先确认无残留监听进程再排查。
