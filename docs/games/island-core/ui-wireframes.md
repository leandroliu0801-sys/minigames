# island_core 界面线框与交互（ui-wireframes）

> 原型入口：`docs/design/island-harbor/prototype/index.html`；本文档是界面结构的唯一事实来源。
> 配套：[规则与状态机](./rules-and-state-spec.md) · [数据附录](./data-appendix.md) · [主题规范](../../design/theme-island.md)。
> 目标：**2～4 人**对局，竖屏手机（375×812 基准）上把 11 个阶段（含 2 人局多次选角）装进「**顶栏 + 4 个页签 + 庄园主屏（12 格农田 + 12 格小镇）+ 9 个阶段抽屉 + 5 个通用弹层 + 结算遮罩 + 行动播报弹幕层**」。所有文案与图形来自主题包（`vocabulary.*` / `assets.*`），组件不硬编码玩法词汇与 ID 文本。
> 视觉基线：`docs/design/island-harbor/game-screen-concept.png`（水彩纸雕，奶油圆角外框 + 点纹暖底 + 大图标）。**v7 起主屏文字全部真实可读**：4 张页签 = 图标 + 真实页签名（猫猫 / 庄园 / 店铺 / 甜品），底部行动条主 / 次按钮显示真实文案，两侧圆钮下带小字「玩法速览」「对局记录」；仅顶栏轮次徽章、小旗、奶油星等装饰位仍为奶油占位条（真实文案在 `title` / `aria-label`）；倒计时在 `.timer` 胶囊内以 `.timer-tx` 可见显示（`m:ss`，≤10s 加 `.warn`），顶栏左上新增 `.tb-exit[data-exit]` 退出按钮，顶栏右上新增 `.tb-chat[data-chat]` 聊天入口按钮（打开平台聊天抽屉）。
> 行动播报：**每当有玩家（真人或托管）完成一次行动，屏幕上方立即飘出一条弹幕**（行动者猫头 + 行动文案，如「你 选了拓荒猫，拿走 0 枚奶油币」「橘猫厨师 拿下奶油玉米田（明牌田）」）；托管下一手会等当前弹幕播完再行动，所以每次行动都看得清、不再「突然又轮到谁」。

> **Gate 7 界面修订（2026-12-22 晚，实现唯一事实以 `apps/web/src/games/island-core/ui/` 为准）**：① **建筑三类色标**：23 种建筑分 `production`（生产铺，6）/ `small_violet`（小型公共铺，12）/ `large_violet`（大型公共铺，5，占 2 格），色标变量 `--cat-c / --cat-s` 取 `--g-success / --g-primary / --g-warning`（`color-mix` 浅底）；城市页图例 `.isl-catlegend`（三个 `.isl-catpill` 色标 + `game.bldLegend`：生产铺 / 小型公共铺 / 大型公共铺（占 2 格）；「公共铺」= 小型 + 大型公共铺（共 17 种，议事厅按此加分））、库存卡顶部分类色条 + 分类小徽章 `.isl-bldcat-pill`（生产 / 小公共 / 大公共）、小镇格 `.isl-town[data-town][data-cat]` 底部色条、铺子详情分类胶囊；建造抽屉卡与已选详情同样带分类标与 `data-cat`。② **私港（小码头）装货状态**：引擎 `CaptainState` 新增展示字段 `wharfCargo[playerId] = { good, count, vp }`（不改规则）；货物页在拥有 `bld_wharf` 时显示「小码头」（经典：码头）标题 + `game.wharfOnce`「本阶段 1 次」与状态栏 `.isl-wharfslot[data-wharf=loaded|ready|idle|off]`（本阶段已装：`goods.wharfLoaded`，带货物图标 / 份数 / 声望；船长阶段未用：`goods.wharfReady`；未驻守：`goods.wharfUnstaffed`；非船长阶段：`goods.wharfIdle`；已用但无装货记录：`goods.wharfUsed`），玩家档案与船长抽屉（紧凑版）同步显示；同时改写 `bld_wharf` 说明（装完即结算、不在码头留存）。③ **剩余帮工补给条**：主区顶部 `SupplyBar`（`[data-supplybar]`，三枚 chip `[data-sup="colonists|ship|vp"]`：帮工储备 / 帮工船 / 奶油星池；储备 ≤ 2×人数 或 星池 ≤ 10 加 `.low` 描边；`endTriggered` 时追加 `.isl-endflag[data-endflag]`「终局已触发 · 本圈结束后结算」）。④ **终局触发确认**：`endRisks(g, me, action)` 按引擎口径判断本次动作是否将触发 `city12`（建造占满第 12 格）/ `vp_pool`（装货或私港用尽声望池）/ `colonists`（市长安置为最后一位且供给 < need）；建造 / 船长卡带 `.isl-endtag[data-endtag]`「⚠ 触发终局」角标、抽屉内警告 `.isl-endwarn[data-endwarn="city12|vp_pool|colonists"]`、只剩 1 格时建造抽屉加 `game.oneSpaceHint`（占 2 格的大型公共铺在 11 格时本就不在可建列表）；点主按钮先弹 `EndConfirm`（`.isl-confirm-backdrop[data-confirm="end"]`，`role="alertdialog"`：标题 `confirm.endTitle`「这一步会触发终局结算」、风险列表（`confirm.endCity / endVp / endColonists`）、说明 `confirm.endNote`、按钮 `[data-confirm-cancel]`「再想想」/ `[data-confirm-go]`「继续 · 触发结算」），确认后才提交动作；引擎本身仍是「先记 `endTriggered`、圈末结算」，故弹层说明写「本圈仍会正常走完，圈末立即结算并公布排名」。同时改写 `bld_city_hall` 说明（公共铺 = 小型 + 大型公共铺，共 17 种、全部非生产，含自身与未占用也计；6 种生产铺不计；小生产每座 +1 / 大生产每座 +2 属公会大厅）。

> **Gate 7 落地实现差异（2026-12-22，实现唯一事实以 `apps/web/src/games/island-core/ui/` 为准）**：① 弹幕层为玩法界面内的 `.danmaku-layer`（`position:absolute; inset:0`，三条泳道 `top = 150 / 196 / 242`，即页签栏下方；每条 `.danmaku.pseat-N[.dm-kind]` = `.dm-av`（`Art.catFace(seat, 24)`）+ `.dm-tx`，座位色边框取 `--pc`，`pointer-events:none` 不拦截点击；WAAPI 四关键帧「右入 → 居中停留 → 左出」，时长 `clamp(850 + 字数×70, 1500, 2700)ms`，相邻弹幕间隔 150ms，仅 `kind:'pass'` 带 `.dm-pass`）；② 结算页按钮 `result.back` 文案为「**返回大厅**」，点击由平台离开对局回大厅（「再来一局」留在同桌重开），不再回房间；③ 大厅区块标题 `lobby.section`、玩法速览弹层（平台 `RulesSheet` 读 `game.rules.title` / `game.rules.body`）、房间等待 `room.waiting`、离开确认 `game.exit.*` 均由主题包 ui key 提供，`lobby.meta` 为字面量（平台不替换 `{n}`）；卡池 / 对手条 / 跨主题卡片标题取 `theme.gameTitles[gameId]` 与 pack `brand.tagline`；④ 对局根节点 `.isl-screen` 带 `data-phase / data-you / data-round / data-skin` 供走查定位；⑤ 其余 4 页签、9 个阶段抽屉、5 个只读弹层、结算 10 项明细与上文一致。

