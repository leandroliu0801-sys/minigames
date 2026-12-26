/**
 * S11 · island（喵喵庄园 / 波多黎各，对应官方 Puerto Rico 规则）单机 + 联机对局渲染器（分包内，整屏自绘）
 *
 *   room        ：开局准备页（人数 2-4、每回合时间、邀请、开始）
 *   online-room ：联机房间页（房号/席位/时间配置/开始或准备/离开确认）
 *   game        ：花边顶栏（头像·值日总督·金币·倒计时·菜单）→ 四页签（玩家/庄园/店铺/甜品）
 *                 → 可上下滑动的页签内容 → 行动提示条 + 主按钮 → 底栏（玩法速览｜主按钮｜对局记录）
 *                 → 弹层（玩法速览 / 对局记录 / 店铺详情 / 玩家档案 / 菜单 / 离开 / 聊天）→ 结算页
 *
 * 对局状态由 session.ts（本地 island-core，官方规则）或 online.ts（云函数权威）推进，渲染器不关心差异。
 * 所有玩家可见文案来自当前主题词表（ISLAND_THEME_DATA）；设计坐标 390×844。
 */
import {
  BUILDINGS,
  BUILDING_IDS,
  CITY_SPACES,
  GOOD_IDS,
  GOOD_PRICE,
  ISLAND_SPACES,
  PLANTATION_IDS,
  ROLE_IDS,
  TRADING_HOUSE_CAPACITY,
  islandCorePlugin,
  type BuildingId,
  type GoodId,
  type IslandAction,
  type IslandConfig,
  type IslandHints,
  type IslandPlayerView,
  type IslandPlayerViewEntry,
  type IslandTileId,
  type Phase,
  type RankingEntry,
  type RoleId,
} from '@boardgame/island-core';
import type {
  GameLaunchContext,
  GameMountHost,
  GameRendererInstance,
  GameShellLayout,
  GameShellModel,
  GameSlotApi,
} from '../../platform/game-shell.ts';
import { IslandTheme, defaultBotNamesFor } from './theme.ts';
import { createIslandSession, type IslandSessionLike } from './session.ts';
import { OnlineIslandSession, ROOM_ERROR_KEYS, isEngineErrorCode } from './online.ts';
import { mergeIncomingRoom, roomSig } from '../../online/room-sync.ts';
import { drawRulesBook, type RulesCtx } from '../../platform/rules-book.ts';
import { fullRulesFor, rulesModeOf } from '../../platform/rules-data.ts';
import { drawOnlineRoomScene, type RoomCfgRow } from '../../online/room-scene.ts';
import {
  DESIGN_H,
  DESIGN_W,
  body,
  circle,
  clipRR,
  drawAvatar,
  drawBg,
  drawBook,
  drawBtn,
  drawCard,
  drawCoin,
  drawContain,
  drawCrown,
  drawIconOn,
  drawInfo,
  drawLogIcon,
  drawMainBtn,
  drawPic,
  drawPill,
  drawScrim,
  drawSegRow,
  drawStar,
  drawTagChip,
  drawWorker,
  ellipsize,
  fillRRon,
  FONT_SANS,
  FONT_SERIF,
  formatClock,
  hardRR,
  mixHex,
  palOf,
  rgba,
  rrPathOn,
  strokeRRon,
  wrapText,
  type Pal,
} from './ui.ts';

const CHAT_MAX = 30;
const CHAT_LOG_MAX = 40;
const CHAT_DANMAKU_LIFE = 5200;
const CHAT_COOLDOWN_MS = 5000;

const bghScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
const DEBUG = !!(bghScope && bghScope.__BGH_TEST__);

type TabId = 'players' | 'island' | 'city' | 'goods';
const TAB_IDS: TabId[] = ['players', 'island', 'city', 'goods'];

type Overlay =
  | { kind: 'rules' }
  | { kind: 'log' }
  | { kind: 'building'; id: BuildingId }
  | { kind: 'player'; id: string }
  | { kind: 'menu' }
  | { kind: 'exit' }
  | { kind: 'chat' }
  | null;
type Rect = { x: number; y: number; w: number; h: number };
type DebugHit = { id: string; x: number; y: number; w: number; h: number };
type TapZone = { id: string; x: number; y: number; w: number; h: number; fn: () => void };
type LoadSel = { kind: 'ship' | 'wharf'; good: GoodId; shipIndex?: number };
type Selection = { role: RoleId | null; tile: IslandTileId | null; build: BuildingId | null; sell: GoodId | null; extra: GoodId | null; load: LoadSel | null };
type BtnSpec = { label: string; enabled: boolean; waiting?: boolean; confirm?: boolean; onClick?: () => void };
type ActionBarSpec = { main: BtnSpec; secondary?: BtnSpec; hint: string; onMain: () => void; onSecondary?: () => void };
type MayorAlloc = { plantations: Record<string, number>; quarries: number; buildings: Record<string, number> };
type EndRisk = { kind: 'city12' } | { kind: 'vp_pool'; n: number } | { kind: 'colonists'; supply: number; need: number };
type PendingEnd = { action: IslandAction; risks: EndRisk[] };

function emptySel(): Selection {
  return { role: null, tile: null, build: null, sell: null, extra: null, load: null };
}

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

/** 已物化资产里的图片是否就绪（用于绘制） */
function pickAsset(th: IslandTheme, images: Record<string, any>, path: string): any {
  return path ? images[path] : null;
}

