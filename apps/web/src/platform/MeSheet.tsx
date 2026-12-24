import type { GameCatalogEntry, MyStatsResponse, ThemePackInfo, UserProfile } from '@boardgame/shared';
import { AVATAR_CHOICES, avatarAssetPath } from '@boardgame/shared';
import { pt } from './i18n';
import { PIcon } from './icons';
import { Avatar, Sheet } from './ui';

interface MeSheetProps {
  profile: UserProfile;
  games: GameCatalogEntry[];
  /** 主题列表与当前生效主题：最近对局里的玩法名按当前主题词表显示 */
  themes: ThemePackInfo[];
  themeId: string;
  stats: MyStatsResponse | null;
  statsLoading: boolean;
  busyAvatar: boolean;
  onPickAvatar: (avatar: string) => void;
  onEditNick: () => void;
  onOpenThemes: () => void;
  onBind: () => void;
  onLogin: () => void;
  onClose: () => void;
}

/** 「我的」面板：头像、昵称、积分、对局与胜场、最近对局、装扮入口 */
export function MeSheet({
  profile,
  games,
  themes,
  themeId,
  stats,
  statsLoading,
  busyAvatar,
  onPickAvatar,
  onEditNick,
  onOpenThemes,
  onBind,
  onLogin,
  onClose,
}: MeSheetProps) {
  return (
    <Sheet title={pt('me.title')} icon="user" onClose={onClose}>
      <div className="me-head">
        <Avatar name={profile.nickname} avatar={profile.avatar} size="lg" />
        <div className="me-head-main">
          <b>{profile.nickname}</b>
          <span className="me-points">
            <PIcon name="star" size={12} />
            {pt('lobby.points', { points: profile.points })}
          </span>
        </div>
        <button type="button" className="p-btn-ghost xs" onClick={onEditNick}>
          <PIcon name="edit" size={12} />
          {pt('me.editNick')}
        </button>
      </div>

      <div className="me-sec-title">{pt('me.avatar')}</div>
      <div className="me-avatars">
        <button
          type="button"
          className={`me-av me-av-text ${profile.avatar ? '' : 'on'}`}
          aria-pressed={!profile.avatar}
          disabled={busyAvatar}
          onClick={() => onPickAvatar('')}
        >
          {pt('me.avatar.default')}
        </button>
        {AVATAR_CHOICES.map((a) => (
          <button
            type="button"
            key={a}
            className={`me-av ${profile.avatar === a ? 'on' : ''}`}
            aria-label={pt(`avatar.${a}`)}
            aria-pressed={profile.avatar === a}
            disabled={busyAvatar}
            onClick={() => onPickAvatar(a)}
          >
            <img src={avatarAssetPath(a) ?? ''} alt="" draggable={false} />
          </button>
        ))}
      </div>

      <div className="me-stats">
        <div>
          <b>{profile.points}</b>
          <span>{pt('me.stats.points')}</span>
        </div>
        <div>
          <b>{stats ? stats.matches : '—'}</b>
          <span>{pt('me.stats.matches')}</span>
        </div>
        <div>
          <b>{stats ? stats.wins : '—'}</b>
          <span>{pt('me.stats.wins')}</span>
        </div>
      </div>

      <div className={`me-account ${profile.loginName ? '' : 'unbound'}`}>
        <div className="me-account-main">
          <PIcon name="user" size={13} />
          <span>
            {profile.loginName ? pt('account.boundAs', { name: profile.loginName }) : pt('account.unbound')}
          </span>
        </div>
        <div className="me-account-actions">
          {profile.loginName ? (
            <button type="button" className="p-btn-ghost xs" onClick={onLogin}>
              {pt('account.switch')}
            </button>
          ) : (
            <>
              <button type="button" className="p-btn-primary xs" onClick={onBind}>
                {pt('account.bind')}
              </button>
              <button type="button" className="p-btn-ghost xs" onClick={onLogin}>
                {pt('account.login')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="me-sec-title">{pt('me.recent')}</div>
      {stats && stats.recent.length > 0 ? (
        <div className="me-recent">
          {stats.recent.map((r) => {
            const g = games.find((x) => x.gameId === r.gameId);
            const title =
              themes.find((t) => t.themeId === themeId)?.gameTitles[r.gameId] ??
              g?.themes.find((t) => t.themeId === g.defaultThemeId)?.name ??
              r.gameId;
            const d = new Date(r.endedAt);
            const date = `${d.getMonth() + 1}/${d.getDate()}`;
            const sign = r.pointsDelta > 0 ? `+${r.pointsDelta}` : `${r.pointsDelta}`;
            return (
              <div className="me-match" key={r.matchId}>
                <div className="me-match-main">
                  <b>{title}</b>
                  <small>
                    {date} · {pt('me.recent.players', { n: r.playerCount })}
                  </small>
                </div>
                <span className={`me-rank ${r.rank === 1 ? 'top' : ''}`}>{pt('me.recent.rank', { rank: r.rank })}</span>
                <span className="me-delta">{pt('me.recent.delta', { delta: sign })}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="me-empty">{statsLoading ? pt('me.loading') : pt('me.recent.empty')}</div>
      )}

      <button type="button" className="p-btn-ghost wide me-skins-btn" onClick={onOpenThemes}>
        <PIcon name="hanger" size={14} />
        {pt('me.skins')}
      </button>
    </Sheet>
  );
}
