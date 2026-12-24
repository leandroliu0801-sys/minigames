import type { RankingEntry } from '@boardgame/shared';
import type { Card, CardLevel, Effect, GemColor, Trigger } from './cards';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface GizmosConfig {
  turnTimeoutSeconds: number;
  difficulty: Difficulty;
}

export type GizmosPhase =
  | 'action'
  | 'research'
  | 'extra-file'
  | 'extra-research'
  | 'extra-pick'
  | 'free-build'
  | 'choose-color'
  | 'ended';

export interface GizmosPlayer {
  id: string;
  name: string;
  seat: number;
  gems: Record<GemColor, number>;
  cards: Card[];
  filed: Card[];
  upgrades: { storage: number; research: number; gemLimit: number };
  tokens: number;
  bonusPoints: number;
  forbidden: Array<'file' | 'research'>;
}

export interface GizmosState {
  config: GizmosConfig;
  decks: Record<CardLevel, Card[]>;
  display: Record<CardLevel, Card[]>;
  gemPool: GemColor[];
  players: GizmosPlayer[];
  current: number;
  phase: GizmosPhase;
  researchLevel: CardLevel | null;
  researchPool: Card[];
  pendingExtra: Array<{ kind: 'file' | 'research' | 'free-build' }>;
  researchIsExtra: boolean;
  /** remaining extra Pick actions to resolve in the 'extra-pick' phase */
  pendingPicks: number;
  pendingColors: number;
  triggered: string[];
  turn: number;
  endBy: number | null;
  remainingTurns: number;
  /** internal mulberry32 state (never exposed in playerView) */
  rngState: number;
}

export interface PayOption {
  spend: Partial<Record<GemColor, number>>;
  converters: string[];
}

export type GizmosAction =
  | { type: 'PICK_GEM'; index: number }
  | { type: 'BUILD_CARD'; cardId: string; optionIndex?: number }
  | { type: 'FILE_CARD'; cardId: string }
  | { type: 'START_RESEARCH'; level: CardLevel }
  | { type: 'RESOLVE_RESEARCH'; cardId?: string; mode: 'build' | 'file' | 'skip'; optionIndex?: number }
  | { type: 'CANCEL_RESEARCH' }
  | { type: 'RESOLVE_EXTRA_FILE'; cardId?: string }
  | { type: 'START_EXTRA_RESEARCH'; level: CardLevel }
  | { type: 'RESOLVE_EXTRA_PICK'; index?: number }
  | { type: 'RESOLVE_FREE_BUILD'; cardId?: string }
  | { type: 'CHOOSE_COLOR'; color: GemColor }
  | { type: 'PASS' };

export type GizmosEvent =
  | { type: 'PICK_GEM'; actorId: string; color: GemColor }
  | { type: 'GAIN_GEM'; actorId: string; color: GemColor; amount: number }
  | { type: 'GEM_WASTED'; actorId: string; color: GemColor }
  | { type: 'EXTRA_PICK'; actorId: string; color: GemColor }
  | { type: 'CHOOSE_COLOR'; actorId: string; color: GemColor }
  | { type: 'BUILD_CARD'; actorId: string; cardId: string; level: CardLevel; points: number; fromArchive: boolean; fromResearch: boolean }
  | { type: 'FREE_BUILD'; actorId: string; cardId: string }
  | { type: 'FILE_CARD'; actorId: string; level: CardLevel; hidden: true }
  | { type: 'EXTRA_FILE'; actorId: string; level: CardLevel; hidden: true }
  | { type: 'RESEARCH_START'; actorId: string; level: CardLevel; count: number; extra: boolean }
  | { type: 'RESOLVE_RESEARCH'; actorId: string; mode: 'build' | 'file' | 'skip' }
  | { type: 'RESEARCH_CANCEL'; actorId: string }
  | { type: 'TRIGGER'; actorId: string; cardId: string; effect: Effect }
  | { type: 'GAIN_POINTS'; actorId: string; amount: number }
  | { type: 'UPGRADE'; actorId: string; stat: 'storage' | 'research' | 'gemLimit'; amount: number }
  | { type: 'FORBID'; actorId: string; action: 'file' | 'research' }
  | { type: 'CONVERTER_USED'; actorId: string; cardId: string }
  | { type: 'PASS'; actorId: string }
  | { type: 'END_TRIGGER'; actorId: string }
  | { type: 'GAME_OVER' };

export interface GizmosViewPlayer {
  id: string;
  name: string;
  seat: number;
  gems: Record<GemColor, number>;
  cards: Card[];
  /** own archive is visible; other players' archives are hidden placeholders */
  filed: Array<Card | { hidden: true; id: string; level: CardLevel }>;
  filedCount: number;
  upgrades: { storage: number; research: number; gemLimit: number };
  tokens: number;
  bonusPoints: number;
  forbidden: Array<'file' | 'research'>;
  points: number;
  gemTotal: number;
}

export interface GizmosRanking extends RankingEntry {
  playerId: string;
  rank: number;
  score: number;
  details: {
    cards: number;
    cardPoints: number;
    tokens: number;
    gems: number;
    seat: number;
  };
}

export interface GizmosPlayerView {
  gameId: 'gizmos_core';
  config: GizmosConfig;
  phase: GizmosPhase;
  turn: number;
  currentId: string | null;
  currentSeat: number;
  endBy: string | null;
  remainingTurns: number;
  gemPool: GemColor[];
  display: Record<CardLevel, Card[]>;
  deckCounts: Record<CardLevel, number>;
  researchLevel: CardLevel | null;
  /** only filled when the viewer is the active researcher */
  researchPool: Card[];
  researchIsExtra: boolean;
  /** remaining extra Pick actions to resolve in the 'extra-pick' phase */
  pendingPicks: number;
  pendingColors: number;
  pendingExtraCount: number;
  triggered: string[];
  players: GizmosViewPlayer[];
  viewerId: string | null;
  /** pay options for every viewer card that has at least one option (keyed by card id) */
  buildOptions: Record<string, PayOption[]>;
  /** total number of pending extra actions still queued (public count only) */
  rankings?: GizmosRanking[];
}

/** Trigger descriptor used by the pure rule helpers */
export interface TriggerEvent {
  action: 'pick' | 'build' | 'file' | 'research';
  color?: GemColor;
  /** building a Generic Gizmo counts as every color for Build triggers */
  generic?: boolean;
  level?: CardLevel;
  fromArchive?: boolean;
}

export type TriggerLike = Trigger;
