# 爆珠糖屋（gizmos_core · 喵喵主题）素材重设计 v1 —— 爆珠 / 发明卡面 / 存档图

## 页面定位

- 归属：`gizmos_core` 对局屏（`apps/minigame/src/games/gizmos/renderer.ts`）的素材层重设计；项目 `specs/minigame`（gdd / prd / interaction / style-contract 均已 approved）
- 背景：2026-12-24 用户验收 S8 时反馈「爆珠发明 ui 太丑了」，要求用 game-ui 技能「重新设计几张图，包括糖果当作爆珠等，几个发明的 ui 图，自己的存档图」，**通过后再填充到整体界面**
- 本次评审稿（喵喵主题 `cat_patisserie`《爆珠糖屋》）：11 张
  - **爆珠 × 4**（糖当作爆珠：草莓糖 / 柠檬糖 / 蓝莓糖 / 可可糖）→ 替换 `assets/gizmos_core/resources/{red,yellow,blue,black}`、`chips/*` 的几何圆点
  - **发明卡面 × 6**（跨等级 + 跨类型）：`start` 糖屋小火炉、`l1-p1` 草莓糖勺（收集）、`l1-b1` 糖霜裱花台（建造）、`l2-b3` 大烤炉（建造）、`l2-r2` 蓝莓研究套件（研究）、`l3-b1` 糖屋总装线（三级·建造）
  - **存档图 × 1**：档案夹卡背（已存档的发明盖在档案袋里）→ 替换 `decor` / `cards/backs` 的占位，用于档案夹列表、存档动作与结算页
- 用途：先作为**无文字底板**评审（卡名 / 费用 / 分数 / 触发 / 效果由代码后期排字，符合「中文文字生成不可靠时生成底板」规则）；通过后填充进整体界面并重排对局屏
- 经典主题《爆珠工坊》素材待喵喵稿通过后按同一模板出图

## 视觉约束

全部取自 `contracts/style-contract.yaml` 与已批准的《爆珠糖屋》大厅封面 `apps/minigame/src/images/lobby_cover_gizmos_core.jpg`（主卡片插画，矮脚猫摇爆珠机）：

- 画风：软萌手绘水彩绘本风（soft hand-drawn watercolor picture-book），暖棕色彩铅细描边，柔和晕染 + 纸纹
- 贴纸感：主体外圈一圈白色模切贴纸描边（die-cut sticker outline）
- 配色：奶油白 `#FFFDF9`、樱花粉 `#FFE6EE`、蜂蜜黄 `#FFC857`、蜜桃底 `#FFE1D6`、主粉 `#FF8FA3`、文字棕 `#5B4636`；糖果四色：草莓 `#FF7A93/#D95B75`、柠檬 `#FFC857/#D9A032`、蓝莓 `#8E9BFF/#6B79E0`、可可 `#9C6B4E/#6E4A35`
- 等级框色（沿用现有 SVG 卡框）：1 级 薄荷 `#F1F9EC/#BFE3B0`；2 级 奶油黄 `#FFF4DC/#F2D7A0`；3 级 樱花粉 `#FFE9F0/#F5B7CB`；起始卡 蜜桃 `#FFF1E3/#F3D7C0`
- 光源：统一左上柔光；无强投影、无厚涂 3D、无粗黑描边
- 角色规则（沿用大厅封面 v2）：爆珠 / 发明卡面**不出现猫**（避免每张都重复同一只猫），只画物件与糖果；档案夹卡背可只画档案袋
- 禁止烘焙进图片的内容：任何文字 / 字母 / 数字 / 徽标 / 水印 / 画框

## 布局与组件

