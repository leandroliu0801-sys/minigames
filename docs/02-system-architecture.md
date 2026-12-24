# 02. 系统架构、技术选型与服务器规格

> v2 修订（2026-12-18）：目录结构升级为「代码 / 主题内容」分离；补充主题交付链路与选型理由；术语改为 `gems_core` 与主题皮肤体系。

## 1. 技术路线

- **前端入口优先：Mobile-first Web / PWA（React + TypeScript + Vite）**
  - 线下聚会时让朋友当场下载几十上百 MB 的安装包体验极差；Web 端扫码或点链接即可进房，PWA 支持“添加到主屏幕”获得接近原生的全屏体验。
  - 网络通信与状态管理抽离，后续可直接用 **Capacitor** 把同一套前端工程打包为 Android / iOS App，不重写代码。
- **后端：Node.js + TypeScript（Fastify + ws）**
  - 策略桌游规则复杂，**TypeScript 全栈 Monorepo** 让前后端共用同一套类型（`Action`、`GameState`、`PlayerView`、`GameEvent`、`ThemeManifest`），避免“字段对不上”的维护灾难。
  - 实时层选原生 `ws` 而非 Socket.IO：协议完全自控（`stateVersion` 幂等、断线重连补发、语义事件广播都按自己的规则来），依赖更轻；重连逻辑本来就要自研（见 04 文档），不需要额外抽象。
- **主题内容与代码分离**：`themes/<skinId>/` 是纯内容目录（`manifest.json` + 静态资源），不是 npm 包；构建时拷贝为静态资源，后续可整体切到 CDN。
- **数据库**：PostgreSQL 存用户、好友、战绩、皮肤权益与钱包流水；房间热状态初期放进程内存（单实例），预留 Redis 扩展点。

---

## 2. 系统总体架构

```mermaid
flowchart TB
    subgraph Clients["移动端入口"]
        M1["手机浏览器 / PWA"]
        M2["打包 App（Capacitor，后续）"]
    end

    subgraph Edge["接入与网关层"]
        NG["Nginx / Caddy<br/>HTTPS + WSS + 静态资源"]
    end

    subgraph AppServer["后端核心服务（Node.js + TS）"]
        REST["REST API<br/>认证 / 房间查询 / 战绩 / 皮肤目录 / 权益"]
        WS["WebSocket 实时网关<br/>心跳 / 断线重连 / 事件广播"]
        RM["RoomManager<br/>房间状态 / 准备 / 托管与宽限定时器"]
        GE["GameRuntime（engine-core）<br/>调度插件 / stateVersion / 语义事件"]
        PLUGINS["玩法插件库<br/>games/gems-core"]
        SK["Catalog + Entitlement<br/>扫描主题 manifest / 拥有关系 / 积分钱包"]
    end

    subgraph Data["数据与缓存层"]
        PG["PostgreSQL<br/>用户 / 好友 / 战绩 / 皮肤权益 / 钱包流水"]
        RD["Redis（可选，扩展后接入）<br/>在线房间热状态 / 重连会话"]
    end

    subgraph Content["主题内容"]
        THEMES["themes/<skinId>/<br/>manifest.json + 美术/音效资源"]
    end

    M1 --> NG
    M2 --> NG
    NG --> REST
    NG --> WS
    NG -->|"/themes/* 静态资源"| THEMES
    WS --> RM
    RM --> GE
    GE --> PLUGINS
    REST --> PG
    REST --> SK
    SK --> PG
    SK -.->|"扫描 manifest 生成商品目录"| THEMES
    RM --> RD
    GE --> PG
```

**核心原则**：服务端只持有权威状态与抽象事件，**不包含任何玩家可见的玩法文案，也不知道任何皮肤长什么样**；主题只存在于客户端渲染层与静态内容目录。

---

## 3. Monorepo 工程目录结构

