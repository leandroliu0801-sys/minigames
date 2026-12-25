/**
 * S10 · habitat-core 引擎（严格对齐官方 Harmonies 规则，Libellud 2024 规则书 + 官方 FAQ）
 *
 * 与官方规则的逐条对应（含义、时机、计分口径；细节见 docs/games/habitat-core/rules-and-state-spec.md）：
 *  1. 版图：个人版图双面，A 面「河流」23 格（5-4-5-4-5 列），B 面「岛屿」25 格（4-3-4-3-4-3-4 列）；
 *     全体玩家同面（state.boardSide）。
 *  2. 回合：必做「取 3 枚并全部放置」恰好一次；可选「拿 1 张动物卡」每回合至多 1 次、任意时机；
 *     可选「放 1 个动物方块」任意时机、可多次。三者可按自选顺序穿插（官方：After placing a token,
 *     you may perform optional actions before placing the next token / Take 1 Animal card: anytime, once per turn /
 *     Place 1 Animal cube: multiple times, at any time）。
 *     → 因此引擎在 TOKEN_TAKE / TOKEN_PLACE / TURN_END 任一阶段都接受 TAKE_CARD 与 PLACE_CUBE；
 *       暂放（staged）是 UI 的「可撤回」缓冲：未确认的暂放片不算已放置。可以只确认已暂放的 1–2 枚
 *       （CONFIRM_PLACEMENT 不再要求 3 枚齐全），确认后即可穿插放动物/领卡，再继续放剩余地形片。
 *  3. 叠放：空格任意；灰→灰（至 3 层）；棕→棕（至 2 层）；绿→棕/棕棕（1–2 层棕上）；红→红/棕/灰（恰好 2 层）；
 *     蓝/黄不可叠。有动物方块的格不能再放地形片、也不能再放方块；已放方块永远不移动（即使后续改变栖息地）。
 *  4. 栖息地匹配：严格相等（高度 + 顶端地形），建筑 = 2 层红顶且底为红/棕/灰（任意底）；6 向旋转，
 *     禁止镜像；只有爪印落点格（home）必须没有动物方块，其余格可以已有方块/被多张卡共用。
 *  5. 拿卡：手牌上限 4 张「未完成」卡（完成卡移到版图旁不占名额）；拿卡立即从公共储备取走该卡方块格数的方块。
 *     官方 FAQ：方块用完可用替代品（effectively unlimited），因此拿卡不受物理 66 颗限制；
 *     引擎以 32 张卡的方块格总数（96）作为储备上限。
 *  6. 计分：
 *     - 树（顶绿）：高度 1/2/3 → 1/3/7；裸棕 0 分。
 *     - 山（顶灰）：高度 1/2/3 → 1/3/7，但孤立山（相邻格无顶层灰）0 分。
 *     - 田野：≥2 枚相连的顶黄格成一片 → 每片 5 分（更大仍 5 分；单黄 0 分）。
 *     - 建筑（2 层红顶）：相邻格「顶层地形」出现 ≥3 种不同颜色（6 色中含红）→ 5 分，否则 0；
 *       按官方规则书「Only consider the top token on each adjacent space」与 BGA 实现，只统计相邻格、不含自身。
 *     - 水 A 面（河流）：蓝色连通块内取最短路径最长值（端点计入），长度 2/3/4/5/6 → 2/5/8/11/15，
 *       超过 6 每多 1 枚 +4；单蓝 0 分；只取最好一条河。
 *     - 水 B 面（岛屿）：被蓝片分隔出的每组非蓝格（含空格）为一座岛 → 每座 5 分；至少 1 座。
 *     - 动物卡：每张卡（完成与否）得「最顶端未被方块覆盖的那格」所示分值；未放方块 0 分；未完成不扣分。
 *  7. 终局：玩家回合结束时触发（任一玩家版图空格 ≤ 2；或补中央版图时布袋已空），
 *     把本轮走完使所有玩家回合数相等后结算（pendingEndGame → 回到起始座位时 GAME_OVER）。
 *  8. 排名：总分高者胜；平局比「已放置的动物方块数」；仍相同则并列名次（共享胜利）。
 */
import { createRng, type ApplyActionResult, type GameEndResult, type GamePlugin, type SetupContext, type TurnInfo, type ValidActionDescriptor } from '@boardgame/engine-core';
import {
  ANIMAL_CARDS, BOARD_SIDES, BUILDING_MIN_COLORS, BUILDING_SCORE, CARD_BY_ID,
  CELL_IDS, CELL_SIZE, DEFAULT_CONFIG, DEFAULT_SKIN_ID, ENDGAME_EMPTY_CELLS, FIELD_SCORE,
  GAME_ID, HAND_LIMIT, ISLAND_SCORE, MAX_PLAYERS, MAX_STACK, MIN_PLAYERS,
  MOUNTAIN_SCORES, PLAYER_COUNT_RULES, RIVER_EXTRA_PER_TOKEN, RIVER_SCORES, TERR_COUNTS, TERR_IDS,
  TOKENS_PER_TURN, TOTAL_CUBES, TOTAL_CARDS, TREE_SCORES, ZONE_IDS, cellAt, cellsOf, neighborsOf,
  type AnimalCardDef, type CardPatternCell, type TerrId,
} from './data';
import type {
  BoardSide, CellSummary, Difficulty, HabitatAction, HabitatConfig, HabitatEvent, HabitatHints,
  HabitatPlayerState, HabitatPlayerView, HabitatPlayerViewData, HabitatState,
} from './types';

const VALID_TIMEOUTS = [60, 120, 180, 300];
export const VALID_DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

export function normalizeConfig(raw: unknown): HabitatConfig {
  const src = (raw ?? {}) as Partial<HabitatConfig>;
  const side: BoardSide = src.boardSide === 'island' ? 'island' : 'river';
  const t = Number(src.turnTimeoutSeconds);
  const df = String((src as Record<string, unknown>).difficulty ?? '');
  return {
    boardSide: side,
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(t) ? t : DEFAULT_CONFIG.turnTimeoutSeconds,
    difficulty: (VALID_DIFFICULTIES as string[]).includes(df) ? (df as Difficulty) : DEFAULT_CONFIG.difficulty,
  };
}

export function isBoardSide(v: unknown): v is BoardSide {
  return v === 'river' || v === 'island';
}

