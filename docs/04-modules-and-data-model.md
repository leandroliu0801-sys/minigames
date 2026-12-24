# 04. 功能模块、通信协议与数据模型

> v2 修订（2026-12-18）：`recentLogs` → `recentEvents`（语义事件信封）；新增皮肤目录 / 权益 / 钱包模块与接口；数据表补充皮肤权益、装备偏好与积分流水；玩法示例统一为 `gems_core`。

## 1. 服务端核心模块职责

每个模块只管自己的边界，禁止循环依赖：

| 模块 | 职责 | 不负责 |
| :--- | :--- | :--- |
| **Auth** | 一键游客登录（签发 Token）、后续手机号/邮箱绑定升级、JWT 鉴权 | 房间与玩法规则 |
| **Social & Stats** | 好友申请/列表、在线状态、历史战绩查询、积分与胜率统计 | 对局实时广播 |
| **Room** | 创建房间、6 位数字房号与分享链接/二维码、入座/离座、准备状态、房主权限（加/移机器人、换玩法、配规则、踢人）、`sharedSkinId`（Phase 2 预留） | 具体玩法怎么玩 |
| **Reconnect & Bot** | WS 心跳、掉线宽限期（默认 15 秒）、超时/掉线自动托管、玩家主动取消托管 | 不改数据库战绩 |
| **GameRuntime** | 持有房间对应的 `GamePlugin` 与 `GameRuntime` 实例、维护 `stateVersion`、校验并发与幂等、裁剪并发放 `PlayerView`、广播语义事件、结束后通知写入战绩 | 不包含具体玩法逻辑 |
| **Chat & Log** | 房间文字聊天、快捷短语；对局事件信封的存储与补发（文案由客户端渲染） | 不渲染玩家文案 |
| **Catalog** | 扫描 `themes/*/manifest.json` 校验并同步商品目录（`skin_packs`）、提供主题静态资源清单 | 不参与渲染与权益判断 |
| **Entitlement & Wallet** | 拥有关系查询、积分兑换解锁、装备偏好、积分流水（`wallet_ledger`）；`PaymentProvider` 抽象（Phase 3 接真钱） | 不直接改对局状态 |

**边界原则**：服务端只传抽象 ID 与语义事件，**不存、不发任何玩家可见的玩法文案**。

---

## 2. 通信协议（REST + WebSocket）

### 2.1 REST API（低频、无状态操作）

| 方法 & 路径 | 说明 | 阶段 |
| :--- | :--- | :--- |
| `POST /api/auth/guest` | 游客快速登录，返回 `userId` + `token` + 初始积分 | Phase 1 |
| `POST /api/auth/upgrade` | 游客绑定正式账号（保留历史战绩与已解锁皮肤） | Phase 2 |
| `GET /api/auth/me` | 当前用户信息 | Phase 1 |
| `GET /api/games` | 平台支持的玩法目录（内部元信息 + 默认主题 skinId） | Phase 1 |
| `POST /api/rooms` | 创建房间，返回 6 位 `roomCode` 与加入链接 | Phase 1 |
| `GET /api/rooms/:code` | 加入前查询房间概况（玩法、主题、人数、是否已开局） | Phase 1 |
| `GET /api/friends` / `POST /api/friends/request` | 好友列表与好友申请 | Phase 2 |
| `GET /api/stats/me` / `GET /api/matches/:matchId` | 个人战绩与历史对局详情 | Phase 2 |
| `GET /api/skins?gameId=` | 皮肤商品列表（名称、风格标签、价格、稀有度、预览图、是否已拥有） | Phase 1（只读） |
| `GET /api/skins/mine` | 我拥有的皮肤与当前装备 | Phase 1（只读） |
| `POST /api/skins/:skinId/unlock` | 积分兑换解锁（`PointsProvider`），幂等 | Phase 3 |
| `PUT /api/me/equipped-skin` | 装备皮肤 `{ gameId, skinId }`；服务端校验拥有关系 | Phase 1（免费皮肤） |
| `GET /api/health` | 健康检查 | Phase 1 |

### 2.2 WebSocket 实时协议

为应对手机户外弱网，所有对局操作必须携带 **`stateVersion`** 与 **`actionId`**（幂等防连点）。

#### 客户端 → 服务端（Client Events）

