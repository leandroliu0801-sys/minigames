/**
 * Gate 7 修订：界面纯函数自检（建筑分类色标 / 私港装货状态 / 终局风险确认）。
 * 只测 apps/web/src/games/island-core/ui/helpers.ts 里的纯逻辑，不起浏览器。
 */
import { describe, expect, it } from 'vitest';
import type { ThemeApi } from '../../apps/web/src/theme/ThemeContext';
import {
  bldCatLabel,
  bldCatShort,
  buildingCat,
  endRiskText,
  endRisks,
  formatLog,
  wharfStatus,
} from '../../apps/web/src/games/island-core/ui/helpers';
import type {
  BuildingCategory,
  BuildingId,
  CaptainState,
  GoodId,
  IslandAction,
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
    vocabulary: {
      goods: { good_corn: { label: 'CORN' } },
      buildings: {},
    },
  },
  t,
  raw: (key: string) => `raw:${key}`,
} as unknown as ThemeApi;

function entry(over: Partial<IslandPlayerViewEntry> = {}): IslandPlayerViewEntry {
  return {
    id: 'p0',
    nickname: 'P0',
    seat: 0,
    doubloons: 3,
    vp: null,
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
    round: 1,
    governorId: 'p0',
    selectorId: null,
    currentRole: 'role_captain',
    activePlayerId: 'p0',
    actionSeq: 1,
    roleQuota: 1,
    picksThisRound: {},
    players: [entry()],
    roles: {} as IslandPlayerView['roles'],
    roleState: null,
    faceup: [],
    quarrySupply: 0,
    deckCount: 0,
    discardCount: 0,
    goodsSupply: {} as IslandPlayerView['goodsSupply'],
    buildingSupply: {} as IslandPlayerView['buildingSupply'],
    tradingHouse: [],
    ships: [],
    colonistSupply: 0,
    colonistShip: 0,
    vpPool: 0,
    endTriggered: false,
    endReasons: [],
    hints: { captain: { loads: [] } } as unknown as IslandPlayerView['hints'],
    ...over,
  };
}

/* ------------------------------------------------------------ 建筑分类 */

describe('Gate 7 修订：建筑三类分类', () => {
  it('生产铺 / 小型公共铺 / 大型公共铺 与数据表一致', () => {
    const cats: Array<[BuildingId, BuildingCategory]> = [
      ['bld_small_indigo', 'production'],
      ['bld_coffee', 'production'],
      ['bld_small_market', 'small_violet'],
      ['bld_wharf', 'small_violet'],
      ['bld_guild_hall', 'large_violet'],
      ['bld_city_hall', 'large_violet'],
    ];
    for (const [id, cat] of cats) expect(buildingCat(id), id).toBe(cat);
    expect(bldCatLabel(theme, 'production')).toBe('[bldcat.production]');
    expect(bldCatLabel(theme, 'small_violet')).toBe('[bldcat.small_violet]');
    expect(bldCatLabel(theme, 'large_violet')).toBe('[bldcat.large_violet]');
    expect(bldCatShort(theme, 'production')).toBe('[bldcat.production.short]');
    expect(bldCatShort(theme, 'small_violet')).toBe('[bldcat.small_violet.short]');
    expect(bldCatShort(theme, 'large_violet')).toBe('[bldcat.large_violet.short]');
  });
});

/* ------------------------------------------------------------ 私港状态 */

