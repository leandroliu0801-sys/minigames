import { describe, expect, it } from 'vitest';
import {
  ANIMAL_CARDS, BOARD_CELLS, BOARD_NEIGHBORS, BOARD_SIDES, CARD_BY_ID, CELL_COORDS, CELL_IDS,
  CELL_NEIGHBORS, DEFAULT_CONFIG, GAME_ID, HAND_LIMIT, TERR_COUNTS, TERR_IDS, TOTAL_CARDS, TOTAL_CUBES,
  TOTAL_TOKENS, cellAt, cellsOf, neighborsOf,
  habitatCoreInternals as I, habitatCorePlugin as P,
  type BoardSide, type HabitatAction, type HabitatConfig, type HabitatEvent, type HabitatPlayerState,
  type HabitatState,
} from '../src/index';

const PB = 'p1';

function players(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), nickname: 'P' + (i + 1), seat: i }));
}
function mk(n = 3, rngSeed = 'seed-1', config: Partial<HabitatConfig> = {}): HabitatState {
  return P.setup({ players: players(n), config: { ...DEFAULT_CONFIG, ...config }, rngSeed });
}
function must(s: HabitatState, pid: string, a: HabitatAction): { state: HabitatState; events: HabitatEvent[] } {
  const r = P.applyAction(s, pid, a);
  expect(r.valid, `${a.type} should be valid: ${r.errorCode}`).toBe(true);
  return { state: r.nextState as HabitatState, events: (r.events ?? []) as HabitatEvent[] };
}
function apply(s: HabitatState, a: HabitatAction, pid = PB): HabitatState {
  return must(s, pid, a).state;
}
function illegal(s: HabitatState, a: HabitatAction, code?: string, pid = PB) {
  const before = JSON.stringify(s);
  const r = P.applyAction(s, pid, a);
  expect(r.valid, `${a.type} should be illegal`).toBe(false);
  if (code) expect(r.errorCode).toBe(code);
  expect(r.nextState).toBeUndefined();
  expect(JSON.stringify(s)).toBe(before);
}
function edit(s: HabitatState, fn: (x: HabitatState) => void): HabitatState {
  const c = structuredClone(s);
  fn(c);
  return c;
}
function put(s: HabitatState, cells: Record<string, string[]>, pid = PB): HabitatState {
  return edit(s, (c) => {
    const p = c.players.find((x) => x.id === pid)!;
    for (const [cid, st] of Object.entries(cells)) p.board[cid].stack = st.slice();
  });
}
function giveCard(s: HabitatState, cardId: string, cubesLeft?: number, pid = PB): HabitatState {
  return edit(s, (c) => {
    const p = c.players.find((x) => x.id === pid)!;
    const def = CARD_BY_ID[cardId];
    const di = c.deck.indexOf(cardId);
    if (di >= 0) c.deck.splice(di, 1);
    else {
      const mi = c.market.indexOf(cardId);
      if (mi >= 0) c.market.splice(mi, 1);
    }
    const left = cubesLeft ?? def.cubes;
    c.cubePool -= left;
    p.hand.push({ cardId, cubesLeft: left });
  });
}
/** 只在「直接构造的棋盘」上做栖息地/计分断言用的玩家对象（不走守恒校验）。 */
function playerOn(
  side: BoardSide,
  cells: Record<string, string[]>,
  fn?: (p: HabitatPlayerState) => void,
): HabitatPlayerState {
  const s = mk(2, 'board-seed', { boardSide: side, turnTimeoutSeconds: 120 });
  const p = s.players[0];
  for (const [cid, st] of Object.entries(cells)) {
    if (!p.board[cid]) throw new Error(`cell ${cid} not on side ${side}`);
    p.board[cid].stack = st.slice();
  }
  if (fn) fn(p);
  return p;
}

/** 完整走一个玩家回合：取 3 枚 → 依次暂放到空格 → 确认 → 结束回合。 */
function turn(s: HabitatState, pid = 'p1', zone?: string): { s: HabitatState; events: HabitatEvent[] } {
  const z = zone ?? Object.keys(s.zones).find((k) => s.zones[k].length === 3) ?? 'zone_1';
  const events: HabitatEvent[] = [];
  let r = must(s, pid, { type: 'TAKE_TOKENS', zone: z });
  events.push(...r.events);
  let cur = r.state;
  for (;;) {
    const p = cur.players.find((x) => x.id === pid)!;
    if (!p.pending.length) break;
    const terr = p.pending[0];
    const cell = cellsOf(cur.boardSide).find((c) => {
      if (p.board[c.id].cube) return false;
      if (p.staged.some((x) => x.cell === c.id)) return false;
      return p.board[c.id].stack.length === 0;
    })!;
    r = must(cur, pid, { type: 'PLACE_TOKEN', cell: cell.id, terr });
    events.push(...r.events);
    cur = r.state;
  }
  r = must(cur, pid, { type: 'CONFIRM_PLACEMENT' });
  events.push(...r.events);
  cur = r.state;
  r = must(cur, pid, { type: 'END_TURN' });
  events.push(...r.events);
  return { s: r.state, events };
}

/* ------------------------------------------------------------------ meta / setup */

