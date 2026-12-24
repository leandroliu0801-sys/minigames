# ART_LOG · 喵喵甜品屋

- Phase 1 采用**矢量 SVG 资产**（由 `tools/gen-theme-assets.mjs` 从原型插画工厂 `docs/design/prototype/art.js` 导出），保证任意分辨率清晰、单文件极小。
- 正式手绘质感（WebP、15 张池插画 + 10 位美食家头像 + 背景）按 `docs/design/theme-cat-patisserie.md` 第 5、6 节在美术迭代阶段替换同路径文件即可，无需改代码。
- 单卡专属插画（`assets.cardArtByCard`）为 P2，当前由 15 张「等级 × 资源」池插画覆盖。
