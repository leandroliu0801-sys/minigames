# 前置加载页（boot-loading）

## 页面定位

- 页面 ID：`boot-loading`（屏幕契约 `contracts/screen-contract.yaml`）
- 页面名称：前置加载页
- 游戏类型：微信小游戏（Canvas 2D）· 2 套主题 × 5 款桌游的休闲桌游合集大厅
- 平台 / 比例 / 参考尺寸：微信小游戏竖屏 · 9:16 · 逻辑 390×844（@2x 输出 780×1688），基准 375×812
- 主题：默认主题「喵喵甜品屋」（cat_patisserie，soft-cute 软萌烘焙手绘）
- 目的：冷启动先给确定感——主题底色 + 喵喵厨师插画 + 进度条 + 可爱阶段文案，资产就绪且大厅首帧可绘制后才放行
- 主操作：无（自动推进，`primary_actions: []`）
- 用户故事：US-01 首次打开（见 `spec.md`）

## 视觉约束

全部取自 `contracts/style-contract.yaml`（真源 `themes/cat_patisserie/manifest.json`）：

- 背景：`linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%)`；主色 5% 透明度点阵（1.4px 点、20px 间距）
- 色彩：surface `#FFFDF9`、surfaceAlt `#FFF1E3`、text `#5B4636`、textMuted `#9C8878`、primary `#FF8FA3`、accent `#FFC857`、success `#7BC47F`
- 材质与手感：奶油纸面卡、圆角胶囊、硬边贴地影 + 大模糊柔光双层阴影、白描边贴纸角色（2px surface 描边）
- 光源：左上柔光；阴影 `0 2~4px 0 color-mix(textMuted 16~22%, transparent)` + `0 8~12px 16~24px color-mix(text 10%, transparent)`
- 插画配方（契约固定）：奶油橘小猫水彩（猫橘 `#F8A85E`、猫橘暗 `#E28A44`、奶油 `#FFEBD6`、耳内粉 `#FFC4D0`、墨棕 `#5B3A29`）+ 帽檐小黄鸡 `#FFD45E`
- 字体：契约规定标题 34px / 800 圆体（`YouYuan / Yuanti SC / PingFang SC`）；v2 设计稿改用更贴合手绘画风的可爱圆体——标题 / 阶段文案 / 百分比 / 版本号用 **站酷快乐体（ZCOOL KuaiLe，SIL OFL）**，品牌胶囊拉丁字用 **Baloo 2 ExtraBold（SIL OFL）**；字体文件归档 `assets/fonts/`；落地到小游戏前需做字形子集化（或用 `wx.loadFont` 加载，避免撑爆 4MB 主包）
- 圆角：pill 999、进度条全圆角、品牌胶囊全圆角
- 安全区：顶部 44、底部 34、左右 14（设计稿保留顶部 54 / 底部 34 安全边）

## 布局与组件

逻辑坐标以 390×844 计（设计稿按 4x 合成后缩至 780×1688）：

- 顶部（避开 safeTop）：
  - 品牌胶囊 `● BoardGame Hub`：居中，y 58–90，150×32，surface 底 + 发丝描边 + 双层柔影；粉点 9px + 棕字 15px/800（只画在纯色奶油底上，不压插画）
- 中部主视觉：
  - 喵喵厨师插画：居中，约占画面上部 25%–60%（水彩贴纸风）：戴云朵厨师帽（帽身粉爪印）的橘猫厨师，帽檐停着戴小厨师帽的小黄鸡；穿奶白围裙，双爪捧一碗冒蒸汽的南瓜浓汤（碗身粉心）；面前木质台面摆着马卡龙、草莓纸杯蛋糕、打蛋器、草莓与擀面杖；背景是挂着的花盆、果酱罐、厨具挂架；四周点缀爱心、星星、闪星
  - 标题「动物桌游」：34px/800 text `#5B4636`，居中，y≈558，字距 3.5
  - 主色短横线：44×5 全圆角 primary，居中，y≈598