describe('Gate 7 修订：私港装货状态（wharfStatus）', () => {
  const captainState = (over: Partial<CaptainState> = {}): CaptainState => ({
    chooserId: 'p0',
    chooserSeat: 0,
    cursorSeat: 0,
    firstLoadDone: true,
    wharfUsed: {},
    wharfCargo: {},
    storeIndex: 0,
    ...over,
  });

  it('没有私港 → owned=false', () => {
    const me = entry({ buildings: [{ id: 'bld_small_market', colonists: 1 }] });
    const ws = wharfStatus(theme, view(), me);
    expect(ws.owned).toBe(false);
    expect(ws.tone).toBe('off');
  });

  it('有私港但无人驻守 → off + 未驻守文案', () => {
    const me = entry({ buildings: [{ id: 'bld_wharf', colonists: 0 }] });
    const ws = wharfStatus(theme, view(), me);
    expect(ws.owned).toBe(true);
    expect(ws.staffed).toBe(false);
    expect(ws.tone).toBe('off');
    expect(ws.text).toBe('[goods.wharfUnstaffed]');
  });

  it('非船长阶段、已驻守 → idle + 仅船长阶段可用', () => {
    const me = entry({ buildings: [{ id: 'bld_wharf', colonists: 1 }] });
    const ws = wharfStatus(theme, view({ phase: 'BUILDER', roleState: null }), me);
    expect(ws.tone).toBe('idle');
    expect(ws.captainPhase).toBe(false);
    expect(ws.text).toBe('[goods.wharfIdle]');
  });

  it('船长阶段、已驻守未使用 → ready + 本阶段尚未使用', () => {
    const me = entry({ buildings: [{ id: 'bld_wharf', colonists: 1 }] });
    const ws = wharfStatus(theme, view({ roleState: captainState() }), me);
    expect(ws.tone).toBe('ready');
    expect(ws.captainPhase).toBe(true);
    expect(ws.used).toBe(false);
    expect(ws.text).toBe('[goods.wharfReady]');
  });

  it('船长阶段已用私港装货 → loaded，文案带货物名 / 份数 / 声望', () => {
    const me = entry({ buildings: [{ id: 'bld_wharf', colonists: 1 }] });
    const g = view({
      roleState: captainState({
        wharfUsed: { p0: true },
        wharfCargo: { p0: { good: 'good_corn', count: 3, vp: 4 } },
      }),
    });
    const ws = wharfStatus(theme, g, me);
    expect(ws.used).toBe(true);
    expect(ws.cargo).toEqual({ good: 'good_corn', count: 3, vp: 4 });
    expect(ws.tone).toBe('loaded');
    expect(ws.text).toContain('[goods.wharfLoaded:');
    expect(ws.text).toContain('good=CORN');
    expect(ws.text).toContain('count=3');
    expect(ws.text).toContain('vp=4');
  });

  it('船长阶段已使用但无装货记录（如空手）→ idle + 本阶段已使用', () => {
    const me = entry({ buildings: [{ id: 'bld_wharf', colonists: 1 }] });
    const g = view({ roleState: captainState({ wharfUsed: { p0: true } }) });
    const ws = wharfStatus(theme, g, me);
    expect(ws.tone).toBe('idle');
    expect(ws.text).toBe('[goods.wharfUsed]');
  });
});

/* ------------------------------------------------------------ 终局风险 */

