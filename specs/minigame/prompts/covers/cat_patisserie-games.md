# 喵喵主题（cat_patisserie）四款玩法主卡片封面 · v1 / v2（当前评审稿：v2）

## 页面定位

- 归属：`lobby`（大厅主页）主卡片封面插画 —— 喵喵主题下 4 款非默认玩法的「整幅水彩封面」
- 对应玩法：`grid_core` 糖果工坊 / `habitat_core` 喵喵林间 / `island_core` 喵喵庄园 / `gizmos_core` 爆珠糖屋
- 基准页：`prompts/pages/lobby.md`（已批准 v1）与 `assets/pages/lobby-v1.png`、`apps/minigame/src/images/lobby_cover.jpg`（喵喵甜品屋主卡片水彩封面）
- 背景：用户 2026-12-23 反馈「喵喵主题下糖果工坊的 UI 图不对，得有这个玩法的特点，画风和喵喵主题版的璀璨宝石（喵喵甜品屋：厨师猫猫在烹饪）一样」；此前 4 款玩法都错用了经典主题回退来的扁平矢量主题封面 `cover_cat_patisserie.png`（糖果工厂平涂风），与大厅的水彩猫厨师画风割裂，也看不出各玩法在做什么
- 用途：作为 `lobby` 主卡封面区（设计坐标 362×230，约 1.574:1）的整幅插画；切换玩法胶囊时显示对应玩法插画

## 视觉约束

沿用 `lobby` 已批准插画基准（`lobby_cover.jpg` / `boot-loading-v1-art.png`）的全部视觉语言：

- 画风：软萌手绘水彩绘本风（Soft hand-drawn watercolor picture-book），暖棕色彩铅细描边，柔和晕染、纸纹质感
- 主体：圆脸胖嘟嘟的奶油橘小猫（橘白花纹、粉腮红、大棕眼），戴白色云朵厨师帽（帽檐绣粉色猫爪印）、奶油白围裙；一只戴迷你厨师帽的小黄鸡伙伴
- 贴纸感：主角与关键道具外圈一圈白色模切贴纸描边（die-cut sticker outline）
- 配色：奶油白 `#FFFDF9`、樱花粉 `#FFE6EE`、蜂蜜黄 `#FFC857`、橘猫橘 `#F8A85E`、蜜桃底 `#FFE1D6`；点缀小爱心、闪星、糖粒
- 背景：从奶油白到蜜桃粉的柔和纵向渐变 + 细密波点 + 小闪星，画面左右两侧留出柔和空白边距（供奶油滴落层/UI 覆盖），底部自然渐隐到奶油色
- 光源：统一左上柔光；无强投影、无厚涂 3D、无粗黑描边
- 比例与尺寸：3:2 生成（2496×1664）→ 居中裁切至 1.574:1 → 缩放 1074×684 JPEG（与 `lobby_cover.jpg` 同规格）

## 场景与元素（每张图的玩法特征）

| 玩法 | 玩法内核（原版对应） | 画面主体 | 玩法特征元素（必须出现） |
|---|---|---|---|
| 糖果工坊 `grid_core` | 《电力公司》重皮：拍卖糖厂、囤积燃料、点亮糖屋 | 猫厨师站在迷你糖果工坊前，双手捧一罐彩色糖果 | 薄荷绿+粉色糖果机器（圆管、仪表盘、暖光灯泡）、彩色糖果传送带、玻璃罐装的「糖块 / 糖浆 / 糖纸 / 跳跳糖」燃料、拐杖糖管道连着的姜饼糖果屋、捧糖罐的小黄鸡 |
| 喵喵林间 `habitat_core` | 生态拼图（卡斯卡迪亚式）：选地形拼栖息地 + 野生动物 | 猫厨师坐在林间野餐垫上摆弄六边形地形块 | 四块圆角六边形「栖息地」地形块（雪山 / 松林 / 池塘 / 花草地）、探头的蓝色小鸟、蝴蝶、刺猬、小兔、池塘小鱼、装着马卡龙草莓的野餐篮、蘑菇与野花、柔和绿树 |
| 喵喵庄园 `island_core` | 庄园经营 + 装船贸易：选角色、种田、建房、卖货、装船 | 猫厨师端着一份草莓奶油点心，站在庄园面包坊前 | 粉顶庄园面包坊 + 糖果风车、蓝莓灌木田与奶油玉米地、装有蓝莓酱罐 / 方糖 / 肉桂卷 / 可可罐 / 奶油玉米的木箱木桶、码头边载满木桶的小帆船、提篮子的小黄鸡 |
| 爆珠糖屋 `gizmos_core` | 爆珠发明（Gizmos 式）：连锁触发、滚珠连锁反应 | 戴护目镜的猫厨师摇着爆珠滚珠机手柄 | 装满彩色爆珠的大玻璃球、柔和彩虹弯管、漏斗滑道、滚动发光爆珠触发星星 / 爱心 / 泡泡爆开的连锁反应、发光圆顶糖果屋、拿小杯接爆珠的小黄鸡 |

