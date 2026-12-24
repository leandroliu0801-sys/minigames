# 主题皮肤规范：喵喵甜品屋 × island_core《喵喵庄园》与经典主题 × island_core《新大陆总督》

> gameId：`island_core`；主题目录：`themes/cat_patisserie/`（默认，pack `isDefault: true`）与 `themes/classic_grid/`；本玩法内容包：`themes/<themeId>/packs/island_core.json`（资产前缀 `assets/island_core/`）
> 定位：喵喵甜品屋下为《喵喵庄园》——猫咪们在甜品岛上经营果园与烘焙铺，把甜点装船卖向远方；经典主题下为《新大陆总督》——大航海时代的殖民庄园与贸易。**不新建主题**，两套 pack 验证零代码换皮。
> 状态：Gate 6 / Gate 7 已通过（Gate 7 含 4 项界面修订与原型 1:1 还原，2026-12-22 23:54 用户确认通过）；Gate 9 文档回填已完成；**2026-12-23 凌晨界面修订 2（玉米产出原因播报 / 顶栏退出按钮恢复 / 倒计时可见）已完成**。最终校验：`theme:check` → `cat_patisserie: 1480 KB` / `classic_grid: 1334 KB` / 通过：2 套主题；`vocab:check` 通过（零 `#hex`）；两主题 ui key **211**（同键同数），`tokens.color.ui` 调色板 333 键（源 `tools/island-ui-palette.json`，生成器自动附带）；`npm test` 252/252；`e2e:island` 全过；`build` 通过（CSS 233.05 kB / JS 591.52 kB）。数值与 ID 以 [data-appendix.md](../../games/island-core/data-appendix.md) 为准，界面结构以 [ui-wireframes.md](../../games/island-core/ui-wireframes.md) 为准，定稿项见 §8。

## 1. 定位与情绪板

### 《喵喵庄园》（cat_patisserie，默认）

- 关键词：软萌手绘、奶油粉彩、圆润描边、甜点与猫爪点缀
- 参考情绪：阳光下的甜品岛——蓝莓丛、蔗田、肉桂树与可可树围着猫猫的小工坊，货船载着甜点缓缓离港
- 不做什么：不出现原版桌游 IP（Puerto Rico / 波多黎各）的徽标、人名、地名与原文；不用 emoji；不用照片位图
- 复用：沿用 `cat_patisserie` 主题级 `tokens`（bg `#FFF4E8`、primary `#FF8FA3`、accent `#FFC857`、圆体、圆角 12/18/26/999）；扩展色仅新增 `goods` / `tiles`，玩家色沿用 `player` 4 色

### 《新大陆总督》（classic_grid）

- 关键词：复古羊皮纸、铜版画、墨线描边、印章与页角纹饰
- 参考情绪：总督府档案室里的航海图与账簿——羊皮纸、铜器、墨绿封蜡与朱红印章
- 不做什么：同上（不照搬原版美术与标志，所有图标为本项目原创 SVG）
- 复用：沿用 `classic_grid` 主题级 `tokens`（bg `#f1e3c4`、frame `#1d383a`、primary `#a93c2c`、accent `#b06a33`、accentAlt `#3d7a66`、KaiTi 楷体、圆角 8/11/15）；扩展色仅新增 `goods` / `tiles`

## 2. vocabulary 术语词典

### 2.1 通用（两主题同构，文案不同）

| key | 《喵喵庄园》 | 《新大陆总督》 | 说明 |
| --- | --- | --- | --- |
| `gameTitle` | 喵喵庄园 | 新大陆总督 | 玩法展示名（大厅卡片、房间标题） |
| `scoreUnit` | 奶油星 | 声望 | 分数单位（VP 筹码、结算） |

### 2.2 terms（`vocabulary.terms`）

| key | 《喵喵庄园》 | 《新大陆总督》 |
| --- | --- | --- |
| `doubloon` | 奶油币 | 金币 |
| `vp` | 奶油星 | 声望 |
| `round` | 轮 | 圈 |
| `role` | 职业 | 角色 |
| `colonist` | 帮工 | 殖民者 |
| `sanJuan` | 休息角 | 圣胡安 |
| `plantation` | 甜品田 | 种植园 |
| `quarry` | 饼干矿场 | 采石场 |
| `island` | 甜品岛 | 岛屿 |
| `city` | 小镇 | 城市 |
| `building` | 店铺与工坊 | 建筑 |
| `goods` | 甜品 | 货物 |
| `tradingHouse` | 甜品橱窗 | 贸易站 |
| `cargoShip` | 货船 | 货船 |
| `colonistShip` | 帮工船 | 殖民者船 |
| `windrose` | 小风车 | 风车 |
| `warehouse` | 储藏箱 | 仓库 |
| `governor` | 值日总督 | 总督 |
| `privilege` | 职业特权 | 选角者特权 |
| `vpPool` | 奶油星池 | 分数池 |
| `deck` | 田块堆 | 牌堆 |
| `discard` | 弃牌堆 | 弃牌堆 |
| `faceup` | 明牌田 | 正面行 |
| `stock` | 店铺库存 | 建筑库存 |
| `supply` | 甜品储备 | 货物储备 |

### 2.3 货物 `vocabulary.goods`（5，键 = `GoodId`）

| ID | 《喵喵庄园》 label | short | 《新大陆总督》 label | short |
| --- | --- | --- | --- | --- |
| `good_corn` | 奶油玉米 | 玉米 | 玉米 | 玉米 |
| `good_indigo` | 蓝莓酱 | 蓝莓 | 靛蓝 | 靛蓝 |
| `good_sugar` | 方糖 | 糖 | 糖 | 糖 |
| `good_tobacco` | 肉桂卷 | 肉桂 | 烟草 | 烟草 |
| `good_coffee` | 可可粉 | 可可 | 咖啡 | 咖啡 |

### 2.4 岛屿板块 `vocabulary.islandTiles`（6，键 = `IslandTileId`）

| ID | 《喵喵庄园》 label | short | 《新大陆总督》 label | short |
| --- | --- | --- | --- | --- |
| `plant_corn` | 奶油玉米田 | 玉米田 | 玉米田 | 玉米 |
| `plant_indigo` | 蓝莓丛 | 蓝莓丛 | 靛蓝园 | 靛蓝 |
| `plant_sugar` | 蔗糖苗圃 | 蔗田 | 甘蔗园 | 甘蔗 |
| `plant_tobacco` | 肉桂树林 | 肉桂树 | 烟草园 | 烟草 |
| `plant_coffee` | 可可树坡 | 可可树 | 咖啡园 | 咖啡 |
| `quarry` | 饼干矿场 | 矿场 | 采石场 | 采石场 |

> `plantation` 牌堆只含前 5 种（`plant_*`）；`quarry` 不进入牌堆，由 `quarrySupply` 单独计数（数据附录 §2）。

### 2.5 建筑 `vocabulary.buildings`（23，键 = `BuildingId`；含 `label / short / desc`）

