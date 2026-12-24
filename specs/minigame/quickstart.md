# 项目复现与验收

## 项目

- 项目 ID：`minigame`
- 当前可交付版本：S7 云函数房间联机 + 房间页（`apps/minigame/dist`；S1–S6 已通过）

## 输入

- 需求文件：`spec.md`
- 研究记录：`research.md`
- 视觉契约：`contracts/style-contract.yaml`（tokens 真源为 `themes/<id>/manifest.json`）
- 页面契约：`contracts/screen-contract.yaml`（12 屏：boot-loading / lobby / theme-sheet / profile-sheet / room-wait / table-gems / table-gizmos / table-grid / table-habitat / table-island / settlement / rules-sheet）
- 组件契约：`contracts/component-contract.yaml`（14 个组件，`source_screen_id: lobby`）
- 策划三文档：`gdd.md` / `prd.md` / `interaction.md`（当前为模板草稿，状态 `draft`，按「规范先行」暂不批准）

## 复现步骤（规范路径）

1. 校验规范项目（在 `boardgame-hub` 根目录执行）：
   ```bash
   python3 tools/game-ui-design-workflow/scripts/validate_project.py specs/minigame
   ```
2. 修改样式 / 屏幕 / 组件契约后重复第 1 步，直至 `OK`。
3. S2 主题运行时已通过（2026-12-23「S2 结论：通过」），`contracts/style-contract.yaml` 的 `status` 已由 `draft` 改为 `approved`（tokens 真源仍为 `themes/<id>/manifest.json`）。

## 工程落地命令（S1–S12 进度见 `apps/minigame/SKILL.md`）

```bash
npm run build:minigame -w @boardgame/minigame   # 构建 dist（含主题封面栅格化）
npm run typecheck                                # 全仓类型检查
```

## 校验

```bash
python3 tools/game-ui-design-workflow/scripts/validate_project.py specs/minigame
# 期望：OK: specs/minigame (0 warning(s))
```

## 门禁跳过记录

- 2026-12-23：用户明确要求「主页的喵喵主题的UI通过刚刚那个skills，重新制作一下，质感强一点，奶油可爱风」。同样按 `game-ui-page-generator` 规则记录为**明确跳过策划门禁**（`gdd.md` / `prd.md` / `interaction.md` 仍 `draft`，`style-contract.yaml` 当时仍为 `draft`），仅产出 `lobby` 单页视觉稿 v1（`prompts/pages/lobby.md` + `assets/pages/lobby-v1.png`，`exports/compose_lobby_v1.py` 可复现合成；`status: generated`、`approved: false` 待评审 → 用户 2026-12-23 回复「通过，按s2返工」→ 已转 `approved`（`approved: true`）并按 S2 返工落地 `apps/minigame/src/main.ts`：`renderLobby` 设计坐标缩放 + `buildCreamPalette`/`glossyPill`/`creamPill` 奶油质感原语 + 预烘焙 `src/images/lobby_cover.jpg`（`tools/prepare_lobby_cover.py`）+ 字体子集 `src/fonts/zcool_kuaile.ttf`（`tools/prepare_fonts.py`，369 glyph）；主包 858.3 KB；验收截图 `verify/S2_*.png`）。
- 2026-12-23：用户明确要求「用这个 skills 重新设计一版加载页给我看看」。按 `game-ui-page-generator` 规则，`gdd.md` / `prd.md` / `interaction.md` 仍为 `draft` 时正常不得生图；本次记录为**明确跳过策划门禁**，仅产出 `boot-loading` 单页视觉稿（v2 经用户 2026-12-23「加载页通过」→ 资源状态 `approved`，并已按 S1 返工流程落地 `apps/minigame`：`src/images/boot_art.jpg` + `src/fonts/*.ttf` 子集 + `main.ts drawLoading()` Canvas 重绘；v1 已 `stale` 留档）。`style-contract.yaml` 当时仍为 `draft`（2026-12-23 S2 通过后已转 `approved`）。

## 人工验收（当前阶段）

