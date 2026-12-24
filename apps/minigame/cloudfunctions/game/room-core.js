"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/online/room-core.ts
var room_core_exports = {};
__export(room_core_exports, {
  OFFLINE_GRACE_MS: () => OFFLINE_GRACE_MS,
  ROOM_GAME_PLUGINS: () => ROOM_GAME_PLUGINS,
  createMemoryStore: () => createMemoryStore,
  createRoomEngine: () => createRoomEngine,
  normalizeRoomConfig: () => normalizeRoomConfig
});
module.exports = __toCommonJS(room_core_exports);

// ../../packages/games/gems-core/src/data.ts
var ALL_CARDS = [
  { id: "t1-01", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_1: 1, res_2: 1, res_3: 1, res_4: 1 } },
  { id: "t1-02", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_2: 1, res_3: 1, res_4: 1, res_5: 1 } },
  { id: "t1-03", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 1, res_2: 1, res_3: 1, res_5: 1 } },
  { id: "t1-04", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_1: 1, res_2: 1, res_4: 1, res_5: 1 } },
  { id: "t1-05", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_1: 1, res_3: 1, res_4: 1, res_5: 1 } },
  { id: "t1-06", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_1: 1, res_2: 2, res_3: 1, res_4: 1 } },
  { id: "t1-07", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_2: 1, res_3: 2, res_4: 1, res_5: 1 } },
  { id: "t1-08", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 2, res_2: 1, res_3: 1, res_5: 1 } },
  { id: "t1-09", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_1: 1, res_2: 1, res_4: 1, res_5: 2 } },
  { id: "t1-10", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_1: 1, res_3: 1, res_4: 2, res_5: 1 } },
  { id: "t1-11", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_3: 2, res_4: 1 } },
  { id: "t1-12", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_4: 2, res_5: 1 } },
  { id: "t1-13", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_2: 2, res_3: 1 } },
  { id: "t1-14", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_1: 2, res_2: 1 } },
  { id: "t1-15", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_1: 1, res_5: 2 } },
  { id: "t1-16", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_1: 2, res_3: 2 } },
  { id: "t1-17", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_2: 2, res_5: 2 } },
  { id: "t1-18", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 2, res_4: 2 } },
  { id: "t1-19", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_2: 2, res_4: 2 } },
  { id: "t1-20", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_3: 2, res_5: 2 } },
  { id: "t1-21", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_3: 3 } },
  { id: "t1-22", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_2: 3 } },
  { id: "t1-23", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 3 } },
  { id: "t1-24", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_4: 3 } },
  { id: "t1-25", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_5: 3 } },
  { id: "t1-26", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_1: 2, res_2: 2, res_4: 1 } },
  { id: "t1-27", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_2: 2, res_3: 2, res_5: 1 } },
  { id: "t1-28", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 2, res_3: 1, res_5: 2 } },
  { id: "t1-29", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_2: 1, res_4: 2, res_5: 2 } },
  { id: "t1-30", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_1: 1, res_3: 2, res_4: 2 } },
  { id: "t1-31", tier: "tier_1", bonus: "res_5", points: 0, cost: { res_3: 1, res_4: 3, res_5: 1 } },
  { id: "t1-32", tier: "tier_1", bonus: "res_1", points: 0, cost: { res_1: 3, res_2: 1, res_5: 1 } },
  { id: "t1-33", tier: "tier_1", bonus: "res_4", points: 0, cost: { res_1: 1, res_4: 1, res_5: 3 } },
  { id: "t1-34", tier: "tier_1", bonus: "res_3", points: 0, cost: { res_1: 1, res_2: 3, res_3: 1 } },
  { id: "t1-35", tier: "tier_1", bonus: "res_2", points: 0, cost: { res_2: 1, res_3: 3, res_4: 1 } },
  { id: "t1-36", tier: "tier_1", bonus: "res_5", points: 1, cost: { res_2: 4 } },
  { id: "t1-37", tier: "tier_1", bonus: "res_1", points: 1, cost: { res_3: 4 } },
  { id: "t1-38", tier: "tier_1", bonus: "res_4", points: 1, cost: { res_1: 4 } },
  { id: "t1-39", tier: "tier_1", bonus: "res_3", points: 1, cost: { res_5: 4 } },
  { id: "t1-40", tier: "tier_1", bonus: "res_2", points: 1, cost: { res_4: 4 } },
  { id: "t2-01", tier: "tier_2", bonus: "res_5", points: 1, cost: { res_2: 2, res_3: 2, res_5: 3 } },
  { id: "t2-02", tier: "tier_2", bonus: "res_1", points: 1, cost: { res_3: 3, res_4: 2, res_5: 2 } },
  { id: "t2-03", tier: "tier_2", bonus: "res_4", points: 1, cost: { res_1: 2, res_4: 2, res_5: 3 } },
  { id: "t2-04", tier: "tier_2", bonus: "res_3", points: 1, cost: { res_1: 2, res_2: 3, res_5: 2 } },
  { id: "t2-05", tier: "tier_2", bonus: "res_2", points: 1, cost: { res_2: 2, res_3: 2, res_4: 3 } },
  { id: "t2-06", tier: "tier_2", bonus: "res_5", points: 1, cost: { res_1: 3, res_3: 3, res_5: 2 } },
  { id: "t2-07", tier: "tier_2", bonus: "res_1", points: 1, cost: { res_1: 2, res_2: 3, res_4: 3 } },
  { id: "t2-08", tier: "tier_2", bonus: "res_4", points: 1, cost: { res_2: 3, res_4: 2, res_5: 3 } },
  { id: "t2-09", tier: "tier_2", bonus: "res_3", points: 1, cost: { res_1: 3, res_3: 2, res_4: 3 } },
  { id: "t2-10", tier: "tier_2", bonus: "res_2", points: 1, cost: { res_2: 2, res_3: 3, res_5: 3 } },
  { id: "t2-11", tier: "tier_2", bonus: "res_5", points: 2, cost: { res_3: 5, res_4: 3 } },
  { id: "t2-12", tier: "tier_2", bonus: "res_1", points: 2, cost: { res_4: 5, res_5: 3 } },
  { id: "t2-13", tier: "tier_2", bonus: "res_4", points: 2, cost: { res_1: 3, res_5: 5 } },
  { id: "t2-14", tier: "tier_2", bonus: "res_3", points: 2, cost: { res_2: 5, res_3: 3 } },
  { id: "t2-15", tier: "tier_2", bonus: "res_2", points: 2, cost: { res_1: 5, res_2: 3 } },
  { id: "t2-16", tier: "tier_2", bonus: "res_5", points: 2, cost: { res_1: 5 } },
  { id: "t2-17", tier: "tier_2", bonus: "res_1", points: 2, cost: { res_4: 5 } },
  { id: "t2-18", tier: "tier_2", bonus: "res_4", points: 2, cost: { res_5: 5 } },
  { id: "t2-19", tier: "tier_2", bonus: "res_3", points: 2, cost: { res_3: 5 } },
  { id: "t2-20", tier: "tier_2", bonus: "res_2", points: 2, cost: { res_2: 5 } },
  { id: "t2-21", tier: "tier_2", bonus: "res_5", points: 2, cost: { res_2: 1, res_3: 4, res_4: 2 } },
  { id: "t2-22", tier: "tier_2", bonus: "res_1", points: 2, cost: { res_3: 1, res_4: 4, res_5: 2 } },
  { id: "t2-23", tier: "tier_2", bonus: "res_4", points: 2, cost: { res_1: 1, res_2: 4, res_3: 2 } },
  { id: "t2-24", tier: "tier_2", bonus: "res_3", points: 2, cost: { res_1: 4, res_2: 2, res_5: 1 } },
  { id: "t2-25", tier: "tier_2", bonus: "res_2", points: 2, cost: { res_1: 2, res_4: 1, res_5: 4 } },
  { id: "t2-26", tier: "tier_2", bonus: "res_5", points: 3, cost: { res_5: 6 } },
  { id: "t2-27", tier: "tier_2", bonus: "res_1", points: 3, cost: { res_1: 6 } },
  { id: "t2-28", tier: "tier_2", bonus: "res_4", points: 3, cost: { res_4: 6 } },
  { id: "t2-29", tier: "tier_2", bonus: "res_3", points: 3, cost: { res_3: 6 } },
  { id: "t2-30", tier: "tier_2", bonus: "res_2", points: 3, cost: { res_2: 6 } },
  { id: "t3-01", tier: "tier_3", bonus: "res_5", points: 3, cost: { res_1: 3, res_2: 3, res_3: 5, res_4: 3 } },
  { id: "t3-02", tier: "tier_3", bonus: "res_1", points: 3, cost: { res_2: 3, res_3: 3, res_4: 5, res_5: 3 } },
  { id: "t3-03", tier: "tier_3", bonus: "res_4", points: 3, cost: { res_1: 3, res_2: 5, res_3: 3, res_5: 3 } },
  { id: "t3-04", tier: "tier_3", bonus: "res_3", points: 3, cost: { res_1: 3, res_2: 3, res_4: 3, res_5: 5 } },
  { id: "t3-05", tier: "tier_3", bonus: "res_2", points: 3, cost: { res_1: 3, res_3: 3, res_4: 3, res_5: 5 } },
  { id: "t3-06", tier: "tier_3", bonus: "res_5", points: 4, cost: { res_4: 7 } },
  { id: "t3-07", tier: "tier_3", bonus: "res_1", points: 4, cost: { res_5: 7 } },
  { id: "t3-08", tier: "tier_3", bonus: "res_4", points: 4, cost: { res_3: 7 } },
  { id: "t3-09", tier: "tier_3", bonus: "res_3", points: 4, cost: { res_2: 7 } },
  { id: "t3-10", tier: "tier_3", bonus: "res_2", points: 4, cost: { res_1: 7 } },
  { id: "t3-11", tier: "tier_3", bonus: "res_5", points: 4, cost: { res_3: 3, res_4: 6, res_5: 3 } },
  { id: "t3-12", tier: "tier_3", bonus: "res_1", points: 4, cost: { res_1: 3, res_4: 3, res_5: 6 } },
  { id: "t3-13", tier: "tier_3", bonus: "res_4", points: 4, cost: { res_2: 3, res_3: 6, res_4: 3 } },
  { id: "t3-14", tier: "tier_3", bonus: "res_3", points: 4, cost: { res_1: 3, res_2: 6, res_3: 3 } },
  { id: "t3-15", tier: "tier_3", bonus: "res_2", points: 4, cost: { res_1: 6, res_2: 3, res_4: 3 } },
  { id: "t3-16", tier: "tier_3", bonus: "res_5", points: 5, cost: { res_4: 7, res_5: 3 } },
  { id: "t3-17", tier: "tier_3", bonus: "res_1", points: 5, cost: { res_1: 3, res_5: 7 } },
  { id: "t3-18", tier: "tier_3", bonus: "res_4", points: 5, cost: { res_3: 7, res_4: 3 } },
  { id: "t3-19", tier: "tier_3", bonus: "res_3", points: 5, cost: { res_2: 7, res_3: 3 } },
  { id: "t3-20", tier: "tier_3", bonus: "res_2", points: 5, cost: { res_1: 7, res_2: 3 } }
];
var ALL_PATRONS = [
  { id: "p-01", points: 3, requirements: { res_3: 4, res_4: 4 } },
  { id: "p-02", points: 3, requirements: { res_2: 4, res_3: 4 } },
  { id: "p-03", points: 3, requirements: { res_1: 4, res_2: 4 } },
  { id: "p-04", points: 3, requirements: { res_1: 4, res_5: 4 } },
  { id: "p-05", points: 3, requirements: { res_4: 4, res_5: 4 } },
  { id: "p-06", points: 3, requirements: { res_1: 3, res_2: 3, res_5: 3 } },
  { id: "p-07", points: 3, requirements: { res_1: 3, res_2: 3, res_3: 3 } },
  { id: "p-08", points: 3, requirements: { res_2: 3, res_3: 3, res_4: 3 } },
  { id: "p-09", points: 3, requirements: { res_3: 3, res_4: 3, res_5: 3 } },
  { id: "p-10", points: 3, requirements: { res_1: 3, res_4: 3, res_5: 3 } }
];