| ID | 《喵喵庄园》 label（short） | 《新大陆总督》 label（short） | 《喵喵庄园》 desc | 《新大陆总督》 desc |
| --- | --- | --- | --- | --- |
| `bld_small_indigo` | 蓝莓小坊（蓝莓小坊） | 小靛蓝厂（小靛蓝） | 生产铺（1 圈）：被占时，烘焙阶段按你蓝莓丛上的帮工数配对产蓝莓酱，至多 1 罐（同种被占田数与帮工数取较少者）。 | 生产建筑（1 圈）：被占时，工匠阶段按你靛蓝园上的殖民者数配对产靛蓝，至多 1 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_small_sugar` | 方糖小坊（方糖小坊） | 小糖厂（小糖） | 生产铺（1 圈）：被占时，烘焙阶段按你蔗田上的帮工数配对产方糖，至多 1 份（同种被占田数与帮工数取较少者）。 | 生产建筑（1 圈）：被占时，工匠阶段按你甘蔗园上的殖民者数配对产糖，至多 1 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_indigo` | 蓝莓工坊（蓝莓坊） | 靛蓝厂（靛蓝厂） | 生产铺（3 圈）：被占时，按你蓝莓丛上的帮工数配对产蓝莓酱，至多 3 罐（同种被占田数与帮工数取较少者）。 | 生产建筑（3 圈）：被占时，按你靛蓝园上的殖民者数配对产靛蓝，至多 3 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_sugar` | 方糖工坊（方糖坊） | 糖厂（糖厂） | 生产铺（3 圈）：被占时，按你蔗田上的帮工数配对产方糖，至多 3 份（同种被占田数与帮工数取较少者）。 | 生产建筑（3 圈）：被占时，按你甘蔗园上的殖民者数配对产糖，至多 3 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_tobacco` | 肉桂工坊（肉桂坊） | 烟草厂（烟草厂） | 生产铺（3 圈）：被占时，按你肉桂树上的帮工数配对产肉桂卷，至多 3 份（同种被占田数与帮工数取较少者）。 | 生产建筑（3 圈）：被占时，按你烟草园上的殖民者数配对产烟草，至多 3 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_coffee` | 可可工坊（可可坊） | 咖啡厂（咖啡厂） | 生产铺（2 圈）：被占时，按你可可树上的帮工数配对产可可粉，至多 2 份（同种被占田数与帮工数取较少者）。 | 生产建筑（2 圈）：被占时，按你咖啡园上的殖民者数配对产咖啡，至多 2 桶（同种被占种植园数与殖民者数取较少者）。 |
| `bld_small_market` | 小甜品摊（小摊） | 小市场（小市场） | 被占时，叫卖阶段你每卖出 1 份甜品多得 1 枚奶油币。 | 被占时，商人阶段你每卖出 1 桶货物多得 1 金币。 |
| `bld_hacienda` | 猫猫小庄园（小庄园） | 庄园（庄园） | 被占时，拓荒回合可先从田块堆顶盲抽 1 张并立即放上庄园空格（不可弃；不能拿矿场代替这张盲抽），再照常取 1 块矿场或 1 张明牌田。 | 被占时，拓荒者回合可先从牌堆顶盲抽 1 张并立即放上岛屿空格（不可弃；不能用采石场代替这张盲抽），再照常取 1 块采石场或 1 张正面种植园。 |
| `bld_construction_hut` | 饼干小棚（小棚） | 简陋小屋（小屋） | 被占时，拓荒回合可取 1 块矿场代替明牌田；每回合至多取 1 块矿场（有小庄园的盲抽也不能换成矿场）。 | 被占时，拓荒者回合可取 1 块采石场代替正面种植园；每回合至多取 1 块采石场（有庄园的盲抽也不能换成采石场）。 |
| `bld_small_warehouse` | 小储藏箱（小储藏） | 小仓库（小仓库） | 被占时，船长阶段末：风车照常留 1 份，另可整种保留 1 种甜品的全部（选的种不占风车格）。 | 被占时，船长阶段末：风车照常留 1 桶，另可整种保留 1 种货物的全部（选的种不占风车格）。 |
| `bld_hospice` | 帮工驿站（驿站） | 收容所（收容所） | 被占时，拓荒阶段放下 1 块田或矿场后，立即从储备（储备空则从帮工船）取 1 名帮工放到这块上；小庄园盲抽的额外田不触发。 | 被占时，拓荒者阶段放下 1 块种植园或采石场后，立即从储备（储备空则从殖民者船）取 1 名殖民者放到这块上；庄园盲抽的额外牌不触发。 |
| `bld_office` | 接单台（接单台） | 办公处（办公处） | 被占时，叫卖阶段可卖橱窗里已有的同种甜品（橱窗满 4 份时仍不可卖）。 | 被占时，商人阶段可卖贸易站里已有的同种货物（贸易站满 4 桶时仍不可卖）。 |
| `bld_large_market` | 大甜品摊（大摊） | 大市场（大市场） | 被占时，叫卖阶段每卖出 1 份甜品多得 2 枚奶油币（可与小摊叠加，共 +3）。 | 被占时，商人阶段每卖出 1 桶货物多得 2 金币（可与小市场叠加，共 +3）。 |
| `bld_large_warehouse` | 大储藏箱（大储藏） | 大仓库（大仓库） | 被占时，船长阶段末：风车照常留 1 份，另可整种保留 2 种甜品的全部（与小储藏箱合计可整种保留 3 种）。 | 被占时，船长阶段末：风车照常留 1 桶，另可整种保留 2 种货物的全部（与小仓库合计可整种保留 3 种）。 |
| `bld_factory` | 甜品工厂（工厂） | 工厂（工厂） | 被占时，烘焙阶段按你本次实际产出的甜品品种数从银行领奶油币：2 种 1 枚、3 种 2 枚、4 种 3 枚、5 种 5 枚（只产 1 种或没产出为 0；只看品种数，不看桶数）。 | 被占时，工匠阶段按你本次实际产出的货物种类数从银行领金币：2 种 1 枚、3 种 2 枚、4 种 3 枚、5 种 5 枚（只产 1 种或没产出为 0；只看种类数，不看桶数）。 |
| `bld_university` | 甜品学院（学院） | 大学（大学） | 被占时，建筑阶段建成 1 间铺子后，立即从储备（储备空则从帮工船）取 1 名帮工放到新铺子上（多圈生产铺也只 1 名）。 | 被占时，建筑师阶段建成 1 间建筑后，立即从储备（储备空则从殖民者船）取 1 名殖民者放到新建筑上（多圈生产建筑也只 1 名）。 |
| `bld_harbor` | 奶油码头（码头） | 港口（港口） | 被占时，船长阶段每次把甜品装上货船额外 +1 奶油星（用秘密小码头这次也算，每装一次 +1）。 | 被占时，船长阶段每次把货物装上货船额外 +1 声望（用私港这次也算，每装一次 +1）。 |
| `bld_wharf` | 秘密小码头（小码头） | 私港（私港） | 被占时，船长阶段每阶段限 1 次：把 1 种自己的甜品全部交回储备，按份数得奶油星（容量 11，算一次装货，可叠加码头 +1；其余装货回合仍须正常装货船）。 | 被占时，船长阶段每阶段限 1 次：把 1 种自己的货物全部交回储备，按桶数得声望（容量 11，算一次装货，可叠加港口 +1；其余装货回合仍须正常装货船）。 |
| `bld_guild_hall` | 甜点师公会（公会） | 公会大厅（公会大厅） | 大铺（被占时终局加分）：每座小生产铺（蓝莓小坊/方糖小坊）+1、每座大生产铺（蓝莓工坊/方糖工坊/肉桂工坊/可可工坊）+2 奶油星；无论铺子是否被占，只看你是否拥有。 | 大建筑（被占时终局加分）：每座小生产建筑（小靛蓝厂/小糖厂）+1、每座大生产建筑（靛蓝厂/糖厂/烟草厂/咖啡厂）+2 声望；无论建筑是否被占，只看你是否拥有。 |
| `bld_residence` | 庄园主屋（主屋） | 宅邸（宅邸） | 大铺（被占时终局加分）：按庄园已填格数（田 + 矿场）≤9 格 +4、10 格 +5、11 格 +6、12 格 +7 奶油星。 | 大建筑（被占时终局加分）：按岛屿已填格数（种植园 + 采石场）≤9 格 +4、10 格 +5、11 格 +6、12 格 +7 声望。 |
| `bld_fortress` | 布丁城堡（城堡） | 要塞（要塞） | 大铺（被占时终局加分）：你全部帮工（庄园、小镇与休息角）每 3 名 +1 奶油星，向下取整。 | 大建筑（被占时终局加分）：你全部殖民者（岛屿、城市与圣胡安）每 3 名 +1 声望，向下取整。 |
| `bld_customs_house` | 甜点海关（海关） | 海关（海关） | 大铺（被占时终局加分）：对局中已获得的奶油星（奶油星筹码 + 星池用尽后的记账分；不含铺子印刷分和终局加分）每 4 点 +1，向下取整。 | 大建筑（被占时终局加分）：对局中已获得的声望（声望筹码 + 池用尽后的记账分；不含建筑印刷分和终局加分）每 4 点 +1，向下取整。 |
| `bld_city_hall` | 甜品议事厅（议事厅） | 市政厅（市政厅） | 大铺（被占时终局加分）：你小镇里每座紫色建筑（小紫 + 大紫，含未占用与自身）+1 奶油星。 | 大建筑（被占时终局加分）：你城市里每座紫色建筑（小紫 + 大紫，含未占用与自身）+1 声望。 |

> `short` 用于窄格、角标与日志简写；`desc` 用自然语言写能力，工厂收益阶梯等查看必备的关键数值直接写全（精确公式仍以规则包为准）。两主题 `desc` 均不得出现另一主题的专名（如《喵喵庄园》不得出现「殖民者 / 种植园 / 声望」）。

### 2.6 角色 `vocabulary.roles`（7，键 = `RoleId`；含 `label / short / desc`）

| ID | 《喵喵庄园》 label（short） | 《新大陆总督》 label（short） | 《喵喵庄园》 desc | 《新大陆总督》 desc |
| --- | --- | --- | --- | --- |
| `role_settler` | 拓荒猫（拓荒） | 拓荒者（拓荒） | 选角者可取 1 块矿场或 1 张明牌田（可放弃）；其余猫猫顺时针各取 1 张明牌田。 | 选角者可取 1 块采石场或 1 张正面种植园（可放弃）；其余玩家顺时针各取 1 张正面种植园。 |
| `role_mayor` | 管家猫（管家） | 市长（市长） | 选角者先从储备取 1 名帮工；再从帮工船逐人取 1 名，之后重排安置全部帮工。 | 选角者先从殖民者储备取 1 名殖民者；再从殖民者船逐人取 1 名，之后重排安置全部殖民者。 |
| `role_builder` | 建筑猫（建筑） | 建筑师（建筑） | 选角者亲自建造少付 1 枚奶油币；每人 1 次建造机会（可放弃）。 | 选角者亲自建造少付 1 金币；每人 1 次建造机会（可放弃）。 |
| `role_craftsman` | 烘焙猫（烘焙） | 工匠（工匠） | 全员按帮工结算产出；选角者本次有产出时，可再额外领 1 份甜品。 | 全员按殖民者结算产出；选角者本次有产出时，可再额外领 1 桶货物。 |
| `role_trader` | 叫卖猫（叫卖） | 商人（商人） | 选角者亲自卖出多得 1 枚奶油币；每人 1 次卖出（可放弃），橱窗满 4 份即结束。 | 选角者亲自卖出多得 1 金币；每人 1 次卖出（可放弃），贸易站满 4 桶即结束。 |
| `role_captain` | 船长猫（船长） | 船长（船长） | 选角者本阶段首次装货 +1 奶油星；全员必须选择合法装货，阶段末处理仓储并清空满船。 | 选角者本阶段首次装货 +1 声望；全员必须选择合法装货，阶段末处理仓储并清空满船。 |
| `role_prospector` | 淘金猫（淘金） | 探矿者（探矿） | 拿走卡上全部奶油币，再从银行取 1 枚（无行动阶段）。 | 拿走卡上全部金币，再从银行取 1 金币（无行动阶段）。 |

> 3 人局移出两张探矿者/淘金猫（不在玩），`vocabulary.roles` 仍须提供全部 7 个键（数据附录 §4）。

### 2.7 ui 文案 key（`vocabulary.ui`）

**分组：`lobby.*` / `top.*` / `phase.*` / `tab.*` / `drawer.*` / `sheet.*` / `action.*` / `game.*` / `announce.*` / `rules.*` / `result.*` / `err.*`。** 下表为 Gate 6 必须落地的基线清单（与 `tools/gen-island-assets.mjs` 的 `UI_KEYS`、`tools/theme-check.ts` 的 `ISLAND_REQUIRED_UI_KEYS` 一一对应）。**v7 变更**：`tab.city`《喵喵庄园》改为「店铺」；`game.settlerHint` 改写；新增 `game.settlerSelected` / `game.stockHint` / `game.stockLegend` / `game.picked` 与 `announce.*` 9 个 key（行动播报弹幕）。**v8 变更**：新增 `game.roleOffDesc` / `game.roleOffPill` / `game.roleOffToast`（3 人局淘金猫按原版规则不在场时的卡面说明 / 顶部警示 pill / 点击 toast）、`game.buildScroll`（建造抽屉「共 {n} 间可建 · 上下滑动查看」）、`game.buildPicked`（吸底已选条标题「已选：{name}」）、`game.buildHint`（建造抽屉未选中说明）。原型 `prototype/data.js` 目前只带《喵喵庄园》一侧，Gate 6 两主题键集必须完全一致。

| key | 《喵喵庄园》 | 《新大陆总督》 | 使用位置 |
| --- | --- | --- | --- |
| `lobby.section` | 今天想开哪一局？ | 今日总督府 | 大厅玩法选择区标题（Gate 7 补：平台 `LobbyScreen` 读取） |
| `lobby.meta` | 2-4 人 · 约 60～90 分钟 | 2-4 人 · 约 60～90 分钟 · 经典经营策略 | 大厅卡片（Gate 7 改字面量：平台不替换 `{n}`，原 `{n} 人` 会原样露出） |
| `top.round` | 第 {round} 轮 | 第 {round} 圈 | 顶部信息条 |
| `top.yourTurn` | 轮到你 | 轮到你 | 顶部信息条 |
| `top.waiting` | 等待 {player} | 等待 {player} | 顶部信息条 |
| `top.bot` | 托管中 | 托管中 | 顶部信息条 |
| `top.governor` | 值日总督 {player} | 总督 {player} | 顶部信息条 |
| `phase.ROLE_SELECT` | 选职业 | 选角 | 顶部阶段名 |
| `phase.SETTLER_HACIENDA` | 小庄园盲抽 | 庄园盲抽 | 顶部阶段名 |
| `phase.SETTLER_PICK` | 拓荒猫选田 | 拓荒者取牌 | 顶部阶段名 |
| `phase.MAYOR_TAKE` | 管家猫请帮工 | 市长取殖民者 | 顶部阶段名 |
| `phase.MAYOR_PLACE` | 管家猫安排帮工 | 市长安置殖民者 | 顶部阶段名 |
| `phase.BUILDER` | 建筑猫盖铺子 | 建筑师建造 | 顶部阶段名 |
| `phase.CRAFTSMAN` | 烘焙猫领甜品 | 工匠领取额外货 | 顶部阶段名 |
| `phase.TRADER` | 叫卖猫卖甜品 | 商人卖货 | 顶部阶段名 |
| `phase.CAPTAIN` | 船长猫装货 | 船长装货 | 顶部阶段名 |
| `phase.CAPTAIN_STORE` | 船长猫仓储 | 船长仓储 | 顶部阶段名 |
| `phase.GAME_OVER` | 结算 | 结算 | 顶部阶段名 |
| `tab.players` | 猫猫 | 玩家 | 页签 |
| `tab.island` | 庄园 | 岛屿 | 页签 |
| `tab.city` | 店铺 | 城市 | 页签（第 3 页签只放「店铺与工坊 · 店铺库存」；小镇 12 格网格已挪到第 2 页签 `tab.island`） |
| `tab.goods` | 甜品 | 货物 | 页签 |
| `drawer.role_select` | 选择职业 | 选择角色 | 选角抽屉标题 |
| `drawer.settler` | 拓荒猫 · 选一块田 | 拓荒者 · 选取板块 | 拓荒者抽屉标题 |
| `drawer.mayor_take` | 管家猫 · 请帮工 | 市长 · 取殖民者 | 市长取船抽屉标题 |
| `drawer.mayor_place` | 管家猫 · 安排帮工 | 市长 · 安置殖民者 | 市长安置抽屉标题 |
| `drawer.builder` | 建筑猫 · 盖一间铺子 | 建筑师 · 建造 | 建造抽屉标题 |
| `drawer.craftsman` | 烘焙猫 · 额外领 1 份 | 工匠 · 额外领取 1 桶 | 工匠抽屉标题 |
| `drawer.trader` | 叫卖猫 · 卖出 1 份 | 商人 · 卖出 1 桶 | 商人抽屉标题 |
| `drawer.captain` | 船长猫 · 装货 | 船长 · 装货 | 船长装货抽屉标题 |
| `drawer.captain_store` | 船长猫 · 仓储 | 船长 · 仓储 | 船长仓储抽屉标题 |
| `sheet.rules` | 玩法速览 | 玩法速览 | 规则弹层标题 |
| `sheet.log` | 对局记录 | 对局记录 | 记录弹层标题 |
| `sheet.player` | 猫猫档案 | 玩家详情 | 玩家详情标题 |
| `sheet.building` | 铺子详情 | 建筑详情 | 建筑详情标题 |
| `sheet.result` | 结算 | 结算 | 结算遮罩标题 |
| `action.choose_role` | 选择这份职业 | 选择这个角色 | 选角主按钮 |
| `action.hacienda_draw` | 盲抽并放上岛 | 盲抽并放上岛 | 庄园步主按钮 |
| `action.skip_hacienda` | 不盲抽 | 不盲抽 | 庄园步次按钮 |
| `action.take_tile` | 取所选板块 | 取所选板块 | 取牌步主按钮 |
| `action.pass_pick` | 放弃取牌 | 放弃取牌 | 取牌步次按钮 |
| `action.take_colonist` | 请 1 名帮工 | 取 1 名殖民者 | 市长取船主按钮 |
| `action.pass_take` | 放弃取船 | 放弃取船 | 市长取船次按钮 |
| `action.confirm_place` | 确认安排 | 确认安置 | 安置主按钮 |
| `action.suggest_place` | 按建议安排 | 按建议分配 | 安置次按钮 |
| `action.build` | 盖这间铺子 | 建造 | 建造主按钮 |
| `action.pass_build` | 放弃建造 | 放弃建造 | 建造次按钮 |
| `action.take_extra` | 领取这份甜品 | 领取这桶货 | 工匠主按钮 |
| `action.skip_extra` | 不领取 | 不领取 | 工匠次按钮 |
| `action.sell` | 卖出 | 卖出 | 商人主按钮 |
| `action.pass_sell` | 放弃卖出 | 放弃卖出 | 商人次按钮 |
| `action.load` | 装货 | 装货 | 船长主按钮 |
| `action.confirm_store` | 确认仓储 | 确认仓储 | 仓储主按钮 |
| `action.suggest_store` | 按建议保留 | 按建议保留 | 仓储次按钮 |
| `action.confirm_pass` | 确认放弃？ | 确认放弃？ | 放弃类二次确认态按钮 |
| `game.you` | 你 | 你 | 玩家列表本人标记 |
| `game.vp_hidden` | ? | ? | 他人 VP 占位 |
| `game.islandSpaces` | 庄园格 {n}/12 | 岛格 {n}/12 | 岛屿页 |
| `game.citySpaces` | 小镇格 {n}/12 | 城市格 {n}/12 | 城市页 |
| `game.capacity` | 圈 {n} | 圈 {n} | 建筑容量 |
| `game.unoccupied` | 未占不加分 | 未占不加分 | 大型建筑未占灰标 |
| `game.duplicateGood` | 重复种类 | 重复种类 | 贸易站重复提示 |
| `game.wharfOnce` | 本阶段 1 次 | 本阶段 1 次 | 小码头/私港标签 |
| `game.soldOut` | 售罄 | 售罄 | 库存 0 |
| `game.owned` | 已拥有 | 已拥有 | 同种已建 |
| `game.noSpace` | 格位不足 | 格位不足 | 城市格不足 |
| `game.noMoney` | 奶油币不足 | 金币不足 | 金币不足 |
| `game.deck` | 田块堆 {n} | 牌堆 {n} | 岛屿页 |
| `game.discard` | 弃牌 {n} | 弃牌 {n} | 岛屿页 |
| `game.quarrySupply` | 矿场堆 {n} | 采石场堆 {n} | 岛屿页 |
| `game.colonistShip` | 帮工船 {n} | 殖民者船 {n} | 岛屿页 / 市长抽屉 |
| `game.colonistSupply` | 帮工储备 {n} | 殖民者储备 {n} | 岛屿页 / 市长抽屉 |
| `game.vpPool` | 奶油星池 {n} | 分数池 {n} | 玩家页 |
| `game.costBreak` | 基价 {base} − 矿场 {quarry} − 职业 −{privilege} = {cost} | 基价 {base} − 采石场 {quarry} − 选角者 −{privilege} = {cost} | 建造抽屉 |
| `game.priceBreak` | 基价 {base} + 摊点 {market} + 职业 +{privilege} = {price} | 基价 {base} + 市场 {market} + 选角者 +{privilege} = {price} | 商人抽屉 |
| `game.freeSpaces` | 空小镇格 {n} | 空城市格 {n} | 建造抽屉 |
| `game.mayorSummary` | 全部 {total} · 圈 {circles} · 实放 {must} | 全部 {total} · 圈 {circles} · 实放 {must} | 安置抽屉 |
| `game.rolesTaken` | 已选：{list} | 已选：{list} | 选角抽屉 |
| `game.quota` | 配额 {picked}/{quota} | 配额 {picked}/{quota} | 选角抽屉 / 玩家页 |
| `game.harborBonus` | 码头 +{n} | 港口 +{n} | 装货项 |
| `game.captainBonus` | 首装 +{n} | 首装 +{n} | 装货项 |
| `game.storeSlots` | 可整种保留 {n} 种 | 可整种保留 {n} 种 | 仓储抽屉 |
| `game.windrose` | 小风车（留 1 份） | 风车（留 1 桶） | 仓储抽屉 |
| `game.returnsPreview` | 保留 {kept} → 退回 {returned} | 保留 {kept} → 退回 {returned} | 仓储抽屉 |
| `game.haciendaHint` | 盲抽堆顶 1 张并立即放上庄园（不选格） | 盲抽牌堆顶 1 张并立即放上岛屿（不选格） | 庄园步抽屉 |
| `game.settlerHint` | 先点一张明牌田或矿场选中（带「已选」角标），再点下方粉色「取所选板块」 | 先点一张正面种植园或采石场选中（带「已选」角标），再点下方「取所选板块」 | 取牌步抽屉（未选中时的提示条） |
| `game.settlerSelected` | 已选：{tile} · 点下方粉色「取所选板块」确认，或再点其他田更换 | 已选：{tile} · 点下方「取所选板块」确认，或再点其他板块更换 | 取牌步抽屉（选中后的粉色提示条） |
| `game.picked` | 已选 | 已选 | 选中角标 `.pick-check` / `.sel-tag` |
| `game.roleOffDesc` | {n} 人局按原版规则不使用；2 人 / 4 人局可选 | {n} 人局按原版规则不使用；2 人 / 4 人局可选 | 不在场职业（3 人局淘金猫）的卡面说明 / `title` |
| `game.roleOffPill` | {n} 人局不用：{role} | {n} 人局不用：{role} | 选角抽屉顶部警示 pill（例：3 人局不用：淘金猫） |
| `game.roleOffToast` | {n} 人局不用{role} · 开 2 人 / 4 人局可选 | {n} 人局不用{role} · 开 2 人 / 4 人局可选 | 点不在场职业时的 toast 提示 |
| `game.buildScroll` | 共 {n} 间可建 · 上下滑动查看 | 共 {n} 间可建 · 上下滑动查看 | 建造抽屉列表顶部滚动提示（可建 > 6 间时） |
| `game.buildPicked` | 已选：{name} | 已选：{name} | 建造抽屉吸底已选条标题 |
| `game.buildHint` | 点一间铺子（选中后带「已选」角标）再点下方粉色「盖这间铺子」；列表可上下滑动 | 点一间建筑（选中后带「已选」角标）再点下方粉色「盖这间铺子」；列表可上下滑动 | 建造抽屉未选中时的底部说明 |
| `game.stockHint` | 点任意铺子看能力与造价；你的 12 格小镇已移到「庄园」页 | 点任意建筑看能力与造价；你的 12 格城市已移到「岛屿」页 | 第 3 页签（店铺库存）提示条 |
| `game.stockLegend` | 粉角标＝你已拥有 · 灰色＝售罄 | 角标＝你已拥有 · 灰色＝售罄 | 第 3 页签（店铺库存）提示条 |
| `game.traderHint` | 橱窗已有同种甜品需接单台才能再卖 | 贸易站已有同种货物需办公处才能再卖 | 商人抽屉 |
| `game.captainHint` | 必须装 1 种甜品（无放弃） | 必须装 1 种货物（无放弃） | 船长抽屉 |
| `game.storeHint` | 至少退回 1 份；整种保留占 1 格 | 至少退回 1 桶；整种保留占 1 格 | 仓储抽屉 |
| `game.loadSummary` | 装 {count} 份 {good} → 得 {vp} 奶油星 | 装 {count} 桶 {good} → 得 {vp} 声望 | 装货项 |
| `announce.pass_hacienda` | {player} 不盲抽 | {player} 不盲抽 | 行动播报弹幕（跳过小庄园盲抽） |
| `announce.pass_pick` | {player} 放弃了取牌 | {player} 放弃了取牌 | 行动播报弹幕（放弃取牌） |
| `announce.pass_take` | {player} 放弃了帮工 | {player} 放弃了殖民者 | 行动播报弹幕（放弃取殖民者） |
| `announce.pass_build` | {player} 放弃建造 | {player} 放弃建造 | 行动播报弹幕（放弃建造） |
| `announce.pass_extra` | {player} 不领额外甜品 | {player} 不领额外货物 | 行动播报弹幕（工匠不领额外货） |
| `announce.pass_sell` | {player} 放弃卖出 | {player} 放弃卖出 | 行动播报弹幕（商人放弃卖出） |
| `announce.done` | {player} 结束行动 | {player} 结束行动 | 行动播报弹幕（无事件兜底） |
| `announce.round_start` | 第 {round} 轮 · {player} 值日 | 第 {round} 圈 · {player} 就任总督 | 行动播报弹幕（轮初） |
| `announce.round_end` | 第 {round} 轮结束 · {player} 下轮值日 | 第 {round} 圈结束 · {player} 下圈就任 | 行动播报弹幕（轮末） |
| `rules.1` | 每轮依次选职业 → 执行该职业行动；全员选满配额即轮末，未选职业各 +1 奶油币。 | 每圈依次选角 → 执行该角色行动；全员选满配额即圈末，未选角色各 +1 金币。 | 规则速览 |
| `rules.2` | 盖铺子付奶油币；矿场按列数抵扣，建筑猫亲自盖再 −1；每人每种铺子至多 1 间。 | 建建筑付金币；采石场按列数抵扣，建筑师亲自建再 −1；每人每种建筑至多 1 座。 | 规则速览 |
| `rules.3` | 帮工安排在田块或铺子的圈上，被占即生效；放不下的进休息角。 | 殖民者安排在种植园或建筑的圈上，被占即生效；放不下的进圣胡安。 | 规则速览 |
| `rules.4` | 烘焙猫结算产出，叫卖猫卖进橱窗，船长猫强制装货并在阶段末仓储。 | 工匠结算产出，商人卖进贸易站，船长强制装货并在阶段末仓储。 | 规则速览 |
| `rules.5` | 5 种大铺子只有被占才在终局加分（主屋、城堡、公会、海关、议事厅）。 | 5 座大型建筑只有被占才在终局加分（宅邸、要塞、公会大厅、海关、市政厅）。 | 规则速览 |
| `rules.6` | 奶油星对别人保密；奶油星池用尽、小镇 12 格填满或帮工不足都会触发终局。 | 声望对别人保密；分数池用尽、城市 12 格填满或殖民者不足都会触发终局。 | 规则速览 |
| `result.title` | 庄园打烊 · 结算 | 总督结算 |
| `result.reason.colonists` | 帮工不够了 | 殖民者不足 |
| `result.reason.city12` | 小镇 12 格已满 | 城市 12 格已满 |
| `result.reason.vp_pool` | 奶油星池用尽 | 分数池用尽 |
| `result.score` | 总奶油星 | 总声望 |
| `result.vp` | 奶油星（筹码/记账） | 声望（筹码/记账） |
| `result.buildingVp` | 铺子印刷分 | 建筑印刷分 |
| `result.largeBonus` | 大铺子加分 | 大型建筑加分 |
| `result.doubloons` | 剩余奶油币 | 剩余金币 |
| `result.goodsCount` | 剩余甜品 | 剩余货物 |
| `result.tiebreak` | 平局分（币 + 货） | 平局分（币 + 货） |
| `result.islandFilled` | 已填庄园格 | 已填岛屿格 |
| `result.buildings` | 铺子数 | 建筑数 |
| `result.colonists` | 帮工数 | 殖民者数 |
| `result.citySpaces` | 已用小镇格 | 已用城市格 |
| `result.again` | 再经营一局 | 再来一局 | 结算页「再来一局」（房主可用） |
| `result.back` | 返回大厅 | 返回大厅 | 结算页「返回大厅」（离开房间回大厅，沿用平台 `leaveRoom`；与其它玩法一致） |
| `auto.return` | 接管回来 | 接管回来 | 托管横幅「接管回来」按钮 |
| `game.rules.title` | 玩法速览 · {title} | 考察速览 · {title} | 大厅「玩法速览」弹层标题（平台 `RulesSheet`，`{title}` = `gameTitle`） |
| `game.rules.body` | 1.–6.（由 `rules.1`–`rules.6` 逐行拼接） | 1.–6.（由经典主题 `rules.1`–`rules.6` 拼接） | 大厅「玩法速览」弹层正文（平台按行拆分） |
| `err.NOT_YOUR_TURN` | 还没轮到你哦 | 还没轮到你 |
| `err.INVALID_ACTION` | 这样做不行 | 此操作不合法 |
| `err.ROLE_NOT_AVAILABLE` | 这份职业本局不在场 | 该角色本局不在场 |
| `err.ROLE_ALREADY_TAKEN` | 这份职业已被选走 | 该角色已被选走 |
| `err.NO_HACIENDA` | 没有小庄园不能盲抽 | 没有庄园不能盲抽 |
| `err.NO_SPACE` | 庄园已经满了 | 岛屿已经满了 |
| `err.TILE_NOT_AVAILABLE` | 这张田不在明牌里 | 该种植园不在正面行 |
| `err.QUARRY_UNAVAILABLE` | 矿场堆空了或没资格取 | 采石场堆空或无资格 |
| `err.SHIP_EMPTY` | 帮工船已经空了 | 殖民者船已经空了 |
| `err.ALREADY_PASSED` | 你已经放弃过了 | 你已经放弃过了 |
| `err.INVALID_PLACEMENT` | 帮工还没安排完或放多了 | 殖民者安置数不对 |
| `err.BUILDING_UNAVAILABLE` | 这种铺子已经没有库存 | 这种建筑已无库存 |
| `err.ALREADY_OWNED` | 已经有一间这种铺子了 | 已拥有同种建筑 |
| `err.NOT_ENOUGH_SPACES` | 小镇格位不够 | 城市格位不够 |
| `err.NOT_ENOUGH_MONEY` | 奶油币不够 | 金币不够 |
| `err.GOOD_NOT_AVAILABLE` | 没有这份甜品 | 没有这种货物 |
| `err.GOOD_NOT_PRODUCIBLE` | 这份甜品不能额外领 | 该货物不可额外领取 |
| `err.SUPPLY_EMPTY` | 储备里已经没有这种货了 | 储备里已经没有这种货 |
| `err.TRADE_HOUSE_FULL` | 橱窗已经摆满了 | 贸易站已满 |
| `err.DUPLICATE_GOOD` | 橱窗已有同种，需接单台 | 贸易站已有同种，需办公处 |
| `err.ILLEGAL_LOAD` | 这船装不下或不能这样装 | 该船装不下或不能这样装 |
| `err.WHARF_UNAVAILABLE` | 小码头本阶段用过了 | 私港不可用 |
| `err.INVALID_STORAGE` | 保留方案不对（种类或风车超了） | 保留方案不合法 |

> `result.*` / `err.*` 的 key 与规则 §5 的 `RankingEntry.details` 字段、错误细码逐项同名；平台 `SubmitErrorCode` 的 `NOT_YOUR_TURN` / `INVALID_ACTION` 也走 `err.NOT_YOUR_TURN` / `err.INVALID_ACTION`。
>
> **Gate 7 落地补 key（9 个新 key + 1 个改值，合计 182 个 ui key）**：新增 `result.back`、`auto.return`、`game.rules.title`、`game.rules.body`、`lobby.section`、`room.waiting`、`game.exit.title`、`game.exit.body`、`game.exit.leave`；`lobby.meta` 由 `{n} 人 · 约 60～90 分钟` 改为字面量（平台大厅直接渲染 `t('lobby.meta')` 不替换 `{n}`）。平台 `theme.t` 读取的全部 key 已核对无裸露原文（仅 `room.region*` 为 `grid_core` 专属区域配置，`island_core` 无区域选项不渲染）。两主题键集保持完全一致，由 `tools/gen-island-assets.mjs` 断言、`tools/theme-check.ts` 校验。
>
> **Gate 7 界面修订补 key（+26 个新 key，合计 208 个 ui key，两主题同键同数）**：建筑三类色标 `bldcat.production / bldcat.small_violet / bldcat.large_violet`（全称：猫 生产铺 / 小型公共铺 / 大型公共铺，经典 生产建筑 / 小型公共建筑 / 大型公共建筑）与 `bldcat.*.short`（两主题短标一致：生产 / 小公共 / 大公共）；图例与终局提示 `game.bldLegend`、`game.endTag`、`game.endTriggered`、`game.endWarnCity`、`game.endWarnVp`、`game.endWarnColonists`、`game.oneSpaceHint`、`game.supplyTip`；终局确认弹层 `confirm.endTitle / endCity / endVp / endColonists / endNote / endGo / endBack`；私港状态 `goods.wharfLoaded`（`{good}` `{count}` `{vp}`）、`goods.wharfReady`、`goods.wharfIdle`、`goods.wharfUnstaffed`、`goods.wharfUsed`。同时改写 `bld_city_hall`（公共铺 = 小 + 大公共铺，共 17 种、全部非生产，含自身与未占用；6 种生产铺不计；小生产 +1 / 大生产 +2 属公会大厅）与 `bld_wharf`（装完即结算、不在码头留存）的 `desc`。`tools/theme-check.ts` 的 `ISLAND_REQUIRED_UI_KEYS` 已追加这 26 个 key，`tools/e2e-island.ts` 校验两主题 `Object.keys(ui).length === 208`。

## 3. logTemplates（20 种 `IslandEvent`，两主题各一套）

占位符由玩法界面 `helpers.ts` 的 `formatLog`（与 habitat 同构）替换：`{player}` ← `actorId` 对应昵称；`{role}` / `{good}` / `{tile}` / `{building}` ← 对应词表 `label`；`{round}` / `{n}` / `{count}` / `{vp}` / `{coins}` / `{price}` / `{need}` / `{added}` / `{types}` ← 事件数值；`{reason}` ← `vocabulary.ui['reason.' + reason]`。未识别的 `{key}` 原样保留（便于测试抓漏）。

| 事件 type | 《喵喵庄园》模板 | 《新大陆总督》模板 | 占位符 |
| --- | --- | --- | --- |
| `ROUND_START` | —— 第 {round} 轮 · {player} 值日 —— | —— 第 {round} 圈 · {player} 就任总督 —— | `{round}` `{player}`=governorId |
| `ROLE_SELECTED` | {player} 选了{role}，拿走 {coins} 枚奶油币 | {player} 选了{role}，拿走 {coins} 金币 | `{player}` `{role}` `{coins}`=doubloonsTaken |
| `HACIENDA_TILE` | {player} 的小庄园盲抽到{tile}并立刻种下 | {player} 的庄园盲抽到{tile}并立刻放上岛 | `{player}` `{tile}`=tile |
| `TILE_TAKEN` | {player} 拿下{tile}（{source}） | {player} 拿下{tile}（{source}） | `{source}`=明牌/矿场 → `ui.reason.source.faceup` / `ui.reason.source.quarry` |
| `TILES_REPLENISHED` | 明牌补进 {n} 张，弃掉 {m} 张 | 正面行补进 {n} 张，弃掉 {m} 张 | `{n}`=drawn.length `{m}`=discarded.length |
| `COLONIST_PLACED` | {player} 的{building}住进 1 名帮工（{reason}） | {player} 的{tile}放进 1 名殖民者（{reason}） | `{reason}`=收容所/学院；`{tile}`/`{building}` 按 `where` 取 |
| `COLONIST_TAKEN` | {player} 从{reason}取走 1 名帮工 | {player} 从{reason}取走 1 名殖民者 | `{reason}`=职业特权/帮工船 → `ui.reason.take.privilege` / `ui.reason.take.ship` |
| `COLONISTS_PLACED` | {player} 安排了 {placed} 名帮工，{sanJuan} 名在休息角 | {player} 安置了 {placed} 名殖民者，{sanJuan} 名在圣胡安 | `{placed}` `{sanJuan}` |
| `COLONIST_SHIP_REFILLED` | 帮工船补进 {added} 名（需要 {need}）{shortfall} | 殖民者船补进 {added} 名（需要 {need}）{shortfall} | `{shortfall}`=不足时 `ui.log.shortfall`，否则空 |
| `BUILDING_BUILT` | {player} 盖好了{building}，付 {coins} 枚奶油币 | {player} 建成了{building}，付 {coins} 金币 | `{coins}`=paid |
| `GOODS_PRODUCED` | {player} 产出：{list}{factory} | {player} 产出：{list}{factory} | `{list}`=produced 非零项「{n} 份 {good}」；`{factory}`=有工厂收入时 `ui.log.factory` |
| `EXTRA_GOOD_TAKEN` | {player} 额外领了 1 份{good} | {player} 额外领了 1 桶{good} | `{player}` `{good}` |
| `GOOD_SOLD` | {player} 卖出 1 份{good}，得 {price} 枚奶油币 | {player} 卖出 1 桶{good}，得 {price} 金币 | `{price}` |
| `TRADING_HOUSE_EMPTIED` | 橱窗被摆满了，{n} 份甜品退回储备 | 贸易站被摆满了，{n} 桶货物退回储备 | `{n}`=goods.length（0 时用 `ui.log.none`） |
| `GOODS_SHIPPED` | {player} 把 {count} 份{good}装上货船，得 {vp} 奶油星 | {player} 把 {count} 桶{good}装上货船，得 {vp} 声望 | `{vp}`=vp（含港口/首装） |
| `WHARF_USED` | {player} 用秘密小码头送出 {count} 份{good}，得 {vp} 奶油星 | {player} 用私港送出 {count} 桶{good}，得 {vp} 声望 | `{count}` `{vp}` |
| `GOODS_STORED` | {player} 仓储：保留 {kept}，退回 {returned} | {player} 仓储：保留 {kept}，退回 {returned} | `{kept}`/`{returned}` 为「{good}×{n}」列表，空时 `ui.log.none` |
| `SHIPS_UNLOADED` | 装满的货船卸货：{list} | 装满的货船卸货：{list} | `{list}`=「{good}×{n}」，空时 `ui.log.none` |
| `ROUND_ENDED` | 第 {round} 轮结束，{player} 下轮值日；未选职业：{roles} | 第 {round} 圈结束，{player} 下圈就任；未选角色：{roles} | `{roles}`=unselected 的 `label` 列表，空时 `ui.log.none` |
| `GAME_OVER` | 庄园打烊！正在结算奶油星… | 尘埃落定！正在结算声望… | 无 |

**行动播报弹幕复用本表模板**：每条弹幕的主文案即对应事件的 `logTemplates`（`ROLE_SELECTED` / `HACIENDA_TILE` / `TILE_TAKEN` / `COLONIST_TAKEN` / `COLONISTS_PLACED` / `BUILDING_BUILT` / `EXTRA_GOOD_TAKEN` / `GOOD_SOLD` / `GOODS_SHIPPED` / `WHARF_USED` / `GOODS_STORED` / `GOODS_PRODUCED` 等，`{player}` 为行动者），轮初 / 轮末改走短文案 `announce.round_start` / `announce.round_end`，放弃 / 跳过走 `announce.pass_*`，无事件时 `announce.done`（见 §2.7）。托管（`botWaitMs`）会等当前弹幕播完再落子。

补充 `vocabulary.ui` 需要的日志辅助 key（已计入 §2.7 基线之外的 Gate 6 清单）：`log.listSep`（「、」/「、」）、`log.shortfall`（「（储备不足，剩余全部上船）」/ 同左）、`log.factory`（「，工厂收入 {n} 枚奶油币」/「，工厂收入 {n} 金币」）、`log.none`（「无」/「无」）、`reason.take.privilege`（「职业特权」/「选角者特权」）、`reason.take.ship`（「帮工船」/「殖民者船」）、`reason.hospice`（「收容所」/「收容所」）、`reason.university`（「甜品学院」/「大学」）、`reason.source.faceup`（「明牌田」/「正面行」）、`reason.source.quarry`（「矿场」/「采石场」）、`reason.colonists` / `reason.city12` / `reason.vp_pool`（同 `result.reason.*`）。

## 4. 设计 Token

### 4.1 主题级基础 Token（沿用，不在 pack 重复）

| Token | cat_patisserie（《喵喵庄园》） | classic_grid（《新大陆总督》） |
| --- | --- | --- |
| `bg` | `#FFF4E8`（bgGradient 奶油渐变） | `#f1e3c4`（bgGradient 羊皮纸渐变） |
| `surface` / `surfaceAlt` | `#FFFDF9` / `#FFF1E3` | `#fbf3df` / `#ecdcb9` |
| `text` / `textMuted` | `#5B4636` / `#9C8878` | `#33261a` / `#8f7a5e` |
| `primary` / `onPrimary` | `#FF8FA3` / `#FFFFFF` | `#a93c2c` / `#fff2d8` |
| `accent` / `accentAlt` | `#FFC857` / —（未设） | `#b06a33` / `#3d7a66` |
| `success` / `warning` / `danger` | `#7BC47F` / `#F6B26B` / `#F28B82` | `#3f7d4f` / `#c9983a` / `#b0402f` |
| `frame` | 沿用主题未设（不新增） | `#1d383a` |
| `font.display` / `font.body` | 圆体（YouYuan / 圆体 / PingFang） | KaiTi / Noto Serif SC 楷体宋体 |
| `radius` sm/md/lg/pill | 12 / 18 / 26 / 999 px | 8 / 11 / 15 / 999 px |
| `shadow` card/float/pop、`border`、`motion` | 同主题级 | 同主题级 |

