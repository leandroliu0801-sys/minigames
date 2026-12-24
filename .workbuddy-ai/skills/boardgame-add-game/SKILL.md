---
name: boardgame-add-game
description: BoardGame Hub 新增一款桌游（玩法内核 + 两套主题皮肤 + 玩法界面 + 接入注册 + 回归验证）的标准开发流程。遵循「先出图后编码、内核只认抽象 ID、设计稿唯一事实来源、喵喵主题严格 1:1 还原 Gate 4 最终原型」四条硬规则，并要求 Gate 1 与 Gate 4 逐条核对官方规则书（setup、全部卡牌效果/技能/栖息地等要求、细节规则、游戏结束条件），把流程拆成带编号的验收 Gate：每一步交付后必须提交验收汇报并停下来等用户明确通过，用户可驳回并要求重做，通过后才允许进入下一步。当用户要在 BoardGame Hub 新增桌游、接入新玩法内核、或要求参照璀璨宝石（gems_core）/ 电力公司（grid_core）/ 波多黎各（island_core）/ 自然和弦（habitat_core）的做法开发新玩法时使用。
agent_created: true
---

# BoardGame Hub 新增桌游标准流程

## 适用范围

用于在 `D:\antigravity_workspace\projects\boardgame-hub`（或任意 BoardGame Hub 仓库根目录）新增一款桌游玩法。仓库里的完整版流程文档是 `docs/07-new-game-onboarding.md`，本 skill 是它的可执行版本：把流程拆成带编号的验收 Gate，并附上真实契约、模板与脚手架脚本。

开始前先读 `references/onboarding-playbook.md` 的「验收协议」与「阶段 A」、`references/contracts.md` 的「仓库结构与接入点」，再按下面的步骤推进。

## 验收协议（每一步都必须遵守，优先级高于进度）

本 skill 的每一步都是一次**独立交付 + 独立验收**。把下面规则当作硬约束：

1. **一步一停**：完成一个步骤的产物后立即停下来提交验收汇报，**不得**在同一条回复里继续做下一步，也不得提前写入下一步的任何产物（设计阶段不得写产品代码；规则包未验收不得建主题包……）。
2. **验收汇报固定格式**（模板见 `assets/acceptance-report-template.md`）：
   - 标题：`【验收 Gate N｜步骤名】`
   - ① 本步产物：文件路径、可点击/可查看入口（原型 `index.html`、截图目录、关键文件）
   - ② 自检结果：跑了哪些命令/检查、结果如何、失败或未覆盖项如实列出
   - ③ 关键取舍与已知问题：设计裁决、与设计稿的偏差、你判断需要用户拍板的点
   - ④ 建议下一步：下一 Gate 要做什么
   - ⑤ 明确请求：`请验收：回复「通过」进入下一步（Gate N+1）；或回复「驳回 + 具体修改点」，我按要求修改后重新提交验收。`
3. **只有用户明确通过才继续**：用户回复「通过 / 继续 / OK / 可以」才算通过；「还行」「看看」「先这样」等含糊回复不算，需追问确认。用户未回复时停在当前 Gate，不自行推进。
4. **驳回处理**：把用户修改意见逐条列成清单 → 只改本步受影响的产物（若波及上游设计稿，先改设计稿再改下游）→ 重跑本步自检 → 重新提交验收汇报并标注「第 N 次提交」与「本次修改点」。驳回意见未处理完不得进入下一步。
5. **验收留痕**：每次通过后，在 `docs/README.md` 状态行与记忆日志记下 `Gate N 通过（日期）+ 用户确认要点`，再开始下一步。
6. **粒度调整**：默认逐 Gate 验收；用户明确说「后续某几步合并验收」或「跳过验收直接做」时才可合并/跳过，并在下一次汇报里说明。只读调研、修正笔误、修复用户当场指出的报错不需要单独 Gate，但要在下一次验收汇报里说明。

## 四条硬规则（任何阶段都不可违背）

