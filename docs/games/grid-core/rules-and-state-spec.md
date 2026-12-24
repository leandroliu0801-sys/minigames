# grid_core 玩法规则与引擎状态设计（原版《电力公司》规则）

> v1 设计稿（2026-12-19）：第二款玩法内核代号 **`grid_core`**，规则与数值 1:1 复刻经典版《电力公司》（Power Grid，Friedemann Friese，2F-Spiele / Rio Grande）。**人数范围定稿为 2～4 人**（原版 5/6 人变体不在范围，保留数据扩展位）。全篇只使用抽象 ID：燃料 `fuel_1..fuel_4`（煤 / 油 / 垃圾 / 铀）、区域 `region_1..region_6`、城市 `city_01..city_42`、电厂按编号 `plant_3..plant_50`；玩家看到的名称（煤炭 / 石油 / 西雅图……）全部由主题包 `vocabulary` 渲染，默认主题见 [theme-grid-classic.md](../../design/theme-grid-classic.md)。
>
> 对应代码目录（设计确认后新建）：`packages/games/grid-core/`（纯函数插件，实现 03 文档的 `GamePlugin` 契约）；默认主题包 `themes/grid_core.classic_grid/`；前端界面 `apps/web/src/games/grid-core/`。**平台核心（engine-core / server / shell）不改**，仅做两处向后兼容的增量（见第 10 节）。
>
> 完整数值（42 张电厂、美国地图 42 城 87 条连接、支付表、人数变体表、资源补充表）见 [data-appendix.md](./data-appendix.md)；移动端界面见 [ui-wireframes.md](./ui-wireframes.md)。

---

## 0. 设计范围与不变量

| 项 | v1 范围 | 说明 |
| :--- | :--- | :--- |
| 人数 | **2～4 人** | 按人数自动套用经典变体表（第 1.2 节）；单局时长约 45～90 分钟 |
| 地图 | **美国地图（`mapId: 'usa'`）** | 6 区域 × 7 城 = 42 城、87 条连接；每局在玩 3～4 个区域（**21～28 城**）；德国地图作为数据扩展位预留（`BoardDef` 同构，只加数据不改代码） |
| 模式 | **经典规则（`twoPlayerVariant: 'classic'`）** | 2 人：3 区域 / 弃 8 厂 / 上限 4 厂 / Step 2 = 10 城 / 终局 21 城；「信托公司（Trust）」假人变体不在 v1 范围 |
| 随机性 | 只在开局：区域抽选、洗牌、首回合顺序 | 局中零随机（无骰子），信息完全公开（只有牌堆顺序与移出游戏的牌保密） |
| 不变量 | 燃料/现金/电厂/城市/顺序全部公开；事件不含文案；状态不可变（非法动作不改 `state`） | 与 `gems_core` 同一套契约 |

---

## 1. 配件、人数适配与初始设置

### 1.1 配件清单

| 配件 | 数量 | 抽象表示 |
| :--- | :---: | :--- |
| 电厂卡 | **42 张**（编号 3–40、42、44、46、50） | `plant_3 … plant_50`，数值见附录 A |
| 「Step 3」标记卡 | 1 张 | 牌堆底部的步骤标记，不是电厂、不可竞拍 |
| 燃料：煤 / 油 / 垃圾 / 铀 | 24 / 24 / 24 / 12 | `fuel_1` / `fuel_2` / `fuel_3` / `fuel_4` |
| 城市房屋 | 每人 22 座（4 色：红/蓝/绿/黄） | 城市位 `houses: string[]`（按落子顺序，槽位 0/1/2） |
| 电力币 | 起始每人 **50** | `money: number` |
| 支付表 | 0–20 城 | 附录 C |

- **电厂类型 `PlantKind`**：`fuel_1`（仅煤）、`fuel_2`（仅油）、`fuel_3`（仅垃圾）、`fuel_4`（仅铀）、`hybrid`（煤**或**油，可任意配比）、`eco`（无燃料）。
- **燃料需求 `fuelCost`**：每发电一次需要的燃料数（`eco` 为 0）；**可供城市 `capacity`**：满负荷可供电的城市数。
- **储存上限**：每座电厂最多储存 `2 × fuelCost` 个它可用的燃料（`eco` 不能存燃料）。混合电厂（`hybrid`）的煤 + 油合计 ≤ `2 × fuelCost`。

### 1.2 人数变体表（经典版规则书附表，本作取 2～4 人三档）

| 人数 | 在玩区域数 | 开局随机移出游戏的电厂 | 每人电厂上限 `maxPlants` | Step 2 触发城市数 | 终局城市数 |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **2 人** | 3 | 8 | **4** | **10** | **21** |
| **3 人** | 3 | 8 | 3 | 7 | 17 |
| **4 人** | 4 | 4 | 3 | 7 | 17 |

> 原版规则书的 5 人（5 区 / 弃 0 / 上限 3 / Step 2 = 7 / 终局 15）与 6 人（5 区 / 弃 0 / 上限 3 / Step 2 = 6 / 终局 14）两档**不在本作范围**：`meta.maxPlayers = 4`，`PLAYER_COUNT_RULES` 只保留 2/3/4 三行；若日后要支持 5/6 人，只需在数据表补两行并放开 `maxPlayers`，规则代码不变（4 区 28 城的手机地图与 45～90 分钟的单局时长是本次定稿 2～4 人的主要原因）。

### 1.3 开局设置（`setup`）

按以下顺序执行，全部随机性来自 `rngSeed`（同一 seed 结果可复现）：

1. **选区域**：从 6 个区域中随机选出 `N` 个（`N` 见 1.2），要求**入选区域集合整体连通**（跨区邻接图见附录 B）：从任一入选区域出发，沿跨区连接可以到达其余所有入选区域。抽选算法采用「随机生长」：先随机选 1 个起点区域，然后重复 `N − 1` 次「在与已选集合相邻的未选区域中等概率随机加入 1 个」——该算法天然保证连通，无需重抽，也不会出现「两组各自相邻但互不连通」的断裂地图（反例：`{region_1, region_2, region_5, region_6}`，其中 1–2 相邻、5–6 相邻，但两组之间没有跨区连接）。未入选区域的城市**不可建造、不可作为连接中转**（裁决 R7）。
2. **初始资源市场**（`fuelMarket`，按「占用的最便宜→最贵」连续块计数，见第 6.4 节）：

   | 燃料 | 初始上架 | 初始供应堆 | 容量上限 | 初始最便宜单价 |
   | :--- | :--- | :---: | :---: | :---: |
   | `fuel_1` 煤 | 24（1–8 号格各 3） | 0 | 24 | 1 |
   | `fuel_2` 油 | 18（3–8 号格各 3） | 6 | 24 | 3 |
   | `fuel_3` 垃圾 | 6（7–8 号格各 3） | 18 | 24 | 7 |
   | `fuel_4` 铀 | 2（14、16 号格各 1） | 10 | 12 | 14 |

3. **初始电厂市场**：当前市场 `[3, 4, 5, 6]`，未来市场 `[7, 8, 9, 10]`，合并存为升序数组 `market = [3,4,5,6,7,8,9,10]`（前 4 张即「当前市场」）。
4. **牌堆**：42 张电厂卡中，初始市场已固定占用 8 张（3–10），顶牌为 13 号；剩余 **33 张**（11、12、14–40、42、44、46、50，即 42 − 8 张市场 − 1 张顶牌 = 33）用 `rngSeed` 洗牌；从牌堆顶**随机移出 `plantsToRemove` 张**（2/3 人 8 张，4 人 4 张）永久移出游戏；把 **13 号放到牌堆顶**；Step 3 卡放在牌堆底（实现为 `deck` 数组 + `step3Pending=false`，见 4.3）。因此 `setup` 后 `deck.length = 1 + (33 − plantsToRemove)` = **26 / 26 / 30**（2/3/4 人）。
5. **玩家**：按座位创建，`money = 50`，`plants = []`，`fuel = {0,0,0,0}`，无城市。
6. **首回合顺序**：用 `rngSeed` 洗牌得到 `order`（第 1 回合阶段 1 的随机顺序）；`round = 1`，`step = 1`，`phase = 'AUCTION'`。
7. 发 `ROUND_START` 事件（含 `order`、`step`、`regionsInPlay`、`deckCount`、`removedCount`）。
8. **区域来源（可选自选）**：原版规则为开局随机抽取相连区域（`regionsMode='auto'`，默认）。房间支持房主改为 `regionsMode='manual'` 并用 `regions` 指定区域；`setup` 仅在所选数量等于 `PLAYER_COUNT_RULES[n].regionsInPlay` 且所选区域彼此连通（`isValidRegionSelection`）时采用，否则回退到随机抽选（防御 4 人改 3 人等人数变化导致的不合法配置）。房间界面的选项、连通校验与提示由插件 `meta.configOptions.regionSelection`（`optionKey/modeKey/items/adjacency/countByPlayers`）驱动，区域名取自主题包 `vocabulary.regions`。

---

## 2. 回合总览：5 个阶段 × 3 个步骤

