# 主题皮肤规范：喵喵甜品屋 × habitat_core《喵喵林间》与经典主题 × habitat_core《林语秘境》

> gameId：`habitat_core`；主题目录：`themes/cat_patisserie/`（默认，pack `isDefault: true`）与 `themes/classic_grid/`；本玩法内容包：`themes/<themeId>/packs/habitat_core.json`（资产前缀 `assets/habitat_core/`）
> 定位：喵喵甜品屋下为《喵喵林间》——甜品屋后山的猫咪花园，地形片变成「奶油山丘 / 蓝莓溪流 / 饼干树干…」；经典主题下为《林语秘境》——复古博物志风格的荒野图谱。**不新建主题**，两套 pack 验证零代码换皮。
> 状态：**定稿（Gate 6 驳回重做后通过；Gate 7 界面落地；Gate 9 回填）**——最终色板、资产清单与设计偏差见 §9。

## 1. 定位与情绪板

### 《喵喵林间》（cat_patisserie，默认）

- 关键词：软萌手绘、奶油粉彩、圆润描边、猫咪元素点缀
- 参考情绪：甜品屋后山的小花园，猫咪在山丘与溪流间打盹
- 不做什么：不出现原版 IP 名称与标志、不用 emoji
- **画风基准**：`docs/design/habitat-grove/prototype/index.html` 的实际水彩 UI；位图水彩分件（概念图拆件）按槽位进主题资产，见 §5 / §8

### 《林语秘境》（classic_grid）

- 关键词：复古博物志、羊皮纸、墨线手绘、铜版画质感
- 参考情绪：19 世纪探险家的荒野观察笔记
- 不做什么：同上
- **实现**：同版式、同分件，用 `prepare-habitat-bitmaps.py --mode sepia` 把水彩分件映射成羊皮纸/墨线双色，零代码换皮

## 2. vocabulary 术语词典

### 2.1 通用（两主题同构，文案不同）

| key | 喵喵林间 | 林语秘境 |
| --- | --- | --- |
| `gameTitle` | 喵喵林间 | 林语秘境 |
| `scoreUnit` | 绒球 | 见闻 |

### 2.2 terms

| key | 喵喵林间 | 林语秘境 |
| --- | --- | --- |
| `token` | 地形点心 | 地形片 |
| `zone` | 点心篮 | 采集区 |
| `board` | 花园 | 观察版图 |
| `cell` | 格子 | 格位 |
| `card` | 动物卡 | 物种卡 |
| `cube` | 猫咪标记 | 标本针 |
| `hand` | 待客栏 | 记录栏 |
| `bag` | 布袋 | 采集袋 |
| `take` | 取一篮 | 采集 |
| `place` | 摆放 | 铺设 |
| `habitat` | 小窝 | 栖息地 |
| `river` | 奶油河 | 河流 |
| `island` | 布丁岛 | 岛屿 |

### 2.3 玩法词表（terr_*）

| ID | 喵喵林间 label | short | 林语秘境 label | short |
| --- | --- | --- | --- | --- |
| `terr_grey` | 奶油山丘 | 山 | 岩峰 | 岩 |
| `terr_blue` | 蓝莓溪流 | 溪 | 河流 | 河 |
| `terr_brown` | 饼干树干 | 干 | 树干 | 干 |
| `terr_green` | 抹茶树冠 | 冠 | 树冠 | 冠 |
| `terr_yellow` | 蛋糕田野 | 田 | 草甸 | 草 |
| `terr_red` | 草莓小屋 | 屋 | 屋舍 | 屋 |

### 2.4 动物名（patronNames 槽位复用为 cardNames）

32 张卡各起原创名（如喵喵林间：布丁鼠、奶盖兔、抹茶雀…；林语秘境：岩羊、翠鸟、蜂虎…），在 pack `vocabulary.cardNames` 按 `card_01..card_32` 提供。

### 2.5 ui 文案 key

沿用 gems_core 分组的 key 集合风格（`game.*` / `lobby.*` / `room.*` / `sheet.*` / `result.*`），新增：

