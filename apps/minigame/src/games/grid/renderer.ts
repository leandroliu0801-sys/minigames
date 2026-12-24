/**
 * S9 · grid（电力公司 / 糖果工坊）单机 + 联机对局渲染器（分包内，整屏自绘）
 *
 *   room        ：开局准备页（人数 2-4、在玩区域 随机/自选（需相连）、每回合时间、邀请、开始）
 *   online-room ：联机房间页（房号/席位/在玩区域/时间配置/开始或准备/离开确认）
 *   game        ：顶栏（回合·阶段/规则/记录/聊天）→ 回合条（行动者·提示·倒计时）→ 托管条 → 阶段横幅
 *                 → 四页签（电厂 / 燃料 / 地图 / 公司）→ 底部行动条 → 抽屉（提名/出价/弃置电厂/退回燃料/
 *                 城市建造 / 发电结算 / 对手 / 规则 / 记录 / 离开）→ 聊天面板与弹幕 → Toast → 结算页
 *   地图页      ：底图 + 未入选区域降饱和遮罩 + 在玩区域连接线（管道）+ 城市节点（房屋/名称/可建造虚线圈/选中圈）
 *                 + 最上层管道费用牌；打开城市抽屉时高亮最短管道路径并在抽屉内逐段列出管道长度
 *
 * 对局状态由 session.ts（本地 grid-core）或 online.ts（云函数权威）推进，渲染器不关心差异。
 * 所有玩家可见文案来自当前主题词表（GRID_THEME_DATA）；设计坐标 390×844。
 */
