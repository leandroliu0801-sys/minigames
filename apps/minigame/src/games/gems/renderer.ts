/**
 * S6 · gems 单机对局渲染器（分包内，真实交互 + 结算）
 *
 * 对应 H5 apps/web/src/games/gems-core/ui/GemsGameScreen.tsx + dialogs.tsx + GemsResultScreen.tsx 的口径：
 *   renderMain   ：美食家横条（点开详情）+ 3 层甜品柜（竖排层名 / 盲盒牌堆可点盲抽 / 4 张明牌可点开卡牌详情；
 *                  可购绿框、金蜂蜜可抵金虚线框；合法操作来自内核 validActions / hints）
 *   renderBottom ：资源区（6 个食材圆片可点选，选中高亮 + 数量徽标，非我方回合/已空置灰）
 *                  + 我的资产区（美味星 / 手牌 n/10 超限变红 / 常备 / 6 格食材 / 预留篮 3 槽可点开详情）
 *   renderOverlay：常驻热区（播报条点开对局记录、对手条点开对手详情）+ 浮动确认条（已选食材 → 清空 / 收集）
 *                  + 卡牌详情底部抽屉（费用 / 常备抵扣逐项算式 / 金蜂蜜补差 / 预留与购买按钮，非法置灰并拦截提示）
 *                  + 盲抽确认 / 超限放回（步进器）/ 美食家多选一 / 对手与美食家详情 / 对局记录（可拖动滚动）
 *                  + 离开确认 / Toast / 结算页（名次 / 分数 / 本局小结 / 再来一局 / 返回大厅）
 *   壳模型      ：顶栏轮次与行动者、状态胶囊、终局倒计时横幅、对手条、播报条（最近一条事件按主题 logTemplates 渲染）
 *
 * 交互模型：即时模式（每次状态变化 → host.requestRender() → 重新绘制并登记热区 / 点击热区由主包 handleTap 命中）。
 * 对局状态由 session.ts（本地 gems-core）权威推进；AI 对手用 pickBotAction 定时托管，每步之间留出思考间隔。
 * 所有玩家可见文案来自当前主题词表（GEMS_THEME_DATA），不写死玩法文案；设计坐标 390×844（与 GameShell 同一设计框）。
 */
import { ALL_PATRONS, gemsCorePlugin, type GemsAction, type GemsCardAfford, type GemsCardDef, type GemsPatronDef, type GemsPlayerView, type GemsReservedCard } from '@boardgame/gems-core';
import type { BonusResourceId, ResourceId, TierId } from '@boardgame/shared';
import { drawIconOn } from '../../platform/icons.ts';
import {
  drawCoverOn,
  fillRRon,
  mixHex,
  rgba,
  rrPathOn,
  strokeRRon,
} from '../../platform/style.ts';
import type { ThemeRuntime } from '../../theme/index.ts';
import type {
  GameLaunchContext,
  GameMountHost,
  GameRect,
  GameRendererInstance,
  GameShellLayout,
  GameShellModel,
  GameSlotApi,
  ShellTickerPart,
} from '../../platform/game-shell.ts';
import { shellTickerButtonRect } from '../../platform/game-shell.ts';
import { ALL_RES, BONUS_RES, GemsTheme, TIER_NO, TIER_ORDER, totalRes } from './theme.ts';
import { createGemsSession, type GemsSessionLike } from './session.ts';
import { OnlineGemsSession, ROOM_ERROR_KEYS, isEngineErrorCode } from './online.ts';
import { cardById } from './fixtures.ts';

/* ========================================================================== *
 * 常量 / 小工具
 * ========================================================================== */

/** 层 → 代表色资源（tier1 绿系 res_3 / tier2 红系 res_4 / tier3 金系 wild） */
const TIER_RES: Record<TierId, string> = { tier_1: 'res_3', tier_2: 'res_4', tier_3: 'wild' };
const TIER_BORDER_MIX: Record<TierId, number> = { tier_1: 58, tier_2: 52, tier_3: 68 };
const TIER_DECK_MIX: Record<TierId, number> = { tier_1: 52, tier_2: 48, tier_3: 54 };

/** 底部面板：资源区 56 + 间距 6 + 资产区 121 = 183 */
const BANK_H = 56;
const BANK_GAP = 6;
const ASSETS_H = 121;
const BOTTOM_H = BANK_H + BANK_GAP + ASSETS_H;
/** 常备一行放不下时（如 5 种齐了）换到第二行：资产区 / 底部面板额外高度 */
const BONUS_ROW_H = 22;
const BONUS_CHIP_FONT = 11.5;

/** 局内聊天 */
const CHAT_MAX = 40;
const CHAT_LOG_MAX = 40;
const CHAT_DANMAKU_LIFE = 5200;

const RESERVED_MAX = 3;
const HAND_LIMIT = 10;
const DESIGN_W = 390;
const DESIGN_H = 844;
const FONT = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';

/** 仅调试模式（预览壳 / 单测注入 __BGH_TEST__）：记录常备 chips 的绘制矩形，供自动验收断言 5 个全部在面板内 */
let debugBonusChips: Array<{ id: string; x: number; y: number; w: number; h: number }> = [];
let debugBonusOverflow = false;

const bghScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
/** 预览壳里注入 __BGH_TEST__ 时开启只读调试快照（真机 / 开发者工具不注入，不暴露） */
const DEBUG = !!(bghScope && bghScope.__BGH_TEST__);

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
  };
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
function dangerDark(c: Tok): string {
  return mixHex(c.DANGER, 76, '#000000');
}

/** 居中 contain 绘制图片 */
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

function isReservedCard(x: any): x is GemsReservedCard {
  return !!x && typeof x === 'object' && !!x.card && typeof x.card.id === 'string';
}

/** 单行省略（需先设好字体） */
function ellipsize(c: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (c.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

/** 纯文本折行（需先设好字体） */
function wrapText(c: any, text: string, maxW: number): string[] {
  const out: string[] = [];
  const paras = String(text).split('\n');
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

function findOnBoard(view: GemsPlayerView, cardId: string): { card: GemsCardDef; tier: TierId; index: number } | null {
  for (const tier of TIER_ORDER) {
    const row = view.boardCards?.[tier] ?? [];
    for (let i = 0; i < row.length; i++) {
      const card = row[i];
      if (card && card.id === cardId) return { card, tier, index: i };
    }
  }
  return null;
}

function visibleReserved(p: GemsPlayerView['players'][number]): Array<{ card: GemsCardDef; fromDeck: boolean }> {
  const out: Array<{ card: GemsCardDef; fromDeck: boolean }> = [];
  for (const r of p.reservedCards || []) {
    if (isReservedCard(r)) out.push({ card: r.card, fromDeck: r.fromDeck });
  }
  return out;
}

type ViewPlayer = GemsPlayerView['players'][number];
type DebugHit = { id: string; x: number; y: number; w: number; h: number };
type Frame = { s: number; ox: number; oy: number };

/* ========================================================================== *
 * 顾客横条（renderMain 顶部，高 46）
 * ========================================================================== */

function drawPatronCard(c: any, th: GemsTheme, k: Tok, pt: GemsPatronDef, bonuses: Record<string, number>, x: number, y: number, w: number, h: number): void {
  const reqs = BONUS_RES.filter((r) => (pt.requirements[r] ?? 0) > 0);
  const unmet = reqs.reduce((s, r) => s + Math.max(0, (pt.requirements[r] ?? 0) - (bonuses[r] ?? 0)), 0);
  const near = unmet === 1;
  hardRR(c, x, y, w, h, 14, 2, rgba(k.MUTED, 0.14));
  fillRRon(c, x, y, w, h, 14, rgba(k.S, 0.94));
  strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 13.2, near ? mixHex(k.ACCENT, 72, k.S) : mixHex(k.MUTED, 20, k.S), 1.6);
  if (near) strokeRRon(c, x - 1.4, y - 1.4, w + 2.8, h + 2.8, 15.4, rgba(k.ACCENT, 0.3), 2);

  // 第一行：圆头像 + 分数
  const fr = 11;
  const fcx = x + 5 + fr;
  const fcy = y + 4 + fr;
  circle(c, fcx, fcy, fr, k.ALT, k.S, 1.4);
  const face = th.patronPortrait(pt.id);
  const faceImg = face ? th.images?.[face] : null;
  if (faceImg) {
    clipRR(c, fcx - fr, fcy - fr, fr * 2, fr * 2, fr, () => drawCoverOn(c, faceImg, fcx - fr, fcy - fr, fr * 2, fr * 2));
  }
  circle(c, fcx, fcy, fr, undefined, k.S, 1.4);

  // 分数：星 + 数字（紧跟头像右侧）
  const ptsTxt = String(pt.points);
  body(c, 10.5, 900);
  const pw = 10 + 1 + c.measureText(ptsTxt).width;
  let px = fcx + fr + 4;
  if (px + pw > x + w - 4) px = x + w - 4 - pw;
  drawIconOn(c, 'star', px + 5, fcy, 10, accentMid(k));
  c.fillStyle = accentMid(k);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(ptsTxt, px + 11, fcy + 0.3);

  // 第二行：需求（食材图标 + 数量；满足 → 绿色）
  const ry = y + h - 3 - 6.5;
  const items = reqs.map((r) => {
    body(c, 10, 800);
    const txt = String(pt.requirements[r] ?? 0);
    return { r, txt, tw: 10 + 0.8 + c.measureText(txt).width, done: (bonuses[r] ?? 0) >= (pt.requirements[r] ?? 0) };
  });
  const gap = 2.6;
  const totalW = items.reduce((s, it) => s + it.tw, 0) + gap * Math.max(0, items.length - 1);
  let ix = x + Math.max(3, (w - totalW) / 2);
  for (const it of items) {
    const col = it.done ? successDark(k) : k.MUTED;
    const img = th.images?.[th.resIcon(it.r)];
    if (img) drawContain(c, img, ix, ry - 5, 10, 10);
    else circle(c, ix + 5, ry, 4.5, th.resColor(it.r).main);
    c.fillStyle = col;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    body(c, 10, 800);
    c.fillText(it.txt, ix + 10.8, ry + 0.4);
    ix += it.tw + gap;
  }
}

function drawPatronStrip(
  c: any,
  th: GemsTheme,
  k: Tok,
  view: GemsPlayerView,
  bonuses: Record<string, number>,
  rect: GameRect,
  api: GameSlotApi,
  hit: (api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void) => void,
  onPatron: (id: string) => void,
): void {
  const x0 = rect.x + 10;
  const w = rect.w - 20;
  const y0 = rect.y;
  const h = 46;

  // 左侧小标签胶囊
  const label = th.t('game.strip.patron');
  body(c, 11, 900);
  const lw = c.measureText(label).width + 14;
  const lh = 20;
  const ly = y0 + (h - lh) / 2;
  fillRRon(c, x0, ly, lw, lh, lh / 2, mixHex(k.ACCENT, 26, k.S));
  strokeRRon(c, x0 + 0.75, ly + 0.75, lw - 1.5, lh - 1.5, lh / 2 - 0.75, mixHex(k.ACCENT, 40, k.S), 1.5);
  c.fillStyle = mixHex(k.ACCENT, 56, '#000000');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x0 + lw / 2, ly + lh / 2 + 0.3);

  const cx = x0 + lw + 5;
  const avail = x0 + w - cx;
  const patrons = view.patrons || [];
  if (!patrons.length) {
    body(c, 11.5, 600);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.patron.none'), cx, y0 + h / 2 + 0.3);
    return;
  }
  const n = patrons.length;
  const gap = 4;
  const cw = Math.min(96, Math.max(48, (avail - gap * (n - 1)) / n));
  const ch = 44;
  const cy = y0 + (h - ch) / 2;
  for (let i = 0; i < n; i++) {
    const pt = patrons[i];
    const px = cx + i * (cw + gap);
    drawPatronCard(c, th, k, pt, bonuses, px, cy, cw, ch);
    hit(api, `patron:${pt.id}`, px - 2, cy - 2, cw + 4, ch + 4, () => onPatron(pt.id));
  }
}

/* ========================================================================== *
 * 卡牌市场（3 层）
 * ========================================================================== */

function drawTierLabel(c: any, th: GemsTheme, k: Tok, tier: TierId, x: number, y: number, h: number): void {
  const cx = x + 11;
  const name = th.tierName(tier);
  const chars = Array.from(name);
  const lineH = 10.8;
  const totalH = 13 + 3 + chars.length * lineH;
  const top = y + Math.max(0, (h - totalH) / 2);
  body(c, 12, 900);
  c.fillStyle = k.MUTED;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(TIER_NO[tier]), cx, top + 6);
  body(c, 10, 700);
  c.fillStyle = k.MUTED;
  for (let i = 0; i < chars.length; i++) {
    const cy = top + 16 + lineH * (i + 0.5);
    if (cy > y + h - 2) break;
    c.fillText(chars[i], cx, cy);
  }
}

function drawDeck(c: any, th: GemsTheme, k: Tok, tier: TierId, deckCount: number, x: number, y: number, h: number): void {
  const w = 34;
  const empty = deckCount <= 0;
  const col = th.resColor(TIER_RES[tier]);
  const r = 12;
  hardRR(c, x, y, w, h, r, 3, rgba(k.MUTED, 0.26));
  const g = c.createLinearGradient(x, y, x + w * 0.45, y + h);
  g.addColorStop(0, mixHex(col.soft, 86, k.S));
  g.addColorStop(1, mixHex(col.main, TIER_DECK_MIX[tier], k.S));
  c.save();
  if (empty) c.globalAlpha = 0.45;
  fillRRon(c, x, y, w, h, r, g);
  strokeRRon(c, x + 1, y + 1, w - 2, h - 2, r - 1, mixHex(col.main, tier === 'tier_3' ? 66 : 60, k.S), 2);
  // 右侧内阴影（inset -3px 0）
  clipRR(c, x, y, w, h, r, () => {
    c.fillStyle = rgba(k.TEXT, 0.08);
    c.fillRect(x + w - 3, y, 3, h);
  });
  // 卡背
  const back = th.images?.[th.cardBack(tier)];
  const artH = Math.max(10, h - 5 - 5 - 18);
  drawContain(c, back, x + 3, y + 5, w - 6, artH);
  // 计数胶囊
  const txt = deckCount > 0 ? th.t('game.deckLeft', { n: deckCount }) : th.t('game.deckEmpty');
  body(c, 10, 900);
  const tw = c.measureText(txt).width;
  const pw = tw + 8;
  const ph = 15;
  const px = x + (w - pw) / 2;
  const py = y + h - 5 - ph;
  fillRRon(c, px, py, pw, ph, ph / 2, rgba(k.S, 0.86));
  c.fillStyle = k.TEXT;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(txt, x + w / 2, py + ph / 2 + 0.4);
  c.restore();
}

function drawEmptySlot(c: any, k: Tok, x: number, y: number, w: number, h: number): void {
  fillRRon(c, x, y, w, h, 13, rgba(k.S, 0.45));
  c.save();
  c.setLineDash([4, 3]);
  strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 12.25, rgba(k.MUTED, 0.28), 1.5);
  c.restore();
  c.save();
  c.globalAlpha = 0.6;
  drawIconOn(c, 'plus', x + w / 2, y + h / 2, 18, k.MUTED);
  c.restore();
}

function drawBoardCard(c: any, th: GemsTheme, k: Tok, card: GemsCardDef, afford: 'free' | 'withGold' | 'no', x: number, y: number, w: number, h: number): void {
  const tier = card.tier;
  const col = th.resColor(TIER_RES[tier]);
  const r = 13;

  // 硬影 / 可购外圈
  hardRR(c, x, y, w, h, r, 2, afford === 'free' ? rgba(k.SUCCESS, 0.4) : afford === 'withGold' ? rgba(k.ACCENT, 0.34) : rgba(k.MUTED, 0.22));
  if (afford === 'free') strokeRRon(c, x - 1.4, y - 1.4, w + 2.8, h + 2.8, r + 1.4, rgba(k.SUCCESS, 0.3), 2);
  if (afford === 'withGold') strokeRRon(c, x - 1.4, y - 1.4, w + 2.8, h + 2.8, r + 1.4, rgba(k.ACCENT, 0.26), 2);

  // 卡身
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, k.S);
  g.addColorStop(1, k.ALT);
  fillRRon(c, x, y, w, h, r, g);

  // 描边（可购绿实线 / 金蜂蜜金虚线 / 普通层色）
  c.save();
  c.lineJoin = 'round';
  let border = mixHex(col.main, TIER_BORDER_MIX[tier], k.S);
  if (afford === 'free') border = k.SUCCESS;
  else if (afford === 'withGold') {
    border = mixHex(k.ACCENT, 78, k.S);
    c.setLineDash([4, 3]);
  }
  strokeRRon(c, x + 1, y + 1, w - 2, h - 2, r - 1, border, 2);
  c.restore();

  const innerX = x + 4;
  const innerW = w - 8;

  // 顶部：分数徽标（左） + 常备圆点（右）
  const topY = y + 3;
  const topH = 21;
  const bcy = topY + topH / 2;
  // 常备圆点
  const dotR = 11;
  const dcx = x + w - 4 - dotR;
  const bcol = th.resColor(card.bonus);
  circle(c, dcx, bcy, dotR, bcol.soft, k.S, 2);
  const bImg = th.images?.[th.resIcon(card.bonus)];
  if (!drawContain(c, bImg, dcx - 7, bcy - 7, 14, 14)) circle(c, dcx, bcy, 5, bcol.main);

  // 分数徽标
  if (card.points > 0) {
    const ptxt = String(card.points);
    body(c, 12, 900);
    const bw = 5 + 10 + 1 + c.measureText(ptxt).width + 5;
    const bh = 17;
    const bx = innerX;
    const by = topY + (topH - bh) / 2;
    fillRRon(c, bx, by, bw, bh, 7, accentSoft(k));
    drawIconOn(c, 'star', bx + 5 + 5, by + bh / 2, 10, accentDark(k));
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ptxt, bx + 5 + 11, by + bh / 2 + 0.3);
  }

  // 费用
  const entries = BONUS_RES.filter((res) => (card.cost[res] ?? 0) > 0);
  const four = entries.length >= 4;
  const costH = four ? 29 : 14;
  const costTop = y + h - 3 - costH;

  // 卡面
  const artX = innerX;
  const artW = innerW;
  const artY = topY + topH + 1;
  const artH = Math.max(8, costTop - 1 - artY);
  const ag = c.createLinearGradient(0, artY, 0, artY + artH);
  ag.addColorStop(0, mixHex(col.soft, 72, k.S));
  ag.addColorStop(1, mixHex(col.soft, 96, k.S));
  fillRRon(c, artX, artY, artW, artH, 8, ag);
  strokeRRon(c, artX + 0.75, artY + 0.75, artW - 1.5, artH - 1.5, 7.25, rgba(k.S, 0.8), 1.5);
  const artImg = th.images?.[th.cardArt(card)];
  drawContain(c, artImg, artX + 2, artY + 1, artW - 4, artH - 2);

  // 费用数字（食材图标 + 数量）
  body(c, 11.5, 900);
  const items = entries.map((res) => ({ res, txt: String(card.cost[res] ?? 0), tw: 13 + 1 + c.measureText(String(card.cost[res] ?? 0)).width }));
  c.fillStyle = k.TEXT;
  c.textBaseline = 'middle';
  if (four) {
    const w0 = Math.max(items[0].tw, items[2]?.tw ?? 0);
    const w1 = Math.max(items[1].tw, items[3]?.tw ?? 0);
    const totalW = w0 + 5 + w1;
    const sx = x + (w - totalW) / 2;
    const rowH = 14;
    const baseY = y + h - 3 - 2 * rowH;
    for (let i = 0; i < items.length; i++) {
      const colI = i % 2;
      const rowI = Math.floor(i / 2);
      const ix = sx + (colI === 0 ? 0 : w0 + 5);
      const iy = baseY + rowI * rowH + rowH / 2;
      const img = th.images?.[th.resIcon(items[i].res)];
      if (!drawContain(c, img, ix, iy - 6.5, 13, 13)) circle(c, ix + 6.5, iy, 5, th.resColor(items[i].res).main);
      c.textAlign = 'left';
      c.fillText(items[i].txt, ix + 14, iy + 0.5);
    }
  } else {
    const gap = 2;
    const totalW = items.reduce((s, it) => s + it.tw, 0) + gap * Math.max(0, items.length - 1);
    let ix = x + (w - totalW) / 2;
    const iy = costTop + costH / 2;
    for (const it of items) {
      const img = th.images?.[th.resIcon(it.res)];
      if (!drawContain(c, img, ix, iy - 6.5, 13, 13)) circle(c, ix + 6.5, iy, 5, th.resColor(it.res).main);
      c.textAlign = 'left';
      c.fillText(it.txt, ix + 14, iy + 0.5);
      ix += it.tw + gap;
    }
  }
}

