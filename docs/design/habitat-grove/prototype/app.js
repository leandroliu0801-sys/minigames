/* habitat_core 原型：本地演示引擎 + 渲染 + 托管 bot（纯设计稿，与规则文档对齐的简化实现）
   规则：docs/games/habitat-core/rules-and-state-spec.md；数据：data-appendix.md → data.js
   视觉：对齐 docs/design/habitat-grove/game-screen-concept.png（水彩手绘 + 19 格尖顶六边形蜂窝） */
let S = null;           // 引擎状态
let UI = null;          // 界面状态
let SIM = false;        // 自检模式（禁用定时器与动画）
let botTimer = null;
let errLog = [];

const ASSET_ABS = new URL('assets/', document.baseURI).href;
const HEX_URL = ASSET_ABS + 'hexes/';
const PAW_URL = ASSET_ABS + 'paws/';
const PCOLORS = ['#F2AFC0', '#F4B49B', '#9CC3DD', '#A6CE9B'];
const ZONE_TINT = ['z-green', 'z-pink', 'z-purple', 'z-yellow', 'z-blue'];

/* ---------- 工具 ---------- */
function rngFactory(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
let rng = Math.random;
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function el(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- 引擎：setup ---------- */
function setup(n, seed) {
  rng = rngFactory(seed || 'proto-' + Date.now());
  const bag = [];
  for (const t of HAB_DATA.terrains) for (let i = 0; i < t.count; i++) bag.push(t.id);
  const shuffled = shuffle(bag);
  const zones = {};
  for (let z = 1; z <= 5; z++) zones['zone_' + z] = shuffled.splice(0, 3);
  const deck = shuffle(HAB_DATA.cards.map((c) => c.id));
  const market = deck.splice(0, 5);
  const players = [];
  for (let i = 0; i < n; i++) {
    players.push({
      id: 'p' + (i + 1), name: i === 0 ? '你' : '托管 ' + i, isBot: i !== 0, seat: i,
      board: {}, hand: [], completed: [], cubesPlaced: 0, pending: [], staged: [], cardTaken: false,
    });
    for (const cid of HAB_DATA.cellIds) players[i].board[cid] = { stack: [], cube: false };
  }
  S = {
    n, phase: 'TOKEN_TAKE', round: 1, startingSeat: Math.floor(rng() * n), currentSeat: 0,
    bag: shuffled, zones, market, deck, players,
    pendingEndGame: false, endReason: null, rankings: null, logs: [], logSeq: 0,
    cubePool: 66,
  };
  log('ROUND_START', { round: 1 });
}

function log(type, params) {
  S.logSeq += 1;
  S.logs.push({ seq: S.logSeq, type, params, at: Date.now() });
}
function cur() { return S.players[S.currentSeat]; }
function activeId() { return S.phase === 'GAME_OVER' ? null : cur().id; }
function emptyCells(p) { return HAB_DATA.cellIds.filter((c) => !p.board[c].stack.length && !p.board[c].cube).length; }
function heightAt(p, cell) { return p.board[cell].stack.length; }
function topAt(p, cell) { const s = p.board[cell].stack; return s.length ? s[s.length - 1] : null; }
function nbIds(cid) { return HAB_DATA.nb[cid] || []; }

/* ---------- 引擎：放置合法性（对齐官方规则书 p.3 叠放图 / p.5 定义） ---------- */
// 目标格 stack（自底向上）+ 放置片 → 是否合法叠放。
// 合法组合：空位任意片（单放红合法，但只是红片、不算建筑）；树 = 绿叠在 1–2 枚棕上（棕可叠棕，最高 2 枚）；
// 山 = 灰叠灰（最高 3 层）；建筑 = 红叠在恰好 1 枚红/棕/灰上（恒 2 层、红在顶、其上不可再叠）；蓝/黄不可叠也不可被叠。
function canStackOn(stack, terr) {
  const n = stack.length;
  if (n === 0) return true;                 // 空位恒可
  if (n >= 3) return false;                 // 最高 3 层
  const top = stack[n - 1];
  if (terr === 'terr_red') return n === 1 && (top === 'terr_red' || top === 'terr_brown' || top === 'terr_grey'); // 建筑：1 红 + 1 底
  if (terr === 'terr_green') return top === 'terr_brown' && n <= 2; // 树：绿叠在 1–2 枚棕上
  if (terr === 'terr_grey') return top === 'terr_grey';             // 山：灰叠灰（n≤2 → 最高 3 层）
  if (terr === 'terr_brown') return top === 'terr_brown' && n === 1; // 树干：棕叠棕，最高 2 层
  return false; // 蓝/黄不可叠；绿/蓝/黄上不可再叠；建筑上不可再叠
}
// 建筑判定：红片叠在恰好 1 枚红/棕/灰片上（2 层、红在顶）
function isBuildingStack(stack) {
  return stack.length === 2 && stack[1] === 'terr_red' && (stack[0] === 'terr_red' || stack[0] === 'terr_brown' || stack[0] === 'terr_grey');
}
// 暂放预览：某格上已暂存（尚未确认）的片（自底向上）
function stagedTerrs(p, cellId) {
  const out = [];
  if (p.staged) for (const s of p.staged) if (s.cell === cellId) out.push(s.terr);
  return out;
}
// 有效叠层 = 已固定的 stack + 该格暂放片（自底向上）
function effStack(p, cellId) {
  return p.board[cellId].stack.concat(stagedTerrs(p, cellId));
}

// 最近格（像素坐标 → 格位），用于图案旋转匹配
function nearestCell(x, y) {
  let best = null, bd = 1e9;
  for (const cid of HAB_DATA.cellIds) {
    const c = HAB_DATA.cells[cid];
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bd) { bd = d; best = c; }
  }
  return bd < 3 ? best : null;
}

// 图案匹配：把卡片图案换算成像素偏移，绕锚点 6 个方向旋转后落到版图上。
// 匹配成功返回「动物居住格」的格位 ID（= 旋转后的 anchor 格，带爪印的那格），否则 null。
// 规则：图案每格只要求顶层地形与高度一致；居住格必须是空地（不能已有动物方块，R4 允许其他格与别的栖息地共用）。
function matchHabitat(p, card) {
  const offs = card._px || (card._px = HAB_DATA.habitatPx(card));
  const hi = card.anchor || 0;
  for (const anchorId of HAB_DATA.cellIds) {
    const A = HAB_DATA.cells[anchorId];
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 3 * k, cos = Math.cos(a), sin = Math.sin(a);
      // 居住格随图案一起旋转
      const [hx, hy] = offs[hi];
      const home = nearestCell(A.x + hx * cos - hy * sin, A.y + hx * sin + hy * cos);
      if (!home || p.board[home.id].cube) continue;
      let ok = true;
      for (let i = 0; i < card.habitat.length; i++) {
        const [dx, dy] = offs[i];
        const cell = nearestCell(A.x + dx * cos - dy * sin, A.y + dx * sin + dy * cos);
        if (!cell) { ok = false; break; }
        const stack = effStack(p, cell.id);
        if (!stack.length) { ok = false; break; }
        const h = card.habitat[i];
        if (h.terr === 'red_top') {
          // 建筑：红片叠在恰好 1 枚红/棕/灰片上（2 层、红在顶）；单放 1 枚红不算屋舍
          if (!isBuildingStack(stack)) { ok = false; break; }
        } else if (stack[stack.length - 1] !== h.terr || stack.length !== h.h) { ok = false; break; }
      }
      if (ok) return home.id;
    }
  }
  return null;
}
function cellAt(q, r) {
  if (q < 0 || q >= HAB_DATA.cols.length || r < 0) return null;
  return HAB_DATA.cells['cell_' + HAB_DATA.cols[q] + (r + 1)] || null;
}

