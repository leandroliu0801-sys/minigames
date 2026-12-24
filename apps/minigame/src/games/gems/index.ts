/**
 * S5 · gems 玩法分包入口（构建为 dist/games/gems/game.js，由 wx.loadSubpackage 按需加载）
 *
 * 分包只依赖 @boardgame/gems-core + @boardgame/engine-core + @boardgame/shared 的源码（esbuild 打进本文件），
 * 与主包共享同一个全局对象（GameGlobal）：执行后把玩法模块注册到 GameGlobal.__BGH_GAME_MODULES__.gems_core，
 * 主包 game-loader 据此拿到 create(host) 渲染器实例。主包不包含任何 gems 内核代码。
 */
import { createGemsRenderer } from './renderer.ts';
import type { GameSubpackageModule } from '../../platform/game-shell.ts';

// 变量名带前缀：预览壳里分包与主包共用同一个全局脚本作用域，避免与主包顶层临时变量重名
const bghGlobalScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
// 小游戏基础库没有 structuredClone；规则内核深拷贝依赖它（主包已兜底，这里再兜一层防单独加载）
if (typeof bghGlobalScope.structuredClone !== 'function') {
  bghGlobalScope.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

const BGH_GAME_MODULES_KEY = '__BGH_GAME_MODULES__';
const bghModuleRegistry: Record<string, GameSubpackageModule> =
  bghGlobalScope[BGH_GAME_MODULES_KEY] || (bghGlobalScope[BGH_GAME_MODULES_KEY] = {});
bghModuleRegistry.gems_core = {
  gameId: 'gems_core',
  create: (host) => createGemsRenderer(host),
};
