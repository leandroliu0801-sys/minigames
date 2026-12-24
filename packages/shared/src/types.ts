/**
 * 平台公共类型：抽象 ID、玩法元信息、房间/协议数据结构。
 * 这里只放「平台级」与「玩法无关」的类型；具体玩法的 State/Action 由各自插件包定义。
 */

/** 抽象加成/资源 ID（与主题无关，永不改） */
export type BonusResourceId = 'res_1' | 'res_2' | 'res_3' | 'res_4' | 'res_5';
export type ResourceId = BonusResourceId | 'wild';
export type TierId = 'tier_1' | 'tier_2' | 'tier_3';

export const BONUS_RESOURCE_IDS: BonusResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'];
export const RESOURCE_IDS: ResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];
export const TIER_IDS: TierId[] = ['tier_1', 'tier_2', 'tier_3'];

export type GameId = string;

export interface GameMeta {
  /** 内部代号，不直接展示给玩家（展示名由主题 vocabulary.gameTitle 提供） */
  id: GameId;
  minPlayers: number;
  maxPlayers: number;
  /** 默认主题 skinId */
  defaultSkinId: string;
  /** 可选目标分等由插件自行声明；平台只透传 */
  configOptions?: Record<string, unknown>;
}

export interface RankingEntry {
  playerId: string;
  rank: number;
  score: number;
  /** 展示明细：全部为抽象 ID 与数值，不含文案 */
  details?: Record<string, string | number>;
}

/** 错误码：界面文案由客户端按主题/平台 i18n 映射 */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_ALREADY_STARTED'
  | 'ROOM_NOT_STARTED'
  | 'ROOM_NOT_ENOUGH_PLAYERS'
  | 'ROOM_NOT_ALL_READY'
  | 'NOT_HOST'
  | 'GAME_ALREADY_ENDED'
  | 'GAME_NOT_ACTIVE'
  | 'VERSION_CONFLICT'
  | 'DUPLICATE_ACTION'
  | 'NOT_YOUR_TURN'
  | 'INVALID_ACTION'
  | 'SKIN_NOT_FOUND'
  | 'SKIN_NOT_OWNED'
  | 'SKIN_NOT_PURCHASABLE'
  | 'INSUFFICIENT_POINTS'
  | 'INVALID_CREDENTIALS'
  | 'LOGIN_NAME_TAKEN'
  | 'ALREADY_BOUND'
  | 'INTERNAL';

export interface ApiError {
  code: ErrorCode;
  message?: string;
}

/** 可选头像 id（手绘动物头像，对应 /avatars/<id>.svg）；空字符串表示使用昵称首字 */
export const AVATAR_CHOICES = [
  'fox',
  'cat',
  'panda',
  'frog',
  'tiger',
  'rabbit',
  'koala',
  'penguin',
  'octopus',
  'unicorn',
  'whale',
  'lion',
] as const;
export type AvatarId = (typeof AVATAR_CHOICES)[number];

/** 早期版本存的是 emoji，读取/校验时自动映射到新头像 id */
export const LEGACY_AVATAR_EMOJI: Record<string, AvatarId> = {
  '🦊': 'fox',
  '🐱': 'cat',
  '🐼': 'panda',
  '🐸': 'frog',
  '🐯': 'tiger',
  '🐰': 'rabbit',
  '🐨': 'koala',
  '🐧': 'penguin',
  '🐙': 'octopus',
  '🦄': 'unicorn',
  '🐳': 'whale',
  '🦁': 'lion',
};

/** 归一化头像值：'' 表示首字；合法 id 或旧 emoji 映射为 id；非法返回 null */
export function normalizeAvatar(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw === '') return '';
  if ((AVATAR_CHOICES as readonly string[]).includes(raw)) return raw;
  return LEGACY_AVATAR_EMOJI[raw] ?? null;
}

/** 头像资源地址（/avatars/<id>.svg）；无头像或非法返回 null */
export function avatarAssetPath(avatar: string | undefined | null): string | null {
  const id = normalizeAvatar(avatar ?? '');
  return id ? `/avatars/${id}.svg` : null;
}

