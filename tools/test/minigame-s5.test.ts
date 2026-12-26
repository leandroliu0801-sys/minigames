/**
 * S5 回归测试（tools/test 下被根 vitest 收录）
 * 覆盖：
 *  1) 玩法注册表（5 款玩法、gems 可玩、其余 soon、subpackages 配置）；
 *  2) gems 分包主题适配层（两套主题词表 / 卡名 / 顾客名 / 日志模板渲染为文本+内联资源片段 / 未知主题回退）；
 *  3) 只读 fixture（初始 / 中盘 / 终局 三张真实内核盘面：确定性、关键条件、预留卡可见）；
 *  4) GameShell 布局（三机型无重叠、底部面板与演示条不压安全区）；
 *  （S6 起分包渲染器改为可交互真实对局，冒烟测试迁移到 minigame-s6.test.ts）
 */
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GAME_REGISTRY, getGameEntry, isGamePlayable, subpackageConfigs } from '../../apps/minigame/src/registry.ts';
import { computeGameShellLayout } from '../../apps/minigame/src/platform/game-shell.ts';
import { GemsTheme, totalRes } from '../../apps/minigame/src/games/gems/theme.ts';
import { buildGemsFixtures, cardById } from '../../apps/minigame/src/games/gems/fixtures.ts';

const ROOT = path.resolve(__dirname, '../..');

/* -------------------------------------------------------------------------- *
 * 1) 注册表
 * -------------------------------------------------------------------------- */
describe('S5 玩法注册表', () => {
  it('登记 2 主题 × 5 桌游：gems_core / gizmos_core / grid_core / habitat_core 可玩，其余 soon', () => {
    expect(GAME_REGISTRY.map((g) => g.gameId)).toEqual(['gems_core', 'grid_core', 'habitat_core', 'island_core', 'gizmos_core']);
    expect(isGamePlayable('gems_core')).toBe(true);
    expect(isGamePlayable('gizmos_core')).toBe(true);
    expect(isGamePlayable('grid_core')).toBe(true);
    expect(isGamePlayable('habitat_core')).toBe(true);
    expect(isGamePlayable('island_core')).toBe(true);
    expect(isGamePlayable('unknown')).toBe(false);
    const habitat = getGameEntry('habitat_core');
    expect(habitat && habitat.subpackage).toBe('habitat');
    expect(habitat && habitat.root).toBe('games/habitat/');
    expect(habitat && habitat.entry).toBe('game.js');
    const gems = getGameEntry('gems_core');
    expect(gems && gems.subpackage).toBe('gems');
    expect(gems && gems.root).toBe('games/gems/');
    expect(gems && gems.entry).toBe('game.js');
    const gizmos = getGameEntry('gizmos_core');
    expect(gizmos && gizmos.subpackage).toBe('gizmos');
    expect(gizmos && gizmos.root).toBe('games/gizmos/');
    expect(gizmos && gizmos.entry).toBe('game.js');
    const grid = getGameEntry('grid_core');
    expect(grid && grid.subpackage).toBe('grid');
    expect(grid && grid.root).toBe('games/grid/');
    expect(grid && grid.entry).toBe('game.js');
    const island = getGameEntry('island_core');
    expect(island && island.subpackage).toBe('island');
    expect(island && island.root).toBe('games/island/');
    expect(island && island.entry).toBe('game.js');
  });

  it('subpackageConfigs 只导出可玩玩法（game.json subpackages）', () => {
    expect(subpackageConfigs()).toEqual([
      { name: 'gems', root: 'games/gems/' },
      { name: 'grid', root: 'games/grid/' },
      { name: 'habitat', root: 'games/habitat/' },
      { name: 'island', root: 'games/island/' },
      { name: 'gizmos', root: 'games/gizmos/' },
    ]);
  });
});

/* -------------------------------------------------------------------------- *
 * 2) 主题适配层
 * -------------------------------------------------------------------------- */
