/**
 * BoardGame Hub 小游戏版 · 微信用户资料（S4）
 *
 * 识别方式：不做账号密码登录，启动时静默调用云函数 `game.getOrCreateProfile`，
 * 云函数用 cloud.getWXContext().OPENID 在 users 集合建档（默认昵称「玩家+4 位号」+ 默认头像池取值）。
 *
 * 离线/兜底：云函数未部署、无网络或超时（默认 1.4s）时自动切「本机模式」：
 * 用 wx.setStorageSync 在本机保存同一份资料结构，改昵称/换头像照常生效、重进保持；
 * 之后云函数可用时再自动把本机资料推上去（本机已改过的资料优先）。
 *
 * 资料字段：{ nickname, avatar, points, updatedAt }
 *   avatar：'' 表示用昵称首字；否则为 AVATAR_IDS 之一（对应 images/avatars/<id>.png）
 */
export const AVATAR_IDS = [
  'fox', 'cat', 'panda', 'frog', 'tiger', 'rabbit',
  'koala', 'penguin', 'octopus', 'unicorn', 'whale', 'lion',
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export const NICK_MAX = 12;
export const CLOUD_ENV = 'cloud1-d5gec0wbzb21231ee';
const STORAGE_KEY = 'bgh.profile.v1';

/** 「随机一个」昵称候选池（与网页版 platform/nickname.ts 同一套池子 + 两位数字） */
const NICK_POOL = [
  '阿明', '小柚', '团子', '栗子', '豆包', '糯米', '小满', '阿桃',
  '橘子', '松果', '半糖', '星野', '阿岚', '小舟', '麦芽', '青柠',
];

export type UserProfile = {
  nickname: string;
  avatar: string;
  points: number;
  updatedAt: number;
};

export type ProfileSource = 'cloud' | 'local';

export type ProfileState = {
  profile: UserProfile;
  /** 本机存储模式 / 云端同步模式 */
  source: ProfileSource;
  /** 云函数是否可用（本机模式为 false） */
  cloudOk: boolean;
};

const state: ProfileState = {
  profile: { nickname: '玩家0000', avatar: '', points: 0, updatedAt: 0 },
  source: 'local',
  cloudOk: false,
};

export function getProfile(): UserProfile {
  return state.profile;
}

export function getProfileState(): ProfileState {
  return state;
}

/* ---------- 纯函数（可单测） ---------- */

/** 昵称清洗：去控制字符与尖括号、去首尾空白、最多 12 字（与云函数 / 网页版 server 一致） */
export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/[\u0000-\u001f<>]/g, '').trim()).slice(0, NICK_MAX).join('');
}

export function normalizeAvatar(raw: unknown): string | null {
  if (raw === '') return '';
  if (typeof raw === 'string' && (AVATAR_IDS as readonly string[]).indexOf(raw) >= 0) return raw;
  return null;
}

/** 新用户默认昵称：「玩家」+ 4 位数字 */
export function defaultNickname(): string {
  return `玩家${Math.floor(1000 + Math.random() * 9000)}`;
}

/** 改名弹层里「随机一个」：池子名 + 两位数字（如「团子42」） */
export function randomNickname(): string {
  const base = NICK_POOL[Math.floor(Math.random() * NICK_POOL.length)] || '小玩家';
  return `${base}${Math.floor(10 + Math.random() * 90)}`;
}

/** 新用户默认头像：从预设头像池随机取一个 */
export function pickDefaultAvatar(): string {
  return AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)];
}

/** 头像图相对路径；首字头像返回 '' */
export function avatarSrc(avatar: string): string {
  const id = normalizeAvatar(avatar);
  return id ? `images/avatars/${id}.png` : '';
}

export type CloudProfile = { nickname?: unknown; avatar?: unknown; points?: unknown } | null;