describe('meta 与开局（官方配件）', () => {
  it('meta：2–4 人，默认 A 面河流 + 120 秒', () => {
    expect(GAME_ID).toBe('habitat_core');
    expect(P.meta.id).toBe('habitat_core');
    expect(P.meta.minPlayers).toBe(2);
    expect(P.meta.maxPlayers).toBe(4);
    expect(P.meta.defaultSkinId).toBe('cat_patisserie');
    expect(P.meta.defaultConfig).toEqual({ boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(P.meta.configOptions?.turnTimeoutSeconds).toEqual([60, 120, 180, 300]);
    expect(P.meta.configOptions?.boardSide).toEqual(['river', 'island']);
    expect(P.meta.configOptions?.difficulty).toEqual(['easy', 'normal', 'hard']);
  });

  it('normalizeConfig 兜底', () => {
    expect(I.normalizeConfig(undefined)).toEqual({ boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({ boardSide: 'island', turnTimeoutSeconds: 180 })).toEqual({ boardSide: 'island', turnTimeoutSeconds: 180, difficulty: 'normal' });
    expect(I.normalizeConfig({ boardSide: 'moon', turnTimeoutSeconds: 45 })).toEqual({ boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'normal' });
    expect(I.normalizeConfig({ boardSide: 'island', turnTimeoutSeconds: '300' })).toEqual({ boardSide: 'island', turnTimeoutSeconds: 300, difficulty: 'normal' });
    expect(I.normalizeConfig({ difficulty: 'hard' })).toEqual({ boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'hard' });
    expect(I.normalizeConfig({ difficulty: 'nightmare' } as never)).toEqual({ boardSide: 'river', turnTimeoutSeconds: 120, difficulty: 'normal' });
  });

  it('配件：120 枚地形片（灰 23/蓝 23/棕 21/绿 19/黄 19/红 15）、32 张卡、96 颗卡面方块格', () => {
    expect(TOTAL_TOKENS).toBe(120);
    expect(TERR_COUNTS).toEqual({ terr_grey: 23, terr_blue: 23, terr_brown: 21, terr_green: 19, terr_yellow: 19, terr_red: 15 });
    expect(Object.values(TERR_COUNTS).reduce((a, b) => a + b, 0)).toBe(120);
    expect(TERR_IDS).toHaveLength(6);
    expect(TOTAL_CARDS).toBe(32);
    expect(ANIMAL_CARDS).toHaveLength(32);
    expect(ANIMAL_CARDS.reduce((s, c) => s + c.cubes, 0)).toBe(96);
    expect(TOTAL_CUBES).toBe(96);
  });

  it('开局：5 区各 3 枚、明卡 5 张、暗牌 27 张、布袋 105 枚、方块储备 96', () => {
    for (const n of [2, 3, 4]) {
      const s = mk(n);
      expect(s.phase).toBe('TOKEN_TAKE');
      expect(s.round).toBe(1);
      expect(s.boardSide).toBe('river');
      expect(s.activePlayerId).toBe('p1');
      expect(s.players).toHaveLength(n);
      expect(Object.keys(s.zones)).toEqual(['zone_1', 'zone_2', 'zone_3', 'zone_4', 'zone_5']);
      for (const z of Object.keys(s.zones)) expect(s.zones[z]).toHaveLength(3);
      expect(s.bag).toHaveLength(105);
      expect(s.market).toHaveLength(5);
      expect(s.deck).toHaveLength(27);
      expect(s.cubePool).toBe(96);
      expect(s.pendingEndGame).toBe(false);
      expect(s.endReason).toBeNull();
      for (const p of s.players) {
        expect(Object.keys(p.board)).toHaveLength(23);
        expect(p.pending).toEqual([]);
        expect(p.staged).toEqual([]);
        expect(p.hand).toEqual([]);
        expect(p.completed).toEqual([]);
        expect(p.cardTaken).toBe(false);
        expect(p.cubesPlaced).toBe(0);
        for (const cid of Object.keys(p.board)) expect(p.board[cid]).toEqual({ stack: [], cube: false });
      }
      expect(I.checkInvariants(s)).toEqual([]);
    }
  });

  it('B 面岛屿开局 25 格', () => {
    const s = mk(2, 'seed-2', { boardSide: 'island', turnTimeoutSeconds: 120 });
    expect(s.boardSide).toBe('island');
    for (const p of s.players) expect(Object.keys(p.board)).toHaveLength(25);
    // 岛屿版上 A 面不存在的格（第 7 行 G）存在，河流版的 A5 在岛屿版不存在（岛屿 A 行只有 4 格）
    expect(s.players[0].board.cell_G1).toBeDefined();
    expect(s.players[0].board.cell_A5).toBeUndefined();
    expect(I.checkInvariants(s)).toEqual([]);
  });

  it('同 seed 复现、不同 seed 打乱不同', () => {
    const a = mk(3, 'seed-a');
    const b = mk(3, 'seed-a');
    const c = mk(3, 'seed-b');
    expect(JSON.stringify([a.zones, a.market, a.deck, a.bag])).toBe(JSON.stringify([b.zones, b.market, b.deck, b.bag]));
    expect(JSON.stringify([a.zones, a.market, a.deck, a.bag])).not.toBe(JSON.stringify([c.zones, c.market, c.deck, c.bag]));
  });
});

/* ------------------------------------------------------------------ board */

describe('官方版图（A 面河流 23 格 / B 面岛屿 25 格）', () => {
  it('格数与行分布：river 5-4-5-4-5（23）；island 4-3-4-3-4-3-4（25）', () => {
    expect(BOARD_CELLS.river).toHaveLength(23);
    expect(BOARD_CELLS.island).toHaveLength(25);
    const rowCounts = (side: BoardSide) => {
      const m = new Map<number, number>();
      for (const c of BOARD_CELLS[side]) m.set(c.q, (m.get(c.q) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    };
    expect(rowCounts('river')).toEqual([5, 4, 5, 4, 5]);
    expect(rowCounts('island')).toEqual([4, 3, 4, 3, 4, 3, 4]);
    expect(new Set(BOARD_CELLS.river.map((c) => c.id)).size).toBe(23);
    expect(new Set(BOARD_CELLS.island.map((c) => c.id)).size).toBe(25);
    expect(BOARD_SIDES).toEqual(['river', 'island']);
  });

  it('坐标：尖顶六边形（相邻格像素距离 ≈ 64.0859；行距 55.5）', () => {
    for (const side of BOARD_SIDES) {
      const cells = cellsOf(side);
      for (const c of cells) {
        // x = √3 R (r + q/2)，y = 1.5 R q，R = 37
        expect(c.x).toBeCloseTo(Math.sqrt(3) * 37 * (c.r + c.q / 2), 3);
        expect(c.y).toBeCloseTo(1.5 * 37 * c.q, 3);
        expect(cellAt(side, c.q, c.r)?.id).toBe(c.id);
        for (const nid of neighborsOf(side, c.id)) {
          const n = cells.find((x) => x.id === nid)!;
          expect(n, `${side} ${c.id} -> ${nid}`).toBeDefined();
          const dist = Math.hypot(n.x - c.x, n.y - c.y);
          expect(dist).toBeCloseTo(64.0859, 2);
          expect(BOARD_NEIGHBORS[side][nid]).toContain(c.id);
        }
      }
    }
    expect(cellAt('river', 9, 9)).toBeNull();
    // 兼容别名指向 A 面
    expect(CELL_IDS).toEqual(BOARD_CELLS.river.map((c) => c.id));
    expect(CELL_IDS).toHaveLength(23);
    expect(Object.keys(CELL_COORDS)).toHaveLength(23);
    expect(CELL_NEIGHBORS).toBe(BOARD_NEIGHBORS.river);
  });

  it('邻接：每格 2–6 个邻格且互相对称，无越界', () => {
    for (const side of BOARD_SIDES) {
      for (const c of cellsOf(side)) {
        const ns = neighborsOf(side, c.id);
        expect(ns.length).toBeGreaterThanOrEqual(2);
        expect(ns.length).toBeLessThanOrEqual(6);
        expect(new Set(ns).size).toBe(ns.length);
        for (const nid of ns) expect(neighborsOf(side, nid)).toContain(c.id);
      }
    }
    // 中心格 B2 六个邻格
    expect([...neighborsOf('river', 'cell_B2')].sort()).toEqual(
      ['cell_A2', 'cell_A3', 'cell_B1', 'cell_B3', 'cell_C2', 'cell_C3'],
    );
  });
});

/* ------------------------------------------------------------------ cards */

describe('官方 32 张动物卡（分值、栖息地与爪印格）', () => {
  it('每张卡自洽：方块槽数 = 分值档数-1；栖息地格数 = pattern 格数；anchor 在 (0,0)；分值严格递减到 0', () => {
    const nos = ANIMAL_CARDS.map((c) => c.no).sort((a, b) => a - b);
    expect(nos).toEqual(Array.from({ length: 32 }, (_, i) => i + 1));
    for (const c of ANIMAL_CARDS) {
      expect(c.id).toMatch(/^card_\d\d$/);
      expect(c.points).toHaveLength(c.cubes + 1);
      expect(c.habitat).toHaveLength(c.pattern.length);
      expect(c.px).toHaveLength(c.pattern.length);
      expect(c.pattern.length).toBeGreaterThanOrEqual(2);
      expect(c.points[c.points.length - 1]).toBe(0);
      for (let i = 1; i < c.points.length; i++) expect(c.points[i]).toBeLessThan(c.points[i - 1]);
      expect(c.anchor).toBeGreaterThanOrEqual(0);
      expect(c.anchor).toBeLessThan(c.pattern.length);
      expect(c.pattern[c.anchor].dq).toBe(0);
      expect(c.pattern[c.anchor].dr).toBe(0);
      expect(c.habitat[c.anchor].terr).toBe(c.pattern[c.anchor].building ? 'red_top' : c.colorHint);
      expect(c.colorHint).toBe(c.pattern[c.anchor].terr);
      // 每个栖息地格都对应一个 pattern 格（建筑写作 red_top）
      for (let i = 0; i < c.pattern.length; i++) {
        expect(c.habitat[i].h).toBe(c.pattern[i].h);
        if (c.pattern[i].building) expect(c.habitat[i].terr).toBe('red_top');
        else expect(c.habitat[i].terr).toBe(c.pattern[i].terr);
      }
      expect(CARD_BY_ID[c.id]).toBe(c);
    }
  });

  it('抽查官方卡面数据', () => {
    expect(CARD_BY_ID.card_01).toMatchObject({ no: 1, cubes: 3, anchor: 2, points: [15, 9, 4, 0] });
    expect(CARD_BY_ID.card_12).toMatchObject({ no: 12, cubes: 2, points: [12, 5, 0] });
    expect(CARD_BY_ID.card_13).toMatchObject({ no: 13, cubes: 2, points: [18, 8, 0] });
    expect(CARD_BY_ID.card_25).toMatchObject({ no: 25, cubes: 2, points: [11, 5, 0] });
    expect(CARD_BY_ID.card_31).toMatchObject({ no: 31, cubes: 5, points: [17, 12, 8, 5, 2, 0] });
    expect(CARD_BY_ID.card_05).toMatchObject({ no: 5, cubes: 5, points: [15, 10, 6, 4, 2, 0] });
    expect(CARD_BY_ID.card_06.pattern[0]).toMatchObject({ building: true, terr: 'terr_red', h: 2 });
    expect(CARD_BY_ID.card_06.pattern[1]).toMatchObject({ building: false, terr: 'terr_blue', h: 1 });
  });
});

/* ------------------------------------------------------------------ stacking */

describe('叠放规则（官方图解）', () => {
  it('空格任意；灰→灰；棕→棕；绿→棕/棕棕；红→红/棕/灰（恰好 2 层）；蓝/黄不可叠', () => {
    for (const t of TERR_IDS) expect(I.canStackOn([], t)).toBe(true);
    // 灰
    expect(I.canStackOn(['terr_grey'], 'terr_grey')).toBe(true);
    for (const t of ['terr_blue', 'terr_brown', 'terr_green', 'terr_yellow']) expect(I.canStackOn(['terr_grey'], t)).toBe(false);
    expect(I.canStackOn(['terr_grey', 'terr_grey'], 'terr_grey')).toBe(true);
    expect(I.canStackOn(['terr_grey', 'terr_grey', 'terr_grey'], 'terr_grey')).toBe(false); // 最多 3 层
    // 棕
    expect(I.canStackOn(['terr_brown'], 'terr_brown')).toBe(true);
    expect(I.canStackOn(['terr_brown'], 'terr_green')).toBe(true);
    expect(I.canStackOn(['terr_brown'], 'terr_red')).toBe(true);
    expect(I.canStackOn(['terr_brown'], 'terr_grey')).toBe(false);
    expect(I.canStackOn(['terr_brown', 'terr_brown'], 'terr_brown')).toBe(false);
    expect(I.canStackOn(['terr_brown', 'terr_brown'], 'terr_green')).toBe(true);
    expect(I.canStackOn(['terr_brown', 'terr_brown'], 'terr_red')).toBe(false); // 红只能叠在第 1 层上
    // 绿
    expect(I.canStackOn(['terr_green'], 'terr_brown')).toBe(false);
    expect(I.canStackOn(['terr_green'], 'terr_red')).toBe(false);
    expect(I.canStackOn(['terr_brown', 'terr_green'], 'terr_red')).toBe(false);
    // 红
    expect(I.canStackOn(['terr_red'], 'terr_red')).toBe(true);
    expect(I.canStackOn(['terr_brown'], 'terr_red')).toBe(true);
    expect(I.canStackOn(['terr_grey'], 'terr_red')).toBe(true);
    expect(I.canStackOn(['terr_red'], 'terr_green')).toBe(false);
    expect(I.canStackOn(['terr_grey', 'terr_red'], 'terr_red')).toBe(false);
    expect(I.canStackOn(['terr_brown', 'terr_red'], 'terr_green')).toBe(false);
    // 蓝 / 黄 不可叠
    for (const t of TERR_IDS) {
      expect(I.canStackOn(['terr_blue'], t)).toBe(false);
      expect(I.canStackOn(['terr_yellow'], t)).toBe(false);
    }
    // 满 3 层不可再叠
    for (const t of TERR_IDS) expect(I.canStackOn(['terr_brown', 'terr_brown', 'terr_green'], t)).toBe(false);
  });

  it('建筑 = 恰好 2 层红顶，底为红/棕/灰', () => {
    expect(I.isBuildingStack(['terr_red', 'terr_red'])).toBe(true);
    expect(I.isBuildingStack(['terr_brown', 'terr_red'])).toBe(true);
    expect(I.isBuildingStack(['terr_grey', 'terr_red'])).toBe(true);
    expect(I.isBuildingStack(['terr_green', 'terr_red'])).toBe(false);
    expect(I.isBuildingStack(['terr_red'])).toBe(false);
    expect(I.isBuildingStack(['terr_grey', 'terr_brown', 'terr_red'])).toBe(false);
  });
});

/* ------------------------------------------------------------------ turn flow */

describe('取片 → 暂放/撤回/确认 → 结束回合', () => {
  it('取片：一次取 3 枚；非当前玩家被拒；空区被拒；阶段不对被拒', () => {
    const s = mk(2);
    const toks = s.zones.zone_1.slice();
    illegal(s, { type: 'TAKE_TOKENS', zone: 'zone_1' }, 'NOT_YOUR_TURN', 'p2');
    const r = must(s, PB, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    expect(r.state.phase).toBe('TOKEN_PLACE');
    expect(r.state.players[0].pending).toEqual(toks);
    expect(r.state.zones.zone_1).toEqual([]);
    expect(r.events).toEqual([{ type: 'TOKENS_TAKEN', actorId: PB, zone: 'zone_1', tokens: toks }]);
    illegal(r.state, { type: 'TAKE_TOKENS', zone: 'zone_2' }, 'WRONG_PHASE');
    const s2 = edit(s, (c) => { c.zones.zone_2 = []; });
    illegal(s2, { type: 'TAKE_TOKENS', zone: 'zone_2' }, 'BAD_ZONE');
    illegal(s, { type: 'TAKE_TOKENS', zone: 'zone_9' }, 'BAD_ZONE');
  });

  it('暂放不算已放置：可在暂放 1 枚后确认（留在 TOKEN_PLACE 继续放剩下 2 枚），撤回把片退回暂存区', () => {
    let s = mk(2);
    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    const toks = s.players[0].pending.slice();
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: toks[0] });
    expect(s.players[0].staged).toEqual([{ cell: 'cell_A1', terr: toks[0] }]);
    expect(s.players[0].pending).toEqual([toks[1], toks[2]]);
    expect(s.players[0].board.cell_A1.stack).toEqual([]); // 暂放不进棋盘

    // 错误地形 / 不存在的格
    const missing = TERR_IDS.find((t) => !s.players[0].pending.includes(t))!;
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_A2', terr: missing }, 'NO_TOKEN');
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_Z9', terr: toks[1] }, 'BAD_CELL');

    // 只确认已暂放的 1 枚 → 留在 TOKEN_PLACE
    const conf = must(s, PB, { type: 'CONFIRM_PLACEMENT' });
    s = conf.state;
    expect(s.players[0].board.cell_A1.stack).toEqual([toks[0]]);
    expect(s.players[0].staged).toEqual([]);
    expect(s.players[0].pending).toHaveLength(2);
    expect(s.phase).toBe('TOKEN_PLACE');
    expect(conf.events.map((e) => e.type)).toEqual(['TOKEN_PLACED', 'PLACEMENT_CONFIRMED']);
    illegal(s, { type: 'CONFIRM_PLACEMENT' }, 'NOT_ALL_STAGED');
    illegal(s, { type: 'END_TURN' }, 'WRONG_PHASE');

    // 再暂放 2 枚：撤回（无参数 → 最后一枚；带格 → 该格最后一枚）
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A2', terr: toks[1] });
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A3', terr: toks[2] });
    expect(s.players[0].staged).toHaveLength(2);
    s = apply(s, { type: 'UNDO_TOKEN' });
    expect(s.players[0].staged).toEqual([{ cell: 'cell_A2', terr: toks[1] }]);
    expect(s.players[0].pending).toEqual([toks[2]]);
    s = apply(s, { type: 'UNDO_TOKEN', cell: 'cell_A2' });
    expect(s.players[0].staged).toEqual([]);
    expect(s.players[0].pending).toEqual([toks[2], toks[1]]);
    illegal(s, { type: 'UNDO_TOKEN' }, 'NO_STAGED');

    // 放完 2 枚 → 确认 → 进入 TURN_END
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_E5', terr: s.players[0].pending[0] });
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_E4', terr: s.players[0].pending[0] });
    expect(s.phase).toBe('TOKEN_PLACE');
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    expect(s.phase).toBe('TURN_END');
    expect(s.players[0].board.cell_E5.stack).toHaveLength(1);
    expect(s.players[0].board.cell_E4.stack).toHaveLength(1);
    expect(I.checkInvariants(s)).toEqual([]);
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_D4', terr: toks[0] }, 'WRONG_PHASE');
  });

  it('同回合把多枚暂放到同一格（按暂放叠加校验叠放合法性）', () => {
    let s = mk(2);
    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    s = edit(s, (c) => { c.players[0].pending = ['terr_brown', 'terr_brown', 'terr_green']; });
    illegal(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: 'terr_red' }, 'NO_TOKEN');
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: 'terr_brown' });
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: 'terr_brown' });
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: 'terr_green' });
    s = apply(s, { type: 'CONFIRM_PLACEMENT' });
    expect(s.players[0].board.cell_A1.stack).toEqual(['terr_brown', 'terr_brown', 'terr_green']);
    expect(I.scorePlayer(s.players[0], 'river').tree).toBe(7);
  });

  it('方块格不能放地形片（CELL_HAS_CUBE）；蓝/黄不可叠（BAD_STACK）', () => {
    let s = mk(2);
    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    const terr = s.players[0].pending[0];
    const s1 = edit(s, (c) => { c.players[0].board.cell_A1.cube = true; });
    illegal(s1, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr }, 'CELL_HAS_CUBE');
    const s2 = edit(s, (c) => {
      c.players[0].pending = ['terr_blue'];
      c.players[0].board.cell_A2.stack = ['terr_blue'];
    });
    illegal(s2, { type: 'PLACE_TOKEN', cell: 'cell_A2', terr: 'terr_blue' }, 'BAD_STACK');
  });

  it('回合结束：补满被取空的区、明卡补到 5 张、轮转、整轮结束 round+1', () => {
    const s = mk(2);
    const a = turn(s, 'p1', 'zone_1').s;
    expect(a.activePlayerId).toBe('p2');
    expect(a.round).toBe(1);
    expect(a.phase).toBe('TOKEN_TAKE');
    expect(a.zones.zone_1).toHaveLength(3);
    expect(a.bag).toHaveLength(102);
    expect(a.players[1].cardTaken).toBe(false);
    expect(a.players[1].pending).toEqual([]);
    expect(I.checkInvariants(a)).toEqual([]);

    // p2 取明卡后结束 → 明卡补 1 张（牌堆 27→26），轮到 p1 且进入第 2 轮
    const cardId = a.market[0];
    const r1 = must(a, 'p2', { type: 'TAKE_TOKENS', zone: 'zone_2' });
    let b = r1.state;
    b = apply(b, { type: 'TAKE_CARD', cardId }, 'p2');
    expect(b.market).toHaveLength(4);
    for (;;) {
      const p = b.players.find((x) => x.id === 'p2')!;
      if (!p.pending.length) break;
      const cell = cellsOf(b.boardSide).find((c) => !p.board[c.id].cube && !p.staged.some((x) => x.cell === c.id) && p.board[c.id].stack.length === 0)!;
      b = apply(b, { type: 'PLACE_TOKEN', cell: cell.id, terr: p.pending[0] }, 'p2');
    }
    b = apply(b, { type: 'CONFIRM_PLACEMENT' }, 'p2');
    const r2 = must(b, 'p2', { type: 'END_TURN' });
    b = r2.state;
    expect(b.activePlayerId).toBe('p1');
    expect(b.round).toBe(2);
    expect(r2.events.map((e) => e.type)).toEqual(['TURN_ENDED', 'ROUND_START']);
    expect(b.market).toHaveLength(5);
    expect(b.deck).toHaveLength(26);
    expect(b.players[1].hand).toEqual([{ cardId, cubesLeft: CARD_BY_ID[cardId].cubes }]);
    expect(I.checkInvariants(b)).toEqual([]);
  });

  it('非法动作对象 / 未知动作', () => {
    const s = mk(2);
    const r1 = P.applyAction(s, PB, null as unknown as HabitatAction);
    expect(r1.valid).toBe(false);
    expect(r1.errorCode).toBe('INVALID_ACTION');
    const r2 = P.applyAction(s, PB, { type: 'DANCE' } as unknown as HabitatAction);
    expect(r2.valid).toBe(false);
    expect(r2.errorCode).toBe('INVALID_ACTION');
    const r3 = P.applyAction(s, 'ghost', { type: 'TAKE_TOKENS', zone: 'zone_1' });
    expect(r3.valid).toBe(false);
    expect(r3.errorCode).toBe('NOT_YOUR_TURN');
  });
});

