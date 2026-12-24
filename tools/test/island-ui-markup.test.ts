/**
 * Gate 7 修订：界面渲染标记自检（SSR 静态渲染，不起浏览器、不依赖 jsdom）。
 * 覆盖：建筑分类色标图例 / 私港装货状态栏 / 顶部供给条 / 终局确认弹层。
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ThemeApi } from '../../apps/web/src/theme/ThemeContext';
import { CityPanel, GoodsPanel, SupplyBar, TopBar } from '../../apps/web/src/games/island-core/ui/parts';
import { EndConfirm, ExitSheet } from '../../apps/web/src/games/island-core/ui/dialogs';
import type {
  BuildingCategory,
  BuildingId,
  CaptainState,
  GoodId,
  IslandPlayerView,
  IslandPlayerViewEntry,
  PlantationId,
} from '@boardgame/island-core';

const t = (key: string, params?: Record<string, string | number>): string => {
  if (!params) return `[${key}]`;
  const body = Object.entries(params)
    .map(([k, v]) => `${k}=${v}`)
    .join(',');
  return `[${key}:${body}]`;
};

const theme = {
  manifest: {
    assets: {
      logo: 'logo.png',
      background: 'bg.png',
      goodsIcons: { good_corn: 'g/corn.png' },
      tileIcons: {},
      buildingIcons: {},
      roleIcons: {},
      ships: { cargo: 's/cargo.png', wharf: 's/wharf.png' },
      misc: { coin: 'm/coin.png', vp: 'm/vp.png', colonist: 'm/col.png', emptySlot: 'm/empty.png' },
    },
    vocabulary: {
      goods: { good_corn: { label: 'CORN', short: 'CN' } },
      buildings: { bld_wharf: { label: 'WHARF', short: 'WH' } },
      roles: {},
      terms: { supply: 'SUPPLY', building: 'BLD', stock: 'STK' },
    },
  },
  t,
  raw: (key: string) => `raw:${key}`,
  asset: (rel: string) => `/themes/test/${rel}`,
} as unknown as ThemeApi;

function entry(over: Partial<IslandPlayerViewEntry> = {}): IslandPlayerViewEntry {
  return {
    id: 'p0',
    nickname: 'P0',
    seat: 0,
    doubloons: 3,
    vp: 6,
    island: { plantations: {} as Record<PlantationId, number>, quarries: 0 },
    staffed: { plantations: {} as Record<PlantationId, number>, quarries: 0 },
    buildings: [],
    citySpacesUsed: 0,
    sanJuan: 0,
    goods: {} as Record<GoodId, number>,
    totalColonists: 0,
    islandFilled: 0,
    ...over,
  };
}

function view(over: Partial<IslandPlayerView> = {}): IslandPlayerView {
  return {
    youId: 'p0',
    phase: 'CAPTAIN',
    round: 3,
    governorId: 'p0',
    selectorId: null,
    currentRole: 'role_captain',
    activePlayerId: 'p0',
    actionSeq: 9,
    roleQuota: 1,
    picksThisRound: {},
    players: [entry(), entry({ id: 'p1', seat: 1 })],
    roles: {} as IslandPlayerView['roles'],
    roleState: null,
    faceup: [],
    quarrySupply: 0,
    deckCount: 0,
    discardCount: 0,
    goodsSupply: { good_corn: 4, good_indigo: 4, good_sugar: 4, good_tobacco: 4, good_coffee: 4 } as unknown as IslandPlayerView['goodsSupply'],
    buildingSupply: {
      bld_small_indigo: 2, bld_small_sugar: 2, bld_indigo: 2, bld_sugar: 2, bld_tobacco: 2, bld_coffee: 2,
      bld_small_market: 2, bld_hacienda: 2, bld_construction_hut: 2, bld_small_warehouse: 2, bld_hospice: 2,
      bld_office: 2, bld_large_market: 2, bld_large_warehouse: 2, bld_factory: 2, bld_university: 2,
      bld_harbor: 2, bld_wharf: 1, bld_guild_hall: 2, bld_residence: 2, bld_fortress: 2,
      bld_customs_house: 2, bld_city_hall: 2,
    } as unknown as IslandPlayerView['buildingSupply'],
    tradingHouse: [],
    ships: [
      { kind: null, count: 0, capacity: 4 },
      { kind: null, count: 0, capacity: 5 },
      { kind: null, count: 0, capacity: 6 },
    ] as unknown as IslandPlayerView['ships'],
    colonistSupply: 34,
    colonistShip: 2,
    vpPool: 63,
    endTriggered: false,
    endReasons: [],
    hints: { captain: { loads: [] } } as unknown as IslandPlayerView['hints'],
    ...over,
  };
}

const wharfMe = (colonists = 1) =>
  entry({ buildings: [{ id: 'bld_wharf', colonists }], citySpacesUsed: 1 });

describe('Gate 7 修订：终局确认弹层（EndConfirm 渲染标记）', () => {
  it('alertdialog + 三类风险文案 + 取消 / 继续按钮', () => {
    const html = renderToStaticMarkup(
      createElement(EndConfirm, {
        theme,
        risks: [
          { kind: 'city12' },
          { kind: 'vp_pool', n: 7 },
          { kind: 'colonists', supply: 2, need: 4 },
        ],
        onCancel: () => {},
        onConfirm: () => {},
      }),
    );
    expect(html).toContain('isl-confirm-backdrop');
    expect(html).toContain('data-confirm="end"');
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('[confirm.endTitle]');
    expect(html).toContain('[confirm.endVp:n=7]');
    expect(html).toContain('[confirm.endColonists:supply=2,need=4]');
    expect(html).toContain('[confirm.endCity]');
    expect(html).toContain('[confirm.endNote]');
    expect(html).toContain('data-confirm-cancel="1"');
    expect(html).toContain('[confirm.endBack]');
    expect(html).toContain('data-confirm-go="1"');
    expect(html).toContain('[confirm.endGo]');
    // 3 条风险 = 3 个 li
    expect((html.match(/<li>/g) || []).length).toBe(3);
  });
});

describe('Gate 7 修订：顶部供给条（SupplyBar 渲染标记）', () => {
  it('显示剩余帮工储备 / 帮工船 / 奶油星池，数值低时标 low', () => {
    const normal = renderToStaticMarkup(createElement(SupplyBar, { theme, g: view({ colonistSupply: 34, vpPool: 63 }) }));
    expect(normal).toContain('data-supplybar="1"');
    expect(normal).toContain('data-sup="colonists"');
    expect(normal).toContain('[game.colonistSupply:n=34]');
    expect(normal).toContain('data-sup="ship"');
    expect(normal).toContain('[game.colonistShip:n=2]');
    expect(normal).toContain('data-sup="vp"');
    expect(normal).toContain('[game.vpPool:n=63]');
    expect(normal).not.toContain('isl-supbar-chip low');
    expect(normal).not.toContain('data-endflag');

    const low = renderToStaticMarkup(
      createElement(SupplyBar, {
        theme,
        g: view({ players: [entry(), entry({ id: 'p1', seat: 1 })], colonistSupply: 4, vpPool: 10, endTriggered: true }),
      }),
    );
    // 2 人局：colonists <= n*2=4 → low；vp <= 10 → low
    expect((low.match(/isl-supbar-chip low/g) || []).length).toBe(2);
    expect(low).toContain('data-endflag="1"');
    expect(low).toContain('[game.endTriggered]');
  });
});

describe('Gate 7 修订：私港装货状态（GoodsPanel 渲染标记）', () => {
  it('拥有私港时显示状态栏：本阶段已装货物 / 份数 / 声望', () => {
    const rs: CaptainState = {
      chooserId: 'p0',
      chooserSeat: 0,
      cursorSeat: 0,
      firstLoadDone: true,
      wharfUsed: { p0: true },
      wharfCargo: { p0: { good: 'good_corn', count: 3, vp: 4 } },
      storeIndex: 0,
    };
    const html = renderToStaticMarkup(
      createElement(GoodsPanel, { theme, g: view({ roleState: rs }), me: wharfMe(1) }),
    );
    expect(html).toContain('isl-wharfslot loaded');
    expect(html).toContain('data-wharf="loaded"');
    expect(html).toContain('WHARF');
    expect(html).toContain('[game.wharfOnce]');
    expect(html).toContain('[goods.wharfLoaded:');
    expect(html).toContain('good=CORN');
    expect(html).toContain('count=3');
    expect(html).toContain('vp=4');
  });

  it('无装货记录时按阶段给文案：船长阶段待用 / 非船长阶段闲置 / 未驻守', () => {
    const captain = renderToStaticMarkup(
      createElement(GoodsPanel, {
        theme,
        g: view({
          roleState: {
            chooserId: 'p0',
            chooserSeat: 0,
            cursorSeat: 0,
            firstLoadDone: true,
            wharfUsed: {},
            wharfCargo: {},
            storeIndex: 0,
          } as CaptainState,
        }),
        me: wharfMe(1),
      }),
    );
    expect(captain).toContain('isl-wharfslot ready');
    expect(captain).toContain('[goods.wharfReady]');

    const idle = renderToStaticMarkup(
      createElement(GoodsPanel, { theme, g: view({ phase: 'BUILDER', currentRole: 'role_builder', roleState: null }), me: wharfMe(1) }),
    );
    expect(idle).toContain('isl-wharfslot idle');
    expect(idle).toContain('[goods.wharfIdle]');

    const off = renderToStaticMarkup(
      createElement(GoodsPanel, { theme, g: view({ roleState: null }), me: wharfMe(0) }),
    );
    expect(off).toContain('isl-wharfslot off');
    expect(off).toContain('[goods.wharfUnstaffed]');
  });

  it('没有私港时不渲染私港状态栏', () => {
    const html = renderToStaticMarkup(
      createElement(GoodsPanel, { theme, g: view(), me: entry({ buildings: [{ id: 'bld_small_market', colonists: 1 }] }) }),
    );
    expect(html).not.toContain('isl-wharfslot');
    expect(html).not.toContain('data-wharf');
  });
});

describe('Gate 7 修订：建筑分类色标（CityPanel 渲染标记）', () => {
  it('图例 3 色标 + 23 张库存卡均带分类色与分类徽章（6 生产 / 12 小公共 / 5 大公共）', () => {
    const html = renderToStaticMarkup(
      createElement(CityPanel, { theme, g: view(), me: entry(), onOpenBuilding: () => {} }),
    );
    expect(html).toContain('isl-catlegend');
    expect(html).toContain('[bldcat.production.short]');
    expect(html).toContain('[bldcat.small_violet.short]');
    expect(html).toContain('[bldcat.large_violet.short]');
    expect(html).toContain('[game.bldLegend]');
    const cards = html.match(/class="isl-bldcard cat-[^"]*"/g) || [];
    expect(cards.length).toBe(23);
    const count = (cat: BuildingCategory) =>
      (html.match(new RegExp(`class="isl-bldcard cat-${cat}[^"]*"`, 'g')) || []).length;
    expect(count('production')).toBe(6);
    expect(count('small_violet')).toBe(12);
    expect(count('large_violet')).toBe(5);
    // 每张卡都有 data-cat 与分类徽章
    expect((html.match(/data-cat="production"/g) || []).length).toBe(6);
    expect((html.match(/data-cat="small_violet"/g) || []).length).toBe(12);
    expect((html.match(/data-cat="large_violet"/g) || []).length).toBe(5);
    expect((html.match(/class="isl-bldcat-pill cat-/g) || []).length).toBe(23);
    // 大型公共铺卡显示占 2 格信息（建筑定义 spaces=2 由卡片渲染）——仅验证 5 种大公共全在
    const large: BuildingId[] = ['bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house', 'bld_city_hall'];
    for (const id of large) expect(html).toContain(`data-building="${id}"`);
  });
});

describe('顶栏：左上角退出按钮 + 可见倒计时', () => {
  const now = 1_700_000_000_000;
  const mk = (deadline: number | null) =>
    renderToStaticMarkup(
      createElement(TopBar, {
        theme,
        g: view({ round: 4 }),
        deadline,
        now,
        activeName: 'P1',
        canAct: true,
        onExit: () => {},
        onChat: () => {},
      }),
    );

  it('退出按钮位于顶栏左侧（带 data-exit）', () => {
    const html = mk(now + 65_000);
    expect(html).toContain('class="tb-exit"');
    expect(html).toContain('data-exit="1"');
    expect(html).toContain('[game.exit.title]');
    // 退出按钮在左组最前，星标徽章紧随其后
    expect(html.indexOf('data-exit="1"')).toBeLessThan(html.indexOf('tb-badge'));
  });

  it('聊天入口位于顶栏右侧（带 data-chat）', () => {
    const html = mk(now + 65_000);
    expect(html).toContain('class="tb-chat"');
    expect(html).toContain('data-chat="1"');
    expect(html).toContain('aria-label="chat"');
    expect(html.indexOf('tb-flower')).toBeLessThan(html.indexOf('data-chat="1"'));
  });

  it('倒计时数字可见（不再用 sr 隐藏），即将到点标 warn；无截止时间不显示数字', () => {
    const html = mk(now + 65_000);
    expect(html).toContain('<b class="timer-tx">1:05</b>');
    expect(html).not.toContain('<b class="sr">');
    expect(html).not.toContain('timer warn');
    const warn = mk(now + 8_000);
    expect(warn).toContain('timer warn');
    expect(warn).toContain('<b class="timer-tx">0:08</b>');
    const noDeadline = mk(null);
    expect(noDeadline).not.toContain('timer-tx');
  });
});

describe('退出确认面板（ExitSheet 渲染标记）', () => {
  it('标题 / 说明 + 继续 / 托管 / 离开 三个动作', () => {
    const html = renderToStaticMarkup(
      createElement(ExitSheet, { theme, onStay: () => {}, onAuto: () => {}, onLeave: () => {}, onClose: () => {} }),
    );
    expect(html).toContain('data-sheet="exit"');
    expect(html).toContain('[game.exit.title]');
    expect(html).toContain('[game.exit.body]');
    expect(html).toContain('data-exit-act="stay"');
    expect(html).toContain('[game.exit.stay]');
    expect(html).toContain('data-exit-act="auto"');
    expect(html).toContain('[game.exit.auto]');
    expect(html).toContain('data-exit-act="leave"');
    expect(html).toContain('[game.exit.leave]');
  });
});