### 4.2 玩法扩展色（pack `tokens.color`，**新增可选槽** `goods` / `tiles`；`player` / `playerSoft` 复用已有槽）

**货物 `tokens.color.goods`（5 组 `{ main, soft }`，CSS 产出 `--g-good-<n>-main/soft`，`<n>` = ID 去掉 `good_` 前缀）**

| ID | 《喵喵庄园》 main / soft | 《新大陆总督》 main / soft |
| --- | --- | --- |
| `good_corn` | `#FFD66B` / `#FFF3CF`（奶油玉米） | `#d9a441` / `#f4e3bb` |
| `good_indigo` | `#8E9BFF` / `#E4E7FF`（蓝莓） | `#3b4f7a` / `#cbd4e4` |
| `good_sugar` | `#FF9FB2` / `#FFE3E9`（方糖） | `#b5835a` / `#eedcc9` |
| `good_tobacco` | `#C98B5A` / `#F3E0CE`（肉桂） | `#6e8b4a` / `#dde6cc` |
| `good_coffee` | `#8C6248` / `#E6D5C7`（可可） | `#5a3a26` / `#d9c6b4` |

**岛屿板块 `tokens.color.tiles`（6 组 `{ main, soft }`，CSS 产出 `--g-tile-<n>-main/soft`，`<n>` = ID 去掉 `plant_` 前缀 / `quarry`）**

