# habitat_core 规则与状态机规范

> 规则版本：**Libellud《自然和弦》(Harmonies, 2024) 官方英文规则书**（LIBELLUD_HARMONIES_RULES_EN，2024-05），交叉验证来源：官方规则 PDF、Board Game Arena 规则页、RulesPal 参考表、中文全译（rule.zhibinai.cn）。玩法机制 1:1 保留，**不使用任何原版名称、术语、美术**；玩家可见文案全部由主题包渲染。
> 人数范围：**2～4 人**（单人模式不在本作范围，写「不在范围」注记）；单局时长：**约 30～45 分钟**。
> 主题皮肤：默认 `cat_patisserie`（喵喵甜品屋，玩法皮肤《喵喵林间》）；第二套 `classic_grid`（经典主题，玩法皮肤《林语秘境》）。原型目录名 `habitat-grove` 仅为文件夹名，本原型画风对应默认主题下的《喵喵林间》；双主题映射见 `docs/design/theme-habitat.md`。

---

## 0. 玩法代号与命名

| 项 | 值 |
| :--- | :--- |
| 玩法内核 ID | `habitat_core` |
| kebab | `habitat-core`（包目录 `packages/games/habitat-core/`、包名 `@boardgame/habitat-core`、设计稿目录 `docs/games/habitat-core/`） |
| 原型目录名 | `habitat-grove`（`docs/design/habitat-grove/`） |
| 主题归属 | 加入既有主题 `cat_patisserie`（默认，pack `isDefault: true`）与 `classic_grid`；**不新建主题** |
| 抽象 ID 前缀 | 地形 `terr_*`、动物卡 `card_*`、区域 `zone_1..5`、格位 `cell_*` |

## 1. 范围与设计原则

- **随机性只发生在**：布袋抽地形片（开局填区、每回合补区）、洗动物卡牌堆、起始玩家选择。全部由注入的 `rng` 驱动，可复现。
- **信息可见性**：
  - 全员公开：中央版图 5 个区域的地形片、场上 5 张翻开动物卡、各玩家个人版图（含叠放高度）、各玩家已放置动物方块、各玩家手牌区（已拿动物卡）。
  - 仅对本人可见：本人暂存区中**待暂放**的地形片明细 `pending: string[]`（Gate 7 增量；他人视图恒为空数组，只以 `pendingCount` 汇总暂存区总量，已暂放片 `stagedTokens` 在确认前同样不公开）。本作无暗牌；布袋剩余内容对所有人保密，只公开总数。
  - `getPlayerView` 裁剪范围：其他玩家的手牌区动物卡**完整可见**（原版规则无隐藏信息），但为减少广播体积，其他玩家的个人版图以**压缩格位摘要**下发（每格：顶层颜色 + 高度 + 是否有动物），本人版图为完整明细。
- **平台原则**：规则包只处理抽象 ID 与数值；不改 `engine-core` 语义；平台只允许可选字段增量。

## 2. 配件、人数变体与 setup

### 2.1 配件清单

| 配件 | 数量 | 抽象 ID | 说明 |
| --- | --- | --- | --- |
| 地形片 | 120 | `terr_grey`×23 / `terr_blue`×23 / `terr_brown`×21 / `terr_green`×19 / `terr_yellow`×19 / `terr_red`×15 | 六色地形片，装入布袋 |
| 动物卡 | 32 | `card_01..card_32` | 每张含栖息地图案、方块数、分值栏 |
| 动物方块 | 66 | （计数资源，无 ID） | 琥珀色透明方块 |
| 中央版图 | 1 | `zone_1..zone_5` | 2–4 人面：5 个区域，每区放 3 枚 |
| 个人版图 | 每人 1 | `cell_A1..cell_E5`（见 2.3） | 双面 A 河流 / B 岛屿；全体同面 |
| 自然之灵卡/方块 | 10 / 4 | — | **不在范围**（进阶变体，v1 不实现） |

### 2.2 人数变体表

| 人数 | 中央版图区域 | 每区地形片 | 场上动物卡 | 布袋总量 | 备注 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| 2 | 5 | 3 | 5 | 120 | 与 3/4 人同规则，竞争强度不同 |
| 3 | 5 | 3 | 5 | 120 | 同上 |
| 4 | 5 | 3 | 5 | 120 | 同上 |

> 官方 2–4 人无独立变体条款（已核实官方规则书）；单人模式（3 区、3 卡、每回合弃 6 枚）**不在范围**。

### 2.3 个人版图形状（蜂窝格）