/* ------------------------------------------------------------------ take card */

describe('拿动物卡（任意时机、每回合至多 1 张、未完成 ≤4 张）', () => {
  it('TOKEN_TAKE / TOKEN_PLACE（含暂放未确认）/ TURN_END 都能拿卡；每回合仅 1 张', () => {
    // TOKEN_TAKE 阶段
    let s = mk(2);
    s = apply(s, { type: 'TAKE_CARD', cardId: s.market[0] });
    expect(s.players[0].hand).toHaveLength(1);
    expect(s.players[0].cardTaken).toBe(true);
    const cardId = s.players[0].hand[0].cardId;
    expect(s.players[0].hand[0].cubesLeft).toBe(CARD_BY_ID[cardId].cubes);
    expect(s.cubePool).toBe(96 - CARD_BY_ID[cardId].cubes);
    expect(s.market).toHaveLength(4);
    illegal(s, { type: 'TAKE_CARD', cardId: s.market[0] }, 'ALREADY_TOOK_CARD');

    // TOKEN_PLACE 阶段（暂放 1 枚后、未确认）也可拿
    let t = mk(2);
    t = apply(t, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    t = apply(t, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: t.players[0].pending[0] });
    const tcard = t.market[1];
    t = apply(t, { type: 'TAKE_CARD', cardId: tcard });
    expect(t.phase).toBe('TOKEN_PLACE');
    expect(t.players[0].staged).toHaveLength(1);
    expect(t.players[0].hand[0].cardId).toBe(tcard);

    // TURN_END 阶段（3 枚都确认后、结束回合前）也能拿
    let u = mk(2);
    u = apply(u, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    for (const cell of ['cell_A1', 'cell_A2', 'cell_A3']) {
      u = apply(u, { type: 'PLACE_TOKEN', cell, terr: u.players[0].pending[0] });
    }
    u = apply(u, { type: 'CONFIRM_PLACEMENT' });
    expect(u.phase).toBe('TURN_END');
    expect(u.players[0].cardTaken).toBe(false);
    u = apply(u, { type: 'TAKE_CARD', cardId: u.market[0] });
    expect(u.players[0].hand).toHaveLength(1);
    expect(I.checkInvariants(u)).toEqual([]);
  });

  it('不在明卡区 / 未完成手牌已满 4 张 / 公共储备不足 → 拒绝；完成卡不占手牌位', () => {
    const s = mk(2);
    const onMarket = new Set(s.market);
    const notOnMarket = ANIMAL_CARDS.find((c) => !onMarket.has(c.id))!.id;
    illegal(s, { type: 'TAKE_CARD', cardId: notOnMarket }, 'CARD_NOT_ON_MARKET');

    // 手牌 4 张未完成 → HAND_FULL（且不出现在合法动作中）
    const ids = ANIMAL_CARDS.map((c) => c.id);
    let full = mk(2);
    for (let i = 0; i < HAND_LIMIT; i++) full = giveCard(full, ids[i]);
    expect(full.players[0].hand).toHaveLength(4);
    illegal(full, { type: 'TAKE_CARD', cardId: full.market[0] }, 'HAND_FULL');
    expect(P.getValidActions(full, PB).some((a) => a.type === 'TAKE_CARD')).toBe(false);

    // 3 张未完成 + 1 张已完成 → 还有空位
    let three = mk(2);
    for (let i = 0; i < 3; i++) three = giveCard(three, ids[i]);
    three = giveCard(three, 'card_32', 0);
    three = edit(three, (c) => {
      const p = c.players[0];
      p.hand = p.hand.filter((h) => h.cardId !== 'card_32');
      p.completed.push('card_32');
      p.cubesPlaced += CARD_BY_ID.card_32.cubes;
      c.cubePool -= CARD_BY_ID.card_32.cubes;
    });
    expect(three.players[0].hand).toHaveLength(3);
    expect(three.players[0].completed).toEqual(['card_32']);
    const ok = must(three, PB, { type: 'TAKE_CARD', cardId: three.market[0] });
    expect(ok.state.players[0].hand).toHaveLength(4);
    expect(I.checkInvariants(ok.state)).toEqual([]);

    // 公共储备不足 → NO_CUBE
    const poor = edit(mk(2), (c) => { c.cubePool = 1; });
    const expensive = poor.market.find((id) => CARD_BY_ID[id].cubes >= 2) ?? poor.market[0];
    illegal(poor, { type: 'TAKE_CARD', cardId: expensive }, 'NO_CUBE');
  });

  it('拿到方块后立刻进手牌；方块数守恒', () => {
    let s = mk(2);
    const cardId = s.market.find((id) => CARD_BY_ID[id].cubes === 5)!;
    s = apply(s, { type: 'TAKE_CARD', cardId });
    expect(s.players[0].hand).toEqual([{ cardId, cubesLeft: 5 }]);
    expect(s.cubePool).toBe(91);
    expect(I.checkInvariants(s)).toEqual([]);
  });
});

/* ------------------------------------------------------------------ habitat matching */

describe('栖息地匹配：严格高度/顶端、建筑任意底、6 向旋转不镜像、只有爪印格要求无方块', () => {
  it('rotateOffset：(q,r)→(-r,q+r) 迭代，6 次回原位', () => {
    expect(I.rotateOffset(1, 0, 0)).toEqual([1, 0]);
    expect(I.rotateOffset(1, 0, 1)).toEqual([0, 1]);
    expect(I.rotateOffset(1, 0, 2)).toEqual([-1, 1]);
    expect(I.rotateOffset(1, 0, 3)).toEqual([-1, 0]);
    expect(I.rotateOffset(1, 0, 4)).toEqual([0, -1]);
    expect(I.rotateOffset(1, 0, 5)).toEqual([1, -1]);
    expect(I.rotateOffset(1, 0, 6)).toEqual([1, 0]);
    expect(I.rotateOffset(2, 0, 2)).toEqual([-2, 2]);
    for (const [q, r] of [[1, 0], [0, 1], [2, -1], [-1, 2], [0, 0]] as const) {
      expect(I.rotateOffset(q, r, 6)).toEqual([q, r]);
    }
  });

  it('card_05（1 绿 1 蓝，蓝为爪印格）：蓝色周围 6 个方向都能拼', () => {
    const def = CARD_BY_ID.card_05;
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'] }), def, 'river')).toBeNull();
    for (const n of neighborsOf('river', 'cell_B2')) {
      const p = playerOn('river', { cell_B2: ['terr_blue'], [n]: ['terr_green'] });
      expect(I.matchHabitat(p, def, 'river'), `邻居 ${n}`).toBe('cell_B2');
    }
    // 绿必须是 1 层（棕+绿 = 2 层树不算）
    const p2 = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: ['terr_brown', 'terr_green'] });
    expect(I.matchHabitat(p2, def, 'river')).toBeNull();
  });

  it('card_07（黄-蓝-黄，蓝为爪印格）：只允许旋转，不允许镜像', () => {
    const def = CARD_BY_ID.card_07;
    // 正位：B2 + (1,0)=C3 与 (0,1)=B3
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'], cell_C3: ['terr_yellow'], cell_B3: ['terr_yellow'] }), def, 'river')).toBe('cell_B2');
    // 旋转 1：B2 + (0,1)=B3 与 (-1,1)=A3
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'], cell_B3: ['terr_yellow'], cell_A3: ['terr_yellow'] }), def, 'river')).toBe('cell_B2');
    // 镜像：(1,0)=C3 与 (0,-1)=B1 —— 任何旋转都得不到
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'], cell_C3: ['terr_yellow'], cell_B1: ['terr_yellow'] }), def, 'river')).toBeNull();
  });

  it('card_03（3 层灰 + 蓝爪印）：高度必须恰好 3；爪印格有方块不行，其他格有方块不影响', () => {
    const def = CARD_BY_ID.card_03;
    const g3 = ['terr_grey', 'terr_grey', 'terr_grey'];
    const g2 = ['terr_grey', 'terr_grey'];
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'], cell_C3: g2 }), def, 'river')).toBeNull();
    expect(I.matchHabitat(playerOn('river', { cell_B2: ['terr_blue'], cell_C3: g3 }), def, 'river')).toBe('cell_B2');
    // 爪印格已有方块 → 不合法
    const homeBlocked = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: g3 }, (p) => { p.board.cell_B2.cube = true; });
    expect(I.matchHabitat(homeBlocked, def, 'river')).toBeNull();
    // 非爪印格已有方块 → 仍合法（共用栖息地）
    const shared = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: g3 }, (p) => { p.board.cell_C3.cube = true; });
    expect(I.matchHabitat(shared, def, 'river')).toBe('cell_B2');
    // 旋转到其他方向也可：B2 的任意邻格放 3 层灰
    for (const n of neighborsOf('river', 'cell_B2')) {
      const p = playerOn('river', { cell_B2: ['terr_blue'], [n]: g3 });
      expect(I.matchHabitat(p, def, 'river'), `邻居 ${n}`).toBe('cell_B2');
    }
  });

  it('card_06（建筑 + 蓝爪印）：建筑为红顶 2 层且底可为红/棕/灰任意', () => {
    const def = CARD_BY_ID.card_06;
    for (const base of ['terr_red', 'terr_brown', 'terr_grey']) {
      const p = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: [base, 'terr_red'] });
      expect(I.matchHabitat(p, def, 'river'), `底 ${base}`).toBe('cell_B2');
    }
    for (const bad of [['terr_green', 'terr_red'], ['terr_blue', 'terr_red'], ['terr_red'], ['terr_grey', 'terr_brown', 'terr_red'], ['terr_grey', 'terr_grey'], ['terr_brown']]) {
      const p = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: bad });
      expect(I.matchHabitat(p, def, 'river'), `非法建筑 ${bad.join('+')}`).toBeNull();
    }
  });

  it('card_12（两侧 2 层绿 + 红顶建筑爪印）：建筑格为爪印格，两侧必须恰好 2 层树', () => {
    const def = CARD_BY_ID.card_12;
    const okBoard = { cell_B2: ['terr_grey', 'terr_red'], cell_C3: ['terr_brown', 'terr_green'], cell_B3: ['terr_green', 'terr_green'] };
    expect(def.habitat[def.anchor].terr).toBe('red_top');
    expect(I.matchHabitat(playerOn('river', okBoard), def, 'river')).toBe('cell_B2');
    const wrongH = { cell_B2: ['terr_red', 'terr_red'], cell_C3: ['terr_green'], cell_B3: ['terr_brown', 'terr_green'] };
    expect(I.matchHabitat(playerOn('river', wrongH), def, 'river')).toBeNull();
  });

  it('card_01（蓝-蓝-3 层绿直线）：三格成直线且方向可旋转', () => {
    const def = CARD_BY_ID.card_01;
    // B2 蓝（爪印）— C3 蓝 — D3 3 层树
    const ok = { cell_B2: ['terr_blue'], cell_C3: ['terr_blue'], cell_D3: ['terr_brown', 'terr_brown', 'terr_green'] };
    expect(I.matchHabitat(playerOn('river', ok), def, 'river')).toBe('cell_B2');
    // 末端是 2 层树（不完整）→ 不匹配
    const bad = { cell_B2: ['terr_blue'], cell_C3: ['terr_blue'], cell_D3: ['terr_brown', 'terr_green'] };
    expect(I.matchHabitat(playerOn('river', bad), def, 'river')).toBeNull();
  });

  it('matchHabitatAll 找齐所有爪印格；matchOnBoard 只看已确认棋盘，暂放需显式开启', () => {
    const def25 = CARD_BY_ID.card_25; // 黄 + 3 层灰爪印
    const g3 = ['terr_grey', 'terr_grey', 'terr_grey'];
    const p = playerOn('river', { cell_B2: g3, cell_C2: g3, cell_C3: ['terr_yellow'] });
    expect(I.matchHabitatAll('river', def25, (cid) => p.board[cid].stack, (cid) => p.board[cid].cube)).toEqual(['cell_B2', 'cell_C2']);

    const def3 = CARD_BY_ID.card_03;
    const stagedPlayer = playerOn('river', { cell_B2: ['terr_blue'], cell_C3: ['terr_grey', 'terr_grey'] }, (x) => {
      x.staged = [{ cell: 'cell_C3', terr: 'terr_grey' }];
    });
    expect(I.matchHabitat(stagedPlayer, def3, 'river')).toBeNull(); // 正式校验只看已确认
    expect(I.matchHabitat(stagedPlayer, def3, 'river', true)).toBe('cell_B2'); // 试算/提示可含暂放
  });
});

