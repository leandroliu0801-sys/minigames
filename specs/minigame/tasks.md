# UI 任务清单

## 策划与需求（生成第一步）

- [ ] [product] 完成并批准 `gdd.md`（游戏策划方案）——本路径不出图，暂缓
- [ ] [product] 完成并批准 `prd.md`（产品需求）——本路径不出图，暂缓
- [ ] [product] 完成并批准 `interaction.md`（UI 交互逻辑）——本路径不出图，暂缓

## 规范

- [x] [spec] 补全项目定位与验收标准（`spec.md`）
- [x] [spec] 分析参考图并记录视觉抽象（`research.md`）
- [x] [spec] 冻结样式契约（`contracts/style-contract.yaml`，2026-12-23 S2 通过后评审转 `approved`）

## UI 延展

- [x] [extension] 建立玩家旅程（`research.md`）
- [x] [extension] 选择屏幕并标注优先级（`contracts/screen-contract.yaml` 12 屏）
- [x] [extension] 补齐状态、边界场景与依赖（每屏 `states` / `edge_cases` / `data_needs`）

## 页面视觉

- [x] [page] 生成首个页面方案——`boot-loading` v2（`prompts/pages/boot-loading.md`，已通过并落地）
- [x] [page] 生成或登记首个页面视觉稿——`assets/pages/boot-loading-v2.png`（780×1688，`approved`；v1 `stale`）
- [x] [page] 完成页面审核——用户 2026-12-23「加载页通过」，已按 S1 返工落地 `apps/minigame`（boot_art.jpg + 字体子集 + drawLoading Canvas 重绘）
- [x] [page] 生成 `lobby` 奶油可爱风重设计方案 v1——`prompts/pages/lobby.md` + `assets/pages/lobby-v1.png`（780×1688，`generated`，`exports/compose_lobby_v1.py` 可复现）
- [x] [page] `lobby` v1 用户评审通过（2026-12-23「通过，按s2返工」）并按 S2 返工用 Canvas 落地 `apps/minigame/src/main.ts`（糖霜白描边/玻璃高光/果冻下唇/奶油滴落层/内凹输入条），`status: approved`（`approved: true`）；产出 `src/images/lobby_cover.jpg`（`tools/prepare_lobby_cover.py`）、字体子集 369 glyph（`tools/prepare_fonts.py`）、`renderLobby` 设计坐标缩放 + `buildCreamPalette`/`glossyPill`/`creamPill`；主包 858.3 KB，`typecheck`/`build:minigame`/`check:minigame`/`vitest`(258)/`theme:check`/`vocab:check`/web `build` 全绿，devtools `preview` 出码成功，验收截图 `verify/S2_*.png`

## 组件拆解

- [x] [component] 建立组件清单（`contracts/component-contract.yaml` 14 个组件）
- [ ] [component] 生成或登记独立素材——Canvas 矢量绘制，无位图素材
- [ ] [component] 检查透明背景与完整边缘

## 雪碧图拆分

- [ ] [sprite] 登记组件雪碧图和拆分参数——当前无雪碧图
- [ ] [sprite] 导出单元素透明 PNG
- [ ] [sprite] 检查误切并生成 ZIP 包

## Atlas 与引擎交付

- [ ] [atlas] 将自动序号映射为语义名称
- [ ] [atlas] 审核 9-slice 并生成 Atlas
- [ ] [export] 生成目标引擎 JSON handoff

## 验收

