import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  isClientEvent,
  normalizeAvatar,
  type ClientEvent,
  type CreateRoomRequest,
  type GuestLoginRequest,
  type MyStatsResponse,
  type ServerEvent,
} from '@boardgame/shared';
import { GAME_PLUGINS, RoomManager, type SupportedGameId } from './rooms';
import { config as defaultConfig } from './config';
import { AuthService, sanitizeNickname } from './auth';
import { Catalog } from './catalog';
import { EntitlementService } from './entitlement';
import { Store, type MatchPlayerRecord, type MatchRecord, type UserRecord } from './store';

export interface AppConfig {
  themesDir: string;
  webDistDir: string;
  dataDir: string;
  graceMs: number;
  botDelayMs: number;
  turnTimeoutOverrideMs: number;
}

export interface BghServer {
  app: FastifyInstance;
  store: Store;
  auth: AuthService;
  catalog: Catalog;
  entitlement: EntitlementService;
  rooms: RoomManager;
  config: AppConfig;
  close(): Promise<void>;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

const STATUS_BY_CODE: Record<string, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  ROOM_NOT_FOUND: 404,
  SKIN_NOT_FOUND: 404,
  FORBIDDEN: 403,
  NOT_HOST: 403,
  SKIN_NOT_OWNED: 403,
  SKIN_NOT_PURCHASABLE: 403,
  INSUFFICIENT_POINTS: 402,
  INVALID_CREDENTIALS: 401,
  LOGIN_NAME_TAKEN: 409,
  ALREADY_BOUND: 409,
  ROOM_FULL: 409,
  ROOM_ALREADY_STARTED: 409,
  ROOM_NOT_STARTED: 409,
  ROOM_NOT_ENOUGH_PLAYERS: 409,
  ROOM_NOT_ALL_READY: 409,
  GAME_ALREADY_ENDED: 409,
  GAME_NOT_ACTIVE: 409,
  VERSION_CONFLICT: 409,
  DUPLICATE_ACTION: 409,
  NOT_YOUR_TURN: 409,
  INVALID_ACTION: 422,
};

function send(ws: WebSocket, ev: ServerEvent): void {
  if (ws.readyState === 1) ws.send(JSON.stringify(ev));
}

/** 可按文本压缩的静态资源扩展名 */
const COMPRESSIBLE_EXT = new Set(['.js', '.css', '.html', '.svg', '.json', '.txt', '.map']);

/** 静态文件 gzip 缓存：file -> { key(mtime:size), buf } */
const gzipCache = new Map<string, { key: string; buf: Buffer }>();

function gzipFor(file: string, mtimeMs: number, size: number, raw: Buffer): Buffer {
  const key = `${mtimeMs}:${size}`;
  const hit = gzipCache.get(file);
  if (hit && hit.key === key) return hit.buf;
  const buf = zlib.gzipSync(raw, { level: 6 });
  gzipCache.set(file, { key, buf });
  return buf;
}

function acceptsGzip(req: FastifyRequest): boolean {
  return /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
}

/** 主题内联包缓存：skinId -> { at, json, gz } */
const bundleCache = new Map<string, { at: number; json: string; gz: Buffer }>();

