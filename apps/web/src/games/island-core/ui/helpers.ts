import type { ThemeApi } from '../../../theme/ThemeContext';
import type { ThemeAssets } from '@boardgame/shared';
import {
  BUILDINGS,
  BUILDING_IDS,
  GOOD_IDS,
  GOOD_PRICE,
  ISLAND_TILE_IDS,
  PLANTATION_IDS,
  ROLE_IDS,
  type BuildingCategory,
  type BuildingId,
  type CaptainState,
  type EndReason,
  type GoodId,
  type IslandAction,
  type IslandHints,
  type IslandPlayerView,
  type IslandPlayerViewEntry,
  type IslandTileId,
  type Phase,
  type PlantationId,
  type RoleId,
} from '@boardgame/island-core';

/* --------------------------------------------------------------- constants */

export type TabId = 'players' | 'island' | 'city' | 'goods';

export const TABS: Array<{ id: TabId; labelKey: string; icon: 'cat' | 'leaf' | 'shop' | 'candy' }> = [
  { id: 'players', labelKey: 'tab.players', icon: 'cat' },
  { id: 'island', labelKey: 'tab.island', icon: 'leaf' },
  { id: 'city', labelKey: 'tab.city', icon: 'shop' },
  { id: 'goods', labelKey: 'tab.goods', icon: 'candy' },
];

export const GOOD_ORDER = GOOD_IDS;
export const ROLE_ORDER = ROLE_IDS;
export const BUILDING_ORDER = BUILDING_IDS;
export const PLANTATION_ORDER = PLANTATION_IDS;
export const TILE_ORDER = ISLAND_TILE_IDS;

export function defaultTabFor(phase: Phase): TabId {
  switch (phase) {
    case 'ROLE_SELECT':
      return 'players';
    case 'SETTLER_HACIENDA':
    case 'SETTLER_PICK':
    case 'MAYOR_TAKE':
    case 'MAYOR_PLACE':
      return 'island';
    case 'BUILDER':
      return 'city';
    case 'CRAFTSMAN':
    case 'TRADER':
    case 'CAPTAIN':
    case 'CAPTAIN_STORE':
      return 'goods';
    default:
      return 'players';
  }
}

export function decisionKey(g: IslandPlayerView): string {
  return `${g.round}|${g.phase}|${g.activePlayerId ?? ''}|${g.actionSeq}`;
}

export function phaseLabel(theme: ThemeApi, phase: Phase): string {
  return theme.t(`phase.${phase}`);
}

export function errText(theme: ThemeApi, code: string): string {
  const key = `err.${code}`;
  if (theme.raw(key) !== undefined) return theme.t(key);
  return theme.t('err.INVALID_ACTION');
}

/* ------------------------------------------------------------------- theme */

export type IslandAssets = Pick<
  ThemeAssets,
  'logo' | 'background' | 'goodsIcons' | 'tileIcons' | 'buildingIcons' | 'roleIcons' | 'ships' | 'misc'
>;

export function islandAssets(theme: ThemeApi): IslandAssets {
  const a = theme.manifest.assets;
  return {
    logo: a.logo,
    background: a.background,
    goodsIcons: a.goodsIcons ?? {},
    tileIcons: a.tileIcons ?? {},
    buildingIcons: a.buildingIcons ?? {},
    roleIcons: a.roleIcons ?? {},
    ships: a.ships ?? {},
    misc: a.misc ?? {},
  };
}

function url(theme: ThemeApi, rel?: string): string {
  return rel ? theme.asset(rel) : '';
}

export function logoUrl(theme: ThemeApi): string {
  return url(theme, islandAssets(theme).logo);
}

export function backgroundUrl(theme: ThemeApi): string {
  return url(theme, islandAssets(theme).background);
}

export function goodIcon(theme: ThemeApi, id: string): string {
  return url(theme, islandAssets(theme).goodsIcons?.[id]);
}

export function tileIcon(theme: ThemeApi, id: string): string {
  return url(theme, islandAssets(theme).tileIcons?.[id]);
}

export function buildingIcon(theme: ThemeApi, id: string): string {
  return url(theme, islandAssets(theme).buildingIcons?.[id]);
}

export function roleIcon(theme: ThemeApi, id: string): string {
  return url(theme, islandAssets(theme).roleIcons?.[id]);
}

