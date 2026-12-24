# island_core 数据附录（data-appendix）

> 只写数值与抽象 ID，不写主题文案。所有数值与 `packages/games/island-core/src/data.ts` 1:1 对应。
> 规则版本：**2002 原版基础版**（alea / Rio Grande Games 官方英文规则书 12 页 + 官方 Alea 2 人变体）；不含扩充 I/II，不采用社区平衡修订（裁决 `R1`）。
> 人数范围：**2–4 人**（`R2`）；5 人配件只在 §5 留档，不建模。规则与裁决见 [rules-and-state-spec.md](./rules-and-state-spec.md)，来源核对见 [rules-research-and-rulings.md](./rules-research-and-rulings.md)。
> 状态：Gate 2 设计稿（2026-12-21）；Gate 5 规则包已按原版印刷值核对回填（2026-12-22：8 种小型紫建筑殖民者圈统一修正为 1，§3/§8 已同步）；待 Gate 6 / Gate 9 复核。

**常量 ID 顺序（与 `data.ts` 导出数组一致）**

| 常量 | 值 |
| :--- | :--- |
| `GOOD_IDS` | `['good_corn', 'good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee']` |
| `PLANTATION_IDS` | `['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee']` |
| `ISLAND_TILE_IDS` | `[...PLANTATION_IDS, 'quarry']` |
| `ROLE_IDS` | `['role_settler', 'role_mayor', 'role_builder', 'role_craftsman', 'role_trader', 'role_captain', 'role_prospector']` |
| `BUILDING_IDS` | §3 表自上而下 23 个 `bld_*` |
| `END_REASONS` | `['colonists', 'city12', 'vp_pool']` |

---

## 1. 货物表（5 种，50 桶）

| ID | 基价 `GOOD_PRICE` | 3/4 人储备 `goodsSupply` | 2 人储备 | 生产建筑 `PRODUCTION_BUILDING` | 来源种植园 | 备注 |
| :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| `good_corn` | 0 | 10 | 8 | —（无需建筑） | `plant_corn` | 玉米售价 0 也可卖出（有市场/特权时照常加成，R17） |
| `good_indigo` | 1 | 11 | 9 | `bld_indigo` | `plant_indigo` | — |
| `good_sugar` | 2 | 11 | 9 | `bld_sugar` | `plant_sugar` | — |
| `good_tobacco` | 3 | 9 | 7 | `bld_tobacco` | `plant_tobacco` | — |
| `good_coffee` | 4 | 9 | 7 | `bld_coffee` | `plant_coffee` | — |

**合计**：3/4 人 `10 + 11 + 11 + 9 + 9 = 50` ✓；2 人（每种移出 2 桶）`8 + 9 + 9 + 7 + 7 = 40` ✓

> 货物无库存上限（风车/仓库只影响船长阶段末能保留多少，R20）；交易站 4 格、货船上各桶数计入守恒式（规则 §6.7-1）。

---

## 2. 岛屿板块表（58 块 = 50 种植园 + 8 采石场）

| ID | 类别 | 3/4 人数量 `plantationCounts` / `quarryCount` | 2 人数量 | 2 人移出 | 备注 |
| :--- | :--- | ---: | ---: | ---: | :--- |
| `plant_corn` | 种植园 | 10 | 7 | 3 | 无生产建筑即可产出玉米（R16） |
| `plant_indigo` | 种植园 | 12 | 9 | 3 | 配 `bld_indigo` / `bld_small_indigo` |
| `plant_sugar` | 种植园 | 11 | 8 | 3 | 配 `bld_sugar` / `bld_small_sugar` |
| `plant_tobacco` | 种植园 | 9 | 6 | 3 | 配 `bld_tobacco` |
| `plant_coffee` | 种植园 | 8 | 5 | 3 | 配 `bld_coffee` |
| **种植园小计** | | **50** | **35** | **15** | |
| `quarry` | 采石场（独立板块，不是 `plant_*`） | 8 | 5 | 3 | 只影响建筑成本折扣（R14），不可产出货物 |

**合计**：3/4 人 `50 + 8 = 58` ✓；2 人 `35 + 5 = 40` ✓（移出 `15 + 3 = 18` 块）

### 2.1 开局板块去向（守恒式）

| 人数 | 种植园总数 | 起始种植园（发到玩家岛上） | 正面行 `faceupCount = n + 1` | 种植园牌堆 `plantationDeck`（洗混后 = 总数 − 起始 − 正面） | 采石场堆 `quarryCount` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2 | 35 | 2 | 3 | `35 − 2 − 3 = 30` | 5 |
| 3 | 50 | 3 | 4 | `50 − 3 − 4 = 43` | 8 |
| 4 | 50 | 4 | 5 | `50 − 4 − 5 = 41` | 8 |

