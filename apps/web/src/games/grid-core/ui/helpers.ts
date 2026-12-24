import type { CityId, FuelId, GridPhase, GridPlayerView, GridPlayerViewPlayer, Step } from '@boardgame/grid-core';
import { CITY_BY_ID, FUEL_IDS, PAYMENT_TABLE, PLANT_BY_NUMBER, PLAYER_COUNT_RULES } from '@boardgame/grid-core';
import type { ThemeApi } from '../../../theme/ThemeContext';

export type TabId = 'plants' | 'fuel' | 'map' | 'company';
export type DecisionSheet = 'nominate' | 'bid' | 'discardPlant' | 'discardFuel' | 'power';

export const FUEL_ORDER: FuelId[] = FUEL_IDS;

/** 进入新决策点时自动切到的页签 */
export function defaultTabFor(phase: GridPhase): TabId {
  switch (phase) {
    case 'AUCTION':
    case 'AUCTION_DISCARD':
      return 'plants';
    case 'BUY_FUEL':
    case 'DISCARD_FUEL':
      return 'fuel';
    case 'BUILD':
      return 'map';
    case 'BUREAUCRACY':
      return 'company';
    default:
      return 'company';
  }
}

/** 轮到自己且处于某个决策点时，自动弹出的抽屉 */
export function autoSheetFor(g: GridPlayerView, selfId: string): DecisionSheet | null {
  if (g.phase === 'GAME_OVER' || g.activePlayerId !== selfId) return null;
  switch (g.phase) {
    case 'AUCTION':
      if (!g.auction) return 'nominate';
      return g.auction.currentBidder === selfId ? 'bid' : null;
    case 'AUCTION_DISCARD':
      return 'discardPlant';
    case 'DISCARD_FUEL':
      return 'discardFuel';
    case 'BUREAUCRACY':
      return 'power';
    default:
      return null;
  }
}

/** 决策点 key：key 不变时，玩家可自由切页签 / 收起抽屉，不会被界面刷新拉回 */
export function decisionKey(g: GridPlayerView): string {
  const a = g.auction;
  return [
    g.round,
    g.step,
    g.phase,
    g.activePlayerId ?? '',
    a ? `${a.plantNumber}:${a.highestBid}:${a.currentBidder ?? ''}` : '',
    g.pendingDiscardPlant?.newPlantNumber ?? '',
    g.phase2.bought.join(','),
    g.phase2.optedOut.join(','),
  ].join('|');
}

export function isSingleRow(g: GridPlayerView): boolean {
  return g.step === 3 || (g.step3Pending && !g.step3CardInMarket);
}

export function curMarket(g: GridPlayerView): number[] {
  return isSingleRow(g) ? g.market.slice() : g.market.slice(0, 4);
}

export function futMarket(g: GridPlayerView): number[] {
  return isSingleRow(g) ? [] : g.market.slice(4);
}

export function slotLimitOf(step: Step): number {
  return step === 1 ? 1 : step === 2 ? 2 : 3;
}

export function variantOf(g: GridPlayerView) {
  return PLAYER_COUNT_RULES[g.players.length] ?? PLAYER_COUNT_RULES[3];
}

