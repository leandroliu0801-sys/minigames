---
name: boardgame-minigame
description: 把 BoardGame Hub（2 主题 × 5 桌游）移植为微信小游戏「动物桌游」（appid wxab54c747c0de7990）的工程总控技能。定义 12 步交付顺序、每一步的产出与微信开发者工具验收标准、目录结构与"新增游戏三步接入"契约。每次在本工程写代码、构建、提验或继续推进前，先读本文件；进度以本文的「进度看板」为唯一事实来源。
---

# BoardGame Hub · 微信小游戏移植工程（SKILL / 总控）

> 本文件是 `apps/minigame/` 的**第一个文件**，也是整个工程的施工图与验收闸门。
> 所有实现都围绕它展开：**一步一交付、一步一验收、不通过不进下一步**。
>
> **视觉契约（规范先行）**：`specs/minigame/` 由 `tools/game-ui-design-workflow` 产出并通过 `validate_project.py` 校验（`OK: specs/minigame (0 warning(s))`），是 S3 组件库与 S4/S7/S12 各页面的视觉依据：
> - `contracts/style-contract.yaml`：两套主题 tokens 的 Canvas 翻译 + 平台/安全区/层级/动效约束（tokens 真源仍是 `themes/<id>/manifest.json`；`status` 目前在 S2 落地后评审转 `approved`）
> - `contracts/component-contract.yaml`：14 个大厅组件（id / category / states / 9-slice 边距 / 样式依赖），S3 组件库按它落地绘制函数
> - `contracts/screen-contract.yaml`：12 屏屏幕地图（boot-loading / lobby / theme-sheet / profile-sheet / room-wait / table-* / settlement / rules-sheet），标注优先级、状态、组件与数据依赖
> - 改了视觉口径先改契约、跑校验，再改 `src/`；校验命令：`python3 tools/game-ui-design-workflow/scripts/validate_project.py specs/minigame`

---

## 0. 一句话目标

把 `boardgame-hub` 的内容（规则内核 + 两套主题）移植到微信小游戏「动物桌游」里，做成：
**2 套主题 × 5 款桌游 · Canvas 渲染 · 主题换皮不改骨 · 房间码联机 · 可继续加游戏**的小游戏。

### 已确认的产品决策（不再回头改）

| 项 | 决定 |
|---|---|
| 爆珠发明标题 | 喵喵甜品屋主题下叫 **《爆珠糖屋》**，经典主题下叫 **《爆珠工坊》** |
| 内购 / 积分商店 | **第一版不做**，两套主题全部免费、默认解锁；积分、装扮商店、解锁流程留到后续版本 |
| 账号 | **不做账号密码登录**；用微信 `openid` 静默识别（云函数 `cloud.getWXContext().OPENID`），昵称/头像可改并持久化 |
| 微信账号 | 沿用 `wxab54c747c0de7990`（小游戏「动物桌游」，已登录、已开通云开发 `cloud1-d5gec0wbzb21231ee`） |
| 旧工程 | `ds_harness/duel/minigame` 保持原样不动，仅作线上稳定版与 Canvas 交互参考 |
| 新工程位置 | `boardgame-hub/apps/minigame/`（`boardgame-hub` monorepo 的第三个 app） |

### 两套主题 × 五款桌游

| 内核（boardgame-hub 包） | 玩法 | 喵喵甜品屋（cat_patisserie） | 经典主题（classic_grid） |
|---|---|---|---|
| `gems_core` | 宝石收集（90 卡 + 10 里程碑） | 喵喵甜品屋 | 珍宝阁 |
| `grid_core` | 电力竞拍（42 电厂 + 42 城） | 糖果工坊 | 电力公司 |
| `habitat_core` | 蜂窝拼图 + 动物卡（自然和弦） | 喵喵林间 | 林语秘境 |
| `island_core` | 角色选择 + 建筑经营（海岛） | 喵喵庄园 | 新大陆总督 |
| `gizmos_core` | 引擎构筑、连锁触发（爆珠发明） | 爆珠糖屋 | 爆珠工坊 |

- 两套主题**共用同一布局骨架**，只换 tokens（颜色/圆角/阴影/字体/渐变）、资产、文案；切换后所有游戏一起换装，位置不变。
- 每款游戏在两套主题下都要能玩；每款游戏在 `themes/<themeId>/packs/<gameId>.json` 里有一份自己的词表、日志模板、资产前缀。
- 当前主题支持 4 款已有游戏；`gizmos_core` 是为本工程新增的第 5 款（两主题的 pack 与资产需补齐）。

---

## 1. 铁律：验收闸门（Gate）

1. **严格按步骤顺序做**，不允许跳步、不允许"顺便把后面也做了"。
2. 每完成一步：构建到 `apps/minigame/dist/` → 用微信开发者工具（appid `wxab54c747c0de7990`，小游戏）打开/刷新 → 在模拟器里跑通该步「验收标准」→ 把现象、截图/关键日志、验证命令输出提交给用户验收。
3. **只有用户明确说"通过"才能进入下一步**。用户说驳回 / 不通过 → 按驳回意见修改 → 重新构建并重新提验；不得进入下一步。
4. 每步的验收必须能在**当前的调试版小游戏**里被用户亲眼看到/点到：不能只交单元测试或口头描述。
5. 进度以本文件 §7「进度看板」为准：提验时标 `🟡 待验收`，用户通过后改 `✅ 已通过` 并记一行验收记录；驳回时标 `🔴 驳回（原因）`。
6. 涉及规则内核 / 主题 pack 的改动，必须跑通 boardgame-hub 现有校验：`npm run typecheck`、`npx vitest run`（或对应包的单测）、`npm run theme:check`、`npm run vocab:check`、`npm run build`。

---

## 2. 技术架构

```
boardgame-hub/
  packages/
    engine-core/        统一 GamePlugin 契约（applyAction / validActions / playerView / events）
    shared/             主题 manifest 类型、词表工具、tokenToCssVars 等
    games/
      gems-core/  grid-core/  habitat-core/  island-core/   （已有）
      gizmos-core/                                       （Step 8 新增，自 duel 移植）
  themes/
    cat_patisserie/     manifest.json + packs/<gameId>.json + assets/<gameId>/
    classic_grid/       同上
  apps/
    web/  server/       已有 H5 与 Fastify 服务端（H5 继续用；服务端不搬进小游戏）
    minigame/           本工程
      SKILL.md          ← 本文件
      package.json
      project.config.json（模板，appid wxab54c747c0de7990，compileType game）
      src/
        main.ts          主包入口：启动 → 大厅 → 房间 → 对局 → 结算 的页面路由
        platform/        Canvas 通用 UI 组件 + 页面外壳（大厅/房间/结算/弹层）
        theme/           ThemePack 运行时：tokens → 样式、词表替换、资产解析、SVG 栅格化产物
        registry.ts      游戏注册表：gameId → 标题 / 人数 / 分包 / 渲染器入口 / 内核 / pack
        games/
          gizmos/ gems/ grid/ habitat/ island/   各一个分包源码目录
        shared/          小游戏内公共工具（Canvas 绘制助手、输入/键盘、安全区、DPR 适配）
      cloudfunctions/
        game/            通用云函数：房间 create/join/leave/ready/start/move/sync（按 gameId 分发内核）
      tools/
        build.mjs        esbuild 打包：主包 + 各游戏分包 → dist/
        check.mjs        包体/分包/主题 pack 校验
      dist/              构建产物（game.js / game.json / 分包目录 / images / 主题资源）
```

### 运行形态

- **渲染**：全部用 Canvas 2D 手绘（不用 Cocos/Laya，不用 web-view，不用 Taro）。逻辑分辨率基准 `375×812`，按 `devicePixelRatio` 缩放，顶部避让微信胶囊、底部避让安全区。
- **分包**：`game.json` 的 `subpackages` 每款游戏一项（`games/<id>/`）；主包只放平台外壳、主题运行时、公共组件、`engine-core`、注册表。分包之间**不互相引用**，只能用主包或自己包内的代码/资源。主包 < 4MB，总包 < 30MB。
- **主题资源跟游戏走**：`themes/<themeId>/assets/<gameId>/` 和两份 pack 打进该游戏自己的分包；切主题是包内本地切换，不联网下载。SVG 在构建期栅格化为 PNG（`wx.createImage` 只加载位图最稳），产物进对应分包。
- **联机**：微信云开发（环境 `cloud1-d5gec0wbzb21231ee`，`rooms` / `users` 集合）。云函数做服务端权威：校验回合归属 → 跑内核 `applyAction` → 只回传该玩家的 `playerView`。客户端每 2～3 秒轮询 `sync`（回合制够用，注意个人版配额）。第一版房间码 2～4 人（按各内核人数），**不做房间聊天**（留位，后续可加）。
- **离线**：每款游戏都支持"单机模式"（本地内核 + AI/热座），不依赖云函数就能完整打一局；联机走房间码。
- **账号**：`openid` 静默识别；首次进入在 `users` 集合建默认档案（默认昵称"玩家+4 位编号"、默认头像池取值），可改昵称/头像并保存。
- **不做**：不改 `ds_harness/duel/minigame`；不做 web-view 壳；不迁 Taro；不把 Fastify 服务端放进小游戏；第一版不做内购/积分/商店/排行榜。

### 可扩展性契约：新增一款游戏只做 3 件事

1. **内核**：`boardgame-hub/packages/games/<id>-core/` 按 `GamePlugin` 写好（含单测），H5 自动共用；
2. **两主题包**：`themes/cat_patisserie/packs/<id>.json` 与 `themes/classic_grid/packs/<id>.json`（词表/日志/资产前缀）+ 两边 `assets/<id>/` 资产（含各自 `preview.cover` 与 `vocabulary.gameTitle` / 标题）；
3. **一个分包**：`apps/minigame/src/games/<id>/` 实现统一挂载契约 `mount(ctx: { engine, theme, room, navigate, profile })`（只消费 `PlayerView`、`validActions`、主题），在 `registry.ts` 加一行、`game.json` 的 `subpackages` 加一项；云函数注册表加一行。

> 平台主包代码不得出现 `if (gameId === 'gems')` 这类分支；一切差异走注册表 / 主题 pack / 分包入口。

---

## 3. 工程步骤总览（12 步）

| 步骤 | 名称 | 一句话产出 | 状态 |
|---|---|---|---|
| S1 | 工程脚手架与构建管线 + 加载页 + 大厅静态还原 | `apps/minigame` 可构建出 `dist/`，开发者工具打开先走加载页（设计稿 v2 落地），再显示与网页版一致的大厅主页（静态，无另一主题小卡） | ✅ 已通过 |
| S2 | 主题运行时 + 资产管线 | 两套主题在 Canvas 里可一键切换（背景/主色/字体/封面/文案） | ✅ 已通过 |
| S3 | Canvas UI 组件库 + 页面骨架 | 一套主题驱动的通用组件（按钮/卡片/弹层/胶囊/输入/滚动等）画廊可点 | ✅ 已通过 |
| S4 | 大厅主页 + 微信用户 | 在 S1 的静态大厅骨架上接入真实数据与交互：openid 静默昵称头像可改、5 玩法胶囊切换、主题面板、房号输入、开一局/玩法速览入口 | ✅ 已通过 |
| S5 | 分包机制 + 注册表 + `gems` 只读棋盘 | 大厅「开一局」加载 `gems` 分包并渲染真实盘面（两主题、只读演示） | ✅ 已通过 |
| S6 | `gems` 完整单机对局 + 结算 | 两主题下各打完整一局（合法高亮、操作、播报、终局结算、再来一局）；返工：开局准备页（机器人/目标分/每回合时间/邀请好友）+ 局内聊天弹幕 + 常备 5 种自适应 | ✅ 已通过 |
| S6b | `gems` 返工 2：回合倒计时 + 超时 AI 托管 +「我回来了」 | 对局内显示与准备页所选「每回合时间」联动的倒计时；归零自动 AI 托管 + 「AI 厨师帮你烘焙中…」横条 + 「我回来了」收回控制权 | ✅ 已通过 |
| S7 | 云函数房间联机 + 房间页 | 双端（多账号调试/真机）建房 → 加入 → 对局 → 结算；`playerView` 隔离 | ✅ 已通过 |
| S8 | 爆珠发明（第 5 款）：`gizmos-core` + 两主题 | 《爆珠糖屋》《爆珠工坊》单机 + 联机可玩；内核单测通过 | 🟡 待验收 |
| S9 | `grid-core`：《糖果工坊》《电力公司》 | 分包 + 两主题单机/联机验收 | 🟡 待验收 |
| S10 | `habitat-core`：《喵喵林间》《林语秘境》 | 分包 + 两主题单机/联机验收 | ⬜ 未开始 |
| S11 | `island-core`：《喵喵庄园》《新大陆总督》 | 分包 + 两主题单机/联机验收 | ⬜ 未开始 |
| S12 | 玩法速览、分享、整包收口 | 5 款 × 2 主题全量验收；包体/边界校验；真机预览；README | ⬜ 未开始 |

> 状态取值：`⬜ 未开始` / `🟡 待验收`（产物已进开发者工具等用户看）/ `✅ 已通过` / `🔴 驳回：<原因>`。

---

## 4. 每一步做什么、怎么验收

> 通用交付动作（每步都做）：改代码 → `npm run build`（apps/minigame）→ `npm run check`（包体/边界）→ 开发者工具打开/刷新 `apps/minigame/dist`（appid `wxab54c747c0de7990`）→ 按下面「验收标准」逐条操作 → 截关键画面/记录日志 → 向用户申请验收。

### S1 · 工程脚手架与构建管线

- **做什么**：建立 `apps/minigame` 目录（src/main.ts、tools/assets.mjs、tools/build.mjs、tools/check.mjs、package.json、project.config.json 等）；esbuild 打包输出 `dist/game.js`、`dist/game.json`、`dist/project.config.json`、`dist/images`；构建期把两套主题封面（`themes/*/preview/cover.svg`）栅格化为 PNG（resvg）；主包启动先显示**前置加载页**（采用 `specs/minigame` 设计稿 boot-loading v2：水彩**喵喵厨师插画底图** `images/boot_art.jpg`（由 `tools/prepare_boot_art.py` 从设计稿底图裁切压缩，顶部满宽 + 底部桃色渐变延展）+ 圆体品牌胶囊 `● BoardGame Hub`（Baloo 2 ExtraBold）+ 站酷快乐体标题「动物桌游」（奶油白贴纸描边 + 软影）+ 主色短横线 + **糖霜撒粒进度条**（白描边贴纸轨道 + 波点底 + 粉渐变填充 + 糖粒 + 大猫爪滑块）+ 阶段文案（站酷快乐体）+ 百分比气泡 + 版本号微字；自定义字体子集（`src/fonts/zcool_kuaile.ttf`、`baloo2_extra_bold.ttf`）由 `wx.loadFont` 加载、失败回退系统圆体；阶段文案：小厨师正在系围裙 → 喵喵厨师正在挑选食谱 → 喵喵厨师正在烹饪美味 → 正在摆盘装饰 → 马上就好，热腾腾上桌啦；不显示底部副文案），等主题与封面图全部就绪、大厅首帧可完整绘制后才切入主页（不出现内容不全的中间态）；主页用 Canvas 按 `apps/web/src/platform/LobbyScreen.tsx` 的 DOM 结构与 `platform.css` 的 token 样式，**静态还原网页版大厅主页一屏**（TopBar 头像+昵称+积分+改昵称圆钮+主题胶囊 → 房号输入条 → 分区标题 → 选择玩法 + 5 个玩法胶囊 → 主卡片：封面/免费徽标/标题/主题 tagline/三枚 meta 胶囊/开一局+玩法速览 → 更多玩法提示条 → 左下角主题浮标 + 右下角「我的」浮标；**不做「另一主题小卡」，切主题统一走左下角 theme-fab**；按产品决策不显示网页版的「绑定账号/登录」提示条）；`tools/check.mjs` 输出主包体积。本步数据（主题/玩法/用户）均为静态占位，交互留给 S4 起接入。
- **验收标准**：
  1. `npm run build` 一条命令成功产出 `dist/`（含 `dist/images/cover_*.png`、`dist/images/boot_art.jpg`、`dist/fonts/*.ttf`），`npm run check` 打印主包体积（< 4MB）与分包列表；
  2. 微信开发者工具打开 `apps/minigame/dist`：先看到加载页（水彩喵喵厨师插画 + 圆体品牌胶囊 + 贴纸描边标题「动物桌游」+ 糖霜进度条从 0 走到 100%：白描边轨道 / 粉渐变填充 / 糖粒 / 猫爪滑块随进度推进 + 阶段文案与百分比气泡随之变化：小厨师正在系围裙 → 喵喵厨师正在挑选食谱 → 喵喵厨师正在烹饪美味 → 正在摆盘装饰 → 马上就好，热腾腾上桌啦；无「两套主题…」副文案），走满后进入主页；主页与网页版大厅一致（配色/卡片/按钮/封面构图/文案一致；无「另一主题小卡」，切主题入口只有左下角 theme-fab；无「绑定账号/登录」提示条；玩法胶囊为 3 列 2 行、整页一屏放下不滚动），无红色报错；
  3. 控制台无报错，换机型（375×812 / 390×844）时内容自适应、不被刘海与 Home 条遮挡、无重叠溢出；
  4. 弱网/首次冷启动：封面加载慢或失败时加载页不卡死（4 秒兜底），主页只在资产就绪后出现。

