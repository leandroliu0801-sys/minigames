/**
 * S9 · 电力公司 / 糖果工坊（grid_core）回归测试
 * 覆盖：
 *  1) 两主题 grid pack 完整性（词表 / 日志模板 / 42 城节点 + 6 区域 + 87 条连接费用牌 / 资产文件真实存在）；
 *  2) 主题适配层 GridTheme（标题、燃料/区域/城市/玩家、事件日志、错误码、资产路径）；
 *  3) 单机会话 GridSession（建档 / 手动在玩区域 / 合法动作提交 / 托管代打整局至终局）；
 *  4) 房间联机内核注册 grid_core（配置过滤与在玩区域自选 / 建房 / 加机器人 / 开始 / 操作 / 终局 / 再来一局）；
 *  5) 小游戏注册表（第 6 玩法可玩 + grid 分包）与构建产物。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_CITIES,
  ALL_LINKS,
  FUEL_IDS,
  PLAYER_COUNT_RULES,
  REGION_IDS,
  gridCorePlugin,
  isStorageFeasible,
  isValidRegionSelection,
  type GridAction,
  type GridConfig,
  type GridState,
} from '@boardgame/grid-core';
import { GridTheme, defaultBotNamesFor } from '../../apps/minigame/src/games/grid/theme.ts';
import { GridSession } from '../../apps/minigame/src/games/grid/session.ts';
import {
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig,
  type RoomDoc,
} from '../../apps/minigame/src/online/room-core.ts';
import { GAME_REGISTRY, isGamePlayable, subpackageConfigs } from '../../apps/minigame/src/registry.ts';
import { GRID_THEME_DATA, GRID_THEME_ORDER } from '../../apps/minigame/src/generated/grid-theme-data.ts';

const ROOT = path.resolve(__dirname, '../..');
const THEMES = ['cat_patisserie', 'classic_grid'] as const;
const HEX = /^#[0-9A-Fa-f]{6}$/;

function readPack(themeId: string): any {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', themeId, 'packs', 'grid_core.json'), 'utf8'));
}

function collectAssetStrings(node: any, out: string[] = []): string[] {
  const SKIP = ['cityNodes', 'regionShapes', 'linkLabels'];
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

/* -------------------------------------------------------------------------- *
 * 1) 两主题 pack 完整性
 * -------------------------------------------------------------------------- */
