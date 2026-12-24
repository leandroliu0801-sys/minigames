# island_core 规则与状态机规范（原版《波多黎各》基础版规则）

> 规则版本：**2002 原版基础版**（alea / Rio Grande Games 官方英文规则书 12 页，`qugs.org/rules/r3076.pdf`）+ **官方 Alea 2 人变体**；不含扩充 I/II，不采用社区平衡修订（Factory 7 / University 8 按实体印刷，玉米起手不少拿金币）。来源与核对见 [rules-research-and-rulings.md](./rules-research-and-rulings.md)。
> 人数范围：**2～4 人**（2 人使用官方 Alea 变体：缩减配件、双方轮流选角直到各选 3 个）；单局时长：实体约 15 圈 / 90–150 分钟，移动端线上（含托管）预计 20–40 分钟。
> 主题皮肤：默认 `cat_patisserie`（喵喵甜品屋，玩法皮肤《喵喵庄园》，pack `isDefault: true`）；第二套 `classic_grid`（经典主题，玩法皮肤《新大陆总督》）。**不新建主题**；原型目录名 `island-harbor` 仅作文件夹名。双主题词表与设计规范见 [theme-island.md](../../design/theme-island.md)。
>
> **状态**：Gate 2 四份设计稿（2026-12-21）。本文件是 `packages/games/island-core/` 的唯一规则事实来源；静态数值见 [data-appendix.md](./data-appendix.md)，界面结构见 [ui-wireframes.md](./ui-wireframes.md)。按 Skill 红线，Gate 4 通过前不写任何产品代码。
>
> 全文只使用抽象 ID 与数值，不写主题文案。玩家可见名称由主题包 `vocabulary` 提供。

---

## 0. 玩法代号与命名

| 项 | 值 |
| :--- | :--- |
| 玩法内核 ID | `island_core` |
| kebab | `island-core`（包目录 `packages/games/island-core/`、包名 `@boardgame/island-core`、设计稿目录 `docs/games/island-core/`） |
| 原型 / 概念图目录 | `island-harbor`（`docs/design/island-harbor/`） |
| 主题规范 | `docs/design/theme-island.md` |
| 主题归属 | 加入既有主题 `cat_patisserie`（默认，pack `isDefault: true`）与 `classic_grid`；**不新建主题** |
| 皮肤名 | 喵喵甜品屋 → 《喵喵庄园》；经典主题 → 《新大陆总督》 |
| 抽象 ID 前缀 | 货物 `good_*`（5）、岛屿板块 `plant_*` + `quarry`（6）、建筑 `bld_*`（23）、角色 `role_*`（7） |

### 0.1 抽象 ID 一览（设计稿内部对照）

| 类别 | ID | Gate 1 对照名（仅内部） |
| :--- | :--- | :--- |
| 货物 | `good_corn` / `good_indigo` / `good_sugar` / `good_tobacco` / `good_coffee` | 玉米 0 / 靛蓝 1 / 糖 2 / 烟草 3 / 咖啡 4 |
| 种植园 | `plant_corn` / `plant_indigo` / `plant_sugar` / `plant_tobacco` / `plant_coffee` | 玉米 / 靛蓝 / 糖 / 烟草 / 咖啡 |
| 采石场 | `quarry` | 采石场（独立板块，不是 `plant_*`） |
| 角色 | `role_settler` / `role_mayor` / `role_builder` / `role_craftsman` / `role_trader` / `role_captain` / `role_prospector` | 拓荒者 / 市长 / 建筑师 / 工匠 / 商人 / 船长 / 淘金者 |
| 建筑 | `bld_small_indigo` … `bld_city_hall`（23 种，见 [data-appendix.md](./data-appendix.md) §3） | 见 Gate 1 建筑速查表 |

---

## 1. 范围与设计原则

- **随机性只发生在两处**（全部由注入的 `rngSeed` 派生，可复现）：
  1. 开局把剩余种植园板块洗混成牌堆 `plantationDeck`（`createRng(seed).shuffle`）；
  2. 牌堆耗尽后把弃牌堆洗回新牌堆（`createRng(seed + ':reshuffle:' + k)`，`k = ++reshuffleCount`，裁决 **R31**）。
  除此之外**没有任何随机**：没有骰子、没有暗抽（庄园抽牌堆顶是确定的）、公开行动全部确定。
- **信息可见性**：**只有 VP 筹码/记账分（`players[].vp`）对他人隐藏**（裁决 **R9**）。金币、货物、岛屿板块与驻守、建筑与殖民者、圣胡安殖民者、角色卡与卡上金币、正面种植园行、采石场堆、殖民者船/储备、贸易站、货船、货物/建筑储备全部公开；`getPlayerView` 对他人只把 `vp` 置 `null`，终局（`GAME_OVER`）与结算后全部公开。种植园牌堆 / 弃牌堆只公开张数。
- **平台原则**：规则包只处理抽象 ID 与数值；不改 `engine-core` 语义；`meta.minPlayers = 2`、`maxPlayers = 4`、`configOptions.turnTimeoutSeconds = [60,120,180,300]`、`defaultConfig.turnTimeoutSeconds = 120` 与既有三款一致，**平台核心零改动**。每次决策点 `TurnInfo.activePlayerIds` 恒为单元素（`GAME_OVER` 为空），超时托管与 `botResolve` 直接沿用。
- **单活跃玩家模型**：7 个角色的行动、全部子步骤都拆成「同一时刻只有一名玩家做一次决策」，无同时决策。自动结算（补正面行、市长补船、船长清船、圈末发金币、终局排名）都在**同一 `applyAction` 内**完成并推进到下一个决策点后才返回（裁决 **R33**）。
- **城池不做格位几何**：岛屿 12 格与城市 12 格只记数量（`islandFilled` / `citySpacesUsed`）；规则书明确允许在城内移动建筑让位、岛上落点无意义（裁决 **R10/R15**）。

---

## 2. 配件、人数变体与 setup

### 2.1 配件清单

| 配件 | 数量（实体全量） | 抽象表示 | 说明 |
| :--- | :---: | :--- | :--- |
| 岛屿板块 | 58（8 采石场 + 50 种植园） | `plant_corn/indigo/sugar/tobacco/coffee` + `quarry` | 种植园：玉米 10 / 靛蓝 12 / 糖 11 / 烟草 9 / 咖啡 8；采石场 8 |
| 货物木桶 | 50 | `good_corn..good_coffee` | 玉米 10 / 靛蓝 11 / 糖 11 / 烟草 9 / 咖啡 9 |
| 建筑 | 49 | 23 种 `bld_*` | 生产 20（6 种）+ 小型紫 24（12 种 ×2）+ 大型紫 5（5 种 ×1） |
| VP 筹码 | 122 点（32×1 + 18×5） | `vpPool` / `player.vp` | 2 人 65 / 3 人 75 / 4 人 100 点子集 |
| 金币 | 86（46×1 + 8×5） | `player.doubloons` | 银行无限兑换，不建模库存 |
| 殖民者 | 100 | `colonistSupply` / `colonistShip` / 玩家 `staffed` + `sanJuan` | 2 人 40+2 / 3 人 55+3 / 4 人 75+4 |
| 角色卡 | 8（6 角色 + 2 张 Prospector） | `roles: Record<RoleId, RoleCardState>` | 2/3/4 人分别使用 7/6/7 张（见 2.2） |
| 货船 | 5 艘（容量 4/5/6/7/8） | `ships: CargoShipState[]` | 2 人用 2 艘（4、6）；3 人 3 艘（4、5、6）；4 人 3 艘（5、6、7） |
| 贸易站 | 1（4 格） | `tradingHouse: GoodId[]` | 满 4 桶阶段末清空回储备 |
| 殖民者船 | 1（无容量上限） | `colonistShip: number` | 初始 = 人数；市长阶段末补充 |
| 玩家版图 | 每人 1（12 岛格 + 12 城格 + 风车 + 圣胡安） | `island` / `citySpacesUsed` / `goods` / `sanJuan` | 风车存放金币与货物 |

### 2.2 人数变体表（`PLAYER_COUNT_RULES`）

| 项 | **2 人（官方 Alea 变体）** | **3 人** | **4 人** |
| :--- | :---: | :---: | :---: |
| 起始金币（每人） | 3 | 2 | 3 |
| 起始种植园（按座位 0 起顺时针） | 靛蓝、玉米 | 靛蓝、靛蓝、玉米 | 靛蓝、靛蓝、玉米、玉米 |
| 面朝上种植园行（初始 = 人数+1） | 3 | 4 | 5 |
| 采石场堆（全部面朝上） | 5 | 8 | 8 |
| 种植园总数（玉米/靛蓝/糖/烟草/咖啡） | 7 / 9 / 8 / 6 / 5 = 35 | 10 / 12 / 11 / 9 / 8 = 50 | 同 3 人（50） |
| 货物储备（玉米/靛蓝/糖/烟草/咖啡） | 8 / 9 / 9 / 7 / 7 = 40 | 10 / 11 / 11 / 9 / 9 = 50 | 同 3 人（50） |
| 生产建筑库存 | 每种 2（共 12） | 小靛蓝 4 / 小糖 4 / 靛蓝 3 / 糖 3 / 烟草 3 / 咖啡 3（共 20） | 同 3 人（20） |
| 小型紫建筑库存 | 每种 1（共 12） | 每种 2（共 24） | 同 3 人（24） |
| 大型紫建筑库存 | 每种 1（共 5） | 每种 1（共 5） | 同（5） |
| 建筑库存合计 | **29** | **49** | **49** |
| 角色卡在玩张数 | 7（含 1 张 Prospector） | 6（不含 Prospector） | 7（含 1 张 Prospector） |
| 每人每圈选角配额 `roleQuota` | **3** | 1 | 1 |
| 一圈未选角色卡数（各 +1 金币） | 1 | 3 | 3 |
| 货船容量 | **[4, 6]**（2 艘） | [4, 5, 6] | [5, 6, 7] |
| 殖民者储备 `colonistSupply` | 40 | 55 | 75 |
| 殖民者船初始人数 | 2 | 3 | 4 |
| VP 筹码池 `vpPool` | 65 | 75 | 100 |
| 起始总督 | 座位 0 | 座位 0 | 座位 0 |

> 5 人规则（全 8 张角色、6/7/8 货船、95 殖民者、122 VP）**不在本作范围**，只在 Gate 1 配件表留档；`meta.maxPlayers = 4`，`PLAYER_COUNT_RULES` 仅 2/3/4 三行。
> 2 人变体**移出游戏**的配件（不进牌堆/储备）：种植园每种 3 块（共 15）+ 采石场 3 块（共 3）；货物每种 2 桶（共 10）；生产建筑每种少 2 座（共 8）；小型紫每种少 1 座（共 12）；VP 筹码自 122 中只取 65；殖民者 100 中只取 42 枚（40 储备 + 2 船）；货船只用 4 格与 6 格两艘。
> 2 人若日后要换 Craftsman Angst（各选 3/2），只需把 `roleQuota` 由单值改为座次配额表 `{ 1: 3, 2: 2 }`；本作默认**官方 Alea（各 3）**（裁决 **R3/R28**）。

### 2.3 setup 步骤（编号步骤，可直接翻成代码）

`setup(ctx)`，`n = ctx.players.length`（2..4），`rules = PLAYER_COUNT_RULES[n]`，`rng = createRng(ctx.rngSeed)`：

1. **玩家**：按 `seat` 升序建立 `IslandPlayerState`：`doubloons = rules.startDoubloons`，`vp = 0`，`buildings = []`，`citySpacesUsed = 0`，`sanJuan = 0`，`goods` 全 0，`island.plantations` 全 0、`island.quarries = 0`，`staffed.*` 全 0。
2. **起始种植园**：按座位 `i` 取 `rules.startingPlantations[i]`（`['plant_indigo','plant_corn']` / `['plant_indigo','plant_indigo','plant_corn']` / `['plant_indigo','plant_indigo','plant_corn','plant_corn']`），`island.plantations[tile] += 1`。起始种植园无殖民者。
3. **种植园牌堆**：把 `rules.plantationCounts` 去掉已发出的起始种植园后的剩余板块组成数组，`rng.shuffle` 后作为 `plantationDeck`（**index 0 为牌堆顶**）；`plantationDiscard = []`，`reshuffleCount = 0`。（原版「混入 5 叠背面牌堆」等价为单一牌堆，见裁决 **R31** 与 `data-appendix` §2。）
4. **正面种植园行**：从牌堆顶依次取 `rules.faceupCount = n + 1` 张放入 `faceup`（从左到右，index 0 为最先翻出的牌）。
5. **公共储备**：`quarrySupply = rules.quarryCount`；`goodsSupply = { ...rules.goodsSupply }`；`buildingSupply = { ...rules.buildingSupply }`（库存见 `data-appendix` §3）。
6. **殖民者与 VP**：`colonistSupply = rules.colonistSupply`；`colonistShip = n`；`vpPool = rules.vpPool`。
7. **货船与贸易站**：`ships = rules.shipCapacities.map(capacity => ({ capacity, kind: null, count: 0 }))`；`tradingHouse = []`。
8. **角色卡**：`roles` 为全部 7 个 `RoleId` 建立 `{ doubloons: 0, selectedBy: null }`；`rolesInPlay()` 取 `rules.roleTypesInPlay`（2 人：6 个非 Prospector + 1 张 Prospector；3 人：仅 6 个非 Prospector；4 人：6 个 + Prospector）。角色卡初始无金币。
9. **回合指针**：`governorSeat = 0`；`round = 1`；`selectorCursorSeat = 0`；`picksThisRound = {}`（每名玩家 0）；`activeSeat = 0`；`phase = 'ROLE_SELECT'`；`currentRole = null`；`roleState = null`；`endTriggered = false`；`endReasons = []`；`actionSeq = 0`（每个有效动作 +1，界面用作决策点 key，裁决 **R33**）。
10. **事件**：`ROUND_START { round: 1, governorId: players[0].id }`（setup 本身不发事件，首条动作后由运行时附带；若需要可在 setup 返回状态后由首个 `SELECT_ROLE` 事件承载）。

**配置（`IslandConfig`）**：`{ turnTimeoutSeconds: 60 | 120 | 180 | 300 }`，默认 `120`；`normalizeConfig(raw)`：非上述四值回落 `120`，非对象回落默认（裁决 **R27**）。

---

## 3. 阶段状态机