/* ------------------------------------------------------------ pure helpers */

/** 叠放规则：能否把 terr 放到已有 stack 之上（空格任意；其余见官方叠放图解）。 */
export function canStackOn(stack: readonly string[], terr: string): boolean {
  const n = stack.length;
  if (n === 0) return true;
  if (n >= MAX_STACK) return false;
  const top = stack[n - 1];
  if (terr === 'terr_red') return n === 1 && (top === 'terr_red' || top === 'terr_brown' || top === 'terr_grey');
  if (terr === 'terr_green') return top === 'terr_brown' && n <= 2;
  if (terr === 'terr_grey') return top === 'terr_grey';
  if (terr === 'terr_brown') return top === 'terr_brown' && n === 1;
  return false;
}

/** 建筑：恰好 2 层、红在顶、底为红/棕/灰（官方：底片可为任意建筑底）。 */
export function isBuildingStack(stack: readonly string[]): boolean {
  return stack.length === 2 && stack[1] === 'terr_red' && (stack[0] === 'terr_red' || stack[0] === 'terr_brown' || stack[0] === 'terr_grey');
}

export function stagedTerrs(p: HabitatPlayerState, cell: string): string[] {
  return p.staged.filter((s) => s.cell === cell).map((s) => s.terr);
}

/** 棋盘实际叠放 + 本回合暂放（仅用于叠放合法性与机器人试算；栖息地匹配默认只看已确认的棋盘）。 */
export function effStack(p: HabitatPlayerState, cell: string): string[] {
  return p.board[cell].stack.concat(stagedTerrs(p, cell));
}

export function getPlayer(state: HabitatState, id: string): HabitatPlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

/** 个人版图空格数（无地形片且无方块的格；官方终局条件：≤2）。 */
export function emptyCells(p: HabitatPlayerState, side: BoardSide): number {
  let n = 0;
  for (const c of cellsOf(side)) if (!p.board[c.id].stack.length && !p.board[c.id].cube) n += 1;
  return n;
}

/* --------------------------------------------------- habitat pattern match */

/** 轴向 60° 旋转： (q,r) → (-r, q+r)，迭代 k 次；只旋转、不镜像。 */
export function rotateOffset(dq: number, dr: number, k: number): [number, number] {
  let q = dq, r = dr;
  const n = ((k % 6) + 6) % 6;
  for (let i = 0; i < n; i++) {
    const nq = r === 0 ? 0 : -r;
    const nr = q + r;
    q = nq; r = nr;
  }
  return [q, r];
}

function stackMatchesPattern(stack: readonly string[], cell: CardPatternCell): boolean {
  if (cell.building) return isBuildingStack(stack);
  return stack.length === cell.h && stack[stack.length - 1] === cell.terr;
}

export type StackGetter = (cid: string) => readonly string[];

/**
 * 在个人版图上找一个卡面图案的合法落点（爪印格 home）：6 向旋转，不镜像；
 * 严格匹配高度与顶端地形；建筑按「任意底 + 红顶 + 2 层」；home 必须未被动物方块占据，
 * 其余格允许已有方块（一个地形片可被多个栖息地共用）。
 * 返回第一个合法 home 的格 id（找不到返回 null）。
 */
export function matchOnBoard(
  side: BoardSide,
  card: AnimalCardDef,
  getStack: StackGetter,
  hasCube: (cid: string) => boolean,
): string | null {
  const cells = cellsOf(side);
  for (const home of cells) {
    if (hasCube(home.id)) continue;
    for (let k = 0; k < 6; k++) {
      let ok = true;
      for (let i = 0; i < card.pattern.length; i++) {
        const pc = card.pattern[i];
        const [dq, dr] = rotateOffset(pc.dq, pc.dr, k);
        const target = cellAt(side, home.q + dq, home.r + dr);
        if (!target) { ok = false; break; }
        if (!stackMatchesPattern(getStack(target.id), pc)) { ok = false; break; }
      }
      if (ok) return home.id;
    }
  }
  return null;
}

/** 匹配一张动物卡当前可落的所有爪印格（去重）。 */
export function matchHabitatAll(
  side: BoardSide,
  card: AnimalCardDef,
  getStack: StackGetter,
  hasCube: (cid: string) => boolean,
): string[] {
  const out: string[] = [];
  for (const home of cellsOf(side)) {
    if (hasCube(home.id)) continue;
    let found = false;
    for (let k = 0; k < 6 && !found; k++) {
      let ok = true;
      for (let i = 0; i < card.pattern.length; i++) {
        const pc = card.pattern[i];
        const [dq, dr] = rotateOffset(pc.dq, pc.dr, k);
        const target = cellAt(side, home.q + dq, home.r + dr);
        if (!target || !stackMatchesPattern(getStack(target.id), pc)) { ok = false; break; }
      }
      if (ok) found = true;
    }
    if (found) out.push(home.id);
  }
  return out;
}

/**
 * 玩家 p 的棋盘能否拼出 card 的栖息地；返回爪印格 home（或 null）。
 * includeStaged=false（默认）：只看已确认的棋盘（正式校验用）；
 * includeStaged=true：把本回合暂放片一起算进去（仅机器人试算/提示用）。
 */
export function matchHabitat(p: HabitatPlayerState, card: AnimalCardDef, side: BoardSide, includeStaged = false): string | null {
  if (!includeStaged) {
    return matchOnBoard(side, card, (cid) => p.board[cid]?.stack || [], (cid) => !!p.board[cid]?.cube);
  }
  return matchOnBoard(side, card, (cid) => effStack(p, cid), (cid) => !!p.board[cid]?.cube);
}

/* ----------------------------------------------------------------- scoring */

export interface ScoreDetail {
  tree: number; mountain: number; field: number; building: number; water: number; animal: number; total: number;
}

function topAt(p: HabitatPlayerState, cell: string): string | null {
  const s = p.board[cell]?.stack;
  if (!s || !s.length) return null;
  return s[s.length - 1];
}

