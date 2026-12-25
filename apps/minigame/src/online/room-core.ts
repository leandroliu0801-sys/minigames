/**
 * S7 · 房间联机内核（纯逻辑，无 wx / 无数据库依赖）
 *
 * 一份代码三处用：
 *   1) 云函数 `cloudfunctions/game`（构建期 esbuild 打包为 cloudfunctions/game/room-core.js，Node 环境 + 云数据库 store）；
 *   2) 预览壳 mock 云（同一份打包为浏览器脚本，localStorage store，用于双端自动验收）；
 *   3) vitest 单测（MemoryStore，直接验证建房/加入/准备/开始/操作/同步/托管/恢复/隐藏信息隔离）。
 *
 * 服务端权威：客户端只提交 action，校验回合归属 → 内核 applyAction → 落库；
 * 对外永远只返回「该 openid 自己的 playerView + 公开事件」，绝不返回完整 state（牌堆顺序 / 对手预留暗牌等）。
 *
 * 断线与超时托管：
 *   - 每次 sync / move 刷新成员 lastSeenAt（节流落库）；
 *   - 当前行动者若为机器人 / 已离开 / 超过 offlineGraceMs(15s) 未活跃 / 超过本回合截止时间 → 服务端用 pickBotAction 代走一步，
 *     并继续代走直到轮到在线的人类玩家或终局（每次 tick 最多 80 步防止死循环）。
 */
import { gemsCorePlugin } from '@boardgame/gems-core';
import { gizmosCorePlugin } from '@boardgame/gizmos-core';
import { gridCorePlugin } from '@boardgame/grid-core';
import { habitatCorePlugin } from '@boardgame/habitat-core';
import { islandCorePlugin } from '@boardgame/island-core';
import { roomSig } from './room-sync.ts';

// 云函数运行时为 Nodejs16.13（没有全局 structuredClone），内核/托管/机器人都会 clone 状态：
// 在模块加载时就补齐一个纯 JSON 深拷贝的 polyfill（仅当运行时缺失时生效）。
{
  const g: any = typeof globalThis !== 'undefined' ? globalThis : Function('return this')();
  if (typeof g.structuredClone !== 'function') {
    g.structuredClone = (value: any) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
  }
}

/** 当前云函数已注册的玩法内核（S8+ 新增玩法时在此加一行） */
export const ROOM_GAME_PLUGINS: Record<string, any> = {
  gems_core: gemsCorePlugin,
  gizmos_core: gizmosCorePlugin,
  grid_core: gridCorePlugin,
  habitat_core: habitatCorePlugin,
  island_core: islandCorePlugin,
};

export const OFFLINE_GRACE_MS = 15000;

/**
 * 在线心跳（lastSeenAt）落库节流：两次落库至少间隔 4 秒（配合 2.5 秒轮询，约每 5 秒落一次）。
 * sync 每次都会刷新内存里的 lastSeenAt，若每次都写库，多人在线时同一房间文档会被频繁整篇覆盖
 * （乐观锁冲突 → 重试 → 变慢 / BUSY）。4 秒节流 + 15 秒离线宽限：既保证其他玩家及时看到在线状态，
 * 也留足余量（即使单次 sync 超时重试一次，也不会被误判离线交给托管）。
 */
export const PRESENCE_SAVE_MS = 4000;

export type RoomStatus = 'waiting' | 'playing' | 'ended';

export type RoomMemberDoc = {
  seat: number;
  /** 席位玩家 id：p1..p4（与内核 state.players[].id 一致） */
  pid: string;
  openid: string | null;
  isBot: boolean;
  nickname: string;
  avatar: string;
  ready: boolean;
  host: boolean;
  lastSeenAt: number;
  joinedAt: number;
  /** 主动离开（对局中）→ 视为离线，轮到其回合立即托管 */
  left?: boolean;
};

export type RoomDoc = {
  _id: string;
  code: string;
  gameId: string;
  status: RoomStatus;
  hostOpenid: string;
  config: Record<string, any>;
  seed: string;
  members: RoomMemberDoc[];
  memberOpenids: string[];
  /** 完整对局状态（仅服务端持有，绝不下发） */
  state: any | null;
  events: any[];
  seq: number;
  stateVersion: number;
  startedAt: number;
  endedAt: number;
  turnStartedAt: number;
  turnDeadline: number;
  rankings: any[] | null;
  version: number;
  createdAt: number;
  updatedAt: number;
  /** 局内聊天（最近若干条，服务端转发；不含任何隐藏对局信息） */
  chat?: RoomChatMsg[];
};

