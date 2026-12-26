/**
 * BoardGame Hub 小游戏版 · 钱包与装扮（S23）
 *
 * 内容：
 *  1) 每日签到：当月日历（本地日期），连续签到按 7 天一轮发奖励（奶油星 / 银蛇币）；
 *  2) 联机对局奖励：和真人（至少 2 位真人）玩完一局 +1 币，每天最多 +10；
 *  3) 集市：用奶油星（喵喵主题）/ 银蛇币（经典主题）兑换 头像框 / 专属桌布 / 普通头像 / 限定头像 / 主题碎片；
 *     普通头像里只有狐狸、小猫、熊猫免费，其余 9 个头像都要兑换；
 *     主题碎片的枚数会累计成「星愿进度」，按档位自动解锁星愿奖励（3 头像框 → 7 星愿环头像 → 11 升级头像框 → 15 星愿环桌布）；
 *  4) 钱包随用户资料一起存本机 + 同步云端（见 profile.ts 的 wallet 字段），换设备登录也能找回。
 *
 * 本文件全部为纯函数（不依赖 wx / DOM），便于单测。
 * 货币名与集市名随当前主题变化：cat_patisserie = 奶油星 / 喵喵集市；classic_grid = 银蛇币 / 宝物商城。
 */
export type ShopCategory = 'frame' | 'table' | 'preset' | 'avatar' | 'shard';

export type ShopItem = {
  id: string;
  cat: ShopCategory;
  /** 价格（奶油星 / 银蛇币；0 = 不可直接购买，只能通过碎片解锁） */
  price: number;
  nameKey: string;
  descKey: string;
  /** true = 仅展示 / 不能购买（如碎片解锁的限定头像框） */
  unlockOnly?: boolean;
};

/** 钱包：与 UserProfile.wallet 同一结构，随账号同步云端 */
export type Wallet = {
  /** 奶油星（喵喵主题）/ 银蛇币（经典主题） */
  coins: number;
  /** 最近一次签到日期（本地 YYYY-MM-DD；'' = 从未签到） */
  lastCheckin: string;
  /** 连续签到天数（含最后一次签到当天） */
  streak: number;
  /** 已签到日期列表（升序，最多保留最近 62 天，够覆盖当月日历） */
  checkins: string[];
  /** 已拥有的商品 id（含星愿奖励解锁的 frame_wish / lim_wish_cat / frame_wish_plus / table_wish） */
  owned: string[];
  /** 佩戴中的头像框 id（'' = 不戴） */
  frame: string;
  /** 使用中的桌布 id（'' = 默认背景） */
  table: string;
  /** 累计获得的主题碎片数（0 ~ SHARD_MAX；达到各档位自动解锁对应的星愿奖励，旧数据会自动迁移） */
  shards: number;
  /** 最近一次「联机对局奖励」所属日期（本地 YYYY-MM-DD；'' = 还没有过） */
  playDate: string;
  /** playDate 当天已领取的联机对局奖励币数（0 ~ DAILY_PLAY_COIN_CAP） */
  playCount: number;
};

/** 连续签到 7 天一轮的奖励（第 1~7 天） */
export const CHECKIN_REWARDS = [5, 5, 8, 8, 10, 10, 20] as const;
export const SHARD_ITEM_ID = 'shard_pack';
export const WISH_FRAME_ID = 'frame_wish';
export const WISH_AVATAR_ID = 'lim_wish_cat';
export const WISH_FRAME_PLUS_ID = 'frame_wish_plus';
export const WISH_TABLE_ID = 'table_wish';

/**
 * 主题碎片「星愿进度」奖励链（累计碎片数 at 达到即自动解锁；每次买碎片最多跨一档）。
 *  - 第 1 档 3 枚：星愿环头像框（原本的限定头像框）
 *  - 第 2 档 7 枚（+4）：星愿环·猫猫（星愿环限定头像）
 *  - 第 3 档 11 枚（+4）：星愿环·流光（更炫酷的升级版星愿环头像框）
 *  - 第 4 档 15 枚（+4）：星愿环桌布
 */
export type ShardMilestone = {
  id: string;
  /** 累计主题碎片达到多少枚解锁 */
  at: number;
  nameKey: string;
  descKey: string;
};