```text
boardgame-hub/
├── docs/                                   # 设计文档（先设计后编码）
├── themes/                                 # 【内容区】皮肤包：数据 + 资源，无业务代码
│   ├── gems_core.cat_patisserie/           # 首发默认免费主题《喵喵甜品屋》
│   │   ├── manifest.json                   # ThemeManifest（规范见 06 第 5 节）
│   │   ├── assets/{brand,bg,resources,chips,cards,patrons,decor}/
│   │   ├── preview/{cover,screen-1..3}.webp
│   │   └── ART_LOG.md                      # AI 生成记录（prompt / seed / 筛选）
│   └── gems_core.geo_minimal/              # 第二套内置测试皮肤《几何小星球》
├── packages/
│   ├── shared/                             # 平台协议、ThemeManifest 类型、抽象资源 ID、错误码
│   ├── engine-core/                        # GamePlugin 契约、GameRuntime、语义事件、RNG
│   └── games/
│       └── gems-core/                      # 【隔离区】纯规则插件（gameId = gems_core）
│           ├── src/{data,engine,types,index}.ts
│           └── test/                       # 规则单测（边界用例见规则文档第 7 节）
├── apps/
│   ├── server/
│   │   └── src/{auth,room,game,chat,reconnect,catalog,entitlement,persistence,http,ws}/
│   └── web/
│       ├── public/
│       └── src/
│           ├── platform/                   # 平台外壳：登录、大厅、房间、聊天、重连、结算框架、i18n
│           ├── theme/                      # Theme Runtime：Provider、Token→CSS 变量、模板格式化、资产回退
│           └── games/
│               └── gems-core/ui/           # 该玩法的界面骨架（BoardCanvas / ActionTray / 弹窗）
├── tools/                                  # 后续：theme:check、vocab:check、资源压缩脚本
└── package.json                            # npm workspaces
```

### 3.1 六条硬性架构边界（防代码腐化）

1. `packages/games/*` **只写纯规则**：不访问数据库 / WebSocket / DOM / 定时器，不 import 主题、前端或服务端代码；不产出任何玩家可见文案。
2. `apps/server` **不写具体桌游的 if/else**，只通过 `engine-core` 调度插件；服务端代码中不出现玩法词汇（`res_1`、`BUY_CARD` 等抽象标识除外）。
3. `apps/web` 的平台外壳（大厅、房间、聊天、倒计时、断线提示）与具体游戏界面完全分离；新增游戏只注册一条元信息 + 一个界面骨架。
4. **规则包与主题包互不感知**：规则层只输出抽象 ID 与语义事件；主题包是静态内容，不能被任何代码包 import。
5. **游戏界面组件禁止硬编码玩法词汇与色值**：文案走 `vocabulary` / `logTemplates`，颜色/圆角/阴影走 `tokens`（CSS 变量）；由 `tools` 扫描脚本在提交前拦截。
6. **新增皮肤 = 新增一个 `themes/<skinId>/` 目录并登记**，不改规则、不改服务端、不改组件；缺资源按回退链降级，不允许白屏。

### 3.2 模块依赖方向（只允许单向）

```text
shared  ←  engine-core  ←  games/gems-core
   ↑            ↑
 server ────────┘        （server 依赖 shared / engine-core / 具体插件包）
web ──→ shared（仅类型） + 主题内容（运行时静态加载）
web/platform ──→ web/theme ──→ web/games/gems-core/ui（界面骨架只消费 PlayerView + Theme）
```

- 任何包不得反向依赖 `apps/*`。
- `games/gems-core` 不得依赖 `apps/server`、`apps/web` 或任何 `themes/*`。
- `web/theme` 不包含业务状态；`web/games/*/ui` 不直接读 `manifest.json`，一律通过 Theme Runtime 的 `useTheme()`。

---

## 4. 主题内容交付链路

| 阶段 | 方式 | 说明 |
| :--- | :--- | :--- |
| **v1（Phase 1–2）** | 随前端构建打包 | Vite 构建时把 `themes/<已上线 skinId>/` 拷入 `dist/themes/`；`/themes/<skinId>/manifest.json` 与资源同源提供，首屏零跨域。 |
| **Phase 3 起** | 对象存储 + CDN | `manifest.json` 可仍由应用提供或 CDN 提供；资源路径相对 manifest 解析；`manifest.version` 作为缓存刷新键（`?v=1.0.0`）。 |
| **远程主题** | 服务端下发 manifest URL | 商城解锁后客户端按 `skinId` 拉取 manifest 与资源；未解锁只能试看已缓存的公开预览图。 |

- 主题包必须通过 `theme:check` 校验：`schemaVersion`、`skinId` 与目录名一致、必需槽位齐全、文件存在、单文件与总大小不超预算、`preview` 齐全。
- 服务端 `catalog` 模块启动时扫描 `themes/*/manifest.json` 生成 `skin_packs` 商品目录（名称、价格、稀有度、预览图），不手工维护第二份商品数据。
- 缓存策略：`manifest.json` 短缓存（`no-cache` 或 5 分钟）；带版本号的图片长缓存（`immutable`）；版本升级通过改 `manifest.version` 与资源文件名/查询串刷新。