### S2 · 主题运行时 + 资产管线

- **做什么**：构建期读 `themes/cat_patisserie`、`themes/classic_grid` 的 `manifest.json` 与 packs，复制/栅格化该步所需资产进对应产物（S1 已先落地「主题封面 SVG→PNG」栅格化，S2 把它扩展为按 manifest/packs 声明的全量资产管线）；实现 `theme/` 运行时：`tokens → 绘制样式`（背景/渐变/前景/主色/圆角/阴影/字体）、`t(词汇key, 参数)` 取词与缺省回退、`asset()` 资源解析；把 S1 的静态主题常量换成主题运行时驱动（同一套大厅画面由运行时产出）；做一个演示页：两套主题各画一组样例（背景、主色按钮、surface 卡片、标题、tagline、封面图）。
- **验收标准**：
  1. 演示页点「切换主题」，背景渐变、主色、文字色、圆角、封面、标题/文案**同时**变（喵喵甜品屋 ↔ 经典主题）；
  2. 两套主题下中文正常渲染、无缺图裂图、无乱码；
  3. `theme:check` 逻辑接入构建：某主题缺 key 时回退默认主题并打印告警，不白屏。

### S3 · Canvas UI 组件库 + 页面骨架

- **做什么**：`platform/` 下实现一套 Canvas 组件并由主题驱动：`Screen`（背景+安全区+胶囊避让）、`TopBar`、`Pill/Chip`、`Button`（primary/ghost/disabled/loading 态）、`Card`、`BottomSheet`、`Dialog`、`Toast`、`Tag/Badge`、`TextInput`（唤起 `wx.showKeyboard` 并接管输入）、`ScrollView`（纵/横，带惯性）、`ProgressBar`、`Avatar`；`ScreenRouter` 页面栈。组件口径（id / category / states / 圆角 / 9-slice 边距 / 样式依赖）以 `specs/minigame/contracts/component-contract.yaml` 为准，视觉 token 以 `specs/minigame/contracts/style-contract.yaml` 为准。
- **验收标准**：
  1. 「组件画廊」页在微信开发者工具模拟器里可用手指/鼠标点：按钮点击有反馈、弹 BottomSheet 可上滑关闭、Toast 出现并消失、输入框能唤起键盘并输入中文、横向胶囊可滑动；
  2. 切主题后整套组件同时换肤（两主题各看一遍）；
  3. 顶部不压微信胶囊、底部不压 Home 条，375×812 与 390×844 均正常。

### S4 · 大厅主页 + 微信用户（openid）

- **做什么**：云函数加用户能力（`getOrCreateProfile`：按 `OPENID` 在 `users` 集合建档，默认昵称"玩家+4 位号"+ 默认头像池；`updateProfile`：昵称/头像）并接入主包启动时静默调用；按 §5 线框，在 S1 静态大厅骨架上接入真实数据与交互：TopBar（头像/昵称/主题胶囊）、房号输入条（唤起键盘、6 位校验、加入按钮此时提示"房间功能即将开放"）、"今天想开哪一局？"+ 5 个玩法胶囊（吃主题 `vocabulary.gameTitle`，切主题后名称跟着变）、主卡片（封面/免费徽标/标题/tagline/meta/开一局/玩法速览）、更多玩法提示条、左下角主题浮标（唯一主题入口）；主题面板（两主题卡、当前主题、切换立即重绘全页）；昵称/头像编辑弹层；「我的」浮标打开的资料面板；「开一局」与「玩法速览」此时给"即将开放"占位提示；加载页的「初始化」阶段接入 openid 静默登录。
- **验收标准**：
  1. 首次进入自动出现头像+昵称（无需任何登录操作），关掉重开仍是同一昵称/头像；改昵称与换头像后立即生效且重进保持；
  2. 两主题来回切换：布局位置不变，背景/卡片/封面/文字/玩法名称全部换装（例如主卡片标题「喵喵甜品屋」↔「珍宝阁」，「糖果工坊」↔「电力公司」）；
  3. 点房号输入框弹出键盘，输入 6 位数字后「加入」可点，非 6 位提示"请输入 6 位房号"；
  4. 5 个玩法胶囊可横滑、点选切换主卡片；点左下角浮标/顶栏「主题」均能打开主题面板；
  5. 375×812 与 390×844 下无溢出、无遮挡。

### S5 · 分包机制 + 注册表 + `gems` 只读棋盘

- **做什么**：`game.json` 配 `subpackages`（先建 `games/gems/`，其余 4 款先占位或不配）；`registry.ts` 登记 5 款（gems 可用，其余 `status: 'soon'`）；`wx.loadSubpackage` 封装（带进度条与失败重试）；把 `engine-core` + `gems-core` 打进 `gems` 分包；实现 `GameShell`（顶栏轮次/当前行动者、紧凑玩家条、单行播报条、中央版图区、底部操作面板容器）；`gems` 渲染器先用内置只读 fixture 状态画出初始盘面/中盘/终局三张静态屏（两主题）；大厅「开一局」→ 现在进入"单机演示（只读）"。
- **验收标准**：
  1. 大厅选《喵喵甜品屋》点「开一局」→ 出现分包加载进度 → 进入 gems 对局屏，真实画出初始盘面（3 层展示区 + 盲盒 + 资源 + 里程碑 + 玩家资产）；
  2. 用演示按钮切换「初始 / 中盘 / 终局」三张只读状态，画面与 H5 `gems_core` 同布局、同文案（按当前主题词表），切到经典主题显示《珍宝阁》的皮；
  3. `npm run check` 确认 `gems` 已作为分包产出、主包体积未超 4MB、主包不含 gems-core 代码。

### S6 · `gems` 完整单机对局 + 结算

- **做什么**：`gems` 分包接入真实交互：收集资源（点选→浮动确认条→确认）、购买/预留/盲抽卡牌、卡牌详情 BottomSheet、按 `validActions` 高亮合法操作、非法置灰、超限弃牌、里程碑选择、终局、结算页（名次/分数/再来一局/回大厅）；单机 AI 用内核 `pickBotAction`（本地托管）；完整播报条（主题 `logTemplates` 渲染）；两套主题都要覆盖。
- **验收标准**：
  1. 在「喵喵甜品屋」与「经典主题」下各完整打完一局（15 分终局），含买卡、预留、盲抽、拿里程碑；合法操作高亮、非法操作被拦截并提示；播报条随动作更新；
  2. 结算页名次/分数正确，「再来一局」重新发牌，「回大厅」返回主页；
  3. 不出现 H5 风格之外的遗留硬编码中文（全部走主题词汇）；两主题各留一张终局截图。
- **返工（2026-12-24，用户反馈 3 点）**：
  1. **常备 5 种全部可见**：资产区「常备」由固定单行改为自适应排布——一行放得下靠右排列；4~5 种放不下时整行换到独立第二行（必要时缩字号），底部面板自动加高 22 设计像素，5 个 chip 全量绘制、不越界不裁切（三机型 390/375/430 实测 5 个 chip 全在面板内）。
  2. **开局准备页**（点「开一局」不再直接开局）：整屏房间页——自己（店长/阁主+你标签）+ 机器人席位（默认 3 位，可「移除」，空位显示「+ 添加机器人」，2~4 席）+「邀请好友」（微信分享，不可用时复制口令/提示先和机器人练手）+「目标分 12/15/18」与「每回合时间 1/2/3/5 分钟」分段选择 + 底部主按钮（≥1 位机器人可「开张营业/开始对局」，仅自己时置灰「至少再来 1 位玩家」且点击只弹提示）+ 左上返回大厅；点开始后按所选重建对局（2~4 席、目标分、每回合时间全部生效）。
  3. **局内聊天 + 弹幕**：对局播报条右端新增「聊天」入口 → 顶部抽屉面板（标题、输入框、发送、关闭；输入行在面板顶部，键盘弹起不被遮；消息列表最新在最下，自己的话用强调色；空态提示）；点输入框调起微信键盘（`wx.showKeyboard`），确认发送后消息进入记录并弹出顶部弹幕（`昵称：内容` 从右向左飘过、约 5 秒后消失，不登记热区不挡操作；聊天面板打开时收起弹幕）；AI 对手轮到行动时按主题短语（每主题 8 条 `botChat`）发言并飘弹幕（首轮必说、之后隔几回合说一句）；聊天记录与弹幕随「再来一局」清空、退出对局收起键盘。
  4. 词表：两主题 `vocabulary.ui` 109 → 132 条（+23 条准备页/聊天文案），新增 `vocabulary.botChat` 8 条；字体子集重跑 1145 glyph / 195.1 KB。

### S7 · 云函数房间联机 + 房间页

- **做什么**：云函数 `game` 通用房间：`create`（6 位房号，openid）+ `join` + `leave` + `ready` + `start`（房主；人数按内核 min/max）+ `move`（校验回合归属 → 内核 `applyAction` → 落库）+ `sync`（返回该 openid 的 `playerView`，不泄漏对手隐藏信息）；`rooms` 集合；2～3 秒轮询；断线 15 秒宽限 + 超时托管（可简化为自动走 `pickBotAction`）；房间等候页（大房号、复制/分享按钮 `wx.shareAppMessage` path 携带 roomCode、席位列表 2～4、准备/开始/离开）；大厅「开一局」改为建房、「加入」改为调 `join`；对局页接入房间状态（进对局、结算、再来一局、退出）。
- **验收标准**（开发者工具「多账号调试」两个窗口，或用另一部手机真机预览）：
  1. A 点「开一局」得到 6 位房号并展示在房间页；B 输入房号加入 → 双方看到席位与准备状态 → 房主「开始游戏」双端同时进入对局；
  2. 轮流操作到结算，双方都正确；任何一端都拿不到对方隐藏信息（日志确认 `playerView` 不含对手档案夹/手牌）；
  3. 杀进程/断网 15 秒内重进可恢复当前对局（或超时后被托管推进）；
  4. 两主题各自独立显示（同一局 A 用喵喵甜品屋、B 用经典主题互不影响）；
  5. 分享卡片（或转发）能把房号带入。
- **落地结果（2026-12-24，✅ 已通过）**：房间内核 `src/online/room-core.ts` → `cloudfunctions/game/room-core.js` + `index.js`（建房/加入/离开/准备/改配置/增删机器人/开局/move/sync/myRoom/rematch；`PublicRoom` 只含自己 `playerView`；15 秒离线宽限 + 回合超时 `tick` 代打）；`OnlineGemsSession` + 房间页 `renderOnlineRoom` + 2 秒轮询 + 分享 `room=` 直达 + 杀进程恢复；主包大厅「开一局」建房、大厅「加入」调 `joinRoom`、启动 `probeResumeRoom` 自动恢复；两主题词表 178 条（+40 `game.remote.*`）；`minigame-s7.test.ts` 15 项、`vitest` 14 files / 315 tests 全绿；`check:minigame` 通过；主包 2074.2 KB + 分包 1065.3 KB；devtools preview TOTAL 2.9 MB；三机型多账号预览壳 40/40 PASS；截图 71 张 `verify/S7_*.png`，日志 `verify/S7_自动验证日志.txt`。打开前请先在开发者工具上传部署云函数 `cloudfunctions/game`（云端安装依赖）。

### S8 · 爆珠发明：`gizmos-core` + 《爆珠糖屋》/《爆珠工坊》

- **做什么**：新增 `boardgame-hub/packages/games/gizmos-core`（把 `duel/src/games/gizmos/` 的规则第 3 版 + 3 档 AI + 卡池 + 26 条单测改成 `GamePlugin`；规则语义不变）；两主题各加 `packs/gizmos_core.json`（词表、日志模板、词汇标题 `爆珠糖屋` / `爆珠工坊`、AI 提示词）与 `assets/gizmos_core/`（卡面/图标/底板按既有水彩/复古风补齐，缺素材列清单并先用几何占位也要能运行）；H5 侧能显示第 5 玩法；小游戏新增 `games/gizmos/` 分包渲染器（参考 `duel/minigame/js/ui.js` 的交互，但用本工程主题运行时重画）；云函数注册内核；大厅第 5 个胶囊启用（两主题下分别显示《爆珠糖屋》《爆珠工坊》）。
- **验收标准**：
  1. `gizmos-core` 单测 + `typecheck` + `theme:check` + `vocab:check` 全绿；
  2. 大厅 5 个玩法胶囊齐全且可点；《爆珠糖屋》《爆珠工坊》两主题各打完一局单机（含存档/研究/建造/连锁触发/16 张终局）；
  3. 两主题下各完成一局房间联机；画面与 gems 同一 GameShell 风格。

### S9 · `grid-core`：《糖果工坊》/《电力公司》

- **做什么**：`games/grid/` 分包：42 城电网地图、电厂市场（8 槽+未来市场）、拍卖弹层（含加价/跳过）、资源市场采购、城市建设（按城市图）、阶段推进（拍卖/购买资源/建设/官僚计费）、发电计费与结算；两主题（糖果工坊 / 电力公司）与联机、AI 托管。
- **验收标准**：两主题各完整单机一局 + 联机一局；地图可拖动/缩放或分区自适应不糊；拍卖与计费数字正确、播报正确；两主题视觉均为各自主题（无串皮）。

### S10 · `habitat-core`：《喵喵林间》/《林语秘境》

- **做什么**：`games/habitat/` 分包：蜂窝版图（19 格）、地形瓦片、动物卡手牌、选瓦片放置（合法位高亮）、栖息地匹配高亮与"放动物"交互（注意：不自动放，玩家自行选择）、计分/里程碑/终局；两主题与联机。
- **验收标准**：两主题各完整单机一局 + 联机一局；蜂窝绘制清晰（六边形/瓦片贴图按主题），放置、放动物、计分与播报正确。