| 事件名 | 关键载荷 | 说明 |
| :--- | :--- | :--- |
| `room:join` | `{ roomCode, token }` | 进入房间或断线重连（幂等） |
| `room:ready` | `{ ready: boolean }` | 切换准备状态 |
| `room:add_bot` | `{}` | 房主添加 AI 机器人（自动准备） |
| `room:remove_bot` | `{ userId }` | 房主移除机器人 |
| `room:update_config` | `{ gameId?, config?, sharedSkinId? }` | 房主切换玩法或规则配置；`sharedSkinId` Phase 2 启用 |
| `room:start` | `{}` | 房主发起开始（人数达标且全员准备） |
| `room:restart` | `{}` | 房主发起“再来一局”（回到等待席） |
| `game:action` | `{ stateVersion, actionId, action }` | 提交一步玩法操作（`action` 为抽象 Action JSON） |
| `game:toggle_auto` | `{ enabled: boolean }` | 玩家主动开启/解除托管 |
| `chat:send` | `{ content, type: 'text' \| 'quick' }` | 发送房间聊天 |

#### 服务端 → 客户端（Server Events）

| 事件名 | 关键载荷 | 说明 |
| :--- | :--- | :--- |
| `room:state` | `{ roomInfo, members, chatHistory, youId }` | 房间成员、准备、在线/托管状态全量同步 |
| `game:view` | `{ stateVersion, playerView, turnInfo, validActions, recentEvents, logSeq, turnDeadlineAt, ended }` | 仅下发当前玩家可见视图、合法操作与语义事件 |
| `game:action_rejected` | `{ actionId, errorCode }` | 非法操作、版本冲突或重复提交（客户端按主题映射提示文案） |
| `game:ended` | `{ matchId, gameId, rankings, pointChanges, durationSeconds, totalRounds }` | 对局结算数据 |
| `chat:message` | `ChatMessage` | 实时聊天广播 |
| `error` | `{ code, message }` | 通用错误（`message` 仅调试用，界面提示以 `code` 映射） |

#### 事件信封示例

```json
{
  "id": "evt-42",
  "seq": 42,
  "createdAt": 1797600000000,
  "event": {
    "type": "BUY_CARD",
    "actorId": "u_1024",
    "tier": "tier_2",
    "cardId": "t2-07",
    "points": 2,
    "source": "board"
  }
}
```

客户端渲染为（喵喵甜品屋）：`阿明 烘焙了「精致蛋糕·蓝莓」（+2 美味星）`；（几何小星球）：`阿明 建造了「卫星·水滴」（+2 能量星）`。**同一条事件，两种文案，服务端零改动。**

### 2.3 断线重连与托管状态流转

```mermaid
stateDiagram-v2
    [*] --> Online: 玩家加入房间
    Online --> GracePeriod: WebSocket 断开 / 切后台超时
    GracePeriod --> Online: 15 秒内重连成功 → 补发最新 room:state + game:view
    GracePeriod --> AutoBot: 超过 15 秒未恢复 → 标记 [掉线托管]
    Online --> AutoBot: 回合倒计时结束未操作 → 标记 [超时托管]
    AutoBot --> Online: 玩家重连或点击 [取消托管]
```

**关键细节**：

- **定时器只对 `activePlayerIds` 计时**；超时后由平台调用 `runtime.botStep(playerId)` 推进，直到阶段/行动者变化，再重置计时。
- **幂等防连点**：服务端检查 `client.stateVersion === server.stateVersion` 与 `actionId` 是否已处理；重复提交直接返回 `DUPLICATE_ACTION` 或忽略，绝不出现“同一轮扣两次资源/走两步”。
- **重连**：`room:join` 成功后补发全量 `room:state` + 最新 `game:view`（含最近事件与 `logSeq`）；客户端据此重建界面，不依赖历史增量。
- **对局结束**：`GameRuntime.checkGameEnd` 返回 `ended` 后，平台写入战绩与积分（`wallet_ledger`），广播 `game:ended`；房间状态置为 `ended`，等待房主 `room:restart` 或玩家返回大厅。

---

## 3. 数据库表结构（PostgreSQL）

### 3.1 用户与社交