/**
 * 决定最终采用的资料（纯函数，便于单测）：
 *   1) 本机已有资料 → 用本机（保留用户改过的昵称/头像），若云端缺失或不一致则 shouldPush = true；
 *   2) 本机没有、云端有 → 采用云端（换设备/清缓存后可找回）；
 *   3) 两边都没有 → 新建默认资料（玩家+4 位号 + 头像池随机），有云则 shouldPush = true。
 */
export function decideProfile(
  local: UserProfile | null,
  cloud: CloudProfile,
  cloudOk: boolean,
): { profile: UserProfile; shouldPush: boolean } {
  const cloudNick = cloud && typeof cloud.nickname === 'string' ? sanitizeNickname(cloud.nickname) : '';
  const cloudAvatar = cloud ? normalizeAvatar(cloud.avatar) : null;
  const cloudPoints = cloud && typeof cloud.points === 'number' && isFinite(cloud.points) ? cloud.points : 0;

  if (local && local.nickname) {
    const profile: UserProfile = { ...local };
    const differs = !cloudOk || !cloudNick || cloudNick !== profile.nickname || cloudAvatar !== profile.avatar;
    return { profile, shouldPush: cloudOk && differs };
  }
  if (cloudOk && cloudNick) {
    return {
      profile: {
        nickname: cloudNick,
        avatar: cloudAvatar === null ? '' : cloudAvatar,
        points: cloudPoints,
        updatedAt: Date.now(),
      },
      shouldPush: false,
    };
  }
  const fresh: UserProfile = {
    nickname: defaultNickname(),
    avatar: pickDefaultAvatar(),
    points: 0,
    updatedAt: Date.now(),
  };
  return { profile: fresh, shouldPush: cloudOk };
}

/* ---------- 本机存储 ---------- */

export function loadStoredProfile(): UserProfile | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null;
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (!raw) return null;
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return null;
    const nickname = sanitizeNickname(obj.nickname);
    if (!nickname) return null;
    const avatar = normalizeAvatar(obj.avatar);
    return {
      nickname,
      avatar: avatar === null ? '' : avatar,
      points: typeof obj.points === 'number' && isFinite(obj.points) ? obj.points : 0,
      updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : 0,
    };
  } catch (e) {
    return null;
  }
}

export function saveStoredProfile(profile: UserProfile): void {
  try {
    if (typeof wx === 'undefined' || typeof wx.setStorageSync !== 'function') return;
    wx.setStorageSync(STORAGE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.warn('[profile] 本机资料写入失败', e);
  }
}

/* ---------- 云函数 ---------- */

function cloudApi(): any | null {
  try {
    if (typeof wx !== 'undefined' && wx.cloud && typeof wx.cloud.callFunction === 'function') return wx.cloud;
  } catch (e) {
    // 忽略：按无云能力处理
  }
  return null;
}

let cloudInited = false;
let cloudDiag = '';

/** 最近一次云调用失败的原因（诊断用：超时 / 无云能力 / errCode / 服务端异常信息），成功后清空 */
export function getLastCloudDiag(): string {
  return cloudDiag;
}

function cloudCall(action: string, payload: Record<string, unknown>, timeoutMs: number): Promise<any | null> {
  const cloud = cloudApi();
  if (!cloud) {
    cloudDiag = 'NO_CLOUD';
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v: any) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    const timer = setTimeout(() => {
      if (!settled) cloudDiag = 'TIMEOUT_' + timeoutMs;
      finish(null);
    }, timeoutMs);
    try {
      if (!cloudInited) {
        cloud.init({ env: CLOUD_ENV, traceUser: true });
        cloudInited = true;
      }
      Promise.resolve(cloud.callFunction({ name: 'game', data: { action, ...payload } }))
        .then((res: any) => {
          clearTimeout(timer);
          const r = res && res.result ? res.result : null;
          if (!r) {
            cloudDiag = 'EMPTY_RESULT ' + JSON.stringify(res || {}).slice(0, 120);
          } else if (r.ok === false && r.error === 'INTERNAL') {
            cloudDiag = 'SERVER_ERROR ' + String(r.message || '').slice(0, 160);
          } else {
            cloudDiag = '';
          }
          finish(r);
        })
        .catch((err: any) => {
          clearTimeout(timer);
          const em = err && (err.errMsg || err.message) ? String(err.errMsg || err.message) : String(err);
          cloudDiag = 'CALL_FAIL ' + em.slice(0, 180);
          console.warn('[profile] 云函数调用失败：', action, em);
          finish(null);
        });
    } catch (e) {
      clearTimeout(timer);
      cloudDiag = 'INIT_FAIL ' + String((e && (e as any).message) || e).slice(0, 120);
      console.warn('[profile] 云函数初始化失败：', e);
      finish(null);
    }
  });
}

