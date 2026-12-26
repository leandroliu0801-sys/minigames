/**
 * BoardGame Hub 小游戏版 · 通用云函数（S4 用户能力；S7 起追加房间能力）
 *
 * 约定：客户端 wx.cloud.callFunction({ name: 'game', data: { action, ...payload } })
 * 返回：{ ok: true, ...结果 } 或 { ok: false, error: '错误码', message? }
 *
 * 用户能力（S4）：
 *   getOrCreateProfile  按 OPENID 在 users 集合建档（默认昵称「玩家+4 位号」+ 默认头像池取值），返回资料
 *   updateProfile       更新昵称 / 头像 / 主题偏好 / 钱包（S23：签到货币、已购装扮、头像框/桌布/碎片、联机奖励计数），返回最新资料
 *   S23 返工：不再有「积分」字段；普通头像只有 fox/cat/panda 免费，其余 9 个作为集市商品（preset 分类）走 wallet.owned；
 *   pendingBonus 用于测试发放（getOrCreateProfile 给指定昵称一次性写入，客户端领取后带 bonusAck 回推清零）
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
/** 限定头像（S23：集市兑换获得；与客户端 apps/minigame/src/user/wallet.ts LIMITED_AVATAR_IDS 一致） */
const LIMITED_AVATAR_CHOICES = ['lim_cream_chef', 'lim_berry_bunny', 'lim_silver_snake', 'lim_star_owl', 'lim_wish_cat'];
/** 可购买 / 可拥有的装扮 id 白名单（与客户端 wallet.ts SHOP_ITEMS + SHARD_REWARD_ITEMS 一致） */
const SHOP_ITEM_IDS = [
  'frame_cream', 'frame_berry', 'frame_star', 'frame_wish', 'frame_wish_plus',
  'table_gingham', 'table_starry', 'table_wish',
  // S23 返工：普通头像里要兑换的 9 个（狐狸 / 小猫 / 熊猫免费，不在售）
  'frog', 'rabbit', 'koala', 'penguin', 'octopus', 'tiger', 'lion', 'whale', 'unicorn',
  'lim_cream_chef', 'lim_berry_bunny', 'lim_silver_snake', 'lim_star_owl', 'lim_wish_cat',
  'shard_pack',
];
const SHARD_UNLOCK_AT = 3;
/** 星愿进度四档奖励（与客户端 wallet.ts SHARD_MILESTONES 一致：累计碎片达到 at 自动解锁） */
const SHARD_MILESTONES = [
  { id: 'frame_wish', at: 3 },
  { id: 'lim_wish_cat', at: 7 },
  { id: 'frame_wish_plus', at: 11 },
  { id: 'table_wish', at: 15 },
];
const SHARD_MAX = 15;
const DAILY_PLAY_COIN_CAP = 10;
/** S23 返工：测试发放 1000 币 —— 仅对昵称是下面这个的账号一次性生效（pendingBonus 领取后清零） */
const TEST_GRANT_NICK = '小狮子';
const TEST_GRANT_COINS = 1000;
const TEST_GRANT_FLAG = 'testGrantS23b';

const collReady = { users: false, rooms: false };

function isMissingCollection(err) {
  const message = String((err && (err.message || err.errMsg)) || err || '');
  return !!err && (err.errCode === -502005 || /DATABASE_COLLECTION_NOT_EXIST|collection.*(not exist|不存在)|集合.*不存在/i.test(message));
}

/**
 * 集合懒创建：不先花一次往返去探测集合，直接做业务操作；只有报「集合不存在」时才补建并重试一次。
 * 成功后记住已就绪（同实例后续调用零额外开销）——少一次库往返，降低 3 秒超时风险。
 */
async function withColl(name, fn) {
  try {
    const r = await fn();
    collReady[name] = true;
    return r;
  } catch (err) {
    if (!isMissingCollection(err)) throw err;
    await db.createCollection(name).catch((createErr) => {
      const createMessage = String((createErr && (createErr.message || createErr)) || '');
      if (!/already exists|COLLECTION_EXIST/i.test(createMessage)) throw createErr;
    });
    collReady[name] = true;
    return fn();
  }
}

/** 首次调用时集合可能还不存在：遇到不存在就创建（已存在则忽略） */
async function ensureUsersCollection() {
  if (collReady.users) return;
  try {
    await db.collection('users').limit(1).get();
    collReady.users = true;
  } catch (err) {
    if (!isMissingCollection(err)) throw err;
    await db.createCollection('users').catch((createErr) => {
      const createMessage = String((createErr && (createErr.message || createErr)) || '');
      if (!/already exists|COLLECTION_EXIST/i.test(createMessage)) throw createErr;
    });
    collReady.users = true;
  }
}

/** 与网页版 server sanitizeNickname 一致：去控制字符与尖括号、去首尾空白、最多 12 字 */
function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/[\u0000-\u001f<>]/g, '').trim()).slice(0, NICK_MAX).join('');
}