1. **先出图后编码**：Gate 4（原型验收）通过之前，不得写任何产品代码（`packages/games/*`、`themes/*`、`apps/*` 一律不动）。
2. **玩法内核只认抽象 ID**：规则包只处理 `res_1`、`city_01`、`fuel_1`、`phase_1` 这类抽象 ID 与数值，不出现中文、主题文案、DOM/React 依赖。平台核心（`engine-core`、`shared`、`apps/server`、`apps/web/src/platform`）不为新玩法改代码；确需扩展时只允许**向后兼容的可选字段增量**。
3. **设计稿是唯一事实来源**：规则数值只写在 `docs/games/<kebab>/data-appendix.md` 与规则包 `data.ts`；原型的布局字段（坐标、色块、装饰）只能进主题包 `assets`，不得回流产品数据。
4. **喵喵主题严格还原 Gate 4 最终原型（Gate 5 起强制，一模一样）**：Gate 4 用户最终通过的 `docs/design/<game>/prototype/index.html`（连同 `styles.css` / `art.js` / `app.js` / `data.js` 与 `screenshots/`）是**默认主题「喵喵甜品屋」（`cat_patisserie`，下称喵喵主题）界面的唯一事实来源与冻结基线**。从 Gate 5 起，真实界面必须与 Gate 4 最终原型**完全一致**——逐屏、逐色、逐图形、逐文案、逐布局、逐动效 1:1 还原，不得以「设计优化」「平台统一」「实现简化」为由改版、改色、换图形或省略原型元素。原型在 Gate 4 通过后即**冻结只读**；此后若 Gate 6/7 产生界面修订（新增色标、状态栏、确认弹层等），必须**先把修订写回原型并重新走 Gate 4 验收**（用户明确通过），再按新原型 1:1 还原真实界面；未回写原型的「私改」一律视为违规，必须撤回或补走 Gate 4。细则见下文「喵喵主题严格还原细则（Gate 5～9）」。

## 喵喵主题严格还原细则（Gate 5～9）

| Gate | 必须做到 |
| --- | --- |
| 4（基线） | 通过后把原型 5 文件 + `screenshots/` 标记为**冻结基线**（记录通过日期与文件校验和/版本标记）；此后原型只读，修改必须走「回写修订 → 重新通过 Gate 4」 |
| 5 C1 规则包 | `PlayerView` / `Hints` / 事件流必须覆盖 Gate 4 原型界面展示的**全部信息**（原型里出现的每个数字、状态、列表项都要能从规则包视图拿到，如 `island_core` 的 `CaptainState.wharfCargo`）；不得以「界面用不到」删减原型展示字段；字段语义以原型 `app.js` 读取为准，新增字段补记进 `rules-and-state-spec` / `data-appendix` |
| 6 C2 主题包 | 喵喵主题 pack 的 `vocabulary` / `vocabulary.ui` / `tokens.color`（含界面调色板 `tokens.color.ui`）/ `assets` 必须从 Gate 4 最终原型**逐项派生**：原型 `styles.css` 每个色值 → 一个 `tokens.color.ui` token → `tokenToCssVars` 产出 `--g-ui-*`（`theme-check.ts` 校验根语义键齐全），原型 `art.js` 的图标/插画/装饰逐个进资产或界面内联 SVG；不换色、不重画、不省略。第二主题可做风格近似（如 `classic_grid` 用 `sepia` 滤镜），但不得反向影响喵喵主题 |
| 7 C3 玩法界面与接入 | `apps/web/src/games/<kebab>/ui/` 按原型 **1:1 移植**：`art.js` 原样移植为 `art.ts`（IIFE 导出，`@ts-nocheck`）；`styles.css` 全量转译到玩法作用域（`@keyframes` 加玩法前缀、`.raw { display: contents }` + `> .raw > svg` 保留原型 `> svg` 子选择器、全部色值转 `var(--g-ui-*)`）；DOM 结构、类名、页签/抽屉/弹层/弹幕/结算/规则页、默认页签映射、动效与原型一致。平台必需的新增（断线横幅、托管条、返回大厅、终局确认、房间头等）逐条列入**「与原型偏差清单」**，在 Gate 7 汇报中单独列出请用户确认；喵喵主题走查截图与 Gate 4 原型同视口对照，逐像素 diff 应为 0（除已确认偏差与平台外壳） |
| 8 C4 全量回归 | 除常规回归外增加**「原型一致性走查」**：固定一组视口（原型 375×812 或真实界面 390×844 @2x），对喵喵主题各页签 / 抽屉 / 弹层 / 结算 / 规则页与 Gate 4 最终原型 `index.html` 并排截图 + 像素 diff；差异必须为 0 或全部落在已确认偏差清单内；截图与 diff 结果存档（如 `shots-gate8/proto-parity/`）；核对原型 5 文件未被私自修改（`git diff` 为空 / 校验和与基线一致） |
| 9 D 文档回填 | 在 `docs/design/theme-<skin>.md` 定稿项与 `docs/README.md` 进展记录写明「喵喵主题按 Gate 4 最终原型 1:1 还原」核对结论：对照截图路径、diff 结果、偏差清单（已确认）、原型基线版本/日期/校验和、`tokens.color.ui` 键数 |