- **起始种植园**（按座位 `0..n−1` 顺时针，`startingPlantations`）：2 人 `['plant_indigo', 'plant_corn']`；3 人 `['plant_indigo', 'plant_indigo', 'plant_corn']`；4 人 `['plant_indigo', 'plant_indigo', 'plant_corn', 'plant_corn']`。
- 牌堆只含 5 种种植园（`PlantationId`，不含 `quarry`）；`plantationDeck[0]` 为牌堆顶。
- 拓荒者阶段补正面行：`drawPlantTiles(n + 1)`；牌堆空且弃牌堆非空时洗回，随机源 `createRng(seed + ':reshuffle:' + k)`，`k = ++reshuffleCount`（R31）；两堆都空则正面行可少于 `n + 1` 张。

---

## 3. 建筑表（23 种，49 座）

> 类别：`production`（生产，非紫）/ `small_violet`（小型紫）/ `large_violet`（大型紫，占 2 格城市格）。
> 每条建筑的「能力要点」是规则语义（规则包只实现语义，玩家可见名与说明文本由主题包 `vocabulary.buildings[id]` 提供）。
> 成本、印刷 VP、列、殖民者圈、城市格均为棋子印刷值；`R1` 不采用任何平衡修订（Factory 成本 7、University 成本 8）。

| ID | 类别 | 成本 | 印刷 VP | 列 | 殖民者圈（容量） | 城市格 | 库存 3/4 人 | 库存 2 人 | 能力要点 |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `bld_small_indigo` | production | 1 | 1 | 1 | 1 | 1 | 4 | 2 | 被占时，与同种被占种植园配对，至多产 1 靛蓝 |
| `bld_small_sugar` | production | 2 | 1 | 1 | 1 | 1 | 4 | 2 | 被占时，与同种被占种植园配对，至多产 1 糖 |
| `bld_indigo` | production | 3 | 2 | 2 | 3 | 1 | 3 | 2 | 被占时，与同种被占种植园配对，至多产 3 靛蓝 |
| `bld_sugar` | production | 4 | 2 | 2 | 3 | 1 | 3 | 2 | 被占时，与同种被占种植园配对，至多产 3 糖 |
| `bld_tobacco` | production | 5 | 3 | 3 | 3 | 1 | 3 | 2 | 被占时，与同种被占种植园配对，至多产 3 烟草 |
| `bld_coffee` | production | 6 | 3 | 3 | 2 | 1 | 3 | 2 | 被占时，与同种被占种植园配对，至多产 2 咖啡 |
| `bld_small_market` | small_violet | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 被占时，自己每卖出 1 桶 +1 金币（R17） |
| `bld_hacienda` | small_violet | 2 | 1 | 1 | 1 | 1 | 2 | 1 | 被占时，拓荒者回合可先盲抽牌堆顶 1 张并立即放上岛（不触发收容所，R11） |
| `bld_construction_hut` | small_violet | 2 | 1 | 1 | 1 | 1 | 2 | 1 | 被占时，非选角者拓荒者回合可取 1 块采石场代替正面种植园（采石场堆空则不可，R10/R11） |
| `bld_small_warehouse` | small_violet | 3 | 1 | 1 | 1 | 1 | 2 | 1 | 被占时，船长阶段末除风车 1 桶外，可整种保留 1 种货的全部桶（R20） |
| `bld_hospice` | small_violet | 4 | 2 | 2 | 1 | 1 | 2 | 1 | 被占时，拓荒者放下本次**正常取得**的那 1 块后，从储备（空则从殖民者船）取 1 名殖民者放上该块（R11/R32） |
| `bld_office` | small_violet | 5 | 2 | 2 | 1 | 1 | 2 | 1 | 被占时，商人阶段可卖贸易站里已有的同种货（满 4 仍不可卖，R17） |
| `bld_large_market` | small_violet | 5 | 2 | 2 | 1 | 1 | 2 | 1 | 被占时，自己每卖出 1 桶 +2 金币（可与小市场叠加为 +3，R17） |
| `bld_large_warehouse` | small_violet | 6 | 2 | 2 | 1 | 1 | 2 | 1 | 被占时，船长阶段末除风车 1 桶外，可整种保留 2 种货的全部桶（与小仓库合计 3 种，R20） |
| `bld_factory` | small_violet | 7 | 3 | 3 | 1 | 1 | 2 | 1 | 被占时，工匠阶段按本次**实际产出**种类数取 `FACTORY_INCOME` 金币：2/3/4/5 种 → 1/2/3/5、1 种 → 0（只看品种数不看桶数，R16） |
| `bld_university` | small_violet | 8 | 3 | 3 | 1 | 1 | 2 | 1 | 被占时，建筑师阶段建成后从储备（空则从殖民者船）取 1 名殖民者放到刚建的建筑上（多圈也只 1 名，R32） |
| `bld_harbor` | small_violet | 8 | 3 | 3 | 1 | 1 | 2 | 1 | 被占时，自己每次装货（公共船或私港）+1 VP（R19） |
| `bld_wharf` | small_violet | 9 | 3 | 3 | 1 | 1 | 2 | 1 | 被占时，船长阶段每阶段 1 次：把 1 种自己的货**全部**桶交回储备并照常计分，视为一次装货（R19/R29） |
| `bld_guild_hall` | large_violet | 10 | 4 | 4 | 1 | 2 | 1 | 1 | 被占时终局加分：拥有的小生产建筑 ×1 + 大生产建筑 ×2（看拥有不看占用，R23） |
| `bld_residence` | large_violet | 10 | 4 | 4 | 1 | 2 | 1 | 1 | 被占时终局加分：`RESIDENCE_BONUS[islandFilled]`，≤9→4 / 10→5 / 11→6 / 12→7（R23） |
| `bld_fortress` | large_violet | 10 | 4 | 4 | 1 | 2 | 1 | 1 | 被占时终局加分：`floor(totalColonists / 3)`，含圣胡安/待安置池（R23 修订） |
| `bld_customs_house` | large_violet | 10 | 4 | 4 | 1 | 2 | 1 | 1 | 被占时终局加分：`floor(vp / 4)`，只按筹码/记账分（R23） |
| `bld_city_hall` | large_violet | 10 | 4 | 4 | 1 | 2 | 1 | 1 | 被占时终局加分：拥有的紫色建筑总数（小型紫 + 大型紫，含自身）×1（R23） |

