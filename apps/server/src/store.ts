import fs from 'node:fs';
import path from 'node:path';
import { normalizeAvatar, type UserProfile } from '@boardgame/shared';
import { config } from './config';

export interface UserRecord {
  userId: string;
  nickname: string;
  /** 头像 id（见 AVATAR_CHOICES）；空字符串=用昵称首字 */
  avatar: string;
  /** 已绑定的登录账号名；空字符串=未绑定的游客 */
  loginName: string;
  /** 登录密码哈希（scrypt）与盐；未绑定为空 */
  passwordHash: string;
  passwordSalt: string;
  isGuest: boolean;
  points: number;
  createdAt: number;
}

export interface EntitlementRecord {
  userId: string;
  skinId: string;
  source: 'free' | 'points' | 'cash' | 'reward' | 'gift';
  grantedAt: number;
  expiresAt: number | null;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  currency: 'points';
  delta: number;
  balanceAfter: number;
  reason: 'match_reward' | 'skin_unlock' | 'refund' | 'admin_grant' | 'sign_in';
  refId: string;
  createdAt: number;
}

export interface MatchPlayerRecord {
  userId: string | null;
  nickname: string;
  seat: number;
  rank: number;
  score: number;
  pointsDelta: number;
  isBot: boolean;
  autoAssisted: boolean;
}

export interface MatchRecord {
  id: string;
  gameId: string;
  roomCode: string;
  config: Record<string, unknown>;
  totalRounds: number;
  durationSeconds: number;
  endedAt: number;
  players: MatchPlayerRecord[];
}

interface DbShape {
  users: UserRecord[];
  entitlements: EntitlementRecord[];
  /** ThemePack v3：userId -> themeId（全局装备一个主题） */
  equippedTheme?: Record<string, string>;
  /** ThemePack v2 旧字段：userId -> { gameId: skinId }，读取时迁移到 equippedTheme */
  equipped?: Record<string, Record<string, string>>;
  ledger: LedgerEntry[];
  matches: MatchRecord[];
}

/** 旧皮肤 id → 新主题 id 映射（4 套旧皮肤收敛为 2 个主题） */
const LEGACY_SKIN_TO_THEME: Record<string, string> = {
  'gems_core.cat_patisserie': 'cat_patisserie',
  'grid_core.candy_works': 'cat_patisserie',
  'grid_core.classic_grid': 'classic_grid',
  'gems_core.geo_minimal': 'cat_patisserie',
};

function mapLegacyThemeId(raw: string): string | null {
  if (raw === 'cat_patisserie' || raw === 'classic_grid') return raw;
  return LEGACY_SKIN_TO_THEME[raw] ?? null;
}

/**
 * 数据仓储：Phase 1 使用进程内存 + JSON 文件快照；接口按仓储划分，后续可平滑替换 PostgreSQL。
 */
export class Store {
  private users = new Map<string, UserRecord>();
  private entitlements: EntitlementRecord[] = [];
  private equippedTheme: Record<string, string> = {};
  private ledger: LedgerEntry[] = [];
  private matches: MatchRecord[] = [];
  private seq = 0;
  private saveTimer: NodeJS.Timeout | null = null;
  private readonly file: string;

