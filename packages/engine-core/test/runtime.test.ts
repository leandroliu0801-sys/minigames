import { describe, expect, it } from 'vitest';
import type { GameEventBase, GameMeta, GamePlugin, ValidActionDescriptor } from '../src/types';
import { createRng, hashSeed } from '../src/rng';
import { GameRuntime } from '../src/runtime';

/** 极简计数插件：每回合 +1 直到达到 target，用于测试 runtime 自身行为 */
interface CounterState {
  count: number;
  target: number;
  players: string[];
  turn: number;
}
type CounterAction = { type: 'INC' } | { type: 'BROKEN' };

const meta: GameMeta & { defaultConfig: { target: number } } = {
  id: 'counter',
  minPlayers: 2,
  maxPlayers: 2,
  defaultSkinId: 'counter.basic',
  defaultConfig: { target: 3 },
};

const counterPlugin: GamePlugin<CounterState, CounterAction, { target: number }, CounterState> = {
  meta,
  normalizeConfig(raw) {
    const t = Number((raw as { target?: unknown } | null)?.target);
    return { target: Number.isInteger(t) && t > 0 ? t : 3 };
  },
  setup(ctx) {
    return { count: 0, target: ctx.config.target, players: ctx.players.map((p) => p.id), turn: 0 };
  },
  getTurnInfo(s) {
    return { round: s.count + 1, phase: s.count >= s.target ? 'DONE' : 'MAIN', activePlayerIds: s.count >= s.target ? [] : [s.players[s.turn % s.players.length]] };
  },
  getValidActions(s, pid) {
    if (s.count >= s.target || s.players[s.turn % s.players.length] !== pid) return [];
    return [{ type: 'INC', label: 'INC', action: { type: 'INC' } }];
  },
  applyAction(s, pid, action) {
    if (s.players[s.turn % s.players.length] !== pid) return { valid: false, errorCode: 'NOT_TURN' };
    if (action.type !== 'INC') return { valid: false, errorCode: 'BAD_ACTION' };
    const next: CounterState = { ...s, count: s.count + 1, turn: s.turn + 1 };
    const events: GameEventBase[] = [{ type: 'INC', actorId: pid, count: next.count }];
    if (next.count >= next.target) events.push({ type: 'FINISHED' });
    return { valid: true, nextState: next, events };
  },
  getPlayerView(s) {
    return s;
  },
  checkGameEnd(s) {
    if (s.count < s.target) return { ended: false };
    return { ended: true, rankings: s.players.map((id, i) => ({ playerId: id, rank: i + 1, score: s.count })) };
  },
  pickBotAction() {
    return { type: 'INC' };
  },
};

describe('engine-core：RNG', () => {
  it('同种子可复现、不同种子不同、shuffle 不修改入参', () => {
    const a = createRng('seed-1');
    const b = createRng('seed-1');
    const c = createRng('seed-2');
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
    expect(a.next()).not.toBe(c.next());
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = src.slice();
    const shuffled = createRng('x').shuffle(src);
    expect(src).toEqual(copy);
    expect(shuffled.slice().sort()).toEqual(src);
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });
});

