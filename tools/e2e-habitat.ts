/**
 * habitat_core 端到端冒烟脚本（npm run e2e:habitat）：
 * 真正监听本地端口，通过 REST + WebSocket 验证第三款玩法从房间到结算的完整链路：
 *   1. 目录接口暴露 habitat_core（默认主题 cat_patisserie，另支持 classic_grid 主题）与主题包资源
 *   2. 真人完整回合动作流：拿取 → 暂放 → 撤回 → 暂放 ×3 → 确认放置 → 结束回合
 *      （并验证待放片 pending 仅本人可见、暂放 staged 仅本人可见）
 *   3. 1 真人 + 机器人（2 / 3 / 4 人局）通过真实动作打完整局并结算，结算明细字段完整
 *   4. 两位真人各自装备不同主题（cat_patisserie / classic_grid），互不干扰
 *   5. 回合超时自动托管在 habitat_core 下同样生效
 * 用法：npm run e2e:habitat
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
import type { HabitatPlayerViewData } from '@boardgame/habitat-core';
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
  private seq = 0;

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

  /** 发送一个动作（stateVersion 取当前视图），返回发出时的版本号 */
  sendAction(action: { type: string; [k: string]: unknown }, label: string): number {
    const ver = this.view?.stateVersion ?? 0;
    this.seq += 1;
    this.send({
      type: 'game:action',
      stateVersion: ver,
      actionId: `e2e-hab-${label}-${this.seq}-${Date.now()}`,
      action,
    });
    return ver;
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

function pvOf(c: Client): HabitatPlayerViewData | null {
  const v = c.view;
  if (!v) return null;
  return v.playerView as HabitatPlayerViewData;
}

/** 从服务端下发的合法动作里挑一个「有进展」的动作（跳过 UNDO_TOKEN，避免来回撤回死循环） */
function pickAction(c: Client): { type: string; [k: string]: unknown } | null {
  const v = c.view;
  if (!v || v.ended) return null;
  const pv = v.playerView as HabitatPlayerViewData;
  if (!pv || pv.activePlayerId !== c.userId) return null;
  const acts = (v.validActions ?? []).filter((a) => a.type !== 'UNDO_TOKEN');
  if (!acts.length) return null;
  const prefer = ['CONFIRM_PLACEMENT', 'PLACE_TOKEN', 'TAKE_TOKENS', 'PLACE_CUBE', 'TAKE_CARD', 'END_TURN'];
  for (const t of prefer) {
    const hit = acts.find((a) => a.type === t);
    if (hit) return hit.action as { type: string; [k: string]: unknown };
  }
  return (acts[0].action as { type: string; [k: string]: unknown }) ?? null;
}

async function autoPlay(c: Client, label: string, timeoutMs = 150000): Promise<GameEndedPayload> {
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
    c.sendAction(action, label);
    await sleep(8);
  }
  throw new Error(`${label}: autoPlay timeout`);
}

async function createRoom(host: { token: string }, gameId = 'habitat_core', config: Record<string, unknown> = {}) {
  const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId, config }, host.token);
  if (created.status !== 200) throw new Error('create room failed: ' + JSON.stringify(created.data));
  return created.data.roomCode;
}