  constructor(dataDir = config.dataDir) {
    this.file = path.join(dataDir, 'db.json');
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.file)) return;
      const db = JSON.parse(fs.readFileSync(this.file, 'utf8')) as DbShape;
      for (const u of db.users ?? []) {
        this.users.set(u.userId, {
          ...u,
          avatar: normalizeAvatar(u.avatar ?? '') ?? '',
          loginName: u.loginName ?? '',
          passwordHash: u.passwordHash ?? '',
          passwordSalt: u.passwordSalt ?? '',
        });
      }
      this.entitlements = (db.entitlements ?? [])
        .map((e) => ({ ...e, skinId: mapLegacyThemeId(e.skinId) ?? e.skinId }))
        .filter((e, i, arr) => arr.findIndex((x) => x.userId === e.userId && x.skinId === e.skinId) === i);
      if (db.equippedTheme) {
        for (const [uid, tid] of Object.entries(db.equippedTheme)) {
          const mapped = mapLegacyThemeId(tid);
          if (mapped) this.equippedTheme[uid] = mapped;
        }
      } else if (db.equipped) {
        // v2 -> v3 迁移：旧数据按游戏各装备一套皮肤，迁移为全局一个主题（优先保留经典电网）
        for (const [uid, perGame] of Object.entries(db.equipped)) {
          const mapped = Object.values(perGame ?? {})
            .map((s) => mapLegacyThemeId(s))
            .filter((x): x is string => Boolean(x));
          if (mapped.length === 0) continue;
          this.equippedTheme[uid] = mapped.includes('classic_grid') ? 'classic_grid' : mapped[0];
        }
      }
      this.ledger = db.ledger ?? [];
      this.matches = db.matches ?? [];
    } catch (e) {
      console.warn('[store] 读取快照失败，使用空数据：', (e as Error).message);
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 250);
  }

  saveNow(): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const db: DbShape = {
        users: [...this.users.values()],
        entitlements: this.entitlements,
        equippedTheme: this.equippedTheme,
        ledger: this.ledger,
        matches: this.matches,
      };
      fs.writeFileSync(this.file, JSON.stringify(db), 'utf8');
    } catch (e) {
      console.warn('[store] 写入快照失败：', (e as Error).message);
    }
  }

  nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${Date.now().toString(36)}${this.seq.toString(36)}`;
  }

  // ---- users ----
  getUser(userId: string): UserRecord | undefined {
    return this.users.get(userId);
  }
  createUser(userId: string, nickname: string, isGuest = true): UserRecord {
    const u: UserRecord = {
      userId,
      nickname,
      avatar: '',
      loginName: '',
      passwordHash: '',
      passwordSalt: '',
      isGuest,
      points: 0,
      createdAt: Date.now(),
    };
    this.users.set(userId, u);
    this.scheduleSave();
    return u;
  }
  updateNickname(userId: string, nickname: string): void {
    const u = this.users.get(userId);
    if (u) {
      u.nickname = nickname;
      this.scheduleSave();
    }
  }
  updateAvatar(userId: string, avatar: string): void {
    const u = this.users.get(userId);
    if (u) {
      u.avatar = avatar;
      this.scheduleSave();
    }
  }
  /** 按登录账号名查找（不区分大小写） */
  findByLoginName(loginName: string): UserRecord | undefined {
    const key = loginName.trim().toLowerCase();
    if (!key) return undefined;
    for (const u of this.users.values()) {
      if ((u.loginName || '').toLowerCase() === key) return u;
    }
    return undefined;
  }
  bindAccount(userId: string, loginName: string, passwordHash: string, passwordSalt: string): UserRecord | null {
    const u = this.users.get(userId);
    if (!u) return null;
    u.loginName = loginName;
    u.passwordHash = passwordHash;
    u.passwordSalt = passwordSalt;
    this.scheduleSave();
    return u;
  }
  profile(u: UserRecord): UserProfile {
    return {
      userId: u.userId,
      nickname: u.nickname,
      avatar: u.avatar ?? '',
      loginName: u.loginName ?? '',
      isGuest: u.isGuest,
      points: u.points,
      equippedTheme: this.equippedTheme[u.userId] ?? '',
    };
  }

  // ---- entitlements & equipped ----
  listEntitlements(userId: string): EntitlementRecord[] {
    return this.entitlements.filter((e) => e.userId === userId);
  }
  addEntitlement(rec: EntitlementRecord): void {
    const exists = this.entitlements.some((e) => e.userId === rec.userId && e.skinId === rec.skinId);
    if (!exists) {
      this.entitlements.push(rec);
      this.scheduleSave();
    }
  }
  getEquippedTheme(userId: string): string | undefined {
    return this.equippedTheme[userId];
  }
  setEquippedTheme(userId: string, themeId: string): void {
    this.equippedTheme[userId] = themeId;
    this.scheduleSave();
  }

  // ---- wallet ----
  addLedger(entry: Omit<LedgerEntry, 'id' | 'createdAt'>): LedgerEntry {
    const full: LedgerEntry = { ...entry, id: this.nextId('led'), createdAt: Date.now() };
    this.ledger.push(full);
    this.scheduleSave();
    return full;
  }
  listLedger(userId: string): LedgerEntry[] {
    return this.ledger.filter((e) => e.userId === userId);
  }
  hasLedgerRef(userId: string, reason: LedgerEntry['reason'], refId: string): boolean {
    return this.ledger.some((e) => e.userId === userId && e.reason === reason && e.refId === refId);
  }
  changePoints(userId: string, delta: number, reason: LedgerEntry['reason'], refId: string): LedgerEntry | null {
    const u = this.users.get(userId);
    if (!u) return null;
    if (this.hasLedgerRef(userId, reason, refId)) return null; // 幂等
    if (u.points + delta < 0) return null;
    u.points += delta;
    const entry = this.addLedger({ userId, currency: 'points', delta, balanceAfter: u.points, reason, refId });
    this.scheduleSave();
    return entry;
  }

  // ---- matches ----
  addMatch(m: MatchRecord): void {
    this.matches.push(m);
    this.scheduleSave();
  }
  listMatches(): MatchRecord[] {
    return this.matches;
  }
}
