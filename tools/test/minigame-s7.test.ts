/**
 * S7 房间联机内核测试（src/online/room-core.ts）
 * 覆盖：建房 / 加入 / 准备 / 配置 / 添加机器人 / 开始 / 操作 / 同步 / 离开 / 再来一局 / 我的房间；
 *       回合归属校验、非法操作不改状态、playerView 隐藏信息隔离、掉线宽限（= 房间每回合时间）与超时托管、乐观锁重试、并发重复提交。
 */
import { describe, expect, it } from 'vitest';
import { gemsCorePlugin, type GemsAction, type GemsState } from '@boardgame/gems-core';
import {
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig,
  type RoomDoc,
  type RoomStore,
} from '../../apps/minigame/src/online/room-core.ts';
import { mergeIncomingRoom, roomSig } from '../../apps/minigame/src/online/room-sync.ts';

const PROFILES: Record<string, { nickname: string; avatar: string }> = {
  openidA: { nickname: '小刘', avatar: 'cat' },
  openidB: { nickname: '阿珍', avatar: 'fox' },
  openidC: { nickname: '大壮', avatar: 'panda' },
  openidD: { nickname: '小美', avatar: 'rabbit' },
  openidE: { nickname: '路人', avatar: 'lion' },
  openidF: { nickname: '满员', avatar: 'whale' },
};

function makeEnv() {
  let clock = 1_700_000_000_000;
  let codeSeq = 100000;
  let seedSeq = 0;
  const store = createMemoryStore();
  const engine = createRoomEngine({
    store,
    now: () => clock,
    genCode: () => String(codeSeq++),
    genSeed: () => `room-seed-${++seedSeq}`,
    random: () => 0.42,
  });
  const call = (who: string, action: string, payload: any = {}) => engine.handle(action, who, payload, PROFILES[who] || {});
  const doc = async (code: string) => (await store.getRoom(code)) as RoomDoc;
  const advance = (ms: number) => {
    clock += ms;
  };
  const now = () => clock;
  return { store, engine, call, doc, advance, now };
}

async function waitMyTurn(env: ReturnType<typeof makeEnv>, who: string, code: string) {
  const r = await env.call(who, 'sync', { code });
  expect(r.ok).toBe(true);
  return r.room;
}

/** 让对局自动推进到终局：轮到谁就用 pickBotAction 代走（读服务端 state，模拟「双方都在按策略行动」） */
async function playToEnd(
  env: ReturnType<typeof makeEnv>,
  code: string,
  whoOfPid: Record<string, string>,
  maxSteps = 400,
) {
  for (let i = 0; i < maxSteps; i++) {
    const d = await env.doc(code);
    if (!d || d.status === 'ended') return;
    const pid = gemsCorePlugin.getTurnInfo(d.state as GemsState).activePlayerIds[0];
    const who = whoOfPid[pid];
    expect(who, `no openid for ${pid}`).toBeTruthy();
    const action = gemsCorePlugin.pickBotAction(d.state as GemsState, pid) as GemsAction;
    const r = await env.call(who, 'move', { code, action });
    expect(r.ok, JSON.stringify(r)).toBe(true);
  }
  throw new Error('playToEnd exceeded maxSteps');
}