- [x] [qa] 更新资源清单（`boot-loading-page-v1` stale、`boot-loading-page-v2` approved、`lobby-page-v1` generated 待评审）
- [x] [qa] 完成 quickstart
- [x] [qa] 运行 `validate_project.py`（`OK: specs/minigame (0 warning(s))`）
- [x] [qa] S3 Canvas UI 组件库 + 页面骨架落地（`apps/minigame/src/platform/`：style/icons/core/router/components/scroll/gallery；组件画廊 + 页面栈；两主题换肤；三机型 390×844/375×812/430×932 全流程 53 项断言全 PASS，截图 `verify/S3_*.png`），已通过（2026-12-23「S3 结论：通过」）
- [x] [qa] S4 大厅主页 + 微信用户落地（云函数 `apps/minigame/cloudfunctions/game`：`getOrCreateProfile`/`updateProfile`；`src/user/profile.ts` 启动静默建档 + 本机兜底；12 张预设头像；`src/platform/sheets.ts` 主题面板/资料面板/Toast；大厅真实昵称头像、5 玩法胶囊点选+横滑、房号 6 位校验、开一局/玩法速览占位；三机型 390×844/375×812/430×932 各 56 项断言全 PASS、本机模式 55/56，截图 `verify/S4_*.png`），已通过（用户 2026-12-23「S4 结论：通过」）
- [x] [qa] S4 返工：喵喵主题四玩法主卡片封面（ImageGen 参考 lobby_cover.jpg 生图 v2：暹罗猫/缅因猫/布偶猫/矮脚猫，无厨师帽；`assets/covers/*-v2.png` approved；`prepare_lobby_covers.py` → `src/images/lobby_cover_<gameId>.jpg`；`main.ts` 按玩法取整幅水彩面板；三机型封面切换专项各 15/15 PASS + S4 主流程三机型各 56/56 PASS；证据 `verify/S4返工_封面_*.png`）
- [x] [qa] S5 分包机制 + 注册表 + gems 只读棋盘落地（`src/games/gems/` 渲染器/fixtures/主题适配；`dist/games/gems/game.js` 分包 920.9 KB、主包 1892.8 KB < 4 MB；`game.json subpackages`；未可玩玩法「开一局」→ 分包加载进度卡片 → 对局屏初始/中盘/终局三只读盘面 + 换主题经典《珍宝阁》；失败卡片重试/返回大厅；三机型各 37/37 PASS；`vitest` 293/293；devtools preview TOTAL 2.6 MB；截图 `verify/S5_*.png`），已通过（2026-12-24「通过，继续下一步」）
- [x] [qa] S6 gems 完整单机对局 + 结算落地（单机会话 + 真实交互渲染器 + 两主题 109 条词表/错误码文案/AI 昵称 + 字体子集纳入主题词表；结算页名次分数/再来一局/返回大厅；三机型 40/38/38 项自动验收全 PASS，`vitest` 298/298；devtools preview TOTAL 2.8 MB；截图 `verify/S6_*.png`）；**S6 返工**：常备 5 种自适应第二行全可见（面板 +22 不裁切）；开局准备页（机器人 2~4 席增删 + 目标分/每回合时间 + 邀请好友 + 开始禁用态 + 按所选重建会话）；局内聊天 + 弹幕（播报条「聊天」入口、顶部面板、`wx.showKeyboard` 输入、发送入记录、自己/AI 发言飘弹幕 5 秒消失、AI 主题短语 8 条）；词表 132 条；`vitest` 299/299；devtools preview TOTAL 2.9 MB；三机型 61/59/59 项全 PASS（截图 `verify/S6返工_*.png`、日志 `verify/S6返工_自动验证日志.txt`），✅ 已通过（2026-12-24「通过，继续下个」）
- [x] [qa] S7 云函数房间联机 + 房间页落地（`src/online/room-core.ts` → `cloudfunctions/game/room-core.js` + `index.js`；`OnlineGemsSession` + 房间页 + 2 秒轮询 + 分享 `room=` 直达 + 杀进程恢复；两主题 178 条词表；`vitest` 14 files / 315 tests；主包 2074.2 KB + 分包 1065.3 KB；devtools preview TOTAL 2.9 MB；三机型多账号 40/40 PASS（截图 `verify/S7_*.png`、日志 `verify/S7_自动验证日志.txt`），🟡 待验收（2026-12-24 提验，需先部署云函数）
