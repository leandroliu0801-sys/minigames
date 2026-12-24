/**
 * grid_core 端到端冒烟脚本（npm run e2e:grid）：
 * 真正监听本地端口，通过 REST + WebSocket 验证第二款玩法从房间到结算的完整链路：
 *   1. 目录接口暴露 grid_core（默认主题 classic_grid，另支持 cat_patisserie 主题）与主题包资源
 *   2. 1 真人 + 机器人（2 / 3 / 4 人局）通过真实动作打完整局并结算，结算明细字段完整
 *   3. 两位真人各自装备不同主题（cat_patisserie / classic_grid），互不干扰
 *   4. 回合超时自动托管在 grid_core 下同样生效
 * 用法：npm run e2e:grid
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
import type { GridPlayerView } from '@boardgame/grid-core';
import { createServer, type BghServer } from '../apps/server/src/app';
import { config as serverConfig } from '../apps/server/src/config';

const PORT = 8798;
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

  async waitFor(cond: () => boolean, timeoutMs = 15000, label = 'condition'): Promise<void> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (cond()) return;
      await sleep(12);
    }
    throw new Error(`timeout waiting for ${label}`);
  }
}

async function guest(nickname: string): Promise<{ userId: string; token: string }> {
  const r = await api<{ userId: string; token: string }>('POST', '/api/auth/guest', { nickname });
  if (r.status !== 200) throw new Error('guest login failed');
  return r.data;
}

/** 从服务端下发的合法动作里挑一个「有进展」的动作（优先建造 / 买料 / 出价 / 发电） */
function pickAction(c: Client): { type: string; [k: string]: unknown } | null {
  const v = c.view;
  if (!v || v.ended) return null;
  const pv = v.playerView as GridPlayerView;
  if (!pv || pv.activePlayerId !== c.userId) return null;
  const acts = v.validActions ?? [];
  if (!acts.length) return null;
  const prefer = [
    'BUILD_CITY',
    'NOMINATE',
    'BID',
    'BUY_FUEL',
    'POWER_PLANTS',
    'DISCARD_PLANT',
    'DISCARD_FUEL',
    'END_BUILD',
    'END_BUY',
    'BID_PASS',
    'AUCTION_PASS',
  ];
  for (const t of prefer) {
    const hit = acts.find((a) => a.type === t);
    if (hit) return hit.action as { type: string; [k: string]: unknown };
  }
  return (acts[0].action as { type: string; [k: string]: unknown }) ?? null;
}