export function shipIcon(theme: ThemeApi, kind: 'cargo' | 'colonist' | 'wharf'): string {
  return url(theme, islandAssets(theme).ships?.[kind]);
}

export function miscIcon(
  theme: ThemeApi,
  key: 'coin' | 'vp' | 'colonist' | 'governor' | 'tradingHouse' | 'windrose' | 'deckBack' | 'emptySlot',
): string {
  return url(theme, islandAssets(theme).misc?.[key]);
}

/* -------------------------------------------------------------- vocabulary */

export function goodLabel(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.goods?.[id]?.label ?? id;
}

export function goodShort(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.goods?.[id]?.short ?? goodLabel(theme, id);
}

export function tileLabel(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.islandTiles?.[id]?.label ?? id;
}

export function tileShort(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.islandTiles?.[id]?.short ?? tileLabel(theme, id);
}

export function buildingLabel(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.buildings?.[id]?.label ?? id;
}

export function buildingShort(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.buildings?.[id]?.short ?? buildingLabel(theme, id);
}

export function buildingDesc(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.buildings?.[id]?.desc ?? '';
}

export function roleLabel(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.roles?.[id]?.label ?? id;
}

export function roleShort(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.roles?.[id]?.short ?? roleLabel(theme, id);
}

export function roleDesc(theme: ThemeApi, id: string): string {
  return theme.manifest.vocabulary.roles?.[id]?.desc ?? '';
}

export function term(theme: ThemeApi, key: string): string {
  return theme.manifest.vocabulary.terms?.[key] ?? key;
}

/* ------------------------------------------------------------------ people */

export function playerName(g: IslandPlayerView, id: string, selfLabel?: string): string {
  if (selfLabel && id === g.youId) return selfLabel;
  const p = g.players.find((x) => x.id === id);
  return p ? p.nickname : id;
}

export function playerOf(g: IslandPlayerView, id: string | null | undefined): IslandPlayerViewEntry | null {
  if (!id) return null;
  return g.players.find((x) => x.id === id) ?? null;
}

export function myEntry(g: IslandPlayerView): IslandPlayerViewEntry | null {
  return playerOf(g, g.youId);
}

export function playerColorVar(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1}, var(--g-primary))`;
}

export function playerSoftVar(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1}-soft, var(--g-surface-alt))`;
}

/* ------------------------------------------------------------------- goods */

export function totalOf(rec: Partial<Record<string, number>> | undefined): number {
  if (!rec) return 0;
  let sum = 0;
  for (const n of Object.values(rec)) {
    if (typeof n === 'number') sum += n;
  }
  return sum;
}

export function goodsCount(goods: Partial<Record<GoodId, number>>): number {
  return totalOf(goods);
}

export function goodBasePrice(id: GoodId): number {
  return GOOD_PRICE[id];
}

/* ------------------------------------------------------------------ island */

export interface FarmTile {
  tile: IslandTileId;
  staffed: boolean;
}

/** Expand a player's island into up to 12 ordered tile cells (staffed flags matched by type). */
export function farmTiles(p: IslandPlayerViewEntry): FarmTile[] {
  const out: FarmTile[] = [];
  for (const t of PLANTATION_IDS) {
    const total = p.island.plantations[t] ?? 0;
    let staffedLeft = p.staffed.plantations[t] ?? 0;
    for (let i = 0; i < total; i += 1) {
      const staffed = staffedLeft > 0;
      if (staffed) staffedLeft -= 1;
      out.push({ tile: t, staffed });
    }
  }
  let qStaffed = p.staffed.quarries ?? 0;
  for (let i = 0; i < (p.island.quarries ?? 0); i += 1) {
    const staffed = qStaffed > 0;
    if (staffed) qStaffed -= 1;
    out.push({ tile: 'quarry', staffed });
  }
  return out.slice(0, 12);
}

export function shipKindGood(kind: string | null): GoodId | null {
  return kind && (GOOD_IDS as readonly string[]).includes(kind) ? (kind as GoodId) : null;
}

/* ------------------------------------------------------------------- clock */

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/* --------------------------------------------------------------- log format */

export function sepOf(theme: ThemeApi): string {
  return theme.manifest.vocabulary.ui?.['log.listSep'] ?? ', ';
}

function noneOf(theme: ThemeApi): string {
  return theme.manifest.vocabulary.ui?.['log.none'] ?? '-';
}

function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (values[k] === undefined ? m : String(values[k])));
}