export function playerColor(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1})`;
}

export function playerSoft(seat: number): string {
  return `var(--g-player-${(seat % 4) + 1}-soft)`;
}

export function fuelColor(fuel: FuelId): string {
  return `var(--g-fuel-${fuel.replace('fuel_', '')}-main)`;
}

export function fuelSoft(fuel: FuelId): string {
  return `var(--g-fuel-${fuel.replace('fuel_', '')}-soft)`;
}

export function regionColor(regionId: string): string {
  return `var(--g-region-${regionId.replace('region_', '')})`;
}

export function regionSoft(regionId: string): string {
  return `var(--g-region-${regionId.replace('region_', '')}-soft)`;
}

export function seatOf(g: GridPlayerView, playerId: string): number {
  return g.players.find((p) => p.id === playerId)?.seat ?? 0;
}

export function playerName(g: GridPlayerView, playerId: string | null | undefined): string {
  if (!playerId) return '';
  return g.players.find((p) => p.id === playerId)?.nickname ?? '';
}

export function plantName(theme: ThemeApi, num: number): string {
  return theme.t('plant.namePattern', { number: num });
}

export function phaseLabel(theme: ThemeApi, phase: GridPhase): string {
  switch (phase) {
    case 'AUCTION':
      return theme.t('phase.auction');
    case 'AUCTION_DISCARD':
      return theme.t('phase.auctionDiscard');
    case 'BUY_FUEL':
      return theme.t('phase.buyFuel');
    case 'DISCARD_FUEL':
      return theme.t('phase.discardFuel');
    case 'BUILD':
      return theme.t('phase.build');
    case 'BUREAUCRACY':
      return theme.t('phase.bureaucracy');
    default:
      return theme.t('phase.gameOver');
  }
}

export function phaseHint(theme: ThemeApi, g: GridPlayerView): string {
  switch (g.phase) {
    case 'AUCTION':
      return g.auction
        ? theme.t('top.hint.auction', { plant: plantName(theme, g.auction.plantNumber), bid: g.auction.highestBid })
        : theme.t('top.hint.nominate');
    case 'AUCTION_DISCARD':
      return theme.t('top.hint.discardPlant');
    case 'DISCARD_FUEL':
      return theme.t('top.hint.discardFuel');
    case 'BUY_FUEL':
      return theme.t('top.hint.buyFuel');
    case 'BUILD':
      return theme.t('top.hint.build');
    case 'BUREAUCRACY':
      return theme.t('top.hint.power');
    default:
      return theme.t('top.hint.gameOver');
  }
}

export function fuelNeedText(theme: ThemeApi, num: number): string {
  const d = PLANT_BY_NUMBER[num];
  if (!d) return '';
  if (d.kind === 'eco') return theme.t('fuel.free');
  if (d.kind === 'hybrid') {
    return `${theme.fuelLabel('fuel_1')}/${theme.fuelLabel('fuel_2')}×${d.fuelCost}`;
  }
  return `${theme.fuelLabel(d.kind)}×${d.fuelCost}`;
}

export function fuelNeedShort(theme: ThemeApi, num: number): string {
  const d = PLANT_BY_NUMBER[num];
  if (!d) return '';
  if (d.kind === 'eco') return theme.t('fuel.free');
  if (d.kind === 'hybrid') {
    return `${theme.fuelShort('fuel_1')}/${theme.fuelShort('fuel_2')}×${d.fuelCost}`;
  }
  return `${theme.fuelShort(d.kind)}×${d.fuelCost}`;
}

export function planFuelText(theme: ThemeApi, fuel: Partial<Record<FuelId, number>>): string {
  return FUEL_ORDER.filter((f) => (fuel[f] ?? 0) > 0)
    .map((f) => `${theme.fuelShort(f)}×${fuel[f] ?? 0}`)
    .join(' + ');
}

export function fuelListText(theme: ThemeApi, fuel: Partial<Record<FuelId, number>>): string {
  return FUEL_ORDER.filter((f) => (fuel[f] ?? 0) > 0)
    .map((f) => theme.t('fuel.listItem', { fuel: theme.fuelShort(f), n: fuel[f] ?? 0 }))
    .join(theme.t('list.sep'));
}

export function paymentFor(powered: number): number {
  return PAYMENT_TABLE[Math.min(powered, 20)];
}

export function totalCapacity(plants: number[]): number {
  return plants.reduce((s, n) => s + (PLANT_BY_NUMBER[n]?.capacity ?? 0), 0);
}

export function errorKey(code: string): string {
  switch (code) {
    case 'NOT_YOUR_TURN':
      return 'err.NOT_YOUR_TURN';
    case 'VERSION_CONFLICT':
      return 'err.VERSION_CONFLICT';
    case 'DUPLICATE_ACTION':
      return 'err.DUPLICATE_ACTION';
    case 'GAME_ALREADY_ENDED':
      return 'err.GAME_ALREADY_ENDED';
    case 'INVALID_ACTION':
      return 'err.INVALID_ACTION';
    case 'NETWORK':
      return 'err.NETWORK';
    default:
      return 'err.DEFAULT';
  }
}

export function fmtTime(sec: number): string {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export interface FuelSlot {
  price: number;
  count: number;
  cheap: boolean;
}

/** 资源市场轨道：非铀 8 格 × 每格 3 个；铀 12 格（1-8,10,12,14,16）× 每格 1 个；从最贵端开始占用 */
export function fuelTrack(fuel: FuelId, stock: number): { slots: FuelSlot[]; per: number } {
  const prices = fuel === 'fuel_4' ? [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16] : [1, 2, 3, 4, 5, 6, 7, 8];
  const per = fuel === 'fuel_4' ? 1 : 3;
  let remaining = Math.max(0, stock);
  const occ = prices.map(() => 0);
  for (let i = prices.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const take = Math.min(per, remaining);
    occ[i] = take;
    remaining -= take;
  }
  const cheapIdx = occ.findIndex((n) => n > 0);
  return {
    per,
    slots: prices.map((price, i) => ({ price, count: occ[i], cheap: i === cheapIdx })),
  };
}

export function buildReasons(theme: ThemeApi, g: GridPlayerView, me: GridPlayerViewPlayer, cityId: CityId): string[] {
  const def = CITY_BY_ID[cityId];
  const houses = g.cities[cityId]?.houses ?? [];
  const reasons: string[] = [];
  if (!g.regionsInPlay.includes(def.region)) {
    reasons.push(theme.t('build.reason.notInPlay'));
    return reasons;
  }
  const owned = houses.includes(me.id);
  const full = houses.length >= slotLimitOf(g.step);
  if (owned) reasons.push(theme.t('build.reason.owned'));
  if (full) reasons.push(theme.t('build.reason.full'));
  if (!owned && !full && !g.hints.buildable[cityId]) reasons.push(theme.t('build.reason.unreachable'));
  return reasons;
}
