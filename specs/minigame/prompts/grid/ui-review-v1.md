# S9 前置 · 《糖果工坊》/《电力公司》UI 评审稿 v1（两主题各 16 张）

## 页面定位

- 归属：`grid_core`（S9 正式移植前的 UI 评审稿）；项目 `specs/minigame`（style-contract 已 approved）
- 背景：2026-12-24 用户要求「先出糖果工坊和电力公司的 ui，做地图的 ui，几种电厂的 ui，四种资源的 ui，然后几个页面的 ui，仿照之前 web 版的 ui 布局，按钮布局」
- 目的：在写 `apps/minigame/src/games/grid/` 之前，先把两主题的素材画风与整屏布局定下来；**通过后再填充到小游戏界面**
- 产出（每主题 16 张，共 32 张）：
  - 四种资源图标 ×4（喵喵：糖块 / 糖浆 / 糖纸 / 跳跳糖；经典：煤炭 / 石油 / 垃圾 / 铀）
  - 六种电厂卡面 ×6（4:5 无文字底板：右上留卡号空位、底部留 16% 空白标签带）
  - 地图底图 ×1（4:3，不含节点与连线，节点/连接由代码叠加）
  - 页面 ×5（9:16 竖屏：① 对局主屏·电厂页签 ② 对局主屏·燃料页签 ③ 对局主屏·地图页签 ④ 城市建造抽屉 ⑤ 结算页）
- 工具：ImageGen（参考图模式）；原始大图在工作区 `grid_gen/`，归档副本 `specs/minigame/assets/grid/{cat_patisserie,classic_grid}/`，评审合图 `verify/S9_UI评审_糖果工坊.png` / `verify/S9_UI评审_电力公司.png`（脚本 `specs/minigame/exports/prepare_grid_review.py`）

## 视觉约束

- 喵喵主题 `cat_patisserie`《糖果工坊》：软萌手绘水彩绘本风（同大厅封面 `lobby_cover_grid_core.jpg`），暖棕彩铅描边 + 水彩晕染 + 纸纹 + 白色贴纸模切边；奶油白 `#FFFDF9`、樱花粉 `#FFE6EE`、蜂蜜黄 `#FFC857`、蜜桃 `#FFE1D6`、主粉 `#FF8FA3`、文字棕 `#5B4636`、薄荷绿 `#7BC47F`；糖料四色（粉 `#f2a6c0` / 琥珀 `#d98a3c` / 蓝紫 `#8b8fc7` / 玫红 `#e2557f`）
- 经典主题 `classic_grid`《电力公司》：复古印刷 / 羊皮纸风（色板参考品牌封面 `cover_classic_grid.png`，插画参考 `cover_classic_grid_gems_core.png`），深棕墨线描边 + 平涂复古色 + 纸纹；羊皮纸 `#fbf3df`、砖红 `#a93c2c`（主按钮）、赭金 `#b06a33`、深棕墨 `#33261a`、森林绿 `#3f7d5f`、钢蓝灰 `#3b4852`；燃料四色（煤棕 `#6a5140` / 钢蓝灰 `#3b4852` / 赭金 `#c49a2c` / 砖红 `#b0402f`）
- 两主题完全独立，不共用素材（只共用 42 城节点坐标与玩法逻辑）
- 页面布局（两主题一致，按 Web 版 `apps/web/src/games/grid-core/ui/`）：
  - 顶栏：左圆钮返回（←）；中两行「第 N 回合 · 阶段名」/「阶段 x · n 人局」；右「规则」胶囊 + 日志圆钮 + 聊天圆钮
  - 回合条：状态点 + 「轮到你 · 当前操作提示」+ 右侧倒计时胶囊
  - 四页签：电厂 | 燃料 | 地图 | 公司（当前页签 = 浅色凸起胶囊；有可行动时右上角红点）
  - 内容区：电厂页 = 当前市场 4 张（阶段三 6 张单排）+ 未来市场（压暗）+ 我的电厂 + 对手；燃料页 = 资源市场 4 行（圆形图标 + 名称/存量 + 单价 + 购买 + 价格轨道，展开后 − / 数量 / + / 确认购买 / 取消）；地图页 = 可拖动缩放底图 + 城市节点 + 房屋/连接 + 图例 + 复位；公司页 = 我的公司卡 + 我的电厂与燃料 + 我的城市 + 对手
  - 底部行动条：主阶段一个主按钮（提名并开价 / 加价·放弃出价 / 确认建造 / 确认发电…），采购与铺设阶段为 ghost「结束采购」「结束铺设」；等待时改为等待提示
  - 底部抽屉：圆角上沿 + 拖动条；标题 + 右上 ×；正文；底部主按钮 + ghost（取消/关闭）

