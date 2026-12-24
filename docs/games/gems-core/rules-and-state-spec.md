# gems_core 玩法规则与引擎状态设计

> v2 修订（2026-12-18）：玩法内核代号 **`gems_core`**，全篇只使用抽象资源 ID（`res_1..res_5`、`wild`）、抽象层级（`tier_1..3`）与抽象里程碑（`patron`），不出现任何主题词汇。规则数值与原版经典玩法 1:1 一致；90 张卡与 10 位美食家的完整数值见 [card-data-appendix.md](./card-data-appendix.md)。玩家看到的名称（奶油/蓝莓/抹茶……或几何小星球的云朵/水滴……）全部由主题包 `vocabulary` 渲染，例如《喵喵甜品屋》的映射见 [theme-cat-patisserie.md](../../design/theme-cat-patisserie.md)。

对应代码目录：`packages/games/gems-core/`（纯函数插件，实现 03 文档的 `GamePlugin` 契约）。

---

## 1. 配件与人数适配

支持 **2～4 人**，开局按人数自动调整：

| 人数 | 5 种基础资源（每种数量） | `wild`（万能资源） | 场上 `patron` 数量 | 默认目标分 `targetPoints` |
| :---: | :---: | :---: | :---: | :---: |
| **2 人** | **4 个** | 5 个 | **3 位**（人数 + 1） | 15 分 |
| **3 人** | **5 个** | 5 个 | **4 位**（人数 + 1） | 15 分 |
| **4 人** | **7 个** | 5 个 | **5 位**（人数 + 1） | 15 分 |

- **基础资源**：`res_1`、`res_2`、`res_3`、`res_4`、`res_5`（5 种，对称，无颜色语义；主题决定它们叫什么、什么颜色）。
- **万能资源 `wild`**：可作为任意一种基础资源 1:1 支付；不能用于 `TAKE_THREE` / `TAKE_TWO`。
- **卡牌总数 90 张**：
  - `tier_1`：40 张（0★ 35 张、1★ 5 张；每种产出各 8 张）
  - `tier_2`：30 张（1★ 10 张、2★ 15 张、3★ 5 张；每种产出各 6 张）
  - `tier_3`：20 张（3★ 5 张、4★ 10 张、5★ 5 张；每种产出各 4 张）
  - 场上每个层级翻开 **4 张明牌**（共 12 张）+ 各自盲抽牌堆。
- **`patron` 总数 10 位**：每位固定 **3★**，只看玩家已购卡牌的**永久产出（bonus）**，不看手中资源与 `wild`。5 位为「4+4」双资源、5 位为「3+3+3」三资源。
- **房间可选配置 `GemsConfig`**：
  - `targetPoints`：默认 `15`（可选 `12` 快速局 / `18` 持久局）
  - `turnTimeoutSeconds`：默认 `120` 秒（可选 `60 / 120 / 180 / 300`）
  - `normalizeConfig` 对非法值一律回落到默认值，不抛异常。

---

## 2. 回合流程与四大行动

开局用 `rngSeed` 洗牌并随机决定一位玩家为先手（`startingSeat`），按座位升序轮流行动。每名玩家在自己的回合中**必须且只能执行以下 4 种行动之一**：

### 行动 A：`TAKE_THREE` — 拿取 3 个不同颜色的基础资源

- 从 5 种基础资源中任选 3 种，每种 1 个（不可拿 `wild`）。
- **特殊边界**：当银行中剩余数量 ≥ 1 的基础资源**不足 3 种**时，允许仅拿取所有仍有库存的颜色各 1 个（即 1 种或 2 种；仍不可借此行动拿同色 2 个）。若银行 5 种基础资源全部为 0，则此行动不可用。

### 行动 B：`TAKE_TWO` — 拿取 2 个同色基础资源

- 选择 1 种基础资源拿 2 个（不可拿 `wild`）。
- **硬性前提**：拿取前银行中该资源数量必须 **≥ 4 个**。

### 行动 C：`RESERVE_BOARD` / `RESERVE_DECK` — 预留 1 张卡牌 + 获得 1 个 `wild`