export type RoomChatMsg = {
  id: number;
  pid: string;
  nickname: string;
  text: string;
  ts: number;
};

export type PublicMember = {
  seat: number;
  pid: string;
  nickname: string;
  avatar: string;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  isSelf: boolean;
  online: boolean;
  left: boolean;
};

/** 下发给单个客户端的房间快照（不含任何隐藏信息） */
export type PublicRoom = {
  code: string;
  gameId: string;
  status: RoomStatus;
  config: Record<string, any>;
  members: PublicMember[];
  selfPid: string | null;
  isHost: boolean;
  canStart: boolean;
  minPlayers: number;
  maxPlayers: number;
  stateVersion: number;
  seq: number;
  /** 房间文档修订号（每次写库 +1；客户端用于丢弃乱序到达的旧快照） */
  roomRev?: number;
  serverNow: number;
  startedAt: number;
  endedAt: number;
  turnStartedAt: number;
  turnDeadline: number;
  ended: boolean;
  rankings: any[] | null;
  /** 自己的玩家视图（仅自己可见的信息） */
  view: any | null;
  /** 公开事件（对局记录 / 播报）；增量下发时仅含 eventsBaseSeq 之后的新事件 */
  events: any[];
  /** true 表示 events 是增量（只含 seq > eventsBaseSeq 的事件），客户端需与本地历史按 seq 合并 */
  eventsDelta?: boolean;
  /** 增量事件的起始基准：events 中的事件 seq 均大于该值；0 表示完整历史 */
  eventsBaseSeq?: number;
  /** 当前自己的合法操作（服务端按完整 state 计算，只下发自己的） */
  actions: any[];
  configOptions: Record<string, any>;
  /** 局内聊天记录（最近 30 条，所有成员可见） */
  chat: RoomChatMsg[];
};

export type RoomStore = {
  getRoom(code: string): Promise<RoomDoc | null>;
  createRoom(doc: RoomDoc): Promise<boolean>;
  /** 乐观锁保存：仅当存储中的 version === expectedVersion 时成功（写入 doc.version = expected+1） */
  saveRoom(doc: RoomDoc, expectedVersion: number): Promise<boolean>;
  deleteRoom(code: string): Promise<void>;
  getUserRoom(openid: string): Promise<string | null>;
  setUserRoom(openid: string, code: string | null): Promise<void>;
};

export type CallerProfile = { nickname?: string; avatar?: string };

export type RoomEngineDeps = {
  store: RoomStore;
  now?: () => number;
  genCode?: () => string;
  genSeed?: () => string;
  random?: () => number;
  offlineGraceMs?: number;
  games?: Record<string, any>;
};

export type RoomEngine = {
  handle(action: string, openid: string, payload?: any, profile?: CallerProfile): Promise<any>;
};

const AVATAR_CHOICES = [
  'fox', 'cat', 'panda', 'frog', 'tiger', 'rabbit',
  'koala', 'penguin', 'octopus', 'unicorn', 'whale', 'lion',
];

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

function sanitizeText(raw: any, max: number): string {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/[\u0000-\u001f<>]/g, '').trim()).slice(0, max).join('');
}

function cleanCode(raw: any): string {
  const s = String(raw == null ? '' : raw).trim();
  return /^\d{6}$/.test(s) ? s : '';
}

function normalizeAvatar(raw: any, fallback: string): string {
  if (typeof raw === 'string' && AVATAR_CHOICES.indexOf(raw) >= 0) return raw;
  return fallback;
}