每回合依次执行 5 个阶段；「步骤（Step）」只在特定时点切换（第 4 节）。

| 阶段 | `phase` | 行动顺序 | 玩家要做的事 |
| :---: | :--- | :--- | :--- |
| 1 确定顺序 | （自动，无独立 phase） | — | 按「城市数多者优先 → 最高编号电厂大者优先」重排 `order`；第 1 回合随机 |
| 2 拍卖电厂 | `AUCTION`（含子态 `AUCTION_DISCARD`） | `order` 正序 | 提名 / 出价 / 放弃；每人每回合最多买 1 座；第 1 回合必须买 |
| 3 购买燃料 | `BUY_FUEL`（含子态 `DISCARD_FUEL`） | `order` **逆序** | 从资源市场买任意数量燃料，受现金与储存上限约束 |
| 4 铺设城市 | `BUILD` | `order` **逆序** | 任意次数建造城市，付「建筑位价格 + 最短连接费用」 |
| 5 官僚阶段 | `BUREAUCRACY` | `order` 正序（各自结算） | 选择要运行的电厂 → 发电收入；随后自动补充资源、更新电厂市场 |

```mermaid
stateDiagram-v2
    [*] --> AUCTION: 回合开始（阶段1自动排序）
    AUCTION --> AUCTION_DISCARD: 买第 maxPlants+1 座
    AUCTION_DISCARD --> DISCARD_FUEL: 弃厂后燃料超上限
    AUCTION_DISCARD --> AUCTION: 未超限
    DISCARD_FUEL --> AUCTION: 退回燃料后（回到挂起前的拍卖流程）
    AUCTION --> BUY_FUEL: 所有玩家已买或放弃
    BUY_FUEL --> BUILD: 逆序全部 END_BUY
    BUILD --> GAME_OVER: 阶段4结束且有人达到终局城市数
    BUILD --> BUREAUCRACY: 未触发终局（含 Step2 / Step3 转换）
    BUREAUCRACY --> AUCTION: 全部玩家结算完毕，round+1
    GAME_OVER --> [*]
```

> 注：`DISCARD_FUEL` 只会在「买入新电厂并弃置旧电厂」后出现（阶段 2 的 `AUCTION_DISCARD` 之后），阶段 3 不会改变电厂数量，实现上禁止从 `BUY_FUEL` 进入 `DISCARD_FUEL`。

### 2.1 三步骤（Step）的差异速查

| | Step 1 | Step 2 | Step 3 |
| :--- | :--- | :--- | :--- |
| 每城可容纳房屋数 | 1 | 2 | 3 |
| 建筑位价格（第 1/2/3 座） | 10 / — / — | 10 / 15 / — | 10 / 15 / 20 |
| 电厂市场形态 | 4 当前 + 4 未来 | 4 当前 + 4 未来 | **单排 6 座全部可拍**（无未来市场） |
| 进入条件 | 开局 | 阶段 4 结束时有人城市数 ≥ `step2Cities`（第 1.2 节） | 抽到 Step 3 卡 |
| 资源补充表 | Step 1 列 | Step 2 列 | Step 3 列 |
| 阶段 5 电厂市场更新 | 最高编号压到 Step 3 卡下，补 1 张 | 同左 | **移除最低编号**，补 1 张（牌堆空则不补） |

---

## 3. 各阶段细则

### 3.1 阶段 1：确定顺序（自动）

- 第 1 回合：`order` 为 `setup` 时的随机顺序；第 1 回合**阶段 2 结束后**按「城市数降序 → 最高编号电厂降序 → 当前 `order` 位置」重排（此时所有人 0 城，等价于按最高编号电厂排序）。
- 第 2 回合起：每回合开始时（阶段 1）重排一次，排序键同上。
- 平局兜底：最高编号电厂是唯一卡牌，不会并列；若仍并列（例如两人都无电厂，理论上不会出现）按当前 `order` 相对位置保持稳定排序。
- 实现：阶段 1 不产生玩家动作，在回合开始（`roundStart`）内完成并随 `ROUND_START` 事件广播 `order`。

### 3.2 阶段 2：拍卖电厂（`AUCTION`）

**通用规则**

- 拍卖对象：**当前市场** `currentMarket(state)` —— 单排形态下（`step === 3`，或 Step 3 卡已抽到且标记卡不在市场）为 `market` 全部实牌；否则为 `market` 升序前 4 张（含「阶段 2 中途抽到 Step 3 卡、标记卡暂居未来市场末尾」的时段，此时仍取 4 张最低实牌）。未来市场的电厂本阶段不可拍，Step 3 标记卡不可拍。
- 每人每回合**最多买 1 座**；买到的玩家本回合不再提名、不再出价。
- 轮到某玩家提名时，可选择：
  - `AUCTION_PASS`：放弃本回合提名资格，**之后本回合任何拍卖都不能再出价**（`optedOut`）。第 1 回合不可放弃。
  - `NOMINATE { plantNumber, bid }`：从当前市场选 1 座，开价 `bid` 必须满足 `plantNumber ≤ bid ≤ 玩家现金`。开价即该玩家当前的最高出价。
- 出价环：所有「未买到、未放弃提名」的玩家按 `order` 顺时针围成一圈，从**提名者的下一位**开始依次行动：
  - `BID { amount }`：`amount ≥ highestBid + 1` 且 `amount ≤ 现金`；成为新的最高出价者，下一位继续。
  - `BID_PASS`：退出**本场**拍卖（仍可参加本回合后面的拍卖，除非已放弃提名）。下一位继续。
  - 出价者可以反复出价（只要未被超出后放弃）。
- 成交：当环中只剩 1 名未放弃的玩家时（他必然是最高出价者），立即成交：支付 `highestBid`，获得该电厂，从市场移除，走补牌流程（见 6.2）。**「最后一位提名的玩家可以只付底价拿走」**即此规则的自然结果：环中只剩提名者一人时，`NOMINATE` 当场成交、无需再出价。
- 成交后下一位提名者：
  - 若赢家是提名者 → `order` 中赢家的下一位「未买到且未放弃」的玩家；
  - 若赢家不是提名者 → 提名者仍然有资格，**仍由提名者**继续提名（可换一座或放弃）。
- 所有人都买到或放弃 → 阶段 2 结束：
  1. 若本回合**无人买到电厂**（且不是第 1 回合）→ 移除当前市场最低编号电厂并补 1 张（补牌可能触发 Step 3 卡，见 4.2）；
  2. 若 `step3CardInMarket === true`（**本阶段**抽到过 Step 3 卡）→ 移除当前市场最低编号实牌与 Step 3 标记卡，**不补牌**，`step3CardInMarket = false`（市场剩 6 张实牌，进入单排形态）；
  3. 第 1 回合 → 按 3.1 重排 `order`；
  4. 进入 `BUY_FUEL`，行动指针指向 `order` 最后一位；若 `step3Pending` 且 `step < 3` → `step = 3`（Step 3 从阶段 3 开始）。

**超额电厂（买第 `maxPlants + 1` 座）**

- 成交后若玩家电厂数将超过上限（3 座；2 人经典 4 座）：进入 `AUCTION_DISCARD`，由该玩家提交 `DISCARD_PLANT { plantNumber }` 从**自己原有的电厂**中选 1 座弃置（新买的不能弃）。被弃置的电厂永久移出游戏（不进市场、不进牌堆）。
- 弃置后检查燃料储存上限：若玩家合并燃料池不再可行（第 6.2 节），进入 `DISCARD_FUEL`，由该玩家提交 `DISCARD_FUEL { fuel_1?, fuel_2?, fuel_3?, fuel_4? }` 退回燃料到**供应堆**（不是市场），直到剩余燃料可行即自动返回 `AUCTION`（允许一次退回多于最小值，只要剩余可行）。
- 弃厂/退料期间，拍卖挂起，行动者只有该玩家。

**拍卖子状态**

```ts
interface AuctionState {
  plantNumber: number;         // 正在拍卖的电厂
  nominator: string;
  highestBid: number;
  highestBidder: string;
  ring: string[];              // 仍未放弃本场拍卖的玩家，按 order 顺时针，含最高出价者
  currentBidder: string;       // 当前该谁出价（ring 中除 highestBidder 外的人；ring.length===1 时成交）
}
interface Phase2State {
  cursor: string | null;       // 当前该谁提名（null = 阶段 2 已结束）
  bought: string[];            // 本回合已买到的玩家
  optedOut: string[];          // 本回合放弃提名的玩家
  anyBought: boolean;
  auction: AuctionState | null;
}
```

### 3.3 阶段 3：购买燃料（`BUY_FUEL`）

- 按 `order` **逆序**逐个玩家行动；行动者循环提交：
  - `BUY_FUEL { fuel, count }`：`count ≥ 1`；市场该燃料存量 ≥ `count`；总价 = 从最便宜端连续 `count` 个单价之和（第 6.4 节）≤ 玩家现金；买入后玩家合并燃料池仍满足储存上限（第 6.2 节）。可连续买多次、可买多种。
  - `END_BUY`：结束本回合购买，指针移到下一位；全部完成后进入 `BUILD`（指针指向 `order` 最后一位）。
