/**
 * 服务端端到端冒烟脚本（npm run e2e:server）：
 * 真正监听一个本地端口，通过 REST + WebSocket 走完 Phase 1 验收链路：
 *   1. 静态站点与主题资源可访问（构建产物存在时）
 *   2. 1 真人 + 1 机器人完整打完一局并结算
 *   3. 2 真人各用不同皮肤同房、断线重连无感恢复、打完结算积分
 *   4. 回合超时自动托管
 * 用法：npm run e2e:server
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import type {
  GameEndedPayload,
  GameViewPayload,
  RoomStatePayload,
  ServerEvent,
} from '@boardgame/shared';
import type { GemsPlayerView } from '@boardgame/gems-core';
import { createServer, type BghServer } from '../apps/server/src/app';
import { config as serverConfig } from '../apps/server/src/config';

const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
function check(name: string, ok: boolean, detail?: unknown): void {
  if (ok) console.log(`  PASS  ${name}`);
  else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail !== undefined ? ' -> ' + JSON.stringify(detail) : ''}`);
  }
}

async function api<T>(method: string, p: string, body?: unknown, token?: string): Promise<{ status: number; data: T }> {
  const res = await fetch(BASE + p, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data: data as T };
}

class Client {
  ws!: WebSocket;
  room: RoomStatePayload | null = null;
  view: GameViewPayload | null = null;
  ended: GameEndedPayload | null = null;
  errors: string[] = [];

  constructor(
    public token: string,
    public userId: string,
  ) {}

  connect(code: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error('ws open timeout')), 5000);
      ws.on('open', () => {
        clearTimeout(timer);
        ws.send(JSON.stringify({ type: 'room:join', roomCode: code, token: this.token }));
        resolve();
      });
      ws.on('error', reject);
      ws.on('message', (raw) => {
        const ev = JSON.parse(String(raw)) as ServerEvent;
        if (ev.type === 'room:state') this.room = ev;
        else if (ev.type === 'game:view') this.view = ev;
        else if (ev.type === 'game:ended') this.ended = ev;
        else if (ev.type === 'error') this.errors.push(ev.code);
        else if (ev.type === 'game:action_rejected') this.errors.push(ev.errorCode);
      });
    });
  }

  send(ev: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(ev));
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      /* ignore */
    }
  }

  async waitFor(cond: () => boolean, timeoutMs = 12000, label = 'condition'): Promise<void> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (cond()) return;
      await sleep(15);
    }
    throw new Error(`timeout waiting for ${label}`);
  }
}

async function guest(nickname: string): Promise<{ userId: string; token: string }> {
  const r = await api<{ userId: string; token: string }>('POST', '/api/auth/guest', { nickname });
  if (r.status !== 200) throw new Error('guest login failed');
  return r.data;
}

function pickAction(c: Client): { type: string; [k: string]: unknown } | null {
  const v = c.view;
  if (!v || v.ended) return null;
  const pv = v.playerView as GemsPlayerView;
  const me = pv.players.find((p) => p.id === c.userId);
  if (!me) return null;
  const cur = pv.players.find((p) => p.seat === pv.currentSeat);
  if (!cur || cur.id !== c.userId) return null;
  if (pv.phase === 'DISCARD_RESOURCES') {
    const resources: Record<string, number> = {};
    let left = pv.mustDiscard;
    for (const id of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'] as const) {
      if (left <= 0) break;
      const take = Math.min(me.resources[id] ?? 0, left);
      if (take > 0) {
        resources[id] = take;
        left -= take;
      }
    }
    return { type: 'DISCARD', resources };
  }
  if (pv.phase === 'CHOOSE_PATRON' && pv.eligiblePatronIds.length > 0) {
    return { type: 'CHOOSE_PATRON', patronId: pv.eligiblePatronIds[0] };
  }
  if (pv.phase !== 'MAIN_ACTION') return null;
  // 优先烘焙场上买得起的卡；否则取第一个可用动作（通常为 TAKE_*）
  const buy = v.validActions.find((a) => a.type === 'BUY_BOARD');
  if (buy) return buy.action as { type: string };
  const take = v.validActions.find((a) => a.type === 'TAKE_THREE' || a.type === 'TAKE_TWO');
  if (take) return take.action as { type: string };
  return (v.validActions[0]?.action as { type: string }) ?? null;
}