describe('engine-core：GameRuntime', () => {
  function start() {
    let t = 1000;
    return GameRuntime.start(counterPlugin, {
      players: [
        { id: 'a', nickname: 'A', seat: 0 },
        { id: 'b', nickname: 'B', seat: 1 },
      ],
      config: { target: 3 },
      rngSeed: 'r1',
    }, { now: () => ++t });
  }

  it('提交成功：版本递增、事件信封 seq/id/createdAt、回合切换', () => {
    const rt = start();
    expect(rt.getStateVersion()).toBe(1);
    expect(rt.getTurnInfo().activePlayerIds).toEqual(['a']);
    const out = rt.submit('a', 'act-1', { type: 'INC' }, 1);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.stateVersion).toBe(2);
    expect(out.events[0]).toMatchObject({ id: 'evt-1', seq: 1, event: { type: 'INC', actorId: 'a', count: 1 } });
    expect(out.turnInfo.activePlayerIds).toEqual(['b']);
    expect(rt.getLogSeq()).toBe(1);
    expect(rt.getRecentEvents(10)).toHaveLength(1);
  });

  it('校验顺序：已结束 / 版本冲突 / 重复 actionId / 非当前玩家 / 非法动作', () => {
    const rt = start();
    expect(rt.submit('b', 'x', { type: 'INC' }, 1)).toMatchObject({ ok: false, errorCode: 'NOT_YOUR_TURN' });
    expect(rt.submit('a', 'x', { type: 'INC' }, 99)).toMatchObject({ ok: false, errorCode: 'VERSION_CONFLICT' });
    expect(rt.submit('a', 'x', { type: 'INC' }, 1).ok).toBe(true);
    expect(rt.submit('a', 'x', { type: 'INC' }, 2)).toMatchObject({ ok: false, errorCode: 'DUPLICATE_ACTION' });
    expect(rt.submit('b', 'y', { type: 'BROKEN' }, 2)).toMatchObject({ ok: false, errorCode: 'INVALID_ACTION' });
    expect(rt.getStateVersion()).toBe(2);
  });

  it('非法动作不改变状态与版本', () => {
    const rt = start();
    const before = JSON.stringify(rt.getState());
    const out = rt.submit('a', 'bad', { type: 'BROKEN' }, 1);
    expect(out.ok).toBe(false);
    expect(JSON.stringify(rt.getState())).toBe(before);
    expect(rt.getStateVersion()).toBe(1);
    expect(rt.getRecentEvents()).toHaveLength(0);
  });

  it('对局结束：ended、rankings、后续提交返回 GAME_ALREADY_ENDED', () => {
    const rt = start();
    expect(rt.submit('a', '1', { type: 'INC' }).ok).toBe(true);
    expect(rt.submit('b', '2', { type: 'INC' }).ok).toBe(true);
    const last = rt.submit('a', '3', { type: 'INC' });
    expect(last.ok).toBe(true);
    if (last.ok) {
      expect(last.ended).toBe(true);
      expect(last.endResult?.rankings?.[0].score).toBe(3);
    }
    expect(rt.isEnded()).toBe(true);
    expect(rt.submit('b', '4', { type: 'INC' })).toMatchObject({ ok: false, errorCode: 'GAME_ALREADY_ENDED' });
    expect(rt.getValidActions('b')).toEqual([]);
  });

  it('botStep：正常推进；pickBotAction 抛错时用合法列表第一个动作兜底', () => {
    const rt = start();
    const ok = rt.botStep('a');
    expect(ok.ok).toBe(true);
    // 让 pickBotAction 抛错
    const orig = rt.plugin.pickBotAction;
    (rt.plugin as { pickBotAction: unknown }).pickBotAction = () => {
      throw new Error('boom');
    };
    const fb = rt.botStep('b');
    expect(fb.ok).toBe(true);
    (rt.plugin as { pickBotAction: unknown }).pickBotAction = orig;
    expect(rt.getState().count).toBe(2);
  });

  it('事件日志超过上限时裁剪', () => {
    const rt = GameRuntime.start(
      { ...counterPlugin, meta: { ...meta, defaultConfig: { target: 20 } } },
      { players: [{ id: 'a', nickname: 'A', seat: 0 }, { id: 'b', nickname: 'B', seat: 1 }], config: { target: 20 }, rngSeed: 'r' },
      { maxEvents: 5, now: () => 1 },
    );
    for (let i = 0; i < 8; i++) {
      const pid = rt.getTurnInfo().activePlayerIds[0];
      expect(rt.botStep(pid).ok).toBe(true);
    }
    const evs = rt.getRecentEvents(100);
    expect(evs.length).toBeLessThanOrEqual(5);
    expect(evs[evs.length - 1].seq).toBeGreaterThan(5);
  });
});
