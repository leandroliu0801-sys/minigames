/* grid_core 可点击高保真原型（设计稿，不是产品代码）
   本地演示引擎：与 docs/games/grid-core/rules-and-state-spec.md 对齐的简化实现（2～4 人）。 */
const G = GRID_DATA;
const FUELS = G.fuelIds;
const STEP_CN = ['一', '二', '三'];

let S = null;
let SIM = false;
let botTimer = null, bannerTimer = null, toastTimer = null;
let mapDrag = null;
let UI = {};

function freshUi() {
  return {
    tab: 'plants', drawer: null, selectedCity: null, banner: null, toast: null, rulesOpen: false,
    nominatePick: null, nominateBid: null, bidValue: null, discardPick: null, fuelReturn: {},
    fuelBuy: null, powerPick: null, zoom: 1.9, _mapCenter: null, _mapTop: 0, phaseKey: null, logOpen: false, autoDemo: false,
  };
}

/* ============================================================
   一、引擎（纯规则部分）
   ============================================================ */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function variant() { return G.variants[S.players.length]; }
function player(id) { return S.players.find((p) => p.id === id); }
function me() { return S.players[0]; }
function cityCount(id) { let n = 0; for (const cid in S.cities) if (S.cities[cid].houses.includes(id)) n++; return n; }
function playerCities(id) { return Object.keys(S.cities).filter((cid) => S.cities[cid].houses.includes(id)); }
function maxCities() { return Math.max(0, ...S.players.map((p) => cityCount(p.id))); }
function highestPlant(id) { const p = player(id); return p.plants.length ? Math.max(...p.plants) : 0; }
function isSingleRow() { return S.step === 3 || (S.step3Pending && !S.step3CardInMarket); }
function currentMarket() { return isSingleRow() ? S.market.slice() : S.market.slice(0, 4); }
function futureMarket() { return isSingleRow() ? [] : S.market.slice(4); }
function slotLimit() { return S.step === 1 ? 1 : S.step === 2 ? 2 : 3; }

function unitPrice(fuel, stock) {
  if (fuel === 'fuel_4') return G.uraniumPrices[stock - 1];
  return 8 - Math.floor((stock - 1) / 3);
}
function buyCost(fuel, stock, count) {
  let c = 0;
  for (let i = 0; i < count; i++) c += unitPrice(fuel, stock - i);
  return c;
}
function capsFor(plants) {
  let coalOnly = 0, oilOnly = 0, hybrid = 0, garbage = 0, uranium = 0;
  for (const num of plants) {
    const d = G.plants[num];
    if (d.kind === 'fuel_1') coalOnly += d.storage;
    else if (d.kind === 'fuel_2') oilOnly += d.storage;
    else if (d.kind === 'hybrid') hybrid += d.storage;
    else if (d.kind === 'fuel_3') garbage += d.storage;
    else if (d.kind === 'fuel_4') uranium += d.storage;
  }
  return { coalOnly, oilOnly, hybrid, garbage, uranium, coalOil: coalOnly + oilOnly + hybrid };
}
function feasible(plants, fuel) {
  const c = capsFor(plants);
  return fuel.fuel_3 <= c.garbage && fuel.fuel_4 <= c.uranium
    && fuel.fuel_1 <= c.coalOnly + c.hybrid
    && fuel.fuel_2 <= c.oilOnly + c.hybrid
    && fuel.fuel_1 + fuel.fuel_2 <= c.coalOil;
}
function plantOptions(num) {
  const d = G.plants[num];
  if (d.kind === 'eco') return [{}];
  if (d.kind === 'hybrid') {
    const opts = [];
    for (let i = 0; i <= d.fuelCost; i++) {
      const f = {};
      if (i > 0) f.fuel_1 = i;
      if (d.fuelCost - i > 0) f.fuel_2 = d.fuelCost - i;
      opts.push(f);
    }
    return opts;
  }
  const f = {}; f[d.kind] = d.fuelCost;
  return [f];
}
function maxPowerable(plants, fuel) {
  let best = { powered: 0, plan: [] };
  const dfs = (i, used, powered, plan) => {
    if (i === plants.length) {
      if (powered > best.powered) best = { powered, plan: plan.slice() };
      return;
    }
    dfs(i + 1, used, powered, plan);
    const num = plants[i];
    for (const opt of plantOptions(num)) {
      const nu = { ...used };
      let ok = true;
      for (const k of Object.keys(opt)) {
        nu[k] = (nu[k] || 0) + opt[k];
        if (nu[k] > fuel[k]) { ok = false; break; }
      }
      if (!ok) continue;
      plan.push({ plantNumber: num, fuel: opt });
      dfs(i + 1, nu, powered + G.plants[num].capacity, plan);
      plan.pop();
    }
  };
  dfs(0, {}, 0, []);
  return best;
}

// 区域抽选：随机起点 + 沿跨区邻接逐步生长，保证入选区域集合整体连通（避免出现两个互不连通的区域组）
function pickRegions(n) {
  const ids = G.regionOrder;
  const pick = [ids[Math.floor(Math.random() * ids.length)]];
  let guard = 0;
  while (pick.length < n && guard++ < 200) {
    const frontier = [];
    for (const r of pick) for (const nb of G.regionAdj[r]) if (!pick.includes(nb) && !frontier.includes(nb)) frontier.push(nb);
    if (!frontier.length) break;
    pick.push(frontier[Math.floor(Math.random() * frontier.length)]);
  }
  return pick.sort();
}
function computePaths() {
  const ids = Object.keys(G.cities).filter((cid) => S.regionsInPlay.includes(G.cities[cid].region));
  const idx = {}; ids.forEach((c, i) => (idx[c] = i));
  const n = ids.length;
  const d = Array.from({ length: n }, () => new Array(n).fill(Infinity));
  for (let i = 0; i < n; i++) d[i][i] = 0;
  for (const l of G.links) {
    if (idx[l.a] === undefined || idx[l.b] === undefined) continue;
    if (l.cost < d[idx[l.a]][idx[l.b]]) { d[idx[l.a]][idx[l.b]] = l.cost; d[idx[l.b]][idx[l.a]] = l.cost; }
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  }
  S._pathIdx = idx; S._dist = d;
}
function linkCostTo(pid, cityId) {
  const my = playerCities(pid);
  if (!my.length) return 0;
  const ti = S._pathIdx[cityId];
  if (ti === undefined) return Infinity;
  let best = Infinity;
  for (const c of my) { const ci = S._pathIdx[c]; if (ci !== undefined) best = Math.min(best, S._dist[ci][ti]); }
  return best;
}
function buildQuote(pid, cityId) {
  const c = S.cities[cityId];
  if (!c) return null;
  const inPlay = S.regionsInPlay.includes(G.cities[cityId].region);
  const slot = c.houses.length;
  const houseCost = G.houseCost[slot];
  const linkCost = linkCostTo(pid, cityId);
  const total = houseCost + linkCost;
  const reasons = [];
  if (!inPlay) reasons.push('不在本局区域');
  if (c.houses.includes(pid)) reasons.push('你已在此建城');
  if (slot >= slotLimit()) reasons.push('城市位已满');
  if (!isFinite(linkCost)) reasons.push('无法连接');
  const affordable = total <= player(pid).money;
  if (!affordable) reasons.push('现金不足');
  return { cityId, slot, houseCost, linkCost, total, ok: reasons.length === 0, reasons, affordable, inPlay };
}

function setup(nPlayers) {
  clearTimeout(botTimer);
  const v = G.variants[nPlayers];
  const names = ['你', '阿澈', '小满', '老周'];
  const players = [];
  for (let i = 0; i < nPlayers; i++) {
    players.push({ id: 'p' + (i + 1), name: names[i], seat: i, money: 50, plants: [], fuel: { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 }, isBot: i !== 0 });
  }
  // 牌堆 = 42 张 − 初始市场 8 张(3..10) − 顶牌 13 号 → 33 张洗牌后随机移出 remove 张，再把 13 号放回牌堆顶
  const pool = Object.keys(G.plants).map(Number).filter((n) => n !== 13 && !G.initialMarket.includes(n));
  const sh = shuffle(pool);
  sh.splice(0, v.remove);
  const cities = {};
  Object.keys(G.cities).forEach((cid) => (cities[cid] = { houses: [] }));
  S = {
    nPlayers, phase: 'AUCTION', round: 1, step: 1, step3Pending: false, step3CardInMarket: false,
    order: shuffle(players.map((p) => p.id)),
    players,
    phase2: { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null },
    pendingDiscardPlant: null, pendingDiscardFuel: null, activeIndex: -1,
    market: G.initialMarket.slice(), deck: [13, ...sh], step3Stash: [],
    fuelMarket: { ...G.initialFuelMarket }, fuelSupply: { ...G.initialFuelSupply },
    regionsInPlay: pickRegions(v.regions), cities,
    powerResults: {}, rankings: null, logs: [],
  };
  computePaths();
  startRound(true);
}

function startRound(first) {
  S.phase = 'AUCTION';
  S.phase2 = { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null };
  S.pendingDiscardPlant = null; S.pendingDiscardFuel = null; S.activeIndex = -1;
  S.powerResults = {};
  S.phase2.cursor = nextEligible(null);
  pushLog(`第 ${S.round} 回合 · ${stepLabel(S.step)} 开始`, 'round');
  if (!first) banner(`第 ${S.round} 回合 · ${stepLabel(S.step)}`);
  if (!first) { UI.tab = 'plants'; UI.drawer = null; UI.selectedCity = null; }
  afterChange();
}
function nextEligible(afterId) {
  const n = S.order.length;
  const start = afterId ? (S.order.indexOf(afterId) + 1) % n : 0;
  for (let i = 0; i < n; i++) {
    const id = S.order[(start + i) % n];
    if (!S.phase2.bought.includes(id) && !S.phase2.optedOut.includes(id)) return id;
  }
  return null;
}
function activeId() {
  if (!S || S.phase === 'GAME_OVER') return null;
  if (S.phase === 'AUCTION') return S.phase2.auction ? S.phase2.auction.currentBidder : S.phase2.cursor;
  if (S.phase === 'AUCTION_DISCARD') return S.pendingDiscardPlant ? S.pendingDiscardPlant.playerId : null;
  if (S.phase === 'DISCARD_FUEL') return S.pendingDiscardFuel ? S.pendingDiscardFuel.playerId : null;
  if (S.phase === 'BUY_FUEL' || S.phase === 'BUILD' || S.phase === 'BUREAUCRACY') return S.activeIndex >= 0 ? S.order[S.activeIndex] : null;
  return null;
}