```mermaid
stateDiagram-v2
    [*] --> ROLE_SELECT
    ROLE_SELECT --> SETTLER_HACIENDA: SELECT_ROLE(settler) 且当前行动者可用庄园
    ROLE_SELECT --> SETTLER_PICK: SELECT_ROLE(settler) 且无需庄园决策
    SETTLER_HACIENDA --> SETTLER_PICK: SETTLER_HACIENDA（未占满岛格）
    SETTLER_HACIENDA --> SETTLER_PICK: 下一位（跳过或进入取牌）
    SETTLER_PICK --> SETTLER_HACIENDA: 下一位可用庄园
    SETTLER_PICK --> SETTLER_PICK: 下一位仍需取牌决策
    SETTLER_PICK --> ROLE_SELECT: 全员行动完 → 补正面行 → 角色阶段结束
    ROLE_SELECT --> MAYOR_TAKE: SELECT_ROLE(mayor)
    MAYOR_TAKE --> MAYOR_TAKE: 下一位取船 / 继续 1 名
    MAYOR_TAKE --> MAYOR_PLACE: 船空或未放弃者取完
    MAYOR_PLACE --> MAYOR_PLACE: 下一位需安置（0 < 殖民者 < 圈数）
    MAYOR_PLACE --> ROLE_SELECT: 全员安置 → 补殖民者船 → 角色阶段结束
    ROLE_SELECT --> BUILDER: SELECT_ROLE(builder)
    BUILDER --> BUILDER: 下一位可建玩家
    BUILDER --> ROLE_SELECT: 全员有建/无建可做 → 角色阶段结束
    ROLE_SELECT --> CRAFTSMAN: SELECT_ROLE(craftsman) 且选角者可领额外货
    ROLE_SELECT --> ROLE_SELECT: SELECT_ROLE(craftsman) 产出后无额外货可领（自动结束）
    CRAFTSMAN --> ROLE_SELECT: CRAFTSMAN_EXTRA → 角色阶段结束
    ROLE_SELECT --> TRADER: SELECT_ROLE(trader)
    TRADER --> TRADER: 下一位可卖玩家
    TRADER --> ROLE_SELECT: 全员已售/放弃 或 贸易站满（阶段末 4 桶清空）
    ROLE_SELECT --> CAPTAIN: SELECT_ROLE(captain)
    CAPTAIN --> CAPTAIN: 下一位存在合法装货动作的玩家（可多次轮到同一人）
    CAPTAIN --> CAPTAIN_STORE: 整圈无人有合法装货动作
    CAPTAIN_STORE --> CAPTAIN_STORE: 下一位需仓储玩家（不能全部保留）
    CAPTAIN_STORE --> ROLE_SELECT: 全员仓储完 → 清空满船 → 角色阶段结束
    ROLE_SELECT --> ROLE_SELECT: Prospector 无行动 → 下一选角者；或圈末（未终局）→ 下一圈 ROLE_SELECT
    ROLE_SELECT --> GAME_OVER: 圈末且 endTriggered
    GAME_OVER --> [*]
```

### 3.1 阶段速查

| `phase` | 中文含义（仅文档） | 活跃玩家（`activeSeat`） | 进入条件 | 退出条件 | 默认页签 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ROLE_SELECT` | 选角（选角色卡） | 当前选角者 | 开局 / 每个角色阶段结束 / 新一圈 | 本轮所有玩家选满配额 → 圈末 | `tab_players` |
| `SETTLER_HACIENDA` | 庄园盲抽（可选） | 当前拓荒者行动玩家 | 轮到有被占庄园、岛未满、牌堆非空的玩家 | `SETTLER_HACIENDA` 动作 → `SETTLER_PICK`（岛已满则直接下一位） | `tab_island` |
| `SETTLER_PICK` | 选取 1 块岛屿板块/采石场 | 当前拓荒者行动玩家 | 轮到玩家且存在可选板块 | `SETTLER_PICK` 动作 → 下一位或阶段结束补正面行 | `tab_island` |
| `MAYOR_TAKE` | 从殖民者船取 1 名（可放弃） | 当前取船玩家 | `SELECT_ROLE(mayor)` 特权结算后 | 船空或全员已放弃/取过 | `tab_island` |
| `MAYOR_PLACE` | 重新安置自己全部殖民者 | 当前安置玩家（仅 0 < T < C 时需要决策） | 取船结束，逐人安置 | 全员安置完 → 补船 | `tab_island` |
| `BUILDER` | 建造 1 栋建筑（可放弃） | 当前建造玩家（无可建建筑则自动跳过） | `SELECT_ROLE(builder)` | 全员轮完 | `tab_city` |
| `CRAFTSMAN` | 选角者领取额外 1 桶（可选） | 选角者 | 全部玩家产出自动结算后存在可领货物 | `CRAFTSMAN_EXTRA` | `tab_goods` |
| `TRADER` | 向贸易站卖 1 桶（可放弃） | 当前可卖玩家 | `SELECT_ROLE(trader)` | 全员轮完或贸易站满 4 | `tab_goods` |
| `CAPTAIN` | 装货（每次必装 1 种） | 当前存在合法装货动作的玩家 | `SELECT_ROLE(captain)` 且有人可装 | 整圈无人有合法动作 | `tab_goods` |
| `CAPTAIN_STORE` | 船长阶段末仓储（退回多余货物） | 当前不能全部保留的玩家 | 装货结束，存在需决策的玩家 | 全员处理完 → 清空满船 | `tab_goods` |
| `GAME_OVER` | 结算 | —（`activePlayerIds = []`） | 圈末且 `endTriggered` | — | 结算遮罩 |

> **角色阶段完成后回到 `ROLE_SELECT`**：若本轮仍有玩家未达配额（2 人局必然多次），选角指针已指向下一位；若全员已达配额，则在同一 `applyAction` 内执行圈末（未选角色各 +1 金币 → 角色归位 → 总督左移 → 判终局 / 开新圈），不产生额外决策点。

---

## 4. 各阶段细则

### 4.0 `ROLE_SELECT`：选角与圈末

**选角循环**

- 选角指针 `selectorCursorSeat` 从总督座位起，按顺时针在玩家间轮转；每名玩家本圈最多选 `roleQuota(n)` 张（2 人 3 张、3/4 人 1 张），已选满配额的玩家被跳过；当所有玩家都选满 → 圈末（`finishRound`）。
- 轮到者**必须**从「在玩且本圈未被选走」的角色卡中选 1 张（`selectedBy === null`）。
- 可用动作：`SELECT_ROLE { role: RoleId }`
  - 校验：`phase === 'ROLE_SELECT'`；行动者 === `players[selectorCursorSeat]`；`role ∈ rolesInPlay(n)`；`roles[role].selectedBy === null`。
  - 效果：`taken = roles[role].doubloons + (role === 'role_prospector' ? 1 : 0)`；`player.doubloons += taken`；`roles[role].doubloons = 0`；`roles[role].selectedBy = player.id`；`picksThisRound[player.id] += 1`；事件 `ROLE_SELECTED { actorId, role, doubloonsTaken: taken }`。
  - 若 `role === 'role_prospector'`：**无行动阶段**（R8：选角者拿走卡上全部金币 + 从银行取 1 金币，已含在上式 `taken`），直接推进到下一选角者或圈末。
  - 其它角色：按 4.1–4.6 建立 `roleState` 并进入对应阶段；若该阶段开局即无任何决策（如全员自动跳过、工匠无额外货可领、船长无人可装且无人需仓储），在**同一 `applyAction` 内**自动跑完并继续推进（裁决 **R33**）。

**圈末 `finishRound(state, events)`（全自动，不产生决策点）**

1. 对每个 `role ∈ rolesInPlay(n)` 且 `selectedBy === null` 的角色卡：`doubloons += 1`。已选走的卡在选中时已把金币拿走（`doubloons === 0`）。
2. 记录 `unselected: RoleId[]`；所有角色卡 `selectedBy = null`（未选卡保留累计金币，已选卡金币为 0 归位）。
3. `governorSeat = (governorSeat + 1) % n`；`selectorCursorSeat = governorSeat`；`picksThisRound = {}`。
4. 事件 `ROUND_ENDED { round, nextGovernorId, unselected }`。
5. 若 `endTriggered === true`：计算排名（4.7），`phase = 'GAME_OVER'`，`activeSeat = null`，`currentRole = null`，`roleState = null`，写入 `rankings`，事件 `GAME_OVER { rankings }`。
6. 否则：`round += 1`，`phase = 'ROLE_SELECT'`，`activeSeat = governorSeat`，`currentRole = null`，`roleState = null`，事件 `ROUND_START { round, governorId }`。

**细节点**

- 选角指针每选完 1 张卡就按顺时针移向**下一位仍有剩余配额的玩家**（2 人局顺序为 总督、对手、总督、对手、总督、对手，选完即各 3 张，裁决 **R28**）。
- 角色卡金币在选中瞬间立即拿走，与是否放弃行动/特权无关（裁决 **R8**）。
- 行动/特权**可选**（船长装货除外）：拓荒者可放弃取牌、市长取船可放弃（R12/R34）、建筑师可放弃建造、工匠可放弃额外 1 桶、商人可放弃卖货；船长阶段存在合法装货动作时**必须**选一个执行。

### 4.1 拓荒者：`SETTLER_HACIENDA` / `SETTLER_PICK`

玩家顺序：选角者（chooser）起顺时针，每人 1 次；`SettlerState = { chooserId, chooserSeat, actorIndex, step }`，当前行动玩家座位 = `(chooserSeat + actorIndex) % n`。

**进入每位玩家的回合 `advanceSettler(state, events)`（循环）**

```text
# 进入 settler 阶段：roleState.step = 'hacienda'，actorIndex = 0
while actorIndex < n:
  p = player at seat (chooserSeat + actorIndex) % n
  if islandFilled(p) == 12:            # 岛格已满：不能取任何板块（含庄园）
    actorIndex += 1; step = 'hacienda'; continue
  if step == 'hacienda':
    if hasStaffed(p, bld_hacienda) 且 plantationDeck.length > 0:
        phase = SETTLER_HACIENDA; active = p; return   # 决策：SETTLER_HACIENDA
    step = 'pick'
  if hasAnySettlerPick(p):             # 正面行有牌，或可取的采石场（选角者 / 有被占简陋小屋）
    phase = SETTLER_PICK; active = p; return
  # 无任何可取的板块（正面行为空且无采石场可取）：自动跳过
  actorIndex += 1; step = 'hacienda'
# 全员完成：
finishSettler(state, events)
```

**A. `SETTLER_HACIENDA`（可选，仅一次/玩家/阶段）**

- 可用动作：`SETTLER_HACIENDA { draw: boolean }`
  - 校验：`phase === 'SETTLER_HACIENDA'`；行动者 === 当前玩家；该玩家有被占 `bld_hacienda`（至少 1 名殖民者）；`plantationDeck.length > 0`；`islandFilled < 12`。
  - `draw === false`：直接进入该玩家的取牌步骤（`step = 'pick'`，再跑 `advanceSettler`）。
  - `draw === true`：取 `tile = plantationDeck.shift()`（牌堆顶，此时必非空）；**立即**放到该玩家岛上：`island.plantations[tile] += 1`（不可弃、不能改采石场、**不触发 Hospice**，裁决 **R11**）；事件 `HACIENDA_TILE { actorId, tile }`。随后 `step = 'pick'`，继续 `advanceSettler`：若此时 `islandFilled === 12`，该玩家本次正常取牌被自动跳过（`advanceSettler` 的满格分支），直接轮到下一位。
- 说明：庄园抽到的是背面牌堆顶的**种植园**（牌堆只含 5 种种植园，不含采石场）；抽完立刻入岛，不看清种类选择；选角者若同时有被占庄园与被占简陋小屋，"也只有一个采石场额度"（庄园抽牌 + 正常行动仍只取 1 块采石场，见下）。

**B. `SETTLER_PICK`（正常取 1 块，或放弃）**

- 可用动作：`SETTLER_PICK { tile: PlantationId | 'quarry' | null }`（`null` = 放弃）
  - 校验：`phase === 'SETTLER_PICK'`；行动者 === 当前玩家；`islandFilled < 12`。
  - `tile === null`：放弃，结束本玩家回合。
  - `tile === 'quarry'`：要求 `quarrySupply > 0`，且（行动者是选角者 **或** 该玩家有被占 `bld_construction_hut`）；效果 `quarrySupply -= 1`，`island.quarries += 1`；事件 `TILE_TAKEN { actorId, tile: 'quarry', source: 'quarry' }`。
  - `tile` 为 `PlantationId`：要求 `faceup` 中存在该类型（移除其中 1 张）；效果 `island.plantations[tile] += 1`；事件 `TILE_TAKEN { actorId, tile, source: 'faceup' }`。
  - 不论取哪块（非放弃），若该玩家有被占 `bld_hospice`：**立即**从殖民者储备取 1 名（储备为 0 则从殖民者船取 1 名；两者都空则作罢）直接放到**刚放的这块**上：`staffed.plantations[tile] += 1` 或 `staffed.quarries += 1`；事件 `COLONIST_PLACED { actorId, where, id, from, reason: 'hospice' }`（裁决 **R11/R32**）。
  - 结束后：`actorIndex += 1`，`step = 'hacienda'`，继续 `advanceSettler`。
- 说明：
  - 每名玩家每阶段恰好 1 次取牌机会；非选角者**不能**取采石场，除非有被占简陋小屋（且采石场堆非空）。
  - 选角者不能既拿采石场又拿种植园；有被占简陋小屋的选角者同样只能取 1 块采石场（"may only take one quarry"）。
  - 岛屿板块放下后不可移除、位置无意义；`island.plantations`/`island.quarries` 只增不减。

**C. `finishSettler`（阶段收尾，全自动）**

1. 未取的正面牌放入弃牌堆：`plantationDiscard.push(...faceup)`；`faceup = []`；记录 `discarded`。
2. `drawPlantTiles(state, n + 1)`（见 4.8）：逐张尝试从牌堆顶补入 `faceup`；牌堆空且弃牌堆非空 → 洗回（`reshuffleCount += 1`，`createRng(seed + ':reshuffle:' + reshuffleCount)`）后继续；牌堆与弃牌堆都空 → 停止（正面行可少于 `n + 1` 张甚至为空）。
3. 事件 `TILES_REPLENISHED { discarded, drawn }`。
4. 角色阶段结束 → `afterRolePhase(state, events)`（推进到下一选角者 / 圈末）。

> 补牌顺序细节：先画完牌堆剩余，再洗弃牌堆；**本阶段未取的牌已进入弃牌堆**，可在同一次补牌中被洗回（规则书 THE SETTLER Notes 第 2 条）。

### 4.2 市长：`MAYOR_TAKE` / `MAYOR_PLACE`

**进入市长阶段（`SELECT_ROLE(mayor)` 内）**

- 选角者特权：若 `colonistSupply > 0`：`colonistSupply -= 1`，`chooser.sanJuan += 1`（先进入选角者的待安置池），事件 `COLONIST_TAKEN { actorId: chooserId, from: 'supply', reason: 'privilege' }`。储备为 0 时无特权（R13）。
- 初始化 `MayorState = { chooserId, chooserSeat, stage: 'take', takeCursorSeat: chooserSeat, passed: [], placeIndex: 0 }`。
- 进入 `advanceMayorTake`：
  ```text
  loop:
    if colonistShip == 0: break → 进入安置阶段
    从 takeCursorSeat 起顺时针找第一位不在 passed 的玩家（至多找 n 位）
    if 全部玩家都在 passed: break → 进入安置阶段
    phase = MAYOR_TAKE; active = 该玩家; takeCursorSeat = 该座位; return
  advanceMayorPlace(state, events)
  ```

**A. `MAYOR_TAKE`（从殖民者船取 1 名，可放弃）**

- 可用动作：`MAYOR_TAKE { take: boolean }`
  - 校验：`phase === 'MAYOR_TAKE'`；行动者 === 当前取船玩家；`colonistShip > 0`。
  - `take === true`：`colonistShip -= 1`；`player.sanJuan += 1`；事件 `COLONIST_TAKEN { actorId, from: 'ship', reason: 'ship' }`；`takeCursorSeat = (行动者座位 + 1) % n`。
  - `take === false`：`passed.push(player.id)`；`takeCursorSeat = (行动者座位 + 1) % n`；本阶段不再轮到该玩家取船（不可回头）。
  - 随后 `advanceMayorTake`（船空 / 全员已放弃 → 进入安置；否则下一位未放弃玩家）。
- 说明（裁决 **R12 / R34**）：未放弃的任何玩家每轮到自己都取 1 名；若船未空而所有玩家都已放弃，**剩余殖民者留在船上**；选角者取船顺序从自己开始顺时针；每人每次取船是独立决策点（`activePlayerIds` 单元素）。

**B. `advanceMayorPlace(state, events)`（逐人安置，循环）**

按选角者起顺时针（`placeIndex = 0..n-1`）逐人处理；对玩家 `p` 记：

- `T = totalColonists(p) = Σ staffed.plantations + staffed.quarries + Σ buildings[].colonists + sanJuan`（全部殖民者：已驻守 + 圣胡安/待安置池）
- `C = totalCircles(p) = islandFilled(p) + Σ capacity(ownedBuilding)`（岛上每块 1 圈 + 每栋建筑殖民者圈数）
- `P = min(T, C)`（本阶段该玩家必须放在版图上的总数）

处理规则：

- `T === 0` 或 `C === 0` 或 `T >= C`：**自动安置**，不需要决策：
  - `T >= C`：全部圈填满（`staffed.plantations[t] = island.plantations[t]`、`staffed.quarries = island.quarries`、每栋 `buildings[i].colonists = capacity(id)`），`sanJuan = T - C`；
  - `T === 0`：全部 0；
  - `C === 0`（且 T > 0）：全部进 `sanJuan = T`。
  - 自动安置也发事件 `COLONISTS_PLACED { actorId, placed: P, sanJuan }`（仅当状态实际变化或跨过该玩家时统一发；实现上逐人发一次）。
- `0 < T < C`：需要决策 → `phase = MAYOR_PLACE`，`active = p`，`placeIndex` 指向该玩家，等待 `MAYOR_PLACE`。
- 全部玩家处理完 → `finishMayor(state, events)`。

**C. `MAYOR_PLACE`（重新分配自己全部殖民者）**

- 可用动作：`MAYOR_PLACE { plantations?: Partial<Record<PlantationId, number>>; quarries?: number; buildings?: Partial<Record<BuildingId, number>> }`
  - 校验（任一不满足 → `valid:false`，状态不变）：
    1. `phase === 'MAYOR_PLACE'`；行动者 === 当前安置玩家；
    2. 所有出现的 ID 合法；值均为非负整数；
    3. 每种种植园 `0 ≤ staffed[t] ≤ island.plantations[t]`；`0 ≤ staffedQuarries ≤ island.quarries`；
    4. 建筑：只能为自己**已拥有**的建筑指定殖民者数；`0 ≤ c ≤ capacity(b)`；未列出的建筑按 0 计（拥有但未列出的建筑必须显式允许为 0）；不属于自己的建筑 ID 若出现且 >0 → 非法；
    5. `P' = Σ plantations 值 + quarries + Σ buildings 值` 必须等于 `min(T, C)`（即「有空圈必须填满，尽量填满；只有放不下才进圣胡安」）；
    6. 允许重排：新分配可以与旧 `staffed` / 旧 `buildings[].colonists` 完全不同（这就是规则书允许的"移动之前放下的殖民者"）。
  - 效果：把 `staffed.plantations`、`staffed.quarries`、各 `buildings[].colonists` 设为上述分配；`sanJuan = T - P'`；事件 `COLONISTS_PLACED { actorId, placed: P', sanJuan }`。`placeIndex += 1`，继续 `advanceMayorPlace`。