> **Gate 7 界面还原（2026-12-22 深夜，v9，实现唯一事实以 `apps/web/src/games/island-core/ui/` 为准）**：真实界面已按原型 `docs/design/island-harbor/prototype/index.html` **逐块还原**（此前 Gate 7 修订期真实界面仍是简化版，与原型不一致）。① **图形库**：新增 `ui/art.ts`（由原型 `art.js` 原样移植，IIFE 导出 `Art`：`logo / mascot / icon / tabIcon / roleIcon / catFace / tileIcon / buildingIcon / goodIcon / shipIcon / miscIcon / deco / townIcon / badgeStar / badgeFlower / flagMini / islandScene / handArt`，全部内联 SVG 渐变 id 自增）；原型不存在的 `warn` 图标由 `parts.tsx` 的 `WarnIcon` 手写同画风三角警示补齐；旧 `ui/icons.tsx` 不再被引用。② **样式**：`ui/island.css` 由原型 `styles.css` 全量转译（选择器统一收拢到 `.isl-screen` 作用域、`@keyframes` 改名 `isl-*`、`.raw{display:contents}` 包裹内联 SVG 以保留 `> svg` 子选择器）；**全部 333 个原型色值（33 个根语义色 + 300 个纸雕水彩色族 `paper-01 / rose-03 / …`）进入两主题 `packs/island_core.json` 的 `tokens.color.ui`，由 `tokenToCssVars` 产出 `--g-ui-*`**，`.isl-screen` 内 `--ink / --cream / --pink / …` 别名指向 `var(--g-ui-*)`；`classic_grid` 仍以 `[data-skin="classic_grid"] { filter: sepia(.5) saturate(.72) brightness(1.02) contrast(.97) }` 模拟羊皮纸调色（与主题预览一致）；`vocab:check` 保持零 `#hex`。③ **DOM 结构**：`header.topbar`（`.tb-left` 星徽 + 轮次胶囊 + `.tb-mascot` 58px 居中 + `.tb-right` 倒计时 + 花徽）、`nav.tabs > button.tab(.on)`（`Art.tabIcon(34)` + `.tab-tx` + `.reddot`）、`main.main-area#mainArea`（供给条 + 对手条 `.opp-strip > button.opp-card.pseat-N(.acting)` + 页签面板）、`footer.dock`（`.actionbar` 左齿轮 `.ab-side.gear` + 主次按钮 `Art.icon('shipMini',23)` / `Art.icon('cup',19)` + 右漩涡 `.ab-side.swirl`，两侧 `.ab-cap` 小字）、`.flash-toast`、`.danmaku-layer`、`div.mask > section.sheet.drawer|panel[.tall]`（`.sheet-grip` + 左爪印 + `.sheet-title` + 右爪印 + `.sheet-x` + `.sheet-mascot(56)`，抽屉底栏 `.sheet-foot` = 左齿轮 + `.ab-actions` + 右漩涡）、结算 `.result-overlay`（11 面三角旗 + `.res-ribbon` + 排名行 + 10 项明细）。④ **抽屉 / 弹层**：9 个阶段抽屉与 5 个只读弹层按原型重排（角色卡 `.rcard-grid` 3 列、拓荒 `.pick-grid` 合并同种、市长 `.place-list/.stepper`、建造 `.bcard-list/.sel-detail.sticky`、工匠 `.pick-grid.goods`、商人 `.trade-list`、船长 `.load-list/.ob-ship/.ob-chips/.ob-vp`、仓储 `.wh-row/.wr-row/.store-preview`；规则 `.rules-intro/.rule-row`、日志 `.log-list`、玩家档案 `.pd-head/.pd-stats/.pv-grid`、铺子详情 `.bd-head/.bd-ability`、甜品岛详情 `.island-notes/.pd-tiles/.faceup-row/.opp-list`）；**Gate 7 四项修订（建筑三类色标 / 私港状态栏 / 供给条 + 11 格提示 / 终局确认 `EndConfirm`）全部保留**并按新皮肤重新落位：`.isl-catlegend` + `.isl-catpill` 胶囊、库存卡顶部 4px 分类色条 + `.isl-bldcat-pill`、建造卡名称行内 `.isl-bldcat-pill` / `.isl-endtag`、`.isl-wharfslot[data-wharf]`、`.isl-supplybar/.isl-supbar-chip(.low)/.isl-endflag`、`.isl-endwarn`、`.isl-confirm-backdrop > section.isl-confirm`。⑤ **主按钮口径**：与原型 `Proto.primary()` 一致——抽屉关着时点主按钮先重开当前决策抽屉（`viaDrawer`），抽屉开着才提交；不可用条件 = `disabled || (drawerOpen && !selX)`。⑥ **修订 2（2026-12-23 凌晨，仅恢复缺失控件、不改版式）**：顶栏 `.tb-left` 最左新增 `.tb-exit[data-exit]` 圆形返回钮（风格同 `.tb-badge`），点击打开 `ExitSheet`（`section.sheet[data-sheet="exit"]`：`game.exit.title/body` + 三键 `[data-exit-act="stay|auto|leave"]` → 关闭 / `toggleAuto(true)` / `leaveRoom`）；`.timer` 内倒计时由 `.sr` 改为可见 `.timer-tx`（无 `deadline` 不显示）；烘焙阶段若 `raw > got`（储备先被前序玩家领完）仅在原有 `GOODS_PRODUCED` 播报末尾追加 `log.produceBlocked`（「（{list} 未能产出：储备已被先手领完）」），不新增抽屉内提示块，不移动任何既有元素。⑦ **修订 3（2026-12-23 凌晨）**：恢复顶栏右侧聊天入口 `.tb-chat[data-chat]`（圆形气泡按钮，内联 `Art.icon('chat')`，风格同 `.tb-exit` 圆钮）→ 点击 `openChat` 打开平台聊天抽屉（`p-sheet` 房间聊天）。

---

## 1. 页面结构总览

```text
对局主界面（IslandGameScreen，387×824 手机框 / 内屏 375×812）
├── 顶栏（46px，奶油胶囊）：左 粉圆星标徽章（轮次·阶段）+ 小旗胶囊（绿色/棕色占位条）
│                          中 蓝帽白猫吉祥物（跨在顶栏与页签之间）
│                          右 时钟胶囊（倒计时，≤10s 变红）+ 粉花星徽章（奶油星）+ 聊天圆钮 `.tb-chat[data-chat]`
├── 页签行（4 张奶油大卡：插画 + 真实页签名 猫猫 / 庄园 / 店铺 / 甜品；选中态整卡粉渐变白描边；待决定页签带红点）
├── 主内容区（.main-area）
│   ├── 对手条（.opp-strip，主区顶部常驻；切 4 个页签都在）：其余玩家小卡（头像 + 昵称 + 奶油币 / 庄园格 n/12 / 小镇格 n/12；当前行动者粉边 + 时钟角标；点击 → sheet.player，可看其农田 12 格与小镇 12 格；不含自己）
│   ├── ① 玩家 / 猫猫   tab_players —— 角色卡行（7 张）+ 玩家列表（含自己；每人 12 格庄园 / 12 格小镇 / VP 他人「?」；点任意行 → sheet.player）
│   ├── ② 庄园   tab_island  —— 上半屏海洋岛屿场景 + 12 格农田（4×3，50×46）；下半屏「小镇」12 格紧凑小镇（4×3，48px 高）；整页不滚动；无手牌抽屉 / 行情栏 / 地标条
│   ├── ③ 店铺   tab_city    —— 只放「店铺与工坊 · 店铺库存」：提示条 + 23 种铺子库存卡（剩余座数 / 已拥有粉角标 / 售罄置灰）
│   └── ④ 甜品   tab_goods   —— 最上面是「甜品储备」（5 枚筹码：图标 + 简称 + 数量）→ 我的 5 种甜品 → 橱窗 4 格 → 货船 → 今日行情价格表
├── 底部停靠区（.dock，奶油面板）：仅底部行动条（左 齿轮圆钮 + 小字「玩法速览」· 中 粉/黄两枚大胶囊（真实按钮文案）· 右 漩涡圆钮 + 小字「对局记录」）
├── 行动播报层（.danmaku-layer，叠在手机框内、不拦截点击 pointer-events:none）：弹幕 = 行动者猫头 + 播报文案，右入 → 居中停留 → 左出
├── 底部抽屉层（BottomSheet，单层互斥，自带同款底栏按钮并显示真实文案）
│   ├── drawer.role_select   选角（ROLE_SELECT）
│   ├── drawer.settler       拓荒者：庄园盲抽 / 取板块（SETTLER_HACIENDA / SETTLER_PICK）
│   ├── drawer.mayor_take    市长取殖民者（MAYOR_TAKE）
│   ├── drawer.mayor_place   市长安置编辑器（MAYOR_PLACE）
│   ├── drawer.builder       建造（BUILDER）
│   ├── drawer.craftsman     工匠额外 1 桶（CRAFTSMAN）
│   ├── drawer.trader        卖货（TRADER）
│   ├── drawer.captain       装货 / 私港（CAPTAIN）
│   └── drawer.captain_store 船长阶段末仓储（CAPTAIN_STORE）
├── 通用弹层：sheet.rules（规则速览）· sheet.log（对局记录）· sheet.player（玩家详情）
│             · sheet.building（铺子详情）· sheet.island（甜品岛详情）
└── 结算遮罩（GAME_OVER）：全屏，排名 + 明细（details）+ 终局原因 + 再来一局 / 返回房间
```

> 注：面板里「小镇」是从原 tab_city 挪来的我的 12 格小镇；tab_city 词表文案 `tab.city` 在《喵喵庄园》改为「店铺」（页签名），《新大陆总督》对应「城市」。