async function main(): Promise<void> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgh-e2e-habitat-'));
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
    const hab = games.status === 200 ? games.data.find((x) => x.gameId === 'habitat_core') : undefined;
    check(
      'GET /api/games 暴露 habitat_core（排在 gems_core、grid_core 之后）',
      !!hab && games.data[0]?.gameId === 'gems_core' && games.data.some((x) => x.gameId === 'grid_core'),
      games.status === 200 ? games.data.map((x) => x.gameId) : games.status,
    );
    check('habitat_core 默认主题为喵喵林间 cat_patisserie', hab?.defaultThemeId === 'cat_patisserie', hab?.defaultThemeId);
    check(
      'habitat_core 拥有两个可用主题（cat_patisserie + classic_grid）',
      !!hab && hab.themes.some((t) => t.themeId === 'cat_patisserie') && hab.themes.some((t) => t.themeId === 'classic_grid'),
      hab?.themes.map((t) => t.themeId),
    );
    for (const themeId of ['cat_patisserie', 'classic_grid']) {
      const mf = await fetch(`${BASE}/api/themes/${themeId}/manifest?gameId=habitat_core`);
      const json = (await mf.json().catch(() => null)) as {
        skinId?: string;
        gameId?: string;
        tagline?: string;
        preview?: { cover?: string };
        assets?: { habitat?: Record<string, unknown> };
        tokens?: { color?: { terrain?: Record<string, unknown>; player?: unknown[] } };
        vocabulary?: { ui?: Record<string, string>; terrains?: Record<string, unknown> };
      } | null;
      const bundle = await fetch(`${BASE}/api/themes/${themeId}/bundle?gameId=habitat_core`);
      const bj = (await bundle.json().catch(() => null)) as { files?: Record<string, unknown> } | null;
      const files = Object.keys(bj?.files ?? {});
      const h = json?.assets?.habitat ?? {};
      const hexMap = (h.terrainHexes ?? {}) as Record<string, string>;
      const paperMap = (h.paper ?? {}) as Record<string, string>;
      const hexRes = hexMap.terr_green ? await fetch(`${BASE}/themes/${themeId}/${hexMap.terr_green}`) : null;
      const laceRes = paperMap.laceTop ? await fetch(`${BASE}/themes/${themeId}/${paperMap.laceTop}`) : null;
      const coverRes = json?.preview?.cover ? await fetch(`${BASE}/themes/${themeId}/${json.preview.cover}`) : null;
      check(
        `主题 ${themeId}：合成清单 + 内联矢量包 + 静态位图资源（仅 habitat_core 资源）`,
        mf.status === 200 &&
          json?.skinId === themeId &&
          json?.gameId === 'habitat_core' &&
          Object.keys(json?.tokens?.color?.terrain ?? {}).length === 6 &&
          Array.isArray(json?.tokens?.color?.player) &&
          json.tokens.color.player.length === 4 &&
          Object.keys(hexMap).length === 6 &&
          Object.keys(hexMap).every((k) => hexMap[k].startsWith('assets/habitat_core/')) &&
          !!h.cellNodes &&
          !!h.cardArtPool &&
          !!h.paper &&
          !!json?.vocabulary?.ui &&
          Object.keys(json.vocabulary.ui).length >= 100 &&
          bundle.status === 200 &&
          files.length >= 5 &&
          files.every((k) => k.startsWith('assets/habitat_core/')) &&
          hexRes?.status === 200 &&
          laceRes?.status === 200 &&
          coverRes?.status === 200,
        { mf: mf.status, files: files.length, ui: Object.keys(json?.vocabulary?.ui ?? {}).length, hex: hexRes?.status, lace: laceRes?.status, cover: coverRes?.status },
      );
      if (themeId === 'classic_grid') {
        check(
          '经典主题为 habitat_core 单独提供标语与封面（pack.brand 覆盖主题级品牌）',
          json?.tagline === '采集地形、拼出栖息地、记录物种见闻' && json?.preview?.cover === 'preview/habitat-cover.svg',
          { tagline: json?.tagline, cover: json?.preview?.cover },
        );
      }
    }
    const themeList = await api<{
      themes: Array<{ themeId: string; gameTaglines?: Record<string, string>; gameCovers?: Record<string, string> }>;
    }>('GET', '/api/themes');
    const classicInfo = themeList.status === 200 ? themeList.data.themes.find((t) => t.themeId === 'classic_grid') : undefined;
    check(
      '主题目录 /api/themes：gameTaglines / gameCovers 按游戏下发（classic_grid 的 habitat_core 用专属品牌）',
      classicInfo?.gameTaglines?.habitat_core === '采集地形、拼出栖息地、记录物种见闻' &&
        classicInfo?.gameCovers?.habitat_core === '/themes/classic_grid/preview/habitat-cover.svg' &&
        classicInfo?.gameTaglines?.grid_core === '竞拍电厂、囤积燃料、点亮整张版图',
      { tagline: classicInfo?.gameTaglines?.habitat_core, cover: classicInfo?.gameCovers?.habitat_core },
    );
    const noTheme = await fetch(`${BASE}/api/themes/no_such_theme/manifest?gameId=habitat_core`);
    check('不存在的主题返回 404', noTheme.status === 404, noTheme.status);

    console.log('== 2. 真人完整回合动作流（拿取 → 暂放 → 撤回 → 暂放 ×3 → 确认 → 结束回合） ==');
    {
      const a = await guest('E2E-hab-动作流甲');
      const b = await guest('E2E-hab-动作流乙');
      const code = await createRoom(a, 'habitat_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      const cb = new Client(b.token, b.userId);
      await cb.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, '2 members');
      await cb.waitFor(() => !!cb.room, 5000, 'guest state');
      cb.send({ type: 'room:ready', ready: true });
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === b.userId)?.ready === true, 5000, 'b ready');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'view');
      await cb.waitFor(() => !!cb.view, 6000, 'B view');
      await ca.waitFor(() => {
        const pv = pvOf(ca);
        return !!pv && pv.activePlayerId === a.userId && pv.phase === 'TOKEN_TAKE';
      }, 8000, 'human TOKEN_TAKE');

      const v0 = ca.view!;
      const pv0 = pvOf(ca)!;
      const me0 = pv0.players.find((p) => p.id === a.userId)!;
      const rival0 = pv0.players.find((p) => p.id !== a.userId)!;
      check(
        '开局视图：phase=TOKEN_TAKE、5 篮满 3 枚、市场 5 张、待放片为空',
        pv0.you === a.userId &&
          pv0.phase === 'TOKEN_TAKE' &&
          Object.keys(pv0.zones).length === 5 &&
          Object.values(pv0.zones).every((z) => z.length === 3) &&
          pv0.market.length === 5 &&
          me0.pending.length === 0 &&
          me0.staged.length === 0,
        { zones: Object.keys(pv0.zones).length, market: pv0.market.length },
      );

      // 1) 拿取一篮
      const take = (v0.validActions ?? []).find((x) => x.type === 'TAKE_TOKENS');
      check('合法动作包含 TAKE_TOKENS', !!take);
      const taken = (take!.action as { zone: string; [k: string]: unknown }).zone;
      const expectTokens = pv0.zones[taken].slice();
      let ver = ca.sendAction(take!.action as { type: string; [k: string]: unknown }, 'take');
      await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver && pvOf(ca)?.phase === 'TOKEN_PLACE', 6000, 'TOKEN_PLACE');
      let pv = pvOf(ca)!;
      let me = pv.players.find((p) => p.id === a.userId)!;
      check(
        '拿取后：本人视图能看到待放片（pending 3 枚 = 该篮地形）',
        me.pending.length === 3 && JSON.stringify(me.pending) === JSON.stringify(expectTokens) && me.pendingCount === 3,
        { pending: me.pending, expect: expectTokens },
      );
      await cb.waitFor(() => (cb.view?.stateVersion ?? 0) >= (ca.view?.stateVersion ?? 0), 5000, 'B sees take');
      const fromB0 = pvOf(cb)!.players.find((p) => p.id === a.userId)!;
      check(
        '拿取后：对手客户端看不到我的 pending / staged（仅 pendingCount=3 汇总）',
        fromB0.pending.length === 0 && fromB0.staged.length === 0 && fromB0.pendingCount === 3,
        { pending: fromB0.pending, staged: fromB0.staged, pendingCount: fromB0.pendingCount },
      );

      // 2) 暂放一枚
      const place1 = (ca.view!.validActions ?? []).find((x) => x.type === 'PLACE_TOKEN')!;
      const placed1 = place1.action as { cell: string; terr: string; type: string };
      ver = ca.sendAction(placed1, 'place1');
      await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver, 6000, 'after place1');
      pv = pvOf(ca)!;
      me = pv.players.find((p) => p.id === a.userId)!;
      check(
        '暂放一枚后：pending 2 枚、staged 1 枚（格子与地形一致）、版图尚未落子',
        me.pending.length === 2 &&
          me.staged.length === 1 &&
          me.staged[0].cell === placed1.cell &&
          me.staged[0].terr === placed1.terr &&
          me.pendingCount === 3 &&
          (me.board[placed1.cell]?.height ?? 0) === 0,
        { pending: me.pending.length, staged: me.staged, cell: me.board[placed1.cell] },
      );
      await cb.waitFor(() => (cb.view?.stateVersion ?? 0) >= (ca.view?.stateVersion ?? 0), 5000, 'B sees stage');
      const fromB1 = pvOf(cb)!.players.find((p) => p.id === a.userId)!;
      check(
        '暂放后：对手客户端仍看不到 staged，pendingCount 仍为 3',
        fromB1.staged.length === 0 && fromB1.pending.length === 0 && fromB1.pendingCount === 3,
        { staged: fromB1.staged, pending: fromB1.pending, pendingCount: fromB1.pendingCount },
      );

      // 3) 撤回
      const undo = (ca.view!.validActions ?? []).find((x) => x.type === 'UNDO_TOKEN')!;
      ver = ca.sendAction(undo.action as { type: string; [k: string]: unknown }, 'undo');
      await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver, 6000, 'after undo');
      pv = pvOf(ca)!;
      me = pv.players.find((p) => p.id === a.userId)!;
      check(
        '撤回后：pending 恢复 3 枚、staged 清空',
        me.pending.length === 3 && me.staged.length === 0 && me.pendingCount === 3,
        { pending: me.pending, staged: me.staged },
      );

      // 4) 连续暂放 3 枚 → 确认放置
      for (let i = 0; i < 3; i += 1) {
        const pl = (ca.view!.validActions ?? []).find((x) => x.type === 'PLACE_TOKEN');
        if (!pl) throw new Error('no PLACE_TOKEN while staging #' + (i + 1));
        ver = ca.sendAction(pl.action as { type: string; [k: string]: unknown }, `place${i + 2}`);
        await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver, 6000, 'after place ' + (i + 1));
      }
      pv = pvOf(ca)!;
      me = pv.players.find((p) => p.id === a.userId)!;
      const actsAllStaged = (ca.view!.validActions ?? []).map((x) => x.type);
      check(
        '三枚全部暂放：pending 0、staged 3，合法动作出现 CONFIRM_PLACEMENT 且不再有 PLACE_TOKEN',
        me.pending.length === 0 && me.staged.length === 3 && actsAllStaged.includes('CONFIRM_PLACEMENT') && !actsAllStaged.includes('PLACE_TOKEN'),
        { pending: me.pending.length, staged: me.staged.length, acts: Array.from(new Set(actsAllStaged)) },
      );
      const stagedBefore = me.staged.slice();
      const confirm = (ca.view!.validActions ?? []).find((x) => x.type === 'CONFIRM_PLACEMENT')!;
      ver = ca.sendAction(confirm.action as { type: string; [k: string]: unknown }, 'confirm');
      await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver && pvOf(ca)?.phase === 'TURN_END', 6000, 'TURN_END');
      pv = pvOf(ca)!;
      me = pv.players.find((p) => p.id === a.userId)!;
      const landed = stagedBefore.every((st) => (me.board[st.cell]?.height ?? 0) >= 1 && me.board[st.cell]?.top !== null);
      check(
        '确认放置后：3 枚地形落入版图（staged 清空、格子高度 ≥1），阶段进入 TURN_END',
        me.staged.length === 0 && me.pendingCount === 0 && landed && pv.phase === 'TURN_END',
        { staged: me.staged, board: stagedBefore.map((s) => me.board[s.cell]) },
      );

      // 5) 结束回合 → 轮到机器人
      const endTurn = (ca.view!.validActions ?? []).find((x) => x.type === 'END_TURN')!;
      check('TURN_END 合法动作包含 END_TURN', !!endTurn);
      ver = ca.sendAction(endTurn.action as { type: string; [k: string]: unknown }, 'end');
      await ca.waitFor(() => (ca.view?.stateVersion ?? 0) > ver, 6000, 'after end turn');
      pv = pvOf(ca)!;
      check('结束回合后轮到对手行动（activePlayerId 变化）', pv.activePlayerId !== a.userId, pv.activePlayerId);
      check('动作流全程无被拒绝动作', ca.errors.length === 0 && cb.errors.length === 0, [...ca.errors, ...cb.errors].slice(0, 4));
      ca.close();
      cb.close();
    }

    console.log('== 3. 2 / 3 / 4 人局：1 真人 + 机器人整局 ==');
    for (const n of [2, 3, 4]) {
      const a = await guest(`E2E-hab-${n}人`);
      const code = await createRoom(a, 'habitat_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      for (let i = 1; i < n; i += 1) {
        ca.send({ type: 'room:add_bot' });
        await ca.waitFor(() => (ca.room?.members.length ?? 0) === i + 1, 5000, `bot ${i}`);
      }
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'view');
      const pv0 = pvOf(ca)!;
      check(`${n} 人局：视图为 habitat_core 且玩家数 / 起始设置符合人数规则`, pv0.you === a.userId && pv0.players.length === n && (pv0.boardSide === 'river' || pv0.boardSide === 'island'), {
        players: pv0.players.length,
        side: pv0.boardSide,
      });
      const ended = await autoPlay(ca, `p${n}`);
      check(`${n} 人局：对局结束并产生 ${n} 人结算`, ended.rankings.length === n, ended.rankings.length);
      const detailsOk = ended.rankings.every((r) => {
        const d = r.details as Record<string, unknown>;
        return (
          typeof d.tree === 'number' &&
          typeof d.mountain === 'number' &&
          typeof d.field === 'number' &&
          typeof d.building === 'number' &&
          typeof d.water === 'number' &&
          typeof d.animal === 'number' &&
          typeof d.cubes === 'number' &&
          r.score === (d.tree as number) + (d.mountain as number) + (d.field as number) + (d.building as number) + (d.water as number) + (d.animal as number)
        );
      });
      check(`${n} 人局：结算明细含 6 项得分 + 动物数，且总分 = 6 项之和`, detailsOk, ended.rankings.map((r) => r.details));
      check(`${n} 人局：全程无被拒绝动作（真人动作均来自服务端合法动作）`, ca.errors.length === 0, ca.errors.slice(0, 4));
      ca.close();
    }

    console.log('== 4. 2 真人各自主题（cat_patisserie / classic_grid）互不干扰 ==');
    {
      const a = await guest('E2E-hab-甲');
      const b = await guest('E2E-hab-乙');
      const eqA = await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token);
      const eqB = await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token);
      check('两位玩家各自装备不同主题', eqA.status === 200 && eqB.status === 200, [eqA.status, eqB.status]);
      const code = await createRoom(a, 'habitat_core', { turnTimeoutSeconds: 60 });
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

    console.log('== 5. 回合超时自动托管（habitat_core） ==');
    srv.config.turnTimeoutOverrideMs = 350;
    serverConfig.turnTimeoutOverrideMs = 350;
    {
      const a = await guest('E2E-hab-挂机');
      const code = await createRoom(a, 'habitat_core', { turnTimeoutSeconds: 60 });
      const ca = new Client(a.token, a.userId);
      await ca.connect(code);
      await ca.waitFor(() => ca.room?.members.length === 1, 5000, 'host state');
      ca.send({ type: 'room:add_bot' });
      await ca.waitFor(() => ca.room?.members.length === 2, 5000, 'bot added');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'view');
      const isMyTurn = () => {
        const pv = pvOf(ca);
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
    console.error(`\n[e2e:habitat] 失败：${failed} 项未通过`);
    process.exit(1);
  }
  console.log('\n[e2e:habitat] 全部通过');
  process.exit(0);
}

main().catch((e) => {
  console.error('[e2e:habitat] 异常：', e);
  process.exit(1);
});