> **殖民者圈与容量口径**：每栋建筑都有殖民者圈，圈数即容量 `BUILDING_CAPACITY`——生产建筑 `bld_small_indigo=1, bld_small_sugar=1, bld_indigo=3, bld_sugar=3, bld_tobacco=3, bld_coffee=2`（同时是该建筑产出的殖民者上限，§2.3），12 种小型紫各 `1`，5 种大型紫各 `1`（与规则书 p.11「five large buildings score the extra victory points only when they are occupied」、开源实现 `Building.scala` 与 Fandom 表一致）。占用 = `colonists ≥ 1`（不是占满）；大型紫占 2 格城市格（`BUILDING_SPACES = 2`）但仍为 1 个殖民者圈，终局加分（R23）按 `isOccupied = colonists ≥ 1` 判定。

**分类小计与守恒**

| 类别 | 种数 | 库存 3/4 人 | 库存 2 人 | 印刷 VP 合计（3/4 人库存） | 印刷 VP 合计（2 人库存） |
| :--- | ---: | ---: | ---: | ---: | ---: |
| production | 6 | `4 + 4 + 3 + 3 + 3 + 3 = 20` | `6 × 2 = 12` | `4·1 + 4·1 + 3·2 + 3·2 + 3·3 + 3·3 = 38` | `2·(1+1+2+2+3+3) = 24` |
| small_violet | 12 | `12 × 2 = 24` | `12 × 1 = 12` | `2·(1+1+1+1+2+2+2+2+3+3+3+3) = 48` | `24` |
| large_violet | 5 | `5 × 1 = 5` | `5 × 1 = 5` | `5 × 4 = 20` | `20` |
| **合计** | **23** | **49** | **29** | **106** | **68** |

- 库存守恒：`20 + 24 + 5 = 49` ✓；`12 + 12 + 5 = 29` ✓（2 人移出生产 6 种各 2 座 = 8 + 小型紫 12 种各 1 座 = 12，共 20 座）。
- 按列（`BUILDING_COLUMN`）：列 1 六栋（成本 1/2/1/2/2/3）、列 2 六栋（成本 3/4/4/5/5/6）、列 3 六栋（成本 5/6/7/8/8/9）、列 4 五栋（成本 10）→ `6 + 6 + 6 + 5 = 23` ✓。
- 城市格上限：每人 `12` 格（`ISLAND_SPACES = CITY_SPACES = 12`）。

**派生分类常量**

| 常量 | 值 |
| :--- | :--- |
| `SMALL_PRODUCTION_IDS` | `['bld_small_indigo', 'bld_small_sugar']`（Guild Hall ×1、被小生产配对的同种田） |
| `LARGE_PRODUCTION_IDS` | `['bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee']`（Guild Hall ×2） |
| `LARGE_BUILDING_IDS` | `['bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house', 'bld_city_hall']` |
| `PRODUCTION_BUILDING` | `{ good_indigo: 'bld_indigo', good_sugar: 'bld_sugar', good_tobacco: 'bld_tobacco', good_coffee: 'bld_coffee' }`（玉米无） |
| `SMALL_PRODUCTION_PAIR` | `{ good_indigo: 'bld_small_indigo', good_sugar: 'bld_small_sugar' }`（仅说明用；产能不能替代大建筑的圈数，R16） |