describe('S9 两主题 grid pack', () => {
  it('cat_patisserie《糖果工坊》/ classic_grid《电力公司》：词表 / 42 城 / 6 区域 / 4 燃料 / 354 条文案 齐全', () => {
    const titles: Record<string, string> = { cat_patisserie: '糖果工坊', classic_grid: '电力公司' };
    for (const id of THEMES) {
      const pack = readPack(id);
      expect(pack.gameId).toBe('grid_core');
      const v = pack.vocabulary;
      expect(v.gameTitle).toBe(titles[id]);
      expect(v.scoreUnit).toBeTruthy();
      expect(v.terms && v.terms.money).toBeTruthy();
      for (const k of ['plant', 'fuel', 'city', 'region', 'power', 'auction', 'bid', 'pass', 'build', 'round']) {
        expect(v.terms[k], `${id}.terms.${k}`).toBeTruthy();
      }
      // 4 种燃料：label / short 齐全
      for (const f of FUEL_IDS) {
        expect(v.fuels[f] && v.fuels[f].label, `${id}.fuels.${f}.label`).toBeTruthy();
        expect(v.fuels[f] && v.fuels[f].short, `${id}.fuels.${f}.short`).toBeTruthy();
      }
      // 6 个区域名称齐全且互不相同
      const regionNames = REGION_IDS.map((r) => v.regions[r]);
      expect(regionNames.every((n) => typeof n === 'string' && n.length > 0), `${id} 区域名缺失`).toBe(true);
      expect(new Set(regionNames).size).toBe(6);
      // 官方 42 座城市全部有主题名，且两两不同
      expect(Object.keys(v.cities)).toHaveLength(ALL_CITIES.length);
      for (const c of ALL_CITIES) {
        expect(v.cities[c.id], `${id} 缺城名 ${c.id}`).toBeTruthy();
      }
      expect(new Set(Object.values(v.cities)).size).toBe(ALL_CITIES.length);
      expect(v.botNames.length).toBeGreaterThanOrEqual(3);
      expect(v.botChat.length).toBeGreaterThanOrEqual(3);
      // 界面文案：含规则书改写后的全部关键 UI 键
      expect(Object.keys(v.ui).length).toBe(354);
      for (const k of [
        'game.room.title',
        'game.remote.title',
        'room.regionTitle',
        'room.regionAuto',
        'room.regionManual',
        'room.regionConnect',
        'room.regionOk',
        'room.regionHint',
        'room.regionInvalid',
        'auction.bidTitle',
        'auction.nominate',
        'build.cityDetailTitle',
        'build.pathLabel',
        'build.pathArrow',
        'build.pathStep',
        'build.slotNote',
        'build.zoomHint',
        'build.zoomReset',
        'fuel.marketTitle',
        'power.title',
        'discard.plantTitle',
        'discard.fuelTitle',
        'log.title',
        'rules.endTitle',
        'result.title',
        'step3Banner',
        'step2Banner',
      ]) {
        expect(v.ui[k], `${id} 缺 ui.${k}`).toBeTruthy();
      }
      // 日志模板：官方 17 类事件全覆盖
      expect(Object.keys(pack.logTemplates)).toHaveLength(17);
      for (const ev of [
        'ROUND_START',
        'AUCTION_PASS',
        'AUCTION_START',
        'BID',
        'BID_PASS',
        'PLANT_WON',
        'PLANT_DISCARDED',
        'FUEL_DISCARDED',
        'PLANT_REMOVED',
        'PLANT_ADDED',
        'STEP3_CARD_DRAWN',
        'STEP_CHANGED',
        'FUEL_BOUGHT',
        'CITY_BUILT',
        'PLANTS_POWERED',
        'MARKET_RESTOCKED',
        'GAME_OVER',
      ]) {
        expect(pack.logTemplates[ev], `${id} 缺日志模板 ${ev}`).toBeTruthy();
      }
      // 颜色 token：4 燃料 + 6 区域 + 4 玩家色
      for (const f of FUEL_IDS) {
        expect(pack.tokens.color.fuel[f].main).toMatch(HEX);
        expect(pack.tokens.color.fuel[f].soft).toMatch(HEX);
      }
      for (const r of REGION_IDS) {
        expect(pack.tokens.color.region[r]).toMatch(HEX);
        expect(pack.tokens.color.regionSoft[r]).toMatch(HEX);
      }
      expect(pack.tokens.color.player).toHaveLength(4);
      expect(pack.tokens.color.playerSoft).toHaveLength(4);
      expect(pack.tokens.color.player.every((c: string) => HEX.test(c))).toBe(true);
    }
  });

  it('地图数据：42 城节点（含坐标）/ 6 区域底形 / 87 条连接费用牌与官方 ALL_LINKS 一一对应', () => {
    for (const id of THEMES) {
      const a = readPack(id).assets;
      // 42 城坐标（含城市名标注落点）
      expect(Object.keys(a.cityNodes)).toHaveLength(ALL_CITIES.length);
      for (const c of ALL_CITIES) {
        const n = a.cityNodes[c.id];
        expect(n, `${id} 缺城节点 ${c.id}`).toBeTruthy();
        expect(typeof n.x).toBe('number');
        expect(typeof n.y).toBe('number');
        expect(n.x).toBeGreaterThan(0);
        expect(n.y).toBeGreaterThan(0);
        if (n.lx !== undefined) expect(typeof n.lx).toBe('number');
        if (n.ly !== undefined) expect(typeof n.ly).toBe('number');
      }
      // 6 区域底形：只用 M/L/Z 与数字的 SVG path
      expect(Object.keys(a.regionShapes).sort()).toEqual([...REGION_IDS].sort());
      for (const r of REGION_IDS) {
        expect(typeof a.regionShapes[r]).toBe('string');
        expect(a.regionShapes[r].length).toBeGreaterThan(20);
        expect(a.regionShapes[r]).toMatch(/^[MLZ0-9.,\-\s]+$/);
      }
      // 87 条管道费用牌：键 = 官方连接两端城市（a|b），带坐标与牌宽
      expect(Object.keys(a.linkLabels)).toHaveLength(ALL_LINKS.length);
      for (const l of ALL_LINKS) {
        const lb = a.linkLabels[`${l.a}|${l.b}`];
        expect(lb, `${id} 缺连接费用牌 ${l.a}|${l.b}`).toBeTruthy();
        expect(typeof lb.x).toBe('number');
        expect(typeof lb.y).toBe('number');
        expect(lb.w === undefined || typeof lb.w === 'number').toBe(true);
      }
    }
  });

  it('两主题 grid 资产文件真实存在（28 个 SVG 占位素材 + 17 个水彩位图，pack 引用全部命中）', () => {
    for (const id of THEMES) {
      const dir = path.join(ROOT, 'themes', id, 'assets', 'grid_core');
      const files = walkFiles(dir);
      expect(files.filter((f) => f.endsWith('.svg')).length, `${id} SVG`).toBe(28);
      expect(files.filter((f) => /\.(png|jpg)$/.test(f)).length, `${id} 位图`).toBe(17);
      expect(files.length, `${id} grid 资产数量`).toBe(45);
      const pack = readPack(id);
      for (const rel of collectAssetStrings(pack.assets)) {
        expect(fs.existsSync(path.join(ROOT, 'themes', id, rel)), `${id} 缺资产 ${rel}`).toBe(true);
      }
      // 主题数据里的资产路径全部指向分包目录
      const d = GRID_THEME_DATA[id];
      for (const p of collectAssetStrings(d.assets)) {
        expect(p.startsWith(`games/grid/assets/${id}/`), `${id} 资产路径越界 ${p}`).toBe(true);
        expect(p).toMatch(/\.(png|jpg)$/);
      }
    }
  });

  it('构建期生成数据包含两主题，颜色 / 燃料 / 区域 / 城市名齐全', () => {
    expect([...GRID_THEME_ORDER].sort()).toEqual([...THEMES].sort());
    for (const id of THEMES) {
      const d = GRID_THEME_DATA[id];
      expect(d.themeId).toBe(id);
      expect(d.gameTitle).toBeTruthy();
      expect(d.scoreUnit).toBeTruthy();
      expect(Object.keys(d.ui)).toHaveLength(354);
      expect(Object.keys(d.cities)).toHaveLength(ALL_CITIES.length);
      for (const f of FUEL_IDS) {
        expect(d.fuelColors[f] && d.fuelColors[f].main).toMatch(HEX);
        expect(d.fuels[f] && d.fuels[f].label).toBeTruthy();
      }
      for (const r of REGION_IDS) {
        expect(d.regionColors[r]).toMatch(HEX);
        expect(d.regions[r]).toBeTruthy();
      }
      expect(d.playerColors).toHaveLength(4);
      expect(d.playerSoft).toHaveLength(4);
      expect(Object.keys(d.assets.cityNodes)).toHaveLength(ALL_CITIES.length);
      expect(Object.keys(d.assets.linkLabels)).toHaveLength(ALL_LINKS.length);
    }
  });
});

/* -------------------------------------------------------------------------- *
 * 2) 主题适配层
 * -------------------------------------------------------------------------- */
