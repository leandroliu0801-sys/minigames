# 默认主题：`grid_core.classic_grid`《经典电网》

> 玩法内核 `grid_core`（原版《电力公司》规则）的首发皮肤。规则与数值见 [rules-and-state-spec.md](../games/grid-core/rules-and-state-spec.md)，完整数据见 [data-appendix.md](../games/grid-core/data-appendix.md)。
> 本主题把抽象 ID（`fuel_1..4`、`region_1..6`、`city_01..42`、`plant_3..50`）渲染成经典电力工业术语；**换一套皮肤只需新增一个主题目录，零代码改动**（第二套皮肤规划见第 6 节）。

---

## 1. 皮肤元信息

| 字段 | 值 |
| :--- | :--- |
| `schemaVersion` | 1（沿用 ThemePack v2；grid 专属字段为**可选增量**，见第 4 节） |
| `skinId` | `grid_core.classic_grid` |
| `gameId` | `grid_core` |
| `version` | `1.0.0` |
| `name` | 经典电网 |
| `tagline` | 竞拍电厂、囤积燃料、点亮整张版图 |
| `styleTag` | `retro-fantasy`（平台现有标签里最贴近的一项；视觉为**手绘水彩桌游**：羊皮纸底、铜/黄铜框、墨线水粉插画、蜡封红主按钮、深青绿机身，见 5.1 与 `docs/design/grid-classic/` 概念图） |
| `rarity` / `price` | `standard` / `{ type: 'free' }` |
| 适用人数 | 2～4 人（4 色玩家房屋：红/蓝/绿/黄，按座位 0..3 固定分配） |
| `preview` | `preview/cover.webp` + `preview/screen-1.webp`（电厂市场）、`screen-2.webp`（地图） |

---

## 2. 术语词典（`vocabulary`）

### 2.1 游戏与通用术语

| 键 | 文案 |
| :--- | :--- |
| `gameTitle` | 电力公司 |
| `scoreUnit` | 城 |
| `terms.plant` | 电厂 |
| `terms.fuel` | 燃料 |
| `terms.city` | 城市 |
| `terms.region` | 区域 |
| `terms.power` | 发电 |
| `terms.auction` | 竞拍 |
| `terms.bid` | 出价 |
| `terms.pass` | 放弃 |
| `terms.build` | 铺设 |
| `terms.step` | 阶段 |
| `terms.round` | 回合 |
| `terms.market` | 市场 |
| `terms.currentMarket` | 当前市场 |
| `terms.futureMarket` | 未来市场 |
| `terms.deck` | 牌堆 |
| `terms.income` | 收入 |
| `terms.capacity` | 可供城市 |
| `terms.storage` | 储存上限 |
| `terms.house` | 房屋 |
| `terms.connection` | 连接 |
| `terms.obsolete` | 淘汰 |
| `terms.discard` | 弃置 |
| `terms.eco` | 环保 |
| `terms.hybrid` | 混合 |
| `terms.money` | 电力币 |

> 说明：`terms` 在 v2 中已存在（gems 用到的 10 个键保持不变），grid 只需追加以上键；未填写的键回退到平台默认。

### 2.2 燃料（`fuels`，键 = `FuelId`）

| ID | `label` | `short` | `emoji` | 主题色 `tokens.color.fuel[id]` |
| :--- | :--- | :--- | :---: | :--- |
| `fuel_1` | 煤炭 | 煤 | 🪨 | main `#6a5140` / soft `#e7dbc8` |
| `fuel_2` | 石油 | 油 | 🛢️ | main `#3b4852` / soft `#d6dde1` |
| `fuel_3` | 垃圾 | 垃圾 | ♻️ | main `#c49a2c` / soft `#f3e8c3` |
| `fuel_4` | 铀 | 铀 | ☢️ | main `#b0402f` / soft `#f0d5cc` |

### 2.3 区域（`regions`，键 = `RegionId`）

