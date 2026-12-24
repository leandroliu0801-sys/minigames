# UI 实施计划

## 项目概览

- 项目 ID：`minigame`
- 目标：以「规范先行」方式把网页版大厅与两套主题的视觉语言冻结成可执行契约，供 `apps/minigame` 的 S3 组件库与 S4/S7/S12 各页面直接消费
- 当前阶段：规范已通过校验（`spec.md` + `style-contract.yaml` + `screen-contract.yaml` + `component-contract.yaml`）；S1 大厅静态还原原型待用户验收

## 阶段

1. 策划（生成第一步）：`gdd.md` / `prd.md` / `interaction.md` 当前为 `draft`（本路径不出图，暂不批准）
2. 规范：`style-contract.yaml` 已完成（`status: draft`，S2 后评审转 `approved`）
3. 延展：`screen-contract.yaml` 已完成 12 屏
4. 页面：不走出图路径；页面以 Canvas 代码在 S4/S7/S12 逐屏落地
5. 拆解：`component-contract.yaml` 已完成 14 个大厅组件定义
6. 雪碧图：当前全矢量绘制，不做切图（`sprite-contract.yaml` 留空）
7. 资产交付：`atlas-contract.yaml` / `export-contract.yaml` 留空
8. 验收：`validate_project.py` 已通过（0 error / 0 warning）

## 屏幕路线

| 顺序 | 页面 ID | 页面 | 模块 | 优先级 | 依赖 | 状态 |
|---:|---|---|---|---|---|---|
| 1 | `boot-loading` | 前置加载页 | core | must-have | - | in-progress |
| 2 | `lobby` | 大厅 | core | must-have | boot-loading | in-progress |
| 3 | `theme-sheet` | 主题选择面板 | core | must-have | lobby | planned |
| 4 | `profile-sheet` | 我的面板 | core | must-have | lobby | planned |
| 5 | `room-wait` | 联机房间等待 | core | must-have | lobby | planned |
| 6 | `table-gems` | 喵喵甜品屋对局桌 | core | must-have | room-wait | planned |
| 7 | `table-gizmos` | 爆珠糖屋对局桌 | core | genre-specific | room-wait | planned |
| 8 | `table-grid` | 糖果工坊对局桌 | core | must-have | room-wait | planned |
| 9 | `table-habitat` | 喵喵林间对局桌 | core | must-have | room-wait | planned |
| 10 | `table-island` | 喵喵庄园对局桌 | core | must-have | room-wait | planned |
| 11 | `settlement` | 结算面板 | core | must-have | table-* | planned |
| 12 | `rules-sheet` | 玩法速览面板 | core | optional | lobby | planned |

## 页面生成批次

- 批次 1（壳层，对应 SKILL.md S4–S7）：`boot-loading`、`lobby`、`theme-sheet`、`profile-sheet`、`room-wait`
- 批次 2（对局桌，对应 S8–S11）：`table-gems`、`table-grid`、`table-habitat`、`table-island`、`table-gizmos`
- 批次 3（收尾，对应 S12）：`settlement`、`rules-sheet`

## 组件拆解范围

- 首个批准页面：`lobby`（`component-contract.yaml` 的 `source_screen_id`）
- 复用组件：`me-pill`、`theme-pill`、`join-input`、`section-title`、`game-chip`、`primary-button`、`ghost-button`、`game-meta-badge`、`more-card`、`theme-fab`、`me-fab`
- 页面专属组件：`lobby-background`、`main-game-card`、`game-cover`

## 质量门禁

- [ ] `gdd.md` / `prd.md` / `interaction.md` 已批准（或已记录跳过）——本路径不出图，暂缓
- [x] `spec.md` 无阻断性未决事项
- [x] 样式契约字段完整
- [x] 页面 ID 与屏幕契约一致
- [x] 页面批准后才允许拆解（当前无页面出图）
- [x] 资源均登记到 manifest（当前为空，符合「不出图」）
- [x] 校验脚本通过