## 状态

- `default`：上表四张整幅封面（生成稿 v1，待用户评审）
- 选中任一玩法胶囊 → 主卡片封面区切换为对应插画（整块铺满 `artMode`），封面左上的「免费」徽标、右上的草莓糖霜贴纸、底部奶油滴落层由代码叠加，不烘焙进插画
- 切到经典主题 → 仍用经典主题各自的品牌封面（`cover_classic_grid*.png`），本组插画只服务 `soft-cute` 喵喵主题

## 图像生成提示词

参考图（风格与角色一致性）：`apps/minigame/src/images/lobby_cover.jpg`（已批准的大厅主卡片水彩封面）

统一前缀（4 张共用）：

```text
Keep the exact same art style, palette, line work, soft peach-pink dotted background, sparkles, warm top-left light and white die-cut sticker outline as image 1. Replace the scene with: <玩法场景> ... Same cute proportions as image 1 (big head, round body, rosy cheeks, soft watercolor shading). Soft hand-drawn watercolor picture-book illustration, cozy mobile board-game cover, single focused scene centered horizontally, wide soft empty cream-pink margins on the left and right for UI overlays, gentle bottom fade into cream, high detail, charming kawaii children's picture book style. Absolutely no text, no letters, no numbers, no logo, no watermark, no frame, no border.
```

### 1) 糖果工坊 · candy-workshop-v1.png

```text
<玩法场景> = 糖果工坊 (Candy Workshop) — a chubby orange tabby kitten pastry chef wearing the same puffy white cloud chef hat with tiny pink paw print and the same cream-white apron, standing proudly in front of a whimsical miniature candy factory: a pastel mint-and-pink candy-making machine with rounded pipes, cute gauges and warm glowing bulbs, a conveyor belt of colorful wrapped candies, glass jars filled with sugar cubes, honey syrup bottles, striped candy wrappers and sparkling popping candy, a tiny gingerbread candy house with glowing windows connected to the machine by candy-cane pipes, a small yellow chick helper holding a candy jar.
```

### 2) 喵喵林间 · kitty-grove-v1.png

```text
<玩法场景> = 喵喵林间 (Kitty Grove) — a chubby orange tabby kitten pastry chef wearing the same puffy white cloud chef hat with tiny pink paw print and the same cream-white apron, sitting happily in a sunlit watercolor forest clearing, arranging big rounded hexagonal habitat tiles on a picnic blanket: the tiles show a tiny snow mountain, a pine forest, a little pond and a flower meadow; friendly little forest critters peeking around — a small blue bird, a butterfly, a hedgehog, a bunny, a tiny fish in the pond; a woven picnic basket with macarons, strawberries and berries, soft mushrooms and wildflowers, pastel green trees and bushes framing the scene, a small yellow chick helper peeking from the basket.
```

### 3) 喵喵庄园 · kitty-manor-v1.png

```text
<玩法场景> = 喵喵庄园 (Kitty Manor) — a chubby orange tabby kitten pastry chef wearing the same puffy white cloud chef hat with tiny pink paw print and the same cream-white apron, standing proudly in front of a cozy storybook pastry manor: a cute little manor bakery house with a pink roof and a candy windmill, a berry bush garden and a little cream-corn patch, wooden crates and barrels full of goods — blueberry jam jars, sugar cubes, cinnamon rolls, cocoa tins and cream corn — and a tiny wooden sailing ship loaded with barrels and candies at a small dock on the right, a small yellow chick helper carrying a basket of berries.
```

