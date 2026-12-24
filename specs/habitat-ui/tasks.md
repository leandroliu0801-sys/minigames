# UI 任务清单

## 策划与需求（生成第一步）

- [x] [product] 完成 `gdd.md`（游戏策划方案）
- [x] [product] 完成 `prd.md`（产品需求）
- [x] [product] 完成 `interaction.md`（UI 交互逻辑）

## 规范

- [x] [style] 更新 `contracts/style-contract.yaml`（两主题 tokens + 地形色板 + 材质/光向/圆角/字体）
- [x] [style] 更新 `contracts/screen-contract.yaml`（4 屏）
- [x] [style] 更新 `contracts/component-contract.yaml`（20 个复用组件，含 `paw-dots`，按 antigravity CardSheet 校准 `bottom-sheet`/`pattern-diagram`/`card-art-frame`）
- [x] [style] 更新 `research.md` 设计决策

## 页面生成

- [x] [page] `habitat-table` 喵喵林间 / 林语秘境 提示词 `prompts/pages/habitat-table.md`
- [x] [page] `habitat-table` 两主题定稿 `assets/pages/habitat-table-{cat,classic}.png`
- [x] [page] `habitat-card-sheet` 按 antigravity CardSheet 版式重写提示词，输出 6 张示例 × 2 主题 = 12 张定稿 `assets/pages/habitat-card-{01,07,10,16,26,32}-{cat,classic}.png`（覆盖 can-take / can-place / staged-pending-disabled）
- [x] [page] `habitat-atlas` 提示词 + 两主题定稿
- [x] [page] `habitat-result` 提示词 + 两主题定稿

## 交付与校验

- [x] [deliver] `exports/mock/template.html` 可交互设计稿（4 屏 × 2 主题）
- [x] [deliver] `exports/habitat-ui-showcase.html` 两主题总览（3 屏 + 6 张动物卡示例，共 18 张定稿）
- [x] [deliver] `exports/build_screens.py` 可复现截图脚本（支持 `--screen card --card card_XX` 输出单张卡）
- [x] [deliver] `validate_project.py specs/habitat-ui --strict` 通过
- [ ] [review] 用户评审 18 张稿（含 6 张动物卡）并给出通过/修改意见（待办）

## 后续（不在本次范围）

- [ ] [component] 组件拆解与雪碧图
- [ ] [deliver] Atlas / 引擎 JSON
- [ ] [page] 规则速览抽屉、对手花园整页
