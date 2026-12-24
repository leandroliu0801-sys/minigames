# 首发主题规范：《喵喵甜品屋》

> skinId：`gems_core.cat_patisserie` ｜ 关联玩法内核：`gems_core` ｜ 获取方式：免费默认 ｜ 状态：设计稿 v1（2026-12-18）

## 1. 一句话定位

**软糯手绘的猫咪甜品店**：玩家是猫咪甜点师，在甜品柜收集食材、烘焙甜品、积攒“常备食材”抵扣，用美味星吸引猫猫美食家上门好评。整体气质：奶油、马卡龙粉彩、圆滚滚、治愈、想捏一口。

---

## 2. 术语词典（ThemePack `vocabulary`）

| 字段 | 值 | 说明 |
| :--- | :--- | :--- |
| `gameTitle` | 喵喵甜品屋 | 大厅与房内展示名 |
| `tagline` | 和猫猫一起烘焙美味星！ | 大厅副标题 |
| `scoreUnit` | 美味星 | 替代“声望分”，UI 显示 `★ 12 美味星` |
| `tiers` | 日常小点 / 精致蛋糕 / 梦幻招牌 | 三级甜品，对应 1/2/3 级 |
| `patronTitle` | 猫猫美食家 | 替代“贵族” |
| `terms.card` | 甜品 | |
| `terms.bonus` | 常备食材 | 已烘焙甜品提供的永久抵扣 |
| `terms.bank` | 甜品柜 | 公共筹码区 |
| `terms.deck` | 盲盒 | 各等级牌堆 |
| `terms.reservedArea` | 预留篮 | 自己的预留区 |
| `terms.patron` | 美食家 | |
| `terms.take` | 收集 | 拿食材 |
| `terms.buy` | 烘焙 | 购买甜品卡 |
| `terms.reserve` | 预留 | 保留卡 |
| `terms.discard` | 放回 | 退回超额食材 |
| `phrases.goldGained` | `，还拿到 1 罐{resource}` | 预留附赠金蜂蜜时的短语（`{resource}` 替换为 `金蜂蜜`） |

### 2.1 资源词典

| 抽象 ID | 文案 | 简称 | 主色 | 质感联想 |
| :--- | :--- | :--- | :--- | :--- |
| `res_1` | 奶油 | 奶 | `#FFF1D6`（描边 `#E3B778`） | 打发的淡奶油团，挤花 |
| `res_2` | 蓝莓 | 蓝 | `#8E9BFF` | 带白霜的圆蓝莓 |
| `res_3` | 抹茶 | 绿 | `#9BD48A` | 抹茶粉小罐 / 抹茶奶油 |
| `res_4` | 草莓 | 红 | `#FF7A93` | 带叶子的整颗草莓 |
| `res_5` | 可可 | 黑 | `#9C6B4E` | 可可豆 / 巧克力块 |
| `wild` | 金蜂蜜 | 蜜 | `#FFC857` | 蜂蜜罐 / 金色蜂巢块（万能） |

> 选色原则：原版白/蓝/绿/红/黑的色相顺序保留（便于老玩家一眼识别），但整体降饱和、加奶感，变成马卡龙色系；`res_1` 奶油色偏浅，图标必须带可可色描边以保证在浅底上可辨认。

### 2.2 卡名规则

- 缺省模板 `cardNamePattern`：`{tier}·{resource}`，例如 `t2-07`（2 级、蓝莓加成）→ **精致蛋糕·蓝莓**。
- 后续可在 `vocabulary.cardNames` 里逐卡覆盖更可爱的专名（如“蓝莓爆浆舒芙蕾”），属于内容增强，不影响代码。

### 2.3 美食家名录（`patronNames`）

