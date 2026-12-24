# 06. 主题优先架构（Theme-First）与可爱化重规划

> 状态：**v2 设计基线**（2026-12-18）。本文档是本次重规划的总纲；与 01–05 中旧命名（“璀璨宝石 / Splendor / 发展卡 / 贵族”）冲突的部分，以本文档为准，01–05 将在确认方向后按第 11 节清单原地修订。

## 0. 为什么要重规划

1. **脱离原版 IP**：不再使用《璀璨宝石》的名称、术语、美术与图标。玩法机制本身不受版权保护，但名称、术语文案和美术资产必须全部原创。
2. **首发就是可爱原创主题**：第一版不用“朴素基础风”，直接用一套完整、可对外展示的原创可爱主题吸引玩家。
3. **可爱不是一套画风，而是可扩展的皮肤货架**：同一套规则可以套上《喵喵甜品屋》（软糯手绘）、《云朵糖果铺》（马卡龙扁平）、《毛绒森林茶会》（毛毡质感）等不同主题；后续玩家用积分或付费解锁。
4. **从第一版就防乱**：如果先把游戏写死成“宝石 / 发展卡 / 贵族”，后面再抽皮肤层必然大改。所以**第一版代码就按主题化架构写**，哪怕首期只上线一套主题。

---

## 1. 核心决策（ADR 摘要）

| 编号 | 决策 | 理由 |
| :--- | :--- | :--- |
| D1 | 玩法内核代号 **`gems_core`**，代码与状态只认抽象 ID：`res_1..res_5`、`wild`、`tier_1..3`、`patron`、`score` | 规则层与世界观彻底解耦，换皮不改一行规则代码 |
| D2 | 玩家可见的一切名称、文案、美术、音效均来自 **ThemePack（主题皮肤包）**；代码里禁止出现“宝石 / 发展卡 / 贵族”等玩法词汇字面量 | 避免文案散落各处，新增皮肤零代码 |
| D3 | 首发默认免费主题：**《喵喵甜品屋》**（`gems_core.cat_patisserie`），软糯手绘 + 马卡龙粉彩；第二套内置免费皮肤《几何小星球》（`gems_core.geo_minimal`）用于验证换皮零代码 | 原创可爱世界观，术语与玩法机制一一对应（见第 3 节）；已确认 |
| D4 | 付费皮肤只卖**外观与文案**，不卖数值；已确认走**「更精致的可爱」**路线：同一可爱大方向下的不同画风与质感（水彩 / 扁平 / 像素 / 毛绒 / 季节限定） | 公平竞技，审美统一，资产管线可复用；付费点是审美与收藏 |
| D5 | v1 皮肤**换皮不换骨**：主题包只提供数据（manifest）与静态资源，不写组件代码；界面骨架统一，由设计 Token 驱动视觉 | 90 张卡 × N 套皮肤不可能靠 fork 组件维护 |
| D6 | 对局流水改为**结构化语义事件**（服务端发事件，客户端按主题模板渲染文案） | 否则服务端写死“烘焙了蛋糕”，换皮肤后日志会穿帮 |
| D7 | 主题包是**内容目录** `themes/<skinId>/`，与 `packages/` 代码分离；构建与 CDN 按目录整体发布 | 内容归内容、代码归代码，便于外包美术、增量下载 |
| D8 | 第一天就留好**权益 / 钱包 / 支付抽象**，但 v1 不接真钱：只做免费 + 积分兑换（积分来自对局） | 后续接微信支付 / 支付宝 / IAP 时不动商城与皮肤层 |
| D9 | 皮肤生效先做**个人视角**（各看各的）；房主“请客全房共享皮肤”作为后续裂变功能，协议与数据模型预留 `sharedSkinId` | 零同步负担，先跑通核心；裂变能力不返工 |

---

## 2. 三层分离模型

