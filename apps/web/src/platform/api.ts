import type {
  BindAccountRequest,
  CreateRoomResponse,
  GameCatalogEntry,
  GuestLoginResponse,
  LoginRequest,
  MyStatsResponse,
  RoomSummary,
  ThemePackInfo,
  UserProfile,
} from '@boardgame/shared';

const TOKEN_KEY = 'bgh.token';
const NICK_KEY = 'bgh.nickname';
const GAME_KEY = 'bgh.game';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
export function getStoredNickname(): string | null {
  try {
    return localStorage.getItem(NICK_KEY);
  } catch {
    return null;
  }
}
export function setStoredNickname(nickname: string): void {
  try {
    localStorage.setItem(NICK_KEY, nickname);
  } catch {
    /* ignore */
  }
}
/** 上次选择的玩法（刷新后保持，避免经典电网等主题因玩法重置被回退） */
export function getStoredGame(): string | null {
  try {
    return localStorage.getItem(GAME_KEY);
  } catch {
    return null;
  }
}
export function setStoredGame(gameId: string): void {
  try {
    if (gameId) localStorage.setItem(GAME_KEY, gameId);
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

async function request<T>(method: string, path: string, body?: unknown, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK', 0);
  }
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const code = (data as { code?: string } | null)?.code ?? 'INTERNAL';
    throw new ApiError(code, res.status);
  }
  return data as T;
}

export const api = {
  guest: (nickname?: string, token?: string | null) =>
    request<GuestLoginResponse>('POST', '/api/auth/guest', { nickname, token: token ?? undefined }),
  me: (token: string) => request<UserProfile>('GET', '/api/auth/me', undefined, token),
  bindAccount: (token: string, body: BindAccountRequest) =>
    request<UserProfile>('POST', '/api/auth/bind', body, token),
  login: (body: LoginRequest) => request<GuestLoginResponse>('POST', '/api/auth/login', body),
  updateProfile: (token: string, patch: { nickname?: string; avatar?: string }) =>
    request<UserProfile>('PATCH', '/api/auth/me', patch, token),
  myStats: (token: string) => request<MyStatsResponse>('GET', '/api/me/stats', undefined, token),
  games: (token: string | null) => request<GameCatalogEntry[]>('GET', '/api/games', undefined, token),
  createRoom: (token: string, gameId: string, config?: Record<string, unknown>) =>
    request<CreateRoomResponse>('POST', '/api/rooms', { gameId, config }, token),
  roomSummary: (code: string) => request<RoomSummary>('GET', `/api/rooms/${encodeURIComponent(code)}`),
  themes: (token: string | null) =>
    request<{ themes: ThemePackInfo[] }>('GET', '/api/themes', undefined, token),
  equipTheme: (token: string, themeId: string) =>
    request<{ equippedTheme: string }>('PUT', '/api/me/equipped-theme', { themeId }, token),
  unlockTheme: (token: string, themeId: string) =>
    request<{ ok: true; points: number; equippedTheme: string }>(
      'POST',
      `/api/themes/${encodeURIComponent(themeId)}/unlock`,
      {},
      token,
    ),
};
