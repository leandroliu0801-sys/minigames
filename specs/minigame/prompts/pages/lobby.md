# 大厅主页（lobby）· 奶油可爱风重设计 v1

## 页面定位

- 页面 ID：`lobby`（屏幕契约 `contracts/screen-contract.yaml`）
- 页面名称：大厅主页（喵喵主题 · 喵喵甜品屋）
- 游戏类型：微信小游戏（Canvas 2D）· 2 套主题 × 5 款桌游的休闲桌游合集大厅
- 平台 / 比例 / 参考尺寸：微信小游戏竖屏 · 9:16 · 逻辑 390×844（@2x 输出 780×1688），基准 375×812
- 主题：默认主题「喵喵甜品屋」（cat_patisserie，soft-cute 软萌烘焙手绘）——**本次为用户点名的重设计对象**
- 目的：把 S1/S2 已落地的「静态还原版」大厅升级为**奶油可爱风 + 强质感**：用糖霜白描边、亮面玻璃高光、果冻下唇（3D 立体按压感）、奶油滴落层、内凹输入条、水彩猫脸缩略图贴纸、立体玩法胶囊，替换原先偏平、偏「网页翻译」的观感；信息架构与 S2 已实现的交互/热区/主题换肤完全一致（结构不动，只换皮与质感）
- 主操作：`开一局`（粉渐变亮面主按钮）；次操作 `加入`（蜂蜜亮面）、`玩法速览`（奶油立体胶囊）
- 用户故事：US-02 大厅选玩法 / 开一局（见 `spec.md`）；US-05 看当前主题（theme-fab）

## 视觉约束

全部取自 `contracts/style-contract.yaml`（真源 `themes/cat_patisserie/manifest.json`），并在其基础上做「奶油可爱风质感升级」：

- 背景：4 段纵向奶油渐变 `#FFFCF6 → #FFF4E6 → #FFEADC → #FFE1D6`（从原 `linear-gradient(160deg, …)` 的 3 段暖色基调展开，保持同一色相家族），叠加：
  - 极细纸纹颗粒（噪点 alpha ≤ 10，营造奶油纸/糖霜面纸质感）
  - 6 处大半径柔光色斑（樱花粉 / 蜂蜜黄 / 蜜桃 / 薄荷绿，alpha 8%–14%，高斯模糊 60px 级）
  - 背景层散落糖粒（胶囊形 4–6px、旋转 ±40°）与四角闪星（蜂蜜黄 `#F6BE52`），避开文字块
- 色彩：surface `#FFFDF9`、surfaceAlt `#FFF1E3`、text `#5B4636`、textMuted `#9C8878`、primary `#FF8FA3`、onPrimary `#FFFFFF`、accent `#FFC857`、success `#7BC47F`
- 质感语言（本次新增的 5 条硬规则）：
  1. **糖霜白描边贴纸**：所有卡片/胶囊/贴纸外圈 1.6–2.4px 奶油白描边（`#FFFDF9`/纯白），外再套一层 0 2~4px 硬影 + 8–16px 柔影 → 像贴在奶油蛋糕上的糖牌
  2. **亮面玻璃高光**：所有彩色按钮/选中胶囊/圆形徽章顶部 40%–44% 高度叠加透明→白（alpha ≈ 95–110）高光带 + 左上角小椭圆镜面点（`gloss`），底部保留 2–4px 同色系深色「下唇」（如主按钮 `#FFB6C5→#FF8FA3` + 下唇 `#D95C76` 3.6px）→ 糖霜/果冻般的立体感
  3. **奶油立体胶囊**：未选中态（主题胶囊、非选中玩法胶囊、ghost 按钮、FAB）用白→`#FFF3E9` 纵向渐变 + `#F4DECC` 发丝描边 + 外圈白边（outer_white 1.6–2.2）+ 顶部高光
  4. **内凹 vs 外凸**：输入条为「内凹」（顶部 42% 高度渐隐内阴影 + 白色内描边 + 外层 `#F3DDCC` 描边），按钮/胶囊为「外凸」（硬影在下、高光在上）
  5. **奶油滴落层**：主卡片封面底部用一条 `#FFFBF4` 奶油带 + 9 个大小不一的椭圆滴（r 8–15）遮住插画下缘，带柔和投影与高光点 → 插画像「融化在奶油里」
