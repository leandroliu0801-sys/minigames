import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createServer, type BghServer } from '../src/app';
import type { GameEndedPayload, GameViewPayload, RoomStatePayload, ServerEvent } from '@boardgame/shared';

let srv: BghServer;
let baseUrl = '';
let wsUrl = '';
let tmpDir = '';

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgh-test-'));
  srv = createServer({ dataDir: tmpDir, graceMs: 800, botDelayMs: 5, turnTimeoutOverrideMs: 0 });
  await srv.app.listen({ port: 0, host: '127.0.0.1' });
  const addr = srv.app.server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws`;
});

afterEach(async () => {
  await srv.close();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
});

async function api<T>(method: string, url: string, body?: unknown, token?: string): Promise<{ status: number; data: T }> {
  const res = await fetch(baseUrl + url, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

async function guest(nickname?: string) {
  const { data } = await api<{ userId: string; token: string; nickname: string; loginName: string; points: number; equippedTheme: string }>(
    'POST',
    '/api/auth/guest',
    { nickname },
  );
  return data;
}

class TestClient {
  ws: WebSocket;
  events: ServerEvent[] = [];
  roomState: RoomStatePayload | null = null;
  view: GameViewPayload | null = null;
  ended: GameEndedPayload | null = null;
  errors: Array<{ code: string; actionId?: string }> = [];
  private waiters: Array<{ pred: (c: TestClient) => boolean; resolve: () => void }> = [];
  private actionSeq = 0;

  constructor(public userId: string, public token: string) {
    this.ws = new WebSocket(wsUrl);
    this.ws.on('message', (raw) => {
      const ev = JSON.parse(String(raw)) as ServerEvent;
      this.events.push(ev);
      if (ev.type === 'room:state') this.roomState = ev;
      else if (ev.type === 'game:view') this.view = ev;
      else if (ev.type === 'game:ended') this.ended = ev;
      else if (ev.type === 'error') this.errors.push({ code: ev.code });
      else if (ev.type === 'game:action_rejected') this.errors.push({ code: ev.errorCode, actionId: ev.actionId });
      this.flush();
    });
    this.waiters.forEach(() => undefined);
  }

  private flush() {
    const left: typeof this.waiters = [];
    for (const w of this.waiters) {
      if (w.pred(this)) w.resolve();
      else left.push(w);
    }
    this.waiters = left;
  }

  ready(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  waitFor(pred: (c: TestClient) => boolean, timeout = 15000): Promise<void> {
    if (pred(this)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('waitFor timeout')), timeout);
      this.waiters.push({
        pred,
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
      });
    });
  }

  send(ev: unknown) {
    this.ws.send(JSON.stringify(ev));
  }

  async join(roomCode: string) {
    await this.ready();
    this.send({ type: 'room:join', roomCode, token: this.token });
    await this.waitFor((c) => !!c.roomState && c.roomState.youId === this.userId);
  }

  nextActionId() {
    this.actionSeq += 1;
    return `${this.userId}-a${this.actionSeq}`;
  }

  submit(action: unknown) {
    if (!this.view) throw new Error('no view');
    this.send({ type: 'game:action', stateVersion: this.view.stateVersion, actionId: this.nextActionId(), action });
  }

  close() {
    this.ws.removeAllListeners();
    this.ws.close();
  }
}

function pickAction(view: GameViewPayload): unknown | null {
  const list = view.validActions;
  if (!list.length) return null;
  const pick =
    list.find((a) => a.type.startsWith('BUY_')) ??
    list.find((a) => a.type === 'TAKE_THREE') ??
    list.find((a) => a.type === 'TAKE_TWO') ??
    list[0];
  return pick.action;
}

/** 让客户端自动打完一局（按合法动作列表选择动作） */
async function autoPlay(client: TestClient, timeoutMs = 40000): Promise<GameEndedPayload> {
  const deadline = Date.now() + timeoutMs;
  let lastVersion = -1;
  while (Date.now() < deadline) {
    if (client.ended) return client.ended;
    const v = client.view;
    if (v && !v.ended && v.stateVersion !== lastVersion && v.validActions.length > 0 && v.turnInfo.activePlayerIds.includes(client.userId)) {
      lastVersion = v.stateVersion;
      const action = pickAction(v);
      if (action) client.submit(action);
    }
    await new Promise((r) => setTimeout(r, 8));
  }
  throw new Error('autoPlay timeout');
}

describe('服务端 REST', () => {
  it('游客登录、健康检查、玩法目录与主题目录', async () => {
    const health = await api<{ ok: boolean }>('GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.data.ok).toBe(true);

    const u = await guest('阿明');
    expect(u.userId).toMatch(/^u_/);
    expect(u.token).toBeTruthy();
    expect(u.nickname).toBe('阿明');

    const me = await api<{ userId: string; nickname: string }>('GET', '/api/auth/me', undefined, u.token);
    expect(me.data.userId).toBe(u.userId);

    // 玩法目录：每款游戏列出默认主题与支持它的主题
    const games = await api<
      Array<{
        gameId: string;
        defaultThemeId: string;
        themes: Array<{ themeId: string; name: string; owned: boolean }>;
      }>
    >('GET', '/api/games', undefined, u.token);
    const gems = games.data.find((g) => g.gameId === 'gems_core')!;
    expect(gems.defaultThemeId).toBe('cat_patisserie');
    expect(gems.themes.map((t) => t.themeId).sort()).toEqual(['cat_patisserie', 'classic_grid']);
    const grid = games.data.find((g) => g.gameId === 'grid_core')!;
    expect(grid.defaultThemeId).toBe('classic_grid');
    expect(grid.themes.map((t) => t.themeId).sort()).toEqual(['cat_patisserie', 'classic_grid']);
    // Gate 7：habitat_core 已注册进玩法目录（默认主题《喵喵林间》，两主题均支持）
    const habGame = games.data.find((g) => g.gameId === 'habitat_core')!;
    expect(habGame).toBeTruthy();
    expect(habGame.defaultThemeId).toBe('cat_patisserie');
    expect(habGame.themes.map((t) => t.themeId).sort()).toEqual(['cat_patisserie', 'classic_grid']);
    // Gate 7：island_core 已注册进玩法目录（默认主题《喵喵庄园》，两主题均支持）
    const islandGame = games.data.find((g) => g.gameId === 'island_core')!;
    expect(islandGame).toBeTruthy();
    expect(islandGame.defaultThemeId).toBe('cat_patisserie');
    expect(islandGame.themes.map((t) => t.themeId).sort()).toEqual(['cat_patisserie', 'classic_grid']);
    // S8：gizmos_core 已注册进玩法目录（默认主题《爆珠糖屋》，两主题均支持）
    const gizmosGame = games.data.find((g) => g.gameId === 'gizmos_core')!;
    expect(gizmosGame).toBeTruthy();
    expect(gizmosGame.defaultThemeId).toBe('cat_patisserie');
    expect(gizmosGame.themes.map((t) => t.themeId).sort()).toEqual(['cat_patisserie', 'classic_grid']);
    expect(games.data.map((g) => g.gameId)).toEqual(['gems_core', 'gizmos_core', 'grid_core', 'habitat_core', 'island_core']);

    // 主题目录：两个主题各覆盖全部 5 个玩法内核（主题全球化），默认主题排前
    const themes = await api<{
      themes: Array<{
        themeId: string;
        owned: boolean;
        equipped: boolean;
        games: string[];
        gameTitles: Record<string, string>;
        gameTaglines?: Record<string, string>;
        gameCovers?: Record<string, string>;
        preview: { cover: string; screenshots: string[] };
      }>;
    }>('GET', '/api/themes', undefined, u.token);
    expect(themes.data.themes).toHaveLength(2);
    expect(themes.data.themes.map((t) => t.themeId)).toEqual(['cat_patisserie', 'classic_grid']);
    expect(themes.data.themes.every((t) => t.owned)).toBe(true);
    expect([...themes.data.themes[0].games].sort()).toEqual(['gems_core', 'gizmos_core', 'grid_core', 'habitat_core', 'island_core']);
    expect(themes.data.themes[0].gameTitles.gems_core).toBeTruthy();
    expect(themes.data.themes[0].gameTitles.habitat_core).toBe('喵喵林间');
    expect(themes.data.themes[0].gameTitles.island_core).toBe('喵喵庄园');
    expect(themes.data.themes[0].gameTitles.gizmos_core).toBe('爆珠糖屋');
    expect([...themes.data.themes[1].games].sort()).toEqual(['gems_core', 'gizmos_core', 'grid_core', 'habitat_core', 'island_core']);
    expect(themes.data.themes[1].gameTitles.gems_core).toBeTruthy();
    expect(themes.data.themes[1].gameTitles.habitat_core).toBe('自然和弦');
    expect(themes.data.themes[1].gameTitles.island_core).toBe('波多黎各');
    expect(themes.data.themes[1].gameTitles.gizmos_core).toBe('爆珠发明');
    // pack.brand：经典主题为 habitat_core 单独提供标语与封面，其它玩法回退主题级品牌
    expect(themes.data.themes[1].gameTaglines?.habitat_core).toBe('采集地形、拼出栖息地、记录物种见闻');
    expect(themes.data.themes[1].gameTaglines?.grid_core).toBe('竞拍电厂、囤积燃料、点亮整张版图');
    expect(themes.data.themes[1].gameCovers?.habitat_core).toBe('/themes/classic_grid/preview/habitat-cover.jpg');
    expect(themes.data.themes[1].gameCovers?.grid_core).toBe('/themes/classic_grid/preview/grid-cover.jpg');
    const habCover = await fetch(baseUrl + themes.data.themes[1].gameCovers!.habitat_core);
    expect(habCover.status).toBe(200);
    expect(habCover.headers.get('content-type')).toContain('jpeg');
    // 主题静态资源可访问
    const cover = await fetch(baseUrl + themes.data.themes[0].preview.cover);
    expect(cover.status).toBe(200);
    expect(cover.headers.get('content-type')).toContain('jpeg');
    // habitat_core 位图水彩分件与预览 PNG 走静态 URL（bundle 只内联 SVG）
    const hex = await fetch(baseUrl + '/themes/classic_grid/assets/habitat_core/bitmaps/terrain/hexes/terr_blue.png');
    expect(hex.status).toBe(200);
    expect(hex.headers.get('content-type')).toContain('image/png');
    const habShot = themes.data.themes[1].preview.screenshots.find((s) => s.includes('habitat-screen-1'));
    expect(habShot).toBeTruthy();
    expect((await fetch(baseUrl + habShot!)).status).toBe(200);

    // 运行时合成清单：主题级 tokens/品牌 + 该游戏 pack（扩展色/词表/资产）
    const mf = await api<{
      skinId: string;
      gameId: string;
      vocabulary: { gameTitle: string };
      tokens: { color: { primary: string; fuel?: Record<string, unknown>; resource?: Record<string, unknown> } };
      assets: Record<string, unknown>;
    }>('GET', '/api/themes/classic_grid/manifest?gameId=grid_core', undefined, u.token);
    expect(mf.status).toBe(200);
    expect(mf.data.skinId).toBe('classic_grid');
    expect(mf.data.gameId).toBe('grid_core');
    expect(mf.data.tokens.color.primary).toBeTruthy();
    expect(mf.data.tokens.color.fuel).toBeTruthy();
    expect(mf.data.assets.boardMap).toBeTruthy();
    // habitat_core 合成清单：v3.1 扩展色与资产槽位经 composeThemeManifest 透传
    const hab = await api<{
      skinId: string;
      gameId: string;
      tagline: string;
      preview: { cover: string };
      vocabulary: { gameTitle: string; scoreUnit?: string };
      tokens: { color: { terrain?: Record<string, { main: string; soft: string }> } };
      assets: { habitat?: { boardHex?: string; cellNodes?: Record<string, unknown> } };
    }>('GET', '/api/themes/classic_grid/manifest?gameId=habitat_core', undefined, u.token);
    expect(hab.status).toBe(200);
    expect(hab.data.skinId).toBe('classic_grid');
    expect(hab.data.gameId).toBe('habitat_core');
    expect(hab.data.tagline).toBe('采集地形、拼出栖息地、记录物种见闻');
    expect(hab.data.preview.cover).toBe('preview/habitat-cover.jpg');
    expect(hab.data.vocabulary.gameTitle).toBe('自然和弦');
    expect(hab.data.vocabulary.scoreUnit).toBe('见闻');
    expect(hab.data.tokens.color.terrain?.terr_red?.main).toBeTruthy();
    expect(hab.data.assets.habitat?.boardHex).toBeTruthy();
    expect(Object.keys(hab.data.assets.habitat?.cellNodes ?? {})).toHaveLength(23);
    expect(Object.keys(hab.data.assets.habitat?.cellNodesIsland ?? {})).toHaveLength(25);
    // 不存在的主题 -> 404
    const unsupported = await api<{ code: string }>('GET', '/api/themes/nonexistent/manifest?gameId=gems_core', undefined, u.token);
    expect(unsupported.status).toBe(404);
    expect(unsupported.data.code).toBe('SKIN_NOT_FOUND');
    // 内联资源包只含该游戏目录下的 SVG
    const bundle = await api<{ skinId: string; files: Record<string, { text: string }> }>(
      'GET',
      '/api/themes/cat_patisserie/bundle?gameId=gems_core',
      undefined,
      u.token,
    );
    expect(bundle.status).toBe(200);
    expect(bundle.data.skinId).toBe('cat_patisserie');
    expect(Object.keys(bundle.data.files).length).toBeGreaterThan(0);
    expect(Object.keys(bundle.data.files).every((k) => k.startsWith('assets/gems_core/'))).toBe(true);
  });

  it('装备主题：免费主题可全局切换、不存在返回 SKIN_NOT_FOUND、未授权返回 UNAUTHORIZED', async () => {
    const u = await guest();
    const r1 = await api<{ equippedTheme: string }>('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, u.token);
    expect(r1.status).toBe(200);
    expect(r1.data.equippedTheme).toBe('classic_grid');
    const mine = await api<{ equippedTheme: string; themes: Array<{ themeId: string; equipped: boolean }> }>(
      'GET',
      '/api/themes/mine',
      undefined,
      u.token,
    );
    expect(mine.status).toBe(200);
    expect(mine.data.equippedTheme).toBe('classic_grid');
    expect(mine.data.themes.find((t) => t.themeId === 'classic_grid')?.equipped).toBe(true);
    // 切回默认主题
    const r1b = await api<{ equippedTheme: string }>('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, u.token);
    expect(r1b.data.equippedTheme).toBe('cat_patisserie');
    // 不存在的主题
    const r2 = await api<{ code: string }>('PUT', '/api/me/equipped-theme', { themeId: 'nope' }, u.token);
    expect(r2.status).toBe(404);
    expect(r2.data.code).toBe('SKIN_NOT_FOUND');
    // 未登录
    const r3 = await api<{ code: string }>('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' });
    expect(r3.status).toBe(401);
    expect(r3.data.code).toBe('UNAUTHORIZED');
    // 重复解锁免费主题幂等
    const un = await api<{ ok: boolean; equippedTheme: string }>('POST', '/api/themes/classic_grid/unlock', {}, u.token);
    expect(un.status).toBe(200);
    expect(un.data.ok).toBe(true);
  });

  it('主题全局优先：未主动装备主题时选 grid_core 仍是喵喵甜品屋，不自动切经典主题；主动换主题后三款桌游一起生效', async () => {
    const u = await guest('全局主题');
    // 新游客未主动装备过主题：直接返回全局默认主题（喵喵甜品屋），而不是空串
    expect(u.equippedTheme).toBe('cat_patisserie');
    const themes0 = await api<{ themes: Array<{ themeId: string; equipped: boolean }> }>('GET', '/api/themes', undefined, u.token);
    expect(themes0.data.themes.find((t) => t.themeId === 'cat_patisserie')?.equipped).toBe(true);
    expect(themes0.data.themes.find((t) => t.themeId === 'classic_grid')?.equipped).toBe(false);

    // 选《电力公司》(grid_core) 开房：仍用喵喵甜品屋（不因 grid 的 pack.isDefault 自动切到经典主题）
    const g1 = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'grid_core' }, u.token);
    expect(g1.status).toBe(200);
    const c1 = new TestClient(u.userId, u.token);
    await c1.join(g1.data.roomCode);
    await c1.waitFor((x) => x.roomState !== null);
    expect(c1.roomState!.members.find((m) => m.userId === u.userId)?.skinId).toBe('cat_patisserie');
    c1.close();

    // 只有用户在主题入口主动切换为经典主题后，grid_core 才用经典主题
    expect((await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, u.token)).data).toEqual({
      equippedTheme: 'classic_grid',
    });
    const g2 = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, u.token);
    expect(g2.status).toBe(200);
    const c2 = new TestClient(u.userId, u.token);
    await c2.join(g2.data.roomCode);
    await c2.waitFor((x) => x.roomState !== null);
    expect(c2.roomState!.members.find((m) => m.userId === u.userId)?.skinId).toBe('classic_grid');
    c2.close();
  });

  it('账号绑定与登录：绑定后换设备可用账号密码找回原账号（昵称/头像/积分保留）', async () => {
    const u = await guest('小狮子');
    expect(u.loginName).toBe('');
    const av = await api<{ avatar: string }>('PATCH', '/api/auth/me', { avatar: 'lion' }, u.token);
    expect(av.data.avatar).toBe('lion');
    // 未登录不可绑定
    const noAuth = await api<{ code: string }>('POST', '/api/auth/bind', { loginName: 'lion_king', password: 'secret123' });
    expect(noAuth.status).toBe(401);
    expect(noAuth.data.code).toBe('UNAUTHORIZED');
    // 账号名 / 密码不合法
    expect((await api('POST', '/api/auth/bind', { loginName: 'ab', password: 'secret123' }, u.token)).status).toBe(400);
    expect((await api('POST', '/api/auth/bind', { loginName: 'lion king', password: 'secret123' }, u.token)).status).toBe(400);
    expect((await api('POST', '/api/auth/bind', { loginName: 'lion_king', password: '12345' }, u.token)).status).toBe(400);
    expect((await api('POST', '/api/auth/bind', { loginName: 'lion_king', password: 'x'.repeat(33) }, u.token)).status).toBe(400);
    // 绑定成功
    const bound = await api<{ userId: string; loginName: string; avatar: string }>(
      'POST',
      '/api/auth/bind',
      { loginName: 'lion_king', password: 'secret123' },
      u.token,
    );
    expect(bound.status).toBe(200);
    expect(bound.data.userId).toBe(u.userId);
    expect(bound.data.loginName).toBe('lion_king');
    expect(bound.data.avatar).toBe('lion');
    // 已绑定不可重复绑定
    const again = await api<{ code: string }>('POST', '/api/auth/bind', { loginName: 'other_name', password: 'secret123' }, u.token);
    expect(again.status).toBe(409);
    expect(again.data.code).toBe('ALREADY_BOUND');
    // 账号名被占用（不区分大小写）
    const u2 = await guest('豆包');
    const taken = await api<{ code: string }>('POST', '/api/auth/bind', { loginName: 'LION_KING', password: 'secret123' }, u2.token);
    expect(taken.status).toBe(409);
    expect(taken.data.code).toBe('LOGIN_NAME_TAKEN');
    // 登录失败：密码错误 / 未注册 / 参数不合法
    const wrong = await api<{ code: string }>('POST', '/api/auth/login', { loginName: 'lion_king', password: 'wrongpass' });
    expect(wrong.status).toBe(401);
    expect(wrong.data.code).toBe('INVALID_CREDENTIALS');
    expect((await api('POST', '/api/auth/login', { loginName: 'nobody_here', password: 'secret123' })).status).toBe(401);
    expect((await api('POST', '/api/auth/login', { loginName: 'lion_king', password: '123' })).status).toBe(401);
    // 未绑定账号的昵称不能直接当账号登录
    expect((await api('POST', '/api/auth/login', { loginName: '豆包', password: 'secret123' })).status).toBe(401);
    // 登录成功：不区分大小写，返回原 userId 与原资料
    const login = await api<{ userId: string; token: string; nickname: string; avatar: string; loginName: string }>(
      'POST',
      '/api/auth/login',
      { loginName: 'Lion_King', password: 'secret123' },
    );
    expect(login.status).toBe(200);
    expect(login.data.userId).toBe(u.userId);
    expect(login.data.token).toBeTruthy();
    expect(login.data.nickname).toBe('小狮子');
    expect(login.data.avatar).toBe('lion');
    expect(login.data.loginName).toBe('lion_king');
    const me = await api<{ userId: string; avatar: string; loginName: string }>('GET', '/api/auth/me', undefined, login.data.token);
    expect(me.status).toBe(200);
    expect(me.data.userId).toBe(u.userId);
    expect(me.data.avatar).toBe('lion');
    expect(me.data.loginName).toBe('lion_king');
    // 游客登录响应同样带 loginName 字段
    const fresh = await api<{ loginName: string }>('POST', '/api/auth/guest', {});
    expect(fresh.data.loginName).toBe('');
  });

  it('创建房间与查询房间概况；未登录不可创建', async () => {
    const u = await guest('房主');
    const noAuth = await api<{ code: string }>('POST', '/api/rooms', { gameId: 'gems_core' });
    expect(noAuth.status).toBe(401);
    const created = await api<{ roomCode: string; room: { code: string; status: string; memberCount: number } }>('POST', '/api/rooms', { gameId: 'gems_core', config: { targetPoints: 99 } }, u.token);
    expect(created.status).toBe(200);
    expect(created.data.roomCode).toMatch(/^\d{6}$/);
    expect(created.data.room.status).toBe('waiting');
    const summary = await api<{ code: string; memberCount: number; maxPlayers: number }>('GET', `/api/rooms/${created.data.roomCode}`);
    expect(summary.data.memberCount).toBe(1);
    expect(summary.data.maxPlayers).toBe(4);
    const bad = await api<{ code: string }>('GET', '/api/rooms/000000');
    expect(bad.status).toBe(404);
    // 配置非法值回落默认
    const room = srv.rooms.getRoom(created.data.roomCode)!;
    expect(room.config).toEqual({ targetPoints: 15, turnTimeoutSeconds: 120, difficulty: 'normal' });
  });
});

describe('服务端实时对局（WS）', () => {
  it('1 真人 + 1 机器人：添加机器人、开始、完整打完一局并结算', async () => {
    const host = await guest('阿明');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, host.token);
    const code = created.data.roomCode;
    const c = new TestClient(host.userId, host.token);
    await c.join(code);

    // 只有 1 人时不能开始
    c.send({ type: 'room:start' });
    await c.waitFor((x) => x.errors.some((e) => e.code === 'ROOM_NOT_ENOUGH_PLAYERS'));

    c.send({ type: 'room:add_bot' });
    await c.waitFor((x) => !!x.roomState && x.roomState.members.length === 2);
    expect(c.roomState!.members[1].isBot).toBe(true);

    c.send({ type: 'room:start' });
    await c.waitFor((x) => x.roomState?.roomInfo.status === 'playing' && !!x.view);
    const v0 = c.view!;
    const pv = v0.playerView as { boardCards: unknown; deckCounts: Record<string, number>; players: unknown[] };
    expect(pv.players).toHaveLength(2);
    expect(pv.deckCounts).toEqual({ tier_1: 36, tier_2: 26, tier_3: 16 });
    expect(JSON.stringify(v0)).not.toContain('"decks"');

    const ended = await autoPlay(c, 60000);
    expect(ended.gameId).toBe('gems_core');
    expect(ended.rankings).toHaveLength(2);
    expect(ended.rankings[0].rank).toBe(1);
    // 只有 1 个真人：不结算积分
    expect(ended.pointChanges[host.userId]).toBe(0);
    expect(srv.store.listMatches()).toHaveLength(1);
    // 对局结束后再提交被拒
    c.send({ type: 'game:action', stateVersion: c.view!.stateVersion, actionId: 'late', action: { type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] } });
    await c.waitFor((x) => x.errors.some((e) => e.actionId === 'late'));
    // 个人统计：1 局、名次与积分变化入账
    const st = await api<{ matches: number; wins: number; recent: Array<{ gameId: string; rank: number; score: number; pointsDelta: number; playerCount: number }> }>(
      'GET',
      '/api/me/stats',
      undefined,
      host.token,
    );
    expect(st.status).toBe(200);
    expect(st.data.matches).toBe(1);
    expect(st.data.recent).toHaveLength(1);
    expect(st.data.recent[0].gameId).toBe('gems_core');
    expect(st.data.recent[0].playerCount).toBe(2);
    expect([1, 2]).toContain(st.data.recent[0].rank);
    expect(st.data.wins).toBe(st.data.recent[0].rank === 1 ? 1 : 0);
    c.close();
  }, 90000);

  it('2 真人各用不同主题：同一房间互不干扰、抽象视图一致、打完结算积分', async () => {
    const a = await guest('阿明');
    const b = await guest('小红');
    // A 装备喵喵甜品屋；B 装备经典电网（两主题均支持 gems_core，各自看到各自主题）
    expect((await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token)).status).toBe(200);
    expect((await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token)).status).toBe(200);

    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core', config: { targetPoints: 12, turnTimeoutSeconds: 60 } }, a.token);
    const code = created.data.roomCode;
    const ca = new TestClient(a.userId, a.token);
    await ca.join(code);
    const cb = new TestClient(b.userId, b.token);
    await cb.join(code);
    await ca.waitFor((x) => x.roomState!.members.length === 2);

    // 非房主未准备：不能开始
    ca.send({ type: 'room:start' });
    await ca.waitFor((x) => x.errors.some((e) => e.code === 'ROOM_NOT_ALL_READY'));
    cb.send({ type: 'room:ready', ready: true });
    await ca.waitFor((x) => x.roomState!.members.find((m) => m.userId === b.userId)?.ready === true);

    // 各自看到自己的生效主题：A 用 cat_patisserie，B 用 classic_grid（同房不同主题互不干扰）
    expect(ca.roomState!.members.find((m) => m.userId === a.userId)?.skinId).toBe('cat_patisserie');
    expect(ca.roomState!.members.find((m) => m.userId === b.userId)?.skinId).toBeUndefined();
    expect(cb.roomState!.members.find((m) => m.userId === b.userId)?.skinId).toBe('classic_grid');

    ca.send({ type: 'room:start' });
    await ca.waitFor((x) => !!x.view);
    await cb.waitFor((x) => !!x.view);

    // 同一 stateVersion 下两人的 PlayerView 除 viewerId 外完全一致（都是抽象 ID，与主题无关）
    await ca.waitFor((x) => x.view!.stateVersion === cb.view!.stateVersion);
    const strip = (v: unknown) => {
      const { viewerId: _viewerId, ...rest } = v as Record<string, unknown>;
      return JSON.stringify(rest);
    };
    expect(strip(ca.view!.playerView)).toBe(strip(cb.view!.playerView));
    // 视图里不含任何主题/文案字段
    expect(JSON.stringify(ca.view!.playerView)).not.toContain('cat_patisserie');
    expect(JSON.stringify(ca.view!.playerView)).not.toContain('classic_grid');

    const [ea, eb] = await Promise.all([autoPlay(ca, 90000), autoPlay(cb, 90000)]);
    expect(ea.matchId).toBe(eb.matchId);
    expect(ea.rankings).toHaveLength(2);
    // 2 个真人：第 1 名 +25、第 2 名 +10
    const total = ea.pointChanges[a.userId] + ea.pointChanges[b.userId];
    expect(total).toBe(35);
    expect([25, 10]).toContain(ea.pointChanges[a.userId]);
    expect([25, 10]).toContain(ea.pointChanges[b.userId]);
    const ua = srv.store.getUser(a.userId)!;
    const ub = srv.store.getUser(b.userId)!;
    expect(ua.points).toBe(ea.pointChanges[a.userId]);
    expect(ub.points).toBe(ea.pointChanges[b.userId]);

    // 房主再来一局：回到等待席
    ca.send({ type: 'room:restart' });
    await ca.waitFor((x) => x.roomState?.roomInfo.status === 'waiting');
    expect(ca.roomState!.members.find((m) => m.userId === b.userId)?.ready).toBe(false);
    ca.close();
    cb.close();
  }, 120000);

  it('聊天：系统消息 + 文本消息广播；房主可切换规则配置', async () => {
    const a = await guest('阿明');
    const b = await guest('小红');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, a.token);
    const code = created.data.roomCode;
    const ca = new TestClient(a.userId, a.token);
    await ca.join(code);
    const cb = new TestClient(b.userId, b.token);
    await cb.join(code);
    await ca.waitFor((x) => x.roomState!.members.length === 2);
    // 系统消息：memberJoined
    expect(ca.roomState!.chatHistory.some((m) => m.kind === 'system' && m.content === 'memberJoined')).toBe(true);
    // 文本消息
    cb.send({ type: 'chat:send', content: '大家好呀' });
    await ca.waitFor((x) => x.events.some((e) => e.type === 'chat:message' && e.message.kind === 'text'));
    const chatEv = ca.events.find((e) => e.type === 'chat:message' && e.message.kind === 'text') as Extract<ServerEvent, { type: 'chat:message' }>;
    expect(chatEv.message.content).toBe('大家好呀');
    expect(chatEv.message.senderId).toBe(b.userId);
    // 非房主不能改配置
    cb.send({ type: 'room:update_config', config: { targetPoints: 18 } });
    await cb.waitFor((x) => x.errors.some((e) => e.code === 'NOT_HOST'));
    // 房主改配置
    ca.send({ type: 'room:update_config', config: { targetPoints: 18, turnTimeoutSeconds: 180 } });
    await ca.waitFor((x) => (x.roomState?.roomInfo.config.targetPoints as number) === 18);
    expect(ca.roomState!.roomInfo.config.turnTimeoutSeconds).toBe(180);
    ca.close();
    cb.close();
  });

  it('改昵称与头像：PATCH /api/auth/me 同步到所在房间成员并广播，个人统计可读', async () => {
    const a = await guest('阿明');
    const b = await guest('阿明');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, a.token);
    const code = created.data.roomCode;
    const ca = new TestClient(a.userId, a.token);
    await ca.join(code);
    const cb = new TestClient(b.userId, b.token);
    await cb.join(code);
    await ca.waitFor((x) => x.roomState!.members.length === 2);
    const renamed = await api<{ nickname: string; avatar: string }>('PATCH', '/api/auth/me', { nickname: '阿明二号' }, b.token);
    expect(renamed.status).toBe(200);
    expect(renamed.data.nickname).toBe('阿明二号');
    expect(renamed.data.avatar).toBe('');
    await ca.waitFor((x) => x.roomState!.members.some((m) => m.userId === b.userId && m.nickname === '阿明二号'));
    // 换头像（手绘头像 id）：同步到房间成员
    const av = await api<{ nickname: string; avatar: string }>('PATCH', '/api/auth/me', { avatar: 'fox' }, b.token);
    expect(av.status).toBe(200);
    expect(av.data.avatar).toBe('fox');
    expect(av.data.nickname).toBe('阿明二号');
    await ca.waitFor((x) => x.roomState!.members.some((m) => m.userId === b.userId && m.avatar === 'fox'));
    // 旧 emoji 头像自动映射为新 id（兼容历史数据）
    const legacy = await api<{ avatar: string }>('PATCH', '/api/auth/me', { avatar: '🦊' }, b.token);
    expect(legacy.status).toBe(200);
    expect(legacy.data.avatar).toBe('fox');
    // 非法头像与空更新被拒；恢复首字
    expect((await api('PATCH', '/api/auth/me', { avatar: 'not-an-avatar' }, b.token)).status).not.toBe(200);
    expect((await api('PATCH', '/api/auth/me', { avatar: '🍕' }, b.token)).status).not.toBe(200);
    expect((await api('PATCH', '/api/auth/me', {}, b.token)).status).not.toBe(200);
    expect((await api('PATCH', '/api/auth/me', { nickname: '   ' }, b.token)).status).not.toBe(200);
    const reset = await api<{ avatar: string }>('PATCH', '/api/auth/me', { avatar: '' }, b.token);
    expect(reset.data.avatar).toBe('');
    // 个人统计：新用户为 0，未登录被拒
    const st = await api<{ matches: number; wins: number; recent: unknown[] }>('GET', '/api/me/stats', undefined, b.token);
    expect(st.status).toBe(200);
    expect(st.data).toEqual({ matches: 0, wins: 0, recent: [] });
    expect((await api('GET', '/api/me/stats')).status).toBe(401);
    ca.close();
    cb.close();
  });

  it('grid_core 房间：房主自选区域配置，开局后使用所选区域', async () => {
    const host = await guest('阿明');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'grid_core' }, host.token);
    const code = created.data.roomCode;
    const c = new TestClient(host.userId, host.token);
    await c.join(code);
    c.send({ type: 'room:update_config', config: { regionsMode: 'manual', regions: ['region_6', 'region_2', 'region_4'] } });
    await c.waitFor((x) => {
      const cfg = x.roomState?.roomInfo.config as { regionsMode?: string; regions?: string[] } | undefined;
      return cfg?.regionsMode === 'manual' && Array.isArray(cfg.regions) && cfg.regions.length === 3;
    });
    const cfgNow = c.roomState!.roomInfo.config as { regions: string[] };
    expect(cfgNow.regions).toEqual(['region_2', 'region_4', 'region_6']);
    c.send({ type: 'room:add_bot' });
    await c.waitFor((x) => !!x.roomState && x.roomState.members.length === 2);
    c.send({ type: 'room:start' });
    await c.waitFor((x) => x.roomState?.roomInfo.status === 'playing' && !!x.view);
    const pv = c.view!.playerView as { regionsInPlay: string[] };
    expect(pv.regionsInPlay).toEqual(['region_2', 'region_4', 'region_6']);
    c.close();
  });

  it('grid_core 房间：主题按玩家生效（喵喵甜品屋 / 经典电网），且装备主题跨玩法全局生效', async () => {
    const a = await guest('阿明');
    const b = await guest('小红');
    expect((await api('PUT', '/api/me/equipped-theme', { themeId: 'cat_patisserie' }, a.token)).status).toBe(200);
    expect((await api('PUT', '/api/me/equipped-theme', { themeId: 'classic_grid' }, b.token)).status).toBe(200);

    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'grid_core' }, a.token);
    const code = created.data.roomCode;
    const ca = new TestClient(a.userId, a.token);
    await ca.join(code);
    const cb = new TestClient(b.userId, b.token);
    await cb.join(code);
    await ca.waitFor((x) => x.roomState!.members.length === 2);
    expect(ca.roomState!.members.find((m) => m.userId === a.userId)?.skinId).toBe('cat_patisserie');
    expect(cb.roomState!.members.find((m) => m.userId === b.userId)?.skinId).toBe('classic_grid');

    // 同一玩家在 gems_core 房间：装备主题 classic_grid 同样支持 gems_core，全局生效
    const gemsRoom = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, b.token);
    const cb2 = new TestClient(b.userId, b.token);
    await cb2.join(gemsRoom.data.roomCode);
    await cb2.waitFor((x) => x.roomState?.youId === b.userId);
    expect(cb2.roomState!.members.find((m) => m.userId === b.userId)?.skinId).toBe('classic_grid');
    ca.close();
    cb.close();
    cb2.close();
  });

  it('断线重连：宽限期内重连补发全量状态、取消离线标记', async () => {
    const a = await guest('阿明');
    const b = await guest('小红');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, a.token);
    const code = created.data.roomCode;
    const ca = new TestClient(a.userId, a.token);
    await ca.join(code);
    const cb = new TestClient(b.userId, b.token);
    await cb.join(code);
    await cb.waitFor((x) => x.roomState!.members.length === 2);
    cb.send({ type: 'room:ready', ready: true });
    await ca.waitFor((x) => x.roomState!.members.find((m) => m.userId === b.userId)?.ready === true);
    ca.send({ type: 'room:start' });
    await ca.waitFor((x) => !!x.view);
    await cb.waitFor((x) => !!x.view);

    // B 断线（不发送任何动作）
    const versionBefore = cb.view!.stateVersion;
    const eventsBefore = cb.view!.recentEvents.length;
    cb.close();
    await ca.waitFor((x) => x.roomState!.members.find((m) => m.userId === b.userId)?.online === false);

    // B 在宽限期内重连
    await new Promise((r) => setTimeout(r, 150));
    const cb2 = new TestClient(b.userId, b.token);
    await cb2.join(code);
    await cb2.waitFor((x) => !!x.view);
    expect(cb2.view!.stateVersion).toBeGreaterThanOrEqual(versionBefore);
    expect(cb2.view!.recentEvents.length).toBeGreaterThanOrEqual(eventsBefore);
    expect(cb2.roomState!.members.find((m) => m.userId === b.userId)?.online).toBe(true);
    expect(cb2.roomState!.members.find((m) => m.userId === b.userId)?.auto).toBe(false);
    expect(cb2.roomState!.roomInfo.status).toBe('playing');
    ca.close();
    cb2.close();
  });

  it('超时自动托管：轮到真人超时后自动代打并继续推进', async () => {
    // 用短超时重建一个服务实例
    await srv.close();
    srv = createServer({ dataDir: tmpDir, graceMs: 500, botDelayMs: 5, turnTimeoutOverrideMs: 260 });
    await srv.app.listen({ port: 0, host: '127.0.0.1' });
    const addr = srv.app.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    wsUrl = `ws://127.0.0.1:${port}/ws`;

    const host = await guest('阿明');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, host.token);
    const c = new TestClient(host.userId, host.token);
    await c.join(created.data.roomCode);
    c.send({ type: 'room:add_bot' });
    await c.waitFor((x) => x.roomState!.members.length === 2);
    c.send({ type: 'room:start' });
    await c.waitFor((x) => !!x.view);
    const v0 = c.view!.stateVersion;
    // 不做任何操作，等待超时托管生效
    await c.waitFor((x) => x.roomState!.members.find((m) => m.userId === host.userId)?.auto === true, 8000);
    await c.waitFor((x) => x.view!.stateVersion > v0, 8000);
    expect(c.errors.filter((e) => e.actionId)).toHaveLength(0);
    // 玩家主动取消托管后回到在线
    c.send({ type: 'game:toggle_auto', enabled: false });
    await c.waitFor((x) => x.roomState!.members.find((m) => m.userId === host.userId)?.auto === false, 8000);
    c.close();
  }, 30000);

  it('动作校验：重复 actionId 与过期 stateVersion 被拒绝且不改变状态', async () => {
    const host = await guest('阿明');
    const created = await api<{ roomCode: string }>('POST', '/api/rooms', { gameId: 'gems_core' }, host.token);
    const c = new TestClient(host.userId, host.token);
    await c.join(created.data.roomCode);
    c.send({ type: 'room:add_bot' });
    await c.waitFor((x) => x.roomState!.members.length === 2);
    c.send({ type: 'room:start' });
    await c.waitFor((x) => !!x.view && x.view.validActions.length > 0 && x.view.turnInfo.activePlayerIds.includes(host.userId));
    const v = c.view!;
    const action = pickAction(v);
    const version = v.stateVersion;
    c.send({ type: 'game:action', stateVersion: version, actionId: 'same-id', action });
    await c.waitFor((x) => x.view!.stateVersion > version);
    // 重复 actionId
    c.send({ type: 'game:action', stateVersion: version + 1, actionId: 'same-id', action });
    await c.waitFor((x) => x.errors.some((e) => e.actionId === 'same-id'));
    // 过期版本
    c.send({ type: 'game:action', stateVersion: version, actionId: 'old-version', action });
    await c.waitFor((x) => x.errors.some((e) => e.actionId === 'old-version' && e.code === 'VERSION_CONFLICT'));
    c.close();
  });
});
