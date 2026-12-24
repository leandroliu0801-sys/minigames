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
- [x] [qa] S7 云函数房间联机 + 房间页落地（`src/online/room-core.ts` → `cloudfunctions/game/room-core.js` + `index.js`；`OnlineGemsSession` + 房间页 + 2 秒轮询 + 分享 `room=` 直达 + 杀进程恢复；两主题 178 条词表；`vitest` 14 files / 315 tests；主包 2074.2 KB + 分包 1065.3 KB；devtools preview TOTAL 2.9 MB；三机型多账号 40/40 PASS（截图 `verify/S7_*.png`、日志 `verify/S7_自动验证日志.txt`），✅ 已通过（2026-12-24「通过，继续s8」）
- [x] [qa] S8 爆珠发明 gizmos-core + 《爆珠糖屋》/《爆珠工坊》落地（`packages/games/gizmos-core` 规则内核 + 49 单测；`room-core` 注册 `gizmos_core`；两主题 `packs/gizmos_core.json` 与 `assets/gizmos_core/` ≥15 SVG；`src/games/gizmos/` 分包（session/online/renderer/theme，esbuild iife）；大厅第 5 胶囊启用；`minigame-s8.test.ts` 15 项、`vitest` 16 files / 379 tests；`typecheck`/`theme:check`/`vocab:check`/`check:minigame` 全绿；主包 2200.8 KB + gems 1065.3 KB + gizmos 805.1 KB；devtools preview TOTAL 3.6 MB；预览壳 390×844 39/39、375×812 12/12、430×932 12/12 PASS，0 异常；验收期修复分包 iife、研究区抽屉被遮不能存档、结算徽章遮明细、联机结算提示过贴 4 处；截图 56 张 `verify/S8_*.png`、日志 `verify/S8_自动验证日志.txt`；🟡 待用户验收；**S8 返工·素材填充**（用户「素材通过，填充到界面」）：`prepare_gizmos_assets.py` 生成透明糖珠 PNG ×4 + 卡面 480×600 JPG ×6 + 存档图 JPG → cat_patisserie/gizmos_core（616 KB）；pack 引用 + `GIZMOS_ASSET_WIDTHS.cardArt`；`theme.ts cardArt()/hasCardArt()`；`renderer.ts` 喵喵素材版分支（糖果托盘卡面叠字/牌堆/糖珠池/白胶囊/亮面按钮/卡面抽屉/研究区缩略图/选色/档案夹/对手/结算/准备页）；修「研究 1 级 级」；`minigame-s8.test.ts` 更新断言；vitest 16/379 全过；390×844 39/39、375×812 12/12、430×932 12/12；devtools preview TOTAL 4.1 MB；截图 57 张 + 合图 `verify/S8_返工_素材填充_界面预览.png`；**S8 返工 2·全卡面**：续画 10 张 1 级卡面后按用户要求「随机分给 73 张发明」——16 幅插画（708 KB）以固定种子覆盖全部 73 个卡 id（6 张专属保留 + 其余随机，16 幅全用到），`minigame-s8.test.ts` 断言 73 张齐全；gizmos 1713.2 KB / 总 4979.3 KB；preview TOTAL 4.5 MB；390×844 39/39、375×812 12/12、430×932 12/12；合图 `verify/S8_返工2_全卡面_界面预览.png`）；**S8 返工 3·发明列表/对手看效果/聊天**：起始卡中文名（`cardName` 归一 `start-*`）；底部「我的发明」区（标题+分类胶囊 6 类计数，热区 `inv:all`/`inv:<type>`）+ 列表弹层（每页 7 张、点卡进详情、翻页）+ 对手弹层每页 5 张可点卡看效果（来源显示「对手的发明 · 昵称」）；gems/gizmos 联机聊天打通（`room-core` 新增 `chat` 动作、云函数重部署、发送后收键盘、联机入口不再隐藏）；词表 +9 条；vitest 16/379；390×844 40/40、375×812 12/12、430×932 12/12；截图 `verify/S8_返工3_*.png`、日志 `verify/S8_返工3_自动验证日志.txt`
- [x] [qa] **S8 返工 4·官方 108 卡与爆珠可见性**：`gizmos-core` 卡池重写为官方 108 张（1/2/3 级各 36，`c101..c336`，逐张核对费用/分数/触发/效果），新增 `extra-pick`/`free-build` 阶段、通用费用、各类转换器/折扣/禁止/免费建造/终局计分效果；两主题卡名 109 / 模板 11+24 / 新 UI 文案；`renderer.ts` 展示区卡面不透明化 + 左上奶油贴纸费用章（所需爆珠图标+数量，通用费用四色簇）+ 卡名一行/效果两行自适应不裁字；底部「我的爆珠」4 色计数、玩家条 2×2 分色爆珠、对手弹层 4 色爆珠、额外挑选/免费建造弹层；Web 同步；核心单测 55 条、`minigame-s8.test.ts` 15 条，`vitest` 16 files / 385 tests 全绿；主包 2216.5 KB + gems 1066.5 KB + gizmos 1756.0 KB；云函数重部署（27.1 KB）；预览壳 390×844 41/41、375×812 12/12、430×932 12/12、0 异常；截图 `verify/S8_返工4_*.png`、日志 `verify/S8_自动验证日志.txt`；🟡 待用户验收
- [ ] [ui] **S9 前置 · 两主题 Grid UI 评审稿 v1**（用户「先出糖果工坊和电力公司的 ui…仿照 web 版布局与按钮布局」）：`specs/minigame/prompts/grid/ui-review-v1.md` + `exports/prepare_grid_review.py`；ImageGen 出 34 次（32 张 + 糖块/糖浆重画白底）：每主题资源图标 ×4、电厂卡面 ×6（4:5 无文字底板）、地图底图 ×1（4:3 不含节点）、页面 ×5（电厂页 / 燃料页 / 地图页 / 城市建造抽屉 / 结算页）；归档 `specs/minigame/assets/grid/{cat_patisserie,classic_grid}/`（各 16 文件），合图 `verify/S9_UI评审_糖果工坊.png`、`verify/S9_UI评审_电力公司.png`（2200×3555）；✅ 已通过（用户评审通过，S9 已按稿填充）
- [ ] [dev] **S9 grid-core 两主题移植 + 按评审稿还原 UI**（待用户验收）：`packages/games/grid-core`（官方《电力公司》规则，51 单测）+ `room-core` 注册 `grid_core` + 两主题 pack（各 343 条词表）与资产（各 44 文件：28 SVG + 16 位图）；`tools/prepare-grid-bitmaps.py` 把 `grid_gen/` 生成稿裁成整卡面/插画缩略/燃料贴纸；`renderer.ts` 照评审稿重做四页签、整卡市场、燃料页走势、地图页图例/缩放/复位、建造抽屉方槽与费用/合计/路径、结算页；`vitest` 17 files / 404 tests 全绿；主包 2277.3 KB + grid 分包 6251.1 KB；`check:minigame` ✓；devtools preview TOTAL 10.5 MB（grid 5.9 MB）二维码 `verify/S9_预览二维码.png`；云函数 `game` 已部署 39.4 KB；三机型两主题单机全流程 + 联机双人+机器人 9 轮同步/聊天 0 异常；归档 `verify/S9_实装_*.png`、`S9_对比_评审稿vs实装_*.png`、`S9_联机_糖果工坊_*.png` 与日志；🟡 待用户验收
- [x] [fix] **S9 旧工程混淆澄清 + 恢复五玩法大厅**：截图里的「双人桌游」（爆珠发明 / 偷心贼）是旧工程 `ds_harness/duel/minigame`（同 appid，被开发者工具反复自动打开）；已清理开发者工具最近项目记录并把 IDE 指向 `apps/minigame/dist`；撤回临时 `MINIGAME_GAMES` 白名单，恢复 3 个分包与大厅 5 个玩法胶囊；全量构建 11351.2 KB、`vitest` 404/404、devtools preview TOTAL 10.5 MB（main 2.1 MB / gems 961.8 KB / gizmos 1.6 MB / grid 5.9 MB），二维码已更新，截图 `verify/S9_实装_大厅_五玩法_390x844.png`
