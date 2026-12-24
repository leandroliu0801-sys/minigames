#!/usr/bin/env node
/**
 * scaffold_game.mjs — 为 BoardGame Hub 新增桌游生成规则包骨架。
 *
 * 用法：
 *   node scaffold_game.mjs --repo <仓库根目录> --id <gameId> [--kebab <包目录名>]
 *                          [--min 2] [--max 4] [--default-skin <skinId>] [--force]
 *
 * 生成内容（仅新建 packages/games/<kebab>/ 下的文件，不改仓库其它文件）：
 *   package.json
 *   src/types.ts   src/data.ts   src/engine.ts   src/index.ts
 *   test/<kebab>.test.ts
 *
 * 骨架是一个可编译、可通过单测与 vocab:check 的最小「依次 PASS → 结算」玩法，
 * 之后按设计稿替换为真实规则。生成后脚本会打印仍需手工修改的接入点。
 */
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.repo || !args.id) {
  console.log(
    '用法: node scaffold_game.mjs --repo <仓库根目录> --id <gameId> [--kebab <包目录名>] [--min 2] [--max 4] [--default-skin <skinId>] [--force]'
  );
  process.exit(args.help ? 0 : 1);
}

const repo = path.resolve(String(args.repo));
const id = String(args.id);
const kebab = String(args.kebab ?? id.replace(/_/g, '-'));
const minPlayers = Number(args.min ?? 2);
const maxPlayers = Number(args.max ?? 4);
const defaultSkin = String(args['default-skin'] ?? `${id}.default`);
const force = Boolean(args.force);

if (!/^[a-z][a-z0-9_]*$/.test(id)) {
  console.error(`gameId 非法: ${id}（要求小写字母开头，仅小写字母/数字/下划线，如 grid_core）`);
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]*$/.test(kebab)) {
  console.error(`kebab 非法: ${kebab}（要求小写字母开头，仅小写字母/数字/连字符，如 grid-core）`);
  process.exit(1);
}
if (!Number.isInteger(minPlayers) || !Number.isInteger(maxPlayers) || minPlayers < 1 || maxPlayers < minPlayers) {
  console.error(`人数范围非法: min=${args.min} max=${args.max}`);
  process.exit(1);
}
if (!fs.existsSync(repo)) {
  console.error(`仓库根目录不存在: ${repo}`);
  process.exit(1);
}
const pkgDir = path.join(repo, 'packages', 'games', kebab);
if (fs.existsSync(pkgDir) && !force) {
  console.error(`目录已存在: ${pkgDir}（如确认覆盖骨架文件请加 --force）`);
  process.exit(1);
}

const camel = kebab.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const pascal = camel.charAt(0).toUpperCase() + camel.slice(1);
const pluginName = `${camel}Plugin`;
const pkgName = `@boardgame/${kebab}`;