/* ---------- 阶段 2：拍卖 ---------- */
function nominate(pid, plantNumber, bid) {
  if (S.phase !== 'AUCTION' || S.phase2.auction || activeId() !== pid) return err('现在不能提名');
  if (!currentMarket().includes(plantNumber)) return err('只能提名当前市场的电厂');
  const p = player(pid);
  if (!Number.isInteger(bid) || bid < plantNumber) return err('开价不能低于底价 ' + plantNumber);
  if (bid > p.money) return err('开价不能超过现金 ' + p.money);
  const eligible = S.order.filter((id) => !S.phase2.bought.includes(id) && !S.phase2.optedOut.includes(id));
  const idx = eligible.indexOf(pid);
  const ring = eligible.slice(idx).concat(eligible.slice(0, idx));
  S.phase2.auction = { plantNumber, nominator: pid, highestBid: bid, highestBidder: pid, ring, currentBidder: ring.length > 1 ? ring[1] : null };
  pushLog(`${p.name} 提名 ${plantNumber} 号电厂（底价 ${plantNumber}），开价 ${bid}`, 'auction');
  if (ring.length === 1) { resolveAuction(); return true; }
  afterChange(); return true;
}
function bid(pid, amount) {
  const a = S.phase2.auction;
  if (S.phase !== 'AUCTION' || !a || a.currentBidder !== pid) return err('现在不能出价');
  if (!Number.isInteger(amount) || amount < a.highestBid + 1) return err('出价至少为 ' + (a.highestBid + 1));
  if (amount > player(pid).money) return err('现金不足');
  a.highestBid = amount; a.highestBidder = pid;
  const i = a.ring.indexOf(pid);
  a.currentBidder = a.ring[(i + 1) % a.ring.length];
  pushLog(`${player(pid).name} 出价 ${amount}`, 'auction');
  afterChange(); return true;
}
function bidPass(pid) {
  const a = S.phase2.auction;
  if (S.phase !== 'AUCTION' || !a || a.currentBidder !== pid) return err('现在不能放弃');
  pushLog(`${player(pid).name} 放弃出价`, 'muted');
  const i = a.ring.indexOf(pid);
  a.ring.splice(i, 1);
  if (a.ring.length <= 1) { resolveAuction(); return true; }
  a.currentBidder = a.ring[i % a.ring.length];
  afterChange(); return true;
}
function resolveAuction() {
  const a = S.phase2.auction; if (!a) return;
  const winner = a.highestBidder, price = a.highestBid, plantNumber = a.plantNumber, nominator = a.nominator;
  const p = player(winner);
  p.money -= price;
  S.market = S.market.filter((n) => n !== plantNumber);
  p.plants.push(plantNumber);
  S.phase2.bought.push(winner); S.phase2.anyBought = true;
  S.phase2.auction = null; S.phase2.lastWinner = winner; S.phase2.lastNominator = nominator;
  pushLog(`${p.name} 以 ${price} 电力币拍得 ${plantNumber} 号电厂`, 'good');
  drawPlant('PHASE2');
  if (p.plants.length > variant().maxPlants) {
    S.pendingDiscardPlant = { playerId: winner, newPlantNumber: plantNumber };
    S.phase = 'AUCTION_DISCARD';
    afterChange(); return;
  }
  finishAuctionTurn();
}
function finishAuctionTurn() {
  S.phase = 'AUCTION'; S.pendingDiscardPlant = null; S.pendingDiscardFuel = null;
  const winner = S.phase2.lastWinner, nominator = S.phase2.lastNominator;
  let cursor;
  if (winner === nominator) cursor = nextEligible(winner);
  else cursor = (nominator && !S.phase2.bought.includes(nominator) && !S.phase2.optedOut.includes(nominator)) ? nominator : nextEligible(nominator);
  if (!cursor) { endPhase2(); return; }
  S.phase2.cursor = cursor;
  afterChange();
}
function discardPlant(pid, plantNumber) {
  if (S.phase !== 'AUCTION_DISCARD' || !S.pendingDiscardPlant || S.pendingDiscardPlant.playerId !== pid) return err('现在不能弃置电厂');
  const p = player(pid);
  if (plantNumber === S.pendingDiscardPlant.newPlantNumber || !p.plants.includes(plantNumber)) return err('只能弃置原有电厂');
  p.plants = p.plants.filter((n) => n !== plantNumber);
  pushLog(`${p.name} 弃置了 ${plantNumber} 号电厂`, 'muted');
  S.pendingDiscardPlant = null;
  if (!feasible(p.plants, p.fuel)) { S.phase = 'DISCARD_FUEL'; S.pendingDiscardFuel = { playerId: pid }; afterChange(); return true; }
  finishAuctionTurn(); return true;
}
function discardFuel(pid, amounts) {
  if (S.phase !== 'DISCARD_FUEL' || !S.pendingDiscardFuel || S.pendingDiscardFuel.playerId !== pid) return err('现在不能退回燃料');
  const p = player(pid);
  for (const f of FUELS) {
    const n = amounts[f] || 0;
    if (!Number.isInteger(n) || n < 0 || n > p.fuel[f]) return err('退回数量非法');
    p.fuel[f] -= n; S.fuelSupply[f] += n;
  }
  const total = FUELS.reduce((s, f) => s + (amounts[f] || 0), 0);
  if (total > 0) pushLog(`${p.name} 退回 ${fuelList(amounts)} 到供应堆`, 'muted');
  if (feasible(p.plants, p.fuel)) { S.pendingDiscardFuel = null; finishAuctionTurn(); return true; }
  afterChange(); return true;
}
function auctionPass(pid) {
  if (S.phase !== 'AUCTION' || S.phase2.auction || activeId() !== pid) return err('现在不能放弃提名');
  if (S.round === 1) return err('首回合必须买一座电厂，不能放弃提名');
  S.phase2.optedOut.push(pid);
  pushLog(`${player(pid).name} 放弃本轮提名`, 'muted');
  S.phase2.cursor = nextEligible(pid);
  if (!S.phase2.cursor) { endPhase2(); return true; }
  afterChange(); return true;
}
function endPhase2() {
  S.phase2.cursor = null; S.phase2.auction = null;
  if (S.round > 1 && !S.phase2.anyBought) {
    const lowest = currentMarket()[0];
    if (lowest !== undefined) {
      S.market.shift();
      pushLog(`本轮无人买厂，${lowest} 号电厂被移出游戏`, 'muted');
      drawPlant('PHASE2');
    }
  }
  if (S.step3CardInMarket) {
    const lowest = S.market[0];
    S.market.shift();
    S.step3CardInMarket = false;
    pushLog(`阶段二结束：移除 ${lowest} 号电厂与阶段三标记卡，市场剩 ${S.market.length} 座`, 'muted');
  }
  if (S.round === 1) sortOrder();
  S.phase = 'BUY_FUEL'; S.activeIndex = S.order.length - 1;
  if (S.step3Pending && S.step < 3) { S.step = 3; pushLog('进入阶段三：市场仅剩 6 座电厂（全部可拍），可建第三座房屋（20）', 'warn'); banner('阶段三开始：市场仅剩 6 座电厂'); }
  afterChange();
}
function sortOrder() {
  const prev = S.order.slice();
  S.order.sort((a, b) => {
    const ca = cityCount(a), cb = cityCount(b);
    if (cb !== ca) return cb - ca;
    const ha = highestPlant(a), hb = highestPlant(b);
    if (hb !== ha) return hb - ha;
    return prev.indexOf(a) - prev.indexOf(b);
  });
}
function drawPlant(context) {
  if (S.deck.length) {
    const num = S.deck.shift();
    S.market.push(num); S.market.sort((a, b) => a - b);
    pushLog(`${num} 号电厂进入市场`, 'muted');
    obsoleteLoop(context);
    return num;
  }
  if (S.step3Pending) return null;
  S.step3Pending = true;
  if (context === 'PHASE2') {
    S.step3CardInMarket = true;
    S.deck = shuffle(S.step3Stash); S.step3Stash = [];
    pushLog('抽到阶段三标记卡！本阶段结束后市场只保留 6 座电厂', 'warn');
    return null;
  }
  S.market.shift();
  S.deck = shuffle(S.step3Stash); S.step3Stash = [];
  pushLog('抽到阶段三标记卡！移除最低编号电厂，市场只保留 6 座', 'warn');
  if (context === 'PHASE4') obsoleteLoop(context);
  return null;
}
function obsoleteLoop(context) {
  let guard = 0;
  while (guard++ < 30) {
    const actual = currentMarket();
    if (!actual.length) break;
    const lowest = actual[0];
    if (lowest > maxCities()) break;
    S.market.shift();
    pushLog(`${lowest} 号电厂被淘汰（编号 ≤ 场上最高城市数 ${maxCities()}）`, 'muted');
    drawPlant(context);
  }
}

/* ---------- 阶段 3：买燃料 ---------- */
function buyFuel(pid, fuel, count) {
  if (S.phase !== 'BUY_FUEL' || activeId() !== pid) return err('现在不能购买燃料');
  const p = player(pid);
  if (!Number.isInteger(count) || count < 1) return err('数量非法');
  if (S.fuelMarket[fuel] < count) return err('市场存量不足');
  const cost = buyCost(fuel, S.fuelMarket[fuel], count);
  if (cost > p.money) return err('现金不足');
  const nf = { ...p.fuel }; nf[fuel] += count;
  if (!feasible(p.plants, nf)) return err('超出储存上限');
  p.money -= cost; S.fuelMarket[fuel] -= count; p.fuel = nf;
  pushLog(`${p.name} 买入 ${count} 个${fuelLabel(fuel)}，花费 ${cost}`, 'info');
  afterChange(); return true;
}
function endBuy(pid) {
  if (S.phase !== 'BUY_FUEL' || activeId() !== pid) return;
  S.activeIndex--;
  if (S.activeIndex < 0) { S.phase = 'BUILD'; S.activeIndex = S.order.length - 1; }
  afterChange();
}

/* ---------- 阶段 4：建城 ---------- */
function buildCity(pid, cityId) {
  if (S.phase !== 'BUILD' || activeId() !== pid) return err('现在不能建造');
  const q = buildQuote(pid, cityId);
  if (!q || !q.ok) return err(q && q.reasons[0] ? q.reasons[0] : '不能建造');
  const p = player(pid);
  p.money -= q.total;
  S.cities[cityId].houses.push(pid);
  pushLog(`${p.name} 铺设 ${G.cities[cityId].name}（建筑 ${q.houseCost} + 连接 ${q.linkCost} = ${q.total}）`, 'good');
  UI.selectedCity = null;
  obsoleteLoop('PHASE4');
  afterChange(); return true;
}
function endBuild(pid) {
  if (S.phase !== 'BUILD' || activeId() !== pid) return;
  S.activeIndex--;
  UI.selectedCity = null;
  if (S.activeIndex < 0) { endPhase4(); return; }
  afterChange();
}
function endPhase4() {
  if (S.players.some((p) => cityCount(p.id) >= variant().end)) { gameOver(); return; }
  if (S.step === 1 && maxCities() >= variant().step2) {
    S.step = 2;
    const lowest = currentMarket()[0];
    if (lowest !== undefined) {
      S.market.shift();
      pushLog(`进入阶段二：移除 ${lowest} 号电厂并补牌（之后可建第二座房屋，15 电力币）`, 'warn');
      drawPlant('PHASE4');
    }
    banner('阶段二开始：可建第二座房屋（15 电力币）');
  }
  if (S.step3Pending && S.step < 3) { S.step = 3; pushLog('进入阶段三：市场仅剩 6 座电厂，可建第三座房屋（20）', 'warn'); banner('阶段三开始：市场仅剩 6 座电厂'); }
  S.phase = 'BUREAUCRACY'; S.activeIndex = 0; S.powerResults = {};
  UI.selectedCity = null;
  afterChange();
}