---

## 4. 角色表（7 种，实体 8 张 = 6 + 2 张 Prospector）

| ID | 2 人 | 3 人 | 4 人 | 行动阶段 `phase` | 选角者特权 | 行动要点 |
| :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `role_settler` | ✓ | ✓ | ✓ | `SETTLER_HACIENDA` / `SETTLER_PICK` | 取 1 块采石场**或** 1 张正面种植园（二选一，可放弃） | 其余玩家顺时针各取 1 张正面种植园（被占简陋小屋者可改取采石场）；结算后弃未取正面牌并补 `n + 1` 张（R10/R11） |
| `role_mayor` | ✓ | ✓ | ✓ | `MAYOR_TAKE` / `MAYOR_PLACE` | 先从殖民者储备取 1 名放入自己的待安置池（储备 0 则无，R13） | 逐人从殖民者船取 1 名（可放弃）→ 逐人重排-安置全部殖民者 → 补船（R12/R34） |
| `role_builder` | ✓ | ✓ | ✓ | `BUILDER` | 亲自实际建造时少付 1 金币（不建不得，R8/R14） | 每人 1 次建造机会（可放弃）；小建筑 1 格、大型 2 格；`citySpacesUsed === 12` 触发终局②（R15） |
| `role_craftsman` | ✓ | ✓ | ✓ | `CRAFTSMAN`（仅选角者额外 1 桶） | 本次自己的总产出 ≥ 1 时，额外取 1 桶自己能生产且储备 > 0 的货（可放弃） | 进入角色时立即按选角者起顺时针为全员自动结算产出（储备先到先得，R16） |
| `role_trader` | ✓ | ✓ | ✓ | `TRADER` | 自己实际卖出时 +1 金币/桶 | 每人 1 次卖出（可放弃）；贸易站 `< 4`；同种重复需被占 `bld_office`；满 4 阶段立即结束并清空（R17） |
| `role_captain` | ✓ | ✓ | ✓ | `CAPTAIN` / `CAPTAIN_STORE` | 本阶段**第一次**装货（公共船或私港）额外 +1 VP（最多 1 次） | 强制装货（存在合法动作必须选一项）；每阶段末需保留方案者进 `CAPTAIN_STORE`，最后清空恰好装满的船（R18–R20/R29/R30） |
| `role_prospector` | ✓（1 张） | ✗ | ✓（1 张） | 无（同一次 `SELECT_ROLE` 内推进） | 拿卡上全部金币 + 从银行取 1 金币（R8） | 3 人局移出两张 Prospector；2 人在玩 7 张（移出 1 张 Prospector）；4 人同 |

**在玩张数 / 每圈配额**

| 人数 | 在玩角色卡 `roleTypesInPlay` | 张数 | `roleQuota`（每人每圈选角数） | 每圈选中张数 | 每圈未选张数（各 +1 金币） |
| :--- | :--- | ---: | ---: | ---: | ---: |
| 2 | 6 个非 Prospector + 1 张 Prospector | 7 | 3 | `2 × 3 = 6` | 1 |
| 3 | 仅 6 个非 Prospector | 6 | 1 | `3 × 1 = 3` | 3 |
| 4 | 6 个非 Prospector + 1 张 Prospector | 7 | 1 | `4 × 1 = 4` | 3 |

\* 8 张实体角色卡 − 在玩张数：2 人移出 1 张 Prospector，3 人移出 2 张 Prospector，4 人移出 1 张 Prospector ✓。`roles` 状态固定 7 个键；不在玩的角色卡恒 `doubloons = 0, selectedBy = null`。

---

## 5. 价格 / 常量 / 人数变体表

### 5.1 静态常量

