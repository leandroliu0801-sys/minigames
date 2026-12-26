/**
 * S23 钱包与装扮回归测试
 * 覆盖：货币/集市主题命名、钱包归一化、每日签到（连续/断签/同日重复）、当月日历矩阵、
 * 集市购买（余额不足/重复/碎片集满解锁限定头像框）、普通头像付费（狐狸/猫/熊猫免费、其余 9 个要兑换）、
 * 联机对局奖励（和真人打完一局 +1 币、每天最多 10 个、跨天重置）、装扮佩戴与卸下、限定头像归一化、
 * decideProfile 钱包合并策略（本机空钱包沿用云端、本机优先回推）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CHECKIN_REWARDS,
  DAILY_PLAY_COIN_CAP,
  FREE_AVATAR_IDS,
  LIMITED_AVATAR_IDS,
  PAID_AVATAR_IDS,
  PLAY_COIN_REWARD,
  SHARD_ITEM_ID,
  SHARD_MAX,
  SHARD_MILESTONES,
  SHARD_UNLOCK_AT,
  WISH_AVATAR_ID,
  WISH_FRAME_ID,
  WISH_FRAME_PLUS_ID,
  WISH_TABLE_ID,
  applyCheckin,
  applyPlayReward,
  buyItem,
  decidePlayAward,
  isHumanFinishedRoom,
  canCheckin,
  currencyName,
  currentStreak,
  emptyWallet,
  getShopItem,
  isFreeAvatar,
  isItemInUse,
  isPaidAvatar,
  isWalletEmpty,
  marketName,
  monthGrid,
  nextCheckinReward,
  nextShardMilestone,
  normalizeWallet,
  playCoinsToday,
  shardMilestones,
  shardTier,
  shopItemsByCat,
  shiftDateKey,
  toggleEquip,
  type Wallet,
} from '../../apps/minigame/src/user/wallet.ts';
import { decideProfile, normalizeAvatar, sameWallet, type UserProfile } from '../../apps/minigame/src/user/profile.ts';

function walletWith(patch: Partial<Wallet>): Wallet {
  return { ...emptyWallet(), ...patch };
}

describe('S23 钱包基础', () => {
  it('货币名 / 集市名随主题切换', () => {
    expect(currencyName('cat_patisserie')).toBe('奶油星');
    expect(currencyName('classic_grid')).toBe('银蛇币');
    expect(currencyName('unknown')).toBe('奶油星');
    expect(marketName('cat_patisserie')).toBe('喵喵集市');
    expect(marketName('classic_grid')).toBe('宝物商城');
  });

  it('集市目录：分类齐全、各分类含星愿进度解锁的奖励、限定头像 id 对齐', () => {
    expect(shopItemsByCat('frame').map((x) => x.id)).toEqual([
      'frame_cream',
      'frame_berry',
      'frame_star',
      WISH_FRAME_ID,
      WISH_FRAME_PLUS_ID,
    ]);
    expect(shopItemsByCat('table').map((x) => x.id)).toEqual(['table_gingham', 'table_starry', WISH_TABLE_ID]);
    expect(shopItemsByCat('avatar').map((x) => x.id).sort()).toEqual([...LIMITED_AVATAR_IDS].sort());
    expect(shopItemsByCat('shard').map((x) => x.id)).toEqual([SHARD_ITEM_ID]);
    const rewardIds = SHARD_MILESTONES.map((m) => m.id);
    for (const it of shopItemsByCat('avatar').concat(shopItemsByCat('table'), shopItemsByCat('frame'))) {
      if (rewardIds.indexOf(it.id) >= 0) {
        expect(it.unlockOnly).toBe(true);
        expect(it.price).toBe(0);
      } else {
        expect(it.price).toBeGreaterThan(0);
        expect(it.unlockOnly).toBeFalsy();
      }
      expect(getShopItem(it.id)?.id).toBe(it.id);
    }
    expect(getShopItem('not_exists')).toBeNull();
  });

  it('normalizeWallet：非法字段回落默认、未知 id 过滤、未拥有的佩戴清空', () => {
    const w = normalizeWallet({
      coins: -20,
      streak: 99999,
      lastCheckin: 'bad-date',
      checkins: ['2026-12-02', '2026-12-01', '2026-12-02', 'x', 123],
      owned: ['frame_cream', 'hack_item', 42],
      frame: 'frame_star',
      table: 'frame_cream',
      shards: 99,
    });
    expect(w.coins).toBe(0);
    expect(w.checkins).toEqual(['2026-12-01', '2026-12-02']);
    expect(w.lastCheckin).toBe('2026-12-02');
    expect(w.streak).toBe(9999);
    // 碎片封顶 SHARD_MAX=15，累计到顶后四档星愿奖励自动补齐
    expect(w.shards).toBe(SHARD_MAX);
    expect(w.owned).toEqual(['frame_cream', ...SHARD_MILESTONES.map((m) => m.id)]);
    expect(w.frame).toBe('');
    expect(w.table).toBe('');
    expect(normalizeWallet(null)).toEqual(emptyWallet());
    expect(normalizeWallet('oops')).toEqual(emptyWallet());
    expect(isWalletEmpty(emptyWallet())).toBe(true);
    expect(isWalletEmpty(walletWith({ coins: 1 }))).toBe(false);
  });

  it('normalizeWallet：已拥有才允许佩戴 / 使用；桌布不能填进头像框位', () => {
    const w = normalizeWallet({ coins: 100, owned: ['frame_berry', 'table_gingham'], frame: 'frame_berry', table: 'table_gingham' });
    expect(w.frame).toBe('frame_berry');
    expect(w.table).toBe('table_gingham');
    const bad = normalizeWallet({ owned: ['frame_cream'], frame: 'table_gingham', table: 'frame_cream' });
    expect(bad.frame).toBe('');
    expect(bad.table).toBe('');
  });

  it('S23 返工：普通头像 12 个里只有狐狸/小猫/熊猫免费，其余 9 个都要兑换（在售、有价格）', () => {
    expect([...FREE_AVATAR_IDS].sort()).toEqual(['cat', 'fox', 'panda']);
    expect(PAID_AVATAR_IDS.length).toBe(9);
    // 免费与付费正好不重不漏地覆盖 12 个普通头像
    const all = [...FREE_AVATAR_IDS, ...PAID_AVATAR_IDS].slice().sort();
    expect(all).toEqual(['cat', 'fox', 'frog', 'koala', 'lion', 'octopus', 'panda', 'penguin', 'rabbit', 'tiger', 'unicorn', 'whale']);
    const onSale = shopItemsByCat('preset').map((x) => x.id).sort();
    expect(onSale).toEqual([...PAID_AVATAR_IDS].sort());
    for (const id of PAID_AVATAR_IDS) {
      expect(isPaidAvatar(id)).toBe(true);
      expect(isFreeAvatar(id)).toBe(false);
      const item = getShopItem(id);
      expect(item && item.cat).toBe('preset');
      expect(item && item.price).toBeGreaterThan(0);
      // 头像图片已入包
      const f = path.join(process.cwd(), 'apps/minigame/src/images/avatars', `${id}.png`);
      expect(fs.existsSync(f)).toBe(true);
    }
    for (const id of FREE_AVATAR_IDS) {
      expect(isFreeAvatar(id)).toBe(true);
      expect(isPaidAvatar(id)).toBe(false);
      expect(getShopItem(id)).toBeNull();
    }
  });

  it('五张限定头像图片已入包（144px PNG）', () => {
    for (const id of LIMITED_AVATAR_IDS) {
      const f = path.join(process.cwd(), 'apps/minigame/src/images/avatars', `${id}.png`);
      expect(fs.existsSync(f)).toBe(true);
      expect(fs.statSync(f).size).toBeGreaterThan(2000);
    }
    expect([...LIMITED_AVATAR_IDS]).toContain(WISH_AVATAR_ID);
  });
});

describe('S23 每日签到', () => {
  it('首次签到：第 1 天奖励 5，连签 1 天，记入日历', () => {
    const res = applyCheckin(emptyWallet(), '2026-12-26');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.reward).toBe(CHECKIN_REWARDS[0]);
    expect(res.streak).toBe(1);
    expect(res.day).toBe(1);
    expect(res.wallet.coins).toBe(5);
    expect(res.wallet.lastCheckin).toBe('2026-12-26');
    expect(res.wallet.checkins).toEqual(['2026-12-26']);
    expect(canCheckin(res.wallet, '2026-12-26')).toBe(false);
    expect(canCheckin(res.wallet, '2026-12-27')).toBe(true);
  });

  it('同一天重复签到 → DONE 且钱包不变', () => {
    const first = applyCheckin(emptyWallet(), '2026-12-26');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const again = applyCheckin(first.wallet, '2026-12-26');
    expect(again.ok).toBe(false);
    if (again.ok) return;
    expect(again.reason).toBe('DONE');
  });

  it('连签 7 天奖励按 5/5/8/8/10/10/20 发放，第 8 天回到第 1 档且连签继续累计', () => {
    let w = emptyWallet();
    const rewards: number[] = [];
    let day = '2026-12-01';
    for (let i = 0; i < 7; i += 1) {
      const r = applyCheckin(w, day);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      rewards.push(r.reward);
      w = r.wallet;
      day = shiftDateKey(day, 1);
    }
    expect(rewards).toEqual([...CHECKIN_REWARDS]);
    expect(w.coins).toBe(66);
    expect(w.streak).toBe(7);
    const next = applyCheckin(w, day);
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(next.reward).toBe(CHECKIN_REWARDS[0]);
    expect(next.streak).toBe(8);
    expect(next.day).toBe(1);
  });

  it('断签：昨天没签 → 连签清零、今天从第 1 天奖励重新算', () => {
    const w = walletWith({ coins: 10, lastCheckin: '2026-12-24', streak: 4, checkins: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'] });
    expect(currentStreak(w, '2026-12-26')).toBe(0);
    expect(nextCheckinReward(w, '2026-12-26')).toBe(CHECKIN_REWARDS[0]);
    const res = applyCheckin(w, '2026-12-26');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.streak).toBe(1);
    expect(res.reward).toBe(CHECKIN_REWARDS[0]);
    expect(res.wallet.coins).toBe(15);
  });

  it('昨天签过 → 连签仍在延续；今日已签时 nextCheckinReward = 0', () => {
    const w = walletWith({ lastCheckin: '2026-12-25', streak: 3, checkins: ['2026-12-23', '2026-12-24', '2026-12-25'] });
    expect(currentStreak(w, '2026-12-26')).toBe(3);
    expect(nextCheckinReward(w, '2026-12-26')).toBe(CHECKIN_REWARDS[3]);
    const done = applyCheckin(w, '2026-12-26');
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(nextCheckinReward(done.wallet, '2026-12-26')).toBe(0);
    expect(currentStreak(done.wallet, '2026-12-26')).toBe(4);
  });

  it('monthGrid：2026 年 12 月（周二开始，31 天）5 行、周日开头；闰年 2 月 29 天', () => {
    const rows = monthGrid(2026, 11);
    expect(rows.length).toBe(5);
    expect(rows.every((r) => r.length === 7)).toBe(true);
    expect(rows[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(rows[4][0]).toBe('2026-12-27');
    expect(rows[4][4]).toBe('2026-12-31');
    expect(rows[4][5]).toBeNull();
    const feb = monthGrid(2024, 1);
    const days = feb.reduce((n, r) => n + r.filter(Boolean).length, 0);
    expect(days).toBe(29);
    const feb2026 = monthGrid(2026, 1);
    expect(feb2026.reduce((n, r) => n + r.filter(Boolean).length, 0)).toBe(28);
  });

  it('shiftDateKey 跨月 / 跨年正确', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDateKey('2024-03-01', -1)).toBe('2024-02-29');
  });
});

describe('S23 集市购买与佩戴', () => {
  it('余额不足 → NO_COINS；不可直接购买的星愿环 → BAD_ITEM', () => {
    const poor = walletWith({ coins: 10 });
    expect(buyItem(poor, 'frame_cream')).toEqual({ ok: false, error: 'NO_COINS' });
    expect(buyItem(walletWith({ coins: 999 }), WISH_FRAME_ID)).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(buyItem(walletWith({ coins: 999 }), 'nope')).toEqual({ ok: false, error: 'BAD_ITEM' });
  });

  it('购买成功：扣币入包；重复购买 → ALREADY', () => {
    const r = buyItem(walletWith({ coins: 100 }), 'frame_cream');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.wallet.coins).toBe(60);
    expect(r.wallet.owned).toContain('frame_cream');
    expect(buyItem(r.wallet, 'frame_cream')).toEqual({ ok: false, error: 'ALREADY' });
  });

  it('主题碎片：每枚 15，累计 3→7→11→15 枚依次解锁头像框 / 星愿环头像 / 升级头像框 / 星愿环桌布（累计不清零）', () => {
    let w = walletWith({ coins: 15 * 20 });
    const unlocks: Record<number, string | undefined> = {};
    for (let i = 1; i <= SHARD_MAX; i += 1) {
      const r = buyItem(w, SHARD_ITEM_ID);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.wallet.shards).toBe(i);
      unlocks[i] = r.unlocked;
      w = r.wallet;
    }
    expect(SHARD_MILESTONES.map((m) => m.at)).toEqual([3, 7, 11, 15]);
    expect(unlocks[3]).toBe(WISH_FRAME_ID);
    expect(unlocks[7]).toBe(WISH_AVATAR_ID);
    expect(unlocks[11]).toBe(WISH_FRAME_PLUS_ID);
    expect(unlocks[15]).toBe(WISH_TABLE_ID);
    for (const i of [1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]) expect(unlocks[i]).toBeUndefined();
    expect(w.shards).toBe(SHARD_MAX);
    expect(w.coins).toBe(15 * 20 - SHARD_MAX * 15);
    for (const m of SHARD_MILESTONES) expect(w.owned).toContain(m.id);
    // 全部解锁后再买碎片 → MAXED；余额不足 → NO_COINS
    expect(buyItem(w, SHARD_ITEM_ID)).toEqual({ ok: false, error: 'MAXED' });
    expect(buyItem(walletWith({ coins: 0 }), SHARD_ITEM_ID)).toEqual({ ok: false, error: 'NO_COINS' });
    // 星愿奖励不可直接购买 → BAD_ITEM
    expect(buyItem(walletWith({ coins: 999 }), WISH_FRAME_ID)).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(buyItem(walletWith({ coins: 999 }), WISH_AVATAR_ID)).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(buyItem(walletWith({ coins: 999 }), WISH_FRAME_PLUS_ID)).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(buyItem(walletWith({ coins: 999 }), WISH_TABLE_ID)).toEqual({ ok: false, error: 'BAD_ITEM' });
  });

  it('旧数据迁移：已拥有星愿环头像框且 shards 0~2（旧版下一档进度）→ 累计值 3~5，重复归一化结果不变', () => {
    const w1 = normalizeWallet({ owned: [WISH_FRAME_ID], shards: 2, frame: WISH_FRAME_ID });
    expect(w1.shards).toBe(5);
    expect(w1.owned).toEqual([WISH_FRAME_ID]);
    expect(w1.frame).toBe(WISH_FRAME_ID);
    const again = normalizeWallet(w1);
    expect(again.shards).toBe(5);
    expect(again.owned).toEqual([WISH_FRAME_ID]);
    expect(normalizeWallet({ owned: [WISH_FRAME_ID], shards: 0 }).shards).toBe(3);
    // 没拥有头像框时 0~2 就是第一档进度
    expect(normalizeWallet({ shards: 2 }).shards).toBe(2);
    // 累计值达到档位自动补记奖励
    const w7 = normalizeWallet({ shards: 7 });
    expect(w7.shards).toBe(7);
    expect(w7.owned).toEqual([WISH_FRAME_ID, WISH_AVATAR_ID]);
    // 拥有奖励反推累计值
    const wPlus = normalizeWallet({ owned: [WISH_FRAME_PLUS_ID] });
    expect(wPlus.shards).toBe(11);
    expect(wPlus.owned.slice().sort()).toEqual([WISH_FRAME_ID, WISH_AVATAR_ID, WISH_FRAME_PLUS_ID].sort());
  });

  it('星愿进度：四档节点 3/7/11/15，nextShardMilestone / shardTier 正确', () => {
    expect(SHARD_MAX).toBe(15);
    expect(SHARD_UNLOCK_AT).toBe(3);
    expect(shardTier(emptyWallet())).toBe(0);
    expect(nextShardMilestone(emptyWallet())).toMatchObject({ at: 3, left: 3, achieved: false, tier: 1 });
    const w = walletWith({ shards: 5 });
    const list = shardMilestones(w);
    expect(list.map((m) => m.achieved)).toEqual([true, false, false, false]);
    expect(list.map((m) => m.left)).toEqual([0, 2, 6, 10]);
    expect(nextShardMilestone(w)).toMatchObject({ at: 7, left: 2, tier: 2 });
    expect(shardTier(w)).toBe(1);
    expect(shardTier(walletWith({ shards: 11 }))).toBe(3);
    expect(nextShardMilestone(walletWith({ shards: SHARD_MAX }))).toBeNull();
    expect(shardTier(walletWith({ shards: SHARD_MAX }))).toBe(4);
  });

  it('星愿奖励可佩戴：升级头像框 / 星愿环桌布走 toggleEquip；星愿环头像由 profile.avatar 接管', () => {
    const w = normalizeWallet(walletWith({ shards: SHARD_MAX }));
    expect(w.owned).toContain(WISH_FRAME_PLUS_ID);
    expect(w.owned).toContain(WISH_TABLE_ID);
    expect(w.owned).toContain(WISH_AVATAR_ID);
    const f = toggleEquip(w, WISH_FRAME_PLUS_ID);
    expect(f.ok && f.wallet.frame).toBe(WISH_FRAME_PLUS_ID);
    const t = toggleEquip(w, WISH_TABLE_ID);
    expect(t.ok && t.wallet.table).toBe(WISH_TABLE_ID);
    expect(toggleEquip(w, WISH_AVATAR_ID)).toEqual({ ok: false, error: 'NOT_EQUIPPABLE' });
    expect(isItemInUse(w, WISH_AVATAR_ID, WISH_AVATAR_ID)).toBe(true);
    expect(isItemInUse(w, WISH_FRAME_PLUS_ID, '')).toBe(false);
  });

  it('头像框 / 桌布：佩戴与再点卸下；限定头像不可用 toggleEquip（由资料头像字段接管）', () => {
    const w = walletWith({ owned: ['frame_berry', 'table_starry', 'lim_star_owl'] });
    const on = toggleEquip(w, 'frame_berry');
    expect(on.ok).toBe(true);
    if (!on.ok) return;
    expect(on.equipped).toBe(true);
    expect(on.wallet.frame).toBe('frame_berry');
    expect(isItemInUse(on.wallet, 'frame_berry', '')).toBe(true);
    const off = toggleEquip(on.wallet, 'frame_berry');
    expect(off.ok && off.wallet.frame).toBe('');
    if (off.ok) expect(off.equipped).toBe(false);
    const tableOn = toggleEquip(w, 'table_starry');
    expect(tableOn.ok && tableOn.wallet.table).toBe('table_starry');
    const av = toggleEquip(w, 'lim_star_owl');
    expect(av).toEqual({ ok: false, error: 'NOT_EQUIPPABLE' });
    expect(toggleEquip(w, 'frame_cream')).toEqual({ ok: false, error: 'NOT_OWNED' });
    expect(toggleEquip(w, 'nope')).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(isItemInUse(w, 'lim_star_owl', 'lim_star_owl')).toBe(true);
    expect(isItemInUse(w, 'frame_cream', '')).toBe(false);
  });
});

describe('S23 返工：联机对局奖励（和真人玩一局 +1 币，每天最多 10 个）', () => {
  it('首次奖励：+1 币并记录今日次数', () => {
    const r = applyPlayReward(emptyWallet(), '2026-12-26');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reward).toBe(PLAY_COIN_REWARD);
    expect(r.reward).toBe(1);
    expect(r.wallet.coins).toBe(1);
    expect(r.wallet.playDate).toBe('2026-12-26');
    expect(r.wallet.playCount).toBe(1);
    expect(r.todayCount).toBe(1);
    expect(playCoinsToday(r.wallet, '2026-12-26')).toBe(1);
    expect(playCoinsToday(r.wallet, '2026-12-27')).toBe(0);
  });

  it('一天最多 10 个：第 11 局起返回 CAP 且钱包不变', () => {
    let w = emptyWallet();
    for (let i = 1; i <= DAILY_PLAY_COIN_CAP; i += 1) {
      const r = applyPlayReward(w, '2026-12-26');
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.todayCount).toBe(i);
      w = r.wallet;
    }
    expect(w.coins).toBe(DAILY_PLAY_COIN_CAP);
    expect(w.playCount).toBe(DAILY_PLAY_COIN_CAP);
    const capped = applyPlayReward(w, '2026-12-26');
    expect(capped).toEqual({ ok: false, reason: 'CAP' });
  });

  it('跨天自动重新计数；昨天次数不会算进今天', () => {
    const w = walletWith({ coins: 10, playDate: '2026-12-26', playCount: 10 });
    expect(playCoinsToday(w, '2026-12-26')).toBe(10);
    expect(playCoinsToday(w, '2026-12-27')).toBe(0);
    const next = applyPlayReward(w, '2026-12-27');
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(next.wallet.coins).toBe(11);
    expect(next.wallet.playDate).toBe('2026-12-27');
    expect(next.wallet.playCount).toBe(1);
  });

  it('normalizeWallet：playCount 封顶 10、没有日期时清零、日期必须合法', () => {
    const w = normalizeWallet({ playDate: '2026-12-26', playCount: 99 });
    expect(w.playCount).toBe(DAILY_PLAY_COIN_CAP);
    const noDate = normalizeWallet({ playCount: 5 });
    expect(noDate.playDate).toBe('');
    expect(noDate.playCount).toBe(0);
    const bad = normalizeWallet({ playDate: 'yesterday', playCount: 3 });
    expect(bad.playDate).toBe('');
    expect(bad.playCount).toBe(0);
  });

  it('只有联机奖励记录也算钱包非空（避免被云端空钱包覆盖）', () => {
    expect(isWalletEmpty(walletWith({ playDate: '2026-12-26', playCount: 1 }))).toBe(false);
  });
});

describe('S23 返工：联机房间快照 → 发奖判定', () => {
  const human = (extra: Record<string, unknown> = {}) => ({ isBot: false, left: false, ...extra });
  const endedRoom = (members: any[], extra: Record<string, unknown> = {}) => ({
    code: '123456',
    startedAt: 1700000000000,
    endedAt: 1700000100000,
    ended: true,
    status: 'ended',
    members,
    ...extra,
  });

  it('isHumanFinishedRoom：已结束 + 自己与另一位真人都在 → true', () => {
    const room = endedRoom([human({ isSelf: true }), human()]);
    expect(isHumanFinishedRoom(room)).toBe(true);
    // 两位真人 + 机器人
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true }), human(), { isBot: true }]))).toBe(true);
  });

  it('isHumanFinishedRoom：单人对人机 / 只有自己 / 还没结束 / 自己已离开 / 另一位真人已离开 → false', () => {
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true }), { isBot: true }]))).toBe(false);
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true })]))).toBe(false);
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true }), human()], { ended: false, status: 'playing' }))).toBe(false);
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true, left: true }), human()]))).toBe(false);
    expect(isHumanFinishedRoom(endedRoom([human({ isSelf: true }), human({ left: true })]))).toBe(false);
    expect(isHumanFinishedRoom(null)).toBe(false);
    expect(isHumanFinishedRoom({})).toBe(false);
  });

  it('decidePlayAward：第一次结束的快照 → +1 币并给出 key；同一局再次 sync 不再发', () => {
    const res = { ok: true, room: endedRoom([human({ isSelf: true }), human()]) };
    const d = decidePlayAward(res, [], emptyWallet(), '2026-12-26');
    expect(d && 'wallet' in d).toBe(true);
    if (!d || !('wallet' in d)) return;
    expect(d.key).toBe('123456:1700000000000');
    expect(d.reward).toBe(1);
    expect(d.wallet.coins).toBe(1);
    expect(d.todayCount).toBe(1);
    // 同一局再来一次（已记录 key）→ null
    expect(decidePlayAward(res, [d.key], d.wallet, '2026-12-26')).toBeNull();
  });

  it('decidePlayAward：人机局 / 未结束 / 失败响应 → null；拿满 10 个后返回 capped', () => {
    const botRes = { ok: true, room: endedRoom([human({ isSelf: true }), { isBot: true }]) };
    expect(decidePlayAward(botRes, [], emptyWallet(), '2026-12-26')).toBeNull();
    const playing = { ok: true, room: endedRoom([human({ isSelf: true }), human()], { ended: false, status: 'playing' }) };
    expect(decidePlayAward(playing, [], emptyWallet(), '2026-12-26')).toBeNull();
    expect(decidePlayAward({ ok: false, error: 'ROOM_ENDED' }, [], emptyWallet(), '2026-12-26')).toBeNull();
    expect(decidePlayAward({ ok: true, room: null }, [], emptyWallet(), '2026-12-26')).toBeNull();
    const cappedWallet = walletWith({ coins: 10, playDate: '2026-12-26', playCount: DAILY_PLAY_COIN_CAP });
    const capped = decidePlayAward(
      { ok: true, room: endedRoom([human({ isSelf: true }), human()], { code: '654321' }) },
      [],
      cappedWallet,
      '2026-12-26',
    );
    expect(capped).toEqual({ key: '654321:1700000000000', capped: true });
  });
});

describe('S23 返工：普通头像兑换与佩戴', () => {
  it('免费头像不能买（不在售）；付费普通头像扣币入包、可重复检测', () => {
    expect(buyItem(walletWith({ coins: 999 }), 'fox')).toEqual({ ok: false, error: 'BAD_ITEM' });
    expect(buyItem(walletWith({ coins: 999 }), 'panda')).toEqual({ ok: false, error: 'BAD_ITEM' });
    const poor = buyItem(walletWith({ coins: 10 }), 'lion');
    expect(poor).toEqual({ ok: false, error: 'NO_COINS' });
    const r = buyItem(walletWith({ coins: 100, owned: ['frame_cream'], frame: 'frame_cream' }), 'lion');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.wallet.coins).toBe(40);
    expect(r.wallet.owned).toContain('lion');
    expect(r.wallet.owned).toContain('frame_cream');
    expect(r.wallet.frame).toBe('frame_cream');
    expect(buyItem(r.wallet, 'lion')).toEqual({ ok: false, error: 'ALREADY' });
  });

  it('普通头像与限定头像一样：佩戴状态看 profile.avatar，toggleEquip 返回 NOT_EQUIPPABLE', () => {
    const w = walletWith({ owned: ['frog'] });
    expect(toggleEquip(w, 'frog')).toEqual({ ok: false, error: 'NOT_EQUIPPABLE' });
    expect(toggleEquip(w, 'lion')).toEqual({ ok: false, error: 'NOT_OWNED' });
    expect(isItemInUse(w, 'frog', 'frog')).toBe(true);
    expect(isItemInUse(w, 'frog', 'cat')).toBe(false);
  });

  it('normalizeWallet：已拥有列表接受付费普通头像 id', () => {
    const w = normalizeWallet({ coins: 5, owned: ['frog', 'lion', 'nope'] });
    expect(w.owned).toEqual(['frog', 'lion']);
  });
});

describe('S23 资料与钱包合并', () => {
  const cloudWallet = { coins: 30, lastCheckin: '2026-12-25', streak: 2, checkins: ['2026-12-24', '2026-12-25'], owned: ['frame_cream'], frame: 'frame_cream', table: '', shards: 1 };

  it('normalizeAvatar：接受普通头像与限定头像，其它仍为 null', () => {
    expect(normalizeAvatar('lim_cream_chef')).toBe('lim_cream_chef');
    expect(normalizeAvatar('lim_star_owl')).toBe('lim_star_owl');
    expect(normalizeAvatar('cat')).toBe('cat');
    expect(normalizeAvatar('lim_unknown')).toBeNull();
  });

  it('本机钱包为空（旧版本升级 / 新设备）+ 云端有钱包 → 沿用云端钱包且无需回推', () => {
    const local: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: 'classic_grid', wallet: emptyWallet(), updatedAt: 100 };
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', theme: 'classic_grid', wallet: cloudWallet }, true);
    expect(r.profile.wallet.coins).toBe(30);
    expect(r.profile.wallet.frame).toBe('frame_cream');
    expect(r.profile.wallet.checkins).toEqual(['2026-12-24', '2026-12-25']);
    expect(sameWallet(r.profile.wallet, normalizeWallet(cloudWallet))).toBe(true);
    expect(r.shouldPush).toBe(false);
  });

  it('本机有签到进度、云端还是旧的 → 本机钱包优先并回推云端', () => {
    const localWallet = walletWith({ coins: 18, lastCheckin: '2026-12-26', streak: 3, checkins: ['2026-12-24', '2026-12-25', '2026-12-26'] });
    const local: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: '', wallet: localWallet, updatedAt: 100 };
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', theme: '', wallet: cloudWallet }, true);
    expect(r.profile.wallet.coins).toBe(18);
    expect(r.profile.wallet.checkins).toContain('2026-12-26');
    expect(r.shouldPush).toBe(true);
  });

  it('本机没资料、云端有资料和钱包 → 采用云端（换设备可找回装扮）', () => {
    const r = decideProfile(null, { nickname: '云端玩家', avatar: 'lim_cream_chef', theme: '', wallet: cloudWallet }, true);
    expect(r.profile.avatar).toBe('lim_cream_chef');
    expect(r.profile.wallet.owned).toContain('frame_cream');
    expect(r.profile.wallet.frame).toBe('frame_cream');
    expect(r.shouldPush).toBe(false);
  });
});
