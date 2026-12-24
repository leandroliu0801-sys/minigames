# 检查清单（checklists）

每个阶段收尾时逐项打勾；未打勾的项不得进入下一阶段。常见坑的详细说明见 `references/onboarding-playbook.md` 第 6 节。

## 0. 验收 Gate 检查表（每个 Gate 提交前逐项打勾）

Gate 编号：1 规则调研与裁决 → 2 四份设计稿 → 3 概念图 → 4 可点击原型（核心）→ 5 规则包 → 6 主题包 → 7 玩法界面与接入 → 8 全量回归 → 9 文档回填。

- [ ] 本 Gate 的产物全部完成且已保存到正确路径
- [ ] 本 Gate 对应的自检命令/检查项已跑过，结果如实记录（失败项写明原因）
- [ ] 验收汇报按 `assets/acceptance-report-template.md` 五段式写：本步产物 / 自检结果 / 关键取舍与已知问题 / 建议下一步 / 请验收
- [ ] 标题写明 `【验收 Gate N｜步骤名】`
- [ ] 汇报结尾明确请用户在「通过」与「驳回 + 修改点」之间选择
- [ ] 本条回复**没有**顺手做下一步的任何产物
- [ ] 用户明确回复「通过 / 继续 / OK / 可以」之后，才在 `docs/README.md` 与记忆日志记录 `Gate N 通过（日期）+ 确认要点`
- [ ] 若被驳回：已逐条处理修改点、重跑自检，并以「第 N 次提交」重新汇报
- [ ] Gate 1 / Gate 4 提交前已逐项核对官方规则书（setup / 全部卡牌效果 / 细节规则 / 结束条件），并附官方条款 `O*` 追踪表（见 §1.1）

## 1.1 官方规则逐条核对清单（Gate 1 起强制，Gate 4 原型引擎与 Gate 5 规则包逐条落实）

**原则**：官方规则书原文是唯一依据；禁止凭记忆、凭「玩过类似桌游」或凭开源实现的简化版写规则；不确定的回原文核对，原文确实未写的才进裁决表请用户确认。目标：**尽量一次就把规则做对**。

- [ ] 已找到官方规则书原文（PDF / 官方 FAQ / 官方勘误，注明版本号与日期），关键条款已摘录并标出处页码/条目号
- [ ] 规则版本已确认（原版 / 新版 / 修订版 / 是否含扩展；默认只做基础版，扩展不纳入除非用户指定）
- [ ] **Setup**：2/3/4 人各自人数变体（起始资源 / 手牌 / 板块 / 标记 / 随机抽选与摆放 / 先手 / 公共区与个人区初始状态 / 未使用或移出的牌）逐项核对
- [ ] **全部卡牌 / 板块 / 建筑 / 角色 / 动物 / 科技 / 目标**：逐张逐条列出（ID、数量、费用、功能 / 效果 / 技能 / 触发时机 / 计分 / 限制 / 是否可重复），卡面文字逐字核对，未合并同类卡、未简化、未做「平衡性调整」
- [ ] **栖息地 / 放置 / 触发等卡面要求逐张与官方一致**（如 `habitat_core`《自然和弦》动物卡：地形类型、相邻 / 位置条件、上限等，一张不漏、一项不错）
- [ ] **细节规则与例外**：回合流程与各阶段时机、行动顺序、资源 / 储存上限、强制与可选效果、替换 / 补偿、平局规则、非法操作、触发结算顺序
- [ ] **游戏结束条件与终局计分 / 排名**：触发条件、触发时机（是否打完当前轮）、终局计分项、额外加分 / 扣分、平局判定
- [ ] **数值表**：计分表、价格表、人数变体表、奖励表逐项抄录并与官方总数核算
- [ ] **追踪表 `O*`**：每条官方条款 → 裁决 `R*`（仅歧义点）/ 数据常量 / 边界用例编号 / 单测名 / 原型实现落点；未明确点标「待用户确认」，无臆测
- [ ] **完整性自检**：官方规则书目录与卡牌清单逐项有落点；卡牌张数 = 核对表行数 = 数据附录行数 = 校验摘要总数；官方 FAQ / 勘误逐条已确认
- [ ] Gate 4：原型本地引擎按官方规则忠实实现（setup / 每张卡牌效果 / 细节规则 / 结束条件），`Proto.simulate` 覆盖全部卡牌 / 效果 / 结束条件至少各触发一次；如确有演示简化，已逐条列「与官方规则的简化差异」并经用户确认（默认零简化）
- [ ] Gate 5：每张卡牌 / 每个效果 / 每个结束条件至少 1 条单测；`O*` 逐条有单测落点
- [ ] Gate 8：`O*` 追踪表复核无遗漏（数据 / 引擎 / 单测 / 原型均有落点）

