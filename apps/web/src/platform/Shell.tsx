import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientEvent,
  GameCatalogEntry,
  GameEndedPayload,
  GameViewPayload,
  MyStatsResponse,
  RoomStatePayload,
  ServerEvent,
  ThemePackInfo,
  UserProfile,
} from '@boardgame/shared';
import { api, ApiError } from './api';
import { RoomSocket, type ConnectionState } from './ws';
import { platformError, pt } from './i18n';
import { NICK_MAX, randomNickname } from './nickname';
import { GAME_SCREENS } from '../games/registry';
import { LobbyScreen } from './LobbyScreen';
import { MeSheet } from './MeSheet';
import { RoomScreen } from './RoomScreen';
import { ThemeSheet } from './ThemeSheet';
import { RulesSheet } from './RulesSheet';
import { ShareDialog } from './ShareDialog';
import { ChatSheet } from './ChatSheet';
import { PIcon } from './icons';
import { Avatar, Dialog } from './ui';
import { useTheme } from '../theme/ThemeContext';

interface ShellProps {
  token: string;
  profile: UserProfile;
  onProfile: (p: UserProfile) => void;
  onAuth: (session: { token: string; profile: UserProfile }) => void;
  games: GameCatalogEntry[];
  themes: ThemePackInfo[];
  onThemes: (themes: ThemePackInfo[]) => void;
  gameId: string;
  onGameChange: (gameId: string) => void;
}

