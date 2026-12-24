/**
 * island_core 端到端冒烟脚本（npm run e2e:island）：
 * 真正监听本地端口，通过 REST + WebSocket 验证第四款玩法从房间到结算的完整链路：
 *   1. 目录与主题资源：/api/games 暴露 island_core（默认主题 cat_patisserie，另支持 classic_grid），
 *      两主题合成清单 / 内联资源包 / 静态资源可访问；classic_grid 专属标语与封面；不存在的主题 404
 *   2. 双真人完整回合动作流（2 人变体 6 次选角）：
 *      选角 → 拓荒者取板块 → 市长取帮工/放帮工 → 建筑师建造 → 工匠生产/特权 →
 *      商人售卖 → 船长装船 / 仓储，并校验声望隐藏、甜品可见、hints.canAct 仅当前行动者
 *   3. 1 真人 + 机器人（2 / 3 / 4 人局）通过真实动作打完整局并结算，结算明细字段完整
 *   4. 两位真人各自装备不同主题（cat_patisserie / classic_grid），互不干扰
 *   5. 回合超时自动托管在 island_core 下同样生效
 * 用法：npm run e2e:island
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
import type { IslandPlayerView } from '@boardgame/island-core';
import { createServer, type BghServer } from '../apps/server/src/app';
import { config as serverConfig } from '../apps/server/src/config';

const PORT = 8797;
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
  rejections: Array<{ actionId: string; errorCode: string }> = [];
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
        else if (ev.type === 'game:action_rejected') {
          this.errors.push(ev.errorCode);
          this.rejections.push({ actionId: ev.actionId, errorCode: ev.errorCode });
        }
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
      actionId: `e2e-island-${label}-${this.seq}-${Date.now()}`,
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

function pvOf(c: Client): IslandPlayerView | null {
  const v = c.view;
  if (!v) return null;
  return v.playerView as IslandPlayerView;
}

type Act = { type: string; [k: string]: unknown };
type Desc = { type: string; action: Act; label?: string };

/** 当前客户端的合法动作（不是自己行动时返回空） */
function actsOf(c: Client): Desc[] {
  const v = c.view;
  if (!v || v.ended) return [];
  const pv = pvOf(c);
  if (!pv || pv.activePlayerId !== c.userId) return [];
  return (v.validActions ?? []) as unknown as Desc[];
}

/** 给合法动作打分：优先有进展的动作（建造 / 取货 / 卖货 / 装船 / 放帮工 / 拿板块） */
function scoreAction(d: Desc): number {
  const a = d.action;
  switch (a.type) {
    case 'SELECT_ROLE': {
      const order = ['role_mayor', 'role_builder', 'role_craftsman', 'role_settler', 'role_captain', 'role_trader', 'role_prospector'];
      const i = order.indexOf(String(a.role));
      return 100 - (i < 0 ? 9 : i);
    }
    case 'SETTLER_HACIENDA':
      return a.draw === true ? 92 : 80;
    case 'SETTLER_PICK':
      return a.tile ? 90 : 10;
    case 'MAYOR_TAKE':
      return a.take === true ? 90 : 15;
    case 'MAYOR_PLACE':
      return 90;
    case 'BUILDER_BUILD':
      return 95;
    case 'BUILDER_PASS':
      return 10;
    case 'CRAFTSMAN_EXTRA':
      return a.good ? 90 : 10;
    case 'TRADER_SELL':
      return a.good ? 90 : 10;
    case 'CAPTAIN_LOAD':
      return 95;
    case 'CAPTAIN_WHARF':
      return 85;
    case 'CAPTAIN_STORE':
      return 90;
    default:
      return 50;
  }
}

type RolePref = (pv: IslandPlayerView, roles: Desc[]) => Desc | undefined;