- 光源：统一左上柔光；按钮阴影向下（dy 4–7px），高光在上（y 0–42%）
- 插画配方（沿用加载页契约）：奶油橘小猫水彩（`boot-loading-v1-art.png`，站酷快乐体同源画风），本次裁切其中段 `(0,620,1536,1960)` 作主卡封面，猫脸裁切 `(468,916,1068,1516)` 作 theme-fab 圆形缩略图
- 字体：标题/按钮/玩法名/分区标题用 **站酷快乐体（ZCOOL KuaiLe，SIL OFL）**；正文/胶囊/meta 用 **Hiragino Sans GB W6**（落地时对小游戏用系统圆体+契约回退）；品牌拉丁字用 **Baloo 2（SIL OFL）**；全部 `assets/fonts/` 归档
- 圆角：卡片 30（契约 lg 26 的奶油化放大）、玩法胶囊 18、输入条 21、按钮 22、FAB 半高 22、meta 胶囊 12、内嵌小徽章 8–13
- 安全区：顶部 safeTop 44（TopBar 起于 y 61）、底部 safeBottom 34（FAB y 756–800，版本字 y 806 居中）
- 图标：全部线性圆头矢量重绘（钥匙 / 铅笔 / 衣架 / 双人 / 时钟 / 手柄 / 猫爪 / 闪星 / 爱心），尺寸 9.5–15，线宽 1.6–2.0，与文字同色或主题色

## 布局与组件

逻辑坐标以 390×844 计（设计稿 4x 合成后 LANCZOS 缩至 780×1688，合成脚本 `exports/compose_lobby_v1.py`）：

- 顶部 TopBar（y 61–108）：
  - 头像糖霜圆钮：r 23，粉渐变 `#FFD6DF→#FFA1B4` + 玻璃高光 + 白描边 1.6 + 白贴纸环 2px（外圈 r 25）+ 柔影，内字「玩」13px 白
  - 昵称「玩家1234」：站酷快乐体 16.5px text，x 76；右侧 **改昵称小圆钮** r 10.5（粉渐变 `#FFE7ED→#FFC9D5` + 白描边 + 高光）内嵌铅笔图标
  - 积分胶囊「0 积分」：蜂蜜渐变 `#FFF7E0→#FFECC2`，圆角 10，高 20，y 88–108，星标 + 10.5px W6 `#825A24`
  - 右上 **主题胶囊**：奶油立体胶囊（高 36，右对齐 x 至 376），左侧粉渐变圆底 r 12 内嵌白色衣架图标 + 站酷快乐体 12.5px「主题」
- 房号输入条（y 122–164，x 14–292，高 42）：
  - 内凹质感：`#FFF1E4→#FFFBF4` 纵向渐变 + 顶部 42% 渐隐内阴影 + 白内描边 1.6 + 外描边 `#F3DDCC`
  - 左侧粉圆底 r 12.5（`#FFE9EE→#FFD2DD`）内嵌「钥匙」图标；占位文案「输入 6 位房号」12.5px W6 `#B6A08F`
  - **加入按钮**（x 300–376，高 40，圆角 20）：蜂蜜亮面（`#FFE7A6→#FFD07A` + 下唇 `#E2A643` 3.2 + 白描边 2.0 + 玻璃高光），站酷快乐体 13px `#825A24`
- 分区标题（y 170–186）：「今天想开哪一局？」站酷快乐体 20px text + 5px 奶油白贴纸描边 + 下偏移软影，下方一条粉色笔刷下划线（左端点小圆点）；次行小字「选择玩法」10px W6 `#B6A08F`（前带粉色短横 + 圆点），右侧 1 颗金色闪星
- 玩法胶囊区（3 列 × 2 行，x = 14/137/260，w 116，h 48，y = 216/272，间距 6）：
  - 选中（喵喵甜品屋）：粉渐变亮面 `#FFE6EC→#FFC6D4` + 下唇 `#F0A0B4` 2.6 + 白描边 2.4 + 玻璃高光 + 右上白心形小徽标；标题站酷快乐体 12.5px `#7A3F4C`、副标 8.5px `#A65C6D`（截断「和猫猫一起烘焙美…」）
  - 未选：奶油立体胶囊（白→`#FFF2E7` + outer_white 1.6 + 顶部高光），标题 12.5px text、副标 8.5px `#B6A08F`（同截断）
  - 5 个玩法（顺序即 `GAME_ORDER`）：喵喵甜品屋 / 糖果工坊 / 喵喵林间 / 喵喵庄园 / 爆珠糖屋