| ID | 《喵喵庄园》 main / soft | 《新大陆总督》 main / soft |
| --- | --- | --- |
| `plant_corn` | `#FFD66B` / `#FFF3CF` | `#d9a441` / `#f4e3bb` |
| `plant_indigo` | `#8E9BFF` / `#E4E7FF` | `#3b4f7a` / `#cbd4e4` |
| `plant_sugar` | `#FF9FB2` / `#FFE3E9` | `#b5835a` / `#eedcc9` |
| `plant_tobacco` | `#C98B5A` / `#F3E0CE` | `#6e8b4a` / `#dde6cc` |
| `plant_coffee` | `#8C6248` / `#E6D5C7` | `#5a3a26` / `#d9c6b4` |
| `quarry` | `#C9AE8E` / `#F0E3D0`（饼干矿场） | `#8c7a5e` / `#e2d5bd` |

**玩家色 `tokens.color.player` / `playerSoft`（4 位，复用现有槽）**

| 座位 | 《喵喵庄园》 | 《新大陆总督》 |
| --- | --- | --- |
| 0 | `#F2AFC0` / `#FDE9EE` | `#a93c2c` / `#f0d6cf` |
| 1 | `#F4B49B` / `#FDE6DD` | `#3d7a66` / `#d3e5df` |
| 2 | `#9CC3DD` / `#E3F0F8` | `#c9983a` / `#f2e4c6` |
| 3 | `#A6CE9B` / `#E4F1DF` | `#4a5f8a` / `#d6dcec` |