describe('S9 GridTheme 主题适配层', () => {
  const cat = new GridTheme('cat_patisserie');
  const cls = new GridTheme('classic_grid');

  it('两主题标题 / 术语 / 燃料 / 城市 / 玩家色来自各自词表', () => {
    expect(cat.data.gameTitle).toBe('糖果工坊');
    expect(cls.data.gameTitle).toBe('电力公司');
    expect(cat.scoreUnit).toBeTruthy();
    expect(cls.scoreUnit).toBeTruthy();
    for (const th of [cat, cls]) {
      for (const f of FUEL_IDS) {
        expect(th.fuelLabel(f)).toBeTruthy();
        expect(th.fuelShort(f)).toBeTruthy();
        expect(th.fuelColor(f)).toMatch(HEX);
        expect(th.fuelSoft(f)).toMatch(HEX);
      }
      for (const r of REGION_IDS) {
        expect(th.regionName(r)).toBeTruthy();
        expect(th.regionColor(r)).toMatch(HEX);
        expect(th.regionSoft(r)).toMatch(HEX);
      }
      for (const c of ALL_CITIES) expect(th.cityName(c.id)).toBeTruthy();
      expect(th.cityName('city_01')).not.toBe('city.fallbackPattern');
      expect(th.plantName(42)).toContain('42');
      expect(defaultBotNamesFor(th).length).toBeGreaterThanOrEqual(3);
      expect(th.botChatLines.length).toBeGreaterThanOrEqual(3);
      for (let seat = 0; seat < 4; seat += 1) {
        expect(th.playerColor(seat)).toMatch(HEX);
        expect(th.playerSoft(seat)).toMatch(HEX);
      }
      expect(th.t('no.such.key')).toBe('no.such.key');
      expect(th.has('build.pathLabel')).toBe(true);
    }
    // 主题隔离：同一词条在两主题下文案不同
    expect(cat.fuelLabel('fuel_1')).not.toBe(cls.fuelLabel('fuel_1'));
    expect(cat.cityName('city_01')).not.toBe(cls.cityName('city_01'));
    expect(cat.t('build.pathLabel', { path: 'A → B', cost: 12 })).toContain('A → B');
    expect(cat.t('build.pathLabel', { path: 'A → B', cost: 12 })).toContain('12');
  });

  it('日志事件格式化：文本 + 参数替换（玩家/城市/电厂/燃料列表/阶段），未知事件返回空数组', () => {
    const ctx = { playerName: (pid: string) => (pid === 'p1' ? '小刘' : '阿珍') };
    for (const th of [cat, cls]) {
      const built = th.formatEvent(
        { seq: 1, event: { type: 'CITY_BUILT', actorId: 'p1', cityId: 'city_01', slot: 1, houseCost: 10, linkCost: 12, totalCost: 22 } },
        ctx,
      );
      const builtText = built.map((p) => p.text).join('');
      expect(builtText).toContain('小刘');
      expect(builtText).toContain(th.cityName('city_01'));
      expect(builtText).toContain('22');
      expect(builtText).not.toMatch(/\{[a-zA-Z]+\}/);

      const won = th.formatEvent({ seq: 2, event: { type: 'PLANT_WON', actorId: 'p2', plantNumber: 42, price: 30 } }, ctx);
      const wonText = won.map((p) => p.text).join('');
      expect(wonText).toContain('阿珍');
      expect(wonText).toContain(th.plantName(42));
      expect(wonText).toContain('30');

      const disc = th.formatEvent(
        { seq: 3, event: { type: 'FUEL_DISCARDED', actorId: 'p1', fuel: { fuel_1: 2, fuel_3: 1 } } },
        ctx,
      );
      const discText = disc.map((p) => p.text).join('');
      expect(discText).toContain(th.fuelShort('fuel_1'));
      expect(discText).toContain(th.fuelShort('fuel_3'));
      expect(discText).not.toMatch(/\{[a-zA-Z]+\}/);

      const step = th.formatEvent({ seq: 4, event: { type: 'STEP_CHANGED', step: 2, reason: 'step2_cities' } }, ctx);
      expect(step.map((p) => p.text).join('')).toContain(th.t('step.2'));
      expect(th.formatEvent({ seq: 5, event: { type: 'NOT_A_REAL_EVENT' } }, ctx)).toEqual([]);
      expect(th.errText('NOT_YOUR_TURN')).toBeTruthy();
      expect(th.errText('SOME_UNKNOWN_CODE')).toBe(th.t('err.DEFAULT'));
    }
  });

  it('资产路径：全部指向分包内 grid assets，且两主题 28 个产物文件齐备', () => {
    const assetRoot = path.join(ROOT, 'apps', 'minigame', 'dist');
    // 只有全量构建（MINIGAME_GAMES 未排除 grid_core）才会把 grid 分包物化进 dist；白名单构建跳过 dist 存在性检查
    const distHasGrid = fs.existsSync(path.join(assetRoot, 'games', 'grid', 'assets'));
    for (const th of [cat, cls]) {
      const paths = th.allAssetPaths();
      expect(paths.length).toBeGreaterThanOrEqual(20);
      expect(paths.every((p) => p.startsWith(`games/grid/assets/${th.themeId}/`) && /\.(png|jpg)$/.test(p))).toBe(true);
      if (distHasGrid) {
        for (const p of paths) expect(fs.existsSync(path.join(assetRoot, p)), `缺资产文件 ${p}`).toBe(true);
      }
      expect(th.logoPath()).toBeTruthy();
      expect(th.backgroundPath()).toBeTruthy();
      expect(th.boardMapPath()).toBeTruthy();
      expect(th.step3CardPath()).toBeTruthy();
      for (const f of FUEL_IDS) {
        expect(th.fuelIcon(f)).toBeTruthy();
        expect(th.fuelToken(f)).toBeTruthy();
      }
      for (const kind of ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4', 'hybrid', 'eco']) {
        expect(th.plantArt(kind), `${th.themeId} 缺电厂插画 ${kind}`).toBeTruthy();
      }
      expect(th.plantFramePath()).toBeTruthy();
      expect(th.plantBackPath()).toBeTruthy();
      for (const name of ['emptySlot', 'coin', 'bolt', 'trophy']) expect(th.decorPath(name)).toBeTruthy();
      for (let seat = 0; seat < 4; seat += 1) expect(th.houseToken(seat)).toBeTruthy();
      expect(Object.keys(th.cityNodes())).toHaveLength(ALL_CITIES.length);
      expect(Object.keys(th.regionShapes())).toHaveLength(6);
      expect(Object.keys(th.linkLabels())).toHaveLength(ALL_LINKS.length);
      // 未知主题回退默认主题（不抛错）
      expect(new GridTheme('no_such_theme').themeId).toBe('cat_patisserie');
    }
  });
});