| ID | 名字 | 需要的常备食材 | 口味人设 |
| :--- | :--- | :--- | :--- |
| `p-01` | 布丁奶奶 | 抹茶 ×4、草莓 ×4 | 慈祥的三花猫，偏爱茶香与莓果 |
| `p-02` | 薄荷小姐 | 蓝莓 ×4、抹茶 ×4 | 戴蝴蝶结的布偶猫，清爽派 |
| `p-03` | 奶盖大叔 | 奶油 ×4、蓝莓 ×4 | 胖橘猫，奶油控 |
| `p-04` | 摩卡少爷 | 奶油 ×4、可可 ×4 | 奶牛猫，西装小领结 |
| `p-05` | 可可婆婆 | 草莓 ×4、可可 ×4 | 暹罗猫，巧克力发烧友 |
| `p-06` | 团子妹妹 | 奶油 ×3、蓝莓 ×3、可可 ×3 | 小奶猫，三色团子爱好者 |
| `p-07` | 冰淇淋学长 | 奶油 ×3、蓝莓 ×3、抹茶 ×3 | 银渐层，冷饮达人 |
| `p-08` | 莓莓姐姐 | 蓝莓 ×3、抹茶 ×3、草莓 ×3 | 橘白猫，莓果抹茶双修 |
| `p-09` | 坚果爷爷 | 抹茶 ×3、草莓 ×3、可可 ×3 | 缅因猫，森林坚果风 |
| `p-10` | 卷卷弟弟 | 奶油 ×3、草莓 ×3、可可 ×3 | 折耳猫，草莓可可卷死忠 |

---

## 3. 日志模板（`logTemplates`）

占位符由客户端格式化器统一计算：

- `{player}` 玩家昵称；`{resources}` 如 `奶油 ×1、蓝莓 ×2`；`{tier}` 如 `精致蛋糕`；`{cardName}` 按 2.2 生成；
- `{points}` 本次获得的分数；`{pointsNote}`：有分时 `（+{points} {scoreUnit}）`，0 分时为空串；
- `{goldNote}`：拿到 `wild` 时取 `vocabulary.phrases.goldGained`（本主题为 `，还拿到 1 罐金蜂蜜`），否则为空串；`{score}` 当前总分；`{count}` 数量；`{patronName}` 美食家名（缺省 `猫猫美食家`）。

| 事件 `type` | 模板 |
| :--- | :--- |
| `TAKE_RESOURCES` | `{player} 收集了 {resources}` |
| `RESERVE_CARD`（`source: 'board'`） | `{player} 把「{cardName}」放进了预留篮{goldNote}` |
| `RESERVE_CARD`（`source: 'deck'`） | `{player} 从{tier}盲盒里预留了 1 张神秘甜品{goldNote}` |
| `BUY_CARD` | `{player} 烘焙了「{cardName}」{pointsNote}` |
| `DISCARD_RESOURCES` | `{player} 把 {resources} 放回了甜品柜` |
| `CLAIM_PATRON` | `{player} 获得了{patronName}的好评！{pointsNote}` |
| `FINAL_ROUND` | `终局倒计时：{player} 已收集 {score} 美味星，本轮结束后结算` |
| `GAME_OVER` | `打烊啦！正在结算美味星…` |
| `PROMPT_DISCARD` | `食材拿太多啦，请放回 {count} 份` |
| `PROMPT_PATRON` | `有 {count} 位猫猫美食家同时来品尝，选 1 位吧` |

> 服务端只广播事件本身；以上模板只存在于 `manifest.json`，切换主题时同一事件会自动变成另一套说法。

---

## 4. 设计 Token（`tokens`）

### 4.1 配色