个人版图为**大六边形蜂窝团**（19 格）：逻辑坐标采用 odd-q 交错列 A–E（列长 3-4-5-4-3，奇数列下移半格，短列垂直居中），格位 ID `cell_<列字母><行号>`，如 `cell_A1`、`cell_C3`。画面按用户参考图旋转 90° 呈现：**尖顶六边形**，5 行按 3-4-5-4-3 排布（行对应列字母 A–E，行内序号对应 1..n）。

邻接定义：蜂窝格中两个格子共享一条边即相邻（每格最多 6 邻，边界格 3–5 邻）。邻接表由生成脚本从像素中心距（= √3·R）计算并写入 `data.ts`，与 odd-q 邻接等价，含对称性断言与每格度数 3–6 断言。

> **裁决 R1'（2026-12-20 修订）**：原裁决 R1 采用「57 格 A1–J7 长条交错蜂窝」为**错误调研结论**——把版图格数与别的数量混淆。经复核，官方基础版个人版图为 **A 面 23 格 / B 面 25 格**（来源：Crescendo 扩展评测「Board C 26 usable hex spaces, compared to the 23-25 in the base game」、AgentBGA 开源实现计划「23 格个人六角棋盘」），官方规则书本身未写格数、只写「蜂窝状六边形格」，双面 A 河流 / B 岛屿。本作按用户提供的参考图（19 格大六边形蜂窝轮廓，3-4-5-4-3）定稿为 **19 格**，与参考图形状 1:1 一致；与官方 23/25 格的格数差异作为**待拍板项**记录，若用户要求严格对齐官方，需在 Gate 5 前把列长补到 23 并重跑本报告全部用例。精确列行映射见 `data-appendix.md` §2。

### 2.4 setup 步骤（编号步骤，可直接翻成代码）

1. 按 `players` 座位顺序建立玩家状态：个人版图 19 格全空、手牌区 4 槽全空、动物方块 0、已完成卡 0。
2. 布袋装入全部 120 枚地形片；`rng.shuffle` 后为 `zone_1..zone_5` 各抽 3 枚放入（共 15 枚）。
3. 洗混 32 张动物卡，翻开前 5 张为场上明卡，其余 27 张为牌堆。
4. `rng.int(n)` 决定起始玩家座位，`currentSeat = startingSeat`。
5. 设置 `phase = 'TOKEN_TAKE'`，`round = 1`。
6. 房间可选配置：`boardSide`（`'river' | 'island'`，默认 `'river'`）、`turnTimeoutSeconds`（60/120/180/300，默认 120）。

## 3. 回合总览与阶段状态机

```mermaid
stateDiagram-v2
    [*] --> TOKEN_TAKE
    TOKEN_TAKE --> TOKEN_PLACE: 选中一组 3 枚
    TOKEN_PLACE --> TOKEN_PLACE: 暂放 / 撤回（<3 枚已暂放）
    TOKEN_PLACE --> CARD_TAKE: 暂放间隙（可选）
    TOKEN_PLACE --> TURN_END: CONFIRM_PLACEMENT（3 枚全部暂放后确认）
    TURN_END --> CARD_TAKE: 可选
    CARD_TAKE --> CUBE_PLACE: 拿卡后立即上方块
    CARD_TAKE --> TOKEN_PLACE: 回到暂放
    CUBE_PLACE --> CUBE_PLACE: 继续放方块（不限次）
    CUBE_PLACE --> TOKEN_PLACE / TURN_END: 返回
    TURN_END --> REFILL: END_TURN（回合结束）
    REFILL --> TOKEN_TAKE: 下一位玩家
    REFILL --> ROUND_END_CHECK: 布袋空或版图剩余 ≤2 空格
    ROUND_END_CHECK --> GAME_OVER: 本轮所有人走完
    GAME_OVER --> [*]
```

### 阶段速查

| phase | 中文含义（仅文档） | 活跃玩家 | 进入条件 | 退出条件 | 默认页签 |
| --- | --- | --- | --- | --- | --- |
| `TOKEN_TAKE` | 拿取地形片 | 当前玩家 | 回合开始 | 选中一组 3 枚 | 版图页签 |
| `TOKEN_PLACE` | 暂放地形片（可撤回） | 当前玩家 | 拿取完成 | 3 枚全部暂放后 `CONFIRM_PLACEMENT`（固定入版图） | 版图页签 |
| `TURN_END` | 可选行动窗口 | 当前玩家 | 确认放置完成 | 玩家 `END_TURN` | 版图页签 |
| `GAME_OVER` | 结算 | — | 终局触发且本轮走完 | — | 结算 |

> 说明：`CARD_TAKE`（拿动物卡）与 `CUBE_PLACE`（放动物方块）是**动作**而非独立 phase——它们在 `TOKEN_PLACE` 与 `TURN_END` 期间随时可执行（原版规则「任意时机、任意顺序」）；但存在未确认的暂放片时 `PLACE_CUBE` 被拒绝（`STAGED_PENDING`，裁决 **R12**）。裁决 **R2**：引擎把「拿卡」「放方块」实现为与「放地形片」并列的 Action 类型，由 `getValidActions` 按当前子状态给出合法性；`activePlayerIds` 在整个回合内恒为当前玩家。