describe('Gate 7 修订：终局触发风险（endRisks）', () => {
  it('终局已触发时不再提示', () => {
    const me = entry({ citySpacesUsed: 10 });
    const g = view({ endTriggered: true });
    expect(endRisks(g, me, { type: 'BUILDER_BUILD', buildingId: 'bld_residence' } as IslandAction)).toEqual([]);
  });

  it('建造：占满第 12 格才提示 city12（11 格时只可建 1 格铺）', () => {
    const g = view();
    const at10 = entry({ citySpacesUsed: 10 });
    const at11 = entry({ citySpacesUsed: 11 });
    expect(endRisks(g, at10, { type: 'BUILDER_BUILD', buildingId: 'bld_residence' } as IslandAction)).toEqual([
      { kind: 'city12' },
    ]);
    expect(endRisks(g, at10, { type: 'BUILDER_BUILD', buildingId: 'bld_small_market' } as IslandAction)).toEqual([]);
    expect(endRisks(g, at11, { type: 'BUILDER_BUILD', buildingId: 'bld_small_market' } as IslandAction)).toEqual([
      { kind: 'city12' },
    ]);
  });

  it('装货 / 私港：声望 ≥ 剩余声望池才提示 vp_pool', () => {
    const mk = (vp: number, kind: 'ship' | 'wharf' = 'ship') =>
      view({
        vpPool: 5,
        hints: {
          captain: {
            loads: [
              { kind: 'ship', good: 'good_corn', count: 2, vp, shipIndex: 0 },
              { kind: 'wharf', good: 'good_corn', count: 3, vp },
            ].filter((o) => o.kind === kind),
          },
        } as unknown as IslandPlayerView['hints'],
      });
    const me = entry();
    expect(
      endRisks(mk(5), me, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 } as IslandAction),
    ).toEqual([{ kind: 'vp_pool', n: 5 }]);
    expect(
      endRisks(mk(4), me, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 } as IslandAction),
    ).toEqual([]);
    expect(endRisks(view({ vpPool: 0, hints: mk(5).hints }), me, { type: 'CAPTAIN_LOAD', good: 'good_corn', shipIndex: 0 } as IslandAction)).toEqual([]);
    expect(mk(5, 'wharf').hints.captain.loads.length).toBe(1);
    expect(endRisks(mk(5, 'wharf'), me, { type: 'CAPTAIN_WHARF', good: 'good_corn' } as IslandAction)).toEqual([
      { kind: 'vp_pool', n: 5 },
    ]);
    expect(endRisks(mk(6, 'wharf'), me, { type: 'CAPTAIN_WHARF', good: 'good_corn' } as IslandAction)).toEqual([
      { kind: 'vp_pool', n: 5 },
    ]);
    expect(endRisks(mk(4, 'wharf'), me, { type: 'CAPTAIN_WHARF', good: 'good_corn' } as IslandAction)).toEqual([]);
  });

  it('市长安置（最后一位）：supply < need 才提示 colonists，need 计入本步已放/未放', () => {
    // 2 人：p0 已放完（1 座小铺 cap1 已驻 1），轮到 p1（me），小铺 cap1 一殖民者不放
    const p0 = entry({ id: 'p0', seat: 0, buildings: [{ id: 'bld_small_market', colonists: 1 }], totalColonists: 1 });
    const me = entry({ id: 'p1', seat: 1, buildings: [{ id: 'bld_small_market', colonists: 0 }], totalColonists: 1 });
    const roleState = { stage: 'place', placeIndex: 1, chooserSeat: 0 } as unknown as IslandPlayerView['roleState'];
    const base = view({ players: [p0, me], roleState });
    const act = { type: 'MAYOR_PLACE', plantations: {}, quarries: 0, buildings: {} } as unknown as IslandAction;
    // 本步未放：空 1 圈 → need = max(2, 1) = 2；供给 1 → 触发
    expect(endRisks(view({ players: [p0, me], roleState, colonistSupply: 1 }), me, act)).toEqual([
      { kind: 'colonists', supply: 1, need: 2 },
    ]);
    // 供给 2 → 恰好够，不触发
    expect(endRisks(view({ players: [p0, me], roleState, colonistSupply: 2 }), me, act)).toEqual([]);
    // 本步放满 1 个：空 0 → need = max(2, 0) = 2；供给 2 → 不触发（但仍需 2 个上船）
    const actFull = { type: 'MAYOR_PLACE', plantations: {}, quarries: 0, buildings: { bld_small_market: 1 } } as unknown as IslandAction;
    expect(endRisks(view({ players: [p0, me], roleState, colonistSupply: 2 }), me, actFull)).toEqual([]);
    // 本步放满后补给 1：need = 2（至少 n）→ 仍触发
    expect(endRisks(view({ players: [p0, me], roleState, colonistSupply: 1 }), me, actFull)).toEqual([
      { kind: 'colonists', supply: 1, need: 2 },
    ]);
  });

  it('市长安置：后续玩家会被引擎自动安置（0 殖民者→空全部圈；T≥圈→填满不计空）', () => {
    // 3 人：p0 先行动（me，无建筑），p1 后续 0 殖民者且有 1 座小铺 cap1 → 空 1；p2 后续 T≥C → 0
    const me = entry({ id: 'p0', seat: 0, totalColonists: 0, buildings: [] });
    const p1 = entry({ id: 'p1', seat: 1, totalColonists: 0, buildings: [{ id: 'bld_small_market', colonists: 0 }] });
    const p2 = entry({
      id: 'p2',
      seat: 2,
      totalColonists: 6,
      islandFilled: 5,
      buildings: [{ id: 'bld_small_market', colonists: 0 }],
    });
    const roleState = { stage: 'place', placeIndex: 0, chooserSeat: 0 } as unknown as IslandPlayerView['roleState'];
    const act = { type: 'MAYOR_PLACE', plantations: {}, quarries: 0, buildings: {} } as unknown as IslandAction;
    // empty = 1（p1）→ need = max(3, 1) = 3
    expect(endRisks(view({ players: [me, p1, p2], roleState, colonistSupply: 2 }), me, act)).toEqual([
      { kind: 'colonists', supply: 2, need: 3 },
    ]);
    expect(endRisks(view({ players: [me, p1, p2], roleState, colonistSupply: 3 }), me, act)).toEqual([]);
  });

  it('市长安置：后续玩家为部分自动（还需手放）时不做误报', () => {
    // p1 有 1 殖民者、1 座小铺（T=1, C=1 → 自动填满），p2 有 1 殖民者、两座小铺（T=1 < C=2 → 不自动，无法预知）
    const me = entry({ id: 'p0', seat: 0, totalColonists: 3, islandFilled: 3, buildings: [] });
    const p1 = entry({
      id: 'p1',
      seat: 1,
      totalColonists: 1,
      islandFilled: 1,
      buildings: [{ id: 'bld_small_market', colonists: 0 }],
    });
    const p2 = entry({
      id: 'p2',
      seat: 2,
      totalColonists: 1,
      islandFilled: 0,
      buildings: [
        { id: 'bld_small_market', colonists: 0 },
        { id: 'bld_small_indigo', colonists: 0 },
      ],
    });
    const roleState = { stage: 'place', placeIndex: 0, chooserSeat: 0 } as unknown as IslandPlayerView['roleState'];
    const act = { type: 'MAYOR_PLACE', plantations: {}, quarries: 0, buildings: {} } as unknown as IslandAction;
    expect(endRisks(view({ players: [me, p1, p2], roleState, colonistSupply: 1 }), me, act)).toEqual([]);
  });

  it('市长安置：不是安置阶段（拿取/分配中）不提示', () => {
    const me = entry({ id: 'p0', seat: 0 });
    const roleState = { stage: 'take', placeIndex: 0, chooserSeat: 0 } as unknown as IslandPlayerView['roleState'];
    const act = { type: 'MAYOR_PLACE', plantations: {}, quarries: 0, buildings: {} } as unknown as IslandAction;
    expect(endRisks(view({ players: [me], roleState, colonistSupply: 0 }), me, act)).toEqual([]);
  });

  it('风险文案带变量替换（剩余声望数 / 供给与需求）', () => {
    expect(endRiskText(theme, { kind: 'city12' })).toBe('[confirm.endCity]');
    expect(endRiskText(theme, { kind: 'vp_pool', n: 7 })).toBe('[confirm.endVp:n=7]');
    expect(endRiskText(theme, { kind: 'colonists', supply: 2, need: 4 })).toBe(
      '[confirm.endColonists:supply=2,need=4]',
    );
  });
});