```mermaid
flowchart LR
    subgraph Core["① 玩法内核（纯函数，无文案/无美术）"]
        R["packages/games/gems-core<br/>状态机 + 合法操作 + 视角裁剪 + 托管"]
    end
    subgraph Srv["② 平台服务（权威状态，无玩法词汇）"]
        S["RoomManager / GameRuntime<br/>校验 stateVersion + actionId 幂等<br/>广播 PlayerView 与语义事件"]
    end
    subgraph Client["③ 客户端渲染（主题驱动）"]
        UI["平台外壳 GameShell<br/>（大厅/房间/聊天/计时/断线）"]
        T["Theme Runtime<br/>ThemePack 解析 · 文案模板 · Token → CSS 变量 · 资产回退"]
        G["gems_core 界面骨架<br/>BoardCanvas + ActionTray（只认抽象 ID）"]
    end
    subgraph Content["皮肤内容包（数据 + 资源）"]
        TP["themes/gems_core.cat_patisserie<br/>manifest.json + assets/"]
    end
    R -->|"PlayerView + 语义事件"| S
    S --> UI
    S --> T
    T --> G
    TP --> T
    UI --> G
```

**一句话铁律**：服务端只传“发生了什么”（`BUY_CARD`、`cardId: t2-07`），客户端结合当前主题决定“它叫什么、长什么样”（“阿明 烘焙了「精致蛋糕·蓝莓」”）。

---

## 3. 命名与术语体系

### 3.1 ID 规范

| 对象 | 规范 | 示例 |
| :--- | :--- | :--- |
| 玩法内核 ID | `snake_case`，全小写 | `gems_core` |
| 主题 ID（skinId） | `<gameId>.<themeKey>`，全局唯一，写入数据库 | `gems_core.cat_patisserie` |
| 主题目录 | `themes/<skinId>/` | `themes/gems_core.cat_patisserie/` |
| 资源 / 加成 ID | 抽象代号，永不改 | `res_1` ~ `res_5`、`wild` |
| 卡牌 ID | `t<tier>-<两位序号>`，全 90 张唯一 | `t1-01` ~ `t3-20` |
| 美食家（原“贵族”）ID | `p-01` ~ `p-10` | `p-01` |

### 3.2 代码层词汇 vs 玩家层词汇（首发主题《喵喵甜品屋》）

| 抽象概念（代码） | 代码标识 | 原版术语（仅内部理解用，禁止出现在产品中） | 喵喵甜品屋文案 |
| :--- | :--- | :--- | :--- |
| 资源 1 | `res_1` | 钻石（白） | 奶油 |
| 资源 2 | `res_2` | 蓝宝石（蓝） | 蓝莓 |
| 资源 3 | `res_3` | 祖母绿（绿） | 抹茶 |
| 资源 4 | `res_4` | 红宝石（红） | 草莓 |
| 资源 5 | `res_5` | 黑玛瑙（黑） | 可可 |
| 万能资源 | `wild` | 黄金 | 金蜂蜜 |
| 分数 | `score` | 声望分 | 美味星 |
| 卡牌 | `card` | 发展卡 | 甜品 |
| 卡牌等级 1/2/3 | `tier_1/2/3` | 1/2/3 级卡 | 日常小点 / 精致蛋糕 / 梦幻招牌 |
| 卡牌提供的永久加成 | `bonus` | 永久宝石折扣 | 常备食材（抵扣） |
| 里程碑板块 | `patron` | 贵族 | 猫猫美食家 |
| 公共筹码区 | `bank` | 银行 | 甜品柜 |
| 牌堆 | `deck` | 牌堆 | 盲盒 |
| 保留区 | `reserved` | 保留卡 | 预留篮 |
| 行动 A/B | `TAKE_THREE` / `TAKE_TWO` | 拿宝石 | 收集食材 |
| 行动 C | `RESERVE_*` | 保留卡 + 黄金 | 预留甜品（附赠金蜂蜜） |
| 行动 D | `BUY_*` | 购买发展卡 | 烘焙甜品 |
| 贵族拜访 | `CLAIM_PATRON` | 贵族来访 | 获得美食家好评 |
| 超限弃牌 | `DISCARD_RESOURCES` | 弃宝石 | 把食材放回甜品柜 |

> 说明：表中的“原版术语”一列只用于对照设计文档，**不得进入任何面向玩家的界面、日志、资源名或公开文案**。

### 3.3 皮肤货架规划（示意）