| 常量 | 值 | 说明 |
| :--- | :--- | :--- |
| `GOOD_PRICE` | `{ good_corn: 0, good_indigo: 1, good_sugar: 2, good_tobacco: 3, good_coffee: 4 }` | 基础售价；卖出价 = 基价 + 选角者?1 + 小市场?1 + 大市场?2（R17） |
| `FACTORY_INCOME` | `[0, 0, 1, 2, 3, 5]` | 下标 = 本次实际产出种类数 0..5（0/1 种 0、2 种 1、3 种 2、4 种 3、5 种 5；R16） |
| `COLUMN_QUARRY_LIMIT` | `[1, 2, 3, 4]` | 列 1..4（下标 `col − 1`）的采石场折扣上限（R14） |
| `RESIDENCE_BONUS` | 已填岛格 `0..9 → 4`，`10 → 5`，`11 → 6`，`12 → 7` | 被占 `bld_residence` 终局加分（R23） |
| `GUILD_HALL_WEIGHTS` | 小生产 `1` / 大生产 `2` | 被占 `bld_guild_hall`：拥有的小生产 ×1 + 大生产 ×2（看拥有不看占用，R23） |
| `FORTRESS_DIVISOR` | `3` | 被占 `bld_fortress`：`floor(totalColonists / 3)`，含圣胡安/待安置池（R23 修订） |
| `CUSTOMS_HOUSE_DIVISOR` | `4` | 被占 `bld_customs_house`：`floor(vp / 4)`（仅筹码/记账分，R23） |
| `CITY_HALL_PER_VIOLET` | `1` | 被占 `bld_city_hall`：拥有紫色建筑（小紫 + 大紫，含自身）×1（R23） |
| `HARBOR_VP` | `1` | 被占 `bld_harbor`：每次装货（公共船或私港）+1 VP（R19） |
| `CAPTAIN_FIRST_LOAD_VP` | `1` | 选角者本阶段首次装货 +1 VP（仅 1 次，R19） |
| `WHARF_USES_PER_PHASE` | `1` | 被占 `bld_wharf` 每阶段 1 次（R19/R29）；`WHARF_CAPACITY = 11`（名义容量，不构成约束，R29） |
| `WAREHOUSE_SLOTS` | `{ small: 1, large: 2, windrose: 1 }` | 小仓库整种 1 + 大仓库整种 2（合计 3 种）+ 风车 1 桶（R20） |
| `TRADING_HOUSE_CAPACITY` | `4` | 满 4 桶阶段立即结束并在阶段末清空退回储备（R17） |
| `ISLAND_SPACES` / `CITY_SPACES` | `12` / `12` | 岛 12 格（种植园 + 采石场）；城 12 格（小型 1 格、大型 2 格，R15） |
| `MAX_PER_BUILDING` | `1` | 每名玩家每种建筑至多 1 栋（R24） |
| `BUILDING_CAPACITY` | 生产 `1/1/3/3/3/2`（按 §3 顺序）、12 小型紫 `1`、5 大型紫 `1` | 每栋建筑殖民者圈容量（占用 = `colonists ≥ 1`，R23） |
| `BUILDING_SPACES` | 生产/小型紫 `1`，大型 `2` | 城市格占用（R15） |
| `SMALL_MARKET_BONUS` / `LARGE_MARKET_BONUS` | `1` / `2` | 被占市场每桶卖价加成，可叠加为 +3（R17） |
| `ROLE_QUOTA` | `{ 2: 3, 3: 1, 4: 1 }` | 每人每圈选角配额（R3/R28） |
| `UNSELECTED_ROLE_BONUS` | `1` | 圈末每张未选角色卡 +1 金币（R7） |
| `VP_POOL_ALL` | `122`（`32×1 + 18×5 = 122` 点） | 2/3/4 人取 `65 / 75 / 100` 点子集，按点数记录 |
| `DOUBLOONS_ALL` | `86` 点（`46×1 + 8×5`，54 枚） | 银行不建模库存（金币兑换无限，规则 §1） |
| `COLONISTS_ALL` | `100` 枚 | 2/3/4 人实际取用 `42 / 58 / 79`（见 5.2） |
| `TURN_TIMEOUT_OPTIONS` / `DEFAULT_TURN_TIMEOUT` | `[60, 120, 180, 300]` / `120` | `meta.configOptions.turnTimeoutSeconds`，默认 2 分钟（R27） |

### 5.2 人数变体表 `PLAYER_COUNT_RULES`