### 4.3 其他约定

- 界面样式（`apps/web/src/games/island-core/ui/island.css`）只消费 `var(--g-*)` / `color-mix()`，零 `#hex`（`vocab:check` 强制）：原型 `styles.css` 的 333 个色值（33 个根语义色 + 300 个纸雕水彩色族）放在 pack `tokens.color.ui`，由 `tokenToCssVars` 产出 `--g-ui-*`；`.isl-screen` 内 `--ink / --cream / --pink / …` 为指向 `var(--g-ui-*)` 的别名。`classic_grid` 以 `[data-skin="classic_grid"] { filter: sepia(.5) saturate(.72) brightness(1.02) contrast(.97) }` 近似羊皮纸调色（与预览图一致）。
- 两主题风格差异全部由 shape/纹饰资产与 token 承担：喵喵庄园圆角大、描边粗、图标带糖霜高光；新大陆总督圆角小、墨线双描边、羊皮纸底纹与角花。
- 动效沿用主题级 `motion.fast/normal`；殖民者落圈、货物装船只用 CSS 过渡（≤220ms），不引入帧动画库。

## 5. SVG 资产清单（每主题 54 个 + 预览；`assets/island_core/`）

| assets key | 文件（相对 `assets/island_core/`） | 数量 | 尺寸 / viewBox | 说明 |
| --- | --- | ---: | --- | --- |
| `logo` | `logo.svg` | 1 | 96×96 / `0 0 96 96` | 必需；大厅卡片与房间标题 |
| `background` | `bg/table.svg` | 1 | 750×1626 / `0 0 750 1626` | 桌面底纹（奶油格纹 / 羊皮纸纤维 + 角花），可平铺也可整图 |
| `tablePattern`（可选） | `bg/pattern.svg` | 0–1 | 120×120 | 需平铺时的无缝片 |
| `goodsIcons` | `goods/good_corn.svg` … `good_coffee.svg` | 5 | 64×64 / `0 0 64 64` | 键 = `GoodId`；货物页、贸易站、货船、建造/角色说明 |
| `tileIcons` | `tiles/plant_corn.svg` … `plant_coffee.svg`、`quarry.svg` | 6 | 64×64 / `0 0 64 64` | 键 = `IslandTileId`；岛屿页、正面行卡面、拓荒者抽屉 |
| `buildingIcons` | `buildings/<buildingId>.svg`（23 个） | 23 | 64×64 / `0 0 64 64` | 键 = `BuildingId`；城市格、库存网格、建造抽屉、建筑详情 |
| `roleIcons` | `roles/<roleId>.svg`（7 个） | 7 | 96×96 / `0 0 96 96` | 键 = `RoleId`（含 `role_prospector`）；角色卡、选角抽屉 |
| `ships` | `ships/cargo.svg`、`ships/colonist.svg`、`ships/wharf.svg` | 3 | 120×64 / `0 0 120 64` | 货船（按 `capacity` 画格位条由 CSS 完成）、帮工/殖民者船、小码头/私港 |
| `misc` | `misc/{coin,vp,colonist,governor,trading-house,windrose,deck-back,empty-slot}.svg` | 8 | 32×32 或 48×48（`coin/vp/colonist` 32；`governor/trading-house/windrose/deck-back/empty-slot` 48） | 键：`coin`（奶油币/金币）、`vp`（奶油星/声望筹码）、`colonist`（帮工/殖民者）、`governor`（值日总督徽章）、`tradingHouse`（橱窗/贸易站）、`windrose`（小风车/风车）、`deckBack`（田块堆/牌堆背）、`emptySlot`（空格虚线位） |
| `decor`（可选复用） | `decor/*.svg` | 0–4 | 48×48 | 角花、贴纸等主题装饰（猫爪印 / 墨线角花） |