/* ---------- 阶段 5：发电 ---------- */
function power(pid, plan) {
  if (S.phase !== 'BUREAUCRACY' || activeId() !== pid) return err('现在不能发电');
  const p = player(pid);
  const seen = new Set(); const used = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
  for (const item of plan) {
    if (seen.has(item.plantNumber) || !p.plants.includes(item.plantNumber)) return err('电厂非法');
    seen.add(item.plantNumber);
    const d = G.plants[item.plantNumber];
    const f = item.fuel || {};
    const keys = Object.keys(f).filter((k) => (f[k] || 0) > 0);
    if (d.kind === 'eco') { if (keys.length) return err('环保电厂不需要燃料'); }
    else if (d.kind === 'hybrid') {
      if (keys.some((k) => k !== 'fuel_1' && k !== 'fuel_2')) return err('混合电厂只能用煤或油');
      if ((f.fuel_1 || 0) + (f.fuel_2 || 0) !== d.fuelCost) return err('混合电厂燃料数量不对');
    } else if (keys.length !== 1 || keys[0] !== d.kind || f[d.kind] !== d.fuelCost) return err('燃料类型或数量不对');
    for (const k of keys) used[k] += f[k];
  }
  for (const f of FUELS) if (used[f] > p.fuel[f]) return err('燃料不足');
  const raw = plan.reduce((s, it) => s + G.plants[it.plantNumber].capacity, 0);
  const powered = Math.min(raw, cityCount(pid));
  const income = G.payment[Math.min(powered, 20)];
  for (const f of FUELS) { p.fuel[f] -= used[f]; S.fuelSupply[f] += used[f]; }
  p.money += income;
  S.powerResults[pid] = { powered, income };
  pushLog(`${p.name} 发电 ${powered} 城，收入 ${income} 电力币`, 'good');
  S.activeIndex++;
  if (S.activeIndex >= S.order.length) { endPhase5(); return true; }
  afterChange(); return true;
}
function endPhase5() {
  const table = G.restock[S.nPlayers][S.step];
  const added = {};
  FUELS.forEach((f, i) => {
    const add = Math.max(0, Math.min(table[i], G.caps[f] - S.fuelMarket[f], S.fuelSupply[f]));
    S.fuelMarket[f] += add; S.fuelSupply[f] -= add; added[f] = add;
  });
  pushLog(`资源市场补充：${FUELS.map((f, i) => `${fuelShort(f)}+${added[f]}`).join('、')}`, 'muted');
  if (S.step < 3 && !S.step3Pending) {
    const highest = S.market[S.market.length - 1];
    S.market.pop(); S.step3Stash.push(highest);
    drawPlant('PHASE5');
  } else if (S.step === 3) {
    const lowest = S.market.shift();
    if (lowest !== undefined) pushLog(`${lowest} 号电厂被移出游戏（阶段三回合末）`, 'muted');
    if (S.deck.length) drawPlant('PHASE5');
  }
  S.round++;
  sortOrder();
  if (S.step3Pending && S.step < 3) S.step = 3;
  startRound(false);
}
function gameOver() {
  S.phase = 'GAME_OVER'; S.activeIndex = -1;
  const rows = S.players.map((p) => {
    const best = maxPowerable(p.plants, p.fuel);
    return { id: p.id, name: p.name, seat: p.seat, powered: Math.min(best.powered, cityCount(p.id)), cities: cityCount(p.id), money: p.money, plantCount: p.plants.length };
  });
  rows.sort((a, b) => b.powered - a.powered || b.money - a.money || b.cities - a.cities || a.seat - b.seat);
  let rank = 0, prev = null;
  rows.forEach((r, i) => {
    const key = [r.powered, r.money, r.cities].join('|');
    if (key !== prev) { rank = i + 1; prev = key; }
    r.rank = rank;
  });
  S.rankings = rows;
  pushLog('对局结束！按可供电城市数结算', 'round');
  afterChange();
}

/* ============================================================
   二、托管 Bot（原型用简单启发式，真实实现见设计稿第 7 节）
   ============================================================ */
function botAct() {
  if (!S || S.phase === 'GAME_OVER') return;
  const pid = activeId();
  if (!pid || !player(pid).isBot) return;
  try { botDecide(pid); } catch (e) { console.error(e); err('托管异常：' + e.message); }
}
function plantValue(num) {
  const d = G.plants[num];
  const totalCap = player(activeId()).plants.reduce((s, n) => s + G.plants[n].capacity, 0);
  return d.capacity / (num + 2) + (d.kind === 'eco' ? 0.6 : 0) + (d.kind === 'hybrid' ? 0.3 : 0) + (d.capacity > totalCap ? 1 : 0);
}
function botDecide(pid) {
  const p = player(pid);
  if (S.phase === 'AUCTION') {
    const a = S.phase2.auction;
    if (a) {
      if (a.currentBidder !== pid) return;
      const d = G.plants[a.plantNumber];
      const limit = Math.min(p.money, Math.floor(a.plantNumber * 1.4) + d.capacity * 2);
      if (a.highestBid + 1 <= limit) bid(pid, a.highestBid + 1); else bidPass(pid);
      return;
    }
    const cands = currentMarket().filter((n) => n <= p.money).sort((x, y) => plantValue(y) - plantValue(x));
    if (S.round === 1) {
      if (!cands.length) { S.phase2.optedOut.push(pid); S.phase2.cursor = nextEligible(pid); if (!S.phase2.cursor) endPhase2(); else afterChange(); return; }
      nominate(pid, cands[0], cands[0]); return;
    }
    const best = cands[0];
    if (best && p.money - best >= 15 && (plantValue(best) >= 1.2 || p.plants.length < variant().maxPlants)) nominate(pid, best, best);
    else auctionPass(pid);
    return;
  }
  if (S.phase === 'AUCTION_DISCARD') {
    const existing = p.plants.filter((n) => n !== S.pendingDiscardPlant.newPlantNumber);
    existing.sort((x, y) => G.plants[x].capacity - G.plants[y].capacity || G.plants[y].fuelCost - G.plants[x].fuelCost || x - y);
    discardPlant(pid, existing[0]);
    return;
  }
  if (S.phase === 'DISCARD_FUEL') {
    const fuel = { ...p.fuel };
    const amounts = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    let guard = 0;
    while (!feasible(p.plants, fuel) && guard++ < 40) {
      let pick = null;
      for (const f of FUELS) if (fuel[f] > 0 && (!pick || fuel[f] > fuel[pick])) pick = f;
      if (!pick) break;
      fuel[pick]--; amounts[pick]++;
    }
    discardFuel(pid, amounts);
    return;
  }
  if (S.phase === 'BUY_FUEL') {
    const need = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    const sorted = p.plants.slice().sort((x, y) => G.plants[y].capacity - G.plants[x].capacity);
    for (const num of sorted) {
      const d = G.plants[num];
      if (d.kind === 'eco') continue;
      if (d.kind === 'hybrid') {
        const cheaper = S.fuelMarket.fuel_1 > 0 && (S.fuelMarket.fuel_2 <= 0 || unitPrice('fuel_1', S.fuelMarket.fuel_1) <= unitPrice('fuel_2', S.fuelMarket.fuel_2)) ? 'fuel_1' : 'fuel_2';
        need[cheaper] += d.fuelCost;
      } else need[d.kind] += d.fuelCost;
    }
    // 还有扩建空间时保留一点建城现金，避免把现金全换成燃料而永远买不起城市
    const reserve = cityCount(pid) >= 1 && cityCount(pid) < variant().end ? 10 : 0;
    for (const f of FUELS) {
      const missing = need[f] - p.fuel[f];
      if (missing <= 0 || S.fuelMarket[f] <= 0) continue;
      for (let c = Math.min(missing, S.fuelMarket[f]); c >= 1; c--) {
        const cost = buyCost(f, S.fuelMarket[f], c);
        const nf = { ...p.fuel }; nf[f] += c;
        if (cost <= p.money - reserve && feasible(p.plants, nf)) { buyFuel(pid, f, c); return; }
      }
    }
    if (p.money >= 30) {
      const order = FUELS.filter((f) => S.fuelMarket[f] > 0).sort((x, y) => unitPrice(x, S.fuelMarket[x]) - unitPrice(y, S.fuelMarket[y]));
      for (const f of order) {
        const nf = { ...p.fuel }; nf[f] += 1;
        if (unitPrice(f, S.fuelMarket[f]) <= p.money && feasible(p.plants, nf)) { buyFuel(pid, f, 1); return; }
      }
    }
    endBuy(pid);
    return;
  }
  if (S.phase === 'BUILD') {
    const qs = Object.keys(S.cities).map((cid) => buildQuote(pid, cid)).filter((q) => q && q.ok).sort((a, b) => a.total - b.total || a.cityId.localeCompare(b.cityId));
    if (!qs.length) { endBuild(pid); return; }
    const q = qs[0];
    if (cityCount(pid) >= 3 && p.money - q.total < 10) { endBuild(pid); return; }
    buildCity(pid, q.cityId);
    return;
  }
  if (S.phase === 'BUREAUCRACY') {
    const best = maxPowerable(p.plants, p.fuel);
    power(pid, best.plan);
  }
}
function syncBots() {
  clearTimeout(botTimer);
  if (SIM || !S || S.phase === 'GAME_OVER') return;
  const pid = activeId();
  if (pid && player(pid).isBot) botTimer = setTimeout(() => { botAct(); }, 620);
}

/* ============================================================
   三、状态变更后的统一处理
   ============================================================ */
function afterChange() {
  if (SIM) return;
  syncUi();
  render();
  syncBots();
}
/* 当前阶段的「默认页签 + 默认抽屉」：只在进入新的决策点时自动应用一次，之后玩家可自由切页签 / 收起抽屉 */
function decisionInfo() {
  if (!S || S.phase === 'GAME_OVER') return null;
  const human = activeId() === 'p1';
  if (S.phase === 'AUCTION') return { tab: 'plants', drawer: human ? (S.phase2.auction ? 'bid' : 'nominate') : null, human };
  if (S.phase === 'AUCTION_DISCARD') return { tab: 'plants', drawer: human ? 'discardPlant' : null, human };
  if (S.phase === 'DISCARD_FUEL') return { tab: 'fuel', drawer: human ? 'discardFuel' : null, human };
  if (S.phase === 'BUY_FUEL') return { tab: 'fuel', drawer: null, human };
  if (S.phase === 'BUILD') return { tab: 'map', drawer: null, human };
  if (S.phase === 'BUREAUCRACY') return { tab: 'company', drawer: human ? 'power' : null, human };
  return null;
}
function phaseKey() {
  const a = S.phase2.auction;
  return [S.round, S.step, S.phase, S.activeIndex, activeId(), S.phase2.cursor || '', a ? `${a.plantNumber}:${a.currentBidder}` : '', S.pendingDiscardPlant ? S.pendingDiscardPlant.newPlantNumber : '', S.pendingDiscardFuel ? 'df' : ''].join('|');
}
function syncUi() {
  if (!S || S.phase === 'GAME_OVER') { UI.drawer = null; UI.phaseKey = null; return; }
  const aid = activeId();
  const human = aid === 'p1';
  const key = phaseKey();
  const fresh = key !== UI.phaseKey;
  UI.phaseKey = key;
  if (S.phase === 'AUCTION') {
    if (human) {
      if (S.phase2.auction) {
        if (UI.bidValue == null || UI.bidValue < S.phase2.auction.highestBid + 1) UI.bidValue = S.phase2.auction.highestBid + 1;
      } else {
        const cur = currentMarket().filter((n) => n <= me().money);
        if (UI.nominatePick == null || !cur.includes(UI.nominatePick)) { UI.nominatePick = cur[0] != null ? cur[0] : null; UI.nominateBid = UI.nominatePick; }
      }
    }
  } else if (S.phase === 'AUCTION_DISCARD') {
    if (human && (UI.discardPick == null || UI.discardPick === S.pendingDiscardPlant.newPlantNumber)) UI.discardPick = me().plants.find((n) => n !== S.pendingDiscardPlant.newPlantNumber) || null;
  } else if (S.phase === 'BUY_FUEL') {
    if (fresh) UI.fuelBuy = null;
  } else if (S.phase === 'BUREAUCRACY') {
    if (human) { if (!UI.powerPick) UI.powerPick = me().plants.slice(); } else { UI.powerPick = null; }
  }
  if (fresh) {
    const info = decisionInfo();
    if (info) {
      UI.tab = info.tab;
      if (S.phase === 'BUILD') {
        if (!human) { UI.selectedCity = null; UI.drawer = null; } else UI.drawer = UI.selectedCity ? 'city' : null;
      } else {
        UI.drawer = info.drawer;
        if (!human) UI.selectedCity = null;
      }
    }
  }
}

/* ============================================================
   四、文案与渲染
   ============================================================ */
function stepLabel(step) { return '阶段' + STEP_CN[step - 1]; }
function phaseLabel() {
  return { AUCTION: '竞拍电厂', AUCTION_DISCARD: '弃置电厂', BUY_FUEL: '采购燃料', DISCARD_FUEL: '退回燃料', BUILD: '铺设城市', BUREAUCRACY: '发电结算', GAME_OVER: '对局结束' }[S.phase] || '';
}
function fuelLabel(f) { return G.fuels.find((x) => x.id === f).label; }
function fuelShort(f) { return G.fuels.find((x) => x.id === f).short; }
function fuelList(obj) { return FUELS.filter((f) => (obj[f] || 0) > 0).map((f) => `${obj[f]} 个${fuelLabel(f)}`).join('、'); }
function kindLabel(kind) { return { fuel_1: '煤炭', fuel_2: '石油', fuel_3: '垃圾', fuel_4: '铀', hybrid: '煤/油', eco: '环保' }[kind]; }
function plantNeed(d) { return d.kind === 'eco' ? '环保 · 免燃料' : kindLabel(d.kind) + ' ×' + d.fuelCost; }
function plantStoreTxt(d) { return d.kind === 'eco' ? '无需燃料' : '储存 ' + d.storage; }
function colorOf(pid) { return G.playerColors[player(pid).seat]; }
function softOf(pid) { return G.playerSoft[player(pid).seat]; }
function pushLog(text, kind) { S.logs.unshift({ text, kind: kind || 'info', round: S.round, step: S.step }); if (S.logs.length > 60) S.logs.pop(); }
function err(msg) { UI.toast = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { UI.toast = null; if (!SIM) render(); }, 1800); if (!SIM) render(); return false; }
function banner(text) { UI.banner = text; clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { UI.banner = null; if (!SIM) render(); }, 3200); }
function fuelIconSvg(f, cls) { return Art.fuelIcon(f, cls); }