describe('S7 房间联机内核', () => {
  it('建房 → 加入 → 准备 → 开始：状态、席位与配置正确；权限与人数校验生效', async () => {
    const env = makeEnv();
    const created = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 60 } });
    expect(created.ok).toBe(true);
    const code = created.room.code;
    expect(code).toMatch(/^\d{6}$/);
    expect(created.room.status).toBe('waiting');
    expect(created.room.isHost).toBe(true);
    expect(created.room.selfPid).toBe('p1');
    expect(created.room.members).toHaveLength(1);
    expect(created.room.members[0]).toMatchObject({ nickname: '小刘', isHost: true, isSelf: true, ready: true, isBot: false });
    expect(created.room.config).toMatchObject({ targetPoints: 12, turnTimeoutSeconds: 60 });
    // 非法配置被忽略回退默认
    const cfg = normalizeRoomConfig(gemsCorePlugin, { targetPoints: 999, turnTimeoutSeconds: 'x' });
    expect(cfg.targetPoints).toBe(15);
    expect(cfg.turnTimeoutSeconds).toBe(120);

    // 不存在的房间 / 非法房号
    expect((await env.call('openidB', 'joinRoom', { code: '999999' })).error).toBe('ROOM_NOT_FOUND');
    expect((await env.call('openidB', 'joinRoom', { code: '12ab' })).error).toBe('BAD_CODE');

    // 只有 1 人时不能开始
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('NEED_MORE_PLAYERS');

    const joined = await env.call('openidB', 'joinRoom', { code });
    expect(joined.ok).toBe(true);
    expect(joined.room.selfPid).toBe('p2');
    expect(joined.room.isHost).toBe(false);
    expect(joined.room.members.map((m: any) => m.pid)).toEqual(['p1', 'p2']);
    expect(joined.room.members[1]).toMatchObject({ nickname: '阿珍', isSelf: true, ready: false, isHost: false });

    // B 未准备：房主不能开始；非房主不能开始；B 不能改配置 / 加机器人
    const a1 = await env.call('openidA', 'sync', { code });
    expect(a1.room.canStart).toBe(false);
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('NOT_ALL_READY');
    expect((await env.call('openidB', 'startRoom', { code })).error).toBe('NOT_HOST');
    expect((await env.call('openidB', 'updateRoomConfig', { code, config: { targetPoints: 18 } })).error).toBe('NOT_HOST');
    expect((await env.call('openidB', 'addBot', { code, name: '小满' })).error).toBe('NOT_HOST');

    // 房主改配置 → 双端同步看到
    const reset = await env.call('openidA', 'updateRoomConfig', { code, config: { targetPoints: 18, turnTimeoutSeconds: 180 } });
    expect(reset.ok).toBe(true);
    expect(reset.room.config).toMatchObject({ targetPoints: 18, turnTimeoutSeconds: 180 });

    // B 准备 → 房主可开始
    const ready = await env.call('openidB', 'readyRoom', { code });
    expect(ready.room.members[1].ready).toBe(true);
    const a2 = await env.call('openidA', 'sync', { code });
    expect(a2.room.canStart).toBe(true);

    const started = await env.call('openidA', 'startRoom', { code });
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    expect(started.room.view).toBeTruthy();
    expect(started.room.view.viewerId).toBe('p1');
    expect(started.room.view.config).toMatchObject({ targetPoints: 18, turnTimeoutSeconds: 180 });
    expect(started.room.turnDeadline).toBeGreaterThan(env.now());
    // B 同步：同样是 playing、拿到自己的 view（viewerId=p2）
    const b2 = await env.call('openidB', 'sync', { code });
    expect(b2.room.status).toBe('playing');
    expect(b2.room.view.viewerId).toBe('p2');
    // 只有当前行动者拿到合法操作（开局先手随机，按服务端先手判断是谁）
    const firstPid = gemsCorePlugin.getTurnInfo((await env.doc(code)).state as GemsState).activePlayerIds[0];
    const firstRoom = firstPid === 'p1' ? (await env.call('openidA', 'sync', { code })).room : b2.room;
    const secondRoom = firstPid === 'p1' ? b2.room : (await env.call('openidA', 'sync', { code })).room;
    expect(firstRoom.actions.length).toBeGreaterThan(0);
    expect(secondRoom.actions).toEqual([]);
    // 重复开始 / 加入已开局房间被拒
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('ROOM_STARTED');
    expect((await env.call('openidC', 'joinRoom', { code })).error).toBe('ROOM_STARTED');
  });

  it('回合归属校验 + 非法操作不改状态 + 合法操作推进并同步给对手', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    const st = await env.call('openidA', 'startRoom', { code });
    expect(st.room.status).toBe('playing');
    const v0 = st.room.stateVersion;
    const curPid = gemsCorePlugin.getTurnInfo((await env.doc(code)).state as GemsState).activePlayerIds[0];
    const d0 = await env.doc(code);
    const validAction = gemsCorePlugin.pickBotAction(d0.state as GemsState, curPid) as GemsAction;

    // 非当前回合玩家提交合法操作 → NOT_YOUR_TURN，状态不变
    const other = curPid === 'p1' ? 'openidB' : 'openidA';
    const wrong = await env.call(other, 'move', { code, action: validAction });
    expect(wrong.ok).toBe(false);
    expect(wrong.error).toBe('NOT_YOUR_TURN');
    expect(wrong.room).toBeTruthy();
    expect((await env.doc(code)).stateVersion).toBe(v0);

    // 当前玩家提交非法操作 → 内核 errorCode，状态不变
    const cur = curPid === 'p1' ? 'openidA' : 'openidB';
    const bad = await env.call(cur, 'move', { code, action: { type: 'BUY_BOARD', tier: 'tier_3', index: 99 } });
    expect(bad.ok).toBe(false);
    expect(typeof bad.error).toBe('string');
    expect((await env.doc(code)).stateVersion).toBe(v0);

    // 合法操作 → 成功，version 增长，事件入库
    const ok = await env.call(cur, 'move', { code, action: validAction });
    expect(ok.ok).toBe(true);
    expect(ok.room.stateVersion).toBeGreaterThan(v0);
    expect(ok.room.events.length).toBeGreaterThan(0);
    expect(ok.room.events[0].seq).toBe(1);
    // 重复提交同一操作（已不是自己回合）→ 被拒
    const dup = await env.call(cur, 'move', { code, action: validAction });
    expect(dup.ok).toBe(false);
    expect(dup.error).toBe('NOT_YOUR_TURN');
    expect((await env.doc(code)).stateVersion).toBe(ok.room.stateVersion);

    // 对手同步拿到最新视图与事件
    const synced = await env.call(other, 'sync', { code });
    expect(synced.room.stateVersion).toBe(ok.room.stateVersion);
    expect(synced.room.events.length).toBe(ok.room.events.length);
  });

  it('playerView 隐藏信息隔离：对手拿不到我的预留暗牌 / 牌堆顺序 / 内部 state', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    await env.call('openidA', 'startRoom', { code });
    const whoOfPid: Record<string, string> = { p1: 'openidA', p2: 'openidB' };
    // 先把轮到的人推进到「预留一张暗牌（盲抽）」：不依赖谁先手，循环代走到出现 RESERVE_CARD(deck) 为止
    let reservedBy = '';
    let hiddenCardId = '';
    for (let i = 0; i < 120 && !reservedBy; i++) {
      const d = await env.doc(code);
      const pid = gemsCorePlugin.getTurnInfo(d.state as GemsState).activePlayerIds[0];
      const who = whoOfPid[pid];
      const st = d.state as GemsState;
      const valid = gemsCorePlugin.getValidActions(st, pid);
      const deck = valid.find((x) => (x.action as any).type === 'RESERVE_DECK');
      const action = (deck ? deck.action : gemsCorePlugin.pickBotAction(st, pid)) as GemsAction;
      const r = await env.call(who, 'move', { code, action });
      expect(r.ok).toBe(true);
      if (deck) {
        const d2 = await env.doc(code);
        const p = (d2.state as GemsState).players.find((x) => x.id === pid)!;
        hiddenCardId = p.reservedCards[p.reservedCards.length - 1].card.id;
        reservedBy = who;
      }
    }
    expect(reservedBy).toBeTruthy();
    expect(hiddenCardId).toBeTruthy();
    const d = await env.doc(code);
    const me = d.members.find((m) => m.openid === reservedBy)!;
    const myView = gemsCorePlugin.getPlayerView(d.state, me.pid);
    const myReserved = myView.players.find((p) => p.id === me.pid)!.reservedCards as any[];
    // 本人看得到暗牌是什么
    expect(myReserved.some((r) => r.card && r.card.id === hiddenCardId)).toBe(true);

    const other = reservedBy === 'openidA' ? 'openidB' : 'openidA';
    const otherRoom = (await env.call(other, 'sync', { code })).room;
    const json = JSON.stringify(otherRoom);
    // 对手视角：预留暗牌只显示 hidden:true，不含卡牌 id
    const otherMe = otherRoom.members.find((m: any) => m.isSelf);
    const oppPlayer = otherRoom.view.players.find((p: any) => p.id === me.pid);
    expect(oppPlayer.reservedCards.length).toBeGreaterThan(0);
    expect(oppPlayer.reservedCards.some((r: any) => r.hidden === true && !('card' in r))).toBe(true);
    expect(json.includes(hiddenCardId)).toBe(false);
    // 不下发完整 state / 牌堆顺序 / 种子
    expect(otherRoom.state).toBeUndefined();
    expect(json.includes('"decks"')).toBe(false);
    expect(json.includes('room-seed')).toBe(false);
    expect(json.includes('"state"')).toBe(false);
    // 事件里的盲抽只写来源 deck，不带 cardId
    const reserveEv = otherRoom.events.filter((e: any) => e.event.type === 'RESERVE_CARD' && e.event.source === 'deck');
    expect(reserveEv.length).toBeGreaterThan(0);
    expect(reserveEv.every((e: any) => e.event.cardId === undefined)).toBe(true);
    // 事件/成员里不泄漏对方 openid
    expect(json.includes(other === 'openidA' ? 'openidB' : 'openidA')).toBe(false);
    expect(otherMe).toBeTruthy();
  });

  it('完整打完一局到结算：双方都拿到正确名次与分数（与内核 rankings 一致）', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 300 } });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    await env.call('openidA', 'startRoom', { code });
    await playToEnd(env, code, { p1: 'openidA', p2: 'openidB' });
    const d = await env.doc(code);
    expect(d.status).toBe('ended');
    expect(Array.isArray(d.rankings)).toBe(true);
    expect(d.rankings).toHaveLength(2);
    const ra = (await env.call('openidA', 'sync', { code })).room;
    const rb = (await env.call('openidB', 'sync', { code })).room;
    expect(ra.ended).toBe(true);
    expect(rb.ended).toBe(true);
    expect(ra.rankings).toEqual(d.rankings);
    expect(rb.rankings).toEqual(d.rankings);
    expect(ra.view.rankings).toBeTruthy();
    const total = d.rankings!.reduce((n: number, r: any) => n + r.score, 0);
    expect(total).toBeGreaterThanOrEqual(12);
    expect(d.rankings![0].rank).toBe(1);
    expect(ra.actions).toEqual([]);
    // 结束后再提交操作 → GAME_OVER
    const over = await env.call('openidA', 'move', { code, action: { type: 'TAKE_TWO', resource: 'res_1' } });
    expect(over.ok).toBe(false);
    expect(over.error).toBe('GAME_OVER');

    // 再来一局：非房主被拒；房主重置到等待页（机器人保留、其他人重新准备）
    expect((await env.call('openidB', 'rematch', { code })).error).toBe('NOT_HOST');
    const rm = await env.call('openidA', 'rematch', { code });
    expect(rm.ok).toBe(true);
    expect(rm.room.status).toBe('waiting');
    expect(rm.room.members).toHaveLength(2);
    expect(rm.room.members[0]).toMatchObject({ isHost: true, ready: true });
    expect(rm.room.members[1]).toMatchObject({ isHost: false, ready: false });
    expect(rm.room.ended).toBe(false);
    expect(rm.room.events).toEqual([]);
    expect(rm.room.view).toBeNull();
    const rb2 = (await env.call('openidB', 'sync', { code })).room;
    expect(rb2.status).toBe('waiting');
    // 重新准备并再开一局：新种子、新 stateVersion
    const vb = rm.room.stateVersion;
    await env.call('openidB', 'readyRoom', { code });
    const restart = await env.call('openidA', 'startRoom', { code });
    expect(restart.ok).toBe(true);
    expect(restart.room.stateVersion).toBeGreaterThan(vb);
    expect((await env.doc(code)).seed).not.toBe(d.seed);
  });

  it('断线恢复与离线/超时托管：掉线短于房间「每回合时间」不托管，等回合倒计时结束（或掉线超过回合时间）才由服务端代打', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { turnTimeoutSeconds: 60 } });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    await env.call('openidA', 'startRoom', { code });
    const whoOfPid: Record<string, string> = { p1: 'openidA', p2: 'openidB' };
    const otherOf = (openid: string) => (openid === 'openidA' ? 'openidB' : 'openidA');
    const pidOf = (openid: string) => (openid === 'openidA' ? 'p1' : 'p2');
    const curPid = async () => gemsCorePlugin.getTurnInfo((await env.doc(code)).state as GemsState).activePlayerIds[0];

    // 一个回合时间内「重进」：B 断线 10 秒后 joinRoom 同一房号 → 恢复为对局中的自己
    env.advance(10000);
    const back = await env.call('openidB', 'joinRoom', { code });
    expect(back.ok).toBe(true);
    expect(back.room.status).toBe('playing');
    expect(back.room.members.find((m: any) => m.isSelf).ready).toBe(true);
    expect(back.room.view).toBeTruthy();

    // 当前行动者（可能 A 也可能 B）正常走一步，轮到对手 Q
    const p0 = whoOfPid[await curPid()];
    const d0 = await env.doc(code);
    const aAction = gemsCorePlugin.pickBotAction(d0.state as GemsState, (await curPid())) as GemsAction;
    const aMove = await env.call(p0, 'move', { code, action: aAction });
    expect(aMove.ok).toBe(true);
    const q = otherOf(p0);
    const vAfterMove = (await env.doc(code)).stateVersion;
    expect(whoOfPid[await curPid()]).toBe(q);

    // P 立刻 sync（Q 刚在线）→ 不应替 Q 代打
    const pSoon = await env.call(p0, 'sync', { code });
    expect(whoOfPid[await curPid()]).toBe(q);
    expect(pSoon.room.stateVersion).toBe(vAfterMove);

    // Q 掉线 16 秒：已超过旧版 15 秒宽限，但短于房间「每回合时间」60 秒、回合倒计时也没到 → 不托管，仍显示在线
    env.advance(16000);
    const pMid = await env.call(p0, 'sync', { code });
    expect(pMid.ok).toBe(true);
    expect((await env.doc(code)).stateVersion).toBe(vAfterMove);
    expect(whoOfPid[await curPid()]).toBe(q);
    expect(pMid.room.members.find((m: any) => m.pid === pidOf(q)).online).toBe(true);

    // 掉线满 61 秒（> 房间每回合时间 60 秒）且回合倒计时已走完 → P 再 sync，服务端把 Q 的回合代打掉，重新轮到 P
    env.advance(45000);
    const pLater = await env.call(p0, 'sync', { code });
    expect(pLater.ok).toBe(true);
    const d2 = await env.doc(code);
    expect(d2.stateVersion).toBeGreaterThan(vAfterMove);
    expect(whoOfPid[await curPid()]).toBe(p0);
    // Q 回来后 sync 能拿到推进后的对局（并恢复在线）
    const backQ = await env.call(q, 'sync', { code });
    expect(backQ.ok).toBe(true);
    expect(backQ.room.stateVersion).toBe(d2.stateVersion);
    expect(backQ.room.members.find((m: any) => m.isSelf).online).toBe(true);

    // 超时托管：P 在线（每 2.5 秒正常轮询，lastSeenAt 一直被刷新）但超过每回合 60 秒不动 → 服务端按回合倒计时超时代打
    const vBefore = (await env.doc(code)).stateVersion;
    for (let i = 0; i < 26; i++) {
      env.advance(2500);
      await env.call(q, 'sync', { code });
      await env.call(p0, 'sync', { code });
    }
    expect((await env.doc(code)).stateVersion).toBeGreaterThan(vBefore);
  });

  it('房主把每回合时间设为 5 分钟：掉线 2 分钟不托管且仍显示在线，等 5 分钟回合倒计时走完才由服务端代打', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 300 } });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    await env.call('openidA', 'startRoom', { code });
    const curPid = async () => gemsCorePlugin.getTurnInfo((await env.doc(code)).state as GemsState).activePlayerIds[0];

    // 先手方正常走一步 → 轮到另一方（下称 secondary）
    const whoOf: Record<string, string> = { p1: 'openidA', p2: 'openidB' };
    const firstPid = await curPid();
    const secondPid = firstPid === 'p1' ? 'p2' : 'p1';
    const firstWho = whoOf[firstPid];
    const d0 = await env.doc(code);
    const aMove = await env.call(firstWho, 'move', { code, action: gemsCorePlugin.pickBotAction(d0.state as GemsState, firstPid) as GemsAction });
    expect(aMove.ok).toBe(true);
    const v0 = (await env.doc(code)).stateVersion;
    expect(await curPid()).toBe(secondPid);

    // 轮到 secondary 时他掉线 2 分钟（120 秒 < 300 秒）：不托管、仍算在线
    env.advance(120000);
    const mid = await env.call(firstWho, 'sync', { code });
    expect(mid.ok).toBe(true);
    expect((await env.doc(code)).stateVersion).toBe(v0);
    expect(await curPid()).toBe(secondPid);
    expect(mid.room.members.find((m: any) => m.pid === secondPid).online).toBe(true);

    // 5 分钟倒计时走完（掉线累计 301 秒 > 一个回合时间）→ 先手方再 sync 触发托管，回合回到先手方，secondary 标记离线
    env.advance(181000);
    const later = await env.call(firstWho, 'sync', { code });
    expect(later.ok).toBe(true);
    const d1 = await env.doc(code);
    expect(d1.stateVersion).toBeGreaterThan(v0);
    expect(await curPid()).toBe(firstPid);
    expect(later.room.members.find((m: any) => m.pid === secondPid).online).toBe(false);
  });

  it('对局中离开/掉线可恢复；掉线玩家回合由服务端持续托管，对局能被打完并结算', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 60 } });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidB', 'readyRoom', { code });
    await env.call('openidA', 'startRoom', { code });
    const curPid = async () => gemsCorePlugin.getTurnInfo((await env.doc(code)).state as GemsState).activePlayerIds[0];

    // 对局中 B 退出（离开房间）→ 席位保留、标记 left，轮到 B 自动托管
    const lv = await env.call('openidB', 'leaveRoom', { code });
    expect(lv.ok).toBe(true);
    expect((await env.call('openidB', 'myRoom')).room).toBeNull();
    const aSync = await env.call('openidA', 'sync', { code });
    expect(aSync.room.members.find((m: any) => m.pid === 'p2').online).toBe(false);
    // B 用同一 openid 重新 join 房号 → 恢复对局（同一席位、可继续操作）
    const re = await env.call('openidB', 'joinRoom', { code });
    expect(re.ok).toBe(true);
    expect(re.room.selfPid).toBe('p2');
    expect(re.room.members.find((m: any) => m.isSelf).left).toBe(false);

    // 此后 B 不再出现（杀进程）：A 每走一步后等 61 秒（超过房间每回合时间 60 秒），服务端托管掉 B 的回合，再轮到 A；直到整局打完
    let guard = 0;
    while ((await env.doc(code)).status === 'playing' && guard < 200) {
      guard += 1;
      const pid = await curPid();
      if (pid === 'p1') {
        const d = await env.doc(code);
        const act = gemsCorePlugin.pickBotAction(d.state as GemsState, 'p1') as GemsAction;
        const r = await env.call('openidA', 'move', { code, action: act });
        expect(r.ok, JSON.stringify(r)).toBe(true);
      } else {
        env.advance(61000);
        const r = await env.call('openidA', 'sync', { code });
        expect(r.ok).toBe(true);
      }
    }
    const dEnd = await env.doc(code);
    expect(dEnd.status).toBe('ended');
    expect(dEnd.rankings).toHaveLength(2);
    // 掉线的 B 回来后 joinRoom 同一房号 → 能看到终局结算（rankings）
    const bBack = await env.call('openidB', 'joinRoom', { code });
    expect(bBack.ok).toBe(true);
    expect(bBack.room.status).toBe('ended');
    expect(bBack.room.ended).toBe(true);
    expect(bBack.room.rankings).toHaveLength(2);
  });

  it('房间满员 / 等待页离开 / 房主转移 / 房主离开后房间解散', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = room.code;
    await env.call('openidB', 'joinRoom', { code });
    await env.call('openidC', 'joinRoom', { code });
    const full = await env.call('openidD', 'joinRoom', { code });
    expect(full.ok).toBe(true);
    expect(full.room.members).toHaveLength(4);
    expect((await env.call('openidE', 'joinRoom', { code })).error).toBe('ROOM_FULL');

    // D 离开 → 席位压缩回 3 人，可再加入
    await env.call('openidD', 'leaveRoom', { code });
    const a1 = (await env.call('openidA', 'sync', { code })).room;
    expect(a1.members.map((m: any) => m.pid)).toEqual(['p1', 'p2', 'p3']);
    expect((await env.call('openidE', 'joinRoom', { code })).ok).toBe(true);

    // 房主 A 离开 → 房主转移给下一位（B），B 成为房主且默认已就绪
    await env.call('openidA', 'leaveRoom', { code });
    expect((await env.call('openidA', 'myRoom')).room).toBeNull();
    const b1 = (await env.call('openidB', 'sync', { code })).room;
    expect(b1.isHost).toBe(true);
    expect(b1.members.map((m: any) => m.pid)).toEqual(['p1', 'p2', 'p3']);
    expect(b1.members[0]).toMatchObject({ isHost: true, isSelf: true, nickname: '阿珍' });

    // 其余人也离开，只剩房主 B，然后 B 离开 → 房间删除（再 join 得到 ROOM_NOT_FOUND）
    const c = b1.members.find((m: any) => m.nickname === '大壮');
    expect(c).toBeTruthy();
    await env.call('openidC', 'leaveRoom', { code });
    await env.call('openidE', 'leaveRoom', { code });
    await env.call('openidB', 'leaveRoom', { code });
    expect((await env.call('openidB', 'myRoom')).room).toBeNull();
    expect((await env.call('openidC', 'joinRoom', { code })).error).toBe('ROOM_NOT_FOUND');
  });

  it('房间内添加/移除机器人：房主可与机器人开一局（单机版也可走云房间）', async () => {
    const env = makeEnv();
    const { room } = await env.call('openidA', 'createRoom', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 120 } });
    const code = room.code;
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('NEED_MORE_PLAYERS');
    const b1 = await env.call('openidA', 'addBot', { code, name: '小满' });
    expect(b1.ok).toBe(true);
    expect(b1.room.members).toHaveLength(2);
    expect(b1.room.members[1]).toMatchObject({ isBot: true, ready: true, nickname: '小满' });
    expect(b1.room.canStart).toBe(true);
    const b2 = await env.call('openidA', 'addBot', { code, name: '栗子' });
    expect(b2.room.members).toHaveLength(3);
    const b3 = await env.call('openidA', 'addBot', { code, name: '阿柚' });
    expect(b3.room.members).toHaveLength(4);
    // 满员后不能再加
    expect((await env.call('openidA', 'addBot', { code, name: '多余' })).error).toBe('ROOM_FULL');
    // 移除一个机器人
    const rm = await env.call('openidA', 'removeBot', { code, pid: 'p4' });
    expect(rm.ok).toBe(true);
    expect(rm.room.members).toHaveLength(3);
    expect(rm.room.members.map((m: any) => m.pid)).toEqual(['p1', 'p2', 'p3']);

    const st = await env.call('openidA', 'startRoom', { code });
    expect(st.ok).toBe(true);
    expect(st.room.status).toBe('playing');
    // 对局中不能再加/移除机器人或改配置
    expect((await env.call('openidA', 'addBot', { code, name: 'x' })).error).toBe('ROOM_STARTED');
    expect((await env.call('openidA', 'updateRoomConfig', { code, config: { targetPoints: 18 } })).error).toBe('ROOM_STARTED');

    // 只有 A 是真人：只要轮到 A 就按策略走，机器人回合由 tick 自动完成，直到终局
    for (let i = 0; i < 300; i++) {
      const d = await env.doc(code);
      if (d.status === 'ended') break;
      const pid = gemsCorePlugin.getTurnInfo(d.state as GemsState).activePlayerIds[0];
      if (pid === 'p1') {
        const action = gemsCorePlugin.pickBotAction(d.state as GemsState, 'p1') as GemsAction;
        const r = await env.call('openidA', 'move', { code, action });
        expect(r.ok).toBe(true);
        // move 之后 tick 应把机器人回合也推进掉，回到 A 或终局
        const d2 = await env.doc(code);
        if (d2.status === 'playing') {
          expect(gemsCorePlugin.getTurnInfo(d2.state as GemsState).activePlayerIds[0]).toBe('p1');
        }
      } else {
        // 机器人回合理论上已在 tick 内代打完；若仍停在机器人回合则 sync 再推一次
        const r = await env.call('openidA', 'sync', { code });
        expect(r.ok).toBe(true);
      }
    }
    const dEnd = await env.doc(code);
    expect(dEnd.status).toBe('ended');
    expect(dEnd.rankings).toHaveLength(3);
    // 再来一局：机器人保留且已准备，房主可直接再开
    const rm2 = await env.call('openidA', 'rematch', { code });
    expect(rm2.ok).toBe(true);
    expect(rm2.room.members).toHaveLength(3);
    expect(rm2.room.canStart).toBe(true);
  });

  it('乐观锁冲突自动重试：saveRoom 第一次返回失败时仍能成功落库', async () => {
    let clock = 1_700_000_100_000;
    let failsLeft = 1;
    const base = createMemoryStore();
    const flaky: RoomStore = {
      getRoom: (c) => base.getRoom(c),
      createRoom: (d) => base.createRoom(d),
      deleteRoom: (c) => base.deleteRoom(c),
      getUserRoom: (o) => base.getUserRoom(o),
      setUserRoom: (o, c) => base.setUserRoom(o, c),
      async saveRoom(doc, expected) {
        if (failsLeft > 0) {
          failsLeft -= 1;
          // 模拟并发写入：另一个请求抢先保存了新版本
          const cur = await base.getRoom(doc.code);
          if (cur) {
            const bumped = { ...cur, version: cur.version + 1, updatedAt: clock };
            await base.saveRoom(bumped as RoomDoc, cur.version);
          }
          return false;
        }
        return base.saveRoom(doc, expected);
      },
    };
    const engine = createRoomEngine({ store: flaky, now: () => clock, genCode: () => '654321' });
    const c = await engine.handle('createRoom', 'openidA', { gameId: 'gems_core' }, PROFILES.openidA);
    expect(c.ok).toBe(true);
    const r = await engine.handle('joinRoom', 'openidB', { code: '654321' }, PROFILES.openidB);
    expect(r.ok).toBe(true);
    expect(r.room.members).toHaveLength(2);
    expect((await base.getRoom('654321'))!.members).toHaveLength(2);
  });

  it('同一玩家重复建房/加入会先离开旧房间；myRoom 能找回当前房间', async () => {
    const env = makeEnv();
    const c1 = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code1 = c1.room.code;
    const c2 = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code2 = c2.room.code;
    expect(code2).not.toBe(code1);
    // 旧房间已解散（只有 A 一人）
    expect(await env.doc(code1)).toBeNull();
    const mine = await env.call('openidA', 'myRoom');
    expect(mine.ok).toBe(true);
    expect(mine.room.code).toBe(code2);

    // A 建房后 B 也建房再 join A 的房间 → B 的旧房间被清理，指针指向 A 的房间
    const cB = await env.call('openidB', 'createRoom', { gameId: 'gems_core' });
    const j = await env.call('openidB', 'joinRoom', { code: code2 });
    expect(j.ok).toBe(true);
    expect(await env.doc(cB.room.code)).toBeNull();
    const mineB = await env.call('openidB', 'myRoom');
    expect(mineB.room.code).toBe(code2);
    expect(mineB.room.selfPid).toBe('p2');
  });

  it('未知玩法 / 非成员操作 / 空房号等错误码', async () => {
    const env = makeEnv();
    expect((await env.call('openidA', 'createRoom', { gameId: 'nope' })).error).toBe('UNKNOWN_GAME');
    expect((await env.call('openidA', 'sync', { code: '123456' })).error).toBe('ROOM_NOT_FOUND');
    expect((await env.call('openidA', 'sync', { code: '' })).error).toBe('BAD_CODE');
    expect((await env.call('openidA', '', {})).error).toBe('UNKNOWN_ACTION');
    expect((await env.engine.handle('createRoom', '', { gameId: 'gems_core' })).error).toBe('NO_OPENID');
    const c = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    expect((await env.call('openidB', 'sync', { code: c.room.code })).error).toBe('NOT_IN_ROOM');
    expect((await env.call('openidB', 'leaveRoom', { code: c.room.code })).ok).toBe(true);
    expect((await env.call('openidA', 'removeBot', { code: c.room.code, pid: 'p2' })).error).toBe('BOT_NOT_FOUND');
  });
});