- **提示**：`hints.mayor.suggested` 给出确定性建议分配（算法 6.3），界面「按建议分配」与 `getValidActions` 的兜底动作都使用它。

**D. `finishMayor`（补船与终局①，全自动）**

1. `emptyBuildingCircles = Σ_{p} Σ_{b ∈ p.buildings} (capacity(b) - b.colonists)`（**只算建筑**上的空圈，不算种植园/采石场，裁决 **R13**）。
2. `need = Math.max(n, emptyBuildingCircles)`。
3. 若 `colonistSupply < need`：
   - `endTriggered = true`，`endReasons.push('colonists')`（终局①：圈末结算）；
   - `added = colonistSupply`；`colonistShip += added`；`colonistSupply = 0`（把储备剩余殖民者全部放上船）；事件 `COLONIST_SHIP_REFILLED { need, added, shortfall: true }`。
4. 否则：`colonistShip += need`；`colonistSupply -= need`；事件 `COLONIST_SHIP_REFILLED { need, added: need, shortfall: false }`。
5. 角色阶段结束 → `afterRolePhase`。

> 补船为「**加入 `need` 名到船上**」（若 R34 情形船上尚有剩余殖民者，则叠加）。2/3/4 人局的 `need` 最小为 2/3/4。

### 4.3 建筑师：`BUILDER`

- 进入：`SELECT_ROLE(builder)` → `BuilderState = { chooserId, chooserSeat, actorIndex: 0 }`，`phase = 'BUILDER'`；`advanceBuilder(state, events)` 循环找下一位**存在可建建筑**的玩家：
  ```text
  while actorIndex < n:
    p = seat (chooserSeat + actorIndex) % n
    if buildableList(state, p) 非空:  phase = BUILDER; active = p; return
    actorIndex += 1
  afterRolePhase(state, events)
  ```
  （没有任何可建建筑时该玩家自动跳过、不产生决策点；主动放弃仍可通过 `BUILDER_PASS` 实现。）
- 可用动作：
  - `BUILDER_BUILD { buildingId: BuildingId }`
  - `BUILDER_PASS {}`
- 校验（`BUILDER_BUILD`）：
  1. `phase === 'BUILDER'`；行动者 === 当前行动玩家；
  2. `buildingId` 合法；`buildingSupply[buildingId] > 0`；该玩家未拥有同种建筑（每种至多 1 栋，R24）；
  3. `freeSpaces = 12 - citySpacesUsed`；小建筑（`spaces = 1`）要求 `freeSpaces ≥ 1`，大型紫建筑（`spaces = 2`）要求 `freeSpaces ≥ 2`（R15：不做格位几何，等价于总能在城内移动让位）；
  4. `cost = buildCost(player, buildingId, player.id === chooserId)`（6.1）必须 `≤ player.doubloons`。
- 效果：
  - `player.doubloons -= cost`；`buildingSupply[buildingId] -= 1`；
  - `player.buildings.push({ id: buildingId, colonists: 0 })`；`player.citySpacesUsed += spaces(buildingId)`；
  - 事件 `BUILDING_BUILT { actorId, buildingId, paid: cost, quarryDiscount, privilegeDiscount }`；
  - **大学**（裁决 **R32**）：若该玩家有被占 `bld_university`：从殖民者储备取 1 名（储备 0 则从殖民者船取 1 名；都空则无），**直接放到刚建的建筑上**（`colonists = 1`，多圈建筑也只 1 名）；事件 `COLONIST_PLACED { actorId, where: 'building', id: buildingId, from, reason: 'university' }`；
  - **终局②**（R15）：若 `citySpacesUsed === 12` → `endTriggered = true`，`endReasons.push('city12')`（本圈走完后在圈末结算）。
- `BUILDER_PASS`：校验同上行动者；无效果，仅结束本玩家回合。
- 结算后：`actorIndex += 1`，`advanceBuilder`。
- 说明：
  - 选角者的 1 金币减免**只在真正建造时生效**；选择放弃（或没建）不得 1 金币（R8/R14）。
  - 采石场折扣：`min(被占采石场数, 列上限)`；列上限为 1/2/3/4（第 1/2/3/4 列），先减采石场折扣再减建筑师特权，下限 0（6.1、R14）。
  - 每名玩家每圈至多建 1 栋；每栋建成后不可移除、不可改种类（R24）。

### 4.4 工匠：`CRAFTSMAN`

- 进入：`SELECT_ROLE(craftsman)` 时**立即**按选角者起顺时针为**每一名玩家**自动结算产出（顺序执行，先到先得，受货物储备限制），全部在 `SELECT_ROLE` 的 `applyAction` 内完成；然后判断选角者额外 1 桶特权是否需要决策。
- 产出公式（对玩家 `p`、货物 `g`，裁决 **R16**）：
  - `raw_corn = staffed.plantations[plant_corn]`（玉米无需生产建筑）；
  - 对 `indigo / sugar / tobacco / coffee`：`raw_g = min(staffed.plantations[plant_g], occupiedCircles(对应生产建筑))`，其中 `occupiedCircles(bld)` = 该玩家拥有该建筑时的 `buildings[].colonists`，未拥有则 0；
  - `got = min(raw_g, goodsSupply[g])`；`goodsSupply[g] -= got`；`p.goods[g] += got`。
- 依次处理完所有玩家后，对每名玩家 `p`：
  - 事件 `GOODS_PRODUCED { actorId: p.id, produced: gotByGood, factoryIncome, blocked? }`；`blocked`（可选，仅展示/诊断）：`raw[g] > got[g]` 的货物及未产出数量 `raw - got`（储备已被前序玩家领完），不写入状态、不影响结算与守恒；
  - **工厂**（R16/R32）：若 `p` 有被占 `bld_factory`：`kinds = |{ g : got[g] > 0 }|`，`factoryIncome = FACTORY_INCOME[kinds]`（`[0,0,1,2,3,5][kinds]`），`p.doubloons += factoryIncome`（只看本次实际产出的种类数，不看桶数；未产出 0）。
- 记录 `CraftsmanState = { chooserId, chooserSeat, produced: Record<playerId, Record<GoodId, number>>, totals: Record<playerId, number>, raws: Record<playerId, Record<GoodId, number>> }`。
- **选角者特权（最后结算）**：
  - `privilegeOptions = { g : raws[chooser][g] ≥ 1 且 goodsSupply[g] > 0 }`；
  - 若 `totals[chooser] ≥ 1` 且 `privilegeOptions` 非空 → `phase = 'CRAFTSMAN'`，`active = chooserId`，等待 `CRAFTSMAN_EXTRA`；
  - 否则自动结束本角色阶段（`afterRolePhase`），不产生决策点。
- 动作：`CRAFTSMAN_EXTRA { good: GoodId | null }`（`null` = 放弃）
  - 校验：`phase === 'CRAFTSMAN'`；行动者 === chooser；`good === null` 或（`raws[chooser][good] ≥ 1 && goodsSupply[good] > 0`）。
  - 效果：`good !== null` → `goodsSupply[good] -= 1`，`chooser.goods[good] += 1`，事件 `EXTRA_GOOD_TAKEN { actorId: chooserId, good }`；随后 `afterRolePhase`。
- 说明：产出结算没有玩家决策；非选角者不会进入 `CRAFTSMAN` 阶段。

### 4.5 商人：`TRADER`

- 进入：`SELECT_ROLE(trader)` → `TraderState = { chooserId, chooserSeat, actorIndex: 0 }`；`advanceTrader(state, events)` 从选角者起顺时针逐人给 1 次卖出机会；**没有合法可卖货物的玩家被自动跳过**（他们只能放弃，不产生决策点）；若追踪完所有人或贸易站已满 → `finishTrader`。
- 合法卖出条件（对玩家 `p`、货物 `g`）：
  1. `p.goods[g] > 0`；
  2. `tradingHouse.length < 4`（满 4 时阶段立即结束，见下）；
  3. 若 `tradingHouse` 中已有同种 `g` → 要求 `p` 有被占 `bld_office`（办公处；即使有办公处，满 4 仍不可卖）。
- 价格公式（R17）：
  `price(g, p) = GOOD_PRICE[g] + (p === chooser ? 1 : 0) + (hasStaffed(p, bld_small_market) ? 1 : 0) + (hasStaffed(p, bld_large_market) ? 2 : 0)`
  其中 `GOOD_PRICE = { good_corn: 0, good_indigo: 1, good_sugar: 2, good_tobacco: 3, good_coffee: 4 }`。玉米售价 0 也可卖（有特权/市场时照样加成）。
- 动作：`TRADER_SELL { good: GoodId | null }`（`null` = 放弃）
  - 校验：`phase === 'TRADER'`；行动者 === 当前玩家；`good === null` 或满足上述合法卖出条件。
  - 效果：`good !== null` → `p.goods[good] -= 1`；`tradingHouse.push(good)`；`p.doubloons += price`；事件 `GOOD_SOLD { actorId, good, price, privileged: p===chooser, marketBonus: price - GOOD_PRICE[good] - privileged }`。
  - **贸易站满 4**：若 `tradingHouse.length === 4` → **立即**结束本阶段（后续玩家不再有卖出机会，`actorIndex` 不再前进），进入 `finishTrader`。
  - 否则 `actorIndex += 1`，继续 `advanceTrader`。
- `finishTrader`（全自动）：
  - 若 `tradingHouse.length === 4`：把 4 桶按种类退回各自储备（`goodsSupply[g] += 1` 各桶），`tradingHouse = []`；事件 `TRADING_HOUSE_EMPTIED { goods }`。
  - 若 `< 4`：保留在贸易站（含重复种类，如办公处造成的重复）。
  - 角色阶段结束 → `afterRolePhase`。

### 4.6 船长：`CAPTAIN` / `CAPTAIN_STORE`

**进入船长阶段（`SELECT_ROLE(captain)` 内）**

- `CaptainState = { chooserId, chooserSeat, cursorSeat: chooserSeat, firstLoadDone: false, wharfUsed: {}, wharfCargo: {}, storeIndex: 0 }`（`wharfCargo` 为 Gate 7 界面修订新增的展示字段：本船长阶段每名玩家经私港装出的 `{ good, count, vp }`，不改动任何规则与校验，阶段结束随 `roleState` 清空）。
- 调用 `advanceCaptainLoading(state, events)`：
  ```text
  从 cursorSeat 起顺时针扫描至多 n 位：
    若该玩家 legalLoadOptions(state, p).length > 0:
      cursorSeat = 该座位; phase = CAPTAIN; active = p; return
  整圈无人有合法装货动作：
    advanceCaptainStore(state, events)
  ```