/** 房间配置：只接受内核 meta.configOptions 里声明的字段与取值，缺省回退 defaultConfig */
export function normalizeRoomConfig(G: any, raw: any, base?: any): Record<string, any> {
  const meta = (G && G.meta) || {};
  const defaults = { ...((meta && meta.defaultConfig) || {}) };
  const options = (meta && meta.configOptions) || {};
  const out: Record<string, any> = { ...defaults, ...(base || {}) };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(options)) {
      const allowed = options[key];
      const val = raw[key];
      if (Array.isArray(allowed) && allowed.indexOf(val) >= 0) out[key] = val;
    }
    // S9：多字段配置（如 grid 在玩区域：{ modeKey: 'auto'|'manual', optionKey: string[], items, countByPlayers }）
    // mode 只接受 auto / manual；option 只接受 items 内去重升序子集（数量与连通性由内核 setup 校验，非法回退随机）
    const rs = options.regionSelection;
    if (rs && typeof rs === 'object') {
      const modeKey = typeof rs.modeKey === 'string' && rs.modeKey ? rs.modeKey : '';
      const optionKey = typeof rs.optionKey === 'string' && rs.optionKey ? rs.optionKey : '';
      const items: string[] = Array.isArray(rs.items) ? rs.items.map(String) : [];
      if (modeKey && raw[modeKey] !== undefined) {
        const mv = raw[modeKey];
        if (mv === 'auto' || mv === 'manual') out[modeKey] = mv;
      }
      if (optionKey && raw[optionKey] !== undefined) {
        const arr = Array.isArray(raw[optionKey]) ? raw[optionKey] : [];
        const picked: string[] = [];
        for (const r of arr) {
          const s = String(r);
          if (items.indexOf(s) >= 0 && picked.indexOf(s) < 0) picked.push(s);
        }
        picked.sort((a, b) => items.indexOf(a) - items.indexOf(b));
        out[optionKey] = picked.slice(0, 8);
      }
      if (modeKey && optionKey && out[modeKey] === 'auto') out[optionKey] = [];
    }
  }
  return out;
}