export const SHARD_MILESTONES: ShardMilestone[] = [
  { id: WISH_FRAME_ID, at: 3, nameKey: 'item.frame_wish.name', descKey: 'item.frame_wish.desc' },
  { id: WISH_AVATAR_ID, at: 7, nameKey: 'item.lim_wish_cat.name', descKey: 'item.lim_wish_cat.desc' },
  { id: WISH_FRAME_PLUS_ID, at: 11, nameKey: 'item.frame_wish_plus.name', descKey: 'item.frame_wish_plus.desc' },
  { id: WISH_TABLE_ID, at: 15, nameKey: 'item.table_wish.name', descKey: 'item.table_wish.desc' },
];

/** 第一档所需碎片数（3 枚换星愿环头像框；保留旧导出名兼容） */
export const SHARD_UNLOCK_AT = SHARD_MILESTONES[0].at;
/** 星愿进度总档位上限（累计碎片数封顶值） */
export const SHARD_MAX = SHARD_MILESTONES[SHARD_MILESTONES.length - 1].at;
export const MAX_COINS = 999999;
/** 已签到日期最多保留多少天 */
const CHECKIN_KEEP = 62;
/** 和真人（≥2 位真人）联机打完一局奖励的币数 */
export const PLAY_COIN_REWARD = 1;
/** 联机对局奖励每天最多能领多少币 */
export const DAILY_PLAY_COIN_CAP = 10;

/** 普通头像里免费获得的三个（其余普通头像都要在集市兑换）；与 profile.ts AVATAR_IDS 对应 */
export const FREE_AVATAR_IDS = ['fox', 'cat', 'panda'] as const;
/** 普通头像里需要兑换的 9 个（id 与 images/avatars/<id>.png 一致） */
export const PAID_AVATAR_IDS = [
  'frog', 'rabbit', 'koala', 'penguin', 'octopus', 'tiger', 'lion', 'whale', 'unicorn',
] as const;

export function isFreeAvatar(id: string): boolean {
  return (FREE_AVATAR_IDS as readonly string[]).indexOf(id) >= 0;
}

export function isPaidAvatar(id: string): boolean {
  return (PAID_AVATAR_IDS as readonly string[]).indexOf(id) >= 0;
}

/** 限定头像 id（只能用主题碎片 / 集市兑换获得；与普通头像池一起参与头像归一化） */
export const LIMITED_AVATAR_IDS = [
  'lim_cream_chef',
  'lim_berry_bunny',
  'lim_silver_snake',
  'lim_star_owl',
  'lim_wish_cat',
] as const;

/** 集市目录（按分类顺序展示；各分类末尾还会追加星愿进度解锁的限定奖励） */
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'frame_cream', cat: 'frame', price: 40, nameKey: 'item.frame_cream.name', descKey: 'item.frame_cream.desc' },
  { id: 'frame_berry', cat: 'frame', price: 60, nameKey: 'item.frame_berry.name', descKey: 'item.frame_berry.desc' },
  { id: 'frame_star', cat: 'frame', price: 80, nameKey: 'item.frame_star.name', descKey: 'item.frame_star.desc' },
  { id: 'table_gingham', cat: 'table', price: 80, nameKey: 'item.table_gingham.name', descKey: 'item.table_gingham.desc' },
  { id: 'table_starry', cat: 'table', price: 100, nameKey: 'item.table_starry.name', descKey: 'item.table_starry.desc' },
  // 普通头像（9 个要兑换的头像；狐狸 / 小猫 / 熊猫免费，不在售）
  { id: 'frog', cat: 'preset', price: 30, nameKey: 'item.frog.name', descKey: 'item.frog.desc' },
  { id: 'rabbit', cat: 'preset', price: 30, nameKey: 'item.rabbit.name', descKey: 'item.rabbit.desc' },
  { id: 'koala', cat: 'preset', price: 40, nameKey: 'item.koala.name', descKey: 'item.koala.desc' },
  { id: 'penguin', cat: 'preset', price: 40, nameKey: 'item.penguin.name', descKey: 'item.penguin.desc' },
  { id: 'octopus', cat: 'preset', price: 50, nameKey: 'item.octopus.name', descKey: 'item.octopus.desc' },
  { id: 'tiger', cat: 'preset', price: 50, nameKey: 'item.tiger.name', descKey: 'item.tiger.desc' },
  { id: 'lion', cat: 'preset', price: 60, nameKey: 'item.lion.name', descKey: 'item.lion.desc' },
  { id: 'whale', cat: 'preset', price: 60, nameKey: 'item.whale.name', descKey: 'item.whale.desc' },
  { id: 'unicorn', cat: 'preset', price: 80, nameKey: 'item.unicorn.name', descKey: 'item.unicorn.desc' },
  { id: 'lim_cream_chef', cat: 'avatar', price: 100, nameKey: 'item.lim_cream_chef.name', descKey: 'item.lim_cream_chef.desc' },
  { id: 'lim_berry_bunny', cat: 'avatar', price: 100, nameKey: 'item.lim_berry_bunny.name', descKey: 'item.lim_berry_bunny.desc' },
  { id: 'lim_silver_snake', cat: 'avatar', price: 100, nameKey: 'item.lim_silver_snake.name', descKey: 'item.lim_silver_snake.desc' },
  { id: 'lim_star_owl', cat: 'avatar', price: 100, nameKey: 'item.lim_star_owl.name', descKey: 'item.lim_star_owl.desc' },
  { id: SHARD_ITEM_ID, cat: 'shard', price: 15, nameKey: 'item.shard_pack.name', descKey: 'item.shard_pack.desc' },
];

