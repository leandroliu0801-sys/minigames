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
  pickDefaultAvatar,
  randomNickname,
  sanitizeNickname,
  type UserProfile,
} from '../../apps/minigame/src/user/profile.ts';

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

  it('defaultNickname / randomNickname / pickDefaultAvatar 格式', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(defaultNickname()).toMatch(/^玩家\d{4}$/);
      expect(randomNickname()).toMatch(/^[\u4e00-\u9fa5]{2}\d{2}$/);
      expect(AVATAR_IDS).toContain(pickDefaultAvatar() as (typeof AVATAR_IDS)[number]);
    }
  });
});

describe('S4 资料合并策略 decideProfile', () => {
  const local: UserProfile = { nickname: '甜点小喵', avatar: 'cat', points: 0, updatedAt: 100 };

  it('本机已有资料且与云端一致 → 用本机、不回推', () => {
    const r = decideProfile(local, { nickname: '甜点小喵', avatar: 'cat', points: 0 }, true);
    expect(r.profile.nickname).toBe('甜点小喵');
    expect(r.profile.avatar).toBe('cat');
    expect(r.shouldPush).toBe(false);
  });

  it('本机改过、云端还是旧值 → 用本机并回推云端（本机优先）', () => {
    const r = decideProfile(local, { nickname: '玩家1234', avatar: 'fox', points: 0 }, true);
    expect(r.profile.nickname).toBe('甜点小喵');
    expect(r.profile.avatar).toBe('cat');
    expect(r.shouldPush).toBe(true);
  });

  it('本机没有、云端有 → 采用云端资料（换设备/清缓存可找回）', () => {
    const r = decideProfile(null, { nickname: '云端玩家', avatar: 'panda', points: 30 }, true);
    expect(r.profile.nickname).toBe('云端玩家');
    expect(r.profile.avatar).toBe('panda');
    expect(r.profile.points).toBe(30);
    expect(r.shouldPush).toBe(false);
  });

  it('两边都没有（云可用）→ 新建默认资料并回推云端', () => {
    const r = decideProfile(null, null, true);
    expect(r.profile.nickname).toMatch(/^玩家\d{4}$/);
    expect(AVATAR_IDS).toContain(r.profile.avatar as (typeof AVATAR_IDS)[number]);
    expect(r.profile.points).toBe(0);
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

  it('云端资料字段脏数据 → 昵称清洗、非法头像降级为首字', () => {
    const r = decideProfile(null, { nickname: ' 阿<明> ', avatar: 'nope', points: 'x' }, true);
    expect(r.profile.nickname).toBe('阿明');
    expect(r.profile.avatar).toBe('');
    expect(r.profile.points).toBe(0);
  });
});