- **品牌覆盖（v3.2）**：`classic_grid` 的 pack 写 `brand.tagline = 经营庄园、装船贸易、比拼声望` 与 `brand.preview.cover = preview/island-cover.svg`（720×960，外框 `#1d383a` + 羊皮纸 + 铜版画风图标拼贴 + 标题「新大陆总督」）；`cat_patisserie` 不填 `brand`，沿用主题级封面与标语。
- **预览图**：每主题 `preview/island-screen-{1,2}.png`（375×812 或 2x 截图，取自 Gate 4 原型实际画面）；`manifest.preview` 随 pack 登记。
- **生成脚本**：`tools/gen-island-assets.mjs`（Gate 6）独占重建 `assets/island_core/` 并写两套 pack；ID 集与 `packages/games/island-core/src/data.ts` 做 5 / 6 / 23 / 7 对齐校验；图标全部手写 SVG path，无 emoji、无位图、无外部字体转曲。

## 6. ThemePack 版本扩展槽（v3.3 增量，只加可选字段）

| 字段 | 位置 | 类型 | 旧皮肤 / 旧玩法不填时行为 |
| --- | --- | --- | --- |
| `vocabulary.goods?` | `ThemeVocabulary` | `Record<GoodId, { label: string; short: string }>`（5 键） | 不读，界面不渲染 island 玩法 |
| `vocabulary.islandTiles?` | `ThemeVocabulary` | `Record<IslandTileId, { label: string; short: string }>`（6 键） | 同上 |
| `vocabulary.buildings?` | `ThemeVocabulary` | `Record<BuildingId, { label: string; short: string; desc: string }>`（23 键） | 同上 |
| `vocabulary.roles?` | `ThemeVocabulary` | `Record<RoleId, { label: string; short: string; desc: string }>`（7 键） | 同上 |
| `tokens.color.goods?` | `ThemeTokens.color` | `Record<GoodId, { main: string; soft: string }>` | `tokenToCssVars` 不产出对应变量 |
| `tokens.color.tiles?` | `ThemeTokens.color` | `Record<IslandTileId, { main: string; soft: string }>` | 同上 |
| `tokens.color.player?` / `playerSoft?` | `ThemeTokens.color` | `string[]`（4 色） | **已有槽**（v2.1 增），不填则不产出 `--g-player-*`；`island_core` 直接复用，不改类型 |
| `tokens.color.ui?` | `ThemeTokens.color` | `Record<string, string>`（333 键：33 根语义键 + 300 色族键 `paper-01` 等） | v3.4 新增；不填不产出 `--g-ui-*`；`island_core` 两主题必填（`theme:check` 校验 33 个根语义键） |
| `assets.goodsIcons?` | `ThemeAssets` | `Record<GoodId, string>` | 不读 |
| `assets.tileIcons?` | `ThemeAssets` | `Record<IslandTileId, string>` | 不读 |
| `assets.buildingIcons?` | `ThemeAssets` | `Record<BuildingId, string>` | 不读 |
| `assets.roleIcons?` | `ThemeAssets` | `Record<RoleId, string>` | 不读 |
| `assets.ships?` | `ThemeAssets` | `{ cargo?: string; colonist?: string; wharf?: string }` | 不读 |
| `assets.misc?` | `ThemeAssets` | `{ coin?: string; vp?: string; colonist?: string; governor?: string; tradingHouse?: string; windrose?: string; deckBack?: string; emptySlot?: string }` | 不读 |

- `tokenToCssVars(m)` 追加：`for goods` → `--g-good-<id 去 good_->-main/soft`（10 个变量）；`for tiles` → `--g-tile-<id 去 plant_->-main/soft`（`corn/indigo/sugar/tobacco/coffee/quarry` 共 12 个变量）；v3.4 `for ui` → `--g-ui-<key>`（333 个变量）。全部为追加循环，旧 manifest 无这些键时产出与现在完全一致。
- `composeThemeManifest` / `ThemeGamePack` 结构不变（仍 `schemaVersion: 3`）；`meta.defaultSkinId` 仍为历史字段 `island_core.cat_patisserie`，默认主题由 `themes/cat_patisserie/packs/island_core.json` 的 `isDefault: true` 决定。
- `tools/theme-check.ts`（Gate 6）：新增 `ISLAND_GOOD_IDS / ISLAND_TILE_IDS / ISLAND_BUILDING_IDS / ISLAND_ROLE_IDS / ISLAND_REQUIRED_UI_KEYS / ISLAND_REQUIRED_LOG_TEMPLATES(20+辅助)`，`gameId === 'island_core'` 分组校验；不涉及其它玩法。

## 7. 主题归属与第二套规划

- **归属**：不新建主题；`cat_patisserie`（默认《喵喵庄园》，`isDefault: true`）与 `classic_grid`（《新大陆总督》，`brand` 覆盖封面与标语）各新增 `packs/island_core.json` + `assets/island_core/`。含 `island_core` 的主题只有这两个；用户装备其它主题时按平台既有规则回退到 `isDefault` pack（`cat_patisserie`）。
- **第二套主题**：即 `classic_grid`，与默认主题同 key 集、不同文案与资产，零代码换皮；Gate 6 用 `npm run theme:check` + 两套 pack 键集全等断言验证。
- **未来**：如新增第三套主题（如像素风），只需按 §6 槽位补一份 pack 与资产，不改 `packages/shared` 与玩法界面代码。

## 8. 定稿项（Gate 6 / Gate 9 回填）

- 最终色板与设计稿偏差：**无偏差**。§4.2 的货物 5 色 ×2、板块 6 色 ×2、玩家 4 色 ×2 与 `themes/{cat_patisserie,classic_grid}/packs/island_core.json` 的 `tokens.color.goods / tiles / player / playerSoft` 逐值一致（已由 `theme:check` 校验 `main/soft` 齐全且 4 位玩家色）。
- 资产实际数量与清单差异：**与 §5 清单一致，无差异**。每主题 54 个 SVG（`cat_patisserie` 46.8 KB、`classic_grid` 43.1 KB：logo 1 + bg 1 + goods 5 + tiles 6 + buildings 23 + roles 7 + ships 3 + misc 8）+ 预览 2 张 `preview/island-screen-{1,2}.png`；`classic_grid` 另有专属封面 `preview/island-cover.svg`（720×960）。可选槽 `tablePattern`、`decor` 未生成（界面不读取）；`misc.windrose` 实际键已提供。生成脚本 `tools/gen-island-assets.mjs` 独占重建 `assets/island_core/`，ID 对齐结果 5 货物 / 6 板块 / 23 建筑 / 7 角色 / 211 ui key（界面修订 2 后）/ 20 日志模板。
- `theme:check` / `vocab:check` 结果与日期：**2026-12-22 通过**。
  - `npm run theme:check` → `cat_patisserie: 1466 KB` / `classic_grid: 1320 KB` / `通过：2 套主题`（`island_core` 分组校验 vocabulary / logTemplates 20 项 / tokens.color 扩展 / 54 资产路径前缀 `assets/island_core/` 与文件存在性 / 每 gameId 至多一个 `isDefault`）。
  - `npm run vocab:check` → 通过（已把 island_core 玩法词补入 `GAMEPLAY_WORDS`：岛屿、拓荒、种植、庄园、总督、货船、商栈、叫卖、淘金、舵手、定居、税收、市集、仓管、帮工、咖啡、甘蔗、玉米、靛蓝、烟草、避风港、公会、大教堂、海港、船厂、针织、喵喵庄园、新大陆总督）。
  - 两主题 pack 键集全等（脚本断言），`classic_grid` 用《新大陆总督》文案、`cat_patisserie` 用《喵喵庄园》文案，零代码换皮。
