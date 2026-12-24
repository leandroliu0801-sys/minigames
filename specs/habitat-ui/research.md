# 调研与设计决策（Research）

## 1. 主题视觉语言（来自 manifest tokens）

| 维度 | 喵喵林间 cat_patisserie | 林语秘境 classic_grid |
|---|---|---|
| 底色 | `#FFF4E8` 奶油渐变（粉→杏） | `#f1e3c4` 羊皮纸渐变 |
| 外壳/框 | 无深框，靠贴纸白描边 | `#1d383a` 深青皮面书壳 |
| 主色 | `#FF8FA3` 草莓粉 | `#a93c2c` 砖红 |
| 辅色/强调 | `#FFC857` 蜂蜜黄 / `#7BC47F` 抹茶绿 | `#b06a33` 铜棕 / `#3d7a66` 墨绿 |
| 文字 | `#5B4636` / 弱 `#9C8878` | `#33261a` / 弱 `#8f7a5e` |
| 圆角 | 12 / 18 / 26 / 999 | 8 / 11 / 15 / 999 |
| 阴影 | 硬边贴地影 + 粉色柔光 | 内描金线 + 深色窄影 |
| 字体 | 圆体（YouYuan/Yuanti/PingFang） | 楷体标题（KaiTi）+ 宋体正文 |
| 地形主色 | 山 #E3B778 / 溪 #8E9BFF / 干 #9C6B4E / 冠 #9BD48A / 田 #FFE08A / 屋 #FF7A93 | 岩 #6a5140 / 河 #3b4852 / 干 #7c5a44 / 冠 #4d8a4f / 草 #c49a2c / 屋 #b8483a |

结论：两主题共享「暖纸底 + 六色地形 + 卡片化」骨架，但材质差异极大——前者是奶油贴纸，后者是皮面书壳 + 铜版画。重设计必须让两套都成立，而不是把粉色稿换色成棕色稿。

## 2. 现有界面基线的问题（docs/games/habitat-core/ui-wireframes.md）

1. **区域过多且层级扁平**：顶栏暂存调色盘、状态行、对手条、明卡行、花园、待客栏、篮子行、日志条 8 层同权，缺少主次。
2. **主题表现不足**：地形片只是彩色六边形，喵喵主题的「奶油点心」与林语主题的「铜版画标本」没有落到图形语言上。
3. **动物卡辨识弱**：小卡同时承载插画、分值、居住图案、爪印点，缩小后互相挤压。
4. **放置反馈可更明确**：合法位 / 暂放位 / 撤回徽章 / 高度角标需要在两种材质下都一眼可辨。

## 3. 重设计策略

### 共享骨架（两主题 1:1 对位）

375×812 单屏 8 段：顶栏 40 → 阶段条 26 → 对手条 34 → 明卡行 96 → 花园（弹性约 294）→ 待客栏 72 → 采集区 80 → 行动条 50。每段位置固定，换主题只换皮。

### 喵喵林间 —— 「草莓奶油森林茶会」

- 底：奶油粉渐变 + 极淡圆点糖霜纹 + 散落小星星/糖粒。
- 容器：白色贴纸卡片（2px 白描边 + 硬边贴地影 `#9B785A` 18%），主操作是亮面粉色果冻按钮（上高光 + 下唇）。
- 地形：六边形变成「点心砖」——山=蛋白霜奶油丘、溪=蓝莓果冻、干=黄油曲奇卷、冠=抹茶树冠、田=香草蛋糕田、屋=草莓奶油小屋；叠层用「错位叠片 + 奶油圆角标（×2/×3）」。
- 动物卡：奶白卡框 + 彩色拱形插画窗（原创矢量动物脸）+ 名字 + 蜂蜜星徽分值 + 爪印进度点；可领卡是薄荷绿描边 + 「可领」角章。
- 落子：猫咪爪印贴纸（玩家色）；采集篮：5 张「藤篮小卡」三枚徽章品字摆放，轮到你时粉色描边 + 「点我拿取」标签。

### 林语秘境 —— 「博物学家考察手账」

- 底：深青皮面书壳（`#1d383a`）+ 内页羊皮纸（`#fbf3df`）+ 四角黄铜包角。
- 容器：羊皮纸底 + 双线墨框 + 铜棕细线；主按钮是砖红蜡封质感（内双线 + 深红硬影）。
- 地形：最初为墨线手绘地形块（羊皮纸底、墨线轮廓、淡彩晕染 + 排线阴影），2026-12-25 改用生成的博物图鉴地形插画（见第 7 节）；高度角标仍是黄铜圆币（×2/×3）。
- 动物卡：博物馆物种图版——拱形铜版画插画窗（墨线排线 + 棕褐淡彩）、名称楷体、分值蜡封红章。
- 落子：黄铜标本针；采集区：5 个「标本托盘」，三枚印章式徽章，轮到你时墨绿描边 + 朱红「可采」小印。