- 进度区：
  - 进度条：220×8 全圆角轨道（`primary 18% + surface` 混色），填充 68%（顶亮 `#FFA9B8` → primary `#FF8FA3` 渐变 + 顶部柔光条），y≈636，x 85–305
  - 进度头：白色圆形「猫爪」滑块（r 11，surface 底 + primary 描边 + 粉色爪印：3 趾 1 掌），带柔影，位于填充末端
  - 阶段文案 + 百分比：居中一行，y≈692：「喵喵厨师正在烹饪美味…」12.5px/700 textMuted `#9C8878` + 「68%」12.5px/800 深粉 `#D17586`（`color-mix(primary 82%, #000)`）
- 底部：
  - 无副文案（原「两套主题 · 五款桌游 · 随时开局」已删）
  - 仅版本号微字：居中，y≈800，9px/400 textMuted 75%：`v0.1.0 · S1 加载页设计稿 v1`
- 悬浮区：无
- 组件清单：`brand-pill`、`loading-illustration`（本次为生成式水彩插画，后续开发可位图化或矢量重绘）、`title-divider`、`progress-bar`（含 paw knob）、`stage-copy`

## 状态

- `loading-0`：进度条 0%，文案「小厨师正在系围裙…」，百分比 0%
- `loading-mid`（本设计稿所示）：进度条 68%，喵爪滑块位于填充末端，文案「喵喵厨师正在烹饪美味…」+ 68%
- `loading-100`：进度条满格，滑块到轨道右端，文案「马上就好，热腾腾上桌啦…」+ 100%，随后 140ms 切大厅
- `asset-error-fallback`：封面加载失败/超时 4s 兜底放行，不卡死，不展示错误页

阶段文案统一取 `style-contract.yaml` 的 `tokens.loading_stage_copy`（dressing / recipe / cooking / plating / serving 五条）。

## 图像生成提示词

工具：图像生成（ImageGen），`aspect_ratio: 9:16`，实际产出 1536×2688，保存为 `assets/pages/boot-loading-v1-art.png`（无文字底图）。

正向提示词（原样传给图像工具）：

```text
Vertical 9:16 mobile game loading screen illustration, full-bleed, soft hand-drawn watercolor picture-book style, cozy pastel bakery theme, warm healing mood. Smooth background gradient: top #FFF7EC warm cream, fading down into #FFE6EE soft pink in the middle, and #FFE9D6 warm peach at the bottom, with an extremely subtle polka-dot pattern of tiny light-pink dots and a few soft floating sparkles. HERO centered in the upper-middle area (from about 20% to 62% of the image height): an adorable chubby orange tabby kitten chef, fur #F8A85E with darker orange tabby stripes #E28A44, cream muzzle and belly #FFEBD6, pink inner ears #FFC4D0, big glossy dark-brown eyes with white highlights, rosy pink cheeks, tiny pink nose, happy little smile, six thin whiskers. It wears a puffy white cloud-shaped chef hat with a small pink paw print on the front, and a cute little yellow chick (#FFD45E) with a tiny orange beak and a tiny chef hat perched on the brim of the chef hat. The kitten wears a cream-white apron and holds out a white ceramic bowl of warm golden soup (#FFD79A) decorated with a small pink heart, gentle curly white steam rising from the bowl. In front of the kitten on a wooden pastel counter: a small plate with pastel macarons and a strawberry cupcake, a tiny whisk and a small rolling pin. Soft white sticker outline around the characters, gentle warm drop shadow below. A few sparkles, tiny hearts and little stars floating around the kitten. LAYOUT RULES: the hero illustration sits in the upper-middle, horizontally centered, with at least 12% empty margin on each side. The top 15% of the image must be completely clean empty cream background with nothing. The bottom 32% of the image must be clean empty soft peach-pink gradient with no objects, no counter, no characters, no text - it is reserved for UI typography. Absolutely NO text, no letters, no numbers, no logos, no watermark, no device frame, no border. Palette: cream #FFFDF9, sakura pink #FF8FA3, honey yellow #FFC857, orange #F8A85E, warm brown #5B4636, tiny soft-green accents #7BC47F. Delicate warm brown line art, pastel candy colors, watercolor paper texture, high detail, charming kawaii children's picture book illustration, clean composition.
```