export function createIslandRenderer(host: GameMountHost): GameRendererInstance {
  const images: Record<string, any> = {};
  let gtheme = new IslandTheme(host.getThemeId());
  gtheme.images = images;
  let loadToken = 0;
  let readyPromise: Promise<void> = Promise.resolve();
  let disposed = false;
  const pal = (): Pal => palOf(gtheme);
  /** S11：顶部右侧为微信胶囊让出的宽度（设计 px；无胶囊/取不到为 0） */
  const capRDesign = (): number => {
    try {
      const n = host.getCapsuleRightDesign ? host.getCapsuleRightDesign() : 0;
      return typeof n === 'number' && isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  };

  const profile = host.getProfile();
  const selfName = (profile.nickname || '').trim() || gtheme.t('game.you');
  /** room = 单机准备页；game = 对局中；online-room = 云房间等候页 */
  let mode: 'room' | 'game' | 'online-room' = 'room';

  const roomBotPool = (): string[] => defaultBotNamesFor(gtheme);
  const META_OPTS = (((islandCorePlugin as any).meta || {}).configOptions || {}) as { turnTimeoutSeconds?: number[]; difficulty?: string[] };
  const TIMEOUT_OPTIONS: number[] = Array.isArray(META_OPTS.turnTimeoutSeconds) && META_OPTS.turnTimeoutSeconds.length
    ? META_OPTS.turnTimeoutSeconds.slice()
    : [60, 120, 180, 300];
  const DIFF_OPTIONS: string[] = Array.isArray(META_OPTS.difficulty) && META_OPTS.difficulty.length ? META_OPTS.difficulty.slice() : ['easy', 'normal', 'hard'];

  let roomBots: string[] = roomBotPool().slice(0, 1);
  let roomTimeout = 120;
  let roomDifficulty = 'normal';
  let roomScroll = 0;
  let roomScrollMax = 0;
  let roomDragStart: { y: number; scroll: number } | null = null;

  let session: IslandSessionLike = createIslandSession({
    selfName,
    botNames: roomBots.slice(),
    playerCount: roomBots.length + 1,
    config: { turnTimeoutSeconds: 120 },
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
  let onlineSession: OnlineIslandSession | null = null;
  let onlinePollTimer: any = 0;
  let onlineSyncing = false;
  let onlineBusy = false;
  let onlineLeaveOpen = false;
  /** S12 围坐房间页：房间设置抽屉是否展开 */
  let roomCfgOpen = false;
  /** 波多黎各：房间内「选一位角色来扮演」抽屉是否展开 */
  let avatarPickerOpen = false;
  let onlineNetWarned = false;
  /** 连续 sync 失败次数：偶发一次超时先不打扰玩家，连续失败才提示（避免「网络开小差」刷屏） */
  let onlineSyncFails = 0;
  let onlineExpireSyncAt = 0;
  let onlineChatSeen = -1;
  /** 房间配置更新排队（连续点时间 / 难度时不丢点击，逐个合并后发送） */
  let onlineConfigQueue: Record<string, any> | null = null;
  /** 最近一次成功收到服务器回包的时间：用于判断是否曾经掉线超过宽限（15s），回包时提示被托管 */
  let onlineLastOkAt = 0;
  /** 本人提交 move 后的保护期：期间到达的「自己的事件」视为本人操作，不误报为托管代走 */
  let onlineSelfMoveUntil = 0;

  /* ---------- 波多黎各「扮演角色」头像（房间内自选，不跟随全局头像） ---------- */
  type IslandAvatarKey = 'me' | 'captain' | 'merchant' | 'artisan';
  const ISLAND_AVATAR_ITEMS: Array<{ id: string; key: IslandAvatarKey; nameKey: string }> = [
    { id: 'island_farmer', key: 'me', nameKey: 'game.room.avatar.farmer' },
    { id: 'island_captain', key: 'captain', nameKey: 'game.room.avatar.captain' },
    { id: 'island_merchant', key: 'merchant', nameKey: 'game.room.avatar.merchant' },
    { id: 'island_artisan', key: 'artisan', nameKey: 'game.room.avatar.artisan' },
  ];
  const ISLAND_AVATAR_ART: Record<string, IslandAvatarKey> = {
    island_farmer: 'me',
    island_captain: 'captain',
    island_merchant: 'merchant',
    island_artisan: 'artisan',
  };
  /** 成员头像字段 → 扮演角色立绘 key（不是自选角色值则返回空串） */
  function avatarArtKeyOf(avatar: any): IslandAvatarKey | '' {
    const k = ISLAND_AVATAR_ART[String(avatar || '')];
    return k || '';
  }
  /** 按座位取头像立绘：联机房间里优先用该成员选好的扮演角色；单机 / 机器人 / 未选时按座位号默认 */
  function seatAvatarArt(seat: number): string {
    const m = onlineMembers().find((x: any) => x && Number(x.seat) === Number(seat));
    const k = m ? avatarArtKeyOf(m.avatar) : '';
    return k ? gtheme.avatarArtByKey(k) : gtheme.avatarArt(seat);
  }

  /* ---------- 交互状态 ---------- */
  let overlay: Overlay = null;
  let tab: TabId = 'players';
  const tabScroll: Record<TabId, number> = { players: 0, island: 0, city: 0, goods: 0 };
  const tabScrollMax: Record<TabId, number> = { players: 0, island: 0, city: 0, goods: 0 };
  let contentDrag: { y: number; scroll: number; tab: TabId } | null = null;
  let contentRect: Rect | null = null;
  let sel: Selection = emptySel();
  /* ---------- 决策抽屉（仿 web 版：每个决策点自动切页签 + 底部上浮抽屉） ---------- */
  let drawerOpen = false;
  let drawerScroll = 0;
  let drawerMaxScroll = 0;
  let drawerDrag: { y: number; scroll: number } | null = null;
  /** 抽屉内容量高缓存：内容未变化时复用上次量高结果，避免每帧离屏把抽屉内容重画一遍 */
  let drawerMeasure: { sig: string; h: number } | null = null;
  /** 弹层/抽屉面板（含大范围投影、底纹、缝线）静态缓存：每帧直接贴图，不再重复做 shadowBlur */
  const panelCache: Array<{ key: string; canvas: any; pad: number }> = [];
  const PANEL_PAD = 44;
  let offscreenBlocked = false;

  function makeOffscreen(w: number, h: number): { canvas: any; ctx: any } | null {
    if (offscreenBlocked) return null;
    try {
      const wAny: any = typeof wx !== 'undefined' ? (wx as any) : null;
      if (!wAny || typeof wAny.createOffscreenCanvas !== 'function') {
        offscreenBlocked = true;
        return null;
      }
      const cv = wAny.createOffscreenCanvas({ type: '2d', width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
      if (!cv || typeof cv.getContext !== 'function') {
        offscreenBlocked = true;
        return null;
      }
      const g = cv.getContext('2d');
      if (!g) {
        offscreenBlocked = true;
        return null;
      }
      return { canvas: cv, ctx: g };
    } catch (e) {
      offscreenBlocked = true;
      return null;
    }
  }
  let drawerRect: Rect | null = null;
  let lastDecisionKey = '';
  let alloc: MayorAlloc | null = null;
  let keepKinds: GoodId[] = [];
  let windroseGood: GoodId | null = null;
  let confirmKey: string | null = null;
  let confirmTimer: any = 0;
  let lockedSeq: number | null = null;
  let lockedTimer: any = 0;
  let pendingEnd: PendingEnd | null = null;
  /** 职业详情的当前查看对象（选择职业抽屉内：null=圆形职业网格；role=该职业详情面板） */
  let roleDetail: RoleId | null = null;
  let resultScroll = 0;
  let resultMaxScroll = 0;
  let resultDrag: { y: number; scroll: number } | null = null;
  let banner: { text: string; until: number } | null = null;
  let bannerTimer: any = 0;
  type NoticeKind = 'round' | 'phase' | 'event' | 'turn' | 'myturn';
  type NoticeItem = { kind: NoticeKind; text: string; sub?: string; dur: number };
  let noticeQueue: NoticeItem[] = [];
  let notice: (NoticeItem & { until: number }) | null = null;
  let noticeTimer: any = 0;
  let lastNoticePhase: Phase | null = null;
  let lastNoticeActor: string | null = null;
  let lastNoticeRound = 0;
  let lastEventSeq = -1;
  let lastVersion = -1;
  let lastEndTriggered = false;
  let lastEnded = false;
  let toast: { msg: string; until: number } | null = null;
  let toastTimer: any = 0;
  let aiTimer: any = 0;
  let aiRetries = 0;
  let lastFrame: { s: number; ox: number; oy: number } = { s: 1, ox: 0, oy: 0 };
  let debugHits: DebugHit[] = [];
  let tapZones: TapZone[] = [];
  /** 抽屉内容「量高」预演时抑制热区收集（避免重复注册点击区 / 调试命中） */
  let suppressHit = false;
  let logScroll = 0;
  let logMaxScroll = 0;
  let logDrag: { y: number; scroll: number } | null = null;
  let logCache: { version: number; themeId: string; lines: Array<{ text: string; head: boolean }>; totalH: number } | null = null;
  let rulesScroll = 0;
  let rulesMaxScroll = 0;
  let rulesDrag: { y: number; scroll: number } | null = null;
  let rulesPage = 0;
  let rulesViewTop = 0;
  let rulesViewBottom = 0;
  let playerScroll = 0;
  let playerMaxScroll = 0;
  let playerDrag: { y: number; scroll: number } | null = null;
  let playerSheetId = '';

  /* ---------- 局内聊天 + 弹幕 ---------- */
  type ChatMsg = { id: number; pid: string; name: string; text: string; self: boolean };
  type Danmaku = { id: number; name: string; text: string; self: boolean; t0: number; lane: number; dur: number };
  let chatLog: ChatMsg[] = [];
  let chatDraft = '';
  let chatKbOpen = false;
  let chatSeq = 0;
  let botChatCount = 0;
  let chatCooldownUntil = 0;
  let chatUnread = 0;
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
  // 托管中拦截「会替玩家做决定」的动作；查看类入口（规则 / 记录 / 菜单 / 弹层关闭）保持可点
  const AUTO_BLOCK_PREFIXES = ['act:secondary', 'cell:', 'sel:', 'dsel:', 'dalloc:', 'dkeep:', 'dwr:'];

  const chatOpenNow = (): boolean => overlay?.kind === 'chat';

  /* ---------- 图片加载 ---------- */

  function ensureImages(): Promise<void> {
    const paths = gtheme.allAssetPaths().filter((p) => p && !images[p]);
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
      const watchdog = setTimeout(finish, 2400);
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
      if (token === loadToken && !disposed) host.requestRender();
    });
  }

  function clearToastTimer(): void {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = 0;
    }
  }

  function showToast(msg: string, ms = 2000): void {
    toast = { msg, until: Date.now() + ms };
    clearToastTimer();
    toastTimer = setTimeout(() => {
      toastTimer = 0;
      toast = null;
      if (!disposed) host.requestRender();
    }, ms);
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
    banner = { text, until: Date.now() + 3200 };
    clearBannerTimer();
    bannerTimer = setTimeout(() => {
      bannerTimer = 0;
      banner = null;
      if (!disposed) host.requestRender();
    }, 3200);
  }

  /* ---------- 行动播报 / 阶段与回合提示（公告队列，逐条展示，机器人行动前会等当前公告播完） ---------- */

  function clearNoticeTimer(): void {
    if (noticeTimer) {
      clearTimeout(noticeTimer);
      noticeTimer = 0;
    }
  }

  function clearNotices(): void {
    clearNoticeTimer();
    notice = null;
    noticeQueue = [];
  }

  function pumpNotice(): void {
    clearNoticeTimer();
    if (!notice && noticeQueue.length) {
      const n = noticeQueue.shift() as NoticeItem;
      notice = { ...n, until: Date.now() + n.dur };
    }
    if (notice) {
      const left = Math.max(30, notice.until - Date.now());
      noticeTimer = setTimeout(() => {
        noticeTimer = 0;
        notice = null;
        pumpNotice();
        if (!disposed) host.requestRender();
      }, left);
      if (!disposed) host.requestRender();
    }
  }

  function enqueueNotice(kind: NoticeKind, text: string, sub?: string, dur?: number): void {
    if (!text) return;
    const d = dur || (kind === 'round' ? 2400 : kind === 'phase' ? 1100 : kind === 'event' ? 1400 : 1000);
    noticeQueue.push({ kind, text, sub, dur: d });
    if (noticeQueue.length > 12) {
      // 超限时优先丢弃最早的一条非回合横幅，保证「第 N 轮开始」永远不被挤掉
      const idx = noticeQueue.findIndex((it) => it.kind !== 'round');
      noticeQueue.splice(idx >= 0 ? idx : 0, 1);
    }
    if (!notice) pumpNotice();
  }

  function noticeBusy(): boolean {
    return !!notice || noticeQueue.length > 0;
  }

  /* ---------- 回合计时 + 超时 AI 托管 ---------- */

  function selfSecondsLeft(): number {
    const total = session.config.turnTimeoutSeconds || 120;
    if (onlineSession) {
      // 联机：无论是否轮到自己，都按服务端下发的本回合截止时间倒计时（别人的回合也走秒）
      const dl = onlineSession.turnDeadlineLocal();
      if (dl > 0) return Math.max(0, Math.ceil((dl - Date.now()) / 1000));
      return total;
    }
    if (!myTurnActive) return total;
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
        }
      } else {
        myTurnActive = false;
      }
      // 别人的回合也保持时钟运行，顶栏倒计时才能一直走
      armClock();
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
      const dl = onlineSession.turnDeadlineLocal();
      const left = dl > 0 ? dl - now : 0;
      if (dl > 0 && left <= 0) {
        // 当前回合已到点：拉一次 sync 取服务端超时托管后的最新状态
        if (!onlineExpireSyncAt || now - onlineExpireSyncAt > 1500) {
          onlineExpireSyncAt = now;
          onlineSync();
        }
      }
      const sec = selfSecondsLeft();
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

  function enterAutoPilot(byUser = false): void {
    if (autoPilot || onlineSession || mode !== 'game' || session.ended) return;
    autoPilot = true;
    myTurnActive = false;
    closeChatInput();
    overlay = null;
    contentDrag = null;
    logDrag = null;
    rulesDrag = null;
    resultDrag = null;
    drawerOpen = false;
    drawerDrag = null;
    pendingEnd = null;
    chatDraft = '';
    showToast(gtheme.t(byUser ? 'game.auto.pill' : 'game.auto.started'));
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
    // 恢复手动后：若轮到自己决策，重新切到默认页签并拉起抽屉
    const vv = session.view;
    if (mode === 'game' && vv && Array.isArray(vv.players) && isMyTurnNow()) {
      tab = defaultTabFor(vv.phase);
      drawerOpen = true;
      drawerScroll = 0;
    }
    armClock();
    kickAi();
    host.requestRender();
  }

  /* ---------- 局内聊天 + 弹幕 ---------- */

  function resetChat(): void {
    chatLog = [];
    chatDraft = '';
    chatKbOpen = false;
    chatSeq = 0;
    botChatCount = 0;
    chatCooldownUntil = 0;
    chatUnread = 0;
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
    danmakuLane = (danmakuLane + 1) % 5;
    danmaku.push({ id: chatSeq, name, text: clean, self, t0: Date.now() + 260, lane: danmakuLane, dur: CHAT_DANMAKU_LIFE + clean.length * 90 });
    if (!self && !chatOpenNow()) chatUnread = Math.min(99, chatUnread + 1);
    ensureDanmakuTimer();
    host.requestRender();
  }

  function sendChat(raw?: string): boolean {
    if (mode !== 'game') return false;
    const now = Date.now();
    if (now < chatCooldownUntil) {
      showToast(gtheme.t('game.chat.cool', { n: Math.ceil((chatCooldownUntil - now) / 1000) }));
      return false;
    }
    const text = String(raw != null ? raw : chatDraft).replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
    if (!text) return false;
    chatDraft = '';
    closeChatInput();
    chatCooldownUntil = now + CHAT_COOLDOWN_MS;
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
      return true;
    }
    pushChat(session.selfId, selfName, text, true);
    return true;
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
      if (session.seq % 17 !== 0) return;
    }
    const idx = first ? 0 : botChatCount % lines.length;
    botChatCount += 1;
    chatCooldownUntil = now + 5200;
    pushChat(cur.id, cur.nickname, lines[idx], false);
  }

  function openChatInput(): void {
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

  function openChatSheet(): void {
    overlay = { kind: 'chat' };
    chatUnread = 0;
    host.requestRender();
  }

  function onKeyboardInput(value: string): void {
    if (!chatOpenNow()) return;
    chatDraft = String(value == null ? '' : value).slice(0, CHAT_MAX);
    host.requestRender();
  }

  function onKeyboardConfirm(value: string): void {
    if (!chatOpenNow()) return;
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
    if (chatOpenNow() || mode === 'game') host.requestRender();
  }

  /* ---------- 视图同步 ---------- */

  function maxEventSeq(): number {
    let m = 0;
    for (const env of session.events || []) {
      if (env && typeof env.seq === 'number' && env.seq > m) m = env.seq;
    }
    return m;
  }

  /** 把新产生的事件 / 阶段切换 / 回合切换 / 轮到的玩家整理成公告队列（解决「行动之间没有说明、太快」） */
  function collectNotices(v: IslandPlayerView, keyChanged: boolean): void {
    const evs = session.events || [];
    let maxSeq = lastEventSeq;
    const fresh = evs.filter((env) => env && typeof env.seq === 'number' && env.seq > lastEventSeq).sort((a, b) => a.seq - b.seq);
    const roundChanged = v.round !== lastNoticeRound;
    const phaseChanged = v.phase !== lastNoticePhase;
    const actorChanged = v.activePlayerId !== lastNoticeActor;
    lastNoticeRound = v.round;
    lastNoticePhase = v.phase;
    lastNoticeActor = v.activePlayerId;
    const selfTurn = !!(v.hints && v.hints.canAct && v.activePlayerId === session.selfId);
    for (const env of fresh) {
      maxSeq = Math.max(maxSeq, env.seq);
      const e: any = env.event;
      if (!e || !e.type) continue;
      if (e.type === 'GAME_OVER') {
        setBanner(gtheme.t('result.title'));
        continue;
      }
      if (e.type === 'ROUND_START') {
        const roundNo = Number(e.round) || v.round;
        const govName = session.playerName(e.governorId) || '';
        enqueueNotice('round', gtheme.t('banner.roundStart', { round: roundNo }), gtheme.t('banner.roundGovernor', { player: govName }));
        continue;
      }
      const parts = gtheme.formatEvent(env as any, { playerName: (pid: string) => session.playerName(pid) || pid });
      const text = parts.map((x) => x.text).join('').trim();
      if (!text) continue;
      enqueueNotice('event', text, undefined, e.type === 'ROUND_ENDED' ? 1900 : undefined);
    }
    lastEventSeq = Math.max(lastEventSeq, maxSeq);
    if (!keyChanged || v.phase === 'GAME_OVER' || session.ended) return;
    if (phaseChanged) enqueueNotice('phase', gtheme.t('banner.enterPhase', { phase: phaseName(v) }));
    if (roundChanged) return; // 回合开始时由 round 横幅说明值日总督，不重复播报
    if (actorChanged && v.activePlayerId) {
      if (selfTurn) enqueueNotice('myturn', gtheme.t('banner.yourTurn', { phase: phaseName(v) }));
      else enqueueNotice('turn', gtheme.t('banner.turnOf', { player: session.playerName(v.activePlayerId) || '' }));
    }
  }

  function syncView(): void {
    ensureTurnClock();
    if (session.stateVersion === lastVersion) return;
    lastVersion = session.stateVersion;
    logCache = null;
    logDrag = null;
    contentDrag = null;
    resultDrag = null;
    const v = session.view;
    if (!v || !Array.isArray(v.players) || !v.players.length) {
      sel = emptySel();
      return;
    }
    const key = decisionKeyOf(v);
    const keyChanged = key !== lastDecisionKey;
    if (v.endTriggered && !lastEndTriggered) showToast(gtheme.t('game.endTriggered'));
    lastEndTriggered = !!v.endTriggered;
    // 刚进入结算页时清掉局内残留提示（避免遮住结算页底部按钮；结算页自身的 toast 不受影响）
    const endedNow = !!session.ended;
    if (endedNow && !lastEnded) {
      clearToastTimer();
      toast = null;
      overlay = null;
      drawerOpen = false;
      drawerDrag = null;
      pendingEnd = null;
      roleDetail = null;
      clearNotices();
    }
    lastEnded = endedNow;
    collectNotices(v, keyChanged);
    // 决策点（轮次 | 阶段 | 行动者 | 动作序号）变化：重置草稿 → 切到该阶段默认页签 →
    // 轮到自己可行动时自动上浮决策抽屉；等待他人时收起抽屉（与 web 版一致）
    if (keyChanged) {
      lastDecisionKey = key;
      resetDraft(v);
      if (v.phase === 'GAME_OVER' || endedNow) {
        drawerOpen = false;
        drawerDrag = null;
      } else {
        const dt = defaultTabFor(v.phase);
        if (tab !== dt) tabScroll[dt] = 0;
        tab = dt;
        contentDrag = null;
        if (v.hints && v.hints.canAct && v.activePlayerId === session.selfId && !autoPilot) {
          drawerOpen = true;
          drawerScroll = 0;
          drawerDrag = null;
        } else if (drawerOpen) {
          drawerOpen = false;
          drawerDrag = null;
        }
      }
    }
    // 关闭已被替换的详情抽屉
    if (overlay && overlay.kind === 'building' && meOf(v) && !meOf(v)!.buildings.some((b) => b.id === (overlay as any).id)) {
      // 保留详情（可能刚建好），不强制关闭
    }
  }

  function meOf(v: IslandPlayerView): IslandPlayerViewEntry | null {
    return v && Array.isArray(v.players) ? v.players.find((p) => p.id === session.selfId) || v.players[0] || null : null;
  }

  function resetAllUi(): void {
    overlay = null;
    tab = 'players';
    tabScroll.players = 0;
    tabScroll.island = 0;
    tabScroll.city = 0;
    tabScroll.goods = 0;
    tabScrollMax.players = 0;
    tabScrollMax.island = 0;
    tabScrollMax.city = 0;
    tabScrollMax.goods = 0;
    contentDrag = null;
    sel = emptySel();
    drawerOpen = false;
    drawerScroll = 0;
    drawerMaxScroll = 0;
    drawerDrag = null;
    drawerRect = null;
    lastDecisionKey = '';
    alloc = null;
    keepKinds = [];
    windroseGood = null;
    confirmKey = null;
    lockedSeq = null;
    pendingEnd = null;
    roleDetail = null;
    clearConfirmTimer();
    clearLockedTimer();
    resultScroll = 0;
    resultMaxScroll = 0;
    resultDrag = null;
    logScroll = 0;
    logMaxScroll = 0;
    logDrag = null;
    rulesScroll = 0;
    rulesMaxScroll = 0;
    rulesDrag = null;
    rulesPage = 0;
    rulesViewTop = 0;
    rulesViewBottom = 0;
    roomScroll = 0;
    autoPilot = false;
    myTurnActive = false;
    turnDeadline = 0;
    lastClockSec = -1;
    lastEndTriggered = false;
    lastEnded = false;
    clearToastTimer();
    toast = null;
    clearBannerTimer();
    banner = null;
    clearNotices();
    lastNoticePhase = null;
    lastNoticeActor = null;
    lastNoticeRound = 0;
    logCache = null;
  }

  const aiDelay = (): number => (DEBUG ? 40 : 380);
  /** 真机 / 开发者工具下：等当前公告播完再让机器人行动，让每一步都有感知；预览壳 DEBUG 不等待（跑测仍快） */
  const aiPaced = (): number => (!DEBUG && noticeBusy() ? 180 : aiDelay());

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
    aiTimer = setTimeout(aiTick, aiPaced());
  }

  function aiTick(): void {
    aiTimer = 0;
    if (disposed) return;
    if (!aiActing()) {
      host.requestRender();
      return;
    }
    if (!DEBUG && noticeBusy()) {
      aiTimer = setTimeout(aiTick, 180);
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
      if (aiRetries <= 3) aiTimer = setTimeout(aiTick, Math.max(140, aiPaced()));
      return;
    }
    if (stepped && aiActing()) aiTimer = setTimeout(aiTick, aiPaced());
  }

  /* ---------- 动作提交 ---------- */

  function afterChange(): void {
    syncView();
    kickAi();
    host.requestRender();
  }

  function act(action: IslandAction): boolean {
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
    lastEventSeq = 0;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  /* ---------- 指针 ---------- */

  function toDesign(lx: number, ly: number): { x: number; y: number } {
    const f = lastFrame;
    return { x: lx / f.s - f.ox / f.s, y: ly / f.s - f.oy / f.s };
  }

  let touchState: { sx: number; sy: number; moved: boolean; fromOverlay: boolean } | null = null;

  function onPointerDown(lx: number, ly: number): void {
    const p = toDesign(lx, ly);
    const inDrawer = drawerOpen && !!drawerRect && p.x >= drawerRect.x && p.x <= drawerRect.x + drawerRect.w && p.y >= drawerRect.y && p.y <= drawerRect.y + drawerRect.h;
    touchState = { sx: p.x, sy: p.y, moved: false, fromOverlay: !!overlay || inDrawer };
    if (overlay?.kind === 'log') {
      logDrag = { y: p.y, scroll: logScroll };
      return;
    }
    if (overlay?.kind === 'rules') {
      rulesDrag = { y: p.y, scroll: rulesScroll };
      return;
    }
    if (overlay?.kind === 'player') {
      playerDrag = { y: p.y, scroll: playerScroll };
      return;
    }
    if (overlay) return;
    if (drawerOpen && mode === 'game' && !session.ended) {
      if (inDrawer) {
        drawerDrag = { y: p.y, scroll: drawerScroll };
        return;
      }
      // 抽屉外：允许继续滑动内容区 / 轻点内容区卡片（不再整屏拦截）
    }
    if (mode === 'game' && session.ended) {
      resultDrag = { y: p.y, scroll: resultScroll };
      return;
    }
    if (mode === 'game' && contentRect && p.x >= contentRect.x && p.x <= contentRect.x + contentRect.w && p.y >= contentRect.y && p.y <= contentRect.y + contentRect.h) {
      contentDrag = { y: p.y, scroll: tabScroll[tab], tab };
      return;
    }
    if (mode === 'room' || mode === 'online-room') {
      roomDragStart = { y: p.y, scroll: roomScroll };
    }
  }

  function onPointerMove(lx: number, ly: number): void {
    const p = toDesign(lx, ly);
    if (touchState && !touchState.moved) {
      if (Math.hypot(p.x - touchState.sx, p.y - touchState.sy) > 10) touchState.moved = true;
    }
    if (logDrag && overlay?.kind === 'log') {
      logScroll = Math.max(0, Math.min(logMaxScroll, logDrag.scroll + (p.y - logDrag.y) * 1.25));
      host.requestRender();
      return;
    }
    if (rulesDrag && overlay?.kind === 'rules') {
      rulesScroll = Math.max(0, Math.min(rulesMaxScroll, rulesDrag.scroll - (p.y - rulesDrag.y) * 1.25));
      host.requestRender();
      return;
    }
    if (playerDrag && overlay?.kind === 'player') {
      playerScroll = Math.max(0, Math.min(playerMaxScroll, playerDrag.scroll + (p.y - playerDrag.y) * 1.25));
      host.requestRender();
      return;
    }
    if (resultDrag && mode === 'game' && session.ended && !overlay) {
      resultScroll = Math.max(0, Math.min(resultMaxScroll, resultDrag.scroll + (p.y - resultDrag.y) * 1.25));
      host.requestRender();
      return;
    }
    if (drawerDrag && drawerOpen && !overlay) {
      drawerScroll = Math.max(0, Math.min(drawerMaxScroll, drawerDrag.scroll - (p.y - drawerDrag.y) * 1.25));
      host.requestRender();
      return;
    }
    if (contentDrag && touchState && touchState.moved && !overlay) {
      const tid = contentDrag.tab;
      tabScroll[tid] = Math.max(0, Math.min(tabScrollMax[tid], contentDrag.scroll - (p.y - contentDrag.y) * 1.1));
      host.requestRender();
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
    rulesDrag = null;
    playerDrag = null;
    resultDrag = null;
    contentDrag = null;
    drawerDrag = null;
    roomDragStart = null;
    touchState = null;
    if (!ts || moved || ts.fromOverlay) return;
    if (typeof lx !== 'number' || typeof ly !== 'number') return;
    if (mode !== 'game' || overlay || session.ended) return;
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

  /** 按下的瞬间即触发（顶栏 / 按钮 / 弹层 / 底栏），后登记的优先级更高 */
  function hit(api: GameSlotApi, id: string, x: number, y: number, w: number, h: number, action: () => void): void {
    if (suppressHit) return;
    api.addHitDesign(x, y, w, h, () => {
      if (blockedInAuto(id)) {
        showToast(gtheme.t('game.auto.blocked'));
        return;
      }
      action();
    });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /** 可拖动区域里的轻点：抬手时未拖动才触发 */
  function zone(id: string, x: number, y: number, w: number, h: number, fn: () => void): void {
    if (suppressHit) return;
    tapZones.push({ id, x, y, w, h, fn });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /* ====================================================================== *
   * 通用绘制
   * ====================================================================== */

  function drawToast(c: any, p: Pal, msg: string, layout: GameShellLayout, anchorBottom?: number): void {
    body(c, 12, 700, p);
    const maxW = 300;
    const lines = wrapText(c, msg, maxW);
    let lw = 0;
    for (const line of lines) lw = Math.max(lw, c.measureText(line).width);
    const w = Math.min(maxW, lw) + 28;
    const h = lines.length * 17 + 14;
    const x = DESIGN_W / 2 - w / 2;
    const y = (anchorBottom !== undefined ? anchorBottom : layout.usableBottom - 8) - h;
    fillRRon(c, x, y, w, h, 12, rgba(p.text, 0.9));
    c.fillStyle = p.surface;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let ty = y + 7;
    for (const line of lines) {
      c.fillText(line, DESIGN_W / 2, ty + 8.5);
      ty += 17;
    }
  }

  /** 行动播报 / 阶段与回合提示：round=居中大横幅；event/turn/phase/myturn=操作条上方浮条 */
  function drawNotice(c: any, p: Pal, topY: number, trayY: number): void {
    const n = notice;
    if (!n) return;
    const th = gtheme;
    body(c, 16, 800, p);
    if (n.kind === 'round') {
      const lines1 = wrapText(c, n.text, 280);
      body(c, 11, 600, p);
      const lines2 = n.sub ? wrapText(c, n.sub, 280) : [];
      let lw = 0;
      body(c, 16, 800, p);
      for (const l of lines1) lw = Math.max(lw, c.measureText(l).width);
      body(c, 11, 600, p);
      for (const l of lines2) lw = Math.max(lw, c.measureText(l).width);
      const w = Math.min(340, Math.max(210, lw + 64));
      const h = 48 + lines1.length * 22 + (lines2.length ? 6 + lines2.length * 15 : 0) + 16;
      const x = DESIGN_W / 2 - w / 2;
      const y = topY + 178;
      c.save();
      c.shadowColor = p.classic ? 'rgba(20,12,4,0.38)' : rgba(p.primaryD, 0.38);
      c.shadowBlur = 24;
      c.shadowOffsetY = 8;
      fillRRon(c, x, y, w, h, 24, p.classic ? '#1D383A' : p.primaryD);
      c.restore();
      strokeRRon(c, x + 1, y + 1, w - 2, h - 2, 23, p.classic ? '#C69738' : 'rgba(255,255,255,0.62)', 1.6);
      circle(c, DESIGN_W / 2, y + 29, 13, p.classic ? '#C69738' : 'rgba(255,255,255,0.24)');
      drawCrown(c, DESIGN_W / 2, y + 30, 15, p.classic ? '#1D383A' : '#FFF7FA');
      body(c, 16, 800, p);
      c.fillStyle = p.classic ? '#F7ECD2' : '#FFFFFF';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let ty = y + 57;
      for (const l of lines1) {
        c.fillText(l, DESIGN_W / 2, ty);
        ty += 22;
      }
      if (lines2.length) {
        ty += 2;
        body(c, 11, 600, p);
        c.fillStyle = p.classic ? '#E4CFA2' : 'rgba(255,255,255,0.94)';
        for (const l of lines2) {
          c.fillText(l, DESIGN_W / 2, ty);
          ty += 15;
        }
      }
      return;
    }
    // 浮条：事件 / 轮到谁 / 进入阶段 / 轮到你了
    body(c, 10.8, 700, p);
    const maxW = 326;
    const lines = wrapText(c, n.text, maxW);
    let lw = 0;
    for (const l of lines) lw = Math.max(lw, c.measureText(l).width);
    const pw = Math.min(360, Math.max(120, lw + 42));
    const ph = lines.length * 15.5 + 15;
    const px = DESIGN_W / 2 - pw / 2;
    const py = trayY - 10 - ph;
    let bg = p.text;
    let fg = p.surface;
    let line: string | null = null;
    if (n.kind === 'phase') {
      bg = p.classic ? '#1D383A' : p.primaryD;
      fg = p.classic ? '#F7ECD2' : '#FFFFFF';
    } else if (n.kind === 'turn') {
      bg = p.accent;
      fg = p.accentD;
      line = p.classic ? '#C69738' : mixHex(p.accent, 40, p.surface);
    } else if (n.kind === 'myturn') {
      bg = p.classic ? '#9B3024' : p.primaryD;
      fg = '#FFFFFF';
    }
    c.save();
    c.shadowColor = rgba(p.text, 0.28);
    c.shadowBlur = 14;
    c.shadowOffsetY = 4;
    fillRRon(c, px, py, pw, ph, Math.min(16, ph / 2), bg);
    c.restore();
    if (line) strokeRRon(c, px + 0.8, py + 0.8, pw - 1.6, ph - 1.6, Math.min(15.2, ph / 2 - 0.8), line, 1.4);
    body(c, 10.8, 700, p);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let ty = py + 7.5 + 7.75;
    for (const l of lines) {
      c.fillText(l, DESIGN_W / 2, ty);
      ty += 15.5;
    }
  }

  /** 顶部花边带（猫：奶油渐变 + 扇贝边 + 彩点；经典：双线 + 菱形） */
  function drawLace(c: any, p: Pal, vx: number, y: number, vw: number): void {
    const h = 9;
    const g = c.createLinearGradient(vx, y, vx + vw, y);
    if (p.classic) {
      g.addColorStop(0, '#EFE4C8');
      g.addColorStop(0.5, '#F6ECD4');
      g.addColorStop(1, '#EFE4C8');
    } else {
      g.addColorStop(0, '#FFE4EB');
      g.addColorStop(0.28, '#FFF2DC');
      g.addColorStop(0.55, '#E7F3FC');
      g.addColorStop(0.8, '#EAF5E4');
      g.addColorStop(1, '#FFE6EC');
    }
    c.fillStyle = g;
    c.fillRect(vx, y, vw, h);
    if (p.classic) {
      c.save();
      c.strokeStyle = 'rgba(138,93,51,0.55)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(vx, y + 3.2);
      c.lineTo(vx + vw, y + 3.2);
      c.moveTo(vx, y + 8.4);
      c.lineTo(vx + vw, y + 8.4);
      c.stroke();
      for (let i = 0; i < 13; i++) {
        const cx = vx + 18 + i * ((vw - 36) / 12);
        const cy = y + 5.8;
        c.fillStyle = i % 2 === 0 ? 'rgba(169,60,44,0.8)' : 'rgba(138,77,31,0.75)';
        c.beginPath();
        c.moveTo(cx, cy - 2.2);
        c.lineTo(cx + 1.9, cy);
        c.lineTo(cx, cy + 2.2);
        c.lineTo(cx - 1.9, cy);
        c.closePath();
        c.fill();
      }
      c.restore();
      return;
    }
    // 扇贝底边（用背景浅色圆制造波浪；合并为单条路径一次填充）
    c.save();
    c.fillStyle = p.bg1;
    c.beginPath();
    for (let x = vx; x < vx + vw + 12; x += 13) {
      c.moveTo(x + 6.5 + 3.4, y + h + 1.6);
      c.arc(x + 6.5, y + h + 1.6, 3.4, 0, Math.PI * 2);
    }
    c.fill();
    c.restore();
    const cols = ['#F7C65A', '#FF9BAE', '#9CC3DD', '#A6CE9B', '#FFB3C4'];
    for (let i = 0; i < 16; i++) {
      const cx = vx + 14 + i * ((vw - 28) / 15);
      const cy = y + 4.6;
      const k = i % 5;
      if (k === 1) {
        // 小爱心
        c.fillStyle = '#FF9BAE';
        c.beginPath();
        c.moveTo(cx, cy + 2.2);
        c.quadraticCurveTo(cx - 3.2, cy - 0.4, cx - 1.2, cy - 1.6);
        c.quadraticCurveTo(cx, cy - 1.6, cx, cy - 0.5);
        c.quadraticCurveTo(cx, cy - 1.6, cx + 1.2, cy - 1.6);
        c.quadraticCurveTo(cx + 3.2, cy - 0.4, cx, cy + 2.2);
        c.fill();
      } else if (k === 2) {
        // 小花
        c.fillStyle = '#FFF7F9';
        for (let j = 0; j < 5; j++) {
          const a = (j * Math.PI * 2) / 5 - Math.PI / 2;
          c.beginPath();
          c.arc(cx + Math.cos(a) * 1.7, cy + Math.sin(a) * 1.7, 1.4, 0, Math.PI * 2);
          c.fill();
        }
        circle(c, cx, cy, 1.1, '#F8C75C');
      } else if (k === 4) {
        // 小叶子
        c.fillStyle = '#A6CE9B';
        c.beginPath();
        c.ellipse(cx - 1.4, cy, 1.9, 1.1, -0.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#BCDBB1';
        c.beginPath();
        c.ellipse(cx + 1.4, cy, 1.9, 1.1, 0.5, 0, Math.PI * 2);
        c.fill();
      } else {
        circle(c, cx, cy, 1.9, cols[k]);
      }
    }
  }

  /** 左下 / 右下角的小花簇（猫）或卷草（经典），画在内容区底部两角，轻装饰 */
  function drawCornerDecor(c: any, p: Pal, vx: number, vw: number, baseY: number): void {
    const drawSprig = (x: number, dir: number): void => {
      c.save();
      c.translate(x, baseY);
      c.scale(dir, 1);
      if (p.classic) {
        c.strokeStyle = 'rgba(122,82,40,0.45)';
        c.lineWidth = 1.4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(4, -64);
        c.bezierCurveTo(4, -46, 12, -34, 26, -26);
        c.stroke();
        c.beginPath();
        c.moveTo(26, -26);
        c.bezierCurveTo(36, -32, 44, -26, 42, -18);
        c.stroke();
        circle(c, 30, -36, 1.8, 'rgba(176,106,51,0.55)');
        circle(c, 14, -52, 1.4, 'rgba(176,106,51,0.5)');
      } else {
        c.strokeStyle = '#B7D8AB';
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(4, -64);
        c.quadraticCurveTo(14, -40, 34, -26);
        c.stroke();
        c.fillStyle = '#C4E2B9';
        c.beginPath();
        c.moveTo(16, -48);
        c.quadraticCurveTo(8, -52, 10, -58);
        c.quadraticCurveTo(18, -56, 16, -48);
        c.fill();
        const flower = (fx: number, fy: number, r: number): void => {
          for (let j = 0; j < 5; j++) {
            const a = (j * Math.PI * 2) / 5 - Math.PI / 2;
            circle(c, fx + Math.cos(a) * r * 0.9, fy + Math.sin(a) * r * 0.9, r * 0.78, '#FFF4F7', '#F1A2B3', 0.7);
          }
          circle(c, fx, fy, r * 0.56, '#F8C75C');
        };
        flower(40, -20, 5.2);
        flower(24, -32, 4);
        circle(c, 48, -34, 2, '#FFD0DC');
      }
      c.restore();
    };
    drawSprig(vx + 1, 1);
    drawSprig(vx + vw - 1, -1);
  }

  function phaseName(v: IslandPlayerView): string {
    return gtheme.t(`phase.${v.phase}`);
  }

  function roleOwner(v: IslandPlayerView, role: RoleId): string | null {
    return v.roles[role]?.selectedBy || null;
  }

  function myPickedRoles(v: IslandPlayerView, id: string): RoleId[] {
    const out: RoleId[] = [];
    for (const r of ROLE_IDS) if (v.roles[r]?.selectedBy === id) out.push(r);
    return out;
  }

  function seatOfPlayer(v: IslandPlayerView, id: string): number {
    const p = v.players.find((x) => x.id === id);
    return p ? p.seat : 0;
  }

  /* ---------- 开局准备页 / 联机房间页 共用 ---------- */

  function roomPlayerCount(): number {
    return roomBots.length + 1;
  }

  function setRoomPlayers(count: number): void {
    const want = Math.max(2, Math.min(4, count));
    const botsNeeded = want - 1;
    const pool = roomBotPool();
    const next: string[] = [];
    for (let i = 0; i < botsNeeded; i++) next.push(pool[i % pool.length] || `AI-${i + 1}`);
    roomBots = next;
    host.requestRender();
  }

  function addRoomBot(): void {
    if (roomBots.length >= 3) return;
    const pool = roomBotPool();
    const next = pool.find((n) => roomBots.indexOf(n) < 0) || `AI-${roomBots.length + 1}`;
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
        const r = host.shareInvite({ title, query: `game=island_core&theme=${gtheme.themeId}` });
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
    session = createIslandSession({
      selfName,
      botNames: roomBots.slice(),
      playerCount: roomBots.length + 1,
      config: { turnTimeoutSeconds: roomTimeout, difficulty: roomDifficulty as IslandConfig['difficulty'] },
    });
    mode = 'game';
    lastVersion = -1;
    lastEventSeq = 0;
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
  }

  function drawBackCircle(c: any, p: Pal, y: number, api: GameSlotApi, id: string, fn: () => void): void {
    const cx = 28;
    const cy = y + 22;
    circle(c, cx, cy + 2, 16, rgba(p.muted, 0.16));
    circle(c, cx, cy, 16, p.surface, mixHex(p.muted, 26, p.surface), 1.8);
    drawIconOn(c, 'chevronLeft', cx, cy, 17, p.text);
    hit(api, id, 8, y + 4, 40, 36, fn);
  }

  /** 准备页 / 联机房间页的席位行底色 */
  function drawSeatRow(c: any, p: Pal, x: number, y: number, w: number, h: number, dashed = false): void {
    if (dashed) {
      fillRRon(c, x, y, w, h, 13, rgba(p.surface2, 0.6));
      c.save();
      c.setLineDash([4, 3]);
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 12.25, rgba(p.muted, 0.4), 1.4);
      c.restore();
    } else {
      fillRRon(c, x, y, w, h, 13, rgba(p.surface2, 0.94));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 12.25, mixHex(p.muted, 16, p.surface2), 1.4);
    }
  }

  /** 底部抽屉面板：厚粉色果酱边框（虚线缝边 + 底部厚唇）+ 奶油内衬（可铺主题纹样背景图） */
  function drawSheetPanel(c: any, p: Pal, x: number, y: number, w: number, h: number, opts?: { bgImg?: any }): void {
    const bgImg = opts ? opts.bgImg : null;
    const vp = host.getViewport();
    const sc = Math.max(0.5, Math.min(2.5, (lastFrame.s || 1) * (((vp && (vp as any).dpr) || 1) as number)));
    const key = `${gtheme.themeId}|${x.toFixed(1)}|${y.toFixed(1)}|${w.toFixed(1)}|${h.toFixed(1)}|${sc.toFixed(2)}|${bgImg ? '1' : '0'}`;
    let hit = panelCache.find((e) => e.key === key);
    if (!hit) {
      const off = makeOffscreen((w + PANEL_PAD * 2) * sc, (h + PANEL_PAD * 2) * sc);
      if (off) {
        try {
          off.ctx.scale(sc, sc);
          off.ctx.translate(-(x - PANEL_PAD), -(y - PANEL_PAD));
          paintSheetPanel(off.ctx, p, x, y, w, h, opts);
          hit = { key, canvas: off.canvas, pad: PANEL_PAD };
          if (panelCache.length >= 3) panelCache.shift();
          panelCache.push(hit);
        } catch (e) {
          hit = undefined;
        }
      }
    }
    if (hit) {
      const pad = hit.pad;
      try {
        c.drawImage(hit.canvas, x - pad, y - pad, w + pad * 2, h + pad * 2);
        return;
      } catch (e) {
        const idx = panelCache.indexOf(hit);
        if (idx >= 0) panelCache.splice(idx, 1);
        offscreenBlocked = true;
        panelCache.length = 0;
      }
    }
    paintSheetPanel(c, p, x, y, w, h, opts);
  }

  function paintSheetPanel(c: any, p: Pal, x: number, y: number, w: number, h: number, opts?: { bgImg?: any }): void {
    const r = 26;
    const ft = 6.5; // 粉色边框厚度
    const bgImg = opts ? opts.bgImg : null;
    // 1) 外部投影 + 底部厚唇（像蛋糕盒的立边）
    c.save();
    c.shadowColor = p.classic ? 'rgba(40,18,8,0.40)' : 'rgba(214,110,140,0.36)';
    c.shadowBlur = 26;
    c.shadowOffsetY = 5;
    fillRRon(c, x - 0.5, y + 4, w + 1, h + 4, r + 1.5, p.classic ? '#6B2016' : '#DE7597');
    c.restore();
    // 2) 粉色框体（纵向渐变：顶部亮粉 → 中部柔粉 → 底部玫粉）
    const fg = c.createLinearGradient(0, y, 0, y + Math.min(h, 260));
    if (p.classic) {
      fg.addColorStop(0, '#B8553F');
      fg.addColorStop(0.45, '#9B3024');
      fg.addColorStop(1, '#84281E');
    } else {
      fg.addColorStop(0, '#FFCBDC');
      fg.addColorStop(0.45, '#F9A6BF');
      fg.addColorStop(1, '#F28DAC');
    }
    fillRRon(c, x, y, w, h, r, fg);
    // 外沿高光描边
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, p.classic ? 'rgba(244,214,156,0.55)' : 'rgba(255,255,255,0.72)', 1.3);
    // 3) 框面缝线（虚线，增加糖霜/皮革质感）
    c.save();
    c.setLineDash([3, 3]);
    strokeRRon(c, x + 3.3, y + 3.3, w - 6.6, h - 6.6, r - 3.3, p.classic ? 'rgba(234,198,126,0.60)' : 'rgba(255,255,255,0.62)', 1.1);
    c.restore();
    // 4) 内衬：奶油底 + 主题纹样背景图（半透明叠铺）
    const ix = x + ft;
    const iy = y + ft;
    const iw = w - ft * 2;
    const ih = h - ft * 2;
    const ir = r - ft;
    c.save();
    rrPathOn(c, ix, iy, iw, ih, ir);
    c.clip();
    c.fillStyle = p.surface;
    c.fillRect(ix, iy, iw, ih);
    if (bgImg) {
      c.save();
      c.globalAlpha = p.classic ? 0.7 : 0.6;
      drawPic(c, bgImg, ix, iy, iw, ih, ir, undefined);
      c.restore();
      // 顶部柔光带：保证标题 / 说明文字清晰
      const wg = c.createLinearGradient(0, iy, 0, iy + 78);
      wg.addColorStop(0, rgba(p.surface, 0.94));
      wg.addColorStop(1, rgba(p.surface, 0));
      c.fillStyle = wg;
      c.fillRect(ix, iy, iw, 78);
    }
    c.restore();
    // 内衬描边 + 内侧细阴影线（凹入感）
    strokeRRon(c, ix + 0.75, iy + 0.75, iw - 1.5, ih - 1.5, ir - 0.75, p.classic ? 'rgba(92,50,20,0.45)' : 'rgba(222,118,150,0.38)', 1.3);
    strokeRRon(c, ix + 2.1, iy + 2.1, iw - 4.2, ih - 4.2, ir - 2.1, p.classic ? 'rgba(255,246,224,0.35)' : 'rgba(255,255,255,0.55)', 0.9);
    // 5) 顶部小横条（白色半透明，拖拽提示）
    fillRRon(c, DESIGN_W / 2 - 18, y + 2.1, 36, 3.3, 1.65, p.classic ? 'rgba(255,240,210,0.55)' : 'rgba(255,255,255,0.80)');
  }

  function drawSheetHeader(c: any, p: Pal, top: number, title: string, api: GameSlotApi, closeId: string, onClose: () => void, closeLabel?: string): void {
    body(c, 15, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, title, 210), 22, top + 30);
    const txt = closeLabel || gtheme.t('rules.close');
    body(c, 10.5, 700, p);
    const bw = Math.max(54, Math.min(120, c.measureText(txt).width + 24));
    const bx = DESIGN_W - 18 - bw;
    drawBtn(c, p, bx, top + 16, bw, 28, txt, 'ghost', true, 10.5);
    hit(api, closeId, bx, top + 16, bw, 28, onClose);
  }

  /* ====================================================================== *
   * 开局准备页（单机）
   * ====================================================================== */

  function renderRoom(api: GameSlotApi): void {
    const c = api.ctx;
    const th = gtheme;
    const p = pal();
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
    c.save();
    drawBg(c, p, vx, vy, vw, vh);
    drawLace(c, p, vx, vy, vw);
    hit(api, 'room:block', vx, vy, vw, vh, noop);

    const tb = api.layout.topbar;
    drawBackCircle(c, p, tb.y, api, 'room:back', () => host.exitToLobby());
    body(c, 17, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.room.title'), 230), 54, tb.y + 15);
    body(c, 10.2, 500, p);
    c.fillStyle = p.muted;
    c.fillText(ellipsize(c, `${th.gameTitle} · ${th.t('lobby.meta')}`, 260), 54, tb.y + 32);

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

    /* ---------- 席位卡片 ---------- */
    const ROW_H = 42;
    const ROW_GAP = 5;
    const ar = 14;
    const seatRows = 1 + roomBots.length;
    const hasAdd = roomBots.length < 3;
    const addBlockH = hasAdd ? ROW_GAP + 34 : 0;
    body(c, 10.2, 500, p);
    const hintLines = wrapText(c, th.t('game.room.hostHint'), rowW);
    const inviteH = 34;
    const seatsH = PAD + 18 + 6 + seatRows * ROW_H + (seatRows - 1) * ROW_GAP + addBlockH + 8 + inviteH + 4 + hintLines.length * 14 + PAD;
    drawCard(c, p, CX, y, CW, seatsH, 22, { lip: 2 });
    const iy = y + PAD;
    body(c, 11.5, 700, p);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.members', { n: seatRows, max: 4 }), CX + 14, iy + 9);

    let ry = iy + 18 + 6;
    drawSeatRow(c, p, rowX, ry, rowW, ROW_H);
    const acy0 = ry + ROW_H / 2;
    drawAvatar(c, p, images, seatAvatarArt(0), rowX + 8 + ar, acy0, ar, selfName, p.surface2, p.accentD);
    body(c, 12.5, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const selfShown = ellipsize(c, selfName, rowW - (8 + ar * 2 + 10) - 116);
    c.fillText(selfShown, rowX + 8 + ar * 2 + 10, acy0 + 0.3);
    let tagX = rowX + 8 + ar * 2 + 10 + c.measureText(selfShown).width + 8;
    tagX += drawTagChip(c, p, tagX, acy0, th.t('game.room.host'), true) + 6;
    drawTagChip(c, p, tagX, acy0, th.t('game.room.you'), false);
    ry += ROW_H + ROW_GAP;

    for (let i = 0; i < roomBots.length; i++) {
      const bname = roomBots[i];
      const yc = ry + ROW_H / 2;
      drawSeatRow(c, p, rowX, ry, rowW, ROW_H);
      drawAvatar(c, p, images, seatAvatarArt(i + 1), rowX + 8 + ar, yc, ar, bname, th.playerSoft(i + 1), th.playerColor(i + 1));
      body(c, 12.5, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nameShown = ellipsize(c, bname, rowW - (8 + ar * 2 + 10) - 136);
      c.fillText(nameShown, rowX + 8 + ar * 2 + 10, yc + 0.3);
      drawTagChip(c, p, rowX + 8 + ar * 2 + 10 + c.measureText(nameShown).width + 8, yc, th.t('game.room.bot'), false);
      body(c, 10.2, 700, p);
      const rmTxt = th.t('game.room.removeBot');
      const rmW = Math.max(42, c.measureText(rmTxt).width + 20);
      const rmX = rowX + rowW - 8 - rmW;
      const rmY = ry + (ROW_H - 26) / 2;
      drawBtn(c, p, rmX, rmY, rmW, 26, rmTxt, 'ghost', true, 10.2);
      hitS(`room:removeBot:${i}`, rmX, rmY, rmW, 26, () => removeRoomBot(i));
      ry += ROW_H + ROW_GAP;
    }

    if (hasAdd) {
      const yc = ry + 17;
      drawSeatRow(c, p, rowX, ry, rowW, 34, true);
      body(c, 11.2, 700, p);
      const addTxt = th.t('game.room.addBot');
      const addW = 17 + c.measureText(addTxt).width;
      const sx0 = rowX + (rowW - addW) / 2;
      drawIconOn(c, 'plus', sx0 + 5, yc, 13, p.accentD);
      c.fillStyle = p.accentD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(addTxt, sx0 + 17, yc + 0.3);
      hitS('room:addBot', rowX, ry, rowW, 34, () => addRoomBot());
    }

    let by = iy + 18 + 6 + seatRows * ROW_H + (seatRows - 1) * ROW_GAP + addBlockH + 8;
    fillRRon(c, rowX, by, rowW, inviteH, 13, mixHex(p.accent, 12, p.surface2));
    strokeRRon(c, rowX + 0.75, by + 0.75, rowW - 1.5, inviteH - 1.5, 12.25, mixHex(p.accent, 38, p.surface), 1.4);
    body(c, 11.8, 700, p);
    const invTxt = th.t('game.room.invite');
    const invW = 18 + c.measureText(invTxt).width;
    const invX = rowX + (rowW - invW) / 2;
    drawIconOn(c, 'users', invX + 6, by + inviteH / 2, 14, p.accentD);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(invTxt, invX + 18, by + inviteH / 2 + 0.3);
    hitS('room:invite', rowX, by, rowW, inviteH, () => doInvite());
    by += inviteH + 4;
    body(c, 10.2, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of hintLines) {
      c.fillText(ln, rowX, by + 7);
      by += 14;
    }
    y += seatsH + 8;

    /* ---------- 配置卡片：人数 / 每回合时间 ---------- */
    const CFG_PAD = 12;
    const ROW_LABEL = 18;
    const SEG_H = 32;
    body(c, 10.2, 500, p);
    const tipLines = wrapText(c, th.t('game.supplyTip'), rowW - 4);
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 10 + ROW_LABEL + 6 + SEG_H + 10 + ROW_LABEL + 6 + SEG_H + 8 + tipLines.length * 15 + 4 + CFG_PAD;
    drawCard(c, p, CX, y, CW, cfgH, 22, { lip: 2 });
    let cy = y + CFG_PAD;

    const drawLabel = (text: string): void => {
      body(c, 11.2, 700, p);
      c.fillStyle = p.accentD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, CX + 14, cy + ROW_LABEL / 2 + 0.3);
      cy += ROW_LABEL + 6;
    };

    drawLabel(th.t('game.room.configPlayers'));
    const playerOpts = [2, 3, 4];
    const pSegs = drawSegRow(c, p, CX + 14, cy, CW - 28, SEG_H, playerOpts.map((n) => `${n} 人`), playerOpts.indexOf(roomPlayerCount()), true);
    for (let i = 0; i < playerOpts.length; i++) {
      const n = playerOpts[i];
      hitS(`room:players:${n}`, pSegs[i].x, cy, pSegs[i].w, SEG_H, () => setRoomPlayers(n));
    }
    cy += SEG_H + 10;

    drawLabel(th.t('game.room.configTimeout'));
    const tSegs = drawSegRow(
      c,
      p,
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
    cy += SEG_H + 10;

    // AI 难度
    drawLabel(th.t('game.room.configDifficulty'));
    const dSegs = drawSegRow(
      c,
      p,
      CX + 14,
      cy,
      CW - 28,
      SEG_H,
      DIFF_OPTIONS.map((d) => th.t(`game.room.difficulty.${d}`)),
      Math.max(0, DIFF_OPTIONS.indexOf(roomDifficulty)),
      true,
    );
    for (let i = 0; i < DIFF_OPTIONS.length; i++) {
      const d = DIFF_OPTIONS[i];
      hitS(`room:difficulty:${d}`, dSegs[i].x, cy, dSegs[i].w, SEG_H, () => {
        roomDifficulty = d;
        host.requestRender();
      });
    }
    cy += SEG_H + 8;
    body(c, 10.2, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of tipLines) {
      c.fillText(ln, CX + 16, cy + 7);
      cy += 15;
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
      fillRRon(c, DESIGN_W - 6.5, viewTop + 6, 3, trackH, 1.5, rgba(p.muted, 0.16));
      fillRRon(c, DESIGN_W - 6.5, thumbY, 3, thumbH, 1.5, rgba(p.muted, 0.42));
    }

    const canStart = roomBots.length >= 1;
    drawBtn(c, p, 18, btnY, DESIGN_W - 36, footH, th.t('game.room.start'), 'primary', canStart, 14.5);
    hit(api, 'room:start', 18, btnY, DESIGN_W - 36, footH, () => {
      if (!canStart) {
        showToast(th.t('game.room.needMore'));
        return;
      }
      startRoomGame();
    });
    if (toast) drawToast(c, p, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /* ====================================================================== *
   * 联机房间页（整屏）
   * ====================================================================== */

  function renderOnlineRoom(api: GameSlotApi): void {
    const c = api.ctx;
    const th = gtheme;
    const p = pal();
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
    /** 波多黎各：点自己的名牌可换一位「扮演角色」 */
    const canPickAvatar = room.status !== 'ended' && !!(selfMember && !selfMember.isBot);
    if (roomCfgOpen && (!onlineRoom || room.status !== 'waiting')) roomCfgOpen = false;
    c.save();
    hit(api, 'online:block', vx, vy, vw, vh, noop);

    const readyOn = !!(selfMember && selfMember.ready);
    const startLabel = canStart ? th.t('game.room.start') : members.length < minPlayers ? th.t('game.room.needMore') : th.t('game.remote.waitReady');
    const statusLine = th.t('game.room.members', { n: members.length, max: maxPlayers }) + ' · ' + th.t(isHost ? 'game.remote.statusHost' : 'game.remote.statusGuest');
    const btnY = api.layout.usableBottom - 10 - 46;
    const rows: RoomCfgRow[] = [
      {
        label: th.t('game.room.configTimeout'),
        labels: timeoutOptions.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) })),
        values: timeoutOptions,
        selected: Math.max(0, timeoutOptions.indexOf(timeout)),
        idPrefix: 'online:time',
        onPick: isHost ? (v) => updateOnlineConfig({ turnTimeoutSeconds: Number(v) }) : undefined,
      },
      {
        label: th.t('game.room.configDifficulty'),
        labels: diffOptions.map((d) => th.t(`game.room.difficulty.${d}`)),
        values: diffOptions,
        selected: Math.max(0, diffOptions.indexOf(difficulty)),
        idPrefix: 'online:difficulty',
        onPick: isHost ? (v) => updateOnlineConfig({ difficulty: String(v) }) : undefined,
      },
    ];
    drawOnlineRoomScene({
      c,
      vx,
      vy,
      vw,
      vh,
      topbarY: api.layout.topbar.y,
      usableBottom: api.layout.usableBottom,
      pal: {
        surface: p.surface,
        alt: p.surface2,
        text: p.text,
        muted: p.muted,
        primary: p.primary,
        onPrimary: p.onPrimary,
        accentSoft: p.pickedBg,
        accentDark: p.accentD,
        line: p.line,
        success: p.success,
        mutedChip: mixHex(p.muted, 14, p.surface),
        font: p.classic ? FONT_SERIF : FONT_SANS,
      },
      images,
      scenePath: th.roomScenePath(),
      gameId: 'island',
      themeId: th.themeId,
      t: (key, params) => th.t(key, params),
      room,
      members,
      isHost,
      maxPlayers,
      startLabel,
      canStart,
      onStart: () => {
        if (members.length < minPlayers) {
          showToast(th.t('game.room.needMore'));
          return;
        }
        if (!allReady) {
          showToast(th.t('game.remote.waitReady'));
          return;
        }
        onlineAction('startRoom', {});
      },
      readyLabel: readyOn ? th.t('game.remote.readyCancel') : th.t('game.remote.ready'),
      readyOn,
      onReady: () => onlineAction('readyRoom', { ready: !readyOn }),
      onBack: () => {
        onlineLeaveOpen = true;
        host.requestRender();
      },
      onCopy: () => copyRoomCode(),
      onShare: () => shareRoomCode(),
      onAddBot: () => {
        const pool = roomBotPool();
        const used = members.filter((m: any) => m.isBot).map((m: any) => m.nickname);
        const name = pool.find((n) => used.indexOf(n) < 0) || `机器人${used.length + 1}`;
        onlineAction('addBot', { name });
      },
      onRemoveBot: (pid) => onlineAction('removeBot', { pid }),
      avatarPath: (m, seatIndex) => {
        const k = avatarArtKeyOf(m && m.avatar);
        return k ? th.avatarArtByKey(k) : th.avatarArt(typeof m.seat === 'number' ? m.seat : seatIndex);
      },
      onSelfTap: canPickAvatar
        ? () => {
            roomCfgOpen = false;
            onlineLeaveOpen = false;
            avatarPickerOpen = true;
            host.requestRender();
          }
        : undefined,
      selfTapHint: canPickAvatar ? th.t('game.room.avatarHint') : '',
      hit: (id, x, y, w, h, fn) => hit(api, id, x, y, w, h, fn),
      botStyle: (m) => ({ soft: th.playerSoft(m.seat), main: th.playerColor(m.seat) }),
      menu: {
        open: roomCfgOpen,
        setOpen: (open) => {
          roomCfgOpen = open;
          if (open) avatarPickerOpen = false;
          host.requestRender();
        },
        rows,
        notes: [th.t(isHost ? 'game.remote.hostHint' : 'game.remote.memberHint')],
      },
      leave: {
        open: onlineLeaveOpen,
        title: th.t('game.remote.leaveTitle'),
        body: th.t(room.status === 'playing' ? 'game.remote.leaveBodyPlaying' : 'game.remote.leaveBody'),
        stay: th.t('game.remote.leaveStay'),
        go: th.t('game.exit.leave'),
        onStay: () => {
          onlineLeaveOpen = false;
          host.requestRender();
        },
        onGo: () => leaveOnlineAndExit(),
      },
      code: String(onlineCode || room.code || ''),
      statusLine,
    });

    if (avatarPickerOpen) {
      if (!canPickAvatar) avatarPickerOpen = false;
      else drawIslandAvatarPicker(api, vx, vy, vw, vh, members);
    }

    if (toast) drawToast(c, p, toast.msg, api.layout, btnY - 10);
    c.restore();
  }

  /**
   * 波多黎各房间页：选一位角色来扮演（四张立绘，2×2 卡片）。
   * 自己当前扮演的高亮；已被其他玩家扮演的置灰且点了提示换一位；点头像即生效（chooseAvatar）。
   */
  function drawIslandAvatarPicker(api: GameSlotApi, vx: number, vy: number, vw: number, vh: number, members: any[]): void {
    const c = api.ctx;
    const th = gtheme;
    const P = pal();
    const selfM = members.find((m: any) => m && m.isSelf && !m.isBot) || null;
    const cur = selfM ? String(selfM.avatar || '') : '';
    const close = () => {
      avatarPickerOpen = false;
      host.requestRender();
    };
    drawScrim(c, P, vx, vy, vw, vh);
    hit(api, 'online:avatarScrim', vx, vy, vw, vh, close);
    const w = 330;
    const h = 286;
    const x = (DESIGN_W - w) / 2;
    const y = Math.max(96, (DESIGN_H - h) / 2 - 14);
    drawCard(c, P, x, y, w, h, 22, { lip: 3 });
    body(c, 15, 800, P);
    c.fillStyle = P.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.room.avatarTitle'), x + w / 2, y + 30);
    const cellW = (w - 16 * 2 - 10) / 2;
    const cellH = 84;
    const gap = 10;
    const gx = x + 16;
    const gy = y + 50;
    for (let i = 0; i < ISLAND_AVATAR_ITEMS.length; i++) {
      const it = ISLAND_AVATAR_ITEMS[i];
      const col = i % 2;
      const row = (i - col) / 2;
      const cx = gx + col * (cellW + gap);
      const cy = gy + row * (cellH + gap);
      const mine = cur === it.id;
      const taken = !mine && members.some((m: any) => m && !m.isBot && !m.isSelf && m.avatar === it.id);
      const label = th.t(it.nameKey);
      // 底板：当前扮演的高亮描边；已被占的淡一些
      fillRRon(c, cx, cy, cellW, cellH, 16, mine ? P.pickedBg : rgba(P.surface2, taken ? 0.55 : 0.92));
      strokeRRon(c, cx + 0.75, cy + 0.75, cellW - 1.5, cellH - 1.5, 15.25, mine ? P.primary : P.line, mine ? 1.8 : 1.2);
      // 立绘
      const ar = 26;
      const acx = cx + 34;
      const acy = cy + cellH / 2 - 3;
      c.save();
      if (taken) c.globalAlpha = 0.45;
      drawAvatar(c, P, images, th.avatarArtByKey(it.key), acx, acy, ar, label, P.surface2, P.accentD);
      c.restore();
      // 名字 + 状态小标签（正在扮演 / 已有人扮演）
      body(c, 12.5, 800, P);
      c.fillStyle = taken ? P.muted : P.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, label, cellW - 78), acx + 34, acy - 9);
      const tagTxt = mine ? th.t('game.room.avatarYours') : taken ? th.t('game.room.avatarTakenTag') : '';
      if (tagTxt) {
        body(c, 9.2, 800, P);
        const maxTw = cellW - 78;
        const tw = Math.min(maxTw, Math.max(38, c.measureText(tagTxt).width + 12));
        const tx = acx + 34;
        const ty = acy + 4;
        fillRRon(c, tx, ty, tw, 15, 7.5, mine ? P.primary : mixHex(P.muted, 14, P.surface));
        c.fillStyle = mine ? P.onPrimary : P.muted;
        c.textAlign = 'center';
        c.fillText(ellipsize(c, tagTxt, tw - 4), tx + tw / 2, ty + 8);
      }
      hit(api, `online:pickAvatar:${it.id}`, cx, cy, cellW, cellH, () => {
        if (mine) {
          close();
          return;
        }
        if (taken) {
          showToast(th.t('game.room.avatarTaken'));
          return;
        }
        close();
        onlineAction('chooseAvatar', { avatar: it.id });
      });
    }
    const bw = 128;
    const bh = 34;
    drawBtn(c, P, x + (w - bw) / 2, y + h - 50, bw, bh, th.t('game.room.avatarClose'), 'primary', true, 12.5);
    hit(api, 'online:avatarClose', x + (w - bw) / 2, y + h - 50, bw, bh, close);
  }


  /* ====================================================================== *
   * 当前回合 / 主按钮动作
   * ====================================================================== */

  function isMyTurnNow(): boolean {
    if (mode !== 'game' || session.ended) return false;
    const v = session.view;
    if (!v || !Array.isArray(v.players) || !v.players.length) return false;
    return v.activePlayerId === session.selfId && v.phase !== 'GAME_OVER';
  }

  /* ====================================================================== *
   * 决策驱动交互（仿 web 版）：决策点 → 自动切页签 / 上浮抽屉 / 主次按钮语义
   * ====================================================================== */

  function defaultTabFor(phase: Phase): TabId {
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

  function decisionKeyOf(v: IslandPlayerView): string {
    return `${v.round}|${v.phase}|${v.activePlayerId || ''}|${v.actionSeq}`;
  }

  function clearConfirmTimer(): void {
    if (confirmTimer) {
      clearTimeout(confirmTimer);
      confirmTimer = 0;
    }
  }
  function clearLockedTimer(): void {
    if (lockedTimer) {
      clearTimeout(lockedTimer);
      lockedTimer = 0;
    }
  }
  function clearConfirm(): void {
    clearConfirmTimer();
    confirmKey = null;
  }
  function armConfirm(key: string): void {
    clearConfirmTimer();
    confirmKey = key;
    confirmTimer = setTimeout(() => {
      confirmTimer = 0;
      confirmKey = null;
      host.requestRender();
    }, 3200);
    host.requestRender();
  }

  function openDrawer(): void {
    if (mode !== 'game' || session.ended) return;
    if (!drawerOpen) drawerScroll = 0;
    drawerOpen = true;
    drawerDrag = null;
    host.requestRender();
  }
  function closeDrawer(): void {
    drawerOpen = false;
    drawerScroll = 0;
    drawerDrag = null;
    roleDetail = null;
    host.requestRender();
  }

  function emptyAlloc(me: IslandPlayerViewEntry): MayorAlloc {
    const plantations: Record<string, number> = {};
    for (const t of PLANTATION_IDS) plantations[t] = 0;
    const buildings: Record<string, number> = {};
    for (const b of me.buildings) buildings[b.id] = 0;
    return { plantations, quarries: 0, buildings };
  }
  function allocFromSuggested(me: IslandPlayerViewEntry, sug: (IslandAction & { type: 'MAYOR_PLACE' }) | undefined): MayorAlloc {
    const out = emptyAlloc(me);
    if (!sug || sug.type !== 'MAYOR_PLACE') return out;
    for (const t of PLANTATION_IDS) {
      const n = Number(((sug.plantations as any) || {})[t] ?? 0);
      out.plantations[t] = Math.max(0, Math.min(me.island.plantations[t] ?? 0, n));
    }
    out.quarries = Math.max(0, Math.min(me.island.quarries ?? 0, Number(sug.quarries ?? 0)));
    for (const b of me.buildings) {
      const cap = BUILDINGS[b.id].cap;
      out.buildings[b.id] = Math.max(0, Math.min(cap, Number(((sug.buildings as any) || {})[b.id] ?? 0)));
    }
    return out;
  }
  function initialAlloc(me: IslandPlayerViewEntry, hints: IslandHints): MayorAlloc {
    return allocFromSuggested(me, hints.mayor.suggested);
  }
  function allocTotal(a: MayorAlloc): number {
    let n = a.quarries || 0;
    for (const t of PLANTATION_IDS) n += a.plantations[t] || 0;
    for (const k of Object.keys(a.buildings)) n += a.buildings[k] || 0;
    return n;
  }
  function allocToAction(a: MayorAlloc): IslandAction {
    const plantations: Record<string, number> = {};
    for (const t of PLANTATION_IDS) plantations[t] = a.plantations[t] || 0;
    return { type: 'MAYOR_PLACE', plantations, quarries: a.quarries, buildings: { ...a.buildings } } as IslandAction;
  }

  function storePreviewOf(
    me: IslandPlayerViewEntry,
    keep: GoodId[],
    windrose: GoodId | null,
    slots: number,
  ): { kept: string; returned: string; returnedCount: number; valid: boolean } {
    const th = gtheme;
    const keptParts: string[] = [];
    const retParts: string[] = [];
    let returnedCount = 0;
    for (const gid of GOOD_IDS) {
      const held = me.goods[gid] ?? 0;
      if (held <= 0) continue;
      const keepN = keep.indexOf(gid) >= 0 ? held : windrose === gid ? 1 : 0;
      const back = held - keepN;
      if (keepN > 0) keptParts.push(`${th.goodShort(gid)}×${keepN}`);
      if (back > 0) {
        retParts.push(`${th.goodShort(gid)}×${back}`);
        returnedCount += back;
      }
    }
    const sep = th.t('log.listSep') || '、';
    const none = th.t('log.none');
    const kept = keptParts.length ? keptParts.join(sep) : none;
    const returned = retParts.length ? retParts.join(sep) : none;
    const windOk = windrose === null || ((me.goods[windrose] ?? 0) > 0 && keep.indexOf(windrose) < 0);
    const valid = keep.length <= slots && windOk && returnedCount > 0;
    return { kept, returned, returnedCount, valid };
  }

  function endRisksOf(v: IslandPlayerView, me: IslandPlayerViewEntry, action: IslandAction): EndRisk[] {
    const risks: EndRisk[] = [];
    if (v.endTriggered) return risks;
    if (action.type === 'BUILDER_BUILD') {
      const def = BUILDINGS[action.buildingId];
      if (def && me.citySpacesUsed + def.spaces === 12) risks.push({ kind: 'city12' });
      return risks;
    }
    if (action.type === 'CAPTAIN_LOAD') {
      const opt = v.hints.captain.loads.find((o) => o.kind === 'ship' && o.good === action.good && (o.shipIndex ?? 0) === (action.shipIndex ?? 0));
      if (opt && v.vpPool > 0 && opt.vp >= v.vpPool) risks.push({ kind: 'vp_pool', n: v.vpPool });
      return risks;
    }
    if (action.type === 'CAPTAIN_WHARF') {
      const opt = v.hints.captain.loads.find((o) => o.kind === 'wharf' && o.good === action.good);
      if (opt && v.vpPool > 0 && opt.vp >= v.vpPool) risks.push({ kind: 'vp_pool', n: v.vpPool });
      return risks;
    }
    if (action.type === 'MAYOR_PLACE') {
      const rs = v.roleState as unknown as { stage?: string; placeIndex?: number; chooserSeat?: number } | null;
      if (!rs || rs.stage !== 'place' || typeof rs.placeIndex !== 'number' || typeof rs.chooserSeat !== 'number') return risks;
      const n = v.players.length;
      let emptyBuildings = 0;
      for (let idx = 0; idx < n; idx += 1) {
        const seat = (rs.chooserSeat + idx) % n;
        const p = v.players.find((x) => x.seat === seat);
        if (!p) continue;
        if (idx < rs.placeIndex) {
          for (const b of p.buildings) emptyBuildings += Math.max(0, BUILDINGS[b.id].cap - b.colonists);
        } else if (idx === rs.placeIndex) {
          for (const b of p.buildings) {
            const placed = Math.max(0, Math.min(BUILDINGS[b.id].cap, Number(((action.buildings as any) || {})[b.id] ?? 0)));
            emptyBuildings += BUILDINGS[b.id].cap - placed;
          }
        } else {
          const t = p.totalColonists;
          const cap = p.islandFilled + p.buildings.reduce((a, b) => a + BUILDINGS[b.id].cap, 0);
          const auto = t === 0 || cap === 0 || t >= cap;
          if (!auto) return risks;
          if (t === 0) for (const b of p.buildings) emptyBuildings += BUILDINGS[b.id].cap;
        }
      }
      const need = Math.max(n, emptyBuildings);
      if (v.colonistSupply < need) risks.push({ kind: 'colonists', supply: v.colonistSupply, need });
    }
    return risks;
  }
  function endRiskText(r: EndRisk): string {
    if (r.kind === 'city12') return gtheme.t('confirm.endCity');
    if (r.kind === 'vp_pool') return gtheme.t('confirm.endVp', { n: r.n });
    return gtheme.t('confirm.endColonists', { supply: r.supply, need: r.need });
  }

  function resetDraft(v: IslandPlayerView): void {
    sel = emptySel();
    keepKinds = [];
    windroseGood = null;
    clearConfirm();
    clearLockedTimer();
    lockedSeq = null;
    pendingEnd = null;
    drawerDrag = null;
    roleDetail = null;
    const me = meOf(v);
    alloc = v.phase === 'MAYOR_PLACE' && me ? initialAlloc(me, v.hints) : null;
  }

  function canSubmitNow(): boolean {
    if (mode !== 'game' || session.ended) return false;
    const v = session.view;
    if (!v || !Array.isArray(v.players) || v.phase === 'GAME_OVER') return false;
    if (!v.hints.canAct || v.activePlayerId !== session.selfId) return false;
    return lockedSeq !== v.actionSeq;
  }

  function submitNow(action: IslandAction): void {
    if (!canSubmitNow()) return;
    const seq = session.view.actionSeq;
    lockedSeq = seq;
    clearConfirm();
    clearLockedTimer();
    const ok = act(action);
    if (!ok) {
      lockedSeq = null;
      return;
    }
    if (onlineSession) onlineSelfMoveUntil = Date.now() + 15000;
    // 联机为异步提交：若服务器回包较慢，2.4s 后解锁避免一直点不动
    lockedTimer = setTimeout(() => {
      lockedTimer = 0;
      const vv = session.view;
      if (lockedSeq === seq && vv && vv.actionSeq === seq) {
        lockedSeq = null;
        host.requestRender();
      }
    }, 2400);
  }

  function runAction(action: IslandAction): void {
    if (!canSubmitNow()) return;
    const v = session.view;
    const me = meOf(v);
    const risks = me ? endRisksOf(v, me, action) : [];
    if (risks.length > 0) {
      pendingEnd = { action, risks };
      clearConfirm();
      host.requestRender();
      return;
    }
    submitNow(action);
  }

  function roleTakeOf(role: RoleId): number {
    const r = session.view.roles[role];
    return (r ? r.doubloons : 0) + (role === 'role_prospector' ? 1 : 0);
  }

  function onSecondaryKey(
    key: string,
    action: IslandAction,
    label: (confirming: boolean) => string,
  ): { label: string; confirm: boolean; onClick: () => void } {
    const confirming = confirmKey === key;
    return {
      label: label(confirming),
      confirm: confirming,
      onClick: () => {
        if (!canSubmitNow()) return;
        if (confirmKey === key) submitNow(action);
        else armConfirm(key);
      },
    };
  }

  function computeActionBar(): ActionBarSpec {
    const th = gtheme;
    const v = session.view;
    const me = meOf(v) as IslandPlayerViewEntry;
    const my = isMyTurnNow();
    const activeName = v.activePlayerId ? session.playerName(v.activePlayerId) || '' : '';
    if (!my || !v.hints.canAct || !me) {
      const waiting = th.t('top.waiting', { player: activeName });
      return {
        main: { label: waiting, enabled: false, waiting: true },
        secondary: { label: th.t(`phase.${v.phase}`), enabled: false },
        hint: phaseHintText(v),
        onMain: () => showToast(th.t('toast.notYourTurn')),
        onSecondary: () => {},
      };
    }
    const dis = lockedSeq === v.actionSeq;
    const openFirst = (): boolean => {
      if (!drawerOpen) {
        openDrawer();
        return true;
      }
      return false;
    };
    const toastHint = (msg: string): void => {
      if (msg) showToast(msg);
    };
    switch (v.phase) {
      case 'ROLE_SELECT': {
        const role = sel.role;
        const ok = !!role && v.hints.selectableRoles.indexOf(role) >= 0;
        const hint = th.t('drawer.role_select') + ' · ' + th.t('game.quota', { picked: v.picksThisRound[session.selfId] || 0, quota: v.roleQuota });
        const plus = ok && role ? ` +${roleTakeOf(role)}` : '';
        return {
          hint,
          main: { label: th.t('action.choose_role') + plus, enabled: !dis && (!drawerOpen || ok) },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !role) {
              toastHint(th.t('err.ROLE_NOT_AVAILABLE'));
              return;
            }
            submitNow({ type: 'SELECT_ROLE', role } as IslandAction);
          },
        };
      }
      case 'SETTLER_HACIENDA': {
        const hint = th.t('game.haciendaHint');
        return {
          hint,
          main: { label: th.t('action.hacienda_draw'), enabled: !dis },
          secondary: {
            label: th.t('action.skip_hacienda'),
            enabled: !dis,
            onClick: () => {
              if (canSubmitNow()) submitNow({ type: 'SETTLER_HACIENDA', draw: false } as IslandAction);
            },
          },
          onMain: () => {
            if (canSubmitNow()) submitNow({ type: 'SETTLER_HACIENDA', draw: true } as IslandAction);
          },
        };
      }
      case 'SETTLER_PICK': {
        const tile = sel.tile;
        const ok = !!tile && v.hints.settler.pickOptions.indexOf(tile) >= 0;
        const hint = tile && ok ? th.t('game.settlerSelected', { tile: th.tileLabel(tile) }) : th.t('game.settlerHint');
        const sc = onSecondaryKey('pass_pick', { type: 'SETTLER_PICK', tile: null } as IslandAction, (c) =>
          c ? th.t('action.confirm_pass') : th.t('action.pass_pick'),
        );
        return {
          hint,
          main: { label: th.t('action.take_tile'), enabled: !dis && (!drawerOpen || ok) },
          secondary: { label: sc.label, enabled: !dis, confirm: sc.confirm, onClick: sc.onClick },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !tile) {
              toastHint(th.t('game.settlerHint'));
              return;
            }
            submitNow({ type: 'SETTLER_PICK', tile } as IslandAction);
          },
        };
      }
      case 'MAYOR_TAKE': {
        const hint = th.t('drawer.mayor_take');
        const sc = onSecondaryKey('pass_take', { type: 'MAYOR_TAKE', take: false } as IslandAction, (c) =>
          c ? th.t('action.confirm_pass') : th.t('action.pass_take'),
        );
        return {
          hint,
          main: { label: th.t('action.take_colonist'), enabled: !dis },
          secondary: { label: sc.label, enabled: !dis, confirm: sc.confirm, onClick: sc.onClick },
          onMain: () => {
            if (canSubmitNow()) submitNow({ type: 'MAYOR_TAKE', take: true } as IslandAction);
          },
        };
      }
      case 'MAYOR_PLACE': {
        const cur = alloc || initialAlloc(me, v.hints);
        const total = allocTotal(cur);
        const must = v.hints.mayor.mustPlace;
        const ok = total === must;
        const hint = th.t('game.mayorSummary', { total: v.hints.mayor.totalColonists, circles: v.hints.mayor.totalCircles, must });
        return {
          hint,
          main: { label: th.t('action.confirm_place'), enabled: !dis && (!drawerOpen || ok) },
          secondary: {
            label: th.t('action.suggest_place'),
            enabled: !dis,
            onClick: () => {
              alloc = initialAlloc(me, v.hints);
              clearConfirm();
              host.requestRender();
            },
          },
          onMain: () => {
            if (openFirst()) return;
            if (!ok) {
              toastHint(th.errText('INVALID_PLACEMENT'));
              return;
            }
            runAction(allocToAction(cur));
          },
        };
      }
      case 'BUILDER': {
        const bid = sel.build;
        const ok = !!bid && v.hints.builder.buildable.some((b) => b.buildingId === bid);
        const hint = bid && ok ? th.t('game.buildPicked', { name: th.buildingShort(bid) }) : th.t('game.buildHint');
        const sc = onSecondaryKey('pass_build', { type: 'BUILDER_PASS' } as IslandAction, (c) =>
          c ? th.t('action.confirm_pass') : th.t('action.pass_build'),
        );
        return {
          hint,
          main: { label: th.t('action.build'), enabled: !dis && (!drawerOpen || ok) },
          secondary: { label: sc.label, enabled: !dis, confirm: sc.confirm, onClick: sc.onClick },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !bid) {
              toastHint(th.t('game.buildHint'));
              return;
            }
            runAction({ type: 'BUILDER_BUILD', buildingId: bid } as IslandAction);
          },
        };
      }
      case 'CRAFTSMAN': {
        const good = sel.extra;
        const ok = !!good && v.hints.craftsman.privilegeOptions.indexOf(good) >= 0;
        const hint = th.t('drawer.craftsman');
        const sc = onSecondaryKey('skip_extra', { type: 'CRAFTSMAN_EXTRA', good: null } as IslandAction, (c) =>
          c ? th.t('action.confirm_pass') : th.t('action.skip_extra'),
        );
        return {
          hint,
          main: { label: th.t('action.take_extra'), enabled: !dis && (!drawerOpen || ok) },
          secondary: { label: sc.label, enabled: !dis, confirm: sc.confirm, onClick: sc.onClick },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !good) {
              toastHint(th.errText('GOOD_NOT_AVAILABLE'));
              return;
            }
            submitNow({ type: 'CRAFTSMAN_EXTRA', good } as IslandAction);
          },
        };
      }
      case 'TRADER': {
        const good = sel.sell;
        const ok = !!good && v.hints.trader.sellable.some((s) => s.good === good);
        const hint = th.t('game.traderHint');
        const sc = onSecondaryKey('pass_sell', { type: 'TRADER_SELL', good: null } as IslandAction, (c) =>
          c ? th.t('action.confirm_pass') : th.t('action.pass_sell'),
        );
        return {
          hint,
          main: { label: th.t('action.sell'), enabled: !dis && (!drawerOpen || ok) },
          secondary: { label: sc.label, enabled: !dis, confirm: sc.confirm, onClick: sc.onClick },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !good) {
              toastHint(v.hints.trader.tradeHouseFull ? th.errText('TRADE_HOUSE_FULL') : th.errText('GOOD_NOT_AVAILABLE'));
              return;
            }
            submitNow({ type: 'TRADER_SELL', good } as IslandAction);
          },
        };
      }
      case 'CAPTAIN': {
        const ld = sel.load;
        const ok =
          !!ld &&
          v.hints.captain.loads.some((o) =>
            o.good === ld.good && (o.kind === 'wharf' ? ld.kind === 'wharf' : ld.kind === 'ship' && o.shipIndex === ld.shipIndex),
          );
        const wharf = !!ld && ld.kind === 'wharf';
        const wharfConfirm = wharf && confirmKey === 'wharf';
        const hint = ok && ld ? th.t('game.loadSummary', { count: loadCount(ld), good: th.goodShort(ld.good), vp: loadVp(ld) }) : th.t('game.captainHint');
        return {
          hint,
          main: {
            label: wharfConfirm ? th.t('action.confirm_wharf') : th.t('action.load'),
            enabled: !dis && (!drawerOpen || ok),
            confirm: wharfConfirm,
          },
          onMain: () => {
            if (openFirst()) return;
            if (!ok || !ld) {
              toastHint(th.t('game.captainHint'));
              return;
            }
            if (ld.kind === 'wharf') {
              if (confirmKey !== 'wharf') {
                armConfirm('wharf');
                return;
              }
              runAction({ type: 'CAPTAIN_WHARF', good: ld.good } as IslandAction);
              return;
            }
            runAction({ type: 'CAPTAIN_LOAD', good: ld.good, shipIndex: ld.shipIndex ?? 0 } as IslandAction);
          },
        };
      }
      case 'CAPTAIN_STORE': {
        const slots = v.hints.captain.warehouseSlots;
        const preview = storePreviewOf(me, keepKinds, windroseGood, slots);
        const hint = th.t('game.storeHint') + ' · ' + th.t('game.storeSlots', { n: slots });
        return {
          hint,
          main: { label: th.t('action.confirm_store'), enabled: !dis && (!drawerOpen || preview.valid) },
          secondary: {
            label: th.t('action.suggest_store'),
            enabled: !dis,
            onClick: () => {
              const sug = v.hints.captain.suggestedStore;
              keepKinds = sug && sug.type === 'CAPTAIN_STORE' ? (sug.warehouseKinds || []).slice() : [];
              windroseGood = sug && sug.type === 'CAPTAIN_STORE' ? sug.windroseGood || null : null;
              clearConfirm();
              host.requestRender();
            },
          },
          onMain: () => {
            if (openFirst()) return;
            if (!preview.valid) {
              toastHint(th.errText('INVALID_STORAGE'));
              return;
            }
            const actn: any = { type: 'CAPTAIN_STORE', warehouseKinds: keepKinds.slice() };
            if (windroseGood) actn.windroseGood = windroseGood;
            submitNow(actn as IslandAction);
          },
        };
      }
      default:
        return { hint: '', main: { label: th.t('phase.GAME_OVER'), enabled: false }, onMain: () => {} };
    }
  }

  function loadCount(ld: LoadSel): number {
    const v = session.view;
    const h = v.hints && v.hints.captain ? v.hints.captain.loads : [];
    const o = h.find((x) => x.good === ld.good && (x.kind === 'wharf' ? ld.kind === 'wharf' : ld.kind === 'ship' && x.shipIndex === ld.shipIndex));
    return o ? o.count : 0;
  }

  function loadVp(ld: LoadSel): number {
    const v = session.view;
    const h = v.hints && v.hints.captain ? v.hints.captain.loads : [];
    const o = h.find((x) => x.good === ld.good && (x.kind === 'wharf' ? ld.kind === 'wharf' : ld.kind === 'ship' && x.shipIndex === ld.shipIndex));
    return o ? o.vp : 0;
  }

  function doMain(): void {
    if (mode !== 'game' || session.ended) return;
    if (autoPilot) {
      resumeControl();
      return;
    }
    computeActionBar().onMain();
  }

  function doSecondary(): void {
    if (mode !== 'game' || session.ended || autoPilot) return;
    const bar = computeActionBar();
    if (bar.secondary && bar.secondary.onClick) bar.secondary.onClick();
  }

  /* ---------- 选择处理 ---------- */

  /** 点职业头像：可选则记为草稿并上浮抽屉（直接展示该职业的详细说明）；不可选则提示（离线 / 已被选 / 配额已满）并展示说明 */
  function selectRole(role: RoleId): void {
    const v = session.view;
    if (!v || !Array.isArray(v.players) || v.phase !== 'ROLE_SELECT') return;
    tab = 'players';
    if (!isMyTurnNow()) {
      roleDetail = role;
      openDrawer();
      return;
    }
    const rinfo = v.roles[role];
    if (rinfo.selectedBy === session.selfId) {
      roleDetail = role;
      openDrawer();
      return;
    }
    if (rinfo.selectedBy) {
      showToast(gtheme.t('err.ROLE_ALREADY_TAKEN'));
      roleDetail = role;
      openDrawer();
      return;
    }
    if (v.hints.selectableRoles.indexOf(role) < 0) {
      showToast(rinfo.inPlay ? gtheme.t('err.ROLE_NOT_AVAILABLE') : gtheme.t('game.roleOffToast', { n: v.players.length, role: gtheme.roleLabel(role) }));
      roleDetail = role;
      openDrawer();
      return;
    }
    sel.role = role;
    clearConfirm();
    roleDetail = role;
    openDrawer();
  }

  function dPickTile(tile: IslandTileId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'SETTLER_PICK') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (v.hints.settler.pickOptions.indexOf(tile) < 0) {
      showToast(gtheme.errText(tile === 'quarry' ? 'QUARRY_UNAVAILABLE' : 'TILE_NOT_AVAILABLE'));
      return;
    }
    sel.tile = tile;
    clearConfirm();
    host.requestRender();
  }

  function dPickBuild(id: BuildingId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'BUILDER' || !v.hints.builder.buildable.some((b) => b.buildingId === id)) {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    sel.build = id;
    clearConfirm();
    host.requestRender();
  }

  function dPickSell(good: GoodId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'TRADER') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (!v.hints.trader.sellable.some((s) => s.good === good)) {
      showToast(v.hints.trader.tradeHouseFull ? gtheme.errText('TRADE_HOUSE_FULL') : gtheme.errText('GOOD_NOT_AVAILABLE'));
      return;
    }
    sel.sell = good;
    clearConfirm();
    host.requestRender();
  }

  function dPickExtra(good: GoodId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CRAFTSMAN') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (v.hints.craftsman.privilegeOptions.indexOf(good) < 0) {
      showToast(gtheme.errText('GOOD_NOT_AVAILABLE'));
      return;
    }
    sel.extra = good;
    clearConfirm();
    host.requestRender();
  }

  function dPickLoad(o: { kind: 'ship' | 'wharf'; good: GoodId; shipIndex?: number }): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CAPTAIN') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    const ok = v.hints.captain.loads.some((x) =>
      x.good === o.good && (x.kind === 'wharf' ? o.kind === 'wharf' : o.kind === 'ship' && x.shipIndex === o.shipIndex),
    );
    if (!ok) {
      showToast(gtheme.errText('ILLEGAL_LOAD'));
      return;
    }
    sel.load = { kind: o.kind, good: o.good, shipIndex: o.shipIndex };
    clearConfirm();
    host.requestRender();
  }

  function dStepAlloc(kind: 'plant' | 'quarry' | 'bld', id: string, delta: number): void {
    const v = session.view;
    const me = meOf(v) as IslandPlayerViewEntry;
    if (!me || !isMyTurnNow() || v.phase !== 'MAYOR_PLACE') return;
    const cur = alloc || initialAlloc(me, v.hints);
    const total = allocTotal(cur);
    const must = v.hints.mayor.mustPlace;
    if (delta > 0 && total >= must) return;
    if (kind === 'plant') {
      const cap = (me.island.plantations as any)[id] ?? 0;
      const next = Math.max(0, Math.min(cap, (cur.plantations[id] || 0) + delta));
      alloc = { ...cur, plantations: { ...cur.plantations, [id]: next } };
    } else if (kind === 'quarry') {
      const next = Math.max(0, Math.min(me.island.quarries ?? 0, cur.quarries + delta));
      alloc = { ...cur, quarries: next };
    } else {
      const cap = BUILDINGS[id as BuildingId].cap;
      const next = Math.max(0, Math.min(cap, (cur.buildings[id] || 0) + delta));
      alloc = { ...cur, buildings: { ...cur.buildings, [id]: next } };
    }
    clearConfirm();
    host.requestRender();
  }

  function dToggleKeep(gid: GoodId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CAPTAIN_STORE') return;
    const slots = v.hints.captain.warehouseSlots;
    if (keepKinds.indexOf(gid) >= 0) keepKinds = keepKinds.filter((x) => x !== gid);
    else if (keepKinds.length < slots) keepKinds = keepKinds.concat(gid);
    if (windroseGood === gid) windroseGood = null;
    clearConfirm();
    host.requestRender();
  }

  function dPickWindrose(gid: GoodId | null): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CAPTAIN_STORE') return;
    if (gid && keepKinds.indexOf(gid) >= 0) return;
    windroseGood = gid;
    clearConfirm();
    host.requestRender();
  }

  function selectTile(tile: IslandTileId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'SETTLER_PICK') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (v.hints.settler.pickOptions.indexOf(tile) < 0) {
      showToast(gtheme.errText(tile === 'quarry' ? 'QUARRY_UNAVAILABLE' : 'TILE_NOT_AVAILABLE'));
      return;
    }
    sel.tile = tile;
    clearConfirm();
    if (!drawerOpen) setTab('island');
    host.requestRender();
  }

  function selectBuilding(id: BuildingId): void {
    const v = session.view;
    const my = isMyTurnNow();
    const buildable = my && v.phase === 'BUILDER' && v.hints.builder.buildable.some((b) => b.buildingId === id);
    if (buildable) {
      sel.build = id;
      clearConfirm();
      tab = 'city';
      if (!drawerOpen) openDrawer();
      host.requestRender();
      return;
    }
    overlay = { kind: 'building', id };
    host.requestRender();
  }

  function selectSell(good: GoodId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'TRADER') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (!v.hints.trader.sellable.some((s) => s.good === good)) {
      showToast(v.hints.trader.tradeHouseFull ? gtheme.errText('TRADE_HOUSE_FULL') : gtheme.errText('GOOD_NOT_AVAILABLE'));
      return;
    }
    sel.sell = good;
    clearConfirm();
    if (!drawerOpen) setTab('goods');
    host.requestRender();
  }

  function selectExtra(good: GoodId): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CRAFTSMAN') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (v.hints.craftsman.privilegeOptions.indexOf(good) < 0) {
      showToast(gtheme.errText('GOOD_NOT_AVAILABLE'));
      return;
    }
    sel.extra = good;
    clearConfirm();
    if (!drawerOpen) setTab('goods');
    host.requestRender();
  }

  function selectLoad(ld: LoadSel): void {
    const v = session.view;
    if (!isMyTurnNow() || v.phase !== 'CAPTAIN') {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    const ok = v.hints.captain.loads.some((o) => o.good === ld.good && (o.kind === 'wharf' ? ld.kind === 'wharf' : ld.kind === 'ship' && o.shipIndex === ld.shipIndex));
    if (!ok) {
      showToast(gtheme.errText('ILLEGAL_LOAD'));
      return;
    }
    sel.load = { kind: ld.kind, good: ld.good, shipIndex: ld.shipIndex };
    clearConfirm();
    if (!drawerOpen) setTab('goods');
    host.requestRender();
  }

  /* ---------- 小部件 ---------- */

  /**
   * 设计稿美术图标：圆角方图 + 轻投影 + 白描边（与 specs/island-ui 的贴纸相框一致）；缺图时回退纯色底。
   * frame=false 用于已经坐在白色槽位里的图（橱窗 / 货船 / 货格）。
   */
  function drawArtIcon(c: any, img: any, x: number, y: number, size: number, r: number, fallbackBg: string, p: Pal, frame: boolean | string = true): void {
    if (img) {
      fillRRon(c, x + 0.6, y + 1.5, size, size, r, 'rgba(120,80,50,0.16)');
      drawPic(c, img, x, y, size, size, r, '#FBF3E2');
      if (frame) {
        const col = typeof frame === 'string' ? frame : p.classic ? 'rgba(247,236,210,0.95)' : 'rgba(255,255,255,0.95)';
        strokeRRon(c, x + 0.65, y + 0.65, size - 1.3, size - 1.3, Math.max(0.5, r - 0.65), col, Math.max(1.1, size * 0.042));
      }
      return;
    }
    drawPic(c, null, x, y, size, size, r, fallbackBg);
  }

  /**
   * 页签大卡卡面：铺主题底图（四张卡各取底图的不同窗口）+ 奶油纱罩，底部文字区再压柔光，保证页签名可读。
   * img 缺省时回退为纯奶油底（与旧版一致）。
   */
  function drawTabArtFace(c: any, p: Pal, img: any, x: number, y: number, w: number, h: number, r: number, idx: number): void {
    c.save();
    rrPathOn(c, x, y, w, h, r);
    c.clip();
    c.fillStyle = p.surface;
    c.fillRect(x, y, w, h);
    if (img) {
      const iw = img.width || 1;
      const ih = img.height || 1;
      const sc = Math.max(w / iw, h / ih);
      const dw = iw * sc;
      const dh = ih * sc;
      const frac = [0.05, 0.32, 0.58, 0.84][((idx % 4) + 4) % 4];
      c.drawImage(img, x + (w - dw) / 2, y - (dh - h) * frac, dw, dh);
      // 奶油纱罩：把底图压成淡淡的卡面底纹
      c.fillStyle = rgba(p.surface, p.classic ? 0.34 : 0.38);
      c.fillRect(x, y, w, h);
      // 底部文字区柔光：页签名清晰
      const lg = c.createLinearGradient(0, y + h * 0.48, 0, y + h);
      lg.addColorStop(0, rgba(p.surface, 0));
      lg.addColorStop(0.6, rgba(p.surface, 0.72));
      lg.addColorStop(1, rgba(p.surface, 0.95));
      c.fillStyle = lg;
      c.fillRect(x, y + h * 0.48, w, h * 0.52);
    }
    c.restore();
  }

  function drawSectionHead(
    c: any,
    p: Pal,
    x: number,
    y: number,
    w: number,
    title: string,
    opts?: { iconPath?: string; iconKind?: 'town'; pill?: string; pillPrimary?: boolean; rightText?: string },
  ): void {
    let tx = x;
    const cy = y + 13;
    if (opts?.iconPath || opts?.iconKind) {
      const ix = x;
      const iy = y;
      const img = opts.iconPath ? images[opts.iconPath] : null;
      if (img) drawArtIcon(c, img, ix, iy, 26, 9, p.surface2, p);
      else {
        fillRRon(c, ix, iy, 26, 26, 9, p.surface2);
        if (opts.iconKind === 'town') drawIconOn(c, 'layers', ix + 13, iy + 13, 14, p.accentD);
        strokeRRon(c, ix + 0.6, iy + 0.6, 24.8, 24.8, 8.4, p.cardLine, 1.2);
      }
      tx = x + 32;
    }
    // 右侧宽度：胶囊 + 右侧文字（右侧文字只吃标题与胶囊之外的剩余宽度，标题优先，避免叠字）
    body(c, p.classic ? 14.5 : 14.5, 700, p);
    const titleFullW = c.measureText(title).width;
    let pillW = 0;
    if (opts?.pill) {
      body(c, 9, 700, p);
      pillW = Math.min(150, c.measureText(opts.pill).width) + 14 + 6;
    }
    const maxTitleW = Math.max(60, x + w - tx - pillW - 8);
    const titleAvailW = Math.min(titleFullW, maxTitleW);
    let rtW = 0;
    if (opts?.rightText) {
      body(c, 8.6, 500, p);
      const rtFull = c.measureText(opts.rightText).width;
      const avail = x + w - tx - titleAvailW - pillW - 10;
      if (avail >= 28) rtW = Math.max(0, Math.min(rtFull, avail));
    }
    const rightW = pillW + (rtW > 0 ? rtW + 4 : 0);
    void rightW;
    body(c, p.classic ? 14.5 : 14.5, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, title, maxTitleW), tx, cy + 0.4);
    let rx = x + w;
    if (opts?.pill) {
      body(c, 9, 700, p);
      const pw = pillW - 6;
      drawPill(c, p, rx - pw, cy, opts.pill, !!opts.pillPrimary);
      rx -= pillW;
    }
    if (opts?.rightText && rtW > 0) {
      body(c, 8.6, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, opts.rightText, rtW), rx, cy + 0.4);
    }
  }

  /** 内容区里的提示条（返回占用高度） */
  function drawHintBox(c: any, p: Pal, x: number, y: number, w: number, text: string): number {
    if (!text) return 0;
    body(c, 9.2, 500, p);
    const lines = wrapText(c, text, w - 34);
    const h = Math.max(28, lines.length * 13.4 + 12);
    drawCard(c, p, x, y, w, h, 12, { fill: p.hintBg, line: p.dash, lip: 0, soft: true });
    drawInfo(c, x + 15, y + h / 2, 13, p.accentD);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    let ty = y + (h - lines.length * 13.4) / 2;
    for (const ln of lines) {
      c.fillText(ln, x + 26, ty + 7);
      ty += 13.4;
    }
    return h;
  }

  function phaseHintText(v: IslandPlayerView): string {
    const th = gtheme;
    switch (v.phase) {
      case 'ROLE_SELECT':
        return th.t('drawer.role_select') + ' · ' + th.t('game.quota', { picked: v.picksThisRound[session.selfId] || 0, quota: v.roleQuota });
      case 'SETTLER_HACIENDA':
        return th.t('game.haciendaHint');
      case 'SETTLER_PICK':
        return th.t('game.settlerHint');
      case 'MAYOR_TAKE':
        return th.t('drawer.mayor_take');
      case 'MAYOR_PLACE':
        return th.t('game.mayorSummary', { total: v.hints.mayor.totalColonists, circles: v.hints.mayor.totalCircles, must: v.hints.mayor.mustPlace });
      case 'BUILDER':
        return th.t('game.buildHint');
      case 'CRAFTSMAN':
        return th.t('drawer.craftsman');
      case 'TRADER':
        return th.t('game.traderHint');
      case 'CAPTAIN':
        return th.t('game.captainHint');
      case 'CAPTAIN_STORE':
        return th.t('game.storeHint') + ' · ' + th.t('game.storeSlots', { n: v.hints.captain.warehouseSlots });
      default:
        return th.t('game.supplyTip');
    }
  }

  /* ====================================================================== *
   * 页签内容 ① 玩家（职业卡 + 同桌）
   * ====================================================================== */

  /** 内容区可视范围判断（yTop 为内容坐标系里的顶部，scroll 为当前滚动偏移）：屏幕外的项跳过绘制 */
  function inContentView(yTop: number, h: number, scroll: number, margin = 20): boolean {
    if (!contentRect) return true;
    const top = contentRect.y + scroll - margin;
    const bot = contentRect.y + contentRect.h + scroll + margin;
    return yTop + h >= top && yTop <= bot;
  }

  function drawPlayersTab(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y0: number): number {
    const th = gtheme;
    const my = isMyTurnNow();
    const scroll = tabScroll.players;
    let y = y0;
    const picked = v.picksThisRound[me.id] || 0;
    drawSectionHead(c, p, x, y, w, th.term('role'), {
      pill: th.t('game.quota', { picked, quota: v.roleQuota }),
      pillPrimary: true,
      rightText: th.t('top.round', { round: v.round }),
    });
    y += 30;
    const gap = 7;
    const cw = (w - gap * 3) / 4;
    const ch = 96;
    const canPickPhase = my && v.phase === 'ROLE_SELECT' && v.hints.canAct && !autoPilot;
    const selRole = canPickPhase ? sel.role : null;
    for (let i = 0; i < 8; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = x + col * (cw + gap);
      const cy = y + row * (ch + gap);
      if (!inContentView(cy, ch, scroll)) continue;
      if (i === 7) {
        // 第 8 格：选角拿金币提示卡
        drawCard(c, p, cx, cy, cw, ch, 14, { fill: p.softBg, line: p.dash, lip: 0, soft: true });
        drawCoin(c, cx + cw / 2, cy + 33, 13.5);
        body(c, 10.4, 700, p);
        c.fillStyle = p.accentD;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.term('doubloon'), cw - 8), cx + cw / 2, cy + 58);
        body(c, 7.8, 500, p);
        c.fillStyle = p.muted;
        const tipLines = wrapText(c, th.t('game.coinHint'), cw - 6).slice(0, 2);
        let ty = cy + 72;
        for (const ln of tipLines) {
          c.fillText(ln, cx + cw / 2, ty);
          ty += 10.4;
        }
        continue;
      }
      const role = ROLE_IDS[i];
      const rinfo = v.roles[role];
      const isMine = rinfo.selectedBy === session.selfId;
      const takenByOther = !!rinfo.selectedBy && !isMine;
      const off = !rinfo.inPlay;
      const isSel = selRole === role && !rinfo.selectedBy && rinfo.inPlay;
      c.save();
      if ((takenByOther || off) && !isSel && !isMine) c.globalAlpha = 0.62;
      drawCard(c, p, cx, cy, cw, ch, 14, {
        fill: isMine || isSel ? p.pickedBg : p.cardBg,
        line: isMine || isSel ? p.primary : p.cardLine,
        selected: isSel,
      });
      // 只保留职业头像（点击后在底部上浮抽屉看详细说明）
      drawAvatar(c, p, images, th.roleIcon(role), cx + cw / 2, cy + 32, 23, th.roleShort(role), p.surface2, p.accentD);
      body(c, 10.8, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.roleLabel(role), cw - 4), cx + cw / 2, cy + 65);
      const fy = cy + ch - 14;
      if (isMine || isSel) {
        body(c, 9.2, 700, p);
        const bt = th.t('game.picked');
        const bw = Math.min(cw - 6, c.measureText(bt).width + 18);
        fillRRon(c, cx + cw / 2 - bw / 2, fy - 9, bw, 18, 9, p.primary);
        c.fillStyle = p.onPrimary;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, bt, bw - 6), cx + cw / 2, fy + 0.3);
      } else if (takenByOther) {
        const nm = session.playerName(rinfo.selectedBy as string) || '';
        body(c, 8.8, 700, p);
        c.fillStyle = p.muted;
        c.fillText(ellipsize(c, `${nm} ${th.t('game.picked')}`, cw - 6), cx + cw / 2, fy + 0.3);
      } else if (off) {
        body(c, 8.4, 700, p);
        c.fillStyle = p.muted;
        c.fillText(ellipsize(c, th.t('game.roleOffPill', { n: v.players.length, role: th.roleShort(role) }), cw - 4), cx + cw / 2, fy + 0.3);
      } else {
        body(c, 9.8, 700, p);
        const txt = `+${rinfo.doubloons + (role === 'role_prospector' ? 1 : 0)}`;
        const tw = c.measureText(txt).width + 26;
        const px0 = cx + cw / 2 - tw / 2;
        fillRRon(c, px0, fy - 9, tw, 18, 9, p.coinSoft);
        drawCoin(c, px0 + 10, fy, 5.8);
        c.fillStyle = p.coinInk;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(txt, px0 + 18, fy + 0.4);
      }
      c.restore();
      zone(`sel:role:${role}`, cx, cy - scroll, cw, ch, () => selectRole(role));
    }
    y += ch * 2 + gap + 8;

    /* ---------- 同桌玩家 ---------- */
    drawSectionHead(c, p, x, y, w, `同桌${th.t('tab.players')}`, {
      pill: th.t('top.players', { n: v.players.length }),
      rightText: th.t('top.governor', { player: session.playerName(v.governorId) }),
    });
    y += 30;
    const g2 = 7;
    const cw2 = (w - g2) / 2;
    const ch2 = 118;
    const sorted = v.players.slice().sort((a, b) => a.seat - b.seat);
    for (let i = 0; i < sorted.length; i++) {
      const pl = sorted[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = x + col * (cw2 + g2);
      const py = y + row * (ch2 + g2);
      if (!inContentView(py, ch2, scroll)) continue;
      const isSelf = pl.id === session.selfId;
      drawCard(c, p, px, py, cw2, ch2, 16, { fill: isSelf ? p.pickedBg : p.cardBg, line: isSelf ? p.primary : p.cardLine, selected: isSelf });
      drawAvatar(c, p, images, seatAvatarArt(pl.seat), px + 10 + 20, py + 10 + 20, 20, pl.nickname, th.playerSoft(pl.seat), th.playerColor(pl.seat));
      // 名字 + 标签
      const tags: Array<{ text: string; primary: boolean; crown?: boolean }> = [];
      if (isSelf) tags.push({ text: th.t('game.you'), primary: true });
      if (pl.id === v.governorId) tags.push({ text: th.term('governor'), primary: false, crown: true });
      if (onlineSession && onlineIsOffline(pl.id)) tags.push({ text: th.t('game.remote.offlineTag'), primary: false });
      let minTagW = 0;
      for (const tg of tags) {
        if (tg.crown) { minTagW += 20 + 4; continue; }
        body(c, 8.4, 700, p);
        minTagW += Math.min(72, c.measureText(tg.text).width) + 10 + 4;
      }
      const nx = px + 10 + 40 + 4;
      body(c, 12.2, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const nmShown = ellipsize(c, pl.nickname || th.t('sheet.noName'), cw2 - 59 - (tags.length ? minTagW + 2 : 0));
      c.fillText(nmShown, nx, py + 19.5);
      let tx = nx + c.measureText(nmShown).width + 4;
      for (const tg of tags) {
        if (tg.crown) {
          body(c, 8.4, 700, p);
          const fullW = Math.min(72, c.measureText(tg.text).width) + 18;
          const room = px + cw2 - 5 - tx;
          if (room >= fullW) {
            fillRRon(c, tx, py + 11.5, fullW, 17, 8.5, p.coinSoft);
            drawCrown(c, tx + 8.5, py + 20, 8.5, p.accentD);
            body(c, 8.4, 700, p);
            c.fillStyle = p.coinInk;
            c.textAlign = 'left';
            c.fillText(ellipsize(c, tg.text, 72), tx + 15, py + 20.4);
            tx += fullW + 4;
          } else if (room >= 20) {
            // 名字优先：剩余宽度不够放全称时，只画皇冠小徽章
            fillRRon(c, tx, py + 11.5, 20, 17, 8.5, p.coinSoft);
            drawCrown(c, tx + 10, py + 20, 9, p.accentD);
            tx += 20 + 4;
          }
        } else {
          tx += drawTagChip(c, p, tx, py + 19.5, tg.text, tg.primary, 8.4) + 4;
        }
      }
      // 职业行
      const pr = myPickedRoles(v, pl.id);
      body(c, 9.2, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const roleLine = `${th.term('role')} · ${pr.length ? pr.map((r) => th.roleShort(r)).join(' / ') : '—'}`;
      c.fillText(ellipsize(c, roleLine, cw2 - 59), nx, py + 39.5);
      // 金币 / 星
      const sy = py + 51;
      const sw = (cw2 - 22 - 5) / 2;
      fillRRon(c, px + 11, sy, sw, 24, 9, p.coinSoft);
      drawCoin(c, px + 23, sy + 12, 6.2);
      body(c, 10.6, 700, p);
      c.fillStyle = p.coinInk;
      c.textAlign = 'left';
      c.fillText(String(pl.doubloons), px + 33, sy + 12.4);
      fillRRon(c, px + 11 + sw + 5, sy, sw, 24, 9, p.surface2);
      drawStar(c, px + 11 + sw + 5 + 12.5, sy + 12, 6.2, p.accent);
      body(c, 10.6, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.fillText(pl.vp === null ? '?' : String(pl.vp), px + 11 + sw + 5 + 22.5, sy + 12.4);
      // 三小格
      const my2 = py + 81;
      const mw = (cw2 - 22 - 8) / 3;
      const minis: Array<[string, string]> = [
        [th.term('island'), `${pl.islandFilled}/12`],
        [th.term('city'), `${pl.citySpacesUsed}/12`],
        [th.term('colonist'), String(pl.totalColonists)],
      ];
      for (let k = 0; k < 3; k++) {
        const mx = px + 11 + k * (mw + 4);
        fillRRon(c, mx, my2, mw, 29, 8, p.surface2);
        body(c, 7.8, 500, p);
        c.fillStyle = p.muted;
        c.textAlign = 'center';
        c.fillText(ellipsize(c, minis[k][0], mw - 4), mx + mw / 2, my2 + 9.5);
        body(c, 10.6, 700, p);
        c.fillStyle = p.text;
        c.fillText(minis[k][1], mx + mw / 2, my2 + 21.5);
      }
      zone(`sel:player:${pl.id}`, px, py - scroll, cw2, ch2, () => {
        overlay = { kind: 'player', id: pl.id };
        host.requestRender();
      });
    }
    y += Math.ceil(sorted.length / 2) * (ch2 + g2) + 2;
    // 提示文字已由底部提示条统一展示，这里不再重复一块提示框
    return y + 8;
  }

  /* ====================================================================== *
   * 页签内容 ② 庄园（我的田块 + 明牌 + 我的小镇 + 公共区）
   * ====================================================================== */

  function drawIslandTab(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y0: number): number {
    const th = gtheme;
    const my = isMyTurnNow();
    const scroll = tabScroll.island;
    let y = y0;
    drawSectionHead(c, p, x, y, w, `我的${th.term('island')}`, {
      iconPath: th.tabArt('island'),
      pill: th.t('game.islandSpaces', { n: me.islandFilled }),
      pillPrimary: true,
      rightText: `${th.term('colonist')} ${me.totalColonists}`,
    });
    y += 30;

    /* ---------- 岛屿海面面板（12 格田块） ---------- */
    const pad = 10;
    const gap = 6;
    const cw = (w - pad * 2 - gap * 3) / 4;
    const ch = 72;
    const rows = 3;
    const pH = pad * 2 + rows * ch + (rows - 1) * gap;
    c.save();
    fillRRon(c, x, y + 2, w, pH, 18, mixHex(p.lip, 45, p.surface));
    const g = c.createLinearGradient(x, y, x + w, y + pH);
    g.addColorStop(0, p.sea1);
    g.addColorStop(0.52, p.sea2);
    g.addColorStop(1, p.sea3);
    fillRRon(c, x, y, w, pH, 18, g);
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, pH - 1.5, 17.25, p.cardLine, 1.4);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (let yy = y + 14; yy < y + pH - 8; yy += 22) {
      for (let xx = x + 12; xx < x + w - 8; xx += 22) {
        c.beginPath();
        c.arc(xx, yy, 1.8, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();

    const cells: Array<{ tile: IslandTileId; staffed: boolean } | null> = [];
    for (const t of PLANTATION_IDS) {
      const n = me.island.plantations[t] || 0;
      const st = me.staffed.plantations[t] || 0;
      for (let i = 0; i < n; i++) cells.push({ tile: t, staffed: i < st });
    }
    for (let i = 0; i < me.island.quarries; i++) cells.push({ tile: 'quarry', staffed: i < me.staffed.quarries });
    while (cells.length < 12) cells.push(null);
    for (let i = 0; i < 12; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = x + pad + col * (cw + gap);
      const cy = y + pad + row * (ch + gap);
      const cell = cells[i];
      if (!cell) {
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, cx + 0.75, cy + 0.75, cw - 1.5, ch - 1.5, 11.25, p.dash, 1.4);
        c.restore();
        body(c, 19, 700, p);
        c.fillStyle = p.dash;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('+', cx + cw / 2, cy + ch / 2 - 2);
        continue;
      }
      drawCard(c, p, cx, cy, cw, ch, 12, { fill: p.cellBg, lip: 1.5 });
      const img = images[th.tileIcon(cell.tile)];
      drawArtIcon(c, img, cx + (cw - 42) / 2, cy + 6, 42, 11, th.tileSoft(cell.tile), p);
      body(c, 9, 700, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.tileShort(cell.tile), cw - 6), cx + cw / 2, cy + ch - 11);
      if (cell.staffed) {
        const bx = cx + cw - 9.5;
        const by = cy + 9.5;
        circle(c, bx, by, 9.5, p.primary, p.surface, 1.5);
        drawWorker(c, bx, by + 0.3, 10.5, p.onPrimary);
      }
    }
    y += pH + 8;

    /* ---------- 明牌田 + 矿场堆 ---------- */
    const faceTiles: IslandTileId[] = v.faceup.slice();
    const canPick = my && v.phase === 'SETTLER_PICK';
    const quarrPickable = canPick && v.hints.settler.pickOptions.indexOf('quarry') >= 0;
    drawSectionHead(c, p, x, y, w, th.term('faceup'), {
      pill: `${th.term('quarry')} ×${v.quarrySupply}`,
      rightText: `${th.term('deck')} ${v.deckCount} · ${th.term('discard')} ${v.discardCount}`,
    });
    y += 28;
    const showQuarry = v.quarrySupply > 0;
    const nChips = faceTiles.length + (showQuarry ? 1 : 0);
    if (nChips > 0) {
      const cgap = 5;
      const chipW = Math.min(78, (w - cgap * (nChips - 1)) / nChips);
      const chipH = 70;
      const totalW = nChips * chipW + (nChips - 1) * cgap;
      const sx0 = x + (w - totalW) / 2;
      const list: IslandTileId[] = faceTiles.concat(showQuarry ? ['quarry'] : []);
      for (let i = 0; i < list.length; i++) {
        const tile = list[i];
        const tx = sx0 + i * (chipW + cgap);
        const pickable = canPick && v.hints.settler.pickOptions.indexOf(tile) >= 0;
        const isSel = sel.tile === tile && canPick;
        c.save();
        if (canPick && !pickable) c.globalAlpha = 0.6;
        drawCard(c, p, tx, y, chipW, chipH, 12, {
          fill: isSel ? p.pickedBg : p.cardBg,
          line: isSel ? p.primary : p.cardLine,
          selected: isSel,
        });
        const img = images[th.tileIcon(tile)];
        drawArtIcon(c, img, tx + (chipW - 38) / 2, y + 6, 38, 10, th.tileSoft(tile), p);
        body(c, 9, 700, p);
        c.fillStyle = isSel ? p.primaryD : p.text;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const label = tile === 'quarry' ? `${th.tileShort('quarry')} ×${v.quarrySupply}` : th.tileShort(tile);
        c.fillText(ellipsize(c, label, chipW - 5), tx + chipW / 2, y + chipH - 11);
        c.restore();
        if (isSel) {
          circle(c, tx + chipW - 8.5, y + 8.5, 9.5, p.primary, p.surface, 1.4);
          drawIconOn(c, 'check', tx + chipW - 8.5, y + 8.5, 9, p.onPrimary);
        }
        zone(`cell:tile:${tile}`, tx, y - scroll, chipW, chipH, () => {
          if (canPick) selectTile(tile);
          else if (v.phase === 'SETTLER_PICK') showToast(th.t('toast.notYourTurn'));
        });
      }
      y += chipH + 8;
    } else {
      drawCard(c, p, x, y, w, 34, 12, { fill: p.softBg, lip: 0, soft: true });
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 17.5);
      y += 42;
    }

    /* ---------- 我的小镇（12 格，含占 2 格大建筑） ---------- */
    const freeSpaces = CITY_SPACES - me.citySpacesUsed;
    drawSectionHead(c, p, x, y, w, `我的${th.term('city')}`, {
      pill: `${th.t('game.citySpaces', { n: me.citySpacesUsed })} · ${th.t('game.freeSpaces', { n: freeSpaces })}`,
    });
    y += 30;
    const g2 = 6;
    const cw2 = (w - g2 * 3) / 4;
    const ch2 = 68;
    const gapY = 6;
    let col = 0;
    let row = 0;
    const put = (span: number): { col: number; row: number } => {
      if (col + span > 4) {
        col = 0;
        row += 1;
      }
      const at = { col, row };
      col += span;
      if (col >= 4) {
        col = 0;
        row += 1;
      }
      return at;
    };
    for (const b of me.buildings) {
      const def = BUILDINGS[b.id];
      const span = def.spaces === 2 ? 2 : 1;
      const at = put(span);
      const bx = x + at.col * (cw2 + g2);
      const by = y + at.row * (ch2 + gapY);
      const bw = span * cw2 + (span - 1) * g2;
      drawCard(c, p, bx, by, bw, ch2, 12, {
        fill: span === 2 ? p.pickedBg : p.cardBg,
        line: span === 2 ? p.primary : p.cardLine,
        lip: 1.5,
      });
      const img = images[th.buildingIcon(b.id)];
      const ic = span === 2 ? 46 : 38;
      drawArtIcon(c, img, bx + (bw - ic) / 2, by + (span === 2 ? 3 : 5), ic, 10, th.goodSoft('good_corn'), p);
      body(c, 9.2, 700, p);
      c.fillStyle = span === 2 ? p.primaryD : p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.buildingShort(b.id), bw - 6), bx + bw / 2, by + ch2 - 11);
      if (b.colonists > 0) {
        const txt = String(b.colonists);
        body(c, 9, 700, p);
        const pw = c.measureText(txt).width + 24;
        fillRRon(c, bx + bw - pw + 2, by - 6, pw, 17, 8.5, p.primary);
        strokeRRon(c, bx + bw - pw + 2.6, by - 5.4, pw - 1.2, 15.8, 7.9, p.surface, 1.2);
        drawWorker(c, bx + bw - pw + 12, by + 2.5, 9.2, p.onPrimary);
        c.fillStyle = p.onPrimary;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(txt, bx + bw - pw + 18.5, by + 2.9);
      }
      zone(`cell:bld:${b.id}`, bx, by - scroll, bw, ch2, () => {
        overlay = { kind: 'building', id: b.id };
        host.requestRender();
      });
    }
    let used = me.buildings.reduce((a, b) => a + BUILDINGS[b.id].spaces, 0);
    while (used < 12) {
      const at = put(1);
      used += 1;
      const bx = x + at.col * (cw2 + g2);
      const by = y + at.row * (ch2 + gapY);
      c.save();
      c.setLineDash([4, 3]);
      strokeRRon(c, bx + 0.75, by + 0.75, cw2 - 1.5, ch2 - 1.5, 11.25, p.dash, 1.4);
      c.restore();
      body(c, 17, 700, p);
      c.fillStyle = p.dash;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('+', bx + cw2 / 2, by + ch2 / 2 - 1);
    }
    const totalRows = row + (col > 0 ? 1 : 0);
    y += totalRows * (ch2 + gapY) + 4;

    /* ---------- 公共区计数 ---------- */
    const stats: Array<[string, string]> = [
      [th.term('deck'), String(v.deckCount)],
      [th.term('discard'), String(v.discardCount)],
      [th.term('quarry'), String(v.quarrySupply)],
      [th.term('colonistShip'), String(v.colonistShip)],
      [th.term('colonist'), String(v.colonistSupply)],
      [th.term('vpPool'), String(v.vpPool)],
    ];
    const stH = 12 + 3 * 27 + 6;
    drawCard(c, p, x, y, w, stH, 14, { fill: p.cardBg, lip: 2 });
    const colW = (w - 28) / 2;
    for (let i = 0; i < stats.length; i++) {
      const cc = i % 2;
      const rr = Math.floor(i / 2);
      const sx = x + 14 + cc * colW;
      const sy = y + 15 + rr * 27;
      body(c, 9.8, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(stats[i][0], sx, sy + 6);
      body(c, 11.2, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'right';
      c.fillText(stats[i][1], sx + colW - 12, sy + 6);
      if (rr < 2) {
        c.save();
        c.strokeStyle = rgba(p.line, 0.8);
        c.lineWidth = 1;
        c.setLineDash([3, 3]);
        c.beginPath();
        c.moveTo(sx, sy + 19.5);
        c.lineTo(sx + colW - 12, sy + 19.5);
        c.stroke();
        c.restore();
      }
    }
    y += stH + 8;

    if (v.endTriggered) {
      y += drawHintBox(c, p, x, y, w, th.t('game.endTriggered'));
      y += 6;
    }
    y += drawHintBox(c, p, x, y, w, phaseHintText(v));
    return y + 8;
  }

  /* ====================================================================== *
   * 页签内容 ③ 店铺（23 间建筑 + 小镇入口）
   * ====================================================================== */

  function drawCityTab(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y0: number): number {
    const th = gtheme;
    const my = isMyTurnNow();
    const scroll = tabScroll.city;
    let y = y0;
    const have = BUILDING_IDS.filter((id) => (v.buildingSupply[id] || 0) > 0).length;
    drawSectionHead(c, p, x, y, w, th.term('building'), {
      iconPath: th.tabArt('city'),
      pill: `${th.term('stock')} ${have}/${BUILDING_IDS.length}`,
    });
    y += 30;

    const hintText = th.t('game.stockHint') + ' · ' + th.t('game.stockLegend');
    y += drawHintBox(c, p, x, y, w, hintText) + 6;

    const gap = 6;
    const cw = (w - gap * 3) / 4;
    const ch = 92;
    const buildableSet: Record<string, boolean> = {};
    if (my && v.phase === 'BUILDER') {
      for (const b of v.hints.builder.buildable) buildableSet[b.buildingId] = true;
    }
    for (let i = 0; i < 24; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = x + col * (cw + gap);
      const by = y + row * (ch + gap);
      if (!inContentView(by, ch, scroll)) continue;
      if (i === 23) {
        drawCard(c, p, bx, by, cw, ch, 13, { fill: p.softBg, line: p.dash, lip: 0, soft: true });
        drawArtIcon(c, images[th.tabArt('island')], bx + (cw - 34) / 2, by + 12, 34, 10, p.surface2, p);
        body(c, 9.8, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.t('game.citySpaces', { n: me.citySpacesUsed }), cw - 6), bx + cw / 2, by + 60);
        body(c, 8.2, 500, p);
        c.fillStyle = p.muted;
        c.fillText(ellipsize(c, `→ ${th.t('tab.island')}`, cw - 8), bx + cw / 2, by + 75);
        zone('sel:cityInfo', bx, by - scroll, cw, ch, () => setTab('island'));
        continue;
      }
      const id = BUILDING_IDS[i];
      const def = BUILDINGS[id];
      const sup = v.buildingSupply[id] || 0;
      const owned = me.buildings.some((b) => b.id === id);
      const sold = sup <= 0 && !owned;
      const buildable = !!buildableSet[id];
      const isSel = sel.build === id && buildable;
      c.save();
      if (sold) c.globalAlpha = 0.58;
      drawCard(c, p, bx, by, cw, ch, 13, {
        fill: owned || isSel ? p.pickedBg : p.cardBg,
        line: owned || isSel ? p.primary : p.cardLine,
        selected: isSel,
      });
      // 左侧分类色条
      const catCol = def.cat === 'production' ? p.cProd : def.cat === 'small_violet' ? p.cSmall : p.cLarge;
      c.save();
      rrPathOn(c, bx, by, cw, ch, 13);
      c.clip();
      c.fillStyle = catCol;
      c.fillRect(bx, by, 3.2, ch);
      c.restore();
      const img = images[th.buildingIcon(id)];
      drawArtIcon(c, img, bx + (cw - 42) / 2, by + 7, 42, 11, th.goodSoft(def.cat === 'production' ? 'good_corn' : def.cat === 'small_violet' ? 'good_sugar' : 'good_indigo'), p);
      // 左上角标：该建筑占 1 格 / 2 格（大型公共建筑占 2 格）
      {
        const spTxt = th.t('game.spacesShort', { n: def.spaces });
        body(c, 7.2, 700, p);
        const spW = c.measureText(spTxt).width + 9;
        fillRRon(c, bx + 4, by + 4, spW, 13, 6.5, def.spaces === 2 ? mixHex(p.cLarge, 30, p.surface) : p.surface2);
        c.fillStyle = def.spaces === 2 ? mixHex(p.cLarge, 72, '#2A1A0E') : p.muted;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(spTxt, bx + 4 + spW / 2, by + 11);
      }
      // 右上角标：造价（金币数）——不用点开也能直接看到价格
      if (!owned) {
        const costTxt = String(def.cost);
        body(c, 7.6, 700, p);
        const costW = 9 + 4.6 + 2.5 + c.measureText(costTxt).width + 5;
        const costX = bx + cw - 4 - costW;
        fillRRon(c, costX, by + 4, costW, 14, 7, p.coinSoft);
        strokeRRon(c, costX + 0.5, by + 4.5, costW - 1, 13, 6.5, mixHex(p.coinInk, 26, p.coinSoft), 0.9);
        drawCoin(c, costX + 9, by + 11, 4.4);
        c.fillStyle = p.coinInk;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(costTxt, costX + 14, by + 11.3);
      }
      body(c, 9.8, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.buildingShort(id), cw - 6), bx + cw / 2, by + 62);
      body(c, 9, 700, p);
      if (owned) {
        c.fillStyle = p.primaryD;
        c.fillText(String(def.vp), bx + cw / 2 - 4, by + 77.5);
        drawStar(c, bx + cw / 2 + 6.5, by + 77.5, 4.8, p.accent);
      } else if (sold) {
        c.fillStyle = p.dangerD;
        c.fillText(th.t('game.soldOut'), bx + cw / 2, by + 77.5);
      } else {
        c.fillStyle = p.muted;
        c.fillText(`×${sup}`, bx + cw / 2, by + 77.5);
      }
      c.restore();
      // 角标（不受 sold 透明度影响）
      if (owned) {
        const bt = th.t('game.owned');
        body(c, 7.4, 700, p);
        const bw = Math.min(cw - 6, c.measureText(bt).width + 10);
        fillRRon(c, bx + cw - bw, by, bw, 15, 0, p.primary);
        c.save();
        rrPathOn(c, bx + cw - bw, by, bw, 15, 7);
        c.clip();
        c.fillStyle = p.primary;
        c.fillRect(bx + cw - bw, by, bw, 15);
        c.restore();
        c.fillStyle = p.onPrimary;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, bt, bw - 6), bx + cw - bw / 2, by + 7.8);
      } else if (isSel) {
        const bt = th.t('game.picked');
        body(c, 7.6, 700, p);
        const bw = Math.min(cw - 8, c.measureText(bt).width + 10);
        fillRRon(c, bx + cw - bw + 1, by - 5, bw, 15, 7.5, p.primary);
        strokeRRon(c, bx + cw - bw + 1.6, by - 4.4, bw - 1.2, 13.8, 6.9, p.surface, 1.1);
        c.fillStyle = p.onPrimary;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, bt, bw - 5), bx + cw - bw / 2 + 1, by + 3.2);
      } else if (buildable) {
        // 可建提示：左下角小绿点（右上角让给造价角标）
        circle(c, bx + 10, by + ch - 15, 3.6, p.success, p.surface, 1.1);
      }
      zone(`cell:bld:${id}`, bx, by - scroll, cw, ch, () => selectBuilding(id));
    }
    y += 6 * (ch + gap) + 4;

    y += drawHintBox(c, p, x, y, w, th.t('game.bldLegend')) + 6;
    if (my && v.phase === 'BUILDER' && sel.build) {
      const item = v.hints.builder.buildable.find((b) => b.buildingId === sel.build);
      if (item) {
        const cb = th.t('game.costBreak', {
          base: item.baseCost,
          quarry: item.quarryDiscount,
          privilege: item.privilegeDiscount,
          cost: item.cost,
        });
        y += drawHintBox(c, p, x, y, w, `${th.buildingLabel(sel.build)} · ${cb}`) + 6;
      }
    }
    return y + 8;
  }

  /* ====================================================================== *
   * 页签内容 ④ 甜品（储备 / 我的货物 / 橱窗 / 货船 / 今日行情）
   * ====================================================================== */

  function drawGoodsTab(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y0: number): number {
    const th = gtheme;
    const my = isMyTurnNow();
    const scroll = tabScroll.goods;
    let y = y0;

    /* ---------- 公共储备 ---------- */
    const totalSup = GOOD_IDS.reduce((a, g) => a + (v.goodsSupply[g] || 0), 0);
    drawSectionHead(c, p, x, y, w, th.term('supply'), { pill: `${GOOD_IDS.length} · ${totalSup}`, rightText: th.t('game.supplyTip') });
    y += 28;
    const g5 = 6;
    const cw5 = (w - g5 * 4) / 5;
    const ch5 = 74;
    for (let i = 0; i < GOOD_IDS.length; i++) {
      const g = GOOD_IDS[i];
      const gx = x + i * (cw5 + g5);
      drawCard(c, p, gx, y, cw5, ch5, 12, { fill: p.cardBg, lip: 2 });
      drawArtIcon(c, images[th.goodIcon(g)], gx + (cw5 - 38) / 2, y + 6, 38, 10, th.goodSoft(g), p);
      body(c, 9, 700, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodShort(g), cw5 - 4), gx + cw5 / 2, y + 52);
      body(c, 11.6, 700, p);
      c.fillStyle = p.text;
      c.fillText(`×${v.goodsSupply[g] ?? 0}`, gx + cw5 / 2, y + 64.5);
    }
    y += ch5 + 8;

    /* ---------- 我的货物 ---------- */
    drawSectionHead(c, p, x, y, w, `我的${th.term('goods')}`, {
      pill: `${th.term('doubloon')} ${me.doubloons} · ${th.term('vp')} ${me.vp === null ? '?' : me.vp}`,
      pillPrimary: true,
      rightText: th.t('goods.hold'),
    });
    y += 28;
    const ch6 = 70;
    const canSell = my && v.phase === 'TRADER';
    const canExtra = my && v.phase === 'CRAFTSMAN';
    const canLoad = my && v.phase === 'CAPTAIN';
    for (let i = 0; i < GOOD_IDS.length; i++) {
      const g = GOOD_IDS[i];
      const gx = x + i * (cw5 + g5);
      const n = me.goods[g] || 0;
      const selSellNow = canSell && sel.sell === g;
      const selExtraNow = canExtra && sel.extra === g;
      const selLoadNow = canLoad && !!sel.load && sel.load.good === g;
      const isSel = selSellNow || selExtraNow || selLoadNow;
      c.save();
      if (n === 0) c.globalAlpha = 0.55;
      drawCard(c, p, gx, y, cw5, ch6, 12, {
        fill: isSel ? p.pickedBg : p.cardBg,
        line: isSel ? p.primary : p.cardLine,
        selected: isSel,
      });
      drawArtIcon(c, images[th.goodIcon(g)], gx + (cw5 - 38) / 2, y + 8, 38, 10, th.goodSoft(g), p);
      body(c, 9.4, 700, p);
      c.fillStyle = isSel ? p.primaryD : p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodShort(g), cw5 - 6), gx + cw5 / 2, y + 57.5);
      // 数量角标
      body(c, 8.4, 700, p);
      const txt = `×${n}`;
      const bw = Math.max(18, c.measureText(txt).width + 10);
      fillRRon(c, gx + cw5 - bw - 3, y + 4, bw, 15, 7.5, n > 0 ? p.primary : p.muted);
      c.fillStyle = n > 0 ? p.onPrimary : p.surface;
      c.textAlign = 'center';
      c.fillText(txt, gx + cw5 - 3 - bw / 2, y + 11.8);
      c.restore();
      zone(`cell:good:${g}`, gx, y - scroll, cw5, ch6, () => {
        if (v.phase === 'TRADER') selectSell(g);
        else if (v.phase === 'CRAFTSMAN') selectExtra(g);
        else if (v.phase === 'CAPTAIN') {
          const opt = v.hints.captain.loads.find((o) => o.good === g);
          if (opt) selectLoad({ kind: opt.kind, good: opt.good, shipIndex: opt.shipIndex });
          else showToast(th.t('toast.notYourTurn'));
        }
      });
    }
    y += ch6 + 8;

    /* ---------- 橱窗 / 贸易站 ---------- */
    const tradeCount = v.tradingHouse.length;
    drawSectionHead(c, p, x, y, w, th.term('tradingHouse'), {
      pill: `${tradeCount} / ${TRADING_HOUSE_CAPACITY}`,
      pillPrimary: true,
      rightText: th.t('game.traderHint'),
    });
    y += 28;
    const winH = 164;
    drawPic(c, images[th.sceneArt('shopWindow')], x, y, w, winH, 16, p.surface2);
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, winH - 1.5, 15.25, p.cardLine, 1.4);
    const wg = p.classic ? { l: 0.27, r: 0.24, t: 0.635, h: 0.235 } : { l: 0.15, r: 0.15, t: 0.265, h: 0.34 };
    {
      const sl = x + w * wg.l;
      const sr = x + w * (1 - wg.r);
      const st = y + winH * wg.t;
      const sh = winH * wg.h;
      const gapS = 8;
      let sw = Math.min(58, (sr - sl - gapS * 3) / 4);
      let total = sw * 4 + gapS * 3;
      const s0 = (sl + sr) / 2 - total / 2;
      for (let k = 0; k < 4; k++) {
        const sx = s0 + k * (sw + gapS);
        const gid = v.tradingHouse[k];
        if (gid) {
          fillRRon(c, sx, st, sw, sh, 10, rgba(p.surface, 0.9));
          strokeRRon(c, sx + 0.75, st + 0.75, sw - 1.5, sh - 1.5, 9.25, p.classic ? '#E9D5AC' : 'rgba(255,255,255,0.95)', 1.3);
          drawArtIcon(c, images[th.goodIcon(gid)], sx + sw * 0.1, st + (sh - sw * 0.8) / 2, sw * 0.8, 8, th.goodSoft(gid), p, false);
        } else {
          c.save();
          c.setLineDash([4, 3]);
          strokeRRon(c, sx + 0.75, st + 0.75, sw - 1.5, sh - 1.5, 9.25, p.classic ? 'rgba(110,78,40,0.7)' : 'rgba(184,132,102,0.75)', 1.3);
          c.restore();
          body(c, 17, 700, p);
          c.fillStyle = p.classic ? 'rgba(110,78,40,0.75)' : 'rgba(184,132,102,0.85)';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('+', sx + sw / 2, st + sh / 2 - 1);
        }
      }
      void total;
    }
    y += winH + 8;

    /* ---------- 货船 ---------- */
    drawSectionHead(c, p, x, y, w, th.term('cargoShip'), {
      pill: `${v.ships.length} · ${v.ships.map((s) => s.capacity).join(' / ')}`,
    });
    y += 28;
    const shipH = 118;
    const shipGap = 7;
    const shipOpts = canLoad ? v.hints.captain.loads.filter((o) => o.kind === 'ship') : [];
    for (let i = 0; i < v.ships.length; i++) {
      const s = v.ships[i];
      const sy = y + i * (shipH + shipGap);
      drawPic(c, images[th.sceneArt('ship')], x, sy, w, shipH, 16, p.surface2);
      const selShip = canLoad && !!sel.load && sel.load.kind === 'ship' && sel.load.shipIndex === i;
      strokeRRon(c, x + 0.75, sy + 0.75, w - 1.5, shipH - 1.5, 15.25, selShip ? p.primary : p.cardLine, selShip ? 2.2 : 1.4);
      // 船头标题胶囊
      const headTxt = `${th.term('cargoShip')} ${CIRCLED[i] || i + 1}`;
      const kindTxt = s.kind ? th.goodShort(s.kind) : '空船';
      const countTxt = `${s.count}/${s.capacity}`;
      body(c, 9.2, 700, p);
      const headW = c.measureText(headTxt).width + c.measureText(kindTxt).width + c.measureText(countTxt).width + 34;
      fillRRon(c, x + 9, sy + 7, headW, 21, 10.5, rgba(p.surface, 0.93));
      strokeRRon(c, x + 9.5, sy + 7.5, headW - 1, 20, 10, p.classic ? '#CDB27F' : 'rgba(255,255,255,0.95)', 1);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = p.accentD;
      c.fillText(headTxt, x + 17, sy + 18.2);
      const off1 = x + 17 + c.measureText(headTxt).width + 5;
      c.fillStyle = p.muted;
      c.fillText(kindTxt, off1, sy + 18.2);
      c.fillStyle = p.text;
      c.fillText(countTxt, off1 + c.measureText(kindTxt).width + 5, sy + 18.2);
      // 货格
      const sg = p.classic ? { l: 0.24, r: 0.2, t: 0.75, h: 0.215 } : { l: 0.18, r: 0.14, t: 0.565, h: 0.25 };
      {
        const ax = x + w * sg.l;
        const aw = w * (1 - sg.l - sg.r);
        const ay = sy + shipH * sg.t;
        const ah = shipH * sg.h;
        const gapS = 4;
        const cap = Math.max(1, s.capacity);
        let sw = Math.min(ah, (aw - gapS * (cap - 1)) / cap);
        const total = cap * sw + gapS * (cap - 1);
        const sx0 = ax + (aw - total) / 2;
        const sy0 = ay + (ah - sw) / 2;
        for (let k = 0; k < cap; k++) {
          const sx = sx0 + k * (sw + gapS);
          const filled = k < s.count && !!s.kind;
          if (filled && s.kind) {
            fillRRon(c, sx, sy0, sw, sw, 6, p.classic ? '#F6EAD0' : '#F8E8CF');
            drawArtIcon(c, images[th.goodIcon(s.kind)], sx + 1, sy0 + 1, sw - 2, 5, th.goodSoft(s.kind), p, false);
          } else {
            fillRRon(c, sx, sy0, sw, sw, 6, p.classic ? 'rgba(255,244,220,0.25)' : 'rgba(255,253,249,0.36)');
            c.save();
            c.setLineDash([3, 2.4]);
            strokeRRon(c, sx + 0.7, sy0 + 0.7, sw - 1.4, sw - 1.4, 5.3, p.classic ? 'rgba(246,234,208,0.85)' : 'rgba(122,82,52,0.75)', 1.2);
            c.restore();
          }
        }
      }
      const hasOpt = shipOpts.some((o) => o.shipIndex === i);
      if (canLoad && hasOpt) {
        zone(`cell:ship:${i}`, x, sy - scroll, w, shipH, () => {
          const opt = shipOpts.find((o) => o.shipIndex === i);
          if (opt) selectLoad({ kind: 'ship', good: opt.good, shipIndex: i });
        });
      }
      if (selShip) {
        circle(c, x + w - 16, sy + 17, 9, p.primary, p.surface, 1.4);
        drawIconOn(c, 'check', x + w - 16, sy + 17, 9, p.onPrimary);
      }
    }
    y += 3 * shipH + 2 * shipGap + 8;

    /* ---------- 船长阶段：可装货列表 ---------- */
    if (canLoad) {
      const loads = v.hints.captain.loads;
      if (loads.length) {
        drawSectionHead(c, p, x, y, w, th.t('action.load'), { rightText: th.t('game.captainHint') });
        y += 28;
        for (let idx = 0; idx < loads.length; idx++) {
          const o = loads[idx];
          const lx = x;
          const ly = y + idx * 41;
          const isSel = !!sel.load && sel.load.good === o.good && sel.load.kind === o.kind && sel.load.shipIndex === o.shipIndex;
          drawCard(c, p, lx, ly, w, 36, 12, { fill: isSel ? p.pickedBg : p.surface, line: isSel ? p.primary : p.cardLine, lip: 1.5, selected: isSel });
          drawArtIcon(c, images[th.goodIcon(o.good)], lx + 6, ly + 5, 26, 8, th.goodSoft(o.good), p);
          body(c, 10, 700, p);
          c.fillStyle = isSel ? p.primaryD : p.text;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          const sumTxt = th.t('game.loadSummary', { count: o.count, good: th.goodLabel(o.good), vp: o.vp });
          const tagTxt = o.kind === 'wharf' ? th.term('warehouse') : `${CIRCLED[o.shipIndex as number] || ''} ${th.term('cargoShip')}`;
          body(c, 8.4, 700, p);
          const tagW = c.measureText(tagTxt).width + 16;
          body(c, 10, 700, p);
          c.fillText(ellipsize(c, sumTxt, w - 50 - tagW), lx + 38, ly + 18.4);
          body(c, 8.4, 700, p);
          const px0 = lx + w - 8 - tagW;
          fillRRon(c, px0, ly + 9, tagW, 18, 9, p.surface2);
          c.fillStyle = p.muted;
          c.textAlign = 'center';
          c.fillText(ellipsize(c, tagTxt, tagW - 8), px0 + tagW / 2, ly + 18.4);
          zone(`cell:load:${idx}`, lx, ly - scroll, w, 36, () => selectLoad({ kind: o.kind, good: o.good, shipIndex: o.shipIndex }));
        }
        y += loads.length * 41 + 4;
      }
    }

    /* ---------- 今日行情 ---------- */
    const rowH = 26;
    const headH = 22;
    const priceH = headH + 5 * rowH;
    drawCard(c, p, x, y, w, priceH, 14, { lip: 2 });
    fillRRon(c, x + 1.5, y + 1.5, w - 3, headH - 1, 12, p.surface2);
    const colX = [x + 12, x + w * 0.47, x + w * 0.63, x + w * 0.8];
    body(c, 8.4, 700, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const heads = [th.t('goods.market'), '基价', '加成', th.t('goods.hold') + '价'];
    const headAligned = [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) {
      c.textAlign = i === 0 ? 'left' : 'left';
      c.fillText(heads[i], colX[i], y + 11.5);
    }
    void headAligned;
    // 我的加成
    const staffedBld = (id: BuildingId): boolean => me.buildings.some((b) => b.id === id && b.colonists >= 1);
    let myBonus = 0;
    if (staffedBld('bld_small_market')) myBonus += 1;
    if (staffedBld('bld_large_market')) myBonus += 2;
    const privilegedNow = v.currentRole === 'role_trader' && !!(v.roleState && (v.roleState as any).chooserId === me.id);
    if (privilegedNow) myBonus += 1;
    for (let i = 0; i < GOOD_IDS.length; i++) {
      const g = GOOD_IDS[i];
      const ry = y + headH + i * rowH;
      const s = v.hints.trader.sellable.find((x2) => x2.good === g);
      const base = s ? s.basePrice : GOOD_PRICE[g];
      const bonus = s ? s.price - s.basePrice : myBonus;
      const sell = s ? s.price : base + bonus;
      const selNow = canSell && sel.sell === g;
      if (selNow) {
        c.save();
        rrPathOn(c, x + 1, ry, w - 2, rowH, 0);
        c.clip();
        c.fillStyle = p.pickedBg;
        c.fillRect(x + 1, ry, w - 2, rowH);
        c.restore();
      }
      if (i > 0 || true) {
        c.save();
        c.strokeStyle = rgba(p.line, 0.9);
        c.lineWidth = 1;
        c.setLineDash([3, 3]);
        c.beginPath();
        c.moveTo(x + 10, ry);
        c.lineTo(x + w - 10, ry);
        c.stroke();
        c.restore();
      }
      drawArtIcon(c, images[th.goodIcon(g)], x + 9, ry + 3, 20, 6, th.goodSoft(g), p);
      body(c, 9.2, 700, p);
      c.fillStyle = selNow ? p.primaryD : p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodLabel(g), w * 0.33), x + 33, ry + rowH / 2 + 0.4);
      // 基价
      drawCoin(c, colX[1] + 5, ry + rowH / 2, 5, );
      body(c, 9.2, 700, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.fillText(String(base), colX[1] + 13, ry + rowH / 2 + 0.4);
      // 加成
      c.fillText(bonus > 0 ? `+${bonus}` : '—', colX[2], ry + rowH / 2 + 0.4);
      // 卖价
      const sellColor = s ? p.coinInk : p.muted;
      body(c, 9.2, 700, p);
      const sellTxt = s ? String(sell) : '不可卖';
      const pw = c.measureText(sellTxt).width + 26;
      if (s) {
        fillRRon(c, colX[3] - 4, ry + rowH / 2 - 9, pw, 18, 9, p.coinSoft);
        drawCoin(c, colX[3] + 4, ry + rowH / 2, 5);
        c.fillStyle = sellColor;
        c.textAlign = 'left';
        c.fillText(sellTxt, colX[3] + 12, ry + rowH / 2 + 0.4);
      } else {
        fillRRon(c, colX[3] - 4, ry + rowH / 2 - 9, pw, 18, 9, p.surface2);
        c.fillStyle = sellColor;
        c.textAlign = 'center';
        c.fillText(sellTxt, colX[3] - 4 + pw / 2, ry + rowH / 2 + 0.4);
      }
      if (canSell && s) {
        zone(`cell:price:${g}`, x, ry - scroll, w, rowH, () => selectSell(g));
      }
      void sell;
    }
    y += priceH + 8;

    if (v.phase === 'TRADER' && my) {
      y += drawHintBox(c, p, x, y, w, th.t('drawer.trader')) + 6;
    } else if (v.phase === 'CRAFTSMAN' && my) {
      y += drawHintBox(c, p, x, y, w, th.t('drawer.craftsman')) + 6;
    }
    return y + 8;
  }

  /* ====================================================================== *
   * 对局主屏（顶栏 + 四页签 + 可滑动内容 + 行动提示 + 底栏）
   * ====================================================================== */

  function setTab(tid: TabId): void {
    if (tab === tid) return;
    tab = tid;
    contentDrag = null;
    host.requestRender();
  }

  /** 页签点击（仿 web：点默认页签时自动拉起当前阶段抽屉；切到其它页签查看时收起抽屉） */
  function onTabTap(tid: TabId): void {
    const v = session.view;
    if (mode !== 'game' || session.ended || !v || !Array.isArray(v.players)) return;
    const was = tab;
    const my = isMyTurnNow();
    const dt = defaultTabFor(v.phase);
    const canAct = my && v.hints.canAct && !autoPilot;
    tab = tid;
    contentDrag = null;
    if (tid !== was) tabScroll[tid] = 0;
    if (canAct && tid === dt && (was !== tid || !drawerOpen)) {
      drawerOpen = true;
      drawerScroll = 0;
      drawerDrag = null;
      confirmKey = null;
      roleDetail = null;
    } else if (drawerOpen && tid !== was) {
      drawerOpen = false;
      drawerDrag = null;
    }
    host.requestRender();
  }

  function onlineIsOffline(pid: string | null | undefined): boolean {
    if (!pid || !onlineRoom || !Array.isArray(onlineRoom.members)) return false;
    const m = onlineRoom.members.find((x: any) => x && x.pid === pid);
    return !!m && !m.isBot && m.online === false;
  }

  /* ====================================================================== *
   * 底部决策抽屉（上浮 tab）+ 操作条 + 终局确认
   * ====================================================================== */

  function drawSelTag(c: any, p: Pal, xRight: number, yTop: number, text: string): void {
    body(c, 7.8, 700, p);
    const w = Math.min(72, c.measureText(text).width + 14);
    fillRRon(c, xRight - w, yTop, w, 15, 7.5, p.primary);
    c.fillStyle = p.onPrimary;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, text, w - 8), xRight - w / 2, yTop + 7.8);
  }

  function drawCheckMark(c: any, cx: number, cy: number, r: number, bg: string): void {
    circle(c, cx, cy, r, bg);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(1.6, r * 0.24);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(cx - r * 0.45, cy + r * 0.02);
    c.lineTo(cx - r * 0.12, cy + r * 0.34);
    c.lineTo(cx + r * 0.46, cy - r * 0.3);
    c.stroke();
  }

  function drawGoodIconAt(c: any, x: number, y: number, size: number, gid: GoodId, p: Pal, frame = false): void {
    const th = gtheme;
    const img = images[th.goodIcon(gid)];
    if (img) {
      drawArtIcon(c, img, x, y, size, size * 0.26, th.goodSoft(gid), p, frame);
      return;
    }
    fillRRon(c, x, y, size, size, size * 0.26, th.goodSoft(gid));
    body(c, size * 0.42, 800, p);
    c.fillStyle = th.goodColor(gid);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.goodShort(gid).slice(0, 1), x + size / 2, y + size / 2 + 0.5);
  }

  function drawPillsLine(c: any, p: Pal, x: number, y: number, w: number, items: string[], primaryFirst = false): number {
    let cx = x;
    let cy = y;
    const rowH = 26;
    for (let i = 0; i < items.length; i++) {
      const txt = items[i];
      if (!txt) continue;
      body(c, 8.8, 700, p);
      const tw = Math.min(w - 24, c.measureText(txt).width);
      const pw = tw + 20;
      if (cx + pw > x + w && cx > x) {
        cx = x;
        cy += rowH;
      }
      const pri = i === 0 && primaryFirst;
      fillRRon(c, cx, cy, pw, 20, 10, pri ? p.pickedBg : p.surface2);
      strokeRRon(c, cx + 0.5, cy + 0.5, pw - 1, 19, 9.5, pri ? p.primary : p.line, 1);
      body(c, 8.8, 700, p);
      c.fillStyle = pri ? p.primaryD : p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, txt, pw - 14), cx + pw / 2, cy + 10.4);
      cx += pw + 6;
    }
    return cy + 20 + 8;
  }

  function drawHintBanner(c: any, p: Pal, x: number, y: number, w: number, text: string, tone: 'info' | 'picked' | 'warn' = 'info'): number {
    if (!text) return y;
    body(c, 9.2, 600, p);
    const lines = wrapText(c, text, w - 42);
    const h = Math.max(30, lines.length * 13.6 + 14);
    const bg = tone === 'warn' ? mixHex(p.danger, 12, p.surface) : tone === 'picked' ? p.pickedBg : p.hintBg;
    const ln = tone === 'warn' ? mixHex(p.danger, 44, p.surface) : tone === 'picked' ? p.primary : p.dash;
    drawCard(c, p, x, y, w, h, 12, { fill: bg, line: ln, lip: 0, soft: true });
    const icx = x + 17;
    const icy = y + h / 2;
    if (tone === 'picked') drawCheckMark(c, icx, icy, 7.5, p.primary);
    else if (tone === 'warn') {
      circle(c, icx, icy, 7.5, p.danger);
      body(c, 10, 800, p);
      c.fillStyle = '#FFFFFF';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('!', icx, icy + 0.5);
    } else drawInfo(c, icx, icy, 13, p.accentD);
    body(c, 9.2, 600, p);
    c.fillStyle = tone === 'warn' ? p.dangerD : p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    let ty = y + (h - lines.length * 13.6) / 2;
    for (const l of lines) {
      c.fillText(l, x + 30, ty + 6.8);
      ty += 13.6;
    }
    return y + h + 8;
  }

  function drawerTitleOf(phase: Phase): string {
    const th = gtheme;
    switch (phase) {
      case 'ROLE_SELECT':
        return th.t('drawer.role_select');
      case 'SETTLER_HACIENDA':
      case 'SETTLER_PICK':
        return th.t('drawer.settler');
      case 'MAYOR_TAKE':
        return th.t('drawer.mayor_take');
      case 'MAYOR_PLACE':
        return th.t('drawer.mayor_place');
      case 'BUILDER':
        return th.t('drawer.builder');
      case 'CRAFTSMAN':
        return th.t('drawer.craftsman');
      case 'TRADER':
        return th.t('drawer.trader');
      case 'CAPTAIN':
        return th.t('drawer.captain');
      case 'CAPTAIN_STORE':
        return th.t('drawer.captain_store');
      default:
        return th.t(`phase.${phase}`);
    }
  }

  /* ---------- 各阶段抽屉内容 ---------- */

  function drawRoleDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    if (roleDetail) return drawRoleDetailBody(c, api, p, v, me, x, w, y);
    const my = isMyTurnNow() && v.hints.canAct && !autoPilot;
    const n = v.players.length;
    const picked = v.picksThisRound[me.id] || 0;
    y = drawPillsLine(c, p, x, y, w, [th.t('game.quota', { picked, quota: v.roleQuota }), `${th.term('doubloon')} ${me.doubloons}`], true);
    const takenList =
      ROLE_IDS.filter((r) => v.roles[r].selectedBy !== null)
        .map((r) => `${th.roleLabel(r)}（${session.playerName(v.roles[r].selectedBy as string) || ''}）`)
        .join(th.t('log.listSep') || '、') || th.t('log.none');
    body(c, 8.8, 600, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of wrapText(c, th.t('game.rolesTaken', { list: takenList }), w)) {
      c.fillText(ln, x, y + 6);
      y += 13.5;
    }
    y += 8;
    // 大圆形职业徽章网格（3 列，7 枚：3+3+1 末行居中）；卡面不放说明文字，点圆徽章打开详情面板
    const cols = 3;
    const gapX = 6;
    const gapY = 10;
    const cw = (w - gapX * (cols - 1)) / cols;
    const cr = 46;
    const rowH = cr * 2 + 38;
    const rows = Math.ceil(ROLE_IDS.length / cols);
    for (let i = 0; i < ROLE_IDS.length; i++) {
      const role = ROLE_IDS[i];
      const card = v.roles[role];
      const isIn = card.inPlay;
      const selectable = isIn && card.selectedBy === null && v.hints.selectableRoles.indexOf(role) >= 0;
      const selName = card.selectedBy ? session.playerName(card.selectedBy) || '' : null;
      const isMine = card.selectedBy === session.selfId;
      const taken = card.doubloons + (role === 'role_prospector' ? 1 : 0);
      const isSel = sel.role === role && isIn && !card.selectedBy;
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, ROLE_IDS.length - row * cols);
      const rowOff = ((cols - inRow) * (cw + gapX)) / 2;
      const cx = x + rowOff + (i % cols) * (cw + gapX) + cw / 2;
      const cy = y + row * (rowH + gapY) + cr + 6;
      c.save();
      if ((selName && !isMine) || !isIn) c.globalAlpha = isSel ? 0.92 : 0.56;
      // 圆形底座 + 投影（选中时粉色光晕）
      c.save();
      c.shadowColor = isSel ? rgba(p.primary, 0.5) : p.shadow;
      c.shadowBlur = isSel ? 16 : 9;
      c.shadowOffsetY = isSel ? 3 : 2;
      circle(c, cx, cy, cr + 4.5, isSel ? p.pickedBg : p.surface, isSel ? p.primary : p.cardLine, isSel ? 3.4 : 2.2);
      c.restore();
      drawAvatar(c, p, images, th.roleIcon(role), cx, cy, cr, th.roleShort(role), p.surface2, p.accentD);
      // 金币角标（右下角）
      const coinTxt = `+${taken}`;
      body(c, 9.6, 700, p);
      const ctw = c.measureText(coinTxt).width + 26;
      const bx = cx + cr * 0.52;
      const by = cy + cr * 0.66;
      fillRRon(c, bx - 6, by - 9.5, ctw, 19, 9.5, p.coinSoft);
      strokeRRon(c, bx - 5.25, by - 8.75, ctw - 1.5, 17.5, 8.75, p.surface, 1.6);
      drawCoin(c, bx + 4.5, by, 5.8);
      c.fillStyle = p.coinInk;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(coinTxt, bx + 13, by + 0.4);
      // 名称
      body(c, 11, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.roleLabel(role), cw - 4), cx, cy + cr + 16);
      // 状态行
      const fy = cy + cr + 33;
      if (isMine || isSel) {
        body(c, 9, 700, p);
        const bt = th.t('game.picked');
        const bw = Math.min(cw - 10, c.measureText(bt).width + 18);
        fillRRon(c, cx - bw / 2, fy - 9, bw, 18, 9, p.primary);
        c.fillStyle = p.onPrimary;
        c.fillText(ellipsize(c, bt, bw - 6), cx, fy + 0.3);
      } else if (selName) {
        body(c, 8.4, 700, p);
        c.fillStyle = p.muted;
        c.fillText(ellipsize(c, `${selName} ${th.t('game.picked')}`, cw - 4), cx, fy + 0.3);
      } else if (!isIn) {
        body(c, 8.2, 700, p);
        c.fillStyle = p.muted;
        c.fillText(ellipsize(c, th.t('game.roleOffPill', { n, role: th.roleShort(role) }), cw - 4), cx, fy + 0.3);
      }
      c.restore();
      hit(api, `dsel:role:${role}`, cx - cw / 2, cy - cr - 9 - drawerScroll, cw, cr * 2 + 44, () => {
        roleDetail = role;
        drawerScroll = 0;
        if (selectable && my) {
          sel.role = role;
          clearConfirm();
          host.requestRender();
          return;
        }
        if (!isIn) {
          showToast(th.t('game.roleOffToast', { n, role: th.roleLabel(role) }));
          host.requestRender();
          return;
        }
        if (card.selectedBy) {
          showToast(th.t('err.ROLE_ALREADY_TAKEN'));
          host.requestRender();
          return;
        }
        if (!my) {
          showToast(th.t('toast.notYourTurn'));
          host.requestRender();
          return;
        }
        showToast(th.t('err.ROLE_NOT_AVAILABLE'));
        host.requestRender();
      });
    }
    return y + rows * rowH + (rows - 1) * gapY + 8;
  }

  /** 职业详情面板：大圆形徽章 + 分条具体说明 + 「换一个职业」返回网格 */
  function drawRoleDetailBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const role = roleDetail as RoleId;
    const card = v.roles[role];
    const n = v.players.length;
    const isIn = card.inPlay;
    const selName = card.selectedBy ? session.playerName(card.selectedBy) || '' : null;
    const isMine = card.selectedBy === session.selfId;
    const isSel = sel.role === role && isIn && !card.selectedBy;
    const taken = card.doubloons + (role === 'role_prospector' ? 1 : 0);
    const cx = x + w / 2;
    const r = 50;
    const cy = y + 66;
    // 柔和光晕 + 白色徽章底座 + 大圆职业图
    c.save();
    c.shadowColor = rgba(p.primary, 0.28);
    c.shadowBlur = 22;
    c.shadowOffsetY = 6;
    circle(c, cx, cy, r + 12, p.surface, mixHex(p.primary, 40, p.surface), 2.4);
    c.restore();
    c.save();
    c.setLineDash([4, 4]);
    circle(c, cx, cy, r + 6.5, undefined, rgba(p.primary, 0.55), 1.3);
    c.restore();
    drawAvatar(c, p, images, th.roleIcon(role), cx, cy, r, th.roleShort(role), p.surface2, p.accentD);
    // 职业名
    let py = cy + r + 40;
    body(c, 16, 800, p);
    c.fillStyle = p.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.roleLabel(role), w - 24), cx, py);
    py += 26;
    // 金币 + 状态 pills（整行居中）
    const coinTxt = `+${taken}`;
    body(c, 9.4, 700, p);
    const coinW = c.measureText(coinTxt).width + 28;
    let statusTxt = '';
    let statusTone: 'picked' | 'muted' = 'muted';
    if (isMine || isSel) {
      statusTxt = th.t('game.picked');
      statusTone = 'picked';
    } else if (selName) {
      statusTxt = `${selName} ${th.t('game.picked')}`;
    } else if (!isIn) {
      statusTxt = th.t('game.roleOffPill', { n, role: th.roleShort(role) });
    } else if (v.hints.selectableRoles.indexOf(role) < 0) {
      statusTxt = th.errText('ROLE_NOT_AVAILABLE');
    }
    const statW = statusTxt ? c.measureText(statusTxt).width + 22 : 0;
    const totalW = coinW + (statW ? statW + 8 : 0);
    let px0 = cx - totalW / 2;
    fillRRon(c, px0, py - 10, coinW, 20, 10, p.coinSoft);
    strokeRRon(c, px0 + 0.6, py - 9.4, coinW - 1.2, 18.8, 9.4, mixHex(p.coinInk, 30, p.coinSoft), 1.2);
    drawCoin(c, px0 + 12, py, 5.8);
    c.fillStyle = p.coinInk;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(coinTxt, px0 + 20, py + 0.4);
    if (statusTxt) {
      px0 += coinW + 8;
      fillRRon(c, px0, py - 10, statW, 20, 10, statusTone === 'picked' ? p.primary : p.surface2);
      strokeRRon(c, px0 + 0.6, py - 9.4, statW - 1.2, 18.8, 9.4, statusTone === 'picked' ? p.primary : p.cardLine, 1.2);
      body(c, 8.8, 700, p);
      c.fillStyle = statusTone === 'picked' ? p.onPrimary : p.muted;
      c.textAlign = 'center';
      c.fillText(ellipsize(c, statusTxt, statW - 10), px0 + statW / 2, py + 0.4);
    }
    py += 22;
    // 具体说明（按分号拆条，逐条圆点引导）
    const desc = isIn ? th.roleDesc(role) : th.t('game.roleOffDesc', { n });
    const parts = desc
      .split(/[；;]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (!parts.length) parts.push(desc);
    body(c, 10.6, 500, p);
    const lineW = w - 52;
    const wrapped = parts.map((s) => wrapText(c, s, lineW));
    let cardH = 22;
    for (const lines of wrapped) cardH += lines.length * 17 + 10;
    cardH += 6;
    drawCard(c, p, x, py, w, cardH, 16, { fill: p.surface, line: p.cardLine });
    let ty = py + 20;
    for (let k = 0; k < wrapped.length; k++) {
      circle(c, x + 19, ty + 6, 3, isIn ? p.primary : p.muted);
      body(c, 10.6, 500, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (let j = 0; j < wrapped[k].length; j++) {
        c.fillText(wrapped[k][j], x + 29, ty + 6 + j * 17);
        ty += 17;
      }
      ty += 10;
    }
    py += cardH + 14;
    // 返回网格
    const backTxt = th.t('action.change_role');
    body(c, 10, 700, p);
    const bw = Math.max(96, c.measureText(backTxt).width + 36);
    drawBtn(c, p, cx - bw / 2, py, bw, 32, backTxt, 'ghost', true, 10);
    hit(api, 'dsel:roleback', cx - bw / 2, py - drawerScroll, bw, 32, () => {
      roleDetail = null;
      drawerScroll = 0;
      host.requestRender();
    });
    return py + 32 + 10;
  }

  function drawSettlerDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    if (v.phase === 'SETTLER_HACIENDA') {
      y = drawPillsLine(c, p, x, y, w, [
        th.t('game.islandSpaces', { n: me.islandFilled }),
        th.t('game.deck', { n: v.deckCount }),
        th.t('game.discard', { n: v.discardCount }),
      ]);
      y = drawHintBanner(c, p, x, y, w, th.t('game.haciendaHint'));
      const chh = 88;
      drawCard(c, p, x, y, w, chh, 14, { fill: p.surface, line: p.cardLine });
      const icon = images[th.buildingIcon('bld_hacienda')];
      if (icon) drawArtIcon(c, icon, x + 12, y + 14, 60, 14, p.surface2, p);
      else drawIconOn(c, 'layers', x + 42, y + 44, 30, p.accentD);
      body(c, 11.6, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.buildingLabel('bld_hacienda'), w - 96), x + 84, y + 24);
      body(c, 8.6, 500, p);
      c.fillStyle = p.muted;
      let dy = y + 40;
      for (const ln of wrapText(c, th.buildingDesc('bld_hacienda'), w - 96).slice(0, 3)) {
        c.fillText(ln, x + 84, dy);
        dy += 11;
      }
      y += chh + 10;
      body(c, 9.2, 600, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, `${th.term('sanJuan')} ${me.sanJuan} · ${th.term('colonist')} ${me.totalColonists}`, w), x, y + 7);
      return y + 24;
    }
    // SETTLER_PICK
    const options = v.hints.settler.pickOptions;
    const current = sel.tile && options.indexOf(sel.tile) >= 0 ? sel.tile : null;
    y = drawPillsLine(c, p, x, y, w, [
      th.t('game.islandSpaces', { n: me.islandFilled }),
      th.t('game.quarrySupply', { n: v.quarrySupply }),
      `${th.term('colonist')} ${me.totalColonists}`,
    ]);
    y = drawHintBanner(
      c,
      p,
      x,
      y,
      w,
      current ? th.t('game.settlerSelected', { tile: th.tileLabel(current) }) : th.t('game.settlerHint'),
      current ? 'picked' : 'info',
    );
    const kinds: IslandTileId[] = [];
    for (const t of v.faceup || []) if (kinds.indexOf(t) < 0) kinds.push(t);
    const entries: Array<{ tile: IslandTileId; count: number }> = kinds.map((t) => ({
      tile: t,
      count: (v.faceup || []).filter((z) => z === t).length,
    }));
    if (v.quarrySupply > 0 || options.indexOf('quarry') >= 0) entries.push({ tile: 'quarry', count: v.quarrySupply });
    if (!entries.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 20);
      return y + 48;
    }
    const gap = 8;
    const cols = 3;
    const cw2 = (w - gap * (cols - 1)) / cols;
    const ch2 = 108;
    for (let i = 0; i < entries.length; i++) {
      const ent = entries[i];
      const tile = ent.tile;
      const count = ent.count;
      const ok = options.indexOf(tile) >= 0 && isMyTurnNow() && !autoPilot;
      const on = current === tile;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = x + col * (cw2 + gap);
      const cy = y + row * (ch2 + gap);
      c.save();
      if (!ok && !on) c.globalAlpha = 0.62;
      drawCard(c, p, cx, cy, cw2, ch2, 14, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
      const timg = images[th.tileIcon(tile)];
      if (timg) drawArtIcon(c, timg, cx + cw2 / 2 - 22, cy + 12, 44, 12, th.tileSoft(tile), p);
      else drawIconOn(c, 'layers', cx + cw2 / 2, cy + 34, 28, p.accentD);
      if (on) drawSelTag(c, p, cx + cw2 - 5, cy - 5, th.t('game.picked'));
      if (tile === 'quarry' ? count > 0 : count > 1) {
        body(c, 8.2, 700, p);
        const bt = `×${count}`;
        const bw2 = c.measureText(bt).width + 11;
        fillRRon(c, cx + 5, cy + 5, bw2, 15, 7.5, p.surface2);
        c.fillStyle = p.muted;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(bt, cx + 5 + bw2 / 2, cy + 12.6);
      }
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.tileShort(tile), cw2 - 8), cx + cw2 / 2, cy + 71);
      body(c, 8.2, 500, p);
      c.fillStyle = p.muted;
      c.fillText(ellipsize(c, th.tileLabel(tile), cw2 - 8), cx + cw2 / 2, cy + 88);
      c.restore();
      hit(api, `dsel:tile:${tile}`, cx, cy - drawerScroll, cw2, ch2, () => dPickTile(tile));
    }
    return y + Math.ceil(entries.length / cols) * (ch2 + gap) + 6;
  }

  function drawMayorTakeDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    void api;
    y = drawPillsLine(c, p, x, y, w, [
      th.t('game.colonistShip', { n: v.colonistShip }),
      th.t('game.colonistSupply', { n: v.colonistSupply }),
      `${th.term('sanJuan')} ${me.sanJuan}`,
    ]);
    y = drawHintBanner(c, p, x, y, w, `${th.term('colonist')} · ${th.term('island')}`);
    const vh = 116;
    drawCard(c, p, x, y, w, vh, 16, { fill: p.surface2, line: p.cardLine, lip: 0 });
    const sx = x + 76;
    drawAvatar(c, p, images, th.shipIcon('colonist'), sx, y + 52, 33, th.term('colonist'), th.playerSoft(1), p.accentD);
    circle(c, sx + 28, y + 24, 12, p.primary, '#FFFFFF', 2);
    body(c, 10, 700, p);
    c.fillStyle = p.onPrimary;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(v.colonistShip), sx + 28, y + 24.5);
    const ax = x + w / 2 + 2;
    c.strokeStyle = p.muted;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ax - 14, y + 54);
    c.lineTo(ax + 10, y + 54);
    c.stroke();
    c.beginPath();
    c.moveTo(ax + 3, y + 47);
    c.lineTo(ax + 11, y + 54);
    c.lineTo(ax + 3, y + 61);
    c.stroke();
    const ex = x + w - 74;
    drawAvatar(c, p, images, seatAvatarArt(me.seat), ex, y + 44, 24, me.nickname || '', th.playerSoft(me.seat), th.playerColor(me.seat));
    body(c, 9.2, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, me.nickname || th.t('game.you'), 110), ex, y + 84);
    body(c, 8.2, 500, p);
    c.fillStyle = p.muted;
    c.fillText(th.t('game.you'), ex, y + 98);
    y += vh + 10;
    const rs = v.roleState as unknown as { passed?: string[] } | null;
    const passed = (rs && Array.isArray(rs.passed) ? rs.passed : []).map((id) => session.playerName(id) || id);
    if (passed.length) {
      body(c, 9, 600, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of wrapText(c, `${th.term('colonist')} · ${passed.join(th.t('log.listSep') || '、')}`, w)) {
        c.fillText(ln, x, y + 6);
        y += 13.5;
      }
      y += 6;
    }
    body(c, 9.2, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of wrapText(c, th.t('game.mayorSummary', { total: v.hints.mayor.totalColonists, circles: v.hints.mayor.totalCircles, must: v.hints.mayor.mustPlace }), w)) {
      c.fillText(ln, x, y + 6);
      y += 13.5;
    }
    return y + 14;
  }

  function drawMayorPlaceDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const hintsM = v.hints.mayor;
    const cur = alloc || initialAlloc(me, v.hints);
    const total = allocTotal(cur);
    const must = hintsM.mustPlace;
    const sanJuan = Math.max(0, hintsM.totalColonists - total);
    y = drawPillsLine(c, p, x, y, w, [th.t('game.mayorSummary', { total: hintsM.totalColonists, circles: hintsM.totalCircles, must })]);
    const ph = 34;
    drawCard(c, p, x, y, w, ph, 11, {
      fill: total === must ? p.pickedBg : mixHex(p.danger, 10, p.surface),
      line: total === must ? p.primary : mixHex(p.danger, 40, p.surface),
      lip: 0,
      soft: true,
    });
    body(c, 9.8, 700, p);
    c.fillStyle = total === must ? p.primaryD : p.dangerD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`${th.term('colonist')} ${total} / ${must}`, x + 14, y + ph / 2 + 0.4);
    c.textAlign = 'right';
    c.fillText(`${th.term('sanJuan')} ${sanJuan}`, x + w - 14, y + ph / 2 + 0.4);
    y += ph + 8;
    const rowsList: Array<{ kind: 'plant' | 'quarry' | 'bld'; id: string; label: string; value: number; cap: number; iconKind: 'tile' | 'bld' }> = [];
    for (const t of PLANTATION_IDS) {
      const cap = (me.island.plantations as any)[t] ?? 0;
      if (cap > 0) rowsList.push({ kind: 'plant', id: t, label: th.tileShort(t), value: cur.plantations[t] || 0, cap, iconKind: 'tile' });
    }
    if ((me.island.quarries ?? 0) > 0) {
      rowsList.push({ kind: 'quarry', id: 'quarry', label: th.tileShort('quarry'), value: cur.quarries || 0, cap: me.island.quarries, iconKind: 'tile' });
    }
    for (const b of me.buildings) {
      rowsList.push({ kind: 'bld', id: b.id, label: th.buildingShort(b.id), value: cur.buildings[b.id] || 0, cap: BUILDINGS[b.id].cap, iconKind: 'bld' });
    }
    if (!rowsList.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 16);
      y += 44;
    }
    const active = isMyTurnNow() && !autoPilot;
    for (const r of rowsList) {
      const rh = 44;
      drawCard(c, p, x, y, w, rh, 12, { fill: p.surface, line: p.cardLine, lip: 1 });
      const img = images[r.iconKind === 'tile' ? th.tileIcon(r.id) : th.buildingIcon(r.id)];
      if (img) drawArtIcon(c, img, x + 8, y + 8, 28, 8, p.surface2, p, false);
      else drawIconOn(c, 'layers', x + 22, y + 22, 16, p.accentD);
      body(c, 10.2, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, r.label, w - 156), x + 44, y + 15);
      body(c, 8, 500, p);
      c.fillStyle = p.muted;
      c.fillText(`×${r.cap}`, x + 44, y + 30);
      const stW = 32;
      const stH = 30;
      const plusX = x + w - 8 - stW;
      const minusX = plusX - 10 - 40 - stW;
      const midX = minusX + stW + 5;
      const midW = plusX - 5 - midX;
      const sy = y + (rh - stH) / 2;
      const canMinus = r.value > 0 && active;
      drawBtn(c, p, minusX, sy, stW, stH, '−', 'ghost', canMinus, 15);
      hit(api, `dalloc:${r.kind}:${r.id}:-1`, minusX, sy - drawerScroll, stW, stH, () => dStepAlloc(r.kind, r.id, -1));
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(r.value), midX + midW / 2, y + rh / 2 + 0.4);
      const canPlus = r.value < r.cap && total < must && active;
      drawBtn(c, p, plusX, sy, stW, stH, '＋', 'ghost', canPlus, 14);
      hit(api, `dalloc:${r.kind}:${r.id}:1`, plusX, sy - drawerScroll, stW, stH, () => dStepAlloc(r.kind, r.id, 1));
      y += rh + 6;
    }
    y += 2;
    if (total !== must) y = drawHintBanner(c, p, x, y, w, th.t('err.INVALID_PLACEMENT'), 'info');
    const colonistsRisk = total === must && endRisksOf(v, me, allocToAction(cur)).some((r) => r.kind === 'colonists');
    if (colonistsRisk) y = drawHintBanner(c, p, x, y, w, th.t('game.endWarnColonists'), 'warn');
    return y + 6;
  }

  function drawBuilderDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const list = v.hints.builder.buildable;
    y = drawPillsLine(c, p, x, y, w, [
      `${th.term('doubloon')} ${me.doubloons}`,
      th.t('game.freeSpaces', { n: v.hints.builder.freeSpaces }),
      `${th.term('vp')} ${me.vp === null ? '?' : me.vp}`,
    ]);
    if (v.hints.builder.freeSpaces === 1) y = drawHintBanner(c, p, x, y, w, th.t('game.oneSpaceHint'));
    if (!list.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 18);
      y += 44;
    }
    for (const it of list) {
      const id = it.buildingId;
      const def = BUILDINGS[id];
      const isSel = sel.build === id;
      const rh = 58;
      drawCard(c, p, x, y, w, rh, 13, { fill: isSel ? p.pickedBg : p.surface, line: isSel ? p.primary : p.cardLine, selected: isSel });
      const img = images[th.buildingIcon(id)];
      if (img) drawArtIcon(c, img, x + 9, y + 10, 38, 10, p.surface2, p, false);
      else drawIconOn(c, 'layers', x + 28, y + 29, 22, catColorOf(def.cat, p));
      const catCol = catColorOf(def.cat, p);
      body(c, 7.4, 700, p);
      const catTxt = th.t(`bldcat.${def.cat}.short`);
      const catW = c.measureText(catTxt).width + 12;
      fillRRon(c, x + 56, y + 11, catW, 15, 7.5, mixHex(catCol, 22, p.surface));
      c.fillStyle = mixHex(catCol, 60, '#2A1A0E');
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(catTxt, x + 56 + catW / 2, y + 19);
      const endsCity = !v.endTriggered && me.citySpacesUsed + it.spaces === 12;
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      const nx = x + 56 + catW + 6;
      c.fillText(ellipsize(c, th.buildingLabel(id), x + w - 68 - nx), nx, y + 19.4);
      body(c, 8, 500, p);
      c.fillStyle = p.muted;
      c.fillText(
        ellipsize(c, `${th.t(`bldcat.${def.cat}`)} · ${th.t('game.capacity', { n: def.cap })} · ${th.t('game.spaces', { n: it.spaces })}${endsCity ? ' · ' + th.t('game.endTag') : ''}`, w - 110),
        x + 56,
        y + 37,
      );
      drawCoin(c, x + w - 38, y + 21, 5.8);
      body(c, 10.6, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(String(it.cost), x + w - 29, y + 21.4);
      drawStar(c, x + w - 38, y + 41, 5.2, p.accent);
      body(c, 8.6, 700, p);
      c.fillStyle = p.muted;
      c.fillText(String(def.vp), x + w - 29, y + 41.4);
      if (isSel) drawSelTag(c, p, x + w - 6, y - 5, th.t('game.picked'));
      hit(api, `dsel:build:${id}`, x, y - drawerScroll, w, rh, () => dPickBuild(id));
      y += rh + 6;
      if (isSel) {
        // 选中后紧贴该行展开「具体效果」卡片，点一下就能看到作用与造价明细
        body(c, 10.2, 500, p);
        const descLines = wrapText(c, th.buildingDesc(id), w - 28);
        const dh = 52 + descLines.length * 14 + 12;
        drawCard(c, p, x, y, w, dh, 14, { fill: p.surface2, line: p.primary, lip: 0, soft: true });
        body(c, 10, 700, p);
        c.fillStyle = p.primaryD;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.t('game.buildPicked', { name: th.buildingLabel(id) }), w - 120), x + 12, y + 17);
        body(c, 8.6, 500, p);
        c.fillStyle = p.muted;
        const cbTxt = th.t('game.costBreak', { base: it.baseCost, quarry: it.quarryDiscount, privilege: it.privilegeDiscount, cost: it.cost });
        c.fillText(ellipsize(c, cbTxt, w - 24), x + 12, y + 33);
        body(c, 9.4, 700, p);
        c.fillStyle = p.primaryD;
        c.fillText(th.t('game.effectTitle'), x + 12, y + 49);
        body(c, 9.6, 500, p);
        c.fillStyle = p.text;
        let dy = y + 63;
        for (const ln of descLines) {
          c.fillText(ln, x + 12, dy);
          dy += 14;
        }
        y += dh + 6;
        if (endsCity) y = drawHintBanner(c, p, x, y, w, th.t('game.endWarnCity'), 'warn');
      }
    }
    if (list.length && !list.some((it) => it.buildingId === sel.build)) {
      y += 2;
      body(c, 9, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of wrapText(c, th.t('game.buildHint'), w)) {
        c.fillText(ln, x, y + 6);
        y += 13.5;
      }
      y += 8;
    }
    return y + 6;
  }

  function drawCraftsmanDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const prod = v.hints.craftsman.production;
    const opts = v.hints.craftsman.privilegeOptions;
    y = drawPillsLine(c, p, x, y, w, [
      `${th.term('goods')} ${GOOD_IDS.reduce((a, gid) => a + (me.goods[gid] ?? 0), 0)}`,
      th.t('game.vpPool', { n: v.vpPool }),
    ]);
    const prodIds = GOOD_IDS.filter((gid) => prod && prod[gid] && ((prod[gid] as any).raw > 0 || (prod[gid] as any).got > 0));
    if (!prodIds.length) {
      body(c, 9, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x, y + 8);
      y += 22;
    } else {
      const chipW = Math.min(86, (w - 6 * (prodIds.length - 1)) / prodIds.length);
      for (let i = 0; i < prodIds.length; i++) {
        const gid = prodIds[i];
        const info = prod[gid] as { raw: number; got: number };
        const cx = x + i * (chipW + 6);
        drawCard(c, p, cx, y, chipW, 46, 11, { fill: th.goodSoft(gid), line: mixHex(th.goodColor(gid), 30, p.surface), lip: 0, soft: true });
        drawGoodIconAt(c, cx + 5, y + 13, 20, gid, p, false);
        body(c, 7.8, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.goodShort(gid), chipW - 28), cx + 28, y + 15);
        body(c, 8.4, 700, p);
        c.fillStyle = p.accentD;
        c.fillText(`+${info.got}/${info.raw}`, cx + 28, y + 29);
      }
      y += 54;
    }
    if (!opts.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 18);
      return y + 46;
    }
    const gap = 8;
    const cols = 3;
    const cw2 = (w - gap * (cols - 1)) / cols;
    const ch2 = 106;
    for (let i = 0; i < opts.length; i++) {
      const gid = opts[i];
      const on = sel.extra === gid;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = x + col * (cw2 + gap);
      const cy = y + row * (ch2 + gap);
      drawCard(c, p, cx, cy, cw2, ch2, 14, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
      drawGoodIconAt(c, cx + cw2 / 2 - 23, cy + 12, 46, gid, p);
      if (on) drawSelTag(c, p, cx + cw2 - 5, cy - 5, th.t('game.picked'));
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodLabel(gid), cw2 - 8), cx + cw2 / 2, cy + 70);
      body(c, 10.8, 700, p);
      c.fillStyle = p.accentD;
      c.fillText('+1', cx + cw2 / 2, cy + 89);
      hit(api, `dsel:good:${gid}`, cx, cy - drawerScroll, cw2, ch2, () => dPickExtra(gid));
    }
    return y + Math.ceil(opts.length / cols) * (ch2 + gap) + 6;
  }

  function drawTraderDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const list = v.hints.trader.sellable;
    y = drawPillsLine(c, p, x, y, w, [`${th.term('tradingHouse')} ${v.tradingHouse.length}/4`, `${th.term('doubloon')} ${me.doubloons}`]);
    y = drawHintBanner(c, p, x, y, w, th.t('game.traderHint'));
    if (!list.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 18);
      return y + 44;
    }
    for (const item of list) {
      const on = sel.sell === item.good;
      const dup = v.tradingHouse.indexOf(item.good) >= 0;
      const rh = 62;
      drawCard(c, p, x, y, w, rh, 13, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
      drawGoodIconAt(c, x + 10, y + 14, 34, item.good, p);
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodLabel(item.good), w - 100), x + 52, y + 20);
      body(c, 8, 500, p);
      c.fillStyle = p.muted;
      c.fillText(
        ellipsize(
          c,
          th.t('game.priceBreak', { base: item.basePrice, market: item.marketBonus, privilege: item.privileged ? 1 : 0, price: item.price }),
          w - 110,
        ),
        x + 52,
        y + 37,
      );
      if (dup) {
        body(c, 7.6, 700, p);
        c.fillStyle = p.dangerD;
        c.fillText(ellipsize(c, th.t('game.duplicateGood'), w - 110), x + 52, y + 51);
      }
      drawCoin(c, x + w - 36, y + 31, 6.4);
      body(c, 11.2, 700, p);
      c.fillStyle = p.coinInk;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(String(item.price), x + w - 26, y + 31.4);
      if (on) drawSelTag(c, p, x + w - 6, y - 5, th.t('game.picked'));
      hit(api, `dsel:sell:${item.good}`, x, y - drawerScroll, w, rh, () => dPickSell(item.good));
      y += rh + 6;
    }
    return y + 6;
  }

  function drawCaptainDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const loads = v.hints.captain.loads;
    const harbor = me.buildings.some((b) => b.id === 'bld_harbor' && b.colonists >= 1);
    y = drawPillsLine(c, p, x, y, w, [
      `${th.term('goods')} ${GOOD_IDS.reduce((a, gid) => a + (me.goods[gid] ?? 0), 0)}`,
      ...(harbor ? [`${th.buildingShort('bld_harbor')} ${th.t('game.harborBonus', { n: 1 })}`] : []),
    ]);
    y = drawHintBanner(c, p, x, y, w, th.t('game.captainHint'));
    const held = GOOD_IDS.filter((gid) => (me.goods[gid] ?? 0) > 0);
    if (!held.length) {
      body(c, 8.8, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x, y + 6);
      y += 20;
    } else {
      let cx = x;
      for (const gid of held) {
        body(c, 8.6, 700, p);
        const txt = `${th.goodShort(gid)}×${me.goods[gid]}`;
        const cw3 = c.measureText(txt).width + 38;
        if (cx + cw3 > x + w) {
          cx = x;
          y += 28;
        }
        fillRRon(c, cx, y, cw3, 24, 12, th.goodSoft(gid));
        drawGoodIconAt(c, cx + 4, y + 4, 16, gid, p, false);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(txt, cx + 24, y + 12.4);
        cx += cw3 + 6;
      }
      y += 32;
    }
    const rs = v.roleState as unknown as { chooserId?: string; firstLoadDone?: boolean } | null;
    const capBonusAvail = !!rs && rs.chooserId === session.selfId && !rs.firstLoadDone;
    const selKey = sel.load
      ? sel.load.kind === 'ship'
        ? `ship:${sel.load.shipIndex ?? 0}:${sel.load.good}`
        : `wharf:${sel.load.good}`
      : '';
    const drawOpt = (o: (typeof loads)[number]): void => {
      const key = o.kind === 'ship' ? `ship:${o.shipIndex ?? 0}:${o.good}` : `wharf:${o.good}`;
      const on = selKey === key;
      const endsPool = !v.endTriggered && v.vpPool > 0 && o.vp >= v.vpPool;
      const rh = 58;
      drawCard(c, p, x, y, w, rh, 13, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
      const iconPath = o.kind === 'ship' ? th.shipIcon('cargo') : th.shipIcon('wharf');
      drawAvatar(c, p, images, iconPath, x + 28, y + 29, 20, o.kind === 'ship' ? th.term('goods') : th.term('warehouse'), p.surface2, p.accentD);
      body(c, 10, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.t('game.loadSummary', { count: o.count, good: th.goodShort(o.good), vp: o.vp }), w - 106), x + 56, y + 18);
      body(c, 7.8, 500, p);
      c.fillStyle = p.muted;
      const chips: string[] = [];
      if (o.kind === 'ship') chips.push(`#${(o.shipIndex ?? 0) + 1}`);
      if (harbor) chips.push(th.t('game.harborBonus', { n: 1 }));
      if (capBonusAvail) chips.push(th.t('game.captainBonus', { n: 1 }));
      if (o.kind === 'wharf') chips.push(th.t('game.wharfOnce'));
      c.fillText(ellipsize(c, chips.join(' · '), w - 110), x + 56, y + 34);
      if (endsPool) {
        body(c, 7.6, 700, p);
        c.fillStyle = p.dangerD;
        c.fillText(th.t('game.endTag'), x + 56, y + 47);
      }
      drawStar(c, x + w - 42, y + 29, 6, p.accent);
      body(c, 10.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.fillText(`+${o.vp}`, x + w - 33, y + 29.4);
      if (on) drawSelTag(c, p, x + w - 6, y - 5, th.t('game.picked'));
      hit(api, `dsel:load:${key}`, x, y - drawerScroll, w, rh, () => dPickLoad({ kind: o.kind, good: o.good, shipIndex: o.shipIndex }));
      y += rh + 6;
    };
    const shipLoads = loads.filter((o) => o.kind === 'ship');
    const wharfLoads = loads.filter((o) => o.kind === 'wharf');
    for (const o of shipLoads) drawOpt(o);
    if (wharfLoads.length) {
      body(c, 8.8, 700, p);
      c.fillStyle = p.accentD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, `${th.term('warehouse')}? · ${th.buildingShort('bld_wharf')}`, w), x, y + 8);
      y += 22;
      for (const o of wharfLoads) drawOpt(o);
    }
    if (!loads.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('log.none'), x + w / 2, y + 18);
      y += 44;
    }
    const selEmptiesPool = !!sel.load && !v.endTriggered && v.vpPool > 0 && loadVp(sel.load) >= v.vpPool;
    if (selEmptiesPool) y = drawHintBanner(c, p, x, y, w, th.t('game.endWarnVp', { n: v.vpPool }), 'warn');
    return y + 6;
  }

  function drawCaptainStoreDrawerBody(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, y: number): number {
    const th = gtheme;
    const slots = v.hints.captain.warehouseSlots;
    const preview = storePreviewOf(me, keepKinds, windroseGood, slots);
    y = drawPillsLine(c, p, x, y, w, [th.t('game.storeSlots', { n: slots }), th.t('game.windrose')]);
    y = drawHintBanner(c, p, x, y, w, th.t('game.storeHint'));
    const held = GOOD_IDS.filter((gid) => (me.goods[gid] ?? 0) > 0);
    body(c, 9.8, 700, p);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`${th.term('warehouse')} ${keepKinds.length}/${slots}`, x, y + 8);
    y += 20;
    if (!held.length) {
      body(c, 8.8, 500, p);
      c.fillStyle = p.muted;
      c.fillText(th.t('log.none'), x, y + 8);
      y += 22;
    } else {
      const gap = 6;
      const cols = 3;
      const cw2 = (w - gap * (cols - 1)) / cols;
      const ch2 = 64;
      for (let i = 0; i < held.length; i++) {
        const gid = held[i];
        const on = keepKinds.indexOf(gid) >= 0;
        const blocked = !on && keepKinds.length >= slots;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = x + col * (cw2 + gap);
        const cy = y + row * (ch2 + gap);
        c.save();
        if (blocked) c.globalAlpha = 0.5;
        drawCard(c, p, cx, cy, cw2, ch2, 12, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
        drawGoodIconAt(c, cx + 7, cy + 8, 24, gid, p, false);
        body(c, 8.8, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.goodShort(gid), cw2 - 42), cx + 34, cy + 15);
        body(c, 8.2, 700, p);
        c.fillStyle = p.muted;
        c.fillText(`×${me.goods[gid]}`, cx + 34, cy + 29);
        if (on) drawCheckMark(c, cx + cw2 - 13, cy + 13, 7.5, p.primary);
        c.restore();
        hit(api, `dkeep:${gid}`, cx, cy - drawerScroll, cw2, ch2, () => {
          if (!blocked) dToggleKeep(gid);
        });
      }
      y += Math.ceil(held.length / cols) * (ch2 + gap) + 4;
    }
    body(c, 9.8, 700, p);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.windrose'), x, y + 8);
    y += 20;
    const windOpts = held.filter((gid) => keepKinds.indexOf(gid) < 0);
    if (!windOpts.length) {
      body(c, 8.8, 500, p);
      c.fillStyle = p.muted;
      c.fillText(th.t('log.none'), x, y + 8);
      y += 22;
    } else {
      let cx = x;
      for (const gid of windOpts) {
        const on = windroseGood === gid;
        body(c, 8.8, 700, p);
        const txt = `${th.goodShort(gid)} 1`;
        const bw2 = c.measureText(txt).width + 48;
        if (cx + bw2 > x + w) {
          cx = x;
          y += 34;
        }
        drawCard(c, p, cx, y, bw2, 28, 14, { fill: on ? p.pickedBg : p.surface, line: on ? p.primary : p.cardLine, selected: on });
        drawGoodIconAt(c, cx + 4, y + 4, 20, gid, p, false);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(txt, cx + 28, y + 14.4);
        if (on) drawCheckMark(c, cx + bw2 - 12, y + 14, 6, p.primary);
        hit(api, `dwr:${gid}`, cx, y - drawerScroll, bw2, 28, () => dPickWindrose(on ? null : gid));
        cx += bw2 + 6;
      }
      y += 36;
    }
    const pvH = 34 + held.length * 22 + (preview.valid ? 0 : 22);
    const py0 = y;
    drawCard(c, p, x, y, w, pvH, 13, { fill: p.surface2, line: p.cardLine, lip: 0, soft: true });
    body(c, 8.6, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    let py = py0 + 16;
    for (const ln of wrapText(c, th.t('game.returnsPreview', { kept: preview.kept, returned: preview.returned }), w - 24).slice(0, 2)) {
      c.fillText(ln, x + 12, py);
      py += 12;
    }
    py += 4;
    for (const gid of held) {
      const n = me.goods[gid] ?? 0;
      const keepN = keepKinds.indexOf(gid) >= 0 ? n : windroseGood === gid ? 1 : 0;
      const back = n - keepN;
      drawGoodIconAt(c, x + 12, py - 7, 14, gid, p, false);
      body(c, 8.4, 600, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.goodShort(gid), 90), x + 32, py + 0.4);
      body(c, 8.4, 700, p);
      c.fillStyle = p.primaryD;
      c.fillText(String(keepN), x + 168, py + 0.4);
      c.fillStyle = p.muted;
      c.fillText(String(back), x + 226, py + 0.4);
      py += 22;
    }
    if (!preview.valid) {
      body(c, 8.6, 700, p);
      c.fillStyle = p.dangerD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.errText('INVALID_STORAGE'), w - 24), x + 12, py + 4);
    }
    return py0 + pvH + 8;
  }

  /** 按阶段绘制抽屉内容；返回内容底部 y（相对 bodyY） */
  function drawDrawerBodyFor(c: any, api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, x: number, w: number, bodyY: number): number {
    if (v.phase === 'ROLE_SELECT') return drawRoleDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'SETTLER_HACIENDA' || v.phase === 'SETTLER_PICK') return drawSettlerDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'MAYOR_TAKE') return drawMayorTakeDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'MAYOR_PLACE') return drawMayorPlaceDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'BUILDER') return drawBuilderDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'CRAFTSMAN') return drawCraftsmanDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'TRADER') return drawTraderDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'CAPTAIN') return drawCaptainDrawerBody(c, api, p, v, me, x, w, bodyY);
    if (v.phase === 'CAPTAIN_STORE') return drawCaptainStoreDrawerBody(c, api, p, v, me, x, w, bodyY);
    return bodyY;
  }

  function drawDrawer(api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, topY: number, dockY: number, trayY: number, trayH: number, dockH: number): void {
    const c = api.ctx;
    const th = gtheme;
    const x = 18;
    const w = 354;
    const headerH = 52;
    const viewBottom = trayY - 6;
    // 先「量高预演」：把内容画到屏外并抑制热区，得到真实内容高度，再决定抽屉上沿（内容少时整体下移，避免大片留白）
    // 量高结果按「内容签名」缓存：滚动/重绘时内容没变就直接复用，不再每帧离屏重画一遍
    const sig = [
      session.stateVersion,
      gtheme.themeId,
      roleDetail || '',
      JSON.stringify(sel),
      alloc ? JSON.stringify(alloc) : '',
      keepKinds.join(','),
      windroseGood || '',
      autoPilot ? '1' : '0',
    ].join('|');
    let contentH: number;
    if (drawerMeasure && drawerMeasure.sig === sig) {
      contentH = drawerMeasure.h;
    } else {
      suppressHit = true;
      const savedZones = tapZones.length;
      const savedDebug = DEBUG ? debugHits.length : 0;
      c.save();
      c.translate(0, -20000);
      const measuredEnd = drawDrawerBodyFor(c, api, p, v, me, x, w, 0);
      c.restore();
      suppressHit = false;
      tapZones.length = savedZones;
      if (DEBUG) debugHits.length = savedDebug;
      contentH = Math.max(60, measuredEnd);
      drawerMeasure = { sig, h: contentH };
    }
    const minTop = topY + 118;
    const maxTop = Math.max(minTop, viewBottom - headerH - 84);
    const idealTop = viewBottom - headerH - contentH - 10;
    const dTop = Math.round(Math.max(minTop, Math.min(idealTop, maxTop)));
    const panelH = DESIGN_H - dTop;
    drawSheetPanel(c, p, 0, dTop, DESIGN_W, panelH, { bgImg: images[th.drawerBgPath()] || null });
    drawerRect = { x: 0, y: dTop, w: DESIGN_W, h: panelH };
    hit(api, 'ov:dpanel', 0, dTop, DESIGN_W, panelH, noop);
    // 头部：标题 + 关闭
    body(c, 14.4, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, drawerTitleOf(v.phase), 250), 22, dTop + 31);
    const closeTxt = th.t('rules.close');
    body(c, 10, 700, p);
    const cbw = Math.max(52, c.measureText(closeTxt).width + 22);
    const cbx = DESIGN_W - 20 - cbw;
    drawBtn(c, p, cbx, dTop + 16, cbw, 28, closeTxt, 'ghost', true, 10);
    hit(api, 'ov:dclose', cbx, dTop + 16, cbw, 28, closeDrawer);
    // 内容区
    const viewTop = dTop + headerH;
    const viewH = Math.max(60, viewBottom - viewTop);
    c.save();
    c.beginPath();
    c.rect(0, viewTop, DESIGN_W, viewH);
    c.clip();
    c.translate(0, -drawerScroll);
    const bodyY = viewTop + 4;
    const endY = drawDrawerBodyFor(c, api, p, v, me, x, w, bodyY);
    drawerMaxScroll = Math.max(0, endY - viewBottom + 4);
    if (drawerScroll > drawerMaxScroll) drawerScroll = drawerMaxScroll;
    if (drawerScroll < 0) drawerScroll = 0;
    c.restore();
    if (drawerMaxScroll > 0) {
      const trackH = viewH - 10;
      const thumbH = Math.max(24, trackH * (viewH / (viewH + drawerMaxScroll)));
      const thumbY = viewTop + 5 + (trackH - thumbH) * (drawerScroll / drawerMaxScroll);
      fillRRon(c, DESIGN_W - 10.5, viewTop + 5, 3, trackH, 1.5, rgba(p.muted, 0.16));
      fillRRon(c, DESIGN_W - 10.5, thumbY, 3, thumbH, 1.5, rgba(p.muted, 0.42));
    }
    // 抽屉底部操作条
    drawActionBar(api, p, v, dockY, trayY, trayH, dockH);
  }

  function drawActionBar(api: GameSlotApi, p: Pal, v: IslandPlayerView, dockY: number, trayY: number, trayH: number, dockH: number): void {
    const c = api.ctx;
    const th = gtheme;
    const my = isMyTurnNow();
    const bar = computeActionBar();
    const tx = 12;
    const tw = 366;
    let hint = '';
    if (autoPilot) hint = th.t('auto.banner');
    else if (my && v.hints.canAct) hint = bar.hint;
    else {
      const cur = session.currentPlayer();
      const nm = cur ? cur.nickname : '';
      if (onlineSession) hint = onlineIsOffline(cur ? cur.id : '') ? th.t('game.remote.turnOffline', { player: nm }) : th.t('game.remote.turnWait', { player: nm });
      else hint = th.t('top.waitingBot', { player: nm });
    }
    drawCard(c, p, tx, trayY, tw, trayH, 12, { fill: p.hintBg, line: p.dash, lip: 0, soft: true });
    const sec = !autoPilot ? bar.secondary : undefined;
    const showSec = !!sec;
    const secW = 88;
    const secX = tx + tw - 10 - secW;
    drawInfo(c, tx + 15, trayY + trayH / 2, 13, p.accentD);
    body(c, 9.2, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, hint, tw - 40 - (showSec ? secW + 8 : 0)), tx + 26, trayY + trayH / 2 + 0.4);
    if (showSec && sec) {
      drawBtn(c, p, secX, trayY + 3, secW, trayH - 6, sec.label, sec.confirm ? 'primary' : 'ghost', sec.enabled !== false, 9.4);
      hit(api, 'act:secondary', secX, trayY + 3, secW, trayH - 6, () => doSecondary());
    }
    drawCard(c, p, 12, dockY, 366, dockH, 27, { lip: 3 });
    const cyBook = dockY + 21;
    drawBook(c, 36, cyBook, 15, p.text);
    body(c, 8, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('sheet.rules'), 44), 36, dockY + 43);
    hit(api, 'sheet:rules', 14, dockY + 5, 44, dockH - 8, () => {
      overlay = { kind: 'rules' };
      rulesPage = 0;
      rulesScroll = 0;
      rulesDrag = null;
      host.requestRender();
    });
    drawLogIcon(c, 354, cyBook, 16, p.text);
    c.fillStyle = p.muted;
    c.fillText(ellipsize(c, th.t('rules.logTitle'), 46), 354, dockY + 43);
    hit(api, 'sheet:log', 332, dockY + 5, 44, dockH - 8, () => {
      overlay = { kind: 'log' };
      logScroll = -1;
      host.requestRender();
    });
    const bx = 66;
    const bw = 258;
    const by = dockY + 7;
    const bh = 40;
    if (autoPilot) {
      drawMainBtn(c, p, bx, by, bw, bh, th.t('auto.return'), true, 14.5);
      hit(api, 'act:main', bx, by, bw, bh, () => resumeControl());
    } else {
      drawMainBtn(c, p, bx, by, bw, bh, bar.main.label, !!bar.main.enabled, 14.5);
      hit(api, 'act:main', bx, by, bw, bh, () => doMain());
    }
  }

  function drawEndConfirm(api: GameSlotApi, p: Pal, v: IslandPlayerView): void {
    const c = api.ctx;
    const th = gtheme;
    const pe = pendingEnd;
    if (!pe) return;
    void v;
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    drawScrim(c, p, vx, vy, vw, vh);
    hit(api, 'dend:scrim', vx, vy, vw, vh, () => {
      pendingEnd = null;
      host.requestRender();
    });
    const w = 306;
    const x = (DESIGN_W - w) / 2;
    body(c, 9.6, 500, p);
    const lines: string[] = [];
    for (const r of pe.risks) {
      for (const ln of wrapText(c, '· ' + endRiskText(r), w - 48)) lines.push(ln);
    }
    const noteLines = wrapText(c, th.t('confirm.endNote'), w - 48);
    const h = 86 + lines.length * 15 + noteLines.length * 13.5 + 66;
    const y = Math.max(api.layout.topbar.y + 30, (DESIGN_H - h) / 2);
    drawCard(c, p, x, y, w, h, 20, { fill: p.surface, line: p.cardLine });
    hit(api, 'dend:panel', x, y, w, h, noop);
    circle(c, x + w / 2, y + 32, 15, mixHex(p.danger, 18, p.surface));
    body(c, 16, 800, p);
    c.fillStyle = p.dangerD;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('!', x + w / 2, y + 32.5);
    body(c, 13.2, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('confirm.endTitle'), w - 30), x + w / 2, y + 58);
    let ty = y + 80;
    body(c, 9.8, 600, p);
    c.fillStyle = p.dangerD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of lines) {
      c.fillText(ln, x + 24, ty);
      ty += 15;
    }
    ty += 4;
    body(c, 8.8, 500, p);
    c.fillStyle = p.muted;
    for (const ln of noteLines) {
      c.fillText(ln, x + 24, ty);
      ty += 13.5;
    }
    const btnY = y + h - 52;
    const bw2 = (w - 36 - 10) / 2;
    drawBtn(c, p, x + 16, btnY, bw2, 38, th.t('confirm.endBack'), 'ghost', true, 11.5);
    hit(api, 'dend:cancel', x + 16, btnY, bw2, 38, () => {
      pendingEnd = null;
      host.requestRender();
    });
    drawBtn(c, p, x + 16 + bw2 + 10, btnY, bw2, 38, th.t('confirm.endGo'), 'primary', true, 11.5);
    hit(api, 'dend:go', x + 16 + bw2 + 10, btnY, bw2, 38, () => {
      const pp = pendingEnd;
      pendingEnd = null;
      if (pp) submitNow(pp.action);
      host.requestRender();
    });
  }

  function renderGame(api: GameSlotApi): void {
    syncView();
    const c = api.ctx;
    const th = gtheme;
    const p = pal();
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
    c.save();
    drawBg(c, p, vx, vy, vw, vh);
    hit(api, 'game:block', vx, vy, vw, vh, noop);

    if (session.ended) {
      drawResult(api, vx, vy, vw, vh);
      if (toast) drawToast(c, p, toast.msg, api.layout, api.layout.usableBottom - 8);
      c.restore();
      return;
    }
    const v = session.view;
    if (!v || !Array.isArray(v.players) || !v.players.length) {
      c.restore();
      return;
    }
    const me = meOf(v) as IslandPlayerViewEntry;
    const tb = api.layout.topbar;
    const topY = tb.y - 2;
    const my = isMyTurnNow();
    const barCy = topY + 30;
    // S11：有微信胶囊时顶栏右侧整体左移让位（左胶囊收窄 + 吉祥物缩小 + 三枚 chip 收窄），无胶囊时与设计稿一致
    const capR = capRDesign();
    const compact = capR > 4;
    const rightEdge = compact ? Math.max(236, DESIGN_W - capR - 2) : DESIGN_W - 12;
    const rGap = compact ? 4 : 5;
    const menuW = compact ? 28 : 30;
    const timerW = compact ? 46 : 54;
    const coinW = compact ? 38 : 46;
    const rightGroupW = menuW + rGap + timerW + rGap + coinW;
    const groupStart = rightEdge - rightGroupW;
    const mascotR = compact ? 13 : 25;
    const lpW = compact ? Math.max(94, Math.floor(groupStart - 12 - 5 - 2 * mascotR)) : 152;

    drawLace(c, p, vx, topY, vw);

    /* ---------- 顶栏 ---------- */
    // 左：玩家胶囊（头像 + 昵称/总督标 + 副标题）
    {
      const lpX = 12;
      const lpY = barCy - 19;
      const lpH = 38;
      fillRRon(c, lpX, lpY + 2, lpW, lpH, 19, mixHex(p.lip, 55, p.surface));
      fillRRon(c, lpX, lpY, lpW, lpH, 19, p.barBg);
      strokeRRon(c, lpX + 0.75, lpY + 0.75, lpW - 1.5, lpH - 1.5, 18.25, p.barLine, 1.4);
      drawAvatar(c, p, images, seatAvatarArt(me.seat), lpX + 19, lpY + lpH / 2, 13.5, me.nickname || selfName, th.playerSoft(me.seat), th.playerColor(me.seat));
      const isGov = v.governorId === me.id;
      body(c, 11, 700, p);
      let nameMax = lpW - 42 - (isGov ? 13 : 0);
      const nameTxt = ellipsize(c, me.nickname || selfName, nameMax);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(nameTxt, lpX + 37, lpY + 13.5);
      if (isGov) drawCrown(c, lpX + 37 + c.measureText(nameTxt).width + 8, lpY + 13.5, 10, p.accentD);
      body(c, 8, 500, p);
      c.fillStyle = p.muted;
      const sub = `${th.gameTitle} · ${th.t('top.round', { round: v.round })} · ${phaseName(v)}`;
      c.fillText(ellipsize(c, sub, lpW - 42), lpX + 37, lpY + 27);
      hit(api, 'sheet:me', lpX, lpY, lpW, lpH, () => {
        overlay = { kind: 'player', id: me.id };
        host.requestRender();
      });
    }
    // 中：主题吉祥物圆徽（紧凑模式下移到左胶囊与右侧 chips 之间并缩小）
    {
      const mx = compact ? 12 + lpW + 2 + mascotR : DESIGN_W / 2;
      const mr = mascotR;
      circle(c, mx, barCy + 2, mr, mixHex(p.lip, 55, p.surface));
      drawAvatar(c, p, images, th.mascotPath(), mx, barCy, mr, th.gameTitle, p.surface, p.accentD);
      circle(c, mx, barCy, mr, undefined, p.classic ? '#1D383A' : p.surface, compact ? 2 : p.classic ? 2 : 2.6);
    }
    // 右：金币 / 倒计时 / 菜单
    {
      const chipH = compact ? 26 : 28;
      const chipY = barCy - chipH / 2;
      const chipR = chipH / 2;
      // menu
      const menuR: Rect = { x: rightEdge - menuW, y: chipY, w: menuW, h: chipH };
      fillRRon(c, menuR.x, menuR.y + 2, menuR.w, menuR.h, chipR, mixHex(p.lip, 55, p.surface));
      fillRRon(c, menuR.x, menuR.y, menuR.w, menuR.h, chipR, p.barBg);
      strokeRRon(c, menuR.x + 0.75, menuR.y + 0.75, menuR.w - 1.5, menuR.h - 1.5, chipR - 0.75, p.barLine, 1.3);
      for (let k = 0; k < 3; k++) circle(c, menuR.x + menuW / 2 + (k - 1) * (compact ? 5.4 : 6), menuR.y + chipH / 2, compact ? 1.7 : 1.9, p.text);
      hit(api, 'sheet:menu', menuR.x, menuR.y, menuR.w, menuR.h, () => {
        overlay = { kind: 'menu' };
        host.requestRender();
      });
      if (chatUnread > 0) {
        circle(c, menuR.x + menuR.w - 3, menuR.y + 4, 7.5, p.danger, p.surface, 1.4);
        body(c, 7.6, 700, p);
        c.fillStyle = '#FFFFFF';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(chatUnread), menuR.x + menuR.w - 3, menuR.y + 4.4);
      }
      // timer
      const tw = timerW;
      const tx = menuR.x - rGap - tw;
      fillRRon(c, tx, chipY + 2, tw, chipH, chipR, mixHex(p.lip, 55, p.surface));
      fillRRon(c, tx, chipY, tw, chipH, chipR, p.barBg);
      strokeRRon(c, tx + 0.75, chipY + 0.75, tw - 1.5, chipH - 1.5, chipR - 0.75, p.barLine, 1.3);
      const secLeft = selfSecondsLeft();
      const urgent = myActiveUrgent();
      drawIconOn(c, 'clock', tx + (compact ? 11 : 13), chipY + chipH / 2, compact ? 11 : 12, urgent ? p.danger : p.muted);
      body(c, compact ? 9.6 : 10.2, 700, p);
      c.fillStyle = urgent ? p.dangerD : p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(formatClock(secLeft), tx + (compact ? 18 : 21), chipY + chipH / 2 + 0.4);
      // coin
      const cw0 = coinW;
      const cx0 = tx - rGap - cw0;
      fillRRon(c, cx0, chipY + 2, cw0, chipH, chipR, mixHex(p.lip, 55, p.surface));
      fillRRon(c, cx0, chipY, cw0, chipH, chipR, p.barBg);
      strokeRRon(c, cx0 + 0.75, chipY + 0.75, cw0 - 1.5, chipH - 1.5, chipR - 0.75, p.barLine, 1.3);
      drawCoin(c, cx0 + (compact ? 11 : 13), chipY + chipH / 2, compact ? 5.8 : 6.4);
      body(c, compact ? 10.4 : 11, 700, p);
      c.fillStyle = p.coinInk;
      c.textAlign = 'left';
      c.fillText(String(me.doubloons), cx0 + (compact ? 19 : 22), chipY + chipH / 2 + 0.4);
    }

    /* ---------- 四页签 ---------- */
    const tabsY = topY + 54;
    const tabH = 60;
    const tabGap = 6;
    const tabX = 12;
    const tabW = (DESIGN_W - 24 - tabGap * 3) / 4;
    for (let i = 0; i < TAB_IDS.length; i++) {
      const tid = TAB_IDS[i];
      const on = tab === tid;
      const tx = tabX + i * (tabW + tabGap);
      const ty = tabsY - (on ? 2 : 0);
      const tabArtImg = images[th.bgArtPath()] || null;
      if (on) {
        fillRRon(c, tx, ty + 3, tabW, tabH, 16, p.tabOnLip);
        drawTabArtFace(c, p, tabArtImg, tx, ty, tabW, tabH, 16, i);
        // 选中态：底图纹样上叠主题色渐变（正片叠底，保留深色/粉色对比；环境不支持时等同旧版纯色渐变）
        c.save();
        rrPathOn(c, tx, ty, tabW, tabH, 16);
        c.clip();
        c.globalCompositeOperation = 'multiply';
        const g = c.createLinearGradient(0, ty, 0, ty + tabH);
        g.addColorStop(0, p.tabOnTop);
        g.addColorStop(1, p.tabOnBot);
        c.fillStyle = g;
        c.fillRect(tx, ty, tabW, tabH);
        c.restore();
        strokeRRon(c, tx + 0.75, ty + 0.75, tabW - 1.5, tabH - 1.5, 15.25, p.classic ? '#B8924E' : 'rgba(255,255,255,0.9)', 1.4);
      } else {
        fillRRon(c, tx, ty + 2, tabW, tabH, 16, mixHex(p.lip, 55, p.surface));
        drawTabArtFace(c, p, tabArtImg, tx, ty, tabW, tabH, 16, i);
        strokeRRon(c, tx + 0.75, ty + 0.75, tabW - 1.5, tabH - 1.5, 15.25, p.tabOnLip === '#E46D86' ? '#FFE3D4' : p.cardLine, 1.4);
      }
      drawPic(c, images[th.tabArt(tid)], tx + (tabW - 32) / 2, ty + 6, 32, 32, 10, p.surface2);
      body(c, 10.6, 700, p);
      c.fillStyle = on ? p.tabOnText : p.tabText;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.t(`tab.${tid}`), tabW - 8), tx + tabW / 2, ty + 50);
      if (tid === defaultTabFor(v.phase) && !on && !autoPilot && !drawerOpen && my && v.hints.canAct) {
        circle(c, tx + tabW - 10, ty + 10, 4, '#FF6B7F', p.surface, 1.5);
      }
      hit(api, `tab:${tid}`, tx, ty, tabW, tabH, () => onTabTap(tid));
    }

    /* ---------- 布局：内容区 / 提示条 / 底栏 ---------- */
    const dockH = 54;
    const dockY = api.layout.usableBottom - dockH - 4;
    const trayH = 30;
    const trayY = dockY - 6 - trayH;
    const contentTop = tabsY + tabH + 6;
    const contentBottom = trayY - 4;
    const viewH = Math.max(60, contentBottom - contentTop);
    contentRect = { x: 0, y: contentTop, w: DESIGN_W, h: viewH };

    /* ---------- 内容区（按页签裁剪 + 滚动） ---------- */
    c.save();
    c.beginPath();
    c.rect(0, contentTop, DESIGN_W, viewH);
    c.clip();
    // 四个页签共用的主题底图（经典：羊皮纸航海壁纸 / 猫猫：奶油甜点壁纸），固定铺在内容区、不随列表滚动
    const tabBgImg = images[th.bgArtPath()] || null;
    if (tabBgImg) {
      drawPic(c, tabBgImg, -4, contentTop - 4, DESIGN_W + 8, viewH + 8, 0, undefined);
      // 轻纱罩：略压图案对比度，保证页签标题 / 分区小字可读；顶部再柔一段衔接页签栏，首个分区标题行更干净
      c.fillStyle = rgba(p.surface, p.classic ? 0.14 : 0.16);
      c.fillRect(0, contentTop, DESIGN_W, viewH);
      const bgEdge = c.createLinearGradient(0, contentTop, 0, contentTop + 54);
      bgEdge.addColorStop(0, rgba(p.bg1, 0.84));
      bgEdge.addColorStop(0.5, rgba(p.bg1, 0.46));
      bgEdge.addColorStop(1, rgba(p.bg1, 0));
      c.fillStyle = bgEdge;
      c.fillRect(0, contentTop, DESIGN_W, 54);
    }
    c.translate(0, -tabScroll[tab]);
    const innerX = 12;
    const innerW = 366;
    const y0 = contentTop + 4;
    let endY = y0;
    if (tab === 'players') endY = drawPlayersTab(c, api, p, v, me, innerX, innerW, y0);
    else if (tab === 'island') endY = drawIslandTab(c, api, p, v, me, innerX, innerW, y0);
    else if (tab === 'city') endY = drawCityTab(c, api, p, v, me, innerX, innerW, y0);
    else endY = drawGoodsTab(c, api, p, v, me, innerX, innerW, y0);
    tabScrollMax[tab] = Math.max(0, endY - contentBottom + 6);
    if (tabScroll[tab] > tabScrollMax[tab]) tabScroll[tab] = tabScrollMax[tab];
    if (tabScroll[tab] < 0) tabScroll[tab] = 0;
    c.restore();

    // 滚动条
    if (tabScrollMax[tab] > 0) {
      const trackH = viewH - 12;
      const thumbH = Math.max(26, trackH * (viewH / (viewH + tabScrollMax[tab])));
      const thumbY = contentTop + 6 + (trackH - thumbH) * (tabScroll[tab] / tabScrollMax[tab]);
      fillRRon(c, DESIGN_W - 6.5, contentTop + 6, 3, trackH, 1.5, rgba(p.muted, 0.16));
      fillRRon(c, DESIGN_W - 6.5, thumbY, 3, thumbH, 1.5, rgba(p.muted, 0.42));
    }

    // 弹幕
    drawDanmaku(c, api, p, contentTop, viewH);

    // 横幅（终局等）
    if (banner) {
      body(c, 11.6, 700, p);
      const bw = Math.min(340, c.measureText(banner.text).width + 34);
      const bx = DESIGN_W / 2 - bw / 2;
      const by = contentTop + 8;
      c.save();
      c.shadowColor = p.shadow;
      c.shadowBlur = 10;
      c.shadowOffsetY = 2;
      fillRRon(c, bx, by, bw, 32, 16, p.classic ? '#1D383A' : p.primary);
      c.restore();
      c.fillStyle = p.classic ? '#F7ECD2' : '#FFFFFF';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, banner.text, bw - 20), DESIGN_W / 2, by + 16.4);
    }

    // 托管浮动条
    if (autoPilot) {
      body(c, 10.6, 700, p);
      const txt = th.t('auto.banner');
      const bw = Math.min(300, c.measureText(txt).width + 30);
      const bx = DESIGN_W / 2 - bw / 2;
      const by = contentTop + 6;
      c.save();
      c.shadowColor = p.shadow;
      c.shadowBlur = 10;
      c.shadowOffsetY = 2;
      fillRRon(c, bx, by, bw, 30, 15, p.accent);
      c.restore();
      strokeRRon(c, bx + 0.75, by + 0.75, bw - 1.5, 28.5, 14.25, mixHex(p.accent, 40, p.surface), 1.3);
      c.fillStyle = p.accentD;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, txt, bw - 16), DESIGN_W / 2, by + 15.4);
      hit(api, 'auto:return', bx, by, bw, 30, () => resumeControl());
    }

    /* ---------- 抽屉 / 提示条与底栏 ---------- */
    if (drawerOpen) {
      drawDrawer(api, p, v, me, topY, dockY, trayY, trayH, dockH);
    } else {
      drawerRect = null;
      drawerDrag = null;
      drawActionBar(api, p, v, dockY, trayY, trayH, dockH);
    }

    drawNotice(c, p, topY, trayY);
    if (toast) drawToast(c, p, toast.msg, api.layout, dockY - 6);

    if (overlay) drawOverlay(api, p, v, me, vx, vy, vw, vh);
    if (pendingEnd) drawEndConfirm(api, p, v);

    c.restore();
  }

  function myActiveUrgent(): boolean {
    if (!myTurnActive) return false;
    return selfSecondsLeft() <= 15 && !autoPilot;
  }

  /* ====================================================================== *
   * 结算页
   * ====================================================================== */

  /** 结算页：顶部金色奖章（白环 + 渐变金 + 皇冠） */
  function drawResultMedallion(c: any, p: Pal, cx: number, cy: number, r: number): void {
    c.save();
    c.shadowColor = rgba(p.accentD, 0.45);
    c.shadowBlur = 16;
    c.shadowOffsetY = 4;
    circle(c, cx, cy, r + 3.4, '#FFFFFF');
    c.restore();
    circle(c, cx, cy, r + 3.4, undefined, p.classic ? rgba(p.accentD, 0.55) : rgba(p.primary, 0.3), 1.2);
    const g = c.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, mixHex(p.accent, 42, '#FFFFFF'));
    g.addColorStop(0.52, p.accent);
    g.addColorStop(1, mixHex(p.accentD, 62, p.accent));
    circle(c, cx, cy, r, g, mixHex(p.accentD, 58, p.accent), 1.6);
    circle(c, cx, cy, r - 5.5, undefined, rgba('#FFFFFF', 0.5), 1.1);
    drawStar(c, cx - r * 0.5, cy - r * 0.36, 3.4, rgba('#FFFFFF', 0.85));
    drawStar(c, cx + r * 0.5, cy - r * 0.2, 2.6, rgba('#FFFFFF', 0.72));
    drawCrown(c, cx, cy + 1, r * 0.98, p.coinInk);
  }

  /** 结算页：丝带标题（飘带尾 + 奶油底 + 虚线缝线 + 两侧小星） */
  function drawResultRibbon(c: any, p: Pal, cx: number, top: number, bandW: number, h: number, text: string): void {
    const x = cx - bandW / 2;
    const tailOut = 11;
    const tailTop = top + 4;
    const tailBot = top + h + 4;
    const tailCol = mixHex(p.primary, 78, p.primaryD);
    const foldCol = p.primaryD;
    const poly = (pts: number[][], fill: string): void => {
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
        else c.lineTo(pts[i][0], pts[i][1]);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    // 左飘带尾 + 折角
    poly([[x + 8, tailTop], [x - tailOut, tailTop], [x - tailOut + 7, tailTop + h / 2], [x - tailOut, tailBot], [x + 8, tailBot]], tailCol);
    poly([[x, top + h], [x + 8, tailBot], [x, tailBot]], foldCol);
    // 右飘带尾 + 折角
    poly([[x + bandW - 8, tailTop], [x + bandW + tailOut, tailTop], [x + bandW + tailOut - 7, tailTop + h / 2], [x + bandW + tailOut, tailBot], [x + bandW - 8, tailBot]], tailCol);
    poly([[x + bandW, top + h], [x + bandW - 8, tailBot], [x + bandW, tailBot]], foldCol);
    // 主体
    const g = c.createLinearGradient(0, top, 0, top + h);
    g.addColorStop(0, mixHex(p.accent, 8, p.surface));
    g.addColorStop(1, mixHex(p.accent, 22, p.surface2));
    fillRRon(c, x, top + 1.6, bandW, h, 9, rgba(p.accentD, 0.24));
    fillRRon(c, x, top, bandW, h, 9, g);
    strokeRRon(c, x + 0.8, top + 0.8, bandW - 1.6, h - 1.6, 8.2, mixHex(p.accentD, 58, p.line), 1.5);
    c.save();
    c.strokeStyle = rgba(p.accentD, 0.5);
    c.lineWidth = 1;
    c.setLineDash([4, 3.5]);
    rrPathOn(c, x + 4.8, top + 4.8, bandW - 9.6, h - 9.6, 5.5);
    c.stroke();
    c.restore();
    // 标题 + 两侧小星
    const starCol = mixHex(p.accent, 85, p.accentD);
    drawStar(c, x + 20, top + h / 2, 6.2, starCol);
    drawStar(c, x + bandW - 20, top + h / 2, 6.2, starCol);
    body(c, 21, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, text, bandW - 58), cx, top + h / 2 + 0.8);
  }

  /** 结算页：顶部彩纸屑（固定种子；避开副标题文字带） */
  function drawResultConfetti(c: any, p: Pal, top: number, areaH: number, skipY0: number, skipY1: number): void {
    const cols = p.classic
      ? ['#C9983A', '#B4553F', '#7D9450', '#3C6DA4', '#B06A33']
      : ['#F7A8BB', '#FFD27D', '#A8DCC0', '#9FC4F0', '#F6B3D0', '#F8C9A0'];
    let seed = 20261225;
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 26; i++) {
      const px = 8 + rnd() * (DESIGN_W - 16);
      const py = top + rnd() * areaH;
      const sz = 5 + rnd() * 6;
      const rot = rnd() * Math.PI;
      const col = cols[Math.floor(rnd() * cols.length)];
      const kind = Math.floor(rnd() * 3);
      if (py > skipY0 && py < skipY1 && px > 74 && px < 316) continue;
      c.save();
      c.translate(px, py);
      c.rotate(rot);
      if (kind === 0) fillRRon(c, -sz / 2, -sz / 4, sz, sz / 2, sz / 4, rgba(col, 0.75));
      else if (kind === 1) drawIconOn(c, p.classic ? 'star' : 'heart', 0, 0, sz * 1.45, rgba(col, 0.8));
      else drawIconOn(c, 'sparkle', 0, 0, sz * 1.35, rgba(col, 0.85));
      c.restore();
    }
  }

  function drawResult(api: GameSlotApi, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const p = pal();
    drawBg(c, p, vx, vy, vw, vh);
    drawLace(c, p, vx, api.layout.topbar.y - 2, vw);
    hit(api, 'res:block', vx, vy, vw, vh, noop);
    const v = session.view;
    const tb = api.layout.topbar;
    const rankings: RankingEntry[] = (session.rankings || (v && v.rankings) || []).slice().sort((a, b) => a.rank - b.rank);
    const total = v && v.players ? v.players.length : rankings.length;
    const myEntry: RankingEntry | null = rankings.find((r) => r.playerId === session.selfId) || rankings[0] || null;
    const isWin = !!myEntry && myEntry.rank === 1;

    const CX = 18;
    const CW = DESIGN_W - 36;

    /* ---------- 底部按钮位置（中间内容据此自适应） ---------- */
    const isOnlineGuest = !!onlineSession && !(onlineRoom && onlineRoom.isHost);
    const btnH = 48;
    const backH = 40;
    const againY = api.layout.usableBottom - 10 - btnH;
    const backY = againY - 8 - backH;

    /* ---------- 头部：彩纸 + 奖章 + 丝带标题 + 副标题 + 胶囊 ---------- */
    const y0 = tb.y + 2;
    const badgeR = 27;
    const badgeCy = y0 + badgeR;
    const ribTop = badgeCy + badgeR + 10;
    const ribH = 38;
    const rtitle = ellipsize(c, th.t('result.title'), CW - 96);
    body(c, 21, 700, p);
    const bandW = Math.max(186, Math.min(CW, Math.round(c.measureText(rtitle).width) + 84));
    const subCy = ribTop + ribH + 12;

    drawResultConfetti(c, p, tb.y, Math.max(200, backY - tb.y), ribTop + ribH - 2, subCy + 22);

    // 头部两侧轻装饰小星（右侧避开微信胶囊）
    drawStar(c, 44, y0 + 20, 7.2, mixHex(p.accent, 82, p.accentD));
    drawStar(c, 64, y0 + 42, 4.4, rgba(p.accent, 0.92));
    drawStar(c, Math.min(334, DESIGN_W - capRDesign() - 20), y0 + 46, 5.6, mixHex(p.accent, 82, p.accentD));

    drawResultMedallion(c, p, DESIGN_W / 2, badgeCy, badgeR);
    drawResultRibbon(c, p, DESIGN_W / 2, ribTop, bandW, ribH, rtitle);

    // 副标题
    body(c, 10.6, 600, p);
    c.fillStyle = p.muted;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('result.sub', { title: th.gameTitle, n: total, round: v ? v.round : 0 }), CW), DESIGN_W / 2, subCy);

    // 终局原因 / 夺冠 胶囊（居中并排；一行放不下时上下两行）
    const chipH = 24;
    const chips: Array<{ text: string; kind: 'reason' | 'win' }> = [];
    if (v && v.endReasons && v.endReasons.length) {
      chips.push({ text: v.endReasons.map((r) => th.t(`result.reason.${r}`)).join(' · '), kind: 'reason' });
    }
    if (isWin) chips.push({ text: th.t('result.win'), kind: 'win' });
    let headerBottom = subCy + 9;
    if (chips.length) {
      const chipTop = subCy + 17;
      const gapC = 7;
      const widths = chips.map((ch) => {
        body(c, 10, 700, p);
        return Math.min(CW, Math.round(c.measureText(ch.text).width) + (ch.kind === 'win' ? 44 : 32));
      });
      const rowW = widths.reduce((a, b) => a + b, 0) + gapC * (chips.length - 1);
      const oneRow = rowW <= CW;
      let rowX0 = DESIGN_W / 2 - rowW / 2;
      let lastTop = chipTop;
      for (let i = 0; i < chips.length; i++) {
        const ch = chips[i];
        const w0 = widths[i];
        const x0 = oneRow ? rowX0 : DESIGN_W / 2 - w0 / 2;
        const yc = oneRow ? chipTop : chipTop + i * (chipH + 6);
        lastTop = yc;
        if (ch.kind === 'win') {
          fillRRon(c, x0, yc + 2, w0, chipH, chipH / 2, p.primaryD);
          const g = c.createLinearGradient(0, yc, 0, yc + chipH);
          g.addColorStop(0, p.priTop);
          g.addColorStop(1, p.priBot);
          fillRRon(c, x0, yc, w0, chipH, chipH / 2, g);
          strokeRRon(c, x0 + 0.8, yc + 0.8, w0 - 1.6, chipH - 1.6, chipH / 2 - 0.8, rgba(p.priLine, 0.85), 1.2);
          body(c, 10, 700, p);
          const label = ellipsize(c, ch.text, w0 - 40);
          const lw = c.measureText(label).width;
          const sx = x0 + (w0 - (lw + 17)) / 2;
          drawCrown(c, sx + 6.5, yc + chipH / 2 + 0.3, 11, p.onPrimary);
          c.fillStyle = p.onPrimary;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(label, sx + 17, yc + chipH / 2 + 0.6);
        } else {
          fillRRon(c, x0, yc, w0, chipH, chipH / 2, p.hintBg);
          strokeRRon(c, x0 + 0.75, yc + 0.75, w0 - 1.5, chipH - 1.5, chipH / 2 - 0.75, mixHex(p.accentD, 36, p.surface), 1.2);
          body(c, 9.8, 700, p);
          const label = ellipsize(c, ch.text, w0 - 30);
          const lw = c.measureText(label).width;
          const sx = x0 + (w0 - (lw + 12)) / 2;
          circle(c, sx + 3, yc + chipH / 2, 3, p.accentD);
          c.fillStyle = p.accentD;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(label, sx + 12, yc + chipH / 2 + 0.5);
        }
        if (oneRow) rowX0 += w0 + gapC;
      }
      headerBottom = lastTop + chipH;
    }

    /* ---------- 我的得分明细面板：先量高度，再排排名行 ---------- */
    const meD = ((myEntry && myEntry.details) || {}) as Record<string, number>;
    const innerX = CX + 14;
    const innerW = CW - 28;
    const chipLineH = 24;
    const chipGapX = 5;
    const chipGapY = 6;
    type StatChip = { label: string; val: string; w: number };
    const chipLines: StatChip[][] = [];
    {
      const statDefs: Array<{ label: string; val: string }> = [
        { label: th.t('result.doubloons'), val: String(meD.doubloons ?? 0) },
        { label: th.t('result.goodsCount'), val: String(meD.goodsCount ?? 0) },
        { label: th.t('result.tiebreakShort'), val: String(meD.tiebreak ?? 0) },
        { label: th.t('result.islandFilled'), val: `${meD.islandFilled ?? 0}/12` },
        { label: th.t('result.buildings'), val: String(meD.buildings ?? 0) },
        { label: th.t('result.colonists'), val: String(meD.colonists ?? 0) },
        { label: th.t('result.citySpaces'), val: `${meD.citySpaces ?? 0}/12` },
      ];
      let line: StatChip[] = [];
      let used = 0;
      for (const sd of statDefs) {
        body(c, 9.3, 600, p);
        const lw = c.measureText(sd.label).width;
        body(c, 10.4, 700, p);
        const vw = c.measureText(sd.val).width;
        const w0 = Math.ceil(lw + vw + 22);
        if (line.length && used + chipGapX + w0 > innerW) {
          chipLines.push(line);
          line = [];
          used = 0;
        }
        line.push({ label: sd.label, val: sd.val, w: w0 });
        used += (line.length > 1 ? chipGapX : 0) + w0;
      }
      if (line.length) chipLines.push(line);
    }
    const hasPanel = !!myEntry;
    const panelH = hasPanel
      ? 13 + 22 + 8 + 54 + 11 + 1 + 11 + chipLines.length * chipLineH + Math.max(0, chipLines.length - 1) * chipGapY + 13
      : 0;

    const midTop = headerBottom + 6;
    const midBottom = backY - 10;
    const n = Math.max(1, rankings.length);
    const rowGap = 8;
    const panelGap = 12;
    let rowH = Math.floor((midBottom - midTop - (hasPanel ? panelH + panelGap : 0) - (n - 1) * rowGap) / n);
    rowH = Math.max(46, Math.min(74, rowH));
    const rowsH = n * rowH + (n - 1) * rowGap;
    const blockH = rowsH + (hasPanel ? panelGap + panelH : 0);
    const blockTop = midTop + Math.max(0, (midBottom - midTop - blockH) / 2);
    const startY = blockTop;
    const panelTop = blockTop + rowsH + panelGap;

    // 新结算页按屏自适应、不滚动
    resultMaxScroll = 0;
    resultScroll = 0;

    /* ---------- 排名行 ---------- */
    for (let i = 0; i < rankings.length; i++) {
      const entry = rankings[i];
      const pl = v && v.players ? v.players.find((x) => x.id === entry.playerId) : null;
      const isSelf = entry.playerId === session.selfId;
      const name = session.playerName(entry.playerId) || (pl ? pl.nickname : entry.playerId);
      const seat = pl ? pl.seat : i;
      const first = entry.rank === 1;
      const ry = startY + i * (rowH + rowGap);
      const cy = ry + rowH / 2;
      // 卡底（首名金框光晕 / 我：粉色高亮 / 其他：白卡）
      const fill = first ? mixHex(p.accent, 16, p.surface) : isSelf ? p.pickedBg : p.surface;
      const border = first ? mixHex(p.accentD, 58, p.accent) : isSelf ? p.primary : p.cardLine;
      const lip = first ? mixHex(p.accentD, 34, p.surface) : isSelf ? mixHex(p.primary, 44, p.surface) : mixHex(p.lip, 55, p.surface);
      fillRRon(c, CX, ry + 2.4, CW, rowH, 18, lip);
      c.save();
      if (first) {
        c.shadowColor = rgba(p.accent, 0.55);
        c.shadowBlur = 14;
        c.shadowOffsetY = 3;
      } else if (isSelf) {
        c.shadowColor = rgba(p.primary, 0.32);
        c.shadowBlur = 10;
        c.shadowOffsetY = 2;
      }
      fillRRon(c, CX, ry, CW, rowH, 18, fill);
      c.restore();
      strokeRRon(c, CX + 0.9, ry + 0.9, CW - 1.8, rowH - 1.8, 17.1, border, first ? 1.9 : 1.4);
      // 名次奖牌
      const rkX = CX + 25;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (first) {
        circle(c, rkX, cy, 14.8, '#FFFFFF', rgba(p.accentD, 0.35), 1);
        const g = c.createLinearGradient(0, cy - 13, 0, cy + 13);
        g.addColorStop(0, mixHex(p.accent, 30, '#FFFFFF'));
        g.addColorStop(1, mixHex(p.accentD, 35, p.accent));
        circle(c, rkX, cy, 12.4, g, mixHex(p.accentD, 45, p.accent), 1.2);
        body(c, 13.5, 700, p);
        c.fillStyle = p.coinInk;
        c.fillText('1', rkX, cy + 0.6);
      } else {
        circle(c, rkX, cy, 13, p.surface2, mixHex(p.line, 80, p.muted), 1.3);
        body(c, 12.5, 700, p);
        c.fillStyle = mixHex(p.text, 55, p.muted);
        c.fillText(String(entry.rank), rkX, cy + 0.5);
      }
      // 头像（柔色底托 + 白环）
      const avX = CX + 59;
      circle(c, avX, cy, 24, th.playerSoft(seat), mixHex(th.playerColor(seat), 35, p.surface), 1.2);
      drawAvatar(c, p, images, seatAvatarArt(seat), avX, cy, 20.5, name, th.playerSoft(seat), th.playerColor(seat));
      // 昵称 + 标签 + 名次说明
      const nx = CX + 91;
      const scoreTxt = String(entry.score);
      const unitTxt = th.scoreUnit;
      body(c, 23, 700, p);
      const scoreW = c.measureText(scoreTxt).width;
      body(c, 8.8, 600, p);
      const unitW = c.measureText(unitTxt).width;
      const rightX = CX + CW - 15;
      const nameMax = Math.max(60, rightX - nx - Math.max(scoreW, unitW) - 10);
      const tags: Array<{ t: string; me: boolean }> = [];
      if (isSelf) tags.push({ t: th.t('result.you'), me: true });
      if (v && v.governorId === entry.playerId) tags.push({ t: th.term('governor'), me: false });
      let tagsW = 0;
      for (const tg of tags) {
        body(c, 8.4, 700, p);
        tagsW += Math.min(84, c.measureText(tg.t).width) + 10 + 5;
      }
      body(c, 13.6, 700, p);
      const nm = ellipsize(c, name, Math.max(30, nameMax - tagsW));
      const nameY = cy - (rowH >= 66 ? 7.5 : 6.5);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.fillText(nm, nx, nameY);
      let tgx = nx + c.measureText(nm).width + 6;
      for (const tg of tags) {
        tgx += drawTagChip(c, p, tgx, nameY, tg.t, tg.me, 8.4, tg.me ? undefined : p.coinSoft, tg.me ? undefined : p.coinInk) + 5;
      }
      body(c, 9.2, 600, p);
      c.fillStyle = p.muted;
      c.textAlign = 'left';
      c.fillText(ellipsize(c, th.t('result.rankDetail', { rank: entry.rank, total }), nameMax), nx, nameY + 17);
      // 总分 + 单位
      body(c, 23, 700, p);
      c.fillStyle = first ? p.accentD : p.text;
      c.textAlign = 'right';
      c.fillText(scoreTxt, rightX, cy - (rowH >= 66 ? 6.5 : 5.5));
      body(c, 8.8, 600, p);
      c.fillStyle = p.muted;
      c.textAlign = 'right';
      c.fillText(unitTxt, rightX, cy + (rowH >= 66 ? 12.5 : 11.5));
    }

    /* ---------- 我的得分明细面板 ---------- */
    if (hasPanel && myEntry) {
      drawCard(c, p, CX, panelTop, CW, panelH, 20, { fill: p.surface, line: p.cardLine, lip: 2 });
      const titleCy = panelTop + 13 + 11;
      // 左：小徽 + 标题
      circle(c, innerX + 8.5, titleCy, 8.5, mixHex(p.accent, 30, p.surface), mixHex(p.accentD, 40, p.accent), 1);
      drawStar(c, innerX + 8.5, titleCy + 0.3, 4.6, p.accentD);
      body(c, 12.4, 700, p);
      c.fillStyle = p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.t('result.detailTitle'), innerW - 110), innerX + 22, titleCy + 0.4);
      // 右：总奶油星 / 总声望
      const totTxt = String(myEntry.score);
      body(c, 17.5, 700, p);
      const totW = c.measureText(totTxt).width;
      body(c, 9.4, 600, p);
      c.fillStyle = p.muted;
      c.textAlign = 'right';
      c.fillText(th.t('result.score'), innerX + innerW - totW - 5, titleCy + 1);
      body(c, 17.5, 700, p);
      c.fillStyle = p.accentD;
      c.textAlign = 'right';
      c.fillText(totTxt, innerX + innerW, titleCy + 0.4);
      // 三格主要得分
      const cellsTop = panelTop + 13 + 22 + 8;
      const cellH = 54;
      const cellGap = 8;
      const cellW = (innerW - cellGap * 2) / 3;
      const scoreCells = [
        { label: th.term('vp'), val: Number(meD.vp) || 0, dot: p.accentD },
        { label: th.t('result.buildingVp'), val: Number(meD.buildingVp) || 0, dot: p.primaryD },
        { label: th.t('result.largeBonus'), val: Number(meD.largeBonus) || 0, dot: p.cLarge },
      ];
      for (let i = 0; i < scoreCells.length; i++) {
        const sc = scoreCells[i];
        const x0 = innerX + i * (cellW + cellGap);
        fillRRon(c, x0, cellsTop, cellW, cellH, 14, mixHex(p.accent, 13, p.surface2));
        strokeRRon(c, x0 + 0.6, cellsTop + 0.6, cellW - 1.2, cellH - 1.2, 13.4, mixHex(p.accent, 34, p.surface), 1.1);
        circle(c, x0 + 15, cellsTop + 17, 4.2, sc.dot);
        body(c, 9.3, 600, p);
        c.fillStyle = p.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, sc.label, cellW - 28), x0 + 24, cellsTop + 17.4);
        body(c, 19, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.fillText(String(sc.val), x0 + 12, cellsTop + 37);
      }
      // 虚线分隔
      const divY = cellsTop + cellH + 11;
      c.save();
      c.strokeStyle = p.dash;
      c.lineWidth = 1;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(innerX, divY);
      c.lineTo(innerX + innerW, divY);
      c.stroke();
      c.restore();
      // 统计小胶囊（自动折行）
      let chipY = divY + 11;
      for (const ln of chipLines) {
        let chipX = innerX;
        for (const chip of ln) {
          fillRRon(c, chipX, chipY, chip.w, chipLineH, 12, p.surface2);
          strokeRRon(c, chipX + 0.5, chipY + 0.5, chip.w - 1, chipLineH - 1, 11.5, mixHex(p.line, 62, p.surface), 1);
          body(c, 9.3, 600, p);
          c.fillStyle = p.muted;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(chip.label, chipX + 10, chipY + chipLineH / 2 + 0.4);
          body(c, 10.4, 700, p);
          c.fillStyle = p.text;
          c.textAlign = 'right';
          c.fillText(chip.val, chipX + chip.w - 10, chipY + chipLineH / 2 + 0.5);
          chipX += chip.w + chipGapX;
        }
        chipY += chipLineH + chipGapY;
      }
    }

    /* ---------- 底部按钮：大号主按钮 + 返回大厅 ---------- */
    const againLabel = isOnlineGuest ? th.t('game.remote.againWait') : th.t('result.again');
    const r = btnH / 2;
    if (isOnlineGuest) {
      fillRRon(c, CX, againY, CW, btnH, r, mixHex(p.muted, 15, p.surface));
      strokeRRon(c, CX + 0.75, againY + 0.75, CW - 1.5, btnH - 1.5, r - 0.75, mixHex(p.muted, 26, p.surface), 1.2);
    } else {
      fillRRon(c, CX, againY + 3, CW, btnH, r, p.priLip);
      const g = c.createLinearGradient(0, againY, 0, againY + btnH);
      g.addColorStop(0, p.priTop);
      g.addColorStop(1, p.priBot);
      fillRRon(c, CX, againY, CW, btnH, r, g);
      strokeRRon(c, CX + 0.9, againY + 0.9, CW - 1.8, btnH - 1.8, r - 0.9, rgba(p.priLine, 0.9), 1.5);
    }
    {
      body(c, 15, 700, p);
      const lbl = ellipsize(c, againLabel, CW - 64);
      const tw = c.measureText(lbl).width;
      const iconS = 15.5;
      const contentW = isOnlineGuest ? tw : iconS + 7 + tw;
      const sx = CX + (CW - contentW) / 2;
      const midY = againY + btnH / 2;
      if (!isOnlineGuest) drawIconOn(c, 'refresh', sx + iconS / 2, midY + 0.4, iconS, p.onPrimary);
      c.fillStyle = isOnlineGuest ? p.muted : p.onPrimary;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(lbl, sx + (isOnlineGuest ? 0 : iconS + 7), midY + 0.7);
    }
    if (isOnlineGuest) {
      hit(api, 'res:again', CX, againY, CW, btnH, () => showToast(th.t('game.remote.againWait')));
    } else {
      hit(api, 'res:again', CX, againY, CW, btnH, () => playAgain());
    }
    drawBtn(c, p, CX, backY, CW, backH, th.t('result.back'), 'ghost', true, 13);
    hit(api, 'res:back', CX, backY, CW, backH, () => {
      if (onlineSession) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  /* ====================================================================== *
   * 弹幕（聊天飘屏，限制在内容区顶部）
   * ====================================================================== */

  function drawDanmaku(c: any, api: GameSlotApi, p: Pal, top: number, viewH: number): void {
    if (!danmaku.length) return;
    const now = Date.now();
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vw = vp.width / f.s;
    const laneH = 25;
    const laneCount = 5;
    const areaH = Math.min(viewH, laneCount * laneH + 4);
    c.save();
    c.beginPath();
    c.rect(vx, top, vw, Math.max(1, areaH));
    c.clip();
    for (const dm of danmaku) {
      const pr = (now - dm.t0) / dm.dur;
      if (pr < 0 || pr > 1) continue;
      body(c, 11, 700, p);
      const text = `${dm.name}：${dm.text}`;
      const tw = c.measureText(text).width;
      const pw = Math.min(vw - 24, tw + 24);
      const ph = 24;
      const x = vx + vw + 6 - pr * (vw + pw + 24);
      const lane = ((dm.lane % laneCount) + laneCount) % laneCount;
      const y = top + 2 + lane * laneH;
      const cy = y + ph / 2;
      c.save();
      c.shadowColor = rgba(p.text, 0.18);
      c.shadowBlur = 6;
      c.shadowOffsetY = 2;
      fillRRon(c, x, y, pw, ph, ph / 2, dm.self ? rgba(p.primaryD, 0.95) : rgba(p.surface, 0.96));
      c.restore();
      if (!dm.self) strokeRRon(c, x + 0.75, y + 0.75, pw - 1.5, ph - 1.5, ph / 2 - 0.75, mixHex(p.accent, 42, p.surface), 1.4);
      body(c, 11, 700, p);
      c.fillStyle = dm.self ? '#FFFFFF' : p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, text, pw - 20), x + 12, cy + 0.4);
    }
    c.restore();
  }

  /* ====================================================================== *
   * 弹层（底部抽屉）
   * ====================================================================== */

  function openIslandSheet(api: GameSlotApi, p: Pal, h: number, onClose: () => void): number {
    const c = api.ctx;
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    drawScrim(c, p, vx, vy, vw, vh);
    hit(api, 'ov:scrim', vx, vy, vw, vh, onClose);
    const top = Math.max(api.layout.topbar.y + 8, DESIGN_H - h);
    const ph = DESIGN_H - top;
    drawSheetPanel(c, p, 0, top, DESIGN_W, ph, { bgImg: images[gtheme.drawerBgPath()] || null });
    hit(api, 'ov:panel', 0, top, DESIGN_W, ph, noop);
    return top;
  }

  let measureCtx: any = null;
  function apiMeasureCtx(): any {
    if (!measureCtx) {
      try {
        measureCtx = host.getCtx();
      } catch (e) {
        measureCtx = null;
      }
    }
    return measureCtx;
  }

  function catColorOf(cat: string, p: Pal): string {
    if (cat === 'production') return p.cProd;
    if (cat === 'small_violet') return p.cSmall;
    return p.cLarge;
  }

  function drawOverlay(api: GameSlotApi, p: Pal, v: IslandPlayerView, me: IslandPlayerViewEntry, vx: number, vy: number, vw: number, vh: number): void {
    const ov = overlay;
    if (!ov) return;
    void me;
    switch (ov.kind) {
      case 'rules':
        drawRulesSheet(api, p);
        break;
      case 'log':
        drawLogSheet(api, p);
        break;
      case 'building':
        drawBuildingSheet(api, p, v, ov.id);
        break;
      case 'player':
        drawPlayerSheet(api, p, v, ov.id);
        break;
      case 'menu':
        drawMenuSheet(api, p);
        break;
      case 'exit':
        drawExitSheet(api, p, vx, vy, vw, vh);
        break;
      case 'chat':
        drawChatSheet(api, p);
        break;
      default:
        break;
    }
  }

  /* ---------- 规则手册（统一组件 · 可拖动滚动） ---------- */

  function drawRulesSheet(api: GameSlotApi, p: Pal): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      rulesDrag = null;
      overlay = null;
      host.requestRender();
    };
    const book = fullRulesFor('island', rulesModeOf(th.themeId));
    const h = 640;
    const top = openIslandSheet(api, p, h, close);
    drawSheetHeader(c, p, top, `${th.t('rules.btn')} · ${book.title}`, api, 'ov:close', close, '关闭');
    const btnY = api.layout.usableBottom - 10 - 42;
    const tabsY = top + 54;
    const tabsH = 30;
    const viewTop = tabsY + tabsH + 8;
    const viewBottom = btnY - 8;
    const viewH = Math.max(80, viewBottom - viewTop);
    rulesViewTop = viewTop;
    rulesViewBottom = viewBottom;
    const rc: RulesCtx = {
      c,
      w: DESIGN_W,
      k: 1,
      skin: {
        isCute: !p.classic,
        text: p.text,
        muted: p.muted,
        primary: p.primary,
        primaryDeep: p.primaryD,
        onPrimary: p.onPrimary,
        surface: p.surface,
        surfaceAlt: p.surface2,
        border: p.cardLine || p.line,
        accent: p.accent,
        success: p.success,
        danger: p.danger,
      },
      setFont: (size, weight) => body(c, size, weight, p),
      addHit: (id, x, y, w, hh, fn) => hit(api, id, x, y, w, hh, fn),
      pressedId: null,
    };
    const res = drawRulesBook(rc, {
      book,
      page: rulesPage,
      x: 20,
      w: DESIGN_W - 46,
      tabY: tabsY,
      tabH: tabsH,
      viewTop,
      viewH,
      scroll: rulesScroll,
      showTabs: true,
      showPageTitle: true,
      prefix: 'island-rb',
      onPage: (i) => {
        rulesPage = i;
        rulesScroll = 0;
        rulesDrag = null;
        host.requestRender();
      },
      scrollbar: true,
    });
    rulesMaxScroll = res.maxScroll;
    if (rulesScroll > rulesMaxScroll) rulesScroll = rulesMaxScroll;
    if (rulesScroll < 0) rulesScroll = 0;
    drawBtn(c, p, 20, btnY, DESIGN_W - 40, 42, th.t('rules.close'), 'primary', true, 13);
    hit(api, 'ov:rclose', 20, btnY, DESIGN_W - 40, 42, close);
  }

  /* ---------- 对局记录（可拖动滚动） ---------- */

  function logLinesOf(): { lines: Array<{ text: string; head: boolean }>; totalH: number } {
    if (logCache && logCache.version === session.stateVersion && logCache.themeId === gtheme.themeId) return { lines: logCache.lines, totalH: logCache.totalH };
    const c = apiMeasureCtx();
    const lines: Array<{ text: string; head: boolean }> = [];
    const maxW = DESIGN_W - 56;
    if (c) {
      body(c, 10.2, 500, pal());
      const evs = (session.events || []).slice(-90);
      for (const env of evs) {
        if (!env || !env.event) continue;
        const parts = gtheme.formatEvent(env as any, { playerName: (pid: string) => session.playerName(pid) || pid });
        const text = parts.map((x) => x.text).join('');
        if (!text) continue;
        const wrapped = wrapText(c, text, maxW);
        for (let i = 0; i < wrapped.length; i++) lines.push({ text: wrapped[i], head: i === 0 });
      }
    }
    const totalH = lines.length * 17;
    logCache = { version: session.stateVersion, themeId: gtheme.themeId, lines, totalH };
    return { lines, totalH };
  }

  function drawLogSheet(api: GameSlotApi, p: Pal): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      logDrag = null;
      overlay = null;
      host.requestRender();
    };
    const h = 540;
    const top = openIslandSheet(api, p, h, close);
    drawSheetHeader(c, p, top, th.t('rules.logTitle'), api, 'ov:close', close);
    const viewTop = top + 50;
    const viewBottom = api.layout.usableBottom - 12;
    const viewH = Math.max(60, viewBottom - viewTop);
    const { lines, totalH } = logLinesOf();
    logMaxScroll = Math.max(0, totalH - viewH + 10);
    if (logScroll < 0) logScroll = logMaxScroll;
    if (logScroll > logMaxScroll) logScroll = logMaxScroll;
    if (logScroll < 0) logScroll = 0;
    if (!lines.length) {
      body(c, 11, 500, p);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.log.empty'), DESIGN_W / 2, (viewTop + viewBottom) / 2);
      return;
    }
    c.save();
    c.beginPath();
    c.rect(10, viewTop, DESIGN_W - 20, viewH);
    c.clip();
    c.translate(0, -logScroll);
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const ly = viewTop + i * 17 + 9;
      if (ln.head) circle(c, 21, ly + 0.4, 2.4, p.accent);
      body(c, 10.2, ln.head ? 700 : 500, p);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = p.text;
      c.fillText(ln.text, 29, ly);
    }
    c.restore();
    if (logMaxScroll > 0) {
      const trackH = viewH - 8;
      const thumbH = Math.max(24, trackH * (viewH / (viewH + logMaxScroll)));
      const thumbY = viewTop + 4 + (trackH - thumbH) * (logScroll / logMaxScroll);
      fillRRon(c, DESIGN_W - 6, viewTop + 4, 3, trackH, 1.5, rgba(p.muted, 0.16));
      fillRRon(c, DESIGN_W - 6, thumbY, 3, thumbH, 1.5, rgba(p.muted, 0.42));
    }
  }

  /* ---------- 铺子详情 ---------- */

  function drawBuildingSheet(api: GameSlotApi, p: Pal, v: IslandPlayerView, id: BuildingId): void {
    const c = api.ctx;
    const th = gtheme;
    const def = BUILDINGS[id];
    if (!def) {
      overlay = null;
      return;
    }
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    body(c, 10.8, 500, p);
    const descLines = wrapText(c, th.buildingDesc(id), DESIGN_W - 60);
    const descH = Math.max(44, descLines.length * 17 + 22);
    const ownersPre = (v && v.players ? v.players : []).filter((pl) => pl.buildings.some((b) => b.id === id));
    const ownersH = ownersPre.length ? ownersPre.length * 26 : 22;
    const h = Math.max(360, Math.min(560, 300 + descH + ownersH));
    const top = openIslandSheet(api, p, h, close);
    drawSheetHeader(c, p, top, th.buildingLabel(id), api, 'ov:close', close);
    const color = catColorOf(def.cat, p);
    const soft = mixHex(color, 20, p.surface);
    const dark = mixHex(color, 62, '#2A1A0E');
    const buildable = v && v.hints && v.hints.builder ? v.hints.builder.buildable.find((b) => b.buildingId === id) : undefined;
    // 大图标
    drawCard(c, p, 20, top + 56, 92, 92, 18, { fill: p.surface2, line: mixHex(color, 36, p.surface), lip: 2 });
    const icon = images[th.buildingIcon(id)];
    if (icon) drawArtIcon(c, icon, 29, top + 65, 74, 16, p.surface2, p);
    else drawIconOn(c, 'layers', 66, top + 102, 34, dark);
    // 右列：分类 / 声望 / 圈数 / 造价
    const rx = 124;
    const rw = DESIGN_W - rx - 18;
    let ry = top + 70;
    drawTagChip(c, p, rx, ry, th.t(`bldcat.${def.cat}`), true, 9.2, soft, dark);
    ry += 24;
    drawStar(c, rx + 7, ry, 7, p.accent);
    body(c, 12, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`${def.vp} ${th.scoreUnit}`, rx + 18, ry + 0.4);
    if (def.cat !== 'production') {
      body(c, 8.4, 500, p);
      c.fillStyle = p.muted;
      c.fillText(ellipsize(c, th.t('game.unoccupied'), 110), rx + 76, ry + 0.6);
    }
    ry += 22;
    drawWorker(c, rx + 7, ry, 13, p.accentD);
    body(c, 10.4, 700, p);
    c.fillStyle = p.text;
    const capTxt = th.t('game.capacity', { n: def.cap });
    c.fillText(capTxt, rx + 18, ry + 0.4);
    const capW = c.measureText(capTxt).width;
    // 占格数：1 格（生产 / 小型公共）或 2 格（大型公共）
    const spTxt = `· ${th.t('game.spaces', { n: def.spaces })}`;
    c.fillStyle = def.spaces === 2 ? dark : p.muted;
    c.fillText(spTxt, rx + 18 + capW + 6, ry + 0.4);
    const spW = c.measureText(spTxt).width;
    body(c, 8.8, 500, p);
    c.fillStyle = p.muted;
    c.fillText(ellipsize(c, th.t(`bldcat.${def.cat}.short`), rw - 60), rx + 18 + capW + 6 + spW + 10, ry + 0.6);
    ry += 24;
    body(c, 9.2, 500, p);
    const costTxt = buildable
      ? th.t('game.costBreak', { base: buildable.baseCost, quarry: buildable.quarryDiscount, privilege: buildable.privilegeDiscount, cost: buildable.cost })
      : th.t('game.costBreak', { base: def.cost, quarry: 0, privilege: 0, cost: def.cost });
    c.fillStyle = p.muted;
    for (const ln of wrapText(c, costTxt, rw).slice(0, 2)) {
      c.fillText(ln, rx, ry + 6);
      ry += 15;
    }
    // 具体效果
    const descY = top + 172;
    body(c, 9.4, 700, p);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.effectTitle'), 22, descY - 10);
    fillRRon(c, 16, descY, DESIGN_W - 32, descH, 16, rgba(p.surface2, 0.86));
    strokeRRon(c, 16.7, descY + 0.7, DESIGN_W - 33.4, descH - 1.4, 15.3, p.cardLine, 1.2);
    body(c, 10.8, 500, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    let dy = descY + 13;
    for (const ln of descLines) {
      c.fillText(ln, 30, dy + 8);
      dy += 17;
    }
    // 拥有与库存
    let y2 = descY + descH + 20;
    body(c, 10.6, 700, p);
    c.fillStyle = p.accentD;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.owned'), 20, y2);
    const supplyLeft = v && v.buildingSupply ? Number(v.buildingSupply[id]) || 0 : 0;
    body(c, 9, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'right';
    c.fillText(ellipsize(c, supplyLeft > 0 ? `${th.term('stock')} ${supplyLeft}` : th.t('game.soldOut'), 150), DESIGN_W - 20, y2 + 0.4);
    c.textAlign = 'left';
    y2 += 16;
    const owners = (v && v.players ? v.players : []).filter((pl) => pl.buildings.some((b) => b.id === id));
    if (!owners.length) {
      body(c, 9.4, 500, p);
      c.fillStyle = p.muted;
      c.fillText(ellipsize(c, th.t('game.stockLegend'), DESIGN_W - 44), 20, y2 + 8);
      y2 += 20;
    } else {
      for (const ow of owners) {
        if (y2 > top + h - 78) break;
        drawAvatar(c, p, images, seatAvatarArt(ow.seat), 30, y2 + 11, 11, ow.nickname || '', th.playerSoft(ow.seat), th.playerColor(ow.seat));
        body(c, 11, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, ow.nickname || '', 200), 48, y2 + 11.4);
        if (ow.id === session.selfId) drawTagChip(c, p, DESIGN_W - 22 - 34, y2 + 11, th.t('result.you'), true, 8);
        const occ = ow.buildings.find((b) => b.id === id);
        if (occ) {
          body(c, 8.6, 500, p);
          c.fillStyle = p.muted;
          c.textAlign = 'right';
          c.fillText(th.t('game.capacity', { n: occ.colonists }), ow.id === session.selfId ? DESIGN_W - 64 : DESIGN_W - 22, y2 + 11.4);
          c.textAlign = 'left';
        }
        y2 += 26;
      }
    }
    // 底部按钮
    const btnY = api.layout.usableBottom - 10 - 42;
    drawBtn(c, p, 20, btnY, DESIGN_W - 40, 42, th.t('rules.close'), 'ghost', true, 13);
    hit(api, 'ov:bclose', 20, btnY, DESIGN_W - 40, 42, close);
  }

  /* ---------- 玩家档案 ---------- */

  /** 玩家档案（点「同桌玩家」任意一张卡打开）：完整展示该玩家的庄园与小镇，帮工放在哪块地 / 哪栋建筑一目了然 */
  function drawPlayerSheet(api: GameSlotApi, p: Pal, v: IslandPlayerView, id: string): void {
    const c = api.ctx;
    const th = gtheme;
    const pl = v && Array.isArray(v.players) ? v.players.find((x) => x.id === id) : null;
    if (!pl) {
      overlay = null;
      return;
    }
    const close = (): void => {
      overlay = null;
      playerDrag = null;
      host.requestRender();
    };
    if (playerSheetId !== id) {
      playerSheetId = id;
      playerScroll = 0;
      playerDrag = null;
    }
    const h = 566;
    const top = openIslandSheet(api, p, h, close);
    drawSheetHeader(c, p, top, th.t('sheet.player'), api, 'ov:close', close);
    // 头像 + 名字 + 标签
    drawAvatar(c, p, images, seatAvatarArt(pl.seat), 54, top + 88, 28, pl.nickname || '', th.playerSoft(pl.seat), th.playerColor(pl.seat));
    body(c, 14, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, pl.nickname || '', 210), 94, top + 74);
    let tgx = 94;
    const tags: Array<{ t: string; primary: boolean }> = [];
    if (pl.id === session.selfId) tags.push({ t: th.t('result.you'), primary: true });
    if (v.governorId === pl.id) tags.push({ t: th.term('governor'), primary: false });
    if (session.isBot(pl.id)) tags.push({ t: th.t('top.bot'), primary: false });
    else if (onlineSession && onlineIsOffline(pl.id)) tags.push({ t: th.t('game.remote.offlineTag'), primary: false });
    for (const tg of tags) tgx += drawTagChip(c, p, tgx, top + 97, tg.t, tg.primary, 8.2) + 4;
    // 数值条
    const statTxts: string[] = [
      `${th.term('vp')} ${pl.vp === null || pl.vp === undefined ? th.t('game.vp_hidden') : pl.vp}`,
      `${th.term('doubloon')} ${pl.doubloons}`,
      `${th.term('colonist')} ${pl.totalColonists}`,
      th.t('game.islandSpaces', { n: pl.islandFilled }),
      th.t('game.citySpaces', { n: pl.citySpacesUsed }),
    ];
    if (pl.sanJuan > 0) statTxts.push(`${th.term('sanJuan')} ${pl.sanJuan}`);
    let sx = 18;
    let sy = top + 126;
    for (const st of statTxts) {
      body(c, 9.2, 700, p);
      const sw = Math.min(176, c.measureText(st).width) + 18;
      if (sx + sw > DESIGN_W - 16) {
        sx = 18;
        sy += 25;
      }
      fillRRon(c, sx, sy, sw, 21, 10.5, rgba(p.surface2, 0.94));
      strokeRRon(c, sx + 0.6, sy + 0.6, sw - 1.2, 19.8, 10, p.cardLine, 1.1);
      c.fillStyle = p.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, st, sw - 12), sx + sw / 2, sy + 11);
      sx += sw + 6;
    }

    const btnY = api.layout.usableBottom - 10 - 42;
    const viewTop = sy + 32;
    const viewBottom = btnY - 6;
    const viewH = Math.max(60, viewBottom - viewTop);

    c.save();
    c.beginPath();
    c.rect(10, viewTop, DESIGN_W - 20, viewH);
    c.clip();
    c.translate(0, -playerScroll);

    const PADX = 18;
    const gridGap = 5;
    const cellW = (DESIGN_W - PADX * 2 - gridGap * 3) / 4;
    let cy = viewTop;
    // 可视范围（内容坐标系）：屏幕外的格子 / 建筑 / 甜品跳过绘制
    const visTop = viewTop + playerScroll - 24;
    const visBot = viewTop + viewH + playerScroll + 24;

    const sectionLabel = (label: string, right: string): void => {
      body(c, 10.6, 700, p);
      c.fillStyle = p.accentD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, PADX, cy + 8);
      body(c, 8.8, 700, p);
      c.fillStyle = p.muted;
      c.textAlign = 'right';
      c.fillText(right, DESIGN_W - PADX, cy + 8.3);
      cy += 20;
    };

    /* ---------- 岛屿（12 格，帮工在岗的格子右上角有帮工徽章） ---------- */
    {
      const staffedIsland = PLANTATION_IDS.reduce((a, t) => a + (pl.staffed?.plantations?.[t] || 0), 0) + (pl.staffed?.quarries || 0);
      sectionLabel(th.term('island'), `${th.term('colonist')} ${staffedIsland}/${pl.islandFilled}`);
      const cells: Array<{ tile: IslandTileId; staffed: boolean } | null> = [];
      for (const t of PLANTATION_IDS) {
        const n = (pl.island && pl.island.plantations && pl.island.plantations[t]) || 0;
        const st = (pl.staffed && pl.staffed.plantations && pl.staffed.plantations[t]) || 0;
        for (let i = 0; i < n; i++) cells.push({ tile: t, staffed: i < st });
      }
      const qn = (pl.island && pl.island.quarries) || 0;
      const qs = (pl.staffed && pl.staffed.quarries) || 0;
      for (let i = 0; i < qn; i++) cells.push({ tile: 'quarry', staffed: i < qs });
      while (cells.length < 12) cells.push(null);
      const cellH = 48;
      for (let i = 0; i < 12; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const cx = PADX + col * (cellW + gridGap);
        const iy = cy + row * (cellH + gridGap);
        if (iy + cellH < visTop || iy > visBot) continue;
        const cell = cells[i];
        if (!cell) {
          c.save();
          c.setLineDash([4, 3]);
          strokeRRon(c, cx + 0.75, iy + 0.75, cellW - 1.5, cellH - 1.5, 10.25, p.dash, 1.2);
          c.restore();
          continue;
        }
        drawCard(c, p, cx, iy, cellW, cellH, 10, { fill: p.cellBg, lip: 1.2 });
        const img = images[th.tileIcon(cell.tile)];
        drawArtIcon(c, img, cx + (cellW - 26) / 2, iy + 4, 26, 7, th.tileSoft(cell.tile), p);
        body(c, 7.8, 700, p);
        c.fillStyle = cell.staffed ? p.text : p.muted;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.tileShort(cell.tile), cellW - 6), cx + cellW / 2, iy + cellH - 8.5);
        if (cell.staffed) {
          const bx = cx + cellW - 8;
          const by = iy + 8;
          circle(c, bx, by, 8.2, p.primary, p.surface, 1.3);
          drawWorker(c, bx, by + 0.3, 9, p.onPrimary);
        }
      }
      cy += 3 * cellH + 2 * gridGap + 10;
    }

    /* ---------- 小镇（4 列网格，占 2 格大建筑跨两列；每栋显示 帮工 n/容量） ---------- */
    {
      const bStaffed = pl.buildings.reduce((a, b) => a + (b.colonists || 0), 0);
      const bCap = pl.buildings.reduce((a, b) => a + (BUILDINGS[b.id] ? BUILDINGS[b.id].cap : 0), 0);
      sectionLabel(th.term('city'), `${th.term('colonist')} ${bStaffed}/${bCap}`);
      const cellH = 46;
      let col = 0;
      let row = 0;
      const put = (span: number): { col: number; row: number } => {
        if (col + span > 4) {
          col = 0;
          row += 1;
        }
        const at = { col, row };
        col += span;
        if (col >= 4) {
          col = 0;
          row += 1;
        }
        return at;
      };
      let rowsUsed = 0;
      for (const b of pl.buildings) {
        const def = BUILDINGS[b.id];
        if (!def) continue;
        const span = def.spaces === 2 ? 2 : 1;
        const at = put(span);
        rowsUsed = Math.max(rowsUsed, at.row + 1);
        const bx = PADX + at.col * (cellW + gridGap);
        const by = cy + at.row * (cellH + gridGap);
        if (by + cellH < visTop || by > visBot) continue;
        const bw = span * cellW + (span - 1) * gridGap;
        const bcol = catColorOf(def.cat, p);
        drawCard(c, p, bx, by, bw, cellH, 10, {
          fill: span === 2 ? p.pickedBg : p.surface,
          line: mixHex(bcol, 34, p.surface),
          lip: 1.4,
        });
        const img = images[th.buildingIcon(b.id)];
        drawArtIcon(c, img, bx + 5, by + 6, 22, 6.5, p.surface2, p);
        body(c, 8.2, 700, p);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, th.buildingShort(b.id), bw - 34), bx + 31, by + 17.3);
        // 帮工角标：帮工图标 + 已上岗/容量
        const occ = b.colonists || 0;
        const cap = def.cap;
        const wtxt = `${occ}/${cap}`;
        body(c, 8.2, 700, p);
        const wTxtW = c.measureText(wtxt).width;
        drawWorker(c, bx + 14, by + cellH - 11, 10, occ > 0 ? p.primary : p.muted);
        c.fillStyle = occ > 0 ? p.primaryD : p.muted;
        c.textAlign = 'left';
        c.fillText(wtxt, bx + 21, by + cellH - 10.6);
        void wTxtW;
      }
      if (!pl.buildings.length) {
        body(c, 9.2, 500, p);
        c.fillStyle = p.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(th.t('log.none'), PADX, cy + 10);
        cy += 26;
      } else {
        cy += Math.max(1, rowsUsed) * (cellH + gridGap) + 6;
      }
    }

    /* ---------- 甜品 ---------- */
    {
      sectionLabel(th.term('goods'), '');
      let gxp = PADX;
      let anyG = false;
      for (const g of GOOD_IDS) {
        const n = pl.goods ? pl.goods[g] || 0 : 0;
        if (n <= 0) continue;
        const txt = `${th.goodShort(g)} ×${n}`;
        body(c, 9, 700, p);
        const cw = Math.min(104, c.measureText(txt).width) + 38;
        if (gxp + cw > DESIGN_W - PADX) {
          gxp = PADX;
          cy += 26;
        }
        if (!(cy + 22 < visTop || cy > visBot)) {
          fillRRon(c, gxp, cy, cw, 22, 11, th.goodSoft(g));
          strokeRRon(c, gxp + 0.6, cy + 0.6, cw - 1.2, 21, 10.4, mixHex(th.goodColor(g), 40, p.surface), 1.1);
          const gic = images[th.goodIcon(g)];
          if (gic) drawArtIcon(c, gic, gxp + 2, cy + 2, 18, 5, th.goodSoft(g), p);
          c.fillStyle = p.text;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(ellipsize(c, txt, cw - 28), gxp + 25, cy + 11.4);
        }
        gxp += cw + 5;
        anyG = true;
      }
      if (!anyG) {
        body(c, 9.2, 500, p);
        c.fillStyle = p.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(th.t('log.none'), PADX, cy + 10);
        cy += 24;
      } else {
        cy += 26;
      }
    }

    playerMaxScroll = Math.max(0, cy - viewTop + 6 - viewH);
    if (playerScroll > playerMaxScroll) playerScroll = playerMaxScroll;
    if (playerScroll < 0) playerScroll = 0;
    c.restore();

    if (playerMaxScroll > 0) {
      const trackH = viewH - 10;
      const thumbH = Math.max(24, trackH * (viewH / (viewH + playerMaxScroll)));
      const thumbY = viewTop + 5 + (trackH - thumbH) * (playerScroll / playerMaxScroll);
      fillRRon(c, DESIGN_W - 7, viewTop + 5, 3, trackH, 1.5, rgba(p.muted, 0.16));
      fillRRon(c, DESIGN_W - 7, thumbY, 3, thumbH, 1.5, rgba(p.muted, 0.42));
    }

    // 底部按钮
    drawBtn(c, p, 20, btnY, DESIGN_W - 40, 42, th.t('rules.close'), 'ghost', true, 13);
    hit(api, 'ov:pclose', 20, btnY, DESIGN_W - 40, 42, close);
  }

  /* ---------- 菜单抽屉 ---------- */

  function drawMenuSheet(api: GameSlotApi, p: Pal): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    const rows: Array<{ icon: string; label: string; danger?: boolean; fn: () => void }> = [
      {
        icon: 'chat',
        label: th.t('game.chat.entry'),
        fn: () => {
          openChatSheet();
        },
      },
      {
        icon: 'layers',
        label: th.t('rules.btn'),
        fn: () => {
          overlay = { kind: 'rules' };
          rulesScroll = 0;
          host.requestRender();
        },
      },
      {
        icon: 'edit',
        label: th.t('rules.logTitle'),
        fn: () => {
          overlay = { kind: 'log' };
          logScroll = -1;
          host.requestRender();
        },
      },
    ];
    if (!onlineSession) {
      rows.push({
        icon: 'clock',
        label: th.t(autoPilot ? 'game.auto.off' : 'game.auto.on'),
        fn: () => {
          overlay = null;
          if (autoPilot) resumeControl();
          else enterAutoPilot(true);
        },
      });
    }
    rows.push({
      icon: 'close',
      label: th.t('game.exit.leave'),
      danger: true,
      fn: () => {
        overlay = { kind: 'exit' };
        host.requestRender();
      },
    });
    const rowH = 46;
    const h = 24 + rows.length * (rowH + 6) + 14;
    const top = openIslandSheet(api, p, h, close);
    let y = top + 18;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      fillRRon(c, 18, y, DESIGN_W - 36, rowH, 14, r.danger ? mixHex(p.danger, 12, p.surface) : rgba(p.surface2, 0.92));
      strokeRRon(c, 18.7, y + 0.7, DESIGN_W - 37.4, rowH - 1.4, 13.3, r.danger ? mixHex(p.danger, 34, p.surface) : mixHex(p.muted, 18, p.surface2), 1.3);
      drawIconOn(c, r.icon, 42, y + rowH / 2, 16, r.danger ? p.dangerD : p.text);
      body(c, 12.6, 700, p);
      c.fillStyle = r.danger ? p.dangerD : p.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(r.label, 62, y + rowH / 2 + 0.4);
      drawIconOn(c, 'chevronRight', DESIGN_W - 38, y + rowH / 2, 13, mixHex(p.muted, 60, p.surface));
      hit(api, `menu:${i}`, 18, y, DESIGN_W - 36, rowH, r.fn);
      y += rowH + 6;
    }
  }

  /* ---------- 离开确认 ---------- */

  function drawExitSheet(api: GameSlotApi, p: Pal, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    drawScrim(c, p, vx, vy, vw, vh);
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    hit(api, 'exit:scrim', vx, vy, vw, vh, close);
    const solo = !onlineSession;
    const w = 322;
    body(c, 11.4, 500, p);
    const bodyText = th.t(solo ? 'game.exit.bodySolo' : 'game.exit.body');
    const bodyLines = wrapText(c, bodyText, w - 44);
    const h = 46 + bodyLines.length * 17 + 14 + (solo ? 38 + 8 : 0) + 38 + 16;
    const dx = (DESIGN_W - w) / 2;
    const dy = Math.max(api.layout.topbar.y + 20, (DESIGN_H - h) / 2 - 12);
    drawCard(c, p, dx, dy, w, h, 22, { lip: 2 });
    hit(api, 'exit:panel', dx, dy, w, h, noop);
    body(c, 14, 700, p);
    c.fillStyle = p.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.exit.title'), dx + w / 2, dy + 28);
    body(c, 11.4, 500, p);
    c.fillStyle = p.muted;
    let ty2 = dy + 46;
    for (const line of bodyLines) {
      c.fillText(line, dx + w / 2, ty2 + 8);
      ty2 += 17;
    }
    const bw2 = (w - 32 - 10) / 2;
    const rowY = dy + h - 16 - 38;
    if (solo) {
      drawBtn(c, p, dx + 16, rowY - 46, w - 32, 38, th.t('game.exit.auto'), 'soft', true, 12);
      hit(api, 'exit:auto', dx + 16, rowY - 46, w - 32, 38, () => {
        overlay = null;
        enterAutoPilot(true);
        host.exitToLobby();
      });
    }
    drawBtn(c, p, dx + 16, rowY, bw2, 38, th.t('game.exit.stay'), 'ghost', true, 12);
    hit(api, 'exit:stay', dx + 16, rowY, bw2, 38, close);
    drawBtn(c, p, dx + 16 + bw2 + 10, rowY, bw2, 38, th.t('game.exit.leave'), 'primary', true, 12);
    hit(api, 'exit:go', dx + 16 + bw2 + 10, rowY, bw2, 38, () => {
      overlay = null;
      if (onlineSession) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  /* ---------- 局内聊天抽屉 ---------- */

  function drawChatSheet(api: GameSlotApi, p: Pal): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      closeChatInput();
      overlay = null;
      host.requestRender();
    };
    const h = 340;
    const top = openIslandSheet(api, p, h, close);
    drawSheetHeader(c, p, top, th.t('game.chat.title'), api, 'ov:close', close);
    const now = Date.now();
    const coolLeft = Math.max(0, Math.ceil((chatCooldownUntil - now) / 1000));
    body(c, 8.4, 500, p);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.chat.hint'), DESIGN_W - (coolLeft > 0 ? 140 : 36)), 18, top + 46);
    if (coolLeft > 0) {
      body(c, 8.4, 700, p);
      c.fillStyle = p.accentD;
      c.textAlign = 'right';
      c.fillText(th.t('game.chat.cool', { n: coolLeft }), DESIGN_W - 18, top + 46);
    }

    // 输入行（靠下，避让 Home 条）
    const inputY = api.layout.usableBottom - 10 - 34;
    const rowH = 34;
    body(c, 11.5, 700, p);
    const sendTxt = th.t('game.chat.send');
    const sendW = Math.max(56, c.measureText(sendTxt).width + 24);
    const sendX = DESIGN_W - 14 - sendW;
    const inputX = 14;
    const inputW = sendX - 8 - inputX;
    const hasDraft = chatDraft.trim().length > 0;
    fillRRon(c, inputX, inputY, inputW, rowH, 17, chatKbOpen ? mixHex(p.primary, 10, p.surface) : rgba(p.surface2, 0.96));
    strokeRRon(
      c,
      inputX + 0.75,
      inputY + 0.75,
      inputW - 1.5,
      rowH - 1.5,
      16.25,
      chatKbOpen ? mixHex(p.primary, 56, p.surface) : mixHex(p.muted, 22, p.surface),
      1.5,
    );
    body(c, 11.4, 500, p);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = hasDraft ? p.text : p.muted;
    c.fillText(ellipsize(c, hasDraft ? chatDraft : th.t('game.chat.placeholder'), inputW - 24), inputX + 12, inputY + rowH / 2 + 0.4);
    hit(api, 'chat:input', inputX, inputY, inputW, rowH, () => openChatInput());
    drawBtn(c, p, sendX, inputY, sendW, rowH, sendTxt, 'primary', hasDraft && coolLeft <= 0, 11.5);
    hit(api, 'chat:send', sendX, inputY, sendW, rowH, () => {
      if (!chatDraft.trim()) return;
      sendChat();
      host.requestRender();
    });

    // 快捷语一行（6 枚）
    const quickY = inputY - 6 - 26;
    const qn = 6;
    const qGap = 4;
    const qw = (DESIGN_W - 28 - qGap * (qn - 1)) / qn;
    const quickEnabled = coolLeft <= 0;
    for (let i = 0; i < qn; i++) {
      const qtxt = th.t(`game.chat.quick${i + 1}`);
      const qx = 14 + i * (qw + qGap);
      fillRRon(c, qx, quickY, qw, 26, 13, quickEnabled ? mixHex(p.accent, 22, p.surface) : rgba(p.surface2, 0.6));
      strokeRRon(
        c,
        qx + 0.6,
        quickY + 0.6,
        qw - 1.2,
        26 - 1.2,
        12.4,
        quickEnabled ? mixHex(p.accent, 46, p.surface) : mixHex(p.muted, 16, p.surface),
        1.1,
      );
      body(c, 8.2, 500, p);
      c.fillStyle = quickEnabled ? p.accentD : p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, qtxt, qw - 6), qx + qw / 2, quickY + 13.4);
      hit(api, `chat:quick:${i + 1}`, qx, quickY, qw, 26, () => {
        if (!sendChat(qtxt)) return;
        host.requestRender();
      });
    }

    // 消息列表
    const listX = 14;
    const listW = DESIGN_W - 28;
    const listTop = top + 58;
    const listBottom = quickY - 6;
    body(c, 11, 500, p);
    if (!chatLog.length) {
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.empty'), DESIGN_W / 2, (listTop + listBottom) / 2);
      return;
    }
    const rowH2 = 30;
    const maxRows = Math.max(1, Math.floor((listBottom - listTop) / rowH2));
    const shown = chatLog.slice(Math.max(0, chatLog.length - maxRows));
    const startY = listTop + Math.max(0, (maxRows - shown.length) * rowH2);
    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const ry = startY + i * rowH2 + rowH2 / 2;
      if (m.self) {
        body(c, 9.2, 500, p);
        c.fillStyle = p.muted;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, selfName, 140), listX + listW - 2, ry - 11);
        body(c, 10, 700, p);
        const textW = Math.min(listW - 84, c.measureText(m.text).width + 22);
        const bx = listX + listW - textW;
        fillRRon(c, bx, ry - 7, textW, 21, 10.5, mixHex(p.primary, 20, p.surface));
        c.fillStyle = p.text;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.text, textW - 16), bx + textW / 2, ry + 3.8);
      } else {
        const pl = session.view && Array.isArray(session.view.players) ? session.view.players.find((x) => x.id === m.pid) : null;
        const seat = pl ? pl.seat : 0;
        drawAvatar(c, p, images, seatAvatarArt(seat), listX + 11, ry + 1, 10, m.name, th.playerSoft(seat), th.playerColor(seat));
        body(c, 9.2, 500, p);
        c.fillStyle = p.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.name, 120), listX + 26, ry - 11);
        body(c, 10, 700, p);
        const bw = Math.min(listW - 84, c.measureText(m.text).width + 22);
        fillRRon(c, listX + 26, ry - 7, bw, 21, 10.5, rgba(p.surface2, 0.98));
        strokeRRon(c, listX + 26.6, ry - 6.4, bw - 1.2, 19.8, 9.9, mixHex(p.accent, 40, p.surface), 1.1);
        c.fillStyle = p.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.text, bw - 16), listX + 37, ry + 3.8);
      }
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
    // 房间修订号（服务端每次写库 +1）：丢弃更旧的响应，避免在途的轮询结果把刚改好的配置盖回去
    if (typeof room.roomRev === 'number' && typeof onlineRoom?.roomRev === 'number' && room.roomRev < onlineRoom.roomRev) return;
    // 事件增量与本地历史按 seq 合并（服务端只回 sinceSeq 之后的新事件）
    const nowOk = Date.now();
    const prevOkAt = onlineLastOkAt;
    const prevSeq = lastEventSeq;
    const inGame = mode === 'game' && !!onlineSession;
    room = mergeIncomingRoom(onlineRoom, room);
    onlineRoom = room;
    onlineLastOkAt = nowOk;
    if (room.status === 'ended') avatarPickerOpen = false;
    onlineIngestChat(room);
    if (onlineSession) onlineSession.applyRoom(room);
    // 掉线/超时被服务端托管：回包中出现「自己的行动事件」但本人并未提交 → 明确提示一次
    if (inGame && onlineSession) {
      const selfId = onlineSession.selfId;
      let autoMine = false;
      for (const env of (room.events || [])) {
        if (!env || typeof env.seq !== 'number' || env.seq <= prevSeq) continue;
        const ev: any = env.event;
        if (ev && ev.actorId === selfId && nowOk > onlineSelfMoveUntil) {
          autoMine = true;
          break;
        }
      }
      if (autoMine) {
        const gap = prevOkAt ? nowOk - prevOkAt : 0;
        // 与房间「每回合时间」同阈值：回包间隔超过本回合时长 → 掉线托管；否则是回合倒计时到点超时托管
        const cfgSec = Number(room.config && room.config.turnTimeoutSeconds);
        const autoGapMs = (cfgSec > 0 ? cfgSec : 120) * 1000;
        showToast(gtheme.t(gap > autoGapMs ? 'game.remote.autoOffline' : 'game.remote.autoTimeout'), 3200);
      }
    }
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
        resetAllUi();
        resetChat();
        roomScroll = 0;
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
    onlineLeaveOpen = false;
    onlineLastOkAt = Date.now();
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
    // 自己正在提交动作时先不轮询：避免同一客户端两个请求互相争抢房间文档（乐观锁冲突 → 变慢 / 误报网络错误）
    if (onlineSession.busy) return;
    onlineSyncing = true;
    const sinceSeq = onlineRoom && typeof onlineRoom.seq === 'number' ? onlineRoom.seq : 0;
    Promise.resolve(onlineCall('sync', { code: onlineCode, sig: roomSig(onlineRoom), sinceSeq }, 7000))
      .then((res) => {
        onlineSyncing = false;
        if (disposed) return;
        if (res && res.ok && res.room) {
          onlineNetWarned = false;
          onlineSyncFails = 0;
          onlineApplyRoom(res.room);
          return;
        }
        if (res && res.ok && res.unchanged) {
          // 界面没有任何变化：服务端只回了极小的 unchanged 包，不解析大包也不重绘
          onlineNetWarned = false;
          onlineSyncFails = 0;
          onlineLastOkAt = Date.now();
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
        onlineSyncFails += 1;
        if (onlineSyncFails >= 2 && !onlineNetWarned) {
          onlineNetWarned = true;
          showToast(gtheme.t(mode === 'game' ? 'game.remote.netLostAuto' : 'game.remote.err.network'));
        }
      })
      .catch(() => {
        onlineSyncing = false;
        if (disposed) return;
        onlineSyncFails += 1;
        if (onlineSyncFails >= 2 && !onlineNetWarned) {
          onlineNetWarned = true;
          showToast(gtheme.t(mode === 'game' ? 'game.remote.netLostAuto' : 'game.remote.err.network'));
        }
      });
  }

  function armOnlinePoll(): void {
    if (onlinePollTimer || disposed) return;
    const delay = DEBUG ? 550 : 2500;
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
    avatarPickerOpen = false;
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

  function onlineAction(action: string, payload: Record<string, any>, retried = false): void {
    if (!onlineCall || !onlineCode || onlineBusy) return;
    onlineBusy = true;
    Promise.resolve(onlineCall(action, { code: onlineCode, ...payload }, 8000))
      .then((res) => {
        onlineBusy = false;
        if (disposed) return;
        if (res && res.ok && res.room) {
          onlineNetWarned = false;
          onlineApplyRoom(res.room);
          flushOnlineConfig();
          return;
        }
        // 并发写冲突 BUSY：服务端确认未落库，自动重试一次（其它错误/超时结果未知，不盲目重试避免重复操作）
        if (res && res.error === 'BUSY' && !retried) {
          onlineAction(action, payload, true);
          return;
        }
        const err = res && res.error ? String(res.error) : 'NETWORK';
        showToast(onlineErrText(err));
        if (res && res.room) onlineApplyRoom(res.room);
        flushOnlineConfig();
      })
      .catch(() => {
        onlineBusy = false;
        if (!disposed) showToast(gtheme.t('game.remote.err.network'));
        flushOnlineConfig();
      });
  }

  /** 房间配置（每回合时间 / AI 难度）更新：连续点击时把补丁合并排队，上一请求结束后立刻发出最新一次 */
  function updateOnlineConfig(patch: Record<string, any>): void {
    onlineConfigQueue = { ...(onlineConfigQueue || {}), ...patch };
    flushOnlineConfig();
  }

  function flushOnlineConfig(): void {
    if (!onlineConfigQueue || onlineBusy || !onlineCall || !onlineCode) return;
    const patch = onlineConfigQueue;
    onlineConfigQueue = null;
    onlineAction('updateRoomConfig', { config: patch });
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
   * 壳模型 / 调试快照
   * ====================================================================== */

  function buildModel(): GameShellModel {
    // island 所有界面都在 renderScreen 里自绘整屏背景（drawBg / 房间场景），主包无需再铺一张会被完全盖住的背景图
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
      pollMs: DEBUG ? 550 : 2500,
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
        turnTimeoutSeconds: roomTimeout,
        difficulty: roomDifficulty,
        difficultyOptions: DIFF_OPTIONS.slice(),
        canStart: roomBots.length >= 1,
        scrollMax: roomScrollMax,
        scroll: roomScroll,
      },
      ended: session.ended,
      stateVersion: session.stateVersion,
      myTurn: hasView ? session.isSelfTurn() : false,
      ui: {
        overlay,
        tab,
        tabScroll: { ...tabScroll },
        tabScrollMax: { ...tabScrollMax },
        sel: { ...sel, load: sel.load ? { ...sel.load } : null },
        drawerOpen,
        roleDetail,
        drawerTitle: drawerOpen && hasView ? drawerTitleOf(session.view.phase) : null,
        drawerScroll,
        drawerMaxScroll,
        confirmKey,
        lockedSeq,
        pendingEnd: pendingEnd ? { action: pendingEnd.action, risks: pendingEnd.risks } : null,
        alloc: alloc ? { plantations: { ...alloc.plantations }, quarries: alloc.quarries, buildings: { ...alloc.buildings } } : null,
        keepKinds: keepKinds.slice(),
        windroseGood,
        banner: banner ? banner.text : null,
        notice: notice ? { kind: notice.kind, text: notice.text, sub: notice.sub || null } : null,
        noticeQueue: noticeQueue.length,
        toast: toast ? toast.msg : null,
        resultScroll,
        resultMaxScroll,
        logScroll,
        logMaxScroll,
        rulesScroll,
        rulesMaxScroll,
      },
      chat: {
        open: chatOpenNow(),
        kbOpen: chatKbOpen,
        draft: chatDraft,
        unread: chatUnread,
        cooldownMs: Math.max(0, chatCooldownUntil - Date.now()),
        messages: chatLog.map((m) => ({ id: m.id, pid: m.pid, name: m.name, text: m.text, self: m.self })),
        danmaku: danmaku.map((d) => ({ id: d.id, name: d.name, text: d.text, self: d.self, lane: d.lane })),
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
    base.currentRole = v.currentRole;
    base.governorId = v.governorId;
    base.isBotTurn = session.isBotTurn();
    base.activeId = v.activePlayerId;
    base.current = session.currentPlayer();
    base.config = { ...session.config };
    base.players = session.players.map((p) => ({ ...p }));
    base.me = me
      ? {
          id: me.id,
          doubloons: me.doubloons,
          vp: me.vp,
          island: me.island,
          buildings: me.buildings,
          goods: me.goods,
          totalColonists: me.totalColonists,
          citySpacesUsed: me.citySpacesUsed,
          islandFilled: me.islandFilled,
        }
      : null;
    base.actions = (session.validActions() || []).length;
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
      gtheme = new IslandTheme(themeId);
      gtheme.images = images;
      logCache = null;
      drawerMeasure = null;
      panelCache.length = 0;
      if (mode === 'room') roomBots = roomBotPool().slice(0, Math.max(1, roomBots.length));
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
      clearNoticeTimer();
    },
  };

  gtheme.images = images;
  readyPromise = ensureImages();
  if (DEBUG) {
    (bghScope as any).__bghIslandDebug = {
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
    onlineSession = new OnlineIslandSession({
      code: onlineCode,
      selfName,
      botNames: roomBotPool(),
      room: onlineRoom,
      call: onlineCall,
      onUpdate: () => {
        if (disposed) return;
        onlineLastOkAt = Date.now();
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