| Token | 值 | 用途 |
| :--- | :--- | :--- |
| `color.bg` | `#FFF4E8` | 页面底色（奶油米白） |
| `color.bgGradient` | `linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%)` | 页面/大厅渐变 |
| `color.surface` | `#FFFDF9` | 卡片、弹窗底 |
| `color.surfaceAlt` | `#FFF1E3` | 次级底、抽屉 |
| `color.text` | `#5B4636` | 主文字（可可棕，不用纯黑） |
| `color.textMuted` | `#9C8878` | 次要文字 |
| `color.primary` | `#FF8FA3` | 主按钮（草莓粉） |
| `color.onPrimary` | `#FFFFFF` | 主按钮文字 |
| `color.accent` | `#FFC857` | 强调、终局横幅、金蜂蜜 |
| `color.success` | `#7BC47F` | 可购买高亮、成功提示 |
| `color.warning` | `#F6B26B` | 超限/托管提示 |
| `color.danger` | `#F28B82` | 错误提示 |
| `color.resource.res_1` | main `#FFE9C7` / soft `#FFF6E6` | 奶油 |
| `color.resource.res_2` | main `#8E9BFF` / soft `#E6E9FF` | 蓝莓 |
| `color.resource.res_3` | main `#9BD48A` / soft `#E8F6E2` | 抹茶 |
| `color.resource.res_4` | main `#FF7A93` / soft `#FFE4EA` | 草莓 |
| `color.resource.res_5` | main `#9C6B4E` / soft `#F0E2D8` | 可可 |
| `color.resource.wild` | main `#FFC857` / soft `#FFF3D1` | 金蜂蜜 |

### 4.2 字体、圆角、阴影、动效

| Token | 值 |
| :--- | :--- |
| `font.display` | `"ZCOOL KuaiLe", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif`（圆体；上线前确认字体授权并做子集自托管） |
| `font.body` | `"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif` |
| `radius.sm / md / lg / pill` | `12px / 18px / 26px / 999px` |
| `shadow.card` | `0 2px 0 rgba(155, 120, 90, .18)`（贴纸式硬阴影，轻） |
| `shadow.float` | `0 8px 24px rgba(255, 143, 163, .25)` |
| `shadow.pop` | `0 12px 32px rgba(91, 70, 54, .18)` |
| `border.card` | `2px solid #EAD6C4` |
| `border.cardAffordable` | `2.5px solid #7BC47F`（可购买，配淡绿外发光） |
| `border.cardGold` | `2.5px dashed #F2B544`（需动用金蜂蜜） |
| `motion.fast / normal` | `120ms ease-out / 220ms cubic-bezier(.34,1.56,.64,1)`（轻微 Q 弹） |

> 界面组件只使用 `var(--g-...)` 变量，禁止写死色值；换肤时由 Theme Runtime 整组替换。

---

## 5. 资产清单（P0 = 首发必需）

### 5.1 品牌与背景

| 槽位 | 文件 | 尺寸 | 画面描述 |
| :--- | :--- | :--- | :--- |
| logo | `assets/brand/logo.webp` | 720×360 | 奶油泡芙小屋 + 探头橘猫 + 彩旗，圆润手写感字形由 UI 文字另行叠加或直接绘制（保留透明底） |
| 背景 | `assets/bg/table.webp` | 750×1624 | 淡粉奶油色竖版背景：上方挂彩旗/云朵，中部留白放棋盘，底部是淡格纹桌布与散落糖针，整体低对比不抢卡牌 |
| 应用图标 | `assets/brand/app-icon.webp` | 512×512 | 猫爪 + 草莓奶油小蛋糕 |

### 5.2 资源与筹码（6 个）

| 槽位 | 文件 | 尺寸 | 画面描述 |
| :--- | :--- | :--- | :--- |
| 图标 | `assets/resources/{res_1..res_5,wild}.webp` | 128×128 | 奶油花 / 蓝莓 / 抹茶小罐 / 草莓 / 可可块 / 蜂蜜罐，透明底，统一可可色描边 |
| 筹码 | `assets/chips/{res_1..res_5,wild}.webp` | 128×128 | 圆形马卡龙质感小圆片：对应色底 + 中间小图标 + 轻微高光，用作银行与资产区计数底图 |

### 5.3 卡牌视觉

