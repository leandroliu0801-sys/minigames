import type { CSSProperties } from 'react';
import {
  ANIMAL_CARDS,
  BOARD_CELL_IDS,
  CARD_BY_ID,
  CELL_SIZE,
  TERR_IDS,
  habitatCoreInternals,
  type BoardSide,
  type CellSummary,
  type HabitatPlayerState,
  type HabitatPlayerView,
  type HabitatPlayerViewData,
} from '@boardgame/habitat-core';
import type { ThemeApi } from '../../../theme/ThemeContext';

export type CardDef = (typeof ANIMAL_CARDS)[number];
export type HabitatAssets = NonNullable<ThemeManifestAssets['habitat']>;
type ThemeManifestAssets = ThemeApi['manifest']['assets'];

export const TERR_ORDER = TERR_IDS;

/* ---------------------------------------------------------------- vocabulary */

export function terrLabel(theme: ThemeApi, terr: string): string {
  if (terr === 'red_top') return theme.t('sheet.redTop');
  return theme.manifest.vocabulary.terrains?.[terr]?.label ?? terr;
}

export function terrShort(theme: ThemeApi, terr: string): string {
  if (terr === 'red_top') return theme.manifest.vocabulary.terrains?.terr_red?.short ?? terr;
  return theme.manifest.vocabulary.terrains?.[terr]?.short ?? terr;
}

export function cardName(theme: ThemeApi, cardId: string): string {
  return theme.manifest.vocabulary.cardNames?.[cardId] ?? cardId;
}

export function cardDef(cardId: string): CardDef | undefined {
  return CARD_BY_ID[cardId];
}

export function habitatAssets(theme: ThemeApi): HabitatAssets {
  return theme.manifest.assets.habitat ?? {};
}

/** Deterministic card illustration picker (same pool + hash as the visual baseline). */
const CARD_POOL: Record<string, string[]> = {
  terr_grey: ['cat', 'rabbit', 'duck'],
  terr_blue: ['duck', 'rabbit', 'cat', 'bunny'],
  terr_brown: ['squirrel', 'bear', 'hedgehog'],
  terr_green: ['hedgehog', 'bunny', 'squirrel'],
  terr_yellow: ['bear', 'squirrel', 'fox'],
  terr_red: ['fox', 'bear', 'cat'],
};
const ALL_CARDS = ['cat', 'rabbit', 'squirrel', 'fox', 'bear', 'hedgehog', 'duck', 'bunny'];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function cardArt(theme: ThemeApi, def: CardDef): string {
  const h = habitatAssets(theme);
  const pool = h.cardArtPool ?? {};
  const names = CARD_POOL[def.colorHint] ?? ALL_CARDS;
  const num = parseInt(def.id.replace(/\D/g, ''), 10) || 0;
  const name = names[(num + hashStr(def.colorHint)) % names.length];
  const rel = pool[name] ?? h.cardArtByHint?.[def.colorHint];
  return rel ? theme.asset(rel) : '';
}

/* ------------------------------------------------------------------- colors */

export function playerColor(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1}, var(--g-primary))`;
}

export function playerSoft(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1}-soft, var(--g-surface-alt))`;
}

/** Theme asset paths -> CSS custom properties consumed by habitat.css. */
export function themeImageVars(theme: ThemeApi): CSSProperties {
  const paper = habitatAssets(theme).paper ?? {};
  const out: Record<string, string> = {};
  const put = (key: string, rel?: string) => {
    if (rel) out[key] = `url("${theme.asset(rel)}")`;
  };
  put('--h-lace-img', paper.laceTop);
  put('--h-tape-img', paper.tape);
  put('--h-ribbon-img', paper.ribbon);
  put('--h-flower-img', paper.flower);
  return out as CSSProperties;
}

/* -------------------------------------------------------------- engine bridge */

/**
 * Rebuild a minimal engine-shaped player state from the compressed view
 * (board cells only carry top + height; every rule check depends on top & length only).
 */