/* ---------- 引擎：动作 ---------- */
function actTakeTokens(zoneId) {
  const p = cur();
  if (S.phase !== 'TOKEN_TAKE') return fail('NOT_YOUR_PHASE');
  if (!S.zones[zoneId] || S.zones[zoneId].length !== 3) return fail('BAD_ZONE');
  p.pending = S.zones[zoneId].slice();
  S.zones[zoneId] = [];
  S.phase = 'TOKEN_PLACE';
  log('TOKENS_TAKEN', { player: p.name, zone: zoneId, tokens: p.pending.slice() });
  return true;
}
// 暂放一枚：从暂存区取一枚放到指定格，只进 staged 预览、不改版图（可撤回）
function actStageToken(cellId, terrIdx) {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE') return fail('NOT_YOUR_PHASE');
  if (terrIdx == null || terrIdx < 0 || terrIdx >= p.pending.length) return fail('NO_TOKEN');
  const terr = p.pending[terrIdx];
  const cs = p.board[cellId];
  if (!cs) return fail('BAD_CELL');
  if (cs.cube) return fail('CELL_HAS_CUBE');
  if (!canStackOn(effStack(p, cellId), terr)) return fail('BAD_STACK');
  p.staged.push({ cell: cellId, terr });
  p.pending.splice(terrIdx, 1);
  return true;
}
// 撤回最近一次暂放
function actUnstageLast() {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE' || !p.staged.length) return fail('NO_STAGED');
  const st = p.staged.pop();
  p.pending.push(st.terr);
  return true;
}
// 撤回某格上最上面一枚暂放片（点花园里的暂放格）
function actUnstageAt(cellId) {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE') return fail('NOT_YOUR_PHASE');
  let idx = -1;
  for (let i = p.staged.length - 1; i >= 0; i--) if (p.staged[i].cell === cellId) { idx = i; break; }
  if (idx < 0) return fail('NO_STAGED');
  const st = p.staged.splice(idx, 1)[0];
  p.pending.push(st.terr);
  return true;
}
// 确认放置：3 枚全部暂放后一次性写入版图（固定），随后进入 TURN_END
function actConfirmPlace() {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE') return fail('NOT_YOUR_PHASE');
  if (p.pending.length !== 0 || p.staged.length !== 3) return fail('NOT_ALL_STAGED');
  const sim = {};
  for (const st of p.staged) {
    if (p.board[st.cell].cube) return fail('CELL_HAS_CUBE');
    const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
    if (!canStackOn(base, st.terr)) return fail('BAD_STACK');
    base.push(st.terr);
  }
  for (const st of p.staged) {
    const cs = p.board[st.cell];
    cs.stack.push(st.terr);
    log('TOKEN_PLACED', { player: p.name, cell: st.cell, terr: st.terr, height: cs.stack.length });
  }
  p.staged = [];
  S.phase = 'TURN_END';
  return true;
}
function actTakeCard(cardId) {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE' && S.phase !== 'TURN_END') return fail('NOT_YOUR_PHASE');
  if (p.cardTaken) return fail('CARD_TAKEN_ALREADY');
  if (p.hand.length >= 4) return fail('HAND_FULL');
  const idx = S.market.indexOf(cardId);
  if (idx < 0) return fail('CARD_NOT_ON_MARKET');
  S.market.splice(idx, 1);
  const def = HAB_DATA.cards.find((c) => c.id === cardId);
  S.cubePool -= def.cubes; // 领卡时立即从公共池取方块放上卡
  p.hand.push({ cardId, cubesLeft: def.cubes });
  p.cardTaken = true;
  log('CARD_TAKEN', { player: p.name, card: cardId });
  return true;
}
function actPlaceCube(cardId) {
  const p = cur();
  if (S.phase !== 'TOKEN_PLACE' && S.phase !== 'TURN_END') return fail('NOT_YOUR_PHASE');
  if (p.staged.length) return fail('STAGED_PENDING'); // 有未确认的暂放片时，先确认再放动物
  const hc = p.hand.find((h) => h.cardId === cardId);
  if (!hc || hc.cubesLeft <= 0) return fail('NO_CUBE');
  const def = HAB_DATA.cards.find((c) => c.id === cardId);
  const cell = matchHabitat(p, def);
  if (!cell) return fail('NO_HABITAT');
  p.board[cell].cube = true;
  hc.cubesLeft -= 1;
  p.cubesPlaced += 1;
  log('CUBE_PLACED', { player: p.name, card: cardId, cell });
  if (hc.cubesLeft === 0) {
    p.hand = p.hand.filter((h) => h.cardId !== cardId);
    p.completed.push(cardId);
    log('CARD_COMPLETED', { player: p.name, card: cardId });
  }
  return true;
}
function actEndTurn() {
  const p = cur();
  if (S.phase !== 'TURN_END') return fail('NOT_YOUR_PHASE');
  if (p.pending.length > 0 || p.staged.length > 0) return fail('PENDING_LEFT');
  log('TURN_ENDED', { player: p.name, round: S.round });
  // 补中央区
  for (const z of Object.keys(S.zones)) {
    while (S.zones[z].length < 3) {
      if (!S.bag.length) { S.pendingEndGame = true; S.endReason = 'pouch_empty'; break; }
      S.zones[z].push(S.bag.pop());
    }
    if (S.pendingEndGame) break;
  }
  // 补明卡
  while (S.market.length < 5 && S.deck.length) S.market.push(S.deck.shift());
  // 终局检查
  if (emptyCells(p) <= 2) { S.pendingEndGame = true; S.endReason = S.endReason || 'board_full'; }
  if (S.pendingEndGame) log('ENDGAME_TRIGGERED', { reason: S.endReason });
  // 下一位
  const nextSeat = (S.currentSeat + 1) % S.n;
  const isLastOfRound = nextSeat === S.startingSeat;
  if (S.pendingEndGame && isLastOfRound) { gameOver(); return true; }
  S.currentSeat = nextSeat;
  if (nextSeat === S.startingSeat) S.round += 1;
  cur().cardTaken = false;
  cur().pending = [];
  cur().staged = [];
  S.phase = 'TOKEN_TAKE';
  return true;
}
function fail(code) { if (!SIM) console.warn('illegal:', code); return false; }

/* ---------- 计分 ---------- */
function scorePlayer(p) {
  const detail = { tree: 0, mountain: 0, field: 0, building: 0, water: 0, animal: 0 };
  const cells = HAB_DATA.cellIds;
  // 树 / 山 / 建筑
  let mountainCells = [];
  for (const cid of cells) {
    const st = p.board[cid].stack;
    if (!st.length) continue;
    const top = st[st.length - 1], h = st.length;
    if (top === 'terr_green') detail.tree += HAB_DATA.treeScores[Math.min(h, 3)] || 0;
    if (top === 'terr_grey') { detail.mountain += HAB_DATA.mountainScores[h] || 0; mountainCells.push(cid); }
    if (top === 'terr_red' && isBuildingStack(st)) {
      // 建筑（2 层红顶；单放 1 枚红不算建筑，不计分）。包围色：6 邻顶层颜色集合
      const colors = new Set(['terr_red']);
      for (const nid of nbIds(cid)) {
        if (p.board[nid].stack.length) colors.add(topAt(p, nid));
      }
      if (colors.size >= 3) detail.building += HAB_DATA.buildingScore;
    }
  }
  // 孤山扣分：先按高度加，再对不与其他山相邻的山扣回
  for (const cid of mountainCells) {
    let adj = false;
    for (const nid of nbIds(cid)) {
      if (topAt(p, nid) === 'terr_grey') { adj = true; break; }
    }
    if (!adj) detail.mountain -= HAB_DATA.mountainScores[heightAt(p, cid)] || 0;
  }
  // 田野：黄格连通分量
  const seen = new Set();
  for (const cid of cells) {
    if (seen.has(cid) || topAt(p, cid) !== 'terr_yellow') continue;
    const comp = [];
    const stack = [cid];
    seen.add(cid);
    while (stack.length) {
      const c = stack.pop(); comp.push(c);
      for (const nid of nbIds(c)) {
        if (!seen.has(nid) && topAt(p, nid) === 'terr_yellow') { seen.add(nid); stack.push(nid); }
      }
    }
    if (comp.length >= 2) detail.field += HAB_DATA.fieldScore;
  }
  // 水：最长最短路径链
  const blueCells = cells.filter((c) => topAt(p, c) === 'terr_blue');
  if (blueCells.length >= 2) {
    let best = 0;
    for (const a of blueCells) {
      const dist = { [a]: 1 };
      const q = [a];
      while (q.length) {
        const c = q.shift();
        for (const nid of nbIds(c)) {
          if (topAt(p, nid) === 'terr_blue' && dist[nid] === undefined) {
            dist[nid] = dist[c] + 1; q.push(nid);
          }
        }
      }
      for (const k of Object.keys(dist)) best = Math.max(best, dist[k]);
    }
    if (best >= 2) detail.water += best <= 6 ? HAB_DATA.riverScores[best] : 15 + (best - 6) * 4;
  }
  // 动物卡：手牌 + 已完成，取最顶端未覆盖格分值
  for (const hc of p.hand) {
    const def = HAB_DATA.cards.find((c) => c.id === hc.cardId);
    detail.animal += def.points[hc.cubesLeft] ?? 0;
  }
  for (const cid of p.completed) {
    const def = HAB_DATA.cards.find((c) => c.id === cid);
    detail.animal += def.points[0] ?? 0;
  }
  const total = detail.tree + detail.mountain + detail.field + detail.building + detail.water + detail.animal;
  return { detail, total };
}