**还原方法论（`island_core` 已验证）**：① `art.js` → `art.ts` 原样移植；② `styles.css` → 玩法 CSS 作用域化（`.raw{display:contents}`、`> svg` → `> .raw > svg`、色值 → `var(--g-ui-*)`）；③ 原型色值收敛为主题 pack 的 `tokens.color.ui`（ThemePack 可选槽，`packages/shared` 的 `ThemeTokens.color.ui?` + `tokenToCssVars` 追加 `--g-ui-<key>`，`tools/theme-check.ts` 校验根语义键），界面 CSS 零 `#hex` 且用改造前后截图逐像素 diff = 0 证明无视觉偏差；④ 组件按原型 DOM 结构重写（`parts.tsx` / `dialogs.tsx` / 屏幕 / 结算），保留原型类名与结构；⑤ 平台必需新增单独列偏差清单，不改原型视觉。

## 流程总览（9 个验收 Gate）

| Gate | 步骤 | 产物 | 通过条件 |
| --- | --- | --- | --- |
| 1 | A1 规则调研与裁决 | 官方规则书逐条核对表（setup / 全部卡牌效果 / 细节规则 / 结束条件）+ 规则版本结论 + 裁决表 `R1..Rn` + 人数/时长 | 官方原文逐条核对无遗漏、追踪表齐全 + 用户确认规则版本与裁决 |
| 2 | A2 四份设计稿 | `docs/games/<kebab>/{rules-and-state-spec,data-appendix,ui-wireframes}.md` + `docs/design/theme-<skin>.md` | 数值自洽自检通过 + 与官方核对表逐项一致 + 用户通过 |
| 3 | B1 概念图 | `docs/design/<game>/` 3 张概念图（缩图审阅） | 用户通过（可驳回重出图） |
| 4 | B2 可点击高保真原型 | `docs/design/<game>/prototype/` 5 文件 + `screenshots/` + 自检结果（含官方规则一致性核对） | **核心 Gate**：原型本地引擎与官方规则逐条一致（setup / 卡牌效果 / 细节规则 / 结束条件）、用户确认原型后才可以编码；通过即冻结为喵喵主题 UI 的唯一还原基线 |
| 5 | C1 规则包 | `packages/games/<kebab>/` 数据/类型/内核/单测 | 单测与 `vocab:check` 通过 + 每张卡牌/效果/结束条件均有单测 + 视图字段覆盖原型展示信息 + 用户通过 |
| 6 | C2 主题包 | 各主题下的 `themes/<themeId>/packs/<id>.json` + `assets/<id>/` + 生成脚本 | `theme:check` 通过 + 喵喵主题词表/调色板/资产逐项派生自 Gate 4 原型 + 用户通过（看预览图） |
| 7 | C3 玩法界面与接入 | `apps/web/src/games/<kebab>/` + 注册 + `e2e-<kebab>` + 无头整局截图 | **喵喵主题界面与 Gate 4 最终原型 1:1 还原**（逐屏一致，偏差仅限已确认清单）、整局可玩、换皮零代码、截图审阅 + 用户通过 |
| 8 | C4 全量回归 | 回归命令全绿 + `check_new_game.mjs` 全 PASS + 原型一致性走查（diff = 0 / 已确认偏差）+ 官方规则追踪表复核 | 全绿 + 原型一致性走查通过 + 规则追踪表无遗漏 + 用户通过 |
| 9 | D 文档回填 | `docs/README.md`、校验摘要、主题定稿项（含还原一致性结论）、记忆日志 | 用户通过（最终交付） |

## Gate 1：A1 规则调研与裁决

> **原则：官方规则原文是唯一依据，逐条核对、宁慢勿错，尽量一次就做对。** 禁止凭记忆、凭「玩过类似桌游」或凭开源实现的简化版写规则；不确定的一律回官方原文核对，原文确实未写的才进裁决表请用户确认。