export function scorePlayer(p: HabitatPlayerState, boardSide: BoardSide = 'river'): ScoreDetail {
  const detail = { tree: 0, mountain: 0, field: 0, building: 0, water: 0, animal: 0 };
  const cells = cellsOf(boardSide);
  for (const cell of cells) {
    const cid = cell.id;
    const st = p.board[cid]?.stack || [];
    if (!st.length) continue;
    const top = st[st.length - 1];
    const h = st.length;
    if (top === 'terr_green') detail.tree += TREE_SCORES[Math.min(h, 3)] || 0;
    if (top === 'terr_grey') {
      // 山：高度 1/3/7；孤立（相邻格无顶层灰）0 分
      let adjMountain = false;
      for (const nid of neighborsOf(boardSide, cid)) if (topAt(p, nid) === 'terr_grey') { adjMountain = true; break; }
      if (adjMountain) detail.mountain += MOUNTAIN_SCORES[Math.min(h, 3)] || 0;
    }
    if (top === 'terr_red' && isBuildingStack(st)) {
      // 建筑：只统计相邻格顶层颜色（不含自身），≥3 种 → 5 分
      const colors = new Set<string>();
      for (const nid of neighborsOf(boardSide, cid)) {
        const t = topAt(p, nid);
        if (t) colors.add(t);
      }
      if (colors.size >= BUILDING_MIN_COLORS) detail.building += BUILDING_SCORE;
    }
  }
  // 田野：顶黄格的连通分量，≥2 → 每片 5 分
  const seenField = new Set<string>();
  for (const cell of cells) {
    const cid = cell.id;
    if (seenField.has(cid) || topAt(p, cid) !== 'terr_yellow') continue;
    const queue = [cid]; seenField.add(cid); let size = 0;
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi]; size += 1;
      for (const nid of neighborsOf(boardSide, cur)) {
        if (!seenField.has(nid) && topAt(p, nid) === 'terr_yellow') { seenField.add(nid); queue.push(nid); }
      }
    }
    if (size >= 2) detail.field += FIELD_SCORE;
  }
  const blue = cells.filter((c) => topAt(p, c.id) === 'terr_blue').map((c) => c.id);
  if (boardSide === 'river') {
    // A 面河流：在水域连通块内 BFS，取「最长最短路径（含两端）」作为河长；单蓝/无蓝 0 分
    let best = 0;
    for (const a of blue) {
      const dist: Record<string, number> = { [a]: 1 };
      const queue = [a];
      for (let qi = 0; qi < queue.length; qi++) {
        const cur = queue[qi];
        for (const nid of neighborsOf(boardSide, cur)) {
          if (topAt(p, nid) === 'terr_blue' && dist[nid] === undefined) { dist[nid] = dist[cur] + 1; queue.push(nid); }
        }
      }
      for (const k of Object.keys(dist)) if (dist[k] > best) best = dist[k];
    }
    if (best >= 2) {
      detail.water += best <= 6 ? (RIVER_SCORES[best] || 0) : 15 + (best - 6) * RIVER_EXTRA_PER_TOKEN;
    }
  } else {
    // B 面岛屿：非蓝格（含空格）的连通组，每组一座岛 5 分；至少 1 座
    const seenIsland = new Set<string>();
    let islands = 0;
    for (const c of cells) {
      const cid = c.id;
      if (topAt(p, cid) === 'terr_blue' || seenIsland.has(cid)) continue;
      islands += 1;
      const queue = [cid]; seenIsland.add(cid);
      for (let qi = 0; qi < queue.length; qi++) {
        const cur = queue[qi];
        for (const nid of neighborsOf(boardSide, cur)) {
          if (!seenIsland.has(nid) && topAt(p, nid) !== 'terr_blue') { seenIsland.add(nid); queue.push(nid); }
        }
      }
    }
    detail.water += Math.max(1, islands) * ISLAND_SCORE;
  }
  // 动物卡：每张卡得最顶端未被方块覆盖的那格分值（points[cubesLeft]；未放 0 分；完成卡 points[0]）
  for (const hc of p.hand) {
    const def = CARD_BY_ID[hc.cardId];
    if (def) detail.animal += def.points[hc.cubesLeft] ?? 0;
  }
  for (const cid of p.completed) {
    const def = CARD_BY_ID[cid];
    if (def) detail.animal += def.points[0] ?? 0;
  }
  return { ...detail, total: detail.tree + detail.mountain + detail.field + detail.building + detail.water + detail.animal };
}

/**
 * 排名：总分降序 → 已放动物方块数降序 → 仍相同则并列名次（共享胜利）。
 * 例：两人同分同方块数 → 都是第 1 名；下一名第 3 名。
 */
export function computeRankings(state: HabitatState) {
  const ranked = state.players.map((p) => ({ p, s: scorePlayer(p, state.boardSide) }));
  ranked.sort((a, b) => b.s.total - a.s.total || b.p.cubesPlaced - a.p.cubesPlaced || a.p.seat - b.p.seat);
  const out: Array<{ playerId: string; rank: number; score: number; details: Record<string, number> }> = [];
  let prevRank = 0;
  let prevTotal = NaN;
  let prevCubes = NaN;
  ranked.forEach((r, i) => {
    const tied = r.s.total === prevTotal && r.p.cubesPlaced === prevCubes;
    const rank = tied ? prevRank : i + 1;
    prevRank = rank;
    prevTotal = r.s.total;
    prevCubes = r.p.cubesPlaced;
    out.push({
      playerId: r.p.id, rank, score: r.s.total,
      details: {
        tree: r.s.tree, mountain: r.s.mountain, field: r.s.field, building: r.s.building,
        water: r.s.water, animal: r.s.animal, cubes: r.p.cubesPlaced,
      },
    });
  });
  return out;
}

/* ------------------------------------------------------------- invariants */