**合法装货选项 `legalLoadOptions(state, p)`（R18/R19/R29）**

对玩家 `p` 持有的每种货物 `g`（`p.goods[g] > 0`）：

1. **公共货船选项**：
   - 若存在某艘船 `s` 满足 `s.kind === g`：候选仅此一艘；若 `s.count < s.capacity` → 选项 `{ kind: 'ship', good: g, shipIndex: s, count: min(p.goods[g], s.capacity - s.count) }`；若该船已满 → `g` 无可装船选项。
   - 否则（没有船装 `g`）：候选 = 所有空船（`kind === null`，即 `count === 0`）；对每艘空船 `e`：`k_e = min(p.goods[g], e.capacity)`；记 `kmax = max(k_e)`；若 `kmax ≥ 1` → 仅为达到 `k_e === kmax` 的空船各给一个选项 `{ kind: 'ship', good: g, shipIndex: e, count: kmax }`（**必须选能装最多的那艘**，并列都可）。
   - 不满足以上 → `g` 不能装公共船（例如同种货已在另一艘满船上、或无空船、或所有船都装了其他种类）。
2. **私港选项（Wharf）**：若 `hasStaffed(p, bld_wharf)` 且 `!wharfUsed[p.id]` → 对每个 `p.goods[g] > 0` 的 `g` 给选项 `{ kind: 'wharf', good: g, count: p.goods[g] }`（全部桶；与公共船同种占用无关，容量 11 实际不约束，R29）。

> `legalLoadOptions(p)` 非空 ⇔ 玩家"能装货"。**能装必须装**（没有放弃动作）；每次只能装 1 种；实际装桶数由引擎按上述规则固定，不由玩家填。

**A. `CAPTAIN`（装货）**

- 可用动作：
  - `CAPTAIN_LOAD { good: GoodId; shipIndex: number }`
  - `CAPTAIN_WHARF { good: GoodId }`
- 校验与效果：
  - `CAPTAIN_LOAD`：行动者 === 当前玩家；`legalLoadOptions(p)` 中存在同 `good` 同 `shipIndex` 的 ship 选项（其 `count = k`）。效果：`p.goods[good] -= k`；`ships[shipIndex].kind = good`；`ships[shipIndex].count += k`（不可能超过容量，由选项保证）；
    `vp = k + (hasStaffed(p, bld_harbor) ? 1 : 0) + (p === chooser && !firstLoadDone ? 1 : 0)`；若 `p === chooser` 置 `firstLoadDone = true`；`awardVp(p, vp)`；事件 `GOODS_SHIPPED { actorId, good, shipIndex, count: k, vp, harbor, captainBonus }`。
  - `CAPTAIN_WHARF`：行动者 === 当前玩家；存在 wharf 选项（有被占私港、每阶段未用、`p.goods[good] > 0`）。效果：`k = p.goods[good]`；`p.goods[good] = 0`；`goodsSupply[good] += k`；`wharfUsed[p.id] = true`；`wharfCargo[p.id] = { good, count: k, vp }`（仅作界面展示：本阶段经私港装出了什么、多少份、得多少声望；不参与规则判定）；
    `vp = k + (harbor ? 1 : 0) + (p === chooser && !firstLoadDone ? 1 : 0)`；若 `p === chooser` 置 `firstLoadDone = true`；`awardVp(p, vp)`；事件 `WHARF_USED { actorId, good, count: k, vp, harbor, captainBonus }`。
  - **`awardVp(player, amount)`（R21）**：`if (amount > 0) { const fromPool = Math.min(amount, vpPool); vpPool -= fromPool; player.vp += amount; if (vpPool === 0) { endTriggered = true; endReasons.push('vp_pool'); } }`（池尽后 `vpPool` 保持 0，后续 VP 全额计入 `player.vp`（记账分），终局③在圈末结算）。
- 推进：`cursorSeat = (行动者座位 + 1) % n`；`advanceCaptainLoading`（可再次轮到同一玩家，也可进入仓储）。

**B. `advanceCaptainStore`（仓储）**

装货结束后按选角者起顺时针对每位玩家 `p` 处理（`storeIndex = 0..n-1`）：

- `keepAllPossible(p)`：记 `W = (hasStaffed(p, bld_small_warehouse) ? 1 : 0) + (hasStaffed(p, bld_large_warehouse) ? 2 : 0)`，`H = { g : p.goods[g] > 0 }`；能全部保留 ⇔ `|H| === 0 || |H| ≤ W || (|H| === W + 1 且存在 g∈H 使 p.goods[g] === 1)`。（仓库容纳至多 W 种「全部桶」，风车另容纳 1 桶任意种，见 R20。）
- 能全部保留 → **自动保留全部**（不改状态，不需要决策）；否则 `phase = 'CAPTAIN_STORE'`，`active = p`，等待 `CAPTAIN_STORE { warehouseKinds, windroseGood? }`。
- 全部处理完 → `finishCaptain(state, events)`。

**C. `CAPTAIN_STORE`（选择保留哪些货物）**

- 动作：`CAPTAIN_STORE { warehouseKinds: GoodId[]; windroseGood?: GoodId }`
  - `warehouseKinds`：放入仓库的「整种」货物种类（每种保留该种**全部**桶）；`windroseGood`：风车上额外保留 **1 桶**的货物种类（可省略）。
  - 校验：`phase === 'CAPTAIN_STORE'`；行动者 === 当前玩家；`warehouseKinds` 去重、每项 `p.goods[g] > 0`、长度 `≤ W`；`windroseGood` 若给出必须 `p.goods[g] > 0` 且不在 `warehouseKinds` 中。
  - 效果：对每种 `g`：`keep[g] = (g ∈ warehouseKinds) ? p.goods[g] : ((g === windroseGood) ? 1 : 0)`；`returned[g] = p.goods[g] - keep[g]`；`p.goods[g] = keep[g]`；`goodsSupply[g] += returned[g]`；事件 `GOODS_STORED { actorId, kept, returned }`。`storeIndex += 1`，继续 `advanceCaptainStore`。
- 说明（R20）：风车保留 1 桶是「每种任意 1 桶」中的 1 桶；仓库可存 1 种（小仓库）/ 2 种（大仓库）/ 3 种（两者叠加）的**全部桶**；风车与仓库的保留可以叠加（但同种已在仓库时无需再用风车）；玩家可自愿多退回（引擎按上式接受任何合法组合）；`getValidActions` 在此阶段返回的兜底动作是 6.4 的建议保留方案。

**D. `finishCaptain`（清空满船，全自动）**

- 对每艘 `s`：若 `s.kind !== null && s.count === s.capacity` → `goodsSupply[s.kind] += s.count`，记录 `{ index, good: s.kind, count: s.count }`，`s.kind = null`，`s.count = 0`。
- 若有清空：事件 `SHIPS_UNLOADED { ships }`。
- 部分装满的船与空船保持原状（`kind` 与 `count` 保留到下次船长阶段）。
- 角色阶段结束 → `afterRolePhase`。

### 4.7 终局与结算（`GAME_OVER`）

**三种触发（任一发生置 `endTriggered = true`，本圈走完后在圈末结束，R21/R22）**

| 编号 | 触发 | `endReasons` 值 | 落点 |
| :--- | :--- | :--- | :--- |
| ① | 市长补船时 `colonistSupply < need` | `'colonists'` | `finishMayor`（4.2 D） |
| ② | 建筑师阶段有玩家 `citySpacesUsed === 12` | `'city12'` | `BUILDER_BUILD` |
| ③ | 船长阶段发放 VP 使 `vpPool` 变为 0 | `'vp_pool'` | `awardVp`（4.6 A） |

**计分 `computeScore(player)`（R22/R23）**

- `vp`：玩家累计 VP（筹码 + 池尽后的记账分，`player.vp`）。
- `buildingVp`：全部已建建筑的印刷 VP 之和（**不论是否被占**；含大型建筑基础 4 分）。
- `largeBonus`（仅当对应大型建筑**被占**（≥1 名殖民者）时计算）：
  - `bld_guild_hall`：`1 × (拥有的 small 生产建筑数) + 2 × (拥有的 large 生产建筑数)`（小生产 = `bld_small_indigo` / `bld_small_sugar`；大生产 = `bld_indigo` / `bld_sugar` / `bld_tobacco` / `bld_coffee`；看拥有，不看占用）；
  - `bld_residence`：`islandFilled ≤ 9 → 4`，`10 → 5`，`11 → 6`，`12 → 7`（按岛上已放板块数：种植园 + 采石场）；
  - `bld_fortress`：`floor(totalColonists / 3)`，`totalColonists` = **全部殖民者（驻守在各圈 + 圣胡安）**（**Gate 2 修订 R23**：规则书 p.11 Fortress 例明示含 San Juan）；
  - `bld_customs_house`：`floor(vp / 4)`（只按 VP 筹码/记账分，不计建筑分）；
  - `bld_city_hall`：`1 × (拥有的紫色建筑总数)`（小型紫 + 大型紫，**含市政厅自己**，看拥有，不看占用）。
- `score = vp + buildingVp + largeBonus`。

**排名 `buildRankings(state)`（R22）**

1. 对每位玩家计算 `score`、`tiebreak = doubloons + goodsCount`（`goodsCount = Σ goods[g]`，1 桶 = 1 金币）。
2. 排序：`score` 降序 → `tiebreak` 降序 → `seat` 升序兜底（仅用于稳定输出顺序，不用于名次区分）。
3. 名次：`score` 与 `tiebreak` 都相同的玩家并列同一名次，后续名次顺延（1,1,3）。
4. 输出 `RankingEntry`：`{ playerId, rank, score, details: { vp, buildingVp, largeBonus, doubloons, goodsCount, tiebreak, islandFilled, buildings, colonists, citySpaces } }`（全部为数字/抽象值，结算界面用主题词表渲染）。

**`GAME_OVER` 状态**：`rankings` 写入 state；`activeSeat = null`；`activePlayerIds = []`；`checkGameEnd` 返回 `{ ended: true, rankings }`。此时 `getPlayerView` 对所有人公开 `vp`。

### 4.8 公共流程

```text
drawPlantTiles(state, count):
  input: state（含 plantationDeck / plantationDiscard / faceup）
  output: drawn: PlantationId[]
  steps:
    drawn = []
    repeat count times:
      if deck 空 and discard 非空:
        reshuffleCount += 1
        deck = createRng(seed + ':reshuffle:' + reshuffleCount).shuffle(discard)
        discard = []
      if deck 为空: break
      tile = deck.shift()
      faceup.push(tile); drawn.push(tile)
    return drawn

totalColonists(p) = Σ staffed.plantations + staffed.quarries + Σ buildings[].colonists + sanJuan
totalCircles(p)   = islandFilled(p) + Σ capacity(owned building)
islandFilled(p)   = p.island.quarries + Σ p.island.plantations[t]
hasStaffed(p, b)  = p.buildings 中存在 { id: b, colonists: ≥ 1 }
```

```text
afterRolePhase(state, events):
  if 本轮所有玩家 picksThisRound[p] == roleQuota(n):
     finishRound(state, events)                 # 4.0
  else:
     从当前 selectorCursorSeat 顺时针找下一位 picksThisRound < quota 的玩家
     selectorCursorSeat = 该座位; phase = 'ROLE_SELECT'; activeSeat = 该座位
     currentRole = null; roleState = null
     （若中途有自动结算，继续在调用方同一 applyAction 内推进）
```

---

## 5. 数据结构

```ts
export type GoodId = 'good_corn' | 'good_indigo' | 'good_sugar' | 'good_tobacco' | 'good_coffee';
export type PlantationId = 'plant_corn' | 'plant_indigo' | 'plant_sugar' | 'plant_tobacco' | 'plant_coffee';
export type IslandTileId = PlantationId | 'quarry';
export type RoleId = 'role_settler' | 'role_mayor' | 'role_builder' | 'role_craftsman'
  | 'role_trader' | 'role_captain' | 'role_prospector';
export type BuildingId = /* 23 个，见 data-appendix §3 */ string;
export type EndReason = 'colonists' | 'city12' | 'vp_pool';

export interface IslandConfig { turnTimeoutSeconds: 60 | 120 | 180 | 300; }   // 默认 120

export interface IslandPhase {
  // 字面量联合：
  'ROLE_SELECT' | 'SETTLER_HACIENDA' | 'SETTLER_PICK' | 'MAYOR_TAKE' | 'MAYOR_PLACE'
  | 'BUILDER' | 'CRAFTSMAN' | 'TRADER' | 'CAPTAIN' | 'CAPTAIN_STORE' | 'GAME_OVER';
}

export interface IslandPlayerState {
  id: string; nickname: string; seat: number;
  doubloons: number;
  vp: number;                                       // 筹码分 + 池尽后的记账分（对他人隐藏）
  island: { plantations: Record<PlantationId, number>; quarries: number };
  staffed: { plantations: Record<PlantationId, number>; quarries: number };  // 有 ≥1 殖民者的板块数
  buildings: Array<{ id: BuildingId; colonists: number }>;                   // 建成顺序；同 id 至多 1
  citySpacesUsed: number;                           // 0..12（小建筑 +1、大型建筑 +2）
  sanJuan: number;                                  // 圣胡安 + 待安置池（未上圈）
  goods: Record<GoodId, number>;
}

export interface RoleCardState { doubloons: number; selectedBy: string | null; }
export interface CargoShipState { capacity: number; kind: GoodId | null; count: number; }

export interface SettlerState { chooserId: string; chooserSeat: number; actorIndex: number; step: 'hacienda' | 'pick'; }
export interface MayorState { chooserId: string; chooserSeat: number; stage: 'take' | 'place'; takeCursorSeat: number; passed: string[]; placeIndex: number; }
export interface BuilderState { chooserId: string; chooserSeat: number; actorIndex: number; }
export interface CraftsmanState {
  chooserId: string; chooserSeat: number;
  produced: Record<string, Partial<Record<GoodId, number>>>;   // 每名玩家实际产出
  totals: Record<string, number>;                              // 每名玩家实际总产出
  raws: Record<string, Partial<Record<GoodId, number>>>;       // 每名玩家 raw（判断特权资格）
}
export interface TraderState { chooserId: string; chooserSeat: number; actorIndex: number; }
export interface CaptainState {
  chooserId: string; chooserSeat: number;
  cursorSeat: number;
  firstLoadDone: boolean;
  wharfUsed: Record<string, boolean>;
  wharfCargo?: Record<string, { good: GoodId; count: number; vp: number }>; // 展示字段（Gate 7 修订）
  storeIndex: number;
}
export type IslandRoleState = SettlerState | MayorState | BuilderState | CraftsmanState | TraderState | CaptainState;

export interface IslandState {
  seed: string;                                      // 根 rngSeed（洗回时派生）
  config: IslandConfig;
  phase: IslandPhase;
  round: number;
  governorSeat: number;
  selectorCursorSeat: number;                        // ROLE_SELECT 时当前选角者座位
  picksThisRound: Record<string, number>;            // playerId → 本圈已选角色数
  activeSeat: number | null;                         // 当前唯一行动者座位；GAME_OVER 为 null
  currentRole: RoleId | null;                        // 正在执行的角色（ROLE_SELECT/GAME_OVER 为 null）
  roleState: IslandRoleState | null;                 // 角色阶段子状态
  actionSeq: number;                                 // 每个有效动作 +1（决策点 key）
  players: IslandPlayerState[];                      // 按 seat 升序
  roles: Record<RoleId, RoleCardState>;              // 7 个键；不在玩的角色恒 doubloons 0 / selectedBy null
  faceup: PlantationId[];                            // 正面种植园行（index 0 最左）
  plantationDeck: PlantationId[];                    // index 0 为牌堆顶
  plantationDiscard: PlantationId[];
  reshuffleCount: number;
  quarrySupply: number;
  goodsSupply: Record<GoodId, number>;
  buildingSupply: Record<BuildingId, number>;
  tradingHouse: GoodId[];                            // 0..4，可重复（办公处）
  ships: CargoShipState[];                           // 2 或 3 艘
  colonistSupply: number;
  colonistShip: number;
  vpPool: number;                                    // 剩余 VP 筹码池（0 后保持 0）
  endTriggered: boolean;
  endReasons: EndReason[];
  rankings?: RankingEntry[];                         // GAME_OVER 时写入
}

export type IslandAction =
  | { type: 'SELECT_ROLE'; role: RoleId }
  | { type: 'SETTLER_HACIENDA'; draw: boolean }
  | { type: 'SETTLER_PICK'; tile: IslandTileId | null }
  | { type: 'MAYOR_TAKE'; take: boolean }
  | { type: 'MAYOR_PLACE'; plantations?: Partial<Record<PlantationId, number>>; quarries?: number; buildings?: Partial<Record<BuildingId, number>> }
  | { type: 'BUILDER_BUILD'; buildingId: BuildingId }
  | { type: 'BUILDER_PASS' }
  | { type: 'CRAFTSMAN_EXTRA'; good: GoodId | null }
  | { type: 'TRADER_SELL'; good: GoodId | null }
  | { type: 'CAPTAIN_LOAD'; good: GoodId; shipIndex: number }
  | { type: 'CAPTAIN_WHARF'; good: GoodId }
  | { type: 'CAPTAIN_STORE'; warehouseKinds: GoodId[]; windroseGood?: GoodId };
```

