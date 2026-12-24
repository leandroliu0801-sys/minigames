/* ==========================================================================
 * island_core 本地演示引擎（规则事实来源：docs/games/island-core/rules-and-state-spec.md）
 * 纯函数、可复现（同 seed 同操作序列）；随机仅：开局牌堆洗混 + 弃牌洗回（seed:reshuffle:k）。
 * 无 DOM / React 依赖：同一份代码在浏览器与 Node 自检里运行。
 * ========================================================================== */
(function (root) {
  'use strict';

  const PRODUCTION_BUILDINGS_BY_GOOD = {
    good_indigo: ['bld_small_indigo', 'bld_indigo'],
    good_sugar: ['bld_small_sugar', 'bld_sugar'],
    good_tobacco: ['bld_tobacco'],
    good_coffee: ['bld_coffee'],
  };

  function cloneState(s) { return JSON.parse(JSON.stringify(s)); }
  function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function zeroGoods() { const o = {}; GOOD_IDS.forEach((g) => { o[g] = 0; }); return o; }
  function zeroPlant() { const o = {}; PLANTATION_IDS.forEach((t) => { o[t] = 0; }); return o; }

  /* ---------- 确定性 RNG ---------- */
  function createRng(seedStr) {
    const str = String(seedStr);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffleWith(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* ---------- 小工具 ---------- */
  function islandFilled(p) {
    return p.island.quarries + PLANTATION_IDS.reduce((a, t) => a + p.island.plantations[t], 0);
  }
  function totalColonists(p) {
    return PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) + p.staffed.quarries
      + p.buildings.reduce((a, b) => a + b.colonists, 0) + p.sanJuan;
  }
  function ownedBuilding(p, id) { return p.buildings.find((b) => b.id === id) || null; }
  function hasStaffed(p, id) { const b = ownedBuilding(p, id); return !!(b && b.colonists >= 1); }
  function buildingCapacity(id) { return BUILDINGS[id] ? BUILDINGS[id].cap : 0; }
  function buildingSpaces(id) { return BUILDINGS[id] ? BUILDINGS[id].spaces : 0; }
  function totalCircles(p) {
    return islandFilled(p) + p.buildings.reduce((a, b) => a + buildingCapacity(b.id), 0);
  }
  function goodsCount(p) { return GOOD_IDS.reduce((a, g) => a + p.goods[g], 0); }
  function warehouseSlots(p) {
    return (hasStaffed(p, 'bld_small_warehouse') ? WAREHOUSE_SLOTS.small : 0)
      + (hasStaffed(p, 'bld_large_warehouse') ? WAREHOUSE_SLOTS.large : 0);
  }
  function chooserIdOf(state) { return state.roleState && state.roleState.chooserId ? state.roleState.chooserId : null; }

  function illegal(errorCode, error) { return { __illegal: true, errorCode, error: error || errorCode }; }
  function validate(cond, errorCode, error) { if (!cond) throw illegal(errorCode, error); }

  /* ==========================================================================
   * setup
   * ========================================================================== */
  function setupState(n, seed, names) {
    const rules = PLAYER_COUNT_RULES[n];
    if (!rules) throw new Error('unsupported player count: ' + n);
    const s = {
      seed: String(seed == null ? 'island-seed' : seed),
      config: { turnTimeoutSeconds: TURN_TIMEOUT_SECONDS },
      phase: 'ROLE_SELECT',
      round: 1,
      governorSeat: 0,
      selectorCursorSeat: 0,
      picksThisRound: {},
      activeSeat: 0,
      currentRole: null,
      roleState: null,
      actionSeq: 0,
      players: [],
      roles: {},
      faceup: [],
      plantationDeck: [],
      plantationDiscard: [],
      reshuffleCount: 0,
      quarrySupply: rules.quarryCount,
      goodsSupply: Object.assign({}, rules.goodsSupply),
      buildingSupply: {},
      tradingHouse: [],
      ships: [],
      colonistSupply: rules.colonistSupply,
      colonistShip: n,
      vpPool: rules.vpPool,
      endTriggered: false,
      endReasons: [],
    };
    const namesArr = names || DEFAULT_BOT_NAMES;
    for (let i = 0; i < n; i++) {
      s.players.push({
        id: 'p' + i,
        nickname: namesArr[i] || ('猫猫' + (i + 1)),
        seat: i,
        doubloons: rules.startDoubloons,
        vp: 0,
        island: { plantations: zeroPlant(), quarries: 0 },
        staffed: { plantations: zeroPlant(), quarries: 0 },
        buildings: [],
        citySpacesUsed: 0,
        sanJuan: 0,
        goods: zeroGoods(),
      });
    }
    rules.startingPlantations.forEach((tile, i) => { s.players[i].island.plantations[tile] += 1; });

    // 种植园牌堆 = 总数 - 起始种植园，洗混
    const pool = [];
    for (const t of PLANTATION_IDS) {
      const used = rules.startingPlantations.filter((x) => x === t).length;
      const left = rules.plantationCounts[t] - used;
      for (let i = 0; i < left; i++) pool.push(t);
    }
    s.plantationDeck = shuffleWith(pool, createRng(s.seed));
    for (let i = 0; i < rules.faceupCount; i++) s.faceup.push(s.plantationDeck.shift());

    BUILDING_IDS.forEach((id) => { s.buildingSupply[id] = buildingSupplyCount(id, n); });
    ROLE_IDS.forEach((r) => { s.roles[r] = { doubloons: 0, selectedBy: null }; });
    s.players.forEach((p) => { s.picksThisRound[p.id] = 0; });
    s.ships = rules.shipCapacities.map((cap) => ({ capacity: cap, kind: null, count: 0 }));
    return s;
  }

  /* ==========================================================================
   * 公共流程辅助
   * ========================================================================== */
  function addEndReason(state, reason) {
    if (!state.endReasons.includes(reason)) state.endReasons.push(reason);
    state.endTriggered = true;
  }

  function drawPlantTiles(state, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (state.plantationDeck.length === 0 && state.plantationDiscard.length > 0) {
        state.reshuffleCount += 1;
        const rng = createRng(state.seed + ':reshuffle:' + state.reshuffleCount);
        state.plantationDeck = shuffleWith(state.plantationDiscard, rng);
        state.plantationDiscard = [];
      }
      if (state.plantationDeck.length === 0) break;
      const t = state.plantationDeck.shift();
      state.faceup.push(t);
      drawn.push(t);
    }
    return drawn;
  }

  function takeColonistFromSupplyOrShip(state) {
    if (state.colonistSupply > 0) { state.colonistSupply -= 1; return 'supply'; }
    if (state.colonistShip > 0) { state.colonistShip -= 1; return 'ship'; }
    return null;
  }

  /* ==========================================================================
   * 角色阶段：拓荒者
   * ========================================================================== */
  function settlerPickOptions(state, p) {
    const opts = [];
    PLANTATION_IDS.forEach((t) => { if (state.faceup.includes(t)) opts.push(t); });
    const chooserId = state.roleState ? state.roleState.chooserId : null;
    const canQuarry = p.id === chooserId || hasStaffed(p, 'bld_construction_hut');
    if (canQuarry && state.quarrySupply > 0) opts.push('quarry');
    return opts;
  }

  function finishSettler(state, events) {
    const discarded = state.faceup.slice();
    state.plantationDiscard.push(...discarded);
    state.faceup = [];
    const drawn = drawPlantTiles(state, state.players.length + 1);
    events.push({ type: 'TILES_REPLENISHED', discarded, drawn });
    afterRolePhase(state, events);
  }

  function advanceSettler(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    while (rs.actorIndex < n) {
      const seat = (rs.chooserSeat + rs.actorIndex) % n;
      const p = state.players[seat];
      if (islandFilled(p) >= 12) { rs.actorIndex += 1; rs.step = 'hacienda'; continue; }
      if (rs.step === 'hacienda') {
        if (hasStaffed(p, 'bld_hacienda') && state.plantationDeck.length > 0) {
          state.phase = 'SETTLER_HACIENDA'; state.activeSeat = seat; return;
        }
        rs.step = 'pick';
      }
      if (settlerPickOptions(state, p).length > 0) {
        state.phase = 'SETTLER_PICK'; state.activeSeat = seat; return;
      }
      rs.actorIndex += 1; rs.step = 'hacienda';
    }
    finishSettler(state, events);
  }

  function applySettlerHacienda(state, p, action, events) {
    const rs = state.roleState;
    validate(hasStaffed(p, 'bld_hacienda'), 'INVALID_ACTION', 'NO_HACIENDA');
    validate(state.plantationDeck.length > 0, 'INVALID_ACTION', 'NO_HACIENDA');
    validate(islandFilled(p) < 12, 'INVALID_ACTION', 'NO_SPACE');
    validate(typeof action.draw === 'boolean', 'INVALID_ACTION', 'INVALID_ACTION');
    if (action.draw) {
      const tile = state.plantationDeck.shift();
      p.island.plantations[tile] += 1;
      events.push({ type: 'HACIENDA_TILE', actorId: p.id, tile });
    }
    rs.step = 'pick';
    advanceSettler(state, events);
  }

  function applySettlerPick(state, p, action, events) {
    const rs = state.roleState;
    validate(islandFilled(p) < 12, 'INVALID_ACTION', 'NO_SPACE');
    const tile = action.tile;
    if (tile === null) {
      rs.actorIndex += 1; rs.step = 'hacienda';
      advanceSettler(state, events);
      return;
    }
    validate(tile === 'quarry' || ISLAND_TILE_IDS.includes(tile), 'INVALID_ACTION', 'TILE_NOT_AVAILABLE');
    const chooserId = rs.chooserId;
    let where, id;
    if (tile === 'quarry') {
      const allowed = p.id === chooserId || hasStaffed(p, 'bld_construction_hut');
      validate(allowed && state.quarrySupply > 0, 'INVALID_ACTION', 'QUARRY_UNAVAILABLE');
      state.quarrySupply -= 1;
      p.island.quarries += 1;
      where = 'quarry'; id = 'quarry';
      events.push({ type: 'TILE_TAKEN', actorId: p.id, tile: 'quarry', source: 'quarry' });
    } else {
      const idx = state.faceup.indexOf(tile);
      validate(idx >= 0, 'INVALID_ACTION', 'TILE_NOT_AVAILABLE');
      state.faceup.splice(idx, 1);
      p.island.plantations[tile] += 1;
      where = 'plantation'; id = tile;
      events.push({ type: 'TILE_TAKEN', actorId: p.id, tile, source: 'faceup' });
    }
    // 收容所：本次正常取得的 1 块放下后，立即从储备（空则船）取 1 名帮工放到该块
    if (hasStaffed(p, 'bld_hospice')) {
      const from = takeColonistFromSupplyOrShip(state);
      if (from) {
        if (where === 'quarry') p.staffed.quarries += 1;
        else p.staffed.plantations[tile] += 1;
        events.push({ type: 'COLONIST_PLACED', actorId: p.id, where, id, from, reason: 'hospice' });
      }
    }
    rs.actorIndex += 1; rs.step = 'hacienda';
    advanceSettler(state, events);
  }

  /* ==========================================================================
   * 角色阶段：市长
   * ========================================================================== */
  function zeroStaffedAndFill(p) {
    PLANTATION_IDS.forEach((t) => { p.staffed.plantations[t] = 0; });
    p.staffed.quarries = 0;
    p.buildings.forEach((b) => { b.colonists = 0; });
  }
  function fillAllCircles(p) {
    PLANTATION_IDS.forEach((t) => { p.staffed.plantations[t] = p.island.plantations[t]; });
    p.staffed.quarries = p.island.quarries;
    p.buildings.forEach((b) => { b.colonists = buildingCapacity(b.id); });
  }

  function advanceMayorTake(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    if (state.colonistShip <= 0) { advanceMayorPlace(state, events); return; }
    for (let k = 0; k < n; k++) {
      const seat = (rs.takeCursorSeat + k) % n;
      const pid = state.players[seat].id;
      if (!rs.passed.includes(pid)) {
        rs.takeCursorSeat = seat; rs.stage = 'take';
        state.phase = 'MAYOR_TAKE'; state.activeSeat = seat; return;
      }
    }
    advanceMayorPlace(state, events);
  }

  function advanceMayorPlace(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    rs.stage = 'place';
    while (rs.placeIndex < n) {
      const seat = (rs.chooserSeat + rs.placeIndex) % n;
      const p = state.players[seat];
      const T = totalColonists(p), C = totalCircles(p);
      if (T === 0 || C === 0 || T >= C) {
        if (T === 0) { zeroStaffedAndFill(p); p.sanJuan = 0; }
        else if (C === 0) { zeroStaffedAndFill(p); p.sanJuan = T; }
        else { fillAllCircles(p); p.sanJuan = T - C; }
        events.push({ type: 'COLONISTS_PLACED', actorId: p.id, placed: Math.min(T, C), sanJuan: p.sanJuan });
        rs.placeIndex += 1; continue;
      }
      state.phase = 'MAYOR_PLACE'; state.activeSeat = seat; return;
    }
    finishMayor(state, events);
  }

  function finishMayor(state, events) {
    const n = state.players.length;
    let emptyBuildingCircles = 0;
    state.players.forEach((p) => {
      p.buildings.forEach((b) => { emptyBuildingCircles += buildingCapacity(b.id) - b.colonists; });
    });
    const need = Math.max(n, emptyBuildingCircles);
    if (state.colonistSupply < need) {
      addEndReason(state, 'colonists');
      const added = state.colonistSupply;
      state.colonistShip += added;
      state.colonistSupply = 0;
      events.push({ type: 'COLONIST_SHIP_REFILLED', need, added, shortfall: true });
    } else {
      state.colonistShip += need;
      state.colonistSupply -= need;
      events.push({ type: 'COLONIST_SHIP_REFILLED', need, added: need, shortfall: false });
    }
    afterRolePhase(state, events);
  }

  function suggestMayorPlacement(state, p) {
    const T = totalColonists(p), C = totalCircles(p), P = Math.min(T, C);
    const plants = zeroPlant();
    const blds = {};
    PLANTATION_IDS.forEach((t) => { plants[t] = Math.min(p.staffed.plantations[t] || 0, p.island.plantations[t]); });
    let quarries = Math.min(p.staffed.quarries || 0, p.island.quarries);
    p.buildings.forEach((b) => { blds[b.id] = Math.min(b.colonists || 0, buildingCapacity(b.id)); });
    const sumNow = () => PLANTATION_IDS.reduce((a, t) => a + plants[t], 0) + quarries
      + Object.keys(blds).reduce((a, id) => a + blds[id], 0);
    if (P === 0) return { type: 'MAYOR_PLACE', plantations: plants, quarries: 0, buildings: blds };
    if (T >= C) {
      PLANTATION_IDS.forEach((t) => { plants[t] = p.island.plantations[t]; });
      quarries = p.island.quarries;
      p.buildings.forEach((b) => { blds[b.id] = buildingCapacity(b.id); });
      return { type: 'MAYOR_PLACE', plantations: plants, quarries, buildings: blds };
    }
    let extra = P - sumNow();
    let guard = 0;
    while (extra > 0 && guard++ < 60) {
      let best = null;
      // 建筑空圈（按拥有顺序；同分排前）
      p.buildings.forEach((b, bi) => {
        const def = BUILDINGS[b.id];
        const cur = blds[b.id] || 0;
        if (cur >= def.cap) return;
        let score = 1;
        if (def.cat === 'production') {
          const g = b.id === 'bld_small_indigo' || b.id === 'bld_indigo' ? 'good_indigo'
            : b.id === 'bld_small_sugar' || b.id === 'bld_sugar' ? 'good_sugar'
              : b.id === 'bld_tobacco' ? 'good_tobacco' : 'good_coffee';
          const pt = PLANT_OF_GOOD[g];
          const staffedT = plants[pt] || 0;
          if (staffedT > cur) score = 6;
          else if ((p.island.plantations[pt] || 0) > staffedT) score = 4;
          else score = 1;
        } else {
          score = 3;
        }
        if (!best || score > best.score + 1e-9) best = { score, kind: 'building', id: b.id };
      });
      // 种植园空圈（货物顺序 = GOOD_IDS 顺序）
      GOOD_IDS.forEach((g) => {
        const t = PLANT_OF_GOOD[g];
        if (plants[t] >= p.island.plantations[t]) return;
        let score = 1;
        if (t === 'plant_corn') score = 3.5;
        else {
          const pb = PRODUCTION_BUILDING[g];
          const owned = !!ownedBuilding(p, pb);
          if (owned) {
            const cols = blds[pb] || 0;
            if (cols > 0 && cols < buildingCapacity(pb)) score = 5;
            else score = 1.5;
          } else score = 1;
        }
        if (!best || score > best.score + 1e-9) best = { score, kind: 'plantation', id: t };
      });
      // 采石场空圈
      if (quarries < p.island.quarries) {
        if (!best || 1 > best.score + 1e-9) best = { score: 1, kind: 'quarry', id: 'quarry' };
      }
      if (!best) break;
      if (best.kind === 'building') blds[best.id] = (blds[best.id] || 0) + 1;
      else if (best.kind === 'plantation') plants[best.id] += 1;
      else quarries += 1;
      extra -= 1;
    }
    return { type: 'MAYOR_PLACE', plantations: plants, quarries, buildings: blds };
  }

  function applyMayorPlace(state, p, action, events) {
    const rs = state.roleState;
    const T = totalColonists(p), C = totalCircles(p), P = Math.min(T, C);
    const plIn = action.plantations === undefined ? {} : action.plantations;
    validate(isPlainObject(plIn), 'INVALID_ACTION', 'INVALID_PLACEMENT');
    const newPl = zeroPlant();
    let total = 0;
    for (const key of Object.keys(plIn)) {
      validate(PLANTATION_IDS.includes(key), 'INVALID_ACTION', 'INVALID_PLACEMENT');
      const v = plIn[key];
      validate(typeof v === 'number' && Number.isInteger(v) && v >= 0, 'INVALID_ACTION', 'INVALID_PLACEMENT');
      validate(v <= p.island.plantations[key], 'INVALID_ACTION', 'INVALID_PLACEMENT');
      newPl[key] = v; total += v;
    }
    const q = action.quarries === undefined ? 0 : action.quarries;
    validate(typeof q === 'number' && Number.isInteger(q) && q >= 0 && q <= p.island.quarries, 'INVALID_ACTION', 'INVALID_PLACEMENT');
    total += q;
    const bIn = action.buildings === undefined ? {} : action.buildings;
    validate(isPlainObject(bIn), 'INVALID_ACTION', 'INVALID_PLACEMENT');
    const ownedIds = p.buildings.map((b) => b.id);
    const bCounts = {};
    p.buildings.forEach((b) => { bCounts[b.id] = 0; });
    for (const key of Object.keys(bIn)) {
      validate(!!BUILDINGS[key], 'INVALID_ACTION', 'INVALID_PLACEMENT');
      const v = bIn[key];
      validate(typeof v === 'number' && Number.isInteger(v) && v >= 0, 'INVALID_ACTION', 'INVALID_PLACEMENT');
      if (!ownedIds.includes(key)) { validate(v === 0, 'INVALID_ACTION', 'INVALID_PLACEMENT'); continue; }
      validate(v <= buildingCapacity(key), 'INVALID_ACTION', 'INVALID_PLACEMENT');
      bCounts[key] = v; total += v;
    }
    validate(total === P, 'INVALID_ACTION', 'INVALID_PLACEMENT');
    p.staffed.plantations = newPl;
    p.staffed.quarries = q;
    p.buildings.forEach((b) => { b.colonists = bCounts[b.id] || 0; });
    p.sanJuan = T - total;
    events.push({ type: 'COLONISTS_PLACED', actorId: p.id, placed: total, sanJuan: p.sanJuan });
    rs.placeIndex += 1;
    advanceMayorPlace(state, events);
  }

  /* ==========================================================================
   * 角色阶段：建筑师
   * ========================================================================== */
  function buildCostFields(p, id, isChooser) {
    const def = BUILDINGS[id];
    const baseCost = def.cost;
    const quarryDiscount = Math.min(p.staffed.quarries, COLUMN_QUARRY_LIMIT[def.col - 1]);
    const privilegeDiscount = isChooser ? 1 : 0;
    const cost = Math.max(0, baseCost - quarryDiscount - privilegeDiscount);
    return { baseCost, quarryDiscount, privilegeDiscount, cost, spaces: def.spaces };
  }

  function buildableList(state, p) {
    const chooserId = state.roleState ? state.roleState.chooserId : null;
    const isChooser = p.id === chooserId;
    const free = CITY_SPACES - p.citySpacesUsed;
    const out = [];
    BUILDING_IDS.forEach((id) => {
      if (state.buildingSupply[id] <= 0) return;
      if (ownedBuilding(p, id)) return;
      if (buildingSpaces(id) > free) return;
      const c = buildCostFields(p, id, isChooser);
      if (c.cost > p.doubloons) return;
      out.push({ buildingId: id, cost: c.cost, baseCost: c.baseCost, quarryDiscount: c.quarryDiscount, privilegeDiscount: c.privilegeDiscount, spaces: c.spaces });
    });
    out.sort((a, b) => (a.cost - b.cost) || (BUILDING_INDEX[a.buildingId] - BUILDING_INDEX[b.buildingId]));
    return out;
  }

  function advanceBuilder(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    while (rs.actorIndex < n) {
      const seat = (rs.chooserSeat + rs.actorIndex) % n;
      const p = state.players[seat];
      if (buildableList(state, p).length > 0) {
        state.phase = 'BUILDER'; state.activeSeat = seat; return;
      }
      rs.actorIndex += 1;
    }
    afterRolePhase(state, events);
  }

  function applyBuilderBuild(state, p, action, events) {
    const rs = state.roleState;
    const id = action.buildingId;
    validate(typeof id === 'string' && !!BUILDINGS[id], 'INVALID_ACTION', 'BUILDING_UNAVAILABLE');
    const def = BUILDINGS[id];
    validate(state.buildingSupply[id] > 0, 'INVALID_ACTION', 'BUILDING_UNAVAILABLE');
    validate(!ownedBuilding(p, id), 'INVALID_ACTION', 'ALREADY_OWNED');
    validate(CITY_SPACES - p.citySpacesUsed >= def.spaces, 'INVALID_ACTION', 'NOT_ENOUGH_SPACES');
    const c = buildCostFields(p, id, p.id === rs.chooserId);
    validate(c.cost <= p.doubloons, 'INVALID_ACTION', 'NOT_ENOUGH_MONEY');
    const hadUniversity = hasStaffed(p, 'bld_university');
    p.doubloons -= c.cost;
    state.buildingSupply[id] -= 1;
    const built = { id, colonists: 0 };
    p.buildings.push(built);
    p.citySpacesUsed += def.spaces;
    events.push({ type: 'BUILDING_BUILT', actorId: p.id, buildingId: id, paid: c.cost, quarryDiscount: c.quarryDiscount, privilegeDiscount: c.privilegeDiscount });
    // 大学（R32）：建成后储备优先、储备 0 再从殖民者船取 1 名放到刚建的建筑上
    if (hadUniversity) {
      const from = takeColonistFromSupplyOrShip(state);
      if (from) {
        built.colonists = 1;
        events.push({ type: 'COLONIST_PLACED', actorId: p.id, where: 'building', id, from, reason: 'university' });
      }
    }
    if (p.citySpacesUsed === CITY_SPACES) addEndReason(state, 'city12');
    rs.actorIndex += 1;
    advanceBuilder(state, events);
  }

  /* ==========================================================================
   * 角色阶段：工匠
   * ========================================================================== */
  function rawProductionFor(p) {
    const raw = zeroGoods();
    raw.good_corn = p.staffed.plantations.plant_corn;
    for (const g of ['good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee']) {
      const pt = PLANT_OF_GOOD[g];
      let circles = 0;
      for (const bid of PRODUCTION_BUILDINGS_BY_GOOD[g]) {
        circles += p.buildings.filter((b) => b.id === bid).reduce((a, b) => a + b.colonists, 0);
      }
      raw[g] = Math.min(p.staffed.plantations[pt], circles);
    }
    return raw;
  }

  function craftsmanOptions(state, rs, chooser) {
    return GOOD_IDS.filter((g) => (rs.raws[chooser.id] && rs.raws[chooser.id][g] >= 1) && state.goodsSupply[g] > 0);
  }

  function enterCraftsman(state, events) {
    const n = state.players.length;
    const chooserSeat = state.selectorCursorSeat;
    const chooserId = state.players[chooserSeat].id;
    const rs = { chooserId, chooserSeat, produced: {}, totals: {}, raws: {} };
    state.roleState = rs;
    for (let k = 0; k < n; k++) {
      const seat = (chooserSeat + k) % n;
      const p = state.players[seat];
      const raw = rawProductionFor(p);
      const got = zeroGoods();
      GOOD_IDS.forEach((g) => {
        got[g] = Math.min(raw[g], state.goodsSupply[g]);
        state.goodsSupply[g] -= got[g];
        p.goods[g] += got[g];
      });
      rs.raws[p.id] = raw;
      rs.produced[p.id] = got;
      rs.totals[p.id] = GOOD_IDS.reduce((a, g) => a + got[g], 0);
    }
    for (let k = 0; k < n; k++) {
      const seat = (chooserSeat + k) % n;
      const p = state.players[seat];
      const produced = rs.produced[p.id];
      const kinds = GOOD_IDS.filter((g) => produced[g] > 0).length;
      const factoryIncome = hasStaffed(p, 'bld_factory') ? FACTORY_INCOME[kinds] : 0;
      if (factoryIncome > 0) p.doubloons += factoryIncome;
      const producedOut = {};
      GOOD_IDS.forEach((g) => { if (produced[g] > 0) producedOut[g] = produced[g]; });
      events.push({ type: 'GOODS_PRODUCED', actorId: p.id, produced: producedOut, factoryIncome });
    }
    const chooser = state.players[chooserSeat];
    const opts = craftsmanOptions(state, rs, chooser);
    if (rs.totals[chooser.id] >= 1 && opts.length > 0) {
      state.phase = 'CRAFTSMAN'; state.activeSeat = chooserSeat; return;
    }
    afterRolePhase(state, events);
  }

  function applyCraftsmanExtra(state, p, action, events) {
    const rs = state.roleState;
    const good = action.good;
    if (good !== null) {
      validate(typeof good === 'string' && GOOD_IDS.includes(good), 'INVALID_ACTION', 'GOOD_NOT_PRODUCIBLE');
      validate((rs.raws[p.id] && rs.raws[p.id][good] >= 1), 'INVALID_ACTION', 'GOOD_NOT_PRODUCIBLE');
      validate(state.goodsSupply[good] > 0, 'INVALID_ACTION', 'SUPPLY_EMPTY');
    }
    if (good !== null) {
      state.goodsSupply[good] -= 1;
      p.goods[good] += 1;
      events.push({ type: 'EXTRA_GOOD_TAKEN', actorId: p.id, good });
    }
    afterRolePhase(state, events);
  }

  /* ==========================================================================
   * 角色阶段：商人
   * ========================================================================== */
  function traderPrice(state, p, g) {
    const chooserId = chooserIdOf(state);
    const privileged = p.id === chooserId ? 1 : 0;
    const marketBonus = (hasStaffed(p, 'bld_small_market') ? SMALL_MARKET_BONUS : 0)
      + (hasStaffed(p, 'bld_large_market') ? LARGE_MARKET_BONUS : 0);
    return { good: g, price: GOOD_PRICE[g] + privileged + marketBonus, basePrice: GOOD_PRICE[g], privileged: privileged === 1, marketBonus };
  }
  function sellableList(state, p) {
    if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) return [];
    const out = [];
    GOOD_IDS.forEach((g) => {
      if (p.goods[g] <= 0) return;
      if (state.tradingHouse.includes(g) && !hasStaffed(p, 'bld_office')) return;
      out.push(traderPrice(state, p, g));
    });
    return out;
  }
  function advanceTrader(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    while (rs.actorIndex < n) {
      if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) { finishTrader(state, events); return; }
      const seat = (rs.chooserSeat + rs.actorIndex) % n;
      const p = state.players[seat];
      if (sellableList(state, p).length > 0) { state.phase = 'TRADER'; state.activeSeat = seat; return; }
      rs.actorIndex += 1;
    }
    finishTrader(state, events);
  }
  function finishTrader(state, events) {
    if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
      const goods = state.tradingHouse.slice();
      goods.forEach((g) => { state.goodsSupply[g] += 1; });
      state.tradingHouse = [];
      events.push({ type: 'TRADING_HOUSE_EMPTIED', goods });
    }
    afterRolePhase(state, events);
  }
  function applyTraderSell(state, p, action, events) {
    const rs = state.roleState;
    const good = action.good;
    if (good === null) {
      rs.actorIndex += 1; advanceTrader(state, events); return;
    }
    validate(typeof good === 'string' && GOOD_IDS.includes(good), 'INVALID_ACTION', 'GOOD_NOT_AVAILABLE');
    validate(p.goods[good] > 0, 'INVALID_ACTION', 'GOOD_NOT_AVAILABLE');
    validate(state.tradingHouse.length < TRADING_HOUSE_CAPACITY, 'INVALID_ACTION', 'TRADE_HOUSE_FULL');
    validate(!state.tradingHouse.includes(good) || hasStaffed(p, 'bld_office'), 'INVALID_ACTION', 'DUPLICATE_GOOD');
    const pr = traderPrice(state, p, good);
    p.goods[good] -= 1;
    state.tradingHouse.push(good);
    p.doubloons += pr.price;
    events.push({ type: 'GOOD_SOLD', actorId: p.id, good, price: pr.price, privileged: pr.privileged, marketBonus: pr.marketBonus });
    if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
      finishTrader(state, events);
    } else {
      rs.actorIndex += 1; advanceTrader(state, events);
    }
  }

  /* ==========================================================================
   * 角色阶段：船长
   * ========================================================================== */
  function legalLoadOptions(state, p) {
    const rs = state.roleState;
    /* 注意：advanceCaptainLoading 在 phase 尚未切到 CAPTAIN 时也会扫描，故以 currentRole 判定 */
    if (!rs || state.currentRole !== 'role_captain') return [];
    const opts = [];
    const harbor = hasStaffed(p, 'bld_harbor');
    const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
    const vpOf = (count) => count + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
    GOOD_IDS.forEach((g) => {
      const held = p.goods[g];
      if (held <= 0) return;
      const sameIdx = state.ships.findIndex((s) => s.kind === g);
      if (sameIdx >= 0) {
        const s = state.ships[sameIdx];
        if (s.count < s.capacity) {
          const k = Math.min(held, s.capacity - s.count);
          opts.push({ kind: 'ship', good: g, shipIndex: sameIdx, count: k, vp: vpOf(k) });
        }
      } else {
        const empties = [];
        state.ships.forEach((s, i) => { if (s.kind === null) empties.push(i); });
        if (empties.length > 0) {
          const ks = empties.map((i) => Math.min(held, state.ships[i].capacity));
          const kmax = Math.max.apply(null, ks);
          if (kmax >= 1) {
            empties.forEach((idx, j) => {
              if (ks[j] === kmax) opts.push({ kind: 'ship', good: g, shipIndex: idx, count: kmax, vp: vpOf(kmax) });
            });
          }
        }
      }
      if (hasStaffed(p, 'bld_wharf') && !(rs.wharfUsed && rs.wharfUsed[p.id])) {
        opts.push({ kind: 'wharf', good: g, count: held, vp: vpOf(held) });
      }
    });
    return opts;
  }

  function awardVp(state, p, amount) {
    if (amount <= 0) return;
    const fromPool = Math.min(amount, state.vpPool);
    state.vpPool -= fromPool;
    p.vp += amount;
    if (state.vpPool === 0 && !state.endReasons.includes('vp_pool')) addEndReason(state, 'vp_pool');
  }

  function advanceCaptainLoading(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    for (let k = 0; k < n; k++) {
      const seat = (rs.cursorSeat + k) % n;
      const p = state.players[seat];
      if (legalLoadOptions(state, p).length > 0) {
        rs.cursorSeat = seat; state.phase = 'CAPTAIN'; state.activeSeat = seat; return;
      }
    }
    advanceCaptainStore(state, events);
  }

  function keepAllPossible(p) {
    const held = GOOD_IDS.filter((g) => p.goods[g] > 0);
    const h = held.length;
    if (h === 0) return true;
    const W = warehouseSlots(p);
    if (h <= W) return true;
    if (h === W + 1 && held.some((g) => p.goods[g] === 1)) return true;
    return false;
  }

  function advanceCaptainStore(state, events) {
    const rs = state.roleState;
    const n = state.players.length;
    while (rs.storeIndex < n) {
      const seat = (rs.chooserSeat + rs.storeIndex) % n;
      const p = state.players[seat];
      if (!keepAllPossible(p)) { state.phase = 'CAPTAIN_STORE'; state.activeSeat = seat; return; }
      rs.storeIndex += 1;
    }
    finishCaptain(state, events);
  }

  function suggestCaptainStore(state, p) {
    const W = warehouseSlots(p);
    const held = GOOD_IDS.filter((g) => p.goods[g] > 0);
    const val = (g) => 1 + GOOD_PRICE[g];
    let best = null;
    const checkSubset = (subset) => {
      if (subset.length > W) return;
      const remaining = held.filter((g) => !subset.includes(g));
      // 风车：可选不保留，或从剩余种中选 1 桶（选价值最高者；并列取 GOOD_IDS 顺序靠前）
      let win = null;
      for (const g of remaining) {
        if (win === null || val(g) > val(win)) win = g;
      }
      let score = subset.reduce((a, g) => a + p.goods[g] * val(g), 0) + (win ? val(win) : 0);
      // 平手时：仓库种类少优先 → 字典序小优先
      if (!best || score > best.score + 1e-9
        || (Math.abs(score - best.score) < 1e-9 && (subset.length < best.subset.length
          || (subset.length === best.subset.length && lexLess(subset, best.subset))))) {
        best = { score, subset: subset.slice(), win };
      }
    };
    const nHeld = held.length;
    for (let mask = 0; mask < (1 << nHeld); mask++) {
      const subset = [];
      held.forEach((g, i) => { if (mask & (1 << i)) subset.push(g); });
      if (subset.length <= W) checkSubset(subset);
    }
    const action = { type: 'CAPTAIN_STORE', warehouseKinds: best ? best.subset.slice() : [] };
    if (best && best.win) action.windroseGood = best.win;
    return action;
  }
  function lexLess(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const ia = GOOD_IDS.indexOf(a[i]), ib = GOOD_IDS.indexOf(b[i]);
      if (ia !== ib) return ia < ib;
    }
    return a.length < b.length;
  }

  function applyCaptainLoad(state, p, action, events) {
    const rs = state.roleState;
    const opts = legalLoadOptions(state, p);
    const opt = opts.find((o) => o.kind === 'ship' && o.good === action.good && o.shipIndex === action.shipIndex);
    validate(!!opt, 'INVALID_ACTION', 'ILLEGAL_LOAD');
    const k = opt.count;
    const ship = state.ships[action.shipIndex];
    p.goods[action.good] -= k;
    ship.kind = action.good;
    ship.count += k;
    const harbor = hasStaffed(p, 'bld_harbor');
    const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
    const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
    if (captainBonus) rs.firstLoadDone = true;
    awardVp(state, p, vp);
    events.push({ type: 'GOODS_SHIPPED', actorId: p.id, good: action.good, shipIndex: action.shipIndex, count: k, vp, harbor, captainBonus });
    rs.cursorSeat = (p.seat + 1) % state.players.length;
    advanceCaptainLoading(state, events);
  }

  function applyCaptainWharf(state, p, action, events) {
    const rs = state.roleState;
    validate(typeof action.good === 'string' && GOOD_IDS.includes(action.good), 'INVALID_ACTION', 'ILLEGAL_LOAD');
    const allowed = hasStaffed(p, 'bld_wharf') && !rs.wharfUsed[p.id] && p.goods[action.good] > 0;
    validate(allowed, 'INVALID_ACTION', 'WHARF_UNAVAILABLE');
    const k = p.goods[action.good];
    p.goods[action.good] = 0;
    state.goodsSupply[action.good] += k;
    rs.wharfUsed[p.id] = true;
    const harbor = hasStaffed(p, 'bld_harbor');
    const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
    const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
    if (captainBonus) rs.firstLoadDone = true;
    awardVp(state, p, vp);
    events.push({ type: 'WHARF_USED', actorId: p.id, good: action.good, count: k, vp, harbor, captainBonus });
    rs.cursorSeat = (p.seat + 1) % state.players.length;
    advanceCaptainLoading(state, events);
  }

  function applyCaptainStore(state, p, action, events) {
    const rs = state.roleState;
    const W = warehouseSlots(p);
    const wk = action.warehouseKinds;
    validate(Array.isArray(wk), 'INVALID_ACTION', 'INVALID_STORAGE');
    const uniq = [];
    wk.forEach((g) => {
      validate(typeof g === 'string' && GOOD_IDS.includes(g), 'INVALID_ACTION', 'INVALID_STORAGE');
      validate(!uniq.includes(g), 'INVALID_ACTION', 'INVALID_STORAGE');
      validate(p.goods[g] > 0, 'INVALID_ACTION', 'INVALID_STORAGE');
      uniq.push(g);
    });
    validate(uniq.length <= W, 'INVALID_ACTION', 'INVALID_STORAGE');
    const win = action.windroseGood;
    if (win !== undefined && win !== null) {
      validate(typeof win === 'string' && GOOD_IDS.includes(win), 'INVALID_ACTION', 'INVALID_STORAGE');
      validate(p.goods[win] > 0, 'INVALID_ACTION', 'INVALID_STORAGE');
      validate(!uniq.includes(win), 'INVALID_ACTION', 'INVALID_STORAGE');
    }
    const kept = {}, returned = {};
    GOOD_IDS.forEach((g) => {
      const keep = uniq.includes(g) ? p.goods[g] : (win === g ? 1 : 0);
      const back = p.goods[g] - keep;
      p.goods[g] = keep;
      state.goodsSupply[g] += back;
      if (keep > 0) kept[g] = keep;
      if (back > 0) returned[g] = back;
    });
    events.push({ type: 'GOODS_STORED', actorId: p.id, kept, returned });
    rs.storeIndex += 1;
    advanceCaptainStore(state, events);
  }

  function finishCaptain(state, events) {
    const unloaded = [];
    state.ships.forEach((s, i) => {
      if (s.kind !== null && s.count === s.capacity) {
        state.goodsSupply[s.kind] += s.count;
        unloaded.push({ index: i, good: s.kind, count: s.count });
        s.kind = null; s.count = 0;
      }
    });
    if (unloaded.length > 0) events.push({ type: 'SHIPS_UNLOADED', ships: unloaded });
    afterRolePhase(state, events);
  }

  /* ==========================================================================
   * 圈末 / 排名 / afterRolePhase
   * ========================================================================== */
  function scorePlayer(state, p) {
    const n = state.players.length;
    const rules = PLAYER_COUNT_RULES[n];
    let buildingVp = 0;
    p.buildings.forEach((b) => { buildingVp += BUILDINGS[b.id].vp; });
    let largeBonus = 0;
    const occupied = (id) => p.buildings.some((b) => b.id === id && b.colonists >= 1);
    if (occupied('bld_guild_hall')) {
      const small = p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id)).length;
      const large = p.buildings.filter((b) => LARGE_PRODUCTION_IDS.includes(b.id)).length;
      largeBonus += 1 * small + 2 * large;
    }
    if (occupied('bld_residence')) {
      largeBonus += RESIDENCE_BONUS[Math.min(12, islandFilled(p))];
    }
    if (occupied('bld_fortress')) {
      largeBonus += Math.floor(totalColonists(p) / FORTRESS_DIVISOR);
    }
    if (occupied('bld_customs_house')) {
      largeBonus += Math.floor(p.vp / CUSTOMS_HOUSE_DIVISOR);
    }
    if (occupied('bld_city_hall')) {
      const violet = p.buildings.filter((b) => BUILDINGS[b.id].cat === 'small_violet' || BUILDINGS[b.id].cat === 'large_violet').length;
      largeBonus += CITY_HALL_PER_VIOLET * violet;
    }
    const score = p.vp + buildingVp + largeBonus;
    const gCount = goodsCount(p);
    const tiebreak = p.doubloons + gCount;
    return {
      score,
      details: {
        vp: p.vp, buildingVp, largeBonus, doubloons: p.doubloons, goodsCount: gCount, tiebreak,
        islandFilled: islandFilled(p), buildings: p.buildings.length, colonists: totalColonists(p),
        citySpaces: p.citySpacesUsed,
      },
      tiebreak,
    };
  }

  function buildRankings(state) {
    const rows = state.players.map((p) => {
      const sc = scorePlayer(state, p);
      return { playerId: p.id, seat: p.seat, score: sc.score, tiebreak: sc.tiebreak, details: sc.details };
    });
    rows.sort((a, b) => (b.score - a.score) || (b.tiebreak - a.tiebreak) || (a.seat - b.seat));
    let prev = null;
    const out = [];
    rows.forEach((r, i) => {
      let rank = i + 1;
      if (prev && prev.score === r.score && prev.tiebreak === r.tiebreak) rank = prev.rank;
      const entry = { playerId: r.playerId, rank, score: r.score, details: r.details };
      out.push(entry);
      prev = entry;
    });
    return out;
  }

  function finishRound(state, events) {
    const n = state.players.length;
    const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
    const unselected = [];
    inPlay.forEach((role) => {
      if (state.roles[role].selectedBy === null) {
        state.roles[role].doubloons += UNSELECTED_ROLE_BONUS;
        unselected.push(role);
      }
    });
    ROLE_IDS.forEach((role) => { state.roles[role].selectedBy = null; });
    state.governorSeat = (state.governorSeat + 1) % n;
    state.selectorCursorSeat = state.governorSeat;
    state.players.forEach((p) => { state.picksThisRound[p.id] = 0; });
    events.push({ type: 'ROUND_ENDED', round: state.round, nextGovernorId: state.players[state.governorSeat].id, unselected });
    if (state.endTriggered) {
      const rankings = buildRankings(state);
      state.rankings = rankings;
      state.phase = 'GAME_OVER';
      state.activeSeat = null;
      state.currentRole = null;
      state.roleState = null;
      events.push({ type: 'GAME_OVER', rankings });
    } else {
      state.round += 1;
      state.phase = 'ROLE_SELECT';
      state.activeSeat = state.governorSeat;
      state.currentRole = null;
      state.roleState = null;
      events.push({ type: 'ROUND_START', round: state.round, governorId: state.players[state.governorSeat].id });
    }
  }

  function afterRolePhase(state, events) {
    const n = state.players.length;
    const quota = roleQuotaFor(n);
    const allDone = state.players.every((p) => (state.picksThisRound[p.id] || 0) >= quota);
    if (allDone) { finishRound(state, events); return; }
    for (let k = 1; k <= n; k++) {
      const seat = (state.selectorCursorSeat + k) % n;
      const pid = state.players[seat].id;
      if ((state.picksThisRound[pid] || 0) < quota) {
        state.selectorCursorSeat = seat;
        state.phase = 'ROLE_SELECT';
        state.activeSeat = seat;
        state.currentRole = null;
        state.roleState = null;
        return;
      }
    }
    finishRound(state, events);
  }

  /* ==========================================================================
   * 进入角色阶段
   * ========================================================================== */
  function beginRole(state, role, events) {
    const n = state.players.length;
    const chooserSeat = state.selectorCursorSeat;
    const chooserId = state.players[chooserSeat].id;
    if (role === 'role_settler') {
      state.roleState = { chooserId, chooserSeat, actorIndex: 0, step: 'hacienda' };
      advanceSettler(state, events);
    } else if (role === 'role_mayor') {
      const rs = { chooserId, chooserSeat, stage: 'take', takeCursorSeat: chooserSeat, passed: [], placeIndex: 0 };
      state.roleState = rs;
      if (state.colonistSupply > 0) {
        state.colonistSupply -= 1;
        state.players[chooserSeat].sanJuan += 1;
        events.push({ type: 'COLONIST_TAKEN', actorId: chooserId, from: 'supply', reason: 'privilege' });
      }
      advanceMayorTake(state, events);
    } else if (role === 'role_builder') {
      state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
      advanceBuilder(state, events);
    } else if (role === 'role_craftsman') {
      enterCraftsman(state, events);
    } else if (role === 'role_trader') {
      state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
      advanceTrader(state, events);
    } else if (role === 'role_captain') {
      state.roleState = { chooserId, chooserSeat, cursorSeat: chooserSeat, firstLoadDone: false, wharfUsed: {}, storeIndex: 0 };
      advanceCaptainLoading(state, events);
    } else {
      // Prospector: no phase -> caller handles
      afterRolePhase(state, events);
    }
  }

  /* ==========================================================================
   * applyAction（单活跃玩家；非法不修改原 state）
   * ========================================================================== */
  function applyAction(state, actorId, action) {
    const next = cloneState(state);
    const events = [];
    try {
      const actorSeat = next.players.findIndex((p) => p.id === actorId);
      validate(actorSeat >= 0, 'NOT_YOUR_TURN');
      validate(next.phase !== 'GAME_OVER' && next.activeSeat !== null && actorSeat === next.activeSeat, 'NOT_YOUR_TURN');
      validate(action && typeof action.type === 'string', 'INVALID_ACTION', 'INVALID_ACTION');
      const p = next.players[actorSeat];
      const type = action.type;
      switch (next.phase) {
        case 'ROLE_SELECT': {
          validate(type === 'SELECT_ROLE', 'INVALID_ACTION', 'INVALID_ACTION');
          const n = next.players.length;
          const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
          const role = action.role;
          validate(typeof role === 'string' && inPlay.includes(role), 'INVALID_ACTION', 'ROLE_NOT_AVAILABLE');
          validate(next.roles[role].selectedBy === null, 'INVALID_ACTION', 'ROLE_ALREADY_TAKEN');
          const taken = next.roles[role].doubloons + (role === 'role_prospector' ? 1 : 0);
          p.doubloons += taken;
          next.roles[role].doubloons = 0;
          next.roles[role].selectedBy = p.id;
          next.picksThisRound[p.id] = (next.picksThisRound[p.id] || 0) + 1;
          events.push({ type: 'ROLE_SELECTED', actorId: p.id, role, doubloonsTaken: taken });
          next.currentRole = role;
          next.roleState = null;
          if (role === 'role_prospector') {
            next.currentRole = null;
            afterRolePhase(next, events);
          } else {
            beginRole(next, role, events);
          }
          break;
        }
        case 'SETTLER_HACIENDA': {
          validate(type === 'SETTLER_HACIENDA', 'INVALID_ACTION', 'INVALID_ACTION');
          applySettlerHacienda(next, p, action, events);
          break;
        }
        case 'SETTLER_PICK': {
          validate(type === 'SETTLER_PICK', 'INVALID_ACTION', 'INVALID_ACTION');
          applySettlerPick(next, p, action, events);
          break;
        }
        case 'MAYOR_TAKE': {
          validate(type === 'MAYOR_TAKE', 'INVALID_ACTION', 'INVALID_ACTION');
          const rs = next.roleState;
          validate(typeof action.take === 'boolean', 'INVALID_ACTION', 'INVALID_ACTION');
          validate(next.colonistShip > 0, 'INVALID_ACTION', 'SHIP_EMPTY');
          if (action.take) {
            next.colonistShip -= 1;
            p.sanJuan += 1;
            rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
            events.push({ type: 'COLONIST_TAKEN', actorId: p.id, from: 'ship', reason: 'ship' });
          } else {
            if (!rs.passed.includes(p.id)) rs.passed.push(p.id);
            rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
          }
          advanceMayorTake(next, events);
          break;
        }
        case 'MAYOR_PLACE': {
          validate(type === 'MAYOR_PLACE', 'INVALID_ACTION', 'INVALID_ACTION');
          applyMayorPlace(next, p, action, events);
          break;
        }
        case 'BUILDER': {
          validate(type === 'BUILDER_BUILD' || type === 'BUILDER_PASS', 'INVALID_ACTION', 'INVALID_ACTION');
          if (type === 'BUILDER_BUILD') { applyBuilderBuild(next, p, action, events); }
          else { next.roleState.actorIndex += 1; advanceBuilder(next, events); }
          break;
        }
        case 'CRAFTSMAN': {
          validate(type === 'CRAFTSMAN_EXTRA', 'INVALID_ACTION', 'INVALID_ACTION');
          applyCraftsmanExtra(next, p, action, events);
          break;
        }
        case 'TRADER': {
          validate(type === 'TRADER_SELL', 'INVALID_ACTION', 'INVALID_ACTION');
          applyTraderSell(next, p, action, events);
          break;
        }
        case 'CAPTAIN': {
          validate(type === 'CAPTAIN_LOAD' || type === 'CAPTAIN_WHARF', 'INVALID_ACTION', 'INVALID_ACTION');
          if (type === 'CAPTAIN_LOAD') applyCaptainLoad(next, p, action, events);
          else applyCaptainWharf(next, p, action, events);
          break;
        }
        case 'CAPTAIN_STORE': {
          validate(type === 'CAPTAIN_STORE', 'INVALID_ACTION', 'INVALID_ACTION');
          applyCaptainStore(next, p, action, events);
          break;
        }
        default: { validate(false, 'INVALID_ACTION', 'INVALID_ACTION'); }
      }
      next.actionSeq = (next.actionSeq || 0) + 1;
      return { valid: true, state: next, events };
    } catch (e) {
      if (e && e.__illegal) {
        return { valid: false, errorCode: e.errorCode, error: e.error || e.errorCode };
      }
      throw e;
    }
  }

  /* ==========================================================================
   * getValidActions / getHints
   * ========================================================================== */
  function getValidActions(state, playerId) {
    if (!state || state.phase === 'GAME_OVER') return [];
    const seat = state.players.findIndex((p) => p.id === playerId);
    if (seat < 0 || state.activeSeat !== seat) return [];
    const p = state.players[seat];
    const push = (action, label) => ({ type: action.type, label: label || action.type, action });
    const out = [];
    switch (state.phase) {
      case 'ROLE_SELECT': {
        const inPlay = PLAYER_COUNT_RULES[state.players.length].roleTypesInPlay;
        inPlay.forEach((role) => {
          if (state.roles[role].selectedBy === null) out.push(push({ type: 'SELECT_ROLE', role }, 'SELECT_ROLE:' + role));
        });
        break;
      }
      case 'SETTLER_HACIENDA': {
        out.push(push({ type: 'SETTLER_HACIENDA', draw: true }, 'SETTLER_HACIENDA:true'));
        out.push(push({ type: 'SETTLER_HACIENDA', draw: false }, 'SETTLER_HACIENDA:false'));
        break;
      }
      case 'SETTLER_PICK': {
        settlerPickOptions(state, p).forEach((tile) => out.push(push({ type: 'SETTLER_PICK', tile }, 'SETTLER_PICK:' + tile)));
        out.push(push({ type: 'SETTLER_PICK', tile: null }, 'SETTLER_PICK:null'));
        break;
      }
      case 'MAYOR_TAKE': {
        out.push(push({ type: 'MAYOR_TAKE', take: true }, 'MAYOR_TAKE:true'));
        out.push(push({ type: 'MAYOR_TAKE', take: false }, 'MAYOR_TAKE:false'));
        break;
      }
      case 'MAYOR_PLACE': {
        out.push(push(suggestMayorPlacement(state, p), 'MAYOR_PLACE:suggested'));
        break;
      }
      case 'BUILDER': {
        buildableList(state, p).forEach((item) => out.push(push({ type: 'BUILDER_BUILD', buildingId: item.buildingId }, 'BUILDER_BUILD:' + item.buildingId)));
        out.push(push({ type: 'BUILDER_PASS' }, 'BUILDER_PASS'));
        break;
      }
      case 'CRAFTSMAN': {
        craftsmanOptions(state, state.roleState, p).forEach((g) => out.push(push({ type: 'CRAFTSMAN_EXTRA', good: g }, 'CRAFTSMAN_EXTRA:' + g)));
        out.push(push({ type: 'CRAFTSMAN_EXTRA', good: null }, 'CRAFTSMAN_EXTRA:null'));
        break;
      }
      case 'TRADER': {
        sellableList(state, p).forEach((s) => out.push(push({ type: 'TRADER_SELL', good: s.good }, 'TRADER_SELL:' + s.good)));
        out.push(push({ type: 'TRADER_SELL', good: null }, 'TRADER_SELL:null'));
        break;
      }
      case 'CAPTAIN': {
        legalLoadOptions(state, p).forEach((o) => {
          if (o.kind === 'ship') out.push(push({ type: 'CAPTAIN_LOAD', good: o.good, shipIndex: o.shipIndex }, 'CAPTAIN_LOAD:' + o.good + ':' + o.shipIndex));
          else out.push(push({ type: 'CAPTAIN_WHARF', good: o.good }, 'CAPTAIN_WHARF:' + o.good));
        });
        break;
      }
      case 'CAPTAIN_STORE': {
        out.push(push(suggestCaptainStore(state, p), 'CAPTAIN_STORE:suggested'));
        break;
      }
      default: break;
    }
    return out;
  }

  function getHints(state, playerId) {
    const p = state.players.find((x) => x.id === playerId) || state.players[0];
    const isActive = state.activeSeat !== null && state.players[state.activeSeat] && state.players[state.activeSeat].id === p.id;
    const hints = {
      canAct: isActive && state.phase !== 'GAME_OVER',
      activeSeat: state.activeSeat,
      selectableRoles: [],
      settler: { canHacienda: false, pickOptions: [], islandFree: ISLAND_SPACES - islandFilled(p) },
      mayor: { totalColonists: totalColonists(p), totalCircles: totalCircles(p), mustPlace: Math.min(totalColonists(p), totalCircles(p)), emptyCircles: 0 },
      builder: { freeSpaces: CITY_SPACES - p.citySpacesUsed, buildable: buildableList(state, p) },
      craftsman: { production: {}, privilegeOptions: [] },
      trader: { sellable: sellableList(state, p), tradeHouseFull: state.tradingHouse.length >= TRADING_HOUSE_CAPACITY },
      captain: { loads: [], wharfAvailable: false, storeNeeded: !keepAllPossible(p), warehouseSlots: warehouseSlots(p) },
    };
    if (state.phase === 'ROLE_SELECT' && isActive) {
      const inPlay = PLAYER_COUNT_RULES[state.players.length].roleTypesInPlay;
      hints.selectableRoles = inPlay.filter((r) => state.roles[r].selectedBy === null);
    }
    if (state.phase === 'SETTLER_HACIENDA' && isActive) hints.settler.canHacienda = true;
    if (state.phase === 'SETTLER_PICK' && isActive) hints.settler.pickOptions = settlerPickOptions(state, p);
    // mayor
    const T = totalColonists(p), C = totalCircles(p);
    hints.mayor.totalColonists = T; hints.mayor.totalCircles = C; hints.mayor.mustPlace = Math.min(T, C);
    const used = PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) + p.staffed.quarries
      + p.buildings.reduce((a, b) => a + b.colonists, 0);
    hints.mayor.emptyCircles = C - used;
    if (state.roleState && state.roleState.chooserId) {
      hints.mayor.suggested = state.phase === 'MAYOR_PLACE' ? suggestMayorPlacement(state, p) : undefined;
    }
    // craftsman
    if (state.roleState && state.currentRole === 'role_craftsman' && state.roleState.produced && state.roleState.produced[p.id]) {
      const prod = state.roleState.produced[p.id];
      const raws = state.roleState.raws[p.id] || {};
      GOOD_IDS.forEach((g) => {
        const raw = raws[g] || 0, got = prod[g] || 0;
        if (raw > 0 || got > 0) hints.craftsman.production[g] = { raw, got };
      });
      if (state.phase === 'CRAFTSMAN' && state.roleState.chooserId === p.id) {
        hints.craftsman.privilegeOptions = craftsmanOptions(state, state.roleState, p);
      }
    }
    // trader
    hints.trader.sellable = sellableList(state, p);
    // captain
    const chId = chooserIdOf(state);
    const harbor = hasStaffed(p, 'bld_harbor');
    const capBonus = chId === p.id && state.roleState && !state.roleState.firstLoadDone;
    hints.captain.loads = legalLoadOptions(state, p).map((o) => Object.assign({}, o, {
      vp: o.count + (harbor ? HARBOR_VP : 0) + (capBonus ? CAPTAIN_FIRST_LOAD_VP : 0),
    }));
    hints.captain.wharfAvailable = hasStaffed(p, 'bld_wharf') && !(state.roleState && state.roleState.wharfUsed && state.roleState.wharfUsed[p.id]);
    hints.captain.storeNeeded = !keepAllPossible(p);
    hints.captain.warehouseSlots = warehouseSlots(p);
    if (hints.captain.storeNeeded) hints.captain.suggestedStore = suggestCaptainStore(state, p);
    return hints;
  }

  /* ==========================================================================
   * 托管 AI（规则 §7；确定性；任何情况返回合法动作）
   * ========================================================================== */
  function productionBuildingsOwned(p, g) {
    return PRODUCTION_BUILDINGS_BY_GOOD[g].some((bid) => ownedBuilding(p, bid));
  }
  function builderValue(state, p, id) {
    const def = BUILDINGS[id];
    let v = def.vp;
    const matchPlantations = (good) => p.island.plantations[PLANT_OF_GOOD[good]] || 0;
    const staffedPlantations = (good) => p.staffed.plantations[PLANT_OF_GOOD[good]] || 0;
    if (id === 'bld_small_indigo') return 2.2 + (matchPlantations('good_indigo') > 0 ? 1 : -0.5);
    if (id === 'bld_small_sugar') return 2.2 + (matchPlantations('good_sugar') > 0 ? 1 : -0.5);
    if (id === 'bld_indigo') return 3.2 + ((staffedPlantations('good_indigo') > 0 && (ownedBuilding(p, 'bld_indigo') ? 0 : 1)) ? 1 : 0) + (matchPlantations('good_indigo') === 0 ? -1 : 0);
    if (id === 'bld_sugar') return 3.2 + ((staffedPlantations('good_sugar') > 0) ? 1 : 0) + (matchPlantations('good_sugar') === 0 ? -1 : 0);
    if (id === 'bld_tobacco') return 3.2 + ((staffedPlantations('good_tobacco') > 0) ? 1 : 0) + (matchPlantations('good_tobacco') === 0 ? -1 : 0);
    if (id === 'bld_coffee') return 3.2 + ((staffedPlantations('good_coffee') > 0) ? 1 : 0) + (matchPlantations('good_coffee') === 0 ? -1 : 0);
    switch (id) {
      case 'bld_small_market': return 2.4;
      case 'bld_large_market': return 4.2;
      case 'bld_office': return 3 + (state.tradingHouse.length > 0 ? 1 : 0);
      case 'bld_small_warehouse': return 1.8;
      case 'bld_large_warehouse': return 3.2;
      case 'bld_hacienda': return 2 + (state.plantationDeck.length >= 5 ? 1 : 0);
      case 'bld_construction_hut': return (state.quarrySupply > 0 && p.island.quarries < 2) ? 3 : 1.6;
      case 'bld_hospice': return 2.6;
      case 'bld_factory': {
        const kinds = ['bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee', 'bld_small_indigo', 'bld_small_sugar']
          .filter((b) => hasStaffed(p, b)).length;
        return kinds >= 2 ? 5 : 3.5;
      }
      case 'bld_university': return 3;
      case 'bld_harbor': return 3.5;
      case 'bld_wharf': return 4.8;
      case 'bld_guild_hall': return def.vp + (1 + p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id) || LARGE_PRODUCTION_IDS.includes(b.id)).length) * 0.6;
      case 'bld_residence': return def.vp + Math.min(4, islandFilled(p) * 0.45) * 0.6;
      case 'bld_fortress': return def.vp + Math.floor(totalColonists(p) / 3) * 0.6;
      case 'bld_customs_house': return def.vp + Math.floor(p.vp / 4) * 0.6;
      case 'bld_city_hall': return def.vp + p.buildings.filter((b) => BUILDINGS[b.id].cat === 'small_violet' || BUILDINGS[b.id].cat === 'large_violet').length * 0.6;
      default: v = def.vp;
    }
    return v + (g ? 1 : 0);
  }

  function pickBotAction(state, actorId) {
    const seat = state.players.findIndex((p) => p.id === actorId);
    if (seat < 0) return null;
    const p = state.players[seat];
    const n = state.players.length;
    const firstValid = () => {
      const va = getValidActions(state, actorId);
      return va.length ? va[0].action : null;
    };
    let action = null;
    try {
      switch (state.phase) {
        case 'ROLE_SELECT': {
          const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay.filter((r) => state.roles[r].selectedBy === null);
          const free = ISLAND_SPACES - islandFilled(p);
          let best = null, bestScore = -1e9;
          inPlay.forEach((role) => {
            let s = 0;
            if (role === 'role_settler') {
              s = free >= 1 ? 5 : 0.5;
              if (free >= 1 && p.buildings.length > 0) s += 1;
            } else if (role === 'role_mayor') {
              const T = totalColonists(p), C = totalCircles(p);
              s = 2 + 0.35 * Math.max(0, C - Math.min(T, C)) + (state.colonistShip >= n ? 1.5 : 0) - (state.colonistSupply < 2 * n ? 2 : 0);
            } else if (role === 'role_builder') {
              const bl = buildableList(state, p);
              const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === 'production');
              s = 1 + (bl.length ? 3 : 0) + (p.doubloons >= 8 ? 1 : 0) - (islandFilled(p) < 4 && !hasProd ? 1 : 0);
            } else if (role === 'role_craftsman') {
              const raw = rawProductionFor(p);
              const totalRaw = GOOD_IDS.reduce((a, g) => a + raw[g], 0);
              const kinds = GOOD_IDS.filter((g) => raw[g] > 0).length;
              const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === 'production' && b.colonists > 0);
              s = 0.5 + totalRaw * 0.8 + (kinds >= 2 && hasStaffed(p, 'bld_factory') ? 2 : 0) - (!hasProd ? 3 : 0);
            } else if (role === 'role_trader') {
              const sl = sellableList(state, p);
              const maxPrice = sl.reduce((a, x) => Math.max(a, x.price), 0);
              s = 0.5 + ((maxPrice > 0 && state.tradingHouse.length < TRADING_HOUSE_CAPACITY) ? maxPrice * 0.7 : 0)
                + (state.tradingHouse.length >= 1 && state.tradingHouse.length <= 2 ? 0.5 : 0);
            } else if (role === 'role_captain') {
              const held = goodsCount(p);
              s = 1 + (held >= 3 ? held * 0.35 : 0) + (hasStaffed(p, 'bld_wharf') ? 1.5 : 0) - (held === 0 ? 1 : 0);
            } else if (role === 'role_prospector') {
              s = 1.5 + (p.doubloons < 4 ? 1.5 : 0) + state.roles[role].doubloons * 0.5;
            }
            s += state.roles[role].doubloons * 0.35;
            if (s > bestScore + 1e-9) { bestScore = s; best = role; }
          });
          action = { type: 'SELECT_ROLE', role: best || inPlay[0] };
          break;
        }
        case 'SETTLER_HACIENDA': {
          const free = ISLAND_SPACES - islandFilled(p);
          let draw = false;
          if (free >= 2) draw = true;
          else if (free === 1) {
            const raw = rawProductionFor(p);
            let deficit = false;
            for (const g of GOOD_IDS) {
              const t = PLANT_OF_GOOD[g];
              if ((p.island.plantations[t] || 0) > (p.staffed.plantations[t] || 0) && raw[g] > 0) { deficit = true; break; }
              if (g === 'good_corn' && (p.island.plantations.plant_corn || 0) > (p.staffed.plantations.plant_corn || 0)) { deficit = true; break; }
            }
            draw = deficit;
          }
          action = { type: 'SETTLER_HACIENDA', draw };
          break;
        }
        case 'SETTLER_PICK': {
          const opts = settlerPickOptions(state, p);
          let best = null, bestScore = -1e9;
          opts.forEach((t) => {
            let s = 0;
            if (t === 'plant_corn') {
              const unstaffed = (p.island.plantations.plant_corn || 0) - (p.staffed.plantations.plant_corn || 0);
              s = (p.island.plantations.plant_corn === 0 && unstaffed === 0) ? 7 : 4;
            } else if (t === 'quarry') {
              s = 6 + ((p.doubloons >= 6 || p.buildings.length >= 1) ? 2 : 0);
              if ((p.staffed.quarries + p.island.quarries) >= 3) s = 4;
            } else {
              const g = GOOD_OF_PLANT[t];
              const owned = productionBuildingsOwned(p, g);
              const unstaffed = (p.island.plantations[t] || 0) - (p.staffed.plantations[t] || 0);
              if (owned) {
                let cols = 0;
                PRODUCTION_BUILDINGS_BY_GOOD[g].forEach((bid) => {
                  const b = ownedBuilding(p, bid);
                  if (b) cols += b.colonists;
                });
                s = 6 + (cols - (p.staffed.plantations[t] || 0)) + (unstaffed > 0 ? 1 : 0);
              } else if (unstaffed === 0) {
                s = 3;
              } else s = 2;
            }
            if (s > bestScore + 1e-9) { bestScore = s; best = t; }
          });
          action = { type: 'SETTLER_PICK', tile: best === null ? null : best };
          break;
        }
        case 'MAYOR_TAKE': {
          action = { type: 'MAYOR_TAKE', take: state.colonistShip > 0 };
          break;
        }
        case 'MAYOR_PLACE': {
          action = suggestMayorPlacement(state, p);
          break;
        }
        case 'BUILDER': {
          const list = buildableList(state, p);
          if (!list.length) { action = { type: 'BUILDER_PASS' }; break; }
          let best = null, bestNet = -1e9, allLow = true;
          list.forEach((item) => {
            const val = builderValue(state, p, item.buildingId);
            const net = val - item.cost * 0.3;
            if (p.doubloons - item.cost >= 3 || val >= 4) allLow = false;
            if (net > bestNet + 1e-9) { bestNet = net; best = item; }
          });
          if (allLow || bestNet <= 0) action = { type: 'BUILDER_PASS' };
          else action = { type: 'BUILDER_BUILD', buildingId: best.buildingId };
          break;
        }
        case 'CRAFTSMAN': {
          const rs = state.roleState;
          const opts = craftsmanOptions(state, rs, p);
          if (!opts.length) { action = { type: 'CRAFTSMAN_EXTRA', good: null }; break; }
          opts.sort((a, b) => (GOOD_PRICE[b] - GOOD_PRICE[a]) || (state.goodsSupply[a] - state.goodsSupply[b]));
          action = { type: 'CRAFTSMAN_EXTRA', good: opts[0] };
          break;
        }
        case 'TRADER': {
          const sl = sellableList(state, p);
          if (!sl.length) { action = { type: 'TRADER_SELL', good: null }; break; }
          sl.sort((a, b) => (b.price - a.price) || (GOOD_IDS.indexOf(a.good) - GOOD_IDS.indexOf(b.good)));
          const top = sl[0];
          if (top.price === 0 && state.tradingHouse.length < 3) action = { type: 'TRADER_SELL', good: null };
          else action = { type: 'TRADER_SELL', good: top.good };
          break;
        }
        case 'CAPTAIN': {
          const loads = legalLoadOptions(state, p).slice();
          loads.sort((a, b) => (b.vp - a.vp)
            || ((b.kind === 'wharf' ? 1 : 0) - (a.kind === 'wharf' ? 1 : 0))
            || (b.count - a.count)
            || ((a.shipIndex == null ? -1 : a.shipIndex) - (b.shipIndex == null ? -1 : b.shipIndex)));
          const top = loads[0];
          if (!top) { action = firstValid(); break; }
          if (top.kind === 'ship') action = { type: 'CAPTAIN_LOAD', good: top.good, shipIndex: top.shipIndex };
          else action = { type: 'CAPTAIN_WHARF', good: top.good };
          break;
        }
        case 'CAPTAIN_STORE': {
          action = suggestCaptainStore(state, p);
          break;
        }
        default:
          action = firstValid();
      }
    } catch (e) {
      action = firstValid();
    }
    if (!action) return firstValid();
    return action;
  }

  /* ==========================================================================
   * checkInvariants（12 条守恒/一致性；单测与原型每步自检）
   * ========================================================================== */
  function checkInvariants(state) {
    const errs = [];
    const n = state.players.length;
    const rules = PLAYER_COUNT_RULES[n];
    if (!rules) return ['bad player count'];
    // 1 goods
    GOOD_IDS.forEach((g) => {
      let total = state.goodsSupply[g] || 0;
      total += state.tradingHouse.filter((x) => x === g).length;
      state.ships.forEach((s) => { if (s.kind === g) total += s.count; });
      state.players.forEach((p) => { total += p.goods[g] || 0; });
      if (total !== rules.goodsSupply[g]) errs.push(`goods conservation ${g}: ${total} != ${rules.goodsSupply[g]}`);
    });
    // 2 colonists
    let colTotal = state.colonistSupply + state.colonistShip;
    state.players.forEach((p) => { colTotal += totalColonists(p); });
    if (colTotal !== rules.colonistSupply + n) errs.push(`colonist conservation: ${colTotal} != ${rules.colonistSupply + n}`);
    // 3 plantations / quarry
    PLANTATION_IDS.forEach((t) => {
      let total = state.plantationDeck.filter((x) => x === t).length
        + state.plantationDiscard.filter((x) => x === t).length
        + state.faceup.filter((x) => x === t).length;
      state.players.forEach((p) => { total += p.island.plantations[t] || 0; });
      if (total !== rules.plantationCounts[t]) errs.push(`plantation conservation ${t}: ${total} != ${rules.plantationCounts[t]}`);
    });
    let qTotal = state.quarrySupply;
    state.players.forEach((p) => { qTotal += p.island.quarries; });
    if (qTotal !== rules.quarryCount) errs.push(`quarry conservation: ${qTotal} != ${rules.quarryCount}`);
    // 4 VP
    let vpSum = 0; state.players.forEach((p) => { vpSum += p.vp; });
    if (state.vpPool > 0) {
      if (state.vpPool + vpSum !== rules.vpPool) errs.push(`vp conservation: pool ${state.vpPool} + players ${vpSum} != ${rules.vpPool}`);
    } else if (vpSum < rules.vpPool) errs.push(`vp accounting after pool empty: ${vpSum} < ${rules.vpPool}`);
    if (state.vpPool < 0) errs.push('vpPool negative');
    // 5 buildings
    BUILDING_IDS.forEach((id) => {
      let owners = 0;
      state.players.forEach((p) => { owners += p.buildings.filter((b) => b.id === id).length; if (p.buildings.filter((b) => b.id === id).length > MAX_PER_BUILDING) errs.push(`duplicate building ${id} player ${p.id}`); });
      const expected = buildingSupplyCount(id, n);
      if ((state.buildingSupply[id] || 0) + owners !== expected) errs.push(`building conservation ${id}: ${(state.buildingSupply[id] || 0) + owners} != ${expected}`);
    });
    state.players.forEach((p) => {
      let spaces = 0;
      p.buildings.forEach((b) => {
        const def = BUILDINGS[b.id];
        if (!def) { errs.push(`unknown building ${b.id}`); return; }
        spaces += def.spaces;
        if (b.colonists < 0 || b.colonists > def.cap) errs.push(`building colonists out of range ${p.id} ${b.id}`);
      });
      if (spaces !== p.citySpacesUsed) errs.push(`citySpacesUsed mismatch ${p.id}: ${p.citySpacesUsed} != ${spaces}`);
      if (p.citySpacesUsed > CITY_SPACES) errs.push(`citySpacesUsed > 12 ${p.id}`);
      // 6 island
      PLANTATION_IDS.forEach((t) => {
        if ((p.staffed.plantations[t] || 0) < 0 || p.staffed.plantations[t] > (p.island.plantations[t] || 0)) errs.push(`staffed plantations out of range ${p.id} ${t}`);
      });
      if (p.staffed.quarries < 0 || p.staffed.quarries > p.island.quarries) errs.push(`staffed quarries out of range ${p.id}`);
      if (islandFilled(p) > ISLAND_SPACES) errs.push(`islandFilled > 12 ${p.id}`);
      if (p.sanJuan < 0) errs.push(`sanJuan negative ${p.id}`);
      const fill = PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) + p.staffed.quarries + p.buildings.reduce((a, b) => a + b.colonists, 0) + p.sanJuan;
      if (fill !== totalColonists(p)) errs.push(`totalColonists mismatch ${p.id}`);
    });
    // 7 roles
    const quota = rules.roleQuota;
    let picksSum = 0;
    state.players.forEach((p) => {
      const pk = state.picksThisRound[p.id] || 0;
      if (pk < 0 || pk > quota) errs.push(`picksThisRound out of range ${p.id}: ${pk}`);
      picksSum += pk;
    });
    let selectedCount = 0;
    ROLE_IDS.forEach((r) => {
      const card = state.roles[r];
      if (card.selectedBy !== null) {
        selectedCount += 1;
        if (card.doubloons !== 0) errs.push(`selected role has coins ${r}`);
      }
      if (!rules.roleTypesInPlay.includes(r)) {
        if (card.doubloons !== 0 || card.selectedBy !== null) errs.push(`inactive role not idle ${r}`);
      }
    });
    if (selectedCount !== picksSum) errs.push(`role picks mismatch: selected ${selectedCount} != picks ${picksSum}`);
    if (state.phase === 'ROLE_SELECT' && state.activeSeat !== null) {
      const pid = state.players[state.activeSeat].id;
      if ((state.picksThisRound[pid] || 0) >= quota) errs.push('ROLE_SELECT active player already at quota');
    }
    // 8 active player / GAME_OVER
    if (state.phase !== 'GAME_OVER') {
      if (state.activeSeat === null || state.activeSeat < 0 || state.activeSeat >= n) errs.push('activeSeat invalid');
      if (state.rankings) errs.push('rankings before GAME_OVER');
    } else {
      if (state.activeSeat !== null) errs.push('activeSeat not null at GAME_OVER');
      if (!state.rankings) errs.push('rankings missing at GAME_OVER');
      if (!state.endTriggered) errs.push('GAME_OVER without endTriggered');
    }
    // 9 ships
    if (state.ships.length !== rules.shipCapacities.length) errs.push('ship count mismatch');
    const shipKinds = {};
    state.ships.forEach((s, i) => {
      if (s.count < 0 || s.count > s.capacity) errs.push(`ship count out of range ${i}`);
      if ((s.kind === null) !== (s.count === 0)) errs.push(`ship kind/count mismatch ${i}`);
      if (s.kind !== null) {
        if (shipKinds[s.kind]) errs.push(`good ${s.kind} on multiple ships`);
        shipKinds[s.kind] = true;
      }
    });
    // 10 trading house
    if (state.tradingHouse.length > TRADING_HOUSE_CAPACITY) errs.push('tradingHouse > 4');
    // 11 endTriggered/reasons
    const seen = {};
    state.endReasons.forEach((r) => { if (seen[r]) errs.push(`duplicate endReason ${r}`); seen[r] = true; });
    if (state.endTriggered && state.endReasons.length === 0) errs.push('endTriggered without reason');
    // 12 actionSeq
    if (typeof state.actionSeq !== 'number' || state.actionSeq < 0) errs.push('actionSeq invalid');
    return errs;
  }

  /* ==========================================================================
   * 导出（浏览器 + Node 自检共用）
   * ========================================================================== */
  const Engine = {
    setupState, applyAction, getValidActions, getHints, pickBotAction, checkInvariants,
    // 供自检/调试使用的内部工具
    internals: {
      buildRankings, scorePlayer, buildableList, buildCostFields, legalLoadOptions, sellableList,
      suggestMayorPlacement, suggestCaptainStore, settlerPickOptions, rawProductionFor,
      islandFilled, totalColonists, totalCircles, keepAllPossible, warehouseSlots, goodsCount,
    },
  };
  root.IslandEngine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ==========================================================================
 * 以下为原型界面层（浏览器）：状态展示、抽屉/弹层、交互入口 Proto
 * 所有玩法词与文案来自 data.js（VOCAB / LOG_TEMPLATES），图形来自 art.js。
 * ========================================================================== */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  const Engine = root.IslandEngine;
  const I = Engine.internals;
  const HAS_DOM = true;
  const YOU = 'p0';

  let S = null;
  let UI = freshUI();
  let HINTS = null;
  let LOGS = [];
  let botTimer = null;
  let flashTimer = null;
  let confirmTimer = null;
  let turnDeadline = Date.now() + 120000;
  let simOn = false;

  function freshUI() {
    return {
      tab: 'players', overlay: null, lastDecisionKey: null, selRole: null, selTile: null,
      selBuilding: null, selGood: null, selLoad: null, placeDraft: null, storeDraft: null,
      confirmKey: null, flash: null,
    };
  }
  function resetDrafts() {
    UI.selRole = null; UI.selTile = null; UI.selBuilding = null; UI.selGood = null;
    UI.selLoad = null; UI.placeDraft = null; UI.storeDraft = null; UI.confirmKey = null;
  }

  /* ---------- 文案 / 词表 ---------- */
  function t(key, vars) {
    let s = (VOCAB.ui && VOCAB.ui[key]) || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* 主屏「占位条」：概念图里所有文字都是奶油胶囊/横条；真实文案放 title / aria-label / 视觉隐藏 .sr */
  function ph(text, w, cls) {
    return `<span class="ph ${cls || ''}" style="width:${w}px" title="${esc(text)}" aria-label="${esc(text)}"><span class="sr">${esc(text)}</span></span>`;
  }
  function phA(w, cls) {
    return `<i class="ph ${cls || ''}" style="width:${w}px" aria-hidden="true"></i>`;
  }
  function goodLabel(g) { return VOCAB.goods[g].label; }
  function goodShort(g) { return VOCAB.goods[g].short; }
  function tileLabel(tid) { return VOCAB.islandTiles[tid].label; }
  function tileShort(tid) { return VOCAB.islandTiles[tid].short; }
  function bldLabel(id) { return VOCAB.buildings[id].label; }
  function bldShort(id) { return VOCAB.buildings[id].short; }
  function roleLabel(r) { return VOCAB.roles[r].label; }
  function selTag() { return `<i class="sel-tag">${Art.icon('check', 9)}${esc(t('game.picked'))}</i>`; }
  function mePlayer() { return S.players.find((p) => p.id === YOU) || S.players[0]; }
  function playerName(id) { const p = S.players.find((x) => x.id === id); return p ? p.nickname : id; }
  function hints() { return Engine.getHints(S, YOU); }
  function canYouAct() { return !!(S && S.activeSeat !== null && S.phase !== 'GAME_OVER' && S.players[S.activeSeat].id === YOU); }
  function decisionKey() { return [S.round, S.phase, S.activeSeat, S.actionSeq].join('|'); }

  function defaultTab(phase) {
    if (phase === 'ROLE_SELECT') return 'players';
    if (phase === 'SETTLER_HACIENDA' || phase === 'SETTLER_PICK' || phase === 'MAYOR_TAKE' || phase === 'MAYOR_PLACE') return 'island';
    if (phase === 'BUILDER') return 'city';
    if (phase === 'CRAFTSMAN' || phase === 'TRADER' || phase === 'CAPTAIN' || phase === 'CAPTAIN_STORE') return 'goods';
    return 'goods';
  }
  function autoDrawerName(phase) {
    return ({
      ROLE_SELECT: 'role_select',
      SETTLER_HACIENDA: 'settler', SETTLER_PICK: 'settler',
      MAYOR_TAKE: 'mayor_take', MAYOR_PLACE: 'mayor_place',
      BUILDER: 'builder', CRAFTSMAN: 'craftsman', TRADER: 'trader',
      CAPTAIN: 'captain', CAPTAIN_STORE: 'captain_store',
    })[phase] || null;
  }
  function drawerTitle(name) {
    return t(({
      role_select: 'drawer.role_select', settler: 'drawer.settler', mayor_take: 'drawer.mayor_take',
      mayor_place: 'drawer.mayor_place', builder: 'drawer.builder', craftsman: 'drawer.craftsman',
      trader: 'drawer.trader', captain: 'drawer.captain', captain_store: 'drawer.captain_store',
    })[name] || '');
  }
  function subKeyFor(phase) {
    return ({ SETTLER_PICK: 'pass_pick', MAYOR_TAKE: 'pass_take', BUILDER: 'pass_build', CRAFTSMAN: 'pass_extra', TRADER: 'pass_sell' })[phase] || null;
  }

  /* ---------- 日志渲染（logTemplates + 占位符） ---------- */
  function fmtGoodsMap(m) {
    const parts = [];
    GOOD_IDS.forEach((g) => { if (m && m[g] > 0) parts.push(goodShort(g) + '×' + m[g]); });
    return parts.length ? parts.join(t('log.listSep')) : t('log.none');
  }
  function formatEvent(e, state) {
    const st = state || S;
    const players = st ? st.players : [];
    const nameOf = (id) => { const p = players.find((x) => x.id === id); return p ? p.nickname : (id || ''); };
    let tpl = LOG_TEMPLATES[e.type] || e.type;
    const vars = {};
    if (e.round != null) vars.round = e.round;
    const baseActor = e.actorId || e.governorId || e.nextGovernorId || '';
    if (baseActor) vars.player = nameOf(baseActor);
    switch (e.type) {
      case 'ROLE_SELECTED': vars.role = roleLabel(e.role); vars.coins = e.doubloonsTaken; break;
      case 'HACIENDA_TILE': vars.tile = tileLabel(e.tile); break;
      case 'TILE_TAKEN': vars.tile = tileLabel(e.tile); vars.source = t('reason.source.' + e.source); break;
      case 'TILES_REPLENISHED': vars.n = e.drawn.length; vars.m = e.discarded.length; break;
      case 'COLONIST_PLACED':
        vars.building = e.where === 'building' ? bldLabel(e.id) : tileLabel(e.id);
        vars.reason = t('reason.' + e.reason);
        break;
      case 'COLONIST_TAKEN': vars.reason = e.reason === 'privilege' ? t('reason.take.privilege') : t('reason.take.ship'); break;
      case 'COLONISTS_PLACED': vars.placed = e.placed; vars.sanJuan = e.sanJuan; break;
      case 'COLONIST_SHIP_REFILLED': vars.need = e.need; vars.added = e.added; vars.shortfall = e.shortfall ? t('log.shortfall') : ''; break;
      case 'BUILDING_BUILT': vars.building = bldLabel(e.buildingId); vars.coins = e.paid; break;
      case 'GOODS_PRODUCED': {
        const parts = [];
        GOOD_IDS.forEach((g) => { if (e.produced && e.produced[g] > 0) parts.push(e.produced[g] + ' 份' + goodShort(g)); });
        vars.list = parts.length ? parts.join(t('log.listSep')) : t('log.none');
        vars.factory = e.factoryIncome > 0 ? t('log.factory', { n: e.factoryIncome }) : '';
        vars.blocked = '';
        break;
      }
      case 'EXTRA_GOOD_TAKEN': vars.good = goodLabel(e.good); break;
      case 'GOOD_SOLD': vars.good = goodLabel(e.good); vars.price = e.price; break;
      case 'TRADING_HOUSE_EMPTIED': vars.n = e.goods.length || t('log.none'); break;
      case 'GOODS_SHIPPED': vars.good = goodLabel(e.good); vars.count = e.count; vars.vp = e.vp; break;
      case 'WHARF_USED': vars.good = goodLabel(e.good); vars.count = e.count; vars.vp = e.vp; break;
      case 'GOODS_STORED': vars.kept = fmtGoodsMap(e.kept); vars.returned = fmtGoodsMap(e.returned); break;
      case 'SHIPS_UNLOADED': {
        const parts = e.ships.map((s) => goodShort(s.good) + '×' + s.count);
        vars.list = parts.length ? parts.join(t('log.listSep')) : t('log.none');
        break;
      }
      case 'ROUND_ENDED': {
        vars.roles = e.unselected.length ? e.unselected.map(roleLabel).join(t('log.listSep')) : t('log.none');
        break;
      }
      default: break;
    }
    return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  }
  function pushEvents(events, state) {
    (events || []).forEach((e) => { LOGS.push(formatEvent(e, state)); });
    while (LOGS.length > 160) LOGS.shift();
  }

  /* ---------- 行动播报「弹幕」：每有人完成一次行动，屏幕上飘过一条播报（头像 + 文案） ----------
   * 层挂在 .stage 里、手机框之上（不随 render() 重绘），用 WAAPI 从右向左匀速飘过；
   * 托管座位的下一次行动会等播报放完再动（每步约 1.5～2.7s），避免「一眨眼又轮到谁了」。
   * 自检/加速模式下（Proto._setFast(true)）时长缩到 30ms，行为不变。 */
  const DM = { queue: [], active: null, timer: null, endAt: 0, busyUntil: 0, lane: 0, log: [] };
  const DM_LANES = [150, 196, 242];
  const DM_GAP = 150;
  let fastMode = false;
  function dmDuration(text) {
    if (fastMode) return 30;
    const n = [...String(text || '')].length;
    return Math.max(1500, Math.min(2700, 850 + n * 70));
  }
  function syncDanmakuLayer() {
    const layer = document.getElementById('danmakuLayer');
    const phone = document.getElementById('phone');
    const stage = document.querySelector('.stage');
    if (!layer || !phone || !stage) return null;
    const pr = phone.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    layer.style.left = (pr.left - sr.left) + 'px';
    layer.style.top = (pr.top - sr.top) + 'px';
    layer.style.width = pr.width + 'px';
    layer.style.height = pr.height + 'px';
    return layer;
  }
  function clearDanmaku() {
    clearTimeout(DM.timer);
    DM.queue.length = 0; DM.active = null; DM.endAt = 0; DM.busyUntil = 0; DM.lane = 0;
    const layer = document.getElementById('danmakuLayer');
    if (layer) layer.innerHTML = '';
  }
  function enqueueDanmaku(items) {
    if (!items || !items.length) return;
    let t = Math.max(DM.busyUntil || 0, Date.now());
    items.forEach((it) => {
      t += dmDuration(it.text) + DM_GAP;
      DM.queue.push(it);
      DM.log.push(it.text);
    });
    while (DM.log.length > 40) DM.log.shift();
    DM.busyUntil = t;
    pumpDanmaku();
  }
  function pumpDanmaku() {
    if (DM.active) return;
    clearTimeout(DM.timer);
    if (!DM.queue.length) return;
    const layer = syncDanmakuLayer();
    if (!layer) { DM.queue.length = 0; return; }
    const item = DM.queue.shift();
    const seat = item.seat || 0;
    const el = document.createElement('div');
    el.className = 'danmaku pseat-' + seat + (item.kind ? ' dm-' + item.kind : '');
    el.innerHTML = `<span class="dm-av">${Art.catFace(seat, 24)}</span><span class="dm-tx">${esc(item.text)}</span>`;
    layer.appendChild(el);
    const W = layer.clientWidth || 375;
    const w = el.offsetWidth || 260;
    el.style.top = DM_LANES[DM.lane % DM_LANES.length] + 'px';
    DM.lane += 1;
    const dur = dmDuration(item.text);
    const endAt = Date.now() + dur;
    const done = () => {
      if (!DM.active || DM.active.el !== el) return;
      clearTimeout(DM.timer);
      DM.active = null;
      try { el.remove(); } catch (e) { /* ignore */ }
      DM.timer = setTimeout(pumpDanmaku, fastMode ? 5 : 140);
    };
    DM.active = { el, endAt };
    DM.endAt = endAt;
    try {
      const park = Math.max(8, Math.round((W - w) / 2));
      const anim = el.animate(
        [
          { transform: 'translateX(' + (W + 10) + 'px)', offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
          { transform: 'translateX(' + park + 'px)', offset: 0.16 },
          { transform: 'translateX(' + park + 'px)', offset: 0.82 },
          { transform: 'translateX(' + (-w - 16) + 'px)', offset: 1, easing: 'cubic-bezier(.5,0,.9,.6)' },
        ],
        { duration: dur, fill: 'forwards' }
      );
      anim.onfinish = done;
      DM.timer = setTimeout(done, dur + 220);
    } catch (e) {
      el.style.transform = 'translateX(' + Math.max(8, Math.round((W - w) / 2)) + 'px)';
      DM.timer = setTimeout(done, dur);
    }
  }
  /* 一次行动 → 播报队列：主事件 1 条 + 产出/结算类附带事件（每名玩家产出各 1 条），文字全部走 LOG_TEMPLATES / VOCAB */
  function announceAction(actorId, action, res) {
    if (!res || !res.valid || !action) return;
    const st = res.state || S;
    const evs = res.events || [];
    const items = [];
    const used = new Set();
    const seatOf = (id) => { const p = st.players.find((x) => x.id === id); return p ? p.seat : 0; };
    const addEv = (e, kind) => {
      if (!e || used.has(e)) return;
      used.add(e);
      items.push({ text: formatEvent(e, st), seat: seatOf(e.actorId || e.governorId || e.nextGovernorId || actorId), kind: kind || '' });
    };
    const addSay = (key, kind) => {
      const p = st.players.find((x) => x.id === actorId);
      items.push({ text: t(key, { player: p ? p.nickname : actorId }), seat: p ? p.seat : 0, kind: kind || 'pass' });
    };
    const ev = (type) => evs.find((e) => e.type === type);
    switch (action.type) {
      case 'SELECT_ROLE': addEv(ev('ROLE_SELECTED'), 'role'); break;
      case 'SETTLER_HACIENDA': if (action.draw) addEv(ev('HACIENDA_TILE'), 'tile'); else addSay('announce.pass_hacienda'); break;
      case 'SETTLER_PICK': if (action.tile) addEv(ev('TILE_TAKEN'), 'tile'); else addSay('announce.pass_pick'); break;
      case 'MAYOR_TAKE': if (action.take) addEv(ev('COLONIST_TAKEN'), 'colonist'); else addSay('announce.pass_take'); break;
      case 'MAYOR_PLACE': addEv(ev('COLONISTS_PLACED'), 'colonist'); break;
      case 'BUILDER_BUILD': addEv(ev('BUILDING_BUILT'), 'build'); break;
      case 'BUILDER_PASS': addSay('announce.pass_build'); break;
      case 'CRAFTSMAN_EXTRA': if (action.good) addEv(ev('EXTRA_GOOD_TAKEN'), 'good'); else addSay('announce.pass_extra'); break;
      case 'TRADER_SELL': if (action.good) addEv(ev('GOOD_SOLD'), 'sell'); else addSay('announce.pass_sell'); break;
      case 'CAPTAIN_LOAD': addEv(ev('GOODS_SHIPPED'), 'ship'); break;
      case 'CAPTAIN_WHARF': addEv(ev('WHARF_USED'), 'ship'); break;
      case 'CAPTAIN_STORE': addEv(ev('GOODS_STORED'), 'store'); break;
      default: break;
    }
    /* 烘焙结算：每名有产出的玩家一条 */
    evs.forEach((e) => { if (e.type === 'GOODS_PRODUCED' && e.produced && Object.keys(e.produced).length) addEv(e, 'prod'); });
    /* 自动安置（管家阶段系统代放）/ 橱窗清空 / 满船卸货 / 轮末与轮初（轮末轮初用短播报文案） */
    evs.forEach((e) => {
      if (e.type === 'COLONISTS_PLACED' || e.type === 'TRADING_HOUSE_EMPTIED' || e.type === 'SHIPS_UNLOADED') { addEv(e, 'round'); return; }
      if (e.type === 'ROUND_START' || e.type === 'ROUND_ENDED') {
        if (used.has(e)) return;
        used.add(e);
        const who = e.type === 'ROUND_START' ? e.governorId : e.nextGovernorId;
        const wp = st.players.find((x) => x.id === who);
        items.push({ text: t(e.type === 'ROUND_START' ? 'announce.round_start' : 'announce.round_end', { round: e.round, player: wp ? wp.nickname : (who || '') }), seat: wp ? wp.seat : 0, kind: 'round' });
      }
    });
    if (!items.length) addSay('announce.done');
    enqueueDanmaku(items);
  }

  /* ---------- 状态更新 / 托管驱动 ---------- */
  function resetTimer() { turnDeadline = Date.now() + TURN_TIMEOUT_SECONDS * 1000; }
  function showFlash(msg) {
    UI.flash = msg;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { UI.flash = null; render(); }, 2600);
    render();
  }
  function armConfirm(key) {
    UI.confirmKey = key;
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => { if (UI.confirmKey === key) { UI.confirmKey = null; render(); } }, 3000);
    render();
  }
  function humanAct(action) {
    if (!S || !canYouAct()) return false;
    const res = Engine.applyAction(S, YOU, action);
    if (!res.valid) {
      UI.confirmKey = null;
      showFlash(t('err.' + (res.error || res.errorCode)));
      return false;
    }
    S = res.state;
    pushEvents(res.events, S);
    announceAction(YOU, action, res);
    UI.confirmKey = null;
    resetTimer();
    render();
    scheduleBot();
    return true;
  }
  /* 托管步速：等当前行动播报（弹幕）全部飘完再动，让每次行动都看得清 */
  function botWaitMs() {
    if (fastMode) return 20;
    const remain = Math.max(0, DM.busyUntil - Date.now());
    return Math.max(320, remain + 60);
  }
  function scheduleBot() {
    clearTimeout(botTimer);
    if (simOn || !S || S.phase === 'GAME_OVER') return;
    if (S.activeSeat === null) return;
    const active = S.players[S.activeSeat];
    if (!active || active.id === YOU) return;
    botTimer = setTimeout(() => {
      if (simOn || !S || S.phase === 'GAME_OVER' || S.activeSeat === null) return;
      const cur = S.players[S.activeSeat];
      if (!cur || cur.id === YOU) return;
      try {
        let action = Engine.pickBotAction(S, cur.id);
        let res = Engine.applyAction(S, cur.id, action);
        if (!res.valid) {
          const va = Engine.getValidActions(S, cur.id);
          if (va.length) { action = va[0].action; res = Engine.applyAction(S, cur.id, action); }
        }
        if (res && res.valid) {
          S = res.state; pushEvents(res.events, S);
          announceAction(cur.id, action, res);
          render();
          scheduleBot();
        } else {
          console.error('[island-proto] bot action invalid', action, res);
        }
      } catch (err) { console.error(err); }
    }, botWaitMs());
  }
  function simulateLocal(n, seed) {
    let st = Engine.setupState(n, seed);
    const logs = [];
    let actions = 0;
    const invErrors = [];
    try {
      while (st.phase !== 'GAME_OVER' && actions < 2500 && st.round <= 120) {
        const iv = Engine.checkInvariants(st);
        if (iv.length) { invErrors.push(...iv.slice(0, 3)); break; }
        const actor = st.players[st.activeSeat].id;
        let action = Engine.pickBotAction(st, actor);
        let res = Engine.applyAction(st, actor, action);
        if (!res.valid) {
          const va = Engine.getValidActions(st, actor);
          if (!va.length) { invErrors.push('NO_VALID_ACTION:' + st.phase); break; }
          res = Engine.applyAction(st, actor, va[0].action);
          if (!res.valid) { invErrors.push('FALLBACK_INVALID:' + st.phase + ':' + JSON.stringify(res)); break; }
        }
        (res.events || []).forEach((e) => { logs.push(formatEvent(e, res.state)); });
        while (logs.length > 400) logs.shift();
        st = res.state; actions += 1;
      }
    } catch (err) {
      invErrors.push('EXCEPTION:' + (err && err.message ? err.message : String(err)));
    }
    const iv = Engine.checkInvariants(st);
    if (iv.length) invErrors.push(...iv.slice(0, 3));
    const over = st.phase === 'GAME_OVER';
    return {
      state: st, logs, actions, over, round: st.round,
      invariantErrors: invErrors,
      scores: (st.rankings || []).map((r) => `${r.rank}.${playerNameIn(st, r.playerId)}:${r.score}`).slice(),
      seed: st.seed,
    };
  }
  function playerNameIn(st, id) { const p = st.players.find((x) => x.id === id); return p ? p.nickname : id; }

  /* 演示直达：全托管快进到「你」处于指定阶段（真实合法状态；供导览面板预览抽屉） */
  function findDemoState(n, phase) {
    for (let s = 0; s < 80; s++) {
      let st = Engine.setupState(n, 'demo-' + phase + '-' + s);
      const logs = [];
      let steps = 0;
      const hit = () => st.phase === phase && st.activeSeat !== null && st.players[st.activeSeat].id === YOU;
      while (st.phase !== 'GAME_OVER' && steps < 1200) {
        if (hit()) return { state: st, logs };
        const actor = st.players[st.activeSeat].id;
        let action = null;
        if (actor === YOU && st.phase === 'ROLE_SELECT') {
          const want = phase === 'CRAFTSMAN' ? 'role_craftsman' : (phase === 'SETTLER_HACIENDA' ? 'role_settler' : null);
          const h = Engine.getHints(st, YOU);
          if (want && h.selectableRoles.includes(want)) action = { type: 'SELECT_ROLE', role: want };
        }
        if (!action && actor === YOU && st.phase === 'BUILDER' && phase === 'SETTLER_HACIENDA') {
          const h = Engine.getHints(st, YOU);
          if (h.builder.buildable.some((x) => x.buildingId === 'bld_hacienda')) action = { type: 'BUILDER_BUILD', buildingId: 'bld_hacienda' };
        }
        if (!action && actor === YOU && st.phase === 'BUILDER' && phase === 'CAPTAIN_STORE') {
          const h = Engine.getHints(st, YOU);
          for (const wid of ['bld_small_warehouse', 'bld_large_warehouse']) {
            if (h.builder.buildable.some((x) => x.buildingId === wid)) { action = { type: 'BUILDER_BUILD', buildingId: wid }; break; }
          }
        }
        if (!action) action = Engine.pickBotAction(st, actor);
        let res = Engine.applyAction(st, actor, action);
        if (!res.valid) {
          const va = Engine.getValidActions(st, actor);
          if (!va.length) break;
          res = Engine.applyAction(st, actor, va[0].action);
          if (!res.valid) break;
        }
        (res.events || []).forEach((e) => logs.push(formatEvent(e, res.state)));
        while (logs.length > 160) logs.shift();
        st = res.state; steps += 1;
      }
    }
    return null;
  }

  /* ---------- 抽屉/弹层开关 ---------- */
  function openDrawer(name) {
    UI.overlay = { type: 'drawer', name };
    UI.confirmKey = null;
    if (name === 'mayor_place') ensurePlaceDraft();
    if (name === 'captain_store') ensureStoreDraft();
    return true;
  }
  function ensurePlaceDraft() {
    if (UI.placeDraft) return;
    const h = hints();
    const sug = h.mayor.suggested || { plantations: {}, quarries: 0, buildings: {} };
    const plants = {};
    PLANTATION_IDS.forEach((t) => { plants[t] = 0; });
    if (sug.plantations) Object.keys(sug.plantations).forEach((t) => { if (PLANTATION_IDS.includes(t)) plants[t] = sug.plantations[t] || 0; });
    const blds = {};
    mePlayer().buildings.forEach((b) => { blds[b.id] = (sug.buildings && sug.buildings[b.id]) || 0; });
    UI.placeDraft = { plantations: plants, quarries: sug.quarries || 0, buildings: blds };
  }
  function placeTotal() {
    const d = UI.placeDraft; if (!d) return 0;
    return PLANTATION_IDS.reduce((a, t) => a + (d.plantations[t] || 0), 0) + d.quarries
      + Object.keys(d.buildings).reduce((a, id) => a + (d.buildings[id] || 0), 0);
  }
  function ensureStoreDraft() {
    if (UI.storeDraft) return;
    const h = hints();
    const sug = h.captain.suggestedStore;
    const held = GOOD_IDS.filter((g) => mePlayer().goods[g] > 0);
    UI.storeDraft = {
      warehouseKinds: sug && sug.warehouseKinds ? sug.warehouseKinds.filter((g) => held.includes(g)) : [],
      windroseGood: sug && sug.windroseGood && held.includes(sug.windroseGood) ? sug.windroseGood : null,
    };
  }
  function storePreview(d) {
    const me = mePlayer();
    const kept = {}, returned = {};
    GOOD_IDS.forEach((g) => {
      const qty = me.goods[g] || 0;
      const keep = d.warehouseKinds.includes(g) ? qty : (d.windroseGood === g ? Math.min(1, qty) : 0);
      const back = qty - keep;
      if (keep > 0) kept[g] = keep;
      if (back > 0) returned[g] = back;
    });
    return { kept, returned };
  }
  function storeDraftValid() {
    if (!UI.storeDraft) return false;
    const me = mePlayer();
    const h = hints();
    const d = UI.storeDraft;
    if (d.warehouseKinds.length > h.captain.warehouseSlots) return false;
    for (const g of d.warehouseKinds) { if (!GOOD_IDS.includes(g) || me.goods[g] <= 0) return false; }
    if (d.windroseGood) {
      if (!GOOD_IDS.includes(d.windroseGood) || me.goods[d.windroseGood] <= 0) return false;
      if (d.warehouseKinds.includes(d.windroseGood)) return false;
    }
    return true;
  }
  function isDrawerOpen() { return !!(UI.overlay && UI.overlay.type === 'drawer'); }
  function applyDraftFromAction(act) {
    if (!act) return;
    const plants = {};
    PLANTATION_IDS.forEach((t) => { plants[t] = (act.plantations && act.plantations[t]) || 0; });
    const blds = {};
    mePlayer().buildings.forEach((b) => { blds[b.id] = (act.buildings && act.buildings[b.id]) || 0; });
    UI.placeDraft = { plantations: plants, quarries: act.quarries || 0, buildings: blds };
  }
  function confirmLoadAction() {
    const sel = UI.selLoad;
    if (!sel) return false;
    const action = sel.kind === 'ship'
      ? { type: 'CAPTAIN_LOAD', good: sel.good, shipIndex: sel.shipIndex }
      : { type: 'CAPTAIN_WHARF', good: sel.good };
    if (sel.kind === 'wharf' && UI.confirmKey !== 'wharf') { armConfirm('wharf'); return false; }
    return humanAct(action);
  }
  function submitStore() {
    if (!storeDraftValid()) { showFlash(t('err.INVALID_STORAGE')); return; }
    const d = UI.storeDraft;
    const action = { type: 'CAPTAIN_STORE', warehouseKinds: d.warehouseKinds.slice() };
    if (d.windroseGood) action.windroseGood = d.windroseGood;
    humanAct(action);
  }
  function submitPlace() {
    ensurePlaceDraft();
    const h = hints();
    if (placeTotal() !== h.mayor.mustPlace) { showFlash(t('err.INVALID_PLACEMENT')); return; }
    const d = UI.placeDraft;
    humanAct({ type: 'MAYOR_PLACE', plantations: Object.assign({}, d.plantations), quarries: d.quarries, buildings: Object.assign({}, d.buildings) });
  }

  /* ---------- 新决策点处理：默认页签 + 自动抽屉（只在 decisionKey 变化时一次） ---------- */
  function ensureDecisionUI() {
    const key = decisionKey();
    if (key === UI.lastDecisionKey) return;
    UI.lastDecisionKey = key;
    UI.confirmKey = null;
    clearTimeout(confirmTimer);
    resetDrafts();
    resetTimer();
    if (S.phase === 'GAME_OVER') { UI.overlay = null; return; }
    UI.tab = defaultTab(S.phase);
    const youActive = S.activeSeat !== null && S.players[S.activeSeat].id === YOU;
    if (youActive && autoDrawerName(S.phase)) {
      openDrawer(autoDrawerName(S.phase));
    } else if (UI.overlay && UI.overlay.type === 'drawer') {
      UI.overlay = null;
    }
  }

  /* ==========================================================================
   * 页面渲染
   * ========================================================================== */
  /* 抽屉滚动位置：同一 overlay + 同一 decisionKey 内重绘（如选铺子 / 选田）时保留 .sheet-body 的 scrollTop，
   * 切抽屉 / 新决策点 / 关闭时自然重置为 0（避免「滑到底点一间铺子，列表弹回顶部，看不到自己选中了哪间」）。 */
  let prevOverlaySig = '';
  function overlaySig() {
    const o = UI.overlay; if (!o) return '';
    const id = o.type === 'drawer' ? o.name : (o.type === 'player' ? o.playerId : (o.type === 'building' ? o.buildingId : ''));
    return o.type + ':' + id + '|' + decisionKey();
  }
  function render() {
    if (!S || !HAS_DOM) return;
    HINTS = Engine.getHints(S, YOU);
    ensureDecisionUI();
    const rootEl = document.getElementById('phone');
    if (!rootEl) return;
    const prevBodyEl = rootEl.querySelector('.sheet-body');
    const prevSig = prevOverlaySig;
    const prevSheetScroll = prevBodyEl ? prevBodyEl.scrollTop : 0;
    const youActive = canYouAct();
    const phaseLabel = t('phase.' + S.phase);
    const active = S.activeSeat !== null ? S.players[S.activeSeat] : null;
    const gov = S.players[S.governorSeat];
    const pending = youActive && autoDrawerName(S.phase) && !(UI.overlay && UI.overlay.type === 'drawer') && defaultTab(S.phase);
    const statusLine = youActive ? t('top.yourTurn') : (active ? t('top.waiting', { player: active.nickname }) : phaseLabel);
    const roundText = t('top.round', { round: S.round }) + ' · ' + phaseLabel;
    const topTitle = roundText + ' · ' + statusLine + ' · ' + t('top.governor', { player: gov.nickname });
    /* 顶栏（对齐概念图：左粉圆星标徽章 + 小旗胶囊 · 中蓝帽猫头吉祥物 · 右时钟胶囊 + 粉花星徽章） */
    const top = `
      <header class="topbar">
        <div class="tb-left">
          <span class="tb-badge" title="${esc(roundText)}" aria-label="${esc(roundText)}">${Art.badgeStar(28)}</span>
          <span class="tb-round" title="${esc(topTitle)}" aria-label="${esc(topTitle)}">
            <span class="tb-flag" aria-hidden="true">${Art.flagMini(12)}</span>
            <i class="ph ph-green" aria-hidden="true"></i><i class="ph ph-tan" aria-hidden="true"></i>
            <span class="sr">${esc(topTitle)}</span>
          </span>
        </div>
        <span class="tb-mascot" aria-hidden="true">${Art.mascot(58)}</span>
        <div class="tb-right">
          <span class="timer" id="timerPill" title="${esc(statusLine)}" aria-label="${esc(statusLine)}">${Art.icon('clock', 15)}<i class="ph ph-tan" id="timerBar" aria-hidden="true"></i><b id="timerText" class="sr">2:00</b></span>
          <span class="tb-flower" title="${esc(VOCAB.terms.vp)}" aria-label="${esc(VOCAB.terms.vp)}">${Art.badgeFlower(28)}</span>
        </div>
      </header>`;
    /* 4 张奶油页签大卡（插画 + 真实页签名；选中态整卡粉渐变） */
    const tabs = ['players', 'island', 'city', 'goods'].map((tab) => `
      <button type="button" class="tab ${UI.tab === tab ? 'on' : ''}" onclick="Proto.switchTab('${tab}')" aria-label="${esc(t('tab.' + tab))}" title="${esc(t('tab.' + tab))}">
        <span class="tab-ic">${Art.tabIcon(tab, 34)}</span>
        <span class="tab-tx">${esc(t('tab.' + tab))}</span>
        ${pending && tab === defaultTab(S.phase) ? '<i class="reddot"></i>' : ''}
      </button>`).join('');
    let content = '', dock = '';
    if (S.phase !== 'GAME_OVER') {
      content = renderTab(UI.tab);
      dock = `<div class="dock">${renderActionBar()}</div>`;
    }
    const oppStrip = S.phase !== 'GAME_OVER' ? renderOppStrip() : '';
    const overlay = renderOverlay();
    const flash = UI.flash ? `<div class="flash-toast" role="status">${esc(UI.flash)}</div>` : '';
    rootEl.innerHTML = `<div class="island-screen phase-${S.phase}">${top}
      <nav class="tabs" aria-label="tabs">${tabs}</nav>
      <main class="main-area" id="mainArea">${oppStrip}${content}</main>
      ${dock}${flash}${overlay}
      <div id="coachMark" class="coach-mark" hidden></div>
    </div>`;
    const nextSig = overlaySig();
    if (nextSig && nextSig === prevSig && prevSheetScroll > 0) {
      const nextBody = rootEl.querySelector('.sheet-body');
      if (nextBody) nextBody.scrollTop = prevSheetScroll;
    }
    prevOverlaySig = nextSig;
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    const el = document.getElementById('timerText');
    if (!el) return;
    if (!S || S.phase === 'GAME_OVER') { el.textContent = '—'; return; }
    const remain = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
    const mm = Math.floor(remain / 60), ss = String(remain % 60).padStart(2, '0');
    el.textContent = mm + ':' + ss;
    const pill = document.getElementById('timerPill');
    if (pill) { pill.classList.toggle('warn', remain <= 10); pill.title = '倒计时 ' + mm + ':' + ss; pill.setAttribute('aria-label', '倒计时 ' + mm + ':' + ss); }
  }

  /* 主屏/抽屉底栏按钮：文字真实可见（粉色主操作 / 黄色次操作）；两侧圆钮带小字说明（规则 / 记录） */
  function btnPrimary(label, onclick, disabled, extraCls) {
    return `<button type="button" class="btn-primary ${extraCls || ''}" onclick="${onclick}" ${disabled ? 'disabled' : ''} title="${esc(label)}" aria-label="${esc(label)}"><span class="btn-ic">${Art.icon('shipMini', 23)}</span><span class="btn-tx">${esc(label)}</span></button>`;
  }
  function btnSecondary(label, onclick, extraCls) {
    return `<button type="button" class="btn-secondary ${extraCls || ''}" onclick="${onclick}" title="${esc(label)}" aria-label="${esc(label)}"><span class="btn-ic">${Art.icon('cup', 19)}</span><span class="btn-tx">${esc(label)}</span></button>`;
  }
  function cornerLeft() {
    return `<span class="ab-corner"><button type="button" class="ab-side gear" onclick="Proto.openRules()" aria-label="${esc(t('sheet.rules'))}" title="${esc(t('sheet.rules'))}">${Art.icon('gear', 22)}</button><i class="ab-cap">${esc(t('sheet.rules'))}</i></span>`;
  }
  function cornerRight() {
    return `<span class="ab-corner"><button type="button" class="ab-side swirl" onclick="Proto.openLog()" aria-label="${esc(t('sheet.log'))}" title="${esc(t('sheet.log'))}">${Art.icon('swirl', 22)}</button><i class="ab-cap">${esc(t('sheet.log'))}</i></span>`;
  }
  function actionState() {
    const phase = S.phase;
    const open = isDrawerOpen();
    const h = HINTS || hints();
    let label = '', disabled = false, sub = null, subKey = null;
    switch (phase) {
      case 'ROLE_SELECT': {
        const sel = UI.selRole;
        const taken = sel ? (S.roles[sel].doubloons + (sel === 'role_prospector' ? 1 : 0)) : 0;
        label = t('action.choose_role') + (sel ? ' +' + taken : '');
        disabled = open && !sel;
        break;
      }
      case 'SETTLER_HACIENDA': label = t('action.hacienda_draw'); sub = t('action.skip_hacienda'); break;
      case 'SETTLER_PICK': label = t('action.take_tile'); disabled = open && !UI.selTile; sub = t('action.pass_pick'); subKey = 'pass_pick'; break;
      case 'MAYOR_TAKE': label = t('action.take_colonist'); sub = t('action.pass_take'); subKey = 'pass_take'; break;
      case 'MAYOR_PLACE':
        label = t('action.confirm_place');
        if (open) { ensurePlaceDraft(); disabled = placeTotal() !== h.mayor.mustPlace; }
        sub = t('action.suggest_place');
        break;
      case 'BUILDER': label = t('action.build'); disabled = open && !UI.selBuilding; sub = t('action.pass_build'); subKey = 'pass_build'; break;
      case 'CRAFTSMAN': label = t('action.take_extra'); disabled = open && !UI.selGood; sub = t('action.skip_extra'); subKey = 'pass_extra'; break;
      case 'TRADER': label = t('action.sell'); disabled = open && !UI.selGood; sub = t('action.pass_sell'); subKey = 'pass_sell'; break;
      case 'CAPTAIN':
        label = (open && UI.selLoad && UI.selLoad.kind === 'wharf' && UI.confirmKey === 'wharf') ? t('action.confirm_wharf') : t('action.load');
        disabled = open && !UI.selLoad;
        break;
      case 'CAPTAIN_STORE':
        label = t('action.confirm_store');
        if (open) { ensureStoreDraft(); disabled = !storeDraftValid(); }
        sub = t('action.suggest_store');
        break;
      default: break;
    }
    let subLabel = sub;
    let subConfirm = false;
    if (subKey && UI.confirmKey === subKey) { subLabel = t('action.confirm_pass'); subConfirm = true; }
    return { label, disabled, sub, subLabel, subConfirm, subKey };
  }
  function renderActionBar() {
    const a = actionState();
    const left = cornerLeft();
    const right = cornerRight();
    if (!canYouAct()) {
      const active = S.players[S.activeSeat];
      const waitLabel = t('top.waiting', { player: active ? active.nickname : '' });
      const phaseLabel = t('phase.' + S.phase);
      const waitBtn = `<button type="button" class="btn-secondary" disabled title="${esc(waitLabel + ' · ' + phaseLabel)}" aria-label="${esc(phaseLabel)}"><span class="btn-ic">${Art.icon('cup', 19)}</span><span class="btn-tx">${esc(phaseLabel)}</span></button>`;
      return `<footer class="actionbar">${left}<div class="ab-actions">${btnPrimary(waitLabel, '', true)}${waitBtn}</div>${right}</footer>`;
    }
    const main = btnPrimary(a.label, 'Proto.primary()', a.disabled);
    const sub = a.sub ? btnSecondary(a.subLabel, 'Proto.secondary()', a.subConfirm ? 'confirm' : '') : '';
    return `<footer class="actionbar">${left}<div class="ab-actions">${main}${sub}</div>${right}</footer>`;
  }

  /* ---------- 页签内容 ---------- */
  /* 对手条：与其它玩法（璀璨宝石 / 喵喵林间）一致——横排小卡置于主区顶部，4 个页签切换时都常驻；
   * 显示公开信息（奶油币 / 庄园格 n/12 / 小镇格 n/12）；奶油星对他人保密（点开详情显示「？」）。 */
  function renderOppStrip() {
    const others = S.players.filter((p) => p.id !== YOU);
    if (!others.length) return '';
    const cards = others.map((p) => {
      const acting = S.activeSeat === p.seat && S.phase !== 'GAME_OVER';
      const lbl = `${p.nickname}${acting ? ' · ' + phaseLabelOf(S.phase) : ''} · ${VOCAB.terms.doubloon} ${p.doubloons} · ${t('game.islandSpaces', { n: I.islandFilled(p) })} · ${t('game.citySpaces', { n: p.citySpacesUsed })}`;
      return `<button type="button" class="opp-card pseat-${p.seat} ${acting ? 'acting' : ''}" onclick="Proto.openPlayer('${p.id}')" title="${esc(lbl)}" aria-label="${esc(lbl)}">
        <span class="opp-top">
          <span class="opp-av">${Art.catFace(p.seat, 28)}</span>
          <span class="opp-name">${esc(p.nickname)}</span>
          ${acting ? `<i class="opp-turn" aria-hidden="true">${Art.icon('clock', 11)}</i>` : ''}
        </span>
        <span class="opp-stats">
          <span class="opp-st"><i>${Art.miscIcon('coin', 11)}</i><b>${p.doubloons}</b></span>
          <span class="opp-st"><i>${Art.tileIcon('plant_corn', 11)}</i><b>${I.islandFilled(p)}</b>/12</span>
          <span class="opp-st"><i>${Art.buildingIcon('bld_small_market', 11)}</i><b>${p.citySpacesUsed}</b>/12</span>
        </span>
      </button>`;
    }).join('');
    return `<div class="opp-strip" role="group" aria-label="${esc(t('tab.players'))} · ${esc(VOCAB.terms.doubloon)} / ${esc(VOCAB.terms.island)} / ${esc(VOCAB.terms.city)}">${cards}</div>`;
  }
  function phaseLabelOf(phase) { return t('phase.' + phase); }
  function renderTab(tab) {
    if (tab === 'players') return renderPlayersTab();
    if (tab === 'island') return renderIslandTab();
    if (tab === 'city') return renderCityTab();
    return renderGoodsTab();
  }
  function secHead(title, right) {
    return `<div class="sec-head"><h2>${esc(title)}</h2>${right ? `<span class="sec-right">${right}</span>` : ''}</div>`;
  }

  function renderPlayersTab() {
    const n = S.players.length;
    const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
    const quota = PLAYER_COUNT_RULES[n].roleQuota;
    const me = mePlayer();
    const picked = S.picksThisRound[me.id] || 0;
    const h = HINTS || hints();
    const rolesTaken = ROLE_IDS.filter((r) => S.roles[r].selectedBy)
      .map((r) => `${roleLabel(r)}（${playerName(S.roles[r].selectedBy)}）`).join(t('log.listSep')) || t('log.none');
    const roleCards = ROLE_IDS.map((role) => {
      const card = S.roles[role];
      const isIn = inPlay.includes(role);
      const sel = card.selectedBy ? S.players.find((p) => p.id === card.selectedBy) : null;
      const canPick = canYouAct() && S.phase === 'ROLE_SELECT' && h.selectableRoles.includes(role);
      const canTap = canPick || (!isIn && canYouAct() && S.phase === 'ROLE_SELECT');
      return `<div class="role-card r-${role} ${isIn ? '' : 'out'} ${sel ? 'taken' : ''} ${canPick ? 'pickable' : ''}" ${canTap ? `onclick="Proto.pickRole('${role}')"` : ''} title="${esc(VOCAB.roles[role].desc + (isIn ? '' : ' · ' + t('game.roleOffDesc', { n })))}">
        <span class="rc-ic">${Art.roleIcon(role, 36)}</span>
        <span class="rc-name">${esc(roleLabel(role))}</span>
        <span class="rc-coin">${Art.miscIcon('coin', 12)}<b>${card.doubloons}</b></span>
        ${sel ? `<span class="rc-tag pseat-${sel.seat}">${esc(sel.nickname)}</span>` : ''}
        ${!isIn ? `<span class="rc-off">${Art.icon('lock', 11)}</span>` : ''}
      </div>`;
    }).join('');
    const players = S.players.map((p) => {
      const you = p.id === YOU;
      const isGov = p.seat === S.governorSeat;
      const isActive = S.activeSeat === p.seat && S.phase !== 'GAME_OVER';
      const vpShown = (you || S.phase === 'GAME_OVER') ? p.vp : t('game.vp_hidden');
      const total = I.totalColonists(p);
      return `<button type="button" class="player-row pseat-${p.seat} ${you ? 'you' : ''} ${isActive ? 'active' : ''}" onclick="Proto.openPlayer('${p.id}')">
        <span class="pl-avatar">${Art.catFace(p.seat, 36)}</span>
        <span class="pl-main">
          <span class="pl-name">${esc(p.nickname)}${you ? `<i class="tag you">${esc(t('game.you'))}</i>` : ''}${isGov ? `<i class="tag gov">${Art.icon('crown', 10)}${esc(VOCAB.terms.governor)}</i>` : ''}</span>
          <span class="pl-stats">
            <span class="stat">${Art.miscIcon('coin', 12)}<b>${p.doubloons}</b></span>
            <span class="stat vp">${Art.miscIcon('star', 12)}<b>${vpShown}</b></span>
            <span class="stat">${Art.tileIcon('plant_corn', 12)}<b>${I.islandFilled(p)}</b>/12</span>
            <span class="stat">${Art.buildingIcon('bld_small_market', 12)}<b>${p.citySpacesUsed}</b>/12</span>
            <span class="stat">${Art.miscIcon('colonist', 12)}<b>${total}</b></span>
          </span>
        </span>
        <span class="pl-chev">${Art.icon('chev', 14)}</span>
      </button>`;
    }).join('');
    return `
      ${secHead(esc(VOCAB.terms.role), `<span class="pill">${esc(t('game.quota', { picked, quota }))}</span>`)}
      <div class="roles-grid">${roleCards}</div>
      <div class="taken-line">${esc(t('game.rolesTaken', { list: rolesTaken }))}</div>
      ${secHead(esc(VOCAB.terms.island + ' · ' + VOCAB.terms.city), `<span class="pill">${S.players.length} ${esc(VOCAB.terms.colonist)}</span>`)}
      <div class="players-list">${players}</div>`;
  }

  function tileStaffedCount(me, id) { return id === 'quarry' ? me.staffed.quarries : (me.staffed.plantations[id] || 0); }
  /* 主屏庄园页（tab2）：上半屏 = 海洋岛屿场景 + 12 格水彩农田（4×3，与原版规则「庄园 12 格」一致；仅当田块上真的有帮工时才在下沿画小猫头＝这只小猫在这块地工作），
   * 下半屏 = 我的 12 格小镇（4×3，紧凑版，与玩家详情同构）。行情看第 4 页签、铺子库存看第 3 页签。
   * 点场景打开「甜品岛详情」抽屉；点小镇铺子看铺子详情。 */
  function islandFilledList(me) {
    const filled = [];
    PLANTATION_IDS.forEach((t) => {
      const total = me.island.plantations[t] || 0, st = me.staffed.plantations[t] || 0;
      for (let i = 0; i < total; i++) filled.push({ id: t, staffed: i < st });
    });
    for (let i = 0; i < me.island.quarries; i++) filled.push({ id: 'quarry', staffed: i < me.staffed.quarries });
    return filled;
  }
  function renderIslandTab() {
    const me = mePlayer();
    const filled = islandFilledList(me);
    const SLOTS = ISLAND_SPACES; /* 12 格（4×3）：与原版规则「庄园 12 格」一致 */
    let tiles = '';
    for (let i = 0; i < SLOTS; i++) {
      const f = filled[i];
      if (f) {
        const lbl = tileLabel(f.id) + (f.staffed ? ' · ' + VOCAB.terms.colonist : '');
        tiles += `<div class="tile-card tk-${f.id} ${f.staffed ? 'is-staffed' : ''}" title="${esc(lbl)}" aria-label="${esc(lbl)}">
          <span class="tc-ic">${Art.tileIcon(f.id, 34)}</span>
          ${f.staffed ? `<span class="tc-cat" aria-hidden="true">${Art.mascot(22)}</span>` : ''}
        </div>`;
      } else {
        tiles += `<div class="tile-card empty" aria-hidden="true"><span class="tc-empty">${Art.miscIcon('emptySlot', 18)}</span></div>`;
      }
    }
    const extra = filled.length > SLOTS ? filled.length - SLOTS : 0;
    const moreLbl = t('game.islandMore', { n: extra });
    const more = extra > 0 ? `<button type="button" class="island-more" onclick="Proto.openIsland()" title="${esc(moreLbl)}" aria-label="${esc(moreLbl)}">+${extra}</button>` : '';
    const lbl = `${t('game.islandSpaces', { n: I.islandFilled(me) })} · ${t('sheet.island')}`;
    const free = CITY_SPACES - me.citySpacesUsed;
    return `
      <section class="panel island-panel solo" onclick="Proto.openIsland()" aria-label="${esc(lbl)}" title="${esc(lbl)}">
        <div class="sea">
          <div class="scene-art" aria-hidden="true">${Art.islandScene()}</div>
          <div class="island-tiles">${tiles}</div>
          ${more}
        </div>
      </section>
      <section class="town-block" aria-label="${esc(t('game.citySpaces', { n: me.citySpacesUsed }))}">
        ${secHead(esc(VOCAB.terms.city), `<span class="pill">${esc(t('game.citySpaces', { n: me.citySpacesUsed }))}${free > 0 ? ' · ' + esc(t('game.freeSpaces', { n: free })) : ''}</span>`)}
        <div class="city-grid compact">${cityCellsHtml(me)}</div>
      </section>`;
  }

  /* 岛屿详情抽屉（主屏放不下的信息：全部田块/帮工、明牌田、牌堆与对手，保留真实文字） */
  function renderIslandSheet() {
    const me = mePlayer();
    const tilesHtml = PLANTATION_IDS.map((tid) => {
      const total = me.island.plantations[tid] || 0, st = me.staffed.plantations[tid] || 0;
      if (!total) return '';
      return `<span class="pd-tile tk-${tid}">${Art.tileIcon(tid, 20)}<span>${esc(tileShort(tid))} ×${total}</span>${st ? `<i class="pd-col">${Art.miscIcon('colonist', 11)}${st}</i>` : ''}</span>`;
    }).join('');
    const quarryHtml = me.island.quarries > 0 ? `<span class="pd-tile tk-quarry">${Art.tileIcon('quarry', 20)}<span>${esc(tileShort('quarry'))} ×${me.island.quarries}</span>${me.staffed.quarries ? `<i class="pd-col">${Art.miscIcon('colonist', 11)}${me.staffed.quarries}</i>` : ''}</span>` : '';
    const face = S.faceup.map((tile) => `<span class="face-card tk-${tile}">${Art.tileIcon(tile, 32)}<span>${esc(tileShort(tile))}</span></span>`).join('')
      + (S.quarrySupply > 0 ? `<span class="face-card tk-quarry">${Art.tileIcon('quarry', 32)}<span>${esc(tileShort('quarry'))}</span><i class="fc-count">×${S.quarrySupply}</i></span>` : '');
    const others = S.players.filter((p) => p.id !== YOU).map((p) => `
      <button type="button" class="opp-row pseat-${p.seat}" onclick="Proto.openPlayer('${p.id}')">
        ${Art.catFace(p.seat, 28)}<span class="opp-name">${esc(p.nickname)}</span>
        <span class="opp-stat">${esc(t('game.islandSpaces', { n: I.islandFilled(p) }))}</span>
        <span class="opp-stat">${Art.tileIcon('quarry', 13)}<b>${p.island.quarries}</b></span>
        <span class="opp-stat">${Art.miscIcon('colonist', 12)}<b>${I.totalColonists(p)}</b></span>
      </button>`).join('');
    const body = `
      <div class="island-notes">
        <span class="mini-chip">${Art.miscIcon('colonist', 13)}${esc(VOCAB.terms.sanJuan)} <b>${me.sanJuan}</b></span>
        <span class="mini-chip">${Art.miscIcon('star', 13)}${esc(VOCAB.terms.vp)} <b>${me.vp}</b></span>
        <span class="mini-chip">${Art.miscIcon('coin', 13)}${esc(VOCAB.terms.doubloon)} <b>${me.doubloons}</b></span>
        <span class="mini-chip">${Art.tileIcon('plant_corn', 13)}${esc(t('game.islandSpaces', { n: I.islandFilled(me) }))}</span>
      </div>
      ${secHead(esc(VOCAB.terms.island), `<span class="pill">${esc(t('game.islandSpaces', { n: I.islandFilled(me) }))}</span>`)}
      <div class="pd-tiles">${tilesHtml}${quarryHtml || (tilesHtml ? '' : `<span class="soft">${esc(t('log.none'))}</span>`)}</div>
      ${secHead(esc(VOCAB.terms.faceup), `<span class="pill">${S.faceup.length}/${S.players.length + 1}</span>`)}
      <div class="faceup-row">${face || `<div class="empty-note">${Art.miscIcon('emptySlot', 28)}</div>`}</div>
      <div class="mini-stats">
        <div class="mini-stat">${Art.miscIcon('deckBack', 22)}<span>${esc(t('game.deck', { n: S.plantationDeck.length }))}</span></div>
        <div class="mini-stat">${Art.miscIcon('emptySlot', 22)}<span>${esc(t('game.discard', { n: S.plantationDiscard.length }))}</span></div>
        <div class="mini-stat">${Art.tileIcon('quarry', 22)}<span>${esc(t('game.quarrySupply', { n: S.quarrySupply }))}</span></div>
        <div class="mini-stat">${Art.shipIcon('colonist', 30)}<span>${esc(t('game.colonistShip', { n: S.colonistShip }))}</span></div>
        <div class="mini-stat">${Art.miscIcon('colonist', 22)}<span>${esc(t('game.colonistSupply', { n: S.colonistSupply }))}</span></div>
        <div class="mini-stat">${Art.miscIcon('star', 22)}<span>${esc(t('game.vpPool', { n: S.vpPool }))}</span></div>
      </div>
      ${others ? `${secHead(esc(VOCAB.terms.island), '')}<div class="opp-list">${others}</div>` : ''}`;
    return renderGenericSheet(t('sheet.island'), body, 'tall');
  }

  /* 小镇 12 格（4×3）：已建铺子按建成顺序占格（大型铺跨 2 格），空位虚线槽；tab2（庄园页）与玩家详情共用 */
  function cityCellsHtml(me) {
    let cells = '';
    me.buildings.forEach((b) => {
      const def = BUILDINGS[b.id];
      const cols = Array.from({ length: def.cap }).map((_, i) => (i < b.colonists
        ? `<i class="ccol on" aria-hidden="true">${Art.catFace(me.seat, 14)}</i>`
        : `<i class="ccol"></i>`)).join('');
      const unocc = def.cat === 'large_violet' && b.colonists === 0 ? `<span class="unocc">${esc(t('game.unoccupied'))}</span>` : '';
      cells += `<button type="button" class="city-bld ${def.cat} span-${def.spaces} ${b.colonists > 0 ? 'occ' : ''}" onclick="Proto.openBuilding('${b.id}')" title="${esc(bldLabel(b.id))}">
        <span class="cb-top"><span class="cb-ic">${Art.buildingIcon(b.id, 28)}</span><span class="cb-vp">${Art.miscIcon('star', 10)}${def.vp}</span></span>
        <span class="cb-name">${esc(bldShort(b.id))}</span>
        <span class="cb-cols">${cols}</span>
        ${unocc}
      </button>`;
    });
    for (let i = me.citySpacesUsed; i < CITY_SPACES; i++) {
      cells += `<div class="city-bld empty">${Art.miscIcon('emptySlot', 22)}</div>`;
    }
    return cells;
  }

  /* 页签 3：只放「店铺与工坊 · 店铺库存」（23 种铺子的剩余座数；我的 12 格小镇在庄园页） */
  function renderCityTab() {
    const me = mePlayer();
    const inStock = BUILDING_IDS.filter((id) => S.buildingSupply[id] > 0).length;
    const supply = BUILDING_IDS.map((id) => {
      const rem = S.buildingSupply[id];
      const owned = me.buildings.some((b) => b.id === id);
      return `<button type="button" class="sup-card ${rem === 0 ? 'soldout' : ''} ${owned ? 'owned' : ''}" onclick="Proto.openBuilding('${id}')" title="${esc(bldLabel(id))}">
        ${Art.buildingIcon(id, 26)}
        <span class="sup-name">${esc(bldShort(id))}</span>
        <span class="sup-count">${rem === 0 ? esc(t('game.soldOut')) : '×' + rem}</span>
        ${owned ? `<i class="own-dot">${Art.icon('check', 9)}</i>` : ''}
      </button>`;
    }).join('');
    return `
      ${secHead(esc(VOCAB.terms.building + ' · ' + VOCAB.terms.stock), `<span class="pill">${inStock}/${BUILDING_IDS.length}</span>`)}
      <div class="hint-banner">${Art.miscIcon('paw', 15)}<span>${esc(t('game.stockHint'))} · ${esc(t('game.stockLegend'))}</span></div>
      <div class="supply-grid">${supply}</div>`;
  }

  function previewSellPrice(g, me) {
    let p = GOOD_PRICE[g];
    if (S.phase === 'TRADER' && S.roleState && S.roleState.chooserId === me.id) p += 1;
    if (me.buildings.some((b) => b.id === 'bld_small_market' && b.colonists >= 1)) p += SMALL_MARKET_BONUS;
    if (me.buildings.some((b) => b.id === 'bld_large_market' && b.colonists >= 1)) p += LARGE_MARKET_BONUS;
    return p;
  }
  function renderGoodsTab() {
    const me = mePlayer();
    const goodsCards = GOOD_IDS.map((g) => `
      <div class="good-card good-${g}">
        <span class="gc-ic">${Art.goodIcon(g, 34)}</span>
        <span class="gc-name">${esc(goodShort(g))}</span>
        <span class="gc-count">×${me.goods[g]}</span>
      </div>`).join('');
    let thSlots = '';
    for (let i = 0; i < TRADING_HOUSE_CAPACITY; i++) {
      const g = S.tradingHouse[i];
      thSlots += g ? `<div class="th-slot filled good-${g}">${Art.goodIcon(g, 26)}<small>${esc(goodShort(g))}</small></div>` : `<div class="th-slot empty">${Art.miscIcon('emptySlot', 22)}</div>`;
    }
    const ships = S.ships.map((s, i) => {
      const pips = Array.from({ length: s.capacity }).map((_, j) => `<i class="pip ${j < s.count ? 'on' : ''}"></i>`).join('');
      return `<div class="ship-card ${s.kind ? 'loaded' : ''} ${s.count === s.capacity ? 'full' : ''}">
        <div class="sc-top">${Art.shipIcon('cargo', 46)}<span class="sc-title">${esc(VOCAB.terms.cargoShip)} ${i + 1}</span><b class="sc-count">${s.count}/${s.capacity}</b></div>
        <div class="sc-pips">${pips}</div>
        <div class="sc-kind">${s.kind ? `${Art.goodIcon(s.kind, 16)}<span>${esc(goodShort(s.kind))}</span>` : `<span class="sc-empty">${Art.miscIcon('emptySlot', 14)}</span>`}</div>
      </div>`;
    }).join('');
    const supplyChips = GOOD_IDS.map((g) => `<span class="sup-chip good-${g}">${Art.goodIcon(g, 18)}<em>${esc(goodShort(g))}</em><b>${S.goodsSupply[g]}</b></span>`).join('');
    const prices = GOOD_IDS.map((g) => {
      const base = GOOD_PRICE[g];
      const cur = previewSellPrice(g, me);
      return `<div class="price-row good-${g}">
        ${Art.goodIcon(g, 24)}
        <span class="pr-name">${esc(goodShort(g))}</span>
        <span class="pr-base">${Art.miscIcon('coin', 12)}<b>${base}</b></span>
        <span class="pr-arrow">→</span>
        <span class="pr-cur ${cur > base ? 'up' : ''}">${Art.miscIcon('coin', 12)}<b>${cur}</b></span>
      </div>`;
    }).join('');
    const thFull = S.tradingHouse.length >= TRADING_HOUSE_CAPACITY;
    return `
      ${secHead(esc(VOCAB.terms.supply), '')}
      <div class="supply-chips">${supplyChips}</div>
      ${secHead(esc(VOCAB.terms.goods), `<span class="pill">${Art.miscIcon('coin', 12)}<b>${me.doubloons}</b>&nbsp; ${Art.miscIcon('star', 12)}<b>${me.vp}</b></span>`)}
      <div class="goods-row">${goodsCards}</div>
      ${secHead(esc(VOCAB.terms.tradingHouse), `<span class="pill ${thFull ? 'full' : ''}">${S.tradingHouse.length}/${TRADING_HOUSE_CAPACITY}</span>`)}
      <div class="th-row">${thSlots}</div>
      ${secHead(esc(VOCAB.terms.cargoShip), `<span class="pill">${S.ships.length}</span>`)}
      <div class="ships-row">${ships}</div>
      ${secHead(esc(t('goods.market')), `<span class="pill">${Art.miscIcon('coin', 12)}${esc(VOCAB.terms.doubloon)}</span>`)}
      <div class="price-list">${prices}</div>`;
  }

  /* ==========================================================================
   * 抽屉（9 个阶段抽屉）
   * ========================================================================== */
  function drawerFooter() {
    const a = actionState();
    const sub = a.sub ? btnSecondary(a.subLabel, 'Proto.secondary()', a.subConfirm ? 'confirm' : '') : '';
    const main = btnPrimary(a.label, 'Proto.primary()', a.disabled);
    return `<div class="sheet-foot">${cornerLeft()}<div class="ab-actions">${main}${sub}</div>${cornerRight()}</div>`;
  }
  function renderDrawer(name) {
    let body = '', cls = '';
    if (name === 'role_select') { body = renderRoleDrawer(); cls = 'tall'; }
    else if (name === 'settler') { body = renderSettlerDrawer(); }
    else if (name === 'mayor_take') { body = renderMayorTakeDrawer(); }
    else if (name === 'mayor_place') { body = renderMayorPlaceDrawer(); cls = 'tall'; }
    else if (name === 'builder') { body = renderBuilderDrawer(); cls = 'tall'; }
    else if (name === 'craftsman') { body = renderCraftsmanDrawer(); }
    else if (name === 'trader') { body = renderTraderDrawer(); cls = 'tall'; }
    else if (name === 'captain') { body = renderCaptainDrawer(); cls = 'tall'; }
    else if (name === 'captain_store') { body = renderStoreDrawer(); cls = 'tall'; }
    return `<div class="mask" onclick="Proto.closeOverlay()"></div>
      <section class="sheet drawer ${cls}" role="dialog" aria-label="${esc(drawerTitle(name))}">
        <div class="sheet-head">
          <span class="sheet-grip"></span>
          <span class="sheet-paw left">${Art.miscIcon('paw', 15)}</span>
          <b class="sheet-title">${esc(drawerTitle(name))}</b>
          <span class="sheet-paw right">${Art.miscIcon('paw', 15)}</span>
          <button type="button" class="sheet-x" onclick="Proto.closeOverlay()" aria-label="close">${Art.icon('close', 14)}</button>
          <span class="sheet-mascot" aria-hidden="true">${Art.mascot(56)}</span>
        </div>
        <div class="sheet-body">${body}</div>
        ${drawerFooter()}
      </section>`;
  }

  function renderRoleDrawer() {
    const n = S.players.length;
    const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
    const quota = PLAYER_COUNT_RULES[n].roleQuota;
    const me = mePlayer();
    const picked = S.picksThisRound[me.id] || 0;
    const h = HINTS || hints();
    const rolesTaken = ROLE_IDS.filter((r) => S.roles[r].selectedBy)
      .map((r) => `${roleLabel(r)}（${playerName(S.roles[r].selectedBy)}）`).join(t('log.listSep')) || t('log.none');
    const offRoles = ROLE_IDS.filter((r) => !inPlay.includes(r));
    const cards = ROLE_IDS.map((role) => {
      const card = S.roles[role];
      const isIn = inPlay.includes(role);
      const selectable = h.selectableRoles.includes(role);
      const sel = card.selectedBy ? playerName(card.selectedBy) : null;
      const taken = card.doubloons + (role === 'role_prospector' ? 1 : 0);
      const desc = isIn ? VOCAB.roles[role].desc : t('game.roleOffDesc', { n });
      /* 不在场的职业（3 人局的淘金猫）不禁用点击：点了给一条说明 toast（为什么选不了 / 怎么才能选） */
      const clickAttr = selectable || !isIn ? `onclick="Proto.pickRole('${role}')"` : 'disabled';
      return `<button type="button" class="rcard r-${role} ${selectable ? 'ok' : ''} ${UI.selRole === role ? 'sel' : ''} ${isIn ? '' : 'off'} ${sel ? 'taken' : ''}" ${clickAttr}${isIn ? '' : ` aria-disabled="true" title="${esc(t('game.roleOffDesc', { n }))}"`}>
        <span class="rc-top"><span class="rc-ic">${Art.roleIcon(role, 38)}</span><span class="rc-coin">${Art.miscIcon('coin', 12)}<b>+${taken}</b></span></span>
        ${UI.selRole === role ? selTag() : ''}
        <span class="rc-name">${esc(roleLabel(role))}</span>
        <span class="rc-desc ${isIn ? '' : 'off-desc'}">${esc(desc)}</span>
        ${sel ? `<span class="rc-tag">${esc(sel)}</span>` : ''}
        ${!isIn ? `<span class="rc-off">${Art.icon('lock', 11)}</span>` : ''}
      </button>`;
    }).join('');
    return `<div class="drawer-pills">
        <span class="pill">${esc(t('game.quota', { picked, quota }))}</span>
        <span class="pill">${Art.miscIcon('coin', 12)}${esc(VOCAB.terms.doubloon)} <b>${me.doubloons}</b></span>
        ${offRoles.length ? `<span class="pill warn" title="${esc(t('game.roleOffDesc', { n }))}">${Art.icon('lock', 11)}${esc(t('game.roleOffPill', { n, role: offRoles.map((r) => roleLabel(r)).join(t('log.listSep')) }))}</span>` : ''}
      </div>
      <div class="taken-line">${esc(t('game.rolesTaken', { list: rolesTaken }))}</div>
      <div class="rcard-grid">${cards}</div>`;
  }

  function renderSettlerDrawer() {
    const me = mePlayer();
    const free = ISLAND_SPACES - I.islandFilled(me);
    if (S.phase === 'SETTLER_HACIENDA') {
      return `<div class="drawer-pills">
          <span class="pill">${esc(t('game.islandSpaces', { n: I.islandFilled(me) }))}</span>
          <span class="pill">${esc(t('game.deck', { n: S.plantationDeck.length }))}</span>
          <span class="pill">${esc(t('game.discard', { n: S.plantationDiscard.length }))}</span>
        </div>
        <div class="hint-banner">${Art.miscIcon('deckBack', 15)}<span>${esc(t('game.haciendaHint'))}</span></div>
        <div class="hacienda-card">
          <span class="hc-icon">${Art.buildingIcon('bld_hacienda', 58)}</span>
          <span class="hc-text"><b>${esc(bldLabel('bld_hacienda'))}</b><small>${esc(VOCAB.buildings.bld_hacienda.desc)}</small></span>
        </div>
        <div class="drawer-note">${Art.miscIcon('colonist', 13)}${esc(VOCAB.terms.sanJuan)} <b>${me.sanJuan}</b> · ${esc(VOCAB.terms.colonist)} <b>${I.totalColonists(me)}</b></div>`;
    }
    const h = HINTS || hints();
    const options = h.settler.pickOptions;
    const current = UI.selTile && options.includes(UI.selTile) ? UI.selTile : null;
    const check = `<i class="pick-check">${Art.icon('check', 9)}${esc(t('game.picked'))}</i>`;
    /* 明牌里同种田可能不止 1 张：牌面按「种类」合并成一张卡（右上角标 ×N），选中即这类田，避免多张同名卡同时高亮 */
    const kinds = [];
    S.faceup.forEach((tile) => { if (!kinds.includes(tile)) kinds.push(tile); });
    const countOf = (tile) => S.faceup.filter((x) => x === tile).length;
    const face = kinds.map((tile) => {
      const ok = options.includes(tile);
      const on = current === tile;
      const n = countOf(tile);
      return `<button type="button" class="pick-card tk-${tile} ${ok ? 'ok' : ''} ${on ? 'sel' : ''}" ${ok ? `onclick="Proto.pickTile('${tile}')"` : 'disabled'} aria-pressed="${on ? 'true' : 'false'}" title="${esc(tileLabel(tile))}${n > 1 ? ' ×' + n : ''}">
        ${on ? check : ''}${n > 1 ? `<i class="pick-n">×${n}</i>` : ''}
        ${Art.tileIcon(tile, 38)}<span>${esc(tileShort(tile))}</span>
        <small>${esc(tileLabel(tile))}</small>
      </button>`;
    }).join('');
    const qSel = options.includes('quarry');
    const qOn = current === 'quarry';
    const quarry = S.quarrySupply > 0 ? `<button type="button" class="pick-card tk-quarry ${qSel ? 'ok' : ''} ${qOn ? 'sel' : ''}" ${qSel ? `onclick="Proto.pickTile('quarry')"` : 'disabled'} aria-pressed="${qOn ? 'true' : 'false'}" title="${esc(tileLabel('quarry'))}">
        ${qOn ? check : ''}
        ${Art.tileIcon('quarry', 38)}<span>${esc(tileShort('quarry'))}</span><small>×${S.quarrySupply}</small></button>` : '';
    const banner = current
      ? `<div class="hint-banner picked">${Art.miscIcon('check', 13)}<span>${esc(t('game.settlerSelected', { tile: tileLabel(current) }))}</span></div>`
      : `<div class="hint-banner">${Art.miscIcon('paw', 15)}<span>${esc(t('game.settlerHint'))}</span></div>`;
    return `<div class="drawer-pills">
        <span class="pill">${esc(t('game.islandSpaces', { n: I.islandFilled(me) }))}</span>
        <span class="pill">${esc(t('game.quarrySupply', { n: S.quarrySupply }))}</span>
        <span class="pill">${esc(VOCAB.terms.colonist)} <b>${I.totalColonists(me)}</b></span>
      </div>
      ${banner}
      <div class="pick-grid ${current ? 'has-sel' : ''}">${face || `<div class="empty-note">${Art.miscIcon('emptySlot', 28)}</div>`}${quarry}</div>
      ${S.faceup.length === 0 && S.quarrySupply === 0 ? `<div class="empty-note">${esc(t('log.none'))}</div>` : ''}`;
  }

  function renderMayorTakeDrawer() {
    const me = mePlayer();
    const rs = S.roleState || {};
    const passed = (rs.passed || []).map((id) => `<span class="pill muted">${esc(playerName(id))}</span>`).join('');
    return `<div class="drawer-pills">
        <span class="pill">${Art.shipIcon('colonist', 26)}${esc(t('game.colonistShip', { n: S.colonistShip }))}</span>
        <span class="pill">${Art.miscIcon('colonist', 13)}${esc(t('game.colonistSupply', { n: S.colonistSupply }))}</span>
        <span class="pill">${esc(VOCAB.terms.sanJuan)} <b>${me.sanJuan}</b></span>
      </div>
      <div class="hint-banner">${Art.miscIcon('colonist', 15)}<span>${esc(VOCAB.terms.colonist)} · ${esc(VOCAB.terms.island)}</span></div>
      <div class="mayor-visual">
        <div class="mv-ship">${Art.shipIcon('colonist', 92)}<span class="mv-badge">${S.colonistShip}</span></div>
        <div class="mv-arrow">${Art.icon('chev', 18)}</div>
        <div class="mv-me pseat-0">${Art.catFace(0, 42)}<span>${esc(me.nickname)}</span></div>
      </div>
      ${passed ? `<div class="drawer-note">${passed}</div>` : ''}`;
  }

  function renderMayorPlaceDrawer() {
    ensurePlaceDraft();
    const me = mePlayer();
    const d = UI.placeDraft;
    const h = HINTS || hints();
    const total = placeTotal();
    const must = h.mayor.mustPlace;
    const row = (kind, id, label, count, max, icon) => `
      <div class="place-row">
        <span class="pr-ic">${icon}</span>
        <span class="pr-name">${esc(label)}<small>×${count}</small></span>
        <span class="stepper">
          <button type="button" class="stp ${(kind === 'q' ? d.quarries : kind === 'b' ? (d.buildings[id] || 0) : (d.plantations[id] || 0)) <= 0 ? 'dim' : ''}" onclick="Proto.placeStep('${kind}','${id}',-1)">${Art.icon('minus', 12)}</button>
          <b class="stp-val">${kind === 'q' ? d.quarries : kind === 'b' ? (d.buildings[id] || 0) : (d.plantations[id] || 0)}</b>
          <button type="button" class="stp ${((kind === 'q' ? d.quarries : kind === 'b' ? (d.buildings[id] || 0) : (d.plantations[id] || 0)) >= max) ? 'dim' : ''}" onclick="Proto.placeStep('${kind}','${id}',1)">${Art.icon('plus', 12)}</button>
        </span>
      </div>`;
    let rows = '';
    PLANTATION_IDS.forEach((tid) => {
      if (me.island.plantations[tid] > 0) rows += row('p', tid, tileShort(tid), me.island.plantations[tid], me.island.plantations[tid], Art.tileIcon(tid, 26));
    });
    if (me.island.quarries > 0) rows += row('q', 'quarry', tileShort('quarry'), me.island.quarries, me.island.quarries, Art.tileIcon('quarry', 26));
    me.buildings.forEach((b) => {
      rows += row('b', b.id, bldShort(b.id), 1, BUILDINGS[b.id].cap, Art.buildingIcon(b.id, 26));
    });
    const remain = h.mayor.totalColonists - total;
    return `<div class="drawer-pills">
        <span class="pill">${esc(t('game.mayorSummary', { total: h.mayor.totalColonists, circles: h.mayor.totalCircles, must }))}</span>
      </div>
      <div class="place-progress ${total === must ? 'ok' : 'bad'}">
        <span>${esc(VOCAB.terms.colonist)} ${total} / ${must}</span>
        <span>${esc(VOCAB.terms.sanJuan)} ${Math.max(0, remain)}</span>
      </div>
      <div class="place-list">${rows || `<div class="empty-note">${Art.miscIcon('emptySlot', 28)}</div>`}</div>
      ${total !== must ? `<div class="drawer-err">${esc(t('err.INVALID_PLACEMENT'))}</div>` : ''}`;
  }

  function renderBuilderDrawer() {
    const me = mePlayer();
    const h = HINTS || hints();
    const list = h.builder.buildable;
    const sel = list.find((x) => x.buildingId === UI.selBuilding) || null;
    const cards = list.map((item) => {
      const id = item.buildingId;
      const def = BUILDINGS[id];
      return `<button type="button" class="bcard ${UI.selBuilding === id ? 'sel' : ''}" onclick="Proto.pickBuilding('${id}')">
        ${UI.selBuilding === id ? selTag() : ''}
        <span class="bc-ic">${Art.buildingIcon(id, 32)}</span>
        <span class="bc-main"><b>${esc(bldLabel(id))}</b><small>${esc(bldShort(id))} · ${esc(VOCAB.terms.building)}</small></span>
        <span class="bc-right">
          <span class="bc-cost">${Art.miscIcon('coin', 12)}<b>${item.cost}</b></span>
          <span class="bc-vp">${Art.miscIcon('star', 11)}${def.vp}</span>
        </span>
      </button>`;
    }).join('');
    let detail = '';
    if (sel) {
      const def = BUILDINGS[sel.buildingId];
      /* 吸底详情：不管列表滚到哪，点选后立刻能看到「已选：哪间铺子 + 造价拆分 + 能力」 */
      detail = `<div class="sel-detail sticky">
        <div class="sd-head">${Art.icon('check', 10)}<b>${esc(t('game.buildPicked', { name: bldLabel(sel.buildingId) }))}</b><span class="sd-cost">${Art.miscIcon('coin', 12)}<b>${sel.cost}</b></span></div>
        <div class="sd-line">${esc(t('game.costBreak', { base: sel.baseCost, quarry: sel.quarryDiscount, privilege: sel.privilegeDiscount, cost: sel.cost }))}</div>
        <div class="sd-chips">
          <span class="pill">${esc(t('game.capacity', { n: def.cap }))}</span>
          <span class="pill">${Art.miscIcon('star', 12)}${def.vp}</span>
          <span class="pill">${esc(VOCAB.terms.city)} ${def.spaces}/2</span>
        </div>
        <p class="sd-desc">${esc(VOCAB.buildings[sel.buildingId].desc)}</p>
      </div>`;
    } else {
      detail = `<div class="drawer-note soft">${esc(t('game.buildHint'))}</div>`;
    }
    const scrollHint = list.length > 6
      ? `<div class="scroll-hint" aria-hidden="true">${Art.icon('chev', 11)}<span>${esc(t('game.buildScroll', { n: list.length }))}</span></div>`
      : '';
    return `<div class="drawer-pills">
        <span class="pill">${Art.miscIcon('coin', 12)}${esc(VOCAB.terms.doubloon)} <b>${me.doubloons}</b></span>
        <span class="pill">${esc(t('game.freeSpaces', { n: h.builder.freeSpaces }))}</span>
        <span class="pill">${Art.miscIcon('star', 12)}${esc(VOCAB.terms.vp)} <b>${me.vp}</b></span>
      </div>
      ${scrollHint}
      <div class="bcard-list">${cards || `<div class="empty-note">${esc(t('log.none'))}</div>`}</div>
      ${detail}`;
  }

  function renderCraftsmanDrawer() {
    const h = HINTS || hints();
    const prod = h.craftsman.production || {};
    const prodChips = GOOD_IDS.filter((g) => prod[g]).map((g) => `
      <span class="prod-chip good-${g}">${Art.goodIcon(g, 20)}<span>${esc(goodShort(g))}</span><b>+${prod[g].got}</b><small>/${prod[g].raw}</small></span>`).join('');
    const opts = h.craftsman.privilegeOptions;
    const cards = opts.map((g) => `
      <button type="button" class="good-pick good-${g} ${UI.selGood === g ? 'sel' : ''}" onclick="Proto.pickExtra('${g}')">
        ${UI.selGood === g ? selTag() : ''}
        <span class="gp-ic">${Art.goodIcon(g, 40)}</span>
        <span class="gp-name">${esc(goodLabel(g))}</span>
        <span class="gp-plus">+1</span>
      </button>`).join('');
    return `<div class="drawer-pills">
        <span class="pill">${esc(VOCAB.terms.goods)} <b>${GOOD_IDS.reduce((a, g) => a + mePlayer().goods[g], 0)}</b></span>
        <span class="pill">${esc(t('game.vpPool', { n: S.vpPool }))}</span>
      </div>
      <div class="prod-strip">${prodChips || `<span class="drawer-note soft">${esc(t('log.none'))}</span>`}</div>
      <div class="pick-grid goods">${cards || `<div class="empty-note">${esc(t('log.none'))}</div>`}</div>`;
  }

  function renderTraderDrawer() {
    const h = HINTS || hints();
    const list = h.trader.sellable;
    const selected = list.find((x) => x.good === UI.selGood) || null;
    const cards = list.map((item) => {
      const dup = S.tradingHouse.includes(item.good);
      return `<button type="button" class="trade-card good-${item.good} ${UI.selGood === item.good ? 'sel' : ''}" onclick="Proto.pickSell('${item.good}')">
        ${UI.selGood === item.good ? selTag() : ''}
        <span class="tc-ic">${Art.goodIcon(item.good, 34)}</span>
        <span class="tc-main"><b>${esc(goodLabel(item.good))}</b><small>${esc(t('game.priceBreak', { base: item.basePrice, market: item.marketBonus, privilege: item.privileged ? 1 : 0, price: item.price }))}</small></span>
        <span class="tc-price">${Art.miscIcon('coin', 13)}<b>${item.price}</b></span>
        ${dup ? `<i class="tc-dup">${esc(t('game.duplicateGood'))}</i>` : ''}
      </button>`;
    }).join('');
    const thFull = S.tradingHouse.length >= TRADING_HOUSE_CAPACITY;
    return `<div class="drawer-pills">
        <span class="pill ${thFull ? 'full' : ''}">${esc(VOCAB.terms.tradingHouse)} <b>${S.tradingHouse.length}/${TRADING_HOUSE_CAPACITY}</b></span>
        <span class="pill">${Art.miscIcon('coin', 12)}${esc(VOCAB.terms.doubloon)} <b>${mePlayer().doubloons}</b></span>
      </div>
      <div class="hint-banner">${Art.miscIcon('paw', 15)}<span>${esc(t('game.traderHint'))}</span></div>
      <div class="trade-list">${cards || `<div class="empty-note">${esc(t('log.none'))}</div>`}</div>
      ${selected ? `<div class="sel-detail"><div class="sd-line">${esc(t('game.priceBreak', { base: selected.basePrice, market: selected.marketBonus, privilege: selected.privileged ? 1 : 0, price: selected.price }))}</div></div>` : ''}`;
  }

  function loadKey(kind, good, shipIndex) { return kind + '|' + good + '|' + (shipIndex === undefined ? '' : shipIndex); }

  function renderCaptainDrawer() {
    const me = mePlayer();
    const h = HINTS || hints();
    const loads = h.captain.loads.slice();
    const shipLoads = loads.filter((o) => o.kind === 'ship');
    const wharfLoads = loads.filter((o) => o.kind === 'wharf');
    const heldChips = GOOD_IDS.filter((g) => me.goods[g] > 0).map((g) => `<span class="held-chip good-${g}">${Art.goodIcon(g, 18)}<b>${goodShort(g)}×${me.goods[g]}</b></span>`).join('');
    const rs = S.roleState || {};
    const harbor = me.buildings.some((b) => b.id === 'bld_harbor' && b.colonists >= 1);
    const capBonusAvail = rs.chooserId === YOU && !rs.firstLoadDone;
    const optBtn = (o) => {
      const key = loadKey(o.kind, o.good, o.shipIndex);
      const sel = UI.selLoad && loadKey(UI.selLoad.kind, UI.selLoad.good, UI.selLoad.shipIndex) === key;
      const chips = [];
      if (harbor) chips.push(`<i class="ob-chip">${esc(t('game.harborBonus', { n: 1 }))}</i>`);
      if (capBonusAvail) chips.push(`<i class="ob-chip gold">${esc(t('game.captainBonus', { n: 1 }))}</i>`);
      if (o.kind === 'wharf') chips.push(`<i class="ob-chip warn">${esc(t('game.wharfOnce'))}</i>`);
      const shipInfo = o.kind === 'ship' ? `<span class="ob-ship">${Art.shipIcon('cargo', 30)}<small>${Art.miscIcon('paw', 9)}${o.shipIndex + 1} · ${S.ships[o.shipIndex].count + o.count}/${S.ships[o.shipIndex].capacity}</small></span>` : `<span class="ob-ship">${Art.shipIcon('wharf', 30)}</span>`;
      return `<button type="button" class="load-btn ${sel ? 'sel' : ''} ${o.kind}" onclick="Proto.pickLoad('${o.kind}','${o.good}',${o.shipIndex === undefined ? 'null' : o.shipIndex})">
        ${sel ? selTag() : ''}
        ${shipInfo}
        <span class="ob-main"><b>${esc(t('game.loadSummary', { count: o.count, good: goodShort(o.good), vp: o.vp }))}</b><span class="ob-chips">${chips.join('')}</span></span>
        <span class="ob-vp">${Art.miscIcon('star', 12)}<b>+${o.vp}</b></span>
      </button>`;
    };
    return `<div class="drawer-pills">
        <span class="pill">${esc(VOCAB.terms.goods)} <b>${I.goodsCount(me)}</b></span>
        ${harbor ? `<span class="pill">${esc(bldShort('bld_harbor'))} ${esc(t('game.harborBonus', { n: 1 }))}</span>` : ''}
      </div>
      <div class="hint-banner">${Art.miscIcon('paw', 15)}<span>${esc(t('game.captainHint'))}</span></div>
      <div class="held-row">${heldChips || `<span class="drawer-note soft">${esc(t('log.none'))}</span>`}</div>
      <div class="load-list">
        ${shipLoads.map(optBtn).join('')}
        ${wharfLoads.length ? `<div class="load-sep"><span>${esc(VOCAB.terms.warehouse)}? · ${esc(bldShort('bld_wharf'))}</span></div>${wharfLoads.map(optBtn).join('')}` : ''}
        ${loads.length === 0 ? `<div class="empty-note">${esc(t('log.none'))}</div>` : ''}
      </div>`;
  }

  function renderStoreDrawer() {
    ensureStoreDraft();
    const me = mePlayer();
    const h = HINTS || hints();
    const d = UI.storeDraft;
    const W = h.captain.warehouseSlots;
    const held = GOOD_IDS.filter((g) => me.goods[g] > 0);
    const whBtns = held.map((g) => {
      const on = d.warehouseKinds.includes(g);
      const blocked = !on && d.warehouseKinds.length >= W;
      return `<button type="button" class="wh-btn good-${g} ${on ? 'on' : ''} ${blocked ? 'blocked' : ''}" ${blocked ? 'disabled' : ''} onclick="Proto.toggleWarehouse('${g}')">
        ${Art.goodIcon(g, 26)}<span>${esc(goodShort(g))}</span><b>×${me.goods[g]}</b>
        <i class="wh-check">${on ? Art.icon('check', 10) : ''}</i>
      </button>`;
    }).join('');
    const windOpts = held.filter((g) => !d.warehouseKinds.includes(g)).map((g) => {
      const on = d.windroseGood === g;
      return `<button type="button" class="wr-btn good-${g} ${on ? 'on' : ''}" onclick="Proto.pickWindrose('${g}')">
        ${Art.goodIcon(g, 22)}<span>${esc(goodShort(g))}</span><b>1</b>
        <i class="wr-radio">${on ? Art.icon('check', 9) : ''}</i>
      </button>`;
    }).join('');
    const pv = storePreview(d);
    const previewRows = held.map((g) => {
      const kept = pv.kept[g] || 0, back = pv.returned[g] || 0;
      return `<div class="pv-row good-${g}">${Art.goodIcon(g, 22)}<span class="pv-name">${esc(goodShort(g))}</span>
        <span class="pv-keep">${Art.miscIcon('emptySlot', 11)} ${kept}</span>
        <span class="pv-back">${Art.miscIcon('emptySlot', 11)} ${back}</span></div>`;
    }).join('');
    const valid = storeDraftValid();
    return `<div class="drawer-pills">
        <span class="pill">${esc(t('game.storeSlots', { n: W }))}</span>
        <span class="pill">${esc(t('game.windrose'))}</span>
      </div>
      <div class="hint-banner">${Art.miscIcon('paw', 15)}<span>${esc(t('game.storeHint'))}</span></div>
      <div class="store-sec-title">${Art.miscIcon('warehouse', 15)}${esc(VOCAB.terms.warehouse)} <small>${d.warehouseKinds.length}/${W}</small></div>
      <div class="wh-row">${whBtns}</div>
      <div class="store-sec-title">${Art.miscIcon('windrose', 15)}${esc(t('game.windrose'))}</div>
      <div class="wr-row">${windOpts || `<span class="drawer-note soft">${esc(t('log.none'))}</span>`}</div>
      <div class="store-preview">
        <div class="sp-title">${esc(t('game.returnsPreview', { kept: fmtGoodsMap(pv.kept), returned: fmtGoodsMap(pv.returned) }))}</div>
        <div class="pv-list">${previewRows}</div>
      </div>
      ${!valid ? `<div class="drawer-err">${esc(t('err.INVALID_STORAGE'))}</div>` : ''}`;
  }

  /* ==========================================================================
   * 通用弹层：规则速览 / 对局记录 / 玩家详情 / 铺子详情
   * ========================================================================== */
  function renderGenericSheet(title, body, cls) {
    return `<div class="mask" onclick="Proto.closeOverlay()"></div>
      <section class="sheet panel ${cls || ''}" role="dialog" aria-label="${esc(title)}">
        <div class="sheet-head">
          <span class="sheet-grip"></span>
          <span class="sheet-paw left">${Art.miscIcon('paw', 15)}</span>
          <b class="sheet-title">${esc(title)}</b>
          <span class="sheet-paw right">${Art.miscIcon('paw', 15)}</span>
          <button type="button" class="sheet-x" onclick="Proto.closeOverlay()" aria-label="close">${Art.icon('close', 14)}</button>
          <span class="sheet-mascot" aria-hidden="true">${Art.mascot(56)}</span>
        </div>
        <div class="sheet-body">${body}</div>
      </section>`;
  }
  function renderRulesSheet() {
    const rules = [1, 2, 3, 4, 5, 6].map((i) => `<div class="rule-row"><span class="rule-no">${i}</span><p>${esc(t('rules.' + i))}</p></div>`).join('');
    return renderGenericSheet(t('sheet.rules'), `<div class="rules-intro">${Art.logo(34)}<span>${esc(VOCAB.gameTitle)} · ${esc(t('lobby.meta', { n: S ? S.players.length : 3 }))}</span></div><div class="rules-list">${rules}</div>`, 'tall');
  }
  function renderLogSheet() {
    const rows = LOGS.slice(-40).map((line) => `<li>${esc(line)}</li>`).join('');
    return renderGenericSheet(t('sheet.log'), rows ? `<ul class="log-list">${rows}</ul>` : `<div class="empty-note">${esc(t('log.none'))}</div>`, 'tall');
  }
  /* 玩家详情（点对手条小卡 / 玩家行 / 岛屿详情对手行都进这里）：档案 + 8 项统计
   * + 农田 12 格（4×3，与该玩家主屏岛屿页同构）+ 小镇 12 格（4×3，大型铺跨 2 格，与其小镇页同构）+ 职业。
   * 用于查看对手现有的农田与小镇（奶油星对他人仍保密为「？」）。 */
  function renderPlayerSheet(playerId) {
    const p = S.players.find((x) => x.id === playerId) || S.players[0];
    const you = p.id === YOU;
    const vpShown = (you || S.phase === 'GAME_OVER') ? p.vp : t('game.vp_hidden');
    const total = I.totalColonists(p);
    const stat = (label, value) => `<div class="pd-stat"><small>${esc(label)}</small><b>${value}</b></div>`;
    /* 农田 12 格：已开垦的按获得顺序排在前，空位为虚线空槽；有帮工右上角挂帮工角标 */
    const filled = islandFilledList(p);
    let islCells = '';
    for (let i = 0; i < ISLAND_SPACES; i++) {
      const f = filled[i];
      if (f) {
        const lbl = tileLabel(f.id) + (f.staffed ? ' · ' + VOCAB.terms.colonist : '');
        islCells += `<div class="pv-tile tk-${f.id} ${f.staffed ? 'is-staffed' : ''}" title="${esc(lbl)}" aria-label="${esc(lbl)}">
          <span class="pv-tile-ic">${Art.tileIcon(f.id, 30)}</span>
          <span class="pv-tile-name">${esc(tileShort(f.id))}</span>
          ${f.staffed ? `<i class="pv-col" aria-hidden="true">${Art.catFace(p.seat, 12)}</i>` : ''}
        </div>`;
      } else {
        islCells += `<div class="pv-tile empty" aria-hidden="true"><span class="pv-empty">${Art.miscIcon('emptySlot', 16)}</span></div>`;
      }
    }
    /* 小镇 12 格：已建铺子按建成顺序排在前（大型铺跨 2 格），空位为虚线空槽 */
    let cityCells = '';
    p.buildings.forEach((b) => {
      const def = BUILDINGS[b.id];
      const cols = Array.from({ length: def.cap }).map((_, i) => (i < b.colonists
        ? `<i class="ccol on" aria-hidden="true">${Art.catFace(p.seat, 12)}</i>`
        : `<i class="ccol"></i>`)).join('');
      const lbl = bldLabel(b.id) + ' · ' + t('game.capacity', { n: def.cap }) + ' ' + b.colonists + '/' + def.cap + (b.colonists === 0 ? ' · ' + t('game.unoccupied') : '');
      cityCells += `<div class="pv-bld ${def.cat} span-${def.spaces} ${b.colonists > 0 ? 'occ' : ''}" title="${esc(lbl)}" aria-label="${esc(lbl)}">
        <span class="pv-bld-ic">${Art.buildingIcon(b.id, 30)}</span>
        <span class="pv-bld-name">${esc(bldShort(b.id))}</span>
        <span class="pv-bld-foot"><span class="pv-cols">${cols}</span><span class="pv-vp">${Art.miscIcon('star', 9)}${def.vp}</span></span>
      </div>`;
    });
    for (let i = p.citySpacesUsed; i < CITY_SPACES; i++) cityCells += `<div class="pv-bld empty" aria-hidden="true"><span class="pv-empty">${Art.miscIcon('emptySlot', 16)}</span></div>`;
    const roleHeld = ROLE_IDS.filter((r) => S.roles[r].selectedBy === p.id).map((r) => `<span class="pill">${esc(roleLabel(r))}</span>`).join('');
    /* 甜品（货物）对所有人公开（规则 R9：只有奶油星对他人隐藏）：逐种列出具体是什么甜品 */
    const goodsHeld = GOOD_IDS.filter((g) => p.goods[g] > 0);
    const goodsChips = goodsHeld.map((g) => `<span class="held-chip good-${g}">${Art.goodIcon(g, 18)}<b>${esc(goodLabel(g))} ×${p.goods[g]}</b></span>`).join('');
    return renderGenericSheet(t('sheet.player') + ' · ' + p.nickname, `
      <div class="pd-head pseat-${p.seat}">
        ${Art.catFace(p.seat, 54)}
        <div class="pd-id"><b>${esc(p.nickname)}${you ? `<i class="tag you">${esc(t('game.you'))}</i>` : ''}</b>
          <small>${esc(VOCAB.terms.island)} ${esc(VOCAB.terms.city)} · ${p.seat === S.governorSeat ? esc(VOCAB.terms.governor) : esc(VOCAB.terms.role)}</small></div>
      </div>
      <div class="pd-stats">
        ${stat(VOCAB.terms.doubloon, `<span class="ic">${Art.miscIcon('coin', 13)}</span>${p.doubloons}`)}
        ${stat(VOCAB.terms.vp, `<span class="ic">${Art.miscIcon('star', 13)}</span>${vpShown}`)}
        ${stat(VOCAB.terms.island, `${I.islandFilled(p)}/12`)}
        ${stat(VOCAB.terms.city, `${p.citySpacesUsed}/12`)}
        ${stat(VOCAB.terms.colonist, total)}
        ${stat(VOCAB.terms.sanJuan, p.sanJuan)}
        ${stat(VOCAB.terms.goods, I.goodsCount(p))}
        ${stat(VOCAB.terms.building, p.buildings.length)}
      </div>
      <div class="pv-sec pv-goods">
        <h4>${esc(VOCAB.terms.goods)}<span class="pill">${I.goodsCount(p)}</span></h4>
        <div class="held-row">${goodsChips || `<span class="soft">${esc(t('log.none'))}</span>`}</div>
      </div>
      <div class="pv-sec">
        <h4>${esc(VOCAB.terms.island)}<span class="pill">${I.islandFilled(p)}/12</span></h4>
        <div class="pv-grid pv-island">${islCells}</div>
      </div>
      <div class="pv-sec">
        <h4>${esc(VOCAB.terms.city)}<span class="pill">${p.citySpacesUsed}/12</span></h4>
        <div class="pv-grid pv-city">${cityCells}</div>
      </div>
      ${roleHeld ? `<div class="pv-sec"><h4>${esc(VOCAB.terms.role)}</h4><div class="drawer-pills">${roleHeld}</div></div>` : ''}
    `, 'tall');
  }
  function renderBuildingSheet(id) {
    const def = BUILDINGS[id]; if (!def) return '';
    const voc = VOCAB.buildings[id];
    const stat = (label, val) => `<div class="pd-stat"><small>${esc(label)}</small><b>${val}</b></div>`;
    const circle = def.cap === 1 ? '' : '';
    return renderGenericSheet(t('sheet.building') + ' · ' + voc.short, `
      <div class="bd-head">
        <span class="bd-ic">${Art.buildingIcon(id, 66)}</span>
        <div class="bd-id"><b>${esc(voc.label)}</b><small>${esc(voc.desc)}</small></div>
      </div>
      <div class="pd-stats">
        ${stat(VOCAB.terms.doubloon, `<span class="ic">${Art.miscIcon('coin', 13)}</span>${def.cost}`)}
        ${stat(VOCAB.terms.vp, `<span class="ic">${Art.miscIcon('star', 13)}</span>${def.vp}`)}
        ${stat(VOCAB.terms.colonist, t('game.capacity', { n: def.cap }))}
        ${stat(VOCAB.terms.city, `${def.spaces} / 2`)}
        ${stat(VOCAB.terms.stock, `${S.buildingSupply[id]} / ${buildingSupplyCount(id, S.players.length)}`)}
      </div>
      <div class="bd-ability">
        <h4>${esc(voc.label)}</h4>
        <p>${esc(voc.desc)}</p>
      </div>
      <div class="bd-cost-note">${esc(t('game.costBreak', { base: def.cost, quarry: 0, privilege: 0, cost: def.cost }))}</div>
    `, '');
  }

  function renderOverlay() {
    if (S.phase === 'GAME_OVER') return renderResult();
    if (!UI.overlay) return '';
    if (UI.overlay.type === 'drawer') return renderDrawer(UI.overlay.name);
    if (UI.overlay.type === 'rules') return renderRulesSheet();
    if (UI.overlay.type === 'log') return renderLogSheet();
    if (UI.overlay.type === 'player') return renderPlayerSheet(UI.overlay.playerId);
    if (UI.overlay.type === 'building') return renderBuildingSheet(UI.overlay.buildingId);
    if (UI.overlay.type === 'island') return renderIslandSheet();
    return '';
  }

  function renderResult() {
    const rankings = (S.rankings || []).slice().sort((a, b) => (a.rank - b.rank) || (S.players[a.playerId].seat - S.players[b.playerId].seat));
    const rows = rankings.map((r) => {
      const p = S.players.find((x) => x.id === r.playerId);
      const you = p.id === YOU;
      const d = r.details;
      const items = [
        [t('result.vp'), d.vp], [t('result.buildingVp'), d.buildingVp], [t('result.largeBonus'), d.largeBonus],
        [t('result.doubloons'), d.doubloons], [t('result.goodsCount'), d.goodsCount], [t('result.tiebreak'), d.tiebreak],
        [t('result.islandFilled'), d.islandFilled], [t('result.buildings'), d.buildings],
        [t('result.colonists'), d.colonists], [t('result.citySpaces'), d.citySpaces],
      ];
      return `<div class="res-row pseat-${p.seat} ${you ? 'you' : ''} ${r.rank === 1 ? 'first' : ''}">
        <div class="res-head">
          <span class="res-rank">${r.rank === 1 ? Art.icon('crown', 18) : '#' + r.rank}</span>
          ${Art.catFace(p.seat, 38)}
          <span class="res-name">${esc(p.nickname)}${you ? `<i class="tag you">${esc(t('game.you'))}</i>` : ''}</span>
          <span class="res-score"><b>${r.score}</b><small>${esc(VOCAB.scoreUnit)}</small></span>
        </div>
        <div class="res-details">${items.map(([k, v]) => `<span class="res-d"><em>${esc(k)}</em><b>${v}</b></span>`).join('')}</div>
      </div>`;
    }).join('');
    const reasons = S.endReasons.map((r) => `<span class="reason-chip">${esc(t('result.reason.' + r))}</span>`).join('');
    /* 顶部彩旗（结算页装饰，纯 SVG） */
    const flagCols = ['#F793AB', '#F9CE62', '#9BCDEB', '#A6D68F', '#B7A1E4', '#F7B38C'];
    const flags = Array.from({ length: 11 }).map((_, i) => {
      const x = 8 + i * 33.4, y = 1 + Math.round(9 * Math.abs(Math.sin(i * 0.86 + 0.4)));
      return `<path d="M${x.toFixed(1)} ${y} l15 0 l-7.5 14 z" fill="${flagCols[i % 6]}" stroke="#8A6248" stroke-width="1.6" stroke-linejoin="round"/>`;
    }).join('');
    const bunting = `<svg class="res-bunting" viewBox="0 0 375 34" preserveAspectRatio="none" aria-hidden="true"><path d="M-4 3 Q90 20 187 5 T380 3" fill="none" stroke="#B98D6B" stroke-width="2.2" stroke-linecap="round"/>${flags}</svg>`;
    return `<div class="result-overlay">
      ${bunting}
      <div class="res-top">
        <span class="res-ribbon">${esc(t('sheet.result'))} · ${esc(t('top.round', { round: S.round }))}</span>
        <h1>${esc(t('result.title'))}</h1>
        <div class="res-reasons">${reasons}</div>
      </div>
      <div class="res-list">${rows}</div>
      <div class="res-foot">
        <button type="button" class="btn-primary wide" onclick="Proto.newGame(${S.players.length})">${esc(t('result.again'))}</button>
      </div>
    </div>`;
  }

  /* ==========================================================================
   * Proto 交互入口
   * ========================================================================== */
  const Proto = {
    newGame(n) {
      clearTimeout(botTimer);
      clearDanmaku();
      n = n || 3;
      LOGS = [];
      S = Engine.setupState(n, 'ui-' + Date.now() + '-' + Math.floor(Math.random() * 1e9));
      LOGS.push(formatEvent({ type: 'ROUND_START', round: 1, governorId: 'p0' }, S));
      UI = freshUI();
      HINTS = Engine.getHints(S, YOU);
      resetTimer();
      render();
      scheduleBot();
    },
    primary() {
      if (!canYouAct()) return;
      const open = isDrawerOpen();
      const phase = S.phase;
      if (open && UI.confirmKey === 'wharf' && phase !== 'CAPTAIN') UI.confirmKey = null;
      switch (phase) {
        case 'ROLE_SELECT':
          if (!open) { openDrawer('role_select'); render(); return; }
          if (UI.selRole) humanAct({ type: 'SELECT_ROLE', role: UI.selRole });
          break;
        case 'SETTLER_HACIENDA': humanAct({ type: 'SETTLER_HACIENDA', draw: true }); break;
        case 'SETTLER_PICK':
          if (!open) { openDrawer('settler'); render(); return; }
          if (UI.selTile) humanAct({ type: 'SETTLER_PICK', tile: UI.selTile });
          break;
        case 'MAYOR_TAKE': humanAct({ type: 'MAYOR_TAKE', take: true }); break;
        case 'MAYOR_PLACE':
          if (!open) { openDrawer('mayor_place'); render(); return; }
          submitPlace();
          break;
        case 'BUILDER':
          if (!open) { openDrawer('builder'); render(); return; }
          if (UI.selBuilding) humanAct({ type: 'BUILDER_BUILD', buildingId: UI.selBuilding });
          break;
        case 'CRAFTSMAN':
          if (!open) { openDrawer('craftsman'); render(); return; }
          if (UI.selGood) humanAct({ type: 'CRAFTSMAN_EXTRA', good: UI.selGood });
          break;
        case 'TRADER':
          if (!open) { openDrawer('trader'); render(); return; }
          if (UI.selGood) humanAct({ type: 'TRADER_SELL', good: UI.selGood });
          break;
        case 'CAPTAIN':
          if (!open) { openDrawer('captain'); render(); return; }
          confirmLoadAction();
          break;
        case 'CAPTAIN_STORE':
          if (!open) { openDrawer('captain_store'); render(); return; }
          submitStore();
          break;
        default: break;
      }
    },
    secondary() {
      if (!canYouAct()) return;
      const phase = S.phase;
      const confirmAnd = (key, action) => {
        if (UI.confirmKey === key) { UI.confirmKey = null; humanAct(action); }
        else armConfirm(key);
      };
      switch (phase) {
        case 'SETTLER_HACIENDA': humanAct({ type: 'SETTLER_HACIENDA', draw: false }); break;
        case 'SETTLER_PICK': confirmAnd('pass_pick', { type: 'SETTLER_PICK', tile: null }); break;
        case 'MAYOR_TAKE': confirmAnd('pass_take', { type: 'MAYOR_TAKE', take: false }); break;
        case 'MAYOR_PLACE': {
          ensurePlaceDraft();
          const h = hints();
          if (h.mayor.suggested) { applyDraftFromAction(h.mayor.suggested); render(); }
          break;
        }
        case 'BUILDER': confirmAnd('pass_build', { type: 'BUILDER_PASS' }); break;
        case 'CRAFTSMAN': confirmAnd('pass_extra', { type: 'CRAFTSMAN_EXTRA', good: null }); break;
        case 'TRADER': confirmAnd('pass_sell', { type: 'TRADER_SELL', good: null }); break;
        case 'CAPTAIN_STORE': {
          ensureStoreDraft();
          const h = hints();
          const sug = h.captain.suggestedStore;
          if (sug) {
            const held = GOOD_IDS.filter((g) => mePlayer().goods[g] > 0);
            UI.storeDraft = { warehouseKinds: (sug.warehouseKinds || []).filter((g) => held.includes(g)), windroseGood: (sug.windroseGood && held.includes(sug.windroseGood)) ? sug.windroseGood : null };
            render();
          }
          break;
        }
        default: break;
      }
    },
    switchTab(tab) {
      if (!S || S.phase === 'GAME_OVER') return;
      const hadDrawer = UI.overlay && UI.overlay.type === 'drawer';
      if (hadDrawer && UI.tab === tab) return;
      UI.tab = tab;
      if (hadDrawer) UI.overlay = null;
      if (tab === defaultTab(S.phase) && canYouAct() && autoDrawerName(S.phase) && !(UI.overlay && UI.overlay.type === 'drawer')) {
        openDrawer(autoDrawerName(S.phase));
      }
      UI.confirmKey = null;
      render();
    },
    closeOverlay() { UI.overlay = null; UI.confirmKey = null; render(); },
    openRules() { if (!S || S.phase === 'GAME_OVER') return; if (UI.overlay && UI.overlay.type === 'drawer') UI.overlay = null; UI.overlay = { type: 'rules' }; render(); },
    openLog() { if (!S || S.phase === 'GAME_OVER') return; if (UI.overlay && UI.overlay.type === 'drawer') UI.overlay = null; UI.overlay = { type: 'log' }; render(); },
    openPlayer(pid) { UI.overlay = { type: 'player', playerId: pid }; render(); },
    openBuilding(id) { UI.overlay = { type: 'building', buildingId: id }; render(); },
    openIsland() { if (!S || S.phase === 'GAME_OVER') return; if (UI.overlay && UI.overlay.type === 'drawer') UI.overlay = null; UI.overlay = { type: 'island' }; render(); },
    /* 抽屉内选择 */
    pickRole(role) {
      if (S.phase !== 'ROLE_SELECT' || !canYouAct()) return;
      const h = hints();
      if (!h.selectableRoles.includes(role)) {
        const n = S.players.length;
        const inPlay = PLAYER_COUNT_RULES[n].roleTypesInPlay;
        if (!inPlay.includes(role)) showFlash(t('game.roleOffToast', { n, role: roleLabel(role) }));
        else if (S.roles[role].selectedBy) showFlash(t('err.ROLE_ALREADY_TAKEN'));
        else showFlash(t('err.ROLE_NOT_AVAILABLE'));
        return;
      }
      UI.selRole = role; UI.confirmKey = null;
      if (UI.overlay && UI.overlay.type === 'drawer' && UI.overlay.name === 'role_select') openDrawer('role_select');
      render();
    },
    openRoleSelect(role) {
      if (S.phase !== 'ROLE_SELECT' || !canYouAct()) return;
      openDrawer('role_select');
      if (role && hints().selectableRoles.includes(role)) UI.selRole = role;
      render();
    },
    pickTile(tile) {
      if (S.phase !== 'SETTLER_PICK' || !canYouAct()) return;
      const h = hints();
      if (!h.settler.pickOptions.includes(tile)) return;
      UI.selTile = tile;
      if (!isDrawerOpen()) openDrawer('settler');
      render();
    },
    pickBuilding(id) {
      if (S.phase !== 'BUILDER' || !canYouAct()) return;
      const h = hints();
      if (!h.builder.buildable.some((x) => x.buildingId === id)) return;
      UI.selBuilding = id;
      if (!isDrawerOpen()) openDrawer('builder');
      render();
    },
    pickExtra(g) {
      if (S.phase !== 'CRAFTSMAN' || !canYouAct()) return;
      if (!hints().craftsman.privilegeOptions.includes(g)) return;
      UI.selGood = g; render();
    },
    pickSell(g) {
      if (S.phase !== 'TRADER' || !canYouAct()) return;
      if (!hints().trader.sellable.some((x) => x.good === g)) return;
      UI.selGood = g; render();
    },
    pickLoad(kind, good, shipIndex) {
      if (S.phase !== 'CAPTAIN' || !canYouAct()) return;
      const h = hints();
      const found = h.captain.loads.some((o) => o.kind === kind && o.good === good && (kind !== 'ship' || o.shipIndex === shipIndex));
      if (!found) return;
      if (kind === 'ship') UI.selLoad = { kind, good, shipIndex };
      else UI.selLoad = { kind: 'wharf', good };
      UI.confirmKey = null;
      render();
    },
    placeStep(kind, id, delta) {
      if (S.phase !== 'MAYOR_PLACE' || !canYouAct()) return;
      ensurePlaceDraft();
      const me = mePlayer();
      const d = UI.placeDraft;
      if (kind === 'p') {
        const max = me.island.plantations[id] || 0;
        d.plantations[id] = Math.max(0, Math.min(max, (d.plantations[id] || 0) + delta));
      } else if (kind === 'q') {
        d.quarries = Math.max(0, Math.min(me.island.quarries, d.quarries + delta));
      } else if (kind === 'b') {
        d.buildings[id] = Math.max(0, Math.min(BUILDINGS[id].cap, (d.buildings[id] || 0) + delta));
      }
      render();
    },
    toggleWarehouse(g) {
      if (S.phase !== 'CAPTAIN_STORE' || !canYouAct()) return;
      ensureStoreDraft();
      const d = UI.storeDraft;
      const idx = d.warehouseKinds.indexOf(g);
      if (idx >= 0) d.warehouseKinds.splice(idx, 1);
      else {
        if (d.warehouseKinds.length >= hints().captain.warehouseSlots) { showFlash(t('err.INVALID_STORAGE')); return; }
        if (mePlayer().goods[g] <= 0) return;
        d.warehouseKinds.push(g);
        if (d.windroseGood === g) d.windroseGood = null;
      }
      render();
    },
    pickWindrose(g) {
      if (S.phase !== 'CAPTAIN_STORE' || !canYouAct()) return;
      ensureStoreDraft();
      const d = UI.storeDraft;
      if (d.warehouseKinds.includes(g)) return;
      d.windroseGood = d.windroseGood === g ? null : g;
      render();
    },
    /* 示例直达（导览面板） */
    pause() { clearTimeout(botTimer); },
    demoRules() { if (S && S.phase !== 'GAME_OVER') { UI.overlay = { type: 'rules' }; render(); } },
    demoLog() { if (S && S.phase !== 'GAME_OVER') { UI.overlay = { type: 'log' }; render(); } },
    demoResult(n) {
      clearTimeout(botTimer);
      clearDanmaku();
      n = n || 3;
      const sim = simulateLocal(n, 'demo-' + n + '-' + Date.now());
      S = sim.state; LOGS = sim.logs.slice(); UI = freshUI();
      HINTS = Engine.getHints(S, YOU);
      render();
    },
    /* 导览示例直达：快进到「你」处于指定阶段的真实合法状态（按该阶段默认页签 + 自动抽屉打开） */
    demoDrawer(phase) {
      if (!phase || phase === 'GAME_OVER') return false;
      clearTimeout(botTimer);
      clearDanmaku();
      const found = findDemoState(3, phase);
      if (!found) { showFlash(t('log.none')); return false; }
      S = found.state; LOGS = found.logs.slice(); UI = freshUI();
      HINTS = Engine.getHints(S, YOU);
      UI.lastDecisionKey = null;
      resetTimer();
      render();
      return true;
    },
    simulate(n, seed) {
      const sim = simulateLocal(n || 3, seed || ('sim-' + (n || 3) + '-' + Math.floor(Math.random() * 1e9)));
      return {
        n: n || 3, seed: sim.seed, phase: sim.state.phase, round: sim.round, actions: sim.actions,
        over: sim.over, endReasons: sim.state.endReasons.slice(),
        invariantErrors: sim.invariantErrors, consoleErrors: [],
        scores: sim.scores,
      };
    },
    /* 快捷：当前局面导出（调试 / 自检） */
    debugState() { const sb = typeof document !== 'undefined' ? document.querySelector('.sheet-body') : null; return { state: S, ui: UI, logs: LOGS.slice(), danmaku: DM.log.slice(), dmActive: DM.active ? DM.active.el.textContent : null, dmQueue: DM.queue.map((x) => x.text), dmBusyMs: Math.max(0, DM.busyUntil - Date.now()), sheetScroll: sb ? Math.round(sb.scrollTop) : 0, sheetMax: sb ? sb.scrollHeight - sb.clientHeight : 0, fast: fastMode }; },
    /* 自检/演示加速：true = 托管 20ms 一步、弹幕 30ms（只影响节奏，不改变任何规则与渲染） */
    _setFast(v) { fastMode = !!v; clearTimeout(botTimer); if (S && !simOn) scheduleBot(); return fastMode; },
    _internals: { simulateLocal, formatEvent, t, canYouAct, decisionKey, announcer: announceAction },
  };

  root.Proto = Proto;
  root.IslandProtoHelpers = { simulateLocal, formatEvent, t, canYouAct, decisionKey };

  /* 桌面端：抽屉列表支持按住拖动滚动（触屏走原生手势；鼠标滚轮 / 按住拖都可以，拖完不误触卡片） */
  function initSheetDrag() {
    const rootEl = document.getElementById('phone');
    if (!rootEl) return;
    let drag = null, blockClickUntil = 0;
    rootEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      const body = e.target.closest ? e.target.closest('.sheet-body') : null;
      if (!body || body.scrollHeight <= body.clientHeight + 1) return;
      drag = { body, id: e.pointerId, y: e.clientY, top: body.scrollTop, moved: false };
    });
    rootEl.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dy) < 5) return;
      drag.moved = true;
      drag.body.classList.add('dragging');
      drag.body.scrollTop = drag.top - dy;
      if (e.cancelable) e.preventDefault();
    });
    const endDrag = (e) => {
      if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      const moved = drag.moved;
      drag.body.classList.remove('dragging');
      drag = null;
      if (moved) blockClickUntil = Date.now() + 240;
    };
    rootEl.addEventListener('pointerup', endDrag);
    rootEl.addEventListener('pointercancel', endDrag);
    rootEl.addEventListener('click', (e) => {
      if (Date.now() < blockClickUntil && e.target.closest && e.target.closest('.sheet-body')) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  /* 倒计时显示（只影响顶部显示，不改变对局） */
  root.addEventListener('DOMContentLoaded', () => {
    Proto.newGame(3);
    initSheetDrag();
    setInterval(() => { updateTimerDisplay(); }, 500);
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
