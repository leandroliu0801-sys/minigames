# 03. 插件化玩法引擎规范（防代码腐化核心设计）

> v2 修订（2026-12-18）：插件契约升级为「抽象 ID + 语义事件」；规则层禁止任何玩家可见文案；新增 `normalizeConfig`、事件信封与隐私红线。核心铁律不变：
>
> **平台底座管流程，玩法插件管规则；规则全部纯函数化，状态全部服务端权威，文案与美术全部来自主题。**

## 1. 为什么必须采用“纯函数状态机 + 视角投影 + 语义事件”

策略图版游戏的四大坑：

1. **阶段嵌套乱**：例如掷出特殊点数后，所有手牌超限的玩家要先同时弃牌，之后当前玩家再执行额外动作，然后才继续建造。
2. **暗牌 / 秘密信息泄露**：直接把完整 `state` 发给前端，懂技术的人打开控制台就能看到牌堆顶是什么、别人盲抽保留了什么牌。
3. **断线重连难同步**：只靠“增量事件”重连容易漏帧导致界面错乱。
4. **托管逻辑与玩家逻辑分裂**：另写一套“托管专用改数据代码”极易产生 Bug。

再加第五坑（v2 新增）：

5. **文案写死在规则/服务端里**：换皮肤后日志、提示语穿帮，甚至被迫在服务端写 `if (theme === 'cat')`。

**解决方案**：

- 每次操作只做一件事：`(当前完整状态, 玩家 Action) -> (新完整状态, 语义事件列表)`。
- 服务端保存**完整状态（ServerState）**；下发时通过 `getPlayerView(state, playerId)` 裁剪掉他人暗牌与未翻开牌堆。
- **断线重连直接下发最新 `PlayerView` + 最近事件**，100% 与当前对局一致。
- **托管（Auto-Bot）**只负责从 `getValidActions` / `pickBotAction` 产生一个合法 `Action`，喂给同一套 `applyAction` 流程。
- **规则层只说“发生了什么”**（`BUY_CARD`、`cardId: t2-07`、`points: 2`），**客户端结合当前主题说“怎么讲”**（“阿明 烘焙了「精致蛋糕·蓝莓」（+2 美味星）”）。

---

## 2. 玩法插件标准契约（`GamePlugin` v2）

每个玩法在 `packages/games/<game-id>/` 下实现统一接口（类型放在 `packages/engine-core`）：

```typescript
import type { GameMeta, RankingEntry } from '@boardgame/shared';

export interface GamePlayerInit {
  id: string;
  nickname: string;
  seat: number;
}

/** 开局上下文 */
export interface SetupContext<TConfig> {
  players: GamePlayerInit[];   // 按座位升序
  config: TConfig;             // 已规范化的规则配置
  rngSeed: string;             // 可复现随机种子，便于复盘与排错
}

/**
 * 语义事件：只描述发生了什么，不包含任何玩家可见文案。
 * 每种玩法定义自己的事件联合类型（如 GemsEvent），平台只做信封封装与广播。
 */
export interface GameEventBase {
  type: string;
  actorId?: string;
  data?: Record<string, unknown>;
}

/** 合法操作描述：驱动前端高亮提示，也供托管兜底枚举 */
export interface ValidActionDescriptor<TAction = unknown> {
  type: string;        // 与 Action.type 一致
  label: string;       // 仅调试/无障碍兜底用的中性描述（非玩家文案），界面文案由主题词典拼装
  action: TAction;
}

export interface TurnInfo {
  round: number;
  phase: string;                 // 如 'MAIN_ACTION' | 'DISCARD_RESOURCES' | 'CHOOSE_PATRON'
  activePlayerIds: string[];     // 支持单人回合，也支持多人同时响应（如全员弃牌）
}

export interface GameEndResult {
  ended: boolean;
  rankings?: RankingEntry[];
}

export interface ApplyActionResult<TState, TAction> {
  valid: boolean;
  error?: string;                // 错误码或中性原因（界面展示时由主题映射为友好文案）
  errorCode?: string;
  nextState?: TState;
  events?: GameEventBase[];      // 本次操作产生的语义事件（未封装）
}

export interface GamePlugin<TState, TAction, TConfig, TPlayerView> {
  /** 玩法元信息（id 为内部代号，不直接展示给玩家；展示名由主题 vocabulary.gameTitle 提供） */
  meta: GameMeta & { defaultConfig: TConfig };

  /** 校验并规范化房间配置（可选；缺省由平台做浅合并） */
  normalizeConfig?(raw: unknown): TConfig;

  /** 1. 开局初始化：生成初始权威状态 */
  setup(ctx: SetupContext<TConfig>): TState;

  /** 2. 当前轮次、阶段与允许行动的玩家 */
  getTurnInfo(state: TState): TurnInfo;

  /** 3. 某位玩家当前所有合法操作 */
  getValidActions(state: TState, playerId: string): ValidActionDescriptor<TAction>[];

  /** 4. 校验并执行操作（纯函数！不可修改入参 state） */
  applyAction(state: TState, playerId: string, action: TAction): ApplyActionResult<TState, TAction>;

  /** 5. 视角投影：裁剪不可见信息，生成发给指定客户端的视图 */
  getPlayerView(state: TState, viewerId: string | null): TPlayerView;

  /** 6. 胜负判定：返回是否结束及排名、得分明细 */
  checkGameEnd(state: TState): GameEndResult;

  /** 7. 托管 / AI 决策：必须返回一个合法 Action */
  pickBotAction(state: TState, playerId: string): TAction;
}
```