## 4. 各阶段细则

### 4.1 `TOKEN_TAKE`：拿取地形片

- 可用动作：
  - `TAKE_TOKENS { zone: ZoneId }`：从指定区域拿走**全部 3 枚**。校验：该区恰好 3 枚（补牌后恒真）、当前玩家、phase 正确。效果：3 枚进入玩家暂存区 `pendingTokens`，`phase → TOKEN_PLACE`，事件 `TOKENS_TAKEN`。
- 非法：拿非 3 枚（区域恒 3 枚，无此情形）、拿别人区域（区域是公共的，无归属）。

### 4.2 `TOKEN_PLACE`：暂放地形片（每回合恰好 3 枚，暂放-撤回-确认两段式）

- 可用动作：
  - `PLACE_TOKEN { cell: CellId, terr: TerrId }`：把暂存区中一枚地形片**暂放**到指定格（`stagedTokens.push({ cell, terr })`，并从 `pendingTokens` 移除）。校验：phase 正确、该片在暂存区、目标格无动物方块、`canStackOn(有效叠层, terr)` 合法（**有效叠层** = 已固定 `board[cell].stack` + 该格已暂放片，按暂放顺序自底向上）。**不改版图、不触发动物放置、不发 `TOKEN_PLACED`**。
  - `UNDO_TOKEN { cell?: CellId }`：撤回暂放。带 `cell` 时撤回该格最上面一枚暂放片；不带时撤回最近一次暂放。暂放片回到 `pendingTokens`。
  - `CONFIRM_PLACEMENT {}`：校验 `pendingTokens.length === 0 && stagedTokens.length === 3`，按暂放顺序逐枚写入 `board[cell].stack`，清空 `stagedTokens`，每枚发 `TOKEN_PLACED` 事件并补发 `PLACEMENT_CONFIRMED`，`phase → TURN_END`。确认后地形固定，不可再挪动。
- **放置规则**（核心，对齐官方规则书 p.3 叠放图 / p.5 定义）：
  1. 目标格必须为空（无地形片且无动物方块）——放在空位永远合法（单放一枚 `terr_red` 也合法，但只是红片、不算建筑）。
  2. 或叠放在已有 **1 或 2 枚**地形片之上，且组合属于以下三种合法叠放之一：
     - **树**：`terr_green` 叠在 1 或 2 枚 `terr_brown` 之上（绿必须在最上层；绿叠绿非法）；`terr_brown` 可叠在 1 枚 `terr_brown` 上（树干最高 2 枚棕，裁决 **R13**）。树高 = 棕枚数 + 1（1–3）。
     - **山**：`terr_grey` 叠在 1/2 枚 `terr_grey` 之上（灰叠灰，最高 3 层）。
     - **建筑（屋舍）**：`terr_red` 叠在**恰好 1 枚** `terr_red`/`terr_brown`/`terr_grey` 之上——建筑恒为 2 层、红必为顶层；建筑之上不可再叠任何片（红叠红叠红 = 3 层非法）；单放 1 枚红片不算建筑、不计建筑分。
  3. 其余一切叠放非法：蓝/黄不可叠也不可被叠；绿/蓝/黄上不可叠；绿叠灰、绿叠绿、棕叠绿、棕叠灰、棕叠红、灰叠棕/绿/红、红叠绿/蓝/黄、红叠 2 层底等。
  4. 不能放在已放置地形片的**下方**（引擎中无此操作表达，天然满足）。
  5. 不能放在动物方块占据的格。
- **高度**：一格的地形高度 = 该格叠放枚数（1–3）。水（蓝）与田野（黄）恒为单层；建筑恒为 2 层；树干（仅棕）可为 1–2 层。

### 4.3 可选动作 A：拿动物卡（每回合限 1 次）

- 可用动作：`TAKE_CARD { cardId }`：从场上 5 张明卡选 1 张入手牌区。校验：手牌区 <4 张（已完成的卡不计入上限）、本回合未拿过卡、卡在场上。效果：卡从场上移入手牌区，从公共方块池取与卡上方块槽数相同的方块逐格放上，事件 `CARD_TAKEN`。
- 回合结束时补翻场上明卡至 5 张。

### 4.4 可选动作 B：放置动物方块（不限次）

