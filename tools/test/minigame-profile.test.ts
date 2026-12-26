/**
 * S4 用户资料模块回归测试
 * 覆盖：昵称清洗 / 头像归一化与资源路径 / 默认昵称与随机昵称格式 /
 * 资料合并策略 decideProfile（本机优先并回推云端、本机为空采用云端、两边都空新建默认、云端缺失标记回推）。
 */
import { describe, expect, it } from 'vitest';
import {
  AVATAR_IDS,
  NICK_MAX,
  avatarSrc,
  decideProfile,
  defaultNickname,
  normalizeAvatar,
  normalizeThemeId,
  pickDefaultAvatar,
  randomNickname,
  sanitizeNickname,
  type UserProfile,
} from '../../apps/minigame/src/user/profile.ts';
import { FREE_AVATAR_IDS, PAID_AVATAR_IDS, emptyWallet } from '../../apps/minigame/src/user/wallet.ts';

describe('S4 用户资料纯函数', () => {
  it('sanitizeNickname：去控制字符/尖括号、去首尾空白、最多 12 字', () => {
    expect(sanitizeNickname('  甜点小喵  ')).toBe('甜点小喵');
    expect(sanitizeNickname('阿<明>\u0007')).toBe('阿明');
    expect(sanitizeNickname('一二三四五六七八九十甲乙丙')).toBe('一二三四五六七八九十甲乙');
    expect(Array.from(sanitizeNickname('一二三四五六七八九十甲乙丙')).length).toBe(NICK_MAX);
    expect(sanitizeNickname('   ')).toBe('');
    expect(sanitizeNickname(null)).toBe('');
    expect(sanitizeNickname(12 as unknown)).toBe('');
  });

  it('normalizeAvatar：空串=首字；合法 id 原样；非法返回 null', () => {
    expect(normalizeAvatar('')).toBe('');
    for (const id of AVATAR_IDS) expect(normalizeAvatar(id)).toBe(id);
    expect(normalizeAvatar('dragon')).toBeNull();
    expect(normalizeAvatar('🦊')).toBeNull();
    expect(normalizeAvatar(undefined)).toBeNull();
  });

  it('avatarSrc：首字返回空串，预设头像返回 images/avatars/<id>.png', () => {
    expect(avatarSrc('')).toBe('');
    expect(avatarSrc('cat')).toBe('images/avatars/cat.png');
    expect(avatarSrc('bad')).toBe('');
  });

  it('normalizeThemeId：空/缺省=未设置；合法主题 id 原样；非法值返回 null', () => {
    expect(normalizeThemeId('')).toBe('');
    expect(normalizeThemeId(undefined)).toBe('');
    expect(normalizeThemeId(null)).toBe('');
    expect(normalizeThemeId('classic_grid')).toBe('classic_grid');
    expect(normalizeThemeId('cat_patisserie')).toBe('cat_patisserie');
    expect(normalizeThemeId('Classic-Grid')).toBeNull();
    expect(normalizeThemeId(' 经典主题 ')).toBeNull();
    expect(normalizeThemeId(123 as unknown)).toBeNull();
    expect(normalizeThemeId('a'.repeat(33))).toBeNull();
  });

  it('defaultNickname / randomNickname / pickDefaultAvatar 格式', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(defaultNickname()).toMatch(/^玩家\d{4}$/);
      expect(randomNickname()).toMatch(/^[\u4e00-\u9fa5]{2}\d{2}$/);
      expect(AVATAR_IDS).toContain(pickDefaultAvatar() as (typeof AVATAR_IDS)[number]);
      // S23 返工：新用户默认头像只在免费头像（狐狸/小猫/熊猫）里取
      expect(FREE_AVATAR_IDS).toContain(pickDefaultAvatar() as (typeof FREE_AVATAR_IDS)[number]);
    }
  });
});