## 0.1 喵喵主题严格还原检查表（Gate 5 起强制，硬规则 4）

**基线**：Gate 4 用户最终通过的 `docs/design/<game>/prototype/index.html`（连同 `styles.css` / `art.js` / `app.js` / `data.js` 与 `screenshots/`）是默认主题「喵喵甜品屋」（`cat_patisserie`）界面的唯一事实来源；通过后即冻结只读，修改必须回写修订并重新通过 Gate 4。

- [ ] Gate 4 通过后已记录原型基线（日期 + 5 文件校验和/版本标记），此后 `git diff` 未私自修改原型
- [ ] Gate 5：`PlayerView` / `Hints` / 事件流覆盖原型界面展示的全部字段（原型里的每个数字/状态/列表项都拿得到），未以「界面用不到」删减
- [ ] Gate 6：喵喵主题 pack 的 `vocabulary` / `vocabulary.ui` / `tokens.color`（含 `tokens.color.ui` 界面调色板）/ `assets` 逐项派生自 Gate 4 最终原型；原型 `styles.css` 每个色值有对应 ui token（`--g-ui-*`），`theme-check.ts` 校验根语义键齐全；原型 `art.js` 每个图标/插画有落点；不换色、不重画、不省略
- [ ] Gate 6：第二主题（如 `classic_grid`）可近似（`sepia` 滤镜等），但未反向影响喵喵主题
- [ ] Gate 7：`art.js` → `art.ts` 原样移植（IIFE 导出，`@ts-nocheck`）
- [ ] Gate 7：`styles.css` → 玩法作用域 CSS 全量转译（`@keyframes` 加前缀、`.raw { display: contents }`、`> svg` → `> .raw > svg`、色值全部转 `var(--g-ui-*)`），零 `#hex`
- [ ] Gate 7：DOM 结构 / 类名 / 页签 / 抽屉 / 弹层 / 弹幕 / 结算 / 规则页 / 默认页签映射 / 动效与原型一致
- [ ] Gate 7：平台必需新增（断线横幅、托管条、返回大厅、终局确认、房间头等）逐条列入「与原型偏差清单」并在 Gate 7 汇报中请用户确认
- [ ] Gate 7：喵喵主题各页面与 Gate 4 原型同视口并排截图 + 像素 diff（差异为 0 或全在已确认偏差清单内）
- [ ] Gate 8：原型一致性走查完成并存档（`shots-gate8/proto-parity/` 等），diff = 0 / 已确认偏差；原型 5 文件冻结校验通过
- [ ] Gate 9：主题规范定稿项与 `docs/README.md` 写明还原一致性结论（对照截图路径、diff 结果、偏差清单、原型基线日期/校验和、`tokens.color.ui` 键数）

## 1. 交付物清单