function write(rel, content) {
  const file = path.join(pkgDir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  console.log(`  写入 packages/games/${kebab}/${rel}`);
}

write(
  'package.json',
  JSON.stringify(
    {
      name: pkgName,
      version: '0.1.0',
      private: true,
      type: 'module',
      main: './src/index.ts',
      types: './src/index.ts',
      exports: { '.': './src/index.ts' },
      dependencies: { '@boardgame/shared': '*', '@boardgame/engine-core': '*' },
    },
    null,
    2
  ) + '\n'
);

write(
  'src/types.ts',
  `import type { RankingEntry } from '@boardgame/shared';

/** Phase ids are abstract; player-facing wording comes from the theme pack. */
export type Phase = 'TURN' | 'GAME_OVER';

export interface PlayerState {
  id: string;
  nickname: string;
  seat: number;
  passed: boolean;
}

export interface State {
  round: number;
  totalRounds: number;
  phase: Phase;
  activePlayerId: string | null;
  players: PlayerState[];
}

export type Action = { type: 'PASS' };

export type Event =
  | { type: 'PLAYER_PASSED'; actorId: string }
  | { type: 'GAME_OVER' };

export interface PlayerView {
  round: number;
  totalRounds: number;
  phase: Phase;
  activePlayerId: string | null;
  players: PlayerState[];
  you: string | null;
  yourTurn: boolean;
}

export interface Config {
  rounds: number;
}

export type { RankingEntry };
`
);

write(
  'src/data.ts',
  `import type { Config } from './types';

export const GAME_ID = '${id}';
export const DEFAULT_SKIN_ID = '${defaultSkin}';

export const MIN_PLAYERS = ${minPlayers};
export const MAX_PLAYERS = ${maxPlayers};

export const DEFAULT_CONFIG: Config = { rounds: 1 };
`
);

write(
  'src/engine.ts',
  `import type {
  ApplyActionResult,
  GameEndResult,
  GamePlugin,
  SetupContext,
  TurnInfo,
  ValidActionDescriptor,
} from '@boardgame/engine-core';
import { DEFAULT_CONFIG, DEFAULT_SKIN_ID, GAME_ID, MAX_PLAYERS, MIN_PLAYERS } from './data';
import type { Action, Config, Event, PlayerView, State } from './types';

/**
 * Minimal placeholder engine: every player PASSes in seat order, the round
 * advances, and the game ends after state.totalRounds rounds. Replace with the
 * real rules from docs/games/${kebab}/rules-and-state-spec.md.
 */

function normalizeConfig(raw: unknown): Config {
  const src = (raw ?? {}) as Partial<Config>;
  const rounds = Number(src.rounds);
  return { rounds: Number.isInteger(rounds) && rounds > 0 && rounds <= 99 ? rounds : DEFAULT_CONFIG.rounds };
}

function firstActive(players: State['players']): string | null {
  return players.length > 0 ? players[0].id : null;
}

function nextActive(players: State['players'], currentId: string): string | null {
  const idx = players.findIndex((p) => p.id === currentId);
  if (idx < 0) return null;
  for (let step = 1; step <= players.length; step += 1) {
    const p = players[(idx + step) % players.length];
    if (!p.passed) return p.id;
  }
  return null;
}

const plugin: GamePlugin<State, Action, Config, PlayerView> = {
  meta: {
    id: GAME_ID,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    defaultSkinId: DEFAULT_SKIN_ID,
    defaultConfig: { ...DEFAULT_CONFIG },
    configOptions: {},
  },

  normalizeConfig,

  setup(ctx: SetupContext<Config>): State {
    const config = normalizeConfig(ctx.config);
    const players = [...ctx.players]
      .sort((a, b) => a.seat - b.seat)
      .map((p) => ({ id: p.id, nickname: p.nickname, seat: p.seat, passed: false }));
    return {
      round: 1,
      totalRounds: config.rounds,
      phase: 'TURN',
      activePlayerId: firstActive(players),
      players,
    };
  },

  getTurnInfo(state: State): TurnInfo {
    return {
      round: state.round,
      phase: state.phase,
      activePlayerIds: state.activePlayerId ? [state.activePlayerId] : [],
    };
  },

  getValidActions(state: State, playerId: string): ValidActionDescriptor<Action>[] {
    if (state.phase !== 'TURN') return [];
    if (state.activePlayerId !== playerId) return [];
    return [{ type: 'PASS', label: 'PASS', action: { type: 'PASS' } }];
  },

  applyAction(state: State, playerId: string, action: Action): ApplyActionResult<State, Action> {
    if (state.phase === 'GAME_OVER') {
      return { valid: false, error: 'Game already ended', errorCode: 'GAME_ALREADY_ENDED' };
    }
    if (!action || action.type !== 'PASS') {
      return { valid: false, error: 'Unknown action', errorCode: 'INVALID_ACTION' };
    }
    if (state.activePlayerId !== playerId) {
      return { valid: false, error: 'Not your turn', errorCode: 'NOT_YOUR_TURN' };
    }

    const players = state.players.map((p) => (p.id === playerId ? { ...p, passed: true } : p));
    const events: Event[] = [{ type: 'PLAYER_PASSED', actorId: playerId }];
    const next = nextActive(players, playerId);

    if (next) {
      return {
        valid: true,
        nextState: { ...state, players, activePlayerId: next },
        events,
      };
    }

    if (state.round >= state.totalRounds) {
      events.push({ type: 'GAME_OVER' });
      return {
        valid: true,
        nextState: {
          ...state,
          players: players.map((p) => ({ ...p, passed: false })),
          phase: 'GAME_OVER',
          activePlayerId: null,
        },
        events,
      };
    }

    const reset = players.map((p) => ({ ...p, passed: false }));
    return {
      valid: true,
      nextState: {
        ...state,
        players: reset,
        round: state.round + 1,
        activePlayerId: firstActive(reset),
      },
      events,
    };
  },

  getPlayerView(state: State, viewerId: string | null): PlayerView {
    return {
      round: state.round,
      totalRounds: state.totalRounds,
      phase: state.phase,
      activePlayerId: state.activePlayerId,
      players: state.players.map((p) => ({ ...p })),
      you: viewerId,
      yourTurn: viewerId !== null && state.activePlayerId === viewerId,
    };
  },

  checkGameEnd(state: State): GameEndResult {
    if (state.phase !== 'GAME_OVER') return { ended: false };
    return {
      ended: true,
      rankings: state.players.map((p, i) => ({
        playerId: p.id,
        rank: i + 1,
        score: 0,
        details: { seat: p.seat },
      })),
    };
  },

  pickBotAction(state: State, playerId: string): Action {
    const valid = plugin.getValidActions(state, playerId);
    if (valid.length > 0) return valid[0].action;
    return { type: 'PASS' };
  },
};

export { plugin as ${pluginName} };
`
);

write(
  'src/index.ts',
  `export * from './types';
export { DEFAULT_CONFIG, DEFAULT_SKIN_ID, GAME_ID, MAX_PLAYERS, MIN_PLAYERS } from './data';
export { ${pluginName} } from './engine';
`
);

write(
  'test/' + kebab + '.test.ts',
  `import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, GAME_ID, ${pluginName} } from '../src/index';
import type { State } from '../src/index';

function players(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), nickname: 'P' + (i + 1), seat: i }));
}

function setup(n: number): State {
  return ${pluginName}.setup({ players: players(n), config: { ...DEFAULT_CONFIG }, rngSeed: 'seed-1' });
}

function runBotGame(n: number): State {
  let state = setup(n);
  let guard = 0;
  while (!${pluginName}.checkGameEnd(state).ended) {
    guard += 1;
    if (guard > 2000) throw new Error('bot game did not terminate');
    const active = ${pluginName}.getTurnInfo(state).activePlayerIds[0];
    const action = ${pluginName}.pickBotAction(state, active);
    const res = ${pluginName}.applyAction(state, active, action);
    expect(res.valid).toBe(true);
    state = res.nextState as State;
  }
  return state;
}

describe('${id} skeleton', () => {
  it('meta declares the expected game id and player range', () => {
    expect(${pluginName}.meta.id).toBe(GAME_ID);
    expect(${pluginName}.meta.minPlayers).toBeLessThanOrEqual(${pluginName}.meta.maxPlayers);
    expect(${pluginName}.meta.defaultSkinId).toContain(GAME_ID);
  });

  it('setup creates one state entry per player in seat order', () => {
    const state = setup(3);
    expect(state.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(state.round).toBe(1);
    expect(state.phase).toBe('TURN');
  });

  it('rejects actions from a player who is not active without changing state', () => {
    const state = setup(2);
    const before = JSON.stringify(state);
    const res = ${pluginName}.applyAction(state, 'p2', { type: 'PASS' });
    expect(res.valid).toBe(false);
    expect(res.errorCode).toBe('NOT_YOUR_TURN');
    expect(res.nextState).toBeUndefined();
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects unknown actions without changing state', () => {
    const state = setup(2);
    const res = ${pluginName}.applyAction(state, 'p1', { type: 'NOPE' } as never);
    expect(res.valid).toBe(false);
    expect(res.errorCode).toBe('INVALID_ACTION');
    expect(res.nextState).toBeUndefined();
  });

  it('getPlayerView only marks the viewer as you', () => {
    const state = setup(2);
    const view = ${pluginName}.getPlayerView(state, 'p2');
    expect(view.you).toBe('p2');
    expect(view.yourTurn).toBe(false);
    expect(${pluginName}.getPlayerView(state, 'p1').yourTurn).toBe(true);
  });

  it.each([2, 3, 4])('bot game with %i players reaches game over', (n) => {
    const state = runBotGame(n);
    const end = ${pluginName}.checkGameEnd(state);
    expect(end.ended).toBe(true);
    expect(end.rankings?.length).toBe(n);
  });
});
`
);

console.log(`
骨架已生成: packages/games/${kebab}/

接下来仍需手工接入（详见 skill references/contracts.md 第 6 节）：
  1. tsconfig.json         paths 增加 "@boardgame/${kebab}": ["packages/games/${kebab}/src/index.ts"]
                           include 增加 "packages/games/${kebab}/src"
  2. vitest.config.ts      alias 增加 '@boardgame/${kebab}': r('./packages/games/${kebab}/src/index.ts')
  3. apps/server/package.json   dependencies 增加 "@boardgame/${kebab}": "*"
  4. apps/server/src/rooms.ts   import { ${pluginName} } from '${pkgName}';
                                 GAME_PLUGINS 增加 ${id}: ${pluginName},
  5. apps/web/src/games/${kebab}/ui/   新建玩法界面，并在 apps/web/src/games/registry.ts
                                 GAME_SCREENS 增加 ${id}: ${pascal}GameScreen,
  6. themes/<themeId>/packs/${id}.json + assets/${id}/  为每个要支持该玩法的主题新增内容包（默认主题标 isDefault: true）；新主题另建 themes/<themeId>/manifest.json（schemaVersion 3）与 preview/
  7. tools/vocab-check.ts      GAMEPLAY_WORDS 追加新玩法中文词
  8. tools/theme-check.ts      新增 ${id} 校验分组
  9. tools/e2e-${kebab}.ts + 根 package.json  scripts 增加 e2e 脚本
 10. docs/games/${kebab}/         四份设计稿（见 skill assets/doc-templates/）

随后运行：npm run typecheck && npm run test && node <skill>/scripts/check_new_game.mjs --repo "${repo}" --id ${id}
`);