- 主卡片（x 14–376，y 336–708，圆角 30，高 372）：
  - 三层阴影：0 16px 26px 大柔影 + 0 4px 8px 接触影 + 白色贴纸外框（向外 3px，圆角 33，`#FFFFFF→#FFFAF3`）；卡体 `#FFFDF9→#FFF4E8` 奶油渐变 + `#F5E0CE` 描边 1.6
  - **封面区**（y 338–568，高 230，上圆角 28）：水彩喵喵厨师插画（橘猫厨师 + 云朵厨师帽 + 帽檐小黄鸡 + 双爪捧南瓜浓汤 + 台面马卡龙/纸杯蛋糕/打蛋器/擀面杖 + 挂盆栽/果酱罐/厨具），左右两侧用 36px 边缘条放大模糊补宽至满宽；底部 30% 叠奶油白渐隐 + **奶油滴落层**（基础带 y 559–572 + 9 个椭圆滴，带投影与高光点）
  - 封面左上 **免费徽标**：亮面小胶囊（`#FF9CB0→#FF7490` + 下唇 `#DA5874` 2.4 + 白描边 1.8 + 白字 10.5px「免费」+ 左闪星）
  - 封面右上 **草莓糖霜贴纸**：白描边贴纸（平滑膨胀 2px，`#FFFFFF`），果体渐变 `#FF9AAF→#FF5A7B` + 9 颗白籽 + 高光，顶部 4 片叶（`#8FD6B4 / #6FBF97`）+ 后方奶油球 + 旋转 -8°，周围 3 颗小闪星
  - 卡片正文（y 568 起）：
    - 标题「喵喵甜品屋」站酷快乐体 24px text（x 30，y 597，白柔影）
    - 右对齐 **tagline 胶囊**（高 26，圆角 13，`#FFF0F3→#FFE1E9` + 白描边 1.6 + 柔影）：左心形粉 `#F07F98` + W6 10.5px `#B95970`「和猫猫一起烘焙美味星！」
    - **3 枚 meta 胶囊**（h 24，圆角 12，白→`#FFF6EC` + `#F5E2D3` 描边；左侧 16×16 圆角色块 + 图标）：粉底 `#FFE3EA`/users `#E0778E`「2-4 位甜点师」｜黄底 `#FFF0CE`/clock `#D6A03F`「约 25 分钟」｜绿底 `#E4F4E9`/gamepad `#63A97B`「软萌轻策略」
  - 按钮行（y 652–696，高 44）：
    - **开一局**（x 30–211，圆角 22）：粉渐变亮面 `#FFB6C5→#FF8FA3` + 下唇 `#D95C76` 3.6 + 白描边 2.4 + 玻璃高光 + 左侧白圆底 r 13 猫爪徽章（粉爪）+ 白字站酷快乐体 16px（深粉影 `#C7526C`）
    - **玩法速览**（x 219–360，圆角 22）：奶油立体胶囊（白→`#FFF3E9` + outer_white 2.2 + 顶部高光），站酷快乐体 14.2px text
- 卡片外提示行（y 724）：「更多玩法与主题正在准备中…」W6 10.5px `#9C8878`，两侧各 1 颗蜂蜜黄闪星 `#F6BE52`
- 底部悬浮区（y 756–800，高 44）：
  - **theme-fab 左下**（x 14 起，宽按文案自适应 ≈ 5+34+8+文字+7+22+9 ≈ 118）：奶油立体胶囊，左侧 r 17 水彩猫脸圆形缩略图 + 白贴纸环 2.2px；两行字：小字「当前主题」9px W6 `#9C8878` + 站酷快乐体 12.5px「喵喵甜品屋」；右侧粉圆底 r 11 衣架图标 `#E2768D`
  - **me-fab 右下**（右对齐至 376）：奶油立体胶囊，左侧粉渐变圆头像 r 15「玩」13px 白 + 白描边；站酷快乐体 13px「我的」
  - 版本微字：y 806 居中，站酷快乐体 9.5px `#8C7666`（alpha 84%）「v0.1.0 · 大厅设计稿 v1 · 奶油可爱」
- 组件清单（对应 `contracts/component-contract.yaml`）：`topbar-me-pill`、`theme-pill`、`join-row`、`section-title`、`game-chip`、`main-game-card`、`primary-button`、`ghost-button`、`theme-fab`、`me-fab`