export function createServer(overrides: Partial<AppConfig> = {}): BghServer {
  const cfg: AppConfig = {
    themesDir: overrides.themesDir ?? defaultConfig.themesDir,
    webDistDir: overrides.webDistDir ?? defaultConfig.webDistDir,
    dataDir: overrides.dataDir ?? defaultConfig.dataDir,
    graceMs: overrides.graceMs ?? defaultConfig.graceMs,
    botDelayMs: overrides.botDelayMs ?? defaultConfig.botDelayMs,
    turnTimeoutOverrideMs: overrides.turnTimeoutOverrideMs ?? defaultConfig.turnTimeoutOverrideMs,
  };
  // RoomManager 内部读取全局 config 的定时参数：测试时同步覆盖
  if (overrides.graceMs !== undefined) defaultConfig.graceMs = overrides.graceMs;
  if (overrides.botDelayMs !== undefined) defaultConfig.botDelayMs = overrides.botDelayMs;
  if (overrides.turnTimeoutOverrideMs !== undefined) defaultConfig.turnTimeoutOverrideMs = overrides.turnTimeoutOverrideMs;

  const store = new Store(cfg.dataDir);
  const catalog = new Catalog(cfg.themesDir, store);
  const auth = new AuthService(store);
  const entitlement = new EntitlementService(store, catalog);
  const rooms = new RoomManager(store, auth, catalog, entitlement);

  const app = Fastify({ logger: false, bodyLimit: 256 * 1024 });
  app.register(cors, { origin: true });

  // 主题静态资源：/themes/<skinId>/...
  app.register(fastifyStatic, {
    root: cfg.themesDir,
    prefix: '/themes/',
    decorateReply: true,
    cacheControl: true,
    maxAge: '1h',
  });

  // ---- 认证辅助 ----
  const bearer = (req: FastifyRequest): string | null => {
    const h = req.headers.authorization;
    if (typeof h === 'string' && h.startsWith('Bearer ')) return h.slice(7);
    return null;
  };
  const requireUser = (req: FastifyRequest): { userId: string; nickname: string; points: number } | null => {
    const u = auth.authenticate(bearer(req));
    return u ? { userId: u.userId, nickname: u.nickname, points: u.points } : null;
  };
  const failReply = (reply: FastifyReply, code: string, message?: string) =>
    reply.code(STATUS_BY_CODE[code] ?? 400).send({ code, message });
  /** 个人资料统一带上全局生效主题（未主动装备过时返回全局默认主题，而不是空串） */
  const profileOf = (u: UserRecord) => ({
    ...auth.profile(u),
    equippedTheme: entitlement.effectiveThemeId(u.userId),
  });

  // ---- REST ----
  app.get('/api/health', async () => ({ ok: true, ts: Date.now() }));

  app.post('/api/auth/guest', async (req, reply) => {
    const body = (req.body ?? {}) as GuestLoginRequest;
    const { user, token } = auth.guestLogin(body.nickname, body.token);
    return {
      userId: user.userId,
      token,
      nickname: user.nickname,
      avatar: user.avatar ?? '',
      loginName: user.loginName ?? '',
      points: user.points,
      equippedTheme: entitlement.effectiveThemeId(user.userId),
    };
  });

  // 给当前游客账号绑定登录账号名 + 密码（绑定后换设备/换网址可用账号密码登录找回）
  app.post('/api/auth/bind', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const body = (req.body ?? {}) as { loginName?: unknown; password?: unknown };
    const res = auth.bindAccount(u, body.loginName, body.password);
    if (!res.ok) return failReply(reply, res.code);
    return profileOf(res.user);
  });

  // 账号密码登录：找回原账号（昵称/头像/积分/皮肤/战绩全部保留）
  app.post('/api/auth/login', async (req, reply) => {
    const body = (req.body ?? {}) as { loginName?: unknown; password?: unknown };
    const res = auth.login(body.loginName, body.password);
    if (!res) return failReply(reply, 'INVALID_CREDENTIALS');
    return {
      userId: res.user.userId,
      token: res.token,
      nickname: res.user.nickname,
      avatar: res.user.avatar ?? '',
      loginName: res.user.loginName ?? '',
      points: res.user.points,
      equippedTheme: entitlement.effectiveThemeId(res.user.userId),
    };
  });

  app.get('/api/auth/me', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    return profileOf(u);
  });

  app.patch('/api/auth/me', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const body = (req.body ?? {}) as { nickname?: unknown; avatar?: unknown };
    const patch: { nickname?: string; avatar?: string } = {};
    if (body.nickname !== undefined) {
      const nick = sanitizeNickname(body.nickname);
      if (!nick) return failReply(reply, 'BAD_REQUEST');
      patch.nickname = nick;
    }
    if (body.avatar !== undefined) {
      const av = normalizeAvatar(body.avatar);
      if (av === null) return failReply(reply, 'BAD_REQUEST');
      patch.avatar = av;
    }
    if (patch.nickname === undefined && patch.avatar === undefined) return failReply(reply, 'BAD_REQUEST');
    if (patch.nickname !== undefined) store.updateNickname(u.userId, patch.nickname);
    if (patch.avatar !== undefined) store.updateAvatar(u.userId, patch.avatar);
    rooms.syncMemberProfile(u.userId, patch);
    return profileOf(store.getUser(u.userId)!);
  });

  app.get('/api/me/stats', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const mine = store
      .listMatches()
      .map((m: MatchRecord) => ({ m, me: m.players.find((p: MatchPlayerRecord) => p.userId === u.userId) }))
      .filter((x): x is { m: MatchRecord; me: MatchPlayerRecord } => !!x.me)
      .sort((a, b) => b.m.endedAt - a.m.endedAt);
    const stats: MyStatsResponse = {
      matches: mine.length,
      wins: mine.filter((x) => x.me.rank === 1).length,
      recent: mine.slice(0, 5).map(({ m, me }) => ({
        matchId: m.id,
        gameId: m.gameId,
        roomCode: m.roomCode,
        endedAt: m.endedAt,
        totalRounds: m.totalRounds,
        durationSeconds: m.durationSeconds,
        rank: me.rank,
        score: me.score,
        pointsDelta: me.pointsDelta,
        playerCount: m.players.length,
      })),
    };
    return stats;
  });

  app.get('/api/games', async (req) => {
    const u = auth.authenticate(bearer(req));
    const list = Object.values(GAME_PLUGINS).map((p) => ({
      gameId: p.meta.id,
      minPlayers: p.meta.minPlayers,
      maxPlayers: p.meta.maxPlayers,
      configOptions: p.meta.configOptions,
    }));
    return catalog.gameCatalog(list, u?.userId ?? null, entitlement);
  });

  app.post('/api/rooms', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const body = (req.body ?? {}) as CreateRoomRequest;
    const res = rooms.createRoom({ userId: u.userId, nickname: u.nickname, avatar: u.avatar ?? '' }, body.gameId, body.config);
    if (!res.ok) return failReply(reply, res.code);
    return res.value;
  });

  app.get('/api/rooms/:code', async (req, reply) => {
    const { code } = req.params as { code: string };
    const room = rooms.getRoom(code);
    if (!room) return failReply(reply, 'ROOM_NOT_FOUND');
    return rooms.summary(room);
  });

  // ---- 主题（ThemePack v3）：一个主题覆盖其支持的所有游戏 ----
  app.get('/api/themes', async (req) => {
    const u = auth.authenticate(bearer(req));
    return { themes: catalog.themeInfos(u?.userId ?? null, entitlement) };
  });

  app.get('/api/themes/mine', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const themes = catalog.themeInfos(u.userId, entitlement).filter((t) => t.owned);
    return { themes, equippedTheme: entitlement.effectiveThemeId(u.userId), points: u.points };
  });

  app.put('/api/me/equipped-theme', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const body = (req.body ?? {}) as { themeId?: string };
    if (!body.themeId) return failReply(reply, 'BAD_REQUEST');
    const res = entitlement.equip(u.userId, body.themeId);
    if (!res.ok) return failReply(reply, res.code);
    return { equippedTheme: entitlement.effectiveThemeId(u.userId) };
  });

  app.post('/api/themes/:themeId/unlock', async (req, reply) => {
    const u = auth.authenticate(bearer(req));
    if (!u) return failReply(reply, 'UNAUTHORIZED');
    const { themeId } = req.params as { themeId: string };
    const res = entitlement.unlock(u.userId, themeId);
    if (!res.ok) return failReply(reply, res.code);
    return { ok: true, points: store.getUser(u.userId)!.points, equippedTheme: entitlement.effectiveThemeId(u.userId) };
  });

  // 运行时合成清单：主题级 tokens/品牌 + 该游戏的 pack（术语/日志/资产/扩展色）
  app.get('/api/themes/:themeId/manifest', async (req, reply) => {
    const { themeId } = req.params as { themeId: string };
    const gameId = (req.query as { gameId?: string }).gameId;
    if (!/^[A-Za-z0-9._-]+$/.test(themeId)) return failReply(reply, 'BAD_REQUEST');
    if (!gameId) return failReply(reply, 'BAD_REQUEST');
    const manifest = catalog.composedManifest(themeId, gameId);
    if (!manifest) return failReply(reply, 'SKIN_NOT_FOUND');
    reply.header('Cache-Control', 'public, max-age=60');
    return manifest;
  });

  // ---- 主题内联包：把一套主题的 SVG 矢量资源打包成单个 JSON，前端一次请求后转 blob URL ----
  // 目的：慢速网络（内网穿透 / 移动网络）下避免几十个小文件逐个请求导致卡面长时间空白
  app.get('/api/themes/:themeId/bundle', async (req, reply) => {
    const { themeId } = req.params as { themeId: string };
    const gameId = (req.query as { gameId?: string }).gameId ?? '';
    if (!/^[A-Za-z0-9._-]+$/.test(themeId)) return failReply(reply, 'BAD_REQUEST');
    const dir = path.join(cfg.themesDir, themeId);
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) return failReply(reply, 'SKIN_NOT_FOUND');
    if (gameId && !catalog.supportsGame(themeId, gameId)) return failReply(reply, 'SKIN_NOT_FOUND');

    const cacheKey = gameId ? `${themeId}:${gameId}` : themeId;
    const now = Date.now();
    let entry = bundleCache.get(cacheKey);
    if (!entry || now - entry.at > 60_000) {
      const files: Record<string, { type: string; text: string }> = {};
      const wantPrefix = gameId ? `assets/${gameId}/` : null;
      const walk = (d: string, prefix: string) => {
        for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
          const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
          const abs = path.join(d, ent.name);
          if (ent.isDirectory()) {
            walk(abs, rel);
            continue;
          }
          const ext = path.extname(ent.name).toLowerCase();
          if (ext !== '.svg') continue; // 位图等二进制资源仍走静态 URL
          if (wantPrefix && !rel.startsWith(wantPrefix)) continue;
          if (fs.statSync(abs).size > 1024 * 1024) continue;
          files[rel] = { type: 'image/svg+xml', text: fs.readFileSync(abs, 'utf8') };
        }
      };
      walk(dir, '');
      const json = JSON.stringify({ skinId: themeId, files });
      entry = { at: now, json, gz: zlib.gzipSync(Buffer.from(json), { level: 6 }) };
      bundleCache.set(cacheKey, entry);
    }

    reply.header('Cache-Control', 'public, max-age=300');
    reply.type('application/json; charset=utf-8');
    if (acceptsGzip(req)) {
      reply.header('Content-Encoding', 'gzip');
      reply.header('Vary', 'Accept-Encoding');
      return reply.send(entry.gz);
    }
    return reply.send(entry.json);
  });

  // ---- 前端静态资源（vite build 产物；开发期由 vite dev server 提供） ----
  const indexFile = path.join(cfg.webDistDir, 'index.html');
  const sendStaticFile = (reply: FastifyReply, req: FastifyRequest, file: string, cacheControl: string) => {
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] ?? 'application/octet-stream';
    const raw = fs.readFileSync(file);
    const stat = fs.statSync(file);
    reply.header('Cache-Control', cacheControl);
    reply.type(type);
    if (COMPRESSIBLE_EXT.has(ext) && raw.length > 1024 && acceptsGzip(req)) {
      const gz = gzipFor(file, stat.mtimeMs, stat.size, raw);
      reply.header('Content-Encoding', 'gzip');
      reply.header('Vary', 'Accept-Encoding');
      return reply.send(gz);
    }
    return reply.send(raw);
  };
  app.setNotFoundHandler((req, reply) => {
    const url = req.url.split('?')[0];
    if (req.method !== 'GET' || url.startsWith('/api') || url.startsWith('/themes/')) {
      return reply.code(404).send({ code: 'NOT_FOUND' });
    }
    if (!fs.existsSync(indexFile)) {
      return reply.code(404).type('text/plain; charset=utf-8').send('Web 端尚未构建：请先运行 npm run build，或使用 npm run dev:web 开发模式。');
    }
    const rel = decodeURIComponent(url).replace(/^\/+/, '');
    const file = path.normalize(path.join(cfg.webDistDir, rel));
    if (rel && file.startsWith(cfg.webDistDir) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      // 带内容哈希的构建产物可长期强缓存；其余文件每次协商
      const cc = rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
      return sendStaticFile(reply, req, file, cc);
    }
    return sendStaticFile(reply, req, indexFile, 'no-cache');
  });

  // ---- WebSocket 网关 ----
  const wss = new WebSocketServer({ noServer: true });
  app.server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws: WebSocket) => {
    let joined: { roomCode: string; userId: string } | null = null;
    (ws as WebSocket & { isAlive: boolean }).isAlive = true;
    ws.on('pong', () => ((ws as WebSocket & { isAlive: boolean }).isAlive = true));

    const replyError = (code: string, actionId?: string) => {
      if (actionId) send(ws, { type: 'game:action_rejected', actionId, errorCode: code });
      else send(ws, { type: 'error', code });
    };

    ws.on('message', (raw) => {
      let msg: unknown;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return send(ws, { type: 'error', code: 'BAD_REQUEST' });
      }
      if (!isClientEvent(msg)) return send(ws, { type: 'error', code: 'BAD_REQUEST' });
      const ev = msg as ClientEvent;
      if (ev.type === 'ping') return send(ws, { type: 'pong', ts: Date.now() });

      if (ev.type === 'room:join') {
        if (joined) rooms.handleDisconnect(ws, joined.roomCode, joined.userId);
        const res = rooms.handleJoin(ws, String(ev.roomCode ?? ''), String(ev.token ?? ''));
        if (!res.ok) {
          joined = null;
          return replyError(res.code);
        }
        joined = { roomCode: res.value.room.code, userId: res.value.member.userId };
        return;
      }

      if (!joined) return replyError('UNAUTHORIZED');
      const room = rooms.getRoom(joined.roomCode);
      if (!room) return replyError('ROOM_NOT_FOUND');
      const userId = joined.userId;

      switch (ev.type) {
        case 'room:ready': {
          const r = rooms.setReady(room, userId, !!ev.ready);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:add_bot': {
          const r = rooms.addBot(room, userId);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:remove_bot': {
          const r = rooms.removeBot(room, userId, String(ev.userId ?? ''));
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:update_config': {
          const r = rooms.updateConfig(room, userId, ev.config);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:start': {
          const r = rooms.startGame(room, userId);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:restart': {
          const r = rooms.restart(room, userId);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'game:action': {
          const r = rooms.submitAction(room, userId, Number(ev.stateVersion), String(ev.actionId ?? ''), ev.action);
          if (!r.ok) replyError(r.code, String(ev.actionId ?? ''));
          break;
        }
        case 'game:toggle_auto': {
          const r = rooms.setAuto(room, userId, !!ev.enabled);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'chat:send': {
          const r = rooms.chatSend(room, userId, ev.content);
          if (!r.ok) replyError(r.code);
          break;
        }
        case 'room:leave': {
          rooms.handleLeave(userId, joined.roomCode);
          joined = null;
          try {
            ws.close(1000, 'left');
          } catch {
            /* ignore */
          }
          break;
        }
        default:
          replyError('BAD_REQUEST');
      }
    });

    ws.on('close', () => {
      if (joined) rooms.handleDisconnect(ws, joined.roomCode, joined.userId);
    });
    ws.on('error', () => {
      /* close 事件会随后触发 */
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const w = ws as WebSocket & { isAlive: boolean };
      if (!w.isAlive) {
        w.terminate();
        continue;
      }
      w.isAlive = false;
      try {
        w.ping();
      } catch {
        /* ignore */
      }
    }
  }, defaultConfig.heartbeatMs);
  heartbeat.unref?.();

  return {
    app,
    store,
    auth,
    catalog,
    entitlement,
    rooms,
    config: cfg,
    async close() {
      clearInterval(heartbeat);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      await app.close();
      store.saveNow();
    },
  };
}

export type { SupportedGameId };