### 共享的交互强调色

- 合法位：薄荷绿高亮（喵喵 `#7BC47F` / 林语 `#3f7d4f`）+ 脉动光环。
- 暂放位：琥珀橙虚线 + 左上角撤回小圆钮 + 高度角标。
- 选中态：主色描边 + 轻微放大 2%。
- 主操作：始终是整屏对比最强的实心块，位于行动条正中。

## 4. 版权与风险

- 喵喵林间改用项目已有手绘水彩位图（直接复用 `antigravity_workspace/projects/boardgame-hub/themes/cat_patisserie/assets/habitat_core/bitmaps`，已复制到 `exports/mock/art/`）：动物插画 8 张（cat/bunny/rabbit/fox/squirrel/bear/hedgehog/duck）、地形六边形 6 张、地形徽章 6 张、爪印 6 张、装饰 6 张（花枝/六边花园/蕾丝/缎带/纸胶带）、品牌 2 张（猫猫头像/布袋）。此前那版扁平矢量动物脸已弃用（用户反馈「太像 AI 画风」）。
- 32 张动物卡按物种就近映射到这 8 张既有插画（deer→rabbit、otter→bear、mole→hedgehog、bird→duck），与后续 habitat-core 运行时复用同一批素材。林语秘境最初为程序化矢量 SVG 线描，后于 2026-12-25 改用图像生成（见第 6 节），两主题共用同一套布局。
- 本设计稿截图为可复现的 HTML/CSS/SVG/PNG 渲染（系统字体：微软雅黑 / 楷体 / 宋体），素材全部来自仓库自身，不引入外部版权资源。
- 风险：375px 宽下 5 张明卡 + 19 格花园的纵向预算紧；已通过固定段高 + 花园弹性区解决。规则、阶段映射与防误触逻辑全部沿用 `docs/games/habitat-core/ui-wireframes.md`。

## 5. 动物卡详情版式（2026-12-25 追加，直接参考 antigravity_workspace）

- 用户要求：先出几张动物卡（含栖息地），版式直接照 `antigravity_workspace` 的 UI——包括动物卡与按钮的位置。因此 `habitat-card-sheet` 不再沿用旧版「大卡片 + 分值阶梯 + 双按钮」，改为逐项复刻 antigravity 的 `CardSheet`：
  - 来源：`antigravity_workspace/projects/boardgame-hub/apps/web/src/games/habitat-core/ui/dialogs.tsx`（`Sheet`/`CardSheet`）与 `habitat.css`（`.sheet`/`.sheet-art`/`.hab-box`/`.sheet-rows`/`.sr`/`.primary.wide`），图案几何取自 `ui/helpers.ts` 的 `glyphModel`（R=22、CELL_SIZE=37、`px`/`anchor` 映射）；示例截图 `docs/design/habitat-grove/prototype/screenshots/05-card-sheet.png`、`13-phone-cards-detail.png`
  - 复刻要点：底部抽屉（顶部圆角 24 + 虚线压边 + 右上胶带）、丝带标题 + 关闭钮、居中卡面（max-h 204）、名称签、面板（左 104px 图案 + 右条件要点）、三行数据、**单枚**通栏主按钮在最底部
  - 保留并本地化的部分：名称签「No.XX · 卡名」用于区分多张卡；林语秘境不贴胶带，改朱红「栖」印 + 铜版画图版 + 纸封按钮
- 六张示例卡（`card_01/07/10/16/26/32`）的数据（`cubes`/`points`/`px`/`anchor`/`habitat`）逐项取自 `packages/games/habitat-core/src/data.ts`，名称取两主题 `packs/habitat_core.json` 的 `cardNames`；状态覆盖 `can-take`（01/10/32）、`can-place`（07/26）、`staged-pending-disabled`（16）。
- 喵喵林间卡面沿用 antigravity 的 8 张动物插画，按卡名就近取图：布丁鼠→hedgehog、焦糖猫→cat、蜜桃鸽→duck、栗子松鼠→squirrel、星糖兔→bunny、月桂狐→fox；林语秘境原用内置矢量动物，现已改为生成的博物图鉴插画（见第 6 节）。

## 6. 林语秘境动物插画改用图像生成（2026-12-25 追加）