## 状态

- `default`（本设计稿所示）：默认主题喵喵甜品屋 + 选中「喵喵甜品屋」胶囊 + 空房号输入
- `chip-selected`：切换玩法胶囊 → 选中态粉渐变亮面 + 白心形徽标上移，主卡片封面/标题/tagline/meta 随之切换（classic_grid 下整页换肤为复古奇幻风）
- `creating`：点「开一局」后主按钮文案「创建中…」，下唇收缩（pressed）
- `toast`：房号非 6 位 → 顶部 toast「请输入 6 位数字房号」；复制/分享反馈同类
- `input-focus`：输入条聚焦（白底提亮 + 描边变主色，光标闪烁）
- 落地时各状态由 `main.ts` 现有 `handleTap` 热区 + `render()` 重绘驱动，不改交互模型

## 图像生成提示词

本次**未调用图像生成**（ImageGen 首次调用 `size: "1536x1024"` / `aspect_ratio: "3:2"` 返回 `IMAGE_SIZE_UNSUPPORTED 当前尺寸不支持，请换一个尺寸`，按工具规则报错后不再重试）。改走工作流允许的「现有插画 + 程序化合成 + 真实字体排版」路径：

- 底图来源：`assets/pages/boot-loading-v1-art.png`（加载页水彩插画，1536×2688，已在 S1 通过评审的同一套喵喵厨师画风，保证加载页→大厅视觉连续性）
- 封面裁切：`(0, 620, 1536, 1960)`（1536×1340，含猫厨师上半身 + 烘焙台面 + 背景挂件），按封面高 230 逻辑像素等比缩放至约 263 逻辑像素宽，两侧各约 55 逻辑像素用 36px 边缘条放大 + 高斯模糊补宽，保证 x 方向无缝
- 猫脸缩略图：`(468, 916, 1068, 1516)`（600×600 圆形裁切）→ r 17 圆贴纸
- 合成脚本：`exports/compose_lobby_v1.py`（PIL，4x 逻辑坐标 / 390×844 → LANCZOS 缩 780×1688，固定 `random.Random(11)`，输出可复现；同一 `md5` 校验通过）
- 若后续要补一张**专属大厅封面**（可选，不阻塞本稿）：可复用下方正向提示词，尺寸改 `size: "1024x1536"`（9:16 竖图）或按工具支持的尺寸调用；关键词为奶油手绘 + 烘焙台面 + 留白两侧供奶油滴落层覆盖：

```text
Soft hand-drawn watercolor picture-book illustration for a cozy sweet bakery mobile game lobby hero banner, cream pastel palette (#FFFDF9 cream, #FFE6EE sakura pink, #FFC857 honey yellow, #F8A85E orange tabby), a chubby orange tabby kitten pastry chef with a puffy white cloud chef hat (small pink paw print), a tiny yellow chick with mini chef hat perched on the hat brim, cream-white apron, holding a white bowl of golden pumpkin soup with a pink heart, wooden pastel baking counter with macarons, strawberry cupcake, tiny whisk and rolling pin, hanging flower pot and jam jars in soft background, sparkles and tiny hearts, one single focused character centered horizontally, wide soft empty cream-pink margins on left and right for UI overlays, gentle warm brown line art, high detail, charming kawaii children's picture book style, absolutely no text, no letters, no numbers, no logo, no watermark, no frame, no border
```

## 反向限制

- 不要任何乱码/错字、第三方商标、写实照片风、暗色/冷色/高饱和霓虹
- 不要粗黑描边、尖锐棱角、强透视 3D 厚涂；不要角色被裁切、元素粘连、主体遮挡
- 不要纯平「网页卡片」感（本次重设计要解决的核心问题）：每一块可点元素都必须有白描边 / 高光 / 下唇或硬影三件套中的至少两件
- 不要插画侵入卡片正文区（标题/tagline/meta 必须在奶油卡面上）
- 不要改变信息架构与交互：仍然没有「另一主题小卡」、没有「绑定账号/登录」提示条、主题入口仍只有左下 theme-fab（右上「主题」胶囊为 S4 起的次要入口）
- 粉色只用于选中态与主操作，蜂蜜黄用于「加入」与闪星，薄荷绿仅做小徽章点缀；单屏彩色亮面按钮不超过 3 个（免费徽标 / 加入 / 开一局 + 选中胶囊）
- 不要阴影方向混乱（统一顶光，影在下、高光在上）