- [x] `spec.md` 写明平台、范围、页面范围与验收标准
- [x] `style-contract.yaml` 含两套主题 tokens + Canvas 平台约束，通过 `validate_project.py`
- [x] `screen-contract.yaml` 列出 12 屏并标注优先级、状态与组件依赖
- [x] `component-contract.yaml` 与 `lobby` 现状对齐（14 个组件）
- [x] `boot-loading` v2 已通过用户评审（2026-12-23「加载页通过」）并落地 `apps/minigame` S1（`boot_art.jpg` + 字体子集 + Canvas 重绘），截图见 `verify/S1_加载页_*.png` 与 `S1_对比_设计稿vs实装_加载页.png`
- [x] `lobby` v1 已通过用户评审（2026-12-23「通过，按s2返工」）并落地 `apps/minigame` S2 返工（`status: approved`、`approved: true`）：奶油可爱风大厅 Canvas 重绘（`renderLobby` 设计坐标缩放 / `buildCreamPalette` 全 tokens 派生 / `glossyPill`+`creamPill`+`drawGlossRect` 质感原语 / 预烘焙 `lobby_cover.jpg` / 站酷快乐体子集 369 glyph），双主题自动换肤；截图见 `verify/S2_大厅_喵喵甜品屋_*.png`、`S2_大厅_经典主题_*.png`、`S2_对比_设计稿vs实装_大厅.png`
- [ ] 策划三文档 `gdd.md` / `prd.md` / `interaction.md` 升为 `approved`（进入出图路径前必须）
- [x] `style-contract.yaml` 升为 `approved`（2026-12-23 S2 通过后评审；`status: approved`）
- [x] S3 Canvas UI 组件库 + 页面骨架已落地 `apps/minigame/src/platform/`（style/icons/core/router/components/scroll/gallery），主题演示页顶部「组件库」进入组件画廊；已通过（2026-12-23「S3 结论：通过」，验收截图 `verify/S3_*.png`）
- [x] S4 大厅主页 + 微信用户已落地（云函数 `cloudfunctions/game`：`getOrCreateProfile`/`updateProfile`，`cloudfunctionRoot: cloudfunctions/`；主包启动静默建档 + 本机存储兜底 `src/user/profile.ts`；12 张预设头像 `src/images/avatars/*.png`；大厅弹层 `src/platform/sheets.ts`：主题面板 + 资料面板 + Toast；大厅接入真实昵称/头像、5 玩法胶囊点选+横滑、房号输入 6 位校验、开一局/玩法速览占位提示）；已通过（用户 2026-12-23「S4 结论：通过」；验收截图 `verify/S4_*.png`，日志 `verify/S4_自动验证日志.txt`，三机型各 56 项自动断言全 PASS、本机模式 55/56 仅剩预期告警）；返工：喵喵主题四玩法主卡片封面 v2 生图（暹罗猫/缅因猫/布偶猫/矮脚猫，`prompts/covers/cat_patisserie-games.md`，用户 2026-12-23「封面通过」）已落地 `src/images/lobby_cover_<gameId>.jpg` + 大厅主卡片按玩法切换（封面切换专项三机型各 15/15 PASS，证据 `verify/S4返工_封面_*.png`）
- [x] S5 分包机制 + 注册表 + gems 只读棋盘已落地（`apps/minigame/src/games/gems/`：theme/renderer/fixtures/index；`src/platform/game-loader.ts` 分包加载 + 进度 + 失败分类；`src/platform/game-shell.ts` 对局屏骨架；`src/registry.ts` 注册表；`tools/build.mjs` 产出 `dist/games/gems/game.js` + 两主题资产 86 文件 + `game.json subpackages`；`tools/check.mjs` 4.7 节；`tools/test/minigame-s5.test.ts` 15 项），三机型 390×844/375×812/430×932 自动验收各 37/37 PASS，devtools `cli preview` TOTAL 2.6 MB（main 1.8 MB + gems 884.5 KB），截图 `verify/S5_*.png`、日志 `verify/S5_自动验证日志.txt`）；已通过（2026-12-24「通过，继续下一步」）
- [x] S6 gems 完整单机对局 + 结算已落地（`src/games/gems/session.ts` 本地权威单机会话 + `renderer.ts` 全量重写真实交互：选食材确认条/卡牌详情/盲抽/弃牌步进器/美食家多选一/对手与美食家详情/对局记录拖动/离开确认/Toast/结算页与再来一局；两主题 109 条词表 + AI 昵称；`game-shell.ts` 返回接管 + `main.ts` 弹层与指针事件接线；`tools/test/minigame-s6.test.ts` 6 项，`vitest` 13 files / 298 全绿；主包 1995.5 KB + gems 分包 988.9 KB；devtools `cli preview` TOTAL 2.8 MB；三机型 390×844 40/40、375×812 38/38、430×932 38/38 PASS；截图 `verify/S6_*.png`、日志 `verify/S6_自动验证日志.txt`）；**S6 返工（2026-12-24 用户反馈 3 点）**：① 资产区「常备」自适应——5 种齐全时自动换独立第二行、底部面板加高 22、5 个 chip 全在面板内不越界不裁切；② 点「开一局」先进整屏「开局准备页」（自己=店长/阁主 + 机器人席位增删 2~4 人 + 目标分 12/15/18 + 每回合时间 1/2/3/5 分钟 + 邀请好友 + 开张营业/开始对局，仅自己时禁用「至少再来 1 位玩家」），开始后按所选重建对局；③ 播报条右端「聊天」入口 + 顶部聊天面板（点输入框唤起键盘、发送入记录）+ 顶部弹幕（自己与 AI 对手发言均飘 `昵称：内容`，5 秒飘走；AI 按主题 `botChat` 8 条短语发言）；两主题词表 109→132 条（+botChat 8 条），字体子集 1145 glyph；`minigame-s6.test.ts` 扩展至 7 项，`vitest` 13 files / 299 全绿；主包 2003.6 KB + gems 分包 1020.6 KB；devtools `cli preview` TOTAL 2.8 MB（2,910,694 B）；三机型返工版 390×844 61/61、375×812 59/59、430×932 59/59 PASS；截图 `verify/S6返工_*.png`、日志 `verify/S6返工_自动验证日志.txt`；✅ 已通过（2026-12-24「通过，继续下个」）
- [x] S7 云函数房间联机 + 房间页已落地（房间内核 `src/online/room-core.ts` → `cloudfunctions/game/room-core.js` + `index.js`：建房/加入/离开/准备/改配置/增删机器人/开局/move/sync/myRoom/rematch，`PublicRoom` 只含自己 `playerView` 不泄漏隐藏信息，15 秒离线宽限 + 回合超时 `tick` 代打；客户端 `OnlineGemsSession` + 渲染器 `renderOnlineRoom` 房间页（6 位房号/复制/分享 `room=` 直达/席位/机器人/配置/准备/开局/离开确认）+ 2 秒轮询 + 杀进程重开自动恢复；主包大厅「开一局」建房、「加入」调 `joinRoom`、启动 `probeResumeRoom` 自动恢复；两主题词表 138→178 条（+40 `game.remote.*`）；`tools/test/minigame-s7.test.ts` 15 项，`vitest` 14 files / 315 tests 全绿；`check:minigame` 通过；主包 2074.2 KB + gems 分包 1065.3 KB；devtools `cli preview` TOTAL 2.9 MB（2,990,323 B）；三机型多账号预览壳 390×844 / 375×812 / 430×932 各 40/40 PASS，截图 71 张 `verify/S7_*.png`、日志 `verify/S7_自动验证日志.txt`；🟡 待验收（2026-12-24 提验；打开前需先在开发者工具上传部署云函数 `cloudfunctions/game`）

## 已知限制

- 本路径除 `boot-loading` 视觉稿外不出图：其余屏幕的 `assets/` 为空；游戏内视觉仍以 Canvas 代码绘制落地。
- `boot-loading-v2` 已落地为小游戏加载页：插画为包内位图 `src/images/boot_art.jpg`，标题/进度条/滑块/文案由 `src/main.ts` 的 Canvas 代码按设计稿参数重绘；自定义字体为子集 TTF，经 `wx.loadFont` 加载，文件缺失/加载失败时回退系统圆体。
- 雪碧图拆分与 Atlas/引擎导出（`sprite-contract.yaml`、`atlas-contract.yaml`、`export-contract.yaml`）当前留空待位图化需求出现后启用。
- 微信小游戏 Canvas 不支持 SVG，主题封面在构建期由 `apps/minigame/tools/assets.mjs`（`@resvg/resvg-js`）把 `themes/<id>/preview/cover.svg` 栅格化为 720×960 PNG。
- 本机微信开发者工具窗口截图需桌面解锁；无锁屏时使用 `/tmp/wxdev/mg` 浏览器 Canvas 预览壳做像素验收。