## 布局与组件

| 组 | 内容 | 比例 · 生成尺寸 | 后期排字 / 叠加区 |
|---|---|---|---|
| 资源图标 | 4 种资源，单物件 + 贴纸白边，居中约 60% | 1:1 · 2048×2048 | 无（UI 内圆形裁切显示；图内禁止文字） |
| 电厂卡面 | 6 种类型各 1 张：底框 + 空白卡号章（左上）+ 插画 70% + 底部空白标签带 16% | 4:5 · 1824×2272 | 卡号 / 底价（左上章）；燃料图标×数量 + 闪电产能（底部带）由代码叠加 |
| 地图底图 | 6 区域 + 河流/道路/地标，**不画节点、连线、文字** | 4:3 · 2368×1728 | 42 个城市节点（`cityNodes` 坐标）、连接线、房屋、虚线圈可建造、图例、提示 |
| 页面 | ① 电厂页 ② 燃料页 ③ 地图页 ④ 城市建造抽屉 ⑤ 结算页 | 9:16 · 1536×2688 | 评审稿内文字为示意；落地全部由代码用 `packs/grid_core.json` 词表排字 |

## 状态

- `generated`：v1 评审稿 32 张（`approved: false`），只在 `specs/minigame/assets/grid/` 归档，不改任何运行时资源
- `approved` 后：去底 → 压缩 → 写入 `themes/<themeId>/assets/grid_core/`（fuels / plants / board / decor）→ `games/grid/` 渲染器按本稿布局实现 → 三机型 + 联机复验

## 图像生成提示词

### 喵喵主题《糖果工坊》

参考图：`apps/minigame/src/images/lobby_cover_grid_core.jpg`（仅作画风与配色参考）。

统一前缀（CAT）：
```text
Use image 1 ONLY as art-style and palette reference: soft hand-drawn watercolor picture-book illustration, warm light-brown colored-pencil outlines, gentle watercolor washes with subtle paper texture, pastel cream / sakura pink / honey yellow / mint green palette, soft top-left light, cozy kawaii children's picture book mood. Do NOT copy its scene, cats, machines or layout. Absolutely no text, no letters, no numbers, no logo, no watermark, no signature.
```