1. **找到并通读官方规则书原文**：优先官方规则书 PDF / 官方 FAQ / 官方勘误（注明版本号与日期）；开源实现、BGG 讨论、视频教程只作交叉验证，不得作为唯一依据。把原文关键条款摘录（含出处页码 / 条目号）存档。
2. **确认规则版本**：原版 / 新版 / 修订版 / 是否含扩展（默认只做基础版，扩展不纳入，除非用户指定）；用户未指定版本时，必须在本 Gate 请用户确认版本与范围。
3. **官方规则逐条核对表**（写入 `docs/games/<kebab>/rules-research-and-rulings.md` 或设计稿第 1、8 节，每条带编号 `O1..On` + 原文摘录 + 出处），至少覆盖以下五类，**逐项打勾、不得省略**：
   - **Setup**：2/3/4 人各自的人数变体（起始资源 / 起始手牌 / 板块 / 标记 / 随机抽选与摆放 / 先手 / 公共区与个人区初始状态 / 未使用或移出的牌）。
   - **全部卡牌 / 板块 / 建筑 / 角色 / 动物 / 科技 / 目标等**：逐张逐条列出（抽象 ID、名称、数量、费用、功能 / 效果 / 技能 / 触发时机 / 计分 / 限制 / 是否可重复），卡面文字逐字核对，**不得合并同类卡、不得自行简化、不得做「平衡性调整」**。例如 `habitat_core`《自然和弦》的动物卡：每张卡的**栖息地要求（地形类型、相邻 / 位置条件、上限等）必须与官方卡面完全一致，一张不漏、一项不错**；`island_core` 的建筑 / 角色 / 船只效果同理。
   - **细节规则与例外**：回合流程与各阶段时机、行动顺序、资源 / 储存上限、强制与可选效果、替换 / 补偿、平局与并列规则、非法操作与限制条件、触发结算顺序。
   - **游戏结束条件与终局计分 / 排名**：触发条件、触发时机（是否打完当前轮）、终局计分项、额外加分 / 扣分、平局判定。
   - **数值表**：计分表、价格表、人数变体表、奖励表逐项抄录并与官方总数核算。
4. **追踪表（官方 → 设计 → 实现）**：每条官方条款 `O*` 对应裁决 `R*`（仅歧义点需要裁决，写「问题 → 裁决 → 依据」）、数据常量名、边界用例编号；后续 Gate 4 原型 / Gate 5 单测 / Gate 8 回归都按此表逐条勾销。原文未明确或有歧义的点标「待用户确认」，禁止臆测。
5. **完整性自检（Gate 1 提交前逐项打勾）**：官方规则书目录 / 卡牌清单逐项有落点；卡牌张数 = 核对表行数 = 数据附录行数 = 校验摘要总数；官方 FAQ / 勘误逐条已确认；五类核对项无空缺；核对表与出处随汇报一并提交。
6. 为玩法起代号：`<id>`（如 `grid_core`）、`<kebab>`（`<id>` 把下划线换成连字符，如 `grid-core`；用于包目录 `packages/games/<kebab>/`、包名 `@boardgame/<kebab>` 与设计稿目录 `docs/games/<kebab>/`）、`<game>` 原型目录名（如 `grid-classic`）、主题归属（该玩法要加入哪些已有主题，如 `cat_patisserie`；以及该玩法的默认主题 `<themeId>`、是否新建主题）。
7. 确定人数范围（移动端优先 2～4 人）与单局时长、主题皮肤方向。
8. 向用户提交验收（Gate 1），重点请用户确认：规则版本、**官方规则逐条核对表（setup / 全部卡牌效果 / 细节规则 / 结束条件）**、裁决表、人数范围。

## Gate 2：A2 四份设计稿

1. 从 `assets/doc-templates/` 复制四份骨架到仓库并填满：
   - `docs/games/<kebab>/rules-and-state-spec.md`
   - `docs/games/<kebab>/data-appendix.md`
   - `docs/games/<kebab>/ui-wireframes.md`
   - `docs/design/theme-<skin>.md`（默认皮肤；第二套皮肤可只写定位、词表与色板）
   每份的必填章节见 `references/checklists.md` 的「设计稿章节清单」。
2. 数据附录逐张卡牌 / 逐项效果 / 逐项设置列出（与官方卡面逐字核对，不合并、不省略），每条带官方条款号 `O*` 便于追踪；写完后做守恒自检：配件总数分区分项求和、牌库构成、人数变体差异、初始设置数量，逐项核对并写入「校验摘要」，总数必须与官方规则书一致。
3. 向用户提交验收（Gate 2）：汇报四份文档路径、规则要点、阶段状态机、**官方条款 `O*` → 数据 / 边界用例的追踪表覆盖情况**、裁决表、皮肤方向、数值自洽结果。

## Gate 3：B1 概念图

1. 生成 3 张概念图放入 `docs/design/<game>/`：`style-board.png`（1024×1536）、`game-screen-concept.png`（1024×1536）、`board-map-concept.png`（1536×1024，有版图的玩法才需要）。风格对齐 Gate 2 确认的主题皮肤定位。
2. 生成后统一重命名，缩到约 600px 宽再审阅；prompt 写清原创、无原版 IP 名称/标志、无 emoji、无文字水印。
3. 向用户提交验收（Gate 3）：给出概念图路径与审阅图。用户驳回时按意见调整 prompt 重新出图，重新提交，直到通过才进入原型。

## Gate 4：B2 可点击高保真原型（核心 Gate）