后期排字（因图像模型不可靠生成中文，按工作流「优先生成无文字底板 + 后期排版」）：将底图按宽 780 等比缩放至 1365px 高，底部 323px 以底边色 `(245,200,163)` 平滑延展为渐变至 `(248,205,170)`；再用 PIL 以 4x 逻辑坐标绘制品牌胶囊、标题、短横线、进度条 + 猫爪滑块、阶段文案 + 百分比、版本号，最后缩至 780×1688。字体 `Hiragino Sans GB`（W6 粗 / W3 细）。合成脚本参数记录于本文件；合成产物 `assets/pages/boot-loading-v1.png`。

## 反向限制

- 不要任何文字、字母、数字、Logo、水印、设备边框、相框
- 不要乱码、错误文字、第三方商标、未经授权角色、写实照片风
- 不要暗色/冷色/高饱和霓虹，偏离奶油暖色板（#FFF7EC / #FFE6EE / #FFE9D6 / #FF8FA3 / #FFC857 / #F8A85E）
- 不要粗黑描边、尖锐棱角、3D 厚涂或强透视；不要角色被裁切、元素粘连、主体遮挡
- 不要插画侵入底部 32% 文案区；不要信息层级混乱、过度复杂、低清晰度
- 不要出现「两套主题」「绑定账号/登录」提示条或额外主题卡片入口（主题入口只有大厅左下角 theme-fab）

## v2 调整（2026-12-23，用户反馈「字体也可以调整一下，符合可爱的画风，进度条也是」）

插画底图不变（仍为 `assets/pages/boot-loading-v1-art.png`），只重排字体与进度条：

- 字体：
  - 标题「动物桌游」：站酷快乐体 42px，深棕 `#5B4636` + 奶油白 `#FFFDF9` 5px 贴纸描边 + 下偏移软影，字距 2.6px，与插画白描边贴纸语言统一
  - 品牌胶囊：Baloo 2 ExtraBold 15px 圆体，「● BoardGame Hub」胶囊加宽至 19/22 内边距，圆点 r 4.6
  - 阶段文案：站酷快乐体 15px，`color-mix(text 42%, textMuted)`（≈ `#7E6A5A`，比 textMuted 加深以保可读）
  - 百分比：站酷快乐体 12.5px 深粉 `#D17586`，放进独立 surface 气泡（高 24、全圆角、硬影 `0 2px 0`）
  - 版本号：站酷快乐体 10px，`#96806E` 80%
- 进度条（糖霜撒粒风）：
  - 轨道：226×16 全圆角，外圈 2.6px 奶油白贴纸描边（+硬影 `0 3px 0` + 柔光），轨道底色 `color-mix(primary 14%, surface)`，内铺低对比 `primary 30%` 波点
  - 填充：68%，纵向渐变 `#FFB7C4 → #FF8FA3`，叠加顶部柔光条 + 约 12 粒随机角度糖粒（白 / 蜂蜜黄 `#FFE7A0` / 浅粉 `#FFD6E0`，胶囊形 2.5px 宽），形似粉色糖霜撒彩针
  - 滑块：白色圆球 r 15（primary 2.6px 描边 + 左上高光点 + 双层影），内嵌爪印（1 掌 3 趾）——整体像一颗猫爪马卡龙踩在糖霜上
  - 阶段行：文案 + 68% 气泡整体居中，y≈706
- 产物：`assets/pages/boot-loading-v2.png`（780×1688）；v1 标记 `stale`（保留留档）；合成脚本 `/tmp/wxdev/compose_boot_v2.py`

## 验收记录