| 主题 | skinId | 画风 | 获取方式 | 阶段 |
| :--- | :--- | :--- | :--- | :--- |
| 喵喵甜品屋 | `gems_core.cat_patisserie` | 软糯手绘 · 奶油粉彩 · 圆润描边 | 免费默认 | Phase 1 |
| 几何小星球 | `gems_core.geo_minimal` | 极简扁平几何 | 免费（同时作为换皮测试皮肤） | Phase 1 |
| 云朵糖果铺 | `gems_core.cloud_candy` | 马卡龙扁平 · 果冻质感 | 积分兑换 | Phase 3 |
| 毛绒森林茶会 | `gems_core.plush_forest` | 毛毡/毛绒质感 · 森系 | 积分 / 付费 | Phase 3 |
| 像素甜点街 | `gems_core.pixel_bakery` | 像素风 · 复古掌机 | 付费 | Phase 3 |
| 樱花季限定 / 圣诞限定 | `gems_core.sakura_2027` 等 | 季节限定配色 + 专属卡框 | 限时解锁（`expiresAt`） | Phase 4 |

---

## 4. 工程目录与防乱边界

```text
boardgame-hub/
├── docs/                                   # 设计文档（先设计后编码）
├── themes/                                 # 【内容区】皮肤包：manifest + 资源，无业务代码
│   ├── gems_core.cat_patisserie/           # 首发主题《喵喵甜品屋》
│   │   ├── manifest.json                   # ThemeManifest（见第 5 节）
│   │   ├── assets/                         # 图标/卡框/插画/背景/装饰
│   │   └── preview/                        # 商店封面与截图
│   └── gems_core.geo_minimal/              # 第二套内置皮肤（验证换皮零代码）
├── packages/
│   ├── shared/                             # 平台协议、ThemeManifest 类型、抽象 ID 类型
│   ├── engine-core/                        # GamePlugin 契约、GameRuntime、语义事件、RNG
│   └── games/
│       └── gems-core/                      # 【隔离区】纯规则插件（gems_core）
├── apps/
│   ├── server/                             # 认证 / 房间 / 对局宿主 / 托管重连 / 皮肤目录与权益
│   └── web/
│       └── src/
│           ├── platform/                   # 平台外壳：登录、大厅、房间、聊天、重连、导航
│           ├── theme/                      # Theme Runtime：Provider、Token、模板格式化、资产回退
│           └── games/gems-core/ui/         # 该玩法的界面骨架（只消费 PlayerView + Theme）
└── tools/                                  # 后续：主题校验、资源压缩、词汇/色值扫描脚本
```

### 4.1 六条硬性架构边界（前三条沿用 02 文档，后三条新增）

1. `packages/games/*` **只写纯规则**：不访问数据库 / WebSocket / DOM / 定时器，不 import 主题、前端或服务端代码。
2. `apps/server` **不写具体桌游的 if/else**，只通过 `engine-core` 调度插件；服务端**不出现任何玩家可见的玩法词汇**。
3. `apps/web` 的平台外壳（大厅、房间、聊天、倒计时、断线提示）与具体游戏界面完全分离，新增游戏只注册一条元信息 + 一个界面模块。
4. **规则包与主题包互不感知**：规则层只输出抽象 ID 与语义事件；主题包只是静态内容，不能被规则或服务端 import。
5. **游戏界面组件禁止硬编码玩法词汇与色值**：文案一律走 `vocabulary` / `logTemplates`，颜色/圆角/阴影一律走 `tokens`（CSS 变量）。由 `tools` 下的扫描脚本在提交前拦截（关键词：`宝石 / 发展卡 / 贵族 / 璀璨 / Splendor` 以及 `#xxxxxx` 字面色值）。
6. **新增皮肤 = 新增一个 `themes/<skinId>/` 目录 + 在清单中登记**，不改规则、不改服务端、不改组件；缺资源时按回退链降级，不允许白屏。

### 4.2 主题加载与切换（个人视角）

```mermaid
sequenceDiagram
    participant U as 玩家
    participant W as Web（Theme Runtime）
    participant S as Server（Entitlement）
    participant C as CDN / 静态资源
    U->>W: 选择主题《喵喵甜品屋》
    W->>S: PUT /api/me/equipped-skin（校验是否拥有）
    S-->>W: ok
    W->>W: 载入 manifest（v1 内置打包 / 后续远程）
    W->>C: 预加载首屏关键资源（背景/图标/卡框）
    C-->>W: 资源就绪
    W->>W: 注入 CSS 变量 [data-skin="gems_core.cat_patisserie"]，切换 t() 词典
    W-->>U: 同一份 PlayerView，界面整体换装（无需重连）
```

