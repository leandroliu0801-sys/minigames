import type { WebSocket } from 'ws';
import {
  POINTS_REWARD,
  type ChatMessage,
  type ClientEvent,
  type GameEndedPayload,
  type GameViewPayload,
  type RankingEntry,
  type RoomInfo,
  type RoomMemberInfo,
  type RoomStatePayload,
  type RoomStatus,
  type RoomSummary,
  type ServerEvent,
} from '@boardgame/shared';
import { GameRuntime, randomSeed, type GameEventBase, type GamePlugin } from '@boardgame/engine-core';
import { gemsCorePlugin } from '@boardgame/gems-core';
import { gizmosCorePlugin } from '@boardgame/gizmos-core';
import { gridCorePlugin } from '@boardgame/grid-core';
import { habitatCorePlugin } from '@boardgame/habitat-core';
import { islandCorePlugin } from '@boardgame/island-core';
import { config } from './config';
import type { AuthService } from './auth';
import type { Catalog } from './catalog';
import type { EntitlementService } from './entitlement';
import type { Store } from './store';

export const GAME_PLUGINS = {
  gems_core: gemsCorePlugin,
  gizmos_core: gizmosCorePlugin,
  grid_core: gridCorePlugin,
  habitat_core: habitatCorePlugin,
  island_core: islandCorePlugin,
} as const;

export type SupportedGameId = keyof typeof GAME_PLUGINS;

/** 服务端不感知具体玩法类型：统一擦除为 unknown 的运行时视图 */
type AnyGamePlugin = GamePlugin<unknown, unknown, unknown, unknown>;
type Runtime = GameRuntime<unknown, unknown, unknown, unknown, GameEventBase>;

interface RoomMember {
  userId: string;
  nickname: string;
  avatar: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  online: boolean;
  auto: boolean;
  autoAssisted: boolean;
  seat: number;
  ws?: WebSocket;
  graceTimer?: NodeJS.Timeout;
}

interface Room {
  code: string;
  gameId: SupportedGameId;
  hostId: string;
  status: RoomStatus;
  config: Record<string, unknown>;
  sharedSkinId?: string;
  members: RoomMember[];
  chat: ChatMessage[];
  createdAt: number;
  version: number;
  runtime: Runtime | null;
  startedAt: number | null;
  endedAt: number | null;
  turnTimer: NodeJS.Timeout | null;
  turnDeadlineAt: number | null;
  botTimer: NodeJS.Timeout | null;
  botSeq: number;
  matchId?: string;
  rankings?: RankingEntry[];
  pointChanges?: Record<string, number>;
  totalRounds?: number;
  endedPayload?: GameEndedPayload;
}