- 版本：v2（已通过，已落地 apps/minigame S1）；v1 已 `stale`
- 生成日期：2026-12-23
- 门禁说明：`gdd.md` / `prd.md` / `interaction.md` 仍为 `draft`，用户明确要求先用工作流出一版加载页探索稿；已在 `quickstart.md` 记录跳过策划门禁。`style-contract.yaml` 仍为 `draft`，本资源状态 `generated`、`approved: false`，不得据此拆组件或标记批准。
- 产物：`assets/pages/boot-loading-v2.png`（780×1688，RGB 无透明）、底图 `assets/pages/boot-loading-v1-art.png`（1536×2688）；v1 留档 `assets/pages/boot-loading-v1.png`
- 自检（v2）：
  - [x] 主视觉（喵喵厨师 + 小黄鸡 + 烘焙台面）清晰，位于画面上部 25%–60%
  - [x] 品牌胶囊在纯奶油底上、避开 safeTop
  - [x] 中文标题 / 阶段文案 / 百分比由站酷快乐体排字，可读无乱码；标题贴纸描边与插画风格统一
  - [x] 进度条为糖霜撒粒填充 + 白描边贴纸轨道 + 大猫爪滑块；填充与 68% 气泡数值一致
  - [x] 无副文案、无另一主题入口、无登录/绑定提示
  - [x] 色板、圆角、双层阴影与 `style-contract.yaml` 一致；新字体均为 SIL OFL 可商用
  - [x] 用户评审 v2：2026-12-23「加载页通过」

## 落地实现（apps/minigame · S1 返工，2026-12-23）

- 插画底图：`specs` 源图 `assets/pages/boot-loading-v1-art.png` → `apps/minigame/tools/prepare_boot_art.py` → `apps/minigame/src/images/boot_art.jpg`（780×1092，裁原图上方 80%，JPEG q85，92.5 KB；底边采样色 `rgb(245,197,175)` 供 Canvas 延续渐变到 `#F8CCB0`）。
- 字体：`assets/fonts/ZCOOLKuaiLe-Regular.ttf` 子集（ASCII + 标题/阶段文案/版本用字，140 字形）→ `src/fonts/zcool_kuaile.ttf`（15.5 KB）；`assets/fonts/Baloo2.ttf` 取 ExtraBold(wght=800) 实例后子集（BoardGame Hub 等 12 字形）→ `src/fonts/baloo2_extra_bold.ttf`（3.2 KB）。运行时 `wx.loadFont('fonts/zcool_kuaile.ttf')` / `wx.loadFont('fonts/baloo2_extra_bold.ttf')`，失败或缺失时回退系统圆体（YouYuan / PingFang SC 等）。
- Canvas 重绘：`apps/minigame/src/main.ts` `drawLoading()`（布局基准 390×844，按屏宽等比缩放，safeTop/safeBottom 动态避让）：插画顶部满宽 + 全屏延续渐变 → 品牌胶囊（Baloo 2，y≥safeTop+6）→ 标题贴纸描边（站酷快乐体 42px，白描边 10px lineWidth 先描后填 + 5px 软影 + 2.6px 字距）→ 短横线 → 糖霜进度条（226×16、外圈白描边 2.6、波点轨道、`#FFB7C4→#FF8FA3` 渐变、22 粒确定性糖粒随进度裁剪、顶部高光、r15 猫爪滑块带高光/双层影）→ 阶段文案（站酷快乐体 15px，`mix(text,42%,textMuted)`）+ 百分比气泡（surface 胶囊 24 高，深粉 `color-mix(primary 82%, #000)`）→ 版本微字（10px，`availBottom-12`）。
- 构建：`tools/build.mjs` 新增 `src/fonts → dist/fonts` 复制，`BUILD_TAG = 'S1 加载页 v2 + 大厅静态还原'`；`preloadBootImages` 预加载 `images/boot_art.jpg` 与主题封面；`render()` 中加载页与大厅各自画版本号。
- 验收证据：`verify/S1_加载页_390x844.png`、`verify/S1_加载页_375x812.png`、`verify/S1_加载页_430x932.png`、`verify/S1_对比_设计稿vs实装_加载页.png`；主包 280.8 KB（上限 4 MB）；`npm run build:minigame` / `check:minigame` / `typecheck` 通过；微信开发者工具 `cli preview` 编译通过（266.2 KB）。