export function Shell({ token, profile, onProfile, onAuth, games, themes, onThemes, gameId, onGameChange }: ShellProps) {
  const theme = useTheme();
  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const activeGameId = room?.roomInfo.gameId ?? gameId;
  const activeGame = games.find((g) => g.gameId === activeGameId) ?? games[0];
  const maxPlayers = activeGame?.maxPlayers ?? 4;
  const configOptions = activeGame?.configOptions;
  const [view, setView] = useState<GameViewPayload | null>(null);
  const [ended, setEnded] = useState<GameEndedPayload | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('offline');
  const [modal, setModal] = useState<'themes' | 'rules' | 'chat' | 'nick' | 'me' | 'bind' | 'login' | null>(null);
  const [nickVal, setNickVal] = useState('');
  const [nickBusy, setNickBusy] = useState(false);
  const [nickErr, setNickErr] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState('');
  const [authBack, setAuthBack] = useState<'me' | null>('me');
  const [meStats, setMeStats] = useState<MyStatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [busyAvatar, setBusyAvatar] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyThemeId, setBusyThemeId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ code: string; nonce: number } | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const socketRef = useRef<RoomSocket | null>(null);
  const viewRef = useRef<GameViewPayload | null>(null);
  const handleEventRef = useRef<(ev: ServerEvent) => void>(() => {});
  const onProfileRef = useRef(onProfile);
  onProfileRef.current = onProfile;
  viewRef.current = view;

  const showToast = useCallback((msg: string) => {
    setToast({ id: Date.now() + Math.random(), msg });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const handleEvent = useCallback(
    (ev: ServerEvent) => {
      switch (ev.type) {
        case 'room:state': {
          const payload: RoomStatePayload = {
            roomInfo: ev.roomInfo,
            members: ev.members,
            chatHistory: ev.chatHistory,
            youId: ev.youId,
          };
          setRoom(payload);
          if (ev.roomInfo.status === 'waiting') {
            setView(null);
            setEnded(null);
          }
          break;
        }
        case 'game:view': {
          const { type: _type, ...payload } = ev;
          setView(payload);
          break;
        }
        case 'game:ended': {
          const { type: _type, ...payload } = ev;
          setEnded(payload);
          // 积分可能变化，刷新个人资料
          api
            .me(token)
            .then((p) => onProfileRef.current(p))
            .catch(() => {});
          break;
        }
        case 'game:action_rejected': {
          setActionError({ code: ev.errorCode, nonce: Date.now() + Math.random() });
          break;
        }
        case 'chat:message': {
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.chatHistory.some((m) => m.id === ev.message.id)) return prev;
            return { ...prev, chatHistory: [...prev.chatHistory, ev.message] };
          });
          break;
        }
        case 'error': {
          showToast(platformError(ev.code));
          break;
        }
        case 'pong':
          break;
      }
    },
    [token, showToast],
  );

  useEffect(() => {
    handleEventRef.current = handleEvent;
  }, [handleEvent]);

  useEffect(() => {
    const sock = new RoomSocket({
      onEvent: (ev) => handleEventRef.current(ev),
      onConnection: (s) => setConnection(s),
    });
    socketRef.current = sock;
    return () => {
      sock.leave(false);
      socketRef.current = null;
    };
  }, []);

  const send = useCallback(
    (ev: ClientEvent): boolean => {
      const ok = socketRef.current?.send(ev) ?? false;
      if (!ok) showToast(platformError('NETWORK'));
      return ok;
    },
    [showToast],
  );

  const enterRoom = useCallback(
    (code: string) => {
      setRoom(null);
      setView(null);
      setEnded(null);
      setModal(null);
      setShareOpen(false);
      setLeaveConfirm(false);
      socketRef.current?.join(code, token);
    },
    [token],
  );

  // 分享链接 /?room=123456 直达
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && /^\d{6}$/.test(code)) {
      params.delete('room');
      const qs = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
      enterRoom(code);
    }
  }, [enterRoom]);

  const createRoom = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await api.createRoom(token, gameId, {});
      enterRoom(res.roomCode);
    } catch (e) {
      showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setCreating(false);
    }
  };

  const joinRoom = async (code: string) => {
    try {
      const summary = await api.roomSummary(code);
      if (summary.gameId && summary.gameId !== gameId) onGameChange(summary.gameId);
      enterRoom(code);
    } catch (e) {
      showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    }
  };

  const leaveRoom = useCallback(() => {
    socketRef.current?.leave(true);
    setRoom(null);
    setView(null);
    setEnded(null);
    setModal(null);
    setShareOpen(false);
    setLeaveConfirm(false);
    setConnection('offline');
    api
      .me(token)
      .then((p) => onProfileRef.current(p))
      .catch(() => {});
  }, [token]);

  const submitAction = useCallback(
    (action: unknown) => {
      const v = viewRef.current;
      if (!v) return;
      const actionId = `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      send({ type: 'game:action', stateVersion: v.stateVersion, actionId, action });
    },
    [send],
  );

  const sendChat = useCallback(
    (text: string) => {
      send({ type: 'chat:send', content: text });
    },
    [send],
  );

  const renameNickname = useCallback(
    async (nickname: string): Promise<boolean> => {
      try {
        const p = await api.updateProfile(token, { nickname });
        onProfileRef.current(p);
        showToast(pt('nick.saved'));
        return true;
      } catch (e) {
        showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
        return false;
      }
    },
    [token, showToast],
  );

  const openMe = useCallback(() => {
    setModal('me');
    setMeStats(null);
    setStatsLoading(true);
    api
      .myStats(token)
      .then((s) => setMeStats(s))
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, [token]);

  const changeAvatar = async (avatar: string) => {
    if (busyAvatar) return;
    setBusyAvatar(true);
    try {
      const p = await api.updateProfile(token, { avatar });
      onProfileRef.current(p);
      showToast(pt('me.avatar.saved'));
    } catch (e) {
      showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setBusyAvatar(false);
    }
  };

  const openRename = useCallback(() => {
    setNickVal(profile.nickname);
    setNickErr('');
    setNickBusy(false);
    setModal('nick');
  }, [profile.nickname]);

  const closeRename = () => {
    if (!nickBusy) setModal(null);
  };

  const saveRename = async () => {
    if (nickBusy) return;
    const v = nickVal.trim();
    if (!v) {
      setNickErr(pt('nick.empty'));
      return;
    }
    if (v === profile.nickname) {
      setModal(null);
      return;
    }
    setNickBusy(true);
    const ok = await renameNickname(v);
    setNickBusy(false);
    if (ok) setModal(null);
  };

  const openBind = useCallback((from: 'me' | 'lobby' = 'me') => {
    setAuthName('');
    setAuthPass('');
    setAuthErr('');
    setAuthBusy(false);
    setAuthBack(from === 'me' ? 'me' : null);
    setModal('bind');
  }, []);

  const openLogin = useCallback(
    (from: 'me' | 'lobby' = 'me') => {
      setAuthName(profile.loginName ?? '');
      setAuthPass('');
      setAuthErr('');
      setAuthBusy(false);
      setAuthBack(from === 'me' ? 'me' : null);
      setModal('login');
    },
    [profile.loginName],
  );

  const closeAuth = () => {
    if (!authBusy) setModal(authBack);
  };

  const authFormValid = (): boolean => {
    const name = authName.trim();
    if (!/^[A-Za-z0-9_\u4e00-\u9fa5]{3,16}$/.test(name)) {
      setAuthErr(pt('account.nameInvalid'));
      return false;
    }
    if (authPass.length < 6 || authPass.length > 32) {
      setAuthErr(pt('account.passInvalid'));
      return false;
    }
    return true;
  };

  const submitBind = async () => {
    if (authBusy || !authFormValid()) return;
    setAuthBusy(true);
    setAuthErr('');
    try {
      const p = await api.bindAccount(token, { loginName: authName.trim(), password: authPass });
      onProfileRef.current(p);
      setModal(null);
      showToast(pt('account.boundToast'));
    } catch (e) {
      setAuthErr(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setAuthBusy(false);
    }
  };

  const submitLogin = async () => {
    if (authBusy || !authFormValid()) return;
    setAuthBusy(true);
    setAuthErr('');
    try {
      const res = await api.login({ loginName: authName.trim(), password: authPass });
      const next: UserProfile = {
        userId: res.userId,
        nickname: res.nickname,
        avatar: res.avatar ?? '',
        loginName: res.loginName ?? '',
        isGuest: true,
        points: res.points,
        equippedTheme: res.equippedTheme ?? '',
      };
      onAuth({ token: res.token, profile: next });
      setModal(null);
      setMeStats(null);
      showToast(pt('account.loginToast'));
    } catch (e) {
      setAuthErr(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setAuthBusy(false);
    }
  };

  // 切换主题：全局生效；若当前玩法不被该主题支持，自动切到该主题支持的第一款玩法
  const equipTheme = async (themeId: string) => {
    setBusyThemeId(themeId);
    try {
      const res = await api.equipTheme(token, themeId);
      onProfile({ ...profile, equippedTheme: res.equippedTheme });
      const list = await api.themes(token);
      onThemes(list.themes);
      const picked = list.themes.find((t) => t.themeId === res.equippedTheme);
      if (picked && picked.games.length > 0 && !picked.games.includes(gameId)) {
        onGameChange(picked.games[0]);
      }
      showToast(pt('themes.equippedToast'));
    } catch (e) {
      showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setBusyThemeId(null);
    }
  };

  const unlockTheme = async (themeId: string) => {
    setBusyThemeId(themeId);
    try {
      await api.unlockTheme(token, themeId);
      const res = await api.equipTheme(token, themeId);
      const [me, list] = await Promise.all([api.me(token), api.themes(token)]);
      onProfile({ ...me, equippedTheme: res.equippedTheme });
      onThemes(list.themes);
      const picked = list.themes.find((t) => t.themeId === res.equippedTheme);
      if (picked && picked.games.length > 0 && !picked.games.includes(gameId)) {
        onGameChange(picked.games[0]);
      }
      showToast(pt('themes.unlockedToast'));
    } catch (e) {
      showToast(platformError(e instanceof ApiError ? e.code : 'NETWORK'));
    } finally {
      setBusyThemeId(null);
    }
  };

  const status = room?.roomInfo.status;
  const screen: 'lobby' | 'room' | 'game' = !room ? 'lobby' : status === 'waiting' ? 'room' : 'game';
  const GameScreen = GAME_SCREENS[activeGameId] ?? null;
  const showConnBanner = !!room && (connection === 'connecting' || connection === 'reconnecting');

  return (
    <div className="app-viewport">
      <div className="app-frame">
        {screen === 'lobby' && (
          <LobbyScreen
            profile={profile}
            gameId={gameId}
            games={games}
            themeId={theme.skinId}
            themes={themes}
            creating={creating}
            onGameChange={onGameChange}
            onCreateRoom={() => void createRoom()}
            onJoinRoom={(code) => void joinRoom(code)}
            onOpenThemes={() => setModal('themes')}
            onOpenRules={() => setModal('rules')}
            onOpenRename={openRename}
            onOpenBind={() => openBind('lobby')}
            onOpenLogin={() => openLogin('lobby')}
            onToast={showToast}
          />
        )}

        {screen === 'room' && room && (
          <RoomScreen
            room={room}
            maxPlayers={maxPlayers}
            configOptions={configOptions}
            onReady={(ready) => send({ type: 'room:ready', ready })}
            onAddBot={() => send({ type: 'room:add_bot' })}
            onRemoveBot={(userId) => send({ type: 'room:remove_bot', userId })}
            onUpdateConfig={(config) => send({ type: 'room:update_config', config })}
            onStart={() => send({ type: 'room:start' })}
            onLeave={() => setLeaveConfirm(true)}
            onShare={() => setShareOpen(true)}
            onSendChat={sendChat}
          />
        )}

        {screen === 'game' && room && GameScreen && (
          <GameScreen
            room={room}
            view={view}
            ended={ended}
            connection={connection}
            submitAction={submitAction}
            toggleAuto={(enabled) => send({ type: 'game:toggle_auto', enabled })}
            restart={() => send({ type: 'room:restart' })}
            leaveRoom={leaveRoom}
            openChat={() => setModal('chat')}
            actionError={actionError}
            skinId={theme.skinId}
          />
        )}

        {screen === 'lobby' && (
          <button type="button" className="me-fab" aria-label={pt('me.title')} onClick={openMe}>
            <Avatar name={profile.nickname} avatar={profile.avatar} size="sm" />
            <span>{pt('me.title')}</span>
          </button>
        )}

        {showConnBanner && (
          <div className="conn-banner" role="status">
            <PIcon name="refresh" size={13} />
            {connection === 'connecting' ? pt('room.connecting') : pt('room.reconnecting')}
          </div>
        )}

        {modal === 'themes' && (
          <ThemeSheet
            themes={themes}
            currentThemeId={theme.skinId}
            currentGameId={activeGameId}
            points={profile.points}
            busyThemeId={busyThemeId}
            onEquip={(id) => void equipTheme(id)}
            onUnlock={(id) => void unlockTheme(id)}
            onClose={() => setModal(null)}
          />
        )}
        {modal === 'rules' && <RulesSheet onClose={() => setModal(null)} />}
        {modal === 'me' && (
          <MeSheet
            profile={profile}
            games={games}
            themes={themes}
            themeId={theme.skinId}
            stats={meStats}
            statsLoading={statsLoading}
            busyAvatar={busyAvatar}
            onPickAvatar={(a) => void changeAvatar(a)}
            onEditNick={openRename}
            onOpenThemes={() => setModal('themes')}
            onBind={() => openBind('me')}
            onLogin={() => openLogin('me')}
            onClose={() => setModal(null)}
          />
        )}
        {(modal === 'bind' || modal === 'login') && (
          <Dialog
            title={modal === 'bind' ? pt('account.bindTitle') : pt('account.loginTitle')}
            icon="user"
            onClose={closeAuth}
          >
            <div className="p-dlg-sub">{modal === 'bind' ? pt('account.bindDesc') : pt('account.loginDesc')}</div>
            <div className="auth-form">
              <input
                className="nick-input"
                value={authName}
                maxLength={16}
                placeholder={pt('account.namePlaceholder')}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                onChange={(e) => {
                  setAuthName(e.target.value);
                  if (authErr) setAuthErr('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void (modal === 'bind' ? submitBind() : submitLogin());
                }}
              />
              <input
                className="nick-input"
                type="password"
                value={authPass}
                maxLength={32}
                placeholder={pt('account.passPlaceholder')}
                autoComplete={modal === 'bind' ? 'new-password' : 'current-password'}
                onChange={(e) => {
                  setAuthPass(e.target.value);
                  if (authErr) setAuthErr('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void (modal === 'bind' ? submitBind() : submitLogin());
                }}
              />
            </div>
            {authErr && <div className="nick-err">{authErr}</div>}
            <div className="p-dlg-actions">
              <button type="button" className="p-btn-ghost" disabled={authBusy} onClick={closeAuth}>
                {pt('account.cancel')}
              </button>
              <button
                type="button"
                className="p-btn-primary"
                disabled={authBusy}
                onClick={() => void (modal === 'bind' ? submitBind() : submitLogin())}
              >
                {modal === 'bind'
                  ? authBusy
                    ? pt('account.bindBusy')
                    : pt('account.bind')
                  : authBusy
                    ? pt('account.loginBusy')
                    : pt('account.login')}
              </button>
            </div>
          </Dialog>
        )}
        {modal === 'nick' && (
          <Dialog title={pt('nick.title')} icon="edit" onClose={closeRename}>
            <div className="p-dlg-sub">{pt('nick.desc')}</div>
            <div className="nick-field">
              <input
                className="nick-input"
                value={nickVal}
                maxLength={NICK_MAX}
                placeholder={pt('nick.placeholder')}
                autoComplete="off"
                autoFocus
                onChange={(e) => {
                  setNickVal(e.target.value);
                  if (nickErr) setNickErr('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void saveRename();
                }}
              />
              <button
                type="button"
                className="nick-random"
                onClick={() => {
                  setNickVal(randomNickname());
                  setNickErr('');
                }}
              >
                <PIcon name="refresh" size={12} />
                {pt('nick.random')}
              </button>
            </div>
            {nickErr && <div className="nick-err">{nickErr}</div>}
            <div className="p-dlg-actions">
              <button type="button" className="p-btn-ghost" onClick={closeRename}>
                {pt('nick.cancel')}
              </button>
              <button type="button" className="p-btn-primary" disabled={nickBusy} onClick={() => void saveRename()}>
                {pt('nick.save')}
              </button>
            </div>
          </Dialog>
        )}
        {modal === 'chat' && room && (
          <ChatSheet
            messages={room.chatHistory}
            selfId={room.youId}
            onSend={sendChat}
            onClose={() => setModal(null)}
          />
        )}
        {shareOpen && room && (
          <ShareDialog code={room.roomInfo.code} onClose={() => setShareOpen(false)} onToast={showToast} />
        )}
        {leaveConfirm && (
          <Dialog title={theme.t('game.exit.title')} onClose={() => setLeaveConfirm(false)}>
            <div className="p-dlg-sub">{theme.t('game.exit.body')}</div>
            <div className="p-dlg-actions">
              <button type="button" className="p-btn-ghost" onClick={() => setLeaveConfirm(false)}>
                {pt('room.leaveConfirmStay')}
              </button>
              <button type="button" className="p-btn-primary" onClick={leaveRoom}>
                {theme.t('game.exit.leave')}
              </button>
            </div>
          </Dialog>
        )}

        {toast && (
          <div className="p-toast" key={toast.id} role="status">
            {toast.msg}
          </div>
        )}
      </div>
    </div>
  );
}