| key | 使用位置 |
| --- | --- |
| `game.zoneTake` | 拿取提示 |
| `game.pending` | 暂存条 |
| `game.placeHint` | 放置提示 |
| `game.stackOn` | 叠放确认 |
| `game.cubePlace` | 放方块 |
| `game.handFull` | 手牌满 |
| `game.bagLeft` | 布袋余量 |
| `game.sideRiver` / `game.sideIsland` | 版图面名 |

Gate 6 已落地基线 key 清单：`tools/gen-habitat-assets.mjs` 的 `UI_KEYS` 与 `LOG_KEYS`（10 个），并在 `tools/theme-check.ts` 的 `HAB_REQUIRED_UI_KEYS` / `HAB_REQUIRED_LOG_TEMPLATES` 中逐项校验两套 pack。Gate 7 实现界面后新增的 `t('` key 已同步追加到这三处，**最终每套 pack 的 `vocabulary.ui` 共 107 个 key**（Gate 6 基线 60 + Gate 7 新增 47，生成器里以 `// ---- Gate 7 玩法界面补齐的句子级文案 ----` 分界），两主题键集完全一致、文案各自编写。

## 3. logTemplates

| 事件 | 喵喵林间模板（示例） |
| --- | --- |
| `TOKENS_TAKEN` | `{player} 从{zone}端走了一篮{tokens}` |
| `TOKEN_PLACED` | `{player} 把{token}摆在了花园里` |
| `CARD_TAKEN` | `{player} 接待了{cardName}` |
| `CUBE_PLACED` | `{player} 的{cardName}住进了小窝` |
| `CARD_COMPLETED` | `{player} 的{cardName}满员啦！` |
| `ENDGAME_TRIGGERED` | `{reason}，本轮结束后结算！` |
| `GAME_OVER` | `打烊啦！正在结算绒球…` |

林语秘境版同构替换词表。

## 4. 设计 Token

- 喵喵林间：沿用 `cat_patisserie` 主题级 tokens（奶油粉彩）；扩展色 `terrain`（`main` / `soft`）：灰 `#E3B778` / `#F7E9CF`、蓝 `#8E9BFF` / `#E4E7FF`、棕 `#9C6B4E` / `#EBD9C9`、绿 `#9BD48A` / `#E2F1D9`、黄 `#FFE08A` / `#FFF4D2`、红 `#FF7A93` / `#FFE1E7`；玩家色 4 位 `#F2AFC0 / #F4B49B / #9CC3DD / #A6CE9B`。
- 林语秘境：沿用 `classic_grid` 主题级 tokens（羊皮纸+铜）；扩展色 `terrain`（`main` / `soft`）：岩 `#6a5140` / `#d9cbb5`、河 `#3b4852` / `#c8d2d8`、干 `#7c5a44` / `#e2d0ba`、冠 `#4d8a4f` / `#d5e5cd`、草 `#c49a2c` / `#f0e2b8`、屋 `#b8483a` / `#eed2c9`；玩家色 4 位 `#a93c2c / #3d7a66 / #c9983a / #5b6e8c`。
- 新增 ThemePack v3.1 可选槽：`tokens.color.terrain: Record<TerrId, {main, soft}>`、`assets.habitat.*`（见 §6）；`tokenToCssVars` 额外产出 `--g-terrain-<id>-main/soft`。全部可选，旧玩法不填行为不变。
- 界面样式（`apps/web/src/games/habitat-core/ui/habitat.css`）只消费 `var(--g-*)` 与 `color-mix`；原型里的字面色值映射为 `.hab-screen` 内的 `--hb-*` 派生变量，零 `#hex`（`vocab:check` 强制）。

## 5. 资产清单（每主题 34 位图 + 5 骨架 SVG + 2 预览 PNG；经典主题另有专属封面 1 张）

**水彩位图分件** `assets/habitat_core/bitmaps/**`（键与原型 `art.js` 一一对应）：

