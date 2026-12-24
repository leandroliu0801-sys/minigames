import type { ThemePackInfo } from '@boardgame/shared';
import { pt } from './i18n';
import { PIcon } from './icons';
import { Sheet } from './ui';

interface ThemeSheetProps {
  themes: ThemePackInfo[];
  /** 当前玩法实际生效的主题 id */
  currentThemeId: string;
  currentGameId: string;
  points: number;
  busyThemeId: string | null;
  onEquip: (themeId: string) => void;
  onUnlock: (themeId: string) => void;
  onClose: () => void;
}

function priceText(price: ThemePackInfo['price']): string {
  if (price.type === 'free') return pt('skins.free');
  if (price.type === 'points') return pt('skins.pointsPrice', { points: price.points });
  return pt('skins.cashPrice', { yuan: (price.cents / 100).toFixed(0) });
}

/** 主题选择面板：一个主题覆盖其支持的所有桌游，切换后全局生效 */
export function ThemeSheet({
  themes,
  currentThemeId,
  currentGameId,
  points,
  busyThemeId,
  onEquip,
  onUnlock,
  onClose,
}: ThemeSheetProps) {
  return (
    <Sheet title={pt('themes.title')} icon="hanger" onClose={onClose}>
      <div className="skin-points">
        <span className="p-sheet-lead" style={{ margin: 0 }}>
          {pt('themes.lead')}
        </span>
        <b>
          <PIcon name="star" size={13} />
          {pt('lobby.points', { points })}
        </b>
      </div>
      <div className="skin-list">
        {themes.map((t) => {
          const busy = busyThemeId === t.themeId;
          const inUse = t.equipped || t.themeId === currentThemeId;
          const supportsCurrent = t.games.includes(currentGameId);
          const gameNames = t.games.map((g) => t.gameTitles[g] ?? g).join(' · ');
          let action;
          if (inUse) {
            action = (
              <button type="button" className="p-btn-ghost xs" disabled>
                {pt('skins.inUse')}
              </button>
            );
          } else if (t.owned) {
            action = (
              <button type="button" className="p-btn-primary xs" disabled={busy} onClick={() => onEquip(t.themeId)}>
                {pt('skins.use')}
              </button>
            );
          } else if (t.price.type === 'points') {
            action = (
              <button type="button" className="p-btn-primary xs" disabled={busy} onClick={() => onUnlock(t.themeId)}>
                {busy ? pt('skins.unlocking') : `${pt('skins.unlock')} · ${priceText(t.price)}`}
              </button>
            );
          } else {
            action = (
              <button type="button" className="p-btn-ghost xs" disabled>
                {t.price.type === 'cash' ? priceText(t.price) : pt('skins.soon')}
              </button>
            );
          }
          return (
            <div className={`skin-item ${inUse ? 'current' : ''}`} key={t.themeId}>
              <div className="skin-cover">
                <img src={t.preview.cover} alt={t.name} />
              </div>
              <div className="skin-info">
                <b>
                  {t.name}
                  <span className="p-tag pink">{pt(`skins.style.${t.styleTag}`)}</span>
                  <span className="p-tag">{pt(`skins.rarity.${t.rarity}`)}</span>
                </b>
                <p>
                  {t.tagline} · {priceText(t.price)}
                </p>
                <p className="theme-games">
                  {pt('themes.supports')}：{gameNames}
                  {!supportsCurrent && <span className="theme-note"> · {pt('themes.notSupport')}</span>}
                </p>
              </div>
              <div className="skin-act">{action}</div>
            </div>
          );
        })}
      </div>
      <p className="p-dlg-note" style={{ textAlign: 'left', marginTop: 10 }}>
        {pt('themes.note')}
      </p>
    </Sheet>
  );
}
