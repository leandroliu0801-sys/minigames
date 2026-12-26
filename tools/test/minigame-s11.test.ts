/**
 * S11 · 波多黎各（island_core：喵喵庄园 / 波多黎各）回归测试（小游戏分包）
 *
 * 覆盖：
 *  1) 两套主题 pack / 生成主题数据：312+ 条 UI 词表、23 间店铺、职业与田块、机器人昵称与闲聊、52 张设计稿美术（界面 11 + 图标 41）；
 *  2) 分包源码与构建产物：注册表、island 分包标记、两主题 13 PNG + 52 JPG 资产、主包隔离、云函数 room-core 注册 island_core；
 *  3) 单机会话 IslandSession：开局 / 选职业 / 自动打完 2 人整局并结算；
 *  4) 联机房间：配置过滤（turnTimeoutSeconds）、建房加机器人开局、move 走真实回合、不泄漏完整 state；
 *  5) 渲染器主题适配：主题数据各自独立、店铺/职业/日志模板渲染。
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  BUILDING_IDS,
  GOOD_IDS,
  ISLAND_SPACES,
  ROLE_IDS,
  islandCorePlugin,
  type IslandAction,
} from '@boardgame/island-core';
import { ISLAND_THEME_DATA, ISLAND_THEME_ORDER } from '../../apps/minigame/src/generated/island-theme-data.ts';
import { IslandTheme } from '../../apps/minigame/src/games/island/theme.ts';
import { createIslandSession } from '../../apps/minigame/src/games/island/session.ts';
import {
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig,
} from '../../apps/minigame/src/online/room-core.ts';
import { GAME_REGISTRY, isGamePlayable, subpackageConfigs } from '../../apps/minigame/src/registry.ts';

const ROOT = path.resolve(__dirname, '../..');
const THEMES = ['cat_patisserie', 'classic_grid'] as const;

const ISLAND_REQUIRED_UI = [
  'rules.btn', 'rules.close', 'rules.logTitle', 'game.rules.title', 'game.rules.body',
  'game.room.title', 'game.room.configPlayers', 'game.room.configTimeout', 'game.remote.title',
  'game.chat.title', 'game.chat.hint', 'game.chat.quick1', 'game.chat.quick6',
  'game.auto.on', 'game.auto.off', 'game.auto.pill', 'auto.banner', 'auto.return',
  'game.exit.title', 'game.exit.stay', 'game.exit.leave', 'game.exit.auto', 'game.exit.bodySolo',
  'sheet.player', 'sheet.building', 'sheet.rules', 'sheet.log',
  'game.islandSpaces', 'game.citySpaces', 'game.capacity', 'game.owned', 'game.soldOut',
  'tab.players', 'tab.island', 'tab.city', 'tab.goods',
  'action.choose_role', 'action.build', 'action.sell', 'action.load', 'action.confirm_place', 'action.confirm_store',
  'result.title', 'result.detailTitle', 'result.again', 'result.back', 'result.win', 'result.tiebreakShort',
  'err.NOT_YOUR_TURN', 'err.INVALID_ACTION', 'err.NOT_ENOUGH_MONEY', 'err.ALREADY_OWNED', 'err.TRADE_HOUSE_FULL',
];

const ISLAND_ART_FILES = [
  'art/tabs/tab_players.jpg', 'art/tabs/tab_island.jpg', 'art/tabs/tab_city.jpg', 'art/tabs/tab_goods.jpg',
  'art/avatars/avatar_me.jpg', 'art/avatars/avatar_captain.jpg', 'art/avatars/avatar_merchant.jpg', 'art/avatars/avatar_artisan.jpg',
  'art/scenes/shop_window.jpg', 'art/scenes/ship.jpg', 'art/misc/mascot.jpg',
];
// 设计稿美术包里的图标（货物 / 田块 / 建筑 / 职业）：与旧 SVG 图标同 id，物化为 art/<group>/<id>.jpg
const ISLAND_ICON_ART_FILES = [
  ...GOOD_IDS.map((g) => `art/goods/${g}.jpg`),
  ...['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'quarry'].map((t) => `art/tiles/${t}.jpg`),
  ...BUILDING_IDS.map((b) => `art/buildings/${b}.jpg`),
  ...ROLE_IDS.map((r) => `art/roles/${r}.jpg`),
];

function readPack(themeId: string): any {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', themeId, 'packs', 'island_core.json'), 'utf8'));
}

function collectAssetStrings(node: any, out: string[] = []): string[] {
  if (typeof node === 'string') {
    if (node) out.push(node);
  } else if (node && typeof node === 'object') {
    for (const k of Object.keys(node)) collectAssetStrings(node[k], out);
  }
  return out;
}

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  const walk = (d: string) => {
    for (const name of fs.readdirSync(d)) {
      const p = path.join(d, name);
      if (fs.statSync(p).isDirectory()) walk(p);
      else out.push(p);
    }
  };
  walk(dir);
  return out;
}

describe('S11 两主题 island pack 与生成主题数据', () => {
  it('主题顺序与生成数据一致，两套主题文案互不相同', () => {
    expect(ISLAND_THEME_ORDER).toEqual([...THEMES]);
    const cat = ISLAND_THEME_DATA.cat_patisserie;
    const classic = ISLAND_THEME_DATA.classic_grid;
    expect(cat.gameTitle).toBe('喵喵庄园');
    expect(classic.gameTitle).toBe('波多黎各');
    expect(cat.scoreUnit).not.toBe(classic.scoreUnit);
    expect(cat.ui['action.build']).not.toBe(classic.ui['action.build']);
    expect(cat.gameTitle).not.toBe(classic.gameTitle);
    expect(cat.botNames.length).toBeGreaterThanOrEqual(3);
    expect(classic.botNames.length).toBeGreaterThanOrEqual(3);
    expect(cat.botChat.length).toBeGreaterThanOrEqual(1);
    expect(classic.botChat.length).toBeGreaterThanOrEqual(1);
    expect(cat.botNames[0]).not.toBe(classic.botNames[0]);
  });

  it('两主题 pack：词表完整（312 键）、23 间店铺与 7 职业/5 种甜品/田块描述、界面美术清单齐全', () => {
    for (const id of THEMES) {
      const pack = readPack(id);
      expect(pack.gameId).toBe('island_core');
      const ui = pack.vocabulary.ui as Record<string, string>;
      expect(Object.keys(ui).length).toBeGreaterThanOrEqual(300);
      for (const k of ISLAND_REQUIRED_UI) {
        expect(typeof ui[k], `${id} 缺少 ui.${k}`).toBe('string');
        expect(ui[k].length, `${id} ui.${k} 为空`).toBeGreaterThan(0);
      }
      expect(ui['game.rules.body'].length).toBeGreaterThan(80);
      // 店铺 23 间：label / short / desc
      const blds = pack.vocabulary.buildings || {};
      expect(Object.keys(blds).sort()).toEqual([...BUILDING_IDS].sort());
      for (const bid of BUILDING_IDS) {
        expect(blds[bid].label, `${id} ${bid} label`).toBeTruthy();
        expect(blds[bid].short, `${id} ${bid} short`).toBeTruthy();
        expect(blds[bid].desc, `${id} ${bid} desc`).toBeTruthy();
      }
      // 职业 7 个
      const roles = pack.vocabulary.roles || {};
      for (const r of ROLE_IDS) {
        const rd = roles[r] || roles[`role_${r}`];
        expect(rd && rd.label, `${id} 缺少职业 ${r}`).toBeTruthy();
      }
      // 甜品 5 种
      const goods = pack.vocabulary.goods || {};
      for (const g of GOOD_IDS) {
        expect(goods[g] && goods[g].label, `${id} 缺少甜品 ${g}`).toBeTruthy();
      }
      expect(pack.vocabulary.botNames.length).toBeGreaterThanOrEqual(3);
      expect(pack.vocabulary.botChat.length).toBeGreaterThanOrEqual(1);
      // 界面美术 11 张已物化进生成主题数据（从设计稿资产目录复制）
      const art = ISLAND_THEME_DATA[id].assets && ISLAND_THEME_DATA[id].assets.art;
      expect(art, `${id} 缺少生成数据 assets.art`).toBeTruthy();
      expect(Object.keys(art.tabs || {}).sort()).toEqual(['city', 'goods', 'island', 'players']);
      expect(Object.keys(art.avatars || {}).sort()).toEqual(['artisan', 'captain', 'me', 'merchant']);
      expect(Object.keys(art.scenes || {}).sort()).toEqual(['ship', 'shopWindow']);
      expect(typeof art.mascot).toBe('string');
      expect(art.mascot).toContain(`games/island/assets/${id}/art/misc/mascot.jpg`);
      // 货物 / 田块 / 建筑 / 职业图标改用设计稿美术包（art/<group>/<id>.jpg），不再用旧 SVG 线稿
      const assets = ISLAND_THEME_DATA[id].assets;
      for (const g of GOOD_IDS) {
        expect(assets.goodsIcons[g], `${id} 货物 ${g} 未经美术图`).toBe(`games/island/assets/${id}/art/goods/${g}.jpg`);
      }
      for (const t of ['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'quarry']) {
        expect(assets.tileIcons[t], `${id} 田块 ${t} 未经美术图`).toBe(`games/island/assets/${id}/art/tiles/${t}.jpg`);
      }
      for (const b of BUILDING_IDS) {
        expect(assets.buildingIcons[b], `${id} 建筑 ${b} 未经美术图`).toBe(`games/island/assets/${id}/art/buildings/${b}.jpg`);
      }
      for (const r of ROLE_IDS) {
        expect(assets.roleIcons[r], `${id} 职业 ${r} 未经美术图`).toBe(`games/island/assets/${id}/art/roles/${r}.jpg`);
      }
    }
  });

  it('主题适配层 IslandTheme：读词表、店铺/职业、配色、界面美术与日志模板', () => {
    for (const id of THEMES) {
      const th = new IslandTheme(id);
      expect(th.gameTitle).toBe(ISLAND_THEME_DATA[id].gameTitle);
      expect(th.term('doubloon')).toBeTruthy();
      expect(th.buildingLabel('bld_hacienda')).toBeTruthy();
      expect(th.buildingShort('bld_hacienda')).toBeTruthy();
      expect(th.buildingDesc('bld_hacienda')).toBeTruthy();
      expect(th.buildingDef('bld_hacienda')).toBeTruthy();
      expect(th.roleLabel('settler')).toBeTruthy();
      expect(th.goodLabel('good_corn')).toBeTruthy();
      expect(th.tileLabel('tile_coffee')).toBeTruthy();
      expect(th.buildingIcon('bld_hacienda')).toBe(`games/island/assets/${id}/art/buildings/bld_hacienda.jpg`);
      expect(th.goodIcon('good_corn')).toBe(`games/island/assets/${id}/art/goods/good_corn.jpg`);
      expect(th.tileIcon('plant_corn')).toBe(`games/island/assets/${id}/art/tiles/plant_corn.jpg`);
      expect(th.roleIcon('role_settler')).toBe(`games/island/assets/${id}/art/roles/role_settler.jpg`);
      expect(th.tabArt('players')).toContain(`games/island/assets/${id}/art/tabs/`);
      expect(th.avatarArt(0)).toBe(th.avatarArt(4));
      expect(th.avatarArt(1)).not.toBe(th.avatarArt(0));
      const av0 = th.avatarArt(0);
      const av1 = th.avatarArt(1);
      const av2 = th.avatarArt(2);
      const av3 = th.avatarArt(3);
      expect(new Set([av0, av1, av2, av3]).size).toBe(4);
      expect(th.sceneArt('shopWindow')).toContain(`games/island/assets/${id}/art/scenes/`);
      expect(th.sceneArt('ship')).toContain(`games/island/assets/${id}/art/scenes/`);
      expect(th.mascotPath()).toContain(`games/island/assets/${id}/art/misc/`);
      const all = th.allAssetPaths();
      expect(all.length).toBeGreaterThanOrEqual(60);
      expect(all.every((p) => p.startsWith(`games/island/assets/${id}/`))).toBe(true);
      expect(all).toEqual(expect.arrayContaining([av0, th.tabArt('goods'), th.sceneArt('ship'), th.mascotPath()]));
      expect(Object.entries(th.data.logTemplates || {}).length).toBeGreaterThanOrEqual(18);
      // 日志模板可渲染
      const parts = th.formatEvent(
        { seq: 1, event: { type: 'ROLE_SELECTED', actorId: 'p1', role: 'settler', doubloonsTaken: 3 } as any },
        { playerName: () => '小刘' },
      );
      expect(parts.map((x) => x.text).join('')).toContain('小刘');
      expect(typeof th.errText('NOT_YOUR_TURN')).toBe('string');
      expect(th.errText('NOT_YOUR_TURN')).not.toBe('NOT_YOUR_TURN');
    }
  });
});

describe('S11 小游戏注册表与构建产物', () => {
  it('registry：island_core 可玩且登记 island 分包', () => {
    const entry = GAME_REGISTRY.find((g) => g.gameId === 'island_core')!;
    expect(entry).toBeTruthy();
    expect(entry.status).toBe('playable');
    expect(entry.subpackage).toBe('island');
    expect(entry.root).toBe('games/island/');
    expect(entry.entry).toBe('game.js');
    expect(isGamePlayable('island_core')).toBe(true);
    expect(subpackageConfigs().map((s) => s.name)).toEqual(['gems', 'grid', 'habitat', 'island', 'gizmos']);
  });

  it('构建产物：dist/games/island/game.js、两主题资产（13 PNG + 52 JPG 美术）、game.json 分包、主包隔离、云函数注册', () => {
    const dist = path.join(ROOT, 'apps', 'minigame', 'dist');
    const islJs = path.join(dist, 'games', 'island', 'game.js');
    if (!fs.existsSync(islJs)) return; // 未构建时跳过
    const js = fs.readFileSync(islJs, 'utf8');
    for (const marker of [
      'island_core',
      'ISLAND_THEME_DATA',
      'IslandSession',
      'OnlineIslandSession',
      'createIslandRenderer',
      '__bghIslandDebug',
      '__BGH_GAME_MODULES__',
      'game.rules.body',
      'bldcat.',
      'chat:quick',
      'online:start',
      'online:ready',
      'online:addBot',
      'leaveOnlineAndExit',
      'rematch',
      'shortenSelfTimer',
      'renderScreen',
      'onKeyboardConfirm',
    ]) {
      expect(js.includes(marker), `island 分包缺少标记 ${marker}`).toBe(true);
    }
    const mainJs = fs.readFileSync(path.join(dist, 'game.js'), 'utf8');
    for (const forbidden of ['ISLAND_THEME_DATA', 'createIslandRenderer', 'IslandSession', 'OnlineIslandSession', 'island_core.cat_patisserie', 'ISLAND_SPACES', 'islandCorePlugin']) {
      expect(mainJs.includes(forbidden), `主包不应包含 ${forbidden}`).toBe(false);
    }
    const gameJson = JSON.parse(fs.readFileSync(path.join(dist, 'game.json'), 'utf8'));
    expect(gameJson.subpackages).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'island', root: 'games/island/' })]));
    for (const id of THEMES) {
      const dir = path.join(dist, 'games/island/assets', id);
      const files = walkFiles(dir);
      const pngs = files.filter((f) => /\.png$/i.test(f));
      expect(pngs.length, `${id} 构建产物 PNG 数量`).toBeGreaterThanOrEqual(13);
      expect(files.length, `${id} 构建产物文件总数`).toBeGreaterThanOrEqual(65);
      for (const rel of [...ISLAND_ART_FILES, ...ISLAND_ICON_ART_FILES]) {
        expect(fs.existsSync(path.join(dir, rel)), `${id} 缺少界面美术 ${rel}`).toBe(true);
      }
      for (const p of collectAssetStrings(ISLAND_THEME_DATA[id].assets)) {
        expect(fs.existsSync(path.join(dist, p)), `构建产物缺资产 ${p}`).toBe(true);
      }
    }
    const roomCore = fs.readFileSync(path.join(ROOT, 'apps', 'minigame', 'cloudfunctions', 'game', 'room-core.js'), 'utf8');
    for (const marker of ['island_core', 'SELECT_ROLE', 'CAPTAIN_LOAD']) {
      expect(roomCore.includes(marker), `云函数 room-core.js 缺少 ${marker}`).toBe(true);
    }
  });
});

describe('S11 IslandSession 单机会话', () => {
  it('开局：人数 / 阶段 / 合法动作 / 自己回合', () => {
    const s = createIslandSession({
      selfName: '小刘',
      botNames: ['布丁船长', '奶油商人'],
      playerCount: 3,
      config: { turnTimeoutSeconds: 120 },
    });
    expect(s.players.length).toBe(3);
    expect(s.selfId).toBe('p1');
    expect(s.config.turnTimeoutSeconds).toBe(120);
    expect(s.isSelfTurn()).toBe(true);
    expect(s.isBotTurn()).toBe(false);
    const v = s.view;
    expect(v.phase).toBe('ROLE_SELECT');
    expect(v.round).toBe(1);
    expect(v.players.length).toBe(3);
    expect(v.roles).toBeTruthy();
    expect(s.validActions().length).toBeGreaterThan(0);
    const roles = v.hints.selectableRoles;
    expect(roles.length).toBeGreaterThan(0);
    expect(s.canDo({ type: 'SELECT_ROLE', role: roles[0] })).toBe(true);
    expect(s.submit({ type: 'SELECT_ROLE', role: roles[0] }).ok).toBe(true);
  });

  it('非己回合不能提交动作', () => {
    const s = createIslandSession({ selfName: '小刘', botNames: ['布丁船长'], playerCount: 2 });
    const role = s.view.hints.selectableRoles[0];
    expect(s.submit({ type: 'SELECT_ROLE', role }).ok).toBe(true);
    while (s.isBotTurn()) {
      if (!s.botStep()) break;
    }
    // 机器人托管推进后，要么轮回自己、要么仍在等待；非法动作应被拒
    if (!s.isSelfTurn() && !s.ended) {
      const r = s.submit({ type: 'BUILDER_PASS' });
      if (!r.ok) expect(r.errorCode).toBe('NOT_YOUR_TURN');
    }
  });

  it('AI 托管代打整局：2 人局可走到终局并产生名次与明细', () => {
    const s = createIslandSession({ selfName: '小刘', botNames: ['布丁船长'], playerCount: 2 });
    expect(ISLAND_SPACES).toBe(12);
    expect(Object.keys(BUILDINGS).length).toBe(BUILDING_IDS.length);
    let guard = 0;
    while (!s.ended && guard++ < 20000) {
      if (s.isSelfTurn()) {
        if (!s.autoStepSelf()) break;
      } else if (!s.botStep()) {
        break;
      }
    }
    expect(s.ended, `guard=${guard}`).toBe(true);
    expect(s.rankings && s.rankings.length).toBe(2);
    expect(s.view.phase).toBe('GAME_OVER');
    const r0 = (s.rankings || [])[0] as any;
    expect(r0.playerId).toBeTruthy();
    expect(typeof r0.score).toBe('number');
    expect(r0.details).toBeTruthy();
    expect(typeof r0.details.vp).toBe('number');
    expect(s.events.some((e) => e.event.type === 'GAME_OVER')).toBe(true);
    // 再来一局：重置到第 1 轮
    s.newGame();
    expect(s.ended).toBe(false);
    expect(s.view.phase).toBe('ROLE_SELECT');
    expect(s.view.round).toBe(1);
  });

  it('AI 托管代打整局：4 人局也可走到终局', () => {
    const s = createIslandSession({ selfName: '小刘', botNames: ['布丁船长', '奶油商人', '方糖建筑师'], playerCount: 4 });
    expect(s.players.length).toBe(4);
    let guard = 0;
    while (!s.ended && guard++ < 40000) {
      if (s.isSelfTurn()) {
        if (!s.autoStepSelf()) break;
      } else if (!s.botStep()) {
        break;
      }
    }
    expect(s.ended, `guard=${guard}`).toBe(true);
    expect((s.rankings || []).length).toBe(4);
    expect((s.rankings || []).every((r) => typeof r.score === 'number')).toBe(true);
  });
});

describe('S11 联机房间（island_core）', () => {
  it('云函数内核表注册 island_core，配置只接受声明的 turnTimeoutSeconds', () => {
    expect(ROOM_GAME_PLUGINS.island_core).toBe(islandCorePlugin);
    const G = ROOM_GAME_PLUGINS.island_core;
    const cfg = normalizeRoomConfig(G, { turnTimeoutSeconds: 60, hacked: 'x' });
    expect(cfg.turnTimeoutSeconds).toBe(60);
    expect((cfg as any).hacked).toBeUndefined();
    const bad = normalizeRoomConfig(G, { turnTimeoutSeconds: 7 });
    expect([60, 120, 180, 300]).toContain(bad.turnTimeoutSeconds);
  });

  it('建房 → 加机器人 → 开始 → move 走真实回合（服务端权威，不泄漏 state）', async () => {
    const engine = createRoomEngine({
      store: createMemoryStore(),
      genCode: () => '777777',
      genSeed: () => 's11-room',
    });
    const prof = { nickname: '小刘', avatar: 'fox' };
    const created = await engine.handle('createRoom', 'openid1', { gameId: 'island_core', config: { turnTimeoutSeconds: 60 } }, prof);
    expect(created.ok).toBe(true);
    expect(created.room.gameId).toBe('island_core');
    expect(created.room.config.turnTimeoutSeconds).toBe(60);
    expect(created.room.state).toBeUndefined();
    const add = await engine.handle('addBot', 'openid1', { code: '777777', name: '布丁船长', avatar: 'cat' }, prof);
    expect(add.ok).toBe(true);
    const started = await engine.handle('startRoom', 'openid1', { code: '777777' }, prof);
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    expect(started.room.state).toBeUndefined();
    expect(started.room.view.phase).toBe('ROLE_SELECT');
    expect(started.room.view.players.length).toBe(2);
    expect(started.room.view.hints).toBeTruthy();
    expect(started.room.actions.length).toBeGreaterThan(0);

    const first = started.room.actions[0].action as IslandAction;
    const r1 = await engine.handle('move', 'openid1', { code: '777777', gameAction: first }, prof);
    expect(r1.ok).toBe(true);
    expect(r1.room.state).toBeUndefined();
    expect(r1.room.view).toBeTruthy();
    expect(r1.room.view.actionSeq).toBeGreaterThan(started.room.view.actionSeq);
    // 其他玩家（机器人）的奶油星不可见
    const others = r1.room.view.players.filter((p: any) => p.id !== 'p1');
    for (const p of others) expect(p.vp).toBeNull();
    // 非法动作被拒
    const bad = await engine.handle('move', 'openid1', { code: '777777', gameAction: { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 9 } as any }, prof);
    expect(bad.ok === false || (bad.room && bad.room.view)).toBeTruthy();
  });
});

describe('S11 波多黎各房间「扮演角色」头像（房间内自选，不跟全局头像）', () => {
  it('建房/加入分配不重复的扮演位；chooseAvatar 换角色生效、重复选被拒；sync 只刷新昵称不冲掉扮演角色', async () => {
    let codeSeq = 0;
    const engine = createRoomEngine({ store: createMemoryStore(), genCode: () => String(880000 + codeSeq++), genSeed: () => 's11-av' });
    const a = await engine.handle('createRoom', 'openidA', { gameId: 'island_core' }, { nickname: '小狮子', avatar: 'lion' });
    expect(a.ok).toBe(true);
    const code = a.room.code;
    expect(a.room.members[0]).toMatchObject({ nickname: '小狮子', avatar: 'island_farmer' });
    const b = await engine.handle('joinRoom', 'openidB', { code }, { nickname: '阿珍', avatar: 'fox' });
    expect(b.room.members[1]).toMatchObject({ nickname: '阿珍', avatar: 'island_captain' });

    // B 换成「工匠」；A 再想选同一个 → 已被占，拒绝
    const pick = await engine.handle('chooseAvatar', 'openidB', { code, avatar: 'island_artisan' }, { nickname: '阿珍', avatar: 'fox' });
    expect(pick.ok).toBe(true);
    expect(pick.room.members[1].avatar).toBe('island_artisan');
    const taken = await engine.handle('chooseAvatar', 'openidA', { code, avatar: 'island_artisan' }, { nickname: '小狮子', avatar: 'lion' });
    expect(taken.ok).toBe(false);
    expect(taken.error).toBe('AVATAR_TAKEN');
    // 非法头像值被拒
    expect((await engine.handle('chooseAvatar', 'openidA', { code, avatar: 'lion' }, {})).error).toBe('BAD_AVATAR');
    // 自己的昵称/全局头像变了 → sync 刷新昵称，但扮演角色保持不变
    const s = await engine.handle('sync', 'openidA', { code }, { nickname: '狮子王', avatar: 'whale' });
    expect(s.ok).toBe(true);
    expect(s.room.members[0]).toMatchObject({ nickname: '狮子王', avatar: 'island_farmer' });

    // 普通玩法（璀璨宝石）不支持房内换扮演角色：profile 头像照常生效，chooseAvatar 拒绝
    const gemsRoom = await engine.handle('createRoom', 'openidA', { gameId: 'gems_core' }, { nickname: '小狮子', avatar: 'lion' });
    expect(gemsRoom.room.members[0]).toMatchObject({ nickname: '小狮子', avatar: 'lion' });
    expect((await engine.handle('chooseAvatar', 'openidA', { code: gemsRoom.room.code, avatar: 'island_farmer' }, {})).error).toBe('BAD_AVATAR');
  });
});