function drawTierRow(
  c: any,
  th: GemsTheme,
  k: Tok,
  view: GemsPlayerView,
  tier: TierId,
  x: number,
  y: number,
  w: number,
  rowH: number,
  api: GameSlotApi,
  hit: (api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void) => void,
  onDeck: (tier: TierId) => void,
  onCard: (cardId: string) => void,
): void {
  // 层名
  drawTierLabel(c, th, k, tier, x, y, rowH);
  // 盲盒
  const deckX = x + 24;
  drawDeck(c, th, k, tier, view.deckCounts?.[tier] ?? 0, deckX, y, rowH);
  hit(api, `deck:${tier}`, deckX - 2, y, 38, rowH, () => onDeck(tier));
  // 4 张明牌
  const gap = 2;
  const cardsX = deckX + 34 + 2;
  const cw = (x + w - cardsX - gap * 3) / 4;
  const row = view.boardCards?.[tier] ?? [];
  for (let i = 0; i < 4; i++) {
    const cx = cardsX + i * (cw + gap);
    const card = row[i] || null;
    if (!card) {
      drawEmptySlot(c, k, cx, y, cw, rowH);
      continue;
    }
    const aff = view.hints?.board?.[card.id]?.status || 'no';
    drawBoardCard(c, th, k, card, aff, cx, y, cw, rowH);
    hit(api, `card:${tier}:${i}`, cx, y, cw, rowH, () => onCard(card.id));
  }
}

/* ========================================================================== *
 * 底部：资源区 + 我的资产区
 * ========================================================================== */

function drawBank(
  c: any,
  th: GemsTheme,
  k: Tok,
  view: GemsPlayerView,
  rect: GameRect,
  api: GameSlotApi,
  hit: (api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void) => void,
  selected: Partial<Record<BonusResourceId, number>>,
  interactive: boolean,
  onPick: (res: ResourceId) => void,
): void {
  const { x, y, w, h } = rect;
  hardRR(c, x, y, w, h, 18, 2, rgba(k.MUTED, 0.14));
  fillRRon(c, x, y, w, h, 18, rgba(k.S, 0.94));
  strokeRRon(c, x + 1, y + 1, w - 2, h - 2, 17, mixHex(k.MUTED, 20, k.S), 2);

  const n = ALL_RES.length;
  const chip = 48;
  const step = (w - 10 - chip) / (n - 1);
  const cy = y + h / 2;
  for (let i = 0; i < n; i++) {
    const res = ALL_RES[i];
    const cnt = view.bank?.[res] ?? 0;
    const cx = x + 5 + chip / 2 + i * step;
    const r = 20;
    const col = th.resColor(res);
    const selN = res === 'wild' ? 0 : selected[res as BonusResourceId] ?? 0;
    const disabled = !interactive || cnt <= 0;

    // 选中外圈（主色双环 + 柔光）
    if (selN > 0) {
      circle(c, cx, cy, r + 4.5, undefined, rgba(k.PRIMARY, 0.24), 5);
      circle(c, cx, cy, r + 2.4, undefined, k.PRIMARY, 2.6);
    }

    c.save();
    if (cnt <= 0) c.globalAlpha = 0.4;
    else if (!interactive) c.globalAlpha = 0.62;
    const g = c.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, mixHex(col.soft, 92, '#FFFFFF'));
    g.addColorStop(1, col.soft);
    circle(c, cx, cy, r, g, selN > 0 ? k.PRIMARY : mixHex(col.main, res === 'wild' ? 78 : 70, k.S), 2);
    // 内底阴影（inset 0 -3px）
    clipRR(c, cx - r, cy - r, r * 2, r * 2, r, () => {
      c.fillStyle = rgba(k.TEXT, 0.08);
      c.fillRect(cx - r, cy + r - 3, r * 2, 3);
    });
    const img = th.images?.[th.resChip(res)];
    if (!drawContain(c, img, cx - 15, cy - 15, 30, 30) && cnt > 0) {
      body(c, 16, 900);
      c.fillStyle = col.main;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.resShort(res), cx, cy + 0.5);
    }
    // 数量徽标（深色小圆角）
    const txt = String(cnt);
    body(c, 11, 900);
    const bw = Math.max(18, c.measureText(txt).width + 9);
    const bh = 18;
    const bx = cx + r + 2 - bw;
    const by = cy + r + 5 - bh;
    fillRRon(c, bx, by, bw, bh, 9, k.TEXT);
    strokeRRon(c, bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5, 8.25, k.S, 1.5);
    c.fillStyle = k.S;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, bx + bw / 2, by + bh / 2 + 0.4);
    c.restore();

    // 已选数量角标（+n）
    if (selN > 0) {
      const stxt = `+${selN}`;
      body(c, 10.5, 900);
      const sw = c.measureText(stxt).width + 12;
      const sh = 17;
      const sx = cx + r - 6;
      const sy = cy - r - 8;
      fillRRon(c, sx, sy, sw, sh, 8.5, k.PRIMARY);
      strokeRRon(c, sx + 0.75, sy + 0.75, sw - 1.5, sh - 1.5, 7.75, k.S, 1.5);
      c.fillStyle = k.ON;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(stxt, sx + sw / 2, sy + sh / 2 + 0.4);
    }

    hit(api, `bank:${res}`, cx - r - 4, cy - r - 6, r * 2 + 8, r * 2 + 12, () => onPick(res));
  }
}

/* ---------- 资产区第一行：左侧占位 + 常备自适应布局（S6 返工：5 个常备也要全部可见） ---------- */

/** 资产区第一行左侧（美味星 + 分数名 + 手牌胶囊）绘制结束后的 x（与 drawAssets 的绘制步骤保持同一测量口径） */
function row1LeftEnd(c: any, th: GemsTheme, me: ViewPlayer, left: number): number {
  body(c, 14, 900);
  const ptsW = c.measureText(String(me.points)).width;
  body(c, 11, 800);
  const scW = c.measureText(th.t('game.assets.score')).width;
  const total = totalRes(me.resources);
  const totTxt = `${th.t('game.assets.hand')} ${total}/${HAND_LIMIT}`;
  body(c, 11.5, 900);
  const totW = c.measureText(totTxt).width;
  // 星标 16 + 文本偏移 18 + 分数宽 + 3；分数名宽 + 8；手牌胶囊(totW + 16) + 6
  return left + 18 + ptsW + 3 + scW + 8 + (totW + 16) + 6;
}

type BonusChipPlan = { id: BonusResourceId; t: string; w: number };
type BonusRowPlan = {
  /** 一行放不下 → 换到第二行（整行可用） */
  overflow: boolean;
  compact: boolean;
  labelW: number;
  gap: number;
  chips: BonusChipPlan[];
  none: boolean;
  total: number;
};

function bonusRowPlan(c: any, th: GemsTheme, me: ViewPlayer, left: number, right: number): BonusRowPlan {
  const label = th.t('game.assets.bonus');
  const leftEnd = row1LeftEnd(c, th, me, left);
  const build = (compact: boolean): Omit<BonusRowPlan, 'overflow'> => {
    const fs = compact ? 10.5 : BONUS_CHIP_FONT;
    body(c, fs, 900);
    const labelW = c.measureText(label).width;
    const ids = BONUS_RES.filter((id) => (me.bonuses?.[id] ?? 0) > 0);
    body(c, fs, 800);
    const chips: BonusChipPlan[] = ids.map((id) => {
      const t = `+${me.bonuses[id]}`;
      const tw = c.measureText(t).width;
      return { id, t, w: compact ? 3 + 11 + 1 + tw + 5 : 4 + 13 + 2 + tw + 7 };
    });
    const none = chips.length === 0;
    let noneW = 0;
    if (none) {
      body(c, fs, 700);
      noneW = c.measureText(th.t('game.assets.none')).width;
    }
    const gap = compact ? 3 : 4;
    // 每个 chip 前都留 gap（标签与第一个 chip 之间、chip 与 chip 之间）；none 文本前同样留 gap
    const total = labelW + (none ? gap + noneW : chips.reduce((s, d) => s + gap + d.w, 0));
    return { compact, labelW, gap, chips, none, total };
  };
  const inline = build(false);
  if (inline.total <= right - (leftEnd + 2)) return { overflow: false, ...inline };
  // 整行都放不下：先换行，必要时压缩字号（仍放不下也全量绘制、绝不截断）
  const row = build(false);
  if (row.total <= right - left) return { overflow: true, ...row };
  const small = build(true);
  if (small.total <= right - left) return { overflow: true, ...small };
  return { overflow: true, ...row };
}

/** 秒数 → mm:ss（向上取整：开局满秒显示 2:00） */
function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/** 底部面板高度：常备换第二行时资产区随之加高（每帧按当前常备数量确定，避免裁切） */
function computeBottomHeight(c: any, th: GemsTheme, me: ViewPlayer | null): number {
  if (!me) return BOTTOM_H;
  const regionX = 10;
  const regionW = DESIGN_W - 20;
  const plan = bonusRowPlan(c, th, me, regionX + 8, regionX + regionW - 8);
  return BOTTOM_H + (plan.overflow ? BONUS_ROW_H : 0);
}