async function autoPlay(c: Client, label: string): Promise<GameEndedPayload> {
  const t0 = Date.now();
  let lastVersion = -1;
  while (Date.now() - t0 < 40000) {
    if (c.ended) return c.ended;
    const v = c.view;
    if (!v || v.stateVersion === lastVersion) {
      await sleep(20);
      continue;
    }
    const action = pickAction(c);
    if (!action) {
      await sleep(20);
      continue;
    }
    lastVersion = v.stateVersion;
    c.send({
      type: 'game:action',
      stateVersion: v.stateVersion,
      actionId: `e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
    });
    await sleep(15);
  }
  throw new Error(`${label}: autoPlay timeout`);
}

async function startRoom(srv: BghServer, host: { userId: string; token: string }, config?: Record<string, unknown>) {
  const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core', config: config ?? {} }, host.token);
  if (created.status !== 200) throw new Error('create room failed: ' + JSON.stringify(created.data));
  return created.data.roomCode;
}

async function main(): Promise<void> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgh-e2e-'));
  const srv = createServer({ dataDir, graceMs: 700, botDelayMs: 25, turnTimeoutOverrideMs: 0 });
  await srv.app.listen({ port: PORT, host: '127.0.0.1' });

  try {
    console.log('== 1. 静态资源与主题 ==');
    const index = await fetch(BASE + '/');
    const indexHtml = await index.text();
    check('GET / 返回 200（web 已构建）', index.status === 200 && indexHtml.includes('<div id="root">'), index.status);
    const mf = await fetch(BASE + '/themes/cat_patisserie/manifest.json');
    check('GET /themes/<themeId>/manifest.json 可访问', mf.status === 200);
    const cover = await fetch(BASE + '/themes/cat_patisserie/preview/cover.svg');
    check('主题预览图可访问', cover.status === 200);
    const games = await api<Array<{ gameId: string; defaultThemeId: string; themes: Array<{ themeId: string }> }>>('GET', '/api/games');
    check(
      'GET /api/games 返回 gems_core 与默认主题 cat_patisserie',
      games.status === 200 && games.data[0]?.gameId === 'gems_core' && games.data[0]?.defaultThemeId === 'cat_patisserie',
    );
    const themes = await api<{ themes: Array<{ themeId: string; games: string[] }> }>('GET', '/api/themes');
    check(
      'GET /api/themes 返回两个主题（cat_patisserie / classic_grid）',
      themes.status === 200 &&
        themes.data.themes.length === 2 &&
        themes.data.themes.some((t) => t.themeId === 'cat_patisserie') &&
        themes.data.themes.some((t) => t.themeId === 'classic_grid'),
      themes.data.themes?.map((t) => t.themeId),
    );

    console.log('== 2. 1 真人 + 1 机器人：完整打完一局并结算 ==');
    {
      const a = await guest('E2E-单人');
      const code = await startRoom(srv, a);
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host room state');
      ca.send({ type: 'room:add_bot' });
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, 'bot added');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 5000, 'game view');
      const ended = await autoPlay(ca, 'solo');
      check('对局结束并产生结算（rankings 2 人）', ended.rankings.length === 2);
      check('单人+机器人不计积分（真人数 < 2）', Object.values(ended.pointChanges).every((v) => v === 0), ended.pointChanges);
      check('结算后房间状态为 ended', ca.room?.roomInfo.status === 'ended');
      ca.close();
    }

    console.log('== 3. 2 真人不同主题：同房互不干扰、断线重连、结算积分 ==');
    {
      const a = await guest('E2E-阿明');
      const b = await guest('E2E-小红');
      const eqA = await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token);
      const eqB = await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token);
      check('两位玩家各自装备不同主题', eqA.status === 200 && eqB.status === 200);
      const code = await startRoom(srv, a);
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      let cb = new Client(b.token, b.userId);
      await cb.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, '2 members');
      await cb.waitFor(() => !!cb.room, 5000, 'guest state');
      check(
        '各自只看到自己的生效主题（room:state 按人下发；两主题均覆盖 gems_core，各自生效所装备主题）',
        ca.room!.members.find((m) => m.userId === a.userId)?.skinId === 'cat_patisserie' &&
          ca.room!.members.find((m) => m.userId === b.userId)?.skinId === undefined &&
          cb.room!.members.find((m) => m.userId === b.userId)?.skinId === 'classic_grid',
      );
      cb.send({ type: 'room:ready', ready: true });
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === b.userId)?.ready === true, 5000, 'b ready');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 5000, 'A view');
      await cb.waitFor(() => !!cb.view, 5000, 'B view');

      // 断线重连：B 断开连接，在宽限期内重连
      const verBefore = cb.view!.stateVersion;
      cb.close();
      await sleep(150);
      cb = new Client(b.token, b.userId);
      await cb.connect(code);
      await cb.waitFor(() => !!cb.view && cb.view.stateVersion >= verBefore && !!cb.room, 5000, 'B resync');
      check('B 断线重连后恢复房间状态与对局视图', !!cb.view && !!cb.room && cb.room.members.length === 2);

      const [ea, eb] = await Promise.all([autoPlay(ca, 'A'), autoPlay(cb, 'B')]);
      check('双方看到同一局结算', ea.matchId === eb.matchId && ea.rankings.length === 2);
      const deltas = [ea.pointChanges[a.userId], ea.pointChanges[b.userId]].sort((x, y) => x - y);
      check('2 真人结算积分：第 1 名 +25、第 2 名 +10', deltas[0] === 10 && deltas[1] === 25, deltas);
      const meA = await api<{ points: number }>('GET', '/api/auth/me', undefined, a.token);
      check('积分已写入个人资料', meA.data.points === ea.pointChanges[a.userId], meA.data);
      ca.close();
    cb.close();
    }

    // 阶段 4：复用同一服务实例（避免同端口反复 listen 触发连接重置），仅把回合超时改成极短值
    console.log('== 4. 回合超时自动托管 ==');
    srv.config.turnTimeoutOverrideMs = 350;
    serverConfig.turnTimeoutOverrideMs = 350;
    {
      const a = await guest('E2E-挂机');
      const code = await startRoom(srv, a, { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      ca.send({ type: 'room:add_bot' });
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, 'bot added');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 5000, 'view');
      const isMyTurn = () => {
        const pv = ca.view?.playerView as GemsPlayerView | undefined;
        if (!pv) return false;
        const cur = pv.players.find((p) => p.seat === pv.currentSeat);
        return !!cur && cur.id === a.userId;
      };
      await ca.waitFor(isMyTurn, 8000, 'human turn');
      // 不操作，等待托管生效
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === a.userId)?.auto === true, 8000, 'auto flag');
      check('超时后成员被标记为托管（auto=true）', ca.room!.members.find((m) => m.userId === a.userId)?.auto === true);
      const beforeVer = ca.view!.stateVersion;
      await ca.waitFor(() => ca.view!.stateVersion > beforeVer || ca.view!.ended, 6000, 'auto action applied');
      check('托管自动代打，对局继续推进', ca.view!.stateVersion > beforeVer || !!ca.view!.ended);
      // 关闭托管
      ca.send({ type: 'game:toggle_auto', enabled: false });
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === a.userId)?.auto === false, 5000, 'auto off');
      check('可手动取消托管', ca.room!.members.find((m) => m.userId === a.userId)?.auto === false);
      ca.close();
    }
  } finally {
    await srv.close();
    try {
      fs.rmSync(dataDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }

  if (failed > 0) {
    console.error(`\n[e2e:server] 失败：${failed} 项未通过`);
    process.exit(1);
  }
  console.log('\n[e2e:server] 全部通过');
  process.exit(0);
}

main().catch((e) => {
  console.error('[e2e:server] 异常：', e);
  process.exit(1);
});