/* ========================================================================== *
 * S7 · 渲染器联机会话 & 词表补充测试
 * ========================================================================== */
import { GemsTheme } from '../../apps/minigame/src/games/gems/theme.ts';
import { OnlineGemsSession, ROOM_ERROR_KEYS, isEngineErrorCode } from '../../apps/minigame/src/games/gems/online.ts';

const REMOTE_KEYS = [
  'game.remote.title', 'game.remote.codeLabel', 'game.remote.copy', 'game.remote.share', 'game.remote.copied',
  'game.remote.copyFail', 'game.remote.shareTitle', 'game.remote.inviteCopied', 'game.remote.inviteNone',
  'game.remote.statusHost', 'game.remote.statusGuest', 'game.remote.hostHint', 'game.remote.memberHint',
  'game.remote.ready', 'game.remote.readyCancel', 'game.remote.readyDone', 'game.remote.unready', 'game.remote.offline',
  'game.remote.addBot', 'game.remote.seatEmpty', 'game.remote.waitReady', 'game.remote.againWait',
  'game.remote.turnWait', 'game.remote.turnOffline', 'game.remote.leaveTitle', 'game.remote.leaveBody',
  'game.remote.leaveBodyPlaying', 'game.remote.leaveStay',
];

describe('S7 联机文案与错误码映射', () => {
  it('两主题 S7 新增 40 条 game.remote.* 文案齐全、互不相同、插值正确', () => {
    const cat = new GemsTheme('cat_patisserie');
    const cls = new GemsTheme('classic_grid');
    expect(Object.keys(cat.data.ui).length).toBe(187);
    expect(Object.keys(cls.data.ui).length).toBe(187);
    expect(Object.keys(cat.data.ui).sort()).toEqual(Object.keys(cls.data.ui).sort());
    const remoteErrKeys = Object.keys(ROOM_ERROR_KEYS).map((c) => c).filter((c) => c.startsWith('ROOM') || c === 'BAD_CODE');
    // 所有映射目标 key 在两主题都存在
    const goals = Array.from(new Set(Object.values(ROOM_ERROR_KEYS)));
    for (const k of [...REMOTE_KEYS, ...goals]) {
      expect(cat.t(k), `cat ${k}`).not.toBe(k);
      expect(cls.t(k), `cls ${k}`).not.toBe(k);
    }
    expect(remoteErrKeys.length).toBeGreaterThanOrEqual(6);
    // 两主题口吻不同（店长 / 房主）
    expect(cat.t('game.remote.statusHost')).toBe('你是店长');
    expect(cls.t('game.remote.statusHost')).toBe('你是房主');
    expect(cat.t('game.remote.title')).not.toBe(cls.t('game.remote.title'));
    expect(cat.t('game.remote.ready')).not.toBe(cls.t('game.remote.readyCancel'));
    // 插值
    expect(cat.t('game.remote.copied', { code: '123456' })).toContain('123456');
    expect(cls.t('game.remote.shareTitle', { title: '璀璨宝石', code: '654321' })).toContain('654321');
    expect(cat.t('game.remote.turnWait', { player: '小满' })).toContain('小满');
    // 联机错误码：房间错误走 remote.err.*，内核错误走 game.err.<CODE>
    expect(isEngineErrorCode('INVALID_PICK_DUPLICATE')).toBe(true);
    expect(isEngineErrorCode('MUST_TAKE_THREE')).toBe(true);
    expect(isEngineErrorCode('NOT_YOUR_TURN')).toBe(false);
    expect(isEngineErrorCode('ROOM_NOT_FOUND')).toBe(false);
    expect(isEngineErrorCode('NETWORK')).toBe(false);
    expect(isEngineErrorCode('')).toBe(false);
    expect(cat.t(ROOM_ERROR_KEYS.ROOM_FULL)).not.toBe(cat.t(ROOM_ERROR_KEYS.ROOM_STARTED));
    expect(cls.t(ROOM_ERROR_KEYS.ROOM_FULL)).not.toBe(cat.t(ROOM_ERROR_KEYS.ROOM_FULL));
  });
});