- **硬性前提**：玩家当前预留卡数量 **< 3 张**。
- **预留对象**：
  1. `RESERVE_BOARD`：场上 12 张明牌中的任意 1 张；
  2. `RESERVE_DECK`：任意一个未空牌堆顶部的 1 张**盲牌**（只对行动者可见卡面）。
- **`wild` 结算**：银行还有 `wild` 时获得 1 个；银行 `wild` 为 0 时**依然可以预留**，只是不再获得。
- **补牌**：从场上拿走明牌后，立即从同层级牌堆顶翻开 1 张补位；牌堆空则留空位（`null`）。
- **可见性**：盲抽保留卡对他人隐藏卡面，只暴露 `{ level, hidden: true }`；场上明牌保留在广播事件里可带 `cardId`（公开信息），但 `PlayerView` 中他人预留卡一律只显示数量/等级，不显示卡面。

### 行动 D：`BUY_BOARD` / `BUY_RESERVED` — 购买 1 张卡牌

- **购买对象**：场上 12 张明牌之一，或自己预留区中的卡牌之一。
- **折扣与支付**：设玩家已购卡牌提供的永久产出为 `bonus[c]`，手中资源为 `res[c]`，则对每种基础资源：
  - 实际需要 `need[c] = max(0, cost[c] - bonus[c])`
  - 先用基础资源支付 `pay[c] = min(res[c], need[c])`
  - 缺口 `shortage = Σ (need[c] - pay[c])`，必须满足 `shortage ≤ res[wild]`（`wild` 1:1 抵扣，自动使用最优数量）
- **结算**：扣除基础资源与 `wild` 并退回银行；卡牌进入已购区（永久提供 1 个 `bonus[card.bonus]` 与 `card.points` 分）；若从场上购买，立即从同层级牌堆补牌。
- 购买不会获得 `wild`；`wild` 不可用于“找零”。

---

## 3. 回合结束必检子阶段与胜负判定

```mermaid
stateDiagram-v2
    [*] --> MAIN_ACTION: 轮到玩家（4 选 1）
    MAIN_ACTION --> DISCARD_RESOURCES: 行动后资源总数 > 10
    MAIN_ACTION --> CHECK_PATRON: 资源总数 <= 10
    DISCARD_RESOURCES --> CHECK_PATRON: 退回至恰好 10 个
    CHECK_PATRON --> CHOOSE_PATRON: 满足 >= 2 位 patron
    CHECK_PATRON --> AUTO_CLAIM_PATRON: 恰好满足 1 位（+3★）
    CHECK_PATRON --> END_TURN_CHECK: 无满足
    CHOOSE_PATRON --> END_TURN_CHECK: 任选 1 位（+3★）
    AUTO_CLAIM_PATRON --> END_TURN_CHECK
    END_TURN_CHECK --> TRIGGER_FINAL_ROUND: 分数 >= targetPoints 且尚未触发终局
    END_TURN_CHECK --> NEXT_PLAYER: 未触发或终局轮未走完
    TRIGGER_FINAL_ROUND --> NEXT_PLAYER: finalRoundTriggered = true（广播事件）
    NEXT_PLAYER --> GAME_OVER: 回到 startingSeat 且 finalRoundTriggered
    NEXT_PLAYER --> MAIN_ACTION: 切换下一位
    GAME_OVER --> [*]
```

对应状态机字段 `phase`：`'MAIN_ACTION' | 'DISCARD_RESOURCES' | 'CHOOSE_PATRON' | 'GAME_OVER'`。

### 子阶段 1：资源上限检查（最多 10 个）

- 行动结束后，若玩家手中所有资源（含 `wild`）总数 **> 10**：进入 `DISCARD_RESOURCES`，要求该玩家选择退回银行的资源组合，直至总数恰好等于 **10**。
- `DISCARD` 行动校验：只能退自己拥有的资源；每种数量为非负整数；退回总数必须恰好等于 `当前总数 - 10`；`wild` 也可以退回。
- 退回后回到主流程，继续做 `patron` 检查（虽然弃牌不会改变 `bonus`，但统一走检查逻辑）。

### 子阶段 2：`patron` 拜访检查（每回合最多 1 位）