- 只能为自己**已拥有**的电厂买燃料；不能卖燃料；燃料价格随市场存量实时变动（买得越多越贵）。
- 储存上限按「合并燃料池 + 电厂储存能力」判定，允许玩家自由重排燃料（规则原文允许任意时刻重排）。

### 3.4 阶段 4：铺设城市（`BUILD`）

按 `order` **逆序**逐个玩家行动；行动者循环提交：

- `BUILD_CITY { cityId }`：合法性校验与结算：
  1. `cityId` 属于 `regionsInPlay`（裁决 R7）；玩家在该城**没有**房屋；该城空位足够当前 Step 的容量上限（Step 1 仅 1 位，Step 2 前 2 位，Step 3 前 3 位）。
  2. 建筑位价格 `houseCost = [10, 15, 20][slotIndex]`，`slotIndex = 该城已有房屋数`。
  3. 连接费用：
     - 玩家**尚无城市**（开网）：`linkCost = 0`，`houseCost = 10`，可在任意在玩区域的空城开网（不要求首回合开网，可一直空到后面的回合）。
     - 已有城市：`linkCost = min over 自己所有城市 c 的 最短路径费用(c → cityId)`；路径只经过在玩区域内的城市与连接，可穿过任何城市（包括对手城市、已被占满的城市），**不因穿过而付费、不因穿过而受占位限制**（裁决 R4）。路径费用为沿途连接费用之和。
  4. `totalCost = houseCost + linkCost`，必须 ≤ 玩家现金；扣款后房屋追加到该城 `houses` 末尾，并立即：
     - 更新计分（城市数 = 自己拥有房屋的城市数）；
     - 执行**废弃电厂检查**（第 6.3 节）：只要当前市场最低编号实牌 ≤ 全场最高城市数，就移除并补牌，连锁直到不满足；期间可能抽到 Step 3 卡（按 4.2 处理）。
  5. 回合内不判终局（终局在阶段 4 全部结束后判定）。
- `END_BUILD`：结束建造，指针移到下一位；`order` 第一位也 `END_BUILD` 后，阶段 4 结束，执行**阶段 4 收尾**：
  1. **终局判定**：若任意玩家城市数 ≥ `endCities` → 立即 `GAME_OVER`（不进入阶段 5，不做 Step 2 转换），计算终局排名（第 5.3 节）并广播 `GAME_OVER`。
  2. **Step 2 转换**：若 `step === 1` 且任意玩家城市数 ≥ `step2Cities` → `step = 2`，**一次性**移除当前市场最低编号实牌并补 1 张（补牌流程可能抽到 Step 3 卡：此时按 4.2 处理并置 `step3Pending`，随后阶段 5 直接进入 Step 3，不再停留 Step 2）。
  3. 若 `step3Pending` 且 `step < 3` → `step = 3`（Step 3 卡在阶段 4 被抽到：Step 3 从阶段 5 开始）。
  4. 进入 `BUREAUCRACY`，指针指向 `order` 第一位；广播 `STEP_CHANGED`（如发生）。

### 3.5 阶段 5：官僚阶段（`BUREAUCRACY`）

按 `order` 正序逐个玩家提交 `POWER_PLANTS { plan }`（结算互不影响，但按顺序处理便于日志与超时托管）：

```ts
plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>
```

- 校验：`plan` 中电厂不重复且都属于该玩家；`eco` 电厂 `fuel` 为空；单一燃料电厂必须恰好支付 `fuelCost` 个对应燃料；`hybrid` 电厂 `fuel_1 + fuel_2` 必须恰好等于 `fuelCost`；所有电厂的燃料合计 ≤ 玩家当前燃料池。
- 结算：
  - `poweredRaw = Σ plan 中电厂的 capacity`；`powered = min(poweredRaw, 玩家城市数)`；
  - 从燃料池扣除 `plan` 消耗，**退回供应堆**（不是市场）；
  - `income = PAYMENT_TABLE[min(powered, 20)]`（0 城也有 10 电力币）；`money += income`；
  - 广播 `PLANTS_POWERED`（含 `powered`、`income`、`plan`）。
  - 空计划 `plan: []` 合法（直接拿 10）。
- 全部玩家结算完毕后自动执行：
  1. **补充资源**：按当前 `step` 的补充表（第 6.5 节）与人数，逐燃料 `add = min(amount, 容量 − 市场存量, 供应堆存量)`，市场存量 += add，供应堆 -= add。
  2. **更新电厂市场**：
     - `step < 3`（且未 `step3Pending`）：把市场**最高编号**电厂压到 Step 3 卡下（`step3Stash`），然后补 1 张（补牌流程，可能抽到 Step 3 卡 → 若抽到：按 4.2 阶段 5 分支处理：移除 Step 3 卡与当前市场最低编号实牌、不补牌、把 `step3Stash` 洗回牌堆、置 `step3Pending=true`；本阶段补充已按 Step 2 表完成，符合规则「Step 2 补充表最后再用一次」）；
     - `step === 3`：移除市场**最低编号**电厂（移出游戏），若牌堆非空补 1 张。
  3. `round += 1`；重排 `order`（阶段 1）；若 `step3Pending` 且 `step < 3` → `step = 3`（Step 3 从下一回合阶段 1 开始）；进入 `AUCTION`；广播 `ROUND_START`。

---

## 4. 步骤转换与 Step 3 卡

### 4.1 两个维度与市场形态

- `step: 1 | 2 | 3`：**当前生效**的步骤，决定建筑位数量/价格、资源补充列、阶段 5 市场更新方式。
- `step3Pending: boolean`：**Step 3 卡是否已被抽到**。一旦为 `true`，`step` 在**下一个阶段边界**升为 3。
- `step3CardInMarket: boolean`：标记卡是否正暂居未来市场末尾（只会在阶段 2 中途出现）。
- **市场形态**（派生，不单独存字段）：

```ts
isSingleRowMarket(state) = state.step === 3 || (state.step3Pending && !state.step3CardInMarket);
currentMarket(state)     = isSingleRowMarket(state) ? state.market : state.market.slice(0, 4);
futureMarket(state)      = isSingleRowMarket(state) ? [] : state.market.slice(4); // 阶段 2 中途末尾另有标记卡
```

| 抽到 Step 3 卡的时机 | 当下处理 | 市场形态 | `step` 升为 3 的时点 |
| :--- | :--- | :--- | :--- |
| **阶段 2**（买厂补牌 / 无人买厂移除补牌） | 标记卡放在未来市场末尾（`step3CardInMarket=true`，不可竞拍）；立即把 `step3Stash` 洗入牌堆作为新牌堆；**拍卖继续**、可继续补牌；阶段 2 结束时移除标记卡与最低实牌（不补牌），市场剩 6 张实牌 | 阶段 2 内仍是「4 当前 + 剩余未来 + 标记卡」；阶段 2 结束后单排 6 张 | 阶段 3 开始（阶段 4 用 Step 3 建筑位） |
| **阶段 4**（废弃电厂补牌 / Step 2 转换补牌） | 移除 Step 3 卡与当前市场最低编号实牌、不补牌；`step3Stash` 洗入牌堆；市场剩 6 张实牌；继续完成阶段 4 的废弃检查（后续补牌从新牌堆抽） | 立即单排 6 张 | 阶段 5 开始 |
| **阶段 5**（市场更新补牌） | 移除 Step 3 卡与当前市场最低编号实牌、不补牌；`step3Stash` 洗入牌堆；市场剩 6 张实牌 | 立即单排 6 张 | 下一回合阶段 1 |

### 4.2 补牌流程（统一函数 `drawPlant(state, context)`）

所有「从牌堆顶抽 1 张电厂放入市场」的场合都走同一个流程，`context ∈ {'PHASE2','PHASE4','PHASE5'}`：

1. 若 `deck` 非空：弹出牌堆顶 1 张，加入 `market`（保持升序），然后执行**废弃检查**（第 6.3 节），结束。
2. 若 `deck` 为空：
   - 若 `step3Pending === true`（Step 3 早已开始、牌堆被抽干）：无牌可补，结束（市场会逐渐变小）。
   - 若 `step3Pending === false`：**抽到 Step 3 卡**，按第 4.1 节对应 `context` 处理：
     - `PHASE2`：`step3CardInMarket = true`；`step3Pending = true`；`deck = shuffle(step3Stash)`；`step3Stash = []`；结束（阶段 2 结束时统一收尾）。
     - `PHASE4` / `PHASE5`：`step3Pending = true`；从 `market` 移除最低编号 1 张（移出游戏）；`deck = shuffle(step3Stash)`；`step3Stash = []`；随后继续执行废弃检查（`PHASE4` 下后续补牌从新牌堆抽；`PHASE5` 不再补牌）。

