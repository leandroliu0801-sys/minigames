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
  ISLAND_ROLE_AVATARS: () => ISLAND_ROLE_AVATARS,
  OFFLINE_GRACE_FALLBACK_MS: () => OFFLINE_GRACE_FALLBACK_MS,
  PRESENCE_SAVE_MS: () => PRESENCE_SAVE_MS,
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
var VALID_DIFFICULTIES = ["easy", "normal", "hard"];
var DEFAULT_DIFFICULTY = "normal";
var DEFAULT_CONFIG = { targetPoints: 15, turnTimeoutSeconds: 120, difficulty: DEFAULT_DIFFICULTY };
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
  const df = String(r.difficulty ?? "");
  return {
    targetPoints: VALID_TARGET_POINTS.includes(tp) ? tp : DEFAULT_CONFIG.targetPoints,
    turnTimeoutSeconds: VALID_TIMEOUTS.includes(tt) ? tt : DEFAULT_CONFIG.turnTimeoutSeconds,
    difficulty: VALID_DIFFICULTIES.includes(df) ? df : DEFAULT_CONFIG.difficulty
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
function canActInMain(state, p) {
  if (BONUS_RESOURCE_IDS.some((id) => state.bank[id] >= 1)) return true;
  if (p.reservedCards.length < MAX_RESERVED) {
    for (const tier of TIER_IDS) {
      if (state.decks[tier].length > 0 || state.boardCards[tier].some((c) => c !== null)) return true;
    }
  }
  for (const tier of TIER_IDS) {
    for (const card of state.boardCards[tier]) {
      if (card && paymentFor(card, p).status !== "no") return true;
    }
  }
  for (const r of p.reservedCards) {
    if (paymentFor(r.card, p).status !== "no") return true;
  }
  return false;
}
function endTurn(state, p, events) {
  state.eligiblePatronIds = null;
  if (p.points >= state.config.targetPoints && !state.finalRoundTriggered) {
    state.finalRoundTriggered = true;
    events.push({ type: "FINAL_ROUND", actorId: p.id, score: p.points });
  }
  const n = state.players.length;
  const nextSeat = (state.currentSeat + 1) % n;
  let seat = nextSeat;
  let skipped = false;
  while (!canActInMain(state, state.players[seat])) {
    if (seat === state.startingSeat) {
      if (state.finalRoundTriggered) {
        state.phase = "GAME_OVER";
        events.push({ type: "GAME_OVER" });
        return;
      }
      state.round += 1;
    }
    seat = (seat + 1) % n;
    skipped = true;
    if (seat === nextSeat) {
      state.phase = "GAME_OVER";
      events.push({ type: "GAME_OVER" });
      return;
    }
  }
  if (!skipped && nextSeat === state.startingSeat) {
    if (state.finalRoundTriggered) {
      state.phase = "GAME_OVER";
      events.push({ type: "GAME_OVER" });
      return;
    }
    state.round += 1;
  }
  state.currentSeat = seat;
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
function simulateAction(state, playerId, action) {
  const r = applyAction(state, playerId, action);
  return r.valid && r.nextState ? r.nextState : null;
}
function evalGemsPosition(state, pId) {
  const p = state.players.find((x) => x.id === pId);
  if (!p) return -1e9;
  const b = computeBonuses(p);
  let score = p.points * 100;
  if (state.phase === "CHOOSE_PATRON" && currentPlayer(state).id === pId) {
    let bestPt = 0;
    for (const id of state.eligiblePatronIds ?? []) {
      const pt = state.patrons.find((x) => x.id === id);
      if (pt) bestPt = Math.max(bestPt, pt.points);
    }
    score += bestPt * 100;
  }
  for (const pt of state.patrons) {
    if (state.phase === "CHOOSE_PATRON" && (state.eligiblePatronIds ?? []).includes(pt.id)) continue;
    let missing = 0;
    for (const c of BONUS_RESOURCE_IDS) missing += Math.max(0, (pt.requirements[c] ?? 0) - b[c]);
    score += pt.points * (missing === 0 ? 60 : 26 / (1 + missing));
  }
  let bestTarget = 0;
  let rest = 0;
  const consider = (card, weight = 1) => {
    const rawCost = BONUS_RESOURCE_IDS.reduce((s, c) => s + Math.max(0, (card.cost[c] ?? 0) - b[c]), 0);
    const have = BONUS_RESOURCE_IDS.reduce(
      (s, c) => s + Math.min(p.resources[c] ?? 0, Math.max(0, (card.cost[c] ?? 0) - b[c])),
      0
    );
    const deficit2 = Math.max(0, rawCost - have - (p.resources.wild ?? 0));
    const worth = card.points * 10 + 7;
    const est = worth * (deficit2 === 0 ? 1.15 : 1) / (1 + deficit2 * 1.15) * weight;
    if (est > bestTarget) {
      rest += bestTarget * 0.3;
      bestTarget = est;
    } else rest += est * 0.3;
  };
  for (const tier of TIER_IDS) for (const card of state.boardCards[tier]) if (card) consider(card);
  for (const r of p.reservedCards) consider(r.card, 0.55);
  score += (bestTarget + rest) * 1;
  score += BONUS_RESOURCE_IDS.reduce((s, c) => s + b[c], 0) * 22;
  score += (p.resources.wild ?? 0) * 5;
  for (const c of BONUS_RESOURCE_IDS) {
    const n = p.resources[c] ?? 0;
    score += Math.min(n, 2) * 1.5 + Math.max(0, Math.min(n, 3) - 2) * 0.6;
  }
  const total = totalResources(p);
  if (total >= 10) score -= (total - 9) * 4;
  score -= p.reservedCards.length * 2.5;
  return score;
}
function opponentThreat(state, pId) {
  let worst = 0;
  let sum = 0;
  for (const o of state.players) {
    if (o.id === pId) continue;
    let t = 0;
    for (const tier of TIER_IDS) {
      for (const card of state.boardCards[tier]) {
        if (!card || paymentFor(card, o).status === "no") continue;
        t = Math.max(t, card.points * 12 + 6);
      }
    }
    const ob = computeBonuses(o);
    for (const pt of state.patrons) {
      let missing = 0;
      for (const c of BONUS_RESOURCE_IDS) missing += Math.max(0, (pt.requirements[c] ?? 0) - ob[c]);
      if (missing === 0) t += pt.points * 55;
      else if (missing === 1) t += pt.points * 8;
    }
    worst = Math.max(worst, t);
    sum += t;
  }
  return worst + sum * 0.2;
}
function settleOwnForced(state, pId) {
  let s = state;
  for (let i = 0; i < 4; i++) {
    if (s.phase === "DISCARD_RESOURCES" && currentPlayer(s).id === pId) {
      const cur = currentPlayer(s);
      const r = applyAction(s, pId, botDiscardSmart(s, cur));
      if (!r.valid || !r.nextState) break;
      s = r.nextState;
    } else if (s.phase === "CHOOSE_PATRON" && currentPlayer(s).id === pId) {
      const id = botChoosePatron(s);
      if (!id) break;
      const r = applyAction(s, pId, { type: "CHOOSE_PATRON", patronId: id });
      if (!r.valid || !r.nextState) break;
      s = r.nextState;
    } else break;
  }
  return s;
}
function botChoosePatron(state) {
  const ids = state.eligiblePatronIds ?? [];
  if (!ids.length) return null;
  let bestId = ids[0];
  let bestPts = -1;
  for (const id of ids) {
    const pt = state.patrons.find((x) => x.id === id);
    const pts = pt ? pt.points : 0;
    if (pts > bestPts) {
      bestPts = pts;
      bestId = id;
    }
  }
  return bestId;
}
function botDiscardSmart(state, p) {
  const excess = totalResources(p) - HAND_LIMIT;
  const need = needScore(state, p);
  const order = [...BONUS_RESOURCE_IDS].sort(
    (a, b) => p.resources[b] - need[b] * 3 - (p.resources[a] - need[a] * 3)
  );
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
function botMainActionSmart(state, p, difficulty) {
  const level = difficulty === "hard" ? 3 : 2;
  const valid = getValidActions(state, p.id).filter(
    (v) => v.action.type !== "DISCARD" && v.action.type !== "CHOOSE_PATRON"
  );
  const candidates = [];
  for (const v of valid) {
    let sc;
    let th;
    if (v.action.type === "RESERVE_DECK") {
      sc = evalGemsPosition(state, p.id) + (state.bank.wild > 0 ? 5 : 0) - 3.5;
      th = level >= 3 ? opponentThreat(state, p.id) : 0;
    } else {
      const raw = simulateAction(state, p.id, v.action);
      if (!raw) continue;
      const ns = settleOwnForced(raw, p.id);
      sc = evalGemsPosition(ns, p.id);
      th = level >= 3 ? opponentThreat(ns, p.id) : 0;
    }
    sc += v.action.type === "BUY_BOARD" || v.action.type === "BUY_RESERVED" ? 1.5 : v.action.type === "TAKE_THREE" || v.action.type === "TAKE_TWO" ? 0.8 : 0.2;
    candidates.push({ action: v.action, score: sc, threat: th });
  }
  if (!candidates.length) return botMainAction(state, p);
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (level >= 2) {
    if (level === 2) {
      let h = 2166136261;
      const key = `${p.id}|${p.points}|${totalResources(p)}|${p.reservedCards.length}|${p.resources.wild ?? 0}|${p.resources.res_1 ?? 0}|${p.resources.res_2 ?? 0}|${p.resources.res_3 ?? 0}|${p.resources.res_4 ?? 0}|${p.resources.res_5 ?? 0}`;
      for (let i = 0; i < key.length; i++) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      const bl = 8;
      if (bl > 0 && (h >>> 0) % bl === 0 && candidates.length > 1) {
        const margin = 12;
        const pool = candidates.slice(1).filter((c) => c.score >= best.score - margin);
        if (pool.length) return pool[(h >>> 4) % pool.length].action;
      }
    } else {
      const tolerance = Math.max(3, Math.abs(best.score) * 0.025);
      let pick = best;
      for (const c of candidates) {
        if (c.score < best.score - tolerance) break;
        if (c.threat < pick.threat) pick = c;
      }
      return pick.action;
    }
  }
  return best.action;
}
function pickBotAction(state, playerId) {
  var _a;
  const p = currentPlayer(state);
  if (p.id !== playerId) throw new Error("not bot turn");
  const difficulty = ((_a = state.config) == null ? void 0 : _a.difficulty) ?? DEFAULT_DIFFICULTY;
  if (state.phase === "DISCARD_RESOURCES") return difficulty === "easy" ? botDiscard(state, p) : botDiscardSmart(state, p);
  if (state.phase === "CHOOSE_PATRON") {
    const id = difficulty === "easy" ? (state.eligiblePatronIds ?? [])[0] : botChoosePatron(state);
    if (!id) throw new Error("no eligible patron");
    return { type: "CHOOSE_PATRON", patronId: id };
  }
  let action = difficulty === "easy" ? botMainAction(state, p) : botMainActionSmart(state, p, difficulty);
  if (!action) {
    const va = getValidActions(state, p.id);
    action = va.length ? va[0].action : null;
  }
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
    turnTimeoutSeconds: VALID_TIMEOUTS,
    difficulty: VALID_DIFFICULTIES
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
var VALID_DIFFICULTIES2 = ["easy", "normal", "hard"];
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
    difficulty: VALID_DIFFICULTIES2.includes(df) ? df : DEFAULT_CONFIG2.difficulty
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
    difficulty: VALID_DIFFICULTIES2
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
var VALID_DIFFICULTIES3 = ["easy", "normal", "hard"];
var DEFAULT_DIFFICULTY2 = "normal";
var DEFAULT_CONFIG3 = {
  mapId: "usa",
  turnTimeoutSeconds: 120,
  twoPlayerVariant: "classic",
  regionsMode: "auto",
  regions: [],
  difficulty: DEFAULT_DIFFICULTY2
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
  const df = String(r.difficulty ?? "");
  return {
    mapId: "usa",
    turnTimeoutSeconds: VALID_TIMEOUTS3.includes(tt) ? tt : DEFAULT_CONFIG3.turnTimeoutSeconds,
    twoPlayerVariant: "classic",
    regionsMode: manual ? "manual" : "auto",
    regions: manual ? normalizeRegions(r.regions) : [],
    difficulty: VALID_DIFFICULTIES3.includes(df) ? df : DEFAULT_CONFIG3.difficulty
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
function pickBotActionEasy(state, playerId) {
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
function plantWorthSmart(state, p, num, level) {
  const d = PLANT_BY_NUMBER[num];
  if (!d) return 0;
  const cities = cityCount(state, p.id);
  const totalCap = p.plants.reduce((s, n) => {
    var _a;
    return s + (((_a = PLANT_BY_NUMBER[n]) == null ? void 0 : _a.capacity) ?? 0);
  }, 0);
  let worth = d.capacity * 3.2;
  if (d.kind === "eco") worth += 3;
  else if (d.kind === "hybrid") worth += 1.5;
  else worth -= d.fuelCost * 0.5;
  if (d.capacity > totalCap) worth += 1.6;
  if (cities > 0 && totalCap >= cities + 2) worth -= 1.2;
  if (state.step === 3 && d.kind === "eco") worth += 1;
  if (level >= 3) {
    const px = d.kind === "eco" ? 0 : d.kind === "hybrid" ? 1 : state.fuelMarket[d.kind] > 0 ? unitPrice(d.kind, state.fuelMarket[d.kind]) : 8;
    worth -= px * 0.25 * d.fuelCost;
  }
  return worth;
}
function smartBidCeiling(state, p, num, level) {
  const worth = plantWorthSmart(state, p, num, level);
  const reserve = p.plants.length === 0 ? 1 : level >= 3 ? 10 : 8;
  const moneyCap = Math.max(0, p.money - reserve);
  const worthCap = Math.floor(worth * (level >= 3 ? 1.75 : 1.9));
  return Math.min(moneyCap, worthCap);
}
function openNeighborCount(state, cityId) {
  var _a;
  let n = 0;
  for (const l of ALL_LINKS) {
    const other = l.a === cityId ? l.b : l.b === cityId ? l.a : null;
    if (!other) continue;
    const houses = ((_a = state.cities[other]) == null ? void 0 : _a.houses) ?? [];
    if (!houses.length) n += 1;
  }
  return n;
}
function pickBotAction3(state, playerId) {
  var _a;
  const difficulty = ((_a = state.config) == null ? void 0 : _a.difficulty) ?? DEFAULT_DIFFICULTY2;
  if (difficulty === "easy") return pickBotActionEasy(state, playerId);
  const level = difficulty === "hard" ? 3 : 2;
  const p = getPlayer(state, playerId);
  const v = variantOf(state);
  const cities = cityCount(state, playerId);
  if (state.phase === "AUCTION") {
    const a = state.phase2.auction;
    if (a) {
      const limit = smartBidCeiling(state, p, a.plantNumber, level);
      if (a.highestBidder === p.id) return { type: "BID_PASS" };
      const next = a.highestBid + 1;
      if (next <= limit && next <= p.money) return { type: "BID", amount: next };
      return { type: "BID_PASS" };
    }
    const reserve = p.plants.length === 0 ? 1 : level >= 3 ? 10 : 8;
    const scored = currentMarket(state).filter((num) => num <= p.money - reserve).map((num) => ({ num, score: plantWorthSmart(state, p, num, level) - num * 0.35 })).sort((x, y) => y.score - x.score || x.num - y.num);
    if (state.round === 1) {
      if (!scored.length) {
        const fallback = currentMarket(state).filter((num) => num <= p.money).sort((x, y) => plantWorthSmart(state, p, y, level) - plantWorthSmart(state, p, x, level) || x - y);
        if (!fallback.length) return { type: "AUCTION_PASS" };
        return { type: "NOMINATE", plantNumber: fallback[0], bid: fallback[0] };
      }
      return { type: "NOMINATE", plantNumber: scored[0].num, bid: scored[0].num };
    }
    const best = scored[0];
    if (best && best.score >= 2.2 && (p.plants.length < v.maxPlants || best.score >= 4.5)) {
      return { type: "NOMINATE", plantNumber: best.num, bid: best.num };
    }
    return { type: "AUCTION_PASS" };
  }
  if (state.phase === "AUCTION_DISCARD") {
    const pending = state.pendingDiscardPlant;
    if (!pending) return { type: "END_BUILD" };
    const existing = p.plants.filter((num) => num !== pending.newPlantNumber).sort(
      (x, y) => {
        var _a2, _b;
        return plantWorthSmart(state, p, x, level) - plantWorthSmart(state, p, y, level) || (((_a2 = PLANT_BY_NUMBER[x]) == null ? void 0 : _a2.capacity) ?? 0) - (((_b = PLANT_BY_NUMBER[y]) == null ? void 0 : _b.capacity) ?? 0) || x - y;
      }
    );
    return { type: "DISCARD_PLANT", plantNumber: existing[0] ?? pending.newPlantNumber };
  }
  if (state.phase === "DISCARD_FUEL") {
    return { type: "DISCARD_FUEL", fuel: minimalFuelDiscard(p.plants, p.fuel) };
  }
  if (state.phase === "BUY_FUEL") {
    const sorted = p.plants.slice().sort((x, y) => {
      var _a2, _b;
      return (((_a2 = PLANT_BY_NUMBER[y]) == null ? void 0 : _a2.capacity) ?? 0) - (((_b = PLANT_BY_NUMBER[x]) == null ? void 0 : _b.capacity) ?? 0);
    });
    const need = emptyFuel();
    let capSum = 0;
    for (const num of sorted) {
      const d = PLANT_BY_NUMBER[num];
      if (!d) continue;
      if (cities > 0 && capSum >= cities) break;
      capSum += d.capacity;
      if (d.kind === "eco") continue;
      if (d.kind === "hybrid") {
        const coalCheaper = state.fuelMarket.fuel_1 > 0 && (state.fuelMarket.fuel_2 <= 0 || unitPrice("fuel_1", state.fuelMarket.fuel_1) <= unitPrice("fuel_2", state.fuelMarket.fuel_2));
        need[coalCheaper ? "fuel_1" : "fuel_2"] += d.fuelCost;
      } else {
        need[d.kind] += d.fuelCost;
      }
    }
    const reserve = cities >= 1 && cities < v.endCities ? 10 : 0;
    const units = [];
    for (const f of FUEL_IDS) {
      const missing = need[f] - p.fuel[f];
      for (let i = 0; i < Math.min(missing, state.fuelMarket[f]); i += 1) {
        units.push({ f, price: unitPrice(f, state.fuelMarket[f] - i) });
      }
    }
    units.sort((a, b) => a.price - b.price);
    const fuelNow = { ...p.fuel };
    const bought = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    let money = p.money - reserve;
    for (const u of units) {
      if (u.price > money) continue;
      const nf = { ...fuelNow, [u.f]: fuelNow[u.f] + 1 };
      if (!isStorageFeasible(p.plants, nf)) continue;
      fuelNow[u.f] += 1;
      money -= u.price;
      bought[u.f] += 1;
    }
    for (const f of FUEL_IDS) {
      if (bought[f] > 0) return { type: "BUY_FUEL", fuel: f, count: bought[f] };
    }
    const extraCap = level >= 3 ? 2 : 1;
    const cheapMax = level >= 3 ? 6 : 5;
    const keepMoney = Math.max(reserve, 15);
    const order = FUEL_IDS.filter((f) => state.fuelMarket[f] > 0).sort(
      (x, y) => unitPrice(x, state.fuelMarket[x]) - unitPrice(y, state.fuelMarket[y])
    );
    for (const f of order) {
      if (unitPrice(f, state.fuelMarket[f]) > cheapMax) continue;
      let count = 0;
      let nf = { ...p.fuel };
      let cost = 0;
      while (count < extraCap && count < state.fuelMarket[f]) {
        const px = unitPrice(f, state.fuelMarket[f] - count);
        const attempt = { ...nf, [f]: nf[f] + 1 };
        if (cost + px > p.money - keepMoney) break;
        if (!isStorageFeasible(p.plants, attempt)) break;
        nf = attempt;
        cost += px;
        count += 1;
      }
      if (count > 0) return { type: "BUY_FUEL", fuel: f, count };
    }
    return { type: "END_BUY" };
  }
  if (state.phase === "BUILD") {
    const scoredQuotes = ALL_CITIES.map((c) => ({ cityId: c.id, q: buildQuoteFor(state, playerId, c.id) })).filter((x) => !!x.q && x.q.affordable).map((x) => ({
      ...x,
      sortKey: level >= 3 ? x.q.total - 0.6 * openNeighborCount(state, x.cityId) : x.q.total
    })).sort((a, b) => a.sortKey - b.sortKey || a.q.total - b.q.total || a.cityId.localeCompare(b.cityId));
    if (!scoredQuotes.length) return { type: "END_BUILD" };
    const pick = scoredQuotes[0];
    const nextCount = cities + 1;
    const endgamePush = nextCount >= v.endCities || level >= 3 && nextCount >= v.endCities - 1;
    const keep = level >= 3 ? 8 : 6;
    if (!endgamePush && cities >= 2 && p.money - pick.q.total < keep) return { type: "END_BUILD" };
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
    difficulty: VALID_DIFFICULTIES3,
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

// ../../packages/games/habitat-core/src/data.ts
var GAME_ID4 = "habitat_core";
var DEFAULT_SKIN_ID4 = "cat_patisserie";
var MIN_PLAYERS2 = 2;
var MAX_PLAYERS2 = 4;
var TERR_IDS = ["terr_grey", "terr_blue", "terr_brown", "terr_green", "terr_yellow", "terr_red"];
var TERR_COUNTS = { terr_grey: 23, terr_blue: 23, terr_brown: 21, terr_green: 19, terr_yellow: 19, terr_red: 15 };
var BOARD_SIDES = ["river", "island"];
var RIVER_CELLS = [
  { id: "cell_A1", q: 0, r: 0, x: 0, y: 0 },
  { id: "cell_A2", q: 0, r: 1, x: 64.0859, y: 0 },
  { id: "cell_A3", q: 0, r: 2, x: 128.1718, y: 0 },
  { id: "cell_A4", q: 0, r: 3, x: 192.2576, y: 0 },
  { id: "cell_A5", q: 0, r: 4, x: 256.3435, y: 0 },
  { id: "cell_B1", q: 1, r: 0, x: 32.0429, y: 55.5 },
  { id: "cell_B2", q: 1, r: 1, x: 96.1288, y: 55.5 },
  { id: "cell_B3", q: 1, r: 2, x: 160.2147, y: 55.5 },
  { id: "cell_B4", q: 1, r: 3, x: 224.3006, y: 55.5 },
  { id: "cell_C1", q: 2, r: -1, x: 0, y: 111 },
  { id: "cell_C2", q: 2, r: 0, x: 64.0859, y: 111 },
  { id: "cell_C3", q: 2, r: 1, x: 128.1718, y: 111 },
  { id: "cell_C4", q: 2, r: 2, x: 192.2576, y: 111 },
  { id: "cell_C5", q: 2, r: 3, x: 256.3435, y: 111 },
  { id: "cell_D1", q: 3, r: -1, x: 32.0429, y: 166.5 },
  { id: "cell_D2", q: 3, r: 0, x: 96.1288, y: 166.5 },
  { id: "cell_D3", q: 3, r: 1, x: 160.2147, y: 166.5 },
  { id: "cell_D4", q: 3, r: 2, x: 224.3006, y: 166.5 },
  { id: "cell_E1", q: 4, r: -2, x: 0, y: 222 },
  { id: "cell_E2", q: 4, r: -1, x: 64.0859, y: 222 },
  { id: "cell_E3", q: 4, r: 0, x: 128.1718, y: 222 },
  { id: "cell_E4", q: 4, r: 1, x: 192.2576, y: 222 },
  { id: "cell_E5", q: 4, r: 2, x: 256.3435, y: 222 }
];
var ISLAND_CELLS = [
  { id: "cell_A1", q: 0, r: 0, x: 0, y: 0 },
  { id: "cell_A2", q: 0, r: 1, x: 64.0859, y: 0 },
  { id: "cell_A3", q: 0, r: 2, x: 128.1718, y: 0 },
  { id: "cell_A4", q: 0, r: 3, x: 192.2576, y: 0 },
  { id: "cell_B1", q: 1, r: 0, x: 32.0429, y: 55.5 },
  { id: "cell_B2", q: 1, r: 1, x: 96.1288, y: 55.5 },
  { id: "cell_B3", q: 1, r: 2, x: 160.2147, y: 55.5 },
  { id: "cell_C1", q: 2, r: -1, x: 0, y: 111 },
  { id: "cell_C2", q: 2, r: 0, x: 64.0859, y: 111 },
  { id: "cell_C3", q: 2, r: 1, x: 128.1718, y: 111 },
  { id: "cell_C4", q: 2, r: 2, x: 192.2576, y: 111 },
  { id: "cell_D1", q: 3, r: -1, x: 32.0429, y: 166.5 },
  { id: "cell_D2", q: 3, r: 0, x: 96.1288, y: 166.5 },
  { id: "cell_D3", q: 3, r: 1, x: 160.2147, y: 166.5 },
  { id: "cell_E1", q: 4, r: -2, x: 0, y: 222 },
  { id: "cell_E2", q: 4, r: -1, x: 64.0859, y: 222 },
  { id: "cell_E3", q: 4, r: 0, x: 128.1718, y: 222 },
  { id: "cell_E4", q: 4, r: 1, x: 192.2576, y: 222 },
  { id: "cell_F1", q: 5, r: -2, x: 32.0429, y: 277.5 },
  { id: "cell_F2", q: 5, r: -1, x: 96.1288, y: 277.5 },
  { id: "cell_F3", q: 5, r: 0, x: 160.2147, y: 277.5 },
  { id: "cell_G1", q: 6, r: -3, x: 0, y: 333 },
  { id: "cell_G2", q: 6, r: -2, x: 64.0859, y: 333 },
  { id: "cell_G3", q: 6, r: -1, x: 128.1718, y: 333 },
  { id: "cell_G4", q: 6, r: 0, x: 192.2576, y: 333 }
];
var BOARD_CELLS = { river: RIVER_CELLS, island: ISLAND_CELLS };
var BOARD_CELL_IDS = {
  river: RIVER_CELLS.map((c) => c.id),
  island: ISLAND_CELLS.map((c) => c.id)
};
var qrKey = (q, r) => `${q},${r}`;
var BOARD_CELL_BY_QR = {
  river: {
    "0,0": { id: "cell_A1", q: 0, r: 0, x: 0, y: 0 },
    "0,1": { id: "cell_A2", q: 0, r: 1, x: 64.0859, y: 0 },
    "0,2": { id: "cell_A3", q: 0, r: 2, x: 128.1718, y: 0 },
    "0,3": { id: "cell_A4", q: 0, r: 3, x: 192.2576, y: 0 },
    "0,4": { id: "cell_A5", q: 0, r: 4, x: 256.3435, y: 0 },
    "1,0": { id: "cell_B1", q: 1, r: 0, x: 32.0429, y: 55.5 },
    "1,1": { id: "cell_B2", q: 1, r: 1, x: 96.1288, y: 55.5 },
    "1,2": { id: "cell_B3", q: 1, r: 2, x: 160.2147, y: 55.5 },
    "1,3": { id: "cell_B4", q: 1, r: 3, x: 224.3006, y: 55.5 },
    "2,-1": { id: "cell_C1", q: 2, r: -1, x: 0, y: 111 },
    "2,0": { id: "cell_C2", q: 2, r: 0, x: 64.0859, y: 111 },
    "2,1": { id: "cell_C3", q: 2, r: 1, x: 128.1718, y: 111 },
    "2,2": { id: "cell_C4", q: 2, r: 2, x: 192.2576, y: 111 },
    "2,3": { id: "cell_C5", q: 2, r: 3, x: 256.3435, y: 111 },
    "3,-1": { id: "cell_D1", q: 3, r: -1, x: 32.0429, y: 166.5 },
    "3,0": { id: "cell_D2", q: 3, r: 0, x: 96.1288, y: 166.5 },
    "3,1": { id: "cell_D3", q: 3, r: 1, x: 160.2147, y: 166.5 },
    "3,2": { id: "cell_D4", q: 3, r: 2, x: 224.3006, y: 166.5 },
    "4,-2": { id: "cell_E1", q: 4, r: -2, x: 0, y: 222 },
    "4,-1": { id: "cell_E2", q: 4, r: -1, x: 64.0859, y: 222 },
    "4,0": { id: "cell_E3", q: 4, r: 0, x: 128.1718, y: 222 },
    "4,1": { id: "cell_E4", q: 4, r: 1, x: 192.2576, y: 222 },
    "4,2": { id: "cell_E5", q: 4, r: 2, x: 256.3435, y: 222 }
  },
  island: {
    "0,0": { id: "cell_A1", q: 0, r: 0, x: 0, y: 0 },
    "0,1": { id: "cell_A2", q: 0, r: 1, x: 64.0859, y: 0 },
    "0,2": { id: "cell_A3", q: 0, r: 2, x: 128.1718, y: 0 },
    "0,3": { id: "cell_A4", q: 0, r: 3, x: 192.2576, y: 0 },
    "1,0": { id: "cell_B1", q: 1, r: 0, x: 32.0429, y: 55.5 },
    "1,1": { id: "cell_B2", q: 1, r: 1, x: 96.1288, y: 55.5 },
    "1,2": { id: "cell_B3", q: 1, r: 2, x: 160.2147, y: 55.5 },
    "2,-1": { id: "cell_C1", q: 2, r: -1, x: 0, y: 111 },
    "2,0": { id: "cell_C2", q: 2, r: 0, x: 64.0859, y: 111 },
    "2,1": { id: "cell_C3", q: 2, r: 1, x: 128.1718, y: 111 },
    "2,2": { id: "cell_C4", q: 2, r: 2, x: 192.2576, y: 111 },
    "3,-1": { id: "cell_D1", q: 3, r: -1, x: 32.0429, y: 166.5 },
    "3,0": { id: "cell_D2", q: 3, r: 0, x: 96.1288, y: 166.5 },
    "3,1": { id: "cell_D3", q: 3, r: 1, x: 160.2147, y: 166.5 },
    "4,-2": { id: "cell_E1", q: 4, r: -2, x: 0, y: 222 },
    "4,-1": { id: "cell_E2", q: 4, r: -1, x: 64.0859, y: 222 },
    "4,0": { id: "cell_E3", q: 4, r: 0, x: 128.1718, y: 222 },
    "4,1": { id: "cell_E4", q: 4, r: 1, x: 192.2576, y: 222 },
    "5,-2": { id: "cell_F1", q: 5, r: -2, x: 32.0429, y: 277.5 },
    "5,-1": { id: "cell_F2", q: 5, r: -1, x: 96.1288, y: 277.5 },
    "5,0": { id: "cell_F3", q: 5, r: 0, x: 160.2147, y: 277.5 },
    "6,-3": { id: "cell_G1", q: 6, r: -3, x: 0, y: 333 },
    "6,-2": { id: "cell_G2", q: 6, r: -2, x: 64.0859, y: 333 },
    "6,-1": { id: "cell_G3", q: 6, r: -1, x: 128.1718, y: 333 },
    "6,0": { id: "cell_G4", q: 6, r: 0, x: 192.2576, y: 333 }
  }
};
var BOARD_NEIGHBORS = {
  river: {
    cell_A1: ["cell_B1", "cell_A2"],
    cell_A2: ["cell_B2", "cell_A3", "cell_A1", "cell_B1"],
    cell_A3: ["cell_B3", "cell_A4", "cell_A2", "cell_B2"],
    cell_A4: ["cell_B4", "cell_A5", "cell_A3", "cell_B3"],
    cell_A5: ["cell_A4", "cell_B4"],
    cell_B1: ["cell_C2", "cell_A1", "cell_B2", "cell_C1", "cell_A2"],
    cell_B2: ["cell_C3", "cell_A2", "cell_B3", "cell_B1", "cell_C2", "cell_A3"],
    cell_B3: ["cell_C4", "cell_A3", "cell_B4", "cell_B2", "cell_C3", "cell_A4"],
    cell_B4: ["cell_C5", "cell_A4", "cell_B3", "cell_C4", "cell_A5"],
    cell_C1: ["cell_D1", "cell_C2", "cell_B1"],
    cell_C2: ["cell_D2", "cell_B1", "cell_C3", "cell_C1", "cell_D1", "cell_B2"],
    cell_C3: ["cell_D3", "cell_B2", "cell_C4", "cell_C2", "cell_D2", "cell_B3"],
    cell_C4: ["cell_D4", "cell_B3", "cell_C5", "cell_C3", "cell_D3", "cell_B4"],
    cell_C5: ["cell_B4", "cell_C4", "cell_D4"],
    cell_D1: ["cell_E2", "cell_C1", "cell_D2", "cell_E1", "cell_C2"],
    cell_D2: ["cell_E3", "cell_C2", "cell_D3", "cell_D1", "cell_E2", "cell_C3"],
    cell_D3: ["cell_E4", "cell_C3", "cell_D4", "cell_D2", "cell_E3", "cell_C4"],
    cell_D4: ["cell_E5", "cell_C4", "cell_D3", "cell_E4", "cell_C5"],
    cell_E1: ["cell_E2", "cell_D1"],
    cell_E2: ["cell_D1", "cell_E3", "cell_E1", "cell_D2"],
    cell_E3: ["cell_D2", "cell_E4", "cell_E2", "cell_D3"],
    cell_E4: ["cell_D3", "cell_E5", "cell_E3", "cell_D4"],
    cell_E5: ["cell_D4", "cell_E4"]
  },
  island: {
    cell_A1: ["cell_B1", "cell_A2"],
    cell_A2: ["cell_B2", "cell_A3", "cell_A1", "cell_B1"],
    cell_A3: ["cell_B3", "cell_A4", "cell_A2", "cell_B2"],
    cell_A4: ["cell_A3", "cell_B3"],
    cell_B1: ["cell_C2", "cell_A1", "cell_B2", "cell_C1", "cell_A2"],
    cell_B2: ["cell_C3", "cell_A2", "cell_B3", "cell_B1", "cell_C2", "cell_A3"],
    cell_B3: ["cell_C4", "cell_A3", "cell_B2", "cell_C3", "cell_A4"],
    cell_C1: ["cell_D1", "cell_C2", "cell_B1"],
    cell_C2: ["cell_D2", "cell_B1", "cell_C3", "cell_C1", "cell_D1", "cell_B2"],
    cell_C3: ["cell_D3", "cell_B2", "cell_C4", "cell_C2", "cell_D2", "cell_B3"],
    cell_C4: ["cell_B3", "cell_C3", "cell_D3"],
    cell_D1: ["cell_E2", "cell_C1", "cell_D2", "cell_E1", "cell_C2"],
    cell_D2: ["cell_E3", "cell_C2", "cell_D3", "cell_D1", "cell_E2", "cell_C3"],
    cell_D3: ["cell_E4", "cell_C3", "cell_D2", "cell_E3", "cell_C4"],
    cell_E1: ["cell_F1", "cell_E2", "cell_D1"],
    cell_E2: ["cell_F2", "cell_D1", "cell_E3", "cell_E1", "cell_F1", "cell_D2"],
    cell_E3: ["cell_F3", "cell_D2", "cell_E4", "cell_E2", "cell_F2", "cell_D3"],
    cell_E4: ["cell_D3", "cell_E3", "cell_F3"],
    cell_F1: ["cell_G2", "cell_E1", "cell_F2", "cell_G1", "cell_E2"],
    cell_F2: ["cell_G3", "cell_E2", "cell_F3", "cell_F1", "cell_G2", "cell_E3"],
    cell_F3: ["cell_G4", "cell_E3", "cell_F2", "cell_G3", "cell_E4"],
    cell_G1: ["cell_G2", "cell_F1"],
    cell_G2: ["cell_F1", "cell_G3", "cell_G1", "cell_F2"],
    cell_G3: ["cell_F2", "cell_G4", "cell_G2", "cell_F3"],
    cell_G4: ["cell_F3", "cell_G3"]
  }
};
var CELL_IDS = BOARD_CELL_IDS.river;
var CELL_COORDS = Object.fromEntries(
  RIVER_CELLS.map((c) => [c.id, { x: c.x, y: c.y, q: c.q, r: c.r }])
);
var CELL_NEIGHBORS = BOARD_NEIGHBORS.river;
function cellAt(side, q, r) {
  return BOARD_CELL_BY_QR[side][qrKey(q, r)] || null;
}
function cellsOf(side) {
  return BOARD_CELLS[side];
}
function neighborsOf(side, cid) {
  return BOARD_NEIGHBORS[side][cid] || [];
}
var ANIMAL_CARDS = [
  {
    id: "card_01",
    no: 1,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_blue",
    points: [15, 9, 4, 0],
    habitat: [{ terr: "terr_green", h: 3 }, { terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_green", h: 3, building: false },
      { dq: 1, dr: 0, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_02",
    no: 2,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_blue",
    points: [16, 10, 4, 0],
    habitat: [{ terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_grey", h: 1, building: false },
      { dq: 0, dr: 1, terr: "terr_grey", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [32.0429, -55.5], [-32.0429, -55.5]]
  },
  {
    id: "card_03",
    no: 3,
    cubes: 4,
    anchor: 1,
    colorHint: "terr_blue",
    points: [16, 10, 6, 3, 0],
    habitat: [{ terr: "terr_grey", h: 3 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_grey", h: 3, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_04",
    no: 4,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_blue",
    points: [16, 10, 5, 0],
    habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 1, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_05",
    no: 5,
    cubes: 5,
    anchor: 1,
    colorHint: "terr_blue",
    points: [15, 10, 6, 4, 2, 0],
    habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_06",
    no: 6,
    cubes: 4,
    anchor: 1,
    colorHint: "terr_blue",
    points: [13, 8, 4, 2, 0],
    habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_07",
    no: 7,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_blue",
    points: [16, 10, 4, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 1, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_08",
    no: 8,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_red",
    points: [16, 10, 5, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }, { terr: "red_top", h: 2 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_red", h: 2, building: true }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_09",
    no: 9,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_red",
    points: [17, 10, 5, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: -1, dr: 0, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_10",
    no: 10,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_red",
    points: [17, 10, 5, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "red_top", h: 2 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: -1, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_11",
    no: 11,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_red",
    points: [15, 9, 4, 0],
    habitat: [{ terr: "terr_green", h: 3 }, { terr: "red_top", h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 3, building: false },
      { dq: 0, dr: 0, terr: "terr_red", h: 2, building: true }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_12",
    no: 12,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_red",
    points: [12, 5, 0],
    habitat: [{ terr: "terr_green", h: 2 }, { terr: "red_top", h: 2 }, { terr: "terr_green", h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 2, building: false },
      { dq: 0, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: 0, dr: 1, terr: "terr_green", h: 2, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_13",
    no: 13,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_green",
    points: [18, 8, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_green", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 2, building: false },
      { dq: -1, dr: 1, terr: "terr_yellow", h: 1, building: false },
      { dq: -1, dr: 0, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-32.0429, -55.5], [-96.1288, -55.5]]
  },
  {
    id: "card_14",
    no: 14,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_green",
    points: [11, 5, 0],
    habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_green", h: 1 }, { terr: "terr_grey", h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_grey", h: 2, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 1, terr: "terr_grey", h: 2, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_15",
    no: 15,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_green",
    points: [17, 10, 5, 0],
    habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_green", h: 1 }, { terr: "terr_green", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: 1, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_16",
    no: 16,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_green",
    points: [14, 9, 4, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_green", h: 2 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 2, building: false },
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_17",
    no: 17,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_green",
    points: [13, 8, 4, 0],
    habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_green", h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_red", h: 2, building: true },
      { dq: 0, dr: 0, terr: "terr_green", h: 2, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_18",
    no: 18,
    cubes: 4,
    anchor: 1,
    colorHint: "terr_green",
    points: [15, 10, 6, 3, 0],
    habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_green", h: 2 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 2, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_19",
    no: 19,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_green",
    points: [16, 10, 4, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_green", h: 3 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 3, building: false },
      { dq: 0, dr: 1, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_20",
    no: 20,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_green",
    points: [18, 11, 5, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_green", h: 3 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_green", h: 3, building: false },
      { dq: -1, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_21",
    no: 21,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_grey",
    points: [16, 10, 4, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 1, building: false },
      { dq: -1, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_22",
    no: 22,
    cubes: 4,
    anchor: 1,
    colorHint: "terr_grey",
    points: [15, 10, 6, 3, 0],
    habitat: [{ terr: "terr_green", h: 3 }, { terr: "terr_grey", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 3, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_23",
    no: 23,
    cubes: 3,
    anchor: 2,
    colorHint: "terr_grey",
    points: [16, 9, 4, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_grey", h: 1 }, { terr: "terr_grey", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 1, dr: 0, terr: "terr_grey", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_24",
    no: 24,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_grey",
    points: [11, 5, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_grey", h: 2 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 2, building: false },
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [32.0429, -55.5]]
  },
  {
    id: "card_25",
    no: 25,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_grey",
    points: [11, 5, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_grey", h: 3 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 3, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_26",
    no: 26,
    cubes: 4,
    anchor: 1,
    colorHint: "terr_grey",
    points: [14, 9, 5, 2, 0],
    habitat: [{ terr: "terr_yellow", h: 1 }, { terr: "terr_grey", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_grey", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_27",
    no: 27,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_yellow",
    points: [9, 4, 0],
    habitat: [{ terr: "red_top", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "red_top", h: 2 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_red", h: 2, building: true },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: -1, dr: 0, terr: "terr_red", h: 2, building: true }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_28",
    no: 28,
    cubes: 2,
    anchor: 2,
    colorHint: "terr_yellow",
    points: [12, 5, 0],
    habitat: [{ terr: "terr_grey", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_grey", h: 2, building: false },
      { dq: 1, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  },
  {
    id: "card_29",
    no: 29,
    cubes: 3,
    anchor: 1,
    colorHint: "terr_yellow",
    points: [17, 10, 5, 0],
    habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_green", h: 2 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_green", h: 2, building: false },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: -1, dr: 0, terr: "terr_green", h: 2, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-96.1288, -55.5]]
  },
  {
    id: "card_30",
    no: 30,
    cubes: 2,
    anchor: 1,
    colorHint: "terr_yellow",
    points: [12, 6, 0],
    habitat: [{ terr: "terr_blue", h: 1 }, { terr: "terr_yellow", h: 1 }, { terr: "terr_blue", h: 1 }, { terr: "terr_blue", h: 1 }],
    pattern: [
      { dq: 0, dr: 1, terr: "terr_blue", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false },
      { dq: -1, dr: 1, terr: "terr_blue", h: 1, building: false },
      { dq: -1, dr: 0, terr: "terr_blue", h: 1, building: false }
    ],
    px: [[0, 0], [-64.0859, 0], [-32.0429, -55.5], [-96.1288, -55.5]]
  },
  {
    id: "card_31",
    no: 31,
    cubes: 5,
    anchor: 1,
    colorHint: "terr_yellow",
    points: [17, 12, 8, 5, 2, 0],
    habitat: [{ terr: "terr_green", h: 1 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 1, dr: 0, terr: "terr_green", h: 1, building: false },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5]]
  },
  {
    id: "card_32",
    no: 32,
    cubes: 2,
    anchor: 2,
    colorHint: "terr_yellow",
    points: [11, 5, 0],
    habitat: [{ terr: "terr_green", h: 2 }, { terr: "terr_green", h: 2 }, { terr: "terr_yellow", h: 1 }],
    pattern: [
      { dq: 2, dr: 0, terr: "terr_green", h: 2, building: false },
      { dq: 1, dr: 0, terr: "terr_green", h: 2, building: false },
      { dq: 0, dr: 0, terr: "terr_yellow", h: 1, building: false }
    ],
    px: [[0, 0], [-32.0429, -55.5], [-64.0859, -111]]
  }
];
var CARD_BY_ID2 = Object.fromEntries(ANIMAL_CARDS.map((c) => [c.id, c]));
var TREE_SCORES = { 1: 1, 2: 3, 3: 7 };
var MOUNTAIN_SCORES = { 1: 1, 2: 3, 3: 7 };
var FIELD_SCORE = 5;
var BUILDING_SCORE = 5;
var BUILDING_MIN_COLORS = 3;
var RIVER_SCORES = { 2: 2, 3: 5, 4: 8, 5: 11, 6: 15 };
var RIVER_EXTRA_PER_TOKEN = 4;
var ISLAND_SCORE = 5;
var ZONE_IDS = ["zone_1", "zone_2", "zone_3", "zone_4", "zone_5"];
var PLAYER_COUNT_RULES2 = {
  2: { zones: 5, perZone: 3, market: 5 },
  3: { zones: 5, perZone: 3, market: 5 },
  4: { zones: 5, perZone: 3, market: 5 }
};
var TOTAL_CUBES = 96;
var TOKENS_PER_TURN = 3;
var HAND_LIMIT2 = 4;
var MAX_STACK = 3;
var ENDGAME_EMPTY_CELLS = 2;
var DEFAULT_CONFIG4 = { boardSide: "river", turnTimeoutSeconds: 120, difficulty: "normal" };

// ../../packages/games/habitat-core/src/engine.ts
var VALID_TIMEOUTS4 = [60, 120, 180, 300];
var VALID_DIFFICULTIES4 = ["easy", "normal", "hard"];
var DEFAULT_DIFFICULTY3 = "normal";
function normalizeConfig4(raw) {
  const src = raw ?? {};
  const side = src.boardSide === "island" ? "island" : "river";
  const t = Number(src.turnTimeoutSeconds);
  const df = String(src.difficulty ?? "");
  return {
    boardSide: side,
    turnTimeoutSeconds: VALID_TIMEOUTS4.includes(t) ? t : DEFAULT_CONFIG4.turnTimeoutSeconds,
    difficulty: VALID_DIFFICULTIES4.includes(df) ? df : DEFAULT_CONFIG4.difficulty
  };
}
function canStackOn(stack, terr) {
  const n = stack.length;
  if (n === 0) return true;
  if (n >= MAX_STACK) return false;
  const top = stack[n - 1];
  if (terr === "terr_red") return n === 1 && (top === "terr_red" || top === "terr_brown" || top === "terr_grey");
  if (terr === "terr_green") return top === "terr_brown" && n <= 2;
  if (terr === "terr_grey") return top === "terr_grey";
  if (terr === "terr_brown") return top === "terr_brown" && n === 1;
  return false;
}
function isBuildingStack(stack) {
  return stack.length === 2 && stack[1] === "terr_red" && (stack[0] === "terr_red" || stack[0] === "terr_brown" || stack[0] === "terr_grey");
}
function stagedTerrs(p, cell) {
  return p.staged.filter((s) => s.cell === cell).map((s) => s.terr);
}
function effStack(p, cell) {
  return p.board[cell].stack.concat(stagedTerrs(p, cell));
}
function getPlayer2(state, id) {
  return state.players.find((p) => p.id === id);
}
function emptyCells(p, side) {
  let n = 0;
  for (const c of cellsOf(side)) if (!p.board[c.id].stack.length && !p.board[c.id].cube) n += 1;
  return n;
}
function rotateOffset(dq, dr, k) {
  let q = dq, r = dr;
  const n = (k % 6 + 6) % 6;
  for (let i = 0; i < n; i++) {
    const nq = r === 0 ? 0 : -r;
    const nr = q + r;
    q = nq;
    r = nr;
  }
  return [q, r];
}
function stackMatchesPattern(stack, cell) {
  if (cell.building) return isBuildingStack(stack);
  return stack.length === cell.h && stack[stack.length - 1] === cell.terr;
}
function matchOnBoard(side, card, getStack, hasCube) {
  const cells = cellsOf(side);
  for (const home of cells) {
    if (hasCube(home.id)) continue;
    for (let k = 0; k < 6; k++) {
      let ok = true;
      for (let i = 0; i < card.pattern.length; i++) {
        const pc = card.pattern[i];
        const [dq, dr] = rotateOffset(pc.dq, pc.dr, k);
        const target = cellAt(side, home.q + dq, home.r + dr);
        if (!target) {
          ok = false;
          break;
        }
        if (!stackMatchesPattern(getStack(target.id), pc)) {
          ok = false;
          break;
        }
      }
      if (ok) return home.id;
    }
  }
  return null;
}
function matchHabitat(p, card, side, includeStaged = false) {
  if (!includeStaged) {
    return matchOnBoard(side, card, (cid) => {
      var _a;
      return ((_a = p.board[cid]) == null ? void 0 : _a.stack) || [];
    }, (cid) => {
      var _a;
      return !!((_a = p.board[cid]) == null ? void 0 : _a.cube);
    });
  }
  return matchOnBoard(side, card, (cid) => effStack(p, cid), (cid) => {
    var _a;
    return !!((_a = p.board[cid]) == null ? void 0 : _a.cube);
  });
}
function topAt(p, cell) {
  var _a;
  const s = (_a = p.board[cell]) == null ? void 0 : _a.stack;
  if (!s || !s.length) return null;
  return s[s.length - 1];
}
function scorePlayer(p, boardSide = "river") {
  var _a;
  const detail = { tree: 0, mountain: 0, field: 0, building: 0, water: 0, animal: 0 };
  const cells = cellsOf(boardSide);
  for (const cell of cells) {
    const cid = cell.id;
    const st = ((_a = p.board[cid]) == null ? void 0 : _a.stack) || [];
    if (!st.length) continue;
    const top = st[st.length - 1];
    const h = st.length;
    if (top === "terr_green") detail.tree += TREE_SCORES[Math.min(h, 3)] || 0;
    if (top === "terr_grey") {
      let adjMountain = false;
      for (const nid of neighborsOf(boardSide, cid)) if (topAt(p, nid) === "terr_grey") {
        adjMountain = true;
        break;
      }
      if (adjMountain) detail.mountain += MOUNTAIN_SCORES[Math.min(h, 3)] || 0;
    }
    if (top === "terr_red" && isBuildingStack(st)) {
      const colors = /* @__PURE__ */ new Set();
      for (const nid of neighborsOf(boardSide, cid)) {
        const t = topAt(p, nid);
        if (t) colors.add(t);
      }
      if (colors.size >= BUILDING_MIN_COLORS) detail.building += BUILDING_SCORE;
    }
  }
  const seenField = /* @__PURE__ */ new Set();
  for (const cell of cells) {
    const cid = cell.id;
    if (seenField.has(cid) || topAt(p, cid) !== "terr_yellow") continue;
    const queue = [cid];
    seenField.add(cid);
    let size = 0;
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      size += 1;
      for (const nid of neighborsOf(boardSide, cur)) {
        if (!seenField.has(nid) && topAt(p, nid) === "terr_yellow") {
          seenField.add(nid);
          queue.push(nid);
        }
      }
    }
    if (size >= 2) detail.field += FIELD_SCORE;
  }
  const blue = cells.filter((c) => topAt(p, c.id) === "terr_blue").map((c) => c.id);
  if (boardSide === "river") {
    let best = 0;
    for (const a of blue) {
      const dist = { [a]: 1 };
      const queue = [a];
      for (let qi = 0; qi < queue.length; qi++) {
        const cur = queue[qi];
        for (const nid of neighborsOf(boardSide, cur)) {
          if (topAt(p, nid) === "terr_blue" && dist[nid] === void 0) {
            dist[nid] = dist[cur] + 1;
            queue.push(nid);
          }
        }
      }
      for (const k of Object.keys(dist)) if (dist[k] > best) best = dist[k];
    }
    if (best >= 2) {
      detail.water += best <= 6 ? RIVER_SCORES[best] || 0 : 15 + (best - 6) * RIVER_EXTRA_PER_TOKEN;
    }
  } else {
    const seenIsland = /* @__PURE__ */ new Set();
    let islands = 0;
    for (const c of cells) {
      const cid = c.id;
      if (topAt(p, cid) === "terr_blue" || seenIsland.has(cid)) continue;
      islands += 1;
      const queue = [cid];
      seenIsland.add(cid);
      for (let qi = 0; qi < queue.length; qi++) {
        const cur = queue[qi];
        for (const nid of neighborsOf(boardSide, cur)) {
          if (!seenIsland.has(nid) && topAt(p, nid) !== "terr_blue") {
            seenIsland.add(nid);
            queue.push(nid);
          }
        }
      }
    }
    detail.water += Math.max(1, islands) * ISLAND_SCORE;
  }
  for (const hc of p.hand) {
    const def = CARD_BY_ID2[hc.cardId];
    if (def) detail.animal += def.points[hc.cubesLeft] ?? 0;
  }
  for (const cid of p.completed) {
    const def = CARD_BY_ID2[cid];
    if (def) detail.animal += def.points[0] ?? 0;
  }
  return { ...detail, total: detail.tree + detail.mountain + detail.field + detail.building + detail.water + detail.animal };
}
function computeRankings4(state) {
  const ranked = state.players.map((p) => ({ p, s: scorePlayer(p, state.boardSide) }));
  ranked.sort((a, b) => b.s.total - a.s.total || b.p.cubesPlaced - a.p.cubesPlaced || a.p.seat - b.p.seat);
  const out = [];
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
      playerId: r.p.id,
      rank,
      score: r.s.total,
      details: {
        tree: r.s.tree,
        mountain: r.s.mountain,
        field: r.s.field,
        building: r.s.building,
        water: r.s.water,
        animal: r.s.animal,
        cubes: r.p.cubesPlaced
      }
    });
  });
  return out;
}
function setup4(ctx) {
  var _a;
  const config = normalizeConfig4(ctx.config);
  const rng = createRng(ctx.rngSeed);
  const side = config.boardSide;
  const sideCells = cellsOf(side);
  const players = [...ctx.players].sort((a, b) => a.seat - b.seat).map((p) => ({
    id: p.id,
    nickname: p.nickname,
    seat: p.seat,
    board: Object.fromEntries(sideCells.map((c) => [c.id, { stack: [], cube: false }])),
    pending: [],
    staged: [],
    hand: [],
    completed: [],
    cardTaken: false,
    cubesPlaced: 0
  }));
  const bag = [];
  for (const t of TERR_IDS) for (let i = 0; i < TERR_COUNTS[t]; i++) bag.push(t);
  const shuffled = rng.shuffle(bag);
  const rule = PLAYER_COUNT_RULES2[Math.max(MIN_PLAYERS2, Math.min(MAX_PLAYERS2, players.length))];
  const zones = {};
  for (const z of ZONE_IDS.slice(0, rule.zones)) zones[z] = [];
  for (const z of Object.keys(zones)) for (let i = 0; i < rule.perZone; i++) zones[z].push(shuffled.pop());
  const deck = rng.shuffle(ANIMAL_CARDS.map((c) => c.id));
  const market = deck.splice(0, rule.market);
  return {
    round: 1,
    phase: "TOKEN_TAKE",
    activePlayerId: ((_a = players[0]) == null ? void 0 : _a.id) ?? null,
    startingSeat: 0,
    seed: ctx.rngSeed,
    boardSide: side,
    turnTimeoutSeconds: config.turnTimeoutSeconds,
    config,
    players,
    bag: shuffled,
    zones,
    market,
    deck,
    cubePool: TOTAL_CUBES,
    pendingEndGame: false,
    endReason: null
  };
}
function invalid(errorCode) {
  return { valid: false, error: errorCode, errorCode };
}
function canTakeCard(s, p, cardId) {
  if (s.phase === "GAME_OVER") return false;
  if (p.cardTaken || p.hand.length >= HAND_LIMIT2) return false;
  if (s.market.indexOf(cardId) < 0) return false;
  const def = CARD_BY_ID2[cardId];
  return !!def && s.cubePool >= def.cubes;
}
function canPlaceCube(s, p, cardId) {
  if (s.phase === "GAME_OVER") return null;
  if (p.staged.length) return null;
  const hc = p.hand.find((h) => h.cardId === cardId);
  const def = CARD_BY_ID2[cardId];
  if (!hc || hc.cubesLeft <= 0 || !def) return null;
  return matchHabitat(p, def, s.boardSide, false);
}
function validActions(s, playerId) {
  if (s.phase === "GAME_OVER" || s.activePlayerId !== playerId) return [];
  const p = getPlayer2(s, playerId);
  if (!p) return [];
  const out = [];
  const add = (a) => out.push({ type: a.type, label: a.type, action: a });
  const cells = cellsOf(s.boardSide);
  if (s.phase === "TOKEN_TAKE") {
    for (const z of Object.keys(s.zones)) if (s.zones[z].length === TOKENS_PER_TURN) add({ type: "TAKE_TOKENS", zone: z });
  }
  if (s.phase === "TOKEN_PLACE") {
    for (const terr of p.pending) {
      for (const cell of cells) {
        if (p.board[cell.id].cube) continue;
        if (canStackOn(effStack(p, cell.id), terr)) add({ type: "PLACE_TOKEN", cell: cell.id, terr });
      }
    }
    if (p.staged.length) {
      add({ type: "UNDO_TOKEN" });
      for (const cid of Array.from(new Set(p.staged.map((x) => x.cell)))) add({ type: "UNDO_TOKEN", cell: cid });
      add({ type: "CONFIRM_PLACEMENT" });
    }
  }
  for (const cardId of s.market) if (canTakeCard(s, p, cardId)) add({ type: "TAKE_CARD", cardId });
  for (const hc of p.hand) if (canPlaceCube(s, p, hc.cardId)) add({ type: "PLACE_CUBE", cardId: hc.cardId });
  if (s.phase === "TURN_END") add({ type: "END_TURN" });
  return out;
}
function doTakeTokens(s, p, zone, events) {
  if (s.phase !== "TOKEN_TAKE") return "WRONG_PHASE";
  const toks = s.zones[zone];
  if (!toks || toks.length !== TOKENS_PER_TURN) return "BAD_ZONE";
  p.pending = toks.slice();
  s.zones[zone] = [];
  s.phase = "TOKEN_PLACE";
  events.push({ type: "TOKENS_TAKEN", actorId: p.id, zone, tokens: p.pending.slice() });
  return null;
}
function doPlaceToken(s, p, cell, terr) {
  if (s.phase !== "TOKEN_PLACE") return "WRONG_PHASE";
  const idx = p.pending.indexOf(terr);
  if (idx < 0) return "NO_TOKEN";
  const cs = p.board[cell];
  if (!cs) return "BAD_CELL";
  if (cs.cube) return "CELL_HAS_CUBE";
  if (!canStackOn(effStack(p, cell), terr)) return "BAD_STACK";
  p.staged.push({ cell, terr });
  p.pending.splice(idx, 1);
  return null;
}
function doUndoToken(s, p, cell) {
  if (s.phase !== "TOKEN_PLACE" || !p.staged.length) return "NO_STAGED";
  let idx = p.staged.length - 1;
  if (cell !== void 0) {
    idx = -1;
    for (let i = p.staged.length - 1; i >= 0; i--) if (p.staged[i].cell === cell) {
      idx = i;
      break;
    }
    if (idx < 0) return "NO_STAGED";
  }
  const st = p.staged.splice(idx, 1)[0];
  p.pending.push(st.terr);
  return null;
}
function doConfirm(s, p, events) {
  if (s.phase !== "TOKEN_PLACE") return "WRONG_PHASE";
  if (!p.staged.length) return "NOT_ALL_STAGED";
  const sim = {};
  for (const st of p.staged) {
    if (p.board[st.cell].cube) return "CELL_HAS_CUBE";
    const base = sim[st.cell] || (sim[st.cell] = p.board[st.cell].stack.slice());
    if (!canStackOn(base, st.terr)) return "BAD_STACK";
    base.push(st.terr);
  }
  const count = p.staged.length;
  for (const st of p.staged) {
    const cs = p.board[st.cell];
    cs.stack.push(st.terr);
    events.push({ type: "TOKEN_PLACED", actorId: p.id, cell: st.cell, terr: st.terr, height: cs.stack.length });
  }
  events.push({ type: "PLACEMENT_CONFIRMED", actorId: p.id, count });
  p.staged = [];
  if (p.pending.length === 0) s.phase = "TURN_END";
  return null;
}
function doTakeCard(s, p, cardId, events) {
  if (p.cardTaken) return "ALREADY_TOOK_CARD";
  if (p.hand.length >= HAND_LIMIT2) return "HAND_FULL";
  if (s.market.indexOf(cardId) < 0) return "CARD_NOT_ON_MARKET";
  const def = CARD_BY_ID2[cardId];
  if (!def) return "CARD_NOT_ON_MARKET";
  if (s.cubePool < def.cubes) return "NO_CUBE";
  s.market.splice(s.market.indexOf(cardId), 1);
  s.cubePool -= def.cubes;
  p.hand.push({ cardId, cubesLeft: def.cubes });
  p.cardTaken = true;
  events.push({ type: "CARD_TAKEN", actorId: p.id, cardId });
  return null;
}
function doPlaceCube(s, p, cardId, events) {
  if (p.staged.length) return "STAGED_PENDING";
  const hc = p.hand.find((h) => h.cardId === cardId);
  if (!hc || hc.cubesLeft <= 0) return "NO_CUBE";
  const cell = canPlaceCube(s, p, cardId);
  if (!cell) return "NO_HABITAT";
  p.board[cell].cube = true;
  hc.cubesLeft -= 1;
  p.cubesPlaced += 1;
  events.push({ type: "CUBE_PLACED", actorId: p.id, cardId, cell });
  if (hc.cubesLeft === 0) {
    p.hand = p.hand.filter((h) => h.cardId !== cardId);
    p.completed.push(cardId);
    events.push({ type: "CARD_COMPLETED", actorId: p.id, cardId });
  }
  return null;
}
function doEndTurn(s, p, events) {
  var _a;
  if (s.phase !== "TURN_END") return "WRONG_PHASE";
  if (p.pending.length || p.staged.length) return "PENDING_LEFT";
  events.push({ type: "TURN_ENDED", actorId: p.id, round: s.round });
  const wasEnding = s.pendingEndGame;
  let pouchEmpty = false;
  for (const z of Object.keys(s.zones)) {
    while (s.zones[z].length < TOKENS_PER_TURN) {
      if (!s.bag.length) {
        pouchEmpty = true;
        break;
      }
      s.zones[z].push(s.bag.pop());
    }
    if (pouchEmpty) break;
  }
  if (pouchEmpty) {
    s.pendingEndGame = true;
    s.endReason = s.endReason || "pouch_empty";
  }
  const marketSize = ((_a = PLAYER_COUNT_RULES2[s.players.length]) == null ? void 0 : _a.market) ?? 5;
  while (s.market.length < marketSize && s.deck.length) s.market.push(s.deck.shift());
  if (emptyCells(p, s.boardSide) <= ENDGAME_EMPTY_CELLS) {
    s.pendingEndGame = true;
    s.endReason = s.endReason || "board_full";
  }
  if (s.pendingEndGame && !wasEnding) events.push({ type: "ENDGAME_TRIGGERED", reason: s.endReason });
  const idx = s.players.findIndex((x) => x.id === p.id);
  const next = (idx + 1) % s.players.length;
  if (s.pendingEndGame && next === s.startingSeat) {
    s.phase = "GAME_OVER";
    s.activePlayerId = null;
    events.push({ type: "GAME_OVER", rankings: computeRankings4(s) });
    return null;
  }
  s.activePlayerId = s.players[next].id;
  if (next === s.startingSeat) {
    s.round += 1;
    events.push({ type: "ROUND_START", round: s.round });
  }
  s.players[next].cardTaken = false;
  s.players[next].pending = [];
  s.players[next].staged = [];
  s.phase = "TOKEN_TAKE";
  return null;
}
function applyAction4(state, playerId, action) {
  if (state.phase === "GAME_OVER") return invalid("GAME_ALREADY_ENDED");
  const a = action;
  if (!a || typeof a !== "object" || typeof a.type !== "string") return invalid("INVALID_ACTION");
  if (state.activePlayerId !== playerId) return invalid("NOT_YOUR_TURN");
  if (!getPlayer2(state, playerId)) return invalid("NOT_YOUR_TURN");
  const s = structuredClone(state);
  const sp = getPlayer2(s, playerId);
  const events = [];
  let err = null;
  switch (a.type) {
    case "TAKE_TOKENS":
      err = doTakeTokens(s, sp, a.zone, events);
      break;
    case "PLACE_TOKEN":
      err = doPlaceToken(s, sp, a.cell, a.terr);
      break;
    case "UNDO_TOKEN":
      err = doUndoToken(s, sp, a.cell);
      break;
    case "CONFIRM_PLACEMENT":
      err = doConfirm(s, sp, events);
      break;
    case "TAKE_CARD":
      err = doTakeCard(s, sp, a.cardId, events);
      break;
    case "PLACE_CUBE":
      err = doPlaceCube(s, sp, a.cardId, events);
      break;
    case "END_TURN":
      err = doEndTurn(s, sp, events);
      break;
    default:
      err = "INVALID_ACTION";
  }
  if (err) return { valid: false, error: err, errorCode: err };
  return { valid: true, nextState: s, events };
}
function summarize(p, side) {
  const out = {};
  for (const cell of cellsOf(side)) {
    const cs = p.board[cell.id];
    const stack = cs ? cs.stack : [];
    out[cell.id] = {
      top: stack.length ? stack[stack.length - 1] : null,
      height: stack.length,
      cube: !!cs && cs.cube
    };
  }
  return out;
}
function getPlayerView4(state, viewerId) {
  const side = state.boardSide;
  const players = state.players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    seat: p.seat,
    board: summarize(p, side),
    hand: p.hand.map((h) => ({ ...h })),
    completed: p.completed.slice(),
    cubesPlaced: p.cubesPlaced,
    pending: p.id === viewerId ? p.pending.slice() : [],
    pendingCount: p.pending.length + p.staged.length,
    staged: p.id === viewerId ? p.staged.map((x) => ({ ...x })) : []
  }));
  return {
    round: state.round,
    phase: state.phase,
    activePlayerId: state.activePlayerId,
    boardSide: side,
    you: viewerId,
    yourTurn: viewerId !== null && state.activePlayerId === viewerId,
    players,
    bagCount: state.bag.length,
    zones: Object.fromEntries(Object.entries(state.zones).map(([k, v]) => [k, v.slice()])),
    market: state.market.slice(),
    deckCount: state.deck.length,
    cubePool: state.cubePool,
    endReason: state.endReason,
    rankings: state.phase === "GAME_OVER" ? computeRankings4(state) : []
  };
}
function botScore(state, p, a) {
  if (a.type === "CONFIRM_PLACEMENT") return p.pending.length === 0 ? 1e3 : 5;
  if (a.type === "END_TURN") return 1;
  if (a.type === "TAKE_TOKENS") {
    const toks = state.zones[a.zone] || [];
    let sc = 100;
    for (const t of toks) {
      sc += t === "terr_green" || t === "terr_grey" ? 3 : t === "terr_brown" || t === "terr_red" ? 2 : 1;
    }
    return sc;
  }
  if (a.type === "PLACE_TOKEN") {
    const trial = { ...p, staged: [...p.staged, { cell: a.cell, terr: a.terr }] };
    let sc = 10 + effStack(p, a.cell).length * 2;
    for (const hc of trial.hand) {
      const def = CARD_BY_ID2[hc.cardId];
      if (!def) continue;
      if (matchHabitat(trial, def, state.boardSide, true)) {
        sc += 40;
        break;
      }
    }
    sc += a.terr === "terr_blue" || a.terr === "terr_yellow" ? 6 : 0;
    return sc;
  }
  if (a.type === "TAKE_CARD") {
    const def = CARD_BY_ID2[a.cardId];
    if (!def) return 0;
    let sc = 20 + def.points[0] * 0.4;
    for (const h of def.habitat) {
      const terr = h.terr === "red_top" ? "terr_red" : h.terr;
      for (const c of cellsOf(state.boardSide)) {
        const st = p.board[c.id].stack;
        if (st.length && st[st.length - 1] === terr) sc += 1;
      }
    }
    return sc;
  }
  if (a.type === "PLACE_CUBE") return 70;
  if (a.type === "UNDO_TOKEN") return 0;
  return 0;
}
function materializePlayer(p) {
  if (!p.staged.length) return p;
  const board = {};
  for (const cid of Object.keys(p.board)) {
    board[cid] = { stack: p.board[cid].stack.slice(), cube: p.board[cid].cube };
  }
  for (const st of p.staged) {
    if (board[st.cell]) board[st.cell].stack.push(st.terr);
  }
  return { ...p, board, staged: [] };
}
function cardFitness(p, def, side) {
  var _a, _b;
  const cells = cellsOf(side);
  let best = 0;
  const total = Math.max(1, def.pattern.length);
  for (const home of cells) {
    if ((_a = p.board[home.id]) == null ? void 0 : _a.cube) continue;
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
        if (stackMatchesPattern(((_b = p.board[target.id]) == null ? void 0 : _b.stack) || [], pc)) m += 1;
      }
      if (possible && m > best) best = m;
    }
  }
  return { ratio: best / total, full: best >= total, missing: total - best };
}
function evalHabitatPosition(state, pRaw, level) {
  const side = state.boardSide;
  const p = materializePlayer(pRaw);
  const sd = scorePlayer(p, side);
  let s = sd.total * 10;
  for (const hc of p.hand) {
    const def = CARD_BY_ID2[hc.cardId];
    if (!def) continue;
    const fit = cardFitness(p, def, side);
    const gain = Math.max(0, (def.points[0] ?? 0) - (def.points[hc.cubesLeft] ?? 0)) + 3;
    if (fit.full) {
      s += gain * 10 * 0.9;
    } else {
      s += gain * 10 * fit.ratio * (fit.missing <= 1 ? 0.72 : 0.42);
    }
  }
  return s;
}
function opponentTokenDemand(state, pId) {
  const demand = {};
  for (const o of state.players) {
    if (o.id === pId) continue;
    for (const hc of o.hand) {
      const def = CARD_BY_ID2[hc.cardId];
      if (!def) continue;
      for (const pc of def.pattern) {
        const terr = pc.building ? "terr_red" : pc.terr;
        demand[terr] = (demand[terr] ?? 0) + 1 / Math.max(1, pc.building ? 2 : pc.h);
      }
    }
  }
  return demand;
}
function takeZoneValue(state, p, zone, level) {
  const toks = state.zones[zone] || [];
  if (!toks.length) return -1e6;
  const side = state.boardSide;
  const cells = cellsOf(side);
  let trial = { ...p, pending: [], staged: p.staged.slice() };
  for (const terr of toks) {
    let bestVal = -Infinity;
    let best = null;
    for (const cell of cells) {
      if (trial.board[cell.id].cube) continue;
      if (!canStackOn(effStack(trial, cell.id), terr)) continue;
      const nextTrial = { ...trial, staged: [...trial.staged, { cell: cell.id, terr }] };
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
    const demand = opponentTokenDemand(state, p.id);
    for (const t of toks) val += (demand[t] ?? 0) * 0;
  }
  return val;
}
function pickBotActionSmart(state, playerId, difficulty) {
  const valid = validActions(state, playerId);
  if (!valid.length) return { type: "END_TURN" };
  const level = difficulty === "hard" ? 3 : 2;
  const p = getPlayer2(state, playerId);
  if (state.phase === "TOKEN_PLACE" && p.pending.length === 0 && p.staged.length > 0) {
    const confirm = valid.find((v) => v.action.type === "CONFIRM_PLACEMENT");
    if (confirm) return confirm.action;
  }
  if (p.pending.length === 0 && p.staged.length === 0) {
    const cube = valid.find((v) => v.action.type === "PLACE_CUBE");
    if (cube) return cube.action;
  }
  const cands = [];
  for (const v of valid) {
    const a = v.action;
    let sc = -Infinity;
    if (a.type === "PLACE_TOKEN") {
      const idx = p.pending.indexOf(a.terr);
      if (idx < 0) continue;
      const pend = p.pending.slice();
      pend.splice(idx, 1);
      const trial = { ...p, pending: pend, staged: [...p.staged, { cell: a.cell, terr: a.terr }] };
      sc = evalHabitatPosition(state, trial, level);
    } else if (a.type === "TAKE_TOKENS") {
      sc = takeZoneValue(state, p, a.zone, level);
    } else if (a.type === "UNDO_TOKEN") {
      sc = -1e6;
    } else if (a.type === "CONFIRM_PLACEMENT") {
      sc = p.pending.length === 0 ? 1e6 : -1e3;
    } else if (a.type === "TAKE_CARD" || a.type === "PLACE_CUBE" || a.type === "END_TURN") {
      const r = applyAction4(state, playerId, a);
      if (!r.valid || !r.nextState) continue;
      const np = getPlayer2(r.nextState, playerId);
      sc = evalHabitatPosition(r.nextState, np, level) + (a.type === "PLACE_CUBE" ? 6 : 0);
    }
    cands.push({ a, sc });
  }
  if (!cands.length) return valid[0].action;
  cands.sort((x, y) => y.sc - x.sc);
  const best = cands[0];
  if (difficulty === "normal") {
    let h = 2166136261;
    const key = `${p.id}|${state.round}|${state.phase}|${p.completed.length}|${p.hand.map((x) => x.cardId + ":" + x.cubesLeft).join(",")}|${p.staged.length}|${emptyCells(p, state.boardSide)}`;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    if ((h >>> 0) % 3 === 0 && cands.length > 1) {
      const pool = cands.slice(1).filter((c) => c.sc >= best.sc - 30 && c.sc > -1e4);
      if (pool.length) return pool[(h >>> 4) % pool.length].a;
    }
  }
  return best.a;
}
function pickBotAction4(state, playerId) {
  var _a;
  const difficulty = ((_a = state.config) == null ? void 0 : _a.difficulty) ?? DEFAULT_DIFFICULTY3;
  if (difficulty !== "easy") return pickBotActionSmart(state, playerId, difficulty);
  const valid = validActions(state, playerId);
  if (!valid.length) return { type: "END_TURN" };
  const p = getPlayer2(state, playerId);
  let best = valid[0].action, bestScore = -Infinity;
  for (const v of valid) {
    const sc = botScore(state, p, v.action);
    if (sc > bestScore) {
      bestScore = sc;
      best = v.action;
    }
  }
  return best;
}
var plugin = {
  meta: {
    id: GAME_ID4,
    minPlayers: MIN_PLAYERS2,
    maxPlayers: MAX_PLAYERS2,
    defaultSkinId: DEFAULT_SKIN_ID4,
    defaultConfig: { ...DEFAULT_CONFIG4 },
    configOptions: { turnTimeoutSeconds: VALID_TIMEOUTS4, boardSide: BOARD_SIDES, difficulty: VALID_DIFFICULTIES4 }
  },
  normalizeConfig: normalizeConfig4,
  setup: setup4,
  getTurnInfo(state) {
    return { round: state.round, phase: state.phase, activePlayerIds: state.activePlayerId ? [state.activePlayerId] : [] };
  },
  getValidActions: validActions,
  applyAction: applyAction4,
  getPlayerView: getPlayerView4,
  checkGameEnd(state) {
    if (state.phase !== "GAME_OVER") return { ended: false };
    return { ended: true, rankings: computeRankings4(state) };
  },
  pickBotAction: pickBotAction4
};

// ../../packages/games/island-core/src/data.ts
var GAME_ID5 = "island_core";
var DEFAULT_SKIN_ID5 = "island_core.cat_patisserie";
var MIN_PLAYERS3 = 2;
var MAX_PLAYERS3 = 4;
var TURN_TIMEOUT_OPTIONS = [60, 120, 180, 300];
var DEFAULT_TURN_TIMEOUT = 120;
var DEFAULT_CONFIG5 = { turnTimeoutSeconds: DEFAULT_TURN_TIMEOUT, difficulty: "normal" };
var GOOD_IDS = ["good_corn", "good_indigo", "good_sugar", "good_tobacco", "good_coffee"];
var PLANTATION_IDS = [
  "plant_corn",
  "plant_indigo",
  "plant_sugar",
  "plant_tobacco",
  "plant_coffee"
];
var ISLAND_TILE_IDS = [...PLANTATION_IDS, "quarry"];
var ROLE_IDS = [
  "role_settler",
  "role_mayor",
  "role_builder",
  "role_craftsman",
  "role_trader",
  "role_captain",
  "role_prospector"
];
var BUILDING_IDS = [
  "bld_small_indigo",
  "bld_small_sugar",
  "bld_indigo",
  "bld_sugar",
  "bld_tobacco",
  "bld_coffee",
  "bld_small_market",
  "bld_hacienda",
  "bld_construction_hut",
  "bld_small_warehouse",
  "bld_hospice",
  "bld_office",
  "bld_large_market",
  "bld_large_warehouse",
  "bld_factory",
  "bld_university",
  "bld_harbor",
  "bld_wharf",
  "bld_guild_hall",
  "bld_residence",
  "bld_fortress",
  "bld_customs_house",
  "bld_city_hall"
];
var GOOD_PRICE = {
  good_corn: 0,
  good_indigo: 1,
  good_sugar: 2,
  good_tobacco: 3,
  good_coffee: 4
};
var PLANT_OF_GOOD = {
  good_corn: "plant_corn",
  good_indigo: "plant_indigo",
  good_sugar: "plant_sugar",
  good_tobacco: "plant_tobacco",
  good_coffee: "plant_coffee"
};
var GOOD_OF_PLANT = {
  plant_corn: "good_corn",
  plant_indigo: "good_indigo",
  plant_sugar: "good_sugar",
  plant_tobacco: "good_tobacco",
  plant_coffee: "good_coffee"
};
var PRODUCTION_BUILDING = {
  good_indigo: "bld_indigo",
  good_sugar: "bld_sugar",
  good_tobacco: "bld_tobacco",
  good_coffee: "bld_coffee"
};
var PRODUCTION_BUILDINGS_BY_GOOD = {
  good_corn: [],
  good_indigo: ["bld_small_indigo", "bld_indigo"],
  good_sugar: ["bld_small_sugar", "bld_sugar"],
  good_tobacco: ["bld_tobacco"],
  good_coffee: ["bld_coffee"]
};
var SMALL_PRODUCTION_IDS = ["bld_small_indigo", "bld_small_sugar"];
var LARGE_PRODUCTION_IDS = ["bld_indigo", "bld_sugar", "bld_tobacco", "bld_coffee"];
function bld(id, cat, cost, vp, col, cap, spaces) {
  return { id, cat, cost, vp, col, cap, spaces };
}
var BUILDINGS = {
  bld_small_indigo: bld("bld_small_indigo", "production", 1, 1, 1, 1, 1),
  bld_small_sugar: bld("bld_small_sugar", "production", 2, 1, 1, 1, 1),
  bld_indigo: bld("bld_indigo", "production", 3, 2, 2, 3, 1),
  bld_sugar: bld("bld_sugar", "production", 4, 2, 2, 3, 1),
  bld_tobacco: bld("bld_tobacco", "production", 5, 3, 3, 3, 1),
  bld_coffee: bld("bld_coffee", "production", 6, 3, 3, 2, 1),
  bld_small_market: bld("bld_small_market", "small_violet", 1, 1, 1, 1, 1),
  bld_hacienda: bld("bld_hacienda", "small_violet", 2, 1, 1, 1, 1),
  bld_construction_hut: bld("bld_construction_hut", "small_violet", 2, 1, 1, 1, 1),
  bld_small_warehouse: bld("bld_small_warehouse", "small_violet", 3, 1, 1, 1, 1),
  bld_hospice: bld("bld_hospice", "small_violet", 4, 2, 2, 1, 1),
  bld_office: bld("bld_office", "small_violet", 5, 2, 2, 1, 1),
  bld_large_market: bld("bld_large_market", "small_violet", 5, 2, 2, 1, 1),
  bld_large_warehouse: bld("bld_large_warehouse", "small_violet", 6, 2, 2, 1, 1),
  bld_factory: bld("bld_factory", "small_violet", 7, 3, 3, 1, 1),
  bld_university: bld("bld_university", "small_violet", 8, 3, 3, 1, 1),
  bld_harbor: bld("bld_harbor", "small_violet", 8, 3, 3, 1, 1),
  bld_wharf: bld("bld_wharf", "small_violet", 9, 3, 3, 1, 1),
  bld_guild_hall: bld("bld_guild_hall", "large_violet", 10, 4, 4, 1, 2),
  bld_residence: bld("bld_residence", "large_violet", 10, 4, 4, 1, 2),
  bld_fortress: bld("bld_fortress", "large_violet", 10, 4, 4, 1, 2),
  bld_customs_house: bld("bld_customs_house", "large_violet", 10, 4, 4, 1, 2),
  bld_city_hall: bld("bld_city_hall", "large_violet", 10, 4, 4, 1, 2)
};
var BUILDING_INDEX = BUILDING_IDS.reduce(
  (acc, id, i) => {
    acc[id] = i;
    return acc;
  },
  {}
);
var COLUMN_QUARRY_LIMIT = [1, 2, 3, 4];
var FACTORY_INCOME = [0, 0, 1, 2, 3, 5];
var RESIDENCE_BONUS = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7];
var GUILD_HALL_WEIGHTS = { small: 1, large: 2 };
var FORTRESS_DIVISOR = 3;
var CUSTOMS_HOUSE_DIVISOR = 4;
var CITY_HALL_PER_VIOLET = 1;
var HARBOR_VP = 1;
var CAPTAIN_FIRST_LOAD_VP = 1;
var WAREHOUSE_SLOTS = { small: 1, large: 2, windrose: 1 };
var TRADING_HOUSE_CAPACITY = 4;
var ISLAND_SPACES = 12;
var CITY_SPACES = 12;
var SMALL_MARKET_BONUS = 1;
var LARGE_MARKET_BONUS = 2;
var ROLE_QUOTA = { 2: 3, 3: 1, 4: 1 };
var UNSELECTED_ROLE_BONUS = 1;
function buildingCapacity(id) {
  return BUILDINGS[id] ? BUILDINGS[id].cap : 0;
}
function buildingSpaces(id) {
  return BUILDINGS[id] ? BUILDINGS[id].spaces : 0;
}
var GOODS_SUPPLY_34 = {
  good_corn: 10,
  good_indigo: 11,
  good_sugar: 11,
  good_tobacco: 9,
  good_coffee: 9
};
var GOODS_SUPPLY_2 = {
  good_corn: 8,
  good_indigo: 9,
  good_sugar: 9,
  good_tobacco: 7,
  good_coffee: 7
};
var PLANT_COUNTS_34 = {
  plant_corn: 10,
  plant_indigo: 12,
  plant_sugar: 11,
  plant_tobacco: 9,
  plant_coffee: 8
};
var PLANT_COUNTS_2 = {
  plant_corn: 7,
  plant_indigo: 9,
  plant_sugar: 8,
  plant_tobacco: 6,
  plant_coffee: 5
};
var ROLES_IN_PLAY_NO_PROSPECTOR = [
  "role_settler",
  "role_mayor",
  "role_builder",
  "role_craftsman",
  "role_trader",
  "role_captain"
];
var ROLES_IN_PLAY_WITH_PROSPECTOR = [...ROLES_IN_PLAY_NO_PROSPECTOR, "role_prospector"];
var PLAYER_COUNT_RULES3 = {
  2: {
    startDoubloons: 3,
    startingPlantations: ["plant_indigo", "plant_corn"],
    faceupCount: 3,
    quarryCount: 5,
    plantationCounts: PLANT_COUNTS_2,
    goodsSupply: GOODS_SUPPLY_2,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: ROLE_QUOTA[2],
    shipCapacities: [4, 6],
    colonistSupply: 40,
    vpPool: 65
  },
  3: {
    startDoubloons: 2,
    startingPlantations: ["plant_indigo", "plant_indigo", "plant_corn"],
    faceupCount: 4,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_NO_PROSPECTOR,
    roleQuota: ROLE_QUOTA[3],
    shipCapacities: [4, 5, 6],
    colonistSupply: 55,
    vpPool: 75
  },
  4: {
    startDoubloons: 3,
    startingPlantations: ["plant_indigo", "plant_indigo", "plant_corn", "plant_corn"],
    faceupCount: 5,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: ROLE_QUOTA[4],
    shipCapacities: [5, 6, 7],
    colonistSupply: 75,
    vpPool: 100
  }
};
function buildingSupplyCount(id, n) {
  const b = BUILDINGS[id];
  if (b.cat === "large_violet") return 1;
  if (b.cat === "small_violet") return n === 2 ? 1 : 2;
  if (n === 2) return 2;
  if (id === "bld_small_indigo" || id === "bld_small_sugar") return 4;
  return 3;
}
function roleQuotaFor(n) {
  return PLAYER_COUNT_RULES3[n].roleQuota;
}

// ../../packages/games/island-core/src/engine.ts
var VALID_TIMEOUTS5 = TURN_TIMEOUT_OPTIONS;
var VALID_DIFFICULTIES5 = ["easy", "normal", "hard"];
function normalizeConfig5(raw) {
  const src = raw ?? {};
  const t = Number(src.turnTimeoutSeconds);
  const df = String(src.difficulty ?? "");
  return {
    turnTimeoutSeconds: VALID_TIMEOUTS5.includes(t) ? t : DEFAULT_TURN_TIMEOUT,
    difficulty: VALID_DIFFICULTIES5.includes(df) ? df : DEFAULT_CONFIG5.difficulty
  };
}
function illegal(code) {
  return { illegal: true, code };
}
function isIllegal(e) {
  return !!e && typeof e === "object" && e.illegal === true;
}
function validate(cond, code) {
  if (!cond) throw illegal(code);
}
function cloneState2(s) {
  return JSON.parse(JSON.stringify(s));
}
function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function zeroGoods() {
  const o = {};
  for (const g2 of GOOD_IDS) o[g2] = 0;
  return o;
}
function zeroPlant() {
  const o = {};
  for (const t of PLANTATION_IDS) o[t] = 0;
  return o;
}
function islandFilled(p) {
  return p.island.quarries + PLANTATION_IDS.reduce((a, t) => a + p.island.plantations[t], 0);
}
function totalColonists(p) {
  return PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) + p.staffed.quarries + p.buildings.reduce((a, b) => a + b.colonists, 0) + p.sanJuan;
}
function ownedBuilding(p, id) {
  return p.buildings.find((b) => b.id === id) || null;
}
function hasStaffed(p, id) {
  const b = ownedBuilding(p, id);
  return !!(b && b.colonists >= 1);
}
function totalCircles(p) {
  return islandFilled(p) + p.buildings.reduce((a, b) => a + buildingCapacity(b.id), 0);
}
function goodsCount(p) {
  return GOOD_IDS.reduce((a, g2) => a + p.goods[g2], 0);
}
function warehouseSlots(p) {
  return (hasStaffed(p, "bld_small_warehouse") ? WAREHOUSE_SLOTS.small : 0) + (hasStaffed(p, "bld_large_warehouse") ? WAREHOUSE_SLOTS.large : 0);
}
function chooserIdOf(state) {
  return state.roleState && state.roleState.chooserId ? state.roleState.chooserId : null;
}
function copyGoods(o) {
  const out = {};
  for (const g2 of GOOD_IDS) if (o[g2]) out[g2] = o[g2];
  return out;
}
function setup5(ctx) {
  const roster = ctx.players.slice().sort((a, b) => a.seat - b.seat);
  const n = roster.length;
  const rules = PLAYER_COUNT_RULES3[n];
  if (!rules) throw new Error("unsupported player count: " + n);
  const seed = String(ctx.rngSeed == null ? "island-seed" : ctx.rngSeed);
  const s = {
    seed,
    config: normalizeConfig5(ctx.config),
    phase: "ROLE_SELECT",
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
    goodsSupply: { ...rules.goodsSupply },
    buildingSupply: {},
    tradingHouse: [],
    ships: [],
    colonistSupply: rules.colonistSupply,
    colonistShip: n,
    vpPool: rules.vpPool,
    endTriggered: false,
    endReasons: []
  };
  for (let i = 0; i < n; i += 1) {
    s.players.push({
      id: roster[i].id,
      nickname: roster[i].nickname,
      seat: i,
      doubloons: rules.startDoubloons,
      vp: 0,
      island: { plantations: zeroPlant(), quarries: 0 },
      staffed: { plantations: zeroPlant(), quarries: 0 },
      buildings: [],
      citySpacesUsed: 0,
      sanJuan: 0,
      goods: zeroGoods()
    });
  }
  rules.startingPlantations.forEach((tile, i) => {
    s.players[i].island.plantations[tile] += 1;
  });
  const pool = [];
  for (const t of PLANTATION_IDS) {
    const used = rules.startingPlantations.filter((x) => x === t).length;
    const left = rules.plantationCounts[t] - used;
    for (let i = 0; i < left; i += 1) pool.push(t);
  }
  s.plantationDeck = createRng(s.seed).shuffle(pool);
  for (let i = 0; i < rules.faceupCount; i += 1) s.faceup.push(s.plantationDeck.shift());
  for (const id of BUILDING_IDS) s.buildingSupply[id] = buildingSupplyCount(id, n);
  for (const r of ROLE_IDS) s.roles[r] = { doubloons: 0, selectedBy: null };
  for (const p of s.players) s.picksThisRound[p.id] = 0;
  s.ships = rules.shipCapacities.map((cap) => ({ capacity: cap, kind: null, count: 0 }));
  return s;
}
function addEndReason(state, reason) {
  if (!state.endReasons.includes(reason)) state.endReasons.push(reason);
  state.endTriggered = true;
}
function drawPlantTiles(state, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (state.plantationDeck.length === 0 && state.plantationDiscard.length > 0) {
      state.reshuffleCount += 1;
      const rng = createRng(state.seed + ":reshuffle:" + state.reshuffleCount);
      state.plantationDeck = rng.shuffle(state.plantationDiscard);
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
  if (state.colonistSupply > 0) {
    state.colonistSupply -= 1;
    return "supply";
  }
  if (state.colonistShip > 0) {
    state.colonistShip -= 1;
    return "ship";
  }
  return null;
}
function settlerPickOptions(state, p) {
  const opts = [];
  for (const t of PLANTATION_IDS) if (state.faceup.includes(t)) opts.push(t);
  const chooserId = state.roleState ? state.roleState.chooserId : null;
  const canQuarry = p.id === chooserId || hasStaffed(p, "bld_construction_hut");
  if (canQuarry && state.quarrySupply > 0) opts.push("quarry");
  return opts;
}
function finishSettler(state, events) {
  const discarded = state.faceup.slice();
  state.plantationDiscard.push(...discarded);
  state.faceup = [];
  const drawn = drawPlantTiles(state, state.players.length + 1);
  events.push({ type: "TILES_REPLENISHED", discarded, drawn });
  afterRolePhase(state, events);
}
function advanceSettler(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (islandFilled(p) >= ISLAND_SPACES) {
      rs.actorIndex += 1;
      rs.step = "hacienda";
      continue;
    }
    if (rs.step === "hacienda") {
      if (hasStaffed(p, "bld_hacienda") && state.plantationDeck.length > 0) {
        state.phase = "SETTLER_HACIENDA";
        state.activeSeat = seat;
        return;
      }
      rs.step = "pick";
    }
    if (settlerPickOptions(state, p).length > 0) {
      state.phase = "SETTLER_PICK";
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
    rs.step = "hacienda";
  }
  finishSettler(state, events);
}
function applySettlerHacienda(state, p, action, events) {
  const rs = state.roleState;
  validate(hasStaffed(p, "bld_hacienda") && state.plantationDeck.length > 0, "NO_HACIENDA");
  validate(islandFilled(p) < ISLAND_SPACES, "NO_SPACE");
  validate(typeof action.draw === "boolean", "INVALID_ACTION");
  if (action.draw) {
    const tile = state.plantationDeck.shift();
    p.island.plantations[tile] += 1;
    events.push({ type: "HACIENDA_TILE", actorId: p.id, tile });
  }
  rs.step = "pick";
  advanceSettler(state, events);
}
function applySettlerPick(state, p, action, events) {
  const rs = state.roleState;
  validate(islandFilled(p) < ISLAND_SPACES, "NO_SPACE");
  const tile = action.tile;
  if (tile === null) {
    rs.actorIndex += 1;
    rs.step = "hacienda";
    advanceSettler(state, events);
    return;
  }
  validate(tile === "quarry" || PLANTATION_IDS.includes(tile), "TILE_NOT_AVAILABLE");
  const chooserId = rs.chooserId;
  let where;
  let id;
  let placedTile = null;
  if (tile === "quarry") {
    const allowed = p.id === chooserId || hasStaffed(p, "bld_construction_hut");
    validate(allowed && state.quarrySupply > 0, "QUARRY_UNAVAILABLE");
    state.quarrySupply -= 1;
    p.island.quarries += 1;
    where = "quarry";
    id = "quarry";
    events.push({ type: "TILE_TAKEN", actorId: p.id, tile: "quarry", source: "quarry" });
  } else {
    const pt = tile;
    const idx = state.faceup.indexOf(pt);
    validate(idx >= 0, "TILE_NOT_AVAILABLE");
    state.faceup.splice(idx, 1);
    p.island.plantations[pt] += 1;
    where = "plantation";
    id = pt;
    placedTile = pt;
    events.push({ type: "TILE_TAKEN", actorId: p.id, tile: pt, source: "faceup" });
  }
  if (hasStaffed(p, "bld_hospice")) {
    const from = takeColonistFromSupplyOrShip(state);
    if (from) {
      if (where === "quarry") p.staffed.quarries += 1;
      else if (placedTile) p.staffed.plantations[placedTile] += 1;
      events.push({ type: "COLONIST_PLACED", actorId: p.id, where, id, from, reason: "hospice" });
    }
  }
  rs.actorIndex += 1;
  rs.step = "hacienda";
  advanceSettler(state, events);
}
function zeroStaffedAndFill(p) {
  for (const t of PLANTATION_IDS) p.staffed.plantations[t] = 0;
  p.staffed.quarries = 0;
  for (const b of p.buildings) b.colonists = 0;
}
function fillAllCircles(p) {
  for (const t of PLANTATION_IDS) p.staffed.plantations[t] = p.island.plantations[t];
  p.staffed.quarries = p.island.quarries;
  for (const b of p.buildings) b.colonists = buildingCapacity(b.id);
}
function advanceMayorTake(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  if (state.colonistShip <= 0) {
    advanceMayorPlace(state, events);
    return;
  }
  for (let k = 0; k < n; k += 1) {
    const seat = (rs.takeCursorSeat + k) % n;
    const pid = state.players[seat].id;
    if (!rs.passed.includes(pid)) {
      rs.takeCursorSeat = seat;
      rs.stage = "take";
      state.phase = "MAYOR_TAKE";
      state.activeSeat = seat;
      return;
    }
  }
  advanceMayorPlace(state, events);
}
function advanceMayorPlace(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  rs.stage = "place";
  while (rs.placeIndex < n) {
    const seat = (rs.chooserSeat + rs.placeIndex) % n;
    const p = state.players[seat];
    const T = totalColonists(p);
    const C = totalCircles(p);
    if (T === 0 || C === 0 || T >= C) {
      if (T === 0) {
        zeroStaffedAndFill(p);
        p.sanJuan = 0;
      } else if (C === 0) {
        zeroStaffedAndFill(p);
        p.sanJuan = T;
      } else {
        fillAllCircles(p);
        p.sanJuan = T - C;
      }
      events.push({ type: "COLONISTS_PLACED", actorId: p.id, placed: Math.min(T, C), sanJuan: p.sanJuan });
      rs.placeIndex += 1;
      continue;
    }
    state.phase = "MAYOR_PLACE";
    state.activeSeat = seat;
    return;
  }
  finishMayor(state, events);
}
function finishMayor(state, events) {
  const n = state.players.length;
  let emptyBuildingCircles = 0;
  for (const p of state.players) {
    for (const b of p.buildings) emptyBuildingCircles += buildingCapacity(b.id) - b.colonists;
  }
  const need = Math.max(n, emptyBuildingCircles);
  if (state.colonistSupply < need) {
    addEndReason(state, "colonists");
    const added = state.colonistSupply;
    state.colonistShip += added;
    state.colonistSupply = 0;
    events.push({ type: "COLONIST_SHIP_REFILLED", need, added, shortfall: true });
  } else {
    state.colonistShip += need;
    state.colonistSupply -= need;
    events.push({ type: "COLONIST_SHIP_REFILLED", need, added: need, shortfall: false });
  }
  afterRolePhase(state, events);
}
function suggestMayorPlacement(state, p) {
  const T = totalColonists(p);
  const C = totalCircles(p);
  const P = Math.min(T, C);
  const plants = zeroPlant();
  const blds = {};
  for (const t of PLANTATION_IDS) plants[t] = Math.min(p.staffed.plantations[t] || 0, p.island.plantations[t]);
  let quarries = Math.min(p.staffed.quarries || 0, p.island.quarries);
  for (const b of p.buildings) blds[b.id] = Math.min(b.colonists || 0, buildingCapacity(b.id));
  const sumNow = () => PLANTATION_IDS.reduce((a, t) => a + plants[t], 0) + quarries + Object.keys(blds).reduce((a, id) => a + (blds[id] || 0), 0);
  if (P === 0) return { type: "MAYOR_PLACE", plantations: plants, quarries: 0, buildings: blds };
  if (T >= C) {
    for (const t of PLANTATION_IDS) plants[t] = p.island.plantations[t];
    quarries = p.island.quarries;
    for (const b of p.buildings) blds[b.id] = buildingCapacity(b.id);
    return { type: "MAYOR_PLACE", plantations: plants, quarries, buildings: blds };
  }
  let extra = P - sumNow();
  let guard = 0;
  while (extra > 0 && guard < 60) {
    guard += 1;
    let best = null;
    for (const b of p.buildings) {
      const def = BUILDINGS[b.id];
      const cur = blds[b.id] || 0;
      if (cur >= def.cap) continue;
      let score = 1;
      if (def.cat === "production") {
        const g2 = b.id === "bld_small_indigo" || b.id === "bld_indigo" ? "good_indigo" : b.id === "bld_small_sugar" || b.id === "bld_sugar" ? "good_sugar" : b.id === "bld_tobacco" ? "good_tobacco" : "good_coffee";
        const pt = PLANT_OF_GOOD[g2];
        const staffedT = plants[pt] || 0;
        if (staffedT > cur) score = 6;
        else if ((p.island.plantations[pt] || 0) > staffedT) score = 4;
        else score = 1;
      } else {
        score = 3;
      }
      if (!best || score > best.score + 1e-9) best = { score, kind: "building", id: b.id };
    }
    for (const g2 of GOOD_IDS) {
      const t = PLANT_OF_GOOD[g2];
      if (plants[t] >= p.island.plantations[t]) continue;
      let score = 1;
      if (t === "plant_corn") score = 3.5;
      else {
        const pb = PRODUCTION_BUILDING[g2];
        const owned = pb ? !!ownedBuilding(p, pb) : false;
        if (owned && pb) {
          const cols = blds[pb] || 0;
          if (cols > 0 && cols < buildingCapacity(pb)) score = 5;
          else score = 1.5;
        } else score = 1;
      }
      if (!best || score > best.score + 1e-9) best = { score, kind: "plantation", id: t };
    }
    if (quarries < p.island.quarries) {
      if (!best || 1 > best.score + 1e-9) best = { score: 1, kind: "quarry", id: "quarry" };
    }
    if (!best) break;
    if (best.kind === "building") blds[best.id] = (blds[best.id] || 0) + 1;
    else if (best.kind === "plantation") plants[best.id] += 1;
    else quarries += 1;
    extra -= 1;
  }
  return { type: "MAYOR_PLACE", plantations: plants, quarries, buildings: blds };
}
function applyMayorPlace(state, p, action, events) {
  const rs = state.roleState;
  const T = totalColonists(p);
  const C = totalCircles(p);
  const P = Math.min(T, C);
  const plIn = action.plantations === void 0 ? {} : action.plantations;
  validate(isPlainObject(plIn), "INVALID_PLACEMENT");
  const newPl = zeroPlant();
  let total = 0;
  for (const key of Object.keys(plIn)) {
    validate(PLANTATION_IDS.includes(key), "INVALID_PLACEMENT");
    const v = plIn[key];
    validate(typeof v === "number" && Number.isInteger(v) && v >= 0, "INVALID_PLACEMENT");
    validate(v <= p.island.plantations[key], "INVALID_PLACEMENT");
    newPl[key] = v;
    total += v;
  }
  const q = action.quarries === void 0 ? 0 : action.quarries;
  validate(typeof q === "number" && Number.isInteger(q) && q >= 0 && q <= p.island.quarries, "INVALID_PLACEMENT");
  total += q;
  const bIn = action.buildings === void 0 ? {} : action.buildings;
  validate(isPlainObject(bIn), "INVALID_PLACEMENT");
  const ownedIds = p.buildings.map((b) => b.id);
  const bCounts = {};
  for (const b of p.buildings) bCounts[b.id] = 0;
  for (const key of Object.keys(bIn)) {
    validate(!!BUILDINGS[key], "INVALID_PLACEMENT");
    const v = bIn[key];
    validate(typeof v === "number" && Number.isInteger(v) && v >= 0, "INVALID_PLACEMENT");
    if (!ownedIds.includes(key)) {
      validate(v === 0, "INVALID_PLACEMENT");
      continue;
    }
    validate(v <= buildingCapacity(key), "INVALID_PLACEMENT");
    bCounts[key] = v;
    total += v;
  }
  validate(total === P, "INVALID_PLACEMENT");
  p.staffed.plantations = newPl;
  p.staffed.quarries = q;
  for (const b of p.buildings) b.colonists = bCounts[b.id] || 0;
  p.sanJuan = T - total;
  events.push({ type: "COLONISTS_PLACED", actorId: p.id, placed: total, sanJuan: p.sanJuan });
  rs.placeIndex += 1;
  advanceMayorPlace(state, events);
}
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
  for (const id of BUILDING_IDS) {
    if (state.buildingSupply[id] <= 0) continue;
    if (ownedBuilding(p, id)) continue;
    if (buildingSpaces(id) > free) continue;
    const c = buildCostFields(p, id, isChooser);
    if (c.cost > p.doubloons) continue;
    out.push({
      buildingId: id,
      cost: c.cost,
      baseCost: c.baseCost,
      quarryDiscount: c.quarryDiscount,
      privilegeDiscount: c.privilegeDiscount,
      spaces: c.spaces
    });
  }
  out.sort((a, b) => a.cost - b.cost || BUILDING_INDEX[a.buildingId] - BUILDING_INDEX[b.buildingId]);
  return out;
}
function advanceBuilder(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (buildableList(state, p).length > 0) {
      state.phase = "BUILDER";
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
  }
  afterRolePhase(state, events);
}
function applyBuilderBuild(state, p, action, events) {
  const rs = state.roleState;
  const id = action.buildingId;
  validate(typeof id === "string" && !!BUILDINGS[id], "BUILDING_UNAVAILABLE");
  const def = BUILDINGS[id];
  validate(state.buildingSupply[id] > 0, "BUILDING_UNAVAILABLE");
  validate(!ownedBuilding(p, id), "ALREADY_OWNED");
  validate(CITY_SPACES - p.citySpacesUsed >= def.spaces, "NOT_ENOUGH_SPACES");
  const c = buildCostFields(p, id, p.id === rs.chooserId);
  validate(c.cost <= p.doubloons, "NOT_ENOUGH_MONEY");
  const hadUniversity = hasStaffed(p, "bld_university");
  p.doubloons -= c.cost;
  state.buildingSupply[id] -= 1;
  const built = { id, colonists: 0 };
  p.buildings.push(built);
  p.citySpacesUsed += def.spaces;
  events.push({
    type: "BUILDING_BUILT",
    actorId: p.id,
    buildingId: id,
    paid: c.cost,
    quarryDiscount: c.quarryDiscount,
    privilegeDiscount: c.privilegeDiscount
  });
  if (hadUniversity) {
    const from = takeColonistFromSupplyOrShip(state);
    if (from) {
      built.colonists = 1;
      events.push({ type: "COLONIST_PLACED", actorId: p.id, where: "building", id, from, reason: "university" });
    }
  }
  if (p.citySpacesUsed === CITY_SPACES) addEndReason(state, "city12");
  rs.actorIndex += 1;
  advanceBuilder(state, events);
}
function rawProductionFor(p) {
  const raw = zeroGoods();
  raw.good_corn = p.staffed.plantations.plant_corn;
  for (const g2 of ["good_indigo", "good_sugar", "good_tobacco", "good_coffee"]) {
    const pt = PLANT_OF_GOOD[g2];
    let circles = 0;
    for (const bid2 of PRODUCTION_BUILDINGS_BY_GOOD[g2]) {
      circles += p.buildings.filter((b) => b.id === bid2).reduce((a, b) => a + b.colonists, 0);
    }
    raw[g2] = Math.min(p.staffed.plantations[pt], circles);
  }
  return raw;
}
function craftsmanOptions(state, rs, chooser) {
  return GOOD_IDS.filter((g2) => {
    const raw = rs.raws[chooser.id];
    return !!raw && (raw[g2] || 0) >= 1 && state.goodsSupply[g2] > 0;
  });
}
function enterCraftsman(state, events) {
  const n = state.players.length;
  const chooserSeat = state.selectorCursorSeat;
  const chooserId = state.players[chooserSeat].id;
  const rs = { chooserId, chooserSeat, produced: {}, totals: {}, raws: {} };
  state.roleState = rs;
  const blockedBy = {};
  for (let k = 0; k < n; k += 1) {
    const seat = (chooserSeat + k) % n;
    const p = state.players[seat];
    const raw = rawProductionFor(p);
    const got = zeroGoods();
    for (const g2 of GOOD_IDS) {
      got[g2] = Math.min(raw[g2], state.goodsSupply[g2]);
      state.goodsSupply[g2] -= got[g2];
      p.goods[g2] += got[g2];
    }
    rs.raws[p.id] = copyGoods(raw);
    rs.produced[p.id] = copyGoods(got);
    rs.totals[p.id] = GOOD_IDS.reduce((a, g2) => a + got[g2], 0);
    const blockedOut = {};
    for (const g2 of GOOD_IDS) if (raw[g2] > got[g2]) blockedOut[g2] = raw[g2] - got[g2];
    blockedBy[p.id] = blockedOut;
  }
  for (let k = 0; k < n; k += 1) {
    const seat = (chooserSeat + k) % n;
    const p = state.players[seat];
    const produced = rs.produced[p.id] || {};
    const kinds = GOOD_IDS.filter((g2) => (produced[g2] || 0) > 0).length;
    const factoryIncome = hasStaffed(p, "bld_factory") ? FACTORY_INCOME[kinds] : 0;
    if (factoryIncome > 0) p.doubloons += factoryIncome;
    const producedOut = {};
    for (const g2 of GOOD_IDS) if ((produced[g2] || 0) > 0) producedOut[g2] = produced[g2];
    const blockedOut = blockedBy[p.id];
    const blocked = blockedOut && Object.keys(blockedOut).length > 0 ? { blocked: blockedOut } : {};
    events.push({ type: "GOODS_PRODUCED", actorId: p.id, produced: producedOut, ...blocked, factoryIncome });
  }
  const chooser = state.players[chooserSeat];
  const opts = craftsmanOptions(state, rs, chooser);
  if ((rs.totals[chooser.id] || 0) >= 1 && opts.length > 0) {
    state.phase = "CRAFTSMAN";
    state.activeSeat = chooserSeat;
    return;
  }
  afterRolePhase(state, events);
}
function applyCraftsmanExtra(state, p, action, events) {
  const rs = state.roleState;
  const good = action.good;
  if (good !== null) {
    validate(typeof good === "string" && GOOD_IDS.includes(good), "GOOD_NOT_PRODUCIBLE");
    const raw = rs.raws[p.id];
    validate(!!raw && (raw[good] || 0) >= 1, "GOOD_NOT_PRODUCIBLE");
    validate(state.goodsSupply[good] > 0, "SUPPLY_EMPTY");
    state.goodsSupply[good] -= 1;
    p.goods[good] += 1;
    events.push({ type: "EXTRA_GOOD_TAKEN", actorId: p.id, good });
  }
  afterRolePhase(state, events);
}
function traderPrice(state, p, g2) {
  const chooserId = chooserIdOf(state);
  const privileged = p.id === chooserId ? 1 : 0;
  const marketBonus = (hasStaffed(p, "bld_small_market") ? SMALL_MARKET_BONUS : 0) + (hasStaffed(p, "bld_large_market") ? LARGE_MARKET_BONUS : 0);
  return {
    good: g2,
    price: GOOD_PRICE[g2] + privileged + marketBonus,
    basePrice: GOOD_PRICE[g2],
    privileged: privileged === 1,
    marketBonus
  };
}
function sellableList(state, p) {
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) return [];
  const out = [];
  for (const g2 of GOOD_IDS) {
    if (p.goods[g2] <= 0) continue;
    if (state.tradingHouse.includes(g2) && !hasStaffed(p, "bld_office")) continue;
    out.push(traderPrice(state, p, g2));
  }
  return out;
}
function advanceTrader(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  while (rs.actorIndex < n) {
    if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
      finishTrader(state, events);
      return;
    }
    const seat = (rs.chooserSeat + rs.actorIndex) % n;
    const p = state.players[seat];
    if (sellableList(state, p).length > 0) {
      state.phase = "TRADER";
      state.activeSeat = seat;
      return;
    }
    rs.actorIndex += 1;
  }
  finishTrader(state, events);
}
function finishTrader(state, events) {
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
    const goods = state.tradingHouse.slice();
    for (const g2 of goods) state.goodsSupply[g2] += 1;
    state.tradingHouse = [];
    events.push({ type: "TRADING_HOUSE_EMPTIED", goods });
  }
  afterRolePhase(state, events);
}
function applyTraderSell(state, p, action, events) {
  const rs = state.roleState;
  const good = action.good;
  if (good === null) {
    rs.actorIndex += 1;
    advanceTrader(state, events);
    return;
  }
  validate(typeof good === "string" && GOOD_IDS.includes(good), "GOOD_NOT_AVAILABLE");
  validate(p.goods[good] > 0, "GOOD_NOT_AVAILABLE");
  validate(state.tradingHouse.length < TRADING_HOUSE_CAPACITY, "TRADE_HOUSE_FULL");
  validate(!state.tradingHouse.includes(good) || hasStaffed(p, "bld_office"), "DUPLICATE_GOOD");
  const pr = traderPrice(state, p, good);
  p.goods[good] -= 1;
  state.tradingHouse.push(good);
  p.doubloons += pr.price;
  events.push({ type: "GOOD_SOLD", actorId: p.id, good, price: pr.price, privileged: pr.privileged, marketBonus: pr.marketBonus });
  if (state.tradingHouse.length >= TRADING_HOUSE_CAPACITY) {
    finishTrader(state, events);
  } else {
    rs.actorIndex += 1;
    advanceTrader(state, events);
  }
}
function legalLoadOptions(state, p) {
  const rs = state.roleState;
  if (!rs || state.currentRole !== "role_captain") return [];
  const cap = rs;
  const opts = [];
  const harbor = hasStaffed(p, "bld_harbor");
  const captainBonus = p.id === cap.chooserId && !cap.firstLoadDone;
  const vpOf = (count) => count + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  for (const g2 of GOOD_IDS) {
    const held = p.goods[g2];
    if (held <= 0) continue;
    const sameIdx = state.ships.findIndex((s) => s.kind === g2);
    if (sameIdx >= 0) {
      const s = state.ships[sameIdx];
      if (s.count < s.capacity) {
        const k = Math.min(held, s.capacity - s.count);
        opts.push({ kind: "ship", good: g2, shipIndex: sameIdx, count: k, vp: vpOf(k) });
      }
    } else {
      const empties = [];
      state.ships.forEach((s, i) => {
        if (s.kind === null) empties.push(i);
      });
      if (empties.length > 0) {
        const ks = empties.map((i) => Math.min(held, state.ships[i].capacity));
        const kmax = Math.max(...ks);
        if (kmax >= 1) {
          empties.forEach((idx, j) => {
            if (ks[j] === kmax) opts.push({ kind: "ship", good: g2, shipIndex: idx, count: kmax, vp: vpOf(kmax) });
          });
        }
      }
    }
    if (hasStaffed(p, "bld_wharf") && !(cap.wharfUsed && cap.wharfUsed[p.id])) {
      opts.push({ kind: "wharf", good: g2, count: held, vp: vpOf(held) });
    }
  }
  return opts;
}
function awardVp(state, p, amount) {
  if (amount <= 0) return;
  const fromPool = Math.min(amount, state.vpPool);
  state.vpPool -= fromPool;
  p.vp += amount;
  if (state.vpPool === 0 && !state.endReasons.includes("vp_pool")) addEndReason(state, "vp_pool");
}
function advanceCaptainLoading(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  for (let k = 0; k < n; k += 1) {
    const seat = (rs.cursorSeat + k) % n;
    const p = state.players[seat];
    if (legalLoadOptions(state, p).length > 0) {
      rs.cursorSeat = seat;
      state.phase = "CAPTAIN";
      state.activeSeat = seat;
      return;
    }
  }
  advanceCaptainStore(state, events);
}
function keepAllPossible(p) {
  const held = GOOD_IDS.filter((g2) => p.goods[g2] > 0);
  const h = held.length;
  if (h === 0) return true;
  const W = warehouseSlots(p);
  if (h <= W) return true;
  if (h === W + 1 && held.some((g2) => p.goods[g2] === 1)) return true;
  return false;
}
function advanceCaptainStore(state, events) {
  const rs = state.roleState;
  const n = state.players.length;
  while (rs.storeIndex < n) {
    const seat = (rs.chooserSeat + rs.storeIndex) % n;
    const p = state.players[seat];
    if (!keepAllPossible(p)) {
      state.phase = "CAPTAIN_STORE";
      state.activeSeat = seat;
      return;
    }
    rs.storeIndex += 1;
  }
  finishCaptain(state, events);
}
function lexLess(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const ia = GOOD_IDS.indexOf(a[i]);
    const ib = GOOD_IDS.indexOf(b[i]);
    if (ia !== ib) return ia < ib;
  }
  return a.length < b.length;
}
function suggestCaptainStore(state, p) {
  const W = warehouseSlots(p);
  const held = GOOD_IDS.filter((g2) => p.goods[g2] > 0);
  const val = (g2) => 1 + GOOD_PRICE[g2];
  const holder = { best: null };
  const checkSubset = (subset) => {
    if (subset.length > W) return;
    const remaining = held.filter((g2) => !subset.includes(g2));
    let win = null;
    for (const g2 of remaining) {
      if (win === null || val(g2) > val(win)) win = g2;
    }
    const score = subset.reduce((a, g2) => a + p.goods[g2] * val(g2), 0) + (win ? val(win) : 0);
    const cur = holder.best;
    if (!cur || score > cur.score + 1e-9 || Math.abs(score - cur.score) < 1e-9 && (subset.length < cur.subset.length || subset.length === cur.subset.length && lexLess(subset, cur.subset))) {
      holder.best = { score, subset: subset.slice(), win };
    }
  };
  const nHeld = held.length;
  for (let mask = 0; mask < 1 << nHeld; mask += 1) {
    const subset = [];
    held.forEach((g2, i) => {
      if (mask & 1 << i) subset.push(g2);
    });
    if (subset.length <= W) checkSubset(subset);
  }
  const chosen = holder.best;
  const action = {
    type: "CAPTAIN_STORE",
    warehouseKinds: chosen ? chosen.subset.slice() : []
  };
  if (chosen && chosen.win) action.windroseGood = chosen.win;
  return action;
}
function applyCaptainLoad(state, p, action, events) {
  const rs = state.roleState;
  const opts = legalLoadOptions(state, p);
  const opt = opts.find((o) => o.kind === "ship" && o.good === action.good && o.shipIndex === action.shipIndex);
  validate(!!opt, "ILLEGAL_LOAD");
  const k = opt.count;
  const ship = state.ships[action.shipIndex];
  p.goods[action.good] -= k;
  ship.kind = action.good;
  ship.count += k;
  const harbor = hasStaffed(p, "bld_harbor");
  const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
  const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  if (captainBonus) rs.firstLoadDone = true;
  awardVp(state, p, vp);
  events.push({
    type: "GOODS_SHIPPED",
    actorId: p.id,
    good: action.good,
    shipIndex: action.shipIndex,
    count: k,
    vp,
    harbor,
    captainBonus
  });
  rs.cursorSeat = (p.seat + 1) % state.players.length;
  advanceCaptainLoading(state, events);
}
function applyCaptainWharf(state, p, action, events) {
  const rs = state.roleState;
  validate(typeof action.good === "string" && GOOD_IDS.includes(action.good), "ILLEGAL_LOAD");
  const allowed = hasStaffed(p, "bld_wharf") && !rs.wharfUsed[p.id] && p.goods[action.good] > 0;
  validate(allowed, "WHARF_UNAVAILABLE");
  const k = p.goods[action.good];
  p.goods[action.good] = 0;
  state.goodsSupply[action.good] += k;
  rs.wharfUsed[p.id] = true;
  const harbor = hasStaffed(p, "bld_harbor");
  const captainBonus = p.id === rs.chooserId && !rs.firstLoadDone;
  const vp = k + (harbor ? HARBOR_VP : 0) + (captainBonus ? CAPTAIN_FIRST_LOAD_VP : 0);
  if (captainBonus) rs.firstLoadDone = true;
  if (!rs.wharfCargo) rs.wharfCargo = {};
  rs.wharfCargo[p.id] = { good: action.good, count: k, vp };
  awardVp(state, p, vp);
  events.push({ type: "WHARF_USED", actorId: p.id, good: action.good, count: k, vp, harbor, captainBonus });
  rs.cursorSeat = (p.seat + 1) % state.players.length;
  advanceCaptainLoading(state, events);
}
function applyCaptainStore(state, p, action, events) {
  const rs = state.roleState;
  const W = warehouseSlots(p);
  const wk = action.warehouseKinds;
  validate(Array.isArray(wk), "INVALID_STORAGE");
  const uniq = [];
  for (const g2 of wk) {
    validate(typeof g2 === "string" && GOOD_IDS.includes(g2), "INVALID_STORAGE");
    validate(!uniq.includes(g2), "INVALID_STORAGE");
    validate(p.goods[g2] > 0, "INVALID_STORAGE");
    uniq.push(g2);
  }
  validate(uniq.length <= W, "INVALID_STORAGE");
  const win = action.windroseGood;
  if (win !== void 0 && win !== null) {
    validate(typeof win === "string" && GOOD_IDS.includes(win), "INVALID_STORAGE");
    validate(p.goods[win] > 0, "INVALID_STORAGE");
    validate(!uniq.includes(win), "INVALID_STORAGE");
  }
  const kept = {};
  const returned = {};
  for (const g2 of GOOD_IDS) {
    const keep = uniq.includes(g2) ? p.goods[g2] : win === g2 ? 1 : 0;
    const back = p.goods[g2] - keep;
    p.goods[g2] = keep;
    state.goodsSupply[g2] += back;
    if (keep > 0) kept[g2] = keep;
    if (back > 0) returned[g2] = back;
  }
  events.push({ type: "GOODS_STORED", actorId: p.id, kept, returned });
  rs.storeIndex += 1;
  advanceCaptainStore(state, events);
}
function finishCaptain(state, events) {
  const unloaded = [];
  state.ships.forEach((s, i) => {
    if (s.kind !== null && s.count === s.capacity) {
      state.goodsSupply[s.kind] += s.count;
      unloaded.push({ index: i, good: s.kind, count: s.count });
      s.kind = null;
      s.count = 0;
    }
  });
  if (unloaded.length > 0) events.push({ type: "SHIPS_UNLOADED", ships: unloaded });
  afterRolePhase(state, events);
}
function scorePlayer2(state, p) {
  let buildingVp = 0;
  for (const b of p.buildings) buildingVp += BUILDINGS[b.id].vp;
  let largeBonus = 0;
  const occupied = (id) => p.buildings.some((b) => b.id === id && b.colonists >= 1);
  if (occupied("bld_guild_hall")) {
    const small = p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id)).length;
    const large = p.buildings.filter((b) => LARGE_PRODUCTION_IDS.includes(b.id)).length;
    largeBonus += GUILD_HALL_WEIGHTS.small * small + GUILD_HALL_WEIGHTS.large * large;
  }
  if (occupied("bld_residence")) {
    largeBonus += RESIDENCE_BONUS[Math.min(12, islandFilled(p))];
  }
  if (occupied("bld_fortress")) {
    largeBonus += Math.floor(totalColonists(p) / FORTRESS_DIVISOR);
  }
  if (occupied("bld_customs_house")) {
    largeBonus += Math.floor(p.vp / CUSTOMS_HOUSE_DIVISOR);
  }
  if (occupied("bld_city_hall")) {
    const violet = p.buildings.filter(
      (b) => BUILDINGS[b.id].cat === "small_violet" || BUILDINGS[b.id].cat === "large_violet"
    ).length;
    largeBonus += CITY_HALL_PER_VIOLET * violet;
  }
  const score = p.vp + buildingVp + largeBonus;
  const gCount = goodsCount(p);
  const tiebreak = p.doubloons + gCount;
  return {
    score,
    details: {
      vp: p.vp,
      buildingVp,
      largeBonus,
      doubloons: p.doubloons,
      goodsCount: gCount,
      tiebreak,
      islandFilled: islandFilled(p),
      buildings: p.buildings.length,
      colonists: totalColonists(p),
      citySpaces: p.citySpacesUsed
    },
    tiebreak
  };
}
function buildRankings(state) {
  const rows = state.players.map((p) => {
    const sc = scorePlayer2(state, p);
    return { playerId: p.id, seat: p.seat, score: sc.score, tiebreak: sc.tiebreak, details: sc.details };
  });
  rows.sort((a, b) => b.score - a.score || b.tiebreak - a.tiebreak || a.seat - b.seat);
  let prev = null;
  const out = [];
  rows.forEach((r, i) => {
    let rank = i + 1;
    if (prev && prev.score === r.score && prev.tiebreak === r.tiebreak) rank = prev.rank;
    const entry = { playerId: r.playerId, rank, score: r.score, details: r.details };
    out.push(entry);
    prev = { rank, score: r.score, tiebreak: r.tiebreak };
  });
  return out;
}
function finishRound(state, events) {
  const n = state.players.length;
  const inPlay = PLAYER_COUNT_RULES3[n].roleTypesInPlay;
  const unselected = [];
  for (const role of inPlay) {
    if (state.roles[role].selectedBy === null) {
      state.roles[role].doubloons += UNSELECTED_ROLE_BONUS;
      unselected.push(role);
    }
  }
  for (const role of ROLE_IDS) state.roles[role].selectedBy = null;
  state.governorSeat = (state.governorSeat + 1) % n;
  state.selectorCursorSeat = state.governorSeat;
  for (const p of state.players) state.picksThisRound[p.id] = 0;
  events.push({
    type: "ROUND_ENDED",
    round: state.round,
    nextGovernorId: state.players[state.governorSeat].id,
    unselected
  });
  if (state.endTriggered) {
    const rankings = buildRankings(state);
    state.rankings = rankings;
    state.phase = "GAME_OVER";
    state.activeSeat = null;
    state.currentRole = null;
    state.roleState = null;
    events.push({ type: "GAME_OVER", rankings });
  } else {
    state.round += 1;
    state.phase = "ROLE_SELECT";
    state.activeSeat = state.governorSeat;
    state.currentRole = null;
    state.roleState = null;
    events.push({ type: "ROUND_START", round: state.round, governorId: state.players[state.governorSeat].id });
  }
}
function afterRolePhase(state, events) {
  const n = state.players.length;
  const quota = roleQuotaFor(n);
  const allDone = state.players.every((p) => (state.picksThisRound[p.id] || 0) >= quota);
  if (allDone) {
    finishRound(state, events);
    return;
  }
  for (let k = 1; k <= n; k += 1) {
    const seat = (state.selectorCursorSeat + k) % n;
    const pid = state.players[seat].id;
    if ((state.picksThisRound[pid] || 0) < quota) {
      state.selectorCursorSeat = seat;
      state.phase = "ROLE_SELECT";
      state.activeSeat = seat;
      state.currentRole = null;
      state.roleState = null;
      return;
    }
  }
  finishRound(state, events);
}
function beginRole(state, role, events) {
  const chooserSeat = state.selectorCursorSeat;
  const chooserId = state.players[chooserSeat].id;
  if (role === "role_settler") {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0, step: "hacienda" };
    advanceSettler(state, events);
  } else if (role === "role_mayor") {
    const rs = { chooserId, chooserSeat, stage: "take", takeCursorSeat: chooserSeat, passed: [], placeIndex: 0 };
    state.roleState = rs;
    if (state.colonistSupply > 0) {
      state.colonistSupply -= 1;
      state.players[chooserSeat].sanJuan += 1;
      events.push({ type: "COLONIST_TAKEN", actorId: chooserId, from: "supply", reason: "privilege" });
    }
    advanceMayorTake(state, events);
  } else if (role === "role_builder") {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
    advanceBuilder(state, events);
  } else if (role === "role_craftsman") {
    enterCraftsman(state, events);
  } else if (role === "role_trader") {
    state.roleState = { chooserId, chooserSeat, actorIndex: 0 };
    advanceTrader(state, events);
  } else if (role === "role_captain") {
    state.roleState = { chooserId, chooserSeat, cursorSeat: chooserSeat, firstLoadDone: false, wharfUsed: {}, wharfCargo: {}, storeIndex: 0 };
    advanceCaptainLoading(state, events);
  } else {
    afterRolePhase(state, events);
  }
}
function applyAction5(state, playerId, action) {
  let next;
  const events = [];
  try {
    next = cloneState2(state);
    const actorSeat = next.players.findIndex((p2) => p2.id === playerId);
    validate(actorSeat >= 0, "NOT_YOUR_TURN");
    validate(next.phase !== "GAME_OVER" && next.activeSeat !== null && actorSeat === next.activeSeat, "NOT_YOUR_TURN");
    validate(!!action && typeof action === "object" && typeof action.type === "string", "INVALID_ACTION");
    const p = next.players[actorSeat];
    const type = action.type;
    switch (next.phase) {
      case "ROLE_SELECT": {
        validate(type === "SELECT_ROLE", "INVALID_ACTION");
        const a = action;
        const n = next.players.length;
        const inPlay = PLAYER_COUNT_RULES3[n].roleTypesInPlay;
        const role = a.role;
        validate(typeof role === "string" && inPlay.includes(role), "ROLE_NOT_AVAILABLE");
        validate(next.roles[role].selectedBy === null, "ROLE_ALREADY_TAKEN");
        const taken = next.roles[role].doubloons + (role === "role_prospector" ? 1 : 0);
        p.doubloons += taken;
        next.roles[role].doubloons = 0;
        next.roles[role].selectedBy = p.id;
        next.picksThisRound[p.id] = (next.picksThisRound[p.id] || 0) + 1;
        events.push({ type: "ROLE_SELECTED", actorId: p.id, role, doubloonsTaken: taken });
        next.currentRole = role;
        next.roleState = null;
        if (role === "role_prospector") {
          next.currentRole = null;
          afterRolePhase(next, events);
        } else {
          beginRole(next, role, events);
        }
        break;
      }
      case "SETTLER_HACIENDA": {
        validate(type === "SETTLER_HACIENDA", "INVALID_ACTION");
        applySettlerHacienda(next, p, action, events);
        break;
      }
      case "SETTLER_PICK": {
        validate(type === "SETTLER_PICK", "INVALID_ACTION");
        applySettlerPick(next, p, action, events);
        break;
      }
      case "MAYOR_TAKE": {
        validate(type === "MAYOR_TAKE", "INVALID_ACTION");
        const a = action;
        const rs = next.roleState;
        validate(typeof a.take === "boolean", "INVALID_ACTION");
        validate(next.colonistShip > 0, "SHIP_EMPTY");
        if (a.take) {
          next.colonistShip -= 1;
          p.sanJuan += 1;
          rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
          events.push({ type: "COLONIST_TAKEN", actorId: p.id, from: "ship", reason: "ship" });
        } else {
          if (!rs.passed.includes(p.id)) rs.passed.push(p.id);
          rs.takeCursorSeat = (actorSeat + 1) % next.players.length;
        }
        advanceMayorTake(next, events);
        break;
      }
      case "MAYOR_PLACE": {
        validate(type === "MAYOR_PLACE", "INVALID_ACTION");
        applyMayorPlace(next, p, action, events);
        break;
      }
      case "BUILDER": {
        validate(type === "BUILDER_BUILD" || type === "BUILDER_PASS", "INVALID_ACTION");
        if (type === "BUILDER_BUILD") {
          applyBuilderBuild(next, p, action, events);
        } else {
          next.roleState.actorIndex += 1;
          advanceBuilder(next, events);
        }
        break;
      }
      case "CRAFTSMAN": {
        validate(type === "CRAFTSMAN_EXTRA", "INVALID_ACTION");
        applyCraftsmanExtra(next, p, action, events);
        break;
      }
      case "TRADER": {
        validate(type === "TRADER_SELL", "INVALID_ACTION");
        applyTraderSell(next, p, action, events);
        break;
      }
      case "CAPTAIN": {
        validate(type === "CAPTAIN_LOAD" || type === "CAPTAIN_WHARF", "INVALID_ACTION");
        if (type === "CAPTAIN_LOAD") applyCaptainLoad(next, p, action, events);
        else applyCaptainWharf(next, p, action, events);
        break;
      }
      case "CAPTAIN_STORE": {
        validate(type === "CAPTAIN_STORE", "INVALID_ACTION");
        applyCaptainStore(next, p, action, events);
        break;
      }
      default: {
        validate(false, "INVALID_ACTION");
      }
    }
    next.actionSeq = (next.actionSeq || 0) + 1;
    return { valid: true, nextState: next, events };
  } catch (e) {
    if (isIllegal(e)) {
      return { valid: false, errorCode: e.code, error: e.code };
    }
    throw e;
  }
}
function getValidActions4(state, playerId) {
  if (!state || state.phase === "GAME_OVER") return [];
  const seat = state.players.findIndex((p2) => p2.id === playerId);
  if (seat < 0 || state.activeSeat !== seat) return [];
  const p = state.players[seat];
  const push = (action, label) => ({
    type: action.type,
    label,
    action
  });
  const out = [];
  switch (state.phase) {
    case "ROLE_SELECT": {
      const inPlay = PLAYER_COUNT_RULES3[state.players.length].roleTypesInPlay;
      for (const role of inPlay) {
        if (state.roles[role].selectedBy === null) out.push(push({ type: "SELECT_ROLE", role }, "SELECT_ROLE:" + role));
      }
      break;
    }
    case "SETTLER_HACIENDA": {
      out.push(push({ type: "SETTLER_HACIENDA", draw: true }, "SETTLER_HACIENDA:true"));
      out.push(push({ type: "SETTLER_HACIENDA", draw: false }, "SETTLER_HACIENDA:false"));
      break;
    }
    case "SETTLER_PICK": {
      for (const tile of settlerPickOptions(state, p)) out.push(push({ type: "SETTLER_PICK", tile }, "SETTLER_PICK:" + tile));
      out.push(push({ type: "SETTLER_PICK", tile: null }, "SETTLER_PICK:null"));
      break;
    }
    case "MAYOR_TAKE": {
      out.push(push({ type: "MAYOR_TAKE", take: true }, "MAYOR_TAKE:true"));
      out.push(push({ type: "MAYOR_TAKE", take: false }, "MAYOR_TAKE:false"));
      break;
    }
    case "MAYOR_PLACE": {
      out.push(push(suggestMayorPlacement(state, p), "MAYOR_PLACE:suggested"));
      break;
    }
    case "BUILDER": {
      for (const item of buildableList(state, p)) {
        out.push(push({ type: "BUILDER_BUILD", buildingId: item.buildingId }, "BUILDER_BUILD:" + item.buildingId));
      }
      out.push(push({ type: "BUILDER_PASS" }, "BUILDER_PASS"));
      break;
    }
    case "CRAFTSMAN": {
      const rs = state.roleState;
      for (const g2 of craftsmanOptions(state, rs, p)) out.push(push({ type: "CRAFTSMAN_EXTRA", good: g2 }, "CRAFTSMAN_EXTRA:" + g2));
      out.push(push({ type: "CRAFTSMAN_EXTRA", good: null }, "CRAFTSMAN_EXTRA:null"));
      break;
    }
    case "TRADER": {
      for (const s of sellableList(state, p)) out.push(push({ type: "TRADER_SELL", good: s.good }, "TRADER_SELL:" + s.good));
      out.push(push({ type: "TRADER_SELL", good: null }, "TRADER_SELL:null"));
      break;
    }
    case "CAPTAIN": {
      for (const o of legalLoadOptions(state, p)) {
        if (o.kind === "ship") {
          out.push(push({ type: "CAPTAIN_LOAD", good: o.good, shipIndex: o.shipIndex }, "CAPTAIN_LOAD:" + o.good + ":" + o.shipIndex));
        } else {
          out.push(push({ type: "CAPTAIN_WHARF", good: o.good }, "CAPTAIN_WHARF:" + o.good));
        }
      }
      break;
    }
    case "CAPTAIN_STORE": {
      out.push(push(suggestCaptainStore(state, p), "CAPTAIN_STORE:suggested"));
      break;
    }
    default:
      break;
  }
  return out;
}
function getHints(state, playerId) {
  const p = state.players.find((x) => x.id === playerId) || state.players[0];
  const isActive = state.activeSeat !== null && !!state.players[state.activeSeat] && state.players[state.activeSeat].id === p.id;
  const hints = {
    canAct: isActive && state.phase !== "GAME_OVER",
    activeSeat: state.activeSeat,
    selectableRoles: [],
    settler: { canHacienda: false, pickOptions: [], islandFree: ISLAND_SPACES - islandFilled(p) },
    mayor: {
      totalColonists: totalColonists(p),
      totalCircles: totalCircles(p),
      mustPlace: Math.min(totalColonists(p), totalCircles(p)),
      emptyCircles: 0
    },
    builder: { freeSpaces: CITY_SPACES - p.citySpacesUsed, buildable: buildableList(state, p) },
    craftsman: { production: {}, privilegeOptions: [] },
    trader: { sellable: sellableList(state, p), tradeHouseFull: state.tradingHouse.length >= TRADING_HOUSE_CAPACITY },
    captain: { loads: [], wharfAvailable: false, storeNeeded: !keepAllPossible(p), warehouseSlots: warehouseSlots(p) }
  };
  if (state.phase === "ROLE_SELECT" && isActive) {
    const inPlay = PLAYER_COUNT_RULES3[state.players.length].roleTypesInPlay;
    hints.selectableRoles = inPlay.filter((r) => state.roles[r].selectedBy === null);
  }
  if (state.phase === "SETTLER_HACIENDA" && isActive) hints.settler.canHacienda = true;
  if (state.phase === "SETTLER_PICK" && isActive) hints.settler.pickOptions = settlerPickOptions(state, p);
  const T = totalColonists(p);
  const C = totalCircles(p);
  hints.mayor.totalColonists = T;
  hints.mayor.totalCircles = C;
  hints.mayor.mustPlace = Math.min(T, C);
  const used = PLANTATION_IDS.reduce((a, t) => a + p.staffed.plantations[t], 0) + p.staffed.quarries + p.buildings.reduce((a, b) => a + b.colonists, 0);
  hints.mayor.emptyCircles = C - used;
  if (state.roleState && state.roleState.chooserId && state.phase === "MAYOR_PLACE") {
    hints.mayor.suggested = suggestMayorPlacement(state, p);
  }
  if (state.currentRole === "role_craftsman" && state.roleState) {
    const rs = state.roleState;
    const prod = rs.produced ? rs.produced[p.id] : void 0;
    if (prod) {
      const raws = rs.raws[p.id] || {};
      for (const g2 of GOOD_IDS) {
        const raw = raws[g2] || 0;
        const got = prod[g2] || 0;
        if (raw > 0 || got > 0) hints.craftsman.production[g2] = { raw, got };
      }
      if (state.phase === "CRAFTSMAN" && rs.chooserId === p.id) {
        hints.craftsman.privilegeOptions = craftsmanOptions(state, rs, p);
      }
    }
  }
  hints.trader.sellable = sellableList(state, p);
  const chId = chooserIdOf(state);
  const harbor = hasStaffed(p, "bld_harbor");
  const cap = state.currentRole === "role_captain" && state.roleState ? state.roleState : null;
  const capBonus = chId === p.id && !!cap && !cap.firstLoadDone;
  hints.captain.loads = legalLoadOptions(state, p).map((o) => ({
    ...o,
    vp: o.count + (harbor ? HARBOR_VP : 0) + (capBonus ? CAPTAIN_FIRST_LOAD_VP : 0)
  }));
  hints.captain.wharfAvailable = hasStaffed(p, "bld_wharf") && !(cap && cap.wharfUsed && cap.wharfUsed[p.id]);
  hints.captain.storeNeeded = !keepAllPossible(p);
  hints.captain.warehouseSlots = warehouseSlots(p);
  if (hints.captain.storeNeeded) hints.captain.suggestedStore = suggestCaptainStore(state, p);
  return hints;
}
function emptyHints2(state) {
  return {
    canAct: false,
    activeSeat: state.activeSeat,
    selectableRoles: [],
    settler: { canHacienda: false, pickOptions: [], islandFree: 0 },
    mayor: { totalColonists: 0, totalCircles: 0, mustPlace: 0, emptyCircles: 0 },
    builder: { freeSpaces: 0, buildable: [] },
    craftsman: { production: {}, privilegeOptions: [] },
    trader: { sellable: [], tradeHouseFull: state.tradingHouse.length >= TRADING_HOUSE_CAPACITY },
    captain: { loads: [], wharfAvailable: false, storeNeeded: false, warehouseSlots: 0 }
  };
}
function getPlayerView5(state, viewerId) {
  const rules = PLAYER_COUNT_RULES3[state.players.length];
  const inPlay = rules.roleTypesInPlay;
  const gameOver2 = state.phase === "GAME_OVER";
  const youId = viewerId ?? "";
  const you = viewerId ? state.players.find((p) => p.id === viewerId) || null : null;
  const players = state.players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    seat: p.seat,
    doubloons: p.doubloons,
    vp: gameOver2 || you !== null && p.id === you.id ? p.vp : null,
    island: { plantations: { ...p.island.plantations }, quarries: p.island.quarries },
    staffed: { plantations: { ...p.staffed.plantations }, quarries: p.staffed.quarries },
    buildings: p.buildings.map((b) => ({ id: b.id, colonists: b.colonists })),
    citySpacesUsed: p.citySpacesUsed,
    sanJuan: p.sanJuan,
    goods: { ...p.goods },
    totalColonists: totalColonists(p),
    islandFilled: islandFilled(p)
  }));
  const roles = {};
  for (const r of ROLE_IDS) {
    roles[r] = {
      doubloons: state.roles[r].doubloons,
      selectedBy: state.roles[r].selectedBy,
      inPlay: inPlay.includes(r)
    };
  }
  const view = {
    youId,
    phase: state.phase,
    round: state.round,
    governorId: state.players[state.governorSeat].id,
    selectorId: state.phase === "ROLE_SELECT" ? state.players[state.selectorCursorSeat].id : null,
    currentRole: state.currentRole,
    activePlayerId: state.activeSeat === null ? null : state.players[state.activeSeat].id,
    actionSeq: state.actionSeq,
    roleQuota: rules.roleQuota,
    picksThisRound: { ...state.picksThisRound },
    players,
    roles,
    roleState: state.roleState ? JSON.parse(JSON.stringify(state.roleState)) : null,
    faceup: state.faceup.slice(),
    quarrySupply: state.quarrySupply,
    deckCount: state.plantationDeck.length,
    discardCount: state.plantationDiscard.length,
    goodsSupply: { ...state.goodsSupply },
    buildingSupply: { ...state.buildingSupply },
    tradingHouse: state.tradingHouse.slice(),
    ships: state.ships.map((s) => ({ ...s })),
    colonistSupply: state.colonistSupply,
    colonistShip: state.colonistShip,
    vpPool: state.vpPool,
    endTriggered: state.endTriggered,
    endReasons: state.endReasons.slice(),
    hints: you ? getHints(state, you.id) : emptyHints2(state)
  };
  if (state.rankings) view.rankings = state.rankings;
  return view;
}
function productionBuildingsOwned(p, g2) {
  return PRODUCTION_BUILDINGS_BY_GOOD[g2].some((bid2) => ownedBuilding(p, bid2));
}
function builderValue(state, p, id) {
  const def = BUILDINGS[id];
  const matchPlantations = (good) => p.island.plantations[PLANT_OF_GOOD[good]] || 0;
  const staffedPlantations = (good) => p.staffed.plantations[PLANT_OF_GOOD[good]] || 0;
  if (id === "bld_small_indigo") return 2.2 + (matchPlantations("good_indigo") > 0 ? 1 : -0.5);
  if (id === "bld_small_sugar") return 2.2 + (matchPlantations("good_sugar") > 0 ? 1 : -0.5);
  if (id === "bld_indigo") {
    return 3.2 + (staffedPlantations("good_indigo") > 0 && !ownedBuilding(p, "bld_indigo") ? 1 : 0) + (matchPlantations("good_indigo") === 0 ? -1 : 0);
  }
  if (id === "bld_sugar") return 3.2 + (staffedPlantations("good_sugar") > 0 ? 1 : 0) + (matchPlantations("good_sugar") === 0 ? -1 : 0);
  if (id === "bld_tobacco") return 3.2 + (staffedPlantations("good_tobacco") > 0 ? 1 : 0) + (matchPlantations("good_tobacco") === 0 ? -1 : 0);
  if (id === "bld_coffee") return 3.2 + (staffedPlantations("good_coffee") > 0 ? 1 : 0) + (matchPlantations("good_coffee") === 0 ? -1 : 0);
  switch (id) {
    case "bld_small_market":
      return 2.4;
    case "bld_large_market":
      return 4.2;
    case "bld_office":
      return 3 + (state.tradingHouse.length > 0 ? 1 : 0);
    case "bld_small_warehouse":
      return 1.8;
    case "bld_large_warehouse":
      return 3.2;
    case "bld_hacienda":
      return 2 + (state.plantationDeck.length >= 5 ? 1 : 0);
    case "bld_construction_hut":
      return state.quarrySupply > 0 && p.island.quarries < 2 ? 3 : 1.6;
    case "bld_hospice":
      return 2.6;
    case "bld_factory": {
      const kinds = ["bld_indigo", "bld_sugar", "bld_tobacco", "bld_coffee", "bld_small_indigo", "bld_small_sugar"].filter(
        (b) => hasStaffed(p, b)
      ).length;
      return kinds >= 2 ? 5 : 3.5;
    }
    case "bld_university":
      return 3;
    case "bld_harbor":
      return 3.5;
    case "bld_wharf":
      return 4.8;
    case "bld_guild_hall":
      return def.vp + (1 + p.buildings.filter((b) => SMALL_PRODUCTION_IDS.includes(b.id) || LARGE_PRODUCTION_IDS.includes(b.id)).length) * 0.6;
    case "bld_residence":
      return def.vp + Math.min(4, islandFilled(p) * 0.45) * 0.6;
    case "bld_fortress":
      return def.vp + Math.floor(totalColonists(p) / 3) * 0.6;
    case "bld_customs_house":
      return def.vp + Math.floor(p.vp / 4) * 0.6;
    case "bld_city_hall":
      return def.vp + p.buildings.filter((b) => BUILDINGS[b.id].cat === "small_violet" || BUILDINGS[b.id].cat === "large_violet").length * 0.6;
    default:
      return def.vp;
  }
}
function pickBotActionEasy2(state, actorId) {
  const seat = state.players.findIndex((p2) => p2.id === actorId);
  const firstValid = () => {
    const va = getValidActions4(state, actorId);
    return va.length ? va[0].action : null;
  };
  if (seat < 0) return firstValid();
  const p = state.players[seat];
  const n = state.players.length;
  let action = null;
  try {
    switch (state.phase) {
      case "ROLE_SELECT": {
        const inPlay = PLAYER_COUNT_RULES3[n].roleTypesInPlay.filter((r) => state.roles[r].selectedBy === null);
        const free = ISLAND_SPACES - islandFilled(p);
        let best = null;
        let bestScore = -1e9;
        for (const role of inPlay) {
          let s = 0;
          if (role === "role_settler") {
            s = free >= 1 ? 5 : 0.5;
            if (free >= 1 && p.buildings.length > 0) s += 1;
          } else if (role === "role_mayor") {
            const T = totalColonists(p);
            const C = totalCircles(p);
            s = 2 + 0.35 * Math.max(0, C - Math.min(T, C)) + (state.colonistShip >= n ? 1.5 : 0) - (state.colonistSupply < 2 * n ? 2 : 0);
          } else if (role === "role_builder") {
            const bl = buildableList(state, p);
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === "production");
            s = 1 + (bl.length ? 3 : 0) + (p.doubloons >= 8 ? 1 : 0) - (islandFilled(p) < 4 && !hasProd ? 1 : 0);
          } else if (role === "role_craftsman") {
            const raw = rawProductionFor(p);
            const totalRaw = GOOD_IDS.reduce((a, g2) => a + raw[g2], 0);
            const kinds = GOOD_IDS.filter((g2) => raw[g2] > 0).length;
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === "production" && b.colonists > 0);
            s = 0.5 + totalRaw * 0.8 + (kinds >= 2 && hasStaffed(p, "bld_factory") ? 2 : 0) - (!hasProd ? 3 : 0);
          } else if (role === "role_trader") {
            const sl = sellableList(state, p);
            const maxPrice = sl.reduce((a, x) => Math.max(a, x.price), 0);
            s = 0.5 + (maxPrice > 0 && state.tradingHouse.length < TRADING_HOUSE_CAPACITY ? maxPrice * 0.7 : 0) + (state.tradingHouse.length >= 1 && state.tradingHouse.length <= 2 ? 0.5 : 0);
          } else if (role === "role_captain") {
            const held = goodsCount(p);
            s = 1 + (held >= 3 ? held * 0.35 : 0) + (hasStaffed(p, "bld_wharf") ? 1.5 : 0) - (held === 0 ? 1 : 0);
          } else if (role === "role_prospector") {
            s = 1.5 + (p.doubloons < 4 ? 1.5 : 0) + state.roles[role].doubloons * 0.5;
          }
          s += state.roles[role].doubloons * 0.35;
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = role;
          }
        }
        action = { type: "SELECT_ROLE", role: best || inPlay[0] };
        break;
      }
      case "SETTLER_HACIENDA": {
        const free = ISLAND_SPACES - islandFilled(p);
        let draw = false;
        if (free >= 2) draw = true;
        else if (free === 1) {
          const raw = rawProductionFor(p);
          let deficit2 = false;
          for (const g2 of GOOD_IDS) {
            const t = PLANT_OF_GOOD[g2];
            if ((p.island.plantations[t] || 0) > (p.staffed.plantations[t] || 0) && raw[g2] > 0) {
              deficit2 = true;
              break;
            }
            if (g2 === "good_corn" && (p.island.plantations.plant_corn || 0) > (p.staffed.plantations.plant_corn || 0)) {
              deficit2 = true;
              break;
            }
          }
          draw = deficit2;
        }
        action = { type: "SETTLER_HACIENDA", draw };
        break;
      }
      case "SETTLER_PICK": {
        const opts = settlerPickOptions(state, p);
        let best = null;
        let bestScore = -1e9;
        for (const t of opts) {
          let s = 0;
          if (t === "plant_corn") {
            const unstaffed = (p.island.plantations.plant_corn || 0) - (p.staffed.plantations.plant_corn || 0);
            s = p.island.plantations.plant_corn === 0 && unstaffed === 0 ? 7 : 4;
          } else if (t === "quarry") {
            s = 6 + (p.doubloons >= 6 || p.buildings.length >= 1 ? 2 : 0);
            if (p.staffed.quarries + p.island.quarries >= 3) s = 4;
          } else {
            const g2 = GOOD_OF_PLANT[t];
            const owned = productionBuildingsOwned(p, g2);
            const unstaffed = (p.island.plantations[t] || 0) - (p.staffed.plantations[t] || 0);
            if (owned) {
              let cols = 0;
              for (const bid2 of PRODUCTION_BUILDINGS_BY_GOOD[g2]) {
                const b = ownedBuilding(p, bid2);
                if (b && b.colonists) cols += b.colonists;
              }
              s = 6 + (cols - (p.staffed.plantations[t] || 0)) + (unstaffed > 0 ? 1 : 0);
            } else if (unstaffed === 0) {
              s = 3;
            } else s = 2;
          }
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = t;
          }
        }
        action = { type: "SETTLER_PICK", tile: best };
        break;
      }
      case "MAYOR_TAKE": {
        action = { type: "MAYOR_TAKE", take: state.colonistShip > 0 };
        break;
      }
      case "MAYOR_PLACE": {
        action = suggestMayorPlacement(state, p);
        break;
      }
      case "BUILDER": {
        const list = buildableList(state, p);
        if (!list.length) {
          action = { type: "BUILDER_PASS" };
          break;
        }
        let best = null;
        let bestNet = -1e9;
        let allLow = true;
        for (const item of list) {
          const val = builderValue(state, p, item.buildingId);
          const net = val - item.cost * 0.3;
          if (p.doubloons - item.cost >= 3 || val >= 4) allLow = false;
          if (net > bestNet + 1e-9) {
            bestNet = net;
            best = item;
          }
        }
        if (allLow || bestNet <= 0 || !best) action = { type: "BUILDER_PASS" };
        else action = { type: "BUILDER_BUILD", buildingId: best.buildingId };
        break;
      }
      case "CRAFTSMAN": {
        const rs = state.roleState;
        const opts = craftsmanOptions(state, rs, p);
        if (!opts.length) {
          action = { type: "CRAFTSMAN_EXTRA", good: null };
          break;
        }
        opts.sort((a, b) => GOOD_PRICE[b] - GOOD_PRICE[a] || state.goodsSupply[a] - state.goodsSupply[b]);
        action = { type: "CRAFTSMAN_EXTRA", good: opts[0] };
        break;
      }
      case "TRADER": {
        const sl = sellableList(state, p);
        if (!sl.length) {
          action = { type: "TRADER_SELL", good: null };
          break;
        }
        sl.sort((a, b) => b.price - a.price || GOOD_IDS.indexOf(a.good) - GOOD_IDS.indexOf(b.good));
        const top = sl[0];
        if (top.price === 0 && state.tradingHouse.length < 3) action = { type: "TRADER_SELL", good: null };
        else action = { type: "TRADER_SELL", good: top.good };
        break;
      }
      case "CAPTAIN": {
        const loads = legalLoadOptions(state, p).slice();
        loads.sort(
          (a, b) => b.vp - a.vp || (b.kind === "wharf" ? 1 : 0) - (a.kind === "wharf" ? 1 : 0) || b.count - a.count || (a.shipIndex == null ? -1 : a.shipIndex) - (b.shipIndex == null ? -1 : b.shipIndex)
        );
        const top = loads[0];
        if (!top) {
          action = firstValid();
          break;
        }
        if (top.kind === "ship") action = { type: "CAPTAIN_LOAD", good: top.good, shipIndex: top.shipIndex };
        else action = { type: "CAPTAIN_WHARF", good: top.good };
        break;
      }
      case "CAPTAIN_STORE": {
        action = suggestCaptainStore(state, p);
        break;
      }
      default:
        action = firstValid();
    }
  } catch (e) {
    action = firstValid();
  }
  if (!action) action = firstValid();
  return action;
}
function builderValueSmart(state, p, id, level) {
  const def = BUILDINGS[id];
  let val = builderValue(state, p, id);
  if (level < 2) return val;
  for (const g2 of GOOD_IDS) {
    const list = PRODUCTION_BUILDINGS_BY_GOOD[g2] || [];
    if (!list.some((b) => b === id)) continue;
    const t = PLANT_OF_GOOD[g2];
    const staffedPlant = p.staffed.plantations[t] ?? 0;
    const rawPlant = p.island.plantations[t] ?? 0;
    val += Math.min(staffedPlant, 2) * 0.4 + (rawPlant > 0 ? 0.3 : -0.25);
    if (def.cat === "production") val += 0.5;
  }
  const free = CITY_SPACES - p.citySpacesUsed;
  if (def.cat === "large_violet") {
    if (free <= def.spaces + 1) val += 1.1;
    else if (free >= 7) val -= 0.3;
  }
  if (def.cat === "small_violet" && free <= 2) val += 0.3;
  if (level >= 3 && def.cat === "production") {
    if (ownedBuilding(p, id)) val -= 2;
  }
  return val;
}
function opponentDenyPlantation(state, me, tile, good) {
  let worst = 0;
  for (const o of state.players) {
    if (o.id === me.id) continue;
    let staffedCap = 0;
    for (const bid2 of PRODUCTION_BUILDINGS_BY_GOOD[good] || []) {
      const b = ownedBuilding(o, bid2);
      if (b && b.colonists > 0) staffedCap += b.colonists;
    }
    const havePlant = o.island.plantations[tile] ?? 0;
    const staffedPlant = o.staffed.plantations[tile] ?? 0;
    const demand = staffedCap - staffedPlant + (havePlant === 0 ? 0.4 : 0);
    if (demand > 0) worst = Math.max(worst, Math.min(demand, 3));
  }
  return worst;
}
function pickBotActionSmart2(state, actorId, difficulty) {
  const level = difficulty === "hard" ? 3 : 2;
  const seat = state.players.findIndex((p2) => p2.id === actorId);
  const firstValid = () => {
    const va = getValidActions4(state, actorId);
    return va.length ? va[0].action : null;
  };
  if (seat < 0) return firstValid();
  const p = state.players[seat];
  const n = state.players.length;
  const opponents = state.players.filter((x) => x.id !== actorId);
  let action = null;
  try {
    switch (state.phase) {
      case "ROLE_SELECT": {
        const inPlay = PLAYER_COUNT_RULES3[n].roleTypesInPlay.filter((r) => state.roles[r].selectedBy === null);
        const free = ISLAND_SPACES - islandFilled(p);
        const bl = buildableList(state, p);
        let best = null;
        let bestScore = -1e9;
        for (const role of inPlay) {
          let s = 0;
          if (role === "role_settler") {
            s = free >= 1 ? 5.5 + Math.min(free, 5) * 0.35 : 0.5;
            if (free >= 1 && p.buildings.length > 0) s += 0.8;
            if (level >= 3) {
              const hasQuarry = state.quarrySupply > 0 && p.island.quarries < 2 && p.doubloons >= 5;
              if (free >= 1 && hasQuarry) s += 0.6;
            }
          } else if (role === "role_mayor") {
            const T = totalColonists(p);
            const C = totalCircles(p);
            const gap = Math.max(0, C - T);
            s = 2.2 + gap * 0.75 + (state.colonistShip >= n ? 1.2 : 0) - (state.colonistSupply < 2 * n ? 2 : 0);
          } else if (role === "role_builder") {
            let bestNet = 0;
            for (const item of bl) {
              const val = builderValueSmart(state, p, item.buildingId, level);
              bestNet = Math.max(bestNet, val - item.cost * 0.4);
            }
            s = 1 + (bl.length ? 2.4 + Math.min(bestNet, 6) : 0) + (p.doubloons >= 8 ? 0.8 : 0) - (p.doubloons < 4 ? 1 : 0);
            if (islandFilled(p) < 4 && !p.buildings.some((b) => BUILDINGS[b.id].cat === "production")) s -= 0.8;
          } else if (role === "role_craftsman") {
            const raw = rawProductionFor(p);
            let income = 0;
            let kinds = 0;
            for (const g2 of GOOD_IDS) {
              const r = raw[g2] || 0;
              if (r <= 0) continue;
              kinds += 1;
              const usable = Math.min(r, state.goodsSupply[g2] ?? 0);
              income += usable * (GOOD_PRICE[g2] / 3 + 0.6);
            }
            const hasProd = p.buildings.some((b) => BUILDINGS[b.id].cat === "production" && b.colonists > 0);
            s = 0.5 + income + (kinds >= 2 && hasStaffed(p, "bld_factory") ? 2 : 0) - (!hasProd ? 3 : 0);
          } else if (role === "role_trader") {
            const sl = sellableList(state, p);
            const maxPrice = sl.reduce((a, x) => Math.max(a, x.price), 0);
            s = 0.5 + (maxPrice > 0 && state.tradingHouse.length < TRADING_HOUSE_CAPACITY ? maxPrice * 0.8 : 0) + (state.tradingHouse.length >= 1 && state.tradingHouse.length <= 2 ? 0.4 : 0);
          } else if (role === "role_captain") {
            const held = goodsCount(p);
            let oppHeld = 0;
            for (const o of opponents) oppHeld += goodsCount(o);
            s = 1 + (held >= 3 ? held * 0.4 : 0) + (hasStaffed(p, "bld_wharf") ? 1.5 : 0) - (held === 0 ? 1.2 : 0);
          } else if (role === "role_prospector") {
            s = 1.5 + (p.doubloons < 4 ? 1.6 : 0) + state.roles[role].doubloons * 0.5;
          }
          s += state.roles[role].doubloons * (level >= 3 ? 0.55 : 0.4);
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = role;
          }
        }
        action = { type: "SELECT_ROLE", role: best || inPlay[0] };
        break;
      }
      case "SETTLER_HACIENDA": {
        const free = ISLAND_SPACES - islandFilled(p);
        let draw = false;
        if (free >= 2) draw = true;
        else if (free === 1) {
          const raw = rawProductionFor(p);
          for (const g2 of GOOD_IDS) {
            const t = PLANT_OF_GOOD[g2];
            if ((p.island.plantations[t] || 0) > (p.staffed.plantations[t] || 0) && raw[g2] > 0) {
              draw = true;
              break;
            }
          }
        }
        action = { type: "SETTLER_HACIENDA", draw };
        break;
      }
      case "SETTLER_PICK": {
        const opts = settlerPickOptions(state, p);
        let best = null;
        let bestScore = -1e9;
        for (const t of opts) {
          let s = 0;
          if (t === "plant_corn") {
            const unstaffed = (p.island.plantations.plant_corn || 0) - (p.staffed.plantations.plant_corn || 0);
            s = p.island.plantations.plant_corn === 0 && unstaffed === 0 ? 7.4 : 4.2;
          } else if (t === "quarry") {
            s = 6.2 + (p.doubloons >= 6 || p.buildings.length >= 1 ? 1.8 : 0);
            if (p.staffed.quarries + p.island.quarries >= 3) s = 4;
            if (p.island.quarries < 2 && p.doubloons >= 5) s += 0.8;
            if (p.buildings.length >= 3 && p.doubloons < 5) s -= 0.8;
          } else {
            const pt = t;
            const g2 = GOOD_OF_PLANT[pt];
            const owned = productionBuildingsOwned(p, g2);
            const unstaffed = (p.island.plantations[pt] || 0) - (p.staffed.plantations[pt] || 0);
            if (owned) {
              let cols = 0;
              for (const bid2 of PRODUCTION_BUILDINGS_BY_GOOD[g2]) {
                const b = ownedBuilding(p, bid2);
                if (b && b.colonists) cols += b.colonists;
              }
              s = 6 + (cols - (p.staffed.plantations[pt] || 0)) + (unstaffed > 0 ? 0.8 : 0);
            } else if (unstaffed === 0) {
              s = 3 + (p.doubloons >= 3 ? 0.4 : 0);
            } else s = 2;
            if (level >= 3) s += opponentDenyPlantation(state, p, pt, g2) * 1.5;
          }
          if (s > bestScore + 1e-9) {
            bestScore = s;
            best = t;
          }
        }
        action = { type: "SETTLER_PICK", tile: best };
        break;
      }
      case "MAYOR_TAKE": {
        action = { type: "MAYOR_TAKE", take: state.colonistShip > 0 };
        break;
      }
      case "MAYOR_PLACE": {
        action = suggestMayorPlacement(state, p);
        break;
      }
      case "BUILDER": {
        const list = buildableList(state, p);
        if (!list.length) {
          action = { type: "BUILDER_PASS" };
          break;
        }
        let best = null;
        let bestNet = -1e9;
        let allLow = true;
        const costWeight = 0.2;
        for (const item of list) {
          const val = builderValueSmart(state, p, item.buildingId, level);
          const net = val - item.cost * costWeight;
          if (p.doubloons - item.cost >= 1 || val >= 4) allLow = false;
          if (net > bestNet + 1e-9) {
            bestNet = net;
            best = item;
          }
        }
        const minNet = 0.1;
        if (allLow || bestNet <= minNet || !best) action = { type: "BUILDER_PASS" };
        else action = { type: "BUILDER_BUILD", buildingId: best.buildingId };
        break;
      }
      case "CRAFTSMAN": {
        const rs = state.roleState;
        const opts = craftsmanOptions(state, rs, p);
        if (!opts.length) {
          action = { type: "CRAFTSMAN_EXTRA", good: null };
          break;
        }
        opts.sort((a, b) => {
          const sa = GOOD_PRICE[a] + Math.min(4, state.goodsSupply[a] ?? 0) * 0.2;
          const sb = GOOD_PRICE[b] + Math.min(4, state.goodsSupply[b] ?? 0) * 0.2;
          return sb - sa || state.goodsSupply[a] - state.goodsSupply[b];
        });
        action = { type: "CRAFTSMAN_EXTRA", good: opts[0] };
        break;
      }
      case "TRADER": {
        const sl = sellableList(state, p);
        if (!sl.length) {
          action = { type: "TRADER_SELL", good: null };
          break;
        }
        sl.sort((a, b) => b.price - a.price || GOOD_IDS.indexOf(a.good) - GOOD_IDS.indexOf(b.good));
        const top = sl[0];
        if (top.price === 0 && state.tradingHouse.length < 3) action = { type: "TRADER_SELL", good: null };
        else action = { type: "TRADER_SELL", good: top.good };
        break;
      }
      case "CAPTAIN": {
        const loads = legalLoadOptions(state, p).slice();
        const oppHold = (good) => {
          let c = 0;
          for (const o of opponents) c += o.goods[good] ?? 0;
          return c;
        };
        loads.sort((a, b) => {
          if (b.vp !== a.vp) return b.vp - a.vp;
          if (level >= 3) {
            const d = oppHold(a.good) - oppHold(b.good);
            if (d !== 0) return d;
          }
          return (b.kind === "wharf" ? 1 : 0) - (a.kind === "wharf" ? 1 : 0) || b.count - a.count || (a.shipIndex == null ? -1 : a.shipIndex) - (b.shipIndex == null ? -1 : b.shipIndex);
        });
        const top = loads[0];
        if (!top) {
          action = firstValid();
          break;
        }
        if (top.kind === "ship") action = { type: "CAPTAIN_LOAD", good: top.good, shipIndex: top.shipIndex };
        else action = { type: "CAPTAIN_WHARF", good: top.good };
        break;
      }
      case "CAPTAIN_STORE": {
        action = suggestCaptainStore(state, p);
        break;
      }
      default:
        action = firstValid();
    }
  } catch (e) {
    action = firstValid();
  }
  if (!action) action = firstValid();
  return action;
}
function pickBotAction5(state, actorId) {
  var _a;
  const difficulty = ((_a = state.config) == null ? void 0 : _a.difficulty) ?? "normal";
  if (difficulty === "easy") return pickBotActionEasy2(state, actorId);
  return pickBotActionSmart2(state, actorId, difficulty);
}
function getTurnInfo4(state) {
  return {
    round: state.round,
    phase: state.phase,
    activePlayerIds: state.activeSeat === null ? [] : [state.players[state.activeSeat].id]
  };
}
function checkGameEnd4(state) {
  if (state.phase !== "GAME_OVER") return { ended: false };
  return { ended: true, rankings: state.rankings || buildRankings(state) };
}
var plugin2 = {
  meta: {
    id: GAME_ID5,
    minPlayers: MIN_PLAYERS3,
    maxPlayers: MAX_PLAYERS3,
    defaultSkinId: DEFAULT_SKIN_ID5,
    defaultConfig: { ...DEFAULT_CONFIG5 },
    configOptions: { turnTimeoutSeconds: TURN_TIMEOUT_OPTIONS, difficulty: VALID_DIFFICULTIES5 }
  },
  normalizeConfig: normalizeConfig5,
  setup: setup5,
  getTurnInfo: getTurnInfo4,
  getValidActions: getValidActions4,
  applyAction: applyAction5,
  getPlayerView: getPlayerView5,
  checkGameEnd: checkGameEnd4,
  pickBotAction: pickBotAction5
};

// src/online/room-sync.ts
function roomSig(room) {
  if (!room || typeof room !== "object") return "";
  const members = Array.isArray(room.members) ? room.members : [];
  const chat = Array.isArray(room.chat) ? room.chat : [];
  const lastChat = chat.length ? chat[chat.length - 1] : null;
  const cfg = room.config && typeof room.config === "object" ? room.config : null;
  const cfgPairs = cfg ? Object.keys(cfg).sort().map((k) => [k, cfg[k]]) : [];
  return JSON.stringify([
    room.code || "",
    room.gameId || "",
    room.status || "",
    Number(room.stateVersion) || 0,
    Number(room.seq) || 0,
    room.selfPid || "",
    room.isHost ? 1 : 0,
    room.canStart ? 1 : 0,
    Number(room.startedAt) || 0,
    Number(room.endedAt) || 0,
    Number(room.turnStartedAt) || 0,
    Number(room.turnDeadline) || 0,
    room.ended ? 1 : 0,
    room.rankings || null,
    cfgPairs,
    members.map((m) => [
      Number(m.seat) || 0,
      m.pid || "",
      m.nickname || "",
      m.avatar || "",
      m.isBot ? 1 : 0,
      m.isHost ? 1 : 0,
      m.ready ? 1 : 0,
      m.isSelf ? 1 : 0,
      m.online ? 1 : 0,
      m.left ? 1 : 0
    ]),
    [chat.length, lastChat ? lastChat.id : 0, lastChat ? lastChat.ts : 0]
  ]);
}

// src/online/room-core.ts
{
  const g2 = typeof globalThis !== "undefined" ? globalThis : Function("return this")();
  if (typeof g2.structuredClone !== "function") {
    g2.structuredClone = (value) => value === void 0 ? void 0 : JSON.parse(JSON.stringify(value));
  }
}
var ROOM_GAME_PLUGINS = {
  gems_core: gemsCorePlugin,
  gizmos_core: gizmosCorePlugin,
  grid_core: gridCorePlugin,
  habitat_core: plugin,
  island_core: plugin2
};
var OFFLINE_GRACE_FALLBACK_MS = 12e4;
var PRESENCE_SAVE_MS = 4e3;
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
var ISLAND_ROLE_AVATARS = ["island_farmer", "island_captain", "island_merchant", "island_artisan"];
var ROOM_CHOICE_AVATAR_GAMES = {
  island_core: ISLAND_ROLE_AVATARS
};
function isRoomChoiceAvatarGame(gameId) {
  return !!ROOM_CHOICE_AVATAR_GAMES[gameId];
}
function initialAvatarFor(gameId, profile, members, selfSeat) {
  const choices = ROOM_CHOICE_AVATAR_GAMES[gameId];
  if (!choices) return normalizeAvatar(profile.avatar, "");
  const used = [];
  for (const m of members) {
    if (m.isBot || selfSeat !== void 0 && m.seat === selfSeat) continue;
    if (m.avatar) used.push(m.avatar);
  }
  for (const c of choices) if (used.indexOf(c) < 0) return c;
  return "";
}
function applyProfileToSelf(doc, m, profile) {
  if (!profile) return false;
  let dirty = false;
  const nickname = sanitizeText(profile.nickname, 12);
  if (nickname && nickname !== m.nickname) {
    m.nickname = nickname;
    dirty = true;
  }
  if (!isRoomChoiceAvatarGame(doc.gameId) && typeof profile.avatar === "string") {
    const avatar = normalizeAvatar(profile.avatar, "");
    if (avatar !== m.avatar) {
      m.avatar = avatar;
      dirty = true;
    }
  }
  return dirty;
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
  const graceOverrideMs = typeof deps.offlineGraceMs === "number" ? deps.offlineGraceMs : null;
  const random = deps.random || (() => Math.random());
  const genCode = deps.genCode || (() => String(1e5 + Math.floor(random() * 9e5)));
  const genSeed = deps.genSeed || (() => `room-${now()}-${Math.floor(random() * 1e9).toString(36)}`);
  const deny = (error, extra) => ({ ok: false, error, ...extra || {} });
  function timeoutMs(doc) {
    const sec = Number(doc.config && doc.config.turnTimeoutSeconds);
    return (sec > 0 ? sec : 120) * 1e3;
  }
  function offlineGraceMs(doc) {
    if (graceOverrideMs !== null) return graceOverrideMs;
    const t = timeoutMs(doc);
    return t > 0 ? t : OFFLINE_GRACE_FALLBACK_MS;
  }
  function renumber(members) {
    members.sort((a, b) => a.seat - b.seat);
    members.forEach((m, i) => {
      m.seat = i;
      m.pid = `p${i + 1}`;
    });
  }
  function buildPublicRoom(doc, openid, t, sinceSeq) {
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
    const totalEvents = doc.state ? doc.events : [];
    let events = totalEvents;
    let delta = null;
    if (doc.state && typeof sinceSeq === "number" && sinceSeq >= 0 && sinceSeq <= doc.seq) {
      events = totalEvents.filter((e) => e && e.seq > sinceSeq);
      delta = { eventsDelta: true, eventsBaseSeq: sinceSeq };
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
      online: m.isBot ? true : !m.left && t - (m.lastSeenAt || 0) <= offlineGraceMs(doc),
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
      roomRev: doc.version,
      serverNow: t,
      startedAt: doc.startedAt,
      endedAt: doc.endedAt,
      turnStartedAt: doc.turnStartedAt,
      turnDeadline: doc.status === "playing" ? doc.turnDeadline : 0,
      ended: doc.status === "ended",
      rankings: doc.status === "ended" ? doc.rankings : null,
      view,
      events,
      ...delta || {},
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
    const grace = offlineGraceMs(doc);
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
      const offline = m.left === true || t - (m.lastSeenAt || 0) > grace;
      const timedOut = t > doc.turnDeadline;
      if (!offline && !timedOut) break;
      if (!autoStep(doc, G, pid, t)) break;
      changed = true;
    }
    return changed;
  }
  async function mutate(code, fn) {
    for (let attempt = 0; attempt < 12; attempt++) {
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
      if (res.response && res.response.room) res.response.room.roomRev = draft.version;
      const ok = await store.saveRoom(draft, doc.version);
      if (ok) return { response: res.response, doc: draft };
      await new Promise((resolve) => setTimeout(resolve, 15 + Math.floor(random() * 30)));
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
  async function doSync(code, openid, data, profile) {
    const sinceSeq = data && typeof data.sinceSeq === "number" ? data.sinceSeq : void 0;
    const clientSig = data && typeof data.sig === "string" ? data.sig : "";
    const { response } = await mutate(code, (doc, t) => {
      const m = doc.members.find((x) => !x.isBot && x.openid === openid);
      if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
      const before = m.lastSeenAt || 0;
      m.lastSeenAt = t;
      let dirty = t - before > PRESENCE_SAVE_MS;
      if (m.left) {
        m.left = false;
        dirty = true;
      }
      if (applyProfileToSelf(doc, m, profile)) dirty = true;
      const ticked = tick(doc, t);
      if (ticked) dirty = true;
      const room = buildPublicRoom(doc, openid, t, sinceSeq);
      if (clientSig && clientSig === roomSig(room)) {
        return {
          save: dirty,
          response: { ok: true, unchanged: true, serverNow: t, seq: doc.seq, stateVersion: doc.stateVersion }
        };
      }
      return { save: dirty, response: { ok: true, room } };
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
        const prevP = store.getUserRoom(openid).catch(() => null);
        const nickname = sanitizeText(profile.nickname, 12) || "\u73A9\u5BB6";
        const avatar = initialAvatarFor(gameId, profile, []);
        for (let attempt = 0; attempt < 25; attempt++) {
          const code = genCode();
          if (!code || !/^\d{6}$/.test(code)) continue;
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
          const prev = await prevP;
          if (prev && prev !== code) await leaveInternal(prev, openid).catch(() => void 0);
          const view = clone(doc);
          return { ok: true, room: buildPublicRoom(view, openid, t) };
        }
        return deny("CODE_EXHAUSTED");
      }
      case "joinRoom": {
        if (!code0) return deny("BAD_CODE");
        const prev = await store.getUserRoom(openid);
        const nickname = sanitizeText(profile.nickname, 12) || "\u73A9\u5BB6";
        const { response } = await mutate(code0, (doc, t) => {
          const existing = doc.members.find((m) => !m.isBot && m.openid === openid);
          if (existing) {
            let dirty = false;
            if (existing.left) {
              existing.left = false;
              dirty = true;
            }
            if (applyProfileToSelf(doc, existing, profile)) dirty = true;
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
          const avatar = initialAvatarFor(doc.gameId, profile, doc.members);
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
      /** 波多黎各：在房间里选一位角色来扮演（头像换成该角色立绘；别人已扮演的角色不能重复选） */
      case "chooseAvatar": {
        if (!code0) return deny("BAD_CODE");
        const { response } = await mutate(code0, (doc, t) => {
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          if (doc.status === "ended") return { save: false, response: deny("ROOM_ENDED") };
          const choices = ROOM_CHOICE_AVATAR_GAMES[doc.gameId];
          if (!choices) return { save: false, response: deny("BAD_AVATAR") };
          const avatar = String(data.avatar || "");
          if (choices.indexOf(avatar) < 0) return { save: false, response: deny("BAD_AVATAR") };
          const taken = doc.members.some((x) => !x.isBot && x.seat !== m.seat && x.avatar === avatar);
          if (taken) return { save: false, response: deny("AVATAR_TAKEN") };
          m.lastSeenAt = t;
          if (m.avatar === avatar) return { save: false, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
          m.avatar = avatar;
          return { save: true, response: { ok: true, room: buildPublicRoom(doc, openid, t) } };
        });
        return response;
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
        const moveSinceSeq = data && typeof data.sinceSeq === "number" ? data.sinceSeq : void 0;
        const { response } = await mutate(code0, (doc, t) => {
          const pub = () => buildPublicRoom(doc, openid, t, moveSinceSeq);
          const m = doc.members.find((x) => !x.isBot && x.openid === openid);
          if (!m) return { save: false, response: deny("NOT_IN_ROOM") };
          const before = m.lastSeenAt || 0;
          m.lastSeenAt = t;
          if (m.left) m.left = false;
          let dirty = t - before > PRESENCE_SAVE_MS;
          if (doc.status === "ended") return { save: dirty, response: deny("GAME_OVER", { room: pub() }) };
          if (doc.status !== "playing") return { save: dirty, response: deny("ROOM_NOT_STARTED", { room: pub() }) };
          const G = games[doc.gameId];
          if (!G) return { save: dirty, response: deny("UNKNOWN_GAME") };
          let pid = currentPid(G, doc);
          if (pid !== m.pid) {
            if (tick(doc, t)) dirty = true;
            pid = currentPid(G, doc);
            if (doc.status !== "playing") {
              return { save: dirty, response: { ok: false, error: "GAME_OVER", room: pub() } };
            }
            if (pid !== m.pid) {
              return { save: dirty, response: deny("NOT_YOUR_TURN", { room: pub() }) };
            }
          }
          const action2 = data && data.gameAction !== void 0 ? data.gameAction : data && typeof data.action === "object" ? data.action : null;
          if (!action2 || typeof action2 !== "object") return { save: dirty, response: deny("INVALID_ACTION", { room: pub() }) };
          let res = null;
          try {
            res = G.applyAction(doc.state, m.pid, action2);
          } catch {
            res = null;
          }
          if (!res || !res.valid || !res.nextState) {
            const errCode = res && res.errorCode || "INVALID_ACTION";
            return { save: dirty, response: deny(errCode, { room: pub() }) };
          }
          recordResult(doc, G, res, t);
          if (doc.status === "playing") {
            doc.turnStartedAt = t;
            doc.turnDeadline = t + timeoutMs(doc);
          }
          tick(doc, t);
          return { save: true, response: { ok: true, room: pub() } };
        });
        return response;
      }
      case "sync": {
        if (!code0) return deny("BAD_CODE");
        return doSync(code0, openid, data, profile);
      }
      case "myRoom": {
        const code = await store.getUserRoom(openid);
        if (!code) return { ok: true, room: null };
        const r = await doSync(code, openid, void 0, profile);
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
  ISLAND_ROLE_AVATARS,
  OFFLINE_GRACE_FALLBACK_MS,
  PRESENCE_SAVE_MS,
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig
});