function gameOver() {
  S.phase = 'GAME_OVER';
  const ranked = S.players.map((p) => ({ p, s: scorePlayer(p) }));
  ranked.sort((a, b) => b.s.total - a.s.total || b.p.cubesPlaced - a.p.cubesPlaced);
  S.rankings = ranked.map((r, i) => ({
    rank: i + 1, id: r.p.id, name: r.p.name, score: r.s.total,
    detail: r.s.detail, cubes: r.p.cubesPlaced,
  }));
  log('GAME_OVER', {});
}

/* ---------- 不变量检查（自检用） ---------- */
function checkInvariants() {
  const errs = [];
  // 地形守恒
  const count = {};
  for (const t of HAB_DATA.terrIds) count[t] = 0;
  for (const t of S.bag) count[t]++;
  for (const z of Object.keys(S.zones)) for (const t of S.zones[z]) count[t]++;
  for (const p of S.players) {
    for (const t of p.pending) count[t]++;
    for (const st of p.staged || []) count[st.terr]++;
    for (const cid of HAB_DATA.cellIds) for (const t of p.board[cid].stack) count[t]++;
  }
  for (const t of HAB_DATA.terrIds) {
    const expect = HAB_DATA.terrains.find((x) => x.id === t).count;
    if (count[t] !== expect) errs.push(`守恒失败 ${t}: ${count[t]} != ${expect}`);
  }
  // 卡守恒
  const cardCount = S.market.length + S.deck.length + S.players.reduce((s, p) => s + p.hand.length + p.completed.length, 0);
  if (cardCount !== 32) errs.push(`卡守恒失败: ${cardCount} != 32`);
  // 方块守恒：池 + 手牌卡上 + 版图上
  const cubeCount = S.cubePool + S.players.reduce((s, p) => s + p.hand.reduce((a, h) => a + h.cubesLeft, 0) + p.cubesPlaced, 0);
  if (cubeCount !== 66) errs.push(`方块守恒失败: ${cubeCount} != 66`);
  // 叠放合法
  for (const p of S.players) for (const cid of HAB_DATA.cellIds) {
    const st = p.board[cid].stack;
    if (st.length > 3) errs.push(`叠放超限 ${cid}`);
    for (let i = 1; i < st.length; i++) if (!canStackOn(st.slice(0, i), st[i])) errs.push(`非法叠放 ${cid}[${i}]`);
  }
  // 暂存（未暂放 + 暂放）≤3，暂放叠放合法
  for (const p of S.players) {
    if (p.pending.length + (p.staged || []).length > 3) errs.push('暂存超限');
    const sim = {};
    for (const st of p.staged || []) {
      const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
      if (p.board[st.cell].cube) errs.push(`暂放压住动物 ${st.cell}`);
      if (!canStackOn(base, st.terr)) errs.push(`暂放非法叠放 ${st.cell}`);
      base.push(st.terr);
    }
  }
  // 阶段与暂存数量一致
  if (S.phase !== 'GAME_OVER') {
    const cp = cur();
    const left = cp.pending.length + (cp.staged || []).length;
    if (S.phase === 'TOKEN_PLACE' && left !== 3) errs.push('TOKEN_PLACE 暂存数量异常');
    if (S.phase === 'TURN_END' && left !== 0) errs.push('TURN_END 尚有未确认地形');
  }
  // 手牌 ≤4
  for (const p of S.players) if (p.hand.length > 4) errs.push('手牌超限');
  return errs;
}

/* ---------- 托管 bot ---------- */
function botDecide(pid) {
  const p = S.players.find((x) => x.id === pid);
  if (!p) return;
  let guard = 0;
  while (guard++ < 40) {
    if (S.phase === 'GAME_OVER') return;
    const me = cur();
    if (me.id !== p.id) return;
    if (S.phase === 'TOKEN_TAKE') {
      // 评估 5 组：优先含绿/灰/棕（可堆高）的组合
      let bestZone = null, bestScore = -1;
      for (const z of Object.keys(S.zones)) {
        const toks = S.zones[z];
        if (toks.length !== 3) continue;
        let sc = 0;
        for (const t of toks) sc += t === 'terr_green' || t === 'terr_grey' ? 3 : t === 'terr_brown' ? 2 : t === 'terr_red' ? 2.5 : 1;
        if (sc > bestScore) { bestScore = sc; bestZone = z; }
      }
      actTakeTokens(bestZone || Object.keys(S.zones)[0]);
      continue;
    }
    if (S.phase === 'TOKEN_PLACE') {
      // 暂放：优先补栖息地，其次堆高绿/灰/棕；3 枚全部暂放后确认放置
      if (!p.pending.length) { if (!actConfirmPlace()) { fail('BOT_CONFIRM'); return; } continue; }
      const terrIdx = 0;
      const terr = p.pending[terrIdx];
      const targets = placeTargets(p, terr);
      if (!targets.length) { fail('BOT_STUCK_PLACE'); return; }
      let pick = targets[0], pickScore = -1;
      for (const cid of targets) {
        let sc = 0;
        const st = effStack(p, cid);
        if (st.length) sc += 2; // 叠高优先
        p.staged.push({ cell: cid, terr });
        for (const hc of p.hand) {
          const def = HAB_DATA.cards.find((c) => c.id === hc.cardId);
          if (matchHabitat(p, def)) { sc += 10; break; }
        }
        p.staged.pop();
        if (sc > pickScore) { pickScore = sc; pick = cid; }
      }
      if (!actStageToken(pick, terrIdx)) { fail('BOT_STAGE'); return; }
      continue;
    }
    if (S.phase === 'TURN_END') {
      // 可选：拿卡
      if (!p.cardTaken && p.hand.length < 4 && S.market.length) {
        let pickCard = null, pickScore = -1;
        for (const mid of S.market) {
          const def = HAB_DATA.cards.find((c) => c.id === mid);
          let sc = def.cubes * 0.5;
          for (const h of def.habitat) {
            for (const cid of HAB_DATA.cellIds) {
              const st = p.board[cid].stack;
              if (st.length && st[st.length - 1] === (h.terr === 'red_top' ? 'terr_red' : h.terr)) sc += 1;
            }
          }
          if (sc > pickScore) { pickScore = sc; pickCard = mid; }
        }
        if (pickScore >= 2) { actTakeCard(pickCard); continue; }
      }
      // 可选：放方块
      let placed = false;
      for (const hc of p.hand.slice()) {
        if (actPlaceCube(hc.cardId)) { placed = true; break; }
      }
      if (placed) continue;
      actEndTurn();
      return;
    }
    return;
  }
}

function placeTargets(p, terr) {
  const out = [];
  for (const cid of HAB_DATA.cellIds) {
    const cs = p.board[cid];
    if (cs.cube) continue;
    if (canStackOn(effStack(p, cid), terr)) out.push(cid);
  }
  return out;
}