1. 糖块：`<CAT> + a small tidy pile of three plump pastel-pink sugar cubes with rounded corners, each dusted with tiny sparkling sugar crystals, a subtle heart embossed on the front cube, a few loose sugar sparkles and tiny star glints around them. Thick white die-cut sticker outline around the subject. IMPORTANT: the watercolor painting must cover ONLY the sugar cubes and their sticker outline; the rest of the image is a plain flat pure white background (#FFFFFF) with NO colored paper, NO blue or turquoise watercolor wash, NO speckled texture, NO rectangle, NO frame, NO border, NO shadow. Centered and large (about 60% of the frame), square 1:1.`
2. 糖浆：`<CAT> + a cute little round glass jar of glowing golden-amber syrup with a cork stopper and a tiny pink ribbon bow around its neck, a little wooden syrup dipper resting beside it, glossy highlights and tiny bubbles inside the syrup. Thick white die-cut sticker outline … IMPORTANT: … ONLY the jar and the dipper … plain flat pure white background (#FFFFFF) … square 1:1.`
3. 糖纸：`<CAT> + two wrapped hard candies in translucent periwinkle-violet candy wrappers with twisted ruffled ends, one resting slightly in front of the other, tiny star sparkles on the wrapper paper, glossy highlights. Thick white die-cut sticker outline, centered (60%), isolated on a flat pure white background (#FFFFFF), square 1:1.`
4. 跳跳糖：`<CAT> + a small open rose-pink candy packet tilted forward with tiny vivid pink popping-candy crystals spilling out and fizzing, little crackling star bursts, pop sparkles and fizz bubbles dancing above the crystals. Thick white die-cut sticker outline, centered (60%), flat pure white background (#FFFFFF), square 1:1.`
5–10. 电厂卡面 ×6（4:5）：`<CAT> + portrait 4:5 mobile board-game stove card, rounded corners, a soft cream paper card with a thin blush-pink inner border line and a mint-green outer edge like a layered sticker. Center 70%: watercolor illustration of {SUBJECT}. Top-left corner: a blank rounded-square cream badge with a thin brown outline (empty, reserved for a price number). Bottom 16%: a clean empty cream label band separated by a thin dashed pink line (completely blank, reserved for game text and icons). No writing anywhere on the card.`
   - fuel_1 糖块烤炉：`a cute pastel-pink candy stove with a hopper full of pink sugar cubes beside it, a round glass oven window glowing warm, a little mint chimney puffing heart-shaped steam, sparkles`
   - fuel_2 糖浆汽水机：`a cute mint-green and honey-yellow soda fountain machine with a glass tank full of glowing golden syrup, curly striped straws, fizzy bubbles and a little tap dripping amber syrup into a small glass cup, sparkles`
   - fuel_3 糖纸焚化炉：`a cute periwinkle-lilac little furnace with a round glowing mouth, crumpled violet candy wrappers being tipped into it from a tiny wooden cart, sweet swirls of pale smoke and tiny sparks, sparkles`
   - fuel_4 跳跳糖反应堆：`a cute round glass-dome reactor on a cream base with vivid pink-red popping candy fizzing and crackling inside, tiny pop stars and fizz bubbles, candy-cane cooling coils curling around the dome, sparkles`
   - hybrid 双拼烤炉：`a cute double-fuel stove with two hoppers: a pink sugar-cube bin on the left and a glowing amber syrup jar on the right, both feeding a warm glowing oven in the middle with two little taps, a swirl of steam, hearts and sparkles`
   - eco 阳光风车：`a cute pastel pinwheel windmill with mint-green and honey-yellow blades standing on a little green hill, a smiling honey-yellow sun peeking behind it, tiny flowers, leaves and clean sparkling breeze swirls, no fuel`
11. 地图底图（4:3）：`<CAT> + landscape 4:3 illustrated board-game map, a top-down storybook map of a whimsical pastel candy country divided into six soft watercolor regions: strawberry-pink hills, mint-green meadows, honey-yellow farmlands, peach-orange orchards, lavender-violet mountains, and sky-blue lakes and rivers, with winding cream roads and candy-striped paths crossing between them, a chocolate river, a striped-candy forest, tiny lollipop trees, sugar-cube rocks, and a few tiny candy cottages with no people. Light, airy and uncluttered with generous open space so game pieces can be placed on top; soft watercolor washes; no city dots, no road markers, no dotted circles, no border, no text, no labels, no numbers, no compass.`
12–16. 页面 ×5（9:16，图 1 仅作画风与配色参考）：`Mobile game UI screen mockup, vertical 9:16 portrait, full-screen layout of a cozy Chinese casual board game, rendered in the same soft hand-drawn watercolor picture-book style as image 1 … cream paper panels, rounded corners, blush-pink and mint-green accents, warm light-brown outlines …` + 逐页描述：
   - 电厂页：顶栏（返回 / 「第 3 回合 · 竞拍」+「阶段 2 · 2 人局」/ 规则 + 日志 + 聊天）· 回合条「轮到你 · 提名烤炉或放弃」+ 0:42 · 四页签（烤炉 选中 / 糖料 / 地图 / 工坊）· 当前市场 4 张（第 1 张粉框高亮）+ 未来市场 4 张压暗 + 我的烤炉 2 行 + 对手 2 行 · 底栏主按钮「提名并开价」
   - 糖料页：同上顶栏（「第 5 回合 · 采购糖料」）· 回合条「轮到你 · 从最便宜端买糖料」· 页签「糖料」选中 · 「糖料市场」+ 4 行（圆图标 + 名称 + 存量 + 单价 + 购买 + 价格轨道 1–8）· 第 1 行展开购买面板（− 2 + 「= 6 糖果币」确认购买 / 取消）· 底栏 ghost「结束采购」
   - 地图页：「第 7 回合 · 铺设」· 页签「地图」选中 · 放大糖果地图 + 14 个圆形城镇节点 + 粉/蓝糖果屋 + 条纹糖管 + 3 个绿色虚线圈 · 图例「可开店 / 糖管 / 空镇 / 我的分店 / 对手分店」· 复位 · 提示行「190% · 可拖动地图 · 点击绿色虚线圈的甜品镇开店」· 底栏 ghost「结束铺设」
   - 城市建造抽屉：地图页压暗做背景 + 底部抽屉（拖动条 / 「草莓镇 · 草莓丘」+ × / 「店铺位（第 1 间）」三个格：对手蓝屋 + 粉虚线空位 + 灰空格 / 「糖管费用 +12」「店铺位费用 +8」/ 合计 20 糖果币 / 「最短糖管：糖果码头 → 草莓镇」「现金 58 → 38」/ 主按钮「确认开店」+ ghost「关闭」）
   - 结算页：奖杯 + 「对局结束」+「按「可供电小镇数」结算 · 第 12 回合」+ 三名排名卡（头像 / 名字 / 大分数「7 镇」/「小镇 9 · 现金 42 · 烤炉 4」）+ 「再来一局」+「返回大厅」
   - 每张结尾：`All Chinese text must be crisp, correctly spelled, legible UI text, no garbled characters.`