export function createRoomEngine(deps: RoomEngineDeps): RoomEngine {
  const store = deps.store;
  const now = deps.now || (() => Date.now());
  const games = deps.games || ROOM_GAME_PLUGINS;
  const graceMs = typeof deps.offlineGraceMs === 'number' ? deps.offlineGraceMs : OFFLINE_GRACE_MS;
  const random = deps.random || (() => Math.random());
  const genCode = deps.genCode || (() => String(100000 + Math.floor(random() * 900000)));
  const genSeed = deps.genSeed || (() => `room-${now()}-${Math.floor(random() * 1e9).toString(36)}`);

  const deny = (error: string, extra?: any) => ({ ok: false, error, ...(extra || {}) });

  function timeoutMs(doc: RoomDoc): number {
    const sec = Number(doc.config && doc.config.turnTimeoutSeconds);
    return (sec > 0 ? sec : 120) * 1000;
  }

  function renumber(members: RoomMemberDoc[]): void {
    members.sort((a, b) => a.seat - b.seat);
    members.forEach((m, i) => {
      m.seat = i;
      m.pid = `p${i + 1}`;
    });
  }

  function buildPublicRoom(doc: RoomDoc, openid: string, t: number, sinceSeq?: number): PublicRoom {
    const G = games[doc.gameId] || {};
    const meta = G.meta || {};
    const me = doc.members.find((m) => !m.isBot && m.openid === openid) || null;
    const selfPid = me ? me.pid : null;
    let view: any = null;
    let actions: any[] = [];
    if (doc.state && me && doc.status !== 'waiting') {
      view = G.getPlayerView(doc.state, me.pid);
      if (doc.status === 'playing') actions = G.getValidActions(doc.state, me.pid) || [];
    }
    // 事件增量：客户端带上自己已拿到的最大事件序号（sinceSeq），只回它还没见过的新事件
    // （4 人整局事件可达 60KB+，每次 sync/move 都全量回传会拖慢网络、解析与重绘）
    const totalEvents: any[] = doc.state ? doc.events : [];
    let events: any[] = totalEvents;
    let delta: { eventsDelta: boolean; eventsBaseSeq: number } | null = null;
    if (doc.state && typeof sinceSeq === 'number' && sinceSeq >= 0 && sinceSeq <= doc.seq) {
      events = totalEvents.filter((e) => e && e.seq > sinceSeq);
      delta = { eventsDelta: true, eventsBaseSeq: sinceSeq };
    }
    const members: PublicMember[] = doc.members
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({
        seat: m.seat,
        pid: m.pid,
        nickname: m.nickname,
        avatar: m.avatar,
        isBot: !!m.isBot,
        isHost: !!m.host,
        ready: !!m.ready,
        isSelf: !!me && m.seat === me.seat,
        online: m.isBot ? true : !m.left && t - (m.lastSeenAt || 0) <= graceMs,
        left: !!m.left,
      }));
    const minPlayers = typeof meta.minPlayers === 'number' ? meta.minPlayers : 2;
    const maxPlayers = typeof meta.maxPlayers === 'number' ? meta.maxPlayers : 4;
    const canStart =
      doc.status === 'waiting' &&
      doc.members.length >= minPlayers &&
      doc.members.every((m) => m.isBot || m.host || m.ready);
    return {
      code: doc.code,
      gameId: doc.gameId,
      status: doc.status,
      config: { ...doc.config },
      members,
      selfPid,
      isHost: !!me && !!me.host,
      canStart,
      minPlayers,
      maxPlayers,
      stateVersion: doc.stateVersion,
      seq: doc.seq,
      roomRev: doc.version,
      serverNow: t,
      startedAt: doc.startedAt,
      endedAt: doc.endedAt,
      turnStartedAt: doc.turnStartedAt,
      turnDeadline: doc.status === 'playing' ? doc.turnDeadline : 0,
      ended: doc.status === 'ended',
      rankings: doc.status === 'ended' ? doc.rankings : null,
      view,
      events,
      ...(delta || {}),
      actions,
      configOptions: { ...(meta.configOptions || {}) },
      chat: Array.isArray(doc.chat) ? doc.chat.slice(-30) : [],
    };
  }

  function currentPid(G: any, doc: RoomDoc): string | null {
    try {
      const info = G.getTurnInfo(doc.state);
      const ids = (info && info.activePlayerIds) || [];
      return ids.length ? ids[0] : null;
    } catch {
      return null;
    }
  }

  function recordResult(doc: RoomDoc, G: any, res: any, t: number): void {
    doc.state = res.nextState;
    for (const ev of res.events || []) {
      const seq = doc.seq + 1;
      doc.seq = seq;
      doc.events.push({ id: `e${seq}`, seq, createdAt: t, event: ev });
    }
    doc.stateVersion += 1;
    let end: any = null;
    try {
      end = G.checkGameEnd(doc.state);
    } catch {
      end = null;
    }
    if (end && end.ended) {
      doc.status = 'ended';
      doc.endedAt = t;
      doc.rankings = (end.rankings || []).slice();
      doc.turnDeadline = 0;
    }
  }

  /** 代走一步：pickBotAction，失败/被拒时回退 getValidActions 第一项合法操作 */
  function autoStep(doc: RoomDoc, G: any, pid: string, t: number): boolean {
    let res: any = null;
    try {
      const action = G.pickBotAction(doc.state, pid);
      res = G.applyAction(doc.state, pid, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = G.getValidActions(doc.state, pid) || [];
      for (const d of valid) {
        const r2 = G.applyAction(doc.state, pid, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    recordResult(doc, G, res, t);
    doc.turnStartedAt = t;
    doc.turnDeadline = doc.status === 'playing' ? t + timeoutMs(doc) : 0;
    return true;
  }

  /** 托管推进：机器人 / 离线（离开或超过宽限）/ 超时未行动的当前玩家由服务端代走，直到轮到在线人类或终局 */
  function tick(doc: RoomDoc, t: number): boolean {
    if (doc.status !== 'playing' || !doc.state) return false;
    const G = games[doc.gameId];
    if (!G) return false;
    let changed = false;
    for (let guard = 0; guard < 80; guard++) {
      if (doc.status !== 'playing') break;
      const pid = currentPid(G, doc);
      if (!pid) break;
      const m = doc.members.find((x) => x.pid === pid);
      if (!m) break;
      if (m.isBot) {
        if (!autoStep(doc, G, pid, t)) break;
        changed = true;
        continue;
      }
      const offline = m.left === true || t - (m.lastSeenAt || 0) > graceMs;
      const timedOut = t > doc.turnDeadline;
      if (!offline && !timedOut) break;
      if (!autoStep(doc, G, pid, t)) break;
      changed = true;
    }
    return changed;
  }

  type MutateResult = { save: boolean; response: any; remove?: boolean };

  /** 乐观锁读-改-写；冲突自动重试（最多 12 次，带短暂随机退避避免多方同时重试形成活锁） */
  async function mutate(code: string, fn: (doc: RoomDoc, t: number) => MutateResult): Promise<{ response: any; doc: RoomDoc | null }> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const doc = await store.getRoom(code);
      if (!doc) return { response: deny('ROOM_NOT_FOUND'), doc: null };
      const draft: RoomDoc = clone(doc);
      const t = now();
      const res = fn(draft, t);
      if (res.remove) {
        await store.deleteRoom(code);
        return { response: res.response, doc: null };
      }
      if (!res.save) return { response: res.response, doc: draft };
      draft.version = doc.version + 1;
      draft.updatedAt = t;
      // 回调里 buildPublicRoom 拿到的还是写入前的修订号，这里同步成写入后的新修订号
      if (res.response && res.response.room) res.response.room.roomRev = draft.version;
      const ok = await store.saveRoom(draft, doc.version);
      if (ok) return { response: res.response, doc: draft };
      // 并发写冲突：让出 15~45ms 再重读重试
      await new Promise<void>((resolve) => setTimeout(resolve, 15 + Math.floor(random() * 30)));
    }
    return { response: deny('BUSY'), doc: null };
  }

  async function leaveInternal(code: string, openid: string): Promise<any> {
    let removedSelf = false;
    const { response } = await mutate(code, (doc, t) => {
      const mi = doc.members.findIndex((m) => !m.isBot && m.openid === openid);
      if (mi < 0) return { save: false, response: { ok: true } };
      removedSelf = true;
      const m = doc.members[mi];
      if (doc.status === 'waiting') {
        doc.members.splice(mi, 1);
        doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid as string);
        const humans = doc.members.filter((x) => !x.isBot);
        if (humans.length === 0) return { save: false, response: { ok: true }, remove: true };
        if (m.host) {
          const nh = humans[0];
          nh.host = true;
          nh.ready = true;
          doc.hostOpenid = nh.openid as string;
        }
        renumber(doc.members);
        return { save: true, response: { ok: true } };
      }
      if (doc.status === 'ended') {
        doc.members.splice(mi, 1);
        doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid as string);
        const humans = doc.members.filter((x) => !x.isBot);
        if (humans.length === 0) return { save: false, response: { ok: true }, remove: true };
        if (m.host) {
          const nh = humans[0];
          nh.host = true;
          doc.hostOpenid = nh.openid as string;
        }
        renumber(doc.members);
        return { save: true, response: { ok: true } };
      }
      // playing：保留席位（对局继续进行），标记离开 → 轮到其回合立即托管
      m.left = true;
      m.lastSeenAt = 0;
      let dirty = true;
      if (doc.hostOpenid === openid) {
        const nh = doc.members.find((x) => !x.isBot && x.openid !== openid && !x.left);
        if (nh) {
          nh.host = true;
          doc.hostOpenid = nh.openid as string;
        }
      }
      if (tick(doc, t)) dirty = true;
      return { save: dirty, response: { ok: true } };
    });
    if (removedSelf) {
      const cur = await store.getUserRoom(openid);
      if (cur === code) await store.setUserRoom(openid, null);
    }
    return response;
  }

  async function doSync(code: string, openid: string, data?: any): Promise<any> {
    const sinceSeq = data && typeof data.sinceSeq === 'number' ? data.sinceSeq : undefined;
    const clientSig = data && typeof data.sig === 'string' ? data.sig : '';
    const { response } = await mutate(code, (doc, t) => {
      const m = doc.members.find((x) => !x.isBot && x.openid === openid);
      if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
      const before = m.lastSeenAt || 0;
      m.lastSeenAt = t;
      let dirty = t - before > PRESENCE_SAVE_MS;
      if (m.left) {
        m.left = false;
        dirty = true;
      }
      const ticked = tick(doc, t);
      if (ticked) dirty = true;
      const room = buildPublicRoom(doc, openid, t, sinceSeq);
      // 轻量同步：界面相关字段与客户端本地完全一致时，只回一个极小的 unchanged 包（不回 view / actions / events / chat）
      if (clientSig && clientSig === roomSig(room)) {
        return {
          save: dirty,
          response: { ok: true, unchanged: true, serverNow: t, seq: doc.seq, stateVersion: doc.stateVersion },
        };
      }
      return { save: dirty, response: { ok: true, room } };
    });
    return response;
  }

  async function handle(action: string, openid: string, payload: any = {}, profile: CallerProfile = {}): Promise<any> {
    if (!openid) return deny('NO_OPENID');
    const data = payload || {};
    const code0 = cleanCode(data.code);

    switch (action) {
      case 'createRoom': {
        const gameId = String(data.gameId || '');
        const G = games[gameId];
        if (!G) return deny('UNKNOWN_GAME');
        const config = normalizeRoomConfig(G, data.config);
        const prev = await store.getUserRoom(openid);
        if (prev) await leaveInternal(prev, openid).catch(() => undefined);
        const nickname = sanitizeText(profile.nickname, 12) || '玩家';
        const avatar = normalizeAvatar(profile.avatar, '');
        for (let attempt = 0; attempt < 25; attempt++) {
          const code = genCode();
          if (!code || !/^\d{6}$/.test(code)) continue;
          // 直接以「新增」抢占房号：createRoom 在房号已存在时返回 false（省掉一次先查再写的库往返）
          const t = now();
          const doc: RoomDoc = {
            _id: code,
            code,
            gameId,
            status: 'waiting',
            hostOpenid: openid,
            config,
            seed: '',
            members: [
              {
                seat: 0,
                pid: 'p1',
                openid,
                isBot: false,
                nickname,
                avatar,
                ready: true,
                host: true,
                lastSeenAt: t,
                joinedAt: t,
              },
            ],
            memberOpenids: [openid],
            state: null,
            events: [],
            seq: 0,
            stateVersion: 0,
            startedAt: 0,
            endedAt: 0,
            turnStartedAt: 0,
            turnDeadline: 0,
            rankings: null,
            version: 0,
            createdAt: t,
            updatedAt: t,
          };
          const ok = await store.createRoom(doc);
          if (!ok) continue;
          await store.setUserRoom(openid, code);
          const view = clone(doc);
          return { ok: true, room: buildPublicRoom(view, openid, t) };
        }
        return deny('CODE_EXHAUSTED');
      }

      case 'joinRoom': {
        if (!code0) return deny('BAD_CODE');
        const prev = await store.getUserRoom(openid);
        const nickname = sanitizeText(profile.nickname, 12) || '玩家';
        const avatar = normalizeAvatar(profile.avatar, '');
        const { response } = await mutate(code0, (doc, t) => {
          const existing = doc.members.find((m) => !m.isBot && m.openid === openid);
          if (existing) {
            let dirty = false;
            if (existing.left) {
              existing.left = false;
              dirty = true;
            }
            existing.lastSeenAt = t;
            if (doc.status === 'playing' && tick(doc, t)) dirty = true;
            if (doc.status === 'playing' && dirty) dirty = true;
            return { save: dirty, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
          }
          if (doc.status === 'ended') return { save: false, response: deny('ROOM_ENDED') };
          if (doc.status === 'playing') return { save: false, response: deny('ROOM_STARTED') };
          const G = games[doc.gameId];
          if (!G) return { save: false, response: deny('UNKNOWN_GAME') };
          const maxPlayers = (G.meta && G.meta.maxPlayers) || 4;
          if (doc.members.length >= maxPlayers) return { save: false, response: deny('ROOM_FULL') };
          const seat = doc.members.length;
          doc.members.push({
            seat,
            pid: `p${seat + 1}`,
            openid,
            isBot: false,
            nickname,
            avatar,
            ready: false,
            host: false,
            lastSeenAt: t,
            joinedAt: t,
          });
          renumber(doc.members);
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid as string);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        if (response && response.ok) {
          if (prev && prev !== code0) await leaveInternal(prev, openid).catch(() => undefined);
          await store.setUserRoom(openid, code0);
        }
        return response;
      }

      case 'leaveRoom': {
        if (!code0) return deny('BAD_CODE');
        return leaveInternal(code0, openid);
      }

      case 'readyRoom': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (doc.status === 'ended') return { save: false, response: deny('ROOM_ENDED') };
          if (doc.status !== 'waiting') return { save: false, response: deny('ROOM_STARTED') };
          m.lastSeenAt = t;
          if (m.host) m.ready = true;
          else m.ready = data.ready === undefined ? !m.ready : !!data.ready;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'updateRoomConfig': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (!m.host) return { save: false, response: deny('NOT_HOST') };
          if (doc.status !== 'waiting') return { save: false, response: deny(doc.status === 'ended' ? 'ROOM_ENDED' : 'ROOM_STARTED') };
          const G = games[doc.gameId];
          doc.config = normalizeRoomConfig(G, data.config, doc.config);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'addBot': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (!m.host) return { save: false, response: deny('NOT_HOST') };
          if (doc.status !== 'waiting') return { save: false, response: deny(doc.status === 'ended' ? 'ROOM_ENDED' : 'ROOM_STARTED') };
          const G = games[doc.gameId];
          const maxPlayers = (G && G.meta && G.meta.maxPlayers) || 4;
          if (doc.members.length >= maxPlayers) return { save: false, response: deny('ROOM_FULL') };
          const botCount = doc.members.filter((x) => x.isBot).length;
          const seat = doc.members.length;
          const name = sanitizeText(data.name, 12) || `机器人${botCount + 1}`;
          const avatar = normalizeAvatar(data.avatar, AVATAR_CHOICES[Math.floor(random() * AVATAR_CHOICES.length)]);
          doc.members.push({
            seat,
            pid: `p${seat + 1}`,
            openid: null,
            isBot: true,
            nickname: name,
            avatar,
            ready: true,
            host: false,
            lastSeenAt: 0,
            joinedAt: t,
          });
          renumber(doc.members);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'removeBot': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (!m.host) return { save: false, response: deny('NOT_HOST') };
          if (doc.status !== 'waiting') return { save: false, response: deny(doc.status === 'ended' ? 'ROOM_ENDED' : 'ROOM_STARTED') };
          const pid = String(data.pid || '');
          const mi = doc.members.findIndex((x) => x.isBot && x.pid === pid);
          if (mi < 0) return { save: false, response: deny('BOT_NOT_FOUND') };
          doc.members.splice(mi, 1);
          renumber(doc.members);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'startRoom': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (!m.host) return { save: false, response: deny('NOT_HOST') };
          if (doc.status === 'ended') return { save: false, response: deny('ROOM_ENDED') };
          if (doc.status !== 'waiting') return { save: false, response: deny('ROOM_STARTED') };
          const G = games[doc.gameId];
          if (!G) return { save: false, response: deny('UNKNOWN_GAME') };
          const meta = G.meta || {};
          const minP = typeof meta.minPlayers === 'number' ? meta.minPlayers : 2;
          const maxP = typeof meta.maxPlayers === 'number' ? meta.maxPlayers : 4;
          if (doc.members.length < minP) return { save: false, response: deny('NEED_MORE_PLAYERS') };
          if (doc.members.length > maxP) return { save: false, response: deny('ROOM_FULL') };
          if (!doc.members.every((x) => x.isBot || x.host || x.ready)) return { save: false, response: deny('NOT_ALL_READY') };
          renumber(doc.members);
          for (const x of doc.members) x.lastSeenAt = t;
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid as string);
          doc.seed = genSeed();
          const players = doc.members.map((x) => ({ id: x.pid, nickname: x.nickname, seat: x.seat }));
          doc.state = G.setup({ players, config: { ...doc.config }, rngSeed: doc.seed });
          doc.events = [];
          doc.seq = 0;
          doc.stateVersion += 1;
          doc.startedAt = t;
          doc.endedAt = 0;
          doc.rankings = null;
          doc.status = 'playing';
          doc.turnStartedAt = t;
          doc.turnDeadline = t + timeoutMs(doc);
          tick(doc, t);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'move': {
        if (!code0) return deny('BAD_CODE');
        const moveSinceSeq = data && typeof data.sinceSeq === 'number' ? data.sinceSeq : undefined;
        const { response } = await mutate(code0, (doc, t) => {
          const pub = () => buildPublicRoom(doc, openid, t, moveSinceSeq);
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          const before = m.lastSeenAt || 0;
          m.lastSeenAt = t;
          if (m.left) m.left = false;
          let dirty = t - before > PRESENCE_SAVE_MS;
          if (doc.status === 'ended') return { save: dirty, response: deny('GAME_OVER', { room: pub() }) };
          if (doc.status !== 'playing') return { save: dirty, response: deny('ROOM_NOT_STARTED', { room: pub() }) };
          const G = games[doc.gameId];
          if (!G) return { save: dirty, response: deny('UNKNOWN_GAME') };
          let pid = currentPid(G, doc);
          if (pid !== m.pid) {
            // 可能当前行动者已超时 / 离线：先让服务端托管推进，再看是否轮到自己
            if (tick(doc, t)) dirty = true;
            pid = currentPid(G, doc);
            if ((doc.status as RoomStatus) !== 'playing') {
              return { save: dirty, response: { ok: false, error: 'GAME_OVER', room: pub() } };
            }
            if (pid !== m.pid) {
              return { save: dirty, response: deny('NOT_YOUR_TURN', { room: pub() }) };
            }
          }
          // 云端入参顶层 action 固定为 'move'，游戏操作放在 gameAction（单测直调时兼容 data.action 为对象）
          const action =
            data && data.gameAction !== undefined
              ? data.gameAction
              : data && typeof data.action === 'object'
                ? data.action
                : null;
          if (!action || typeof action !== 'object') return { save: dirty, response: deny('INVALID_ACTION', { room: pub() }) };
          let res: any = null;
          try {
            res = G.applyAction(doc.state, m.pid, action);
          } catch {
            res = null;
          }
          if (!res || !res.valid || !res.nextState) {
            const errCode = (res && res.errorCode) || 'INVALID_ACTION';
            return { save: dirty, response: deny(errCode, { room: pub() }) };
          }
          recordResult(doc, G, res, t);
          if (doc.status === 'playing') {
            doc.turnStartedAt = t;
            doc.turnDeadline = t + timeoutMs(doc);
          }
          tick(doc, t);
          return { save: true, response: { ok: true, room: pub() } };
        });
        return response;
      }

      case 'sync': {
        if (!code0) return deny('BAD_CODE');
        return doSync(code0, openid, data);
      }

      case 'myRoom': {
        const code = await store.getUserRoom(openid);
        if (!code) return { ok: true, room: null };
        const r = await doSync(code, openid);
        if (r && r.ok) return { ok: true, room: r.room };
        await store.setUserRoom(openid, null);
        return { ok: true, room: null };
      }

      case 'chat': {
        if (!code0) return deny('BAD_CODE');
        const text = sanitizeText(data.text, 60);
        if (!text) return deny('EMPTY_CHAT');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (doc.status === 'ended') return { save: false, response: deny('ROOM_ENDED') };
          const list = Array.isArray(doc.chat) ? doc.chat : [];
          const nextId = list.length ? list[list.length - 1].id + 1 : 1;
          const item: RoomChatMsg = { id: nextId, pid: m.pid, nickname: m.nickname, text, ts: t };
          doc.chat = list.concat(item).slice(-40);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      case 'rematch': {
        if (!code0) return deny('BAD_CODE');
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny('NOT_IN_ROOM') };
          if (!m.host) return { save: false, response: deny('NOT_HOST') };
          if (doc.status !== 'ended') return { save: false, response: deny(doc.status === 'playing' ? 'ROOM_STARTED' : 'ROOM_NOT_ENDED') };
          // 回到等待页：清掉已离开的成员与对局数据，保留机器人，房主已就绪，其他人重新准备
          doc.members = doc.members.filter((x) => x.isBot || !x.left);
          renumber(doc.members);
          const host = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!host) return { save: false, response: deny('NOT_IN_ROOM') };
          for (const x of doc.members) {
            if (x.isBot) x.ready = true;
            else if (x.seat === host.seat) x.ready = true;
            else x.ready = false;
            if (!x.isBot) x.lastSeenAt = t;
          }
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid as string);
          doc.hostOpenid = host.openid as string;
          doc.status = 'waiting';
          doc.state = null;
          doc.events = [];
          doc.seq = 0;
          doc.stateVersion += 1;
          doc.seed = '';
          doc.startedAt = 0;
          doc.endedAt = 0;
          doc.turnStartedAt = 0;
          doc.turnDeadline = 0;
          doc.rankings = null;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }

      default:
        return deny('UNKNOWN_ACTION');
    }
  }

  return { handle };
}