describe('S5 gems 主题适配层', () => {
  const cat = new GemsTheme('cat_patisserie');
  const classic = new GemsTheme('classic_grid');

  it('两套主题词表互不相同（标题 / 计分单位 / 食材 / 顾客称谓 / 层名）', () => {
    expect(cat.data.gameTitle).toBe('喵喵甜品屋');
    expect(classic.data.gameTitle).toBe('璀璨宝石');
    expect(cat.scoreUnit).toBe('美味星');
    expect(classic.scoreUnit).toBe('声望');
    expect(cat.t('game.strip.patron')).toBe('美食家');
    expect(classic.t('game.strip.patron')).toBe('贵族');
    expect(cat.t('game.assets.reserved')).toBe('预留篮');
    expect(classic.t('game.assets.reserved')).toBe('预留匣');
    expect(cat.resLabel('wild')).toBe('金蜂蜜');
    expect(classic.resLabel('wild')).toBe('黄金');
    expect(cat.tierName('tier_1')).toBe('日常小点');
    expect(classic.tierName('tier_1')).toBe('矿脉');
    expect(cat.t('game.round', { round: 3 })).toBe('第 3 轮');
    expect(cat.t('game.finalBanner', { player: '栗子', score: 17, scoreUnit: cat.scoreUnit })).toBe('终局倒计时：栗子 已收集 17 美味星，本轮结束后结算！');
    expect(classic.t('game.finalBanner', { player: '栗子', score: 17, scoreUnit: classic.scoreUnit })).toBe('终局倒计时：栗子 已收得 17 声望，本轮结束后结算！');
  });

  it('卡名 / 顾客名按词表插值；未知主题回退默认主题', () => {
    const card = cardById('t3-01')!;
    expect(cat.cardName(card)).toContain('梦幻招牌');
    expect(classic.cardName(card)).toContain('皇室');
    const pn = cat.patronName('p-09');
    expect(pn.length).toBeGreaterThan(0);
    expect(classic.patronName('p-09').length).toBeGreaterThan(0);
    expect(classic.patronName('p-09')).not.toBe(pn);
    expect(new GemsTheme('no_such_theme').themeId).toBe('cat_patisserie');
  });

  it('日志模板渲染：烘焙 / 收集（内联资源图标）/ 预留（附赠金蜂蜜）/ 终局', () => {
    const ctx = { playerName: (pid: string) => (pid === 'p1' ? '小刘' : '小满'), cardById };
    const buy = cat.formatEvent({ seq: 1, event: { type: 'BUY_CARD', actorId: 'p1', cardId: 't2-01', tier: 'tier_2', points: 1 } }, ctx);
    const buyText = buy.map((p) => (p.kind === 'text' ? p.text : '[x]')).join('');
    expect(buyText).toContain('小刘');
    expect(buyText).toContain('精致蛋糕');
    expect(buyText).toContain('+1 美味星');

    const take = cat.formatEvent({ seq: 2, event: { type: 'TAKE_RESOURCES', actorId: 'p2', resources: { res_1: 1, res_4: 2 } } }, ctx);
    expect(take.filter((p) => p.kind === 'icon').length).toBe(2);
    expect(take.map((p) => (p.kind === 'text' ? p.text : `[${p.res}]`)).join('')).toContain('小满');

    const reserve = cat.formatEvent({ seq: 3, event: { type: 'RESERVE_CARD', actorId: 'p1', tier: 'tier_3', source: 'board', cardId: 't3-02', gainedWild: true } }, ctx);
    const reserveText = reserve.map((p) => (p.kind === 'text' ? p.text : `[${p.res}]`)).join('');
    expect(reserveText).toContain('金蜂蜜');

    const reserveDeck = cat.formatEvent({ seq: 4, event: { type: 'RESERVE_CARD', actorId: 'p1', tier: 'tier_2', source: 'deck', gainedWild: true } }, ctx);
    expect(reserveDeck.length).toBeGreaterThan(0);

    const fin = classic.formatEvent({ seq: 5, event: { type: 'FINAL_ROUND', actorId: 'p2', score: 16 } }, ctx);
    expect(fin.map((p) => (p.kind === 'text' ? p.text : '')).join('')).toContain('声望');
  });

  it('主题图片资产已物化到分包源码目录（路径 dist 相对 games/gems/assets → src/games/gems/assets）', () => {
    for (const th of [cat, classic]) {
      const paths = th.allAssetPaths();
      expect(paths.length).toBeGreaterThan(25);
      for (const p of paths) {
        expect(p.startsWith('games/gems/assets/')).toBe(true);
        const src = path.join(ROOT, 'apps/minigame/src/games', p.slice('games/'.length));
        expect(fs.existsSync(src), src).toBe(true);
      }
    }
    expect(cat.resIcon('res_1')).toContain('cat_patisserie');
    expect(classic.resIcon('res_1')).toContain('classic_grid');
    expect(cat.resIcon('res_1')).not.toBe(classic.resIcon('res_1'));
  });
});

/* -------------------------------------------------------------------------- *
 * 3) 只读 fixture
 * -------------------------------------------------------------------------- */