| 组 | 素材 | 比例 · 生成尺寸 | 画面要求 | 后期排字区域（代码叠加） |
|---|---|---|---|---|
| 爆珠 | red 草莓糖 | 1:1 · 1024×1024 | 单颗圆糖珠，草莓粉 + 白色旋纹 + 小绿叶蒂，糖霜亮点，周围细碎「噼啪」气泡小星 | 无（64×64 圆形内缩放使用） |
| 爆珠 | yellow 柠檬糖 | 1:1 · 1024×1024 | 单颗蜂蜜黄圆糖珠，柠檬切片旋纹 + 细砂糖粒，顶部高光 | 无 |
| 爆珠 | blue 蓝莓糖 | 1:1 · 1024×1024 | 单颗蓝紫圆糖珠，顶部像蓝莓的小萼片凹口，透亮 | 无 |
| 爆珠 | black 可可糖 | 1:1 · 1024×1024 | 单颗可可棕圆糖珠，浅棕巧克力拉花旋纹 + 可可碎 | 无 |
| 发明卡 | start 糖屋小火炉 | 4:5 · 1024×1280 | 奶油蜜桃框；上半插画：糖果屋造型的小火炉（圆拱炉门透暖光 + 小水壶 + 糖粒罐）；下半留白 | 左上费用圆徽、右上分数星徽、下半卡名 / 触发 / 效果 |
| 发明卡 | l1-p1 草莓糖勺 | 4:5 · 1024×1280 | 薄荷绿框；粉柄小圆勺舀起一颗颗草莓粉爆珠，撒下糖霜星点 | 同上 |
| 发明卡 | l1-b1 糖霜裱花台 | 4:5 · 1024×1280 | 薄荷绿框；小裱花台：裱花袋挤出粉色奶油花在纸杯蛋糕上，旁边打蛋器与糖粒 | 同上 |
| 发明卡 | l2-b3 大烤炉 | 4:5 · 1024×1280 | 奶油黄框；圆胖大烤炉，拱形玻璃窗透出暖光与烤着的蛋糕，旋钮是小糖果 | 同上 |
| 发明卡 | l2-r2 蓝莓研究套件 | 4:5 · 1024×1280 | 奶油黄框；小书桌上的研究套件：金框放大镜压着糖谱卡片、一罐蓝莓、蓝莓爆珠、小笔记本与铅笔 | 同上 |
| 发明卡 | l3-b1 糖屋总装线 | 4:5 · 1024×1280 | 樱花粉框（金边装饰更华丽）；糖果屋总装线：传送带运着糖件、漏斗料斗、拐杖糖吊臂把粉色糖霜屋顶装到发光的小糖屋上，星星与彩屑 | 同上 |
| 存档 | 档案夹卡背 | 4:5 · 1024×1280 | 樱花粉 + 奶油白竖条纹配波点底；一只糖纸档案袋（信封式）露出几张卡角，缎带蝴蝶结 + 圆形火漆印章（压一颗小糖）；下半留白 | 印章下方可叠「已存档」短字（后期） |

## 状态

- `generated`：本次 11 张评审稿（`approved: false`），仅作评审，不覆盖任何已批准资源
- `approved` 后：用 `tools/prepare_gizmos_assets.*` 去白底 / 裁切 / 压缩 → 写回 `themes/<themeId>/assets/gizmos_core/` 与渲染器槽位 → 与整体界面合成（重排对局屏）→ 三机型复验

## 图像生成提示词

参考图（画风 / 配色一致性）：`apps/minigame/src/images/lobby_cover_gizmos_core.jpg`（已批准的《爆珠糖屋》大厅封面）；生成工具：ImageGen（参考图模式，images=[封面]）。

统一风格前缀（11 张共用）：

```text
Use image 1 ONLY as art-style and palette reference: soft hand-drawn watercolor picture-book illustration, warm light-brown colored-pencil outlines, gentle watercolor shading with subtle paper texture, pastel cream / sakura pink / honey yellow palette, white die-cut sticker outline around the subject, soft top-left light, cozy kawaii children's picture book mood. Do NOT copy its scene, cat or layout. Absolutely no text, no letters, no numbers, no logo, no watermark, no signature.
```