function pickAction(c: Client, rolePref?: RolePref): Act | null {
  const list = actsOf(c);
  if (!list.length) return null;
  const pv = pvOf(c)!;
  if (pv.phase === 'ROLE_SELECT') {
    const roles = list.filter((d) => d.type === 'SELECT_ROLE');
    if (!roles.length) return null;
    const chosen = rolePref ? rolePref(pv, roles) : undefined;
    return (chosen ?? roles[0]).action;
  }
  let best: Desc | null = null;
  let bestScore = -Infinity;
  for (const d of list) {
    const s = scoreAction(d);
    if (s > bestScore) {
      bestScore = s;
      best = d;
    }
  }
  return best ? best.action : null;
}

/** 按回合脚本依次选角（脚本用完后回退到首个合法角色） */
function makeRolePref(seq: Record<number, string[]>): RolePref {
  const used: Record<number, number> = {};
  return (pv, roles) => {
    const list = seq[pv.round];
    const idx = used[pv.round] ?? 0;
    if (!list || idx >= list.length) return roles[0];
    used[pv.round] = idx + 1;
    const want = list[idx];
    return roles.find((d) => d.action.role === want) ?? roles[0];
  };
}

/** 1 真人 + 机器人：自动代打直到结算 */
async function autoPlay(
  c: Client,
  label: string,
  timeoutMs = 180000,
  onView?: (pv: IslandPlayerView) => void,
): Promise<GameEndedPayload> {
  const t0 = Date.now();
  let seenVersion = -1;
  while (Date.now() - t0 < timeoutMs) {
    if (c.ended) return c.ended;
    const v = c.view;
    if (!v || v.ended) {
      await sleep(15);
      continue;
    }
    if (v.stateVersion === seenVersion) {
      await sleep(10);
      continue;
    }
    seenVersion = v.stateVersion;
    if (onView) onView(v.playerView as IslandPlayerView);
    const action = pickAction(c);
    if (!action) continue;
    c.sendAction(action, label);
    await sleep(6);
  }
  throw new Error(`${label}: autoPlay timeout; errors=${JSON.stringify(c.errors.slice(0, 6))}`);
}

/** 多真人按脚本驱动（每个客户端只看自己的视图，只在轮到自己时行动） */
async function runScripted(
  clients: Array<{ c: Client; label: string; rolePref?: RolePref }>,
  stop: () => boolean,
  timeoutMs: number,
  seen: Set<string>,
  onView?: (label: string, pv: IslandPlayerView) => void,
): Promise<void> {
  const t0 = Date.now();
  const seenVer = new Map<Client, number>();
  while (Date.now() - t0 < timeoutMs) {
    if (stop()) return;
    for (const { c, label, rolePref } of clients) {
      if (c.ended) continue;
      const v = c.view;
      if (!v || v.ended) continue;
      if (seenVer.get(c) === v.stateVersion) continue;
      seenVer.set(c, v.stateVersion);
      if (onView) onView(label, v.playerView as IslandPlayerView);
      const action = pickAction(c, rolePref);
      if (!action) continue;
      seen.add(action.type);
      c.sendAction(action, label);
    }
    await sleep(5);
  }
  const detail = clients.map(({ c, label }) => `${label}: ${c.errors.slice(0, 4).join('|')}`).join(' / ');
  throw new Error(`scripted flow timeout; seen=${[...seen].join(',')} errors=${detail}`);
}

async function createRoom(host: { token: string }, gameId = 'island_core', config: Record<string, unknown> = {}) {
  const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId, config }, host.token);
  if (created.status !== 200) throw new Error('create room failed: ' + JSON.stringify(created.data));
  return created.data.roomCode;
}

/** 玩家岛屿占用的格数（≤12）：种植园 + 矿场 */
function islandTilesOf(p: IslandPlayerView['players'][number]): number {
  const planted = Object.values(p.island.plantations).reduce((a, b) => a + (b || 0), 0);
  return planted + p.island.quarries;
}

