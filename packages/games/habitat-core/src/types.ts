import type { RankingEntry } from '@boardgame/shared';

/** All ids are abstract; player-facing wording comes from the theme pack. */
export type Phase = 'TOKEN_TAKE' | 'TOKEN_PLACE' | 'TURN_END' | 'GAME_OVER';
export type BoardSide = 'river' | 'island';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface HabitatConfig {
  boardSide: BoardSide;
  turnTimeoutSeconds: number;
  difficulty: Difficulty;
}

export interface CellState {
  stack: string[];
  cube: boolean;
}

export interface StagedToken {
  cell: string;
  terr: string;
}

export interface HandCard {
  cardId: string;
  cubesLeft: number;
}

export interface HabitatPlayerState {
  id: string;
  nickname: string;
  seat: number;
  board: Record<string, CellState>;
  pending: string[];
  staged: StagedToken[];
  hand: HandCard[];
  completed: string[];
  cardTaken: boolean;
  cubesPlaced: number;
}

export interface HabitatState {
  round: number;
  phase: Phase;
  activePlayerId: string | null;
  startingSeat: number;
  seed: string;
  boardSide: BoardSide;
  turnTimeoutSeconds: number;
  /** 本局配置（含 AI 难度） */
  config: HabitatConfig;
  players: HabitatPlayerState[];
  bag: string[];
  zones: Record<string, string[]>;
  market: string[];
  deck: string[];
  cubePool: number;
  pendingEndGame: boolean;
  endReason: 'pouch_empty' | 'board_full' | null;
}

export type HabitatAction =
  | { type: 'TAKE_TOKENS'; zone: string }
  | { type: 'PLACE_TOKEN'; cell: string; terr: string }
  | { type: 'UNDO_TOKEN'; cell?: string }
  | { type: 'CONFIRM_PLACEMENT' }
  | { type: 'TAKE_CARD'; cardId: string }
  | { type: 'PLACE_CUBE'; cardId: string }
  | { type: 'END_TURN' };

export type HabitatEvent =
  | { type: 'ROUND_START'; round: number }
  | { type: 'TOKENS_TAKEN'; actorId: string; zone: string; tokens: string[] }
  | { type: 'TOKEN_PLACED'; actorId: string; cell: string; terr: string; height: number }
  | { type: 'PLACEMENT_CONFIRMED'; actorId: string; count: number }
  | { type: 'CARD_TAKEN'; actorId: string; cardId: string }
  | { type: 'CUBE_PLACED'; actorId: string; cardId: string; cell: string }
  | { type: 'CARD_COMPLETED'; actorId: string; cardId: string }
  | { type: 'TURN_ENDED'; actorId: string; round: number }
  | { type: 'ENDGAME_TRIGGERED'; reason: string }
  | { type: 'GAME_OVER'; rankings: RankingEntry[] };

export interface CellSummary {
  top: string | null;
  height: number;
  cube: boolean;
}

export interface HabitatPlayerView {
  id: string;
  nickname: string;
  seat: number;
  board: Record<string, CellSummary>;
  hand: Array<{ cardId: string; cubesLeft: number }>;
  completed: string[];
  cubesPlaced: number;
  /** 本人视图：暂存区待暂放地形片（他人视图恒为空数组，仅以 pendingCount 汇总） */
  pending: string[];
  /** 暂存区总量（pending + staged；他人视图唯一可见的暂存信息） */
  pendingCount: number;
  staged: StagedToken[];
}

export interface HabitatPlayerViewData {
  round: number;
  phase: Phase;
  activePlayerId: string | null;
  boardSide: BoardSide;
  you: string | null;
  yourTurn: boolean;
  players: HabitatPlayerView[];
  bagCount: number;
  zones: Record<string, string[]>;
  market: string[];
  deckCount: number;
  cubePool: number;
  endReason: string | null;
  rankings: RankingEntry[];
}

export interface HabitatHints {
  placeable: Record<string, string[]>;
  staged: StagedToken[];
  canConfirm: boolean;
  cubeTargets: Array<{ cardId: string; cell: string }>;
  emptyCells: number;
}

export type { RankingEntry };