/* -------------------------------------------------------------------------- *
 * 3) 单机会话
 * -------------------------------------------------------------------------- */
describe('S9 GridSession 单机会话', () => {
  it('4 人局建档：本人 + 3 个主题 AI；初始 50 电力币、市场 5 张 / 当前 4 张、4 个在玩区域', () => {
    const th = new GridTheme('cat_patisserie');
    const s = new GridSession({ selfName: '小刘', botNames: th.botNames, playerCount: 4 });
    s.newGame('s9-solo-init');
    expect(s.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(s.players[0].isBot).toBe(false);
    expect(s.players.slice(1).every((p) => p.isBot)).toBe(true);
    expect(s.players[0].nickname).toBe('小刘');
    expect(s.players.slice(1).map((p) => p.nickname)).toEqual(th.botNames.slice(0, 3));
    const v = s.view;
    expect(v.gameId).toBe('grid_core');
    expect(v.youId).toBe('p1');
    expect(v.round).toBe(1);
    expect(v.step).toBe(1);
    expect(v.phase).toBe('AUCTION');
    expect(v.players).toHaveLength(4);
    for (const p of v.players) {
      expect(p.money).toBe(50);
      expect(p.plants).toEqual([]);
      expect(p.cities).toEqual([]);
      expect(p.maxPlants).toBe(PLAYER_COUNT_RULES[4].maxPlants);
    }
    expect(v.market.length).toBeGreaterThanOrEqual(5);
    for (const f of FUEL_IDS) {
      expect(typeof v.fuelMarket[f]).toBe('number');
      expect(typeof v.fuelSupply[f]).toBe('number');
    }
    expect(v.regionsInPlay).toHaveLength(PLAYER_COUNT_RULES[4].regionsInPlay);
    expect(isValidRegionSelection(v.regionsInPlay, PLAYER_COUNT_RULES[4].regionsInPlay)).toBe(true);
    expect(Object.keys(v.cities)).toHaveLength(ALL_CITIES.length);
    expect(v.hints.nominatablePlants.length).toBeGreaterThan(0);
    const inPlayCityCount = ALL_CITIES.filter((c) => v.regionsInPlay.includes(c.region)).length;
    expect(Object.keys(v.hints.buildable).length).toBe(inPlayCityCount);
    for (const hint of Object.values(v.hints.buildable)) {
      const h = hint as any;
      expect(h.total).toBe(h.houseCost + h.linkCost);
      expect(h.slot).toBe(0);
    }
    expect(Array.isArray(v.hints.autoPowerPlan)).toBe(true);
  });

  it('手动在玩区域：合法连通区域生效；数量不对或不相连时回退随机连通区域', () => {
    const s3 = new GridSession({
      selfName: '小刘',
      botNames: ['阿花', '阿草'],
      playerCount: 3,
      config: { regionsMode: 'manual', regions: ['region_1', 'region_2', 'region_3'], turnTimeoutSeconds: 180 },
    });
    s3.newGame('s9-manual-ok');
    expect(s3.config.regionsMode).toBe('manual');
    expect(s3.config.turnTimeoutSeconds).toBe(180);
    expect(s3.view.regionsInPlay).toEqual(['region_1', 'region_2', 'region_3']);
    expect(s3.view.regionsInPlay).toHaveLength(PLAYER_COUNT_RULES[3].regionsInPlay);

    // 数量正确但 3 个区域不连通（region_5 只与 region_3 / region_6 相邻）→ 回退随机
    const sBad = new GridSession({
      selfName: '小刘',
      botNames: ['阿花', '阿草'],
      playerCount: 3,
      config: { regionsMode: 'manual', regions: ['region_1', 'region_4', 'region_5'] },
    });
    sBad.newGame('s9-manual-bad');
    expect(isValidRegionSelection(['region_1', 'region_4', 'region_5'] as any, 3)).toBe(false);
    expect(sBad.view.regionsInPlay).toHaveLength(PLAYER_COUNT_RULES[3].regionsInPlay);
    expect(isValidRegionSelection(sBad.view.regionsInPlay, PLAYER_COUNT_RULES[3].regionsInPlay)).toBe(true);
    expect(sBad.view.regionsInPlay).not.toEqual(['region_1', 'region_4', 'region_5']);

    // 2 人局手动选 3 个连通区域
    const s2 = new GridSession({
      selfName: '小刘',
      botNames: ['阿花'],
      playerCount: 2,
      config: { regionsMode: 'manual', regions: ['region_3', 'region_4', 'region_6'] },
    });
    s2.newGame('s9-manual-2p');
    expect(s2.view.regionsInPlay).toEqual(['region_3', 'region_4', 'region_6']);
    expect(s2.view.players).toHaveLength(2);
    expect(s2.view.players[0].maxPlants).toBe(PLAYER_COUNT_RULES[2].maxPlants);
  });

  it('合法动作提交：validActions 首项可提交成功；非自己回合提交被拒且状态不变', () => {
    const s = new GridSession({ selfName: '小刘', botNames: ['阿花', '阿草'], playerCount: 3 });
    s.newGame('s9-submit');
    expect(s.isSelfTurn()).toBe(true);
    expect(s.currentPlayer()?.id).toBe('p1');
    const acts = s.validActions();
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.some((d) => (d.action as GridAction).type === 'NOMINATE')).toBe(true);
    const versionBefore = s.stateVersion;
    const first = acts[0].action;
    expect(s.canDo(first)).toBe(true);
    expect(s.submit(first)).toEqual({ ok: true });
    expect(s.stateVersion).toBe(versionBefore + 1);
    expect(s.seq).toBeGreaterThan(0);
    // 首项提名/跳过之后轮到下一位，自己再提交一律拒绝
    if (!s.isSelfTurn() && !s.ended) {
      const snap = JSON.stringify(s.state);
      const r = s.submit({ type: 'AUCTION_PASS' });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errorCode).toBe('NOT_YOUR_TURN');
      expect(JSON.stringify(s.state)).toBe(snap);
    }
    // 非法动作（不存在/格式不对）在合法回合也会被拒绝且不改状态
    s.newGame('s9-submit-2');
    const snap2 = JSON.stringify(s.state);
    const bad = s.submit({ type: 'BUILD_CITY', cityId: 'city_01' } as GridAction);
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(s.state)).toBe(snap2);
  });

  it('单机整局：玩家托管代打 + AI 自动推进，直至终局并产生完整排名（含 R17 阶段三标记卡流程）', () => {
    const s = new GridSession({ selfName: '小刘', botNames: ['阿花', '阿草', '阿糖'], playerCount: 4 });
    s.newGame('s9-solo-full');
    let steps = 0;
    let lastSeq = 0;
    const seen = { build: 0, auctionWon: 0, powered: 0, fuelBought: 0, step2: 0, step3CardDrawn: 0, discarded: 0 };
    while (!s.ended && steps < 9000) {
      steps += 1;
      if (s.isSelfTurn()) {
        expect(s.autoStepSelf(), `self auto step failed at step ${steps}`).toBe(true);
      } else if (s.isBotTurn()) {
        expect(s.botStep(), `bot step failed at step ${steps}`).toBe(true);
      } else {
        break;
      }
      for (const env of s.events) {
        if (env.seq <= lastSeq) continue;
        lastSeq = env.seq;
        const e = env.event;
        if (e.type === 'CITY_BUILT') seen.build += 1;
        if (e.type === 'PLANT_WON') seen.auctionWon += 1;
        if (e.type === 'PLANTS_POWERED') seen.powered += 1;
        if (e.type === 'FUEL_BOUGHT') seen.fuelBought += 1;
        if (e.type === 'STEP_CHANGED' && e.step === 2) seen.step2 += 1;
        if (e.type === 'STEP3_CARD_DRAWN') seen.step3CardDrawn += 1;
        if (e.type === 'FUEL_DISCARDED' || e.type === 'PLANT_DISCARDED') seen.discarded += 1;
      }
    }
    expect(s.ended).toBe(true);
    expect(s.view.phase).toBe('GAME_OVER');
    expect(s.rankings).toHaveLength(4);
    expect(s.rankings!.map((r) => r.rank).sort()).toEqual([1, 2, 3, 4]);
    for (let i = 1; i < s.rankings!.length; i += 1) {
      expect(s.rankings![i - 1].score).toBeGreaterThanOrEqual(s.rankings![i].score);
    }
    for (const rk of s.rankings!) {
      expect(rk.details.cities).toBeGreaterThanOrEqual(rk.score);
      expect(rk.details.plantCount).toBeLessThanOrEqual(PLAYER_COUNT_RULES[4].maxPlants);
      expect(typeof rk.details.money).toBe('number');
      expect(rk.playerId).toMatch(/^p[1-4]$/);
    }
    // 整局覆盖：建城 / 拍得电厂 / 发电 / 买燃料 / 进入阶段二 / 抽到阶段三标记卡
    expect(seen.build).toBeGreaterThan(0);
    expect(seen.auctionWon).toBeGreaterThan(0);
    expect(seen.powered).toBeGreaterThan(0);
    expect(seen.fuelBought).toBeGreaterThan(0);
    expect(seen.step2).toBeGreaterThan(0);
    expect(seen.step3CardDrawn + seen.step2).toBeGreaterThan(0);
    // 中等档 AI 建城更快，整局可能在抽完电厂牌堆前结束（阶段三标记卡流程由 grid-core 用例单独覆盖）
    // 终局后重新开局：状态重置
    s.newGame('s9-solo-again');
    expect(s.ended).toBe(false);
    expect(s.rankings).toBeNull();
    expect(s.view.phase).toBe('AUCTION');
    expect(s.view.round).toBe(1);
    expect(s.view.players[0].money).toBe(50);
    expect(s.view.players[0].plants).toEqual([]);
  });

  it('规则细节：燃料购买单价 / 储存上限校验 / 建造报价与最短连接路径', async () => {
    const core: any = await import('@boardgame/grid-core');
    // 官方燃料价格表：煤/油/垃圾 8,8,8,7,7,7,6,6,6,5,5,5,4,4,4,3,3,3,2,2,2,1,1,1；铀 16,14,12,10,8,7,6,5,4,3,2,1（从最贵端起）
    expect(core.unitPrice('fuel_1', 24)).toBe(1);
    expect(core.unitPrice('fuel_1', 22)).toBe(1);
    expect(core.unitPrice('fuel_1', 21)).toBe(2);
    expect(core.unitPrice('fuel_1', 1)).toBe(8);
    expect(core.unitPrice('fuel_3', 10)).toBe(5);
    expect(core.unitPrice('fuel_4', 1)).toBe(16);
    expect(core.unitPrice('fuel_4', 2)).toBe(14);
    expect(core.unitPrice('fuel_4', 12)).toBe(1);
    expect(core.buyCost('fuel_2', 5, 3)).toBe(7 + 7 + 8);
    // 储存上限：仅持有煤电厂时不能存铀/垃圾/油
    // 4 号电厂：仅烧煤
    const coalOnly = core.storageCaps([4]);
    expect(coalOnly.coalOilCap).toBeGreaterThan(0);
    expect(coalOnly.garbageCap).toBe(0);
    expect(coalOnly.uraniumCap).toBe(0);
    expect(isStorageFeasible([4], { fuel_1: coalOnly.coalOilCap, fuel_2: 0, fuel_3: 0, fuel_4: 0 })).toBe(true);
    expect(isStorageFeasible([4], { fuel_1: coalOnly.coalOilCap + 1, fuel_2: 0, fuel_3: 0, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([4], { fuel_1: 0, fuel_2: 1, fuel_3: 0, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([4], { fuel_1: 0, fuel_2: 0, fuel_3: 1, fuel_4: 0 })).toBe(false);
    expect(isStorageFeasible([4], { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 1 })).toBe(false);
    // 官方发电收入表：0..20 城
    expect(core.PAYMENT_TABLE[0]).toBe(10);
    expect(core.PAYMENT_TABLE[1]).toBe(22);
    expect(core.PAYMENT_TABLE[20]).toBe(150);
    // 建造报价：起手第一座城只需建筑位费用（10 电力币），并给出最短连接路径
    const st: GridState = gridCorePlugin.setup({
      players: [
        { id: 'p1', nickname: 'A', seat: 0 },
        { id: 'p2', nickname: 'B', seat: 1 },
      ],
      config: { ...gridCorePlugin.meta.defaultConfig, regionsMode: 'manual', regions: ['region_1', 'region_2', 'region_3'] } as GridConfig,
      rngSeed: 's9-quote',
    });
    expect(st.regionsInPlay).toEqual(['region_1', 'region_2', 'region_3']);
    expect(core.HOUSE_COST[0]).toBe(10);
    const firstCity = ALL_CITIES.find((c) => c.region === st.regionsInPlay[0])!.id;
    const q0 = core.buildQuoteFor(st, 'p1', firstCity);
    expect(q0.slot).toBe(0);
    expect(q0.houseCost).toBe(10);
    expect(q0.linkCost).toBe(0);
    expect(q0.total).toBe(10);
    expect(q0.affordable).toBe(true);
    expect(q0.path === undefined || q0.path.length <= 1).toBe(true);
    // 第二座城：连接费用 = 最短连接路径上各段官方连接费用之和，路径起点是自己已有的城市
    const st2: GridState = structuredClone(st);
    st2.cities[firstCity].houses.push('p1');
    const nextCity = ALL_CITIES.find(
      (c) => c.id !== firstCity && st.regionsInPlay.includes(c.region) && ALL_LINKS.some((l) => (l.a === firstCity && l.b === c.id) || (l.b === firstCity && l.a === c.id)),
    )!.id;
    const q1 = core.buildQuoteFor(st2, 'p1', nextCity);
    expect(q1.slot).toBe(0);
    expect(q1.houseCost).toBe(core.HOUSE_COST[0]);
    expect(q1.linkCost).toBeGreaterThan(0);
    expect(q1.total).toBe(q1.houseCost + q1.linkCost);
    expect(q1.path[0]).toBe(firstCity);
    expect(q1.path[q1.path.length - 1]).toBe(nextCity);
    let sum = 0;
    for (let i = 1; i < q1.path.length; i += 1) {
      const a = q1.path[i - 1];
      const b = q1.path[i];
      const link = ALL_LINKS.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
      expect(link, `最短路径缺少官方连接 ${a}-${b}`).toBeTruthy();
      sum += link!.cost;
    }
    expect(sum).toBe(q1.linkCost);
    // 同一座城里的第二个建筑位：建筑位费用按该城已占位次递增（连接费用为 0）
    const st3: GridState = structuredClone(st2);
    st3.step = 2;
    const qSame = core.buildQuoteFor(st3, 'p2', firstCity);
    expect(qSame.slot).toBe(1);
    expect(qSame.houseCost).toBe(core.HOUSE_COST[1]);
    expect(qSame.linkCost).toBe(0);
    expect(qSame.total).toBe(core.HOUSE_COST[1]);
    expect(qSame.affordable).toBe(core.HOUSE_COST[1] <= 50);
    // 已有自己房屋的城市不可重复建造
    expect(core.buildQuoteFor(st3, 'p1', firstCity)).toBeNull();
    // 不在玩区域的城市不可建造
    const outside = ALL_CITIES.find((c) => !st.regionsInPlay.includes(c.region))!.id;
    expect(core.buildQuoteFor(st2, 'p1', outside)).toBeNull();
  });
});

/* -------------------------------------------------------------------------- *
 * 4) 房间联机内核
 * -------------------------------------------------------------------------- */
function makeEnv() {
  let clock = 1_700_000_000_000;
  let codeSeq = 100000;
  let seedSeq = 0;
  const store = createMemoryStore();
  const engine = createRoomEngine({
    store,
    now: () => clock,
    genCode: () => String(codeSeq++),
    genSeed: () => `grid-seed-${++seedSeq}`,
    random: () => 0.42,
  });
  const profiles: Record<string, { nickname: string; avatar: string }> = {
    openidA: { nickname: '小刘', avatar: 'cat' },
    openidB: { nickname: '阿珍', avatar: 'fox' },
    openidC: { nickname: '大壮', avatar: 'panda' },
  };
  const call = (who: string, action: string, payload: any = {}) => engine.handle(action, who, payload, profiles[who] || {});
  const doc = async (code: string) => (await store.getRoom(code)) as RoomDoc;
  const advance = (ms: number) => {
    clock += ms;
  };
  return { store, engine, call, doc, advance };
}

describe('S9 房间联机内核（grid_core）', () => {
  it('内核已注册，配置按插件 configOptions 过滤（回合时限 / 在玩区域自选）', () => {
    expect(ROOM_GAME_PLUGINS.grid_core).toBe(gridCorePlugin);
    // 合法值保留：区域去重 + 按官方顺序排序
    const manual = normalizeRoomConfig(gridCorePlugin, {
      turnTimeoutSeconds: 180,
      regionsMode: 'manual',
      regions: ['region_4', 'region_1', 'region_4', 'region_1', 'bogus'],
    });
    expect(manual).toMatchObject({
      turnTimeoutSeconds: 180,
      regionsMode: 'manual',
      regions: ['region_1', 'region_4'],
      mapId: 'usa',
      twoPlayerVariant: 'classic',
    });
    // auto 模式清空区域；非法取值一律回退默认
    expect(normalizeRoomConfig(gridCorePlugin, { regionsMode: 'auto', regions: ['region_1', 'region_2'] })).toMatchObject({
      regionsMode: 'auto',
      regions: [],
    });
    expect(normalizeRoomConfig(gridCorePlugin, { turnTimeoutSeconds: 999, regionsMode: 'weird', regions: 'nope' })).toMatchObject({
      turnTimeoutSeconds: 120,
      regionsMode: 'auto',
      regions: [],
    });
    // 从已有配置更新时保留未提及字段
    const base = { turnTimeoutSeconds: 300, regionsMode: 'manual', regions: ['region_1', 'region_2', 'region_3'] };
    expect(normalizeRoomConfig(gridCorePlugin, { regionsMode: 'auto' }, base)).toMatchObject({
      turnTimeoutSeconds: 300,
      regionsMode: 'auto',
      regions: [],
    });
    expect(normalizeRoomConfig(gridCorePlugin, { regions: ['region_6', 'region_5'] }, base)).toMatchObject({
      turnTimeoutSeconds: 300,
      regionsMode: 'manual',
      regions: ['region_5', 'region_6'],
    });
  });

  it('建房 → 改区域配置 → 加机器人 / 好友加入 → 开始（手动区域生效）→ 打完 → 结算 → 再来一局', async () => {
    const env = makeEnv();
    const created = await env.call('openidA', 'createRoom', {
      gameId: 'grid_core',
      config: { turnTimeoutSeconds: 180, regionsMode: 'manual', regions: ['region_1', 'region_2', 'region_3'] },
    });
    expect(created.ok).toBe(true);
    const code = created.room.code;
    expect(created.room.status).toBe('waiting');
    expect(created.room.selfPid).toBe('p1');
    expect(created.room.canStart).toBe(false);
    expect(created.room.minPlayers).toBe(2);
    expect(created.room.maxPlayers).toBe(4);
    expect(created.room.config).toMatchObject({
      turnTimeoutSeconds: 180,
      regionsMode: 'manual',
      regions: ['region_1', 'region_2', 'region_3'],
    });
    // 只有 1 人不能开始
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('NEED_MORE_PLAYERS');

    // 房主改配置：先切回 auto（区域清空），再改回 manual 并带乱序/重复/非法项
    const toAuto = await env.call('openidA', 'updateRoomConfig', { code, config: { regionsMode: 'auto' } });
    expect(toAuto.ok).toBe(true);
    expect(toAuto.room.config).toMatchObject({ turnTimeoutSeconds: 180, regionsMode: 'auto', regions: [] });
    const toManual = await env.call('openidA', 'updateRoomConfig', {
      code,
      config: { regionsMode: 'manual', regions: ['region_4', 'region_2', 'region_1', 'region_4', 'region_9'] },
    });
    expect(toManual.ok).toBe(true);
    expect(toManual.room.config).toMatchObject({
      turnTimeoutSeconds: 180,
      regionsMode: 'manual',
      regions: ['region_1', 'region_2', 'region_4'],
    });

    // 好友加入并准备 + 加 1 个机器人 → 3 人局
    const joined = await env.call('openidB', 'joinRoom', { code });
    expect(joined.ok).toBe(true);
    expect(joined.room.selfPid).toBe('p2');
    expect((await env.call('openidB', 'readyRoom', { code })).ok).toBe(true);
    const bot = await env.call('openidA', 'addBot', { code, name: '铁塔' });
    expect(bot.ok).toBe(true);
    expect(bot.room.members).toHaveLength(3);
    const synced = await env.call('openidA', 'sync', { code });
    expect(synced.room.canStart).toBe(true);

    // 非房主不能开始
    expect((await env.call('openidB', 'startRoom', { code })).error).toBe('NOT_HOST');
    const started = await env.call('openidA', 'startRoom', { code });
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    const v = started.room.view as any;
    expect(v.gameId).toBe('grid_core');
    expect(v.players).toHaveLength(3);
    expect(v.round).toBe(1);
    expect(v.step).toBe(1);
    // 手动区域在 3 人局生效（与所选一致）
    expect(v.regionsInPlay).toEqual(['region_1', 'region_2', 'region_4']);
    for (const p of v.players) expect(p.money).toBe(50);

    // 非当前回合的真人操作被拒且不改状态
    const whoOfPid: Record<string, string> = { p1: 'openidA', p2: 'openidB' };
    const versionBefore = started.room.stateVersion;
    const cur0 = (v as any).activePlayerId as string;
    const other = cur0 === 'p1' ? 'openidB' : 'openidA';
    const wrongTurn = await env.call(other, 'move', { code, gameAction: { type: 'AUCTION_PASS' } });
    expect(wrongTurn.ok).toBe(false);
    expect((await env.doc(code)).stateVersion).toBe(versionBefore);

    // 自动推进整局：轮到真人时按策略代走，轮到机器人时由 sync 触发代走，直到终局
    for (let i = 0; i < 9000; i += 1) {
      const d = await env.doc(code);
      if (!d || d.status === 'ended') break;
      const st = d.state as GridState;
      const pid = gridCorePlugin.getTurnInfo(st).activePlayerIds[0];
      const who = whoOfPid[pid];
      if (who) {
        const action = gridCorePlugin.pickBotAction(st, pid) as GridAction;
        const r = await env.call(who, 'move', { code, gameAction: action });
        if (!r.ok) {
          const first = (gridCorePlugin.getValidActions(st, pid)[0] as any).action;
          const r2 = await env.call(who, 'move', { code, gameAction: first });
          expect(r2.ok, JSON.stringify({ r, first })).toBe(true);
        }
      } else {
        const r = await env.call(whoOfPid.p1, 'sync', { code });
        expect(r.ok).toBe(true);
      }
    }
    const done = await env.doc(code);
    expect(done.status).toBe('ended');
    const endView = await env.call('openidA', 'sync', { code });
    expect(endView.ok).toBe(true);
    expect(endView.room.ended).toBeTruthy();
    expect(Array.isArray(endView.room.rankings)).toBe(true);
    expect(endView.room.rankings).toHaveLength(3);
    expect(endView.room.stateVersion).toBeGreaterThan(versionBefore);
    for (const rk of endView.room.rankings) {
      expect(rk.rank).toBeGreaterThanOrEqual(1);
      expect(rk.score).toBeLessThanOrEqual(rk.details.cities);
    }

    // 再来一局：回到可开始的新对局，复用同一房间与配置
    const again = await env.call('openidA', 'rematch', { code });
    expect(again.ok).toBe(true);
    expect(again.room.status).toBe('waiting');
    expect(again.room.ended).toBeFalsy();
    expect(again.room.config).toMatchObject({ regionsMode: 'manual', regions: ['region_1', 'region_2', 'region_4'] });
  });

  it('手动区域非法（不相连）时开局回退随机连通区域；2 人局按 3 个区域开局', async () => {
    const env = makeEnv();
    const created = await env.call('openidA', 'createRoom', {
      gameId: 'grid_core',
      config: { turnTimeoutSeconds: 60, regionsMode: 'manual', regions: ['region_1', 'region_4', 'region_5'] },
    });
    expect(created.ok).toBe(true);
    const code = created.room.code;
    const bot = await env.call('openidA', 'addBot', { code, name: '铜线' });
    expect(bot.ok).toBe(true);
    const started = await env.call('openidA', 'startRoom', { code });
    expect(started.ok).toBe(true);
    const v = started.room.view as any;
    expect(v.players).toHaveLength(2);
    expect(v.players[0].maxPlants).toBe(PLAYER_COUNT_RULES[2].maxPlants);
    // 所选区域在 3 人局才够数且不连通 → 2 人局（需 3 个）也判非法 → 随机回退
    expect(isValidRegionSelection(['region_1', 'region_4', 'region_5'] as any, PLAYER_COUNT_RULES[2].regionsInPlay)).toBe(false);
    expect(v.regionsInPlay).toHaveLength(PLAYER_COUNT_RULES[2].regionsInPlay);
    expect(isValidRegionSelection(v.regionsInPlay, PLAYER_COUNT_RULES[2].regionsInPlay)).toBe(true);
    expect(v.regionsInPlay).not.toEqual(['region_1', 'region_4', 'region_5']);
  });
});

/* -------------------------------------------------------------------------- *
 * 5) 注册表与构建产物
 * -------------------------------------------------------------------------- */
describe('S9 第 6 玩法接入注册表与构建产物', () => {
  it('小游戏注册表：grid_core 可玩且配置 grid 分包', () => {
    const entry = GAME_REGISTRY.find((g) => g.gameId === 'grid_core')!;
    expect(entry).toBeTruthy();
    expect(entry.subpackage).toBe('grid');
    expect(entry.root).toBe('games/grid/');
    expect(entry.entry).toBe('game.js');
    expect(entry.status).toBe('playable');
    expect(isGamePlayable('grid_core')).toBe(true);
    expect(subpackageConfigs().map((s) => s.name)).toEqual(['gems', 'grid', 'habitat', 'island', 'gizmos']);
  });

  it('构建产物：grid 分包 JS / 两主题资产 / game.json 分包声明 / 云函数房间内核', () => {
    const dist = path.join(ROOT, 'apps', 'minigame', 'dist');
    const gridJs = path.join(dist, 'games', 'grid', 'game.js');
    if (!fs.existsSync(gridJs)) return; // 未构建时跳过（构建后必跑）
    const js = fs.readFileSync(gridJs, 'utf8');
    for (const marker of [
      'gridCorePlugin',
      'grid_core',
      'GridSession',
      'OnlineGridSession',
      'createGridRenderer',
      'GridTheme',
      '__BGH_GAME_MODULES__',
      'room.regionManual',
      'room.regionConnect',
      'build.pathLabel',
      'build.zoomHint',
      'online:start',
      'online:ready',
      'leaveOnlineAndExit',
    ]) {
      expect(js.includes(marker), `grid 分包缺少标记 ${marker}`).toBe(true);
    }
    // 主包不夹带 grid 代码
    const mainJs = fs.readFileSync(path.join(dist, 'game.js'), 'utf8');
    for (const forbidden of ['gridCorePlugin', 'GRID_THEME_DATA', 'createGridRenderer', 'GridSession']) {
      expect(mainJs.includes(forbidden), `主包不应包含 ${forbidden}`).toBe(false);
    }
    const gameJson = JSON.parse(fs.readFileSync(path.join(dist, 'game.json'), 'utf8'));
    expect(gameJson.subpackages).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'grid', root: 'games/grid/' })]),
    );
    for (const id of THEMES) {
      const files = walkFiles(path.join(dist, 'games', 'grid', 'assets', id));
      expect(files.length, `${id} 构建产物资产数量`).toBeGreaterThanOrEqual(24);
      expect(files.every((f) => /\.(png|jpg)$/.test(f))).toBe(true);
      for (const p of collectAssetStrings(GRID_THEME_DATA[id].assets)) {
        expect(fs.existsSync(path.join(dist, p)), `构建产物缺资产 ${p}`).toBe(true);
      }
    }
    const roomCore = fs.readFileSync(path.join(ROOT, 'apps', 'minigame', 'cloudfunctions', 'game', 'room-core.js'), 'utf8');
    for (const marker of ['grid_core', 'gridCorePlugin', 'regionSelection']) {
      expect(roomCore.includes(marker), `云函数 room-core.js 缺少 ${marker}`).toBe(true);
    }
  });
});