/* ------------------------------------------------------------------ place cube */

describe('放动物方块（任意时机可多次；从爪印格取最底部方块；放下后永久不移除）', () => {
  it('栖息地满足时放到爪印格；同一张卡可连续放到多个爪印格；否则 NO_HABITAT', () => {
    let s = mk(2);
    s = giveCard(s, 'card_05');
    s = put(s, { cell_B2: ['terr_blue'], cell_C2: ['terr_blue'], cell_C3: ['terr_green'] });
    expect(P.getValidActions(s, PB).some((a) => a.type === 'PLACE_CUBE')).toBe(true);

    const r1 = must(s, PB, { type: 'PLACE_CUBE', cardId: 'card_05' });
    s = r1.state;
    expect(r1.events).toEqual([{ type: 'CUBE_PLACED', actorId: PB, cardId: 'card_05', cell: 'cell_B2' }]);
    expect(s.players[0].board.cell_B2.cube).toBe(true);
    expect(s.players[0].hand).toEqual([{ cardId: 'card_05', cubesLeft: 4 }]);
    expect(s.players[0].cubesPlaced).toBe(1);

    s = apply(s, { type: 'PLACE_CUBE', cardId: 'card_05' });
    expect(s.players[0].board.cell_C2.cube).toBe(true);
    expect(s.players[0].hand).toEqual([{ cardId: 'card_05', cubesLeft: 3 }]);
    expect(s.players[0].cubesPlaced).toBe(2);

    illegal(s, { type: 'PLACE_CUBE', cardId: 'card_05' }, 'NO_HABITAT');
    expect(s.cubePool + 3 + 2).toBe(96); // 方块守恒
  });

  it('栖息地未满足 → NO_HABITAT；不在手牌/没方块 → NO_CUBE；暂放未确认 → STAGED_PENDING', () => {
    const s0 = giveCard(mk(2), 'card_05');
    illegal(s0, { type: 'PLACE_CUBE', cardId: 'card_05' }, 'NO_HABITAT');
    illegal(s0, { type: 'PLACE_CUBE', cardId: 'card_01' }, 'NO_CUBE'); // 不在手牌
    const zero = giveCard(mk(2), 'card_05', 0);
    illegal(zero, { type: 'PLACE_CUBE', cardId: 'card_05' }, 'NO_CUBE');

    // 暂放 1 枚未确认时不能放方块（暂放片还不算上棋盘）
    let t = mk(2);
    t = giveCard(t, 'card_05');
    t = put(t, { cell_B2: ['terr_blue'], cell_C3: ['terr_green'] });
    t = apply(t, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    t = apply(t, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: t.players[0].pending[0] });
    illegal(t, { type: 'PLACE_CUBE', cardId: 'card_05' }, 'STAGED_PENDING');
    expect(P.getValidActions(t, PB).some((a) => a.type === 'PLACE_CUBE')).toBe(false);
    // 确认后即可放
    t = apply(t, { type: 'CONFIRM_PLACEMENT' });
    t = apply(t, { type: 'PLACE_CUBE', cardId: 'card_05' });
    expect(t.players[0].board.cell_B2.cube).toBe(true);
  });

  it('放下方块 → 完成卡移出手牌（不占 4 张上限）、记入 completed 并发出 CARD_COMPLETED', () => {
    let s = mk(2);
    s = giveCard(s, 'card_25', 1);
    s = put(s, { cell_B2: ['terr_grey', 'terr_grey', 'terr_grey'], cell_C3: ['terr_yellow'] });
    const r = must(s, PB, { type: 'PLACE_CUBE', cardId: 'card_25' });
    s = r.state;
    expect(r.events.map((e) => e.type)).toEqual(['CUBE_PLACED', 'CARD_COMPLETED']);
    expect(s.players[0].hand).toEqual([]);
    expect(s.players[0].completed).toEqual(['card_25']);
    expect(s.players[0].cubesPlaced).toBe(1);
    expect(s.players[0].board.cell_B2.cube).toBe(true);
    expect(I.scorePlayer(s.players[0], 'river').animal).toBe(11);
  });

  it('方块放下后不移除，也不允许再在该格放地形片', () => {
    let s = mk(2);
    s = giveCard(s, 'card_05');
    s = put(s, { cell_B2: ['terr_blue'], cell_C3: ['terr_green'] });
    s = apply(s, { type: 'PLACE_CUBE', cardId: 'card_05' });
    expect(s.players[0].board.cell_B2.cube).toBe(true);
    const t = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    const terr = t.players[0].pending[0];
    illegal(t, { type: 'PLACE_TOKEN', cell: 'cell_B2', terr }, 'CELL_HAS_CUBE');
    for (const c of cellsOf('river')) expect(t.players[0].board[c.id].cube).toBe(s.players[0].board[c.id].cube);
    expect(t.players[0].cubesPlaced).toBe(1);
  });
});

