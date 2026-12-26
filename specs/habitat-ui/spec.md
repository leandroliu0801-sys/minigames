# UI 项目规格（Spec）

- 项目 ID：`habitat-ui`
- 主题：自然和弦 `habitat_core` 两套主题界面重设计（《喵喵林间》/《自然和弦》）
- 依赖内核：`packages/games/habitat-core`（19 格蜂窝、6 种地形、32 张动物卡、5 个采集区、每回合 3 枚地形片）
- 目标平台：微信小游戏 Canvas（基准 375×812 竖屏，逻辑坐标与 `apps/minigame` 一致）
- 文案语言：简体中文
- 交付形态：本目录为唯一事实库；`exports/mock/template.html` 为可交互设计稿，`exports/habitat-ui-showcase.html` 为两主题五屏总览（含 6 张动物卡示例），`assets/pages/*.png` 为 750×1624 定稿截图

## 项目定位

把《自然和弦》的桌面对局界面从「能用」升级为「两套主题各自成立、看一眼就懂怎么下」的完整 UI：

- **喵喵林间（cat_patisserie）**：奶油草莓森林茶会——软萌手绘贴纸、马卡龙地形点心、猫咪爪印落子。
- **自然和弦（classic_grid）**：19 世纪博物学家考察手账——深青皮面书壳、羊皮纸版图、铜版画物种图版、蜡封与标本针。

同一套布局骨架，只换 tokens、材质、纹样、字体与文案；换主题时所有区域位置不变。

## 输入资料

- 主题 tokens：`themes/cat_patisserie/manifest.json`、`themes/classic_grid/manifest.json`
- 玩法词表/文案：`themes/*/packs/habitat_core.json`（`vocabulary.ui`、`terrains`、`cardNames`）
- 规则与状态：`docs/games/habitat-core/rules-and-state-spec.md`、`packages/games/habitat-core/src/data.ts`
- 现有线框基线：`docs/games/habitat-core/ui-wireframes.md`（信息架构沿用，视觉全新重做）
- 参考边界：只使用本仓库主题 token 与原创矢量插画；不引入外部 IP、商标或未授权字体图片

## 用户故事

### US-01 一眼看懂盘面（对局主屏）

作为第一次打开《自然和弦》的玩家，我希望在一屏内分清「动物卡行 / 我的花园 / 待客栏 / 5 个采集篮 / 主按钮」五块区域，并知道现在轮到我做什么。

验收场景：

1. Given 轮到我摆放地形 When 看屏幕 Then 顶部阶段条写「摆放地形 · 可撤回」，底部主按钮显示当前可执行动作
2. Given 选中一枚地形片 When 看花园 Then 合法格绿色高亮、已暂放格橙色虚线圈 + 撤回徽章 + 高度角标
3. Given 切到另一个主题 Then 八段区域位置不变，材质/字色/地形配色/卡面语言整体切换

### US-02 看懂动物卡（动物卡详情）

作为玩家，我希望点开一张动物卡就能看懂「它要什么图案、住哪一格、几分、还差几只」，并知道现在能不能领/能不能放。

验收场景：

1. Given 点开明卡或待客栏卡 When 详情展开 Then 底部抽屉显示居中卡面与名称签、栖息地面板（左图案右要点）、三行数据（住哪格 / 需要方块 / 分值）、底部唯一通栏主按钮
2. Given 尚未确认暂放 When 查看详情 Then 底部主按钮为禁用态「先确认放置地形，再放动物」（不再保留可点的「尝试放动物」）
3. Given 已拼出栖息地 When 看详情 Then 显示可放状态并提供「尝试放动物」

### US-03 认识六种地形与采集区（区域图鉴）

作为玩家，我希望有一页能查到 6 种地形的样子、名称、可叠放规则，以及 5 个采集篮的样式和动物卡图版。

验收场景：

1. Given 打开图鉴 Then 6 种地形按「山/溪/干/冠/田/屋」展示，各带主题色、图标、名称与叠放提示
2. Given 图鉴中部的 5 个采集篮 Then 每篮 3 枚地形按三角摆放
3. Given 图鉴下半动物卡墙 Then 至少展示 8 张动物卡（卡面、名字、分值、方点、图案缩略）

### US-04 打完一局看结算（结算页）

作为完成一局的玩家，我希望结算页列出名次、总分、六项明细，并能「再来一局」或「返回大厅」。

验收场景：

1. Given GAME_OVER When 进入结算 Then 第一名有皇冠/蜡封标记，我方一行高亮
2. Given 结算页 When 点「再来一局 / 返回大厅」 Then 主次按钮层级清晰，可点

### US-05 和同桌打个招呼（局内聊天）

作为对局中的玩家，我希望点顶栏聊天钮就能给同桌发一句短消息或快捷语，又不用离开牌桌。

验收场景：

1. Given 对局中 When 点顶栏聊天圆钮 Then 底部弹出聊天抽屉，主屏压暗保留，可看到未读角标清空后的抽屉
2. Given 抽屉打开 When 看消息区 Then 他人消息在左（头像 + 昵称 + 气泡）、自己消息在右、领养/收录提示居中
3. Given 输入行 When 看快捷语 Then 6 枚快捷语单行不换行不溢出，点×或遮罩回主屏

## 范围

### 包含

- 5 个屏幕 × 2 套主题，共 20 张定稿视觉稿（`assets/pages/`：table / chat / atlas / result 各 2 张 + card-sheet 6 张示例 × 2）
- 对局主屏 `habitat-table`、动物卡详情 `habitat-card-sheet`、局内聊天 `habitat-chat`、区域与动物图鉴 `habitat-atlas`、结算 `habitat-result`
- 可复用组件契约 `contracts/component-contract.yaml`
- 可交互 HTML 设计稿 + 两主题总览页（`exports/`）

### 不包含

- 修改规则内核 `packages/games/habitat-core` 或联机逻辑
- 小游戏 `apps/minigame/src/games/habitat/` 的 Canvas 代码落地（留给 S10 工程步骤）
- 组件雪碧图拆分、Atlas 打包、引擎 JSON（后续步骤再做）
- 修改 `specs/minigame/` 既有契约

## 验收标准

- 视觉：两主题 20 张图均 750×1624，文字全部可读无乱码、无截断、无溢出
- 一致：同一组件在两主题下位置一致；同一主题五屏材质、光向、圆角、描边一致
- 信息：主屏 8 个区域齐全且互不遮挡；卡面图案、分值、爪印数量与 `data.ts` 一致
- 工程：`validate_project.py specs/habitat-ui` 通过（0 error、0 warning）