- 对局中切换皮肤：只重渲染，不动 `stateVersion`，不重发 `game:action`。
- 同房不同皮肤：服务端下发的 `PlayerView` 完全一致（抽象 ID），互不干扰。

---

## 5. ThemePack v2 规范（皮肤包标准格式）

> 相比 05 文档的初版，v2 补齐了：设计 Token、日志模板键、资源槽位与回退链、版本/价格/预览元信息、`schemaVersion` 校验。

### 5.1 目录约定

```text
themes/gems_core.cat_patisserie/
├── manifest.json
├── assets/
│   ├── brand/logo.webp
│   ├── bg/table.webp
│   ├── resources/res_1.webp ... wild.webp       # 图标
│   ├── chips/res_1.webp ... wild.webp           # 筹码底图
│   ├── cards/frames/tier_1.webp ...             # 卡框（9-slice）
│   ├── cards/backs/tier_1.webp ...
│   ├── cards/art/t2-07.webp                     # 单卡插画（可选，覆盖池插画）
│   ├── cards/art/tier_2.res_2.webp              # 等级×资源 池插画（推荐）
│   ├── patrons/p-01.webp ...                    # 美食家头像
│   ├── decor/empty-slot.webp、star.webp、victory.webp
└── preview/cover.webp、screen-1.webp ...
```

### 5.2 Manifest 结构（设计稿）

```ts
export type ResourceId = 'res_1' | 'res_2' | 'res_3' | 'res_4' | 'res_5' | 'wild';
export type TierId = 'tier_1' | 'tier_2' | 'tier_3';

export interface ThemeManifest {
  schemaVersion: 1;
  skinId: string;                 // 'gems_core.cat_patisserie'
  gameId: string;                 // 'gems_core'
  version: string;                // 内容版本 '1.0.0'
  name: string;                   // '喵喵甜品屋'
  tagline: string;                // '和猫猫一起烘焙美味星！'
  styleTag: 'soft-cute' | 'flat-cute' | 'plush' | 'pixel' | 'retro-fantasy';
  rarity: 'standard' | 'premium' | 'limited';
  price:
    | { type: 'free' }
    | { type: 'points'; points: number }
    | { type: 'cash'; cents: number };   // Phase 3 才启用
  preview: { cover: string; screenshots: string[] };
  minAppVersion?: string;

  /** 1. 术语与文案词典（唯一文案来源） */
  vocabulary: {
    gameTitle: string;
    scoreUnit: string;                         // 美味星
    tiers: [string, string, string];           // 日常小点 / 精致蛋糕 / 梦幻招牌
    patronTitle: string;                       // 猫猫美食家
    terms: {
      card: string; bonus: string; bank: string; deck: string;
      reservedArea: string; patron: string;
      take: string; buy: string; reserve: string; discard: string;
    };
    resources: Record<ResourceId, { label: string; short: string; emoji?: string }>;
    cardNamePattern?: string;                  // 缺省 '{tier}·{resource}'
    cardNames?: Record<string, string>;        // 可选：按 cardId 覆盖
    patronNames?: Record<string, string>;      // 可选：按 patronId 覆盖
    phrases?: {                                // 可选：模板中复用的短语（保证文案不写死在格式化器里）
      goldGained?: string;                     // 例：'，还拿到 1 罐{resource}'；缺省 '，还获得 1 个{resource}'
    };
  };

  /** 2. 语义事件 -> 文案模板（键与引擎事件类型一一对应） */
  logTemplates: Record<string, string>;
  // 例：BUY_CARD: '{player} 烘焙了「{cardName}」{pointsNote}'

  /** 3. 设计 Token（由运行时转为 CSS 变量 --g-*） */
  tokens: {
    color: {
      bg: string; bgGradient?: string; surface: string; surfaceAlt: string;
      text: string; textMuted: string; primary: string; onPrimary: string;
      accent: string; success: string; warning: string; danger: string;
      resource: Record<ResourceId, { main: string; soft: string }>;
    };
    font: { display: string; body: string };
    radius: { sm: string; md: string; lg: string; pill: string };
    shadow: { card: string; float: string; pop: string };
    border: { card: string; cardAffordable: string; cardGold: string };
    motion: { fast: string; normal: string };
  };

  /** 4. 视觉资产槽位（相对 manifest 的路径） */
  assets: {
    logo: string;
    background: string;
    tablePattern?: string;
    resourceIcons: Record<ResourceId, string>;
    resourceChips: Record<ResourceId, string>;
    cardFrames: Record<TierId, string>;
    cardBacks: Record<TierId, string>;
    cardArtByTier: Record<TierId, string>;                       // 兜底池
    cardArtByTierResource?: Record<string, string>;              // 'tier_2.res_2' -> path
    cardArtByCard?: Record<string, string>;                      // cardId -> path（最高优先级）
    patronPortrait: string;                                      // 兜底头像
    patronPortraits: Record<string, string>;                     // patronId -> path
    decor: { emptySlot: string; star: string; victory: string };
    audio?: { bgm?: string; click?: string; buy?: string; win?: string };
  };
}
```