function countList(
  theme: ThemeApi,
  obj: unknown,
  fmt: (good: GoodId, n: number) => string,
): string {
  if (!obj || typeof obj !== 'object') return noneOf(theme);
  const parts: string[] = [];
  for (const g of GOOD_IDS) {
    const n = Number((obj as Record<string, unknown>)[g] ?? 0);
    if (n > 0) parts.push(fmt(g, n));
  }
  return parts.length ? parts.join(sepOf(theme)) : noneOf(theme);
}

function reasonText(theme: ThemeApi, key: string, fallback?: string): string {
  return theme.raw(key) ?? fallback ?? key;
}

/**
 * Render one island event against the active theme pack's log template + vocabulary.
 * Placeholders follow docs/games/island-core/ui-wireframes.md §3.
 */
export function formatLog(
  theme: ThemeApi,
  g: IslandPlayerView | null,
  raw: { type: string; [k: string]: unknown },
): string {
  const tpl = theme.manifest.logTemplates[raw.type];
  if (!tpl) return '';
  const name = (id: unknown) =>
    typeof id === 'string' && g ? playerName(g, id, theme.t('game.you')) : String(id ?? '');
  const values: Record<string, string | number> = {};
  const ui = theme.manifest.vocabulary.ui ?? {};

  switch (raw.type) {
    case 'ROUND_START':
      values.round = String(raw.round ?? '');
      values.player = name(raw.governorId);
      break;
    case 'ROLE_SELECTED':
      values.player = name(raw.actorId);
      values.role = roleLabel(theme, String(raw.role ?? ''));
      values.coins = String(raw.doubloonsTaken ?? 0);
      break;
    case 'HACIENDA_TILE':
      values.player = name(raw.actorId);
      values.tile = tileLabel(theme, String(raw.tile ?? ''));
      break;
    case 'TILE_TAKEN':
      values.player = name(raw.actorId);
      values.tile = tileLabel(theme, String(raw.tile ?? ''));
      values.source = reasonText(theme, `reason.source.${String(raw.source ?? '')}`);
      break;
    case 'TILES_REPLENISHED': {
      const drawn = Array.isArray(raw.drawn) ? raw.drawn.length : 0;
      const discarded = Array.isArray(raw.discarded) ? raw.discarded.length : 0;
      values.n = String(drawn);
      values.m = String(discarded);
      break;
    }
    case 'COLONIST_PLACED': {
      values.player = name(raw.actorId);
      const where = String(raw.where ?? '');
      if (where === 'building') values.building = buildingLabel(theme, String(raw.id ?? ''));
      else values.building = tileLabel(theme, String(raw.id ?? ''));
      values.reason = reasonText(theme, `reason.${String(raw.reason ?? '')}`);
      break;
    }
    case 'COLONIST_TAKEN':
      values.player = name(raw.actorId);
      values.reason = reasonText(theme, `reason.take.${String(raw.reason ?? '')}`);
      break;
    case 'COLONISTS_PLACED':
      values.player = name(raw.actorId);
      values.placed = String(raw.placed ?? 0);
      values.sanJuan = String(raw.sanJuan ?? 0);
      break;
    case 'COLONIST_SHIP_REFILLED':
      values.added = String(raw.added ?? 0);
      values.need = String(raw.need ?? 0);
      values.shortfall = raw.shortfall ? (ui['log.shortfall'] ?? '') : '';
      break;
    case 'BUILDING_BUILT':
      values.player = name(raw.actorId);
      values.building = buildingLabel(theme, String(raw.buildingId ?? ''));
      values.coins = String(raw.paid ?? 0);
      break;
    case 'GOODS_PRODUCED': {
      values.player = name(raw.actorId);
      values.list = countList(theme, raw.produced, (good, n) => `${goodLabel(theme, good)}×${n}`);
      const income = Number(raw.factoryIncome ?? 0);
      values.factory = income > 0 ? fill(ui['log.factory'] ?? '', { n: income }) : '';
      const blockedIds = raw.blocked
        ? GOOD_IDS.filter((gid) => Number((raw.blocked as Partial<Record<GoodId, number>> | undefined)?.[gid] ?? 0) > 0)
        : [];
      values.blocked = blockedIds.length
        ? fill(ui['log.produceBlocked'] ?? '', { list: blockedIds.map((gid) => goodLabel(theme, gid)).join(sepOf(theme)) })
        : '';
      break;
    }
    case 'EXTRA_GOOD_TAKEN':
      values.player = name(raw.actorId);
      values.good = goodLabel(theme, String(raw.good ?? ''));
      break;
    case 'GOOD_SOLD':
      values.player = name(raw.actorId);
      values.good = goodLabel(theme, String(raw.good ?? ''));
      values.price = String(raw.price ?? 0);
      break;
    case 'TRADING_HOUSE_EMPTIED':
      values.n = String(Array.isArray(raw.goods) ? raw.goods.length : 0);
      break;
    case 'GOODS_SHIPPED':
      values.player = name(raw.actorId);
      values.good = goodLabel(theme, String(raw.good ?? ''));
      values.count = String(raw.count ?? 0);
      values.vp = String(raw.vp ?? 0);
      break;
    case 'WHARF_USED':
      values.player = name(raw.actorId);
      values.good = goodLabel(theme, String(raw.good ?? ''));
      values.count = String(raw.count ?? 0);
      values.vp = String(raw.vp ?? 0);
      break;
    case 'GOODS_STORED':
      values.player = name(raw.actorId);
      values.kept = countList(theme, raw.kept, (good, n) => `${goodShort(theme, good)}×${n}`);
      values.returned = countList(theme, raw.returned, (good, n) => `${goodShort(theme, good)}×${n}`);
      break;
    case 'SHIPS_UNLOADED': {
      const ships = Array.isArray(raw.ships) ? (raw.ships as Array<{ good: string; count: number }>) : [];
      const parts = ships.map((s) => `${goodShort(theme, String(s.good))}×${s.count}`);
      values.list = parts.length ? parts.join(sepOf(theme)) : noneOf(theme);
      break;
    }
    case 'ROUND_ENDED': {
      values.round = String(raw.round ?? '');
      values.player = name(raw.nextGovernorId);
      const un = Array.isArray(raw.unselected) ? (raw.unselected as string[]) : [];
      values.roles = un.length ? un.map((r) => roleLabel(theme, r)).join(sepOf(theme)) : noneOf(theme);
      break;
    }
    case 'GAME_OVER':
      break;
    default:
      break;
  }
  return fill(tpl, values);
}