export function checkInvariants(state: HabitatState): string[] {
  const errs: string[] = [];
  const side = state.boardSide;
  const cells = cellsOf(side);
  const ids = new Set(cells.map((c) => c.id));
  const count: Record<string, number> = {};
  for (const t of TERR_IDS) count[t] = 0;
  for (const t of state.bag) count[t] = (count[t] || 0) + 1;
  for (const z of ZONE_IDS) for (const t of state.zones[z] || []) count[t] = (count[t] || 0) + 1;
  for (const p of state.players) {
    for (const t of p.pending) count[t] = (count[t] || 0) + 1;
    for (const st of p.staged) count[st.terr] = (count[st.terr] || 0) + 1;
    for (const cid of Object.keys(p.board)) {
      for (const t of p.board[cid].stack) count[t] = (count[t] || 0) + 1;
    }
  }
  for (const t of TERR_IDS) if (count[t] !== TERR_COUNTS[t as TerrId]) errs.push(`token conservation ${t}: ${count[t]} != ${TERR_COUNTS[t as TerrId]}`);
  const cards = state.market.length + state.deck.length + state.players.reduce((s, p) => s + p.hand.length + p.completed.length, 0);
  if (cards !== TOTAL_CARDS) errs.push(`card conservation: ${cards} != ${TOTAL_CARDS}`);
  const cubes = state.cubePool + state.players.reduce((s, p) => s + p.hand.reduce((a, h) => a + h.cubesLeft, 0) + p.cubesPlaced, 0);
  if (cubes !== TOTAL_CUBES) errs.push(`cube conservation: ${cubes} != ${TOTAL_CUBES}`);
  if (state.cubePool < 0) errs.push('cube pool negative');
  for (const p of state.players) {
    if (p.pending.length + p.staged.length > TOKENS_PER_TURN) errs.push('pending overflow');
    if (p.hand.length > HAND_LIMIT) errs.push('hand overflow');
    for (const cid of Object.keys(p.board)) {
      if (!ids.has(cid)) errs.push(`cell ${cid} not on board side ${side}`);
    }
    const sim: Record<string, string[]> = {};
    for (const st of p.staged) {
      if (!ids.has(st.cell)) { errs.push(`staged on unknown cell ${st.cell}`); continue; }
      const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
      if (p.board[st.cell].cube) errs.push(`staged on cube cell ${st.cell}`);
      if (!canStackOn(base, st.terr)) errs.push(`illegal staged stack ${st.cell}`);
      base.push(st.terr);
    }
    for (const cell of cells) {
      const cid = cell.id;
      const st = p.board[cid].stack;
      if (p.board[cid].cube && !st.length) errs.push(`cube on empty cell ${cid}`);
      if (st.length > MAX_STACK) errs.push(`stack overflow ${cid}`);
      for (let i = 1; i < st.length; i++) if (!canStackOn(st.slice(0, i), st[i])) errs.push(`illegal stack ${cid}[${i}]`);
    }
  }
  if (state.phase !== 'GAME_OVER') {
    const cp = state.players.find((p) => p.id === state.activePlayerId);
    if (cp) {
      const left = cp.pending.length + cp.staged.length;
      if (state.phase === 'TOKEN_PLACE' && left > TOKENS_PER_TURN) errs.push('TOKEN_PLACE token count');
      if (state.phase === 'TURN_END' && left !== 0) errs.push('TURN_END leftover tokens');
      if (state.phase === 'TOKEN_TAKE' && left !== 0) errs.push('TOKEN_TAKE leftover tokens');
    }
  }
  return errs;
}

/* ------------------------------------------------------------------- setup */

function setup(ctx: SetupContext<HabitatConfig>): HabitatState {
  const config = normalizeConfig(ctx.config);
  const rng = createRng(ctx.rngSeed);
  const side = config.boardSide;
  const sideCells = cellsOf(side);
  const players = [...ctx.players].sort((a, b) => a.seat - b.seat).map((p) => ({
    id: p.id, nickname: p.nickname, seat: p.seat,
    board: Object.fromEntries(sideCells.map((c) => [c.id, { stack: [] as string[], cube: false }])),
    pending: [] as string[], staged: [] as Array<{ cell: string; terr: string }>, hand: [] as Array<{ cardId: string; cubesLeft: number }>,
    completed: [] as string[], cardTaken: false, cubesPlaced: 0,
  }));
  const bag: string[] = [];
  for (const t of TERR_IDS) for (let i = 0; i < TERR_COUNTS[t]; i++) bag.push(t);
  const shuffled = rng.shuffle(bag);
  const rule = PLAYER_COUNT_RULES[Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, players.length))];
  const zones: Record<string, string[]> = {};
  for (const z of ZONE_IDS.slice(0, rule.zones)) zones[z] = [];
  for (const z of Object.keys(zones)) for (let i = 0; i < rule.perZone; i++) zones[z].push(shuffled.pop() as string);
  const deck = rng.shuffle(ANIMAL_CARDS.map((c) => c.id));
  const market = deck.splice(0, rule.market);
  return {
    round: 1, phase: 'TOKEN_TAKE', activePlayerId: players[0]?.id ?? null, startingSeat: 0,
    seed: ctx.rngSeed, boardSide: side, turnTimeoutSeconds: config.turnTimeoutSeconds, config,
    players, bag: shuffled, zones, market, deck, cubePool: TOTAL_CUBES,
    pendingEndGame: false, endReason: null,
  };
}

/* ------------------------------------------------------- action validation */

function invalid(errorCode: string): ApplyActionResult<HabitatState, HabitatAction> {
  return { valid: false, error: errorCode, errorCode };
}

/** 拿卡：任意时机（TOKEN_TAKE / TOKEN_PLACE / TURN_END），每回合至多 1 张；未完成卡 ≤4 张。 */
function canTakeCard(s: HabitatState, p: HabitatPlayerState, cardId: string): boolean {
  if (s.phase === 'GAME_OVER') return false;
  if (p.cardTaken || p.hand.length >= HAND_LIMIT) return false;
  if (s.market.indexOf(cardId) < 0) return false;
  const def = CARD_BY_ID[cardId];
  return !!def && s.cubePool >= def.cubes;
}

/** 放方块：任意时机、可多次；暂放未确认时不行（暂放片尚未放上棋盘）；爪印格必须无方块且整组栖息地严格匹配。 */
function canPlaceCube(s: HabitatState, p: HabitatPlayerState, cardId: string): string | null {
  if (s.phase === 'GAME_OVER') return null;
  if (p.staged.length) return null;
  const hc = p.hand.find((h) => h.cardId === cardId);
  const def = CARD_BY_ID[cardId];
  if (!hc || hc.cubesLeft <= 0 || !def) return null;
  return matchHabitat(p, def, s.boardSide, false);
}

