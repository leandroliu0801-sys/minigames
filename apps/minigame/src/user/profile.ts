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
 * 资料字段：{ nickname, avatar, theme, wallet, updatedAt }（S23 返工起不再有「积分」，货币统一为奶油星 / 银蛇币）
 *   avatar：'' 表示用昵称首字；否则为 AVATAR_IDS / LIMITED_AVATAR_IDS 之一（对应 images/avatars/<id>.png）
 *           普通头像里只有 FREE_AVATAR_IDS（狐狸/小猫/熊猫）免费，其余 9 个要在集市兑换后才算拥有（wallet.owned）
 *   theme ：用户选的主题 id（如 'classic_grid'；'' 表示未设置 = 默认主题）；随账号存云端，换设备登录也能恢复
 *   wallet：S23 钱包与装扮（每日签到货币 / 已购装扮 / 佩戴中的头像框与桌布 / 主题碎片）；同样随账号云同步
 */
import {
  FREE_AVATAR_IDS,
  LIMITED_AVATAR_IDS,
  MAX_COINS,
  emptyWallet,
  isPaidAvatar,
  isWalletEmpty,
  normalizeWallet,
  type Wallet,
} from './wallet.ts';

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
  /** 用户偏好的主题 id（'' = 未设置，走默认主题）；与昵称/头像一样随账号同步云端 */
  theme: string;
  /** S23 钱包与装扮：签到货币、签到记录、已购装扮、佩戴中的头像框与桌布、主题碎片 */
  wallet: Wallet;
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
  profile: { nickname: '玩家0000', avatar: '', theme: '', wallet: emptyWallet(), updatedAt: 0 },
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
  if (typeof raw !== 'string') return null;
  if ((AVATAR_IDS as readonly string[]).indexOf(raw) >= 0) return raw;
  if ((LIMITED_AVATAR_IDS as readonly string[]).indexOf(raw) >= 0) return raw;
  return null;
}