| 阶段 | 产物 | 路径 | 完成标志 |
| --- | --- | --- | --- |
| A 设计 | 规则与状态机 | `docs/games/<kebab>/rules-and-state-spec.md` | 阶段 / 状态机 / 数据结构 / 算法 / 裁决 / 边界用例齐全 |
| A 设计 | 数据附录 | `docs/games/<kebab>/data-appendix.md` | 全部静态数值 1:1 列出 + 校验摘要 + 守恒核算 |
| A 设计 | UI 线框 | `docs/games/<kebab>/ui-wireframes.md` | 页签 / 抽屉 / 默认页签映射 / 防误触 / 性能 |
| A 设计 | 主题规范 | `docs/design/theme-<skin>.md` | 术语词典、日志模板、Token、资产清单、ThemePack 扩展槽 |
| B 出图 | 概念图 ×3 | `docs/design/<game>/style-board.png`、`game-screen-concept.png`、`board-map-concept.png` | 已缩图审阅、命名统一 |
| B 出图 | 高保真原型 | `docs/design/<game>/prototype/{index.html,styles.css,data.js,art.js,app.js}` + `screenshots/` | 可点完整一局 + 自检通过 + 截图审阅 |
| B 出图 | **Gate 4 用户确认 Gate** | `docs/README.md` 状态行 + 记忆日志 | 用户明确确认原型后才进入 C |
| C 编码 | 规则包 | `packages/games/<kebab>/src/{types,data,engine,index}.ts` + `test/<kebab>.test.ts` | 边界用例逐条落测、`npm run test` 全绿 |
| C 编码 | 主题包 | `themes/<themeId>/packs/<id>.json` + `assets/<id>/` + 生成脚本 | `npm run theme:check` 通过 |
| C 编码 | 玩法界面 | `apps/web/src/games/<kebab>/` + `apps/web/src/games/registry.ts` | 2～4 人整局可玩、换皮零代码 |
| C 编码 | 平台增量（如需） | `packages/shared` 可选字段 / ThemePack 类型扩展 | 向后兼容、旧玩法零改动 |
| D 回填 | 文档与索引 | `docs/README.md`、规则校验摘要、主题定稿项、记忆日志 | 文档地图与状态一致 |

## 2. 设计稿章节清单（阶段 A 收尾逐项打勾）

### rules-and-state-spec.md
- [ ] 范围与设计原则（随机性发生点、信息公开范围）
- [ ] 配件清单、人数变体表、`setup` 编号步骤
- [ ] **官方规则逐条核对表 `O1..On`（setup / 全部卡牌效果 / 细节规则 / 结束条件，带原文摘录与出处）与追踪表（`O*` → 数据 / 边界用例）**
- [ ] 阶段状态机（mermaid `stateDiagram`）+ Step / 阶段速查
- [ ] 各阶段细则 + 公共流程伪代码（`drawXxx(context)`）
- [ ] 数据结构：`State`、`Action`、`Event`、`PlayerView`、`Hints`
- [ ] 关键算法（伪代码 + 复杂度）：最短路 / 可行性 / 估值 / 抽选 / 连通性
- [ ] 托管 AI 策略表（每阶段：做什么、兜底）
- [ ] 规则裁决表 `R1..Rn`（问题 → 裁决 → 依据）
- [ ] 边界用例清单（编号，可直接落成单测，含非法操作不改状态）
- [ ] 平台对接（`meta`、主题槽位、注册表条目）

### data-appendix.md
- [ ] 每类静态数据一张表，只写数值与抽象 ID
- [ ] **每张卡牌 / 每个效果 / 每项设置逐条列出（带官方条款号 `O*`，与官方卡面逐字核对，不合并、不省略）**
- [ ] 文末校验摘要：张数、类型统计、守恒式、编号无重复（总数与官方规则书一致）
- [ ] 与规则文档、UI 文档、主题文档中的数字逐项一致

### ui-wireframes.md
- [ ] 页签与抽屉清单
- [ ] 默认页签映射（phase → tab）与自动抽屉触发条件
- [ ] 信息层级（公开 / 私密）
- [ ] 防误触（破坏性操作二次确认）
- [ ] 性能与资产（大图、SVG 尺寸、滚动与缩放）
- [ ] 适配弹性（375px 竖屏优先、桌面放大）