- 可用动作：`PLACE_CUBE { cardId, cell }`：从手牌区某张卡的最底部方块取 1 枚，放到个人版图对应格。校验：
  1. 卡在手牌区且还有方块；当前无未确认暂放片（有则拒绝 `STAGED_PENDING`，裁决 **R12**）。
  2. **栖息地图案**在个人版图上精确复现（可任意旋转；六方向旋转枚举）。
  3. 树/山**高度完全一致**（图案中每格的叠放高度与卡示相同；建筑除外，见 4）。
  4. **建筑格**：版图该格必须是 2 层红顶建筑（红片叠在恰好 1 枚红/棕/灰片上）；单放 1 枚红片不匹配；建筑高度恒为 2，不按卡示高度另行比较（裁决 **R7**）。
  5. 动物方块落点格 = 卡示高亮格（相对图案，即爪印格），且该格当前无动物方块。
  6. 目标格有地形片（动物必须站在地形上）。
- 效果：方块从卡上移到版图格，事件 `CUBE_PLACED`。卡上方块全空 → 卡移入「已完成」区（不再占 4 张上限），事件 `CARD_COMPLETED`。
- **方块放置是最终结果**：即使之后该图案被新叠片破坏，已放方块不撤回（裁决 **R3**）。
- 一枚地形片可同时属于多个栖息地（裁决 **R4**：图案匹配按格独立判定，不做占用互斥）。

### 4.5 回合结束与补牌（公共流程）

```
function endTurn(state):
  # 补中央版图：每个区域补至 3 枚
  for zone in zones:
    while zone.count < 3:
      if bag.empty: triggerEndGame(pouchEmpty=true); break
      zone.add(bag.draw(rng))
  # 补动物卡至 5 张
  while market.size < 5 and deck.notEmpty:
    market.add(deck.draw(rng))
  # 终局检查（当前玩家视角）
  if state.pendingEndGame or emptyCells(currentPlayer) <= 2:
    state.pendingEndGame = true
  if state.pendingEndGame and currentPlayer is lastSeatOfRound:
    phase = GAME_OVER
```

- 终局触发（满足任一，**完成当前轮**使所有玩家回合数相同）：
  1. 需要补满中央版图时布袋已空。
  2. 某玩家回合结束时个人版图剩余空格 ≤ 2。
- 裁决 **R5**：「本轮走完」的实现——`pendingEndGame` 标记后，继续让本轮尚未行动的玩家完成回合，轮到最后一个座位时切 `GAME_OVER`。

### 4.6 计分（GAME_OVER 时一次性结算）

| 景观 | 计分 |
| --- | --- |
| 树 | 高 1（仅绿）= 1；高 2（绿+1棕）= 3；高 3（绿+2棕）= 7。无绿覆盖的棕 = 0 |
| 山 | 高 1 = 1；高 2 = 3；高 3 = 7。**孤山（不与任何山相邻）= 0** |
| 田野 | 每片 ≥2 枚相连黄 = 5 分（一片 4 枚仍只 5 分；单枚黄 = 0） |
| 建筑 | 每座（2 层红顶建筑：红叠在 1 枚红/棕/灰上）5 分，前提：相邻格**顶层颜色** ≥3 种不同（含红自身颜色计入）。不满足 = 0；单放 1 枚红片不算建筑 = 0 |
| 水 A（河流） | 最长一条蓝链：2=2 / 3=5 / 4=8 / 5=11 / 6=15 / 之后每 +1 枚 +4。1 枚 = 0 |
| 水 B（岛屿） | 被蓝分隔的每个格/格组 = 5 分；无蓝也至少 1 岛（保底 5） |
| 动物卡 | 每张卡（含未完成）：**最顶端未被方块覆盖格**的分值。全满 = 0。无额外惩罚 |

- 平局：动物方块放置数多者胜；仍平则共享胜利（`rank` 并列）。

### 4.7 关键算法（伪代码与复杂度）

- **图案匹配（放动物方块）**：`matchHabitat(card, board, cell)`——把卡上图案以 6 个旋转方向逐一平铺到候选锚点，逐格比对（地形顶层色 + 高度；建筑格按 2 层红顶建筑规则）。复杂度 O(6 × 格数 × 图案格数) ≈ O(6×19×5)，微秒级。
- **河流最长链**：对蓝格建图，DFS/BFS 求任意两蓝格间最短路径的最大值。格数 ≤19，O(n²·BFS) 可忽略。
- **岛屿计数**：BFS 连通分量（非蓝格），O(n)。
- **田野分组**：黄格连通分量（≥2 计 1 片），O(n)。
- **建筑包围色**：每座建筑查 6 邻顶层颜色集合大小，O(n)。
- **终局剩余空格**：19 − 已占格数，O(1) 维护计数器。

### 4.8 托管 AI 策略表

