import type { ComponentType } from 'react';
import type { GameEndedPayload, GameViewPayload, RoomStatePayload } from '@boardgame/shared';
import type { ConnectionState } from '../platform/ws';
import { GemsGameScreen } from './gems-core/ui/GemsGameScreen';
import { GridGameScreen } from './grid-core/ui/GridGameScreen';
import { HabitatGameScreen } from './habitat-core/ui/HabitatGameScreen';
import { IslandGameScreen } from './island-core/ui/IslandGameScreen';
import { GizmosGameScreen } from './gizmos-core/ui/GizmosGameScreen';

/** 平台传给玩法界面的统一契约：只传抽象视图 + 动作通道，不传任何主题/文案 */
export interface GameScreenProps {
  room: RoomStatePayload;
  view: GameViewPayload | null;
  ended: GameEndedPayload | null;
  connection: ConnectionState;
  submitAction: (action: unknown) => void;
  toggleAuto: (enabled: boolean) => void;
  restart: () => void;
  leaveRoom: () => void;
  openChat: () => void;
  actionError: { code: string; nonce: number } | null;
  skinId: string;
}

/** gameId -> 玩法界面组件（平台外壳只按 gameId 查表） */
export const GAME_SCREENS: Record<string, ComponentType<GameScreenProps>> = {
  gems_core: GemsGameScreen,
  grid_core: GridGameScreen,
  habitat_core: HabitatGameScreen,
  island_core: IslandGameScreen,
  gizmos_core: GizmosGameScreen,
};
