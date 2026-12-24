import { useState } from 'react';
import type { GameCatalogEntry, ThemePackInfo, UserProfile } from '@boardgame/shared';
import { useTheme } from '../theme/ThemeContext';
import { pt } from './i18n';
import { PIcon } from './icons';
import { Avatar } from './ui';

interface LobbyScreenProps {
  profile: UserProfile;
  gameId: string;
  games: GameCatalogEntry[];
  /** 当前玩法实际生效的主题 id */
  themeId: string;
  themes: ThemePackInfo[];
  creating: boolean;
  onGameChange: (gameId: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onOpenThemes: () => void;
  onOpenRules: () => void;
  onOpenRename: () => void;
  onOpenBind: () => void;
  onOpenLogin: () => void;
  onToast: (msg: string) => void;
}

export function LobbyScreen({
  profile,
  gameId,
  games,
  themeId,
  themes,
  creating,
  onGameChange,
  onCreateRoom,
  onJoinRoom,
  onOpenThemes,
  onOpenRules,
  onOpenRename,
  onOpenBind,
  onOpenLogin,
  onToast,
}: LobbyScreenProps) {
  const theme = useTheme();
  const [code, setCode] = useState('');
  const currentTheme = themes.find((t) => t.themeId === themeId);
  const otherTheme = themes.find((t) => t.themeId !== themeId);
  const otherCover = otherTheme ? (otherTheme.gameCovers?.[gameId] ?? otherTheme.preview.cover) : '';
  const otherTagline = otherTheme ? (otherTheme.gameTaglines?.[gameId] ?? otherTheme.tagline) : '';
  const fabCover = currentTheme ? (currentTheme.gameCovers?.[gameId] ?? currentTheme.preview.cover) : '';
  const metaParts = theme
    .t('lobby.meta')
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  const metaIcons: Array<'users' | 'clock' | 'gamepad'> = ['users', 'clock', 'gamepad'];
  const badge = currentTheme && currentTheme.price.type !== 'free' ? pt(`skins.rarity.${currentTheme.rarity}`) : pt('lobby.freeBadge');

  const submitJoin = () => {
    const c = code.trim();
    if (!/^\d{6}$/.test(c)) {
      onToast(pt('lobby.invalidCode'));
      return;
    }
    onJoinRoom(c);
  };

  return (
    <>
      <div className="screen screen-lobby screen-scroll">
      <header className="lobby-top">
        <button type="button" className="me-pill me-pill-btn" aria-label={pt('nick.edit')} title={pt('nick.edit')} onClick={onOpenRename}>
          <Avatar name={profile.nickname} avatar={profile.avatar} size="lg" />
          <div className="me-pill-text">
            <b>{profile.nickname}</b>
            <small>
              <PIcon name="star" size={12} />
              {pt('lobby.points', { points: profile.points })}
            </small>
          </div>
          <span className="me-pill-edit" aria-hidden="true">
            <PIcon name="edit" size={11} />
          </span>
        </button>
        <button type="button" className="p-pill" onClick={onOpenThemes}>
          <PIcon name="hanger" size={14} />
          {pt('lobby.themes')}
        </button>
      </header>

      {!profile.loginName && (
        <div className="account-tip">
          <span className="account-tip-text">
            <PIcon name="user" size={12} />
            {pt('account.tip')}
          </span>
          <div className="account-tip-actions">
            <button type="button" className="p-btn-primary xs" onClick={onOpenBind}>
              {pt('account.bind')}
            </button>
            <button type="button" className="p-btn-ghost xs" onClick={onOpenLogin}>
              {pt('account.login')}
            </button>
          </div>
        </div>
      )}

      <div className="join-row">
        <div className="join-input">
          <span className="ji-ico">
            <PIcon name="key" size={16} />
          </span>
          <input
            value={code}
            maxLength={6}
            inputMode="numeric"
            placeholder={pt('lobby.joinPlaceholder')}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitJoin();
            }}
          />
        </div>
        <button type="button" className="p-btn-ghost sm" onClick={submitJoin}>
          {pt('lobby.join')}
        </button>
      </div>

