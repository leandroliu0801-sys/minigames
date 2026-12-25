# ART_LOG · 经典电网

- 本主题资产为**矢量 SVG**，由 `tools/gen-grid-assets.mjs` 程序化生成（手绘水彩桌游风：墨线描边 + 水粉平涂 + 羊皮纸/铜/黄铜/蜡封红）。
- 地图底图 `assets/grid_core/board/usa.svg`（1000×760）由设计稿 `docs/design/grid-classic/prototype/data.js` 的布局几何生成：6 区 Voronoi 色块 + 深墨区界 + 区域名 + 国境/五大湖/邻国衬底 + 装饰/罗盘/画框；**不含**连接线与节点（由界面按 `assets.cityNodes` / `assets.linkLabels` / `assets.regionShapes` 叠加，保证费用数字牌永远在最上层、未入选区域可降饱和）。
- 电厂卡面 = `assets/grid_core/plants/frame.svg` + `assets/grid_core/plants/art_{kind}.svg`（6 种类型池）+ 运行时叠加编号/燃料/容量数字，因此不需要 42 张独立插画。
- 美术迭代时替换同路径文件即可，无需改代码；替换后跑 `npm run theme:check` 校验槽位与体积预算。


## gems_core 内容包《珍宝阁》（2026-12-20）

- `assets/gems_core/` 全套矢量 SVG 由 `tools/gen-classic-gems.mjs` 程序化生成，风格对齐经典电网：墨线描边 + 羊皮纸 + 铜/黄铜/蜡封红 + 楷体标题。
- 资源 = 5 种切面宝石（白水晶/蓝琉璃/翡翠/红玛瑙/黑曜石）+ 鎏金锭（万能）；卡面 = 托架/秤盘/多层架三档陈列插画（tier × resource 共 15 张）。
- 行会大师头像 = 复古徽章风圆形人像（10 位 + 默认）；美术迭代时替换同路径文件即可，改完跑 `npm run theme:check`。

## 《珍宝阁》品牌封面（2026-12-23）

- 新增 `preview/gems-cover.svg`（720×960，矢量）：墨线描边 + 羊皮纸 + 铜/黄铜/蜡封红 + 楷体标题「珍宝阁」，副标「收集宝石 · 购买宝石卡 · 赢得贵族青睐」；主体为三层陈列柜（矿脉 / 工坊 / 皇室）内的宝石切面（蓝琉璃、红玛瑙加冠、翡翠、白水晶、黑曜石、鎏金锭、原石水晶簇）。
- `packs/gems_core.json` 顶层补 `brand: { tagline: "收集宝石、购买宝石卡、赢得贵族青睐", preview: { cover: "preview/gems-cover.svg" } }`；构建期由 `theme-pipeline` 物化为 `images/cover_classic_grid_gems_core.png`，替代原先回退到主题封面（《电力公司》封面）与主题 tagline 的行为。

## gems_core 美术迭代：AI 卡面与贵族油画头像（2026-12-25）

- 卡面：`assets/gems_core/cards/art/tier_{1..3}.res_{1..5}.jpg`（A 版）与 `tier_{1..3}.res_{1..5}.b.jpg`（B 版）共 30 张（192×336 q80，AI 生图，源图在 workspace `gems_gen/`）；`packs/gems_core.json` 的 `assets.cardArtByCard` 为 90 张卡逐卡指定 A/B 版，`cardArtByTier` / `cardArtByTierResource` 指向 A 版。
- 贵族：`assets/gems_core/patrons/p-01..p-10.svg` 改为内嵌 216×216 q82 油画半身像（保留金色相框包装）；`default.svg` 仍为占位剪影。
- `tools/gen-classic-gems.mjs` 已同步卡面映射，并对已内嵌 base64 头像的 `p-XX.svg` 跳过覆盖。