describe('S7 OnlineGemsSession（客户端联机会话）', () => {
  function sampleRoom(over: any = {}) {
    const now = 1_800_000_000_000;
    return {
      code: '123456', gameId: 'gems_core', status: 'playing',
      config: { targetPoints: 15, turnTimeoutSeconds: 120 },
      members: [
        { pid: 'p1', nickname: '小刘', avatar: 'cat', seat: 0, isBot: false, isHost: true, ready: true, isSelf: true, online: true },
        { pid: 'p2', nickname: '阿珍', avatar: 'fox', seat: 1, isBot: false, isHost: false, ready: true, isSelf: false, online: true },
      ],
      selfPid: 'p1', isHost: true, canStart: false, minPlayers: 2, maxPlayers: 4,
      stateVersion: 3, seq: 5, serverNow: now, startedAt: now - 5000, endedAt: 0,
      turnStartedAt: now - 1000, turnDeadline: now + 119000,
      ended: false, rankings: null,
      view: {
        viewerId: 'p1', phase: 'TURN', config: { targetPoints: 15, turnTimeoutSeconds: 120 },
        players: [
          { id: 'p1', nickname: '小刘', avatar: 'cat' },
          { id: 'p2', nickname: '阿珍', avatar: 'fox' },
        ],
        currentSeat: 0, round: 1,
        tiers: [], bank: {}, decks: {}, patrons: [], events: [],
        self: {}, opponents: [],
      },
      events: [], actions: [{ type: 'TAKE_THREE', resources: [] }],
      configOptions: {},
      ...over,
    };
  }

  it('applyRoom 对齐服务端时钟；turnDeadlineLocal 随服务端偏移换算；isSelfTurn / validActions / players 正确', () => {
    const now = Date.now();
    const room = sampleRoom({ serverNow: now + 5000, turnDeadline: now + 5000 + 60000, startedAt: now + 5000 - 1000 });
    let updated = 0;
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: ['小满', '栗子', '阿柚'], room,
      call: async () => ({ ok: true, room }),
      onUpdate: () => { updated += 1; }, onError: () => {},
    });
    expect(s).toBeInstanceOf(OnlineGemsSession);
    expect(s.selfId).toBe('p1');
    expect(s.players.map((p: any) => p.id)).toEqual(['p1', 'p2']);
    expect(s.isSelfTurn()).toBe(true);
    expect(s.isBotTurn()).toBe(false);
    expect(s.validActions().length).toBe(1);
    expect(s.view.phase).toBe('TURN');
    // 服务端时间比本机快 5s → 剩余约 60s（而非 65s）
    const left = s.turnDeadlineLocal() - Date.now();
    expect(left).toBeGreaterThan(58000);
    expect(left).toBeLessThan(61000);
    expect(updated).toBe(0);
  });

  it('submit 合法操作 → 调 move 并应用返回房间；并发双点只发一次；房间错误/断网 → onError(code) 并保留原状态', async () => {
    const now = Date.now();
    const calls: any[] = [];
    const errors: string[] = [];
    let updates = 0;
    const flush = () => new Promise((r) => setTimeout(r, 0));
    const room = sampleRoom({ serverNow: now });
    const nextRoom = () =>
      sampleRoom({
        serverNow: now, seq: 6, stateVersion: 4, actions: [],
        view: { ...sampleRoom().view, currentSeat: 1 },
      });
    let nextRes: any = { ok: true, room: nextRoom() };
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room,
      call: async (action: string, payload: any) => { calls.push({ action, payload }); return nextRes; },
      onUpdate: () => { updates += 1; }, onError: (c: string) => { errors.push(c); },
    });
    // 合法操作：发 move（并发双点只发一次），应用新房间
    const r1 = s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    const r2 = s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(s.busy).toBe(true);
    await flush();
    expect(s.busy).toBe(false);
    expect(calls.length).toBe(1);
    expect(calls[0].action).toBe('move');
    expect(calls[0].payload.code).toBe('123456');
    expect(s.seq).toBe(6);
    expect(s.stateVersion).toBe(4);
    expect(s.isSelfTurn()).toBe(false);
    expect(updates).toBe(1);
    // 非我方回合：本地拦截，不发请求
    const skip = await s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    expect(skip.ok).toBe(false);
    expect((skip as any).errorCode).toBe('NOT_YOUR_TURN');
    expect(calls.length).toBe(1);
    // 回到我方回合（模拟 sync 新快照）→ 服务端返回业务错误：onError(NOT_YOUR_TURN)，状态保持
    s.applyRoom(sampleRoom({ serverNow: now, seq: 7, stateVersion: 5 }));
    nextRes = { ok: false, error: 'NOT_YOUR_TURN' };
    const fail = await s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    expect(fail.ok).toBe(true);
    await flush();
    expect(errors).toEqual(['NOT_YOUR_TURN']);
    expect(s.seq).toBe(7);
    expect(s.stateVersion).toBe(5);
    expect(updates).toBe(2);
    // 断网（call 返回 null）→ onError('NETWORK')
    nextRes = null;
    await s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    await flush();
    expect(errors[errors.length - 1]).toBe('NETWORK');
    // 已结算：本地拦截 GAME_OVER
    s.applyRoom(sampleRoom({ serverNow: now, status: 'ended', ended: true, actions: [] }));
    const over = await s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    expect(over.ok).toBe(false);
    expect((over as any).errorCode).toBe('GAME_OVER');
  });

  it('结算房间：ended=true、rankings 透出；无 view（等候页）时 hasView=false 且不是自己回合', () => {
    const now = Date.now();
    const ended = sampleRoom({
      serverNow: now, status: 'ended', ended: true, actions: [], seq: 9,
      rankings: [{ pid: 'p2', nickname: '阿珍', score: 15, rank: 1 }, { pid: 'p1', nickname: '小刘', score: 9, rank: 2 }],
      view: null,
    });
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room: ended,
      call: async () => null, onUpdate: () => {}, onError: () => {},
    });
    expect(s.ended).toBe(true);
    expect((s.rankings as any[])[0].nickname).toBe('阿珍');
    expect(s.isSelfTurn()).toBe(false);
    expect(s.hasView).toBe(false);
    expect(s.validActions()).toEqual([]);
  });
});