/* ------------------------------------------------------------------ scoring */

describe('计分（树 / 山 / 田野 / 建筑 / 水 / 动物卡）', () => {
  it('树：顶绿按高度 1/2/3 → 1/3/7；裸棕 0', () => {
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_green'] }), 'river').tree).toBe(1);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_brown', 'terr_green'] }), 'river').tree).toBe(3);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_brown', 'terr_brown', 'terr_green'] }), 'river').tree).toBe(7);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_brown'] }), 'river').tree).toBe(0);
  });

  it('山：顶灰按高度 1/2/3 → 1/3/7；孤立山 0 分', () => {
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey'] }), 'river').mountain).toBe(0);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey', 'terr_grey'] }), 'river').mountain).toBe(0);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey', 'terr_grey', 'terr_grey'] }), 'river').mountain).toBe(0);
    // 两座相邻：1 + 1
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey'], cell_A2: ['terr_grey'] }), 'river').mountain).toBe(2);
    // 2 层 + 1 层相邻：3 + 1
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey', 'terr_grey'], cell_A2: ['terr_grey'] }), 'river').mountain).toBe(4);
    // 三座 3 层相连：7 × 3
    expect(I.scorePlayer(playerOn('river', {
      cell_A1: ['terr_grey', 'terr_grey', 'terr_grey'],
      cell_A2: ['terr_grey', 'terr_grey', 'terr_grey'],
      cell_A3: ['terr_grey', 'terr_grey', 'terr_grey'],
    }), 'river').mountain).toBe(21);
    // 不相邻的孤立山不计分（A1 与 A5 不相邻）
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_grey'], cell_A5: ['terr_grey'] }), 'river').mountain).toBe(0);
  });

  it('田野：≥2 枚相连顶黄成一片 5 分（更大仍 5 分；单黄 0 分）', () => {
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_yellow'] }), 'river').field).toBe(0);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_yellow'], cell_A2: ['terr_yellow'] }), 'river').field).toBe(5);
    expect(I.scorePlayer(playerOn('river', { cell_A1: ['terr_yellow'], cell_A2: ['terr_yellow'], cell_A3: ['terr_yellow'] }), 'river').field).toBe(5);
    // 两片不相连的田：5 + 5
    expect(I.scorePlayer(playerOn('river', {
      cell_A1: ['terr_yellow'], cell_A2: ['terr_yellow'], cell_A4: ['terr_yellow'], cell_A5: ['terr_yellow'],
    }), 'river').field).toBe(10);
  });

  it('建筑：相邻格顶层颜色 ≥3 种 → 5 分；只数相邻格不含自身红', () => {
    const bld = ['terr_red', 'terr_red'];
    // C3 的邻格：D3 B2 C4 C2 D2 B3
    const three = { cell_C3: bld, cell_D3: ['terr_yellow'], cell_B2: ['terr_blue'], cell_C4: ['terr_green'] };
    expect(I.scorePlayer(playerOn('river', three), 'river').building).toBe(5);
    // 任意建筑底（灰底红顶）同样
    expect(I.scorePlayer(playerOn('river', { ...three, cell_C3: ['terr_grey', 'terr_red'] }), 'river').building).toBe(5);
    // 只有两种相邻色：0（若把自身红算进去就是 3 种 —— 这里验证不含自身）
    const two = { cell_C3: bld, cell_D3: ['terr_yellow'], cell_B2: ['terr_blue'] };
    expect(I.scorePlayer(playerOn('river', two), 'river').building).toBe(0);
    // 相邻格被叠高后只看顶层颜色：D3 顶绿、B2 顶灰、C4 顶黄 → 3 种
    const stacked = { cell_C3: bld, cell_D3: ['terr_brown', 'terr_green'], cell_B2: ['terr_grey'], cell_C4: ['terr_yellow'] };
    expect(I.scorePlayer(playerOn('river', stacked), 'river').building).toBe(5);
    // 非建筑的红顶（红在 3 层顶）不计建筑
    const notBld = { cell_C3: ['terr_grey', 'terr_brown', 'terr_red'], cell_D3: ['terr_yellow'], cell_B2: ['terr_blue'], cell_C4: ['terr_green'] };
    expect(I.scorePlayer(playerOn('river', notBld), 'river').building).toBe(0);
  });

  it('水 A 面河流：单蓝 0；连通长度 2/3/4/5/6 → 2/5/8/11/15；7 枚 → 19（每多 1 枚 +4）', () => {
    const w = (cells: string[]) => I.scorePlayer(playerOn('river', Object.fromEntries(cells.map((c) => [c, ['terr_blue']]))), 'river').water;
    expect(w([])).toBe(0);
    expect(w(['cell_A1'])).toBe(0);
    expect(w(['cell_A1', 'cell_A2'])).toBe(2);
    expect(w(['cell_A1', 'cell_A2', 'cell_A3'])).toBe(5);
    expect(w(['cell_A1', 'cell_A2', 'cell_A3', 'cell_A4'])).toBe(8);
    expect(w(['cell_A1', 'cell_A2', 'cell_A3', 'cell_A4', 'cell_A5'])).toBe(11);
    // B1 同时与 A1/A2 相邻 → 捷径只算 5 个格（B1-A2-A3-A4-A5）→ 11 分
    expect(w(['cell_A1', 'cell_A2', 'cell_A3', 'cell_A4', 'cell_A5', 'cell_B1'])).toBe(11);
    // 真正的 6 格长河：A1-B1-C2-C3-C4-C5（最短路径 5 步）→ 15 分
    expect(w(['cell_A1', 'cell_B1', 'cell_C2', 'cell_C3', 'cell_C4', 'cell_C5'])).toBe(15);
    // 真正的 7 格长河：A1-B1-C2-D2-E3-E4-E5（最短路径 6 步）→ 19 分
    expect(w(['cell_A1', 'cell_B1', 'cell_C2', 'cell_D2', 'cell_E3', 'cell_E4', 'cell_E5'])).toBe(19);
    // 取最长最短路径：分开的 4 枚河段 + 1 枚孤蓝只算河段
    expect(w(['cell_A1', 'cell_A2', 'cell_A3', 'cell_A4', 'cell_C5'])).toBe(8);
    // 6 枚环（B2 的 6 个邻格连成一圈）：最长最短路径为 4 个格 → 8 分
    expect(w(['cell_C3', 'cell_A2', 'cell_B3', 'cell_B1', 'cell_C2', 'cell_A3'])).toBe(8);
    // 旁枝不增加分值：主干 A1-A2-A3-A4 加挂在 A3 的 B3，最长最短路径仍 4 格 → 8 分
    expect(w(['cell_A1', 'cell_A2', 'cell_A3', 'cell_A4', 'cell_B3'])).toBe(8);
  });

  it('水 B 面岛屿：每座被蓝片分隔的非蓝区 5 分，至少 1 座', () => {
    const isl = (cells: string[]) => I.scorePlayer(playerOn('island', Object.fromEntries(cells.map((c) => [c, ['terr_blue']]))), 'island').water;
    expect(isl([])).toBe(5); // 整版一块 → 1 座
    expect(isl(['cell_A1'])).toBe(5); // 角落一块蓝不分割
    // 第 D 行全蓝（D1 D2 D3）把上 3 行与下 3 行隔开 → 2 座
    expect(isl(['cell_D1', 'cell_D2', 'cell_D3'])).toBe(10);
    // 全蓝 → 0 座但仍保底 1 座 = 5
    expect(isl(cellsOf('island').map((c) => c.id))).toBe(5);
    // 4 个不连通蓝格不分割版图（仍 1 座）
    expect(isl(['cell_A1', 'cell_A4', 'cell_G1', 'cell_G4'])).toBe(5);
  });

  it('动物卡：取最顶端未被方块覆盖格的分值（未放 0、部分按档、完成取满分）', () => {
    const withHand = (hand: Array<{ cardId: string; cubesLeft: number }>, completed: string[] = []) =>
      I.scorePlayer(playerOn('river', {}, (p) => { p.hand = hand; p.completed = completed; }), 'river').animal;
    expect(withHand([{ cardId: 'card_01', cubesLeft: 3 }])).toBe(0);
    expect(withHand([{ cardId: 'card_01', cubesLeft: 2 }])).toBe(4);
    expect(withHand([{ cardId: 'card_01', cubesLeft: 1 }])).toBe(9);
    expect(withHand([], ['card_01'])).toBe(15);
    expect(withHand([{ cardId: 'card_31', cubesLeft: 3 }], ['card_13'])).toBe(5 + 18);
    expect(withHand([{ cardId: 'card_12', cubesLeft: 1 }], ['card_25'])).toBe(5 + 11);
  });

  it('总分 = 六项之和', () => {
    const p = playerOn('river', {
      cell_A1: ['terr_green'],
      cell_A2: ['terr_grey'],
      cell_A3: ['terr_grey'],
    }, (x) => { x.completed = ['card_01']; x.cubesPlaced = 3; });
    const d = I.scorePlayer(p, 'river');
    expect(d.tree).toBe(1);
    expect(d.mountain).toBe(2);
    expect(d.field).toBe(0);
    expect(d.building).toBe(0);
    expect(d.water).toBe(0);
    expect(d.animal).toBe(15);
    expect(d.total).toBe(1 + 2 + 15);
  });
});