| 项 | 2 人（官方 Alea 变体） | 3 人 | 4 人 | 5 人（范围外，仅留档） |
| :--- | :--- | :--- | :--- | :--- |
| `startDoubloons`（每人） | 3 | 2 | 3 | 4 |
| `startingPlantations`（座位 0 起顺时针） | indigo, corn | indigo, indigo, corn | indigo, indigo, corn, corn | indigo×3, corn×2 |
| `faceupCount`（= n + 1） | 3 | 4 | 5 | 6 |
| `quarryCount` | 5 | 8 | 8 | 8 |
| `plantationCounts` 玉米/靛蓝/糖/烟草/咖啡 | 7 / 9 / 8 / 6 / 5 = 35 | 10 / 12 / 11 / 9 / 8 = 50 | 同 3 人 = 50 | 同 3 人 = 50 |
| `goodsSupply` 玉米/靛蓝/糖/烟草/咖啡 | 8 / 9 / 9 / 7 / 7 = 40 | 10 / 11 / 11 / 9 / 9 = 50 | 同 3 人 = 50 | 同 3 人 = 50 |
| `buildingSupply` 生产 6 种 | 各 2 座（共 12） | 小靛蓝 4、小糖 4、靛蓝 3、糖 3、烟草 3、咖啡 3（共 20） | 同 3 人 = 20 | 同 3 人 = 20 |
| `buildingSupply` 小型紫 12 种 | 各 1 座（共 12） | 各 2 座（共 24） | 同 3 人 = 24 | 同 3 人 = 24 |
| `buildingSupply` 大型紫 5 种 | 各 1 座（共 5） | 各 1 座（共 5） | 同 3 人 = 5 | 同 3 人 = 5 |
| 建筑库存合计 | **29** | **49** | **49** | 49 |
| `roleTypesInPlay` 张数 | 7（含 1 张 Prospector） | 6（无 Prospector） | 7（含 1 张 Prospector） | 8（全部） |
| `roleQuota` | 3 | 1 | 1 | 1 |
| 每圈未选角色卡数 | 1 | 3 | 3 | 2 |
| `shipCapacities`（货船，空船开局） | `[4, 6]` | `[4, 5, 6]` | `[5, 6, 7]` | `[6, 7, 8]` |
| `colonistSupply`（储备） | 40 | 55 | 75 | 95 |
| `colonistShipInit`（殖民者船初始） | 2（= n） | 3 | 4 | 5 |
| `colonistTotal`（= 储备 + 船上） | `40 + 2 = 42` | `55 + 3 = 58` | `75 + 4 = 79` | `95 + 5 = 100` |
| `vpPool` | 65 | 75 | 100 | 122（全部） |
| 贸易站容量 | 4 | 4 | 4 | 4 |
| `maxColonistsPerTile` / `maxCitySpaces` | 1 / 12 | 1 / 12 | 1 / 12 | 1 / 12 |

> 2 人变体**移出游戏**（不进入任何牌堆 / 储备）：种植园每种 3 块（15）+ 采石场 3 块（3）= 18 块；货物每种 2 桶（10）；生产建筑每种少 2 座（8）+ 小型紫每种少 1 座（12）= 20 座；角色卡 1 张 Prospector；货船只用 4 格与 6 格两艘；VP 池只取 65 点；殖民者只取 42 枚。
> 2 人选角顺序（`R28`）：`总督, 对手, 总督, 对手, 总督, 对手`（各 3 张），之后总督换手（`R6`）。

### 5.3 终局触发判定常量（`EndReason`）

| 值 | 触发点 | 条件 |
| :--- | :--- | :--- |
| `'colonists'` | `finishMayor` | `colonistSupply < need`，`need = max(n, Σ 建筑空圈)`（不含种植园/采石场空圈）；储备剩余全部上船（R13） |
| `'city12'` | `BUILDER_BUILD` | 建成后 `citySpacesUsed === 12`（R15） |
| `'vp_pool'` | `awardVp` | 本次发放使 `vpPool` 归 0；之后 `vpPool` 保持 0，VP 全额记 `player.vp`（R21） |

**结算**：`score = vp + buildingVp + largeBonus`；`tiebreak = doubloons + goodsCount`（1 桶 = 1 金币）；并列同名次（1, 1, 3），`seat` 升序仅作输出稳定（R22）。`RankingEntry.details = { vp, buildingVp, largeBonus, doubloons, goodsCount, tiebreak, islandFilled, buildings, colonists, citySpaces }`。

### 5.4 房间配置（`IslandConfig`）

| 项 | 值 |
| :--- | :--- |
| `configOptions` | `{ turnTimeoutSeconds: [60, 120, 180, 300] }` |
| `defaultConfig` | `{ turnTimeoutSeconds: 120 }` |
| `normalizeConfig(raw)` | 合法四值保持；其它值 / 非对象回落 `120`（R27） |
| `meta` | `{ id: 'island_core', minPlayers: 2, maxPlayers: 4, defaultSkinId: 'island_core.cat_patisserie', configOptions, defaultConfig }` |
| 额外房间配置项 | **无**（2 人变体按房间人数自动启用；不新增平台槽位） |

---

## 6. 初始设置（`setup` 逐人表）