### 4) 爆珠糖屋 · popping-house-v1.png

```text
<玩法场景> = 爆珠糖屋 (Popping Candy House) — a chubby orange tabby kitten pastry chef wearing the same puffy white cloud chef hat with tiny pink paw print and the same cream-white apron, with cute round goggles resting on the chef hat, happily turning a crank on a whimsical bubble-candy marble machine: a big clear glass globe filled with colorful popping-candy beads, swirling pastel rainbow tubes, little funnels and chutes where glowing candy beads roll and trigger tiny sparkling bursts of stars, hearts and popping bubbles, a chain reaction of fizzing candies, and a little glowing dome-shaped candy house behind; a small yellow chick catching popping candy in a tiny cup.
```

## 反向限制

- 不要任何文字 / 字母 / 数字 / 招牌 / 商标 / 水印 / 画框
- 不要写实照片风、3D 厚涂、粗黑描边、尖锐棱角、冷色或霓虹高饱和
- 不要改变主角设定（橘猫厨师 + 云朵厨师帽猫爪印 + 奶油围裙 + 小黄鸡），不要换画风成扁平矢量或赛璐璐
- 不要角色被裁切、元素粘连、主体被道具遮挡；四张图构图重心居中、左右留白，避免贴边元素被主卡片圆角裁掉
- 不要出现原版《电力公司》《卡斯卡迪亚》《新大陆总督》《爆珠发明》的写实工业/历史元素（电线塔、蒸汽机、殖民地建筑、中世纪工坊），一律转译为甜品 / 烘焙语汇

## 验收记录

- 版本：v1（已被 v2 取代 → `stale`）；2026-12-23 用户反馈「怎么都是戴着这个帽子的猫，可以弄不同的猫（缅因猫/布偶猫/暹罗猫/矮脚猫），厨师帽是给厨师戴的」→ 产出 v2（当前评审稿，`generated`、`approved: false`，见文末「v2 修订」）
- 生成日期：2026-12-23；工具：ImageGen（参考图生图 / edit 模式，参考图 = `apps/minigame/src/images/lobby_cover.jpg`，未指定尺寸 → 实际输出 2496×1664）
- 产物（`assets/covers/`，PNG 归档，与 `asset-manifest.yaml` 登记一致）：
  - `candy-workshop-v1.png`（1074×684，1000.0 KB）
  - `kitty-grove-v1.png`（1074×684，996.0 KB）
  - `kitty-manor-v1.png`（1074×684，1065.1 KB）
  - `popping-house-v1.png`（1074×684，979.6 KB）
- 原始大图（2496×1664 PNG）：工作区 `covers_gen/cat_*.png`
- 落地时由 `tools/prepare_lobby_covers.py` 从上述 PNG 转 1074×684 JPEG（quality 88，约 115–130 KB/张）写入 `apps/minigame/src/images/lobby_cover_<gameId>.jpg`（与 `lobby_cover.jpg` 同规格，控制主包体积）
- 自检清单：
  - [x] 画风 / 配色 / 白边贴纸 / 波点背景与 `lobby_cover.jpg` 一致
  - [x] 主角（橘猫厨师 + 云朵厨师帽 + 围裙）与小黄鸡保持同一设定
  - [x] 每张都有该玩法可辨认的特征道具（见「场景与元素」表）
  - [x] 无任何文字 / 水印 / 商标；无越界裁切主体
  - [x] 尺寸 1074×684，与 `lobby_cover.jpg` 同规格
  - [x] 用户评审：**通过**（2026-12-23「封面通过」）
- 评审通过后的落地计划：`lobby` 主卡片封面在 `soft-cute` 主题下按当前玩法取对应插画（`images/lobby_cover_<gameId>.jpg`，`lobby_cover.jpg` 继续作 `gems_core` 与缺图回退）；`build.mjs` / `check.mjs` 补产物校验；三机型截图复验。


---

## v2 修订（2026-12-23，当前评审稿）

### 修订原因

