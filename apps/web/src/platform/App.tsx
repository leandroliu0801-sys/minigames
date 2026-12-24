import { useCallback, useEffect, useState } from 'react';
import type { GameCatalogEntry, ThemePackInfo, UserProfile } from '@boardgame/shared';
import { DEFAULT_THEME_ID } from '@boardgame/shared';
import { api, ApiError, getStoredGame, getStoredNickname, getStoredToken, setStoredGame, setStoredNickname, setStoredToken } from './api';
import { platformError, pt } from './i18n';
import { randomNickname } from './nickname';
import { Shell } from './Shell';
import { PIcon } from './icons';
import { ThemeProvider } from '../theme/ThemeContext';

function BootScreen({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <div className="boot-screen">
      <div className="boot-card">
        {error ? (
          <>
            <PIcon name="warn" size={28} style={{ color: 'var(--g-danger, #c55)' }} />
            <p className="boot-title">{pt('boot.error')}</p>
            <p className="boot-sub">{platformError(error)}</p>
            <button type="button" className="p-btn-primary sm" onClick={onRetry}>
              {pt('boot.retry')}
            </button>
          </>
        ) : (
          <>
            <div className="boot-spinner" />
            <p className="boot-title">{pt('boot.title')}</p>
            <p className="boot-sub">{pt('boot.loading')}</p>
          </>
        )}
      </div>
    </div>
  );
}

export function App() {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bootError, setBootError] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [games, setGames] = useState<GameCatalogEntry[]>([]);
  const [themes, setThemes] = useState<ThemePackInfo[]>([]);
  const [gameId, setGameId] = useState<string>(() => getStoredGame() ?? '');

  const bootstrap = useCallback(async () => {
    setPhase('loading');
    setBootError(null);
    try {
      let tk = getStoredToken();
      let prof: UserProfile | null = null;
      if (tk) {
        try {
          prof = await api.me(tk);
        } catch (e) {
          // 只有服务端明确判定登录失效（401）才丢弃本地 token；
          // 网络抖动 / 隧道短暂不可用等错误保留 token，进入错误页让用户点重试，避免误建新游客账号。
          if (e instanceof ApiError && e.code === 'UNAUTHORIZED') {
            tk = null;
            setStoredToken(null);
          } else {
            throw e;
          }
        }
      }
      if (!tk) {
        const nickname = getStoredNickname() ?? randomNickname();
        const res = await api.guest(nickname);
        tk = res.token;
        setStoredToken(tk);
        setStoredNickname(res.nickname);
        prof = {
          userId: res.userId,
          nickname: res.nickname,
          avatar: res.avatar ?? '',
          loginName: res.loginName ?? '',
          isGuest: true,
          points: res.points,
          equippedTheme: res.equippedTheme ?? '',
        };
      }
      const [gameList, themeList] = await Promise.all([api.games(tk), api.themes(tk)]);
      // 恢复上次选择的玩法；若已下线/无效则回落到首个玩法
      setGameId((cur) => (cur && gameList.some((g) => g.gameId === cur) ? cur : gameList[0]?.gameId ?? ''));
      setToken(tk);
      setProfile(prof);
      setGames(gameList);
      setThemes(themeList.themes);
      setPhase('ready');
    } catch (e) {
      setBootError(e instanceof ApiError ? e.code : 'NETWORK');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // 绑定 / 登录成功后切换为新的会话（token + 个人资料），并刷新该账号的主题拥有状态
  const handleAuth = useCallback((session: { token: string; profile: UserProfile }) => {
    setStoredToken(session.token);
    setStoredNickname(session.profile.nickname);
    setToken(session.token);
    setProfile(session.profile);
    api
      .themes(session.token)
      .then((r) => setThemes(r.themes))
      .catch(() => {});
  }, []);

  const changeGame = useCallback((id: string) => {
    setGameId(id);
    setStoredGame(id);
  }, []);

  if (phase !== 'ready' || !profile || !token) {
    return <BootScreen error={phase === 'error' ? (bootError ?? 'INTERNAL') : null} onRetry={() => void bootstrap()} />;
  }

  const activeGameId = (gameId && games.some((g) => g.gameId === gameId) ? gameId : games[0]?.gameId) || 'gems_core';
  const activeGame = games.find((g) => g.gameId === activeGameId) ?? games[0];
  // 主题全局优先：用户装备的主题（未主动装备时取全局默认主题）在三款桌游里一律生效，
  // 选玩法不会自动切换主题；只有当前主题确实不支持该玩法时，才回退到该玩法的兜底默认主题。
  const globalThemeId = profile.equippedTheme || themes.find((t) => t.isDefault)?.themeId || DEFAULT_THEME_ID;
  const globalTheme = themes.find((t) => t.themeId === globalThemeId);
  const fallbackTheme =
    themes.find((t) => t.themeId === activeGame?.defaultThemeId && t.games.includes(activeGameId)) ??
    themes.find((t) => t.games.includes(activeGameId));
  const activeThemeId =
    globalTheme && globalTheme.games.includes(activeGameId)
      ? globalTheme.themeId
      : (fallbackTheme?.themeId ?? DEFAULT_THEME_ID);

  return (
    <ThemeProvider themeId={activeThemeId} gameId={activeGameId}>
      <Shell
        token={token}
        profile={profile}
        onProfile={setProfile}
        onAuth={handleAuth}
        games={games}
        themes={themes}
        onThemes={setThemes}
        gameId={activeGameId}
        onGameChange={changeGame}
      />
    </ThemeProvider>
  );
}