| 项目 | 2 人 | 3 人 | 4 人 |
| :--- | :--- | :--- | :--- |
| 起始金币 `player.doubloons` | 3 | 2 | 3 |
| 起始种植园（座位 0..n−1） | `plant_indigo`, `plant_corn` | `plant_indigo`, `plant_indigo`, `plant_corn` | `plant_indigo`, `plant_indigo`, `plant_corn`, `plant_corn` |
| 初始 `island.plantations` | 靛蓝 1、玉米 1 | 靛蓝 2、玉米 1 | 靛蓝 2、玉米 2 |
| 初始 `staffed.*` / `sanJuan` / `vp` / `goods` / `buildings` | 全 0 / `[]` | 全 0 / `[]` | 全 0 / `[]` |
| 正面种植园行 `faceup.length` | 3 | 4 | 5 |
| 种植园牌堆 `plantationDeck.length` | 30 | 43 | 41 |
| 弃牌堆 `plantationDiscard` | `[]` | `[]` | `[]` |
| 采石场堆 `quarrySupply` | 5 | 8 | 8 |
| 在玩角色卡 `rolesInPlay().length` | 7 | 6 | 7 |
| 角色卡初始金币 | 全 0 | 全 0 | 全 0 |
| 货船 `ships`（空：`kind=null, count=0`） | 容量 `[4, 6]` | `[4, 5, 6]` | `[5, 6, 7]` |
| 贸易站 `tradingHouse` | `[]` | `[]` | `[]` |
| 殖民者储备 `colonistSupply` | 40 | 55 | 75 |
| 殖民者船 `colonistShip` | 2 | 3 | 4 |
| `vpPool` | 65 | 75 | 100 |
| `governorSeat` / `selectorCursorSeat` / `activeSeat` | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| `round` / `phase` / `actionSeq` | 1 / `ROLE_SELECT` / 0 | 同左 | 同左 |
| `endTriggered` / `endReasons` / `reshuffleCount` | `false` / `[]` / 0 | 同左 | 同左 |

---

## 7. 校验摘要（守恒核算）

> 以下各式均可在 `checkInvariants(state)`（规则 §6.7）中逐步断言；数值与 §1–§6 逐项一致。

- **岛屿板块守恒**：`deck + discard + faceup + Σ 玩家 island.plantations = 种植园总数`（2 人 35 / 3、4 人 50）；`quarrySupply + Σ 玩家 island.quarries = quarryCount`（2 人 5 / 3、4 人 8）。
  - 开局校验：2 人 `30 + 3 + 2 = 35` ✓；3 人 `43 + 4 + 3 = 50` ✓；4 人 `41 + 5 + 4 = 50` ✓。
  - 全部板块：`50 + 8 = 58`（2 人 `35 + 5 = 40`）✓。
- **货物守恒**：对每个 `g`：`goodsSupply[g] + count(tradingHouse, g) + Σ_ships(同种桶数) + Σ_players goods[g] = rules.goodsSupply[g]`（3/4 人 50、2 人 40）。
  - 3/4 人 `10 + 11 + 11 + 9 + 9 = 50` ✓；2 人 `8 + 9 + 9 + 7 + 7 = 40` ✓。
- **殖民者守恒**：`colonistSupply + colonistShip + Σ_players totalColonists = colonistSupply规则值 + n`（2 人 `40 + 2 = 42` / 3 人 `55 + 3 = 58` / 4 人 `75 + 4 = 79`）✓；`totalColonists = Σ staffed + Σ buildings[].colonists + sanJuan`，且 `0 ≤ staffed ≤ island`、`0 ≤ building.colonists ≤ BUILDING_CAPACITY`。
- **VP 守恒**：`vpPool > 0` 时 `vpPool + Σ_players vp = rules.vpPool`（65 / 75 / 100）；`vpPool = 0` 后 `Σ_players vp ≥ rules.vpPool`（超出部分为记账分，R21）。实体全量 `32×1 + 18×5 = 122` ✓。
- **建筑库存**：对每种 `b`：`buildingSupply[b] + 拥有该建筑的玩家数 = rules.buildingSupply[b]`；`20 + 24 + 5 = 49`（3/4 人）✓、`12 + 12 + 5 = 29`（2 人）✓；每名玩家同种 ≤ 1；`citySpacesUsed = Σ 已建 spaces ≤ 12`。
- **角色卡**：`selectedBy !== null` 的卡数 = `Σ picksThisRound`；被选卡 `doubloons = 0`；`picksThisRound[p] ≤ ROLE_QUOTA[n]`；在玩 `7 / 6 / 7` 张；每圈选中 `6 / 3 / 4` 张 + 未选 `1 / 3 / 3` 张 = 在玩张数 `7 / 6 / 7` ✓。
- **货船**：船数 = `shipCapacities.length`（2 / 3）；`0 ≤ count ≤ capacity`；`kind === null ⇔ count === 0`；同种 `kind` 至多在一艘船上。
- **贸易站**：`tradingHouse.length ≤ 4`；重复种类只可能来自「卖出者当时拥有被占 `bld_office`」的合法卖出。
- **不变量**：`actionSeq` 每有效动作 +1；`endTriggered` 只增不减；`phase === 'GAME_OVER'` ⇔ `activeSeat === null` ∧ `rankings` 已写入；非终局时 `activeSeat` 恰指向 1 名玩家。
- **随机可复现**：同 `rngSeed` 同操作序列 → 牌堆序列与洗回结果完全一致；`reshuffleCount` 单调递增。
- **平台容量**：2/3/4 人各 20 个 seed 托管整局可到 `GAME_OVER`（E64）；`getPlayerView` 因掩去他人 `vp` 小于 8 KB（E67）。