用户反馈：四张图主角都是同一只戴云朵厨师帽的橘猫，「厨师帽是给厨师（喵喵甜品屋）戴的」，要求四款玩法换成不同品种的猫，并给出每只猫的身份道具：
- 喵喵林间 → 记录动物的小探险家：拿放大镜、戴飞行员眼镜（护目镜）
- 喵喵庄园 → 穿衣服（工装背带裤 + 小礼帽）拿小铲子
- 爆珠糖屋 → 拿个糖果（大棒棒糖）
- 糖果工坊 →（未指定）配为暹罗猫小工坊师傅：小围裙 + 工具腰带 + 糖果拐杖扳手，不戴厨师帽

### 角色设定表（v2）

| 玩法 | 猫品种（画法要点） | 服装 / 道具 | 保留的玩法特征元素 |
|---|---|---|---|
| 糖果工坊 `grid_core` | **暹罗猫**：奶油色短毛 + 巧克力色重点色（耳/面罩/爪/尾）+ 蓝宝石眼 | 奶油小围裙 + 小皮工具腰带（无帽），一手拿糖果拐杖扳手、一手拉糖果机拉杆 | 薄荷绿+粉糖果机器（圆管/仪表/暖光灯泡）、糖果传送带、糖块罐/糖浆瓶/糖纸/跳跳糖罐、拐杖糖管道连的姜饼糖果屋、捧糖罐小黄鸡 |
| 喵喵林间 `habitat_core` | **缅因猫**：大蓬松姜棕长毛 + 猞猁尖儿耳簇 + 蓬松大尾巴 + 奶油胸毛 | 额头上推着的圆形飞行员护目镜（棕皮带）+ 绿色小领巾，一手举金框放大镜凑眼观察（无帽） | 圆角六边形栖息地地形块（雪山/松林/池塘/花草地）、蓝色小鸟/蝴蝶/刺猬/小兔/池塘小鱼、马卡龙草莓野餐篮、蘑菇野花、小黄鸡 |
| 喵喵庄园 `island_core` | **布偶猫**：长毛奶油白 + 灰棕双色耳与面罩（白色倒 V 开脸）+ 天蓝眼 + 蓬松胸毛大尾巴 | 薄荷蓝背带工装裤 + 奶油衬衣 + 小草帽（缎带，无厨师帽），双手拿木柄小园艺铲 | 粉顶庄园面包坊 + 糖果风车、草莓蓝莓灌木田 + 奶油玉米地小栅栏、货箱木桶（蓝莓酱罐/方糖/肉桂卷/可可罐/奶油玉米）、码头载货小帆船、提篮小黄鸡 |
| 爆珠糖屋 `gizmos_core` | **矮脚猫**：圆脸短毛奶油姜虎斑、非常短的粗短小短腿、大眼粉鼻 | 淡黄色针织小背心（无帽），双手抱着一根大彩色漩涡棒棒糖 | 装满彩色爆珠的大玻璃球机、彩虹弯管、漏斗滑道、连锁爆开的星星/爱心/泡泡、发光圆顶糖果屋、拿小杯接爆珠的小黄鸡 |

### 图像生成提示词（v2）

参考图仍为 `apps/minigame/src/images/lobby_cover.jpg`，但口径改为「只当画风参考，不抄角色」。统一前缀：

```text
Use image 1 ONLY as a style reference: same soft hand-drawn watercolor picture-book technique, gentle warm-brown crayon line art, same pastel cream and sakura pink palette, soft peach-pink gradient background with tiny dots, sparkles, little hearts and stars, white die-cut sticker outline around the character and key props, warm top-left soft light, high detail, charming kawaii children's picture book style. Do NOT copy the orange tabby kitten, chef hat or apron from image 1. Draw a completely new character: <品种 + 服装道具 + 场景> ... Single focused scene centered horizontally, wide soft empty cream-pink margins on the left and right for UI overlays, gentle bottom fade into cream. Absolutely no text, no letters, no numbers, no logo, no watermark, no frame, no border.
```

#### 1) 糖果工坊 · candy-workshop-v2.png（暹罗猫）