| 槽位 | 数量 | 对应原型分件 / 用途 |
| --- | --- | --- |
| `habitat.terrainHexes` | 6 | `hexArt()` → `hexes/terr_*.png`，282×324 六边形水彩贴片，贴进蜂窝格 |
| `habitat.terrainIcons` / `terrainChips` | 6 | `terrIcon()` → `badges/terr_*.png`，锯齿水彩徽章（中央区/暂存条） |
| `habitat.cardArtPool` | 8 | `cardArt()` → `cards/{cat,bear,fox,…}.png`，按卡 ID 确定性轮换 |
| `habitat.cardArtByHint` | 6 | 每 `colorHint` 的代表插画 |
| `habitat.pawIcons` | 6 | `pawIcon()` → `paws/paw_*-cutout.png`，玩家色爪印；`cubeIcon` 指向 `paw_pink` |
| `habitat.paper` | 8 | 蕾丝顶栏 `lace-top`、和纸胶带 `tape-pink/mint`、缎带、花枝、花园角、猫头像、布袋 |
| `assets.logo` | 1 | 树冠徽章（`badges/terr_green.png`） |

**结构骨架 SVG**（不做画风表达）：`board/boardHex.svg`（19 格虚线蜂窝）、`cards/frame.svg` / `cards/back.svg`、`decor/empty-slot.svg`、`bg/table.svg`。

**预览图** `preview/habitat-screen-{1,2}.png` = 原型 HTML 的实际手机截图（`18-garden-phone.png` / `15-phone-confirmed.png`）；经典主题为同版式 sepia 调色版，文案不硬编码，Gate 7 由 pack 词表驱动。

**品牌覆盖（v3.2，仅 `classic_grid`）**：`themes/classic_grid/packs/habitat_core.json` 写入 `brand.tagline = 采集地形、拼出栖息地、记录物种见闻` 与 `brand.preview.cover = preview/habitat-cover.svg`。封面 720×960，由 `tools/gen-habitat-assets.mjs` 用该主题 sepia 水彩分件合成（外框 `#1d383a` + 羊皮纸渐变 + 金边、hex 网纹背景、六色地形片拼七格蜂窝并加 `feDropShadow` 投影、刺猬/狐狸/兔子插画、蕾丝顶栏、缎带题签「自然观察 · 2–4 人」、花枝与爪印、标题「林语秘境」与标语、底部题签「采集地形」）；位图以 base64 内联（SVG 作 `<img>` 不能引外链），主视觉落在 y≈290–575 以适配大厅 `.gc-cover` 196px 高 `object-fit: cover` 裁切。`cat_patisserie` 未填 `brand`，大厅沿用主题级猫猫烘焙封面/标语。

生成器：`node tools/gen-habitat-assets.mjs` → 调 `tools/prepare-habitat-bitmaps.py`（Pillow，缩放/调色/量化）→ 写 pack、骨架 SVG 与 classic 专属封面 → 登记 manifest 预览；布局几何取原型 `data.js`，与规则包 `src/data.ts` 做 19 格 / 6 色 / 32 卡 ID 对齐校验；脚本独占重建 `assets/habitat_core/`，可重复执行。

## 6. ThemePack 版本扩展槽

- **v3.1 增量**：`ThemeAssets.habitat?: { terrainHexes, terrainIcons, terrainChips, cardArtPool, cardArtByHint, pawIcons, paper, boardHex, cardFrame, cardBack, cubeIcon, cellNodes }`、`ThemeVocabulary.terrains?`、`ThemeTokens.color.terrain?`。旧主题不填时 `theme:check` 的 habitat_core 分组才报缺失。
- **v3.2 增量（品牌覆盖，向后兼容）**：`ThemeGamePack.brand?: { tagline?: string; preview?: { cover?: string; screenshots?: string[] } }`。`composeThemeManifest(theme, pack)` 以 `brand?.tagline ?? theme.tagline`、`brand?.preview?.cover ?? theme.preview.cover`、`brand?.preview?.screenshots ?? theme.preview.screenshots` 合成；`ThemePackInfo` 新增可选 `gameTaglines?: Record<gameId, string>` 与 `gameCovers?: Record<gameId, string>`（`/themes/<themeId>/<cover>` URL，缺省回退主题级）；`GET /api/games` 的 `themes[].tagline` 同步取 `pack.brand?.tagline ?? theme.tagline`。大厅主卡片走合成清单，游戏选择 chip 副标题 / 其它主题小卡 / 左下角主题按钮走 `gameTaglines` / `gameCovers`。旧 pack 不填行为不变。

