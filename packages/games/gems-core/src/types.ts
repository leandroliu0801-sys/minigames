import type {
  BonusResourceId,
  ResourceId,
  TierId,
  RankingEntry,
} from '@boardgame/shared';

export interface GemsCardDef {
  id: string;
  tier: TierId;
  bonus: BonusResourceId;
  points: number;
  cost: Partial<Record<BonusResourceId, number>>;
}

export interface GemsPatronDef {
  id: string;
  points: number;
  requirements: Partial<Record<BonusResourceId, number>>;
}

/** AI 难度：easy = 原版托管策略；normal = 正常智力；hard = 高智力（带封锁与前瞻） */
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface GemsConfig {
  targetPoints: number;
  turnTimeoutSeconds: number;
  difficulty: Difficulty;
}

export type GemsPhase = 'MAIN_ACTION' | 'DISCARD_RESOURCES' | 'CHOOSE_PATRON' | 'GAME_OVER';

export interface GemsReservedCard {
  card: GemsCardDef;
  fromDeck: boolean;
}

export interface GemsPlayerState {
  id: string;
  nickname: string;
  seat: number;
  resources: Record<ResourceId, number>;
  purchasedCards: GemsCardDef[];
  reservedCards: GemsReservedCard[];
  patrons: GemsPatronDef[];
  points: number;
}

export interface GemsRanking extends RankingEntry {
  playerId: string;
  rank: number;
  score: number;
  details: {
    cards: number;
    cardPoints: number;
    patronPoints: number;
    seat: number;
  };
}

export interface GemsState {
  config: GemsConfig;
  phase: GemsPhase;
  round: number;
  startingSeat: number;
  currentSeat: number;
  finalRoundTriggered: boolean;
  bank: Record<ResourceId, number>;
  /** 数组末尾为牌堆顶（严格保密） */
  decks: Record<TierId, GemsCardDef[]>;
  boardCards: Record<TierId, Array<GemsCardDef | null>>;
  patrons: GemsPatronDef[];
  players: GemsPlayerState[];
  eligiblePatronIds: string[] | null;
}

export type GemsAction =
  | { type: 'TAKE_THREE'; resources: BonusResourceId[] }
  | { type: 'TAKE_TWO'; resource: BonusResourceId }
  | { type: 'RESERVE_BOARD'; tier: TierId; index: number }
  | { type: 'RESERVE_DECK'; tier: TierId }
  | { type: 'BUY_BOARD'; tier: TierId; index: number }
  | { type: 'BUY_RESERVED'; cardId: string }
  | { type: 'DISCARD'; resources: Partial<Record<ResourceId, number>> }
  | { type: 'CHOOSE_PATRON'; patronId: string };

export type GemsEvent =
  | { type: 'TAKE_RESOURCES'; actorId: string; resources: Partial<Record<BonusResourceId, number>> }
  | {
      type: 'RESERVE_CARD';
      actorId: string;
      tier: TierId;
      source: 'board' | 'deck';
      cardId?: string;
      gainedWild: boolean;
    }
  | {
      type: 'BUY_CARD';
      actorId: string;
      tier: TierId;
      cardId: string;
      points: number;
      source: 'board' | 'reserved';
    }
  | { type: 'DISCARD_RESOURCES'; actorId: string; resources: Partial<Record<ResourceId, number>> }
  | { type: 'CLAIM_PATRON'; actorId: string; patronId: string; points: number }
  | { type: 'FINAL_ROUND'; actorId: string; score: number }
  | { type: 'GAME_OVER' }
  | { type: 'PROMPT_DISCARD'; actorId: string; count: number }
  | { type: 'PROMPT_PATRON'; actorId: string; count: number };

export type AffordStatus = 'free' | 'withGold' | 'no';

export interface GemsCardAfford {
  status: AffordStatus;
  goldNeeded: number;
  shortage: number;
  total: number;
  pay: Partial<Record<BonusResourceId, number>>;
}

export interface GemsHints {
  canTakeThree: boolean;
  takeThreeMax: number;
  takeTwoColors: BonusResourceId[];
  canReserve: boolean;
  canBlindReserve: Record<TierId, boolean>;
  board: Record<string, GemsCardAfford>;
  reserved: Record<string, GemsCardAfford>;
  affordableBoardCardIds: string[];
  affordableReservedCardIds: string[];
}

export interface GemsPlayerView {
  gameId: 'gems_core';
  config: GemsConfig;
  phase: GemsPhase;
  round: number;
  startingSeat: number;
  currentSeat: number;
  finalRoundTriggered: boolean;
  bank: Record<ResourceId, number>;
  boardCards: Record<TierId, Array<GemsCardDef | null>>;
  deckCounts: Record<TierId, number>;
  patrons: GemsPatronDef[];
  players: Array<{
    id: string;
    nickname: string;
    seat: number;
    resources: Record<ResourceId, number>;
    points: number;
    cardCount: number;
    purchasedCards: GemsCardDef[];
    bonuses: Record<BonusResourceId, number>;
    reservedCards: Array<GemsReservedCard | { tier: TierId; hidden: true }>;
    patrons: GemsPatronDef[];
  }>;
  viewerId: string | null;
  hints: GemsHints;
  mustDiscard: number;
  eligiblePatronIds: string[];
  rankings?: GemsRanking[];
}