async function main(): Promise<void> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgh-e2e-island-'));
  const srv: BghServer = createServer({ dataDir, graceMs: 700, botDelayMs: 12, turnTimeoutOverrideMs: 0 });
  await srv.app.listen({ port: PORT, host: '127.0.0.1' });

  try {
    console.log('== 1. 目录与主题资源 ==');
    const games = await api<
      Array<{
        gameId: string;
        minPlayers: number;
        maxPlayers: number;
        defaultThemeId: string;
        configOptions?: { turnTimeoutSeconds?: number[] };
        themes: Array<{ themeId: string; name: string; owned: boolean }>;
      }>
    >('GET', '/api/games');
    const isl = games.status === 200 ? games.data.find((x) => x.gameId === 'island_core') : undefined;
    check(
      'GET /api/games 暴露 island_core（排在 gems_core / grid_core / habitat_core 之后）',
      !!isl &&
        games.data[0]?.gameId === 'gems_core' &&
        games.data.some((x) => x.gameId === 'grid_core') &&
        games.data.some((x) => x.gameId === 'habitat_core'),
      games.status === 200 ? games.data.map((x) => x.gameId) : games.status,
    );
    check(
      'island_core 为 2–4 人局、默认主题 cat_patisserie',
      isl?.minPlayers === 2 && isl?.maxPlayers === 4 && isl?.defaultThemeId === 'cat_patisserie',
      { min: isl?.minPlayers, max: isl?.maxPlayers, def: isl?.defaultThemeId },
    );
    check(
      'island_core 拥有两个可用主题（cat_patisserie + classic_grid）且可选超时 60/120/180/300 秒',
      !!isl &&
        isl.themes.some((t) => t.themeId === 'cat_patisserie') &&
        isl.themes.some((t) => t.themeId === 'classic_grid') &&
        JSON.stringify(isl.configOptions?.turnTimeoutSeconds) === JSON.stringify([60, 120, 180, 300]),
      { themes: isl?.themes.map((t) => t.themeId), opts: isl?.configOptions },
    );
    for (const themeId of ['cat_patisserie', 'classic_grid']) {
      const mf = await fetch(`${BASE}/api/themes/${themeId}/manifest?gameId=island_core`);
      const json = (await mf.json().catch(() => null)) as {
        skinId?: string;
        gameId?: string;
        tagline?: string;
        preview?: { cover?: string };
        vocabulary?: {
          gameTitle?: string;
          scoreUnit?: string;
          ui?: Record<string, string>;
          goods?: Record<string, unknown>;
          islandTiles?: Record<string, unknown>;
          buildings?: Record<string, unknown>;
          roles?: Record<string, unknown>;
        };
        logTemplates?: Record<string, string>;
        tokens?: { color?: { goods?: Record<string, unknown>; tiles?: Record<string, unknown>; player?: unknown } };
        assets?: {
          logo?: string;
          background?: string;
          goodsIcons?: Record<string, unknown>;
          tileIcons?: Record<string, unknown>;
          buildingIcons?: Record<string, unknown>;
          roleIcons?: Record<string, unknown>;
          ships?: Record<string, unknown>;
          misc?: Record<string, unknown>;
        };
      } | null;
      const bundle = await fetch(`${BASE}/api/themes/${themeId}/bundle?gameId=island_core`);
      const bj = (await bundle.json().catch(() => null)) as { files?: Record<string, unknown> } | null;
      const files = Object.keys(bj?.files ?? {});
      const a = json?.assets ?? {};
      const logoRes = await fetch(`${BASE}/themes/${themeId}/assets/island_core/logo.svg`);
      const coverPath = json?.preview?.cover ?? '';
      const ui = json?.vocabulary?.ui ?? {};
      const platformUiKeys = ['lobby.section', 'lobby.meta', 'room.waiting', 'game.exit.title', 'game.exit.body', 'game.exit.leave', 'game.rules.title', 'game.rules.body'];
      const gate7UiKeys = ['bldcat.production', 'bldcat.small_violet', 'bldcat.large_violet', 'game.endTag', 'game.endTriggered', 'game.endWarnCity', 'game.endWarnVp', 'game.endWarnColonists', 'game.oneSpaceHint', 'confirm.endTitle', 'confirm.endGo', 'confirm.endBack', 'goods.wharfLoaded', 'goods.wharfReady', 'goods.wharfIdle', 'goods.wharfUnstaffed', 'goods.wharfUsed', 'log.produceBlocked', 'game.exit.stay', 'game.exit.auto'];
      check(
        `主题 ${themeId}：合成清单 + 内联矢量包可访问（5 货物 / 6 板块 / 23 建筑 / 7 角色 / 20 日志模板 / 211 ui key，含平台与 Gate 7 修订 key）`,
        mf.status === 200 &&
          json?.skinId === themeId &&
          json?.gameId === 'island_core' &&
          Object.keys(json?.vocabulary?.goods ?? {}).length === 5 &&
          Object.keys(json?.vocabulary?.islandTiles ?? {}).length === 6 &&
          Object.keys(json?.vocabulary?.buildings ?? {}).length === 23 &&
          Object.keys(json?.vocabulary?.roles ?? {}).length === 7 &&
          Object.keys(ui).length === 211 &&
          ui['result.back'] === '返回大厅' &&
          ui['auto.return'] === '接管回来' &&
          platformUiKeys.every((k) => typeof ui[k] === 'string' && ui[k].length > 0 && ui[k] !== k) &&
          gate7UiKeys.every((k) => typeof ui[k] === 'string' && ui[k].length > 0 && ui[k] !== k) &&
          Object.keys(json?.logTemplates ?? {}).length === 20,
        {
          mf: mf.status,
          goods: Object.keys(json?.vocabulary?.goods ?? {}).length,
          tiles: Object.keys(json?.vocabulary?.islandTiles ?? {}).length,
          buildings: Object.keys(json?.vocabulary?.buildings ?? {}).length,
          roles: Object.keys(json?.vocabulary?.roles ?? {}).length,
          ui: Object.keys(json?.vocabulary?.ui ?? {}).length,
          logs: Object.keys(json?.logTemplates ?? {}).length,
        },
      );
      check(
        `主题 ${themeId}：主题 Token 含 5 货物色 / 6 板块色 / 4 玩家色，资源表完整（54 个 island_core 资源）`,
        Object.keys(json?.tokens?.color?.goods ?? {}).length === 5 &&
          Object.keys(json?.tokens?.color?.tiles ?? {}).length === 6 &&
          Array.isArray(json?.tokens?.color?.player) &&
          (json?.tokens?.color?.player as unknown[]).length === 4 &&
          a.logo === 'assets/island_core/logo.svg' &&
          a.background === 'assets/island_core/bg/table.svg' &&
          Object.keys(a.goodsIcons ?? {}).length === 5 &&
          Object.keys(a.tileIcons ?? {}).length === 6 &&
          Object.keys(a.buildingIcons ?? {}).length === 23 &&
          Object.keys(a.roleIcons ?? {}).length === 7 &&
          Object.keys(a.ships ?? {}).length === 3 &&
          Object.keys(a.misc ?? {}).length === 8 &&
          bundle.status === 200 &&
          files.length >= 50 &&
          files.every((k) => k.startsWith('assets/island_core/')) &&
          logoRes.status === 200 &&
          !!coverPath,
        {
          goods: Object.keys(json?.tokens?.color?.goods ?? {}).length,
          tiles: Object.keys(json?.tokens?.color?.tiles ?? {}).length,
          files: files.length,
          logo: logoRes.status,
          cover: coverPath,
        },
      );
      if (themeId === 'classic_grid') {
        check(
          '经典主题为 island_core 单独提供标语与封面（pack.brand 覆盖主题级品牌）',
          json?.tagline === '经营庄园、装船贸易、比拼声望' &&
            json?.preview?.cover === 'preview/island-cover.svg' &&
            json?.vocabulary?.gameTitle === '新大陆总督' &&
            json?.vocabulary?.scoreUnit === '声望',
          { tagline: json?.tagline, cover: json?.preview?.cover, title: json?.vocabulary?.gameTitle },
        );
      } else {
        check(
          '甜品主题 island_core 使用主题级文案（《喵喵庄园》/ 奶油星）',
          json?.vocabulary?.gameTitle === '喵喵庄园' && json?.vocabulary?.scoreUnit === '奶油星',
          { title: json?.vocabulary?.gameTitle, unit: json?.vocabulary?.scoreUnit },
        );
      }
    }
    const themeList = await api<{
      themes: Array<{ themeId: string; gameTitles?: Record<string, string>; gameTaglines?: Record<string, string>; gameCovers?: Record<string, string> }>;
    }>('GET', '/api/themes');
    const classicInfo = themeList.status === 200 ? themeList.data.themes.find((t) => t.themeId === 'classic_grid') : undefined;
    const catInfo = themeList.status === 200 ? themeList.data.themes.find((t) => t.themeId === 'cat_patisserie') : undefined;
    check(
      '主题目录 /api/themes：gameTitles / gameTaglines / gameCovers 按游戏下发 island_core',
      classicInfo?.gameTitles?.island_core === '新大陆总督' &&
        classicInfo?.gameTaglines?.island_core === '经营庄园、装船贸易、比拼声望' &&
        classicInfo?.gameCovers?.island_core === '/themes/classic_grid/preview/island-cover.svg' &&
        catInfo?.gameTitles?.island_core === '喵喵庄园',
      { classicTagline: classicInfo?.gameTaglines?.island_core, classicCover: classicInfo?.gameCovers?.island_core },
    );
    const noTheme = await fetch(`${BASE}/api/themes/no_such_theme/manifest?gameId=island_core`);
    check('不存在的主题返回 404', noTheme.status === 404, noTheme.status);

    console.log('== 2. 双真人完整回合动作流（选角→拓荒→市长→建造→工匠→商人→船长）==');
    {
      const a = await guest('E2E-island-动作甲');
      const b = await guest('E2E-island-动作乙');
      const code = await createRoom(a, 'island_core', { turnTimeoutSeconds: 60 });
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
      await ca.waitFor(() => !!ca.view, 6000, 'A view');
      await cb.waitFor(() => !!cb.view, 6000, 'B view');
      const pvA0 = pvOf(ca)!;
      const pvB0 = pvOf(cb)!;
      const meA = pvA0.players.find((p) => p.id === a.userId)!;
      const rivalA = pvA0.players.find((p) => p.id !== a.userId)!;
      const meB = pvB0.players.find((p) => p.id === b.userId)!;
      const rivalB = pvB0.players.find((p) => p.id !== b.userId)!;
      const rolesInPlay = Object.values(pvA0.roles).filter((r) => r.inPlay).length;
      check(
        '开局视图：ROLE_SELECT、2 人、每人配额 3 次选角、7 个角色在玩、1 块起始地、2 艘货船 [4,6]、声望池 65、帮工 40',
        pvA0.youId === a.userId &&
          pvA0.phase === 'ROLE_SELECT' &&
          pvA0.round === 1 &&
          pvA0.players.length === 2 &&
          pvA0.roleQuota === 3 &&
          rolesInPlay === 7 &&
          pvA0.ships.length === 2 &&
          pvA0.ships[0].capacity === 4 &&
          pvA0.ships[1].capacity === 6 &&
          pvA0.vpPool === 65 &&
          pvA0.colonistSupply === 40 &&
          meA.doubloons === 3 &&
          islandTilesOf(meA) === 1 &&
          Object.keys(pvA0.goodsSupply).length === 5 &&
          Object.keys(pvA0.buildingSupply).length === 23,
        { phase: pvA0.phase, quota: pvA0.roleQuota, rolesInPlay, doubloons: meA.doubloons, tiles: islandTilesOf(meA) },
      );
      check(
        '可见性：自己的声望可见、对手声望隐藏为 null；对手甜品公开可见（五类均为 0）',
        typeof meA.vp === 'number' && rivalA.vp === null && typeof meB.vp === 'number' && rivalB.vp === null &&
          Object.keys(rivalA.goods).length === 5 &&
          Object.keys(rivalB.goods).length === 5,
        { rivalVpA: rivalA.vp, rivalVpB: rivalB.vp },
      );
      check(
        '仅当前选角者可行动（A 先选，A canAct=true / B canAct=false 且 activePlayerId=A）',
        pvA0.hints.canAct === true &&
          pvB0.hints.canAct === false &&
          pvB0.activePlayerId === a.userId &&
          pvA0.hints.selectableRoles.length === 7,
        { aCanAct: pvA0.hints.canAct, bCanAct: pvB0.hints.canAct, bActive: pvB0.activePlayerId },
      );
      // 非法动作：选角阶段发建造跳过，应被拒绝（INVALID_ACTION）且状态版本不变
      const vBefore = ca.view!.stateVersion;
      ca.sendAction({ type: 'BUILDER_PASS' }, 'invalid');
      await ca.waitFor(() => ca.rejections.length === 1, 4000, 'invalid action rejected');
      await sleep(60);
      check(
        '非法动作被拒绝（INVALID_ACTION）且视图版本不变',
        ca.rejections[0]?.errorCode === 'INVALID_ACTION' && ca.view!.stateVersion === vBefore,
        ca.rejections[0],
      );
      ca.errors.length = 0;
      ca.rejections.length = 0;

      // 2 人变体每轮共 6 次选角（甲 3 次、乙 3 次，交替）
      const prefA = makeRolePref({ 1: ['role_settler', 'role_builder', 'role_trader'], 2: ['role_prospector'] });
      const prefB = makeRolePref({ 1: ['role_mayor', 'role_craftsman', 'role_captain'] });
      const NEED = [
        'SELECT_ROLE',
        'SETTLER_PICK',
        'MAYOR_TAKE',
        'MAYOR_PLACE',
        'BUILDER_BUILD',
        'CRAFTSMAN_EXTRA',
        'TRADER_SELL',
        'CAPTAIN_LOAD',
      ];
      const seen = new Set<string>();
      const violations: string[] = [];
      const watch = (_label: string, pv: IslandPlayerView) => {
        if (pv.players.length !== 2) violations.push(`players=${pv.players.length}`);
        for (const p of pv.players) {
          if (pv.phase !== 'GAME_OVER' && p.id !== pv.youId && p.vp !== null) {
            violations.push(`opponent vp leaked: ${p.id}=${p.vp}`);
          }
          if (islandTilesOf(p) > 12) violations.push(`island tiles > 12: ${islandTilesOf(p)}`);
          if (Object.keys(p.goods).length > 5) violations.push('goods kinds > 5');
        }
        const myTurn = pv.activePlayerId === pv.youId && pv.phase !== 'GAME_OVER';
        if (pv.hints.canAct !== myTurn) violations.push(`canAct mismatch: canAct=${pv.hints.canAct} turn=${myTurn} phase=${pv.phase}`);
      };
      await runScripted(
        [
          { c: ca, label: 'A', rolePref: prefA },
          { c: cb, label: 'B', rolePref: prefB },
        ],
        () => NEED.every((t) => seen.has(t)) || !!ca.ended || !!cb.ended,
        45000,
        seen,
        watch,
      );
      const missing = NEED.filter((t) => !seen.has(t));
      check(
        '动作流覆盖全部核心动作：选角 / 拿板块 / 取帮工 / 放帮工 / 建造 / 工匠特权 / 售卖 / 装船',
        missing.length === 0,
        { missing, seen: [...seen] },
      );
      check('全程无动作被拒绝（双方 errors 为空）', ca.errors.length === 0 && cb.errors.length === 0, {
        a: ca.errors.slice(0, 4),
        b: cb.errors.slice(0, 4),
      });
      check('全程视图不变量：对手声望不泄露、岛屿 ≤12 格、canAct 仅当前行动者为 true', violations.length === 0, violations.slice(0, 5));
      const pvAEnd = pvOf(ca)!;
      const pvBEnd = pvOf(cb)!;
      const sameState =
        !!ca.view &&
        !!cb.view &&
        pvAEnd.phase === pvBEnd.phase &&
        pvAEnd.round === pvBEnd.round &&
        pvAEnd.actionSeq === pvBEnd.actionSeq;
      check('双方视图阶段 / 回合 / 动作序号一致（同一局同步推进）', sameState, {
        a: [pvAEnd.phase, pvAEnd.round, pvAEnd.actionSeq],
        b: [pvBEnd.phase, pvBEnd.round, pvBEnd.actionSeq],
      });
      ca.close();
      cb.close();
    }

    console.log('== 3. 2 / 3 / 4 人局：1 真人 + 机器人整局 ==');
    for (const n of [2, 3, 4]) {
      const a = await guest(`E2E-island-${n}人`);
      const code = await createRoom(a, 'island_core', { turnTimeoutSeconds: 60 });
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
      const me0 = pv0.players.find((p) => p.id === a.userId)!;
      const expect = {
        quota: n === 2 ? 3 : 1,
        rolesInPlay: n === 3 ? 6 : 7,
        doubloons: n === 3 ? 2 : 3,
        startTiles: 1,
        vpPool: n === 2 ? 65 : n === 3 ? 75 : 100,
        colonistSupply: n === 2 ? 40 : n === 3 ? 55 : 75,
        ships: n === 2 ? [4, 6] : n === 3 ? [4, 5, 6] : [5, 6, 7],
        faceup: n === 2 ? 3 : n === 3 ? 4 : 5,
      };
      check(
        `${n} 人局：初始设置符合人数规则（配额 ${expect.quota}、角色 ${expect.rolesInPlay} 在玩、每人 1 块起始地、金币 ${expect.doubloons}、货船 [${expect.ships}]、声望池 ${expect.vpPool}、帮工 ${expect.colonistSupply}）`,
        pv0.phase === 'ROLE_SELECT' &&
          pv0.youId === a.userId &&
          pv0.players.length === n &&
          pv0.roleQuota === expect.quota &&
          Object.values(pv0.roles).filter((r) => r.inPlay).length === expect.rolesInPlay &&
          islandTilesOf(me0) === expect.startTiles &&
          me0.doubloons === expect.doubloons &&
          JSON.stringify(pv0.ships.map((s) => s.capacity)) === JSON.stringify(expect.ships) &&
          pv0.vpPool === expect.vpPool &&
          pv0.colonistSupply === expect.colonistSupply &&
          pv0.faceup.length === expect.faceup,
        {
          n,
          quota: pv0.roleQuota,
          roles: Object.values(pv0.roles).filter((r) => r.inPlay).length,
          tiles: islandTilesOf(me0),
          dbl: me0.doubloons,
          ships: pv0.ships.map((s) => s.capacity),
          vpPool: pv0.vpPool,
          colonists: pv0.colonistSupply,
          faceup: pv0.faceup.length,
        },
      );
      const violations: string[] = [];
      const ended = await autoPlay(ca, `p${n}`, 180000, (pv) => {
        for (const p of pv.players) {
          if (pv.phase !== 'GAME_OVER' && p.id !== pv.youId && p.vp !== null) violations.push(`vp leaked: ${p.id}`);
          if (islandTilesOf(p) > 12) violations.push(`island > 12: ${pv.phase}`);
          if (Object.keys(p.goods).length > 5) violations.push('goods kinds > 5');
        }
      });
      check(`${n} 人局：对局结束并产生 ${n} 人结算`, ended.gameId === 'island_core' && ended.rankings.length === n, {
        gameId: ended.gameId,
        rankings: ended.rankings.length,
      });
      const detailsKeys = ['vp', 'buildingVp', 'largeBonus', 'doubloons', 'goodsCount', 'tiebreak', 'islandFilled', 'buildings', 'colonists', 'citySpaces'];
      const detailsOk = ended.rankings.every((r) => {
        const d = r.details as Record<string, unknown>;
        return detailsKeys.every((k) => typeof d[k] === 'number') && Object.keys(d).length === detailsKeys.length;
      });
      const sortedByRank = ended.rankings.slice().sort((x, y) => x.rank - y.rank);
      const scoreOrderOk = sortedByRank.every((r, i) => i === 0 || sortedByRank[i - 1].score >= r.score);
      check(`${n} 人局：结算明细含 10 项（声望/建筑分/大建筑加分/金币/货物/加赛/岛格/建筑数/帮工/小镇格）且按名次降序`, detailsOk && scoreOrderOk && sortedByRank[0].rank === 1, {
        detailsOk,
        scoreOrderOk,
      });
      const deltas = Object.values(ended.pointChanges);
      check(
        `${n} 人局：单真人局不发积分（pointChanges 覆盖全体成员且全为 0）`,
        deltas.length === n && deltas.every((d) => d === 0),
        { deltas, totalRounds: ended.totalRounds },
      );
      check(`${n} 人局：全程无被拒绝动作`, ca.errors.length === 0, ca.errors.slice(0, 4));
      check(`${n} 人局：对局中对手声望始终隐藏、岛屿与货物不变量成立`, violations.length === 0, violations.slice(0, 4));
      ca.close();
    }

    console.log('== 4. 2 真人各自主题（cat_patisserie / classic_grid）互不干扰 ==');
    {
      const a = await guest('E2E-island-主题甲');
      const b = await guest('E2E-island-主题乙');
      const eqA = await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token);
      const eqB = await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token);
      check('两位玩家各自装备不同主题', eqA.status === 200 && eqB.status === 200, [eqA.status, eqB.status]);
      const code = await createRoom(a, 'island_core', { turnTimeoutSeconds: 60 });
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
        {
          a: ca.room!.members.map((m) => m.skinId),
          b: cb.room!.members.map((m) => m.skinId),
        },
      );
      cb.send({ type: 'room:ready', ready: true });
      await ca.waitFor(() => ca.room?.members.find((m) => m.userId === b.userId)?.ready === true, 5000, 'b ready');
      ca.send({ type: 'room:start' });
      await ca.waitFor(() => !!ca.view, 6000, 'A view');
      await cb.waitFor(() => !!cb.view, 6000, 'B view');
      const [ea, eb] = await Promise.all([autoPlay(ca, 'TA', 180000), autoPlay(cb, 'TB', 180000)]);
      check('双方看到同一局结算', ea.gameId === 'island_core' && ea.matchId === eb.matchId && ea.rankings.length === 2 && eb.rankings.length === 2, {
        a: ea.matchId,
        b: eb.matchId,
      });
      const deltas = [ea.pointChanges[a.userId], ea.pointChanges[b.userId]].sort((x, y) => x - y);
      check('2 真人结算积分：第 1 名 +25、第 2 名 +10', deltas[0] === 10 && deltas[1] === 25, deltas);
      check('双真人全程无被拒绝动作', ca.errors.length === 0 && cb.errors.length === 0, {
        a: ca.errors.slice(0, 4),
        b: cb.errors.slice(0, 4),
      });
      ca.close();
      cb.close();
    }

    console.log('== 5. 回合超时自动托管（island_core） ==');
    srv.config.turnTimeoutOverrideMs = 350;
    serverConfig.turnTimeoutOverrideMs = 350;
    {
      const a = await guest('E2E-island-挂机');
      const code = await createRoom(a, 'island_core', { turnTimeoutSeconds: 60 });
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
      check('托管自动代打，对局继续推进', ca.view!.stateVersion > beforeVer || !!ca.view!.ended, {
        before: beforeVer,
        after: ca.view!.stateVersion,
      });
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
    console.error(`\n[e2e:island] 失败：${failed} 项未通过`);
    process.exit(1);
  }
  console.log('\n[e2e:island] 全部通过');
  process.exit(0);
}

main().catch((e) => {
  console.error('[e2e:island] 异常：', e);
  process.exit(1);
});
