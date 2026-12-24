import { describe, expect, test } from 'vitest';
import {
  ALL_CARD_IDS,
  CARD_POOL,
  GEM_COLORS,
  LEVEL3_KEEP,
  STARTING_CARD,
  cardById,
  chooseBotAction,
  effectiveCost,
  gemTotal,
  gizmosCorePlugin,
  matchesTrigger,
  normalizeConfig,
  payOptions,
  totalPoints,
  type Card,
  type GizmosAction,
  type GizmosPlayer,
  type GizmosState,
} from '@boardgame/gizmos-core';

/* ---------------------------------------------------------------- helpers */

function newGame(seed = 1, n = 2, config: Record<string, unknown> = {}): GizmosState {
  return gizmosCorePlugin.setup({
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `玩家${i + 1}`, seat: i })),
    config: normalizeConfig(config),
    rngSeed: `gizmos-${seed}`,
  });
}

function act(state: GizmosState, playerId: string, action: GizmosAction) {
  return gizmosCorePlugin.applyAction(state, playerId, action);
}

function ok(state: GizmosState, playerId: string, action: GizmosAction): GizmosState {
  const r = act(state, playerId, action);
  expect(r.valid, `action failed: ${r.errorCode ?? ''} (${JSON.stringify(action)})`).toBe(true);
  return r.nextState as GizmosState;
}