### S11 · `island-core`：《喵喵庄园》/《新大陆总督》

- **做什么**：`games/island/` 分包：开场角色/种子选择、阶段推进（拓荒/建筑/总监/船长/商人/工匠/定居者等）、建筑市场与购买、殖民者/货物处理、终局计分；两主题与联机。
- **验收标准**：两主题各完整单机一局 + 联机一局；阶段与角色规则按内核正确，无死锁；两主题视觉正确。

### S12 · 玩法速览、分享、整包收口

- **做什么**：每款游戏按当前主题渲染「玩法速览」图文页（来自该游戏 pack 词汇，不是原版规则书）；分享卡片（带房号）与回大厅链路打磨；`tools/check.mjs` 全量检查（主包 <4MB、总包 <30MB、分包互不引用、每款游戏两主题 pack 齐全、无遗留硬编码文案）；真机预览/体验版验证；补 `apps/minigame/README.md`（运行/构建/验收方式）；总验收。
- **验收标准**：
  1. 5 款游戏 × 2 主题：单机各 1 局 + 联机各 1 局全部通过（共 10 项单机 + 10 项联机，形成验收表）；
  2. 每款游戏的「玩法速览」两主题各可打开、可翻页、可关闭；
  3. 真机（iOS/Android 任一）预览跑通至少 1 款单机 + 1 局联机；`npm run check` 全绿；
  4. 旧 `duel/minigame` 目录未发生任何文件改动。

---

## 5. 主页（大厅）线框 —— 以本文为准

基准 375×812 竖屏，一屏放下，不依赖滚动；顶部避让胶囊，底部避让 Home 条。

```
┌──────────────────────────────────────┐
│ [头像] 玩家1234              [ 主题 ] │ ← TopBar：头像+昵称（可点改）· 主题入口
├──────────────────────────────────────┤
│ [ 输入 6 位房号        ]     [ 加入 ] │ ← 房号直达，永远置顶
│                                      │
│  今天想开哪一局？                     │
│  (喵喵甜品屋)(糖果工坊)(喵喵林间)     │ ← 5 个玩法胶囊，横向滑动；名字随主题变
│  (喵喵庄园)(爆珠糖屋)                 │
│  ┌──────────────────────────────┐    │
│  │   [当前主题封面大图]   (免费) │    │
│  │   喵喵甜品屋                  │    │ ← 主卡片：所选玩法 × 当前主题
│  │   和猫猫一起烘焙美味星！       │    │
│  │   2-4 位玩家 · 约 25 分钟     │    │
│  │  [ 开一局 ]      [ 玩法速览 ] │    │
│  └──────────────────────────────┘    │
│  更多玩法与主题正在准备中…            │
│                                      │
│ [封面] 当前主题：喵喵甜品屋  [🎨]     │ ← 左下角主题浮标 theme-fab
│                        [头像] 我的   │ ← 右下角「我的」浮标 me-fab
└──────────────────────────────────────┘
```

- 交互：点玩法胶囊 → 主卡片切换到该玩法（标题/封面/tagline/人数来自该玩法 pack + 当前主题）；点「开一局」→ 建房进房间页（S7 前为占位提示）；点「玩法速览」→ 规则图文页（S12 前为占位）；房号输入 6 位 → 「加入」；主题入口**只有左下角 theme-fab**（点它打开主题面板，选主题后立即生效并重绘当前页：大厅、房间、对局、结算全部一起换）；主页不设「另一主题小卡」；进入主页前先走加载页（进度条），资产就绪后才显示主页。
- 文案口径：平台文案（大厅标题、按钮、提示）来自 `apps/web/src/platform/i18n.ts` 同一套 key，不新造玩家可见硬编码文案。

---

## 6. 命令与校验约定

在 `boardgame-hub` 根目录：

```bash
npm install                 # 首次（工作区依赖）
npm run build:minigame      # 构建小游戏 → apps/minigame/dist（S1 起提供）
npm run check:minigame      # 包体/分包/pack 校验（S1 起提供）
npm run typecheck           # boardgame-hub 全量类型检查
npx vitest run              # 内核与平台单测（含新增 gizmos-core 测试）
npm run theme:check         # 两主题 × 各游戏 pack 完整
npm run vocab:check         # 禁用词/词表检查
```

**提验包**：每步提验时向用户说明「怎么打开看」：`apps/minigame/dist` 用开发者工具打开/刷新（appid `wxab54c747c0de7990`）→ 模拟器 → 按验收标准逐条点。

---

## 7. 进度看板 & 验收记录