function plantCard(num, opts) {
  opts = opts || {};
  const d = G.plants[num];
  let fuelBadge;
  if (d.kind === 'eco') fuelBadge = `<span class="pc-eco" title="环保 · 免燃料">环保</span>`;
  else if (d.kind === 'hybrid') fuelBadge = `<span class="pc-fuel">${Art.fuelIcon('fuel_1')}${Art.fuelIcon('fuel_2')}<i>×${d.fuelCost}</i></span>`;
  else fuelBadge = `<span class="pc-fuel">${Art.fuelIcon(d.kind)}<i>×${d.fuelCost}</i></span>`;
  return `<div class="pcard ${opts.cls || ''}" ${opts.onclick ? `onclick="${opts.onclick}"` : ''}>
    <div class="pc-num">${num}</div>
    <div class="pc-art">${Art.plantArt(d.kind)}</div>
    <div class="pc-meta">${fuelBadge}<span class="pc-cap">${Art.bolt()}<b>${d.capacity}</b></span></div>
  </div>`;
}
function smallPlant(num, extra) {
  const d = G.plants[num];
  return `<div class="splant">
    <div class="sp-num">${num}</div>
    <div class="sp-art">${Art.plantArt(d.kind)}</div>
    <div class="sp-info"><b>${plantNeed(d)}</b><span>可供 ${d.capacity} 城 · ${plantStoreTxt(d)}</span></div>
    ${extra || ''}
  </div>`;
}

/* ---------- 顶部 ---------- */
function renderTop() {
  const aid = activeId();
  const hint = S.phase === 'AUCTION'
    ? (S.phase2.auction ? `竞拍 ${S.phase2.auction.plantNumber} 号 · 最高 ${S.phase2.auction.highestBid}` : '提名电厂或放弃')
    : { AUCTION_DISCARD: '选择弃置的电厂', BUY_FUEL: '从最便宜端买燃料', DISCARD_FUEL: '退回燃料到供应堆', BUILD: '点击城市铺设', BUREAUCRACY: '选择要运行的电厂', GAME_OVER: '' }[S.phase];
  return `<div class="topbar">
      <div class="top-left">${Art.icon('back')}<span class="room-code">房间 7K2M</span></div>
      <div class="top-mid"><div class="top-round">第 ${S.round} 回合 · ${phaseLabel()}</div><div class="top-step">${stepLabel(S.step)} · ${S.nPlayers} 人局</div></div>
      <button class="chip-btn" onclick="Proto.openRules()">${Art.icon('info')}规则</button>
    </div>
    <div class="turnbar ${aid === 'p1' ? 'mine' : ''}">
      <span class="turn-dot" style="background:${aid ? colorOf(aid) : '#9a8b78'}"></span>
      <span class="turn-text">${aid ? (aid === 'p1' ? '轮到你' : '轮到 ' + player(aid).name + (player(aid).isBot ? '（托管）' : '')) : '结算中'} · ${hint}</span>
      <span class="turn-timer">${Art.icon('clock')}0:42</span>
    </div>`;
}
function renderTabs() {
  const tabs = [['plants', '电厂', 'card'], ['fuel', '燃料', 'gavel'], ['map', '地图', 'map'], ['company', '公司', 'hammer']];
  const info = decisionInfo();
  const attn = info && info.human && info.drawer ? info.tab : null;
  return `<div class="tabs">${tabs.map(([id, label, ic]) => `<button class="tab ${UI.tab === id ? 'on' : ''} ${attn === id && !UI.drawer ? 'attn' : ''}" onclick="Proto.setTab('${id}')">${Art.icon(ic)}<span>${label}</span></button>`).join('')}</div>`;
}

/* ---------- 页签：电厂 ---------- */
function renderPlantsTab() {
  const cur = currentMarket(), fut = futureMarket();
  const p = me();
  let html = '';
  if (S.phase2.auction) {
    const a = S.phase2.auction;
    html += `<div class="auc-bar"><span class="auc-pulse"></span><b>竞拍 ${a.plantNumber} 号</b><span>最高 <b>${a.highestBid}</b>（${player(a.highestBidder).name}）</span><span class="auc-ring">${a.ring.map((id) => `<i style="background:${colorOf(id)}" class="${id === a.highestBidder ? 'lead' : ''}"></i>`).join('')}</span></div>`;
  }
  html += `<div class="sec-head"><span>当前市场${isSingleRow() ? '（阶段三 · 全部可拍）' : ''}</span><span class="sec-sub">${isSingleRow() ? '单排 6 座' : '编号 = 底价'}</span></div>`;
  html += `<div class="card-row">${cur.map((n) => plantCard(n, { cls: UI.nominatePick === n && S.phase === 'AUCTION' && !S.phase2.auction ? 'picked' : '' })).join('')}</div>`;
  if (!isSingleRow()) {
    html += `<div class="sec-head"><span>未来市场</span><span class="sec-sub">本回合不可拍</span></div>`;
    html += `<div class="card-row">${fut.map((n) => plantCard(n, { cls: 'dim' })).join('')}${S.step3CardInMarket ? `<div class="pcard step3-card"><div class="pc-num">III</div><div class="pc-art">${Art.plantArt('eco')}</div><div class="pc-meta"><span class="pc-eco">阶段三标记</span></div></div>` : ''}</div>`;
  }
  html += `<div class="sec-head"><span>我的电厂 <b>${p.plants.length}/${variant().maxPlants}</b></span><span class="sec-sub">${Art.coin()} ${p.money}</span></div>`;
  html += p.plants.length ? `<div class="splant-list">${p.plants.slice().sort((a, b) => a - b).map((n) => smallPlant(n, `<span class="sp-own">${Art.icon('check')}</span>`)).join('')}</div>` : `<div class="empty">还没有电厂</div>`;
  html += `<div class="sec-head"><span>对手</span><span class="sec-sub">信息全公开</span></div>`;
  html += `<div class="opp-list">${S.players.filter((x) => x.id !== 'p1').map((o) => `<div class="opp-row"><span class="turn-dot" style="background:${colorOf(o.id)}"></span><b>${o.name}</b><span>${o.plants.length} 厂 · 容量 ${o.plants.reduce((s, n) => s + G.plants[n].capacity, 0)}</span><span class="opp-money">${Art.coin()}${o.money}</span></div>`).join('')}</div>`;
  return html;
}

/* ---------- 页签：燃料 ---------- */
function fuelRow(f) {
  const stock = S.fuelMarket[f];
  const isU = f === 'fuel_4';
  const slots = isU ? [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16] : [1, 2, 3, 4, 5, 6, 7, 8];
  const per = isU ? 1 : 3;
  let remaining = stock;
  const occ = slots.map(() => 0);
  for (let i = slots.length - 1; i >= 0 && remaining > 0; i--) { const take = Math.min(per, remaining); occ[i] = take; remaining -= take; }
  const cheapIdx = occ.findIndex((n) => n > 0);
  const price = stock > 0 ? unitPrice(f, stock) : null;
  const meta = G.fuels.find((x) => x.id === f);
  const canBuy = S.phase === 'BUY_FUEL' && activeId() === 'p1' && stock > 0;
  const dots = occ.map((n) => {
    if (per === 1) return `<i class="${n ? 'on' : ''}"></i>`;
    return `<i class="${n >= 1 ? 'on' : ''}"></i><i class="${n >= 2 ? 'on' : ''}"></i><i class="${n >= 3 ? 'on' : ''}"></i>`;
  });
  const slotHtml = slots.map((pr, i) => `<div class="fslot ${occ[i] > 0 ? 'has' : ''} ${i === cheapIdx ? 'cheap' : ''}">
      <span class="fpr">${pr}</span><span class="fdot-wrap">${dots[i]}</span>
    </div>`).join('');
  return `<div class="frow">
    <div class="frow-head">
      <span class="f-icon" style="background:${meta.soft};border-color:${meta.color}">${Art.fuelIcon(f)}</span>
      <span class="f-name">${meta.label}</span>
      <span class="f-price">${price != null ? `<b>${price}</b> 电力币` : '<i>缺货</i>'}</span>
      ${canBuy ? `<button class="mini-btn" onclick="Proto.openFuelBuy('${f}')">买</button>` : ''}
    </div>
    <div class="ftrack">${slotHtml}</div>
    ${UI.fuelBuy && UI.fuelBuy.fuel === f && canBuy ? renderFuelBuy(f) : ''}
  </div>`;
}
function renderFuelBuy(f) {
  const stock = S.fuelMarket[f];
  const p = me();
  let maxN = 0;
  for (let c = 1; c <= stock; c++) {
    const nf = { ...p.fuel }; nf[f] += c;
    if (buyCost(f, stock, c) <= p.money && feasible(p.plants, nf)) maxN = c; else break;
  }
  const n = Math.max(1, Math.min(UI.fuelBuy.count || 1, Math.max(1, maxN)));
  UI.fuelBuy.count = n;
  const cost = buyCost(f, stock, n);
  return `<div class="fbuy">
      <button class="step-btn" onclick="Proto.fuelBuyStep(-1)">${Art.icon('minus')}</button>
      <span class="fbuy-n">${n} 个</span>
      <button class="step-btn" onclick="Proto.fuelBuyStep(1)">${Art.icon('plus')}</button>
      <span class="fbuy-cost">= ${cost} 电力币${maxN === 0 ? '（买不下：现金或储存上限不足）' : ''}</span>
      <button class="mini-btn solid" ${maxN === 0 ? 'disabled' : ''} onclick="Proto.doBuyFuel()">确认</button>
      <button class="mini-btn" onclick="Proto.cancelFuelBuy()">取消</button>
    </div>`;
}
function storageBars(plants, fuel) {
  const c = capsFor(plants);
  const bar = (label, used, cap, color) => `<div class="sbar"><span class="sbar-l">${label}</span><div class="sbar-track"><div class="sbar-fill" style="width:${cap ? Math.min(100, (used / cap) * 100) : 0}%;background:${color}"></div></div><span class="sbar-n ${used > cap ? 'over' : ''}">${used}/${cap}</span></div>`;
  return `<div class="sbars">
    ${bar('煤+油', fuel.fuel_1 + fuel.fuel_2, c.coalOil, '#b06a33')}
    ${bar('垃圾', fuel.fuel_3, c.garbage, '#c49a2c')}
    ${bar('铀', fuel.fuel_4, c.uranium, '#b0402f')}
  </div>`;
}
function renderFuelTab() {
  const p = me();
  let html = `<div class="sec-head"><span>资源市场</span><span class="sec-sub">从最便宜端购买 · 越买越贵</span></div>`;
  html += FUELS.map(fuelRow).join('');
  html += `<div class="panel">
      <div class="panel-head"><span>我的燃料池</span><span class="panel-sub">${FUELS.map((f) => `${fuelShort(f)} ${p.fuel[f]}`).join(' · ')}</span></div>
      ${storageBars(p.plants, p.fuel)}
      <div class="cap-note">上限：煤+油 ${capsFor(p.plants).coalOil} · 垃圾 ${capsFor(p.plants).garbage} · 铀 ${capsFor(p.plants).uranium}（每座电厂可存 2×燃料需求）</div>
    </div>`;
  html += `<div class="panel"><div class="panel-head"><span>对手燃料</span></div>${S.players.filter((x) => x.id !== 'p1').map((o) => `<div class="opp-row"><span class="turn-dot" style="background:${colorOf(o.id)}"></span><b>${o.name}</b><span>${FUELS.filter((f) => o.fuel[f] > 0).map((f) => `${fuelShort(f)}${o.fuel[f]}`).join(' ') || '无燃料'}</span><span class="opp-money">${Art.coin()}${o.money}</span></div>`).join('')}</div>`;
  return html;
}