### 经典主题《电力公司》

参考图：图 1 `cover_classic_grid.png`（色板 / 印刷感）、图 2 `cover_classic_grid_gems_core.png`（平涂复古插画风）。

统一前缀（CLS）：
```text
Use image 1 ONLY as palette and print-mood reference (aged parchment cream, brick red, ochre gold, deep brown ink, forest green, slate blue; vintage print feeling) and image 2 ONLY as illustration-style reference (flat mid-century vintage print illustration with bold dark-brown ink outlines, muted retro colours, subtle paper grain and light shading). Do NOT copy the scenes, text, frames or layouts of the references. Absolutely no text, no letters, no numbers, no logo, no watermark, no signature.
```

1. 煤炭：`<CLS> + a small neat heap of faceted dark brown-black coal lumps with a few loose chunks in front, bold dark-brown ink outlines, muted flat shading, a couple of tiny cream sparkle highlights. Thin aged-cream die-cut sticker outline, centered (60%), flat pure white background (#FFFFFF), square 1:1.`
2. 石油：`<CLS> + a squat vintage steel oil drum in slate blue-grey with two rolled ribs, a glossy dark teal-black oil drop emblem on the front of the drum, a small oil puddle at its base … square 1:1.`
3. 垃圾：`<CLS> + a dented vintage metal trash can in ochre gold with its lid tilted open, crumpled paper, a tin can and a glass bottle peeking out, a small rusty dent, bold dark-brown ink outlines, muted flat shading with cream highlights. Thin aged-cream die-cut sticker outline, centered (60%), flat pure white background (#FFFFFF), square 1:1.`（出图带青色纸纹底，已脚本漂白 + 裁去 5.5% 边缘）
4. 铀：`<CLS> + a sturdy vintage glass canister with riveted metal caps holding two glowing red-orange uranium fuel rods standing upright, a soft warm red-orange glow around them, a few tiny cream sparkles … square 1:1.`
5–10. 电厂卡面 ×6（4:5）：`<CLS> + portrait 4:5 mobile board-game power-plant card, rounded corners, aged parchment cream card with a thin double dark-brown ink border and small ochre-gold corner accents, vintage printed feel. Center 70%: flat print illustration of {SUBJECT}. Top-left corner: a blank rounded-square parchment badge with a dark-brown ink outline (empty, reserved for a price number). Bottom 16%: a clean empty parchment label band separated by a thin dashed brown line (completely blank, reserved for game text and icons). No writing anywhere on the card.`
   - fuel_1 煤炭电厂：`a vintage brick-red brick power plant with a tall smokestack puffing rounded cream smoke clouds, a coal hopper and a small pile of black coal at its side, arched windows glowing warm, ochre-gold trim`
   - fuel_2 石油电厂：`a slate-blue steel oil power station with a round storage tank, riveted pipes, a small pumpjack and a flare stack burning a modest orange flame, ochre-gold trim`
   - fuel_3 垃圾电厂：`an ochre-gold and cream incinerator building with a big open hopper being fed scraps and trash bags from a tipped cart, a chimney with looping cream smoke swirls, a round furnace window glowing orange`
   - fuel_4 核电厂：`a plum-and-cream nuclear power station with a rounded reactor dome and two tapering cooling towers releasing soft rounded steam clouds, a glowing red-orange accent light, neat riveted pipework`
   - hybrid 混合电厂：`a hybrid power station with two side-by-side fuel silos feeding a central turbine hall: a brick-red coal hopper with black coal on the left and a slate-blue oil tank with a dark oil drop on the right, a small orange flame and a small oil drop emblem above the turbine hall, riveted pipes`
   - eco 环保电厂：`three tall cream vintage wind turbines standing on a forest-green hill with rolling ochre farmland, a golden sun with straight rays behind them, small trees and a slate-blue river, clean curved breeze lines`