function normalizeAvatar(raw) {
  if (raw === '') return '';
  if (typeof raw === 'string' && (AVATAR_CHOICES.indexOf(raw) >= 0 || LIMITED_AVATAR_CHOICES.indexOf(raw) >= 0)) return raw;
  return null;
}

/** 主题偏好（与客户端 apps/minigame/src/user/profile.ts normalizeThemeId 一致）：空 → ''；小写字母/数字/下划线 ≤32 字；否则 null */
function normalizeTheme(raw) {
  if (raw === '' || raw === undefined || raw === null) return '';
  if (typeof raw === 'string' && /^[a-z0-9_]{1,32}$/.test(raw)) return raw;
  return null;
}

/** 空钱包（与客户端 wallet.ts emptyWallet 一致） */
function emptyWallet() {
  return { coins: 0, lastCheckin: '', streak: 0, checkins: [], owned: [], frame: '', table: '', shards: 0, playDate: '', playCount: 0 };
}

function walletInt(v, min, max) {
  const n = typeof v === 'number' && isFinite(v) ? Math.floor(v) : 0;
  return Math.max(min, Math.min(max, n));
}

/** 钱包归一化（与客户端 wallet.ts normalizeWallet 同一套规则） */
function normalizeWallet(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const coins = walletInt(o.coins, 0, 999999);
  let shards = walletInt(o.shards, 0, SHARD_MAX);
  let checkins = [];
  if (Array.isArray(o.checkins)) {
    for (const d of o.checkins) {
      if (typeof d === 'string' && dateRe.test(d) && checkins.indexOf(d) < 0) checkins.push(d);
    }
  }
  checkins.sort();
  checkins = checkins.slice(-62);
  let lastCheckin = typeof o.lastCheckin === 'string' && dateRe.test(o.lastCheckin) ? o.lastCheckin : '';
  if (!lastCheckin && checkins.length) lastCheckin = checkins[checkins.length - 1];
  const streak = lastCheckin ? walletInt(o.streak, 0, 9999) : 0;
  const ownedSet = new Set();
  if (Array.isArray(o.owned)) {
    for (const id of o.owned) {
      if (typeof id === 'string' && SHOP_ITEM_IDS.indexOf(id) >= 0) ownedSet.add(id);
    }
  }
  // 与客户端同一套规则：旧数据迁移（已拥有星愿环头像框但 shards 还不到 3 → 补回已花掉的 3 枚）+ 累计值与星愿奖励保持一致
  if (ownedSet.has('frame_wish') && shards < SHARD_UNLOCK_AT) {
    shards = Math.min(SHARD_MAX, SHARD_UNLOCK_AT + shards);
  }
  for (const m of SHARD_MILESTONES) {
    if (ownedSet.has(m.id) && shards < m.at) shards = m.at;
  }
  for (const m of SHARD_MILESTONES) {
    if (shards >= m.at) ownedSet.add(m.id);
  }
  const owned = Array.from(ownedSet);
  const frame = typeof o.frame === 'string' && ownedSet.has(o.frame) && o.frame.indexOf('frame_') === 0 ? o.frame : '';
  const table = typeof o.table === 'string' && ownedSet.has(o.table) && o.table.indexOf('table_') === 0 ? o.table : '';
  const playDate = typeof o.playDate === 'string' && dateRe.test(o.playDate) ? o.playDate : '';
  const playCount = playDate ? walletInt(o.playCount, 0, DAILY_PLAY_COIN_CAP) : 0;
  return { coins, lastCheckin, streak, checkins, owned, frame, table, shards, playDate, playCount };
}

/** 对外返回的资料字段（不泄漏数据库内部字段） */
function publicProfile(doc) {
  return {
    nickname: String((doc && doc.nickname) || ''),
    avatar: String((doc && doc.avatar) || ''),
    theme: String((doc && doc.theme) || ''),
    wallet: normalizeWallet(doc && doc.wallet),
    pendingBonus: walletInt(doc && doc.pendingBonus, 0, 999999),
  };
}

