/**
 * S5 · gems 只读 fixture（初始 / 中盘 / 终局）
 *
 * 不手写假数据：用真实内核 gemsCorePlugin + GameRuntime 固定种子驱动出三张真实 PlayerView：
 *   - 初始：开局第一帧（轮到我方，空资产、满甜品柜、5 位顾客/大师、3 层盲盒出满）；
 *   - 中盘：脚本让「我方」先用一次预留（拿到预留卡 + 金蜂蜜），其余由内核托管 AI 推进到中盘（约第 10-14 轮），
 *           要求我方已有 3+ 张甜品、1+ 预留、6+ 食材、3+ 种常备、场上有买得起的明牌 —— 画面元素最丰富；
 *   - 终局：继续由 AI 推进到首次触发终局倒计时（有人达到目标分）的那一帧（仍在行动阶段，可显示终局倒计时横幅）。
 * 种子按固定顺序搜索，结果确定性可复现（同昵称 → 同盘面）。
 */
import { GameRuntime } from '@boardgame/engine-core';
import { ALL_CARDS, DEFAULT_CONFIG, gemsCorePlugin } from '@boardgame/gems-core';
import type { GemsAction, GemsCardDef, GemsConfig, GemsEvent, GemsPlayerView, GemsState } from '@boardgame/gems-core';
import type { ResourceId } from '@boardgame/shared';
import { ALL_RES, totalRes } from './theme.ts';

export type GemsFixtureId = 'initial' | 'mid' | 'final';

export type GemsEventEnvelope = {
  id: string;
  seq: number;
  createdAt: number;
  event: GemsEvent & { type: string; [k: string]: any };
};

export type GemsFixture = {
  id: GemsFixtureId;
  viewerId: string;
  view: GemsPlayerView;
  events: GemsEventEnvelope[];
  selfName: string;
};

export type GemsFixtureSet = Record<GemsFixtureId, GemsFixture>;

const FIXED_TIME = 1700000000000;
const OPPONENT_NAMES = ['小满', '栗子', '阿柚'];

type PlayerInit = { id: string; nickname: string; seat: number };
type Runtime = GameRuntime<GemsState, GemsAction, GemsConfig, GemsPlayerView>;

function makeRuntime(seed: string, players: PlayerInit[]): Runtime {
  return GameRuntime.start<GemsState, GemsAction, GemsConfig, GemsPlayerView>(
    gemsCorePlugin as any,
    { players, config: { ...DEFAULT_CONFIG }, rngSeed: seed },
    { now: () => FIXED_TIME },
  );
}

function clipEvents(list: unknown[]): GemsEventEnvelope[] {
  return list.map((x: any) => ({ id: String(x.id), seq: Number(x.seq), createdAt: Number(x.createdAt), event: x.event }));
}

function bestReserveTarget(state: GemsState): GemsAction {
  let best: { tier: 'tier_3' | 'tier_2'; index: number; pts: number } | null = null;
  for (const tier of ['tier_3', 'tier_2'] as const) {
    const row = state.boardCards[tier] || [];
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c && (!best || c.points > best.pts)) best = { tier, index: i, pts: c.points };
    }
  }
  if (best) return { type: 'RESERVE_BOARD', tier: best.tier, index: best.index };
  return { type: 'RESERVE_DECK', tier: 'tier_2' };
}

function countBonuses(view: GemsPlayerView, pid: string): number {
  const p = view.players.find((x) => x.id === pid);
  if (!p) return 0;
  return Object.values(p.bonuses).filter((n) => (n || 0) > 0).length;
}