- **界面落地后新增 ui key 清单（Gate 7 回填）**：Gate 6 基线 173 个（与原型 `data.js` 的 `VOCAB.ui` 全等）→ Gate 7 后 **182 个** → Gate 7 界面修订后 **208 个**（两主题同键同数）：
  - 玩法界面消费：`result.back`（返回大厅）、`auto.return`（接管回来）；
  - 平台组件消费：`game.rules.title`（玩法速览 · {title} / 考察速览 · {title}）、`game.rules.body`（`rules.1–6` 逐行拼接）、`lobby.section`（今天想开哪一局？/ 今日总督府）、`room.waiting`、`game.exit.title`、`game.exit.body`、`game.exit.leave`；
  - 改值：`lobby.meta` → 字面量 `2-4 人 · 约 60～90 分钟`（经典主题 `2-4 人 · 约 60～90 分钟 · 经典经营策略`），因平台不替换 `{n}`。
  - Gate 7 界面修订新增 26 个（182 → 208）：建筑分类 `bldcat.{production,small_violet,large_violet}` 与 `bldcat.*.short`（6）；图例 / 终局提示 `game.bldLegend`、`game.endTag`、`game.endTriggered`、`game.endWarnCity`、`game.endWarnVp`、`game.endWarnColonists`、`game.oneSpaceHint`、`game.supplyTip`（8）；终局确认 `confirm.endTitle`、`confirm.endCity`、`confirm.endVp`、`confirm.endColonists`、`confirm.endNote`、`confirm.endGo`、`confirm.endBack`（7）；私港状态 `goods.wharfLoaded`、`goods.wharfReady`、`goods.wharfIdle`、`goods.wharfUnstaffed`、`goods.wharfUsed`（5）。
- **Gate 7 界面与接入自检（2026-12-22）**：
  - `npm run typecheck` 通过；`npm run build` 通过（CSS 192.07 kB / JS 503.22 kB）；`npm run vocab:check` 通过（`apps/web/src/games/island-core/ui/*` 零玩法词、零 `#hex`）；`npm run theme:check` → `cat_patisserie: 1467 KB` / `classic_grid: 1321 KB` / `通过：2 套主题`；`npm test` **226/226**。
  - `npm run e2e:island`（`tools/e2e-island.ts`，端口 8797）**43 项全过**：目录与两主题 pack（5/6/23/7/20 项/208 ui key/54 资源/经典 `brand` 标语封面/`/api/themes` 下发/不存在主题 404）；双真人 2 人变体整轮动作流（选角→拓荒→市长→建造→工匠→商人→船长→仓储 8 类核心动作全命中、非法动作 `INVALID_ACTION` 拒绝且版本不变、对手声望隐藏/甜品公开、`canAct` 仅当前行动者、双方阶段/动作序号一致）；1 真人 + 机器人 2/3/4 人整局（人数规则初始设置、10 项结算明细降序、单真人局不发积分、对手声望不泄露、零拒绝动作）；双真人各装备不同主题同房互不干扰（同 matchId、积分 +25/+10）；超时自动托管（auto 标记 → 自动推进 → 手动接管）。
  - 无头 Chrome（CDP，真实鼠标点击）整局走查 4 组（脚本工作区 `gate7/walk.mjs`）：`cat_m2`（`cat_patisserie` 2 人 375×812，座位 2/2，27 张截图，49s，181 步，10 个阶段命中）、`cat_d2`（`cat_patisserie` 2 人 1280×900，2/2，27 张，49s，178 步）、`cls_m3`（`classic_grid` 3 人 375×812，3/3，27 张，43s，84 步，从大厅左下角主题入口切经典主题后选《新大陆总督》）、`cls_d4`（`classic_grid` 4 人 1280×900，4/4，28 张，59s，98 步，10 个阶段命中）；每组均为「选主题 → 选玩法 → 大厅规则 → 开房 → 加机器人 → 开局 → 整局点击至结算 → 返回大厅」全流程，控制台 0 报错、0 失败请求、0 HTTP 4xx；截图存放工作区 `gate7/shots/<theme>/<mobile_375|desktop_1280>/`（覆盖大厅、房间、10 个阶段抽屉、4 页签、5 个只读弹层、结算及返回大厅）。
- **Gate 7 界面修订自检（2026-12-22 晚，4 项需求：建筑三类色标 / 私港装货状态 / 剩余帮工补给条与 11 格提示 / 终局触发确认）**：
  - 引擎与规则：`packages/games/island-core/src/types.ts` `CaptainState` 增展示字段 `wharfCargo?`；`engine.ts` 船长阶段初始化 `wharfCargo: {}`，`applyCaptainWharf` 写 `{ good, count, vp }`；`island-core.test.ts` 私港用例追加 `wharfCargo` 断言；两主题 `bld_city_hall` / `bld_wharf` 的 `desc` 改写（公共铺口径 / 装完即结算不在码头留存）。
  - 界面：`helpers.ts` 新增 `buildingCat / bldCatLabel / bldCatShort / wharfStatus / endRisks / endRiskText`；`parts.tsx` 城市图例与建筑分类色标（`data-cat` + `.isl-catpill` / `.isl-bldcat-pill`）、小镇格分类色条、货物页私港状态栏（`.isl-wharfslot[data-wharf]`）、顶部 `SupplyBar`（`[data-supplybar]` / `[data-sup]` / `[data-endflag]`）；`dialogs.tsx` 建造 / 船长 / 市长抽屉终局角标与警告（`[data-endtag]` / `[data-endwarn]`）、`oneSpaceHint`、玩家档案私港条、`EndConfirm`（`[data-confirm="end"]` / `[data-confirm-go]` / `[data-confirm-cancel]`）；`IslandGameScreen.tsx` `runAction` 拦截三类终局风险并确认后才 `act`；`island.css` 追加分类色标、供给条、私港状态栏、终局标签与确认弹层样式（全部 `--g-*` / `color-mix`，零 `#hex`）。
  - 主题与校验：`tools/gen-island-assets.mjs` + 原型 `data.js` 新增 26 个 ui key（173 → 182 → **208**），重生成两主题 pack（`5 货物 / 6 板块 / 23 建筑 / 7 角色 / 208 ui key / 20 日志模板`，两主题键集全等）；`tools/theme-check.ts` `ISLAND_REQUIRED_UI_KEYS` 追加 26 key；`tools/e2e-island.ts` 校验 `Object.keys(ui).length === 208` 与 17 个抽样 key。`npm run theme:check` → `cat_patisserie: 1469 KB` / `classic_grid: 1324 KB` / `通过：2 套主题`；`npm run vocab:check` 通过；`npm run typecheck` 通过；`npm run build` 通过；`npm run e2e:island` **43 项全过**；`npm test` **247/247**（新增 `tools/test/island-ui-helpers.test.ts` 15 项：建筑分类 / 私港 6 种状态 / 三类终局风险与文案；`tools/test/island-ui-markup.test.ts` 6 项：`EndConfirm`、`SupplyBar`、`GoodsPanel` 私港栏 4 态、`CityPanel` 6/12/5 分类与 23 枚徽章）。
  - 无头 Chrome 走查（`gate7/walk.mjs`，已适配确认弹层并新增供给条 / 分类图例 / 私港状态探针）：官方 4 组 `cat_m2`（28 张，51s，171 步，**实际触发 1 次终局确认弹层**：船长装货将用尽奶油星池 3 枚 → 「继续 · 触发结算」后正常走完并在圈末结算，截图 `26_end_confirm.png`）、`cat_d2`（27 张，51s，173 步）、`cls_m3`（29 张，46s，87 步，经典主题文案）、`cls_d4`（30 张，66s，114 步）全部 0 控制台报错 / 0 失败请求 / 0 HTTP 4xx；探针确认每组城市页图例与 23 卡分类（生产 6 / 小公共 12 / 大公共 5）、供给条三 chip 正常。专项 `cat_m2w`（先攒钱买下私港，27 张，51s）探针读到货物页 `.isl-wharfslot[data-wharf="off"]`（「还没有帮工驻守：派 1 名帮工后才生效」）且玩家档案同步显示私港条（截图 `23_probe_goods_wharf.png` / `15_sheet_player.png`）。专项截图位于 `gate7/shots/cat_patisserie/mobile_375_wharf/`。