1. 搭建纯静态原型目录 `docs/design/<game>/prototype/`，固定 5 个文件：`index.html`、`styles.css`、`data.js`、`art.js`、`app.js`。原型必须自带本地演示引擎（浏览器内跑完整局，无后端、无构建），数据来自设计稿，布局字段（城市坐标、连接落点、区域色块）只放 `data.js`。**原型本地引擎必须忠实实现官方规则（与设计稿同源）**：setup（人数变体）、全部卡牌 / 板块 / 建筑 / 角色 / 动物 / 科技的效果与技能（含触发时机与限制）、细节规则与例外、游戏结束条件与终局计分，逐条与官方规则核对表一致；**不得为演示而简化、合并或删改规则**（如动物卡的栖息地要求必须逐张与官方卡面一致）。
2. 原型交互要求：默认页签按阶段映射且只在决策点切换、抽屉/弹层可关闭、防误触（破坏性操作二次确认）、手机竖屏优先、桌面可放大。细节见 `references/onboarding-playbook.md`「阶段 B」。
3. 执行原型无头自检 6 项（引擎自检 2/3/4 人各 20～30 局到结算、每步不变量、交互入口冒烟、截图审阅、控制台零报错、**官方规则一致性核对**）：第 6 项按 Gate 1 追踪表逐条核对——每条官方条款 `O*` 在 `app.js` 中均有实现且可由交互入口触发；`Proto.simulate` 整局覆盖全部卡牌 / 效果 / 结束条件至少各触发一次；把核对结果（逐条打勾）与 `screenshots/` 一并交给用户。如确有演示简化，必须逐条列「与官方规则的简化差异」并在 Gate 4 汇报中请用户确认（默认零简化）。
4. 向用户提交验收（Gate 4）：原型入口 `docs/design/<game>/prototype/index.html`、截图、自检结论、**官方规则一致性核对结果（setup / 卡牌效果 / 细节规则 / 结束条件）**、关键取舍。用户可驳回并要求改原型，改完重跑自检后重新提交。
5. 只有用户明确通过 Gate 4 后，才允许开始 Gate 5 及之后的编码；通过前只改设计稿与原型，不写任何产品代码。
6. **冻结基线**：用户通过 Gate 4 后，在 `docs/README.md` 与记忆日志记下「Gate 4 通过（日期）+ 确认要点」，并把该版原型 5 文件 + `screenshots/` 标记为**冻结基线**（记录日期与文件校验和/版本标记）。此后原型只读：Gate 5 起的真实界面（喵喵主题）必须按这份 `index.html` 1:1 还原；若后续 Gate 需要界面修订，先回写原型并重新提交 Gate 4 验收，通过后再还原。

## 阶段 C：编码（Gate 4 通过后）

编码内部仍按下面顺序做（前一步不绿不做下一步），但对外按 Gate 5～8 四个里程碑提交验收。

### Gate 5：C1 规则包

1. **脚手架**：运行 `node scripts/scaffold_game.mjs --repo <仓库根> --id <id> --min <人数> --max <人数> --default-skin <skinId>` 生成 `packages/games/<kebab>/` 骨架（`--default-skin` 仅写入历史字段 `meta.defaultSkinId`，实际默认主题由主题包 pack 的 `isDefault` 决定）（`package.json`、`src/types.ts`、`src/data.ts`、`src/engine.ts`、`src/index.ts`、`test/<kebab>.test.ts`），脚本会打印还需要手工改的接入点。
2. **数据与类型**：把 `data-appendix.md` 的全部静态数据写进 `src/data.ts`，类型写进 `src/types.ts`；ID 命名全小写蛇形并带前缀（`res_1`、`plant_03`、`region_1`、`city_01`）。
3. **纯函数内核**：在 `src/engine.ts` 实现 `setup / getTurnInfo / getValidActions / applyAction / getPlayerView / checkGameEnd / pickBotAction`，并导出 `GamePlugin`。约束：纯函数、不读时钟、随机只用注入的 `rng`、非法操作返回 `{ valid: false, errorCode }` 且不改变状态、`getPlayerView` 只返回该玩家可见信息。契约签名见 `references/contracts.md`。
4. **单测**：`test/<kebab>.test.ts` 覆盖边界用例清单逐条 + 每条规则裁决 `R*` + **官方条款 `O*` 逐条有落点（每张卡牌 / 每个效果 / 每个技能 / 每个结束条件至少 1 条单测，如 `habitat_core` 动物卡逐张测栖息地要求与非法落点）** + 非法操作不改状态 + 随机种子可复现 + 2/3/4 人机器人整局到结算（各 20 局以上）；不得合并或近似不同卡牌效果。
5. **视图覆盖原型展示信息**（硬规则 4）：核对 Gate 4 最终原型界面展示的每个数字 / 状态 / 列表项都能从 `getPlayerView` / `Hints` / 事件流拿到（如 `island_core` 的 `CaptainState.wharfCargo`）；不得以「界面用不到」删减原型展示字段，新增字段补记进 `rules-and-state-spec` / `data-appendix`。
6. 跑 `npm run test`（规则包用例）与 `npm run vocab:check`，向用户提交验收（Gate 5）：包路径、单测条数与结果、覆盖的边界用例/裁决编号、原型展示字段覆盖核对结果、已知简化点。