> 对手条与其它玩法（`gems_core` / `habitat_core` 的 `.opp-strip` 横排小卡）同一交互：常驻主区顶部、4 个页签切换时都在；只显示公开信息（奶油币、庄园格、小镇格；奶油星对他人保密，点开 `sheet.player` 显示「?」）。点击任意对手小卡进入 `sheet.player`：除 8 项统计外，以两块 12 格（4×3）网格展示该玩家现有的**农田**（田种、是否已派帮工）与**小镇**（已建铺子含主题图标/短名/帮工小猫头/印刷星，大型铺跨 2 格；未占格为虚线空槽）。

**主界面线框（375×812；庄园页 = 12 格农田 + 12 格小镇）**

```text
┌──────────────────────────────────────────┐
│ (★)  ⚑ ●▬▬      ▲蓝帽猫▲      🕐 1:59 (✿) [💬] │  顶栏：轮次徽章+小旗胶囊 / 吉祥物 / 倒计时+星徽+聊天入口
├──────────────────────────────────────────┤
│ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐          │  4 张奶油页签大卡（插画 + 真实页签名）
│ │猫猫 │ │庄园 │ │店铺 │ │甜品 │          │  选中态：整卡粉渐变 + 白描边 + 投影；待决定页签右上红点
│ └─────┘ └─────┘ └─────┘ └─────┘          │
├──────────────────────────────────────────┤
│ [猫] 橘猫厨师  🪙2 · 1/12 · 0/12  [猫] 布丁店长 … │  对手条（其余玩家小卡，4 页签常驻；当前行动者粉边；点击看其农田/小镇）
│ ┌──────────────────────────────────────┐ │
│ │ ☁   （弹幕从右上滑入，居中停留）  ☀   │ │  ⑦ 行动播报弹幕（每次行动一条；托管等播完再动）
│ │        🌴   ┌──┐┌──┐┌──┐┌──┐   🌴    │ │  庄园页上半屏：12 格水彩农田 4×3（50×46，图标 36px）
│ │             │猫││猫││猫││猫│         │ │  仅当该田块真的有帮工时，下沿才画小猫头（＝这只小猫在这块地工作）；无帮工不画；空位虚线空槽
│ │             └──┘└──┘└──┘└──┘         │ │  点场景打开甜品岛详情
│ │             ┌──┐┌──┐┌──┐┌──┐         │ │
│ │             │猫││猫││猫││猫│         │ │
│ │             └──┘└──┘└──┘└──┘         │ │
│ │             ┌──┐┌──┐┌──┐┌──┐         │ │
│ │             │猫││猫││猫││猫│         │ │
│ │             └──┘└──┘└──┘└──┘         │ │
│ │  ⛵货船      ═木码头═       帆船      │ │
│ └──────────────────────────────────────┘ │
│ ● 小镇          小镇格 0/12 · 空小镇格 12 │  庄园页下半屏：我的 12 格小镇（4×3 紧凑，48px 高）
│ ┌──┐┌──┐┌──┐┌──┐ ┌──┐┌──┐┌──┐┌──┐ ┌──┐┌──┐┌──┐┌──┐ │  已建铺子：图标 + 印刷星 + 短名 + 帮工小猫头（未占圈为空心圈；大型跨 2 格）；空位虚线槽
├──────────────────────────────────────────┤
│ (⚙)   [ 取所选板块 ]  [ 放弃取牌 ]   (🌀) │  底部行动条：齿轮「玩法速览」· 粉主按钮 · 黄次按钮 · 漩涡「对局记录」
│ 玩法速览                              对局记录 │  按钮文字真实可读（溢出省略）；非本人回合显示「等待 {玩家}」
└──────────────────────────────────────────┘
   └─ 阶段抽屉（BottomSheet，最高 88%，可 ✕/暗幕收起）叠在停靠区之上，底栏为同款按钮 + 真实文案
```

- **真实文字（v7）**：4 张页签显示真实页签名（`.tab-tx`，10px）；底部行动条主 / 次按钮显示真实文案（`.btn-tx`，11px，椭圆省略），两侧圆钮下带小字（`.ab-cap`：「玩法速览」「对局记录」）；对手条（`.opp-strip`）显示真实文字。仅顶栏轮次徽章、小旗、倒计时、奶油星、玩家列表金币等「装饰位」仍用奶油占位条（`.ph`，真实文案在 `title` / `aria-label`）。
- **庄园页（tab2）去繁**：底部 3 张手牌大卡（原 193px 高）、右侧行情栏与小镇地标横条已移除——12 格农田（4×3，每格 50×46px，图标 36px）居中叠在横幅海岛场景上，其下紧接「小镇」12 格紧凑网格；**农田只有真的有帮工（`staffed > 0`）的田块才在下沿画小猫头（`Art.mascot(22)`，代表这只小猫在这块地工作），没派帮工的田不画小猫、也不再有右上角角标；小镇里已放的帮工画座位色小猫头（`Art.catFace(seat, 14)`），不再画实心粉点，未占的圈仍是空心圈**；整页不滚动（主区 627px = opp 50 + 场景 367 + 小镇 186 + 间距），行情看第 4 页签（`tab_goods`）、铺子库存看第 3 页签（`tab_city`）。
- **店铺页（tab3）只放库存**：标题「店铺与工坊 · 店铺库存 n/23」+ 提示条（点任意铺子看能力与造价；你的 12 格小镇已移到「庄园」页；粉角标＝你已拥有 · 灰色＝售罄）+ 23 张库存卡（6 行，不滚动）。
- **甜品页（tab4）储备置顶**：第一块就是 `secHead('甜品储备')` + 5 枚筹码（图标 + 简称 + 数量），其后依次为我的 5 种甜品（带奶油币 / 奶油星）、橱窗 4 格、货船、今日行情价格表。
- **底部行动条**左为规则速览入口（齿轮 + 小字），右为对局记录入口（漩涡 + 小字）；中间主按钮（粉）与次按钮（黄）随 `phase` 变化（见 §2.3），按钮带图标 + 真实文案。抽屉打开时由抽屉底栏 `.sheet-foot` 承载同一套按钮。
- **非本人回合**：底部行动条两枚胶囊均为 disabled；主按钮显示「等待 {玩家}」，次按钮显示当前阶段名；不渲染可点操作；全部页签可自由浏览（信息全公开，唯 VP 隐藏）。
- **抽屉可收起，决定不丢**：所有阶段抽屉可点 ✕ 或暗幕收起；决定保留在引擎状态；底部主按钮或切回该阶段的默认页签可重新打开；待决定页签显示红点。
- **抽屉互斥**：同一时刻只开一个抽屉/弹层；点玩家行、对手条小卡、岛屿场景或岛屿详情里的对手行会以 `sheet.player`（含该玩家农田 12 格与小镇 12 格）/ `sheet.island` 替换当前抽屉，关闭后回到无抽屉状态，底部主按钮可继续原决定。
- **选中态（v7 加强）**：所有「先选再确认」的抽屉里，选中项统一为 2.4～3px 粉边（`#DE4F7B`）+ 粉渐变 + 外发光 + 角标「已选」（`.pick-check` / `.sel-tag`）；选田抽屉（`SETTLER_PICK`）另有上浮 3px · 放大 1.03 · 其余可选卡透明度降到 .58 · 提示条整条变粉显示「已选：{田} · 点下方粉色「取所选板块」确认，或再点其他田更换」；同种明牌合并为一张卡并在右上角标 `×N`，保证同一时刻只有 1 张卡高亮。
- **抽屉滚动与吸底已选（v8）**：所有抽屉的 `.sheet-body` 是滚动区（`overflow-y:auto; overscroll-behavior:contain`；滚动条 6px 可见；触屏原生滑动，桌面支持滚轮与**按住拖动**——`initSheetDrag()` 在 `#phone` 上代理 `pointerdown/move/up`，位移 ≥5px 进入 `.dragging` 拖滚，拖完 240ms 内拦截 `click`，不会误选卡片）。**同一 overlay + 同一 `decisionKey` 内重绘（如点选铺子 / 选田）保留 `scrollTop`**（`render()` 里以 `prevOverlaySig` / `prevSheetScroll` 恢复），列表不会跳回顶部；切抽屉 / 新决策点 / 关闭时自然归零。建造抽屉在可建 > 6 间时顶部显示 `scroll-hint`「共 {n} 间可建 · 上下滑动查看」；选中后底部有**吸底** `.sel-detail.sticky`（`position:sticky; bottom:-12px`，始终可见）：标题「已选：{铺子}」+ 造价 `coin`、`game.costBreak` 拆分、容量 / 印刷星 / 小镇格、能力说明；未选中时底部是 `game.buildHint` 说明。

---

## 2. 页签与抽屉清单

### 2.1 页签