### theme-<skin>.md
- [ ] 定位与情绪板
- [ ] `vocabulary` 术语词典（含所有 ID → 文案）
- [ ] `logTemplates` 事件 → 模板
- [ ] 设计 Token（色板、字体、圆角、阴影、边框、动效）
- [ ] SVG 资产清单
- [ ] ThemePack 版本扩展槽（只加可选字段）
- [ ] 主题归属（加入哪些主题、默认主题、是否新建主题）与第二套主题规划（如适用）

### A3 数值自洽
- [ ] 每个「总数」都有加法核算式并写入校验摘要
- [ ] 每条裁决 `R*` 在细则里有落点
- [ ] 每条边界用例在数据结构里有对应字段
- [ ] grep 旧数值无残留
- [ ] 平台对接只列可选增量

## 3. 阶段 B 自检清单

- [ ] 3 张概念图尺寸正确、已缩图审阅、无 IP 名称 / emoji / 水印
- [ ] 原型 5 个文件齐全，`index.html` 可在浏览器直接打开
- [ ] `data.js` 由数据附录生成，排版字段有注释
- [ ] `art.js` 全部内联 SVG，无 emoji、无位图
- [ ] `Proto.simulate(n)`：2/3/4 人各 20～30 局全部到 `GAME_OVER`，零异常、零停滞
- [ ] 每步不变量检查通过（唯一性 / 守恒 / 有序 / 上限 / 阶段单调 / 终局条件 / 连通性）
- [ ] 交互入口冒烟：每个动作入口调用一次并断言状态变化
- [ ] 截图审阅：页签 / 抽屉 / 结算 / 规则页齐全，无遮挡、截断、溢出、标签重叠
- [ ] 控制台零报错
- [ ] **官方规则一致性核对**：`O*` 追踪表逐条核对——setup / 每张卡牌效果 / 细节规则 / 结束条件在 `app.js` 有实现且交互入口可触发；`Proto.simulate` 覆盖全部卡牌 / 效果 / 结束条件至少各一次；无未确认简化
- [ ] 默认页签与抽屉只在决策点变化时应用；抽屉可收起；待决定页签有红点
- [ ] 结算遮罩与规则弹层互斥
- [ ] **已向用户汇报并取得明确确认**（确认前未写任何产品代码）
- [ ] 通过后已把原型 5 文件 + `screenshots/` 标记为冻结基线（日期 + 校验和/版本标记），供 Gate 5～9 严格还原与核对

## 4. 阶段 C 编码完成度检查

### 规则包
- [ ] `package.json`：`@boardgame/<kebab>`、`main/types/exports` 指向 `./src/index.ts`、deps 含 `@boardgame/shared` 与 `@boardgame/engine-core`
- [ ] `types.ts`：`State / Action / Event / PlayerView / Config` 与静态数据类型
- [ ] `data.ts`：数据附录逐项抄录 + 常量校验断言
- [ ] `engine.ts`：`meta`（含 `defaultConfig`）、`normalizeConfig`（如需）、`setup`、`getTurnInfo`、`getValidActions`、`applyAction`、`getPlayerView`、`checkGameEnd`、`pickBotAction`
- [ ] `index.ts`：导出插件对象、类型、数据常量、内部函数
- [ ] 规则包无中文、无主题 / 前端 / 服务端依赖、无时间 / 随机 / 定时器 / DOM / 网络
- [ ] 单测：边界用例逐条、裁决 `R*` 各至少 1 条、**官方条款 `O*` 逐条有落点（每张卡牌 / 效果 / 结束条件至少 1 条）**、非法操作不改状态、2/3/4 人整局到结算、视图不泄露隐藏信息
- [ ] 无合并或近似不同卡牌效果；卡牌数据与官方卡面逐字一致