### 1) 爆珠 · 草莓糖（gizmo-gem-red）

```text
<前缀> + A single glossy round popping-candy bead, strawberry pink with a creamy white swirl inside, tiny strawberry-seed dots, a small green leaf cap on top, sugar sparkle highlight at top-left, a few tiny fizzing bubbles and star sparkles popping around it like popping candy, thick white die-cut sticker outline, centered and large (about 62% of the frame), isolated on a flat pure white background (#FFFFFF), no shadow on the background, square 1:1.
```

### 2) 爆珠 · 柠檬糖（gizmo-gem-yellow）

```text
<前缀> + A single glossy round popping-candy bead, honey-yellow with a pale lemon-slice swirl inside, fine sugar crystal coating, sugar sparkle highlight at top-left, a few tiny fizzing bubbles and star sparkles popping around it, thick white die-cut sticker outline, centered and large (about 62% of the frame), isolated on a flat pure white background (#FFFFFF), no shadow on the background, square 1:1.
```

### 3) 爆珠 · 蓝莓糖（gizmo-gem-blue）

```text
<前缀> + A single glossy round popping-candy bead, periwinkle blue-violet with a soft translucent gradient, a tiny star-shaped blueberry crown dimple on top, sugar sparkle highlight at top-left, a few tiny fizzing bubbles and star sparkles popping around it, thick white die-cut sticker outline, centered and large (about 62% of the frame), isolated on a flat pure white background (#FFFFFF), no shadow on the background, square 1:1.
```

### 4) 爆珠 · 可可糖（gizmo-gem-black）

```text
<前缀> + A single glossy round popping-candy bead, cocoa chocolate brown with a lighter latte chocolate drizzle swirl, tiny cocoa nib crumbles, sugar sparkle highlight at top-left, a few tiny fizzing bubbles and star sparkles popping around it, thick white die-cut sticker outline, centered and large (about 62% of the frame), isolated on a flat pure white background (#FFFFFF), no shadow on the background, square 1:1.
```

### 5) 发明卡 · 糖屋小火炉（gizmo-card-start）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, soft honey-peach pastel frame with a thin inner white line on cream paper. Upper 55%: watercolor illustration — a cute round cream-and-pink candy-house shaped little stove with an arched oven door glowing warm orange, a tiny kettle puffing a heart-shaped steam on top, a little jar of sprinkles beside it, sparkles. Top-left corner: a blank glossy cream round badge (empty, reserved for a cost number). Top-right corner: a small blank honey-yellow star badge (empty, reserved for points). Lower 45%: a completely clean empty cream label panel (blank paper, reserved for game text later), separated from the illustration by a delicate peach ribbon divider with tiny sparkles. No writing anywhere on the blank panel.
```

### 6) 发明卡 · 草莓糖勺（gizmo-card-l1-p1）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, soft mint-green pastel frame with a thin inner white line on cream paper. Upper 55%: watercolor illustration — a cute pink-handled round spoon scooping glossy strawberry-pink popping-candy beads from a small sugar bowl, sparkles and fizzing dots flying. Top-left corner: a blank glossy round badge (empty). Top-right corner: a small blank star badge (empty). Lower 45%: a completely clean empty cream label panel (blank paper), separated by a delicate mint ribbon divider with tiny sparkles. No writing anywhere.
```

