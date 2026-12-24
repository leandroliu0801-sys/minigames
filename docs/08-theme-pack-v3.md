# 08. 主题化改造（ThemePack v3）

> 状态：**已落地（2026-12-20；v3.2 品牌覆盖增量同日追加）**。本文档描述「一个主题覆盖多款桌游」的 v3 主题包结构、服务端接口、前端运行时与回退规则；v2 总纲（三层分离、命名体系、防乱清单）仍见 [06-theme-first-architecture.md](./06-theme-first-architecture.md)。

## 0. 为什么改

v2 是「每款游戏各自一套皮肤」：`themes/<gameId>.<skinId>/manifest.json`，同一个可爱主题在璀璨宝石与电力公司里各写一份，美术/文案/商店条目都重复，也无法做「主题闯关」（按主题收集多种桌游）。

v3 收敛为**主题（Theme）= 设计系统 + 品牌 + 每游戏内容包**：

- 一个主题支持 1～N 款游戏；装备主题后，该主题支持的所有游戏共用同一套外观；
- 新增游戏 = 在已有主题里加一个 `packs/<gameId>.json`；新增主题 = 加一个 `themes/<themeId>/` 目录；都不需要改代码；
- 当前两个内置主题（均为免费）：

| 主题 id | 名称 | 支持玩法 | 说明 |
| :--- | :--- | :--- | :--- |
| `cat_patisserie` | 喵喵甜品屋 | `gems_core`（喵喵甜品屋）、`grid_core`（糖果工坊）、`habitat_core`（喵喵林间） | 平台默认主题（`isDefault: true`），原「糖果工坊」皮肤并入此主题 |
| `classic_grid` | 经典主题 | `gems_core`、`grid_core`（电力公司）、`habitat_core`（林语秘境） | 复古博物志/羊皮纸风，`grid_core` 的默认主题；`habitat_core` pack 带 v3.2 `brand` 专属标语与封面 |

> 旧 4 套皮肤 `gems_core.cat_patisserie / gems_core.geo_minimal / grid_core.classic_grid / grid_core.candy_works` 已退役；`几何小星球` 归档到 `docs/design/archive/gems_core.geo_minimal/`。

## 1. 目录结构

```text
themes/
  <themeId>/
    manifest.json            # ThemePackManifest：设计系统 + 品牌 + 价格 + 预览图
    packs/
      <gameId>.json          # ThemeGamePack：该主题下某款游戏的词表/日志/扩展色/资产
    assets/
      <gameId>/...           # 该游戏的专属 SVG 资产（pack.assets 里的相对路径以此目录为前缀）
    preview/
      cover.svg              # 主题封面（商店/面板/左下角入口）
      screen-*.svg           # 预览截图
    ART_LOG.md               # 美术生成日志（可选）
```

### 1.1 `manifest.json`（主题级）

```jsonc
{
  "schemaVersion": 3,
  "themeId": "cat_patisserie",        // 必须与目录名一致
  "version": "1.0.0",
  "name": "喵喵甜品屋",
  "tagline": "和猫猫一起烘焙美味星！",
  "styleTag": "soft-cute",
  "rarity": "standard",
  "price": { "type": "free" },        // free | points | cash
  "isDefault": true,                  // 平台默认主题（全局唯一）
  "preview": { "cover": "preview/cover.svg", "screenshots": ["preview/screen-1.svg"] },
  "tokens": {                         // 基础设计 Token（不含游戏扩展色）
    "color": { "bg": "...", "surface": "...", "surfaceAlt": "...", "text": "...", "textMuted": "...",
               "primary": "...", "onPrimary": "...", "accent": "...", "success": "...", "warning": "...", "danger": "..." },
    "font": { "display": "...", "body": "..." },
    "radius": { "sm": "...", "md": "...", "lg": "...", "pill": "..." },
    "shadow": { "card": "...", "float": "...", "pop": "..." },
    "border": { "card": "...", "cardAffordable": "...", "cardGold": "..." },
    "motion": { "fast": "...", "normal": "..." }
  }
}
```

### 1.2 `packs/<gameId>.json`（游戏内容包）