/* ------------------------------------------------- 烘焙播报：储备耗尽拦截 */

describe('烘焙播报：有驻守却因储备见底而未产出的提示（formatLog）', () => {
  const logTheme = {
    manifest: {
      logTemplates: { GOODS_PRODUCED: '{player} 产出：{list}{factory}{blocked}' },
      vocabulary: {
        goods: {
          good_corn: { label: '玉米', short: '玉米' },
          good_indigo: { label: '靛蓝', short: '靛蓝' },
        },
        ui: {
          'log.none': '无',
          'log.listSep': '、',
          'log.factory': '（工厂 +{n} 金币）',
          'log.produceBlocked': '（{list} 未能产出：储备已被先手领完）',
        },
      },
    },
    t,
    raw: (key: string) => `raw:${key}`,
  } as unknown as ThemeApi;

  it('blocked 里的货物追加原因说明；无 blocked 时不追加', () => {
    const g = view({
      youId: 'p0',
      players: [entry({ id: 'p0', nickname: 'P0' }), entry({ id: 'p1', nickname: 'P1', seat: 1 })],
    });
    const withBlocked = formatLog(logTheme, g, {
      type: 'GOODS_PRODUCED',
      actorId: 'p1',
      produced: { good_indigo: 1 },
      blocked: { good_corn: 1 },
      factoryIncome: 0,
    });
    expect(withBlocked).toBe('P1 产出：靛蓝×1（玉米 未能产出：储备已被先手领完）');

    const normal = formatLog(logTheme, g, {
      type: 'GOODS_PRODUCED',
      actorId: 'p1',
      produced: { good_corn: 2 },
      factoryIncome: 0,
    });
    expect(normal).toBe('P1 产出：玉米×2');
  });
});