/* ========================================================================== *
 * 内存 / JSON 存储（单测 + 预览壳 mock 云使用；云端使用 wx-server-sdk 的数据库实现）
 * ========================================================================== */

export type RoomStoreSnapshot = {
  rooms: Record<string, RoomDoc>;
  userRooms: Record<string, string>;
};

export function createMemoryStore(initial?: Partial<RoomStoreSnapshot>): RoomStore & { dump(): RoomStoreSnapshot } {
  const rooms: Record<string, RoomDoc> = clone((initial && initial.rooms) || {});
  const userRooms: Record<string, string> = { ...((initial && initial.userRooms) || {}) };
  return {
    async getRoom(code: string) {
      const d = rooms[code];
      return d ? clone(d) : null;
    },
    async createRoom(doc: RoomDoc) {
      if (rooms[doc.code]) return false;
      rooms[doc.code] = clone(doc);
      return true;
    },
    async saveRoom(doc: RoomDoc, expectedVersion: number) {
      const cur = rooms[doc.code];
      if (!cur || cur.version !== expectedVersion) return false;
      const next = clone(doc);
      next.version = expectedVersion + 1;
      rooms[doc.code] = next;
      return true;
    },
    async deleteRoom(code: string) {
      delete rooms[code];
    },
    async getUserRoom(openid: string) {
      return userRooms[openid] || null;
    },
    async setUserRoom(openid: string, code: string | null) {
      if (code) userRooms[openid] = code;
      else delete userRooms[openid];
    },
    dump() {
      return { rooms: clone(rooms), userRooms: { ...userRooms } };
    },
  };
}