> Gate 5 回填（2026-12-22）：以上守恒式均由 `checkDataConservation()` 与 `checkInvariants()` 在单测 E1–E67 中逐步断言通过；其中 `BUILDING_CAPACITY` 对 8 种小型紫建筑（hospice/office/large_market/large_warehouse/factory/university/harbor/wharf）已修正为 `1`，与官方规则书/建筑卡一致。

---

## 8. 已实现核对（阶段 D 回填）

| 项 | `data.ts` 常量 | 单测 | 状态 |
| :--- | :--- | :--- | :--- |
| 货物基价与储备 | `GOOD_PRICE` / `PLAYER_COUNT_RULES[*].goodsSupply` | E1、E3、E42、E44 | ✅ Gate 5 已核对 |
| 岛屿板块与牌堆 | `PLANTATION_IDS` / `ISLAND_TILE_IDS` / `PLAYER_COUNT_RULES[*].plantationCounts / quarryCount` | E1、E12–E20 | ✅ Gate 5 已核对 |
| 建筑 23 种 / 库存 49 / 29 | `BUILDINGS` / `BUILDING_SUPPLY` / `SMALL_PRODUCTION_IDS` / `LARGE_PRODUCTION_IDS` | E1、E31–E37、E60 | ✅ Gate 5 已核对 |
| 角色 7 种与配额 | `ROLES` / `ROLE_QUOTA` / `rolesInPlay` | E5–E11、E64、E65 | ✅ Gate 5 已核对 |
| 价格 / 工厂 / 折扣 / 终局常量 | `GOOD_PRICE` / `FACTORY_INCOME` / `COLUMN_QUARRY_LIMIT` / `RESIDENCE_BONUS` 等 | E31、E41、E42、E60 | ✅ Gate 5 已核对 |
| 终局与排名 details | `buildRankings` / `RankingEntry` | E60–E61、E66 | ✅ Gate 5 已核对 |
| 守恒不变量 | `checkInvariants` | E3、E30、E64 | ✅ Gate 5 已核对 |
| 主题包数值对齐 | `vocabulary.goods / islandTiles / buildings / roles` 键集 = 本文 ID 集 | `theme:check`（Gate 6） | ✅ Gate 6 已对齐，界面修订 2 后两主题 pack 均为 5 货物 / 6 板块 / 23 建筑 / 7 角色 / 211 ui key / 20 日志模板，键集全等 |
| 主题界面调色板 | `tokens.color.ui`（333 键：33 根语义色 + 300 纸雕色族 `paper-01` 等） | `theme:check`（v3.4） | ✅ Gate 7 界面还原 v9 已落地（两主题同键同值，产出 `--g-ui-*`，`island.css` 零 `#hex`）；修订 2 起数据源固化在 `tools/island-ui-palette.json`，`gen-island-assets.mjs` 每次重生成都会附带并自检 333 键 |
| 私港装货展示字段 | `CaptainState.wharfCargo[playerId] = { good, count, vp }` | 私港用例（Gate 7 修订） | ✅ 仅展示用、不改规则与守恒式（`applyCaptainWharf` 写入，阶段初始化 `{}`） |

> Gate 6 / Gate 7 / Gate 9 回填（2026-12-22 ～ 2026-12-23）：① 本文 §1–§6 的全部数值已逐项落成 `packages/games/island-core/src/data.ts`（`GOOD_PRICE / GOOD_IDS / PLANTATION_IDS / ISLAND_TILE_IDS / BUILDINGS / BUILDING_SUPPLY / ROLES / ROLE_QUOTA / PLAYER_COUNT_RULES / FACTORY_INCOME / COLUMN_QUARRY_LIMIT / RESIDENCE_BONUS` 等），单测 E1–E67 与 `checkDataConservation()` / `checkInvariants()` 逐步断言，Gate 5 期间按原版规则修正 `FACTORY_INCOME`（生产 2/3/4/5 种货物 → 收入 1/2/3/5）与 8 种小型紫建筑容量为 1。② 两主题 `packs/island_core.json` 的 `vocabulary.goods / islandTiles / buildings / roles` 与本文 ID 集一一对齐，`bld_wharf` / `bld_city_hall` 说明按 Gate 7 口径改写（装完即结算不在码头留存；公共铺 = 小型 + 大型公共铺共 17 种）。③ Gate 8 全量回归（2026-12-23）：`npm test` 247/247（island-core 82 条）、`e2e:island` 45 项全过、`theme:check` / `vocab:check` / `typecheck` / `build` 全绿；数值守恒式与实现零偏差。