export function toEnginePlayer(pv: HabitatPlayerView): HabitatPlayerState {
  const board: HabitatPlayerState['board'] = {};
  for (const cid of Object.keys(pv.board)) {
    const c: CellSummary = pv.board[cid] ?? { top: null, height: 0, cube: false };
    const stack = c.top && c.height > 0 ? Array.from({ length: c.height }, () => c.top as string) : [];
    board[cid] = { stack, cube: c.cube };
  }
  return {
    id: pv.id,
    nickname: pv.nickname,
    seat: pv.seat,
    board,
    pending: pv.pending.slice(),
    staged: pv.staged.map((s) => ({ ...s })),
    hand: pv.hand.map((h) => ({ ...h })),
    completed: pv.completed.slice(),
    cardTaken: false,
    cubesPlaced: pv.cubesPlaced,
  };
}

/** Effective stack of a cell (committed + staged) from the view. */
export function effStackOf(pv: HabitatPlayerView, cell: string): string[] {
  const c = pv.board[cell];
  const stack = c && c.top && c.height > 0 ? Array.from({ length: c.height }, () => c.top as string) : [];
  for (const st of pv.staged) if (st.cell === cell) stack.push(st.terr);
  return stack;
}

export function canStage(pv: HabitatPlayerView, cell: string, terr: string): boolean {
  const c = pv.board[cell];
  if (!c || c.cube) return false;
  return habitatCoreInternals.canStackOn(effStackOf(pv, cell), terr);
}

export function scoreOf(pv: HabitatPlayerView, side: 'river' | 'island') {
  return habitatCoreInternals.scorePlayer(toEnginePlayer(pv), side);
}

export function matchTarget(pv: HabitatPlayerView, card: CardDef, side: BoardSide = 'river'): string | null {
  return habitatCoreInternals.matchHabitat(toEnginePlayer(pv), card, side);
}

/* ------------------------------------------------------------- phase & error */

export function phaseLabelKey(g: HabitatPlayerViewData, ready: boolean): string {
  switch (g.phase) {
    case 'TOKEN_TAKE':
      return 'phase.take';
    case 'TOKEN_PLACE':
      return ready ? 'phase.confirm' : 'phase.place';
    case 'TURN_END':
      return 'phase.turnEnd';
    default:
      return 'phase.gameOver';
  }
}

export function errorKey(code: string): string {
  switch (code) {
    case 'NOT_YOUR_TURN':
      return 'err.NOT_YOUR_TURN';
    case 'WRONG_PHASE':
      return 'err.WRONG_PHASE';
    case 'BAD_ZONE':
      return 'err.WRONG_PHASE';
    case 'NO_TOKEN':
      return 'err.WRONG_PHASE';
    case 'BAD_CELL':
      return 'err.DEFAULT';
    case 'CELL_HAS_CUBE':
      return 'err.BAD_STACK';
    case 'BAD_STACK':
      return 'err.BAD_STACK';
    case 'STAGED_PENDING':
      return 'err.STAGED_PENDING';
    case 'NOT_ALL_STAGED':
      return 'err.NOT_ALL_STAGED';
    case 'NO_HABITAT':
      return 'err.NO_HABITAT';
    case 'NO_CUBE':
      return 'err.NO_CUBE';
    case 'HAND_FULL':
      return 'err.HAND_FULL';
    case 'CARD_NOT_ON_MARKET':
    case 'CARD_NOT_AVAILABLE':
      return 'err.CARD_NOT_ON_MARKET';
    case 'PENDING_LEFT':
      return 'err.PENDING_LEFT';
    default:
      return 'err.DEFAULT';
  }
}

export function errorText(theme: ThemeApi, code: string): string {
  const key = errorKey(code);
  return theme.raw(key) ? theme.t(key) : theme.t('err.DEFAULT');
}

/* -------------------------------------------------------------------- logging */

export function formatLog(
  theme: ThemeApi,
  g: HabitatPlayerViewData | null,
  ev: { seq: number; event: { type: string; [k: string]: unknown } },
): string {
  const e = ev.event;
  const tpl = theme.manifest.logTemplates[e.type];
  if (!tpl) return '';
  const actorId = typeof e.actorId === 'string' ? e.actorId : '';
  const actor = g?.players.find((p) => p.id === actorId);
  const zoneId = typeof e.zone === 'string' ? e.zone : '';
  const values: Record<string, string> = {
    player: actor?.nickname ?? '',
    round: e.round === undefined ? '' : String(e.round),
    count: e.count === undefined ? '' : String(e.count),
    zone: zoneId ? theme.t(`zone.${zoneId.replace(/^zone_/, '')}`) : '',
    tokens: Array.isArray(e.tokens) ? (e.tokens as string[]).map((t) => terrShort(theme, t)).join('·') : '',
    token: typeof e.terr === 'string' ? terrLabel(theme, e.terr) : '',
    cardName: typeof e.cardId === 'string' ? cardName(theme, e.cardId) : '',
    reason: typeof e.reason === 'string' ? theme.t(`reason.${e.reason}`) : '',
  };
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (values[k] !== undefined ? values[k] : m));
}

