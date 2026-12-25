# island-ui · 波多黎各（island-core）主页四页签 UI 设计稿

> 阶段：S11 前置设计稿（仅出图，未接入游戏代码）。2026-12-25。

## 输入

- 美术包：`/Users/leandroliu/WorkBuddy/island-ui-art-pack-92(1)`，两主题各 46 张 640×640 PNG：
  - `tabs/` 4（tab_players / tab_island / tab_city / tab_goods）
  - `misc/mascot.png` 1
  - `buildings/` 23（对应 `BUILDINGS` 23 个 id）
  - `roles/` 7（对应 `ROLE_IDS`）
  - `tiles/` 6（5 种植园 + quarry）
  - `goods/` 5（对应 `GOOD_IDS`）
- 词表与令牌：`themes/{cat_patisserie,classic_grid}/packs/island_core.json` + `manifest.json` tokens.color。
- 规则数据：`packages/games/island-core/src/data.ts`（BUILDINGS / ROLE_IDS / GOOD_IDS / ISLAND_TILE_IDS）。

## 产出

- 素材：`assets/art/{cat,classic}/<group>/<name>.jpg`（92 张，384×384 JPEG q88）；玩家头像 `assets/art/{cat,classic}/avatars/avatar_{me,captain,merchant,artisan}.jpg`（192×192，本次新增：猫主题 4 只水彩猫 / 经典主题 4 张油画肖像，原图在 workspace `island_ui/avatars_gen/`）
- 数据：`exports/mock/data.js`（由 `exports/gen_data.mjs` 从词表 + 规则数据生成）
- 模板：`exports/mock/template.html`（375×812，两主题 CSS 变量，`?theme=cat|classic&screen=players|island|city|goods`）
- 渲染：`python3 specs/island-ui/exports/build_screens.py [--theme …] [--screen …] [--showcase-only]`
- 页面图：`assets/pages/island-{players,island,city,goods}-{cat,classic}.png`（750×1624）
- 总览：`assets/pages/island-ui-showcase.png`、可交互 `exports/island-ui-showcase.html`

## 布局（两主题完全同骨架）

- 顶栏：头像 + 昵称/值日总督/副标题（标题 · 第 3 圈 · 选角）｜居中吉祥物圆形徽章｜金币 / 计时 / 菜单。
- 四页签：带插画圆角页签，选中态抬升换底。
- 玩家：7 张角色卡（本圈职业，含金币奖励/已选/待确认）+「选角拿金币」提示卡 + 同桌 4 人卡（你=总督）。头像不用文字：猫主题＝厨师猫/船长猫/眼镜猫/工匠猫；经典主题＝铜框椭圆油画肖像；机器人名字：猫「布丁店长(你)/布丁船长/奶油商人/方糖建筑师」，经典「唐·布丁(你)/卡洛斯船长/埃尔南商人/迭戈建筑师」。
- 庄园/岛屿：上「我的岛屿/庄园」12 格田块（8 已放 + 4 空位，带帮工徽章）；下「我的小镇/城市」12 格（含占 2 格的大建筑）。
- 店铺/城市：23 张建筑卡 + 1 张「我的小镇 8/12」入口卡，4 列 6 行；已拥有粉/红标，售罄置灰，其余显示余量；左侧色条＝生产 / 小公共 / 大公共。
- 甜品/货物：公共储备 5 格、我的 5 格、甜品橱窗/贸易站与 3 艘货船、今日行情表（基价 + 加成 → 我的卖价）。货船为矢量船体（猫=粉帆小货船，经典=羊皮帆盖伦船），船身里按载量 4/5/6 格放货，已装格显示货物图、空格虚线。
- 底栏：玩法速览 ｜ 主按钮（选择这份职业/这个角色）｜ 对局记录。

## 下一步

用户确认后进入 S11：按 `apps/minigame/SKILL.md` 实现 `games/island/` 分包并按本设计稿接入两主题。

## 修订记录

- 2026-12-25 ②：玩家头像改为图片（猫主题 4 只水彩猫 / 经典主题 4 张铜框油画肖像）；机器人主题化命名（猫：布丁店长/布丁船长/奶油商人/方糖建筑师；经典：唐·布丁/卡洛斯船长/埃尔南商人/迭戈建筑师）；货船改为矢量船体（猫粉帆小货船 / 经典羊皮帆盖伦船），船身内渲染 4/5/6 个货格（已装显示货图、空格虚线）；贸易站/甜品橱窗槽位自适应填满面板。
- 2026-12-25 ③：对照「自然和弦（habitat-ui）」给四个页签背景加花边装饰层（`deco-layer` SVG + 顶部 `lace-top` 15px 饰带）：
  - 猫：顶部粉彩渐变扇贝花边带（星星/爱心/小花/圆点/闪光/叶片交替）+ 全页细碎彩点、小爱心小星星 confetti 底纹 + 页面底部两角花枝花簇（`catSprigSvg`）。
  - 经典：顶部铜版画饰带（细线 + 菱形/玫瑰饰/圆环/鸢尾花交替）+ 全页菱形与弧线底纹 + 右下罗盘水印 + 底部两角雕花卷草（`classicFlourishSvg`）。
  - 为腾出 15px 饰带高度：顶栏高度 58→54、padding-top 9→6、吉祥物 top 1→-2、内容 gap 7→6；实测 8 页无溢出（最紧的店铺页剩余 8px）。
- 2026-12-25 ④：职业卡补上能力说明（`roles[].desc`，`rdesc` 小字），内容超出时 `.content` 可上下滑动（隐藏滚动条，`?scroll=bottom` 可截下滑态）；货物页重排：公共储备 → 我的货物 → 甜品橱窗/贸易站大图（整行 335×172，ImageGen 场景图 + 叠加 4 格）→ 货船三艘各占一整行（335×128 场景大图 + 船身内按载量 4/5/6 放货格）→ 今日行情表；新增场景素材 `assets/art/{cat,classic}/scenes/{shop_window,ship}.jpg`（原图在 workspace `island_ui/goods_gen/`）；`build_screens.py` 自动检测滚动并额外输出 `-s2.png`（下滑后），总览图/HTML 增补「下滑后」一排。