| 页签 ID | 文案 key | 内容 | 可见性 |
| --- | --- | --- | --- |
| `tab_players` | `tab.players` | 角色卡行（7 张 `roles`：在玩/不在玩降饱和 + 锁标（3 人局的淘金猫带 `game.roleOffDesc` 提示，点击也弹 `game.roleOffToast` 说明）、卡上 `doubloons`、`selectedBy` 徽章；`ROLE_SELECT` 时轮到自己可点开选角抽屉）+ 我的配额 `picksThisRound[youId]/roleQuota` + 玩家列表（每人：昵称/总督徽章/当前活跃高亮/金币/VP（他人 `?`）/`islandFilled` 12 格/`citySpacesUsed` 12 格/`totalColonists`/货桶总数） | 公开（VP 仅本人见数字） |
| `tab_island` | `tab.island` | **庄园页 = 上半屏 12 格农田 + 下半屏 12 格小镇**：海洋岛屿横幅场景（`.island-panel.solo`，`.scene-art` 内 `Art.islandScene()` 300×280 横幅 `preserveAspectRatio="xMidYMid slice"` 铺满）+ **12 格水彩农田（4×3，`ISLAND_SPACES = 12`；每格 50×46px、图标 36px；`island.plantations` 5 种 + `island.quarries` 按序填充；**仅当田块上真的有帮工（`staffed > 0`）才在下沿画小猫头 `Art.mascot(22)`＝这只小猫在这块地工作，未派帮工的田不画小猫、无右上角角标**；空位虚线空槽）**；其下 `secHead('小镇')`（pill：小镇格 n/12 · 空小镇格 m）+ **12 格紧凑小镇（4×3，48px 高，与玩家详情同构：已建铺子按建成顺序占格、大型铺跨 2 格，显示图标 / 印刷星 / 短名 / **帮工小猫头 `Art.catFace(seat, 13)`**（未占圈仍为空心 `.ccol`，不再实心粉点）；空位虚线槽）**，点铺子 → `sheet.building`。整页不滚动，**无手牌抽屉 / 行情栏 / 地标条**（行情看 `tab_goods`、铺子库存看 `tab_city`）。点场景打开 `sheet.island`（全部田块与帮工、`faceup`、牌堆 / 弃牌 / 采石场堆 / 殖民者船 / 储备 / 星池、对手摘要）。 | 公开 |
| `tab_city` | `tab.city` | **只放「店铺与工坊 · 店铺库存」**：`secHead(vocabulary.terms.building + ' · ' + vocabulary.terms.stock)`（pill：有库存种类数 / 23）+ 提示条（`game.stockHint` + `game.stockLegend`：点任意铺子看能力与造价；你的 12 格小镇已移到「庄园」页；粉角标＝你已拥有 · 灰色＝售罄）+ 建筑库存 `buildingSupply` 23 种库存卡（图标 / 短名 / 剩余座数 `×N` 或「售罄」/ 已拥有粉角标；点任意卡 → `sheet.building`）。**不含**我的 12 格小镇（已挪到 `tab_island`）。整页不滚动。 | 公开 |
| `tab_goods` | `tab.goods` | **最上面是 `secHead('甜品储备')` + 5 枚储备筹码**（`.supply-chips .sup-chip`：图标 + 简称 + 数量 `goodsSupply`）→ 我的货物 5 种桶数 `goods`（标题带奶油币 / 奶油星 pill）；贸易站 `tradingHouse`（0..4 格，可重复，满 4 标记）；货船 `ships`（每艘：容量条 `count/capacity`、`kind` 图标、满船标记）；价格表（`GOOD_PRICE` 基价 + 我当前卖价预览：选角者 / 市场加成） | 公开 |
| （无页签）`result` | `sheet.result` | `GAME_OVER` 结算遮罩，覆盖全屏（见 §9） | 公开（全员 VP 解禁） |

> 页签红点：`hints.canAct === true` 且该阶段默认页签 = 本页签且抽屉当前关闭时显示。

### 2.2 抽屉 / 弹层

| 抽屉 / 弹层 | 文案 key | 触发 | 是否可关闭 | 确认方式 |
| --- | --- | --- | --- | --- |
| 选角抽屉 | `drawer.role_select` | `ROLE_SELECT` 且轮到自己（自动，或点主按钮/角色卡行） | 是 | 点选角色卡 → 主按钮「选择这份职业 +{N}」提交 `SELECT_ROLE`；不可撤，按钮需显示卡上金币 `doubloonsTaken`。**不在场的职业**（原版规则 3 人局不使用淘金猫）降饱和 + 锁标，**不禁用点击**：卡面说明改为 `game.roleOffDesc`「3 人局按原版规则不使用；2 人 / 4 人局可选」，抽屉顶部追加警示 pill `game.roleOffPill`「3 人局不用：淘金猫」，点它弹 `game.roleOffToast`「3 人局不用淘金猫 · 开 2 人 / 4 人局可选」（不改变已选）；2 人 / 4 人局淘金猫正常可选 |
| 拓荒者抽屉 | `drawer.settler` | `SETTLER_HACIENDA` / `SETTLER_PICK` 且轮到自己（自动） | 是 | 庄园步：点主按钮即提交 `SETTLER_HACIENDA{draw:true/false}`；取牌步：先点 1 张明牌田 / 矿场（同种明牌合并为一张卡，右上 `×N`；选中卡 3px 粉边 + 「已选」角标 + 浮起放大，其余变淡，提示条变粉显示「已选：{田}」）→ 再点主按钮「取所选板块」提交 `SETTLER_PICK{tile}`；「放弃取牌」二次确认 → `{tile:null}` |
| 市长取船抽屉 | `drawer.mayor_take` | `MAYOR_TAKE` 且轮到自己（自动） | 是 | 点「取 1 名」→ `MAYOR_TAKE{take:true}`；「放弃」二次确认 → `{take:false}` |
| 市长安置抽屉 | `drawer.mayor_place` | `MAYOR_PLACE` 且轮到自己（自动） | 是 | 本地编辑分配（圈位步进器 + 「按建议分配」）→ 主按钮「确认安置」提交 `MAYOR_PLACE`；实时校验总数 = `mustPlace` |
| 建造抽屉 | `drawer.builder` | `BUILDER` 且轮到自己（自动） | 是 | `buildable` 长列表可上下滑动（滚轮 / 按住拖动；>6 间时顶部 `scroll-hint`「共 {n} 间可建 · 上下滑动查看」）；点选一项 → 带「已选」角标，**保留滚动位置不跳回顶部**，底部**吸底** `.sel-detail.sticky` 显示 `game.buildPicked`「已选：{铺子}」+ `game.costBreak` 造价拆分（最终 `cost` 与各项折扣）+ 容量 / 印刷星 / 小镇格 + 能力；主按钮变「盖这间铺子」提交 `BUILDER_BUILD`；次按钮「放弃建造」二次确认 → `BUILDER_PASS` |
| 工匠抽屉 | `drawer.craftsman` | `CRAFTSMAN`（选角者，自动） | 是 | 点选 `privilegeOptions` 之一 → `CRAFTSMAN_EXTRA{good}`；「不领取」二次确认 → `{good:null}` |
| 商人抽屉 | `drawer.trader` | `TRADER` 且轮到自己（自动） | 是 | 点选 `sellable` 项（显示 `price` 分解）→ `TRADER_SELL{good}`；「放弃卖出」二次确认 → `{good:null}` |
| 船长装货抽屉 | `drawer.captain` | `CAPTAIN` 且轮到自己（自动） | 是 | 点选 `loads` 项之一 → `CAPTAIN_LOAD{good,shipIndex}` 或 `CAPTAIN_WHARF{good}`；**无放弃**，必须选一项；私港项显示「本阶段 1 次」 |
| 船长仓储抽屉 | `drawer.captain_store` | `CAPTAIN_STORE` 且轮到自己（自动） | 是 | 勾选整种保留（≤ `warehouseSlots` 种）+ 可选风车 1 桶（`windroseGood`）；「按建议保留」填入 `suggestedStore`；主按钮「确认仓储」提交 `CAPTAIN_STORE` |
| 规则速览 | `sheet.rules` | 底部行动条左齿轮（含抽屉底栏） / 结算页 | 是 | 只读；与结算遮罩互斥 |
| 对局记录 | `sheet.log` | 底部行动条右漩涡（含抽屉底栏） | 是 | 只读；最近 40 条事件（主题 `logTemplates` 渲染） |
| 玩家详情 | `sheet.player` | 点对手条小卡 / 玩家条目 / 岛屿详情内对手行 | 是 | 只读：档案 + 8 项统计（金币、VP 他人 `?`、岛格/城格、殖民者、休息角、货物、铺子数）+ **甜品栏（`.pv-goods`：按 `GOOD_IDS` 逐种列出该玩家持有的具体甜品 `.held-chip.good-*` = 图标 + 全名 + `×数量`；空则显示「无」；规则 R9 货物公开，只有奶油星隐藏）** + **农田 12 格（4×3：田种图标 + 短名 + 有帮工时角标为小猫头 `Art.catFace(seat, 12)`，空位虚线槽）+ 小镇 12 格（4×3：铺子图标 + 短名 + 帮工小猫头 `Art.catFace(seat, 12)` + 印刷星，大型铺跨 2 格，空位虚线槽）** + 职业；用于查看对手现有的农田与小镇 |
| 铺子详情 | `sheet.building` | 点城市建筑 / 库存铺子 / 建造项名称 | 是 | 只读：图标、成本、印刷 VP、容量（圈数）、城市格、能力说明（`vocabulary.buildings[id].desc`） |
| 岛屿详情 | `sheet.island` | 点岛屿场景 | 是 | 只读：休息角/奶油星/奶油币/庄园格 chips、全部田块与帮工数、正面种植园行 `faceup`（含采石场堆 ×N）、牌堆/弃牌/采石场/殖民者船/储备/星池 6 格统计、对手概况（点击进 `sheet.player`） |
| 结算遮罩 | `sheet.result` | `GAME_OVER`（自动且不可关） | 否（仅可切明细折叠/展开） | 「再来一局」「返回房间」仅导航，不改对局状态 |

