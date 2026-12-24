# <id> 规则与状态机规范

> 规则版本：<原版 / 修订版，写明出处>
> 人数范围：<2～4> 人；单局时长：<约 xx 分钟>
> 主题皮肤：默认 `<skinId>`；第二套 `<skinId2>`

## 1. 范围与设计原则

- 随机性只发生在：<洗牌 / 抽牌 / 起始玩家选择 ……>，全部由注入的 `rng` 驱动，可复现。
- 信息可见性：<哪些信息全员公开，哪些只对本人可见>。
- 平台原则：规则包只处理抽象 ID 与数值；不改 `engine-core` 语义；平台只允许可选字段增量。

## 2. 配件、人数变体与 setup

### 2.1 配件清单

| 配件 | 数量 | 抽象 ID 前缀 | 说明 |
| --- | --- | --- | --- |
|  |  |  |  |

### 2.2 人数变体表

| 人数 | 使用配件 | 每轮/每局差异 | 结束条件差异 |
| --- | --- | --- | --- |
| 2 |  |  |  |
| 3 |  |  |  |
| 4 |  |  |  |

### 2.3 setup 步骤（编号步骤，可直接翻成代码）

1. 按 `players` 座位顺序建立玩家状态：<初始资源 / 手牌 / 位置>。
2. <洗牌 / 抽选 / 放置公共区>。
3. <确定起始玩家 / 首轮特殊规则>。
4. 设置 `phase` 为 `<初始 phase>`，`round = 1`。

## 3. 回合总览与阶段状态机

```mermaid
stateDiagram-v2
    [*] --> PHASE_A
    PHASE_A --> PHASE_B: 条件
    PHASE_B --> PHASE_A: 下一轮
    PHASE_B --> GAME_OVER: 结束条件
    GAME_OVER --> [*]
```

### 阶段 / Step 速查

| phase | 中文含义（仅文档） | 活跃玩家 | 进入条件 | 退出条件 | 默认页签 |
| --- | --- | --- | --- | --- | --- |
| `PHASE_A` |  |  |  |  |  |
| `PHASE_B` |  |  |  |  |  |
| `GAME_OVER` |  | — |  | — | 结算 |

## 4. 各阶段细则

### 4.1 `PHASE_A`：<名称>

- 可用动作：
  - `<ACTION_TYPE>`：参数 <...>，校验 <...>，效果 <...>，事件 `<EVENT_TYPE>`。
- 边界：<资源不足 / 目标已满 / 非本人回合 ……>。
- 托管 AI：<策略 / 兜底>。

### 4.2 `PHASE_B`：<名称>

- （同上）

### 4.3 公共流程

```text
drawXxx(context):
  输入：
  输出：
  步骤：
```

## 5. 数据结构

```ts
export interface State { ... }
export type Action = ...;
export interface Event { ... }
export interface PlayerView { ... }
export interface Hints { ... }
export interface Config { ... }
```

字段说明：

| 类型 | 字段 | 含义 | 可见性 |
| --- | --- | --- | --- |
|  |  |  |  |

## 6. 关键算法

### 6.1 <算法名>

- 输入 / 输出：
- 复杂度：
- 伪代码：

```text
```

## 7. 托管 AI 策略表

| 阶段 / 决策点 | 选择策略 | 兜底 |
| --- | --- | --- |
|  |  |  |

## 8. 规则裁决表

| 编号 | 问题 | 裁决 | 依据 |
| --- | --- | --- | --- |
| R1 |  |  |  |
| R2 |  |  |  |

## 9. 边界用例清单

| 编号 | 场景 | 期望 | 对应测试 |
| --- | --- | --- | --- |
| E1 | 非法操作（非本人回合 / 资源不足 / 目标非法） | `valid: false`，状态不变 |  |
| E2 |  |  |  |

## 10. 平台对接与交付物

- `meta`：`{ id: '<id>', minPlayers: <2>, maxPlayers: <4>, defaultSkinId: '<skinId>', defaultConfig: {...}, configOptions: {...} }`
- 主题需要提供的槽位：<vocabulary / tokens / assets 扩展>
- 前端注册表：`GAME_SCREENS['<id>'] = <Name>GameScreen`
- 端到端脚本：`tools/e2e-<kebab>.ts`
