# 产品需求文档（PRD）

## 文档状态

- status: approved
- version: 1.0
- owner: 用户委托（2026-12-25 一次性重设计交付）
- last_updated: 2026-12-25

## 产品目标与成功指标

- 目标：以同一套布局骨架，为《自然和弦》产出两主题（喵喵林间 / 林语秘境）各自成立的完整对局 UI。
- 成功指标：
  1. 玩家 3 秒内指出「主按钮 / 我的花园 / 明卡 / 采集篮」四块区域
  2. 动物卡详情一屏讲清「图案、爪印格、分值、进度、能否放」
  3. 8 张定稿图无文字截断/溢出，`validate_project.py --strict` 通过

## 非目标

- 不改规则内核与联机协议；不落地 Canvas 代码；不做内购/养成/图鉴收集系统
- 不重做大厅、房间页与其他 4 款桌游

## 需求表

### P0

| ID | 需求 | 承接屏幕 | 验收 |
|---|---|---|---|
| P0-01 | 对局主屏 8 段单屏：顶栏（头像/昵称/绒球/布袋余）、阶段条、对手条、5 张明卡、19 格蜂窝花园、待客栏、5 个采集区、行动条 | `habitat-table` | 两主题各 1 张 750×1624 稿，8 段齐全无遮挡 |
| P0-02 | 花园盘面可读：六边形叠层（树/山/屋舍）、高度角标、合法位绿色高亮、暂放位橙色虚线 + 撤回徽章、玩家落子标记 | `habitat-table` | 至少 1 个暂放格、≥6 个合法高亮格、1 个已放爪子/标本针、1 个 2 层屋舍 |
| P0-03 | 动物卡详情（版式同 antigravity CardSheet）：底部抽屉、居中卡面 + 名称签、栖息地面板（左图案右要点）、三行数据（住哪格 / 需要方块 / 分值）、单枚通栏主按钮；6 张示例卡覆盖三种按钮状态 | `habitat-card-sheet` | 图案、层数、爪印格与分值逐卡与 `data.ts` 一致（如星糖兔/雪兔 4 格抹茶树冠 1 层、12 / 8 / 4 / 1） |
| P0-04 | 结算页：名次、总分、六项明细、再来一局 / 返回大厅 | `habitat-result` | 两主题各 1 张；第一名有标记，我方行高亮 |
| P0-05 | 主题切换零位移：两主题 8 段坐标一致，仅 tokens/材质/字体变化 | 全部 | 叠图对比区域边界一致 |

### P1

| ID | 需求 | 承接屏幕 | 验收 |
|---|---|---|---|
| P1-01 | 区域与动物卡图鉴：6 地形（图标/色/名称/叠放提示）、5 采集区、8 张动物卡墙 | `habitat-atlas` | 6+5+8 数量正确，卡名取自 `cardNames` |
| P1-02 | 可交互设计稿：屏幕/主题切换 | `exports/mock/template.html` | 浏览器打开可切 4 屏 × 2 主题 |

### P2

| ID | 需求 | 承接屏幕 | 验收 |
|---|---|---|---|
| P2-01 | 规则速览抽屉、对手花园整页材质对齐 | `habitat-table`（弹层） | 沿用既有轮廓，后续落地时补 |

## 信息架构

```
对局主屏 habitat-table
 ├── 动物卡详情 habitat-card-sheet（点明卡 / 点待客栏卡）
 ├── 区域图鉴 habitat-atlas（点规则/速览入口）
 ├── 结算 habitat-result（GAME_OVER）
 └── 规则速览 / 对局记录 / 对手花园（P2 弹层）
```

## 数据依赖

- `HabitatPlayerViewData`：round / phase / activePlayerId / players[board, hand, completed] / bagCount / zones / market / deckCount / cubePool
- `HabitatHints`：placeable（合法位）、staged（暂放）、cubeTargets
- 卡片定义 `ANIMAL_CARDS`：cubes、points[]、colorHint、habitat[]、px[][]
- 词表 `vocabulary.ui` / `terrains` / `cardNames`（两主题各自一份）

## 边界与异常

- 待客栏满（4 张）→ 明卡「可领」不出现；暂放未确认 → 放动物按钮禁用并提示「先确认放置地形，再放动物」
- 对手 3 人局时对手条展示 3 枚；长昵称截断为 5 字 + 省略号
- 明卡图案仅作缩略（3 格内），4 格图案在详情与图鉴展示完整形态

## 验收清单

- [ ] 8 张 PNG 存在且尺寸 750×1624
- [ ] 两主题四屏视觉一致；文案无缺失
- [ ] `asset-manifest.yaml` / `screen-contract.yaml` / `component-contract.yaml` 与实物一致
- [ ] `validate_project.py specs/habitat-ui --strict` 通过