| ID | 名称 | 区域主色（地图底色） |
| :--- | :--- | :--- |
| `region_1` | 西北区 | `#8a68a6`（水洗紫，soft `#e3d6e6`） |
| `region_2` | 西南区 | `#3f7a62`（松绿，soft `#d2e2d8`） |
| `region_3` | 北部区 | `#c79a3a`（芥末黄，soft `#f0e2bb`） |
| `region_4` | 南部区 | `#b4553f`（赭红，soft `#eed4c6`） |
| `region_5` | 东北区 | `#7b5638`（棕褐，soft `#e4d5c2`） |
| `region_6` | 东南区 | `#7d9450`（橄榄绿，soft `#e3e8cb`） |

> 地图渲染（2026-12-19 二次修订：用户反馈「数字被挡住、区域划分不明显、被强制留在电厂页签无法看地图」，要求对照水彩美国地图参考图做成明显的整块分区、更细致、可滑动）：
> - **底图**：美国本土地理轮廓（120 点海岸/边境折线平滑闭合）+ 五大湖 5 个独立水面；加拿大 / 墨西哥邻国陆地作淡色虚线衬底；海面水彩晕染 + 海岸双层水洗晕边 + 墨线海岸。
> - **区域整块色**：42 城做 Voronoi 划分（半平面裁剪，限制在国境内），每个区域 = 7 个城市单元 polygon 直接以区域主色填充（在玩 `fill-opacity .8`、未在玩 `.3` 降饱和保留色相），相邻区域色块严丝合缝相接；区域间边界用深墨粗线（双描：9px 淡晕 + 3.4px 实线），区内城与城之间用细虚线；整组套同一 `wobble` 滤镜做手绘抖动。区域名（楷体 23px，浅色字 + 深墨描边）落在区内空地（生成脚本网格搜索：避开节点/房屋区/费用牌/其他区域名，东南区因城市密集沿海狭长取人工核验落点 `[752,452]`；城市名随后再避让区域名重排）。
> - **细节**：陆地内撒 21 棵小树装饰（固定伪种子、避开城市/标签/费用牌/湖面）；五大湖在区域色之上绘制；右下角罗盘、双线画框与四角铜钉。
> - **费用数字牌**：每条在玩连接线在中点附近标注管道费用（0 费用虚线牌），羊皮纸小牌 18×16（两位数宽 23），**绘制在节点/房屋/城市名之上，永不被遮挡**；落点由生成脚本多候选贪心避让（城市名 → 端头城市名 → 房屋区 → 其他数字牌，垂直偏移 ≤ 34，写入 `mx/my/mw`）。
> - **节点**：铜环 + 羊皮纸圆点，房屋居中压在节点上，可建造虚线圈 r=20，选中圈 r=25，城市名楷体 19px 描边。
> - **浏览**：默认 190%（约可见半幅地图），缩放 100%～300%，地图容器 `max-height:496px` 内横纵滚动 + 指针拖动（`Proto.mapDown/Move/Up`），`zoom(0)` 复位到 190% 并重新居中到在玩区域。

### 2.4 城市（`cities`，键 = `CityId`，42 个）

| 区域 | 城市 |
| :--- | :--- |
| 西北区 | `city_01` 西雅图 · `city_02` 波特兰 · `city_03` 博伊西 · `city_04` 比灵斯 · `city_05` 夏延 · `city_06` 奥马哈 · `city_07` 丹佛 |
| 西南区 | `city_08` 旧金山 · `city_09` 洛杉矶 · `city_10` 圣迭戈 · `city_11` 拉斯维加斯 · `city_12` 凤凰城 · `city_13` 圣菲 · `city_14` 盐湖城 |
| 北部区 | `city_15` 法戈 · `city_16` 德卢斯 · `city_17` 明尼阿波利斯 · `city_18` 芝加哥 · `city_19` 圣路易斯 · `city_20` 辛辛那提 · `city_21` 诺克斯维尔 |
| 南部区 | `city_22` 堪萨斯城 · `city_23` 俄克拉荷马城 · `city_24` 达拉斯 · `city_25` 休斯敦 · `city_26` 孟菲斯 · `city_27` 新奥尔良 · `city_28` 伯明翰 |
| 东北区 | `city_29` 底特律 · `city_30` 布法罗 · `city_31` 匹兹堡 · `city_32` 波士顿 · `city_33` 纽约 · `city_34` 费城 · `city_35` 华盛顿 |
| 东南区 | `city_36` 亚特兰大 · `city_37` 诺福克 · `city_38` 罗利 · `city_39` 萨凡纳 · `city_40` 杰克逊维尔 · `city_41` 坦帕 · `city_42` 迈阿密 |