1. **`users`**：`id`(UUID, PK)、`nickname`、`avatar_url`、`is_guest`、`account_identifier`(UNIQUE, 可空)、`password_hash`(可空)、`rating_points`(INT, 默认 1000)、`points_balance`(INT, 默认 0，积分余额，由 `wallet_ledger` 汇总校验)、`created_at`、`updated_at`。
2. **`friendships`**：`id`(UUID, PK)、`requester_id`(FK users)、`addressee_id`(FK users)、`status`(`pending | accepted | blocked`)、`created_at`。

### 3.2 对局与战绩

3. **`game_matches`**：`id`(UUID, PK)、`game_id`(VARCHAR，如 `gems_core`)、`room_code`、`config_json`(JSONB)、`total_rounds`(INT)、`duration_seconds`(INT)、`ended_at`(TIMESTAMP)。
4. **`game_match_players`**：`match_id`(FK)、`user_id`(FK，机器人为 NULL 或系统机器人账号)、`seat`、`rank`、`score`、`points_delta`(INT，积分变化)、`is_bot`(BOOLEAN)、`is_bot_assisted`(BOOLEAN，是否中途触发过托管)。
5. **`room_snapshots`**：`room_code`(VARCHAR, PK)、`game_id`、`state_version`(INT)、`server_state_json`(JSONB)、`events_json`(JSONB，最近事件信封)、`updated_at`。每次状态变更异步写快照，服务器重启后可恢复残局。

### 3.3 皮肤、权益与钱包（v2 新增）

6. **`skin_packs`**（由 Catalog 扫描 `themes/*/manifest.json` 同步，不手工维护）：
   `id`(VARCHAR, PK，即 skinId)、`game_id`、`title`、`tagline`、`style_tag`、`rarity`、`manifest_version`、`price_type`(`free | points | cash`)、`price_points`(INT)、`price_cents`(INT)、`preview_cover`、`preview_screenshots`(JSONB)、`is_active`(BOOLEAN)、`sort_order`(INT)、`updated_at`。
7. **`user_skin_entitlements`**：`user_id`(FK users)、`skin_id`(FK skin_packs)、`source`(`free | points | cash | reward | gift`)、`granted_at`、`expires_at`(可空，NULL = 永久，用于限时皮肤)、`order_id`(可空，Phase 3)、唯一键 `(user_id, skin_id)`。免费皮肤可即时判定（`price_type = 'free'`）而不必逐用户落行；付费/积分/赠送皮肤必须有行。
8. **`user_equipped_skins`**：`user_id`、`game_id`、`skin_id`、`updated_at`，主键 `(user_id, game_id)`。装备时校验 `EntitlementService.has(userId, skinId)` 且未过期。
9. **`wallet_ledger`**：`id`(UUID, PK)、`user_id`、`currency`(`points`)、`delta`(INT，可正可负)、`balance_after`(INT)、`reason`(`match_reward | skin_unlock | refund | admin_grant | sign_in`)、`ref_id`(VARCHAR，关联 `match_id` / `skin_id` / 订单号)、`created_at`。每次变动写一条，余额与流水在事务内保持一致。
10. **`orders`**（Phase 3 再建）：`id`、`user_id`、`skin_id`、`amount_cents`、`currency`、`provider`(`wechat | alipay | iap | points`)、`provider_order_id`、`status`(`created | paid | failed | refunded`)、`created_at`、`paid_at`。

### 3.4 索引与约束要点

- `game_match_players (user_id, match_id)` 唯一；`game_matches (ended_at)` 建索引供战绩分页。
- `user_skin_entitlements (user_id)` 建索引；过期皮肤查询按 `expires_at` 过滤。
- `wallet_ledger (user_id, created_at)` 建索引；`ref_id + reason` 建唯一约束防重复发放（如对局奖励幂等）。
- `room_snapshots` 定期清理已结束超过 24 小时的记录。

---

## 4. 对局结算与积分

- 结算由 `GameRuntime.checkGameEnd` 给出 `rankings`（`playerId / rank / score / details`），平台按名次映射积分：默认第 1 名 `+25`、第 2 名 `+10`、其余 `+0`（机器人不参与积分；玩家少于 2 人时不结算积分）。
- 积分写入 `wallet_ledger` 并更新 `users.points_balance`；`game_match_players.points_delta` 记录同一数值，`ref_id = matchId` 保证重试幂等。
- 结算数据只包含抽象 ID 与数值，不含任何文案；结算页由客户端按主题渲染（如“美味星”“能量星”）。
