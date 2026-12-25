/**
 * BoardGame Hub 小游戏版 · 通用云函数（S4 用户能力；S7 起追加房间能力）
 *
 * 约定：客户端 wx.cloud.callFunction({ name: 'game', data: { action, ...payload } })
 * 返回：{ ok: true, ...结果 } 或 { ok: false, error: '错误码', message? }
 *
 * 用户能力（S4）：
 *   getOrCreateProfile  按 OPENID 在 users 集合建档（默认昵称「玩家+4 位号」+ 默认头像池取值），返回资料
 *   updateProfile       更新昵称 / 头像（昵称 1~12 字，头像为头像池 id 或空串=首字），返回最新资料
 *
 * 房间能力（S7，逻辑在同目录 room-core.js —— 由 src/online/room-core.ts 构建期打包）：
 *   createRoom / joinRoom / leaveRoom / readyRoom / updateRoomConfig / addBot / removeBot /
 *   startRoom / move / sync / myRoom / rematch
 *   服务端权威：校验回合归属 → 内核 applyAction → 落库；只回传该 openid 自己的 playerView（不泄漏对手暗牌 / 牌堆顺序）。
 *   rooms 集合首次使用自动创建；users 文档的 roomCode 字段记录玩家当前所在房间（断线重进 / 杀进程恢复用）。
 *
 * 说明：openid 一律来自 cloud.getWXContext().OPENID，客户端无法伪造；users 文档 _id 直接用 openid。
 */
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

/** 头像池（与 apps/minigame/src/user/profile.ts、packages/shared AVATAR_CHOICES 保持一致） */
const AVATAR_CHOICES = [
  'fox', 'cat', 'panda', 'frog', 'tiger', 'rabbit',
  'koala', 'penguin', 'octopus', 'unicorn', 'whale', 'lion',
];
const NICK_MAX = 12;

let usersReady = false;

/** 首次调用时集合可能还不存在：遇到不存在就创建（已存在则忽略） */
async function ensureUsersCollection() {
  if (usersReady) return;
  try {
    await db.collection('users').limit(1).get();
  } catch (err) {
    const message = err && (err.message || String(err));
    const missing = err && (err.errCode === -502005 || /DATABASE_COLLECTION_NOT_EXIST|collection not exists/i.test(message));
    if (!missing) throw err;
    await db.createCollection('users').catch((createErr) => {
      const createMessage = createErr && (createErr.message || String(createErr));
      if (!/already exists|COLLECTION_EXIST/i.test(createMessage)) throw createErr;
    });
  }
  usersReady = true;
}

/** 与网页版 server sanitizeNickname 一致：去控制字符与尖括号、去首尾空白、最多 12 字 */
function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/[\u0000-\u001f<>]/g, '').trim()).slice(0, NICK_MAX).join('');
}

function normalizeAvatar(raw) {
  if (raw === '') return '';
  if (typeof raw === 'string' && AVATAR_CHOICES.indexOf(raw) >= 0) return raw;
  return null;
}

/** 对外返回的资料字段（不泄漏数据库内部字段） */
function publicProfile(doc) {
  return {
    nickname: String((doc && doc.nickname) || ''),
    avatar: String((doc && doc.avatar) || ''),
    points: Number((doc && doc.points) || 0),
  };
}

/** 默认资料：昵称「玩家+4 位号」+ 默认头像池随机取一个 */
function makeDefaultProfile() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const avatar = AVATAR_CHOICES[Math.floor(Math.random() * AVATAR_CHOICES.length)];
  return { nickname: `玩家${num}`, avatar, points: 0 };
}

/** 单实例内短期缓存用户文档：同一次云函数调用里 findUser 会被调 3~4 次，避免重复读库（省往返 → 降低 3s 超时风险） */
const userCache = new Map();
const USER_CACHE_MS = 2500;

function cacheUser(openid, doc) {
  userCache.set(openid, { doc: doc || null, at: Date.now() });
  if (userCache.size > 200) {
    const first = userCache.keys().next().value;
    userCache.delete(first);
  }
}

async function findUser(openid) {
  const c = userCache.get(openid);
  if (c && Date.now() - c.at < USER_CACHE_MS) return c.doc;
  try {
    const res = await db.collection('users').doc(openid).get();
    const doc = res && res.data ? res.data : null;
    cacheUser(openid, doc);
    return doc;
  } catch (err) {
    // 文档不存在时 .doc().get() 会抛错，统一按「没有」处理
    cacheUser(openid, null);
    return null;
  }
}