```text
<品种 + 服装道具 + 场景> = a chubby cute Siamese kitten (cream-colored short fur, dark chocolate-brown seal-point ears, face mask, paws and tail, bright sapphire blue eyes, pink nose, rosy cheeks, big head and round chibi body), wearing a small cream work apron and a little leather tool belt (no chef hat), standing proudly beside a whimsical miniature candy factory: a paw holding a big striped candy-cane wrench, the other paw resting on a lever of a pastel mint-and-pink candy-making machine with rounded pipes, cute gauges and warm glowing bulbs, a conveyor belt of colorful wrapped candies, glass jars filled with sugar cubes, honey syrup bottles, striped candy wrappers and sparkling popping candy, a tiny gingerbread candy house with glowing windows connected to the machine by candy-cane pipes, a small yellow chick helper carrying a candy jar.
```

#### 2) 喵喵林间 · kitty-grove-v2.png（缅因猫）

```text
<品种 + 服装道具 + 场景> = a chubby cute Maine Coon kitten (large fluffy warm ginger-brown long fur, tufted lynx-tip ears, bushy fluffy tail, soft cream chest ruff, big round eyes, rosy cheeks, big head and round chibi body), a little explorer: wearing round leather aviator goggles pushed up on the forehead with a brown strap, a small green neckerchief, holding a golden-rimmed magnifying glass in one paw and peering through it with a curious happy smile, no chef hat, nestled in a sunlit watercolor forest clearing with big rounded hexagonal habitat tiles on a picnic blanket showing a tiny snow mountain, a pine forest, a little pond and a flower meadow, friendly little forest critters peeking around — a small blue bird, a butterfly, a hedgehog, a bunny, a tiny fish in the pond, a woven picnic basket with macarons, strawberries and berries, soft mushrooms and wildflowers, pastel green trees and bushes framing the scene, a small yellow chick helper peeking from the basket.
```

#### 3) 喵喵庄园 · kitty-manor-v2.png（布偶猫）

```text
<品种 + 服装道具 + 场景> = a chubby cute Ragdoll kitten (long fluffy cream-white fur, soft grey-brown bicolor ears and face mask with white inverted-V blaze, bright sky-blue eyes, pink nose, very fluffy chest ruff and fluffy tail, big head and round chibi body), dressed as a little estate gardener: wearing pastel mint-blue denim overalls over a cream shirt and a small straw sun hat with a ribbon (no chef hat), holding a small wooden-handled garden shovel with both paws, standing happily in front of a cozy storybook pastry manor: a cute little manor bakery house with a pink roof and a candy windmill, a berry bush garden with strawberries and blueberries and a little cream-corn patch with a small wooden fence, wooden crates and barrels full of goods — blueberry jam jars, sugar cubes, cinnamon rolls, cocoa tins and cream corn — and a tiny wooden sailing ship loaded with barrels and candies at a small dock on the right, a small yellow chick helper carrying a basket of berries.
```

#### 4) 爆珠糖屋 · popping-house-v2.png（矮脚猫）

```text
<品种 + 服装道具 + 场景> = a chubby cute Munchkin kitten with very short stubby legs (short fluffy warm cream-and-ginger tabby fur, round face, big sparkling eyes, pink nose, rosy cheeks, round chibi body, tiny paws, tiny tail), wearing a little pastel-yellow knitted vest (no chef hat), happily hugging a giant colorful swirl lollipop candy with both paws, standing beside a whimsical bubble-candy marble machine: a big clear glass globe filled with colorful popping-candy beads, swirling pastel rainbow tubes, little funnels and chutes where glowing candy beads roll and trigger tiny sparkling bursts of stars, hearts and popping bubbles, a chain reaction of fizzing candies, and a little glowing dome-shaped candy house behind; a small yellow chick helper catching popping candy in a tiny cup.
```

### 反向限制（v2 追加）

- **禁止再出现云朵厨师帽 / 厨师服**（厨师帽仅属于喵喵甜品屋的橘猫厨师）；四张主角必须分别是暹罗猫、缅因猫、布偶猫、矮脚猫，不得混同成同一只橘猫
- 不得把 image 1 的小黄鸡、橘猫、围裙、构图原样搬过来，只继承画风 / 配色 / 白边贴纸 / 波点底

### 验收记录（v2）