| 阶段 | 做什么 | 兜底 |
| --- | --- | --- |
| `TOKEN_TAKE` | 评估 5 组：优先拿能完成手牌区动物卡栖息地的颜色组合；次优拿高价值地形（灰/棕/绿，可堆高分）；随机性用 `rng` 打破平手 | 拿第 1 组 |
| `TOKEN_PLACE` | 优先：补全即将完成的栖息地图案格；其次：把绿/灰/棕往已有同色上叠（冲 3 层 7 分）；避免盖住已放动物方块的格；逐枚暂放，3 枚暂放完立即 `CONFIRM_PLACEMENT` | 依次暂放第一个合法空位，随后确认 |
| 拿卡 | 手牌区有空且场上存在「与已有地形接近可完成」的卡时拿取；否则跳过 | 跳过 |
| 放方块 | 每次放置地形后扫描全部手牌卡 × 全部合法锚点，能放就放 | 跳过 |
| 结束回合 | 无可选行动收益即结束 | 立即结束 |

> 托管 AI 兜底链：`pickBotAction` 返回非法时，`GameRuntime.botStep` 自动取 `getValidActions` 第一个，保证永不僵死。

## 5. 数据结构（`State`、`Action`、`Event`、`PlayerView`、`Hints`）

```ts
export type TerrId = 'terr_grey' | 'terr_blue' | 'terr_brown' | 'terr_green' | 'terr_yellow' | 'terr_red';
export type ZoneId = 'zone_1' | 'zone_2' | 'zone_3' | 'zone_4' | 'zone_5';
export type CellId = string; // 'cell_A1' .. 'cell_E5'（19 格，见 data-appendix §2）

export interface HabitatCell { terr: TerrId | 'any_building_base'; height: 1 | 2 | 3; rel: [number, number] } // 相对锚点偏移（轴向坐标）；'any_building_base' = 建筑格（红顶叠 1 枚红/棕/灰，height 恒 2）
export interface AnimalCardDef {
  id: string;                 // 'card_01'..'card_32'
  cubes: number;              // 方块数 1..4
  points: number[];           // 分值栏，自顶向下；长度 = cubes + 1（全满 0 分）
  habitat: HabitatCell[];     // 栖息地图案（相对坐标，含高亮落点标记 anchor: true）
  anchor: [number, number];   // 方块落点（相对坐标）
  colorHint: TerrId;          // 侧条纹提示色（主题展示用）
}

export interface CellState { stack: TerrId[]; cube: boolean } // stack[0] 为底层；高度 = stack.length
export interface PlayerHandCard { cardId: string; cubesLeft: number }

export interface HabitatPlayerState {
  id: string; nickname: string; seat: number;
  board: Record<CellId, CellState>;
  hand: PlayerHandCard[];        // ≤4
  completed: string[];           // 已完成卡 id
  cubesPlaced: number;           // 平局决胜
  pendingTokens: TerrId[];       // 暂存区：待暂放（与 stagedTokens 合计 ≤3）
  stagedTokens: Array<{ cell: CellId; terr: TerrId }>; // 暂放（未确认，按暂放顺序；≤3）
  cardTakenThisTurn: boolean;
}

export interface HabitatState {
  config: HabitatConfig;
  phase: 'TOKEN_TAKE' | 'TOKEN_PLACE' | 'TURN_END' | 'GAME_OVER';
  round: number;
  startingSeat: number; currentSeat: number;
  bag: TerrId[];                       // 布袋（保密，仅总数公开）
  zones: Record<ZoneId, TerrId[]>;     // 每区恒 3 枚
  market: string[];                    // 场上明卡 id（5 张）
  deck: string[];                      // 动物卡牌堆
  players: HabitatPlayerState[];
  pendingEndGame: boolean;
  endReason?: 'pouch_empty' | 'board_full';
}

export type HabitatAction =
  | { type: 'TAKE_TOKENS'; zone: ZoneId }
  | { type: 'PLACE_TOKEN'; cell: CellId; terr: TerrId }   // 暂放（可撤回，不改版图）
  | { type: 'UNDO_TOKEN'; cell?: CellId }                 // 撤回暂放（带 cell 撤该格最上一枚；否则撤最近一次）
  | { type: 'CONFIRM_PLACEMENT' }                         // 3 枚全部暂放后确认，写入版图并进入 TURN_END
  | { type: 'TAKE_CARD'; cardId: string }
  | { type: 'PLACE_CUBE'; cardId: string; cell: CellId }
  | { type: 'END_TURN' };

export type HabitatEvent =
  | { type: 'TOKENS_TAKEN'; actorId: string; zone: ZoneId; tokens: TerrId[] }
  | { type: 'PLACEMENT_CONFIRMED'; actorId: string; placements: Array<{ cell: CellId; terr: TerrId }> }
  | { type: 'TOKEN_PLACED'; actorId: string; cell: CellId; terr: TerrId; height: number } // 在 CONFIRM_PLACEMENT 时逐枚发出
  | { type: 'CARD_TAKEN'; actorId: string; cardId: string }
  | { type: 'CUBE_PLACED'; actorId: string; cardId: string; cell: CellId }
  | { type: 'CARD_COMPLETED'; actorId: string; cardId: string }
  | { type: 'TURN_ENDED'; actorId: string; round: number }
  | { type: 'ENDGAME_TRIGGERED'; actorId: string; reason: 'pouch_empty' | 'board_full' }
  | { type: 'GAME_OVER'; rankings: HabitatRankingEntry[] };
```