describe('S5 gems 只读 fixture（初始 / 中盘 / 终局）', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const a = buildGemsFixtures('小刘');
  const b = buildGemsFixtures('小刘');

  it('确定性与昵称无关盘面（同昵称两次生成一致；昵称写入我方玩家）', () => {
    expect(a.mid.view.boardCards).toEqual(b.mid.view.boardCards);
    expect(a.final.view.players.map((p) => p.points)).toEqual(b.final.view.players.map((p) => p.points));
    expect(a.initial.view.players[0].nickname).toBe('小刘');
    expect(a.initial.view.players.slice(1).map((p) => p.nickname)).toEqual(['小满', '栗子', '阿柚']);
  });

  it('初始：第 1 轮、4 人空资产、满甜品柜（12 张明牌 + 5 位顾客 + 盲盒 36/26/16）', () => {
    const f = a.initial;
    const v = f.view;
    expect(v.round).toBe(1);
    expect(v.phase).toBe('MAIN_ACTION');
    expect(v.finalRoundTriggered).toBe(false);
    expect(v.players.length).toBe(4);
    for (const p of v.players) {
      expect(p.points).toBe(0);
      expect(totalRes(p.resources)).toBe(0);
      expect(p.purchasedCards.length).toBe(0);
    }
    expect(v.patrons.length).toBe(5);
    for (const tier of ['tier_1', 'tier_2', 'tier_3'] as const) {
      expect(v.boardCards[tier].filter(Boolean).length).toBe(4);
    }
    expect(v.deckCounts).toEqual({ tier_1: 36, tier_2: 26, tier_3: 16 });
    expect(v.bank).toEqual({ res_1: 7, res_2: 7, res_3: 7, res_4: 7, res_5: 7, wild: 5 });
    expect(f.events.length).toBe(0);
  });

  it('中盘：轮到我方行动、已有甜品 / 预留 / 食材 / 常备，且场上有可购（绿框）与金蜂蜜可购（金框）', () => {
    const f = a.mid;
    const v = f.view;
    const me = v.players.find((p) => p.id === 'p1')!;
    expect(v.phase).toBe('MAIN_ACTION');
    expect(v.currentSeat).toBe(0);
    expect(v.round).toBeGreaterThanOrEqual(10);
    expect(v.round).toBeLessThanOrEqual(15);
    expect(me.purchasedCards.length).toBeGreaterThanOrEqual(3);
    expect(me.reservedCards.length).toBeGreaterThanOrEqual(1);
    expect(me.reservedCards.every((r) => !!(r as any).card)).toBe(true);
    expect(totalRes(me.resources)).toBeGreaterThanOrEqual(6);
    expect(Object.values(me.bonuses).filter((n) => n > 0).length).toBeGreaterThanOrEqual(3);
    const affs = Object.values(v.hints.board);
    expect(affs.filter((x) => x.status === 'free').length).toBeGreaterThanOrEqual(1);
    expect(affs.filter((x) => x.status === 'withGold').length).toBeGreaterThanOrEqual(1);
    expect(f.events.length).toBeGreaterThan(0);
    const last = f.events[f.events.length - 1].event.type;
    expect(typeof last).toBe('string');
  });

  it('终局：终局倒计时已触发且仍在行动阶段（可显示横幅），事件末尾是 FINAL_ROUND', () => {
    const f = a.final;
    const v = f.view;
    expect(v.finalRoundTriggered).toBe(true);
    expect(v.phase).toBe('MAIN_ACTION');
    const leader = v.players.slice().sort((x, y) => y.points - x.points)[0];
    expect(leader.points).toBeGreaterThanOrEqual(15);
    expect(f.events[f.events.length - 1].event.type).toBe('FINAL_ROUND');
    const me = v.players.find((p) => p.id === 'p1')!;
    expect(me.purchasedCards.length).toBeGreaterThanOrEqual(5);
  });

  it('fixture 里的卡牌 id 都能在内核卡表里查到', () => {
    for (const id of ['initial', 'mid', 'final'] as const) {
      const v = a[id].view;
      for (const tier of ['tier_1', 'tier_2', 'tier_3'] as const) {
        for (const c of v.boardCards[tier]) if (c) expect(cardById(c.id)).toBeTruthy();
      }
    }
    warn.mockRestore();
  });
});

/* -------------------------------------------------------------------------- *
 * 4) GameShell 布局
 * -------------------------------------------------------------------------- */
describe('S5 GameShell 布局（三机型不重叠）', () => {
  const devices = [
    { name: '390×844', v: { width: 390, height: 844, safeTop: 54, safeBottom: 34 } },
    { name: '375×812', v: { width: 375, height: 812, safeTop: 47, safeBottom: 34 } },
    { name: '430×932', v: { width: 430, height: 932, safeTop: 59, safeBottom: 34 } },
  ];

  for (const d of devices) {
    it(`${d.name}：有/无终局横幅均不重叠，且全部落在设计框内`, () => {
      for (const hasBanner of [false, true]) {
        const L = computeGameShellLayout(d.v, { hasBanner, playersCount: 3, bottomHeight: 183, demoBar: true });
        const s = L.frame.s;
        expect(s).toBeGreaterThan(0.9);
        const top = L.topbar;
        expect(top.y).toBeGreaterThanOrEqual(18);
        const seq = [L.topbar, ...(L.banner ? [L.banner] : []), L.players, L.main, L.ticker, L.bottom, L.demo!];
        for (let i = 0; i + 1 < seq.length; i++) {
          expect(seq[i].y + seq[i].h).toBeLessThanOrEqual(seq[i + 1].y + 0.001);
        }
        expect(L.main.h).toBeGreaterThanOrEqual(120);
        expect(L.demo!.y + L.demo!.h).toBeLessThanOrEqual(L.usableBottom + 0.001);
        expect(L.usableBottom).toBeLessThanOrEqual(844);
        for (const r of seq) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(390.001);
        }
      }
    });
  }
});
