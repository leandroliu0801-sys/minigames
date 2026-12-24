import crypto from 'node:crypto';
import type { UserProfile } from '@boardgame/shared';
import { config } from './config';
import type { Store, UserRecord } from './store';

function sign(payload: string): string {
  return crypto.createHmac('sha256', config.tokenSecret).update(payload).digest('base64url');
}

export function issueToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() }), 'utf8').toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const idx = token.lastIndexOf('.');
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expect = sign(payload);
  if (sig.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { uid?: string };
    return typeof data.uid === 'string' ? data.uid : null;
  } catch {
    return null;
  }
}

const NICK_PREFIX = ['甜点师', '小星舰', '玩家', '小店长', '旅人'];

const LOGIN_NAME_RE = /^[A-Za-z0-9_\u4e00-\u9fa5]{3,16}$/;

/** 归一化登录账号名：去首尾空白；不合法返回 '' */
export function normalizeLoginName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const s = raw.trim();
  return LOGIN_NAME_RE.test(s) ? s : '';
}

/** 校验密码（6~32 位，不做 trim）；不合法返回 null */
export function validPassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 6 || raw.length > 32) return null;
  return raw;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function verifyPassword(password: string, salt: string, hash: string): boolean {
  try {
    const got = Buffer.from(hashPassword(password, salt), 'hex');
    const want = Buffer.from(hash, 'hex');
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

export type BindResult =
  | { ok: true; user: UserRecord }
  | { ok: false; code: 'BAD_REQUEST' | 'LOGIN_NAME_TAKEN' | 'ALREADY_BOUND' };

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12);
  return s;
}

export class AuthService {
  constructor(private store: Store) {}

  guestLogin(rawNickname: unknown, token?: string): { user: UserRecord; token: string } {
    // 已登录游客带旧 token：恢复账号
    const existingId = verifyToken(token);
    if (existingId) {
      const u = this.store.getUser(existingId);
      if (u) return { user: u, token: issueToken(u.userId) };
    }
    const userId = this.store.nextId('u');
    const nick = sanitizeNickname(rawNickname) || `${NICK_PREFIX[Math.floor(Math.random() * NICK_PREFIX.length)]}${String(Math.floor(1000 + Math.random() * 9000))}`;
    const user = this.store.createUser(userId, nick, true);
    return { user, token: issueToken(userId) };
  }

  authenticate(token: string | undefined | null): UserRecord | null {
    const uid = verifyToken(token);
    if (!uid) return null;
    return this.store.getUser(uid) ?? null;
  }

  /** 给当前游客账号绑定登录账号名 + 密码（绑定后可在任意设备/地址登录找回） */
  bindAccount(user: UserRecord, rawLoginName: unknown, rawPassword: unknown): BindResult {
    if (user.loginName) return { ok: false, code: 'ALREADY_BOUND' };
    const loginName = normalizeLoginName(rawLoginName);
    const password = validPassword(rawPassword);
    if (!loginName || !password) return { ok: false, code: 'BAD_REQUEST' };
    const exists = this.store.findByLoginName(loginName);
    if (exists && exists.userId !== user.userId) return { ok: false, code: 'LOGIN_NAME_TAKEN' };
    const salt = crypto.randomBytes(16).toString('hex');
    const updated = this.store.bindAccount(user.userId, loginName, hashPassword(password, salt), salt);
    if (!updated) return { ok: false, code: 'BAD_REQUEST' };
    return { ok: true, user: updated };
  }

  /** 账号密码登录：返回原账号（保留昵称/头像/积分/皮肤/战绩）与新 token */
  login(rawLoginName: unknown, rawPassword: unknown): { user: UserRecord; token: string } | null {
    const loginName = normalizeLoginName(rawLoginName);
    const password = validPassword(rawPassword);
    if (!loginName || !password) return null;
    const u = this.store.findByLoginName(loginName);
    if (!u || !u.loginName || !u.passwordHash || !u.passwordSalt) return null;
    if (!verifyPassword(password, u.passwordSalt, u.passwordHash)) return null;
    return { user: u, token: issueToken(u.userId) };
  }

  profile(user: UserRecord): UserProfile {
    return this.store.profile(user);
  }
}