/* ------------------------------------------------------------- card pattern */

export interface GlyphCell {
  x: number;
  y: number;
  terr: string;
  h: number;
  home: boolean;
}

export interface GlyphModel {
  R: number;
  W: number;
  H: number;
  bw: number;
  bh: number;
  tw: number;
  th: number;
  cells: GlyphCell[];
}

/** Mini pointy-hex pattern for a card (same proportions as the visual baseline). */
export function glyphModel(def: CardDef, big: boolean): GlyphModel {
  const R = big ? 22 : 11.5;
  const W = Math.sqrt(3) * R;
  const H = 2 * R;
  const s = R / CELL_SIZE;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [dx, dy] of def.px) {
    minX = Math.min(minX, dx * s);
    maxX = Math.max(maxX, dx * s);
    minY = Math.min(minY, dy * s);
    maxY = Math.max(maxY, dy * s);
  }
  const pad = 3;
  const bw = maxX - minX + W + pad * 2;
  const bh = maxY - minY + H + pad * 2;
  const cells: GlyphCell[] = def.habitat.map((h, i) => ({
    x: pad + W / 2 + (def.px[i][0] * s - minX),
    y: pad + R + (def.px[i][1] * s - minY),
    terr: h.terr === 'red_top' ? 'terr_red' : h.terr,
    h: h.h,
    home: i === def.anchor,
  }));
  return { R, W, H, bw, bh, tw: W * 1.02, th: H * 1.02, cells };
}

export function habitatParts(def: CardDef): Array<{ terr: string; h: number; n: number }> {
  const m = new Map<string, { terr: string; h: number; n: number }>();
  for (const h of def.habitat) {
    const key = `${h.terr}@${h.h}`;
    const cur = m.get(key);
    if (cur) cur.n += 1;
    else m.set(key, { terr: h.terr, h: h.h, n: 1 });
  }
  return Array.from(m.values());
}

/* ---------------------------------------------------------------- board svg */

export function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 180) * (-90 + 60 * i);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export interface BoardGeometry {
  R: number;
  W: number;
  H: number;
  x0: number;
  y0: number;
  w: number;
  h: number;
  tileW: number;
  tileH: number;
  nodes: Record<string, { x: number; y: number }>;
}

/** Board geometry derived from the theme asset cellNodes / cellNodesIsland (no hard-coded coordinates). */
export function boardGeometry(assets: HabitatAssets, side: BoardSide = 'river'): BoardGeometry {
  const extra = assets as unknown as { cellNodes?: Record<string, { x: number; y: number }>; cellNodesIsland?: Record<string, { x: number; y: number }> };
  const raw = (side === 'island' ? extra.cellNodesIsland ?? extra.cellNodes : extra.cellNodes) ?? {};
  const nodes: Record<string, { x: number; y: number }> = {};
  for (const id of BOARD_CELL_IDS[side]) {
    const n = raw[id];
    if (n) nodes[id] = { x: n.x, y: n.y };
  }
  const a1 = nodes.cell_A1 ?? { x: 0, y: 0 };
  const a2 = nodes.cell_A2 ?? { x: 1, y: 0 };
  const W = Math.hypot(a2.x - a1.x, a2.y - a1.y) || 64.09;
  const R = W / Math.sqrt(3);
  const H = 2 * R;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of Object.keys(nodes)) {
    const n = nodes[id];
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 1;
    minY = 0;
    maxY = 1;
  }
  const margin = 4;
  const x0 = minX - W / 2 - margin;
  const y0 = minY - R - margin;
  const w = maxX - minX + W + margin * 2;
  const h = maxY - minY + H + margin * 2;
  return { R, W, H, x0, y0, w, h, tileW: W * 1.006, tileH: H * 1.006, nodes };
}

export const ZONE_TINT = ['z-green', 'z-pink', 'z-purple', 'z-yellow', 'z-blue'];

export function fmtClock(sec: number): string {
  return `${Math.max(0, Math.ceil(sec))}s`;
}