## 7. 主题归属与第二套规划

- 归属：`cat_patisserie`（默认）+ `classic_grid`，均已有主题级 manifest，只加 pack 与 assets。
- 第二套主题：不新建；未来可加《毛绒森林》等（Phase 3）。

## 8. 视觉基准裁决（2026-12-20 用户驳回 Gate 6 第 1 次提交）

> 用户反馈：「太丑了，UI 按照 html 的那个来」。**Gate 7 玩法界面必须以 `docs/design/habitat-grove/prototype/index.html` + `styles.css` + `art.js` 的高保真水彩 UI 为 1:1 基准**，不采用程序化扁平 SVG 画风，也不再自行设计版式。

落实到实现层的对应关系（Gate 7 逐项对齐，文案仍全部走 `t(key)`，色值仍全部走 `var(--g-*)`）：

| 原型位置 | 产品实现基准 |
| --- | --- |
| `.phone` 375×812、蕾丝上下边、奶油渐层+点状纸纹 | 外层容器与 `assets.background` / `habitat.paper.laceTop` |
| `.topbar` 猫头像 + 玩家色点 + 3 枚暂存调色盘 + 布袋 | `paper.avatar` / `paper.pouch` / `terrainIcons` / `tokens.color.terrain` |
| 对手条、5 张动物卡、卡下小六边形居住条件、爪印格 | `cardArtPool` / `terrainIcons` / `pawIcons` / `cardFrame` |
| 19 格尖顶蜂窝（3-4-5-4-3 行）、水彩贴片、叠层底影、层数角标、暂放橙框/撤回徽章 | `boardHex` + `habitat.cellNodes` + `terrainHexes` |
| 待客栏、5 篮、规则/记录抽屉、对手整页、结算页 | `ui` 文案 key + 原型 styles.css 的层叠与圆角/描边/阴影节奏 |
| 功能图标（back/close/minus/plus/search…） | 原型 `Art.icon()` 内联线条 SVG，Gate 7 做成组件，不写进主题资产 |

配套约束：

- `preview/habitat-screen-{1,2}.png` 直接取原型 HTML 截图，作为 Gate 7 视觉回归的对照基准。
- `theme:check` 的 `habitat_core` 分组逐项校验 34 个位图槽位，缺件即失败，避免退化回自造画风。
- 经典主题 = 同版式 + sepia 调色分件 + 本主题词表，仍为零代码换皮。

---

## 9. 定稿项（Gate 9 回填，2026-12-20）

### 9.1 最终色板

**地形六色（`tokens.color.terrain`，main / soft）**

| 地形 ID | 喵喵林间 label | main | soft | 林语秘境 label | main | soft |
| --- | --- | --- | --- | --- | --- | --- |
| `terr_grey` | 奶油山丘 | `#E3B778` | `#F7E9CF` | 岩峰 | `#6a5140` | `#d9cbb5` |
| `terr_blue` | 蓝莓溪流 | `#8E9BFF` | `#E4E7FF` | 河流 | `#3b4852` | `#c8d2d8` |
| `terr_brown` | 饼干树干 | `#9C6B4E` | `#EBD9C9` | 树干 | `#7c5a44` | `#e2d0ba` |
| `terr_green` | 抹茶树冠 | `#9BD48A` | `#E2F1D9` | 树冠 | `#4d8a4f` | `#d5e5cd` |
| `terr_yellow` | 蛋糕田野 | `#FFE08A` | `#FFF4D2` | 草甸 | `#c49a2c` | `#f0e2b8` |
| `terr_red` | 草莓小屋 | `#FF7A93` | `#FFE1E7` | 屋舍 | `#b8483a` | `#eed2c9` |

**玩家色（`tokens.color.player`，4 位）**

| 主题 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| `cat_patisserie` | `#F2AFC0` | `#F4B49B` | `#9CC3DD` | `#A6CE9B` |
| `classic_grid` | `#a93c2c` | `#3d7a66` | `#c9983a` | `#5b6e8c` |