describe('排名（总分 → 已放动物方块数 → 并列）', () => {
  it('同分同方块数并列，下一名跳号', () => {
    const s = mk(3);
    const s2 = edit(s, (c) => {
      c.players[0].board.cell_A1.stack = ['terr_green'];
      c.players[1].board.cell_A1.stack = ['terr_green'];
    });
    const rk = I.computeRankings(s2);
    expect(rk.map((r) => [r.playerId, r.rank, r.score])).toEqual([['p1', 1, 1], ['p2', 1, 1], ['p3', 3, 0]]);
  });

  it('同分比已放方块数：方块多者在前', () => {
    const s = mk(3);
    const s2 = edit(s, (c) => {
      c.players[0].board.cell_A1.stack = ['terr_green'];
      c.players[1].board.cell_A1.stack = ['terr_green'];
      c.players[0].cubesPlaced = 2;
      c.players[1].cubesPlaced = 0;
      c.players[2].board.cell_A1.stack = ['terr_green', 'terr_green', 'terr_green'];
      c.players[2].cubesPlaced = 0;
    });
    const rk = I.computeRankings(s2);
    expect(rk.map((r) => [r.playerId, r.rank, r.score])).toEqual([['p3', 1, 7], ['p1', 2, 1], ['p2', 3, 1]]);
    expect(rk[0].details).toMatchObject({ tree: 7, cubes: 0 });
  });
});