> 城市名是「主题数据」而非规则数据：主题包不填 `cities` 时，界面回退显示 `城市 01…城市 42`（由 `terms.city` + 编号拼出），不会白屏。

### 2.5 界面短语（`vocabulary.ui`，节选）

| 键 | 文案 |
| :--- | :--- |
| `phase.auction` | 竞拍电厂 |
| `phase.buyFuel` | 采购燃料 |
| `phase.build` | 铺设城市 |
| `phase.bureaucracy` | 发电结算 |
| `step.1` / `step.2` / `step.3` | 阶段一 / 阶段二 / 阶段三 |
| `market.current` | 当前市场 |
| `market.future` | 未来市场 |
| `market.step3Card` | 阶段三标记 |
| `auction.nominate` | 提名并开价 |
| `auction.bid` | 加价 |
| `auction.bidPass` | 放弃出价 |
| `auction.pass` | 放弃提名 |
| `auction.youWon` | 成交！ |
| `auction.noOneBought` | 本轮无人买厂，淘汰最低电厂 |
| `discard.plantTitle` | 电厂已满，选择弃置一座 |
| `discard.fuelTitle` | 燃料超出储存上限，请退回供应堆 |
| `build.title` | 选择要铺设的城市 |
| `build.startNetwork` | 建立起点网络（10 电力币） |
| `build.linkCost` | 连接费用 |
| `build.houseCost` | 建筑位费用 |
| `build.total` | 合计 |
| `build.end` | 结束铺设 |
| `fuel.title` | 采购燃料（本回合从你开始倒序） |
| `fuel.buy` | 购买 |
| `fuel.end` | 结束采购 |
| `power.title` | 选择运行的电厂 |
| `power.auto` | 自动最优方案 |
| `power.preview` | 可供 {powered} 城 · 收入 {income} |
| `power.confirm` | 确认发电 |
| `power.skip` | 不发电（拿 10 电力币） |
| `step2Banner` | 阶段二开始：可建第二座房屋（15 电力币） |
| `step3Banner` | 阶段三开始：市场仅剩 6 座电厂（20 电力币） |
| `final.triggered` | 终局触发！按可供电城市数结算 |
| `final.powered` | 可供电城市 |
| `final.cities` | 拥有城市 |
| `final.money` | 剩余现金 |
| `timer.turn` | 行动倒计时 |
| `auto.banner` | 托管中 |

> `{powered}`、`{income}` 等占位符由界面用 `format` 填入数值；文案本身不写死在组件里。

---

## 3. 事件日志模板（`logTemplates`，键 = 事件 `type`）

| 事件 | 模板 |
| :--- | :--- |
| `ROUND_START` | `第 {round} 回合 · {stepLabel} 开始` |
| `AUCTION_PASS` | `{player} 放弃本轮提名` |
| `AUCTION_START` | `{player} 提名 {plant}（底价 {number}），开价 {bid}` |
| `BID` | `{player} 出价 {amount}` |
| `BID_PASS` | `{player} 退出本次竞拍` |
| `PLANT_WON` | `{player} 以 {price} 电力币拍得 {plant}` |
| `PLANT_DISCARDED` | `{player} 弃置了 {plant}` |
| `FUEL_DISCARDED` | `{player} 退回 {fuelList} 到供应堆` |
| `PLANT_REMOVED` | `{plant} 被移出游戏（{reasonLabel}）` |
| `PLANT_ADDED` | `{plant} 进入市场` |
| `STEP3_CARD_DRAWN` | `抽到阶段三标记卡！` |
| `STEP_CHANGED` | `进入 {stepLabel}` |
| `FUEL_BOUGHT` | `{player} 买入 {count} 个{fuel}，花费 {cost}` |
| `CITY_BUILT` | `{player} 铺设了 {city}（建筑 {houseCost} + 连接 {linkCost} = {totalCost}）` |
| `PLANTS_POWERED` | `{player} 发电 {powered} 城，收入 {income}` |
| `MARKET_RESTOCKED` | `资源市场补充：{fuelList}` |
| `GAME_OVER` | `对局结束！` |