/* ---------- 页签：地图 ---------- */
function hull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}
function buildMapSvg() {
  const inPlay = (cid) => S.regionsInPlay.includes(G.cities[cid].region);
  const dOf = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ' Z';
  const smoothClosed = (pts) => {
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    let d = `M${m0[0].toFixed(1)} ${m0[1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], m = mid(p, pts[(i + 1) % n]);
      d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
    }
    return d + ' Z';
  };
  const seg = (s) => `M${s[0]} ${s[1]} L${s[2]} ${s[3]}`;
  const usD = smoothClosed(G.usOutline);
  const lakesD = (G.usLakes || []).map(smoothClosed);
  const neighborD = (G.neighbors || []).map(smoothClosed);

  /* 区域整块水彩：每区 7 个 Voronoi 单元（已裁在美国轮廓内），相邻区色块直接相接 */
  let fills = '';
  let regionNames = '';
  for (const rid of G.regionOrder) {
    const r = G.regions[rid];
    const on = S.regionsInPlay.includes(rid);
    const cells = (G.regionCells && G.regionCells[rid]) || [];
    for (const poly of cells) {
      if (poly.length < 3) continue;
      fills += `<path d="${dOf(poly)}" fill="${on ? r.color : r.color}" fill-opacity="${on ? 0.8 : 0.3}" stroke="${r.color}" stroke-width="${on ? 0.8 : 0.5}" stroke-opacity="${on ? 0.55 : 0.3}" stroke-linejoin="round"/>`;
    }
    const lab = G.regionLabels && G.regionLabels[rid];
    if (lab) {
      regionNames += `<text x="${lab[0]}" y="${lab[1] + 8}" text-anchor="middle" class="region-label ${on ? '' : 'off'}" style="fill:${on ? '#fff7e4' : '#f4ead2'};stroke:${on ? '#35261a' : '#7c6a52'}">${r.name}</text>`;
    }
  }
  const subD = (G.subEdges || []).map(seg).join(' ');
  const regD = (G.regionEdges || []).map(seg).join(' ');
  const decorSvg = (G.decor || []).map((d) => `<g transform="translate(${d.x} ${d.y}) scale(${d.s})" opacity=".52" pointer-events="none">
      <path d="M0 5 L0 0" stroke="#5a4630" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M0 -13 L6.5 -2 L-6.5 -2 Z" fill="#6f8a52" stroke="#3f5230" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M0 -19 L5 -9.5 L-5 -9.5 Z" fill="#7d995c" stroke="#3f5230" stroke-width="1.1" stroke-linejoin="round"/>
    </g>`).join('');

  /* 连接线 + 管道费用数字（数字牌画在最上层，任何节点/房屋/文字都不会盖住它） */
  let links = '';
  let costs = '';
  for (const l of G.links) {
    if (!inPlay(l.a) || !inPlay(l.b)) continue;
    const A = G.cities[l.a], B = G.cities[l.b];
    links += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="#463121" stroke-width="3" opacity=".62" stroke-linecap="round" ${l.cost === 0 ? 'stroke-dasharray="2 7"' : ''}/>`;
    if (l.mx != null && l.my != null) {
      const w = l.mw || (String(l.cost).length > 1 ? 23 : 18);
      costs += `<g class="link-cost ${l.cost === 0 ? 'zero' : ''}"><rect x="${(l.mx - w / 2).toFixed(1)}" y="${(l.my - 8).toFixed(1)}" width="${w}" height="16" rx="5.5" fill="#fff8e6" stroke="#6b4220" stroke-width="1.5" ${l.cost === 0 ? 'stroke-dasharray="3 2.5"' : ''}/><text x="${l.mx}" y="${(l.my + 4.2).toFixed(1)}" text-anchor="middle">${l.cost}</text></g>`;
    }
  }

  /* 城市节点与房屋（房屋居中压在节点上） */
  let nodes = '';
  for (const cid of Object.keys(G.cities)) {
    const c = G.cities[cid];
    const on = inPlay(cid);
    const houses = S.cities[cid].houses;
    const q = S.phase === 'BUILD' && activeId() === 'p1' ? buildQuote('p1', cid) : null;
    const buildable = q && q.ok;
    const sel = UI.selectedCity === cid;
    const fill = houses.length ? softOf(houses[0]) : '#fbf3df';
    const stroke = houses.length ? colorOf(houses[0]) : (on ? '#3f2f1e' : '#b9ab90');
    nodes += `<g class="city-node ${on ? '' : 'off'} ${sel ? 'sel' : ''}" onclick="Proto.clickCity('${cid}')">
      ${sel ? `<circle cx="${c.x}" cy="${c.y}" r="25" fill="rgba(169,60,44,.10)" stroke="${Art.COPPER}" stroke-width="3" stroke-dasharray="5 5"/>` : ''}
      ${buildable ? `<circle cx="${c.x}" cy="${c.y}" r="20" fill="rgba(63,125,79,.12)" stroke="#2f7d4f" stroke-width="2.8" stroke-dasharray="2 6" stroke-linecap="round"/>` : ''}
      <circle cx="${c.x}" cy="${c.y}" r="15" fill="none" stroke="${on ? '#b06a33' : '#b9ab90'}" stroke-width="1.6" opacity=".55"/>
      <circle cx="${c.x}" cy="${c.y}" r="10.5" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
      ${(() => { const n = houses.length, HW = 25.2, GAP = 16; const x0 = c.x - (HW + (n - 1) * GAP) / 2; return houses.map((pid, i) => `<g transform="translate(${(x0 + i * GAP).toFixed(1)}, ${(c.y - 10).toFixed(1)}) scale(0.9)">${Art.house(colorOf(pid))}</g>`).join(''); })()}
      <text x="${c.lx != null ? c.lx : c.x}" y="${c.ly != null ? c.ly : (c.y + 40).toFixed(1)}" text-anchor="${c.anchor || 'middle'}" class="city-label ${on ? '' : 'off'}">${c.name}</text>
    </g>`;
  }
  const compass = `<g transform="translate(922 648)" opacity=".7" pointer-events="none">
      <circle r="33" fill="rgba(251,243,223,.62)" stroke="#5a4126" stroke-width="1.6"/>
      <circle r="26" fill="none" stroke="#5a4126" stroke-width="1" stroke-dasharray="2 3.5"/>
      <path d="M0 -35 L7 -7 L35 0 L7 7 L0 35 L-7 7 L-35 0 L-7 -7 Z" fill="#f8efd9" stroke="#5a4126" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M0 -35 L7 -7 L0 0 Z" fill="#b06a33" stroke="#5a4126" stroke-width="1.2"/>
      <path d="M35 0 L7 7 L0 0 Z" fill="#b06a33" stroke="#5a4126" stroke-width="1.2" opacity=".7"/>
      <path d="M0 35 L-7 7 L0 0 Z" fill="#b06a33" stroke="#5a4126" stroke-width="1.2" opacity=".7"/>
      <path d="M-35 0 L-7 -7 L0 0 Z" fill="#b06a33" stroke="#5a4126" stroke-width="1.2"/>
      <circle r="4" fill="#c9983a" stroke="#5a4126" stroke-width="1.4"/>
      <text y="-43" text-anchor="middle" font-size="17" font-weight="700" fill="#5a4126" font-family="KaiTi, STKaiti, serif">北</text>
    </g>`;
  const frame = `<g pointer-events="none">
      <rect x="11" y="11" width="978" height="738" rx="14" fill="none" stroke="#7c441e" stroke-width="5" opacity=".5"/>
      <rect x="21" y="21" width="958" height="718" rx="9" fill="none" stroke="#7c441e" stroke-width="1.8" opacity=".45"/>
      <circle cx="26" cy="26" r="4.2" fill="#c9983a" stroke="#5a4126" stroke-width="1.6"/>
      <circle cx="974" cy="26" r="4.2" fill="#c9983a" stroke="#5a4126" stroke-width="1.6"/>
      <circle cx="26" cy="734" r="4.2" fill="#c9983a" stroke="#5a4126" stroke-width="1.6"/>
      <circle cx="974" cy="734" r="4.2" fill="#c9983a" stroke="#5a4126" stroke-width="1.6"/>
    </g>`;
  const z = UI.zoom || 1;
  return `<svg class="mapsvg" style="width:${Math.round(z * 100)}%" viewBox="0 0 1000 760" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="seaGlow" cx="50%" cy="46%" r="72%">
          <stop offset="0%" stop-color="#e6e5d2"/><stop offset="62%" stop-color="#d7d9c4"/><stop offset="100%" stop-color="#c4ccb8"/>
        </radialGradient>
        <linearGradient id="landFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f9f0da"/><stop offset="55%" stop-color="#f3e7c9"/><stop offset="100%" stop-color="#ecdbb6"/>
        </linearGradient>
        <filter id="stain" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="44"/></filter>
        <filter id="wobble" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        <filter id="grainMap" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="5" result="n"/>
          <feColorMatrix in="n" values="0 0 0 0 0.42 0 0 0 0 0.32 0 0 0 0 0.18 0 0 0 0.10 0"/>
        </filter>
        <clipPath id="usClip"><path d="${usD}"/></clipPath>
      </defs>
      <rect x="0" y="0" width="1000" height="760" fill="url(#seaGlow)"/>
      <g filter="url(#stain)" opacity=".55" pointer-events="none">
        <ellipse cx="150" cy="140" rx="220" ry="130" fill="#c4d2c0" opacity=".45"/>
        <ellipse cx="860" cy="640" rx="230" ry="140" fill="#bccbbd" opacity=".42"/>
        <ellipse cx="520" cy="400" rx="280" ry="160" fill="#e8d8b4" opacity=".32"/>
        <ellipse cx="760" cy="110" rx="170" ry="90" fill="#d8c8ac" opacity=".32"/>
      </g>
      ${neighborD.map((d) => `<path d="${d}" fill="#e9e0c8" stroke="#a4977c" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="7 5" opacity=".92" pointer-events="none"/>`).join('')}
      <path d="${usD}" fill="none" stroke="#9fb6a6" stroke-width="18" stroke-linejoin="round" opacity=".42" pointer-events="none"/>
      <path d="${usD}" fill="none" stroke="#bccdbd" stroke-width="8" stroke-linejoin="round" opacity=".5" pointer-events="none"/>
      <path d="${usD}" fill="url(#landFill)"/>
      <g clip-path="url(#usClip)">
        <g filter="url(#wobble)">
          ${fills}
          <path d="${subD}" fill="none" stroke="#463121" stroke-width="1.3" stroke-opacity=".2" stroke-dasharray="4 5" stroke-linecap="round" pointer-events="none"/>
          <path d="${regD}" fill="none" stroke="#33241a" stroke-width="9" stroke-opacity=".14" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>
          <path d="${regD}" fill="none" stroke="#33241a" stroke-width="3.4" stroke-opacity=".72" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>
        </g>
        <g filter="url(#wobble)" pointer-events="none">${decorSvg}</g>
        <path d="${usD}" fill="none" stroke="#7c5a34" stroke-width="18" opacity=".14" stroke-linejoin="round" pointer-events="none"/>
      </g>
      <path d="${usD}" fill="none" stroke="#33241a" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>
      ${lakesD.map((d) => `<path d="${d}" fill="#cfdcd2" stroke="#33241a" stroke-width="2.4" stroke-linejoin="round" pointer-events="none"/>`).join('')}
      ${regionNames}
      <g filter="url(#wobble)" pointer-events="none">${links}</g>
      <g>${nodes}</g>
      <g>${costs}</g>
      <rect x="0" y="0" width="1000" height="760" filter="url(#grainMap)" opacity=".5" pointer-events="none"/>
      ${compass}${frame}
  </svg>`;
}
function renderMapTab() {
  const humanBuild = S.phase === 'BUILD' && activeId() === 'p1';
  const hint = humanBuild ? '点击绿色虚线圈的城市建造' : (S.phase === 'BUILD' ? `等待 ${player(activeId()).name} 铺设…` : '点击城市查看详情');
  return `<div class="map-wrap">
    <div class="map-tools">
      <button class="tool-btn" onclick="Proto.zoom(-1)">${Art.icon('minus')}</button>
      <button class="tool-btn" onclick="Proto.zoom(1)">${Art.icon('plus')}</button>
      <button class="tool-btn wide" onclick="Proto.zoom(0)">复位</button>
      <span class="map-hint">${Math.round((UI.zoom || 1) * 100)}% · 可拖动地图 · ${hint}</span>
    </div>
    <div class="map-scroll" id="map-scroll" onpointerdown="Proto.mapDown(event)" onpointermove="Proto.mapMove(event)" onpointerup="Proto.mapUp(event)" onpointercancel="Proto.mapUp(event)">${buildMapSvg()}</div>
    <div class="legend regions">${S.regionsInPlay.map((rid) => `<span><i class="lg wash" style="background:${G.regions[rid].color};border-color:#33241a"></i>${G.regions[rid].name}</span>`).join('')}</div>
    <div class="legend">
      <span><i class="lg dot me"></i>我的城市</span>
      <span><i class="lg dot"></i>空城</span>
      <span><i class="lg ring"></i>可建造</span>
      <span><i class="lg line"></i>连接线</span>
      <span><i class="lg num">12</i>管道费用</span>
    </div>
  </div>`;
}