function cardOf(id: string): Card {
  const c = cardById(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

/** 把起始卡的效果改成无副作用的 0 折扣（避免随机抽能量干扰断言；触发时机仍为 file） */
function inertStart(p: GizmosPlayer): void {
  p.cards[0] = { ...p.cards[0], effect: { kind: 'discount', scope: 'level2', amount: 0 } };
}

/** 给玩家塞一张已建造的发明（从卡池克隆，同 id 去重） */
function give(p: GizmosPlayer, cardId: string): Card {
  const c = structuredClone(cardOf(cardId));
  p.cards = p.cards.filter((x) => x.id !== cardId);
  p.cards.push(c);
  return c;
}

/** 把指定卡放进展示区最前格（同时从牌堆里剔除同名卡，保持唯一；不覆盖其他已摆好的测试卡） */
function placeInDisplay(s: GizmosState, cardId: string): Card {
  const card = cardOf(cardId);
  for (const lv of [1, 2, 3] as const) {
    const ex = s.display[lv].find((c) => c.id === cardId);
    if (ex) return ex;
    s.decks[lv] = s.decks[lv].filter((c) => c.id !== cardId);
  }
  const lv = card.level;
  const size = lv === 1 ? 4 : lv === 2 ? 3 : 2;
  s.display[lv] = [structuredClone(card), ...s.display[lv]];
  while (s.display[lv].length > size) {
    const out = s.display[lv].pop();
    if (out) s.decks[lv].unshift(out);
  }
  return s.display[lv][0];
}

function setGems(p: GizmosPlayer, gems: Partial<Record<'red' | 'yellow' | 'blue' | 'black', number>>): void {
  p.gems = { red: 0, yellow: 0, blue: 0, black: 0, ...gems };
}

function hasOption(opts: ReturnType<typeof payOptions>, spend: Record<string, number>, converters: string[]): boolean {
  return opts.some((o) => {
    const keys = Object.keys(spend);
    const spendOk = Object.keys(o.spend).length === keys.length && keys.every((k) => (o.spend as any)[k] === spend[k]);
    return spendOk && o.converters.length === converters.length && converters.every((id) => o.converters.includes(id));
  });
}

/* ================================================================== *
 * 1) 官方卡池与开局
 * ================================================================== */

describe('gizmos-core 官方卡池', () => {
  test('卡池：1/2/3 级各 36 张（共 108 张，id 唯一），3 级每局只保留 16 张', () => {
    expect(CARD_POOL[1].length).toBe(36);
    expect(CARD_POOL[2].length).toBe(36);
    expect(CARD_POOL[3].length).toBe(36);
    expect(LEVEL3_KEEP).toBe(16);
    expect(ALL_CARD_IDS.length).toBe(108);
    expect(new Set(ALL_CARD_IDS).size).toBe(108);
    for (const id of ALL_CARD_IDS) {
      expect(cardById(id)?.id).toBe(id);
    }
    const s = newGame(5);
    const total3 =
      s.display[3].length + s.decks[3].length + s.players.reduce((n, p) => n + p.filed.filter((c) => c.level === 3).length, 0);
    expect(total3).toBe(16);
  });

  test('官方卡面数据：费用 / 分数 / 触发 / 效果与规则一致（抽查各类效果）', () => {
    // L1 转化器：1 黑 → 1 黄变任意
    expect(cardOf('c101')).toMatchObject({
      level: 1,
      type: 'converter',
      cost: { color: 'black', amount: 1 },
      points: 1,
      effect: { kind: 'convert', from: 'yellow', to: 'any', consume: 1, produce: 1, maxUses: 1 },
    });
    // L1 挑蓝抽 1
    expect(cardOf('c109')).toMatchObject({
      level: 1,
      type: 'pick',
      cost: { color: 'black', amount: 1 },
      points: 1,
      trigger: { action: 'pick', condition: { kind: 'color', color: 'blue' } },
      effect: { kind: 'randomGem', amount: 1 },
    });
    // L1 升级：+1 爆珠上限 +1 研究；以及 +1 上限 +1 档案
    expect(cardOf('c121').effect).toEqual({
      kind: 'upgrades',
      list: [
        { stat: 'gemLimit', amount: 1 },
        { stat: 'research', amount: 1 },
      ],
    });
    expect(cardOf('c125').effect).toEqual({
      kind: 'upgrades',
      list: [
        { stat: 'gemLimit', amount: 1 },
        { stat: 'storage', amount: 1 },
      ],
    });
    // L2 大升级：+2 上限 +1 档案 +2 研究
    expect(cardOf('c201')).toMatchObject({
      level: 2,
      cost: { color: 'black', amount: 3 },
      points: 3,
      effect: {
        kind: 'upgrades',
        list: [
          { stat: 'gemLimit', amount: 2 },
          { stat: 'storage', amount: 1 },
          { stat: 'research', amount: 2 },
        ],
      },
    });
    // L2 转化器：最多 2 颗蓝 → 任意；1 黄 → 2 黄
    expect(cardOf('c213').effect).toMatchObject({ kind: 'convert', from: 'blue', to: 'any', maxUses: 2 });
    expect(cardOf('c217').effect).toMatchObject({ kind: 'convert', from: 'yellow', to: 'same', produce: 2, maxUses: 1 });
    // L2 从档案建造 → 最多挑 2 次
    expect(cardOf('c205')).toMatchObject({
      type: 'build',
      trigger: { action: 'build', condition: { kind: 'fromArchive' } },
      effect: { kind: 'extraAction', action: 'pick', times: 2 },
    });
    // L3 双色之一 → 2 同色；第 3 级高分卡 8 分；通用费用卡 0 分
    expect(cardOf('c305').effect).toMatchObject({ kind: 'convert', from: ['blue', 'yellow'], to: 'same', produce: 2 });
    expect(cardOf('c321')).toMatchObject({ points: 8, effect: { kind: 'forbid', action: 'research' } });
    expect(cardOf('c323')).toMatchObject({ points: 7, effect: { kind: 'forbid', action: 'file' } });
    expect(cardOf('c333')).toMatchObject({ cost: { color: 'any', amount: 7 }, points: 0, effect: { kind: 'scorePerGem' } });
    expect(cardOf('c335').effect).toEqual({ kind: 'scorePerToken' });

    // 全卡池：费用 1..7，等级与编号段一致；L1 全为 1 费 1 分
    for (const c of [...CARD_POOL[1], ...CARD_POOL[2], ...CARD_POOL[3]]) {
      expect(c.cost.amount).toBeGreaterThanOrEqual(1);
      expect(c.cost.amount).toBeLessThanOrEqual(7);
      expect(c.id.slice(1, 2)).toBe(String(c.level));
    }
    expect(CARD_POOL[1].every((c) => c.cost.amount === 1 && c.points === 1)).toBe(true);
    // 通用费用（multi）只有 4 张 L3 终局计分卡
    const multi = [...CARD_POOL[1], ...CARD_POOL[2], ...CARD_POOL[3]].filter((c) => c.cost.color === 'any');
    expect(multi.map((c) => c.id)).toEqual(['c333', 'c334', 'c335', 'c336']);
    // 转化器卡共 24 张
    const convs = [...CARD_POOL[1], ...CARD_POOL[2], ...CARD_POOL[3]].filter((c) => c.effect.kind === 'convert');
    expect(convs.length).toBe(24);
  });

  test('开局：展示区 4/3/2、爆珠池 6 颗、每人起始卡与初始上限（储存 5 / 研究 3 / 档案 1）', () => {
    const s = newGame(7);
    expect(s.display[1].length).toBe(4);
    expect(s.display[2].length).toBe(3);
    expect(s.display[3].length).toBe(2);
    expect(s.gemPool.length).toBe(6);
    expect(s.decks[3].length).toBe(LEVEL3_KEEP - 2);

    for (const p of s.players) {
      expect(p.cards.length).toBe(1);
      expect(p.cards[0].id).toBe(`start-${p.id}`);
      expect(p.cards[0].trigger.action).toBe('file');
      expect(p.cards[0].effect).toEqual(STARTING_CARD.effect);
      expect(p.filed.length).toBe(0);
      expect(p.upgrades.gemLimit).toBe(5);
      expect(p.upgrades.research).toBe(3);
      expect(p.upgrades.storage).toBe(1);
      for (const c of GEM_COLORS) expect(p.gems[c]).toBe(0);
    }
    expect(s.current).toBe(0);
    expect(s.phase).toBe('action');
    expect(s.turn).toBe(1);
  });

  test('同种子确定性 & 不同种子牌序不同', () => {
    const a = newGame(500);
    const b = newGame(500);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = newGame(501);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
});

/* ================================================================== *
 * 2) 支付方案与转化器
 * ================================================================== */

describe('支付：直接支付 / 转化器 / 折扣 / 通用费用', () => {
  test('直接支付：刚好够付生成唯一方案；不够则无方案且建造被拒', () => {
    const s = newGame(3);
    const p = s.players[0];
    const card = cardOf('c103'); // 红 1
    setGems(p, {});
    expect(payOptions(s, p, card)).toEqual([]);
    setGems(p, { red: 1 });
    const opts = payOptions(s, p, card);
    expect(opts).toHaveLength(1);
    expect(hasOption(opts, { red: 1 }, [])).toBe(true);

    // 清空能量后从展示区建造被拒
    setGems(p, {});
    placeInDisplay(s, 'c103');
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c103' });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('NOT_ENOUGH_ENERGY');
    expect(r.nextState).toBeUndefined();
  });

  test('L1 转化器（1 黄→任意）：可用黄付红；已用过的转化器本回合不能再出现在方案里', () => {
    const s = newGame(4);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c101'); // 黄→任意
    setGems(p, { yellow: 1 });
    const card = cardOf('c102'); // 红 1
    let opts = payOptions(s, p, card);
    expect(hasOption(opts, { yellow: 1 }, ['c101'])).toBe(true);
    expect(hasOption(opts, { red: 1 }, [])).toBe(false);

    // 直接建造：支付 1 黄，记录转化器使用
    placeInDisplay(s, 'c102');
    const convIdx = opts.findIndex((o) => o.converters.includes('c101'));
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c102', optionIndex: convIdx });
    expect(r.valid, r.errorCode).toBe(true);
    const next = r.nextState as GizmosState;
    expect(next.players[0].gems.yellow).toBe(0);
    expect(next.players[0].cards.some((c) => c.id === 'c102')).toBe(true);
    expect(r.events?.some((e) => e.type === 'CONVERTER_USED' && e.cardId === 'c101')).toBe(true);

    // 若转化器已被标记为本回合使用过，则支付方案不再包含它
    s.triggered = ['c101'];
    opts = payOptions(s, p, card);
    expect(opts.some((o) => o.converters.includes('c101'))).toBe(false);
  });

  test('转化器方向正确：只有红色时，蓝→任意 的转化器无效', () => {
    const s = newGame(31);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c213'); // 蓝→任意（最多 2 次）
    setGems(p, { red: 2 });
    const c103 = cardOf('c103'); // 红 1
    expect(hasOption(payOptions(s, p, c103), { red: 1 }, [])).toBe(true);
    expect(payOptions(s, p, c103).every((o) => o.converters.length === 0)).toBe(true);
  });

  test('L2「最多 2 颗」转化器（蓝→任意）：单次支付可连用两次，但封顶 2 次', () => {
    const s = newGame(6);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c213'); // 蓝→任意，maxUses 2
    const c201 = cardOf('c201'); // 黑 3
    setGems(p, { blue: 2 });
    expect(payOptions(s, p, c201).length).toBe(0);
    setGems(p, { blue: 2, black: 1 });
    const opts = payOptions(s, p, c201);
    expect(hasOption(opts, { blue: 2, black: 1 }, ['c213', 'c213'])).toBe(true);
    // 3 蓝也不能变出 3 黑（最多用两次）
    setGems(p, { blue: 3 });
    expect(hasOption(payOptions(s, p, c201), { blue: 3 }, ['c213', 'c213', 'c213'])).toBe(false);
  });

  test('L2「1 颗 → 2 颗同色」（黄→2 黄）：1 黄可付 2 黄费用的卡', () => {
    const s = newGame(8);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c217');
    const c212 = cardOf('c212'); // 黄 2
    setGems(p, { yellow: 1 });
    const opts = payOptions(s, p, c212);
    expect(hasOption(opts, { yellow: 1 }, ['c217'])).toBe(true);

    placeInDisplay(s, 'c212');
    const convIdx = opts.findIndex((o) => o.converters.includes('c217'));
    const next = ok(s, 'p1', { type: 'BUILD_CARD', cardId: 'c212', optionIndex: convIdx });
    expect(next.players[0].gems.yellow).toBe(0);
    expect(gemTotal(next.players[0])).toBe(0);
    expect(next.players[0].cards.some((c) => c.id === 'c212')).toBe(true);
  });

  test('L3 双色之一 → 2 同色（蓝或黄→2 同色）：只用 1 黄即可付 2 黄', () => {
    const s = newGame(9);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c305'); // 蓝/黄 → 2 同色
    const c212 = cardOf('c212'); // 黄 2
    setGems(p, { yellow: 1 });
    expect(hasOption(payOptions(s, p, c212), { yellow: 1 }, ['c305'])).toBe(true);
    // 不可用于非蓝/黄来源：只有 1 红无法付 2 黄
    setGems(p, { red: 1 });
    expect(payOptions(s, p, c212).length).toBe(0);
  });

  test('L3 任意→任意（1 颗任意换 1 颗任意）：黑 + 红 可付 2 红', () => {
    const s = newGame(10);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c303');
    const c211 = cardOf('c211'); // 红 2
    setGems(p, { red: 1, black: 1 });
    expect(hasOption(payOptions(s, p, c211), { red: 1, black: 1 }, ['c303'])).toBe(true);
    // 每回合只能用一次，2 黑最多变出 1 红，凑不够 2 红
    setGems(p, { black: 2 });
    expect(payOptions(s, p, c211).length).toBe(0);
  });

  test('普通卡不能混色支付：红卡不能用黄代替（无对应转化器时）', () => {
    const s = newGame(10);
    const p = s.players[0];
    inertStart(p);
    setGems(p, { yellow: 3 });
    expect(payOptions(s, p, cardOf('c103')).length).toBe(0); // 红 1
  });

  test('通用费用卡（c333 任意 7 颗）：可用多色组合支付，数量必须刚好等于费用', () => {
    const s = newGame(12);
    const p = s.players[0];
    inertStart(p);
    const c333 = cardOf('c333');
    setGems(p, { red: 3, blue: 2, yellow: 1 }); // 共 6 颗：不够
    expect(payOptions(s, p, c333).length).toBe(0);
    setGems(p, { red: 3, blue: 2, yellow: 2 }); // 共 7 颗
    const opts = payOptions(s, p, c333);
    expect(opts.length).toBeGreaterThan(0);
    expect(hasOption(opts, { red: 3, blue: 2, yellow: 2 }, [])).toBe(true);
    for (const o of opts) {
      const total = Object.values(o.spend).reduce((a, b) => a + (b ?? 0), 0);
      expect(total).toBe(7);
    }
  });

  test('折扣：2 级卡 -1 / 档案建造 -1 / 研究建造 -1 各自生效且下限为 0', () => {
    const s = newGame(13);
    const p = s.players[0];
    inertStart(p);
    const l2 = cardOf('c201'); // 黑 3
    expect(effectiveCost(p, l2, false, false)).toBe(3);
    give(p, 'c315'); // 2 级卡 -1
    expect(effectiveCost(p, l2, false, false)).toBe(2);
    expect(effectiveCost(p, l2, true, false)).toBe(2);
    give(p, 'c327'); // 从档案建造 -1
    expect(effectiveCost(p, l2, true, false)).toBe(1);
    expect(effectiveCost(p, l2, false, false)).toBe(2);
    give(p, 'c329'); // 研究建造 -1
    expect(effectiveCost(p, l2, false, true)).toBe(1);
    expect(effectiveCost(p, l2, true, true)).toBe(0); // 下限 0
    // 折扣后用 1 颗黑就能造 3 费 2 级卡（档案 / 研究场景）
    setGems(p, { black: 1 });
    expect(hasOption(payOptions(s, p, l2, true, false), { black: 1 }, [])).toBe(true);
    expect(hasOption(payOptions(s, p, l2, false, true), { black: 1 }, [])).toBe(true);
    expect(payOptions(s, p, l2, false, false).length).toBe(0);
  });

  test('有转化器时，支付方式交给玩家选，选转化器支付会消耗来源色', () => {
    const s = newGame(53);
    const p = s.players[0];
    inertStart(p);
    setGems(p, { red: 2, black: 1 });
    give(p, 'c103'); // 黑 → 任意
    placeInDisplay(s, 'c119'); // 红 1
    const opts = payOptions(s, p, cardOf('c119'));
    expect(opts.length).toBe(2);
    const convIdx = opts.findIndex((o) => o.converters.length > 0);
    expect(convIdx).toBeGreaterThanOrEqual(0);
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c119', optionIndex: convIdx });
    expect(r.valid).toBe(true);
    const next = r.nextState as GizmosState;
    expect(next.players[0].gems.red).toBe(2);
    expect(next.players[0].gems.black).toBe(0);
    expect(r.events?.some((e) => e.type === 'CONVERTER_USED' && e.cardId === 'c103')).toBe(true);
  });
});

/* ================================================================== *
 * 3) 选珠 / 存档 / 研究 / 建造与触发链
 * ================================================================== */

describe('行动：选珠 / 上限 / 抽满即停', () => {
  test('挑选：拿走一颗、补一颗、切换回合', () => {
    let s = newGame(3);
    const color = s.gemPool[0];
    s = ok(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(s.gemPool.length).toBe(6);
    expect(s.players[0].gems[color]).toBe(1);
    expect(s.current).toBe(1);
    expect(s.turn).toBe(2);
  });

  test('挑某色触发「抽 1」（c109 挑蓝抽 1）：挑蓝后爆珠 +2，且触发事件带卡号', () => {
    let s = newGame(5);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c109'); // 挑蓝 → 抽 1
    s.gemPool = ['blue', 'red', 'yellow', 'black', 'blue', 'red'];
    const r = act(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(gemTotal(s.players[0])).toBe(2);
    expect(s.players[0].gems.blue).toBe(1);
    expect(r.events?.some((e) => e.type === 'TRIGGER' && e.cardId === 'c109')).toBe(true);
  });

  test('挑其他颜色不会误触发「挑蓝抽 1」', () => {
    let s = newGame(103);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c109'); // 挑蓝 → 抽 1
    s.gemPool = ['yellow', 'blue', 'yellow', 'black', 'red', 'yellow'];
    s = ok(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(gemTotal(s.players[0])).toBe(1);
    expect(s.players[0].gems.yellow).toBe(1);
  });

  test('达到爆珠上限后不能再挑：PICK_GEM 返回 GEM_LIMIT_REACHED 且不在合法动作里', () => {
    const s = newGame(6);
    const p = s.players[0];
    setGems(p, { red: 3, blue: 2 }); // 5 = 上限
    const r = act(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('GEM_LIMIT_REACHED');
    const va = gizmosCorePlugin.getValidActions(s, 'p1');
    expect(va.some((a) => a.action.type === 'PICK_GEM')).toBe(false);
    expect(va.some((a) => a.action.type === 'PASS')).toBe(true);
  });

  test('抽珠到上限即停：差 1 颗满时触发抽 1，只补到上限且多余的珠记为浪费', () => {
    let s = newGame(7);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c109'); // 挑蓝 → 抽 1
    setGems(p, { red: 4 });
    s.gemPool = ['blue', 'yellow', 'red', 'black', 'blue', 'red'];
    const r = act(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(gemTotal(s.players[0])).toBe(5);
    expect(r.events?.some((e) => e.type === 'GEM_WASTED')).toBe(true);
  });
});

describe('行动：存档 / 研究', () => {
  test('存档：放进档案夹、展示区补牌、触发「存档得糖」（c117 存档→额外挑 1）', () => {
    let s = newGame(11);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c117'); // 存档 → 额外挑 1
    const target = s.display[1][0];
    const r = act(s, 'p1', { type: 'FILE_CARD', cardId: target.id });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].filed.map((c) => c.id)).toEqual([target.id]);
    expect(s.display[1].length).toBe(4); // 立即补满
    expect(s.phase).toBe('extra-pick');
    expect(s.pendingPicks).toBe(1);

    // 额外挑 1 次：拿走一颗后回到 action 并换手
    const color = s.gemPool[0];
    const s2 = ok(s, 'p1', { type: 'RESOLVE_EXTRA_PICK', index: 0 });
    expect(s2.players[0].gems[color]).toBe(1);
    expect(s2.phase).toBe('action');
    expect(s2.current).toBe(1);
  });

  test('存档得分（c309）与存档抽 3（c311）：分别加 1 分指示物 / 抽 3 颗爆珠', () => {
    let s = newGame(12);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c309'); // 存档 → 1 分
    give(p, 'c311'); // 存档 → 抽 3
    const target = s.display[1][0];
    const r = act(s, 'p1', { type: 'FILE_CARD', cardId: target.id });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].bonusPoints).toBe(1);
    expect(s.players[0].tokens).toBe(1);
    expect(gemTotal(s.players[0])).toBe(3);
  });

  test('档案夹已满 / 禁止存档时不能存档', () => {
    const s = newGame(13);
    const p = s.players[0];
    p.filed.push(structuredClone(cardOf('c102'))); // 档案上限 1，已满
    const r = act(s, 'p1', { type: 'FILE_CARD', cardId: s.display[1][0].id });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('ARCHIVE_FULL');

    const s2 = newGame(13);
    const p2 = s2.players[0];
    p2.forbidden = ['file'];
    const r2 = act(s2, 'p1', { type: 'FILE_CARD', cardId: s2.display[1][0].id });
    expect(r2.valid).toBe(false);
    expect(r2.errorCode).toBe('ARCHIVE_FORBIDDEN');
  });

  test('研究：抽研究牌堆顶 3 张（仅自己可见），收回后原样放回牌库并换手', () => {
    let s = newGame(14);
    const deckBefore = s.decks[1].length;
    const r = act(s, 'p1', { type: 'START_RESEARCH', level: 1 });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.phase).toBe('research');
    expect(s.researchPool.length).toBe(3);
    expect(s.decks[1].length).toBe(deckBefore - 3);

    // 视角：当前研究者能看到研究池，其他人看不到
    const v1 = gizmosCorePlugin.getPlayerView(s, 'p1');
    const v2 = gizmosCorePlugin.getPlayerView(s, 'p2');
    expect(v1.researchPool.length).toBe(3);
    expect(v2.researchPool.length).toBe(0);

    const s2 = ok(s, 'p1', { type: 'CANCEL_RESEARCH' });
    expect(s2.researchPool.length).toBe(0);
    expect(s2.decks[1].length).toBe(deckBefore);
    expect(s2.current).toBe(1);
    expect(s2.phase).toBe('action');
  });

  test('研究后收进档案：档案 +1、其余放回牌库、换手', () => {
    let s = newGame(15);
    const p = s.players[0];
    inertStart(p);
    const r = act(s, 'p1', { type: 'START_RESEARCH', level: 3 });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    const pick = s.researchPool[0];
    const r2 = act(s, 'p1', { type: 'RESOLVE_RESEARCH', cardId: pick.id, mode: 'file' });
    expect(r2.valid, r2.errorCode).toBe(true);
    const next = r2.nextState as GizmosState;
    expect(next.players[0].filed.map((c) => c.id)).toEqual([pick.id]);
    expect(next.researchPool.length).toBe(0);
    expect(next.phase).toBe('action');
    expect(next.current).toBe(1);
  });

  test('研究后建造：从研究区支付并建造，其余回牌堆，按研究折扣结算', () => {
    let s = newGame(19);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c329'); // 研究建造 -1
    s = ok(s, 'p1', { type: 'START_RESEARCH', level: 1 });
    const pick = s.researchPool[0]; // 1 级卡 1 费 → 折扣后为 0 费
    const deckBefore = s.decks[1].length;
    const next = ok(s, 'p1', { type: 'RESOLVE_RESEARCH', cardId: pick.id, mode: 'build' });
    expect(next.players[0].cards.some((c) => c.id === pick.id)).toBe(true);
    expect(next.decks[1].length).toBe(deckBefore + 2);
    expect(next.phase).toBe('action');
    expect(next.current).toBe(1);
  });

  test('研究时不能选研究区以外的牌 / 非法模式被拒', () => {
    const s = ok(newGame(20), 'p1', { type: 'START_RESEARCH', level: 1 });
    const r = act(s, 'p1', { type: 'RESOLVE_RESEARCH', cardId: 'c999', mode: 'build' });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('INVALID_RESEARCH_CARD');
    const r2 = act(s, 'p1', { type: 'RESOLVE_RESEARCH', cardId: s.researchPool[0].id, mode: 'dance' as unknown as 'skip' });
    expect(r2.valid).toBe(false);
    expect(r2.errorCode).toBe('INVALID_MODE');
  });

  test('禁止研究时不能研究；牌堆抽空后研究被拒（DECK_EMPTY）', () => {
    const s = newGame(21);
    const p = s.players[0];
    p.forbidden = ['research'];
    expect(act(s, 'p1', { type: 'START_RESEARCH', level: 1 }).errorCode).toBe('RESEARCH_FORBIDDEN');
    const s2 = newGame(21);
    s2.decks[1] = [];
    expect(act(s2, 'p1', { type: 'START_RESEARCH', level: 1 }).errorCode).toBe('DECK_EMPTY');
  });
});

describe('建造与触发', () => {
  test('建造：支付爆珠、进入已建造区、展示区补牌并换手', () => {
    let s = newGame(11);
    const p = s.players[0];
    inertStart(p);
    placeInDisplay(s, 'c102'); // 蓝 1（1 费）
    setGems(p, { blue: 2, red: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c102' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].gems.blue).toBe(1);
    expect(s.players[0].cards.some((c) => c.id === 'c102')).toBe(true);
    expect(s.display[1].length).toBe(4);
    expect(s.current).toBe(1);
  });

  test('建造某色触发「额外挑 1」（c129 建蓝）：进入 extra-pick 阶段，可挑也可放弃', () => {
    let s = newGame(16);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c129'); // 建蓝 → 额外挑 1
    placeInDisplay(s, 'c102'); // 蓝 1
    setGems(p, { blue: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c102' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.phase).toBe('extra-pick');
    expect(s.pendingPicks).toBe(1);
    const va = gizmosCorePlugin.getValidActions(s, 'p1');
    expect(
      va.filter((a) => a.action.type === 'RESOLVE_EXTRA_PICK' && typeof (a.action as any).index === 'number').length,
    ).toBe(6);
    expect(va.some((a) => a.action.type === 'RESOLVE_EXTRA_PICK' && (a.action as any).index === undefined)).toBe(true);

    // 放弃（不带 index）→ 回到 action 并换手
    const s2 = ok(s, 'p1', { type: 'RESOLVE_EXTRA_PICK' });
    expect(s2.phase).toBe('action');
    expect(s2.pendingPicks).toBe(0);
    expect(s2.current).toBe(1);
  });

  test('建造某色触发得分（c133 建红 +1 分）', () => {
    let s = newGame(17);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c133'); // 建红 → 1 分
    placeInDisplay(s, 'c103'); // 红 1
    setGems(p, { red: 1 });
    const next = ok(s, 'p1', { type: 'BUILD_CARD', cardId: 'c103' });
    expect(next.players[0].bonusPoints).toBe(1);
    expect(next.players[0].tokens).toBe(1);
  });

  test('通用费用卡建造算作所有颜色：同时触发建红得分与建蓝额外挑', () => {
    let s = newGame(18);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c133'); // 建红 → +1 分
    give(p, 'c129'); // 建蓝 → 额外挑 1
    placeInDisplay(s, 'c333'); // 通用 7 费
    setGems(p, { red: 2, yellow: 2, blue: 2, black: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c333' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].bonusPoints).toBe(1);
    expect(s.phase).toBe('extra-pick');
    expect(s.pendingPicks).toBe(1);
    expect(gemTotal(s.players[0])).toBe(0);
  });

  test('从档案建造触发「最多挑 2 次」（c205）：连续挑两颗后回到 action', () => {
    let s = newGame(19);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c205'); // 从档案建造 → 最多挑 2 次
    p.filed.push(structuredClone(cardOf('c102'))); // 蓝 1 在档案里
    setGems(p, { blue: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c102' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].filed.length).toBe(0);
    expect(s.phase).toBe('extra-pick');
    expect(s.pendingPicks).toBe(2);

    const s2 = ok(s, 'p1', { type: 'RESOLVE_EXTRA_PICK', index: 0 });
    expect(gemTotal(s2.players[0])).toBe(1);
    expect(s2.phase).toBe('extra-pick');
    expect(s2.pendingPicks).toBe(1);
    const s3 = ok(s2, 'p1', { type: 'RESOLVE_EXTRA_PICK', index: 0 });
    expect(gemTotal(s3.players[0])).toBe(2);
    expect(s3.phase).toBe('action');
    expect(s3.current).toBe(1);
  });

  test('建造 2 级触发「最多挑 2 次」（c313）与建造双色之一触发（c225）', () => {
    let s = newGame(20);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c313'); // 建 2 级 → 最多挑 2 次
    placeInDisplay(s, 'c210'); // 蓝 2（L2）
    setGems(p, { blue: 2 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c210' });
    expect(r.valid, r.errorCode).toBe(true);
    expect((r.nextState as GizmosState).phase).toBe('extra-pick');
    expect((r.nextState as GizmosState).pendingPicks).toBe(2);

    let s2 = newGame(21);
    const p2 = s2.players[0];
    inertStart(p2);
    give(p2, 'c225'); // 建红/蓝之一 → 额外挑 1
    placeInDisplay(s2, 'c102'); // 蓝 1
    setGems(p2, { blue: 1 });
    s2 = ok(s2, 'p1', { type: 'BUILD_CARD', cardId: 'c102' });
    expect(s2.phase).toBe('extra-pick');
    expect(s2.pendingPicks).toBe(1);
  });

  test('建造双色之一触发额外研究（c331 建黄/红 → 额外研究 1）', () => {
    let s = newGame(22);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c331'); // 建黄/红 → 额外研究 1
    placeInDisplay(s, 'c128'); // 黄 1
    setGems(p, { yellow: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c128' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.phase).toBe('extra-research');

    const va = gizmosCorePlugin.getValidActions(s, 'p1');
    expect(va.some((a) => a.action.type === 'START_EXTRA_RESEARCH')).toBe(true);
    const r2 = act(s, 'p1', { type: 'START_EXTRA_RESEARCH', level: 2 });
    expect(r2.valid, r2.errorCode).toBe(true);
    const s2 = r2.nextState as GizmosState;
    expect(s2.phase).toBe('research');
    expect(s2.researchIsExtra).toBe(true);
    // 额外研究后跳过：进入收尾并换手
    const s3 = ok(s2, 'p1', { type: 'RESOLVE_RESEARCH', mode: 'skip' });
    expect(s3.phase).toBe('action');
    expect(s3.current).toBe(1);
    // c128 的 onBuild 升级生效：+1 上限 +1 档案
    expect(s3.players[0].upgrades.gemLimit).toBe(6);
    expect(s3.players[0].upgrades.storage).toBe(2);
  });

  test('建造双色之一触发额外存档（c325 建蓝/黄 → 额外存档 1）', () => {
    let s = newGame(23);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c325'); // 建蓝/黄 → 额外存档 1
    placeInDisplay(s, 'c102'); // 蓝 1
    setGems(p, { blue: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c102' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.phase).toBe('extra-file');
    const target = s.display[2][0];
    const s2 = ok(s, 'p1', { type: 'RESOLVE_EXTRA_FILE', cardId: target.id });
    expect(s2.players[0].filed.map((c) => c.id)).toEqual([target.id]);
    expect(s2.phase).toBe('action');
    expect(s2.current).toBe(1);
  });

  test('免费建造（c319 建黄/红 → 免费建 1 级）：从展示区或档案免费建造并触发建造效果，也可跳过', () => {
    // 从展示区免费建造
    let s = newGame(24);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c319'); // 建黄/红 → 免费建 1 级
    placeInDisplay(s, 'c104'); // 黄 1（用来触发 c319）
    placeInDisplay(s, 'c121'); // 1 级升级卡（免费建造目标）
    setGems(p, { yellow: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c104' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.phase).toBe('free-build');
    const va = gizmosCorePlugin.getValidActions(s, 'p1');
    expect(va.some((a) => a.action.type === 'RESOLVE_FREE_BUILD' && (a.action as any).cardId === 'c121')).toBe(true);
    expect(va.some((a) => a.action.type === 'RESOLVE_FREE_BUILD' && (a.action as any).cardId === undefined)).toBe(true);

    const s2 = ok(s, 'p1', { type: 'RESOLVE_FREE_BUILD', cardId: 'c121' });
    expect(s2.players[0].cards.some((c) => c.id === 'c121')).toBe(true);
    expect(s2.players[0].upgrades.gemLimit).toBe(6); // c121 的 onBuild 效果已生效
    expect(s2.players[0].upgrades.research).toBe(4);
    expect(gemTotal(s2.players[0])).toBe(0); // 免费：不花爆珠
    expect(s2.phase).toBe('action');
    expect(s2.current).toBe(1);

    // 从档案免费建造
    let s3 = newGame(25);
    const p3 = s3.players[0];
    inertStart(p3);
    give(p3, 'c319');
    placeInDisplay(s3, 'c104');
    p3.filed.push(structuredClone(cardOf('c125'))); // 档案里的 1 级卡
    setGems(p3, { yellow: 1 });
    s3 = ok(s3, 'p1', { type: 'BUILD_CARD', cardId: 'c104' });
    expect(s3.phase).toBe('free-build');
    const s4 = ok(s3, 'p1', { type: 'RESOLVE_FREE_BUILD', cardId: 'c125' });
    expect(s4.players[0].filed.length).toBe(0);
    expect(s4.players[0].cards.some((c) => c.id === 'c125')).toBe(true);
    expect(s4.players[0].upgrades.storage).toBe(2);

    // 跳过免费建造
    let s5 = newGame(26);
    const p5 = s5.players[0];
    inertStart(p5);
    give(p5, 'c319');
    placeInDisplay(s5, 'c104');
    setGems(p5, { yellow: 1 });
    s5 = ok(s5, 'p1', { type: 'BUILD_CARD', cardId: 'c104' });
    expect(s5.phase).toBe('free-build');
    const s6 = ok(s5, 'p1', { type: 'RESOLVE_FREE_BUILD' });
    expect(s6.phase).toBe('action');
    expect(s6.current).toBe(1);
    expect(s6.players[0].cards.length).toBe(3); // 起始卡 + c319 + c104
  });

  test('每张发明每回合只触发一次：免费建造再建一张红卡，建红得分不会重复结算', () => {
    let s = newGame(27);
    const p = s.players[0];
    inertStart(p);
    give(p, 'c133'); // 建红 → +1 分
    give(p, 'c319'); // 建黄/红 → 免费建 1 级
    placeInDisplay(s, 'c103'); // 红 1（主建造）
    placeInDisplay(s, 'c107'); // 红 1（免费建造目标）
    setGems(p, { red: 1 });
    const r = act(s, 'p1', { type: 'BUILD_CARD', cardId: 'c103' });
    expect(r.valid, r.errorCode).toBe(true);
    s = r.nextState as GizmosState;
    expect(s.players[0].bonusPoints).toBe(1);
    expect(s.phase).toBe('free-build');
    const s2 = ok(s, 'p1', { type: 'RESOLVE_FREE_BUILD', cardId: 'c107' });
    expect(s2.players[0].cards.filter((c) => c.id === 'c107').length).toBe(1);
    expect(s2.players[0].bonusPoints).toBe(1); // 没有第二次 +1
    expect(s2.phase).toBe('action');
    expect(s2.current).toBe(1);
  });

  test('刚建造的卡不会被「建造它」的动作触发', () => {
    let s = newGame(13);
    const p = s.players[0];
    inertStart(p);
    // c307：从档案建造 → +2 分；把它自己从档案建造出来时不应触发它自己
    p.filed.push(structuredClone(cardOf('c307')));
    setGems(p, { red: 5 });
    s = ok(s, 'p1', { type: 'BUILD_CARD', cardId: 'c307' });
    expect(s.players[0].cards.some((c) => c.id === 'c307')).toBe(true);
    expect(s.players[0].bonusPoints).toBe(0);
  });

  test('禁止研究（c321 8 分）/ 禁止存档（c323 7 分）：对应行动被拒且不出现在合法动作中', () => {
    let s = newGame(28);
    const p = s.players[0];
    inertStart(p);
    placeInDisplay(s, 'c321'); // 4 黑，8 分，禁止研究
    setGems(p, { black: 4 });
    s = ok(s, 'p1', { type: 'BUILD_CARD', cardId: 'c321' });
    expect(s.players[0].forbidden).toContain('research');
    expect(s.players[0].cards.find((c) => c.id === 'c321')?.points).toBe(8);
    s.current = 0;
    s.phase = 'action';
    const va = gizmosCorePlugin.getValidActions(s, 'p1');
    expect(va.some((a) => a.action.type === 'START_RESEARCH')).toBe(false);
    const r = act(s, 'p1', { type: 'START_RESEARCH', level: 1 });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('RESEARCH_FORBIDDEN');

    let s2 = newGame(29);
    const p2 = s2.players[0];
    inertStart(p2);
    placeInDisplay(s2, 'c323'); // 4 蓝，7 分，禁止存档
    setGems(p2, { blue: 4 });
    s2 = ok(s2, 'p1', { type: 'BUILD_CARD', cardId: 'c323' });
    expect(s2.players[0].cards.find((c) => c.id === 'c323')?.points).toBe(7);
    s2.current = 0;
    s2.phase = 'action';
    const r2 = act(s2, 'p1', { type: 'FILE_CARD', cardId: s2.display[1][0].id });
    expect(r2.valid).toBe(false);
    expect(r2.errorCode).toBe('ARCHIVE_FORBIDDEN');
  });

  test('不能替对手行动（NOT_YOUR_TURN）且状态不变', () => {
    const s = newGame(23);
    const before = JSON.stringify(s);
    const r = act(s, 'p2', { type: 'PICK_GEM', index: 0 });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('NOT_YOUR_TURN');
    expect(JSON.stringify(s)).toBe(before);
  });
});

/* ================================================================== *
 * 4) 终端计分 / 终局
 * ================================================================== */

describe('计分与终局', () => {
  test('终局计分：余糖计分（c333 每剩 1 颗爆珠 +1 分）与余分计分（c335 每 1 分指示物 +1 分）', () => {
    const s = newGame(30);
    const p = s.players[0];
    inertStart(p);
    setGems(p, { red: 2, blue: 1 });
    expect(totalPoints(p)).toBe(0); // 起始卡 0 分
    give(p, 'c333'); // 0 分卡
    expect(totalPoints(p)).toBe(3); // 3 颗爆珠 → +3
    give(p, 'c334'); // 第二张余糖计分：各自结算
    expect(totalPoints(p)).toBe(6);

    const s2 = newGame(31);
    const p2 = s2.players[0];
    inertStart(p2);
    p2.tokens = 3;
    p2.bonusPoints = 2;
    expect(totalPoints(p2)).toBe(2); // 只有分指示物
    give(p2, 'c335'); // 0 分卡
    expect(totalPoints(p2)).toBe(5); // 2 分 + 3 个指示物
  });

  test('卡面分 + 分指示物 + 奖励分累加', () => {
    const s = newGame(408);
    const p = s.players[0];
    inertStart(p);
    p.bonusPoints = 2;
    p.tokens = 3;
    give(p, 'c201'); // 3 分
    give(p, 'c321'); // 8 分
    expect(totalPoints(p)).toBe(13);
  });

  test('终局触发：第 16 张发明或第 4 张 3 级卡 → 触发者结束后其他人各走完最后一回合', () => {
    // 16 张发明
    let s = newGame(32, 2);
    const p = s.players[0];
    while (p.cards.length < 16) p.cards.push(structuredClone(cardOf('c102')));
    const r = act(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(r.valid, r.errorCode).toBe(true);
    const next = r.nextState as GizmosState;
    expect(next.endBy).toBe(0);
    expect(next.remainingTurns).toBe(1);
    expect(next.current).toBe(1);
    expect(next.phase).toBe('action');
    expect(r.events?.some((e) => e.type === 'END_TRIGGER')).toBe(true);
    const s2 = ok(next, 'p2', { type: 'PASS' });
    expect(s2.phase).toBe('ended');
    const rEnd = act(next, 'p2', { type: 'PASS' });
    expect(rEnd.events?.some((e) => e.type === 'GAME_OVER')).toBe(true);
    const view = gizmosCorePlugin.getPlayerView(s2, 'p1');
    expect(view.rankings).toHaveLength(2);
    expect(view.rankings!.map((r2) => r2.rank).sort()).toEqual([1, 2]);

    // 4 张 3 级卡
    let s3 = newGame(33, 2);
    const p3 = s3.players[0];
    for (const id of ['c301', 'c302', 'c303', 'c304']) p3.cards.push(structuredClone(cardOf(id)));
    const next3 = ok(s3, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(next3.endBy).toBe(0);
    expect(next3.remainingTurns).toBe(1);
  });

  test('公平轮：3 人局触发终局后其余 2 人各行动一次', () => {
    let s = newGame(202, 3);
    const p = s.players[0];
    while (p.cards.length < 16) p.cards.push(structuredClone(cardOf('c102')));
    s = ok(s, 'p1', { type: 'PICK_GEM', index: 0 });
    expect(s.endBy).toBe(0);
    expect(s.remainingTurns).toBe(2);
    expect(s.current).toBe(1);

    s = ok(s, 'p2', { type: 'PICK_GEM', index: 0 });
    expect(s.current).toBe(2);
    expect(s.phase).toBe('action');
    expect(gizmosCorePlugin.checkGameEnd(s).ended).toBe(false);

    s = ok(s, 'p3', { type: 'PICK_GEM', index: 0 });
    expect(s.phase).toBe('ended');
    const end = gizmosCorePlugin.checkGameEnd(s);
    expect(end.ended).toBe(true);
    expect(end.rankings?.length).toBe(3);
    expect(new Set(end.rankings?.map((r) => r.playerId))).toEqual(new Set(['p1', 'p2', 'p3']));
  });

  test('终局后拒绝任何动作：返回 GAME_OVER，合法动作为空', () => {
    let s = newGame(34, 2);
    s.phase = 'ended';
    const r = act(s, 'p1', { type: 'PASS' });
    expect(r.valid).toBe(false);
    expect(r.errorCode).toBe('GAME_OVER');
    expect(gizmosCorePlugin.getValidActions(s, 'p1')).toEqual([]);
    expect(gizmosCorePlugin.getTurnInfo(s).activePlayerIds).toEqual([]);
    expect(gizmosCorePlugin.getPlayerView(s, 'p1').currentId).toBeNull();
  });
});

/* ================================================================== *
 * 5) 匹配 / 视角 / 插件接口 / AI
 * ================================================================== */

describe('触发匹配 / 玩家视角 / 插件接口 / AI', () => {
  test('matchesTrigger：颜色 / 双色之一 / 通用卡（算所有颜色）/ 2 级 / 档案建造', () => {
    const bluePick = cardOf('c109').trigger; // 挑蓝
    expect(matchesTrigger(bluePick, { action: 'pick', color: 'blue' })).toBe(true);
    expect(matchesTrigger(bluePick, { action: 'pick', color: 'red' })).toBe(false);
    expect(matchesTrigger(bluePick, { action: 'build', color: 'blue' })).toBe(false);

    const anyOfBuild = cardOf('c225').trigger; // 建红/蓝之一
    expect(matchesTrigger(anyOfBuild, { action: 'build', color: 'red' })).toBe(true);
    expect(matchesTrigger(anyOfBuild, { action: 'build', color: 'blue' })).toBe(true);
    expect(matchesTrigger(anyOfBuild, { action: 'build', color: 'yellow' })).toBe(false);
    expect(matchesTrigger(anyOfBuild, { action: 'build', color: 'yellow', generic: true })).toBe(true);

    const redBuild = cardOf('c133').trigger; // 建红
    expect(matchesTrigger(redBuild, { action: 'build', color: 'blue' })).toBe(false);
    expect(matchesTrigger(redBuild, { action: 'build', generic: true })).toBe(true);

    const lvl2 = cardOf('c313').trigger;
    expect(matchesTrigger(lvl2, { action: 'build', color: 'red', level: 2 })).toBe(true);
    expect(matchesTrigger(lvl2, { action: 'build', color: 'red', level: 1 })).toBe(false);

    const archive = cardOf('c205').trigger;
    expect(matchesTrigger(archive, { action: 'build', color: 'red', fromArchive: true })).toBe(true);
    expect(matchesTrigger(archive, { action: 'build', color: 'red', fromArchive: false })).toBe(false);

    const fileTrig = cardOf('c117').trigger;
    expect(matchesTrigger(fileTrig, { action: 'file' })).toBe(true);
    expect(matchesTrigger(fileTrig, { action: 'research' })).toBe(false);
  });

  test('玩家视角：对手档案夹隐藏、研究池仅当前研究者可见、buildOptions 只给当前玩家自己的可建造卡', () => {
    const s = newGame(35, 3);
    const p1 = s.players[0];
    inertStart(p1);
    setGems(p1, { red: 5 });
    p1.filed.push(structuredClone(cardOf('c102')));
    placeInDisplay(s, 'c103'); // 红 1，可建造
    const v1 = gizmosCorePlugin.getPlayerView(s, 'p1');
    const v2 = gizmosCorePlugin.getPlayerView(s, 'p2');
    expect(v1.buildOptions['c103']?.length).toBeGreaterThan(0);
    expect(v2.buildOptions['c103']).toBeUndefined(); // p2 没有爆珠
    expect(v1.players[0].filed[0]).toHaveProperty('id');
    expect((v1.players[0].filed[0] as any).hidden).toBeUndefined();
    expect((v2.players[0].filed[0] as any).hidden).toBe(true);
    expect(v2.players[0].filedCount).toBe(1);
    // 每名玩家的各色爆珠对外可见（自己与对手都能看到具体颜色数量）
    for (const vp of v2.players) {
      for (const c of GEM_COLORS) expect(typeof vp.gems[c]).toBe('number');
    }
    expect(v2.players[0].gems.red).toBe(5);
    expect(v1).not.toHaveProperty('rngState');
    expect(v1).not.toHaveProperty('decks');
  });

  test('插件元信息与配置校验；人数 2-4；轮转顺序', () => {
    expect(gizmosCorePlugin.meta.id).toBe('gizmos_core');
    expect(gizmosCorePlugin.meta.minPlayers).toBe(2);
    expect(gizmosCorePlugin.meta.maxPlayers).toBe(4);
    expect(gizmosCorePlugin.meta.defaultConfig).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(gizmosCorePlugin.meta.configOptions?.turnTimeoutSeconds).toEqual([60, 120, 180, 300]);
    expect(gizmosCorePlugin.meta.configOptions?.difficulty).toEqual(['easy', 'normal', 'hard']);
    expect(normalizeConfig({ turnTimeoutSeconds: 60, difficulty: 'hard' })).toEqual({ turnTimeoutSeconds: 60, difficulty: 'hard' });
    expect(normalizeConfig({ turnTimeoutSeconds: 999, difficulty: 'godlike' })).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(normalizeConfig(null)).toEqual({ turnTimeoutSeconds: 120, difficulty: 'normal' });

    for (const n of [2, 3, 4]) {
      const s = newGame(13, n);
      expect(s.players.length).toBe(n);
      expect(s.display[1].length).toBe(4);
      expect(s.display[2].length).toBe(3);
      expect(s.display[3].length).toBe(2);
    }
    expect(() => newGame(13, 1)).toThrow();
    expect(() => newGame(13, 5)).toThrow();

    let s = newGame(203, 4);
    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      expect(s.players[s.current].id).toBe(id);
      expect(gizmosCorePlugin.getTurnInfo(s).activePlayerIds).toEqual([id]);
      s = ok(s, id, { type: 'PICK_GEM', index: 0 });
    }
    expect(s.players[s.current].id).toBe('p1');
    expect(s.turn).toBe(5);
  });

  test('阶段错误码：非法索引 / 阶段不匹配 / 非法卡牌 / 起始卡不可建造', () => {
    const s = newGame(401);
    expect(act(s, 'p1', { type: 'PICK_GEM', index: 99 }).errorCode).toBe('INVALID_GEM_INDEX');
    expect(act(s, 'p1', { type: 'PICK_GEM', index: -1 }).errorCode).toBe('INVALID_GEM_INDEX');
    expect(act(s, 'p1', { type: 'RESOLVE_RESEARCH', mode: 'skip' }).errorCode).toBe('ACTION_NOT_ALLOWED_IN_PHASE');
    expect(act(s, 'p1', { type: 'CHOOSE_COLOR', color: 'red' }).errorCode).toBe('ACTION_NOT_ALLOWED_IN_PHASE');
    expect(act(s, 'p1', { type: 'RESOLVE_EXTRA_FILE', cardId: 'x' }).errorCode).toBe('ACTION_NOT_ALLOWED_IN_PHASE');
    expect(act(s, 'p1', { type: 'RESOLVE_EXTRA_PICK', index: 0 }).errorCode).toBe('ACTION_NOT_ALLOWED_IN_PHASE');
    expect(act(s, 'p1', { type: 'RESOLVE_FREE_BUILD' }).errorCode).toBe('ACTION_NOT_ALLOWED_IN_PHASE');
    expect(act(s, 'p1', { type: 'BUILD_CARD', cardId: 'nope' }).errorCode).toBe('CARD_NOT_BUILDABLE');
    expect(act(s, 'p1', { type: 'FILE_CARD', cardId: 'nope' }).errorCode).toBe('CARD_NOT_IN_DISPLAY');
    expect(act(s, 'p1', { type: 'START_RESEARCH', level: 9 as unknown as 1 }).errorCode).toBe('INVALID_LEVEL');
    expect(act(s, 'p1', { type: 'NOPE' } as unknown as GizmosAction).errorCode).toBe('INVALID_ACTION');
    const p = s.players[0];
    for (const c of GEM_COLORS) p.gems[c] = 9;
    expect(act(s, 'p1', { type: 'BUILD_CARD', cardId: 'start-p1' }).errorCode).toBe('START_CARD_NOT_BUILDABLE');
  });

  test('合法动作列表：只给当前玩家，且列表中每个动作都能被实际执行', () => {
    const s = newGame(403);
    const acts = gizmosCorePlugin.getValidActions(s, 'p1');
    const types = new Set(acts.map((a) => a.type));
    expect(types.has('PICK_GEM')).toBe(true);
    expect(types.has('FILE_CARD')).toBe(true);
    expect(types.has('START_RESEARCH')).toBe(true);
    expect(types.has('PASS')).toBe(true);
    expect(gizmosCorePlugin.getValidActions(s, 'p2').length).toBe(0);
    for (const a of acts) {
      const r = act(s, 'p1', a.action);
      expect(r.valid, `valid action rejected: ${a.type} ${r.errorCode ?? ''}`).toBe(true);
    }
  });

  test('研究阶段的合法动作：可建造方案 / 存档 / 跳过 / 取消', () => {
    let s = newGame(404);
    for (const c of GEM_COLORS) s.players[0].gems[c] = 4;
    s.players[0].gems.red = 5;
    s = ok(s, 'p1', { type: 'START_RESEARCH', level: 1 });
    const acts = gizmosCorePlugin.getValidActions(s, 'p1');
    const types = new Set(acts.map((a) => a.type));
    expect(types.has('RESOLVE_RESEARCH')).toBe(true);
    expect(types.has('CANCEL_RESEARCH')).toBe(true);
    expect(types.has('PICK_GEM')).toBe(false);
    const modes = new Set(
      acts.filter((a) => a.action.type === 'RESOLVE_RESEARCH').map((a) => (a.action as { mode: string }).mode),
    );
    expect(modes.has('build')).toBe(true);
    expect(modes.has('skip')).toBe(true);
  });

  test('getPlayerView：同一状态对同一观察者稳定，且原状态不被视图修改', () => {
    const s = newGame(502, 3);
    const before = JSON.stringify(s);
    const v1 = gizmosCorePlugin.getPlayerView(s, 'p2');
    const v2 = gizmosCorePlugin.getPlayerView(s, 'p2');
    expect(JSON.stringify(v1)).toBe(JSON.stringify(v2));
    expect(JSON.stringify(s)).toBe(before);
    expect(v1.players.length).toBe(3);
    expect(v1.gameId).toBe('gizmos_core');
  });

  test('AI：三档难度在 2-4 人局都只返回合法动作并打完整局', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      for (const n of [2, 3, 4]) {
        let s = newGame(600 + n, n, { difficulty });
        let guard = 0;
        let special = 0;
        while (!gizmosCorePlugin.checkGameEnd(s).ended && guard++ < 6000) {
          const id = gizmosCorePlugin.getTurnInfo(s).activePlayerIds[0];
          if (!id) break;
          const action = gizmosCorePlugin.pickBotAction(s, id);
          const r = act(s, id, action);
          expect(
            r.valid,
            `bot action rejected: ${difficulty}/${n} ${JSON.stringify(action)} -> ${r.errorCode ?? ''} phase=${s.phase}`,
          ).toBe(true);
          if (!r.nextState) break;
          if (s.phase !== 'action') special += 1;
          s = r.nextState;
        }
        expect(guard, `bot game did not end: ${difficulty}/${n}`).toBeLessThan(6000);
        const end = gizmosCorePlugin.checkGameEnd(s);
        expect(end.ended).toBe(true);
        expect(end.rankings?.length).toBe(n);
        for (const row of end.rankings ?? []) expect(row.score).toBeGreaterThanOrEqual(0);
        void special;
      }
    }
  });

  test('AI：决策可重复；非当前玩家调用 pickBotAction 会抛错', () => {
    const s = newGame(700, 3);
    const action = chooseBotAction(s, 'hard');
    expect(action).toBeTruthy();
    expect(chooseBotAction(s, 'hard')).toEqual(action);
    const r = act(s, 'p1', action);
    expect(r.valid).toBe(true);
    expect(() => gizmosCorePlugin.pickBotAction(newGame(701, 2), 'p2')).toThrow();
  });
});