- 用户评审时指出林语秘境卡面上的动物是手写矢量线条、过于简陋，要求使用生成式插画。于是用图像生成（`buddy-multimodal-generation` → ImageGen）生成整套「19 世纪博物图鉴」风格插画：铜版画排线 + 水彩淡彩 + 泛黄羊皮纸底 + 动物脚下小草丛，1:1 构图、居中全身、无文字无边框。
- 产物：`exports/mock/art/classic/animals/{cat,rabbit,fox,squirrel,otter,mole,deer,bird,dove,goose,bear,sheep}.jpg`（1024×1024，自 2048 生成图压缩）。
- 模板接入：`animalSVG(species)` 在林语秘境下返回 `<img class="aimg cimg">`，因此卡面图版、主屏明卡/待客栏、图鉴动物卡、结算与对手头像全部同步换图；`.plate` 保留双线墨框 + `PLATE · No` + 蜡封分值，去掉原斜排线与 svg sepia 滤镜；小卡缩略图 `object-fit:cover`。
- 物种对应：`card_01` 岩羊→sheep、`card_10` 斑鸠→dove、`card_14` 灰雁→goose、`card_31` 彩糖雉/虹雉→bird(pheasant)；猫/兔/狐/松鼠/水獭/鼹/鹿/熊沿用同名。喵喵林间不变（继续用 antigravity 水彩位图）。

## 7. 林语秘境地形改用图像生成（2026-12-25 追加）

- 紧接第 6 节，用户要求「按同一套博物图鉴风格再生成 6 张地形插画（岩峰、河流、树干、树冠、草甸、屋舍），替换到棋盘、图鉴和卡面图案上」。
- 产物：`exports/mock/art/classic/terrain/{terr_grey,terr_blue,terr_brown,terr_green,terr_yellow,terr_red}.jpg`（768×768，自 2048 生成图压缩），与动物插画同一 prompt 风格锚（19 世纪铜版画排线 + 水彩淡彩 + 泛黄羊皮纸底、无文字无边框）。
- 模板接入：`terrainTile(terr, r)` 在经典主题下改为「`<clipPath>` 裁成六边形 + `<image>` 切片铺满 + 地形主色 multiply 17% 罩色 + `#3a2a1c` 墨线边」，自动覆盖：棋盘 19 格（含叠层顶面、合法位高亮、暂放橙虚线）、采集篮 24px 小六边形、卡详情栖息地图案（R=22）、物种落在哪格小徽章（r=32）、图鉴六种地形区（r=32）、主屏图案 pips 仍为 `miniHex` 色点（6px 不换图）。
- 低层叠放仍以地形色块（`TERR_COLORS.classic[..][2]`）露 5.2px 边，不做插画重复裁切，避免糊成一团。

## 8. 主屏动物卡改版：不写名字，只给图案 + 爪印，点击看详情（2026-12-25 追加）

- 用户评审提出：「主页的动物卡不用写出动物名字，动物图下面是要求的动物居住环境、居住位置以及这张卡可以完成几次，点击详情的时候才显示完整动物信息」，并给出 habitat-core 现有 `AnimalCard` 截图（图 + 右上「5 绒球」+ 六边形栖息地图案含爪印居住格 + 底部爪印方块数）。
- 对照源码：`minigames/apps/web/src/games/habitat-core/ui/parts.tsx`（`AnimalCard` / `HandCard`）与 `habitat.css`（`.animal-card` / `.ac-art` / `.ac-pts` / `.ac-hab` / `.paw-dot`，`AnimalCard` 只渲染 `HabitatGlyph big=false` 与 `PawDots`，不渲染卡名）；主屏明卡与待客栏全部按此改版。
- 模板改动（`exports/mock/template.html`）：
  - `habitatGlyph(def, big=true)` 增加小号模式（R=11.5，匹配 `glyphModel`）：描边收细、叠层数字角标 r=6.4、爪印缩为 r=5.6 小圆贴在居住格右下；猫主题小号额外加一圈白晕使居住格在缩略图里可辨。
  - 明卡（`.mcard`，66×93）：卡面粉染色取首个栖息地地形（同 `.animal-card.hint-terr_*`）；上=插图 cover 裁切 + 右上白底粉字「N 绒球/见闻」；中=小号栖息地图案（居住位置 + 叠层）；下=爪印点（`cubes`，即可完成几次）；删掉卡名与前版 `miniHex + pips` 页脚。
  - 手牌（`.hcard`，52×50）：插图 + 剩余爪印；已完成卡显示分值角标（`.hs-donepts`）；删掉卡名。
  - `CARD_DEFS` 补齐主屏用到的 11 张卡（`card_01/05/07/09/10/12/14/16/20/26/32`，数据取自 `data.ts`），明卡/手牌直接用真实卡表渲染。
  - 交互：明卡/手牌为 `<button data-card>`，点击 → `goScreen('card', id)` 打开卡详情抽屉；点遮罩或关闭钮返回主屏；`initChrome` 抽出 `syncChrome()` 同步切屏按钮与卡名按钮。
  - 图鉴页（`habitat-atlas`）作为查阅用图版仍保留卡名，未改。
- 复出：`python exports/build_screens.py` 重出 18 张定稿 + showcase；契约/提示词/研究文档同步。
