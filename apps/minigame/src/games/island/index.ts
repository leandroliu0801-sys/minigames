/**
 * S11 · island 玩法分包入口（构建为 dist/games/island/game.js，由 wx.loadSubpackage 按需加载）
 */
import { createIslandRenderer } from './renderer.ts';
import type { GameSubpackageModule } from '../../platform/game-shell.ts';

const bghGlobalScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
if (typeof bghGlobalScope.structuredClone !== 'function') {
  bghGlobalScope.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

const BGH_GAME_MODULES_KEY = '__BGH_GAME_MODULES__';
const bghModuleRegistry: Record<string, GameSubpackageModule> =
  bghGlobalScope[BGH_GAME_MODULES_KEY] || (bghGlobalScope[BGH_GAME_MODULES_KEY] = {});
bghModuleRegistry.island_core = {
  gameId: 'island_core',
  create: (host) => createIslandRenderer(host),
};