/* ==========================================================================
   渲染
   ========================================================================== */
function freshUi() {
  return { drawer: null, selToken: 0, selCard: null, rivalId: null, zoom: 1, panX: 0, panY: 0, banner: null };
}

function render() {
  if (!S || !UI) return;
  const phone = el('phone');
  if (!phone) return;
  if (S.players && S.players[0]) UI.selToken = Math.max(0, Math.min(UI.selToken || 0, Math.max(0, S.players[0].pending.length - 1)));
  if (UI.rivalId) { phone.innerHTML = rivalView(); return; }
  let html = '';
  html += topbar();
  if (S.phase === 'GAME_OVER') { html += resultHtml(); phone.innerHTML = html; return; }
  html += bannerHtml();
  html += `<div class="tab-body">`;
  html += oppStrip();
  html += marketRow();
  html += boardArea();
  html += handStrip();
  html += zonesRow();
  html += `</div>`;
  html += `<div class="bottom"><div class="logbar" id="logbar">${lastLogHtml()}</div>${actionbar()}</div>`;
  if (UI.drawer === 'card') html += cardSheet();
  if (UI.drawer === 'rules') html += rulesSheet();
  if (UI.drawer === 'log') html += logSheet();
  phone.innerHTML = html;
}

/* ---------- 顶栏：猫头像 + 玩家色点 + 调色盘（暂存）+ 布袋 ---------- */
function topbar() {
  const p = cur();
  const me = S.players[0];
  const ready = S.phase === 'TOKEN_PLACE' && p.pending.length === 0 && p.staged.length === 3;
  const phaseLabel = { TOKEN_TAKE: '拿取一篮地形', TOKEN_PLACE: ready ? '确认放置' : '摆放地形 · 可撤回', TURN_END: '可选行动 / 结束回合', GAME_OVER: '结算' }[S.phase] || '';
  const dots = S.players.map((pl, i) => `<i class="tb-dot ${pl.id === p.id ? 'on' : ''}" style="--c:${PCOLORS[i % 4]}"></i>`).join('');
  const total = me.pending.length + me.staged.length;
  const pend = total
    ? me.pending.map((t, i) => `<button class="tb-tok-btn ${UI.selToken === i ? 'sel' : ''}" onclick="Proto.selToken(${i})" aria-label="选择${terrShort(t)}">${Art.terrIcon(t)}</button>`).join('')
      + me.staged.map((st) => `<span class="tb-tok-staged" title="已暂放（点花园里的暂放格可撤回）">${Art.terrIcon(st.terr)}</span>`).join('')
      + '<i class="tb-empty"></i>'.repeat(Math.max(0, 3 - total))
    : '<i class="tb-empty"></i>'.repeat(3);
  const paletteCls = total ? (p.id === me.id && S.phase === 'TOKEN_PLACE' ? (ready ? 'has ready' : 'has active') : 'has') : '';
  const turnText = p.id === me.id ? '轮到你' : esc(p.name) + ' 行动中';
  return `<div class="topbar">
    <div class="tb-avatar"><img src="assets/top/avatar-cat.png" alt=""></div>
    <div class="tb-dots">${dots}</div>
    <div class="tb-palette ${paletteCls}" title="暂存区（点选要摆的地形）">${pend}</div>
    <div class="tb-bag" title="布袋余量"><img src="assets/top/pouch.png" alt=""><b>${S.bag.length}</b></div>
  </div>
  <div class="statusline">
    <span class="tb-round">${Art.icon('clock')}第 ${S.round} 轮 · ${esc(phaseLabel)}</span>
    <span class="tb-turn ${p.isBot ? 'bot' : ''}">${p.isBot ? Art.icon('robot') : Art.icon('paw')}${turnText}</span>
  </div>`;
}
function bannerHtml() {
  if (!UI.banner) return '';
  return `<div class="banner">${esc(UI.banner)}</div>`;
}

/* ---------- 花园（主画面只保留花园；暂存区在顶栏点选） ---------- */
function boardArea() {
  const me = S.players[0];
  return `<div class="board-wrap"><div class="board-scroll" id="board-scroll" style="transform:scale(${UI.zoom}) translate(${UI.panX}px,${UI.panY}px)">${boardSvg(me)}</div>
    <div class="board-tools">
      <button class="tool-btn" onclick="Proto.zoomStep(-1)" aria-label="缩小">${Art.icon('minus')}</button>
      <button class="tool-btn" onclick="Proto.zoomStep(1)" aria-label="放大">${Art.icon('plus')}</button>
      <button class="tool-btn wide" onclick="Proto.zoomReset()">复位</button>
    </div></div>`;
}
function zonesRow() {
  const me = S.players[0];
  const canTake = S.phase === 'TOKEN_TAKE' && cur().id === me.id;
  let html = `<div class="zones-row">`;
  Object.keys(S.zones).forEach((z, i) => {
    const toks = S.zones[z];
    const ok = canTake && toks.length === 3;
    html += `<button class="zone-card ${ZONE_TINT[i % ZONE_TINT.length]} ${ok ? 'can' : ''}" ${ok ? `onclick="Proto.takeZone('${z}')"` : 'disabled'} aria-label="第 ${i + 1} 篮：${toks.map(terrShort).join('、')}">`
      + `<span class="zone-tri">` + (toks.length ? toks.map((t) => `<img class="zone-chip" src="assets/badges/${t}.png" alt="">`).join('') : '<i class="zone-empty"></i>'.repeat(3)) + `</span>`
      + `</button>`;
  });
  html += `</div>`;
  return html;
}
function terrShort(t) { return HAB_DATA.terrains.find((x) => x.id === t).short; }

