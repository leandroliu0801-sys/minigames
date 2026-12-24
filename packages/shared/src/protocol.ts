/**
 * REST / WebSocket 协议（见 docs/04-modules-and-data-model.md 第 2 节）。
 */
import type {
  ChatMessage,
  GameEndedPayload,
  GameViewPayload,
  RoomStatePayload,
  RoomSummary,
} from './types';

// ---------------------------------------------------------------------------
// REST
// ---------------------------------------------------------------------------
export interface GuestLoginRequest {
  nickname?: string;
  /** 已登录过的游客可带上旧 token 以恢复账号 */
  token?: string;
}
export interface GuestLoginResponse {
  userId: string;
  token: string;
  nickname: string;
  avatar: string;
  /** 已绑定的登录账号名；空字符串=未绑定的游客 */
  loginName: string;
  points: number;
  equippedTheme: string;
}

/** 游客账号绑定登录账号（账号名 + 密码） */
export interface BindAccountRequest {
  loginName: string;
  password: string;
}

/** 用已绑定的账号密码登录（任意设备 / 任意地址找回原账号） */
export interface LoginRequest {
  loginName: string;
  password: string;
}

/** 个人资产统计（「我的」面板） */
export interface MyMatchBrief {
  matchId: string;
  gameId: string;
  roomCode: string;
  endedAt: number;
  totalRounds: number;
  durationSeconds: number;
  rank: number;
  score: number;
  pointsDelta: number;
  playerCount: number;
}

export interface MyStatsResponse {
  matches: number;
  wins: number;
  recent: MyMatchBrief[];
}

export interface CreateRoomRequest {
  gameId: string;
  config?: Record<string, unknown>;
}
export interface CreateRoomResponse {
  roomCode: string;
  room: RoomSummary;
}

export interface GameCatalogEntry {
  gameId: string;
  minPlayers: number;
  maxPlayers: number;
  /** 该玩法的默认主题（支持该玩法的免费默认主题） */
  defaultThemeId: string;
  configOptions?: Record<string, unknown>;
  /** 支持该玩法的主题列表（ThemePack v3） */
  themes: Array<{ themeId: string; name: string; tagline: string; owned: boolean }>;
}

// ---------------------------------------------------------------------------
// WebSocket：客户端 → 服务端
// ---------------------------------------------------------------------------
export type ClientEvent =
  | { type: 'room:join'; roomCode: string; token: string }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:add_bot' }
  | { type: 'room:remove_bot'; userId: string }
  | { type: 'room:update_config'; config?: Record<string, unknown>; gameId?: string }
  | { type: 'room:start' }
  | { type: 'room:restart' }
  | { type: 'game:action'; stateVersion: number; actionId: string; action: unknown }
  | { type: 'game:toggle_auto'; enabled: boolean }
  | { type: 'chat:send'; content: string; chatType?: 'text' | 'quick' }
  | { type: 'room:leave' }
  | { type: 'ping' };

// ---------------------------------------------------------------------------
// WebSocket：服务端 → 客户端
// ---------------------------------------------------------------------------
export type ServerEvent =
  | ({ type: 'room:state' } & RoomStatePayload)
  | ({ type: 'game:view' } & GameViewPayload)
  | { type: 'game:action_rejected'; actionId: string; errorCode: string }
  | ({ type: 'game:ended' } & GameEndedPayload)
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'error'; code: string; message?: string }
  | { type: 'pong'; ts: number };

export type ClientEventType = ClientEvent['type'];
export type ServerEventType = ServerEvent['type'];

export function isClientEvent(x: unknown): x is ClientEvent {
  return !!x && typeof x === 'object' && typeof (x as { type?: unknown }).type === 'string';
}