| 步骤 | 状态 | 提验日期 | 用户结论 | 记录 |
|---|---|---|---|---|
| S1 工程脚手架与构建管线 + 加载页 + 大厅静态还原 | ✅ 已通过 | 2026-12-23 | 通过（用户 2026-12-23 回复「S1 通过」） | ① 首次提验「启动画面」被驳回（与网页版主页 UI 大相径庭）→ 改为大厅主页静态还原（Canvas 按 LobbyScreen.tsx + platform.css 复刻、新增 tools/assets.mjs 封面 SVG→PNG）；② 二次反馈驳回：去掉「另一主题小卡」（切主题只留左下角 theme-fab）+ 新增**前置加载进度条**（资产就绪且大厅首帧可完整绘制后才进主页，4s 兜底）；③ 三次反馈：加载页太素 → 画上**喵喵厨师**（戴厨师帽的小猫端热汤 + 帽檐小黄鸡，带呼吸/蒸汽/闪星动画），阶段文案换成可爱口吻（小厨师正在系围裙 → 喵喵厨师正在挑选食谱 → 喵喵厨师正在烹饪美味 → 正在摆盘装饰 → 马上就好，热腾腾上桌啦），删掉底部「两套主题 · 五款桌游 · 随时开局」；主包 168.6 KB；build/check/typecheck 通过；devtools `cli preview` 编译通过；④ 四次返工（设计稿 v2 落地）：用户用 `game-ui-design-workflow` 产出加载页设计稿并通过 → 按 S1 返工落地：ImageGen 水彩底图 → `src/images/boot_art.jpg`（780×1092，92.5 KB，`tools/prepare_boot_art.py` 生成）；字体子集 `src/fonts/zcool_kuaile.ttf`（15.5 KB）/ `baloo2_extra_bold.ttf`（3.2 KB）经 `wx.loadFont` 加载（失败回退系统圆体）；`main.ts` `drawLoading()` 按 v2 参数 Canvas 重绘（品牌胶囊 / 贴纸描边标题 / 糖霜进度条 + 糖粒 + 猫爪滑块 / 阶段文案 + 百分比气泡 / 版本微字），`build.mjs` 增 `src/fonts → dist/fonts`；主包 280.8 KB；build/check/typecheck 通过；devtools `cli preview` 编译通过（266.2 KB）；验收截图 `verify/S1_加载页_390x844.png`、`S1_加载页_375x812.png`、`S1_加载页_430x932.png`、`S1_对比_设计稿vs实装_加载页.png`；⑤ 验收：用户 2026-12-23 回复「S1 通过」（加载页 v2 + 大厅静态还原验收通过，进入 S2）。 |
| S2 主题运行时 + 资产管线 | ✅ 已通过 | 2026-12-23 | 通过（用户 2026-12-23 回复「S2 结论：通过」） | ① 主题资产管线：重写 `tools/assets.mjs`（materializeAsset：SVG→PNG 栅格化/位图复制）+ 新增 `tools/theme-pipeline.mjs`（读两套 manifest/packs → 校验必需 token/pack key（缺 key 回退默认主题+告警+自检）→ 物化主题封面与玩法品牌封面 → 生成 `src/generated/theme-meta.ts`）；② 主题运行时 `src/theme/`（types.ts + index.ts）：tokens→绘制样式（背景渐变/主色/文字色/圆角/解析后的 shadow/border/字体/封面）、`t(key, params)` 取词+插值+回退默认主题→基础文案→key 本身、`asset()` 资源解析、setTheme/setCurrentTheme/nextThemeId，未知主题/缺 key 一律告警回退默认主题不白屏；③ `src/main.ts` 去静态：THEMES/GAMES/LOBBY_TEXT 全部移除，大厅由运行时驱动（5 玩法标题/文案/封面随 pack 变：喵喵甜品屋↔珍宝阁、糖果工坊↔电力公司、喵喵林间↔林语秘境、喵喵庄园↔新大陆总督、爆珠糖屋↔爆珠工坊）；默认主题大厅与 S1 截图逐像素对比仅版本号不同（diff 2813/1316640 px）；④ 新增主题演示页（大厅左下角主题浮标进入）：样例=背景渐变/标题/tagline/封面卡/surface 卡片+tokens 胶囊+色板/主色按钮/ghost 按钮，点「切换主题 → 另一主题」即时换肤（背景/主色/文字色/圆角/封面/标题/文案同时变），返回大厅也已是新主题；⑤ 构建/校验：`build:minigame` 主包 706.0 KB（theme:check 缺 key 回退自检 27 路径+3 场景、缺 key 告警 0 条、物化封面 4 张）、`check:minigame` 通过、`typecheck` 通过、`vitest run` 258/258（含新增 `tools/test/minigame-theme.test.ts` 5 项）、`theme:check`/`vocab:check`/web `build` 通过；devtools `cli preview` 编译通过（TOTAL 675.6 KB）；浏览器预览壳 390×844/375×812/430×932 两主题截图见 verify/S2_*；⑥ 打开方式：开发者工具打开 `apps/minigame/dist` → 加载页结束进大厅（喵喵甜品屋）→ 点左下角主题浮标进演示页 → 点「切换主题 → 经典主题」→ 点「回到大厅」看整页换肤；⑦ 返工（大厅奶油可爱风重设计 v1 通过 → S2 返工落地）：用户用 `game-ui-design-workflow` 产出 `lobby` 设计稿 v1（`specs/minigame/prompts/pages/lobby.md` + `assets/pages/lobby-v1.png`，用户 2026-12-23「通过，按s2返工」→ `status: approved`）→ `main.ts` 第六/七节重写为 `renderLobby` 设计坐标缩放（`s=min(w/390,h/844)`，区块按 390×844 书写）+ `buildCreamPalette` 全 tokens 派生调色板 + `glossyPill`/`creamPill`/`drawGlossRect`/`drawGlossCircle`/`drawCreamDrip`/`drawStrawberrySticker` 奶油质感原语 + `addDesignHit` 设计坐标热区换算；新增 `tools/prepare_lobby_cover.py` → `src/images/lobby_cover.jpg`（1074×684，90.5 KB，水彩插画裁切 + 两侧模糊补宽 + 底部奶油渐隐）、`tools/prepare_fonts.py` → `src/fonts/zcool_kuaile.ttf`（369 glyph，55.1 KB，含 `BUILD_TAG` 字形）；`build.mjs` `BUILD_TAG='S2 返工：大厅奶油可爱风'`、`check.mjs` 必需产物增 `images/lobby_cover.jpg`；双主题自动换肤（经典主题古铜/砖红亮面 + 奶油胶囊，无插画封面时品牌封面居中 + 两侧拉伸）；加载页/演示页未改；`typecheck`/`build:minigame`（主包 858.3 KB）/`check:minigame`/`vitest`(258)/`theme:check`/`vocab:check`/web `build` 全绿；预览壳三机型 390×844/375×812/430×932 连拍（大厅喵喵→演示页喵喵→演示页经典→大厅经典→演示页经典）console error/warning 0；devtools `cli preview` 出码成功；截图 `verify/S2_大厅_喵喵甜品屋_*.png`、`S2_大厅_经典主题_*.png`、`S2_对比_设计稿vs实装_大厅.png`；仍 🟡 待验收（等用户对 S2 整步结论）；⑧ 返工（经典主题《珍宝阁》卡片误用《电力公司》UI）：用户反馈「珍宝阁里面怎么是电力公司的UI，改一下」→ 根因 `themes/classic_grid/packs/gems_core.json` 无 `brand` 字段，tagline 回退到主题 tagline（「竞拍电厂、囤积燃料、点亮整张版图」= 电力公司）且无品牌封面回退到主题封面 `cover_classic_grid.png`（电力公司）→ 新增 `themes/classic_grid/preview/gems-cover.svg`（720×960：羊皮纸 + 三层陈列柜 + 宝石切面 + 楷体「珍宝阁」），pack 顶层补 `brand`（tagline「收集宝石、购买宝石卡、赢得贵族青睐」+ preview.cover）→ 管线物化 `images/cover_classic_grid_gems_core.png`（147.6 KB）；`src/theme/index.ts` 新增 `PLACEHOLDER_GAME_TAGLINES`（爆珠糖屋「连锁爆珠，甜蜜加倍」/ 爆珠工坊「连锁爆珠，点亮工坊」），不再借用主题 tagline；`tools/test/minigame-theme.test.ts` 补断言（classic 珍宝阁 tagline 与品牌封面路径）；ART_LOG 补记；`theme:check`（classic 1424 KB）/`typecheck`/`build:minigame`（主包 1006.3 KB）/`check:minigame`/`vitest` 258/258/`vocab:check`/web `build` 全绿；devtools `preview` TOTAL 969.1 KB；重拍三机型双主题截图 `verify/S2_大厅_*.png` 与 `S2_封面_经典主题_珍宝阁_720x960.png`。⑨ 验收：用户 2026-12-23 回复「S2 结论：通过」；同日 `specs/minigame/contracts/style-contract.yaml` 由 `draft` 转 `approved`，`quickstart.md`/`tasks.md` 同步。 |
| S3 Canvas UI 组件库 + 页面骨架 | ✅ 已通过 | 2026-12-23 | 通过（用户 2026-12-23 回复「编译好了，S3 结论：通过」） | ① 组件库落地 `apps/minigame/src/platform/`（主题驱动、immediate-mode 每帧按状态重绘 + 收集热区）：`style.ts`（UiPalette 全由 tokens 派生：亮面/下唇/奶油/内凹/禁用态=textMuted 16% mix surface、遮罩 rgba(text,0.45)、Toast、圆角 rSm/rMd/rLg/rCard/rChip；两主题同一套组件换肤）、`icons.ts`（20 个 24 盒矢量图标）、`core.ts`（UiEnv：视口/安全区/capsuleRight/调色板/字体/热区/pressedId/clipRR/translate）、`router.ts`（Screen 接口 + ScreenRouter 页面栈 + 热区倒序命中）、`components.ts`（drawScreenBg 背景+柔光+点阵+糖粒、TopBar 胶囊让位、Avatar（首字/封面圆裁+角标）、Badge、Tag 5 tone、Button（primary/ghost/soft/danger × default/disabled/loading：按压下移 2px 收下唇、spinner、禁用无影灰底）、Chip（selected 粉亮面+白心/未选奶油+sub 副标）、Card（白贴纸圈+双层影+渐变+封面图+虚线卡+整卡热区）、ProgressBar（猫爪/爱心 knob）、TextInput（内凹+内影+focus 主色描边+闪烁光标）、BottomSheet（顶圆角 28+把手+遮罩+关闭钮+面板/关闭钮热区顺序）、Dialog（居中确认+遮罩取消）、Toast）、`scroll.ts`（ScrollView 状态机：拖拽跟手/越界 0.35 阻尼/释放惯性/越界回弹/glideTo）、`gallery.ts`（组件画廊 GalleryScreen + 二级页面 DetailScreen）；② 组件画廊（入口：主题演示页顶部新增「组件库」胶囊；画廊 TopBar「返回演示」/栈空回演示页）：主题切换条（当前主题/风格/主色/圆角 + 切换主题按钮）→ 按钮区（「点我 +1」计数 + Toast、ghost、soft「模拟加载」→ loading 1.5s → 加载完成 Toast、disabled「不可用」无热区、danger「重置计数」）→ 标签与头像（首字/封面圆裁+角标/小头像、5 种 tone Tag 自动折行）→ ProgressBar（第一条呼吸动画、第二条跟随点击计数；猫爪/爱心 knob）→ TextInput（点击聚焦 → `wx.showKeyboard`，`wx.onKeyboardInput/Confirm/Complete` 接管输入，支持中文、光标闪烁、聚焦时自动滚到键盘上方、完成/点别处收起并保留输入值）→ 横向 Chip 行（主题 5 个玩法标题，横滑 ScrollView 拖拽+惯性）→ Card（主题封面 + tagline 正文，整卡点击 Toast；虚线占位卡）→ 页面栈（「进入二级页面（router.push）」→ DetailScreen 可再 push 至第 4 层，TopBar「返回」/「返回上一页（pop）」出栈）→ BottomSheet（220ms 上滑入场；按住面板下拉跟手，<64px 松手回弹、>64px 或快速下滑关闭；遮罩 / 右上关闭钮 / 选项 / 「选好了」均可关闭并 Toast）→ Dialog（「清空计数？」确认/取消 + 遮罩取消）→ Toast（底部居中，1.8s 自动淡出）；整页纵向 ScrollView 拖拽+惯性，内容裁剪在 Home 条 + 版本微字之上；③ 安全区：TopBar 按 `wx.getMenuButtonBoundingClientRect` 让出胶囊（capsuleRight = w - left + 8），标题/副标题不压胶囊；底部内容视口裁剪到 h-safeBottom-26，版本微字由画廊自绘在弹层/遮罩之下；演示页顶部右侧标签同样为胶囊让位（有胶囊放不下时隐藏）；④ 预览壳 `/tmp/wxdev/mg/index.html` 补 mock：onTouchStart/Move/End/Cancel（mousedown/move/up + touch 事件换算逻辑坐标）、showKeyboard/hideKeyboard/onKeyboardInput/Confirm/Complete（底部模拟输入法输入条可输入中文）、getMenuButtonBoundingClientRect + `?capsule=1` 假胶囊；⑤ 校验：`tools/prepare_fonts.py` SOURCES 追加 `src/platform/*.ts` → 站酷快乐体子集 470 glyph / 72.4 KB；`tools/build.mjs` BUILD_TAG='S3：组件库 + 页面骨架'；`typecheck` 通过；`build:minigame` 主包 1107.1 KB（缺 key 告警 0）；`check:minigame` 通过；`vitest run` 268/268（10 files，新增 `tools/test/minigame-ui.test.ts` 10 项：ScrollView 状态机 7 项 + 两主题调色板 3 项）；`theme:check`（cat 1480 KB / classic 1424 KB）/`vocab:check`/web `build` 通过；`validate_project.py specs/minigame` → OK 0 warning；devtools `cli open` + `cli preview` TOTAL 1.0 MB（1,061,558 B）；⑥ 浏览器预览壳三机型全流程自动验证（CDP 真鼠标事件 + 画布文本探测）：390×844(ST54/SB34)、375×812(ST44/SB34)、430×932(ST54/SB34) 各 53 项断言全 PASS、console error/warning 0、各 28 张截图；覆盖按压反馈、Toast 出现/1.8s 消失、loading/disabled、横滑位移、弹层回弹/下拉关闭/关闭钮/遮罩/选项、「选好了」、弹窗确认+计数归零/取消、页面栈 push/pop、键盘唤起+中文「喵喵厨师」输入+完成收起、两主题换肤（底部/弹层/弹窗各看一遍）、返回演示；⑦ 打开方式：开发者工具打开 `apps/minigame/dist` → 加载页 → 大厅 → 左下角主题浮标进演示页 → 顶部「组件库」→ 按验收标准逐条点（画廊顶部首卡「切换主题」切经典主题再看一遍）；验收截图 `verify/S3_*.png`；⑧ 验收前小修：用户反馈主题演示页中间封面图要与大厅主卡一致 → `drawThemeDemo` 封面样例改用大厅同源同铺法（软萌=lobby_cover.jpg 满铺；经典=selectedGame.cover 适配+两侧拉伸 `drawLobbyCoverPanel`），角标改为「封面 · 与主页主卡同款」；typecheck/build/check 通过、预览壳截图两主题与大厅一致、devtools 重新编译；⑨ 验收：用户 2026-12-23 回复「编译好了，S3 结论：通过」（进入 S4）。 |
| S4 大厅主页 + 微信用户 | ✅ 已通过 | 2026-12-23 | 通过（用户 2026-12-23 回复「S4 结论：通过」） | ① 云函数 `apps/minigame/cloudfunctions/game/index.js`（+ package.json，wx-server-sdk ~2.6.3）：`getOrCreateProfile`（按 OPENID 在 `users` 集合建档：默认昵称「玩家+4 位号」+ 预设头像池随机；`doc(openid).set` 不手写 `_openid` 保留字段）/ `updateProfile`（昵称去控制字符与尖括号、12 字上限；头像须在池内或空串；空补丁拒绝；`updatedAt: db.serverDate()`）；`ensureUsersCollection` 捕获 -502005 自动建集合；返回 `{ok, profile, created}` / `{ok:false, error}`；`project.config.json` 增 `cloudfunctionRoot: cloudfunctions/`，构建复制 `src/cloudfunctions → dist/cloudfunctions` 并纳入 check；② 用户资料模块 `src/user/profile.ts`：启动 `initProfile(timeoutMs=1400)` 先读本机 `wx.getStorageSync('bgh.profile.v1')` 再静默调云函数；纯函数 `decideProfile(local, cloud, cloudOk)`（本机优先、云端补位、两边空则新建、云端不可用 → 本机模式）；`updateProfile(patch)` 先本地生效再后台推云；`sanitizeNickname`/`normalizeAvatar`/`avatarSrc`/`defaultNickname`/`randomNickname`/`pickDefaultAvatar`；`AVATAR_IDS` 12 个（fox cat panda frog tiger rabbit koala penguin octopus unicorn whale lion）；③ 头像资源：`tools/prepare_avatars.mjs` 把网页版 `apps/web/public/avatars/*.svg` 栅格化宽 144 → `src/images/avatars/<id>.png` 12 张 176.3 KB，构建前自动执行；④ 大厅弹层 `src/platform/sheets.ts`（复用 S3 组件库、调色板随主题）：主题面板（两张主题卡：封面缩略图/名称/风格/tagline/支持玩法/「当前主题」徽标；点卡立即换肤全页重绘并 Toast「已切换主题」，同主题「当前已是该主题」；按钮「主题演示」→ 关面板进演示页、「关闭」；遮罩/右上关闭/按住下拉 >64px 或快速下滑关闭，否则回弹）；资料面板（头像预览/昵称/积分、「随机一个」、昵称输入框调 `wx.showKeyboard` 接管输入、「首字」+12 预设头像网格选中主色圈+对勾、云状态「微信账号已静默识别 · 资料自动同步」/「本机模式 · 资料保存在本机」、取消/保存（保存中…）、空昵称 Toast「昵称不能为空」、成功按改动 Toast「昵称已更新」/「头像已更新」/「资料已保存」）；底部胶囊 Toast 1.8s 自动淡出；⑤ `src/main.ts` S4 交互：TopBar 真实头像+昵称+积分+铅笔圆钮，顶栏「主题」胶囊让出微信胶囊区，头像/昵称/铅笔与「我的」浮标 → 资料面板；房号输入条点按唤起键盘、只收数字≤6 位、闪烁光标、「加入」非 6 位 Toast「请输入 6 位数字房号」、6 位 Toast「房间功能即将开放」并收起键盘；5 玩法胶囊点选切换主卡片、横向滑动切上一款/下一款；主卡片封面/标题/tagline/meta 随玩法与主题变，「开一局」→「房间功能即将开放，敬请期待」、「玩法速览」→「玩法速览即将开放，敬请期待」；主题浮标「当前主题 · 喵喵甜品屋」与顶栏「主题」均可打开主题面板（打开前预加载两套主题封面）；加载页「初始化」阶段接入 openid 静默登录；⑥ 文案与字体：`src/theme/index.ts` BASE_TEXT 增 S4 键（lobby.points/invalidCode/joinSoon/createSoon/rulesSoon、nick.*、me.*、themes.*、avatar.* ×12）；`tools/prepare_fonts.py` SOURCES 追加 `src/user/*.ts` → 站酷快乐体 547 glyph / 86.1 KB；⑦ 校验：`typecheck` 通过；`build:minigame` 主包 1341.0 KB（含头像 12 张、cloudfunctions、字体）；`check:minigame` 通过；`vitest run` 278/278（11 files，新增 `tools/test/minigame-profile.test.ts` 10 项）；`theme:check`（cat 1480 KB / classic 1424 KB）/ `vocab:check` / web `build` / `validate_project.py specs/minigame` OK 0 warning；devtools `cli open` + `cli preview` 通过（TOTAL 1.2 MB / 1,288,215 B）；⑧ 浏览器预览壳三机型全流程自动验证（CDP 真鼠标事件 + 画布文本探测）：390×844 / 375×812 / 430×932 各 56 项断言全 PASS、console error/warning 0；另 `cloud=0` 本机模式 55/56（唯一 FAIL 为预期的「云函数调用失败」warning；资料仍可改、重进保持，面板显示「本机模式 · 资料保存在本机」）；截图 34 张与日志见 `verify/S4_*.png`、`verify/S4_自动验证日志.txt`；⑨ 验收前小修：资料面板副标题改为中性「改昵称 · 换头像 · 资料自动保存」、本机模式文案「本机模式 · 资料保存在本机」（避免未部署云函数时与「微信账号自动识别」矛盾），重建并复跑四轮全 PASS；⑩ 打开方式与注意：开发者工具打开 `apps/minigame/dist` → 加载页（初始化阶段静默建档）→ 大厅显示随机昵称（玩家+4 位号）与动物头像；**云函数需在开发者工具里对 `dist/cloudfunctions/game` 右键「上传并部署：云端安装依赖」后才会写云数据库；未部署时自动进入本机模式，资料保存在本机、同样可改名换头像并重进保持**；随后按验收标准逐条点；另：此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销该令牌；⑪ 验收期间返工（喵喵主题四玩法主卡片封面）：用户反馈「喵喵主题下糖果工坊的 UI 图不对，得有这个玩法的特点，画风要和喵喵甜品屋（厨师猫猫在烹饪）一样」→ 查明根因：`cat_patisserie` 四个 pack 无品牌封面（`gizmos_core` 无 pack），4 款玩法主卡片都回退扁平矢量主题封面 `cover_cat_patisserie.png`，仅喵喵甜品屋走预烘焙水彩 `lobby_cover.jpg`。用 game-ui-page-generator 生图（ImageGen edit 模式，参考图 `lobby_cover.jpg`，2496×1664 → 裁切 1074×684 PNG 归档 `specs/minigame/assets/covers/*-v2.png`）：v1 四张同款厨师帽橘猫被用户驳回（「厨师帽是给厨师戴的，换不同品种的猫」）→ v2：糖果工坊=暹罗猫（围裙+工具腰带+糖果拐杖扳手拉糖果机）、喵喵林间=缅因猫（飞行员护目镜+绿领巾+举放大镜观察）、喵喵庄园=布偶猫（背带工装裤+小草帽+小铲子）、爆珠糖屋=矮脚猫（针织小背心+抱大漩涡棒棒糖），无厨师帽，v1 置 stale；用户 2026-12-23「封面通过」。落地：`tools/prepare_lobby_covers.py` → `src/images/lobby_cover_{grid_core,habitat_core,island_core,gizmos_core}.jpg`（1074×684 q88，共 520.9 KB）；`main.ts` 新增 `LOBBY_ART_COVERS` / `lobbyArtCoverSrc()` / `lobbyArtCoverImage()`，`lobbyUsesArtCover()` 放开为 soft-cute 任一玩法，主卡片与主题演示页封面样例按当前玩法取整幅水彩面板（缺图回退 `lobby_cover.jpg`），`selectLobbyGame` / `themeAssetSources` 按玩法预加载，`theme-fab` 猫脸缩略图仍用 `lobby_cover.jpg`，经典主题不变；`check.mjs` 增 4.6 节校验四张 JPG；`typecheck` / `build:minigame` 主包 1862.7 KB（+520.9 KB）/ `check:minigame` 通过；devtools `cli preview` 重新编译；预览壳回归：S4 主流程三机型各 56/56 PASS、封面切换专项三机型各 15/15 PASS（主卡片随玩法换 4 张水彩封面、横滑循环、主题演示页封面与主页主卡同款、切经典主题仍显示珍宝阁/电力公司封面）、console 0；提示词 `prompts/covers/cat_patisserie-games.md`、资源清单 4 条 v2 置 approved，`validate_project.py` OK 0 warning；证据 `verify/S4返工_封面_*.png`、`verify/S4返工_喵喵主题_四玩法封面_v2_预览总览.png`、日志并入 `verify/S4_自动验证日志.txt`；⑨ 验收：用户 2026-12-23 回复「S4 结论：通过」（大厅主页 + 微信用户 + 喵喵四玩法封面验收通过，进入 S5）。 |
| S5 分包机制 + 注册表 + gems 只读棋盘 | ✅ 已通过 | 2026-12-24 | 通过（用户 2026-12-24 回复「通过，继续下一步」） | ① 分包机制：`tools/build.mjs` 新增 esbuild 打包 `src/games/gems/index.ts → dist/games/gems/game.js`（gems-core + engine-core + shared 打进分包，同主包 define/格式）+ 复制主题资产 `dist/games/gems/assets`（两主题 86 个文件 806.6 KB）；`dist/game.json` 写入 `subpackages: [{ name:'gems', root:'games/gems/' }]`；主包 `src/platform/game-loader.ts` `loadGameSubpackage`：`wx.loadSubpackage` + `task.onProgressUpdate` 单调进度，success 后轮询等分包注册（25×20ms）、已注册不重复加载；失败分类 `UNSUPPORTED` / `FAIL` / `TIMEOUT` / `NOT_REGISTERED`；② 注册表 `src/registry.ts`（GAME_REGISTRY 顺序、`isGamePlayable`、`getGameEntry`、`subpackageConfigs`）；分包入口 `src/games/gems/index.ts` 执行后注册 `__BGH_GAME_MODULES__['gems_core'] = { gameId:'gems_core', create(host) }`（分包顶层变量带 `bgh` 前缀，规避预览壳同作用域下 esbuild 重命名冲突导致主包闭包失效的问题；主包 `game-loader` 内 `globalScope()` 改名 `moduleRegistryScope()`）；③ `src/platform/game-shell.ts` 对局屏骨架（设计坐标 390×844：顶栏 + 对手条 + 横幅 + 主区 + 底部区 + 只读演示条，`computeGameShellLayout` / `drawGameShell` / `drawGameDemoBar`，两主题换肤）；④ gems 主题适配层 `src/games/gems/theme.ts`（两主题各 67 条词表：标题/资源/卡名/顾客名/层级名/事件文案/资产路径；资产由主题管线物化到 `src/generated/gems-theme-data.ts` + `src/games/gems/assets/{cat_patisserie,classic_grid}`）；⑤ 渲染器 `src/games/gems/renderer.ts`（约 800 行）：真实画出 gems 初始盘面——3 层甜品柜（每层 4 张卡 + 层标签 + 盲盒余牌计数）+ 银行 6 种资源 + 美食家（顾客）横条 5 位 + 对手条 + 播报条 + 我的资产区（美味星 / 手牌上限 / 常备 / 6 格资源 / 预留篮 3 槽）；卡片含分数徽标、奖励图标、卡面图、费用（≤3 项单行、4 项 2×2）；只读演示条「初始 / 中盘 / 终局」+「换主题」（对局中换肤即时重绘、重建词表并重载新主题图片）；左上返回圆钮回大厅；背景与 H5 一致用主题背景渐变（不铺 table.png）；⑥ fixtures `src/games/gems/fixtures.ts`：用真实 gems-core 确定性扫描种子 `bgh-gems-0..95`，单循环同时捕捉初始 / 中盘（我方回合开始、round 10..15 资源最丰富且优先带金卡）/ 终局（首次 finalRoundTriggered 仍在 MAIN_ACTION，末位玩家触发则作废），实测命中种子 65（初始 round1；中盘 round15 我方已购 4 张、预留 [t3-15,t3-17]、资源 8、常备 3、金卡 4、事件 30 条；终局 round28、6 分，终局横幅「栗子 已收集 17 美味星，本轮结束后结算！」）；全失败回退初始盘面并 `console.warn`；⑦ `src/main.ts` S5：大厅「开一局」→ 分包加载遮罩（进度卡片 + 百分比 + 文案，接近完成时「马上就好，准备开局啦…」）→ 进入对局屏；失败卡片（重试 / 返回大厅，4 类错误文案）；遮罩拦截下方大厅点击；对局中换主题走 `switchThemeTo` 的 game 分支；⑧ 构建/校验：`build:minigame` 主包 1892.8 KB（1.85 MB / 4 MB）+ gems 分包 920.9 KB（合计 2813.7 KB）；`check:minigame` 通过（新增 4.7 节：subpackages 配置、分包含 `gemsCorePlugin`/`gems_core`/`__BGH_GAME_MODULES__`、两主题资产目录各 ≥30 文件、主包不得含 gems-core 代码且必须含 `__BGH_GAME_MODULES__` 与 `loadSubpackage`）；`typecheck` 通过；`vitest run` 12 files / 293 tests passed（新增 `tools/test/minigame-s5.test.ts` 15 项）；`theme:check` 0 缺 key 告警；`prepare_fonts.py` 重跑 zcool_kuaile 566 glyph / 89.1 KB；devtools `cli open` + `cli preview` 编译通过（TOTAL 2.6 MB / 2,741,131 B；main 1.8 MB / 1,835,411 B；/games/gems/ 884.5 KB / 905,720 B，分包被正确识别）；⑨ 浏览器预览壳三机型自动验证（CDP 真鼠标事件 + 画布文本探测 + 像素截图）：390×844 / 375×812 / 430×932 各 37/37 PASS（会话 A 主流程 26 项：加载进度 → 初始 / 中盘 / 终局 → 换主题经典《珍宝阁》→ 再换回喵喵 → 返回大厅 → 再进不重复 `loadSubpackage`；会话 B 慢速 `?subslow=1` 3 项：进度 9→90% 逐级；会话 C 失败 `?subfail=1` → 重试成功 → 返回再进 5 项；会话 D 失败 → 返回大厅 → 再开成功 3 项）；截图 `verify/S5_*.png`（19 张）与日志 `verify/S5_自动验证日志.txt`；⑩ 打开方式与提醒：开发者工具打开 `apps/minigame/dist` → 加载页 → 大厅点《喵喵甜品屋》→「开一局」→ 看加载进度卡片 → 进入对局屏；点底部「中盘」「终局」切换三张只读盘面；点「换主题」看经典主题《珍宝阁》（再点换回）；点左上角返回圆钮回大厅；加载失败时卡片上有「重试 / 返回大厅」；**云函数 `dist/cloudfunctions/game` 仍需在开发者工具里右键「上传并部署：云端安装依赖」**；此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销；⑪ 验收：用户 2026-12-24 回复「通过，继续下一步」（分包机制 + 注册表 + gems 只读棋盘验收通过，进入 S6）。 |
| S6 gems 完整单机对局 + 结算 | ✅ 已通过 | 2026-12-24 | 通过（用户 2026-12-24 回复「通过，继续下个」；含 S6 返工 1 准备页/弹幕/常备自适应、返工 2 回合倒计时/超时托管/我回来了） | ① 主题词表扩展（S6）：两主题 `packs/gems_core.json` 各 109 条词表（新增 AI 昵称 `vocabulary.botNames`：喵喵=小满/栗子/阿柚，经典=云舟/墨白/青禾；`common.clear/cancel/gotIt`、`game.exit.stay/bodySolo`、`game.toast.*` 8 条、`game.hint.*` 4 条、`game.result.summary/duration/line/tieChampion/tieBreak`、全部 20 个引擎错误码 `game.err.*` 各一条主题化文案）；`tools/theme-pipeline.mjs` 输出 `botNames`，`src/games/gems/theme.ts` 增 `botNames` / `errText(code)`（缺 key 回退 `INVALID_ACTION`）；`tools/prepare_fonts.py` SOURCES 追加 `themes/*/packs/*.json` 与 `src/generated/gems-theme-data.ts`，站酷快乐体子集 1124 glyph / 190.9 KB，分包词表/播报/弹层全部用主题字体不再缺字；② 单机会话 `src/games/gems/session.ts`（新建）：固定 4 席（p1=本机玩家昵称，空则主题「你」；p2..p4=主题 AI 昵称，不足回退 AI-N）；`newGame(seed?)` 用 `solo-${Date.now()}-${rand36}` 重开；`submit(action)` 先校验非 GAME_OVER/是否我方回合，再走 `gemsCorePlugin.applyAction`，失败返回 `{ok:false,errorCode}` 不改状态，成功写事件（seq 从 1 递增）、stateVersion 自增、`checkGameEnd` 写 ended/rankings；`botStep()` 走 `pickBotAction` + 兜底（策略抛错或被拒时用 `getValidActions` 第一项合法操作，避免托管卡死）；`validActions()/canDo()` 按 stateVersion 缓存；`view = getPlayerView(state,'p1')`；③ 渲染器 `src/games/gems/renderer.ts` 全量重写（约 2900 行，真实对局）：点银行食材选 1 种/再点 2 份（仅唯一选中且银行≥4）/再点取消、最多 3 种，选食材时浮动确认条顶替播报条（已选 chips + 规则提示 + 清空/收集按钮，非法时收集置灰且硬点提示）；点明牌/预留卡开卡牌详情 BottomSheet（原价费用、逐项常备抵扣算式、金卡补足、来源标签、预留/购买按钮，不可买时置灰并 Toast 差多少）；点盲盒层牌堆→盲抽确认框（抽后预留一张暗牌 +1 金）；素材超 10 或内核要求弃牌→步进器弹窗（−/+、需放回 n 份、确认放回）；满足美食家→多选一弹窗（默认首位、可切换、确认招待）；点对手条/美食家卡片→详情弹窗；点播报条→对局记录弹窗（倒序 #seq、图片/文字混排、可拖动滚动）；左上返回→离开确认（继续玩/离开），结算后返回/返回大厅直接回主页；Toast 2 秒；结算页（主题背景渐变 + 胜利装饰图 + 标题/副标题 + 4 人名次列表（冠军星徽、头像/首字、昵称+「你」标签、甜品/珍宝张数、分数+单位）+ 本局小结（用时 N 分钟·共 R 轮、{我}：甜品 x + 美食家 y、张数/位数、常备、并列冠军/同分提示）+ 再来一局/返回大厅）；结算页重新发牌回到第 1 轮；AI 托管（DEBUG 140ms / 正常 620ms；失败重试 ≤3 次）；仅在预览壳注入 `__BGH_TEST__` 时暴露只读 `__bghGemsDebug.snapshot()`（含 hits 语义 id：bank/card/deck/reserved/patron/opp/confirm/ticker/scrim/sheet/blind/discard/patron/detail/log/exit/result 等）；`onThemeChanged` 切词表重建；`dispose()` 释放定时器；④ 外壳接线：`src/platform/game-shell.ts` 顶栏返回改为 `model.onBack ?? env.exitToLobby`（对局中先弹离开确认）；`src/main.ts` `renderGame` 仅在渲染器有 `getDemoBar` 时画演示条、其后 `renderOverlay(makeGameSlotApi(env, layout))`；`exitGameToLobby`/替换渲染器前调用 `dispose()`；`onTouchStart/Move/End/Cancel` 在 game 阶段转发 `onPointerDown/Move/Up/Cancel`（对局记录拖动滚动）；`BUILD_TAG` 改为「S6：gems 完整单机对局 + 结算」；⑤ 校验与测试：`tools/check.mjs` 4.7 节提升为 S6（分包必须含 `pickBotAction`/`GemsSession`/`__bghGemsDebug`，主包禁止 `GemsSession`/`createGemsSession`）；S5 中旧只读演示条渲染器冒烟移除（fixtures 单测保留 14 项）；新增 `tools/test/minigame-s6.test.ts` 6 项（4 席与 AI 昵称/同种子确定与再来一局/NOT_YOUR_TURN 与非法错误码不改状态/完整自动打到 15 分终局 rankings 名次分数与事件 seq/GAME_OVER→newGame；两主题 109 条词表与 errText/botNames/模板插值；渲染器冒烟用调试快照语义 id 真点击走完 AI 托管→选食材确认条→卡牌详情→预留→对局记录拖动→自动打到终局→结算→再来一局）；`typecheck` 通过；`vitest run` 13 files / 298 tests 全绿；`theme:check` 0 告警、`vocab:check` 通过；⑥ 构建与官方预览：`build:minigame` 主包 1995.5 KB + gems 分包 988.9 KB（合计 2984.4 KB）；`check:minigame` 通过；devtools `cli preview` 通过（TOTAL 2.8 MB / 2,886,574 B；main 1.9 MB / 1,940,097 B；/games/gems/ 924.3 KB / 946,477 B）；⑦ 浏览器预览壳三机型全流程自动验证（CDP 真鼠标事件 + 调试快照语义点击）：390×844 40/40 PASS、375×812 38/38 PASS、430×932 38/38 PASS，console error/warning 0；覆盖：喵喵主题完整一局含非法拦截（买不起点购买 Toast、只选 1 种硬点收集 Toast 且状态不变、AI 回合点食材「还没轮到你哦」）、选食材确认条、盲抽、预留卡详情、美食家/对手详情、对局记录多回合拖动滚动、离开确认「继续玩」、终局倒计时横幅、结算页名次分数与引擎一致+「你」标签+本局小结、再来一局重新发牌（第 1 轮/分数归零/新种子）、打完第二局「返回大厅」回主页；大厅主题面板切「经典主题」→ 再打完整一局（云舟/墨白/青禾、声望/宝石/预留匣/折扣/贵族、标题「对局结束」）→ 返回大厅；截图 25 张 `verify/S6_*.png`（含两主题终局结算各一张、三机型初始与结算）、日志 `verify/S6_自动验证日志.txt`；⑧ 验收期间修复：AI 托管增加合法操作兜底与有限重试（修复偶发 AI 停步）；返回圆钮改为渲染器接管；字体子集纳入主题词表；补齐 `game.err.NOTHING_TO_DISCARD`/`INVALID_DISCARD` 两条缺 key；⑨ 打开方式与提醒：开发者工具打开 `apps/minigame/dist` → 大厅《喵喵甜品屋》→ 点「开一局」直接进入真实对局（不再有只读演示条）：点下方银行 6 个食材圆钮选 1/2/3 种 → 播报条位置变成确认条 → 点「收集！」；点任意明牌看费用详情 → 可「放进预留篮」或「购买」；点左侧卡通层牌堆 → 盲抽确认；点播报条看「对局记录」（可上下拖）；点对手卡片/顶部美食家看详情；食材超 10 或满足美食家会自动弹「放回食材 / 招待美食家」；终局横幅后进结算页 →「再来一局」/「返回大厅」；对局中左上返回圆钮 → 离开确认；大厅右上「主题」切到经典主题后再点「开一局」可玩《珍宝阁》词表版；**云函数 `dist/cloudfunctions/game` 仍需在开发者工具里右键「上传并部署：云端安装依赖」**；此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销；⑩ 待验收：请回复「S6 结论：通过」或「🔴 驳回：原因」；⑪ **S6 返工（2026-12-24 用户反馈后当日完成）**：用户反馈 ① 常备 5 种齐全时最后一个可能越出资产区看不到 ② 点「开一局」直接开局，缺 Web 版的开局准备（添加机器人、选每回合时间、邀请好友）③ 需要局内聊天 + 有人说话飘弹幕。改动：【常备自适应】`renderer.ts` 新增 `row1LeftEnd/bonusRowPlan/computeBottomHeight`：一行放得下 → 靠右；4~5 种放不下 → 整行换到独立第二行（必要时压缩字号 10.5/18 高/gap 3），`computeBottomHeight` 溢出时底部面板 +22 设计像素（`buildModel.bottomHeight` 按当前常备数动态计算），`drawAssets` 重写 row1/row2 全量绘制无 break 截断；DEBUG 记录 `layoutDebug.{bonusOverflow,bonusChips}` 供验收断言；【准备页】渲染器 `mode: 'room' | 'game'` 初始 room、占位会话 + `roomBots/roomTarget/roomTimeout`（选项取自 `gemsCorePlugin.meta.configOptions`）、`addRoomBot/removeRoomBot/doInvite/startRoomGame`（按 `{selfName,botNames,playerCount,config}` 重建 `createGemsSession` 并 kickAi）、`renderRoom` 整屏绘制（顶栏返回 + 头部卡片（`game.room.title` + `lobby.meta`）+ 席位卡片（自己=店长/阁主+你、机器人行+移除、空位虚线「添加机器人」、邀请好友按钮、hostHint）+ 配置卡片（目标分 3 档、每回合时间 4 档分段）+ 底部主按钮（canStart 时 开张营业/开始对局，否则「至少再来 1 位玩家」禁用 + Toast）+ 准备页 Toast）；`isFullScreen()/renderScreen()` 接入 `game-shell.ts`/`main.ts`（整屏分支渲染）；`onThemeChanged` 重置 roomBots；【聊天弹幕】`chatLog/chatOpen/chatDraft/chatKbOpen/danmaku/danmakuTimer`、`pushChat/sendChat/maybeBotChat/openChatInput/closeChatInput/closeChatPanel/toggleChat/onKeyboardInput/Confirm/Complete`、`drawChatPanel`（顶部抽屉：标题+关闭、输入行置顶（键盘不遮）+发送按钮+光标、消息列表最新在下、空态 `game.chat.empty`、自身 accentDark）、`drawDanmaku`（main 区上 3~N 条泳道，右→左 `x=vx+vw+6-p*(vw+pw+24)`，自身 primary 底，对方 S 底 accent 描边，寿命 5200+len*90ms，33ms 定时器帧刷新，纯视觉不登记热区；聊天面板打开时收起弹幕）；播报条右端「聊天」按钮：`game-shell.ts` 新增 `ShellTickerButton{tickerButton}`、`shellTickerButtonRect` 与 `drawGameShell` 播报条小胶囊（图标 `icons.ts` 新增 `chat` 气泡），`renderOverlay` 同几何补 `chat:open` 热区；`game-shell.ts` `GameMountHost` 新增 `showKeyboard/hideKeyboard/shareInvite`，`GameRendererInstance` 新增 `isFullScreen/renderScreen/onKeyboard*`；`main.ts` `kbOwner` 键盘归属 + `getGameHost` 三方法（`wx.showKeyboard/wx.hideKeyboard`、`shareInvite` try `wx.shareAppMessage` → `wx.setClipboardData` → 'none'）、`renderGame` 整屏分支、`onKeyboardInput/Confirm/Complete` game 分支、`exitGameToLobby` 收键盘；`maybeBotChat` 接入 `aiTick`（首句必发，其后冷却 4500ms 且 `session.seq % 11 === 0`，按主题 `botChat` 短语轮转）；`playAgain`/`dispose` 清理；DEBUG 增 `grantAllBonuses()`（往 `purchasedCards` 追加 5 种 bonus 占位卡以便验收 5 常备）、`snapshot` 增 `mode/room/config/chat/layoutDebug`；【词表】两主题 `packs/gems_core.json` ui 109→132 条（+23：开张准备/开局准备、members、host、bot、addBot、removeBot、invite、start、needMore、configTarget、configTimeout、minutes、targetOption、hostHint、shareTitle、inviteToast、inviteCopied、inviteSolo、chat.entry、title、placeholder、send、empty 等）、新增 `botChat` 8 条/主题；`theme-pipeline.mjs`/`GemsThemeData`/`GemsTheme.botChatLines` 接线；`prepare_fonts.py` 重跑 1145 glyph / 195.1 KB；【测试与构建】`tools/test/minigame-s6.test.ts` 扩展：词表 132 条断言 + room/chat key、准备页完整流程（默认 3 机器人/移除→needMore 禁用/加回/切换 target·time/邀请 Toast/开张营业→4 席 config）、常备 5 件（`grantAllBonuses` → overflow=true、5 chips 顺序 res_1..res_5 且 x≥18 且 x+w≤372、bottomHeight=205、文本含 +1）、聊天（面板/键盘唤起/输入/确认发送/记录与弹幕/过期消失/关闭/AI 发言弹幕/终局记录仍在）、经典主题 2 人局 18 分 180 秒准备页→config 生效；`tools/check.mjs` 4.7 分包 marker 追加 `renderScreen/onKeyboardConfirm/bonusRowPlan/game.chat.entry/game.room.invite`，主包追加必须含 `isFullScreen/renderScreen/shareAppMessage`；`BUILD_TAG`=「S6返工：准备页 + 局内聊天弹幕 + 常备自适应」；`typecheck` 通过、`theme:check` 2 套 0 告警、`vocab:check` 通过、`vitest run` 13 files / 299 tests；`build:minigame` 主包 2003.6 KB + gems 分包 1020.6 KB（合计 3024.3 KB）、`check:minigame` 通过；devtools `cli preview` 通过（TOTAL 2.8 MB / 2,910,694 B；main 1.9 MB / 1,952,070 B；/games/gems/ 936.2 KB / 958,624 B；期间开发者工具旧进程编译报 uv_cwd，重启开发者工具后通过）；【三机型自动验收（返工版）】390×844 61/61 PASS、375×812 59/59 PASS、430×932 59/59 PASS，console error/warning 0；新增覆盖：准备页（文案/热区/默认 3 机器人/邀请好友 Toast/逐个移除→1 人禁用硬点不进对局/加回/切 18 分·3 分钟再改回/开张营业进对局 config 生效）、常备 5 种全可见（`layoutDebug` 5 chips 全部落在 18~372 内 + 5 个 `+1` 文本）、播报条「聊天」按钮与热区、聊天面板/唤起键盘（预览壳 mock 输入法）/打字同步草稿/Enter 发送（记录 + 弹幕 + 键盘收起 + 输入框清空）/关闭面板后自己的弹幕飘过/约 6 秒后弹幕消失记录仍在/AI 对手本局至少发言一次且弹幕飘过、经典主题 2 人局 18 声望 3 分钟准备页→配置生效且对手仅云舟→打完结算（冠军≥18，2 位名次）；截图 24 张 `verify/S6返工_*.png`（三机型：准备页/邀请提示/少人禁用/常备 5 种/聊天面板/输入中/我的弹幕/机器人弹幕/经典准备页/结算），日志 `verify/S6返工_自动验证日志.txt`；【⑫ 打开方式与提醒（返工版）】开发者工具打开 `apps/minigame/dist` → 大厅《喵喵甜品屋》→ 点「开一局」先到「开张准备」页：点机器人行的「移除」/虚线「+ 添加机器人」调人数（至少留 1 位机器人才能开张）、点「邀请好友」发邀请、点「12/15/18 美味星」与「1/2/3/5 分钟」调难度 → 点「开张营业」进入对局；对局中把 5 种常备凑齐时，常备会换到资产区第二行全部显示；点播报条右端「聊天」按钮打开聊天面板 → 点输入框弹键盘打字 → 发送后消息进入面板且自己的话在顶部飘弹幕；AI 对手（小满/栗子/阿柚）行动时也会说一句话并飘弹幕；大厅「主题」切到经典主题后准备页会变成《珍宝阁》的「开局准备/阁主/声望」版本；**云函数 `dist/cloudfunctions/game` 仍需在开发者工具里右键「上传并部署：云端安装依赖」**；此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销；⑬ 验收：用户 2026-12-24 回复「通过，继续下个」（S6 返工版验收通过，进入 S7）。 |
| S7 云函数房间联机 + 房间页 | ✅ 已通过 | 2026-12-24 | 通过（用户 2026-12-24 回复「通过，继续s8」） | ① 房间内核 `src/online/room-core.ts`（构建期 esbuild 打成 `cloudfunctions/game/room-core.js`，云函数与预览壳共用同一份）：`createRoomEngine({store, now, genCode, genSeed, random, offlineGraceMs=15000, games})`，动作 `createRoom/joinRoom/leaveRoom/readyRoom/updateRoomConfig/addBot/removeBot/startRoom/move/sync/myRoom/rematch`；6 位房号、2~4 席、乐观锁 `mutate` 重试 ≤8 次、`tick` 对机器人 / 已离开 / 离线 >15 秒 / 回合超时者自动 `autoStep`（`pickBotAction` → 回退合法操作第一项，单次 ≤80 步）；`PublicRoom` 只返回自己的 `playerView` + 公开事件 + 自己合法操作（不含对手档案/手牌、不含随机种子、`seed=''`）；`sync/move` 刷新 `lastSeenAt`（3 秒节流）；离开：等候/结算中移除并转移房主，对局中标 `left=true` 由服务端代管；`rematch` 仅房主、结算→等候、保留机器人、房主已准备其余未准备；② 云函数 `cloudfunctions/game/index.js`：`init` + `createCloudRoomStore`（`rooms` 集合、按 openid 记录 userRoom）+ `ROOM_ACTIONS` 转发内核，不依赖 wx-server-sdk 于内核；③ 客户端 `src/games/gems/online.ts` 的 `OnlineGemsSession`（实现 `GemsSessionLike`）：`applyRoom` 时钟偏移（差 >3 秒直接设、否则 0.6/0.4 平滑）、`turnDeadlineLocal()=turnDeadline-offset`、`submit` 本地校验回合/终局后同步返回 `{ok:true}` 并置 `busy`（并发双点只发一次），`move` 请求载荷 `{code, gameAction}`（避免与云调用顶层 `action:'move'` 键名冲突，内核同时兼容对象型 `data.action`），失败 `onError(code||'NETWORK')`；错误码映射 `game.remote.err.*`；④ 渲染器 `src/games/gems/renderer.ts` 增联机模式 `mode: 'room' | 'game' | 'online-room'`：`renderOnlineRoom` 整屏房间页（标题 + 大房号 + 复制房号 + 分享房号 `wx.shareAppMessage` query `room=房号` + 席位列表含机器人 + 房主可改目标分/每回合时间、增删机器人 + 成员只读 + 准备/取消准备 + 房主「开张营业/开始对局」+ 离开房间确认（对局中提示「离开后由 AI 代班」）+ 非房主再来一局提示）；`enterOnlineGame / onlineSync / armOnlinePoll（正常 2 秒、DEBUG 550ms）/ stopOnline / leaveOnlineAndExit`；联机对局对手回合显示「等 XXX 烘焙中…」+ 倒计时，但本地不触发托管（由服务端 `tick` 代打）；联机结算/再来一局/返回大厅走房间状态；`ensureImages` 按需加载成员头像；`debugSnapshot()` 联机含 `online` 子对象；⑤ 主包接线 `src/main.ts`：大厅「开一局」→ `callGameCloud('createRoom',{gameId,config:{}},6000)` 成功进房间页，业务失败 Toast `lobby.joinErr.*`，云不可用 Toast「云端房间暂不可用，先单机开一局吧」并回退单机；大厅「加入」6 位房号 → `joinRoom`；分享直达/杀进程重开：启动 `probeResumeRoom()` 读 `wx.getLaunchOptionsSync/getEnterOptionsSync().query.room` 与 `myRoom` 自动恢复或自动加入；`getGameHost` 增 `callCloud/getLaunchContext/copyText/exitToLobby`；⑥ 两主题词表各 138→178 条（+40 条 `game.remote.*`：标题/房号/复制/分享/复制成功/分享标题/邀请失败/房主与成员状态/准备/取消/已就绪/未就绪/离线/添加机器人/空位/等候就绪/等房主再来一局/等对手回合/对手离线/离开标题与正文（单机/联机对局中）/继续等待 + 13 条 `game.remote.err.*`），两主题口吻独立（喵喵：店长/联机甜品屋/美味星/猫猫伙伴/开张营业；经典：阁主/联机对局/声望/等待阁主开局/未就绪）；字体子集重跑（zcool_kuaile 1152 glyph / 196.1 KB）；⑦ 校验与测试：`tools/check.mjs` 增 S7 段（分包 marker `OnlineGemsSession/renderOnlineRoom/online-room/online:start/online:ready/online:copy/online:share/online:addBot/online:leaveGo/leaveOnlineAndExit/game.remote.*/rematch`；主包必须含 `callGameCloud/getLaunchContext/createRoom/joinRoom/myRoom/getLaunchOptionsSync/copyText/setClipboardData`，禁止含内核 `createRoomEngine/createMemoryStore/RoomDoc/autoStep`；云函数 index.js 含 `ROOM_ACTIONS/createRoomEngine/room-core/createCloudRoomStore`、`room-core.js` 含内核且不含 `wx-server-sdk/wx.cloud/getWXContext`）；`tools/test/minigame-s7.test.ts` 扩至 15 项（词表 178/remote key/插值/错误分类、OnlineGemsSession 时钟偏移与回合/并发去重/服务端拒绝/NETWORK/GAME_OVER、结算房间 ended+rankings、房间内核 15 项动作流程与隐藏信息隔离）；`vitest run` 14 files / 315 tests 全绿；`typecheck`、`theme:check`（0 缺 key）、`vocab:check` 通过；⑧ 构建与官方预览：`build:minigame` 主包 2074.2 KB + gems 分包 1065.3 KB（合计 3139.5 KB）；`check:minigame` 通过；devtools `cli preview` 通过（TOTAL 2.9 MB / 2,990,323 B；main 1.9 MB / 2,006,151 B；/games/gems/ 961.1 KB / 984,172 B；期间旧进程编译报 uv_cwd，重启开发者工具后通过）；⑨ 浏览器预览壳多账号联机自动验收（mock 云与云函数共用同一份 `room-core.js`，支持多 openid 窗口、服务端时钟推进 `/api/clock`）：390×844 / 375×812 / 430×932 三机型各 **40/40 PASS**，console error/warning 0；覆盖：双端建房/6 位房号/复制/分享（query=room=房号、标题含房号）/输入房号加入/双端席位与准备状态/权限（成员不能改配置、不能开局）/配置同步（目标分 18→12、每回合时间 3→1 分钟）/机器人增删同步/准备与取消/开局双端同时进对局/隐藏信息隔离（无 decks、无 seed、对手快照不含预留牌）/双端轮流真实点击打到结算（约 60 步、28 轮，双端名次一致）/非房主再来一局提示/房主再来一局回房间页（机器人保留）/离开确认（继续等待、离开，房主转移）/与机器人开局/杀进程重开自动恢复对局/服务端时钟推进 185 秒回合超时自动代打并把倒计时重置为 180/对局中返回弹联机离开确认（含「代班」）/B 关窗模拟掉线 + 推进 16 秒 → A 的轮询触发服务端代打 B/B 重开自动恢复同步/`?room=房号` 分享直达自动加入/同房间一端喵喵一端经典主题各自显示独立文案与目标分；截图 71 张 `verify/S7_*.png`（含三机型房间页/复制/分享/成员等待/配置同步只读/三人含机器人/全员就绪/联机对局双端/对手回合等待/结算双端/离开确认/重开恢复/超时托管/掉线与恢复/分享直达/经典主题房间），日志 `verify/S7_自动验证日志.txt`；⑩ 验收期间修复：`move` 载荷顶层 `action` 被游戏操作对象覆盖导致云函数判未知动作（改传 `gameAction`）；房间页成员头像未加载（`ensureImages` 补成员头像）；⑪ 打开方式与提醒：先把 `dist/cloudfunctions/game`（含 `index.js`、`room-core.js`、`package.json`）在开发者工具右键「上传并部署：云端安装依赖」；用「多账号调试」开 A/B 两个窗口：A 点《喵喵甜品屋》→「开一局」→ 看到 6 位房号（可复制/分享）→ B 在大厅输入房号点「加入」→ B 点「准备」→ A 点「开张营业」双端进入对局；结算后房主点「再来一局」；对局中关掉一端再打开会自动回到原对局，离开/掉线超 15 秒由 AI 代班；此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销；⑫ 验收：用户 2026-12-24 回复「通过，继续s8」（S7 验收通过，进入 S8）；同日代码已推送至 https://github.com/leandroliu0801-sys/minigames（main 57d97b0）。 |
| S8 爆珠发明 gizmos-core + 两主题 | 🟡 待验收（含素材填充 / 全卡面 / 交互返工） | 2026-12-24 | 待用户回复 | ① 内核 `packages/games/gizmos-core`：把 `duel/src/games/gizmos/` 规则第 3 版 + 3 档 AI + 卡池改成 `GamePlugin`（`gizmosCorePlugin`，id `gizmos_core`，2–4 人，难度 `easy/normal/hard`，每回合 60/120/180/300 秒）；玩家视图 `GizmosPlayerView`（phase `action/research/extra-file/extra-research/choose-color/ended`、gemPool、三层展示区 display、deckCounts、researchPool/researchLevel、buildOptions、rankings）；初始升级 `{storage:1, research:3, gemLimit:5}`；卡池按等级 1/2/3 共 72 张（`ALL_CARD_IDS.length=72`，3 级 24 种每局洗入 16 张），每玩家一张起始卡 `start-p<n>`；终局条件：某玩家 ≥16 张发明 或 ≥4 张 3 级卡，或牌堆与展示区全空；规则单测 49 条；② 房间内核 `src/online/room-core.ts` → `cloudfunctions/game/room-core.js` 注册 `ROOM_GAME_PLUGINS.gizmos_core`，`move` 读 `data.gameAction`，机器人/离线/超时由服务端 `tick` 代打；③ 两主题 `packs/gizmos_core.json`（喵喵《爆珠糖屋》/经典《爆珠工坊》）：标题+标语（喵喵「连锁爆珠，甜蜜加倍」/经典「连锁爆珠，点亮工坊」）、4 种资源 label/short/颜色、73 个卡名（含起始卡）、6 类卡型名、触发模板 ≥10 / 效果模板 ≥20、机器人名与台词各 ≥3、关键 UI key、日志模板 ≥20、品牌 `brand.tagline`；`GizmosTheme`（`src/games/gizmos/theme.ts`）全部卡牌 `triggerText/effectText` 非空且无 `{占位}`，`formatEvent` 覆盖 BUILD_CARD/PICK_GEM/RESOLVE_RESEARCH 等，未知事件返回空数组，`errText` 缺 key 回退 `game.err.INVALID_ACTION`，未知主题回退 `cat_patisserie`；④ 主题资产：两主题 `themes/*/assets/gizmos_core/` 各 ≥15 个 `.svg`，构建期物化到 `dist/games/gizmos/assets/<themeId>/`（`GIZMOS_THEME_DATA`）；**缺素材清单**：两主题暂无卡牌插画（cardArt*），卡面以分数色条 + 主题字体文字占位；喵喵主题暂无 gizmos 专属大厅品牌封面，复用带水印猫的主视觉封面；⑤ 小游戏分包 `src/games/gizmos/`：`index.ts` 注册 `GameGlobal.__BGH_GAME_MODULES__.gizmos_core`（esbuild `format:'iife'`，避免顶层 `var K` 与主包冲突）；`session.ts` 单机 `GizmosSession`（4 席 p1..p4、固定/随机种子重开、`botStep` AI 托管失败回退合法操作第一项、终局写 rankings 降序）；`online.ts` 联机会话；`renderer.ts` 对局屏（爆珠池、三层展示区、牌堆计数、我的资产/升级/手牌上限、研究选层与研究区、卡牌详情抽屉（建造/存档）、档案夹列表、颜色选择、额外研究/额外存档、播报条、倒计时、托管条「AI 先来帮你行动～」+「我回来了」、对局记录、聊天弹幕、离开确认、结算页（本局结算/本局小结/冠军徽章/再来一局/返回大厅，联机仅返回大厅 +「等店长开张下一局…」）、在线房间页（房号/复制/分享/席位/增删机器人/难度与每回合时间/准备/开始）），与 gems 共用同一 GameShell 风格；热点 id 完整（`gem:*`、`card:*`、`deck:*`、`act:archive/act:built/act:research/act:pass`、`sheet:build:<i>/sheet:file`、`research:1|2|3`、`research:card:*`、`extra:*`、`color:*`、`list:*`、`online:*`、`room:*`、`result:*` 等）；调试钩子 `__bghGizmosDebug`（`snapshot()` / `shortenSelfTimer(s)`）；⑥ 主包大厅第 5 个胶囊启用为可玩（两主题分别显示《爆珠糖屋》《爆珠工坊》）；准备页沿用既有模态（加/减机器人、AI 难度 3 档、每回合时间 4 档、邀请好友）；⑦ 校验与测试：`typecheck` ✓、`theme:check` ✓（2 套主题 1521/1467 KB、0 缺 key）、`vocab:check` ✓、`vitest run` **16 files / 379 tests 全绿**（新增 `tools/test/minigame-s8.test.ts` 15 项：两主题 pack 完整性、资产目录与引用、主题数据与顺序、`GizmosTheme` 全卡文案与资产路径、`GizmosSession` 开局/整局/终局、room-core 建房-加入-准备-加机器人-开局-move-结算-rematch、卡池 72 唯一与 3 级 24、注册表/分包/H5 registry）；旧测试期望同步更新（server 玩法列表顺序、`minigame-s5/s7/theme` 的 gizmos 可玩断言）；⑧ 构建与官方预览：`build:minigame` 主包 2200.8 KB + gems 1065.3 KB + gizmos 805.1 KB（合计 4071.2 KB）；`check:minigame` ✓；devtools `cli preview` ✓（TOTAL 3.6 MB / 3,814,946 B；main 2.0 MB / 2,121,464 B；/games/gems/ 961.1 KB；/games/gizmos/ 692.7 KB；二维码 `verify/S8_预览二维码.png`）；⑨ 浏览器预览壳自动验收（mock 云与云函数共用同一份 `room-core.js`）：390×844 完整版 **39/39 PASS**、375×812 轻量版 **12/12 PASS**、430×932 轻量版 **12/12 PASS**，全程 0 JS 异常/0 console.error/0 console.warning；覆盖：两主题大厅 5 胶囊、选中第 5 个主卡切换、强制单机走准备页、移除机器人→3 人/难度学徒/1 分钟、开张进入对局、手动挑珠（PICK_GEM）、手动建造（BUILD_CARD）、手动研究→存档（RESEARCH_START/RESOLVE_RESEARCH/FILE_CARD）、卡牌抽屉/档案夹/研究选层与研究区、倒计时耗尽→AI 托管 toast→「我回来了」收回、托管打完到终局结算（3 人排名 / 16 张发明或 4 张 3 级卡或牌堆耗尽）、事件含 BUILD_CARD 33 / TRIGGER 31 / CONVERTER_USED 6 / FILE_CARD / RESEARCH_START / END_TRIGGER / GAME_OVER、再来一局重置、离开确认与返回大厅、切经典主题（《爆珠工坊》/「连锁爆珠，点亮工坊」/大师难度 3 人局/经典词表 齿轮·大师杰作·能量行）单机打完、双窗口联机（A 建房 6 位房号切大师/1 分钟→加机器人→B 输入房号加入→B 准备→A 开始→双端真实点击打完约 30 秒~3 分钟、双端 3 人排名一致、联机结算只有返回大厅、经典主题房主 2 人局 C 端经典/D 端喵喵各自主题独立）；截图 56 张 `verify/S8_390x844_*.png` / `S8_375x812_*.png` / `S8_430x932_*.png`，日志 `verify/S8_自动验证日志.txt`；⑩ 验收期间修复：① gizmos 分包 esbuild 由 `cjs` 改 `iife`（预览壳报 `Identifier 'K' has already been declared`）；② 研究区点卡打开的抽屉被研究界面盖住导致点「存档」无效（`renderOverlay` 调整优先级：sheet 抽屉先于研究区/选层/列表）；③ 结算页冠军徽章压住「建造 n 张 · 档案…」明细（徽章移到名字后方）；④ 联机结算页「等店长开张下一局…」与最后一行排名贴太近（按钮上移并夹在安全区上沿）；⑪ 打开方式与提醒：先在开发者工具右键 `dist/cloudfunctions/game`（含 `index.js`、`room-core.js`、`package.json`）「上传并部署：云端安装依赖」（S8 已把 gizmos 内核打进 `room-core.js`，必须重部署）；单机：大厅点第 5 个胶囊《爆珠糖屋》→「开一局」→ 准备页「开张营业」；联机：用「多账号调试」开 A/B 两窗，A 点第 5 胶囊「开一局」看到 6 位房号，B 在大厅输入房号「加入」→ 准备 → A 开始；此前会话中曾明文出现 GitHub PAT，请尽快到 GitHub 撤销；⑫ S8 返工（素材填充，用户「爆珠糖屋 UI 太丑 → 重设计素材（已通过）→ 素材通过，填充到界面」）：`tools/prepare_gizmos_assets.py` 把 11 张评审稿转为主题资产（4 颗糖珠去白底裁圆 192×192 PNG → `resources/{red,yellow,blue,black}.png`、6 张 4:5 卡面 480×600 JPEG → `cards/art/*.jpg`、存档图 360×450 → `decor/archive.jpg`，主题目录 616 KB）；`themes/cat_patisserie/packs/gizmos_core.json` 改引用 PNG 糖珠并新增 `assets.cardArt`（6 张）与 `assets.decor.archive`；`theme-pipeline.mjs` `GIZMOS_ASSET_WIDTHS` 增 `cardArt: 480`；`theme.ts` 增 `cardArt()/hasCardArt()`；`renderer.ts` 新增喵喵主题「素材版」渲染分支（经典主题 `hasCardArt()===false` 全走旧版零影响）：展示区三层糖果托盘 + 4:5 卡面叠字（左上圆徽费用 / 右上星徽分数 / 下半留白面板卡名·类型·触发·效果；无插画卡用同风格粉彩程序化底板 `drawGizmoPlate`）、牌堆小牌堆、等级竖向药丸、爆珠池糖珠贴纸、能力条白胶囊、亮面按钮、卡牌详情抽屉（卡面预览+信息列）、研究区小卡面缩略图、选色弹层糖珠按钮、额外存档/档案夹/对手弹层小卡面与档案袋、结算页档案袋插画与糖珠装饰、准备页糖珠装饰；顺手修「研究 1 级 级」重复「级」（日志 level 传原值）。测试：`minigame-s8.test.ts` 资产断言放宽为 `.png|.jpg` 并新增 cardArt/archive/位图计数断言；`typecheck`/`theme:check`/`vocab:check`/`build:minigame`/`check:minigame` 全绿，`vitest` 16 files / 379 tests 全过；主包 2200.8 KB + gems 1065.3 KB + gizmos 1306.6 KB（总 4572.7 KB）；devtools preview TOTAL 4.1 MB（main 2.0 MB / gems 961.1 KB / gizmos 1.2 MB）；预览壳 390×844 39/39、375×812 12/12、430×932 12/12 PASS、0 异常（脚本修一处选色点击误点 `color:panel`）；截图 57 张 `verify/S8_*.png` + 合图 `verify/S8_返工_素材填充_界面预览.png`、日志 `verify/S8_自动验证日志.txt`；⑭ S8 返工 2（全卡面）：用户指出多数发明卡只有程序化底板 → 续画 10 张 1 级通用发明卡面（`specs/minigame/assets/gizmos/cards2/`）后用户定「就用这些，随机分给 73 张发明」：现有插画 16 幅（6+10）全部 480×600 JPEG q84（708 KB）；`cardArt` 以固定种子随机覆盖 73 个卡 id（第一批 6 张保留原配，其余从 16 幅随机，16 幅全用到）；`prepare_gizmos_assets.py` 增 `CARD2_IDS`；`minigame-s8.test.ts` 断言 73 张全有卡面；gizmos 分包 1713.2 KB、总 4979.3 KB，devtools preview TOTAL 4.5 MB；预览壳 390×844 39/39、375×812 12/12、430×932 12/12；合图 `verify/S8_返工2_全卡面_界面预览.png`；⑮ S8 返工 3（用户反馈：起始卡显示 startp1/startp2 非中文名；看不到自己的发明牌分类与列表；要看对手发明牌与效果；局内聊天丢失且五个游戏都要有）：① 起始卡中文名：`GizmosTheme.cardName()` 把 `start` / `start-*` 归一为 `start` → 两主题起始卡显示《糖屋小火炉》/《爆珠工坊》对应名（引擎副本 id 为 `start-<pid>`）；`formatEvent` 的 `level` 改为原值，修「研究 1 级 级」；② 底部「我的发明」区（`INV_H=56`，`BOTTOM_H=POOL_H+6+INV_H+6+ACTIONS_H=160`）：标题行「我的发明 · N 张」+ 棋子/研究/档案/触发简况 + 分数（热区 `inv:all` 打开已建造列表）；6 个分类胶囊 `INV_TYPES=['upgrade','converter','file','pick','build','research']` 各显示「类型名 张数」（热区 `inv:<type>` → 直接打开该类型列表）；③ 列表弹层 `drawListPanel`（`listOpen='filed'|'built'|<CardType>`，每页 7 张）：行内缩略图 + 卡名 + 效果文案 + 分数，热区 `list:card:<id>`（点开卡牌详情抽屉 `sheet={cardId, source}`）、`list:prev/list:next/list:close`，空态 `game.inv.empty`/`game.archive.empty`/`game.built.empty`；档案夹 `act:archive`、已建造 `act:built` 仍走同一弹层；④ 对手弹层 `drawOppDialog` 重写：每页 5 张（`oppPage`），行内缩略图 + 卡名 + 效果 + 分数/等级，热区 `opp:card:<id>`（→ 卡牌详情 `sheet={cardId, source:'opponent', ownerId}`）、`opp:prev/next/close`；底部保留「手牌数：对手的档案内容保密（n）」+「点卡片看效果」；对手卡牌详情来源显示「对手的发明 · 昵称」，无操作按钮；弹层高度按卡数收紧；⑤ 局内聊天（gizmos）：`sendChat` 联机走 `onlineCall('chat',{code,text})` → `onlineApplyRoom`；`onlineIngestChat(room)` 把 `room.chat` 增量写入聊天记录与弹幕（`onlineChatSeen` 仅首次建基线，进入对局 `resetChat` 不再重置以免吞掉首条）；`maybeBotChat` 联机禁用；播报条「聊天」入口改为 `phase!=='ended' && !autoPilot` 即显示（联机对手回合也能聊）；发送后 `closeChatInput()` 自动收起键盘；⑥ 局内聊天（gems）：同样接入——`tickerButton` 去掉 `onlineSession` 条件、`sendChat` 联机走 `onlineCall('chat')`、`onlineApplyRoom` 调 `onlineIngestChat`、`maybeBotChat` 联机早退、发送后收键盘（其余三玩法 grid/habitat/island 尚未开工，各自 S9–S11 落地时一并带聊天）；⑦ 房间内核 `src/online/room-core.ts`：`RoomChatMsg{id,pid,nickname,text,ts}`、`RoomDoc.chat`、`PublicRoom.chat`（最近 30 条）；`handle` 新增 `case 'chat'`（`sanitizeText 60`、`EMPTY_CHAT`/`NOT_IN_ROOM`/`ROOM_ENDED` 拒绝、追加 id 自增、保留最近 40 条）；`cloudfunctions/game/index.js` `ROOM_ACTIONS` 加 `'chat'`；已重新 `cli cloud functions deploy --names game --remote-npm-install` 部署（25.6 KB）；⑧ 词表：两主题 `packs/gizmos_core.json` 新增 `game.inv.title/count/gems/trig/prev/next/empty`、`game.opp.viewHint`、`game.card.oppBuilt`；⑨ 测试与构建：`typecheck`/`theme:check`/`vocab:check` ✓、`vitest` 16 files / 379 tests 全绿、`build:minigame` 主包 2201.8 KB + gems 1066.5 KB + gizmos 1720.8 KB（总 4989.6 KB）、`check:minigame` ✓；⑩ 预览壳自动验收：390×844 **40/40 PASS**（新增 31b 联机局内聊天：房主与好友互发消息，双端聊天记录 + 弹幕同步）、375×812 12/12、430×932 12/12、0 异常；单机专项探针验证我的发明分类列表/空列表/全部已建造/列表点卡详情/对手弹层翻页与点卡看效果/聊天面板输入与发送（发送后键盘收起）；gems 联机聊天专项双端互通验证通过；⑪ 联机聊天修复过程：云端 `game` 云函数（含 `room-core` 的 `chat` 动作）已重部署；预览壳 mock 云动作白名单同步加 `chat`；修 `resetChat` 重置 `onlineChatSeen` 导致进入对局后首条聊天被当基线吞掉；预览壳点输入框后页面被判后台导致定时器节流，验收脚本发送后调用页面置前；⑫ 截图与日志：`verify/S8_390x844_*.png` / `S8_375x812_*.png` / `S8_430x932_*.png` 刷新；新增 `verify/S8_返工3_01_对局_我的发明区.png`、`_02_我的发明_存档类列表.png`、`_03_列表点卡看详情.png`、`_04_我的发明_机巧类列表.png`、`_05_我的发明_全部已建造.png`、`_06_对手发明弹层.png`、`_07_对手卡牌详情.png`、`_08_聊天面板.png`、`_09_聊天已发送.png`、`_10_璀璨宝石联机聊天.png`；日志 `verify/S8_返工3_自动验证日志.txt`；预览码 `verify/S8_预览二维码.png` 已更新（devtools preview 通过）；⑰ S8 返工 4（用户反馈：展示区三层发明卡太虚像透明；卡面要标出需要哪几种爆珠；看不到自己与别人各色爆珠；卡牌须与官方规则全部发明卡的需求与效果一致）：① 官方 108 张发明卡全量对照官方 Gizmos 卡表（BGA 适配仓库 material 数据 112 条：起始 4 + 1/2/3 级各 36）：`gizmos-core/src/cards.ts` 重写为官方 108 张（id `c101..c136/c201..c236/c301..c336`，3 级 36 张每局保留 16 张，颜色/费用/分数/触发/效果逐张核对一致）；效果扩为官方全集：`randomGem` / `points` / `upgrades`（1 级 +1 上限 +1 研究 或 +1 上限 +1 档案；2 级 +2 上限 +1 档案 +2 研究；3 级 +4 上限）/ `discount`（2 级卡、档案建造、研究建造各 -1）/ `forbid`（禁止研究 8 分、禁止存档 7 分）/ `extraAction`（额外挑 1 或 2 次、额外存档、额外研究）/ `freeBuild`（免费建 1 级）/ `convert`（任意→任意；黄→2 同色；蓝黄或黑红之一→2 同色；最多 2 次且每回合每张转换器只用一次）/ `scorePerGem` / `scorePerToken`；通用费用卡 `c333..c336` 支持任意组合支付；规则内核补齐阶段 `extra-pick`（额外挑选）与 `free-build`（免费建造）、每回合每张发明只触发一次、抽珠到上限即停并记浪费；卡池 72→官方 108 张；核心单测重写为 55 条（官方卡池抽查、支付与各类转换器、选珠/抽满/存档/研究/建造触发链/免费建造/禁止行动/终局公平轮/AI 三档整局）；② 两主题 `packs/gizmos_core.json`：卡名 73→109（含起始卡，`start` 归一中文名）、触发模板 11 条（含 `buildAnyOf`）、效果模板 24 条（新增任意换色/最多 2 次/同色翻倍/双色之一翻倍/任意换任意/免费建造/禁止存档/禁止研究/2 级折扣/档案折扣/研究折扣/终局余珠与余分等）、新增 UI 文案 `game.turnExtraPick` / `game.turnFreeBuild` / `game.extraPick.*` / `game.freeBuild.*` / `game.card.costAny` / `game.my.gems`；猫主题 `assets.cardArt` 覆盖 109 张；③ 小游戏界面（`renderer.ts`）：展示区卡面去掉整体变暗/透明（不再按买不起压暗），改实色奶油底板；左上角改「奶油贴纸胶囊」费用章：所需爆珠图标（通用费用为四色爆珠小簇）+ 数量，描边用对应爆珠颜色；卡名固定一行、效果说明最多两行并自适应字号，不再裁掉关键效果；底部「我的发明」新增「我的爆珠」一行（4 色胶囊显示自己每种爆珠数量 ×n + 当前/上限）；玩家条（对手）改为 2×2 分色爆珠图标 + 数量；对手详情弹层新增 4 色爆珠胶囊行；新增额外挑选弹层（6 颗池可选/跳过）与免费建造弹层（展示区或档案 1 级卡可选/跳过）；研究区/卡牌详情/档案列表/对手卡片/经典主题同步新费用文案（「需要 n 颗某色」/「需要 n 颗任意组合」）；④ 经典主题（无插画）同步：左上用四色爆珠小簇表示通用费用、文字用新费用文案，卡面不透明；⑤ Web 版 Gizmos 界面同步；⑥ 校验：`typecheck` ✓、`theme:check` ✓（2 套主题 0 缺 key）、`vocab:check` ✓、`vitest run` **16 files / 385 tests 全绿**（含重写的核心 55 条与更新的 `minigame-s8.test.ts` 15 条）；`build:minigame` 主包 2216.5 KB + gems 1066.5 KB + gizmos 1756.0 KB（总 5039.0 KB）、`check:minigame` ✓；云函数已重部署（27.1 KB，含官方 108 卡内核）；⑦ 预览壳自动验收：390×844 完整版 **41/41 PASS**（新增 05b 爆珠可见性断言：我的爆珠 4 色 + 每位对手分色爆珠）、375×812 12/12、430×932 12/12，0 JS 异常；⑧ 截图：`verify/S8_返工4_01_对局开局_卡面不透明与费用爆珠.png`、`_02_中盘_我的爆珠与对手爆珠.png`、`_03_卡牌详情_费用与效果.png`、`_04_经典主题_对局开局.png`、`_05_晚盘_效果全文与爆珠.png`；日志 `verify/S8_自动验证日志.txt`；预览码 `verify/S8_预览二维码.png` 已更新；⑨ 提醒：云函数需在开发者工具重部署 `dist/cloudfunctions/game`（含官方卡池与新增阶段）；此前明文 GitHub PAT 请撤销；S8 最新代码尚未推 GitHub；⑩ 验收：待用户回复「S8 结论：通过」或「🔴 驳回：原因」。 |
| S9 grid-core 两主题 | 🟡 待验收（含按评审稿还原 UI） | 2026-12-24 | 待用户回复 | ① 规则内核 `packages/games/grid-core`：《糖果工坊》/《电力公司》共用官方《电力公司》规则（拍卖提名/出价/跳过、购买糖料/燃料、按连接路径建城与店铺位、官僚阶段发电计费、终局结算），51 条规则单测；② 房间内核 `src/online/room-core.ts` → `cloudfunctions/game/room-core.js` 注册 `grid_core`（建房/加入/准备/改配置/增删机器人/开始/move/sync/rematch/chat），云函数 `game` 已重新部署（39.4 KB）；`minigame-s9.test.ts` 17 项（两主题 pack、资产引用、主题数据、`GridTheme`、单机整局、room-core 建房→改区域→加机器人/好友→开局→结算→再来一局）；③ 两主题 `themes/{cat_patisserie,classic_grid}/packs/grid_core.json` 词表各 343 条；资产各 44 文件（28 SVG + 16 位图）；④ **按已通过评审稿还原界面（用户「用生成好的图来做 UI」）**：新增 `tools/prepare-grid-bitmaps.py` 把 `grid_gen/` 生成稿裁成两主题资产——6 张 4:5 整卡面 `plants/card_<kind>.jpg`（480×598）、6 张插画缩略 `plants/thumb_<kind>.jpg`（300×235）、4 张燃料贴纸 `fuels/icon_fuel_1..4.png`（220×220 圆羽化）；`theme-pipeline.mjs` 增 `plantCards: 480` 物化；`theme.ts` 增 `plantCard(kind)`；词表加 `fuel.trend`、改 `plants.oppSummary`；`renderer.ts`（约 6600 行）照评审稿重做：四页签（猫：橙/粉/绿/奶黄独立柔彩卡，选中抬起+白描边+星点；经典：深木条+奶油选中页签）、市场 4 列整卡（卡面位图+圆角+投影+编号/燃料/产能叠字，缺图回退程序绘制）、未来市场 4 张小卡、我的烤炉插画行卡、对手行金币在左/金额右对齐、燃料页整张白色市场卡（圆底燃料贴纸+单价+购买胶囊+「价格走势」筹码行+展开购买框+我的糖料池）、地图页（缩放胶囊居左上、底部图例浮层、右下复位圆钮、保留管道路径逐段与长度）、建造抽屉（建筑位方槽：已建玩家色小房/本次可建虚线 `+`/其余灰 `?`；费用条、星点虚线、合计条、最短管道逐段）、结算页（纸屑/爱心/星、皇冠与名次徽章、双环头像、印章、胶囊按钮）、胶囊主按钮/奶油次按钮/圆徽区块标题；⑤ 校验：`typecheck` ✓、构建两主题各物化 34 项引用、grid 资产 68 文件 6410.2 KB、主包 2277.3 KB + grid 分包 6251.1 KB（总 11351.2 KB）、`check:minigame` ✓；`vitest run` **17 files / 404 tests 全绿**；⑥ 预览壳自动验收（390×844 / 375×812 / 430×932）：两主题单机完整一局至结算、0 JS 异常，含第二城管道路径逐段；联机双人+机器人（糖果工坊）建房（6 位房号）→ 好友输房号加入 → 自选区域+加机器人 → 好友准备 → 房主开始 → 双端对局同步 9 轮/163 步、聊天互通、0 异常（整局到结算链路由 `minigame-s9.test.ts` 自动覆盖）；⑦ 归档 `verify/`：`S9_实装_糖果工坊_*.png`、`S9_实装_电力公司_*.png`（含 375/430 页签）、`S9_对比_评审稿vs实装_*.png`（4 张）、`S9_联机_糖果工坊_*.png` + 日志、`S9_预览二维码.png`（devtools preview ✓ TOTAL 10.5 MB / main 2.1 MB / gems 967.5 KB / gizmos 1.6 MB / grid 5.9 MB）；⑧ 提醒：云函数 `game` 已部署；此前明文出现 GitHub PAT 请尽快撤销；S9 代码尚未推 GitHub；⑩ 旧工程混淆澄清 + 完整五玩法恢复：用户截图里的「小馆 双人桌游」（爆珠发明 / 偷心贼）是另一份旧工程 `ds_harness/duel/minigame`（同 appid，被开发者工具记成最近项目并反复自动打开编译），与新小游戏无关；已清理开发者工具最近项目记录（备份 `/tmp/wxdev/devtools_backup`）并 `cli open` 指向 `apps/minigame/dist`，IDE 现在只编译本仓库 dist。曾误按「不要编译旧玩法」加过的 `MINIGAME_GAMES` 白名单已全部撤回，三个分包与大厅 5 个玩法胶囊（喵喵甜品屋 / 糖果工坊 / 喵喵林间 / 喵喵庄园 / 爆珠糖屋）恢复；全量构建主包 2277.3 KB + gems 1066.5 KB + gizmos 1756.0 KB + grid 6251.4 KB = 11351.2 KB，`check:minigame` ✓、`vitest` 17 files / 404 tests 全绿；devtools preview TOTAL 10.5 MB（main 2.1 MB / gems 961.8 KB / gizmos 1.6 MB / grid 5.9 MB），二维码 `verify/S9_预览二维码.png` 已更新，大厅截图 `verify/S9_实装_大厅_五玩法_390x844.png`；⑨ 验收：待用户回复「S9 结论：通过」或「🔴 驳回：原因」。 | ⑪ 地图费用牌修正（用户 2026-12-24 反馈「这个路与路之间的数字应该在线中间」）：`src/games/grid/renderer.ts` 的 `renderMapTab` 不再使用与现节点布局对不上的旧 `linkLabels.x/y`，费用牌默认钉在两端城市连线正中点（牌宽仍取 `linkLabels.w`，牌高 17，圆角白底描边）；中点会压到城市名时先沿连线 ±16px 内微移（仍在线身上），仍躲不开才让该城市名就近小步让位（±19/±26/±52）；布局按「主题 + 在玩区域」缓存不逐帧重算。复验：vitest 404/404、check:minigame ✓（主包 2277.3 KB / 总包 11357.2 KB）、两主题地图页截图 `verify/S9_实装_糖果工坊_地图页_390x844.png`、`verify/S9_实装_电力公司_地图页_390x844.png` + 局部放大 2 张、预览二维码已重出（10.5 MB）。 ⑫ 联机邀请卡片进房修正（用户 2026-12-24 反馈「现在无法进去呀，邀请好友的话，显示空房间了」，追问确认好友点邀请卡片后停在首页大厅没进房）：根因是 `src/main.ts` 只在冷启动 `getLaunchOptionsSync()` 读一次 `query.room`，热启动（游戏已在后台/已打开）时点分享卡片不会触发进房；且 `readLaunchRoomCode` 只读冷启动 query、解析逻辑不严。修复：增 `extractRoomCode`（取 `query.room` 纯数字 6 位）与 `handleIncomingRoomCode`（大厅直接 `joinRoomByCode(code,true)`，加载/画廊期先记 `pendingRoomJoin`，游戏中先 `exitGameToLobby()` 再自动加入，同房号重复触发忽略），`readLaunchRoomCode` 改为优先 `getEnterOptionsSync()` 再退回 `getLaunchOptionsSync()`，`bootstrap()` 注册 `wx.onShow(res)` 从 `res.query`/`getEnterOptionsSync()` 取房号并分发；`joinRoomByCode` 自动加入（`auto=true`）时最多 2 次重试（仅 `BUSY`/异常重试，失败清 pending 并 toast）。复验：typecheck ✓、build:minigame ✓（主包 2279.2 KB / 总包 11359.1 KB）、check:minigame ✓；预览壳模拟冷启动（URL 带 `room`）与热启动（触发 `wx.onShow`）`/tmp/wxdev/probe_invite2.mjs` 均自动进 `online-room` 且成员含房主+自己（cold=✓ warm=✓）；归档 `verify/S9_联机_好友点邀请卡片进房_390x844.png`、预览二维码重出（00:49，TOTAL 10.5 MB）。 ⑬ 联机仍连不上云端的排查与自愈加固（用户 01:00 反馈「还是不行，点邀请卡片只能到首页，输入房间号也是连接不上云端」）：云端函数 `game` 线上证实 Active（Nodejs16.13，默认 3s 超时），`rooms/users` 集合首次使用才由云函数按需创建；客户端 6–9s 超时 + 首次冷启动/建集合慢时直接报「连接不上云端」。修复：① `cloudCall` 记录最近失败原因 `getLastCloudDiag()`（NO_CLOUD / TIMEOUT_ms / CALL_FAIL errMsg / EMPTY_RESULT / SERVER_ERROR message）；② 云函数新增 `diag` 动作：探测 `users`/`rooms` 可否读、缺则 `createCollection` 补建并复查，返回一行 `summary`（同时把 index.js 一并重新部署，`config.json` 仅 openapi 空声明，线上 timeout 仍 3s）；③ 客户端建房/加入失败（无返回）时自动调 `diag` 自检补建集合后**重试一次**；仍失败弹原生 `wx.showModal`「诊断信息」把真实原因（超时 / errCode / 云函数异常 message / 服务端自检）完整显示；④ 超时放宽：建房 12s、加入 12s（自动加入每次 15s×2 次）；自动加入也提示「正在加入房间」；`myRoom` 探测 2.5s→4s。复验：typecheck ✓、build ✓（主包 2285.1 KB / 总包 11365.0 KB）、check ✓、`vitest run` 17 files / 404 tests 全绿；云函数已重新部署并下载比对 `index.js`/`room-core.js` 与本地一致（`diagAction` 在线上）；预览壳 `probe_heal.mjs`：模拟前两次 `joinRoom` 超时→自检→重试成功进房（2 成员）；`cloud=0`→弹诊断弹窗且停在大厅（modal 记录 callFunction 失败原因）；二维码重出（01:02，TOTAL 10.5 MB，main 2.1 MB / gems 961.8 KB / gizmos 1.6 MB / grid 5.9 MB）并归档 `verify/S9_预览二维码.png`。
| S10 habitat-core 两主题 | ⬜ 未开始 | — | — | — |
| S11 island-core 两主题 | ⬜ 未开始 | — | — | — |
| S12 玩法速览 / 分享 / 整包收口 | ⬜ 未开始 | — | — | — |

> 推进规则再强调：**当前步骤状态不是 `✅ 已通过` 时，不写下一步的代码。** 驳回后只修当前步，修完重新走「构建 → 开发者工具 → 按验收标准逐条验证 → 申请验收」。