/* ---------- 页签：公司 ---------- */
function renderCompanyTab() {
  const p = me();
  const best = maxPowerable(p.plants, p.fuel);
  const cities = playerCities('p1');
  let html = `<div class="panel company-card">
      <div class="cc-head"><span class="turn-dot big" style="background:${colorOf('p1')}"></span><b>我的公司 · ${p.name}</b><span class="cc-round">${stepLabel(S.step)}</span></div>
      <div class="cc-stats">
        <div><span>现金</span><b>${Art.coin()} ${p.money}</b></div>
        <div><span>城市</span><b>${cities.length}</b></div>
        <div><span>电厂</span><b>${p.plants.length}/${variant().maxPlants}</b></div>
        <div><span>可供电</span><b class="hl">${Math.min(best.powered, cities.length)} 城</b></div>
      </div>
    </div>`;
  html += `<div class="sec-head"><span>我的电厂与燃料</span><span class="sec-sub">储存上限 ${capsFor(p.plants).coalOil} 煤油 / ${capsFor(p.plants).garbage} 垃圾 / ${capsFor(p.plants).uranium} 铀</span></div>`;
  html += p.plants.length ? `<div class="splant-list">${p.plants.slice().sort((a, b) => a - b).map((n) => smallPlant(n, `<span class="sp-fuel">${FUELS.filter((f) => p.fuel[f] > 0).map((f) => `${fuelShort(f)}${p.fuel[f]}`).join(' ') || '—'}</span>`)).join('')}</div>` : `<div class="empty">还没有电厂</div>`;
  html += `<div class="sec-head"><span>我的城市（${cities.length}）</span></div>`;
  html += cities.length ? `<div class="city-chips">${cities.map((cid) => `<span class="city-chip" style="border-color:${colorOf('p1')}">${G.cities[cid].name}</span>`).join('')}</div>` : `<div class="empty">还没有城市，去地图页签开网</div>`;
  html += `<div class="sec-head"><span>对手</span></div>`;
  html += S.players.filter((x) => x.id !== 'p1').map((o) => {
    const oc = playerCities(o.id);
    return `<div class="panel opp-card">
      <div class="panel-head"><span><span class="turn-dot" style="background:${colorOf(o.id)}"></span> <b>${o.name}</b></span><span class="panel-sub">${Art.coin()}${o.money} · 城市 ${oc.length} · 电厂 ${o.plants.length}</span></div>
      <div class="opp-detail">电厂：${o.plants.length ? o.plants.slice().sort((a, b) => a - b).map((n) => `${n} 号(${kindLabel(G.plants[n].kind)}→${G.plants[n].capacity})`).join('、') : '无'}</div>
      <div class="opp-detail">燃料：${FUELS.filter((f) => o.fuel[f] > 0).map((f) => `${fuelShort(f)}${o.fuel[f]}`).join(' ') || '无'} · 城市：${oc.length ? oc.map((cid) => G.cities[cid].name).join('、') : '无'}</div>
    </div>`;
  }).join('');
  return html;
}

/* ---------- 底部行动条 ---------- */
function renderActionBar() {
  if (S.phase === 'GAME_OVER') return '';
  const aid = activeId();
  const human = aid === 'p1';
  if (!human) {
    return `<div class="actionbar waiting"><span class="wait-dot"></span><span>等待 ${aid ? player(aid).name : ''} ${aid && player(aid).isBot ? '托管行动' : '行动'}中…</span></div>`;
  }
  if (S.phase === 'AUCTION') {
    const label = S.phase2.auction ? (S.phase2.auction.currentBidder === 'p1' ? '出价 / 放弃出价' : '查看竞拍') : '提名并开价';
    return `<div class="actionbar"><button class="primary" onclick="Proto.openAuctionDrawer()">${label}</button></div>`;
  }
  if (S.phase === 'AUCTION_DISCARD') return `<div class="actionbar"><button class="primary" onclick="Proto.openDrawer('discardPlant')">选择弃置的电厂</button></div>`;
  if (S.phase === 'DISCARD_FUEL') return `<div class="actionbar"><button class="primary" onclick="Proto.openDrawer('discardFuel')">退回燃料</button></div>`;
  if (S.phase === 'BUY_FUEL') return `<div class="actionbar"><button class="primary ghost" onclick="Proto.endBuy()">结束采购</button></div>`;
  if (S.phase === 'BUILD') return `<div class="actionbar"><button class="primary ghost" onclick="Proto.endBuild()">结束铺设</button></div>`;
  if (S.phase === 'BUREAUCRACY') return `<div class="actionbar"><button class="primary" onclick="Proto.openDrawer('power')">选择发电方案</button></div>`;
  return '';
}