/** 主题 id 归一化：空/缺省 → ''（未设置）；合法 id（小写字母/数字/下划线，≤32 字）原样；其它非法值返回 null */
export function normalizeThemeId(raw: unknown): string | null {
  if (raw === '' || raw === undefined || raw === null) return '';
  if (typeof raw === 'string' && /^[a-z0-9_]{1,32}$/.test(raw)) return raw;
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

/** 新用户默认头像：只在免费头像（狐狸 / 小猫 / 熊猫）里随机取一个（其余头像要在集市兑换） */
export function pickDefaultAvatar(): string {
  return FREE_AVATAR_IDS[Math.floor(Math.random() * FREE_AVATAR_IDS.length)];
}

/** 头像图相对路径；首字头像返回 '' */
export function avatarSrc(avatar: string): string {
  const id = normalizeAvatar(avatar);
  return id ? `images/avatars/${id}.png` : '';
}

export type CloudProfile = {
  nickname?: unknown;
  avatar?: unknown;
  theme?: unknown;
  wallet?: unknown;
  /** 云端待领取的赠币（例如测试发放的 1000 币）：客户端合并进钱包后带 bonusAck 回推清零 */
  pendingBonus?: unknown;
} | null;

/** 两个钱包是否一致（逐字段比较，避免依赖对象引用） */
export function sameWallet(a: Wallet, b: Wallet): boolean {
  return (
    a.coins === b.coins &&
    a.lastCheckin === b.lastCheckin &&
    a.streak === b.streak &&
    a.shards === b.shards &&
    a.frame === b.frame &&
    a.table === b.table &&
    a.playDate === b.playDate &&
    a.playCount === b.playCount &&
    a.checkins.join(',') === b.checkins.join(',') &&
    a.owned.join(',') === b.owned.join(',')
  );
}

/**
 * 老用户已经选过的付费普通头像：保持可用并补记进已拥有列表（不回溯扣币），
 * 避免升级后被锁掉头像。纯函数。
 */
function keepSelectedOwned(wallet: Wallet, avatar: string): Wallet {
  if (!isPaidAvatar(avatar) || wallet.owned.indexOf(avatar) >= 0) return wallet;
  return { ...wallet, owned: wallet.owned.concat(avatar) };
}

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
): { profile: UserProfile; shouldPush: boolean; bonusAck: number } {
  const cloudNick = cloud && typeof cloud.nickname === 'string' ? sanitizeNickname(cloud.nickname) : '';
  const cloudAvatar = cloud ? normalizeAvatar(cloud.avatar) : null;
  const cloudTheme = cloud ? normalizeThemeId(cloud.theme) || '' : '';
  const cloudWallet = cloud ? normalizeWallet(cloud.wallet) : emptyWallet();
  const rawBonus = cloud && typeof cloud.pendingBonus === 'number' && isFinite(cloud.pendingBonus) ? Math.floor(cloud.pendingBonus) : 0;
  const pendingBonus = rawBonus > 0 ? rawBonus : 0;

  if (local && local.nickname) {
    // 主题偏好单独合并：本机没设过（旧版本/新装）时沿用云端记住的主题，避免本机空值把云端主题覆盖掉
    const localWallet = normalizeWallet(local.wallet);
    // 钱包同样合并：本机钱包还是空的（旧版本升级 / 新设备）→ 沿用云端钱包；本机有进度 → 以本机为准并回推
    let wallet = isWalletEmpty(localWallet) && !isWalletEmpty(cloudWallet) ? cloudWallet : localWallet;
    wallet = keepSelectedOwned(wallet, local.avatar);
    // 云端待领取赠币（测试发放）：叠加进钱包，并回推 bonusAck 让云端清零
    if (pendingBonus > 0) wallet = { ...wallet, coins: Math.min(MAX_COINS, wallet.coins + pendingBonus) };
    const profile: UserProfile = { ...local, theme: local.theme || cloudTheme, wallet };
    const differs =
      !cloudOk ||
      !cloudNick ||
      cloudNick !== profile.nickname ||
      cloudAvatar !== profile.avatar ||
      cloudTheme !== profile.theme ||
      !sameWallet(wallet, cloudWallet) ||
      pendingBonus > 0;
    return { profile, shouldPush: cloudOk && differs, bonusAck: pendingBonus };
  }
  if (cloudOk && cloudNick) {
    const avatar = cloudAvatar === null ? '' : cloudAvatar;
    let wallet = keepSelectedOwned(cloudWallet, avatar);
    if (pendingBonus > 0) wallet = { ...wallet, coins: Math.min(MAX_COINS, wallet.coins + pendingBonus) };
    return {
      profile: {
        nickname: cloudNick,
        avatar,
        theme: cloudTheme,
        wallet,
        updatedAt: Date.now(),
      },
      shouldPush: pendingBonus > 0,
      bonusAck: pendingBonus,
    };
  }
  const fresh: UserProfile = {
    nickname: defaultNickname(),
    avatar: pickDefaultAvatar(),
    theme: '',
    wallet: emptyWallet(),
    updatedAt: Date.now(),
  };
  return { profile: fresh, shouldPush: cloudOk, bonusAck: 0 };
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
    const theme = normalizeThemeId(obj.theme);
    const wallet = normalizeWallet(obj.wallet);
    return {
      nickname,
      avatar: avatar === null ? '' : avatar,
      theme: theme === null ? '' : theme,
      wallet,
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
  // 随请求带上「我的」当前昵称/头像：云函数建房/加入/同步房间成员资料时直接用它，
  // 不再依赖之前 updateProfile 是否同步成功（避免房间页显示默认昵称「玩家xxxx」）
  const p = state.profile;
  const withProfile = { ...payload, profile: { nickname: p.nickname || '', avatar: p.avatar || '' } };
  return cloudCall(action, withProfile, timeoutMs);
}

/** 把本机资料推到云端（失败静默：本机仍然有效）；bonusAck>0 表示已领取云端赠币，让云端清零 */
function pushToCloud(profile: UserProfile, bonusAck = 0): void {
  const payload: Record<string, unknown> = {
    nickname: profile.nickname,
    avatar: profile.avatar,
    theme: profile.theme,
    wallet: profile.wallet,
  };
  if (bonusAck > 0) payload.bonusAck = bonusAck;
  cloudCall('updateProfile', payload, 2500).then((res) => {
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
      const { profile, shouldPush, bonusAck } = decideProfile(local, cloud, cloudOk);
      state.profile = profile;
      state.source = cloudOk ? 'cloud' : 'local';
      state.cloudOk = cloudOk;
      saveStoredProfile(profile);
      resolve(state);
      if (shouldPush) pushToCloud(profile, bonusAck);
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

export type UpdateResult =
  | { ok: true; profile: UserProfile }
  | { ok: false; error: 'NICK_EMPTY' | 'BAD_AVATAR' | 'BAD_THEME' | 'EMPTY' };

/**
 * 更新资料：先本地立即生效并落本机存储（重进保持），再后台同步云端。
 */
export function updateProfile(patch: { nickname?: string; avatar?: string; theme?: string; wallet?: Wallet }): UpdateResult {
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
    // 付费普通头像 / 限定头像：必须已拥有才能换上（免费头像 fox/cat/panda 与首字 '' 随时可用）
    const ownedForAvatar = patch.wallet !== undefined ? normalizeWallet(patch.wallet).owned : next.wallet.owned;
    const lockedAvatar =
      avatar !== '' &&
      (isPaidAvatar(avatar) || (LIMITED_AVATAR_IDS as readonly string[]).indexOf(avatar) >= 0) &&
      ownedForAvatar.indexOf(avatar) < 0;
    if (lockedAvatar) return { ok: false, error: 'BAD_AVATAR' };
    if (avatar !== next.avatar) changed = true;
    next.avatar = avatar;
  }
  if (patch.theme !== undefined) {
    const theme = normalizeThemeId(patch.theme);
    if (theme === null) return { ok: false, error: 'BAD_THEME' };
    if (theme !== next.theme) changed = true;
    next.theme = theme;
  }
  if (patch.wallet !== undefined) {
    const wallet = normalizeWallet(patch.wallet);
    if (!sameWallet(wallet, next.wallet)) changed = true;
    next.wallet = wallet;
  }
  if (!changed) return { ok: true, profile: state.profile };
  next.updatedAt = Date.now();
  state.profile = next;
  saveStoredProfile(next);
  if (state.cloudOk) pushToCloud(next);
  else if (cloudApi()) {
    // 之前云不可用，这次顺手再试一次
    cloudCall(
      'updateProfile',
      { nickname: next.nickname, avatar: next.avatar, theme: next.theme, wallet: next.wallet },
      2000,
    ).then((res) => {
      if (res && res.ok) state.cloudOk = true;
    });
  }
  return { ok: true, profile: next };
}