```jsonc
{
  "gameId": "grid_core",              // 必须与文件名一致
  "isDefault": true,                  // 可选：该主题是否为这款游戏的默认主题（每个 gameId 至多一个）
  "brand": {                          // 可选（v3.2）：按玩法覆盖主题级品牌
    "tagline": "采集地形、拼出栖息地、记录物种见闻",
    "preview": { "cover": "preview/habitat-cover.svg", "screenshots": [] }
  },
  "vocabulary": { /* 该游戏的术语/文案/UI 槽位，见 06 与 theme.ts */ },
  "logTemplates": { /* 语义事件 → 日志模板 */ },
  "tokens": {                         // 可选：游戏扩展色，合并到主题基础 tokens.color 之上
    "color": { "fuel": {}, "region": {}, "regionSoft": {}, "player": [], "playerSoft": [] }
  },
  "assets": { /* 该游戏资产槽位；路径必须以 assets/<gameId>/ 开头 */ }
}
```

- `gems_core` pack：`tokens.color.resource` + `resourceIcons/resourceChips/cardFrames/cardBacks/cardArtByTier/patronPortrait/...`
- `grid_core` pack：`tokens.color.fuel/region/regionSoft/player/playerSoft` + `boardMap/fuelIcons/fuelTokens/plantFrame/plantBack/plantArtByKind/houseTokens/step3Card/cityNodes/regionShapes/linkLabels/...`
- `habitat_core` pack：`tokens.color.terrain/player` + `assets.habitat.*`（地形贴图/徽章/动物插画/爪印/纸张/骨架/格位坐标）；`classic_grid` 额外有 `brand`（见 §6）

### 1.3 运行时合成

服务端 `composeThemeManifest(theme, pack)` 把主题级清单与游戏包合成前端消费的 `ThemeManifest`：

- `skinId = themeId`、`gameId = pack.gameId`；
- `tokens.color = { ...theme.tokens.color, ...pack.tokens.color }`；
- `vocabulary / logTemplates / assets` 来自 pack；`name / price / styleTag / rarity` 来自主题；
- `tagline = pack.brand?.tagline ?? theme.tagline`、`preview.cover = pack.brand?.preview?.cover ?? theme.preview.cover`、`preview.screenshots = pack.brand?.preview?.screenshots ?? theme.preview.screenshots`（v3.2 品牌覆盖，未填时与 v3 行为一致）。

前端组件仍通过 `useTheme()` 读取 `manifest / vocabulary / asset()`，**玩法界面零改动**。

## 2. 装备与回退规则

- 装备是**全局**的：`UserProfile.equippedTheme`（空字符串 = 未装备，使用默认主题）；同一用户同时只装备一个主题。
- 某玩家在某款游戏里实际生效的主题 `entitlement.equippedThemeId(userId, gameId)`：
  1. 已装备且拥有、且该主题支持这款游戏 → 用它；
  2. 否则回退到这款游戏的**默认主题**：`catalog.defaultThemeId(gameId)` = 支持该游戏且 `pack.isDefault` 的主题，没有则取支持该游戏的首个主题。
     - `gems_core` → `cat_patisserie`；`grid_core` → `classic_grid`。
- 前端 `App.tsx` 同样按此规则计算 `activeThemeId`；`ThemeSheet` 里对不支持当前玩法的主题显示「暂不支持当前玩法」。
- 在主题面板切换到一个不支持当前玩法的主题时（例如在璀璨宝石里选经典电网），会自动切到该主题支持的第一款玩法（电力公司）。
- 记住上次选择的玩法（`localStorage: bgh.game`），刷新后保持；无效则回落到首个玩法。
- 大厅左下角 `.theme-fab`（封面缩略 + 「当前主题」+ 主题名）与右下角 `.me-fab`（「我的」）对称，点击打开主题面板；顶部另有「主题」胶囊入口，「我的」面板里也有「主题装扮」入口。

## 3. 数据迁移

`Store.load()` 读取旧 `db.json` 时自动迁移：

- `entitlements[].skinId`：旧皮肤 id → 主题 id 并去重（`LEGACY_SKIN_TO_THEME`：`gems_core.cat_patisserie / grid_core.candy_works / gems_core.geo_minimal → cat_patisserie`，`grid_core.classic_grid → classic_grid`）；
- 旧 `equipped: Record<userId, Record<gameId, skinId>>` → `equippedTheme: Record<userId, themeId>`：映射后若包含 `classic_grid` 优先取它，否则取首个；下次落盘写 `equippedTheme` 字段。

## 4. 服务端接口（v3）