- `PlayerView`：本人 = 完整 `board` + `pendingTokens` + `stagedTokens` + 手牌明细；他人 = 压缩摘要（每格 `{top, height, cube}`；暂放片在确认前不公开）+ 手牌卡 id 与剩余方块数（无隐藏信息，仅省体积）。`bag` 只发 `bagCount` 与各色剩余（原版布袋本就保密内容、公开总量；本作连总量也只发总数，裁决 **R6**）。
- `Hints`：`placeable: Record<CellId, TerrId[]>`（每格可暂放的暂存地形片，按有效叠层计算）、`staged`（当前暂放列表）、`canConfirm`（3 枚全部暂放且校验通过）、`cubeTargets: Array<{cardId, cell}>`（全部可放方块落点，暂放未确认时为空）、`cardAffordable: string[]`（拿取后有机会完成的卡）、`emptyCells`、`zonePreview: Record<ZoneId, {gain: string[]}>`。

## 6. 规则裁决表

| # | 问题 | 裁决 | 依据 |
| --- | --- | --- | --- |
| R1' | 个人版图形状与格数（原 R1 误判为 57 格长条蜂窝） | 修订为 19 格大六边形蜂窝团（行 A–E，行长 3-4-5-4-3，**尖顶六边形**、邻接按像素中心距），格位 `cell_A1..E5`；按用户参考图定稿 | 官方规则书只写「蜂窝状六边形格」未给格数；官方 A 面 23 / B 面 25 格（Crescendo 评测、AgentBGA 实现计划）；参考图为 19 格轮廓。格数影响终局节奏，19 格下实测 9–10 轮结束 |
| R2 | 「任意顺序执行三个行动」如何在引擎表达 | 不设独立 phase；拿卡/放方块为并列 Action，`getValidActions` 按子状态过滤；`TURN_END` 为显式确认动作 | 引擎 `activePlayerIds` 单人恒定，无并发问题；显式 END_TURN 避免歧义 |
| R3 | 方块放置后图案被破坏是否撤回 | 不撤回（最终结果） | 官方规则书「放置是最终结果」明文 |
| R4 | 一枚地形片可否同属多个栖息地 | 可以，图案匹配不做占用互斥（仅动物落点格不可重占） | 官方规则书 NOTE 明文 |
| R5 | 终局「完成当前轮」的边界 | `pendingEndGame` 标记，本轮最后座位行动完切 `GAME_OVER`；触发者之后不再有额外回合 | 官方规则书「使所有玩家回合数相同」 |
| R6 | 布袋信息公开范围 | 只发总数；各色剩余不发（原版仅布袋内容保密，总量公开；各色余量属可推导信息，为防算牌过深不下发，界面显示总数） | 官方规则书；简化不影响规则正确性 |
| R7 | 建筑图案匹配的宽松度 | 图案「建筑」格要求该格为 **2 层红顶建筑**（红片叠在恰好 1 枚红/棕/灰片上）；单放 1 枚红片不匹配；建筑高度恒为 2，不按卡示高度另行比较；卡表所有建筑格 `h` 统一为 2 | 官方规则书 p.4「Buildings can be of any type (i.e., the bottom token can be either red, brown or gray)」、p.5「A Building is made of 1 red token, placed on top of 1 brown, gray, or red token」 |
| R8 | 动物卡分值栏结构 | `points` 数组自顶向下，长度 = cubes+1；结算取「最顶端未被覆盖格」 | 官方规则书计分页 |
| R9 | 水面（A/B）选择时机 | 房间配置 `boardSide`，开局前房主设定，全体同面 | 官方规则书「共同决定使用哪一面」 |
| R10 | 田野「相连」定义 | 共享边的黄格连通分量，≥2 枚计 1 片 | 官方规则书「contiguous」+ 蜂窝邻接 |
| R12 | 放置采用「暂放-撤回-确认」两段式（人类交互防误放） | `PLACE_TOKEN` 只进 `stagedTokens`（不改版图、不触发动物放置、不发 `TOKEN_PLACED`），可 `UNDO_TOKEN` 撤回；3 枚全部暂放后必须 `CONFIRM_PLACEMENT` 才写入版图并进入 `TURN_END`；暂放未确认时 `PLACE_CUBE` 拒绝（`STAGED_PENDING`）；确认后地形固定不可挪动 | 用户第 4 轮验收要求；与官方「放置是最终结果」一致（只是把确认点前移到落版之前）；托管 bot 同样走暂放→确认 |
| R13 | 树干可叠棕（修正原 4.2「棕叠任何非法」） | `terr_brown` 可叠在 1 枚 `terr_brown` 上（树干高 2）；其上再叠绿成 3 层树；棕不可叠到 3 层、不可叠灰/绿/红；棕上只能再叠绿（成树）或红（成建筑） | 官方规则书 p.3 叠放图（TREES 列 level 2 为 2 枚棕、level 3 为 棕+棕+绿）与 p.5「A Tree is formed by 1 green token, placed on top of 0, 1, or 2 brown tokens」 |