其中 `plant` = `{plantPrefix}{number}`（如「3 号电厂」），`reasonLabel` 取 `reason.*` 短语（`no_purchase` 无人买厂 / `step2` 阶段二 / `obsolete` 淘汰 / `step3` 阶段三 / `end_of_step3_round` 阶段三回合末）。

---

## 4. ThemePack v2.1：grid 扩展槽（纯可选字段，向后兼容）

v2 的 `vocabulary` / `tokens` / `assets` 是按 gems 的槽位设计的。为支持 `grid_core`，**只追加可选字段**；旧皮肤（`gems_core.*`）不填这些字段时行为完全不变，校验脚本按 `gameId` 分组校验。

```ts
// 追加到 ThemeVocabulary（全部可选）
interface ThemeVocabularyV21 {
  fuels?: Record<FuelId, { label: string; short: string; emoji?: string }>;
  regions?: Record<RegionId, string>;
  cities?: Record<CityId, string>;
  terms?: Record<string, string>;            // 在 v2 的 10 个键基础上追加 grid 键（第 2.1 节）
  ui?: Record<string, string>;               // v2 已有，grid 复用
}

// 追加到 ThemeTokens.color（可选）
interface ThemeTokensColorV21 {
  fuel?: Record<FuelId, { main: string; soft: string }>;
  region?: Record<RegionId, string>;
  player?: [string, string, string, string];  // 4 位玩家房屋颜色（座位 0..3）
}

// 追加到 ThemeAssets（可选）
interface ThemeAssetsV21 {
  boardMap?: string;                         // 地图底图（SVG，建议 750×900，节点位置见下）
  fuelIcons?: Record<FuelId, string>;        // 燃料图标（替代 resourceIcons）
  fuelTokens?: Record<FuelId, string>;       // 资源市场轨道上的燃料指示物
  plantFrame?: string;                       // 电厂卡框（9-slice）
  plantBack?: string;                        // 电厂卡背
  plantArtByKind?: Record<PlantKind, string>; // 6 种类型插画（煤炭/石油/垃圾/铀/混合/环保）
  houseTokens?: string[];                    // 4 色房屋（与 tokens.color.player 顺序一致）
  step3Card?: string;                        // 阶段三标记卡
  citySlot?: { empty10: string; empty15: string; empty20: string; house: string }; // 城市位底图（可选）
  cityNodes?: Record<CityId, { x: number; y: number }>; // 城市节点在 boardMap 上的坐标（千分比 0..1000）
}
```

**回退链**

| 槽位 | 回退顺序 |
| :--- | :--- |
| 燃料图标 | `assets.fuelIcons[fuel]` → 默认主题同槽位 → 内置纯色圆点 |
| 电厂卡插画 | `assets.plantArtByKind[kind]` → 默认主题同槽位 → 内置几何图形 |
| 地图 | `assets.boardMap` + `assets.cityNodes` → 默认主题 → 运行时按 `data.ts` 自动生成的拓扑图（城市按区域分簇、连线按连接表绘制，保证任何皮肤都能玩） |
| 城市名 | `vocabulary.cities[cityId]` → `{terms.city} {序号}` |
| 燃料名 | `vocabulary.fuels[fuel].label` → `{terms.fuel} {序号}` |
| 日志 | 当前主题 `logTemplates[type]` → 默认主题 → 平台兜底纯文本 |

---

## 5. 设计 Token 与资产清单

### 5.1 Token（`tokens`）