// ../../packages/shared/src/types.ts
var BONUS_RESOURCE_IDS = ["res_1", "res_2", "res_3", "res_4", "res_5"];
var RESOURCE_IDS = ["res_1", "res_2", "res_3", "res_4", "res_5", "wild"];
var TIER_IDS = ["tier_1", "tier_2", "tier_3"];

// ../../packages/engine-core/src/rng.ts
function hashSeed(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function createRng(seed) {
  let a = hashSeed(seed) || 2654435769;
  const next = () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const int = (max) => Math.floor(next() * max);
  const shuffle = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const sample = (arr, n) => shuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length)));
  return { next, int, shuffle, sample, seed };
}

// ../../packages/games/gems-core/src/engine.ts
var GAME_ID = "gems_core";
var DEFAULT_SKIN_ID = "gems_core.cat_patisserie";
var DEFAULT_CONFIG = { targetPoints: 15, turnTimeoutSeconds: 120 };
var VALID_TARGET_POINTS = [12, 15, 18];
var VALID_TIMEOUTS = [60, 120, 180, 300];
var HAND_LIMIT = 10;
var MAX_RESERVED = 3;
var BOARD_SIZE = 4;
var CARD_BY_ID = {};
for (const c of ALL_CARDS) CARD_BY_ID[c.id] = c;
function normalizeConfig(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const tp = Number(r.targetPoints);
  const tt = Number(r.turnTimeoutSeconds);
  return {
    targetPoints: VALID_TARGET_POINTS.includes(tp) ? tp : DEFAULT_CONFIG.targetPoints,
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? tt : DEFAULT_CONFIG.turnTimeoutSeconds
  };
}
function emptyResources() {
  return { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0, wild: 0 };
}
function totalResources(p) {
  return RESOURCE_IDS.reduce((s, id) => s + (p.resources[id] ?? 0), 0);
}
function computeBonuses(p) {
  const b = { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0 };
  for (const c of p.purchasedCards) b[c.bonus] += 1;
  return b;
}
function currentPlayer(state) {
  const p = state.players.find((x) => x.seat === state.currentSeat);
  if (!p) throw new Error("current player missing");
  return p;
}
function paymentFor(card, p) {
  const b = computeBonuses(p);
  const pay = {};
  let shortage = 0;
  let total = 0;
  for (const c of BONUS_RESOURCE_IDS) {
    const cost = card.cost[c] ?? 0;
    const need = Math.max(0, cost - b[c]);
    const paid = Math.min(p.resources[c] ?? 0, need);
    if (paid > 0) pay[c] = paid;
    shortage += need - paid;
    total += paid;
  }
  const goldNeeded = shortage;
  total += shortage;
  const status = shortage === 0 ? "free" : shortage <= (p.resources.wild ?? 0) ? "withGold" : "no";
  return { status, goldNeeded, shortage, total, pay };
}
function cloneState(x) {
  return structuredClone(x);
}
function setup(ctx) {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < 2 || n > 4) throw new Error("player count must be 2..4");
  const rng = createRng(ctx.rngSeed);
  const base = n === 2 ? 4 : n === 3 ? 5 : 7;
  const bank = emptyResources();
  for (const id of BONUS_RESOURCE_IDS) bank[id] = base;
  bank.wild = 5;
  const decks = { tier_1: [], tier_2: [], tier_3: [] };
  for (const tier of TIER_IDS) {
    decks[tier] = rng.shuffle(ALL_CARDS.filter((c) => c.tier === tier));
  }
  const boardCards = { tier_1: [], tier_2: [], tier_3: [] };
  for (const tier of TIER_IDS) {
    for (let i = 0; i < BOARD_SIZE; i++) boardCards[tier].push(decks[tier].pop() ?? null);
  }
  const patrons = rng.sample(ALL_PATRONS, n + 1).map((p) => structuredClone(p));
  const startingSeat = rng.int(n);
  return {
    config: normalizeConfig(ctx.config),
    phase: "MAIN_ACTION",
    round: 1,
    startingSeat,
    currentSeat: startingSeat,
    finalRoundTriggered: false,
    bank,
    decks,
    boardCards,
    patrons,
    players: players.map((m, i) => ({
      id: m.id,
      nickname: m.nickname,
      seat: i,
      resources: emptyResources(),
      purchasedCards: [],
      reservedCards: [],
      patrons: [],
      points: 0
    })),
    eligiblePatronIds: null
  };
}
function getTurnInfo(state) {
  return {
    round: state.round,
    phase: state.phase,
    activePlayerIds: state.phase === "GAME_OVER" ? [] : [currentPlayer(state).id]
  };
}
function getValidActions(state, playerId) {
  if (state.phase === "GAME_OVER") return [];
  const p = currentPlayer(state);
  if (p.id !== playerId) return [];
  const out = [];
  if (state.phase === "DISCARD_RESOURCES") {
    out.push({ type: "DISCARD", label: "DISCARD", action: botDiscard(state, p) });
    return out;
  }
  if (state.phase === "CHOOSE_PATRON") {
    for (const id of state.eligiblePatronIds ?? []) {
      out.push({ type: "CHOOSE_PATRON", label: `CHOOSE_PATRON:${id}`, action: { type: "CHOOSE_PATRON", patronId: id } });
    }
    return out;
  }
  const available = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
  if (available.length >= 3) {
    for (let a = 0; a < available.length; a++) {
      for (let b = a + 1; b < available.length; b++) {
        for (let c = b + 1; c < available.length; c++) {
          const resources = [available[a], available[b], available[c]];
          out.push({ type: "TAKE_THREE", label: `TAKE_THREE:${resources.join("+")}`, action: { type: "TAKE_THREE", resources } });
        }
      }
    }
  } else if (available.length > 0) {
    out.push({ type: "TAKE_THREE", label: `TAKE_THREE:${available.join("+")}`, action: { type: "TAKE_THREE", resources: available.slice() } });
  }
  for (const id of BONUS_RESOURCE_IDS) {
    if (state.bank[id] >= 4) {
      out.push({ type: "TAKE_TWO", label: `TAKE_TWO:${id}`, action: { type: "TAKE_TWO", resource: id } });
    }
  }
  if (p.reservedCards.length < MAX_RESERVED) {
    for (const tier of TIER_IDS) {
      state.boardCards[tier].forEach((card, index) => {
        if (card) out.push({ type: "RESERVE_BOARD", label: `RESERVE_BOARD:${tier}:${index}`, action: { type: "RESERVE_BOARD", tier, index } });
      });
      if (state.decks[tier].length > 0) {
        out.push({ type: "RESERVE_DECK", label: `RESERVE_DECK:${tier}`, action: { type: "RESERVE_DECK", tier } });
      }
    }
  }
  for (const tier of TIER_IDS) {
    state.boardCards[tier].forEach((card, index) => {
      if (card && paymentFor(card, p).status !== "no") {
        out.push({ type: "BUY_BOARD", label: `BUY_BOARD:${card.id}`, action: { type: "BUY_BOARD", tier, index } });
      }
    });
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== "no") {
      out.push({ type: "BUY_RESERVED", label: `BUY_RESERVED:${r.card.id}`, action: { type: "BUY_RESERVED", cardId: r.card.id } });
    }
  }
  return out;
}
function fail(errorCode) {
  return { valid: false, errorCode };
}
function drawFromDeck(state, tier) {
  return state.decks[tier].pop() ?? null;
}
function grantWild(state, p) {
  if (state.bank.wild > 0) {
    state.bank.wild -= 1;
    p.resources.wild += 1;
    return true;
  }
  return false;
}
function settlePayment(state, p, card) {
  const afford = paymentFor(card, p);
  for (const c of BONUS_RESOURCE_IDS) {
    const paid = afford.pay[c] ?? 0;
    if (paid > 0) {
      p.resources[c] -= paid;
      state.bank[c] += paid;
    }
  }
  if (afford.goldNeeded > 0) {
    p.resources.wild -= afford.goldNeeded;
    state.bank.wild += afford.goldNeeded;
  }
}
function claimPatron(state, p, patron, events) {
  state.patrons = state.patrons.filter((x) => x.id !== patron.id);
  p.patrons.push(patron);
  p.points += patron.points;
  events.push({ type: "CLAIM_PATRON", actorId: p.id, patronId: patron.id, points: patron.points });
}
function computeRankings(state) {
  const rows = state.players.map((p) => ({
    playerId: p.id,
    rank: 0,
    score: p.points,
    details: {
      cards: p.purchasedCards.length,
      cardPoints: p.purchasedCards.reduce((s, c) => s + c.points, 0),
      patronPoints: p.patrons.reduce((s, x) => s + x.points, 0),
      seat: p.seat
    }
  }));
  rows.sort(
    (a, b) => b.score - a.score || a.details.cards - b.details.cards || a.details.seat - b.details.seat
  );
  let prev = null;
  rows.forEach((row, i) => {
    if (prev && prev.score === row.score && prev.cards === row.details.cards) row.rank = prev.rank;
    else row.rank = i + 1;
    prev = { score: row.score, cards: row.details.cards, rank: row.rank };
  });
  return rows;
}
function endTurn(state, p, events) {
  state.eligiblePatronIds = null;
  if (p.points >= state.config.targetPoints && !state.finalRoundTriggered) {
    state.finalRoundTriggered = true;
    events.push({ type: "FINAL_ROUND", actorId: p.id, score: p.points });
  }
  const n = state.players.length;
  const nextSeat = (state.currentSeat + 1) % n;
  if (nextSeat === state.startingSeat) {
    if (state.finalRoundTriggered) {
      state.phase = "GAME_OVER";
      events.push({ type: "GAME_OVER" });
      return;
    }
    state.round += 1;
  }
  state.currentSeat = nextSeat;
  state.phase = "MAIN_ACTION";
}
function resolvePatrons(state, p, events) {
  const b = computeBonuses(p);
  const eligible = state.patrons.filter(
    (pt) => BONUS_RESOURCE_IDS.every((c) => b[c] >= (pt.requirements[c] ?? 0))
  );
  if (eligible.length === 0) {
    endTurn(state, p, events);
    return;
  }
  if (eligible.length === 1) {
    claimPatron(state, p, eligible[0], events);
    endTurn(state, p, events);
    return;
  }
  state.phase = "CHOOSE_PATRON";
  state.eligiblePatronIds = eligible.map((x) => x.id);
  events.push({ type: "PROMPT_PATRON", actorId: p.id, count: eligible.length });
}
function afterMainAction(state, p, events) {
  if (totalResources(p) > HAND_LIMIT) {
    state.phase = "DISCARD_RESOURCES";
    state.eligiblePatronIds = null;
    events.push({ type: "PROMPT_DISCARD", actorId: p.id, count: totalResources(p) - HAND_LIMIT });
    return;
  }
  resolvePatrons(state, p, events);
}
function applyMainAction(state, p, action, events) {
  var _a;
  switch (action.type) {
    case "TAKE_THREE": {
      const raw = Array.isArray(action.resources) ? action.resources : [];
      const picks = Array.from(new Set(raw));
      if (picks.length === 0 || picks.length !== raw.length) return "INVALID_PICK_DUPLICATE";
      if (picks.some((id) => !BONUS_RESOURCE_IDS.includes(id))) return "INVALID_RESOURCE";
      if (picks.some((id) => state.bank[id] < 1)) return "BANK_EMPTY";
      const avail = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
      if (avail.length >= 3) {
        if (picks.length !== 3) return "MUST_TAKE_THREE";
      } else if (picks.length !== avail.length || !avail.every((id) => picks.includes(id))) {
        return "MUST_TAKE_ALL_AVAILABLE";
      }
      const counts = {};
      for (const id of picks) {
        state.bank[id] -= 1;
        p.resources[id] += 1;
        counts[id] = (counts[id] ?? 0) + 1;
      }
      events.push({ type: "TAKE_RESOURCES", actorId: p.id, resources: counts });
      break;
    }
    case "TAKE_TWO": {
      const id = action.resource;
      if (!BONUS_RESOURCE_IDS.includes(id)) return "INVALID_RESOURCE";
      if (state.bank[id] < 4) return "BANK_TOO_LOW";
      state.bank[id] -= 2;
      p.resources[id] += 2;
      events.push({ type: "TAKE_RESOURCES", actorId: p.id, resources: { [id]: 2 } });
      break;
    }
    case "RESERVE_BOARD": {
      if (p.reservedCards.length >= MAX_RESERVED) return "RESERVED_FULL";
      const row = state.boardCards[action.tier];
      const card = row == null ? void 0 : row[action.index];
      if (!row || !card) return "NO_CARD";
      row[action.index] = drawFromDeck(state, action.tier);
      p.reservedCards.push({ card, fromDeck: false });
      const gainedWild = grantWild(state, p);
      events.push({ type: "RESERVE_CARD", actorId: p.id, tier: action.tier, source: "board", cardId: card.id, gainedWild });
      break;
    }
    case "RESERVE_DECK": {
      if (p.reservedCards.length >= MAX_RESERVED) return "RESERVED_FULL";
      if (!((_a = state.decks[action.tier]) == null ? void 0 : _a.length)) return "DECK_EMPTY";
      const card = drawFromDeck(state, action.tier);
      p.reservedCards.push({ card, fromDeck: true });
      const gainedWild = grantWild(state, p);
      events.push({ type: "RESERVE_CARD", actorId: p.id, tier: action.tier, source: "deck", gainedWild });
      break;
    }
    case "BUY_BOARD": {
      const row = state.boardCards[action.tier];
      const card = row == null ? void 0 : row[action.index];
      if (!row || !card) return "NO_CARD";
      if (paymentFor(card, p).status === "no") return "NOT_ENOUGH_RESOURCES";
      settlePayment(state, p, card);
      row[action.index] = drawFromDeck(state, action.tier);
      p.purchasedCards.push(card);
      p.points += card.points;
      events.push({ type: "BUY_CARD", actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: "board" });
      break;
    }
    case "BUY_RESERVED": {
      const idx = p.reservedCards.findIndex((r) => r.card.id === action.cardId);
      if (idx < 0) return "NOT_RESERVED";
      const card = p.reservedCards[idx].card;
      if (paymentFor(card, p).status === "no") return "NOT_ENOUGH_RESOURCES";
      settlePayment(state, p, card);
      p.reservedCards.splice(idx, 1);
      p.purchasedCards.push(card);
      p.points += card.points;
      events.push({ type: "BUY_CARD", actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: "reserved" });
      break;
    }
    default:
      return "ACTION_NOT_ALLOWED_IN_PHASE";
  }
  afterMainAction(state, p, events);
  return null;
}
function applyDiscard(state, p, action, events) {
  const excess = totalResources(p) - HAND_LIMIT;
  if (excess <= 0) return "NOTHING_TO_DISCARD";
  const raw = action.resources;
  if (!raw || typeof raw !== "object") return "INVALID_DISCARD";
  let sum = 0;
  const clean = {};
  for (const id of RESOURCE_IDS) {
    const n = raw[id] ?? 0;
    if (!Number.isInteger(n) || n < 0) return "INVALID_DISCARD";
    if (n > p.resources[id]) return "DISCARD_EXCEEDS_OWNED";
    if (n > 0) clean[id] = n;
    sum += n;
  }
  if (sum !== excess) return "DISCARD_COUNT_MISMATCH";
  for (const id of RESOURCE_IDS) {
    const n = clean[id] ?? 0;
    if (n > 0) {
      p.resources[id] -= n;
      state.bank[id] += n;
    }
  }
  events.push({ type: "DISCARD_RESOURCES", actorId: p.id, resources: clean });
  state.phase = "MAIN_ACTION";
  resolvePatrons(state, p, events);
  return null;
}
function applyChoosePatron(state, p, action, events) {
  const eligible = state.eligiblePatronIds ?? [];
  if (!eligible.includes(action.patronId)) return "PATRON_NOT_ELIGIBLE";
  const patron = state.patrons.find((x) => x.id === action.patronId);
  if (!patron) return "PATRON_NOT_FOUND";
  claimPatron(state, p, patron, events);
  endTurn(state, p, events);
  return null;
}
function applyAction(state, playerId, action) {
  if (state.phase === "GAME_OVER") return fail("GAME_OVER");
  const current = currentPlayer(state);
  if (current.id !== playerId) return fail("NOT_YOUR_TURN");
  if (!action || typeof action !== "object" || typeof action.type !== "string") return fail("INVALID_ACTION");
  const next = cloneState(state);
  const p = next.players.find((x) => x.id === playerId);
  const events = [];
  let err = null;
  if (next.phase === "MAIN_ACTION") {
    err = applyMainAction(next, p, action, events);
  } else if (next.phase === "DISCARD_RESOURCES") {
    if (action.type !== "DISCARD") err = "ACTION_NOT_ALLOWED_IN_PHASE";
    else err = applyDiscard(next, p, action, events);
  } else if (next.phase === "CHOOSE_PATRON") {
    if (action.type !== "CHOOSE_PATRON") err = "ACTION_NOT_ALLOWED_IN_PHASE";
    else err = applyChoosePatron(next, p, action, events);
  } else {
    err = "ACTION_NOT_ALLOWED_IN_PHASE";
  }
  if (err) return fail(err);
  return { valid: true, nextState: next, events };
}
function hintsFor(state, p) {
  const empty = {
    canTakeThree: false,
    takeThreeMax: 0,
    takeTwoColors: [],
    canReserve: false,
    canBlindReserve: { tier_1: false, tier_2: false, tier_3: false },
    board: {},
    reserved: {},
    affordableBoardCardIds: [],
    affordableReservedCardIds: []
  };
  if (!p || state.phase !== "MAIN_ACTION") return empty;
  const available = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 1);
  empty.takeThreeMax = available.length;
  empty.canTakeThree = available.length > 0;
  empty.takeTwoColors = BONUS_RESOURCE_IDS.filter((id) => state.bank[id] >= 4);
  empty.canReserve = p.reservedCards.length < MAX_RESERVED;
  for (const tier of TIER_IDS) {
    empty.canBlindReserve[tier] = empty.canReserve && state.decks[tier].length > 0;
    for (const card of state.boardCards[tier]) {
      if (!card) continue;
      const a = paymentFor(card, p);
      empty.board[card.id] = a;
      if (a.status !== "no") empty.affordableBoardCardIds.push(card.id);
    }
  }
  for (const r of p.reservedCards) {
    const a = paymentFor(r.card, p);
    empty.reserved[r.card.id] = a;
    if (a.status !== "no") empty.affordableReservedCardIds.push(r.card.id);
  }
  return empty;
}
function getPlayerView(state, viewerId) {
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : void 0;
  const current = state.phase === "GAME_OVER" ? void 0 : currentPlayer(state);
  const rankings = state.phase === "GAME_OVER" ? computeRankings(state) : void 0;
  return {
    gameId: GAME_ID,
    config: { ...state.config },
    phase: state.phase,
    round: state.round,
    startingSeat: state.startingSeat,
    currentSeat: state.currentSeat,
    finalRoundTriggered: state.finalRoundTriggered,
    bank: { ...state.bank },
    boardCards: {
      tier_1: state.boardCards.tier_1.map((c) => c),
      tier_2: state.boardCards.tier_2.map((c) => c),
      tier_3: state.boardCards.tier_3.map((c) => c)
    },
    deckCounts: {
      tier_1: state.decks.tier_1.length,
      tier_2: state.decks.tier_2.length,
      tier_3: state.decks.tier_3.length
    },
    patrons: state.patrons.map((x) => structuredClone(x)),
    players: state.players.map((p) => {
      const isSelf = viewerId !== null && p.id === viewerId;
      const reservedCards = isSelf ? p.reservedCards.map((r) => structuredClone(r)) : p.reservedCards.map((r) => ({ tier: r.card.tier, hidden: true }));
      return {
        id: p.id,
        nickname: p.nickname,
        seat: p.seat,
        resources: { ...p.resources },
        points: p.points,
        cardCount: p.purchasedCards.length,
        purchasedCards: p.purchasedCards.map((c) => ({ id: c.id, tier: c.tier, bonus: c.bonus, points: c.points, cost: { ...c.cost } })),
        bonuses: computeBonuses(p),
        reservedCards,
        patrons: p.patrons.map((x) => structuredClone(x))
      };
    }),
    viewerId,
    hints: hintsFor(state, viewer),
    mustDiscard: current && viewer && current.id === viewer.id && state.phase === "DISCARD_RESOURCES" ? totalResources(viewer) - HAND_LIMIT : 0,
    eligiblePatronIds: current && viewer && current.id === viewer.id && state.phase === "CHOOSE_PATRON" ? (state.eligiblePatronIds ?? []).slice() : [],
    rankings
  };
}
function needScore(state, p) {
  const b = computeBonuses(p);
  const need = { res_1: 0, res_2: 0, res_3: 0, res_4: 0, res_5: 0 };
  for (const tier of TIER_IDS) {
    for (const card of state.boardCards[tier]) {
      if (!card) continue;
      const w = 1 + card.points * 2;
      for (const c of BONUS_RESOURCE_IDS) {
        const d = Math.max(0, (card.cost[c] ?? 0) - b[c] - p.resources[c]);
        if (d > 0) need[c] += Math.min(d, 3) * w * 0.3;
      }
    }
  }
  for (const pt of state.patrons) {
    for (const c of BONUS_RESOURCE_IDS) {
      const d = Math.max(0, (pt.requirements[c] ?? 0) - b[c]);
      if (d > 0) need[c] += d * 1.5;
    }
  }
  return need;
}
function buyScore(state, p, card) {
  const b = computeBonuses(p);
  let score = card.points * 10;
  for (const pt of state.patrons) {
    if ((pt.requirements[card.bonus] ?? 0) > b[card.bonus]) {
      const before = BONUS_RESOURCE_IDS.reduce((s, c) => s + Math.max(0, (pt.requirements[c] ?? 0) - b[c]), 0);
      score += before - 1 <= 0 ? 12 : 3;
    }
  }
  score -= BONUS_RESOURCE_IDS.reduce((s, c) => s + (card.cost[c] ?? 0), 0) * 0.2;
  return score;
}
function botMainAction(state, p) {
  const options = [];
  for (const tier of TIER_IDS) {
    state.boardCards[tier].forEach((card, index) => {
      if (card && paymentFor(card, p).status !== "no") {
        options.push({ score: buyScore(state, p, card), action: { type: "BUY_BOARD", tier, index } });
      }
    });
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== "no") {
      options.push({ score: buyScore(state, p, r.card), action: { type: "BUY_RESERVED", cardId: r.card.id } });
    }
  }
  if (options.length) {
    options.sort((a, b) => b.score - a.score);
    return options[0].action;
  }
  const avail = BONUS_RESOURCE_IDS.filter((i) => state.bank[i] > 0);
  if (totalResources(p) <= 7 && avail.length > 0) {
    const need = needScore(state, p);
    const picks = avail.slice().sort((a, b) => need[b] - need[a]).slice(0, Math.min(3, avail.length));
    return { type: "TAKE_THREE", resources: picks };
  }
  const two = BONUS_RESOURCE_IDS.filter((i) => state.bank[i] >= 4);
  if (two.length && totalResources(p) <= 8) {
    const need = needScore(state, p);
    two.sort((a, b) => need[b] - need[a]);
    return { type: "TAKE_TWO", resource: two[0] };
  }
  if (p.reservedCards.length < MAX_RESERVED) {
    let best = null;
    for (const tier of TIER_IDS) {
      state.boardCards[tier].forEach((card, index) => {
        if (!card) return;
        const s = card.points * 10 + (tier === "tier_3" ? 2 : 0) - BONUS_RESOURCE_IDS.reduce((a, c) => a + (card.cost[c] ?? 0), 0) * 0.1;
        if (!best || s > best.s) best = { s, action: { type: "RESERVE_BOARD", tier, index } };
      });
    }
    const picked = best;
    if (picked) return picked.action;
    for (const tier of TIER_IDS) {
      if (state.decks[tier].length) return { type: "RESERVE_DECK", tier };
    }
  }
  if (avail.length > 0) return { type: "TAKE_THREE", resources: avail.slice(0, Math.min(3, avail.length)) };
  for (const tier of TIER_IDS) {
    if (state.decks[tier].length) return { type: "RESERVE_DECK", tier };
  }
  return null;
}
function botDiscard(state, p) {
  const excess = totalResources(p) - HAND_LIMIT;
  const order = [...BONUS_RESOURCE_IDS].sort((a, b) => p.resources[b] - p.resources[a]);
  order.push("wild");
  const out = {};
  let left = excess;
  for (const id of order) {
    if (left <= 0) break;
    const take = Math.min(p.resources[id], left);
    if (take > 0) out[id] = take;
    left -= take;
  }
  return { type: "DISCARD", resources: out };
}
function pickBotAction(state, playerId) {
  const p = currentPlayer(state);
  if (p.id !== playerId) throw new Error("not bot turn");
  if (state.phase === "DISCARD_RESOURCES") return botDiscard(state, p);
  if (state.phase === "CHOOSE_PATRON") {
    const id = (state.eligiblePatronIds ?? [])[0];
    if (!id) throw new Error("no eligible patron");
    return { type: "CHOOSE_PATRON", patronId: id };
  }
  const action = botMainAction(state, p);
  if (!action) throw new Error("no bot action");
  return action;
}
function checkGameEnd(state) {
  if (state.phase !== "GAME_OVER") return { ended: false };
  return { ended: true, rankings: computeRankings(state) };
}
var meta = {
  id: GAME_ID,
  minPlayers: 2,
  maxPlayers: 4,
  defaultSkinId: DEFAULT_SKIN_ID,
  defaultConfig: { ...DEFAULT_CONFIG },
  configOptions: {
    targetPoints: VALID_TARGET_POINTS,
    turnTimeoutSeconds: VALID_TIMEOUTS
  }
};
var gemsCorePlugin = {
  meta,
  normalizeConfig,
  setup,
  getTurnInfo,
  getValidActions,
  applyAction,
  getPlayerView,
  checkGameEnd,
  pickBotAction
};