## 7. 规则边界用例清单（单测必须覆盖）

| # | 用例 | 期望 |
| :---: | :--- | :--- |
| 1 | 2/3/4 人 setup | 布袋 105 枚（120−15）、各区 3 枚、场上 5 卡、牌堆 27、起始玩家合法 |
| 2 | `TAKE_TOKENS` 正常 | 指定区 3 枚入暂存、区清空、phase → TOKEN_PLACE |
| 3 | 补牌守恒 | 每回合结束 5 区各 3 枚；布袋 + 场上 + 玩家手中 + 版图上 = 120 |
| 4 | 布袋空触发终局 | 补牌时袋空 → `pendingEndGame`，本轮走完才 GAME_OVER |
| 5 | 版图 ≤2 空格触发终局 | 回合结束时检查，同样完成本轮 |
| 6 | 绿叠棕合法 / 绿叠绿非法 / 绿叠灰非法 | 树只能绿叠 0–2 棕 |
| 7 | 灰叠灰至高 3 合法 / 第 4 层非法 | 山最高 3 |
| 8 | 红叠棕/灰/红合法（恰好 2 层）；红叠 2 层底（棕棕/灰灰/红红）非法；红上叠任何非法 | 建筑恒 2 层、红必为顶层；单放 1 枚红合法但不算建筑 |
| 9 | 蓝/黄上叠任何非法；蓝/黄本身只能放空位 | 水与田野恒单层 |
| 10 | 动物方块占据格不可放片 | PLACE_TOKEN 校验 `cube` 标记 |
| 11 | 拿卡上限 4 张 | 第 5 张拒绝；完成卡移出后可再拿 |
| 12 | 每回合限拿 1 卡 | 同回合第二次 TAKE_CARD 拒绝 |
| 13 | 拿卡立即上满方块 | `cubesLeft` = 卡示方块数 |
| 14 | 图案匹配：方向旋转 6 向全部尝试 | 任一方向精确匹配即可放 |
| 15 | 图案匹配：高度必须一致 | 卡示高 2 树 vs 版图高 1 树 → 不匹配 |
| 16 | 建筑匹配 | 必须是 2 层红顶建筑（底棕/灰/红皆可）；单放 1 枚红片不匹配；3 层红顶非法叠放不匹配 |
| 17 | 方块落点必须无动物 | 已占格拒绝 |
| 18 | 方块放置最终性 | 放块后再叠片盖住该格，方块不撤回、分值照计 |
| 19 | 一片多栖 | 同一枚片参与两张卡的图案，两卡都可放块 |
| 20 | 卡完成移出 | 最后一枚方块放上后卡入 completed，手牌上限释放 |
| 21 | 动物卡计分 | 取最顶端未覆盖格分值；全满 = 0 |
| 22 | 树计分 1/3/7；无绿棕 = 0 | 按高度查表 |
| 23 | 山计分 1/3/7；孤山 = 0 | 相邻判定按蜂窝 6 邻 |
| 24 | 田野 ≥2 连黄 = 5；4 连仍 5；单黄 = 0 | 连通分量计片 |
| 25 | 建筑 3 色包围 = 5；2 色 = 0 | 顶层颜色集合（含红） |
| 26 | 河流 2/3/4/5/6 = 2/5/8/11/15；7 = 19 | 最短路径含两端 |
| 27 | 河流环路 | 按最短路径计（环取一半 +1），不崩 |
| 28 | 岛屿计分 | 每被蓝分隔格组 5 分；无蓝保底 1 岛 |
| 29 | 非法操作不改状态 | 全部非法分支：状态对象引用不变 |
| 30 | END_TURN 前必须放完 3 枚 | 暂存非空时 END_TURN 非法 |
| 31 | 2/3/4 人机器人整局 | 各 25 局全部到 GAME_OVER，零异常零停滞 |
| 32 | 视图不泄露布袋 | PlayerView 无 bag 内容字段 |
| 33 | 随机种子可复现 | 同 seed 两次 setup 全状态一致 |
| 34 | 平局决胜 | 同分时 cubesPlaced 多者 rank 1 |
| 35 | 棕叠棕（高 2）合法；第 3 枚棕非法 | 树干最高 2 枚棕；其上叠绿成 3 层树 |
| 36 | 树高 3（棕+棕+绿）匹配高 3 树卡（card_21） | 高度一致才匹配；高 2 树不匹配 |
| 37 | 单放 1 枚红片（周围 ≥3 色） | 建筑计分 0；屋舍格动物卡不匹配；2 层红顶屋舍周围 ≥3 色计 5 |
| 38 | 暂放 3 枚未确认 | 版图不变、无 `TOKEN_PLACED`、`PLACE_CUBE` 拒绝（`STAGED_PENDING`）、`END_TURN` 拒绝 |
| 39 | 暂放中撤回（单枚 / 按格最上一枚 / 全部） | 暂放片回 `pendingTokens`，可重新暂放；同格可继续叠放（有效叠层） |
| 40 | `CONFIRM_PLACEMENT` | 3 枚按暂放顺序写入版图、逐枚发 `TOKEN_PLACED`、进入 `TURN_END`；此后 `PLACE_CUBE` 合法（界面不自动放置，由玩家选择可放手牌后自行触发） |
| 41 | 暂存区 `pending` 视图可见性（R12，Gate 7 增量） | 本人视图 `pending` 含待暂放片明细（暂放后 pending 减一、staged 加一）；他人/观战者视图 `pending` 恒为空数组且 `pendingCount = 3` |