---

## 5. 服务器规格与成本估算

策略图版桌游的服务器资源消耗**非常温和**：

- **CPU 占用极低**：玩家思考 10～60 秒才提交一次操作，每次操作只做一次轻量状态计算（通常 `< 1ms`）。
- **带宽占用极低**：每次状态变更传输的是几 KB 的 JSON 文本（没有音视频流）。
- **主要静态体积来自主题资源**：首屏关键资源约 1 MB 出头，走静态托管 / CDN 后对应用服务器几乎无压力。

### 分阶段选型估算（参考市面主流云厂商常规配置，以实际购买页报价为准）

| 发展阶段 | 并发规模估算 | 推荐规格 | 大致成本区间（参考） | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **第 1 阶段：开发测试 & 熟人小圈子** | 10～100 人同时在线（约 25 个房间） | **2 核 · 2GB 内存 · 3~5M 带宽**（轻量应用服务器） | 约 **50～150 元/年**（新用户活动价）或 **30～60 元/月**（常规价） | 单台同时运行前端静态资源 + Node.js 后端 + PostgreSQL；主题资源由同一静态服务提供。 |
| **第 2 阶段：小范围公开运营** | 300～1,000 人同时在线（约 100～250 个房间） | **2 核 4GB 或 4 核 8GB · 5~10M 带宽** + 主题资源与前端走 CDN | 约 **100～300 元/月** | 前端页面、主题图片、音效放对象存储 + CDN（流量费通常每月几元到十几元）。 |
| **第 3 阶段：中大规模（千人以上并发）** | 2,000+ 人同时在线 | 应用服务器（4 核 8GB × 2）+ 独立云数据库 + Redis + CDN | 约 **600～1,500+ 元/月** | 按房间哈希路由把不同房间分配到不同网关节点，实现横向扩容。 |

### 额外隐藏成本提醒

1. **域名**：`.com` / `.cn` 约 **50～80 元/年**。
2. **HTTPS 证书**：Let's Encrypt 免费自动签发（0 元）。
3. **国内合规**：服务器在中国大陆节点并绑定域名公开访问需 **ICP 备案**（免费，约 1～2 周）；前期内测可用香港/海外轻量节点免备案；正式上架国内应用商店需提前了解 **App 备案、软著及游戏版号**要求（纯皮肤内购也需关注应用内购买合规）。
4. **字体授权**：主题使用的圆体/手写字体需确认可商用并做子集自托管，或改用系统字体回退栈。

---

## 6. 关键技术选型清单

| 关注点 | 选型 | 理由 |
| :--- | :--- | :--- |
| 前端框架 | React 19 + TypeScript + Vite | 生态成熟、构建快；界面骨架与主题运行时分层清晰 |
| 前端样式 | 原生 CSS + CSS 变量（主题 Token） | 主题换肤只需替换一组 `--g-*` 变量，不引入原子类框架的构建耦合 |
| 状态管理 | 轻量 store（Zustand 或 React context + reducer） | 房间与对局状态来自服务端权威快照，本地状态很少 |
| 实时通信 | `ws` + 自研心跳/重连协议 | 见第 1 节；协议字段完全可控 |
| 服务端框架 | Fastify 5 | 轻量、插件化、TS 友好；同时承担 REST 与静态资源 |
| 校验 | 手写轻量校验函数（`shared/validate`），后续可换 Zod | 初期接口少，避免过早引入重依赖；主题 manifest 用 JSON Schema 校验 |
| 测试 | Vitest | 规则单测 + 服务端集成测试（真实 WS 客户端跑完整对局） |
| 构建 | 前端 Vite；服务端 tsup（esbuild）打包为 ESM | 启动快、产物小；workspace TS 源码直接参与构建 |
| 数据库 | PostgreSQL 16+；初期可用内存实现 + 关键快照落 JSON 文件 | 接口按仓储（Repository）抽象，切换数据库不改业务模块 |
| 包管理 | npm workspaces | 零额外工具链依赖；后续可平滑迁移 pnpm |

> 以上选型在 Phase 1 编码启动前可再做一次轻量确认；架构边界与选型无关，替换实现不影响分层。