async function autoPlay(c: Client, label: string, timeoutMs = 90000): Promise<GameEndedPayload> {
  const t0 = Date.now();
  let lastVersion = -1;
  while (Date.now() - t0 < timeoutMs) {
    if (c.ended) return c.ended;
    const v = c.view;
    if (!v || v.ended) {
      await sleep(15);
      continue;
    }
    if (v.stateVersion === lastVersion) {
      await sleep(12);
      continue;
    }
    const action = pickAction(c);
    if (!action) {
      await sleep(12);
      continue;
    }
    lastVersion = v.stateVersion;
    c.send({
      type: 'game:action',
      stateVersion: v.stateVersion,
      actionId: `e2e-grid-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
    });
    await sleep(8);
  }
  throw new Error(`${label}: autoPlay timeout`);
}

async function createRoom(host: { token: string }, gameId = 'grid_core', config: Record<string, unknown> = {}) {
  const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId, config }, host.token);
  if (created.status !== 200) throw new Error('create room failed: ' + JSON.stringify(created.data));
  return created.data.roomCode;
}

async function main(): Promise<void> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgh-e2e-grid-'));
  const srv: BghServer = createServer({ dataDir, graceMs: 700, botDelayMs: 12, turnTimeoutOverrideMs: 0 });
  await srv.app.listen({ port: PORT, host: '127.0.0.1' });

  try {
    console.log('== 1. 目录与主题资源 ==');
    const games = await api<
      Array<{
        gameId: string;
        defaultThemeId: string;
        themes: Array<{ themeId: string; name: string; owned: boolean }>;
      }>
    >('GET', '/api/games');
    const grid = games.status === 200 ? games.data.find((x) => x.gameId === 'grid_core') : undefined;
    check('GET /api/games 暴露 grid_core（排在 gems_core 之后）', !!grid && games.data[0]?.gameId === 'gems_core');
    check('grid_core 默认主题为经典电网 classic_grid', grid?.defaultThemeId === 'classic_grid', grid?.defaultThemeId);
    check(
      'grid_core 拥有两个可用主题（classic_grid + cat_patisserie）',
      !!grid && grid.themes.some((t) => t.themeId === 'classic_grid') && grid.themes.some((t) => t.themeId === 'cat_patisserie'),
      grid?.themes.map((t) => t.themeId),
    );
    for (const themeId of ['classic_grid', 'cat_patisserie']) {
      const mf = await fetch(`${BASE}/api/themes/${themeId}/manifest?gameId=grid_core`);
      const json = (await mf.json().catch(() => null)) as {
        skinId?: string;
        gameId?: string;
        assets?: Record<string, unknown>;
        tokens?: { color?: { fuel?: unknown } };
      } | null;
      const bundle = await fetch(`${BASE}/api/themes/${themeId}/bundle?gameId=grid_core`);
      const bj = (await bundle.json().catch(() => null)) as { files?: Record<string, unknown> } | null;
      const files = Object.keys(bj?.files ?? {});
      check(
        `主题 ${themeId}：合成清单 + 内联矢量包可访问且含地图底图（仅 grid_core 资源）`,
        mf.status === 200 &&
          json?.skinId === themeId &&
          json?.gameId === 'grid_core' &&
          !!json?.tokens?.color?.fuel &&
          !!json?.assets?.boardMap &&
          bundle.status === 200 &&
          files.length > 10 &&
          files.every((k) => k.startsWith('assets/grid_core/')),
        { mf: mf.status, files: files.length },
      );
    }
    // ThemePack v3 主题全球化：两套主题都覆盖 gems_core / grid_core / habitat_core；不存在的主题才 404
    const gemsMf = await fetch(`${BASE}/api/themes/classic_grid/manifest?gameId=gems_core`);
    check('classic_grid 已覆盖 gems_core（合成清单 200）', gemsMf.status === 200, gemsMf.status);
    const noTheme = await fetch(`${BASE}/api/themes/no_such_theme/manifest?gameId=grid_core`);
    check('不存在的主题返回 404', noTheme.status === 404, noTheme.status);

    console.log('== 2. 2 / 3 / 4 人局：1 真人 + 机器人整局 ==');
    for (const n of [2, 3, 4]) {
      const a = await guest(`E2E-grid-${n}人`);
      const code = await createRoom(a, 'grid_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      for (let i = 1; i < n; i += 1) {
        ca.send({ type: 'room:add_bot' });
        await ca.waitFor(() => (ca.room?.members.length ?? 0) === i + 1, 5000, `bot ${i}`);
      }
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'view');
      const pv0 = ca.view!.playerView as GridPlayerView;
      check(`${n} 人局：视图为 grid_core 且区域数符合人数规则`, pv0.gameId === 'grid_core' && pv0.players.length === n && pv0.regionsInPlay.length >= 3, {
        regions: pv0.regionsInPlay.length,
      });
      const ended = await autoPlay(ca, `p${n}`);
      check(`${n} 人局：对局结束并产生 ${n} 人结算`, ended.rankings.length === n, ended.rankings.length);
      const detailsOk = ended.rankings.every((r) => {
        const d = r.details as Record<string, unknown>;
        return typeof d.cities === 'number' && typeof d.money === 'number' && typeof d.plantCount === 'number' && typeof d.seat === 'number';
      });
      check(`${n} 人局：结算明细含城市/现金/电厂/座位`, detailsOk);
      check(`${n} 人局：全程无被拒绝动作（真人动作均来自服务端合法动作）`, ca.errors.length === 0, ca.errors.slice(0, 4));
      ca.close();
    }

    console.log('== 3. 2 真人各自主题（cat_patisserie / classic_grid）互不干扰 ==');
    {
      const a = await guest('E2E-grid-甲');
      const b = await guest('E2E-grid-乙');
      const eqA = await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token);
      const eqB = await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token);
      check('两位玩家各自装备不同主题', eqA.status === 200 && eqB.status === 200, [eqA.status, eqB.status]);
      const code = await createRoom(a, 'grid_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      const cb = new Client(b.token, b.userId);
      await cb.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, '2 members');
      await cb.waitFor(() => !!cb.room, 5000, 'guest state');
      check(
        '各自只看到自己的生效主题（room:state 按人下发）',
        ca.room!.members.find((m) => m.userId === a.userId)?.skinId === 'cat_patisserie' &&
          ca.room!.members.find((m) => m.userId === b.userId)?.skinId === undefined &&
          cb.room!.members.find((m) => m.userId === b.userId)?.skinId === 'classic_grid',
      );
      cb.send({ type: 'room:ready', ready: true });
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === b.userId)?.ready === true, 5000, 'b ready');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'A view');
      await cb.waitFor(() => !!cb.view, 6000, 'B view');
      const [ea, eb] = await Promise.all([autoPlay(ca, 'A'), autoPlay(cb, 'B')]);
      check('双方看到同一局结算', ea.matchId === eb.matchId && ea.rankings.length === 2);
      const deltas = [ea.pointChanges[a.userId], ea.pointChanges[b.userId]].sort((x, y) => x - y);
      check('2 真人结算积分：第 1 名 +25、第 2 名 +10', deltas[0] === 10 && deltas[1] === 25, deltas);
      ca.close();
      cb.close();
    }

    console.log('== 4. 回合超时自动托管（grid_core） ==');
    srv.config.turnTimeoutOverrideMs = 350;
    serverConfig.turnTimeoutOverrideMs = 350;
    {
      const a = await guest('E2E-grid-挂机');
      const code = await createRoom(a, 'grid_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      ca.send({ type: 'room:add_bot' });
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, 'bot added');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'view');
      const isMyTurn = () => {
        const pv = ca.view?.playerView as GridPlayerView | undefined;
        return !!pv && pv.activePlayerId === a.userId;
      };
      await ca.waitFor(isMyTurn, 9000, 'human turn');
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === a.userId)?.auto === true, 9000, 'auto flag');
      check('超时后成员被标记为托管（auto=true）', ca.room!.members.find((m) => m.userId === a.userId)?.auto === true);
      const beforeVer = ca.view!.stateVersion;
      await ca.waitFor(() => ca.view!.stateVersion > beforeVer || !!ca.view!.ended, 8000, 'auto action applied');
      check('托管自动代打，对局继续推进', ca.view!.stateVersion > beforeVer || !!ca.view!.ended);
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
    console.error(`\n[e2e:grid] 失败：${failed} 项未通过`);
    process.exit(1);
  }
  console.log('\n[e2e:grid] 全部通过');
  process.exit(0);
}

main().catch((e) => {
  console.error('[e2e:grid] 异常：', e);
  process.exit(1);
});