### 2.3 底部行动条（按 phase）

> 主 / 次按钮均为「图标 + 真实文案」（`.btn-ic` + `.btn-tx`），两侧为齿轮 + 小字「玩法速览」与漩涡 + 小字「对局记录」（`.ab-corner`：`.ab-side` 36×36 圆钮 + `.ab-cap` 9px 小字）。表格中「等待态」列：非本人回合主按钮显示「等待 {玩家}」，次按钮显示当前阶段名。

| `phase` | 主按钮（文案 key） | 次按钮 | 等待态（非本人） |
| --- | --- | --- | --- |
| `ROLE_SELECT` | `action.choose_role`「选择角色」（轮到自己） | — | 「等待 {selectorId} 选角」 |
| `SETTLER_HACIENDA` | `action.hacienda_draw`「盲抽并放上岛」 | `action.skip_hacienda`「不盲抽」 | 「等待 {行动者} 的庄园」 |
| `SETTLER_PICK` | `action.take_tile`「取所选板块」 | `action.pass_pick`「放弃取牌」 | 「等待 {行动者} 选取板块」 |
| `MAYOR_TAKE` | `action.take_colonist`「取 1 名殖民者」 | `action.pass_take`「放弃取船」 | 「等待 {行动者} 取殖民者」 |
| `MAYOR_PLACE` | `action.confirm_place`「确认安置」 | `action.suggest_place`「按建议分配」 | 「等待 {行动者} 安置殖民者」 |
| `BUILDER` | `action.build`「建造」 | `action.pass_build`「放弃建造」 | 「等待 {行动者} 建造」 |
| `CRAFTSMAN` | `action.take_extra`「领取此货」 | `action.skip_extra`「不领取」 | —（仅选角者行动） |
| `TRADER` | `action.sell`「卖出」 | `action.pass_sell`「放弃卖出」 | 「等待 {行动者} 卖货」 |
| `CAPTAIN` | `action.load`「装货」 | —（无放弃） | 「等待 {行动者} 装货」 |
| `CAPTAIN_STORE` | `action.confirm_store`「确认仓储」 | `action.suggest_store`「按建议保留」 | 「等待 {行动者} 仓储」 |
| `GAME_OVER` | —（结算遮罩覆盖，无行动条） | — | — |

### 2.4 行动播报（弹幕播报层）

> 目的：每次有人完成一次行动都明确播报「谁做了什么」，并把托管节奏放慢到「弹幕播完再动」，避免玩家困惑「为什么又该行动了」。

| 项 | 规则 |
| --- | --- |
| 触发 | 真人提交有效行动（`humanAct`）或托管落子（`scheduleBot`）后调用 `announceAction(actorId, action, res)`：把这次行动的**主事件**映射为 1 条弹幕，再附带同一结果里的产出 / 安置 / 橱窗清空 / 满船卸货 / 轮初轮末等事件（每人一条，去重）。 |
| 文案 | 主事件直接复用 `logTemplates`（`formatEvent`）：`ROLE_SELECTED`「{玩家} 选了{职业}，拿走 {n} 枚奶油币」、`TILE_TAKEN`「{玩家} 拿下{田}（{来源}）」、`HACIENDA_TILE`、`COLONIST_TAKEN`、`COLONISTS_PLACED`、`BUILDING_BUILT`、`EXTRA_GOOD_TAKEN`、`GOOD_SOLD`、`GOODS_SHIPPED`、`WHARF_USED`、`GOODS_STORED`、`GOODS_PRODUCED`；轮初 / 轮末用短文案 `announce.round_start`（「第 {round} 轮 · {player} 值日」）/ `announce.round_end`（「第 {round} 轮结束 · {player} 下轮值日」）；放弃 / 跳过类动作用 `announce.pass_*`（`pass_hacienda / pass_pick / pass_take / pass_build / pass_extra / pass_sell`）；无事件兜底 `announce.done`（「{player} 结束行动」）。 |
| 外观 | 手机框内顶部三条泳道（`DM_LANES = 150 / 196 / 242` 相对 `.stage`），胶囊 + 行动者猫头 24px（`.dm-av`）+ 文案（12.5px 圆体 900，#5E4434），边框用座位色 `--pc`；`max-width:356px` 单行省略；放弃类用虚线边框（`.dm-pass`）。层 `.danmaku-layer` 与 `#phone` 等大、`pointer-events:none`、`z-index:90`，**不拦截任何点击**，位于 `#phone` 之外所以不随 `render()` 重绘。 |
| 动画 | 右外 →（16% 时长）居中停留 →（82% 开始）左出；单条时长 `dmDuration = clamp(1500, 850 + 字数×70, 2700) ms`，条间 `DM_GAP = 150ms`；Web Animations API，`onfinish` + 超时兜底。 |
| 托管节奏 | `botWaitMs = max(320, max(0, DM.busyUntil − now) + 60)`（加速自检模式 `_setFast(true)` 时 20ms / 弹幕 30ms）：托管下一步要等当前已入队弹幕全部播完。真人手动操作不受弹幕限制（可连点）。 |
| 清空 | `Proto.newGame / demoResult / demoDrawer` 调 `clearDanmaku()`（清队列、清 DOM、清零 `busyUntil`）；`debugState()` 暴露 `danmaku / dmActive / dmQueue / dmBusyMs / sheetScroll / sheetMax / fast` 供自检。 |

### 2.5 抽屉滚动与吸底已选条（v8）

| 项 | 规则 |
| --- | --- |
| 滚动容器 | 每个抽屉 / 弹层的 `.sheet-body`：`flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch`；6px 可见滚动条（`#E2C6A4`）。`.sheet` 最高 78%（通用）/ 88%（`tall`：选角 / 建造 / 商人 / 船长 / 仓储 / 安置 / 长弹层）。 |
| 滚轮 / 拖动 / 触屏 | 触屏原生滑动；桌面滚轮直接滚 `.sheet-body`；`initSheetDrag()` 在 `#phone` 上代理指针事件实现**按住拖动**滚动（`pointerType !== 'touch'`、位移 ≥5px 才进入 `.dragging`，松手后 240ms 内捕获阶段拦截 `.sheet-body` 内 `click`，避免拖完误选卡片）。 |
| 滚动位置保留 | `render()` 开头读取 `#phone .sheet-body` 的 `scrollTop` 与 `prevOverlaySig = overlaySig()`（`type:id|decisionKey`）；重绘后若 `overlaySig()` 未变且原本 `scrollTop > 0`，把 `scrollTop` 写回新 `.sheet-body`。因此点选铺子 / 田块 / 角色后列表不跳回顶部；换抽屉、关闭或 `decisionKey` 变化（新决策点）时重置为 0。 |
| 建造抽屉的吸底条 | 选中铺子后 `renderBuilderDrawer()` 在列表末尾输出 `.sel-detail.sticky`（`position:sticky; bottom:-12px; z-index:3`，不透明奶油底 + 粉描边 + 上投影），滚到任意位置都贴在可视区底部：标题「已选：{铺子}」（`game.buildPicked`）+ 右侧 `coin` 造价 + `game.costBreak` + 容量 / 印刷星 / 小镇格 pill + 能力说明。未选中时底部为 `game.buildHint` 说明。 |
| 滚动提示 | 可建 > 6 间时列表上方显示 `.scroll-hint`（旋转 90° 的 `chev` 图标 + `game.buildScroll`「共 {n} 间可建 · 上下滑动查看」）。 |
| 自检钩子 | `debugState()` 增 `sheetScroll / sheetMax`；`drive.js` 断言「滚到底点最后一间 → `beforeTop === afterTop`、选中卡仍在视野、吸底条标题 = 已选：最后一间、主按钮 = 盖这间铺子」。 |

