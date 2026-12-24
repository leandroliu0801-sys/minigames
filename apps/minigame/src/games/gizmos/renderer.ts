/**
 * S8 · gizmos 单机 / 联机对局渲染器（分包内，真实交互 + 结算）
 *
 *   renderMain   ：3 层展示区（3 级 2 张 / 2 级 3 张 / 1 级 4 张；左侧层名，右侧牌堆可点研究）
 *                  卡牌显示费用 / 分数 / 名称 / 类型 / 触发与效果；可建造的卡描绿边；点开卡牌详情抽屉
 *   renderBottom ：爆珠池（6 颗可点挑选）+ 我的能力条（分数 / 爆珠上限 / 研究 / 档案 / 触发数）
 *                  + 动作条（档案夹 / 已建造 / 研究 / 跳过）
 *   renderOverlay：阶段弹层（研究三选一 / 多选色 / 额外存档 / 额外研究 / 研究区处理）/ 卡牌详情抽屉（支付方案）
 *                  + 档案夹与已建造列表 + 对手详情 + 对局记录 / 离开确认 / 超时托管横条 / 聊天面板与弹幕 / Toast / 结算页
 *   壳模型      ：顶栏轮次与行动者、状态胶囊（含倒计时）、终局倒计时横幅、对手条、播报条（按主题 logTemplates 渲染）
 *
 * 对局状态由 session.ts（本地 gizmos-core）或 online.ts（云函数权威）推进，渲染器不关心差异。
 * 所有玩家可见文案来自当前主题词表（GIZMOS_THEME_DATA），不写死玩法文案；设计坐标 390×844。
 */