/* ------------------------------------------------------------------ endgame */

describe('终局（布袋空 / 版图空格 ≤2）与公平轮', () => {
  it('补片时布袋已空 → 触发终局，本轮走完（每人回合数相等）后结算', () => {
    let s = mk(2);
    s = edit(s, (c) => { c.bag = []; });
    const t1 = turn(s, 'p1', 'zone_1');
    s = t1.s;
    expect(t1.events.some((e) => e.type === 'ENDGAME_TRIGGERED' && e.reason === 'pouch_empty')).toBe(true);
    expect(s.pendingEndGame).toBe(true);
    expect(s.endReason).toBe('pouch_empty');
    expect(s.phase).toBe('TOKEN_TAKE'); // 还没结束：p2 要打完本轮
    expect(s.activePlayerId).toBe('p2');
    expect(P.getValidActions(s, 'p2').some((a) => a.type === 'TAKE_TOKENS')).toBe(true);

    const t2 = turn(s, 'p2', 'zone_2');
    s = t2.s;
    expect(s.phase).toBe('GAME_OVER');
    expect(s.activePlayerId).toBeNull();
    const over = t2.events.find((e) => e.type === 'GAME_OVER') as Extract<HabitatEvent, { type: 'GAME_OVER' }>;
    expect(over.rankings).toHaveLength(2);
    expect(t2.events.some((e) => e.type === 'ENDGAME_TRIGGERED')).toBe(false); // 只播报一次
    expect(P.checkGameEnd(s).ended).toBe(true);
    expect(P.getValidActions(s, 'p1')).toEqual([]);
    illegal(s, { type: 'END_TURN' }, 'GAME_ALREADY_ENDED');
    illegal(s, { type: 'TAKE_CARD', cardId: s.market[0] }, 'GAME_ALREADY_ENDED');
    const v = P.getPlayerView(s, 'p1');
    expect(v.rankings).toHaveLength(2);
    expect(v.rankings[0].rank).toBe(1);
  });

  it('玩家回合结束时版图空格 ≤2 → 触发终局（board_full）；其他玩家打完本轮才结算', () => {
    let s = mk(2);
    const keepEmpty = new Set(['cell_A1', 'cell_A2', 'cell_A3']);
    s = edit(s, (c) => {
      for (const cell of cellsOf('river')) {
        if (!keepEmpty.has(cell.id)) c.players[0].board[cell.id].stack = ['terr_brown'];
      }
    });
    expect(I.emptyCells(s.players[0], 'river')).toBe(3);
    const t1 = turn(s, 'p1', 'zone_1');
    s = t1.s;
    expect(I.emptyCells(s.players[0], 'river')).toBe(0);
    expect(t1.events.some((e) => e.type === 'ENDGAME_TRIGGERED' && e.reason === 'board_full')).toBe(true);
    expect(s.endReason).toBe('board_full');
    expect(s.phase).toBe('TOKEN_TAKE');
    expect(s.activePlayerId).toBe('p2');

    // p2 还有 20 个空格、照常打回合（即使是 p1 的版图触发终局）
    const t2 = turn(s, 'p2', 'zone_2');
    s = t2.s;
    expect(s.phase).toBe('GAME_OVER');
    const over = t2.events.find((e) => e.type === 'GAME_OVER') as Extract<HabitatEvent, { type: 'GAME_OVER' }>;
    expect(over.rankings).toHaveLength(2);
  });

  it('3 人：中途触发终局，3 名玩家都拿到同样多的回合数', () => {
    let s = mk(3);
    s = edit(s, (c) => { c.bag = []; });
    const turns: Record<string, number> = {};
    const countEv = (evs: HabitatEvent[]) => {
      for (const e of evs) if (e.type === 'TURN_ENDED') turns[e.actorId] = (turns[e.actorId] ?? 0) + 1;
    };
    const t1 = turn(s, 'p1', 'zone_1'); countEv(t1.events); s = t1.s;
    expect(s.phase).toBe('TOKEN_TAKE');
    expect(s.activePlayerId).toBe('p2');
    const t2 = turn(s, 'p2', 'zone_2'); countEv(t2.events); s = t2.s;
    expect(s.phase).toBe('TOKEN_TAKE');
    expect(s.activePlayerId).toBe('p3');
    const t3 = turn(s, 'p3', 'zone_3'); countEv(t3.events); s = t3.s;
    expect(s.phase).toBe('GAME_OVER');
    expect(turns).toEqual({ p1: 1, p2: 1, p3: 1 });
  });

  it('未触发终局：正常 3 人轮转回到起始玩家时 round +1', () => {
    let s = mk(3);
    s = turn(s, 'p1', 'zone_1').s;
    s = turn(s, 'p2', 'zone_2').s;
    expect(s.round).toBe(1);
    const last = turn(s, 'p3', 'zone_3');
    s = last.s;
    expect(s.activePlayerId).toBe('p1');
    expect(s.round).toBe(2);
    expect(last.events.slice(-2).map((e) => e.type)).toEqual(['TURN_ENDED', 'ROUND_START']);
    expect(I.checkInvariants(s)).toEqual([]);
  });
});

/* ------------------------------------------------------------------ views / hints / valid actions */