/** 默认资料：昵称「玩家+4 位号」+ 默认头像（只在免费头像里取，付费头像需要去集市兑换）；主题留空；钱包为空 */
function makeDefaultProfile() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const freeAvatars = ['fox', 'cat', 'panda'];
  const avatar = freeAvatars[Math.floor(Math.random() * freeAvatars.length)];
  return { nickname: `玩家${num}`, avatar, theme: '', wallet: emptyWallet() };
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
    const res = await withColl('users', () => db.collection('users').doc(openid).get());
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
  if (existing) {
    // S23 返工：测试发放 —— 昵称匹配 TEST_GRANT_NICK 的账号一次性获得 1000 币（写入 pendingBonus，等客户端领取）
    if (existing.nickname === TEST_GRANT_NICK && !existing[TEST_GRANT_FLAG]) {
      const patch = { pendingBonus: TEST_GRANT_COINS, [TEST_GRANT_FLAG]: true, updatedAt: db.serverDate() };
      await db.collection('users').doc(openid).update({ data: patch }).catch(() => undefined);
      const next = { ...existing, pendingBonus: TEST_GRANT_COINS, [TEST_GRANT_FLAG]: true };
      cacheUser(openid, next);
      return { doc: next, created: false };
    }
    return { doc: existing, created: false };
  }
  const doc = {
    ...makeDefaultProfile(),
    createdAt: db.serverDate(),
    updatedAt: db.serverDate(),
  };
  await db.collection('users').doc(openid).set({ data: doc });
  cacheUser(openid, { ...doc, nickname: doc.nickname, avatar: doc.avatar, theme: doc.theme, wallet: doc.wallet });
  return { doc: { ...doc, nickname: doc.nickname, avatar: doc.avatar, theme: doc.theme, wallet: doc.wallet }, created: true };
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
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'theme')) {
    const theme = normalizeTheme(patch.theme);
    if (theme === null) return { ok: false, error: 'BAD_THEME' };
    data.theme = theme;
  }
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'wallet')) {
    data.wallet = normalizeWallet(patch.wallet);
  }
  // 客户端已领取 pendingBonus 后回推确认 → 清零，避免下次再叠加
  if (patch && typeof patch.bonusAck === 'number' && isFinite(patch.bonusAck) && patch.bonusAck > 0) {
    data.pendingBonus = 0;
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
  'startRoom', 'move', 'sync', 'myRoom', 'rematch', 'chat', 'chooseAvatar',
];

function createCloudRoomStore() {
  return {
    async getRoom(code) {
      try {
        return await withColl('rooms', async () => {
          const res = await db.collection('rooms').doc(code).get();
          return res && res.data ? res.data : null;
        });
      } catch (err) {
        // 文档不存在时 .doc().get() 会抛错，统一按「没有」处理
        return null;
      }
    },
    async createRoom(doc) {
      try {
        await withColl('rooms', () => db.collection('rooms').add({ data: doc }));
        return true;
      } catch (err) {
        const message = String((err && (err.message || err)) || '');
        if (/duplicate|already exist|E11000|已存在|document.*exist/i.test(message)) return false;
        throw err;
      }
    },
    async saveRoom(doc, expectedVersion) {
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
      const res = await withColl('rooms', () => db.collection('rooms').where({ _id: doc.code, version: expectedVersion }).update({ data }));
      return !!(res && res.stats && res.stats.updated === 1);
    },
    async deleteRoom(code) {
      await withColl('rooms', () => db.collection('rooms').doc(code).remove()).catch(() => undefined);
    },
    async getUserRoom(openid) {
      const u = await findUser(openid);
      return u && typeof u.roomCode === 'string' && u.roomCode ? u.roomCode : null;
    },
    async setUserRoom(openid, code) {
      const roomCode = code || '';
      // 先直接 update（一次往返）；文档不存在时 updated=0 再补 set（省掉一次先读）
      try {
        const res = await withColl('users', () => db.collection('users').doc(openid).update({ data: { roomCode, updatedAt: db.serverDate() } }));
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
      await withColl('users', () => db.collection('users').doc(openid).set({ data: base }));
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
        // 逐字段取「请求里真的带了」的键：只改主题时不必重复带昵称/头像
        const patch = {};
        if (event && Object.prototype.hasOwnProperty.call(event, 'nickname')) patch.nickname = event.nickname;
        if (event && Object.prototype.hasOwnProperty.call(event, 'avatar')) patch.avatar = event.avatar;
        if (event && Object.prototype.hasOwnProperty.call(event, 'theme')) patch.theme = event.theme;
        if (event && Object.prototype.hasOwnProperty.call(event, 'wallet')) patch.wallet = event.wallet;
        if (event && Object.prototype.hasOwnProperty.call(event, 'bonusAck')) patch.bonusAck = Number(event.bonusAck) || 0;
        return await updateProfile(openid, patch);
      }
      case 'diag': {
        return await diagAction();
      }
      default: {
        if (ROOM_ACTIONS.indexOf(action) >= 0) {
          // 房间成员资料优先用客户端随请求带来的「我的」当前资料（本机改完即时生效，不依赖之前 updateProfile 是否同步成功）；
          // 老版本客户端没带 profile 时，建房/加入回退读 users 集合里的资料。
          const profile = {};
          const evProf = event && event.profile && typeof event.profile === 'object' ? event.profile : null;
          if (evProf) {
            if (typeof evProf.nickname === 'string') profile.nickname = evProf.nickname;
            if (typeof evProf.avatar === 'string') profile.avatar = evProf.avatar;
          }
          if ((action === 'createRoom' || action === 'joinRoom') && (profile.nickname === undefined || profile.avatar === undefined)) {
            const u = await findUser(openid).catch(() => null);
            if (u) {
              if (profile.nickname === undefined) profile.nickname = String(u.nickname || '');
              if (profile.avatar === undefined) profile.avatar = String(u.avatar || '');
            }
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