import { gizmosCorePlugin, type Card, type CardLevel, type GemColor, type GizmosAction, type GizmosPlayerView, type GizmosViewPlayer, type PayOption } from '@boardgame/gizmos-core';
import { drawIconOn } from '../../platform/icons.ts';
import { drawCoverOn, fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from '../../platform/style.ts';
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
import { GEM_COLOR_ORDER, GizmosTheme, type RawLogPart } from './theme.ts';
import { createGizmosSession, type GizmosSessionLike } from './session.ts';
import { OnlineGizmosSession, ROOM_ERROR_KEYS, isEngineErrorCode } from './online.ts';

const LEVELS: CardLevel[] = [1, 2, 3];
const ROW_ORDER: CardLevel[] = [3, 2, 1];
const DESIGN_W = 390;
const DESIGN_H = 844;
const FONT = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';

/** 底部面板：爆珠池 48 + 间距 6 + 我的发明 78 + 间距 6 + 动作条 44 = 182 */
const POOL_H = 48;
const INV_H = 78;
const ACTIONS_H = 44;
const BOTTOM_H = POOL_H + 6 + INV_H + 6 + ACTIONS_H;
/** 「我的发明」分类顺序（与卡牌类型一致：升级 / 转化 / 存档 / 挑选 / 建造 / 研究） */
const INV_TYPES = ['upgrade', 'converter', 'file', 'pick', 'build', 'research'];

const CHAT_MAX = 40;
const CHAT_LOG_MAX = 40;
const CHAT_DANMAKU_LIFE = 5200;

const bghScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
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

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

type ViewPlayer = GizmosViewPlayer;
type DebugHit = { id: string; x: number; y: number; w: number; h: number };
type Frame = { s: number; ox: number; oy: number };
type RichPart = { kind: 'text'; text: string } | { kind: 'icon'; img: any | null; color: string };

function playerById(v: GizmosPlayerView, id: string | null | undefined): ViewPlayer | null {
  if (!v || !Array.isArray(v.players)) return null;
  return v.players.find((p) => p.id === id) || null;
}

function visibleCard(c: any): c is Card {
  return !!c && typeof c === 'object' && typeof (c as any).id === 'string' && !(c as any).hidden;
}

function payDesc(th: GizmosTheme, opt: PayOption, useShort: boolean): string {
  const parts: string[] = [];
  for (const col of GEM_COLOR_ORDER) {
    const n = opt.spend[col] || 0;
    if (!n) continue;
    parts.push(`${useShort ? th.resShort(col) : th.resLabel(col)}×${n}`);
  }
  let s = parts.join(' ') || '—';
  if (opt.converters && opt.converters.length) {
    s += ` + ${opt.converters.map((id) => th.cardName(id)).join('、')}`;
  }
  return s;
}

/**
 * 通用费用（任意组合爆珠）的展示配色：与四色爆珠区分开的中性紫灰
 * （卡牌 cost.color 为 'any' 时使用；四色仍走主题 resColors）
 */
const ANY_COST_PAL = { main: '#C9B8F0', soft: '#F1ECFF', deep: '#6E5BA8' };

function cardPal(th: GizmosTheme, color: string): { main: string; soft: string; deep: string } {
  return color === 'any' ? ANY_COST_PAL : th.resColor(color);
}

/** 一枚小爆珠：优先主题爆珠图，无图时回退彩色圆点 */
function drawGemBadge(c: any, th: GizmosTheme, color: string, cx: number, cy: number, size: number): void {
  const pal = cardPal(th, color);
  const img = color === 'any' ? null : th.images?.[th.resIcon(color)];
  if (img) {
    drawContain(c, img, cx - size / 2, cy - size / 2, size, size);
    return;
  }
  circle(c, cx, cy, size * 0.38, pal.main, pal.deep, Math.max(0.8, size * 0.1));
}

/** 通用费用标识：2×2 四色小爆珠（size 为整体方框边长） */
function drawAnyGemCluster(c: any, th: GizmosTheme, cx: number, cy: number, size: number): void {
  const cols: GemColor[] = ['red', 'yellow', 'blue', 'black'];
  const d = size * 0.5;
  const off = size * 0.25;
  const pos = [
    [-off, -off],
    [off, -off],
    [-off, off],
    [off, off],
  ];
  for (let i = 0; i < 4; i++) drawGemBadge(c, th, cols[i], cx + pos[i][0], cy + pos[i][1], d);
}

/** 卡牌费用文案（兼容通用费用 'any' 与免费） */
function cardCostText(th: GizmosTheme, card: Card): string {
  if (card.cost.amount <= 0) return th.t('game.card.costFree');
  if (card.cost.color === 'any') return th.t('game.card.costAny', { n: card.cost.amount });
  return th.t('game.card.cost', { n: card.cost.amount, color: th.resLabel(card.cost.color) });
}

/* ========================================================================== *
 * S8 返工 · 素材填充：新卡面 / 爆珠糖 / 存档图的绘制辅助
 * ========================================================================== */

/** 等级配色（与已通过的卡面插画一致的粉彩框色：起始=蜜桃、1 级=薄荷、2 级=奶油黄、3 级=樱花粉） */
const GIZMOS_TIER_PALETTE: Record<string, { main: string; soft: string; deep: string }> = {
  start: { main: '#F3CDB0', soft: '#FFF0E2', deep: '#C2855C' },
  '1': { main: '#BFE3B0', soft: '#EAF6E2', deep: '#6FA765' },
  '2': { main: '#F2D7A0', soft: '#FFF3D8', deep: '#B98A3E' },
  '3': { main: '#F5B7CB', soft: '#FFE6EE', deep: '#D0688E' },
};
const GIZMOS_TYPE_ICON: Record<string, string> = {
  pick: 'sparkle',
  build: 'paw',
  file: 'layers',
  research: 'edit',
  upgrade: 'star',
  converter: 'refresh',
};

function gizmoCardBaseId(id: string): string {
  return id.indexOf('start') === 0 ? 'start' : id;
}

function gizmoCardName(th: GizmosTheme, card: { id: string }): string {
  const n = th.cardName(card.id);
  if (n === card.id) {
    const b = gizmoCardBaseId(card.id);
    if (b !== card.id) return th.cardName(b);
  }
  return n;
}

function gizmoPalette(card: { id: string; level: number }): { main: string; soft: string; deep: string } {
  if (gizmoCardBaseId(card.id) === 'start') return GIZMOS_TIER_PALETTE.start;
  return GIZMOS_TIER_PALETTE[String(card.level)] || GIZMOS_TIER_PALETTE['1'];
}

function gizmoStarPath(c: any, cx: number, cy: number, R: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

/**
 * 没有专属插画的发明卡：程序化画一张同款「奶油卡面底板」
 * （粉彩等级框 + 上 55% 插画窗（类型徽章 + 本卡费用糖 + 闪星/爱心）+ 丝带 + 下半留白面板 + 左上费用圆徽 + 右上星徽），
 * 布局比例与已通过的 6 张卡面插画对齐，文字由 drawArtCardFace 统一叠字。
 */
function drawGizmoPlate(
  c: any,
  th: GizmosTheme,
  k: Tok,
  card: { id: string; level: number; type: string; cost: { color: string } },
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const pal = gizmoPalette(card);
  // 外框 + 内白线
  fillRRon(c, x, y, w, h, r, '#FFF9F0');
  strokeRRon(c, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(2, r - 0.5), pal.main, Math.max(1.6, w * 0.055));
  strokeRRon(c, x + w * 0.035, y + w * 0.035, w - w * 0.07, h - w * 0.07, Math.max(2, r * 0.6), 'rgba(255,255,255,0.78)', Math.max(0.8, w * 0.012));
  // 插画窗
  const iw = w * 0.84;
  const ix = x + (w - iw) / 2;
  const iy = y + h * 0.05;
  const ih = h * 0.535;
  const ir = Math.max(3, r * 0.55);
  fillRRon(c, ix, iy, iw, ih, ir, pal.soft);
  strokeRRon(c, ix + 0.4, iy + 0.4, iw - 0.8, ih - 0.8, ir - 0.4, mixHex(pal.main, 60, '#FFFFFF'), Math.max(0.8, w * 0.014));
  // 中央类型徽章
  const mcx = ix + iw / 2;
  const mcy = iy + ih * 0.47;
  const mr = Math.min(iw, ih) * 0.3;
  circle(c, mcx, mcy, mr, 'rgba(255,255,255,0.74)', mixHex(pal.main, 50, '#FFFFFF'), Math.max(1, w * 0.02));
  drawIconOn(c, GIZMOS_TYPE_ICON[card.type] || 'sparkle', mcx, mcy, mr * 1.15, pal.deep, false);
  // 装饰：本卡费用色的爆珠糖 ×2 + 闪星 + 爱心（通用费用用四色小爆珠簇）
  const gs = Math.max(9, w * 0.23);
  if (card.cost.color === 'any') {
    drawAnyGemCluster(c, th, ix + iw * 0.05 + gs / 2, iy + ih * 0.6 + gs / 2, gs);
    drawAnyGemCluster(c, th, ix + iw * 0.76 + gs * 0.39, iy + ih * 0.08 + gs * 0.39, gs * 0.78);
  } else {
    const gem = th.images?.[th.resIcon(card.cost.color)];
    if (gem) {
      drawContain(c, gem, ix + iw * 0.05, iy + ih * 0.6, gs, gs);
      drawContain(c, gem, ix + iw * 0.76, iy + ih * 0.08, gs * 0.78, gs * 0.78);
    }
  }
  drawIconOn(c, 'star', ix + iw * 0.86, iy + ih * 0.8, Math.max(5, w * 0.1), pal.deep);
  drawIconOn(c, 'heart', ix + iw * 0.15, iy + ih * 0.17, Math.max(5, w * 0.1), mixHex(pal.deep, 55, '#FFFFFF'));
  // 左上费用圆徽 + 右上星徽（数字由 drawArtCardFace 叠）
  const br = w * 0.068;
  circle(c, x + w * 0.13, y + h * 0.118, br, pal.soft, pal.main, Math.max(1.4, w * 0.024));
  circle(c, x + w * 0.13, y + h * 0.118, br * 0.72, '#FFFDF9');
  gizmoStarPath(c, x + w * 0.865, y + h * 0.1, w * 0.082, w * 0.042);
  c.fillStyle = pal.soft;
  c.fill();
  c.strokeStyle = pal.main;
  c.lineWidth = Math.max(1.2, w * 0.02);
  c.stroke();
  // 丝带分隔
  const rbY = y + h * 0.598;
  const rbH = h * 0.064;
  fillRRon(c, x + w * 0.12, rbY, w * 0.76, rbH, rbH / 2, pal.main);
  fillRRon(c, x + w * 0.16, rbY + rbH * 0.28, w * 0.68, rbH * 0.44, rbH * 0.22, 'rgba(255,255,255,0.36)');
  circle(c, x + w * 0.5, rbY + rbH / 2, rbH * 0.42, mixHex(pal.main, 70, '#FFFFFF'));
  // 留白文字面板（虚线糖霜边）
  const pnX = x + w * 0.095;
  const pnY = y + h * 0.693;
  const pnW = w * 0.81;
  const pnH = h * 0.222;
  fillRRon(c, pnX, pnY, pnW, pnH, Math.max(3, r * 0.55), '#FFFDF9');
  c.save();
  c.setLineDash([Math.max(1.2, w * 0.02), Math.max(1.2, w * 0.02)]);
  strokeRRon(c, pnX + 0.5, pnY + 0.5, pnW - 1, pnH - 1, Math.max(3, r * 0.55), mixHex(pal.main, 70, '#FFFFFF'), Math.max(0.8, w * 0.014));
  c.restore();
  void k;
}

/* ========================================================================== *
 * 渲染器工厂
 * ========================================================================== */

export function createGizmosRenderer(host: GameMountHost): GameRendererInstance {
  const images: Record<string, any> = {};
  let gtheme = new GizmosTheme(host.getThemeId());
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
    return names.length ? names : ['机器人 1', '机器人 2', '机器人 3'];
  };
  const META_OPTS = (((gizmosCorePlugin as any).meta || {}).configOptions || {}) as {
    turnTimeoutSeconds?: number[];
    difficulty?: string[];
  };
  const TIMEOUT_OPTIONS: number[] = Array.isArray(META_OPTS.turnTimeoutSeconds) && META_OPTS.turnTimeoutSeconds.length ? META_OPTS.turnTimeoutSeconds.slice() : [60, 120, 180, 300];
  const DIFF_OPTIONS: string[] = Array.isArray(META_OPTS.difficulty) && META_OPTS.difficulty.length ? META_OPTS.difficulty.slice() : ['easy', 'normal', 'hard'];
  let roomBots: string[] = roomBotPool();
  let roomTimeout = 120;
  let roomDifficulty = 'normal';
  let session: GizmosSessionLike = createGizmosSession({ selfName, botNames: roomBots.slice(), playerCount: roomBots.length + 1 });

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
  let onlineSession: OnlineGizmosSession | null = null;
  let onlinePollTimer: any = 0;
  let onlineSyncing = false;
  let onlineBusy = false;
  let onlineLeaveOpen = false;
  let onlineNetWarned = false;
  let onlineExpireSyncAt = 0;

  /* ---------- 交互状态 ---------- */
  type SheetState = { cardId: string; source: 'display' | 'filed' | 'research' | 'built' | 'opponent'; ownerId?: string };
  let sheet: SheetState | null = null;
  let logOpen = false;
  let logScroll = 0;
  let logMaxScroll = 0;
  let logDrag: { y: number; scroll: number } | null = null;
  let exitOpen = false;
  let researchPickOpen = false;
  let listOpen: 'filed' | 'built' | string | null = null;
  let listPage = 0;
  let detailOpp: string | null = null;
  let oppPage = 0;
  let onlineChatSeen = -1;
  let toast: { msg: string; until: number } | null = null;
  let toastTimer: any = 0;
  let aiTimer: any = 0;
  let aiRetries = 0;
  let lastVersion = -1;
  let lastFrame: Frame = { s: 1, ox: 0, oy: 0 };
  let debugHits: DebugHit[] = [];
  let logCache: { version: number; themeId: string; maxW: number; rows: Array<{ seq: number; lines: RichPart[][] }>; totalH: number } | null = null;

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
  const AUTO_BLOCK_PREFIXES = ['gem:', 'card:', 'deck:', 'sheet:build', 'sheet:file', 'sheet:resolve', 'pass', 'act:', 'color:', 'extra:', 'extraPick:', 'freeBuild:', 'research:', 'list:open'];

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
    sheet = null;
    logOpen = false;
    logDrag = null;
    exitOpen = false;
    researchPickOpen = false;
    listOpen = null;
    listPage = 0;
    detailOpp = null;
    oppPage = 0;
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

  /* ---------- 开局准备页 ---------- */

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
        const r = host.shareInvite({ title, query: `game=gizmos_core&theme=${gtheme.themeId}` });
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
    session = createGizmosSession({
      selfName,
      botNames: roomBots.slice(),
      playerCount: roomBots.length + 1,
      config: { turnTimeoutSeconds: roomTimeout, difficulty: roomDifficulty as any },
    });
    mode = 'game';
    lastVersion = -1;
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

  function resetTransient(): void {
    sheet = null;
    researchPickOpen = false;
    listOpen = null;
    detailOpp = null;
    logDrag = null;
  }

  function syncView(): void {
    ensureTurnClock();
    if (session.stateVersion === lastVersion) return;
    lastVersion = session.stateVersion;
    resetTransient();
    logCache = null;
  }

  function resetAllUi(): void {
    resetTransient();
    logOpen = false;
    logScroll = 0;
    logMaxScroll = 0;
    listPage = 0;
    oppPage = 0;
    exitOpen = false;
    autoPilot = false;
    myTurnActive = false;
    turnDeadline = 0;
    lastClockSec = -1;
    clearToastTimer();
    toast = null;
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

  function myMain(): boolean {
    return session.isSelfTurn() && session.view.phase === 'action';
  }

  function afterChange(): void {
    syncView();
    kickAi();
    host.requestRender();
  }

  function act(action: GizmosAction): boolean {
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
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  /* ---------- 指针（对局记录拖动滚动） ---------- */

  function toDesign(lx: number, ly: number): { x: number; y: number } {
    const f = lastFrame;
    return { x: lx / f.s - f.ox / f.s, y: ly / f.s - f.oy / f.s };
  }

  function onPointerDown(lx: number, ly: number): void {
    if (!logOpen) return;
    const p = toDesign(lx, ly);
    logDrag = { y: p.y, scroll: logScroll };
  }

  function onPointerMove(lx: number, ly: number): void {
    if (!logDrag || !logOpen) return;
    const p = toDesign(lx, ly);
    logScroll = Math.max(0, Math.min(logMaxScroll, logDrag.scroll + (p.y - logDrag.y) * 1.2));
    host.requestRender();
  }

  function onPointerUp(): void {
    logDrag = null;
  }

  const noop = (): void => {};

  function hit(api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void): void {
    api.addHitDesign(x, y, w, h, () => {
      if (autoPilot && AUTO_BLOCK_PREFIXES.some((p) => id.indexOf(p) === 0)) {
        showToast(gtheme.t('game.auto.blocked'));
        return;
      }
      action();
    });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /* ---------- 壳模型 ---------- */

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
    if (!v || !Array.isArray(v.players)) return buildRoomShellModel();
    const cur = playerById(v, v.currentId);
    const myTurn = session.isSelfTurn();
    const roundText = gtheme.t('game.round', { round: v.turn });
    const turnText = gtheme.t('game.turnOther', { player: myTurn ? gtheme.t('game.you') : cur ? cur.name : '' });
    let pill: GameShellModel['pill'] = null;
    if (!session.ended && v.phase !== 'ended') {
      if (autoPilot) {
        pill = { text: gtheme.t('game.auto.pill'), tone: 'thinking' };
      } else if (myTurn) {
        if (v.phase === 'research') pill = { text: gtheme.t('game.turnResearch'), tone: 'prompt' };
        else if (v.phase === 'extra-file') pill = { text: gtheme.t('game.turnExtraFile'), tone: 'prompt' };
        else if (v.phase === 'extra-research') pill = { text: gtheme.t('game.turnExtraResearch'), tone: 'prompt' };
        else if (v.phase === 'extra-pick') pill = { text: gtheme.t('game.turnExtraPick'), tone: 'prompt' };
        else if (v.phase === 'free-build') pill = { text: gtheme.t('game.turnFreeBuild'), tone: 'prompt' };
        else if (v.phase === 'choose-color') pill = { text: gtheme.t('game.turnChooseColor', { count: v.pendingColors }), tone: 'prompt' };
        else pill = { text: gtheme.t('game.turnMe'), tone: 'prompt' };
        const sec = selfSecondsLeft();
        pill.timer = formatClock(sec);
        if (sec <= 10) {
          pill.tone = 'urgent';
          pill.timerUrgent = true;
        }
      } else if (onlineSession) {
        const curMember = ((onlineRoom && onlineRoom.members) || []).find((m: any) => m.pid === (cur && cur.id));
        const curOffline = !!curMember && !curMember.isBot && curMember.online === false;
        pill = { text: gtheme.t(curOffline ? 'game.remote.turnOffline' : 'game.remote.turnWait', { player: cur ? cur.name : '' }), tone: 'thinking' };
        const waitSec = Math.max(0, Math.ceil((onlineSession.turnDeadlineLocal() - Date.now()) / 1000));
        if (onlineSession.turnDeadlineLocal() > 0) pill.timer = formatClock(waitSec);
      } else {
        pill = { text: gtheme.t('game.turnTimer'), tone: 'thinking' };
      }
    }
    let banner: string | null = null;
    if (!session.ended && v.phase !== 'ended' && v.endBy) {
      banner = gtheme.t('game.finalBanner', { player: session.playerName(v.endBy), n: v.remainingTurns });
    }
    const players = v.players
      .filter((p) => p.id !== v.viewerId)
      .map((p) => ({
        id: p.id,
        nickname: p.name,
        points: p.points,
        resTotal: p.gemTotal,
        // 对手各色爆珠（红/黄/蓝/黑）：玩家条右侧 2×2 小图标 + 数量
        resParts: GEM_COLOR_ORDER.map((col) => ({
          img: images[gtheme.resIcon(col)] || null,
          color: gtheme.resColor(col).deep,
          count: (p.gems && p.gems[col]) || 0,
        })),
      }));

    const ctxLog = { playerName: (pid: string) => session.playerName(pid) };
    const evs = session.events;
    const lastEv = evs.length ? evs[evs.length - 1] : null;
    let parts: ShellTickerPart[] = [];
    if (lastEv) {
      const raw = gtheme.formatEvent(lastEv as any, ctxLog);
      parts = raw.map((p) =>
        p.kind === 'text'
          ? { kind: 'text' as const, text: p.text }
          : { kind: 'icon' as const, img: images[gtheme.resChip(p.color)] || images[gtheme.resIcon(p.color)] || null, color: gtheme.resColor(p.color).main },
      );
    }
    const res1 = gtheme.resIcon('red');
    const myTurnNow = !session.ended && v.phase !== 'ended';
    return {
      roundText,
      turnText,
      pill,
      banner,
      players,
      ticker: { tag: gtheme.t('game.log.title'), parts, fallback: gtheme.t('game.ruleHint') },
      tickerButton: v.phase !== 'ended' && !autoPilot ? { icon: 'chat', label: gtheme.t('game.chat.entry'), onClick: () => toggleChat() } : null,
      bottomHeight: BOTTOM_H,
      resIconImg: images[res1] || null,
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
   * 主区域：3 层展示区
   * ====================================================================== */

  /** 卡面小缩略图（研究列表 / 档案夹 / 对手弹层用）：有插画用插画，没有就画程序化底板 */
  function drawCardThumb(c: any, th: GizmosTheme, k: Tok, card: Card, x: number, y: number, w: number, h: number, r: number): void {
    const artPath = th.cardArt(gizmoCardBaseId(card.id));
    const img = artPath ? th.images?.[artPath] : null;
    fillRRon(c, x, y + Math.max(1.2, h * 0.045), w, h, r, rgba(k.MUTED, 0.22));
    if (img) clipRR(c, x, y, w, h, r, () => drawCoverOn(c, img, x, y, w, h));
    else drawGizmoPlate(c, th, k, card, x, y, w, h, r);
    strokeRRon(c, x + 0.5, y + 0.5, w - 1, h - 1, r, rgba(k.MUTED, 0.22), 1);
  }

  /**
   * 素材版卡面（喵喵主题：4:5 卡面插画 / 程序化底板 + 叠字）
   * 叠字区域对齐插画：左上费用贴纸（爆珠 + 数量）、右上星徽=分数、下半留白面板=卡名 / 类型·触发 / 效果。
   * 卡面全程不透明（不再按「是否可建造」整体降透明度），仅用绿边标记可建造。
   */
  function drawArtCardFace(
    c: any,
    th: GizmosTheme,
    k: Tok,
    card: Card,
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { compact?: boolean; highlight?: boolean; affordable?: boolean } = {},
  ): void {
    const r = Math.max(6, w * 0.09);
    const artPath = th.cardArt(gizmoCardBaseId(card.id));
    const img = artPath ? th.images?.[artPath] : null;
    c.save();
    // 贴纸底影
    fillRRon(c, x, y + Math.max(1.4, h * 0.018), w, h, r, rgba(k.TEXT, 0.16));
    if (img) clipRR(c, x, y, w, h, r, () => drawCoverOn(c, img, x, y, w, h));
    else clipRR(c, x, y, w, h, r, () => drawGizmoPlate(c, th, k, card, x, y, w, h, r));
    // 可建造：绿边高亮
    if (opts.affordable || opts.highlight) strokeRRon(c, x - 0.8, y - 0.8, w + 1.6, h + 1.6, r + 0.8, rgba(k.SUCCESS, 0.95), 2.2);
    // 费用贴纸（左上）：所需爆珠颜色图标 + 数量，盖住底板/插画上的小圆徽
    if (card.cost.amount > 0) {
      const isAny = card.cost.color === 'any';
      const pal = cardPal(th, card.cost.color);
      const ch = Math.max(14, Math.min(19, w * 0.21));
      const fs = Math.max(8.4, Math.min(12, ch * 0.66));
      body(c, fs, 900);
      const numTxt = String(card.cost.amount);
      const numW = c.measureText(numTxt).width;
      const iconW = ch * 0.84;
      const padX = ch * 0.17;
      const chipW = padX * 2 + iconW + 1.5 + numW;
      const x0 = x + w * 0.05;
      const y0 = y + h * 0.055;
      fillRRon(c, x0, y0 + Math.max(0.8, ch * 0.06), chipW, ch, ch / 2, rgba(k.TEXT, 0.14));
      fillRRon(c, x0, y0, chipW, ch, ch / 2, '#FFFDF9');
      strokeRRon(c, x0 + 0.6, y0 + 0.6, chipW - 1.2, ch - 1.2, ch / 2 - 0.6, pal.main, Math.max(1.3, w * 0.022));
      const icx = x0 + padX + iconW / 2;
      const icy = y0 + ch / 2;
      if (isAny) drawAnyGemCluster(c, th, icx, icy, iconW);
      else drawGemBadge(c, th, card.cost.color, icx, icy, iconW);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = pal.deep;
      c.fillText(numTxt, x0 + padX + iconW + 1.5, icy + 0.5);
    }
    // 分数（右上星徽）
    if (card.points > 0) {
      const fs = Math.max(7.6, Math.min(12, w * 0.088));
      body(c, fs, 900);
      const cx0 = x + w * 0.865;
      const cy0 = y + h * 0.102;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = Math.max(1.4, fs * 0.24);
      c.strokeStyle = 'rgba(255,253,249,0.94)';
      c.strokeText(String(card.points), cx0, cy0 + 0.4);
      c.fillStyle = accentDark(k);
      c.fillText(String(card.points), cx0, cy0 + 0.4);
    }
    // 下半留白面板：卡名 / 类型·触发 / 效果（小卡空间有限：两行效果说明优先保证完整）
    const pw = w * 0.82;
    let ty = y + h * 0.678;
    const nameSize = Math.max(7.6, Math.min(10.4, w * 0.09));
    body(c, nameSize, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const rawName = gizmoCardName(th, card);
    let nSize = nameSize;
    body(c, nSize, 900);
    // 卡名固定一行：先缩字号适配，仍放不下再省略，把下方空间留给效果说明
    while (nSize > 6.8 && c.measureText(rawName).width > pw) {
      nSize -= 0.4;
      body(c, nSize, 900);
    }
    c.fillText(ellipsize(c, rawName, pw), x + w / 2, ty + nSize * 0.5);
    ty += nSize + 0.8;
    if (opts.compact) {
      c.restore();
      return;
    }
    const subSize = Math.max(6.2, Math.min(8.0, w * 0.073));
    body(c, subSize, 800);
    c.fillStyle = accentDark(k);
    const sub = `${th.typeName(card.type)} · ${th.triggerText(card.trigger)}`;
    c.fillText(ellipsize(c, sub, pw), x + w / 2, ty + subSize * 0.5);
    ty += subSize + 0.7;
    const eff = th.effectText(card.effect);
    c.fillStyle = k.MUTED;
    // 效果说明最多两行：字太多时先适度缩字号，确保关键效果不被裁掉
    let eSize = subSize;
    let effLines: string[] = [];
    for (; eSize >= 6.3; eSize -= 0.3) {
      body(c, eSize, 700);
      effLines = wrapText(c, eff, pw);
      if (effLines.length <= 2) break;
    }
    body(c, eSize, 700);
    const lineH = eSize + 1.3;
    const limitY = y + h * 0.945 - eSize * 0.5;
    let linesLeft = 2;
    for (const ln of effLines) {
      if (linesLeft <= 0 || ty > limitY) break;
      c.fillText(ellipsize(c, ln, pw), x + w / 2, ty + eSize * 0.5);
      ty += lineH;
      linesLeft--;
    }
    c.restore();
  }

  function drawCardFace(
    c: any,
    th: GizmosTheme,
    k: Tok,
    card: Card,
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { compact?: boolean; highlight?: boolean; affordable?: boolean } = {},
  ): void {
    if (th.hasCardArt()) {
      drawArtCardFace(c, th, k, card, x, y, w, h, opts);
      return;
    }
    const col = cardPal(th, card.cost.color);
    const isAnyCost = card.cost.color === 'any';
    c.save();
    const frame = th.images?.[th.cardFrame(card.level)];
    if (frame) {
      drawCoverOn(c, frame, x, y, w, h);
    } else {
      hardRR(c, x, y, w, h, 11, 2, rgba(k.MUTED, 0.16));
      fillRRon(c, x, y, w, h, 11, mixHex(col.soft, 84, k.S));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 10.25, mixHex(col.main, 46, k.S), 1.5);
    }
    // 顶部色条
    clipRR(c, x, y, w, h, 11, () => {
      c.fillStyle = rgba(col.main, 0.92);
      c.fillRect(x, y, w, 3.2);
    });
    if (opts.highlight) strokeRRon(c, x - 1, y - 1, w + 2, h + 2, 12, rgba(k.SUCCESS, 0.95), 2.2);
    if (opts.affordable) strokeRRon(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 10.4, rgba(k.SUCCESS, 0.8), 1.8);

    // 左上费用：爆珠色点（通用费用为四色小爆珠）+ 数量
    const chipR = opts.compact ? 7.5 : 8.5;
    const cx0 = x + 5 + chipR;
    const cy0 = y + 6 + chipR;
    circle(c, cx0, cy0, chipR, isAnyCost ? col.soft : col.main, rgba(k.S, 0.9), 1.4);
    if (isAnyCost) {
      drawAnyGemCluster(c, th, cx0, cy0, chipR * 1.72);
    } else {
      const costImg = th.images?.[th.resIcon(card.cost.color)];
      if (costImg) drawContain(c, costImg, cx0 - chipR + 1.5, cy0 - chipR + 1.5, chipR * 2 - 3, chipR * 2 - 3);
    }
    circle(c, cx0 + chipR - 2, cy0 + chipR - 2, 6.6, k.S, col.deep, 1.2);
    body(c, 8.2, 900);
    c.fillStyle = col.deep;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(card.cost.amount), cx0 + chipR - 2, cy0 + chipR - 1.6);

    // 右上分数
    if (card.points > 0) {
      const ptxt = String(card.points);
      body(c, 10, 900);
      const tw = c.measureText(ptxt).width;
      const px = x + w - 5 - tw;
      drawIconOn(c, 'star', px - 6, y + 12, 10, accentMid(k));
      c.fillStyle = accentMid(k);
      c.textAlign = 'left';
      c.fillText(ptxt, px, y + 12.4);
    }

    // 名称（最多两行）
    const nameX = x + 4;
    const nameW = w - 8;
    const nameTop = opts.compact ? y + 20 : y + 24;
    body(c, opts.compact ? 9.2 : 10.2, 900);
    const nameLines = wrapText(c, th.cardName(card.id), nameW).slice(0, 2);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (let i = 0; i < nameLines.length; i++) {
      c.fillText(ellipsize(c, nameLines[i], nameW), nameX, nameTop + i * 11.5 + 5);
    }
    let ty = nameTop + nameLines.length * 11.5 + 5;

    if (opts.compact) {
      c.restore();
      return;
    }
    // 类型 + 触发条件
    body(c, 8.2, 800);
    c.fillStyle = accentDark(k);
    const trig = th.triggerText(card.trigger);
    const sub = `${th.typeName(card.type)} · ${trig}`;
    c.fillText(ellipsize(c, sub, nameW), nameX, ty + 3);
    ty += 10.5;
    // 效果文案（折行至剩余高度）
    const eff = th.effectText(card.effect);
    body(c, 8.2, 700);
    c.fillStyle = k.MUTED;
    const leftH = Math.max(0, y + h - 5 - ty);
    const maxLines = Math.max(0, Math.floor(leftH / 10));
    if (maxLines > 0) {
      const lines = wrapText(c, eff, nameW).slice(0, maxLines);
      for (let i = 0; i < lines.length; i++) c.fillText(ellipsize(c, lines[i], nameW), nameX, ty + 5 + i * 10);
    }
    c.restore();
  }

  function drawTierLabel(c: any, th: GizmosTheme, k: Tok, level: CardLevel, x: number, y: number, h: number): void {
    const name = th.tierName(level);
    const chars = Array.from(name);
    const lineH = 10.5;
    if (th.hasCardArt()) {
      const pal = GIZMOS_TIER_PALETTE[String(level)] || GIZMOS_TIER_PALETTE['1'];
      const pillW = 21;
      const pillH = Math.min(h + 6, 26 + chars.length * lineH + 4);
      const px = x + 1;
      const py = y + (h - pillH) / 2;
      fillRRon(c, px, py + 1.4, pillW, pillH, 10, rgba(pal.main, 0.55));
      fillRRon(c, px, py, pillW, pillH, 10, pal.soft);
      strokeRRon(c, px + 0.6, py + 0.6, pillW - 1.2, pillH - 1.2, 9.4, rgba(pal.main, 0.95), 1.2);
      body(c, 11, 900);
      c.fillStyle = pal.deep;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(level), px + pillW / 2, py + 12);
      body(c, 9.2, 800);
      for (let i = 0; i < chars.length; i++) {
        const cyi = py + 25 + lineH * (i + 0.5);
        if (cyi > py + pillH - 4) break;
        c.fillText(chars[i], px + pillW / 2, cyi);
      }
      return;
    }
    const cx = x + 11;
    const totalH = 13 + 3 + chars.length * lineH;
    const top = y + Math.max(0, (h - totalH) / 2);
    body(c, 12, 900);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(level), cx, top + 6);
    body(c, 9.6, 700);
    for (let i = 0; i < chars.length; i++) {
      const cy = top + 16 + lineH * (i + 0.5);
      if (cy > y + h - 2) break;
      c.fillText(chars[i], cx, cy);
    }
  }

  function drawDeckChip(c: any, th: GizmosTheme, k: Tok, level: CardLevel, count: number, x: number, y: number, h: number, api: GameSlotApi, onPick: (lv: CardLevel) => void): void {
    if (th.hasCardArt()) {
      // 素材版：小牌堆（叠层卡背 + 数量胶囊），垂直居中于本层
      const w = 26;
      const cardH = 32;
      const y0 = y + h / 2 - (cardH + 18) / 2;
      const empty = count <= 0;
      const pal = GIZMOS_TIER_PALETTE[String(level)] || GIZMOS_TIER_PALETTE['1'];
      c.save();
      if (empty) c.globalAlpha = 0.55;
      fillRRon(c, x, y0 + 3, w, cardH, 6, rgba(pal.main, 0.75));
      fillRRon(c, x, y0 + 1.5, w, cardH, 6, rgba(pal.soft, 1));
      fillRRon(c, x, y0, w, cardH, 6, pal.soft);
      const back = th.images?.[th.cardBack(level)];
      if (back) drawContain(c, back, x, y0, w, cardH);
      strokeRRon(c, x + 0.5, y0 + 0.5, w - 1, cardH - 1, 5.5, rgba(pal.deep, 0.55), 1.1);
      drawIconOn(c, 'layers', x + w / 2, y0 + cardH / 2, 12, rgba(pal.deep, 0.85));
      const py = y0 + cardH + 4;
      fillRRon(c, x - 1, py, w + 2, 14, 7, rgba(k.S, 0.96));
      strokeRRon(c, x - 0.5, py + 0.5, w + 1, 13, 6.5, rgba(pal.main, 0.95), 1.1);
      body(c, 9.2, 900);
      c.fillStyle = count > 0 ? k.TEXT : k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(count), x + w / 2, py + 7.4);
      c.restore();
      hit(api, `deck:${level}`, x - 3, y0 - 2, w + 6, cardH + 22, () => onPick(level));
      return;
    }
    const w = 24;
    const empty = count <= 0;
    const col = th.resColor(GEM_COLOR_ORDER[level % GEM_COLOR_ORDER.length]);
    c.save();
    if (empty) c.globalAlpha = 0.5;
    hardRR(c, x, y, w, h, 9, 2, rgba(k.MUTED, 0.22));
    fillRRon(c, x, y, w, h, 9, mixHex(col.soft, 84, k.S));
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 8.25, mixHex(col.main, 50, k.S), 1.5);
    const back = th.images?.[th.cardBack(level)];
    drawContain(c, back, x + 3, y + 5, w - 6, Math.max(10, h - 30));
    body(c, 9, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(count), x + w / 2, y + h - 12);
    c.restore();
    hit(api, `deck:${level}`, x - 2, y, w + 4, h, () => onPick(level));
  }

  /** 素材版展示区：三层「糖果托盘」+ 4:5 卡面插画（1 级 4 张 / 2 级 3 张 / 3 级 2 张，越高级越大）+ 牌堆小牌堆 */
  function renderMainArt(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, v: GizmosPlayerView, myAction: boolean, rect: GameRect): void {
    const gap = 8;
    const boardH = rect.h - 4;
    const labelW = 24;
    const deckW = 28;
    const areaX = rect.x + 2 + labelW;
    const areaR = rect.x + rect.w - 4 - deckW - 4;
    const areaW = areaR - areaX;
    const caps: Record<number, number> = { 1: 4, 2: 3, 3: 2 };
    const cgaps: Record<number, number> = { 1: 4, 2: 8, 3: 10 };
    const rows: Array<{ level: CardLevel; cap: number; cw: number; ch: number }> = [];
    let sumH = 0;
    for (const level of ROW_ORDER) {
      const cap = caps[level];
      let cw = Math.floor((areaW - cgaps[level] * (cap - 1)) / cap);
      if (level === 3) cw = Math.min(cw, 136);
      if (level === 1) cw = Math.min(cw, 88);
      const ch = Math.floor(cw * 1.25);
      rows.push({ level, cap, cw, ch });
      sumH += ch;
    }
    sumH += gap * (rows.length - 1);
    const slack = Math.max(0, boardH - sumH);
    const padV = Math.min(8, Math.floor(slack / 6));
    const extra = Math.floor((slack - padV * 2) / Math.max(1, rows.length));
    let y = rect.y + 2 + padV;
    for (const row of rows) {
      const slotH = row.ch + extra;
      const cy = y + (slotH - row.ch) / 2;
      const pal = GIZMOS_TIER_PALETTE[String(row.level)] || GIZMOS_TIER_PALETTE['1'];
      // 托盘（实色奶油底，卡牌保持全不透明）
      fillRRon(c, rect.x + 4, y + 1.6, rect.w - 8, slotH, 16, rgba(pal.main, 0.42));
      fillRRon(c, rect.x + 4, y, rect.w - 8, slotH, 16, '#FFFDF9');
      strokeRRon(c, rect.x + 4.75, y + 0.75, rect.w - 9.5, slotH - 1.5, 15.25, rgba(pal.main, 0.85), 1.4);
      drawTierLabel(c, th, k, row.level, rect.x + 4, cy, row.ch);
      const cards = v.display?.[row.level] || [];
      const slotW = areaW / row.cap;
      for (let i = 0; i < row.cap; i++) {
        const sx = areaX + i * slotW + (slotW - row.cw) / 2;
        const card = cards[i];
        if (!card) {
          fillRRon(c, sx, cy, row.cw, row.ch, Math.max(6, row.cw * 0.09), rgba(k.MUTED, 0.06));
          c.save();
          c.setLineDash([4, 3]);
          strokeRRon(c, sx + 0.75, cy + 0.75, row.cw - 1.5, row.ch - 1.5, Math.max(6, row.cw * 0.09) - 0.75, rgba(k.MUTED, 0.32), 1.3);
          c.restore();
          drawIconOn(c, 'sparkle', sx + row.cw / 2, cy + row.ch / 2, Math.max(10, row.cw * 0.2), rgba(k.MUTED, 0.32));
          continue;
        }
        const opts = v.buildOptions?.[card.id];
        const afford = myAction && !!opts && opts.length > 0;
        drawCardFace(c, th, k, card, sx, cy, row.cw, row.ch, { affordable: afford });
        hit(api, `card:${card.id}`, sx, cy, row.cw, row.ch, () => {
          sheet = { cardId: card.id, source: 'display' };
          host.requestRender();
        });
      }
      drawDeckChip(c, th, k, row.level, v.deckCounts?.[row.level] ?? 0, rect.x + rect.w - 4 - deckW, cy, row.ch, api, (lv) => {
        if (myAction) act({ type: 'START_RESEARCH', level: lv });
      });
      y += slotH + gap;
    }
  }

  function renderMain(rect: GameRect, api: GameSlotApi): void {
    syncView();
    const c = api.ctx;
    const k = tok(api.theme);
    const th = gtheme;
    const v = session.view;
    if (!v || !Array.isArray(v.players)) return;
    const myAction = myMain();
    c.save();
    if (th.hasCardArt()) {
      renderMainArt(c, th, k, api, v, myAction, rect);
      c.restore();
      return;
    }
    const gap = 6;
    const boardH = rect.h - 6;
    const rowH = Math.min(124, Math.floor((boardH - gap * 2) / 3));
    const totalH = rowH * 3 + gap * 2;
    const startY = rect.y + 2 + Math.max(0, (boardH - totalH) / 2);
    const labelW = 24;
    const deckW = 28;
    for (let ri = 0; ri < ROW_ORDER.length; ri++) {
      const level = ROW_ORDER[ri];
      const ry = startY + ri * (rowH + gap);
      drawTierLabel(c, th, k, level, rect.x + 2, ry, rowH);
      const cards = v.display?.[level] || [];
      const cap = level === 1 ? 4 : level === 2 ? 3 : 2;
      const areaX = rect.x + 2 + labelW;
      const areaR = rect.x + rect.w - 4 - deckW - 4;
      const cgap = 5;
      const cw = Math.floor((areaR - areaX - cgap * (cap - 1)) / cap);
      for (let i = 0; i < cap; i++) {
        const cx = areaX + i * (cw + cgap);
        const card = cards[i];
        if (!card) {
          fillRRon(c, cx, ry, cw, rowH, 11, rgba(k.S, 0.4));
          c.save();
          c.setLineDash([4, 3]);
          strokeRRon(c, cx + 0.75, ry + 0.75, cw - 1.5, rowH - 1.5, 10.25, rgba(k.MUTED, 0.26), 1.4);
          c.restore();
          continue;
        }
        const opts = v.buildOptions?.[card.id];
        const afford = myAction && !!opts && opts.length > 0;
        drawCardFace(c, th, k, card, cx, ry, cw, rowH, { affordable: afford });
        hit(api, `card:${card.id}`, cx, ry, cw, rowH, () => {
          sheet = { cardId: card.id, source: 'display' };
          host.requestRender();
        });
      }
      drawDeckChip(c, th, k, level, v.deckCounts?.[level] ?? 0, rect.x + rect.w - 4 - deckW, ry + 4, rowH - 8, api, (lv) => {
        if (myAction) act({ type: 'START_RESEARCH', level: lv });
      });
    }
    c.restore();
  }

  /* ====================================================================== *
   * 底部面板：爆珠池 + 能力条 + 动作条
   * ====================================================================== */

  function renderBottom(rect: GameRect, api: GameSlotApi): void {
    if (DEBUG) debugHits = [];
    syncView();
    const c = api.ctx;
    const k = tok(api.theme);
    const th = gtheme;
    const v = session.view;
    if (!v || !Array.isArray(v.players)) return;
    const me = playerById(v, session.selfId);
    const myAction = myMain();
    c.save();

    const art = th.hasCardArt();
    // 1) 爆珠池
    const py = rect.y;
    const px = rect.x + 10;
    const pw = rect.w - 20;
    if (art) {
      // 素材版：奶油白托盘（粉色硬底影 + 白边贴纸感）
      fillRRon(c, px, py + 2.2, pw, POOL_H, 18, mixHex(k.PRIMARY, 36, k.S));
      fillRRon(c, px, py, pw, POOL_H, 18, '#FFFDF9');
      strokeRRon(c, px + 0.75, py + 0.75, pw - 1.5, POOL_H - 1.5, 17.25, mixHex(k.PRIMARY, 42, k.S), 1.5);
    } else {
      fillRRon(c, px, py, pw, POOL_H, 16, rgba(k.S, 0.9));
      strokeRRon(c, px + 0.75, py + 0.75, pw - 1.5, POOL_H - 1.5, 15.25, mixHex(k.MUTED, 20, k.S), 1.5);
    }
    body(c, 10.5, 900);
    const label = th.t('game.strip.pool');
    const lw = c.measureText(label).width + 12;
    fillRRon(c, px + 5, py + POOL_H / 2 - 10, lw, 20, 10, art ? mixHex(k.PRIMARY, 34, k.S) : mixHex(k.PRIMARY, 22, k.S));
    c.fillStyle = art ? mixHex(k.PRIMARY, 72, '#000000') : accentDark(k);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, px + 5 + lw / 2, py + POOL_H / 2 + 0.3);
    const pool = v.gemPool || [];
    const poolX0 = px + 5 + lw + 8;
    const poolW = pw - (5 + lw + 8) - 6;
    const n = Math.max(1, pool.length);
    const step = poolW / n;
    for (let i = 0; i < pool.length; i++) {
      const colId = pool[i] as GemColor;
      const col = th.resColor(colId);
      const gx = poolX0 + step * (i + 0.5);
      const gy = py + POOL_H / 2;
      const r = Math.min(17, step / 2 - 3);
      const img = th.images?.[th.resIcon(colId)];
      if (art && img) {
        // 素材版：糖果图（透明圆糖）+ 可挑选时的粉色呼吸圈 + 贴地小影
        if (myAction) circle(c, gx, gy, r + 2.6, undefined, rgba(k.PRIMARY, 0.55), 1.8);
        c.save();
        c.fillStyle = rgba(k.TEXT, 0.12);
        c.beginPath();
        c.ellipse(gx, gy + r - 0.5, r * 0.7, r * 0.22, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
        drawContain(c, img, gx - r - 1.5, gy - r - 1.5, (r + 1.5) * 2, (r + 1.5) * 2);
      } else {
        if (myAction) circle(c, gx, gy, r + 2.2, undefined, rgba(k.PRIMARY, 0.35), 1.6);
        circle(c, gx, gy + 1.5, r, rgba(k.MUTED, 0.18));
        circle(c, gx, gy, r, col.soft, col.main, 2);
        if (!drawContain(c, img, gx - r + 3, gy - r + 3, r * 2 - 6, r * 2 - 6)) circle(c, gx, gy, r * 0.45, col.main);
      }
      if (myAction) {
        hit(api, `gem:${i}`, gx - step / 2 + 1, py + 2, step - 2, POOL_H - 4, () => {
          act({ type: 'PICK_GEM', index: i });
        });
      }
    }

    // 2) 我的发明：按类型统计（升级 / 转化 / 存档 / 挑选 / 建造 / 研究）+ 个人状态；点分类 → 列表 → 卡牌详情
    const sy = py + POOL_H + 6;
    if (art) {
      fillRRon(c, px, sy, pw, INV_H, 16, '#FFFDF9');
      strokeRRon(c, px + 0.75, sy + 0.75, pw - 1.5, INV_H - 1.5, 15.25, mixHex(k.PRIMARY, 42, k.S), 1.5);
    } else {
      fillRRon(c, px, sy, pw, INV_H, 14, rgba(k.ALT, 0.72));
      strokeRRon(c, px + 0.75, sy + 0.75, pw - 1.5, INV_H - 1.5, 13.25, mixHex(k.MUTED, 22, k.S), 1.2);
    }
    if (me) {
      const myCards: Card[] = me.cards || [];
      const counts: Record<string, number> = {};
      for (const cd of myCards) counts[cd.type] = (counts[cd.type] || 0) + 1;
      // 标题行：左「我的发明 · N 张」，右「N 分」，中间小字：研究 / 档案 / 触发
      body(c, 10.8, 900);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = k.TEXT;
      const titleTxt = `${th.t('game.inv.title')} · ${th.t('game.inv.count', { n: myCards.length })}`;
      c.fillText(titleTxt, px + 10, sy + 13.4);
      const titleW = c.measureText(titleTxt).width;
      const scoreTxt = th.t('game.strip.points', { n: me.points });
      c.textAlign = 'right';
      c.fillStyle = accentMid(k);
      c.fillText(scoreTxt, px + pw - 10, sy + 13.4);
      const scoreW = c.measureText(scoreTxt).width;
      const infoTxt = `${th.t('game.strip.research', { n: me.upgrades.research })} · ${th.t('game.strip.storage', { n: me.filedCount })} · ${th.t('game.inv.trig', { n: (v.triggered || []).length })}`;
      const infoMax = pw - 20 - titleW - scoreW - 24;
      body(c, 8.8, 700);
      c.textAlign = 'right';
      c.fillStyle = k.MUTED;
      if (infoMax > 50) c.fillText(ellipsize(c, infoTxt, infoMax), px + pw - 10 - scoreW - 10, sy + 13.8);
      // 点标题 → 全部已建造
      hit(api, 'inv:all', px + 8, sy + 2, Math.min(titleW + 10, 150), 22, () => {
        listOpen = 'built';
        listPage = 0;
        host.requestRender();
      });

      // 我的爆珠（按颜色）：四色爆珠图标 + 现有数量，右侧总数/上限
      const gy = sy + 24;
      const gh = 21;
      body(c, 9.4, 900);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = k.MUTED;
      const gemsLbl = th.t('game.my.gems');
      c.fillText(gemsLbl, px + 10, gy + gh / 2 + 0.3);
      const gemsLblW = c.measureText(gemsLbl).width;
      const totalTxt = th.t('game.inv.gems', { a: me.gemTotal, b: me.upgrades.gemLimit });
      body(c, 9.2, 800);
      const totalW = c.measureText(totalTxt).width;
      c.textAlign = 'right';
      c.fillStyle = k.MUTED;
      c.fillText(totalTxt, px + pw - 10, gy + gh / 2 + 0.3);
      const gx0 = px + 10 + gemsLblW + 6;
      const gx1 = px + pw - 10 - totalW - 8;
      const gGap = 5;
      const gChipW = Math.min(62, Math.max(30, (gx1 - gx0 - gGap * 3) / 4));
      for (let i = 0; i < GEM_COLOR_ORDER.length; i++) {
        const colId = GEM_COLOR_ORDER[i];
        const col = th.resColor(colId);
        const cnt = (me.gems && me.gems[colId]) || 0;
        const bx = gx0 + i * (gChipW + gGap);
        fillRRon(c, bx, gy, gChipW, gh, gh / 2, mixHex(col.soft, 66, k.S));
        strokeRRon(c, bx + 0.6, gy + 0.6, gChipW - 1.2, gh - 1.2, gh / 2 - 0.6, mixHex(col.main, 66, k.S), 1.2);
        const iconS = gh - 3;
        drawGemBadge(c, th, colId, bx + 2 + iconS / 2, gy + gh / 2, iconS);
        body(c, 10.2, 900);
        c.fillStyle = cnt > 0 ? col.deep : rgba(col.deep, 0.55);
        c.textAlign = 'left';
        c.fillText(`×${cnt}`, bx + 2 + iconS + 1.5, gy + gh / 2 + 0.4);
      }

      // 六个分类小胶囊（数量 = 已建造的该类发明张数；点进去看该类列表）
      const cgap = 5;
      const chipW = (pw - 20 - cgap * (INV_TYPES.length - 1)) / INV_TYPES.length;
      const chipY = sy + 49;
      const chipH = 24;
      for (let i = 0; i < INV_TYPES.length; i++) {
        const ty = INV_TYPES[i];
        const cnt = counts[ty] || 0;
        const cx = px + 10 + i * (chipW + cgap);
        fillRRon(c, cx, chipY, chipW, chipH, 9, cnt > 0 ? (art ? mixHex(k.ACCENT, 30, k.S) : rgba(k.ACCENT, 0.3)) : art ? '#FFF7EC' : rgba(k.S, 0.9));
        strokeRRon(c, cx + 0.6, chipY + 0.6, chipW - 1.2, chipH - 1.2, 8.4, mixHex(cnt > 0 ? k.ACCENT : k.MUTED, cnt > 0 ? 46 : 22, k.S), 1.1);
        body(c, 9.3, 900);
        c.fillStyle = cnt > 0 ? k.TEXT : k.MUTED;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, `${th.typeName(ty)} ${cnt}`, chipW - 6), cx + chipW / 2, chipY + chipH / 2 + 0.3);
        hit(api, `inv:${ty}`, cx, chipY, chipW, chipH, () => {
          listOpen = ty;
          listPage = 0;
          host.requestRender();
        });
      }
    }

    // 3) 动作条
    const ay = sy + INV_H + 6;
    const filedCount = me ? me.filedCount : 0;
    const builtCount = me ? me.cards.length : 0;
    const canResearch = myAction && !!me && !(me.forbidden || []).includes('research') && (v.deckCounts?.[1] || 0) + (v.deckCounts?.[2] || 0) + (v.deckCounts?.[3] || 0) > 0;
    const canPass = myAction;
    const btns: Array<{ id: string; label: string; enabled: boolean; variant: 'primary' | 'ghost' | 'soft'; onTap: () => void }> = [
      {
        id: 'act:archive',
        label: `${th.t('game.strip.archive')} ${filedCount}/${me ? me.upgrades.storage : 1}`,
        enabled: true,
        variant: 'ghost',
        onTap: () => {
          listOpen = 'filed';
          listPage = 0;
          host.requestRender();
        },
      },
      {
        id: 'act:built',
        label: `${th.t('game.strip.built')} ${builtCount}`,
        enabled: true,
        variant: 'ghost',
        onTap: () => {
          listOpen = 'built';
          listPage = 0;
          host.requestRender();
        },
      },
      {
        id: 'act:research',
        label: th.t('game.action.research'),
        enabled: canResearch,
        variant: 'soft',
        onTap: () => {
          if (!canResearch) {
            showToast(gtheme.t(session.isSelfTurn() ? 'game.err.ACTION_NOT_ALLOWED_IN_PHASE' : 'game.err.NOT_YOUR_TURN'));
            return;
          }
          researchPickOpen = true;
          host.requestRender();
        },
      },
      {
        id: 'act:pass',
        label: th.t('game.action.pass'),
        enabled: canPass,
        variant: 'primary',
        onTap: () => {
          if (canPass) act({ type: 'PASS' });
          else showToast(gtheme.t('game.err.NOT_YOUR_TURN'));
        },
      },
    ];
    const bgap = 6;
    const bw = (pw - bgap * (btns.length - 1)) / btns.length;
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      const bx = px + i * (bw + bgap);
      drawBtn(c, k, bx, ay, bw, ACTIONS_H, b.label, b.variant, b.enabled, 11);
      hit(api, b.id, bx, ay, bw, ACTIONS_H, b.onTap);
    }
    c.restore();
  }

  /* ====================================================================== *
   * 弹层绘制小工具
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
    const txt = ellipsize(c, label, w - 12);
    if (variant === 'primary') {
      if (enabled) {
        // 亮面果冻主按钮：深色下唇 + 顶部玻璃高光
        hardRR(c, x, y, w, h, r, 2.6, mixHex(k.PRIMARY, 58, '#000000'));
        fillRRon(c, x, y, w, h, r, k.PRIMARY);
        clipRR(c, x, y, w, h, r, () => {
          c.fillStyle = 'rgba(255,255,255,0.22)';
          c.fillRect(x, y, w, h * 0.46);
        });
        strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, 'rgba(255,255,255,0.6)', 1.5);
        c.fillStyle = k.ON;
      } else {
        fillRRon(c, x, y, w, h, r, mixHex(k.MUTED, 20, k.S));
        c.fillStyle = k.MUTED;
      }
    } else if (enabled) {
      // 奶油立体胶囊：硬底影 + 顶部高光
      hardRR(c, x, y, w, h, r, 2.2, variant === 'soft' ? mixHex(k.ACCENT, 40, k.S) : mixHex(k.MUTED, 24, k.S));
      fillRRon(c, x, y, w, h, r, variant === 'soft' ? accentSoft(k) : '#FFFCF7');
      clipRR(c, x, y, w, h, r, () => {
        c.fillStyle = variant === 'soft' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.6)';
        c.fillRect(x, y, w, h * 0.46);
      });
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, variant === 'soft' ? mixHex(k.ACCENT, 40, k.S) : mixHex(k.MUTED, 28, k.S), 1.4);
      c.fillStyle = variant === 'soft' ? accentDark(k) : k.TEXT;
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

  /* ---------- 卡牌详情抽屉 ---------- */

  function findSheetCard(s: SheetState): { card: Card | null; owner: ViewPlayer | null } {
    const v = session.view;
    if (s.source === 'display') {
      for (const lv of LEVELS) {
        const found = (v.display?.[lv] || []).find((c) => c.id === s.cardId);
        if (found) return { card: found, owner: null };
      }
    }
    if (s.source === 'research') {
      const found = (v.researchPool || []).find((c) => c.id === s.cardId);
      if (found) return { card: found, owner: null };
    }
    const me = playerById(v, s.ownerId || session.selfId);
    if (me) {
      if (s.source === 'filed') {
        const found = (me.filed || []).find((c) => visibleCard(c) && (c as Card).id === s.cardId) as Card | undefined;
        if (found) return { card: found, owner: me };
      } else {
        const found = (me.cards || []).find((c) => c.id === s.cardId);
        if (found) return { card: found, owner: me };
      }
    }
    return { card: null, owner: null };
  }

  type SheetAction = { id: string; label: string; variant: 'primary' | 'ghost' | 'soft'; enabled: boolean; sub?: string; onTap: () => void };

  function sheetActions(s: SheetState, card: Card): SheetAction[] {
    const v = session.view;
    const th = gtheme;
    const myTurn = session.isSelfTurn();
    const phase = v.phase;
    const out: SheetAction[] = [];
    const opts = v.buildOptions?.[card.id] || [];
    if (s.source === 'display' && myTurn && phase === 'action') {
      opts.forEach((opt, i) => {
        out.push({
          id: `sheet:build:${i}`,
          label: th.t('game.action.build'),
          sub: payDesc(th, opt, false),
          variant: 'primary',
          enabled: true,
          onTap: () => {
            sheet = null;
            act({ type: 'BUILD_CARD', cardId: card.id, optionIndex: i });
          },
        });
      });
      if (session.canDo({ type: 'FILE_CARD', cardId: card.id })) {
        out.push({
          id: 'sheet:file',
          label: th.t('game.action.file'),
          variant: 'soft',
          enabled: true,
          onTap: () => {
            sheet = null;
            act({ type: 'FILE_CARD', cardId: card.id });
          },
        });
      }
    } else if (s.source === 'filed' && myTurn && phase === 'action') {
      opts.forEach((opt, i) => {
        out.push({
          id: `sheet:build:${i}`,
          label: th.t('game.action.build'),
          sub: payDesc(th, opt, false),
          variant: 'primary',
          enabled: true,
          onTap: () => {
            sheet = null;
            act({ type: 'BUILD_CARD', cardId: card.id, optionIndex: i });
          },
        });
      });
    } else if (s.source === 'research' && myTurn && phase === 'research') {
      opts.forEach((opt, i) => {
        out.push({
          id: `sheet:build:${i}`,
          label: th.t('game.action.build'),
          sub: payDesc(th, opt, false),
          variant: 'primary',
          enabled: true,
          onTap: () => {
            sheet = null;
            act({ type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'build', optionIndex: i });
          },
        });
      });
      if (session.canDo({ type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'file' })) {
        out.push({
          id: 'sheet:file',
          label: th.t('game.action.file'),
          variant: 'soft',
          enabled: true,
          onTap: () => {
            sheet = null;
            act({ type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'file' });
          },
        });
      }
    }
    return out;
  }

  /** 素材版卡牌详情抽屉：左侧整张卡面预览（插画/底板），右侧卡名·等级类型·费用·分数·来源，下方触发 / 效果与操作按钮 */
  function drawSheetArt(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, s: SheetState, card: Card, actions: SheetAction[]): void {
    const layout = api.layout;
    const bottomY = DESIGN_H - (layout.bottomInset + 4);
    const panelX = 8;
    const panelW = DESIGN_W - 16;
    const ax = panelX + 14;
    const aw = panelW - 28;
    const col = cardPal(th, card.cost.color);
    body(c, 11, 700);
    const textW = aw - 48;
    const effLines = wrapText(c, th.effectText(card.effect), textW);
    const trigLines = wrapText(c, th.triggerText(card.trigger), textW);
    const PAD_TOP = 22;
    const ART_W = 100;
    const ART_H = 125;
    const HEAD_H = ART_H + 4;
    const TRIG_H = Math.max(16, trigLines.length * 15) + 6;
    const EFF_H = Math.max(16, effLines.length * 15) + 8;
    const ACT_TITLE_H = actions.length ? 20 : 0;
    const ACT_ROW_H = 40;
    const ACT_GAP = 6;
    const actionsH = actions.length ? ACT_TITLE_H + actions.length * (ACT_ROW_H + ACT_GAP) - ACT_GAP + 8 : 0;
    const sheetH = PAD_TOP + HEAD_H + TRIG_H + EFF_H + actionsH + 14;
    const py0 = bottomY - sheetH;
    drawPanel(c, k, panelX, py0, panelW, sheetH, 26, 0);
    hit(api, 'sheet:panel', panelX, py0, panelW, sheetH, noop);
    fillRRon(c, DESIGN_W / 2 - 18, py0 + 7, 36, 4, 2, rgba(k.MUTED, 0.32));
    const closeCx = panelX + panelW - 18;
    const closeCy = py0 + 20;
    drawCheckBtn(c, k, closeCx, closeCy, 11, 'close');
    hit(api, 'sheet:close', closeCx - 14, closeCy - 14, 28, 28, () => {
      sheet = null;
      host.requestRender();
    });

    // 左：卡面预览（含费用/分数/卡名等全套叠字）
    drawCardFace(c, th, k, card, ax, py0 + PAD_TOP + 2, ART_W, ART_H, {});

    // 右：信息列
    const rx = ax + ART_W + 12;
    const rw = aw - ART_W - 12;
    let hy = py0 + PAD_TOP + 4;
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const nameLines = wrapText(c, gizmoCardName(th, card), rw).slice(0, 2);
    for (let i = 0; i < nameLines.length; i++) c.fillText(ellipsize(c, nameLines[i], rw), rx, hy + 10 + i * 18);
    hy += nameLines.length * 18 + 4;
    const badge = `${th.levelText(card.level)} · ${th.typeName(card.type)}`;
    body(c, 9.8, 800);
    const badgeW = c.measureText(badge).width + 16;
    fillRRon(c, rx, hy, badgeW, 20, 10, col.soft);
    strokeRRon(c, rx + 0.5, hy + 0.5, badgeW - 1, 19, 9.5, mixHex(col.main, 50, k.S), 1);
    c.fillStyle = col.deep;
    c.textAlign = 'center';
    c.fillText(badge, rx + badgeW / 2, hy + 10.4);
    hy += 27;
    const costTxt = cardCostText(th, card);
    const cImg = card.cost.color === 'any' ? null : th.images?.[th.resIcon(card.cost.color)];
    if (card.cost.color === 'any') drawAnyGemCluster(c, th, rx + 9, hy + 9, 17);
    else if (!drawContain(c, cImg, rx, hy, 18, 18)) circle(c, rx + 9, hy + 9, 8, col.soft);
    body(c, 11, 800);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.fillText(ellipsize(c, costTxt, rw - 24), rx + 22, hy + 9.4);
    hy += 24;
    if (card.points > 0) {
      body(c, 11, 900);
      c.fillStyle = accentMid(k);
      c.fillText(th.t('game.card.points', { n: card.points }), rx, hy + 4);
      hy += 18;
    }
    if (s.source === 'filed' || s.source === 'built' || s.source === 'research' || s.source === 'opponent') {
      const oppOwner = s.source === 'opponent' ? ((s.ownerId && session.playerName(s.ownerId)) || '') : '';
      const originTxt = s.source === 'filed' ? th.t('game.card.fromArchive') : s.source === 'research' ? th.t('game.card.fromResearch') : s.source === 'opponent' ? (oppOwner ? `${th.t('game.card.oppBuilt')} · ${oppOwner}` : th.t('game.card.oppBuilt')) : s.source === 'built' ? th.t('game.card.built') : '';
      if (originTxt) {
        body(c, 9.8, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'left';
        c.fillText(originTxt, rx, hy + 2);
      }
    }

    // 触发 / 效果（整宽）
    let cy = py0 + PAD_TOP + HEAD_H + 2;
    body(c, 9.8, 900);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.card.trigger'), ax, cy + 8);
    body(c, 11, 800);
    c.fillStyle = accentDark(k);
    let ty = cy;
    for (const ln of trigLines) {
      c.fillText(ln, ax + 42, ty + 8.4);
      ty += 15;
    }
    cy += TRIG_H;
    body(c, 9.8, 900);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.card.effect'), ax, cy + 8);
    body(c, 11, 700);
    c.fillStyle = k.TEXT;
    ty = cy;
    for (const ln of effLines) {
      c.fillText(ln, ax + 42, ty + 8.4);
      ty += 15;
    }
    cy += EFF_H;

    // 可用操作（与旧版一致的按钮排布）
    if (actions.length) {
      body(c, 9.8, 900);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('game.sheet.actions'), ax, cy + 10);
      cy += ACT_TITLE_H;
      for (const a of actions) {
        const bw = aw;
        const bx0 = ax;
        if (a.sub) {
          fillRRon(c, bx0, cy, bw, ACT_ROW_H, 12, a.variant === 'primary' ? k.PRIMARY : accentSoft(k));
          if (a.variant === 'primary') {
            clipRR(c, bx0, cy, bw, ACT_ROW_H, 12, () => {
              c.fillStyle = 'rgba(255,255,255,0.2)';
              c.fillRect(bx0, cy, bw, ACT_ROW_H * 0.46);
            });
            strokeRRon(c, bx0 + 0.75, cy + 0.75, bw - 1.5, ACT_ROW_H - 1.5, 11.25, 'rgba(255,255,255,0.55)', 1.5);
          } else {
            hardRR(c, bx0, cy, bw, ACT_ROW_H, 12, 2, mixHex(k.ACCENT, 40, k.S));
            strokeRRon(c, bx0 + 0.75, cy + 0.75, bw - 1.5, ACT_ROW_H - 1.5, 11.25, mixHex(k.ACCENT, 40, k.S), 1.4);
          }
          body(c, 12, 900);
          c.fillStyle = a.variant === 'primary' ? k.ON : accentDark(k);
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(a.label, bx0 + 14, cy + ACT_ROW_H / 2 + 0.3);
          body(c, 10.5, 700);
          c.textAlign = 'right';
          c.fillStyle = a.variant === 'primary' ? k.ON : k.TEXT;
          c.fillText(ellipsize(c, a.sub, bw - 14 - 70), bx0 + bw - 14, cy + ACT_ROW_H / 2 + 0.3);
        } else {
          drawBtn(c, k, bx0, cy, bw, ACT_ROW_H, a.label, a.variant, a.enabled, 12.5);
        }
        hit(api, a.id, bx0, cy, bw, ACT_ROW_H, a.onTap);
        cy += ACT_ROW_H + ACT_GAP;
      }
    } else if (s.source === 'display' || s.source === 'filed') {
      body(c, 10.5, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(th.t('game.card.cannotBuild'), ax + 42, cy + 8);
    }
  }

  function drawSheet(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, s: SheetState, card: Card): void {
    const layout = api.layout;
    const v = session.view;
    const actions = sheetActions(s, card);
    if (th.hasCardArt()) {
      drawSheetArt(c, th, k, api, s, card, actions);
      return;
    }
    const bottomY = DESIGN_H - (layout.bottomInset + 4);
    const panelX = 8;
    const panelW = DESIGN_W - 16;
    const ax = panelX + 14;
    const aw = panelW - 28;
    const col = cardPal(th, card.cost.color);

    // 计算正文高度
    body(c, 11, 700);
    const effLines = wrapText(c, th.effectText(card.effect), aw);
    const trigLines = wrapText(c, th.triggerText(card.trigger), aw - 52);
    const PAD_TOP = 26;
    const HEAD_H = 30;
    const COST_H = 24;
    const TRIG_H = Math.max(16, trigLines.length * 15) + 6;
    const EFF_H = Math.max(16, effLines.length * 15) + 8;
    const ACT_TITLE_H = actions.length ? 20 : 0;
    const ACT_ROW_H = 40;
    const ACT_GAP = 6;
    const actionsH = actions.length ? ACT_TITLE_H + actions.length * (ACT_ROW_H + ACT_GAP) - ACT_GAP + 8 : 0;
    const footNote = s.source === 'built' || s.source === 'opponent' ? 0 : 0;
    const sheetH = PAD_TOP + HEAD_H + COST_H + TRIG_H + EFF_H + actionsH + 12 + footNote;
    const py0 = bottomY - sheetH;
    drawPanel(c, k, panelX, py0, panelW, sheetH, 26, 0);
    hit(api, 'sheet:panel', panelX, py0, panelW, sheetH, noop);
    fillRRon(c, DESIGN_W / 2 - 18, py0 + 7, 36, 4, 2, rgba(k.MUTED, 0.32));
    const closeCx = panelX + panelW - 18;
    const closeCy = py0 + 20;
    drawCheckBtn(c, k, closeCx, closeCy, 11, 'close');
    hit(api, 'sheet:close', closeCx - 14, closeCy - 14, 28, 28, () => {
      sheet = null;
      host.requestRender();
    });

    // 标题行：名称 + 等级/类型徽章 + 分数
    let cy = py0 + PAD_TOP;
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const badge = `${th.levelText(card.level)} · ${th.typeName(card.type)}`;
    body(c, 9.8, 800);
    const badgeW = c.measureText(badge).width + 16;
    const ptsTxt = card.points > 0 ? th.t('game.card.points', { n: card.points }) : '';
    body(c, 10, 900);
    const ptsW = ptsTxt ? c.measureText(ptsTxt).width + 4 : 0;
    const rightReserve = badgeW + 6 + ptsW;
    body(c, 16, 900);
    c.fillStyle = k.TEXT;
    c.fillText(ellipsize(c, th.cardName(card.id), aw - rightReserve), ax, cy + 13);
    body(c, 9.8, 800);
    const bx = ax + aw - badgeW - (ptsW ? ptsW : 0);
    fillRRon(c, bx, cy + 3, badgeW, 20, 10, col.soft);
    c.fillStyle = col.deep;
    c.textAlign = 'center';
    c.fillText(badge, bx + badgeW / 2, cy + 13.4);
    if (ptsTxt) {
      c.fillStyle = accentMid(k);
      c.textAlign = 'right';
      c.fillText(ptsTxt, ax + aw, cy + 13.4);
    }
    cy += HEAD_H;

    // 费用行
    const costTxt = cardCostText(th, card);
    circle(c, ax + 8, cy + 10, 8, col.soft);
    if (card.cost.color === 'any') {
      drawAnyGemCluster(c, th, ax + 8, cy + 10, 15);
    } else {
      const cImg = th.images?.[th.resIcon(card.cost.color)];
      if (!drawContain(c, cImg, ax + 1, cy + 3, 14, 14)) circle(c, ax + 8, cy + 10, 4.5, col.main);
    }
    body(c, 11, 800);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.fillText(costTxt, ax + 21, cy + 10.4);
    if (s.source === 'filed' || s.source === 'built' || s.source === 'research' || s.source === 'opponent') {
      const oppOwner = s.source === 'opponent' ? ((s.ownerId && session.playerName(s.ownerId)) || '') : '';
      const originTxt = s.source === 'filed' ? th.t('game.card.fromArchive') : s.source === 'research' ? th.t('game.card.fromResearch') : s.source === 'opponent' ? (oppOwner ? `${th.t('game.card.oppBuilt')} · ${oppOwner}` : th.t('game.card.oppBuilt')) : s.source === 'built' ? th.t('game.card.built') : '';
      if (originTxt) {
        body(c, 9.8, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.fillText(originTxt, ax + aw, cy + 10.4);
      }
    }
    cy += COST_H;

    // 触发
    body(c, 9.8, 900);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.fillText(th.t('game.card.trigger'), ax, cy + 8);
    body(c, 11, 800);
    c.fillStyle = accentDark(k);
    let ty = cy;
    for (const ln of trigLines) {
      c.fillText(ln, ax + 44, ty + 8.4);
      ty += 15;
    }
    cy += TRIG_H;

    // 效果
    body(c, 9.8, 900);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.card.effect'), ax, cy + 8);
    body(c, 11, 700);
    c.fillStyle = k.TEXT;
    ty = cy;
    for (const ln of effLines) {
      c.fillText(ln, ax + 44, ty + 8.4);
      ty += 15;
    }
    cy += EFF_H;

    // 可用操作
    if (actions.length) {
      body(c, 9.8, 900);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('game.sheet.actions'), ax, cy + 10);
      cy += ACT_TITLE_H;
      for (const a of actions) {
        const bw = aw;
        const bx0 = ax;
        if (a.sub) {
          // 带支付说明的按钮：左 label 右 sub
          fillRRon(c, bx0, cy, bw, ACT_ROW_H, 12, a.variant === 'primary' ? k.PRIMARY : accentSoft(k));
          if (a.variant === 'primary') strokeRRon(c, bx0 + 0.75, cy + 0.75, bw - 1.5, ACT_ROW_H - 1.5, 11.25, 'rgba(255,255,255,0.5)', 1.5);
          body(c, 12, 900);
          c.fillStyle = a.variant === 'primary' ? k.ON : accentDark(k);
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(a.label, bx0 + 14, cy + ACT_ROW_H / 2 + 0.3);
          body(c, 10.5, 700);
          c.textAlign = 'right';
          c.fillStyle = a.variant === 'primary' ? k.ON : k.TEXT;
          c.fillText(ellipsize(c, a.sub, bw - 14 - 70), bx0 + bw - 14, cy + ACT_ROW_H / 2 + 0.3);
        } else {
          drawBtn(c, k, bx0, cy, bw, ACT_ROW_H, a.label, a.variant, a.enabled, 12.5);
        }
        hit(api, a.id, bx0, cy, bw, ACT_ROW_H, a.onTap);
        cy += ACT_ROW_H + ACT_GAP;
      }
    } else if (s.source === 'display' || s.source === 'filed') {
      body(c, 10.5, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(th.t('game.card.cannotBuild'), ax + 44, cy + 8);
    }
    void v;
  }

  /* ---------- 阶段弹层：研究区处理 ---------- */

  function drawResearchView(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const pool = v.researchPool || [];
    const level = v.researchLevel || 1;
    const panelW = DESIGN_W - 20;
    const px = 10;
    const rowH = 74;
    const count = Math.max(1, pool.length);
    const bodyH = count * (rowH + 8);
    const panelH = Math.min(560, 74 + bodyH + 62);
    const py = Math.max(api.layout.topInset + 8, (DESIGN_H - panelH) / 2 - 20);
    drawPanel(c, k, px, py, panelW, panelH, 22, 22);
    hit(api, 'research:panel', px, py, panelW, panelH, noop);
    body(c, 15, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.research.title', { level, count: pool.length }), panelW - 32), px + 16, py + 24);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.t('game.research.hint'), panelW - 32), px + 16, py + 44);

    let ry = py + 62;
    if (!pool.length) {
      body(c, 11.5, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(th.t('game.research.empty'), px + panelW / 2, ry + 40);
    }
    for (let i = 0; i < pool.length; i++) {
      const card = pool[i];
      const col = cardPal(th, card.cost.color);
      const artR = th.hasCardArt();
      fillRRon(c, px + 12, ry, panelW - 24, rowH, 14, artR ? rgba('#FFFDF9', 0.94) : rgba(k.ALT, 0.9));
      strokeRRon(c, px + 12.75, ry + 0.75, panelW - 25.5, rowH - 1.5, 13.25, mixHex(col.main, artR ? 48 : 34, k.S), 1.4);
      let tx0 = px + 30;
      if (artR) {
        // 素材版：小卡面缩略图
        drawCardThumb(c, th, k, card, px + 18, ry + (rowH - 46) / 2, 36, 46, 6);
        tx0 = px + 62;
      } else {
        // 左色条
        fillRRon(c, px + 18, ry + 10, 5, rowH - 20, 2.5, col.main);
      }
      const nameMax = panelW - (tx0 - px) - 78;
      body(c, 12.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, gizmoCardName(th, card), nameMax), tx0, ry + 20);
      body(c, 9.8, 800);
      c.fillStyle = accentDark(k);
      c.fillText(ellipsize(c, `${th.levelText(card.level)} · ${th.typeName(card.type)} · ${th.triggerText(card.trigger)}`, nameMax), tx0, ry + 38);
      body(c, 9.8, 700);
      c.fillStyle = k.MUTED;
      c.fillText(ellipsize(c, th.effectText(card.effect), nameMax), tx0, ry + 55);
      // 右上分数
      if (card.points > 0) {
        body(c, 10.5, 900);
        c.fillStyle = accentMid(k);
        c.textAlign = 'right';
        c.fillText(th.t('game.card.points', { n: card.points }), px + panelW - 22, ry + 20);
      }
      // 右下费用
      body(c, 10, 800);
      c.fillStyle = k.TEXT;
      c.textAlign = 'right';
      c.fillText(ellipsize(c, cardCostText(th, card), panelW - 120), px + panelW - 22, ry + 55);
      hit(api, `research:card:${card.id}`, px + 12, ry, panelW - 24, rowH, () => {
        sheet = { cardId: card.id, source: 'research' };
        host.requestRender();
      });
      ry += rowH + 8;
    }

    // 底部按钮：全部放回 / 放弃
    const btnY = py + panelH - 16 - 38;
    const bw = (panelW - 32 - 10) / 2;
    drawBtn(c, k, px + 16, btnY, bw, 38, th.t('game.action.return'), 'ghost', true, 12);
    hit(api, 'research:cancel', px + 16, btnY, bw, 38, () => act({ type: 'CANCEL_RESEARCH' }));
    drawBtn(c, k, px + 16 + bw + 10, btnY, bw, 38, th.t('game.action.skip'), 'soft', true, 12);
    hit(api, 'research:skip', px + 16 + bw + 10, btnY, bw, 38, () => act({ type: 'RESOLVE_RESEARCH', mode: 'skip' }));
  }

  /* ---------- 阶段弹层：选颜色 ---------- */

  function drawChooseColor(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const w = 306;
    const h = 246;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 40;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'color:panel', x, y, w, h, noop);
    body(c, 15.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.chooseColor.title'), x + w / 2, y + 28);
    body(c, 10.5, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.chooseColor.left', { count: v.pendingColors }), x + w / 2, y + 48);
    const gap = 10;
    const bw = (w - 32 - gap) / 2;
    const bh = 70;
    for (let i = 0; i < GEM_COLOR_ORDER.length; i++) {
      const colId = GEM_COLOR_ORDER[i];
      const col = th.resColor(colId);
      const bx = x + 16 + (i % 2) * (bw + gap);
      const by = y + 66 + Math.floor(i / 2) * (bh + gap);
      hardRR(c, bx, by, bw, bh, 14, 2, rgba(k.MUTED, 0.18));
      fillRRon(c, bx, by, bw, bh, 14, col.soft);
      strokeRRon(c, bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5, 13.25, col.main, 2);
      const artC = th.hasCardArt();
      circle(c, bx + 32, by + bh / 2, artC ? 20 : 18, artC ? col.soft : col.main);
      if (artC) circle(c, bx + 32, by + bh / 2, 19, col.soft);
      if (artC) {
        // 糖珠贴纸：软色圆底 + 细环 + 糖珠图
        c.save();
        c.beginPath();
        c.arc(bx + 32, by + bh / 2, 19.5, 0, Math.PI * 2);
        c.closePath();
        c.strokeStyle = col.main;
        c.lineWidth = 1.8;
        c.stroke();
        c.restore();
      }
      const img = th.images?.[th.resIcon(colId)];
      if (artC) {
        if (!drawContain(c, img, bx + 12, by + bh / 2 - 20, 40, 40)) circle(c, bx + 32, by + bh / 2, 8, k.S);
      } else if (!drawContain(c, img, bx + 17, by + bh / 2 - 15, 30, 30)) circle(c, bx + 32, by + bh / 2, 8, k.S);
      body(c, 13, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, th.resLabel(colId), bw - (artC ? 70 : 64)), bx + (artC ? 60 : 58), by + bh / 2 + 0.4);
      hit(api, `color:${colId}`, bx, by, bw, bh, () => act({ type: 'CHOOSE_COLOR', color: colId }));
    }
  }

  /* ---------- 阶段弹层：额外存档 ---------- */

  function drawExtraFile(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const all: Card[] = [];
    for (const lv of ROW_ORDER) for (const card of v.display?.[lv] || []) all.push(card);
    const w = 330;
    const cols = 2;
    const rows = Math.max(1, Math.ceil(all.length / cols));
    const itemH = 36;
    const gap = 6;
    const h = 66 + rows * (itemH + gap) + 56;
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(api.layout.topInset + 6, (DESIGN_H - h) / 2 - 30);
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'extra:file:panel', x, y, w, h, noop);
    body(c, 14, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.extraFile.title'), w - 28), x + w / 2, y + 26);
    const iw = (w - 28 - gap) / cols;
    for (let i = 0; i < all.length; i++) {
      const card = all[i];
      const ix = x + 14 + (i % cols) * (iw + gap);
      const iy = y + 46 + Math.floor(i / cols) * (itemH + gap);
      const col = cardPal(th, card.cost.color);
      const artF = th.hasCardArt();
      fillRRon(c, ix, iy, iw, itemH, 11, artF ? '#FFFDF9' : rgba(k.ALT, 0.95));
      strokeRRon(c, ix + 0.75, iy + 0.75, iw - 1.5, itemH - 1.5, 10.25, mixHex(col.main, 36, k.S), 1.3);
      if (card.cost.color === 'any') {
        drawAnyGemCluster(c, th, ix + 14, iy + itemH / 2, 18);
      } else if (artF) {
        const sugar = th.images?.[th.resIcon(card.cost.color)];
        if (sugar) drawContain(c, sugar, ix + 4, iy + (itemH - 20) / 2, 20, 20);
        else circle(c, ix + 14, iy + itemH / 2, 5.5, col.main);
      } else circle(c, ix + 14, iy + itemH / 2, 5.5, col.main);
      body(c, 10.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, th.cardName(card.id), iw - (artF ? 34 : 30)), ix + (artF ? 27 : 24), iy + itemH / 2 + 0.3);
      hit(api, `extra:file:${card.id}`, ix, iy, iw, itemH, () => act({ type: 'RESOLVE_EXTRA_FILE', cardId: card.id }));
    }
    const btnY = y + h - 14 - 38;
    drawBtn(c, k, x + 16, btnY, w - 32, 38, th.t('game.extraFile.skip'), 'ghost', true, 12);
    hit(api, 'extra:file:skip', x + 16, btnY, w - 32, 38, () => act({ type: 'RESOLVE_EXTRA_FILE' }));
  }

  /* ---------- 阶段弹层：额外挑选（从爆珠池拿 1 颗，可放弃） ---------- */

  function drawExtraPick(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const w = 322;
    const h = 204;
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(api.layout.topInset + 6, (DESIGN_H - h) / 2 - 40);
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'extraPick:panel', x, y, w, h, noop);
    body(c, 14, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.extraPick.title'), w - 28), x + w / 2, y + 26);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.t('game.extraPick.hint', { n: v.pendingPicks }), w - 32), x + w / 2, y + 46);
    const pool = v.gemPool || [];
    const artP = th.hasCardArt();
    const n = Math.max(1, pool.length);
    const step = Math.min(46, (w - 32) / n);
    const x0 = x + (w - step * pool.length) / 2;
    const gy = y + 94;
    const r = Math.min(20, step / 2 - 4);
    for (let i = 0; i < pool.length; i++) {
      const colId = pool[i] as GemColor;
      const col = th.resColor(colId);
      const gx = x0 + step * (i + 0.5);
      const img = th.images?.[th.resIcon(colId)];
      if (artP && img) {
        c.save();
        c.fillStyle = rgba(k.TEXT, 0.1);
        c.beginPath();
        c.ellipse(gx, gy + r - 0.5, r * 0.7, r * 0.22, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
        drawContain(c, img, gx - r - 1, gy - r - 1, (r + 1) * 2, (r + 1) * 2);
      } else {
        circle(c, gx, gy + 1.5, r, rgba(k.MUTED, 0.18));
        circle(c, gx, gy, r, col.soft, col.main, 2);
        if (!drawContain(c, img, gx - r + 3, gy - r + 3, r * 2 - 6, r * 2 - 6)) circle(c, gx, gy, r * 0.45, col.main);
      }
      hit(api, `extraPick:${i}`, gx - step / 2 + 1, y + 52, step - 2, 82, () => act({ type: 'RESOLVE_EXTRA_PICK', index: i }));
    }
    const btnY = y + h - 14 - 38;
    drawBtn(c, k, x + 16, btnY, w - 32, 38, th.t('game.extraPick.skip'), 'ghost', true, 12);
    hit(api, 'extraPick:skip', x + 16, btnY, w - 32, 38, () => act({ type: 'RESOLVE_EXTRA_PICK' }));
  }

  /* ---------- 阶段弹层：免费建造（展示区 / 档案夹里的 1 级发明，可跳过） ---------- */

  function drawFreeBuild(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const me = playerById(v, session.selfId);
    const cands: Card[] = [];
    for (const cd of v.display?.[1] || []) cands.push(cd);
    for (const raw of (me?.filed || []) as any[]) {
      if (visibleCard(raw) && (raw as Card).level === 1) cands.push(raw as Card);
    }
    const w = 330;
    const cols = 2;
    const rows = Math.max(1, Math.ceil(cands.length / cols));
    const itemH = 40;
    const gap = 6;
    const h = 64 + rows * (itemH + gap) + 58;
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(api.layout.topInset + 6, (DESIGN_H - h) / 2 - 30);
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'freeBuild:panel', x, y, w, h, noop);
    body(c, 13.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.freeBuild.title'), w - 28), x + w / 2, y + 26);
    const iw = (w - 28 - gap) / cols;
    const artF = th.hasCardArt();
    for (let i = 0; i < cands.length; i++) {
      const card = cands[i];
      const ix = x + 14 + (i % cols) * (iw + gap);
      const iy = y + 44 + Math.floor(i / cols) * (itemH + gap);
      const col = cardPal(th, card.cost.color);
      fillRRon(c, ix, iy, iw, itemH, 11, artF ? '#FFFDF9' : rgba(k.ALT, 0.95));
      strokeRRon(c, ix + 0.75, iy + 0.75, iw - 1.5, itemH - 1.5, 10.25, mixHex(col.main, 36, k.S), 1.3);
      if (artF) {
        drawCardThumb(c, th, k, card, ix + 4, iy + 4, 26, 32, 5);
      } else if (card.cost.color === 'any') {
        drawAnyGemCluster(c, th, ix + 15, iy + itemH / 2, 18);
      } else {
        drawGemBadge(c, th, card.cost.color, ix + 15, iy + itemH / 2, 18);
      }
      body(c, 10.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, gizmoCardName(th, card), iw - (artF ? 38 : 30)), ix + (artF ? 33 : 27), iy + itemH / 2 + 0.3);
      hit(api, `freeBuild:${card.id}`, ix, iy, iw, itemH, () => act({ type: 'RESOLVE_FREE_BUILD', cardId: card.id }));
    }
    if (!cands.length) {
      body(c, 11, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, th.t('game.inv.empty'), w - 40), x + w / 2, y + 72);
    }
    const btnY = y + h - 14 - 38;
    drawBtn(c, k, x + 16, btnY, w - 32, 38, th.t('game.freeBuild.skip'), 'ghost', true, 12);
    hit(api, 'freeBuild:skip', x + 16, btnY, w - 32, 38, () => act({ type: 'RESOLVE_FREE_BUILD' }));
  }

  /* ---------- 等级选择弹层（研究 / 额外研究） ---------- */

  function drawLevelPicker(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, kind: 'research' | 'extra-research'): void {
    const v = session.view;
    const w = 300;
    const h = 258;
    const x = (DESIGN_W - w) / 2;
    const y = (DESIGN_H - h) / 2 - 50;
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'pick:panel', x, y, w, h, noop);
    body(c, 14.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t(kind === 'research' ? 'game.action.research' : 'game.extraResearch.title'), x + w / 2, y + 26);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.strip.research', { n: 1 }), x + w / 2, y + 46);
    const rowH = 44;
    for (let i = 0; i < LEVELS.length; i++) {
      const lv = LEVELS[i];
      const deck = v.deckCounts?.[lv] ?? 0;
      const by = y + 62 + i * (rowH + 8);
      const disabled = deck <= 0 && kind === 'research';
      const col = th.resColor(GEM_COLOR_ORDER[(lv - 1) % GEM_COLOR_ORDER.length]);
      fillRRon(c, x + 16, by, w - 32, rowH, 13, disabled ? rgba(k.ALT, 0.6) : rgba(k.ALT, 0.96));
      strokeRRon(c, x + 16.75, by + 0.75, w - 33.5, rowH - 1.5, 12.25, mixHex(col.main, disabled ? 20 : 44, k.S), 1.5);
      circle(c, x + 40, by + rowH / 2, 14, disabled ? rgba(k.MUTED, 0.2) : col.soft);
      body(c, 12, 900);
      c.fillStyle = disabled ? k.MUTED : col.deep;
      c.textAlign = 'center';
      c.fillText(String(lv), x + 40, by + rowH / 2 + 0.4);
      body(c, 12.5, 900);
      c.fillStyle = disabled ? k.MUTED : k.TEXT;
      c.textAlign = 'left';
      c.fillText(`${th.levelText(lv)} · ${th.tierName(lv)}`, x + 62, by + rowH / 2 + 0.4);
      body(c, 10, 800);
      c.fillStyle = disabled ? k.MUTED : k.MUTED;
      c.textAlign = 'right';
      c.fillText(th.t('game.strip.deck', { n: deck }), x + w - 26, by + rowH / 2 + 0.4);
      hit(api, `${kind === 'research' ? 'research' : 'extra:research'}:${lv}`, x + 16, by, w - 32, rowH, () => {
        if (kind === 'research') {
          researchPickOpen = false;
          act({ type: 'START_RESEARCH', level: lv });
        } else {
          act({ type: 'START_EXTRA_RESEARCH', level: lv });
        }
      });
    }
    const closeY = y + h - 14 - 34;
    drawBtn(c, k, x + 16, closeY, w - 32, 34, th.t('common.cancel'), 'ghost', true, 11.5);
    hit(api, 'pick:close', x + 16, closeY, w - 32, 34, () => {
      researchPickOpen = false;
      host.requestRender();
    });
  }

  /* ---------- 档案夹 / 已建造 / 对手详情 ---------- */

  function drawListPanel(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const v = session.view;
    const me = playerById(v, session.selfId);
    const w = 334;
    const rawKind = listOpen || 'filed';
    const isFiled = rawKind === 'filed';
    const typeFilter = !isFiled && rawKind !== 'built' ? rawKind : '';
    let cards: Card[];
    if (isFiled) cards = (me?.filed || []).filter(visibleCard) as Card[];
    else if (typeFilter) cards = (me?.cards || []).filter((cd) => cd.type === typeFilter);
    else cards = me?.cards || [];
    const rowH = 44;
    const gap = 6;
    const perPage = 7;
    const pages = Math.max(1, Math.ceil(cards.length / perPage));
    if (listPage < 0) listPage = 0;
    if (listPage > pages - 1) listPage = pages - 1;
    const shown = cards.slice(listPage * perPage, listPage * perPage + perPage);
    const artL = th.hasCardArt();
    const emptyArt = artL && !shown.length;
    const pagerH = pages > 1 ? 38 : 0;
    const h = 64 + Math.max(1, shown.length) * (rowH + gap) + pagerH + 14 + (emptyArt ? 58 : 0);
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(api.layout.topInset + 6, (DESIGN_H - h) / 2 - 20);
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'list:panel', x, y, w, h, noop);
    const archImg = artL && isFiled ? th.images?.[th.decorPath('archive')] : null;
    let titleX = x + 18;
    if (archImg) {
      // 档案夹标题旁的小档案袋
      clipRR(c, x + 15, y + 11, 25, 31, 5, () => drawCoverOn(c, archImg, x + 15, y + 11, 25, 31));
      titleX = x + 48;
    }
    const countTxt = th.t('game.inv.count', { n: cards.length });
    const titleTxt = isFiled ? th.t('game.strip.archive') : typeFilter ? `${th.typeName(typeFilter)} · ${countTxt}` : `${th.t('game.strip.built')} · ${countTxt}`;
    body(c, 14, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, titleTxt, w - (titleX - x) - 52), titleX, y + 26);
    const closeCx = x + w - 22;
    drawCheckBtn(c, k, closeCx, y + 24, 11, 'close');
    hit(api, 'list:close', closeCx - 14, y + 10, 28, 28, () => {
      listOpen = null;
      listPage = 0;
      host.requestRender();
    });
    if (!shown.length) {
      const emptyTxt = isFiled ? th.t('game.archive.empty') : typeFilter ? th.t('game.inv.empty') : th.t('game.built.empty');
      if (emptyArt && archImg) {
        clipRR(c, x + w / 2 - 36, y + 60, 72, 90, 10, () => drawCoverOn(c, archImg, x + w / 2 - 36, y + 60, 72, 90));
        body(c, 11.5, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'center';
        c.fillText(emptyTxt, x + w / 2, y + 168);
      } else {
        body(c, 11.5, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'center';
        c.fillText(emptyTxt, x + w / 2, y + 64 + 30);
      }
    }
    for (let i = 0; i < shown.length; i++) {
      const card = shown[i];
      const ry = y + 54 + i * (rowH + gap);
      const col = cardPal(th, card.cost.color);
      fillRRon(c, x + 14, ry, w - 28, rowH, 12, artL ? '#FFFDF9' : rgba(k.ALT, 0.94));
      strokeRRon(c, x + 14.75, ry + 0.75, w - 29.5, rowH - 1.5, 11.25, mixHex(col.main, 34, k.S), 1.3);
      if (artL) {
        drawCardThumb(c, th, k, card, x + 20, ry + 4.5, 28, 35, 5);
      } else {
        circle(c, x + 30, ry + rowH / 2, 7, col.main);
      }
      const tx = artL ? x + 56 : x + 44;
      const textMax = w - (artL ? 56 : 44) - 22 - (card.points > 0 ? 36 : 4);
      body(c, 11.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.cardName(card.id), textMax), tx, ry + 15.5);
      body(c, 9.2, 700);
      c.fillStyle = k.MUTED;
      const subTxt = th.effectText(card.effect) || `${th.levelText(card.level)} · ${th.typeName(card.type)}`;
      c.fillText(ellipsize(c, subTxt, textMax), tx, ry + 31.5);
      if (card.points > 0) {
        body(c, 10.5, 900);
        c.fillStyle = accentMid(k);
        c.textAlign = 'right';
        c.fillText(th.t('game.card.points', { n: card.points }), x + w - 22, ry + rowH / 2 + 0.4);
      }
      hit(api, `list:card:${card.id}`, x + 14, ry, w - 28, rowH, () => {
        sheet = { cardId: card.id, source: isFiled ? 'filed' : 'built' };
        host.requestRender();
      });
    }
    if (pages > 1) {
      const pw0 = 84;
      const ph = 28;
      const py2 = y + h - 14 - ph;
      drawBtn(c, k, x + 14, py2, pw0, ph, th.t('game.inv.prev'), 'ghost', listPage > 0, 10);
      hit(api, 'list:prev', x + 14, py2, pw0, ph, () => {
        if (listPage > 0) {
          listPage -= 1;
          host.requestRender();
        }
      });
      body(c, 10.2, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${listPage + 1}/${pages}`, x + w / 2, py2 + ph / 2 + 0.4);
      drawBtn(c, k, x + w - 14 - pw0, py2, pw0, ph, th.t('game.inv.next'), 'ghost', listPage < pages - 1, 10);
      hit(api, 'list:next', x + w - 14 - pw0, py2, pw0, ph, () => {
        if (listPage < pages - 1) {
          listPage += 1;
          host.requestRender();
        }
      });
    }
  }

  function drawOppDialog(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, p: ViewPlayer): void {
    const w = 330;
    const cards = p.cards || [];
    const filed = p.filed || [];
    const artO = th.hasCardArt();
    const rowH = 46;
    const gap = 6;
    const perPage = 5;
    const pages = Math.max(1, Math.ceil(cards.length / perPage));
    if (oppPage < 0) oppPage = 0;
    if (oppPage > pages - 1) oppPage = pages - 1;
    const shown = cards.slice(oppPage * perPage, oppPage * perPage + perPage);
    const pagerH = pages > 1 ? 34 : 0;
    const h = 64 + 28 + Math.max(1, shown.length) * (rowH + gap) - gap + pagerH + 54;
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(api.layout.topInset + 6, (DESIGN_H - h) / 2 - 20);
    drawPanel(c, k, x, y, w, h, 22, 22);
    hit(api, 'opp:panel', x, y, w, h, noop);
    // 关闭热区先登记；卡片行 / 翻页后登记 → 反向命中时优先响应
    hit(api, 'opp:close', x, y, w, h, () => {
      detailOpp = null;
      oppPage = 0;
      host.requestRender();
    });
    body(c, 14.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, p.name, w - 80), x + 18, y + 26);
    body(c, 11, 900);
    c.fillStyle = accentMid(k);
    c.textAlign = 'right';
    c.fillText(th.t('game.strip.points', { n: p.points }), x + w - 18, y + 26);
    // 统计行
    body(c, 10.5, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    const statLine = `${th.t('game.opp.cards', { n: cards.length })} · ${th.t('game.opp.filed', { n: p.filedCount })} · ${th.t('game.opp.gems', { n: p.gemTotal })}`;
    c.fillText(ellipsize(c, statLine, w - 36), x + 18, y + 46);
    // 对手现有爆珠（按颜色）
    const oGap = 6;
    const oChipW = (w - 36 - oGap * 3) / 4;
    for (let i = 0; i < GEM_COLOR_ORDER.length; i++) {
      const colId = GEM_COLOR_ORDER[i];
      const ccol = th.resColor(colId);
      const cnt = (p.gems && p.gems[colId]) || 0;
      const bx = x + 18 + i * (oChipW + oGap);
      const by = y + 58;
      fillRRon(c, bx, by, oChipW, 22, 11, mixHex(ccol.soft, 66, k.S));
      strokeRRon(c, bx + 0.6, by + 0.6, oChipW - 1.2, 22 - 1.2, 10.4, mixHex(ccol.main, 66, k.S), 1.1);
      drawGemBadge(c, th, colId, bx + 12, by + 11, 17);
      body(c, 9.6, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(th.resShort(colId), bx + 22, by + 11.3);
      body(c, 11, 900);
      c.fillStyle = cnt > 0 ? ccol.deep : rgba(ccol.deep, 0.55);
      c.textAlign = 'right';
      c.fillText(`×${cnt}`, bx + oChipW - 7, by + 11.3);
    }
    // 已建造列表：每行卡名 + 效果，点开看卡牌详情（触发 / 效果）
    for (let i = 0; i < shown.length; i++) {
      const card = shown[i];
      const ry = y + 92 + i * (rowH + gap);
      const col = cardPal(th, card.cost.color);
      fillRRon(c, x + 14, ry, w - 28, rowH, 11, artO ? '#FFFDF9' : rgba(k.ALT, 0.94));
      strokeRRon(c, x + 14.75, ry + 0.75, w - 29.5, rowH - 1.5, 10.25, mixHex(col.main, 30, k.S), 1.2);
      if (artO) {
        drawCardThumb(c, th, k, card, x + 20, ry + 6, 27, 34, 5);
      } else {
        circle(c, x + 28, ry + rowH / 2, 6.5, col.main);
      }
      const tx = x + (artO ? 54 : 42);
      const textMax = w - (artO ? 54 : 42) - 22 - 40;
      body(c, 11.2, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, th.cardName(card.id), textMax), tx, ry + 16);
      body(c, 9, 700);
      c.fillStyle = k.MUTED;
      const effTxt = th.effectText(card.effect) || `${th.levelText(card.level)} · ${th.typeName(card.type)}`;
      c.fillText(ellipsize(c, effTxt, textMax), tx, ry + 32);
      body(c, 10, 800);
      c.fillStyle = accentMid(k);
      c.textAlign = 'right';
      c.fillText(card.points > 0 ? th.t('game.card.points', { n: card.points }) : th.levelText(card.level), x + w - 22, ry + rowH / 2 + 0.3);
      hit(api, `opp:card:${card.id}`, x + 14, ry, w - 28, rowH, () => {
        sheet = { cardId: card.id, source: 'opponent', ownerId: p.id };
        host.requestRender();
      });
    }
    if (pages > 1) {
      const pw0 = 76;
      const ph = 26;
      const py2 = y + 92 + Math.max(1, shown.length) * (rowH + gap) - gap + 2;
      drawBtn(c, k, x + 16, py2, pw0, ph, th.t('game.inv.prev'), 'ghost', oppPage > 0, 9.6);
      hit(api, 'opp:prev', x + 16, py2, pw0, ph, () => {
        if (oppPage > 0) {
          oppPage -= 1;
          host.requestRender();
        }
      });
      body(c, 10, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${oppPage + 1}/${pages}`, x + w / 2, py2 + ph / 2 + 0.4);
      drawBtn(c, k, x + w - 16 - pw0, py2, pw0, ph, th.t('game.inv.next'), 'ghost', oppPage < pages - 1, 9.6);
      hit(api, 'opp:next', x + w - 16 - pw0, py2, pw0, ph, () => {
        if (oppPage < pages - 1) {
          oppPage += 1;
          host.requestRender();
        }
      });
    }
    const footY = y + h - 44;
    // 对手隐藏的档案：档案袋小图
    let hiddenX = x + 18;
    if (artO) {
      const archImg = th.images?.[th.decorPath('archive')];
      if (archImg) {
        clipRR(c, x + 18, footY + 2, 19, 24, 4, () => drawCoverOn(c, archImg, x + 18, footY + 2, 19, 24));
        hiddenX = x + 43;
      }
    }
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.fillText(ellipsize(c, `${th.t('game.strip.filedHidden')}：${th.t('game.hidden.sub')}（${filed.length}）`, w - (hiddenX - x) - 14), hiddenX, footY + 12);
    body(c, 9, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'right';
    c.fillText(th.t('game.opp.viewHint'), x + w - 16, footY + 12);
  }

  /* ---------- 对局记录 ---------- */

  function layoutRich(c: any, parts: RawLogPart[], maxW: number, fontSize: number): RichPart[][] {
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
        cur.push({ kind: 'icon', img: images[gtheme.resChip(part.color)] || images[gtheme.resIcon(part.color)] || null, color: gtheme.resColor(part.color).main });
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
    const ctxLog = { playerName: (pid: string) => session.playerName(pid) };
    const rows: Array<{ seq: number; lines: RichPart[][] }> = [];
    let totalH = 0;
    const evs = session.events;
    for (let i = evs.length - 1; i >= 0; i--) {
      const env = evs[i];
      const raw = gtheme.formatEvent(env as any, ctxLog);
      if (!raw.length) continue;
      const lines = layoutRich(c, raw, maxW, 11.5);
      rows.push({ seq: env.seq, lines });
      totalH += lines.length * 16 + 8;
    }
    logCache = { version: session.stateVersion, themeId: gtheme.themeId, maxW, rows, totalH };
    return { rows, totalH };
  }

  function drawLogSheet(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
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
      c.fillText(th.t('game.log.empty'), x + w / 2, ly + lh / 2);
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

  function drawExitDialog(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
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

  /* ---------- 结算页 ---------- */

  function drawResult(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi, v: GizmosPlayerView, vx: number, vy: number, vw: number, vh: number): void {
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
    const me = playerById(v, session.selfId);
    const meRow = ranks.find((r) => r.playerId === session.selfId) || ranks[0];
    const selfDisplayName = me ? me.name : session.playerName(session.selfId);
    const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
    const totalRounds = v.turn || 1;

    let y = Math.max(api.layout.topInset + 6, 46);
    const CX = 16;
    const CW = DESIGN_W - 32;

    // 标题（素材版：两侧糖珠装饰）
    const artRes = th.hasCardArt();
    if (artRes) {
      const rSugar = th.images?.[th.resIcon('red')];
      const ySugar = th.images?.[th.resIcon('yellow')];
      if (rSugar) drawContain(c, rSugar, DESIGN_W / 2 - 108, y - 2, 30, 30);
      if (ySugar) drawContain(c, ySugar, DESIGN_W / 2 + 78, y - 2, 30, 30);
    }
    body(c, 24, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.result.title'), DESIGN_W / 2, y + 14);
    body(c, 11.5, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.result.sub'), DESIGN_W / 2, y + 38);
    y += 56;

    // 本局小结卡
    const summaryH = 92;
    drawPanel(c, k, CX, y, CW, summaryH, 20, 20);
    // 素材版：右侧档案袋插画（展示本局存档）
    let summaryMaxW = CW - 32;
    if (artRes) {
      const archImg = th.images?.[th.decorPath('archive')];
      if (archImg) {
        clipRR(c, CX + CW - 74, y + 13, 54, 67, 8, () => drawCoverOn(c, archImg, CX + CW - 74, y + 13, 54, 67));
        summaryMaxW = CW - 92;
      }
    }
    body(c, 12, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.fillText(th.t('game.result.summary'), CX + 16, y + 20);
    body(c, 10.8, 700);
    c.fillStyle = k.MUTED;
    c.fillText(th.t('game.result.duration', { minutes, rounds: totalRounds }), CX + 16, y + 40);
    if (meRow) {
      const dt = meRow.details || { cards: 0, cardPoints: 0, tokens: 0, gems: 0, seat: 0 };
      const bonus = Math.max(0, meRow.score - (dt.cardPoints || 0));
      body(c, 11.2, 900);
      c.fillStyle = accentDark(k);
      c.fillText(
        ellipsize(c, th.t('game.result.line', { player: selfDisplayName, points: meRow.score, cards: dt.cardPoints || 0, bonus }), summaryMaxW),
        CX + 16,
        y + 60,
      );
      body(c, 10.2, 700);
      c.fillStyle = k.MUTED;
      c.fillText(
        ellipsize(c, th.t('game.result.detail', { cards: dt.cards || 0, filed: me ? me.filedCount : 0, tokens: dt.tokens || 0, gems: dt.gems || 0 }), summaryMaxW),
        CX + 16,
        y + 78,
      );
    }
    y += summaryH + 10;

    // 排名列表
    const rowH = 56;
    const rowGap = 8;
    for (let i = 0; i < ranks.length; i++) {
      const r = ranks[i];
      const dt = r.details || { cards: 0, cardPoints: 0, tokens: 0, gems: 0, seat: 0 };
      const isSelf = r.playerId === session.selfId;
      const isChamp = r.rank === 1;
      const rx = CX;
      const ry = y + i * (rowH + rowGap);
      fillRRon(c, rx, ry, CW, rowH, 16, isSelf ? accentSoft(k) : rgba(k.S, 0.92));
      strokeRRon(c, rx + 0.75, ry + 0.75, CW - 1.5, rowH - 1.5, 15.25, isChamp ? mixHex(k.ACCENT, 56, k.S) : mixHex(k.MUTED, 20, k.S), isChamp ? 2 : 1.5);
      // 名次圆
      circle(c, rx + 26, ry + rowH / 2, 15, isChamp ? k.ACCENT : mixHex(k.MUTED, 18, k.S));
      body(c, 13, 900);
      c.fillStyle = isChamp ? k.ON : k.TEXT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(r.rank), rx + 26, ry + rowH / 2 + 0.4);
      // 名字（冠军徽章跟在名字后面，避免压住第二行明细）
      const nameMax = isChamp ? CW - 200 : CW - 140;
      body(c, 13, 900);
      const nameTxt = ellipsize(c, session.playerName(r.playerId), nameMax);
      const nameW = c.measureText(nameTxt).width;
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(nameTxt, rx + 50, ry + 19);
      if (isChamp) {
        const champTxt = th.t('game.result.champion');
        body(c, 8.8, 900);
        const tw0 = c.measureText(champTxt).width + 12;
        const badgeX = rx + 50 + Math.min(nameW, nameMax) + 6;
        fillRRon(c, badgeX, ry + 11.5, tw0, 15, 7.5, k.ACCENT);
        c.fillStyle = k.ON;
        c.textAlign = 'center';
        c.fillText(champTxt, badgeX + tw0 / 2, ry + 19.4);
      }
      body(c, 9.8, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, th.t('game.result.detail', { cards: dt.cards || 0, filed: 0, tokens: dt.tokens || 0, gems: dt.gems || 0 }), CW - 140), rx + 50, ry + 38);
      // 分数
      body(c, 18, 900);
      c.fillStyle = isChamp ? accentMid(k) : k.TEXT;
      c.textAlign = 'right';
      c.fillText(String(r.score), rx + CW - 16, ry + rowH / 2 - 5);
      body(c, 9.2, 800);
      c.fillStyle = k.MUTED;
      c.fillText(th.scoreUnit, rx + CW - 16, ry + rowH / 2 + 13);
    }
    y += ranks.length * (rowH + rowGap) + 6;

    // 按钮
    const btnH = 44;
    const btnY = Math.min(y + (onlineSession ? 16 : 0), api.layout.usableBottom - 14 - btnH);
    if (onlineSession) {
      drawBtn(c, k, CX, btnY, CW, btnH, th.t('game.result.back'), 'primary', true, 13.5);
      hit(api, 'result:back', CX, btnY, CW, btnH, () => leaveOnlineAndExit());
      body(c, 10.2, 700);
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.fillText(th.t('game.remote.againWait'), DESIGN_W / 2, btnY - 12);
    } else {
      const bw = (CW - 10) / 2;
      drawBtn(c, k, CX, btnY, bw, btnH, th.t('game.result.again'), 'primary', true, 13);
      hit(api, 'result:again', CX, btnY, bw, btnH, () => playAgain());
      drawBtn(c, k, CX + bw + 10, btnY, bw, btnH, th.t('game.result.back'), 'ghost', true, 13);
      hit(api, 'result:back', CX + bw + 10, btnY, bw, btnH, () => host.exitToLobby());
    }
  }

  /* ====================================================================== *
   * 联机逻辑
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

  /** 联机聊天：把房间快照里的新消息写进聊天记录 + 弹幕（跳过进入对局前的历史） */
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
    if (mode === 'online-room') ensureImages();
    if (mode === 'online-room' && (room.status === 'playing' || room.status === 'ended')) {
      enterOnlineGame();
      return;
    }
    if (mode === 'game' && onlineSession) {
      if (room.status === 'waiting') {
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
    c.save();
    hit(api, 'room:block', vx, vy, vw, vh, noop);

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

    body(c, 11, 700);
    const metaLines = wrapText(c, th.t('lobby.meta'), CW - (th.hasCardArt() ? 84 : 32));
    const headerH = 14 + 26 + 2 + metaLines.length * 16 + 12;
    drawPanel(c, k, CX, y, CW, headerH, 22, 22);
    api.setDisplay(21);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.room.title'), CW - (th.hasCardArt() ? 84 : 32)), CX + 16, y + 14 + 13.5);
    if (th.hasCardArt()) {
      const redSugar = images[th.resIcon('red')];
      const yelSugar = images[th.resIcon('yellow')];
      if (redSugar) drawContain(c, redSugar, CX + CW - 76, y + 10, 34, 34);
      if (yelSugar) drawContain(c, yelSugar, CX + CW - 46, y + 18, 26, 26);
    }
    body(c, 11, 700);
    c.fillStyle = k.MUTED;
    let ty = y + 14 + 26 + 2;
    for (const ln of metaLines) {
      c.fillText(ln, CX + 16, ty + 8);
      ty += 16;
    }
    y += headerH + 8;

    const ROW_H = 40;
    const ROW_GAP = 5;
    const PAD = 12;
    const rowX = CX + 12;
    const rowW = CW - 24;
    const seatRows = 1 + roomBots.length;
    const seatListH = seatRows * ROW_H + (seatRows - 1) * ROW_GAP;
    const hasAdd = roomBots.length < 3;
    const addBlockH = hasAdd ? ROW_GAP + 36 : 0;
    body(c, 10.2, 700);
    const hintLines = wrapText(c, th.t('game.room.hostHint'), rowW);
    const inviteH = 34;
    const seatsH = PAD + 18 + 6 + seatListH + addBlockH + 8 + inviteH + 4 + hintLines.length * 14 + PAD;
    drawPanel(c, k, CX, y, CW, seatsH, 22, 22);

    const iy = y + PAD;
    body(c, 11.5, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: roomBots.length + 1, max: 4 }), CX + 14, iy + 9);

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
      const w0 = tw + 13;
      fillRRon(c, x0, yc - 9, w0, 18, 9, primary ? k.PRIMARY : mixHex(k.ACCENT, 24, k.S));
      c.fillStyle = primary ? k.ON : accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x0 + w0 / 2, yc + 0.3);
      return w0;
    };

    const ar = 14;
    let ry = iy + 18 + 6;
    drawRowBg(ry, ROW_H);
    let acy0 = ry + ROW_H / 2;
    drawAvatarCircle(rowX + 8 + ar, acy0, ar, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : '', selfName, accentSoft(k), accentDark(k));
    body(c, 12.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const selfNameShown = ellipsize(c, selfName, rowW - (8 + ar * 2 + 10) - 112);
    c.fillText(selfNameShown, rowX + 8 + ar * 2 + 10, acy0 + 0.3);
    let tagX = rowX + 8 + ar * 2 + 10 + c.measureText(selfNameShown).width + 8;
    tagX += drawTag(tagX, acy0, th.t('game.room.host'), true) + 6;
    drawTag(tagX, acy0, th.t('game.you'), false);
    ry += ROW_H + ROW_GAP;

    for (let i = 0; i < roomBots.length; i++) {
      const bname = roomBots[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry, ROW_H);
      drawAvatarCircle(rowX + 8 + ar, yc, ar, '', bname, th.resColor(GEM_COLOR_ORDER[i % GEM_COLOR_ORDER.length]).soft, accentDark(k));
      body(c, 12.5, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nameShown = ellipsize(c, bname, rowW - (8 + ar * 2 + 10) - 130);
      c.fillText(nameShown, rowX + 8 + ar * 2 + 10, yc + 0.3);
      drawTag(rowX + 8 + ar * 2 + 10 + c.measureText(nameShown).width + 8, yc, th.t('game.room.bot'), false);
      body(c, 10.2, 800);
      const rmTxt = th.t('game.room.removeBot');
      const rmW = Math.max(42, c.measureText(rmTxt).width + 20);
      const rmX = rowX + rowW - 8 - rmW;
      const rmY = ry + (ROW_H - 26) / 2;
      drawBtn(c, k, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10.2);
      hit(api, `room:removeBot:${i}`, rmX, rmY, rmW, 26, () => removeRoomBot(i));
      ry += ROW_H + ROW_GAP;
    }

    if (hasAdd) {
      const yc = ry + 36 / 2;
      drawRowBg(ry, 36, true);
      body(c, 11.2, 900);
      const addTxt = th.t('game.room.addBot');
      const addW = 17 + c.measureText(addTxt).width;
      const sx0 = rowX + (rowW - addW) / 2;
      drawIconOn(c, 'plus', sx0 + 5, yc, 13, accentDark(k));
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(addTxt, sx0 + 17, yc + 0.3);
      hit(api, 'room:addBot', rowX, ry, rowW, 36, () => addRoomBot());
    }

    let by = iy + 18 + 6 + seatListH + addBlockH + 8;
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
    hit(api, 'room:invite', rowX, by, rowW, inviteH, () => doInvite());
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

    // 配置卡片：AI 难度 + 每回合时间
    const CFG_PAD = 12;
    const ROW_LABEL = 18;
    const SEG_H = 32;
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 8 + ROW_LABEL + 6 + SEG_H + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;
    const segRow = (label: string, labels: string[], selectedIdx: number, idPrefix: string, values: Array<string | number>, onPick: (v: any) => void): void => {
      body(c, 11.2, 900);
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
        body(c, 11.2, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, labels[i], cw - 6), x0 + cw / 2, cy + SEG_H / 2 + 0.4);
        hit(api, `${idPrefix}:${values[i]}`, x0, cy, cw, SEG_H, () => onPick(values[i]));
      }
      cy += SEG_H + 8;
    };
    segRow(
      th.t('game.room.configDifficulty'),
      DIFF_OPTIONS.map((d) => th.t(`game.room.difficulty.${d}`)),
      Math.max(0, DIFF_OPTIONS.indexOf(roomDifficulty)),
      'room:difficulty',
      DIFF_OPTIONS,
      (d) => {
        roomDifficulty = String(d);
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
        roomTimeout = Number(sec);
        host.requestRender();
      },
    );

    const canStart = roomBots.length >= 1;
    const footH = 44;
    const btnY = Math.max(y + cfgH + 10, api.layout.usableBottom - 12 - footH);
    const footX = 18;
    const footW = DESIGN_W - 36;
    drawBtn(c, k, footX, btnY, footW, footH, canStart ? th.t('game.room.start') : th.t('game.room.needMore'), 'primary', canStart, 14);
    hit(api, 'room:start', footX, btnY, footW, footH, () => {
      if (roomBots.length >= 1) startRoomGame();
      else showToast(th.t('game.room.needMore'));
    });
    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /* ====================================================================== *
   * 联机房间页（整屏）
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
    const timeoutOptions: number[] = Array.isArray(opts.turnTimeoutSeconds) && opts.turnTimeoutSeconds.length ? opts.turnTimeoutSeconds.slice() : TIMEOUT_OPTIONS;
    const diffOptions: string[] = Array.isArray(opts.difficulty) && opts.difficulty.length ? opts.difficulty.slice() : DIFF_OPTIONS;
    const timeout = Number(cfg.turnTimeoutSeconds) || 120;
    const difficulty = String(cfg.difficulty || 'normal');
    const selfMember = members.find((m: any) => m.isSelf) || null;
    const allReady = members.every((m: any) => m.isBot || m.isHost || m.ready);
    const canStart = members.length >= minPlayers && allReady && room.status !== 'playing';
    c.save();
    hit(api, 'online:block', vx, vy, vw, vh, noop);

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
    const PAD = 12;
    const rowX = CX + 12;
    const rowW = CW - 24;
    let y = tb.y + 44 + 8;

    // 房号卡片
    const codeH = 96;
    drawPanel(c, k, CX, y, CW, codeH, 22, 22);
    body(c, 10.5, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.remote.codeLabel'), CX + 16, y + 18);
    api.setDisplay(30);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const codeStr = String(onlineCode || room.code || '').replace(/(\d{3})(\d{3})/, '$1 $2');
    c.fillText(codeStr, CX + 16, y + 46);
    body(c, 10, 700);
    c.fillStyle = k.MUTED;
    const statusLine = th.t('game.room.members', { n: members.length, max: maxPlayers }) + ' · ' + th.t(isHost ? 'game.remote.statusHost' : 'game.remote.statusGuest');
    c.fillText(ellipsize(c, statusLine, 150), CX + 16, y + 76);
    const btnW2 = 92;
    const btnX2 = CX + CW - 14 - btnW2;
    drawBtn(c, k, btnX2, y + 14, btnW2, 30, th.t('game.remote.copy'), 'ghost', true, 11);
    hit(api, 'online:copy', btnX2, y + 14, btnW2, 30, () => copyRoomCode());
    drawBtn(c, k, btnX2, y + 52, btnW2, 30, th.t('game.remote.share'), 'soft', true, 11);
    hit(api, 'online:share', btnX2, y + 52, btnW2, 30, () => shareRoomCode());
    y += codeH + 8;

    // 席位卡片
    const ROW_H = 40;
    const ROW_GAP = 5;
    const ar = 14;
    const hasEmpty = members.length < maxPlayers;
    const emptyH = hasEmpty ? ROW_GAP + 36 : 0;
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
    const drawAvatarCircle = (cx0: number, cy0: number, r: number, imgPath: string, name: string, soft: string, main: string): void => {
      const img = imgPath ? images[imgPath] : null;
      c.save();
      c.beginPath();
      c.arc(cx0, cy0, r, 0, Math.PI * 2);
      c.fillStyle = soft;
      c.fill();
      c.clip();
      if (!img || !drawContain(c, img, cx0 - r, cy0 - r, r * 2, r * 2)) {
        body(c, 12.5, 900);
        c.fillStyle = main;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(Array.from(name || '?')[0] || '?', cx0, cy0 + 0.5);
      }
      c.restore();
      circle(c, cx0, cy0, r, undefined, mixHex(k.MUTED, 18, k.S), 1.5);
    };
    const drawTag = (x0: number, yc: number, text: string, primary: boolean): number => {
      body(c, 9.4, 800);
      const tw = c.measureText(text).width;
      const w0 = tw + 12;
      fillRRon(c, x0, yc - 8.5, w0, 17, 8.5, primary ? k.PRIMARY : mixHex(k.ACCENT, 24, k.S));
      c.fillStyle = primary ? k.ON : accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x0 + w0 / 2, yc + 0.3);
      return w0;
    };

    let ry = iy + 18 + 6;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const yc = ry + ROW_H / 2;
      drawRowBg(ry, ROW_H);
      const avImgPath = m.avatar && /^[a-z]+$/.test(m.avatar) ? `images/avatars/${m.avatar}.png` : '';
      drawAvatarCircle(rowX + 8 + ar, yc, ar, avImgPath, m.nickname, accentSoft(k), accentDark(k));
      const showRemove = isHost && m.isBot;
      let rightLimit = rowX + rowW - 8;
      if (showRemove) {
        body(c, 10, 800);
        const rmTxt = th.t('game.room.removeBot');
        const rmW = Math.max(40, c.measureText(rmTxt).width + 18);
        const rmX = rowX + rowW - 8 - rmW;
        const rmY = ry + (ROW_H - 26) / 2;
        drawBtn(c, k, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10);
        hit(api, `online:removeBot:${m.pid}`, rmX, rmY, rmW, 26, () => onlineAction('removeBot', { pid: m.pid }));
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
      const nameMax = Math.max(40, rightLimit - nx - tagsW - (tags.length ? 6 : 0));
      body(c, 12.2, 900);
      const nameShown = ellipsize(c, String(m.nickname || ''), nameMax);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(nameShown, nx, yc + 0.3);
      let tagX = nx + c.measureText(nameShown).width + 6;
      for (let ti = 0; ti < tags.length; ti++) {
        if (tagX + tagWidths[ti] > rightLimit) break;
        tagX += drawTag(tagX, yc, tags[ti].text, tags[ti].primary) + 4;
      }
      ry += ROW_H + ROW_GAP;
    }

    if (hasEmpty) {
      const yc = ry + 18;
      drawRowBg(ry, 36, true);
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
        hit(api, 'online:addBot', rowX, ry, rowW, 36, () => {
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

    // 配置卡片：AI 难度 + 每回合时间（房主可改）
    const CFG_PAD = 10;
    const ROW_LABEL = 16;
    const SEG_H = 30;
    const cfgH = CFG_PAD + ROW_LABEL + 5 + SEG_H + 6 + ROW_LABEL + 5 + SEG_H + CFG_PAD;
    drawPanel(c, k, CX, y, CW, cfgH, 22, 22);
    let cy = y + CFG_PAD;
    const segRow = (label: string, labels: string[], selectedIdx: number, idPrefix: string, values: Array<string | number>, key: string, readOnly: boolean): void => {
      body(c, 11, 900);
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
      cy += ROW_LABEL + 5;
      const sx0 = CX + 14;
      const sw = CW - 28;
      const gap = 6;
      const n = labels.length;
      const cw = (sw - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const x0 = sx0 + i * (cw + gap);
        const on = i === selectedIdx;
        if (on) {
          if (!readOnly) hardRR(c, x0, cy, cw, SEG_H, 11, 2, mixHex(k.PRIMARY, 62, '#000000'));
          fillRRon(c, x0, cy, cw, SEG_H, 11, k.PRIMARY);
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 10.25, 'rgba(255,255,255,0.55)', 1.5);
          c.fillStyle = k.ON;
        } else {
          fillRRon(c, x0, cy, cw, SEG_H, 11, rgba(k.ALT, 0.96));
          strokeRRon(c, x0 + 0.75, cy + 0.75, cw - 1.5, SEG_H - 1.5, 10.25, mixHex(k.MUTED, 22, k.ALT), 1.5);
          c.fillStyle = readOnly ? k.MUTED : k.TEXT;
        }
        body(c, 11, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, labels[i], cw - 6), x0 + cw / 2, cy + SEG_H / 2 + 0.4);
        if (!readOnly) {
          hit(api, `${idPrefix}:${values[i]}`, x0, cy, cw, SEG_H, () => onlineAction('updateRoomConfig', { config: { [key]: values[i] } }));
        }
      }
      cy += SEG_H + 6;
    };
    segRow(
      th.t('game.room.configDifficulty'),
      diffOptions.map((d) => th.t(`game.room.difficulty.${d}`)),
      Math.max(0, diffOptions.indexOf(difficulty)),
      'online:difficulty',
      diffOptions,
      'difficulty',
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

    const footH = 44;
    const btnY = Math.max(y + cfgH + 8, api.layout.usableBottom - 12 - footH);
    const footX = 18;
    const footW = DESIGN_W - 36;
    if (isHost) {
      const label = canStart ? th.t('game.room.start') : members.length < minPlayers ? th.t('game.room.needMore') : th.t('game.remote.waitReady');
      drawBtn(c, k, footX, btnY, footW, footH, label, 'primary', canStart, 14);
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
      drawBtn(c, k, footX, btnY, footW, footH, label, readyOn ? 'ghost' : 'primary', true, 14);
      hit(api, 'online:ready', footX, btnY, footW, footH, () => onlineAction('readyRoom', { ready: !readyOn }));
    }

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
   * 局内聊天面板 + 弹幕 + 托管横条
   * ====================================================================== */

  function drawChatPanel(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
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

  function drawAutoBar(c: any, th: GizmosTheme, k: Tok, api: GameSlotApi): void {
    const tk = api.layout.ticker;
    const cy = tk.y + tk.h / 2;
    fillRRon(c, tk.x, tk.y, tk.w, tk.h, tk.h / 2, mixHex(k.ACCENT, 34, k.S));
    strokeRRon(c, tk.x + 0.75, tk.y + 0.75, tk.w - 1.5, tk.h - 1.5, tk.h / 2 - 0.75, mixHex(k.ACCENT, 62, k.S), 1.5);
    hit(api, 'auto:bar', tk.x, tk.y, tk.w, tk.h, noop);
    circle(c, tk.x + 18, cy, 10, mixHex(k.ACCENT, 22, k.S), mixHex(k.ACCENT, 50, k.S), 1.5);
    drawIconOn(c, 'sparkle', tk.x + 18, cy, 11, accentDark(k));
    body(c, 11, 900);
    const btnTxt = th.t('game.auto.back');
    const btnW = Math.max(62, c.measureText(btnTxt).width + 26);
    const btnH = 24;
    const btnX = tk.x + tk.w - 4 - btnW;
    const btnY = cy - btnH / 2;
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
   * renderOverlay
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
    if (!v || !Array.isArray(v.players)) {
      c.restore();
      return;
    }
    const me = playerById(v, session.selfId);
    const myTurn = session.isSelfTurn();
    const phase = v.phase;
    const showResearch = myTurn && phase === 'research';
    const showChoose = myTurn && phase === 'choose-color';
    const showExtraFile = myTurn && phase === 'extra-file';
    const showExtraResearch = myTurn && phase === 'extra-research';
    const showExtraPick = myTurn && phase === 'extra-pick';
    const showFreeBuild = myTurn && phase === 'free-build';
    const autoBarNow = autoPilot;
    const anyModal =
      autoBarNow || showResearch || showChoose || showExtraFile || showExtraResearch || showExtraPick || showFreeBuild || !!sheet || researchPickOpen || !!listOpen || logOpen || exitOpen || chatOpen || !!detailOpp;

    if (!anyModal) {
      const tk = api.layout.ticker;
      hit(api, 'ticker', tk.x, tk.y, tk.w, tk.h, () => {
        logOpen = true;
        logScroll = 0;
        logDrag = null;
        host.requestRender();
      });
      if (v.phase !== 'ended') {
        api.setBody(10.5, 900);
        const cr = shellTickerButtonRect(c, gtheme.t('game.chat.entry'), api.layout);
        hit(api, 'chat:open', cr.x - 2, cr.y - 3, cr.w + 4, cr.h + 6, () => toggleChat());
      }
      const ps = api.layout.players;
      const opps = v.players.filter((p) => p.id !== session.selfId);
      if (ps.h > 0 && opps.length) {
        const n = opps.length;
        const gap = 6;
        const cardW = (DESIGN_W - 20 - (n - 1) * gap) / n;
        for (let i = 0; i < n; i++) {
          const p = opps[i];
          hit(api, `opp:${p.id}`, 10 + i * (cardW + gap), ps.y, cardW, ps.h, () => {
            detailOpp = p.id;
            oppPage = 0;
            host.requestRender();
          });
        }
      }
    }

    let autoBarShown = false;
    if (showChoose) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawChooseColor(c, th, k, api);
    } else if (showExtraFile) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawExtraFile(c, th, k, api);
    } else if (showExtraResearch) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawLevelPicker(c, th, k, api, 'extra-research');
    } else if (showExtraPick) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawExtraPick(c, th, k, api);
    } else if (showFreeBuild) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawFreeBuild(c, th, k, api);
    } else if (sheet) {
      const info = findSheetCard(sheet);
      if (!info.card) {
        sheet = null;
      } else {
        drawScrim(c, k, vx, vy, vw, vh);
        hit(api, 'scrim', vx, vy, vw, vh, () => {
          sheet = null;
          host.requestRender();
        });
        drawSheet(c, th, k, api, sheet, info.card);
      }
    } else if (showResearch) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, noop);
      drawResearchView(c, th, k, api);
    } else if (researchPickOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        researchPickOpen = false;
        host.requestRender();
      });
      drawLevelPicker(c, th, k, api, 'research');
    } else if (listOpen) {
      drawScrim(c, k, vx, vy, vw, vh);
      hit(api, 'scrim', vx, vy, vw, vh, () => {
        listOpen = null;
        host.requestRender();
      });
      drawListPanel(c, th, k, api);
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
    } else if (detailOpp) {
      const p = playerById(v, detailOpp);
      if (p) {
        drawScrim(c, k, vx, vy, vw, vh);
        hit(api, 'scrim', vx, vy, vw, vh, () => {
          detailOpp = null;
          host.requestRender();
        });
        drawOppDialog(c, th, k, api, p);
      } else {
        detailOpp = null;
      }
    }
    void me;
    if (!chatOpen) drawDanmaku(c, api, k);
    if (toast) drawToast(c, k, toast.msg, api.layout, autoBarShown ? api.layout.ticker.y - 6 : undefined);
    c.restore();
  }

  /* ====================================================================== *
   * 调试快照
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
      return {
        themeId: gtheme.themeId,
        mode,
        online: onlineDebug(),
        ended: false,
        myTurn: false,
        stateVersion: session.stateVersion,
        ui: { toast: toast ? toast.msg : null, sheet, logOpen, exitOpen, researchPickOpen, listOpen, detailOpp },
        hits: debugHits.slice(),
      };
    }
    const v = session.view;
    const me = playerById(v, session.selfId);
    return {
      themeId: gtheme.themeId,
      mode,
      online: onlineDebug(),
      room: {
        bots: roomBots.slice(),
        players: roomBots.length + 1,
        maxPlayers: 4,
        turnTimeoutSeconds: roomTimeout,
        difficulty: roomDifficulty,
        canStart: roomBots.length >= 1,
        timeoutOptions: TIMEOUT_OPTIONS.slice(),
        difficultyOptions: DIFF_OPTIONS.slice(),
      },
      phase: v.phase,
      turn: v.turn,
      config: { ...v.config },
      ended: session.ended,
      stateVersion: session.stateVersion,
      myTurn: session.isSelfTurn(),
      isBotTurn: session.isBotTurn(),
      currentId: v.currentId,
      currentSeat: v.currentSeat,
      endBy: v.endBy,
      remainingTurns: v.remainingTurns,
      seed: session.seed,
      startedAt: session.startedAt,
      players: session.players.map((p) => ({ ...p })),
      me,
      gemsSelf: me ? { ...me.gems } : null,
      gemsByPlayer: v.players.reduce((acc: Record<string, Record<string, number>>, p) => {
        acc[p.id] = { ...p.gems };
        return acc;
      }, {}),
      view: {
        display: v.display,
        gemPool: v.gemPool,
        deckCounts: v.deckCounts,
        researchLevel: v.researchLevel,
        researchPool: v.researchPool,
        researchIsExtra: v.researchIsExtra,
        pendingColors: v.pendingColors,
        pendingPicks: v.pendingPicks,
        pendingExtraCount: v.pendingExtraCount,
        triggered: v.triggered,
        buildOptions: v.buildOptions,
        rankings: v.rankings,
      },
      rankings: session.rankings,
      events: session.events.map((e) => ({ seq: e.seq, event: e.event })),
      ui: {
        sheet,
        researchPickOpen,
        listOpen,
        detailOpp,
        logOpen,
        logScroll,
        logMaxScroll,
        exitOpen,
        toast: toast ? toast.msg : null,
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
      gtheme = new GizmosTheme(themeId);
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

  gtheme.images = images;
  readyPromise = ensureImages();
  if (DEBUG) {
    (bghScope as any).__bghGizmosDebug = {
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
    onlineSession = new OnlineGizmosSession({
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