**语义事件 `IslandEvent`（只含抽象 ID 与数值，`type` 对应主题 `logTemplates`）**

```ts
export type IslandEvent =
  | { type: 'ROUND_START'; round: number; governorId: string }
  | { type: 'ROLE_SELECTED'; actorId: string; role: RoleId; doubloonsTaken: number }
  | { type: 'HACIENDA_TILE'; actorId: string; tile: PlantationId }
  | { type: 'TILE_TAKEN'; actorId: string; tile: IslandTileId; source: 'faceup' | 'quarry' }
  | { type: 'TILES_REPLENISHED'; discarded: PlantationId[]; drawn: PlantationId[] }
  | { type: 'COLONIST_PLACED'; actorId: string; where: 'plantation' | 'quarry' | 'building'; id: string; from: 'supply' | 'ship'; reason: 'hospice' | 'university' }
  | { type: 'COLONIST_TAKEN'; actorId: string; from: 'supply' | 'ship'; reason: 'privilege' | 'ship' }
  | { type: 'COLONISTS_PLACED'; actorId: string; placed: number; sanJuan: number }
  | { type: 'COLONIST_SHIP_REFILLED'; need: number; added: number; shortfall: boolean }
  | { type: 'BUILDING_BUILT'; actorId: string; buildingId: BuildingId; paid: number; quarryDiscount: number; privilegeDiscount: number }
  | { type: 'GOODS_PRODUCED'; actorId: string; produced: Partial<Record<GoodId, number>>; factoryIncome: number; blocked?: Partial<Record<GoodId, number>> }
  | { type: 'EXTRA_GOOD_TAKEN'; actorId: string; good: GoodId }
  | { type: 'GOOD_SOLD'; actorId: string; good: GoodId; price: number; privileged: boolean; marketBonus: number }
  | { type: 'TRADING_HOUSE_EMPTIED'; goods: GoodId[] }
  | { type: 'GOODS_SHIPPED'; actorId: string; good: GoodId; shipIndex: number; count: number; vp: number; harbor: boolean; captainBonus: boolean }
  | { type: 'WHARF_USED'; actorId: string; good: GoodId; count: number; vp: number; harbor: boolean; captainBonus: boolean }
  | { type: 'GOODS_STORED'; actorId: string; kept: Partial<Record<GoodId, number>>; returned: Partial<Record<GoodId, number>> }
  | { type: 'SHIPS_UNLOADED'; ships: Array<{ index: number; good: GoodId; count: number }> }
  | { type: 'ROUND_ENDED'; round: number; nextGovernorId: string; unselected: RoleId[] }
  | { type: 'GAME_OVER'; rankings: RankingEntry[] };
```

**动作错误码（`errorCode` 用平台 `SubmitErrorCode`，细分字符串放 `error`）**：`'NOT_YOUR_TURN'`、`'INVALID_ACTION'`（细码 `ROLE_NOT_AVAILABLE`、`ROLE_ALREADY_TAKEN`、`NO_HACIENDA`、`NO_SPACE`、`TILE_NOT_AVAILABLE`、`QUARRY_UNAVAILABLE`、`SHIP_EMPTY`、`ALREADY_PASSED`、`INVALID_PLACEMENT`、`BUILDING_UNAVAILABLE`、`ALREADY_OWNED`、`NOT_ENOUGH_SPACES`、`NOT_ENOUGH_MONEY`、`GOOD_NOT_AVAILABLE`、`GOOD_NOT_PRODUCIBLE`、`SUPPLY_EMPTY`、`TRADE_HOUSE_FULL`、`DUPLICATE_GOOD`、`ILLEGAL_LOAD`、`WHARF_UNAVAILABLE`、`INVALID_STORAGE`）。非法动作不修改 state（`applyAction` 返回 `{ valid: false, errorCode, error }`）。

### 5.1 `PlayerView` 与裁剪规则

```ts
export interface IslandPlayerViewEntry {
  id: string; nickname: string; seat: number;
  doubloons: number;
  vp: number | null;                               // 仅本人（或 GAME_OVER）有值；他人/观战为 null
  island: { plantations: Record<PlantationId, number>; quarries: number };
  staffed: { plantations: Record<PlantationId, number>; quarries: number };
  buildings: Array<{ id: BuildingId; colonists: number }>;
  citySpacesUsed: number;
  sanJuan: number;
  goods: Record<GoodId, number>;
  totalColonists: number;
  islandFilled: number;
}

export interface IslandPlayerView {
  youId: string;                                   // viewerId ?? ''
  phase: IslandPhase;
  round: number;
  governorId: string;
  selectorId: string | null;                       // ROLE_SELECT 时当前选角者
  currentRole: RoleId | null;
  activePlayerId: string | null;
  actionSeq: number;
  roleQuota: number;
  picksThisRound: Record<string, number>;
  players: IslandPlayerViewEntry[];
  roles: Record<RoleId, { doubloons: number; selectedBy: string | null; inPlay: boolean }>;
  roleState: IslandRoleState | null;               // 全部字段公开（无隐藏信息）
  faceup: PlantationId[];
  quarrySupply: number;
  deckCount: number;                               // 只给张数
  discardCount: number;
  goodsSupply: Record<GoodId, number>;
  buildingSupply: Record<BuildingId, number>;
  tradingHouse: GoodId[];
  ships: CargoShipState[];
  colonistSupply: number;
  colonistShip: number;
  vpPool: number;
  endTriggered: boolean;
  endReasons: EndReason[];
  rankings?: RankingEntry[];
  hints: IslandHints;                              // 仅针对 youId 的提示与合法动作数据
}

export interface IslandHints {
  canAct: boolean;                                 // youId === activePlayerId
  activeSeat: number | null;
  selectableRoles: RoleId[];                       // ROLE_SELECT 且轮到自己
  settler: {
    canHacienda: boolean;                          // 当前步骤可/已进入庄园决策
    pickOptions: IslandTileId[];                   // 当前可取的牌/采石场（不含放弃）
    islandFree: number;
  };
  mayor: {
    totalColonists: number;
    totalCircles: number;
    mustPlace: number;                             // min(totalColonists, totalCircles)
    emptyCircles: number;
    suggested?: IslandAction & { type: 'MAYOR_PLACE' };
  };
  builder: {
    freeSpaces: number;
    buildable: Array<{ buildingId: BuildingId; cost: number; baseCost: number; quarryDiscount: number; privilegeDiscount: number; spaces: 1 | 2 }>;
  };
  craftsman: {
    production: Partial<Record<GoodId, { raw: number; got: number }>>;   // 自己的本次产出
    privilegeOptions: GoodId[];                    // 可额外领取的货物
  };
  trader: {
    sellable: Array<{ good: GoodId; price: number; basePrice: number; privileged: boolean; marketBonus: number }>;
    tradeHouseFull: boolean;
  };
  captain: {
    loads: Array<{ kind: 'ship' | 'wharf'; good: GoodId; shipIndex?: number; count: number; vp: number }>;
    wharfAvailable: boolean;
    storeNeeded: boolean;
    warehouseSlots: number;
    suggestedStore?: IslandAction & { type: 'CAPTAIN_STORE' };
  };
}
```

**字段可见性表**

| 类型 / 字段 | 本人 | 他人 | 观战 / 终局后 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `player.vp` | 可见 | `null` | 观战 `null`；`GAME_OVER` 起全员可见 | 规则书 Captain「keeps his victory points secret」；其余资源全公开 |
| `doubloons` / `goods` / `island` / `staffed` / `buildings` / `sanJuan` / `citySpacesUsed` / `totalColonists` | 可见 | 可见 | 可见 | 全部明置于风车/版图 |
| `plantationDeck` / `plantationDiscard` 内容 | 不可见 | 不可见 | 不可见 | 只给 `deckCount` / `discardCount` |
| `faceup` / `quarrySupply` / `goodsSupply` / `buildingSupply` / `tradingHouse` / `ships` / `colonistSupply` / `colonistShip` / `vpPool` | 可见 | 可见 | 可见 | 公共区 |
| `roles`（卡上金币、被谁选走） | 可见 | 可见 | 可见 | 规则书公开 |
| `roleState`（含 `passed`、`wharfUsed`、`wharfCargo`、产出明细等） | 可见 | 可见 | 可见 | 都由公开动作产生 |
| `hints` | 本人视角计算 | — | 无（`youId=''` 时空结构） | 服务端算好，客户端不重复实现规则 |

---

## 6. 关键算法

### 6.1 建筑成本 `buildCost(player, buildingId, isChooser)`

```text
baseCost   = BUILDING_COST[buildingId]                      # 1..10
col        = BUILDING_COLUMN[buildingId]                    # 1..4（逐栋见 data-appendix §3；折扣上限 COLUMN_QUARRY_LIMIT[col] = 1/2/3/4）
quarryDisc = min(player.staffed.quarries, COLUMN_QUARRY_LIMIT[col])   # 列上限 1/2/3/4
privDisc   = isChooser ? 1 : 0                              # 仅选角者亲自建造时
cost       = max(0, baseCost - quarryDisc - privDisc)
```

- 规则书例（3 座被占采石场）：`bld_construction_hut`（成本 2、列 1）`2-1=1`、`bld_office`（成本 5、列 2）`5-2=3`、`bld_harbor`（成本 8、列 3）`8-3=5`、`bld_city_hall`（成本 10、列 4）`10-3=7`（列 4 上限 4，但只有 3 座采石场）。
- 复杂度 O(1)。`hints.builder.buildable` 逐栋用同一函数计算。

### 6.2 工匠产出 `computeProduction(state, events)`（在 `SELECT_ROLE(craftsman)` 内）

```text
for p in 顺序(选角者→顺时针):
  raw = {}
  raw.good_corn = p.staffed.plantations.plant_corn
  for (g, b) in PRODUCTION_BUILDING = {good_indigo: bld_indigo, good_sugar: bld_sugar, good_tobacco: bld_tobacco, good_coffee: bld_coffee}:
    circles = occupiedCircles(p, b)              # 未拥有 = 0；已拥有 = buildings[].colonists
    raw[g] = min(p.staffed.plantations[plantOf(g)], circles)
  got = {}
  for g in GOOD_IDS:
    got[g] = min(raw[g], goodsSupply[g]); goodsSupply[g] -= got[g]; p.goods[g] += got[g]
  kinds = count(got[g] > 0)
  factoryIncome = (staffed(p, bld_factory) ? FACTORY_INCOME[kinds] : 0)
  p.doubloons += factoryIncome
  发 GOODS_PRODUCED
  记录 produced[p]/totals[p]/raws[p]
```

- 复杂度 O(n × 5)。只输出一次事件/玩家。

### 6.3 市长安置建议 `suggestMayorPlacement(state, p)`

- 输入：玩家 `p`；输出：合法的 `MAYOR_PLACE` 动作（`P = min(T, C)`）。
- 情况：
  1. `P === 0`：空结构（不会进入 `MAYOR_PLACE`）；
  2. `T >= C`：全部圈填满（`plantations[t] = island.plantations[t]`、`quarries = island.quarries`、每栋 `buildings[i] = capacity`）。
  3. `0 < T < C`：
     - 从当前 `staffed` 复制初始分配（`sum = S_old ≤ T`，因为殖民者总数只会增加；故只需补 `extra = T - S_old` 个空圈）；
     - 建立空圈优先队列，每个空圈 `circle` 打分（确定性，同分按「建筑顺序 → 货物顺序 → 种植园顺序」）：
       - 生产建筑空圈：匹配种植园中 `staffed > staffedBuildingCircles` → `+6`；否则若匹配种植园有未驻守 → `+4`；否则 `+1`；
       - 玉米田空圈：`+3.5`；其它种植园空圈：匹配生产建筑有驻守空圈 → `+5`；匹配生产建筑无空圈 → `+1.5`；无匹配建筑 → `+1`；
       - 紫色建筑（小型/大型）空圈：`+3`（启用能力）。
     - 每次取分数最高的空圈 +1（若取的是「匹配种植园」且生产建筑有驻守空圈，下一个同组空圈分数自然升高/降低，成对补齐），直到放满 `extra`。
     - `sanJuan = T - P = 0`（因 `T < C`，全部放下）。
- 复杂度：空圈 ≤ 12 + 23×?（实际圈数 ≤ 12 + 3×4），排序 O(m log m)，m ≤ 30，微秒级。
- 该分配只作「建议 / 兜底」；引擎校验只检查 4.2 C 的约束。