async function getOrCreateProfile(openid) {
  await ensureUsersCollection();
  const existing = await findUser(openid);
  if (existing) return { doc: existing, created: false };
  const doc = {
    ...makeDefaultProfile(),
    createdAt: db.serverDate(),
    updatedAt: db.serverDate(),
  };
  await db.collection('users').doc(openid).set({ data: doc });
  cacheUser(openid, { ...doc, nickname: doc.nickname, avatar: doc.avatar, points: doc.points });
  return { doc: { ...doc, nickname: doc.nickname, avatar: doc.avatar, points: doc.points }, created: true };
}

async function updateProfile(openid, patch) {
  await ensureUsersCollection();
  const data = {};
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'nickname')) {
    const nick = sanitizeNickname(patch.nickname);
    if (!nick) return { ok: false, error: 'NICK_EMPTY' };
    data.nickname = nick;
  }
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'avatar')) {
    const avatar = normalizeAvatar(patch.avatar);
    if (avatar === null) return { ok: false, error: 'BAD_AVATAR' };
    data.avatar = avatar;
  }
  if (!Object.keys(data).length) return { ok: false, error: 'EMPTY_PATCH' };

  const existing = await findUser(openid);
  if (!existing) {
    const base = { ...makeDefaultProfile(), ...data, createdAt: db.serverDate(), updatedAt: db.serverDate() };
    await db.collection('users').doc(openid).set({ data: base });
    cacheUser(openid, base);
    return { ok: true, profile: publicProfile(base) };
  }
  await db.collection('users').doc(openid).update({ data: { ...data, updatedAt: db.serverDate() } });
  cacheUser(openid, { ...existing, ...data });
  return { ok: true, profile: publicProfile({ ...existing, ...data }) };
}


/* ========================================================================== *
 * S7 · 房间联机：云数据库 store（rooms 集合 + users.roomCode 指针）+ 房间内核
 * ========================================================================== */

const { createRoomEngine } = require('./room-core.js');
const ROOM_ACTIONS = [
  'createRoom', 'joinRoom', 'leaveRoom', 'readyRoom', 'updateRoomConfig', 'addBot', 'removeBot',
  'startRoom', 'move', 'sync', 'myRoom', 'rematch', 'chat',
];

let roomsReady = false;
async function ensureRoomsCollection() {
  if (roomsReady) return;
  try {
    await db.collection('rooms').limit(1).get();
  } catch (err) {
    const message = err && (err.message || String(err));
    const missing = err && (err.errCode === -502005 || /DATABASE_COLLECTION_NOT_EXIST|collection not exists/i.test(message));
    if (!missing) throw err;
    await db.createCollection('rooms').catch((createErr) => {
      const createMessage = createErr && (createErr.message || String(createErr));
      if (!/already exists|COLLECTION_EXIST/i.test(createMessage)) throw createErr;
    });
  }
  roomsReady = true;
}

function createCloudRoomStore() {
  return {
    async getRoom(code) {
      await ensureRoomsCollection();
      try {
        const res = await db.collection('rooms').doc(code).get();
        return res && res.data ? res.data : null;
      } catch (err) {
        // 文档不存在时 .doc().get() 会抛错，统一按「没有」处理
        return null;
      }
    },
    async createRoom(doc) {
      await ensureRoomsCollection();
      try {
        await db.collection('rooms').add({ data: doc });
        return true;
      } catch (err) {
        const message = String((err && (err.message || err)) || '');
        if (/collection.*(not exist|不存在)/i.test(message)) throw err;
        if (/duplicate|already exist|E11000|已存在|document.*exist/i.test(message)) return false;
        throw err;
      }
    },
    async saveRoom(doc, expectedVersion) {
      await ensureRoomsCollection();
      const _ = db.command;
      const data = { ...doc };
      delete data._id;
      // 云数据库 update 默认按字段「局部合并」：初始文档里 state / rankings 为 null 时，
      // 直接写 state.{...} 会报「Cannot create field ... in element {state: null}」。
      // 这些字段属于整体替换语义，统一用 _.set 覆盖整个值（其余字段保持局部更新）。
      for (const key of ['state', 'events', 'rankings', 'members', 'config', 'chat', 'memberOpenids']) {
        if (data[key] !== undefined) data[key] = _.set(data[key]);
      }
      // 乐观锁：只有 version 仍等于 expectedVersion 才写入（并发写冲突返回 updated=0，内核重试）
      const res = await db.collection('rooms').where({ _id: doc.code, version: expectedVersion }).update({ data });
      return !!(res && res.stats && res.stats.updated === 1);
    },
    async deleteRoom(code) {
      await ensureRoomsCollection();
      await db.collection('rooms').doc(code).remove().catch(() => undefined);
    },
    async getUserRoom(openid) {
      await ensureUsersCollection();
      const u = await findUser(openid);
      return u && typeof u.roomCode === 'string' && u.roomCode ? u.roomCode : null;
    },
    async setUserRoom(openid, code) {
      await ensureUsersCollection();
      const roomCode = code || '';
      // 先直接 update（一次往返）；文档不存在时 updated=0 再补 set（省掉一次先读）
      try {
        const res = await db.collection('users').doc(openid).update({ data: { roomCode, updatedAt: db.serverDate() } });
        if (res && res.stats && res.stats.updated > 0) {
          const c = userCache.get(openid);
          if (c && c.doc) cacheUser(openid, { ...c.doc, roomCode });
          else userCache.delete(openid);
          return;
        }
      } catch (err) {
        // 文档不存在或更新失败：下面用 set 兜底
      }
      const base = { ...makeDefaultProfile(), roomCode, createdAt: db.serverDate(), updatedAt: db.serverDate() };
      await db.collection('users').doc(openid).set({ data: base });
      cacheUser(openid, { ...base, roomCode });
    },
  };
}