describe('S4 资料合并策略 decideProfile', () => {
  const local: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: 'classic_grid', wallet: emptyWallet(), updatedAt: 100 };

  it('本机已有资料且与云端一致 → 用本机、不回推', () => {
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', theme: 'classic_grid' }, true);
    expect(r.profile.nickname).toBe('甜点小喵');
    expect(r.profile.avatar).toBe('cat');
    expect(r.profile.theme).toBe('classic_grid');
    expect(r.shouldPush).toBe(false);
  });

  it('本机改过、云端还是旧值 → 用本机并回推云端（本机优先，含主题偏好）', () => {
    const r = decideProfile(local, { nickname: '玩家1234', avatar: 'fox', theme: 'cat_patisserie' }, true);
    expect(r.profile.nickname).toBe('甜点小喵');
    expect(r.profile.avatar).toBe('cat');
    expect(r.profile.theme).toBe('classic_grid');
    expect(r.shouldPush).toBe(true);
  });

  it('本机资料没记主题、云端记着 → 沿用云端主题（旧版本升级不丢主题）', () => {
    const legacyLocal: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: '', wallet: emptyWallet(), updatedAt: 100 };
    const r = decideProfile(legacyLocal, { nickname: '甜点小喵', avatar: 'cat', theme: 'classic_grid' }, true);
    expect(r.profile.theme).toBe('classic_grid');
    // 合并后与云端一致，无需回推
    expect(r.shouldPush).toBe(false);
  });

  it('本机没设主题且云端也没设 → 主题为空、与云端一致不回推', () => {
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', theme: '' }, true);
    expect(r.profile.theme).toBe('classic_grid');
    expect(r.shouldPush).toBe(true);
    const plain: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: '', wallet: emptyWallet(), updatedAt: 100 };
    const r2 = decideProfile(plain, { nickname: '甜点小喵', avatar: 'cat', theme: '' }, true);
    expect(r2.profile.theme).toBe('');
    expect(r2.shouldPush).toBe(false);
  });

  it('本机没有、云端有 → 采用云端资料（换设备/清缓存可找回，含主题偏好）', () => {
    const r = decideProfile(null, { nickname: '云端玩家', avatar: 'panda', theme: 'classic_grid' }, true);
    expect(r.profile.nickname).toBe('云端玩家');
    expect(r.profile.avatar).toBe('panda');
    expect(r.profile.theme).toBe('classic_grid');
    expect(r.shouldPush).toBe(false);
    // S23 返工：资料里不再有积分字段
    expect('points' in (r.profile as unknown as Record<string, unknown>)).toBe(false);
  });

  it('两边都没有（云可用）→ 新建默认资料并回推云端', () => {
    const r = decideProfile(null, null, true);
    expect(r.profile.nickname).toMatch(/^玩家\d{4}$/);
    expect(AVATAR_IDS).toContain(r.profile.avatar as (typeof AVATAR_IDS)[number]);
    expect(FREE_AVATAR_IDS).toContain(r.profile.avatar as (typeof FREE_AVATAR_IDS)[number]);
    expect(r.profile.theme).toBe('');
    expect(r.shouldPush).toBe(true);
  });

  it('云不可用（本机模式）→ 有本机用本机，没有则新建本机默认资料且不回推', () => {
    const a = decideProfile(local, null, false);
    expect(a.profile.nickname).toBe('甜点小喵');
    expect(a.shouldPush).toBe(false);
    const b = decideProfile(null, null, false);
    expect(b.profile.nickname).toMatch(/^玩家\d{4}$/);
    expect(b.profile.avatar).not.toBe('');
    expect(b.shouldPush).toBe(false);
  });

  it('云端资料字段脏数据 → 昵称清洗、非法头像降级为首字、非法主题降级为空', () => {
    const r = decideProfile(null, { nickname: ' 阿<明> ', avatar: 'nope', theme: 'BAD THEME!' }, true);
    expect(r.profile.nickname).toBe('阿明');
    expect(r.profile.avatar).toBe('');
    expect(r.profile.theme).toBe('');
  });
});

describe('S23 返工：付费普通头像的老用户兼容 + 云端赠币领取', () => {
  it('老用户已经选了付费普通头像（如狮子）→ 自动补记进已拥有并回推云端，不回溯扣币', () => {
    const oldLocal: UserProfile = { nickname: '小狮子', avatar: 'lion', theme: '', wallet: emptyWallet(), updatedAt: 100 };
    expect(PAID_AVATAR_IDS).toContain('lion');
    const r = decideProfile(oldLocal, { nickname: '小狮子', avatar: 'lion', wallet: emptyWallet() }, true);
    expect(r.profile.avatar).toBe('lion');
    expect(r.profile.wallet.owned).toContain('lion');
    expect(r.profile.wallet.coins).toBe(0);
    expect(r.shouldPush).toBe(true);
    expect(r.bonusAck).toBe(0);
  });

  it('免费头像（狐狸/小猫/熊猫）与首字不会被补记进已拥有', () => {
    for (const av of ['fox', 'cat', 'panda', '']) {
      const l: UserProfile = { nickname: '甜点小喵', avatar: av, theme: '', wallet: emptyWallet(), updatedAt: 100 };
      const r = decideProfile(l, { nickname: '甜点小喵', avatar: av, wallet: emptyWallet() }, true);
      expect(r.profile.wallet.owned).toEqual([]);
    }
  });

  it('云端有 pendingBonus → 叠加进钱包（本机已有进度也照加）并带 bonusAck 回推', () => {
    const lw = { ...emptyWallet(), coins: 5, lastCheckin: '2026-12-26', streak: 1, checkins: ['2026-12-26'] };
    const local: UserProfile = { nickname: '小狮子', avatar: 'panda', theme: '', wallet: lw, updatedAt: 100 };
    const r = decideProfile(local, { nickname: '小狮子', avatar: 'panda', wallet: lw, pendingBonus: 1000 }, true);
    expect(r.profile.wallet.coins).toBe(1005);
    expect(r.bonusAck).toBe(1000);
    expect(r.shouldPush).toBe(true);
  });

  it('本机为空、云端有钱包与 pendingBonus → 采用云端钱包再叠加赠币', () => {
    const cw = { ...emptyWallet(), coins: 20 };
    const r = decideProfile(null, { nickname: '小狮子', avatar: 'cat', wallet: cw, pendingBonus: 1000 }, true);
    expect(r.profile.wallet.coins).toBe(1020);
    expect(r.bonusAck).toBe(1000);
    expect(r.shouldPush).toBe(true);
  });

  it('没有 pendingBonus → bonusAck 为 0，不触发回推', () => {
    const local: UserProfile = { nickname: '甜点小喵', avatar: 'cat', theme: '', wallet: emptyWallet(), updatedAt: 100 };
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', wallet: emptyWallet(), pendingBonus: 0 }, true);
    expect(r.bonusAck).toBe(0);
    expect(r.shouldPush).toBe(false);
  });
});