### 5.3 资源回退链（任何皮肤缺资源都不白屏）

| 槽位 | 回退顺序 |
| :--- | :--- |
| 卡牌插画 | `assets.cardArtByCard[cardId]` → `assets.cardArtByTierResource['tier_x.res_y']` → `assets.cardArtByTier[tier]` → 默认主题同槽位 → 内置占位图 |
| 美食家头像 | `assets.patronPortraits[patronId]` → `assets.patronPortrait` → 默认主题 → 内置占位图 |
| 文案模板 | 当前主题 `logTemplates[type]` → 默认主题模板 → 平台兜底纯文本（仅调试用） |
| Token | 当前主题 `tokens.*` → 默认主题同名 Token → 运行时默认值 |
| 卡名 | `vocabulary.cardNames[cardId]` → `cardNamePattern` 替换 `{tier}` `{resource}` → `tier + resource label` |

### 5.4 资产规格与体积预算

| 槽位 | 建议尺寸 | 格式 | 数量（喵喵甜品屋 P0） | 单文件预算 |
| :--- | :--- | :--- | :--- | :--- |
| 背景 `bg/table` | 750 × 1624（中心安全区 375×812） | WebP q80 | 1 | ≤ 180 KB |
| Logo | 720 × 360 | WebP/PNG | 1 | ≤ 80 KB |
| 资源图标 | 128 × 128 | WebP（透明） | 6 | ≤ 12 KB |
| 筹码底图 | 128 × 128 | WebP（透明） | 6 | ≤ 15 KB |
| 卡框（9-slice） | 192 × 256，四边 24px 可拉伸 | WebP/PNG | 3 | ≤ 25 KB |
| 卡背 | 192 × 256 | WebP | 3 | ≤ 25 KB |
| 卡牌插画（池） | 320 × 200 | WebP q78 | 15（3 级 × 5 资源） | ≤ 28 KB |
| 卡牌插画（单卡，可选） | 320 × 200 | WebP q78 | 90（按需懒加载） | ≤ 28 KB |
| 美食家头像 | 160 × 160 | WebP（透明或圆角） | 10 | ≤ 18 KB |
| 装饰（空槽/星星/胜利图） | 按需 | WebP（透明） | 3~5 | ≤ 60 KB |
| 商店封面/截图 | 750 × 1000 / 750 × 1624 | WebP | 1 + 3 | ≤ 150 KB |

- **首屏关键资源**（背景、Logo、6 图标、6 筹码、3 卡框、3 卡背、3 张等级兜底插画、场上最多 5 张美食家头像）合计 ≤ **1.2 MB**（压缩后）。
- **整套主题**（含 15 张池插画）≤ **3 MB**；若做 90 张单卡插画，单卡全部懒加载，整套 ≤ **8 MB**。
- 所有图片走 `loading="lazy"` + 骨架屏占位；卡牌插画可预取当前场上 12 张。

---

## 6. 对局事件与协议修订（关键变更）

### 6.1 流水从“文本”改为“语义事件”

- 旧设计：插件 `logs` 直接产出中文文本（如“阿明购买了 3 级蓝卡”）。→ 换皮肤后穿帮，服务端也被迫懂玩法词汇。
- 新设计：插件只产出 `GameEvent`（无文案），服务端追加 `id / seq / createdAt` 后存日志并广播；客户端 `formatEvent(event, theme)` 用模板渲染。