/* ------------------------------------------------------------- mayor place */

export interface MayorAlloc {
  plantations: Record<PlantationId, number>;
  quarries: number;
  buildings: Record<string, number>;
}

export function emptyAlloc(me: IslandPlayerViewEntry): MayorAlloc {
  const plantations = {} as Record<PlantationId, number>;
  for (const t of PLANTATION_IDS) plantations[t] = 0;
  const buildings: Record<string, number> = {};
  for (const b of me.buildings) buildings[b.id] = 0;
  return { plantations, quarries: 0, buildings };
}

export function allocFromAction(
  me: IslandPlayerViewEntry,
  action: Extract<IslandAction, { type: 'MAYOR_PLACE' }> | undefined,
): MayorAlloc {
  const out = emptyAlloc(me);
  if (!action || action.type !== 'MAYOR_PLACE') return out;
  for (const t of PLANTATION_IDS) {
    const n = Number(action.plantations?.[t] ?? 0);
    out.plantations[t] = Math.max(0, Math.min(me.island.plantations[t] ?? 0, n));
  }
  out.quarries = Math.max(0, Math.min(me.island.quarries ?? 0, Number(action.quarries ?? 0)));
  for (const b of me.buildings) {
    const cap = BUILDINGS[b.id].cap;
    out.buildings[b.id] = Math.max(0, Math.min(cap, Number(action.buildings?.[b.id] ?? 0)));
  }
  return out;
}

export function allocTotal(a: MayorAlloc): number {
  let n = a.quarries;
  for (const t of PLANTATION_IDS) n += a.plantations[t] ?? 0;
  for (const id of Object.keys(a.buildings)) n += a.buildings[id] ?? 0;
  return n;
}

export function allocToAction(a: MayorAlloc): Extract<IslandAction, { type: 'MAYOR_PLACE' }> {
  const plantations: Partial<Record<PlantationId, number>> = {};
  for (const t of PLANTATION_IDS) plantations[t] = a.plantations[t] ?? 0;
  return {
    type: 'MAYOR_PLACE',
    plantations,
    quarries: a.quarries,
    buildings: { ...a.buildings },
  };
}