### 2.1 三条实现约束

1. **纯函数**：`applyAction` / `setup` 内部不得使用 `Date.now()`、`Math.random()`、`setTimeout`、网络、文件系统或全局可变状态；随机性一律来自 `ctx.rngSeed`。时间戳与事件 id 由平台 `GameRuntime` 统一追加。
2. **只认抽象 ID**：`gems_core` 只使用 `res_1..res_5`、`wild`、`tier_1..3`、`patron`、`score` 等抽象标识；不得出现“宝石 / 甜品 / 发展卡 / 贵族 / 猫 / 蛋糕”等任何主题词汇。
3. **事件不含隐藏信息**：广播事件是公开信息；盲抽保留只发 `tier` 不发 `cardId`，牌堆内容永不出现在事件与 `PlayerView` 中。

---

## 3. 语义事件信封与日志

### 3.1 平台封装

`GameRuntime` 把插件产出的 `GameEventBase[]` 封装为：

```typescript
export interface GameEventEnvelope<E extends GameEventBase = GameEventBase> {
  id: string;          // 'evt-<seq>'，对局内单调递增
  seq: number;         // 从 1 开始，客户端可据此增量补齐
  createdAt: number;   // 服务端时间戳
  event: E;            // 玩法语义事件
}
```

- 服务端保留最近 N 条（建议 1000 条）事件用于重连补发；完整事件流随对局记录写入 `room_snapshots` / 关键日志（可选）。
- `game:view` 下发 `recentEvents` 与 `logSeq`；`game:action_rejected` 只返回 `actionId` + `errorCode`，界面文案由客户端按主题映射。

### 3.2 客户端渲染

```typescript
// apps/web/src/theme/format.ts（设计示意）
formatEvent(env: GameEventEnvelope, theme: ThemeManifest, ctx: { players, cards, patrons }): string
```

- 取 `theme.logTemplates[event.type]`（缺失回退默认主题模板）。
- 计算占位符（`{player}` `{resources}` `{cardName}` `{pointsNote}` 等，见主题规范第 3 节），替换后返回纯文本。
- 播报条只显示最新一条；完整日志面板按时间倒序展示全部事件。

### 3.3 隐私红线（评审必查）

| 场景 | 事件里允许出现 | 事件里禁止出现 |
| :--- | :--- | :--- |
| 从牌堆盲抽保留 | `actorId`、`tier`、`source: 'deck'`、`gainedWild` | `cardId`、卡面点数、费用 |
| 场上明牌保留 | `actorId`、`tier`、`source: 'board'`、`cardId`、`gainedWild` | — |
| 购买卡牌 | `actorId`、`tier`、`cardId`、`points`、`source` | 对手手牌/预留卡信息 |
| 玩家视角 `PlayerView` | 自己的完整预留卡；他人仅 `{ level, hidden: true }`；牌堆仅剩余张数 | 牌堆具体卡牌、他人盲抽卡面 |

---

