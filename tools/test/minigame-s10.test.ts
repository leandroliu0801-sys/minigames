/**
 * S10 · 自然和弦（habitat_core）回归测试（小游戏分包）
 *
 * 覆盖：
 *  1) 两套主题 pack / 生成主题数据：247 条 UI 词表、32 张动物卡名、6 地形、机器人昵称与闲聊、
 *     A 面 23 格 / B 面 25 格棋盘节点、官方规则文案；
 *  2) 分包源码与构建产物：注册表、habitat 分包标记、两主题 39 个资产、主包隔离、云函数 room-core 注册 habitat_core；
 *  3) 单机会话 HabitatSession：拿片 → 暂放 → 撤回 → 确认 → 结束回合 → 自动打完整局并结算；
 *  4) 联机房间：配置过滤（boardSide / turnTimeoutSeconds）、建房加机器人开局、move 走真实回合、不泄漏完整 state；
 *  5) 渲染器主题适配：主题数据各自独立，日志模板渲染。
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANIMAL_CARDS,
  BOARD_CELL_IDS,
  CARD_BY_ID,
  HAND_LIMIT,
  TERR_IDS,
  TOKENS_PER_TURN,
  ZONE_IDS,
  habitatCorePlugin,
  type HabitatAction,
} from '@boardgame/habitat-core';
import { HABITAT_THEME_DATA, HABITAT_THEME_ORDER } from '../../apps/minigame/src/generated/habitat-theme-data.ts';
import { HabitatTheme } from '../../apps/minigame/src/games/habitat/theme.ts';
import { createHabitatSession } from '../../apps/minigame/src/games/habitat/session.ts';
import {
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig,
} from '../../apps/minigame/src/online/room-core.ts';
import { GAME_REGISTRY, isGamePlayable, subpackageConfigs } from '../../apps/minigame/src/registry.ts';

const ROOT = path.resolve(__dirname, '../..');
const THEMES = ['cat_patisserie', 'classic_grid'] as const;

const HAB_REQUIRED_UI = [
  'rules.btn', 'game.rules.title', 'game.rules.p1', 'game.rules.p2', 'game.rules.p3', 'game.rules.p4', 'game.rules.p5',
  'game.room.title', 'game.room.configSide', 'game.room.configPlayers', 'game.room.configTimeout', 'game.remote.title',
  'game.chat.title', 'game.chat.hint', 'game.chat.quick1', 'game.chat.quick6',
  'game.atlas.title', 'game.atlas.cardRule',
  'sheet.noName', 'game.cubeOk', 'game.waitConfirm', 'game.confirm', 'game.undo', 'game.endTurn',
  'result.detailTitle', 'result.cardsTitle', 'result.again', 'result.back',
  'err.NOT_YOUR_TURN', 'err.STAGED_PENDING', 'err.NO_HABITAT', 'err.CELL_HAS_CUBE',
];

function readPack(themeId: string): any {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', themeId, 'packs', 'habitat_core.json'), 'utf8'));
}

function collectAssetStrings(node: any, out: string[] = []): string[] {
  const SKIP = ['cellNodes', 'cellNodesIsland', 'cardSpecies'];
  if (typeof node === 'string') {
    out.push(node);
  } else if (node && typeof node === 'object') {
    for (const k of Object.keys(node)) {
      if (SKIP.indexOf(k) >= 0) continue;
      collectAssetStrings(node[k], out);
    }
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

describe('S10 两主题 habitat pack 与生成主题数据', () => {
  it('主题顺序与生成数据一致，两套主题文案互不相同', () => {
    expect(HABITAT_THEME_ORDER).toEqual([...THEMES]);
    const cat = HABITAT_THEME_DATA.cat_patisserie;
    const classic = HABITAT_THEME_DATA.classic_grid;
    expect(cat.gameTitle).toBe('喵喵林间');
    expect(classic.gameTitle).toBe('自然和弦');
    expect(cat.scoreUnit).not.toBe(classic.scoreUnit);
    expect(cat.ui['game.cubeOk']).not.toBe(classic.ui['game.cubeOk']);
    expect(cat.botNames.length).toBeGreaterThanOrEqual(3);
    expect(classic.botNames.length).toBeGreaterThanOrEqual(3);
    expect(cat.botChat.length).toBeGreaterThanOrEqual(1);
    expect(classic.botChat.length).toBeGreaterThanOrEqual(1);
  });

  it('两主题 pack：词表完整（含官方规则 p1..p5）、32 张动物卡名、六地形、双面棋盘节点 23/25 格', () => {
    for (const id of THEMES) {
      const pack = readPack(id);
      expect(pack.gameId).toBe('habitat_core');
      const ui = pack.vocabulary.ui as Record<string, string>;
      expect(Object.keys(ui).length).toBeGreaterThanOrEqual(240);
      for (const k of HAB_REQUIRED_UI) {
        expect(typeof ui[k], `${id} 缺少 ui.${k}`).toBe('string');
        expect(ui[k].length, `${id} ui.${k} 为空`).toBeGreaterThan(0);
      }
      for (let i = 1; i <= 5; i++) expect(ui[`game.rules.p${i}`].length).toBeGreaterThan(20);
      expect(Object.keys(pack.vocabulary.terrains || {}).sort()).toEqual([...TERR_IDS].sort());
      const cardNames = pack.vocabulary.cardNames || {};
      for (const c of ANIMAL_CARDS) expect(typeof cardNames[c.id], `${id} 缺少 ${c.id} 卡名`).toBe('string');
      expect(pack.vocabulary.botNames.length).toBeGreaterThanOrEqual(3);
      expect(pack.vocabulary.botChat.length).toBeGreaterThanOrEqual(1);
      const hab = pack.assets.habitat;
      const a = Object.keys(hab.cellNodes || {});
      const b = Object.keys(hab.cellNodesIsland || {});
      expect(a.length).toBe(23);
      expect(b.length).toBe(25);
      // A 面 5-4-5-4-5；B 面 4-3-4-3-4-3-4
      const expectRows = (keys: string[], counts: number[]) => {
        keys.forEach((k) => {
          const row = k.slice(5, 6);
          const rowIdx = row.charCodeAt(0) - 65;
          expect(k.startsWith('cell_')).toBe(true);
          expect(rowIdx).toBeGreaterThanOrEqual(0);
          expect(rowIdx).toBeLessThan(counts.length);
        });
        counts.forEach((n, i) => {
          const row = String.fromCharCode(65 + i);
          expect(keys.filter((k) => k.startsWith(`cell_${row}`)).length, `${row} 行格数`).toBe(n);
        });
      };
      expectRows(a, [5, 4, 5, 4, 5]);
      expectRows(b, [4, 3, 4, 3, 4, 3, 4]);
      // 节点 key 与内核双面格 id 完全一致，坐标为数值
      expect(a.slice().sort()).toEqual([...BOARD_CELL_IDS.river].sort());
      expect(b.slice().sort()).toEqual([...BOARD_CELL_IDS.island].sort());
      for (const side of ['cellNodes', 'cellNodesIsland'] as const) {
        for (const [cid, pt] of Object.entries(hab[side] as Record<string, { x: number; y: number }>)) {
          expect(typeof pt.x === 'number' && typeof pt.y === 'number', `${id} ${cid} 坐标非法`).toBe(true);
        }
      }
    }
  });

  it('主题适配层 HabitatTheme：读词表、计分单位、爪印/地形素材与日志模板', () => {
    for (const id of THEMES) {
      const th = new HabitatTheme(id);
      expect(th.gameTitle).toBe(HABITAT_THEME_DATA[id].gameTitle);
      expect(th.terms.token).toBeTruthy();
      expect(th.terrLabel('terr_green')).toBeTruthy();
      expect(th.terrainHex('terr_green')).toContain(`games/habitat/assets/${id}/`);
      expect(th.pawIcon('green')).toContain(`games/habitat/assets/${id}/`);
      expect(th.cardArt(CARD_BY_ID.card_01)).toContain(`games/habitat/assets/${id}/`);
      // 花园面板背景：两面各一张、互不相同、登记在资产表里
      const bgRiver = th.boardBgPath('river');
      const bgIsland = th.boardBgPath('island');
      expect(bgRiver).toContain(`games/habitat/assets/${id}/`);
      expect(bgIsland).toContain(`games/habitat/assets/${id}/`);
      expect(bgRiver).not.toBe(bgIsland);
      const all = th.allAssetPaths();
      expect(all.length).toBeGreaterThanOrEqual(20);
      expect(all).toEqual(expect.arrayContaining([bgRiver, bgIsland]));
      expect(all.every((p) => p.startsWith(`games/habitat/assets/${id}/`))).toBe(true);
      expect(Object.entries(th.data.logTemplates || {}).length).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('S10 小游戏注册表与构建产物', () => {
  it('registry：habitat_core 可玩且登记 habitat 分包', () => {
    const entry = GAME_REGISTRY.find((g) => g.gameId === 'habitat_core')!;
    expect(entry).toBeTruthy();
    expect(entry.status).toBe('playable');
    expect(entry.subpackage).toBe('habitat');
    expect(entry.root).toBe('games/habitat/');
    expect(entry.entry).toBe('game.js');
    expect(isGamePlayable('habitat_core')).toBe(true);
    expect(subpackageConfigs().map((s) => s.name)).toEqual(['gems', 'grid', 'habitat', 'island', 'gizmos']);
  });

  it('构建产物：dist/games/habitat/game.js、两主题资产、game.json 分包、主包隔离、云函数注册', () => {
    const dist = path.join(ROOT, 'apps', 'minigame', 'dist');
    const habJs = path.join(dist, 'games', 'habitat', 'game.js');
    if (!fs.existsSync(habJs)) return; // 未构建时跳过
    const js = fs.readFileSync(habJs, 'utf8');
    for (const marker of [
      'habitat_core',
      'ANIMAL_CARDS',
      'HabitatSession',
      'OnlineHabitatSession',
      'createHabitatRenderer',
      '__bghHabitatDebug',
      'HABITAT_THEME_DATA',
      '__BGH_GAME_MODULES__',
      'game.cubeOk',
      'online:side',
      'chat:quick',
      'sheet:atlas',
      'online:start',
      'online:ready',
      'leaveOnlineAndExit',
      'shortenSelfTimer',
    ]) {
      expect(js.includes(marker), `habitat 分包缺少标记 ${marker}`).toBe(true);
    }
    const mainJs = fs.readFileSync(path.join(dist, 'game.js'), 'utf8');
    for (const forbidden of ['ANIMAL_CARDS', 'HABITAT_THEME_DATA', 'createHabitatRenderer', 'HabitatSession', 'habitat_core.cat_patisserie']) {
      expect(mainJs.includes(forbidden), `主包不应包含 ${forbidden}`).toBe(false);
    }
    const gameJson = JSON.parse(fs.readFileSync(path.join(dist, 'game.json'), 'utf8'));
    expect(gameJson.subpackages).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'habitat', root: 'games/habitat/' })]));
    for (const id of THEMES) {
      const files = walkFiles(path.join(dist, 'games/habitat/assets', id));
      expect(files.length, `${id} 构建产物资产数量`).toBeGreaterThanOrEqual(35);
      expect(files.every((f) => /\.(png|jpg)$/.test(f))).toBe(true);
      for (const p of collectAssetStrings(HABITAT_THEME_DATA[id].assets)) {
        expect(fs.existsSync(path.join(dist, p)), `构建产物缺资产 ${p}`).toBe(true);
      }
    }
    const roomCore = fs.readFileSync(path.join(ROOT, 'apps', 'minigame', 'cloudfunctions', 'game', 'room-core.js'), 'utf8');
    for (const marker of ['habitat_core', 'ANIMAL_CARDS']) {
      expect(roomCore.includes(marker), `云函数 room-core.js 缺少 ${marker}`).toBe(true);
    }
  });
});

describe('S10 HabitatSession 单机会话', () => {
  it('开局：人数 / 版图面 / 合法动作 / 自己回合', () => {
    const s = createHabitatSession({
      selfName: '小刘',
      botNames: ['布丁', '奶盖'],
      playerCount: 3,
      config: { boardSide: 'island', turnTimeoutSeconds: 120 },
    });
    expect(s.players.length).toBe(3);
    expect(s.selfId).toBe('p1');
    expect(s.config.boardSide).toBe('island');
    expect(s.isSelfTurn()).toBe(true);
    expect(s.isBotTurn()).toBe(false);
    const v = s.view;
    expect(v.phase).toBe('TOKEN_TAKE');
    expect(v.boardSide).toBe('island');
    expect(v.yourTurn).toBe(true);
    expect(v.market.length).toBe(5);
    expect(Object.keys(v.zones).sort()).toEqual([...ZONE_IDS].sort());
    const acts = s.validActions();
    const take = acts.filter((d) => d.action.type === 'TAKE_TOKENS');
    expect(take.length).toBe(ZONE_IDS.length);
    expect(s.canMatch((a) => a.type === 'TAKE_TOKENS')).toBe(true);
  });

  it('完整回合：拿 3 枚 → 暂放（可撤回）→ 确认 → 结束回合', () => {
    const s = createHabitatSession({ selfName: '小刘', botNames: ['布丁'], playerCount: 2, config: { boardSide: 'river' } });
    expect(s.submit({ type: 'TAKE_TOKENS', zone: 'zone_1' }).ok).toBe(true);
    expect(s.view.phase).toBe('TOKEN_PLACE');
    const me = () => s.view.players.find((p) => p.id === 'p1')!;
    expect(me().pending.length).toBe(TOKENS_PER_TURN);
    // 暂放前不能放方块
    expect(s.submit({ type: 'PLACE_CUBE', cardId: s.view.market[0] }).ok).toBe(false);
    const emptyCells = BOARD_CELL_IDS.river.filter((cid) => {
      const cs = (me().board as Record<string, any>)[cid];
      return !cs || cs.height === 0;
    });
    expect(emptyCells.length).toBe(23);
    const placed: string[] = [];
    for (let i = 0; i < TOKENS_PER_TURN; i++) {
      const terr = me().pending[0];
      const cell = emptyCells[i];
      expect(s.submit({ type: 'PLACE_TOKEN', cell, terr }).ok).toBe(true);
      placed.push(cell);
    }
    expect(me().pending.length).toBe(0);
    expect(me().staged.length).toBe(3);
    // 撤回一枚
    expect(s.submit({ type: 'UNDO_TOKEN', cell: placed[2] }).ok).toBe(true);
    expect(me().staged.length).toBe(2);
    expect(me().pending.length).toBe(1);
    // 补放
    const terr = me().pending[0];
    expect(s.submit({ type: 'PLACE_TOKEN', cell: placed[2], terr }).ok).toBe(true);
    expect(me().staged.length).toBe(3);
    // 确认放置
    expect(s.submit({ type: 'CONFIRM_PLACEMENT' }).ok).toBe(true);
    expect(s.view.phase).toBe('TURN_END');
    expect(me().staged.length).toBe(0);
    // 结束回合
    expect(s.submit({ type: 'END_TURN' }).ok).toBe(true);
    expect(s.isSelfTurn()).toBe(false);
    expect(s.isBotTurn()).toBe(true);
    expect(s.stateVersion).toBeGreaterThanOrEqual(8);
    expect(s.events.some((e) => e.event.type === 'TOKENS_TAKEN')).toBe(true);
    expect(s.events.some((e) => e.event.type === 'PLACEMENT_CONFIRMED')).toBe(true);
    expect(s.events.some((e) => e.event.type === 'TURN_ENDED')).toBe(true);
  });

  it('拿卡：任意时机每回合一次，手牌上限 4 张', () => {
    const s = createHabitatSession({ selfName: '小刘', botNames: ['布丁'], playerCount: 2, config: { boardSide: 'river' } });
    const cardId = s.view.market.find((id) => CARD_BY_ID[id] && CARD_BY_ID[id].cubes <= s.view.cubePool)!;
    expect(cardId).toBeTruthy();
    expect(s.submit({ type: 'TAKE_CARD', cardId }).ok).toBe(true);
    expect(s.view.players.find((p) => p.id === 'p1')!.hand.length).toBe(1);
    // 同一回合再拿一张应被拒绝
    const other = s.view.market.find((id) => id !== cardId)!;
    const r2 = s.submit({ type: 'TAKE_CARD', cardId: other });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errorCode).toBe('ALREADY_TOOK_CARD');
    expect(HAND_LIMIT).toBe(4);
  });

  it('AI 托管代打整局：2 人局可走到终局并产生名次与六项明细', () => {
    const s = createHabitatSession({ selfName: '小刘', botNames: ['布丁'], playerCount: 2, config: { boardSide: 'river' } });
    let guard = 0;
    while (!s.ended && guard++ < 3000) {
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
  });
});

describe('S10 联机房间（habitat_core）', () => {
  it('云函数内核表注册 habitat_core，配置只接受声明的 boardSide / turnTimeoutSeconds', () => {
    expect(ROOM_GAME_PLUGINS.habitat_core).toBe(habitatCorePlugin);
    const G = ROOM_GAME_PLUGINS.habitat_core;
    const cfg = normalizeRoomConfig(G, { boardSide: 'island', turnTimeoutSeconds: 60, hacked: 'x' });
    expect(cfg.boardSide).toBe('island');
    expect(cfg.turnTimeoutSeconds).toBe(60);
    expect((cfg as any).hacked).toBeUndefined();
    const bad = normalizeRoomConfig(G, { boardSide: 'moon', turnTimeoutSeconds: 7 });
    expect(bad.boardSide).toBe('river');
    expect([60, 120, 180, 300]).toContain(bad.turnTimeoutSeconds);
  });

  it('建房 → 加机器人 → 开始 → move 拿片 / 暂放 / 确认 / 结束回合（服务端权威，不泄漏 state）', async () => {
    const engine = createRoomEngine({
      store: createMemoryStore(),
      genCode: () => '888888',
      genSeed: () => 's10-room',
    });
    const prof = { nickname: '小刘', avatar: 'fox' };
    const created = await engine.handle(
      'createRoom',
      'openid1',
      { gameId: 'habitat_core', config: { boardSide: 'river', turnTimeoutSeconds: 60 } },
      prof,
    );
    expect(created.ok).toBe(true);
    expect(created.room.gameId).toBe('habitat_core');
    expect(created.room.config.boardSide).toBe('river');
    expect(created.room.state).toBeUndefined();
    const add = await engine.handle('addBot', 'openid1', { code: '888888', name: '布丁', avatar: 'cat' }, prof);
    expect(add.ok).toBe(true);
    const started = await engine.handle('startRoom', 'openid1', { code: '888888' }, prof);
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    expect(started.room.state).toBeUndefined();
    expect(started.room.view.yourTurn).toBe(true);
    expect(started.room.view.phase).toBe('TOKEN_TAKE');
    expect(started.room.actions.length).toBeGreaterThan(0);

    const move = async (action: HabitatAction) =>
      engine.handle('move', 'openid1', { code: '888888', gameAction: action }, prof);

    const r1 = await move({ type: 'TAKE_TOKENS', zone: 'zone_1' });
    expect(r1.ok).toBe(true);
    expect(r1.room.view.phase).toBe('TOKEN_PLACE');
    expect(r1.room.view.players.find((p: any) => p.id === 'p1').pending.length).toBe(TOKENS_PER_TURN);
    // 其他玩家（机器人）的暂放与待放不可见（view 只含玩家摘要）
    const p2 = r1.room.view.players.find((p: any) => p.id === 'p2');
    expect(Array.isArray(p2.pending)).toBe(true);
    expect(p2.pending.length).toBe(0);

    const myBoard = r1.room.view.players.find((p: any) => p.id === 'p1').board;
    const empties = BOARD_CELL_IDS.river.filter((cid) => {
      const cs = (myBoard as Record<string, any>)[cid];
      return !cs || cs.height === 0;
    });
    for (let i = 0; i < TOKENS_PER_TURN; i++) {
      const terr = r1.room.view.players.find((p: any) => p.id === 'p1').pending[0] as any;
      // 每次需要基于最新视图取 pending[0]，重新 sync
      const cur = await engine.handle('sync', 'openid1', { code: '888888' }, prof);
      const pend = cur.room.view.players.find((p: any) => p.id === 'p1').pending[0];
      const rm = await move({ type: 'PLACE_TOKEN', cell: empties[i], terr: pend || terr });
      expect(rm.ok).toBe(true);
    }
    const sync2 = await engine.handle('sync', 'openid1', { code: '888888' }, prof);
    expect(sync2.room.view.players.find((p: any) => p.id === 'p1').staged.length).toBe(3);
    const cf = await move({ type: 'CONFIRM_PLACEMENT' });
    expect(cf.ok).toBe(true);
    expect(cf.room.view.phase).toBe('TURN_END');
    const et = await move({ type: 'END_TURN' });
    expect(et.ok).toBe(true);
    // 机器人被服务端代走到再次轮到真人（下一轮）
    expect(et.room.view.round).toBeGreaterThanOrEqual(2);
    expect(et.room.view.activePlayerId).toBe('p1');
    expect(et.room.status).toBe('playing');
  });
});