11. 地图底图（4:3）：`<CLS> + landscape 4:3 illustrated board-game map of the contiguous United States in flat mid-century vintage print style: aged parchment cream sea and margins, the landmass coloured in six muted regional tones (prune purple, forest green, ochre gold, brick red, warm brown, olive green), thin dark-brown ink regional boundary lines, subtle mountain ridges in the west, the Mississippi river and Great Lakes in slate blue, and tiny vintage icons of factories, oil derricks, wind turbines, pine forests and grazing cattle scattered sparsely. Light, airy and uncluttered with generous open space so game pieces can be placed on top; bold ink outlines and paper grain; no text, no labels, no numbers, no city dots, no dotted circles, no compass, no legend, no decorative frame.`
12–16. 页面 ×5（9:16）：`Mobile game UI screen mockup, vertical 9:16 portrait, full-screen layout of a vintage-styled Chinese board game, rendered in the same aged-parchment vintage print style as image 1 … warm parchment cream surfaces #fbf3df, brick red #a93c2c primary buttons, ochre gold accents #b06a33, deep brown ink outlines #33261a, subtle paper grain, rounded panels …` + 与喵喵页相同的结构与文案（电厂 / 燃料 / 地图 / 公司；「提名并开价」「结束采购」「结束铺设」「确认建造」「关闭」「再来一局」「返回大厅」），仅把「烤炉→电厂、糖料→燃料、小镇→城市、糖果币→电力币、开店→建造、糖管→连接」逐字替换；经典页签栏为深棕底 + 羊皮纸选中胶囊，主按钮为砖红底奶油字。
   - 城市建造抽屉：背景为美国地图页压暗；抽屉标题「芝加哥 · 中西部」；建筑位 3 格；连接费用 +12 / 建筑位费用 +8 / 合计 20 电力币；「最短连接：底特律 → 芝加哥」「现金 58 → 38」。

## 反向限制

- 卡面 / 图标 / 地图底图内不得有文字、字母、数字、招牌、水印、签名、假文字；页面 mockup 内文字只作布局示意
- 图标不要彩色纸底 / 色块 / 边框；不要写实照片、3D 厚涂、粗黑描边或霓虹高饱和
- 不要跨主题串皮：喵喵不得出现工业齿轮 / 金属管道 / 仪表盘 / 猫；经典不得出现糖果 / 粉彩奶油风
- 地图底图不得画城市圆点、连线、图例、指北针，避免与代码叠加的 42 城节点重影

## 验收记录

- 版本：v1（2026-12-24，`approved: false`，待用户评审）
- 工具：ImageGen（参考图模式）；共生成 34 次（32 张 + 糖块 / 糖浆 2 张重画白底）
- 已知小瑕疵（评审时请留意，落地会修正）：① 页面示意图内个别文字为模型直出（如「方糖 / 薄荷糖 / 泡泡糖」「1号 煤炭电厂 / 2号 燃气电厂」、地图页个别城镇名），正式版全部由代码按词表排字；② 城市建造抽屉的背景 mockup 是模型自绘的通用游戏底（压暗），落地时背景为真实地图页；③ 糖块 / 糖浆已重画为白底，垃圾图标底部仍残留少量黑墨点（落地去底时会清掉）
- 产物：`specs/minigame/assets/grid/{cat_patisserie,classic_grid}/` 各 16 个文件；合图 `verify/S9_UI评审_糖果工坊.png`、`verify/S9_UI评审_电力公司.png`（2200×3555）