| 槽位 | 文件 | 尺寸 | 画面描述 |
| :--- | :--- | :--- | :--- |
| 卡框 ×3 | `assets/cards/frames/tier_{1,2,3}.webp` | 192×256，四边 24px 九宫格拉伸 | 1 级：奶油白卡框 + 小圆点；2 级：薄荷/樱粉渐变卡框 + 蝴蝶结；3 级：香槟金描边 + 小皇冠/闪光。顶部留分数角标位，右上留资源徽章位，下部留费用区 |
| 卡背 ×3 | `assets/cards/backs/tier_{1,2,3}.webp` | 192×256 | 与卡框同色系的斜纹/格纹 + 中央猫爪或蛋糕剪影 + 等级小标 |
| 池插画 ×15 | `assets/cards/art/tier_{1,2,3}.res_{1..5}.webp` | 320×200 | 每种“等级 × 产出食材”一张小插画：1 级是日常小点（曲奇、纸杯蛋糕、司康…），2 级是精致蛋糕（水果塔、千层、泡芙…），3 级是梦幻招牌（多层婚礼蛋糕、城堡甜品…）。插画区为圆角矩形，与卡框顶部插槽对齐 |
| 单卡插画（P2） | `assets/cards/art/t1-01.webp` … | 320×200 | 付费高级主题或后续补全，按需懒加载，优先级高于池插画 |

### 5.4 美食家头像（10 个）

| 槽位 | 文件 | 尺寸 | 画面描述 |
| :--- | :--- | :--- | :--- |
| 头像 | `assets/patrons/p-01.webp` … `p-10.webp` | 160×160 | 圆框半身猫像：三花奶奶、布偶小姐、胖橘大叔、奶牛猫少爷、暹罗婆婆、小奶猫妹妹、银渐层学长、橘白姐姐、缅因爷爷、折耳弟弟；每只配一个代表性小道具（布丁/薄荷叶/奶盖/咖啡杯/巧克力…） |
| 兜底 | `assets/patrons/default.webp` | 160×160 | 戴厨师帽的橘猫剪影 |

### 5.5 装饰与商店物料

| 槽位 | 文件 | 尺寸 | 画面描述 |
| :--- | :--- | :--- | :--- |
| 空预留槽 | `assets/decor/empty-slot.webp` | 160×200 | 虚线圆角小篮子 + 猫爪印 |
| 星星 | `assets/decor/star.webp` | 64×64 | 软糖质感小星星（分数图标） |
| 胜利图 | `assets/decor/victory.webp` | 750×560 | 猫咪甜点师们举着蛋糕欢呼、彩带飞舞的结算插画 |
| 商店封面 | `preview/cover.webp` | 750×1000 | 主题展示封面 |
| 商店截图 | `preview/screen-1..3.webp` | 750×1624 | 上线前用真实界面截图替换概念图 |

### 5.6 体积预算

- 首屏关键资源 ≤ 1.2 MB；含 15 张池插画的整套主题 ≤ 3 MB；全部资源懒加载，卡牌插画可预取场上 12 张。

---

## 6. 风格圣经（Art Direction）

### 6.1 关键词

软糯（squishy）、奶油感（creamy）、圆润（rounded）、粉彩（pastel）、手绘水彩 + 薄涂丙烯混合质感、粗细均匀的可可棕描边、豆豆眼、腮红、小星光点缀、治愈系日系甜点绘本。

### 6.2 画法规则

1. **描边**：统一使用深可可棕 `#6B4F3A`，粗细约为画面短边的 2.5%~3%，圆头圆角，不用纯黑。
2. **造型**：一切物体都要“圆”：圆角、鼓鼓的体积感、短小的四肢；避免锐角、金属反光、写实纹理。
3. **光照**：统一左上方柔光，右下轻微暖色阴影；高光是小圆点或短弧线，不做镜面反射。
4. **表情**：豆豆眼（间距略宽）+ 椭圆腮红 + 小“ω”嘴；不画复杂瞳孔。
5. **背景**：单件资产用纯白/透明底，便于抠图；场景图用低饱和粉彩，前景元素对比度高于背景。
6. **文字**：生成资产时**禁止出现任何文字、字母、数字**（UI 文字由前端排版，避免乱码与换皮穿帮）。

