import type { GameMeta, RankingEntry } from '@boardgame/shared';

export interface GamePlayerInit {
  id: string;
  nickname: string;
  seat: number;
}

export interface SetupContext<TConfig> {
  players: GamePlayerInit[];
  config: TConfig;
  rngSeed: string;
}

export interface GameEventBase {
  type: string;
  actorId?: string;
  [k: string]: unknown;
}

export interface ValidActionDescriptor<TAction = unknown> {
  type: string;
  label: string;
  action: TAction;
}

export interface TurnInfo {
  round: number;
  phase: string;
  activePlayerIds: string[];
}

export interface GameEndResult {
  ended: boolean;
  rankings?: RankingEntry[];
}

export interface ApplyActionResult<TState, TAction> {
  valid: boolean;
  error?: string;
  errorCode?: string;
  nextState?: TState;
  events?: GameEventBase[];
}

export interface GamePlugin<TState, TAction, TConfig, TPlayerView> {
  meta: GameMeta & { defaultConfig: TConfig };
  normalizeConfig?(raw: unknown): TConfig;
  setup(ctx: SetupContext<TConfig>): TState;
  getTurnInfo(state: TState): TurnInfo;
  getValidActions(state: TState, playerId: string): ValidActionDescriptor<TAction>[];
  applyAction(state: TState, playerId: string, action: TAction): ApplyActionResult<TState, TAction>;
  getPlayerView(state: TState, viewerId: string | null): TPlayerView;
  checkGameEnd(state: TState): GameEndResult;
  pickBotAction(state: TState, playerId: string): TAction;
}

export interface GameEventEnvelope<E extends GameEventBase = GameEventBase> {
  id: string;
  seq: number;
  createdAt: number;
  event: E;
}

export type SubmitErrorCode =
  | 'GAME_ALREADY_ENDED'
  | 'VERSION_CONFLICT'
  | 'DUPLICATE_ACTION'
  | 'NOT_YOUR_TURN'
  | 'INVALID_ACTION';

export type SubmitOutcome<E extends GameEventBase = GameEventBase> =
  | {
      ok: true;
      stateVersion: number;
      events: GameEventEnvelope<E>[];
      turnInfo: TurnInfo;
      ended: boolean;
      endResult: GameEndResult | null;
    }
  | {
      ok: false;
      errorCode: SubmitErrorCode;
      detail?: string;
    };