### 6.4 船长选项与仓储建议

**`legalLoadOptions(state, p)`**：见 4.6，复杂度 O(5 × 3) = O(1)。

**`suggestCaptainStore(state, p)`**：

- 输入：`p.goods`、`W`（0..3）、`GOOD_KEYS`（5 种，按 `GOOD_IDS` 顺序）。
- 打分 `val(g) = 1 + GOOD_PRICE[g]`（玉米 1、靛蓝 2、糖 3、烟草 4、咖啡 5；用于估算保留价值，避免丢弃任何有价货）。
- 若 `keepAllPossible(p)` → 无需动作。
- 否则枚举：`warehouseKinds` 取 `heldKinds` 的所有子集且 `|subset| ≤ W`（至多 C(5,3)=10 个子集 + 更小）；对每个子集，`windroseGood` 取不在子集中的「整种」中数量最大的，或数量为 1 的任意被排除种（保留 1 桶；可按需枚举所有未被排除的种取最优）；计算保留桶数加权分 `Σ keep[g] × val(g)`；取最大者，平手时「仓库种类少 → 字典序小」。
- 返回 `{ type: 'CAPTAIN_STORE', warehouseKinds, windroseGood? }`。O(2^5 × 5) 常数级。
- 该动作同时作为 `getValidActions` 在 `CAPTAIN_STORE` 的兜底与托管 AI 的默认选择。

### 6.5 抽牌 / 补牌 / 洗回

- `drawPlantTiles(state, count)`：见 4.8；复杂度 O(count + 牌堆)。
- 洗回随机源：`createRng(state.seed + ':reshuffle:' + state.reshuffleCount)`（洗回前先 `reshuffleCount += 1`），用 `shuffle(discard)`；同一 `seed` 与操作序列下完全可复现（R31）。
- 不变式：`deck + discard + faceup + Σ island.plantations` = 种植园总数（50/35）；洗回只是数组搬运。

### 6.6 终局计分与排名 `buildRankings(state)`

- 复杂度 O(n × (建筑数 + 5))；排序 O(n log n)。见 4.7。输出 `RankingEntry[]`（按名次、seat 升序）。

### 6.7 守恒不变量 `checkInvariants(state)`（单测与原型每步断言）

对人数 `n`、初始规则 `rules = PLAYER_COUNT_RULES[n]`：

1. **货物守恒**：对每个 `g`：`goodsSupply[g] + count(tradingHouse, g) + Σ ships(s.kind===g ? s.count : 0) + Σ_p p.goods[g] === rules.goodsSupply[g]`。
2. **殖民者守恒**：`colonistSupply + colonistShip + Σ_p totalColonists(p) === rules.colonistSupply + n`。
3. **种植园守恒**：`Σ_plantations (deck 计数 + discard 计数 + faceup 计数 + Σ_p island.plantations) === rules.plantationCounts 合计`（50 或 35）；`quarrySupply + Σ_p island.quarries === rules.quarryCount`（8 或 5）。
4. **VP 守恒**：若 `vpPool > 0` → `vpPool + Σ_p vp === rules.vpPool`；若 `vpPool === 0` → `Σ_p vp ≥ rules.vpPool`（超出部分为池尽后的记账分）。
5. **建筑**：对每种 `b`：`buildingSupply[b] + countOwners(b) === rules.buildingSupply[b]`；每名玩家每种 ≤1；`citySpacesUsed === Σ owned spaces(b)` 且 ≤ 12；每栋 `0 ≤ colonists ≤ capacity(b)`。
6. **岛屿**：对每种 `t`：`0 ≤ staffed.plantations[t] ≤ island.plantations[t]`；`0 ≤ staffed.quarries ≤ island.quarries`；`islandFilled ≤ 12`；`sanJuan ≥ 0`。
7. **角色**：`picksThisRound[p] ≤ roleQuota`；`selectedBy !== null` 的卡数 === `Σ picksThisRound`；被选卡 `doubloons === 0`；不在玩的角色卡恒为空闲且 0 金币；`phase === 'ROLE_SELECT'` 时 `activeSeat` 对应仍可选的玩家。
8. **行动者**：`phase !== 'GAME_OVER'` ⇔ `activeSeat !== null` 且 `players` 中恰有一人该座位；`GAME_OVER` ⇔ `rankings` 已定义。
9. **货船**：`0 ≤ count ≤ capacity`；`kind === null ⇔ count === 0`；同一 `kind` 至多在 1 艘船上；船数 === `rules.shipCapacities.length`。
10. **贸易站**：`tradingHouse.length ≤ 4`；同种出现 2 次以上时，产生重复的卖出者必有被占 `bld_office`（不可直接反推时至少保证 ≤4 与重复仅可能来自 `GOOD_SOLD` 的合法校验）。
11. **`endTriggered` 单调**：一旦为 `true` 不再变 `false`，`endReasons` 去重；`GAME_OVER` 时必 `endTriggered === true`。
12. **`actionSeq`**：每次有效 `applyAction` 恰好 +1。

### 6.8 性能预算

- `state` 为纯 JSON（无 Map/Set/函数/类）；`applyAction` 只复制受影响对象/数组（n ≤ 4、5 种货物、23 种建筑、牌堆 ≤ 43）。
- `getValidActions`：按阶段至多枚举 7 角色 / 23 建筑 / 5 货物 / 12 港口选项，常数级。
- `suggestMayorPlacement` / `suggestCaptainStore`：空圈 ≤ 30、子集 ≤ 32；单步 < 1ms。
- 整局约 15 圈 × (n 次选角 + 角色阶段微动作) ≈ 150–300 次 `applyAction`；全托管一局 < 300ms。`getPlayerView` 体积 < 8KB。

---

## 7. 托管 AI 策略表（`pickBotAction`）

Bot 只读 `IslandState` + 自己视角，输出合法动作；任何情况下 `GameRuntime.botStep` 的兜底取 `getValidActions[0]` 的 `action`（各阶段首个合法选项，`MAYOR_PLACE`/`CAPTAIN_STORE` 为建议方案），保证永不僵死。下列启发式只承诺「合法 + 能推进到结算」，不承诺强度。

| 阶段 / 决策 | 策略（确定性） | 兜底 |
| :--- | :--- | :--- |
| `ROLE_SELECT` | 对每个可选角色算分并取最高分（同分按 `role_settler < role_mayor < role_builder < role_craftsman < role_trader < role_captain < role_prospector`）：<br>• `settler`：`3 + (islandFree ≥ 1 ? 2 : 0) + (未驻守种植园匹配建筑需求 ? 1.5 : 0)`；<br>• `mayor`：`2 + 0.35 × 自己的空圈数 + (colonistShip ≥ n ? 1.5 : 0) - (colonistSupply < 2×n ? 2 : 0)`；<br>• `builder`：`1 + (是否存在可负担建筑 ? 3 : 0) + (doubloons ≥ 8 ? 1 : 0) - (islandFilled < 4 && 无靛蓝/糖生产建筑 ? 1 : 0)`；<br>• `craftsman`：`0.5 + 预计本次自己总产出 × 0.8 + (自己的生产品种数 ≥ 2 && 有被占工厂 ? 2 : 0) - (自己无被占生产建筑 ? 3 : 0)`；<br>• `trader`：`0.5 + (自己可卖的最高价 > 0 && 贸易站未满 ? 最高价 × 0.7 : 0) + (贸易站已有 1–2 桶 ? 0.5 : 0)`；<br>• `captain`：`1 + (自己持有桶数 ≥ 3 ? 桶数 × 0.35 : 0) + (有被占私港 ? 1.5 : 0) - (自己无货 ? 1 : 0)`；<br>• `prospector`：`1.5 + (doubloons < 4 ? 1.5 : 0) + 卡上金币 × 0.5`。<br>再叠加卡上金币 `doubloons × 0.35`。 | 第一个可选角色 |
| `SETTLER_HACIENDA` | 若 `islandFree ≥ 2` → `draw:true`；若 `islandFree === 1` 且（有被占生产建筑但对应驻守种植园不足，或未驻守玉米田为 0）→ `true`，否则 `false` | `draw:false` |
| `SETTLER_PICK` | 对 `hints.settler.pickOptions` 打分取最高（同分按 `GOOD_IDS` 顺序、`quarry` 最后）：<br>• 玉米田：未驻守玉米田 0 → `7`，否则 `4`；<br>• 其它种植园 `t`：有匹配生产建筑 → `6 + (驻守建筑圈数 − 驻守该种田数)`（缺口大更高）+（同种未驻守田数 > 0 ? 1 : 0）；无匹配建筑但未驻守田为 0 → `3`；其余 `2`；<br>• 采石场：`6`（`doubloons ≥ 6` 或已建/计划建筑 ≥ 1 时 `+2`；已有 `staffed.quarries + island.quarries ≥ 3` 时降到 `4`）。<br>不放弃（有可选就取最高分）；只有 `pickOptions` 为空才会被引擎跳过。 | 第一个选项 |
| `MAYOR_TAKE` | `take: colonistShip > 0`（有就拿） | `take: true` |
| `MAYOR_PLACE` | 使用 `hints.mayor.suggested`（6.3） | 同 `getValidActions[0]` |
| `BUILDER` | 在 `hints.builder.buildable` 中取 `value(b) − cost × 0.3` 最高者，其中 `value(b)` = 印刷 VP + 能力估值：小生产 2.2（有匹配驻守田 +1；无则 −0.5）/ 大生产 3.2（有匹配驻守田且缺产能 +1；无田 −1）/ 小市场 2.4 / 大市场 4.2 / 办公处 3（贸易站已有货 +1）/ 小仓库 1.8 / 大仓库 3.2 / 庄园 2（牌堆 ≥ 5 时 +1）/ 简陋小屋 1.6（采石场 > 0 且自己采石场 < 2 时 3）/ 收容所 2.6 / 工厂 3.5（已拥有并驻守 ≥2 种生产建筑时 5）/ 学府 3 / 港口 3.5 / 私港 4.8 / 大型：`VP + {guild_hall: 1 + 已拥有生产建筑数, residence: min(4, islandFilled × 0.45), fortress: floor(totalColonists/3), customs_house: floor(vp/4), city_hall: 已拥有紫色建筑数} × 0.6`。若最高净值 > 0 且买得起 → 建；若所有可建建筑的 `doubloons − cost < 3` 且价值 < 4 则 `BUILDER_PASS`，否则建最高分。 | `BUILDER_PASS`（无可建时自动跳过） |
| `CRAFTSMAN` | `privilegeOptions` 非空 → 取 `GOOD_PRICE` 最高（同价按 `GOOD_IDS` 逆序咖啡优先；再看 `goodsSupply` 余量更少者优先拿）；否则 `null` | `null` |
| `TRADER` | 在 `hints.trader.sellable` 中取 `price` 最高者卖出；若最高 `price === 0`（玉米且无特权/市场）且 `tradingHouse.length < 3` → 放弃（不白送槽位）；否则卖 | `null` |
| `CAPTAIN` | 在 `hints.captain.loads` 中取 `vp` 最高项（`vp = count + harbor + captainBonus`）；同分优先 `wharf`（若其 `count` 大），再按 `count` 降序、`shipIndex` 升序 | 第一个选项 |
| `CAPTAIN_STORE` | 使用 `hints.captain.suggestedStore`（6.4） | 同 `getValidActions[0]` |

> 兜底链：`pickBotAction` 内部若任何异常/无法评分，返回 `getValidActions(state, playerId)[0].action`；`GameRuntime.botStep` 在返回非法时同样回退到 `getValidActions[0]`，保证托管永不卡死。

---

## 8. 规则裁决表 `R1..R34`（R1–R28 承 Gate 1 已确认；R23 部分修订、R29–R34 为 Gate 2 增补）