> 计数自洽性：Step 1/2 正常市场 8 张实牌；抽到 Step 3 卡时（买 1 补 1 后）为 7 张实牌 + 标记卡；阶段 2 结束移除标记卡与最低实牌 → **6 张**。阶段 4 / 阶段 5 抽到时为 8 张实牌 → 移除 1 张 + 最低 1 张 → **6 张**。与规则书「Step 3 市场只有 6 座电厂」一致。

### 4.3 牌堆表示

```ts
deck: number[];          // 剩余电厂编号，index 0 为牌堆顶（不含 13 号与 Step 3 卡）
step3Stash: number[];    // 被压到 Step 3 卡下的电厂（步骤 1/2 每回合阶段 5 压入 1 张）
step3Pending: boolean;   // Step 3 卡已抽到
step3CardInMarket: boolean; // 仅阶段 2 抽到时为 true（标记卡占未来市场末尾）
```

- `setup` 后 `deck[0] === 13`，`deck.length === 34 − plantsToRemove`（2/3 人 26，4 人 30）；`deck` 中不含初始市场的 8 张（3–10），且 `market ∪ deck ∪ step3Stash ∪ 玩家持有 ∪ 已移出/弃置` 中每个编号至多出现一次。
- 洗牌统一用 `engine-core` 的带种子 PRNG；Step 3 卡抽到后洗 `step3Stash` 时以 `rngSeed + ':step3'` 派生新种子，保证可复现。

---

## 5. 数据结构设计

### 5.1 抽象类型与静态数据

```ts
export type FuelId = 'fuel_1' | 'fuel_2' | 'fuel_3' | 'fuel_4';   // 煤 / 油 / 垃圾 / 铀
export type PlantKind = FuelId | 'hybrid' | 'eco';
export type RegionId = 'region_1' | 'region_2' | 'region_3' | 'region_4' | 'region_5' | 'region_6';
export type CityId = 'city_01' | 'city_02' | /* … */ 'city_42';
export type Step = 1 | 2 | 3;

export interface GridPlantDef {
  number: number;          // 3..50（附录 A 的 42 个编号）
  kind: PlantKind;
  fuelCost: number;        // eco 为 0
  capacity: number;        // 可供城市数
  storage: number;         // = fuelCost * 2
}

export interface GridLinkDef { a: CityId; b: CityId; cost: number }
export interface GridCityDef { id: CityId; region: RegionId; nameKey: string }  // nameKey 仅供主题查表
export interface GridBoardDef {
  id: 'usa';
  regions: RegionId[];
  regionAdjacency: Record<RegionId, RegionId[]>;
  cities: GridCityDef[];
  links: GridLinkDef[];
  allPairsCost: Record<CityId, Record<CityId, number>>; // 仅经过在玩区域时的最短路，运行时按 regionsInPlay 现算/缓存
}

export interface GridConfig {
  mapId: 'usa';
  turnTimeoutSeconds: 60 | 120 | 180 | 300; // 默认 120
  twoPlayerVariant: 'classic';           // 预留 'trust'
  regionsMode: 'auto' | 'manual';        // auto = 随机抽选相连区域（默认，原版规则）；manual = 使用 regions 指定的区域
  regions: RegionId[];                   // 自选模式的在玩区域（去重升序）；auto 模式为空数组
}

export interface GridPlayerState {
  id: string;
  nickname: string;
  seat: number;
  money: number;                          // 电力币，公开
  plants: number[];                       // 持有的电厂编号（升序），长度 ≤ maxPlants
  fuel: Record<FuelId, number>;           // 合并燃料池（公开），受储存上限约束
  // 城市不重复存储：由 board.cities[*].houses 推导
}
```

### 5.2 服务端权威状态 `GridState`

```ts
export type GridPhase =
  | 'AUCTION'          // 提名 / 出价
  | 'AUCTION_DISCARD'  // 买到超额电厂后选择弃置哪一座
  | 'BUY_FUEL'         // 购买燃料
  | 'DISCARD_FUEL'     // 弃厂后燃料超储存上限，退回供应堆
  | 'BUILD'            // 铺设城市
  | 'BUREAUCRACY'      // 选择运行的电厂
  | 'GAME_OVER';

export interface GridState {
  config: GridConfig;
  phase: GridPhase;
  round: number;
  step: Step;
  step3Pending: boolean;
  step3CardInMarket: boolean;

  order: string[];                       // 当前回合顺序（order[0] 为先手）
  players: GridPlayerState[];            // 按 seat 升序

  // 阶段 2
  phase2: {
    cursor: string | null;
    bought: string[];
    optedOut: string[];
    anyBought: boolean;
    auction: AuctionState | null;
  };
  pendingDiscardPlant: { playerId: string; newPlantNumber: number } | null; // 仅 AUCTION_DISCARD 非空

  // 阶段 3/4/5 的串行行动指针（order 中的下标）
  activeIndex: number;                   // 阶段 3/4：从 order.length-1 递减；阶段 5：从 0 递增；结束后为 -1 表示本阶段已收尾

  // 电厂市场与牌堆
  market: number[];                      // 实牌编号升序；步骤 1/2 为 8 张，Step 3 单排为 6 张（会随移除减少）
  deck: number[];                        // index 0 为牌堆顶
  step3Stash: number[];

  // 资源
  fuelMarket: Record<FuelId, number>;    // 市场存量（= 占用的格数×每格数量，连续块，见 6.4）
  fuelSupply: Record<FuelId, number>;    // 供应堆存量
  fuelRestockDone?: boolean;             // 阶段 5 收尾的幂等标记

  // 地图
  regionsInPlay: RegionId[];
  cities: Record<CityId, { houses: string[] }>;   // houses[0] 为第一座（10 位），依次 15、20

  // 阶段 5 结算明细（用于终局与日志）
  powerResults: Record<string, { powered: number; income: number }>;  // 每回合重置

  rankings?: GridRankingEntry[];         // GAME_OVER 时写入
}
```

### 5.3 终局排名

阶段 4 结束触发终局后（不再进入阶段 5）：

1. 对每位玩家计算 `maxPowered = min(城市数, 当前电厂+燃料池下的最大可供电城市数)`（第 6.1 节，**不消耗**燃料、不发钱）。
2. 排序：`maxPowered` 降序 → `money` 降序 → 城市数降序 → `seat` 升序兜底。
3. 名次：前三项完全相同的玩家并列同一名次（后续名次顺延，如 1、1、3）。
4. `rankings[i] = { playerId, rank, score: maxPowered, details: { cities, money, plantCount, powered } }`。
5. 结算页展示「可供电城市数 / 城市数 / 现金 / 电厂列表」。

### 5.4 Action 联合类型

```ts
export type GridAction =
  | { type: 'NOMINATE'; plantNumber: number; bid: number }          // 阶段 2：提名并开价
  | { type: 'BID'; amount: number }                                  // 阶段 2：加价
  | { type: 'BID_PASS' }                                             // 阶段 2：放弃本场拍卖
  | { type: 'AUCTION_PASS' }                                         // 阶段 2：放弃本回合提名（第 1 回合非法）
  | { type: 'DISCARD_PLANT'; plantNumber: number }                   // AUCTION_DISCARD：弃置原有电厂
  | { type: 'DISCARD_FUEL'; fuel: Partial<Record<FuelId, number>> }  // DISCARD_FUEL：退回燃料到供应堆
  | { type: 'BUY_FUEL'; fuel: FuelId; count: number }                // 阶段 3：买燃料
  | { type: 'END_BUY' }                                              // 阶段 3：结束购买
  | { type: 'BUILD_CITY'; cityId: CityId }                           // 阶段 4：建造一座城市
  | { type: 'END_BUILD' }                                            // 阶段 4：结束建造
  | { type: 'POWER_PLANTS'; plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }> }; // 阶段 5
```

`applyAction` 必须校验：`action.type` 与 `phase` 匹配、行动者等于当前应行动者、数值合法；任何非法返回 `{ valid: false, errorCode }` 且不修改 `state`。错误码使用平台 `SubmitErrorCode` + 插件内部细分 `error` 字符串（如 `PLANT_NOT_IN_MARKET`、`BID_TOO_LOW`、`NOT_ENOUGH_MONEY`、`CITY_FULL`、`CITY_NOT_ADJACENT`、`STORAGE_EXCEEDED`、`FUEL_NOT_OWNED` 等，界面按码映射主题文案）。

### 5.5 语义事件 `GridEvent`