---

## 3. 默认页签映射与自动抽屉

| phase / 决策点 | 默认页签 | 自动打开的抽屉 | 说明 |
| --- | --- | --- | --- |
| `ROLE_SELECT`（`activeSeat` 为当前选角者） | `tab_players` | `drawer.role_select`（仅 `youId === activePlayerId`） | 选角指针即 `activeSeat`；非选角者只看玩家/角色卡与提示「等待 {selectorId} 选角」；不在玩的角色卡降饱和并禁用（`err.ROLE_NOT_AVAILABLE`） |
| `SETTLER_HACIENDA` | `tab_island` | `drawer.settler`（庄园步：`hints.settler.canHacienda`） | 抽屉显示「牌堆顶 1 张将立即放上岛」+ 剩余空岛格 `islandFree`；`draw:true` 直接进入 / 跳过进入 `SETTLER_PICK` |
| `SETTLER_PICK` | `tab_island` | `drawer.settler`（取牌步：`hints.settler.pickOptions`） | 候选 = 正面行各卡 + `quarry`（选角者或有被占 `bld_construction_hut` 时才出现）；岛满（`islandFree=0`）时不会成为活跃玩家（引擎自动跳过） |
| `MAYOR_TAKE` | `tab_island` | `drawer.mayor_take` | 显示 `colonistShip` / `colonistSupply` / 我的 `totalColonists`；选角者特权已结算（若有） |
| `MAYOR_PLACE` | `tab_island` | `drawer.mayor_place` | 显示 `hints.mayor`：`totalColonists` / `totalCircles` / `mustPlace` / `emptyCircles`；只列「有圈」的位置：岛屿 12 格、每栋建筑圈（按 `capacity`）、圣胡安 |
| `BUILDER` | `tab_city` | `drawer.builder` | 抽屉列表 = `hints.builder.buildable`（`buildingId / cost / baseCost / quarryDiscount / privilegeDiscount / spaces`）；`freeSpaces` 不足 2 的大型建筑不会出现（`err.NOT_ENOUGH_SPACES`）；无任何可建时不会成为活跃玩家 |
| `CRAFTSMAN` | `tab_goods` | `drawer.craftsman` | 先展示我的本次产出 `hints.craftsman.production`（`raw/got`）与工厂收入事件；`privilegeOptions` 为空时阶段自动结束，不产生决策点 |
| `TRADER` | `tab_goods` | `drawer.trader` | 抽屉列表 = `hints.trader.sellable`（`good / price / basePrice / privileged / marketBonus`）；`tradeHouseFull` 时阶段自动结束；贸易站已有同种但无 `bld_office` → 该货不出现（`err.DUPLICATE_GOOD`） |
| `CAPTAIN` | `tab_goods` | `drawer.captain` | 抽屉列表 = `hints.captain.loads`（`kind:'ship'|'wharf'`、`good`、`shipIndex?`、`count`、`vp`）；`wharfAvailable` 时私港组单列；`loads` 为空不会成为活跃玩家；每人可被多次轮到 |
| `CAPTAIN_STORE` | `tab_goods` | `drawer.captain_store` | `warehouseSlots`（0..3）+ 风车 1 桶；`storeNeeded=true` 才有决策点；全保留可行的玩家不会出现 |
| `GAME_OVER` | —（结算遮罩） | 无（自动覆盖全屏 `sheet.result`） | `activePlayerId === null`；`rankings` 全员可见 |

规则：

- 默认页签与自动抽屉只在进入新决策点（`decisionKey = round | phase | activePlayerId | actionSeq`，与规则 §5 `IslandHints` 配套）变化时应用一次。
- 自动抽屉只在 `youId === activePlayerId` 且 `hints.canAct === true` 时打开；非本人回合不弹抽屉，只切默认页签。
- 玩家手动切页签或收起抽屉后不被强行拉回；决定保留在引擎状态。
- 底部行动条主按钮与对应默认页签（**切回该决策的默认页签时**自动重开抽屉）都可恢复待决定操作。
- 待决定页签显示红点（`hints.canAct && tab === defaultTab(phase)` 且抽屉关闭）。
- 超时/托管：倒计时归零后服务端以 `pickBotAction` 代行，收到下一事件后按新 `decisionKey` 规则处理；托管期间顶部显示「托管中」，不弹抽屉、不可操作。

---

## 4. 抽屉线框要点

### 4.1 `drawer.role_select`（选角）

```text
┌ 选择角色（配额 1/3 · 本圈已选 1/3）      ✕ ┐
│ [拓荒者 ₿2] [市长 ₿0] [建筑师 ₿1] [工匠 ₿0]  │  ← 卡片：图标 + 名 + 卡上金币
│ [商人 ₿3]   [船长 ₿0] [淘金者 ₿1]           │     不在玩的卡降饱和 + 锁
│ 已选：市长（阿澈）· 船长（小满）            │
│ 说明：选中即取走卡上全部金币；本轮不可再选  │
│              [ 选择 商人（+3 金币） ]       │
└──────────────────────────────────────────┘
```

- 点卡仅高亮选中（可改选）；主按钮才提交 `SELECT_ROLE{role}`。
- 卡上金币 = `roles[role].doubloons`；已被选走（`selectedBy !== null`）或不在玩（`inPlay === false`）不可选。
- 自己配额用尽不会轮到（`picksThisRound[youId] >= roleQuota` 时 `selectableRoles` 不含自己）。
- 角色卡说明文案走 `vocabulary.roles[role].desc`（选角者特权 + 行动要点）。

### 4.2 `drawer.settler`（拓荒者）

```text
┌ 拓荒者 · 庄园          岛格 6/12   牌堆 32 ✕ ┐
│ 庄园：可取牌堆顶 1 张并立即放上岛（不选格）    │
│         [ 盲抽并放上岛 ]   [ 不盲抽 ]      │
├──────────────────────────────────────────────┤
│ 拓荒者 · 取板块                     岛格 6/12 │
│ 正面种植园：[玉米][靛蓝][糖][烟草][咖啡]      │
│ 采石场：堆 7  [取采石场]（仅选角者/简陋小屋） │
│                  [ 取所选板块 ] [ 放弃 ]      │
└──────────────────────────────────────────────┘
```

- 庄园步：点卡只选中，主按钮提交；`draw:true` 时引擎自动把牌堆顶放到第一个空岛格（不弹格位选择），结果以 `HACIENDA_TILE` 事件回显并跳到 `SETTLER_PICK`（同一抽屉内容切换）。
- 取牌步：点正面卡或「取采石场」即选中（`.pick-card.sel`：3px 粉边 `#DE4F7B` + 粉渐变 + 外发光 `box-shadow 0 0 0 4px rgba(248,150,180,.45)` + `translateY(-3px) scale(1.03)`），卡角显示「✓ 已选」角标（`.pick-check`），其余可选卡变淡（`.pick-grid.has-sel .pick-card.ok:not(.sel){opacity:.58}`），提示条（`.hint-banner.picked`）整条变粉并替换为 `game.settlerSelected`「已选：{田} · 点下方粉色「取所选板块」确认，或再点其他田更换」；`pickOptions` 之外不可选（disabled）；同种明牌合并为一张卡（右上 `.pick-n` `×N`），同一时刻只会高亮 1 张；放弃需二次确认（`action.pass_pick` → 确认条）。其它抽屉（选角 `.rcard`、建造 `.bcard`、工匠 `.good-pick`、商人 `.trade-card`、船长 `.load-btn`）选中项同样 2.4px 粉边 + `.sel-tag`「✓ 已选」角标。
- 收容所补殖民者（`COLONIST_PLACED{reason:'hospice'}`）由事件回显，客户端不额外操作。

### 4.3 `drawer.mayor_take` / `drawer.mayor_place`（市长）

```text
┌ 市长 · 取殖民者    船 3 · 储备 39 · 我已取 0/1 ✕ ┐
│ 从殖民者船取 1 名放入你的待安置池（稍后统一安置） │
│ 已放弃：无                                     │
│                [ 取 1 名 ]   [ 放弃 ]           │
└─────────────────────────────────────────────────┘

┌ 市长 · 安置殖民者        全部 8 · 圈 10 · 实放 8 ✕ ┐
│ 岛：玉米 ●●○  靛蓝 ●○○  糖 ○○   … 采石场 ●·       │
│ 建筑：[小靛蓝 ●] [大糖厂 ●○○] [市政厅 ○] …        │
│ 圣胡安：0                                       │
│ 分配：岛上 5 / 建筑 3 / 圣胡安 0   （已放 8/8）   │
│        [ 按建议分配 ]   [ 确认安置 ]             │
└─────────────────────────────────────────────────┘
```