### 9.2 最终资产清单

| 类别 | 每主题数量 | 说明 |
| --- | ---: | --- |
| 水彩位图分件 `assets/habitat_core/bitmaps/**` | 34 | `terrain/hexes/terr_*.png` ×6、`terrain/badges/terr_*.png` ×6（icons/chips 共用）、`cards/art/*.png` ×8（bear/bunny/cat/duck/fox/hedgehog/rabbit/squirrel）、`paws/paw_*.png` ×6（blue/cream/green/pink/purple/yellow）、`decor/*.png` ×6（lace-top/tape-pink/tape-mint/ribbon/flower-sprig/hex-garden）、`brand/*.png` ×2（avatar-cat/pouch） |
| 结构骨架 SVG | 5 | `board/boardHex.svg`、`cards/frame.svg`、`cards/back.svg`、`decor/empty-slot.svg`、`bg/table.svg` |
| 预览图 `preview/` | 2 | `habitat-screen-1.png` / `habitat-screen-2.png`（原型实拍截图；classic 为 sepia 版） |
| 专属封面（仅 `classic_grid`） | 1 | `preview/habitat-cover.svg`（720×960，v3.2 `brand.preview.cover`） |

- `vocabulary.ui`：每套 pack **107 个 key**（两主题键集一致）；`logTemplates`：**10 个 key**。
- `theme:check`：`cat_patisserie` 1062 KB / `classic_grid` 1000 KB（上限 8 MB），两主题均通过；`vocab:check` 通过。

### 9.3 与设计的偏差（实现后定稿记录）

| 项 | 设计稿/原型 | 实际实现 | 处理 |
| --- | --- | --- | --- |
| `pending` 视图字段 | 设计稿 `PlayerView` 仅列 `pendingTokens` / `stagedTokens` | 新增 `HabitatPlayerView.pending: string[]`（仅本人可见，他人恒空数组）+ `pendingCount` 汇总 | Gate 7 可选增量，单测用例 41/R12；原型里待放片在顶栏调色盘可见，故对本人下发 |
| 专属封面与品牌覆盖 | 原规范无按玩法封面/标语槽位（classic 下 habitat 复用《电力公司》封面） | ThemePack v3.2 `pack.brand` + `gameTaglines/gameCovers`，classic 专属封面 `preview/habitat-cover.svg` | Gate 7 后按用户要求补；仅 classic 写入 `brand`，cat 仍用主题级（机制已支持，待定是否补） |
| 结算页 ribbon 底 | 原型 ribbon 素材自带不透明奶油底 | 沿用同款素材，未改透明 | 与原型一致，保留 |
| 错误码文案 | 规范列出 `VERSION_CONFLICT` / `NO_STAGED` 等 | 界面统一显示 `err.DEFAULT` 通用文案 | 未单独写 key，不影响流程；后续需要可补 |
| `zone-card` 无障碍标签 | 原型用「、」分隔 | 界面 `aria-label` 用 `·` 分隔 | 视觉无差，保留 |
| 原型页签 | 早期 3 页签（花园/动物/对手） | Gate 4 第 2 轮已改单屏（对手条→动物卡→花园→待客栏→5 篮），`ui-wireframes.md` 同步 | 已按单屏实现 |
| 版图格数 | 官方基础版 23/25 格 | 按用户参考图 19 格尖顶蜂窝（R1'） | 待拍板项，见 `rules-and-state-spec.md` R1' |
| 棕格地形贴图 | 概念图无独立棕色麦田 | 原为由麦田格 HSV 改色（与麦田/山丘易混）；**2026-12-23 重画为木桩年轮水彩瓦片** `prototype/assets/hexes/terr_brown.png` → 两主题 `bitmaps/terrain/hexes/terr_brown.png`（sepia 自动铜版化） | 已定稿：木头（树干）与山丘、田野一眼可辨 |
| 原型截图归档 | `prototype/screenshots/` 为早期截图 | Gate 4 迭代后的 18+ 张截图在临时走查目录 | 是否覆盖回 `prototype/screenshots/` 待拍板 |