```ts
export type GridEvent =
  | { type: 'ROUND_START'; round: number; step: Step; order: string[]; step3Pending: boolean }
  | { type: 'AUCTION_PASS'; actorId: string }
  | { type: 'AUCTION_START'; actorId: string; plantNumber: number; bid: number }
  | { type: 'BID'; actorId: string; plantNumber: number; amount: number }
  | { type: 'BID_PASS'; actorId: string; plantNumber: number }
  | { type: 'PLANT_WON'; actorId: string; plantNumber: number; price: number }
  | { type: 'PLANT_DISCARDED'; actorId: string; plantNumber: number }
  | { type: 'FUEL_DISCARDED'; actorId: string; fuel: Partial<Record<FuelId, number>> }
  | { type: 'PLANT_REMOVED'; plantNumber: number; reason: 'no_purchase' | 'step2' | 'obsolete' | 'step3' | 'end_of_step3_round' }
  | { type: 'PLANT_ADDED'; plantNumber: number }                    // 补牌进入市场（公开信息）
  | { type: 'STEP3_CARD_DRAWN'; phase: 'PHASE2' | 'PHASE4' | 'PHASE5' }
  | { type: 'STEP_CHANGED'; step: Step; reason: 'step2_cities' | 'step3_card' }
  | { type: 'FUEL_BOUGHT'; actorId: string; fuel: FuelId; count: number; cost: number }
  | { type: 'CITY_BUILT'; actorId: string; cityId: CityId; slot: number; houseCost: number; linkCost: number; totalCost: number }
  | { type: 'PLANTS_POWERED'; actorId: string; plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>; powered: number; income: number }
  | { type: 'MARKET_RESTOCKED'; added: Partial<Record<FuelId, number>> }
  | { type: 'GAME_OVER'; rankings: GridRankingEntry[] };
```

> **隐私红线**：`PLANT_ADDED` 只含进入市场的编号（公开）；**不得**出现 `deck` 剩余内容、`step3Stash` 内容、开局移出的 8/4 张牌。事件不含任何玩家文案。

### 5.6 玩家视角 `GridPlayerView` 与裁剪规则

```ts
export interface GridPlayerView {
  youId: string;
  phase: GridPhase;
  round: number;
  step: Step;
  step3Pending: boolean;
  step3CardInMarket: boolean;
  order: string[];
  activePlayerId: string | null;
  players: Array<{ id; nickname; seat; money; plants: number[]; fuel: Record<FuelId, number>; cities: CityId[]; maxPlants: number; storage: { coalOilCap: number; coalOnlyCap: number; oilOnlyCap: number; garbageCap: number; uraniumCap: number } }>;
  market: number[];                      // 实牌
  deckCount: number;                     // 只给张数
  step3StashCount: number;
  fuelMarket: Record<FuelId, number>;
  fuelSupply: Record<FuelId, number>;
  fuelPrices: Record<FuelId, number | null>;   // 当前最便宜单价（存量为 0 时为 null）
  cities: Record<CityId, { houses: string[] }>;
  regionsInPlay: RegionId[];
  auction: AuctionState | null;
  phase2: { bought: string[]; optedOut: string[] };
  pendingDiscardPlant: { playerId: string; newPlantNumber: number } | null;
  discardFuelMin?: Partial<Record<FuelId, number>>;  // DISCARD_FUEL 时的当前超限提示（非强制最小值）
  powerResults: Record<string, { powered: number; income: number }>;
  rankings?: GridRankingEntry[];
  hints: GridHints;                      // 仅针对 youId 的合法性提示与预览
}

export interface GridHints {
  nominatablePlants: number[];                         // 当前市场可提名（且买得起底价）
  bidRange: { min: number; max: number } | null;       // 轮到自己出价时的合法区间
  canPassAuction: boolean;                             // 第 1 回合为 false
  buildable: Record<CityId, { houseCost: number; linkCost: number; total: number; slot: number; affordable: boolean; path?: CityId[] }>; // path = 一条最短路（起点为己方城市，终点为该城）
  fuelBuyCost: Record<FuelId, Array<{ count: number; cost: number }>>; // 每种燃料买 1..k 个的累计价格（直到买不起或存不下为止）
  autoPowerPlan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>; // 最大可供电方案
  maxPowerable: number;                                // 当前（不消耗）最多可供电城市数
  incomePreview: number[];                             // incomePreview[i] = 供 i 城的收入（0..min(城市数,20)）
  discardFuelOverflow: number;                         // DISCARD_FUEL 时当前燃料总数 − 可行上限（参考值，不要求恰好退回这么多）
}
```

裁剪规则：`deck`、`step3Stash` 只暴露张数；开局移出的牌不出现；其余信息全部公开。`hints` 由服务端计算（客户端不重复实现规则），供移动端高亮与托管使用。

---

## 6. 关键算法（服务端实现，纯函数）

### 6.1 最大可供电城市数 `maxPowerable(state, playerId, { consume: false })`

- 输入：玩家电厂集合（≤ 4 座）、燃料池 `F`、城市数 `C`。
- 对每座电厂的运行方式枚举「燃料消耗选项」：
  - `fuel_x` 电厂：`{ fuel_x: fuelCost }`；
  - `eco`：`{}`；
  - `hybrid`：`{ fuel_1: i, fuel_2: fuelCost − i }`，`i = 0..fuelCost`。
- 在 2^4 个子集 × 混合配比的笛卡尔积中求 `Σ capacity` 最大且燃料总消耗 ≤ `F` 的方案（规模极小，直接 DFS + 剪枝）。
- 结果 `powered = min(C, best)`；返回 `{ powered, plan }`（`plan` 即 `autoPowerPlan`）。
- 阶段 5 玩家提交的 `plan` 用同一函数校验燃料是否足够（但不要求最优）；终局评分用该函数算 `maxPowered`。

### 6.2 储存上限可行性 `isStorageFeasible(plants, fuel)`

设 `C_coal = Σ 2×fuelCost`（仅煤电厂）、`C_oil`（仅油电厂）、`H = Σ 2×fuelCost`（混合电厂）、`C_garb`、`C_ura`。合并燃料池可行当且仅当：

```text
fuel.fuel_3 ≤ C_garb
fuel.fuel_4 ≤ C_ura
fuel.fuel_1 ≤ C_coal + H
fuel.fuel_2 ≤ C_oil  + H
fuel.fuel_1 + fuel.fuel_2 ≤ C_coal + C_oil + H
```

（煤/油到「仅煤 / 仅油 / 混合」三类电厂的二分图匹配，Hall 条件恰好是以上三式；垃圾、铀各自独立。）`eco` 电厂不计容量。

### 6.3 废弃电厂检查 `removeObsoletePlants(state, context)`

```text
maxCities = max(players.map(cityCount))
loop:
  actual = currentMarket(state)               // 单排形态取全部实牌；否则取 market 前 4 张（含阶段 2 中途标记卡暂居未来时）
  if actual 为空 → break
  lowest = actual[0]                          // market 升序，故为最低编号实牌
  if lowest > maxCities → break
  移除 lowest（移出游戏），发 PLANT_REMOVED(reason:'obsolete')
  走 drawPlant(state, context)                // 可能抽到 Step 3 卡；若抽到则市场变单排且后续补牌来自新牌堆
```

- 触发时机：每次 `BUILD_CITY` 成功后；`drawPlant` 补入新牌后（含阶段 2 买厂补牌、无人买厂补牌、Step 2 转换补牌、阶段 5 市场更新补牌）；`step3Pending` 后阶段 4 的后续补牌。**阶段 3/阶段 5 的燃料操作不触发**。
- 注意：`step3CardInMarket === true` 时标记卡不算实牌，不参与编号比较；`actual` 仍取 4 张最低实牌。

### 6.4 燃料市场：价格与补充

市场用**存量计数**表示（占用的格子永远是从便宜端开始的一段连续块）：

```ts
const NON_URANIUM_CAP = 24;            // 8 格 × 3 个
const URANIUM_CAP = 12;
const URANIUM_PRICES = [16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1]; // 存量 1..12 时最便宜单价（存量 k 表示占用最贵的 k 个格：16,14,12,10,8,7,6,5,4,3,2,1）

function unitPrice(fuel: FuelId, stock: number): number {
  if (fuel === 'fuel_4') return URANIUM_PRICES[stock - 1];     // stock ≥ 1
  return 8 - Math.floor((stock - 1) / 3);                      // 1..24 → 1..8
}

// 买入 count 个的累计价（从最便宜端连续取）
function buyCost(fuel: FuelId, stock: number, count: number): number {
  let cost = 0;
  for (let i = 0; i < count; i++) cost += unitPrice(fuel, stock - i);
  return cost;
}
```

- 校验：`stock ≥ count`、`buyCost ≤ money`、买入后 `isStorageFeasible`。
- 补充（阶段 5）：`add = min(restock[step][fuel], CAP[fuel] − stock, fuelSupply[fuel])`；`stock += add; fuelSupply -= add`。
- 校验示例：初始煤 24 → 单价 1；初始油 18 → 8 − ⌊17/3⌋ = 3；初始垃圾 6 → 8 − ⌊5/3⌋ = 7；初始铀 2 → 14。

### 6.5 资源补充表（按人数 × 步骤；顺序：煤、油、垃圾、铀）

| 人数 | Step 1 | Step 2 | Step 3 |
| :---: | :--- | :--- | :--- |
| 2 人 | 3 / 2 / 1 / 1 | 4 / 2 / 2 / 1 | 3 / 4 / 3 / 1 |
| 3 人 | 4 / 2 / 1 / 1 | 5 / 3 / 2 / 1 | 3 / 4 / 3 / 1 |
| 4 人 | 5 / 3 / 2 / 1 | 6 / 4 / 3 / 2 | 4 / 5 / 4 / 2 |