| 方法与路径 | 说明 |
| :--- | :--- |
| `GET /api/games` | 玩法目录：`{ gameId, minPlayers, maxPlayers, defaultThemeId, configOptions, themes: [{ themeId, name, tagline, owned }] }`；`themes[].tagline` 按 `pack.brand?.tagline ?? theme.tagline` 输出 |
| `GET /api/themes` | 主题列表（默认主题优先→免费→名称）：`ThemePackInfo { themeId, name, tagline, styleTag, rarity, price, preview, games, gameTitles, gameTaglines?, gameCovers?, isDefault, owned, equipped }`；`gameTaglines/gameCovers` 按 pack 覆盖输出（缺省回退主题级） |
| `GET /api/themes/mine` | 已拥有主题 + `equippedTheme` + `points`（需登录） |
| `PUT /api/me/equipped-theme` | 装备主题 `{ themeId }` → `{ equippedTheme }`；不存在 404 `SKIN_NOT_FOUND`，未拥有 403 `SKIN_NOT_OWNED` |
| `POST /api/themes/:themeId/unlock` | 解锁主题（免费/积分；cash 返回 `SKIN_NOT_PURCHASABLE`） |
| `GET /api/themes/:themeId/manifest?gameId=` | 合成后的运行时 `ThemeManifest`（主题不支持该游戏 → 404） |
| `GET /api/themes/:themeId/bundle?gameId=` | 该主题在该游戏下的内联 SVG 包（只含 `assets/<gameId>/` 下文件；cacheKey `themeId:gameId`） |
| `GET /themes/<themeId>/...` | 主题静态资源（含 `preview/`） |

旧 `/api/skins*`、`/api/me/equipped-skin` 已移除；`/api/auth/guest`、`/api/auth/login` 返回 `equippedTheme`。

## 5. 校验与生成

- `npm run theme:check`（`tools/theme-check.ts`）：校验主题级 manifest（`schemaVersion === 3`、`themeId === 目录名`、必填字段、基础 tokens、预览图存在）、`packs/*.json`（`gameId` 匹配、按 gameId 分组校验词表/日志模板/扩展色/必需资产槽位与文件存在、资产路径前缀 `assets/<gameId>/`、v3.2 `brand`：`tagline` 非空、`preview.cover` 以 `preview/` 开头且文件存在/非空/SVG 合法、`preview.screenshots` 文件存在）、每游戏至多一个 `isDefault` pack、目录内无代码、单主题 ≤ 8MB。
- 生成脚本：`tools/gen-theme-assets.mjs` + `tools/gen-theme-manifests.mjs`（喵喵甜品屋 gems 资产与 pack）、`tools/gen-grid-assets.mjs`（`classic_grid` 与 `cat_patisserie` 的 grid 资产与 pack；含 `isDefault` 标记与主题级 manifest）、`tools/gen-habitat-assets.mjs`（两主题 habitat 资产、pack 与 `classic_grid` 专属封面）。
- 新增游戏时：在**每个要支持它的主题**下新增 `packs/<gameId>.json` 与 `assets/<gameId>/`，`theme:check` 通过即可，无需改服务端/前端代码。

## 6. v3.2 品牌覆盖（按玩法覆盖主题级封面/标语）

同一主题下不同玩法可以有不同的封面与标语，避免「第二主题只有一款游戏的封面」串台（例：`classic_grid` 主题级封面是《电力公司》插画，`habitat_core` 需要《林语秘境》专属封面）。

- 数据：`ThemeGamePack.brand?: { tagline?: string; preview?: { cover?: string; screenshots?: string[] } }`；`cover` 必须位于主题 `preview/` 目录内。
- 合成：`composeThemeManifest` 把 `brand` 合并进 `ThemeManifest.tagline / preview`，前端 `useTheme()` 与 `theme.asset(theme.manifest.preview.cover)` 零改动生效（大厅主卡片、房间/规则页副标题）。
- 接口：`ThemePackInfo.gameTaglines?: Record<gameId, string>`、`gameCovers?: Record<gameId, string>`（值形如 `/themes/classic_grid/preview/habitat-cover.svg`），由 `Catalog.themeInfos` 按 pack 输出；`GET /api/games` 的 `themes[].tagline` 同步覆盖。
- 前端大厅（`LobbyScreen`）：主卡片用合成清单；游戏选择 chip 副标题用 `defaultTheme.gameTaglines[gameId]`；其它主题小卡用 `otherTheme.gameCovers/gameTaglines[gameId]`；左下角主题按钮缩略图用 `currentTheme.gameCovers[gameId]`。
- 兼容：旧 pack 不填 `brand` 时一切回退主题级，行为与 v3 完全一致；`theme:check` 对 `brand` 做存在性与格式校验。
- 当前使用：`themes/classic_grid/packs/habitat_core.json`（`tagline: 采集地形、拼出栖息地、记录物种见闻`，`preview.cover: preview/habitat-cover.svg`）；`cat_patisserie` 暂未填。