- `MAYOR_TAKE`：显示船与储备；放弃者列表来自 `roleState.passed`（公开）；轮到自己时 `take:true/false`。
- `MAYOR_PLACE`：编辑器直接编辑 `MAYOR_PLACE` 的 `plantations/quarries/buildings` 字段（未改动项按建议/引擎默认）；每处 `+/−` 步进器上限 = 该处圈数（岛屿 1、建筑 `capacity(id)`、圣胡安无限）；合计必须等于 `mustPlace` 才可提交，否则主按钮禁用并显示 `err.INVALID_PLACEMENT`。
- 「按建议分配」把 `hints.mayor.suggested` 的分配填回编辑器（可继续手动微调）。
- `totalColonists >= totalCircles` 时引擎自动全填，不产生 `MAYOR_PLACE` 决策点（E15/E16）。

### 4.4 `drawer.builder`（建造）

```text
┌ 建造 · 金币 7 · 空城市格 5 · 选角者 -1 ✕      ┐
│ [小靛蓝 1] [小糖 1] [靛蓝 3] [糖 3] [烟草 4]  │  ← 选中态；成本已含折扣
│ [咖啡 —]  [小市场 1] [庄园 2] [简陋小屋 1] …  │     买不起/无库存：置灰 + 原因图标
│ 选中：糖厂（列 2）  基价 4 − 采石场 1 − 选角者 1 = 2 │
│ 城市格 1 · 印刷 2 分 · 圈 3                     │
│           [ 建造 ]   [ 放弃建造 ]              │
└──────────────────────────────────────────────────┘
```

- 列表只渲染 `hints.builder.buildable`（服务端已按库存/已拥有/城市格/金币过滤）；每项按 `cost` 升序、同价按 `buildingId` 固定顺序。
- 选中项底部显示成本分解：`baseCost − quarryDiscount − privilegeDiscount = cost`（`privilegeDiscount` 仅选角者且 >0 时显示）。
- 建造后若触发 `city12`（`citySpacesUsed === 12`），引擎标 `endTriggered`，顶部横幅提示「城市 12 格已满 · 圈末结束」。
- 放弃需二次确认。

### 4.5 `drawer.craftsman` / `drawer.trader`（货物）

```text
┌ 工匠 · 额外领取 1 桶                   ✕ ┐
│ 本次产出：靛蓝 2、糖 1（储备先到先得）     │
│ 可额外领取：[靛蓝] [糖]                   │
│              [ 领取此货 ]  [ 不领取 ]     │
└──────────────────────────────────────────┘

┌ 商人 · 卖出 1 桶         贸易站 2/4     ✕ ┐
│ [靛蓝 1] [糖 3（基 2 +选角 1）] [玉米 0]   │
│ 选中：糖 3 金币（基价 2 + 市场加成 0 + 选角者 1 = 3） │
│              [ 卖出 ]   [ 放弃卖出 ]      │
└──────────────────────────────────────────┘
```

- 工匠抽屉先显示 `production`（`raw` 产出、`got` 实际入库）；`privilegeOptions` 为候选；「不领取」二次确认。
- 商人抽屉只列 `sellable`（贸易站满 4 或同种无办公处/的货不会出现）；`price = basePrice + privileged + marketBonus` 分解展示；贸易站已有同种但可卖（有被占 `bld_office`）时显示「重复种类」提示。

### 4.6 `drawer.captain` / `drawer.captain_store`（船长）

```text
┌ 船长 · 装货（必选 1 项）     我持 靛蓝2 糖3 ✕ ┐
│ 货船：① 糖 3/4   ② 空 0/5                     │
│ [装 糖→①  2 桶  得 2 VP（港口+1，首装+1）→ 4 VP] │
│ [装 靛蓝→② 2 桶  得 2 VP（首装+1）→ 3 VP]      │
│ 私港（本阶段 1 次）：[靛蓝 2 桶 → 2 VP]         │
└─────────────────────────────────────────────────┘

┌ 船长 · 仓储（须退回部分货物）                  ✕ ┐
│ 我的货物：靛蓝 3 / 糖 2 / 烟草 1                  │
│ 可整种保留 1 种（仅小仓库 1 种，无大仓库）：      │
│   [✓ 靛蓝] [ 糖] [ 烟草]                         │
│ 风车（保留 1 桶）：( )靛蓝 ( )糖 (•)烟草         │
│ 预览：保留 靛蓝3 + 风车 烟草1 → 退回 糖2          │
│           [ 按建议保留 ]   [ 确认仓储 ]           │
└────────────────────────────────────────────────────┘
```

- `CAPTAIN_LOAD`/`CAPTAIN_WHARF` 每项按钮直接提交对应 `loads` 项（`shipIndex` 取自该项）；同一时刻可能有多个船选项（不同空船同 kmax，或已有同种船），逐项列出。
- `vp` 已含港口（`harbor`）与选角者首装（`captainBonus`）；私港项带「本阶段 1 次」徽标，使用后本阶段不再出现（`roleState.wharfUsed`）。
- 仓储抽屉：整种保留勾选上限 `warehouseSlots`；风车单选 1 桶（`windroseGood`，可为空）；本地实时计算「保留 / 退回」预览并校验：不可全部保留（保留后仍有 ≥1 桶无去处时才算合法决策，由引擎保证 `storeNeeded`）；主按钮提交 `CAPTAIN_STORE{warehouseKinds, windroseGood}`。

---

## 5. 信息层级

| 信息 | 公开 / 仅本人 | 展示位置 | 更新时机 |
| --- | --- | --- | --- |
| 我的 `vp`（筹码分 + 记账分） | **仅本人**；他人与观战为 `null`（显示 `?`）；`GAME_OVER` 起全员公开 | 玩家列表、玩家详情、结算 | 每次得分事件后 |
| `hints`（`selectableRoles` / `buildable` / `loads` / `sellable` / `suggested*` 等） | **仅本人**视角计算；他人无 | 各抽屉、底部行动条 | 每次 `PlayerView` 下发 |
| `doubloons` | 公开 | 玩家列表、玩家详情、选角卡/角色卡 | 每次事件后 |
| `goods` / `island` / `staffed` / `buildings` / `sanJuan` / `citySpacesUsed` / `totalColonists` / `islandFilled` | 公开 | `tab_island` / `tab_city` / `tab_goods` / 玩家详情 | 每次事件后 |
| `faceup` / `quarrySupply` / `goodsSupply` / `buildingSupply` / `tradingHouse` / `ships` / `colonistSupply` / `colonistShip` / `vpPool` | 公开 | 各页签（公共区）+ `sheet.island`（明牌/矿场堆/牌堆/殖民者船/星池） | 每次事件后 |
| `roles`（卡上金币、被谁选走、是否在玩） | 公开 | `tab_players` 角色卡行、选角抽屉 | 选角/圈末 |
| `roleState`（`passed`、`wharfUsed`、`produced` 等） | 公开（全由公开动作产生） | 对应抽屉 | 每次事件后 |
| `plantationDeck` / `plantationDiscard` 内容 | **不公开**（只给 `deckCount` / `discardCount` 张数） | `sheet.island` 牌堆/弃牌统计格 | 抽牌/补牌/洗回后 |
| 庄园盲抽结果 `HACIENDA_TILE` | 抽完立即公开（牌已上岛） | 对局记录 + 我的岛 | 事件产生时 |
| 终局原因 `endReasons` | 公开 | 顶部横幅（`endTriggered` 后）+ 结算遮罩 | 触发时 |

> 实现约束：客户端不推导任何隐藏信息（他人 VP 仅在 `entry.vp !== null` 时渲染数字，否则渲染 `?` / `game.vp_hidden`）；不重复实现规则判定，合法性一律以 `hints` 与 `getValidActions` 为准。

---

## 6. 防误触与错误提示

- **不可逆操作二次确认**：
  - 选角 `SELECT_ROLE`：抽屉内先选卡、再点主按钮（按钮文案含卡上金币），提交后不回退。
  - 放弃类 `SETTLER_PICK{tile:null}` / `MAYOR_TAKE{take:false}` / `BUILDER_PASS` / `CRAFTSMAN_EXTRA{good:null}` / `TRADER_SELL{good:null}`：次按钮点击后变确认态（按钮文案「确认放弃？」3 秒内再点提交，再点其他区域取消）。
  - 私港 `CAPTAIN_WHARF`：每阶段 1 次且整种退回储备，按钮带「本阶段仅 1 次」标签并需确认态。
  - `MAYOR_PLACE` / `CAPTAIN_STORE` / `BUILDER_BUILD`：抽屉内编辑 + 预览 + 主按钮确认，未确认不提交。