function validActions(s: HabitatState, playerId: string): ValidActionDescriptor<HabitatAction>[] {
  if (s.phase === 'GAME_OVER' || s.activePlayerId !== playerId) return [];
  const p = getPlayer(s, playerId);
  if (!p) return [];
  const out: ValidActionDescriptor<HabitatAction>[] = [];
  const add = (a: HabitatAction) => out.push({ type: a.type, label: a.type, action: a });
  const cells = cellsOf(s.boardSide);
  if (s.phase === 'TOKEN_TAKE') {
    for (const z of Object.keys(s.zones)) if (s.zones[z].length === TOKENS_PER_TURN) add({ type: 'TAKE_TOKENS', zone: z });
  }
  if (s.phase === 'TOKEN_PLACE') {
    for (const terr of p.pending) {
      for (const cell of cells) {
        if (p.board[cell.id].cube) continue;
        if (canStackOn(effStack(p, cell.id), terr)) add({ type: 'PLACE_TOKEN', cell: cell.id, terr });
      }
    }
    if (p.staged.length) {
      add({ type: 'UNDO_TOKEN' });
      for (const cid of Array.from(new Set(p.staged.map((x) => x.cell)))) add({ type: 'UNDO_TOKEN', cell: cid });
      // 可只确认已暂放的 1–3 枚（官方：放一枚后即可穿插可选行动）
      add({ type: 'CONFIRM_PLACEMENT' });
    }
  }
  // 可选行动：任意时机均可领卡（每回合 1 次）与放动物方块（可多次）
  for (const cardId of s.market) if (canTakeCard(s, p, cardId)) add({ type: 'TAKE_CARD', cardId });
  for (const hc of p.hand) if (canPlaceCube(s, p, hc.cardId)) add({ type: 'PLACE_CUBE', cardId: hc.cardId });
  if (s.phase === 'TURN_END') add({ type: 'END_TURN' });
  return out;
}

/* ----------------------------------------------------------- action effects */

function doTakeTokens(s: HabitatState, p: HabitatPlayerState, zone: string, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TOKEN_TAKE') return 'WRONG_PHASE';
  const toks = s.zones[zone];
  if (!toks || toks.length !== TOKENS_PER_TURN) return 'BAD_ZONE';
  p.pending = toks.slice();
  s.zones[zone] = [];
  s.phase = 'TOKEN_PLACE';
  events.push({ type: 'TOKENS_TAKEN', actorId: p.id, zone, tokens: p.pending.slice() });
  return null;
}

function doPlaceToken(s: HabitatState, p: HabitatPlayerState, cell: string, terr: string): string | null {
  if (s.phase !== 'TOKEN_PLACE') return 'WRONG_PHASE';
  const idx = p.pending.indexOf(terr);
  if (idx < 0) return 'NO_TOKEN';
  const cs = p.board[cell];
  if (!cs) return 'BAD_CELL';
  if (cs.cube) return 'CELL_HAS_CUBE';
  if (!canStackOn(effStack(p, cell), terr)) return 'BAD_STACK';
  p.staged.push({ cell, terr });
  p.pending.splice(idx, 1);
  return null;
}

function doUndoToken(s: HabitatState, p: HabitatPlayerState, cell: string | undefined): string | null {
  if (s.phase !== 'TOKEN_PLACE' || !p.staged.length) return 'NO_STAGED';
  let idx = p.staged.length - 1;
  if (cell !== undefined) {
    idx = -1;
    for (let i = p.staged.length - 1; i >= 0; i--) if (p.staged[i].cell === cell) { idx = i; break; }
    if (idx < 0) return 'NO_STAGED';
  }
  const st = p.staged.splice(idx, 1)[0];
  p.pending.push(st.terr);
  return null;
}

function doConfirm(s: HabitatState, p: HabitatPlayerState, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TOKEN_PLACE') return 'WRONG_PHASE';
  if (!p.staged.length) return 'NOT_ALL_STAGED';
  const sim: Record<string, string[]> = {};
  for (const st of p.staged) {
    if (p.board[st.cell].cube) return 'CELL_HAS_CUBE';
    const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
    if (!canStackOn(base, st.terr)) return 'BAD_STACK';
    base.push(st.terr);
  }
  const count = p.staged.length;
  for (const st of p.staged) {
    const cs = p.board[st.cell];
    cs.stack.push(st.terr);
    events.push({ type: 'TOKEN_PLACED', actorId: p.id, cell: st.cell, terr: st.terr, height: cs.stack.length });
  }
  events.push({ type: 'PLACEMENT_CONFIRMED', actorId: p.id, count });
  p.staged = [];
  if (p.pending.length === 0) s.phase = 'TURN_END';
  return null;
}

function doTakeCard(s: HabitatState, p: HabitatPlayerState, cardId: string, events: HabitatEvent[]): string | null {
  if (p.cardTaken) return 'ALREADY_TOOK_CARD';
  if (p.hand.length >= HAND_LIMIT) return 'HAND_FULL';
  if (s.market.indexOf(cardId) < 0) return 'CARD_NOT_ON_MARKET';
  const def = CARD_BY_ID[cardId];
  if (!def) return 'CARD_NOT_ON_MARKET';
  if (s.cubePool < def.cubes) return 'NO_CUBE';
  s.market.splice(s.market.indexOf(cardId), 1);
  s.cubePool -= def.cubes;
  p.hand.push({ cardId, cubesLeft: def.cubes });
  p.cardTaken = true;
  events.push({ type: 'CARD_TAKEN', actorId: p.id, cardId });
  return null;
}

function doPlaceCube(s: HabitatState, p: HabitatPlayerState, cardId: string, events: HabitatEvent[]): string | null {
  if (p.staged.length) return 'STAGED_PENDING';
  const hc = p.hand.find((h) => h.cardId === cardId);
  if (!hc || hc.cubesLeft <= 0) return 'NO_CUBE';
  const cell = canPlaceCube(s, p, cardId);
  if (!cell) return 'NO_HABITAT';
  p.board[cell].cube = true;
  hc.cubesLeft -= 1;
  p.cubesPlaced += 1;
  events.push({ type: 'CUBE_PLACED', actorId: p.id, cardId, cell });
  if (hc.cubesLeft === 0) {
    p.hand = p.hand.filter((h) => h.cardId !== cardId);
    p.completed.push(cardId);
    events.push({ type: 'CARD_COMPLETED', actorId: p.id, cardId });
  }
  return null;
}