| 编号 | 议题 | 裁决 | 依据 / 落点 |
| :--- | :--- | :--- | :--- |
| R1 | 规则版本与平衡修订 | 2002 原版基础版 + 官方 2 人变体；不采用 BGG / 第三方平衡修订（Factory 7、University 8 按实体印刷，玉米起手不少拿金币） | 官方规则书与棋子印刷值；见 `data-appendix` §3 |
| R2 | 人数范围 | 2–4 人；5 人规则不实现 | 用户确认；`meta.minPlayers = 2, maxPlayers = 4` |
| R3 | 2 人变体 | 官方 Alea：双方轮流选角直到各选 3 个（6 张选完，1 张未选 +1 金币）；`roleQuota = { 2: 3, 3: 1, 4: 1 }` | 官方 2 人变体；R28 |
| R4 | 2 人缩减配件 | 起始 3 金币；靛蓝/玉米；正面 3；采石场 5；种植园每种 −3（9/8/7/6/5=35）；货物每种 −2（9/9/8/7/7=40）；生产建筑每种 2（12）；小型紫每种 1（12）；大型 5；VP 65；殖民者 40+2；货船 4、6 两艘；移出 1 张 Prospector（7 张） | 官方 2 人变体 setup 表；`data-appendix` §1/§4 |
| R5 | 3/4 人起始设置 | 3 人：2 金币、靛蓝/靛蓝/玉米、正面 4、角色 6、货船 4/5/6、船上 3、VP 75、殖民者 55；4 人：3 金币、靛蓝/靛蓝/玉米/玉米、正面 5、角色 7、货船 5/6/7、船上 4、VP 100、殖民者 75 | 官方规则书 PREPARATION 表 |
| R6 | 座次与总督 | 座位 0（房间 1 号位）= 起始总督；顺时针 = 座位号递增；圈末总督左移一位（+1 取模）；2 人同样每圈换手 | 规则书「governor card to left neighbor」 |
| R7 | 选角与行动顺序 | 选角指针从总督起顺时针轮转直到每人达配额；轮到者必须从未选角色卡中选 1 张；每次选角后立刻执行该角色行动（选角者起顺时针每人 1 次）；圈末未选角色各 +1 金币 → 角色归位 → 总督左移 | 规则书 PLAYING THE GAME |
| R8 | 可选性与卡上金币 | 除船长装货外行动均可放弃；选角者也可放弃特权（不建不得 1 金币、不卖不得 1 金币、船长没装不得 +1 VP、工匠没产出不得额外 1 桶）；**选角时立即拿走卡上全部金币**，与是否放弃无关 | 规则书 Basic rules for all role cards + 各角色 Notes |
| R9 | 隐藏信息 | 仅 `vp`（VP 筹码 + 池尽后的记账分）对他人隐藏；`getPlayerView` 对他人 `vp = null`，本人/`GAME_OVER` 可见；其余全部公开；牌堆/弃牌堆只发张数 | 规则书 THE CAPTAIN「keeps his victory points secret」；§5.1 |
| R10 | 拓荒者结算与翻牌 | 选角者可取 1 采石场或 1 正面种植园（二选一，可放弃）；其它玩家顺时针各取 1 正面种植园（可放弃；有被占简陋小屋可改取采石场）；取完后未取正面牌进弃牌堆，翻 `n+1` 张补正面行（牌堆空→洗回弃牌堆→仍不足留空）；12 岛格已满不得取；板块放下不可移除、位置无意义 | 规则书 THE SETTLER + Notes |
| R11 | 庄园 / 简陋小屋 / 收容所时序 | 庄园：轮到自己先可抽牌堆顶 1 张并**立即**放到岛上空格（必须放、不可弃、不能是采石场、**不触发 Hospice**），再执行正常取牌；简陋小屋：非选角者可取采石场替代正面种植园（采石场堆空则不可）；收容所：放下**正常取得的那 1 块**后，从储备（空则从殖民者船）取 1 殖民者放到该块；庄园额外抽的块不为收容所提供殖民者；选角者兼有庄园与简陋小屋时仍只能取 1 块采石场 | 规则书 Hacienda / Construction Hut / Hospice 说明 |
| R12 | 市长取船与安置 | ① 选角者先从储备取 1 名（储备空则无）；② 从殖民者船按选角者起顺时针逐人取 1 名（可放弃，放弃者退出取船）；③ 逐人重排-放置：把全部殖民者（已驻守 + 圣胡安 + 新取）在圆圈与圣胡安间分配，`已驻守 = min(总殖民者, 总圈数)`（有空圈必须填满、放不下才进圣胡安；允许移动旧殖民者）；④ 补船 | 规则书 THE MAYOR + Notes；R34 细化取船放弃语义 |
| R13 | 终局①与市长补船 | `need = max(人数, Σ 所有玩家建筑上的空圆圈数)`（只看建筑，不含种植园/采石场）；`colonistSupply < need` → `endTriggered`（`'colonists'`，圈末结算）并把储备剩余全部放上船；否则取 `need` 名放上船；储备为 0 时本圈市长特权不可用 | 规则书 THE MAYOR 末段 + GAME END 第 1 条 |
| R14 | 建筑成本与采石场折扣 | `cost = max(0, cost − min(被占采石场数, 列上限) − (选角者 ? 1 : 0))`；列上限 1/2/3/4；选角者减免仅在实际建造时生效；金币不足、无库存、已拥有同种 → 不可建 | 规则书 THE BUILDER + Quarry 段 |
| R15 | 城市格与终局② | 不建格位几何，只记 `citySpacesUsed`（小 +1、大 +2，≤12）；小建筑剩余 ≥1、大建筑剩余 ≥2 可建；每名玩家每种建筑 ≤1；建成后 `citySpacesUsed === 12` → `endTriggered`（`'city12'`，圈末结算） | 规则书 THE BUILDINGS「may be moved within the city」+ GAME END 第 2 条 |
| R16 | 工匠产出与特权 | 按选角者起顺时针逐人结算：玉米 `raw = 被占玉米田数`；其它 `raw = min(被占同种种植园数, 被占同种生产建筑殖民者数)`；`got = min(raw, 储备[g])` 先到先得；选角者特权（最后，产出全结算后）：若自己本次实际产出（Σgot）≥1，可额外取 1 桶 `raw ≥ 1 && 储备 > 0` 的货（可选放弃）；工厂：按本次 `got > 0` 的种类数取 `0/1/2/3/5` 金币 | 规则书 THE CRAFTSMAN + Factory 说明 |
| R17 | 商人阶段 | 选角者起顺时针每人 1 次卖 1 桶（可放弃，不回头）；条件：贸易站 `< 4` 且（该种不在贸易站 或 有被占办公处）；收入 = 价格 + 选角者 1 + 小市场 1 + 大市场 2（玉米价 0 也可卖）；满 4 立即结束阶段并在阶段末清空退回储备；<4 保留 | 规则书 THE TRADER + Notes + 市场/办公处说明 |
| R18 | 船长装货合法性 | 对每种持有货：同种已在某船 → 仅该船且未满；否则候选 = 所有空船，取 `k_e = min(持有量, 容量)`，**必须选 k 最大的空船**（并列任选）；`k = min(持有量, 空位)` 固定；同种不可分装多船；不可装已装其他种类或已满的船；存在合法动作必须装；多种可选时自由选 | 规则书 THE CAPTAIN「Loading/shipping rules」6 条 |
| R19 | 船长特权 / 港口 / 私港 | 选角者本阶段**第一次**装货（含私港）额外 +1 VP（最多 1 次）；港口：每次装货（含私港）额外 +1 VP；私港：每阶段 1 次，选 1 种自己的货把**全部**桶交回储备并得 `桶数 + 港口?1` VP，与公共船同种占用无关；使用私港即算本次装货回合 | 规则书 Harbor / Wharf 说明与例；R29 细化时机 |
| R20 | 船长阶段末仓储与清船 | 装货结束按选角者起顺时针逐人：风车留 1 桶任意种 + 被占仓库可整种保留 1/2/2 种（小仓库 1、大仓库 2，两者叠加共 3 种「全部桶」）；其余退回储备（玩家自选留哪些）；随后清空**恰好装满**的船（货回储备），部分装满与空船保留 | 规则书 Goods storage + Notes |
| R21 | 终局③与越界 VP | 每次发放 VP：`fromPool = min(amount, vpPool)`，`vpPool -= fromPool`，`player.vp += amount`；若 `vpPool` 变为 0 → `endTriggered`（`'vp_pool'`，圈末结算）；之后 `vpPool` 保持 0，全部 VP 记入 `player.vp`（记账分） | 规则书 GAME END 第 3 条 |
| R22 | 终局结算与平局 | 圈末排名：`score = vp + 全部建筑印刷 VP（含未占用）+ 被占大型建筑加分`；`score` 降序 → `金币 + 货物总桶数` 降序 → 并列同名次（顺延） | 规则书 GAME END + 平局段 |
| R23 | 大型建筑终局加分 | Guild Hall：拥有小生产（小靛蓝、小糖）×1 + 大生产（靛蓝、糖、烟草、咖啡）×2（看拥有不看占用）；Residence：`islandFilled ≤9/10/11/12 → 4/5/6/7`；Fortress：`floor(全部殖民者 / 3)` —— **Gate 2 修订**：按规则书 p.11 例，全部殖民者 =  plantations/quarries/buildings 驻守 + **圣胡安**（修正 Gate 1 措辞「不含圣胡安」）；Customs House：`floor(vp / 4)`（只按筹码/记账分）；City Hall：拥有全部紫色建筑（小型紫 + 大型紫，含自身）×1；五者均须**被占**才生效 | 规则书 p.11 Guild Hall / Residence / Fortress / Customs house / City hall 说明与例 |
| R24 | 建筑唯一性与库存 | 每名玩家每种建筑至多 1 栋；库存为 0 不能建；已建不可移除、不可改种类 | 规则书 THE BUILDINGS |
| R25 | 随机性边界 | 唯一随机：开局种植园牌堆洗混、弃牌堆洗回；由 `rngSeed` 派生；无骰子/暗抽 | `engine-core` 契约；R31 |
| R26 | 托管 / 超时 / 断线 | 每个决策点 `activePlayerIds` 恒为单元素；自动结算不产生额外决策点；`pickBotAction` 只对当前活跃玩家的合法动作做启发式选择 | `runtime.ts` / `rooms.ts`；§7 |
| R27 | 房间配置 | `meta.configOptions = { turnTimeoutSeconds: [60,120,180,300] }`、`defaultConfig = { turnTimeoutSeconds: 120 }`；2 人变体由房间人数自动启用；无额外配置项 | 与 gems / grid / habitat 一致 |
| R28 | 2 人选角指针 | 从总督起顺时针轮转直到每人选满 3 个：总督、对手、总督、对手、总督、对手；之后总督换手；圈末剩 1 张角色卡 +1 金币 | 官方 2 人变体 |
| **R29** | **私港（Wharf）使用时机与容量** | 玩家回合内只要自己持有 ≥1 桶任意货物且私港被占、本阶段未用，即可使用（**即使公共货船当前无法装下任何货**）；容量 11 不构成约束（5 种货物总储备最大 11）；使用私港计为本次装货回合；是否使用由玩家在该次决策中选择（公共船或私港选项二选一）。 | 规则书 Wharf「since he chooses to use his wharf」「imaginary ship can take any one good」+ 后文「except when he chooses to use his wharf」；`legalLoadOptions` 第 2 类 |
| **R30** | **船长轮转的跳过与终止** | 每次装货后从下一位起顺时针找「存在合法装货动作（公共船或未用私港且持有货物）」的玩家；没有合法动作的玩家自动跳过（不产生决策点）；整圈无人有合法动作 → 装货结束进入仓储。「能装必须装」= 存在合法动作时必须选一个执行，不允许放弃。 | 规则书 THE CAPTAIN「continues … as long as at least one player has goods he can load」；§4.6 |
| **R31** | **种植园牌堆表示与洗回随机** | 原版 5 叠混洗背面牌堆等价为单一 `plantationDeck`；牌堆耗尽需要补牌/抽牌时把 `plantationDiscard` 用 `createRng(seed + ':reshuffle:' + k)` 洗回，`k = ++reshuffleCount`（状态字段）；同 seed 同操作序列完全可复现。 | 规则书 PREPARATION「well shuffled in 5 face-down stacks」+ Notes；`engine-core` RNG 约定 |
| **R32** | **可选紫色建筑功能的自动化口径** | 纯增益且无负作用的被占建筑功能由引擎自动生效（视为拥有者选择使用，资源允许时）：Hospice / University 的殖民者获取、Factory 收入、Harbor 加分、小/大市场加价、Office 卖重种；涉及取舍的必须显式选择：Hacienda 抽牌、Construction Hut 取采石场、仓库仓储方案、私港。Hospice / University 的殖民者来源顺序：**储备优先，储备为 0 再从殖民者船**，都空则没有；未占建筑不生效。 | 规则书「A player is not required to use the special function …」+ 各建筑说明；简化决策点不改变任何合法结果 |
| **R33** | **自动推进与决策点** | `applyAction` 内自动跳过无决策玩家并完成自动结算（补正面行、补船、清船、圈末发金币/换总督、终局排名），推进到下一决策点才返回；每个有效动作 `actionSeq + 1`；`SELECT_ROLE` 选到 Prospector 或行动阶段开局即无决策时，在同一 `applyAction` 内继续推进到下一决策点或直接进入下一圈/`GAME_OVER`。 | 平台 `activePlayerIds` 单元素契约；界面 `decisionKey = round|phase|activePlayerId|actionSeq` |
| **R34** | **市长取船「放弃」的精确语义** | 取船阶段：未放弃者按顺时针各取 1 名直到船空；放弃即退出本阶段取船、不可回头；若船未空而全员已放弃，剩余殖民者留在船上；随后市长补船按 `need = max(人数, 建筑空圈总数)` 从储备**再加入 `need` 名**到船上（不扣除船上剩余）。 | 承接 R12 已确认口径；规则书「the mayor puts new colonists on the colonist ship … minimum = number of players」 |

---

## 9. 边界用例清单（Gate 5 单测必须逐条覆盖）

> `R*` 列为对应裁决；所有「非法」用例同时断言 `applyAction` 返回 `valid:false` 且 `state` 深比较不变。