export function initialAlloc(me: IslandPlayerViewEntry, hints: IslandHints): MayorAlloc {
  const sug = hints.mayor.suggested;
  if (sug && sug.type === 'MAYOR_PLACE') return allocFromAction(me, sug);
  return emptyAlloc(me);
}

/* ----------------------------------------------------------- captain load */

export function loadKeyOf(
  opt: { kind: 'ship' | 'wharf'; good: GoodId; shipIndex?: number },
  idx: number,
): string {
  return opt.kind === 'ship' ? `ship:${opt.shipIndex ?? 0}:${opt.good}` : `wharf:${idx}:${opt.good}`;
}

/* ----------------------------------------------------------- captain store */

export interface StorePreview {
  kept: string;
  returned: string;
  returnedCount: number;
  valid: boolean;
}

export function storePreview(
  theme: ThemeApi,
  me: IslandPlayerViewEntry,
  keepKinds: GoodId[],
  windroseGood: GoodId | null,
  slots: number,
): StorePreview {
  const keptParts: string[] = [];
  const retParts: string[] = [];
  let returnedCount = 0;
  for (const g of GOOD_IDS) {
    const held = me.goods[g] ?? 0;
    if (held <= 0) continue;
    const keep = keepKinds.includes(g) ? held : windroseGood === g ? 1 : 0;
    const back = held - keep;
    if (keep > 0) keptParts.push(`${goodShort(theme, g)}×${keep}`);
    if (back > 0) {
      retParts.push(`${goodShort(theme, g)}×${back}`);
      returnedCount += back;
    }
  }
  const kept = keptParts.length ? keptParts.join(sepOf(theme)) : noneOf(theme);
  const returned = retParts.length ? retParts.join(sepOf(theme)) : noneOf(theme);
  const windOk = windroseGood === null || ((me.goods[windroseGood] ?? 0) > 0 && !keepKinds.includes(windroseGood));
  const valid = keepKinds.length <= slots && windOk && returnedCount > 0;
  return { kept, returned, returnedCount, valid };
}

/* --------------------------------------------------------------- building */

export function buildingVp(id: BuildingId): number {
  return BUILDINGS[id].vp;
}

export function buildingCap(id: BuildingId): number {
  return BUILDINGS[id].cap;
}

export function buildingSpaces(id: BuildingId): 1 | 2 {
  return BUILDINGS[id].spaces;
}

export function buildingCost(id: BuildingId): number {
  return BUILDINGS[id].cost;
}

export function endReasonText(theme: ThemeApi, reason: EndReason): string {
  const key = `result.reason.${reason}`;
  if (theme.raw(key) !== undefined) return theme.t(key);
  return theme.t(`reason.${reason}`);
}

/* ------------------------------------------------------- Gate 7 revisions */

export function buildingCat(id: BuildingId): BuildingCategory {
  return BUILDINGS[id].cat;
}

export function bldCatLabel(theme: ThemeApi, cat: BuildingCategory): string {
  return theme.t(`bldcat.${cat}`);
}

export function bldCatShort(theme: ThemeApi, cat: BuildingCategory): string {
  return theme.t(`bldcat.${cat}.short`);
}

/* ------------------------------------------------------------ wharf status */

export interface WharfStatus {
  owned: boolean;
  staffed: boolean;
  used: boolean;
  cargo: { good: GoodId; count: number; vp: number } | null;
  captainPhase: boolean;
  text: string;
  tone: 'loaded' | 'ready' | 'idle' | 'off';
}

/** Describe what the wharf shipped in this Captain phase (or why it is idle). */
export function wharfStatus(theme: ThemeApi, g: IslandPlayerView, p: IslandPlayerViewEntry): WharfStatus {
  const b = p.buildings.find((x) => x.id === 'bld_wharf');
  const staffed = !!b && b.colonists >= 1;
  const rs = g.roleState;
  const inCaptain = !!rs && typeof rs === 'object' && 'wharfUsed' in rs;
  const cap = inCaptain ? (rs as CaptainState) : null;
  const cargo = cap?.wharfCargo?.[p.id] ?? null;
  const used = !!cap?.wharfUsed?.[p.id];
  let text: string;
  let tone: WharfStatus['tone'];
  if (cargo) {
    text = theme.t('goods.wharfLoaded', {
      good: goodLabel(theme, cargo.good),
      count: cargo.count,
      vp: cargo.vp,
    });
    tone = 'loaded';
  } else if (!staffed) {
    text = theme.t('goods.wharfUnstaffed');
    tone = 'off';
  } else if (used) {
    text = theme.t('goods.wharfUsed');
    tone = 'idle';
  } else if (inCaptain) {
    text = theme.t('goods.wharfReady');
    tone = 'ready';
  } else {
    text = theme.t('goods.wharfIdle');
    tone = 'idle';
  }
  return { owned: !!b, staffed, used, cargo, captainPhase: inCaptain, text, tone };
}