// src/online/room-core.ts
var ROOM_GAME_PLUGINS = {
  gems_core: gemsCorePlugin
};
var OFFLINE_GRACE_MS = 15e3;
var AVATAR_CHOICES = [
  "fox",
  "cat",
  "panda",
  "frog",
  "tiger",
  "rabbit",
  "koala",
  "penguin",
  "octopus",
  "unicorn",
  "whale",
  "lion"
];
function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
function sanitizeText(raw, max) {
  if (typeof raw !== "string") return "";
  return Array.from(raw.replace(/[\u0000-\u001f<>]/g, "").trim()).slice(0, max).join("");
}
function cleanCode(raw) {
  const s = String(raw == null ? "" : raw).trim();
  return /^\d{6}$/.test(s) ? s : "";
}
function normalizeAvatar(raw, fallback) {
  if (typeof raw === "string" && AVATAR_CHOICES.indexOf(raw) >= 0) return raw;
  return fallback;
}
function normalizeRoomConfig(G, raw, base) {
  const meta2 = G && G.meta || {};
  const defaults = { ...meta2 && meta2.defaultConfig || {} };
  const options = meta2 && meta2.configOptions || {};
  const out = { ...defaults, ...base || {} };
  if (raw && typeof raw === "object") {
    for (const key of Object.keys(options)) {
      const allowed = options[key];
      const val = raw[key];
      if (Array.isArray(allowed) && allowed.indexOf(val) >= 0) out[key] = val;
    }
  }
  return out;
}
function createRoomEngine(deps) {
  const store = deps.store;
  const now = deps.now || (() => Date.now());
  const games = deps.games || ROOM_GAME_PLUGINS;
  const graceMs = typeof deps.offlineGraceMs === "number" ? deps.offlineGraceMs : OFFLINE_GRACE_MS;
  const random = deps.random || (() => Math.random());
  const genCode = deps.genCode || (() => String(1e5 + Math.floor(random() * 9e5)));
  const genSeed = deps.genSeed || (() => `room-${now()}-${Math.floor(random() * 1e9).toString(36)}`);
  const deny = (error, extra) => ({ ok: false, error, ...extra || {} });
  function timeoutMs(doc) {
    const sec = Number(doc.config && doc.config.turnTimeoutSeconds);
    return (sec > 0 ? sec : 120) * 1e3;
  }
  function renumber(members) {
    members.sort((a, b) => a.seat - b.seat);
    members.forEach((m, i) => {
      m.seat = i;
      m.pid = `p${i + 1}`;
    });
  }
  function buildPublicRoom(doc, openid, t) {
    const G = games[doc.gameId] || {};
    const meta2 = G.meta || {};
    const me = doc.members.find((m) => !m.isBot && m.openid === openid) || null;
    const selfPid = me ? me.pid : null;
    let view = null;
    let actions = [];
    if (doc.state && me && doc.status !== "waiting") {
      view = G.getPlayerView(doc.state, me.pid);
      if (doc.status === "playing") actions = G.getValidActions(doc.state, me.pid) || [];
    }
    const members = doc.members.slice().sort((a, b) => a.seat - b.seat).map((m) => ({
      seat: m.seat,
      pid: m.pid,
      nickname: m.nickname,
      avatar: m.avatar,
      isBot: !!m.isBot,
      isHost: !!m.host,
      ready: !!m.ready,
      isSelf: !!me && m.seat === me.seat,
      online: m.isBot ? true : !m.left && t - (m.lastSeenAt || 0) <= graceMs,
      left: !!m.left
    }));
    const minPlayers = typeof meta2.minPlayers === "number" ? meta2.minPlayers : 2;
    const maxPlayers = typeof meta2.maxPlayers === "number" ? meta2.maxPlayers : 4;
    const canStart = doc.status === "waiting" && doc.members.length >= minPlayers && doc.members.every((m) => m.isBot || m.host || m.ready);
    return {
      code: doc.code,
      gameId: doc.gameId,
      status: doc.status,
      config: { ...doc.config },
      members,
      selfPid,
      isHost: !!me && !!me.host,
      canStart,
      minPlayers,
      maxPlayers,
      stateVersion: doc.stateVersion,
      seq: doc.seq,
      serverNow: t,
      startedAt: doc.startedAt,
      endedAt: doc.endedAt,
      turnStartedAt: doc.turnStartedAt,
      turnDeadline: doc.status === "playing" ? doc.turnDeadline : 0,
      ended: doc.status === "ended",
      rankings: doc.status === "ended" ? doc.rankings : null,
      view,
      events: doc.state ? doc.events : [],
      actions,
      configOptions: { ...meta2.configOptions || {} }
    };
  }
  function currentPid(G, doc) {
    try {
      const info = G.getTurnInfo(doc.state);
      const ids = info && info.activePlayerIds || [];
      return ids.length ? ids[0] : null;
    } catch {
      return null;
    }
  }
  function recordResult(doc, G, res, t) {
    doc.state = res.nextState;
    for (const ev of res.events || []) {
      const seq = doc.seq + 1;
      doc.seq = seq;
      doc.events.push({ id: `e${seq}`, seq, createdAt: t, event: ev });
    }
    doc.stateVersion += 1;
    let end = null;
    try {
      end = G.checkGameEnd(doc.state);
    } catch {
      end = null;
    }
    if (end && end.ended) {
      doc.status = "ended";
      doc.endedAt = t;
      doc.rankings = (end.rankings || []).slice();
      doc.turnDeadline = 0;
    }
  }
  function autoStep(doc, G, pid, t) {
    let res = null;
    try {
      const action = G.pickBotAction(doc.state, pid);
      res = G.applyAction(doc.state, pid, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = G.getValidActions(doc.state, pid) || [];
      for (const d of valid) {
        const r2 = G.applyAction(doc.state, pid, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    recordResult(doc, G, res, t);
    doc.turnStartedAt = t;
    doc.turnDeadline = doc.status === "playing" ? t + timeoutMs(doc) : 0;
    return true;
  }
  function tick(doc, t) {
    if (doc.status !== "playing" || !doc.state) return false;
    const G = games[doc.gameId];
    if (!G) return false;
    let changed = false;
    for (let guard = 0; guard < 80; guard++) {
      if (doc.status !== "playing") break;
      const pid = currentPid(G, doc);
      if (!pid) break;
      const m = doc.members.find((x) => x.pid === pid);
      if (!m) break;
      if (m.isBot) {
        if (!autoStep(doc, G, pid, t)) break;
        changed = true;
        continue;
      }
      const offline = m.left === true || t - (m.lastSeenAt || 0) > graceMs;
      const timedOut = t > doc.turnDeadline;
      if (!offline && !timedOut) break;
      if (!autoStep(doc, G, pid, t)) break;
      changed = true;
    }
    return changed;
  }
  async function mutate(code, fn) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const doc = await store.getRoom(code);
      if (!doc) return { response: deny("ROOM_NOT_FOUND"), doc: null };
      const draft = clone(doc);
      const t = now();
      const res = fn(draft, t);
      if (res.remove) {
        await store.deleteRoom(code);
        return { response: res.response, doc: null };
      }
      if (!res.save) return { response: res.response, doc: draft };
      draft.version = doc.version + 1;
      draft.updatedAt = t;
      const ok = await store.saveRoom(draft, doc.version);
      if (ok) return { response: res.response, doc: draft };
    }
    return { response: deny("BUSY"), doc: null };
  }
  async function leaveInternal(code, openid) {
    let removedSelf = false;
    const { response } = await mutate(code, (doc, t) => {
      const mi = doc.members.findIndex((m2) => !m2.isBot && m2.openid === openid);
      if (mi < 0) return { save: false, response: { ok: true } };
      removedSelf = true;
      const m = doc.members[mi];
      if (doc.status === "waiting") {
        doc.members.splice(mi, 1);
        doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid);
        const humans = doc.members.filter((x) => !x.isBot);
        if (humans.length === 0) return { save: false, response: { ok: true }, remove: true };
        if (m.host) {
          const nh = humans[0];
          nh.host = true;
          nh.ready = true;
          doc.hostOpenid = nh.openid;
        }
        renumber(doc.members);
        return { save: true, response: { ok: true } };
      }
      if (doc.status === "ended") {
        doc.members.splice(mi, 1);
        doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid);
        const humans = doc.members.filter((x) => !x.isBot);
        if (humans.length === 0) return { save: false, response: { ok: true }, remove: true };
        if (m.host) {
          const nh = humans[0];
          nh.host = true;
          doc.hostOpenid = nh.openid;
        }
        renumber(doc.members);
        return { save: true, response: { ok: true } };
      }
      m.left = true;
      m.lastSeenAt = 0;
      let dirty = true;
      if (doc.hostOpenid === openid) {
        const nh = doc.members.find((x) => !x.isBot && x.openid !== openid && !x.left);
        if (nh) {
          nh.host = true;
          doc.hostOpenid = nh.openid;
        }
      }
      if (tick(doc, t)) dirty = true;
      return { save: dirty, response: { ok: true } };
    });
    if (removedSelf) {
      const cur = await store.getUserRoom(openid);
      if (cur === code) await store.setUserRoom(openid, null);
    }
    return response;
  }
  async function doSync(code, openid) {
    const { response } = await mutate(code, (doc, t) => {
      const m = doc.members.find((x) => !x.isBot && x.openid === openid);
      if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
      const before = m.lastSeenAt || 0;
      m.lastSeenAt = t;
      let dirty = t - before > 3e3;
      if (m.left) {
        m.left = false;
        dirty = true;
      }
      const ticked = tick(doc, t);
      if (ticked) dirty = true;
      return { save: dirty, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
    });
    return response;
  }
  async function handle(action, openid, payload = {}, profile = {}) {
    if (!openid) return deny("NO_OPENID");
    const data = payload || {};
    const code0 = cleanCode(data.code);
    switch (action) {
      case "createRoom": {
        const gameId = String(data.gameId || "");
        const G = games[gameId];
        if (!G) return deny("UNKNOWN_GAME");
        const config = normalizeRoomConfig(G, data.config);
        const prev = await store.getUserRoom(openid);
        if (prev) await leaveInternal(prev, openid).catch(() => void 0);
        const nickname = sanitizeText(profile.nickname, 12) || "\u73A9\u5BB6";
        const avatar = normalizeAvatar(profile.avatar, "");
        for (let attempt = 0; attempt < 25; attempt++) {
          const code = genCode();
          if (!code || !/^\d{6}$/.test(code)) continue;
          const existing = await store.getRoom(code);
          if (existing) continue;
          const t = now();
          const doc = {
            _id: code,
            code,
            gameId,
            status: "waiting",
            hostOpenid: openid,
            config,
            seed: "",
            members: [
              {
                seat: 0,
                pid: "p1",
                openid,
                isBot: false,
                nickname,
                avatar,
                ready: true,
                host: true,
                lastSeenAt: t,
                joinedAt: t
              }
            ],
            memberOpenids: [openid],
            state: null,
            events: [],
            seq: 0,
            stateVersion: 0,
            startedAt: 0,
            endedAt: 0,
            turnStartedAt: 0,
            turnDeadline: 0,
            rankings: null,
            version: 0,
            createdAt: t,
            updatedAt: t
          };
          const ok = await store.createRoom(doc);
          if (!ok) continue;
          await store.setUserRoom(openid, code);
          const view = clone(doc);
          return { ok: true, room: buildPublicRoom(view, openid, t) };
        }
        return deny("CODE_EXHAUSTED");
      }
      case "joinRoom": {
        if (!code0) return deny("BAD_CODE");
        const prev = await store.getUserRoom(openid);
        const nickname = sanitizeText(profile.nickname, 12) || "\u73A9\u5BB6";
        const avatar = normalizeAvatar(profile.avatar, "");
        const { response } = await mutate(code0, (doc, t) => {
          const existing = doc.members.find((m) => !m.isBot && m.openid === openid);
          if (existing) {
            let dirty = false;
            if (existing.left) {
              existing.left = false;
              dirty = true;
            }
            existing.lastSeenAt = t;
            if (doc.status === "playing" && tick(doc, t)) dirty = true;
            if (doc.status === "playing" && dirty) dirty = true;
            return { save: dirty, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
          }
          if (doc.status === "ended") return { save: false, response: deny("ROOM_ENDED") };
          if (doc.status === "playing") return { save: false, response: deny("ROOM_STARTED") };
          const G = games[doc.gameId];
          if (!G) return { save: false, response: deny("UNKNOWN_GAME") };
          const maxPlayers = G.meta && G.meta.maxPlayers || 4;
          if (doc.members.length >= maxPlayers) return { save: false, response: deny("ROOM_FULL") };
          const seat = doc.members.length;
          doc.members.push({
            seat,
            pid: `p${seat + 1}`,
            openid,
            isBot: false,
            nickname,
            avatar,
            ready: false,
            host: false,
            lastSeenAt: t,
            joinedAt: t
          });
          renumber(doc.members);
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        if (response && response.ok) {
          if (prev && prev !== code0) await leaveInternal(prev, openid).catch(() => void 0);
          await store.setUserRoom(openid, code0);
        }
        return response;
      }
      case "leaveRoom": {
        if (!code0) return deny("BAD_CODE");
        return leaveInternal(code0, openid);
      }
      case "readyRoom": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (doc.status === "ended") return { save: false, response: deny("ROOM_ENDED") };
          if (doc.status !== "waiting") return { save: false, response: deny("ROOM_STARTED") };
          m.lastSeenAt = t;
          if (m.host) m.ready = true;
          else m.ready = data.ready === void 0 ? !m.ready : !!data.ready;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "updateRoomConfig": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (!m.host) return { save: false, response: deny("NOT_HOST") };
          if (doc.status !== "waiting") return { save: false, response: deny(doc.status === "ended" ? "ROOM_ENDED" : "ROOM_STARTED") };
          const G = games[doc.gameId];
          doc.config = normalizeRoomConfig(G, data.config, doc.config);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "addBot": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (!m.host) return { save: false, response: deny("NOT_HOST") };
          if (doc.status !== "waiting") return { save: false, response: deny(doc.status === "ended" ? "ROOM_ENDED" : "ROOM_STARTED") };
          const G = games[doc.gameId];
          const maxPlayers = G && G.meta && G.meta.maxPlayers || 4;
          if (doc.members.length >= maxPlayers) return { save: false, response: deny("ROOM_FULL") };
          const botCount = doc.members.filter((x) => x.isBot).length;
          const seat = doc.members.length;
          const name = sanitizeText(data.name, 12) || `\u673A\u5668\u4EBA${botCount + 1}`;
          const avatar = normalizeAvatar(data.avatar, AVATAR_CHOICES[Math.floor(random() * AVATAR_CHOICES.length)]);
          doc.members.push({
            seat,
            pid: `p${seat + 1}`,
            openid: null,
            isBot: true,
            nickname: name,
            avatar,
            ready: true,
            host: false,
            lastSeenAt: 0,
            joinedAt: t
          });
          renumber(doc.members);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "removeBot": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (!m.host) return { save: false, response: deny("NOT_HOST") };
          if (doc.status !== "waiting") return { save: false, response: deny(doc.status === "ended" ? "ROOM_ENDED" : "ROOM_STARTED") };
          const pid = String(data.pid || "");
          const mi = doc.members.findIndex((x) => x.isBot && x.pid === pid);
          if (mi < 0) return { save: false, response: deny("BOT_NOT_FOUND") };
          doc.members.splice(mi, 1);
          renumber(doc.members);
          m.lastSeenAt = t;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "startRoom": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (!m.host) return { save: false, response: deny("NOT_HOST") };
          if (doc.status === "ended") return { save: false, response: deny("ROOM_ENDED") };
          if (doc.status !== "waiting") return { save: false, response: deny("ROOM_STARTED") };
          const G = games[doc.gameId];
          if (!G) return { save: false, response: deny("UNKNOWN_GAME") };
          const meta2 = G.meta || {};
          const minP = typeof meta2.minPlayers === "number" ? meta2.minPlayers : 2;
          const maxP = typeof meta2.maxPlayers === "number" ? meta2.maxPlayers : 4;
          if (doc.members.length < minP) return { save: false, response: deny("NEED_MORE_PLAYERS") };
          if (doc.members.length > maxP) return { save: false, response: deny("ROOM_FULL") };
          if (!doc.members.every((x) => x.isBot || x.host || x.ready)) return { save: false, response: deny("NOT_ALL_READY") };
          renumber(doc.members);
          for (const x of doc.members) x.lastSeenAt = t;
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid);
          doc.seed = genSeed();
          const players = doc.members.map((x) => ({ id: x.pid, nickname: x.nickname, seat: x.seat }));
          doc.state = G.setup({ players, config: { ...doc.config }, rngSeed: doc.seed });
          doc.events = [];
          doc.seq = 0;
          doc.stateVersion += 1;
          doc.startedAt = t;
          doc.endedAt = 0;
          doc.rankings = null;
          doc.status = "playing";
          doc.turnStartedAt = t;
          doc.turnDeadline = t + timeoutMs(doc);
          tick(doc, t);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "move": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          const before = m.lastSeenAt || 0;
          m.lastSeenAt = t;
          if (m.left) m.left = false;
          let dirty = t - before > 3e3;
          if (doc.status === "ended") return { save: dirty, response: deny("GAME_OVER", { room: buildPublicRoom(doc, openid, t) }) };
          if (doc.status !== "playing") return { save: dirty, response: deny("ROOM_NOT_STARTED", { room: buildPublicRoom(doc, openid, t) }) };
          const G = games[doc.gameId];
          if (!G) return { save: dirty, response: deny("UNKNOWN_GAME") };
          let pid = currentPid(G, doc);
          if (pid !== m.pid) {
            if (tick(doc, t)) dirty = true;
            pid = currentPid(G, doc);
            if (doc.status !== "playing") {
              return { save: dirty, response: { ok: false, error: "GAME_OVER", room: buildPublicRoom(doc, openid, t) } };
            }
            if (pid !== m.pid) {
              return { save: dirty, response: deny("NOT_YOUR_TURN", { room: buildPublicRoom(doc, openid, t) }) };
            }
          }
          const action2 = data && data.gameAction !== void 0 ? data.gameAction : data && typeof data.action === "object" ? data.action : null;
          if (!action2 || typeof action2 !== "object") return { save: dirty, response: deny("INVALID_ACTION", { room: buildPublicRoom(doc, openid, t) }) };
          let res = null;
          try {
            res = G.applyAction(doc.state, m.pid, action2);
          } catch {
            res = null;
          }
          if (!res || !res.valid || !res.nextState) {
            const errCode = res && res.errorCode || "INVALID_ACTION";
            return { save: dirty, response: deny(errCode, { room: buildPublicRoom(doc, openid, t) }) };
          }
          recordResult(doc, G, res, t);
          if (doc.status === "playing") {
            doc.turnStartedAt = t;
            doc.turnDeadline = t + timeoutMs(doc);
          }
          tick(doc, t);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      case "sync": {
        if (!code0) return deny("BAD_CODE");
        return doSync(code0, openid);
      }
      case "myRoom": {
        const code = await store.getUserRoom(openid);
        if (!code) return { ok: true, room: null };
        const r = await doSync(code, openid);
        if (r && r.ok) return { ok: true, room: r.room };
        await store.setUserRoom(openid, null);
        return { ok: true, room: null };
      }
      case "rematch": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (!m.host) return { save: false, response: deny("NOT_HOST") };
          if (doc.status !== "ended") return { save: false, response: deny(doc.status === "playing" ? "ROOM_STARTED" : "ROOM_NOT_ENDED") };
          doc.members = doc.members.filter((x) => x.isBot || !x.left);
          renumber(doc.members);
          const host = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!host) return { save: false, response: deny("NOT_IN_ROOM") };
          for (const x of doc.members) {
            if (x.isBot) x.ready = true;
            else if (x.seat === host.seat) x.ready = true;
            else x.ready = false;
            if (!x.isBot) x.lastSeenAt = t;
          }
          doc.memberOpenids = doc.members.filter((x) => !x.isBot && x.openid).map((x) => x.openid);
          doc.hostOpenid = host.openid;
          doc.status = "waiting";
          doc.state = null;
          doc.events = [];
          doc.seq = 0;
          doc.stateVersion += 1;
          doc.seed = "";
          doc.startedAt = 0;
          doc.endedAt = 0;
          doc.turnStartedAt = 0;
          doc.turnDeadline = 0;
          doc.rankings = null;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
      }
      default:
        return deny("UNKNOWN_ACTION");
    }
  }
  return { handle };
}
function createMemoryStore(initial) {
  const rooms = clone(initial && initial.rooms || {});
  const userRooms = { ...initial && initial.userRooms || {} };
  return {
    async getRoom(code) {
      const d = rooms[code];
      return d ? clone(d) : null;
    },
    async createRoom(doc) {
      if (rooms[doc.code]) return false;
      rooms[doc.code] = clone(doc);
      return true;
    },
    async saveRoom(doc, expectedVersion) {
      const cur = rooms[doc.code];
      if (!cur || cur.version !== expectedVersion) return false;
      const next = clone(doc);
      next.version = expectedVersion + 1;
      rooms[doc.code] = next;
      return true;
    },
    async deleteRoom(code) {
      delete rooms[code];
    },
    async getUserRoom(openid) {
      return userRooms[openid] || null;
    },
    async setUserRoom(openid, code) {
      if (code) userRooms[openid] = code;
      else delete userRooms[openid];
    },
    dump() {
      return { rooms: clone(rooms), userRooms: { ...userRooms } };
    }
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  OFFLINE_GRACE_MS,
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig
});