function tryBuild(seed: string, players: PlayerInit[], selfName: string): { set: GemsFixtureSet; withGold: boolean } | null {
  const rt = makeRuntime(seed, players);
  const initial: GemsFixture = { id: 'initial', viewerId: 'p1', view: rt.getView('p1'), events: [], selfName };

  // 一次推进同时捕捉两种快照：
  //  - 中盘：我方先预留一次（拿到预留卡 + 金蜂蜜），此后在「我方回合开始、尚未行动」的回合 10-15 取最丰富的一张；
  //  - 终局：首次触发终局倒计时且仍在行动阶段（若由末位玩家触发会立刻结束，这种种子不取）。
  let reserved = false;
  let bestMid: { fx: GemsFixture; withGold: boolean; score: number } | null = null;
  let fin: GemsFixture | null = null;
  for (let step = 0; step < 900 && !rt.isEnded(); step++) {
    const pid = rt.getTurnInfo().activePlayerIds[0];
    if (!pid) break;
    const st = rt.getState();
    const finalBefore = st.finalRoundTriggered;

    if (!fin && reserved && pid === 'p1' && st.phase === 'MAIN_ACTION' && st.round >= 10 && st.round <= 15) {
      const v = rt.getView('p1');
      const me = v.players.find((p) => p.id === 'p1');
      if (me) {
        const affords = Object.values(v.hints.board);
        const free = affords.filter((a) => a.status === 'free').length;
        const gold = affords.filter((a) => a.status === 'withGold').length;
        const bonusKinds = countBonuses(v, 'p1');
        if (
          me.purchasedCards.length >= 3 &&
          me.reservedCards.length >= 1 &&
          totalRes(me.resources) >= 6 &&
          bonusKinds >= 3 &&
          free >= 1
        ) {
          const withGold = gold >= 1;
          const score = bonusKinds * 2 + Math.min(free, 3) * 2 + Math.min(gold, 3) * 3 + (me.points > 0 ? 1 : 0) + Math.min(me.reservedCards.length, 2);
          if (!bestMid || (withGold && !bestMid.withGold) || (withGold === bestMid.withGold && score > bestMid.score)) {
            bestMid = {
              withGold,
              score,
              fx: { id: 'mid', viewerId: 'p1', view: v, events: clipEvents(rt.getRecentEvents(30)), selfName },
            };
          }
        }
      }
    }

    let ok = false;
    if (!reserved && pid === 'p1' && st.phase === 'MAIN_ACTION' && st.round >= 4) {
      const out = rt.submit('p1', `fx-reserve-${rt.getStateVersion()}`, bestReserveTarget(st), rt.getStateVersion());
      ok = out.ok;
      if (ok) reserved = true;
    } else {
      ok = rt.botStep(pid).ok;
    }
    if (!ok) break;

    const st2 = rt.getState();
    if (!fin && !finalBefore && st2.finalRoundTriggered && st2.phase === 'MAIN_ACTION') {
      fin = { id: 'final', viewerId: 'p1', view: rt.getView('p1'), events: clipEvents(rt.getRecentEvents(30)), selfName };
      break;
    }
  }
  if (!bestMid || !fin) return null;
  return { set: { initial, mid: bestMid.fx, final: fin }, withGold: bestMid.withGold };
}

/**
 * 生成三张 fixture。种子固定顺序搜索（确定性）；全部不满足时退回初始盘面（不抛错，不白屏）。
 */
export function buildGemsFixtures(selfName: string): GemsFixtureSet {
  const name = (selfName || '').trim() || '你';
  const players: PlayerInit[] = [
    { id: 'p1', nickname: name, seat: 0 },
    { id: 'p2', nickname: OPPONENT_NAMES[0], seat: 1 },
    { id: 'p3', nickname: OPPONENT_NAMES[1], seat: 2 },
    { id: 'p4', nickname: OPPONENT_NAMES[2], seat: 3 },
  ];
  // 优先取「中盘有金蜂蜜可购（金虚线高亮）」的种子；没有则用第一组可用种子
  let fallback: GemsFixtureSet | null = null;
  for (let i = 0; i < 96; i++) {
    const built = tryBuild(`bgh-gems-${i}`, players, name);
    if (!built) continue;
    if (built.withGold) return built.set;
    if (!fallback) fallback = built.set;
  }
  if (fallback) return fallback;
  console.warn('[gems] 未找到满足条件的 fixture 种子，退回初始盘面');
  const rt = makeRuntime('bgh-gems-fallback', players);
  const base: GemsFixture = { id: 'initial', viewerId: 'p1', view: rt.getView('p1'), events: [], selfName: name };
  return {
    initial: base,
    mid: { ...base, id: 'mid' },
    final: { ...base, id: 'final' },
  };
}

/** 供日志渲染用：按 id 查卡牌定义（全部 90 张） */
export function cardById(id: string): GemsCardDef | undefined {
  return (ALL_CARDS as GemsCardDef[]).find((c) => c.id === id);
}

export function resourceTotal(res: Partial<Record<ResourceId, number>>): number {
  return totalRes(res);
}