- **Gate 7 界面还原（2026-12-22 深夜，v9：真实界面与原型 `index.html` 一模一样）**：
  - 起因：Gate 7 修订期真实界面仍是简化版（文字页签 / 简化卡片 / 无对手条 / 旧弹层），与原型 `docs/design/island-harbor/prototype/index.html` 差异明显；本次按原型逐块还原，同时保留 Gate 7 四项修订功能与行动播报弹幕。
  - 图形：新增 `apps/web/src/games/island-core/ui/art.ts`（原型 `art.js` 原样移植为 TS，`@ts-nocheck`，IIFE 导出 `Art`，全部内联 SVG 水彩纸雕图形）；`parts.tsx` 补 `WarnIcon`（原型无 `warn` 图标）；旧 `ui/icons.tsx` 已无引用（保留文件未删）。
  - 样式：`island.css` 由原型 `styles.css` 全量转译（`.isl-screen` 作用域、`@keyframes isl-*`、`.raw{display:contents}`、`> .raw > svg`），Gate 7 新元素样式追加在文件末尾；原型 333 个色值全部收敛到 pack `tokens.color.ui` → `--g-ui-*`（`packages/shared/src/theme.ts` 的 `ThemeTokens.color.ui?` + `tokenToCssVars` 追加循环；`tools/theme-check.ts` 校验 `island_core` pack 的 `tokens.color.ui` 与 33 个根语义键）；`classic_grid` 仍用 `[data-skin="classic_grid"]` 滤镜近似羊皮纸调色。
  - 组件：`parts.tsx`（`Raw / TopBar / TabBar / OppStrip / RoleCards / PlayerList / FarmGrid / CityCells / IslandPanel / CityPanel / GoodsPanel / SupplyBar / CornerLeft / CornerRight / ActionButtons / Dock`）、`dialogs.tsx`（`Sheet` + 9 阶段抽屉 + 5 只读弹层 + `EndConfirm`）、`IslandGameScreen.tsx`（`Danmaku` WAAPI 弹幕、`viaDrawer` 主按钮口径、`sheet-foot` 底栏）、`IslandResultScreen.tsx`（三角旗 + 排名行 + 10 项明细 + 双按钮）全部按原型 DOM 重写；`helpers.ts` 未改。
  - 自检结果（2026-12-22 深夜）：`npm run typecheck` 通过；`npm run vocab:check` 通过（`island.css` 零 `#hex`）；`npm run theme:check` → `cat_patisserie: 1479 KB` / `classic_grid: 1334 KB` / `通过：2 套主题`；`npm run build` 通过（CSS 232.14 kB / JS 590.13 kB，仅 chunk 体积提示）；`npm test` **247/247**；`npm run e2e:island` 全部通过。
  - 走查：无头 Chrome（390×844 @2x，`cat_patisserie` 3 人局）① 主屏 4 页签 + 选角抽屉截图与调色板改造前**逐像素一致**（diff = 0，证明 `--g-ui-*` 收敛无视觉偏差）；② 自动整局（选角→拓荒→市长取/放→建造→工匠→商人→船长→仓储→结算）`errors: none`，各阶段抽屉截图与原型对照一致（建造卡分类徽章改为名称行内胶囊，避免压住卡片边框与「已选」角标；铺子详情分类胶囊改为紧凑行内）；③ 专项截取玩家档案（对手条 / 玩家列表两入口）、铺子详情、甜品岛详情、玩法速览、终局确认弹层（SSR 静态页）均正常；④ 弹幕 / 日志 / 规则 / 结算页与原型一致，结算页保留「再来一局 + 返回大厅」双按钮（功能所需）。

### 8.1 Gate 9 终稿（2026-12-23）

- **最终色板**：
  - 玩法扩展色 `tokens.color.goods`（5×2 值）、`tiles`（6×2 值）、`player` / `playerSoft`（4 座 ×2 值）与 §4.2 逐值一致，无偏差（`theme:check` 校验 `main/soft` 齐全与 4 位玩家色）。
  - 界面调色板 `tokens.color.ui`（v3.4 新增可选槽）：两主题各 **333 键**、同值（原型 `styles.css` 全量色值收敛）：33 个根语义键 `ink / ink-deep / muted / muted-2 / brown / cream / cream-2 / cream-3 / paper / pink / pink-deep / pink-soft / pink-soft2 / accent / accent-deep / yellow-soft / green / green-deep / green-soft / blue / blue-deep / blue-soft / violet / violet-deep / violet-soft / coral / coral-deep / coral-soft / warn / danger / danger-deep / line / line-2`（`theme-check.ts` 的 `ISLAND_UI_REQUIRED_KEYS` 强制齐全）+ 300 个纸雕水彩色族键（`paper-01…` / `rose-03…` 等，`paper-*` / `rose-*` / `cream-*` / `pink-*` / `green-*` / `blue-*` / `violet-*` / `yellow-*` / `coral-*` / `brown-*` 等色族）。`tokenToCssVars` 产出 `--g-ui-<key>`；`island.css` 零 `#hex`，`.isl-screen` 内 `--ink / --cream / --pink …` 为指向 `var(--g-ui-*)` 的别名；`classic_grid` 以 `[data-skin="classic_grid"] { filter: sepia(.5) saturate(.72) brightness(1.02) contrast(.97) }` 近似羊皮纸调色。
- **资产与文案终稿**：每主题 54 个 SVG（`assets/island_core/`：logo 1 + bg 1 + goods 5 + tiles 6 + buildings 23 + roles 7 + ships 3 + misc 8）+ 预览 2 张 `preview/island-screen-{1,2}.png`（取自 Gate 4 原型截图；`classic_grid` 版本经 sepia 处理）+ `classic_grid` 专属封面 `preview/island-cover.svg`（720×960，`pack.brand.preview.cover`）；可选槽 `tablePattern` / `decor` 未生成（界面不读取）。`vocabulary.ui` **211 键**（两主题同键同数；`theme:check` 的 `ISLAND_REQUIRED_UI_KEYS` 与 `e2e:island` 的 `Object.keys(ui).length === 211` 双重校验）；词表 `goods 5 / islandTiles 6 / buildings 23 / roles 7 / terms 23`；`logTemplates` 20 种 + 辅助 key（`log.*` / `reason.*`）。
- **校验结果（2026-12-22 深夜 ～ 2026-12-23 凌晨）**：
  - `npm run theme:check` → `cat_patisserie: 1479 KB` / `classic_grid: 1334 KB` / `通过：2 套主题`（`island_core` 分组校验 vocabulary / 20 日志模板 / `goods`+`tiles` 扩展色 / `tokens.color.ui` 与 33 根语义键 / 54 资产路径前缀 `assets/island_core/` 且文件存在 / 每 gameId 至多一个 `isDefault`）。
  - `npm run vocab:check` → 通过（`apps/web/src/games/island-core/ui/*` 零 `#hex`、零玩法词；主题目录无代码）。
  - `npm run typecheck`、`npm run build` 通过（CSS 232.14 kB / JS 590.13 kB，仅 chunk 体积提示）；`npm test` **247/247**；`npm run e2e:island` **45 项全过**；`check_new_game.mjs --id island_core` **PASS 41 / FAIL 0**。
- **与设计稿 / 原型的偏差（均为有意取舍，已记录）**：
  1. `classic_grid` 的界面调色用 `filter: sepia(...)` 近似羊皮纸，不单独维护第二套 333 键 ui 调色板（两主题 `tokens.color.ui` 同值）；资产图标为两主题各自手写 SVG（配色/纹饰不同），预览图为原型截图经 sepia 处理。
  2. 结算页比原型多「返回大厅」次按钮（平台 `leaveRoom` 所需）；终局确认弹层（`EndConfirm`）为 Gate 7 修订新增、原型无此弹层；行动播报弹幕与原型一致但托管节奏等当前弹幕播完再落子。
  3. 建造卡分类徽章为名称行内胶囊（原型无分类徽章，Gate 7 修订新增后的落位修正）；`parts.tsx` 手写 `WarnIcon`（原型 `art.js` 无 `warn` 图标）；旧 `ui/icons.tsx` 已无引用（保留文件未删）。
  4. 遗留可选项：`ui/icons.tsx` 可清理；`tokens.color.ui` 中两主题同值，未来若做第三主题可只改色族值；`tablePattern` / `decor` 资产槽保留未用。

### 8.2 界面修订 2（2026-12-23 凌晨：玉米产出原因 / 退出按钮 / 倒计时）

- **玉米产出（规则不改，只补原因展示）**：`raw_corn = staffed.plantations[plant_corn]` 本就无需生产建筑；用户看到「有工人驻守却不产玉米」是因为公共储备已被顺时针靠前玩家领完（`got = min(raw, goodsSupply[g])`，同种先到先得；30 局仿真 323 次烘焙阶段与规则公式 0 偏差，20 局中 192/215 次烘焙阶段至少一人被储备拦截）。`types.ts` 的 `GOODS_PRODUCED` 事件新增可选 `blocked?: Partial<Record<GoodId, number>>`（`raw - got`，仅展示/诊断，不写入状态、不改守恒）；`engine.ts` 在 `enterCraftsman` 事件里携带 `blocked`；日志模板 `GOODS_PRODUCED` 末尾追加 `{blocked}`（两主题），`helpers.ts` 的 `formatLog` 用新 key `log.produceBlocked` 生成「（{list} 未能产出：储备已被先手领完）」；无 blocked 时为空串，界面与既有播报不变。
- **退出按钮（恢复）**：`parts.tsx` 顶栏 `.tb-left` 最左新增 `.tb-exit[data-exit]`（圆形按钮，风格同 `.tb-badge` 胶囊；`art.ts` 新增 `back` 图标），点击打开 `ExitSheet`（`dialogs.tsx`，复用平台 `game.exit.title/body/leave`，并按其它玩法一致口径提供 `game.exit.stay`「继续烘焙 / 继续执政」与 `game.exit.auto`「交给猫猫托管 / 交给书记官代管」→ `toggleAuto(true)`）；`IslandGameScreen.tsx` 的 `Panel` 增 `{ kind: 'exit' }`，`onExit` 打开面板。
- **倒计时（恢复可见）**：`parts.tsx` 顶栏 `.timer` 胶囊内由 `<b className="sr">` 改为 `{deadline ? <b className="timer-tx">{clock}</b> : null}`；`island.css` 增 `.timer-tx`（11.5px / 900 / tabular-nums）并对齐既有 `.timer.warn` 警示态；无 `deadline`（非真人回合）不显示数字。其余界面结构、文案、配色、图标均未改动（不新增抽屉内提示块，不改原型版式）。
- **调色板防丢**：`tools/gen-island-assets.mjs` 此前未产出 `tokens.color.ui`，重跑会丢 333 键调色板；现把调色板数据固化在仓库 `tools/island-ui-palette.json`，生成器读取并写入两主题 pack `tokens.color.ui`，并自检 333 键（`theme:check` 校验 33 个根语义键）。
- **界面修订 3（2026-12-23 凌晨，聊天气泡入口）**：顶栏右侧（粉花星徽章之后）恢复 `.tb-chat[data-chat]` 圆形聊天按钮（`art.ts` 新增 `chat` 图标，圆钮质感同 `.tb-exit`，28px），点击经 `openChat` 打开平台 `ChatSheet`（房间聊天：列表 + 输入 + 发送）；不新增 ui key、不改动其它元素。`tools/test/island-ui-markup.test.ts` 补 `data-chat` 断言（10 项）；无头 375×812 走查：入口在屏内可点、可开聊天抽屉、无横向溢出。
- **自检（2026-12-23 凌晨）**：`typecheck` / `theme:check`（`cat_patisserie: 1480 KB` / `classic_grid: 1334 KB`）/ `vocab:check` / `build`（CSS 233.05 kB / JS 591.52 kB）通过；`npm test` **252/252**（island-core 83 条，含 `blocked` 新用例；`tools/test/island-ui-helpers.test.ts` 16 项、`island-ui-markup.test.ts` 9 项：`TopBar` 退出钮与 `timer-tx`、`ExitSheet` 渲染标记、`formatLog` blocked 后缀）；`npm run e2e:island` 全过（211 ui key 断言与 `gate7UiKeys`）；无头走查（`gate8-walk.mjs`，cat_patisserie 2 人 mobile，100 步至结算）`errors: []`、`failedReq: []`、`http4xx: []`，截图确认顶栏左侧圆形返回钮、倒计时数字可见、烘焙抽屉保持原样。