- 对照玩家已购卡牌的永久产出 `bonus`，筛出场上满足条件的 `patron`：
  - 0 位：直接结束回合；
  - 恰好 1 位：自动获得（`+patron.points`，通常 3★），从场上移除，广播 `CLAIM_PATRON`；
  - ≥ 2 位：进入 `CHOOSE_PATRON`，由玩家选择 1 位（`CHOOSE_PATRON` 行动）；**同一回合只能获得 1 位**，其余留待后续。

### 终局触发与平局规则

1. 玩家回合结束（含 `patron` 结算）后，若其分数 **≥ `targetPoints`** 且 `finalRoundTriggered === false`：置 `finalRoundTriggered = true`，广播 `FINAL_ROUND` 事件。
2. 必须让本轮剩余玩家全部行动完毕，保证所有人的总回合数完全一致；当行动权回到 `startingSeat` 时对局结束（`phase = 'GAME_OVER'`）。
3. **排名规则**：
   - 第 1 优先级：总★高者胜；
   - 第 2 优先级（同分）：已购卡牌总数**更少**者胜（`patron` 不计入卡牌数）；
   - 第 3 优先级（仍相同）：共同获胜（并列同一名次，后续名次按序顺延，如 1、1、3）。
4. `round` 计数：初始 `round = 1`；每当行动权从最后一个座位回到 `startingSeat` 且对局未结束时 `round += 1`。

---

## 4. 数据结构设计

### 4.1 抽象类型

```typescript
export type BonusResourceId = 'res_1' | 'res_2' | 'res_3' | 'res_4' | 'res_5';
export type ResourceId = BonusResourceId | 'wild';
export type TierId = 'tier_1' | 'tier_2' | 'tier_3';

export interface GemsCardDef {
  id: string;                                   // 't1-01' ~ 't3-20'
  tier: TierId;
  bonus: BonusResourceId;                       // 购买后提供的永久产出
  points: number;
  cost: Partial<Record<BonusResourceId, number>>;
}

export interface GemsPatronDef {
  id: string;                                   // 'p-01' ~ 'p-10'
  points: number;                               // 固定 3
  requirements: Partial<Record<BonusResourceId, number>>;
}

export interface GemsConfig {
  targetPoints: number;                         // 12 | 15 | 18
  turnTimeoutSeconds: number;                   // 60 | 120 | 180 | 300
}
```

### 4.2 服务端权威状态 `GemsState`

```typescript
export type GemsPhase = 'MAIN_ACTION' | 'DISCARD_RESOURCES' | 'CHOOSE_PATRON' | 'GAME_OVER';

export interface GemsReservedCard {
  card: GemsCardDef;
  fromDeck: boolean;                            // true = 盲抽保留
}

export interface GemsPlayerState {
  id: string;
  nickname: string;
  seat: number;
  resources: Record<ResourceId, number>;        // 含 wild
  purchasedCards: GemsCardDef[];
  reservedCards: GemsReservedCard[];
  patrons: GemsPatronDef[];
  points: number;
}

export interface GemsState {
  config: GemsConfig;
  phase: GemsPhase;
  round: number;
  startingSeat: number;
  currentSeat: number;
  finalRoundTriggered: boolean;

  bank: Record<ResourceId, number>;
  decks: Record<TierId, GemsCardDef[]>;         // 数组末尾为牌堆顶（严格保密）
  boardCards: Record<TierId, (GemsCardDef | null)[]>;
  patrons: GemsPatronDef[];                     // 场上剩余 patron

  players: GemsPlayerState[];
}
```

### 4.3 Action 联合类型

```typescript
export type GemsAction =
  | { type: 'TAKE_THREE'; resources: BonusResourceId[] }
  | { type: 'TAKE_TWO'; resource: BonusResourceId }
  | { type: 'RESERVE_BOARD'; tier: TierId; index: number }   // index: 0..3
  | { type: 'RESERVE_DECK'; tier: TierId }
  | { type: 'BUY_BOARD'; tier: TierId; index: number }
  | { type: 'BUY_RESERVED'; cardId: string }
  | { type: 'DISCARD'; resources: Partial<Record<ResourceId, number>> }
  | { type: 'CHOOSE_PATRON'; patronId: string };
```