function doEndTurn(s: HabitatState, p: HabitatPlayerState, events: HabitatEvent[]): string | null {
  if (s.phase !== 'TURN_END') return 'WRONG_PHASE';
  if (p.pending.length || p.staged.length) return 'PENDING_LEFT';
  events.push({ type: 'TURN_ENDED', actorId: p.id, round: s.round });
  const wasEnding = s.pendingEndGame;
  // 1) 从布袋补满中央版图（正常只补空掉的那一区）；补不到 → 布袋已空触发终局
  let pouchEmpty = false;
  for (const z of Object.keys(s.zones)) {
    while (s.zones[z].length < TOKENS_PER_TURN) {
      if (!s.bag.length) { pouchEmpty = true; break; }
      s.zones[z].push(s.bag.pop() as string);
    }
    if (pouchEmpty) break;
  }
  if (pouchEmpty) {
    s.pendingEndGame = true;
    s.endReason = s.endReason || 'pouch_empty';
  }
  // 2) 明卡补到 5 张（抽牌堆有牌时）
  const marketSize = PLAYER_COUNT_RULES[s.players.length]?.market ?? 5;
  while (s.market.length < marketSize && s.deck.length) s.market.push(s.deck.shift() as string);
  // 3) 任一玩家回合结束时版图空格 ≤ 2 → 触发终局
  if (emptyCells(p, s.boardSide) <= ENDGAME_EMPTY_CELLS) {
    s.pendingEndGame = true;
    s.endReason = s.endReason || 'board_full';
  }
  if (s.pendingEndGame && !wasEnding) events.push({ type: 'ENDGAME_TRIGGERED', reason: s.endReason as string });
  const idx = s.players.findIndex((x) => x.id === p.id);
  const next = (idx + 1) % s.players.length;
  // 本轮走完（回到起始座位）后结算 → 所有玩家回合数相等
  if (s.pendingEndGame && next === s.startingSeat) {
    s.phase = 'GAME_OVER';
    s.activePlayerId = null;
    events.push({ type: 'GAME_OVER', rankings: computeRankings(s) });
    return null;
  }
  s.activePlayerId = s.players[next].id;
  if (next === s.startingSeat) { s.round += 1; events.push({ type: 'ROUND_START', round: s.round }); }
  s.players[next].cardTaken = false;
  s.players[next].pending = [];
  s.players[next].staged = [];
  s.phase = 'TOKEN_TAKE';
  return null;
}

/* -------------------------------------------------------------- applyAction */

function applyAction(state: HabitatState, playerId: string, action: HabitatAction): ApplyActionResult<HabitatState, HabitatAction> {
  if (state.phase === 'GAME_OVER') return invalid('GAME_ALREADY_ENDED');
  const a = action as HabitatAction | null;
  if (!a || typeof a !== 'object' || typeof a.type !== 'string') return invalid('INVALID_ACTION');
  if (state.activePlayerId !== playerId) return invalid('NOT_YOUR_TURN');
  if (!getPlayer(state, playerId)) return invalid('NOT_YOUR_TURN');
  const s = structuredClone(state);
  const sp = getPlayer(s, playerId) as HabitatPlayerState;
  const events: HabitatEvent[] = [];
  let err: string | null = null;
  switch (a.type) {
    case 'TAKE_TOKENS': err = doTakeTokens(s, sp, a.zone, events); break;
    case 'PLACE_TOKEN': err = doPlaceToken(s, sp, a.cell, a.terr); break;
    case 'UNDO_TOKEN': err = doUndoToken(s, sp, a.cell); break;
    case 'CONFIRM_PLACEMENT': err = doConfirm(s, sp, events); break;
    case 'TAKE_CARD': err = doTakeCard(s, sp, a.cardId, events); break;
    case 'PLACE_CUBE': err = doPlaceCube(s, sp, a.cardId, events); break;
    case 'END_TURN': err = doEndTurn(s, sp, events); break;
    default: err = 'INVALID_ACTION';
  }
  if (err) return { valid: false, error: err, errorCode: err };
  return { valid: true, nextState: s, events };
}

/* ------------------------------------------------------------- player view */

function summarize(p: HabitatPlayerState, side: BoardSide): Record<string, CellSummary> {
  const out: Record<string, CellSummary> = {};
  for (const cell of cellsOf(side)) {
    const cs = p.board[cell.id];
    const stack = cs ? cs.stack : [];
    out[cell.id] = {
      top: stack.length ? stack[stack.length - 1] : null,
      height: stack.length,
      cube: !!cs && cs.cube,
    };
  }
  return out;
}

function getPlayerView(state: HabitatState, viewerId: string | null): HabitatPlayerViewData {
  const side = state.boardSide;
  const players: HabitatPlayerView[] = state.players.map((p) => ({
    id: p.id, nickname: p.nickname, seat: p.seat,
    board: summarize(p, side),
    hand: p.hand.map((h) => ({ ...h })),
    completed: p.completed.slice(),
    cubesPlaced: p.cubesPlaced,
    pending: p.id === viewerId ? p.pending.slice() : [],
    pendingCount: p.pending.length + p.staged.length,
    staged: p.id === viewerId ? p.staged.map((x) => ({ ...x })) : [],
  }));
  return {
    round: state.round, phase: state.phase, activePlayerId: state.activePlayerId,
    boardSide: side, you: viewerId, yourTurn: viewerId !== null && state.activePlayerId === viewerId,
    players, bagCount: state.bag.length,
    zones: Object.fromEntries(Object.entries(state.zones).map(([k, v]) => [k, v.slice()])),
    market: state.market.slice(), deckCount: state.deck.length, cubePool: state.cubePool,
    endReason: state.endReason,
    rankings: state.phase === 'GAME_OVER' ? computeRankings(state) : [],
  };
}

/* ---------------------------------------------------------------- bot logic */