### Gate 6：C2 主题包

1. **主题包（ThemePack v3）**：一个主题 = `themes/<themeId>/manifest.json`（主题级：设计系统 + 品牌 + 预览图，`schemaVersion: 3`）+ `themes/<themeId>/packs/<gameId>.json`（该游戏的内容包）+ `themes/<themeId>/assets/<gameId>/`（专属资产）。新玩法要为**每个要支持它的主题**新增一个 pack：`packs/<id>.json`（`gameId` 必须等于文件名；含 `vocabulary`、`logTemplates`、`tokens.color` 扩展色、`assets`（文件路径必须以 `assets/<id>/` 开头））。该玩法的默认主题由对应 pack 的 `isDefault: true` 标记（每个 gameId 至多一个）；其余主题的 pack 不标。若玩法带全新主题，再新建 `themes/<themeId>/` 主题级 `manifest.json` 与 `preview/`。参考实现：`themes/classic_grid/`（仅 grid_core）、`themes/cat_patisserie/`（gems_core + grid_core 两个 pack）。
2. **生成脚本**：`tools/gen-<kebab>-assets.mjs` 程序化生成 pack 与资产（参考 `tools/gen-grid-assets.mjs`：写 `themes/<themeId>/assets/<gameId>/**` 与 `themes/<themeId>/packs/<gameId>.json`，从原型 `data.js` 取布局字段写入 `assets.cityNodes / regionShapes / linkLabels`，并与 `src/data.ts` 做 ID 对齐校验）。换主题只换 pack 数据、零代码；如需第二套外观，另建一个主题目录并在其 `packs/<id>.json` 提供同组 key 的不同风格。
3. 在 `tools/theme-check.ts` 增加该 `gameId` 的校验分组（必需 `ui` key、`logTemplates`、词表、扩展色、资产槽位与 `assets/<id>/` 前缀），在 `tools/vocab-check.ts` 把新玩法中文词加入 `GAMEPLAY_WORDS`。
4. **喵喵主题严格派生自 Gate 4 最终原型**（硬规则 4）：默认主题「喵喵甜品屋」（`cat_patisserie`）pack 的 `vocabulary` / `vocabulary.ui` / `tokens.color` / `assets` 必须从冻结原型逐项派生——原型 `styles.css` 每个色值 → 一个 `tokens.color.ui` 调色板 token（`ThemeTokens.color.ui?` 可选槽 + `tokenToCssVars` 追加 `--g-ui-<key>`，`theme-check.ts` 校验根语义键齐全），原型 `art.js` 的图标 / 插画 / 装饰逐个进 `assets/<id>/` 或界面内联 SVG；不换色、不重画、不省略。第二主题可做风格近似（如 `classic_grid` 的 `sepia` 滤镜），但不得反向影响喵喵主题。
5. 跑 `npm run theme:check`，向用户提交验收（Gate 6）：各主题下该玩法的 `preview` 图、pack 词表/资产清单、`tokens.color.ui` 键数与原型色值核对、`theme:check` 结果。

### Gate 7：C3 玩法界面与接入

