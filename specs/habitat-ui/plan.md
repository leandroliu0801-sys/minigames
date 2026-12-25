# UI 实施计划

## 项目概览

- 项目 ID：`habitat-ui`
- 目标：自然和弦两套主题（喵喵林间 / 林语秘境）完整对局 UI 重设计
- 当前阶段：第 6 步 Page generation 已完成 5 屏 × 2 主题定稿稿（含 6 张动物卡示例，共 20 张），待用户评审

## 阶段

1. Product Design：`gdd.md` / `prd.md` / `interaction.md`（已完成，用户一次性委托交付）
2. Specify + Research：`spec.md` / `research.md`
3. Specification：`contracts/style-contract.yaml`（含两主题 tokens 与地形色板）
4. Extension：`contracts/screen-contract.yaml`（5 屏，含 `habitat-chat`）
5. Page generation 批次：
   - 批次 A（基准页）：`habitat-table` × 2 主题 → `assets/pages/habitat-table-{cat,classic}.png`
   - 批次 B（核心弹层）：`habitat-card-sheet` × 2 主题、`habitat-chat` × 2 主题
   - 批次 C（查阅页）：`habitat-atlas` × 2 主题
   - 批次 D（结算页）：`habitat-result` × 2 主题
6. Component breakdown：`contracts/component-contract.yaml`（22 个组件已登记，切图留后续步骤）
7. Atlas / Export：本次不做（已不声明 sprite/atlas/export 契约）
8. Validate：`validate_project.py specs/habitat-ui --strict`

## 屏幕路线（玩家旅程顺序）

```
habitat-table（对局主屏，8 段）
  ├─ habitat-card-sheet（点明卡/待客栏卡）
  ├─ habitat-chat（点顶栏聊天圆钮）
  ├─ habitat-atlas（点图鉴/速览）
  └─ habitat-result（GAME_OVER）
```

## 质量门禁

- [x] 策划三文档非空且状态 approved
- [x] 样式契约两主题 tokens / 地形色板 / 字体 / 几何 / 动效齐备
- [x] 5 屏契约与 `asset-manifest.yaml` 路径一致
- [x] 20 张视觉稿 750×1624 存在且可查看
- [x] `validate_project.py --strict` 0 error 0 warning