| 组 | 值 |
| :--- | :--- |
| `color.bg` | `#f1e3c4`（羊皮纸） |
| `color.bgGradient` | `linear-gradient(172deg, #f6ead0 0%, #f0e1c0 48%, #e7d4ad 100%)` + 纸纹颗粒（SVG 噪点约 9% 透明度）+ 四周做旧内阴影 |
| `color.frame` | `#1d383a`（深青绿机身/外框，可选增量）；外圈黄铜细线 `#c9983a` |
| `color.surface` | `#fbf3df`（高光羊皮纸） |
| `color.surfaceAlt` | `#ecdcb9`（内凹槽/次级底） |
| `color.text` | `#33261a`（深棕墨） |
| `color.textMuted` | `#8f7a5e` |
| `color.primary` | `#a93c2c`（蜡封红；主按钮渐变 `#c45a43 → #8c2d20`，墨线边 `#5c1e15`） |
| `color.onPrimary` | `#fff2d8` |
| `color.accent` | `#b06a33`（铜；牌框内细线 `rgba(176,106,51,.32~.45)`） |
| `color.accentAlt` | `#3d7a66`（铜绿，可选增量；环保/信息强调） |
| `color.success` | `#3f7d4f` |
| `color.warning` | `#c9983a`（黄铜） |
| `color.danger` | `#b0402f` |
| `color.fuel` | 见 2.2 |
| `color.region` | 见 2.3 |
| `color.player` | `['#b8483a', '#3c6da4', '#4d8a4f', '#d2a32e']`（红/蓝/绿/黄，4 色，按座位 0..3 固定分配；soft `['#f2d7cf', '#d7e1ee', '#d9e7d0', '#f4e8c2']`） |
| `font.display` | `"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif SC", serif`（手写楷体：回合名、区块标题、弹窗标题、主/次按钮、大数字） |
| `font.body` | `"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif`（宋体正文，数字等宽） |
| `radius` | `sm 8px / md 11px / lg 15px / pill 999px`（主/次按钮用 13px 牌形，非胶囊） |
| `shadow` | `card inset 0 0 0 2px #fbf3df, inset 0 0 0 3px rgba(176,106,51,.32), 0 2px 0 rgba(60,40,20,.2)`；`float 0 10px 24px rgba(0,0,0,.45)`；`pop 0 4px 0 #5c1e15` |
| `border.card` | `2px solid #7a4d28`（羊皮纸牌）；电厂卡 `2.5px solid #33261a` + 内圈铜色细线，左上编号为圆形羊皮纸徽章 |
| `border.cardAffordable` | `2px solid #3f7d4f` |
| `border.cardGold` | `2px solid #c9983a` |

> 参考图对齐（2026-12-19 用户确认「做成这种样式」）：整页外底与手机机身 = 深青绿；屏幕 = 羊皮纸 + 纸纹 + 做旧边；容器 = 铜框羊皮纸牌（顶栏含四角铆钉）；电厂卡 = 墨线外框 + 铜内细线 + 左上圆徽章 + 底部燃料/容量条；主按钮 = 蜡封红漆牌，次按钮 = 羊皮纸牌；结算圆章 = 蜡封 + 黄铜外环；地图 = 水彩区域 + 墨线边界 + 铜星节点 + 微笑小房屋 + 双线画框 + 罗盘。

### 5.2 资产（全部 SVG，由 `tools/gen-grid-assets.mjs` 程序化生成，与 gems 的 `gen-theme-assets.mjs` 同思路）

| 槽位 | 文件 | 尺寸 / 数量 | 预算 |
| :--- | :--- | :--- | :--- |
| Logo | `assets/brand/logo.svg` | 720×360，1 | ≤ 30 KB |
| 背景 | `assets/bg/table.svg` | 750×1624，1 | ≤ 60 KB |
| 地图底图 | `assets/board/usa.svg` | 750×900，1（6 区色块 + 87 条连接线 + 42 个城市节点） | ≤ 120 KB |
| 城市节点坐标 | `manifest.assets.cityNodes` | 42 项 | — |
| 燃料图标 | `assets/fuels/fuel_1..4.svg` | 48×48，4 | ≤ 4 KB/个 |
| 燃料指示物 | `assets/fuels/token_1..4.svg` | 32×32，4 | ≤ 3 KB/个 |
| 电厂卡框 / 卡背 | `assets/plants/frame.svg`、`back.svg` | 200×260，2 | ≤ 8 KB/个 |
| 电厂类型插画 | `assets/plants/art_{fuel_1..4,hybrid,eco}.svg` | 200×120，6 | ≤ 12 KB/个 |
| 阶段三标记卡 | `assets/plants/step3.svg` | 200×260，1 | ≤ 6 KB |
| 房屋 | `assets/houses/house_1..4.svg` | 28×28，4（红/蓝/绿/黄） | ≤ 3 KB/个 |
| 装饰 | `assets/decor/empty-slot.svg`、`coin.svg`、`bolt.svg`、`trophy.svg` | 4 | ≤ 4 KB/个 |
| 预览图 | `preview/cover.webp`、`screen-1.webp`、`screen-2.webp` | 3 | ≤ 120 KB/张 |