/* ---------- 蜂窝版图 SVG（尖顶六边形，严格正六边形铺满） ---------- */
function hexPoints(cx, cy, R) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (-90 + 60 * i);
    pts.push((cx + R * Math.cos(a)).toFixed(2) + ',' + (cy + R * Math.sin(a)).toFixed(2));
  }
  return pts.join(' ');
}
function boardSvg(me, o) {
  o = o || {};
  const mini = !!o.mini;
  const R = HAB_DATA.cellPx.size, W = Math.sqrt(3) * R, H = 2 * R;
  const bw = HAB_DATA.board.w, bh = HAB_DATA.board.h;
  // 地形贴图 282×324 对应外接圆半径 162；按 R 等比缩放，六边形边缘严丝合缝
  const tileW = W * 1.006, tileH = H * 1.006;
  const myPlace = !mini && !o.readonly && S.phase === 'TOKEN_PLACE' && cur().id === me.id;
  let body = '';
  for (const cid of HAB_DATA.cellIds) {
    const c = HAB_DATA.cells[cid], cs = me.board[cid];
    const pts = hexPoints(c.x, c.y, R);
    const committed = cs.stack;
    const staged = (mini || o.readonly) ? [] : stagedTerrs(me, cid);
    const stack = committed.concat(staged);
    const hasStaged = staged.length > 0;
    let base = '';
    if (!stack.length) {
      base += `<polygon points="${pts}" fill="#FDF8EE" stroke="#DCC2A4" stroke-width="1.8" stroke-dasharray="6 4.6" stroke-linecap="round"/>`;
    } else {
      // 叠层底影：层数越高，下层露出的纸边越多
      for (let li = 0; li < stack.length - 1; li++) {
        const oy = (stack.length - 1 - li) * 4.5;
        base += `<polygon points="${hexPoints(c.x, c.y + oy, R)}" fill="#F6E8D2" stroke="#D2B48C" stroke-width="1.6"/>`;
      }
      const top = stack[stack.length - 1];
      base += `<image href="${HEX_URL}${top}.png" x="${(c.x - tileW / 2).toFixed(2)}" y="${(c.y - tileH / 2).toFixed(2)}" width="${tileW.toFixed(2)}" height="${tileH.toFixed(2)}" preserveAspectRatio="none" pointer-events="none"/>`;
      if (hasStaged) {
        // 暂放预览：橙色虚线框 + 左上角撤回徽章（尚未固定，点此格撤回）
        base += `<polygon points="${pts}" fill="#FFEFC2" fill-opacity=".2" stroke="#E08A3C" stroke-width="2.6" stroke-dasharray="6 4" stroke-linejoin="round" pointer-events="none"/>`;
      }
    }
    let over = '';
    if (!mini && !o.readonly) {
      if (hasStaged) {
        // 暂放格：选中的片能叠上去 → 绿格高亮继续叠；否则点格 = 撤回该格最上面一枚
        const terr = (myPlace && me.pending.length) ? me.pending[UI.selToken] : null;
        const canStack = myPlace && terr && !cs.cube && canStackOn(effStack(me, cid), terr);
        if (canStack) over += `<polygon points="${pts}" fill="#8FCB84" fill-opacity=".42" stroke="#5FA65A" stroke-width="2.6" stroke-linejoin="round" class="hl" onclick="Proto.placeToken('${cid}')"/>`;
        else over += `<polygon points="${pts}" fill="transparent" class="staged-hit" onclick="Proto.placeToken('${cid}')"/>`;
      } else if (myPlace && me.pending.length && !cs.cube) {
        const terr = me.pending[UI.selToken];
        if (canStackOn(effStack(me, cid), terr)) over += `<polygon points="${pts}" fill="#8FCB84" fill-opacity=".42" stroke="#5FA65A" stroke-width="2.6" stroke-linejoin="round" class="hl" onclick="Proto.placeToken('${cid}')"/>`;
        else over += `<polygon points="${pts}" fill="transparent" onclick="Proto.placeToken('${cid}')"/>`;
      } else {
        over += `<polygon points="${pts}" fill="transparent" onclick="Proto.cellInfo('${cid}')"/>`;
      }
    }
    if (hasStaged) {
      // 左上角橙色撤回徽章（点它必撤回；点格子本身在不能叠时也会撤回）
      const ux = c.x - W * 0.3, uy = c.y - R * 0.6;
      over += `<circle cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="14" fill="transparent" class="undo-badge" onclick="Proto.unstageAt('${cid}')"/>`;
      over += `<circle cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="9.2" fill="#E08A3C" stroke="#FFFDF8" stroke-width="1.6" pointer-events="none"/>`;
      over += `<path d="M ${(ux + 3.2).toFixed(1)} ${(uy - 2.2).toFixed(1)} L ${(ux - 2.6).toFixed(1)} ${(uy - 2.2).toFixed(1)} M ${(ux - 0.4).toFixed(1)} ${(uy - 4.4).toFixed(1)} L ${(ux - 2.8).toFixed(1)} ${(uy - 2.2).toFixed(1)} L ${(ux - 0.4).toFixed(1)} ${(uy).toFixed(1)}" fill="none" stroke="#FFFDF8" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`;
    }
    if (stack.length > 1) {
      const bx = c.x + W * 0.3, by = c.y - R * 0.6;
      over += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="9.2" fill="#FFFDF8" stroke="${hasStaged ? '#E08A3C' : '#D9BF9F'}" stroke-width="1.4" pointer-events="none"/>`;
      over += `<text x="${bx.toFixed(1)}" y="${(by + 0.4).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="800" fill="${hasStaged ? '#B4652A' : '#A06A45'}" pointer-events="none">${stack.length}</text>`;
    }
    if (cs.cube) {
      over += `<circle cx="${c.x}" cy="${c.y}" r="${mini ? 9 : 13.5}" fill="#FFFDF8" fill-opacity=".85" stroke="#E9C9BC" stroke-width="1.2" pointer-events="none"/>`;
      over += `<image href="${PAW_URL}paw_pink-cutout.png" x="${(c.x - (mini ? 7.5 : 11)).toFixed(1)}" y="${(c.y - (mini ? 8 : 11.5)).toFixed(1)}" width="${mini ? 15 : 22}" height="${mini ? 16 : 23}" pointer-events="none"/>`;
    }
    body += `<g>${base}${over}</g>`;
  }
  return `<svg viewBox="0 0 ${bw.toFixed(1)} ${bh.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" class="board-svg" aria-label="花园版图">${body}</svg>`;
}

