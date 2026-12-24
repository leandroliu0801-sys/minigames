# UI 项目规格

> 小游戏端「动物桌游」= BoardGame Hub（2 主题 × 5 桌游）的微信小游戏版本。
> 本目录是 `game-ui-design-workflow` 技能的项目事实库（`specs/minigame/`），设计规范与后续页面视觉以本目录为准；
> 工程步骤与验收闸门仍以 `apps/minigame/SKILL.md` 为准，两者冲突时以 SKILL.md 为准。

## 项目定位

- 项目 ID：`minigame`
- 游戏名称：动物桌游（BoardGame Hub 微信小游戏版）
- 游戏类型：移动端策略桌游合集（平台型，多玩法入口）
- 核心玩法：选主题（喵喵甜品屋 / 经典主题）→ 选玩法（5 款）→ 开一局（单机 AI 或 6 位房号联机）→ 对局 → 结算
- 目标平台：微信小游戏（appid `wxab54c747c0de7990`，启动 `game.json`，Canvas 2D，无 DOM/CSS/WXML/web-view）
- 画面比例：竖屏 9:16，基准逻辑尺寸 375×812（适配 390×844 / 393×852 / 430×932，按 `wx.getWindowInfo()` 与 `safeArea` 动态布局）
- 目标用户：微信内碎片时间开桌的轻度到中度策略玩家（2~4 人局）
- 文案语言：简体中文

## 输入资料

- 参考图片：`themes/cat_patisserie/preview/cover.svg`、`themes/classic_grid/preview/cover.svg`（两主题主视觉）；`apps/web` 实际运行截图作为大厅基线
- 现有页面：`apps/web/src/platform/LobbyScreen.tsx`、`RoomScreen.tsx`、`RulesSheet.tsx`、`ThemeSheet.tsx`、`MeSheet.tsx`、`platform.css`（网页版，作为「URL 级复刻」的视觉与结构真源）
- 主题真源：`themes/{cat_patisserie,classic_grid}/manifest.json` 的 `tokens` 与 `packs/<gameId>.json` 的 `vocabulary` / `brand`
- 品牌或版权限制：只复用本仓库 `themes/` 资产与原创 Canvas 矢量插画（如加载页喵喵厨师）；不引入外部 IP 角色、受保护商标或未授权字体图片

## 用户故事

### US-01 首次打开

作为一名微信玩家，我希望打开小游戏先看到可爱的加载页与进度，加载好后直接进入完整的大厅，从而不看到半截页面。

验收场景：

1. Given 冷启动 When 进入小游戏 Then 先显示加载页（喵喵厨师插画 + 进度条 + 可爱阶段文案），资产就绪且大厅首帧可完整绘制后才切入大厅
2. Given 弱网/封面加载失败 When 等待 4 秒 Then 加载页兜底放行，不卡死

### US-02 开一局

作为一名玩家，我希望在大厅一眼看到当前主题与当前玩法的主卡片，点「开一局」就能开局，从而不用理解平台结构。

验收场景：

1. Given 大厅 When 点玩法胶囊 Then 主卡片标题/封面/tagline/meta 切到该玩法
2. Given 大厅 When 点「开一局」 Then 建房进入房间页（S7 前为占位提示）

### US-03 换主题

作为一名玩家，我希望在任意界面都能换主题，换完整个界面一起换装，从而保持一致的氛围。

验收场景：

1. Given 大厅 When 点左下角 theme-fab Then 打开主题面板（喵喵甜品屋 / 经典主题）
2. Given 主题面板 When 选另一个主题 Then 当前页所有颜色/圆角/封面/文案立即重绘

### US-04 联机对局

作为一名玩家，我希望输入 6 位房号或分享进房，和好友轮流行动，且看不到对手隐藏信息。

验收场景：

1. Given 房间等候页 When 人数满足内核 min/max 且全部准备 Then 房主可开始
2. Given 对局中 When 轮到我行动 Then 只显示 `validActions` 合法项可点

## 范围

### 包含

- 前置加载页（进度条 + 喵喵厨师插画 + 可爱阶段文案）
- 大厅主页（TopBar、房号输入条、选择玩法 + 5 胶囊、主卡片、更多玩法提示、theme-fab、me-fab）
- 主题面板、我的/资料面板（openid 静默用户，可改昵称头像）
- 房间等候页、联机对局页、结算页
- 5 款玩法各自的对局壳与盘面（gems / gizmos / grid / habitat / island），两套主题
- 玩法速览、分享卡片、Toast/弹层通用组件
- Canvas UI 组件库（S3）与主题运行时（S2）

### 不包含

- 账号密码注册/登录（第一版用微信 openid 静默识别）
- 内购 / 积分商店（第一版主题全免费）
- 网页版 web-view 套壳（小游戏不支持且个人主体不可用）
- 用本技能重新设计 4 款已有桌游的盘面视觉（必须与网页版两主题 UI 一致）

## 视觉目标

- 情绪：温暖、治愈、轻松，像翻一本烘焙手账；经典主题则偏复古印刷、雅致
- 风格关键词：奶油渐变底 + 点阵纹理、圆角胶囊、硬边贴地投影 + 大模糊柔光、手绘水彩小动物、糖果点缀、高对比主按钮
- 识别性目标：主色（#FF8FA3）+ 奶油底 + 胶囊按钮的一眼识别；主操作「开一局」永远是主色实心渐变
- 可读性目标：正文 text/surface 对比 ≥ 7:1；最小可读字号 9px（仅徽标/角标），正文 ≥ 12

## 页面范围

- 首个生成页面：`boot-loading`（加载页，已有 Canvas 实现，作为风格基准）；`lobby`（大厅，已有静态实现）
- 必须延展的系统：主题面板、资料面板、房间等候、5 款对局壳、结算、玩法速览
- 可选系统：分享卡片、战绩

## 交付物

- [x] 游戏策划方案（`gdd.md`）
- [x] 产品需求文档（`prd.md`）
- [x] UI 交互逻辑（`interaction.md`）
- [x] UI 规范与视觉契约（`contracts/style-contract.yaml`）
- [x] 屏幕地图与页面契约（`contracts/screen-contract.yaml`）
- [ ] 单页方案、提示词与视觉稿（S2 起按需生成）
- [ ] 组件清单、提示词与独立素材（S3 起）
- [ ] 雪碧图拆分、单元素 PNG 与 ZIP 包（仅当采用位图素材时）
- [ ] 9-slice、Atlas 与引擎 JSON 交付（小游戏 Canvas 代码绘制为主，按需借用 9-slice 数值）
- [x] 资源清单与复现说明（`contracts/asset-manifest.yaml`、`quickstart.md`）

## 验收标准

- [x] 主操作在三秒内可识别（大厅「开一局」主色按钮）
- [x] 页面与组件遵守同一视觉契约（样式只从主题 tokens 派生）
- [ ] 关键状态、异常状态和边界场景齐全（loading / 空房号 / 弱网兜底已做；房间/对局状态随 S5–S7 补齐）
- [x] 所有输出资源已登记且路径有效
- [x] 不含乱码、受保护商标或未经授权的角色复刻

## 未决事项

- 无阻断项。待 S2 主题运行时落地后，将 `style-contract.yaml` 的 `status` 由 `draft` 转为 `approved`。