function drawAssets(
  c: any,
  th: GemsTheme,
  k: Tok,
  me: ViewPlayer,
  rect: GameRect,
  api: GameSlotApi,
  hit: (api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void) => void,
  onReserved: (cardId: string) => void,
): void {
  const { x, y, w, h } = rect;
  hardRR(c, x, y, w, h, 20, 3, rgba(k.MUTED, 0.16));
  fillRRon(c, x, y, w, h, 20, k.S);
  strokeRRon(c, x + 1, y + 1, w - 2, h - 2, 19, mixHex(k.MUTED, 20, k.S), 2);

  const left = x + 8;
  const right = x + w - 8;
  const innerW = right - left;
  const total = totalRes(me.resources);
  const reserved = visibleReserved(me);
  if (DEBUG) {
    debugBonusChips = [];
  }

  /* ---------- row1：美味星 + 手牌 n/10 + 常备 ---------- */
  const r1y = y + 6;
  const r1c = r1y + 12;
  let cx = left;
  drawIconOn(c, 'star', cx + 8, r1c, 16, k.ACCENT);
  body(c, 14, 900);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  const ptsTxt = String(me.points);
  c.fillStyle = k.TEXT;
  c.fillText(ptsTxt, cx + 18, r1c + 0.4);
  cx += 18 + c.measureText(ptsTxt).width + 3;
  body(c, 11, 800);
  const scTxt = th.t('game.assets.score');
  c.fillStyle = k.MUTED;
  c.fillText(scTxt, cx, r1c + 0.4);
  cx += c.measureText(scTxt).width + 8;

  // 手牌计数胶囊
  const over = total > HAND_LIMIT;
  const totTxt = `${th.t('game.assets.hand')} ${total}/${HAND_LIMIT}`;
  body(c, 11.5, 900);
  const totW = c.measureText(totTxt).width;
  const tpw = totW + 16;
  const tph = 20;
  const tpy = r1c - tph / 2;
  if (over) {
    fillRRon(c, cx, tpy, tpw, tph, 10, mixHex(k.DANGER, 18, k.S));
    strokeRRon(c, cx + 0.75, tpy + 0.75, tpw - 1.5, tph - 1.5, 9.25, mixHex(k.DANGER, 40, k.S), 1.5);
    c.fillStyle = dangerDark(k);
  } else {
    fillRRon(c, cx, tpy, tpw, tph, 10, k.ALT);
    strokeRRon(c, cx + 0.75, tpy + 0.75, tpw - 1.5, tph - 1.5, 9.25, mixHex(k.MUTED, 20, k.ALT), 1.5);
    c.fillStyle = k.TEXT;
  }
  c.textAlign = 'center';
  c.fillText(totTxt, cx + tpw / 2, r1c + 0.3);
  cx += tpw + 6;

  // 常备（自适应）：一行放得下 → 靠右排列；放不下（如 4~5 种齐全）→ 换到独立第二行，保证每一个 chip 都完整可见
  const bonusLabel = th.t('game.assets.bonus');
  const plan = bonusRowPlan(c, th, me, left, right);
  if (DEBUG) debugBonusOverflow = plan.overflow;
  const drawBonusChips = (bx0: number, cy: number): void => {
    let bx = bx0;
    body(c, plan.compact ? 10.5 : BONUS_CHIP_FONT, 700);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    if (plan.none) {
      c.fillStyle = k.MUTED;
      c.fillText(th.t('game.assets.none'), bx + plan.gap, cy + 0.4);
      return;
    }
    const chH = plan.compact ? 18 : 20;
    const icS = plan.compact ? 11 : 13;
    const icX = plan.compact ? 3 : 4;
    const txOff = plan.compact ? 15 : 19;
    for (const d of plan.chips) {
      bx += plan.gap;
      const cy0 = cy - chH / 2;
      fillRRon(c, bx, cy0, d.w, chH, chH / 2, th.resColor(d.id).soft);
      const img = th.images?.[th.resIcon(d.id)];
      if (!drawContain(c, img, bx + icX, cy - icS / 2, icS, icS)) circle(c, bx + icX + icS / 2, cy, icS * 0.42, th.resColor(d.id).main);
      body(c, plan.compact ? 10.5 : BONUS_CHIP_FONT, 800);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(d.t, bx + txOff, cy + 0.4);
      if (DEBUG) debugBonusChips.push({ id: d.id, x: bx, y: cy0, w: d.w, h: chH });
      bx += d.w;
    }
  };
  if (!plan.overflow) {
    const bxStart = Math.max(cx + 2, right - plan.total);
    body(c, plan.compact ? 10.5 : BONUS_CHIP_FONT, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(bonusLabel, bxStart, r1c + 0.4);
    drawBonusChips(bxStart + plan.labelW, r1c);
  } else {
    const bcy = r1y + 24 + BONUS_ROW_H / 2;
    body(c, plan.compact ? 10.5 : BONUS_CHIP_FONT, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(bonusLabel, left, bcy + 0.4);
    drawBonusChips(left + plan.labelW, bcy);
  }

  /* ---------- row2：6 格食材 ---------- */
  const y2 = r1y + 24 + (plan.overflow ? BONUS_ROW_H : 0) + 4;
  const h2 = 28;
  const gap2 = 5;
  const w2 = (innerW - gap2 * 5) / 6;
  for (let i = 0; i < ALL_RES.length; i++) {
    const id = ALL_RES[i];
    const cnt = me.resources?.[id] ?? 0;
    const x2 = left + i * (w2 + gap2);
    c.save();
    if (cnt === 0) c.globalAlpha = 0.72;
    fillRRon(c, x2, y2, w2, h2, 14, th.resColor(id).soft);
    strokeRRon(c, x2 + 0.75, y2 + 0.75, w2 - 1.5, h2 - 1.5, 13.25, rgba(k.S, 0.7), 1.5);
    const t = String(cnt);
    body(c, 13.5, 900);
    const tw = c.measureText(t).width;
    const contentW = 17 + 3 + tw;
    const sx = x2 + Math.max(2, (w2 - contentW) / 2);
    const img = th.images?.[th.resIcon(id)];
    if (!drawContain(c, img, sx, y2 + 5.5, 17, 17)) circle(c, sx + 8.5, y2 + 14, 6.5, th.resColor(id).main);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(t, sx + 20, y2 + 14.4);
    c.restore();
  }

  /* ---------- row3：预留篮 3 槽 ---------- */
  const y3 = y2 + h2 + 4;
  const h3 = 48;
  const resLabel = `${th.t('game.assets.reserved')} ${reserved.length}/${RESERVED_MAX}`;
  body(c, 11.5, 900);
  c.fillStyle = accentDark(k);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(resLabel, left, y3 + h3 / 2 + 0.4);

  const sw = 42;
  const sgap = 4;
  const sx0 = right - (RESERVED_MAX * sw + (RESERVED_MAX - 1) * sgap);
  for (let i = 0; i < RESERVED_MAX; i++) {
    const sx = sx0 + i * (sw + sgap);
    const rc = reserved[i];
    if (!rc) {
      fillRRon(c, sx, y3, sw, h3, 10, rgba(k.ALT, 0.6));
      c.save();
      c.setLineDash([3.2, 2.6]);
      strokeRRon(c, sx + 0.75, y3 + 0.75, sw - 1.5, h3 - 1.5, 9.25, rgba(k.MUTED, 0.34), 1.5);
      c.restore();
      c.save();
      c.globalAlpha = 0.7;
      drawIconOn(c, 'plus', sx + sw / 2, y3 + h3 / 2, 14, k.MUTED);
      c.restore();
      continue;
    }
    const card = rc.card;
    const tier = card.tier;
    const col = th.resColor(TIER_RES[tier]);
    hardRR(c, sx, y3, sw, h3, 10, 2, rgba(k.MUTED, 0.22));
    const g = c.createLinearGradient(sx, y3, sx + sw * 0.45, y3 + h3);
    g.addColorStop(0, mixHex(col.soft, 84, k.S));
    g.addColorStop(1, k.S);
    fillRRon(c, sx, y3, sw, h3, 10, g);
    strokeRRon(c, sx + 1, y3 + 1, sw - 2, h3 - 2, 9, mixHex(col.main, TIER_BORDER_MIX[tier], k.S), 2);
    clipRR(c, sx + 1, y3 + 1, sw - 2, h3 - 2, 9, () => {
      const art = th.images?.[th.cardArt(card)];
      drawContain(c, art, sx + 1, y3 + 1, sw - 2, h3 - 2);
    });
    // 左上分数
    if (card.points > 0) {
      const pt = String(card.points);
      body(c, 10.5, 900);
      const pw = 2 + 9 + 1 + c.measureText(pt).width + 2;
      fillRRon(c, sx + 3, y3 + 2, pw, 14, 5, rgba(k.S, 0.82));
      drawIconOn(c, 'star', sx + 3 + 2 + 4.5, y3 + 2 + 7, 9, accentDark(k));
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(pt, sx + 3 + 2 + 10, y3 + 9.4);
    }
    // 右下常备小圆
    const bxc = sx + sw - 2 - 9;
    const byc = y3 + h3 - 2 - 9;
    circle(c, bxc, byc, 9, col.soft, k.S, 1.5);
    const bImg = th.images?.[th.resIcon(card.bonus)];
    if (!drawContain(c, bImg, bxc - 6, byc - 6, 12, 12)) circle(c, bxc, byc, 4, col.main);
    hit(api, `reserved:${card.id}`, sx, y3, sw, h3, () => onReserved(card.id));
  }
}

/* ========================================================================== *
 * 渲染器工厂
 * ========================================================================== */

export function createGemsRenderer(host: GameMountHost): GameRendererInstance {
  const images: Record<string, any> = {};
  let gtheme = new GemsTheme(host.getThemeId());
  gtheme.images = images;
  let loadToken = 0;
  let readyPromise: Promise<void> = Promise.resolve();
  let disposed = false;

  /* ---------- 单机会话 / 开局准备页（S6 返工） ---------- */
  const profile = host.getProfile();
  const selfName = (profile.nickname || '').trim() || gtheme.t('game.you');
  const selfAvatarId = /^[a-z]+$/.test(profile.avatar || '') ? profile.avatar : '';
  /** room = 单机开局准备页；game = 对局中（单机 / 联机共用）；online-room = 云房间等候页（S7 联机房间页） */
  let mode: 'room' | 'game' | 'online-room' = 'room';
  const roomBotPool = (): string[] => {
    const names = gtheme.botNames.filter(Boolean).slice(0, 3);
    return names.length ? names : ['机器人 1', '机器人 2', '机器人 3'];
  };
  const META_OPTS = (((gemsCorePlugin as any).meta || {}).configOptions || {}) as { targetPoints?: number[]; turnTimeoutSeconds?: number[] };
  const TARGET_OPTIONS: number[] = Array.isArray(META_OPTS.targetPoints) && META_OPTS.targetPoints.length ? META_OPTS.targetPoints.slice() : [12, 15, 18];
  const TIMEOUT_OPTIONS: number[] = Array.isArray(META_OPTS.turnTimeoutSeconds) && META_OPTS.turnTimeoutSeconds.length ? META_OPTS.turnTimeoutSeconds.slice() : [60, 120, 180, 300];
  let roomBots: string[] = roomBotPool();
  let roomTarget = 15;
  let roomTimeout = 120;
  // 占位会话：准备页阶段不使用；点「开始游戏」时按房间选择重建（2~4 席 + 目标分 / 每回合时间）
  let session: GemsSessionLike = createGemsSession({ selfName, botNames: roomBots.slice(), playerCount: roomBots.length + 1 });

  /* ---------- S7：云房间联机状态（启动上下文由主包注入；云不可用时主包会回退单机） ---------- */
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
  let onlineSession: OnlineGemsSession | null = null;
  let onlinePollTimer: any = 0;
  let onlineSyncing = false;
  let onlineBusy = false;
  let onlineLeaveOpen = false;
  let onlineNetWarned = false;
  let onlineExpireSyncAt = 0;
  let onlineChatSeen = -1;

  /* ---------- 交互状态（仅本渲染器实例） ---------- */
  let selected: Partial<Record<BonusResourceId, number>> = {};
  let sheet: { cardId: string; source: 'board' | 'reserved' } | null = null;
  let blindTier: TierId | null = null;
  let logOpen = false;
  let logScroll = 0;
  let logMaxScroll = 0;
  let logDrag: { y: number; scroll: number } | null = null;
  let exitOpen = false;
  let detail: { type: 'opponent' | 'patron'; id: string } | null = null;
  let discardSel: Partial<Record<ResourceId, number>> = {};
  let patronChoice: string | null = null;
  let toast: { msg: string; until: number } | null = null;
  let toastTimer: any = 0;
  let aiTimer: any = 0;
  let aiRetries = 0;
  let lastVersion = -1;
  let lastFrame: Frame = { s: 1, ox: 0, oy: 0 };
  let debugHits: DebugHit[] = [];
  let logCache: { version: number; themeId: string; maxW: number; rows: Array<{ seq: number; lines: RichPart[][] }>; totalH: number } | null = null;

  /* ---------- 局内聊天 + 弹幕（S6 返工） ---------- */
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

  /* ---------- 回合计时 + 超时 AI 托管（S6 返工2） ---------- */
  /** 超时托管：倒计时归零后由 AI 代打我方回合，直到玩家点「我回来了」 */
  let autoPilot = false;
  /** 当前是否正在为我方回合计时（进入我方回合时开始，离开/托管时结束） */
  let myTurnActive = false;
  /** 本回合截止时间戳（ms）；myTurnActive 为 true 时有效 */
  let turnDeadline = 0;
  let clockTimer: any = 0;
  let lastClockSec = -1;
  let lastAutoFrame = -1;
  /** 托管期间这些手动操作热区会被拦截并提示（只读/离开类不受影响） */
  const AUTO_BLOCK_PREFIXES = ['bank:', 'card:', 'deck:', 'reserved:', 'patron:', 'confirm:', 'discard:', 'blind:', 'sheet:buy', 'sheet:reserve'];

  function ensureImages(): Promise<void> {
    const paths = gtheme.allAssetPaths().filter((p) => p && !images[p]);
    if (selfAvatarId) {
      const av = `images/avatars/${selfAvatarId}.png`;
      if (!images[av]) paths.push(av);
    }
    // S7：联机房间成员头像（对手/房主的预设头像按需加载）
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

  /* ---------- 状态同步 / Toast / AI 托管 ---------- */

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

  /* ---------- S6 返工2：回合计时 + 超时 AI 托管 ---------- */

  function selfSecondsLeft(): number {
    const total = session.config.turnTimeoutSeconds || 120;
    if (!myTurnActive) return total;
    if (onlineSession) return Math.max(0, Math.ceil((onlineSession.turnDeadlineLocal() - Date.now()) / 1000));
    return Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
  }

  /** 进入我方回合 → 起一轮新的倒计时；离开我方回合 / 托管 / 结算 → 停止计时 */
  function ensureTurnClock(): void {
    if (mode !== 'game' || session.ended || autoPilot) {
      myTurnActive = false;
      return;
    }
    if (onlineSession) {
      // 联机：倒计时以服务端 turnDeadline 为准（本地不做超时 AI 托管，到点由服务端代打）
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
        // 已到回合截止时间：立刻向服务端同步一次，让服务端把本回合托管代打（1.5 秒节流）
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
      // 托管中：省略号动画按帧刷新，并兜底推进 AI 代打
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

  /** 倒计时结束（或调试触发）：进入 AI 托管，代打我方回合，显示「AI 厨师帮你烘焙中…」+「我回来了」 */
  function enterAutoPilot(): void {
    if (autoPilot || onlineSession || mode !== 'game' || session.ended) return;
    autoPilot = true;
    myTurnActive = false;
    closeChatInput();
    // 收起手动弹层与临时选择，避免和 AI 代打冲突
    selected = {};
    sheet = null;
    blindTier = null;
    logOpen = false;
    logDrag = null;
    exitOpen = false;
    detail = null;
    discardSel = {};
    patronChoice = null;
    chatOpen = false;
    chatDraft = '';
    showToast(gtheme.t('game.auto.started'));
    kickAi();
    armClock();
    host.requestRender();
  }

  /** 点「我回来了」：收回控制权（若仍是我方回合，重新给满一轮倒计时） */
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

  /* ---------- S6 返工：开局准备页（房间） ---------- */

  function addRoomBot(): void {
    if (roomBots.length >= 3) return;
    const pool = roomBotPool();
    const next = pool.find((n) => roomBots.indexOf(n) < 0) || `机器人 ${roomBots.length + 1}`;
    roomBots = roomBots.concat(next);
    host.requestRender();
  }

  function removeRoomBot(index: number): void {
    if (index < 0 || index >= roomBots.length) return;
    roomBots = roomBots.filter((_, i) => i !== index);
    host.requestRender();
  }

  function doInvite(): void {
    const title = gtheme.t('game.room.shareTitle');
    let res: 'share' | 'copied' | 'none' = 'none';
    try {
      if (host.shareInvite) {
        const r = host.shareInvite({ title, query: `game=gems_core&theme=${gtheme.themeId}` });
        if (r === 'share' || r === 'copied') res = r;
      }
    } catch (e) {
      res = 'none';
    }
    showToast(gtheme.t(res === 'share' ? 'game.room.inviteToast' : res === 'copied' ? 'game.room.inviteCopied' : 'game.room.inviteSolo'));
  }

  /** 准备页点「开始游戏」：按房间选择（机器人数 / 目标分 / 每回合时间）重建会话并进入对局 */
  function startRoomGame(): void {
    if (roomBots.length < 1) {
      showToast(gtheme.t('game.room.needMore'));
      return;
    }
    session = createGemsSession({
      selfName,
      botNames: roomBots.slice(),
      playerCount: roomBots.length + 1,
      config: { targetPoints: roomTarget, turnTimeoutSeconds: roomTimeout },
    });
    mode = 'game';
    lastVersion = -1;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  /* ---------- S6 返工：局内聊天 + 弹幕 ---------- */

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

  /** 追加一条聊天（进入记录 + 立刻生成一条弹幕） */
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

  /** 本机玩家发言（内容来自键盘输入 / 草稿） */
  function sendChat(raw?: string): void {
    if (mode !== 'game') return;
    const text = String(raw != null ? raw : chatDraft).replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
    if (!text) return;
    chatDraft = '';
    closeChatInput();
    if (onlineSession && onlineCall) {
      // 联机：交给云端转发（回包 / 轮询把新消息写进聊天记录与弹幕）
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

  /** AI 对手偶尔说一句（首次行动必说 1 句；之后满足「冷却 4.5 秒 + 事件序号逢 11」才说，节奏稳定可复现） */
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
    const idx = first ? 0 : (botChatCount % lines.length);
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
      // 忽略：无键盘能力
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

  function resetTransient(): void {
    selected = {};
    sheet = null;
    blindTier = null;
    discardSel = {};
    patronChoice = null;
    detail = null;
    logDrag = null;
  }

  /** 状态推进（stateVersion 变化）后清理临时选择与弹窗，并给美食家多选一补默认选中 */
  function syncView(): void {
    ensureTurnClock();
    if (session.stateVersion === lastVersion) return;
    lastVersion = session.stateVersion;
    resetTransient();
    logCache = null;
    if (session.isSelfTurn() && session.view.phase === 'CHOOSE_PATRON') {
      const ids = session.view.eligiblePatronIds || [];
      patronChoice = ids[0] || null;
    }
  }

  function resetAllUi(): void {
    resetTransient();
    logOpen = false;
    logScroll = 0;
    logMaxScroll = 0;
    exitOpen = false;
    autoPilot = false;
    myTurnActive = false;
    turnDeadline = 0;
    lastClockSec = -1;
    clearToastTimer();
    toast = null;
  }

  const aiDelay = (): number => (DEBUG ? 140 : 620);

  /** 现在是否该由 AI 推进：对手回合，或我方回合已被超时托管 */
  function aiActing(): boolean {
    if (onlineSession) return false; // 联机：服务端权威推进（机器人 / 离线 / 超时托管都在云函数）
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
    const forSelf = !session.isBotTurn(); // 我方回合被托管 → 由 AI 代打我
    if (!forSelf) maybeBotChat();
    const stepped = forSelf ? session.autoStepSelf() : session.botStep();
    syncView();
    host.requestRender();
    if (!stepped && aiActing()) {
      // 兜底：策略失败时稍后重试（最多有限次；AUTO 代打与 botStep 内部同样已有合法操作回退）
      aiRetries += 1;
      if (aiRetries <= 3) aiTimer = setTimeout(aiTick, Math.max(200, aiDelay()));
      return;
    }
    if (stepped && aiActing()) aiTimer = setTimeout(aiTick, aiDelay());
  }

  /* ---------- 动作提交 ---------- */

  function myMain(): boolean {
    return session.isSelfTurn() && session.view.phase === 'MAIN_ACTION';
  }

  function afterChange(): void {
    syncView();
    kickAi();
    host.requestRender();
  }

  function act(action: GemsAction): boolean {
    const r = session.submit(action);
    if (!r.ok) {
      showToast(gtheme.errText(r.errorCode));
      return false;
    }
    afterChange();
    return true;
  }

  function notMyMainToast(): void {
    showToast(gtheme.t(session.isSelfTurn() ? 'game.toast.finishStep' : 'game.toast.notYourTurn'));
  }

  /* ---------- 选食材 ---------- */

  function pickedList(): BonusResourceId[] {
    return BONUS_RES.filter((id) => (selected[id] ?? 0) > 0);
  }

  function selInfo(view: GemsPlayerView): { total: number; legal: boolean; hint: string; picked: BonusResourceId[] } {
    const picked = pickedList();
    const total = picked.reduce((s, id) => s + (selected[id] ?? 0), 0);
    if (!total) return { total: 0, legal: false, hint: '', picked: [] };
    if (picked.length === 1 && selected[picked[0]] === 2) {
      const ok = (view.bank[picked[0]] ?? 0) >= 4;
      return {
        total,
        legal: ok,
        hint: ok ? '' : gtheme.t('game.hint.twoBank', { resource: gtheme.resLabel(picked[0]), n: view.bank[picked[0]] ?? 0 }),
        picked,
      };
    }
    if (picked.some((id) => (selected[id] ?? 0) > 1)) {
      return { total, legal: false, hint: gtheme.t('game.hint.twoOnly'), picked };
    }
    const avail = BONUS_RES.filter((id) => (view.bank[id] ?? 0) > 0);
    if (avail.length >= 3) {
      return {
        total,
        legal: picked.length === 3,
        hint: picked.length === 3 ? '' : gtheme.t('game.hint.needMore', { n: 3 - picked.length }),
        picked,
      };
    }
    const all = picked.length === avail.length && avail.every((id) => picked.includes(id));
    return { total, legal: all, hint: all ? '' : gtheme.t('game.hint.allKinds', { n: avail.length }), picked };
  }

  function pickRes(id: BonusResourceId): void {
    if (!myMain()) {
      notMyMainToast();
      return;
    }
    const view = session.view;
    const bank = view.bank[id] ?? 0;
    if (bank <= 0) {
      showToast(gtheme.t('game.toast.bankEmpty'));
      return;
    }
    const picked = pickedList();
    const next = { ...selected };
    if (!next[id]) {
      if (picked.length >= 3) {
        showToast(gtheme.t('game.toast.maxThree'));
        return;
      }
      next[id] = 1;
    } else if (next[id] === 1) {
      if (picked.length === 1) {
        if (bank >= 4) next[id] = 2;
        else {
          delete next[id];
          showToast(gtheme.t('game.toast.singleTwo', { resource: gtheme.resLabel(id), n: bank }));
        }
      } else {
        delete next[id];
      }
    } else {
      delete next[id];
    }
    selected = next;
    host.requestRender();
  }

  function onBankClick(res: ResourceId): void {
    if (res === 'wild') {
      if (!myMain()) {
        notMyMainToast();
        return;
      }
      showToast(gtheme.t('game.toast.wild', { resource: gtheme.resLabel('wild') }));
      return;
    }
    pickRes(res as BonusResourceId);
  }

  function confirmTake(): void {
    const view = session.view;
    const info = selInfo(view);
    if (!info.legal) {
      showToast(info.hint || gtheme.t('game.toast.finishStep'));
      return;
    }
    if (info.picked.length === 1 && selected[info.picked[0]] === 2) act({ type: 'TAKE_TWO', resource: info.picked[0] });
    else act({ type: 'TAKE_THREE', resources: info.picked });
  }

  function clickDeck(tier: TierId): void {
    if (!myMain()) {
      notMyMainToast();
      return;
    }
    const view = session.view;
    if (!view.hints.canReserve) {
      showToast(gtheme.t('game.reservedFull'));
      return;
    }
    if ((view.deckCounts[tier] ?? 0) <= 0) {
      showToast(gtheme.t('game.toast.deckEmpty'));
      return;
    }
    blindTier = tier;
    host.requestRender();
  }

  function confirmBlind(): void {
    const tier = blindTier;
    if (!tier) return;
    blindTier = null;
    act({ type: 'RESERVE_DECK', tier });
  }

  /* ---------- 弃牌 / 美食家 ---------- */

  function changeDiscard(id: ResourceId, delta: number): void {
    const view = session.view;
    const me = view.players.find((p) => p.id === session.selfId);
    if (!me) return;
    const have = me.resources[id] ?? 0;
    const excess = view.mustDiscard > 0 ? view.mustDiscard : Math.max(0, totalRes(me.resources) - HAND_LIMIT);
    const curSel = discardSel[id] ?? 0;
    const next = Math.max(0, Math.min(have, curSel + delta));
    if (next === curSel) return;
    const others = ALL_RES.reduce((s, x) => s + (discardSel[x] ?? 0), 0) - curSel;
    if (others + next > excess) {
      showToast(gtheme.t('game.toast.discardMax', { n: excess }));
      return;
    }
    discardSel = { ...discardSel, [id]: next };
    host.requestRender();
  }

  function confirmDiscard(): void {
    const view = session.view;
    const me = view.players.find((p) => p.id === session.selfId);
    if (!me) return;
    const total = totalRes(me.resources);
    const excess = view.mustDiscard > 0 ? view.mustDiscard : Math.max(0, total - HAND_LIMIT);
    const chosen = ALL_RES.reduce((s, id) => s + (discardSel[id] ?? 0), 0);
    if (chosen !== excess) {
      showToast(gtheme.t('game.discard.left', { n: Math.max(0, excess - chosen) }));
      return;
    }
    const resources: Partial<Record<ResourceId, number>> = {};
    for (const id of ALL_RES) {
      const n = discardSel[id] ?? 0;
      if (n > 0) resources[id] = n;
    }
    act({ type: 'DISCARD', resources });
  }

  function confirmPatron(): void {
    if (!patronChoice) {
      showToast(gtheme.t('game.patron.sub'));
      return;
    }
    act({ type: 'CHOOSE_PATRON', patronId: patronChoice });
  }

  /* ---------- 卡牌详情抽屉 ---------- */

  function openSheet(cardId: string, source: 'board' | 'reserved'): void {
    sheet = { cardId, source };
    host.requestRender();
  }

  function sheetCard(view: GemsPlayerView): { card: GemsCardDef; fromDeck: boolean; loc: { tier: TierId; index: number } | null } | null {
    if (!sheet) return null;
    if (sheet.source === 'reserved') {
      const me = view.players.find((p) => p.id === session.selfId);
      const hitR = me ? visibleReserved(me).find((x) => x.card.id === sheet!.cardId) : undefined;
      return hitR ? { card: hitR.card, fromDeck: hitR.fromDeck, loc: null } : null;
    }
    const loc = findOnBoard(view, sheet.cardId);
    return loc ? { card: loc.card, fromDeck: false, loc: { tier: loc.tier, index: loc.index } } : null;
  }

  function sheetBuy(): boolean {
    const view = session.view;
    const info = sheetCard(view);
    if (!info || !sheet) return false;
    if (!myMain()) {
      notMyMainToast();
      return false;
    }
    const afford = sheet.source === 'reserved' ? view.hints.reserved[info.card.id] : view.hints.board[info.card.id];
    const wild = view.players.find((p) => p.id === session.selfId)?.resources.wild ?? 0;
    if (!afford || afford.status === 'no') {
      showToast(gtheme.t('game.cannotAfford', { n: Math.max(0, (afford?.shortage ?? 0) - wild) }));
      return false;
    }
    const action: GemsAction = sheet.source === 'reserved'
      ? { type: 'BUY_RESERVED', cardId: info.card.id }
      : { type: 'BUY_BOARD', tier: info.loc!.tier, index: info.loc!.index };
    if (!session.canDo(action)) {
      showToast(gtheme.errText('NOT_ENOUGH_RESOURCES'));
      return false;
    }
    sheet = null;
    return act(action);
  }

  function sheetReserve(): boolean {
    const view = session.view;
    const info = sheetCard(view);
    if (!info || !sheet) return false;
    if (!myMain()) {
      notMyMainToast();
      return false;
    }
    if (!view.hints.canReserve || !info.loc) {
      showToast(gtheme.t('game.reservedFull'));
      return false;
    }
    const action: GemsAction = { type: 'RESERVE_BOARD', tier: info.loc.tier, index: info.loc.index };
    if (!session.canDo(action)) {
      showToast(gtheme.t('game.reservedFull'));
      return false;
    }
    sheet = null;
    return act(action);
  }

  /* ---------- 再来一局 / 离开 ---------- */

  function playAgain(): void {
    closeChatInput();
    session.newGame();
    resetAllUi();
    resetChat();
    syncView();
    kickAi();
    host.requestRender();
  }

  /* ---------- 指针（对局记录拖动滚动） ---------- */

  function toDesign(lx: number, ly: number): { x: number; y: number } {
    const f = lastFrame;
    return { x: (lx - f.ox) / f.s, y: (ly - f.oy) / f.s };
  }

  function onPointerDown(lx: number, ly: number): void {
    if (!logOpen) return;
    const d = toDesign(lx, ly);
    logDrag = { y: d.y, scroll: logScroll };
  }

  function onPointerMove(lx: number, ly: number): void {
    if (!logOpen || !logDrag) return;
    const d = toDesign(lx, ly);
    const dy = d.y - logDrag.y;
    if (Math.abs(dy) < 2) return;
    const next = Math.max(0, Math.min(logMaxScroll, logDrag.scroll - dy));
    if (Math.abs(next - logScroll) >= 0.5) {
      logScroll = next;
      host.requestRender();
    }
  }

  function onPointerUp(): void {
    logDrag = null;
  }

  /* ---------- 热区登记（调试模式下同时记录语义 id 供自动验收点击） ---------- */

  const noop = (): void => {};

  function hit(api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void): void {
    api.addHitDesign(x, y, w, h, () => {
      // 超时托管期间：手动出牌/选食材等操作被拦截并提示「点我回来了就能接手」；离开/结算/查看类不受影响
      if (autoPilot && AUTO_BLOCK_PREFIXES.some((p) => id === p || id.startsWith(p))) {
        showToast(gtheme.t('game.auto.blocked'));
        return;
      }
      action();
    });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /* ---------- 壳模型 ---------- */

  /** 准备页阶段的占位壳模型：主包只用它算布局（isFullScreen 为 true 时不走 GameShell 绘制） */
  function buildRoomShellModel(): GameShellModel {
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
      background: null,
      onBack: () => host.exitToLobby(),
    };
  }

  function buildModel(): GameShellModel {
    if (mode === 'room' || mode === 'online-room') return buildRoomShellModel();
    syncView();
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId) || null;
    const cur = v.players.find((p) => p.seat === v.currentSeat) || null;
    const myTurn = session.isSelfTurn();
    const roundText = gtheme.t('game.round', { round: v.round });
    const turnText = gtheme.t('game.turnOther', { player: myTurn ? gtheme.t('game.you') : cur ? cur.nickname : '' });
    let pill: GameShellModel['pill'] = null;
    if (!session.ended) {
      if (autoPilot) {
        pill = { text: gtheme.t('game.auto.pill'), tone: 'thinking' };
      } else if (myTurn) {
        if (v.phase === 'DISCARD_RESOURCES') pill = { text: gtheme.t('game.turnDiscard', { count: v.mustDiscard }), tone: 'prompt' };
        else if (v.phase === 'CHOOSE_PATRON') pill = { text: gtheme.t('game.turnPatron', { count: (v.eligiblePatronIds || []).length }), tone: 'prompt' };
        else pill = { text: gtheme.t('game.turnMe'), tone: 'prompt' };
        // S6 返工2：我方回合倒计时（按准备页所选「每回合时间」，≤10 秒告急变红）
        const sec = selfSecondsLeft();
        pill.timer = formatClock(sec);
        if (sec <= 10) {
          pill.tone = 'urgent';
          pill.timerUrgent = true;
        }
      } else if (onlineSession) {
        const curMember = ((onlineRoom && onlineRoom.members) || []).find((m: any) => m.pid === (cur && cur.id));
        const curOffline = !!curMember && !curMember.isBot && curMember.online === false;
        pill = { text: gtheme.t(curOffline ? 'game.remote.turnOffline' : 'game.remote.turnWait', { player: cur ? cur.nickname : '' }), tone: 'thinking' };
        const waitSec = Math.max(0, Math.ceil((onlineSession.turnDeadlineLocal() - Date.now()) / 1000));
        if (onlineSession.turnDeadlineLocal() > 0) pill.timer = formatClock(waitSec);
      } else {
        pill = { text: gtheme.t('game.turnTimer'), tone: 'thinking' };
      }
    }
    let banner: string | null = null;
    if (!session.ended && v.finalRoundTriggered && v.phase !== 'GAME_OVER') {
      const leader = v.players.slice().sort((a, b) => b.points - a.points)[0];
      if (leader) banner = gtheme.t('game.finalBanner', { player: leader.nickname, score: leader.points, scoreUnit: gtheme.scoreUnit });
    }
    const players = v.players
      .filter((p) => p.id !== v.viewerId)
      .map((p) => ({ id: p.id, nickname: p.nickname, points: p.points, resTotal: totalRes(p.resources) }));

    // 播报条：最新一条事件按主题模板渲染（文本 + 内联食材图标）
    const ctxLog = {
      playerName: (pid: string) => session.playerName(pid),
      cardById: (id: string) => cardById(id),
    };
    const evs = session.events;
    const lastEv = evs.length ? evs[evs.length - 1] : null;
    let parts: ShellTickerPart[] = [];
    if (lastEv) {
      const raw = gtheme.formatEvent(lastEv as any, ctxLog);
      parts = raw.map((p) =>
        p.kind === 'text'
          ? { kind: 'text' as const, text: p.text }
          : { kind: 'icon' as const, img: images[gtheme.resIcon(p.res)] || null, color: gtheme.resColor(p.res).main },
      );
    }
    void me;
    const res1 = gtheme.resIcon('res_1');
    // 常备放不下换第二行时底部面板加高（与 drawAssets 同一测量口径）；聊天入口挂在播报条右端
    const bottomHeight = computeBottomHeight(host.getCtx(), gtheme, me);
    return {
      roundText,
      turnText,
      pill,
      banner,
      players,
      ticker: { tag: gtheme.t('game.log.title'), parts, fallback: gtheme.t('game.ruleHint') },
      tickerButton: session.ended || autoPilot ? null : { icon: 'chat', label: gtheme.t('game.chat.entry'), onClick: () => toggleChat() },
      bottomHeight,
      resIconImg: images[res1] || null,
      // 与 H5 gems 屏一致：整屏底用主题背景渐变（由主包绘制）
      background: null,
      onBack: () => {
        if (session.ended) {
          if (onlineSession) leaveOnlineAndExit();
          else host.exitToLobby();
          return;
        }
        exitOpen = true;
        host.requestRender();
      },
    };
  }

  /* ====================================================================== *
   * 版图区 / 底部面板
   * ====================================================================== */

  function renderMain(rect: GameRect, api: GameSlotApi): void {
    syncView();
    const c = api.ctx;
    const k = tok(api.theme);
    const th = gtheme;
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId) || null;
    c.save();
    drawPatronStrip(c, th, k, v, (me && me.bonuses) || {}, { x: rect.x, y: rect.y, w: rect.w, h: 46 }, api, hit, (patronId) => {
      detail = { type: 'patron', id: patronId };
      host.requestRender();
    });
    const boardY = rect.y + 46 + 6;
    const boardH = Math.max(120, rect.h - 46 - 6);
    const rowGap = 6;
    const rowH = Math.min(132, Math.floor((boardH - rowGap * 2) / 3));
    const totalH = rowH * 3 + rowGap * 2;
    const startY = boardY + Math.max(0, (boardH - totalH) / 2);
    const bx = rect.x + 4;
    const bw = rect.w - 8;
    for (let i = 0; i < TIER_ORDER.length; i++) {
      drawTierRow(
        c,
        th,
        k,
        v,
        TIER_ORDER[i],
        bx,
        startY + i * (rowH + rowGap),
        bw,
        rowH,
        api,
        hit,
        (tier) => clickDeck(tier),
        (cardId) => openSheet(cardId, 'board'),
      );
    }
    c.restore();
  }

  function renderBottom(rect: GameRect, api: GameSlotApi): void {
    if (DEBUG) {
      debugHits = [];
      debugBonusChips = [];
    }
    syncView();
    const c = api.ctx;
    const k = tok(api.theme);
    const th = gtheme;
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId) || null;
    const interactive = myMain();
    c.save();
    drawBank(c, th, k, v, { x: rect.x + 10, y: rect.y, w: rect.w - 20, h: BANK_H }, api, hit, selected, interactive, (res) => onBankClick(res));
    if (me) {
      drawAssets(c, th, k, me, { x: rect.x + 10, y: rect.y + BANK_H + BANK_GAP, w: rect.w - 20, h: rect.h - BANK_H - BANK_GAP }, api, hit, (cardId) => openSheet(cardId, 'reserved'));
    }
    c.restore();
  }

  /* ====================================================================== *
   * 弹层与覆盖层绘制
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

  function drawBtn(c: any, k: Tok, x: number, y: number, w: number, h: number, label: string, variant: 'primary' | 'ghost' | 'soft', enabled: boolean, size = 12.5): void {
    const r = Math.min(16, h / 2);
    body(c, size, 900);
    const txt = ellipsize(c, label, w - 16);
    if (variant === 'primary') {
      if (enabled) {
        hardRR(c, x, y, w, h, r, 2.5, mixHex(k.PRIMARY, 66, '#000000'));
        fillRRon(c, x, y, w, h, r, k.PRIMARY);
        strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, 'rgba(255,255,255,0.55)', 1.5);
        c.fillStyle = k.ON;
      } else {
        fillRRon(c, x, y, w, h, r, mixHex(k.MUTED, 20, k.S));
        c.fillStyle = k.MUTED;
      }
    } else {
      fillRRon(c, x, y, w, h, r, variant === 'soft' ? accentSoft(k) : rgba(k.ALT, 0.96));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, enabled ? mixHex(k.MUTED, 30, k.S) : mixHex(k.MUTED, 16, k.S), 1.5);
      c.fillStyle = enabled ? (variant === 'soft' ? accentDark(k) : k.TEXT) : k.MUTED;
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, x + w / 2, y + h / 2 + 0.4);
  }

  function drawCheckBtn(c: any, k: Tok, cx: number, cy: number, r: number, icon: string): void {
    circle(c, cx, cy, r, rgba(k.ALT, 0.96), mixHex(k.MUTED, 18, k.S), 1.5);
    drawIconOn(c, icon, cx, cy, r * 1.05, k.TEXT);
  }

  /* ---------- 浮动确认条（已选食材 → 清空 / 收集） ---------- */

  function drawConfirmBar(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, v: GemsPlayerView, info: { total: number; legal: boolean; hint: string; picked: BonusResourceId[] }): void {
    const tk = api.layout.ticker;
    hardRR(c, tk.x, tk.y, tk.w, tk.h, tk.h / 2, 2, rgba(k.PRIMARY, 0.22));
    fillRRon(c, tk.x, tk.y, tk.w, tk.h, tk.h / 2, rgba(k.S, 0.97));
    strokeRRon(c, tk.x + 0.75, tk.y + 0.75, tk.w - 1.5, tk.h - 1.5, tk.h / 2 - 0.75, mixHex(k.PRIMARY, 58, k.S), 1.6);

    const btnH = 22;
    const btnY = tk.y + (tk.h - btnH) / 2;
    // 收集（右）
    const takeTxt = th.t('game.btnTake');
    body(c, 11.5, 900);
    const takeW = Math.max(54, c.measureText(takeTxt).width + 22);
    const takeX = tk.x + tk.w - 5 - takeW;
    drawBtn(c, k, takeX, btnY, takeW, btnH, takeTxt, 'primary', info.legal, 11.5);
    hit(api, 'confirm:take', takeX, btnY, takeW, btnH, () => confirmTake());
    // 清空（收集左侧）
    const clearTxt = th.t('common.clear');
    body(c, 10.5, 800);
    const clearW = Math.max(36, c.measureText(clearTxt).width + 16);
    const clearX = takeX - 5 - clearW;
    drawBtn(c, k, clearX, btnY, clearW, btnH, clearTxt, 'ghost', true, 10.5);
    hit(api, 'confirm:clear', clearX, btnY, clearW, btnH, () => {
      selected = {};
      host.requestRender();
    });

    // 左侧：已选前缀 + 已选资源 + 提示
    let x = tk.x + 12;
    const maxX = clearX - 6;
    body(c, 10.5, 900);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = accentDark(k);
    const prefix = th.t('game.selectedPrefix');
    if (x + c.measureText(prefix).width <= maxX) {
      c.fillText(prefix, x, tk.y + tk.h / 2 + 0.4);
      x += c.measureText(prefix).width + 4;
    }
    for (const id of info.picked) {
      const col = th.resColor(id);
      const nTxt = `×${selected[id] ?? 0}`;
      body(c, 11, 900);
      const nW = c.measureText(nTxt).width;
      const chipW = 19 + 2 + nW + 4;
      if (x + chipW > maxX) break;
      circle(c, x + 9, tk.y + tk.h / 2, 9, col.soft);
      const img = th.images?.[th.resIcon(id)];
      if (!drawContain(c, img, x + 1, tk.y + tk.h / 2 - 8, 16, 16)) circle(c, x + 9, tk.y + tk.h / 2, 4.5, col.main);
      c.fillStyle = k.TEXT;
      body(c, 11, 900);
      c.textAlign = 'left';
      c.fillText(nTxt, x + 21, tk.y + tk.h / 2 + 0.4);
      x += chipW + 3;
    }
    if (!info.legal && info.hint && x + 12 < maxX) {
      body(c, 10.2, 700);
      c.fillStyle = dangerDark(k);
      c.textAlign = 'left';
      c.fillText(ellipsize(c, info.hint, maxX - x), x + 2, tk.y + tk.h / 2 + 0.4);
    }
  }

  /* ---------- 卡牌详情底部抽屉 ---------- */

  function drawCardSheet(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, data: {
    v: GemsPlayerView;
    me: ViewPlayer;
    card: GemsCardDef;
    source: 'board' | 'reserved';
    fromDeck: boolean;
    afford: GemsCardAfford | undefined;
    canBuy: boolean;
    canReserve: boolean;
  }): void {
    const { v, me, card, source, fromDeck, afford, canBuy, canReserve } = data;
    const layout = api.layout;
    const bottomY = DESIGN_H - (layout.bottomInset + 4);
    const panelX = 8;
    const panelW = DESIGN_W - 16;

    const PAD_TOP = 22;
    const ART_H = 92;
    const TITLE_H = 24;
    const ORIGIN_H = 14;
    const COST_H = 14 + 18 + 2;
    const PAY_LABEL_H = 14;
    const PAY_ROW_H = 21;
    const GOLD_H = afford ? 22 : 0;
    const ACT_H = 38;
    const BOTTOM_PAD = 12;

    const wild = me.resources.wild ?? 0;
    const costEntries = BONUS_RES.filter((id) => (card.cost[id] ?? 0) > 0);
    const payRows = costEntries.length;
    const sheetH = PAD_TOP + ART_H + 8 + TITLE_H + ORIGIN_H + 6 + COST_H + 6 + PAY_LABEL_H + payRows * PAY_ROW_H + GOLD_H + 10 + ACT_H + BOTTOM_PAD;
    const py0 = bottomY - sheetH;

    drawPanel(c, k, panelX, py0, panelW, sheetH, 26, 0);
    hit(api, 'sheet:panel', panelX, py0, panelW, sheetH, noop);

    // 把手条 + 关闭
    fillRRon(c, DESIGN_W / 2 - 18, py0 + 7, 36, 4, 2, rgba(k.MUTED, 0.32));
    const closeCx = panelX + panelW - 18;
    const closeCy = py0 + 20;
    drawCheckBtn(c, k, closeCx, closeCy, 11, 'close');
    hit(api, 'sheet:close', closeCx - 14, closeCy - 14, 28, 28, () => {
      sheet = null;
      host.requestRender();
    });

    // 卡面区
    const ax = panelX + 14;
    const aw = panelW - 28;
    const ay = py0 + PAD_TOP;
    const col = th.resColor(card.bonus);
    const ag = c.createLinearGradient(0, ay, 0, ay + ART_H);
    ag.addColorStop(0, mixHex(col.soft, 82, k.S));
    ag.addColorStop(1, mixHex(col.soft, 96, k.S));
    fillRRon(c, ax, ay, aw, ART_H, 16, ag);
    strokeRRon(c, ax + 0.75, ay + 0.75, aw - 1.5, ART_H - 1.5, 15.25, mixHex(col.main, 40, k.S), 1.5);
    // 层名胶囊（左上）
    const tierTxt = th.tierName(card.tier);
    body(c, 10.5, 800);
    const tierW = c.measureText(tierTxt).width + 16;
    fillRRon(c, ax + 10, ay + 8, tierW, 20, 10, rgba(k.S, 0.9));
    strokeRRon(c, ax + 10.75, ay + 8.75, tierW - 1.5, 18.5, 9.25, mixHex(col.main, 46, k.S), 1.5);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(tierTxt, ax + 10 + tierW / 2, ay + 18.3);
    // 卡面图
    const artImg = th.images?.[th.cardArt(card)];
    drawContain(c, artImg, ax + aw / 2 - 42, ay + 5, 84, ART_H - 10);
    // 常备圆标（右上）
    const bcx = ax + aw - 26;
    const bcy = ay + 26;
    circle(c, bcx, bcy, 16, col.soft, k.S, 2);
    const bImg = th.images?.[th.resIcon(card.bonus)];
    if (!drawContain(c, bImg, bcx - 10, bcy - 10, 20, 20)) circle(c, bcx, bcy, 6, col.main);

    // 标题 + 常备说明
    const ty = ay + ART_H + 10;
    body(c, 16, 900);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = k.TEXT;
    const bonusTxt = th.t('game.sheet.bonusFrom', { resource: th.resLabel(card.bonus) });
    body(c, 10.5, 800);
    const bonusW = c.measureText(bonusTxt).width + 24 + 12;
    const bonusX = ax + aw - bonusW;
    const titleName = ellipsize(c, th.cardName(card), Math.max(60, bonusX - ax - 8));
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.fillText(titleName, ax, ty + TITLE_H / 2);
    fillRRon(c, bonusX, ty + 2, bonusW, TITLE_H - 4, (TITLE_H - 4) / 2, col.soft);
    const bIcon = th.images?.[th.resIcon(card.bonus)];
    if (!drawContain(c, bIcon, bonusX + 6, ty + TITLE_H / 2 - 6.5, 13, 13)) circle(c, bonusX + 12.5, ty + TITLE_H / 2, 4.5, col.main);
    body(c, 10.5, 800);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.fillText(ellipsize(c, bonusTxt, bonusW - 30), bonusX + 22, ty + TITLE_H / 2 + 0.4);

    // 来源
    const origin = source === 'reserved'
      ? `${fromDeck ? th.t('game.sheet.originDeck') : th.t('game.sheet.originReserved')} · ${th.t('game.sheet.reserved')}`
      : th.t('game.sheet.originBoard');
    body(c, 10.5, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.fillText(ellipsize(c, origin, aw), ax, ty + TITLE_H + ORIGIN_H / 2);

    // 原价费用
    let cy = ty + TITLE_H + ORIGIN_H + 6;
    body(c, 10.5, 900);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.sheet.cost'), ax, cy + 7);
    cy += 14;
    {
      const items = costEntries.map((id) => ({ id, txt: `${th.resLabel(id)} ×${card.cost[id] ?? 0}` }));
      body(c, 10.5, 800);
      const gap = 10;
      const widths = items.map((it) => 15 + 2 + c.measureText(it.txt).width);
      const totalW = widths.reduce((s, w0) => s + w0, 0) + gap * Math.max(0, items.length - 1);
      const scale = totalW > aw ? Math.max(0.72, aw / totalW) : 1;
      let ix = ax;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        body(c, 10.5 * scale, 800);
        const img = th.images?.[th.resIcon(it.id)];
        const showLabel = scale === 1 ? it.txt : `${th.resShort(it.id)}×${card.cost[it.id] ?? 0}`;
        const tw = c.measureText(showLabel).width;
        if (!drawContain(c, img, ix, cy + 1, 15, 15)) circle(c, ix + 7.5, cy + 8.5, 5, th.resColor(it.id).main);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.fillText(showLabel, ix + 17, cy + 8.6);
        ix += 15 + 2 + tw + gap;
      }
    }
    cy += 18 + 6;

    // 实付明细
    body(c, 10.5, 900);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.sheet.pay'), ax, cy + 7);
    cy += PAY_LABEL_H;
    for (const id of costEntries) {
      const cost = card.cost[id] ?? 0;
      const bonus = me.bonuses[id] ?? 0;
      const need = Math.max(0, cost - bonus);
      const have = me.resources[id] ?? 0;
      const pay = afford?.pay?.[id] ?? Math.min(have, need);
      const gap = need - pay;
      const formula = bonus > 0
        ? `${cost} − ${Math.min(bonus, cost)} → ${th.t('game.sheet.need', { need: Math.max(0, cost - Math.min(bonus, cost)), pay: need })}`
        : th.t('game.sheet.need', { need: cost, pay: need });
      const midY = cy + PAY_ROW_H / 2;
      // 左：资源名
      const rcol = th.resColor(id);
      circle(c, ax + 8, midY, 8, rcol.soft);
      const rIcon = th.images?.[th.resIcon(id)];
      if (!drawContain(c, rIcon, ax + 1, midY - 7, 14, 14)) circle(c, ax + 8, midY, 4, rcol.main);
      body(c, 10.5, 800);
      c.textAlign = 'left';
      c.fillStyle = k.TEXT;
      c.fillText(th.resLabel(id), ax + 20, midY + 0.3);
      // 右：已有 / 缺
      const rightTxt = gap > 0 ? th.t('game.sheet.have', { have, need: gap }) : th.t('game.sheet.enough');
      body(c, 10.2, 800);
      c.textAlign = 'right';
      c.fillStyle = gap > 0 ? dangerDark(k) : successDark(k);
      c.fillText(rightTxt, ax + aw, midY + 0.3);
      const rightW = c.measureText(rightTxt).width;
      // 中：算式
      const midX = ax + 66;
      const midMax = ax + aw - rightW - 8 - midX;
      body(c, 10.2, 700);
      c.textAlign = 'left';
      c.fillStyle = gap > 0 ? dangerDark(k) : k.MUTED;
      if (midMax > 30) c.fillText(ellipsize(c, formula, midMax), midX, midY + 0.3);
      cy += PAY_ROW_H;
    }
    if (afford) {
      const gy = cy + GOLD_H / 2;
      body(c, 10.5, 800);
      c.textAlign = 'left';
      if (afford.status === 'free') {
        drawIconOn(c, 'check', ax + 7, gy, 13, successDark(k));
        c.fillStyle = successDark(k);
        c.fillText(th.t('game.sheet.enough'), ax + 17, gy + 0.3);
      } else if (afford.status === 'withGold') {
        const wimg = th.images?.[th.resIcon('wild')];
        if (!drawContain(c, wimg, ax, gy - 8, 16, 16)) circle(c, ax + 8, gy, 5, th.resColor('wild').main);
        c.fillStyle = accentDark(k);
        const txt = `${th.resLabel('wild')} ×${afford.goldNeeded} · ${th.t('game.sheet.need', { need: afford.shortage, pay: afford.goldNeeded })}`;
        c.fillText(ellipsize(c, txt, aw - 20), ax + 20, gy + 0.3);
      } else {
        c.fillStyle = dangerDark(k);
        c.fillText(ellipsize(c, th.t('game.sheet.insufficient', { n: Math.max(0, afford.shortage - wild) }), aw), ax, gy + 0.3);
      }
      cy += GOLD_H;
    }

    // 操作按钮
    const btnY = bottomY - BOTTOM_PAD - ACT_H;
    const labelBuy = canBuy && afford
      ? `${th.t('game.btnBuy')} (${afford.total})`
      : myMain() && afford
        ? th.t('game.cannotAfford', { n: Math.max(0, afford.shortage - wild) })
        : th.t('game.btnBuy');
    const labelReserve = !myMain()
      ? th.t('game.btnReserve')
      : v.hints.canReserve
        ? `${th.t('game.btnReserve')}${v.bank.wild > 0 ? ` (+1 ${th.resLabel('wild')})` : ''}`
        : th.t('game.reservedFull');
    if (source === 'board') {
      const gap = 8;
      const bw = (aw - gap) / 2;
      drawBtn(c, k, ax, btnY, bw, ACT_H, labelReserve, 'ghost', canReserve, 12);
      hit(api, 'sheet:reserve', ax, btnY, bw, ACT_H, () => sheetReserve());
      drawBtn(c, k, ax + bw + gap, btnY, bw, ACT_H, labelBuy, 'primary', canBuy, 12);
      hit(api, 'sheet:buy', ax + bw + gap, btnY, bw, ACT_H, () => sheetBuy());
    } else {
      drawBtn(c, k, ax, btnY, aw, ACT_H, labelBuy, 'primary', canBuy, 12.5);
      hit(api, 'sheet:buy', ax, btnY, aw, ACT_H, () => sheetBuy());
    }
  }

  /* ---------- 盲抽确认 ---------- */

  function drawBlindDialog(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, tier: TierId, v: GemsPlayerView, me: ViewPlayer): void {
    const w = 320;
    const goldLine = v.bank.wild > 0
      ? `${th.resLabel('wild')} +1`
      : `${th.resLabel('wild')} ${th.t('game.deckEmpty')}`;
    body(c, 11.5, 700);
    const descLines = wrapText(c, th.t('game.blind.desc'), w - 44);
    const h = 44 + 74 + 10 + descLines.length * 16 + 24 + 20 + 14 + 48 + 12;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 16;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'blind:panel', x, y, w, h, noop);

    // 标题
    body(c, 13.2, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.blind.title', { tier: th.tierName(tier) }), w - 24), x + w / 2, y + 26);

    // 卡背 + 问号
    const col = th.resColor(TIER_RES[tier]);
    const bw = 54;
    const bh = 68;
    const bx = x + w / 2 - bw / 2;
    const by = y + 46;
    hardRR(c, bx, by, bw, bh, 10, 2, rgba(k.MUTED, 0.25));
    const bg = c.createLinearGradient(bx, by, bx + bw * 0.5, by + bh);
    bg.addColorStop(0, mixHex(col.soft, 84, k.S));
    bg.addColorStop(1, mixHex(col.main, TIER_DECK_MIX[tier], k.S));
    fillRRon(c, bx, by, bw, bh, 10, bg);
    strokeRRon(c, bx + 1, by + 1, bw - 2, bh - 2, 9, mixHex(col.main, 60, k.S), 2);
    const backImg = th.images?.[th.cardBack(tier)];
    drawContain(c, backImg, bx + 4, by + 4, bw - 8, bh - 8);
    body(c, 24, 900);
    c.fillStyle = rgba(k.S, 0.96);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', x + w / 2, by + bh / 2 + 1);

    // 说明
    let ty = by + bh + 10;
    body(c, 11, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    for (const line of descLines) {
      c.fillText(line, x + w / 2, ty + 8);
      ty += 16;
    }
    // 金蜂蜜行
    const gy = ty + 4;
    body(c, 11.5, 800);
    c.textAlign = 'center';
    const gw = c.measureText(goldLine).width;
    const gIconX = x + w / 2 - (gw + 20) / 2;
    const gimg = th.images?.[th.resIcon('wild')];
    if (!drawContain(c, gimg, gIconX, gy - 8, 16, 16)) circle(c, gIconX + 8, gy, 5, th.resColor('wild').main);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(goldLine, gIconX + 20, gy + 0.3);
    // 预留位计数
    const myReserved = visibleReserved(me).length;
    body(c, 10.5, 700);
    c.textAlign = 'center';
    c.fillStyle = k.MUTED;
    c.fillText(`${th.t('game.assets.reserved')} ${myReserved}/3`, x + w / 2, gy + 18);

    // 按钮
    const btnY = y + h - 12 - 38;
    const bw2 = (w - 32 - 10) / 2;
    drawBtn(c, k, x + 16, btnY, bw2, 38, th.t('common.cancel'), 'ghost', true, 12);
    hit(api, 'blind:cancel', x + 16, btnY, bw2, 38, () => {
      blindTier = null;
      host.requestRender();
    });
    drawBtn(c, k, x + 16 + bw2 + 10, btnY, bw2, 38, th.t('game.blind.ok'), 'primary', true, 12);
    hit(api, 'blind:confirm', x + 16 + bw2 + 10, btnY, bw2, 38, () => confirmBlind());
  }

  /* ---------- 超限放回（步进器） ---------- */

  function drawDiscardDialog(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, v: GemsPlayerView, me: ViewPlayer): void {
    const total = totalRes(me.resources);
    const excess = v.mustDiscard > 0 ? v.mustDiscard : Math.max(0, total - HAND_LIMIT);
    const chosen = ALL_RES.reduce((s, id) => s + (discardSel[id] ?? 0), 0);
    const w = 334;
    const rowH = 38;
    const h = 46 + 6 * rowH + 34 + 46 + 14;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 8;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'discard:panel', x, y, w, h, noop);

    body(c, 13, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.discard.title', { have: total, n: excess }), w - 24), x + w / 2, y + 26);

    for (let i = 0; i < ALL_RES.length; i++) {
      const id = ALL_RES[i];
      const have = me.resources[id] ?? 0;
      const n = discardSel[id] ?? 0;
      const rowY = y + 42 + i * rowH;
      const cy = rowY + rowH / 2;
      const col = th.resColor(id);
      circle(c, x + 16 + 13, cy, 13, col.soft);
      const img = th.images?.[th.resIcon(id)];
      if (!drawContain(c, img, x + 16 + 3, cy - 10, 20, 20)) circle(c, x + 16 + 13, cy, 5.5, col.main);
      body(c, 11.5, 800);
      c.textAlign = 'left';
      c.fillStyle = k.TEXT;
      const name = th.resLabel(id);
      c.fillText(name, x + 50, cy + 0.3);
      body(c, 10.5, 700);
      const nw = c.measureText(name).width;
      c.fillStyle = k.MUTED;
      c.fillText(`×${have}`, x + 54 + nw, cy + 0.3);

      // 步进器：[−] n [+]
      const btn = 26;
      const plusX = x + w - 16 - btn;
      const minusX = plusX - 32 - btn;
      const numCx = (minusX + btn + plusX) / 2;
      const disMinus = n <= 0;
      const disPlus = n >= have || chosen >= excess;
      fillRRon(c, minusX, cy - btn / 2, btn, btn, 9, disMinus ? mixHex(k.MUTED, 10, k.S) : k.ALT);
      strokeRRon(c, minusX + 0.75, cy - btn / 2 + 0.75, btn - 1.5, btn - 1.5, 8.25, mixHex(k.MUTED, disMinus ? 14 : 28, k.S), 1.5);
      body(c, 17, 900);
      c.textAlign = 'center';
      c.fillStyle = disMinus ? rgba(k.MUTED, 0.45) : k.TEXT;
      c.fillText('-', minusX + btn / 2, cy + 1);
      body(c, 13.5, 900);
      c.fillStyle = k.TEXT;
      c.fillText(String(n), numCx, cy + 0.3);
      fillRRon(c, plusX, cy - btn / 2, btn, btn, 9, disPlus ? mixHex(k.MUTED, 10, k.S) : k.ALT);
      strokeRRon(c, plusX + 0.75, cy - btn / 2 + 0.75, btn - 1.5, btn - 1.5, 8.25, mixHex(k.MUTED, disPlus ? 14 : 28, k.S), 1.5);
      body(c, 16, 900);
      c.fillStyle = disPlus ? rgba(k.MUTED, 0.45) : k.TEXT;
      c.fillText('+', plusX + btn / 2, cy + 0.5);

      hit(api, `discard:minus:${id}`, minusX - 3, cy - btn / 2 - 3, btn + 6, btn + 6, () => changeDiscard(id, -1));
      hit(api, `discard:plus:${id}`, plusX - 3, cy - btn / 2 - 3, btn + 6, btn + 6, () => changeDiscard(id, 1));
    }

    // 进度
    const pgy = y + 42 + 6 * rowH + 14;
    body(c, 11.5, 800);
    c.textAlign = 'center';
    if (chosen === excess) {
      c.fillStyle = successDark(k);
      c.fillText(`${chosen} / ${excess}`, x + w / 2, pgy);
    } else {
      c.fillStyle = dangerDark(k);
      c.fillText(th.t('game.discard.left', { n: Math.max(0, excess - chosen) }), x + w / 2, pgy);
    }

    const btnY = y + h - 12 - 38;
    const enabled = chosen === excess;
    drawBtn(c, k, x + 16, btnY, w - 32, 38, th.t('game.discard.confirm'), 'primary', enabled, 12.5);
    hit(api, 'discard:confirm', x + 16, btnY, w - 32, 38, () => confirmDiscard());
  }

  /* ---------- 美食家多选一 ---------- */

  function drawPatronDialog(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, v: GemsPlayerView, ids: string[]): void {
    const w = 330;
    const itemH = 54;
    const gap = 6;
    const h = 66 + ids.length * (itemH + gap) + 46 + 14;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 8;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'patron:panel', x, y, w, h, noop);

    body(c, 13.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.patron.title', { count: ids.length }), w - 24), x + w / 2, y + 26);
    body(c, 10.5, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.patron.sub'), x + w / 2, y + 46);

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const pt = v.patrons.find((p) => p.id === id) ?? ALL_PATRONS.find((p) => p.id === id);
      if (!pt) continue;
      const iy = y + 62 + i * (itemH + gap);
      const ix = x + 14;
      const iw = w - 28;
      const selectedNow = patronChoice === id;
      fillRRon(c, ix, iy, iw, itemH, 16, selectedNow ? accentSoft(k) : rgba(k.ALT, 0.9));
      strokeRRon(c, ix + 0.75, iy + 0.75, iw - 1.5, itemH - 1.5, 15.25, selectedNow ? k.PRIMARY : mixHex(k.MUTED, 20, k.S), selectedNow ? 2.2 : 1.5);
      // 头像
      const pcx = ix + 10 + 17;
      const pcy = iy + itemH / 2;
      circle(c, pcx, pcy, 17, k.S, mixHex(k.ACCENT, 34, k.S), 1.5);
      const face = th.images?.[th.patronPortrait(id)];
      if (face) clipRR(c, pcx - 15, pcy - 15, 30, 30, 15, () => drawCoverOn(c, face, pcx - 15, pcy - 15, 30, 30));
      // 名称
      body(c, 12.5, 900);
      c.textAlign = 'left';
      c.fillStyle = k.TEXT;
      c.fillText(ellipsize(c, th.patronName(id), iw - 44 - 74), ix + 48, iy + 18);
      // 需求
      const reqs = BONUS_RES.filter((r) => (pt.requirements[r] ?? 0) > 0);
      body(c, 10.5, 800);
      let rx = ix + 48;
      for (const r of reqs) {
        const rimg = th.images?.[th.resIcon(r)];
        if (!drawContain(c, rimg, rx, iy + 30, 14, 14)) circle(c, rx + 7, iy + 37, 4.5, th.resColor(r).main);
        c.fillStyle = k.MUTED;
        c.textAlign = 'left';
        c.fillText(String(pt.requirements[r] ?? 0), rx + 16, iy + 37.4);
        body(c, 10.5, 800);
        rx += 16 + c.measureText(String(pt.requirements[r] ?? 0)).width + 8;
      }
      // 分数
      body(c, 10.5, 900);
      c.textAlign = 'right';
      c.fillStyle = accentDark(k);
      c.fillText(th.t('game.patron.points', { points: pt.points, scoreUnit: th.scoreUnit }), ix + iw - 10, iy + itemH / 2 + 0.3);
      hit(api, `patron:${id}`, ix, iy, iw, itemH, () => {
        patronChoice = id;
        host.requestRender();
      });
    }

    const btnY = y + h - 12 - 38;
    drawBtn(c, k, x + 16, btnY, w - 32, 38, th.t('game.patron.claim'), 'primary', !!patronChoice, 12.5);
    hit(api, 'patron:confirm', x + 16, btnY, w - 32, 38, () => confirmPatron());
  }

  /* ---------- 对手详情 ---------- */

  function drawOpponentDialog(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, p: ViewPlayer): void {
    const w = 326;
    const total = totalRes(p.resources);
    const bonusList = BONUS_RES.filter((id) => (p.bonuses?.[id] ?? 0) > 0);
    const w2 = (w - 36 - 8) / 2;
    const resRows = 3;
    const bonusRows = bonusList.length ? Math.ceil(bonusList.length / 2) : 1;
    const h = 16 + 46 + 16 + resRows * 28 + 8 + 16 + bonusRows * 28 + 8 + 16 + 28 + 12 + 38 + 14;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 8;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'detail:panel', x, y, w, h, noop);

    // 头部
    const hx = x + 18;
    const hy = y + 16 + 22;
    circle(c, hx + 20, hy, 20, k.ALT, mixHex(k.MUTED, 18, k.S), 1.5);
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(Array.from(p.nickname || '?')[0] || '?', hx + 20, hy + 0.6);
    body(c, 14, 900);
    c.textAlign = 'left';
    c.fillStyle = k.TEXT;
    c.fillText(ellipsize(c, p.nickname, w - 110), hx + 50, hy - 7);
    body(c, 10.5, 700);
    c.fillStyle = k.MUTED;
    drawIconOn(c, 'star', hx + 56, hy + 10, 11, mixHex(k.ACCENT, 58, '#000000'));
    c.fillText(`${p.points} ${th.scoreUnit} · ${th.t('game.opp.cards', { n: p.cardCount })}`, hx + 64, hy + 10.4);

    let cy = y + 16 + 46 + 6;
    // 手牌
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(`${th.t('game.assets.hand')}（${total}/${HAND_LIMIT}）`, x + 18, cy + 8);
    cy += 16;
    for (let i = 0; i < ALL_RES.length; i++) {
      const id = ALL_RES[i];
      const cnt = p.resources[id] ?? 0;
      const colI = i % 2;
      const rowI = Math.floor(i / 2);
      const cx0 = x + 18 + colI * (w2 + 8);
      const cy0 = cy + rowI * 28;
      const on = cnt > 0;
      fillRRon(c, cx0, cy0, w2, 24, 12, on ? th.resColor(id).soft : rgba(k.ALT, 0.7));
      const img = th.images?.[th.resIcon(id)];
      if (!drawContain(c, img, cx0 + 6, cy0 + 4.5, 15, 15)) circle(c, cx0 + 13.5, cy0 + 12, 5, th.resColor(id).main);
      body(c, 10.8, 800);
      c.textAlign = 'left';
      c.fillStyle = on ? k.TEXT : k.MUTED;
      c.fillText(`${th.resLabel(id)} ×${cnt}`, cx0 + 25, cy0 + 12.5);
    }
    cy += resRows * 28 + 8;

    // 常备
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(th.t('game.assets.bonus'), x + 18, cy + 8);
    cy += 16;
    if (!bonusList.length) {
      body(c, 10.8, 700);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('game.assets.none'), x + 18, cy + 12.5);
    } else {
      for (let i = 0; i < bonusList.length; i++) {
        const id = bonusList[i];
        const colI = i % 2;
        const rowI = Math.floor(i / 2);
        const cx0 = x + 18 + colI * (w2 + 8);
        const cy0 = cy + rowI * 28;
        fillRRon(c, cx0, cy0, w2, 24, 12, th.resColor(id).soft);
        const img = th.images?.[th.resIcon(id)];
        if (!drawContain(c, img, cx0 + 6, cy0 + 4.5, 15, 15)) circle(c, cx0 + 13.5, cy0 + 12, 5, th.resColor(id).main);
        body(c, 10.8, 800);
        c.textAlign = 'left';
        c.fillStyle = k.TEXT;
        c.fillText(`${th.resLabel(id)} +${p.bonuses?.[id] ?? 0}`, cx0 + 25, cy0 + 12.5);
      }
    }
    cy += bonusRows * 28 + 8;

    // 预留 / 美食家数
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.fillText(th.t('game.strip.patron'), x + 18, cy + 8);
    cy += 16;
    fillRRon(c, x + 18, cy, w2, 24, 12, rgba(k.ALT, 0.8));
    body(c, 10.8, 800);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.fillText(th.t('game.opp.reserved', { n: p.reservedCards.length }), x + 30, cy + 12.5);
    fillRRon(c, x + 18 + w2 + 8, cy, w2, 24, 12, rgba(k.ALT, 0.8));
    const patronTerm = gtheme.data.terms.patron || th.t('game.strip.patron');
    c.fillText(`${patronTerm} ${p.patrons.length}`, x + 18 + w2 + 20, cy + 12.5);

    const btnY = y + h - 14 - 38;
    drawBtn(c, k, x + 18, btnY, w - 36, 38, th.t('common.gotIt'), 'primary', true, 12.5);
    hit(api, 'detail:close', x + 18, btnY, w - 36, 38, () => {
      detail = null;
      host.requestRender();
    });
  }

  /* ---------- 美食家详情 ---------- */

  function drawPatronDetail(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, id: string, v: GemsPlayerView, me: ViewPlayer): void {
    const pt: GemsPatronDef | undefined = v.patrons.find((p) => p.id === id) ?? ALL_PATRONS.find((p) => p.id === id);
    if (!pt) {
      detail = null;
      return;
    }
    const w = 326;
    const reqs = BONUS_RES.filter((r) => (pt.requirements[r] ?? 0) > 0);
    body(c, 11.5, 700);
    const subLines = wrapText(c, th.t('game.patron.sub'), w - 40);
    const h = 16 + 48 + 14 + 16 + reqs.length * 28 + 10 + subLines.length * 16 + 12 + 38 + 14;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 8;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'detail:panel', x, y, w, h, noop);

    const hx = x + 18;
    const hy = y + 16 + 22;
    circle(c, hx + 20, hy, 20, k.S, mixHex(k.ACCENT, 34, k.S), 1.5);
    const face = th.images?.[th.patronPortrait(id)];
    if (face) clipRR(c, hx + 2, hy - 18, 36, 36, 18, () => drawCoverOn(c, face, hx + 2, hy - 18, 36, 36));
    body(c, 14, 900);
    c.textAlign = 'left';
    c.fillStyle = k.TEXT;
    c.fillText(ellipsize(c, th.patronName(id), w - 120), hx + 50, hy - 7);
    body(c, 10.5, 800);
    c.fillStyle = accentDark(k);
    drawIconOn(c, 'star', hx + 56, hy + 10, 11, accentMid(k));
    c.fillText(th.t('game.patron.points', { points: pt.points, scoreUnit: th.scoreUnit }), hx + 64, hy + 10.4);

    let cy = y + 16 + 48 + 4;
    body(c, 11, 900);
    c.textAlign = 'left';
    c.fillStyle = accentDark(k);
    c.fillText(th.t('game.assets.bonus'), x + 18, cy + 8);
    cy += 16;
    for (const r of reqs) {
      const need = pt.requirements[r] ?? 0;
      const have = me.bonuses?.[r] ?? 0;
      const done = have >= need;
      fillRRon(c, x + 18, cy, w - 36, 24, 12, done ? th.resColor(r).soft : rgba(k.ALT, 0.8));
      const img = th.images?.[th.resIcon(r)];
      if (!drawContain(c, img, x + 28, cy + 4.5, 15, 15)) circle(c, x + 35.5, cy + 12, 5, th.resColor(r).main);
      body(c, 10.8, 800);
      c.textAlign = 'left';
      c.fillStyle = done ? k.TEXT : k.MUTED;
      c.fillText(`${th.resLabel(r)} ${Math.min(have, need)}/${need}`, x + 48, cy + 12.5);
      body(c, 10.2, 800);
      c.textAlign = 'right';
      c.fillStyle = done ? successDark(k) : dangerDark(k);
      c.fillText(done ? th.t('game.sheet.enough') : th.t('game.sheet.insufficient', { n: need - have }), x + w - 30, cy + 12.5);
      cy += 28;
    }
    cy += 4;
    body(c, 11, 700);
    c.textAlign = 'left';
    c.fillStyle = k.MUTED;
    for (const line of subLines) {
      c.fillText(line, x + 18, cy + 8);
      cy += 16;
    }

    const btnY = y + h - 14 - 38;
    drawBtn(c, k, x + 18, btnY, w - 36, 38, th.t('common.gotIt'), 'primary', true, 12.5);
    hit(api, 'detail:close', x + 18, btnY, w - 36, 38, () => {
      detail = null;
      host.requestRender();
    });
  }

  /* ---------- 对局记录（底部抽屉 + 拖动滚动） ---------- */

  type RichPart = { kind: 'text'; text: string } | { kind: 'icon'; img: any; color: string };

  function layoutRich(c: any, parts: RichPart[], maxW: number, fontSize: number): RichPart[][] {
    const lines: RichPart[][] = [];
    let cur: RichPart[] = [];
    let curW = 0;
    const pushText = (ch: string): void => {
      const prev = cur[cur.length - 1];
      if (prev && prev.kind === 'text') prev.text += ch;
      else cur.push({ kind: 'text', text: ch });
    };
    body(c, fontSize, 700);
    for (const part of parts) {
      if (part.kind === 'icon') {
        const iw = 15;
        if (curW > 0 && curW + iw > maxW) {
          lines.push(cur);
          cur = [];
          curW = 0;
        }
        cur.push(part);
        curW += iw;
      } else {
        for (const ch of Array.from(part.text)) {
          const w = c.measureText(ch).width;
          if (curW > 0 && curW + w > maxW) {
            lines.push(cur);
            cur = [];
            curW = 0;
          }
          pushText(ch);
          curW += w;
        }
      }
    }
    if (cur.length) lines.push(cur);
    return lines.length ? lines : [[]];
  }

  function buildLogRows(c: any, maxW: number): { rows: Array<{ seq: number; lines: RichPart[][] }>; totalH: number } {
    if (logCache && logCache.version === session.stateVersion && logCache.themeId === gtheme.themeId && logCache.maxW === maxW) {
      return { rows: logCache.rows, totalH: logCache.totalH };
    }
    const ctxLog = {
      playerName: (pid: string) => session.playerName(pid),
      cardById: (id: string) => cardById(id),
    };
    const rows: Array<{ seq: number; lines: RichPart[][] }> = [];
    let totalH = 0;
    const evs = session.events;
    for (let i = evs.length - 1; i >= 0; i--) {
      const env = evs[i];
      const raw = gtheme.formatEvent(env as any, ctxLog);
      if (!raw.length) continue;
      const parts: RichPart[] = raw.map((p) =>
        p.kind === 'text'
          ? { kind: 'text' as const, text: p.text }
          : { kind: 'icon' as const, img: images[gtheme.resIcon(p.res)] || null, color: gtheme.resColor(p.res).main },
      );
      const lines = layoutRich(c, parts, maxW, 11.5);
      rows.push({ seq: env.seq, lines });
      totalH += lines.length * 16 + 8;
    }
    logCache = { version: session.stateVersion, themeId: gtheme.themeId, maxW, rows, totalH };
    return { rows, totalH };
  }

  function drawLogSheet(c: any, th: GemsTheme, k: Tok, api: GameSlotApi): void {
    const layout = api.layout;
    const bottomY = DESIGN_H - (layout.bottomInset + 4);
    const x = 8;
    const w = DESIGN_W - 16;
    const h = Math.min(500, Math.max(300, DESIGN_H - layout.topInset - 40));
    const y = bottomY - h;
    drawPanel(c, k, x, y, w, h, 26, 0);
    hit(api, 'log:panel', x, y, w, h, noop);
    fillRRon(c, DESIGN_W / 2 - 18, y + 7, 36, 4, 2, rgba(k.MUTED, 0.32));
    const closeCx = x + w - 18;
    const closeCy = y + 22;
    drawCheckBtn(c, k, closeCx, closeCy, 11, 'close');
    hit(api, 'log:close', closeCx - 14, closeCy - 14, 28, 28, () => {
      logOpen = false;
      logDrag = null;
      host.requestRender();
    });
    body(c, 14, 900);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = k.TEXT;
    c.fillText(th.t('game.log.title'), x + 20, y + 24);

    const lx = x + 14;
    const ly = y + 44;
    const lw = w - 28;
    const lh = h - 44 - 12;
    const { rows, totalH } = buildLogRows(c, lw - 30);
    logMaxScroll = Math.max(0, totalH - lh);
    if (logScroll > logMaxScroll) logScroll = logMaxScroll;

    if (!rows.length) {
      body(c, 11.5, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(th.t('game.ruleHint'), x + w / 2, ly + lh / 2);
      return;
    }

    c.save();
    c.beginPath();
    c.rect(lx, ly, lw, lh);
    c.clip();
    let cy = ly - logScroll;
    for (const row of rows) {
      const rowH = row.lines.length * 16 + 8;
      if (cy + rowH < ly - 4) {
        cy += rowH;
        continue;
      }
      if (cy > ly + lh + 4) break;
      body(c, 9.5, 800);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = k.MUTED;
      c.fillText(`#${row.seq}`, lx + 2, cy + 8);
      for (let li = 0; li < row.lines.length; li++) {
        const line = row.lines[li];
        let px = lx + 30;
        const baseY = cy + li * 16;
        for (const part of line) {
          if (part.kind === 'text') {
            body(c, 11.5, 700);
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            c.fillStyle = k.TEXT;
            c.fillText(part.text, px, baseY + 8.4);
            px += c.measureText(part.text).width;
          } else {
            if (part.img) drawContain(c, part.img, px + 0.5, baseY + 1.5, 13, 13);
            else circle(c, px + 7, baseY + 8, 5.5, part.color);
            px += 15;
          }
        }
      }
      cy += rowH;
    }
    c.restore();
  }

  /* ---------- 离开确认 ---------- */

  function drawExitDialog(c: any, th: GemsTheme, k: Tok, api: GameSlotApi): void {
    const w = 320;
    body(c, 11.5, 700);
    const bodyLines = wrapText(c, th.t(onlineSession ? 'game.remote.leaveBodyPlaying' : 'game.exit.bodySolo'), w - 44);
    const h = 44 + bodyLines.length * 17 + 18 + 38 + 16;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 12;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'exit:panel', x, y, w, h, noop);
    body(c, 14, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.exit.title'), x + w / 2, y + 28);
    body(c, 11.5, 700);
    c.fillStyle = k.MUTED;
    let ty = y + 46;
    for (const line of bodyLines) {
      c.fillText(line, x + w / 2, ty + 8);
      ty += 17;
    }
    const btnY = y + h - 16 - 38;
    const bw = (w - 32 - 10) / 2;
    drawBtn(c, k, x + 16, btnY, bw, 38, th.t('game.exit.stay'), 'ghost', true, 12);
    hit(api, 'exit:stay', x + 16, btnY, bw, 38, () => {
      exitOpen = false;
      host.requestRender();
    });
    drawBtn(c, k, x + 16 + bw + 10, btnY, bw, 38, th.t('game.exit.leave'), 'primary', true, 12);
    hit(api, 'exit:leave', x + 16 + bw + 10, btnY, bw, 38, () => {
      if (onlineSession) {
        exitOpen = false;
        leaveOnlineAndExit();
      } else {
        host.exitToLobby();
      }
    });
  }

  /* ---------- Toast ---------- */

  function drawToast(c: any, k: Tok, msg: string, layout: GameShellLayout, anchorBottom?: number): void {
    body(c, 12.2, 800);
    const maxW = 300;
    const lines = wrapText(c, msg, maxW);
    let lw = 0;
    for (const line of lines) lw = Math.max(lw, c.measureText(line).width);
    const w = Math.min(maxW, lw) + 28;
    const h = lines.length * 17 + 14;
    const x = DESIGN_W / 2 - w / 2;
    const y = (anchorBottom !== undefined ? anchorBottom : layout.bottom.y - 8) - h;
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

  /* ---------- 结算页 ---------- */

  function drawResult(c: any, th: GemsTheme, k: Tok, api: GameSlotApi, v: GemsPlayerView, vx: number, vy: number, vw: number, vh: number): void {
    // 整屏主题背景渐变（与主包对局屏底一致）
    const T = api.theme;
    if (T.bgStops && T.bgStops.length) {
      const g = c.createLinearGradient(vx, vy, vx + vw * 0.42, vy + vh);
      for (const stop of T.bgStops) g.addColorStop(stop.at, stop.color);
      c.fillStyle = g;
    } else {
      c.fillStyle = T.bg;
    }
    c.fillRect(vx, vy, vw, vh);

    hit(api, 'result:block', vx, vy, vw, vh, noop);

    const ranks = (session.rankings || []).slice().sort((a, b) => a.rank - b.rank || b.score - a.score);
    const me = v.players.find((p) => p.id === session.selfId) || null;
    const meRow = ranks.find((r) => r.playerId === session.selfId) || ranks[0];
    const selfName = me ? me.nickname : session.playerName(session.selfId);
    const scoreUnit = th.scoreUnit;
    const terms = th.data.terms || {};
    const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
    const totalRounds = v.round;
    const d = (pid: string) => {
      const r = ranks.find((x) => x.playerId === pid);
      const dt = (r && r.details) || { cards: 0, cardPoints: 0, patronPoints: 0, seat: 0 };
      return { cards: Number(dt.cards || 0), cardPoints: Number(dt.cardPoints || 0), patronPoints: Number(dt.patronPoints || 0) };
    };
    const myDetails = d(session.selfId);
    const myPatrons = me ? me.patrons.length : Math.round(myDetails.patronPoints / 3);
    const bonusText = me
      ? BONUS_RES.filter((id) => (me.bonuses?.[id] ?? 0) > 0).map((id) => `${th.resLabel(id)}×${me.bonuses[id]}`).join(' ') || th.t('game.assets.none')
      : th.t('game.assets.none');
    const tieChampion = ranks.filter((r) => r.rank === 1).length > 1;
    const sameScoreOther = ranks.some((r) => r.playerId !== session.selfId && meRow && r.score === meRow.score);

    // 本局小结（文本 + 自动折行）
    const summaryLines: Array<{ icon: string | null; text: string }> = [
      { icon: 'clock', text: th.t('game.result.duration', { minutes, rounds: totalRounds }) },
      {
        icon: 'star',
        text: th.t('game.result.line', {
          player: selfName,
          card: terms.card || '',
          patron: terms.patron || '',
          cardPoints: myDetails.cardPoints,
          patronPoints: myDetails.patronPoints,
          unit: scoreUnit,
        }),
      },
      { icon: 'paw', text: `${th.t('game.result.cards', { cards: myDetails.cards })} · ${th.t('game.result.patrons', { patrons: myPatrons })}` },
      { icon: 'sparkle', text: `${th.t('game.assets.bonus')}：${bonusText}` },
    ];
    if (tieChampion) summaryLines.push({ icon: 'heart', text: th.t('game.result.tieChampion') });
    if (sameScoreOther) summaryLines.push({ icon: 'star', text: th.t('game.result.tieBreak') });

    const SX = 18;
    const SW = DESIGN_W - 36;
    const lineMaxW = SW - 30 - 16;
    const wrapped: Array<{ icon: string | null; lines: string[] }> = [];
    let summaryH = 30 + 8;
    for (const ln of summaryLines) {
      body(c, 10.8, 700);
      const lines = wrapText(c, ln.text, lineMaxW);
      wrapped.push({ icon: ln.icon, lines });
      summaryH += lines.length * 17 + 3;
    }
    summaryH += 4;

    const victoryImg = (() => {
      const p = th.assets?.decor?.victory;
      const path = p ? th.asset(p) : '';
      return path ? images[path] || null : null;
    })();
    const artH = victoryImg ? 72 : 0;
    const headerH = artH + (artH ? 4 : 0) + 32 + 20;
    const ROW_H = 50;
    const ROW_GAP = 6;
    const ranksH = ranks.length * ROW_H + Math.max(0, ranks.length - 1) * ROW_GAP;
    const ACT_H = 44;
    const ACT2_H = 40;
    const totalH = headerH + 12 + ranksH + 12 + summaryH + 14 + ACT_H + 8 + ACT2_H;
    let y = Math.max(12, (DESIGN_H - totalH) / 2);

    // 头部
    if (victoryImg) {
      drawContain(c, victoryImg, DESIGN_W / 2 - 36, y, 72, 72);
      y += artH + 4;
    }
    body(c, 25, 900);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = k.TEXT;
    c.fillText(th.t('game.result.title'), DESIGN_W / 2, y + 16);
    body(c, 11.5, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.result.sub'), DESIGN_W / 2, y + 40);
    y += headerH + 12;

    // 名次列表
    for (const rk of ranks) {
      const isSelf = rk.playerId === session.selfId;
      const bx = SX;
      hardRR(c, bx, y, SW, ROW_H, 17, 2, isSelf ? rgba(k.PRIMARY, 0.24) : rgba(k.MUTED, 0.14));
      fillRRon(c, bx, y, SW, ROW_H, 17, isSelf ? mixHex(k.PRIMARY, 10, k.S) : rgba(k.S, 0.9));
      strokeRRon(c, bx + 0.75, y + 0.75, SW - 1.5, ROW_H - 1.5, 16.25, isSelf ? mixHex(k.PRIMARY, 52, k.S) : mixHex(k.MUTED, 20, k.S), isSelf ? 2 : 1.5);
      const cy = y + ROW_H / 2;
      // 名次徽标
      const rcx = bx + 26;
      if (rk.rank === 1) {
        circle(c, rcx, cy, 15, accentSoft(k), mixHex(k.ACCENT, 60, k.S), 1.6);
        drawIconOn(c, 'star', rcx, cy, 16, accentDark(k));
      } else {
        circle(c, rcx, cy, 15, k.ALT, mixHex(k.MUTED, 20, k.S), 1.5);
        body(c, 13, 900);
        c.fillStyle = k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(rk.rank), rcx, cy + 0.4);
      }
      // 头像圆
      const acx = bx + 52 + 17;
      const nick = session.playerName(rk.playerId) || '?';
      circle(c, acx, cy, 17, isSelf ? mixHex(k.PRIMARY, 18, k.S) : k.ALT, k.S, 2);
      const avImg = isSelf && selfAvatarId ? images[`images/avatars/${selfAvatarId}.png`] : null;
      if (avImg) {
        clipRR(c, acx - 16, cy - 16, 32, 32, 16, () => drawCoverOn(c, avImg, acx - 16, cy - 16, 32, 32));
      } else {
        body(c, 13.5, 900);
        c.fillStyle = isSelf ? k.TEXT : k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(Array.from(nick)[0] || '?', acx, cy + 0.6);
      }
      circle(c, acx, cy, 17, undefined, mixHex(k.MUTED, 18, k.S), 1.5);
      // 名称 + 你标签
      const nx = bx + 96;
      body(c, 13, 900);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = k.TEXT;
      const nameShown = ellipsize(c, nick, SW - 96 - 96);
      c.fillText(nameShown, nx, cy - 8);
      if (isSelf) {
        body(c, 10, 900);
        const youTxt = th.t('game.you');
        const youW = c.measureText(youTxt).width + 12;
        const youX = nx + c.measureText(nameShown).width + 6;
        fillRRon(c, youX, cy - 8 - 8, youW, 16, 8, accentSoft(k));
        c.fillStyle = accentDark(k);
        c.textAlign = 'center';
        c.fillText(youTxt, youX + youW / 2, cy - 8 + 0.3);
      }
      body(c, 10, 600);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(th.t('game.opp.cards', { n: d(rk.playerId).cards }), nx, cy + 10);
      // 分数
      body(c, 10, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'right';
      const unitW = c.measureText(scoreUnit).width;
      c.fillText(scoreUnit, bx + SW - 14, cy + 4);
      body(c, 18, 900);
      c.fillStyle = accentDark(k);
      c.fillText(String(rk.score), bx + SW - 14 - unitW - 4, cy - 1);
      y += ROW_H + ROW_GAP;
    }
    y = y - ROW_GAP + 12;

    // 本局小结
    fillRRon(c, SX, y, SW, summaryH, 18, rgba(k.S, 0.84));
    strokeRRon(c, SX + 0.75, y + 0.75, SW - 1.5, summaryH - 1.5, 17.25, mixHex(k.MUTED, 20, k.S), 1.5);
    body(c, 11.5, 900);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = accentDark(k);
    c.fillText(th.t('game.result.summary'), SX + 14, y + 18);
    let sy = y + 32;
    for (const row of wrapped) {
      for (let li = 0; li < row.lines.length; li++) {
        const tx = SX + 16 + 14;
        if (li === 0) {
          if (row.icon) drawIconOn(c, row.icon, SX + 16 + 7, sy + 8, 12, accentMid(k));
          else circle(c, SX + 16 + 7, sy + 8, 2.5, accentMid(k));
        }
        body(c, 10.8, 700);
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = k.TEXT;
        c.fillText(row.lines[li], tx, sy + 8.4);
        sy += 17;
      }
      sy += 3;
    }
    y += summaryH + 14;

    // 操作（联机：只有房主能「再来一局」；返回大厅 = 离开房间）
    if (onlineSession) {
      const hostNow = !!(onlineRoom && onlineRoom.isHost);
      drawBtn(c, k, SX, y, SW, ACT_H, th.t(hostNow ? 'game.result.again' : 'game.remote.againWait'), 'primary', hostNow, 14);
      hit(api, 'result:again', SX, y, SW, ACT_H, () => {
        if (!onlineRoom || !onlineRoom.isHost) {
          showToast(th.t('game.remote.againWait'));
          return;
        }
        onlineAction('rematch', {});
      });
      y += ACT_H + 8;
      drawBtn(c, k, SX, y, SW, ACT2_H, th.t('game.result.back'), 'ghost', true, 12.5);
      hit(api, 'result:back', SX, y, SW, ACT2_H, () => leaveOnlineAndExit());
    } else {
      drawBtn(c, k, SX, y, SW, ACT_H, th.t('game.result.again'), 'primary', true, 14);
      hit(api, 'result:again', SX, y, SW, ACT_H, () => playAgain());
      y += ACT_H + 8;
      drawBtn(c, k, SX, y, SW, ACT2_H, th.t('game.result.back'), 'ghost', true, 12.5);
      hit(api, 'result:back', SX, y, SW, ACT2_H, () => host.exitToLobby());
    }
  }

  /* ====================================================================== *
   * S6 返工：开局准备页（房间）整屏绘制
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
    c.save();
    hit(api, 'room:block', vx, vy, vw, vh, noop);

    // 顶栏：返回圆钮 + 游戏名（左对齐，避开微信胶囊）
    const tb = api.layout.topbar;
    const btnCx = 27;
    const btnCy = tb.y + 22;
    circle(c, btnCx, btnCy + 2, 17, rgba(k.MUTED, 0.16));
    circle(c, btnCx, btnCy, 17, k.S, mixHex(k.MUTED, 26, k.S), 2);
    drawIconOn(c, 'chevronLeft', btnCx, btnCy, 18, k.TEXT);
    hit(api, 'room:back', 6, tb.y + 2, 44, 40, () => host.exitToLobby());
    api.setDisplay(16);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.data.gameTitle, 170), 54, tb.y + 22.4);

    const CX = 14;
    const CW = DESIGN_W - 28;
    let y = tb.y + 44 + 10;

    // 头部卡片：标题 + 主题简介（lobby.meta）
    body(c, 11, 700);
    const metaLines = wrapText(c, th.t('lobby.meta'), CW - 32);
    const headerH = 14 + 26 + 2 + metaLines.length * 16 + 12;
    drawPanel(c, k, CX, y, CW, headerH, 22, 22);
    api.setDisplay(21);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.room.title'), CW - 32), CX + 16, y + 14 + 13.5);
    body(c, 11, 700);
    c.fillStyle = k.MUTED;
    let ty = y + 14 + 26 + 2;
    for (const ln of metaLines) {
      c.fillText(ln, CX + 16, ty + 8);
      ty += 16;
    }
    y += headerH + 10;

    // 席位卡片：自己（房主）+ 机器人席位（可移除）+ 添加机器人 + 邀请好友 + 房主提示
    const ROW_H = 44;
    const ROW_GAP = 6;
    const PAD = 14;
    const rowX = CX + 12;
    const rowW = CW - 24;
    const seatRows = 1 + roomBots.length;
    const seatListH = seatRows * ROW_H + (seatRows - 1) * ROW_GAP;
    const hasAdd = roomBots.length < 3;
    const addBlockH = hasAdd ? ROW_GAP + 40 : 0;
    body(c, 10.2, 700);
    const hintLines = wrapText(c, th.t('game.room.hostHint'), rowW);
    const inviteH = 38;
    const seatsH = PAD + 18 + 8 + seatListH + addBlockH + 10 + inviteH + 6 + hintLines.length * 14 + PAD;
    drawPanel(c, k, CX, y, CW, seatsH, 22, 22);

    const iy = y + PAD;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: roomBots.length + 1, max: 4 }), CX + 14, iy + 9);

    const drawRowBg = (ry0: number, dashed = false): void => {
      fillRRon(c, rowX, ry0, rowW, ROW_H, 14, dashed ? rgba(k.ALT, 0.6) : rgba(k.ALT, 0.94));
      if (dashed) {
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, ROW_H - 1.5, 13.25, rgba(k.MUTED, 0.4), 1.5);
        c.restore();
      } else {
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, ROW_H - 1.5, 13.25, mixHex(k.MUTED, 16, k.ALT), 1.5);
      }
    };
    const drawAvatarCircle = (cx0: number, cy0: number, r: number, imgPath: string, name: string, soft: string, main: string): void => {
      const img = imgPath ? images[imgPath] : null;
      c.save();
      c.beginPath();
      c.arc(cx0, cy0, r, 0, Math.PI * 2);
      c.fillStyle = soft;
      c.fill();
      c.clip();
      if (!img || !drawContain(c, img, cx0 - r, cy0 - r, r * 2, r * 2)) {
        body(c, 13.5, 900);
        c.fillStyle = main;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(Array.from(name || '?')[0] || '?', cx0, cy0 + 0.5);
      }
      c.restore();
      circle(c, cx0, cy0, r, undefined, mixHex(k.MUTED, 18, k.S), 1.5);
    };
    const drawTag = (x0: number, yc: number, text: string, primary: boolean): number => {
      body(c, 9.8, 800);
      const tw = c.measureText(text).width;
      const w0 = tw + 14;
      fillRRon(c, x0, yc - 9, w0, 18, 9, primary ? k.PRIMARY : mixHex(k.ACCENT, 24, k.S));
      c.fillStyle = primary ? k.ON : accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x0 + w0 / 2, yc + 0.3);
      return w0;
    };

    // 自己（房主）
    const ar = 16;
    let ry = iy + 18 + 8;
    drawRowBg(ry);
    const acy0 = ry + ROW_H / 2;
    drawAvatarCircle(rowX + 8 + ar, acy0, ar, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : '', selfName, accentSoft(k), accentDark(k));
    body(c, 13, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const selfNameShown = ellipsize(c, selfName, rowW - (8 + ar * 2 + 10) - 112);
    c.fillText(selfNameShown, rowX + 8 + ar * 2 + 10, acy0 + 0.3);
    let tagX = rowX + 8 + ar * 2 + 10 + c.measureText(selfNameShown).width + 8;
    tagX += drawTag(tagX, acy0, th.t('game.room.host'), true) + 6;
    drawTag(tagX, acy0, th.t('game.you'), false);
    ry += ROW_H + ROW_GAP;

    // 机器人席位
    for (let i = 0; i < roomBots.length; i++) {
      const bname = roomBots[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry);
      drawAvatarCircle(rowX + 8 + ar, yc, ar, '', bname, th.resColor(BONUS_RES[i % BONUS_RES.length]).soft, accentDark(k));
      body(c, 13, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nameShown = ellipsize(c, bname, rowW - (8 + ar * 2 + 10) - 130);
      c.fillText(nameShown, rowX + 8 + ar * 2 + 10, yc + 0.3);
      drawTag(rowX + 8 + ar * 2 + 10 + c.measureText(nameShown).width + 8, yc, th.t('game.room.bot'), false);
      body(c, 10.5, 800);
      const rmTxt = th.t('game.room.removeBot');
      const rmW = Math.max(44, c.measureText(rmTxt).width + 22);
      const rmX = rowX + rowW - 8 - rmW;
      const rmY = ry + (ROW_H - 28) / 2;
      drawBtn(c, k, rmX, rmY, rmW, 28, rmTxt, 'ghost', true, 10.5);
      hit(api, `room:removeBot:${i}`, rmX, rmY, rmW, 28, () => removeRoomBot(i));
      ry += ROW_H + ROW_GAP;
    }

    // 添加机器人（还有空位时）
    if (hasAdd) {
      const yc = ry + ROW_H / 2;
      drawRowBg(ry, true);
      body(c, 11.5, 900);
      const addTxt = th.t('game.room.addBot');
      const addW = 17 + c.measureText(addTxt).width;
      const sx0 = rowX + (rowW - addW) / 2;
      drawIconOn(c, 'plus', sx0 + 5, yc, 13, accentDark(k));
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(addTxt, sx0 + 17, yc + 0.3);
      hit(api, 'room:addBot', rowX, ry, rowW, ROW_H, () => addRoomBot());
    }

    // 邀请好友
    let by = iy + 18 + 8 + seatListH + addBlockH + 10;
    fillRRon(c, rowX, by, rowW, inviteH, 14, accentSoft(k));
    strokeRRon(c, rowX + 0.75, by + 0.75, rowW - 1.5, inviteH - 1.5, 13.25, mixHex(k.ACCENT, 40, k.S), 1.5);
    body(c, 12, 900);
    const invTxt = th.t('game.room.invite');
    const invW = 18 + c.measureText(invTxt).width;
    const invX = rowX + (rowW - invW) / 2;
    drawIconOn(c, 'users', invX + 6, by + inviteH / 2, 14, accentDark(k));
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(invTxt, invX + 18, by + inviteH / 2 + 0.3);
    hit(api, 'room:invite', rowX, by, rowW, inviteH, () => doInvite());
    by += inviteH + 6;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of hintLines) {
      c.fillText(ln, rowX, by + 7);
      by += 14;
    }
    y += seatsH + 10;

    // 配置卡片：目标分 + 每回合时间（选项来自内核 configOptions）
    const CFG_PAD = 14;
    const ROW_LABEL = 18;
    const SEG_H = 34;
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 10 + ROW_LABEL + 6 + SEG_H + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;
    const segRow = (label: string, labels: string[], selectedIdx: number, idPrefix: string, values: number[], onPick: (v: number) => void): void => {
      body(c, 11.5, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, CX + 14, cy + ROW_LABEL / 2 + 0.3);
      cy += ROW_LABEL + 6;
      const sx0 = CX + 14;
      const sw = CW - 28;
      const gap = 6;
      const n = labels.length;
      const cw = (sw - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const x0 = sx0 + i * (cw + gap);
        const on = i === selectedIdx;
        if (on) {
          hardRR(c, x0, cy, cw, SEG_H, 12, 2, mixHex(k.PRIMARY, 62, '#000000'));
          fillRRon(c, x0, cy, cw, SEG_H, 12, k.PRIMARY);
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 11.25, 'rgba(255,255,255,0.55)', 1.5);
          c.fillStyle = k.ON;
        } else {
          fillRRon(c, x0, cy, cw, SEG_H, 12, rgba(k.ALT, 0.96));
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 11.25, mixHex(k.MUTED, 22, k.ALT), 1.5);
          c.fillStyle = k.TEXT;
        }
        body(c, 11.5, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, labels[i], cw - 8), x0 + cw / 2, cy + SEG_H / 2 + 0.4);
        hit(api, `${idPrefix}:${values[i]}`, x0, cy, cw, SEG_H, () => onPick(values[i]));
      }
      cy += SEG_H + 10;
    };
    segRow(
      th.t('game.room.configTarget'),
      TARGET_OPTIONS.map((tp) => th.t('game.room.targetOption', { points: tp, unit: th.scoreUnit })),
      Math.max(0, TARGET_OPTIONS.indexOf(roomTarget)),
      'room:target',
      TARGET_OPTIONS,
      (tp) => {
        roomTarget = tp;
        host.requestRender();
      },
    );
    segRow(
      th.t('game.room.configTimeout'),
      TIMEOUT_OPTIONS.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) })),
      Math.max(0, TIMEOUT_OPTIONS.indexOf(roomTimeout)),
      'room:time',
      TIMEOUT_OPTIONS,
      (sec) => {
        roomTimeout = sec;
        host.requestRender();
      },
    );

    // 底部主按钮：开始游戏 / 至少再来 1 位玩家（禁用）
    const canStart = roomBots.length >= 1;
    const footH = 46;
    const btnY = Math.max(y + cfgH + 12, api.layout.usableBottom - 14 - footH);
    const footX = 18;
    const footW = DESIGN_W - 36;
    drawBtn(c, k, footX, btnY, footW, footH, canStart ? th.t('game.room.start') : th.t('game.room.needMore'), 'primary', canStart, 14.5);
    hit(api, 'room:start', footX, btnY, footW, footH, () => {
      if (roomBots.length >= 1) startRoomGame();
      else showToast(th.t('game.room.needMore'));
    });

    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /* ====================================================================== *
   * S7：云房间联机逻辑（房间页动作 / 轮询同步 / 复制分享 / 离开）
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

  /** 应用服务端下发的新房间快照（轮询 / 操作响应）；负责 房间页 ↔ 对局 ↔ 结算 的状态切换 */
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
    onlineRoom = room;
    onlineIngestChat(room);
    if (onlineSession) onlineSession.applyRoom(room);
    // 新成员/新头像按需加载（无缺失时立即返回）
    if (mode === 'online-room') ensureImages();
    if (mode === 'online-room' && (room.status === 'playing' || room.status === 'ended')) {
      enterOnlineGame();
      return;
    }
    if (mode === 'game' && onlineSession) {
      if (room.status === 'waiting') {
        // 房主点了「再来一局」→ 所有人回到房间等候页重新准备
        mode = 'online-room';
        onlineLeaveOpen = false;
        exitOpen = false;
        lastVersion = -1;
        resetAllUi();
        resetChat();
        host.requestRender();
        return;
      }
      syncView();
    }
    host.requestRender();
  }

  function enterOnlineGame(): void {
    if (!onlineSession) return;
    mode = 'game';
    lastVersion = -1;
    exitOpen = false;
    onlineLeaveOpen = false;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
  }

  /** 拉一次 sync（服务端会顺带处理离线托管 / 超时托管） */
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

  /** 2 秒轮询（预览壳调试 550ms）；房间页与对局中持续运行，直到离开房间 */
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

  /** 主动离开：通知服务端（等待页移除席位 / 对局中标记离开并交由服务端托管）后回大厅 */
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
        // 忽略：离开失败也允许回大厅
      }
    }
    host.exitToLobby();
  }

  /** 房间页 / 结算页操作（readyRoom / startRoom / addBot / removeBot / updateRoomConfig / rematch） */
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
   * S7：联机房间页（整屏）——大房号 / 复制 / 分享 / 席位与准备状态 / 目标分与每回合时间 / 准备·开始 / 离开确认
   * ====================================================================== */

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
    const room = onlineRoom || { members: [], config: {}, configOptions: {}, canStart: false, isHost: false, minPlayers: 2, maxPlayers: 4 };
    const members = onlineMembers();
    const isHost = !!room.isHost;
    const maxPlayers = Number(room.maxPlayers) || 4;
    const minPlayers = Number(room.minPlayers) || 2;
    const cfg = room.config || {};
    const opts = room.configOptions || {};
    const targetOptions: number[] = Array.isArray(opts.targetPoints) && opts.targetPoints.length ? opts.targetPoints.slice() : TARGET_OPTIONS;
    const timeoutOptions: number[] = Array.isArray(opts.turnTimeoutSeconds) && opts.turnTimeoutSeconds.length ? opts.turnTimeoutSeconds.slice() : TIMEOUT_OPTIONS;
    const target = Number(cfg.targetPoints) || 15;
    const timeout = Number(cfg.turnTimeoutSeconds) || 120;
    const selfMember = members.find((m: any) => m.isSelf) || null;
    const allReady = members.every((m: any) => m.isBot || m.isHost || m.ready);
    const canStart = members.length >= minPlayers && allReady && room.status !== 'playing';
    c.save();
    hit(api, 'online:block', vx, vy, vw, vh, noop);

    // 顶栏：返回圆钮 + 游戏名（右端避让微信胶囊，不放按钮）
    const tb = api.layout.topbar;
    const btnCx = 27;
    const btnCy = tb.y + 22;
    circle(c, btnCx, btnCy + 2, 17, rgba(k.MUTED, 0.16));
    circle(c, btnCx, btnCy, 17, k.S, mixHex(k.MUTED, 26, k.S), 2);
    drawIconOn(c, 'chevronLeft', btnCx, btnCy, 18, k.TEXT);
    hit(api, 'online:back', 6, tb.y + 2, 44, 40, () => {
      onlineLeaveOpen = true;
      host.requestRender();
    });
    api.setDisplay(16);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.remote.title'), 170), 54, tb.y + 22.4);

    const CX = 14;
    const CW = DESIGN_W - 28;
    const PAD = 14;
    const rowX = CX + 12;
    const rowW = CW - 24;
    let y = tb.y + 44 + 10;

    // 房号卡片：小标 + 大房号 + 复制/分享
    const codeH = 102;
    drawPanel(c, k, CX, y, CW, codeH, 22, 22);
    body(c, 10.5, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.remote.codeLabel'), CX + 16, y + 19);
    api.setDisplay(31);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const codeStr = String(onlineCode || room.code || '').replace(/(\d{3})(\d{3})/, '$1 $2');
    c.fillText(codeStr, CX + 16, y + 50);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    const statusLine = th.t('game.room.members', { n: members.length, max: maxPlayers }) + ' · ' + th.t(isHost ? 'game.remote.statusHost' : 'game.remote.statusGuest');
    c.fillText(ellipsize(c, statusLine, 150), CX + 16, y + 82);
    // 右端两个按钮：复制房号 / 分享给好友
    const btnW2 = 96;
    const btnX2 = CX + CW - 14 - btnW2;
    drawBtn(c, k, btnX2, y + 14, btnW2, 32, th.t('game.remote.copy'), 'ghost', true, 11);
    hit(api, 'online:copy', btnX2, y + 14, btnW2, 32, () => copyRoomCode());
    drawBtn(c, k, btnX2, y + 54, btnW2, 32, th.t('game.remote.share'), 'soft', true, 11);
    hit(api, 'online:share', btnX2, y + 54, btnW2, 32, () => shareRoomCode());
    y += codeH + 10;

    // 席位卡片：成员行（准备状态/离线/机器人可移除）+ 一个空位（房主可加机器人）+ 提示
    const ROW_H = 42;
    const ROW_GAP = 5;
    const ar = 15;
    const hasEmpty = members.length < maxPlayers;
    const emptyH = hasEmpty ? ROW_GAP + 38 : 0;
    body(c, 10.2, 700);
    const hintLines = wrapText(c, th.t(isHost ? 'game.remote.hostHint' : 'game.remote.memberHint'), rowW);
    const rowsN = members.length;
    const seatsH = PAD + 18 + 8 + rowsN * ROW_H + Math.max(0, rowsN - 1) * ROW_GAP + emptyH + 10 + hintLines.length * 14 + PAD;
    drawPanel(c, k, CX, y, CW, seatsH, 22, 22);
    const iy = y + PAD;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: members.length, max: maxPlayers }), CX + 14, iy + 9);

    const drawRowBg = (ry0: number, dashed = false): void => {
      fillRRon(c, rowX, ry0, rowW, ROW_H, 14, dashed ? rgba(k.ALT, 0.6) : rgba(k.ALT, 0.94));
      if (dashed) {
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, ROW_H - 1.5, 13.25, rgba(k.MUTED, 0.4), 1.5);
        c.restore();
      } else {
        strokeRRon(c, rowX + 0.75, ry0 + 0.75, rowW - 1.5, ROW_H - 1.5, 13.25, mixHex(k.MUTED, 16, k.ALT), 1.5);
      }
    };
    const drawAvatarCircle = (cx0: number, cy0: number, r: number, imgPath: string, name: string, soft: string, main: string): void => {
      const img = imgPath ? images[imgPath] : null;
      c.save();
      c.beginPath();
      c.arc(cx0, cy0, r, 0, Math.PI * 2);
      c.fillStyle = soft;
      c.fill();
      c.clip();
      if (!img || !drawContain(c, img, cx0 - r, cy0 - r, r * 2, r * 2)) {
        body(c, 13, 900);
        c.fillStyle = main;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(Array.from(name || '?')[0] || '?', cx0, cy0 + 0.5);
      }
      c.restore();
      circle(c, cx0, cy0, r, undefined, mixHex(k.MUTED, 18, k.S), 1.5);
    };
    const drawTag = (x0: number, yc: number, text: string, primary: boolean): number => {
      body(c, 9.6, 800);
      const tw = c.measureText(text).width;
      const w0 = tw + 12;
      fillRRon(c, x0, yc - 8.5, w0, 17, 8.5, primary ? k.PRIMARY : mixHex(k.ACCENT, 24, k.S));
      c.fillStyle = primary ? k.ON : accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x0 + w0 / 2, yc + 0.3);
      return w0;
    };

    let ry = iy + 18 + 8;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry);
      const avImgPath = m.avatar && /^[a-z]+$/.test(m.avatar) ? `images/avatars/${m.avatar}.png` : '';
      drawAvatarCircle(rowX + 8 + ar, yc, ar, avImgPath, m.nickname, accentSoft(k), accentDark(k));
      // 右侧可放移除按钮（房主 + 机器人）
      const showRemove = isHost && m.isBot;
      let rightLimit = rowX + rowW - 8;
      if (showRemove) {
        body(c, 10.2, 800);
        const rmTxt = th.t('game.room.removeBot');
        const rmW = Math.max(42, c.measureText(rmTxt).width + 18);
        const rmX = rowX + rowW - 8 - rmW;
        const rmY = ry + (ROW_H - 26) / 2;
        drawBtn(c, k, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10.2);
        hit(api, `online:removeBot:${m.pid}`, rmX, rmY, rmW, 26, () => onlineAction('removeBot', { pid: m.pid }));
        rightLimit = rmX - 6;
      }
      const nx = rowX + 8 + ar * 2 + 9;
      body(c, 12.5, 900);
      c.fillStyle = m.online === false && !m.isBot ? k.MUTED : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const tags: Array<{ text: string; primary: boolean }> = [];
      if (m.isHost) tags.push({ text: th.t('game.room.host'), primary: true });
      if (m.isSelf) tags.push({ text: th.t('game.you'), primary: false });
      if (m.isBot) tags.push({ text: th.t('game.room.bot'), primary: false });
      if (!m.isBot && !m.isHost) tags.push({ text: th.t(m.ready ? 'game.remote.readyDone' : 'game.remote.unready'), primary: !!m.ready });
      if (!m.isBot && m.online === false) tags.push({ text: th.t('game.remote.offline'), primary: false });
      // 先算标签总宽，给名字留出空间
      let tagsW = 0;
      const tagWidths: number[] = [];
      for (const tg of tags) {
        body(c, 9.6, 800);
        const tw = Math.min(64, c.measureText(tg.text).width) + 12;
        tagWidths.push(tw);
        tagsW += tw + 4;
      }
      tagsW = Math.max(0, tagsW - 4);
      const nameMax = Math.max(40, rightLimit - nx - tagsW - (tags.length ? 6 : 0));
      body(c, 12.5, 900);
      const nameShown = ellipsize(c, String(m.nickname || ''), nameMax);
      c.fillText(nameShown, nx, yc + 0.3);
      let tagX = nx + c.measureText(nameShown).width + 6;
      for (let ti = 0; ti < tags.length; ti++) {
        if (tagX + tagWidths[ti] > rightLimit) break;
        tagX += drawTag(tagX, yc, tags[ti].text, tags[ti].primary) + 4;
      }
      ry += ROW_H + ROW_GAP;
    }

    // 空位：房主可「添加机器人」；其他人只显示「空位 · 等好友加入」
    if (hasEmpty) {
      const yc = ry + 38 / 2;
      drawRowBg(ry, true);
      c.save();
      // drawRowBg 按 ROW_H 画，这里覆盖为 38 高更紧凑（重画一次虚线框）
      fillRRon(c, rowX, ry, rowW, 38, 13, rgba(k.ALT, 0.5));
      c.setLineDash([4, 3]);
      strokeRRon(c, rowX + 0.75, ry + 0.75, rowW - 1.5, 37.25, 12.25, rgba(k.MUTED, 0.4), 1.5);
      c.restore();
      body(c, 11.2, 900);
      const emptyTxt = isHost ? th.t('game.remote.addBot') : th.t('game.remote.seatEmpty');
      const emptyW = (isHost ? 17 : 0) + c.measureText(emptyTxt).width;
      const sx0 = rowX + (rowW - emptyW) / 2;
      if (isHost) drawIconOn(c, 'plus', sx0 + 5, yc, 13, accentDark(k));
      c.fillStyle = isHost ? accentDark(k) : k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(emptyTxt, sx0 + (isHost ? 17 : 0), yc + 0.3);
      if (isHost) {
        hit(api, 'online:addBot', rowX, ry, rowW, 38, () => {
          const pool = roomBotPool();
          const used = members.filter((m: any) => m.isBot).map((m: any) => m.nickname);
          const name = pool.find((n) => used.indexOf(n) < 0) || `机器人${used.length + 1}`;
          onlineAction('addBot', { name });
        });
      }
      ry += 38;
    }

    // 提示
    let hy = iy + 18 + 8 + rowsN * ROW_H + Math.max(0, rowsN - 1) * ROW_GAP + emptyH + 10;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of hintLines) {
      c.fillText(ln, rowX, hy + 7);
      hy += 14;
    }
    y += seatsH + 10;

    // 配置卡片：目标分 + 每回合时间（房主可点选 → updateRoomConfig；其他人只读）
    const CFG_PAD = 12;
    const ROW_LABEL = 18;
    const SEG_H = 32;
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 8 + ROW_LABEL + 6 + SEG_H + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;
    const segRow = (label: string, labels: string[], selectedIdx: number, idPrefix: string, values: number[], key: string, readOnly: boolean): void => {
      body(c, 11.2, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, CX + 14, cy + ROW_LABEL / 2 + 0.3);
      if (readOnly) {
        body(c, 10, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.fillText(ellipsize(c, labels[selectedIdx] || '', 120), CX + CW - 14, cy + ROW_LABEL / 2 + 0.3);
      }
      cy += ROW_LABEL + 6;
      const sx0 = CX + 14;
      const sw = CW - 28;
      const gap = 6;
      const n = labels.length;
      const cw = (sw - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const x0 = sx0 + i * (cw + gap);
        const on = i === selectedIdx;
        if (on) {
          if (!readOnly) hardRR(c, x0, cy, cw, SEG_H, 12, 2, mixHex(k.PRIMARY, 62, '#000000'));
          fillRRon(c, x0, cy, cw, SEG_H, 12, k.PRIMARY);
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 11.25, 'rgba(255,255,255,0.55)', 1.5);
          c.fillStyle = k.ON;
        } else {
          fillRRon(c, x0, cy, cw, SEG_H, 12, rgba(k.ALT, 0.96));
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 11.25, mixHex(k.MUTED, 22, k.ALT), 1.5);
          c.fillStyle = readOnly ? k.MUTED : k.TEXT;
        }
        body(c, 11.2, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, labels[i], cw - 8), x0 + cw / 2, cy + SEG_H / 2 + 0.4);
        if (!readOnly) {
          hit(api, `${idPrefix}:${values[i]}`, x0, cy, cw, SEG_H, () => onlineAction('updateRoomConfig', { config: { [key]: values[i] } }));
        }
      }
      cy += SEG_H + 8;
    };
    segRow(
      th.t('game.room.configTarget'),
      targetOptions.map((tp) => th.t('game.room.targetOption', { points: tp, unit: th.scoreUnit })),
      Math.max(0, targetOptions.indexOf(target)),
      'online:target',
      targetOptions,
      'targetPoints',
      !isHost,
    );
    segRow(
      th.t('game.room.configTimeout'),
      timeoutOptions.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) })),
      Math.max(0, timeoutOptions.indexOf(timeout)),
      'online:time',
      timeoutOptions,
      'turnTimeoutSeconds',
      !isHost,
    );

    // 底部主按钮：房主=开张营业 / 等好友准备；其他人=准备 / 取消准备
    const footH = 46;
    const btnY = Math.max(y + cfgH + 10, api.layout.usableBottom - 12 - footH);
    const footX = 18;
    const footW = DESIGN_W - 36;
    if (isHost) {
      const label = canStart ? th.t('game.room.start') : members.length < minPlayers ? th.t('game.room.needMore') : th.t('game.remote.waitReady');
      drawBtn(c, k, footX, btnY, footW, footH, label, 'primary', canStart, 14.5);
      hit(api, 'online:start', footX, btnY, footW, footH, () => {
        if (!canStart) {
          showToast(members.length < minPlayers ? th.t('game.room.needMore') : th.t('game.remote.waitReady'));
          return;
        }
        onlineAction('startRoom', {});
      });
    } else {
      const readyOn = !!(selfMember && selfMember.ready);
      const label = readyOn ? th.t('game.remote.readyCancel') : th.t('game.remote.ready');
      drawBtn(c, k, footX, btnY, footW, footH, label, readyOn ? 'ghost' : 'primary', true, 14.5);
      hit(api, 'online:ready', footX, btnY, footW, footH, () => onlineAction('readyRoom', { ready: !readyOn }));
    }

    // 离开确认弹窗
    if (onlineLeaveOpen) {
      c.fillStyle = rgba(k.TEXT, 0.45);
      c.fillRect(vx, vy, vw, vh);
      hit(api, 'online:leaveScrim', vx, vy, vw, vh, () => {
        onlineLeaveOpen = false;
        host.requestRender();
      });
      const w = 320;
      body(c, 11.5, 700);
      const bodyLines = wrapText(c, th.t('game.remote.leaveBody'), w - 44);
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
      let ty = dy + 46;
      for (const line of bodyLines) {
        c.fillText(line, dx + w / 2, ty + 8);
        ty += 17;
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
   * S6 返工：局内聊天面板（顶部抽屉，避开键盘）+ 弹幕
   * ====================================================================== */

  function drawChatPanel(c: any, th: GemsTheme, k: Tok, api: GameSlotApi): void {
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

    // 输入行放面板顶部：键盘弹起时不会被遮住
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
    if (chatKbOpen) {
      const cw0 = hasDraft ? c.measureText(chatDraft).width : 0;
      const cx0 = Math.min(inputX + inputW - 12, inputX + 14 + cw0);
      c.fillStyle = mixHex(k.PRIMARY, 70, k.S);
      c.fillRect(cx0, iy + 8, 1.6, rowH - 16);
    }
    hit(api, 'chat:input', inputX, iy, inputW, rowH, () => openChatInput());
    drawBtn(c, k, sendX, iy, sendW, rowH, sendTxt, 'primary', hasDraft, 11.5);
    hit(api, 'chat:send', sendX, iy, sendW, rowH, () => {
      if (!chatDraft.trim()) return;
      sendChat();
      host.requestRender();
    });

    // 消息列表（最新在最下面）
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

  function drawDanmaku(c: any, api: GameSlotApi, k: Tok): void {
    if (!danmaku.length) return;
    const now = Date.now();
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vw = vp.width / f.s;
    const mainRect = api.layout.main;
    const laneH = 26;
    const laneTop = mainRect.y + 12;
    const laneCount = Math.max(3, Math.floor((mainRect.h - 10) / laneH));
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
      const y = laneTop + lane * laneH;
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

  /** 超时托管横条：顶替播报条位置，显示「AI 厨师帮你烘焙中…」+「我回来了」按钮（点按钮收回控制权） */
  function drawAutoBar(c: any, th: GemsTheme, k: Tok, api: GameSlotApi): void {
    const tk = api.layout.ticker;
    const cy = tk.y + tk.h / 2;
    fillRRon(c, tk.x, tk.y, tk.w, tk.h, tk.h / 2, mixHex(k.ACCENT, 34, k.S));
    strokeRRon(c, tk.x + 0.75, tk.y + 0.75, tk.w - 1.5, tk.h - 1.5, tk.h / 2 - 0.75, mixHex(k.ACCENT, 62, k.S), 1.5);
    hit(api, 'auto:bar', tk.x, tk.y, tk.w, tk.h, noop);
    // 左侧小圆图标
    circle(c, tk.x + 18, cy, 10, mixHex(k.ACCENT, 22, k.S), mixHex(k.ACCENT, 50, k.S), 1.5);
    drawIconOn(c, 'sparkle', tk.x + 18, cy, 11, accentDark(k));
    // 右端按钮「我回来了」
    body(c, 11, 900);
    const btnTxt = th.t('game.auto.back');
    const btnW = Math.max(62, c.measureText(btnTxt).width + 26);
    const btnH = 24;
    const btnX = tk.x + tk.w - 4 - btnW;
    const btnY = cy - btnH / 2;
    // 文案（带动画省略号）
    const dots = '.'.repeat(1 + (Math.floor(Date.now() / 380) % 3));
    const label = `${th.t('game.auto.playing')}${dots}`;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, label, Math.max(40, btnX - 6 - (tk.x + 32))), tk.x + 32, cy + 0.3);
    drawBtn(c, k, btnX, btnY, btnW, btnH, btnTxt, 'primary', true, 11);
    hit(api, 'auto:back', btnX, btnY, btnW, btnH, () => resumeControl());
  }

  /* ====================================================================== *
   * renderOverlay：常驻热区 + 确认条 + 弹层 + Toast + 结算页
   * ====================================================================== */

  function renderOverlay(api: GameSlotApi): void {
    syncView();
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const v = session.view;
    const vp = host.getViewport();
    const f = api.layout.frame;
    lastFrame = { s: f.s, ox: f.ox, oy: f.oy };
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;

    c.save();
    if (session.ended) {
      drawResult(c, th, k, api, v, vx, vy, vw, vh);
      c.restore();
      return;
    }

    const me = v.players.find((p) => p.id === session.selfId) || null;
    const myTurn = session.isSelfTurn();
    const myMainNow = myTurn && v.phase === 'MAIN_ACTION';
    const showDiscardNow = myTurn && v.phase === 'DISCARD_RESOURCES' && !!me && (v.mustDiscard > 0 || totalRes(me.resources) > HAND_LIMIT);
    const showPatronNow = myTurn && v.phase === 'CHOOSE_PATRON' && (v.eligiblePatronIds || []).length > 0;
    const autoBarNow = autoPilot;
    const anyModal = autoBarNow || showDiscardNow || showPatronNow || !!sheet || blindTier !== null || logOpen || exitOpen || chatOpen || !!detail;

    if (!anyModal) {
      // 浮动确认条（选食材时顶替播报条）或 播报条点开对局记录
      const info = selInfo(v);
      if (myMainNow && info.total > 0) {
        drawConfirmBar(c, th, k, api, v, info);
      } else {
        const tk = api.layout.ticker;
        hit(api, 'ticker', tk.x, tk.y, tk.w, tk.h, () => {
          logOpen = true;
          logScroll = 0;
          logDrag = null;
          host.requestRender();
        });
        // 聊天入口（shell 绘制并登记了热区；这里按同一几何补一份带语义 id 的热区，便于自动验收点击）
        if (session.ended === false) {
          api.setBody(10.5, 900);
          const cr = shellTickerButtonRect(c, gtheme.t('game.chat.entry'), api.layout);
          hit(api, 'chat:open', cr.x - 2, cr.y - 3, cr.w + 4, cr.h + 6, () => toggleChat());
        }
      }
      // 对手条：点开对手详情
      const ps = api.layout.players;
      const opps = v.players.filter((p) => p.id !== session.selfId);
      if (ps.h > 0 && opps.length) {
        const n = opps.length;
        const gap = 6;
        const cardW = (DESIGN_W - 20 - (n - 1) * gap) / n;
        for (let i = 0; i < n; i++) {
          const p = opps[i];
          hit(api, `opp:${p.id}`, 10 + i * (cardW + gap), ps.y, cardW, ps.h, () => {
            detail = { type: 'opponent', id: p.id };
            host.requestRender();
          });
        }
      }
    }

    // 弹层：同一时刻只有一个
    let autoBarShown = false;
    if (showDiscardNow && me) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawDiscardDialog(c, th, k, api, v, me);
    } else if (showPatronNow) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawPatronDialog(c, th, k, api, v, v.eligiblePatronIds || []);
    } else if (sheet && me) {
      const info = sheetCard(v);
      if (!info) {
        sheet = null;
      } else {
        drawScrim(c, k, vx, vy, vw, vh);
        hit(api, 'scrim', vx, vy, vw, vh, () => {
          sheet = null;
          host.requestRender();
        });
        const afford = sheet.source === 'reserved' ? v.hints.reserved[info.card.id] : v.hints.board[info.card.id];
        const wild = me.resources.wild ?? 0;
        const canBuy = myMainNow && !!afford && afford.status !== 'no';
        const reserveAction: GemsAction | null = info.loc ? { type: 'RESERVE_BOARD', tier: info.loc.tier, index: info.loc.index } : null;
        const canReserve = myMainNow && !!reserveAction && v.hints.canReserve && session.canDo(reserveAction);
        drawCardSheet(c, th, k, api, {
          v,
          me,
          card: info.card,
          source: sheet.source,
          fromDeck: info.fromDeck,
          afford,
          canBuy,
          canReserve,
        });
        void wild;
      }
    } else if (blindTier && me) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        blindTier = null;
        host.requestRender();
      });
      drawBlindDialog(c, th, k, api, blindTier, v, me);
    } else if (logOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        logOpen = false;
        logDrag = null;
        host.requestRender();
      });
      drawLogSheet(c, th, k, api);
    } else if (exitOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        exitOpen = false;
        host.requestRender();
      });
      drawExitDialog(c, th, k, api);
    } else if (autoBarNow) {
      drawAutoBar(c, th, k, api);
      autoBarShown = true;
    } else if (chatOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => closeChatPanel());
      drawChatPanel(c, th, k, api);
    } else if (detail && me) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        detail = null;
        host.requestRender();
      });
      if (detail.type === 'opponent') {
        const p = v.players.find((x) => x.id === detail!.id);
        if (p) drawOpponentDialog(c, th, k, api, p);
        else detail = null;
      } else {
        drawPatronDetail(c, th, k, api, detail.id, v, me);
      }
    }

    // 弹幕：飘在所有弹层之上（纯视觉，不登记热区，不挡操作）；聊天面板打开时收起弹幕（消息已在面板内展示，避免遮挡输入行）
    if (!chatOpen) drawDanmaku(c, api, k);
    if (toast) drawToast(c, k, toast.msg, api.layout, autoBarShown ? api.layout.ticker.y - 6 : undefined);
    c.restore();
  }

  /* ====================================================================== *
   * 调试快照（仅预览壳注入 __BGH_TEST__ 时启用；供自动验收脚本做语义点击与状态断言）
   * ====================================================================== */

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
    if (!hasView) {
      // 房间等候页（尚未拿到自己的 playerView）
      return {
        themeId: gtheme.themeId,
        mode,
        online: onlineDebug(),
        ended: false,
        myTurn: false,
        stateVersion: session.stateVersion,
        ui: { toast: toast ? toast.msg : null, selected: { ...selected }, sheet, logOpen, exitOpen, detail },
        hits: debugHits.slice(),
      };
    }
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId) || null;
    return {
      themeId: gtheme.themeId,
      mode,
      online: onlineDebug(),
      room: {
        bots: roomBots.slice(),
        players: roomBots.length + 1,
        maxPlayers: 4,
        targetPoints: roomTarget,
        turnTimeoutSeconds: roomTimeout,
        canStart: roomBots.length >= 1,
        targetOptions: TARGET_OPTIONS.slice(),
        timeoutOptions: TIMEOUT_OPTIONS.slice(),
      },
      round: v.round,
      phase: v.phase,
      config: { ...v.config },
      ended: session.ended,
      stateVersion: session.stateVersion,
      myTurn: session.isSelfTurn(),
      isBotTurn: session.isBotTurn(),
      currentSeat: v.currentSeat,
      finalRoundTriggered: v.finalRoundTriggered,
      seed: session.seed,
      startedAt: session.startedAt,
      players: session.players.map((p) => ({ ...p })),
      me,
      bank: v.bank,
      deckCounts: v.deckCounts,
      boardCards: v.boardCards,
      patrons: v.patrons,
      hints: v.hints,
      mustDiscard: v.mustDiscard,
      eligiblePatronIds: v.eligiblePatronIds,
      rankings: session.rankings,
      events: session.events.map((e) => ({ seq: e.seq, event: e.event })),
      ui: {
        selected: { ...selected },
        sheet,
        blindTier,
        logOpen,
        exitOpen,
        detail,
        patronChoice,
        discardSel: { ...discardSel },
        toast: toast ? toast.msg : null,
        logScroll,
        logMaxScroll,
      },
      chat: {
        open: chatOpen,
        kbOpen: chatKbOpen,
        draft: chatDraft,
        messages: chatLog.map((m) => ({ id: m.id, pid: m.pid, name: m.name, text: m.text, self: m.self })),
        danmaku: danmaku.map((d) => ({ id: d.id, name: d.name, text: d.text, self: d.self, lane: d.lane })),
        botChatCount,
      },
      layoutDebug: { bonusOverflow: debugBonusOverflow, bonusChips: debugBonusChips.slice() },
      timer: {
        totalSeconds: session.config.turnTimeoutSeconds || 0,
        secondsLeft: selfSecondsLeft(),
        active: myTurnActive,
        autoPilot,
        deadline: turnDeadline,
      },
      hits: debugHits.slice(),
    };
  }

  const renderer: GameRendererInstance = {
    ready() {
      return readyPromise;
    },
    getShellModel() {
      return buildModel();
    },
    isFullScreen() {
      return mode === 'room' || mode === 'online-room';
    },
    renderScreen(api: GameSlotApi) {
      if (mode === 'online-room') renderOnlineRoom(api);
      else renderRoom(api);
    },
    renderMain(rect: GameRect, api: GameSlotApi) {
      renderMain(rect, api);
    },
    renderBottom(rect: GameRect, api: GameSlotApi) {
      renderBottom(rect, api);
    },
    renderOverlay(api: GameSlotApi) {
      renderOverlay(api);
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
      gtheme = new GemsTheme(themeId);
      gtheme.images = images;
      logCache = null;
      if (mode === 'room') roomBots = roomBotPool();
      readyPromise = ensureImages();
      host.requestRender();
    },
    onPointerDown(lx: number, ly: number) {
      onPointerDown(lx, ly);
    },
    onPointerMove(lx: number, ly: number) {
      onPointerMove(lx, ly);
    },
    onPointerUp() {
      onPointerUp();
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
    },
  };

  // 首次进入：预加载当前主题的分包图片；准备页阶段不启动 AI 托管（点「开始游戏」后才 kickAi）
  gtheme.images = images;
  readyPromise = ensureImages();
  if (DEBUG) {
    (bghScope as any).__bghGemsDebug = {
      snapshot: debugSnapshot,
      /** 仅预览壳 / 单测验收用：给本机玩家凑齐 5 种常备（验证资产区 5 个 chip 全部可见） */
      grantAllBonuses(): boolean {
        if (mode !== 'game' || onlineSession) return false;
        const st: any = (session as any).state;
        const p = st && Array.isArray(st.players) ? st.players.find((x: any) => x.id === session.selfId) : null;
        if (!p) return false;
        const need: BonusResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'];
        const have = new Set((p.purchasedCards || []).map((c: any) => (c && c.bonus) || ''));
        for (const b of need) {
          if (have.has(b)) continue;
          // 常备由已购卡牌派生（computeBonuses 按 bonus 累加）→ 补一张占位卡
          const card = { id: `__debug_bonus_${b}`, gameId: 'gems_core', tier: 'tier_1', bonus: b, points: 0, cost: {} };
          p.purchasedCards = (p.purchasedCards || []).concat(card);
        }
        (session as any).stateVersion += 1;
        syncView();
        host.requestRender();
        return true;
      },
      /** 仅预览壳 / 单测验收用：把本回合剩余时间缩短为 seconds 秒，让真实倒计时走到 0 触发超时托管 */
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
  // S7：联机启动上下文 → 建立联机会话并开始轮询（房间页 / 直接进入对局 / 恢复结算页）
  if (launchCtx.mode === 'online' && onlineCall && onlineRoom) {
    onlineSession = new OnlineGemsSession({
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