> 数据来源：开源实现 `andrewswan/power-grid` 的 `StandardResourceMarket.java`（与经典版规则书附表一致）；5/6 人两行（5 人：`5/3/2/1 · 6/4/3/2 · 4/5/4/2`；6 人：`7/5/3/2 · 9/6/5/3 · 6/7/6/3`）不在本作范围。若与实体版印刷有出入，只需改这一张数据表，不影响规则代码。

### 6.6 支付表

`PAYMENT_TABLE = [10, 22, 33, 44, 54, 64, 73, 82, 90, 98, 105, 112, 118, 124, 129, 134, 138, 142, 145, 148, 150]`（下标 = 供电城市数 0..20；超过 20 按 150 计，裁决 R11）。

### 6.7 连接费用与最短路

- 图 `G(regionsInPlay)`：节点 = 在玩区域的城市（3 区 21 个 / 4 区 28 个），边 = 两端点均在玩区域内的连接，权重 = 连接费用（含 0 费用边，如 Cheyenne–Denver、New York–Philadelphia、Savannah–Jacksonville）。
- `allPairsCost` 在 `setup` 时对 `G` 跑一次 Floyd–Warshall（≤ 42³，微秒级）并缓存于状态派生层（不写入 `state`，由纯函数按 `regionsInPlay` 记忆化）。
- 玩家已有城市 `S` 时，目标城 `c` 的连接费用 `linkCost = min_{s∈S} allPairsCost[s][c]`；若不可达（理论上在玩区域连通时不会发生），该城不可建造。
- 新开网（`S` 为空）：`linkCost = 0`，`houseCost = 10`。

### 6.8 区域抽选

`setup` 时按 1.3 第 1 步执行；跨区邻接图见附录 B（6 个区域、9 对邻接边）。伪代码：

```ts
function pickRegions(n, rng): RegionId[] {
  const pick = [pickOne(ALL_REGIONS, rng)];            // 随机起点
  while (pick.length < n) {
    const frontier = neighborsOf(pick).filter((r) => !pick.includes(r)); // 与已选集合相邻的未选区域
    pick.push(pickOne(frontier, rng));                 // 6 区邻接图连通，frontier 不会为空
  }
  return pick.sort();
}
```

- **必须保证连通**，不能只检查「每个入选区域至少有一个入选邻居」——后者允许 `{region_1, region_2, region_5, region_6}` 这类「两个连通分量」的组合，会导致跨区城市不可达、建城阶段无城可建。
- 连通性同时保证 6.7 中任意两座在玩城市之间 `allPairsCost` 有限。

---

## 7. 托管 AI（`pickBotAction`）

Bot 只依据 `GridState` + 自己视角做**合法**决策，目标简单但能完整推进对局；任何情况下兜底取 `getValidActions` 的第一个动作。

| 阶段 | 策略 |
| :--- | :--- |
| `AUCTION`（提名） | 估值函数 `value(plant) = capacity / (number + 2) + (eco ? 0.6 : 0) + (hybrid ? 0.3 : 0) + (capacity > 现有总容量 ? 1 : 0)`；第 1 回合必须提名：在买得起的当前市场电厂里选 `value` 最高者，开价 = 编号；之后仅当 `value` 最高者能让总容量提升且 `money − 编号 ≥ 15` 才提名，否则 `AUCTION_PASS`（2 人局上限 4 座，容量未满时放宽门槛） |
| `AUCTION`（出价） | 心理上限 `limit = min(money, floor(number * 1.4) + capacity * 2)`；若 `highestBid + 1 ≤ limit` 且当前价仍低于 `value` 折算价 → `BID(highestBid + 1)`，否则 `BID_PASS` |
| `AUCTION_DISCARD` | 弃置「容量最低 → 燃料需求最高 → 编号最低」的原有电厂（保留高容量与环保电厂） |
| `DISCARD_FUEL` | 反复把当前数量最多的燃料退 1 个（并列时按 `fuel_1 > fuel_2 > fuel_3 > fuel_4`）直到可行 |
| `BUY_FUEL` | 先算 `autoPowerPlan` 需要的燃料；按电厂容量降序补齐缺口（混合电厂优先用当前更便宜的煤/油），每买 1 个都校验现金与储存；**还有扩建空间时（1 ≤ 城市数 < 终局城市数）每笔购买至少保留 10 电力币作建城储备**，避免把现金全换成燃料而永远买不起城市；补满后若现金 ≥ 30 且储存有空位，再买最便宜的 1 个；最后 `END_BUY` |
| `BUILD` | 在 `hints.buildable` 里选 `total` 最小且 `affordable` 的城市；`END_BUILD` 条件：城市数 ≥ 3 且 `money − total < 10`，或没有可负担城市；若开局无城市且最便宜的城也负担不起则直接 `END_BUILD` |
| `BUREAUCRACY` | 直接提交 `hints.autoPowerPlan`（最大可供电方案；并列时优先少烧燃料） |

---

## 8. 规则裁决记录（原文歧义点的实现口径）

| # | 议题 | 裁定 | 依据 / 说明 |
| :---: | :--- | :--- | :--- |
| R1 | Step 2 生效时机 | **阶段 4 结束后、阶段 5 开始前**：当轮阶段 5 用 Step 2 补充表，下一轮起才允许第二座房屋 | 规则书：「Step 2 starts before phase 5 (bureaucracy) after a player has built his 7th city during phase 4」；且 Step 2 移除最低电厂「remove ONCE」与「多人同回合达标」表述吻合 |
| R2 | Step 3 卡三种抽到时点 | 市场立即单排 6 座；`step` 在阶段边界升 3（阶段 2 抽到→阶段 3 起；阶段 4→阶段 5 起；阶段 5→下回合阶段 1 起） | 规则书 Step 3 段落逐条对应 |
| R3 | 阶段 4 收尾顺序 | 先判终局；已终局则**不**做 Step 2 转换、不进入阶段 5 | 规则书：「The game ends immediately after phase 4」 |
| R4 | 连接路径穿城 | 可穿过在玩区域内任意城市（含对手/已满城市），不额外付费、不受占位限制；不可穿过未入选区域的城市 | 规则书：「The player may build through a city without placing a house there」 |
| R5 | 废弃电厂检查时机 | 每次补牌入市场后立即连锁执行，直到当前市场最低实牌 > 全场最高城市数；Step 3 标记卡不参与比较 | 规则书：「at any time… immediately remove… It is also possible that newly drawn power plants must be immediately discarded」 |
| R6 | 阶段 2 的 Step 3 标记卡 | 放在未来市场末尾，不可被竞拍；阶段 2 结束时与最低实牌一起移除且不补牌 | 规则书 Step 3 第 1 种情形 |
| R7 | 未入选区域 | 城市不可建造、不可作为连接中转、不参与最短路 | 规则书：「every player can play in all the chosen areas」 |
| R8 | 2 人变体 | 采用经典变体（4 厂上限、3 区域、弃 8 厂、Step 2 = 10 城、终局 21 城）；Trust 假人变体不做 | 规则书人数附表 |
| R9 | 拍卖放弃与再入场 | `BID_PASS` 只退出本场拍卖，后续拍卖仍可出价；`AUCTION_PASS`（放弃提名）则本回合后续拍卖均不可出价；被超价后可继续加价直到自己放弃 | 规则书阶段 2 段落 |
| R10 | 燃料存储模型 | 服务端按「合并燃料池 + 6.2 可行性」判定；弃厂后若超限进入 `DISCARD_FUEL` 由玩家决定退回哪些燃料（退回供应堆） | 规则书：「player may move resources… otherwise returns the resources to the supply」 |
| R11 | 收入表上限 | 供电城市数 > 20 按 150 计 | 支付表印刷止于 20 |
| R12 | 终局平局 | 可供电城市数 → 现金 → 城市数 → 并列同名次 | 规则书终局段落（第 4 级为我们补充的确定性兜底） |
| R13 | 第 1 回合必须买厂 | 第 1 回合禁用 `AUCTION_PASS`；若出现「唯一有资格提名的玩家现金低于当前市场最低编号」（理论上不会发生）则防御性标记其已放弃，避免死锁 | 规则书：「In the first round of the game, each player must buy a power plant」 |
| R14 | 阶段 3 不改变电厂数 | `DISCARD_FUEL` 只能由 `AUCTION_DISCARD` 进入；`BUY_FUEL` 阶段禁止弃厂 | 规则书阶段 3 |
| R15 | 阶段 2 无人买厂 | 仅当 `round > 1` 且本阶段无成交时，移除当前市场最低实牌并补 1 张（补到 Step 3 卡按 4.1 阶段 2 分支） | 规则书阶段 2 例外条款 |
| R16 | 第 1 回合阶段 2 后重排顺序 | 阶段 2 结束立即按「城市数（此时全 0）→ 最高电厂编号」重排，阶段 3/4/5 用新顺序 | 规则书阶段 2 例外条款 |
| R17 | Step 3 早于 Step 2（极罕见） | 先补做 Step 2 的一次性市场调整（`step = 2`、移除当前市场最低实牌并补 1 张），再执行 Step 3 卡的移除（移除最低实牌、不补、洗回 `step3Stash`）。阶段 2 抽到：结束阶段 2 时先补 Step 2 调整再移除标记卡与最低实牌；阶段 4/5 抽到：先洗回牌堆、补 Step 2 调整、再移除最低实牌；阶段 5 本次资源补充按 Step 2 列（中列）执行最后一次 | 规则书 Step 3 注记：「Extremely rarely, Step 3 may begin before Step 2. In this case, first perform all changes for Step 2 before directly continuing with the changes for Step 3.」及「阶段 5 翻出 Step 3 卡时补充按 Step 2 列最后执行一次」 |

