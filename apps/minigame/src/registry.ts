/**
 * BoardGame Hub 小游戏版 · 玩法注册表（S5）
 *
 * 主包只认这张表：哪些玩法已可用、对应哪个分包（game.json 的 subpackages name / root）、
 * 未开放的玩法一律 status: 'soon'。平台主包不写 `if (gameId === 'gems')` 这类分支，
 * 差异全部走注册表 + 主题 pack + 分包入口（见 SKILL.md §2）。
 */
export type GameStatus = 'playable' | 'soon';

export type GameRegistryEntry = {
  /** 玩法内核 id（与主题 pack / 事件日志一致） */
  gameId: string;
  /** game.json subpackages[].name（playable 必填） */
  subpackage?: string;
  /** 分包根目录（相对 dist，末尾带 /；playable 必填） */
  root?: string;
  /** 分包入口文件（相对分包根目录；微信小游戏固定为 game.js） */
  entry?: string;
  status: GameStatus;
};

export const GAME_REGISTRY: GameRegistryEntry[] = [
  { gameId: 'gems_core', subpackage: 'gems', root: 'games/gems/', entry: 'game.js', status: 'playable' },
  { gameId: 'grid_core', subpackage: 'grid', root: 'games/grid/', entry: 'game.js', status: 'playable' },
  { gameId: 'habitat_core', subpackage: 'habitat', root: 'games/habitat/', entry: 'game.js', status: 'playable' },
  { gameId: 'island_core', subpackage: 'island', root: 'games/island/', entry: 'game.js', status: 'playable' },
  { gameId: 'gizmos_core', subpackage: 'gizmos', root: 'games/gizmos/', entry: 'game.js', status: 'playable' },
];

export function getGameEntry(gameId: string): GameRegistryEntry | null {
  return GAME_REGISTRY.find((e) => e.gameId === gameId) || null;
}

export function isGamePlayable(gameId: string): boolean {
  const e = getGameEntry(gameId);
  return !!e && e.status === 'playable' && !!e.subpackage && !!e.root;
}

/** game.json 的 subpackages 配置（由已开放玩法生成） */
export function subpackageConfigs(): Array<{ name: string; root: string }> {
  return GAME_REGISTRY.filter((e) => e.status === 'playable' && e.subpackage && e.root).map((e) => ({
    name: e.subpackage as string,
    root: e.root as string,
  }));
}