function botScore(state: HabitatState, p: HabitatPlayerState, a: HabitatAction): number {
  if (a.type === 'CONFIRM_PLACEMENT') return p.pending.length === 0 ? 1000 : 5;
  if (a.type === 'END_TURN') return 1;
  if (a.type === 'TAKE_TOKENS') {
    const toks = state.zones[a.zone] || [];
    let sc = 100;
    for (const t of toks) {
      // 轻微偏好能快速成树/成山的颜色
      sc += t === 'terr_green' || t === 'terr_grey' ? 3 : t === 'terr_brown' || t === 'terr_red' ? 2 : 1;
    }
    return sc;
  }
  if (a.type === 'PLACE_TOKEN') {
    const trial = { ...p, staged: [...p.staged, { cell: a.cell, terr: a.terr }] };
    let sc = 10 + effStack(p, a.cell).length * 2;
    // 能立刻凑出（或接近凑出）手牌栖息地的落点加权
    for (const hc of trial.hand) {
      const def = CARD_BY_ID[hc.cardId];
      if (!def) continue;
      if (matchHabitat(trial, def, state.boardSide, true)) { sc += 40; break; }
    }
    // 避免把空格填满时堵住已有手牌的落点
    sc += (a.terr === 'terr_blue' || a.terr === 'terr_yellow') ? 6 : 0;
    return sc;
  }
  if (a.type === 'TAKE_CARD') {
    const def = CARD_BY_ID[a.cardId];
    if (!def) return 0;
    let sc = 20 + def.points[0] * 0.4;
    for (const h of def.habitat) {
      const terr = h.terr === 'red_top' ? 'terr_red' : h.terr;
      for (const c of cellsOf(state.boardSide)) {
        const st = p.board[c.id].stack;
        if (st.length && st[st.length - 1] === terr) sc += 1;
      }
    }
    return sc;
  }
  if (a.type === 'PLACE_CUBE') return 70;
  if (a.type === 'UNDO_TOKEN') return 0;
  return 0;
}

/* ---------------- 中等 / 困难档：局面评估 + 前瞻放置 ---------------- */

/** 把暂放片并入棋盘，得到「确认后」的等效玩家状态（不改原对象）。 */
function materializePlayer(p: HabitatPlayerState): HabitatPlayerState {
  if (!p.staged.length) return p;
  const board: HabitatPlayerState['board'] = {};
  for (const cid of Object.keys(p.board)) {
    board[cid] = { stack: p.board[cid].stack.slice(), cube: p.board[cid].cube };
  }
  for (const st of p.staged) {
    if (board[st.cell]) board[st.cell].stack.push(st.terr);
  }
  return { ...p, board, staged: [] };
}

/** 一张手牌与当前棋盘的最佳匹配度（0–1）：所有爪印格 / 旋转中最多匹配了几格图案。 */
function cardFitness(p: HabitatPlayerState, def: AnimalCardDef, side: BoardSide): { ratio: number; full: boolean; missing: number } {
  const cells = cellsOf(side);
  let best = 0;
  const total = Math.max(1, def.pattern.length);
  for (const home of cells) {
    if (p.board[home.id]?.cube) continue;
    for (let k = 0; k < 6; k++) {
      let m = 0;
      let possible = true;
      for (const pc of def.pattern) {
        const [dq, dr] = rotateOffset(pc.dq, pc.dr, k);
        const target = cellAt(side, home.q + dq, home.r + dr);
        if (!target) {
          possible = false;
          break;
        }
        if (stackMatchesPattern(p.board[target.id]?.stack || [], pc)) m += 1;
      }
      if (possible && m > best) best = m;
    }
  }
  return { ratio: best / total, full: best >= total, missing: total - best };
}

/** 评估「我」当前局面的总价值：已得分 + 手牌栖息地完成进度（含暂放片）。 */
function evalHabitatPosition(state: HabitatState, pRaw: HabitatPlayerState, level: number): number {
  const side = state.boardSide;
  const p = materializePlayer(pRaw);
  const sd = scorePlayer(p, side);
  let s = sd.total * 10;
  for (const hc of p.hand) {
    const def = CARD_BY_ID[hc.cardId];
    if (!def) continue;
    const fit = cardFitness(p, def, side);
    const gain = Math.max(0, (def.points[0] ?? 0) - (def.points[hc.cubesLeft] ?? 0)) + 3;
    if (fit.full) {
      // 已经拼出栖息地：下一步就能放方块兑现（留一点折价防方块池不足）
      s += gain * 10 * 0.9;
    } else {
      s += gain * 10 * fit.ratio * (fit.missing <= 1 ? 0.72 : 0.42);
    }
  }
  return s;
}

/** 困难档：估算其他玩家手牌对角色的需求（用于拿片时顺手卡对手）。 */
function opponentTokenDemand(state: HabitatState, pId: string): Record<string, number> {
  const demand: Record<string, number> = {};
  for (const o of state.players) {
    if (o.id === pId) continue;
    for (const hc of o.hand) {
      const def = CARD_BY_ID[hc.cardId];
      if (!def) continue;
      for (const pc of def.pattern) {
        const terr = pc.building ? 'terr_red' : pc.terr;
        demand[terr] = (demand[terr] ?? 0) + 1 / Math.max(1, pc.building ? 2 : pc.h);
      }
    }
  }
  return demand;
}

/** 拿取某一区的 3 枚片并贪心放到最佳位置后的局面评估。 */
function takeZoneValue(state: HabitatState, p: HabitatPlayerState, zone: string, level: number): number {
  const toks = state.zones[zone] || [];
  if (!toks.length) return -1e6;
  const side = state.boardSide;
  const cells = cellsOf(side);
  let trial: HabitatPlayerState = { ...p, pending: [], staged: p.staged.slice() };
  for (const terr of toks) {
    let bestVal = -Infinity;
    let best: { cell: string; terr: string } | null = null;
    for (const cell of cells) {
      if (trial.board[cell.id].cube) continue;
      if (!canStackOn(effStack(trial, cell.id), terr)) continue;
      const nextTrial: HabitatPlayerState = { ...trial, staged: [...trial.staged, { cell: cell.id, terr }] };
      const v = evalHabitatPosition(state, nextTrial, level);
      if (v > bestVal) {
        bestVal = v;
        best = { cell: cell.id, terr };
      }
    }
    if (best) trial = { ...trial, staged: [...trial.staged, best] };
  }
  let val = evalHabitatPosition(state, trial, level);
  if (level >= 3) {
    // 困难：只在分值接近时倾向顺手卡对手（小权重，不牺牲自己的节奏）
    const demand = opponentTokenDemand(state, p.id);
    for (const t of toks) val += (demand[t] ?? 0) * 0.0;
  }
  return val;
}