/* ---------- 抽屉 ---------- */
function sheet(title, body, opts) {
  opts = opts || {};
  return `<div class="sheet-mask" onclick="Proto.maskClick(event)"></div>
    <div class="sheet ${opts.tall ? 'tall' : ''}">
      <div class="sheet-head"><b>${title}</b><button class="sheet-x" onclick="Proto.closeDrawer()">${Art.icon('close')}</button></div>
      <div class="sheet-body">${body}</div>
    </div>`;
}
function renderDrawer() {
  const d = UI.drawer;
  if (!d || S.phase === 'GAME_OVER') return '';
  if (d === 'nominate') return sheet('提名电厂', nominateBody());
  if (d === 'bid') return sheet('出价', bidBody());
  if (d === 'discardPlant') return sheet('电厂已满，选择弃置一座', discardPlantBody());
  if (d === 'discardFuel') return sheet('燃料超出储存上限', discardFuelBody());
  if (d === 'city') return UI.selectedCity ? sheet(cityTitle(), cityBody()) : '';
  if (d === 'power') return sheet('选择运行的电厂', powerBody(), { tall: true });
  return '';
}
function nominateBody() {
  const p = me();
  const cur = currentMarket();
  const rows = cur.map((n) => {
    const d = G.plants[n];
    const ok = n <= p.money;
    return `<div class="pick-row ${UI.nominatePick === n ? 'on' : ''} ${ok ? '' : 'off'}" onclick="Proto.pickNominate(${n})">
      <span class="radio"></span>
      <span class="pick-num">${n}</span>
      <span class="pick-main"><b>${plantNeed(d)}</b><i>可供 ${d.capacity} 城 · ${plantStoreTxt(d)}</i></span>
      <span class="pick-price">底价 ${n}</span>
    </div>`;
  }).join('');
  const pick = UI.nominatePick;
  const bid = UI.nominateBid != null ? UI.nominateBid : pick;
  return `<div class="sheet-note">选一座当前市场的电厂并开价（≥ 底价、≤ 现金 ${p.money}）。若你是最后一位有资格的玩家，可按开价直接成交。</div>
    <div class="pick-list">${rows || '<div class="empty">现金不足，无法提名任何电厂</div>'}</div>
    <div class="stepper-row">
      <span class="step-label">开价</span>
      <button class="step-btn" onclick="Proto.nominateStep(-1)">${Art.icon('minus')}</button>
      <span class="step-val">${bid != null ? bid : '—'}</span>
      <button class="step-btn" onclick="Proto.nominateStep(1)">${Art.icon('plus')}</button>
      <span class="step-hint">底价 ${pick != null ? pick : '—'} · 现金 ${p.money}</span>
    </div>
    <div class="sheet-actions">
      <button class="primary" ${pick == null || bid == null ? 'disabled' : ''} onclick="Proto.doNominate()">提名并开价</button>
      <button class="ghost" ${S.round === 1 ? 'disabled' : ''} onclick="Proto.doAuctionPass()">放弃提名</button>
    </div>
    ${S.round === 1 ? '<div class="sheet-foot">首回合必须买一座电厂，不能放弃提名</div>' : ''}`;
}
function bidBody() {
  const a = S.phase2.auction; if (!a) return '';
  const p = me();
  const d = G.plants[a.plantNumber];
  const min = a.highestBid + 1;
  const v = Math.max(min, Math.min(p.money, UI.bidValue != null ? UI.bidValue : min));
  UI.bidValue = v;
  const lead = a.highestBidder === 'p1';
  return `<div class="bid-top">
      ${plantCard(a.plantNumber, { cls: 'mini' })}
      <div class="bid-info">
        <div class="bid-line">当前最高 <b>${a.highestBid}</b> 电力币</div>
        <div class="bid-line">领先：<span class="turn-dot" style="background:${colorOf(a.highestBidder)}"></span>${lead ? '你' : player(a.highestBidder).name}</div>
        <div class="bid-line muted">${plantNeed(d)} · 可供 ${d.capacity} 城</div>
      </div>
    </div>
    <div class="stepper-row">
      <span class="step-label">我的出价</span>
      <button class="step-btn" onclick="Proto.bidStep(-1)">${Art.icon('minus')}</button>
      <span class="step-val">${v}</span>
      <button class="step-btn" onclick="Proto.bidStep(1)">${Art.icon('plus')}</button>
      <span class="step-hint">≥ ${min} · 现金 ${p.money}</span>
    </div>
    <div class="sheet-actions">
      <button class="primary" ${v > p.money ? 'disabled' : ''} onclick="Proto.doBid()">出价 ${v}</button>
      <button class="ghost" onclick="Proto.doBidPass()">放弃出价</button>
    </div>
    <div class="sheet-foot">放弃后本场拍卖不能再出价，但仍可参加后面的拍卖（除非已放弃本轮提名）。</div>`;
}
function discardPlantBody() {
  const pd = S.pendingDiscardPlant; if (!pd) return '';
  const p = me();
  const rows = p.plants.slice().sort((a, b) => a - b).map((n) => {
    const isNew = n === pd.newPlantNumber;
    const d = G.plants[n];
    return `<div class="pick-row ${isNew ? 'off' : ''} ${UI.discardPick === n ? 'on' : ''}" onclick="${isNew ? '' : `Proto.pickDiscardPlant(${n})`}">
      <span class="radio"></span>
      <span class="pick-num">${n}</span>
      <span class="pick-main"><b>${plantNeed(d)}</b><i>可供 ${d.capacity} 城 · ${plantStoreTxt(d)}</i></span>
      <span class="pick-price">${isNew ? '新购 · 不可弃' : '原有'}</span>
    </div>`;
  }).join('');
  return `<div class="sheet-note">你已拥有上限 ${variant().maxPlants} 座电厂，新买的 ${pd.newPlantNumber} 号必须保留，请从原有电厂中弃置一座（被弃置的电厂移出游戏）。</div>
    <div class="pick-list">${rows}</div>
    <div class="sheet-actions"><button class="primary" ${UI.discardPick == null ? 'disabled' : ''} onclick="Proto.doDiscardPlant()">确认弃置</button></div>`;
}
function discardFuelBody() {
  const p = me();
  const ret = UI.fuelReturn || {};
  const remain = {}; FUELS.forEach((f) => (remain[f] = p.fuel[f] - (ret[f] || 0)));
  const ok = feasible(p.plants, remain);
  const totalRet = FUELS.reduce((s, f) => s + (ret[f] || 0), 0);
  const rows = FUELS.map((f) => `<div class="stepper-row slim">
      <span class="f-icon sm" style="background:${G.fuels.find((x) => x.id === f).soft};border-color:${G.fuels.find((x) => x.id === f).color}">${Art.fuelIcon(f)}</span>
      <span class="step-label">${fuelLabel(f)}</span>
      <span class="step-hint">持有 ${p.fuel[f]}</span>
      <button class="step-btn" onclick="Proto.fuelReturnStep('${f}',-1)">${Art.icon('minus')}</button>
      <span class="step-val">${ret[f] || 0}</span>
      <button class="step-btn" onclick="Proto.fuelReturnStep('${f}',1)">${Art.icon('plus')}</button>
    </div>`).join('');
  return `<div class="sheet-note">弃置电厂后，你的燃料超出了剩余电厂的储存上限。请退回多余燃料到供应堆（不是市场），剩余燃料满足上限后即可确认。</div>
    ${storageBars(p.plants, remain)}
    <div class="pick-list">${rows}</div>
    <div class="sheet-actions">
      <button class="primary" ${!ok || totalRet === 0 ? 'disabled' : ''} onclick="Proto.doDiscardFuel()">确认退回（${totalRet} 个）</button>
    </div>
    <div class="sheet-foot">${ok ? '当前剩余燃料已满足储存上限' : '当前剩余燃料仍超出上限，继续退回'}</div>`;
}
function cityTitle() {
  const c = G.cities[UI.selectedCity];
  return `${c.name} · ${G.regions[c.region].name}`;
}
function cityBody() {
  const cid = UI.selectedCity;
  const c = G.cities[cid];
  const q = buildQuote('p1', cid);
  const p = me();
  const canBuild = S.phase === 'BUILD' && activeId() === 'p1';
  const houseIcons = Array.from({ length: slotLimit() }, (_, i) => {
    const h = S.cities[cid].houses[i];
    return h ? `<span class="slot-house" style="border-color:${colorOf(h)}">${Art.house(colorOf(h))}</span>` : `<span class="slot-house empty"></span>`;
  }).join('');
  const pathText = q.linkCost > 0 ? (() => {
    const my = playerCities('p1');
    const ti = S._pathIdx[cid];
    let bestC = null, bestD = Infinity;
    for (const mc of my) { const ci = S._pathIdx[mc]; if (ci != null && S._dist[ci][ti] < bestD) { bestD = S._dist[ci][ti]; bestC = mc; } }
    return bestC ? `最短连接：${G.cities[bestC].name} → ${c.name}，费用 ${q.linkCost}` : '';
  })() : '';
  return `<div class="city-head">
      <div class="city-slots">${houseIcons}<span class="slot-note">${stepLabel(S.step)}可建 ${slotLimit()} 座</span></div>
      <div class="city-region" style="color:${G.regions[c.region].color}">${G.regions[c.region].name}${q.inPlay ? '' : '（不在本局）'}</div>
    </div>
    <div class="cost-table">
      <div><span>建筑位（第 ${q.slot + 1} 座）</span><b>${q.houseCost}</b></div>
      <div><span>连接费用${q.linkCost === 0 && !playerCities('p1').length ? '（建立起点网络）' : ''}</span><b>${q.linkCost}</b></div>
      ${pathText ? `<div class="cost-sub">${pathText}</div>` : ''}
      <div class="cost-total"><span>合计</span><b>${q.total} 电力币</b></div>
      <div class="cost-cash"><span>现金 ${p.money} → ${p.money - q.total}</span></div>
    </div>
    ${canBuild
      ? (q.ok
        ? `<div class="sheet-actions"><button class="primary" onclick="Proto.doBuild()">确认建造</button><button class="ghost" onclick="Proto.closeDrawer()">取消</button></div>`
        : `<div class="sheet-foot warn">不能建造：${q.reasons.join('、')}</div><div class="sheet-actions"><button class="ghost" onclick="Proto.closeDrawer()">关闭</button></div>`)
      : `<div class="sheet-foot">${q.inPlay ? (q.ok ? `若轮到你铺设，需 ${q.total} 电力币` : '当前不可建造：' + q.reasons.join('、')) : '该区域不在本局游戏中'}</div>
         <div class="sheet-actions"><button class="ghost" onclick="Proto.closeDrawer()">关闭</button></div>`}`;
}
function powerBody() {
  const p = me();
  if (!UI.powerPick) UI.powerPick = p.plants.slice();
  const enabled = p.plants.filter((n) => UI.powerPick.includes(n));
  const best = maxPowerable(enabled, p.fuel);
  const planMap = {}; best.plan.forEach((it) => (planMap[it.plantNumber] = it.fuel));
  const cities = cityCount('p1');
  const powered = Math.min(best.powered, cities);
  const income = G.payment[Math.min(powered, 20)];
  const rows = p.plants.slice().sort((a, b) => a - b).map((n) => {
    const d = G.plants[n];
    const on = UI.powerPick.includes(n);
    const f = planMap[n];
    const fuelTxt = d.kind === 'eco' ? '免燃料' : (f ? Object.keys(f).map((k) => `${fuelLabel(k)}×${f[k]}`).join(' + ') : `需要 ${kindLabel(d.kind)}×${d.fuelCost}`);
    return `<div class="pick-row power-row ${on ? 'on' : ''}" onclick="Proto.togglePowerPlant(${n})">
      <span class="check ${on ? 'on' : ''}">${on ? Art.icon('check') : ''}</span>
      <span class="pick-num">${n}</span>
      <span class="pick-main"><b>${plantNeed(d)} → ${d.capacity} 城</b><i>${fuelTxt}</i></span>
      <span class="pick-price">存 ${FUELS.filter((x) => p.fuel[x] > 0).map((x) => `${fuelShort(x)}${p.fuel[x]}`).join(' ') || '—'}</span>
    </div>`;
  }).join('');
  return `<div class="sheet-note">勾选要运行的电厂（自动按现有燃料给出最优配比）。发电后燃料退回供应堆；收入按可供电城市数查表。</div>
    <div class="pick-list">${rows || '<div class="empty">没有电厂</div>'}</div>
    <div class="power-preview">
      <div><span>可供</span><b>${best.powered} 城</b></div>
      <div><span>拥有城市</span><b>${cities}</b></div>
      <div><span>实际供电</span><b class="hl">${powered} 城</b></div>
      <div><span>收入</span><b class="hl">${Art.coin()} ${income}</b></div>
    </div>
    <div class="sheet-actions">
      <button class="primary" onclick="Proto.doPower()">确认发电（供 ${powered} 城，+${income}）</button>
      <button class="ghost" onclick="Proto.skipPower()">不发电（拿 10）</button>
    </div>`;
}

/* ---------- 结算 / 规则 ---------- */
function renderResult() {
  const rows = S.rankings || [];
  const medal = ['#d2a32e', '#9aa4ad', '#b06a33'];
  return `<div class="result-overlay">
      <div class="result-card">
        <div class="result-burst">${Art.bolt()}</div>
        <div class="result-title">对局结束</div>
        <div class="result-sub">按「可供电城市数」结算 · 第 ${S.round} 回合</div>
        <div class="rank-list">${rows.map((r, i) => `<div class="rank-row ${r.id === 'p1' ? 'me' : ''}">
            <span class="rank-no" style="background:${r.rank <= 3 ? medal[r.rank - 1] : '#b9ad9b'}">${r.rank}</span>
            <span class="turn-dot" style="background:${colorOf(r.id)}"></span>
            <span class="rank-name">${r.id === 'p1' ? '你' : r.name}</span>
            <span class="rank-score"><b>${r.powered}</b> 城</span>
            <span class="rank-detail">城市 ${r.cities} · 现金 ${r.money}</span>
          </div>`).join('')}</div>
        <div class="result-note">终局不消耗燃料、不发收入；可供电城市数由当前电厂与燃料池计算。</div>
        <div class="result-actions">
          <button class="primary" onclick="Proto.newGame(3)">再来一局（3 人）</button>
          <button class="ghost" onclick="Proto.newGame(2)">2 人局</button>
          <button class="ghost" onclick="Proto.newGame(4)">4 人局</button>
        </div>
      </div>
    </div>`;
}
function renderRules() {
  const rows = S ? S.logs.slice(0, 14).map((l) => `<div class="log-row ${l.kind}"><span class="log-r">R${l.round}</span><span>${l.text}</span></div>`).join('') : '';
  return `<div class="sheet-mask" onclick="Proto.closeRules()"></div>
    <div class="sheet tall rules-sheet">
      <div class="sheet-head"><b>规则速览 & 对局记录</b><button class="sheet-x" onclick="Proto.closeRules()">${Art.icon('close')}</button></div>
      <div class="sheet-body">
        <div class="rule-block">
          <h4>每回合 5 个阶段</h4>
          <ol class="rule-list">
            <li><b>确定顺序</b>：城市多者先；并列比最高编号电厂（首回合随机）</li>
            <li><b>竞拍电厂</b>：提名并开价 ≥ 编号；顺时针加价；每人每回合最多买 1 座（首回合必须买）</li>
            <li><b>采购燃料</b>（逆序）：从最便宜端买，越买越贵；受「2×燃料需求」储存上限约束</li>
            <li><b>铺设城市</b>（逆序）：建筑位 10/15/20 + 到己方城市的最短连接费用；可穿城不可穿越未入选区域</li>
            <li><b>发电结算</b>：选运行的电厂 → 按供电城市数查表拿钱；随后补充燃料、更新电厂市场</li>
          </ol>
        </div>
        <div class="rule-block">
          <h4>三个阶段（Step）</h4>
          <div class="rule-p">阶段一：每城 1 座房屋（10）。阶段二：有人达 7 城（2 人 10 城）后开启，每城 2 座（第 2 座 15）。阶段三：抽到阶段三标记卡后开启，市场只剩 6 座全部可拍，每城 3 座（第 3 座 20）。</div>
        </div>
        <div class="rule-block">
          <h4>收入表（供电城市 → 电力币）</h4>
          <div class="pay-table">${G.payment.map((v, i) => `<span><i>${i}</i><b>${v}</b></span>`).join('')}</div>
        </div>
        <div class="rule-block">
          <h4>淘汰与终局</h4>
          <div class="rule-p">当前市场出现编号 ≤ 场上最高城市数的电厂时立即淘汰补牌。有人达到终局城市数（2 人 21 / 3 人 17 / 4 人 17）后，阶段四结束即终局；按可供电城市数 → 现金 → 城市数排名。</div>
        </div>
        <div class="rule-block">
          <h4>对局记录</h4>
          <div class="log-list">${rows || '<div class="empty">暂无记录</div>'}</div>
        </div>
      </div>
    </div>`;
}