describe('S7 联机同步优化（轻量签名 / 事件增量 / 心跳节流 / 提交对账）', () => {
  /** 两真人（A 房主、B 加入并准备）开一局 gems_core，返回环境与房号 */
  async function startGems() {
    const env = makeEnv();
    const c = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = c.room.code;
    const j = await env.call('openidB', 'joinRoom', { code });
    expect(j.ok).toBe(true);
    await env.call('openidB', 'readyRoom', { code });
    const s = await env.call('openidA', 'startRoom', { code });
    expect(s.ok).toBe(true);
    return { env, code };
  }

  it('sync 带本地签名且界面无变化时只回极小的 unchanged 包（不回 room / view / events / chat）', async () => {
    const { env, code } = await startGems();
    const r1 = await env.call('openidA', 'sync', { code });
    expect(r1.ok).toBe(true);
    const sig = roomSig(r1.room);
    expect(sig).toBeTruthy();
    expect(sig).toBe(roomSig(r1.room));
    env.advance(2000);
    const r2 = await env.call('openidA', 'sync', { code, sig, sinceSeq: r1.room.seq });
    expect(r2).toEqual({ ok: true, unchanged: true, serverNow: env.now(), seq: r1.room.seq, stateVersion: r1.room.stateVersion });
    expect(r2.room).toBeUndefined();
    // 对局有推进（当前行动者走一步）→ 签名不一致，正常回 room（只含增量事件）
    const d0 = await env.doc(code);
    const pid0 = gemsCorePlugin.getTurnInfo(d0.state as GemsState).activePlayerIds[0];
    const who0 = pid0 === 'p1' ? 'openidA' : 'openidB';
    const act0 = gemsCorePlugin.pickBotAction(d0.state as GemsState, pid0) as GemsAction;
    expect((await env.call(who0, 'move', { code, action: act0 })).ok).toBe(true);
    env.advance(1000);
    const r3 = await env.call('openidA', 'sync', { code, sig, sinceSeq: r1.room.seq });
    expect(r3.ok).toBe(true);
    expect(r3.room).toBeTruthy();
    expect(roomSig(r3.room)).not.toBe(sig);
  });

  it('move / sync 支持事件增量（eventsDelta + eventsBaseSeq），客户端合并后与全量历史一致', async () => {
    const { env, code } = await startGems();
    const r1 = await env.call('openidA', 'sync', { code, sinceSeq: 0 });
    expect(r1.room.eventsDelta).toBe(true);
    expect(r1.room.eventsBaseSeq).toBe(0);
    // 当前行动者走一步（带 sinceSeq）
    const doc = await env.doc(code);
    const pid = gemsCorePlugin.getTurnInfo(doc.state as GemsState).activePlayerIds[0];
    const who = pid === 'p1' ? 'openidA' : 'openidB';
    const action = gemsCorePlugin.pickBotAction(doc.state as GemsState, pid) as GemsAction;
    const mv = await env.call(who, 'move', { code, action, sinceSeq: r1.room.seq });
    expect(mv.ok).toBe(true);
    expect(mv.room.eventsDelta).toBe(true);
    expect(mv.room.eventsBaseSeq).toBe(r1.room.seq);
    expect(mv.room.events.length).toBeGreaterThan(0);
    expect(mv.room.events.every((e: any) => e.seq > r1.room.seq)).toBe(true);
    // 增量合并后与全量下发完全一致
    const merged = mergeIncomingRoom(r1.room, mv.room);
    expect(merged.eventsDelta).toBe(false);
    const full = (await env.call(who, 'sync', { code })).room;
    expect(full.eventsDelta).toBeUndefined();
    expect(merged.events).toEqual(full.events);
    // 旧调用方式（不传 sinceSeq）仍回完整历史（首次进入 / 旧客户端兼容）
    expect(full.events.length).toBe(mv.room.events.length + r1.room.events.length);
  });

  it('心跳落库节流：4 秒内的 sync 不反复写库，超过 4 秒才落一次 lastSeenAt', async () => {
    const { env, code } = await startGems();
    const v0 = (await env.doc(code)).version;
    env.advance(2000);
    const a = await env.call('openidA', 'sync', { code });
    expect(a.ok).toBe(true);
    expect((await env.doc(code)).version).toBe(v0);
    env.advance(4000); // 距上次落库 6 秒 > 4 秒 → 落库
    await env.call('openidA', 'sync', { code });
    expect((await env.doc(code)).version).toBe(v0 + 1);
  });

  it('mergeIncomingRoom：增量事件按 seq 去重排序合并；非增量快照原样返回', () => {
    const prev = { events: [{ seq: 1 }, { seq: 2 }, { seq: 3 }], seq: 3 };
    const delta = { eventsDelta: true, eventsBaseSeq: 3, events: [{ seq: 4 }, { seq: 3 }], seq: 4 };
    const merged = mergeIncomingRoom(prev, delta);
    expect(merged.events.map((e: any) => e.seq)).toEqual([1, 2, 3, 4]);
    expect(merged.eventsDelta).toBe(false);
    expect(merged.eventsBaseSeq).toBe(0);
    const full = { events: [{ seq: 1 }], seq: 1 };
    expect(mergeIncomingRoom(prev, full)).toBe(full);
    // 增量基准早于本地最新事件（并发响应乱序）：保留基准前旧事件 + 去重合并增量
    const gap = { eventsDelta: true, eventsBaseSeq: 1, events: [{ seq: 2 }, { seq: 3 }, { seq: 4 }], seq: 4 };
    expect(mergeIncomingRoom(prev, gap).events.map((e: any) => e.seq)).toEqual([1, 2, 3, 4]);
  });

  function sessionRoom(over: any = {}) {
    const now = Date.now();
    return {
      code: '123456', gameId: 'gems_core', status: 'playing',
      config: { targetPoints: 15, turnTimeoutSeconds: 120 },
      members: [
        { pid: 'p1', nickname: '小刘', avatar: 'cat', seat: 0, isBot: false, isHost: true, ready: true, isSelf: true, online: true },
        { pid: 'p2', nickname: '阿珍', avatar: 'fox', seat: 1, isBot: false, isHost: false, ready: true, isSelf: false, online: true },
      ],
      selfPid: 'p1', isHost: true, canStart: false, minPlayers: 2, maxPlayers: 4,
      stateVersion: 3, seq: 5, serverNow: now, startedAt: now - 5000, endedAt: 0,
      turnStartedAt: now - 1000, turnDeadline: now + 119000,
      ended: false, rankings: null,
      view: {
        viewerId: 'p1', phase: 'TURN', config: { targetPoints: 15, turnTimeoutSeconds: 120 },
        players: [
          { id: 'p1', nickname: '小刘', avatar: 'cat' },
          { id: 'p2', nickname: '阿珍', avatar: 'fox' },
        ],
        currentSeat: 0, round: 1, tiers: [], bank: {}, decks: {}, patrons: [], events: [], self: {}, opponents: [],
      },
      events: [{ seq: 5, id: 'e5', createdAt: now, event: { type: 'X' } }],
      actions: [{ type: 'TAKE_THREE', resources: [] }],
      configOptions: {},
      ...over,
    };
  }

  const flush = () => new Promise<void>((r) => setTimeout(r, 0));

  it('OnlineSession：move 超时后自动对账，确认未生效才重发；重发成功不弹错误', async () => {
    const base = sessionRoom();
    const moved = sessionRoom({ stateVersion: 4, seq: 6, eventsDelta: true, eventsBaseSeq: 5, events: [{ seq: 6, id: 'e6', createdAt: Date.now(), event: { type: 'Y' } }] });
    const calls: string[] = [];
    let moveCount = 0;
    let updates = 0;
    const errors: string[] = [];
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room: base,
      call: async (action: string) => {
        calls.push(action);
        if (action === 'move') {
          moveCount += 1;
          return moveCount === 1 ? null : { ok: true, room: moved };
        }
        if (action === 'sync') return { ok: true, unchanged: true };
        return null;
      },
      onUpdate: () => { updates += 1; },
      onError: (c: string) => { errors.push(c); },
    });
    const r = s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    expect(r.ok).toBe(true);
    expect(s.busy).toBe(true);
    await flush();
    await flush();
    expect(calls).toEqual(['move', 'sync', 'move']);
    expect(errors).toEqual([]);
    expect(updates).toBe(1);
    expect(s.busy).toBe(false);
    // 增量事件合并进会话本地历史
    expect(s.events.map((e: any) => e.seq)).toEqual([5, 6]);
    expect(s.stateVersion).toBe(4);
  });

  it('OnlineSession：move 超时后对账发现状态已推进（动作已生效）→ 不重发、不报错，直接刷新', async () => {
    const base = sessionRoom();
    const advanced = sessionRoom({ stateVersion: 4, seq: 6, turnDeadline: Date.now() + 60000 });
    const calls: string[] = [];
    let updates = 0;
    const errors: string[] = [];
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room: base,
      call: async (action: string) => {
        calls.push(action);
        if (action === 'move') return null; // 回包丢了，但服务端已生效
        if (action === 'sync') return { ok: true, room: advanced };
        return null;
      },
      onUpdate: () => { updates += 1; },
      onError: (c: string) => { errors.push(c); },
    });
    s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    await flush();
    await flush();
    expect(calls).toEqual(['move', 'sync']);
    expect(errors).toEqual([]);
    expect(updates).toBe(1);
    expect(s.busy).toBe(false);
    expect(s.stateVersion).toBe(4);
  });

  it('OnlineSession：BUSY（服务端明确未落库）自动重试一次；对账确认没变化且仍轮到自己才重发', async () => {
    const base = sessionRoom();
    const moved = sessionRoom({ stateVersion: 4, seq: 6 });
    let moveCount = 0;
    let errors = 0;
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room: base,
      call: async (action: string) => {
        if (action === 'move') {
          moveCount += 1;
          return moveCount === 1 ? { ok: false, error: 'BUSY' } : { ok: true, room: moved };
        }
        return null;
      },
      onUpdate: () => {},
      onError: () => { errors += 1; },
    });
    s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    await flush();
    await flush();
    expect(moveCount).toBe(2);
    expect(errors).toBe(0);
    expect(s.busy).toBe(false);
  });

  it('房间修订号 roomRev：改房间配置 / 拉取房间都会递增，供客户端丢弃乱序到达的旧快照', async () => {
    const env = makeEnv();
    const c = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = c.room.code;
    expect(typeof c.room.roomRev).toBe('number');
    const rev0 = c.room.roomRev;
    const u = await env.call('openidA', 'updateRoomConfig', { code, config: { difficulty: 'hard' } });
    expect(u.ok).toBe(true);
    expect(u.room.config.difficulty).toBe('hard');
    expect(u.room.roomRev).toBeGreaterThan(rev0);
    const u2 = await env.call('openidA', 'updateRoomConfig', { code, config: { turnTimeoutSeconds: 300 } });
    expect(u2.ok).toBe(true);
    expect(u2.room.roomRev).toBeGreaterThan(u.room.roomRev);
    expect(u2.room.config.turnTimeoutSeconds).toBe(300);
    expect(u2.room.config.difficulty).toBe('hard');
    const sync = await env.call('openidA', 'sync', { code });
    expect(sync.ok).toBe(true);
    expect(sync.room.roomRev).toBeGreaterThanOrEqual(u2.room.roomRev);
  });

  it('OnlineSession：网络彻底断开（move 与对账 sync 都失败）才提示网络错误并释放锁', async () => {
    const base = sessionRoom();
    const errors: string[] = [];
    const s = new OnlineGemsSession({
      code: '123456', selfName: '我', botNames: [], room: base,
      call: async () => null,
      onUpdate: () => {},
      onError: (c: string) => { errors.push(c); },
    });
    s.submit({ type: 'TAKE_THREE', resources: [] } as any);
    await flush();
    await flush();
    expect(errors).toEqual(['NETWORK']);
    expect(s.busy).toBe(false);
  });
});