### 接入点
- [ ] `tsconfig.json` `paths` + `include`
- [ ] `vitest.config.ts` `alias`
- [ ] `apps/server/package.json` 依赖
- [ ] `apps/server/src/rooms.ts` `GAME_PLUGINS`
- [ ] `apps/web/src/games/registry.ts` `GAME_SCREENS`
- [ ] `tools/vocab-check.ts` 新玩法词加入 `GAMEPLAY_WORDS`
- [ ] `tools/theme-check.ts` 新增 `gameId` 分组（词表 / `ui` key / `logTemplates` / tokens / assets）
- [ ] `tools/e2e-<kebab>.ts` + 根 `package.json` 的 `e2e:<kebab>`

### 主题包（ThemePack v3）
- [ ] 每个要支持新玩法的主题下都有 `packs/<id>.json`（`gameId` 等于文件名）与 `assets/<id>/`，资产路径以 `assets/<id>/` 开头
- [ ] pack 字段齐全：`gameId`、`vocabulary`、`logTemplates`、`tokens.color` 扩展色、`assets`
- [ ] 喵喵主题 pack 的 `tokens.color.ui` 覆盖原型 `styles.css` 全部色值（根语义键齐全，`theme-check.ts` 校验），界面 CSS 只写 `var(--g-ui-*)` / 别名
- [ ] 喵喵主题 `vocabulary.ui` / `assets` 逐项来自 Gate 4 最终原型（原型 `art.js` 图标/插画/装饰不遗漏、不重画）
- [ ] 该玩法的默认主题 pack 标 `isDefault: true`（每个 gameId 至多一个）；新建主题时 `themes/<themeId>/manifest.json` 为 `schemaVersion: 3`、`themeId` 等于目录名、基础 tokens 与 `preview` 齐全
- [ ] `vocabulary.ui` 覆盖界面全部 `t()` key
- [ ] 资产文件存在且非空，单主题目录总大小 ≤ 8MB
- [ ] 换主题只换 pack 数据、零代码（至少验证一套非默认主题外观）
- [ ] `ART_LOG.md` 记录资产来源与生成方式

### 玩法界面
- [ ] 组件拆分：屏幕 / 版图（如有）/ parts / dialogs / icons / helpers / CSS
- [ ] **喵喵主题 1:1 还原 Gate 4 最终原型**：`art.js` → `art.ts` 原样移植；`styles.css` → 玩法作用域 CSS 全量转译（`.raw{display:contents}`、`> .raw > svg`）；DOM 结构 / 类名 / 文案 / 弹层 / 动效与原型一致
- [ ] 与原型偏差清单（平台必需新增）已逐条列出并经用户确认，未改动原型已有视觉
- [ ] 所有文案走 `useTheme().t()`，无硬编码玩法中文
- [ ] 所有颜色走 `var(--g-*)` 或主题资产，CSS 无 `#hex`
- [ ] 默认页签与自动抽屉只在 `decisionKey` 变化时应用
- [ ] 375px 宽与桌面宽度均可用；版图可缩放拖动
- [ ] 结算界面用主题词表渲染 `RankingEntry.details`
- [ ] 换皮后界面完整跟随（无残留旧皮肤色 / 文案）

### 平台增量（如确有必要）
- [ ] 只加可选字段，旧玩法与旧主题零改动
- [ ] 类型注释写明版本增量原因
- [ ] `gems_core` / `grid_core` 回归全绿

## 5. 回归检查（阶段 C 收尾）

- [ ] `npm run typecheck`
- [ ] `npm run test`
- [ ] `npm run vocab:check`
- [ ] `npm run theme:check`
- [ ] `npm run e2e:server`
- [ ] `npm run e2e:<kebab>`
- [ ] `npm run build`
- [ ] 启动本地服务，无头浏览器：2/3/4 人整局（1 真人 + 托管）、断线重连、超时托管、双皮肤切换、控制台零报错
- [ ] 375px 与桌面截图审阅无遮挡 / 截断 / 溢出
- [ ] **原型一致性走查**：喵喵主题各页签 / 抽屉 / 弹层 / 结算 / 规则页与 Gate 4 最终原型 `index.html` 同视口并排截图 + 像素 diff（diff = 0 或全在已确认偏差清单内），截图与 diff 结果存档
- [ ] 原型 5 文件冻结校验：`git diff` 为空 / 校验和与 Gate 4 基线一致
- [ ] **官方规则追踪表复核**：`O*` 每条在数据 / 引擎 / 单测 / 原型均有落点，无遗漏、无未确认简化或「平衡性调整」
- [ ] `node scripts/check_new_game.mjs --repo <仓库根> --id <id>` 全项 PASS