- **资源不足 / 目标非法**：选项不出现（`hints` 已过滤）；若因状态变化被拒绝，按 `errorCode` / `error` 细码显示 `err.<细码>` 提示条（3 秒自动消失，不遮挡行动条）：

| 细码（`error`） | 提示 key | 典型场景 |
| --- | --- | --- |
| `NOT_YOUR_TURN` | `err.NOT_YOUR_TURN` | 非本人回合提交 |
| `INVALID_ACTION`（无更细码时） | `err.INVALID_ACTION` | 动作类型与当前 phase 不符等通用非法动作 |
| `ROLE_NOT_AVAILABLE` / `ROLE_ALREADY_TAKEN` | `err.ROLE_NOT_AVAILABLE` / `err.ROLE_ALREADY_TAKEN` | 选不在玩 / 已被选走的角色 |
| `NO_HACIENDA` / `NO_SPACE` | `err.NO_HACIENDA` / `err.NO_SPACE` | 无被占庄园 / 岛已满 12 格 |
| `TILE_NOT_AVAILABLE` / `QUARRY_UNAVAILABLE` | `err.TILE_NOT_AVAILABLE` / `err.QUARRY_UNAVAILABLE` | 取不在正面行的牌 / 采石场堆空或无资格 |
| `SHIP_EMPTY` / `ALREADY_PASSED` | `err.SHIP_EMPTY` / `err.ALREADY_PASSED` | 殖民者船已空 / 已放弃取船 |
| `INVALID_PLACEMENT` | `err.INVALID_PLACEMENT` | 安置总数 ≠ `mustPlace` 或超出圈数 |
| `BUILDING_UNAVAILABLE` / `ALREADY_OWNED` | `err.BUILDING_UNAVAILABLE` / `err.ALREADY_OWNED` | 库存 0 / 已拥有同种 |
| `NOT_ENOUGH_SPACES` / `NOT_ENOUGH_MONEY` | `err.NOT_ENOUGH_SPACES` / `err.NOT_ENOUGH_MONEY` | 城市格不足（含大型需 2 格）/ 金币不足 |
| `GOOD_NOT_AVAILABLE` / `GOOD_NOT_PRODUCIBLE` / `SUPPLY_EMPTY` | `err.GOOD_NOT_AVAILABLE` / `err.GOOD_NOT_PRODUCIBLE` / `err.SUPPLY_EMPTY` | 无该货 / 不可额外领取 / 储备为 0 |
| `TRADE_HOUSE_FULL` / `DUPLICATE_GOOD` | `err.TRADE_HOUSE_FULL` / `err.DUPLICATE_GOOD` | 贸易站满 4 / 同种且无被占办公处 |
| `ILLEGAL_LOAD` / `WHARF_UNAVAILABLE` | `err.ILLEGAL_LOAD` / `err.WHARF_UNAVAILABLE` | 非法装船 / 私港不可用（未建、未被占或本阶段已用） |
| `INVALID_STORAGE` | `err.INVALID_STORAGE` | 保留种类超 `warehouseSlots`、风车超 1 桶或仍可全保留 |

- **非本人回合**：不渲染可点操作；抽屉不可打开（切页签仅浏览）；`activePlayerId` 变化时所有草稿态（选中的卡/建筑/分配）清空。
- **防连点**：提交后锁定按钮直至 `actionSeq` 变化或收到错误；同一 `decisionKey` 内不重复提交。
- **节奏与播报**：每次行动后立即弹出行动播报弹幕（§2.4），托管在弹幕播完后再落子（`botWaitMs`），保证行动顺序可读；弹幕层 `pointer-events:none` 不拦截操作；真人可随时抢先操作，不必等弹幕。
- **抽屉拖动滚动不误触（v8）**：按住拖动需位移 ≥5px 才进入滚动，松手后 240ms 内的 click 被拦截，不会把「想滑列表」误判成「点选铺子 / 田块」；普通点击（无位移）照常选中。
- **倒计时**：顶部 `⏱ m:ss`（`config.turnTimeoutSeconds`，60/120/180/300 秒，默认 120）；剩余 ≤ 10 秒变警示色；超时由服务端托管代行，顶部显示「托管中」。

---

## 7. 性能与资产

- **无位图大图**：岛屿/城市/货物/建筑/角色全部为内联 SVG 或 CSS 形状；图标资产随主题包下发（`/api/themes/:themeId/bundle?gameId=island_core`，见主题规范 §5）。
- **SVG 尺寸**：内联 `<svg>` 一律带 `viewBox` 并由容器 CSS 固定宽高（原型 `axvb(vw, vh, body, cls)` 输出 `.ic-svg` 100% 填充）；产品组件可显式写 `width` / `height`，禁止无 `viewBox` 或未定宽高导致 0 尺寸/被 flex 压缩变形。
- **重渲染边界**：`RoleCardRow` 按 `roles` 引用 memo；`IslandBoard` 按 `island + staffed` 计数 memo；`CityGrid` 按 `buildings + citySpacesUsed` memo；`GoodsTab` 按 `goods / tradingHouse / ships / goodsSupply` memo；抽屉内列表用 `useMemo` 依赖 `hints` 引用。
- **省 DOM**：殖民者圈 ≤ 3/栋、货物桶 ≤ 12/人，直接小圆点渲染，不做虚拟化；对局记录只保留最近 40 条事件。
- **首屏**：主界面无网络请求依赖（`PlayerView` 由 WS 推送）；图标懒加载但同一 ID 缓存；切换页签不销毁（`display:none` 或 CSS 隐藏保滚动位置）。
- **桌面**：沿用平台 `.app-frame` 居中 400px 手机框；原型在 ≥ 1000px 时左侧显示导览面板。

---

## 8. 适配弹性

| 断点 | 布局 |
| --- | --- |
| ≤ 360px | 页签/图标等比缩小 8%；建筑网格 4 列 → 3 行内滚动；玩家列表卡片化为两行式 |
| 375–414px（基准 375×812） | 标准布局：顶栏 46px 固定 + 4 张页签（60px，图标 34px + 真实页签名 10px）+ 主区 + 底部停靠区（仅行动条 62px）；庄园页（12 格农田 + 12 格小镇）与店铺页（23 张库存卡）主区不滚动，玩家页 / 甜品页可纵向滚动；抽屉最高 88vh，内部滚动 |
| ≥ 520px | `.app-frame` 内同布局（居中 400px）；抽屉在手机框内定位 |
| 横屏 / 矮屏（高 < 620px） | 抽屉最高 86vh；页签与行动条保持固定，主区压缩滚动 |

- 文本溢出：玩家昵称、建筑名、角色名 `text-overflow: ellipsis` 单行截断（详情抽屉内完整显示）；错误提示条两行换行。
- 安全区：底部行动条 `padding-bottom: env(safe-area-inset-bottom)`；抽屉内容底部留 12px。
- 触摸目标：主/次按钮高 46px（行动条）/ 圆角胶囊；齿轮/漩涡圆钮 36×36px（下方 9px 小字「玩法速览 / 对局记录」）；页签约 88×60px；农田格 50×46px（12 格 4×3 居中叠在横幅场景上）；小镇紧凑格 ≥ 48px 高（4×3）；对手条小卡约 50px 高（3 人以上等分一行）；玩家详情内农田/小镇格 ≥ 52px 高；角色卡 / 建筑卡 / 库存卡 ≥ 56px；步进器 `+/−` ≥ 32×32px。

---

## 9. 结算与规则

- **结算遮罩（`sheet.result`）**：
  - 标题 `sheet.result` + 终局原因 chips（`endReasons` → `result.reason.colonists | result.reason.city12 | result.reason.vp_pool`）。
  - 排名行：名次 `rank`（并列同名次）、昵称、`score`；展开明细 `details`：`vp`、`buildingVp`、`largeBonus`、`doubloons`、`goodsCount`、`tiebreak`、`islandFilled`、`buildings`、`colonists`、`citySpaces`，全部走 `vocabulary.ui['result.*']` 与数字本地化。
  - 本人行高亮；「再来一局」「返回房间」沿用平台结算行为，不修改对局状态。
- **规则弹层（`sheet.rules`）**：6 条速览（选角→角色行动→圈末/终局；建筑成本与折扣；殖民者安置；产出/卖货/装货/仓储；大型建筑终局加分；隐藏 VP 与终局触发），文案 key `rules.*`（`ui` 槽）。
- **互斥渲染**：`phase === 'GAME_OVER'` 时只渲染结算遮罩；`sheet.rules` / `sheet.log` 等通用弹层关闭后才可打开（结算期间不渲染底部行动条与页签抽屉）。