/** 星愿进度解锁的奖励（不在售，只能靠主题碎片累计到对应档位获得；按分类展示在集市里） */
function milestoneCat(id: string): ShopCategory {
  if (id.indexOf('frame_') === 0) return 'frame';
  if (id.indexOf('table_') === 0) return 'table';
  return 'avatar';
}

export const SHARD_REWARD_ITEMS: ShopItem[] = SHARD_MILESTONES.map((m) => ({
  id: m.id,
  cat: milestoneCat(m.id),
  price: 0,
  nameKey: m.nameKey,
  descKey: m.descKey,
  unlockOnly: true,
}));

/** 第一档星愿奖励（星愿环头像框）；保留旧导出名兼容 */
export const WISH_FRAME: ShopItem = SHARD_REWARD_ITEMS[0];

/** 主题对应的货币名（喵喵主题=奶油星；经典主题=银蛇币） */
export function currencyName(themeId: string): string {
  return themeId === 'classic_grid' ? '银蛇币' : '奶油星';
}

/** 主题对应的集市名（喵喵主题=喵喵集市；经典主题=宝物商城） */
export function marketName(themeId: string): string {
  return themeId === 'classic_grid' ? '宝物商城' : '喵喵集市';
}

export function getShopItem(id: string): ShopItem | null {
  for (const it of SHARD_REWARD_ITEMS) if (it.id === id) return it;
  for (const it of SHOP_ITEMS) if (it.id === id) return it;
  return null;
}

/** 某分类下展示的商品（末尾追加星愿进度解锁的限定奖励：头像框 / 桌布 / 头像） */
export function shopItemsByCat(cat: ShopCategory): ShopItem[] {
  const list = SHOP_ITEMS.filter((it) => it.cat === cat);
  for (const it of SHARD_REWARD_ITEMS) if (it.cat === cat) list.push(it);
  return list;
}

/* ---------- 星愿进度（主题碎片累计 → 多档奖励） ---------- */

export type ShardMilestoneStatus = {
  item: ShopItem;
  /** 累计多少枚碎片解锁 */
  at: number;
  achieved: boolean;
  /** 还差多少枚解锁（已解锁为 0） */
  left: number;
  /** 第几档（1 起） */
  tier: number;
};

/** 星愿进度各档位状态（已解锁 / 还差多少枚） */
export function shardMilestones(wallet: Wallet): ShardMilestoneStatus[] {
  const w = normalizeWallet(wallet);
  return SHARD_MILESTONES.map((m, i) => {
    const item = getShopItem(m.id) as ShopItem;
    const achieved = w.shards >= m.at;
    return { item, at: m.at, achieved, left: Math.max(0, m.at - w.shards), tier: i + 1 };
  });
}

/** 下一档还没解锁的星愿奖励（全部解锁返回 null） */
export function nextShardMilestone(wallet: Wallet): ShardMilestoneStatus | null {
  const list = shardMilestones(wallet);
  for (const m of list) if (!m.achieved) return m;
  return null;
}

/** 已解锁到第几档（0 ~ SHARD_MILESTONES.length） */
export function shardTier(wallet: Wallet): number {
  const w = normalizeWallet(wallet);
  let n = 0;
  for (const m of SHARD_MILESTONES) if (w.shards >= m.at) n += 1;
  return n;
}

export function emptyWallet(): Wallet {
  return { coins: 0, lastCheckin: '', streak: 0, checkins: [], owned: [], frame: '', table: '', shards: 0, playDate: '', playCount: 0 };
}