## 验收记录

- 版本：v1（**已通过用户评审**，2026-12-23 用户回复「通过，按s2返工」）；状态 `approved`、`approved: true`
- 生成日期：2026-12-23；落地日期：2026-12-23（S2 返工）
- 门禁说明：`gdd.md` / `prd.md` / `interaction.md` 仍为 `draft`，用户明确要求「主页的喵喵主题的 UI 通过刚刚那个 skills 重新制作一下」；已在 `quickstart.md` 记录跳过策划门禁。`style-contract.yaml` 仍为 `draft`。
- 产物：`assets/pages/lobby-v1.png`（780×1688，RGB 无透明，1.16 MB）；合成脚本 `exports/compose_lobby_v1.py`（可复现，md5 `d83ee0a8ff021d350734ad8738d01fdc`）
- 视觉自检：
  - [x] 奶油纸纹底 + 6 处柔光色斑 + 散落糖粒/闪星，暖色不刺眼
  - [x] TopBar：糖霜圆头像 + 站酷快乐体昵称 + 铅笔小钮 + 蜂蜜积分胶囊 + 奶油立体「主题」胶囊，全部在 safeTop 下
  - [x] 输入条内凹（顶部渐隐内阴影 + 白内描边），「加入」蜂蜜亮面外凸，二者形成凹凸对照
  - [x] 5 个玩法胶囊 3 列 2 行：选中粉亮面 + 白心形，未选奶油立体；标题/副标清晰可读无截断乱码
  - [x] 主卡片：白贴纸外框 + 三层影，水彩封面满宽无接缝，奶油滴落层自然；免费徽标 + 草莓糖霜贴纸（平滑白描边/籽/叶/高光）
  - [x] 标题 24px 站酷快乐体 + tagline 粉胶囊 + 3 枚彩色图标 meta 胶囊（users/clock/gamepad 图标正确）
  - [x] 开一局主按钮粉亮面 + 猫爪徽章 + 白字深粉影；玩法速览奶油立体；提示行两侧闪星
  - [x] theme-fab 含水彩猫脸圆形缩略图 + 白贴纸环 + 「当前主题/喵喵甜品屋」两行字；me-fab 粉圆头像「玩」+「我的」
  - [x] 版本微字居中在 safeBottom 上方；无「另一主题小卡」、无登录/绑定提示
  - [x] 用户评审：**通过**（2026-12-23「通过，按s2返工」）

## 落地实现（S2 返工，2026-12-23）

设计稿 v1 已按「设计坐标 → Canvas 2D」落到 `apps/minigame/src/main.ts` 大厅渲染段（第六/七节，`drawBackground` 之后至 `renderLobby`）。要点：

- **设计坐标缩放**：`computeLobbyFrame(v)` 取 `s = min(w/390, h/844)`、`ox = (w − 390s)/2`、`oy = min(24, extra × 0.3)`；`renderLobby(v)` 整体 `translate(ox, oy) → scale(s)`，区块函数全部按 390×844 设计坐标书写。投影模糊/偏移乘 `uiK = s × dpr` 保持物理观感（`setShadow`）。375×812 / 390×844 / 430×932 三机型截图为同一套设计坐标等比结果。
- **调色板全部由 tokens 派生**：`buildCreamPalette(t)`（`tone()` HSL 明度/饱和度偏移 + `mixHex()` 线性混色，输出 `#RRGGBB`）；不写死喵喵主题色，`classic_grid` 下自动换肤为古铜/砖红亮面 + 奶油胶囊（见 `verify/S2_大厅_经典主题_*.png`）。
- **奶油质感三件套绘制原语**：`glossyPill()`（亮面外凸：主体渐变 + 顶部 42% 白高光带 + 柔镜面点 + 深色下唇 + 白描边内缩）、`creamPill()`（奶油立体：白外圈 + 顶白底奶油渐变 + 发丝描边 + 贴地影）、`drawGlossRect` / `drawGlossCircle`（顶部高光带 + 双椭圆柔镜面）、`gradCircle`、`drawCreamDrip`（主卡封面底部奶油滴落层）。
- **预烘焙资产**：
  - `apps/minigame/tools/prepare_lobby_cover.py` → `src/images/lobby_cover.jpg`（1074×684，90.5 KB）：从 `assets/pages/boot-loading-v1-art.png` 裁 `(0,620,1536,1960)`，等比缩放后两侧 27px 边缘条放大 + `GaussianBlur(30)` 补宽，底部 30% 奶油白渐隐；`lobbyUsesArtCover()` 仅在 `soft-cute` 且选中首款游戏时启用（`artMode` 直接铺满），其余主题/玩法走「按高适配 + 两侧 2px 边缘拉伸」的 `drawLobbyCoverPanel()`。
  - `apps/minigame/tools/prepare_fonts.py` → `src/fonts/zcool_kuaile.ttf`（369 glyph，55.1 KB）：ASCII + 常用汉字 + 源码非 ASCII 字符串字面量（含 `BUILD_TAG`）子集；`wx.loadFont('fonts/zcool_kuaile.ttf')` 后 `setCute(size)` 走 `hasCustomCute` 分支，未加载成功时回退 `theme.fontBody`。