import {
  ALL_CITIES,
  ALL_LINKS,
  CITY_BY_ID,
  FUEL_IDS,
  PAYMENT_TABLE,
  PLANT_BY_NUMBER,
  PLAYER_COUNT_RULES,
  REGION_ADJACENCY,
  REGION_IDS,
  gridCorePlugin,
  isStorageFeasible,
  isValidRegionSelection,
  maxPowerable,
  type CityId,
  type FuelId,
  type GridAction,
  type GridConfig,
  type GridHints,
  type GridPhase,
  type GridPlayerStorage,
  type GridPlayerView,
  type GridPlayerViewPlayer,
  type GridRankingEntry,
  type RegionId,
  type Step,
} from '@boardgame/grid-core';
import { drawIconOn } from '../../platform/icons.ts';
import { clampN, drawCoverOn, fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from '../../platform/style.ts';
import type { ThemeRuntime } from '../../theme/index.ts';
import type {
  GameLaunchContext,
  GameMountHost,
  GameRendererInstance,
  GameShellLayout,
  GameShellModel,
  GameSlotApi,
} from '../../platform/game-shell.ts';
import { FUEL_ORDER, GridTheme, type RawLogPart } from './theme.ts';
import { createGridSession, type GridSessionLike } from './session.ts';
import { OnlineGridSession, ROOM_ERROR_KEYS, isEngineErrorCode } from './online.ts';

const DESIGN_W = 390;
const DESIGN_H = 844;
const FONT = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';

const CHAT_MAX = 40;
const CHAT_LOG_MAX = 40;
const CHAT_DANMAKU_LIFE = 5200;

/** 地图逻辑坐标系（与主题 base map 的 viewBox 一致） */
const MAP_W = 1000;
const MAP_H = 760;
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.3;
const ZOOM_DEFAULT = 1.9;

/** 地图费用牌 / 城市名避让布局缓存（只与「主题 + 在玩区域」有关，跨帧复用） */
interface MapPillItem {
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface MapNamePos {
  lx: number;
  ly: number;
  anchor: string;
}
interface MapPillLayout {
  key: string;
  pills: MapPillItem[];
  names: Record<string, MapNamePos>;
}
let mapPillLayoutCache: MapPillLayout | null = null;

const bghScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
const DEBUG = !!(bghScope && bghScope.__BGH_TEST__);

type TabId = 'plants' | 'fuel' | 'map' | 'company';
type DecisionSheet = 'nominate' | 'bid' | 'discardPlant' | 'discardFuel' | 'power';
type SheetKind = DecisionSheet | 'city' | 'opponent' | 'rules' | 'log' | 'exit';
type OverlayState = { kind: SheetKind; cityId?: CityId; playerId?: string };
type Rect = { x: number; y: number; w: number; h: number };

const TABS: Array<{ id: TabId; labelKey: string }> = [
  { id: 'plants', labelKey: 'tab.plants' },
  { id: 'fuel', labelKey: 'tab.fuel' },
  { id: 'map', labelKey: 'tab.map' },
  { id: 'company', labelKey: 'tab.company' },
];

type Tok = {
  S: string;
  ALT: string;
  TEXT: string;
  MUTED: string;
  PRIMARY: string;
  ON: string;
  ACCENT: string;
  SUCCESS: string;
  DANGER: string;
  /** 经典（电力公司）复古纸感皮肤走深木色/蜡封红；猫主题（糖果工坊）走柔彩粉彩卡通风 */
  CLASSIC: boolean;
};

function tok(T: ThemeRuntime): Tok {
  return {
    S: T.surface,
    ALT: T.surfaceAlt,
    TEXT: T.text,
    MUTED: T.textMuted,
    PRIMARY: T.primary,
    ON: T.onPrimary,
    ACCENT: T.accent,
    SUCCESS: T.success,
    DANGER: T.danger,
    CLASSIC: T.themeId === 'classic_grid',
  };
}

/** 四个页签各自的配色（猫主题：四张独立柔彩卡；经典：深木条 + 奶油选中页签） */
type TabLook = { bg: string; fg: string; actBg: string; actFg: string; actBorder: string; border: string };
function tabLookOf(id: TabId, classic: boolean): TabLook {
  if (classic) {
    return { bg: '#51402d', fg: '#ecd9b2', actBg: '#f7e9cb', actFg: '#5a3a22', actBorder: '#b98a48', border: '#2f2318' };
  }
  switch (id) {
    case 'plants':
      return { bg: '#f9ddc2', fg: '#8d5732', actBg: '#fffaf2', actFg: '#8d5732', actBorder: '#e6a468', border: '#e9b98c' };
    case 'fuel':
      return { bg: '#fad3df', fg: '#a64a6b', actBg: '#fff8fa', actFg: '#a64a6b', actBorder: '#ee8fae', border: '#f2a9c2' };
    case 'map':
      return { bg: '#cfeccf', fg: '#3d774c', actBg: '#f8fff5', actFg: '#3d774c', actBorder: '#6fb87f', border: '#9dd3a8' };
    default:
      return { bg: '#f8e6c8', fg: '#926131', actBg: '#fffbf2', actFg: '#926131', actBorder: '#d7a45c', border: '#e3c08a' };
  }
}

function accentDark(c: Tok): string {
  return mixHex(c.ACCENT, 52, '#000000');
}
function accentMid(c: Tok): string {
  return mixHex(c.ACCENT, 58, '#000000');
}
function accentSoft(c: Tok): string {
  return mixHex(c.ACCENT, 30, c.S);
}
function successDark(c: Tok): string {
  return mixHex(c.SUCCESS, 74, '#000000');
}
function successSoft(c: Tok): string {
  return mixHex(c.SUCCESS, 22, c.S);
}
function dangerSoft(c: Tok): string {
  return mixHex(c.DANGER, 18, c.S);
}
function dangerDark(c: Tok): string {
  return mixHex(c.DANGER, 76, '#000000');
}
function goldColor(): string {
  return '#D9A441';
}

function drawContain(c: any, img: any, x: number, y: number, w: number, h: number): boolean {
  if (!img) return false;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const sc = Math.min(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

function body(c: any, size: number, weight: number): void {
  c.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${FONT}`;
}

function hardRR(c: any, x: number, y: number, w: number, h: number, r: number, dy: number, color: string): void {
  fillRRon(c, x, y + dy, w, h, r, color);
}

function circle(c: any, cx: number, cy: number, r: number, fill?: string, stroke?: string, lw?: number): void {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw || 1.5;
    c.stroke();
  }
}

function clipRR(c: any, x: number, y: number, w: number, h: number, r: number, fn: () => void): void {
  c.save();
  rrPathOn(c, x, y, w, h, r);
  c.clip();
  try {
    fn();
  } finally {
    c.restore();
  }
}

function ellipsize(c: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (c.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

function wrapText(c: any, text: string, maxW: number): string[] {
  const out: string[] = [];
  const paras = String(text == null ? '' : text).split('\n');
  for (const para of paras) {
    if (!para) {
      out.push('');
      continue;
    }
    let line = '';
    for (const ch of Array.from(para)) {
      if (line && c.measureText(line + ch).width > maxW) {
        out.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/** 解析（仅含 M/L/Z 绝对坐标的）SVG path 并直接描到 2D 上下文（小游戏 Canvas 无 Path2D 构造器） */
function traceSvgPath(c: any, d: string): void {
  const re = /([MLZ])|(-?\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  let cmd = '';
  let nums: number[] = [];
  const flush = (): void => {
    if (cmd === 'Z') {
      c.closePath();
      nums = [];
      return;
    }
    for (let i = 0; i + 1 < nums.length; i += 2) {
      if (cmd === 'M' && i === 0) c.moveTo(nums[0], nums[1]);
      else c.lineTo(nums[i], nums[i + 1]);
    }
    nums = [];
  };
  c.beginPath();
  while ((m = re.exec(d))) {
    if (m[1]) {
      if (cmd) flush();
      cmd = m[1];
      if (cmd === 'Z') flush();
    } else {
      nums.push(parseFloat(m[2]));
    }
  }
  if (cmd && nums.length) flush();
}

/** 页签小图标（自绘矢量：工厂 / 燃料桶 / 折叠地图 / 银行立柱） */
function drawTabGlyph(c: any, id: TabId, cx: number, cy: number, size: number, color: string): void {
  const s = size;
  c.save();
  c.fillStyle = color;
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.3, s * 0.13);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (id === 'plants') {
    // 工厂：厂房 + 三根烟囱
    fillRRon(c, cx - s * 0.46, cy - s * 0.02, s * 0.92, s * 0.42, s * 0.08, color);
    fillRRon(c, cx - s * 0.38, cy - s * 0.46, s * 0.17, s * 0.46, s * 0.05, color);
    fillRRon(c, cx - s * 0.1, cy - s * 0.34, s * 0.17, s * 0.34, s * 0.05, color);
    fillRRon(c, cx + s * 0.18, cy - s * 0.5, s * 0.17, s * 0.5, s * 0.05, color);
  } else if (id === 'fuel') {
    // 燃料桶：圆角矩形 + 两条箍线
    c.beginPath();
    rrPathOn(c, cx - s * 0.32, cy - s * 0.42, s * 0.64, s * 0.84, s * 0.14);
    c.stroke();
    c.beginPath();
    c.moveTo(cx - s * 0.3, cy - s * 0.13);
    c.lineTo(cx + s * 0.3, cy - s * 0.13);
    c.moveTo(cx - s * 0.3, cy + s * 0.13);
    c.lineTo(cx + s * 0.3, cy + s * 0.13);
    c.stroke();
  } else if (id === 'map') {
    // 折叠地图：三折轮廓
    c.beginPath();
    c.moveTo(cx - s * 0.48, cy - s * 0.28);
    c.lineTo(cx - s * 0.16, cy - s * 0.42);
    c.lineTo(cx + s * 0.16, cy - s * 0.28);
    c.lineTo(cx + s * 0.48, cy - s * 0.42);
    c.lineTo(cx + s * 0.48, cy + s * 0.28);
    c.lineTo(cx + s * 0.16, cy + s * 0.42);
    c.lineTo(cx - s * 0.16, cy + s * 0.28);
    c.lineTo(cx - s * 0.48, cy + s * 0.42);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(cx - s * 0.16, cy - s * 0.42);
    c.lineTo(cx - s * 0.16, cy + s * 0.28);
    c.moveTo(cx + s * 0.16, cy - s * 0.28);
    c.lineTo(cx + s * 0.16, cy + s * 0.42);
    c.stroke();
  } else {
    // 公司：山墙 + 立柱
    c.beginPath();
    c.moveTo(cx - s * 0.5, cy - s * 0.2);
    c.lineTo(cx, cy - s * 0.5);
    c.lineTo(cx + s * 0.5, cy - s * 0.2);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(cx - s * 0.46, cy + s * 0.42);
    c.lineTo(cx + s * 0.46, cy + s * 0.42);
    c.moveTo(cx - s * 0.28, cy - s * 0.12);
    c.lineTo(cx - s * 0.28, cy + s * 0.3);
    c.moveTo(cx, cy - s * 0.12);
    c.lineTo(cx, cy + s * 0.3);
    c.moveTo(cx + s * 0.28, cy - s * 0.12);
    c.lineTo(cx + s * 0.28, cy + s * 0.3);
    c.stroke();
  }
  c.restore();
}

/* ========================================================================== *
 * 玩法展示辅助（只读取玩家视图 / 静态数据）
 * ========================================================================== */

function seatOf(g: GridPlayerView, playerId: string | null | undefined): number {
  if (!playerId) return 0;
  const p = g.players.find((x) => x.id === playerId);
  return p ? p.seat : 0;
}

function playerNameOf(g: GridPlayerView, playerId: string | null | undefined): string {
  if (!playerId) return '';
  const p = g.players.find((x) => x.id === playerId);
  return p ? p.nickname : '';
}

function plantDef(num: number): (typeof PLANT_BY_NUMBER)[number] | undefined {
  return PLANT_BY_NUMBER[num];
}

function isSingleRowOf(g: GridPlayerView): boolean {
  return g.step === 3 || (g.step3Pending && !g.step3CardInMarket);
}

function curMarketOf(g: GridPlayerView): number[] {
  return isSingleRowOf(g) ? g.market.slice() : g.market.slice(0, 4);
}

function futMarketOf(g: GridPlayerView): number[] {
  return isSingleRowOf(g) ? [] : g.market.slice(4);
}

function slotLimitOf(step: Step): number {
  return step === 1 ? 1 : step === 2 ? 2 : 3;
}

function variantOfView(g: GridPlayerView): (typeof PLAYER_COUNT_RULES)[number] {
  return PLAYER_COUNT_RULES[g.players.length] || PLAYER_COUNT_RULES[3];
}

function phaseLabelOf(th: GridTheme, phase: GridPhase): string {
  switch (phase) {
    case 'AUCTION':
      return th.t('phase.auction');
    case 'AUCTION_DISCARD':
      return th.t('phase.auctionDiscard');
    case 'BUY_FUEL':
      return th.t('phase.buyFuel');
    case 'DISCARD_FUEL':
      return th.t('phase.discardFuel');
    case 'BUILD':
      return th.t('phase.build');
    case 'BUREAUCRACY':
      return th.t('phase.bureaucracy');
    default:
      return th.t('phase.gameOver');
  }
}

function phaseHintOf(th: GridTheme, g: GridPlayerView): string {
  switch (g.phase) {
    case 'AUCTION':
      return g.auction
        ? th.t('top.hint.auction', { plant: g.auction.plantNumber, bid: g.auction.highestBid })
        : th.t('top.hint.nominate');
    case 'AUCTION_DISCARD':
      return th.t('top.hint.discardPlant');
    case 'DISCARD_FUEL':
      return th.t('top.hint.discardFuel');
    case 'BUY_FUEL':
      return th.t('top.hint.buyFuel');
    case 'BUILD':
      return th.t('top.hint.build');
    case 'BUREAUCRACY':
      return th.t('top.hint.power');
    default:
      return th.t('top.hint.gameOver');
  }
}

function fuelNeedTextOf(th: GridTheme, num: number): string {
  const d = plantDef(num);
  if (!d) return '';
  if (d.kind === 'eco') return th.t('fuel.free');
  if (d.kind === 'hybrid') return `${th.fuelLabel('fuel_1')}/${th.fuelLabel('fuel_2')}×${d.fuelCost}`;
  return `${th.fuelLabel(d.kind)}×${d.fuelCost}`;
}

function fuelNeedShortOf(th: GridTheme, num: number): string {
  const d = plantDef(num);
  if (!d) return '';
  if (d.kind === 'eco') return th.t('fuel.free');
  if (d.kind === 'hybrid') return `${th.fuelShort('fuel_1')}/${th.fuelShort('fuel_2')}×${d.fuelCost}`;
  return `${th.fuelShort(d.kind)}×${d.fuelCost}`;
}

function planFuelTextOf(th: GridTheme, fuel: Partial<Record<FuelId, number>>): string {
  return FUEL_ORDER.filter((f) => (fuel[f] || 0) > 0)
    .map((f) => `${th.fuelShort(f)}×${fuel[f] || 0}`)
    .join(' + ');
}

function fuelHoldTextOf(th: GridTheme, fuel: Partial<Record<FuelId, number>>): string {
  return FUEL_ORDER.filter((f) => (fuel[f] || 0) > 0)
    .map((f) => `${th.fuelShort(f)}${fuel[f] || 0}`)
    .join(' ');
}

function paymentForOf(powered: number): number {
  return PAYMENT_TABLE[Math.min(powered, 20)];
}

function totalCapacityOf(plants: number[]): number {
  return plants.reduce((s, n) => s + (plantDef(n)?.capacity || 0), 0);
}

type FuelSlot = { price: number; count: number; cheap: boolean };

/** 资源市场轨道：非铀 8 格 × 3 个；铀 12 格（1-8,10,12,14,16）× 1 个；从最贵端开始占用 */
function fuelTrackOf(fuel: FuelId, stock: number): { slots: FuelSlot[]; per: number } {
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

function buildReasonsOf(th: GridTheme, g: GridPlayerView, me: GridPlayerViewPlayer, cityId: CityId): string[] {
  const def = CITY_BY_ID[cityId];
  const houses = (g.cities[cityId] && g.cities[cityId].houses) || [];
  const reasons: string[] = [];
  if (!def) return reasons;
  if (g.regionsInPlay.indexOf(def.region) < 0) {
    reasons.push(th.t('build.reason.notInPlay'));
    return reasons;
  }
  const owned = houses.indexOf(me.id) >= 0;
  const full = houses.length >= slotLimitOf(g.step);
  if (owned) reasons.push(th.t('build.reason.owned'));
  if (full) reasons.push(th.t('build.reason.full'));
  if (!owned && !full && !g.hints.buildable[cityId]) reasons.push(th.t('build.reason.unreachable'));
  return reasons;
}

/** 两城之间直连管道的费用（无直连返回 null） */
function linkCostBetween(a: CityId, b: CityId): number | null {
  for (const l of ALL_LINKS) {
    if ((l.a === a && l.b === b) || (l.a === b && l.b === a)) return l.cost;
  }
  return null;
}

/* ========================================================================== *
 * 通用小部件（画布绘制，设计坐标）
 * ========================================================================== */

function drawFuelIcon(c: any, th: GridTheme, fuel: FuelId | string, cx: number, cy: number, size: number): void {
  const img = th.images[th.fuelIcon(fuel)];
  if (img && drawContain(c, img, cx - size / 2, cy - size / 2, size, size)) return;
  circle(c, cx, cy, size * 0.36, th.fuelColor(fuel), mixHex(th.fuelColor(fuel), 60, '#000000'), 1.2);
}

function drawCoin(c: any, th: GridTheme, cx: number, cy: number, size: number): void {
  const img = th.images[th.decorPath('coin')];
  if (img && drawContain(c, img, cx - size / 2, cy - size / 2, size, size)) return;
  circle(c, cx, cy, size * 0.42, '#E8B33C', '#A9761F', Math.max(1, size * 0.1));
}

function drawBolt(c: any, th: GridTheme, cx: number, cy: number, size: number, color: string): void {
  const img = th.images[th.decorPath('bolt')];
  if (img && drawContain(c, img, cx - size / 2, cy - size / 2, size, size)) return;
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx + size * 0.14, cy - size * 0.5);
  c.lineTo(cx - size * 0.34, cy + size * 0.08);
  c.lineTo(cx - size * 0.02, cy + size * 0.08);
  c.lineTo(cx - size * 0.14, cy + size * 0.5);
  c.lineTo(cx + size * 0.34, cy - size * 0.1);
  c.lineTo(cx + size * 0.02, cy - size * 0.1);
  c.closePath();
  c.fill();
  c.restore();
}

function drawStepCircle(c: any, k: Tok, cx: number, cy: number, r: number, kind: 'minus' | 'plus', enabled: boolean): void {
  circle(
    c,
    cx,
    cy,
    r,
    enabled ? rgba(k.S, 0.96) : rgba(k.ALT, 0.85),
    enabled ? mixHex(k.MUTED, 32, k.S) : rgba(k.MUTED, 0.22),
    1.4,
  );
  const col = enabled ? k.TEXT : k.MUTED;
  if (kind === 'plus') {
    drawIconOn(c, 'plus', cx, cy, r * 0.98, col);
  } else {
    c.save();
    c.strokeStyle = col;
    c.lineWidth = Math.max(1.6, r * 0.17);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx - r * 0.42, cy);
    c.lineTo(cx + r * 0.42, cy);
    c.stroke();
    c.restore();
  }
}

/** 小圆角按钮（车票/小操作）：圆角胶囊 + 渐变主面（和主按钮同一套语言），字号更小 */
function drawMiniBtn(
  c: any,
  k: Tok,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  variant: 'primary' | 'ghost' | 'soft',
  enabled: boolean,
  size = 10.4,
): void {
  const r = h / 2;
  body(c, size, 900);
  const txt = ellipsize(c, label, w - 8);
  if (variant === 'primary') {
    if (enabled) {
      fillRRon(c, x, y + 1.6, w, h, r, mixHex(k.PRIMARY, 56, '#000000'));
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, mixHex(k.PRIMARY, 88, '#FFFFFF'));
      g.addColorStop(0.55, k.PRIMARY);
      g.addColorStop(1, mixHex(k.PRIMARY, 90, '#000000'));
      fillRRon(c, x, y, w, h, r, g);
      c.save();
      rrPathOn(c, x + 1.6, y + 1.2, w - 3.2, h * 0.44, Math.max(0, h * 0.2));
      c.clip();
      c.fillStyle = 'rgba(255,255,255,0.26)';
      c.fillRect(x, y, w, h * 0.5);
      c.restore();
      strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8, 'rgba(255,255,255,0.55)', 1.2);
      c.fillStyle = k.ON;
    } else {
      fillRRon(c, x, y, w, h, r, mixHex(k.MUTED, 20, k.S));
      c.fillStyle = k.MUTED;
    }
  } else if (enabled) {
    const soft = variant === 'soft';
    const bg = soft ? accentSoft(k) : k.CLASSIC ? '#f8ead0' : '#FFF9EE';
    const bd = soft ? mixHex(k.ACCENT, 44, k.S) : k.CLASSIC ? '#b08245' : '#e3c49c';
    hardRR(c, x, y, w, h, r, 1.6, soft ? mixHex(k.ACCENT, 42, k.S) : k.CLASSIC ? '#8a6234' : '#d9b48a');
    fillRRon(c, x, y, w, h, r, bg);
    strokeRRon(c, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r - 0.7, bd, 1.3);
    c.fillStyle = soft ? accentDark(k) : k.TEXT;
  } else {
    fillRRon(c, x, y, w, h, r, rgba(k.ALT, 0.7));
    strokeRRon(c, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r - 0.7, mixHex(k.MUTED, 16, k.S), 1.3);
    c.fillStyle = k.MUTED;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(txt, x + w / 2, y + h / 2 + 0.4);
}

function kindSoftOf(th: GridTheme, kind: string): string {
  if (kind === 'eco') return '#E4F1DC';
  if (kind === 'hybrid') return th.fuelSoft('fuel_1');
  return th.fuelSoft(kind);
}

/** 电厂卡片（市场 / 未来市场 / 出价抽屉小卡）——整张卡面来自主题 plantCards 位图，编号/燃料/产能由代码排字 */
function drawPlantCard(
  c: any,
  th: GridTheme,
  k: Tok,
  num: number,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { dim?: boolean; selected?: boolean; mini?: boolean } = {},
): void {
  const d = plantDef(num);
  if (!d) return;
  const r = Math.max(7, Math.min(w, h) * 0.13);
  const cardImg = th.images[th.plantCard(d.kind)];
  if (cardImg) {
    c.save();
    if (opts.dim) c.globalAlpha = 0.72;
    // 投影 + 整卡面
    fillRRon(c, x, y + 2.2, w, h, r, rgba(k.TEXT, 0.16));
    c.save();
    rrPathOn(c, x, y, w, h, r);
    c.clip();
    drawCoverOn(c, cardImg, x, y, w, h);
    c.restore();
    if (opts.selected) {
      strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, Math.max(1, r - 0.9), k.PRIMARY, 2.6);
      strokeRRon(c, x + 3.8, y + 3.8, w - 7.6, h - 7.6, Math.max(1, r - 3.6), rgba(k.PRIMARY, 0.4), 1.2);
    }
    // 编号 → 卡面左上留白编号板
    body(c, Math.max(8.6, Math.min(15, h * 0.105)), 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(num), x + w * 0.165, y + h * 0.128 + 0.6);
    // 底部留白区：燃料需求（左） + 产能（右）
    const metaY = y + h * 0.876;
    const isz = Math.max(8, Math.min(15, h * 0.108));
    const fs = Math.max(7.2, Math.min(10.8, h * 0.088));
    if (d.kind === 'eco') {
      body(c, fs, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, th.kindName('eco'), w * 0.52), x + w * 0.36, metaY + 0.5);
    } else if (d.kind === 'hybrid') {
      drawFuelIcon(c, th, 'fuel_1', x + w * 0.13, metaY, isz);
      drawFuelIcon(c, th, 'fuel_2', x + w * 0.265, metaY, isz);
      body(c, fs, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(`×${d.fuelCost}`, x + w * 0.33, metaY + 0.5);
    } else {
      drawFuelIcon(c, th, d.kind, x + w * 0.135, metaY, isz);
      body(c, fs, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(`×${d.fuelCost}`, x + w * 0.21, metaY + 0.5);
    }
    body(c, fs + 0.6, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'right';
    c.fillText(String(d.capacity), x + w * 0.905, metaY + 0.5);
    const capW = c.measureText(String(d.capacity)).width;
    drawBolt(c, th, x + w * 0.905 - capW - 2.6 - isz * 0.42, metaY, isz * 0.95, accentDark(k));
    c.restore();
    return;
  }

  // —— 无位图卡面时的兜底：程序绘制卡面 ——
  const rr0 = Math.max(7, w * 0.11);
  c.save();
  if (opts.dim) c.globalAlpha = 0.74;
  fillRRon(c, x, y + 2, w, h, rr0, rgba(k.TEXT, 0.16));
  fillRRon(c, x, y, w, h, rr0, mixHex(k.S, 94, '#FFFFFF'));
  strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, Math.max(1, rr0 - 0.8), opts.selected ? k.PRIMARY : mixHex(k.MUTED, 44, k.S), opts.selected ? 2.4 : 1.5);
  const bw = Math.max(18, Math.min(26, w * 0.34));
  const bh = Math.max(14, Math.min(18, h * 0.14));
  fillRRon(c, x + 5, y + 5, bw, bh, 5, accentSoft(k));
  body(c, Math.min(11.4, bh * 0.7), 900);
  c.fillStyle = accentDark(k);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(num), x + 5 + bw / 2, y + 5 + bh / 2 + 0.4);
  const artX = x + 5;
  const artY = y + 5 + bh + 5;
  const artW = w - 10;
  const artH = Math.max(20, h - bh - 5 - 22 - 8);
  const img = th.images[th.plantArt(d.kind)];
  if (!drawContain(c, img, artX, artY, artW, artH)) {
    fillRRon(c, artX, artY, artW, artH, 6, kindSoftOf(th, d.kind));
  }
  const metaY = y + h - (opts.mini ? 13 : 16.5);
  body(c, opts.mini ? 8.8 : 10.4, 900);
  c.fillStyle = k.TEXT;
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.fillText(String(d.capacity), x + w - 5.4, metaY + 0.5);
  c.restore();
}

/** 阶段三标记卡（未来市场末尾） */
function drawStep3Card(c: any, th: GridTheme, k: Tok, x: number, y: number, w: number, h: number): void {
  const r = Math.max(7, w * 0.11);
  fillRRon(c, x, y + 2, w, h, r, rgba(k.TEXT, 0.14));
  fillRRon(c, x, y, w, h, r, mixHex(k.ALT, 88, k.S));
  strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, Math.max(1, r - 0.8), mixHex(k.ACCENT, 45, k.S), 1.5);
  const img = th.images[th.step3CardPath()];
  if (!drawContain(c, img, x + 4, y + 4, w - 8, h - 22)) {
    body(c, 12, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('III', x + w / 2, y + h / 2 - 7);
  }
  body(c, 8.2, 800);
  c.fillStyle = k.MUTED;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ellipsize(c, th.t('plants.step3Card'), w - 6), x + w / 2, y + h - 10);
}

/** 电厂列表行（我的电厂 / 对手详情 / 发电抽屉通用） */
function drawPlantRow(
  c: any,
  th: GridTheme,
  k: Tok,
  num: number,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    active?: boolean;
    right?: string;
    rightColor?: string;
    coinRight?: number;
    owned?: boolean;
    sub?: string;
    dim?: boolean;
    rightSmall?: boolean;
  } = {},
): void {
  const d = plantDef(num);
  if (!d) return;
  const r = Math.min(14, h * 0.34);
  c.save();
  if (opts.dim) c.globalAlpha = 0.62;
  if (opts.active) {
    fillRRon(c, x, y, w, h, r, accentSoft(k));
    strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, Math.max(1, r - 0.8), mixHex(k.ACCENT, 52, k.S), 1.7);
  } else {
    fillRRon(c, x, y, w, h, r, k.CLASSIC ? rgba(k.S, 0.94) : '#FFFBF5');
    strokeRRon(
      c,
      x + 0.7,
      y + 0.7,
      w - 1.4,
      h - 1.4,
      Math.max(1, r - 0.7),
      k.CLASSIC ? mixHex(k.MUTED, 26, k.S) : mixHex(k.PRIMARY, 16, k.S),
      k.CLASSIC ? 1.4 : 1.2,
    );
  }
  // 插画缩略（圆角方框 + 类型色描边）
  const boxSz = Math.min(h - 8, 44);
  const bx = x + 6;
  const by = y + (h - boxSz) / 2;
  const tintFuel = d.kind === 'eco' ? 'fuel_2' : d.kind === 'hybrid' ? 'fuel_1' : d.kind;
  fillRRon(c, bx, by, boxSz, boxSz, 11, kindSoftOf(th, d.kind));
  strokeRRon(c, bx + 0.7, by + 0.7, boxSz - 1.4, boxSz - 1.4, 10.3, mixHex(th.fuelColor(tintFuel), 42, k.S), 1.4);
  const img = th.images[th.plantArt(d.kind)];
  if (img) {
    c.save();
    rrPathOn(c, bx + 2, by + 2, boxSz - 4, boxSz - 4, 9);
    c.clip();
    drawCoverOn(c, img, bx + 2, by + 2, boxSz - 4, boxSz - 4);
    c.restore();
  }
  // 文案
  const tx = bx + boxSz + 9;
  let rightLimit = x + w - 9;
  if (opts.coinRight !== undefined) {
    const rTxt = String(opts.coinRight);
    body(c, 12.6, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillText(rTxt, rightLimit, y + h / 2 + 0.4);
    const rW = c.measureText(rTxt).width;
    drawCoin(c, th, rightLimit - rW - 10, y + h / 2, 15);
    rightLimit -= rW + 27;
  }
  if (opts.right) {
    const rTxt = opts.right;
    body(c, opts.rightSmall ? 9.2 : 10.2, opts.rightSmall ? 800 : 900);
    const rW = Math.min(opts.rightSmall ? 96 : 120, c.measureText(rTxt).width);
    c.fillStyle = opts.rightColor || k.TEXT;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, rTxt, rW), rightLimit, y + h / 2 + 0.4);
    rightLimit -= rW + 8;
  }
  const infoW = Math.max(30, rightLimit - tx);
  body(c, 12, 900);
  c.fillStyle = k.TEXT;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(ellipsize(c, th.plantName(num), infoW), tx, y + h / 2 - 6.5);
  body(c, 9.4, 700);
  c.fillStyle = k.MUTED;
  const subTxt =
    opts.sub || `${th.t('plants.capacityUnit', { n: d.capacity })} · ${th.t('plants.storageCap', { n: d.storage })}`;
  c.fillText(ellipsize(c, subTxt, infoW), tx, y + h / 2 + 7.5);
  void opts.owned;
  c.restore();
}

/** 玩家燃料储存上限三条（煤+油 / 垃圾 / 铀）：返回占用高度 */
function drawStorageBars(
  c: any,
  th: GridTheme,
  k: Tok,
  x: number,
  y: number,
  w: number,
  storage: GridPlayerStorage,
  fuel: Record<FuelId, number>,
): number {
  const rows: Array<{ label: string; used: number; cap: number; color: string }> = [
    {
      label: th.t('fuel.capCoalOil'),
      used: (fuel.fuel_1 || 0) + (fuel.fuel_2 || 0),
      cap: storage.coalOilCap,
      color: th.fuelColor('fuel_1'),
    },
    { label: th.t('fuel.capGarbage'), used: fuel.fuel_3 || 0, cap: storage.garbageCap, color: th.fuelColor('fuel_3') },
    { label: th.t('fuel.capUranium'), used: fuel.fuel_4 || 0, cap: storage.uraniumCap, color: th.fuelColor('fuel_4') },
  ];
  const rowH = 18;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const cy = y + i * rowH + rowH / 2;
    body(c, 9.4, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(r.label, x, cy + 0.3);
    const tx = x + 52;
    const tw = Math.max(30, w - 52 - 50);
    fillRRon(c, tx, cy - 4.5, tw, 9, 4.5, rgba(k.MUTED, 0.18));
    const over = r.used > r.cap;
    const pct = r.cap > 0 ? Math.min(1, r.used / r.cap) : r.used > 0 ? 1 : 0;
    if (pct > 0) fillRRon(c, tx, cy - 4.5, Math.max(5, tw * pct), 9, 4.5, over ? k.DANGER : r.color);
    body(c, 9.4, 900);
    c.fillStyle = over ? k.DANGER : k.TEXT;
    c.textAlign = 'right';
    c.fillText(`${r.used}/${r.cap}`, x + w, cy + 0.4);
  }
  return rows.length * rowH;
}

/** 地图上的“管道段”行：A城 ──(费用)── B城（城市抽屉展示最短连接逐段长度用） */
function drawPathLeg(c: any, k: Tok, aName: string, bName: string, cost: number, x: number, y: number, w: number): void {
  const half = w * 0.35;
  const cy = y + 12;
  body(c, 10.4, 800);
  c.textBaseline = 'middle';
  c.fillStyle = k.TEXT;
  c.textAlign = 'right';
  c.fillText(ellipsize(c, aName, half - 4), x + half, cy + 0.4);
  c.textAlign = 'left';
  c.fillText(ellipsize(c, bName, half - 4), x + w - half, cy + 0.4);
  const lx0 = x + half + 5;
  const lx1 = x + w - half - 5;
  if (lx1 - lx0 > 16) {
    c.save();
    c.strokeStyle = mixHex(k.ACCENT, 62, k.S);
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(lx0, cy);
    c.lineTo(lx1, cy);
    c.stroke();
    c.restore();
  }
  const mid = (lx0 + lx1) / 2;
  body(c, 9.8, 900);
  const pw = Math.max(28, c.measureText(String(cost)).width + 16);
  const ph = 16;
  fillRRon(c, mid - pw / 2, cy - ph / 2, pw, ph, 8, k.S);
  strokeRRon(c, mid - pw / 2 + 0.7, cy - ph / 2 + 0.7, pw - 1.4, ph - 1.4, 7.3, mixHex(k.ACCENT, 62, k.S), 1.4);
  c.fillStyle = accentDark(k);
  c.textAlign = 'center';
  c.fillText(String(cost), mid, cy + 0.5);
}

/* ========================================================================== *
 * 渲染器工厂
 * ========================================================================== */

type DebugHit = { id: string; x: number; y: number; w: number; h: number };
type TapZone = { id: string; x: number; y: number; w: number; h: number; fn: () => void };

export function createGridRenderer(host: GameMountHost): GameRendererInstance {
  const images: Record<string, any> = {};
  let gtheme = new GridTheme(host.getThemeId());
  gtheme.images = images;
  let loadToken = 0;
  let readyPromise: Promise<void> = Promise.resolve();
  let disposed = false;

  const profile = host.getProfile();
  const selfName = (profile.nickname || '').trim() || gtheme.t('game.you');
  const selfAvatarId = /^[a-z]+$/.test(profile.avatar || '') ? profile.avatar : '';
  /** room = 单机准备页；game = 对局中；online-room = 云房间等候页 */
  let mode: 'room' | 'game' | 'online-room' = 'room';

  const roomBotPool = (): string[] => {
    const names = gtheme.botNames.filter(Boolean).slice(0, 3);
    return names.length ? names : ['铁塔', '铜线', '小铆'];
  };
  const META_OPTS = (((gridCorePlugin as any).meta || {}).configOptions || {}) as {
    turnTimeoutSeconds?: number[];
    regionSelection?: { optionKey?: string; modeKey?: string; items?: string[]; countByPlayers?: Record<string, number> };
  };
  const TIMEOUT_OPTIONS: number[] = Array.isArray(META_OPTS.turnTimeoutSeconds) && META_OPTS.turnTimeoutSeconds.length ? META_OPTS.turnTimeoutSeconds.slice() : [60, 120, 180, 300];
  const REGION_ITEMS: string[] = (() => {
    const items = META_OPTS.regionSelection && META_OPTS.regionSelection.items;
    return Array.isArray(items) && items.length ? items.slice() : REGION_IDS.slice();
  })();
  const REGION_COUNT_BY_PLAYERS: Record<number, number> = (() => {
    const raw = META_OPTS.regionSelection && META_OPTS.regionSelection.countByPlayers;
    const out: Record<number, number> = {
      2: PLAYER_COUNT_RULES[2].regionsInPlay,
      3: PLAYER_COUNT_RULES[3].regionsInPlay,
      4: PLAYER_COUNT_RULES[4].regionsInPlay,
    };
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        const n = Number(k);
        const v = Number(raw[k]);
        if ((n === 2 || n === 3 || n === 4) && v > 0) out[n] = v;
      }
    }
    return out;
  })();
  let roomBots: string[] = roomBotPool();
  let roomTimeout = 120;
  let roomRegionMode: 'auto' | 'manual' = 'auto';
  let roomRegions: RegionId[] = [];
  let roomScroll = 0;
  let roomScrollMax = 0;
  let session: GridSessionLike = createGridSession({
    selfName,
    botNames: roomBots.slice(),
    playerCount: roomBots.length + 1,
    config: { turnTimeoutSeconds: 120, regionsMode: 'auto', regions: [] },
  });

  /* ---------- 联机状态 ---------- */
  const launchCtx: GameLaunchContext = (() => {
    try {
      const c = host.getLaunchContext ? host.getLaunchContext() : null;
      return c && c.mode === 'online' && c.code && c.room ? c : { mode: 'solo' as const };
    } catch (e) {
      return { mode: 'solo' as const };
    }
  })();
  const onlineCall: ((action: string, payload?: any, timeoutMs?: number) => Promise<any | null>) | null =
    launchCtx.mode === 'online' && host.callCloud
      ? (action, payload, timeoutMs) => {
          try {
            return host.callCloud!(action, payload || {}, timeoutMs || 6000);
          } catch (e) {
            return Promise.resolve(null);
          }
        }
      : null;
  let onlineCode = launchCtx.mode === 'online' ? launchCtx.code : '';
  let onlineRoom: any = launchCtx.mode === 'online' ? launchCtx.room : null;
  let onlineSession: OnlineGridSession | null = null;
  let onlinePollTimer: any = 0;
  let onlineSyncing = false;
  let onlineBusy = false;
  let onlineLeaveOpen = false;
  let onlineNetWarned = false;
  let onlineExpireSyncAt = 0;
  let onlineChatSeen = -1;

  /* ---------- 交互状态 ---------- */
  let tab: TabId = 'plants';
  let overlay: OverlayState | null = null;
  let nomPlant: number | null = null;
  let bidValue = 0;
  let discardPick: number | null = null;
  let fuelRet: Partial<Record<FuelId, number>> = {};
  let fuelBuy: { fuel: FuelId; count: number } | null = null;
  let powerPick: number[] = [];
  let selectedCity: CityId | null = null;
  let banner: { text: string; until: number } | null = null;
  let bannerTimer: any = 0;
  let lastEventSeq = -1;
  let lastDecisionKey = '';
  let lastActiveId = '';
  let lastVersion = -1;
  let toast: { msg: string; until: number } | null = null;
  let toastTimer: any = 0;
  let aiTimer: any = 0;
  let aiRetries = 0;
  let lastFrame: { s: number; ox: number; oy: number } = { s: 1, ox: 0, oy: 0 };
  let debugHits: DebugHit[] = [];
  let tapZones: TapZone[] = [];
  let logScroll = 0;
  let logMaxScroll = 0;
  let logDrag: { y: number; scroll: number } | null = null;
  let logCache: { version: number; seq: number; themeId: string; maxW: number; rows: Array<{ seq: number; lines: string[] }>; totalH: number } | null = null;
  let tabScroll: Record<TabId, number> = { plants: 0, fuel: 0, map: 0, company: 0 };
  let contentMaxScroll = 0;
  let contentRect: Rect | null = null;
  let mapRect: Rect | null = null;
  let tabScrollDrag: { y: number; scroll: number } | null = null;

  /* ---------- 地图平移缩放 ---------- */
  let zoom = ZOOM_DEFAULT;
  let mapPan = { x: 0, y: 0 };
  let mapCentered = false;
  let mapDrag: { sx: number; sy: number; panX: number; panY: number } | null = null;
  let mapInfo: { tx: number; ty: number; scale: number; rect: Rect } | null = null;

  /* ---------- 局内聊天 + 弹幕 ---------- */
  type ChatMsg = { id: number; pid: string; name: string; text: string; self: boolean };
  type Danmaku = { id: number; name: string; text: string; self: boolean; t0: number; lane: number; dur: number };
  let chatLog: ChatMsg[] = [];
  let chatOpen = false;
  let chatDraft = '';
  let chatKbOpen = false;
  let chatSeq = 0;
  let botChatCount = 0;
  let chatCooldownUntil = 0;
  let danmaku: Danmaku[] = [];
  let danmakuTimer: any = 0;
  let danmakuLane = -1;

  /* ---------- 回合计时 + 超时 AI 托管 ---------- */
  let autoPilot = false;
  let myTurnActive = false;
  let turnDeadline = 0;
  let clockTimer: any = 0;
  let lastClockSec = -1;
  let lastAutoFrame = -1;
  const AUTO_BLOCK_PREFIXES = ['tab:', 'sheet:', 'act:', 'zone:', 'city:', 'zoom:', 'room:', 'online:'];

  function ensureImages(): Promise<void> {
    const paths = gtheme.allAssetPaths().filter((p) => p && !images[p]);
    if (selfAvatarId) {
      const av = `images/avatars/${selfAvatarId}.png`;
      if (!images[av]) paths.push(av);
    }
    if (onlineRoom && Array.isArray(onlineRoom.members)) {
      for (const m of onlineRoom.members) {
        if (m && m.avatar && /^[a-z]+$/.test(m.avatar)) {
          const av = `images/avatars/${m.avatar}.png`;
          if (!images[av] && paths.indexOf(av) < 0) paths.push(av);
        }
      }
    }
    if (!paths.length) return Promise.resolve();
    const token = ++loadToken;
    return new Promise<void>((resolve) => {
      let left = paths.length;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const watchdog = setTimeout(finish, 2200);
      for (const src of paths) {
        let img: any = null;
        try {
          img = host.createImage();
        } catch (e) {
          img = null;
        }
        let settled = false;
        const settle = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (ok && img) images[src] = img;
          left -= 1;
          if (left <= 0) {
            clearTimeout(watchdog);
            finish();
          }
        };
        if (!img) {
          settle(false);
          continue;
        }
        img.onload = () => settle(true);
        img.onerror = () => settle(false);
        img.src = src;
      }
    }).then(() => {
      if (token === loadToken) host.requestRender();
    });
  }

  function clearToastTimer(): void {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = 0;
    }
  }

  function showToast(msg: string): void {
    toast = { msg, until: Date.now() + 2000 };
    clearToastTimer();
    toastTimer = setTimeout(() => {
      toastTimer = 0;
      toast = null;
      if (!disposed) host.requestRender();
    }, 2000);
    host.requestRender();
  }

  function clearBannerTimer(): void {
    if (bannerTimer) {
      clearTimeout(bannerTimer);
      bannerTimer = 0;
    }
  }

  function setBanner(text: string): void {
    if (!text) return;
    banner = { text, until: Date.now() + 3500 };
    clearBannerTimer();
    bannerTimer = setTimeout(() => {
      bannerTimer = 0;
      banner = null;
      if (!disposed) host.requestRender();
    }, 3500);
  }

  /* ---------- 回合计时 + 超时 AI 托管 ---------- */

  function selfSecondsLeft(): number {
    const total = session.config.turnTimeoutSeconds || 120;
    if (!myTurnActive) return total;
    if (onlineSession) return Math.max(0, Math.ceil((onlineSession.turnDeadlineLocal() - Date.now()) / 1000));
    return Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
  }

  function ensureTurnClock(): void {
    if (mode !== 'game' || session.ended || autoPilot || !session.view || !Array.isArray(session.view.players)) {
      myTurnActive = false;
      return;
    }
    if (onlineSession) {
      if (session.isSelfTurn()) {
        if (!myTurnActive) {
          myTurnActive = true;
          lastClockSec = -1;
          armClock();
        }
      } else {
        myTurnActive = false;
      }
      return;
    }
    if (session.isSelfTurn()) {
      if (!myTurnActive) {
        myTurnActive = true;
        turnDeadline = Date.now() + (session.config.turnTimeoutSeconds || 120) * 1000;
        lastClockSec = -1;
        armClock();
      }
    } else {
      myTurnActive = false;
    }
  }

  function armClock(): void {
    if (clockTimer || disposed) return;
    clockTimer = setTimeout(clockTick, 200);
  }

  function clockTick(): void {
    clockTimer = 0;
    if (disposed || mode !== 'game' || session.ended) {
      myTurnActive = false;
      return;
    }
    ensureTurnClock();
    const now = Date.now();
    if (onlineSession) {
      if (!myTurnActive) return;
      const left = onlineSession.turnDeadlineLocal() - now;
      if (left <= 0) {
        if (!onlineExpireSyncAt || now - onlineExpireSyncAt > 1500) {
          onlineExpireSyncAt = now;
          onlineSync();
        }
      }
      const sec = Math.max(0, Math.ceil(left / 1000));
      if (sec !== lastClockSec) {
        lastClockSec = sec;
        host.requestRender();
      }
      armClock();
      return;
    }
    if (autoPilot) {
      const fr = Math.floor(now / 380);
      if (fr !== lastAutoFrame) {
        lastAutoFrame = fr;
        host.requestRender();
      }
      kickAi();
      armClock();
      return;
    }
    if (myTurnActive) {
      if (now >= turnDeadline) {
        enterAutoPilot();
        armClock();
        return;
      }
      const sec = Math.max(0, Math.ceil((turnDeadline - now) / 1000));
      if (sec !== lastClockSec) {
        lastClockSec = sec;
        host.requestRender();
      }
      armClock();
    }
  }

  function enterAutoPilot(): void {
    if (autoPilot || onlineSession || mode !== 'game' || session.ended) return;
    autoPilot = true;
    myTurnActive = false;
    closeChatInput();
    overlay = null;
    logDrag = null;
    tabScrollDrag = null;
    mapDrag = null;
    chatOpen = false;
    chatDraft = '';
    showToast(gtheme.t('game.auto.started'));
    kickAi();
    armClock();
    host.requestRender();
  }

  function resumeControl(): void {
    if (!autoPilot) return;
    autoPilot = false;
    myTurnActive = false;
    lastClockSec = -1;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = 0;
    }
    showToast(gtheme.t('game.auto.resumed'));
    ensureTurnClock();
    armClock();
    kickAi();
    host.requestRender();
  }

  /* ---------- 开局准备页（人数 / 区域自选） ---------- */

  function regionCountFor(players: number): number {
    const n = Math.max(2, Math.min(4, players));
    return REGION_COUNT_BY_PLAYERS[n] || PLAYER_COUNT_RULES[n as 2 | 3 | 4].regionsInPlay;
  }

  function sortRegions(list: RegionId[]): RegionId[] {
    return list.slice().sort((a, b) => REGION_IDS.indexOf(a) - REGION_IDS.indexOf(b));
  }

  function dedupeRegions(list: string[]): RegionId[] {
    const out: RegionId[] = [];
    for (const r of list) {
      if (REGION_ITEMS.indexOf(r) >= 0 && out.indexOf(r as RegionId) < 0) out.push(r as RegionId);
    }
    return out;
  }

  /** 从 region_1 起沿相邻关系 BFS 扩出 need 个相连区域（自选模式的默认预填） */
  function pickConnectedDefault(need: number): RegionId[] {
    const start = (REGION_ITEMS[0] || REGION_IDS[0]) as RegionId;
    const out: RegionId[] = [];
    const seen: Record<string, boolean> = {};
    const queue: RegionId[] = [start];
    seen[start] = true;
    while (queue.length && out.length < need) {
      const cur = queue.shift() as RegionId;
      out.push(cur);
      const adj = REGION_ADJACENCY[cur] || [];
      for (const nb of adj) {
        if (!seen[nb]) {
          seen[nb] = true;
          queue.push(nb);
        }
      }
    }
    for (const r of REGION_ITEMS) {
      if (out.length >= need) break;
      if (out.indexOf(r as RegionId) < 0) out.push(r as RegionId);
    }
    return sortRegions(out.slice(0, need));
  }

  function regionSelStatus(picked: RegionId[], need: number): 'ok' | 'unconnected' | 'short' {
    const uniq = dedupeRegions(picked);
    if (uniq.length < need) return 'short';
    if (uniq.length > need) return 'unconnected';
    try {
      return isValidRegionSelection(uniq, need) ? 'ok' : 'unconnected';
    } catch (e) {
      return 'unconnected';
    }
  }

  function roomPlayerCount(): number {
    return roomBots.length + 1;
  }

  function setRoomPlayers(count: number): void {
    const want = Math.max(2, Math.min(4, count));
    const botsNeeded = want - 1;
    const pool = roomBotPool();
    const next: string[] = [];
    for (let i = 0; i < botsNeeded; i++) next.push(pool[i % pool.length] || `机器人 ${i + 1}`);
    roomBots = next;
    if (roomRegionMode === 'manual') roomRegions = pickConnectedDefault(regionCountFor(want));
    host.requestRender();
  }

  function addRoomBot(): void {
    if (roomBots.length >= 3) return;
    const pool = roomBotPool();
    const next = pool.find((n) => roomBots.indexOf(n) < 0) || `机器人 ${roomBots.length + 1}`;
    roomBots = roomBots.concat(next);
    if (roomRegionMode === 'manual') roomRegions = pickConnectedDefault(regionCountFor(roomPlayerCount()));
    host.requestRender();
  }

  function removeRoomBot(index: number): void {
    if (index < 0 || index >= roomBots.length) return;
    roomBots = roomBots.filter((_, i) => i !== index);
    if (roomRegionMode === 'manual') roomRegions = pickConnectedDefault(regionCountFor(roomPlayerCount()));
    host.requestRender();
  }

  function setRoomRegionMode(m: 'auto' | 'manual'): void {
    roomRegionMode = m;
    if (m === 'manual' && !roomRegions.length) roomRegions = pickConnectedDefault(regionCountFor(roomPlayerCount()));
    host.requestRender();
  }

  function toggleRoomRegion(r: RegionId): void {
    const need = regionCountFor(roomPlayerCount());
    if (roomRegions.indexOf(r) >= 0) {
      roomRegions = sortRegions(roomRegions.filter((x) => x !== r));
    } else if (roomRegions.length < need) {
      roomRegions = sortRegions(roomRegions.concat(r));
    }
    host.requestRender();
  }

  function doInvite(): void {
    const title = gtheme.t('game.room.shareTitle');
    let res: 'share' | 'copied' | 'none' = 'none';
    try {
      if (host.shareInvite) {
        const r = host.shareInvite({ title, query: `game=grid_core&theme=${gtheme.themeId}` });
        if (r === 'share' || r === 'copied') res = r;
      }
    } catch (e) {
      res = 'none';
    }
    showToast(gtheme.t(res === 'share' ? 'game.room.inviteToast' : res === 'copied' ? 'game.room.inviteCopied' : 'game.room.inviteSolo'));
  }

  function startRoomGame(): void {
    if (roomBots.length < 1) {
      showToast(gtheme.t('game.room.needMore'));
      return;
    }
    const need = regionCountFor(roomPlayerCount());
    const picked = sortRegions(dedupeRegions(roomRegions));
    if (roomRegionMode === 'manual' && regionSelStatus(picked, need) !== 'ok') {
      showToast(gtheme.t('room.regionInvalid'));
      return;
    }
    session = createGridSession({
      selfName,
      botNames: roomBots.slice(),
      playerCount: roomBots.length + 1,
      config: {
        turnTimeoutSeconds: roomTimeout as GridConfig['turnTimeoutSeconds'],
        regionsMode: roomRegionMode,
        regions: roomRegionMode === 'manual' ? picked : [],
      },
    });
    mode = 'game';
    lastVersion = -1;
    lastDecisionKey = '';
    lastActiveId = '';
    lastEventSeq = 0;
    zoom = ZOOM_DEFAULT;
    mapPan = { x: 0, y: 0 };
    mapCentered = false;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  /* ---------- 局内聊天 + 弹幕 ---------- */

  function resetChat(): void {
    chatLog = [];
    chatOpen = false;
    chatDraft = '';
    chatKbOpen = false;
    chatSeq = 0;
    botChatCount = 0;
    chatCooldownUntil = 0;
    danmaku = [];
    danmakuLane = -1;
    if (danmakuTimer) {
      clearTimeout(danmakuTimer);
      danmakuTimer = 0;
    }
  }

  function ensureDanmakuTimer(): void {
    if (danmakuTimer || disposed) return;
    const step = (): void => {
      danmakuTimer = 0;
      if (disposed) return;
      const now = Date.now();
      danmaku = danmaku.filter((m) => now < m.t0 + m.dur);
      host.requestRender();
      if (danmaku.length) danmakuTimer = setTimeout(step, 33);
    };
    danmakuTimer = setTimeout(step, 33);
  }

  function pushChat(pid: string, name: string, text: string, self: boolean): void {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
    if (!clean) return;
    chatSeq += 1;
    chatLog.push({ id: chatSeq, pid, name, text: clean, self });
    if (chatLog.length > CHAT_LOG_MAX) chatLog = chatLog.slice(chatLog.length - CHAT_LOG_MAX);
    danmakuLane = (danmakuLane + 1) % 6;
    danmaku.push({ id: chatSeq, name, text: clean, self, t0: Date.now(), lane: danmakuLane, dur: CHAT_DANMAKU_LIFE + clean.length * 90 });
    ensureDanmakuTimer();
    host.requestRender();
  }

  function sendChat(raw?: string): void {
    if (mode !== 'game') return;
    const text = String(raw != null ? raw : chatDraft).replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
    if (!text) return;
    chatDraft = '';
    closeChatInput();
    if (onlineSession && onlineCall) {
      Promise.resolve(onlineCall('chat', { code: onlineCode, text }, 6000))
        .then((res: any) => {
          if (disposed) return;
          if (res && res.ok && res.room) {
            onlineApplyRoom(res.room);
            return;
          }
          if (res && res.ok === false) showToast(onlineErrText(String(res.error || 'NETWORK')));
        })
        .catch(() => undefined);
      return;
    }
    pushChat(session.selfId, selfName, text, true);
  }

  function maybeBotChat(): void {
    if (mode !== 'game' || session.ended || onlineSession) return;
    const cur = session.currentPlayer();
    if (!cur || cur.id === session.selfId) return;
    const lines = gtheme.botChatLines;
    if (!lines.length) return;
    const now = Date.now();
    const first = botChatCount === 0;
    if (!first) {
      if (now < chatCooldownUntil) return;
      if (session.seq % 11 !== 0) return;
    }
    const idx = first ? 0 : botChatCount % lines.length;
    botChatCount += 1;
    chatCooldownUntil = now + 4500;
    pushChat(cur.id, cur.nickname, lines[idx], false);
  }

  function openChatInput(): void {
    chatOpen = true;
    chatKbOpen = true;
    try {
      if (host.showKeyboard) {
        host.showKeyboard({ defaultValue: chatDraft, maxLength: CHAT_MAX, multiple: false, confirmHold: true, confirmType: 'send' });
      }
    } catch (e) {
      chatKbOpen = false;
    }
    host.requestRender();
  }

  function closeChatInput(): void {
    if (!chatKbOpen) return;
    chatKbOpen = false;
    try {
      if (host.hideKeyboard) host.hideKeyboard();
    } catch (e) {
      // 忽略
    }
  }

  function closeChatPanel(): void {
    closeChatInput();
    chatOpen = false;
    host.requestRender();
  }

  function toggleChat(): void {
    if (chatOpen) {
      closeChatPanel();
      return;
    }
    chatOpen = true;
    host.requestRender();
  }

  function onKeyboardInput(value: string): void {
    if (!chatOpen) return;
    chatDraft = String(value == null ? '' : value).slice(0, CHAT_MAX);
    host.requestRender();
  }

  function onKeyboardConfirm(value: string): void {
    if (!chatOpen) return;
    const v = String(value == null ? '' : value);
    chatKbOpen = false;
    sendChat(v.trim() ? v : chatDraft);
    try {
      if (host.hideKeyboard) host.hideKeyboard();
    } catch (e) {
      // 忽略
    }
    host.requestRender();
  }

  function onKeyboardComplete(): void {
    chatKbOpen = false;
    if (chatOpen || mode === 'game') host.requestRender();
  }

  /* ---------- 视图同步 / 自动页签与抽屉 ---------- */

  function decisionKeyOf(g: GridPlayerView): string {
    const a = g.auction;
    const p = g.pendingDiscardPlant;
    return [
      g.round,
      g.step,
      g.phase,
      g.activePlayerId || '-',
      a ? `${a.plantNumber}:${a.highestBid}:${a.currentBidder || '-'}` : '-',
      p ? p.newPlantNumber : '-',
      g.phase2.bought.join(','),
      g.phase2.optedOut.join(','),
    ].join('|');
  }

  function defaultTabFor(g: GridPlayerView): TabId {
    switch (g.phase) {
      case 'AUCTION':
      case 'AUCTION_DISCARD':
        return 'plants';
      case 'BUY_FUEL':
      case 'DISCARD_FUEL':
        return 'fuel';
      case 'BUILD':
        return 'map';
      default:
        return 'company';
    }
  }

  function autoSheetFor(g: GridPlayerView, selfId: string): DecisionSheet | null {
    if (g.phase === 'GAME_OVER') return null;
    if (g.activePlayerId !== selfId) return null;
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

  function maxEventSeq(): number {
    let m = 0;
    for (const env of session.events || []) {
      if (env && typeof env.seq === 'number' && env.seq > m) m = env.seq;
    }
    return m;
  }

  function checkBanner(): void {
    const evs = session.events || [];
    let maxSeq = lastEventSeq;
    let hit: string | null = null;
    for (const env of evs) {
      if (!env || typeof env.seq !== 'number' || env.seq <= lastEventSeq) continue;
      if (env.seq > maxSeq) maxSeq = env.seq;
      const e: any = env.event;
      if (!e || !e.type) continue;
      if (e.type === 'STEP_CHANGED' && e.step === 2) hit = gtheme.t('step2Banner');
      else if ((e.type === 'STEP_CHANGED' && e.step === 3) || e.type === 'STEP3_CARD_DRAWN') hit = gtheme.t('step3Banner');
      else if (e.type === 'PLANT_REMOVED' && e.reason === 'no_purchase') hit = gtheme.t('banner.noPurchase');
      else if (e.type === 'GAME_OVER') hit = gtheme.t('final.triggered');
      else if (e.type === 'PLANT_WON' && e.actorId === session.selfId) hit = gtheme.t('auction.youWon');
    }
    lastEventSeq = maxSeq;
    if (hit) setBanner(hit);
  }

  function resetTransient(): void {
    logDrag = null;
    tabScrollDrag = null;
    mapDrag = null;
  }

  function syncView(): void {
    ensureTurnClock();
    if (session.stateVersion === lastVersion) return;
    lastVersion = session.stateVersion;
    checkBanner();
    logCache = null;
    logDrag = null;
    // 状态版本变化：清掉未提交的临时选择（保留当前抽屉种类）
    fuelRet = {};
    discardPick = null;
    fuelBuy = null;
    const v = session.view;
    if (!v || !Array.isArray(v.players)) return;
    const dkey = decisionKeyOf(v);
    if (dkey !== lastDecisionKey) {
      lastDecisionKey = dkey;
      const autoK = autoSheetFor(v, session.selfId);
      const iAmActive = v.activePlayerId === session.selfId;
      const ownDecision = iAmActive || lastActiveId === session.selfId;
      const manualKeep =
        !autoK && !!overlay && ['rules', 'log', 'opponent', 'exit', 'city'].indexOf(overlay.kind) >= 0;
      if (autoK) {
        // 轮到自己需要决策：弹出对应决策抽屉并回到默认页签
        overlay = { kind: autoK };
        tab = defaultTabFor(v);
        nomPlant = null;
        discardPick = null;
        fuelRet = {};
        fuelBuy = null;
        powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
        selectedCity = null;
        tabScroll = { plants: 0, fuel: 0, map: 0, company: 0 };
        mapCentered = false;
      } else if (manualKeep) {
        // 玩家手动打开的记录/规则/对手/离开/城市抽屉：状态推进时不打断
        if (overlay && overlay.kind !== 'city') selectedCity = null;
        powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
      } else if (ownDecision) {
        // 自己刚完成操作 → 轮到别人 / 进入自己的无抽屉阶段：回到该阶段默认页签
        overlay = null;
        tab = defaultTabFor(v);
        nomPlant = null;
        discardPick = null;
        fuelRet = {};
        fuelBuy = null;
        powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
        selectedCity = null;
        tabScroll = { plants: 0, fuel: 0, map: 0, company: 0 };
        mapCentered = false;
      } else {
        // 其他玩家行动：关闭决策类抽屉，但保留我正在浏览的页签与滚动位置
        if (overlay && (overlay.kind === 'nominate' || overlay.kind === 'bid' || overlay.kind === 'discardPlant' || overlay.kind === 'discardFuel' || overlay.kind === 'power')) {
          overlay = null;
        }
        nomPlant = null;
        discardPick = null;
        fuelRet = {};
        fuelBuy = null;
        powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
      }
    } else {
      // 同一决策内版本变化（如对手行动）：自动抽屉继续跟随
      if (overlay && (overlay.kind === 'nominate' || overlay.kind === 'bid' || overlay.kind === 'discardPlant' || overlay.kind === 'discardFuel' || overlay.kind === 'power')) {
        overlay = null;
      }
      if (!overlay) {
        const autoK = autoSheetFor(v, session.selfId);
        if (autoK) overlay = { kind: autoK };
      }
      // 发电选择按当前合法方案修正
      if (v.phase === 'BUREAUCRACY') {
        const legal = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
        powerPick = powerPick.filter((n) => legal.indexOf(n) >= 0);
      }
      // 弃置燃料退回值修正
      const me = v.players.find((p) => p.id === session.selfId);
      if (me) {
        const next: Partial<Record<FuelId, number>> = {};
        for (const f of FUEL_ORDER) {
          const held = me.fuel[f] || 0;
          const cur = Math.min(held, Math.max(0, fuelRet[f] || 0));
          if (cur > 0) next[f] = cur;
        }
        fuelRet = next;
      }
      const fb = fuelBuy as { fuel: FuelId; count: number } | null;
      if (fb) {
        const opts = (v.hints.fuelBuyCost[fb.fuel] || []).length;
        if (opts <= 0) fuelBuy = null;
        else if (fb.count > opts) fuelBuy = { fuel: fb.fuel, count: opts };
      }
    }
    lastActiveId = v.activePlayerId || '';
  }

  function resetAllUi(): void {
    resetTransient();
    overlay = null;
    nomPlant = null;
    bidValue = 0;
    discardPick = null;
    fuelRet = {};
    fuelBuy = null;
    powerPick = [];
    selectedCity = null;
    tabScroll = { plants: 0, fuel: 0, map: 0, company: 0 };
    logScroll = 0;
    logMaxScroll = 0;
    roomScroll = 0;
    mapDrag = null;
    autoPilot = false;
    myTurnActive = false;
    turnDeadline = 0;
    lastClockSec = -1;
    clearToastTimer();
    toast = null;
    clearBannerTimer();
    banner = null;
  }

  const aiDelay = (): number => (DEBUG ? 140 : 620);

  function aiActing(): boolean {
    if (onlineSession) return false;
    if (mode !== 'game' || session.ended) return false;
    if (session.isBotTurn()) return true;
    return autoPilot && session.isSelfTurn();
  }

  function kickAi(): void {
    if (disposed) return;
    if (!aiActing()) {
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = 0;
      }
      return;
    }
    if (aiTimer) return;
    aiTimer = setTimeout(aiTick, aiDelay());
  }

  function aiTick(): void {
    aiTimer = 0;
    if (disposed) return;
    if (!aiActing()) {
      host.requestRender();
      return;
    }
    aiRetries = 0;
    const forSelf = !session.isBotTurn();
    if (!forSelf) maybeBotChat();
    const stepped = forSelf ? session.autoStepSelf() : session.botStep();
    syncView();
    host.requestRender();
    if (!stepped && aiActing()) {
      aiRetries += 1;
      if (aiRetries <= 3) aiTimer = setTimeout(aiTick, Math.max(200, aiDelay()));
      return;
    }
    if (stepped && aiActing()) aiTimer = setTimeout(aiTick, aiDelay());
  }

  /* ---------- 动作提交 ---------- */

  function afterChange(): void {
    syncView();
    kickAi();
    host.requestRender();
  }

  function act(action: GridAction): boolean {
    const r = session.submit(action);
    if (!r.ok) {
      showToast(gtheme.errText(r.errorCode));
      return false;
    }
    afterChange();
    return true;
  }

  function playAgain(): void {
    if (onlineSession) {
      onlineAction('rematch', {});
      return;
    }
    session.newGame();
    lastVersion = -1;
    lastDecisionKey = '';
    lastActiveId = '';
    lastEventSeq = 0;
    zoom = ZOOM_DEFAULT;
    mapPan = { x: 0, y: 0 };
    mapCentered = false;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  /* ---------- 指针（滚动 / 地图拖动 / 轻点热区） ---------- */

  function toDesign(lx: number, ly: number): { x: number; y: number } {
    const f = lastFrame;
    return { x: lx / f.s - f.ox / f.s, y: ly / f.s - f.oy / f.s };
  }

  function inRect(p: { x: number; y: number }, r: Rect | null): boolean {
    return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  let touchState: { sx: number; sy: number; moved: boolean } | null = null;

  function onPointerDown(lx: number, ly: number): void {
    const p = toDesign(lx, ly);
    touchState = { sx: p.x, sy: p.y, moved: false };
    if (overlay?.kind === 'log') {
      logDrag = { y: p.y, scroll: logScroll };
      return;
    }
    if (mode === 'game' && !chatOpen) {
      if (!overlay) {
        if (tab === 'map') {
          if (inRect(p, mapRect)) mapDrag = { sx: p.x, sy: p.y, panX: mapPan.x, panY: mapPan.y };
        } else if (inRect(p, contentRect)) {
          tabScrollDrag = { y: p.y, scroll: tabScroll[tab] || 0 };
        }
      }
    } else if (mode === 'room' || mode === 'online-room') {
      roomDragStart = { y: p.y, scroll: roomScroll };
    }
  }

  let roomDragStart: { y: number; scroll: number } | null = null;

  function onPointerMove(lx: number, ly: number): void {
    const p = toDesign(lx, ly);
    if (touchState && !touchState.moved) {
      if (Math.hypot(p.x - touchState.sx, p.y - touchState.sy) > 6) touchState.moved = true;
    }
    if (logDrag && overlay?.kind === 'log') {
      logScroll = Math.max(0, Math.min(logMaxScroll, logDrag.scroll + (p.y - logDrag.y) * 1.2));
      host.requestRender();
      return;
    }
    if (mapDrag) {
      if (touchState && touchState.moved) {
        mapPan.x = mapDrag.panX + (p.x - mapDrag.sx);
        mapPan.y = mapDrag.panY + (p.y - mapDrag.sy);
        clampMapPan();
        host.requestRender();
      }
      return;
    }
    if (tabScrollDrag && touchState && touchState.moved) {
      const cur = tabScroll[tab] || 0;
      tabScroll[tab] = Math.max(0, Math.min(contentMaxScroll, tabScrollDrag.scroll - (p.y - tabScrollDrag.y)));
      if (tabScroll[tab] !== cur) host.requestRender();
      return;
    }
    if (roomDragStart && touchState && touchState.moved) {
      roomScroll = Math.max(0, Math.min(roomScrollMax, roomDragStart.scroll - (p.y - roomDragStart.y)));
      host.requestRender();
    }
  }

  function onPointerUp(lx?: number, ly?: number): void {
    const ts = touchState;
    const moved = ts ? ts.moved : false;
    logDrag = null;
    mapDrag = null;
    tabScrollDrag = null;
    roomDragStart = null;
    touchState = null;
    if (!ts || moved) return;
    if (typeof lx !== 'number' || typeof ly !== 'number') return;
    if (mode !== 'game' || overlay || chatOpen) return;
    const p = toDesign(lx, ly);
    for (let i = tapZones.length - 1; i >= 0; i--) {
      const z = tapZones[i];
      if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
        fireZone(z);
        break;
      }
    }
  }

  const noop = (): void => {};

  function blockedInAuto(id: string): boolean {
    return autoPilot && AUTO_BLOCK_PREFIXES.some((p) => id.indexOf(p) === 0);
  }

  function fireZone(z: TapZone): void {
    if (blockedInAuto(z.id)) {
      showToast(gtheme.t('game.auto.blocked'));
      return;
    }
    z.fn();
  }

  /** 按下的瞬间即触发（顶栏 / 页签 / 底部按钮 / 弹层），后登记的优先级更高 */
  function hit(api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void): void {
    api.addHitDesign(x, y, w, h, () => {
      if (blockedInAuto(id)) {
        showToast(gtheme.t('game.auto.blocked'));
        return;
      }
      action();
    });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /** 可滚动内容 / 地图城市：抬起时若未拖动才触发（便于区分拖动与轻点） */
  function zone(id: string, x: number, y: number, w: number, h: number, fn: () => void): void {
    tapZones.push({ id, x, y, w, h, fn });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /* ---------- 地图平移范围 ---------- */

  function clampMapPan(): void {
    if (!mapInfo) return;
    const { scale, rect } = mapInfo;
    const mw = MAP_W * scale;
    const mh = MAP_H * scale;
    const maxX = Math.max(0, (mw - rect.w) / 2 + 10);
    const maxY = Math.max(0, (mh - rect.h) / 2 + 10);
    mapPan.x = Math.max(-maxX, Math.min(maxX, mapPan.x));
    mapPan.y = Math.max(-maxY, Math.min(maxY, mapPan.y));
  }

  /** 把地图视图中心对准在玩区域城市的包围盒中心 */
  function centerOnPlay(g: GridPlayerView): void {
    const nodes = gtheme.cityNodes();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of ALL_CITIES) {
      if (g.regionsInPlay.indexOf(c.region) < 0) continue;
      const n = nodes[c.id];
      if (!n) continue;
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    if (!isFinite(minX)) {
      mapPan = { x: 0, y: 0 };
      return;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    if (!mapInfo) {
      mapPan = { x: 0, y: 0 };
      return;
    }
    const { scale, rect } = mapInfo;
    // 地图绘制原点：rect 中心对齐 (cx, cy) 时 pan = 0
    mapPan.x = (MAP_W / 2 - cx) * scale;
    mapPan.y = (MAP_H / 2 - cy) * scale;
    clampMapPan();
    void rect;
  }

  /* ====================================================================== *
   * 通用面板 / 按钮 / 头像
   * ====================================================================== */

  function drawScrim(c: any, k: Tok, vx: number, vy: number, vw: number, vh: number): void {
    c.fillStyle = rgba(k.TEXT, 0.45);
    c.fillRect(vx, vy, vw, vh);
  }

  function drawPanel(c: any, k: Tok, x: number, y: number, w: number, h: number, topR: number, botR: number): void {
    c.save();
    c.shadowColor = rgba(k.TEXT, 0.26);
    c.shadowBlur = 22;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 8;
    fillRRon(c, x, y, w, h, topR, k.S, botR);
    c.restore();
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(0, topR - 0.75), mixHex(k.MUTED, 18, k.S), 1.5, Math.max(0, botR - 0.75));
  }

  /** 主操作按钮：圆角胶囊；主按钮 = 外发光 + 底部厚边 + 渐变 + 顶部高光（猫粉糖霜 / 经典蜡封红） */
  function drawBtn(c: any, k: Tok, x: number, y: number, w: number, h: number, label: string, variant: 'primary' | 'ghost' | 'soft', enabled: boolean, size = 12.5): void {
    const r = h / 2;
    body(c, size, 900);
    const txt = ellipsize(c, label, w - 16);
    if (variant === 'primary') {
      if (enabled) {
        c.save();
        c.shadowColor = rgba(k.PRIMARY, 0.5);
        c.shadowBlur = 14;
        c.shadowOffsetY = 4;
        fillRRon(c, x, y, w, h, r, k.PRIMARY);
        c.restore();
        fillRRon(c, x, y + 3.2, w, h, r, mixHex(k.PRIMARY, 56, '#000000'));
        const g = c.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, mixHex(k.PRIMARY, 86, '#FFFFFF'));
        g.addColorStop(0.45, k.PRIMARY);
        g.addColorStop(1, mixHex(k.PRIMARY, 90, '#000000'));
        fillRRon(c, x, y, w, h, r, g);
        c.save();
        rrPathOn(c, x + 3, y + 2.2, w - 6, h * 0.44, h * 0.22);
        c.clip();
        c.fillStyle = 'rgba(255,255,255,0.26)';
        c.fillRect(x, y, w, h * 0.5);
        c.restore();
        strokeRRon(c, x + 1, y + 1, w - 2, h - 2, r - 1, 'rgba(255,255,255,0.52)', 1.5);
        c.fillStyle = k.ON;
      } else {
        fillRRon(c, x, y, w, h, r, mixHex(k.MUTED, 20, k.S));
        strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(k.MUTED, 30, k.S), 1.2);
        c.fillStyle = k.MUTED;
      }
    } else if (enabled) {
      const soft = variant === 'soft';
      const bg = soft ? accentSoft(k) : k.CLASSIC ? '#f8ead0' : '#FFF9EE';
      const bd = soft ? mixHex(k.ACCENT, 44, k.S) : k.CLASSIC ? '#b08245' : '#e3c49c';
      hardRR(c, x, y, w, h, r, 2.4, soft ? mixHex(k.ACCENT, 42, k.S) : k.CLASSIC ? '#8a6234' : '#d9b48a');
      fillRRon(c, x, y, w, h, r, bg);
      c.save();
      rrPathOn(c, x + 2.6, y + 2, w - 5.2, h * 0.42, h * 0.2);
      c.clip();
      c.fillStyle = soft ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)';
      c.fillRect(x, y, w, h * 0.46);
      c.restore();
      strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8, bd, 1.6);
      c.fillStyle = soft ? accentDark(k) : k.TEXT;
    } else {
      fillRRon(c, x, y, w, h, r, rgba(k.ALT, 0.7));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(k.MUTED, 16, k.S), 1.4);
      c.fillStyle = k.MUTED;
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, x + w / 2, y + h / 2 + 0.4);
  }

  function drawCheckBtn(c: any, k: Tok, cx: number, cy: number, r: number, icon: string): void {
    circle(c, cx, cy, r, rgba(k.ALT, 0.96), mixHex(k.MUTED, 18, k.S), 1.5);
    drawIconOn(c, icon, cx, cy, r * 1.05, k.TEXT);
  }

  function drawToast(c: any, k: Tok, msg: string, layout: GameShellLayout, anchorBottom?: number): void {
    body(c, 12.2, 800);
    const maxW = 300;
    const lines = wrapText(c, msg, maxW);
    let lw = 0;
    for (const line of lines) lw = Math.max(lw, c.measureText(line).width);
    const w = Math.min(maxW, lw) + 28;
    const h = lines.length * 17 + 14;
    const x = DESIGN_W / 2 - w / 2;
    const y = (anchorBottom !== undefined ? anchorBottom : layout.usableBottom - 8) - h;
    fillRRon(c, x, y, w, h, 12, rgba(k.TEXT, 0.9));
    c.fillStyle = k.S;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let ty = y + 7;
    for (const line of lines) {
      c.fillText(line, DESIGN_W / 2, ty + 8.5);
      ty += 17;
    }
  }

  function drawBackCircle(c: any, k: Tok, y: number, api: GameSlotApi, id: string, fn: () => void): void {
    const cx = 27;
    const cy = y + 22;
    circle(c, cx, cy + 2, 17, rgba(k.MUTED, 0.16));
    circle(c, cx, cy, 17, k.S, mixHex(k.MUTED, 26, k.S), 2);
    drawIconOn(c, 'chevronLeft', cx, cy, 18, k.TEXT);
    hit(api, id, 6, y + 2, 44, 40, fn);
  }

  function drawAvatarDisc(c: any, k: Tok, cx: number, cy: number, r: number, imgPath: string, name: string, soft: string, main: string): void {
    const img = imgPath ? images[imgPath] : null;
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = soft;
    c.fill();
    c.clip();
    if (!img || !drawContain(c, img, cx - r, cy - r, r * 2, r * 2)) {
      body(c, Math.max(10, r * 0.86), 900);
      c.fillStyle = main;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(Array.from(name || '?')[0] || '?', cx, cy + 0.5);
    }
    c.restore();
    circle(c, cx, cy, r, undefined, mixHex(k.MUTED, 18, k.S), 1.5);
  }

  function drawTagChip(c: any, k: Tok, x: number, yc: number, text: string, primary: boolean, size = 9.4): number {
    body(c, size, 800);
    const tw = Math.min(76, c.measureText(text).width);
    const w0 = tw + 12;
    fillRRon(c, x, yc - 8.5, w0, 17, 8.5, primary ? k.PRIMARY : mixHex(k.ACCENT, 24, k.S));
    c.fillStyle = primary ? k.ON : accentDark(k);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, text, 74), x + w0 / 2, yc + 0.3);
    return w0;
  }

  /** 分段选择条（人数 / 区域模式 / 时间）：返回每段位置供登记热区 */
  function drawSegRow(
    c: any,
    k: Tok,
    x: number,
    y: number,
    w: number,
    h: number,
    labels: string[],
    selectedIdx: number,
    enabled: boolean,
  ): Array<{ x: number; w: number }> {
    const gap = 6;
    const n = Math.max(1, labels.length);
    const cw = (w - gap * (n - 1)) / n;
    const out: Array<{ x: number; w: number }> = [];
    for (let i = 0; i < n; i++) {
      const x0 = x + i * (cw + gap);
      out.push({ x: x0, w: cw });
      const on = i === selectedIdx;
      if (on) {
        if (enabled) hardRR(c, x0, y, cw, h, 11, 2, mixHex(k.PRIMARY, 62, '#000000'));
        fillRRon(c, x0, y, cw, h, 11, k.PRIMARY);
        strokeRRon(c, x0 + 0.75, y + 0.75, cw - 1.5, h - 1.5, 10.25, 'rgba(255,255,255,0.55)', 1.5);
        c.fillStyle = k.ON;
      } else {
        fillRRon(c, x0, y, cw, h, 11, rgba(k.ALT, 0.96));
        strokeRRon(c, x0 + 0.75, y + 0.75, cw - 1.5, h - 1.5, 10.25, mixHex(k.MUTED, 22, k.ALT), 1.5);
        c.fillStyle = enabled ? k.TEXT : k.MUTED;
      }
      body(c, 11, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, labels[i], cw - 6), x0 + cw / 2, y + h / 2 + 0.4);
    }
    return out;
  }

  /** 区域色点 + 名称 chip（自选区域用） */
  function drawRegionChip(
    c: any,
    th: GridTheme,
    k: Tok,
    x: number,
    y: number,
    w: number,
    h: number,
    region: RegionId,
    selected: boolean,
    enabled: boolean,
  ): void {
    const col = th.regionColor(region);
    if (selected) {
      fillRRon(c, x, y, w, h, 12, mixHex(col, 18, k.S));
      if (enabled) hardRR(c, x, y, w, h, 12, 1.8, rgba(col, 0.5));
      fillRRon(c, x, y, w, h, 12, mixHex(col, 16, k.S));
      strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 11.1, col, 2);
    } else {
      fillRRon(c, x, y, w, h, 12, rgba(k.ALT, enabled ? 0.92 : 0.6));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 11.25, mixHex(k.MUTED, 22, k.ALT), 1.5);
    }
    const cy = y + h / 2;
    body(c, 10.4, 900);
    const label = ellipsize(c, th.regionName(region), w - 34);
    const tw = c.measureText(label).width;
    const total = 10 + 5 + tw;
    const sx = x + (w - total) / 2;
    circle(c, sx + 5, cy, 5, col, selected ? rgba(k.S, 0.9) : mixHex(col, 55, '#000000'), selected ? 1.6 : 1);
    c.fillStyle = selected ? k.TEXT : enabled ? k.TEXT : k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(label, sx + 15, cy + 0.3);
  }

  /* ====================================================================== *
   * 开局准备页（房间）整屏绘制
   * ====================================================================== */

  function renderRoom(api: GameSlotApi): void {
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const vp = host.getViewport();
    const f = api.layout.frame;
    lastFrame = { s: f.s, ox: f.ox, oy: f.oy };
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    if (DEBUG) debugHits = [];
    tapZones = [];
    mapInfo = null;
    mapRect = null;
    contentRect = null;
    c.save();
    hit(api, 'room:block', vx, vy, vw, vh, noop);

    const tb = api.layout.topbar;
    drawBackCircle(c, k, tb.y, api, 'room:back', () => host.exitToLobby());
    api.setDisplay(17);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const logoImg = images[th.logoPath()];
    const titleMax = logoImg ? 150 : 300;
    c.fillText(ellipsize(c, th.t('game.room.title'), titleMax), 54, tb.y + 15);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.data.gameTitle, titleMax), 54, tb.y + 32);
    // 标识放在微信胶囊左侧，避免被胶囊遮挡
    if (logoImg) drawContain(c, logoImg, DESIGN_W - 7 - 87 - 8 - 74, tb.y + 2, 74, 38);

    const CX = 14;
    const CW = DESIGN_W - 28;
    const PAD = 12;
    const rowX = CX + 12;
    const rowW = CW - 24;
    const footH = 48;
    const btnY = api.layout.usableBottom - 10 - footH;
    const viewTop = tb.y + 44 + 8;
    const viewBottom = btnY - 8;
    const viewH = Math.max(80, viewBottom - viewTop);

    c.save();
    c.beginPath();
    c.rect(8, viewTop, DESIGN_W - 16, viewH);
    c.clip();
    c.translate(0, -roomScroll);
    const hitS = (id: string, x: number, y0: number, w: number, h: number, fn: () => void): void => hit(api, id, x, y0 - roomScroll, w, h, fn);

    let y = viewTop;

    /* ---------- 席位卡片 ---------- */
    const ROW_H = 42;
    const ROW_GAP = 5;
    const ar = 14;
    const seatRows = 1 + roomBots.length;
    const hasAdd = roomBots.length < 3;
    const addBlockH = hasAdd ? ROW_GAP + 34 : 0;
    body(c, 10.2, 700);
    const hintLines = wrapText(c, th.t('game.room.hostHint'), rowW);
    const inviteH = 34;
    const seatsH = PAD + 18 + 6 + seatRows * ROW_H + (seatRows - 1) * ROW_GAP + addBlockH + 8 + inviteH + 4 + hintLines.length * 14 + PAD;
    drawPanel(c, k, CX, y, CW, seatsH, 22, 22);
    const iy = y + PAD;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: seatRows, max: 4 }), CX + 14, iy + 9);

    const drawRowBg = (ry0: number, rh: number, dashed = false): void => {
      fillRRon(c, rowX, ry0, rowW, rh, 13, dashed ? rgba(k.ALT, 0.6) : rgba(k.ALT, 0.94));
      if (dashed) {
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, rh - 1.5, 12.25, rgba(k.MUTED, 0.4), 1.5);
        c.restore();
      } else {
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, rh - 1.5, 12.25, mixHex(k.MUTED, 16, k.ALT), 1.5);
      }
    };

    let ry = iy + 18 + 6;
    drawRowBg(ry, ROW_H);
    const acy0 = ry + ROW_H / 2;
    drawAvatarDisc(c, k, rowX + 8 + ar, acy0, ar, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : '', selfName, accentSoft(k), accentDark(k));
    body(c, 12.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const selfShown = ellipsize(c, selfName, rowW - (8 + ar * 2 + 10) - 112);
    c.fillText(selfShown, rowX + 8 + ar * 2 + 10, acy0 + 0.3);
    let tagX = rowX + 8 + ar * 2 + 10 + c.measureText(selfShown).width + 8;
    tagX += drawTagChip(c, k, tagX, acy0, th.t('game.room.host'), true) + 6;
    drawTagChip(c, k, tagX, acy0, th.t('game.room.you'), false);
    ry += ROW_H + ROW_GAP;

    for (let i = 0; i < roomBots.length; i++) {
      const bname = roomBots[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry, ROW_H);
      drawAvatarDisc(c, k, rowX + 8 + ar, yc, ar, '', bname, th.playerSoft(i + 1), th.playerColor(i + 1));
      body(c, 12.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nameShown = ellipsize(c, bname, rowW - (8 + ar * 2 + 10) - 130);
      c.fillText(nameShown, rowX + 8 + ar * 2 + 10, yc + 0.3);
      drawTagChip(c, k, rowX + 8 + ar * 2 + 10 + c.measureText(nameShown).width + 8, yc, th.t('game.room.bot'), false);
      body(c, 10.2, 800);
      const rmTxt = th.t('game.room.removeBot');
      const rmW = Math.max(42, c.measureText(rmTxt).width + 20);
      const rmX = rowX + rowW - 8 - rmW;
      const rmY = ry + (ROW_H - 26) / 2;
      drawBtn(c, k, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10.2);
      hitS(`room:removeBot:${i}`, rmX, rmY, rmW, 26, () => removeRoomBot(i));
      ry += ROW_H + ROW_GAP;
    }

    if (hasAdd) {
      const yc = ry + 17;
      drawRowBg(ry, 34, true);
      body(c, 11.2, 900);
      const addTxt = th.t('game.room.addBot');
      const addW = 17 + c.measureText(addTxt).width;
      const sx0 = rowX + (rowW - addW) / 2;
      drawIconOn(c, 'plus', sx0 + 5, yc, 13, accentDark(k));
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(addTxt, sx0 + 17, yc + 0.3);
      hitS('room:addBot', rowX, ry, rowW, 34, () => addRoomBot());
    }

    let by = iy + 18 + 6 + seatRows * ROW_H + (seatRows - 1) * ROW_GAP + addBlockH + 8;
    fillRRon(c, rowX, by, rowW, inviteH, 13, accentSoft(k));
    strokeRRon(c, rowX + 0.75, by + 0.75, rowW - 1.5, inviteH - 1.5, 12.25, mixHex(k.ACCENT, 40, k.S), 1.5);
    body(c, 11.8, 900);
    const invTxt = th.t('game.room.invite');
    const invW = 18 + c.measureText(invTxt).width;
    const invX = rowX + (rowW - invW) / 2;
    drawIconOn(c, 'users', invX + 6, by + inviteH / 2, 14, accentDark(k));
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(invTxt, invX + 18, by + inviteH / 2 + 0.3);
    hitS('room:invite', rowX, by, rowW, inviteH, () => doInvite());
    by += inviteH + 4;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of hintLines) {
      c.fillText(ln, rowX, by + 7);
      by += 14;
    }
    y += seatsH + 8;

    /* ---------- 配置卡片：人数 / 在玩区域 / 每回合时间 ---------- */
    const CFG_PAD = 12;
    const ROW_LABEL = 18;
    const SEG_H = 32;
    const CHIP_H = 32;
    const CHIP_GAP = 6;
    const need = regionCountFor(roomPlayerCount());
    const picked = sortRegions(dedupeRegions(roomRegions));
    const selStatus = regionSelStatus(picked, need);
    body(c, 10.2, 700);
    const autoNoteLines = roomRegionMode === 'auto' ? wrapText(c, th.t('room.regionAutoNote'), rowW - 4) : [];
    const regionBlockH =
      roomRegionMode === 'auto'
        ? autoNoteLines.length * 15 + 4
        : Math.ceil(REGION_ITEMS.length / 3) * CHIP_H + (Math.ceil(REGION_ITEMS.length / 3) - 1) * CHIP_GAP + 8 + 16;
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 10 + ROW_LABEL + 6 + SEG_H + 8 + regionBlockH + 8 + ROW_LABEL + 6 + SEG_H + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;

    const drawLabel = (text: string): void => {
      body(c, 11.2, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, CX + 14, cy + ROW_LABEL / 2 + 0.3);
      cy += ROW_LABEL + 6;
    };

    // 人数
    drawLabel(th.t('game.room.configPlayers'));
    const playerOpts = [2, 3, 4];
    const pSegs = drawSegRow(c, k, CX + 14, cy, CW - 28, SEG_H, playerOpts.map((n) => String(n)), playerOpts.indexOf(roomPlayerCount()), true);
    for (let i = 0; i < playerOpts.length; i++) {
      const n = playerOpts[i];
      hitS(`room:players:${n}`, pSegs[i].x, cy, pSegs[i].w, SEG_H, () => setRoomPlayers(n));
    }
    cy += SEG_H + 10;

    // 在玩区域
    drawLabel(th.t('room.regionTitle'));
    const rSegs = drawSegRow(
      c,
      k,
      CX + 14,
      cy,
      CW - 28,
      SEG_H,
      [th.t('room.regionAuto'), th.t('room.regionManual')],
      roomRegionMode === 'auto' ? 0 : 1,
      true,
    );
    hitS('room:regionMode:auto', rSegs[0].x, cy, rSegs[0].w, SEG_H, () => setRoomRegionMode('auto'));
    hitS('room:regionMode:manual', rSegs[1].x, cy, rSegs[1].w, SEG_H, () => setRoomRegionMode('manual'));
    cy += SEG_H + 8;

    if (roomRegionMode === 'auto') {
      body(c, 10.2, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of autoNoteLines) {
        c.fillText(ln, CX + 16, cy + 7);
        cy += 15;
      }
      cy += 4;
    } else {
      const cols = 3;
      const gap = 6;
      const chipW = (rowW - gap * (cols - 1)) / cols;
      for (let i = 0; i < REGION_ITEMS.length; i++) {
        const r = REGION_ITEMS[i] as RegionId;
        const col = i % cols;
        const rowI = Math.floor(i / cols);
        const rx = rowX + col * (chipW + gap);
        const ry0 = cy + rowI * (CHIP_H + CHIP_GAP);
        drawRegionChip(c, th, k, rx, ry0, chipW, CHIP_H, r, picked.indexOf(r) >= 0, true);
        hitS(`room:region:${r}`, rx, ry0, chipW, CHIP_H, () => toggleRoomRegion(r));
      }
      cy += Math.ceil(REGION_ITEMS.length / cols) * (CHIP_H + CHIP_GAP) - CHIP_GAP + 8;
      body(c, 10.4, 800);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      if (selStatus === 'ok') {
        c.fillStyle = successDark(k);
        c.fillText(ellipsize(c, th.t('room.regionOk', { list: picked.map((r) => th.regionName(r)).join(th.t('list.sep')) }), rowW), rowX, cy + 7);
      } else if (selStatus === 'unconnected') {
        c.fillStyle = k.DANGER;
        c.fillText(ellipsize(c, th.t('room.regionConnect'), rowW), rowX, cy + 7);
      } else {
        c.fillStyle = k.MUTED;
        c.fillText(ellipsize(c, th.t('room.regionHint', { need, have: picked.length }), rowW), rowX, cy + 7);
      }
      cy += 16;
    }

    // 时间
    drawLabel(th.t('game.room.configTimeout'));
    const tSegs = drawSegRow(
      c,
      k,
      CX + 14,
      cy,
      CW - 28,
      SEG_H,
      TIMEOUT_OPTIONS.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) })),
      Math.max(0, TIMEOUT_OPTIONS.indexOf(roomTimeout)),
      true,
    );
    for (let i = 0; i < TIMEOUT_OPTIONS.length; i++) {
      const sec = TIMEOUT_OPTIONS[i];
      hitS(`room:time:${sec}`, tSegs[i].x, cy, tSegs[i].w, SEG_H, () => {
        roomTimeout = sec;
        host.requestRender();
      });
    }
    cy += SEG_H + CFG_PAD;

    y = Math.max(cy, y + cfgH) + 6;

    roomScrollMax = Math.max(0, y - roomScroll + 6 - viewBottom);
    if (roomScroll > roomScrollMax) roomScroll = roomScrollMax;
    if (roomScroll < 0) roomScroll = 0;
    c.restore();

    if (roomScrollMax > 0) {
      // 滚动指示：右侧细条
      const trackH = viewH - 12;
      const thumbH = Math.max(28, trackH * (viewH / (viewH + roomScrollMax)));
      const thumbY = viewTop + 6 + (trackH - thumbH) * (roomScroll / roomScrollMax);
      fillRRon(c, DESIGN_W - 6.5, viewTop + 6, 3, trackH, 1.5, rgba(k.MUTED, 0.16));
      fillRRon(c, DESIGN_W - 6.5, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.42));
    }

    const canStart = roomBots.length >= 1;
    drawBtn(c, k, 18, btnY, DESIGN_W - 36, footH, th.t('game.room.start'), 'primary', canStart, 14.5);
    hit(api, 'room:start', 18, btnY, DESIGN_W - 36, footH, () => {
      if (!canStart) {
        showToast(th.t('game.room.needMore'));
        return;
      }
      if (roomRegionMode === 'manual' && selStatus !== 'ok') {
        showToast(th.t('room.regionInvalid'));
        return;
      }
      startRoomGame();
    });
    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /* ====================================================================== *
   * 联机房间页（整屏）
   * ====================================================================== */

  function onlineRegionConfig(room: any): {
    modeKey: string;
    optionKey: string;
    items: string[];
    countByPlayers: Record<number, number>;
    mode: 'auto' | 'manual';
    picked: RegionId[];
  } {
    const opts = (room && room.configOptions) || {};
    const rs = opts.regionSelection || META_OPTS.regionSelection || {};
    const modeKey = typeof rs.modeKey === 'string' && rs.modeKey ? rs.modeKey : 'regionsMode';
    const optionKey = typeof rs.optionKey === 'string' && rs.optionKey ? rs.optionKey : 'regions';
    const items: string[] = Array.isArray(rs.items) && rs.items.length ? rs.items.slice() : REGION_ITEMS.slice();
    const countByPlayers: Record<number, number> = {};
    for (const n of [2, 3, 4]) countByPlayers[n] = REGION_COUNT_BY_PLAYERS[n] || regionCountFor(n);
    if (rs.countByPlayers && typeof rs.countByPlayers === 'object') {
      for (const k of Object.keys(rs.countByPlayers)) {
        const n = Number(k);
        const v = Number(rs.countByPlayers[k]);
        if ((n === 2 || n === 3 || n === 4) && v > 0) countByPlayers[n] = v;
      }
    }
    const cfg = (room && room.config) || {};
    const mode: 'auto' | 'manual' = cfg[modeKey] === 'manual' ? 'manual' : 'auto';
    const raw = Array.isArray(cfg[optionKey]) ? cfg[optionKey] : [];
    const picked: RegionId[] = [];
    for (const r of raw) {
      if (items.indexOf(String(r)) >= 0 && picked.indexOf(r as RegionId) < 0) picked.push(r as RegionId);
    }
    picked.sort((a, b) => REGION_IDS.indexOf(a) - REGION_IDS.indexOf(b));
    return { modeKey, optionKey, items, countByPlayers, mode, picked };
  }

  function renderOnlineRoom(api: GameSlotApi): void {
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const vp = host.getViewport();
    const f = api.layout.frame;
    lastFrame = { s: f.s, ox: f.ox, oy: f.oy };
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    if (DEBUG) debugHits = [];
    tapZones = [];
    mapInfo = null;
    mapRect = null;
    contentRect = null;
    const room = onlineRoom || { members: [], config: {}, configOptions: {}, canStart: false, isHost: false, minPlayers: 2, maxPlayers: 4 };
    const members = onlineMembers();
    const isHost = !!room.isHost;
    const maxPlayers = Number(room.maxPlayers) || 4;
    const minPlayers = Number(room.minPlayers) || 2;
    const cfg = room.config || {};
    const opts = room.configOptions || {};
    const timeoutOptions: number[] = Array.isArray(opts.turnTimeoutSeconds) && opts.turnTimeoutSeconds.length ? opts.turnTimeoutSeconds.slice() : TIMEOUT_OPTIONS;
    const timeout = Number(cfg.turnTimeoutSeconds) || 120;
    const selfMember = members.find((m: any) => m.isSelf) || null;
    const allReady = members.every((m: any) => m.isBot || m.isHost || m.ready);
    const rcfg = onlineRegionConfig(room);
    const need = rcfg.countByPlayers[members.length] || regionCountFor(members.length);
    const regionStatus = regionSelStatus(rcfg.picked, need);
    const regionOk = rcfg.mode !== 'manual' || regionStatus === 'ok';
    const canStart = members.length >= minPlayers && allReady && regionOk && room.status !== 'playing';
    c.save();
    hit(api, 'online:block', vx, vy, vw, vh, noop);

    const tb = api.layout.topbar;
    drawBackCircle(c, k, tb.y, api, 'online:back', () => {
      onlineLeaveOpen = true;
      host.requestRender();
    });
    api.setDisplay(16);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.remote.title'), 150), 54, tb.y + 22.4);
    const logoImg = images[th.logoPath()];
    if (logoImg) drawContain(c, logoImg, DESIGN_W - 7 - 87 - 8 - 68, tb.y + 3, 68, 36);

    const CX = 14;
    const CW = DESIGN_W - 28;
    const PAD = 12;
    const rowX = CX + 12;
    const rowW = CW - 24;
    const footH = 46;
    const btnY = api.layout.usableBottom - 10 - footH;
    const viewTop = tb.y + 44 + 8;
    const viewBottom = btnY - 8;
    const viewH = Math.max(80, viewBottom - viewTop);

    c.save();
    c.beginPath();
    c.rect(8, viewTop, DESIGN_W - 16, viewH);
    c.clip();
    c.translate(0, -roomScroll);
    const hitS = (id: string, x: number, y0: number, w: number, h: number, fn: () => void): void => hit(api, id, x, y0 - roomScroll, w, h, fn);

    let y = viewTop;

    // 房号卡片
    const codeH = 92;
    drawPanel(c, k, CX, y, CW, codeH, 22, 22);
    body(c, 10.5, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.remote.codeLabel'), CX + 16, y + 17);
    api.setDisplay(29);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const codeStr = String(onlineCode || room.code || '').replace(/(\d{3})(\d{3})/, '$1 $2');
    c.fillText(codeStr, CX + 16, y + 44);
    body(c, 10, 700);
    c.fillStyle = k.MUTED;
    const statusLine = th.t('game.room.members', { n: members.length, max: maxPlayers }) + ' · ' + th.t(isHost ? 'game.remote.statusHost' : 'game.remote.statusGuest');
    c.fillText(ellipsize(c, statusLine, 170), CX + 16, y + 72);
    const btnW2 = 88;
    const btnX2 = CX + CW - 14 - btnW2;
    drawBtn(c, k, btnX2, y + 13, btnW2, 30, th.t('game.remote.copy'), 'ghost', true, 11);
    hitS('online:copy', btnX2, y + 13, btnW2, 30, () => copyRoomCode());
    drawBtn(c, k, btnX2, y + 50, btnW2, 30, th.t('game.remote.share'), 'soft', true, 11);
    hitS('online:share', btnX2, y + 50, btnW2, 30, () => shareRoomCode());
    y += codeH + 8;

    // 席位卡片
    const ROW_H = 40;
    const ROW_GAP = 5;
    const ar = 14;
    const hasEmpty = members.length < maxPlayers;
    const emptyH = hasEmpty ? ROW_GAP + 34 : 0;
    body(c, 10.2, 700);
    const hintLines = wrapText(c, th.t(isHost ? 'game.remote.hostHint' : 'game.remote.memberHint'), rowW);
    const rowsN = members.length;
    const seatsH = PAD + 18 + 6 + rowsN * ROW_H + Math.max(0, rowsN - 1) * ROW_GAP + emptyH + 8 + hintLines.length * 14 + PAD;
    drawPanel(c, k, CX, y, CW, seatsH, 22, 22);
    const iy = y + PAD;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: members.length, max: maxPlayers }), CX + 14, iy + 9);

    const drawRowBg = (ry0: number, rh: number, dashed = false): void => {
      fillRRon(c, rowX, ry0, rowW, rh, 13, dashed ? rgba(k.ALT, 0.6) : rgba(k.ALT, 0.94));
      if (dashed) {
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, rh - 1.5, 12.25, rgba(k.MUTED, 0.4), 1.5);
        c.restore();
      } else {
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, rh - 1.5, 12.25, mixHex(k.MUTED, 16, k.ALT), 1.5);
      }
    };

    let ry = iy + 18 + 6;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry, ROW_H);
      const avImgPath = m.avatar && /^[a-z]+$/.test(m.avatar) ? `images/avatars/${m.avatar}.png` : '';
      drawAvatarDisc(c, k, rowX + 8 + ar, yc, ar, avImgPath, m.nickname, m.isBot ? th.playerSoft(m.seat) : accentSoft(k), m.isBot ? th.playerColor(m.seat) : accentDark(k));
      const showRemove = isHost && m.isBot;
      let rightLimit = rowX + rowW - 8;
      if (showRemove) {
        body(c, 10, 800);
        const rmTxt = th.t('game.room.removeBot');
        const rmW = Math.max(40, c.measureText(rmTxt).width + 18);
        const rmX = rowX + rowW - 8 - rmW;
        const rmY = ry + (ROW_H - 26) / 2;
        drawBtn(c, k, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10);
        hitS(`online:removeBot:${m.pid}`, rmX, rmY, rmW, 26, () => onlineAction('removeBot', { pid: m.pid }));
        rightLimit = rmX - 6;
      }
      const nx = rowX + 8 + ar * 2 + 9;
      c.fillStyle = m.online === false && !m.isBot ? k.MUTED : k.TEXT;
      const tags: Array<{ text: string; primary: boolean }> = [];
      if (m.isHost) tags.push({ text: th.t('game.room.host'), primary: true });
      if (m.isSelf) tags.push({ text: th.t('game.you'), primary: false });
      if (m.isBot) tags.push({ text: th.t('game.room.bot'), primary: false });
      if (!m.isBot && !m.isHost) tags.push({ text: th.t(m.ready ? 'game.remote.readyDone' : 'game.remote.unready'), primary: !!m.ready });
      if (!m.isBot && m.online === false) tags.push({ text: th.t('game.remote.offline'), primary: false });
      let tagsW = 0;
      const tagWidths: number[] = [];
      for (const tg of tags) {
        body(c, 9.4, 800);
        const tw = Math.min(64, c.measureText(tg.text).width) + 12;
        tagWidths.push(tw);
        tagsW += tw + 4;
      }
      tagsW = Math.max(0, tagsW - 4);
      const nameMax = Math.max(36, rightLimit - nx - tagsW - (tags.length ? 6 : 0));
      body(c, 12.2, 900);
      const nameShown = ellipsize(c, String(m.nickname || ''), nameMax);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(nameShown, nx, yc + 0.3);
      let tagX = nx + c.measureText(nameShown).width + 6;
      for (let ti = 0; ti < tags.length; ti++) {
        if (tagX + tagWidths[ti] > rightLimit) break;
        tagX += drawTagChip(c, k, tagX, yc, tags[ti].text, tags[ti].primary) + 4;
      }
      ry += ROW_H + ROW_GAP;
    }

    if (hasEmpty) {
      const yc = ry + 17;
      drawRowBg(ry, 34, true);
      body(c, 11, 900);
      const emptyTxt = isHost ? th.t('game.remote.addBot') : th.t('game.remote.seatEmpty');
      const emptyW = (isHost ? 17 : 0) + c.measureText(emptyTxt).width;
      const sx0 = rowX + (rowW - emptyW) / 2;
      if (isHost) drawIconOn(c, 'plus', sx0 + 5, yc, 13, accentDark(k));
      c.fillStyle = isHost ? accentDark(k) : k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(emptyTxt, sx0 + (isHost ? 17 : 0), yc + 0.3);
      if (isHost) {
        hitS('online:addBot', rowX, ry, rowW, 34, () => {
          const pool = roomBotPool();
          const used = members.filter((m: any) => m.isBot).map((m: any) => m.nickname);
          const name = pool.find((n) => used.indexOf(n) < 0) || `机器人${used.length + 1}`;
          onlineAction('addBot', { name });
        });
      }
    }

    let hy = iy + 18 + 6 + rowsN * ROW_H + Math.max(0, rowsN - 1) * ROW_GAP + emptyH + 8;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of hintLines) {
      c.fillText(ln, rowX, hy + 7);
      hy += 14;
    }
    y += seatsH + 8;

    /* ---------- 配置卡片：每回合时间 + 在玩区域 ---------- */
    const CFG_PAD = 10;
    const ROW_LABEL = 16;
    const SEG_H = 30;
    const CHIP_H = 30;
    const CHIP_GAP = 6;
    body(c, 10.2, 700);
    const autoNoteLines = rcfg.mode === 'auto' ? wrapText(c, th.t('room.regionAutoNote'), rowW - 4) : [];
    const regionBlockH =
      rcfg.mode === 'auto'
        ? autoNoteLines.length * 15 + 4
        : Math.ceil(rcfg.items.length / 3) * CHIP_H + (Math.ceil(rcfg.items.length / 3) - 1) * CHIP_GAP + 8 + 16;
    const cfgH = CFG_PAD + ROW_LABEL + 5 + SEG_H + 8 + ROW_LABEL + 5 + SEG_H + 6 + regionBlockH + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;

    const drawLabel = (text: string, rightText?: string): void => {
      body(c, 11, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, CX + 14, cy + ROW_LABEL / 2 + 0.3);
      if (rightText) {
        body(c, 10, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.fillText(ellipsize(c, rightText, 150), CX + CW - 14, cy + ROW_LABEL / 2 + 0.3);
      }
      cy += ROW_LABEL + 5;
    };

    // 每回合时间
    const tLabels = timeoutOptions.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) }));
    drawLabel(th.t('game.room.configTimeout'), isHost ? undefined : th.t('game.room.minutes', { min: Math.round(timeout / 60) }));
    const tSegs = drawSegRow(c, k, CX + 14, cy, CW - 28, SEG_H, tLabels, Math.max(0, timeoutOptions.indexOf(timeout)), isHost);
    if (isHost) {
      for (let i = 0; i < timeoutOptions.length; i++) {
        const sec = timeoutOptions[i];
        hitS(`online:time:${sec}`, tSegs[i].x, cy, tSegs[i].w, SEG_H, () => onlineAction('updateRoomConfig', { config: { turnTimeoutSeconds: sec } }));
      }
    }
    cy += SEG_H + 8;

    // 在玩区域
    drawLabel(th.t('room.regionTitle'), !isHost ? th.t(rcfg.mode === 'manual' ? 'room.regionManual' : 'room.regionAuto') : undefined);
    const rSegs = drawSegRow(c, k, CX + 14, cy, CW - 28, SEG_H, [th.t('room.regionAuto'), th.t('room.regionManual')], rcfg.mode === 'auto' ? 0 : 1, isHost);
    if (isHost) {
      hitS('online:regionMode:auto', rSegs[0].x, cy, rSegs[0].w, SEG_H, () =>
        onlineAction('updateRoomConfig', { config: { [rcfg.modeKey]: 'auto', [rcfg.optionKey]: [] } }),
      );
      hitS('online:regionMode:manual', rSegs[1].x, cy, rSegs[1].w, SEG_H, () =>
        onlineAction('updateRoomConfig', {
          config: { [rcfg.modeKey]: 'manual', [rcfg.optionKey]: pickConnectedDefault(need) },
        }),
      );
    }
    cy += SEG_H + 6;

    if (rcfg.mode === 'auto') {
      body(c, 10.2, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of autoNoteLines) {
        c.fillText(ln, CX + 16, cy + 7);
        cy += 15;
      }
      cy += 4;
    } else {
      const cols = 3;
      const gap = 6;
      const chipW = (rowW - gap * (cols - 1)) / cols;
      for (let i = 0; i < rcfg.items.length; i++) {
        const r = rcfg.items[i] as RegionId;
        const col = i % cols;
        const rowI = Math.floor(i / cols);
        const rx = rowX + col * (chipW + gap);
        const ry0 = cy + rowI * (CHIP_H + CHIP_GAP);
        const sel = rcfg.picked.indexOf(r) >= 0;
        drawRegionChip(c, th, k, rx, ry0, chipW, CHIP_H, r, sel, isHost);
        if (isHost) {
          const next = sortRegions(
            sel ? rcfg.picked.filter((x) => x !== r) : sel || regionSelStatus(rcfg.picked, need) === 'short' || rcfg.picked.length < need ? rcfg.picked.concat(r) : rcfg.picked,
          );
          hitS(`online:region:${r}`, rx, ry0, chipW, CHIP_H, () =>
            onlineAction('updateRoomConfig', { config: { [rcfg.modeKey]: 'manual', [rcfg.optionKey]: next } }),
          );
        }
      }
      cy += Math.ceil(rcfg.items.length / cols) * (CHIP_H + CHIP_GAP) - CHIP_GAP + 8;
      body(c, 10.4, 800);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      if (regionStatus === 'ok') {
        c.fillStyle = successDark(k);
        c.fillText(ellipsize(c, th.t('room.regionOk', { list: rcfg.picked.map((r) => th.regionName(r)).join(th.t('list.sep')) }), rowW), rowX, cy + 7);
      } else if (regionStatus === 'unconnected') {
        c.fillStyle = k.DANGER;
        c.fillText(ellipsize(c, th.t('room.regionConnect'), rowW), rowX, cy + 7);
      } else {
        c.fillStyle = k.MUTED;
        c.fillText(ellipsize(c, th.t('room.regionHint', { need, have: rcfg.picked.length }), rowW), rowX, cy + 7);
      }
      cy += 16;
    }
    cy += CFG_PAD;
    y = Math.max(cy, y + cfgH) + 6;

    roomScrollMax = Math.max(0, y - roomScroll + 6 - viewBottom);
    if (roomScroll > roomScrollMax) roomScroll = roomScrollMax;
    if (roomScroll < 0) roomScroll = 0;
    c.restore();

    if (roomScrollMax > 0) {
      const trackH = viewH - 12;
      const thumbH = Math.max(28, trackH * (viewH / (viewH + roomScrollMax)));
      const thumbY = viewTop + 6 + (trackH - thumbH) * (roomScroll / roomScrollMax);
      fillRRon(c, DESIGN_W - 6.5, viewTop + 6, 3, trackH, 1.5, rgba(k.MUTED, 0.16));
      fillRRon(c, DESIGN_W - 6.5, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.42));
    }

    const footX = 18;
    const footW = DESIGN_W - 36;
    if (isHost) {
      const label = canStart ? th.t('game.room.start') : members.length < minPlayers ? th.t('game.room.needMore') : !regionOk ? th.t('room.regionInvalid') : th.t('game.remote.waitReady');
      drawBtn(c, k, footX, btnY, footW, footH, label, 'primary', canStart, 14);
      hit(api, 'online:start', footX, btnY, footW, footH, () => {
        if (members.length < minPlayers) {
          showToast(th.t('game.room.needMore'));
          return;
        }
        if (!regionOk) {
          showToast(th.t('room.regionInvalid'));
          return;
        }
        if (!allReady) {
          showToast(th.t('game.remote.waitReady'));
          return;
        }
        onlineAction('startRoom', {});
      });
    } else {
      const readyOn = !!(selfMember && selfMember.ready);
      const label = readyOn ? th.t('game.remote.readyCancel') : th.t('game.remote.ready');
      drawBtn(c, k, footX, btnY, footW, footH, label, readyOn ? 'ghost' : 'primary', true, 14);
      hit(api, 'online:ready', footX, btnY, footW, footH, () => onlineAction('readyRoom', { ready: !readyOn }));
    }

    if (onlineLeaveOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'online:leaveScrim', vx, vy, vw, vh, () => {
        onlineLeaveOpen = false;
        host.requestRender();
      });
      const w = 320;
      const playing = room.status === 'playing';
      body(c, 11.5, 700);
      const bodyLines = wrapText(c, th.t(playing ? 'game.remote.leaveBodyPlaying' : 'game.remote.leaveBody'), w - 44);
      const h = 44 + bodyLines.length * 17 + 18 + 38 + 16;
      const dx = (DESIGN_W - w) / 2;
      const dy = (DESIGN_H - h) / 2 - 12;
      drawPanel(c, k, dx, dy, w, h, 22, 22);
      hit(api, 'online:leavePanel', dx, dy, w, h, noop);
      body(c, 14, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.remote.leaveTitle'), dx + w / 2, dy + 28);
      body(c, 11.5, 700);
      c.fillStyle = k.MUTED;
      let ty2 = dy + 46;
      for (const line of bodyLines) {
        c.fillText(line, dx + w / 2, ty2 + 8);
        ty2 += 17;
      }
      const dby = dy + h - 16 - 38;
      const bw2 = (w - 32 - 10) / 2;
      drawBtn(c, k, dx + 16, dby, bw2, 38, th.t('game.remote.leaveStay'), 'ghost', true, 12);
      hit(api, 'online:leaveStay', dx + 16, dby, bw2, 38, () => {
        onlineLeaveOpen = false;
        host.requestRender();
      });
      drawBtn(c, k, dx + 16 + bw2 + 10, dby, bw2, 38, th.t('game.exit.leave'), 'primary', true, 12);
      hit(api, 'online:leaveGo', dx + 16 + bw2 + 10, dby, bw2, 38, () => leaveOnlineAndExit());
    }
    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /* ====================================================================== *
   * 对局整屏（顶栏 / 回合条 / 页签 / 内容 / 底部行动条 / 弹层）
   * ====================================================================== */

  function attnTabOf(g: GridPlayerView): TabId | null {
    const sheet = autoSheetFor(g, session.selfId);
    if (!sheet || overlay) return null;
    if (sheet === 'discardFuel') return 'fuel';
    if (sheet === 'power') return 'company';
    return 'plants';
  }

  function turnInfoOf(g: GridPlayerView): { text: string; mine: boolean; dot: string; hint: string } {
    const active = g.activePlayerId;
    const hint = phaseHintOf(gtheme, g);
    if (!active) return { text: gtheme.t('top.settling'), mine: false, dot: gtheme.data.playerColors[0] || '#888', hint };
    if (active === session.selfId) return { text: gtheme.t('top.yourTurn'), mine: true, dot: gtheme.playerColor(seatOf(g, active)), hint };
    const name = playerNameOf(g, active) || '…';
    const auto = session.isBot(active) || autoPilot;
    const text = gtheme.t('top.waiting', { player: name }) + (auto ? gtheme.t('top.autoSuffix') : '');
    return { text, mine: false, dot: gtheme.playerColor(seatOf(g, active)), hint };
  }

  function renderGame(api: GameSlotApi): void {
    syncView();
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const vp = host.getViewport();
    const f = api.layout.frame;
    lastFrame = { s: f.s, ox: f.ox, oy: f.oy };
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    if (DEBUG) debugHits = [];
    tapZones = [];
    contentRect = null;
    mapRect = null;
    mapInfo = null;
    c.save();
    hit(api, 'game:block', vx, vy, vw, vh, noop);

    if (session.ended) {
      renderResult(api, vx, vy, vw, vh);
      if (toast) drawToast(c, k, toast.msg, api.layout, api.layout.usableBottom - 8);
      c.restore();
      return;
    }
    const v = session.view;
    if (!v || !Array.isArray(v.players)) {
      c.restore();
      return;
    }
    const me = v.players.find((p) => p.id === session.selfId) || v.players[0];
    const tb = api.layout.topbar;

    /* ---------- 顶栏 ---------- */
    drawBackCircle(c, k, tb.y, api, 'game:back', () => {
      overlay = { kind: 'exit' };
      host.requestRender();
    });
    // 右侧工具钮整体收在微信胶囊左侧（设计坐标最右 286）
    const chatCx = 274;
    const logCx = 246;
    const rulesRight = logCx - 13 - 4;
    // 规则 chip
    const rulesTxt = th.t('rules.btn');
    body(c, 10.2, 900);
    const rulesW = Math.max(34, c.measureText(rulesTxt).width + 14);
    const rulesX = rulesRight - rulesW;
    const rulesY = tb.y + 9;
    const rulesH = 26;
    fillRRon(c, rulesX, rulesY, rulesW, rulesH, rulesH / 2, accentSoft(k));
    strokeRRon(c, rulesX + 0.75, rulesY + 0.75, rulesW - 1.5, rulesH - 1.5, rulesH / 2 - 0.75, mixHex(k.ACCENT, 46, k.S), 1.4);
    c.fillStyle = accentDark(k);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, rulesTxt, rulesW - 8), rulesX + rulesW / 2, tb.y + 22.4);
    hit(api, 'sheet:rules', rulesX, rulesY, rulesW, rulesH, () => {
      overlay = { kind: 'rules' };
      host.requestRender();
    });
    // 记录
    drawCheckBtn(c, k, logCx, tb.y + 22, 13, 'menu');
    hit(api, 'sheet:log', logCx - 13, tb.y + 9, 26, 26, () => {
      overlay = { kind: 'log' };
      logScroll = 0;
      host.requestRender();
    });
    // 聊天
    drawCheckBtn(c, k, chatCx, tb.y + 22, 13, 'chat');
    hit(api, 'chat:toggle', chatCx - 13, tb.y + 9, 26, 26, () => toggleChat());

    const titleMax = Math.max(96, rulesX - 54 - 6);
    body(c, 13.2, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const titleLine = `${th.t('top.round', { round: v.round })} · ${phaseLabelOf(th, v.phase)}`;
    c.fillText(ellipsize(c, titleLine, titleMax), 54, tb.y + 15);
    body(c, 9.8, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    const subLine = `${th.t(`step.${v.step}`)} · ${th.t('top.players', { n: v.players.length })}`;
    c.fillText(ellipsize(c, subLine, titleMax), 54, tb.y + 33);

    /* ---------- 回合条 ---------- */
    const turnY = tb.y + 44 + 5;
    const turnH = 34;
    const ti = turnInfoOf(v);
    fillRRon(c, 14, turnY, 362, turnH, turnH / 2, ti.mine ? accentSoft(k) : mixHex(k.S, 92, k.ALT));
    strokeRRon(c, 14.75, turnY + 0.75, 360.5, turnH - 1.5, turnH / 2 - 0.75, ti.mine ? mixHex(k.ACCENT, 56, k.S) : mixHex(k.MUTED, 22, k.S), ti.mine ? 1.8 : 1.4);
    circle(c, 30, turnY + turnH / 2, 4.6, ti.dot, rgba(k.S, 0.9), 1.2);
    body(c, 11.2, 900);
    const turnMaxW = 362 - 24 - 56;
    const turnShown = ellipsize(c, ti.text, turnMaxW);
    c.fillStyle = ti.mine ? accentDark(k) : k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(turnShown, 41, turnY + turnH / 2 + 0.3);
    const tw = c.measureText(turnShown).width;
    const hintFull = ` · ${ti.hint}`;
    body(c, 10, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, hintFull, turnMaxW - tw), 41 + tw, turnY + turnH / 2 + 0.4);
    // 计时 pill
    const secLeft = selfSecondsLeft();
    const urgent = ti.mine && myTurnActive && secLeft <= 10;
    const pillW = 50;
    const pillH = 22;
    const pillX = 14 + 362 - 7 - pillW;
    const pillY = turnY + (turnH - pillH) / 2;
    fillRRon(c, pillX, pillY, pillW, pillH, pillH / 2, urgent ? dangerSoft(k) : rgba(k.ALT, 0.92));
    strokeRRon(c, pillX + 0.7, pillY + 0.7, pillW - 1.4, pillH - 1.4, pillH / 2 - 0.7, urgent ? k.DANGER : mixHex(k.MUTED, 24, k.S), 1.3);
    drawIconOn(c, 'clock', pillX + 13, pillY + pillH / 2, 11, urgent ? k.DANGER : k.TEXT);
    body(c, 10.8, 900);
    c.fillStyle = urgent ? k.DANGER : k.TEXT;
    c.textAlign = 'left';
    c.fillText(formatClock(secLeft), pillX + 21, pillY + pillH / 2 + 0.4);

    let cursorY = turnY + turnH + 6;

    /* ---------- 托管条 ---------- */
    if (autoPilot) {
      const ah = 30;
      fillRRon(c, 14, cursorY, 362, ah, ah / 2, mixHex(k.ACCENT, 28, k.S));
      strokeRRon(c, 14.75, cursorY + 0.75, 360.5, ah - 1.5, ah / 2 - 0.75, mixHex(k.ACCENT, 60, k.S), 1.5);
      circle(c, 31, cursorY + ah / 2, 10, mixHex(k.ACCENT, 22, k.S), mixHex(k.ACCENT, 50, k.S), 1.4);
      drawIconOn(c, 'sparkle', 31, cursorY + ah / 2, 11, accentDark(k));
      body(c, 11, 900);
      const dots = '.'.repeat(1 + (Math.floor(Date.now() / 380) % 3));
      const backTxt = th.t('auto.return');
      const backW = Math.max(62, c.measureText(backTxt).width + 24);
      const backX = 14 + 362 - 4 - backW;
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.fillText(ellipsize(c, `${th.t('auto.banner')}${dots}`, backX - 46), 46, cursorY + ah / 2 + 0.3);
      drawMiniBtn(c, k, backX, cursorY + (ah - 22) / 2, backW, 22, backTxt, 'primary', true, 10.4);
      hit(api, 'auto:back', backX, cursorY + (ah - 22) / 2, backW, 22, () => resumeControl());
      cursorY += ah + 6;
    }

    /* ---------- 四页签 ---------- */
    const tabY = cursorY;
    const tabX = 14;
    const tabW = 362;
    const tabH = 46;
    const attn = attnTabOf(v);
    const gapT = k.CLASSIC ? 4 : 5;
    const eachW = (tabW - gapT * (TABS.length - 1)) / TABS.length;
    if (k.CLASSIC) {
      // 经典：深木色页签条 + 奶油选中页签
      fillRRon(c, tabX, tabY, tabW, tabH, 15, '#4b3a28');
      strokeRRon(c, tabX + 0.75, tabY + 0.75, tabW - 1.5, tabH - 1.5, 14.25, '#2c2117', 2.2);
      strokeRRon(c, tabX + 2.6, tabY + 2.6, tabW - 5.2, tabH - 5.2, 12.4, 'rgba(240,223,190,0.14)', 1);
    }
    for (let i = 0; i < TABS.length; i++) {
      const tdef = TABS[i];
      const tx = tabX + i * (eachW + gapT);
      const on = tab === tdef.id;
      const look = tabLookOf(tdef.id, k.CLASSIC);
      if (k.CLASSIC) {
        if (on) {
          fillRRon(c, tx, tabY + 4, eachW, tabH - 8, 10, look.actBg);
          strokeRRon(c, tx + 0.75, tabY + 4.75, eachW - 1.5, tabH - 9.5, 9.25, look.actBorder, 1.6);
        } else if (i > 0) {
          c.save();
          c.strokeStyle = 'rgba(240,223,190,0.2)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(tx - gapT / 2, tabY + 13);
          c.lineTo(tx - gapT / 2, tabY + tabH - 13);
          c.stroke();
          c.restore();
        }
        const col = on ? look.actFg : look.fg;
        drawTabGlyph(c, tdef.id, tx + eachW / 2, tabY + 18.5, 14, col);
        body(c, 9.8, on ? 900 : 700);
        c.fillStyle = col;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.t(tdef.labelKey), eachW - 6), tx + eachW / 2, tabY + 35.5);
        if (attn === tdef.id) circle(c, tx + eachW / 2 + 18, tabY + 11.5, 3.6, k.DANGER, on ? look.actBg : look.bg, 1.1);
      } else {
        // 猫主题：四张独立的柔彩圆角页签卡（选中 = 抬起的亮色卡 + 描边 + 星点）
        const by = tabY + (on ? 0 : 2);
        const bh = tabH - (on ? 0 : 4);
        if (on) {
          c.save();
          c.shadowColor = rgba(k.TEXT, 0.18);
          c.shadowBlur = 9;
          c.shadowOffsetY = 2.5;
          fillRRon(c, tx, by, eachW, bh, 14, look.actBg);
          c.restore();
          strokeRRon(c, tx + 1, by + 1, eachW - 2, bh - 2, 13, look.actBorder, 1.7);
          strokeRRon(c, tx + 3.6, by + 3.6, eachW - 7.2, bh - 7.2, 10.6, 'rgba(255,255,255,0.85)', 1.1);
        } else {
          fillRRon(c, tx, by, eachW, bh, 14, look.bg);
          strokeRRon(c, tx + 0.75, by + 0.75, eachW - 1.5, bh - 1.5, 13.25, look.border, 1.2);
        }
        const col = look.actFg;
        drawTabGlyph(c, tdef.id, tx + eachW / 2, by + 15.5, 15, col);
        body(c, 9.8, on ? 900 : 800);
        c.fillStyle = col;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.t(tdef.labelKey), eachW - 6), tx + eachW / 2, by + 33);
        if (attn === tdef.id) circle(c, tx + eachW / 2 + 19, by + 9.5, 3.6, k.DANGER, on ? look.actBg : look.bg, 1.1);
        if (on) drawIconOn(c, 'sparkle', tx + 8.5, by + 9, 7, look.actBorder);
      }
      const tid = tdef.id;
      hit(api, `tab:${tid}`, tx, k.CLASSIC ? tabY + 4 : tabY, eachW, k.CLASSIC ? tabH - 8 : tabH, () => {
        if (tab === tid) return;
        tab = tid;
        if (tid === 'map') tabScroll = { ...tabScroll, map: 0 };
        host.requestRender();
      });
    }

    /* ---------- 内容区 ---------- */
    const contentY = tabY + tabH + 6;
    const footH = 50;
    const btnY = api.layout.usableBottom - 10 - footH;
    const contentH = Math.max(120, btnY - 8 - contentY);
    const cRect: Rect = { x: 14, y: contentY, w: 362, h: contentH };
    contentRect = cRect;
    drawPanel(c, k, cRect.x, cRect.y, cRect.w, cRect.h, 20, 20);

    if (tab === 'map') {
      renderMapTab(api, k, v, me, cRect);
    } else {
      const cur = Math.min(tabScroll[tab] || 0, contentMaxScroll);
      c.save();
      rrPathOn(c, cRect.x + 1, cRect.y + 1, cRect.w - 2, cRect.h - 2, 19);
      c.clip();
      c.translate(0, -cur);
      let usedH = 0;
      if (tab === 'plants') usedH = renderPlantsTab(api, k, v, me, cRect, cur);
      else if (tab === 'fuel') usedH = renderFuelTab(api, k, v, me, cRect, cur);
      else usedH = renderCompanyTab(api, k, v, me, cRect, cur);
      contentMaxScroll = Math.max(0, usedH + 12 - cRect.h);
      if ((tabScroll[tab] || 0) > contentMaxScroll) tabScroll[tab] = contentMaxScroll;
      c.restore();
      if (contentMaxScroll > 0) {
        const trackH = cRect.h - 16;
        const thumbH = Math.max(30, trackH * (cRect.h / (cRect.h + contentMaxScroll)));
        const thumbY = cRect.y + 8 + (trackH - thumbH) * ((tabScroll[tab] || 0) / contentMaxScroll);
        fillRRon(c, cRect.x + cRect.w - 5.5, cRect.y + 8, 3, trackH, 1.5, rgba(k.MUTED, 0.14));
        fillRRon(c, cRect.x + cRect.w - 5.5, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.4));
      }
    }

    /* ---------- 阶段横幅 ---------- */
    if (banner) {
      body(c, 12.2, 900);
      const bt = ellipsize(c, banner.text, 320);
      const bw = Math.min(344, c.measureText(bt).width + 34);
      const bh = 30;
      const bx = (DESIGN_W - bw) / 2;
      const by = contentY + 8;
      c.save();
      c.shadowColor = rgba('#000000', 0.25);
      c.shadowBlur = 10;
      c.shadowOffsetY = 3;
      fillRRon(c, bx, by, bw, bh, bh / 2, mixHex(goldColor(), 24, k.S));
      c.restore();
      strokeRRon(c, bx + 0.8, by + 0.8, bw - 1.6, bh - 1.6, bh / 2 - 0.8, goldColor(), 1.6);
      c.fillStyle = k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(bt, DESIGN_W / 2, by + bh / 2 + 0.4);
    }

    /* ---------- 底部行动条 ---------- */
    const myTurn = session.isSelfTurn();
    const footX = 24;
    const footW = DESIGN_W - 48;
    const drawFootBtn = (id: string, label: string, variant: 'primary' | 'ghost' | 'soft', enabled: boolean, fn: () => void, x0 = footX, w0 = footW): void => {
      drawBtn(c, k, x0, btnY, w0, footH, label, variant, enabled, 14.5);
      hit(api, id, x0, btnY, w0, footH, () => fn());
    };
    const waitingBar = (text: string): void => {
      fillRRon(c, footX, btnY, footW, footH, 16, rgba(k.ALT, 0.86));
      strokeRRon(c, footX + 0.75, btnY + 0.75, footW - 1.5, footH - 1.5, 15.25, mixHex(k.MUTED, 18, k.S), 1.4);
      body(c, 13, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, text, footW - 30), DESIGN_W / 2, btnY + footH / 2 + 0.4);
    };

    if (!myTurn) {
      const active = v.activePlayerId;
      if (!active) waitingBar(th.t('top.settling'));
      else {
        const name = playerNameOf(v, active) || '…';
        if (session.isBot(active) || autoPilot) waitingBar(th.t('top.waitingBot', { player: name }));
        else waitingBar(th.t('top.waitingAction', { player: name, phase: phaseLabelOf(th, v.phase) }));
      }
    } else if (v.phase === 'AUCTION') {
      const a = v.auction;
      if (!a) {
        drawFootBtn('sheet:nominate', th.t('auction.nominate'), 'primary', true, () => {
          nomPlant = null;
          bidValue = 0;
          overlay = { kind: 'nominate' };
          host.requestRender();
        });
      } else if (a.currentBidder === session.selfId) {
        const minB = a.highestBid + 1;
        const openBid = (): void => {
          bidValue = Math.max(minB, Math.min(me.money, Math.max(minB, bidValue || minB)));
          overlay = { kind: 'bid' };
          host.requestRender();
        };
        drawFootBtn('sheet:bid', th.t('auction.bid'), 'primary', true, openBid, footX, 210);
        drawFootBtn('sheet:bidPass', th.t('auction.bidPass'), 'ghost', true, openBid, footX + 218, footW - 218);
      } else {
        waitingBar(th.t('auction.waitingOthers', { player: playerNameOf(v, a.currentBidder) || '…' }));
      }
    } else if (v.phase === 'AUCTION_DISCARD') {
      drawFootBtn('sheet:discardPlant', th.t('discard.plantBtn'), 'primary', true, () => {
        discardPick = null;
        overlay = { kind: 'discardPlant' };
        host.requestRender();
      });
    } else if (v.phase === 'DISCARD_FUEL') {
      drawFootBtn('sheet:discardFuel', th.t('discard.fuelBtn'), 'primary', true, () => {
        overlay = { kind: 'discardFuel' };
        host.requestRender();
      });
    } else if (v.phase === 'BUY_FUEL') {
      drawFootBtn('act:endBuy', th.t('fuel.end'), 'ghost', true, () => act({ type: 'END_BUY' }));
    } else if (v.phase === 'BUILD') {
      drawFootBtn('act:endBuild', th.t('build.end'), 'ghost', true, () => act({ type: 'END_BUILD' }));
    } else if (v.phase === 'BUREAUCRACY') {
      drawFootBtn('sheet:power', th.t('power.title'), 'primary', true, () => {
        powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber);
        overlay = { kind: 'power' };
        host.requestRender();
      });
    }

    /* ---------- 弹层 / 聊天 / 弹幕 / Toast ---------- */
    if (overlay) drawOverlaySheet(api, k, v, me, vx, vy, vw, vh);
    if (chatOpen) drawChatPanel(c, th, k, api);
    if (!chatOpen) drawDanmaku(c, api, k, v);
    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 8);
    c.restore();
  }

  /* ====================================================================== *
   * 结算页
   * ====================================================================== */

  function renderResult(api: GameSlotApi, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const v = session.view;
    const tb = api.layout.topbar;
    const list: GridRankingEntry[] = ((session.rankings || (v && v.rankings) || []) as GridRankingEntry[])
      .slice()
      .sort((a, b) => a.rank - b.rank || (a.details ? a.details.seat : 0) - (b.details ? b.details.seat : 0));
    const topSafe = tb.y;

    /* 背景：主题底图 + 柔光渐变 + 撒花纸屑 */
    const bg = images[th.backgroundPath()];
    if (bg) drawCoverOn(c, bg, vx, vy, vw, vh);
    const bgG = c.createLinearGradient(0, vy, 0, vy + 420);
    if (k.CLASSIC) {
      bgG.addColorStop(0, 'rgba(248,236,210,0.9)');
      bgG.addColorStop(1, 'rgba(244,228,196,0.88)');
    } else {
      bgG.addColorStop(0, 'rgba(255,243,232,0.92)');
      bgG.addColorStop(0.55, 'rgba(253,228,235,0.9)');
      bgG.addColorStop(1, 'rgba(250,220,218,0.9)');
    }
    c.fillStyle = bgG;
    c.fillRect(vx, vy, vw, vh);
    // 纸屑 / 爱心 / 星星（固定伪随机，避免跳动）
    const confettiCols = k.CLASSIC
      ? ['#c9983a', '#b4553f', '#7d9450', '#3c6da4', '#b06a33']
      : ['#f7a8bb', '#ffd27d', '#a8dcc0', '#9fc4f0', '#f6b3d0', '#f8c9a0'];
    const conf: Array<{ x: number; y: number; s: number; r: number; col: string; kind: number }> = [];
    {
      let seed = 20260909;
      const rnd = (): number => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      for (let i = 0; i < 26; i++) {
        conf.push({
          x: rnd() * DESIGN_W,
          y: topSafe + 10 + rnd() * 470,
          s: 6 + rnd() * 7,
          r: rnd() * Math.PI,
          col: confettiCols[Math.floor(rnd() * confettiCols.length)],
          kind: Math.floor(rnd() * 3),
        });
      }
    }
    for (const p of conf) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      if (p.kind === 0) {
        fillRRon(c, -p.s / 2, -p.s / 4, p.s, p.s / 2, p.s / 4, rgba(p.col, 0.8));
      } else if (p.kind === 1) {
        drawIconOn(c, k.CLASSIC ? 'star' : 'heart', 0, 0, p.s * 1.5, rgba(p.col, 0.85));
      } else {
        drawIconOn(c, 'sparkle', 0, 0, p.s * 1.4, rgba(p.col, 0.9));
      }
      c.restore();
    }

    const CX = 20;
    const CW = DESIGN_W - 40;
    const roundNo = v && typeof v.round === 'number' ? v.round : 0;

    let y = topSafe + 10;
    const trophy = images[th.decorPath('trophy')];
    if (trophy) drawContain(c, trophy, DESIGN_W / 2 - 36, y, 72, 72);
    else drawIconOn(c, 'star', DESIGN_W / 2, y + 36, 52, goldColor());
    y += 72;

    body(c, 27, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('result.title'), DESIGN_W / 2, y + 16);
    drawIconOn(c, k.CLASSIC ? 'star' : 'heart', DESIGN_W / 2 - 74, y + 16, 13, k.CLASSIC ? goldColor() : mixHex(k.PRIMARY, 70, '#FFFFFF'));
    drawIconOn(c, k.CLASSIC ? 'star' : 'heart', DESIGN_W / 2 + 74, y + 16, 13, k.CLASSIC ? goldColor() : mixHex(k.PRIMARY, 70, '#FFFFFF'));
    y += 36;
    body(c, 11.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.t('result.sub', { round: roundNo }), CW - 20), DESIGN_W / 2, y + 6);
    y += 22;

    const cardH = 78;
    const cardGap = 12;
    const n = Math.max(1, list.length);
    const footH = 48;
    const btnBackY = api.layout.usableBottom - 12 - footH;
    const btnAgainY = btnBackY - 10 - footH;
    const maxCardsBottom = btnAgainY - 12;
    const availForCards = Math.max(140, maxCardsBottom - y);
    const fitCardH = Math.min(cardH, Math.floor((availForCards - (n - 1) * cardGap) / n));
    const rankHex = ['#E8A92E', '#8FA2B4', '#D18B5C', '#C49A78'];

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const cy = y + i * (fitCardH + cardGap);
      const first = r.rank === 1;
      const cx0 = CX + (first ? 4 : 8);
      const cw0 = CW - (first ? 8 : 16);
      c.save();
      if (first) {
        c.shadowColor = rgba(goldColor(), 0.5);
        c.shadowBlur = 18;
        c.shadowOffsetY = 4;
      }
      fillRRon(c, cx0, cy, cw0, fitCardH, 20, first ? mixHex(goldColor(), 13, k.S) : k.CLASSIC ? rgba(k.S, 0.96) : '#FFFCF7');
      c.restore();
      strokeRRon(c, cx0 + 1, cy + 1, cw0 - 2, fitCardH - 2, 19, first ? goldColor() : k.CLASSIC ? mixHex(k.MUTED, 28, k.S) : mixHex(k.PRIMARY, 20, k.S), first ? 2.6 : 1.5);

      const midY = cy + fitCardH / 2;
      // 名次徽章（左）
      const rkx = cx0 + 24;
      if (first) {
        // 皇冠
        c.save();
        c.fillStyle = goldColor();
        c.beginPath();
        c.moveTo(rkx - 12, midY + 7);
        c.lineTo(rkx - 15, midY - 8);
        c.lineTo(rkx - 6, midY - 2);
        c.lineTo(rkx, midY - 12);
        c.lineTo(rkx + 6, midY - 2);
        c.lineTo(rkx + 15, midY - 8);
        c.lineTo(rkx + 12, midY + 7);
        c.closePath();
        c.fill();
        fillRRon(c, rkx - 12, midY + 5, 24, 4, 2, '#C98B1E');
        c.restore();
      } else {
        const rc = rankHex[Math.min(r.rank - 1, rankHex.length - 1)] || rankHex[3];
        circle(c, rkx, midY, 12, rc, mixHex(rc, 62, '#5b4636'), 1.4);
        circle(c, rkx, midY, 9.2, undefined, 'rgba(255,255,255,0.55)', 1.1);
        body(c, 12.5, 900);
        c.fillStyle = '#FFFFFF';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(r.rank), rkx, midY + 0.6);
      }
      // 头像（大圆 + 玩家色双环）
      const rr = Math.min(23, fitCardH * 0.32);
      const acx = cx0 + 62;
      const pv = v && Array.isArray(v.players) ? v.players.find((p) => p.id === r.playerId) : null;
      const plName = (pv && pv.nickname) || session.playerName(r.playerId) || '';
      const seat = r.details && typeof r.details.seat === 'number' ? r.details.seat : pv ? pv.seat : 0;
      circle(c, acx, midY, rr + 3, th.playerSoft(seat), th.playerColor(seat), 2.2);
      drawAvatarDisc(c, k, acx, midY, rr - 1, '', plName, th.playerSoft(seat), th.playerColor(seat));

      // 分数与单位（右）
      const scoreTxt = String(r.score != null ? r.score : r.details ? r.details.powered : 0);
      body(c, 26, 900);
      const scoreW = c.measureText(scoreTxt).width;
      body(c, 11, 900);
      const unitW = c.measureText(th.scoreUnit).width;
      const sealR = 13;
      const sealCx = cx0 + cw0 - 14 - sealR;
      const scoreRight = sealCx - sealR - 10;
      const unitX = scoreRight - unitW;
      const numX = unitX - 4;
      const scCol = first ? '#D89A24' : r.rank === 2 ? (k.CLASSIC ? '#3c6da4' : '#4F8FD6') : k.CLASSIC ? '#a93c2c' : '#E2648C';
      body(c, 26, 900);
      c.fillStyle = scCol;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(scoreTxt, numX, midY + 0.5);
      body(c, 11, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(th.scoreUnit, unitX, midY + 5.5);
      // 名次印章（最右）
      const sealCol = first ? '#E8A92E' : r.rank === 2 ? '#6FB3A8' : '#E88FA8';
      circle(c, sealCx, midY, sealR, sealCol, mixHex(sealCol, 58, '#5b4636'), 1.4);
      circle(c, sealCx, midY, sealR - 3.4, undefined, 'rgba(255,255,255,0.6)', 1.1);
      drawIconOn(c, 'star', sealCx, midY, 12, '#FFF8E4');

      // 名字与明细
      const nx = acx + rr + 4 + 10;
      const textMax = Math.max(40, numX - scoreW - 12 - nx);
      body(c, 15.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const shownName = ellipsize(c, plName + (r.playerId === session.selfId ? ` ${th.t('game.you')}` : ''), textMax);
      c.fillText(shownName, nx, midY - 10);
      body(c, 9.8, 700);
      c.fillStyle = k.MUTED;
      const detail = r.details ? th.t('result.rankDetail', { cities: r.details.cities, money: r.details.money, plants: r.details.plantCount }) : '';
      c.fillText(ellipsize(c, detail, textMax), nx, midY + 10.5);
    }

    // 结算说明
    if (btnAgainY - 20 > y + n * (fitCardH + cardGap) - cardGap) {
      body(c, 9.4, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, th.t('result.note'), CW), DESIGN_W / 2, Math.min(btnAgainY - 14, y + n * (fitCardH + cardGap) + 4));
    }

    const isOnline = !!onlineSession;
    const isHost = !!(onlineRoom && onlineRoom.isHost);
    if (isOnline && !isHost) {
      fillRRon(c, 24, btnAgainY, DESIGN_W - 48, footH, footH / 2, rgba(k.ALT, 0.86));
      strokeRRon(c, 24.75, btnAgainY + 0.75, DESIGN_W - 49.5, footH - 1.5, footH / 2 - 0.75, mixHex(k.MUTED, 18, k.S), 1.4);
      body(c, 13.5, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.remote.againWait'), DESIGN_W / 2, btnAgainY + footH / 2 + 0.4);
      hit(api, 'result:again', 24, btnAgainY, DESIGN_W - 48, footH, noop);
    } else {
      drawBtn(c, k, 24, btnAgainY, DESIGN_W - 48, footH, th.t('result.again'), 'primary', true, 15);
      hit(api, 'result:again', 24, btnAgainY, DESIGN_W - 48, footH, () => playAgain());
    }
    drawBtn(c, k, 24, btnBackY, DESIGN_W - 48, footH, th.t('result.back'), 'ghost', true, 15);
    hit(api, 'result:back', 24, btnBackY, DESIGN_W - 48, footH, () => {
      if (isOnline) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  /* ====================================================================== *
   * 四页签：电厂 / 燃料 / 公司 / 地图
   * ====================================================================== */

  function drawSecHead(c: any, th: GridTheme, k: Tok, x: number, y: number, w: number, label: string, right?: string, glyph: string = 'sparkle'): number {
    const cy = y + 10;
    // 小圆徽 + 图标
    circle(c, x + 10, cy, 10, k.CLASSIC ? mixHex(k.ACCENT, 24, k.S) : '#FDEFE0', k.CLASSIC ? mixHex(k.ACCENT, 50, k.S) : '#F2D2B2', 1.1);
    if (glyph === 'plants' || glyph === 'fuel' || glyph === 'map' || glyph === 'company') {
      drawTabGlyph(c, glyph, x + 10, cy, 11, accentDark(k));
    } else {
      drawIconOn(c, glyph === 'users' ? 'users' : glyph === 'heart' ? 'heart' : 'sparkle', x + 10, cy, 10.5, accentDark(k));
    }
    const rightW = right ? Math.min(190, (() => { body(c, 9.6, 700); return c.measureText(right).width + 8; })()) : 0;
    body(c, 12.4, 900);
    const labelShown = ellipsize(c, label, Math.max(50, w - 24 - 32 - rightW));
    const labelW = c.measureText(labelShown).width;
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(labelShown, x + 25, cy + 0.6);
    const dx = x + 25 + labelW + 8;
    if (k.CLASSIC) {
      c.save();
      c.fillStyle = goldColor();
      c.beginPath();
      c.moveTo(dx + 4, cy - 4);
      c.lineTo(dx + 8, cy);
      c.lineTo(dx + 4, cy + 4);
      c.lineTo(dx, cy);
      c.closePath();
      c.fill();
      c.restore();
    } else {
      drawIconOn(c, 'heart', dx + 4, cy, 9, mixHex(k.PRIMARY, 60, k.S));
    }
    const lineX0 = dx + 14;
    const lineX1 = x + w - rightW - 4;
    if (lineX1 - lineX0 > 14) {
      c.save();
      c.strokeStyle = k.CLASSIC ? rgba(k.ACCENT, 0.42) : rgba(k.PRIMARY, 0.3);
      c.lineWidth = 1.1;
      if (!k.CLASSIC) c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(lineX0, cy);
      c.lineTo(lineX1, cy);
      c.stroke();
      c.restore();
    }
    if (right) {
      body(c, 9.6, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, right, Math.max(20, rightW - 4)), x + w, cy + 0.4);
    }
    return y + 25;
  }

  function drawEmptyLine(c: any, k: Tok, text: string, x: number, y: number, w: number, h: number): void {
    fillRRon(c, x, y, w, h, 12, rgba(k.ALT, 0.5));
    body(c, 10.4, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, text, w - 16), x + w / 2, y + h / 2 + 0.4);
  }

  /* ---------- 电厂页 ---------- */

  function renderPlantsTab(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, cRect: Rect, scrollY: number): number {
    const c = api.ctx;
    const th = gtheme;
    const X = cRect.x + 12;
    const W = cRect.w - 24;
    const zHit = (id: string, x: number, y0: number, w: number, h: number, fn: () => void): void => zone(id, x, y0 - scrollY, w, h, fn);
    let y = cRect.y + 12;
    const myTurn = session.isSelfTurn();
    const canNominate = myTurn && v.phase === 'AUCTION' && !v.auction;
    const single = isSingleRowOf(v);

    // 拍卖条
    if (v.auction) {
      const a = v.auction;
      const bh = 36;
      fillRRon(c, X, y, W, bh, 16, accentSoft(k));
      strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, bh - 1.6, 15.2, mixHex(k.ACCENT, 48, k.S), 1.6);
      const pulse = 3.6 + Math.sin(Date.now() / 260) * 1.1;
      circle(c, X + 17, y + bh / 2, pulse + 2.6, rgba(k.PRIMARY, 0.22));
      circle(c, X + 17, y + bh / 2, pulse, k.PRIMARY);
      // 竞拍顺序圆点
      const ring = a.ring || [];
      let ringX = X + W - 12;
      for (let i = ring.length - 1; i >= 0; i--) {
        const pid = ring[i];
        const seat = seatOf(v, pid);
        const isHigh = pid === a.highestBidder;
        if (isHigh) circle(c, ringX - 5, y + bh / 2, 7.6, undefined, th.playerColor(seat), 1.8);
        circle(c, ringX - 5, y + bh / 2, 4.6, th.playerColor(seat), rgba(k.S, 0.9), 1.1);
        ringX -= 16;
      }
      const ringLeft = ringX - 4;
      body(c, 11.2, 900);
      const l1 = th.t('plants.bidBar', { plant: a.plantNumber });
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const maxW = Math.max(40, ringLeft - (X + 30));
      const l1Shown = ellipsize(c, l1, maxW);
      c.fillText(l1Shown, X + 30, y + bh / 2 + 0.3);
      const l1w = c.measureText(l1Shown).width;
      body(c, 10, 700);
      c.fillStyle = k.TEXT;
      const l2 = ` · ${th.t('plants.bidHigh', { bid: a.highestBid, player: playerNameOf(v, a.highestBidder) || th.t('game.you') })}`;
      c.fillText(ellipsize(c, l2, Math.max(0, maxW - l1w)), X + 30 + l1w, y + bh / 2 + 0.4);
      y += bh + 10;
    }

    // 当前市场：4 张整卡面横排（阶段三单排时 3 列）
    const cur = curMarketOf(v);
    y = drawSecHead(
      c,
      th,
      k,
      X,
      y,
      W,
      th.t('plants.currentMarket') + (single ? th.t('plants.singleRow') : ''),
      single ? `${th.t('plants.singleRowSub', { n: v.market.length })} · ${th.t('plants.deckLeft', { n: v.deckCount })}` : th.t('plants.baseNote'),
      'plants',
    );
    const cols = single && cur.length > 4 ? 3 : Math.max(1, Math.min(4, cur.length || 1));
    const gap = 7;
    const cw = Math.floor(((W - gap * (cols - 1)) / cols) * 10) / 10;
    const ch = Math.round(cw * 1.245);
    const rows = Math.max(1, Math.ceil(cur.length / cols));
    for (let i = 0; i < cur.length; i++) {
      const num = cur[i];
      const col = i % cols;
      const rowI = Math.floor(i / cols);
      const px = X + col * (cw + gap);
      const py = y + rowI * (ch + gap);
      drawPlantCard(c, th, k, num, px, py, cw, ch, { selected: nomPlant === num && overlay?.kind === 'nominate' });
      if (canNominate) {
        const nom = v.hints.nominatablePlants.indexOf(num) >= 0;
        if (nom) {
          zHit(`zone:plant:${num}`, px, py, cw, ch, () => {
            nomPlant = num;
            bidValue = num;
            overlay = { kind: 'nominate' };
            host.requestRender();
          });
        }
      }
    }
    if (myTurn && v.phase === 'AUCTION' && !v.auction && v.phase2 && v.phase2.bought.indexOf(session.selfId) >= 0) {
      y += rows * (ch + gap) - gap + 4;
      body(c, 10, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.t('plants.wonNote'), W), X, y + 6);
      y += 16;
    } else {
      y += rows * (ch + gap) - gap + 10;
    }

    // 未来市场：一排 4 张略小的淡色卡
    if (!single) {
      y = drawSecHead(c, th, k, X, y, W, th.t('plants.futureMarket'), th.t('plants.futureNote'), 'sparkle');
      const fut = futMarketOf(v);
      const total = fut.length + (v.step3CardInMarket ? 1 : 0);
      const fcols = Math.max(1, Math.min(4, total));
      const colW = Math.floor(((W - gap * (fcols - 1)) / fcols) * 10) / 10;
      const fw = Math.round(colW * 0.9 * 10) / 10;
      const fch = Math.round(fw * 1.245);
      const frows = Math.max(1, Math.ceil(total / fcols));
      for (let i = 0; i < total; i++) {
        const col = i % fcols;
        const rowI = Math.floor(i / fcols);
        const px = X + col * (colW + gap) + (colW - fw) / 2;
        const py = y + rowI * (fch + 6);
        if (i < fut.length) drawPlantCard(c, th, k, fut[i], px, py, fw, fch, { dim: true });
        else drawStep3Card(c, th, k, px, py, fw, fch);
      }
      y += frows * (fch + 6) - 6 + 10;
    }

    // 我的烤炉
    y = drawSecHead(
      c,
      th,
      k,
      X,
      y,
      W,
      th.t('plants.myPlants'),
      `${th.t('plants.count', { n: me.plants.length, max: me.maxPlants })} · ${th.t('auction.cash', { n: me.money })}`,
      'heart',
    );
    const mine = me.plants.slice().sort((a, b) => a - b);
    if (!mine.length) {
      drawEmptyLine(c, k, th.t('plants.noPlants'), X, y, W, 40);
      y += 40 + 8;
    } else {
      for (const num of mine) {
        drawPlantRow(c, th, k, num, X, y, W, 48, { coinRight: num });
        y += 53;
      }
      y += 3;
    }

    // 对手
    const opps = v.players
      .filter((p) => p.id !== session.selfId)
      .slice()
      .sort((a, b) => a.seat - b.seat);
    y = drawSecHead(c, th, k, X, y, W, th.t('plants.opponents'), th.t('plants.publicInfo'), 'users');
    for (const p of opps) {
      const rh = 42;
      fillRRon(c, X, y, W, rh, 14, k.CLASSIC ? rgba(k.S, 0.92) : '#FFFBF5');
      strokeRRon(c, X + 0.7, y + 0.7, W - 1.4, rh - 1.4, 13.3, k.CLASSIC ? mixHex(k.MUTED, 26, k.S) : mixHex(k.PRIMARY, 16, k.S), 1.2);
      drawAvatarDisc(c, k, X + 22, y + rh / 2, 14, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
      body(c, 11.8, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nameShown = ellipsize(c, p.nickname, 92);
      c.fillText(nameShown, X + 43, y + rh / 2 + 0.4);
      // 右侧：金币在左、金额在右（与评审稿一致）
      body(c, 12, 900);
      const moneyTxt = String(p.money);
      const moneyW = c.measureText(moneyTxt).width;
      const moneyRight = X + W - 12;
      c.textAlign = 'right';
      c.fillText(moneyTxt, moneyRight, y + rh / 2 + 0.4);
      drawCoin(c, th, moneyRight - moneyW - 11, y + rh / 2, 15);
      const summaryRight = moneyRight - moneyW - 24;
      const nx2 = X + 43 + c.measureText(nameShown).width + 10;
      body(c, 9.8, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'right';
      c.fillText(
        ellipsize(c, th.t('plants.oppSummary', { plants: p.plants.length, capacity: totalCapacityOf(p.plants) }), Math.max(30, summaryRight - nx2)),
        summaryRight,
        y + rh / 2 + 0.4,
      );
      const pid = p.id;
      zHit(`zone:opp:${pid}`, X, y, W, rh, () => {
        overlay = { kind: 'opponent', playerId: pid };
        host.requestRender();
      });
      y += rh + 6;
    }

    return y - cRect.y;
  }

  /* ---------- 燃料页 ---------- */

  function renderFuelTab(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, cRect: Rect, scrollY: number): number {
    const c = api.ctx;
    const th = gtheme;
    const X = cRect.x + 12;
    const W = cRect.w - 24;
    const zHit = (id: string, x: number, y0: number, w: number, h: number, fn: () => void): void => zone(id, x, y0 - scrollY, w, h, fn);
    let y = cRect.y + 12;
    const myTurn = session.isSelfTurn();
    const myBuy = myTurn && v.phase === 'BUY_FUEL';

    y = drawSecHead(c, th, k, X, y, W, th.t('fuel.marketTitle'), th.t('fuel.marketNote'), 'fuel');

    // 整张市场卡：四行燃料（图标 + 名称/存量 + 单价/购买 + 价格走势 + 展开购买框）
    const cardBg = k.CLASSIC ? rgba(k.S, 0.95) : '#FFFBF5';
    const cardBd = k.CLASSIC ? mixHex(k.MUTED, 28, k.S) : mixHex(k.PRIMARY, 16, k.S);
    const blockHeights = FUEL_ORDER.map((f) => (!!fuelBuy && fuelBuy.fuel === f && myBuy ? 140 : 88));
    const cardH = 6 + blockHeights.reduce((a, b) => a + b, 0);
    fillRRon(c, X, y, W, cardH, 18, cardBg);
    strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, cardH - 1.6, 17.2, cardBd, 1.4);
    let fy = y + 6;
    const priceLabel = th.t('fuel.unitPrice', { n: '' }).trim();
    for (let fi = 0; fi < FUEL_ORDER.length; fi++) {
      const f = FUEL_ORDER[fi];
      const blockH = blockHeights[fi];
      const stock = v.fuelMarket[f] || 0;
      const price = v.fuelPrices[f];
      const opts = (v.hints.fuelBuyCost && v.hints.fuelBuyCost[f]) || [];
      const maxN = opts.length;
      const expanded = !!fuelBuy && fuelBuy.fuel === f && myBuy;
      const cnt = expanded && fuelBuy ? fuelBuy.count : 1;
      const fx = X + 12;
      const fw = W - 24;

      // 图标圆底
      const icx = fx + 22;
      const icy = fy + 28;
      circle(c, icx, icy, 21, th.fuelSoft(f), mixHex(th.fuelColor(f), 42, k.S), 1.5);
      drawFuelIcon(c, th, f, icx, icy, 32);
      body(c, 13.4, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.fuelLabel(f), fx + 52, fy + 20);
      body(c, 9.8, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(th.t('fuel.stock', { n: stock }), fx + 52, fy + 37.5);

      // 右侧：单价（标签 + 数字） + 购买胶囊
      const buyW = 50;
      const buyX = fx + fw - buyW;
      if (price === null || price === undefined) {
        body(c, 11.2, 900);
        c.fillStyle = k.DANGER;
        c.textAlign = 'right';
        c.fillText(th.t('fuel.outOfStock'), myBuy && stock > 0 ? buyX - 9 : fx + fw, fy + 28.4);
      } else {
        const numTxt = String(price);
        body(c, 13.6, 900);
        const nw = c.measureText(numTxt).width;
        c.fillStyle = k.TEXT;
        c.textAlign = 'right';
        const priceRight = myBuy && stock > 0 ? buyX - 9 : fx + fw;
        c.fillText(numTxt, priceRight, fy + 28.4);
        body(c, 9.4, 700);
        c.fillStyle = k.MUTED;
        c.fillText(ellipsize(c, priceLabel, 40), priceRight - nw - 4, fy + 28.8);
      }
      if (myBuy && stock > 0) {
        drawMiniBtn(c, k, buyX, fy + 16, buyW, 24, th.t('fuel.buy'), expanded ? 'soft' : 'primary', true, 10.4);
        zHit(`zone:fuelBuy:${f}`, buyX, fy + 12, buyW, 32, () => {
          if (fuelBuy && fuelBuy.fuel === f) {
            fuelBuy = null;
          } else if (maxN <= 0) {
            showToast(th.t('fuel.buyNotEnough'));
          } else {
            fuelBuy = { fuel: f, count: 1 };
          }
          host.requestRender();
        });
      }

      // 价格走势：标签 + 数字筹码（当前最便宜端高亮 + 指针）
      body(c, 9.2, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('fuel.trend'), fx, fy + 61.5);
      const track = fuelTrackOf(f, stock);
      const slotN = track.slots.length;
      const chipsX = fx + 54;
      const chipsW = fw - 54;
      const chipGap = 2.5;
      const chipW = Math.min(28, (chipsW - (slotN - 1) * chipGap) / slotN);
      const chipsTotal = slotN * chipW + (slotN - 1) * chipGap;
      const sx0 = chipsX + Math.max(0, (chipsW - chipsTotal) / 2);
      const chipY = fy + 51;
      const chipH = 21;
      for (let i = 0; i < slotN; i++) {
        const sl = track.slots[i];
        const bx = sx0 + i * (chipW + chipGap);
        const hot = sl.cheap || sl.count > 0;
        if (sl.cheap) {
          fillRRon(c, bx, chipY, chipW, chipH, 6, th.fuelSoft(f));
          strokeRRon(c, bx + 0.8, chipY + 0.8, chipW - 1.6, chipH - 1.6, 5.4, th.fuelColor(f), 1.8);
        } else if (sl.count > 0) {
          fillRRon(c, bx, chipY, chipW, chipH, 6, mixHex(th.fuelSoft(f), 62, k.S));
          strokeRRon(c, bx + 0.7, chipY + 0.7, chipW - 1.4, chipH - 1.4, 5.4, mixHex(th.fuelColor(f), 40, k.S), 1.2);
        } else {
          fillRRon(c, bx, chipY, chipW, chipH, 6, k.CLASSIC ? rgba(k.S, 0.6) : rgba(k.ALT, 0.55));
          strokeRRon(c, bx + 0.7, chipY + 0.7, chipW - 1.4, chipH - 1.4, 5.4, mixHex(k.MUTED, 20, k.S), 1);
        }
        body(c, Math.max(8.4, Math.min(9.8, chipW * 0.46)), 900);
        c.fillStyle = hot ? k.TEXT : k.MUTED;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(sl.price), bx + chipW / 2, chipY + chipH / 2 + 0.4);
        if (sl.cheap) circle(c, bx + chipW / 2, chipY + chipH + 4.6, 2.2, th.fuelColor(f));
      }
      void track.per;

      // 展开的购买步进框（虚线边奶油底）
      if (expanded && fuelBuy) {
        const bx0 = fx;
        const by0 = fy + 78;
        const bw0 = fw;
        const bh0 = 50;
        fillRRon(c, bx0, by0, bw0, bh0, 14, k.CLASSIC ? rgba(k.ALT, 0.55) : '#FDF3E3');
        c.save();
        c.setLineDash([5, 4]);
        strokeRRon(c, bx0 + 0.8, by0 + 0.8, bw0 - 1.6, bh0 - 1.6, 13.2, mixHex(k.ACCENT, 46, k.S), 1.3);
        c.restore();
        const sy0 = by0 + bh0 / 2;
        const minusOk = fuelBuy.count > 1;
        const plusOk = fuelBuy.count < maxN;
        drawStepCircle(c, k, bx0 + 22, sy0, 11, 'minus', minusOk);
        zHit(`zone:fuelMinus:${f}`, bx0 + 9, by0 + 6, 26, bh0 - 12, () => {
          if (fuelBuy && fuelBuy.count > 1) {
            fuelBuy = { fuel: fuelBuy.fuel, count: fuelBuy.count - 1 };
            host.requestRender();
          }
        });
        body(c, 13.6, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(th.t('fuel.count', { n: cnt }), bx0 + 46, sy0 + 0.4);
        drawStepCircle(c, k, bx0 + 72, sy0, 11, 'plus', plusOk);
        zHit(`zone:fuelPlus:${f}`, bx0 + 59, by0 + 6, 26, bh0 - 12, () => {
          if (fuelBuy && fuelBuy.fuel === f && fuelBuy.count < maxN) {
            fuelBuy = { fuel: fuelBuy.fuel, count: fuelBuy.count + 1 };
            host.requestRender();
          }
        });
        const cost = maxN > 0 ? opts[Math.min(cnt, maxN) - 1].cost : 0;
        if (maxN > 0) {
          body(c, 10.6, 900);
          c.fillStyle = k.TEXT;
          c.textAlign = 'left';
          c.fillText(ellipsize(c, th.t('fuel.cost', { n: cost }), 68), bx0 + 89, sy0 + 0.4);
        } else {
          body(c, 8.8, 800);
          c.fillStyle = k.MUTED;
          c.textAlign = 'left';
          c.fillText(ellipsize(c, th.t('fuel.maxHint'), 92), bx0 + 89, sy0 + 0.4);
        }
        const btnH = 26;
        const ccTxt = th.t('fuel.cancel');
        const cfTxt = th.t('fuel.confirm');
        body(c, 10, 900);
        const ccW = Math.max(42, c.measureText(ccTxt).width + 18);
        const cfW = Math.max(64, c.measureText(cfTxt).width + 20);
        const ccX = bx0 + bw0 - 8 - ccW;
        const cfX = ccX - 5 - cfW;
        drawMiniBtn(c, k, cfX, sy0 - btnH / 2, cfW, btnH, cfTxt, 'primary', maxN > 0, 10);
        zHit(`zone:fuelConfirm:${f}`, cfX, sy0 - btnH / 2 - 3, cfW, btnH + 6, () => {
          if (!fuelBuy || maxN <= 0) return;
          const n = Math.max(1, Math.min(maxN, fuelBuy.count));
          fuelBuy = null;
          act({ type: 'BUY_FUEL', fuel: f, count: n });
        });
        drawMiniBtn(c, k, ccX, sy0 - btnH / 2, ccW, btnH, ccTxt, 'ghost', true, 10);
        zHit(`zone:fuelCancel:${f}`, ccX, sy0 - btnH / 2 - 3, ccW, btnH + 6, () => {
          fuelBuy = null;
          host.requestRender();
        });
      }

      fy += blockH;
      if (fi < FUEL_ORDER.length - 1) {
        c.save();
        c.strokeStyle = rgba(k.MUTED, 0.26);
        c.lineWidth = 1;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(fx, fy - 1);
        c.lineTo(fx + fw, fy - 1);
        c.stroke();
        c.restore();
      }
    }
    y += cardH + 12;

    /* ---------- 我的糖料池 ---------- */
    const mySub = FUEL_ORDER.map((f) => `${th.fuelShort(f)} ${me.fuel[f] || 0}`).join(' · ');
    body(c, 9.6, 700);
    const capNote = th.t('fuel.capNote', { coalOil: me.storage.coalOilCap, garbage: me.storage.garbageCap, uranium: me.storage.uraniumCap });
    const capLines = wrapText(c, capNote, W - 28);
    const poolH = 10 + 18 + 16 + 54 + 4 + capLines.length * 14 + 8;
    fillRRon(c, X, y, W, poolH, 18, cardBg);
    strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, poolH - 1.6, 17.2, cardBd, 1.4);
    drawIconOn(c, 'heart', X + 18, y + 18, 11, mixHex(k.PRIMARY, 60, k.S));
    body(c, 11.6, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('fuel.myPool'), X + 28, y + 18);
    body(c, 9.6, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'right';
    c.fillText(ellipsize(c, mySub, W - 116), X + W - 14, y + 18.4);
    drawStorageBars(c, th, k, X + 14, y + 30, W - 28, me.storage, me.fuel);
    body(c, 9.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    let ny = y + 32 + 56;
    for (const ln of capLines) {
      c.fillText(ln, X + 14, ny + 6);
      ny += 14;
    }
    y += poolH + 12;

    /* ---------- 对手糖料 ---------- */
    y = drawSecHead(c, th, k, X, y, W, th.t('fuel.opponents'), undefined, 'users');
    const opps = v.players
      .filter((p) => p.id !== session.selfId)
      .slice()
      .sort((a, b) => a.seat - b.seat);
    for (const p of opps) {
      const rh = 40;
      fillRRon(c, X, y, W, rh, 14, k.CLASSIC ? rgba(k.S, 0.92) : '#FFFBF5');
      strokeRRon(c, X + 0.7, y + 0.7, W - 1.4, rh - 1.4, 13.3, k.CLASSIC ? mixHex(k.MUTED, 26, k.S) : mixHex(k.PRIMARY, 16, k.S), 1.2);
      drawAvatarDisc(c, k, X + 21, y + rh / 2, 13, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
      body(c, 11.6, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nm = ellipsize(c, p.nickname, 82);
      c.fillText(nm, X + 41, y + rh / 2 + 0.3);
      const hold = fuelHoldTextOf(th, p.fuel);
      const nx = X + 41 + c.measureText(nm).width + 10;
      body(c, 12, 900);
      const moneyTxt = String(p.money);
      const moneyW = c.measureText(moneyTxt).width;
      const moneyRight = X + W - 12;
      c.textAlign = 'right';
      c.fillText(moneyTxt, moneyRight, y + rh / 2 + 0.4);
      drawCoin(c, th, moneyRight - moneyW - 11, y + rh / 2, 15);
      const holdRight = moneyRight - moneyW - 24;
      body(c, 9.6, 700);
      c.fillStyle = hold ? k.TEXT : k.MUTED;
      c.textAlign = 'right';
      c.fillText(ellipsize(c, hold || th.t('fuel.noFuel'), Math.max(30, holdRight - nx)), holdRight, y + rh / 2 + 0.4);
      y += rh + 6;
    }

    return y - cRect.y;
  }

  /* ---------- 公司页 ---------- */

  function renderCompanyTab(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, cRect: Rect, scrollY: number): number {
    const c = api.ctx;
    const th = gtheme;
    const X = cRect.x + 12;
    const W = cRect.w - 24;
    const zHit = (id: string, x: number, y0: number, w: number, h: number, fn: () => void): void => zone(id, x, y0 - scrollY, w, h, fn);
    let y = cRect.y + 12;

    // 公司卡
    const cardH = 108;
    drawPanel(c, k, X, y, W, cardH, 16, 16);
    const ty0 = y + 18;
    circle(c, X + 22, ty0, 9, th.playerColor(me.seat), th.playerSoft(me.seat), 2.4);
    body(c, 13.8, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, `${th.t('company.title')} · ${me.nickname}`, W - 96), X + 38, ty0 + 0.4);
    body(c, 10.2, 900);
    const stepTxt = th.t(`step.${v.step}`);
    const stepW = Math.max(44, c.measureText(stepTxt).width + 20);
    fillRRon(c, X + W - 12 - stepW, ty0 - 11, stepW, 22, 11, accentSoft(k));
    strokeRRon(c, X + W - 12 - stepW + 0.7, ty0 - 10.3, stepW - 1.4, 20.6, 10.3, mixHex(k.ACCENT, 44, k.S), 1.2);
    c.fillStyle = accentDark(k);
    c.textAlign = 'center';
    c.fillText(ellipsize(c, stepTxt, stepW - 8), X + W - 12 - stepW / 2, ty0 + 0.4);

    // 四格数据
    const gy = y + 38;
    const cellGap = 6;
    const cellW = (W - 20 - cellGap * 3) / 4;
    const cellH = 56;
    const powerableN = Math.min(maxPowerable(me.plants, me.fuel).powered, me.cities.length);
    const stats: Array<{ label: string; value: string; hl?: boolean; coin?: boolean }> = [
      { label: th.t('company.cash'), value: String(me.money), coin: true },
      { label: th.t('company.cities'), value: String(me.cities.length) },
      { label: th.t('company.plants'), value: th.t('plants.count', { n: me.plants.length, max: me.maxPlants }) },
      { label: th.t('company.powerable'), value: th.t('company.powerableUnit', { n: powerableN }), hl: true },
    ];
    for (let i = 0; i < stats.length; i++) {
      const st = stats[i];
      const cx0 = X + 10 + i * (cellW + cellGap);
      fillRRon(c, cx0, gy, cellW, cellH, 12, st.hl ? successSoft(k) : rgba(k.ALT, 0.72));
      strokeRRon(c, cx0 + 0.7, gy + 0.7, cellW - 1.4, cellH - 1.4, 11.3, st.hl ? mixHex(k.SUCCESS, 46, k.S) : mixHex(k.MUTED, 14, k.ALT), 1.3);
      body(c, 13.4, 900);
      c.fillStyle = st.hl ? successDark(k) : k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const valW = c.measureText(st.value).width;
      if (st.coin) {
        drawCoin(c, th, cx0 + cellW / 2 - valW / 2 - 9, gy + 20, 15);
        c.textAlign = 'left';
        c.fillText(ellipsize(c, st.value, cellW - 26), cx0 + cellW / 2 - valW / 2 + 1, gy + 20.5);
      } else {
        c.fillText(ellipsize(c, st.value, cellW - 10), cx0 + cellW / 2, gy + 20.5);
      }
      body(c, 9.2, 700);
      c.fillStyle = st.hl ? successDark(k) : k.MUTED;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, st.label, cellW - 8), cx0 + cellW / 2, gy + 41);
    }
    y += cardH + 8;

    // 我的电厂与燃料
    const storageTxt = th.t('company.storageNote', { coalOil: me.storage.coalOilCap, garbage: me.storage.garbageCap, uranium: me.storage.uraniumCap });
    y = drawSecHead(c, th, k, X, y, W, th.t('company.myPlants'), storageTxt, 'heart');
    const mine = me.plants.slice().sort((a, b) => a - b);
    if (!mine.length) {
      drawEmptyLine(c, k, th.t('plants.noPlants'), X, y, W, 34);
      y += 34 + 8;
    } else {
      for (const num of mine) {
        const used: Partial<Record<FuelId, number>> = {};
        const d = plantDef(num);
        const holdTxt = fuelHoldTextOf(th, me.fuel) || th.t('company.none');
        void used;
        void d;
        drawPlantRow(c, th, k, num, X, y, W, 40, { right: holdTxt, rightSmall: true, rightColor: k.TEXT });
        y += 44;
      }
      y += 4;
    }

    // 我的城市
    y = drawSecHead(c, th, k, X, y, W, th.t('company.myCities', { n: me.cities.length }), undefined, 'map');
    if (!me.cities.length) {
      drawEmptyLine(c, k, th.t('company.noCities'), X, y, W, 34);
      y += 34 + 8;
    } else {
      const sortedCities = me.cities.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      const chipH = 28;
      const chipGap = 6;
      let cx0 = X;
      let rowY = y;
      for (const cid of sortedCities) {
        body(c, 10.2, 900);
        const label = th.cityName(cid);
        const cw = Math.min(W, c.measureText(label).width + 22);
        if (cx0 + cw > X + W + 0.5 && cx0 > X) {
          cx0 = X;
          rowY += chipH + chipGap;
        }
        fillRRon(c, cx0, rowY, cw, chipH, 14, th.playerSoft(me.seat));
        strokeRRon(c, cx0 + 0.8, rowY + 0.8, cw - 1.6, chipH - 1.6, 13.2, th.playerColor(me.seat), 1.5);
        c.fillStyle = k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, label, cw - 12), cx0 + cw / 2, rowY + chipH / 2 + 0.4);
        const cityId = cid;
        zHit(`zone:cityChip:${cityId}`, cx0, rowY, cw, chipH, () => {
          selectedCity = cityId;
          overlay = { kind: 'city', cityId };
          host.requestRender();
        });
        cx0 += cw + chipGap;
      }
      y = rowY + chipH + 10;
    }

    // 对手
    y = drawSecHead(c, th, k, X, y, W, th.t('company.opponents'), undefined, 'users');
    const opps = v.players
      .filter((p) => p.id !== session.selfId)
      .slice()
      .sort((a, b) => a.seat - b.seat);
    for (const p of opps) {
      const plantTxt = p.plants.length
        ? p.plants
            .slice()
            .sort((a, b) => a - b)
            .map((num) => {
              const d = plantDef(num);
              return th.t('company.plantRow', { plant: th.plantName(num), kind: d ? th.kindName(d.kind) : '', capacity: d ? d.capacity : 0 });
            })
            .join(th.t('list.sep'))
        : th.t('company.none');
      body(c, 9.8, 700);
      const pLines = wrapText(c, plantTxt, W - 28);
      const fuelTxt = fuelHoldTextOf(th, p.fuel) || th.t('company.none');
      const cityTxt = p.cities.length
        ? p.cities
            .slice()
            .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
            .map((cid) => th.cityName(cid))
            .join(th.t('list.sep'))
        : th.t('company.none');
      const line2 = `${th.t('company.fuelRow', { fuel: fuelTxt })} · ${th.t('company.cityRow', { cities: cityTxt })}`;
      const l2Lines = wrapText(c, line2, W - 28);
      const ph = 10 + 26 + 4 + pLines.length * 14 + 2 + l2Lines.length * 14 + 8 + 8;
      drawPanel(c, k, X, y, W, ph, 16, 16);
      circle(c, X + 20, y + 21, 8, th.playerColor(p.seat), th.playerSoft(p.seat), 2.2);
      body(c, 12, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, p.nickname, W - 120), X + 34, y + 21.4);
      body(c, 11, 900);
      c.textAlign = 'right';
      {
        const mTxt = String(p.money);
        const mW = c.measureText(mTxt).width;
        c.fillText(mTxt, X + W - 12, y + 21.4);
        drawCoin(c, th, X + W - 12 - mW - 11, y + 21, 14);
      }
      body(c, 9.6, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      let ly = y + 38;
      for (const ln of pLines) {
        c.fillText(ln, X + 14, ly + 6);
        ly += 14;
      }
      ly += 2;
      for (const ln of l2Lines) {
        c.fillText(ln, X + 14, ly + 6);
        ly += 14;
      }
      const expTxt = th.t('company.expand');
      const expW = Math.max(52, c.measureText(expTxt).width + 20);
      const expX = X + W - 12 - expW;
      drawMiniBtn(c, k, expX, y + ph - 32, expW, 24, expTxt, 'ghost', true, 10);
      const pid = p.id;
      zHit(`zone:opp:${pid}`, expX, y + ph - 32, expW, 24, () => {
        overlay = { kind: 'opponent', playerId: pid };
        host.requestRender();
      });
      y += ph + 8;
    }

    return y - cRect.y;
  }

  /* ---------- 地图页 ---------- */

  function renderMapTab(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, cRect: Rect): void {
    const c = api.ctx;
    const th = gtheme;
    const X = cRect.x + 10;
    const W = cRect.w - 20;
    const myTurn = session.isSelfTurn();
    const myBuildTurn = myTurn && v.phase === 'BUILD';
    const hintH = 26;
    const vpRect: Rect = { x: X, y: cRect.y + 8, w: W, h: Math.max(120, cRect.h - 8 - hintH - 6) };
    mapRect = vpRect;

    /* 地图面板底 */
    fillRRon(c, vpRect.x, vpRect.y, vpRect.w, vpRect.h, 16, k.CLASSIC ? rgba(k.S, 0.96) : '#FFFBF5');
    strokeRRon(c, vpRect.x + 1, vpRect.y + 1, vpRect.w - 2, vpRect.h - 2, 15, k.CLASSIC ? mixHex(k.ACCENT, 46, k.S) : mixHex(k.PRIMARY, 26, k.S), 2);

    const nodes = th.cityNodes();
    const shapes = th.regionShapes();
    const labels = th.linkLabels();
    const boardImg = images[th.boardMapPath()];
    const scale = zoom * (vpRect.w / MAP_W);
    mapInfo = { tx: 0, ty: 0, scale, rect: vpRect };
    if (!mapCentered) {
      centerOnPlay(v);
      mapCentered = true;
    }
    clampMapPan();
    const tx = vpRect.x + vpRect.w / 2 - (MAP_W / 2) * scale + mapPan.x;
    const ty = vpRect.y + vpRect.h / 2 - (MAP_H / 2) * scale + mapPan.y;
    mapInfo.tx = tx;
    mapInfo.ty = ty;

    c.save();
    rrPathOn(c, vpRect.x + 2.5, vpRect.y + 2.5, vpRect.w - 5, vpRect.h - 5, 13.5);
    c.clip();
    c.save();
    c.translate(tx, ty);
    c.scale(scale, scale);

    // 底图
    if (boardImg) {
      c.drawImage(boardImg, 0, 0, MAP_W, MAP_H);
    } else {
      c.fillStyle = mixHex(k.ALT, 88, k.S);
      c.fillRect(0, 0, MAP_W, MAP_H);
    }

    // 区域色块：无底图时填充在玩区域；有底图时给未入选区域压暗
    for (const r of REGION_IDS) {
      const d = shapes[r];
      if (!d) continue;
      const inPlay = v.regionsInPlay.indexOf(r) >= 0;
      if (boardImg) {
        if (!inPlay) {
          traceSvgPath(c, d);
          c.save();
          c.globalAlpha = 0.6;
          c.fillStyle = mixHex(k.S, 60, k.TEXT);
          c.fill('nonzero');
          c.restore();
        }
      } else if (inPlay) {
        traceSvgPath(c, d);
        c.fillStyle = rgba(th.regionColor(r), 0.32);
        c.fill('nonzero');
      } else {
        traceSvgPath(c, d);
        c.fillStyle = rgba('#000000', 0.34);
        c.fill('nonzero');
      }
    }

    // 在玩区域之间的连接线（管道）
    const inPlayLinks = ALL_LINKS.filter((l) => {
      const A = CITY_BY_ID[l.a];
      const B = CITY_BY_ID[l.b];
      return !!A && !!B && v.regionsInPlay.indexOf(A.region) >= 0 && v.regionsInPlay.indexOf(B.region) >= 0 && !!nodes[l.a] && !!nodes[l.b];
    });
    for (const l of inPlayLinks) {
      const na = nodes[l.a];
      const nb = nodes[l.b];
      c.save();
      c.lineCap = 'round';
      if (l.cost === 0) {
        c.strokeStyle = mixHex(k.TEXT, 36, k.S);
        c.lineWidth = 2;
        c.setLineDash([2, 7]);
      } else {
        c.strokeStyle = mixHex(k.TEXT, 54, k.S);
        c.lineWidth = 2.2;
      }
      c.beginPath();
      c.moveTo(na.x, na.y);
      c.lineTo(nb.x, nb.y);
      c.stroke();
      c.restore();
    }

    // 打开城市抽屉时：高亮到该城的最短连接路径（逐段管道加粗 + 端点圈）
    const focusCity: CityId | null = overlay?.kind === 'city' && overlay.cityId ? overlay.cityId : selectedCity;
    const focusHint = focusCity ? v.hints.buildable[focusCity] : undefined;
    const focusPath: CityId[] | undefined = focusHint && focusHint.path && focusHint.path.length > 1 ? focusHint.path : undefined;
    if (focusPath) {
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = rgba(k.PRIMARY, 0.82);
      c.lineWidth = 6;
      for (let i = 0; i + 1 < focusPath.length; i++) {
        const na = nodes[focusPath[i]];
        const nb = nodes[focusPath[i + 1]];
        if (!na || !nb) continue;
        c.beginPath();
        c.moveTo(na.x, na.y);
        c.lineTo(nb.x, nb.y);
        c.stroke();
      }
      c.restore();
      for (let i = 0; i < focusPath.length; i++) {
        const na = nodes[focusPath[i]];
        if (!na) continue;
        const start = i === 0;
        circle(c, na.x, na.y, start ? 14 : 11, undefined, start ? k.PRIMARY : rgba(k.PRIMARY, 0.75), start ? 3.4 : 2.6);
      }
    }

    // 管道费用牌布局：默认钉在两端城市连线正中点；
    // 中点被城市名压住时先沿连线小幅微移，仍躲不开才让该城市名就近让位（按主题 + 在玩区域缓存）
    const layoutKey = `${th.themeId}|${v.regionsInPlay.slice().sort().join(',')}`;
    if (!mapPillLayoutCache || mapPillLayoutCache.key !== layoutKey) {
    body(c, 12, 900);
    interface NameInfo {
      id: string;
      nm: string;
      nw: number;
      anchor: string;
      lx: number;
      ly: number;
      box: { l: number; t: number; r: number; b: number };
    }
    const boxFor = (nw: number, tx0: number, ty0: number, a: string) => {
      const left = a === 'end' ? tx0 - nw : a === 'start' ? tx0 : tx0 - nw / 2;
      return { l: left, t: ty0 - 7, r: left + nw, b: ty0 + 7 };
    };
    const nameInfos: NameInfo[] = [];
    for (const city of ALL_CITIES) {
      const n = nodes[city.id];
      if (!n) continue;
      const nm = th.cityName(city.id);
      const nw = c.measureText(nm).width;
      const a = n.anchor || 'middle';
      const ax = n.lx !== undefined ? n.lx : n.x;
      const ay = n.ly !== undefined ? n.ly : n.y + 40;
      nameInfos.push({ id: city.id, nm, nw, anchor: a, lx: ax, ly: ay, box: boxFor(nw, ax, ay, a) });
    }
    const pillH = 17;
    const pillWidth = (l: (typeof inPlayLinks)[number]) => {
      const lbl = labels[`${l.a}|${l.b}`];
      return Math.max(lbl && lbl.w ? lbl.w : 0, l.cost > 1 ? 23 : 18);
    };
    const placePills = () => {
      const out: Array<{ l: (typeof inPlayLinks)[number]; x: number; y: number; w: number; h: number }> = [];
      for (const l of inPlayLinks) {
        const na = nodes[l.a];
        const nb = nodes[l.b];
        const w = pillWidth(l);
        const mx = (na.x + nb.x) / 2;
        const my = (na.y + nb.y) / 2;
        const vx = nb.x - na.x;
        const vy = nb.y - na.y;
        const len = Math.hypot(vx, vy) || 1;
        const ux = vx / len;
        const uy = vy / len;
        const okAt = (cx: number, cy: number, atMid: boolean) => {
          const bx = { l: cx - w / 2 - 2, t: cy - pillH / 2 - 2, r: cx + w / 2 + 2, b: cy + pillH / 2 + 2 };
          if (bx.l < 2 || bx.r > MAP_W - 2 || bx.t < 2 || bx.b > MAP_H - 2) return false;
          for (const ni of nameInfos) {
            const pb = ni.box;
            if (bx.l < pb.r && bx.r > pb.l && bx.t < pb.b && bx.b > pb.t) return false;
          }
          for (const p of out) {
            if (bx.l < p.x + p.w / 2 + 1 && bx.r > p.x - p.w / 2 - 1 && bx.t < p.y + p.h / 2 + 1 && bx.b > p.y - p.h / 2 - 1) return false;
          }
          if (!atMid) {
            // 中点本就夹在两城圆圈之间；微移后若明显压进城市圆圈则放弃该位置
            for (const e of [na, nb]) {
              const ex = Math.max(cx - w / 2, Math.min(e.x, cx + w / 2));
              const ey = Math.max(cy - pillH / 2, Math.min(e.y, cy + pillH / 2));
              if (Math.hypot(ex - e.x, ey - e.y) < 12) return false;
            }
          }
          return true;
        };
        let px = mx;
        let py = my;
        let ok = okAt(mx, my, true);
        if (!ok) {
          for (let d = 4; d <= 16 && !ok; d += 2) {
            for (const sgn of [1, -1]) {
              if (okAt(mx + ux * d * sgn, my + uy * d * sgn, false)) {
                px = mx + ux * d * sgn;
                py = my + uy * d * sgn;
                ok = true;
                break;
              }
            }
          }
        }
        out.push({ l, x: px, y: py, w, h: pillH });
      }
      return out;
    };
    let pillPlaced = placePills();
    // 仍有费用牌停在中点且被城市名压住：给那个城市名找就近空位（小幅上下/左右挪）
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const p of pillPlaced) {
        const pa = nodes[p.l.a];
        const pb = nodes[p.l.b];
        if (Math.hypot(p.x - (pa.x + pb.x) / 2, p.y - (pa.y + pb.y) / 2) > 0.5) continue;
        const pbox = { l: p.x - p.w / 2 - 2, t: p.y - p.h / 2 - 2, r: p.x + p.w / 2 + 2, b: p.y + p.h / 2 + 2 };
        for (const ni of nameInfos) {
          const nb0 = ni.box;
          if (!(pbox.l < nb0.r && pbox.r > nb0.l && pbox.t < nb0.b && pbox.b > nb0.t)) continue;
          const cost = (bx: { l: number; t: number; r: number; b: number }) => {
            let sc = 0;
            if (bx.l < 2 || bx.r > MAP_W - 2 || bx.t < 2 || bx.b > MAP_H - 2) sc += 100;
            for (const q of pillPlaced) {
              if (bx.l < q.x + q.w / 2 + 2 && bx.r > q.x - q.w / 2 - 2 && bx.t < q.y + q.h / 2 + 2 && bx.b > q.y - q.h / 2 - 2) sc += 100;
            }
            for (const o of nameInfos) {
              if (o === ni) continue;
              const ob = o.box;
              if (bx.l < ob.r + 1 && bx.r > ob.l - 1 && bx.t < ob.b + 1 && bx.b > ob.t - 1) sc += 100;
            }
            if (sc >= 100) return sc;
            for (const cid of Object.keys(nodes)) {
              const nd = nodes[cid];
              const nx0 = Math.max(bx.l, Math.min(nd.x, bx.r));
              const ny0 = Math.max(bx.t, Math.min(nd.y, bx.b));
              if (Math.hypot(nx0 - nd.x, ny0 - nd.y) < 17) sc += 6;
            }
            return sc;
          };
          let bestSc = cost(nb0);
          let blx = ni.lx;
          let bly = ni.ly;
          for (const dx of [0, -26, 26, -52, 52]) {
            for (const dy of [0, -19, 19, -33, 33, -52, 52]) {
              if (dx === 0 && dy === 0) continue;
              const bx = boxFor(ni.nw, ni.lx + dx, ni.ly + dy, ni.anchor);
              const cc = cost(bx) + Math.hypot(dx, dy) * 0.02;
              if (cc < bestSc) {
                bestSc = cc;
                blx = ni.lx + dx;
                bly = ni.ly + dy;
              }
            }
          }
          if (blx !== ni.lx || bly !== ni.ly) {
            ni.lx = blx;
            ni.ly = bly;
            ni.box = boxFor(ni.nw, blx, bly, ni.anchor);
            moved = true;
          }
        }
      }
      if (!moved) break;
      pillPlaced = placePills();
    }
    pillPlaced = placePills();
    const nameMap: Record<string, MapNamePos> = {};
    for (const ni of nameInfos) nameMap[ni.id] = { lx: ni.lx, ly: ni.ly, anchor: ni.anchor };
    mapPillLayoutCache = {
      key: layoutKey,
      pills: pillPlaced.map((p) => ({ idx: inPlayLinks.indexOf(p.l), x: p.x, y: p.y, w: p.w, h: p.h })),
      names: nameMap,
    };
    }
    const pillLayout = mapPillLayoutCache.pills;
    const nameLayout = mapPillLayoutCache.names;

    // 城市节点
    const houseSz = 25.2;
    const houseGap = 16;
    const visibleCityZones: Array<{ id: CityId; x: number; y: number }> = [];
    for (const city of ALL_CITIES) {
      const n = nodes[city.id];
      if (!n) continue;
      const inPlay = v.regionsInPlay.indexOf(city.region) >= 0;
      const houses = (v.cities[city.id] && v.cities[city.id].houses) || [];
      const q = v.hints.buildable[city.id];
      const canBuildHere = inPlay && myBuildTurn && !!q && q.affordable && houses.indexOf(session.selfId) < 0;
      const sel = focusCity === city.id;
      c.save();
      if (!inPlay) c.globalAlpha = 0.42;
      // 可建造虚线圈
      if (canBuildHere && !sel) {
        c.save();
        c.setLineDash([5, 4]);
        circle(c, n.x, n.y, 20, rgba(k.SUCCESS, 0.2), k.SUCCESS, 2.6);
        c.restore();
      }
      // 外环
      circle(c, n.x, n.y, 15, rgba(k.S, 0.82), mixHex(k.TEXT, 70, k.S), 2);
      // 内圆
      if (houses.length) {
        const s0 = seatOf(v, houses[0]);
        circle(c, n.x, n.y, 10.5, th.playerSoft(s0), th.playerColor(s0), 2);
      } else {
        circle(c, n.x, n.y, 10.5, k.S, sel ? k.TEXT : k.MUTED, 2.4);
      }
      // 选中虚线圈
      if (sel) {
        c.save();
        c.setLineDash([4, 4]);
        circle(c, n.x, n.y, 25, undefined, k.PRIMARY, 3);
        c.restore();
      }
      // 房屋
      for (let h = 0; h < houses.length; h++) {
        const hs = seatOf(v, houses[h]);
        const hx = n.x - (houseSz + (houses.length - 1) * houseGap) / 2 + h * houseGap;
        const hy = n.y - 11;
        const img = images[th.houseToken(hs)];
        if (img) {
          drawContain(c, img, hx, hy, houseSz, houseSz);
        } else {
          fillRRon(c, hx + 2, hy + 4, houseSz - 4, houseSz - 8, 4, th.playerColor(hs));
          strokeRRon(c, hx + 2.6, hy + 4.6, houseSz - 5.2, houseSz - 9.2, 3.4, rgba(k.S, 0.9), 1.2);
        }
      }
      // 城市名（先描边后填充）
      const nameTxt = th.cityName(city.id);
      const ni0 = nameLayout[city.id];
      body(c, 12, 900);
      const anchor = ni0 ? ni0.anchor : n.anchor || 'middle';
      const lx = ni0 ? ni0.lx : n.lx !== undefined ? n.lx : n.x;
      const ly = ni0 ? ni0.ly : n.ly !== undefined ? n.ly : n.y + 40;
      c.textAlign = anchor === 'end' ? 'right' : anchor === 'start' ? 'left' : 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.miterLimit = 2;
      c.lineWidth = 3.4;
      c.strokeStyle = rgba(k.S, 0.92);
      c.strokeText(nameTxt, lx, ly);
      c.fillStyle = inPlay ? k.TEXT : k.MUTED;
      c.fillText(nameTxt, lx, ly);
      c.restore();
      if (inPlay) visibleCityZones.push({ id: city.id, x: n.x, y: n.y });
    }

    // 最上层：管道费用牌（默认在两端连线正中点；避让城市名时沿连线小幅微移）
    for (const p of pillLayout) {
      const l = inPlayLinks[p.idx];
      const cx0 = p.x;
      const cy0 = p.y;
      const w = p.w;
      const ph = p.h;
      if (l.cost === 0) {
        fillRRon(c, cx0 - w / 2, cy0 - ph / 2, w, ph, 5.5, mixHex(k.ALT, 72, k.S));
        c.save();
        c.setLineDash([3, 2.5]);
        strokeRRon(c, cx0 - w / 2 + 0.8, cy0 - ph / 2 + 0.8, w - 1.6, ph - 1.6, 4.7, mixHex(k.TEXT, 76, k.S), 1.5);
        c.restore();
      } else {
        fillRRon(c, cx0 - w / 2, cy0 - ph / 2, w, ph, 5.5, k.S);
        strokeRRon(c, cx0 - w / 2 + 0.8, cy0 - ph / 2 + 0.8, w - 1.6, ph - 1.6, 4.7, mixHex(k.TEXT, 76, k.S), 1.5);
      }
      body(c, 11.5, 900);
      c.fillStyle = l.cost === 0 ? k.MUTED : k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(l.cost), cx0, cy0 + 0.4);
    }

    c.restore();

    // 城市点击热区（设计坐标 = 变换后的屏幕坐标；拖动地图时不触发）
    for (const z of visibleCityZones) {
      const sx = tx + z.x * scale;
      const sy = ty + z.y * scale;
      if (sx < vpRect.x - 12 || sx > vpRect.x + vpRect.w + 12 || sy < vpRect.y - 12 || sy > vpRect.y + vpRect.h + 12) continue;
      const r = Math.max(18, 20 * scale);
      const cid = z.id;
      zone(`city:${cid}`, sx - r, sy - r, r * 2, r * 2, () => {
        selectedCity = cid;
        overlay = { kind: 'city', cityId: cid };
        host.requestRender();
      });
    }
    c.restore();

    // 地图边框内阴影感（细描边再压一层）

    // 图例（地图内底部浮层：半透明奶油胶囊）
    const resetR = 19;
    const resetCx = vpRect.x + vpRect.w - 10 - resetR;
    const resetCy = vpRect.y + vpRect.h - 10 - resetR;
    const legendX = vpRect.x + 8;
    const legendY = vpRect.y + vpRect.h - 8 - 28;
    const legendW = resetCx - resetR - 6 - legendX;
    const legendH = 28;
    fillRRon(c, legendX, legendY, legendW, legendH, 14, rgba(k.S, 0.92));
    strokeRRon(c, legendX + 0.7, legendY + 0.7, legendW - 1.4, legendH - 1.4, 13.3, k.CLASSIC ? mixHex(k.ACCENT, 40, k.S) : mixHex(k.PRIMARY, 24, k.S), 1.2);
    const ly = legendY + legendH / 2;
    const legendItems: Array<{ draw: (lx: number) => void; text: string }> = [
      {
        draw: (lx) => {
          c.save();
          c.setLineDash([3, 2.4]);
          circle(c, lx + 6, ly, 5.4, rgba(k.SUCCESS, 0.24), k.SUCCESS, 1.7);
          c.restore();
        },
        text: th.t('build.legendBuildable'),
      },
      {
        draw: (lx) => {
          c.save();
          c.strokeStyle = k.CLASSIC ? mixHex(k.ACCENT, 54, k.S) : mixHex(k.PRIMARY, 62, k.S);
          c.lineWidth = 2.4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(lx, ly);
          c.lineTo(lx + 12, ly);
          c.stroke();
          c.restore();
        },
        text: th.t('build.legendLink'),
      },
      {
        draw: (lx) => {
          circle(c, lx + 6, ly, 5.6, k.S, mixHex(k.TEXT, 56, k.S), 1.8);
        },
        text: th.t('build.legendEmpty'),
      },
      {
        draw: (lx) => {
          circle(c, lx + 6, ly, 5.6, th.playerSoft(0), th.playerColor(0), 2.2);
        },
        text: th.t('build.legendMine'),
      },
      {
        draw: (lx) => {
          const oppSeat = (() => {
            const p = v.players.find((x) => x.id !== session.selfId);
            return p ? p.seat : 1;
          })();
          circle(c, lx + 6, ly, 5.6, th.playerSoft(oppSeat), th.playerColor(oppSeat), 2);
        },
        text: th.t('build.legendOpp'),
      },
    ];
    body(c, 8.6, 800);
    const widths = legendItems.map((it) => 15 + c.measureText(it.text).width + 8);
    const totalLW = widths.reduce((a, b) => a + b, 0) - 8;
    let lx = legendX + Math.max(6, (legendW - totalLW) / 2);
    for (let i = 0; i < legendItems.length; i++) {
      const it = legendItems[i];
      it.draw(lx);
      body(c, 8.6, 800);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(it.text, lx + 15, ly + 0.3);
      lx += widths[i];
    }

    // 复位圆钮（地图内右下角）
    c.save();
    c.shadowColor = rgba(k.TEXT, 0.16);
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    circle(c, resetCx, resetCy, resetR, k.CLASSIC ? k.S : '#FFFBF5', k.CLASSIC ? mixHex(k.ACCENT, 46, k.S) : mixHex(k.PRIMARY, 26, k.S), 1.6);
    c.restore();
    drawIconOn(c, 'refresh', resetCx, resetCy - 3.5, 12, k.TEXT);
    body(c, 7.4, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('build.zoomReset'), resetR * 2 - 6), resetCx, resetCy + 8.5);
    hit(api, 'zoom:reset', resetCx - resetR, resetCy - resetR, resetR * 2, resetR * 2, () => {
      zoom = ZOOM_DEFAULT;
      mapPan = { x: 0, y: 0 };
      mapCentered = false;
      host.requestRender();
    });

    // 缩放胶囊（地图内左上角）：− 190% +
    const zpW = 96;
    const zpH = 28;
    const zpX = vpRect.x + 8;
    const zpY = vpRect.y + 8;
    fillRRon(c, zpX, zpY, zpW, zpH, 14, rgba(k.S, 0.92));
    strokeRRon(c, zpX + 0.7, zpY + 0.7, zpW - 1.4, zpH - 1.4, 13.3, k.CLASSIC ? mixHex(k.ACCENT, 40, k.S) : mixHex(k.PRIMARY, 24, k.S), 1.2);
    const zCy = zpY + zpH / 2;
    drawStepCircle(c, k, zpX + 16, zCy, 10, 'minus', zoom > ZOOM_MIN + 0.001);
    hit(api, 'zoom:out', zpX + 4, zCy - 12, 26, 24, () => {
      zoom = Math.round(Math.max(ZOOM_MIN, zoom - ZOOM_STEP) * 10) / 10;
      host.requestRender();
    });
    drawStepCircle(c, k, zpX + zpW - 16, zCy, 10, 'plus', zoom < ZOOM_MAX - 0.001);
    hit(api, 'zoom:in', zpX + zpW - 30, zCy - 12, 26, 24, () => {
      zoom = Math.round(Math.min(ZOOM_MAX, zoom + ZOOM_STEP) * 10) / 10;
      host.requestRender();
    });
    body(c, 10.6, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`${Math.round(zoom * 100)}%`, zpX + zpW / 2, zCy + 0.4);

    // 缩放提示（地图下方）
    const hint = myBuildTurn
      ? th.t('build.hintBuild')
      : v.phase === 'BUILD'
        ? th.t('build.hintWait', { player: playerNameOf(v, v.activePlayerId) || '…' })
        : th.t('build.hintView');
    const hintTxt = th.t('build.zoomHint', { zoom: Math.round(zoom * 100), hint });
    body(c, 9.8, 800);
    const hintShown = ellipsize(c, hintTxt, W - 44);
    const hintW = c.measureText(hintShown).width;
    const hintY = vpRect.y + vpRect.h + 6 + hintH / 2;
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(hintShown, DESIGN_W / 2, hintY);
    drawIconOn(c, k.CLASSIC ? 'star' : 'sparkle', DESIGN_W / 2 - hintW / 2 - 12, hintY, 9, goldColor());
    drawIconOn(c, k.CLASSIC ? 'star' : 'sparkle', DESIGN_W / 2 + hintW / 2 + 12, hintY, 9, goldColor());
  }

  /* ====================================================================== *
   * 弹层：决策抽屉（提名 / 出价 / 弃置电厂 / 退回燃料 / 发电）
   * ====================================================================== */

  function sheetClose(): void {
    overlay = null;
    host.requestRender();
  }

  function drawSheetScrim(api: GameSlotApi, k: Tok, vx: number, vy: number, vw: number, vh: number, closable: boolean): void {
    const c = api.ctx;
    drawScrim(c, k, vx, vy, vw, vh);
    hit(api, 'sheet:scrim', vx, vy, vw, vh, () => {
      if (closable) sheetClose();
    });
  }

  function drawBottomSheetFrame(
    api: GameSlotApi,
    k: Tok,
    bottomY: number,
    topLimit: number,
    title: string,
    height: number,
    onClose: () => void,
  ): { top: number; bodyTop: number; bodyBottom: number } {
    const c = api.ctx;
    const maxH = Math.max(220, bottomY - topLimit);
    const h = Math.min(height, maxH);
    const top = bottomY - h;
    drawPanel(c, k, 0, top, DESIGN_W, h + 40, 26, 0);
    hit(api, 'sheet:panel', 0, top, DESIGN_W, h + 40, noop);
    fillRRon(c, DESIGN_W / 2 - 18, top + 9, 36, 4, 2, rgba(k.MUTED, 0.35));
    body(c, 15.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, title, DESIGN_W - 74), 18, top + 30);
    circle(c, DESIGN_W - 26, top + 29, 13, rgba(k.ALT, 0.96), mixHex(k.MUTED, 18, k.S), 1.5);
    drawIconOn(c, 'close', DESIGN_W - 26, top + 29, 12, k.TEXT);
    hit(api, 'sheet:close', DESIGN_W - 44, top + 11, 36, 36, onClose);
    return { top, bodyTop: top + 48, bodyBottom: bottomY - 8 };
  }

  function drawRadio(c: any, k: Tok, cx: number, cy: number, on: boolean, dim: boolean): void {
    circle(c, cx, cy, 8.5, on ? k.PRIMARY : dim ? rgba(k.ALT, 0.7) : rgba(k.S, 0.9), on ? mixHex(k.PRIMARY, 55, '#000000') : mixHex(k.MUTED, 34, k.S), 1.6);
    if (on) drawIconOn(c, 'check', cx, cy, 10, k.ON);
  }

  function drawNominateSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, false);
    const cur = curMarketOf(v);
    const X = 18;
    const W = DESIGN_W - 36;
    const noteLines = (() => { body(c, 10.2, 700); return wrapText(c, th.t('auction.nominateNote'), W); })();
    const rowH = 50;
    const rowGap = 5;
    const rowsH = cur.length ? cur.length * rowH + (cur.length - 1) * rowGap + (cur.length === 0 ? 38 : 0) : 38;
    const footLines = v.hints.canPassAuction ? [] : wrapText(c, th.t('auction.firstRoundNoPass'), W);
    const sheetH = 48 + noteLines.length * 14 + 10 + rowsH + 12 + 46 + 6 + 16 + 12 + 40 + (footLines.length ? 6 + footLines.length * 14 : 0) + 14;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('auction.nominateTitle'), sheetH, sheetClose);
    let y = fr.bodyTop;

    // 说明
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of noteLines) {
      c.fillText(ln, X, y + 6);
      y += 14;
    }
    y += 10;

    // 可拍电厂列表
    if (!cur.length) {
      drawEmptyLine(c, k, th.t('auction.noAffordable'), X, y, W, 38);
      y += 38 + 12;
    } else {
      for (const num of cur) {
        const d = plantDef(num);
        const nom = v.hints.nominatablePlants.indexOf(num) >= 0;
        const sel = nomPlant === num;
        fillRRon(c, X, y, W, rowH, 13, sel ? accentSoft(k) : rgba(k.ALT, 0.7));
        strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, rowH - 1.6, 12.2, sel ? mixHex(k.ACCENT, 54, k.S) : mixHex(k.MUTED, 14, k.ALT), sel ? 1.8 : 1.2);
        c.save();
        if (!nom) c.globalAlpha = 0.5;
        drawRadio(c, k, X + 20, y + rowH / 2, sel, !nom);
        const bw = 26;
        const bh = 20;
        fillRRon(c, X + 36, y + (rowH - bh) / 2, bw, bh, 6, mixHex(k.PRIMARY, 16, k.S));
        strokeRRon(c, X + 36.6, y + (rowH - bh) / 2 + 0.6, bw - 1.2, bh - 1.2, 5.4, mixHex(k.PRIMARY, 42, k.S), 1.1);
        body(c, 11, 900);
        c.fillStyle = accentDark(k);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(num), X + 36 + bw / 2, y + rowH / 2 + 0.4);
        body(c, 11.4, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.fillText(ellipsize(c, fuelNeedTextOf(th, num), 150), X + 70, y + rowH / 2 - 6);
        body(c, 9.2, 700);
        c.fillStyle = k.MUTED;
        c.fillText(
          d ? `${th.t('plants.capacityUnit', { n: d.capacity })} · ${th.t('plants.storageCap', { n: d.storage })}` : '',
          X + 70,
          y + rowH / 2 + 8,
        );
        body(c, 11.2, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'right';
        c.fillText(th.t('plants.basePrice', { n: num }), X + W - 12, y + rowH / 2 + 0.4);
        c.restore();
        if (nom) {
          hit(api, `act:pickPlant:${num}`, X, y, W, rowH, () => {
            nomPlant = num;
            bidValue = num;
            host.requestRender();
          });
        }
        y += rowH + rowGap;
      }
      y += 12 - rowGap;
    }

    // 开价步进器
    const selDef = nomPlant != null ? plantDef(nomPlant) : null;
    const minBid = nomPlant != null ? nomPlant : 0;
    const maxBid = me.money;
    const shownBid = nomPlant == null ? 0 : Math.max(minBid, Math.min(maxBid, bidValue || minBid));
    if (nomPlant != null && bidValue !== shownBid) bidValue = shownBid;
    const stepY = y;
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('auction.bidLabel'), X, stepY + 22);
    const stCx = X + 92;
    const canMinus = nomPlant != null && shownBid > minBid;
    const canPlus = nomPlant != null && shownBid < maxBid;
    drawStepCircle(c, k, stCx, stepY + 22, 14, 'minus', canMinus);
    hit(api, 'act:bidMinus', stCx - 16, stepY + 6, 32, 32, () => {
      if (nomPlant == null) return;
      bidValue = Math.max(minBid, shownBid - 1);
      host.requestRender();
    });
    body(c, 16, 900);
    c.fillStyle = nomPlant == null ? k.MUTED : k.TEXT;
    c.textAlign = 'center';
    c.fillText(nomPlant == null ? '—' : String(shownBid), stCx + 42, stepY + 22.4);
    drawStepCircle(c, k, stCx + 84, stepY + 22, 14, 'plus', canPlus);
    hit(api, 'act:bidPlus', stCx + 68, stepY + 6, 32, 32, () => {
      if (nomPlant == null) return;
      bidValue = Math.min(maxBid, shownBid + 1);
      host.requestRender();
    });
    body(c, 10.6, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'right';
    c.fillText(ellipsize(c, th.t('auction.cash', { n: me.money }), 74), X + W, stepY + 22.4);
    y += 46 + 6;

    // 提示行
    body(c, 10, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    if (nomPlant != null) {
      c.fillText(ellipsize(c, th.t('auction.basePrice', { n: nomPlant }), W), DESIGN_W / 2, y + 8);
    }
    y += 16 + 12;

    // 按钮
    const nomOk = nomPlant != null && shownBid >= minBid && shownBid <= maxBid && v.hints.nominatablePlants.indexOf(nomPlant) >= 0;
    const passOk = !!v.hints.canPassAuction;
    const passW = 112;
    drawBtn(c, k, X, y, W - passW - 8, 40, th.t('auction.nominate'), 'primary', nomOk, 13);
    hit(api, 'act:nominate', X, y, W - passW - 8, 40, () => {
      if (nomPlant == null) {
        showToast(th.t('toast.selectFirst'));
        return;
      }
      if (!nomOk) return;
      const plantNumber = nomPlant;
      const bid = shownBid;
      if (act({ type: 'NOMINATE', plantNumber, bid })) {
        nomPlant = null;
        bidValue = 0;
        overlay = null;
        host.requestRender();
      }
    });
    drawBtn(c, k, X + W - passW, y, passW, 40, th.t('auction.pass'), 'ghost', passOk, 12.5);
    hit(api, 'act:passNominate', X + W - passW, y, passW, 40, () => {
      if (!passOk) return;
      act({ type: 'AUCTION_PASS' });
    });
    y += 40;
    if (footLines.length) {
      y += 6;
      body(c, 9.6, 800);
      c.fillStyle = k.DANGER;
      c.textAlign = 'center';
      for (const ln of footLines) {
        c.fillText(ln, DESIGN_W / 2, y + 7);
        y += 14;
      }
    }
    void selDef;
  }

  function drawBidSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const a = v.auction;
    if (!a) {
      overlay = null;
      return;
    }
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, false);
    const X = 18;
    const W = DESIGN_W - 36;
    const d = plantDef(a.plantNumber);
    const minBid = a.highestBid + 1;
    const maxBid = me.money;
    const val = Math.max(minBid, Math.min(maxBid, bidValue || minBid));
    if (bidValue !== val) bidValue = val;
    const ok = val >= minBid && val <= maxBid;
    const noteLines = (() => { body(c, 10.2, 700); return wrapText(c, th.t('auction.bidNote'), W); })();
    const sheetH = 48 + 74 + 12 + 46 + 6 + 16 + 12 + 42 + 8 + noteLines.length * 14 + 14;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('auction.bidTitle'), sheetH, sheetClose);
    let y = fr.bodyTop;

    // 顶部：小卡 + 最高信息
    drawPlantCard(c, th, k, a.plantNumber, X, y, 56, 72, { mini: true });
    const ix = X + 68;
    body(c, 12.4, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('plants.bidBar', { plant: a.plantNumber }), ix, y + 11);
    body(c, 11.2, 900);
    c.fillStyle = accentDark(k);
    c.fillText(th.t('auction.currentHigh', { bid: a.highestBid }), ix, y + 29);
    // 领先者
    const leadSeat = seatOf(v, a.highestBidder);
    const leadName = a.highestBidder === session.selfId ? th.t('you') : playerNameOf(v, a.highestBidder);
    circle(c, ix + 5, y + 46, 4.2, th.playerColor(leadSeat));
    body(c, 10.4, 800);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.t('auction.leading', { player: leadName }), W - 80), ix + 14, y + 46.4);
    body(c, 9.6, 700);
    c.fillStyle = k.MUTED;
    c.fillText(
      d ? `${fuelNeedTextOf(th, a.plantNumber)} · ${th.t('plants.capacityUnit', { n: d.capacity })}` : '',
      ix,
      y + 62,
    );
    y += 74 + 12;

    // 我的出价步进器
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('auction.myBid'), X, y + 22);
    const stCx = X + 104;
    drawStepCircle(c, k, stCx, y + 22, 14, 'minus', val > minBid);
    hit(api, 'act:bidMinus', stCx - 16, y + 6, 32, 32, () => {
      bidValue = Math.max(minBid, val - 1);
      host.requestRender();
    });
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.fillText(String(val), stCx + 42, y + 22.4);
    drawStepCircle(c, k, stCx + 84, y + 22, 14, 'plus', val < maxBid);
    hit(api, 'act:bidPlus', stCx + 68, y + 6, 32, 32, () => {
      bidValue = Math.min(maxBid, val + 1);
      host.requestRender();
    });
    y += 46 + 6;

    body(c, 10, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.fillText(`${th.t('auction.minBid', { n: minBid })} · ${th.t('auction.cash', { n: me.money })}`, DESIGN_W / 2, y + 8);
    y += 16 + 12;

    const passW = 112;
    drawBtn(c, k, X, y, W - passW - 8, 42, th.t('auction.bidBtn', { n: val }), 'primary', ok, 13.5);
    hit(api, 'act:bid', X, y, W - passW - 8, 42, () => {
      if (!ok) return;
      const amount = val;
      if (act({ type: 'BID', amount })) {
        bidValue = 0;
        overlay = null;
        host.requestRender();
      }
    });
    drawBtn(c, k, X + W - passW, y, passW, 42, th.t('auction.bidPass'), 'ghost', true, 12.5);
    hit(api, 'act:bidPass', X + W - passW, y, passW, 42, () => {
      if (act({ type: 'BID_PASS' })) {
        bidValue = 0;
        overlay = null;
        host.requestRender();
      }
    });
    y += 42 + 8;

    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    for (const ln of noteLines) {
      c.fillText(ln, X, y + 7);
      y += 14;
    }
  }

  function drawDiscardPlantSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, false);
    const X = 18;
    const W = DESIGN_W - 36;
    const newNum = v.pendingDiscardPlant ? v.pendingDiscardPlant.newPlantNumber : 0;
    const noteLines = (() => {
      body(c, 10.2, 700);
      return wrapText(c, th.t('discard.plantNote', { max: me.maxPlants, plant: th.plantName(newNum) }), W);
    })();
    const mine = me.plants.slice().sort((a, b) => a - b);
    const rowH = 46;
    const rowGap = 5;
    const sheetH = 48 + noteLines.length * 14 + 10 + mine.length * (rowH + rowGap) + 12 + 42 + 16;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('discard.plantTitle'), sheetH, sheetClose);
    let y = fr.bodyTop;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of noteLines) {
      c.fillText(ln, X, y + 6);
      y += 14;
    }
    y += 10;

    for (const num of mine) {
      const isNew = num === newNum;
      const sel = discardPick === num && !isNew;
      const d = plantDef(num);
      fillRRon(c, X, y, W, rowH, 13, sel ? accentSoft(k) : rgba(k.ALT, 0.7));
      strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, rowH - 1.6, 12.2, sel ? mixHex(k.ACCENT, 54, k.S) : mixHex(k.MUTED, 14, k.ALT), sel ? 1.8 : 1.2);
      c.save();
      if (isNew) c.globalAlpha = 0.55;
      drawRadio(c, k, X + 20, y + rowH / 2, sel, isNew);
      const bw = 26;
      const bh = 20;
      fillRRon(c, X + 36, y + (rowH - bh) / 2, bw, bh, 6, mixHex(k.PRIMARY, 16, k.S));
      strokeRRon(c, X + 36.6, y + (rowH - bh) / 2 + 0.6, bw - 1.2, bh - 1.2, 5.4, mixHex(k.PRIMARY, 42, k.S), 1.1);
      body(c, 11, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(num), X + 36 + bw / 2, y + rowH / 2 + 0.4);
      body(c, 11, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, fuelNeedShortOf(th, num), 130), X + 70, y + rowH / 2 - 6);
      body(c, 9.2, 700);
      c.fillStyle = k.MUTED;
      c.fillText(d ? th.t('plants.capacityUnit', { n: d.capacity }) : '', X + 70, y + rowH / 2 + 8);
      body(c, 9.6, 900);
      c.fillStyle = isNew ? accentDark(k) : k.MUTED;
      c.textAlign = 'right';
      c.fillText(th.t(isNew ? 'discard.newPlant' : 'discard.oldPlant'), X + W - 12, y + rowH / 2 + 0.4);
      c.restore();
      if (!isNew) {
        hit(api, `act:pickDiscard:${num}`, X, y, W, rowH, () => {
          discardPick = num;
          host.requestRender();
        });
      }
      y += rowH + rowGap;
    }
    y += 12 - rowGap;

    const canConfirm = discardPick != null && discardPick !== newNum && mine.indexOf(discardPick) >= 0;
    drawBtn(c, k, X, y, W, 42, th.t('discard.plantConfirm'), 'primary', canConfirm, 13.5);
    hit(api, 'act:discardPlant', X, y, W, 42, () => {
      if (!canConfirm || discardPick == null) return;
      const plantNumber = discardPick;
      if (act({ type: 'DISCARD_PLANT', plantNumber })) {
        discardPick = null;
        overlay = null;
        host.requestRender();
      }
    });
  }

  function drawDiscardFuelSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, false);
    const X = 18;
    const W = DESIGN_W - 36;
    const noteLines = (() => { body(c, 10.2, 700); return wrapText(c, th.t('discard.fuelNote'), W); })();
    const remain: Record<FuelId, number> = { fuel_1: 0, fuel_2: 0, fuel_3: 0, fuel_4: 0 };
    let totalRet = 0;
    for (const f of FUEL_ORDER) {
      const held = me.fuel[f] || 0;
      const ret = Math.max(0, Math.min(held, fuelRet[f] || 0));
      remain[f] = held - ret;
      totalRet += ret;
    }
    let feasible = false;
    try {
      feasible = isStorageFeasible(me.plants, remain);
    } catch (e) {
      feasible = false;
    }
    const rowH = 36;
    const sheetH = 48 + noteLines.length * 14 + 10 + 62 + 8 + 4 * (rowH + 4) + 10 + 42 + 8 + 16 + 14;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('discard.fuelTitle'), sheetH, sheetClose);
    let y = fr.bodyTop;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of noteLines) {
      c.fillText(ln, X, y + 6);
      y += 14;
    }
    y += 10;

    // 退回后剩余储存条
    fillRRon(c, X, y, W, 62, 12, rgba(k.ALT, 0.62));
    drawStorageBars(c, th, k, X + 12, y + 5, W - 24, me.storage, remain);
    y += 62 + 8;

    for (const f of FUEL_ORDER) {
      const held = me.fuel[f] || 0;
      const ret = Math.max(0, Math.min(held, fuelRet[f] || 0));
      fillRRon(c, X, y, W, rowH, 12, rgba(k.ALT, 0.55));
      strokeRRon(c, X + 0.7, y + 0.7, W - 1.4, rowH - 1.4, 11.3, mixHex(k.MUTED, 14, k.ALT), 1.2);
      const cy = y + rowH / 2;
      circle(c, X + 22, cy, 12, th.fuelSoft(f), mixHex(th.fuelColor(f), 55, k.S), 1.4);
      drawFuelIcon(c, th, f, X + 22, cy, 18);
      body(c, 11, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(th.fuelLabel(f), X + 40, cy - 6);
      body(c, 9.2, 700);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('discard.fuelHold', { n: held }), X + 40, cy + 7);
      const stCx = X + W - 96;
      drawStepCircle(c, k, stCx, cy, 12, 'minus', ret > 0);
      hit(api, `act:fuelRetMinus:${f}`, stCx - 14, cy - 14, 28, 28, () => {
        if (ret <= 0) return;
        fuelRet = { ...fuelRet, [f]: ret - 1 };
        host.requestRender();
      });
      body(c, 13, 900);
      c.fillStyle = ret > 0 ? k.TEXT : k.MUTED;
      c.textAlign = 'center';
      c.fillText(String(ret), stCx + 30, cy + 0.4);
      drawStepCircle(c, k, stCx + 60, cy, 12, 'plus', ret < held);
      hit(api, `act:fuelRetPlus:${f}`, stCx + 46, cy - 14, 28, 28, () => {
        if (ret >= held) return;
        fuelRet = { ...fuelRet, [f]: ret + 1 };
        host.requestRender();
      });
      y += rowH + 4;
    }
    y += 10;

    drawBtn(c, k, X, y, W, 42, th.t('discard.fuelConfirm', { n: totalRet }), 'primary', feasible && totalRet > 0, 13.5);
    hit(api, 'act:discardFuel', X, y, W, 42, () => {
      if (!feasible || totalRet <= 0) return;
      const fuel: Partial<Record<FuelId, number>> = {};
      for (const f of FUEL_ORDER) if ((fuelRet[f] || 0) > 0) fuel[f] = fuelRet[f];
      if (act({ type: 'DISCARD_FUEL', fuel })) {
        fuelRet = {};
        overlay = null;
        host.requestRender();
      }
    });
    y += 42 + 8;

    body(c, 9.8, 800);
    c.fillStyle = feasible ? successDark(k) : k.DANGER;
    c.textAlign = 'center';
    c.fillText(ellipsize(c, th.t(feasible ? 'discard.fuelOk' : 'discard.fuelNotOk'), W), DESIGN_W / 2, y + 8);
  }

  function drawPowerSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, false);
    const X = 18;
    const W = DESIGN_W - 36;
    const mine = me.plants.slice().sort((a, b) => a - b);
    const planByNum: Record<number, Partial<Record<FuelId, number>>> = {};
    for (const p of v.hints.autoPowerPlan || []) planByNum[p.plantNumber] = p.fuel || {};
    const pickedSet = powerPick.filter((n) => mine.indexOf(n) >= 0);
    const selectedPlants = mine.filter((n) => pickedSet.indexOf(n) >= 0);
    let best = { powered: 0, plan: [] as Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }> };
    try {
      best = maxPowerable(selectedPlants, me.fuel);
    } catch (e) {
      best = { powered: 0, plan: [] };
    }
    const powered = Math.min(best.powered, me.cities.length);
    const income = paymentForOf(powered);
    const noteLines = (() => { body(c, 10.2, 700); return wrapText(c, th.t('power.note'), W); })();
    const rowH = 52;
    const rowGap = 5;
    const listH = mine.length ? mine.length * (rowH + rowGap) - rowGap : 36;
    const sheetH = 48 + noteLines.length * 14 + 10 + listH + 12 + 58 + 12 + 42 + 8 + 34 + 14;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('power.title'), sheetH, sheetClose);
    let y = fr.bodyTop;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of noteLines) {
      c.fillText(ln, X, y + 6);
      y += 14;
    }
    y += 10;

    if (!mine.length) {
      drawEmptyLine(c, k, th.t('power.noPlants'), X, y, W, 36);
      y += 36 + 12;
    } else {
      for (const num of mine) {
        const d = plantDef(num);
        const on = pickedSet.indexOf(num) >= 0;
        fillRRon(c, X, y, W, rowH, 13, on ? accentSoft(k) : rgba(k.ALT, 0.7));
        strokeRRon(c, X + 0.8, y + 0.8, W - 1.6, rowH - 1.6, 12.2, on ? mixHex(k.ACCENT, 54, k.S) : mixHex(k.MUTED, 14, k.ALT), on ? 1.8 : 1.2);
        const cy = y + rowH / 2;
        // 勾选框
        circle(c, X + 20, cy, 10.5, on ? k.PRIMARY : rgba(k.S, 0.9), on ? mixHex(k.PRIMARY, 55, '#000000') : mixHex(k.MUTED, 34, k.S), 1.7);
        if (on) drawIconOn(c, 'check', X + 20, cy, 12, k.ON);
        // 编号徽
        const bw = 24;
        const bh = 18;
        fillRRon(c, X + 38, cy - bh / 2, bw, bh, 5, mixHex(k.PRIMARY, 16, k.S));
        strokeRRon(c, X + 38.6, cy - bh / 2 + 0.6, bw - 1.2, bh - 1.2, 4.4, mixHex(k.PRIMARY, 42, k.S), 1.1);
        body(c, 10.4, 900);
        c.fillStyle = accentDark(k);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(num), X + 38 + bw / 2, cy + 0.4);
        const tx = X + 70;
        body(c, 11.2, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.fillText(ellipsize(c, th.t('power.row', { need: fuelNeedShortOf(th, num), capacity: d ? d.capacity : 0 }), 136), tx, cy - 9);
        // 副行：配给 / 免费 / 燃料不足
        let subTxt = '';
        let subCol = k.MUTED;
        if (d && d.kind === 'eco') {
          subTxt = th.t('power.freeNote');
        } else {
          const pf = planByNum[num];
          if (pf && fuelHoldTextOf(th, pf)) {
            subTxt = planFuelTextOf(th, pf);
            subCol = successDark(k);
          } else {
            subTxt = `${th.t('power.insufficient')} · ${th.t('power.needFuel', { need: fuelNeedShortOf(th, num) })}`;
            subCol = k.DANGER;
          }
        }
        body(c, 9.2, 800);
        c.fillStyle = subCol;
        c.fillText(ellipsize(c, subTxt, 150), tx, cy + 7);
        // 右侧：持有
        drawFuelIcon(c, th, d && d.kind !== 'eco' && d.kind !== 'hybrid' ? d.kind : 'fuel_1', X + W - 118, cy, 14);
        body(c, 9.2, 800);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.fillText(
          ellipsize(c, th.t('power.hold', { list: fuelHoldTextOf(th, me.fuel) || th.t('power.none') }), 92),
          X + W - 10,
          cy + 0.4,
        );
        hit(api, `act:togglePower:${num}`, X, y, W, rowH, () => {
          if (pickedSet.indexOf(num) >= 0) powerPick = pickedSet.filter((n) => n !== num);
          else powerPick = pickedSet.concat(num);
          host.requestRender();
        });
        y += rowH + rowGap;
      }
      y += 12 - rowGap;
    }

    // 预览四格
    const gy = y;
    const gap = 6;
    const cellW = (W - gap * 3) / 4;
    const cells: Array<{ label: string; value: string; coin?: boolean; hl?: boolean }> = [
      { label: th.t('power.supply'), value: String(best.powered) },
      { label: th.t('power.cities'), value: String(me.cities.length) },
      { label: th.t('power.actual'), value: th.t('power.citiesUnit', { n: powered }), hl: true },
      { label: th.t('power.income'), value: String(income), coin: true, hl: true },
    ];
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const cx0 = X + i * (cellW + gap);
      fillRRon(c, cx0, gy, cellW, 58, 13, cell.hl ? successSoft(k) : rgba(k.ALT, 0.72));
      strokeRRon(c, cx0 + 0.7, gy + 0.7, cellW - 1.4, 56.6, 12.3, cell.hl ? mixHex(k.SUCCESS, 46, k.S) : mixHex(k.MUTED, 14, k.ALT), 1.3);
      body(c, 12.6, 900);
      c.fillStyle = cell.hl ? successDark(k) : k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const vw0 = c.measureText(cell.value).width;
      if (cell.coin) {
        drawCoin(c, th, cx0 + cellW / 2 - Math.min(vw0, cellW - 20) / 2 - 8, gy + 21, 14);
        c.textAlign = 'left';
        c.fillText(ellipsize(c, cell.value, cellW - 26), cx0 + cellW / 2 - Math.min(vw0, cellW - 20) / 2 + 1, gy + 21.5);
      } else {
        c.fillText(ellipsize(c, cell.value, cellW - 8), cx0 + cellW / 2, gy + 21.5);
      }
      body(c, 9.2, 700);
      c.fillStyle = cell.hl ? successDark(k) : k.MUTED;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, cell.label, cellW - 6), cx0 + cellW / 2, gy + 43);
    }
    y += 58 + 12;

    const skipTxt = th.t('power.skip');
    body(c, 10.2, 900);
    const skipW = Math.min(W * 0.48, Math.max(84, c.measureText(skipTxt).width + 22));
    const canConfirm = powered > 0 && best.plan.length > 0;
    drawBtn(c, k, X, y, W - skipW - 8, 42, th.t('power.confirmBtn', { powered, income }), 'primary', canConfirm, 12.2);
    hit(api, 'act:powerConfirm', X, y, W - skipW - 8, 42, () => {
      if (!canConfirm) return;
      const plan = best.plan.map((p) => ({ plantNumber: p.plantNumber, fuel: { ...(p.fuel || {}) } }));
      if (act({ type: 'POWER_PLANTS', plan })) {
        overlay = null;
        host.requestRender();
      }
    });
    drawBtn(c, k, X + W - skipW, y, skipW, 42, skipTxt, 'ghost', true, 10.2);
    hit(api, 'act:powerSkip', X + W - skipW, y, skipW, 42, () => {
      if (act({ type: 'POWER_PLANTS', plan: [] })) {
        overlay = null;
        host.requestRender();
      }
    });
    y += 42 + 8;

    body(c, 9.8, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.fillText(ellipsize(c, th.t('power.auto'), W), DESIGN_W / 2, y + 6);
    // 自动最优方案按钮（整行可点，重置勾选）
    hit(api, 'act:powerAuto', X, y - 4, W, 22, () => {
      powerPick = (v.hints.autoPowerPlan || []).map((p) => p.plantNumber).filter((n) => mine.indexOf(n) >= 0);
      host.requestRender();
    });
    void vw;
  }

  /* ====================================================================== *
   * 弹层：城市建造 / 对手 / 记录 / 规则 / 离开
   * ====================================================================== */

  function drawCitySheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number, cityId: CityId): void {
    const c = api.ctx;
    const th = gtheme;
    const def = CITY_BY_ID[cityId];
    const houses = (v.cities[cityId] && v.cities[cityId].houses) || [];
    const inPlay = !!def && v.regionsInPlay.indexOf(def.region) >= 0;
    const q = inPlay ? v.hints.buildable[cityId] : undefined;
    const myTurn = session.isSelfTurn();
    const canBuildTurn = myTurn && v.phase === 'BUILD';
    const reasons = buildReasonsOf(th, v, me, cityId);
    const W = 338;
    const X = (DESIGN_W - W) / 2;
    const innerX = X + 18;
    const innerW = W - 36;
    const limit = slotLimitOf(v.step);
    const regionName = def ? th.regionName(def.region) : '';
    const titleTxt = th.t('build.cityDetailTitle', { city: th.cityName(cityId), region: regionName }) + (inPlay ? '' : `（${th.t('build.reason.notInPlay')}）`);

    // 预计算文本
    body(c, 10, 700);
    const pathNames = q && q.path && q.path.length > 1 ? q.path.map((id) => th.cityName(id)).join(th.t('build.pathArrow')) : '';
    body(c, 10, 700);
    const pathLines = q && q.path && q.path.length > 1 ? wrapText(c, th.t('build.pathLabel', { path: pathNames, cost: q.linkCost }), innerW - 22) : [];
    const legs: Array<{ a: CityId; b: CityId; cost: number }> = [];
    if (q && q.path && q.path.length > 1) {
      for (let i = 0; i + 1 < q.path.length; i++) {
        const a = q.path[i];
        const b = q.path[i + 1];
        legs.push({ a, b, cost: linkCostBetween(a, b) ?? 0 });
      }
    }
    const canHere = !!canBuildTurn && !!q && !!q.affordable && houses.indexOf(session.selfId) < 0;
    let noteTxt = '';
    let noteCol = k.MUTED;
    if (canBuildTurn) {
      if (!canHere) {
        const rs = q ? [th.t('build.reason.poor')] : reasons;
        noteTxt = th.t('build.cannot', { reasons: rs.length ? rs.join(th.t('list.sep')) : '' });
        noteCol = k.DANGER;
      }
    } else if (!inPlay) {
      noteTxt = th.t('build.reason.notInPlay');
    } else if (q) {
      noteTxt = q.affordable ? th.t('build.readonlyOk', { total: q.total }) : th.t('build.readonlyNo', { reasons: th.t('build.reason.poor') });
      noteCol = q.affordable ? successDark(k) : k.MUTED;
    } else {
      noteTxt = th.t('build.readonlyNo', { reasons: reasons.length ? reasons.join(th.t('list.sep')) : '' });
    }
    body(c, 10, 800);
    const noteLines = noteTxt ? wrapText(c, noteTxt, innerW) : [];

    // 高度
    const rowH = 32;
    const totalH = 40;
    let h = 16;
    h += 30 + 4; // 标题
    h += 56 + 10; // 建筑位
    if (q) {
      h += rowH + 6 + rowH + 6; // 糖管费用 + 店铺位费用
      if (q.linkCost === 0 && me.cities.length === 0) h += 14;
      h += 12; // 星点分隔线
      h += totalH + 8; // 合计
      h += 20; // 现金变化
      if (pathLines.length) {
        h += 4 + pathLines.length * 14 + 4 + legs.length * 26 + 4;
      }
      h += 6;
    }
    if (noteLines.length) h += 8 + noteLines.length * 14;
    h += 8;
    if (canHere) h += 42 + 8 + 38;
    else h += 40;
    h += 16;

    let top = Math.max(api.layout.topbar.y + 10, (api.layout.usableBottom - h) / 2 - 6);
    if (top + h > api.layout.usableBottom - 6) top = Math.max(api.layout.topbar.y + 6, api.layout.usableBottom - 6 - h);
    drawSheetScrim(api, k, vx, vy, vw, vh, true);
    drawPanel(c, k, X, top, W, h, 24, 24);
    hit(api, 'sheet:panel', X, top, W, h, noop);
    // 顶部装饰夹
    fillRRon(c, X + W / 2 - 24, top - 3, 48, 6, 3, k.CLASSIC ? mixHex(k.ACCENT, 60, k.S) : mixHex(k.PRIMARY, 55, k.S));
    circle(c, X + W / 2, top + 2, 3.2, k.CLASSIC ? goldColor() : k.PRIMARY);

    let y = top + 16;
    body(c, 17.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, titleTxt, W - 36 - 46), innerX, y + 15);
    drawCheckBtn(c, k, X + W - 28, y + 14, 13, 'close');
    hit(api, 'sheet:close', X + W - 46, y - 3, 36, 36, () => {
      overlay = null;
      selectedCity = null;
      host.requestRender();
    });
    y += 30 + 4;

    // 建筑位：左侧标题 + 右侧方槽（已建 = 玩家色小房 / 本次可建 = 粉色虚框 + / 其余 = 灰虚框 ?）
    body(c, 12.4, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const slotLabel = th.t('build.slotRow', { n: q ? q.slot + 1 : Math.min(houses.length + 1, limit) });
    const boxSz = 48;
    const boxGap = 8;
    const slotLabelMax = innerW - limit * (boxSz + boxGap) - 6;
    const slotLabelShown = ellipsize(c, slotLabel, slotLabelMax);
    c.fillText(slotLabelShown, innerX, y + 27);
    const bx0 = innerX + Math.max(108, c.measureText(slotLabelShown).width + 14);
    for (let i = 0; i < limit; i++) {
      const bx = bx0 + i * (boxSz + boxGap);
      const by = y + 3;
      if (i < houses.length) {
        const seat = seatOf(v, houses[i]);
        fillRRon(c, bx, by, boxSz, boxSz, 13, th.playerSoft(seat));
        strokeRRon(c, bx + 1, by + 1, boxSz - 2, boxSz - 2, 12, th.playerColor(seat), 2);
        const img = images[th.houseToken(seat)];
        if (!drawContain(c, img, bx + 8, by + 8, boxSz - 16, boxSz - 16)) {
          drawIconOn(c, 'star', bx + boxSz / 2, by + boxSz / 2, 22, th.playerColor(seat));
        }
      } else if (i === houses.length && canHere) {
        // 本次可建（当前选择的店铺位）
        fillRRon(c, bx, by, boxSz, boxSz, 13, k.CLASSIC ? accentSoft(k) : '#FCE1E8');
        c.save();
        c.setLineDash([6, 5]);
        strokeRRon(c, bx + 1.2, by + 1.2, boxSz - 2.4, boxSz - 2.4, 12, k.CLASSIC ? mixHex(k.ACCENT, 62, k.S) : k.PRIMARY, 2);
        c.restore();
        drawIconOn(c, 'plus', bx + boxSz / 2, by + boxSz / 2, 22, k.CLASSIC ? accentDark(k) : k.PRIMARY);
      } else {
        fillRRon(c, bx, by, boxSz, boxSz, 13, k.CLASSIC ? rgba(k.ALT, 0.6) : '#F3E7DA');
        c.save();
        c.setLineDash([5, 4]);
        strokeRRon(c, bx + 1.2, by + 1.2, boxSz - 2.4, boxSz - 2.4, 12, mixHex(k.MUTED, 40, k.S), 1.8);
        c.restore();
        body(c, 20, 900);
        c.fillStyle = mixHex(k.MUTED, 55, k.S);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('?', bx + boxSz / 2, by + boxSz / 2 + 1);
      }
    }
    y += 56 + 10;

    if (q) {
      // 费用行（奶油圆角条）：糖管费用 / 店铺位费用
      const costRow = (label: string, val: number, extraNote?: string): void => {
        fillRRon(c, innerX, y, innerW, rowH - 4, 10, k.CLASSIC ? rgba(k.ALT, 0.55) : '#FBEFDD');
        body(c, 11.6, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(label, innerX + 12, y + (rowH - 4) / 2 + 0.4);
        body(c, 13.4, 900);
        c.fillStyle = k.CLASSIC ? accentDark(k) : mixHex(k.PRIMARY, 76, '#8a2a44');
        c.textAlign = 'right';
        c.fillText(`+${val}`, innerX + innerW - 26, y + (rowH - 4) / 2 + 0.4);
        drawFuelIcon(c, th, k.CLASSIC ? 'fuel_2' : 'fuel_1', innerX + innerW - 12, y + (rowH - 4) / 2, 15);
        if (extraNote) {
          body(c, 8.6, 700);
          c.fillStyle = k.MUTED;
          c.textAlign = 'left';
          c.fillText(ellipsize(c, extraNote, innerW - 120), innerX + 12 + 68, y + (rowH - 4) / 2 + 0.4);
        }
        y += rowH + 6;
      };
      costRow(th.t('build.linkCost'), q.linkCost);
      costRow(th.t('build.houseCost'), q.houseCost);
      if (q.linkCost === 0 && me.cities.length === 0) {
        body(c, 9.4, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'left';
        c.fillText(ellipsize(c, `（${th.t('build.startNetwork')}）`, innerW), innerX + 6, y - 2);
        y += 14;
      }
      // 星点虚线分隔
      c.save();
      c.strokeStyle = k.CLASSIC ? rgba(k.ACCENT, 0.55) : rgba(k.PRIMARY, 0.42);
      c.lineWidth = 1.1;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(innerX + 14, y + 5);
      c.lineTo(innerX + innerW - 14, y + 5);
      c.stroke();
      c.restore();
      drawIconOn(c, k.CLASSIC ? 'star' : 'sparkle', innerX + 6, y + 5, 8, k.CLASSIC ? goldColor() : mixHex(k.PRIMARY, 60, k.S));
      drawIconOn(c, k.CLASSIC ? 'star' : 'sparkle', innerX + innerW - 6, y + 5, 8, k.CLASSIC ? goldColor() : mixHex(k.PRIMARY, 60, k.S));
      y += 12;

      // 合计条（粉色渐变 / 经典奶油金）
      const tg = c.createLinearGradient(innerX, 0, innerX + innerW, 0);
      if (k.CLASSIC) {
        tg.addColorStop(0, mixHex(k.ACCENT, 22, k.S));
        tg.addColorStop(1, mixHex(k.ACCENT, 32, k.S));
      } else {
        tg.addColorStop(0, '#FADDE4');
        tg.addColorStop(1, '#F8C9D6');
      }
      fillRRon(c, innerX, y, innerW, totalH, 12, tg);
      strokeRRon(c, innerX + 0.7, y + 0.7, innerW - 1.4, totalH - 1.4, 11.3, k.CLASSIC ? mixHex(k.ACCENT, 48, k.S) : '#F0B3C4', 1.2);
      body(c, 13, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('build.total'), innerX + 12, y + totalH / 2 + 0.4);
      const unit = th.terms.money || '';
      const totRight = innerX + innerW - 30;
      let unitW = 0;
      body(c, 10, 800);
      if (unit) {
        unitW = c.measureText(unit).width;
        c.fillStyle = k.CLASSIC ? accentDark(k) : '#A8324F';
        c.textAlign = 'right';
        c.fillText(unit, totRight, y + totalH / 2 + 1.4);
      }
      body(c, 17, 900);
      c.fillStyle = k.CLASSIC ? accentDark(k) : '#A8324F';
      c.textAlign = 'right';
      c.fillText(String(q.total), totRight - (unit ? unitW + 4 : 0), y + totalH / 2 + 0.4);
      drawFuelIcon(c, th, k.CLASSIC ? 'fuel_2' : 'fuel_1', innerX + innerW - 13, y + totalH / 2, 18);
      y += totalH + 8;

      // 建造后现金
      const cashTxt = th.t('build.cashAfter', { cash: me.money, after: me.money - q.total });
      body(c, 10, 800);
      const cashW = c.measureText(cashTxt).width;
      const cashX = innerX + 4;
      drawCoin(c, th, cashX + 7, y + 8, 15);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(cashTxt, cashX + 17, y + 8.4);
      void cashW;
      y += 20;

      // 最短管道路径与逐段长度
      if (pathLines.length) {
        y += 4;
        body(c, 10, 800);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        let py0 = y;
        for (let li = 0; li < pathLines.length; li++) {
          if (li === 0) drawIconOn(c, k.CLASSIC ? 'star' : 'heart', innerX + 10, py0 + 8, 10, k.CLASSIC ? goldColor() : mixHex(k.PRIMARY, 60, k.S));
          c.fillText(ellipsize(c, pathLines[li], innerW - 24), innerX + 22, py0 + 8.4);
          py0 += 14;
        }
        y = py0 + 4;
        for (const leg of legs) {
          drawPathLeg(c, k, th.cityName(leg.a), th.cityName(leg.b), leg.cost, innerX + 2, y, innerW - 4);
          y += 26;
        }
        y += 4;
      }
      y += 6;
    }

    if (noteLines.length) {
      y += 8;
      body(c, 10, 800);
      c.fillStyle = noteCol;
      c.textAlign = 'center';
      for (const ln of noteLines) {
        c.fillText(ln, X + W / 2, y + 7);
        y += 14;
      }
    }
    y += 8;

    if (canHere && q) {
      drawBtn(c, k, innerX, y, innerW, 42, th.t('build.confirm'), 'primary', true, 14.5);
      hit(api, 'act:build', innerX, y, innerW, 42, () => {
        if (act({ type: 'BUILD_CITY', cityId })) {
          // 建造后保持城市抽屉打开，展示更新后的建筑位与费用
          host.requestRender();
        }
      });
      y += 42 + 8;
      drawBtn(c, k, innerX, y, innerW, 38, th.t('build.cancel'), 'ghost', true, 12.5);
      hit(api, 'sheet:close2', innerX, y, innerW, 38, () => {
        overlay = null;
        selectedCity = null;
        host.requestRender();
      });
    } else {
      drawBtn(c, k, innerX, y, innerW, 40, th.t('build.close'), 'ghost', true, 12.5);
      hit(api, 'sheet:close2', innerX, y, innerW, 40, () => {
        overlay = null;
        selectedCity = null;
        host.requestRender();
      });
    }
  }

  function drawOpponentSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, vx: number, vy: number, vw: number, vh: number, playerId: string): void {
    const c = api.ctx;
    const th = gtheme;
    const p = v.players.find((x) => x.id === playerId);
    if (!p) {
      overlay = null;
      return;
    }
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    const X = 18;
    const W = DESIGN_W - 36;
    const mine = p.plants.slice().sort((a, b) => a - b);
    // 城市 chips 折行
    body(c, 10.2, 900);
    const chips: Array<{ id: CityId; w: number }> = [];
    let rowW = 0;
    let chipRows = 1;
    for (const cid of p.cities.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      const cw = Math.min(W, c.measureText(th.cityName(cid)).width + 22);
      if (rowW + cw > W && rowW > 0) {
        chipRows += 1;
        rowW = 0;
      }
      chips.push({ id: cid, w: cw });
      rowW += cw + 6;
    }
    const chipsH = p.cities.length ? chipRows * 28 + (chipRows - 1) * 6 + 8 : 0;
    const plantsH = mine.length ? mine.length * 44 + 6 : 40;
    const sheetH = 48 + 62 + 12 + plantsH + 10 + 62 + 8 + chipsH + 16;
    drawSheetScrim(api, k, vx, vy, vw, vh, true);
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, p.nickname + (p.id === session.selfId ? ` ${th.t('game.you')}` : ''), sheetH, sheetClose);
    let y = fr.bodyTop;

    // 头部
    drawAvatarDisc(c, k, X + 22, y + 24, 20, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
    body(c, 14.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, p.nickname, 180), X + 52, y + 14);
    body(c, 9.8, 700);
    c.fillStyle = k.MUTED;
    c.fillText(`${th.t('company.cities')} ${p.cities.length} · ${th.t('company.plants')} ${p.plants.length}/${p.maxPlants}`, X + 52, y + 32);
    body(c, 15, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'right';
    {
      const mTxt = String(p.money);
      const mW = c.measureText(mTxt).width;
      c.fillText(mTxt, X + W - 14, y + 22);
      drawCoin(c, th, X + W - 14 - mW - 12, y + 21, 16);
    }
    y += 62 + 12;

    // 电厂
    y = drawSecHead(c, th, k, X, y, W, th.t('company.plants'), undefined, 'plants');
    if (!mine.length) {
      drawEmptyLine(c, k, th.t('company.none'), X, y, W, 34);
      y += 40;
    } else {
      for (const num of mine) {
        drawPlantRow(c, th, k, num, X, y, W, 40, {});
        const d = plantDef(num);
        const hold = d && d.kind === 'eco' ? th.t('power.none') : fuelHoldTextOf(th, p.fuel) || th.t('power.none');
        body(c, 9.6, 800);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.fillText(ellipsize(c, `${th.t('power.hold', { list: hold })}`, 88), X + W - 10, y + 20.5);
        y += 44;
      }
      y += 6;
    }
    y += 10;

    // 储存
    fillRRon(c, X, y, W, 62, 12, rgba(k.ALT, 0.62));
    drawStorageBars(c, th, k, X + 12, y + 5, W - 24, p.storage, p.fuel);
    y += 62 + 8;

    // 城市
    if (p.cities.length) {
      let cx0 = X;
      let cy0 = y;
      for (const ch of chips) {
        if (cx0 + ch.w > X + W + 0.5 && cx0 > X) {
          cx0 = X;
          cy0 += 34;
        }
        fillRRon(c, cx0, cy0, ch.w, 28, 14, th.playerSoft(p.seat));
        strokeRRon(c, cx0 + 0.8, cy0 + 0.8, ch.w - 1.6, 26.4, 13.2, th.playerColor(p.seat), 1.5);
        body(c, 10.2, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.cityName(ch.id), ch.w - 12), cx0 + ch.w / 2, cy0 + 14.4);
        cx0 += ch.w + 6;
      }
    } else {
      body(c, 10.2, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(th.t('company.none'), DESIGN_W / 2, y + 12);
    }
  }

  function buildLogRows(c: any, th: GridTheme, maxW: number): { rows: Array<{ seq: number; lines: string[] }>; totalH: number } {
    const ver = session.stateVersion;
    const seq = session.seq;
    if (logCache && logCache.version === ver && logCache.seq === seq && logCache.themeId === th.themeId && logCache.maxW === maxW) {
      return { rows: logCache.rows, totalH: logCache.totalH };
    }
    const evs = (session.events || []).slice(-60).reverse();
    const rows: Array<{ seq: number; lines: string[] }> = [];
    let totalH = 0;
    body(c, 10.6, 700);
    for (const env of evs) {
      let txt = '';
      try {
        const parts = th.formatEvent(env, { playerName: (pid) => session.playerName(pid) || th.t('game.you') });
        txt = parts.map((p) => p.text).join('').trim();
      } catch (e) {
        txt = '';
      }
      if (!txt) continue;
      const lines = wrapText(c, txt, maxW);
      rows.push({ seq: env.seq, lines });
      totalH += lines.length * 16 + 10;
    }
    logCache = { version: ver, seq, themeId: th.themeId, maxW, rows, totalH };
    return { rows, totalH };
  }

  function drawLogSheet(api: GameSlotApi, k: Tok, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, true);
    const maxH = Math.max(240, bottomY - topLimit);
    const sheetH = Math.min(maxH, 520);
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('log.title'), sheetH, sheetClose);
    const listX = 20;
    const listW = DESIGN_W - 40 - 10;
    const viewH = fr.bodyBottom - fr.bodyTop - 4;
    const { rows, totalH } = buildLogRows(c, th, listW - 16);
    logMaxScroll = Math.max(0, totalH + 8 - viewH);
    if (logScroll > logMaxScroll) logScroll = logMaxScroll;
    if (logScroll < 0) logScroll = 0;

    c.save();
    c.beginPath();
    c.rect(8, fr.bodyTop, DESIGN_W - 16, viewH);
    c.clip();
    c.translate(0, -logScroll);
    let y = fr.bodyTop + 4;
    if (!rows.length) {
      body(c, 11.2, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.empty'), DESIGN_W / 2, fr.bodyTop + viewH / 2);
    } else {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        circle(c, listX + 4, y + 8, 2.6, i === 0 ? k.PRIMARY : mixHex(k.MUTED, 45, k.S));
        body(c, 10.6, i === 0 ? 800 : 700);
        c.fillStyle = i === 0 ? k.TEXT : mixHex(k.TEXT, 88, k.S);
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        for (const ln of row.lines) {
          c.fillText(ln, listX + 16, y + 8);
          y += 16;
        }
        y += 10;
      }
    }
    c.restore();
    if (logMaxScroll > 0) {
      const trackH = viewH - 8;
      const thumbH = Math.max(26, trackH * (viewH / (viewH + logMaxScroll)));
      const thumbY = fr.bodyTop + 4 + (trackH - thumbH) * (logScroll / logMaxScroll);
      fillRRon(c, DESIGN_W - 7, fr.bodyTop + 4, 3, trackH, 1.5, rgba(k.MUTED, 0.16));
      fillRRon(c, DESIGN_W - 7, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.42));
    }
  }

  function drawRulesSheet(api: GameSlotApi, k: Tok, v: GridPlayerView, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const bottomY = api.layout.usableBottom;
    const topLimit = api.layout.topbar.y + 50;
    drawSheetScrim(api, k, vx, vy, vw, vh, true);
    const X = 20;
    const W = DESIGN_W - 40;
    const textW = W - 14;
    const rawPhases = th.t('rules.phases');
    const phases = rawPhases
      .split(/\n|\s*\|\s*/)
      .map((s) => s.replace(/^\d+[.、]\s*/, '').trim())
      .filter((s) => !!s);
    const stepsTxt = th.t('rules.steps', { step2: variantOfView(v).step2Cities });
    const endTxt = th.t('rules.end');
    body(c, 10.2, 700);
    const phaseLines = phases.map((s) => wrapText(c, s, textW));
    const stepLines = wrapText(c, stepsTxt, textW);
    const endLines = wrapText(c, endTxt, textW);
    const payRows = 3;
    const blocksH =
      18 + phaseLines.reduce((s, ls) => s + ls.length * 15 + 3, 0) +
      10 + 18 + stepLines.length * 15 +
      10 + 18 + payRows * 22 +
      10 + 18 + endLines.length * 15;
    const sheetH = 48 + blocksH + 12 + 42 + 14;
    const fr = drawBottomSheetFrame(api, k, bottomY, topLimit, th.t('log.rulesTitle'), sheetH, sheetClose);
    let y = fr.bodyTop;

    const subHead = (text: string): void => {
      body(c, 11.6, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, X, y + 9);
      y += 18;
    };
    subHead(th.t('rules.phasesTitle'));
    for (const ls of phaseLines) {
      circle(c, X + 4, y + 7.5, 2.4, goldColor());
      body(c, 10.2, 700);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of ls) {
        c.fillText(ln, X + 14, y + 7.5);
        y += 15;
      }
      y += 3;
    }
    y += 10;
    subHead(th.t('rules.stepsTitle'));
    body(c, 10.2, 700);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of stepLines) {
      c.fillText(ln, X, y + 7.5);
      y += 15;
    }
    y += 10;
    subHead(th.t('rules.payTitle'));
    {
      const cols = 7;
      const cellW = W / cols;
      const cellH = 22;
      for (let r = 0; r < payRows; r++) {
        for (let col = 0; col < cols; col++) {
          const idx = r * cols + col;
          if (idx >= PAYMENT_TABLE.length) break;
          const cx0 = X + col * cellW;
          const cy0 = y + r * cellH;
          fillRRon(c, cx0 + 1.5, cy0 + 1.5, cellW - 3, cellH - 3, 6, idx === 0 ? rgba(k.ALT, 0.6) : idx % 2 === 0 ? rgba(k.ALT, 0.7) : rgba(k.ALT, 0.4));
          body(c, 9.4, 800);
          c.fillStyle = k.TEXT;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`${idx}→${PAYMENT_TABLE[idx]}`, cx0 + cellW / 2, cy0 + cellH / 2 + 0.4);
        }
      }
      y += payRows * cellH;
    }
    y += 10;
    subHead(th.t('rules.endTitle'));
    body(c, 10.2, 700);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of endLines) {
      c.fillText(ln, X, y + 7.5);
      y += 15;
    }
    y += 12;
    drawBtn(c, k, X, y, W, 42, th.t('rules.close'), 'primary', true, 13.5);
    hit(api, 'sheet:close2', X, y, W, 42, sheetClose);
  }

  function drawExitSheet(api: GameSlotApi, k: Tok, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const w = 320;
    const isOnline = !!onlineSession;
    body(c, 11.5, 700);
    const bodyLines = wrapText(c, th.t(isOnline ? 'game.exit.body' : 'game.exit.bodySolo'), w - 44);
    const btnH = 40;
    const btnN = 2;
    const h = 46 + bodyLines.length * 17 + 16 + btnN * btnH + (btnN - 1) * 8 + 18;
    const dx = (DESIGN_W - w) / 2;
    const dy = Math.max(api.layout.topbar.y + 20, (api.layout.usableBottom - h) / 2 - 14);
    drawSheetScrim(api, k, vx, vy, vw, vh, true);
    drawPanel(c, k, dx, dy, w, h, 22, 22);
    hit(api, 'sheet:panel', dx, dy, w, h, noop);
    body(c, 15, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.exit.title'), dx + w / 2, dy + 28);
    body(c, 11.5, 700);
    c.fillStyle = k.MUTED;
    let ty = dy + 46;
    for (const ln of bodyLines) {
      c.fillText(ln, dx + w / 2, ty + 8);
      ty += 17;
    }
    let by = dy + h - 18 - btnH * btnN - (btnN - 1) * 8;
    const bw = w - 40;
    drawBtn(c, k, dx + 20, by, bw, btnH, th.t('game.exit.stay'), 'primary', true, 13);
    hit(api, 'sheet:close2', dx + 20, by, bw, btnH, sheetClose);
    by += btnH + 8;
    if (isOnline) {
      drawBtn(c, k, dx + 20, by, bw, btnH, th.t('game.exit.auto'), 'ghost', true, 13);
      hit(api, 'game:leaveAuto', dx + 20, by, bw, btnH, () => leaveOnlineAndExit());
    } else {
      drawBtn(c, k, dx + 20, by, bw, btnH, th.t('game.exit.leave'), 'ghost', true, 13);
      hit(api, 'game:leave', dx + 20, by, bw, btnH, () => host.exitToLobby());
    }
  }

  function drawOverlaySheet(api: GameSlotApi, k: Tok, v: GridPlayerView, me: GridPlayerViewPlayer, vx: number, vy: number, vw: number, vh: number): void {
    if (!overlay) return;
    switch (overlay.kind) {
      case 'nominate':
        drawNominateSheet(api, k, v, me, vx, vy, vw, vh);
        break;
      case 'bid':
        drawBidSheet(api, k, v, me, vx, vy, vw, vh);
        break;
      case 'discardPlant':
        drawDiscardPlantSheet(api, k, v, me, vx, vy, vw, vh);
        break;
      case 'discardFuel':
        drawDiscardFuelSheet(api, k, v, me, vx, vy, vw, vh);
        break;
      case 'power':
        drawPowerSheet(api, k, v, me, vx, vy, vw, vh);
        break;
      case 'city':
        if (overlay.cityId) drawCitySheet(api, k, v, me, vx, vy, vw, vh, overlay.cityId);
        break;
      case 'opponent':
        if (overlay.playerId) drawOpponentSheet(api, k, v, vx, vy, vw, vh, overlay.playerId);
        break;
      case 'log':
        drawLogSheet(api, k, vx, vy, vw, vh);
        break;
      case 'rules':
        drawRulesSheet(api, k, v, vx, vy, vw, vh);
        break;
      case 'exit':
        drawExitSheet(api, k, vx, vy, vw, vh);
        break;
      default:
        break;
    }
  }

  /* ====================================================================== *
   * 联机流程（云函数房间）
   * ====================================================================== */

  function onlineErrText(code: string): string {
    const key = ROOM_ERROR_KEYS[code];
    if (key) return gtheme.t(key);
    if (isEngineErrorCode(code)) return gtheme.errText(code);
    return gtheme.t('game.remote.err.network');
  }

  function onlineMembers(): any[] {
    return ((onlineRoom && onlineRoom.members) || []).slice().sort((a: any, b: any) => a.seat - b.seat);
  }

  function onlineIngestChat(room: any): void {
    const list = room && Array.isArray(room.chat) ? room.chat : [];
    let maxId = 0;
    for (const m of list) if (m && typeof m.id === 'number' && m.id > maxId) maxId = m.id;
    if (onlineChatSeen < 0) {
      onlineChatSeen = maxId;
      return;
    }
    const selfPid = room.selfPid || (onlineRoom && onlineRoom.selfPid) || session.selfId;
    for (const m of list) {
      if (!m || typeof m.id !== 'number' || m.id <= onlineChatSeen) continue;
      const member = ((room.members || []) as any[]).find((x: any) => x && x.pid === m.pid);
      const nm = (member && member.nickname) || session.playerName(m.pid) || m.nickname || '';
      pushChat(m.pid, nm, m.text, m.pid === selfPid);
    }
    if (maxId > onlineChatSeen) onlineChatSeen = maxId;
  }

  function onlineApplyRoom(room: any): void {
    if (!room || !room.code) return;
    if (onlineRoom && typeof room.stateVersion === 'number' && typeof onlineRoom.stateVersion === 'number') {
      if (room.stateVersion < onlineRoom.stateVersion) return;
    }
    const prevStatus = onlineRoom && onlineRoom.status;
    onlineRoom = room;
    onlineIngestChat(room);
    if (onlineSession) onlineSession.applyRoom(room);
    if (mode === 'online-room') ensureImages();
    if (mode === 'online-room' && (room.status === 'playing' || room.status === 'ended')) {
      enterOnlineGame();
      return;
    }
    if (mode === 'game' && onlineSession) {
      if (room.status === 'waiting') {
        mode = 'online-room';
        onlineLeaveOpen = false;
        lastVersion = -1;
        lastDecisionKey = '';
        lastActiveId = '';
        resetAllUi();
        resetChat();
        roomScroll = 0;
        host.requestRender();
        return;
      }
      syncView();
    }
    void prevStatus;
    host.requestRender();
  }

  function enterOnlineGame(): void {
    if (!onlineSession) return;
    mode = 'game';
    lastVersion = -1;
    lastDecisionKey = '';
    lastActiveId = '';
    onlineLeaveOpen = false;
    zoom = ZOOM_DEFAULT;
    mapPan = { x: 0, y: 0 };
    mapCentered = false;
    resetAllUi();
    resetChat();
    lastEventSeq = maxEventSeq();
    syncView();
    host.requestRender();
  }

  function onlineSync(): void {
    if (disposed || !onlineCall || !onlineCode || !onlineSession) return;
    if (mode !== 'online-room' && mode !== 'game') return;
    if (onlineSyncing) return;
    onlineSyncing = true;
    Promise.resolve(onlineCall('sync', { code: onlineCode }, 5000))
      .then((res) => {
        onlineSyncing = false;
        if (disposed) return;
        if (res && res.ok && res.room) {
          onlineNetWarned = false;
          onlineApplyRoom(res.room);
          return;
        }
        if (res && res.ok === false && (res.error === 'ROOM_NOT_FOUND' || res.error === 'NOT_IN_ROOM')) {
          const msg = onlineErrText(res.error);
          stopOnline();
          onlineSession = null;
          mode = 'room';
          host.exitToLobby(msg);
          return;
        }
        if (!res && !onlineNetWarned) {
          onlineNetWarned = true;
          showToast(gtheme.t('game.remote.err.network'));
        }
      })
      .catch(() => {
        onlineSyncing = false;
        if (!disposed && !onlineNetWarned) {
          onlineNetWarned = true;
          showToast(gtheme.t('game.remote.err.network'));
        }
      });
  }

  function armOnlinePoll(): void {
    if (onlinePollTimer || disposed) return;
    const delay = DEBUG ? 550 : 2000;
    onlinePollTimer = setTimeout(() => {
      onlinePollTimer = 0;
      if (disposed) return;
      if (!onlineSession) return;
      if (mode === 'online-room' || mode === 'game') {
        onlineSync();
        armOnlinePoll();
      }
    }, delay);
  }

  function stopOnline(): void {
    if (onlinePollTimer) {
      clearTimeout(onlinePollTimer);
      onlinePollTimer = 0;
    }
  }

  function leaveOnlineAndExit(): void {
    const code = onlineCode;
    const call = onlineCall;
    stopOnline();
    onlineSession = null;
    mode = 'room';
    if (call && code) {
      try {
        Promise.resolve(call('leaveRoom', { code }, 4000)).catch(() => undefined);
      } catch (e) {
        // 忽略
      }
    }
    host.exitToLobby();
  }

  function onlineAction(action: string, payload: Record<string, any>): void {
    if (!onlineCall || !onlineCode || onlineBusy) return;
    onlineBusy = true;
    Promise.resolve(onlineCall(action, { code: onlineCode, ...payload }, 6000))
      .then((res) => {
        onlineBusy = false;
        if (disposed) return;
        if (res && res.ok && res.room) {
          onlineNetWarned = false;
          onlineApplyRoom(res.room);
          return;
        }
        const err = res && res.error ? String(res.error) : 'NETWORK';
        showToast(onlineErrText(err));
        if (res && res.room) onlineApplyRoom(res.room);
      })
      .catch(() => {
        onlineBusy = false;
        if (!disposed) showToast(gtheme.t('game.remote.err.network'));
      });
  }

  function copyRoomCode(): void {
    const code = onlineCode;
    let ok = false;
    try {
      if (host.copyText) ok = !!host.copyText(code);
    } catch (e) {
      ok = false;
    }
    showToast(ok ? gtheme.t('game.remote.copied', { code }) : gtheme.t('game.remote.copyFail'));
  }

  function shareRoomCode(): void {
    const code = onlineCode;
    const title = gtheme.t('game.remote.shareTitle', { title: gtheme.data.gameTitle, code });
    let r: 'share' | 'copied' | 'none' = 'none';
    try {
      if (host.shareInvite) {
        const got = host.shareInvite({ title, query: `room=${code}` });
        if (got === 'share' || got === 'copied') r = got;
      }
    } catch (e) {
      r = 'none';
    }
    showToast(
      gtheme.t(r === 'share' ? 'game.room.inviteToast' : r === 'copied' ? 'game.remote.inviteCopied' : 'game.remote.inviteNone', { code }),
    );
  }

  /* ====================================================================== *
   * 局内聊天面板 + 弹幕
   * ====================================================================== */

  function drawChatPanel(c: any, th: GridTheme, k: Tok, api: GameSlotApi): void {
    const px = 14;
    const pw = DESIGN_W - 28;
    const py = api.layout.topbar.y + 44 + 6;
    const ph = 272;
    drawPanel(c, k, px, py, pw, ph, 20, 20);
    hit(api, 'chat:panel', px, py, pw, ph, noop);
    api.setDisplay(15);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.chat.title'), px + 16, py + 20);
    circle(c, px + pw - 22, py + 20, 13, rgba(k.ALT, 0.96), mixHex(k.MUTED, 18, k.S), 1.5);
    drawIconOn(c, 'close', px + pw - 22, py + 20, 12, k.TEXT);
    hit(api, 'chat:close', px + pw - 38, py + 4, 32, 32, () => closeChatPanel());

    const iy = py + 38;
    const rowH = 34;
    body(c, 11.5, 900);
    const sendTxt = th.t('game.chat.send');
    const sendW = Math.max(54, c.measureText(sendTxt).width + 24);
    const sendX = px + pw - 12 - sendW;
    const inputX = px + 12;
    const inputW = sendX - 8 - inputX;
    fillRRon(c, inputX, iy, inputW, rowH, 17, chatKbOpen ? mixHex(k.PRIMARY, 10, k.S) : rgba(k.ALT, 0.96));
    strokeRRon(c, inputX + 0.75, iy + 0.75, inputW - 1.5, rowH - 1.5, 16.25, chatKbOpen ? mixHex(k.PRIMARY, 56, k.S) : mixHex(k.MUTED, 22, k.S), 1.5);
    body(c, 12, 700);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const hasDraft = chatDraft.trim().length > 0;
    c.fillStyle = hasDraft ? k.TEXT : k.MUTED;
    c.fillText(ellipsize(c, hasDraft ? chatDraft : th.t('game.chat.placeholder'), inputW - 24), inputX + 12, iy + rowH / 2 + 0.4);
    hit(api, 'chat:input', inputX, iy, inputW, rowH, () => openChatInput());
    drawBtn(c, k, sendX, iy, sendW, rowH, sendTxt, 'primary', hasDraft, 11.5);
    hit(api, 'chat:send', sendX, iy, sendW, rowH, () => {
      if (!chatDraft.trim()) return;
      sendChat();
      host.requestRender();
    });

    const listX = px + 14;
    const listW = pw - 28;
    const listTop = iy + rowH + 10;
    const listBottom = py + ph - 10;
    const lineH = 23;
    const maxRows = Math.max(1, Math.floor((listBottom - listTop) / lineH));
    body(c, 11.2, 700);
    if (!chatLog.length) {
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.empty'), px + pw / 2, (listTop + listBottom) / 2);
      return;
    }
    const shown = chatLog.slice(Math.max(0, chatLog.length - maxRows));
    const startY = listTop + Math.max(0, (maxRows - shown.length) * lineH);
    for (let i = 0; i < shown.length; i++) {
      const msg = shown[i];
      const ly = startY + i * lineH + lineH / 2;
      if (i > 0) {
        c.strokeStyle = rgba(k.MUTED, 0.14);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(listX, ly - lineH / 2);
        c.lineTo(listX + listW, ly - lineH / 2);
        c.stroke();
      }
      body(c, 11.2, 700);
      const ell = ellipsize(c, `${msg.name}：${msg.text}`, listW);
      c.fillStyle = msg.self ? accentDark(k) : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ell, listX, ly + 0.4);
    }
  }

  function drawDanmaku(c: any, api: GameSlotApi, k: Tok, v: GridPlayerView): void {
    if (!danmaku.length) return;
    const now = Date.now();
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vw = vp.width / f.s;
    const tb = api.layout.topbar;
    const top = tb.y + 44 + 5 + 34 + 6 + 46 + 10;
    const laneH = 26;
    const laneCount = 5;
    c.save();
    for (const dm of danmaku) {
      const p = (now - dm.t0) / dm.dur;
      if (p < 0 || p > 1) continue;
      body(c, 11.5, 800);
      const text = `${dm.name}：${dm.text}`;
      const tw = c.measureText(text).width;
      const pw = tw + 22;
      const ph = 24;
      const x = vx + vw + 6 - p * (vw + pw + 24);
      const lane = ((dm.lane % laneCount) + laneCount) % laneCount;
      const y = top + lane * laneH;
      const cy = y + ph / 2;
      c.save();
      c.shadowColor = rgba(k.TEXT, 0.2);
      c.shadowBlur = 6;
      c.shadowOffsetY = 2;
      fillRRon(c, x, y, pw, ph, ph / 2, dm.self ? rgba(k.PRIMARY, 0.94) : rgba(k.S, 0.95));
      c.restore();
      if (!dm.self) strokeRRon(c, x + 0.75, y + 0.75, pw - 1.5, ph - 1.5, ph / 2 - 0.75, mixHex(k.ACCENT, 42, k.S), 1.5);
      body(c, 11.5, 800);
      c.fillStyle = dm.self ? k.ON : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, x + 11, cy + 0.4);
    }
    c.restore();
  }

  /* ====================================================================== *
   * 壳模型 / 调试快照
   * ====================================================================== */

  function buildModel(): GameShellModel {
    const bg = images[gtheme.backgroundPath()] || null;
    return {
      roundText: '',
      turnText: '',
      pill: null,
      banner: null,
      players: [],
      ticker: { tag: '', parts: [], fallback: '' },
      tickerButton: null,
      bottomHeight: 0,
      resIconImg: null,
      background: bg,
      onBack: () => {
        if (mode === 'game' && !session.ended) {
          overlay = { kind: 'exit' };
          host.requestRender();
        } else if (mode === 'online-room') {
          onlineLeaveOpen = true;
          host.requestRender();
        } else {
          host.exitToLobby();
        }
      },
    };
  }

  function onlineDebug(): any {
    const room = onlineRoom;
    if (!room) return null;
    return {
      code: room.code || onlineCode,
      status: room.status,
      isHost: !!room.isHost,
      selfPid: room.selfPid || null,
      canStart: !!room.canStart,
      minPlayers: room.minPlayers || 2,
      maxPlayers: room.maxPlayers || 4,
      config: { ...(room.config || {}) },
      configOptions: room.configOptions ? { ...(room.configOptions || {}) } : null,
      members: ((room.members || []) as any[]).map((m) => ({
        pid: m.pid,
        nickname: m.nickname,
        avatar: m.avatar,
        seat: m.seat,
        isBot: !!m.isBot,
        isHost: !!m.isHost,
        ready: !!m.ready,
        isSelf: !!m.isSelf,
        online: !!m.online,
      })),
      actions: ((room.actions || []) as any[]).length,
      serverNow: room.serverNow || 0,
      turnDeadline: room.turnDeadline || 0,
      pollMs: DEBUG ? 550 : 2000,
    };
  }

  function debugSnapshot(): any {
    const hasView = !!session.view && Array.isArray((session.view as any).players);
    const base: any = {
      themeId: gtheme.themeId,
      mode,
      online: onlineDebug(),
      room: {
        players: roomPlayerCount(),
        bots: roomBots.slice(),
        maxPlayers: 4,
        turnTimeoutSeconds: roomTimeout,
        regionMode: roomRegionMode,
        regions: roomRegions.slice(),
        regionNeed: regionCountFor(roomPlayerCount()),
        regionStatus: regionSelStatus(roomRegions, regionCountFor(roomPlayerCount())),
        canStart: roomBots.length >= 1 && (roomRegionMode !== 'manual' || regionSelStatus(roomRegions, regionCountFor(roomPlayerCount())) === 'ok'),
        timeoutOptions: TIMEOUT_OPTIONS.slice(),
        scrollMax: roomScrollMax,
        scroll: roomScroll,
      },
      ended: session.ended,
      stateVersion: session.stateVersion,
      myTurn: hasView ? session.isSelfTurn() : false,
      ui: {
        tab,
        overlay,
        nomPlant,
        bidValue,
        discardPick,
        fuelRet: { ...fuelRet },
        fuelBuy,
        powerPick: powerPick.slice(),
        selectedCity,
        banner: banner ? banner.text : null,
        toast: toast ? toast.msg : null,
        logScroll,
        logMaxScroll,
        contentMaxScroll,
        tabScroll: { ...tabScroll },
        map: { zoom, pan: { ...mapPan }, centered: mapCentered, rect: mapRect },
      },
      chat: {
        open: chatOpen,
        kbOpen: chatKbOpen,
        draft: chatDraft,
        messages: chatLog.map((m) => ({ id: m.id, pid: m.pid, name: m.name, text: m.text, self: m.self })),
        danmaku: danmaku.map((d) => ({ id: d.id, name: d.name, text: d.text, self: d.self, lane: d.lane })),
        botChatCount,
      },
      timer: {
        totalSeconds: session.config.turnTimeoutSeconds || 0,
        secondsLeft: selfSecondsLeft(),
        active: myTurnActive,
        autoPilot,
        deadline: turnDeadline,
      },
      hits: debugHits.slice(),
    };
    if (!hasView) return base;
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId) || null;
    base.phase = v.phase;
    base.round = v.round;
    base.step = v.step;
    base.step3Pending = v.step3Pending;
    base.step3CardInMarket = v.step3CardInMarket;
    base.isBotTurn = session.isBotTurn();
    base.activeId = v.activePlayerId;
    base.current = session.currentPlayer();
    base.config = { ...session.config };
    base.regionsInPlay = v.regionsInPlay.slice();
    base.players = session.players.map((p) => ({ ...p }));
    base.me = me ? { id: me.id, money: me.money, plants: me.plants.slice(), cities: me.cities.slice(), fuel: { ...me.fuel } } : null;
    base.view = v;
    base.rankings = session.rankings;
    base.seed = session.seed;
    base.startedAt = session.startedAt;
    base.events = (session.events || []).map((e) => ({ seq: e.seq, event: e.event }));
    return base;
  }

  /* ====================================================================== *
   * 渲染器对象
   * ====================================================================== */

  const renderer: GameRendererInstance = {
    ready() {
      return readyPromise;
    },
    getShellModel() {
      return buildModel();
    },
    isFullScreen() {
      return true;
    },
    renderScreen(api: GameSlotApi) {
      if (mode === 'online-room') renderOnlineRoom(api);
      else if (mode === 'game') renderGame(api);
      else renderRoom(api);
    },
    renderMain() {
      /* 整屏自绘，不走 GameShell 槽位 */
    },
    renderBottom() {
      /* 整屏自绘 */
    },
    onKeyboardInput(value: string) {
      onKeyboardInput(value);
    },
    onKeyboardConfirm(value: string) {
      onKeyboardConfirm(value);
    },
    onKeyboardComplete() {
      onKeyboardComplete();
    },
    onThemeChanged(themeId: string) {
      gtheme = new GridTheme(themeId);
      gtheme.images = images;
      logCache = null;
      if (mode === 'room') {
        roomBots = roomBotPool();
        if (roomRegionMode === 'manual') roomRegions = pickConnectedDefault(regionCountFor(roomPlayerCount()));
      }
      readyPromise = ensureImages();
      host.requestRender();
    },
    onPointerDown(lx: number, ly: number) {
      onPointerDown(lx, ly);
    },
    onPointerMove(lx: number, ly: number) {
      onPointerMove(lx, ly);
    },
    onPointerUp(lx: number, ly: number) {
      onPointerUp(lx, ly);
    },
    onPointerCancel() {
      onPointerUp();
    },
    dispose() {
      disposed = true;
      stopOnline();
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = 0;
      }
      if (clockTimer) {
        clearTimeout(clockTimer);
        clockTimer = 0;
      }
      if (danmakuTimer) {
        clearTimeout(danmakuTimer);
        danmakuTimer = 0;
      }
      if (chatKbOpen) {
        chatKbOpen = false;
        try {
          if (host.hideKeyboard) host.hideKeyboard();
        } catch (e) {
          // 忽略
        }
      }
      clearToastTimer();
      clearBannerTimer();
    },
  };

  gtheme.images = images;
  readyPromise = ensureImages();
  if (DEBUG) {
    (bghScope as any).__bghGridDebug = {
      snapshot: debugSnapshot,
      shortenSelfTimer(seconds = 1): boolean {
        if (mode !== 'game' || session.ended || autoPilot || onlineSession) return false;
        ensureTurnClock();
        if (!session.isSelfTurn() || !myTurnActive) return false;
        turnDeadline = Date.now() + Math.max(0.2, Number(seconds) || 1) * 1000;
        lastClockSec = -1;
        armClock();
        host.requestRender();
        return true;
      },
    };
  }
  if (launchCtx.mode === 'online' && onlineCall && onlineRoom) {
    onlineSession = new OnlineGridSession({
      code: onlineCode,
      selfName,
      botNames: roomBotPool(),
      room: onlineRoom,
      call: onlineCall,
      onUpdate: () => {
        if (disposed) return;
        syncView();
        host.requestRender();
      },
      onError: (code) => {
        if (disposed) return;
        showToast(onlineErrText(code));
      },
    });
    session = onlineSession;
    if (onlineRoom.status === 'playing' || onlineRoom.status === 'ended') {
      enterOnlineGame();
    } else {
      mode = 'online-room';
      host.requestRender();
    }
    armOnlinePoll();
  } else {
    host.requestRender();
  }
  return renderer;
}