export type Result<T> = { ok: true; value: T } | { ok: false; code: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(code: string): Result<T> => ({ ok: false, code });

function send(ws: WebSocket | undefined, ev: ServerEvent): void {
  if (!ws || ws.readyState !== 1) return;
  try {
    ws.send(JSON.stringify(ev));
  } catch {
    /* 连接已断开，忽略 */
  }
}

export class RoomManager {
  private rooms = new Map<string, Room>();

  constructor(
    private store: Store,
    private auth: AuthService,
    private catalog: Catalog,
    private entitlement: EntitlementService,
  ) {}

  // -------------------------------------------------------------------------
  // 房间生命周期
  // -------------------------------------------------------------------------
  createRoom(user: { userId: string; nickname: string; avatar?: string }, gameId: string, rawConfig: unknown): Result<{ roomCode: string; room: RoomSummary }> {
    const plugin = GAME_PLUGINS[gameId as SupportedGameId];
    if (!plugin) return fail('BAD_REQUEST');
    const code = this.genRoomCode();
    const room: Room = {
      code,
      gameId: gameId as SupportedGameId,
      hostId: user.userId,
      status: 'waiting',
      config: plugin.normalizeConfig ? (plugin.normalizeConfig(rawConfig) as unknown as Record<string, unknown>) : {},
      members: [
        {
          userId: user.userId,
          nickname: user.nickname,
          avatar: user.avatar ?? '',
          isHost: true,
          isBot: false,
          ready: true,
          online: false,
          auto: false,
          autoAssisted: false,
          seat: 0,
        },
      ],
      chat: [],
      createdAt: Date.now(),
      version: 1,
      runtime: null,
      startedAt: null,
      endedAt: null,
      turnTimer: null,
      turnDeadlineAt: null,
      botTimer: null,
      botSeq: 0,
    };
    this.pushSystemChat(room, 'roomCreated', {});
    this.rooms.set(code, room);
    return ok({ roomCode: code, room: this.summary(room) });
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  summary(room: Room): RoomSummary {
    const plugin = GAME_PLUGINS[room.gameId];
    return {
      code: room.code,
      gameId: room.gameId,
      status: room.status,
      memberCount: room.members.length,
      maxPlayers: plugin.meta.maxPlayers,
      hostId: room.hostId,
      createdAt: room.createdAt,
    };
  }

  /** 用户改昵称/头像后同步到其所在房间的成员快照（对局中的玩家名以对局快照为准），并广播房间状态 */
  syncMemberProfile(userId: string, patch: { nickname?: string; avatar?: string }): void {
    for (const room of this.rooms.values()) {
      const m = this.member(room, userId);
      if (!m || m.isBot) continue;
      let changed = false;
      if (patch.nickname !== undefined && m.nickname !== patch.nickname) {
        m.nickname = patch.nickname;
        changed = true;
      }
      if (patch.avatar !== undefined && m.avatar !== patch.avatar) {
        m.avatar = patch.avatar;
        changed = true;
      }
      if (!changed) continue;
      room.version += 1;
      this.broadcastRoomState(room);
    }
  }

  private genRoomCode(): string {
    for (let i = 0; i < 50; i++) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (!this.rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-6);
  }

  private member(room: Room, userId: string): RoomMember | undefined {
    return room.members.find((m) => m.userId === userId);
  }

  private pushSystemChat(room: Room, code: string, params: Record<string, string | number>): ChatMessage {
    const msg: ChatMessage = {
      id: this.store.nextId('chat'),
      kind: 'system',
      content: code,
      params,
      createdAt: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > config.chatHistoryLimit) room.chat.splice(0, room.chat.length - config.chatHistoryLimit);
    return msg;
  }

  // -------------------------------------------------------------------------
  // 广播
  // -------------------------------------------------------------------------
  private roomStatePayload(room: Room, forUserId: string): RoomStatePayload {
    const equipped = this.entitlement.equippedThemeId(forUserId, room.gameId);
    const members: RoomMemberInfo[] = room.members.map((m) => ({
      userId: m.userId,
      nickname: m.nickname,
      avatar: m.avatar ?? '',
      isHost: m.isHost,
      isBot: m.isBot,
      ready: m.ready,
      online: m.isBot ? true : m.online,
      auto: m.auto,
      seat: m.seat,
      skinId: m.userId === forUserId ? equipped : undefined,
    }));
    const roomInfo: RoomInfo = {
      code: room.code,
      gameId: room.gameId,
      hostId: room.hostId,
      status: room.status,
      config: { ...room.config },
      sharedSkinId: room.sharedSkinId,
      members,
      createdAt: room.createdAt,
      version: room.version,
    };
    return { roomInfo, members, chatHistory: room.chat.slice(-60), youId: forUserId };
  }

  broadcastRoomState(room: Room): void {
    for (const m of room.members) {
      if (m.isBot || !m.online || !m.ws) continue;
      send(m.ws, { type: 'room:state', ...this.roomStatePayload(room, m.userId) });
    }
  }

  private viewPayload(room: Room, userId: string): GameViewPayload | null {
    const rt = room.runtime;
    if (!rt) return null;
    const turnInfo = rt.getTurnInfo();
    return {
      stateVersion: rt.getStateVersion(),
      playerView: rt.getView(userId),
      turnInfo,
      validActions: rt.getValidActions(userId),
      recentEvents: rt.getRecentEvents(80) as unknown as GameViewPayload['recentEvents'],
      logSeq: rt.getLogSeq(),
      turnDeadlineAt: room.turnDeadlineAt,
      ended: rt.isEnded(),
    };
  }

  broadcastGameView(room: Room): void {
    for (const m of room.members) {
      if (m.isBot || !m.online || !m.ws) continue;
      const payload = this.viewPayload(room, m.userId);
      if (payload) send(m.ws, { type: 'game:view', ...payload });
    }
  }

  private sendGameView(room: Room, member: RoomMember): void {
    if (member.isBot || !member.ws) return;
    const payload = this.viewPayload(room, member.userId);
    if (payload) send(member.ws, { type: 'game:view', ...payload });
  }

  // -------------------------------------------------------------------------
  // 连接与重连
  // -------------------------------------------------------------------------
  handleJoin(ws: WebSocket, roomCode: string, token: string): Result<{ room: Room; member: RoomMember }> {
    const user = this.auth.authenticate(token);
    if (!user) return fail('UNAUTHORIZED');
    const room = this.rooms.get(roomCode);
    if (!room) return fail('ROOM_NOT_FOUND');

    let member = this.member(room, user.userId);
    if (!member) {
      const plugin = GAME_PLUGINS[room.gameId];
      if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
      if (room.members.length >= plugin.meta.maxPlayers) return fail('ROOM_FULL');
      member = {
        userId: user.userId,
        nickname: user.nickname,
        avatar: user.avatar ?? '',
        isHost: false,
        isBot: false,
        ready: false,
        online: true,
        auto: false,
        autoAssisted: false,
        seat: room.members.length,
      };
      room.members.push(member);
      room.version += 1;
      const sys = this.pushSystemChat(room, 'memberJoined', { nickname: user.nickname });
      this.broadcastRoomState(room);
      this.broadcastChat(room, sys);
    }

    // 绑定连接（重连 / 换设备）
    if (member.ws && member.ws !== ws) {
      try {
        member.ws.close(4000, 'replaced');
      } catch {
        /* ignore */
      }
    }
    if (member.graceTimer) {
      clearTimeout(member.graceTimer);
      member.graceTimer = undefined;
    }
    const wasOffline = !member.online;
    const wasAuto = member.auto;
    member.ws = ws;
    member.online = true;
    member.auto = false;
    if (room.status === 'waiting') member.ready = member.isHost ? true : member.ready;

    // 补发全量状态
    send(ws, { type: 'room:state', ...this.roomStatePayload(room, member.userId) });
    if (room.status === 'playing' && room.runtime) {
      // 玩家回到线上后重新计时，再下发视图（保证 turnDeadlineAt 是最新的）
      this.scheduleTurn(room);
      this.sendGameView(room, member);
    } else if (room.status === 'ended' && room.endedPayload) {
      send(ws, { type: 'game:ended', ...room.endedPayload });
    }
    if (wasOffline || wasAuto) this.broadcastRoomState(room);
    return ok({ room, member });
  }

  handleDisconnect(ws: WebSocket, roomCode: string, userId: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    const member = this.member(room, userId);
    if (!member || member.ws !== ws) return;
    member.ws = undefined;
    member.online = false;
    this.broadcastRoomState(room);
    if (member.graceTimer) clearTimeout(member.graceTimer);
    member.graceTimer = setTimeout(() => {
      member.graceTimer = undefined;
      if (member.online) return;
      // 宽限期结束仍离线：标记托管
      if (!member.auto) {
        member.auto = true;
        this.broadcastRoomState(room);
      }
      if (room.status === 'playing' && room.runtime && !room.runtime.isEnded()) {
        const active = room.runtime.getTurnInfo().activePlayerIds;
        if (active.includes(member.userId)) this.botResolve(room, member.userId);
      }
    }, config.graceMs);
  }

  /** 客户端主动离开房间（等待中直接移出；对局中则转为离线托管） */
  handleLeave(userId: string, roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    const member = this.member(room, userId);
    if (!member) return;
    if (room.status === 'waiting' && !member.isHost) {
      room.members = room.members.filter((m) => m.userId !== userId);
      room.members.forEach((m, i) => (m.seat = i));
      room.version += 1;
      const sys = this.pushSystemChat(room, 'memberLeft', { nickname: member.nickname });
      this.broadcastRoomState(room);
      this.broadcastChat(room, sys);
      if (member.graceTimer) clearTimeout(member.graceTimer);
    }
  }

  // -------------------------------------------------------------------------
  // 房间操作（等待阶段）
  // -------------------------------------------------------------------------
  setReady(room: Room, userId: string, ready: boolean): Result<null> {
    const m = this.member(room, userId);
    if (!m) return fail('NOT_FOUND');
    if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
    m.ready = m.isHost ? true : !!ready;
    room.version += 1;
    this.broadcastRoomState(room);
    return ok(null);
  }

  addBot(room: Room, userId: string): Result<null> {
    if (room.hostId !== userId) return fail('NOT_HOST');
    if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
    const plugin = GAME_PLUGINS[room.gameId];
    if (room.members.length >= plugin.meta.maxPlayers) return fail('ROOM_FULL');
    room.botSeq += 1;
    const bot: RoomMember = {
      userId: `bot-${room.botSeq}`,
      nickname: `机器人 ${room.botSeq}`,
      avatar: '',
      isHost: false,
      isBot: true,
      ready: true,
      online: true,
      auto: false,
      autoAssisted: false,
      seat: room.members.length,
    };
    room.members.push(bot);
    room.version += 1;
    const sys = this.pushSystemChat(room, 'botAdded', { nickname: bot.nickname });
    this.broadcastRoomState(room);
    this.broadcastChat(room, sys);
    return ok(null);
  }

  removeBot(room: Room, userId: string, targetId: string): Result<null> {
    if (room.hostId !== userId) return fail('NOT_HOST');
    if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
    const target = this.member(room, targetId);
    if (!target || !target.isBot) return fail('NOT_FOUND');
    room.members = room.members.filter((m) => m.userId !== targetId);
    room.members.forEach((m, i) => (m.seat = i));
    room.version += 1;
    this.broadcastRoomState(room);
    return ok(null);
  }

  updateConfig(room: Room, userId: string, rawConfig: unknown): Result<null> {
    if (room.hostId !== userId) return fail('NOT_HOST');
    if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
    const plugin = GAME_PLUGINS[room.gameId];
    room.config = plugin.normalizeConfig
      ? (plugin.normalizeConfig({ ...room.config, ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}) }) as unknown as Record<string, unknown>)
      : room.config;
    room.version += 1;
    this.broadcastRoomState(room);
    return ok(null);
  }

  startGame(room: Room, userId: string): Result<null> {
    if (room.hostId !== userId) return fail('NOT_HOST');
    if (room.status !== 'waiting') return fail('ROOM_ALREADY_STARTED');
    const plugin = GAME_PLUGINS[room.gameId];
    if (room.members.length < plugin.meta.minPlayers) return fail('ROOM_NOT_ENOUGH_PLAYERS');
    if (room.members.some((m) => !m.isBot && !m.isHost && !m.ready)) return fail('ROOM_NOT_ALL_READY');

    const ordered = room.members.slice().sort((a, b) => a.seat - b.seat);
    const runtime = GameRuntime.start(
      plugin as unknown as AnyGamePlugin,
      {
        players: ordered.map((m, i) => ({ id: m.userId, nickname: m.nickname, seat: i })),
        config: room.config,
        rngSeed: randomSeed(),
      },
      { now: () => Date.now() },
    );
    room.runtime = runtime as unknown as Runtime;
    room.status = 'playing';
    room.startedAt = Date.now();
    room.endedAt = null;
    room.turnDeadlineAt = null;
    room.version += 1;
    room.members.forEach((m) => {
      m.auto = false;
      m.autoAssisted = false;
    });
    const sys = this.pushSystemChat(room, 'gameStarted', {});
    this.broadcastRoomState(room);
    this.broadcastChat(room, sys);
    this.onStateChanged(room);
    return ok(null);
  }

  restart(room: Room, userId: string): Result<null> {
    if (room.hostId !== userId) return fail('NOT_HOST');
    if (room.status !== 'ended') return fail('GAME_NOT_ACTIVE');
    this.clearTimers(room);
    room.runtime = null;
    room.status = 'waiting';
    room.startedAt = null;
    room.endedAt = null;
    room.turnDeadlineAt = null;
    room.matchId = undefined;
    room.rankings = undefined;
    room.pointChanges = undefined;
    room.endedPayload = undefined;
    room.totalRounds = undefined;
    room.version += 1;
    for (const m of room.members) {
      m.ready = m.isHost || m.isBot;
      m.auto = false;
      m.autoAssisted = false;
    }
    const sys = this.pushSystemChat(room, 'gameRestarted', {});
    this.broadcastRoomState(room);
    this.broadcastChat(room, sys);
    return ok(null);
  }

  // -------------------------------------------------------------------------
  // 对局操作
  // -------------------------------------------------------------------------
  submitAction(room: Room, userId: string, stateVersion: number, actionId: string, action: unknown): Result<null> {
    if (room.status !== 'playing' || !room.runtime) return fail('GAME_NOT_ACTIVE');
    const m = this.member(room, userId);
    if (!m || m.isBot) return fail('FORBIDDEN');
    const out = room.runtime.submit(userId, actionId, action, stateVersion);
    if (!out.ok) return fail(out.errorCode);
    if (m.auto) {
      m.auto = false;
      this.broadcastRoomState(room);
    }
    this.onStateChanged(room);
    return ok(null);
  }

  setAuto(room: Room, userId: string, enabled: boolean): Result<null> {
    const m = this.member(room, userId);
    if (!m || m.isBot) return fail('FORBIDDEN');
    if (room.status !== 'playing' || !room.runtime) return fail('GAME_NOT_ACTIVE');
    m.auto = !!enabled;
    if (enabled) m.autoAssisted = true;
    this.broadcastRoomState(room);
    const active = room.runtime.getTurnInfo().activePlayerIds;
    if (enabled && active.includes(userId)) this.botResolve(room, userId);
    else if (!enabled) this.scheduleTurn(room);
    return ok(null);
  }

  // -------------------------------------------------------------------------
  // 对局推进与定时器
  // -------------------------------------------------------------------------
  private clearTimers(room: Room): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    room.turnDeadlineAt = null;
  }

  private onStateChanged(room: Room): void {
    const rt = room.runtime;
    if (!rt) return;
    if (rt.isEnded()) {
      this.finalizeGame(room);
      return;
    }
    // 先安排本回合定时器（写入 turnDeadlineAt），再广播视图
    this.scheduleTurn(room);
    this.broadcastGameView(room);
  }

  private scheduleTurn(room: Room): void {
    const rt = room.runtime;
    if (!rt || rt.isEnded()) return;
    this.clearTimers(room);
    const turn = rt.getTurnInfo();
    const activeId = turn.activePlayerIds[0];
    if (!activeId) return;
    const m = this.member(room, activeId);
    if (!m) return;

    if (m.isBot) {
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        this.botResolve(room, m.userId);
      }, config.botDelayMs);
      return;
    }
    if (m.auto) {
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        this.botResolve(room, m.userId);
      }, Math.min(30, config.botDelayMs));
      return;
    }
    const timeoutSecRaw = Number((room.config as { turnTimeoutSeconds?: unknown }).turnTimeoutSeconds);
    const timeoutSec = Number.isFinite(timeoutSecRaw) && timeoutSecRaw > 0 ? timeoutSecRaw : 60;
    const timeoutMs = config.turnTimeoutOverrideMs > 0 ? config.turnTimeoutOverrideMs : timeoutSec * 1000;
    room.turnDeadlineAt = Date.now() + timeoutMs;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (!room.runtime || room.runtime.isEnded()) return;
      const cur = room.runtime.getTurnInfo().activePlayerIds;
      if (!cur.includes(m.userId)) return;
      // 超时托管
      m.auto = true;
      m.autoAssisted = true;
      this.broadcastRoomState(room);
      this.botResolve(room, m.userId);
    }, timeoutMs);
  }

  /** 托管 / 机器人：连续推进直到行动者变化或对局结束（含 DISCARD / CHOOSE_PATRON 子阶段） */
  botResolve(room: Room, playerId: string): void {
    const rt = room.runtime;
    if (!rt || rt.isEnded()) return;
    const m = this.member(room, playerId);
    if (!m) return;
    let guard = 0;
    while (guard < 30 && !rt.isEnded()) {
      const turn = rt.getTurnInfo();
      if (!turn.activePlayerIds.includes(playerId)) break;
      const out = rt.botStep(playerId);
      if (!out.ok) break;
      this.broadcastGameView(room);
      const after = rt.getTurnInfo();
      if (rt.isEnded()) break;
      if (!after.activePlayerIds.includes(playerId)) break;
      guard += 1;
    }
    this.onStateChanged(room);
  }

  private finalizeGame(room: Room): void {
    const rt = room.runtime;
    if (!rt) return;
    this.clearTimers(room);
    const end = rt.getEndResult();
    const rankings = (end?.rankings ?? []) as RankingEntry[];
    room.status = 'ended';
    room.endedAt = Date.now();
    room.version += 1;
    room.rankings = rankings;
    room.totalRounds = rt.getTurnInfo().round;

    const humanCount = room.members.filter((m) => !m.isBot).length;
    const pointChanges: Record<string, number> = {};
    for (const m of room.members) pointChanges[m.userId] = 0;
    if (humanCount >= 2) {
      for (const r of rankings) {
        const m = this.member(room, r.playerId);
        if (!m || m.isBot) continue;
        pointChanges[r.playerId] = POINTS_REWARD[r.rank] ?? 0;
      }
    }

    const matchId = this.store.nextId('m');
    room.matchId = matchId;
    room.pointChanges = pointChanges;
    const durationSeconds = room.startedAt ? Math.max(1, Math.round((Date.now() - room.startedAt) / 1000)) : 0;
    this.store.addMatch({
      id: matchId,
      gameId: room.gameId,
      roomCode: room.code,
      config: { ...room.config },
      totalRounds: room.totalRounds,
      durationSeconds,
      endedAt: Date.now(),
      players: room.members.map((m) => {
        const r = rankings.find((x) => x.playerId === m.userId);
        return {
          userId: m.isBot ? null : m.userId,
          nickname: m.nickname,
          seat: m.seat,
          rank: r?.rank ?? 0,
          score: r?.score ?? 0,
          pointsDelta: pointChanges[m.userId] ?? 0,
          isBot: m.isBot,
          autoAssisted: m.autoAssisted,
        };
      }),
    });
    for (const m of room.members) {
      if (m.isBot) continue;
      const delta = pointChanges[m.userId] ?? 0;
      if (delta !== 0) this.store.changePoints(m.userId, delta, 'match_reward', matchId);
    }

    const payload: GameEndedPayload = {
      matchId,
      gameId: room.gameId,
      rankings,
      pointChanges,
      durationSeconds,
      totalRounds: room.totalRounds,
    };
    room.endedPayload = payload;
    this.broadcastGameView(room);
    this.broadcastRoomState(room);
    for (const m of room.members) {
      if (!m.isBot && m.online && m.ws) send(m.ws, { type: 'game:ended', ...payload });
    }
    const sys = this.pushSystemChat(room, 'gameEnded', {});
    this.broadcastChat(room, sys);
  }

  // -------------------------------------------------------------------------
  // 聊天
  // -------------------------------------------------------------------------
  chatSend(room: Room, userId: string, content: unknown): Result<null> {
    const m = this.member(room, userId);
    if (!m) return fail('NOT_FOUND');
    const text = typeof content === 'string' ? content.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200) : '';
    if (!text) return fail('BAD_REQUEST');
    const msg: ChatMessage = {
      id: this.store.nextId('chat'),
      kind: 'text',
      content: text,
      senderId: m.userId,
      senderName: m.nickname,
      createdAt: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > config.chatHistoryLimit) room.chat.splice(0, room.chat.length - config.chatHistoryLimit);
    this.broadcastChat(room, msg);
    return ok(null);
  }

  private broadcastChat(room: Room, msg: ChatMessage): void {
    for (const m of room.members) {
      if (m.isBot || !m.online || !m.ws) continue;
      send(m.ws, { type: 'chat:message', message: msg });
    }
  }
}