---

## 9. 规则边界用例清单（单测必须覆盖）

| # | 用例 | 期望 |
| :---: | :--- | :--- |
| 1 | 2/3/4 人 `setup` | 在玩区域 3/3/4（21/21/28 城）；`deck.length` 26/26/30 且 `deck[0]===13`；市场 8 张 `[3..10]` 与牌堆无重复编号；`maxPlants` 4/3/3；`step2Cities` 10/7/7；`endCities` 21/17/17 |
| 2 | 初始资源与价格 | `fuelMarket = {24,18,6,2}`、`fuelSupply = {0,6,18,10}`、最便宜单价 `{1,3,7,14}` |
| 3 | 初始市场 | `market = [3..10]`，当前市场 `[3,4,5,6]` |
| 4 | 区域抽选连通性 | 2/3/4 人各 100 个 seed 下所选区域集合均**整体连通**（区域邻接诱导子图只有一个连通分量，即任意两入选区域可沿跨区连接互达）、不重复、且必含「与已选集合相邻」的生长顺序；未入选区域城市不可建造、不可作连接中转 |
| 5 | 第 1 回合必须提名 | `AUCTION_PASS` 返回非法；买不起任何当前市场电厂时防御性跳过不死锁 |
| 6 | 提名校验 | 非当前市场电厂、`bid < number`、`bid > money` 均非法 |
| 7 | 单人提名立即成交 | 其他人都已买/放弃时 `NOMINATE` 当场成交，价格 = 开价，市场立即补牌 |
| 8 | 出价环与成交 | 三人竞价后最高价者成交；`BID` ≤ `highestBid` 非法；`BID > money` 非法；`BID_PASS` 后不可再出价；仅剩一人时立即成交 |
| 9 | 被超价后可再出价 | A 提名、B 加价、A 再加价合法；A 放弃则 B 成交 |
| 10 | 非提名者成交后提名者继续 | 赢家 ≠ 提名者 → 提名者仍可再次提名或 `AUCTION_PASS` |
| 11 | 每人每回合最多 1 座 | 已买玩家不再进入提名/出价环 |
| 12 | 第 2 回合起无人买厂 | 移除当前市场最低实牌并补 1 张（8→8） |
| 13 | 超额买厂 | 第 4 座（3 人局）→ `AUCTION_DISCARD`；弃置新买电厂非法；弃置后若燃料超限 → `DISCARD_FUEL`，退回后回到 `AUCTION` 且光标正确 |
| 14 | 弃厂燃料退回供应堆 | 退回的燃料进入 `fuelSupply` 而非 `fuelMarket`；弃置电厂不进市场/牌堆 |
| 15 | 储存上限（合并池） | 仅煤电厂存油非法；混合电厂可存煤+油合计 ≤ 2×cost；超限买燃料非法；垃圾/铀各自独立上限 |
| 16 | 燃料价格阶梯 | 买 1..k 个的累计价与手工计算一致（煤 24→1,1,1,2…；铀 2→14,12…）；存量不足非法 |
| 17 | 燃料购买扣款与库存 | `money`、`fuelMarket`、玩家 `fuel` 三方守恒；`fuelSupply` 不变 |
| 18 | 阶段 3 逆序 | 行动指针从 `order` 末位递减；全部 `END_BUY` 后进入 `BUILD` 且指针复位到末位 |
| 19 | 开网 | 无城市玩家在任意在玩区域空城建造只付 10；未入选区域城市非法 |
| 20 | 连接费用 | 目标城连接费用 = 到己方城市的最短路（含 0 费用边）；可穿对手城市；不可穿未入选区域；`totalCost = houseCost + linkCost` |
| 21 | 建筑位价格与容量 | Step 1 仅 10；Step 2 第 2 座 15；Step 3 第 3 座 20；Step 1 满城非法；同一玩家同城重复建造非法 |
| 22 | 现金不足 | `totalCost > money` 非法且状态不变 |
| 23 | 废弃电厂连锁 | 玩家建城后市场最低实牌 ≤ 其城市数 → 连续移除并补牌；新抽到的低编号牌也会被立即移除 |
| 24 | Step 2 触发 | 阶段 4 结束时有人达 `step2Cities` → `step=2`、移除最低实牌并补 1 张、当轮阶段 5 用 Step 2 补充表、下一轮起可建第二座房屋 |
| 25 | Step 2 只触发一次 | 已 `step=2` 后再有人达标不重复移除 |
| 26 | Step 3 卡在阶段 2 抽到 | 标记卡置于未来市场末尾不可拍；牌堆换成 `step3Stash` 洗牌；拍卖继续；阶段 2 结束移除标记卡 + 最低实牌（不补牌），市场 6 张；阶段 3 起 `step=3` |
| 27 | Step 3 卡在阶段 4 抽到 | 移除标记卡 + 最低实牌（不补牌），市场 6 张；阶段 4 继续（仍按 Step 2 建筑规则）；阶段 5 起 `step=3` 且补充用 Step 3 表 |
| 28 | Step 3 卡在阶段 5 抽到 | 最高实牌先压入 `step3Stash`；抽到卡后移除最低实牌、洗回 `step3Stash`、市场 6 张；本阶段补充仍用 Step 2 表；下一回合 `step=3` |
| 29 | Step 3 市场与阶段 5 | 单排 6 座全部可拍；阶段 5 移除最低实牌并补 1 张；牌堆空后市场逐回合缩小且不报错 |
| 30 | 阶段 5 供电 | 混合电厂可选煤/油配比；燃料退回供应堆；`powered = min(容量和, 城市数)`；0 城收入 10；收入表查值正确；空计划合法 |
| 31 | 阶段 5 资源补充 | 按人数×步骤表补充，受「容量 − 存量」与供应堆双重截断；铀从 16 号格方向补（存量表示下等价于 +add） |
| 32 | 终局触发 | 阶段 4 结束有人达 `endCities` → 直接 `GAME_OVER`，不进入阶段 5、不做 Step 2 转换；阶段 4 中途达标不立即结束 |
| 33 | 终局排名 | 可供电城市数降序 → 现金降序 → 城市数降序 → 并列同名次；不消耗燃料不发钱 |
| 34 | 阶段 2 后重排顺序 | 第 1 回合阶段 2 结束按最高电厂编号重排；第 2 回合起按「城市数 → 最高电厂编号」在回合开始重排 |
| 35 | 视角裁剪 | 序列化后不含 `deck` 内容、`step3Stash` 内容、开局移出牌；`deckCount` / `step3StashCount` 正确 |
| 36 | 非法操作不改状态 | 所有非法 `applyAction` 返回 `valid:false`，深比较 `state` 不变 |
| 37 | 托管合法性 | 2–4 人、多组 seed 全程由 `pickBotAction` 推进，每步合法且能到达 `GAME_OVER` |
| 38 | 配置规范化 | 非法 `turnTimeoutSeconds` / `mapId` / `twoPlayerVariant` 回落默认值；`regions` 过滤非法 ID、去重升序；`auto` 清空 `regions`；自选不合法时 `setup` 回退随机抽选 |
| 39 | 性能 | 4 人局 `pickBotAction` 单步 < 5ms；整局托管（约 60–120 动作）< 500ms |

---

## 10. 与平台对接（不改平台核心）

### 10.1 GamePlugin 映射

| 契约 | grid_core 实现 |
| :--- | :--- |
| `meta` | `{ id: 'grid_core', minPlayers: 2, maxPlayers: 4, defaultSkinId: 'grid_core.classic_grid', defaultConfig }` |
| `setup(ctx)` | 第 1.3 节 |
| `getTurnInfo(state)` | `{ round, phase, activePlayerIds: activePlayerId(state) ? [active] : [] }`；`activePlayerId`：`AUCTION` 取 `auction.currentBidder ?? phase2.cursor`；`AUCTION_DISCARD`/`DISCARD_FUEL` 取对应 `playerId`；`BUY_FUEL`/`BUILD`/`BUREAUCRACY` 取 `order[activeIndex]`；`GAME_OVER` 为 `null` |
| `getValidActions(state, playerId)` | 按 `phase` 与 `activePlayerId` 生成；非行动者返回 `[]`；每个动作的 `label` 只放抽象码（如 `NOMINATE:12`），界面用主题词典渲染 |
| `applyAction` | 第 3、5.4 节；返回 `{ valid, nextState, events }` 或 `{ valid:false, errorCode, error }` |
| `getPlayerView` | 第 5.6 节（`viewerId` 为 `null` 时按观战视角：`youId: ''`、`hints` 置空结构） |
| `checkGameEnd` | `phase === 'GAME_OVER'` → `{ ended: true, rankings }` |
| `pickBotAction` | 第 7 节 |