> 与 gems 的差异：电厂卡面**不需要 42 张独立插画**——卡面 = 卡框 + 类型插画（6 张池）+ 运行时叠加「编号 / 燃料需求 / 可供城市」数字与燃料图标；因此资产总量很小，首屏加载只多一个地图 SVG（约 20–30 KB gzip）。

---

## 6. 第二套皮肤规划（零代码验证）

| 项 | 规划 |
| :--- | :--- |
| `skinId` | **已定稿**：`grid_core.candy_works`（《糖果工坊》） |
| 概念 | 把电网换成「糖果工厂供电」：电厂 = 烘焙炉/汽水机，燃料 = 糖块/糖浆/糖纸/跳跳糖，城市 = 甜品小镇，区域 = 6 种口味街区 |
| 需要新增 | 仅 `themes/grid_core.candy_works/`（manifest + 资产）与皮肤货架条目 |
| 不需要改 | `packages/games/grid-core/`（规则内核）、`apps/web/src/games/grid-core/`（界面组件只读 `vocabulary` / `assets` / `logTemplates`） |
| 验收 | ✅ 已达成：`vocab:check` / `theme:check` 通过；`npm run e2e:grid` 中以 candy_works 打完 2 人整局；无头 Chrome 用 candy_works 真实点击打完一整局并截图（`tools/gen-grid-assets.mjs` 一套生成器同时产出两套皮肤，键集完全一致） |

---

## 7. 待细化项（已全部定稿，2026-12-19 编码落地）

1. ~~玩家颜色是否固定按座位分配~~ **已定稿**：本作 2～4 人，`tokens.color.player` 与 `assets.houseTokens` 固定 4 色（红/蓝/绿/黄），按座位 0..3 分配，不做房主选色。
2. ~~地图在手机竖屏的交互~~ **已定稿**：整图 SVG（`assets.boardMap`，1000×760）+ 容器内滚动与指针拖动，默认缩放 **190%**、可调 **100%–300%**（步进 30%），进入地图时自动居中到本局在玩区域；城市节点/房屋/城市名/连接线/费用牌为独立 SVG 图层（费用牌永远最上层），未入选区域用 `assets.regionShapes[rid]` 降饱和遮罩；图例常驻底部。
3. ~~`vocabulary.ui` 完整键清单~~ **已冻结**：完整键表以 `tools/gen-grid-assets.mjs` 中的 `CLASSIC_UI` / `CANDY_UI` 为准（两套皮肤键集完全一致，生成时断言），并由 `tools/theme-check.ts` 的 `GRID_REQUIRED_UI_KEYS` 强校验（含 `game.rules.title/body`、`game.exit.*`、`rules.btn`、`lobby.meta/section/room.waiting` 等平台复用键）；日志模板 17 个键由 `GRID_REQUIRED_LOG_TEMPLATES` 强校验。2026-12-19 晚补充房间自选区域的 8 个键：`room.regionTitle / regionAuto / regionManual / regionAutoNote / regionHint{have,need} / regionConnect / regionOk{list} / regionInvalid`（房间界面通用渲染，选项名用 `vocabulary.regions`；两套皮肤同一套键）。
4. **实际落地的 v2.1 字段（与第 4 节一致）**：
   - `assets.cityNodes`：`Record<CityId, { x, y, lx?, ly?, anchor? }>`（42 项，`lx/ly/anchor` 为城市名排版落点）；
   - `assets.regionShapes`：`Record<RegionId, string>`（每区 Voronoi 合并后的 SVG path `d`，用于未入选区域遮罩）；
   - `assets.linkLabels`：`Record<"a|b", { x, y, w? }>`（87 条连接的费用牌落点与宽度）；
   - `assets.step3Card`（阶段三标记卡 200×260）、`assets.fuelTokens`（32×32 燃料指示物）；
   - `assets.decor` 在 gems 的 `emptySlot/star/victory` 之外新增可选 `coin/bolt/trophy`；
   - `tokenToCssVars` 额外输出 `--g-frame`、`--g-accent-alt`、`--g-fuel-{1..4}-main/-soft`、`--g-region-{1..6}(-soft)`、`--g-player-{1..4}(-soft)`。