/* ------------------------------------------------------- end-game risk */

export type EndRisk =
  | { kind: 'city12' }
  | { kind: 'vp_pool'; n: number }
  | { kind: 'colonists'; supply: number; need: number };

export function endRiskText(theme: ThemeApi, r: EndRisk): string {
  if (r.kind === 'city12') return theme.t('confirm.endCity');
  if (r.kind === 'vp_pool') return theme.t('confirm.endVp', { n: r.n });
  return theme.t('confirm.endColonists', { supply: r.supply, need: r.need });
}

/**
 * Which end-game conditions would this action trigger (engine adds the reason immediately,
 * settlement happens at the end of the round)? Mirrors engine checks:
 *  - BUILDER_BUILD fills the 12th city space -> 'city12'
 *  - CAPTAIN_LOAD / CAPTAIN_WHARF empties the VP pool -> 'vp_pool'
 *  - the final MAYOR_PLACE before finishMayor leaves colonistSupply < need -> 'colonists'
 */
export function endRisks(g: IslandPlayerView, me: IslandPlayerViewEntry, action: IslandAction): EndRisk[] {
  const risks: EndRisk[] = [];
  if (g.endTriggered) return risks;
  if (action.type === 'BUILDER_BUILD') {
    const def = BUILDINGS[action.buildingId];
    if (def && me.citySpacesUsed + def.spaces === 12) risks.push({ kind: 'city12' });
    return risks;
  }
  if (action.type === 'CAPTAIN_LOAD') {
    const opt = g.hints.captain.loads.find(
      (o) => o.kind === 'ship' && o.good === action.good && (o.shipIndex ?? 0) === (action.shipIndex ?? 0),
    );
    if (opt && g.vpPool > 0 && opt.vp >= g.vpPool) risks.push({ kind: 'vp_pool', n: g.vpPool });
    return risks;
  }
  if (action.type === 'CAPTAIN_WHARF') {
    const opt = g.hints.captain.loads.find((o) => o.kind === 'wharf' && o.good === action.good);
    if (opt && g.vpPool > 0 && opt.vp >= g.vpPool) risks.push({ kind: 'vp_pool', n: g.vpPool });
    return risks;
  }
  if (action.type === 'MAYOR_PLACE') {
    const rs = g.roleState as unknown as { stage?: string; placeIndex?: number; chooserSeat?: number } | null;
    if (!rs || rs.stage !== 'place' || typeof rs.placeIndex !== 'number' || typeof rs.chooserSeat !== 'number') {
      return risks;
    }
    const n = g.players.length;
    let emptyBuildings = 0;
    for (let idx = 0; idx < n; idx += 1) {
      const seat = (rs.chooserSeat + idx) % n;
      const p = g.players.find((x) => x.seat === seat);
      if (!p) continue;
      if (idx < rs.placeIndex) {
        for (const b of p.buildings) emptyBuildings += Math.max(0, BUILDINGS[b.id].cap - b.colonists);
      } else if (idx === rs.placeIndex) {
        for (const b of p.buildings) {
          const placed = Math.max(0, Math.min(BUILDINGS[b.id].cap, Number(action.buildings?.[b.id] ?? 0)));
          emptyBuildings += BUILDINGS[b.id].cap - placed;
        }
      } else {
        const t = p.totalColonists;
        const c = p.islandFilled + p.buildings.reduce((a, b) => a + BUILDINGS[b.id].cap, 0);
        const auto = t === 0 || c === 0 || t >= c;
        if (!auto) return risks;
        if (t === 0) for (const b of p.buildings) emptyBuildings += BUILDINGS[b.id].cap;
      }
    }
    const need = Math.max(n, emptyBuildings);
    if (g.colonistSupply < need) risks.push({ kind: 'colonists', supply: g.colonistSupply, need });
  }
  return risks;
}