/** S7：通用云函数调用（房间联机等）；超时 / 云不可用返回 null（调用方按网络错误处理） */
export function callGameCloud(action: string, payload: Record<string, unknown>, timeoutMs = 6000): Promise<any | null> {
  return cloudCall(action, payload, timeoutMs);
}

/** 把本机资料推到云端（失败静默：本机仍然有效） */
function pushToCloud(profile: UserProfile): void {
  cloudCall('updateProfile', { nickname: profile.nickname, avatar: profile.avatar }, 2500).then((res) => {
    if (res && res.ok) state.cloudOk = true;
  });
}

/**
 * 启动初始化（加载页「初始化」阶段调用）：读取本机资料 + 静默云函数建档，绝不 reject；
 * 最迟 timeoutMs 后一定返回（云不可用自动本机模式）。
 */
export function initProfile(timeoutMs = 1400): Promise<ProfileState> {
  const local = loadStoredProfile();
  const hasCloud = !!cloudApi();
  return new Promise((resolve) => {
    let done = false;
    const finish = (cloud: CloudProfile, cloudOk: boolean) => {
      if (done) return;
      done = true;
      const { profile, shouldPush } = decideProfile(local, cloud, cloudOk);
      state.profile = profile;
      state.source = cloudOk ? 'cloud' : 'local';
      state.cloudOk = cloudOk;
      saveStoredProfile(profile);
      resolve(state);
      if (shouldPush) pushToCloud(profile);
    };
    if (!hasCloud) {
      finish(null, false);
      return;
    }
    cloudCall('getOrCreateProfile', {}, timeoutMs).then((res) => {
      const ok = !!(res && res.ok && res.profile);
      finish(ok ? res.profile : null, ok);
    });
    setTimeout(() => finish(null, false), timeoutMs + 60);
  });
}

export type UpdateResult = { ok: true; profile: UserProfile } | { ok: false; error: 'NICK_EMPTY' | 'BAD_AVATAR' | 'EMPTY' };

/**
 * 更新资料：先本地立即生效并落本机存储（重进保持），再后台同步云端。
 */
export function updateProfile(patch: { nickname?: string; avatar?: string }): UpdateResult {
  const next: UserProfile = { ...state.profile };
  let changed = false;
  if (patch.nickname !== undefined) {
    const nick = sanitizeNickname(patch.nickname);
    if (!nick) return { ok: false, error: 'NICK_EMPTY' };
    if (nick !== next.nickname) changed = true;
    next.nickname = nick;
  }
  if (patch.avatar !== undefined) {
    const avatar = normalizeAvatar(patch.avatar);
    if (avatar === null) return { ok: false, error: 'BAD_AVATAR' };
    if (avatar !== next.avatar) changed = true;
    next.avatar = avatar;
  }
  if (!changed) return { ok: true, profile: state.profile };
  next.updatedAt = Date.now();
  state.profile = next;
  saveStoredProfile(next);
  if (state.cloudOk) pushToCloud(next);
  else if (cloudApi()) {
    // 之前云不可用，这次顺手再试一次
    cloudCall('updateProfile', { nickname: next.nickname, avatar: next.avatar }, 2000).then((res) => {
      if (res && res.ok) state.cloudOk = true;
    });
  }
  return { ok: true, profile: next };
}