```ts
// gems_core 语义事件（设计稿）
export type GemsEvent =
  | { type: 'TAKE_RESOURCES'; actorId: string; resources: Partial<Record<ResourceId, number>> }
  | { type: 'RESERVE_CARD'; actorId: string; tier: TierId; source: 'board' | 'deck'; cardId?: string; gainedWild: boolean }
  | { type: 'BUY_CARD'; actorId: string; tier: TierId; cardId: string; points: number; source: 'board' | 'reserved' }
  | { type: 'DISCARD_RESOURCES'; actorId: string; resources: Partial<Record<ResourceId, number>> }
  | { type: 'CLAIM_PATRON'; actorId: string; patronId: string; points: number }
  | { type: 'FINAL_ROUND'; actorId: string; score: number }
  | { type: 'GAME_OVER' }
  | { type: 'PROMPT_DISCARD'; actorId: string; count: number }
  | { type: 'PROMPT_PATRON'; actorId: string; count: number };
```

> **隐私红线**：广播事件不得携带隐藏信息。`source: 'deck'` 的 `RESERVE_CARD` **不带 `cardId`**（盲抽卡面只出现在行动者自己的 `PlayerView` 里）；`RESERVE_CARD` 中 `cardId` 仅在场上来牌保留时携带（公开信息）。

### 6.2 协议与数据模型增量

| 位置 | 增量 |
| :--- | :--- |
| `PlayerView` | 字段全部使用抽象 ID：`resources` / `tiers` / `cards.bonus` / `patrons`；**不含任何展示文案** |
| `game:view` | `recentLogs` 改为 `recentEvents: Array<{ id, seq, createdAt, event }>`；另加 `logSeq` 供客户端增量拉取 |
| `room:state` | 预留 `sharedSkinId?: string`（Phase 2 房主共享皮肤） |
| REST | `GET /api/skins?gameId=`、`GET /api/skins/mine`、`POST /api/skins/:skinId/unlock`（积分兑换）、`PUT /api/me/equipped-skin` |
| 数据库 | 05 文档的 `skin_packs`、`user_owned_skins` 升级为第 7 节的 4 张表 |

---

## 7. 商业化与权益架构（预留，不提前实现）

```mermaid
flowchart LR
    A["商城页（客户端）"] -->|"解锁请求"| B["EntitlementService"]
    B --> C{"支付方式"}
    C -->|"积分"| D["WalletService<br/>wallet_ledger 扣减"]
    C -->|"现金（Phase 3）"| E["PaymentProvider 接口<br/>Points / WeChat / Alipay / IAP"]
    E --> F["支付回调验签"]
    D --> G["user_skin_entitlements 写入"]
    F --> G
    G --> H["user_equipped_skins 更新"]
    H --> I["客户端 Theme Runtime 切换"]
```

**数据表（增量）**

1. `skin_packs`：`id`(skinId, PK)、`game_id`、`title`、`manifest_version`、`price_type`(`free|points|cash`)、`price_points`、`price_cents`、`rarity`、`is_active`、`sort_order`、`updated_at`。由服务端扫描 `themes/*/manifest.json` 同步生成，不手工维护两份。
2. `user_skin_entitlements`：`user_id`、`skin_id`、`source`(`free|points|cash|reward|gift`)、`granted_at`、`expires_at`(NULL=永久，用于限时皮肤)、唯一键 `(user_id, skin_id)`。
3. `user_equipped_skins`：`user_id`、`game_id`、`skin_id`、`updated_at`，主键 `(user_id, game_id)`。
4. `wallet_ledger`：`id`、`user_id`、`currency`(`points`)、`delta`、`reason`(`match_reward|skin_unlock|refund|admin`)、`ref_id`、`created_at`。（`orders` 表 Phase 3 再建。）

**边界约束**

- `EntitlementService.has(userId, skinId)` 是唯一鉴权入口；`equipped` 只允许设为已拥有且未过期的皮肤。
- 支付渠道以 `PaymentProvider` 接口隔离：`createOrder / verifyCallback / refund`；v1 只实现 `PointsProvider`。
- 个人视角皮肤的资源文件本身是公开静态资源，不做重度 DRM；权益校验保证的是“正常路径付费”，不是防破解。
- 不卖数值、不卖抽卡概率：皮肤明码标价，避免合规与口碑风险。

---

## 8. 功能模块总览（v2）