describe('玩家视图隔离、提示与合法动作', () => {
  it('他人只能看到暂存区数量，看不到 pending/staged 内容；本人视图完整', () => {
    const s = mk(2);
    const s2 = edit(s, (c) => {
      c.players[0].pending = ['terr_red', 'terr_blue'];
      c.players[0].staged = [{ cell: 'cell_A1', terr: 'terr_red' }];
      c.players[1].pending = ['terr_green'];
    });
    const vSelf = P.getPlayerView(s2, 'p1');
    expect(vSelf.you).toBe('p1');
    expect(vSelf.yourTurn).toBe(true);
    expect(vSelf.players[0].pending).toEqual(['terr_red', 'terr_blue']);
    expect(vSelf.players[0].staged).toEqual([{ cell: 'cell_A1', terr: 'terr_red' }]);
    expect(vSelf.players[0].pendingCount).toBe(3);
    expect(vSelf.players[1].pending).toEqual([]);
    expect(vSelf.players[1].pendingCount).toBe(1);

    const vOther = P.getPlayerView(s2, 'p2');
    expect(vOther.yourTurn).toBe(false);
    expect(vOther.players[0].pending).toEqual([]);
    expect(vOther.players[0].staged).toEqual([]);
    expect(vOther.players[0].pendingCount).toBe(3);
    expect(P.getPlayerView(s2, null).you).toBeNull();
  });

  it('视图包含棋盘汇总（top/height/cube）、明卡、牌堆数、布袋数、方块储备', () => {
    let s = mk(2);
    s = put(s, { cell_A1: ['terr_brown', 'terr_green'], cell_A2: ['terr_blue'] }, PB);
    s = edit(s, (c) => {
      c.players[0].board.cell_A3.stack = ['terr_grey'];
      c.players[0].board.cell_A3.cube = true;
    });
    const v = P.getPlayerView(s, 'p1');
    expect(v.boardSide).toBe('river');
    expect(v.players[0].board.cell_A1).toEqual({ top: 'terr_green', height: 2, cube: false });
    expect(v.players[0].board.cell_A2).toEqual({ top: 'terr_blue', height: 1, cube: false });
    expect(v.players[0].board.cell_A3).toEqual({ top: 'terr_grey', height: 1, cube: true });
    expect(v.players[1].board.cell_A1).toEqual({ top: null, height: 0, cube: false });
    expect(Object.keys(v.players[0].board)).toHaveLength(23);
    expect(v.market).toHaveLength(5);
    expect(v.deckCount).toBe(27);
    expect(v.bagCount).toBe(105);
    expect(v.cubePool).toBe(96);
    expect(v.endReason).toBeNull();
    expect(v.rankings).toEqual([]);
    expect(v.round).toBe(1);
    expect(v.phase).toBe('TOKEN_TAKE');
    expect(v.activePlayerId).toBe('p1');
    expect(P.getTurnInfo(s).activePlayerIds).toEqual([PB]);
  });

  it('合法动作：初始只有取片与拿卡；取片后每枚待放令牌 × 可用格 + 明卡；暂放后有撤回/确认', () => {
    let s = mk(2);
    let acts = P.getValidActions(s, PB);
    expect(acts.filter((a) => a.type === 'TAKE_TOKENS')).toHaveLength(5);
    expect(acts.filter((a) => a.type === 'TAKE_CARD')).toHaveLength(5);
    expect(acts.every((a) => a.type === 'TAKE_TOKENS' || a.type === 'TAKE_CARD')).toBe(true);
    expect(P.getValidActions(s, 'p2')).toEqual([]);

    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    acts = P.getValidActions(s, PB);
    expect(acts.filter((a) => a.type === 'PLACE_TOKEN')).toHaveLength(3 * 23);
    expect(acts.filter((a) => a.type === 'TAKE_CARD')).toHaveLength(5);
    expect(acts.filter((a) => a.type === 'UNDO_TOKEN')).toHaveLength(0);
    expect(acts.filter((a) => a.type === 'CONFIRM_PLACEMENT')).toHaveLength(0);
    expect(acts.filter((a) => a.type === 'PLACE_CUBE')).toHaveLength(0);

    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: s.players[0].pending[0] });
    acts = P.getValidActions(s, PB);
    expect(acts.filter((a) => a.type === 'UNDO_TOKEN')).toHaveLength(2); // 无格撤回 + 指定该格
    expect(acts.filter((a) => a.type === 'CONFIRM_PLACEMENT')).toHaveLength(1);
    const pAfter = s.players[0];
    const expPlace = pAfter.pending.reduce(
      (n, terr) => n + cellsOf('river').filter((c) => !pAfter.board[c.id].cube && I.canStackOn(I.effStack(pAfter, c.id), terr)).length,
      0,
    );
    expect(acts.filter((a) => a.type === 'PLACE_TOKEN')).toHaveLength(expPlace);
  });

  it('hints：可放格、暂放、可确认、放动物目标、空格数', () => {
    let s = mk(2);
    s = apply(s, { type: 'TAKE_TOKENS', zone: 'zone_1' });
    const pending = s.players[0].pending.slice();
    let h = I.getHints(s, PB);
    expect(h.canConfirm).toBe(false);
    expect(h.staged).toEqual([]);
    expect(h.cubeTargets).toEqual([]);
    expect(h.emptyCells).toBe(23);
    expect(Object.keys(h.placeable)).toHaveLength(23);
    for (const c of cellsOf('river')) expect(h.placeable[c.id]).toEqual(pending);

    s = giveCard(s, 'card_05');
    s = put(s, { cell_B2: ['terr_blue'], cell_C3: ['terr_green'] });
    h = I.getHints(s, PB);
    expect(h.emptyCells).toBe(21);
    expect(h.cubeTargets).toEqual([{ cardId: 'card_05', cell: 'cell_B2' }]);
    // 方块格从 placeable 中排除
    const s2 = edit(s, (c) => { c.players[0].board.cell_A1.cube = true; });
    expect(I.getHints(s2, PB).placeable.cell_A1).toBeUndefined();

    // 暂放 1 枚后：cubeTargets 清空、staged 出现、canConfirm=true
    s = apply(s, { type: 'PLACE_TOKEN', cell: 'cell_A1', terr: pending[0] });
    h = I.getHints(s, PB);
    expect(h.canConfirm).toBe(true);
    expect(h.staged).toHaveLength(1);
    expect(h.cubeTargets).toEqual([]);
  });
});

/* ------------------------------------------------------------------ bot full games */

describe('机器人完整对局（2/3/4 人 × 两面；守恒、公平轮、终局）', () => {
  const cases: Array<[number, BoardSide, string]> = [
    [2, 'river', 'bot-2r'],
    [2, 'island', 'bot-2i'],
    [3, 'river', 'bot-3r'],
    [3, 'island', 'bot-3i'],
    [4, 'river', 'bot-4r'],
    [4, 'island', 'bot-4i'],
  ];
  for (const [n, side, seed] of cases) {
    it(`${n} 人 · ${side} 面：跑完全局、不变量全程成立、回合数相等`, () => {
      let s = mk(n, seed, { boardSide: side, turnTimeoutSeconds: 120 });
      const turns: Record<string, number> = {};
      let steps = 0;
      while (s.phase !== 'GAME_OVER' && steps < 20000) {
        const pid = s.activePlayerId!;
        const a = P.pickBotAction(s, pid);
        const r = P.applyAction(s, pid, a);
        expect(r.valid, `step ${steps} ${a.type}: ${r.errorCode}`).toBe(true);
        for (const ev of r.events ?? []) if (ev.type === 'TURN_ENDED' && ev.actorId) turns[ev.actorId] = (turns[ev.actorId] ?? 0) + 1;
        s = r.nextState as HabitatState;
        steps += 1;
        if (steps % 40 === 0) expect(I.checkInvariants(s)).toEqual([]);
      }
      expect(s.phase).toBe('GAME_OVER');
      expect(steps).toBeLessThan(20000);
      expect(I.checkInvariants(s)).toEqual([]);
      expect(Object.keys(turns)).toHaveLength(n);
      const counts = s.players.map((p) => turns[p.id] ?? 0);
      expect(Math.max(...counts) - Math.min(...counts)).toBe(0);
      const rk = I.computeRankings(s);
      expect(rk).toHaveLength(n);
      expect(rk[0].rank).toBe(1);
      const end = P.checkGameEnd(s);
      expect(end.ended).toBe(true);
      expect((end.rankings ?? []).length).toBe(n);
      expect(s.endReason === 'pouch_empty' || s.endReason === 'board_full').toBe(true);
      // 终局后一切动作被拒
      const pid = s.players[0].id;
      expect(P.getValidActions(s, pid)).toEqual([]);
      const after = P.applyAction(s, pid, { type: 'END_TURN' });
      expect(after.valid).toBe(false);
      expect(after.errorCode).toBe('GAME_ALREADY_ENDED');
      // 视图带终局排名
      const v = P.getPlayerView(s, pid);
      expect(v.rankings).toHaveLength(n);
      expect(v.phase).toBe('GAME_OVER');
      expect(v.yourTurn).toBe(false);
    }, 30000);
  }
});

describe('AI 难度三档（easy / normal / hard）', () => {
  type Diff = 'easy' | 'normal' | 'hard';
  const DIFFS: Diff[] = ['easy', 'normal', 'hard'];
  function play2(seed: string, diffs: [Diff, Diff]) {
    const roster = [
      { id: 'p1', nickname: 'P1', seat: 0 },
      { id: 'p2', nickname: 'P2', seat: 1 },
    ];
    let state = P.setup({ players: roster, config: { ...DEFAULT_CONFIG, difficulty: 'normal' }, rngSeed: seed });
    for (let step = 0; step < 20000; step++) {
      const end = P.checkGameEnd(state);
      if (end.ended) return end.rankings as Array<{ playerId: string; rank: number; score: number }>;
      const pid = P.getTurnInfo(state).activePlayerIds[0];
      const idx = pid === 'p1' ? 0 : 1;
      const proxy = { ...state, config: { ...state.config, difficulty: diffs[idx] } };
      const a = P.pickBotAction(proxy, pid);
      const r = P.applyAction(state, pid, a);
      expect(r.valid, `${diffs[idx]} 档 ${pid} 在 ${state.phase} 返回了非法动作 ${JSON.stringify(a)}`).toBe(true);
      state = r.nextState as typeof state;
    }
    throw new Error(`对局未结束：${diffs.join(' vs ')} / ${seed}`);
  }
  function avgScores(a: Diff, b: Diff): { a: number; b: number } {
    let sa = 0;
    let sb = 0;
    let n = 0;
    for (let i = 0; i < 24; i += 1) {
      for (const swap of [false, true]) {
        const diffs: [Diff, Diff] = swap ? [b, a] : [a, b];
        const rk = play2(`ai-diff-${i}`, diffs);
        const aId = diffs[0] === a ? 'p1' : 'p2';
        const bId = aId === 'p1' ? 'p2' : 'p1';
        sa += rk.find((r) => r.playerId === aId)!.score;
        sb += rk.find((r) => r.playerId === bId)!.score;
        n += 1;
      }
    }
    return { a: sa / n, b: sb / n };
  }
  it('meta 提供三档难度选项，任意非法难度回落 normal', () => {
    expect(P.meta.configOptions?.difficulty).toEqual(DIFFS);
    expect(P.normalizeConfig!({ difficulty: 'hard' }).difficulty).toBe('hard');
    expect(P.normalizeConfig!({ difficulty: 'whatever' }).difficulty).toBe('normal');
  });
  it('三档都能合法托管打完 2 人局，平均得分 normal > easy、hard > normal', () => {
    const ne = avgScores('normal', 'easy');
    expect(ne.a).toBeGreaterThan(ne.b);
    const hn = avgScores('hard', 'normal');
    expect(hn.a).toBeGreaterThan(hn.b);
  });
});