- 版本：v2（**已通过用户评审**：2026-12-23 用户回复「封面通过，把这四张贴进大厅重新编译」）；状态 `approved`、`approved: true`；v1 标记 `stale`
- 生成日期：2026-12-23；工具：ImageGen edit 模式（参考图 `lobby_cover.jpg`，输出 2496×1664）→ 居中裁 1.574:1 → 1074×684 PNG
- 产物（`assets/covers/`）：
  - `candy-workshop-v2.png`（1074×684，1038.9 KB）
  - `kitty-grove-v2.png`（1074×684，941.1 KB）
  - `kitty-manor-v2.png`（1074×684，963.1 KB）
  - `popping-house-v2.png`（1074×684，1000.6 KB）
- 原始大图（2496×1664 PNG）：工作区 `covers_gen/cat2_*.png`
- 自检清单：
  - [x] 四个品种各不相同且特征可辨（暹罗重点色蓝眼 / 缅因耳簇长毛 / 布偶双色蓝眼长毛 / 矮脚短腿）
  - [x] 无厨师帽；服装道具符合玩法身份（工坊围裙工具腰带+扳手、探险护目镜+放大镜、工装背带裤+小铲子、针织背心+大棒棒糖）
  - [x] 玩法特征元素全部保留（糖机/传送带/四罐燃料/糖果屋；六边形栖息地+小动物；庄园风车+货箱+帆船；爆珠玻璃球彩虹管+圆顶糖果屋）
  - [x] 画风 / 配色 / 波点底 / 白边贴纸与 `lobby_cover.jpg` 一致；无文字 / 水印 / 商标
  - [x] 用户评审：**通过**（2026-12-23「封面通过」）


## 落地实现（S4 返工，2026-12-23）

- **游戏用图**：`apps/minigame/tools/prepare_lobby_covers.py` 把 `assets/covers/*-v2.png` 转成 1074×684 JPEG(q88) → `apps/minigame/src/images/lobby_cover_<gameId>.jpg`（candy-workshop→grid_core 123.3 KB、kitty-grove→habitat_core 137.7 KB、kitty-manor→island_core 135.8 KB、popping-house→gizmos_core 124.1 KB，共 520.9 KB）；`gems_core` 喵喵甜品屋继续用 `lobby_cover.jpg`（`prepare_lobby_cover.py`）。
- **代码**：`src/main.ts` 新增 `LOBBY_ART_COVERS`（gameId → `images/lobby_cover*.jpg`）与 `lobbyArtCoverSrc()` / `lobbyArtCoverImage()`；`lobbyUsesArtCover()` 由「仅主推玩法」放开为「`soft-cute` 主题任一玩法」；主卡片封面与主题演示页封面样例都按当前玩法取整幅水彩面板（`artMode=true` 整块铺满，缺图回退 `lobby_cover.jpg`）；`selectLobbyGame` / `themeAssetSources` 按玩法预加载对应面板并始终带上回退面板；左上「免费」徽标、右上草莓贴纸、底部奶油滴落层仍由代码叠加；`theme-fab` 猫脸缩略图继续裁自 `lobby_cover.jpg`（主题级标识）；经典主题逻辑不变（仍走 pack 封面适配+两侧拉伸）。
- **构建/校验**：`tools/check.mjs` 增 4.6 节校验 `dist/images/lobby_cover_{grid_core,habitat_core,island_core,gizmos_core}.jpg`；`typecheck` 通过；`build:minigame` 主包 1862.7 KB（+520.9 KB，上限 4096 KB）；`check:minigame` 通过；devtools `cli preview` 重新编译；预览壳三机型回归：S4 主流程 390×844/375×812/430×932 各 56/56 PASS、封面切换专项 390×844/375×812/430×932 各 15/15 PASS、console 0；另修验收脚本一处误报（默认头像恰好是猫时只改昵称，提示为「昵称已更新」而非「资料已保存」）。
- **证据**（`verify/`）：`S4返工_封面_{喵喵甜品屋,糖果工坊_暹罗猫,喵喵林间_缅因猫,喵喵庄园_布偶猫,爆珠糖屋_矮脚猫}_390x844.png`、`S4返工_封面_演示页同款_390x844.png`、`S4返工_封面_经典主题不受影响_390x844.png`、375/430 各 2 张、`S4返工_喵喵主题_四玩法封面_v2_预览总览.png`；日志并入 `verify/S4_自动验证日志.txt`。