| 模块 | 位置 | 职责 | 明确不做 |
| :--- | :--- | :--- | :--- |
| 规则内核 `gems-core` | `packages/games/gems-core` | 完整规则状态机、合法操作、视角裁剪、托管决策、语义事件 | 文案、美术、计时、网络 |
| 引擎核心 `engine-core` | `packages/engine-core` | `GamePlugin` 契约、`GameRuntime`（版本/幂等/日志/结算）、RNG、事件信封 | 任何具体桌游逻辑 |
| 公共类型 `shared` | `packages/shared` | 房间/聊天/协议、`ThemeManifest` 类型、抽象资源 ID、错误码 | 具体游戏 State/Action |
| 对局服务 `server` | `apps/server` | 游客登录、房间、WS、重连宽限、超时托管、结算积分、事件广播 | 玩法规则、皮肤文案 |
| 皮肤目录 `catalog` | `apps/server`（Phase 1 起） | 扫描 manifest → 商品列表、校验主题包、提供 `/themes/*` 静态资源 | 渲染逻辑 |
| 权益与钱包 `entitlement` | `apps/server`（Phase 1 预留接口） | 拥有关系、装备偏好、积分流水、兑换 | 真钱支付（Phase 3） |
| 平台外壳 `platform` | `apps/web/src/platform` | 登录、大厅、房间等待、聊天、倒计时、断线重连浮层、结算框架 | 具体桌游棋盘 |
| 主题运行时 `theme` | `apps/web/src/theme` | 加载 manifest、注入 CSS 变量、`t()` / `formatEvent()`、资产回退、主题切换 | 业务状态 |
| 游戏界面骨架 | `apps/web/src/games/gems-core/ui` | 贵族条、3×4 卡牌区、甜品柜、我的资产、操作条、各类弹窗 | 任何硬编码词汇/色值 |
| 皮肤内容包 | `themes/<skinId>/` | 文案词典、模板、Token、美术/音频资源 | 代码逻辑 |

---

## 9. 美术资产生产管线（AI 辅助 + 人工筛选）

1. **风格圣经（每个主题一份）**：关键词、配色板、线条粗细、眼睛/腮红画法、光照方向、质感（水彩/厚涂/毛毡/像素）、禁用元素。首发主题见 `docs/design/theme-cat-patisserie.md`。
2. **清单先行**：先列满资产槽位表（第 5.4 节），按 P0（首发必需）→ P1（体验增强）→ P2（付费皮肤专属）分批产出。
3. **生成流程**：固定风格参考图 + 统一 Prompt 模板 + 固定 seed 区间 → 每个槽位出 4 张候选 → 人工按检查表筛选（风格一致 / 无文字乱码 / 无多余手指尾巴 / 主体完整不裁切）→ 去背景 → 裁切 → 压缩 WebP → 按规范命名入库 → 记录 prompt/seed 到 `themes/<skinId>/ART_LOG.md`。
4. **一致性手段**：同批生成尽量同 seed 邻近；角色设定图先定稿再派生表情/动作；图标统一 3/4 视角与左上光源。
5. **成本控制**：免费主题做 15 张“等级 × 资源”池插画 + 卡框/图标/头像即可达到丰富观感；单卡插画（90 张）留给付费高级主题作为溢价点。
6. **合规**：不使用原版《璀璨宝石》的名称、图标、卡面、字体；AI 生成美术留存生成记录；上线前人工复核无第三方 IP 相似元素。

---

## 10. 迭代路线（每阶段有验收标准）

| 阶段 | 内容 | 验收标准（Definition of Done） |
| :--- | :--- | :--- |
| **Phase 0：设计定稿（当前）** | v2 架构、命名、ThemePack v2、首发主题规范、UI 设计稿、全部文档修订 | 文档无自相矛盾术语；设计稿过审 |
| **Phase 1：主题化 MVP 闭环** | `gems-core` 规则 + `engine-core` + 服务端（登录/房间/WS/托管/重连）+ 移动端外壳 + 《喵喵甜品屋》P0 资源 + 《几何小星球》测试皮肤 | ① 1 真人 + 1 机器人可完整打完一局并结算；② 同一房间两名玩家各用不同皮肤互不干扰；③ 断线 15 秒内重连无感恢复；④ 超时自动托管；⑤ 日志文案随皮肤切换；⑥ 规则单测覆盖全部边界（含 2/3/4 人、10 枚上限、多美食家、终局平局） |
| **Phase 2：社交 + 第二款玩法** | 好友、战绩、积分榜；房主共享皮肤（请客体验）；第二款玩法验证插件化 | 新增第二款游戏不改平台核心；`sharedSkinId` 全房生效且可回退 |
| **Phase 3：皮肤商城** | 积分兑换 → 微信/支付宝/IAP；商品页、预览、限时皮肤、订单与退款 | 兑换全链路幂等；未拥有皮肤无法装备；支付回调验签通过 |
| **Phase 4：原生封装与运营** | Capacitor 打包、赛季限定、皮肤 Bundle、对局回放 | 同一套前端代码打包运行；限定皮肤到期自动回退默认主题 |