`applyAction` 必须校验 `action.type` 与当前 `phase` 匹配（如 `DISCARD` 只在 `DISCARD_RESOURCES` 合法、`CHOOSE_PATRON` 只在 `CHOOSE_PATRON` 合法），不匹配返回 `valid: false`。

### 4.4 语义事件 `GemsEvent`

```typescript
export type GemsEvent =
  | { type: 'TAKE_RESOURCES'; actorId: string; resources: Partial<Record<BonusResourceId, number>> }
  | { type: 'RESERVE_CARD'; actorId: string; tier: TierId; source: 'board' | 'deck'; cardId?: string; gainedWild: boolean }
  | { type: 'BUY_CARD'; actorId: string; tier: TierId; cardId: string; points: number; source: 'board' | 'reserved' }
  | { type: 'DISCARD_RESOURCES'; actorId: string; resources: Partial<Record<ResourceId, number>> }
  | { type: 'CLAIM_PATRON'; actorId: string; patronId: string; points: number }
  | { type: 'FINAL_ROUND'; actorId: string; score: number }
  | { type: 'GAME_OVER' }
  | { type: 'PROMPT_DISCARD'; actorId: string; count: number }
  | { type: 'PROMPT_PATRON'; actorId: string; count: number };
```

> **隐私红线**：`RESERVE_CARD` 在 `source: 'deck'` 时**不得携带 `cardId`**；盲抽卡面只出现在行动者自己的 `PlayerView` 中。事件里不含任何玩家文案。

### 4.5 玩家视角 `GemsPlayerView` 与裁剪规则

发给客户端的 `GemsPlayerView` 必须做以下安全裁剪：

1. `decks` 只返回各牌堆剩余张数 `deckCounts: Record<TierId, number>`，**绝不返回**牌堆里的具体卡牌。
2. 对手的预留卡只返回 `{ level: tier, hidden: true }`（不暴露 `cardId`、点数、费用、是否来自牌堆）；自己的预留卡返回完整卡面与 `fromDeck`。
3. 不返回任何文案；只返回抽象 ID 与数值。
4. 附带当前视角玩家的提示包 `hints`（驱动移动端高亮与托管），例如：
   - `canTakeThree: boolean`、`takeThreeMax: number`（当前有库存的基础资源种数）
   - `takeTwoColors: BonusResourceId[]`
   - `canReserve: boolean`、`canBlindReserve: Record<TierId, boolean>`
   - `board: Record<cardId, { status: 'free' | 'withGold' | 'no'; goldNeeded: number; shortage: number }>`
   - `reserved: Record<cardId, { ...同上 }>`
   - `affordableBoardCardIds`、`affordableReservedCardIds`
5. 附带 `mustDiscard: number`（`DISCARD_RESOURCES` 阶段且轮到自己时，需退回的数量）与 `eligiblePatronIds: string[]`（`CHOOSE_PATRON` 阶段且轮到自己时，可选 `patron`）。
6. `players[].bonuses: Record<BonusResourceId, number>` 由已购卡牌汇总得出（服务端计算，避免客户端重复实现规则）；`players[].resources` 对所有玩家公开（筹码是公开信息）。
7. 对局结束（`GAME_OVER`）时附带 `rankings`。

---

## 5. 托管 AI（`pickBotAction`）策略

当玩家掉线或超时由系统托管时，Bot 按以下优先级决策，**保证动作合法且能推进流程**：

1. **`DISCARD_RESOURCES`**：优先保留数量稀缺的颜色与 `wild`，从手头数量最多的基础资源开始退回；`wild` 最后才退。
2. **`CHOOSE_PATRON`**：直接选择可选列表中的第 1 位。
3. **`MAIN_ACTION`**：
   - 优先级 1：若有买得起的卡牌（场上或自己预留），直接 **购买**；候选按“卡牌分数 + 对满足 `patron` 的贡献”打分，高分优先，其次费用低、少用 `wild`。
   - 优先级 2：若可拿 3 个不同资源且手头资源总数 ≤ 7，拿取当前场上高价值卡与 `patron` 最缺的 3 种颜色（有库存的颜色不足 3 种时全拿）。
   - 优先级 3：若可拿 2 个同色资源且资源总数 ≤ 8，拿取需求评分最高且有库存 ≥ 4 的颜色。
   - 优先级 4：若预留卡 < 3 张，保留一张场上高价值牌；场上无牌则盲抽有货的牌堆（优先 `tier_1`）。
   - 兜底：从 `getValidActions` 合法列表中任选 1 个动作执行。
