import type { Catalog } from './catalog';
import type { Store } from './store';

/**
 * 权益服务（ThemePack v3）：EntitlementService.has(userId, themeId) 是唯一鉴权入口。
 * 主题全局装备：一个用户同时只装备一个主题，该主题下支持的所有游戏共用这套外观。
 * v1 只做免费主题 + 积分兑换（PointsProvider）；现金支付 Phase 3 接入 PaymentProvider。
 */
export class EntitlementService {
  constructor(
    private store: Store,
    private catalog: Catalog,
  ) {}

  has(userId: string | null | undefined, themeId: string): boolean {
    const t = this.catalog.getTheme(themeId);
    if (!t) return false;
    if (t.manifest.price.type === 'free') return true;
    if (!userId) return false;
    const rows = this.store.listEntitlements(userId);
    const now = Date.now();
    return rows.some((r) => r.skinId === themeId && (r.expiresAt === null || r.expiresAt > now));
  }

  /** 用户全局生效的主题：主动装备的主题，否则全局默认主题（喵喵甜品屋），与具体玩法无关 */
  effectiveThemeId(userId: string | null | undefined): string {
    if (userId) {
      const picked = this.store.getEquippedTheme(userId);
      if (picked && this.catalog.getTheme(picked) && this.has(userId, picked)) return picked;
    }
    return this.catalog.globalDefaultThemeId();
  }

  /**
   * 某玩家在某款游戏里实际生效的主题（主题全局优先）：
   * 已装备（或全局默认）且拥有、且该主题支持这款游戏 -> 用它；
   * 只有当前主题不支持这款游戏时，才回退到这款游戏的兜底默认主题。
   */
  equippedThemeId(userId: string | null | undefined, gameId: string): string {
    const picked = this.effectiveThemeId(userId);
    if (picked && this.catalog.supportsGame(picked, gameId) && this.has(userId, picked)) return picked;
    return this.catalog.defaultThemeId(gameId) ?? '';
  }

  /** 装备主题（全局）：必须已拥有且未过期 */
  equip(userId: string, themeId: string): { ok: true } | { ok: false; code: 'SKIN_NOT_FOUND' | 'SKIN_NOT_OWNED' } {
    const t = this.catalog.getTheme(themeId);
    if (!t) return { ok: false, code: 'SKIN_NOT_FOUND' };
    if (!this.has(userId, themeId)) return { ok: false, code: 'SKIN_NOT_OWNED' };
    this.store.setEquippedTheme(userId, themeId);
    return { ok: true };
  }

  /**
   * 解锁主题（积分兑换 / 免费领取），幂等。
   * cash 类型在 Phase 1 未接入支付渠道，返回 SKIN_NOT_PURCHASABLE。
   */
  unlock(userId: string, themeId: string): { ok: true } | { ok: false; code: string } {
    const t = this.catalog.getTheme(themeId);
    if (!t) return { ok: false, code: 'SKIN_NOT_FOUND' };
    if (this.has(userId, themeId)) return { ok: true };
    if (t.manifest.price.type === 'free') {
      this.store.addEntitlement({ userId, skinId: themeId, source: 'free', grantedAt: Date.now(), expiresAt: null });
      return { ok: true };
    }
    if (t.manifest.price.type === 'cash') return { ok: false, code: 'SKIN_NOT_PURCHASABLE' };
    const cost = t.manifest.price.points;
    const entry = this.store.changePoints(userId, -cost, 'skin_unlock', themeId);
    if (!entry) return { ok: false, code: 'INSUFFICIENT_POINTS' };
    this.store.addEntitlement({ userId, skinId: themeId, source: 'points', grantedAt: Date.now(), expiresAt: null });
    return { ok: true };
  }
}