- **单次动作粒度**：阶段 2/3/4/5 的每个微动作（提名、出价、买 1 种燃料、建 1 座城、结算供电）都是一次 `applyAction`，平台现有的超时/托管/断线重连机制天然复用；`turnDeadlineAt` 按微动作重置。
- **性能**：`state` 为纯 JSON（无 Map/Set/函数）；单步 `applyAction` 只复制受影响的数组/对象；最短路表按 `regionsInPlay` 记忆化在模块级缓存（不入 `state`）。

### 10.2 需要平台做的两处向后兼容增量（编码阶段确认）

1. **ThemePack v2.1 扩展槽（纯可选字段）**：`vocabulary` 增加 `fuels / regions / cities / terms` 的 grid 键、`logTemplates` 增加 grid 事件键；`assets` 增加 `boardMap / fuelIcons / plantArtByKind / houseTokens`；`tokens.color.fuel`。旧皮肤不填这些字段时，gems 界面完全不受影响。详见 [theme-grid-classic.md](../../design/theme-grid-classic.md) 第 4 节。
2. **前端玩法注册表**：`apps/web/src/games/registry.ts` 追加 `grid_core` 条目（组件懒加载），平台外壳（大厅/房间/聊天/结算框架）零改动；`apps/web/src/platform/Shell.tsx` 中按 `gameId` 分流到玩法组件的地方改为查注册表（若当前已是查表则无需改）。

### 10.3 交付物清单（编码阶段）

| 路径 | 内容 |
| :--- | :--- |
| `packages/games/grid-core/src/{types,data,engine,index}.ts` | 类型、静态数据（42 电厂 + 美国地图 + 支付/补充/变体表）、纯函数引擎、插件导出 |
| `packages/games/grid-core/test/*.test.ts` | 第 9 节 39 组用例（含随机对局托管回归） |
| `themes/grid_core.classic_grid/` | 默认主题包（manifest + SVG 资产，见主题文档） |
| `apps/web/src/games/grid-core/` | 对局界面（4 页签 + 拍卖/建造/发电抽屉 + 结算页） |
| `tools/e2e-grid.ts`（或扩展现有 e2e 脚本） | 2 人/3 人全流程无头浏览器冒烟 |
| `docs/games/grid-core/*`、`docs/design/theme-grid-classic.md` | 本次设计稿 + 实现后回填校验摘要 |

---

## 11. 编码实现与校验摘要（2026-12-19 落地）

### 11.1 产物清单

| 路径 | 内容 |
| :--- | :--- |
| `packages/games/grid-core/src/{types,data,engine,index}.ts` | 类型、静态数据（42 电厂 / 42 城 87 连接 / 6 区邻接 / 支付表 / 补充表 / 铀价阶梯 / 人数变体表）、纯函数引擎（阶段机、拍卖环、单排市场、三时点抽牌、淘汰循环、储存上限、最短路连接、终局排序、托管 AI）、插件与工具导出 |
| `packages/games/grid-core/test/grid-core.test.ts` | 44 条单测：setup 校验、5 阶段 × 3 步骤流转、拍卖/出价/放弃、弃厂与退料、采购价格阶梯与储存上限、建造与最短连接、发电与收入、淘汰循环、终局排序、R1–R16 裁决、2/3/4 人托管整局 |
| `tools/gen-grid-assets.mjs` | 一套生成器产出两套完整 ThemePack v2.1：`themes/grid_core.classic_grid/`（默认）与 `themes/grid_core.candy_works/`（第二套零代码换皮）——manifest、地图底图、区域遮罩、城市/费用牌布局、燃料图标与指示物、6 类电厂插画、卡框/卡背/阶段三卡、4 色房屋、装饰、3 张预览图 |
| `apps/web/src/games/grid-core/ui/` | `GridGameScreen.tsx`（顶栏/回合条/托管条/横幅/4 页签/行动条/抽屉/倒计时/轻提示）、`GridMap.tsx`、`parts.tsx`、`dialogs.tsx`（提名/出价/弃厂/退料/城市/发电/对手/记录/规则/离开）、`GridResultScreen.tsx`、`helpers.ts`、`icons.tsx`、`grid.css` |
| `apps/web/src/games/registry.ts` | `GAME_SCREENS` 追加 `grid_core: GridGameScreen` |
| `apps/web/src/platform/{App,Shell,LobbyScreen,i18n}.tsx|ts` + `platform.css` | 平台多玩法选择：按 `gameId` 选皮肤与界面、按房间自动切玩法、大厅 `.game-picker` 玩法切换（文案只用平台键 `lobby.chooseGame`） |
| `packages/shared/src/theme.ts` | ThemePack v2.1 可选槽位（见主题规范第 4、7 节），旧皮肤零改动 |
| `tools/e2e-grid.ts`（`npm run e2e:grid`） | grid_core 服务端端到端：目录与主题包、2/3/4 人整局结算、双真人双皮肤、超时托管 |

### 11.2 校验结果（全部通过）

| 检查 | 结果 |
| :--- | :--- |
| `npm run typecheck` | 通过（全仓 0 错误） |
| `npx vitest run` | 4 个测试文件 **83/83** 通过（grid-core 44、gems-core 23、engine-core 7、server 9） |
| `npm run vocab:check` | 通过（规则包无中文/无禁止依赖；服务端无玩法词；玩法界面无玩法词与字面色值；平台外壳无玩法词；主题目录无代码） |
| `npm run theme:check` | 通过 **4 套主题**（gems 2 + grid 2；grid 组校验术语 25 键、4 燃料、6 区域、42 城市、约 290 个 `vocabulary.ui` 键、17 个日志模板、全部 Token、地图/布局/预览资源） |
| `npm run e2e:server` | 全部通过（gems 链路无回归） |
| `npm run e2e:grid` | 全部通过：2/3/4 人各 1 真人 + 机器人整局结算且 0 拒绝动作；两真人分别装备 `candy_works` / `classic_grid` 互不干扰并结算积分；超时托管生效与取消 |
| `npm run build` | 通过（前端产物约 369 KB JS / 102 KB CSS，gzip 110 KB / 14.6 KB） |
| 无头 Chrome 整局走查 | `classic_grid` 与 `candy_works` 各以真实点击打完一整局并到结算页（页签/规则/记录/出价/地图建造/城市/发电抽屉均截图），控制台 0 报错 |

### 11.3 实现口径补充（与设计稿的差异或落地细节）

- **拍卖轮转**：`ring = eligible.slice(idx).concat(eligible.slice(0, idx))`，`currentBidder = ring[1]`（仅剩 1 人时当场按当前价成交）；放弃者本场不再出价但仍可参加本轮后续拍卖。
- **单排市场**：`step === 3 || (step3Pending && !step3CardInMarket)` 时市场 6 座全部可拍、无未来市场。
- **阶段二/四/五收尾**：无人买厂时 `endPhase2`——`round > 1 && !anyBought` 移除最低编号电厂并补牌；首回合只重排顺序；`BUY_FUEL` 从 `order` 末位开始逆序采购。
- **储存上限**：`fuel_3 ≤ garbageCap`、`fuel_4 ≤ uraniumCap`、`fuel_1 ≤ coalOnlyCap + hybridCap`、`fuel_2 ≤ oilOnlyCap + hybridCap`、`fuel_1 + fuel_2 ≤ coalOilCap`；每座电厂可存 `2 × fuelCost`。
- **界面决策点 key**：`round|step|phase|activePlayerId|auction(plant:high:bidder)|pendingDiscardPlant.newPlantNumber|bought|optedOut`——key 不变时玩家可自由切页签/收抽屉，待决定页签显示红点，底部行动条按钮可随时重新打开抽屉。
- **燃料购买**：直接消费引擎 `hints.fuelBuyCost[fuel]`（已同时计入现金与储存上限的累计价列表），不重复实现价格逻辑。
- **自选区域（2026-12-19 晚补充）**：`GridConfig` 增 `regions` 字段、`regionsMode` 支持 `'manual'`；新增 `isValidRegionSelection(regions, count)` 与 `meta.configOptions.regionSelection`；房间界面据元信息渲染「随机 / 自选」与 6 个区域色点 chips（切自选时预填一组连通默认，数量不足或不连通时禁用开局并提示），主题两套皮肤补 `room.region*` 8 个键。
- **玩家昵称（2026-12-19 晚补充）**：首次进入用 `platform/nickname.ts` 生成「池名 + 两位数字」随机昵称；大厅点昵称胶囊可打开改名对话框（输入 / 随机一个 / 保存），`PATCH /api/auth/me` 更新后 `rooms.syncNickname` 同步广播到所在房间的成员快照（对局中的玩家名仍以对局快照为准）。