4. **兜底保障**：`GameRuntime.botStep` 若发现 `pickBotAction` 返回的动作被拒绝，会自动取 `getValidActions` 的第一个动作重试，确保 100% 推进回合。

---

## 6. 规则边界用例清单（单测必须覆盖）

| # | 用例 | 期望 |
| :---: | :--- | :--- |
| 1 | 2 / 3 / 4 人开局 | 基础资源每种 4 / 5 / 7 个，`wild` 5 个，场上 `patron` 3 / 4 / 5 位，明牌每层 4 张，牌堆剩余 36/26/16 |
| 2 | `TAKE_THREE` 正常 | 3 种不同基础资源各 +1，银行对应 -1 |
| 3 | `TAKE_THREE` 银行仅剩 2 种有货 | 只拿这 2 种各 1 个合法；拿 3 种或重复颜色非法 |
| 4 | `TAKE_THREE` 银行仅剩 1 种有货 | 拿 1 个合法；拿 2 个非法 |
| 5 | `TAKE_TWO` 银行该色 ≥ 4 | 合法，拿 2 个 |
| 6 | `TAKE_TWO` 银行该色 = 3 | 非法 |
| 7 | 保留超过 3 张 | 第 4 次 `RESERVE_*` 非法 |
| 8 | 银行 `wild` = 0 时预留 | 仍合法，`gainedWild: false`，不获得 `wild` |
| 9 | 盲抽保留 | 事件不含 `cardId`；他人视角只见 `{ hidden: true }`；自己视角可见卡面；场上补牌 |
| 10 | 购买折扣下限 | `need[c] = max(0, cost - bonus)`，不会为负；购买后 `bonus` 增加 1、分数增加 `card.points` |
| 11 | `wild` 自动补缺 | 基础资源不足部分用 `wild` 1:1 抵扣，且只扣必要数量 |
| 12 | 购买后资源总数 > 10 | 进入 `DISCARD_RESOURCES`；`DISCARD` 总数不符 / 超出持有量均非法；恰好退回 10 个后继续检查 `patron` |
| 13 | 恰好满足 1 位 `patron` | 自动获得 +3★ 并从场上移除，广播 `CLAIM_PATRON` |
| 14 | 同时满足 ≥ 2 位 `patron` | 进入 `CHOOSE_PATRON`；只能选 1 位；选不在列表中的 `patron` 非法 |
| 15 | 终局触发 | 达到 `targetPoints` 后 `finalRoundTriggered = true`，本轮剩余玩家全部行动后（回到 `startingSeat`）才 `GAME_OVER` |
| 16 | 平局判定 | 同分时已购卡牌更少者排名靠前；仍相同则并列同一名次 |
| 17 | 牌堆抽空 | 补牌位置为 `null`，不报错；`RESERVE_DECK` 对空牌堆非法 |
| 18 | 非法操作不改状态 | 所有非法 `applyAction` 返回 `valid: false`，入参 `state` 不被修改（深比较一致） |
| 19 | 视角裁剪 | `GemsPlayerView` 序列化后不含任何 `decks` 卡牌内容、不含他人预留卡面 |
| 20 | 托管合法性 | 随机/脚本对局中，`botStep` 每步都成功且最终能到达 `GAME_OVER`（覆盖 2/3/4 人、多局不同种子） |
| 21 | 幂等与版本 | 同一 `actionId` 二次提交被拒绝；过期 `stateVersion` 被拒绝且状态不变 |
| 22 | 配置规范化 | 非法 `targetPoints` / `turnTimeoutSeconds` 回落到 15 / 120 |