export interface UserProfile {
  userId: string;
  nickname: string;
  /** 头像：AVATAR_CHOICES 之一；空字符串表示用昵称首字 */
  avatar: string;
  /** 已绑定的登录账号名；空字符串表示尚未绑定的游客 */
  loginName: string;
  isGuest: boolean;
  points: number;
  /** 当前装备的主题 id（空字符串=使用默认主题）；主题全局生效，该主题下的所有游戏共用 */
  equippedTheme: string;
}

export type RoomStatus = 'waiting' | 'playing' | 'ended';

export interface RoomMemberInfo {
  userId: string;
  nickname: string;
  /** 头像 id（空字符串=首字）；机器人固定为空 */
  avatar?: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  online: boolean;
  auto: boolean;
  seat: number;
  /** 个人视角皮肤（仅本人可见；广播时对其他成员不携带） */
  skinId?: string;
}

export interface RoomInfo {
  code: string;
  gameId: string;
  hostId: string;
  status: RoomStatus;
  config: Record<string, unknown>;
  /** Phase 2 预留：房主请客全房共享皮肤 */
  sharedSkinId?: string;
  members: RoomMemberInfo[];
  createdAt: number;
  version: number;
}

export interface ChatMessage {
  id: string;
  kind: 'text' | 'system';
  /** kind === 'system' 时：系统短语 code，由客户端 i18n 渲染；kind === 'text' 时为文本内容 */
  content: string;
  params?: Record<string, string | number>;
  senderId?: string;
  senderName?: string;
  createdAt: number;
}

/** 房间概况（加入前查询） */
export interface RoomSummary {
  code: string;
  gameId: string;
  status: RoomStatus;
  memberCount: number;
  maxPlayers: number;
  hostId: string;
  createdAt: number;
}

export interface RoomStatePayload {
  roomInfo: RoomInfo;
  members: RoomMemberInfo[];
  chatHistory: ChatMessage[];
  youId: string;
}

export interface GameViewPayload {
  stateVersion: number;
  playerView: unknown;
  turnInfo: { round: number; phase: string; activePlayerIds: string[] };
  validActions: Array<{ type: string; label: string; action: unknown }>;
  recentEvents: Array<{ id: string; seq: number; createdAt: number; event: { type: string; [k: string]: unknown } }>;
  logSeq: number;
  turnDeadlineAt: number | null;
  ended: boolean;
}

export interface GameEndedPayload {
  matchId: string;
  gameId: string;
  rankings: RankingEntry[];
  pointChanges: Record<string, number>;
  durationSeconds: number;
  totalRounds: number;
}

/** 皮肤包信息（ThemePack v2 旧模型，保留类型兼容；v3 起使用 ThemePackInfo） */
export interface SkinPackInfo {
  skinId: string;
  gameId: string;
  name: string;
  tagline: string;
  styleTag: string;
  rarity: string;
  price: { type: 'free' } | { type: 'points'; points: number } | { type: 'cash'; cents: number };
  preview: { cover: string; screenshots: string[] };
  manifestVersion: string;
  owned: boolean;
  equipped: boolean;
}

/** 主题包信息（ThemePack v3）：一个主题覆盖其支持的所有游戏 */
export interface ThemePackInfo {
  themeId: string;
  name: string;
  tagline: string;
  styleTag: string;
  rarity: string;
  price: { type: 'free' } | { type: 'points'; points: number } | { type: 'cash'; cents: number };
  preview: { cover: string; screenshots: string[] };
  manifestVersion: string;
  /** 该主题支持的游戏（由 packs/<gameId>.json 推导） */
  games: string[];
  /** gameId -> 该主题下这款游戏的展示名（pack.vocabulary.gameTitle） */
  gameTitles: Record<string, string>;
  /** gameId -> 该主题下这款游戏的展示标语（pack.brand.tagline，未填时回退主题级 tagline） */
  gameTaglines?: Record<string, string>;
  /** gameId -> 该主题下这款游戏的专属封面 URL（pack.brand.preview.cover，未填时回退主题级封面） */
  gameCovers?: Record<string, string>;
  /** 是否默认主题（同游戏多主题时优先回退到它） */
  isDefault: boolean;
  owned: boolean;
  equipped: boolean;
}

export const POINTS_REWARD: Record<number, number> = { 1: 25, 2: 10 };