---

## 11. 对现有文档的修订记录（2026-12-18 已完成）

| 文档 | 处理结果 |
| :--- | :--- |
| `docs/README.md` | ✅ 重写：v2 状态、新命名、路线图、文档地图 |
| `01-product-and-ux-design.md` | ✅ 重写：去 IP 化；大厅/房间/结算改为主题化表达；新增装扮入口、文案分层与禁用词、页面→主题槽位映射 |
| `02-system-architecture.md` | ✅ 重写：v2 目录结构、主题交付链路、依赖方向、选型清单；成本估算保留并更新 |
| `03-game-engine-plugin-spec.md` | ✅ 重写：`GamePlugin` v2（`normalizeConfig`、语义事件、隐私红线）、`GameRuntime` 校验顺序、接入清单 7 步 |
| `04-modules-and-data-model.md` | ✅ 重写：新增 Catalog / Entitlement & Wallet 模块；`recentEvents` 协议；皮肤/权益/钱包表结构；结算积分幂等 |
| `05-theme-skin-and-monetization.md` | ✅ 重写：皮肤货架与「更精致的可爱」路线、个人/共享生效模式、商店流程、权益与支付边界、定价建议、合规 |
| `splendor/rules-and-state-spec.md` → `games/gems-core/rules-and-state-spec.md` | ✅ 重写为抽象 ID 版；阶段改为 `MAIN_ACTION / DISCARD_RESOURCES / CHOOSE_PATRON / GAME_OVER`；新增 `GemsEvent` 与 22 条边界用例 |
| `splendor/ui-wireframes.md` → `games/gems-core/ui-wireframes.md` | ✅ 重画为《喵喵甜品屋》版线框，逐区块标注主题槽位与 Token，补充适配与弹性规则 |
| `docs/design/theme-cat-patisserie.md` | ✅ 新增：首发主题规范（术语、日志模板、Token、资产清单、风格圣经、Prompt 规范） |
| `docs/design/theme-geo-minimal.md` | ✅ 新增：第二套内置测试皮肤《几何小星球》规范（验证换皮零代码与回退链） |
| `docs/design/mockups/` | ✅ 新增：`style-board.png`、`game-screen-concept.png` 视觉方向概念图 |
| `docs/games/gems-core/card-data-appendix.md` | ✅ 新增：90 张卡 + 10 位美食家完整数值表（已交叉校验） |
| 原 `docs/splendor/assets/*.jpg` | ✅ 移至 `docs/games/gems-core/references/original-game/`，并附禁用说明 README |

---

## 12. 防乱检查清单（写代码前贴在墙上）

- [ ] 规则包里能搜到任何中文玩家文案吗？→ 应该搜不到（除代码注释）。
- [ ] 服务端能搜到“宝石/甜品/发展卡/贵族”吗？→ 应该搜不到。
- [ ] 游戏界面组件里有 `#xxxxxx` 色值或玩法词汇字面量吗？→ 应该没有。
- [ ] 新增一套皮肤需要改几行代码？→ **0 行**，只加 `themes/<skinId>/` 目录。
- [ ] 缺一张插画会白屏吗？→ 不会，按第 5.3 节回退链降级。
- [ ] 日志在第二套皮肤下会穿帮吗？→ 不会，日志是语义事件 + 主题模板。
- [ ] 权益判断是否只有一个入口？→ 是，`EntitlementService.has()`。
- [ ] 加第二款桌游要改平台核心吗？→ 不要，只加插件包 + 界面骨架 + 主题包。