const roomEngine = createRoomEngine({ store: createCloudRoomStore() });

/** 诊断：探一探数据库集合是否可读、缺的集合能否建出来（顺带把缺的集合补建），返回简短摘要 */
function diagShort(err) {
  const raw = String((err && (err.message || err.errMsg)) || err || '');
  const code = err && err.errCode !== undefined && err.errCode !== null ? String(err.errCode) : '';
  const m = /errCode[:：]?\s*(-?\d+)/.exec(raw);
  const c = code || (m ? m[1] : '');
  const msg = raw.replace(/^Error:\s*/i, '').replace(/^errCode[:：]?\s*-?\d+\s*/i, '').slice(0, 60);
  return (c ? '[' + c + '] ' : '') + msg;
}

async function diagAction() {
  const steps = [];
  const probe = async (label, fn) => {
    try {
      const r = await fn();
      steps.push(label + '=ok' + (r !== undefined && r !== null && r !== '' ? '(' + r + ')' : ''));
      return true;
    } catch (e) {
      steps.push(label + '=' + diagShort(e));
      return false;
    }
  };
  const usersOk = await probe('users读', async () => {
    const r = await db.collection('users').limit(1).get();
    return r && r.data ? r.data.length : 0;
  });
  if (!usersOk) {
    await probe('建users', async () => {
      await db.createCollection('users');
      return '';
    });
    await probe('users再读', async () => {
      const r = await db.collection('users').limit(1).get();
      return r && r.data ? r.data.length : 0;
    });
  }
  const roomsOk = await probe('rooms读', async () => {
    const r = await db.collection('rooms').limit(1).get();
    return r && r.data ? r.data.length : 0;
  });
  if (!roomsOk) {
    await probe('建rooms', async () => {
      await db.createCollection('rooms');
      return '';
    });
    await probe('rooms再读', async () => {
      const r = await db.collection('rooms').limit(1).get();
      return r && r.data ? r.data.length : 0;
    });
  }
  return { ok: true, summary: steps.join(' | ').slice(0, 280), now: Date.now() };
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext && wxContext.OPENID;
  const action = event && event.action;
  if (!openid) return { ok: false, error: 'NO_OPENID' };
  try {
    switch (action) {
      case 'getOrCreateProfile': {
        const { doc, created } = await getOrCreateProfile(openid);
        return { ok: true, profile: publicProfile(doc), created };
      }
      case 'updateProfile': {
        return await updateProfile(openid, { nickname: event.nickname, avatar: event.avatar });
      }
      case 'diag': {
        return await diagAction();
      }
      default: {
        if (ROOM_ACTIONS.indexOf(action) >= 0) {
          let profile = {};
          if (action === 'createRoom' || action === 'joinRoom') {
            const u = await findUser(openid).catch(() => null);
            profile = u ? publicProfile(u) : {};
          }
          const payload = event || {};
          return await roomEngine.handle(action, openid, payload, profile);
        }
        return { ok: false, error: 'UNKNOWN_ACTION' };
      }
    }
  } catch (err) {
    console.error('[cloudfunction/game] 执行失败', action, err);
    return { ok: false, error: 'INTERNAL', message: String((err && err.message) || err) };
  }
};