## 6. 阶段 D 回填检查

- [ ] `docs/README.md` 文档地图与进展记录已更新（含喵喵主题按 Gate 4 最终原型 1:1 还原的核对结论）
- [ ] `docs/games/<kebab>/data-appendix.md` 有「校验摘要」且与实现一致；官方规则逐条核对表 `O*` 与追踪表已归档（官方条款 → 数据 / 引擎 / 单测逐条打勾）
- [ ] `docs/design/theme-<skin>.md` 已把待细化项改为定稿（含还原一致性：对照截图路径、diff 结果、已确认偏差清单、原型基线日期/校验和、`tokens.color.ui` 键数）
- [ ] `docs/07-new-game-onboarding.md` 第 8 节补行、新坑入第 7 节
- [ ] 记忆日志 `.workbuddy-ai/memory/YYYY-MM-DD.md` 已追加

## 7. 常见坑速查

| 坑 | 规避 |
| --- | --- |
| 总数漏扣分区 | 每个总数写加法核算式进校验摘要 |
| 区域抽选不连通 | 随机起点 + 沿邻接生长；单测检查连通分量 |
| bot 把钱全换燃料僵持 | bot 保留建城储备；模拟限制回合数并查不变量 |
| 内联 `<svg>` 无宽高撑爆 | 复用图标显式写 `width/height` |
| 结算遮罩盖住规则弹层 | 两者互斥渲染或提升层级 |
| 手机地图太小 / 标签重叠 | 坐标松弛 + 贪心避让 + 默认缩放约 190% + 滚动拖动 |
| 地图只画色块连线 | 真实地理轮廓 + 每条连接标费用数字 |
| 区域模糊、数字被遮挡 | Voronoi 强对比色块 + 区界 + 费用牌最上层 |
| 强制切页签 / 抽屉不可关 | 只在决策点变化时应用一次；抽屉可收起；红点提示 |
| 文档与原型数据混用 | 排版字段只放 `prototype/data.js` |
| 界面字面色值 / 硬编码文案 | 只用 `var(--g-*)` 与 `t()` |
| 原型色值多又要零 `#hex` | 全部收敛进喵喵主题 pack 的 `tokens.color.ui` → `--g-ui-*`；改造前后截图逐像素 diff = 0 |
| `> svg` 选择器失效 | 包裹层 `.raw { display: contents }`，选择器改写为 `> .raw > svg` |
| 走查服务留僵尸进程 | `taskkill /PID <pid> /T /F` 杀进程树，起服前查端口 |
| 绝对定位角标冲突 | 改为名称行内胶囊；详情胶囊 `align-self: flex-start` |
| 刷新对局回大厅 | 平台既有设计：记 6 位房号在大厅重新加入恢复对局 |
| CDP `setOffline` 不触发重连 | `addInitScript` 包装 `WebSocket` 并主动 `ws.close()` |
| `ui` key 与 `t()` 不一致 | grep `t('` 回填 `theme-check.ts` 与 manifest |
| 凭记忆 / 开源简化版写规则 | 官方规则书原文逐条核对（setup / 卡牌效果 / 细节规则 / 结束条件），建 `O*` 追踪表，不确定标「待用户确认」 |
| 卡牌效果被合并 / 简化 / 「平衡」 | 逐张列出 + 逐张单测 + 原型逐张触发（如动物卡栖息地要求逐张一致），不得近似 |
| 规则包用 `Math.random()` / `Date.now()` | 只用注入 `rng`，由 `rngSeed` 派生 |