| 编号 | 场景 | 期望 | R |
| :--- | :--- | :--- | :--- |
| E1 | 2/3/4 人 `setup` | 起始金币 3/2/3；起始种植园按座位；`faceup` 3/4/5；`deck` 30/43/41；采石场 5/8/8；货船 [4,6]/[4,5,6]/[5,6,7]；殖民者 40+2 / 55+3 / 75+4；`vpPool` 65/75/100；建筑库存合计 29/49/49；`rolesInPlay` 7/6/7；`phase='ROLE_SELECT'`、`governorSeat=0`、`activeSeat=0` | R2–R6, R27 |
| E2 | 同 seed 两次 `setup` | 深比较全等；不同 seed 牌堆/正面行不同 | R25/R31 |
| E3 | 守恒不变量（setup 后 2/3/4 人） | `checkInvariants` 12 条全过（§6.7） | R25 |
| E4 | `normalizeConfig` | 非法超时值回落 120；合法 60/120/180/300 保持；非对象回落默认 | R27 |
| E5 | 选角校验 | 非当前选角者 / 已选走角色 / 3 人局选 Prospector / 未知角色 → 非法 | R3/R7 |
| E6 | 选角拿金币 | 卡上金币在选中时全部加入选角者并清零；`picksThisRound` +1 | R8 |
| E7 | Prospector | 选角者得卡上金币 + 银行 1 金币；无行动阶段；同一次 `applyAction` 即推进到下一选角者/圈末 | R8/R33 |
| E8 | 3/4 人整圈 | 从总督起每人 1 次；最后一人角色阶段结束后圈末：未选 3 张各 +1；总督左移；`round+1`；`ROUND_ENDED` + `ROUND_START` | R6/R7 |
| E9 | 2 人选角配额 | 顺序 G,O,G,O,G,O；各 3 张；1 张未选 +1；总督换手；第 4 次选角时 G/O 都已选满不会出现 | R3/R28 |
| E10 | 已选角色卡本圈不可再选 | 下一选角者尝试选同一张 → 非法 | R7 |
| E11 | 选角阶段非法行动者 | 非选角者 `SELECT_ROLE` → `NOT_YOUR_TURN` | R33 |
| E12 | 拓荒者选角者取采石场 | `quarrySupply-1`、`island.quarries+1`、事件 `TILE_TAKEN(source:'quarry')`；非选角者无小屋不能取采石场（非法） | R10 |
| E13 | 简陋小屋取采石场 | 有被占小屋的非选角者可取；采石场堆为 0 时非法；小屋未占（0 殖民者）不可用 | R10/R11 |
| E14 | 拓荒者每人 1 块 + 顺序 | 从选角者起顺时针逐人 1 次；放弃合法；`activeSeat` 依次轮转 | R7/R10 |
| E15 | 补正面行 | 未取正面牌进弃牌堆；抽 `n+1` 张；`TILES_REPLENISHED` 的 `discarded`/`drawn` 正确；正面行 = 新抽牌 | R10 |
| E16 | 牌堆耗尽洗回 | 牌堆不足时先画完牌堆再洗弃牌堆继续；`reshuffleCount` 递增；同 seed 结果可复现；两堆都空则正面行留空 | R10/R31 |
| E17 | 岛格已满玩家 | `islandFilled === 12` 时该玩家在拓荒者阶段被自动跳过（不进入 Hacienda/Pick）；不可取任何板块 | R10/R33 |
| E18 | 庄园抽牌 | `draw:true` → 牌堆顶 1 张立即入岛、不触发 Hospice、不入正面行/弃牌堆；`draw:false` → 直接进入取牌；牌堆为空时庄园步骤不出现 | R11 |
| E19 | 庄园 + 简陋小屋选角者 | 先抽庄园 1 张后再正常取牌；仍只能取 1 块采石场或 1 张正面牌；不能因小屋多取第二块采石场 | R11 |
| E20 | 庄园抽满 12 格 | 抽牌后 `islandFilled === 12` → 本次正常取牌自动跳过，轮到下一位 | R10/R11/R33 |
| E21 | 收容所（Hospice） | 正常取种植园/采石场后：有被占收容所 → 从储备取 1 名（储备 0 则从殖民者船）放上该块；庄园盲抽块不触发；储备与船都 0 时无效果；殖民者总数守恒 | R11/R32 |
| E22 | 板块不可移除 | 状态内不存在移除岛屿板块的动作；`island.plantations`/`quarries` 只增；`staffed` 仅在市长阶段可变 | R10/R12 |
| E23 | 市长特权 | 选角者从储备取 1 放入待安置池；`colonistSupply === 0` 时无特权且不报错 | R12/R13 |
| E24 | 市长取船顺序与放弃 | 从选角者起顺时针逐人 `MAYOR_TAKE`；`take:true` 船 −1、该玩家 `sanJuan+1`；`take:false` 退出本阶段取船且不可再被轮到；船空或全员放弃即结束取船 | R12/R34 |
| E25 | 市长取船剩余 | 船未空而全员放弃：剩余留在 `colonistShip`；随后补船 `colonistShip += need`（叠加） | R34 |
| E26 | 市长安置自动情形 | `T ≥ C` 自动填满全部圈、剩余进圣胡安；`T === 0` 自动全 0；`C === 0 && T > 0` 自动全进圣胡安；均不产生 `MAYOR_PLACE` 决策 | R12/R33 |
| E27 | 市长安置决策 | `0 < T < C` 进入 `MAYOR_PLACE`；合法分配须 `P = T` 且无圣胡安；修改旧驻守位置合法（重排）；校验失败（P≠min(T,C)、超过已放田数、超过建筑圈数、指定未拥有建筑、未知 ID）→ 非法且状态不变 | R12 |
| E28 | 市长补船 `need` | `need = max(n, 建筑空圈总数)`；不含种植园/采石场空圈；储备足够时 `supply -= need`、`ship += need`，事件 `shortfall:false` | R13 |
| E29 | 终局① | 储备 `< need`：`endTriggered=true`、`endReasons` 含 `'colonists'`；储备全部放上船（`supply=0`、`ship += 原储备`）；本圈继续，圈末 `GAME_OVER` | R13/R21/R22 |
| E30 | 市长阶段殖民者守恒 | 阶段前后 `checkInvariants` 殖民者等式成立；`totalColonists` 与 `staffed+sanJuan` 一致 | R12 |
| E31 | 建筑成本公式 | 3 座被占采石场：`bld_construction_hut` 1 / `bld_office` 3 / `bld_harbor` 5 / `bld_city_hall` 7；选角者再 −1（下限 0）；非选角者无 −1；`bld_small_indigo`（成本 1、列 1）在 1 采石场 + 选角者时 → 0 | R14 |
| E32 | 建筑师顺序与放弃 | 从选角者起顺时针每人 1 次 `BUILDER`；`BUILDER_PASS` 合法；无可建建筑玩家自动跳过；选角者放弃不得 1 金币 | R8/R14/R33 |
| E33 | 建造校验 | 库存 0 / 已拥有同种 / 现金不足 / 小建筑 `freeSpaces=0` / 大建筑 `freeSpaces=1` / 未知建筑 → 非法且状态不变 | R14/R15/R24 |
| E34 | 建造结算 | `doubloons -= cost`、`buildingSupply-1`、`buildings.push`、`citySpacesUsed += 1|2`；事件 `BUILDING_BUILT` 的折扣字段正确 | R14/R15 |
| E35 | 终局② | 小建筑 11→12 或大建筑 10→12：`endTriggered=true`、`endReasons` 含 `'city12'`；之后本圈仍可继续选角/行动；圈末 `GAME_OVER` | R15/R22 |
| E36 | 库存上限 | 2 人局生产建筑每种 2 座：两座被买后 `buildingSupply=0`，第三方（不存在）/后续不可再建；3/4 人局小靛蓝 4 座等按 `data-appendix` | R4/R24 |
| E37 | 学府（University） | 建造者拥有被占学府 → 新建建筑立即得 1 殖民者（储备优先，储备 0 则从殖民者船）；多圈建筑只 1 名；未占学府不触发；储备与船都 0 则无 | R32 |
| E38 | 工匠产出公式 | 玉米 = 被占玉米田数（无建筑）；靛蓝/糖/烟草/咖啡 = `min(被占同种田, 被占同种建筑殖民者数)`；例：4 块被占糖田 + 3 圈被占糖厂 → 3 糖 | R16 |
| E39 | 工匠顺序与储备耗尽 | 选角者起顺时针依次产出；`got = min(raw, supply)`；储备先到先得；`GOODS_PRODUCED` 每玩家 1 条 | R16 |
| E40 | 工匠特权资格 | 选角者 `Σgot ≥ 1` 且存在 `raw ≥ 1 && supply > 0` → 进入 `CRAFTSMAN`；`Σgot === 0`（全被储备耗尽）→ 无特权、不进入阶段；`good:null` 放弃合法；非法 good（`raw=0` 或 `supply=0`）→ 非法 | R16/R8 |
| E41 | 工厂（Factory） | 被占工厂按 `got>0` 种类数 → 2/3/4/5 种给 1/2/3/5 金币；≤1 种 0；未占 0；按实际产出（储备不足时种类减少） | R16/R32 |
| E42 | 商人价格 | `price = 基价 + 选角者?1 + 小市场?1 + 大市场?2`；双市场 +3；玉米 0 也可卖；非卖者不得加成；特权只在选角者实际卖出时给 | R17 |
| E43 | 贸易站限制 | 贸易站满 4 不可卖；同种已在贸易站：无被占办公处非法，有则合法；满 4 时阶段**立即**结束（后续玩家不再轮到） | R17 |
| E44 | 贸易站清空 | 阶段末恰 4 桶 → 全部退回对应储备并清空（含重复种类逐个退回）；<4 保留（含重复）；事件 `TRADING_HOUSE_EMPTIED` | R17 |
| E45 | 商人顺序与跳过 | 选角者起顺时针每人 1 次；放弃后不回头；无可卖货者自动跳过不产生决策点 | R17/R33 |
| E46 | 船长基础装货 | 能装必须装（无 pass 选项）；每次 1 种；装桶数 = `min(持有, 空位)` 固定；`goods -= k`、`ship.count += k`、`ship.kind = good` | R18 |
| E47 | 同种只能在一艘船 | 同种已某船（未满）→ 只能装该船；该船满则不能装该种；不可装到空船；不可装已装其他种的船或满船 | R18 |
| E48 | 多空船必须选装最多 | 规则书例：持有 2 玉米 6 糖，船 5 空 / 6（3 玉米）/ 7 空 → 糖仅可装 7 格船（6 桶）；玉米只可装 6 格船（2 桶）；选糖时不可选 5 格船；并列（持有 ≤ 最小空船容量）时任一空船合法 | R18 |
| E49 | 轮转与多次轮到同一人 | 按规则书四人例：Anna 装糖(7)→Bob 装糖(1)→Chris 烟草(1)→David 玉米(1)→Anna 玉米(2)→Bob 烟草(3)→无人可装结束；无合法动作玩家自动跳过；同一玩家可多次轮到 | R18/R30 |
| E50 | 船长特权 | 选角者首次装货（船或私港）+1 VP 仅一次；第二次不 +1；选角者从未装货则无；非选角者无 | R19 |
| E51 | 港口（Harbor） | 被占港口每次装货（船或私港）额外 +1 VP，多次装货多次 +1；未占不触发 | R19/R32 |
| E52 | VP 池耗尽（终局③） | 例：`vpPool=2`，装 3 桶 → `vpPool=0`、`player.vp += 3`、`endTriggered=true`、`endReasons` 含 `'vp_pool'`；之后再次装货 `vp` 照加、`vpPool` 保持 0、不重复触发；圈末 `GAME_OVER` | R21 |
| E53 | 私港（Wharf） | 有被占私港且未用：可选 `CAPTAIN_WHARF` 任一持有种，全部桶回储备并得 `桶数 + 港口?1 + 选角者特权?1` VP；每阶段限 1 次（第二次无该选项/非法）；同种已在公共船也可用；用后 `wharfUsed=true`；无货不可用；未占私港不可用；`CAPTAIN_LOAD` 与 `CAPTAIN_WHARF` 二选一 | R19/R29 |
| E54 | 私港在无船可装时可用 | 所有船都满/冲突时，持有被占私港且未用的玩家仍可装货（`legalLoadOptions` 含 wharf 选项），阶段不结束；用完后若无人可装才进入仓储 | R29/R30 |
| E55 | 船长阶段结束判定 | 整圈扫描无任何玩家有合法装货选项（含私港）→ `CAPTAIN_STORE`（或直接全员可保留 → 清船） | R30/R33 |
| E56 | 仓储全部保留自动跳过 | 无仓库且持有 1 桶 / 小仓库持有 1 种任意桶 / 大仓库持有 ≤2 种 / 双仓库 ≤3 种 / W+1 种且被排除种恰 1 桶 → 不产生 `CAPTAIN_STORE` 决策，货物不变 | R20/R33 |
| E57 | 仓储决策校验 | 1 种无仓库持有 3 桶 → 必须决策；`warehouseKinds` 超 W、含未持有种、重复 → 非法；`windroseGood` 未持有或与仓库种重复 → 非法；保留 = 仓库种全部桶 + 风车种 1 桶；其余回储备；事件 `GOODS_STORED` 正确 | R20 |
| E58 | 双仓库 3 种 + 风车 | 小仓库 + 大仓库（共 3 种）持 4 种货 → 3 种全留 + 第 4 种 1 桶进风车，其余退回；四种数量精确核对 | R20 |
| E59 | 清空满船 | 阶段末恰好 `count === capacity` 的船清空回储备并置 `kind=null, count=0`；部分装满与空船保留 `kind/count`；事件 `SHIPS_UNLOADED` 只列满船 | R20 |
| E60 | 结算计分 | 构造各大型建筑被占/未占：未占无加分；Guild Hall（小生产 ×1 + 大生产 ×2）；Residence 9/10/11/12 → 4/5/6/7（≤9 含 0）；Fortress 含圣胡安殖民者 `floor(n/3)`（例 20 → 6）；Customs House 只按 `vp` `floor(vp/4)`（例 23 → 5）；City Hall 紫色建筑含自身；`score = vp + buildingVp + largeBonus`；建筑印刷分未占照计 | R22/R23 |
| E61 | 平局排名 | 同分时 `doubloons + 货物桶数` 高者在前；两者都同 → 并列同 rank，后续顺延（1,1,3）；`details` 各字段数值正确 | R22 |
| E62 | 视图隐藏 VP | 本人视图见 `vp`；他人视图 `vp === null`；观战 `viewerId=null` 全员 `vp === null`；`GAME_OVER` 后全员可见；`PlayerView` 无牌堆/弃牌堆内容，只有 `deckCount`/`discardCount`；`hints` 只对 `youId` | R9 |
| E63 | 非法操作不改状态 | 每个阶段构造至少 2 条非法动作（错行动者 / 错阶段 / 非法参数），断言 `valid:false` 且 state 深比较不变 | R33 |
| E64 | 托管整局（2/3/4 人） | 各 ≥20 个 seed：`pickBotAction` 全程返回合法动作并到达 `GAME_OVER`；每步 `checkInvariants` 通过；无停滞（动作数有上限断言 < 2000） | R26 |
| E65 | 2 人变体完整局 | 2 人 seed：每圈 6 次选角 ×3 人配额、2 艘船、1 张未选 +1；`ROUND_ENDED.unselected.length === 1`；`GAME_OVER` 排名正确 | R3/R4/R28 |
| E66 | 圈末终局各触发路径 | 分别构造 `'colonists'` / `'city12'` / `'vp_pool'` 触发后仍走完本圈其余选角与行动，再在 `ROUND_ENDED` 后进入 `GAME_OVER`；未触发时进入下一圈 | R13/R15/R21/R22 |
| E67 | 性能 | 4 人局 `pickBotAction` 单步 < 5ms；整局托管（约 150–300 动作）< 500ms；`getPlayerView` 序列化 < 8KB | §6.8 |

---

## 10. 平台对接与交付物（Gate 4 通过后执行）

- **`meta`**：`{ id: 'island_core', minPlayers: 2, maxPlayers: 4, defaultSkinId: 'island_core.cat_patisserie', defaultConfig: { turnTimeoutSeconds: 120 }, configOptions: { turnTimeoutSeconds: [60, 120, 180, 300] } }`。
  - `defaultSkinId` 仅历史字段；该玩法默认主题由 `themes/cat_patisserie/packs/island_core.json` 的 `isDefault: true` 决定（两主题均有 pack；`cat_patisserie` 默认）。
  - **无新增房间配置项**：2 人变体按房间人数自动启用；超时选项复用平台 `turnTimeoutSeconds` 通道。
- **主题槽位（新增可选字段，v3.3 增量，见 [theme-island.md](../../design/theme-island.md) §6）**：
  - `vocabulary.goods`（5）、`vocabulary.islandTiles`（6）、`vocabulary.buildings`（23）、`vocabulary.roles`（7）、`vocabulary.terms` 追加、`vocabulary.ui` 文案；
  - `tokens.color.goods`（5 组 main/soft）、`tokens.color.tiles`（6 组 main/soft）、`tokens.color.player`（4 色）；
  - `assets.goodsIcons`、`tileIcons`、`buildingIcons`、`roleIcons`、`ships`、`misc` 等（Gate 6 资产清单见主题规范 §5）。
- **规则包**：`packages/games/island-core/`（`package.json`、`src/{types,data,engine,index}.ts`、`test/island-core.test.ts`）。
- **接入点**：`tsconfig.json`（paths + include）、`vitest.config.ts`（alias）、`apps/server/package.json`（依赖）、`apps/server/src/rooms.ts`（`GAME_PLUGINS` 加 `island_core`）、`apps/web/src/games/registry.ts`（`GAME_SCREENS` 加 `island_core`）、`tools/vocab-check.ts`（`GAMEPLAY_WORDS` 加新玩法词）、`tools/theme-check.ts`（新增 `ISLAND_*` 常量与 `gameId === 'island_core'` 分组校验）、`tools/gen-island-assets.mjs`、`tools/e2e-island.ts` + 根 `package.json` 的 `e2e:island`。
- **界面**：`apps/web/src/games/island-core/ui/`（`IslandGameScreen.tsx`、`parts.tsx`、`dialogs.tsx`、`helpers.ts`、`icons.tsx`、`IslandResultScreen.tsx`、`island.css`；结构见 [ui-wireframes.md](./ui-wireframes.md)）。
- **服务端零改动**（`GAME_PLUGINS` 一行注册除外）；玩家/房间/断线重连/超时托管/结算积分/主题装备全沿用。
