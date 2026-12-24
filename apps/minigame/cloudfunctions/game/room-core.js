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

// ../../packages/games/gizmos-core/src/cards.ts
var GEM_COLORS = ["red", "yellow", "blue", "black"];
var RED = "red";
var YELLOW = "yellow";
var BLUE = "blue";
var BLACK = "black";
function g(num, level, type, costColor, costAmount, points, trigger, effect) {
  return {
    id: `c${num}`,
    level,
    type,
    cost: { color: costColor, amount: costAmount },
    points,
    trigger,
    effect
  };
}
var LEVEL1 = [
  g(101, 1, "converter", BLACK, 1, 1, { action: "onBuild" }, { kind: "convert", from: YELLOW, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(102, 1, "converter", BLUE, 1, 1, { action: "onBuild" }, { kind: "convert", from: RED, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(103, 1, "converter", RED, 1, 1, { action: "onBuild" }, { kind: "convert", from: BLACK, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(104, 1, "converter", YELLOW, 1, 1, { action: "onBuild" }, { kind: "convert", from: BLUE, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(105, 1, "converter", BLACK, 1, 1, { action: "onBuild" }, { kind: "convert", from: RED, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(106, 1, "converter", BLUE, 1, 1, { action: "onBuild" }, { kind: "convert", from: YELLOW, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(107, 1, "converter", RED, 1, 1, { action: "onBuild" }, { kind: "convert", from: BLUE, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(108, 1, "converter", YELLOW, 1, 1, { action: "onBuild" }, { kind: "convert", from: BLACK, to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(109, 1, "pick", BLACK, 1, 1, { action: "pick", condition: { kind: "color", color: BLUE } }, { kind: "randomGem", amount: 1 }),
  g(110, 1, "pick", BLUE, 1, 1, { action: "pick", condition: { kind: "color", color: RED } }, { kind: "randomGem", amount: 1 }),
  g(111, 1, "pick", RED, 1, 1, { action: "pick", condition: { kind: "color", color: YELLOW } }, { kind: "randomGem", amount: 1 }),
  g(112, 1, "pick", YELLOW, 1, 1, { action: "pick", condition: { kind: "color", color: BLACK } }, { kind: "randomGem", amount: 1 }),
  g(113, 1, "pick", BLACK, 1, 1, { action: "pick", condition: { kind: "color", color: YELLOW } }, { kind: "randomGem", amount: 1 }),
  g(114, 1, "pick", BLUE, 1, 1, { action: "pick", condition: { kind: "color", color: BLACK } }, { kind: "randomGem", amount: 1 }),
  g(115, 1, "pick", RED, 1, 1, { action: "pick", condition: { kind: "color", color: BLUE } }, { kind: "randomGem", amount: 1 }),
  g(116, 1, "pick", YELLOW, 1, 1, { action: "pick", condition: { kind: "color", color: RED } }, { kind: "randomGem", amount: 1 }),
  g(117, 1, "file", BLACK, 1, 1, { action: "file" }, { kind: "extraAction", action: "pick", times: 1 }),
  g(118, 1, "file", BLUE, 1, 1, { action: "file" }, { kind: "extraAction", action: "pick", times: 1 }),
  g(119, 1, "file", RED, 1, 1, { action: "file" }, { kind: "extraAction", action: "pick", times: 1 }),
  g(120, 1, "file", YELLOW, 1, 1, { action: "file" }, { kind: "extraAction", action: "pick", times: 1 }),
  g(121, 1, "upgrade", BLACK, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "research", amount: 1 }] }),
  g(122, 1, "upgrade", BLUE, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "research", amount: 1 }] }),
  g(123, 1, "upgrade", RED, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "research", amount: 1 }] }),
  g(124, 1, "upgrade", YELLOW, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "research", amount: 1 }] }),
  g(125, 1, "upgrade", BLACK, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "storage", amount: 1 }] }),
  g(126, 1, "upgrade", BLUE, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "storage", amount: 1 }] }),
  g(127, 1, "upgrade", RED, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "storage", amount: 1 }] }),
  g(128, 1, "upgrade", YELLOW, 1, 1, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 1 }, { stat: "storage", amount: 1 }] }),
  g(129, 1, "build", BLACK, 1, 1, { action: "build", condition: { kind: "color", color: BLUE } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(130, 1, "build", BLUE, 1, 1, { action: "build", condition: { kind: "color", color: YELLOW } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(131, 1, "build", RED, 1, 1, { action: "build", condition: { kind: "color", color: BLACK } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(132, 1, "build", YELLOW, 1, 1, { action: "build", condition: { kind: "color", color: RED } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(133, 1, "build", BLACK, 1, 1, { action: "build", condition: { kind: "color", color: RED } }, { kind: "points", amount: 1 }),
  g(134, 1, "build", BLUE, 1, 1, { action: "build", condition: { kind: "color", color: BLACK } }, { kind: "points", amount: 1 }),
  g(135, 1, "build", RED, 1, 1, { action: "build", condition: { kind: "color", color: YELLOW } }, { kind: "points", amount: 1 }),
  g(136, 1, "build", YELLOW, 1, 1, { action: "build", condition: { kind: "color", color: BLUE } }, { kind: "points", amount: 1 })
];
var LEVEL2 = [
  g(201, 2, "upgrade", BLACK, 3, 3, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 2 }, { stat: "storage", amount: 1 }, { stat: "research", amount: 2 }] }),
  g(202, 2, "upgrade", BLUE, 3, 3, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 2 }, { stat: "storage", amount: 1 }, { stat: "research", amount: 2 }] }),
  g(203, 2, "upgrade", RED, 3, 3, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 2 }, { stat: "storage", amount: 1 }, { stat: "research", amount: 2 }] }),
  g(204, 2, "upgrade", YELLOW, 3, 3, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 2 }, { stat: "storage", amount: 1 }, { stat: "research", amount: 2 }] }),
  g(205, 2, "build", BLACK, 3, 3, { action: "build", condition: { kind: "fromArchive" } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(206, 2, "build", BLUE, 3, 3, { action: "build", condition: { kind: "fromArchive" } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(207, 2, "build", RED, 3, 3, { action: "build", condition: { kind: "fromArchive" } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(208, 2, "build", YELLOW, 3, 3, { action: "build", condition: { kind: "fromArchive" } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(209, 2, "pick", BLACK, 2, 2, { action: "pick", condition: { kind: "anyOf", colors: [YELLOW, RED] } }, { kind: "randomGem", amount: 1 }),
  g(210, 2, "pick", BLUE, 2, 2, { action: "pick", condition: { kind: "anyOf", colors: [YELLOW, BLACK] } }, { kind: "randomGem", amount: 1 }),
  g(211, 2, "pick", RED, 2, 2, { action: "pick", condition: { kind: "anyOf", colors: [BLUE, BLACK] } }, { kind: "randomGem", amount: 1 }),
  g(212, 2, "pick", YELLOW, 2, 2, { action: "pick", condition: { kind: "anyOf", colors: [RED, BLUE] } }, { kind: "randomGem", amount: 1 }),
  g(213, 2, "converter", BLACK, 2, 2, { action: "onBuild" }, { kind: "convert", from: BLUE, to: "any", consume: 1, produce: 1, maxUses: 2 }),
  g(214, 2, "converter", BLUE, 2, 2, { action: "onBuild" }, { kind: "convert", from: BLACK, to: "any", consume: 1, produce: 1, maxUses: 2 }),
  g(215, 2, "converter", RED, 2, 2, { action: "onBuild" }, { kind: "convert", from: YELLOW, to: "any", consume: 1, produce: 1, maxUses: 2 }),
  g(216, 2, "converter", YELLOW, 2, 2, { action: "onBuild" }, { kind: "convert", from: RED, to: "any", consume: 1, produce: 1, maxUses: 2 }),
  g(217, 2, "converter", BLACK, 3, 3, { action: "onBuild" }, { kind: "convert", from: YELLOW, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(218, 2, "converter", BLUE, 3, 3, { action: "onBuild" }, { kind: "convert", from: RED, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(219, 2, "converter", RED, 3, 3, { action: "onBuild" }, { kind: "convert", from: BLUE, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(220, 2, "converter", YELLOW, 3, 3, { action: "onBuild" }, { kind: "convert", from: BLACK, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(221, 2, "converter", BLACK, 3, 3, { action: "onBuild" }, { kind: "convert", from: RED, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(222, 2, "converter", BLUE, 3, 3, { action: "onBuild" }, { kind: "convert", from: YELLOW, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(223, 2, "converter", RED, 3, 3, { action: "onBuild" }, { kind: "convert", from: BLACK, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(224, 2, "converter", YELLOW, 3, 3, { action: "onBuild" }, { kind: "convert", from: BLUE, to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(225, 2, "build", BLACK, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [RED, BLUE] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(226, 2, "build", BLUE, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, BLACK] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(227, 2, "build", RED, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [BLUE, YELLOW] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(228, 2, "build", YELLOW, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [BLACK, RED] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(229, 2, "build", BLACK, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, RED] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(230, 2, "build", BLUE, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, RED] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(231, 2, "build", RED, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [BLUE, BLACK] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(232, 2, "build", YELLOW, 2, 2, { action: "build", condition: { kind: "anyOf", colors: [BLUE, BLACK] } }, { kind: "extraAction", action: "pick", times: 1 }),
  g(233, 2, "build", BLACK, 3, 3, { action: "build", condition: { kind: "anyOf", colors: [BLUE, YELLOW] } }, { kind: "points", amount: 1 }),
  g(234, 2, "build", BLUE, 3, 3, { action: "build", condition: { kind: "anyOf", colors: [BLACK, RED] } }, { kind: "points", amount: 1 }),
  g(235, 2, "build", RED, 3, 3, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, BLACK] } }, { kind: "points", amount: 1 }),
  g(236, 2, "build", YELLOW, 3, 3, { action: "build", condition: { kind: "anyOf", colors: [RED, BLUE] } }, { kind: "points", amount: 1 })
];
var LEVEL3 = [
  g(301, 3, "upgrade", BLACK, 4, 4, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 4 }] }),
  g(302, 3, "upgrade", BLUE, 4, 4, { action: "onBuild" }, { kind: "upgrades", list: [{ stat: "gemLimit", amount: 4 }] }),
  g(303, 3, "converter", RED, 4, 4, { action: "onBuild" }, { kind: "convert", from: "any", to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(304, 3, "converter", YELLOW, 4, 4, { action: "onBuild" }, { kind: "convert", from: "any", to: "any", consume: 1, produce: 1, maxUses: 1 }),
  g(305, 3, "converter", BLACK, 5, 5, { action: "onBuild" }, { kind: "convert", from: [BLUE, YELLOW], to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(306, 3, "converter", BLUE, 5, 5, { action: "onBuild" }, { kind: "convert", from: [BLACK, RED], to: "same", consume: 1, produce: 2, maxUses: 1 }),
  g(307, 3, "build", RED, 5, 5, { action: "build", condition: { kind: "fromArchive" } }, { kind: "points", amount: 2 }),
  g(308, 3, "build", YELLOW, 5, 5, { action: "build", condition: { kind: "fromArchive" } }, { kind: "points", amount: 2 }),
  g(309, 3, "file", BLACK, 4, 4, { action: "file" }, { kind: "points", amount: 1 }),
  g(310, 3, "file", RED, 4, 4, { action: "file" }, { kind: "points", amount: 1 }),
  g(311, 3, "file", BLUE, 4, 4, { action: "file" }, { kind: "randomGem", amount: 3 }),
  g(312, 3, "file", YELLOW, 4, 4, { action: "file" }, { kind: "randomGem", amount: 3 }),
  g(313, 3, "build", BLACK, 6, 6, { action: "build", condition: { kind: "level", level: 2 } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(314, 3, "build", RED, 6, 6, { action: "build", condition: { kind: "level", level: 2 } }, { kind: "extraAction", action: "pick", times: 2 }),
  g(315, 3, "upgrade", BLUE, 5, 5, { action: "onBuild" }, { kind: "discount", scope: "level2", amount: 1 }),
  g(316, 3, "upgrade", YELLOW, 5, 5, { action: "onBuild" }, { kind: "discount", scope: "level2", amount: 1 }),
  g(317, 3, "build", BLACK, 5, 5, { action: "build", condition: { kind: "anyOf", colors: [RED, BLUE] } }, { kind: "points", amount: 2 }),
  g(318, 3, "build", RED, 5, 5, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, BLACK] } }, { kind: "points", amount: 2 }),
  g(319, 3, "build", BLUE, 6, 6, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, RED] } }, { kind: "freeBuild" }),
  g(320, 3, "build", YELLOW, 6, 6, { action: "build", condition: { kind: "anyOf", colors: [BLUE, BLACK] } }, { kind: "freeBuild" }),
  g(321, 3, "upgrade", BLACK, 4, 8, { action: "onBuild" }, { kind: "forbid", action: "research" }),
  g(322, 3, "upgrade", YELLOW, 4, 8, { action: "onBuild" }, { kind: "forbid", action: "research" }),
  g(323, 3, "upgrade", BLUE, 4, 7, { action: "onBuild" }, { kind: "forbid", action: "file" }),
  g(324, 3, "upgrade", RED, 4, 7, { action: "onBuild" }, { kind: "forbid", action: "file" }),
  g(325, 3, "build", BLACK, 5, 5, { action: "build", condition: { kind: "anyOf", colors: [BLUE, YELLOW] } }, { kind: "extraAction", action: "file", times: 1 }),
  g(326, 3, "build", YELLOW, 5, 5, { action: "build", condition: { kind: "anyOf", colors: [BLACK, RED] } }, { kind: "extraAction", action: "file", times: 1 }),
  g(327, 3, "upgrade", BLUE, 5, 5, { action: "onBuild" }, { kind: "discount", scope: "archive", amount: 1 }),
  g(328, 3, "upgrade", RED, 5, 5, { action: "onBuild" }, { kind: "discount", scope: "archive", amount: 1 }),
  g(329, 3, "upgrade", BLACK, 6, 6, { action: "onBuild" }, { kind: "discount", scope: "research", amount: 1 }),
  g(330, 3, "upgrade", YELLOW, 6, 6, { action: "onBuild" }, { kind: "discount", scope: "research", amount: 1 }),
  g(331, 3, "build", BLUE, 7, 7, { action: "build", condition: { kind: "anyOf", colors: [YELLOW, RED] } }, { kind: "extraAction", action: "research", times: 1 }),
  g(332, 3, "build", RED, 7, 7, { action: "build", condition: { kind: "anyOf", colors: [BLUE, BLACK] } }, { kind: "extraAction", action: "research", times: 1 }),
  g(333, 3, "upgrade", "any", 7, 0, { action: "onBuild" }, { kind: "scorePerGem" }),
  g(334, 3, "upgrade", "any", 7, 0, { action: "onBuild" }, { kind: "scorePerGem" }),
  g(335, 3, "upgrade", "any", 7, 0, { action: "onBuild" }, { kind: "scorePerToken" }),
  g(336, 3, "upgrade", "any", 7, 0, { action: "onBuild" }, { kind: "scorePerToken" })
];
var CARD_POOL = {
  1: LEVEL1,
  2: LEVEL2,
  3: LEVEL3
};
var LEVEL3_KEEP = 16;
var STARTING_CARD = {
  id: "start",
  level: 1,
  type: "file",
  cost: { color: "any", amount: 0 },
  points: 0,
  trigger: { action: "file" },
  effect: { kind: "randomGem", amount: 1 }
};
var ALL_CARD_IDS = [...LEVEL1, ...LEVEL2, ...LEVEL3].map((x) => x.id);

// ../../packages/games/gizmos-core/src/rules.ts
function emptyGems() {
  return { red: 0, yellow: 0, blue: 0, black: 0 };
}
function gemTotal(p) {
  return GEM_COLORS.reduce((s, c) => s + p.gems[c], 0);
}
function basePoints(p) {
  return p.cards.reduce((s, c) => s + c.points, 0) + p.bonusPoints;
}
function totalPoints(p) {
  let score = basePoints(p);
  for (const c of p.cards) {
    if (c.effect.kind === "scorePerGem") score += gemTotal(p);
    if (c.effect.kind === "scorePerToken") score += p.tokens;
  }
  return score;
}
function nextRandom(G) {
  G.rngState = G.rngState + 1831565813 | 0;
  let t = G.rngState;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function nextInt(G, max) {
  return Math.floor(nextRandom(G) * max);
}
function nextPick(G, arr) {
  return arr[Math.min(arr.length - 1, nextInt(G, arr.length))];
}
function effectiveCost(p, card, fromArchive, fromResearch) {
  let cost = card.cost.amount;
  for (const c of p.cards) {
    if (c.effect.kind !== "discount") continue;
    if (c.effect.scope === "level2" && card.level === 2) cost -= c.effect.amount;
    if (c.effect.scope === "archive" && fromArchive) cost -= c.effect.amount;
    if (c.effect.scope === "research" && fromResearch) cost -= c.effect.amount;
  }
  return Math.max(0, cost);
}
var MAX_PAY_OPTIONS = 48;
var MAX_PAY_STATES = 3e4;
function payOptions(G, p, card, fromArchive = false, fromResearch = false) {
  const cost = effectiveCost(p, card, fromArchive, fromResearch);
  const generic = card.cost.color === "any";
  const target = card.cost.color;
  const out = [];
  if (cost <= 0) return [{ spend: {}, converters: [] }];
  const convs = p.cards.filter(
    (c) => c.effect.kind === "convert" && !G.triggered.includes(c.id)
  );
  const convEffects = convs.map((c) => c.effect);
  const usefulAfter = [];
  for (let i = 0; i <= convs.length; i++) {
    const s = /* @__PURE__ */ new Set();
    if (target !== "any") s.add(target);
    for (let j = i; j < convs.length; j++) {
      const e = convEffects[j];
      if (e.kind !== "convert") continue;
      if (e.from === "any") for (const c of GEM_COLORS) s.add(c);
      else if (Array.isArray(e.from)) for (const c of e.from) s.add(c);
      else s.add(e.from);
    }
    usefulAfter.push([...s]);
  }
  const seen = /* @__PURE__ */ new Set();
  const emit = (spent, uses) => {
    if (out.length >= MAX_PAY_OPTIONS) return;
    const spend = {};
    let key = "";
    for (let i = 0; i < 4; i++) {
      const n = spent[i];
      if (n > p.gems[GEM_COLORS[i]]) return;
      if (n > 0) {
        spend[GEM_COLORS[i]] = n;
        key += `${GEM_COLORS[i]}${n},`;
      }
    }
    const uk = [...uses].sort().join(",");
    key += "|" + uk;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ spend, converters: [...uses] });
  };
  const visited = /* @__PURE__ */ new Set();
  let states = 0;
  const dfs = (idx, avail, power2, spent, uses) => {
    if (out.length >= MAX_PAY_OPTIONS || states > MAX_PAY_STATES) return;
    if (idx === convs.length) {
      if (generic) {
        const total = power2[0] + power2[1] + power2[2] + power2[3];
        if (total > cost) return;
        let need2 = cost - total;
        const spent22 = spent.slice();
        const avail2 = avail.slice();
        while (need2 > 0) {
          let best = -1;
          for (let c = 0; c < 4; c++) if (avail2[c] > 0 && (best < 0 || avail2[c] > avail2[best])) best = c;
          if (best < 0) return;
          avail2[best] -= 1;
          spent22[best] += 1;
          need2 -= 1;
        }
        emit(spent22, uses);
        return;
      }
      const t = GEM_COLORS.indexOf(target);
      for (let c = 0; c < 4; c++) if (c !== t && power2[c] > 0) return;
      if (power2[t] > cost) return;
      const need = cost - power2[t];
      if (avail[t] < need) return;
      const spent2 = spent.slice();
      spent2[t] += need;
      emit(spent2, uses);
      return;
    }
    const key = `${idx}|${avail.join("")}|${power2.join("")}`;
    if (visited.has(key)) return;
    visited.add(key);
    states += 1;
    const e = convEffects[idx];
    const id = convs[idx].id;
    dfs(idx + 1, avail, power2, spent, uses);
    if (e.kind !== "convert") return;
    let sources;
    if (e.from === "any") sources = GEM_COLORS;
    else if (Array.isArray(e.from)) sources = e.from;
    else sources = [e.from];
    let maxUses = Math.max(1, e.maxUses);
    let fuel = 0;
    for (const sc of sources) {
      const si = GEM_COLORS.indexOf(sc);
      fuel += avail[si] + power2[si];
    }
    maxUses = Math.min(maxUses, fuel, cost);
    const applyMore = (used, av, pw, sp, us) => {
      if (used >= maxUses) return;
      for (const sc of sources) {
        const si = GEM_COLORS.indexOf(sc);
        if (av[si] + pw[si] <= 0) continue;
        const targets = e.to === "same" ? [sc] : usefulAfter[idx + 1];
        for (const tc of targets) {
          const ti = GEM_COLORS.indexOf(tc);
          const av2 = av.slice();
          const pw2 = pw.slice();
          const sp2 = sp.slice();
          if (pw2[si] > 0) pw2[si] -= 1;
          else {
            av2[si] -= 1;
            sp2[si] += 1;
          }
          pw2[ti] += e.produce;
          if (pw2[ti] > cost) continue;
          let total = 0;
          for (let c = 0; c < 4; c++) total += pw2[c];
          if (total > cost + 4) continue;
          const us2 = [...us, id];
          dfs(idx + 1, av2, pw2, sp2, us2);
          applyMore(used + 1, av2, pw2, sp2, us2);
        }
      }
    };
    applyMore(0, avail, power2, spent, uses);
  };
  dfs(0, [p.gems.red, p.gems.yellow, p.gems.blue, p.gems.black], [0, 0, 0, 0], [0, 0, 0, 0], []);
  return out;
}
function matchesTrigger(t, ev) {
  if (t.action !== ev.action) return false;
  const c = t.condition;
  if (!c) return true;
  switch (c.kind) {
    case "color":
      return ev.color === c.color || ev.generic === true;
    case "anyOf":
      return !!ev.color && c.colors.includes(ev.color) || ev.generic === true;
    case "level":
      return ev.level === c.level;
    case "fromArchive":
      return ev.fromArchive === true;
    default:
      return false;
  }
}
function findInDisplay(G, cardId) {
  for (const level of [1, 2, 3]) {
    const found = G.display[level].find((c) => c.id === cardId);
    if (found) return found;
  }
  return null;
}
function removeFromDisplay(G, cardId) {
  for (const level of [1, 2, 3]) {
    const idx = G.display[level].findIndex((c) => c.id === cardId);
    if (idx >= 0) {
      G.display[level].splice(idx, 1);
      return;
    }
  }
}
function currentPlayer2(G) {
  return G.players[G.current];
}

// ../../packages/games/gizmos-core/src/ai.ts
function effectValue(p, e) {
  if (!e) return 0;
  switch (e.kind) {
    case "randomGem": {
      const room = p.upgrades.gemLimit - gemTotal(p);
      return Math.min(e.amount, Math.max(0, room)) * 1.1;
    }
    case "points":
      return e.amount * 1.6;
    case "upgrades": {
      let v = 0;
      for (const u of e.list) {
        if (u.stat === "gemLimit") v += u.amount * 0.5;
        else if (u.stat === "research") v += u.amount * 1.4;
        else v += u.amount * 1;
      }
      return v;
    }
    case "extraAction":
      return e.times * 1.6;
    case "freeBuild":
      return 1.6;
    case "discount":
      return 1.1;
    case "convert":
      return 1.2;
    case "scorePerGem":
      return 1.3 + gemTotal(p) * 0.12;
    case "scorePerToken":
      return 0.9 + p.tokens * 0.12;
    case "forbid":
      return -3.5;
    default:
      return 0;
  }
}
function cardValue(_G, p, card) {
  let v = card.points * 1.7;
  if (card.trigger.action === "onBuild") {
    v += effectValue(p, card.effect);
  } else {
    const remaining = Math.max(1, 18 - p.cards.length);
    v += effectValue(p, card.effect) * Math.min(remaining, 9) * 0.5;
  }
  return v;
}
function costOf(card) {
  return card.cost.amount;
}
function canPay(G, p, card) {
  return payOptions(G, p, card).length > 0;
}
function deficit(p, card) {
  if (card.cost.color === "any") return Math.max(0, card.cost.amount - gemTotal(p));
  return Math.max(0, card.cost.amount - p.gems[card.cost.color]);
}
function allDisplay(G) {
  return [1, 2, 3].flatMap((lv) => G.display[lv]);
}
function opponentsOf(G) {
  return G.players.filter((_, i) => i !== G.current);
}
function gemValue(G, p, color) {
  let best = 0.45;
  for (const card of allDisplay(G)) {
    if (card.cost.color !== color && card.cost.color !== "any") continue;
    if (canPay(G, p, card)) continue;
    const d = deficit(p, card);
    if (d === 1) best = Math.max(best, cardValue(G, p, card) * 0.6);
    else if (d === 2) best = Math.max(best, cardValue(G, p, card) * 0.3);
  }
  const room = p.upgrades.gemLimit - gemTotal(p);
  if (room <= 0) return 0;
  if (room === 1) best *= 0.35;
  else if (room === 2) best *= 0.7;
  return best;
}
function denialValue(G, card) {
  let v = 0;
  for (const opp of opponentsOf(G)) {
    if (!canPay(G, opp, card)) continue;
    v = Math.max(v, cardValue(G, opp, card) * 0.45);
  }
  return v;
}
function researchValue(G, p, level, hard) {
  const deckSize = G.decks[level].length;
  if (deckSize === 0) return -10;
  const n = Math.min(p.upgrades.research, deckSize);
  const shown = G.display[level];
  if (shown.length > 0) {
    const affordable = shown.filter((c) => canPay(G, p, c)).length;
    if (affordable === 0) return 0.15;
    if (affordable <= 1 && p.cards.length < 3) return 0.5;
  }
  return 0.7 + Math.min(n, 6) * 0.3 + (hard ? 0.4 : 0);
}
function synergyValue(p, card) {
  const action = card.trigger.action;
  if (action === "onBuild") return 0;
  const counts = { pick: 0, build: 0, file: 0, research: 0 };
  for (const c of p.cards) {
    if (c.trigger.action !== "onBuild") counts[c.trigger.action] += 1;
  }
  const min = Math.min(...Object.values(counts));
  return counts[action] === min ? 1.8 : 0;
}
function buildCandidates(G, p, opts) {
  const out = [];
  for (const card of allDisplay(G)) {
    const options = payOptions(G, p, card);
    if (!options.length) continue;
    let score = cardValue(G, p, card) - costOf(card) * 0.12;
    if (p.cards.length < 4) score += 0.9;
    if (opts.synergy) score += synergyValue(p, card);
    if (opts.denial) score += Math.min(denialValue(G, card), cardValue(G, p, card) * 0.5);
    let bestIdx = 0;
    let bestLeft = -1;
    options.forEach((o, i) => {
      const left = GEM_COLORS.reduce((s, c) => s + p.gems[c] - (o.spend[c] ?? 0), 0);
      if (left > bestLeft) {
        bestLeft = left;
        bestIdx = i;
      }
    });
    out.push({ action: { type: "BUILD_CARD", cardId: card.id, optionIndex: bestIdx }, score, kind: "build" });
  }
  return out;
}
function pickCandidates(G, p) {
  if (gemTotal(p) >= p.upgrades.gemLimit) return [];
  return G.gemPool.map((color, i) => ({
    action: { type: "PICK_GEM", index: i },
    score: gemValue(G, p, color),
    kind: "pick"
  }));
}
function fileCandidates(G, p) {
  if (p.forbidden.includes("file")) return [];
  if (p.filed.length >= p.upgrades.storage) return [];
  return allDisplay(G).map((card) => ({
    action: { type: "FILE_CARD", cardId: card.id },
    score: cardValue(G, p, card) * 0.62 - costOf(card) * 0.05,
    kind: "file"
  }));
}
function researchCandidates(G, p, hard) {
  if (p.forbidden.includes("research")) return [];
  return [1, 2, 3].filter((level) => G.decks[level].length > 0).map((level) => ({
    action: { type: "START_RESEARCH", level },
    score: researchValue(G, p, level, hard),
    kind: "research"
  }));
}
function chooseResearch(G, p, hard) {
  let best = null;
  for (const card of G.researchPool) {
    const options = payOptions(G, p, card, false, true);
    if (!options.length) continue;
    const score = cardValue(G, p, card) + (hard ? denialValue(G, card) : 0);
    if (!best || score > best.score) best = { card, score };
  }
  if (best) return { type: "RESOLVE_RESEARCH", cardId: best.card.id, mode: "build", optionIndex: 0 };
  if (!p.forbidden.includes("file") && p.filed.length < p.upgrades.storage && G.researchPool.length > 0) {
    const top = [...G.researchPool].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return { type: "RESOLVE_RESEARCH", cardId: top.id, mode: "file" };
  }
  return { type: "CANCEL_RESEARCH" };
}
function stateNoise(state, tag) {
  let h = 2166136261;
  const s = `${state.turn}|${state.current}|${state.players[state.current].cards.length}|${state.gemPool.join("")}|${tag}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
function scoreAll(G, p, params) {
  if (params.naive) {
    const out = [];
    for (const card of allDisplay(G)) {
      if (!canPay(G, p, card)) continue;
      out.push({
        action: { type: "BUILD_CARD", cardId: card.id, optionIndex: 0 },
        score: card.points * 2 + card.level * 0.5,
        kind: "build"
      });
    }
    if (gemTotal(p) < p.upgrades.gemLimit) {
      for (let i = 0; i < G.gemPool.length; i++) {
        out.push({ action: { type: "PICK_GEM", index: i }, score: 0.4, kind: "pick" });
      }
    }
    if (!out.length) out.push({ action: { type: "PASS" }, score: -1, kind: "pass" });
    return out;
  }
  const cands = [
    ...buildCandidates(G, p, { denial: params.denial, synergy: !!params.synergy }),
    ...pickCandidates(G, p)
  ];
  if (params.advanced) {
    cands.push(...fileCandidates(G, p));
    cands.push(...researchCandidates(G, p, params.denial));
  }
  if (!cands.length) cands.push({ action: { type: "PASS" }, score: -1, kind: "pass" });
  return cands;
}
function pickBest(cands, noise, roll, roll2) {
  if (!cands.length) return null;
  if (roll < noise) {
    return cands[Math.floor(roll2 * cands.length)];
  }
  return [...cands].sort((a, b) => b.score - a.score)[0];
}
function paramsFor(difficulty) {
  if (difficulty === "easy") return { noise: 0.38, denial: false, naive: true, advanced: false };
  if (difficulty === "normal") return { noise: 0.12, denial: false, naive: false, advanced: true };
  return { noise: 0, denial: true, naive: false, advanced: true, synergy: true, rubberBand: false };
}
function chooseBotAction(state, difficulty = "normal") {
  const G = state;
  const params = paramsFor(difficulty);
  const p = G.players[G.current];
  const hard = params.denial;
  if (G.phase === "ended") throw new Error("game over");
  if (G.phase === "research") return chooseResearch(G, p, hard);
  if (G.phase === "extra-file") {
    if (p.forbidden.includes("file") || p.filed.length >= p.upgrades.storage) return { type: "RESOLVE_EXTRA_FILE" };
    const best2 = [...allDisplay(G)].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return best2 ? { type: "RESOLVE_EXTRA_FILE", cardId: best2.id } : { type: "RESOLVE_EXTRA_FILE" };
  }
  if (G.phase === "extra-research") {
    const lv = [1, 2, 3].find((l) => G.decks[l].length > 0) || 1;
    return { type: "START_EXTRA_RESEARCH", level: lv };
  }
  if (G.phase === "extra-pick") {
    if (gemTotal(p) >= p.upgrades.gemLimit || G.gemPool.length === 0) return { type: "RESOLVE_EXTRA_PICK" };
    let bestIdx = 0;
    let bestScore = -1;
    G.gemPool.forEach((color, i) => {
      const sc = gemValue(G, p, color);
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = i;
      }
    });
    return { type: "RESOLVE_EXTRA_PICK", index: bestIdx };
  }
  if (G.phase === "free-build") {
    const options = [...G.display[1], ...p.filed.filter((c) => c.level === 1)];
    if (!options.length) return { type: "RESOLVE_FREE_BUILD" };
    const best2 = [...options].sort((a, b) => cardValue(G, p, b) - cardValue(G, p, a))[0];
    return { type: "RESOLVE_FREE_BUILD", cardId: best2.id };
  }
  if (G.phase === "choose-color") {
    const color = GEM_COLORS.reduce((a, b) => p.gems[a] <= p.gems[b] ? a : b);
    return { type: "CHOOSE_COLOR", color };
  }
  const cands = scoreAll(G, p, params);
  const r1 = stateNoise(G, difficulty);
  const r2 = stateNoise(G, `${difficulty}-b`);
  if (params.rubberBand) {
    const my = totalPoints(p);
    const opp = Math.max(...opponentsOf(G).map((o) => totalPoints(o)));
    if (my - opp >= 10 && cands.length > 1) {
      const sorted = [...cands].sort((a, b) => a.score - b.score);
      const band = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.4)));
      return band[Math.floor(r2 * band.length)].action;
    }
  }
  const best = pickBest(cands, params.noise, r1, r2);
  if (!best) return { type: "PASS" };
  return best.action;
}

// ../../packages/games/gizmos-core/src/engine.ts
var GAME_ID2 = "gizmos_core";
var DEFAULT_SKIN_ID2 = "gizmos_core.cat_patisserie";
var VALID_TIMEOUTS2 = [60, 120, 180, 300];
var VALID_DIFFICULTIES = ["easy", "normal", "hard"];
var DEFAULT_CONFIG2 = { turnTimeoutSeconds: 120, difficulty: "normal" };
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 4;
var DISPLAY_SIZE = { 1: 4, 2: 3, 3: 2 };
var POOL_SIZE = 6;
var GEM_LIMIT_BASE = 5;
var STORAGE_BASE = 1;
var RESEARCH_BASE = 3;
function normalizeConfig2(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const tt = Number(r.turnTimeoutSeconds);
  const df = String(r.difficulty || "");
  return {
    turnTimeoutSeconds: VALID_TIMEOUTS2.includes(tt) ? tt : DEFAULT_CONFIG2.turnTimeoutSeconds,
    difficulty: VALID_DIFFICULTIES.includes(df) ? df : DEFAULT_CONFIG2.difficulty
  };
}
function setup2(ctx) {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error("player count must be 2..4");
  const rng = createRng(ctx.rngSeed);
  const decks = {
    1: rng.shuffle(CARD_POOL[1]),
    2: rng.shuffle(CARD_POOL[2]),
    // official rule: level 3 deck keeps a random 16 of the 36 cards
    3: rng.shuffle(CARD_POOL[3]).slice(0, LEVEL3_KEEP)
  };
  const display = { 1: [], 2: [], 3: [] };
  for (const level of [1, 2, 3]) {
    display[level] = decks[level].splice(0, DISPLAY_SIZE[level]);
  }
  const gemPool = Array.from({ length: POOL_SIZE }, () => GEM_COLORS[rng.int(GEM_COLORS.length)]);
  const ps = players.map((m, i) => ({
    id: m.id,
    name: m.nickname || m.id,
    seat: i,
    gems: emptyGems(),
    cards: [{ ...STARTING_CARD, id: `start-${m.id}` }],
    filed: [],
    upgrades: { storage: STORAGE_BASE, research: RESEARCH_BASE, gemLimit: GEM_LIMIT_BASE },
    tokens: 0,
    bonusPoints: 0,
    forbidden: []
  }));
  return {
    config: normalizeConfig2(ctx.config),
    decks,
    display,
    gemPool,
    players: ps,
    current: 0,
    phase: "action",
    researchLevel: null,
    researchPool: [],
    pendingExtra: [],
    researchIsExtra: false,
    pendingPicks: 0,
    pendingColors: 0,
    triggered: [],
    turn: 1,
    endBy: null,
    remainingTurns: 0,
    rngState: hashSeed(ctx.rngSeed) || 2654435769
  };
}
function refillDisplay(G, level) {
  while (G.display[level].length < DISPLAY_SIZE[level]) {
    const card = G.decks[level].shift();
    if (!card) break;
    G.display[level].push(card);
  }
}
function gainGem(G, p, color, amount, events) {
  const room = p.upgrades.gemLimit - gemTotal(p);
  const gain = Math.max(0, Math.min(amount, room));
  if (gain <= 0) {
    events.push({ type: "GEM_WASTED", actorId: p.id, color });
    return;
  }
  p.gems[color] += gain;
  events.push({ type: "GAIN_GEM", actorId: p.id, color, amount: gain });
}
function payWithOption(G, p, option, events) {
  for (const [color, n] of Object.entries(option.spend)) {
    p.gems[color] -= n ?? 0;
  }
  for (const id of option.converters) {
    if (!G.triggered.includes(id)) G.triggered.push(id);
    events.push({ type: "CONVERTER_USED", actorId: p.id, cardId: id });
  }
}
function applyEffect(G, p, effect, events) {
  switch (effect.kind) {
    case "randomGem": {
      for (let i = 0; i < effect.amount; i++) {
        if (gemTotal(p) >= p.upgrades.gemLimit) {
          events.push({ type: "GEM_WASTED", actorId: p.id, color: nextPick(G, GEM_COLORS) });
          continue;
        }
        const color = nextPick(G, GEM_COLORS);
        gainGem(G, p, color, 1, events);
      }
      break;
    }
    case "points":
      p.bonusPoints += effect.amount;
      p.tokens += effect.amount;
      events.push({ type: "GAIN_POINTS", actorId: p.id, amount: effect.amount });
      break;
    case "upgrades":
      for (const u of effect.list) {
        p.upgrades[u.stat] += u.amount;
        events.push({ type: "UPGRADE", actorId: p.id, stat: u.stat, amount: u.amount });
      }
      break;
    case "forbid":
      if (!p.forbidden.includes(effect.action)) p.forbidden.push(effect.action);
      events.push({ type: "FORBID", actorId: p.id, action: effect.action });
      break;
    case "extraAction":
      if (effect.action === "pick") G.pendingPicks += effect.times;
      else for (let i = 0; i < effect.times; i++) G.pendingExtra.push({ kind: effect.action });
      break;
    case "freeBuild":
      G.pendingExtra.push({ kind: "free-build" });
      break;
    case "discount":
    case "convert":
    case "scorePerGem":
    case "scorePerToken":
      break;
    default:
      break;
  }
}
function fireTrigger(G, p, ev, events, excludeId) {
  const queue = [];
  const collect = (event, exclude) => {
    for (const card of p.cards) {
      if (exclude && card.id === exclude) continue;
      if (G.triggered.includes(card.id)) continue;
      if (card.effect.kind === "convert") continue;
      if (!matchesTrigger(card.trigger, event)) continue;
      G.triggered.push(card.id);
      queue.push(card);
    }
  };
  collect(ev, excludeId);
  let guard = 0;
  while (queue.length > 0 && guard++ < 60) {
    const card = queue.shift();
    events.push({ type: "TRIGGER", actorId: p.id, cardId: card.id, effect: card.effect });
    applyEffect(G, p, card.effect, events);
  }
}
function checkEndTrigger(G) {
  return G.players.some(
    (p) => p.cards.length >= 16 || p.cards.filter((c) => c.level === 3).length >= 4
  );
}
function afterAction(G, p, events) {
  if (G.pendingPicks > 0 && gemTotal(p) < p.upgrades.gemLimit && G.gemPool.length > 0) {
    G.phase = "extra-pick";
    return;
  }
  G.pendingPicks = 0;
  if (G.pendingColors > 0) {
    G.phase = "choose-color";
    return;
  }
  while (G.pendingExtra.length > 0) {
    const next = G.pendingExtra.shift();
    if (next.kind === "file") {
      if (p.forbidden.includes("file") || p.filed.length >= p.upgrades.storage) continue;
      G.phase = "extra-file";
      return;
    }
    if (next.kind === "research") {
      if (p.forbidden.includes("research")) continue;
      if (G.decks[1].length + G.decks[2].length + G.decks[3].length === 0) continue;
      G.phase = "extra-research";
      return;
    }
    const hasL1 = G.display[1].length > 0 || p.filed.some((c) => c.level === 1);
    if (!hasL1) continue;
    G.phase = "free-build";
    return;
  }
  G.phase = "action";
  finishTurn(G, p, events);
}
function finishTurn(G, p, events) {
  const allEmpty = [1, 2, 3].every(
    (lv) => G.decks[lv].length === 0 && G.display[lv].length === 0
  );
  if (allEmpty) {
    G.phase = "ended";
    return;
  }
  if (G.endBy === null && checkEndTrigger(G)) {
    G.endBy = G.current;
    G.remainingTurns = G.players.length - 1;
    events.push({ type: "END_TRIGGER", actorId: p.id });
    G.triggered = [];
    G.pendingPicks = 0;
    G.pendingColors = 0;
    G.turn += 1;
    G.current = (G.current + 1) % G.players.length;
    return;
  }
  G.triggered = [];
  G.pendingPicks = 0;
  G.pendingColors = 0;
  G.turn += 1;
  if (G.endBy !== null) {
    G.remainingTurns -= 1;
    if (G.remainingTurns <= 0) {
      G.phase = "ended";
      events.push({ type: "GAME_OVER" });
      return;
    }
  }
  G.current = (G.current + 1) % G.players.length;
}
function fail2(errorCode) {
  return { valid: false, errorCode };
}
function doBuildCard(G, p, card, fromArchive, fromResearch, optionIndex, events) {
  const options = payOptions(G, p, card, fromArchive, fromResearch);
  if (options.length === 0) return "NOT_ENOUGH_ENERGY";
  const idx = Math.min(optionIndex, options.length - 1);
  const option = options[Math.max(0, idx)];
  if (fromArchive) {
    p.filed = p.filed.filter((x) => x.id !== card.id);
  } else if (!fromResearch) {
    removeFromDisplay(G, card.id);
    refillDisplay(G, card.level);
  }
  payWithOption(G, p, option, events);
  p.cards.push(card);
  events.push({
    type: "BUILD_CARD",
    actorId: p.id,
    cardId: card.id,
    level: card.level,
    points: card.points,
    fromArchive,
    fromResearch
  });
  if (card.trigger.action === "onBuild") {
    applyEffect(G, p, card.effect, events);
  }
  const generic = card.cost.color === "any";
  fireTrigger(
    G,
    p,
    { action: "build", color: generic ? void 0 : card.cost.color, generic, level: card.level, fromArchive },
    events,
    card.id
  );
  return null;
}
function doFreeBuild(G, p, card, events) {
  const fromArchive = p.filed.some((x) => x.id === card.id);
  if (fromArchive) {
    p.filed = p.filed.filter((x) => x.id !== card.id);
  } else {
    removeFromDisplay(G, card.id);
    refillDisplay(G, 1);
  }
  p.cards.push(card);
  events.push({ type: "FREE_BUILD", actorId: p.id, cardId: card.id });
  events.push({
    type: "BUILD_CARD",
    actorId: p.id,
    cardId: card.id,
    level: card.level,
    points: card.points,
    fromArchive,
    fromResearch: false
  });
  if (card.trigger.action === "onBuild") applyEffect(G, p, card.effect, events);
  const generic = card.cost.color === "any";
  fireTrigger(
    G,
    p,
    { action: "build", color: generic ? void 0 : card.cost.color, generic, level: card.level, fromArchive },
    events,
    card.id
  );
}
function applyMove(G, p, action, events) {
  switch (action.type) {
    case "PICK_GEM": {
      if (G.phase !== "action") return "ACTION_NOT_ALLOWED_IN_PHASE";
      const index = action.index;
      if (typeof index !== "number" || index < 0 || index >= G.gemPool.length) return "INVALID_GEM_INDEX";
      if (gemTotal(p) >= p.upgrades.gemLimit) return "GEM_LIMIT_REACHED";
      const color = G.gemPool[index];
      G.gemPool.splice(index, 1);
      G.gemPool.push(nextPick(G, GEM_COLORS));
      gainGem(G, p, color, 1, events);
      events.push({ type: "PICK_GEM", actorId: p.id, color });
      fireTrigger(G, p, { action: "pick", color }, events);
      afterAction(G, p, events);
      return null;
    }
    case "BUILD_CARD": {
      if (G.phase !== "action") return "ACTION_NOT_ALLOWED_IN_PHASE";
      const cardId = action.cardId;
      if (!cardId) return "MISSING_CARD_ID";
      if (cardId.startsWith("start-")) return "START_CARD_NOT_BUILDABLE";
      const fromArchive = p.filed.some((x) => x.id === cardId);
      const card = fromArchive ? p.filed.find((x) => x.id === cardId) : findInDisplay(G, cardId);
      if (!card) return "CARD_NOT_BUILDABLE";
      const idx = typeof action.optionIndex === "number" ? action.optionIndex : 0;
      const err = doBuildCard(G, p, card, fromArchive, false, idx, events);
      if (err) return err;
      afterAction(G, p, events);
      return null;
    }
    case "FILE_CARD": {
      if (G.phase !== "action") return "ACTION_NOT_ALLOWED_IN_PHASE";
      if (p.forbidden.includes("file")) return "ARCHIVE_FORBIDDEN";
      const cardId = action.cardId;
      if (!cardId) return "MISSING_CARD_ID";
      if (p.filed.length >= p.upgrades.storage) return "ARCHIVE_FULL";
      const card = findInDisplay(G, cardId);
      if (!card) return "CARD_NOT_IN_DISPLAY";
      removeFromDisplay(G, cardId);
      refillDisplay(G, card.level);
      p.filed.push(card);
      events.push({ type: "FILE_CARD", actorId: p.id, level: card.level, hidden: true });
      fireTrigger(G, p, { action: "file" }, events);
      afterAction(G, p, events);
      return null;
    }
    case "START_RESEARCH": {
      if (G.phase !== "action") return "ACTION_NOT_ALLOWED_IN_PHASE";
      if (p.forbidden.includes("research")) return "RESEARCH_FORBIDDEN";
      const level = action.level;
      if (!level || ![1, 2, 3].includes(level)) return "INVALID_LEVEL";
      const pool = [];
      for (let i = 0; i < p.upgrades.research; i++) {
        const card = G.decks[level].shift();
        if (card) pool.push(card);
        else break;
      }
      if (pool.length === 0) return "DECK_EMPTY";
      G.researchPool = pool;
      G.researchLevel = level;
      G.phase = "research";
      events.push({ type: "RESEARCH_START", actorId: p.id, level, count: pool.length, extra: false });
      return null;
    }
    case "RESOLVE_RESEARCH": {
      if (G.phase !== "research") return "ACTION_NOT_ALLOWED_IN_PHASE";
      const lv = G.researchLevel || 1;
      const putBack = () => {
        const rest = G.researchPool;
        G.decks[lv].push(...rest);
        G.researchPool = [];
        G.researchLevel = null;
        G.phase = "action";
      };
      if (action.mode === "skip") {
        putBack();
        events.push({ type: "RESOLVE_RESEARCH", actorId: p.id, mode: "skip" });
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      if (!cardId) return "MISSING_CARD_ID";
      const card = G.researchPool.find((x) => x.id === cardId);
      if (!card) return "INVALID_RESEARCH_CARD";
      if (action.mode === "build") {
        const idx = typeof action.optionIndex === "number" ? action.optionIndex : 0;
        const err = doBuildCard(G, p, card, false, true, idx, events);
        if (err) return err;
      } else if (action.mode === "file") {
        if (p.forbidden.includes("file")) return "ARCHIVE_FORBIDDEN";
        if (p.filed.length >= p.upgrades.storage) return "ARCHIVE_FULL";
        p.filed.push(card);
        events.push({ type: "FILE_CARD", actorId: p.id, level: card.level, hidden: true });
        fireTrigger(G, p, { action: "file" }, events);
      } else {
        return "INVALID_MODE";
      }
      G.researchPool = G.researchPool.filter((x) => x.id !== card.id);
      putBack();
      G.researchIsExtra = false;
      events.push({ type: "RESOLVE_RESEARCH", actorId: p.id, mode: action.mode });
      fireTrigger(G, p, { action: "research" }, events);
      afterAction(G, p, events);
      return null;
    }
    case "RESOLVE_EXTRA_FILE": {
      if (G.phase !== "extra-file") return "ACTION_NOT_ALLOWED_IN_PHASE";
      if (p.filed.length >= p.upgrades.storage || p.forbidden.includes("file")) {
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      if (!cardId) {
        afterAction(G, p, events);
        return null;
      }
      const card = findInDisplay(G, cardId);
      if (!card) return "CARD_NOT_IN_DISPLAY";
      removeFromDisplay(G, cardId);
      refillDisplay(G, card.level);
      p.filed.push(card);
      events.push({ type: "EXTRA_FILE", actorId: p.id, level: card.level, hidden: true });
      fireTrigger(G, p, { action: "file" }, events);
      afterAction(G, p, events);
      return null;
    }
    case "START_EXTRA_RESEARCH": {
      if (G.phase !== "extra-research") return "ACTION_NOT_ALLOWED_IN_PHASE";
      const level = action.level;
      if (!level || ![1, 2, 3].includes(level)) return "INVALID_LEVEL";
      const pool = [];
      for (let i = 0; i < p.upgrades.research; i++) {
        const card = G.decks[level].shift();
        if (card) pool.push(card);
        else break;
      }
      if (pool.length === 0) {
        afterAction(G, p, events);
        return null;
      }
      G.researchPool = pool;
      G.researchLevel = level;
      G.researchIsExtra = true;
      G.phase = "research";
      events.push({ type: "RESEARCH_START", actorId: p.id, level, count: pool.length, extra: true });
      return null;
    }
    case "RESOLVE_EXTRA_PICK": {
      if (G.phase !== "extra-pick") return "ACTION_NOT_ALLOWED_IN_PHASE";
      if (typeof action.index !== "number") {
        G.pendingPicks = 0;
        G.phase = "action";
        afterAction(G, p, events);
        return null;
      }
      const index = action.index;
      if (index < 0 || index >= G.gemPool.length) return "INVALID_GEM_INDEX";
      if (gemTotal(p) >= p.upgrades.gemLimit) {
        G.pendingPicks = 0;
        G.phase = "action";
        afterAction(G, p, events);
        return null;
      }
      const color = G.gemPool[index];
      G.gemPool.splice(index, 1);
      G.gemPool.push(nextPick(G, GEM_COLORS));
      gainGem(G, p, color, 1, events);
      events.push({ type: "EXTRA_PICK", actorId: p.id, color });
      fireTrigger(G, p, { action: "pick", color }, events);
      G.pendingPicks -= 1;
      if (G.pendingPicks > 0 && gemTotal(p) < p.upgrades.gemLimit) {
        return null;
      }
      G.pendingPicks = 0;
      G.phase = "action";
      afterAction(G, p, events);
      return null;
    }
    case "RESOLVE_FREE_BUILD": {
      if (G.phase !== "free-build") return "ACTION_NOT_ALLOWED_IN_PHASE";
      if (!action.cardId) {
        G.phase = "action";
        afterAction(G, p, events);
        return null;
      }
      const cardId = action.cardId;
      const inDisplay = G.display[1].find((c) => c.id === cardId);
      const inArchive = p.filed.find((c) => c.id === cardId);
      const card = inDisplay || inArchive;
      if (!card || card.level !== 1) return "CARD_NOT_BUILDABLE";
      G.phase = "action";
      doFreeBuild(G, p, card, events);
      afterAction(G, p, events);
      return null;
    }
    case "CHOOSE_COLOR": {
      if (G.phase !== "choose-color") return "ACTION_NOT_ALLOWED_IN_PHASE";
      const color = action.color;
      if (!color || !GEM_COLORS.includes(color)) return "INVALID_COLOR";
      gainGem(G, p, color, 1, events);
      G.pendingColors -= 1;
      events.push({ type: "CHOOSE_COLOR", actorId: p.id, color });
      afterAction(G, p, events);
      return null;
    }
    case "PASS": {
      if (G.phase !== "action") return "ACTION_NOT_ALLOWED_IN_PHASE";
      events.push({ type: "PASS", actorId: p.id });
      afterAction(G, p, events);
      return null;
    }
    case "CANCEL_RESEARCH": {
      if (G.phase !== "research") return "ACTION_NOT_ALLOWED_IN_PHASE";
      G.decks[G.researchLevel || 1].push(...G.researchPool);
      G.researchPool = [];
      G.researchLevel = null;
      G.phase = "action";
      G.researchIsExtra = false;
      events.push({ type: "RESEARCH_CANCEL", actorId: p.id });
      fireTrigger(G, p, { action: "research" }, events);
      afterAction(G, p, events);
      return null;
    }
    default:
      return "INVALID_ACTION";
  }
}
function applyAction2(state, playerId, action) {
  if (state.phase === "ended") return fail2("GAME_OVER");
  const current = currentPlayer2(state);
  if (current.id !== playerId) return fail2("NOT_YOUR_TURN");
  if (!action || typeof action !== "object" || typeof action.type !== "string") return fail2("INVALID_ACTION");
  const next = structuredClone(state);
  const p = next.players.find((x) => x.id === playerId);
  const events = [];
  const err = applyMove(next, p, action, events);
  if (err) return fail2(err);
  return { valid: true, nextState: next, events };
}
function getValidActions2(state, playerId) {
  if (state.phase === "ended") return [];
  const p = currentPlayer2(state);
  if (p.id !== playerId) return [];
  const out = [];
  const push = (type, action) => {
    out.push({ type, label: type, action });
  };
  if (state.phase === "choose-color") {
    for (const color of GEM_COLORS) push("CHOOSE_COLOR", { type: "CHOOSE_COLOR", color });
    return out;
  }
  if (state.phase === "research") {
    for (const card of state.researchPool) {
      const opts = payOptions(state, p, card, false, true);
      opts.forEach((_, i) => push("RESOLVE_RESEARCH", { type: "RESOLVE_RESEARCH", cardId: card.id, mode: "build", optionIndex: i }));
      if (!p.forbidden.includes("file") && p.filed.length < p.upgrades.storage) {
        push("RESOLVE_RESEARCH", { type: "RESOLVE_RESEARCH", cardId: card.id, mode: "file" });
      }
    }
    push("RESOLVE_RESEARCH", { type: "RESOLVE_RESEARCH", mode: "skip" });
    push("CANCEL_RESEARCH", { type: "CANCEL_RESEARCH" });
    return out;
  }
  if (state.phase === "extra-pick") {
    if (gemTotal(p) < p.upgrades.gemLimit) {
      state.gemPool.forEach((_, i) => push("RESOLVE_EXTRA_PICK", { type: "RESOLVE_EXTRA_PICK", index: i }));
    }
    push("RESOLVE_EXTRA_PICK", { type: "RESOLVE_EXTRA_PICK" });
    return out;
  }
  if (state.phase === "free-build") {
    for (const card of state.display[1]) push("RESOLVE_FREE_BUILD", { type: "RESOLVE_FREE_BUILD", cardId: card.id });
    for (const card of p.filed) {
      if (card.level === 1) push("RESOLVE_FREE_BUILD", { type: "RESOLVE_FREE_BUILD", cardId: card.id });
    }
    push("RESOLVE_FREE_BUILD", { type: "RESOLVE_FREE_BUILD" });
    return out;
  }
  if (state.phase === "extra-file") {
    const all = [1, 2, 3].flatMap((lv) => state.display[lv]);
    for (const card of all) push("RESOLVE_EXTRA_FILE", { type: "RESOLVE_EXTRA_FILE", cardId: card.id });
    push("RESOLVE_EXTRA_FILE", { type: "RESOLVE_EXTRA_FILE" });
    return out;
  }
  if (state.phase === "extra-research") {
    const levels = [1, 2, 3].filter((lv) => state.decks[lv].length > 0);
    for (const lv of levels.length ? levels : [1]) {
      push("START_EXTRA_RESEARCH", { type: "START_EXTRA_RESEARCH", level: lv });
    }
    return out;
  }
  if (gemTotal(p) < p.upgrades.gemLimit) {
    state.gemPool.forEach((_, i) => push("PICK_GEM", { type: "PICK_GEM", index: i }));
  }
  for (const lv of [1, 2, 3]) {
    for (const card of state.display[lv]) {
      payOptions(state, p, card).forEach((_, i) => push("BUILD_CARD", { type: "BUILD_CARD", cardId: card.id, optionIndex: i }));
    }
  }
  for (const card of p.filed) {
    payOptions(state, p, card, true).forEach((_, i) => push("BUILD_CARD", { type: "BUILD_CARD", cardId: card.id, optionIndex: i }));
  }
  if (!p.forbidden.includes("file") && p.filed.length < p.upgrades.storage) {
    for (const lv of [1, 2, 3]) {
      for (const card of state.display[lv]) push("FILE_CARD", { type: "FILE_CARD", cardId: card.id });
    }
  }
  if (!p.forbidden.includes("research")) {
    for (const lv of [1, 2, 3]) {
      if (state.decks[lv].length > 0) push("START_RESEARCH", { type: "START_RESEARCH", level: lv });
    }
  }
  push("PASS", { type: "PASS" });
  return out;
}
function computeRankings2(state) {
  const rows = state.players.map((p) => {
    const score = totalPoints(p);
    const cardPoints = p.cards.reduce((s, c) => s + c.points, 0);
    return {
      playerId: p.id,
      rank: 0,
      score,
      details: {
        cards: p.cards.length,
        cardPoints,
        tokens: p.tokens,
        gems: gemTotal(p),
        seat: p.seat
      }
    };
  });
  rows.sort(
    (a, b) => b.score - a.score || b.details.cards - a.details.cards || b.details.gems - a.details.gems || a.details.seat - b.details.seat
  );
  let prev = null;
  rows.forEach((row, i) => {
    if (prev && prev.score === row.score && prev.cards === row.details.cards && prev.gems === row.details.gems) {
      row.rank = prev.rank;
    } else {
      row.rank = i + 1;
    }
    prev = { score: row.score, cards: row.details.cards, gems: row.details.gems, rank: row.rank };
  });
  return rows;
}
function getPlayerView2(state, viewerId) {
  var _a;
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) || null : null;
  const current = state.phase === "ended" ? null : currentPlayer2(state);
  const isViewerCurrent = !!viewer && !!current && viewer.id === current.id;
  const players = state.players.map((p) => {
    const isSelf = !!viewer && p.id === viewer.id;
    const filed = isSelf ? p.filed.map((c) => structuredClone(c)) : p.filed.map((c) => ({ hidden: true, id: c.id, level: c.level }));
    return {
      id: p.id,
      name: p.name,
      seat: p.seat,
      gems: { ...p.gems },
      cards: p.cards.map((c) => structuredClone(c)),
      filed,
      filedCount: p.filed.length,
      upgrades: { ...p.upgrades },
      tokens: p.tokens,
      bonusPoints: p.bonusPoints,
      forbidden: p.forbidden.slice(),
      points: totalPoints(p),
      gemTotal: gemTotal(p)
    };
  });
  const researchPool = isViewerCurrent && state.phase === "research" ? state.researchPool.map((c) => structuredClone(c)) : [];
  const buildOptions = {};
  if (viewer) {
    const addOpts = (card, fromArchive, fromResearch) => {
      if (buildOptions[card.id]) return;
      const opts = payOptions(state, viewer, card, fromArchive, fromResearch);
      if (opts.length) buildOptions[card.id] = opts.map((o) => ({ spend: { ...o.spend }, converters: o.converters.slice() }));
    };
    for (const lv of [1, 2, 3]) {
      for (const card of state.display[lv]) addOpts(card, false, false);
    }
    for (const card of viewer.filed) addOpts(card, true, false);
    if (isViewerCurrent && state.phase === "research") {
      for (const card of state.researchPool) addOpts(card, false, true);
    }
  }
  return {
    gameId: GAME_ID2,
    config: { ...state.config },
    phase: state.phase,
    turn: state.turn,
    currentId: current ? current.id : null,
    currentSeat: state.current,
    endBy: state.endBy === null ? null : ((_a = state.players[state.endBy]) == null ? void 0 : _a.id) ?? null,
    remainingTurns: state.remainingTurns,
    gemPool: state.gemPool.slice(),
    display: {
      1: state.display[1].map((c) => structuredClone(c)),
      2: state.display[2].map((c) => structuredClone(c)),
      3: state.display[3].map((c) => structuredClone(c))
    },
    deckCounts: {
      1: state.decks[1].length,
      2: state.decks[2].length,
      3: state.decks[3].length
    },
    researchLevel: state.researchLevel,
    researchPool,
    researchIsExtra: state.researchIsExtra,
    pendingColors: isViewerCurrent ? state.pendingColors : 0,
    pendingPicks: isViewerCurrent ? state.pendingPicks : 0,
    pendingExtraCount: isViewerCurrent ? state.pendingExtra.length : 0,
    triggered: state.triggered.slice(),
    players,
    viewerId,
    buildOptions,
    rankings: state.phase === "ended" ? computeRankings2(state) : void 0
  };
}
function getTurnInfo2(state) {
  return {
    round: state.turn,
    phase: state.phase,
    activePlayerIds: state.phase === "ended" ? [] : [currentPlayer2(state).id]
  };
}
function checkGameEnd2(state) {
  if (state.phase !== "ended") return { ended: false };
  return { ended: true, rankings: computeRankings2(state) };
}
function pickBotAction2(state, playerId) {
  const p = currentPlayer2(state);
  if (p.id !== playerId) throw new Error("not bot turn");
  const difficulty = state.config && state.config.difficulty ? state.config.difficulty : "normal";
  return chooseBotAction(state, difficulty);
}
var meta2 = {
  id: GAME_ID2,
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  defaultSkinId: DEFAULT_SKIN_ID2,
  defaultConfig: { ...DEFAULT_CONFIG2 },
  configOptions: {
    turnTimeoutSeconds: VALID_TIMEOUTS2,
    difficulty: VALID_DIFFICULTIES
  }
};
var gizmosCorePlugin = {
  meta: meta2,
  normalizeConfig: normalizeConfig2,
  setup: setup2,
  getTurnInfo: getTurnInfo2,
  getValidActions: getValidActions2,
  applyAction: applyAction2,
  getPlayerView: getPlayerView2,
  checkGameEnd: checkGameEnd2,
  pickBotAction: pickBotAction2
};

// ../../packages/games/grid-core/src/data.ts
var GAME_ID3 = "grid_core";
var DEFAULT_SKIN_ID3 = "grid_core.classic_grid";
var FUEL_IDS = ["fuel_1", "fuel_2", "fuel_3", "fuel_4"];
var REGION_IDS = ["region_1", "region_2", "region_3", "region_4", "region_5", "region_6"];
var FUEL_CAP = {
  fuel_1: 24,
  fuel_2: 24,
  fuel_3: 24,
  fuel_4: 12
};
var INITIAL_FUEL_MARKET = {
  fuel_1: 24,
  fuel_2: 18,
  fuel_3: 6,
  fuel_4: 2
};
var INITIAL_FUEL_SUPPLY = {
  fuel_1: 0,
  fuel_2: 6,
  fuel_3: 18,
  fuel_4: 10
};
var URANIUM_PRICES = [16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
var HOUSE_COST = [10, 15, 20];
var INITIAL_MARKET = [3, 4, 5, 6, 7, 8, 9, 10];
var TOP_PLANT = 13;
var PAYMENT_TABLE = [10, 22, 33, 44, 54, 64, 73, 82, 90, 98, 105, 112, 118, 124, 129, 134, 138, 142, 145, 148, 150];
var PLAYER_COUNT_RULES = {
  2: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 4, step2Cities: 10, endCities: 21 },
  3: { regionsInPlay: 3, plantsToRemove: 8, maxPlants: 3, step2Cities: 7, endCities: 17 },
  4: { regionsInPlay: 4, plantsToRemove: 4, maxPlants: 3, step2Cities: 7, endCities: 17 }
};
var RESTOCK = {
  2: { 1: [3, 2, 1, 1], 2: [4, 2, 2, 1], 3: [3, 4, 3, 1] },
  3: { 1: [4, 2, 1, 1], 2: [5, 3, 2, 1], 3: [3, 4, 3, 1] },
  4: { 1: [5, 3, 2, 1], 2: [6, 4, 3, 2], 3: [4, 5, 4, 2] }
};
function plant(number, kind, fuelCost, capacity) {
  return { number, kind, fuelCost, capacity, storage: kind === "eco" ? 0 : fuelCost * 2 };
}
var ALL_PLANTS = [
  plant(3, "fuel_2", 2, 1),
  plant(4, "fuel_1", 2, 1),
  plant(5, "hybrid", 2, 1),
  plant(6, "fuel_3", 1, 1),
  plant(7, "fuel_2", 3, 2),
  plant(8, "fuel_1", 3, 2),
  plant(9, "fuel_2", 1, 1),
  plant(10, "fuel_1", 2, 2),
  plant(11, "fuel_4", 1, 2),
  plant(12, "hybrid", 2, 2),
  plant(13, "eco", 0, 1),
  plant(14, "fuel_3", 2, 2),
  plant(15, "fuel_1", 2, 3),
  plant(16, "fuel_2", 2, 3),
  plant(17, "fuel_4", 1, 2),
  plant(18, "eco", 0, 2),
  plant(19, "fuel_3", 2, 3),
  plant(20, "fuel_1", 3, 5),
  plant(21, "hybrid", 2, 4),
  plant(22, "eco", 0, 2),
  plant(23, "fuel_4", 1, 3),
  plant(24, "fuel_3", 2, 4),
  plant(25, "fuel_1", 2, 5),
  plant(26, "fuel_2", 2, 5),
  plant(27, "eco", 0, 3),
  plant(28, "fuel_4", 1, 4),
  plant(29, "hybrid", 1, 4),
  plant(30, "fuel_3", 3, 6),
  plant(31, "fuel_1", 3, 6),
  plant(32, "fuel_2", 3, 6),
  plant(33, "eco", 0, 4),
  plant(34, "fuel_4", 1, 5),
  plant(35, "fuel_2", 1, 5),
  plant(36, "fuel_1", 3, 7),
  plant(37, "eco", 0, 4),
  plant(38, "fuel_3", 3, 7),
  plant(39, "fuel_4", 1, 6),
  plant(40, "fuel_2", 2, 6),
  plant(42, "fuel_1", 2, 6),
  plant(44, "eco", 0, 5),
  plant(46, "hybrid", 3, 7),
  plant(50, "eco", 0, 6)
];
var PLANT_BY_NUMBER = {};
for (const p of ALL_PLANTS) PLANT_BY_NUMBER[p.number] = p;
var ALL_REGIONS = [...REGION_IDS];
var REGION_ADJACENCY = {
  region_1: ["region_2", "region_3", "region_4"],
  region_2: ["region_1", "region_4"],
  region_3: ["region_1", "region_4", "region_5", "region_6"],
  region_4: ["region_1", "region_2", "region_3", "region_6"],
  region_5: ["region_3", "region_6"],
  region_6: ["region_3", "region_4", "region_5"]
};
var ALL_CITIES = [
  { id: "city_01", region: "region_1", nameKey: "city_01" },
  { id: "city_02", region: "region_1", nameKey: "city_02" },
  { id: "city_03", region: "region_1", nameKey: "city_03" },
  { id: "city_04", region: "region_1", nameKey: "city_04" },
  { id: "city_05", region: "region_1", nameKey: "city_05" },
  { id: "city_06", region: "region_1", nameKey: "city_06" },
  { id: "city_07", region: "region_1", nameKey: "city_07" },
  { id: "city_08", region: "region_2", nameKey: "city_08" },
  { id: "city_09", region: "region_2", nameKey: "city_09" },
  { id: "city_10", region: "region_2", nameKey: "city_10" },
  { id: "city_11", region: "region_2", nameKey: "city_11" },
  { id: "city_12", region: "region_2", nameKey: "city_12" },
  { id: "city_13", region: "region_2", nameKey: "city_13" },
  { id: "city_14", region: "region_2", nameKey: "city_14" },
  { id: "city_15", region: "region_3", nameKey: "city_15" },
  { id: "city_16", region: "region_3", nameKey: "city_16" },
  { id: "city_17", region: "region_3", nameKey: "city_17" },
  { id: "city_18", region: "region_3", nameKey: "city_18" },
  { id: "city_19", region: "region_3", nameKey: "city_19" },
  { id: "city_20", region: "region_3", nameKey: "city_20" },
  { id: "city_21", region: "region_3", nameKey: "city_21" },
  { id: "city_22", region: "region_4", nameKey: "city_22" },
  { id: "city_23", region: "region_4", nameKey: "city_23" },
  { id: "city_24", region: "region_4", nameKey: "city_24" },
  { id: "city_25", region: "region_4", nameKey: "city_25" },
  { id: "city_26", region: "region_4", nameKey: "city_26" },
  { id: "city_27", region: "region_4", nameKey: "city_27" },
  { id: "city_28", region: "region_4", nameKey: "city_28" },
  { id: "city_29", region: "region_5", nameKey: "city_29" },
  { id: "city_30", region: "region_5", nameKey: "city_30" },
  { id: "city_31", region: "region_5", nameKey: "city_31" },
  { id: "city_32", region: "region_5", nameKey: "city_32" },
  { id: "city_33", region: "region_5", nameKey: "city_33" },
  { id: "city_34", region: "region_5", nameKey: "city_34" },
  { id: "city_35", region: "region_5", nameKey: "city_35" },
  { id: "city_36", region: "region_6", nameKey: "city_36" },
  { id: "city_37", region: "region_6", nameKey: "city_37" },
  { id: "city_38", region: "region_6", nameKey: "city_38" },
  { id: "city_39", region: "region_6", nameKey: "city_39" },
  { id: "city_40", region: "region_6", nameKey: "city_40" },
  { id: "city_41", region: "region_6", nameKey: "city_41" },
  { id: "city_42", region: "region_6", nameKey: "city_42" }
];
var CITY_BY_ID = {};
for (const c of ALL_CITIES) CITY_BY_ID[c.id] = c;
var ALL_LINKS = [
  { a: "city_01", b: "city_02", cost: 3 },
  { a: "city_01", b: "city_04", cost: 9 },
  { a: "city_01", b: "city_03", cost: 12 },
  { a: "city_02", b: "city_03", cost: 13 },
  { a: "city_03", b: "city_04", cost: 12 },
  { a: "city_03", b: "city_05", cost: 24 },
  { a: "city_04", b: "city_05", cost: 9 },
  { a: "city_05", b: "city_06", cost: 14 },
  { a: "city_05", b: "city_07", cost: 0 },
  { a: "city_02", b: "city_08", cost: 24 },
  { a: "city_03", b: "city_08", cost: 23 },
  { a: "city_03", b: "city_14", cost: 8 },
  { a: "city_07", b: "city_14", cost: 21 },
  { a: "city_08", b: "city_14", cost: 27 },
  { a: "city_08", b: "city_11", cost: 14 },
  { a: "city_08", b: "city_09", cost: 9 },
  { a: "city_09", b: "city_11", cost: 9 },
  { a: "city_09", b: "city_10", cost: 3 },
  { a: "city_10", b: "city_11", cost: 9 },
  { a: "city_10", b: "city_12", cost: 14 },
  { a: "city_11", b: "city_12", cost: 15 },
  { a: "city_11", b: "city_14", cost: 18 },
  { a: "city_11", b: "city_13", cost: 27 },
  { a: "city_12", b: "city_13", cost: 18 },
  { a: "city_14", b: "city_13", cost: 28 },
  { a: "city_07", b: "city_13", cost: 13 },
  { a: "city_04", b: "city_15", cost: 17 },
  { a: "city_04", b: "city_17", cost: 18 },
  { a: "city_05", b: "city_17", cost: 18 },
  { a: "city_06", b: "city_17", cost: 8 },
  { a: "city_06", b: "city_18", cost: 13 },
  { a: "city_15", b: "city_16", cost: 6 },
  { a: "city_15", b: "city_17", cost: 6 },
  { a: "city_16", b: "city_17", cost: 5 },
  { a: "city_16", b: "city_18", cost: 12 },
  { a: "city_17", b: "city_18", cost: 8 },
  { a: "city_18", b: "city_19", cost: 10 },
  { a: "city_18", b: "city_20", cost: 7 },
  { a: "city_19", b: "city_20", cost: 12 },
  { a: "city_20", b: "city_21", cost: 6 },
  { a: "city_13", b: "city_25", cost: 21 },
  { a: "city_13", b: "city_24", cost: 16 },
  { a: "city_13", b: "city_23", cost: 15 },
  { a: "city_13", b: "city_22", cost: 16 },
  { a: "city_07", b: "city_22", cost: 16 },
  { a: "city_06", b: "city_22", cost: 5 },
  { a: "city_18", b: "city_22", cost: 8 },
  { a: "city_19", b: "city_22", cost: 6 },
  { a: "city_19", b: "city_26", cost: 7 },
  { a: "city_22", b: "city_23", cost: 8 },
  { a: "city_23", b: "city_24", cost: 3 },
  { a: "city_24", b: "city_25", cost: 5 },
  { a: "city_22", b: "city_26", cost: 12 },
  { a: "city_23", b: "city_26", cost: 14 },
  { a: "city_24", b: "city_26", cost: 12 },
  { a: "city_24", b: "city_27", cost: 12 },
  { a: "city_25", b: "city_27", cost: 8 },
  { a: "city_26", b: "city_27", cost: 7 },
  { a: "city_26", b: "city_28", cost: 6 },
  { a: "city_27", b: "city_28", cost: 11 },
  { a: "city_16", b: "city_29", cost: 15 },
  { a: "city_18", b: "city_29", cost: 7 },
  { a: "city_20", b: "city_29", cost: 4 },
  { a: "city_20", b: "city_31", cost: 7 },
  { a: "city_29", b: "city_30", cost: 7 },
  { a: "city_29", b: "city_31", cost: 6 },
  { a: "city_30", b: "city_33", cost: 8 },
  { a: "city_30", b: "city_31", cost: 7 },
  { a: "city_31", b: "city_35", cost: 6 },
  { a: "city_32", b: "city_33", cost: 3 },
  { a: "city_33", b: "city_34", cost: 0 },
  { a: "city_34", b: "city_35", cost: 3 },
  { a: "city_27", b: "city_40", cost: 16 },
  { a: "city_28", b: "city_40", cost: 9 },
  { a: "city_28", b: "city_36", cost: 3 },
  { a: "city_19", b: "city_36", cost: 12 },
  { a: "city_21", b: "city_36", cost: 5 },
  { a: "city_20", b: "city_38", cost: 15 },
  { a: "city_31", b: "city_38", cost: 7 },
  { a: "city_35", b: "city_37", cost: 5 },
  { a: "city_37", b: "city_38", cost: 3 },
  { a: "city_36", b: "city_38", cost: 7 },
  { a: "city_36", b: "city_39", cost: 7 },
  { a: "city_38", b: "city_39", cost: 7 },
  { a: "city_39", b: "city_40", cost: 0 },
  { a: "city_40", b: "city_41", cost: 4 },
  { a: "city_41", b: "city_42", cost: 4 }
];

// ../../packages/games/grid-core/src/engine.ts
var DEFAULT_CONFIG3 = {
  mapId: "usa",
  turnTimeoutSeconds: 120,
  twoPlayerVariant: "classic",
  regionsMode: "auto",
  regions: []
};
var VALID_TIMEOUTS3 = [60, 120, 180, 300];
function normalizeRegions(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const x of raw) {
    if (typeof x === "string" && REGION_IDS.includes(x) && !out.includes(x)) out.push(x);
  }
  return out.sort();
}
function normalizeConfig3(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const tt = Number(r.turnTimeoutSeconds);
  const manual = r.regionsMode === "manual";
  return {
    mapId: "usa",
    turnTimeoutSeconds: VALID_TIMEOUTS3.includes(tt) ? tt : DEFAULT_CONFIG3.turnTimeoutSeconds,
    twoPlayerVariant: "classic",
    regionsMode: manual ? "manual" : "auto",
    regions: manual ? normalizeRegions(r.regions) : []
  };
}
function variantOf(state) {
  return PLAYER_COUNT_RULES[state.players.length] ?? PLAYER_COUNT_RULES[3];
}
function getPlayer(state, id) {
  const p = state.players.find((x) => x.id === id);
  if (!p) throw new Error("player missing");
  return p;
}
function cityCount(state, playerId) {
  let n = 0;
  for (const cid of Object.keys(state.cities)) {
    if (state.cities[cid].houses.includes(playerId)) n += 1;
  }
  return n;
}
function playerCities(state, playerId) {
  return Object.keys(state.cities).filter((cid) => state.cities[cid].houses.includes(playerId));
}
function maxCities(state) {
  let m = 0;
  for (const p of state.players) {
    const c = cityCount(state, p.id);
    if (c > m) m = c;
  }
  return m;
}
function highestPlant(state, playerId) {
  const p = getPlayer(state, playerId);
  return p.plants.length ? Math.max(...p.plants) : 0;
}
function isSingleRowMarket(state) {
  return state.step === 3 || state.step3Pending && !state.step3CardInMarket;
}
function currentMarket(state) {
  return isSingleRowMarket(state) ? state.market.slice() : state.market.slice(0, 4);
}
function slotLimit(step) {
  return step === 1 ? 1 : step === 2 ? 2 : 3;
}
function emptyFuel() {
  return { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
}
function unitPrice(fuel, stock) {
  if (fuel === "fuel_4") return URANIUM_PRICES[stock - 1] ?? 0;
  return 8 - Math.floor((stock - 1) / 3);
}
function buyCost(fuel, stock, count) {
  let cost = 0;
  for (let i = 0; i < count; i += 1) cost += unitPrice(fuel, stock - i);
  return cost;
}
function storageCaps(plants) {
  let coalOnly = 0;
  let oilOnly = 0;
  let hybrid = 0;
  let garbage = 0;
  let uranium = 0;
  for (const num of plants) {
    const d = PLANT_BY_NUMBER[num];
    if (!d) continue;
    if (d.kind === "fuel_1") coalOnly += d.storage;
    else if (d.kind === "fuel_2") oilOnly += d.storage;
    else if (d.kind === "hybrid") hybrid += d.storage;
    else if (d.kind === "fuel_3") garbage += d.storage;
    else if (d.kind === "fuel_4") uranium += d.storage;
  }
  return {
    coalOnlyCap: coalOnly,
    oilOnlyCap: oilOnly,
    garbageCap: garbage,
    uraniumCap: uranium,
    coalOilCap: coalOnly + oilOnly + hybrid
  };
}
function isStorageFeasible(plants, fuel) {
  const c = storageCaps(plants);
  const hybrid = c.coalOilCap - c.coalOnlyCap - c.oilOnlyCap;
  return fuel.fuel_3 <= c.garbageCap && fuel.fuel_4 <= c.uraniumCap && fuel.fuel_1 <= c.coalOnlyCap + hybrid && fuel.fuel_2 <= c.oilOnlyCap + hybrid && fuel.fuel_1 + fuel.fuel_2 <= c.coalOilCap;
}
function maxStorableFuel(plants) {
  const c = storageCaps(plants);
  const hybrid = c.coalOilCap - c.coalOnlyCap - c.oilOnlyCap;
  return c.coalOnlyCap + c.oilOnlyCap + hybrid + c.garbageCap + c.uraniumCap;
}
function minimalFuelDiscard(plants, fuel) {
  const rest = { ...fuel };
  const out = {};
  let guard = 0;
  while (!isStorageFeasible(plants, rest) && guard < 200) {
    guard += 1;
    let pick = null;
    for (const f of FUEL_IDS) {
      if (rest[f] > 0 && (pick === null || rest[f] > rest[pick])) pick = f;
    }
    if (!pick) break;
    rest[pick] -= 1;
    out[pick] = (out[pick] ?? 0) + 1;
  }
  return out;
}
function plantFuelOptions(plantNumber) {
  const d = PLANT_BY_NUMBER[plantNumber];
  if (!d) return [];
  if (d.kind === "eco") return [{}];
  if (d.kind === "hybrid") {
    const opts = [];
    for (let i = 0; i <= d.fuelCost; i += 1) {
      const f2 = {};
      if (i > 0) f2.fuel_1 = i;
      if (d.fuelCost - i > 0) f2.fuel_2 = d.fuelCost - i;
      opts.push(f2);
    }
    return opts;
  }
  const f = {};
  f[d.kind] = d.fuelCost;
  return [f];
}
function maxPowerable(plants, fuel) {
  let best = { powered: 0, plan: [] };
  const dfs = (i, used, powered, plan) => {
    if (i === plants.length) {
      if (powered > best.powered) best = { powered, plan: plan.map((x) => ({ plantNumber: x.plantNumber, fuel: { ...x.fuel } })) };
      return;
    }
    dfs(i + 1, used, powered, plan);
    const num = plants[i];
    const d = PLANT_BY_NUMBER[num];
    if (!d) return;
    for (const opt of plantFuelOptions(num)) {
      const nu = { ...used };
      let ok = true;
      for (const k of Object.keys(opt)) {
        nu[k] = (nu[k] ?? 0) + (opt[k] ?? 0);
        if (nu[k] > (fuel[k] ?? 0)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      plan.push({ plantNumber: num, fuel: { ...opt } });
      dfs(i + 1, nu, powered + d.capacity, plan);
      plan.pop();
    }
  };
  dfs(0, emptyFuel(), 0, []);
  return best;
}
function pickRegions(n, rngSeed) {
  const rng = createRng(rngSeed);
  const pick = [ALL_REGIONS[rng.int(ALL_REGIONS.length)]];
  let guard = 0;
  while (pick.length < n && guard < 200) {
    guard += 1;
    const frontier = [];
    for (const r of pick) {
      for (const nb of REGION_ADJACENCY[r]) {
        if (!pick.includes(nb) && !frontier.includes(nb)) frontier.push(nb);
      }
    }
    if (!frontier.length) break;
    pick.push(frontier[rng.int(frontier.length)]);
  }
  return pick.sort();
}
function isValidRegionSelection(regions, count) {
  if (!Array.isArray(regions) || count <= 0 || regions.length !== count) return false;
  const uniq = /* @__PURE__ */ new Set();
  for (const r of regions) {
    if (!REGION_IDS.includes(r)) return false;
    uniq.add(r);
  }
  if (uniq.size !== regions.length) return false;
  const seen = /* @__PURE__ */ new Set([regions[0]]);
  const queue = [regions[0]];
  while (queue.length) {
    const cur = queue.shift();
    for (const nb of REGION_ADJACENCY[cur] ?? []) {
      if (uniq.has(nb) && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return seen.size === uniq.size;
}
var GRAPH_CACHE = /* @__PURE__ */ new Map();
function regionGraph(regionsInPlay) {
  const key = regionsInPlay.slice().sort().join(",");
  const cached = GRAPH_CACHE.get(key);
  if (cached) return cached;
  const inPlay = new Set(regionsInPlay);
  const ids = ALL_CITIES.filter((c) => inPlay.has(c.region)).map((c) => c.id);
  const index = {};
  ids.forEach((c, i) => index[c] = i);
  const n = ids.length;
  const INF = Number.POSITIVE_INFINITY;
  const dist = Array.from({ length: n }, () => new Array(n).fill(INF));
  const next = Array.from({ length: n }, () => new Array(n).fill(-1));
  for (let i = 0; i < n; i += 1) {
    dist[i][i] = 0;
    next[i][i] = i;
  }
  for (const l of ALL_LINKS) {
    const ia = index[l.a];
    const ib = index[l.b];
    if (ia === void 0 || ib === void 0) continue;
    if (l.cost < dist[ia][ib]) {
      dist[ia][ib] = l.cost;
      dist[ib][ia] = l.cost;
      next[ia][ib] = ib;
      next[ib][ia] = ia;
    }
  }
  for (let k = 0; k < n; k += 1) {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (dist[i][k] + dist[k][j] < dist[i][j]) {
          dist[i][j] = dist[i][k] + dist[k][j];
          next[i][j] = next[i][k];
        }
      }
    }
  }
  const g2 = { ids, index, dist, next };
  GRAPH_CACHE.set(key, g2);
  return g2;
}
function shortestPath(g2, from, to) {
  const i = g2.index[from];
  const j = g2.index[to];
  if (i === void 0 || j === void 0) return null;
  if (!Number.isFinite(g2.dist[i][j])) return null;
  const path = [g2.ids[i]];
  let cur = i;
  let guard = 0;
  while (cur !== j && guard < 100) {
    guard += 1;
    cur = g2.next[cur][j];
    if (cur < 0) return null;
    path.push(g2.ids[cur]);
  }
  return path;
}
function linkCostTo(state, playerId, cityId) {
  const my = playerCities(state, playerId);
  if (!my.length) return { cost: 0 };
  const g2 = regionGraph(state.regionsInPlay);
  const ti = g2.index[cityId];
  if (ti === void 0) return { cost: Number.POSITIVE_INFINITY };
  let best = Number.POSITIVE_INFINITY;
  let bestFrom = null;
  for (const c of my) {
    const ci = g2.index[c];
    if (ci === void 0) continue;
    if (g2.dist[ci][ti] < best) {
      best = g2.dist[ci][ti];
      bestFrom = c;
    }
  }
  if (!Number.isFinite(best) || !bestFrom) return { cost: best };
  const path = shortestPath(g2, bestFrom, cityId) ?? void 0;
  return { cost: best, path };
}
function buildQuoteFor(state, playerId, cityId) {
  if (!CITY_BY_ID[cityId]) return null;
  const c = state.cities[cityId];
  if (!c) return null;
  const def = CITY_BY_ID[cityId];
  if (!state.regionsInPlay.includes(def.region)) return null;
  if (c.houses.includes(playerId)) return null;
  const slot = c.houses.length;
  if (slot >= slotLimit(state.step)) return null;
  const link = linkCostTo(state, playerId, cityId);
  if (!Number.isFinite(link.cost)) return null;
  const houseCost = HOUSE_COST[slot];
  const total = houseCost + link.cost;
  const p = getPlayer(state, playerId);
  return { houseCost, linkCost: link.cost, total, slot, affordable: total <= p.money, path: link.path };
}
function activePlayerId(state) {
  if (state.phase === "GAME_OVER") return null;
  if (state.phase === "AUCTION") return state.phase2.auction ? state.phase2.auction.currentBidder : state.phase2.cursor;
  if (state.phase === "AUCTION_DISCARD") return state.pendingDiscardPlant ? state.pendingDiscardPlant.playerId : null;
  if (state.phase === "DISCARD_FUEL") return state.pendingDiscardFuel ? state.pendingDiscardFuel.playerId : null;
  if (state.phase === "BUY_FUEL" || state.phase === "BUILD" || state.phase === "BUREAUCRACY") {
    return state.activeIndex >= 0 ? state.order[state.activeIndex] ?? null : null;
  }
  return null;
}
function nextEligible(state, afterId) {
  const n = state.order.length;
  const start = afterId ? (state.order.indexOf(afterId) + 1) % n : 0;
  for (let i = 0; i < n; i += 1) {
    const id = state.order[(start + i) % n];
    if (!state.phase2.bought.includes(id) && !state.phase2.optedOut.includes(id)) return id;
  }
  return null;
}
function sortOrder(state) {
  const prev = state.order.slice();
  state.order.sort((a, b) => {
    const ca = cityCount(state, a);
    const cb = cityCount(state, b);
    if (cb !== ca) return cb - ca;
    const ha = highestPlant(state, a);
    const hb = highestPlant(state, b);
    if (hb !== ha) return hb - ha;
    return prev.indexOf(a) - prev.indexOf(b);
  });
}
function sortPlayers(players) {
  players.sort((a, b) => a.seat - b.seat);
}
function setup3(ctx) {
  const players = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = players.length;
  if (n < 2 || n > 4) throw new Error("player count must be 2..4");
  const v = PLAYER_COUNT_RULES[n];
  const cfg = normalizeConfig3(ctx.config);
  const rng = createRng(ctx.rngSeed);
  const manualRegions = cfg.regionsMode === "manual" && isValidRegionSelection(cfg.regions, v.regionsInPlay) ? cfg.regions.slice().sort() : null;
  const regionsInPlay = manualRegions ?? pickRegions(v.regionsInPlay, ctx.rngSeed);
  const pool = ALL_PLANTS.map((p) => p.number).filter((num) => !INITIAL_MARKET.includes(num) && num !== TOP_PLANT);
  const shuffled = rng.shuffle(pool);
  const kept = shuffled.slice(v.plantsToRemove);
  const deck = [TOP_PLANT, ...kept];
  const order = rng.shuffle(players.map((p) => p.id));
  const cities = {};
  for (const c of ALL_CITIES) cities[c.id] = { houses: [] };
  const state = {
    config: cfg,
    seed: ctx.rngSeed,
    phase: "AUCTION",
    round: 1,
    step: 1,
    step3Pending: false,
    step3CardInMarket: false,
    order,
    players: players.map((m, i) => ({
      id: m.id,
      nickname: m.nickname,
      seat: i,
      money: 50,
      plants: [],
      fuel: emptyFuel()
    })),
    phase2: { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null },
    pendingDiscardPlant: null,
    pendingDiscardFuel: null,
    activeIndex: -1,
    market: INITIAL_MARKET.slice(),
    deck,
    step3Stash: [],
    fuelMarket: { ...INITIAL_FUEL_MARKET },
    fuelSupply: { ...INITIAL_FUEL_SUPPLY },
    regionsInPlay,
    cities,
    powerResults: {}
  };
  state.phase2.cursor = nextEligible(state, null);
  resolveCursorDefense(state, []);
  return state;
}
function startRound(s, events) {
  s.phase = "AUCTION";
  s.phase2 = { cursor: null, bought: [], optedOut: [], anyBought: false, auction: null, lastWinner: null, lastNominator: null };
  s.pendingDiscardPlant = null;
  s.pendingDiscardFuel = null;
  s.activeIndex = -1;
  s.powerResults = {};
  s.phase2.cursor = nextEligible(s, null);
  resolveCursorDefense(s, events);
  events.push({ type: "ROUND_START", round: s.round, step: s.step, order: s.order.slice(), step3Pending: s.step3Pending });
}
function resolveCursorDefense(s, events) {
  if (s.phase !== "AUCTION" || s.phase2.auction) return;
  let guard = 0;
  while (s.phase === "AUCTION" && !s.phase2.auction && s.phase2.cursor && guard < 12) {
    guard += 1;
    const cid = s.phase2.cursor;
    if (s.round === 1) {
      const p = getPlayer(s, cid);
      const affordable = currentMarket(s).some((num) => num <= p.money);
      if (!affordable) {
        s.phase2.optedOut.push(cid);
        events.push({ type: "AUCTION_PASS", actorId: cid });
        const nx = nextEligible(s, cid);
        if (!nx) {
          endPhase2(s, events);
          return;
        }
        s.phase2.cursor = nx;
        continue;
      }
    }
    break;
  }
}
function finishAuctionTurn(s, events) {
  s.phase = "AUCTION";
  s.pendingDiscardPlant = null;
  s.pendingDiscardFuel = null;
  const winner = s.phase2.lastWinner;
  const nominator = s.phase2.lastNominator;
  let cursor;
  if (winner === nominator) {
    cursor = nextEligible(s, winner);
  } else {
    const nomStill = !!nominator && !s.phase2.bought.includes(nominator) && !s.phase2.optedOut.includes(nominator);
    cursor = nomStill ? nominator : nextEligible(s, nominator);
  }
  if (!cursor) {
    endPhase2(s, events);
    return;
  }
  s.phase2.cursor = cursor;
  resolveCursorDefense(s, events);
}
function resolveAuction(s, events) {
  const a = s.phase2.auction;
  if (!a) return;
  const winner = a.highestBidder;
  const price = a.highestBid;
  const plantNumber = a.plantNumber;
  const nominator = a.nominator;
  const p = getPlayer(s, winner);
  p.money -= price;
  s.market = s.market.filter((num) => num !== plantNumber);
  p.plants.push(plantNumber);
  p.plants.sort((x, y) => x - y);
  s.phase2.bought.push(winner);
  s.phase2.anyBought = true;
  s.phase2.auction = null;
  s.phase2.lastWinner = winner;
  s.phase2.lastNominator = nominator;
  events.push({ type: "PLANT_WON", actorId: winner, plantNumber, price });
  drawPlant(s, "PHASE2", events);
  if (p.plants.length > variantOf(s).maxPlants) {
    s.pendingDiscardPlant = { playerId: winner, newPlantNumber: plantNumber };
    s.phase = "AUCTION_DISCARD";
    return;
  }
  finishAuctionTurn(s, events);
}
function nominate(s, pid, plantNumber, bid2, events) {
  if (s.phase !== "AUCTION" || s.phase2.auction || s.phase2.cursor !== pid) return "NOT_YOUR_TURN";
  if (!currentMarket(s).includes(plantNumber)) return "PLANT_NOT_IN_MARKET";
  const p = getPlayer(s, pid);
  if (!Number.isInteger(bid2) || bid2 < plantNumber) return "BID_TOO_LOW";
  if (bid2 > p.money) return "NOT_ENOUGH_MONEY";
  const eligible = s.order.filter((id) => !s.phase2.bought.includes(id) && !s.phase2.optedOut.includes(id));
  const idx = eligible.indexOf(pid);
  if (idx < 0) return "NOT_ELIGIBLE";
  const ring = eligible.slice(idx).concat(eligible.slice(0, idx));
  const auction = {
    plantNumber,
    nominator: pid,
    highestBid: bid2,
    highestBidder: pid,
    ring,
    currentBidder: ring.length > 1 ? ring[1] : null
  };
  s.phase2.auction = auction;
  events.push({ type: "AUCTION_START", actorId: pid, plantNumber, bid: bid2 });
  if (ring.length === 1) resolveAuction(s, events);
  return null;
}
function bid(s, pid, amount, events) {
  const a = s.phase2.auction;
  if (s.phase !== "AUCTION" || !a || a.currentBidder !== pid) return "NOT_YOUR_TURN";
  if (!Number.isInteger(amount) || amount < a.highestBid + 1) return "BID_TOO_LOW";
  if (amount > getPlayer(s, pid).money) return "NOT_ENOUGH_MONEY";
  a.highestBid = amount;
  a.highestBidder = pid;
  const i = a.ring.indexOf(pid);
  a.currentBidder = a.ring[(i + 1) % a.ring.length];
  events.push({ type: "BID", actorId: pid, plantNumber: a.plantNumber, amount });
  return null;
}
function bidPass(s, pid, events) {
  const a = s.phase2.auction;
  if (s.phase !== "AUCTION" || !a || a.currentBidder !== pid) return "NOT_YOUR_TURN";
  events.push({ type: "BID_PASS", actorId: pid, plantNumber: a.plantNumber });
  const i = a.ring.indexOf(pid);
  if (i >= 0) a.ring.splice(i, 1);
  if (a.ring.length <= 1) {
    resolveAuction(s, events);
    return null;
  }
  a.currentBidder = a.ring[i % a.ring.length];
  return null;
}
function auctionPass(s, pid, events) {
  if (s.phase !== "AUCTION" || s.phase2.auction || s.phase2.cursor !== pid) return "NOT_YOUR_TURN";
  if (s.round === 1) return "FIRST_ROUND_MUST_BID";
  s.phase2.optedOut.push(pid);
  events.push({ type: "AUCTION_PASS", actorId: pid });
  s.phase2.cursor = nextEligible(s, pid);
  if (!s.phase2.cursor) {
    endPhase2(s, events);
    return null;
  }
  resolveCursorDefense(s, events);
  return null;
}
function discardPlant(s, pid, plantNumber, events) {
  const pending = s.pendingDiscardPlant;
  if (s.phase !== "AUCTION_DISCARD" || !pending || pending.playerId !== pid) return "NOT_YOUR_TURN";
  const p = getPlayer(s, pid);
  if (plantNumber === pending.newPlantNumber) return "CANNOT_DISCARD_NEW_PLANT";
  if (!p.plants.includes(plantNumber)) return "PLANT_NOT_OWNED";
  p.plants = p.plants.filter((num) => num !== plantNumber);
  events.push({ type: "PLANT_DISCARDED", actorId: pid, plantNumber });
  s.pendingDiscardPlant = null;
  if (!isStorageFeasible(p.plants, p.fuel)) {
    s.phase = "DISCARD_FUEL";
    s.pendingDiscardFuel = { playerId: pid };
    return null;
  }
  finishAuctionTurn(s, events);
  return null;
}
function discardFuel(s, pid, amounts, events) {
  const pending = s.pendingDiscardFuel;
  if (s.phase !== "DISCARD_FUEL" || !pending || pending.playerId !== pid) return "NOT_YOUR_TURN";
  const p = getPlayer(s, pid);
  const raw = amounts && typeof amounts === "object" ? amounts : {};
  const clean = {};
  let total = 0;
  for (const k of Object.keys(raw)) {
    if (!FUEL_IDS.includes(k)) return "INVALID_FUEL";
    const n = raw[k];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return "INVALID_AMOUNT";
    if (n > p.fuel[k]) return "FUEL_NOT_OWNED";
    if (n > 0) {
      clean[k] = n;
      total += n;
    }
  }
  if (total <= 0) return "NO_FUEL_DISCARDED";
  for (const f of FUEL_IDS) {
    const n = clean[f] ?? 0;
    if (n > 0) {
      p.fuel[f] -= n;
      s.fuelSupply[f] += n;
    }
  }
  events.push({ type: "FUEL_DISCARDED", actorId: pid, fuel: clean });
  if (isStorageFeasible(p.plants, p.fuel)) {
    s.pendingDiscardFuel = null;
    finishAuctionTurn(s, events);
  }
  return null;
}
function endPhase2(s, events) {
  s.phase2.cursor = null;
  s.phase2.auction = null;
  if (s.round > 1 && !s.phase2.anyBought) {
    const lowest = currentMarket(s)[0];
    if (lowest !== void 0) {
      s.market.shift();
      events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "no_purchase" });
      drawPlant(s, "PHASE2", events);
    }
  }
  if (s.step3CardInMarket) {
    applyStep2BeforeStep3(s, "PHASE2", events);
    const lowest = s.market[0];
    if (lowest !== void 0) {
      s.market.shift();
      events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "step3" });
    }
    s.step3CardInMarket = false;
  }
  if (s.round === 1) sortOrder(s);
  s.phase = "BUY_FUEL";
  s.activeIndex = s.order.length - 1;
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: "STEP_CHANGED", step: 3, reason: "step3_card" });
  }
}
function drawPlant(s, context, events) {
  if (s.deck.length) {
    const num = s.deck.shift();
    s.market.push(num);
    s.market.sort((a, b) => a - b);
    events.push({ type: "PLANT_ADDED", plantNumber: num });
    obsoleteLoop(s, context, events);
    return num;
  }
  if (s.step3Pending) return null;
  s.step3Pending = true;
  events.push({ type: "STEP3_CARD_DRAWN", phase: context });
  if (context === "PHASE2") {
    s.step3CardInMarket = true;
    s.deck = createRng(`${s.seed}:step3`).shuffle(s.step3Stash);
    s.step3Stash = [];
    return null;
  }
  s.deck = createRng(`${s.seed}:step3`).shuffle(s.step3Stash);
  s.step3Stash = [];
  applyStep2BeforeStep3(s, context, events);
  const lowest = s.market[0];
  if (lowest !== void 0) {
    s.market.shift();
    events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "step3" });
  }
  if (context === "PHASE4") obsoleteLoop(s, context, events);
  return null;
}
function applyStep2BeforeStep3(s, context, events) {
  if (s.step !== 1) return;
  s.step = 2;
  events.push({ type: "STEP_CHANGED", step: 2, reason: "step2_cities" });
  const lowest = currentMarket(s)[0];
  if (lowest !== void 0) {
    s.market.shift();
    events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "step2" });
    drawPlant(s, context, events);
  }
}
function obsoleteLoop(s, context, events) {
  let guard = 0;
  while (guard < 60) {
    guard += 1;
    const actual = currentMarket(s);
    if (!actual.length) break;
    const lowest = actual[0];
    if (lowest > maxCities(s)) break;
    s.market.shift();
    events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "obsolete" });
    drawPlant(s, context, events);
  }
}
function buyFuel(s, pid, fuel, count, events) {
  if (s.phase !== "BUY_FUEL" || activePlayerId(s) !== pid) return "NOT_YOUR_TURN";
  if (!FUEL_IDS.includes(fuel)) return "INVALID_FUEL";
  const p = getPlayer(s, pid);
  if (!Number.isInteger(count) || count < 1) return "INVALID_AMOUNT";
  if (s.fuelMarket[fuel] < count) return "FUEL_NOT_AVAILABLE";
  const cost = buyCost(fuel, s.fuelMarket[fuel], count);
  if (cost > p.money) return "NOT_ENOUGH_MONEY";
  const nf = { ...p.fuel, [fuel]: p.fuel[fuel] + count };
  if (!isStorageFeasible(p.plants, nf)) return "STORAGE_EXCEEDED";
  p.money -= cost;
  s.fuelMarket[fuel] -= count;
  p.fuel = nf;
  events.push({ type: "FUEL_BOUGHT", actorId: pid, fuel, count, cost });
  return null;
}
function endBuy(s, pid, events) {
  if (s.phase !== "BUY_FUEL" || activePlayerId(s) !== pid) return "NOT_YOUR_TURN";
  s.activeIndex -= 1;
  if (s.activeIndex < 0) {
    s.phase = "BUILD";
    s.activeIndex = s.order.length - 1;
  }
  return null;
}
function buildCity(s, pid, cityId, events) {
  if (s.phase !== "BUILD" || activePlayerId(s) !== pid) return "NOT_YOUR_TURN";
  if (!CITY_BY_ID[cityId]) return "UNKNOWN_CITY";
  const def = CITY_BY_ID[cityId];
  if (!s.regionsInPlay.includes(def.region)) return "REGION_NOT_IN_PLAY";
  const c = s.cities[cityId];
  if (c.houses.includes(pid)) return "CITY_ALREADY_OWNED";
  const slot = c.houses.length;
  if (slot >= slotLimit(s.step)) return "CITY_FULL";
  const link = linkCostTo(s, pid, cityId);
  if (!Number.isFinite(link.cost)) return "CITY_NOT_CONNECTED";
  const houseCost = HOUSE_COST[slot];
  const total = houseCost + link.cost;
  const p = getPlayer(s, pid);
  if (total > p.money) return "NOT_ENOUGH_MONEY";
  p.money -= total;
  c.houses.push(pid);
  events.push({ type: "CITY_BUILT", actorId: pid, cityId, slot, houseCost, linkCost: link.cost, totalCost: total });
  obsoleteLoop(s, "PHASE4", events);
  return null;
}
function endBuild(s, pid, events) {
  if (s.phase !== "BUILD" || activePlayerId(s) !== pid) return "NOT_YOUR_TURN";
  s.activeIndex -= 1;
  if (s.activeIndex < 0) {
    endPhase4(s, events);
    return null;
  }
  return null;
}
function endPhase4(s, events) {
  const v = variantOf(s);
  if (s.players.some((p) => cityCount(s, p.id) >= v.endCities)) {
    gameOver(s, events);
    return;
  }
  if (s.step === 1 && maxCities(s) >= v.step2Cities) {
    s.step = 2;
    events.push({ type: "STEP_CHANGED", step: 2, reason: "step2_cities" });
    const lowest = currentMarket(s)[0];
    if (lowest !== void 0) {
      s.market.shift();
      events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "step2" });
      drawPlant(s, "PHASE4", events);
    }
  }
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: "STEP_CHANGED", step: 3, reason: "step3_card" });
  }
  s.phase = "BUREAUCRACY";
  s.activeIndex = 0;
  s.powerResults = {};
}
function validatePowerPlan(s, p, plan) {
  const used = emptyFuel();
  let raw = 0;
  if (!Array.isArray(plan)) return { code: "INVALID_PLAN", used, raw };
  const seen = /* @__PURE__ */ new Set();
  for (const item of plan) {
    if (!item || typeof item !== "object") return { code: "INVALID_PLAN", used, raw };
    const num = item.plantNumber;
    if (typeof num !== "number" || seen.has(num) || !p.plants.includes(num)) return { code: "PLANT_NOT_OWNED", used, raw };
    seen.add(num);
    const d = PLANT_BY_NUMBER[num];
    if (!d) return { code: "PLANT_NOT_OWNED", used, raw };
    const f = item.fuel && typeof item.fuel === "object" ? item.fuel : {};
    const entries = [];
    for (const k of Object.keys(f)) {
      if (!FUEL_IDS.includes(k)) return { code: "INVALID_FUEL", used, raw };
      const n = f[k];
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return { code: "INVALID_AMOUNT", used, raw };
      if (n > 0) entries.push([k, n]);
    }
    const kind = d.kind;
    if (kind === "eco") {
      if (entries.length) return { code: "ECO_NEEDS_NO_FUEL", used, raw };
    } else if (kind === "hybrid") {
      if (entries.some(([k]) => k !== "fuel_1" && k !== "fuel_2")) return { code: "WRONG_FUEL_TYPE", used, raw };
      const sum = entries.reduce((a, [, n]) => a + n, 0);
      if (sum !== d.fuelCost) return { code: "WRONG_FUEL_AMOUNT", used, raw };
    } else {
      if (entries.length !== 1 || entries[0][0] !== kind || entries[0][1] !== d.fuelCost) {
        return { code: "WRONG_FUEL_TYPE", used, raw };
      }
    }
    for (const [k, n] of entries) used[k] += n;
    raw += d.capacity;
  }
  for (const f of FUEL_IDS) {
    if (used[f] > p.fuel[f]) return { code: "FUEL_NOT_ENOUGH", used, raw };
  }
  return { code: null, used, raw };
}
function power(s, pid, plan, events) {
  if (s.phase !== "BUREAUCRACY" || activePlayerId(s) !== pid) return "NOT_YOUR_TURN";
  const p = getPlayer(s, pid);
  const check = validatePowerPlan(s, p, plan);
  if (check.code) return check.code;
  const cities = cityCount(s, pid);
  const powered = Math.min(check.raw, cities);
  const income = PAYMENT_TABLE[Math.min(powered, 20)];
  for (const f of FUEL_IDS) {
    const n = check.used[f];
    if (n > 0) {
      p.fuel[f] -= n;
      s.fuelSupply[f] += n;
    }
  }
  p.money += income;
  s.powerResults[pid] = { powered, income };
  events.push({
    type: "PLANTS_POWERED",
    actorId: pid,
    plan: plan.map((x) => ({ plantNumber: x.plantNumber, fuel: { ...x.fuel } })),
    powered,
    income
  });
  s.activeIndex += 1;
  if (s.activeIndex >= s.order.length) endPhase5(s, events);
  return null;
}
function endPhase5(s, events) {
  const willDrawStep3 = s.step === 1 && !s.step3Pending && s.deck.length === 0;
  const table = RESTOCK[s.players.length][willDrawStep3 ? 2 : s.step];
  const added = {};
  FUEL_IDS.forEach((f, i) => {
    const add = Math.max(0, Math.min(table[i], FUEL_CAP[f] - s.fuelMarket[f], s.fuelSupply[f]));
    s.fuelMarket[f] += add;
    s.fuelSupply[f] -= add;
    added[f] = add;
  });
  events.push({ type: "MARKET_RESTOCKED", added });
  if (s.step < 3 && !s.step3Pending) {
    const highest = s.market[s.market.length - 1];
    if (highest !== void 0) {
      s.market.pop();
      s.step3Stash.push(highest);
      drawPlant(s, "PHASE5", events);
    }
  } else if (s.step === 3) {
    const lowest = s.market.shift();
    if (lowest !== void 0) events.push({ type: "PLANT_REMOVED", plantNumber: lowest, reason: "end_of_step3_round" });
    if (s.deck.length) drawPlant(s, "PHASE5", events);
  }
  s.round += 1;
  sortOrder(s);
  if (s.step3Pending && s.step < 3) {
    s.step = 3;
    events.push({ type: "STEP_CHANGED", step: 3, reason: "step3_card" });
  }
  startRound(s, events);
}
function computeRankings3(s) {
  const rows = s.players.map((p) => {
    const best = maxPowerable(p.plants, p.fuel);
    const cities = cityCount(s, p.id);
    const powered = Math.min(best.powered, cities);
    return {
      playerId: p.id,
      seat: p.seat,
      powered,
      cities,
      money: p.money,
      plantCount: p.plants.length
    };
  });
  rows.sort((a, b) => b.powered - a.powered || b.money - a.money || b.cities - a.cities || a.seat - b.seat);
  let rank = 0;
  let prev = null;
  const out = [];
  rows.forEach((r, i) => {
    const key = `${r.powered}|${r.money}|${r.cities}`;
    if (key !== prev) {
      rank = i + 1;
      prev = key;
    }
    out.push({
      playerId: r.playerId,
      rank,
      score: r.powered,
      details: { cities: r.cities, money: r.money, plantCount: r.plantCount, powered: r.powered, seat: r.seat }
    });
  });
  return out;
}
function gameOver(s, events) {
  s.phase = "GAME_OVER";
  s.activeIndex = -1;
  const rankings = computeRankings3(s);
  s.rankings = rankings;
  events.push({ type: "GAME_OVER", rankings });
}
function emptyHints() {
  return {
    nominatablePlants: [],
    bidRange: null,
    canPassAuction: false,
    buildable: {},
    fuelBuyCost: { fuel_1: [], fuel_2: [], fuel_3: [], fuel_4: [] },
    autoPowerPlan: [],
    maxPowerable: 0,
    incomePreview: [],
    discardFuelOverflow: 0
  };
}
function hintsFor2(s, viewer) {
  if (!viewer) return emptyHints();
  const h = emptyHints();
  const active = activePlayerId(s);
  const isActive = active === viewer.id;
  if (s.phase === "AUCTION" && isActive) {
    if (s.phase2.auction) {
      if (s.phase2.auction.currentBidder === viewer.id) {
        h.bidRange = { min: s.phase2.auction.highestBid + 1, max: viewer.money };
      }
    } else {
      h.nominatablePlants = currentMarket(s).filter((num) => num <= viewer.money);
      h.canPassAuction = s.round > 1;
    }
  }
  for (const c of ALL_CITIES) {
    const q = buildQuoteFor(s, viewer.id, c.id);
    if (q) h.buildable[c.id] = q;
  }
  for (const f of FUEL_IDS) {
    const list = [];
    const stock = s.fuelMarket[f];
    for (let count = 1; count <= stock; count += 1) {
      const cost = buyCost(f, stock, count);
      if (cost > viewer.money) break;
      const nf = { ...viewer.fuel, [f]: viewer.fuel[f] + count };
      if (!isStorageFeasible(viewer.plants, nf)) break;
      list.push({ count, cost });
    }
    h.fuelBuyCost[f] = list;
  }
  const best = maxPowerable(viewer.plants, viewer.fuel);
  h.autoPowerPlan = best.plan;
  const cities = cityCount(s, viewer.id);
  h.maxPowerable = Math.min(best.powered, cities);
  const maxIncomeCities = Math.min(cities, 20);
  for (let i = 0; i <= maxIncomeCities; i += 1) h.incomePreview.push(PAYMENT_TABLE[i]);
  h.discardFuelOverflow = Math.max(
    0,
    FUEL_IDS.reduce((sum, f) => sum + viewer.fuel[f], 0) - maxStorableFuel(viewer.plants)
  );
  return h;
}
function getValidActions3(state, playerId) {
  if (state.phase === "GAME_OVER") return [];
  if (activePlayerId(state) !== playerId) return [];
  const out = [];
  const p = getPlayer(state, playerId);
  if (state.phase === "AUCTION") {
    const a = state.phase2.auction;
    if (a) {
      if (a.currentBidder === playerId) {
        const min = a.highestBid + 1;
        if (min <= p.money) out.push({ type: "BID", label: `BID:${min}`, action: { type: "BID", amount: min } });
        out.push({ type: "BID_PASS", label: "BID_PASS", action: { type: "BID_PASS" } });
      }
    } else {
      for (const num of currentMarket(state)) {
        if (num <= p.money) {
          out.push({ type: "NOMINATE", label: `NOMINATE:${num}`, action: { type: "NOMINATE", plantNumber: num, bid: num } });
        }
      }
      if (state.round > 1) out.push({ type: "AUCTION_PASS", label: "AUCTION_PASS", action: { type: "AUCTION_PASS" } });
    }
    return out;
  }
  if (state.phase === "AUCTION_DISCARD") {
    const pending = state.pendingDiscardPlant;
    if (pending) {
      for (const num of p.plants) {
        if (num === pending.newPlantNumber) continue;
        out.push({ type: "DISCARD_PLANT", label: `DISCARD_PLANT:${num}`, action: { type: "DISCARD_PLANT", plantNumber: num } });
      }
    }
    return out;
  }
  if (state.phase === "DISCARD_FUEL") {
    const min = minimalFuelDiscard(p.plants, p.fuel);
    if (Object.keys(min).length > 0) {
      out.push({ type: "DISCARD_FUEL", label: "DISCARD_FUEL", action: { type: "DISCARD_FUEL", fuel: min } });
    }
    return out;
  }
  if (state.phase === "BUY_FUEL") {
    for (const f of FUEL_IDS) {
      const stock = state.fuelMarket[f];
      for (let count = 1; count <= stock; count += 1) {
        const cost = buyCost(f, stock, count);
        if (cost > p.money) break;
        const nf = { ...p.fuel, [f]: p.fuel[f] + count };
        if (!isStorageFeasible(p.plants, nf)) break;
        out.push({ type: "BUY_FUEL", label: `BUY_FUEL:${f}:${count}`, action: { type: "BUY_FUEL", fuel: f, count } });
      }
    }
    out.push({ type: "END_BUY", label: "END_BUY", action: { type: "END_BUY" } });
    return out;
  }
  if (state.phase === "BUILD") {
    for (const c of ALL_CITIES) {
      const q = buildQuoteFor(state, playerId, c.id);
      if (q && q.affordable) {
        out.push({ type: "BUILD_CITY", label: `BUILD_CITY:${c.id}`, action: { type: "BUILD_CITY", cityId: c.id } });
      }
    }
    out.push({ type: "END_BUILD", label: "END_BUILD", action: { type: "END_BUILD" } });
    return out;
  }
  if (state.phase === "BUREAUCRACY") {
    const best = maxPowerable(p.plants, p.fuel);
    out.push({ type: "POWER_PLANTS", label: "POWER_PLANTS", action: { type: "POWER_PLANTS", plan: best.plan } });
    return out;
  }
  return out;
}
function getTurnInfo3(state) {
  const active = activePlayerId(state);
  return { round: state.round, phase: state.phase, activePlayerIds: active ? [active] : [] };
}
function fail3(code) {
  return { valid: false, errorCode: code, error: code };
}
function applyAction3(state, playerId, action) {
  if (state.phase === "GAME_OVER") return fail3("GAME_OVER");
  const a = action;
  if (!a || typeof a !== "object" || typeof a.type !== "string") return fail3("BAD_ACTION");
  if (activePlayerId(state) !== playerId) return fail3("NOT_YOUR_TURN");
  const s = structuredClone(state);
  const events = [];
  let err = null;
  switch (a.type) {
    case "NOMINATE":
      if (s.phase !== "AUCTION") return fail3("WRONG_PHASE");
      err = nominate(s, playerId, a.plantNumber, a.bid, events);
      break;
    case "BID":
      if (s.phase !== "AUCTION") return fail3("WRONG_PHASE");
      err = bid(s, playerId, a.amount, events);
      break;
    case "BID_PASS":
      if (s.phase !== "AUCTION") return fail3("WRONG_PHASE");
      err = bidPass(s, playerId, events);
      break;
    case "AUCTION_PASS":
      if (s.phase !== "AUCTION") return fail3("WRONG_PHASE");
      err = auctionPass(s, playerId, events);
      break;
    case "DISCARD_PLANT":
      if (s.phase !== "AUCTION_DISCARD") return fail3("WRONG_PHASE");
      err = discardPlant(s, playerId, a.plantNumber, events);
      break;
    case "DISCARD_FUEL":
      if (s.phase !== "DISCARD_FUEL") return fail3("WRONG_PHASE");
      err = discardFuel(s, playerId, a.fuel, events);
      break;
    case "BUY_FUEL":
      if (s.phase !== "BUY_FUEL") return fail3("WRONG_PHASE");
      err = buyFuel(s, playerId, a.fuel, a.count, events);
      break;
    case "END_BUY":
      if (s.phase !== "BUY_FUEL") return fail3("WRONG_PHASE");
      err = endBuy(s, playerId, events);
      break;
    case "BUILD_CITY":
      if (s.phase !== "BUILD") return fail3("WRONG_PHASE");
      err = buildCity(s, playerId, a.cityId, events);
      break;
    case "END_BUILD":
      if (s.phase !== "BUILD") return fail3("WRONG_PHASE");
      err = endBuild(s, playerId, events);
      break;
    case "POWER_PLANTS":
      if (s.phase !== "BUREAUCRACY") return fail3("WRONG_PHASE");
      err = power(s, playerId, a.plan, events);
      break;
    default:
      return fail3("UNKNOWN_ACTION");
  }
  if (err) return fail3(err);
  sortPlayers(s.players);
  return { valid: true, nextState: s, events };
}
function getPlayerView3(state, viewerId) {
  const viewer = viewerId ? state.players.find((p) => p.id === viewerId) ?? null : null;
  const v = variantOf(state);
  const fuelPrices = {
    fuel_1: state.fuelMarket.fuel_1 > 0 ? unitPrice("fuel_1", state.fuelMarket.fuel_1) : null,
    fuel_2: state.fuelMarket.fuel_2 > 0 ? unitPrice("fuel_2", state.fuelMarket.fuel_2) : null,
    fuel_3: state.fuelMarket.fuel_3 > 0 ? unitPrice("fuel_3", state.fuelMarket.fuel_3) : null,
    fuel_4: state.fuelMarket.fuel_4 > 0 ? unitPrice("fuel_4", state.fuelMarket.fuel_4) : null
  };
  const cities = {};
  for (const cid of Object.keys(state.cities)) cities[cid] = { houses: state.cities[cid].houses.slice() };
  const view = {
    gameId: "grid_core",
    youId: viewer ? viewer.id : "",
    phase: state.phase,
    round: state.round,
    step: state.step,
    step3Pending: state.step3Pending,
    step3CardInMarket: state.step3CardInMarket,
    order: state.order.slice(),
    activePlayerId: activePlayerId(state),
    players: state.players.map((p) => {
      const caps = storageCaps(p.plants);
      return {
        id: p.id,
        nickname: p.nickname,
        seat: p.seat,
        money: p.money,
        plants: p.plants.slice(),
        fuel: { ...p.fuel },
        cities: playerCities(state, p.id),
        maxPlants: v.maxPlants,
        storage: {
          coalOilCap: caps.coalOilCap,
          coalOnlyCap: caps.coalOnlyCap,
          oilOnlyCap: caps.oilOnlyCap,
          garbageCap: caps.garbageCap,
          uraniumCap: caps.uraniumCap
        }
      };
    }),
    market: state.market.slice(),
    deckCount: state.deck.length,
    step3StashCount: state.step3Stash.length,
    fuelMarket: { ...state.fuelMarket },
    fuelSupply: { ...state.fuelSupply },
    fuelPrices,
    cities,
    regionsInPlay: state.regionsInPlay.slice(),
    auction: state.phase2.auction ? { ...state.phase2.auction, ring: state.phase2.auction.ring.slice() } : null,
    phase2: { bought: state.phase2.bought.slice(), optedOut: state.phase2.optedOut.slice() },
    pendingDiscardPlant: state.pendingDiscardPlant ? { ...state.pendingDiscardPlant } : null,
    powerResults: structuredClone(state.powerResults),
    hints: hintsFor2(state, viewer)
  };
  if (state.phase === "DISCARD_FUEL" && state.pendingDiscardFuel) {
    const dp = state.players.find((p) => {
      var _a;
      return p.id === ((_a = state.pendingDiscardFuel) == null ? void 0 : _a.playerId);
    });
    if (dp) view.discardFuelMin = minimalFuelDiscard(dp.plants, dp.fuel);
  }
  if (state.rankings) view.rankings = structuredClone(state.rankings);
  return view;
}
function plantValue(p, num) {
  const d = PLANT_BY_NUMBER[num];
  const totalCap = p.plants.reduce((sum, n) => {
    var _a;
    return sum + (((_a = PLANT_BY_NUMBER[n]) == null ? void 0 : _a.capacity) ?? 0);
  }, 0);
  return d.capacity / (num + 2) + (d.kind === "eco" ? 0.6 : 0) + (d.kind === "hybrid" ? 0.3 : 0) + (d.capacity > totalCap ? 1 : 0);
}
function pickBotAction3(state, playerId) {
  const p = getPlayer(state, playerId);
  const v = variantOf(state);
  if (state.phase === "AUCTION") {
    const a = state.phase2.auction;
    if (a) {
      const d = PLANT_BY_NUMBER[a.plantNumber];
      const limit = Math.min(p.money, Math.floor(a.plantNumber * 1.4) + d.capacity * 2);
      if (a.highestBid + 1 <= limit) return { type: "BID", amount: a.highestBid + 1 };
      return { type: "BID_PASS" };
    }
    const cands = currentMarket(state).filter((num) => num <= p.money).sort((x, y) => plantValue(p, y) - plantValue(p, x) || x - y);
    if (state.round === 1) {
      if (!cands.length) return { type: "AUCTION_PASS" };
      return { type: "NOMINATE", plantNumber: cands[0], bid: cands[0] };
    }
    const best = cands[0];
    if (best !== void 0 && p.money - best >= 15 && (plantValue(p, best) >= 1.2 || p.plants.length < v.maxPlants)) {
      return { type: "NOMINATE", plantNumber: best, bid: best };
    }
    return { type: "AUCTION_PASS" };
  }
  if (state.phase === "AUCTION_DISCARD") {
    const pending = state.pendingDiscardPlant;
    if (!pending) return { type: "END_BUILD" };
    const existing = p.plants.filter((num) => num !== pending.newPlantNumber).sort(
      (x, y) => {
        var _a, _b, _c, _d;
        return (((_a = PLANT_BY_NUMBER[x]) == null ? void 0 : _a.capacity) ?? 0) - (((_b = PLANT_BY_NUMBER[y]) == null ? void 0 : _b.capacity) ?? 0) || (((_c = PLANT_BY_NUMBER[y]) == null ? void 0 : _c.fuelCost) ?? 0) - (((_d = PLANT_BY_NUMBER[x]) == null ? void 0 : _d.fuelCost) ?? 0) || x - y;
      }
    );
    return { type: "DISCARD_PLANT", plantNumber: existing[0] ?? pending.newPlantNumber };
  }
  if (state.phase === "DISCARD_FUEL") {
    return { type: "DISCARD_FUEL", fuel: minimalFuelDiscard(p.plants, p.fuel) };
  }
  if (state.phase === "BUY_FUEL") {
    const need = emptyFuel();
    const sorted = p.plants.slice().sort((x, y) => {
      var _a, _b;
      return (((_a = PLANT_BY_NUMBER[y]) == null ? void 0 : _a.capacity) ?? 0) - (((_b = PLANT_BY_NUMBER[x]) == null ? void 0 : _b.capacity) ?? 0);
    });
    for (const num of sorted) {
      const d = PLANT_BY_NUMBER[num];
      if (!d || d.kind === "eco") continue;
      if (d.kind === "hybrid") {
        const coalCheaper = state.fuelMarket.fuel_1 > 0 && (state.fuelMarket.fuel_2 <= 0 || unitPrice("fuel_1", state.fuelMarket.fuel_1) <= unitPrice("fuel_2", state.fuelMarket.fuel_2));
        need[coalCheaper ? "fuel_1" : "fuel_2"] += d.fuelCost;
      } else {
        need[d.kind] += d.fuelCost;
      }
    }
    const cities = cityCount(state, playerId);
    const reserve = cities >= 1 && cities < v.endCities ? 10 : 0;
    for (const f of FUEL_IDS) {
      const missing = need[f] - p.fuel[f];
      if (missing <= 0 || state.fuelMarket[f] <= 0) continue;
      for (let c = Math.min(missing, state.fuelMarket[f]); c >= 1; c -= 1) {
        const cost = buyCost(f, state.fuelMarket[f], c);
        const nf = { ...p.fuel, [f]: p.fuel[f] + c };
        if (cost <= p.money - reserve && isStorageFeasible(p.plants, nf)) {
          return { type: "BUY_FUEL", fuel: f, count: c };
        }
      }
    }
    if (p.money >= 30) {
      const order = FUEL_IDS.filter((f) => state.fuelMarket[f] > 0).sort(
        (x, y) => unitPrice(x, state.fuelMarket[x]) - unitPrice(y, state.fuelMarket[y])
      );
      for (const f of order) {
        const nf = { ...p.fuel, [f]: p.fuel[f] + 1 };
        if (unitPrice(f, state.fuelMarket[f]) <= p.money && isStorageFeasible(p.plants, nf)) {
          return { type: "BUY_FUEL", fuel: f, count: 1 };
        }
      }
    }
    return { type: "END_BUY" };
  }
  if (state.phase === "BUILD") {
    const quotes = ALL_CITIES.map((c) => ({ cityId: c.id, q: buildQuoteFor(state, playerId, c.id) })).filter((x) => !!x.q && x.q.affordable).sort((a, b) => a.q.total - b.q.total || a.cityId.localeCompare(b.cityId));
    if (!quotes.length) return { type: "END_BUILD" };
    const pick = quotes[0];
    if (cityCount(state, playerId) >= 3 && p.money - pick.q.total < 10) return { type: "END_BUILD" };
    return { type: "BUILD_CITY", cityId: pick.cityId };
  }
  if (state.phase === "BUREAUCRACY") {
    return { type: "POWER_PLANTS", plan: maxPowerable(p.plants, p.fuel).plan };
  }
  return { type: "AUCTION_PASS" };
}
function checkGameEnd3(state) {
  if (state.phase !== "GAME_OVER") return { ended: false };
  return { ended: true, rankings: state.rankings ?? computeRankings3(state) };
}
var meta3 = {
  id: GAME_ID3,
  minPlayers: 2,
  maxPlayers: 4,
  defaultSkinId: DEFAULT_SKIN_ID3,
  defaultConfig: { ...DEFAULT_CONFIG3 },
  configOptions: {
    turnTimeoutSeconds: VALID_TIMEOUTS3,
    regionSelection: {
      optionKey: "regions",
      modeKey: "regionsMode",
      items: REGION_IDS,
      adjacency: REGION_ADJACENCY,
      countByPlayers: Object.fromEntries(Object.entries(PLAYER_COUNT_RULES).map(([n, rule]) => [n, rule.regionsInPlay]))
    }
  }
};
var gridCorePlugin = {
  meta: meta3,
  normalizeConfig: normalizeConfig3,
  setup: setup3,
  getTurnInfo: getTurnInfo3,
  getValidActions: getValidActions3,
  applyAction: applyAction3,
  getPlayerView: getPlayerView3,
  checkGameEnd: checkGameEnd3,
  pickBotAction: pickBotAction3
};

// src/online/room-core.ts
var ROOM_GAME_PLUGINS = {
  gems_core: gemsCorePlugin,
  gizmos_core: gizmosCorePlugin,
  grid_core: gridCorePlugin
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
  const meta4 = G && G.meta || {};
  const defaults = { ...meta4 && meta4.defaultConfig || {} };
  const options = meta4 && meta4.configOptions || {};
  const out = { ...defaults, ...base || {} };
  if (raw && typeof raw === "object") {
    for (const key of Object.keys(options)) {
      const allowed = options[key];
      const val = raw[key];
      if (Array.isArray(allowed) && allowed.indexOf(val) >= 0) out[key] = val;
    }
    const rs = options.regionSelection;
    if (rs && typeof rs === "object") {
      const modeKey = typeof rs.modeKey === "string" && rs.modeKey ? rs.modeKey : "";
      const optionKey = typeof rs.optionKey === "string" && rs.optionKey ? rs.optionKey : "";
      const items = Array.isArray(rs.items) ? rs.items.map(String) : [];
      if (modeKey && raw[modeKey] !== void 0) {
        const mv = raw[modeKey];
        if (mv === "auto" || mv === "manual") out[modeKey] = mv;
      }
      if (optionKey && raw[optionKey] !== void 0) {
        const arr = Array.isArray(raw[optionKey]) ? raw[optionKey] : [];
        const picked = [];
        for (const r of arr) {
          const s = String(r);
          if (items.indexOf(s) >= 0 && picked.indexOf(s) < 0) picked.push(s);
        }
        picked.sort((a, b) => items.indexOf(a) - items.indexOf(b));
        out[optionKey] = picked.slice(0, 8);
      }
      if (modeKey && optionKey && out[modeKey] === "auto") out[optionKey] = [];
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
    const meta4 = G.meta || {};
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
    const minPlayers = typeof meta4.minPlayers === "number" ? meta4.minPlayers : 2;
    const maxPlayers = typeof meta4.maxPlayers === "number" ? meta4.maxPlayers : 4;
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
      configOptions: { ...meta4.configOptions || {} },
      chat: Array.isArray(doc.chat) ? doc.chat.slice(-30) : []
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
          const meta4 = G.meta || {};
          const minP = typeof meta4.minPlayers === "number" ? meta4.minPlayers : 2;
          const maxP = typeof meta4.maxPlayers === "number" ? meta4.maxPlayers : 4;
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
      case "chat": {
        if (!code0) return deny("BAD_CODE");
        const text = sanitizeText(data.text, 60);
        if (!text) return deny("EMPTY_CHAT");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (doc.status === "ended") return { save: false, response: deny("ROOM_ENDED") };
          const list = Array.isArray(doc.chat) ? doc.chat : [];
          const nextId = list.length ? list[list.length - 1].id + 1 : 1;
          const item = { id: nextId, pid: m.pid, nickname: m.nickname, text, ts: t };
          doc.chat = list.concat(item).slice(-40);
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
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