- **区块函数**：`drawLobbyBackground`（4 段奶油渐变 + 6 柔光色斑 + 520 粒纸纹 + 糖粒/闪星）、`drawLobbyTopBar`（糖霜头像/昵称/铅笔/积分胶囊/主题胶囊）、`drawLobbyJoinRow`（内凹输入条 + 蜂蜜亮面加入）、`drawLobbySection`（标题 + 白描边 + 粉色笔刷下划线 + 小标）、`drawLobbyPicker`（3 列 2 行玩法胶囊，选中粉亮面+白心形）、`drawLobbyCoverPanel` + `drawCreamDrip` + `drawLobbyFreeBadge` + `drawStrawberrySticker` + `drawLobbyMainCard`（白贴纸框主卡 + 滴落层 + 草莓贴纸 + tagline/标题/三色 meta 胶囊 + 开一局/玩法速览）、`drawLobbyMore`、`drawLobbyFabs`（theme-fab 猫脸圆缩略图裁切 `fcx=0.5w, fcy=0.44478h, r=0.22388h` + 白环 + 衣架圆钮；me-fab）。
- **交互模型不变**：`addDesignHit(L, x, y, w, h, action)` 把设计坐标热区（外扩 4 设计像素）换算为逻辑像素，沿用既有 `handleTap` 动作；加载页 `drawLoading` 与主题演示页 `drawThemeDemo` 未改动。
- **版本微字**：设计稿的「v0.1.0 · 大厅设计稿 v1 · 奶油可爱」在实装中改为运行时文案「v0.1.0 · `BUILD_TAG`」（本轮 `S2 返工：大厅奶油可爱风`），文案随构建变化。
- **验证**：`typecheck` / `build:minigame`（主包 858.3 KB）/ `check:minigame` / `vitest`（258 通过）/ `theme:check` / `vocab:check` / `build`（web）全绿；浏览器预览壳 390×844 连拍 5 张（大厅喵喵 → 演示页喵喵 → 演示页经典 → 大厅经典 → 演示页经典）console error/warning 为 0；微信开发者工具 `open` + `preview` 出码成功；`validate_project.py specs/minigame` 0 warning。
- **截图证据**（`verify/`）：`S2_对比_设计稿vs实装_大厅.png`（左设计稿右实装）、`S2_大厅_喵喵甜品屋_{375x812,390x844,430x932}.png`、`S2_大厅_经典主题_{375x812,390x844,430x932}.png`、`S2_演示页_*.png`。实装与设计稿关键像素比对（390×844 2x）：主按钮顶/中/底 `#FFC4CF/#FFA0B1/#FF94A7` vs `#FFCDD7/#FEA0B1/#FF94A7`，下唇 `#B94E62` vs `#BA5066`，加入 `#FFE7B9/#FFD98A/#FFD580` vs `#FFEDC2/#FFD88A/#FFD37F`，输入条 `#FFF6EC` 一致。
- **已知差异（非缺陷）**：主卡封面使用预烘焙 `lobby_cover.jpg`（含底部奶油渐隐），与设计稿合成用的原图裁切亮度略有差异；经典主题无插画封面，卡片区为品牌封面居中 + 两侧拉伸补宽；theme-fab 右端衣架圆钮为浅粉底 + 深粉线性衣架（设计稿为浅色底反白，实装深描边在小尺寸更清晰）；右上「主题」胶囊与设计稿一致为粉圆底白衣架。