describe('S7 房间成员资料跟随全局「我的」资料（昵称/头像不再显示默认名）', () => {
  it('建房/加入用调用方资料；改名后 sync 与重新 joinRoom 都会刷新昵称头像（不新增座位）', async () => {
    const env = makeEnv();
    const c = await env.call('openidA', 'createRoom', { gameId: 'gems_core' });
    const code = c.room.code;
    expect(c.room.members[0]).toMatchObject({ nickname: '小刘', avatar: 'cat' });
    const j = await env.call('openidB', 'joinRoom', { code });
    expect(j.room.members[1]).toMatchObject({ nickname: '阿珍', avatar: 'fox' });

    // A 在「我的」里改成「小狮子」+ 狮子头像 → 下一次 sync 自动刷新房间里自己的昵称头像
    const s = await env.engine.handle('sync', 'openidA', { code }, { nickname: '小狮子', avatar: 'lion' });
    expect(s.ok).toBe(true);
    expect(s.room.members[0]).toMatchObject({ nickname: '小狮子', avatar: 'lion' });
    // B 同步时也能看到 A 的新昵称
    const b = await env.call('openidB', 'sync', { code });
    expect(b.room.members[0]).toMatchObject({ nickname: '小狮子', avatar: 'lion' });

    // B 改名后重新 joinRoom 同一房号 → 昵称头像也刷新，且不新增座位
    const b2 = await env.engine.handle('joinRoom', 'openidB', { code }, { nickname: '阿虎', avatar: 'tiger' });
    expect(b2.ok).toBe(true);
    expect(b2.room.members).toHaveLength(2);
    expect(b2.room.members[1]).toMatchObject({ nickname: '阿虎', avatar: 'tiger' });

    // 头像选回「昵称首字」（空串）也生效
    const s2 = await env.engine.handle('sync', 'openidA', { code }, { nickname: '小狮子', avatar: '' });
    expect(s2.room.members[0].avatar).toBe('');
  });
});
