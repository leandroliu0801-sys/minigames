import { describe, expect, it } from 'vitest';
import { GameRuntime } from '@boardgame/engine-core';
import {
  gemsCorePlugin,
  gemsCoreInternals,
  normalizeConfig,
  ALL_CARDS,
  ALL_PATRONS,
  type GemsAction,
  type GemsCardDef,
  type GemsConfig,
  type GemsPlayerView,
  type GemsState,
  type GemsEvent,
} from '../src/index';

const P = gemsCorePlugin;

function mkState(n: 2 | 3 | 4, seed = 'seed-test', config: Partial<GemsConfig> = {}): GemsState {
  return P.setup({
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}`, seat: i })),
    config: normalizeConfig(config),
    rngSeed: seed,
  });
}

function tier1Of(bonus: string, n: number): GemsCardDef[] {
  return ALL_CARDS.filter((c) => c.tier === 'tier_1' && c.bonus === bonus).slice(0, n).map((c) => structuredClone(c));
}

function card(id: string): GemsCardDef {
  const c = ALL_CARDS.find((x) => x.id === id);
  if (!c) throw new Error('no card ' + id);
  return structuredClone(c);
}

/** 直接执行一个动作，断言合法并返回新状态与事件 */
function act(state: GemsState, playerId: string, action: GemsAction) {
  const r = P.applyAction(state, playerId, action);
  if (!r.valid || !r.nextState) throw new Error('expected valid action, got ' + r.errorCode);
  return { state: r.nextState, events: r.events ?? [] };
}

/** 让当前玩家走完整个回合（不做任何额外操作时） */
function mkRuntime(state: GemsState, rngSeed = 'seed-test'): GameRuntime<GemsState, GemsAction, GemsConfig, GemsPlayerView, GemsEvent> {
  return new GameRuntime(P, state, { rngSeed, now: () => 1000 });
}

describe('gems_core 规则边界用例（22 条）', () => {
  it('#1 2/3/4 人开局：基础资源 4/5/7、wild 5、patron 人数+1、明牌每层 4 张、牌堆 36/26/16', () => {
    for (const [n, base] of [
      [2, 4],
      [3, 5],
      [4, 7],
    ] as const) {
      const s = mkState(n);
      for (const id of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'] as const) expect(s.bank[id]).toBe(base);
      expect(s.bank.wild).toBe(5);
      expect(s.patrons).toHaveLength(n + 1);
      expect(s.decks.tier_1).toHaveLength(36);
      expect(s.decks.tier_2).toHaveLength(26);
      expect(s.decks.tier_3).toHaveLength(16);
      for (const tier of ['tier_1', 'tier_2', 'tier_3'] as const) {
        expect(s.boardCards[tier]).toHaveLength(4);
        expect(s.boardCards[tier].every((c) => c !== null)).toBe(true);
      }
      expect(s.players).toHaveLength(n);
      expect(s.phase).toBe('MAIN_ACTION');
      expect(s.round).toBe(1);
      // 同种子可复现
      expect(mkState(n).boardCards.tier_1.map((c) => c?.id)).toEqual(s.boardCards.tier_1.map((c) => c?.id));
    }
  });

  it('#2 TAKE_THREE 正常：3 种不同基础资源各 +1，银行对应 -1', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const { state, events } = act(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    const p = state.players.find((x) => x.id === me)!;
    expect(p.resources.res_1).toBe(1);
    expect(p.resources.res_2).toBe(1);
    expect(p.resources.res_3).toBe(1);
    expect(p.resources.wild).toBe(0);
    expect(state.bank.res_1).toBe(s.bank.res_1 - 1);
    expect(events[0]).toEqual({ type: 'TAKE_RESOURCES', actorId: me, resources: { res_1: 1, res_2: 1, res_3: 1 } });
  });

  it('#3 TAKE_THREE 银行仅剩 2 种有货：只拿这 2 种合法，拿 3 种或重复颜色非法', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    for (const id of ['res_3', 'res_4', 'res_5'] as const) s.bank[id] = 0;
    const ok = act(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2'] });
    expect(ok.state.players.find((x) => x.id === me)!.resources.res_2).toBe(1);
    expect(P.applyAction(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }).valid).toBe(false);
    expect(P.applyAction(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_1'] }).valid).toBe(false);
    expect(P.applyAction(s, me, { type: 'TAKE_THREE', resources: ['res_1'] }).valid).toBe(false);
  });

  it('#4 TAKE_THREE 银行仅剩 1 种有货：拿 1 个合法，拿 2 个非法；全空则不可用', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    for (const id of ['res_2', 'res_3', 'res_4', 'res_5'] as const) s.bank[id] = 0;
    const ok = act(s, me, { type: 'TAKE_THREE', resources: ['res_1'] });
    expect(ok.state.players.find((x) => x.id === me)!.resources.res_1).toBe(1);
    expect(P.applyAction(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_1'] }).valid).toBe(false);
    for (const id of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'] as const) s.bank[id] = 0;
    expect(P.getValidActions(s, me).some((a) => a.type === 'TAKE_THREE')).toBe(false);
  });

  it('#5/#6 TAKE_TWO：银行 ≥4 合法；=3 非法', () => {
    const s = mkState(3);
    const me = s.players[s.currentSeat].id;
    s.bank.res_2 = 4;
    const ok = act(s, me, { type: 'TAKE_TWO', resource: 'res_2' });
    expect(ok.state.players.find((x) => x.id === me)!.resources.res_2).toBe(2);
    expect(ok.state.bank.res_2).toBe(2);
    s.bank.res_2 = 3;
    expect(P.applyAction(s, me, { type: 'TAKE_TWO', resource: 'res_2' }).valid).toBe(false);
    expect(P.getValidActions(s, me).some((a) => a.type === 'TAKE_TWO' && a.action.type === 'TAKE_TWO' && a.action.resource === 'res_2')).toBe(false);
  });

  it('#7 保留超过 3 张：第 4 次 RESERVE_* 非法', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    // 已有 2 张预留时，第 3 次预留合法
    p.reservedCards = [card('t1-01'), card('t1-02')].map((c) => ({ card: c, fromDeck: false }));
    const r3 = act(s, me, { type: 'RESERVE_DECK', tier: 'tier_1' });
    expect(r3.state.players.find((x) => x.id === me)!.reservedCards).toHaveLength(3);
    // 已满 3 张：第 4 次预留非法，且合法动作列表不再出现 RESERVE_*
    const s2 = mkState(2);
    const me2 = s2.players[s2.currentSeat].id;
    s2.players.find((x) => x.id === me2)!.reservedCards = ['t1-01', 't1-02', 't1-03'].map((id) => ({ card: card(id), fromDeck: false }));
    expect(P.applyAction(s2, me2, { type: 'RESERVE_DECK', tier: 'tier_1' }).valid).toBe(false);
    expect(P.applyAction(s2, me2, { type: 'RESERVE_BOARD', tier: 'tier_1', index: 0 }).valid).toBe(false);
    expect(P.getValidActions(s2, me2).some((a) => a.type.startsWith('RESERVE_'))).toBe(false);
    // 对手仍有空位可预留
    const other = s2.players.find((x) => x.id !== me2)!.id;
    s2.currentSeat = s2.players.find((x) => x.id === other)!.seat;
    expect(P.applyAction(s2, other, { type: 'RESERVE_BOARD', tier: 'tier_2', index: 0 }).valid).toBe(true);
  });

  it('#8 银行 wild=0 时预留：仍合法，gainedWild=false，不获得 wild', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    s.bank.wild = 0;
    const { state, events } = act(s, me, { type: 'RESERVE_BOARD', tier: 'tier_1', index: 0 });
    expect(state.players.find((x) => x.id === me)!.resources.wild).toBe(0);
    expect((events[0] as Extract<GemsEvent, { type: 'RESERVE_CARD' }>).gainedWild).toBe(false);
    expect(state.bank.wild).toBe(0);
  });

  it('#9 盲抽保留：事件不含 cardId；他人视角只见 hidden；自己可见；场上补牌', () => {
    const s = mkState(3);
    const me = s.players[s.currentSeat].id;
    const other = s.players.find((x) => x.id !== me)!.id;
    const top = s.decks.tier_2[s.decks.tier_2.length - 1];
    const beforeBoard = s.boardCards.tier_2.map((c) => c?.id);
    const { state, events } = act(s, me, { type: 'RESERVE_DECK', tier: 'tier_2' });
    const ev = events[0] as Extract<GemsEvent, { type: 'RESERVE_CARD' }>;
    expect(ev.source).toBe('deck');
    expect('cardId' in ev).toBe(false);
    expect(JSON.stringify(events)).not.toContain(top.id);
    // 自己视角可见卡面
    const myView = P.getPlayerView(state, me);
    const myRes = myView.players.find((x) => x.id === me)!.reservedCards as Array<{ card: GemsCardDef; fromDeck: boolean }>;
    expect(myRes[0].card.id).toBe(top.id);
    expect(myRes[0].fromDeck).toBe(true);
    // 他人视角只见 hidden
    const otherView = P.getPlayerView(state, other);
    const otherRes = otherView.players.find((x) => x.id === me)!.reservedCards[0] as { tier: string; hidden: true };
    expect(otherRes).toEqual({ tier: 'tier_2', hidden: true });
    expect(JSON.stringify(otherView)).not.toContain(top.id);
    // 场上补牌：RESERVE_DECK 不动场上明牌
    expect(state.boardCards.tier_2.map((c) => c?.id)).toEqual(beforeBoard);
    // 场上明牌保留会立即补牌
    const r2 = act(state, state.players.find((x) => x.seat === state.currentSeat)!.id, { type: 'RESERVE_BOARD', tier: 'tier_1', index: 0 });
    expect(r2.state.boardCards.tier_1.every((c) => c !== null)).toBe(true);
  });

  it('#10 购买折扣下限：need=max(0,cost-bonus)，不会为负；bonus+1、分数增加', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    // 准备：给玩家 4 张 res_1 加成卡
    p.purchasedCards = tier1Of('res_1', 4);
    expect(p.purchasedCards).toHaveLength(4);
    const target = card('t1-01'); // cost: res_1..res_4 各 1，bonus res_5
    s.boardCards.tier_1[0] = target;
    p.resources = { res_1: 5, res_2: 0, res_3: 0, res_4: 0, res_5: 0, wild: 0 };
    const afford = gemsCoreInternals.paymentFor(target, p);
    expect(afford.pay.res_1).toBeUndefined(); // need = max(0, 1-4) = 0
    expect(afford.shortage).toBe(3);
    expect(afford.status).toBe('no');
    // 购买一张全被抵扣的卡：t2-01 cost res_2:2 res_3:2 res_5:3（不适用），改用 res_1 单色卡 t2-16 cost res_1:5
    const t2 = card('t2-16'); // bonus res_1, cost res_1:5 -> 需 1
    s.boardCards.tier_2[0] = t2;
    p.resources.res_1 = 1;
    const { state, events } = act(s, me, { type: 'BUY_BOARD', tier: 'tier_2', index: 0 });
    const np = state.players.find((x) => x.id === me)!;
    expect(np.resources.res_1).toBe(0);
    expect(np.points).toBe(t2.points);
    expect(np.purchasedCards).toHaveLength(5);
    expect(gemsCoreInternals.computeBonuses(np).res_1).toBe(4);
    expect((events[0] as Extract<GemsEvent, { type: 'BUY_CARD' }>).points).toBe(t2.points);
  });

  it('#11 wild 自动补缺：基础不足部分用 wild 1:1 抵扣，且只扣必要数量', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    const target = card('t1-25'); // cost res_5: 3, bonus res_1
    s.boardCards.tier_1[0] = target;
    p.resources = { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 1, wild: 3 };
    const { state } = act(s, me, { type: 'BUY_BOARD', tier: 'tier_1', index: 0 });
    const np = state.players.find((x) => x.id === me)!;
    expect(np.resources.res_5).toBe(0);
    expect(np.resources.wild).toBe(1);
    expect(state.bank.wild).toBe(s.bank.wild + 2);
    expect(state.bank.res_5).toBe(s.bank.res_5 + 1);
  });

  it('#12 购买后资源总数 > 10：进入 DISCARD_RESOURCES；数量不符/超持有非法；恰好退回后继续 patron 检查', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    const target = card('t1-01'); // cost 4 种各 1
    s.boardCards.tier_1[0] = target;
    // 买之前 10 个资源，买后花 4 剩 6，不超限；换一种：拿 3 个到 13 个
    p.resources = { res_1: 4, res_2: 4, res_3: 3, res_4: 0, res_5: 0, wild: 0 }; // 11 个
    const take = act(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    let st = take.state;
    expect(st.phase).toBe('DISCARD_RESOURCES');
    expect(st.eligiblePatronIds).toBeNull();
    const prompt = take.events.find((e) => e.type === 'PROMPT_DISCARD') as Extract<GemsEvent, { type: 'PROMPT_DISCARD' }>;
    expect(prompt.count).toBe(4);
    // 非法：数量不符、超持有、非整数
    expect(P.applyAction(st, me, { type: 'DISCARD', resources: { res_1: 3 } }).valid).toBe(false);
    expect(P.applyAction(st, me, { type: 'DISCARD', resources: { res_1: 5 } }).valid).toBe(false);
    expect(P.applyAction(st, me, { type: 'DISCARD', resources: { res_1: 1.5, res_2: 2.5 } }).valid).toBe(false);
    expect(P.applyAction(st, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }).valid).toBe(false);
    // 合法退回 4 个
    const done = act(st, me, { type: 'DISCARD', resources: { res_1: 2, res_2: 2 } });
    st = done.state;
    expect(st.phase).not.toBe('DISCARD_RESOURCES');
    expect(gemsCoreInternals.totalResources(st.players.find((x) => x.id === me)!)).toBe(10);
    expect(done.events[0].type).toBe('DISCARD_RESOURCES');
    // 购买场景超限：买后 12 个
    const s2 = mkState(2);
    const me2 = s2.players[s2.currentSeat].id;
    const p2 = s2.players.find((x) => x.id === me2)!;
    s2.boardCards.tier_1[0] = card('t1-01');
    p2.resources = { res_1: 2, res_2: 2, res_3: 2, res_4: 2, res_5: 2, wild: 4 }; // 14 -> 花 4 剩 10? 买后 10 不超。改为 15? 不行上限 10 是回合后检查。
    // 直接构造：购买前 13 个（本不该出现，但规则只检查行动后）花 4 剩 9，不超。用 1 费卡更容易超：
    const s3 = mkState(2);
    const me3 = s3.players[s3.currentSeat].id;
    const p3 = s3.players.find((x) => x.id === me3)!;
    s3.boardCards.tier_1[0] = card('t1-01'); // cost 4
    p3.resources = { res_1: 3, res_2: 3, res_3: 3, res_4: 2, res_5: 0, wild: 2 }; // 13 -> 花 4 剩 9? 9 <=10
    // 用 wild 支付更少基础？不行。用 TAKE_THREE 已覆盖超限进入；这里验证：购买后仍 <=10 不进入
    const buy = act(s3, me3, { type: 'BUY_BOARD', tier: 'tier_1', index: 0 });
    expect(buy.state.phase).not.toBe('DISCARD_RESOURCES');
  });

  it('#13 恰好满足 1 位 patron：自动获得 +3 并从场上移除，广播 CLAIM_PATRON', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    // 只留一位满足的 patron：需要 res_1 x4 res_2 x4（p-03 类）
    s.patrons = [structuredClone(ALL_PATRONS[2])]; // [4,4,0,0,0]
    p.purchasedCards = [...tier1Of('res_1', 4), ...tier1Of('res_2', 4)];
    const b = gemsCoreInternals.computeBonuses(p);
    expect(b.res_1).toBeGreaterThanOrEqual(4);
    expect(b.res_2).toBeGreaterThanOrEqual(4);
    expect(s.patrons).toHaveLength(1);
    const { state, events } = act(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    const np = state.players.find((x) => x.id === me)!;
    expect(np.patrons).toHaveLength(1);
    expect(np.points).toBe(3);
    expect(state.patrons).toHaveLength(0);
    expect(events.some((e) => e.type === 'CLAIM_PATRON')).toBe(true);
    expect(state.phase).toBe('MAIN_ACTION');
  });

  it('#14 同时满足 ≥2 位 patron：进入 CHOOSE_PATRON；只能选 1 位；选不在列表中的非法', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    // 给 4 个 res_1 和 4 个 res_2，满足 p-01(抹茶4草莓4)？用 ALL_PATRONS 中 [0,0,4,4,0] 与 [4,4,0,0,0]
    const need1 = ALL_PATRONS[0]; // res_3 x4, res_4 x4
    const need2 = ALL_PATRONS[2]; // res_1 x4, res_2 x4
    s.patrons = [structuredClone(need1), structuredClone(need2), structuredClone(ALL_PATRONS[9])];
    for (const bonus of ['res_1', 'res_2', 'res_3', 'res_4'] as const) {
      let have = gemsCoreInternals.computeBonuses(p)[bonus];
      while (have < 4) {
        const add = ALL_CARDS.find((c) => c.tier === 'tier_1' && c.bonus === bonus && !p.purchasedCards.some((x) => x.id === c.id))!;
        p.purchasedCards.push(card(add.id));
        have += 1;
      }
    }
    const r = act(s, me, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    expect(r.state.phase).toBe('CHOOSE_PATRON');
    expect(r.state.eligiblePatronIds?.sort()).toEqual([need1.id, need2.id].sort());
    const view = P.getPlayerView(r.state, me);
    expect(view.eligiblePatronIds.sort()).toEqual([need1.id, need2.id].sort());
    // 非法：不在列表中的 patron（第三位未满足）
    expect(P.applyAction(r.state, me, { type: 'CHOOSE_PATRON', patronId: ALL_PATRONS[9].id }).valid).toBe(false);
    // 只能选 1 位
    const chosen = act(r.state, me, { type: 'CHOOSE_PATRON', patronId: need1.id });
    const np = chosen.state.players.find((x) => x.id === me)!;
    expect(np.patrons).toHaveLength(1);
    expect(np.points).toBe(3);
    expect(chosen.state.patrons.map((x) => x.id)).not.toContain(need1.id);
    expect(chosen.state.patrons.map((x) => x.id)).toContain(need2.id);
    expect(chosen.state.phase).toBe('MAIN_ACTION');
  });

  it('#15 终局触发：达到 targetPoints 后 finalRoundTriggered=true，本轮剩余玩家走完才 GAME_OVER', () => {
    const s = mkState(3, 'seed-end', { targetPoints: 12 });
    const order = [0, 1, 2].map((i) => s.players[(s.startingSeat + i) % 3].id);
    // 让先手直接买一张 12+ 分的卡？最高 5 分；改为先手 4 张高星卡的组合：直接构造购买后达 12
    const p0 = s.players.find((x) => x.id === order[0])!;
    p0.purchasedCards = ['t3-16', 't3-17', 't3-18'].map((id) => card(id)); // 5+5+5 = 15 分
    p0.points = 15;
    s.boardCards.tier_1[0] = card('t1-11'); // cost res_3:2 res_4:1
    p0.resources.res_3 = 2;
    p0.resources.res_4 = 1;
    let r = act(s, order[0], { type: 'BUY_BOARD', tier: 'tier_1', index: 0 });
    expect(r.events.some((e) => e.type === 'FINAL_ROUND')).toBe(true);
    expect(r.state.finalRoundTriggered).toBe(true);
    expect(r.state.phase).toBe('MAIN_ACTION');
    expect(r.state.players.find((x) => x.seat === r.state.currentSeat)!.id).toBe(order[1]);
    // 其余玩家依次行动
    r = act(r.state, order[1], { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    expect(r.state.phase).toBe('MAIN_ACTION');
    r = act(r.state, order[2], { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    expect(r.state.phase).toBe('GAME_OVER');
    expect(r.events.some((e) => e.type === 'GAME_OVER')).toBe(true);
    const end = P.checkGameEnd(r.state);
    expect(end.ended).toBe(true);
    expect(end.rankings![0].playerId).toBe(order[0]);
  });

  it('#16 平局判定：同分时已购卡牌更少者靠前；仍相同并列同一名次', () => {
    const s = mkState(3, 'seed-tie');
    const [a, b, c] = s.players.map((p) => p.id);
    s.players[0].points = 10;
    s.players[0].purchasedCards = [card('t3-16'), card('t3-17')]; // 2 张
    s.players[1].points = 10;
    s.players[1].purchasedCards = [card('t3-16')]; // 1 张
    s.players[2].points = 10;
    s.players[2].purchasedCards = [card('t3-16')]; // 1 张（与 b 完全并列）
    const rankings = gemsCoreInternals.computeRankings(s);
    const rankOf = (id: string) => rankings.find((r) => r.playerId === id)!.rank;
    expect(rankOf(b)).toBe(1);
    expect(rankOf(c)).toBe(1);
    expect(rankOf(a)).toBe(3);
    expect(rankings.map((r) => r.playerId).slice(0, 2)).toEqual([b, c]);
  });

  it('#17 牌堆抽空：补牌位置为 null 不报错；RESERVE_DECK 对空牌堆非法', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    s.decks.tier_1 = [];
    s.decks.tier_2 = [];
    s.decks.tier_3 = [];
    expect(P.applyAction(s, me, { type: 'RESERVE_DECK', tier: 'tier_1' }).valid).toBe(false);
    expect(P.getValidActions(s, me).some((a) => a.type === 'RESERVE_DECK')).toBe(false);
  });

  it('#17b 牌堆抽空：购买/保留场上牌后补位为 null 且不报错', () => {
    const s = mkState(2);
    const me = s.players[s.currentSeat].id;
    const p = s.players.find((x) => x.id === me)!;
    s.decks.tier_1 = [];
    s.boardCards.tier_1[0] = card('t1-11'); // cost res_3:2 res_4:1
    p.resources.res_3 = 2;
    p.resources.res_4 = 1;
    const { state } = act(s, me, { type: 'BUY_BOARD', tier: 'tier_1', index: 0 });
    expect(state.boardCards.tier_1[0]).toBeNull();
    // 空位不可再购买/保留
    const s2 = mkState(2);
    const me2 = s2.players[s2.currentSeat].id;
    s2.decks.tier_1 = [];
    const rr = act(s2, me2, { type: 'RESERVE_BOARD', tier: 'tier_1', index: 0 });
    expect(rr.state.boardCards.tier_1[0]).toBeNull();
    expect(P.getValidActions(rr.state, me2).some((x) => x.action.type === 'RESERVE_BOARD' && x.action.tier === 'tier_1' && x.action.index === 0)).toBe(false);
  });

  it('#18 非法操作不改状态（深比较一致）', () => {
    const s = mkState(3);
    const me = s.players[s.currentSeat].id;
    s.bank.res_1 = 3; // 让 TAKE_TWO 也变成非法动作
    const snapshot = JSON.stringify(s);
    const bad: GemsAction[] = [
      { type: 'TAKE_THREE', resources: ['res_1', 'res_1', 'res_2'] },
      { type: 'TAKE_TWO', resource: 'res_1' },
      { type: 'BUY_BOARD', tier: 'tier_3', index: 0 },
      { type: 'BUY_RESERVED', cardId: 't1-01' },
      { type: 'RESERVE_BOARD', tier: 'tier_1', index: 9 },
      { type: 'CHOOSE_PATRON', patronId: 'p-01' },
      { type: 'DISCARD', resources: { res_1: 1 } },
      { type: 'TAKE_THREE', resources: ['wild', 'res_1', 'res_2'] } as unknown as GemsAction,
    ];
    for (const a of bad) {
      const r = P.applyAction(s, me, a);
      expect(r.valid).toBe(false);
      expect(r.nextState).toBeUndefined();
    }
    // 非当前玩家
    const other = s.players.find((x) => x.id !== me)!.id;
    expect(P.applyAction(s, other, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }).valid).toBe(false);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('#19 视角裁剪：序列化后不含牌堆内容、不含他人预留卡面', () => {
    const s = mkState(4);
    const me = s.players[s.currentSeat].id;
    const other = s.players.find((x) => x.id !== me)!.id;
    const r = act(s, me, { type: 'RESERVE_DECK', tier: 'tier_3' });
    const st = r.state;
    const deckIds = Object.values(st.decks).flat().map((c) => c.id);
    const myReserved = st.players.find((x) => x.id === me)!.reservedCards[0].card.id;
    const view = P.getPlayerView(st, other);
    const json = JSON.stringify(view);
    expect(json).not.toContain(myReserved);
    expect('decks' in (view as unknown as Record<string, unknown>)).toBe(false);
    for (const id of deckIds) expect(json).not.toContain(`"${id}"`);
    expect(view.deckCounts).toEqual({ tier_1: 36, tier_2: 26, tier_3: 15 });
    // 无 viewer（观战）也不泄露
    const anon = P.getPlayerView(st, null);
    expect(JSON.stringify(anon)).not.toContain(myReserved);
  });

  it('#20 托管合法性：随机种子对局 2/3/4 人 botStep 每步成功并到达 GAME_OVER', () => {
    for (const n of [2, 3, 4] as const) {
      for (const seed of ['alpha', 'beta', 'gamma']) {
        const state = mkState(n, seed, { targetPoints: 12 });
        const rt = mkRuntime(state, seed);
        let steps = 0;
        while (!rt.isEnded() && steps < 4000) {
          const turn = rt.getTurnInfo();
          const pid = turn.activePlayerIds[0];
          expect(pid).toBeTruthy();
          const out = rt.botStep(pid);
          expect(out.ok).toBe(true);
          steps += 1;
        }
        expect(rt.isEnded()).toBe(true);
        const end = rt.getEndResult()!;
        expect(end.rankings).toHaveLength(n);
        expect(rt.getRecentEvents(5).some((e) => e.event.type === 'GAME_OVER')).toBe(true);
      }
    }
  });

  it('#21 幂等与版本：同 actionId 二次提交被拒；过期 stateVersion 被拒且状态不变', () => {
    const rt = mkRuntime(mkState(2));
    const pid = rt.getTurnInfo().activePlayerIds[0];
    const v1 = rt.getStateVersion();
    const out = rt.submit(pid, 'a-1', { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }, v1);
    expect(out.ok).toBe(true);
    const after = JSON.stringify(rt.getState());
    const dup = rt.submit(pid, 'a-1', { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }, rt.getStateVersion());
    expect(dup).toMatchObject({ ok: false, errorCode: 'DUPLICATE_ACTION' });
    const stale = rt.submit(pid, 'a-2', { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }, v1);
    expect(stale).toMatchObject({ ok: false, errorCode: 'VERSION_CONFLICT' });
    expect(JSON.stringify(rt.getState())).toBe(after);
    // 非当前玩家
    const other = rt.getTurnInfo().activePlayerIds[0] === pid ? 'p-other' : pid;
    const notTurn = rt.submit(other, 'a-3', { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] }, rt.getStateVersion());
    expect(notTurn).toMatchObject({ ok: false, errorCode: 'NOT_YOUR_TURN' });
  });

  it('#22 配置规范化：非法 targetPoints / turnTimeoutSeconds 回落 15 / 120（限时可选 60/120/180/300 秒）', () => {
    expect(normalizeConfig({ targetPoints: 12, turnTimeoutSeconds: 60 })).toEqual({ targetPoints: 12, turnTimeoutSeconds: 60, difficulty: 'normal' });
    expect(normalizeConfig({ targetPoints: 18, turnTimeoutSeconds: 180 })).toEqual({ targetPoints: 18, turnTimeoutSeconds: 180, difficulty: 'normal' });
    expect(normalizeConfig({ targetPoints: 18, turnTimeoutSeconds: 300 })).toEqual({ targetPoints: 18, turnTimeoutSeconds: 300, difficulty: 'normal' });
    expect(normalizeConfig({ targetPoints: 99, turnTimeoutSeconds: 5 })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(normalizeConfig({ targetPoints: 99, turnTimeoutSeconds: 30 })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(normalizeConfig(null)).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(normalizeConfig({ targetPoints: 'abc', turnTimeoutSeconds: undefined })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
    // AI 难度三档，非法值回落 normal
    expect(normalizeConfig({ difficulty: 'easy' })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'easy' });
    expect(normalizeConfig({ difficulty: 'hard' })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'hard' });
    expect(normalizeConfig({ difficulty: 'nightmare' })).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.meta.configOptions?.difficulty).toEqual(['easy', 'normal', 'hard']);
  });

  it('补充：RESERVE_BOARD 带 cardId 的公开事件 + 附赠 wild；回合切换后 round 递增', () => {
    const s = mkState(2, 'seed-round');
    const first = s.players[s.startingSeat].id;
    const second = s.players[1 - s.startingSeat].id;
    const topCard = s.boardCards.tier_2[1]!;
    const r1 = act(s, first, { type: 'RESERVE_BOARD', tier: 'tier_2', index: 1 });
    const ev = r1.events[0] as Extract<GemsEvent, { type: 'RESERVE_CARD' }>;
    expect(ev.cardId).toBe(topCard.id);
    expect(ev.gainedWild).toBe(true);
    expect(r1.state.players.find((x) => x.id === first)!.resources.wild).toBe(1);
    expect(r1.state.currentSeat).toBe(s.players.find((x) => x.id === second)!.seat);
    expect(r1.state.round).toBe(1);
    const r2 = act(r1.state, second, { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    expect(r2.state.round).toBe(2);
    expect(r2.state.currentSeat).toBe(s.players.find((x) => x.id === first)!.seat);
  });
});

describe('AI 难度三档（easy / normal / hard）', () => {
  type Diff = 'easy' | 'normal' | 'hard';
  const DIFFS: Diff[] = ['easy', 'normal', 'hard'];
  function play2(seed: string, diffs: [Diff, Diff]) {
    const roster = [
      { id: 'p1', nickname: 'P1', seat: 0 },
      { id: 'p2', nickname: 'P2', seat: 1 },
    ];
    let state = P.setup({ players: roster, config: normalizeConfig({ difficulty: 'normal' }), rngSeed: seed });
    for (let step = 0; step < 20000; step++) {
      const end = P.checkGameEnd(state);
      if (end.ended) return end.rankings as Array<{ playerId: string; rank: number; score: number }>;
      const pid = P.getTurnInfo(state).activePlayerIds[0];
      const idx = pid === 'p1' ? 0 : 1;
      const proxy = { ...state, config: { ...state.config, difficulty: diffs[idx] } };
      const a = P.pickBotAction(proxy, pid);
      const r = P.applyAction(state, pid, a);
      expect(r.valid, `${diffs[idx]} 档 ${pid} 在 ${state.phase} 返回了非法动作 ${JSON.stringify(a)}`).toBe(true);
      state = r.nextState as typeof state;
    }
    throw new Error(`对局未结束：${diffs.join(' vs ')} / ${seed}`);
  }
  function avgScores(a: Diff, b: Diff): { a: number; b: number } {
    let sa = 0;
    let sb = 0;
    let n = 0;
    for (let i = 0; i < 24; i += 1) {
      for (const swap of [false, true]) {
        const diffs: [Diff, Diff] = swap ? [b, a] : [a, b];
        const rk = play2(`ai-diff-${i}`, diffs);
        const aId = diffs[0] === a ? 'p1' : 'p2';
        const bId = aId === 'p1' ? 'p2' : 'p1';
        sa += rk.find((r) => r.playerId === aId)!.score;
        sb += rk.find((r) => r.playerId === bId)!.score;
        n += 1;
      }
    }
    return { a: sa / n, b: sb / n };
  }
  it('meta 提供三档难度选项，任意非法难度回落 normal', () => {
    expect(P.meta.configOptions?.difficulty).toEqual(DIFFS);
    expect(normalizeConfig({ difficulty: 'hard' }).difficulty).toBe('hard');
    expect(normalizeConfig({ difficulty: 'whatever' }).difficulty).toBe('normal');
  });
  it('三档都能合法托管打完 2 人局，平均得分 normal > easy、hard > normal', () => {
    const ne = avgScores('normal', 'easy');
    expect(ne.a).toBeGreaterThan(ne.b);
    const hn = avgScores('hard', 'normal');
    expect(hn.a).toBeGreaterThan(hn.b);
  });
});
