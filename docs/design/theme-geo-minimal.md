# 内置测试皮肤规范：《几何小星球》

> skinId：`gems_core.geo_minimal` ｜ 关联玩法内核：`gems_core` ｜ 获取方式：免费（Phase 1 内置）｜ 状态：设计稿 v1（2026-12-18）

## 1. 存在意义

- **验证“换皮零代码”**：与《喵喵甜品屋》使用完全相同的规则、服务端与界面骨架，只替换 `manifest.json` 与极少量几何风格资源。
- **验证资源回退链**：故意不提供单卡插画、美食家专属头像与音效，依赖 `cardArtByTier`、`patronPortrait` 兜底，证明缺资源不白屏。
- **验证词汇解耦**：所有玩法词汇都与默认主题不同，任何写死的“甜品/猫/美味星”都会立刻穿帮；也是 `vocab:check` 扫描的回归样本。
- **玩家的第二套免费皮肤**：极简扁平风，适合喜欢清爽界面的玩家。

## 2. 术语词典（`vocabulary`）

| 字段 | 值 |
| :--- | :--- |
| `gameTitle` | 几何小星球 |
| `tagline` | 用简单形状，搭建你的小宇宙 |
| `scoreUnit` | 能量星 |
| `tiers` | 小行星 / 卫星 / 主星 |
| `patronTitle` | 星际观察员 |
| `terms.card` | 星球卡 |
| `terms.bonus` | 引力加成 |
| `terms.bank` | 星港 |
| `terms.deck` | 星云 |
| `terms.reservedArea` | 轨道 |
| `terms.patron` | 观察员 |
| `terms.take` | 采集 |
| `terms.buy` | 建造 |
| `terms.reserve` | 锁定 |
| `terms.discard` | 归还 |
| `cardNamePattern` | `{tier}·{resource}`（如“卫星·水滴”） |
| `patronNames` | 不配置，使用兜底 `patronTitle`（“星际观察员”） |
| `phrases.goldGained` | `，还获得 1 枚{resource}`（`{resource}` 替换为 `星核`） |

### 2.1 资源词典

| 抽象 ID | 文案 | 简称 | 主色 | 几何图形 |
| :--- | :--- | :--- | :--- | :--- |
| `res_1` | 云朵 | 云 | `#E8EEF7`（描边 `#B9C6DA`） | 圆角云团（三个圆叠合） |
| `res_2` | 水滴 | 水 | `#5B8DEF` | 圆角水滴形 |
| `res_3` | 嫩芽 | 芽 | `#5FC98D` | 两片叶子的芽 |
| `res_4` | 火花 | 火 | `#FF7A6B` | 四角星火花 |
| `res_5` | 岩晶 | 岩 | `#6B7280` | 六边形晶体 |
| `wild` | 星核 | 核 | `#FFC94D` | 双层圆环星核 |

## 3. 日志模板（`logTemplates`）

| 事件 `type` | 模板 |
| :--- | :--- |
| `TAKE_RESOURCES` | `{player} 采集了 {resources}` |
| `RESERVE_CARD`（`board`） | `{player} 把「{cardName}」锁定到了轨道{goldNote}` |
| `RESERVE_CARD`（`deck`） | `{player} 从{tier}星云里锁定了一张神秘星球卡{goldNote}` |
| `BUY_CARD` | `{player} 建造了「{cardName}」{pointsNote}` |
| `DISCARD_RESOURCES` | `{player} 把 {resources} 归还到了星港` |
| `CLAIM_PATRON` | `{player} 获得了{patronName}的认可！{pointsNote}` |
| `FINAL_ROUND` | `终局倒计时：{player} 已收集 {score} 能量星，本轮结束后结算` |
| `GAME_OVER` | `探索完成！正在结算能量星…` |
| `PROMPT_DISCARD` | `资源太多啦，请归还 {count} 份` |
| `PROMPT_PATRON` | `有 {count} 位观察员同时发来认可，选择 1 位吧` |

> 占位符语义与《喵喵甜品屋》完全一致：`{pointsNote}` 由格式化器按 `（+{points} {scoreUnit}）` 生成；`{goldNote}` 取本主题的 `vocabulary.phrases.goldGained`（`，还获得 1 枚星核`）。格式化器不写死任何主题词汇。

## 4. 设计 Token（`tokens`）

| Token | 值 |
| :--- | :--- |
| `color.bg` | `#F4F7FB` |
| `color.bgGradient` | `linear-gradient(160deg, #F8FAFF 0%, #EEF3FF 60%, #E9F7F4 100%)` |
| `color.surface` / `surfaceAlt` | `#FFFFFF` / `#F1F5FB` |
| `color.text` / `textMuted` | `#2F3B52` / `#7C8AA0` |
| `color.primary` / `onPrimary` | `#6C8CFF` / `#FFFFFF` |
| `color.accent` | `#FFC94D` |
| `color.success` / `warning` / `danger` | `#4CC38A` / `#F5A623` / `#E5645B` |
| `radius.sm / md / lg / pill` | `8px / 12px / 16px / 999px` |
| `shadow.card / float / pop` | `0 1px 2px rgba(47,59,82,.08)` / `0 6px 18px rgba(108,140,255,.18)` / `0 10px 28px rgba(47,59,82,.16)` |
| `border.card / cardAffordable / cardGold` | `1.5px solid #D9E1EE` / `2px solid #4CC38A` / `2px dashed #F0B43C` |
| `font.display / body` | `"HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`（同一无衬线字体，靠字重区分） |
| `motion.fast / normal` | `100ms linear / 180ms ease-out`（无 Q 弹） |

## 5. 资产清单（极简，总量 ≤ 150 KB）

| 槽位 | 文件 | 尺寸 | 说明 |
| :--- | :--- | :--- | :--- |
| Logo | `assets/brand/logo.svg` | 360×120 | 圆 + 三角 + 文字图形组合（无手绘） |
| 背景 | `assets/bg/table.webp` | 750×1624 | 淡蓝紫渐变 + 稀疏小圆点 |
| 资源图标 ×6 | `assets/resources/{res_1..res_5,wild}.svg` | 96×96 | 纯色几何图形，2.5px 描边 |
| 筹码 ×6 | `assets/chips/*.webp` | 96×96 | 平涂圆形 + 内圈白环 |
| 卡框 ×3 | `assets/cards/frames/tier_{1,2,3}.webp` | 192×256（九宫格） | 白底 + 1.5px 描边 + 不同颜色顶边条（小行星蓝 / 卫星紫 / 主星金） |
| 卡背 ×3 | `assets/cards/backs/tier_{1,2,3}.webp` | 192×256 | 纯色 + 几何纹样 |
| 等级兜底插画 ×3 | `assets/cards/art/tier_{1,2,3}.webp` | 320×200 | 简单几何构图（不使用单卡/等级×资源插画） |
| 美食家兜底头像 ×1 | `assets/patrons/default.webp` | 160×160 | 圆形观察员剪影（不提供 10 位专属头像） |
| 装饰 ×3 | `assets/decor/{empty-slot,star,victory}.webp` | 按需 | 虚线圆 + 星形 / 胜利图用几何星球插画 |
| 商店封面 | `preview/cover.webp` | 750×1000 | 几何星球封面（必需，供 `catalog` 与商城列表使用）；`screenshots` 上线前用真实界面截图补齐 |

- 不配置 `cardArtByCard`、`cardArtByTierResource`、`patronPortraits`、`audio`，用于回归测试回退链。
- 所有资源可用简单脚本或矢量工具批量生成，不需要 AI 绘画；本主题是“零美术成本换皮”的下限证明。