## 8. 平台对接与交付物

- `meta`：`{ id: 'habitat_core', minPlayers: 2, maxPlayers: 4, defaultConfig: { boardSide: 'river', turnTimeoutSeconds: 120 } }`；`configOptions: { turnTimeoutSeconds: [60,120,180,300], boardSide: ['river','island'] }`。
  - `boardSide` 为新配置键：走 `meta.configOptions` 透传 + `normalizeConfig` 校验，**不改平台代码**；房间界面渲染走既有 `targetPoints` 同款「选项组」通道（可选增量：`configOptions.boardSide` 声明为 `string[]` 选项组，RoomScreen 增加一段通用选项组渲染，向后兼容——旧玩法无此键则不渲染）。
- 主题槽位：地形六色图标/筹码、动物卡框与卡背、动物插画（32 张按栖息地类型池化）、蜂窝版图底图、格位坐标（`assets.cellNodes`）、六色地形 token、方块图标、装饰。
- 前端注册表：`registry.ts` 增加 `habitat_core: HabitatGameScreen`。
- 服务端注册：`rooms.ts` `GAME_PLUGINS` 增加 `habitat_core`。

## 9. 阶段速查（默认页签映射）

| phase / 决策点 | 默认页签 | 自动抽屉 |
| --- | --- | --- |
| `TOKEN_TAKE` | 版图（中央区高亮） | 无 |
| `TOKEN_PLACE` | 花园（暂放预览 + 顶部调色盘：待放 / 已暂放；3 枚全暂放后主按钮「确认放置」） | 无 |
| `TURN_END` | 版图 | 结束确认条 |
| `GAME_OVER` | 结算 | 结算遮罩 |

---

## 10. 实现状态（Gate 9 回填，2026-12-20）

- 规则包：`packages/games/habitat-core/src/{types,data,engine,index}.ts` + `test/habitat-core.test.ts`（51 条单测覆盖 §7 用例 1–41 与裁决 R1'–R13）；全仓 `npx vitest run` **143/143**。
- 玩法界面：`apps/web/src/games/habitat-core/ui/`（单屏：顶栏调色盘 / 状态行 / 对手条 / 动物卡 / 花园 / 待客栏 / 5 篮 / 日志条 / 动作条 + 抽屉与结算）；注册 `registry.ts`、`rooms.ts`、`server/package.json`、`vite.config.ts`。
- 主题包：两主题 `packs/habitat_core.json` + `assets/habitat_core/`，详见 `docs/design/theme-habitat.md` §5/§9。
- 端到端与回归：`npm run e2e:habitat`（39 项）、`e2e:server`（17 项）、`e2e:grid`（26 项）、无头浏览器 2/3/4 人整局 + 断线重连 + 超时托管全过；`check_new_game.mjs --id habitat_core` PASS 41 / FAIL 0。
- 待拍板遗留：R1' 19 格 vs 官方 23/25 格、R11 原创卡表（已按当前定稿实现，用户确认后可关闭）。