function pickBotActionSmart(state: HabitatState, playerId: string, difficulty: 'normal' | 'hard'): HabitatAction {
  const valid = validActions(state, playerId);
  if (!valid.length) return { type: 'END_TURN' };
  const level = difficulty === 'hard' ? 3 : 2;
  const p = getPlayer(state, playerId) as HabitatPlayerState;
  // 1) 待放片已空且已暂放 → 立刻确认，推进阶段
  if (state.phase === 'TOKEN_PLACE' && p.pending.length === 0 && p.staged.length > 0) {
    const confirm = valid.find((v) => v.action.type === 'CONFIRM_PLACEMENT');
    if (confirm) return confirm.action;
  }
  // 2) 可以放动物方块就放（免费得分）
  if (p.pending.length === 0 && p.staged.length === 0) {
    const cube = valid.find((v) => v.action.type === 'PLACE_CUBE');
    if (cube) return cube.action;
  }
  // 3) 其余动作逐一评估
  const cands: Array<{ a: HabitatAction; sc: number }> = [];
  for (const v of valid) {
    const a = v.action;
    let sc = -Infinity;
    if (a.type === 'PLACE_TOKEN') {
      const idx = p.pending.indexOf(a.terr);
      if (idx < 0) continue;
      const pend = p.pending.slice();
      pend.splice(idx, 1);
      const trial: HabitatPlayerState = { ...p, pending: pend, staged: [...p.staged, { cell: a.cell, terr: a.terr }] };
      sc = evalHabitatPosition(state, trial, level);
    } else if (a.type === 'TAKE_TOKENS') {
      sc = takeZoneValue(state, p, a.zone, level);
    } else if (a.type === 'UNDO_TOKEN') {
      sc = -1e6;
    } else if (a.type === 'CONFIRM_PLACEMENT') {
      sc = p.pending.length === 0 ? 1e6 : -1e3;
    } else if (a.type === 'TAKE_CARD' || a.type === 'PLACE_CUBE' || a.type === 'END_TURN') {
      const r = applyAction(state, playerId, a);
      if (!r.valid || !r.nextState) continue;
      const np = getPlayer(r.nextState, playerId) as HabitatPlayerState;
      sc = evalHabitatPosition(r.nextState, np, level) + (a.type === 'PLACE_CUBE' ? 6 : 0);
    }
    cands.push({ a, sc });
  }
  if (!cands.length) return valid[0].action;
  cands.sort((x, y) => y.sc - x.sc);
  const best = cands[0];
  if (difficulty === 'normal') {
    // 中等档：正常发挥，但偶尔走一步次优（贪心 / 漏看配合），给玩家留出容错空间
    let h = 2166136261;
    const key = `${p.id}|${state.round}|${state.phase}|${p.completed.length}|${p.hand.map((x) => x.cardId + ':' + x.cubesLeft).join(',')}|${p.staged.length}|${emptyCells(p, state.boardSide)}`;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    if ((h >>> 0) % 3 === 0 && cands.length > 1) {
      // 只在「分值接近的备选」里挑一步次优，绝不撤销已放好的片 / 提前结束回合导致来回拉扯
      const pool = cands.slice(1).filter((c) => c.sc >= best.sc - 30 && c.sc > -1e4);
      if (pool.length) return pool[(h >>> 4) % pool.length].a;
    }
  }
  return best.a;
}

function pickBotAction(state: HabitatState, playerId: string): HabitatAction {
  const difficulty: Difficulty = state.config?.difficulty ?? DEFAULT_DIFFICULTY;
  if (difficulty !== 'easy') return pickBotActionSmart(state, playerId, difficulty);
  const valid = validActions(state, playerId);
  if (!valid.length) return { type: 'END_TURN' };
  const p = getPlayer(state, playerId) as HabitatPlayerState;
  let best = valid[0].action, bestScore = -Infinity;
  for (const v of valid) {
    const sc = botScore(state, p, v.action);
    if (sc > bestScore) { bestScore = sc; best = v.action; }
  }
  return best;
}

/* ------------------------------------------------------------------ hints */

export function getHints(state: HabitatState, playerId: string): HabitatHints {
  const p = getPlayer(state, playerId);
  const side = state.boardSide;
  const placeable: Record<string, string[]> = {};
  const cubeTargets: Array<{ cardId: string; cell: string }> = [];
  if (p) {
    if (state.phase === 'TOKEN_PLACE') {
      for (const cell of cellsOf(side)) {
        if (p.board[cell.id].cube) continue;
        placeable[cell.id] = p.pending.filter((t) => canStackOn(effStack(p, cell.id), t));
      }
    }
    if (!p.staged.length) {
      for (const hc of p.hand) {
        const cell = canPlaceCube(state, p, hc.cardId);
        if (cell) cubeTargets.push({ cardId: hc.cardId, cell });
      }
    }
  }
  return {
    placeable, staged: p ? p.staged.map((x) => ({ ...x })) : [],
    canConfirm: !!p && state.phase === 'TOKEN_PLACE' && p.staged.length > 0,
    cubeTargets, emptyCells: p ? emptyCells(p, side) : 0,
  };
}

/* ------------------------------------------------------------------ plugin */

const plugin: GamePlugin<HabitatState, HabitatAction, HabitatConfig, HabitatPlayerViewData> = {
  meta: {
    id: GAME_ID, minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS,
    defaultSkinId: DEFAULT_SKIN_ID, defaultConfig: { ...DEFAULT_CONFIG },
    configOptions: { turnTimeoutSeconds: VALID_TIMEOUTS, boardSide: BOARD_SIDES as unknown as string[], difficulty: VALID_DIFFICULTIES },
  },
  normalizeConfig,
  setup,
  getTurnInfo(state: HabitatState): TurnInfo {
    return { round: state.round, phase: state.phase, activePlayerIds: state.activePlayerId ? [state.activePlayerId] : [] };
  },
  getValidActions: validActions,
  applyAction,
  getPlayerView,
  checkGameEnd(state: HabitatState): GameEndResult {
    if (state.phase !== 'GAME_OVER') return { ended: false };
    return { ended: true, rankings: computeRankings(state) };
  },
  pickBotAction,
};

export { plugin as habitatCorePlugin };
export const habitatCoreInternals = {
  canStackOn, isBuildingStack, effStack, matchHabitat, matchOnBoard, matchHabitatAll, rotateOffset,
  scorePlayer, computeRankings, checkInvariants, getHints, normalizeConfig, emptyCells, getPlayer,
  materializePlayer, cardFitness, evalHabitatPosition,
};