function toInt(v: unknown, min: number, max: number): number {
  const n = typeof v === 'number' && isFinite(v) ? Math.floor(v) : 0;
  return Math.max(min, Math.min(max, n));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 钱包归一化：非法字段一律回落默认值（本机读取 / 云端返回 / 测试都走它） */
export function normalizeWallet(raw: unknown): Wallet {
  const o = raw && typeof raw === 'object' ? (raw as any) : {};
  const coins = toInt(o.coins, 0, MAX_COINS);
  let shards = toInt(o.shards, 0, SHARD_MAX);
  let checkins: string[] = [];
  if (Array.isArray(o.checkins)) {
    for (const d of o.checkins) {
      if (typeof d === 'string' && DATE_RE.test(d) && checkins.indexOf(d) < 0) checkins.push(d);
    }
  }
  checkins.sort();
  checkins = checkins.slice(-CHECKIN_KEEP);
  let lastCheckin = typeof o.lastCheckin === 'string' && DATE_RE.test(o.lastCheckin) ? o.lastCheckin : '';
  if (!lastCheckin && checkins.length) lastCheckin = checkins[checkins.length - 1];
  const streak = lastCheckin ? toInt(o.streak, 0, 9999) : 0;
  const ownedSet = new Set<string>();
  if (Array.isArray(o.owned)) {
    for (const id of o.owned) {
      if (typeof id === 'string' && getShopItem(id)) ownedSet.add(id);
    }
  }
  // 旧数据迁移：旧版每攒满 3 枚就自动解锁星愿环头像框并把 shards 清零（shards 是「下一档进度」0~2）；
  // 新版 shards 是累计值：已拥有星愿环头像框但 shards 还不到 3 的，把已花掉的 3 枚补回去（0~2 → 3~5）
  if (ownedSet.has(WISH_FRAME_ID) && shards < SHARD_UNLOCK_AT) {
    shards = Math.min(SHARD_MAX, SHARD_UNLOCK_AT + shards);
  }
  // 累计值 ↔ 星愿奖励保持一致：先按已拥有的奖励反推累计值，再按累计值补齐达到档位的奖励（重复归一化结果不变）
  for (const m of SHARD_MILESTONES) {
    if (ownedSet.has(m.id) && shards < m.at) shards = m.at;
  }
  for (const m of SHARD_MILESTONES) {
    if (shards >= m.at) ownedSet.add(m.id);
  }
  const owned = Array.from(ownedSet);
  const frameItem = typeof o.frame === 'string' ? getShopItem(o.frame) : null;
  const frame = frameItem && frameItem.cat === 'frame' && ownedSet.has(frameItem.id) ? frameItem.id : '';
  const tableItem = typeof o.table === 'string' ? getShopItem(o.table) : null;
  const table = tableItem && tableItem.cat === 'table' && ownedSet.has(tableItem.id) ? tableItem.id : '';
  const playDate = typeof o.playDate === 'string' && DATE_RE.test(o.playDate) ? o.playDate : '';
  const playCount = playDate ? toInt(o.playCount, 0, DAILY_PLAY_COIN_CAP) : 0;
  return { coins, lastCheckin, streak, checkins, owned, frame, table, shards, playDate, playCount };
}

/** 钱包是否为空（没签过到、没币、没装扮 → 用于「本机没记过钱包时沿用云端钱包」） */
export function isWalletEmpty(w: Wallet): boolean {
  return (
    w.coins === 0 && !w.lastCheckin && w.owned.length === 0 && w.shards === 0 && !w.frame && !w.table &&
    !w.playDate && w.playCount === 0
  );
}

/* ---------- 日期与日历 ---------- */

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 本地「今天」的日期键（YYYY-MM-DD） */
export function todayKey(now: Date = new Date()): string {
  return dateKey(now);
}

/** 日期键加减天数（用本地日期构造，避免 UTC 跨天偏移） */
export function shiftDateKey(key: string, delta: number): string {
  const parts = key.split('-').map((x) => Number(x));
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return key;
  return dateKey(new Date(parts[0], parts[1] - 1, parts[2] + delta));
}

/**
 * 当月日历矩阵（周日开头，7 列一行；非当月格子为 null）。
 * 行数按月份实际周数（4~6 行），dateKey 为本地 YYYY-MM-DD。
 */
export function monthGrid(year: number, month0: number): (string | null)[][] {
  const first = new Date(year, month0, 1);
  const startCol = first.getDay();
  const total = new Date(year, month0 + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < startCol; i += 1) cells.push(null);
  for (let d = 1; d <= total; d += 1) cells.push(dateKey(new Date(year, month0, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** 当前仍在延续的连续签到天数（今天签过 / 昨天签过都算；断签显示 0） */
export function currentStreak(wallet: Wallet, today: string = todayKey()): number {
  const w = normalizeWallet(wallet);
  if (!w.lastCheckin) return 0;
  if (w.lastCheckin === today || w.lastCheckin === shiftDateKey(today, -1)) return w.streak;
  return 0;
}

/** 今天是否还没签到 */
export function canCheckin(wallet: Wallet, today: string = todayKey()): boolean {
  return normalizeWallet(wallet).lastCheckin !== today;
}

/** 今天签到能领多少（未签到时按当前连签进度算；已签到返回 0） */
export function nextCheckinReward(wallet: Wallet, today: string = todayKey()): number {
  const w = normalizeWallet(wallet);
  if (w.lastCheckin === today) return 0;
  const streak = w.lastCheckin === shiftDateKey(today, -1) ? w.streak + 1 : 1;
  return CHECKIN_REWARDS[(streak - 1) % CHECKIN_REWARDS.length];
}

export type CheckinResult =
  | { ok: true; wallet: Wallet; reward: number; streak: number; day: number }
  | { ok: false; reason: 'DONE' };

/** 执行今日签到：连签递增（隔天没签从第 1 天重新算），发奖并记入当月日历 */
export function applyCheckin(wallet: Wallet, today: string = todayKey()): CheckinResult {
  const w = normalizeWallet(wallet);
  if (w.lastCheckin === today) return { ok: false, reason: 'DONE' };
  const streak = w.lastCheckin === shiftDateKey(today, -1) ? w.streak + 1 : 1;
  const day = ((streak - 1) % CHECKIN_REWARDS.length) + 1;
  const reward = CHECKIN_REWARDS[day - 1];
  const checkins = w.checkins.filter((d) => d !== today);
  checkins.push(today);
  checkins.sort();
  const next: Wallet = {
    ...w,
    coins: Math.min(MAX_COINS, w.coins + reward),
    lastCheckin: today,
    streak,
    checkins: checkins.slice(-CHECKIN_KEEP),
  };
  return { ok: true, wallet: next, reward, streak, day };
}

/* ---------- 联机对局奖励：和真人玩一局 +1 币，每天最多 10 个 ---------- */

/** 「今天」已通过联机对局拿到的币数（不是今天的记录一律按 0） */
export function playCoinsToday(wallet: Wallet, today: string = todayKey()): number {
  const w = normalizeWallet(wallet);
  return w.playDate === today ? w.playCount : 0;
}

export type PlayRewardResult =
  | { ok: true; wallet: Wallet; reward: number; todayCount: number }
  | { ok: false; reason: 'CAP' };

/**
 * 发放一局「和真人玩完一局」的奖励：+1 币（PLAY_COIN_REWARD）；
 * 每天最多拿 DAILY_PLAY_COIN_CAP 个，跨天自动重新计数。
 */
export function applyPlayReward(wallet: Wallet, today: string = todayKey()): PlayRewardResult {
  const w = normalizeWallet(wallet);
  const count = w.playDate === today ? w.playCount : 0;
  if (count >= DAILY_PLAY_COIN_CAP) return { ok: false, reason: 'CAP' };
  const nextCount = count + 1;
  return {
    ok: true,
    wallet: { ...w, coins: Math.min(MAX_COINS, w.coins + PLAY_COIN_REWARD), playDate: today, playCount: nextCount },
    reward: PLAY_COIN_REWARD,
    todayCount: nextCount,
  };
}

/**
 * 联机房间快照是否算「和真人打完一局」：
 *  - 房间已结束（ended === true 或 status === 'ended'）；
 *  - 自己（isSelf）是真人且没有离开；
 *  - 场上至少还有另一位真人（未离开的真人 ≥ 2）—— 单人对人机不算。
 */
export function isHumanFinishedRoom(room: any): boolean {
  if (!room || typeof room !== 'object') return false;
  if (!(room.ended === true || room.status === 'ended')) return false;
  const members: any[] = Array.isArray(room.members) ? room.members : [];
  const self = members.find((m) => m && m.isSelf);
  if (!self || self.isBot || self.left) return false;
  const humans = members.filter((m) => m && !m.isBot && !m.left);
  return humans.length >= 2;
}

export type PlayAwardDecision =
  | { key: string; wallet: Wallet; reward: number; todayCount: number }
  | { key: string; capped: true };

/**
 * 看一次云函数返回要不要发「联机对局奖励」：
 *  - 不是已结束的多人（含真人）房间 / 这一局（房号:开局时间戳）发过了 → null；
 *  - 今天已经拿满 10 个 → { key, capped: true }（记录 key，避免反复算）；
 *  - 否则发 1 个币，返回新钱包。
 */
export function decidePlayAward(
  res: any,
  awardedKeys: string[],
  wallet: Wallet,
  today: string = todayKey(),
): PlayAwardDecision | null {
  if (!res || res.ok === false || !res.room) return null;
  const room = res.room;
  if (!isHumanFinishedRoom(room)) return null;
  const key = `${String(room.code || '')}:${Number(room.startedAt) || 0}`;
  if (!key || key === ':' || awardedKeys.indexOf(key) >= 0) return null;
  const r = applyPlayReward(wallet, today);
  if (!r.ok) return { key, capped: true };
  return { key, wallet: r.wallet, reward: r.reward, todayCount: r.todayCount };
}

/* ---------- 集市：购买 / 使用 ---------- */

export type BuyResult =
  | { ok: true; wallet: Wallet; item: ShopItem; unlocked?: string; shards?: number }
  | { ok: false; error: 'BAD_ITEM' | 'ALREADY' | 'NO_COINS' | 'MAXED' };

/** 购买商品：扣币入包；每买 1 枚主题碎片累计进度 +1，达到档位自动解锁对应星愿奖励（每次最多跨一档） */
export function buyItem(wallet: Wallet, itemId: string): BuyResult {
  const w = normalizeWallet(wallet);
  const item = getShopItem(itemId);
  if (!item || item.unlockOnly) return { ok: false, error: 'BAD_ITEM' };
  if (item.cat === 'shard') {
    if (w.shards >= SHARD_MAX) return { ok: false, error: 'MAXED' };
    if (w.coins < item.price) return { ok: false, error: 'NO_COINS' };
    const before = w.shards;
    const shards = Math.min(SHARD_MAX, before + 1);
    const owned = w.owned.slice();
    let unlocked: string | undefined;
    for (const m of SHARD_MILESTONES) {
      if (m.at > before && m.at <= shards && owned.indexOf(m.id) < 0) {
        owned.push(m.id);
        unlocked = m.id;
      }
    }
    return { ok: true, wallet: { ...w, coins: w.coins - item.price, shards, owned }, item, unlocked, shards };
  }
  if (w.owned.indexOf(itemId) >= 0) return { ok: false, error: 'ALREADY' };
  if (w.coins < item.price) return { ok: false, error: 'NO_COINS' };
  return {
    ok: true,
    wallet: { ...w, coins: w.coins - item.price, owned: w.owned.concat(itemId) },
    item,
  };
}

export type EquipResult =
  | { ok: true; wallet: Wallet; item: ShopItem; equipped: boolean }
  | { ok: false; error: 'BAD_ITEM' | 'NOT_OWNED' | 'NOT_EQUIPPABLE' };

/**
 * 使用 / 卸下已拥有的装扮：
 *  - 头像框：点已佩戴的再点一次 → 卸下；否则换上；
 *  - 桌布：同上；
 *  - 头像（普通头像 / 限定头像）：由调用方写入 profile.avatar（这里返回 NOT_EQUIPPABLE，避免两处状态不一致）；
 *  - 主题碎片：不是装扮。
 */
export function toggleEquip(wallet: Wallet, itemId: string): EquipResult {
  const w = normalizeWallet(wallet);
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'BAD_ITEM' };
  if (w.owned.indexOf(itemId) < 0) return { ok: false, error: 'NOT_OWNED' };
  if (item.cat === 'frame') {
    const equipped = w.frame !== itemId;
    return { ok: true, wallet: { ...w, frame: equipped ? itemId : '' }, item, equipped };
  }
  if (item.cat === 'table') {
    const equipped = w.table !== itemId;
    return { ok: true, wallet: { ...w, table: equipped ? itemId : '' }, item, equipped };
  }
  return { ok: false, error: 'NOT_EQUIPPABLE' };
}

/** 某商品当前是否正在使用（限定头像以 profile.avatar 为准） */
export function isItemInUse(wallet: Wallet, itemId: string, avatar: string): boolean {
  const w = normalizeWallet(wallet);
  const item = getShopItem(itemId);
  if (!item) return false;
  if (item.cat === 'frame') return w.frame === itemId;
  if (item.cat === 'table') return w.table === itemId;
  if (item.cat === 'avatar' || item.cat === 'preset') return avatar === itemId;
  return false;
}