      <div className="section-title">
        <span>{theme.t('lobby.section')}</span>
        <PIcon name="sparkle" size={16} style={{ color: 'var(--g-accent)' }} />
      </div>

      {games.length > 1 && (
        <div className="game-picker">
          <span className="gp-label">{pt('lobby.chooseGame')}</span>
          <div className="gp-row">
            {games.map((g) => {
              // 玩法名与副标题按当前生效主题取（主题全局优先：喵喵甜品屋下显示《糖果工坊》，经典主题下显示《电力公司》）
              const labelTheme =
                currentTheme && currentTheme.games.includes(g.gameId)
                  ? currentTheme
                  : themes.find((t) => t.themeId === g.defaultThemeId);
              const title = labelTheme?.gameTitles[g.gameId] ?? g.gameId;
              const sub = labelTheme?.gameTaglines?.[g.gameId] ?? labelTheme?.tagline ?? '';
              const on = g.gameId === gameId;
              return (
                <button
                  type="button"
                  key={g.gameId}
                  className={`gp-chip ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  onClick={() => {
                    if (!on) onGameChange(g.gameId);
                  }}
                >
                  <b>{title}</b>
                  <small>{sub}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="game-card">
        <div className="gc-cover">
          <img src={theme.asset(theme.manifest.preview.cover)} alt={theme.manifest.name} />
          <span className="gc-badge">{badge}</span>
        </div>
        <div className="gc-body">
          <div className="gc-head">
            <h2>{theme.manifest.vocabulary.gameTitle}</h2>
            <span className="gc-sub">{theme.manifest.tagline}</span>
          </div>
          <div className="gc-meta">
            {metaParts.map((part, i) => (
              <span key={i}>
                <PIcon name={metaIcons[i % metaIcons.length]} size={12} />
                {part}
              </span>
            ))}
          </div>
          <div className="gc-actions">
            <button type="button" className="p-btn-primary" disabled={creating} onClick={onCreateRoom}>
              {creating ? pt('lobby.creating') : pt('lobby.create')}
            </button>
            <button type="button" className="p-btn-ghost" onClick={onOpenRules}>
              {pt('lobby.rules')}
            </button>
          </div>
        </div>
      </div>

      {otherTheme && (
        <div className="game-card mini">
          <div className="gc-mini-cover">
            <img src={otherCover} alt={otherTheme.name} />
          </div>
          <div className="gc-mini-body">
            <h3>
              {otherTheme.name}
              <span className="p-tag">{pt(`skins.style.${otherTheme.styleTag}`)}</span>
            </h3>
            <p>
              {otherTagline}
              {otherTheme.games.length > 0 && (
                <>
                  {' · '}
                  {otherTheme.games.map((g) => otherTheme.gameTitles[g] ?? g).join(' / ')}
                </>
              )}
            </p>
          </div>
          <button type="button" className="p-btn-ghost xs" onClick={onOpenThemes}>
            {pt('lobby.switchTheme')}
          </button>
        </div>
      )}

      <div className="more-card">
        <PIcon name="sparkle" size={13} />
        {pt('lobby.more')}
      </div>

      <span data-game-id={gameId} hidden />
      </div>

      {/* 主页左下角：主题选择入口（固定在 app-frame 上，不随大厅内容滚动） */}
      <button type="button" className="theme-fab" aria-label={pt('themes.entry')} onClick={onOpenThemes}>
        <span className="theme-fab-cover">
          {fabCover && <img src={fabCover} alt="" />}
        </span>
        <span className="theme-fab-text">
          <small>{pt('themes.current')}</small>
          <b>{currentTheme?.name ?? theme.manifest.name}</b>
        </span>
        <PIcon name="hanger" size={13} />
      </button>
    </>
  );
}