1. **玩法界面（喵喵主题 1:1 还原 Gate 4 最终原型，硬规则 4）**：在 `apps/web/src/games/<kebab>/ui/` 实现 `<Name>GameScreen.tsx`（及 `parts/dialogs/helpers/icons` 与独立 CSS）。**喵喵主题（默认主题）下必须与 Gate 4 最终原型 `index.html` 一模一样**：① 图形：`art.js` 原样移植为 `art.ts`（IIFE 导出 `Art`，`@ts-nocheck`），不重画、不替换；② 样式：原型 `styles.css` 全量转译到玩法作用域（如 `.isl-screen`），`@keyframes` 加玩法前缀，`.raw { display: contents }` + `> .raw > svg` 保留原型 `> svg` 子选择器，全部色值转 `var(--g-ui-*)`（或别名），CSS 零 `#hex`；③ 结构与内容：DOM 结构、类名、页签 / 抽屉 / 弹层 / 弹幕 / 结算 / 规则页、默认页签映射、文案、动效按原型重写；④ 样式只用主题变量与 `useTheme()`，不写玩法中文（文案全部走 `t(key)`）。在 `apps/web/src/games/registry.ts` 的 `GAME_SCREENS` 增加一条注册。**平台必需的新增**（断线横幅、托管条、返回大厅、终局确认、房间头等）逐条列入「与原型偏差清单」，不得改动原型已有视觉。
2. **服务端接入**：`apps/server/src/rooms.ts` 的 `GAME_PLUGINS` 增加一条；`apps/server/package.json` 加依赖；根 `tsconfig.json` 的 `paths` 与 `include`、`vitest.config.ts` 的 `alias` 增加映射。若玩法需要房间级选项（如可选区域），用 `meta.configOptions` 声明（已有通用 `regionSelection` 与 `targetPoints` 机制，见 `references/contracts.md`），不改平台代码。
3. **端到端脚本**：复制 `tools/e2e-grid.ts` 为 `tools/e2e-<kebab>.ts`，在根 `package.json` 加 `e2e:<kebab>`，覆盖：`/api/games` 暴露新玩法（`defaultThemeId` 与支持的 `themes`）、各主题下该玩法的合成清单与内联包（`/api/themes/:themeId/manifest?gameId=`、`/bundle?gameId=`）、1 真人 + 机器人 2/3/4 人整局结算、双真人不同主题互不干扰、超时托管。
4. 跑 `npm run typecheck`、`npm run vocab:check`、`npm run theme:check`、`npm run e2e:<kebab>`；启动本地服务用无头浏览器跑 2/3/4 人整局并截图（375px 与桌面宽度、支持该玩法的主题各一组）。**喵喵主题截图须与 Gate 4 最终原型 `index.html` 同视口对照**：各页签 / 抽屉 / 弹层 / 结算 / 规则页并排截图 + 像素 diff，差异为 0 或全部列入已确认偏差清单。
5. 向用户提交验收（Gate 7）：界面截图（各页签/抽屉/结算/规则页/各主题，含与 Gate 4 原型的并排对照与 diff 结果）、**与原型偏差清单（逐条说明原因并请用户确认）**、`e2e:<kebab>` 结果、无头走查结论。

### Gate 8：C4 全量回归

1. 按下面「回归命令」逐条跑通；无头浏览器再跑 2/3/4 人整局、断线重连、超时托管、控制台零报错。
2. **原型一致性走查（硬规则 4）**：固定一组视口（原型 375×812 或真实界面 390×844 @2x），对喵喵主题各页签 / 抽屉 / 弹层 / 结算 / 规则页与 Gate 4 最终原型 `index.html` 并排截图 + 像素 diff；差异必须为 0 或全部落在 Gate 7 已确认偏差清单内；截图与 diff 结果存档（如 `shots-gate8/proto-parity/`）；核对原型 5 文件未被私自修改（`git diff` 为空 / 校验和与冻结基线一致）。
3. **官方规则追踪表复核**：按 Gate 1 的 `O*` 追踪表逐条确认——setup（各人数变体）、全部卡牌 / 效果 / 技能（含 `habitat_core` 动物卡逐张栖息地要求）、细节规则与例外、游戏结束条件与终局计分，在数据 / 引擎 / 单测 / 原型中均有落点，无遗漏、无未确认的简化或「平衡性调整」。
4. 运行 `node scripts/check_new_game.mjs --repo <仓库根> --id <id>` 核对接入点无遗漏。
5. 向用户提交验收（Gate 8）：每条命令的结果汇总、无头走查结论、**原型一致性走查结果（对照截图路径 + diff 结论 + 偏差清单复核 + 原型冻结校验）**、**官方规则追踪表复核结果**、`check_new_game` 输出、遗留问题清单。

## 编码红线

- 规则包（`packages/games/*/src`）：无中文、无主题/前端/服务端依赖、无 `Date.now / Math.random / setTimeout / setInterval / fetch / XMLHttpRequest / document. / window.`。
- 服务端（`apps/server/src`）：不出现任何玩法词汇。
- 玩法界面（`apps/web/src/games`）：不出现玩法词汇、不出现 `#hex` 字面色值。
- 喵喵主题界面（`apps/web/src/games/<kebab>/ui/` + 喵喵主题 pack）：不得偏离 Gate 4 最终原型——不改色、不换图形、不改布局与文案、不省略原型元素；功能必需的新增必须列入偏差清单并经用户确认；界面修订必须先回写原型并重新通过 Gate 4。
- 平台外壳与主题运行时（`apps/web/src/platform`、`apps/web/src/theme`）：不出现具体玩法词汇。
- `themes/` 目录：不出现任何代码文件（`.ts/.tsx/.js/.mjs/.cjs`）。
- 不修改 `engine-core` 的阶段推进语义与 `GameRuntime` 行为；新玩法差异一律在规则包内部消化。