### 6.3 禁用元素

写实照片质感、宝石切面、文艺复兴/宫廷贵族元素、高饱和霓虹、赛博机械、恐怖或尖锐表情、原版《璀璨宝石》的任何视觉符号（宝石图标、卡框样式、贵族肖像构图）、第三方 IP 角色（Hello Kitty、Chiikawa、Line Friends 等）。

### 6.4 生成 Prompt 模板（供资产管线使用）

**通用前缀**

```text
kawaii pastel illustration, soft watercolor with creamy gouache texture, thick rounded warm cocoa-brown outline, squishy rounded shapes, gentle blush, tiny sparkles, soft top-left lighting, clean isolated on pure white background, cute Japanese patisserie picture-book style, no text, no letters, no numbers, no watermark,
```

**主体示例**

- 资源图标：`a cute swirl of whipped cream with a tiny strawberry on top, sticker icon, centered`
- 卡牌池插画：`a cozy little strawberry shortcake slice on a pastel plate, tiny cat paw decoration, soft pink background with polka dots`
- 美食家头像：`portrait of a chubby orange tabby cat wearing a tiny chef hat and holding a pudding cup, round face, dot eyes, rosy cheeks`
- 背景：`vertical mobile game background, pastel cream and strawberry pink, bunting flags and clouds at top, soft gingham tablecloth at bottom, large empty space in the middle, low contrast, cute patisserie`

**Negative Prompt**

```text
text, letters, numbers, watermark, logo, signature, realistic photo, 3d render, metallic, sharp edges, dark colors, neon, horror, extra limbs, extra tails, deformed paws, cluttered background, cropped subject, low resolution, jpeg artifacts
```

**一致性要求**

- 固定一张定稿风格参考图作为 image-to-image 的参考（`input_fidelity` 中高）；
- 同批次尽量使用相邻 seed，并在 `themes/gems_core.cat_patisserie/ART_LOG.md` 记录：槽位、prompt、seed、参考图、候选编号、是否采用、后期处理。
- 每个槽位先出 4 张候选，再按 6.2/6.3 检查表筛选。

---

## 7. 界面语气与微文案示例

| 场景 | 文案 |
| :--- | :--- |
| 大厅卡片 | 喵喵甜品屋 · 2-4 位甜点师 · 约 25 分钟 · 软萌轻策略 |
| 房间等待 | 等小伙伴入座，一起开甜品店～ |
| 你的回合 | 轮到你啦，想收集点什么？ |
| 确认收集条 | 已选：奶油 ×1、蓝莓 ×1、抹茶 ×1 ｜ [清空] [收集！] |
| 卡牌详情弹窗按钮 | [ 放进预留篮 ] ｜ [ 烘焙它！] |
| 买不起 | 食材还差 2 份，再去收集一点吧 |
| 保留已满 | 预留篮满啦（3/3） |
| 超限弹窗 | 食材拿太多啦（12/10），请放回 2 份 |
| 多美食家弹窗 | 两位猫猫美食家同时来啦，先招待哪一位？ |
| 终局横幅 | 🔥 终局倒计时：阿明已收集 15 美味星，本轮结束后结算！ |
| 托管状态 | 猫猫店员正在帮你代班～ [点我回来] |
| 结算页 | 打烊啦！本局美味星结算 |

> 以上为设计参考；落地时，玩法名词部分必须从 `vocabulary` 拼装，平台通用词（清空/确认/取消等）放平台 i18n 层。

---

## 8. 视觉方向参考（概念图）

见 `docs/design/mockups/`：

- `style-board.png`：风格板（资源图标、卡框、猫猫美食家、配色）
- `game-screen-concept.png`：对局主界面视觉方向概念图（AI 生成，仅定调，不作像素级还原；精确布局以 `docs/games/gems-core/ui-wireframes.md` 为准）