### 7) 发明卡 · 糖霜裱花台（gizmo-card-l1-b1）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, soft mint-green pastel frame with a thin inner white line on cream paper. Upper 55%: watercolor illustration — a cute little pastry piping table: a piping bag squeezing a pink frosting swirl onto a cupcake, sugar sprinkles, a little whisk and a tiny bowl on the table, sparkles. Top-left corner: a blank glossy round badge (empty). Top-right corner: a small blank star badge (empty). Lower 45%: a completely clean empty cream label panel (blank paper), separated by a delicate mint ribbon divider with tiny sparkles. No writing anywhere.
```

### 8) 发明卡 · 大烤炉（gizmo-card-l2-b3）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, soft butter-yellow pastel frame with a thin inner white line on cream paper. Upper 55%: watercolor illustration — a big chubby pastel oven with an arched glass window glowing warm showing a cake baking inside, candy-shaped knobs, a soft puff of sweet steam with a heart, sparkles. Top-left corner: a blank glossy round badge (empty). Top-right corner: a small blank star badge (empty). Lower 45%: a completely clean empty cream label panel (blank paper), separated by a delicate butter-yellow ribbon divider with tiny sparkles. No writing anywhere.
```

### 9) 发明卡 · 蓝莓研究套件（gizmo-card-l2-r2）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, soft butter-yellow pastel frame with a thin inner white line on cream paper. Upper 55%: watercolor illustration — a tiny wooden desk research kit: a gold-rimmed magnifying glass resting on a blank recipe card, a glass jar of blueberries, scattered blue-violet popping-candy beads, a little open notebook with a pencil, sparkles. Top-left corner: a blank glossy round badge (empty). Top-right corner: a small blank star badge (empty). Lower 45%: a completely clean empty cream label panel (blank paper), separated by a delicate butter-yellow ribbon divider with tiny sparkles. No writing anywhere.
```

### 10) 发明卡 · 糖屋总装线（gizmo-card-l3-b1）

```text
<前缀> + Portrait 4:5 mobile board-game invention card, rounded corners, ornate sakura-pink pastel frame with thin gold trim lines on cream paper (more luxurious, tier-3 feel). Upper 55%: watercolor illustration — a grand whimsical candy-house assembly line: a pastel conveyor belt carrying candy pieces, a little funnel hopper, a candy-cane crane lowering a pink frosting roof onto a glowing little candy house, stars, hearts and confetti sparkles. Top-left corner: a blank glossy round badge with a thin gold rim (empty). Top-right corner: a small blank gold star badge (empty). Lower 45%: a completely clean empty cream label panel (blank paper), separated by a delicate pink ribbon divider with tiny sparkles. No writing anywhere.
```

### 11) 存档图 · 档案夹卡背（gizmo-card-archive）

```text
<前缀> + Portrait 4:5 mobile board-game card back for an "archive" pile: rounded corners, background of vertical sakura-pink and cream stripes with tiny white polka dots, in the center a cute pastel candy-paper archive envelope sleeve with a ribbon bow and a round wax seal embossed with a tiny wrapped candy, two or three card corners peeking out from the top of the sleeve, sparkles and hearts, a clean empty cream label strip near the bottom (blank, reserved for text later). No writing anywhere.
```

## 反向限制

- 不要任何文字 / 字母 / 数字 / 招牌 / 商标 / 水印 / 画框 / 签名；卡面下半留白区不得出现乱码或假文字
- 不要写实照片风、3D 厚涂、粗黑描边、尖锐棱角、冷色霓虹高饱和
- 不要猫（猫已在各玩法封面出场）；不要把封面里的爆珠机 / 矮脚猫整幅照搬
- 不要原版《爆珠发明》的工业 / 蒸汽朋克元素（齿轮金属管道、仪表盘、机械图纸），一律转译为甜品 / 烘焙语汇
- 不要元素粘连、主体被裁切贴边、四张爆珠彼此风格不统一

## 验收记录

- 版本：v1（2026-12-24，`approved: true`：用户「素材通过，填充到界面」）
- 工具：ImageGen（参考图模式，参考图 = `apps/minigame/src/images/lobby_cover_gizmos_core.jpg`）
- 产物：`specs/minigame/assets/gizmos/*.png`（原始大图归档于工作区 `gizmos_gen/`，评审合图 `gizmos_review_board.png`）
- 评审方式：合图 + 单张；用户确认风格后再填充到整体界面（对局屏重排：爆珠池 / 三层展示区 / 我的资产 / 档案夹 / 结算页）

## 落地记录（2026-12-24，S8 返工）

- 去白底 / 转码脚本：`apps/minigame/tools/prepare_gizmos_assets.py`
  - 4 颗糖珠：自动测圆心与半径 → 2× 超采样椭圆蒙版裁圆 → 带白边透明 PNG 192×192 → `themes/cat_patisserie/assets/gizmos_core/resources/{red,yellow,blue,black}.png`
  - 6 张卡面插画：480×600 JPEG（q84）→ `themes/cat_patisserie/assets/gizmos_core/cards/art/{start,l1-p1,l1-b1,l2-b3,l2-r2,l3-b1}.jpg`
  - 存档图：360×450 JPEG（q86）→ `themes/cat_patisserie/assets/gizmos_core/decor/archive.jpg`
- 主题引用：`themes/cat_patisserie/packs/gizmos_core.json` → `assets.resourceIcons/resourceChips` 指向 PNG 糖珠、新增 `assets.cardArt`（6 张）与 `assets.decor.archive`；`tools/theme-pipeline.mjs` 的 `GIZMOS_ASSET_WIDTHS` 增 `cardArt: 480`（位图原样复制）
- 界面接入（`apps/minigame/src/games/gizmos/renderer.ts`，经典主题仍走旧版程序化渲染，零影响）：展示区三层糖果托盘 + 4:5 卡面叠字（费用在左上圆徽、分数在右上星徽、下半留白面板排版卡名 / 类型·触发 / 效果；缺插画的卡用同风格程序化粉彩底板）、牌堆小牌堆、等级竖向药丸、爆珠池糖珠贴纸、能力条白胶囊、亮面按钮、卡牌详情抽屉（卡面预览 + 信息列）、研究区小缩略图、选色弹层糖珠按钮、额外存档 / 档案夹 / 对手弹层小卡面与档案袋、结算页糖珠与档案袋插画、准备页糖珠装饰

## 第二批卡面（2026-12-24，用户「现在设计了多少张，然后就用这些吧，随机分给 73 张发明」）

- 用户反馈部分发明卡没有插画（只有程序化底板）→ 计划为剩余 67 张单独出图；生成 10 张（均为 1 级薄荷框通用发明：l1-p2 蓝莓糖勺 / l1-p3 双色糖签 / l1-p4 盲盒糖罐 / l1-b2 蓝莓补给车 / l1-b3 方糖小烤箱 / l1-b4 档案糖夹 / l1-f1 糖纸收藏册 / l1-f2 蓝莓存档罐 / l1-f3 糖屋账本 / l1-f4 彩虹糖罐）后用户喊停：就用现有这些，随机分给 73 张发明。
- 现有可用插画共 **16 幅**（第一批 6 + 第二批 10），全部压成 480×600 JPEG q84（`cards/art/*.jpg`，16 张共 708 KB）。
- 分配规则（`themes/cat_patisserie/packs/gizmos_core.json → assets.cardArt`，固定随机种子 20261224）：第一批 6 幅保留在原本对应的卡（start / l1-p1 / l1-b1 / l2-b3 / l2-r2 / l3-b1）；第二批 10 幅各先分给 1 张随机卡，其余 57 张卡从 16 幅里随机取；73 个卡 id 全部命中、16 幅全部用到。
- 原图归档：`specs/minigame/assets/gizmos/cards2/card_<id>.png`；`tools/prepare_gizmos_assets.py` 增加 `CARD2_IDS` 转换；`minigame-s8.test.ts` 断言 73 张卡面齐全且产物存在。
- 副作用说明：插画自带等级框色（第二批为 1 级薄荷框），随机分配后高等级卡也可能拿到薄荷框插画；卡牌等级仍以展示区层位、等级竖签与「N 级 · 类型」文字为准。