## 回归命令（在仓库根执行，全部通过才算完成）

```bash
npm run typecheck
npm run test
npm run vocab:check
npm run theme:check
npm run e2e:server
npm run e2e:<kebab>
npm run build
```

再启动本地服务做无头浏览器整局验证（2/3/4 人、断线重连、超时托管、双皮肤、控制台零报错），并做**原型一致性走查**：喵喵主题各页面与 Gate 4 最终原型 `index.html` 同视口并排截图 + 像素 diff（差异为 0 或全在已确认偏差清单内）。

## Gate 9：D 文档回填

1. `docs/README.md` 文档地图补新玩法行，并在进展记录追加一条（写清玩法代号、规则版本、设计稿路径、规则包/主题包/界面路径、回归结果、各 Gate 通过日期、**喵喵主题按 Gate 4 最终原型 1:1 还原的核对结论**）。
2. 规则包 `data-appendix.md` 末尾补「校验摘要」与守恒式，并归档官方规则逐条核对表与 `O*` 追踪表（官方条款 → 数据 / 引擎 / 单测落点，逐条打勾）；主题皮肤文档补「定稿项」（最终色板、资产清单、与设计的偏差，以及**原型还原一致性：对照截图路径、diff 结果、已确认偏差清单、原型基线日期/校验和、`tokens.color.ui` 键数**）。
3. 若 `docs/07-new-game-onboarding.md` 的「已按本流程完成的玩法」表缺新玩法，补一行；新踩的坑追加到「常见坑」。
4. 把本次关键决策与验证结果追加到工作区记忆日志（`.workbuddy-ai/memory/YYYY-MM-DD.md`）。
5. 向用户提交最终验收（Gate 9）：回填清单与完成标准逐项结果。

## 完成标准（Definition of Done）

- Gate 1～9 均有用户明确通过的记录（`docs/README.md` 与记忆日志可查）。
- 四份设计稿、3 张概念图、原型与截图齐全；Gate 4 最终原型已冻结为基线且未被私自修改。
- 规则包通过 `vocab:check` 与全部单测；2/3/4 人机器人整局稳定到结算；视图字段覆盖原型展示信息。
- **官方规则逐条一致**：Gate 1 官方规则核对表（setup 人数变体 / 全部卡牌与效果 / 细节规则与例外 / 游戏结束条件与终局计分）齐全，且原型、规则包、单测逐条有落点，无遗漏、无未确认简化。
- 两套主题包通过 `theme:check`，第二套皮肤零代码生效；喵喵主题 pack 词表 / 调色板 / 资产逐项派生自 Gate 4 最终原型。
- 喵喵主题（`cat_patisserie`）真实界面与 Gate 4 最终原型 `index.html` **逐屏 1:1 一致**：原型一致性走查 diff = 0 或差异全部列入用户确认的偏差清单；375px 宽与桌面宽度均可用，无字面色值、无硬编码文案。
- `e2e:<kebab>` 与全量回归全绿，无头浏览器验证通过。
- `docs/README.md`、设计稿校验摘要、主题定稿项、记忆日志已回填。

## 参考资料与脚本

- `references/onboarding-playbook.md`：验收协议细则、阶段 A～D 的步骤、概念图与原型规格、常见坑表、`gems_core` / `grid_core` 参考实现文件索引。写设计稿与原型前读「验收协议 / 阶段 A / 阶段 B」；编码卡住或返工时读「常见坑」与「参考实现索引」。
- `references/contracts.md`：`GamePlugin` 契约、`GameMeta`、注册点与文件改动清单、`ThemePack v3` 清单结构（主题级 manifest + `packs/<gameId>.json`）、`useTheme()` API、`vocab-check` / `theme-check` 接入方式、端到端与资产脚本模板。编码阶段（Gate 5～8）随时查阅。
- `references/checklists.md`：交付物清单、四份设计稿必填章节、原型自检 5 项、编码完成度与回归检查表、验收汇报检查表、常见坑速查。每个 Gate 收尾时逐项打勾。
- `assets/doc-templates/`：四份设计稿骨架（复制后填写）。
- `assets/acceptance-report-template.md`：每个 Gate 的验收汇报模板。
- `scripts/scaffold_game.mjs`：生成 `packages/games/<kebab>/` 骨架并打印接入点提示。
- `scripts/check_new_game.mjs`：检查某 `gameId` 的接入点是否齐全（包、别名、注册、主题包、工具分组、e2e 脚本）。