/* ---------- 动物卡 · 居住条件 ---------- */
function pawDots(total, filled) {
  let s = '<span class="paw-dots">';
  for (let i = 0; i < total; i++) s += `<img class="paw-dot ${i < filled ? 'on' : 'off'}" src="assets/paws/paw_pink-cutout.png" alt="">`;
  s += '</span>';
  return s;
}
function terrLabel(t) {
  if (t === 'red_top') return '屋舍(顶层)';
  return HAB_DATA.terrains.find((x) => x.id === t).label;
}
function habitatParts(def) {
  const m = new Map();
  for (const h of def.habitat) {
    const key = h.terr + '@' + h.h;
    if (!m.has(key)) m.set(key, { terr: h.terr, h: h.h, n: 0 });
    m.get(key).n += 1;
  }
  return Array.from(m.values());
}
function habitatText(def) {
  return habitatParts(def).map((x) => `${terrLabel(x.terr)} ${x.h}层${x.n > 1 ? ' ×' + x.n : ''}`).join(' + ') + `；动物住${homeLabel(def)}那格`;
}
function homeIdx(def) { return def.anchor || 0; }
function homeLabel(def) { const h = def.habitat[homeIdx(def)]; return `${terrLabel(h.terr)} ${h.h}层`; }
/* 居住条件图案：按卡面 habitat 偏移画迷你尖顶六边形，每格用水彩地形贴图 + 描边 + 叠层高度角标（h>1 才标数字） */
function habitatGlyph(def, big) {
  const R = big ? 22 : 11.5;
  const W = Math.sqrt(3) * R, H = 2 * R;
  const s = R / HAB_DATA.cellPx.size;
  const offs = def._px || (def._px = HAB_DATA.habitatPx(def));
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [dx, dy] of offs) {
    minX = Math.min(minX, dx * s); maxX = Math.max(maxX, dx * s);
    minY = Math.min(minY, dy * s); maxY = Math.max(maxY, dy * s);
  }
  const pad = 3;
  const bw = maxX - minX + W + pad * 2, bh = maxY - minY + H + pad * 2;
  const tw = W * 1.02, th = H * 1.02;
  const br = big ? 9.5 : 6.4;    // 高度角标半径
  const hi = def.anchor || 0;    // 动物居住格（habitat 下标）
  let body = '';
  def.habitat.forEach((h, i) => {
    const cx = pad + W / 2 + (offs[i][0] * s - minX);
    const cy = pad + R + (offs[i][1] * s - minY);
    const terr = h.terr === 'red_top' ? 'terr_red' : h.terr;
    const meta = HAB_DATA.terrains.find((t) => t.id === terr);
    const isHome = i === hi;
    body += `<image href="${HEX_URL}${terr}.png" x="${(cx - tw / 2).toFixed(2)}" y="${(cy - th / 2).toFixed(2)}" width="${tw.toFixed(2)}" height="${th.toFixed(2)}" preserveAspectRatio="none"/>`;
    if (isHome && !big) body += `<polygon points="${hexPoints(cx, cy, R * 0.98)}" fill="none" stroke="#FFFDF8" stroke-width="3.6" stroke-linejoin="round"/>`;
    body += `<polygon points="${hexPoints(cx, cy, R * 0.96)}" fill="none" stroke="${isHome ? '#D97E92' : meta.color}" stroke-width="${big ? (isHome ? 3 : 2.4) : (isHome ? 2.2 : 1.4)}" stroke-linejoin="round"/>`;
    if (h.h > 1) {
      const bx = cx + W * 0.30, by = cy - R * 0.58;
      body += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br}" fill="#FFFDF8" stroke="${meta.color}" stroke-width="${big ? 1.8 : 1.3}"/>`;
      body += `<text x="${bx.toFixed(1)}" y="${(by + (big ? 0.5 : 0.4)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${big ? 12 : 8.6}" font-weight="800" fill="#6B5545">${h.h}</text>`;
    }
    if (isHome) {
      // 居住格：白底爪印（与版图上的动物方块同一图标）——动物就住在这一格
      if (big) {
        const py = cy + R * 0.38, pr = 10.5, ps = 16;
        body += `<circle cx="${cx.toFixed(1)}" cy="${py.toFixed(1)}" r="${pr}" fill="#FFFDF8" stroke="#E9A9B4" stroke-width="1.8"/>`;
        body += `<image href="${PAW_URL}paw_pink-cutout.png" x="${(cx - ps / 2).toFixed(1)}" y="${(py - ps * 0.54).toFixed(1)}" width="${ps}" height="${(ps * 1.036).toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;
      } else {
        // 迷你图案：爪印缩小放右下角，尽量不遮住地形贴图
        const bx = cx + W * 0.34, by = cy + R * 0.52, br2 = 5.4, ps = 9;
        body += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br2}" fill="#FFFDF8" stroke="#D97E92" stroke-width="1.2"/>`;
        body += `<image href="${PAW_URL}paw_pink-cutout.png" x="${(bx - ps / 2).toFixed(1)}" y="${(by - ps * 0.54).toFixed(1)}" width="${ps}" height="${(ps * 1.036).toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;
      }
    }
  });
  return `<svg class="hab-svg" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" viewBox="0 0 ${bw.toFixed(1)} ${bh.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

/* ---------- 花园上方：可领养的动物卡（每张带居住条件图案） ---------- */
function marketRow() {
  const me = S.players[0];
  const canTake = (S.phase === 'TOKEN_PLACE' || S.phase === 'TURN_END') && cur().id === me.id && !me.cardTaken && me.hand.length < 4;
  let html = `<div class="market-row">`;
  for (const mid of S.market) {
    const def = HAB_DATA.cards.find((c) => c.id === mid);
    html += `<button class="animal-card hint-${def.colorHint} ${canTake ? 'can-take' : ''}" onclick="Proto.openCard('${mid}')" aria-label="动物卡：${habitatText(def)}">
      <span class="ac-art">${Art.cardArt(def.colorHint, '', mid)}</span>
      <span class="ac-pts">${def.points[0]}分</span>
      ${canTake ? `<span class="ac-take">可领</span>` : ''}
      <span class="ac-hab">${habitatGlyph(def)}</span>
      ${pawDots(def.cubes, def.cubes)}
    </button>`;
  }
  html += `</div>`;
  return html;
}

/* ---------- 待客栏（我的动物卡：已领取 + 已完成） ---------- */
function handStrip() {
  const me = S.players[0];
  let html = `<div class="hand-strip">`;
  html += `<span class="hs-label">待客栏<b>${me.hand.length}/4</b></span>`;
  if (!me.hand.length) html += `<span class="hs-empty">领取的动物卡会放在这里</span>`;
  for (const hc of me.hand) {
    const def = HAB_DATA.cards.find((c) => c.id === hc.cardId);
    html += `<button class="hs-card hint-${def.colorHint}" onclick="Proto.openCard('${hc.cardId}')" aria-label="待客卡：${habitatText(def)}">
      <span class="ac-art">${Art.cardArt(def.colorHint, '', hc.cardId)}</span>
      ${pawDots(def.cubes, hc.cubesLeft)}
    </button>`;
  }
  if (me.completed.length) {
    html += `<span class="hs-label done">已完成<b>${me.completed.length}</b></span>`;
    for (const cid of me.completed) {
      const def = HAB_DATA.cards.find((c) => c.id === cid);
      html += `<button class="hs-card done" onclick="Proto.openCard('${cid}')" aria-label="已完成动物卡">
        <span class="ac-art">${Art.cardArt(def.colorHint, '', cid)}</span>
        <span class="hs-donepts">${def.points[0]}分</span>
      </button>`;
    }
  }
  html += `</div>`;
  return html;
}

/* ---------- 对手条（同璀璨宝石：横排小卡，点开进入他的花园） ---------- */
function oppStrip() {
  const me = S.players[0];
  const actingId = cur().id;
  let html = `<div class="opp-strip">`;
  S.players.forEach((p, i) => {
    if (p.id === me.id) return;
    const sc = scorePlayer(p).total;
    html += `<button class="opp-card ${actingId === p.id ? 'acting' : ''}" onclick="Proto.openRival('${p.id}')" aria-label="进入${esc(p.name)}的花园">
      <span class="opp-av" style="background:${PCOLORS[i % 4]}">${p.isBot ? Art.icon('robot') : Art.icon('paw')}</span>
      <span class="opp-main">
        <span class="opp-name">${esc(p.name)}</span>
        <span class="opp-stats"><b title="已放动物">${Art.icon('paw')}${p.cubesPlaced}</b><em class="score" title="当前得分">${Art.icon('star')}${sc}</em></span>
      </span>
    </button>`;
  });
  html += `</div>`;
  return html;
}

/* ---------- 对手花园（整页查看：版图 + 计分 + 待客栏 + 已完成） ---------- */
function rivalView() {
  const p = S.players.find((x) => x.id === UI.rivalId);
  if (!p) return '';
  const idx = S.players.indexOf(p);
  const sc = scorePlayer(p);
  const d = sc.detail;
  const handHtml = p.hand.length
    ? p.hand.map((hc) => {
        const def = HAB_DATA.cards.find((c) => c.id === hc.cardId);
        return `<span class="hs-card static hint-${def.colorHint}"><span class="ac-art">${Art.cardArt(def.colorHint, '', hc.cardId)}</span>${pawDots(def.cubes, hc.cubesLeft)}</span>`;
      }).join('')
    : `<span class="hand-empty">待客栏是空的</span>`;
  const doneHtml = p.completed.length
    ? p.completed.map((cid) => {
        const def = HAB_DATA.cards.find((c) => c.id === cid);
        return `<span class="hs-card static done"><span class="ac-art">${Art.cardArt(def.colorHint, '', cid)}</span><span class="hs-donepts">${def.points[0]}分</span></span>`;
      }).join('')
    : `<span class="hand-empty">还没有完成动物卡</span>`;
  const scoreChips = [['树', d.tree], ['山', d.mountain], ['田', d.field], ['屋', d.building], ['水', d.water], ['动物', d.animal]]
    .map(([k, v]) => `<span class="rv-sc"><i>${k}</i><b>${v}</b></span>`).join('');
  return `<div class="rival-view">
    <div class="rv-head">
      <button class="rv-back" onclick="Proto.closeRival()" aria-label="返回我的花园">${Art.icon('back')}</button>
      <span class="opp-av lg" style="background:${PCOLORS[idx % 4]}">${p.isBot ? Art.icon('robot') : Art.icon('paw')}</span>
      <div class="rv-who">
        <b>${esc(p.name)} 的花园</b>
        <small>${p.isBot ? '托管中 · ' : ''}第 ${S.round} 轮 · 已放动物 ${p.cubesPlaced}</small>
      </div>
      <span class="rv-total">${Art.icon('star')}${sc.total}</span>
    </div>
    <div class="rv-body">
      <div class="rv-board">${boardSvg(p, { readonly: true })}</div>
      <div class="rv-score">${scoreChips}</div>
      <div class="section-label">待客栏（${p.hand.length}/4）</div>
      <div class="rv-cards">${handHtml}</div>
      <div class="section-label">已完成动物卡（${p.completed.length}）</div>
      <div class="rv-cards">${doneHtml}</div>
    </div>
    <div class="rv-foot"><button class="primary wide" onclick="Proto.closeRival()">返回我的花园</button></div>
  </div>`;
}

/* ---------- 底部行动条：规则（骰子） / 主按钮（爪印） / 记录（放大镜） ---------- */
function actionbar() {
  const me = S.players[0];
  const myTurn = cur().id === me.id;
  let main;
  if (!myTurn) main = `<div class="ab-main wait"><span>${esc(cur().name)} 行动中…</span></div>`;
  else if (S.phase === 'TOKEN_TAKE') main = `<div class="ab-main wait">${Art.icon('paw', 'ab-paw')}<span>点下方一篮拿取</span></div>`;
  else if (S.phase === 'TOKEN_PLACE') {
    if (me.pending.length === 0) {
      main = `<div class="ab-split">
        <button class="ab-undo" onclick="Proto.undoStage()" aria-label="撤回最近一枚暂放">${Art.icon('back', 'ab-undo-ic')}<span>撤回</span></button>
        <button class="ab-main go confirm" onclick="Proto.confirmPlace()">${Art.icon('check', 'ab-paw')}<span>确认放置</span></button>
      </div>`;
    } else if (me.staged.length) {
      main = `<div class="ab-split">
        <button class="ab-undo" onclick="Proto.undoStage()" aria-label="撤回最近一枚暂放">${Art.icon('back', 'ab-undo-ic')}<span>撤回</span></button>
        <div class="ab-main wait"><span>还剩 ${me.pending.length} 枚 · 点绿格暂放</span></div>
      </div>`;
    } else {
      main = `<div class="ab-main wait">${Art.icon('paw', 'ab-paw')}<span>选顶部一枚 · 点绿格暂放（可撤回）</span></div>`;
    }
  }
  else main = `<button class="ab-main go" onclick="Proto.endTurn()">${Art.icon('paw', 'ab-paw')}<span>结束回合</span></button>`;
  return `<div class="actionbar">
    <button class="ab-side dice" onclick="Proto.openRules()" aria-label="玩法速览" title="玩法速览">${Art.icon('dice')}</button>
    ${main}
    <button class="ab-side search" onclick="Proto.openLog()" aria-label="对局记录" title="对局记录">${Art.icon('search')}</button>
  </div>`;
}

/* ---------- 抽屉 / 弹层 ---------- */
function cardSheet() {
  const mid = UI.selCard;
  const def = HAB_DATA.cards.find((c) => c.id === mid);
  if (!def) return '';
  const me = S.players[0];
  const inHand = me.hand.find((h) => h.cardId === mid);
  const done = me.completed.includes(mid);
  const canTake = (S.phase === 'TOKEN_PLACE' || S.phase === 'TURN_END') && cur().id === me.id && !me.cardTaken && me.hand.length < 4 && S.market.includes(mid);
  const myTurn = cur().id === me.id;
  const canCube = inHand && inHand.cubesLeft > 0 && myTurn && me.staged.length === 0;
  const waitConfirm = inHand && inHand.cubesLeft > 0 && myTurn && me.staged.length > 0;
  const parts = habitatParts(def);
  const hasRedTop = def.habitat.some((h) => h.terr === 'red_top');
  const home = def.habitat[homeIdx(def)];
  const homeTerr = home.terr === 'red_top' ? 'terr_red' : home.terr;
  const pawState = inHand ? inHand.cubesLeft : (done ? 0 : def.cubes);
  const pawNote = inHand ? `还差 ${inHand.cubesLeft} 只` : done ? '已满员' : `${def.cubes} 只`;
  return `<div class="sheet-mask" onclick="Proto.closeDrawer()"></div>
  <div class="sheet">
    <div class="sheet-head"><b>动物卡 · 居住条件</b><button class="sheet-x" onclick="Proto.closeDrawer()">${Art.icon('close')}</button></div>
    <div class="sheet-art">${Art.cardArt(def.colorHint, '', def.id)}</div>
    <div class="hab-box">
      <div class="hab-big">${habitatGlyph(def, true)}</div>
      <div class="hab-info">
        <div class="hab-title">需要拼出 <b>${def.habitat.length}</b> 格相邻图案</div>
        <div class="hab-chips">${parts.map((x) => `<span class="hab-chip">${Art.terrIcon(x.terr === 'red_top' ? 'terr_red' : x.terr)}<b>${terrLabel(x.terr)}</b> ${x.h}层${x.n > 1 ? ' ×' + x.n : ''}</span>`).join('')}</div>
        <div class="hab-home">${Art.pawIcon('paw_pink')}<span>动物住在<b>爪印格</b>：${terrLabel(home.terr)} ${home.h}层${def.habitat.length > 1 ? '（图中带爪印的那格）' : ''}</span></div>
        <div class="hab-note">${hasRedTop ? '屋舍 = 红片叠在 1 枚红/棕/灰片上（恰好 2 层、红在顶）；' : ''}图案可旋转 6 个方向（不可翻面），爪印格随图案一起转；每格叠层高度须与角标一致。</div>
      </div>
    </div>
    <div class="sheet-rows">
      <div class="sr"><span>动物住在哪格</span><b class="sr-home">${Art.terrIcon(homeTerr)}${homeLabel(def)}（爪印格）</b></div>
      <div class="sr"><span>需要动物方块</span><b class="sr-paws">${pawDots(def.cubes, pawState)}<em>${pawNote}</em></b></div>
      <div class="sr"><span>分值（未放 → 全满）</span><b>${def.points.join(' / ')} 绒球</b></div>
    </div>
    ${canTake ? `<button class="primary wide" onclick="Proto.takeCard('${mid}')">领取这张卡</button>` : ''}
    ${canCube ? `<button class="primary wide" onclick="Proto.tryCube('${mid}')">尝试放动物（找栖息地）</button>` : ''}
    ${waitConfirm ? `<div class="primary wide disabled">先确认放置地形，再放动物</div>` : ''}
  </div>`;
}
function rulesSheet() {
  return `<div class="sheet-mask" onclick="Proto.closeDrawer()"></div>
  <div class="sheet tall">
    <div class="sheet-head"><b>玩法速览 · 喵喵林间</b><button class="sheet-x" onclick="Proto.closeDrawer()">${Art.icon('close')}</button></div>
    <div class="rules-body">
      <p>1. 每回合必做：从下方 5 篮中取一篮（恰好 3 枚），把 3 枚依次<b>暂放</b>到花园格上（可随时撤回重摆）；3 枚都放好后点「确认放置」才固定。可放空位，或叠放成：树（绿叠在 1–2 枚棕上，棕可叠棕至 2 层）、山（灰叠灰至 3 层）、屋舍（红叠在恰好 1 枚红/棕/灰上，2 层、红在顶；单放 1 枚红只是红片、不算屋舍）。水与草甸不可叠。</p>
      <p>2. 可选：每回合领 1 张动物卡（待客栏上限 4 张）；确认放置后可把动物放上已拼出的栖息地。卡面图案带爪印的那一格就是<b>动物居住格</b>——图案拼成后动物方块落在那一格（图案可旋转 6 向、爪印格随之旋转；树/山高度须与卡示一致，屋舍须为 2 层红顶建筑；居住格不能已有动物，其余格可与别的栖息地共用）。</p>
      <p>3. 动物放上后不撤回；一枚地形可同属多个栖息地；地形确认放置后不可再挪动。</p>
      <p>4. 结算：树/山高 1/2/3 = 1/3/7 分（孤山 0 分）；每片 ≥2 连草甸 5 分；屋舍被 ≥3 种顶层色包围每座 5 分（单放红片不计）；最长河 2/3/4/5/6 = 2/5/8/11/15（之后每枚 +4）；每张动物卡按最顶端空格计分。</p>
      <p>5. 终局：布袋空或有人花园剩 ≤2 空格，本轮走完结算。</p>
    </div>
  </div>`;
}
function logSheet() {
  return `<div class="sheet-mask" onclick="Proto.closeDrawer()"></div>
  <div class="sheet tall">
    <div class="sheet-head"><b>对局记录</b><button class="sheet-x" onclick="Proto.closeDrawer()">${Art.icon('close')}</button></div>
    <div class="log-list">${S.logs.slice(-40).reverse().map(logLine).join('')}</div>
  </div>`;
}
function logLine(l) {
  const map = {
    ROUND_START: (p) => `—— 第 ${p.round} 轮 ——`,
    TOKENS_TAKEN: (p) => `${p.player} 取走了一篮（${p.tokens.map(terrShort).join('·')}）`,
    TOKEN_PLACED: (p) => `${p.player} 摆放了${terrShort(p.terr)}`,
    CARD_TAKEN: (p) => `${p.player} 领取了 ${p.card}`,
    CUBE_PLACED: (p) => `${p.player} 的动物住进了 ${p.card} 的小窝`,
    CARD_COMPLETED: (p) => `${p.player} 的 ${p.card} 满员啦`,
    TURN_ENDED: (p) => `${p.player} 结束回合`,
    ENDGAME_TRIGGERED: (p) => `终局触发（${p.reason === 'pouch_empty' ? '布袋空' : '花园将满'}）`,
    GAME_OVER: () => `—— 结算 ——`,
  };
  return `<div class="log-line">${(map[l.type] || (() => l.type))(l.params || {})}</div>`;
}
function lastLogHtml() {
  const l = S.logs[S.logs.length - 1];
  return l ? logLine(l) : '';
}
function resultHtml() {
  const rows = S.rankings.map((r) => `
    <div class="res-row ${r.rank === 1 ? 'win' : ''}">
      <span class="res-rank">${r.rank === 1 ? Art.icon('crown') : '#' + r.rank}</span>
      <span class="res-name">${esc(r.name)}</span>
      <span class="res-score">${r.score} 绒球</span>
      <span class="res-detail">树${r.detail.tree} 山${r.detail.mountain} 田${r.detail.field} 屋${r.detail.building} 水${r.detail.water} 动物${r.detail.animal}</span>
    </div>`).join('');
  return `<div class="result">
    <div class="res-title">打烊啦！</div>
    <div class="res-sub">喵喵林间 · ${S.n} 人局 · ${S.round} 轮</div>
    ${rows}
    <div class="res-actions">
      <button class="primary" onclick="Proto.newGame(${S.n})">再来一局</button>
    </div>
  </div>`;
}

/* ---------- Proto 交互入口 ---------- */
const Proto = {
  newGame(n) {
    SIM = false; clearTimeout(botTimer);
    UI = freshUi();
    setup(n || 3);
    render();
    scheduleBot();
  },
  selToken(i) {
    const me = S.players[0];
    if (i >= 0 && i < me.pending.length) { UI.selToken = i; render(); }
  },
  takeZone(z) { if (actTakeTokens(z)) { UI.banner = null; UI.selToken = 0; render(); scheduleBot(); } },
  placeToken(cid) {
    const me = S.players[0];
    if (cur().id !== me.id || S.phase !== 'TOKEN_PLACE') return;
    // 暂放格：选中片能叠上去就继续叠（同回合堆树/山/屋舍）；否则点格 = 撤回该格最上面一枚
    if (stagedTerrs(me, cid).length) {
      const terr = me.pending[UI.selToken];
      const legal = terr && !me.board[cid].cube && canStackOn(effStack(me, cid), terr);
      if (legal && actStageToken(cid, UI.selToken)) { UI.selToken = 0; UI.banner = null; render(); return; }
      if (actUnstageAt(cid)) { UI.selToken = 0; UI.banner = null; render(); }
      return;
    }
    if (actStageToken(cid, UI.selToken)) {
      UI.selToken = 0; UI.banner = null; render();
    } else {
      UI.banner = '这里不能放哦（检查叠放规则）'; render();
      setTimeout(() => { if (UI.banner) { UI.banner = null; render(); } }, 1600);
    }
  },
  undoStage() {
    const me = S.players[0];
    if (cur().id === me.id && actUnstageLast()) { UI.selToken = 0; UI.banner = null; render(); }
  },
  unstageAt(cid) {
    const me = S.players[0];
    if (cur().id === me.id && actUnstageAt(cid)) { UI.selToken = 0; UI.banner = null; render(); }
  },
  confirmPlace() {
    const me = S.players[0];
    if (cur().id !== me.id || S.phase !== 'TOKEN_PLACE') return;
    if (actConfirmPlace()) {
      UI.selToken = 0; UI.banner = null;
      tryAutoCube(me); // 固定后才尝试自动放动物
      render(); scheduleBot();
    }
  },
  cellInfo() { /* 空位信息，暂无操作 */ },
  openCard(mid) { UI.selCard = mid; UI.drawer = 'card'; render(); },
  takeCard(mid) { if (actTakeCard(mid)) { UI.drawer = null; render(); scheduleBot(); } },
  tryCube(mid) {
    const me = S.players[0];
    if (me.staged.length) {
      UI.drawer = null; UI.banner = '先确认放置地形，再放动物'; render();
      setTimeout(() => { if (UI.banner) { UI.banner = null; render(); } }, 1800);
      return;
    }
    if (actPlaceCube(mid)) { UI.drawer = null; render(); scheduleBot(); }
    else { UI.drawer = null; UI.banner = '栖息地还没拼好，继续摆放地形吧'; render(); setTimeout(() => { UI.banner = null; render(); }, 1800); }
  },
  openRival(pid) { UI.rivalId = pid; UI.drawer = null; render(); },
  closeRival() { UI.rivalId = null; render(); },
  endTurn() { if (actEndTurn()) { UI.selToken = 0; render(); scheduleBot(); } },
  closeDrawer() { UI.drawer = null; render(); },
  openRules() { UI.drawer = 'rules'; render(); },
  closeRules() { UI.drawer = null; render(); },
  openLog() { UI.drawer = 'log'; render(); },
  zoomStep(d) { UI.zoom = Math.min(2.4, Math.max(1, UI.zoom + d * 0.15)); render(); },
  zoomReset() { UI.zoom = 1; UI.panX = 0; UI.panY = 0; render(); },
  /* 自检：n 人全托管跑一局 */
  simulate(n) {
    SIM = true;
    const errs0 = errLog; errLog = [];
    setup(n || 3, 'sim-' + (n || 3) + '-' + Math.floor(Math.random() * 1e9));
    S.players.forEach((p) => (p.isBot = true));
    let actions = 0;
    try {
      while (S.phase !== 'GAME_OVER' && actions < 20000 && S.round <= 120) {
        const pid = activeId();
        if (!pid) { errLog.push('no active player'); break; }
        botDecide(pid);
        actions++;
        if (actions % 50 === 0) {
          const inv = checkInvariants();
          if (inv.length) { errLog.push(...inv.slice(0, 3)); break; }
        }
      }
    } catch (e) { errLog.push('exception: ' + e.message); }
    const inv = checkInvariants();
    const res = {
      n: n || 3, phase: S.phase, round: S.round, actions,
      over: S.phase === 'GAME_OVER',
      invariantErrors: inv,
      consoleErrors: errLog.slice(),
      scores: (S.rankings || []).map((r) => `${r.rank}.${r.name}:${r.score}`),
    };
    errLog = errs0;
    SIM = false;
    return res;
  },
  demoResult(n) {
    SIM = true;
    setup(n || 3, 'demo-' + Date.now());
    S.players.forEach((p) => (p.isBot = true));
    let guard = 0;
    while (S.phase !== 'GAME_OVER' && guard++ < 20000 && S.round <= 120) { const pid = activeId(); if (!pid) break; botDecide(pid); }
    SIM = false;
    UI = freshUi();
    render();
  },
  demoRules() { UI.drawer = 'rules'; render(); },
};

function tryAutoCube(me) {
  // 放置一枚后自动尝试放方块（真人便利）
  if (cur().id !== me.id) return;
  let guard = 0;
  while (guard++ < 6) {
    let placed = false;
    for (const hc of me.hand.slice()) {
      if (actPlaceCube(hc.cardId)) { placed = true; break; }
    }
    if (!placed) break;
  }
}

function scheduleBot() {
  clearTimeout(botTimer);
  if (SIM || !S || S.phase === 'GAME_OVER') return;
  const p = cur();
  if (!p || !p.isBot) return;
  botTimer = setTimeout(() => {
    if (!S || S.phase === 'GAME_OVER') return;
    const c = cur();
    if (!c.isBot) return;
    try { botDecide(c.id); } catch (e) { console.error(e); }
    render();
    scheduleBot();
  }, 700);
}

window.Proto = Proto;
window.addEventListener('DOMContentLoaded', () => {
  UI = freshUi();
  Proto.newGame(3);
});