## 4. 多阶段回合模型

引擎内置标准“阶段流转思路”，适配复杂连锁事件：

```mermaid
stateDiagram-v2
    [*] --> Setup: 初始化图版与发牌
    Setup --> TurnStart: 随机指定先手
    TurnStart --> MainPhase: 主行动阶段
    MainPhase --> SubResolution: 触发连锁事件（超限弃牌 / 选择里程碑 / 额外响应）
    SubResolution --> SubResolution: 仍有待响应玩家
    SubResolution --> TurnEndCheck: 连锁事件清空
    MainPhase --> TurnEndCheck: 无连锁事件
    TurnEndCheck --> GameOver: 满足结束条件且全员回合数相等
    TurnEndCheck --> TurnStart: 切换到下一位玩家
    GameOver --> [*]
```

**防死锁技巧**：

- 状态中显式维护 `activePlayerIds: string[]`（由 `getTurnInfo` 返回）；无论主回合还是子响应阶段（例如全员弃牌），平台定时器**永远只对 `activePlayerIds` 计时**；其中有人超时，就调用该玩家的 `pickBotAction` 推进流程，直到 `activePlayerIds` 变化或阶段推进。
- 每次成功 `applyAction` 后 `GameRuntime` 重新调用 `getTurnInfo` 与 `checkGameEnd`，平台据此重置定时器、广播视图与结算。

---

## 5. `GameRuntime` 职责（engine-core）

```typescript
class GameRuntime<TState, TAction, TConfig, TPlayerView> {
  readonly plugin: GamePlugin<TState, TAction, TConfig, TPlayerView>;
  private state: TState;
  private version = 1;                        // stateVersion
  private processedActionIds: Set<string>;    // actionId 幂等（有上限的 LRU/集合）
  private events: GameEventEnvelope[];        // 语义事件日志
  private endResult: GameEndResult | null;

  submit(playerId: string, actionId: string, action: TAction, expectedVersion?: number): SubmitOutcome;
  botStep(playerId: string): SubmitOutcome;   // 走同一套 submit 流程
  getView(playerId: string | null): TPlayerView;
  getValidActions(playerId: string): ValidActionDescriptor<TAction>[];
  getTurnInfo(): TurnInfo;
  getRecentEvents(limit?: number): GameEventEnvelope[];
  isEnded(): boolean;
  getEndResult(): GameEndResult | null;
}
```

`submit` 校验顺序（任一失败即返回对应错误码，不修改状态）：

1. 对局已结束 → `GAME_ALREADY_ENDED`
2. `expectedVersion !== version` → `VERSION_CONFLICT`（弱网并发/过期操作）
3. `actionId` 已处理 → `DUPLICATE_ACTION`（连点/重发）
4. `playerId` 不在 `activePlayerIds` → `NOT_YOUR_TURN`
5. `plugin.applyAction` 返回 `valid: false` → `INVALID_ACTION`（附 `errorCode`）

成功：替换 `state`、`version++`、记录 `actionId`、追加事件信封、调用 `checkGameEnd`。

---

## 6. 新增一款玩法的标准接入清单

严格按以下 7 步接入，**不改平台底座一行核心代码**：

1. 在 `packages/games/<new-game>/` 新建独立包；在 `packages/games/registry.ts` 注册插件。
2. 定义该玩法的抽象 `State` / `Action` / `Config` / `PlayerView` / `Event` 类型（只用抽象 ID）。
3. 实现 `GamePlugin` 的 7 个接口 + `normalizeConfig`，编写单元测试（开局、非法操作拦截、多阶段流转、隐私裁剪、胜负边界、托管合法性）。
4. 在 `apps/web/src/games/<new-game>/ui/` 编写移动端界面骨架（`BoardCanvas` + `ActionTray` + 弹窗），只消费 `PlayerView`、`validActions` 与 `useTheme()`。
5. 至少准备 2 套该玩法的主题包：1 套默认免费主题 + 1 套换皮验证主题，放在 `themes/`；跑通 `theme:check` 与 `vocab:check`。
6. 在前端玩法注册表绑定界面骨架与默认主题，服务端 `catalog` 扫描 manifest 自动上架。
7. 用真实 WS 客户端跑通完整对局（含断线重连、超时托管、结算），上线可玩。
