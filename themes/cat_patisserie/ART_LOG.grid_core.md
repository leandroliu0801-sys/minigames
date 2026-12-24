# ART_LOG · 糖果工坊

- 本主题资产为**矢量 SVG**，由 `tools/gen-grid-assets.mjs` 程序化生成（手绘水彩桌游风：墨线描边 + 水粉平涂 + 羊皮纸/铜/黄铜/蜡封红）。
- 地图底图 `assets/grid_core/board/usa.svg`（1000×760）由设计稿 `docs/design/grid-classic/prototype/data.js` 的布局几何生成：6 区 Voronoi 色块 + 深墨区界 + 区域名 + 国境/五大湖/邻国衬底 + 装饰/罗盘/画框；**不含**连接线与节点（由界面按 `assets.cityNodes` / `assets.linkLabels` / `assets.regionShapes` 叠加，保证费用数字牌永远在最上层、未入选区域可降饱和）。
- 电厂卡面 = `assets/grid_core/plants/frame.svg` + `assets/grid_core/plants/art_{kind}.svg`（6 种类型池）+ 运行时叠加编号/燃料/容量数字，因此不需要 42 张独立插画。
- 美术迭代时替换同路径文件即可，无需改代码；替换后跑 `npm run theme:check` 校验槽位与体积预算。