/* ---------- 主渲染 ---------- */
function render() {
  const phone = document.getElementById('phone');
  if (!phone) return;
  if (!S) { phone.innerHTML = '<div class="boot">点击左侧「开一局」开始</div>'; return; }
  let tabHtml = '';
  if (UI.tab === 'plants') tabHtml = renderPlantsTab();
  else if (UI.tab === 'fuel') tabHtml = renderFuelTab();
  else if (UI.tab === 'map') tabHtml = renderMapTab();
  else tabHtml = renderCompanyTab();
  phone.innerHTML = `<div class="screen">
      ${renderTop()}
      ${UI.banner ? `<div class="banner">${UI.banner}</div>` : ''}
      ${renderTabs()}
      <div class="content" id="content">${tabHtml}</div>
      ${renderActionBar()}
      ${renderDrawer()}
      ${S.phase === 'GAME_OVER' && !UI.rulesOpen ? renderResult() : ''}
      ${UI.rulesOpen ? renderRules() : ''}
      ${UI.toast ? `<div class="toast">${UI.toast}</div>` : ''}
    </div>`;
  const content = document.getElementById('content');
  if (content && UI._scroll != null) content.scrollTop = UI._scroll;
  const ms = document.getElementById('map-scroll');
  if (ms) {
    let center = UI._mapCenter;
    if (center == null) {
      const cs = Object.keys(G.cities).filter((cid) => S.regionsInPlay.includes(G.cities[cid].region));
      const xs = cs.map((cid) => G.cities[cid].x);
      center = (Math.min(...xs) + Math.max(...xs)) / 2 / 1000;
    }
    ms.scrollLeft = Math.max(0, center * ms.scrollWidth - ms.clientWidth / 2);
    if (UI._mapTop != null) ms.scrollTop = UI._mapTop;
    ms.addEventListener('scroll', () => {
      UI._mapCenter = (ms.scrollLeft + ms.clientWidth / 2) / Math.max(1, ms.scrollWidth);
      UI._mapTop = ms.scrollTop;
    }, { passive: true });
  }
}

/* ============================================================
   五、交互入口（Proto）
   ============================================================ */
function act(fn) {
  if (SIM) return;
  const content = document.getElementById('content');
  UI._scroll = content ? content.scrollTop : null;
  fn();
}
const Proto = {
  state() { return S; },
  newGame(n) {
    SIM = false;
    UI = freshUi();
    setup(n || 3);
    UI.tab = 'plants';
    afterChange();
  },
  setTab(t) {
    UI.tab = t; UI._scroll = 0;
    if (UI.drawer === 'city') { UI.selectedCity = null; UI.drawer = null; }
    const info = decisionInfo();
    if (info && info.human && t === info.tab && info.drawer) UI.drawer = info.drawer;
    else UI.drawer = null;
    render();
  },
  openRules() { UI.rulesOpen = true; render(); },
  closeRules() { UI.rulesOpen = false; render(); },
  closeDrawer() {
    // 任何抽屉都可随时收起（待做的决定保留在引擎里，可用底部按钮或对应页签重新打开）
    UI.selectedCity = null; UI.drawer = null; render();
  },
  openDrawer(d) { UI.drawer = d; render(); },
  openAuctionDrawer() { UI.drawer = S.phase2.auction ? 'bid' : 'nominate'; render(); },
  maskClick() { Proto.closeDrawer(); },
  /* 地图拖动（鼠标/触摸均可；点在城市节点上不启动拖动，保证点击城市有效） */
  mapDown(e) {
    const el = document.getElementById('map-scroll');
    if (!el || e.target.closest('.city-node')) return;
    mapDrag = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop, id: e.pointerId };
    el.classList.add('dragging');
    if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (_) {} }
  },
  mapMove(e) {
    if (!mapDrag || mapDrag.id !== e.pointerId) return;
    const el = document.getElementById('map-scroll');
    if (!el) return;
    el.scrollLeft = mapDrag.sl - (e.clientX - mapDrag.x);
    el.scrollTop = mapDrag.st - (e.clientY - mapDrag.y);
  },
  mapUp(e) {
    if (!mapDrag) return;
    const el = document.getElementById('map-scroll');
    if (el) el.classList.remove('dragging');
    mapDrag = null;
  },
  /* 拍卖 */
  pickNominate(n) { UI.nominatePick = n; UI.nominateBid = Math.max(n, Math.min(me().money, n)); render(); },
  nominateStep(d) { if (UI.nominatePick == null) return; const min = UI.nominatePick, max = me().money; UI.nominateBid = Math.max(min, Math.min(max, (UI.nominateBid || min) + d)); render(); },
  doNominate() { if (UI.nominatePick == null) return; nominate('p1', UI.nominatePick, UI.nominateBid || UI.nominatePick); },
  doAuctionPass() { auctionPass('p1'); },
  bidStep(d) { const a = S.phase2.auction; if (!a) return; UI.bidValue = Math.max(a.highestBid + 1, Math.min(me().money, (UI.bidValue || a.highestBid + 1) + d)); render(); },
  doBid() { const a = S.phase2.auction; if (!a) return; bid('p1', UI.bidValue || a.highestBid + 1); },
  doBidPass() { bidPass('p1'); },
  /* 弃厂 / 退料 */
  pickDiscardPlant(n) { UI.discardPick = n; render(); },
  doDiscardPlant() { if (UI.discardPick == null) return; discardPlant('p1', UI.discardPick); UI.discardPick = null; },
  fuelReturnStep(f, d) { const cur = (UI.fuelReturn[f] || 0) + d; UI.fuelReturn[f] = Math.max(0, Math.min(me().fuel[f], cur)); render(); },
  doDiscardFuel() { const ret = UI.fuelReturn; UI.fuelReturn = {}; discardFuel('p1', ret); },
  /* 买燃料 */
  openFuelBuy(f) { UI.fuelBuy = { fuel: f, count: 1 }; render(); },
  fuelBuyStep(d) { if (!UI.fuelBuy) return; const stock = S.fuelMarket[UI.fuelBuy.fuel]; let maxN = 0; for (let c = 1; c <= stock; c++) { const nf = { ...me().fuel }; nf[UI.fuelBuy.fuel] += c; if (buyCost(UI.fuelBuy.fuel, stock, c) <= me().money && feasible(me().plants, nf)) maxN = c; else break; } UI.fuelBuy.count = Math.max(1, Math.min(Math.max(1, maxN), (UI.fuelBuy.count || 1) + d)); render(); },
  cancelFuelBuy() { UI.fuelBuy = null; render(); },
  doBuyFuel() { if (!UI.fuelBuy) return; const fb = UI.fuelBuy; if (buyFuel('p1', fb.fuel, fb.count)) { UI.fuelBuy = null; render(); } },
  endBuy() { endBuy('p1'); },
  /* 建城 */
  clickCity(cid) {
    if (S.phase === 'BUILD' && activeId() !== 'p1') {
      UI.toast = `${G.cities[cid].name} · 等待 ${player(activeId()).name} 铺设`;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { UI.toast = null; render(); }, 1500); render(); return;
    }
    UI.selectedCity = cid; UI.tab = 'map'; UI.drawer = 'city'; render();
  },
  doBuild() { if (!UI.selectedCity) return; buildCity('p1', UI.selectedCity); },
  endBuild() { endBuild('p1'); },
  zoom(d) {
    const el = document.getElementById('map-scroll');
    if (el) { UI._mapCenter = (el.scrollLeft + el.clientWidth / 2) / Math.max(1, el.scrollWidth); UI._mapTop = el.scrollTop; }
    if (d === 0) { UI.zoom = 1.9; UI._mapCenter = null; UI._mapTop = 0; } else UI.zoom = Math.max(1, Math.min(3, Math.round(((UI.zoom || 1.9) + d * 0.25) * 100) / 100));
    render();
  },
  /* 发电 */
  togglePowerPlant(n) { if (!UI.powerPick) UI.powerPick = me().plants.slice(); if (UI.powerPick.includes(n)) UI.powerPick = UI.powerPick.filter((x) => x !== n); else UI.powerPick.push(n); render(); },
  doPower() { const enabled = me().plants.filter((n) => UI.powerPick.includes(n)); const best = maxPowerable(enabled, me().fuel); UI.powerPick = null; power('p1', best.plan); },
  skipPower() { UI.powerPick = null; power('p1', []); },
  /* ---------- 导览：演示特定界面状态（仅原型用） ---------- */
  demoNominate() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    S.order = ['p1'].concat(S.order.filter((x) => x !== 'p1'));
    S.phase2.cursor = 'p1';
    afterChange();
  },
  demoBid() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    S.order = ['p2', 'p1', ...S.order.filter((x) => x !== 'p1' && x !== 'p2')];
    S.phase2.cursor = 'p2';
    SIM = true;
    nominate('p2', 6, 6);
    SIM = false;
    UI = freshUi();
    afterChange();
  },
  demoDiscardPlant() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    const p = player('p1');
    p.plants = [3, 8, 24]; p.money = 62;
    S.phase = 'AUCTION_DISCARD';
    S.pendingDiscardPlant = { playerId: 'p1', newPlantNumber: 24 };
    afterChange();
  },
  demoDiscardFuel() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    const p = player('p1');
    p.plants = [8, 20, 24];
    p.fuel = { fuel_1: 12, fuel_2: 0, fuel_3: 4, fuel_4: 2 };
    S.phase = 'DISCARD_FUEL';
    S.pendingDiscardFuel = { playerId: 'p1' };
    afterChange();
  },
  demoCity() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    const p = player('p1');
    p.plants = [3, 4, 5]; p.money = 78;
    const rc = G.regions[S.regionsInPlay[0]].cities;
    S.cities[rc[0]].houses = ['p1'];
    S.cities[rc[1]].houses = ['p1'];
    S.order = ['p1', ...S.order.filter((x) => x !== 'p1')];
    S.phase = 'BUILD'; S.activeIndex = 0;
    computePaths();
    const qs = Object.keys(S.cities).map((cid) => buildQuote('p1', cid)).filter((q) => q && q.ok).sort((a, b) => a.total - b.total || a.cityId.localeCompare(b.cityId));
    UI.tab = 'map'; UI.selectedCity = qs.length ? qs[0].cityId : null;
    afterChange();
  },
  demoPower() {
    SIM = false; clearTimeout(botTimer); UI = freshUi(); setup(3);
    const p = player('p1');
    p.plants = [20, 24, 13];
    p.fuel = { fuel_1: 4, fuel_2: 0, fuel_3: 2, fuel_4: 0 };
    ['city_05', 'city_07', 'city_13', 'city_06', 'city_23', 'city_24'].forEach((cid) => (S.cities[cid].houses = ['p1']));
    S.order = ['p1', ...S.order.filter((x) => x !== 'p1')];
    S.phase = 'BUREAUCRACY'; S.activeIndex = 0;
    afterChange();
  },
  demoRules() {
    SIM = true; clearTimeout(botTimer); UI = freshUi();
    setup(3);
    S.players.forEach((p) => (p.isBot = true));
    let guard = 0;
    while (S.phase !== 'GAME_OVER' && guard++ < 6000 && S.round <= 80) { const pid = activeId(); if (!pid) break; botDecide(pid); } if (S.phase !== 'GAME_OVER') gameOver();
    SIM = false;
    UI.tab = 'company'; UI.drawer = null; UI.banner = null; UI.rulesOpen = true;
    render();
  },
  /* 预览结算（全部托管跑完一局） */
  demoResult(n) {
    SIM = true; clearTimeout(botTimer); UI = freshUi();
    setup(n || 3);
    S.players.forEach((p) => (p.isBot = true));
    let guard = 0;
    while (S.phase !== 'GAME_OVER' && guard++ < 6000 && S.round <= 80) { const pid = activeId(); if (!pid) break; botDecide(pid); } if (S.phase !== 'GAME_OVER') gameOver();
    SIM = false;
    UI.tab = 'company'; UI.drawer = null; UI.banner = null;
    render();
  },
  /* 同步模拟（用于自检：全部玩家托管跑完一局） */
  simulate(n) {
    SIM = true; clearTimeout(botTimer); UI = freshUi();
    setup(n || 3);
    S.players.forEach((p) => (p.isBot = true));
    let actions = 0;
    while (S.phase !== 'GAME_OVER' && actions < 20000 && S.round <= 120) {
      const pid = activeId();
      if (!pid) break;
      botDecide(pid);
      actions++;
    }
    const res = {
      phase: S.phase, round: S.round, step: S.step, actions,
      rankings: S.rankings, cities: S.players.map((p) => cityCount(p.id)),
      market: S.market.length, deck: S.deck.length, logCount: S.logs.length,
      stack: (S.rankings || []).map((r) => `${r.rank}.${r.name}:${r.powered}/${r.cities}/${r.money}`),
    };
    SIM = false;
    return res;
  },
};
window.Proto = Proto;

/* 启动：默认开 3 人局 */
window.addEventListener('DOMContentLoaded', () => {
  UI = freshUi();
  Proto.newGame(3);
});
