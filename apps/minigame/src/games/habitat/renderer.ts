/**
 * S10 · habitat（喵喵林间 / 自然和弦，对应官方 Harmonies 规则）单机 + 联机对局渲染器（分包内，整屏自绘）
 *
 *   room        ：开局准备页（人数 2-4、花园地图 A/B 面、每回合时间、邀请、开始）
 *   online-room ：联机房间页（房号/席位/版图面与时间配置/开始或准备/离开确认）
 *   game        ：顶栏（头像·昵称·绒球·布袋余量·聊天·菜单）→ 阶段条（轮次·阶段·暂存区地形片·倒计时）
 *                 → 对手条 → 明卡行（5 张）→ 花园蜂窝（A 面 23 格 / B 面 25 格，可缩放拖动）
 *                 → 待客栏（≤4 张）→ 采集区（5 篮 × 3 枚）→ 行动条（图鉴 / 主按钮 / 记录）
 *                 → 抽屉（动物卡详情 / 局内聊天 / 图鉴 / 菜单 / 规则 / 记录 / 对手 / 离开）→ 弹幕 → Toast → 结算页
 *
 * 对局状态由 session.ts（本地 habitat-core，官方规则）或 online.ts（云函数权威）推进，渲染器不关心差异。
 * 所有玩家可见文案来自当前主题词表（HABITAT_THEME_DATA）；设计坐标 390×844。
 */
import {
  ANIMAL_CARDS,
  BOARD_CELLS,
  BOARD_CELL_IDS,
  CARD_BY_ID,
  CELL_SIZE,
  HAND_LIMIT,
  PLAYER_COUNT_RULES,
  TERR_IDS,
  TOKENS_PER_TURN,
  ZONE_IDS,
  habitatCoreInternals,
  habitatCorePlugin,
  type AnimalCardDef,
  type BoardSide,
  type CellSummary,
  type HabitatAction,
  type HabitatConfig,
  type HabitatPlayerState,
  type HabitatPlayerView,
  type HabitatPlayerViewData,
  type RankingEntry,
} from '@boardgame/habitat-core';
import { drawIconOn } from '../../platform/icons.ts';
import { drawCoverOn, fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from '../../platform/style.ts';
import { rkBigBtn, rkCells, rkChips, rkConfetti, rkDash, rkFit, rkFoot, rkGhostBtn, rkMedallion, rkOf, rkPanel, rkPanelHeader, rkRankRow, rkRibbon, rkStar, rkStatDraw, rkStatW, rkWrapStats, type RkCell, type RkChip, type RkStat } from '../../platform/result-kit.ts';
import type { ThemeRuntime } from '../../theme/index.ts';
import { mergeIncomingRoom, roomSig } from '../../online/room-sync.ts';
import { drawOnlineRoomScene, type RoomCfgRow } from '../../online/room-scene.ts';
import type {
  GameLaunchContext,
  GameMountHost,
  GameRendererInstance,
  GameShellLayout,
  GameShellModel,
  GameSlotApi,
} from '../../platform/game-shell.ts';
import { HabitatTheme, defaultBotNamesFor, type RawLogPart } from './theme.ts';
import { createHabitatSession, type HabitatSessionLike } from './session.ts';
import { OnlineHabitatSession, ROOM_ERROR_KEYS, isEngineErrorCode } from './online.ts';
import {
  CL,
  DESIGN_H,
  DESIGN_W,
  FONT,
  FONT_CLASSIC,
  accentDark,
  setBodyFont,
  accentSoft,
  body,
  circle,
  clipRR,
  dangerDark,
  dangerSoft,
  drawContain,
  drawPawMark,
  drawPattern,
  drawTerrainChip,
  drawTerrainHex,
  ellipsize,
  fillHex,
  formatClock,
  goldColor,
  hardRR,
  hexPath,
  patternCellsOf,
  successDark,
  successSoft,
  tok,
  wrapText,
  type DrawEnv,
  type Tok,
} from './draw.ts';

const CHAT_MAX = 30;
const CHAT_LOG_MAX = 40;
const CHAT_DANMAKU_LIFE = 5200;
const CHAT_COOLDOWN_MS = 5000;

const ZOOM_MIN = 1;
const ZOOM_MAX = 1.9;
const ZOOM_STEP = 0.3;

const STAGED_ORANGE = '#F59E0B';

const bghScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
const DEBUG = !!(bghScope && bghScope.__BGH_TEST__);

type Overlay =
  | { kind: 'card'; cardId: string; from: 'market' | 'hand' }
  | { kind: 'chat' }
  | { kind: 'atlas' }
  | { kind: 'menu' }
  | { kind: 'rules' }
  | { kind: 'log' }
  | { kind: 'exit' }
  | { kind: 'opp'; playerId: string }
  | null;
type Rect = { x: number; y: number; w: number; h: number };
type DebugHit = { id: string; x: number; y: number; w: number; h: number };
type TapZone = { id: string; x: number; y: number; w: number; h: number; fn: () => void };

const PAW_COLOR: Record<string, string> = {
  terr_grey: 'cream',
  terr_blue: 'blue',
  terr_brown: 'purple',
  terr_green: 'green',
  terr_yellow: 'yellow',
  terr_red: 'pink',
};

/* ========================================================================== *
 * 视图 → 规则内核桥接（按需还原最小引擎形状；只依赖 top/height，足以做叠放与栖息地判定）
 * ========================================================================== */

function stackFromSummary(cs: CellSummary | undefined): string[] {
  if (!cs || !cs.top || cs.height <= 0) return [];
  return Array.from({ length: cs.height }, () => cs.top as string);
}

function toEnginePlayer(pv: HabitatPlayerView): HabitatPlayerState {
  const board: HabitatPlayerState['board'] = {};
  for (const cid of Object.keys(pv.board || {})) {
    const cs = pv.board[cid];
    board[cid] = { stack: stackFromSummary(cs), cube: !!(cs && cs.cube) };
  }
  return {
    id: pv.id,
    nickname: pv.nickname,
    seat: pv.seat,
    board,
    pending: (pv.pending || []).slice(),
    staged: (pv.staged || []).map((s) => ({ ...s })),
    hand: (pv.hand || []).map((h) => ({ ...h })),
    completed: (pv.completed || []).slice(),
    cardTaken: false,
    cubesPlaced: pv.cubesPlaced,
  };
}

function scoreOf(pv: HabitatPlayerView, side: BoardSide | undefined) {
  return habitatCoreInternals.scorePlayer(toEnginePlayer(pv), side || 'river');
}

function habitatHomeOf(pv: HabitatPlayerView, card: AnimalCardDef, side: BoardSide | undefined): string | null {
  return habitatCoreInternals.matchHabitat(toEnginePlayer(pv), card, side || 'river');
}

/* ========================================================================== *
 * 渲染器工厂
 * ========================================================================== */

export function createHabitatRenderer(host: GameMountHost): GameRendererInstance {
  const images: Record<string, any> = {};
  let gtheme = new HabitatTheme(host.getThemeId());
  gtheme.images = images;
  let loadToken = 0;
  let readyPromise: Promise<void> = Promise.resolve();
  let disposed = false;

  const profile = host.getProfile();
  const selfName = (profile.nickname || '').trim() || gtheme.t('game.you');
  const selfAvatarId = /^[a-z]+$/.test(profile.avatar || '') ? profile.avatar : '';
  /** room = 单机准备页；game = 对局中；online-room = 云房间等候页 */
  let mode: 'room' | 'game' | 'online-room' = 'room';

  const drawEnv = (k: Tok): DrawEnv => ({ k, th: gtheme, images });

  const roomBotPool = (): string[] => defaultBotNamesFor(gtheme);
  const META_OPTS = (((habitatCorePlugin as any).meta || {}).configOptions || {}) as {
    turnTimeoutSeconds?: number[];
    boardSide?: string[];
    difficulty?: string[];
  };
  const TIMEOUT_OPTIONS: number[] = Array.isArray(META_OPTS.turnTimeoutSeconds) && META_OPTS.turnTimeoutSeconds.length
    ? META_OPTS.turnTimeoutSeconds.slice()
    : [60, 120, 180, 300];
  const DIFF_OPTIONS: string[] = Array.isArray(META_OPTS.difficulty) && META_OPTS.difficulty.length ? META_OPTS.difficulty.slice() : ['easy', 'normal', 'hard'];
  const SIDE_OPTIONS: BoardSide[] = ['river', 'island'];

  let roomBots: string[] = roomBotPool().slice(0, 1);
  let roomTimeout = 120;
  let roomDifficulty = 'normal';
  let roomSide: BoardSide = 'river';
  let roomScroll = 0;
  let roomScrollMax = 0;
  let roomDragStart: { y: number; scroll: number } | null = null;

  let session: HabitatSessionLike = createHabitatSession({
    selfName,
    botNames: roomBots.slice(),
    playerCount: roomBots.length + 1,
    config: { boardSide: 'river', turnTimeoutSeconds: 120 },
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
  let onlineSession: OnlineHabitatSession | null = null;
  let onlinePollTimer: any = 0;
  let onlineSyncing = false;
  let onlineBusy = false;
  let onlineLeaveOpen = false;
  /** S12 围坐房间页：房间设置抽屉是否展开 */
  let roomCfgOpen = false;
  let onlineNetWarned = false;
  /** 连续 sync 失败次数：偶发一次超时先不打扰玩家，连续失败才提示（避免「网络开小差」刷屏） */
  let onlineSyncFails = 0;
  let onlineExpireSyncAt = 0;
  let onlineChatSeen = -1;

  /* ---------- 交互状态 ---------- */
  let overlay: Overlay = null;
  let selIdx = 0;
  let banner: { text: string; until: number } | null = null;
  let bannerTimer: any = 0;
  let lastEventSeq = -1;
  let lastVersion = -1;
  let toast: { msg: string; until: number } | null = null;
  /** 刚进入结算页时清掉局内残留 toast（结算页自身的 toast 不受影响） */
  let lastEnded = false;
  let toastTimer: any = 0;
  let aiTimer: any = 0;
  let aiRetries = 0;
  let lastFrame: { s: number; ox: number; oy: number } = { s: 1, ox: 0, oy: 0 };
  let debugHits: DebugHit[] = [];
  let tapZones: TapZone[] = [];
  let logScroll = 0;
  let logMaxScroll = 0;
  let logDrag: { y: number; scroll: number } | null = null;
  let logCache: { version: number; themeId: string; lines: string[]; totalH: number } | null = null;
  let rulesScroll = 0;
  let rulesMaxScroll = 0;
  let rulesDrag: { y: number; scroll: number } | null = null;

  /* ---------- 花园缩放 / 平移 ---------- */
  let zoom = 1;
  let pan = { x: 0, y: 0 };
  let gardenDrag: { sx: number; sy: number; panX: number; panY: number; moved: boolean } | null = null;
  let gardenRect: Rect | null = null;
  let boardTap: { ids: string[]; centers: Record<string, { x: number; y: number }>; r: number } | null = null;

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
  const AUTO_BLOCK_PREFIXES = ['ov:', 'act:', 'cell:', 'zoom:', 'room:', 'online:', 'sheet:'];

  const chatOpenNow = (): boolean => overlay?.kind === 'chat';

  /* ---------- 图片加载 ---------- */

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
    banner = { text, until: Date.now() + 3200 };
    clearBannerTimer();
    bannerTimer = setTimeout(() => {
      bannerTimer = 0;
      banner = null;
      if (!disposed) host.requestRender();
    }, 3200);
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

  function enterAutoPilot(byUser = false): void {
    if (autoPilot || onlineSession || mode !== 'game' || session.ended) return;
    autoPilot = true;
    myTurnActive = false;
    closeChatInput();
    overlay = null;
    logDrag = null;
    rulesDrag = null;
    gardenDrag = null;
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
    armClock();
    kickAi();
    host.requestRender();
  }

  /* ---------- 开局准备页 ---------- */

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
    host.requestRender();
  }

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
        const r = host.shareInvite({ title, query: `game=habitat_core&theme=${gtheme.themeId}` });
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
    session = createHabitatSession({
      selfName,
      botNames: roomBots.slice(),
      playerCount: roomBots.length + 1,
      config: { boardSide: roomSide, turnTimeoutSeconds: roomTimeout as HabitatConfig['turnTimeoutSeconds'], difficulty: roomDifficulty as HabitatConfig['difficulty'] },
    });
    mode = 'game';
    lastVersion = -1;
    lastEventSeq = 0;
    zoom = 1;
    pan = { x: 0, y: 0 };
    resetAllUi();
    resetChat();
    syncView();
    host.requestRender();
    kickAi();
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
    danmaku.push({ id: chatSeq, name, text: clean, self, t0: Date.now(), lane: danmakuLane, dur: CHAT_DANMAKU_LIFE + clean.length * 90 });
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
      if (session.seq % 13 !== 0) return;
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

  function checkBanner(): void {
    const evs = session.events || [];
    let maxSeq = lastEventSeq;
    let hit: string | null = null;
    let toastMsg: string | null = null;
    for (const env of evs) {
      if (!env || typeof env.seq !== 'number' || env.seq <= lastEventSeq) continue;
      if (env.seq > maxSeq) maxSeq = env.seq;
      const e: any = env.event;
      if (!e || !e.type) continue;
      if (e.type === 'ENDGAME_TRIGGERED') hit = gtheme.t(`reason.${e.reason}`);
      else if (e.type === 'GAME_OVER') hit = gtheme.t('game.rules.title', { title: gtheme.gameTitle });
      else if (e.type === 'CARD_COMPLETED' && e.actorId === session.selfId) hit = gtheme.t('game.cubeDone');
      else if (e.type === 'CUBE_PLACED' && e.actorId === session.selfId) toastMsg = gtheme.t('game.cubeOk');
    }
    lastEventSeq = maxSeq;
    if (hit) setBanner(hit);
    if (toastMsg) showToast(toastMsg);
  }

  function syncView(): void {
    ensureTurnClock();
    if (session.stateVersion === lastVersion) return;
    lastVersion = session.stateVersion;
    checkBanner();
    logCache = null;
    logDrag = null;
    const v = session.view;
    if (!v || !Array.isArray(v.players)) return;
    const me = v.players.find((p) => p.id === session.selfId);
    const pend = me ? me.pending.length : 0;
    if (selIdx >= pend) selIdx = Math.max(0, pend - 1);
    if (me && pend === 0) selIdx = 0;
    // 明卡已被领走 → 关掉该卡的详情抽屉
    if (overlay && overlay.kind === 'card' && overlay.from === 'market' && v.market.indexOf(overlay.cardId) < 0) {
      overlay = null;
    }
    // 已完成的手牌（从待客栏移出）→ 关掉详情抽屉
    if (overlay && overlay.kind === 'card' && overlay.from === 'hand' && me) {
      const cid = overlay.cardId;
      if (!me.hand.some((h) => h.cardId === cid)) overlay = null;
    }
  }

  function resetAllUi(): void {
    overlay = null;
    selIdx = 0;
    lastEnded = false;
    zoom = 1;
    pan = { x: 0, y: 0 };
    gardenDrag = null;
    logScroll = 0;
    logMaxScroll = 0;
    logDrag = null;
    rulesScroll = 0;
    rulesMaxScroll = 0;
    rulesDrag = null;
    roomScroll = 0;
    autoPilot = false;
    myTurnActive = false;
    turnDeadline = 0;
    lastClockSec = -1;
    clearToastTimer();
    toast = null;
    clearBannerTimer();
    banner = null;
  }

  const aiDelay = (): number => (DEBUG ? 40 : 380);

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
      if (aiRetries <= 3) aiTimer = setTimeout(aiTick, Math.max(120, aiDelay()));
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

  function act(action: HabitatAction): boolean {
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

  /** 当前手牌中可立刻放置的卡（无暂放时） */
  function cubeTargetsOf(v: HabitatPlayerViewData, me: HabitatPlayerView): Array<{ cardId: string; cell: string }> {
    if (!v.yourTurn || v.phase === 'GAME_OVER') return [];
    if (me.staged && me.staged.length) return [];
    const out: Array<{ cardId: string; cell: string }> = [];
    for (const hc of me.hand) {
      if (hc.cubesLeft <= 0) continue;
      const def = CARD_BY_ID[hc.cardId];
      if (!def) continue;
      const cell = habitatHomeOf(me, def, v.boardSide);
      if (cell) out.push({ cardId: hc.cardId, cell });
    }
    return out;
  }

  function canTakeCardNow(v: HabitatPlayerViewData, me: HabitatPlayerView, cardId: string): boolean {
    if (!v.yourTurn || v.phase === 'GAME_OVER') return false;
    if (v.market.indexOf(cardId) < 0) return false;
    if (me.hand.length >= HAND_LIMIT) return false;
    const def = CARD_BY_ID[cardId];
    if (!def) return false;
    if (v.cubePool < def.cubes) return false;
    // 依赖合法动作：单机看 session.validActions，联机看房间下发 actions
    const acts = session.validActions();
    return acts.some((d) => d.action && (d.action as any).type === 'TAKE_CARD' && (d.action as any).cardId === cardId);
  }

  function takeReasonText(v: HabitatPlayerViewData, me: HabitatPlayerView, cardId: string): string {
    if (!v.yourTurn || v.phase === 'GAME_OVER') return gtheme.errText('NOT_YOUR_TURN');
    if (v.market.indexOf(cardId) < 0) return gtheme.errText('CARD_NOT_ON_MARKET');
    if (me.hand.length >= HAND_LIMIT) return gtheme.errText('HAND_FULL');
    const def = CARD_BY_ID[cardId];
    if (def && v.cubePool < def.cubes) return gtheme.errText('NO_CUBE');
    return gtheme.errText('ALREADY_TOOK_CARD');
  }

  function cubeReasonText(v: HabitatPlayerViewData, me: HabitatPlayerView, cardId: string): string {
    if (!v.yourTurn || v.phase === 'GAME_OVER') return gtheme.errText('NOT_YOUR_TURN');
    if (me.staged && me.staged.length) return gtheme.t('game.waitConfirm');
    const def = CARD_BY_ID[cardId];
    if (def && habitatHomeOf(me, def, v.boardSide)) return '';
    return gtheme.errText('NO_HABITAT');
  }

  /* ---------- 指针 ---------- */

  function toDesign(lx: number, ly: number): { x: number; y: number } {
    const f = lastFrame;
    return { x: lx / f.s - f.ox / f.s, y: ly / f.s - f.oy / f.s };
  }

  function inRect(p: { x: number; y: number }, r: Rect | null): boolean {
    return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  let touchState: { sx: number; sy: number; moved: boolean } | null = null;

  function clampPan(): void {
    if (!gardenRect) return;
    const lim = Math.max(0, (gardenRect.w * (zoom - 1)) / 2 + 10);
    const limY = Math.max(0, (gardenRect.h * (zoom - 1)) / 2 + 10);
    pan.x = Math.max(-lim, Math.min(lim, pan.x));
    pan.y = Math.max(-limY, Math.min(limY, pan.y));
  }

  function onPointerDown(lx: number, ly: number): void {
    const p = toDesign(lx, ly);
    touchState = { sx: p.x, sy: p.y, moved: false };
    if (overlay?.kind === 'log') {
      logDrag = { y: p.y, scroll: logScroll };
      return;
    }
    if (overlay?.kind === 'rules') {
      rulesDrag = { y: p.y, scroll: rulesScroll };
      return;
    }
    if (mode === 'game' && !overlay && zoom > 1 && inRect(p, gardenRect)) {
      gardenDrag = { sx: p.x, sy: p.y, panX: pan.x, panY: pan.y, moved: false };
      return;
    }
    if (mode === 'room' || mode === 'online-room') {
      roomDragStart = { y: p.y, scroll: roomScroll };
    }
  }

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
    if (rulesDrag && overlay?.kind === 'rules') {
      rulesScroll = Math.max(0, Math.min(rulesMaxScroll, rulesDrag.scroll + (p.y - rulesDrag.y) * 1.2));
      host.requestRender();
      return;
    }
    if (gardenDrag && touchState && touchState.moved) {
      gardenDrag.moved = true;
      pan.x = gardenDrag.panX + (p.x - gardenDrag.sx);
      pan.y = gardenDrag.panY + (p.y - gardenDrag.sy);
      clampPan();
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
    gardenDrag = null;
    roomDragStart = null;
    touchState = null;
    if (!ts || moved) return;
    if (typeof lx !== 'number' || typeof ly !== 'number') return;
    if (mode !== 'game' || overlay) return;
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

  /** 按下的瞬间即触发（顶栏 / 按钮 / 弹层），后登记的优先级更高 */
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

  /** 可拖动区域里的轻点：抬起时若未拖动才触发 */
  function zone(id: string, x: number, y: number, w: number, h: number, fn: () => void): void {
    tapZones.push({ id, x, y, w, h, fn });
    if (DEBUG) debugHits.push({ id, x, y, w, h });
  }

  /* ====================================================================== *
   * 通用绘制
   * ====================================================================== */

  /** 经典主题（自然和弦）· 羊皮纸渐变底（#fcf6e6 → #f7edd6） */
  function classicPaperFill(c: any, x: number, y: number, w: number, h: number, topR: number, botR: number, c0 = '#fcf6e6', c1 = '#f7edd6'): void {
    c.save();
    rrPathOn(c, x, y, w, h, topR, botR);
    c.clip();
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.restore();
  }

  /** 经典主题 · 羊皮纸卡/面板：墨线外框 + 内双线（#fbf3df / rgba(176,106,51,.42)）+ 轻微下唇阴影 */
  function classicCard(c: any, x: number, y: number, w: number, h: number, r: number, opts?: { fill0?: string; fill1?: string; border?: string; inner?: string; shadow?: boolean; lw?: number }): void {
    const bd = opts?.border || CL.ink;
    if (opts?.shadow) {
      c.save();
      c.shadowColor = 'rgba(60,40,20,.24)';
      c.shadowBlur = 8;
      c.shadowOffsetY = 3;
      fillRRon(c, x, y, w, h, r, opts?.fill0 || CL.paper);
      c.restore();
    }
    if (opts?.fill0 || opts?.fill1) classicPaperFill(c, x, y, w, h, r, r, opts?.fill0 || '#fcf5e4', opts?.fill1 || '#f2e4c6');
    else fillRRon(c, x, y, w, h, r, CL.paper);
    strokeRRon(c, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5), bd, opts?.lw || 1.2);
    const inset = 1.9;
    if (w > inset * 2 + 2 && h > inset * 2 + 2) {
      strokeRRon(c, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(0, r - inset), opts?.inner || 'rgba(176,106,51,.42)', 0.9);
    }
    // 底部硬边（0 1.5px 0 rgba(60,40,20,.22)）
    c.save();
    c.beginPath();
    c.moveTo(x + Math.min(r, 4), y + h + 1.2);
    c.lineTo(x + w - Math.min(r, 4), y + h + 1.2);
    c.strokeStyle = 'rgba(60,40,20,.2)';
    c.lineWidth = 1.4;
    c.stroke();
    c.restore();
  }

  /** 经典主题 · 砖红纸封按钮（渐变 #bb4a37→#9e3626，墨边，内金线，下唇 3px #5c1e15） */
  function classicRedBtn(c: any, x: number, y: number, w: number, h: number, r: number, enabled = true): void {
    if (!enabled) {
      fillRRon(c, x, y, w, h, r, CL.paperDeep);
      strokeRRon(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6), '#b79a6c', 1.2);
      return;
    }
    fillRRon(c, x, y + 3, w, h, r, CL.redEdge);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, CL.redTop);
    g.addColorStop(1, CL.redBot);
    fillRRon(c, x, y, w, h, r, g);
    strokeRRon(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6), CL.redEdge, 1.2);
    if (w > 6 && h > 6) strokeRRon(c, x + 2.2, y + 2.2, w - 4.4, h - 4.4, Math.max(0, r - 2.2), 'rgba(233,192,143,.9)', 0.9);
  }

  /** 经典主题 · 羊皮纸幽灵按钮（墨边 + 内金线 + 下唇） */
  function classicGhostBtn(c: any, x: number, y: number, w: number, h: number, r: number, enabled = true): void {
    if (!enabled) {
      fillRRon(c, x, y, w, h, r, CL.paperDeep);
      strokeRRon(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6), '#b79a6c', 1.2);
      return;
    }
    fillRRon(c, x, y + 1.6, w, h, r, 'rgba(60,40,20,.22)');
    classicPaperFill(c, x, y, w, h, r, r, '#fcf6e6', '#f7edd6');
    strokeRRon(c, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5), CL.ink, 1.2);
    if (w > 6 && h > 6) strokeRRon(c, x + 2.1, y + 2.1, w - 4.2, h - 4.2, Math.max(0, r - 2.1), 'rgba(251,243,223,.95)', 0.9);
  }

  /** 经典主题 · 绿色/可收录小方签（#3f7d4f，圆角 3，楷体） */
  function classicTag(c: any, x: number, y: number, text: string, size: number, bg: string, color: string, r = 3, border?: string): number {
    body(c, size, 900, kaitiFont());
    const tw = c.measureText(text).width;
    const w = tw + 9;
    fillRRon(c, x, y, w, size + 5, r, bg);
    if (border) strokeRRon(c, x + 0.5, y + 0.5, w - 1, size + 4, Math.max(0, r - 0.5), border, 1);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x + w / 2, y + (size + 5) / 2 + 0.4);
    return w;
  }

  function kaitiFont(): string {
    return FONT_CLASSIC;
  }

  /** 经典主题 · 纸面斜排线（铜版画图版纹理，近似 repeating-linear-gradient） */
  function classicHatch(c: any, x: number, y: number, w: number, h: number, gap = 4, alpha = 0.07): void {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.strokeStyle = `rgba(51,38,26,${alpha})`;
    c.lineWidth = 1;
    c.beginPath();
    for (let i = -h; i < w + h; i += gap) {
      c.moveTo(x + i, y + h);
      c.lineTo(x + i + h, y);
    }
    c.stroke();
    c.restore();
  }

  /** 经典主题 · 圆角矩形内的斜排线（图版占位） */
  function drawHatchRect(c: any, x: number, y: number, w: number, h: number, r: number): void {
    c.save();
    rrPathOn(c, x, y, w, h, r);
    c.clip();
    classicHatch(c, x, y, w, h, 4, 0.09);
    c.restore();
  }

  /** 经典主题 · 朱红火漆圆印（分数 + 单位） */
  function classicSeal(c: any, cx: number, cy: number, r: number, num: string, unit: string): void {
    circle(c, cx, cy, r, CL.red, CL.gold, 1.5);
    circle(c, cx, cy, r - 2.4, undefined, CL.redDeep, 2);
    body(c, Math.max(8, r * 0.72), 900, kaitiFont());
    c.fillStyle = '#fff2d8';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(num, cx, cy - (unit ? r * 0.14 : 0));
    if (unit) {
      body(c, Math.max(5.6, r * 0.36), 700, kaitiFont());
      c.fillText(unit, cx, cy + r * 0.5);
    }
  }

  /** 经典主题 · 朱红爪印点（已填=实心爪印，未填=空心细圈） */
  function classicPawsRow(c: any, x: number, y: number, total: number, filled: number, size: number): void {
    for (let i = 0; i < total; i++) {
      const cx = x + i * (size + 2.4) + size / 2;
      const cy = y + size / 2;
      if (i < filled) {
        drawIconOn(c, 'paw', cx, cy, size * 1.02, CL.red, true);
      } else {
        circle(c, cx, cy, size * 0.34, undefined, 'rgba(143,122,94,.55)', 1);
      }
    }
  }

  /** 圆角裁切 + cover 绘制图片（可指定垂直对齐 0..1） */
  function drawRoundCover(c: any, img: any, x: number, y: number, w: number, h: number, r: number, alignY = 0.5): void {
    if (!img) return;
    c.save();
    rrPathOn(c, x, y, w, h, r);
    c.clip();
    const iw = img.width || 1;
    const ih = img.height || 1;
    const sc = Math.max(w / iw, h / ih);
    const dw = iw * sc;
    const dh = ih * sc;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) * alignY, dw, dh);
    c.restore();
  }

  /** 经典主题 · 细线/虚线圆角矩形 */
  function classicDashed(c: any, x: number, y: number, w: number, h: number, r: number, stroke: string, dash: number[] = [4, 3], lw = 1.1): void {
    c.save();
    c.setLineDash(dash);
    strokeRRon(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6), stroke, lw);
    c.restore();
  }

  function drawScrim(c: any, k: Tok, vx: number, vy: number, vw: number, vh: number): void {
    if (k.CLASSIC) {
      c.fillStyle = 'rgba(8,18,20,.55)';
    } else {
      c.fillStyle = rgba(k.TEXT, 0.45);
    }
    c.fillRect(vx, vy, vw, vh);
  }

  function drawPanel(c: any, k: Tok, x: number, y: number, w: number, h: number, topR: number, botR: number): void {
    if (k.CLASSIC) {
      const r = Math.min(topR, 12);
      const rb = Math.min(botR, 12);
      c.save();
      c.shadowColor = 'rgba(0,0,0,.35)';
      c.shadowBlur = 18;
      c.shadowOffsetX = 0;
      c.shadowOffsetY = -6;
      fillRRon(c, x, y, w, h, r, CL.paper, rb);
      c.restore();
      classicPaperFill(c, x, y, w, h, r, rb, '#fcf5e4', '#f3e6c9');
      strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, Math.max(0, r - 0.8), CL.ink, 1.5, Math.max(0, rb - 0.8));
      strokeRRon(c, x + 3, y + 3, w - 6, h - 6, Math.max(0, r - 3), 'rgba(176,106,51,.42)', 1.1, Math.max(0, rb - 3));
      return;
    }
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
    if (k.CLASSIC) {
      const r = variant === 'primary' ? Math.min(10, h / 2) : Math.min(8, h / 2);
      body(c, size, 900, kaitiFont());
      const txt = ellipsize(c, label, w - 16);
      if (variant === 'primary') {
        classicRedBtn(c, x, y, w, h, r, enabled);
        c.fillStyle = enabled ? k.ON : k.MUTED;
      } else {
        classicGhostBtn(c, x, y, w, h, r, enabled);
        c.fillStyle = enabled ? CL.text : k.MUTED;
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(txt, x + w / 2, y + h / 2 + 0.4);
      return;
    }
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

  /** 带副标题的主按钮（行动条正中）；与 drawBtn('primary') 同风格 */
  function drawMainBtn(c: any, k: Tok, x: number, y: number, w: number, h: number, label: string, sub: string, enabled: boolean, size = 15): void {
    if (k.CLASSIC) {
      const r = Math.min(10, h / 2);
      classicRedBtn(c, x, y, w, h, r, enabled);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = enabled ? k.ON : k.MUTED;
      if (sub) {
        body(c, size, 900, kaitiFont());
        c.fillText(ellipsize(c, label, w - 20), x + w / 2, y + h / 2 - 7.2);
        body(c, Math.max(8.2, size * 0.58), 700, kaitiFont());
        c.fillText(ellipsize(c, sub, w - 24), x + w / 2, y + h / 2 + 8.6);
      } else {
        body(c, size, 900, kaitiFont());
        c.fillText(ellipsize(c, label, w - 20), x + w / 2, y + h / 2 + 0.4);
      }
      return;
    }
    const r = h / 2;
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
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (sub) {
      body(c, size, 900);
      c.fillText(ellipsize(c, label, w - 20), x + w / 2, y + h / 2 - 7.2);
      body(c, Math.max(8.4, size * 0.6), 700);
      c.fillText(ellipsize(c, sub, w - 24), x + w / 2, y + h / 2 + 8.6);
    } else {
      body(c, size, 900);
      c.fillText(ellipsize(c, label, w - 20), x + w / 2, y + h / 2 + 0.4);
    }
  }

  function drawCheckBtn(c: any, k: Tok, cx: number, cy: number, r: number, icon: string): void {
    if (k.CLASSIC) {
      circle(c, cx, cy + 1.4, r, 'rgba(60,40,20,.22)');
      circle(c, cx, cy, r, CL.paper, CL.ink, 1.3);
      circle(c, cx, cy, r - 2.2, undefined, 'rgba(176,106,51,.4)', 1);
      drawIconOn(c, icon, cx, cy, r * 1.08, CL.text);
      return;
    }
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
    if (k.CLASSIC) {
      circle(c, cx, cy + 1.6, 15, 'rgba(60,40,20,.25)');
      circle(c, cx, cy, 15, CL.paper, CL.ink, 1.3);
      circle(c, cx, cy, 12.6, undefined, 'rgba(251,243,223,.95)', 1);
      drawIconOn(c, 'chevronLeft', cx, cy, 17, CL.text);
      hit(api, id, 6, y + 2, 44, 40, fn);
      return;
    }
    circle(c, cx, cy + 2, 17, rgba(k.MUTED, 0.16));
    circle(c, cx, cy, 17, k.S, mixHex(k.MUTED, 26, k.S), 2);
    drawIconOn(c, 'chevronLeft', cx, cy, 18, k.TEXT);
    hit(api, id, 6, y + 2, 44, 40, fn);
  }

  function drawAvatarDisc(c: any, k: Tok, cx: number, cy: number, r: number, imgPath: string, name: string, soft: string, main: string): void {
    if (k.CLASSIC) {
      // 经典主题：羊皮纸圆底 + 铜版画动物头像（无头像的用户/机器人按名字取一张图版）
      let img = imgPath ? images[imgPath] : null;
      if (!img && gtheme.hasPlates) {
        const keys = ['cat', 'bear', 'rabbit', 'fox', 'deer', 'squirrel', 'otter', 'dove'];
        let h = 0;
        const nm = String(name || '');
        for (let i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) >>> 0;
        img = images[gtheme.animalPlate(keys[h % keys.length])] || null;
      }
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fillStyle = '#efe0c2';
      c.fill();
      c.clip();
      if (img) {
        const iw = img.width || 1;
        const ih = img.height || 1;
        const sc = Math.max((r * 2.36) / iw, (r * 2.36) / ih);
        const dw = iw * sc;
        const dh = ih * sc;
        try {
          c.drawImage(img, cx - dw / 2, cy - dh * 0.46, dw, dh);
        } catch (e) {
          drawContain(c, img, cx - r, cy - r, r * 2, r * 2);
        }
      } else {
        body(c, Math.max(10, r * 0.86), 900, kaitiFont());
        c.fillStyle = CL.red;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(Array.from(name || '?')[0] || '?', cx, cy + 0.5);
      }
      c.restore();
      circle(c, cx, cy, r, undefined, CL.ink, Math.max(1.1, r * 0.09));
      return;
    }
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
    if (k.CLASSIC) {
      body(c, size, 900, kaitiFont());
      const tw = Math.min(76, c.measureText(text).width);
      const w0 = tw + 10;
      fillRRon(c, x, yc - 8.5, w0, 17, 3, primary ? CL.red : CL.paper);
      strokeRRon(c, x + 0.5, yc - 8, w0 - 1, 16, 2.6, primary ? CL.gold : '#c6a677', 1);
      c.fillStyle = primary ? k.ON : CL.inkDark;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, text, 72), x + w0 / 2, yc + 0.3);
      return w0;
    }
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

  function drawSegRow(c: any, k: Tok, x: number, y: number, w: number, h: number, labels: string[], selectedIdx: number, enabled: boolean): Array<{ x: number; w: number }> {
    const gap = 6;
    const n = Math.max(1, labels.length);
    const cw = (w - gap * (n - 1)) / n;
    const out: Array<{ x: number; w: number }> = [];
    for (let i = 0; i < n; i++) {
      const x0 = x + i * (cw + gap);
      out.push({ x: x0, w: cw });
      const on = i === selectedIdx;
      if (k.CLASSIC) {
        if (on) {
          classicRedBtn(c, x0, y, cw, h, 6, enabled);
          c.fillStyle = enabled ? k.ON : CL.muted;
        } else {
          classicGhostBtn(c, x0, y, cw, h, 6, enabled);
          c.fillStyle = enabled ? CL.text : CL.muted;
        }
        body(c, 11, 900, kaitiFont());
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, labels[i], cw - 6), x0 + cw / 2, y + h / 2 + 0.4);
        continue;
      }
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

  /* ====================================================================== *
   * 开局准备页（单机）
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
    gardenRect = null;
    boardTap = null;
    c.save();
    hit(api, 'room:block', vx, vy, vw, vh, noop);

    const tb = api.layout.topbar;
    drawBackCircle(c, k, tb.y, api, 'room:back', () => host.exitToLobby());
    body(c, 17, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.room.title'), 220), 54, tb.y + 15);
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.gameTitle, 220), 54, tb.y + 32);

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
    drawAvatarDisc(c, k, rowX + 8 + ar, acy0, ar, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : th.paperPath('avatar'), selfName, accentSoft(k), accentDark(k));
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

    /* ---------- 配置卡片：人数 / 花园地图 / 每回合时间 ---------- */
    const CFG_PAD = 12;
    const ROW_LABEL = 18;
    const SEG_H = 32;
    body(c, 10.2, 700);
    const sideNote = th.t(roomSide === 'island' ? 'game.room.sideIslandNote' : 'game.room.sideRiverNote');
    const sideNoteLines = wrapText(c, sideNote, rowW - 4);
    const cfgH = CFG_PAD + ROW_LABEL + 6 + SEG_H + 10 + ROW_LABEL + 6 + SEG_H + 8 + sideNoteLines.length * 15 + 8 + ROW_LABEL + 6 + SEG_H + 8 + ROW_LABEL + 6 + SEG_H + CFG_PAD;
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

    // 花园地图（A 面 / B 面）
    drawLabel(th.t('game.room.configSide'));
    const sideLabels = SIDE_OPTIONS.map((s) => `${th.t(s === 'island' ? 'game.sideIsland' : 'game.sideRiver')} · ${th.t(s === 'island' ? 'game.room.sideIslandSub' : 'game.room.sideRiverSub')}`);
    const sSegs = drawSegRow(c, k, CX + 14, cy, CW - 28, SEG_H, sideLabels, SIDE_OPTIONS.indexOf(roomSide), true);
    for (let i = 0; i < SIDE_OPTIONS.length; i++) {
      const sd = SIDE_OPTIONS[i];
      hitS(`room:side:${sd}`, sSegs[i].x, cy, sSegs[i].w, SEG_H, () => {
        roomSide = sd;
        host.requestRender();
      });
    }
    cy += SEG_H + 8;
    body(c, 10.2, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of sideNoteLines) {
      c.fillText(ln, CX + 16, cy + 7);
      cy += 15;
    }
    cy += 8;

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
    cy += SEG_H + 8;

    // AI 难度
    drawLabel(th.t('game.room.configDifficulty'));
    const dSegs = drawSegRow(
      c,
      k,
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
    cy += SEG_H + CFG_PAD;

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

    const canStart = roomBots.length >= 1;
    drawBtn(c, k, 18, btnY, DESIGN_W - 36, footH, th.t('game.room.start'), 'primary', canStart, 14.5);
    hit(api, 'room:start', 18, btnY, DESIGN_W - 36, footH, () => {
      if (!canStart) {
        showToast(th.t('game.room.needMore'));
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
    const side: BoardSide = cfg.boardSide === 'island' ? 'island' : 'river';
    const canStart = members.length >= minPlayers && allReady && room.status !== 'playing';
    if (roomCfgOpen && (!onlineRoom || room.status !== 'waiting')) roomCfgOpen = false;
    c.save();
    hit(api, 'online:block', vx, vy, vw, vh, noop);

    const readyOn = !!(selfMember && selfMember.ready);
    const startLabel = canStart ? th.t('game.room.start') : members.length < minPlayers ? th.t('game.room.needMore') : th.t('game.remote.waitReady');
    const setCfg = (patch: Record<string, any>): void => {
      onlineAction('updateRoomConfig', { config: patch });
    };
    const statusLine = th.t('game.room.members', { n: members.length, max: maxPlayers }) + ' · ' + th.t(isHost ? 'game.remote.statusHost' : 'game.remote.statusGuest');
    const btnY = api.layout.usableBottom - 10 - 46;
    const rows: RoomCfgRow[] = [
      {
        label: th.t('game.room.configTimeout'),
        labels: timeoutOptions.map((sec) => th.t('game.room.minutes', { min: Math.round(sec / 60) })),
        values: timeoutOptions,
        selected: Math.max(0, timeoutOptions.indexOf(timeout)),
        idPrefix: 'online:time',
        onPick: isHost ? (v) => setCfg({ turnTimeoutSeconds: Number(v) }) : undefined,
      },
      {
        label: th.t('game.room.configDifficulty'),
        labels: diffOptions.map((d) => th.t(`game.room.difficulty.${d}`)),
        values: diffOptions,
        selected: Math.max(0, diffOptions.indexOf(difficulty)),
        idPrefix: 'online:difficulty',
        onPick: isHost ? (v) => setCfg({ difficulty: String(v) }) : undefined,
      },
      {
        label: th.t('game.room.configSide'),
        labels: SIDE_OPTIONS.map((s) => `${th.t(s === 'island' ? 'game.sideIsland' : 'game.sideRiver')} · ${th.t(s === 'island' ? 'game.room.sideIslandSub' : 'game.room.sideRiverSub')}`),
        values: SIDE_OPTIONS,
        selected: Math.max(0, SIDE_OPTIONS.indexOf(side)),
        idPrefix: 'online:side',
        onPick: isHost ? (v) => setCfg({ boardSide: String(v) }) : undefined,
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
        surface: k.S,
        alt: k.ALT,
        text: k.TEXT,
        muted: k.MUTED,
        primary: k.PRIMARY,
        onPrimary: k.ON,
        accentSoft: accentSoft(k),
        accentDark: accentDark(k),
        line: mixHex(k.MUTED, 22, k.ALT),
        success: k.SUCCESS,
        mutedChip: mixHex(k.MUTED, 14, k.S),
        font: FONT,
      },
      images,
      scenePath: th.roomScenePath(),
      gameId: 'habitat',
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
      avatarPath: (m) => (m && m.avatar && /^[a-z]+$/.test(m.avatar) ? `images/avatars/${m.avatar}.png` : ''),
      hit: (id, x, y, w, h, fn) => hit(api, id, x, y, w, h, fn),
      menu: {
        open: roomCfgOpen,
        setOpen: (open) => {
          roomCfgOpen = open;
          host.requestRender();
        },
        rows,
        notes: [th.t(isHost ? 'game.remote.hostHint' : 'game.remote.memberHint'), th.t(side === 'island' ? 'game.room.sideIslandNote' : 'game.room.sideRiverNote')],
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

    if (toast) drawToast(c, k, toast.msg, api.layout, btnY - 10);
    c.restore();
  }


  /* ====================================================================== *
   * 卡面 / 小卡
   * ====================================================================== */

  function cardBgOf(k: Tok): string {
    return k.CLASSIC ? '#FBF3E2' : '#FFFDF8';
  }

  function drawPawsRow(c: any, k: Tok, th: HabitatTheme, x: number, y: number, total: number, filled: number, size: number, colorHint: string): void {
    const pawImg = images[th.pawIcon(PAW_COLOR[colorHint] || 'pink')] || images[th.cubeIconPath()];
    for (let i = 0; i < total; i++) {
      const cx = x + i * (size + 2.2) + size / 2;
      const cy = y + size / 2;
      if (i < filled) {
        if (pawImg) drawContain(c, pawImg, cx - size / 2, cy - size / 2, size, size);
        else drawIconOn(c, 'paw', cx, cy, size, k.PRIMARY, true);
      } else {
        circle(c, cx, cy, size * 0.32, mixHex(k.MUTED, 16, k.S), mixHex(k.MUTED, 30, k.S), 1);
      }
    }
  }

  /** 明卡行里的动物卡（67×113） */
  function drawMarketCard(c: any, k: Tok, x: number, y: number, w: number, h: number, cardId: string, canTake: boolean): void {
    const th = gtheme;
    const def = CARD_BY_ID[cardId];
    if (!def) return;
    const env = drawEnv(k);
    if (k.CLASSIC) {
      classicCard(c, x, y, w, h, 6, { fill0: canTake ? '#fbf6e3' : '#fcf5e4', fill1: '#f2e4c6', border: canTake ? CL.green : CL.ink, shadow: true });
      if (canTake) {
        c.save();
        strokeRRon(c, x - 0.3, y - 0.3, w + 0.6, h + 0.6, 6.4, CL.green, 1.6);
        c.restore();
      }
      // 左上：可收录 绿方签
      if (canTake) {
        body(c, 7.4, 900, kaitiFont());
        const bt = th.t('market.canTake');
        const tw = Math.min(w - 36, c.measureText(bt).width);
        const bw = tw + 8;
        fillRRon(c, x + 4, y + 4, bw, 12.5, 2.5, CL.green);
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, bt, w - 36), x + 4 + bw / 2, y + 10.6);
      }
      // 右上：分值签（羊皮纸底 + 朱红字 + 单位）
      const pts = String(def.points[0]);
      const unit = th.scoreUnit;
      body(c, 8.2, 900, kaitiFont());
      const pw = c.measureText(pts).width + (unit ? c.measureText(unit).width * 0.72 + 3 : 0) + 9;
      const px0 = x + w - 4 - pw;
      fillRRon(c, px0, y + 4, pw, 13, 3, 'rgba(251,243,223,.96)');
      strokeRRon(c, px0 + 0.5, y + 4.5, pw - 1, 12, 2.6, '#c6a677', 1);
      c.fillStyle = CL.red;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(pts, px0 + 4, y + 11);
      if (unit) {
        body(c, 6.4, 800, kaitiFont());
        c.fillText(unit, px0 + 5 + c.measureText(pts).width * 1.16 + 1, y + 11.4);
      }
      // 图版插图（圆角 4，cover 对齐 50% 36%）
      const artX = x + 4;
      const artY = y + 20;
      const artW = w - 8;
      const artH = 44;
      const art = images[th.cardArt(def)];
      if (art) drawRoundCover(c, art, artX, artY, artW, artH, 4, 0.36);
      else {
        fillRRon(c, artX, artY, artW, artH, 4, '#f6ecd4');
        drawHatchRect(c, artX, artY, artW, artH, 4);
      }
      // 小号栖息地图案（铜版画六边形）
      drawPattern(c, env, patternCellsOf(def), x + 6, y + 66, w - 12, Math.max(20, h - 66 - 13), { showPaw: true });
      // 朱红爪印点
      const pawSize = 8;
      const rowW = def.cubes * (pawSize + 2.4) - 2.4;
      classicPawsRow(c, x + (w - rowW) / 2, y + h - 11.5, def.cubes, def.cubes, pawSize);
      return;
    }
    const r = 11;
    c.save();
    if (canTake) {
      c.shadowColor = rgba(k.PRIMARY, 0.45);
      c.shadowBlur = 10;
      c.shadowOffsetY = 2;
    }
    fillRRon(c, x, y, w, h, r, cardBgOf(k));
    c.restore();
    strokeRRon(c, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r - 0.7, canTake ? k.PRIMARY : mixHex(k.MUTED, 20, k.S), canTake ? 2 : 1.2);
    // 顶行：角章 + 分值胶囊
    let badgeRight = x + 5;
    if (canTake) {
      body(c, 7.8, 900);
      const bt = th.t('market.canTake');
      const bw = c.measureText(bt).width + 10;
      fillRRon(c, x + 5, y + 5, bw, 13, 6.5, k.PRIMARY);
      c.fillStyle = k.ON;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(bt, x + 5 + bw / 2, y + 11.9);
      badgeRight = x + 5 + bw;
    }
    // 分值胶囊（右上）
    const pts = String(def.points[0]);
    body(c, 8.2, 900);
    const pw = c.measureText(pts).width + 19;
    const px0 = x + w - 5 - pw;
    fillRRon(c, px0, y + 5, pw, 13, 6.5, mixHex(k.ACCENT, 16, k.S));
    drawIconOn(c, 'star', px0 + 7, y + 11.6, 7.5, goldColor());
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(pts, px0 + 12, y + 12);
    // 插图
    const artX = x + 5;
    const artY = y + 21;
    const artW = w - 10;
    const artH = 43;
    const art = images[th.cardArt(def)];
    if (art) drawContain(c, art, artX, artY, artW, artH);
    // 小号栖息地图案
    drawPattern(c, env, patternCellsOf(def), x + 7, y + 65, w - 14, 32, { showPaw: true, pawImg: images[th.pawIcon(PAW_COLOR[def.colorHint] || 'pink')] });
    // 爪印点
    const pawSize = 8;
    const rowW = def.cubes * (pawSize + 2.2) - 2.2;
    drawPawsRow(c, k, th, x + (w - rowW) / 2, y + h - 13, def.cubes, def.cubes, pawSize, def.colorHint);
    void badgeRight;
  }

  /** 待客栏里的手牌（≤86×58） */
  function drawHandCard(c: any, k: Tok, x: number, y: number, w: number, h: number, cardId: string, cubesLeft: number, canPlace: boolean): void {
    const th = gtheme;
    const def = CARD_BY_ID[cardId];
    if (!def) return;
    if (k.CLASSIC) {
      classicCard(c, x, y, w, h, 4, { fill0: '#fcf5e4', fill1: '#f2e4c6', border: canPlace ? CL.green : CL.ink, shadow: true });
      if (canPlace) {
        c.save();
        strokeRRon(c, x - 0.3, y - 0.3, w + 0.6, h + 0.6, 4.3, CL.green, 1.5);
        c.restore();
      }
      const art = images[th.cardArt(def)];
      if (art) drawRoundCover(c, art, x + 3, y + 3, w - 6, 37, 3, 0.36);
      // 底部：剩余爪印 / 已完成见闻
      if (cubesLeft <= 0) {
        body(c, 8.2, 900, kaitiFont());
        const dt = `${def.points[0]} ${th.scoreUnit}`;
        const dw = c.measureText(dt).width + 10;
        fillRRon(c, x + (w - dw) / 2, y + h - 15, dw, 12, 2.5, CL.red);
        c.fillStyle = k.ON;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(dt, x + w / 2, y + h - 8.6);
      } else {
        const pawSize = 7.6;
        const rowW = def.cubes * (pawSize + 2.2) - 2.2;
        classicPawsRow(c, x + (w - rowW) / 2, y + h - 14.5, def.cubes, Math.max(0, cubesLeft), pawSize);
      }
      if (canPlace) {
        // 右上绿角签（可放）
        c.save();
        c.beginPath();
        c.moveTo(x + w - 17, y + 0.5);
        c.lineTo(x + w - 0.5, y + 0.5);
        c.lineTo(x + w - 0.5, y + 17);
        c.closePath();
        c.fillStyle = CL.green;
        c.fill();
        c.restore();
        drawIconOn(c, 'paw', x + w - 7.5, y + 7.5, 8.5, '#ffffff', true);
      }
      return;
    }
    const r = 11;
    c.save();
    if (canPlace) {
      c.shadowColor = rgba(k.PRIMARY, 0.42);
      c.shadowBlur = 10;
      c.shadowOffsetY = 2;
    }
    fillRRon(c, x, y, w, h, r, cardBgOf(k));
    c.restore();
    strokeRRon(c, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r - 0.7, canPlace ? k.PRIMARY : mixHex(k.MUTED, 22, k.S), canPlace ? 2 : 1.2);
    const art = images[th.cardArt(def)];
    if (art) drawContain(c, art, x + 5, y + 3, w - 10, 33);
    // 底部：剩余爪印点 + 可放角章
    const pawSize = 8;
    drawPawsRow(c, k, th, x + 7, y + h - 16, def.cubes, Math.max(0, cubesLeft), pawSize, def.colorHint);
    if (canPlace) {
      body(c, 7.6, 900);
      const bt = th.t('hand.canPlace');
      const bw = c.measureText(bt).width + 10;
      fillRRon(c, x + w - 5 - bw, y + h - 16, bw, 12, 6, k.SUCCESS);
      c.fillStyle = '#FFFFFF';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(bt, x + w - 5 - bw / 2, y + h - 9.7);
    } else if (def.cubes > 0 && cubesLeft <= 0) {
      // 理论不会出现在手牌（满员会移入已完成）
    }
    // 角标：剩余只数（小）
    body(c, 7.4, 900);
    c.fillStyle = mixHex(k.MUTED, 70, k.S);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`×${Math.max(0, cubesLeft)}`, x + w - 5 - (canPlace ? c.measureText(th.t('hand.canPlace')).width + 18 : 0), y + 11);
  }

  /** 详情抽屉里的卡面（带装饰边框） */
  function drawCardFaceLarge(c: any, k: Tok, x: number, y: number, w: number, h: number, cardId: string): void {
    const th = gtheme;
    const def = CARD_BY_ID[cardId];
    if (!def) return;
    const env = drawEnv(k);
    const r = 14;
    c.save();
    c.shadowColor = rgba(k.TEXT, 0.22);
    c.shadowBlur = 16;
    c.shadowOffsetY = 6;
    fillRRon(c, x, y, w, h, r, cardBgOf(k));
    c.restore();
    strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8, mixHex(k.ACCENT, 34, k.S), 1.6);
    // 顶部分值胶囊
    const pts = String(def.points[0]);
    body(c, 9, 900);
    const pw = c.measureText(pts).width + 22;
    const px0 = x + w - 9 - pw;
    fillRRon(c, px0, y + 8, pw, 15, 7.5, mixHex(k.ACCENT, 16, k.S));
    drawIconOn(c, 'star', px0 + 8, y + 15.4, 8.5, goldColor());
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(pts, px0 + 14, y + 15.8);
    // 插图
    const art = images[th.cardArt(def)];
    if (art) drawContain(c, art, x + 8, y + 26, w - 16, h * 0.42);
    // 栖息地图案
    const patY = y + 26 + h * 0.42 + 2;
    const patH = Math.max(30, h - 26 - h * 0.42 - 26);
    drawPattern(c, env, patternCellsOf(def), x + 12, patY, w - 24, patH, { showPaw: true, pawImg: images[th.pawIcon(PAW_COLOR[def.colorHint] || 'pink')] });
    // 爪印点
    const pawSize = 9;
    const total = def.cubes * (pawSize + 2.4) - 2.4;
    drawPawsRow(c, k, th, x + (w - total) / 2, y + h - 17, def.cubes, def.cubes, pawSize, def.colorHint);
  }

  /* ====================================================================== *
   * 花园蜂窝
   * ====================================================================== */

  function boardCellPos(side: BoardSide): Record<string, { x: number; y: number }> {
    const nodes = gtheme.cellNodes(side);
    const out: Record<string, { x: number; y: number }> = {};
    const ox = side === 'island' ? 68.09 : 36.04;
    const oy = 41;
    for (const c of BOARD_CELLS[side]) {
      const n = nodes[c.id];
      if (n && Number.isFinite(n.x) && Number.isFinite(n.y)) out[c.id] = { x: n.x, y: n.y };
      else out[c.id] = { x: c.x + ox, y: c.y + oy };
    }
    return out;
  }

  interface BoardDrawOpts {
    side: BoardSide;
    rect: Rect;
    player: HabitatPlayerView;
    staged: Array<{ cell: string; terr: string }>;
    interactive: boolean;
    canPlaceNow: boolean;
    selTerr: string;
    canUndoTap: boolean;
    cubeTargets: string[];
    zoom: number;
    pan: { x: number; y: number };
    showCubeTargets: boolean;
  }

  function drawGardenBoard(c: any, k: Tok, opts: BoardDrawOpts): void {
    const th = gtheme;
    const env = drawEnv(k);
    const rect = opts.rect;
    const side = opts.side;
    const isBoard = opts.interactive || true;
    if (k.CLASSIC) {
      // 经典主题：羊皮纸径向渐变 + 墨线圆角 + 内双线 + 内晕影 + 底部硬边
      c.save();
      rrPathOn(c, rect.x, rect.y, rect.w, rect.h, 7);
      c.clip();
      const pg = c.createRadialGradient(rect.x + rect.w * 0.3, rect.y + rect.h * 0.2, 4, rect.x + rect.w * 0.3, rect.y + rect.h * 0.2, Math.max(rect.w, rect.h) * 1.05);
      pg.addColorStop(0, '#fbf3df');
      pg.addColorStop(0.55, '#f3e7cd');
      pg.addColorStop(1, '#e9d8b4');
      c.fillStyle = pg;
      c.fillRect(rect.x, rect.y, rect.w, rect.h);
      const halfD = Math.max(rect.w, rect.h) * 0.5;
      const vg = c.createRadialGradient(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(rect.w, rect.h) * 0.34, rect.x + rect.w / 2, rect.y + rect.h / 2, halfD * 1.02);
      vg.addColorStop(0, 'rgba(110,76,34,0)');
      vg.addColorStop(1, 'rgba(110,76,34,.28)');
      c.fillStyle = vg;
      c.fillRect(rect.x, rect.y, rect.w, rect.h);
      c.restore();
      strokeRRon(c, rect.x + 0.5, rect.y + 2.2, rect.w - 1, rect.h - 1, 6.5, 'rgba(60,40,20,.22)', 1.4);
      strokeRRon(c, rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1, 6.5, CL.ink, 1.1);
      strokeRRon(c, rect.x + 2.6, rect.y + 2.6, rect.w - 5.2, rect.h - 5.2, 4.4, CL.paper, 1.7);
      strokeRRon(c, rect.x + 4.3, rect.y + 4.3, rect.w - 8.6, rect.h - 8.6, 2.8, 'rgba(176,106,51,.5)', 1.4);
    } else {
      // 底板：按当前地图面铺主题专属背景（奶油河 / 布丁岛），cover 裁切 + 圆角裁切；缺图回退纯色
      c.save();
      rrPathOn(c, rect.x, rect.y, rect.w, rect.h, 20);
      c.clip();
      const bgImg = images[th.boardBgPath(side)];
      const bgW = bgImg && bgImg.width ? bgImg.width : 0;
      const bgH = bgImg && bgImg.height ? bgImg.height : 0;
      if (bgW > 0 && bgH > 0) {
        const bgScale = Math.max(rect.w / bgW, rect.h / bgH);
        const bgDw = bgW * bgScale;
        const bgDh = bgH * bgScale;
        c.drawImage(bgImg, rect.x + (rect.w - bgDw) / 2, rect.y + (rect.h - bgDh) / 2, bgDw, bgDh);
      } else {
        c.fillStyle = '#FFF9F2';
        c.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      c.restore();
      strokeRRon(c, rect.x + 0.8, rect.y + 0.8, rect.w - 1.6, rect.h - 1.6, 19.2, mixHex(k.ACCENT, 30, k.S), 1.6);
    }

    const nodes = boardCellPos(side);
    const ids = BOARD_CELL_IDS[side].slice();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const id of ids) {
      const n = nodes[id];
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    }
    const R = CELL_SIZE;
    const padX = (Math.sqrt(3) / 2) * R;
    const padY = R;
    const bx0 = minX - padX;
    const bx1 = maxX + padX;
    const by0 = minY - padY;
    const by1 = maxY + padY;
    const bw = Math.max(1, bx1 - bx0);
    const bh = Math.max(1, by1 - by0);
    const inner: Rect = { x: rect.x + 8, y: rect.y + 8, w: rect.w - 16, h: rect.h - 16 };
    const scale = Math.min(inner.w / bw, inner.h / bh);
    const ox = inner.x + (inner.w - bw * scale) / 2 - bx0 * scale;
    const oy = inner.y + (inner.h - bh * scale) / 2 - by0 * scale;
    const zc = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, opts.zoom));
    const tx = (bx: number): number => zc.x + (bx - zc.x) * z + opts.pan.x;
    const ty = (by: number): number => zc.y + (by - zc.y) * z + opts.pan.y;
    const rDraw = R * scale * z;
    const centers: Record<string, { x: number; y: number }> = {};
    for (const id of ids) centers[id] = { x: tx(ox + nodes[id].x * scale), y: ty(oy + nodes[id].y * scale) };

    const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 300);
    const stagedByCell: Record<string, string[]> = {};
    for (const st of opts.staged || []) {
      (stagedByCell[st.cell] = stagedByCell[st.cell] || []).push(st.terr);
    }

    // 先画空格底 + 可放高亮（在下层），再画有内容的格子
    for (const id of ids) {
      const cs: CellSummary = opts.player.board[id] || { top: null, height: 0, cube: false };
      const staged = stagedByCell[id] || [];
      const cx = centers[id].x;
      const cy = centers[id].y;
      const isEmpty = cs.height === 0 && staged.length === 0 && !cs.cube;
      const stack: string[] = stackFromSummary(cs).concat(staged);
      const legalHere = opts.interactive && opts.canPlaceNow && !cs.cube && !!opts.selTerr && habitatCoreInternals.canStackOn(stack, opts.selTerr);
      if (isEmpty) {
        if (k.CLASSIC) {
          if (legalHere) {
            hexPath(c, cx, cy, rDraw * 0.95);
            c.strokeStyle = 'rgba(63,125,79,.24)';
            c.lineWidth = Math.max(3.4, rDraw * 0.2);
            c.lineJoin = 'round';
            c.stroke();
            fillHex(c, cx, cy, rDraw * 0.9, 'rgba(63,125,79,.25)', CL.green, Math.max(1.9, rDraw * 0.08));
            circle(c, cx, cy, Math.max(7, rDraw * 0.25), 'rgba(255,255,255,.9)');
            drawIconOn(c, 'plus', cx, cy, Math.max(9, rDraw * 0.32), CL.green);
          } else {
            fillHex(c, cx, cy, rDraw * 0.9, 'rgba(251,243,223,.35)');
            c.save();
            c.setLineDash([Math.max(2.6, rDraw * 0.1), Math.max(2.4, rDraw * 0.09)]);
            hexPath(c, cx, cy, rDraw * 0.9);
            c.strokeStyle = 'rgba(143,122,94,.55)';
            c.lineWidth = Math.max(1.1, rDraw * 0.05);
            c.stroke();
            c.restore();
          }
        } else if (legalHere) {
          fillHex(c, cx, cy, rDraw * 0.9, rgba(k.SUCCESS, 0.2 + 0.08 * pulse), k.SUCCESS, Math.max(1.4, rDraw * 0.055));
          // 加号
          body(c, Math.max(12, rDraw * 0.62), 900);
          c.fillStyle = rgba(k.SUCCESS, 0.85);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('+', cx, cy + 0.5);
        } else {
          fillHex(c, cx, cy, rDraw * 0.9, rgba(k.S, 0.72));
          c.save();
          c.setLineDash([Math.max(3, rDraw * 0.12), Math.max(2.5, rDraw * 0.1)]);
          hexPath(c, cx, cy, rDraw * 0.9);
          c.strokeStyle = mixHex(k.MUTED, 30, k.S);
          c.lineWidth = Math.max(1, rDraw * 0.045);
          c.stroke();
          c.restore();
        }
        continue;
      }
      // 已占用（有叠层 / 暂放 / 方块）
      const layers = Math.max(cs.height + staged.length, cs.cube ? 1 : 0);
      if (layers > 1) {
        // 叠层剪影：自下而上略偏移
        const topColor = staged.length ? staged[staged.length - 1] : cs.top || 'terr_grey';
        for (let i = layers - 1; i >= 1; i--) {
          fillHex(c, cx, cy + i * rDraw * 0.075, rDraw * 0.93, mixHex(th.terrColor(topColor), 64, '#000000'));
        }
      }
      if (staged.length) {
        if (cs.height > 0 && cs.top) drawTerrainHex(c, env, cs.top, cx, cy + rDraw * 0.08, rDraw * 0.9);
        let off = 0;
        for (const st of staged) {
          drawTerrainHex(c, env, st, cx, cy - off * rDraw * 0.07 - rDraw * 0.02, rDraw * 0.92);
          off += 1;
        }
        // 橙色虚线六边形 + 撤回徽章
        const stageLine = k.CLASSIC ? '#e08a2e' : STAGED_ORANGE;
        if (k.CLASSIC) {
          hexPath(c, cx, cy, rDraw * 0.99);
          c.strokeStyle = 'rgba(224,138,46,.24)';
          c.lineWidth = Math.max(3.2, rDraw * 0.2);
          c.lineJoin = 'round';
          c.stroke();
        }
        c.save();
        c.setLineDash([Math.max(4, rDraw * 0.14), Math.max(3, rDraw * 0.1)]);
        hexPath(c, cx, cy, rDraw * 0.98);
        c.strokeStyle = stageLine;
        c.lineWidth = Math.max(1.8, rDraw * 0.08);
        c.stroke();
        c.restore();
        const bx = cx - rDraw * 0.72;
        const by = cy - rDraw * 0.72;
        if (k.CLASSIC) {
          const br0 = Math.max(7.5, rDraw * 0.28);
          circle(c, bx, by, br0, CL.paper, CL.goldDeep, 1.5);
          drawIconOn(c, 'refresh', bx, by, br0 * 1.1, '#9a3324');
        } else {
          circle(c, bx, by, Math.max(7.5, rDraw * 0.27), STAGED_ORANGE, '#FFFFFF', 1.4);
          drawIconOn(c, 'refresh', bx, by, Math.max(8, rDraw * 0.34), '#FFFFFF');
        }
      } else if (cs.top) {
        drawTerrainHex(c, env, cs.top, cx, cy, rDraw * 0.92);
      }
      // 高度角标
      if (layers > 1) {
        if (k.CLASSIC) {
          const br = Math.max(6.8, rDraw * 0.27);
          const bx = cx + rDraw * 0.56;
          const by = cy - rDraw * 0.8;
          circle(c, bx, by + 1, br, 'rgba(60,40,20,.2)');
          const hg = c.createLinearGradient(0, by - br, 0, by + br);
          hg.addColorStop(0, '#e8cf94');
          hg.addColorStop(1, '#c9a55d');
          circle(c, bx, by, br, hg, '#6b4c22', 1.1);
          circle(c, bx, by, br - 1.8, undefined, '#f7ecd2', 1);
          body(c, Math.max(7, br * 1.06), 800, kaitiFont());
          c.fillStyle = CL.text;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`×${layers}`, bx, by + 0.4);
        } else {
          const bw2 = Math.max(15, rDraw * 0.52);
          const bh2 = Math.max(11, rDraw * 0.36);
          const bx = cx + rDraw * 0.3;
          const by = cy - rDraw * 1.04;
          fillRRon(c, bx, by, bw2, bh2, bh2 / 2, k.S);
          strokeRRon(c, bx + 0.6, by + 0.6, bw2 - 1.2, bh2 - 1.2, bh2 / 2 - 0.6, accentDark(k), 1.2);
          body(c, Math.max(7.4, bh2 * 0.72), 900);
          c.fillStyle = accentDark(k);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`×${layers}`, bx + bw2 / 2, by + bh2 / 2 + 0.3);
        }
      }
      // 方块（已放动物）
      if (cs.cube) {
        const pr = Math.max(8.5, rDraw * 0.31);
        drawPawMark(c, k, cx, cy + rDraw * 0.42, pr, images[th.cubeIconPath()], true);
      }
      // 非空格但可继续叠放 → 绿色描边提示
      if (legalHere && !staged.length) {
        if (k.CLASSIC) {
          hexPath(c, cx, cy, rDraw * 0.97);
          c.strokeStyle = 'rgba(63,125,79,.24)';
          c.lineWidth = Math.max(3.2, rDraw * 0.2);
          c.lineJoin = 'round';
          c.stroke();
          hexPath(c, cx, cy, rDraw * 0.95);
          c.strokeStyle = CL.green;
          c.lineWidth = Math.max(1.8, rDraw * 0.08);
          c.stroke();
        } else {
          hexPath(c, cx, cy, rDraw * 0.95);
          c.strokeStyle = k.SUCCESS;
          c.lineWidth = Math.max(1.6, rDraw * 0.06);
          c.stroke();
        }
      }
    }
    // 可居住爪印格高亮（手牌可放时）
    if (opts.showCubeTargets && opts.cubeTargets.length) {
      for (const id of opts.cubeTargets) {
        const ctr = centers[id];
        if (!ctr) continue;
        hexPath(c, ctr.x, ctr.y, rDraw * 0.98);
        c.save();
        c.strokeStyle = k.CLASSIC
          ? `rgba(169,60,44,${(0.55 + 0.4 * pulse).toFixed(3)})`
          : rgba(k.PRIMARY, 0.55 + 0.4 * pulse);
        c.lineWidth = Math.max(2, rDraw * 0.075);
        c.stroke();
        c.restore();
      }
    }
    if (isBoard) {
      boardTap = { ids, centers, r: rDraw };
    }
  }

  function drawZoomButtons(c: any, k: Tok, rect: Rect): void {
    const cx = rect.x + rect.w - 19;
    const by = rect.y + rect.h - 19;
    const r = 12.5;
    const btns: Array<{ key: 'reset' | 'plus' | 'minus'; cy: number; label: string }> = [
      { key: 'reset', cy: by, label: '' },
      { key: 'plus', cy: by - 30, label: '+' },
      { key: 'minus', cy: by - 60, label: '−' },
    ];
    for (const b of btns) {
      if (k.CLASSIC) {
        const dis = b.key === 'plus' ? zoom >= ZOOM_MAX : b.key === 'minus' ? zoom <= ZOOM_MIN : false;
        circle(c, cx, b.cy + 1.4, r, 'rgba(60,40,20,.22)');
        circle(c, cx, b.cy, r, CL.paper, CL.ink, 1.2);
        circle(c, cx, b.cy, r - 2, undefined, 'rgba(176,106,51,.4)', 0.9);
        if (b.key === 'reset') {
          drawIconOn(c, 'refresh', cx, b.cy, 12, dis ? 'rgba(51,38,26,.4)' : CL.text);
        } else {
          body(c, 15, 800, kaitiFont());
          c.fillStyle = dis ? 'rgba(51,38,26,.4)' : CL.text;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(b.key === 'plus' ? '＋' : '−', cx, b.cy + 0.4);
        }
        continue;
      }
      circle(c, cx, b.cy + 1.5, r, rgba(k.MUTED, 0.16));
      circle(c, cx, b.cy, r, k.S, mixHex(k.MUTED, 22, k.S), 1.4);
      if (b.key === 'reset') {
        drawIconOn(c, 'refresh', cx, b.cy, 12.5, k.TEXT);
      } else {
        body(c, 16, 900);
        c.fillStyle = b.key === 'plus' ? (zoom >= ZOOM_MAX ? k.MUTED : k.TEXT) : zoom <= ZOOM_MIN ? k.MUTED : k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, cx, b.cy + 0.4);
      }
    }
  }

  /* ====================================================================== *
   * 对局主屏
   * ====================================================================== */

  function phaseLabelOf(v: HabitatPlayerViewData, me: HabitatPlayerView): string {
    const th = gtheme;
    if (!v.yourTurn) {
      switch (v.phase) {
        case 'TOKEN_TAKE':
          return th.t('phase.take');
        case 'TOKEN_PLACE':
          return th.t('phase.place');
        case 'TURN_END':
          return th.t('phase.turnEnd');
        default:
          return th.t('phase.gameOver');
      }
    }
    switch (v.phase) {
      case 'TOKEN_TAKE':
        return th.t('phase.take');
      case 'TOKEN_PLACE':
        return me.pending.length > 0 ? th.t('phase.place') : th.t('phase.confirm');
      case 'TURN_END':
        return th.t('phase.turnEnd');
      default:
        return th.t('phase.gameOver');
    }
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
    gardenRect = null;
    boardTap = null;
    c.save();
    hit(api, 'game:block', vx, vy, vw, vh, noop);

    if (session.ended) {
      if (!lastEnded) {
        clearToastTimer();
        toast = null;
      }
      lastEnded = true;
      renderResult(api, vx, vy, vw, vh);
      if (toast) drawToast(c, k, toast.msg, api.layout, api.layout.usableBottom - 114);
      c.restore();
      return;
    }
    lastEnded = false;
    const v = session.view;
    if (!v || !Array.isArray(v.players) || !v.players.length) {
      c.restore();
      return;
    }
    const me = v.players.find((p) => p.id === session.selfId) || v.players[0];
    const others = v.players.filter((p) => p.id !== me.id).sort((a, b) => a.seat - b.seat);
    const tb = api.layout.topbar;
    const side = v.boardSide;
    const myTurn = v.yourTurn && !onlineSession ? true : v.yourTurn;
    const cubeTargets = cubeTargetsOf(v, me);
    const cubeTargetIds = cubeTargets.map((t) => t.cell);
    const myScore = scoreOf(me, side).total;
    const activeName = v.activePlayerId ? session.playerName(v.activePlayerId) : '';

    /* ---------- 顶栏 ---------- */
    if (k.CLASSIC) {
      // 经典主题：羊皮纸昵称胶囊（圆铜版画头像 + 昵称 + 领队·第 N 轮）+ 金渐变得分胶囊 + 采集袋胶囊 + 羊皮纸圆钮
      const pillX = 14;
      const pillY = tb.y + 4;
      const pillW = 146;
      const pillH = 36;
      classicCard(c, pillX, pillY, pillW, pillH, 18, { fill0: '#fcf6e6', fill1: '#f7edd6', shadow: true });
      drawAvatarDisc(c, k, pillX + 3 + 15, pillY + pillH / 2, 15, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : th.paperPath('avatar'), selfName, accentSoft(k), accentDark(k));
      const tx = pillX + 3 + 30 + 6;
      body(c, 11.4, 800);
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, selfName, pillW - 42), tx, pillY + 13);
      body(c, 8, 700);
      c.fillStyle = CL.muted;
      const subTxt = th.has('top.roleRound')
        ? th.t('top.roleRound', { round: v.round })
        : th.t('top.round', { round: v.round });
      c.fillText(ellipsize(c, subTxt, pillW - 42), tx, pillY + 26);
      // 金渐变得分胶囊
      const scX = pillX + pillW + 6;
      const scW = 46;
      const scH = 28;
      const scY = tb.y + 8;
      fillRRon(c, scX, scY + 1.4, scW, scH, 14, 'rgba(50,32,12,.3)');
      const sg = c.createLinearGradient(0, scY, 0, scY + scH);
      sg.addColorStop(0, '#e8cf94');
      sg.addColorStop(1, '#d3b169');
      fillRRon(c, scX, scY, scW, scH, 14, sg);
      strokeRRon(c, scX + 0.5, scY + 0.5, scW - 1, scH - 1, 13.5, '#7a5a2a', 1.1);
      strokeRRon(c, scX + 2, scY + 2, scW - 4, scH - 4, 12, '#f7ecd2', 1.2);
      drawIconOn(c, 'star', scX + 14, scY + scH / 2, 12, '#6b4a2a');
      body(c, 12, 800);
      c.fillStyle = '#3a2a16';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(String(myScore), scX + 22, scY + scH / 2 + 0.4);
      // 采集袋胶囊
      const bgX = scX + scW + 6;
      const bgW = 74;
      const bgH = 26;
      const bgY = tb.y + 9;
      fillRRon(c, bgX, bgY, bgW, bgH, 13, 'rgba(236,220,185,.78)');
      strokeRRon(c, bgX + 0.5, bgY + 0.5, bgW - 1, bgH - 1, 12.5, '#8a6436', 1.1);
      // 小手绘采集袋
      c.save();
      c.strokeStyle = CL.inkDark;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(bgX + 13, bgY + 11, 3.2, Math.PI, 0);
      c.stroke();
      fillRRon(c, bgX + 7, bgY + 10, 12, 10, 2, 'rgba(251,243,223,.9)');
      strokeRRon(c, bgX + 7.4, bgY + 10.4, 11.2, 9.2, 1.8, CL.inkDark, 1);
      c.restore();
      body(c, 8.6, 700);
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const bagTxt = th.t('top.bagLeft', { n: v.bagCount });
      c.fillText(ellipsize(c, bagTxt, bgW - 23), bgX + 22, bgY + bgH / 2 + 0.4);
      hit(api, 'sheet:bag', bgX, bgY, bgW, bgH, () => showToast(th.t('top.bagLeft', { n: v.bagCount })));
      // 聊天圆钮 + 菜单圆钮
      const chatCx = 328;
      const menuCx = 361;
      const btnCy = tb.y + 22;
      const btnR = 14;
      drawCheckBtn(c, k, chatCx, btnCy, btnR, 'chat');
      hit(api, 'sheet:chat', chatCx - btnR, btnCy - btnR, btnR * 2, btnR * 2, () => openChatSheet());
      if (chatUnread > 0) {
        const btxt = String(chatUnread);
        body(c, 8, 800);
        const bw0 = Math.max(15, c.measureText(btxt).width + 7);
        fillRRon(c, chatCx + 7, btnCy - 12, bw0, 15, 3, CL.red);
        strokeRRon(c, chatCx + 7.4, btnCy - 11.6, bw0 - 0.8, 14.2, 2.6, CL.gold, 1);
        c.fillStyle = '#fff2d8';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(btxt, chatCx + 7 + bw0 / 2, btnCy - 4.2);
      }
      drawCheckBtn(c, k, menuCx, btnCy, btnR, 'menu');
      hit(api, 'sheet:menu', menuCx - btnR, btnCy - btnR, btnR * 2, btnR * 2, () => {
        overlay = { kind: 'menu' };
        host.requestRender();
      });
    } else {
      const barH = 30;
      const barY = tb.y + 7;
      drawAvatarDisc(c, k, 24, tb.y + 22, 14, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : th.paperPath('avatar'), selfName, accentSoft(k), accentDark(k));
      // 昵称胶囊
      const nameX = 42;
      const nameW = 88;
      fillRRon(c, nameX, barY, nameW, barH, 15, rgba(k.S, 0.94));
      strokeRRon(c, nameX + 0.7, barY + 0.7, nameW - 1.4, barH - 1.4, 14.3, mixHex(k.MUTED, 18, k.S), 1.2);
      body(c, 11.2, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, selfName, nameW - 16), nameX + 9, barY + 11);
      body(c, 8.2, 700);
      c.fillStyle = k.MUTED;
      c.fillText(ellipsize(c, th.t('top.round', { round: v.round }), nameW - 16), nameX + 9, barY + 22.4);
      // 得分胶囊
      const scX = nameX + nameW + 4;
      const scW = 44;
      fillRRon(c, scX, barY, scW, barH, 15, rgba(k.S, 0.94));
      strokeRRon(c, scX + 0.7, barY + 0.7, scW - 1.4, barH - 1.4, 14.3, mixHex(k.ACCENT, 34, k.S), 1.2);
      drawIconOn(c, 'star', scX + 11, barY + barH / 2, 10, goldColor());
      body(c, 11, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(String(myScore), scX + 18, barY + barH / 2 + 0.4);
      // 布袋余量胶囊
      const bgX = scX + scW + 4;
      const bgW = 44;
      fillRRon(c, bgX, barY, bgW, barH, 15, rgba(k.S, 0.94));
      strokeRRon(c, bgX + 0.7, barY + 0.7, bgW - 1.4, barH - 1.4, 14.3, mixHex(k.MUTED, 18, k.S), 1.2);
      const pouchImg = images[th.paperPath('pouch')];
      if (pouchImg) drawContain(c, pouchImg, bgX + 5, barY + 7, 10, 16);
      else drawIconOn(c, 'layers', bgX + 10, barY + barH / 2, 10, accentDark(k));
      body(c, 10.6, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.fillText(String(v.bagCount), bgX + 18, barY + barH / 2 + 0.4);
      hit(api, 'sheet:bag', bgX, barY, bgW, barH, () => showToast(th.t('top.bagLeft', { n: v.bagCount })));
      // 聊天圆钮 + 菜单圆钮
      const chatCx = 243;
      const menuCx = 268;
      const btnCy = tb.y + 22;
      const btnR = 13.5;
      drawCheckBtn(c, k, chatCx, btnCy, btnR, 'chat');
      hit(api, 'sheet:chat', chatCx - btnR, btnCy - btnR, btnR * 2, btnR * 2, () => openChatSheet());
      if (chatUnread > 0) {
        circle(c, chatCx + 9, btnCy - 9, 7.5, k.DANGER, k.S, 1.4);
        body(c, 8, 900);
        c.fillStyle = '#FFFFFF';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(chatUnread), chatCx + 9, btnCy - 8.6);
      }
      drawCheckBtn(c, k, menuCx, btnCy, btnR, 'menu');
      hit(api, 'sheet:menu', menuCx - btnR, btnCy - btnR, btnR * 2, btnR * 2, () => {
        overlay = { kind: 'menu' };
        host.requestRender();
      });
    }

    /* ---------- 阶段条 PhaseRibbon ---------- */
    let y = tb.y + 44 + 5;
    const rib: Rect = { x: 14, y, w: 362, h: 30 };
    const dotCol = v.activePlayerId ? th.playerColor((v.players.find((p) => p.id === v.activePlayerId) || me).seat) : k.MUTED;
    const pend = me.pending || [];
    const chipW = k.CLASSIC ? 16 : 15;
    const chipH = k.CLASSIC ? 18 : 19;
    const chipGap = 3;
    const showChips = myTurn && (v.phase === 'TOKEN_PLACE' || v.phase === 'TOKEN_TAKE' || v.phase === 'TURN_END');
    const chipsW = showChips && pend.length ? pend.length * chipW + (pend.length - 1) * chipGap : 0;
    const timerOn = myTurn;
    const timerTxt = timerOn ? formatClock(selfSecondsLeft()) : '';
    body(c, 9.6, 900);
    const timerW = timerOn ? c.measureText(timerTxt).width + 22 : 0;
    const rightW = myTurn ? chipsW + (pend.length && timerOn ? 6 : 0) + (timerOn && pend.length ? 0 : timerW) + (timerOn && pend.length ? timerW : 0) : 104;
    const leftMaxW = rib.w - 30 - rightW - (k.CLASSIC ? 18 : 8);
    if (k.CLASSIC) {
      // 经典主题：砖红纸封阶段条（金色内线 + 下唇）；非自己回合改羊皮纸；右侧倒计时/暂存地形片放羊皮纸胶囊
      if (myTurn) {
        fillRRon(c, rib.x, rib.y + 2, rib.w, rib.h, 6, '#5c1e15');
        const rg = c.createLinearGradient(0, rib.y, 0, rib.y + rib.h);
        rg.addColorStop(0, '#b8483a');
        rg.addColorStop(1, '#9a3324');
        fillRRon(c, rib.x, rib.y, rib.w, rib.h, 6, rg);
        strokeRRon(c, rib.x + 0.6, rib.y + 0.6, rib.w - 1.2, rib.h - 1.2, 5.4, 'rgba(92,30,21,.9)', 1);
        strokeRRon(c, rib.x + 1.8, rib.y + 1.6, rib.w - 3.6, rib.h - 3.4, 4.4, 'rgba(233,192,143,.85)', 1);
      } else {
        classicPaperFill(c, rib.x, rib.y, rib.w, rib.h, 6, 6, '#fbf3df', '#f1e6cc');
        strokeRRon(c, rib.x + 0.6, rib.y + 0.6, rib.w - 1.2, rib.h - 1.2, 5.4, '#8a6436', 1.1);
      }
      circle(c, rib.x + 15, rib.y + rib.h / 2, 4.4, myTurn ? 'rgba(255,242,216,.95)' : dotCol, myTurn ? 'rgba(255,242,216,.35)' : rgba(k.S, 0.9), myTurn ? 2 : 1.2);
      body(c, 11.4, 700, kaitiFont());
      c.fillStyle = myTurn ? '#fff2d8' : CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const ribTxt = `${th.t('top.round', { round: v.round })} · ${phaseLabelOf(v, me)}`;
      c.fillText(ellipsize(c, ribTxt, leftMaxW), rib.x + 25, rib.y + rib.h / 2 + 0.4);
      if (myTurn) {
        let rx = rib.x + rib.w - 6;
        if (timerOn) {
          const urgent = selfSecondsLeft() <= 15 && v.phase !== 'TURN_END' && myTurnActive;
          const tw = timerW;
          if (pend.length) {
            rx -= tw;
            drawIconOn(c, 'clock', rx + 6, rib.y + rib.h / 2, 9, urgent ? '#ffd9a0' : '#f7e3b8');
            body(c, 9.6, 800, kaitiFont());
            c.fillStyle = urgent ? '#ffd9a0' : '#fff2d8';
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            c.fillText(timerTxt, rx + 12, rib.y + rib.h / 2 + 0.4);
          } else {
            rx -= tw;
            fillRRon(c, rx, rib.y + 5, tw, rib.h - 10, (rib.h - 10) / 2, urgent ? 'rgba(255,224,214,.96)' : 'rgba(251,243,223,.94)');
            strokeRRon(c, rx + 0.5, rib.y + 5.5, tw - 1, rib.h - 11, (rib.h - 10) / 2 - 0.5, urgent ? CL.red : '#8a6436', 1);
            drawIconOn(c, 'clock', rx + 11, rib.y + rib.h / 2, 9, urgent ? CL.red : CL.inkDark);
            body(c, 9.8, 800, kaitiFont());
            c.fillStyle = urgent ? CL.red : CL.text;
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            c.fillText(timerTxt, rx + 17, rib.y + rib.h / 2 + 0.4);
          }
          rx -= 6;
        }
        if (showChips && pend.length) {
          const padX = 5;
          const pillX = rx - chipsW - padX * 2;
          fillRRon(c, pillX, rib.y + 3.5, chipsW + padX * 2, rib.h - 7, 11, 'rgba(251,243,223,.74)');
          strokeRRon(c, pillX + 0.5, rib.y + 4, chipsW + padX * 2 - 1, rib.h - 8, 10.5, '#8a6436', 1);
          let cxr = pillX + padX;
          for (let i = 0; i < pend.length; i++) {
            const cy0 = rib.y + (rib.h - chipH) / 2;
            const selected = i === Math.min(selIdx, pend.length - 1);
            if (selected) {
              fillRRon(c, cxr - 2, cy0 - 2, chipW + 4, chipH + 4, 5, 'rgba(251,243,223,.96)');
              strokeRRon(c, cxr - 1, cy0 - 1, chipW + 2, chipH + 2, 4, CL.red, 1.6);
            }
            drawTerrainChip(c, drawEnv(k), pend[i], cxr, cy0, chipW, chipH);
            const zi: TapZone = {
              id: `cell:chip:${i}`,
              x: cxr - 2,
              y: cy0 - 3,
              w: chipW + 4,
              h: chipH + 6,
              fn: () => {
                selIdx = i;
                host.requestRender();
              },
            };
            tapZones.push(zi);
            if (DEBUG) debugHits.push({ id: zi.id, x: zi.x, y: zi.y, w: zi.w, h: zi.h });
            cxr += chipW + chipGap;
          }
        }
      } else if (activeName) {
        body(c, 9.8, 700, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        const waitTxt = session.isBotTurn() ? th.t('top.waitingBot', { player: activeName }) : th.t('top.waiting', { player: activeName });
        c.fillText(ellipsize(c, waitTxt, rightW), rib.x + rib.w - 12, rib.y + rib.h / 2 + 0.4);
      }
    } else {
      fillRRon(c, rib.x, rib.y, rib.w, rib.h, 15, myTurn ? accentSoft(k) : mixHex(k.S, 92, k.ALT));
      strokeRRon(c, rib.x + 0.75, rib.y + 0.75, rib.w - 1.5, rib.h - 1.5, 14.25, myTurn ? mixHex(k.ACCENT, 56, k.S) : mixHex(k.MUTED, 22, k.S), myTurn ? 1.7 : 1.3);
      circle(c, rib.x + 15, rib.y + rib.h / 2, 4.6, dotCol, rgba(k.S, 0.9), 1.2);
      body(c, 11.4, 900);
      c.fillStyle = myTurn ? accentDark(k) : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const ribTxt = `${th.t('top.round', { round: v.round })} · ${phaseLabelOf(v, me)}`;
      c.fillText(ellipsize(c, ribTxt, leftMaxW), rib.x + 25, rib.y + rib.h / 2 + 0.4);
      if (myTurn) {
        // 倒计时 + 暂存区地形片从右往左排
        let rx = rib.x + rib.w - 8;
        if (timerOn) {
          const urgent = selfSecondsLeft() <= 15 && v.phase !== 'TURN_END' && myTurnActive;
          const tw = timerW;
          rx -= tw;
          if (pend.length) {
            // 有地形片时只显示紧凑倒计时
            drawIconOn(c, 'clock', rx + 6, rib.y + rib.h / 2, 9, urgent ? k.DANGER : k.MUTED);
            body(c, 9.6, 900);
            c.fillStyle = urgent ? dangerDark(k) : k.MUTED;
            c.textAlign = 'left';
            c.fillText(timerTxt, rx + 12, rib.y + rib.h / 2 + 0.4);
          } else {
            fillRRon(c, rx, rib.y + 5, tw, rib.h - 10, (rib.h - 10) / 2, urgent ? dangerSoft(k) : rgba(k.S, 0.7));
            drawIconOn(c, 'clock', rx + 11, rib.y + rib.h / 2, 9, urgent ? k.DANGER : k.MUTED);
            body(c, 9.8, 900);
            c.fillStyle = urgent ? dangerDark(k) : k.TEXT;
            c.textAlign = 'left';
            c.fillText(timerTxt, rx + 17, rib.y + rib.h / 2 + 0.4);
          }
          rx -= 6;
        }
        if (showChips && pend.length) {
          for (let i = 0; i < pend.length; i++) {
            rx -= chipW;
            const cy0 = rib.y + (rib.h - chipH) / 2;
            const selected = i === Math.min(selIdx, pend.length - 1);
            if (selected) {
              fillRRon(c, rx - 2, cy0 - 2, chipW + 4, chipH + 4, 6, rgba(k.S, 0.95));
              strokeRRon(c, rx - 1.4, cy0 - 1.4, chipW + 2.8, chipH + 2.8, 5.4, k.PRIMARY, 1.6);
            }
            drawTerrainChip(c, drawEnv(k), pend[i], rx, cy0, chipW, chipH);
            const zi: TapZone = {
              id: `cell:chip:${i}`,
              x: rx - 2,
              y: cy0 - 3,
              w: chipW + 4,
              h: chipH + 6,
              fn: () => {
                selIdx = i;
                host.requestRender();
              },
            };
            tapZones.push(zi);
            if (DEBUG) debugHits.push({ id: zi.id, x: zi.x, y: zi.y, w: zi.w, h: zi.h });
            rx -= chipGap;
          }
        }
      } else if (activeName) {
        body(c, 9.8, 800);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        const waitTxt = session.isBotTurn() ? th.t('top.waitingBot', { player: activeName }) : th.t('top.waiting', { player: activeName });
        c.fillText(ellipsize(c, waitTxt, rightW), rib.x + rib.w - 12, rib.y + rib.h / 2 + 0.4);
      }
    }
    y += 34;

    /* ---------- 对手条（3-4 人局） ---------- */
    if (others.length > 1) {
      const strip: Rect = { x: 14, y, w: 362, h: 28 };
      const n = others.length;
      const gap = 5;
      const cw = (strip.w - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const p = others[i];
        const x0 = strip.x + i * (cw + gap);
        const active = v.activePlayerId === p.id;
        const sc = scoreOf(p, side).total;
        if (k.CLASSIC) {
          fillRRon(c, x0, strip.y, cw, strip.h, 14, 'rgba(251,243,223,.82)');
          strokeRRon(c, x0 + 0.6, strip.y + 0.6, cw - 1.2, strip.h - 1.2, 13.4, active ? CL.red : '#8a6436', active ? 1.5 : 1.1);
          if (active) strokeRRon(c, x0 - 0.7, strip.y - 0.7, cw + 1.4, strip.h + 1.4, 14.7, 'rgba(169,60,44,.55)', 1);
          drawAvatarDisc(c, k, x0 + 15, strip.y + 14, 10.5, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
          body(c, 7.6, 800, kaitiFont());
          const unitTxt = th.scoreUnit;
          const scTxt = String(sc);
          const uw = unitTxt ? c.measureText(unitTxt).width + 2 : 0;
          body(c, 11, 800, kaitiFont());
          const sw = c.measureText(scTxt).width;
          body(c, 9.8, 800, kaitiFont());
          c.fillStyle = CL.text;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(ellipsize(c, p.nickname, cw - 34 - sw - uw - 8), x0 + 29, strip.y + 14.4);
          body(c, 11, 800, kaitiFont());
          c.fillStyle = '#9c5226';
          c.textAlign = 'right';
          c.fillText(scTxt, x0 + cw - 8 - uw, strip.y + 14.4);
          if (unitTxt) {
            body(c, 7.4, 700, kaitiFont());
            c.fillStyle = CL.muted;
            c.textAlign = 'right';
            c.fillText(unitTxt, x0 + cw - 7, strip.y + 15);
          }
        } else {
          fillRRon(c, x0, strip.y, cw, strip.h, 14, active ? accentSoft(k) : rgba(k.S, 0.86));
          strokeRRon(c, x0 + 0.7, strip.y + 0.7, cw - 1.4, strip.h - 1.4, 13.3, active ? mixHex(k.ACCENT, 52, k.S) : mixHex(k.MUTED, 18, k.S), active ? 1.6 : 1.2);
          drawAvatarDisc(c, k, x0 + 15, strip.y + 14, 9.5, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
          body(c, 9.8, 900);
          c.fillStyle = k.TEXT;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          const scTxt = `★${sc}`;
          const scW = c.measureText(scTxt).width;
          c.fillText(ellipsize(c, p.nickname, cw - 34 - scW - 8), x0 + 28, strip.y + 14.4);
          c.fillStyle = accentDark(k);
          c.textAlign = 'right';
          c.fillText(scTxt, x0 + cw - 8, strip.y + 14.4);
        }
        hit(api, `sheet:opp:${p.id}`, x0, strip.y, cw, strip.h, () => {
          overlay = { kind: 'opp', playerId: p.id };
          host.requestRender();
        });
      }
      y += 32;
    }

    /* ---------- 明卡行 ---------- */
    const mh: Rect = { x: 14, y, w: 362, h: 18 };
    const mTitle = th.t('market.title');
    const mSubRaw = th.has('market.sub') ? th.t('market.sub', { n: v.market.length }) : th.t('market.sub', { n: v.market.length });
    if (k.CLASSIC) {
      body(c, 11.4, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(mTitle, mh.x, mh.y + 9);
      const tw0 = c.measureText(mTitle).width;
      body(c, 8.6, 600, kaitiFont());
      c.fillStyle = CL.muted;
      c.fillText(mSubRaw, mh.x + tw0 + 6, mh.y + 9.4);
      const lineX = mh.x + tw0 + 6 + c.measureText(mSubRaw).width + 6;
      const lineEnd = others.length === 1 ? mh.x + mh.w - 112 : mh.x + mh.w;
      if (lineEnd > lineX + 6) {
        const lg = c.createLinearGradient(lineX, 0, lineEnd, 0);
        lg.addColorStop(0, CL.line);
        lg.addColorStop(1, 'rgba(177,140,88,0)');
        c.strokeStyle = lg;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(lineX, mh.y + 9.5);
        c.lineTo(lineEnd, mh.y + 9.5);
        c.stroke();
      }
      if (others.length === 1) {
        // 2 人局：对手羊皮纸胶囊放在明卡行标题右侧
        const p = others[0];
        const active = v.activePlayerId === p.id;
        const sc = scoreOf(p, side).total;
        body(c, 9.4, 800, kaitiFont());
        const cw = Math.min(118, Math.max(96, c.measureText(p.nickname).width + 64));
        const x0 = mh.x + mh.w - cw;
        fillRRon(c, x0, mh.y - 3, cw, 24, 12, 'rgba(251,243,223,.84)');
        strokeRRon(c, x0 + 0.6, mh.y - 2.4, cw - 1.2, 22.8, 11.4, active ? CL.red : '#8a6436', active ? 1.5 : 1.1);
        drawAvatarDisc(c, k, x0 + 12, mh.y + 9, 9.5, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
        body(c, 7.6, 700, kaitiFont());
        const unitTxt = th.scoreUnit;
        const uw = unitTxt ? c.measureText(unitTxt).width + 2 : 0;
        body(c, 10.6, 800, kaitiFont());
        const sw = c.measureText(String(sc)).width;
        body(c, 9.6, 800, kaitiFont());
        c.fillStyle = CL.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, p.nickname, cw - 30 - sw - uw - 8), x0 + 24, mh.y + 9.4);
        body(c, 10.6, 800, kaitiFont());
        c.fillStyle = '#9c5226';
        c.textAlign = 'right';
        c.fillText(String(sc), x0 + cw - 7 - uw, mh.y + 9.4);
        if (unitTxt) {
          body(c, 7.2, 700, kaitiFont());
          c.fillStyle = CL.muted;
          c.textAlign = 'right';
          c.fillText(unitTxt, x0 + cw - 6, mh.y + 10);
        }
        hit(api, `sheet:opp:${p.id}`, x0, mh.y - 3, cw, 24, () => {
          overlay = { kind: 'opp', playerId: p.id };
          host.requestRender();
        });
      }
    } else {
      body(c, 11.2, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(mTitle, mh.x, mh.y + 9);
      body(c, 9.6, 700);
      c.fillStyle = k.MUTED;
      c.fillText(mSubRaw, mh.x + c.measureText(mTitle).width + 6, mh.y + 9.4);
      if (others.length === 1) {
        // 2 人局：对手胶囊放在明卡行标题右侧
        const p = others[0];
        const active = v.activePlayerId === p.id;
        const sc = scoreOf(p, side).total;
        const chipTxt = p.nickname;
        body(c, 9.6, 900);
        const cw = Math.min(104, c.measureText(chipTxt).width + 44);
        const x0 = mh.x + mh.w - cw;
        fillRRon(c, x0, mh.y - 2, cw, 22, 11, active ? accentSoft(k) : rgba(k.S, 0.9));
        strokeRRon(c, x0 + 0.7, mh.y - 1.3, cw - 1.4, 20.6, 10.3, active ? mixHex(k.ACCENT, 52, k.S) : mixHex(k.MUTED, 18, k.S), active ? 1.5 : 1.1);
        drawAvatarDisc(c, k, x0 + 11, mh.y + 9, 8, '', p.nickname, th.playerSoft(p.seat), th.playerColor(p.seat));
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.fillText(ellipsize(c, chipTxt, cw - 44), x0 + 22, mh.y + 9.4);
        c.fillStyle = accentDark(k);
        c.textAlign = 'right';
        c.fillText(`★${sc}`, x0 + cw - 7, mh.y + 9.4);
        hit(api, `sheet:opp:${p.id}`, x0, mh.y - 2, cw, 22, () => {
          overlay = { kind: 'opp', playerId: p.id };
          host.requestRender();
        });
      }
    }
    y += 20;
    const marketY = y;
    const cardW = 67;
    const cardH = 113;
    const cardGap = (362 - 5 * cardW) / 4;
    for (let i = 0; i < v.market.length && i < 5; i++) {
      const cardId = v.market[i];
      const cx0 = 14 + i * (cardW + cardGap);
      const canTake = canTakeCardNow(v, me, cardId);
      drawMarketCard(c, k, cx0, marketY, cardW, cardH, cardId, canTake);
      hit(api, `sheet:card:m:${cardId}`, cx0, marketY, cardW, cardH, () => {
        overlay = { kind: 'card', cardId, from: 'market' };
        host.requestRender();
      });
    }
    y = marketY + cardH + 8;

    /* ---------- 底部区域（自下而上排） ---------- */
    const usableBottom = api.layout.usableBottom;
    const footH = 46;
    const footY = usableBottom - 10 - footH;
    const zoneH = 81;
    const zoneLblH = k.CLASSIC ? 0 : 16;
    const zoneY = footY - 8 - zoneH;
    const zoneLblY = zoneY - zoneLblH;
    const handH = 58;
    const handLblH = 16;
    const handY = zoneLblY - 6 - handH;
    const handLblY = handY - handLblH;

    /* ---------- 花园 ---------- */
    const garden: Rect = { x: 12, y, w: 366, h: Math.max(150, handLblY - 6 - y) };
    gardenRect = garden;
    const canPlaceNow = v.phase === 'TOKEN_PLACE' && v.yourTurn && pend.length > 0;
    const selTerr = pend.length ? pend[Math.min(selIdx, pend.length - 1)] : '';
    drawGardenBoard(c, k, {
      side,
      rect: garden,
      player: me,
      staged: me.staged || [],
      interactive: true,
      canPlaceNow,
      selTerr,
      canUndoTap: true,
      cubeTargets: cubeTargetIds,
      zoom,
      pan,
      showCubeTargets: cubeTargets.length > 0,
    });
    // 花园点击（抬起且未拖动才触发）
    zone('cell:garden', garden.x, garden.y, garden.w, garden.h, () => onGardenTap());
    drawZoomButtons(c, k, garden);
    const zcx = garden.x + garden.w - 19;
    const zby = garden.y + garden.h - 19;
    hit(api, 'zoom:minus', zcx - 14, zby - 60 - 14, 28, 28, () => {
      zoom = Math.max(ZOOM_MIN, Math.round((zoom - ZOOM_STEP) * 100) / 100);
      if (zoom <= ZOOM_MIN) {
        zoom = ZOOM_MIN;
        pan = { x: 0, y: 0 };
      }
      clampPan();
      host.requestRender();
    });
    hit(api, 'zoom:plus', zcx - 14, zby - 30 - 14, 28, 28, () => {
      zoom = Math.min(ZOOM_MAX, Math.round((zoom + ZOOM_STEP) * 100) / 100);
      clampPan();
      host.requestRender();
    });
    hit(api, 'zoom:reset', zcx - 14, zby - 14, 28, 28, () => {
      zoom = 1;
      pan = { x: 0, y: 0 };
      host.requestRender();
    });

    /* ---------- 待客栏 ---------- */
    if (k.CLASSIC) {
      body(c, 11.4, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const hTitle = th.t('hand.title');
      c.fillText(hTitle, 16, handLblY + 8);
      const htw = c.measureText(hTitle).width;
      let hlx = 16 + htw + 6;
      if (me.completed.length) {
        body(c, 8.8, 600, kaitiFont());
        c.fillStyle = CL.muted;
        const doneTxt = `${th.t('hand.done')} ${me.completed.length}`;
        c.fillText(doneTxt, hlx, handLblY + 8.4);
        hlx += c.measureText(doneTxt).width + 6;
      }
      const lg = c.createLinearGradient(hlx, 0, 14 + 362, 0);
      lg.addColorStop(0, CL.line);
      lg.addColorStop(1, 'rgba(177,140,88,0)');
      c.strokeStyle = lg;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(hlx, handLblY + 8.5);
      c.lineTo(14 + 362, handLblY + 8.5);
      c.stroke();
    } else {
      body(c, 11.2, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('hand.title'), 16, handLblY + 8);
      if (me.completed.length) {
        body(c, 9.4, 700);
        c.fillStyle = k.MUTED;
        const hw = c.measureText(th.t('hand.title')).width;
        c.fillText(`${th.t('hand.done')} ${me.completed.length}`, 16 + hw + 6, handLblY + 8.4);
      }
    }
    const slotN = HAND_LIMIT;
    const slotGap = 6;
    const slotW = (362 - slotGap * (slotN - 1)) / slotN;
    for (let i = 0; i < slotN; i++) {
      const sx0 = 14 + i * (slotW + slotGap);
      const hc = me.hand[i];
      if (hc) {
        const canPlace = cubeTargets.some((t) => t.cardId === hc.cardId);
        drawHandCard(c, k, sx0, handY, slotW, handH, hc.cardId, hc.cubesLeft, canPlace);
        hit(api, `sheet:card:h:${hc.cardId}`, sx0, handY, slotW, handH, () => {
          overlay = { kind: 'card', cardId: hc.cardId, from: 'hand' };
          host.requestRender();
        });
      } else if (k.CLASSIC) {
        fillRRon(c, sx0, handY, slotW, handH, 4, 'rgba(251,243,223,.3)');
        classicDashed(c, sx0, handY, slotW, handH, 4, 'rgba(143,122,94,.7)', [4, 3], 1.1);
        if (i === me.hand.length) {
          body(c, 16, 700, kaitiFont());
          c.fillStyle = 'rgba(143,122,94,.8)';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('＋', sx0 + slotW / 2, handY + handH / 2);
        }
      } else {
        fillRRon(c, sx0, handY, slotW, handH, 11, rgba(k.S, 0.55));
        c.save();
        c.setLineDash([4, 3]);
        strokeRRon(c, sx0 + 0.75, handY + 0.75, slotW - 1.5, handH - 1.5, 10.25, mixHex(k.MUTED, 28, k.S), 1.3);
        c.restore();
        if (i === me.hand.length) {
          drawIconOn(c, 'plus', sx0 + slotW / 2, handY + handH / 2, 14, mixHex(k.MUTED, 56, k.S));
        }
      }
    }

    /* ---------- 采集区 ---------- */
    const binN = ZONE_IDS.length;
    const binGap = 6;
    const binW = (362 - binGap * (binN - 1)) / binN;
    const canTakeMode = v.yourTurn && v.phase === 'TOKEN_TAKE';
    for (let i = 0; i < binN; i++) {
      const zid = ZONE_IDS[i];
      const toks = v.zones[zid] || [];
      const bx0 = 14 + i * (binW + binGap);
      const takeable = canTakeMode && toks.length === TOKENS_PER_TURN;
      if (k.CLASSIC) {
        // 经典主题：羊皮纸采集卡（可采 → 砖红框外环 + 上浮 2px + 阴影），标签行在卡内顶部：红方签「可采」+ 第 N 区
        const zy = takeable ? zoneY - 2 : zoneY;
        c.save();
        if (takeable) {
          c.shadowColor = 'rgba(0,0,0,.28)';
          c.shadowBlur = 10;
          c.shadowOffsetY = 4;
        }
        classicCard(c, bx0, zy, binW, zoneH, 5, { fill0: '#f6ead0', fill1: '#ead8b2', border: takeable ? CL.red : CL.ink });
        c.restore();
        if (takeable) strokeRRon(c, bx0 - 1.4, zy - 1.4, binW + 2.8, zoneH + 2.8, 6.4, CL.red, 1.5);
        const zlab = th.zoneLabel(zid);
        body(c, 8.6, 800, kaitiFont());
        const zlW = c.measureText(zlab).width;
        if (takeable) {
          const zt = th.t('zone.canTake');
          body(c, 7, 800, kaitiFont());
          const ztW = c.measureText(zt).width + 11;
          const totW = ztW + 3 + zlW;
          const lx = bx0 + (binW - totW) / 2;
          fillRRon(c, lx, zy + 4.2, ztW, 12, 2, CL.red);
          strokeRRon(c, lx + 0.5, zy + 4.7, ztW - 1, 11, 1.6, CL.gold, 0.9);
          body(c, 7, 800, kaitiFont());
          c.fillStyle = '#fff2d8';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(zt, lx + ztW / 2, zy + 10.7);
          body(c, 8.6, 800, kaitiFont());
          c.fillStyle = CL.muted;
          c.textAlign = 'left';
          c.fillText(zlab, lx + ztW + 3, zy + 10.9);
        } else {
          c.fillStyle = CL.muted;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(ellipsize(c, zlab, binW - 6), bx0 + binW / 2, zy + 10.6);
        }
        if (!toks.length) {
          body(c, 9, 700, kaitiFont());
          c.fillStyle = 'rgba(143,122,94,.7)';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(th.t('zone.empty'), bx0 + binW / 2, zy + 42);
        } else {
          const sw = 60;
          const ox = bx0 + (binW - sw) / 2;
          const oy = zy + 15;
          const pos: Array<[number, number]> = [[13, 0], [0, 20], [26, 20]];
          for (let ti = 0; ti < toks.length && ti < 3; ti++) {
            drawTerrainChip(c, drawEnv(k), toks[ti], ox + pos[ti][0], oy + pos[ti][1], 34, 37);
          }
        }
        hit(api, `act:zone:${zid}`, bx0, takeable ? zoneY - 2 : zoneY, binW, takeable ? zoneH + 2 : zoneH, () => onZoneTap(zid));
        continue;
      }
      body(c, 9.2, 900);
      c.fillStyle = canTakeMode && toks.length ? accentDark(k) : k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.zoneLabel(zid), binW - 2), bx0 + 2, zoneLblY + 8);
      c.save();
      if (takeable) {
        c.shadowColor = rgba(k.PRIMARY, 0.35);
        c.shadowBlur = 8;
        c.shadowOffsetY = 2;
      }
      fillRRon(c, bx0, zoneY, binW, zoneH, 13, '#FFFDF9');
      c.restore();
      strokeRRon(c, bx0 + 0.8, zoneY + 0.8, binW - 1.6, zoneH - 1.6, 12.2, takeable ? k.PRIMARY : mixHex(k.MUTED, 20, k.S), takeable ? 1.8 : 1.2);
      if (!toks.length) {
        body(c, 9.2, 700);
        c.fillStyle = mixHex(k.MUTED, 60, k.S);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(th.t('zone.empty'), bx0 + binW / 2, zoneY + zoneH / 2);
      } else {
        const tw = 28;
        const th2 = 34;
        for (let ti = 0; ti < toks.length; ti++) {
          const col = ti % 2;
          const rowI = Math.floor(ti / 2);
          const cntRow0 = Math.min(2, toks.length);
          let x1: number;
          if (rowI === 0) {
            const rowW0 = cntRow0 * tw + (cntRow0 - 1) * 2;
            x1 = bx0 + (binW - rowW0) / 2 + col * (tw + 2);
          } else {
            x1 = bx0 + (binW - tw) / 2;
          }
          const y1 = zoneY + (rowI === 0 ? 6 : 42);
          drawTerrainChip(c, drawEnv(k), toks[ti], x1, y1, tw, th2);
        }
      }
      if (takeable) {
        body(c, 7.8, 900);
        const bt = th.t('zone.canTake');
        const bw = c.measureText(bt).width + 10;
        fillRRon(c, bx0 + binW / 2 - bw / 2, zoneY - 7, bw, 14, 7, k.PRIMARY);
        c.fillStyle = k.ON;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(bt, bx0 + binW / 2, zoneY + 0.2);
      }
      hit(api, `act:zone:${zid}`, bx0, zoneY, binW, zoneH, () => onZoneTap(zid));
    }

    /* ---------- 行动条 ---------- */
    const sideW = k.CLASSIC ? 64 : 56;
    const leftB: Rect = { x: 14, y: footY, w: sideW, h: footH };
    const rightB: Rect = { x: DESIGN_W - 14 - sideW, y: footY, w: sideW, h: footH };
    drawSideBtn(c, k, leftB, 'layers', th.t('game.atlas.btn'));
    hit(api, 'sheet:atlas', leftB.x, leftB.y, leftB.w, leftB.h, () => {
      overlay = { kind: 'atlas' };
      host.requestRender();
    });
    drawSideBtn(c, k, rightB, 'edit', th.has('game.log.btn') ? th.t('game.log.btn') : th.t('game.log.title'));
    hit(api, 'sheet:log', rightB.x, rightB.y, rightB.w, rightB.h, () => {
      overlay = { kind: 'log' };
      logScroll = 0;
      host.requestRender();
    });

    // 中央主按钮：随阶段变化
    const mainX = leftB.x + leftB.w + 8;
    const mainW = rightB.x - 8 - mainX;
    let mainLabel = '';
    let mainSub = '';
    let mainEnabled = false;
    let mainAction: (() => void) | null = null;
    if (!v.yourTurn) {
      mainLabel = gtheme.t('top.waiting', { player: activeName });
      mainEnabled = false;
    } else if (v.phase === 'TOKEN_TAKE') {
      mainLabel = th.t('phase.take');
      mainSub = th.t('game.zoneTake');
      mainEnabled = false;
    } else if (v.phase === 'TOKEN_PLACE') {
      if (pend.length > 0) {
        if ((me.staged || []).length > 0) {
          mainLabel = th.t('game.undo');
          mainSub = th.t('game.stillLeft', { n: pend.length });
          mainEnabled = true;
          mainAction = () => {
            if (act({ type: 'UNDO_TOKEN' })) selIdx = 0;
          };
        } else {
          mainLabel = th.t('phase.place');
          mainSub = th.t('game.placeHint');
          mainEnabled = false;
        }
      } else {
        mainLabel = th.t('game.confirm');
        mainEnabled = (me.staged || []).length > 0;
        mainAction = () => {
          act({ type: 'CONFIRM_PLACEMENT' });
        };
      }
    } else if (v.phase === 'TURN_END') {
      mainLabel = th.t('game.endTurn');
      mainEnabled = true;
      mainAction = () => {
        act({ type: 'END_TURN' });
      };
    }
    drawMainBtn(c, k, mainX, footY, mainW, footH, mainLabel, mainSub, mainEnabled, mainSub ? 14.5 : 15);
    hit(api, 'act:main', mainX, footY, mainW, footH, () => {
      if (mainAction) {
        mainAction();
      } else if (v.yourTurn && v.phase === 'TOKEN_TAKE') {
        showToast(th.t('game.zoneTake'));
      } else if (v.yourTurn && v.phase === 'TOKEN_PLACE' && pend.length > 0 && !(me.staged || []).length) {
        showToast(th.t('game.placeHint'));
      } else if (!v.yourTurn) {
        showToast(th.t('toast.notYourTurn'));
      }
    });

    /* ---------- 托管条 ---------- */
    if (autoPilot) {
      const fy: Rect = { x: 30, y: garden.y + 8, w: 330, h: 30 };
      fillRRon(c, fy.x, fy.y, fy.w, fy.h, 15, rgba(k.TEXT, 0.86));
      body(c, 10.6, 900);
      c.fillStyle = k.S;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const retW = 66;
      c.fillText(ellipsize(c, th.t('auto.banner'), fy.w - retW - 28), fy.x + 14, fy.y + fy.h / 2 + 0.3);
      const rb: Rect = { x: fy.x + fy.w - retW - 4, y: fy.y + 4, w: retW, h: 22 };
      fillRRon(c, rb.x, rb.y, rb.w, rb.h, 11, k.PRIMARY);
      body(c, 9.6, 900);
      c.fillStyle = k.ON;
      c.textAlign = 'center';
      c.fillText(th.t('auto.return'), rb.x + rb.w / 2, rb.y + rb.h / 2 + 0.3);
      hit(api, 'act:resume', rb.x, rb.y, rb.w, rb.h, () => resumeControl());
    }

    /* ---------- 阶段横幅 ---------- */
    if (banner) {
      body(c, 11.2, 900);
      const bt = banner.text;
      const lines = wrapText(c, bt, 300);
      let lw = 0;
      for (const ln of lines) lw = Math.max(lw, c.measureText(ln).width);
      const bw2 = Math.min(330, lw + 32);
      const bh2 = lines.length * 16 + 12;
      const bx = (DESIGN_W - bw2) / 2;
      const by = garden.y + 46;
      fillRRon(c, bx, by, bw2, bh2, 12, rgba(k.PRIMARY, 0.94));
      strokeRRon(c, bx + 0.7, by + 0.7, bw2 - 1.4, bh2 - 1.4, 11.3, rgba('#FFFFFF', 0.5), 1.2);
      c.fillStyle = k.ON;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let ty0 = by + 6;
      for (const ln of lines) {
        c.fillText(ln, DESIGN_W / 2, ty0 + 8);
        ty0 += 16;
      }
    }

    // 弹幕
    drawDanmaku(c, api, k);

    // 抽屉
    if (overlay) drawOverlay(api, k, v, me, others, vx, vy, vw, vh);

    if (toast) drawToast(c, k, toast.msg, api.layout, footY - 8);
    c.restore();
  }

  function drawSideBtn(c: any, k: Tok, r: Rect, icon: string, label: string): void {
    if (k.CLASSIC) {
      const h = 34;
      const y = r.y + (r.h - h) / 2;
      classicGhostBtn(c, r.x, y, r.w, h, h / 2);
      body(c, 10, 800, kaitiFont());
      const tw = c.measureText(label).width;
      const iw = 13;
      const total = iw + 3 + tw;
      const sx = r.x + (r.w - total) / 2;
      drawIconOn(c, icon, sx + iw / 2, y + h / 2, iw, CL.text);
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, label, r.w - iw - 10), sx + iw + 3, y + h / 2 + 0.4);
      return;
    }
    c.save();
    c.shadowColor = rgba(k.TEXT, 0.12);
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    fillRRon(c, r.x, r.y, r.w, r.h, 15, rgba(k.S, 0.96));
    c.restore();
    strokeRRon(c, r.x + 0.8, r.y + 0.8, r.w - 1.6, r.h - 1.6, 14.2, mixHex(k.MUTED, 20, k.S), 1.3);
    drawIconOn(c, icon, r.x + r.w / 2, r.y + 16, 15, k.TEXT);
    body(c, 8.6, 800);
    c.fillStyle = k.MUTED;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, label, r.w - 8), r.x + r.w / 2, r.y + r.h - 10);
  }

  /* ---------- 花园 / 采集区点击 ---------- */

  function onGardenTap(): void {
    if (!boardTap) return;
    const v = session.view;
    const me = v.players.find((p) => p.id === session.selfId);
    if (!me) return;
    const p = lastTapDesign;
    if (!p) return;
    // 找最近的格
    let best: string | null = null;
    let bd = Infinity;
    for (const id of boardTap.ids) {
      const ctr = boardTap.centers[id];
      const d = Math.hypot(p.x - ctr.x, p.y - ctr.y);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    if (!best || bd > boardTap.r * 1.02) return;
    if (!v.yourTurn) {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    const cs: CellSummary = me.board[best] || { top: null, height: 0, cube: false };
    const stagedHere = (me.staged || []).filter((s) => s.cell === best).map((s) => s.terr);
    const ctr = boardTap.centers[best];
    const r = boardTap.r;
    // 点暂放格左上角的 ↺ 徽章 → 撤回该格最后一枚
    if (stagedHere.length) {
      const bx = ctr.x - r * 0.72;
      const by = ctr.y - r * 0.72;
      if (Math.hypot(p.x - bx, p.y - by) <= Math.max(9, r * 0.36)) {
        act({ type: 'UNDO_TOKEN', cell: best });
        return;
      }
    }
    const pend = me.pending || [];
    if (v.phase === 'TOKEN_PLACE' && pend.length > 0) {
      const selTerr = pend[Math.min(selIdx, pend.length - 1)];
      if (cs.cube) {
        showToast(gtheme.errText('CELL_HAS_CUBE'));
        return;
      }
      const stack = stackFromSummary(cs).concat(stagedHere);
      if (habitatCoreInternals.canStackOn(stack, selTerr)) {
        act({ type: 'PLACE_TOKEN', cell: best, terr: selTerr });
        return;
      }
      if (stagedHere.length) {
        act({ type: 'UNDO_TOKEN', cell: best });
        return;
      }
      showToast(gtheme.t('game.stackOn'));
      return;
    }
    if (stagedHere.length) {
      act({ type: 'UNDO_TOKEN', cell: best });
      return;
    }
    if (v.phase === 'TOKEN_TAKE') {
      showToast(gtheme.t('game.zoneTake'));
      return;
    }
    if (v.phase === 'TURN_END') {
      showToast(gtheme.t('game.cellCant'));
      return;
    }
  }

  function onZoneTap(zid: string): void {
    const v = session.view;
    if (!v.yourTurn) {
      showToast(gtheme.t('toast.notYourTurn'));
      return;
    }
    if (v.phase !== 'TOKEN_TAKE') {
      showToast(gtheme.errText('WRONG_PHASE'));
      return;
    }
    const toks = v.zones[zid] || [];
    if (toks.length !== TOKENS_PER_TURN) {
      showToast(gtheme.errText('BAD_ZONE'));
      return;
    }
    if (act({ type: 'TAKE_TOKENS', zone: zid })) selIdx = 0;
  }

  /* ====================================================================== *
   * 结算页
   * ====================================================================== */

  function renderResult(api: GameSlotApi, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    if (k.CLASSIC) {
      renderResultClassic(api, vx, vy, vw, vh);
      return;
    }
    const p = rkOf(api.theme);
    const v = session.view;
    const tb = api.layout.topbar;
    const list: RankingEntry[] = ((session.rankings || (v && v.rankings) || []) as RankingEntry[])
      .slice()
      .sort((a, b) => a.rank - b.rank || (playersSeat(session.players, a.playerId) - playersSeat(session.players, b.playerId)));
    const roundNo = v && typeof v.round === 'number' ? v.round : 0;
    const total = v ? v.players.length : session.players.length;

    /* 背景：主题底图 + 柔光渐变 */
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

    const CX = 18;
    const CW = DESIGN_W - 36;
    const foot = rkFoot(api.layout.usableBottom);

    /* 头部：彩纸屑 + 奖章 + 丝带标题 + 副标题 + 获胜胶囊 */
    const y0 = tb.y + 2;
    const badgeR = 27;
    const badgeCy = y0 + badgeR;
    const ribTop = badgeCy + badgeR + 10;
    const ribH = 38;
    const rtitle = ellipsize(c, th.t('result.title'), CW - 96);
    body(c, 21, 900);
    const bandW = Math.max(186, Math.min(CW, Math.round(c.measureText(rtitle).width) + 84));
    const subCy = ribTop + ribH + 12;
    rkConfetti(c, p, tb.y, Math.max(200, foot.backY - tb.y), { x0: 74, x1: 316, y0: ribTop + ribH - 2, y1: subCy + 22 });
    rkStar(c, 44, y0 + 20, 7.2, mixHex(p.accent, 82, p.accentD));
    rkStar(c, 64, y0 + 42, 4.4, rgba(p.accent, 0.92));
    rkMedallion(c, p, DESIGN_W / 2, badgeCy, badgeR, 'paw');
    rkRibbon(c, p, DESIGN_W / 2, ribTop, bandW, ribH, rtitle);
    body(c, 10.6, 600);
    c.fillStyle = p.muted;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('result.sub', { title: th.gameTitle, n: total, round: roundNo }), CW), DESIGN_W / 2, subCy);

    const myEntry: RankingEntry | undefined = list.find((r) => r.playerId === session.selfId) || list[0];
    const isWin = !!myEntry && myEntry.rank === 1;
    const chips: RkChip[] = [];
    if (isWin) chips.push({ text: th.t('result.win'), kind: 'win' });
    const headerBottom = chips.length ? rkChips(c, p, chips, CX, CW, subCy + 17) : subCy + 9;

    /* 我的绒球/见闻明细面板：6 格地形分 + 动物(物种)卡得分胶囊（最多 2 行） */
    const me = v ? v.players.find((x) => x.id === session.selfId) : null;
    const meD = ((myEntry && myEntry.details) || {}) as Record<string, number>;
    const innerX = CX + 14;
    const innerW = CW - 28;
    const cellH = 44;
    const cellGapY = 6;
    const statLineH = 24;
    const statGapY = 6;
    const cardItems: Array<{ name: string; pts: number; done: boolean }> = [];
    if (me) {
      for (const cid of me.completed) {
        const def = CARD_BY_ID[cid];
        if (def) cardItems.push({ name: th.cardName(cid), pts: def.points[0], done: true });
      }
      for (const hc of me.hand) {
        const def = CARD_BY_ID[hc.cardId];
        if (def) cardItems.push({ name: th.cardName(hc.cardId), pts: def.points[Math.max(0, Math.min(def.points.length - 1, hc.cubesLeft))] || 0, done: false });
      }
    }
    const toStats = (n: number): RkStat[] => cardItems.slice(0, n).map((it) => ({ text: `${it.name} ${it.pts}`, tone: it.done ? 'done' : 'plain' }));
    let statLines: RkStat[][] = [];
    if (cardItems.length) {
      let keepN = Math.min(6, cardItems.length);
      statLines = rkWrapStats(c, toStats(keepN), innerW);
      while (statLines.length > 2 && keepN > 1) {
        keepN -= 1;
        statLines = rkWrapStats(c, toStats(keepN), innerW);
      }
    }
    const hasPanel = !!myEntry;
    const statContentH = statLines.length ? statLines.length * statLineH + (statLines.length - 1) * statGapY : 13;
    const panelH = hasPanel ? 13 + 22 + 8 + (cellH * 2 + cellGapY) + 11 + 1 + 11 + 15 + 6 + statContentH + 13 : 0;

    const fit = rkFit(headerBottom + 6, foot.midBottom, Math.max(1, list.length), panelH);

    /* 排名行 */
    for (let i = 0; i < list.length; i++) {
      const ex = list[i];
      const pl = v ? v.players.find((x) => x.id === ex.playerId) : null;
      const isSelf = ex.playerId === session.selfId;
      const name = session.playerName(ex.playerId) || (pl ? pl.nickname : ex.playerId) || '';
      const seat = pl ? pl.seat : i;
      const avImgPath = isSelf && selfAvatarId ? `images/avatars/${selfAvatarId}.png` : '';
      rkRankRow(c, p, {
        x: CX,
        y: fit.blockTop + i * (fit.rowH + 8),
        w: CW,
        h: fit.rowH,
        rank: ex.rank,
        name,
        isSelf,
        isFirst: ex.rank === 1,
        score: String(ex.score),
        unit: th.scoreUnit,
        sub: th.t('result.rankDetail', { rank: ex.rank, total }),
        tags: isSelf ? [{ text: th.t('result.you'), kind: 'you' }] : [],
        ringSoft: th.playerSoft(seat),
        ringMain: th.playerColor(seat),
        avatar: (cx2: number, cy2: number, r2: number) => drawAvatarDisc(c, k, cx2, cy2, r2, avImgPath, name, th.playerSoft(seat), th.playerColor(seat)),
      });
    }

    /* 我的绒球/见闻明细面板 */
    if (hasPanel && myEntry) {
      const pTop = fit.panelTop;
      rkPanel(c, p, CX, pTop, CW, panelH);
      rkPanelHeader(c, p, innerX, innerW, pTop + 24, th.t('result.detailTitle'), th.t('result.totalLabel'), String(myEntry.score));
      const cells: RkCell[] = [
        { label: th.t('score.tree'), val: String(Number(meD.tree) || 0), dot: th.terrColor('terr_green') },
        { label: th.t('score.mountain'), val: String(Number(meD.mountain) || 0), dot: th.terrColor('terr_grey') },
        { label: th.t('score.field'), val: String(Number(meD.field) || 0), dot: th.terrColor('terr_yellow') },
        { label: th.t('score.building'), val: String(Number(meD.building) || 0), dot: th.terrColor('terr_red') },
        { label: th.t('score.water'), val: String(Number(meD.water) || 0), dot: th.terrColor('terr_blue') },
        { label: th.t('score.animal'), val: String(Number(meD.animal) || 0), dot: th.terrColor('terr_brown') },
      ];
      const cellsTop = pTop + 43;
      rkCells(c, p, innerX, cellsTop, innerW, cells.slice(0, 3), cellH);
      rkCells(c, p, innerX, cellsTop + cellH + cellGapY, innerW, cells.slice(3), cellH);
      const divY = cellsTop + cellH * 2 + cellGapY + 11;
      rkDash(c, p, innerX, divY, innerW);
      body(c, 9.4, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('result.cardsTitle'), innerX, divY + 15);
      const chipsTop = divY + 26;
      if (statLines.length) {
        let cy0 = chipsTop;
        for (const ln of statLines) {
          let cx0 = innerX;
          for (const st of ln) {
            const w0 = rkStatW(c, st);
            rkStatDraw(c, p, cx0, cy0, w0, statLineH, st);
            cx0 += w0 + 5;
          }
          cy0 += statLineH + statGapY;
        }
      } else {
        body(c, 9.2, 700);
        c.fillStyle = p.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(th.t('result.cardsEmpty'), innerX, chipsTop + 8);
      }
    }

    /* 底部：大号再来一局 + 返回大厅 */
    const isGuest = !!onlineSession && !(onlineRoom && onlineRoom.isHost);
    const againLabel = isGuest ? th.t('game.remote.againWait') : th.t('result.again');
    rkBigBtn(c, p, CX, foot.againY, CW, foot.btnH, againLabel, isGuest);
    if (isGuest) hit(api, 'result:again', CX, foot.againY, CW, foot.btnH, () => showToast(th.t('game.remote.againWait')));
    else hit(api, 'result:again', CX, foot.againY, CW, foot.btnH, () => playAgain());
    rkGhostBtn(c, p, CX, foot.backY, CW, foot.backH, th.t('result.back'), 13);
    hit(api, 'result:back', CX, foot.backY, CW, foot.backH, () => {
      if (onlineSession) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  function playersSeat(players: Array<{ id: string; seat: number }>, pid: string): number {
    const p = players.find((x) => x.id === pid);
    return p ? p.seat : 0;
  }

  /* ====================================================================== *
   * 抽屉 / 弹层
   * ====================================================================== */

  function openSheet(api: GameSlotApi, k: Tok, h: number, onClose: () => void, seal = true): number {
    const c = api.ctx;
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    drawScrim(c, k, vx, vy, vw, vh);
    hit(api, 'ov:scrim', vx, vy, vw, vh, onClose);
    const top = DESIGN_H - h;
    drawPanel(c, k, 0, top, DESIGN_W, h, 22, 0);
    if (k.CLASSIC && seal) {
      // 右上角朱红「栖」方印（rotate 3deg）
      c.save();
      c.translate(DESIGN_W - 18 - 15, top - 11 + 15);
      c.rotate((3 * Math.PI) / 180);
      c.shadowColor = 'rgba(0,0,0,.25)';
      c.shadowBlur = 3;
      c.shadowOffsetY = 2;
      fillRRon(c, -15, -15, 30, 30, 4, CL.red);
      c.restore();
      c.save();
      c.translate(DESIGN_W - 18 - 15, top - 11 + 15);
      c.rotate((3 * Math.PI) / 180);
      strokeRRon(c, -14.4, -14.4, 28.8, 28.8, 3.6, CL.gold, 1.5);
      strokeRRon(c, -11.4, -11.4, 22.8, 22.8, 2, CL.redDeep, 1.8);
      body(c, 17, 900, kaitiFont());
      c.fillStyle = k.ON;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('栖', 0, 1);
      c.restore();
    }
    hit(api, 'ov:panel', 0, top, DESIGN_W, h, noop);
    return top;
  }

  function drawSheetHeader(c: any, k: Tok, top: number, title: string, api: GameSlotApi, onClose: () => void): void {
    if (k.CLASSIC) {
      body(c, 14.5, 900, kaitiFont());
      const tw = Math.min(DESIGN_W - 118, c.measureText(title).width + 24);
      const hx = 18;
      const hy = top + 12;
      const hh = 28;
      fillRRon(c, hx, hy, tw, hh, 2, 'rgba(176,106,51,.10)');
      c.fillStyle = CL.red;
      c.fillRect(hx, hy, 3, hh);
      c.strokeStyle = 'rgba(122,77,40,.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(hx + 3, hy + 0.5);
      c.lineTo(hx + tw, hy + 0.5);
      c.moveTo(hx + tw - 0.5, hy);
      c.lineTo(hx + tw - 0.5, hy + hh);
      c.moveTo(hx + 3, hy + hh - 0.5);
      c.lineTo(hx + tw, hy + hh - 0.5);
      c.stroke();
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, title, tw - 20), hx + 11, hy + hh / 2 + 0.5);
      // 方形关闭钮
      const bx = DESIGN_W - 18 - 28;
      fillRRon(c, bx, hy + 1, 28, 28, 4, '#f2e4c7');
      strokeRRon(c, bx + 0.5, hy + 1.5, 27, 27, 3.6, CL.ink, 1.1);
      drawIconOn(c, 'close', bx + 14, hy + 15, 12, CL.inkDark);
      hit(api, 'ov:close', DESIGN_W - 46, top + 8, 32, 32, onClose);
      return;
    }
    body(c, 14.5, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, title, DESIGN_W - 90), 18, top + 24);
    circle(c, DESIGN_W - 30, top + 24, 13, rgba(k.ALT, 0.96), mixHex(k.MUTED, 18, k.S), 1.5);
    drawIconOn(c, 'close', DESIGN_W - 30, top + 24, 12, k.TEXT);
    hit(api, 'ov:close', DESIGN_W - 46, top + 8, 32, 32, onClose);
  }

  function drawOverlay(api: GameSlotApi, k: Tok, v: HabitatPlayerViewData, me: HabitatPlayerView, others: HabitatPlayerView[], vx: number, vy: number, vw: number, vh: number): void {
    const ov = overlay;
    if (!ov) return;
    const c = api.ctx;
    switch (ov.kind) {
      case 'card':
        drawCardSheet(api, k, v, me, ov.cardId, ov.from, vx, vy, vw, vh);
        break;
      case 'chat':
        drawChatSheet(api, k, vx, vy, vw, vh);
        break;
      case 'atlas':
        drawAtlas(api, k);
        break;
      case 'menu':
        drawMenuSheet(api, k, vx, vy, vw, vh);
        break;
      case 'rules':
        drawRulesSheet(api, k, vx, vy, vw, vh);
        break;
      case 'log':
        drawLogSheet(api, k, vx, vy, vw, vh);
        break;
      case 'exit':
        drawExitSheet(api, k, vx, vy, vw, vh);
        break;
      case 'opp': {
        const p = v.players.find((x) => x.id === ov.playerId) || others.find((x) => x.id === ov.playerId);
        if (p) drawOppSheet(api, k, v, p, vx, vy, vw, vh);
        break;
      }
      default:
        break;
    }
  }

  /* ---------- 动物卡详情抽屉 ---------- */

  function drawCardSheet(api: GameSlotApi, k: Tok, v: HabitatPlayerViewData, me: HabitatPlayerView, cardId: string, from: 'market' | 'hand', _vx: number, _vy: number, _vw: number, _vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const def = CARD_BY_ID[cardId];
    if (!def) {
      overlay = null;
      return;
    }
    if (k.CLASSIC) {
      drawCardSheetClassic(api, k, v, me, cardId, def, from);
      return;
    }
    const env = drawEnv(k);
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    const top = openSheet(api, k, 640, close);
    drawSheetHeader(c, k, top, th.t('sheet.title'), api, close);

    // 居中卡面
    const cw = 128;
    const ch = 180;
    drawCardFaceLarge(c, k, (DESIGN_W - cw) / 2, top + 50, cw, ch, cardId);
    // No.XX · 卡名
    body(c, 12.4, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('sheet.noName', { no: String(def.no).padStart(2, '0'), name: th.cardName(cardId) }), 340), DESIGN_W / 2, top + 246);

    // 栖息地面板
    const hx = 16;
    const hy = top + 262;
    const hw = 358;
    const hh = 132;
    fillRRon(c, hx, hy, hw, hh, 16, rgba(k.ALT, 0.62));
    strokeRRon(c, hx + 0.7, hy + 0.7, hw - 1.4, hh - 1.4, 15.3, mixHex(k.ACCENT, 26, k.S), 1.3);
    // 左：大号图案
    const patBox = { x: hx + 6, y: hy + 8, w: 96, h: hh - 16 };
    fillRRon(c, patBox.x, patBox.y, patBox.w, patBox.h, 12, rgba(k.S, 0.9));
    drawPattern(c, env, patternCellsOf(def), patBox.x + 4, patBox.y + 4, patBox.w - 8, patBox.h - 8, { showPaw: true, maxR: 21, pawImg: images[th.pawIcon(PAW_COLOR[def.colorHint] || 'pink')] });
    // 右：说明
    const rx = hx + 108;
    const rw = hw - 116;
    let ry = hy + 8;
    body(c, 10.8, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('sheet.habitat', { n: def.pattern.length }), rw), rx, ry + 6);
    ry += 17;
    // 地形 chips：按 habitat 聚合（同地形同高度计数），带小屋的用 redTop
    const groups: Record<string, { terr: string; h: number; n: number }> = {};
    for (const hcell of def.habitat) {
      const key = `${hcell.terr}|${hcell.h}`;
      if (!groups[key]) groups[key] = { terr: hcell.terr, h: hcell.h, n: 0 };
      groups[key].n += 1;
    }
    let chipX = rx;
    const chipH = 17;
    body(c, 8.6, 800);
    for (const key of Object.keys(groups)) {
      const g = groups[key];
      const isRedTop = g.terr === 'red_top';
      const label = g.n > 1 && !isRedTop
        ? th.t('sheet.chipN', { terr: th.terrLabel(g.terr), h: g.h, n: g.n })
        : isRedTop
          ? th.t('sheet.redTop')
          : th.t('sheet.chip', { terr: th.terrLabel(g.terr), h: g.h });
      const tw = Math.min(rw - 4, c.measureText(label).width + 22);
      if (chipX + tw > rx + rw) {
        chipX = rx;
        ry += chipH + 3;
      }
      fillRRon(c, chipX, ry, tw, chipH, 8.5, rgba(k.S, 0.94));
      strokeRRon(c, chipX + 0.5, ry + 0.5, tw - 1, chipH - 1, 8, mixHex(th.terrColor(g.terr), 40, k.S), 1);
      drawTerrainChip(c, env, isRedTop ? 'terr_red' : g.terr, chipX + 2, ry + 1.5, 12, 14);
      body(c, 8.6, 800);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, label, tw - 22), chipX + 17, ry + chipH / 2 + 0.3);
      chipX += tw + 4;
    }
    ry += chipH + 4;
    // 爪印格说明
    const anchorCell = def.habitat[def.anchor];
    body(c, 8.8, 800);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const homeTxt = `${th.t('sheet.home')}：${th.t('sheet.homeCell', { terr: th.terrLabel(anchorCell.terr), h: anchorCell.h })}`;
    c.fillText(ellipsize(c, homeTxt, rw), rx, ry + 6);
    ry += 14;
    body(c, 8.2, 700);
    c.fillStyle = k.MUTED;
    const noteTexts: string[] = [];
    if (def.pattern.some((p) => p.building)) noteTexts.push(th.t('sheet.buildingNote', { terr: th.terrLabel('terr_red') }));
    noteTexts.push(th.t('sheet.note'));
    for (const nt of noteTexts) {
      const lines = wrapText(c, nt, rw);
      for (const ln of lines.slice(0, 3)) {
        if (ry > hy + hh - 12) break;
        c.fillText(ellipsize(c, ln, rw), rx, ry + 5);
        ry += 11;
      }
    }

    // 三行数据
    const rowsY = top + 404;
    const rowH = 24;
    const handCard = me.hand.find((h) => h.cardId === cardId);
    const cubesLeft = handCard ? handCard.cubesLeft : def.cubes;
    const rows: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: th.t('sheet.homeRow'), value: th.t('sheet.homeCell', { terr: th.terrLabel(anchorCell.terr), h: anchorCell.h }) },
      {
        label: th.t('sheet.paws'),
        value: handCard
          ? cubesLeft > 0
            ? `${th.t('sheet.pawNeed', { n: def.cubes })} · ${th.t('sheet.pawLeft', { n: cubesLeft })}`
            : th.t('sheet.pawDone')
          : th.t('sheet.pawNeed', { n: def.cubes }),
      },
      { label: th.t('sheet.points'), value: def.points.join(' / '), accent: true },
    ];
    for (let i = 0; i < rows.length; i++) {
      const ry0 = rowsY + i * rowH;
      body(c, 9.8, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(rows[i].label, 20, ry0 + rowH / 2);
      body(c, 10.4, 900);
      c.fillStyle = rows[i].accent ? accentDark(k) : k.TEXT;
      c.textAlign = 'right';
      c.fillText(ellipsize(c, rows[i].value, 190), DESIGN_W - 20, ry0 + rowH / 2 + 0.3);
      if (i < rows.length - 1) {
        c.strokeStyle = rgba(k.MUTED, 0.16);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(20, ry0 + rowH);
        c.lineTo(DESIGN_W - 20, ry0 + rowH);
        c.stroke();
      }
    }

    // 底部唯一主按钮
    const btnY = api.layout.usableBottom - 10 - 44;
    if (from === 'market') {
      const canTake = canTakeCardNow(v, me, cardId);
      drawBtn(c, k, 20, btnY, DESIGN_W - 40, 44, th.t('game.takeCard'), 'primary', canTake, 14);
      hit(api, 'act:takeCard', 20, btnY, DESIGN_W - 40, 44, () => {
        if (!v.yourTurn) {
          showToast(th.t('toast.notYourTurn'));
          return;
        }
        if (!canTake) {
          showToast(takeReasonText(v, me, cardId));
          return;
        }
        if (act({ type: 'TAKE_CARD', cardId })) {
          overlay = null;
        }
      });
    } else {
      const pendingStaged = (me.staged || []).length > 0;
      const reason = cubeReasonText(v, me, cardId);
      const can = !pendingStaged && !reason;
      const label = pendingStaged ? th.t('game.waitConfirm') : th.t('game.tryCube');
      drawBtn(c, k, 20, btnY, DESIGN_W - 40, 44, label, 'primary', can, 14);
      hit(api, 'act:placeCube', 20, btnY, DESIGN_W - 40, 44, () => {
        if (!v.yourTurn) {
          showToast(th.t('toast.notYourTurn'));
          return;
        }
        if (pendingStaged) {
          showToast(th.t('game.waitConfirm'));
          return;
        }
        if (reason) {
          showToast(reason);
          return;
        }
        if (act({ type: 'PLACE_CUBE', cardId })) {
          overlay = null;
        }
      });
    }
  }

  /* ---------- 经典主题（自然和弦）· 物种卡详情抽屉：写实图版 + 火漆印 + 虚线栖息条件面板 ---------- */

  function drawCardSheetClassic(api: GameSlotApi, k: Tok, v: HabitatPlayerViewData, me: HabitatPlayerView, cardId: string, def: AnimalCardDef, from: 'market' | 'hand'): void {
    const c = api.ctx;
    const th = gtheme;
    const env = drawEnv(k);
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    const handCard = me.hand.find((h) => h.cardId === cardId);
    const cubesLeft = handCard ? handCard.cubesLeft : def.cubes;
    const filledPaws = handCard ? cubesLeft : def.cubes;
    const pawNote = handCard
      ? cubesLeft > 0
        ? th.t('sheet.pawLeft', { n: cubesLeft })
        : th.t('sheet.pawDone')
      : th.t('sheet.pawNeed', { n: def.cubes });
    const anchorCell = def.habitat[def.anchor];
    const homeTerr = anchorCell.terr === 'red_top' ? 'terr_red' : anchorCell.terr;
    const homeLabelTerr = homeTerr;
    const dotMap: Record<string, string> = {
      terr_grey: '#c9b596',
      terr_blue: '#aebfc7',
      terr_brown: '#c9a784',
      terr_green: '#a9c79e',
      terr_yellow: '#e3cd92',
      terr_red: '#dd9c8e',
    };
    // 栖息条件分组（同地形同高度计数）
    const groups: Record<string, { terr: string; h: number; n: number }> = {};
    for (const hcell of def.habitat) {
      const key = `${hcell.terr}|${hcell.h}`;
      if (!groups[key]) groups[key] = { terr: hcell.terr, h: hcell.h, n: 0 };
      groups[key].n += 1;
    }
    const chipItems: Array<{ terr: string; label: string }> = Object.keys(groups).map((key) => {
      const g = groups[key];
      const isRedTop = g.terr === 'red_top';
      const label = g.n > 1 && !isRedTop
        ? th.t('sheet.chipN', { terr: th.terrLabel(g.terr), h: g.h, n: g.n })
        : isRedTop
          ? th.t('sheet.redTop')
          : th.t('sheet.chip', { terr: th.terrLabel(g.terr), h: g.h });
      return { terr: isRedTop ? 'terr_red' : g.terr, label };
    });
    const hx = 16;
    const hw = DESIGN_W - 32;
    const rw = 222;
    // 量算 chips 换行
    body(c, 10, 900, kaitiFont());
    const chipRows: Array<Array<{ terr: string; label: string; w: number }>> = [];
    let curRow: Array<{ terr: string; label: string; w: number }> = [];
    let curW = 0;
    for (const ch of chipItems) {
      const w = Math.min(rw, c.measureText(ch.label).width + 27);
      if (curRow.length && curW + w > rw) {
        chipRows.push(curRow);
        curRow = [];
        curW = 0;
      }
      curRow.push({ terr: ch.terr, label: ch.label, w });
      curW += w + 4;
    }
    if (curRow.length) chipRows.push(curRow);
    const chipsBlockH = chipRows.length * 18 + Math.max(0, chipRows.length - 1) * 4;
    // 爪印格说明 + 小注
    const homeFull = `${th.t('sheet.home')}：${th.terrLabel(homeLabelTerr)} ${anchorCell.h}层${def.habitat.length > 1 ? `（${th.t('sheet.homeHint')}）` : ''}`;
    body(c, 10.6, 800, kaitiFont());
    const homeLines = wrapText(c, homeFull, rw - 17);
    const noteText = (def.pattern.some((p) => p.building) ? th.t('sheet.buildingNote', { terr: th.terrLabel('terr_red') }) : '') + th.t('sheet.note');
    body(c, 9.3, 600, kaitiFont());
    const noteLines = wrapText(c, noteText, rw);
    const contentH = 18 + 3 + chipsBlockH + 4 + homeLines.length * 15 + 2 + noteLines.length * 13.2;
    const habH = Math.max(104, contentH) + 18;
    const rowsH = 3 * 31 + 2 * 6;
    const btnH = 46;
    const btnY = api.layout.usableBottom - 10 - btnH;
    const above = 50 + 204 + 6 + 23 + 8 + habH + 9 + rowsH + 10;
    let top = btnY - above;
    if (top < 64) top = 64;
    const h = DESIGN_H - top;
    openSheet(api, k, h, close);
    drawSheetHeader(c, k, top, th.t('sheet.title'), api, close);

    // 204×204 写实图版
    const px = (DESIGN_W - 204) / 2;
    const py = top + 50;
    fillRRon(c, px, py, 204, 204, 4, '#f2e4c6');
    c.save();
    rrPathOn(c, px + 2.5, py + 2.5, 199, 199, 3);
    c.clip();
    const pg = c.createLinearGradient(px, py, px + 204, py + 204);
    pg.addColorStop(0, '#f6ecd4');
    pg.addColorStop(1, '#ecdcb9');
    c.fillStyle = pg;
    c.fillRect(px, py, 204, 204);
    const art = images[th.cardArt(def)];
    if (art) {
      const iw = art.width || 1;
      const ih = art.height || 1;
      const sc = Math.max(199 / iw, 199 / ih);
      c.drawImage(art, px + 2.5 + (199 - iw * sc) / 2, py + 2.5 + (199 - ih * sc) / 2, iw * sc, ih * sc);
    } else {
      classicHatch(c, px, py, 204, 204, 4, 0.08);
      drawPattern(c, env, patternCellsOf(def), px + 32, py + 30, 140, 144, { showPaw: true, maxR: 34 });
    }
    c.restore();
    strokeRRon(c, px + 0.7, py + 0.7, 202.6, 202.6, 3.4, CL.ink, 1.4);
    strokeRRon(c, px + 3.2, py + 3.2, 197.6, 197.6, 2.2, '#fbf3df', 1.6);
    strokeRRon(c, px + 5, py + 5, 194, 194, 1.6, 'rgba(176,106,51,.55)', 1.4);
    body(c, 9, 800);
    c.fillStyle = '#7a5a34';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`PLATE · ${String(def.no).padStart(2, '0')}`, px + 9, py + 12);
    classicSeal(c, px + 204 - 8 - 16, py + 204 - 8 - 16, 16, String(def.points[0]), th.scoreUnit);

    // 名称签：● No.XX · 物种名
    const nameY = py + 204 + 6;
    const nameTxt = th.t('sheet.noName', { no: String(def.no).padStart(2, '0'), name: th.cardName(cardId) });
    body(c, 12, 800, kaitiFont());
    const ntw = Math.min(340, c.measureText(nameTxt).width + 36);
    const nx = (DESIGN_W - ntw) / 2;
    fillRRon(c, nx, nameY, ntw, 23, 3, '#f6ead0');
    strokeRRon(c, nx + 0.5, nameY + 0.5, ntw - 1, 22, 2.6, CL.ink, 1);
    circle(c, nx + 12, nameY + 11.5, 3.6, dotMap[homeTerr] || '#c9b596', 'rgba(122,77,40,.5)', 0.8);
    body(c, 12, 800, kaitiFont());
    c.fillStyle = CL.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, nameTxt, ntw - 30), nx + 20, nameY + 12);

    // 栖息条件虚线面板
    const by0 = nameY + 23 + 8;
    fillRRon(c, hx, by0, hw, habH, 6, 'rgba(236,220,185,.55)');
    classicDashed(c, hx, by0, hw, habH, 6, CL.dash, [4, 3], 1.1);
    const patBoxH = Math.max(86, habH - 18);
    drawPattern(c, env, patternCellsOf(def), hx + 10, by0 + (habH - patBoxH) / 2, 104, patBoxH, { showPaw: true, maxR: 22 });
    const rx = hx + 126;
    let yy = by0 + 9;
    // 需拼出 n 格相邻图案（数字砖红加粗）
    const habTxt = th.t('sheet.habitat', { n: def.pattern.length });
    const nStr = String(def.pattern.length);
    const nIdx = habTxt.indexOf(nStr);
    body(c, 13, 800, kaitiFont());
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    if (nIdx >= 0) {
      const pre = habTxt.slice(0, nIdx);
      const suf = habTxt.slice(nIdx + nStr.length);
      let tx0 = rx;
      c.fillStyle = CL.text;
      c.fillText(pre, tx0, yy + 8);
      tx0 += c.measureText(pre).width;
      body(c, 15, 900, kaitiFont());
      c.fillStyle = CL.red;
      c.fillText(nStr, tx0, yy + 8.4);
      tx0 += c.measureText(nStr).width;
      body(c, 13, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.fillText(suf, tx0, yy + 8);
    } else {
      c.fillStyle = CL.text;
      c.fillText(ellipsize(c, habTxt, rw), rx, yy + 8);
    }
    yy += 21;
    // 地形 chips
    for (let ri = 0; ri < chipRows.length; ri++) {
      let cx0 = rx;
      for (const ch of chipRows[ri]) {
        fillRRon(c, cx0, yy, ch.w, 18, 4, '#fbf3df');
        strokeRRon(c, cx0 + 0.5, yy + 0.5, ch.w - 1, 17, 3.6, '#c6a677', 1);
        drawTerrainChip(c, env, ch.terr, cx0 + 2, yy + 1.5, 15, 15);
        body(c, 10, 900, kaitiFont());
        c.fillStyle = CL.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, ch.label, ch.w - 25), cx0 + 19, yy + 9.4);
        cx0 += ch.w + 4;
      }
      yy += ri === chipRows.length - 1 ? 18 : 22;
    }
    yy += 4;
    // 爪印行（爪印图标 + 红字「爪印格」）
    for (let li = 0; li < homeLines.length; li++) {
      let tx0 = rx;
      if (li === 0) {
        drawIconOn(c, 'paw', rx + 6.5, yy + 8, 12, CL.red, true);
        tx0 = rx + 16;
      }
      const line = homeLines[li];
      const parts = line.split('爪印格');
      for (let pi = 0; pi < parts.length; pi++) {
        const seg = parts[pi];
        if (seg) {
          body(c, 10.6, 800, kaitiFont());
          c.fillStyle = CL.text;
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(seg, tx0, yy + 8);
          tx0 += c.measureText(seg).width;
        }
        if (pi < parts.length - 1) {
          body(c, 10.6, 900, kaitiFont());
          c.fillStyle = CL.red;
          c.fillText('爪印格', tx0, yy + 8);
          tx0 += c.measureText('爪印格').width;
        }
      }
      yy += 15;
    }
    yy += 2;
    body(c, 9.3, 600, kaitiFont());
    c.fillStyle = CL.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of noteLines) {
      c.fillText(ln, rx, yy + 7);
      yy += 13.2;
    }

    // 三行虚线数据行
    const rowsY = by0 + habH + 9;
    for (let i = 0; i < 3; i++) {
      const ry0 = rowsY + i * (31 + 6);
      fillRRon(c, 16, ry0, hw, 31, 5, 'rgba(236,220,185,.5)');
      classicDashed(c, 16, ry0, hw, 31, 5, '#b18c58', [4, 3], 1.1);
      const label = i === 0 ? th.t('sheet.homeRow') : i === 1 ? th.t('sheet.paws') : th.t('sheet.points');
      body(c, 11, 700, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, 26, ry0 + 16);
      if (i === 0) {
        const val = `${th.t('sheet.homeCell', { terr: th.terrLabel(homeLabelTerr), h: anchorCell.h })}`;
        body(c, 11, 800, kaitiFont());
        const vw0 = c.measureText(val).width;
        c.fillStyle = CL.text;
        c.textAlign = 'right';
        c.fillText(val, 16 + hw - 10, ry0 + 16);
        drawTerrainChip(c, env, homeTerr, 16 + hw - 10 - vw0 - 21, ry0 + 6.5, 18, 18);
      } else if (i === 1) {
        const dotsW = def.cubes * 15.4 - 2.4;
        body(c, 10.4, 800, kaitiFont());
        const noteW = c.measureText(pawNote).width;
        const startX = 16 + hw - 10 - (dotsW + 6 + noteW);
        classicPawsRow(c, startX, ry0 + 9, def.cubes, filledPaws, 13);
        body(c, 10.4, 800, kaitiFont());
        c.fillStyle = '#9a8573';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(pawNote, startX + dotsW + 6, ry0 + 16);
      } else {
        const val = `${def.points.join(' / ')} ${th.scoreUnit}`;
        body(c, 11.5, 800, kaitiFont());
        c.fillStyle = CL.text;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText(val, 16 + hw - 10, ry0 + 16);
      }
    }

    // 底部通栏按钮
    const fromMarket = from === 'market';
    const pendingStaged = (me.staged || []).length > 0;
    const takeOk = fromMarket ? canTakeCardNow(v, me, cardId) : false;
    const placeReason = fromMarket ? '' : cubeReasonText(v, me, cardId);
    const btnEnabled = fromMarket ? takeOk : !pendingStaged && !placeReason;
    const btnLabel = fromMarket ? th.t('game.takeCard') : pendingStaged ? th.t('game.waitConfirm') : th.t('game.tryCube');
    classicRedBtn(c, 16, btnY, DESIGN_W - 32, btnH, 9, btnEnabled);
    if (btnEnabled) {
      body(c, 14.5, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
    } else {
      body(c, 12.5, 800);
      c.fillStyle = CL.muted;
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, btnLabel, DESIGN_W - 56), DESIGN_W / 2, btnY + btnH / 2 + 0.5);
    const hitId = fromMarket ? 'act:takeCard' : 'act:placeCube';
    hit(api, hitId, 16, btnY, DESIGN_W - 32, btnH, () => {
      if (!v.yourTurn) {
        showToast(th.t('toast.notYourTurn'));
        return;
      }
      if (fromMarket) {
        if (!takeOk) {
          showToast(takeReasonText(v, me, cardId));
          return;
        }
        if (act({ type: 'TAKE_CARD', cardId })) overlay = null;
      } else {
        if (pendingStaged) {
          showToast(th.t('game.waitConfirm'));
          return;
        }
        if (placeReason) {
          showToast(placeReason);
          return;
        }
        if (act({ type: 'PLACE_CUBE', cardId })) overlay = null;
      }
    });
  }

  /* ---------- 经典主题（自然和弦）· 局内聊天抽屉：羊皮纸 + 砖红/羊皮纸气泡 ---------- */

  function drawChatSheetClassic(api: GameSlotApi, k: Tok): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      closeChatInput();
      overlay = null;
      host.requestRender();
    };
    const top = openSheet(api, k, 336, close, false);
    hit(api, 'chat:panel', 0, top, DESIGN_W, 336, noop);
    drawSheetHeader(c, k, top, th.t('game.chat.title'), api, close);
    // 提示行（居中灰小字）
    body(c, 8.4, 600, kaitiFont());
    c.fillStyle = CL.muted;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.chat.hint'), DESIGN_W - 36), DESIGN_W / 2, top + 51);

    // 输入行（靠下，避让 Home 条）
    const inputY = api.layout.usableBottom - 10 - 34;
    const rowH = 34;
    const sendTxt = th.t('game.chat.send');
    body(c, 12, 800, kaitiFont());
    const sendW = Math.max(56, c.measureText(sendTxt).width + 26);
    const sendX = DESIGN_W - 14 - sendW;
    const inputX = 14;
    const inputW = sendX - 8 - inputX;
    const now = Date.now();
    const coolLeft = Math.max(0, Math.ceil((chatCooldownUntil - now) / 1000));
    const hasDraft = chatDraft.trim().length > 0;
    fillRRon(c, inputX, inputY, inputW, rowH, 6, 'rgba(236,220,185,.55)');
    strokeRRon(c, inputX + 0.5, inputY + 0.5, inputW - 1, rowH - 1, 5.5, chatKbOpen ? CL.red : CL.dash, chatKbOpen ? 1.4 : 1.1);
    body(c, 11, 700, kaitiFont());
    c.fillStyle = hasDraft ? CL.text : CL.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, hasDraft ? chatDraft : th.t('game.chat.placeholder'), inputW - 24), inputX + 12, inputY + rowH / 2 + 0.4);
    hit(api, 'chat:input', inputX, inputY, inputW, rowH, () => openChatInput());
    const sendOn = hasDraft && coolLeft <= 0;
    classicRedBtn(c, sendX, inputY, sendW, rowH, 8, sendOn);
    body(c, 12, 800, kaitiFont());
    c.fillStyle = sendOn ? '#fff2d8' : CL.muted;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(sendTxt, sendX + sendW / 2, inputY + rowH / 2 + 0.5);
    hit(api, 'chat:send', sendX, inputY, sendW, rowH, () => {
      if (!chatDraft.trim()) return;
      sendChat();
      host.requestRender();
    });

    // 快捷语一行（6 枚 · 羊皮纸方签）
    const quickY = inputY - 8 - 26;
    const qn = 6;
    const qGap = 4;
    const qw = (DESIGN_W - 28 - qGap * (qn - 1)) / qn;
    const quickEnabled = coolLeft <= 0;
    for (let i = 0; i < qn; i++) {
      const key = `game.chat.quick${i + 1}`;
      const qx = 14 + i * (qw + qGap);
      const qtxt = th.t(key);
      fillRRon(c, qx, quickY, qw, 26, 3, quickEnabled ? '#f6ead0' : 'rgba(230,214,181,.7)');
      strokeRRon(c, qx + 0.5, quickY + 0.5, qw - 1, 25, 2.6, quickEnabled ? CL.ink : '#b79a6c', 1);
      body(c, 8.6, 700, kaitiFont());
      c.fillStyle = quickEnabled ? '#5c3a16' : CL.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, qtxt, qw - 8), qx + qw / 2, quickY + 13.4);
      hit(api, `chat:quick:${i + 1}`, qx, quickY, qw, 26, () => {
        if (!sendChat(qtxt)) return;
        host.requestRender();
      });
    }
    if (coolLeft > 0) {
      body(c, 8.2, 700, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.cool', { n: coolLeft }), DESIGN_W - 16, top + 51);
    }

    // 消息列表
    const listX = 14;
    const listW = DESIGN_W - 28;
    const listTop = top + 64;
    const listBottom = quickY - 6;
    if (!chatLog.length) {
      body(c, 11, 700, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.empty'), DESIGN_W / 2, (listTop + listBottom) / 2);
      return;
    }
    const rowH2 = 42;
    const maxRows = Math.max(1, Math.floor((listBottom - listTop) / rowH2));
    const shown = chatLog.slice(Math.max(0, chatLog.length - maxRows));
    const startY = listTop + Math.max(0, (maxRows - shown.length) * rowH2);
    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const rowTop = startY + i * rowH2;
      const avCy = rowTop + rowH2 - 14 - 2;
      if (m.self) {
        // 自己：右侧砖红纸封气泡 + 右侧头像（名字不显示）
        body(c, 10.2, 800, kaitiFont());
        const textW = Math.min(listW - 76, c.measureText(m.text).width + 22);
        const bx = listX + listW - 28 - 6 - textW;
        const by = avCy - 13;
        fillRRon(c, bx, by, textW, 26, 4, CL.redBot);
        const bg = c.createLinearGradient(0, by, 0, by + 26);
        bg.addColorStop(0, CL.redTop);
        bg.addColorStop(1, CL.redBot);
        fillRRon(c, bx, by, textW, 26, 4, bg);
        strokeRRon(c, bx + 0.5, by + 0.5, textW - 1, 25, 3.5, CL.redEdge, 1.1);
        body(c, 10.2, 800, kaitiFont());
        c.fillStyle = '#fff2d8';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.text, textW - 16), bx + 9, by + 13.6);
        drawAvatarDisc(c, k, listX + listW - 14, avCy, 14, selfAvatarId ? `images/avatars/${selfAvatarId}.png` : th.paperPath('avatar'), selfName, accentSoft(k), accentDark(k));
      } else {
        // 他人：左圆铜版画头像 + 名字 + 羊皮纸气泡
        drawAvatarDisc(c, k, listX + 14, avCy, 14, '', m.name, th.playerSoft(1), th.playerColor(1));
        body(c, 8.2, 800, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.name, 120), listX + 36, rowTop + 5);
        body(c, 10.2, 800, kaitiFont());
        const bw = Math.min(listW - 76, c.measureText(m.text).width + 22);
        const bx = listX + 35;
        const by = avCy - 12;
        fillRRon(c, bx, by, bw, 26, 4, '#fbf3df');
        strokeRRon(c, bx + 0.5, by + 0.5, bw - 1, 25, 3.5, '#c6a677', 1.1);
        body(c, 10.2, 800, kaitiFont());
        c.fillStyle = CL.text;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.text, bw - 16), bx + 9, by + 13.6);
      }
    }
  }

  /* ---------- 局内聊天抽屉 ---------- */

  function drawChatSheet(api: GameSlotApi, k: Tok, _vx: number, _vy: number, _vw: number, _vh: number): void {
    if (k.CLASSIC) {
      drawChatSheetClassic(api, k);
      return;
    }
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      closeChatInput();
      overlay = null;
      host.requestRender();
    };
    const top = openSheet(api, k, 336, close, false);
    hit(api, 'chat:panel', 0, top, DESIGN_W, 336, noop);
    drawSheetHeader(c, k, top, th.t('game.chat.title'), api, close);
    // 提示行
    body(c, 8.4, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.chat.hint'), DESIGN_W - 36), 18, top + 44);

    // 输入行（靠下，避让 Home 条）
    const inputY = api.layout.usableBottom - 10 - 34;
    const rowH = 34;
    body(c, 11.5, 900);
    const sendTxt = th.t('game.chat.send');
    const sendW = Math.max(54, c.measureText(sendTxt).width + 24);
    const sendX = DESIGN_W - 14 - sendW;
    const inputX = 14;
    const inputW = sendX - 8 - inputX;
    const now = Date.now();
    const coolLeft = Math.max(0, Math.ceil((chatCooldownUntil - now) / 1000));
    const hasDraft = chatDraft.trim().length > 0;
    fillRRon(c, inputX, inputY, inputW, rowH, 17, chatKbOpen ? mixHex(k.PRIMARY, 10, k.S) : rgba(k.ALT, 0.96));
    strokeRRon(c, inputX + 0.75, inputY + 0.75, inputW - 1.5, rowH - 1.5, 16.25, chatKbOpen ? mixHex(k.PRIMARY, 56, k.S) : mixHex(k.MUTED, 22, k.S), 1.5);
    body(c, 11.6, 700);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = hasDraft ? k.TEXT : k.MUTED;
    c.fillText(ellipsize(c, hasDraft ? chatDraft : th.t('game.chat.placeholder'), inputW - 24), inputX + 12, inputY + rowH / 2 + 0.4);
    hit(api, 'chat:input', inputX, inputY, inputW, rowH, () => openChatInput());
    drawBtn(c, k, sendX, inputY, sendW, rowH, sendTxt, 'primary', hasDraft && coolLeft <= 0, 11.5);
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
      const key = `game.chat.quick${i + 1}`;
      const qx = 14 + i * (qw + qGap);
      const qtxt = th.t(key);
      fillRRon(c, qx, quickY, qw, 26, 13, quickEnabled ? accentSoft(k) : rgba(k.ALT, 0.6));
      strokeRRon(c, qx + 0.6, quickY + 0.6, qw - 1.2, 26 - 1.2, 12.4, quickEnabled ? mixHex(k.ACCENT, 36, k.S) : mixHex(k.MUTED, 16, k.S), 1.1);
      body(c, 8.4, 800);
      c.fillStyle = quickEnabled ? accentDark(k) : k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, qtxt, qw - 8), qx + qw / 2, quickY + 13.4);
      hit(api, `chat:quick:${i + 1}`, qx, quickY, qw, 26, () => {
        if (!sendChat(qtxt)) return;
        host.requestRender();
      });
    }
    if (coolLeft > 0) {
      body(c, 8.2, 800);
      c.fillStyle = k.MUTED;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.cool', { n: coolLeft }), DESIGN_W - 16, top + 44);
    }

    // 消息列表
    const listX = 14;
    const listW = DESIGN_W - 28;
    const listTop = top + 58;
    const listBottom = quickY - 6;
    body(c, 11, 700);
    if (!chatLog.length) {
      c.fillStyle = k.MUTED;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t('game.chat.empty'), DESIGN_W / 2, (listTop + listBottom) / 2);
      return;
    }
    const rowH2 = 28;
    const maxRows = Math.max(1, Math.floor((listBottom - listTop) / rowH2));
    const shown = chatLog.slice(Math.max(0, chatLog.length - maxRows));
    const startY = listTop + Math.max(0, (maxRows - shown.length) * rowH2);
    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const ry = startY + i * rowH2 + rowH2 / 2;
      if (m.self) {
        body(c, 9.4, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        const textW = Math.min(listW - 80, (() => {
          body(c, 10, 800);
          return c.measureText(m.text).width;
        })() + 20);
        const bx = listX + listW - textW;
        body(c, 9.4, 700);
        c.fillText(selfName, listX + listW - 2, ry - 12);
        fillRRon(c, bx, ry - 9, textW, 20, 10, mixHex(k.PRIMARY, 14, k.S));
        body(c, 10, 800);
        c.fillStyle = k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.text, textW - 14), bx + textW / 2, ry + 1.4);
      } else {
        drawAvatarDisc(c, k, listX + 11, ry, 10, '', m.name, th.playerSoft(1), th.playerColor(1));
        body(c, 9.4, 700);
        c.fillStyle = k.MUTED;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ellipsize(c, m.name, 120), listX + 26, ry - 12);
        body(c, 10, 800);
        const bw = Math.min(listW - 80, c.measureText(m.text).width + 20);
        fillRRon(c, listX + 26, ry - 9, bw, 20, 10, rgba(k.S, 0.98));
        strokeRRon(c, listX + 26.6, ry - 8.4, bw - 1.2, 18.8, 9.4, mixHex(k.ACCENT, 36, k.S), 1.1);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.fillText(ellipsize(c, m.text, bw - 14), listX + 36, ry + 1.4);
      }
    }
  }

  /* ---------- 菜单抽屉 ---------- */

  function drawMenuSheet(api: GameSlotApi, k: Tok, _vx: number, _vy: number, _vw: number, _vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    const rows: Array<{ icon: string; label: string; danger?: boolean; fn: () => void }> = [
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
        label: th.t('game.log.title'),
        fn: () => {
          overlay = { kind: 'log' };
          logScroll = 0;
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
    const top = openSheet(api, k, h, close);
    let y = top + 18;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      fillRRon(c, 18, y, DESIGN_W - 36, rowH, 14, r.danger ? dangerSoft(k) : rgba(k.ALT, 0.86));
      strokeRRon(c, 18.7, y + 0.7, DESIGN_W - 37.4, rowH - 1.4, 13.3, r.danger ? mixHex(k.DANGER, 34, k.S) : mixHex(k.MUTED, 18, k.ALT), 1.3);
      drawIconOn(c, r.icon, 42, y + rowH / 2, 16, r.danger ? dangerDark(k) : k.TEXT);
      body(c, 12.6, 900);
      c.fillStyle = r.danger ? dangerDark(k) : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(r.label, 62, y + rowH / 2 + 0.4);
      drawIconOn(c, 'chevronRight', DESIGN_W - 38, y + rowH / 2, 13, mixHex(k.MUTED, 60, k.S));
      hit(api, `menu:${i}`, 18, y, DESIGN_W - 36, rowH, r.fn);
      y += rowH + 6;
    }
  }

  /* ---------- 规则抽屉（可拖动滚动） ---------- */

  function drawRulesSheet(api: GameSlotApi, k: Tok, _vx: number, _vy: number, _vw: number, _vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      rulesDrag = null;
      overlay = null;
      host.requestRender();
    };
    const h = 560;
    const top = openSheet(api, k, h, close);
    hit(api, 'rules:panel', 0, top, DESIGN_W, h, noop);
    drawSheetHeader(c, k, top, th.t('game.rules.title', { title: th.gameTitle }), api, close);
    const btnY = api.layout.usableBottom - 10 - 42;
    const viewTop = top + 48;
    const viewBottom = btnY - 8;
    const viewH = viewBottom - viewTop;
    const textX = 20;
    const textW = DESIGN_W - 40;
    c.save();
    c.beginPath();
    c.rect(10, viewTop, DESIGN_W - 20, viewH);
    c.clip();
    c.translate(0, -rulesScroll);
    let y = viewTop;
    body(c, 12, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of wrapText(c, th.t('game.rules.body'), textW)) {
      c.fillText(ln, textX, y + 8);
      y += 19;
    }
    y += 8;
    body(c, 10.4, 700);
    c.fillStyle = k.TEXT;
    for (const key of ['game.rules.p1', 'game.rules.p2', 'game.rules.p3', 'game.rules.p4', 'game.rules.p5']) {
      for (const ln of wrapText(c, th.t(key), textW)) {
        c.fillText(ln, textX, y + 8);
        y += 17;
      }
      y += 9;
    }
    rulesMaxScroll = Math.max(0, y - viewTop + 4 - viewH);
    if (rulesScroll > rulesMaxScroll) rulesScroll = rulesMaxScroll;
    if (rulesScroll < 0) rulesScroll = 0;
    c.restore();
    if (rulesMaxScroll > 0) {
      const trackH = viewH - 8;
      const thumbH = Math.max(24, trackH * (viewH / (viewH + rulesMaxScroll)));
      const thumbY = viewTop + 4 + (trackH - thumbH) * (rulesScroll / rulesMaxScroll);
      fillRRon(c, DESIGN_W - 6, viewTop + 4, 3, trackH, 1.5, rgba(k.MUTED, 0.16));
      fillRRon(c, DESIGN_W - 6, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.42));
    }
    drawBtn(c, k, 20, btnY, DESIGN_W - 40, 42, th.t('rules.close'), 'primary', true, 13);
    hit(api, 'rules:close', 20, btnY, DESIGN_W - 40, 42, close);
  }

  /* ---------- 对局记录抽屉 ---------- */

  function logLinesOf(): { lines: string[]; totalH: number } {
    if (logCache && logCache.version === session.stateVersion && logCache.themeId === gtheme.themeId) return { lines: logCache.lines, totalH: logCache.totalH };
    const c = apiMeasureCtx();
    const lines: string[] = [];
    const maxW = DESIGN_W - 52;
    body(c, 10.2, 700);
    const evs = (session.events || []).slice(-80);
    for (const env of evs) {
      if (!env || !env.event) continue;
      const parts: RawLogPart[] = gtheme.formatEvent(env as any, { playerName: (pid) => session.playerName(pid) || pid });
      const text = parts.map((p) => p.text).join('');
      if (!text) continue;
      for (const ln of wrapText(c, text, maxW)) lines.push(ln);
    }
    const totalH = lines.length * 17;
    logCache = { version: session.stateVersion, themeId: gtheme.themeId, lines, totalH };
    return { lines, totalH };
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

  function drawLogSheet(api: GameSlotApi, k: Tok, _vx: number, _vy: number, _vw: number, _vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const close = (): void => {
      logDrag = null;
      overlay = null;
      host.requestRender();
    };
    const h = 520;
    const top = openSheet(api, k, h, close);
    hit(api, 'log:panel', 0, top, DESIGN_W, h, noop);
    drawSheetHeader(c, k, top, th.t('rules.logTitle'), api, close);
    const viewTop = top + 48;
    const viewBottom = api.layout.usableBottom - 12;
    const viewH = viewBottom - viewTop;
    const { lines, totalH } = logLinesOf();
    logMaxScroll = Math.max(0, totalH - viewH + 10);
    if (logScroll > logMaxScroll) logScroll = logMaxScroll;
    if (logScroll < 0) logScroll = 0;
    if (!lines.length) {
      body(c, 11, 700);
      c.fillStyle = k.MUTED;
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
    body(c, 10.2, 700);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = k.TEXT;
    for (let i = 0; i < lines.length; i++) {
      c.fillText(lines[i], 20, viewTop + i * 17 + 9);
    }
    c.restore();
    if (logMaxScroll > 0) {
      const trackH = viewH - 8;
      const thumbH = Math.max(24, trackH * (viewH / (viewH + logMaxScroll)));
      const thumbY = viewTop + 4 + (trackH - thumbH) * (logScroll / logMaxScroll);
      fillRRon(c, DESIGN_W - 6, viewTop + 4, 3, trackH, 1.5, rgba(k.MUTED, 0.16));
      fillRRon(c, DESIGN_W - 6, thumbY, 3, thumbH, 1.5, rgba(k.MUTED, 0.42));
    }
  }

  /* ---------- 离开确认 ---------- */

  function drawExitSheet(api: GameSlotApi, k: Tok, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    drawScrim(c, k, vx, vy, vw, vh);
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    hit(api, 'exit:scrim', vx, vy, vw, vh, close);
    const w = 320;
    body(c, 11.5, 700);
    const bodyText = th.t(onlineSession ? 'game.exit.body' : 'game.exit.bodySolo');
    const bodyLines = wrapText(c, bodyText, w - 44);
    const h = 46 + bodyLines.length * 17 + 16 + 38 + 16;
    const dx = (DESIGN_W - w) / 2;
    const dy = (DESIGN_H - h) / 2 - 12;
    drawPanel(c, k, dx, dy, w, h, 22, 22);
    hit(api, 'exit:panel', dx, dy, w, h, noop);
    body(c, 14, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.exit.title'), dx + w / 2, dy + 28);
    body(c, 11.5, 700);
    c.fillStyle = k.MUTED;
    let ty2 = dy + 46;
    for (const line of bodyLines) {
      c.fillText(line, dx + w / 2, ty2 + 8);
      ty2 += 17;
    }
    const dby = dy + h - 16 - 38;
    const bw2 = (w - 32 - 10) / 2;
    drawBtn(c, k, dx + 16, dby, bw2, 38, th.t('game.exit.stay'), 'ghost', true, 12);
    hit(api, 'exit:stay', dx + 16, dby, bw2, 38, close);
    const leaveLabel = onlineSession ? th.t('game.exit.leave') : th.t('game.exit.leave');
    drawBtn(c, k, dx + 16 + bw2 + 10, dby, bw2, 38, leaveLabel, 'primary', true, 12);
    hit(api, 'exit:go', dx + 16 + bw2 + 10, dby, bw2, 38, () => {
      overlay = null;
      if (onlineSession) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  /* ---------- 对手花园 ---------- */

  function drawOppSheet(api: GameSlotApi, k: Tok, v: HabitatPlayerViewData, p: HabitatPlayerView, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const side = v.boardSide;
    const close = (): void => {
      overlay = null;
      host.requestRender();
    };
    const h = 500;
    const top = openSheet(api, k, h, close);
    hit(api, 'opp:panel', 0, top, DESIGN_W, h, noop);
    drawSheetHeader(c, k, top, th.t('opp.title', { player: p.nickname }), api, close);
    // 信息行
    const sc = scoreOf(p, side);
    body(c, 9.6, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('opp.stats'), 18, top + 46);
    drawTagChip(c, k, DESIGN_W - 18 - 58, top + 46, th.t('result.score', { n: sc.total, unit: th.scoreUnit }), true, 9.4);
    const botTag = session.isBot(p.id);
    if (botTag) drawTagChip(c, k, DESIGN_W - 18 - 58 - 44, top + 46, th.t('game.room.bot'), false, 8.8);
    // 小号棋盘
    const rect: Rect = { x: 14, y: top + 62, w: DESIGN_W - 28, h: 236 };
    drawGardenBoard(c, k, {
      side,
      rect,
      player: p,
      staged: [],
      interactive: false,
      canPlaceNow: false,
      selTerr: '',
      canUndoTap: false,
      cubeTargets: [],
      zoom: 1,
      pan: { x: 0, y: 0 },
      showCubeTargets: false,
    });
    boardTap = null;
    // 待客栏 / 已完成
    let y = rect.y + rect.h + 10;
    body(c, 10, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('hand.title'), 18, y + 6);
    y += 16;
    if (!p.hand.length) {
      body(c, 9.6, 700);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('opp.handEmpty'), 18, y + 8);
      y += 22;
    } else {
      let cx0 = 16;
      for (const hc of p.hand) {
        const def = CARD_BY_ID[hc.cardId];
        const name = th.cardName(hc.cardId);
        const label = `${name} ×${hc.cubesLeft}`;
        body(c, 9, 800);
        const w0 = c.measureText(label).width + 16;
        if (cx0 + w0 > DESIGN_W - 16) break;
        fillRRon(c, cx0, y, w0, 20, 10, rgba(k.ALT, 0.86));
        strokeRRon(c, cx0 + 0.5, y + 0.5, w0 - 1, 19, 9.5, mixHex(k.MUTED, 22, k.S), 1);
        c.fillStyle = k.TEXT;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(label, cx0 + 8, y + 10.4);
        cx0 += w0 + 5;
        void def;
      }
      y += 26;
    }
    body(c, 10, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(th.t('opp.completed'), 18, y + 6);
    y += 16;
    if (!p.completed.length) {
      body(c, 9.6, 700);
      c.fillStyle = k.MUTED;
      c.fillText(th.t('opp.doneEmpty'), 18, y + 8);
    } else {
      let cx0 = 16;
      for (const cid of p.completed) {
        const label = th.cardName(cid);
        body(c, 9, 800);
        const w0 = c.measureText(label).width + 16;
        if (cx0 + w0 > DESIGN_W - 16) break;
        fillRRon(c, cx0, y, w0, 20, 10, successSoft(k));
        c.fillStyle = successDark(k);
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(label, cx0 + 8, y + 10.4);
        cx0 += w0 + 5;
      }
    }
    const btnY = api.layout.usableBottom - 10 - 40;
    drawBtn(c, k, 20, btnY, DESIGN_W - 40, 40, th.t('opp.back'), 'ghost', true, 12.2);
    hit(api, 'opp:back', 20, btnY, DESIGN_W - 40, 40, close);
  }

  /* ---------- 图鉴（整页） ---------- */

  function drawAtlas(api: GameSlotApi, k: Tok): void {
    const c = api.ctx;
    const th = gtheme;
    const env = drawEnv(k);
    if (k.CLASSIC) {
      drawAtlasClassic(api, k);
      return;
    }
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    // 整页：底色 + 轻纹理
    c.fillStyle = k.S;
    c.fillRect(vx, vy, vw, vh);
    const bg = images[th.backgroundPath()];
    if (bg) {
      c.save();
      c.globalAlpha = 0.5;
      drawCoverOn(c, bg, vx, vy, vw, vh);
      c.restore();
    }
    hit(api, 'ov:scrim', vx, vy, vw, vh, noop);
    const tb = api.layout.topbar;
    drawBackCircle(c, k, tb.y, api, 'atlas:back', () => {
      overlay = null;
      host.requestRender();
    });
    body(c, 17, 900);
    c.fillStyle = k.TEXT;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.atlas.title'), 260), 54, tb.y + 16);
    body(c, 9.6, 700);
    c.fillStyle = k.MUTED;
    c.fillText(ellipsize(c, th.t('game.atlas.sub'), DESIGN_W - 60), 54, tb.y + 33);
    const CX = 14;
    const CW = DESIGN_W - 28;
    let y = tb.y + 46;
    // 六种地形 2×3
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(th.t('game.atlas.terr'), 18, y + 8);
    y += 20;
    const colW = (CW - 8) / 2;
    const colH = 62;
    for (let i = 0; i < TERR_IDS.length; i++) {
      const terr = TERR_IDS[i];
      const col = i % 2;
      const rowI = Math.floor(i / 2);
      const x0 = CX + col * (colW + 8);
      const y0 = y + rowI * (colH + 6);
      fillRRon(c, x0, y0, colW, colH, 13, rgba(k.S, 0.86));
      strokeRRon(c, x0 + 0.6, y0 + 0.6, colW - 1.2, colH - 1.2, 12.4, mixHex(k.MUTED, 20, k.S), 1.1);
      drawTerrainChip(c, env, terr, x0 + 6, y0 + 6, 26, 30);
      body(c, 10, 900);
      c.fillStyle = k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.terrLabel(terr), colW - 44), x0 + 36, y0 + 13);
      body(c, 8, 700);
      c.fillStyle = k.MUTED;
      const lines = wrapText(c, th.t(`game.atlas.terr.${terr.replace('terr_', '')}`), colW - 44);
      let ly = y0 + 24;
      for (const ln of lines.slice(0, 3)) {
        c.fillText(ellipsize(c, ln, colW - 44), x0 + 36, ly);
        ly += 10.5;
      }
    }
    y += 3 * (colH + 6) + 6;
    // 五个采集区
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(th.t('game.atlas.zones'), 18, y + 8);
    y += 18;
    const binN = ZONE_IDS.length;
    const gap = 6;
    const bw = (CW - gap * (binN - 1)) / binN;
    for (let i = 0; i < binN; i++) {
      fillRRon(c, CX + i * (bw + gap), y, bw, 46, 11, rgba(k.S, 0.84));
      strokeRRon(c, CX + i * (bw + gap) + 0.6, y + 0.6, bw - 1.2, 45, 10.4, mixHex(k.PRIMARY, 26, k.S), 1.2);
      body(c, 8.4, 900);
      c.fillStyle = accentDark(k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t(`zone.${i + 1}`), CX + i * (bw + gap) + bw / 2, y + 34);
      // 3 枚小地形片（三色示意）
      const demo: string[] = [TERR_IDS[(i * 2) % 6], TERR_IDS[(i * 2 + 1) % 6], TERR_IDS[(i * 2 + 2) % 6]];
      for (let ti = 0; ti < 3; ti++) {
        drawTerrainChip(c, env, demo[ti], CX + i * (bw + gap) + 6 + ti * 18, y + 6, 17, 20);
      }
    }
    y += 46 + 10;
    // 八种动物卡图版
    body(c, 11, 900);
    c.fillStyle = accentDark(k);
    c.textAlign = 'left';
    c.fillText(th.t('game.atlas.cards'), 18, y + 8);
    y += 18;
    const artNames = ['cat', 'rabbit', 'squirrel', 'fox', 'bear', 'hedgehog', 'duck', 'bunny'];
    const pool = th.habitatAssets.cardArtPool || {};
    const tiles = 4;
    const tileGap = 6;
    const tileW = (CW - tileGap * (tiles - 1)) / tiles;
    const tileH = 62;
    for (let i = 0; i < artNames.length; i++) {
      const col = i % tiles;
      const rowI = Math.floor(i / tiles);
      const x0 = CX + col * (tileW + tileGap);
      const y0 = y + rowI * (tileH + tileGap);
      fillRRon(c, x0, y0, tileW, tileH, 11, rgba(k.S, 0.86));
      strokeRRon(c, x0 + 0.6, y0 + 0.6, tileW - 1.2, tileH - 1.2, 10.4, mixHex(k.MUTED, 20, k.S), 1.1);
      const img = images[pool[artNames[i]]];
      if (img) drawContain(c, img, x0 + 4, y0 + 3, tileW - 8, tileH - 8);
    }
    y += 2 * (tileH + tileGap);
    // 动物卡规则说明
    body(c, 8.4, 700);
    c.fillStyle = k.MUTED;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const ln of wrapText(c, th.t('game.atlas.cardRule'), CW - 8).slice(0, 3)) {
      if (y + 8 > api.layout.usableBottom) break;
      c.fillText(ln, CX + 4, y + 8);
      y += 11;
    }
  }

  /* ---------- 经典主题（自然和弦）· 荒野图谱整页 ---------- */

  function drawAtlasClassic(api: GameSlotApi, k: Tok): void {
    const c = api.ctx;
    const th = gtheme;
    const env = drawEnv(k);
    const vp = host.getViewport();
    const f = api.layout.frame;
    const vx = -f.ox / f.s;
    const vy = -f.oy / f.s;
    const vw = vp.width / f.s;
    const vh = vp.height / f.s;
    // 深青书壳 + 羊皮纸整页
    const bg = images[th.backgroundPath()];
    if (bg) drawCoverOn(c, bg, vx, vy, vw, vh);
    else {
      c.fillStyle = '#1d383a';
      c.fillRect(vx, vy, vw, vh);
    }
    hit(api, 'ov:scrim', vx, vy, vw, vh, noop);
    const tb = api.layout.topbar;
    drawBackCircle(c, k, tb.y, api, 'atlas:back', () => {
      overlay = null;
      host.requestRender();
    });
    const CX = 14;
    const CW = DESIGN_W - 28;
    // 标题 + 副题 + 右侧砖红「图 谱」方签
    body(c, 19, 800, kaitiFont());
    c.fillStyle = CL.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('game.atlas.title'), 270), 52, tb.y + 15);
    body(c, 8.5, 600, kaitiFont());
    c.fillStyle = CL.muted;
    c.fillText(ellipsize(c, th.t('game.atlas.sub'), 288), 52, tb.y + 31);
    if (th.has('game.atlas.flag')) {
      const flag = th.t('game.atlas.flag');
      body(c, 8.6, 800, kaitiFont());
      const fw = c.measureText(flag).width + 16;
      const fx = DESIGN_W - 14 - fw;
      const fy = tb.y + 7;
      fillRRon(c, fx, fy, fw, 20, 3, CL.red);
      strokeRRon(c, fx + 0.5, fy + 0.5, fw - 1, 19, 2.6, CL.gold, 1);
      body(c, 8.6, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(flag, fx + fw / 2, fy + 10.6);
    }
    let y = tb.y + 44;
    const secHead = (num: string, title: string, cntKey: string): void => {
      fillRRon(c, CX, y + 2, 16, 16, 3, CL.red);
      strokeRRon(c, CX + 0.5, y + 2.5, 15, 15, 2.6, CL.gold, 0.9);
      body(c, 8.5, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(num, CX + 8, y + 10.4);
      body(c, 10.6, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(title, CX + 21, y + 10.2);
      const tw0 = c.measureText(title).width;
      body(c, 8.2, 600, kaitiFont());
      const cnt = th.has(cntKey) ? th.t(cntKey) : '';
      const cntW = cnt ? c.measureText(cnt).width : 0;
      const lx0 = CX + 21 + tw0 + 6;
      const lx1 = CX + CW - (cnt ? cntW + 6 : 0);
      if (lx1 > lx0 + 4) {
        const lg = c.createLinearGradient(lx0, 0, lx1, 0);
        lg.addColorStop(0, CL.line);
        lg.addColorStop(1, 'rgba(177,140,88,0)');
        c.strokeStyle = lg;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(lx0, y + 10.5);
        c.lineTo(lx1, y + 10.5);
        c.stroke();
      }
      if (cnt) {
        body(c, 8.2, 600, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'right';
        c.fillText(cnt, CX + CW, y + 10.4);
      }
      y += 21;
    };

    // 1) 六种地形区：3 列 × 2 行
    secHead('1', th.t('game.atlas.terr'), 'game.atlas.cnt1');
    const tGap = 7;
    const tW = (CW - tGap * 2) / 3;
    const tH = 100;
    for (let i = 0; i < TERR_IDS.length; i++) {
      const terr = TERR_IDS[i];
      const key = terr.replace('terr_', '');
      const col = i % 3;
      const rowI = Math.floor(i / 3);
      const x0 = CX + col * (tW + tGap);
      const y0 = y + rowI * (tH + tGap);
      classicCard(c, x0, y0, tW, tH, 5, { fill0: '#fcf5e4', fill1: '#f2e4c6' });
      drawTerrainHex(c, env, terr, x0 + tW / 2, y0 + 36, 30);
      body(c, 10.8, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.terrLabel(terr), tW - 10), x0 + tW / 2, y0 + 78);
      // 行：砖红小方签短名 + 规则小字
      body(c, 8, 800, kaitiFont());
      const shortTxt = th.terrShort(terr);
      const sw0 = c.measureText(shortTxt).width + 8;
      const ruleTxt = th.has(`game.atlas.rule.${key}`)
        ? th.t(`game.atlas.rule.${key}`)
        : th.t(`game.atlas.terr.${key}`);
      body(c, 7.8, 600, kaitiFont());
      const rwMax = tW - 14 - sw0 - 4;
      const rTxt = ellipsize(c, ruleTxt, rwMax);
      const rw0 = c.measureText(rTxt).width;
      const totalW0 = sw0 + 4 + rw0;
      const rx0 = x0 + (tW - totalW0) / 2;
      fillRRon(c, rx0, y0 + 86, sw0, 11.5, 2, CL.red);
      body(c, 7.8, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(shortTxt, rx0 + sw0 / 2, y0 + 92.2);
      body(c, 7.8, 600, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'left';
      c.fillText(rTxt, rx0 + sw0 + 4, y0 + 92.4);
    }
    y += 2 * tH + tGap + 8;

    // 2) 五个采集区
    secHead('2', th.t('game.atlas.zones'), 'game.atlas.cnt2');
    const zGap = 5;
    const zN = ZONE_IDS.length;
    const zW = (CW - zGap * (zN - 1)) / zN;
    const zH = 62;
    const ZDEMO: string[][] = [
      ['terr_grey', 'terr_blue', 'terr_yellow'],
      ['terr_brown', 'terr_green', 'terr_red'],
      ['terr_grey', 'terr_green', 'terr_green'],
      ['terr_blue', 'terr_yellow', 'terr_brown'],
      ['terr_brown', 'terr_brown', 'terr_yellow'],
    ];
    for (let i = 0; i < zN; i++) {
      const x0 = CX + i * (zW + zGap);
      classicCard(c, x0, y, zW, zH, 4, { fill0: '#f6ead0', fill1: '#ead8b2', border: i === 0 ? CL.red : CL.ink });
      if (i === 0) strokeRRon(c, x0 - 1.3, y - 1.3, zW + 2.6, zH + 2.6, 5.2, CL.red, 1.4);
      const ox = x0 + (zW - 44) / 2;
      const oy = y + 5;
      const toks = ZDEMO[i] || [];
      const zpos: Array<[number, number]> = [[10, 0], [0, 14], [21, 14]];
      for (let ti = 0; ti < toks.length && ti < 3; ti++) {
        drawTerrainChip(c, env, toks[ti], ox + zpos[ti][0], oy + zpos[ti][1], 23, 26);
      }
      body(c, 8.4, 800, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(th.t(`zone.${i + 1}`), x0 + zW / 2, y + 52);
    }
    y += zH + 8;

    // 3) 物种卡图版 · 8 张：4 列 × 2 行
    secHead('3', th.t('game.atlas.cards'), 'game.atlas.cnt3');
    const ATLAS_CARD_IDS = ['card_05', 'card_07', 'card_09', 'card_12', 'card_16', 'card_20', 'card_26', 'card_31'];
    const cGap = 6;
    const aW = (CW - cGap * 3) / 4;
    const aH = 102;
    for (let i = 0; i < ATLAS_CARD_IDS.length; i++) {
      const cid = ATLAS_CARD_IDS[i];
      const def = CARD_BY_ID[cid];
      const col = i % 4;
      const rowI = Math.floor(i / 4);
      const x0 = CX + col * (aW + cGap);
      const y0 = y + rowI * (aH + cGap);
      classicCard(c, x0, y0, aW, aH, 4, { fill0: '#fcf5e4', fill1: '#f2e4c6' });
      if (!def) continue;
      // 图版
      const ax = x0 + 3;
      const ay = y0 + 3;
      const aw = aW - 6;
      const ah = 48;
      fillRRon(c, ax, ay, aw, ah, 3, '#f2e4c6');
      const art = images[th.cardArt(def)];
      if (art) drawRoundCover(c, art, ax, ay, aw, ah, 3, 0.5);
      else drawHatchRect(c, ax, ay, aw, ah, 3);
      // 右上砖红分数角标（★ + 分值）
      const ptTxt = String(def.points[0]);
      body(c, 9.4, 800, kaitiFont());
      const pw0 = Math.max(21, c.measureText(ptTxt).width + 17);
      const px0 = x0 + aW - 2 - pw0;
      const py0 = y0 + 2;
      fillRRon(c, px0, py0, pw0, 15, 3, CL.red);
      strokeRRon(c, px0 + 0.5, py0 + 0.5, pw0 - 1, 14, 2.5, CL.gold, 1);
      drawIconOn(c, 'star', px0 + 8, py0 + 7.6, 8, '#fff2d8');
      body(c, 9.4, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(ptTxt, px0 + 13, py0 + 8.2);
      // 名称
      body(c, 9.8, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, th.cardName(cid), aW - 8), x0 + aW / 2, y0 + 62);
      // 图案小六边形
      const pat = def.pattern;
      const n = pat.length;
      const mw = 9.4;
      const gapM = 1.4;
      const rowW = n * mw + Math.max(0, n - 1) * gapM;
      const pStartX = x0 + (aW - rowW) / 2;
      for (let pi = 0; pi < n; pi++) {
        const pc = pat[pi];
        const tName = pc.building ? 'terr_red' : pc.terr;
        drawTerrainHex(c, env, tName, pStartX + pi * (mw + gapM) + mw / 2, y0 + 79, 4.6);
      }
      // 爪印（标本针）数点
      const dotsN = def.cubes;
      const dgap = 3.2;
      const dRowW = dotsN * 5 + Math.max(0, dotsN - 1) * dgap;
      const dStart = x0 + (aW - dRowW) / 2;
      for (let di = 0; di < dotsN; di++) {
        circle(c, dStart + di * (5 + dgap) + 2.5, y0 + 92, 2.4, CL.red);
      }
    }
    y += 2 * aH + cGap + 8;

    // 图例
    const legY = api.layout.usableBottom - 14;
    const legends: Array<{ color: string; text: string; round: boolean }> = [
      { color: CL.green, text: th.has('game.atlas.legend1') ? th.t('game.atlas.legend1') : '', round: false },
      { color: '#e08a2e', text: th.has('game.atlas.legend2') ? th.t('game.atlas.legend2') : '', round: false },
      { color: CL.red, text: th.has('game.atlas.legend3') ? th.t('game.atlas.legend3') : '', round: true },
    ].filter((it) => !!it.text);
    if (legends.length) {
      body(c, 8.4, 600, kaitiFont());
      const gapL = 10;
      const ws = legends.map((it) => 10 + c.measureText(it.text).width);
      const totalL = ws.reduce((a, b) => a + b, 0) + gapL * (legends.length - 1);
      let lx = (DESIGN_W - totalL) / 2;
      for (let i = 0; i < legends.length; i++) {
        const it = legends[i];
        if (it.round) circle(c, lx + 4, legY, 3.6, it.color);
        else fillRRon(c, lx + 0.5, legY - 3.5, 7.5, 7.5, 2, it.color);
        body(c, 8.4, 600, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(it.text, lx + 10, legY + 0.4);
        lx += ws[i] + gapL;
      }
    }
    void y;
  }

  /* ---------- 经典主题（自然和弦）· 结算页 ---------- */

  function drawStatGlyph(c: any, kind: string, cx: number, cy: number, s: number, color: string): void {
    if (kind === 'animal') {
      drawIconOn(c, 'paw', cx, cy, s * 1.2, color, true);
      return;
    }
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = Math.max(1.2, s * 0.14);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    switch (kind) {
      case 'tree': {
        // 松树：两层三角 + 树干
        c.moveTo(cx, cy - s * 0.55);
        c.lineTo(cx - s * 0.34, cy - s * 0.02);
        c.lineTo(cx - s * 0.13, cy - s * 0.02);
        c.lineTo(cx - s * 0.44, cy + s * 0.36);
        c.lineTo(cx + s * 0.44, cy + s * 0.36);
        c.lineTo(cx + s * 0.13, cy - s * 0.02);
        c.lineTo(cx + s * 0.34, cy - s * 0.02);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.moveTo(cx, cy + s * 0.36);
        c.lineTo(cx, cy + s * 0.56);
        c.stroke();
        break;
      }
      case 'mountain': {
        c.moveTo(cx - s * 0.56, cy + s * 0.4);
        c.lineTo(cx - s * 0.1, cy - s * 0.4);
        c.lineTo(cx + s * 0.1, cy - s * 0.02);
        c.lineTo(cx + s * 0.26, cy - s * 0.28);
        c.lineTo(cx + s * 0.56, cy + s * 0.4);
        c.closePath();
        c.stroke();
        break;
      }
      case 'field': {
        // 嫩芽：茎 + 两叶
        c.moveTo(cx, cy + s * 0.5);
        c.lineTo(cx, cy - s * 0.05);
        c.stroke();
        c.beginPath();
        c.moveTo(cx, cy + s * 0.12);
        c.quadraticCurveTo(cx - s * 0.46, cy + s * 0.1, cx - s * 0.42, cy - s * 0.22);
        c.quadraticCurveTo(cx - s * 0.14, cy - s * 0.2, cx, cy + s * 0.12);
        c.stroke();
        c.beginPath();
        c.moveTo(cx, cy - s * 0.08);
        c.quadraticCurveTo(cx + s * 0.44, cy - s * 0.14, cx + s * 0.4, cy - s * 0.46);
        c.quadraticCurveTo(cx + s * 0.12, cy - s * 0.44, cx, cy - s * 0.08);
        c.stroke();
        break;
      }
      case 'building': {
        c.moveTo(cx - s * 0.42, cy + s * 0.42);
        c.lineTo(cx - s * 0.42, cy - s * 0.04);
        c.lineTo(cx, cy - s * 0.44);
        c.lineTo(cx + s * 0.42, cy - s * 0.04);
        c.lineTo(cx + s * 0.42, cy + s * 0.42);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.moveTo(cx - s * 0.11, cy + s * 0.42);
        c.lineTo(cx - s * 0.11, cy + s * 0.12);
        c.lineTo(cx + s * 0.11, cy + s * 0.12);
        c.lineTo(cx + s * 0.11, cy + s * 0.42);
        c.stroke();
        break;
      }
      case 'water': {
        for (let r = -1; r <= 1; r += 2) {
          const yy = cy + r * s * 0.14;
          c.beginPath();
          c.moveTo(cx - s * 0.5, yy);
          c.quadraticCurveTo(cx - s * 0.25, yy - s * 0.24, cx, yy);
          c.quadraticCurveTo(cx + s * 0.25, yy + s * 0.24, cx + s * 0.5, yy);
          c.stroke();
        }
        break;
      }
      default:
        break;
    }
    c.restore();
  }

  function renderResultClassic(api: GameSlotApi, vx: number, vy: number, vw: number, vh: number): void {
    const c = api.ctx;
    const th = gtheme;
    const k = tok(api.theme);
    const v = session.view;
    const tb = api.layout.topbar;
    const list: RankingEntry[] = ((session.rankings || (v && v.rankings) || []) as RankingEntry[])
      .slice()
      .sort((a, b) => a.rank - b.rank || (playersSeat(session.players, a.playerId) - playersSeat(session.players, b.playerId)));
    const roundNo = v && typeof v.round === 'number' ? v.round : 0;
    const total = v ? v.players.length : session.players.length;
    // 深青书壳 + 羊皮纸整页
    const bg = images[th.backgroundPath()];
    if (bg) drawCoverOn(c, bg, vx, vy, vw, vh);
    else {
      c.fillStyle = '#1d383a';
      c.fillRect(vx, vy, vw, vh);
    }
    const CX = 16;
    const CW = DESIGN_W - 32;
    let cy = tb.y + 9;

    // 朱红圆章 + 星
    const medalR = 35;
    const medalCy = cy + medalR;
    circle(c, DESIGN_W / 2, medalCy + 4, medalR, 'rgba(0,0,0,.32)');
    const mg = c.createRadialGradient(DESIGN_W / 2 - medalR * 0.32, medalCy - medalR * 0.36, 2, DESIGN_W / 2, medalCy, medalR);
    mg.addColorStop(0, '#c9543f');
    mg.addColorStop(0.62, '#a93c2c');
    mg.addColorStop(1, '#7d2619');
    circle(c, DESIGN_W / 2, medalCy, medalR, mg, CL.gold, 2);
    circle(c, DESIGN_W / 2, medalCy, medalR - 4, undefined, CL.redDeep, 3);
    drawIconOn(c, 'star', DESIGN_W / 2, medalCy, 36, '#f7e3b8', true);
    cy += medalR * 2 + 6;

    // 标题 + 副题
    body(c, 26, 800, kaitiFont());
    c.fillStyle = CL.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(th.t('result.title'), DESIGN_W / 2, cy + 15);
    cy += 32;
    body(c, 9.6, 600, kaitiFont());
    c.fillStyle = CL.muted;
    c.fillText(ellipsize(c, th.t('result.sub', { title: th.gameTitle, n: total, round: roundNo }), CW), DESIGN_W / 2, cy + 6);
    cy += 18;

    // 排名行
    const myEntry: RankingEntry | undefined = list.find((r) => r.playerId === session.selfId) || list[0];
    const rowH = 52;
    const rowGap = 6;
    for (let i = 0; i < list.length; i++) {
      const ex = list[i];
      const pl = v ? v.players.find((x) => x.id === ex.playerId) : null;
      const isSelf = ex.playerId === session.selfId;
      const isFirst = ex.rank === 1;
      const name = session.playerName(ex.playerId) || (pl ? pl.nickname : ex.playerId) || '';
      const seat = pl ? pl.seat : i;
      const avImgPath = isSelf && selfAvatarId ? `images/avatars/${selfAvatarId}.png` : '';
      const y0 = cy + i * (rowH + rowGap);
      classicCard(c, CX, y0, CW, rowH, 5, {
        fill0: isFirst ? '#fdf7e8' : '#fcf5e4',
        fill1: isFirst ? '#f4e7cb' : '#f2e4c6',
        border: isSelf ? CL.red : CL.ink,
      });
      if (isSelf) strokeRRon(c, CX - 1.4, y0 - 1.4, CW + 2.8, rowH + 2.8, 6.2, CL.red, 1.4);
      const rowCy = y0 + rowH / 2;
      // 序号方块
      const rkX = CX + 8;
      const rkY = y0 + 13;
      if (isFirst) {
        fillRRon(c, rkX, rkY, 26, 26, 4, CL.red);
        strokeRRon(c, rkX + 0.5, rkY + 0.5, 25, 25, 3.6, CL.gold, 1);
        body(c, 13, 800, kaitiFont());
        c.fillStyle = '#fff2d8';
      } else {
        fillRRon(c, rkX, rkY, 26, 26, 4, 'rgba(236,220,185,.6)');
        strokeRRon(c, rkX + 0.5, rkY + 0.5, 25, 25, 3.6, '#b18c58', 1);
        body(c, 13, 800, kaitiFont());
        c.fillStyle = CL.text;
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(ex.rank), rkX + 13, rowCy + 0.4);
      // 圆铜版画头像
      const avX = CX + 8 + 26 + 8 + 17;
      drawAvatarDisc(c, k, avX, rowCy, 17, avImgPath, name, th.playerSoft(seat), th.playerColor(seat));
      // 名字 + 「我」方签 + 小字
      const nameX = avX + 17 + 8;
      body(c, 12.5, 800, kaitiFont());
      const scoreTxt = String(ex.score);
      const unitTxt = th.scoreUnit;
      body(c, 8.6, 600, kaitiFont());
      const unitW = unitTxt ? c.measureText(unitTxt).width : 0;
      body(c, 22, 800, kaitiFont());
      const scoreW = c.measureText(scoreTxt).width;
      const rightBlockW = scoreW + (unitTxt ? unitW + 2 : 0);
      const nameMaxW = CX + CW - 10 - rightBlockW - 8 - nameX - (isSelf ? 20 : 0);
      body(c, 12.5, 800, kaitiFont());
      const nm = ellipsize(c, name, Math.max(30, nameMaxW));
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(nm, nameX, rowCy - 7);
      if (isSelf) {
        const nmW = c.measureText(nm).width;
        const tagTxt = th.t('result.you');
        body(c, 8, 800, kaitiFont());
        const tgW = c.measureText(tagTxt).width + 10;
        fillRRon(c, nameX + nmW + 4, rowCy - 14.5, tgW, 15, 2, CL.red);
        body(c, 8, 800, kaitiFont());
        c.fillStyle = '#fff2d8';
        c.textAlign = 'center';
        c.fillText(tagTxt, nameX + nmW + 4 + tgW / 2, rowCy - 6.7);
      }
      body(c, 8.6, 600, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'left';
      const subTxt = th.has('result.handbook')
        ? `${th.t('result.handbook')} · ${th.has('result.roundShort') ? th.t('result.roundShort', { n: roundNo }) : `${roundNo}`}`
        : th.t('result.rankDetail', { rank: ex.rank, total });
      c.fillText(ellipsize(c, subTxt, CX + CW - 10 - rightBlockW - 10 - nameX), nameX, rowCy + 9);
      // 右侧分数 + 单位
      if (unitTxt) {
        body(c, 8.6, 700, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'right';
        c.fillText(unitTxt, CX + CW - 10, rowCy + 5.4);
      }
      body(c, 22, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'right';
      c.fillText(scoreTxt, CX + CW - 10 - (unitTxt ? unitW + 2 : 0), rowCy - 1);
    }
    cy += list.length * (rowH + rowGap) + 2;

    // 我的见闻明细面板
    if (myEntry) {
      const meD = (myEntry.details || {}) as Record<string, number>;
      const cellH = 54;
      const panelH = 9 + 14 + 5 + cellH + 7 + 1 + 5 + 14 + 8;
      classicCard(c, CX, cy, CW, panelH, 6, { fill0: '#fcf5e4', fill1: '#f2e4c6' });
      const innerX = CX + 10;
      const innerW = CW - 20;
      body(c, 10.6, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(th.t('result.detailTitle'), innerX, cy + 16);
      body(c, 8.4, 600, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'right';
      c.fillText(th.scoreUnit, CX + CW - 10, cy + 16.4);
      const items: Array<{ label: string; val: number; kind: string }> = [
        { label: th.t('score.tree'), val: Number(meD.tree) || 0, kind: 'tree' },
        { label: th.t('score.mountain'), val: Number(meD.mountain) || 0, kind: 'mountain' },
        { label: th.t('score.field'), val: Number(meD.field) || 0, kind: 'field' },
        { label: th.t('score.building'), val: Number(meD.building) || 0, kind: 'building' },
        { label: th.t('score.water'), val: Number(meD.water) || 0, kind: 'water' },
        { label: th.t('score.animal'), val: Number(meD.animal) || 0, kind: 'animal' },
      ];
      const gapC = 4;
      const cellW = (innerW - gapC * 5) / 6;
      const cellsTop = cy + 28;
      for (let i = 0; i < items.length; i++) {
        const x0 = innerX + i * (cellW + gapC);
        fillRRon(c, x0, cellsTop, cellW, cellH, 4, 'rgba(236,220,185,.55)');
        strokeRRon(c, x0 + 0.5, cellsTop + 0.5, cellW - 1, cellH - 1, 3.6, '#b18c58', 1);
        drawStatGlyph(c, items[i].kind, x0 + cellW / 2, cellsTop + 15, 8, 'rgba(51,38,26,.78)');
        body(c, 8, 700, kaitiFont());
        c.fillStyle = CL.muted;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(items[i].label, x0 + cellW / 2, cellsTop + 30);
        body(c, 14, 800, kaitiFont());
        c.fillStyle = CL.text;
        c.fillText(String(items[i].val), x0 + cellW / 2, cellsTop + 44);
      }
      // 虚线合计行
      const divY = cellsTop + cellH + 7;
      c.save();
      c.setLineDash([3, 3]);
      c.strokeStyle = CL.line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(innerX, divY);
      c.lineTo(innerX + innerW, divY);
      c.stroke();
      c.restore();
      const sumY = divY + 6 + 8;
      body(c, 9.4, 600, kaitiFont());
      c.fillStyle = CL.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const sumKeys = ['score.tree', 'score.mountain', 'score.field', 'score.building', 'score.water', 'score.animal'];
      c.fillText(sumKeys.map((key) => th.t(key)).join(' + '), innerX, sumY);
      body(c, 13, 800, kaitiFont());
      c.fillStyle = CL.text;
      c.textAlign = 'right';
      c.fillText(`${myEntry.score} ${th.scoreUnit}`, CX + CW - 10, sumY + 0.4);
      cy += panelH;
    }

    // 底部并排按钮：再考一局（砖红，flex:1）+ 返回大厅（羊皮纸 108）
    const actionsY = cy + 9;
    const btnH = 46;
    const backW = 108;
    const isGuest = !!onlineSession && !(onlineRoom && onlineRoom.isHost);
    const againLabel = isGuest ? th.t('game.remote.againWait') : th.t('result.again');
    const againX = CX;
    const againW = CW - backW - 8;
    classicRedBtn(c, againX, actionsY, againW, btnH, 9, !isGuest);
    if (isGuest) {
      body(c, 12.5, 800);
      c.fillStyle = CL.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, againLabel, againW - 16), againX + againW / 2, actionsY + btnH / 2 + 0.5);
      hit(api, 'result:again', againX, actionsY, againW, btnH, () => showToast(th.t('game.remote.againWait')));
    } else {
      body(c, 14.5, 800, kaitiFont());
      c.fillStyle = '#fff2d8';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ellipsize(c, againLabel, againW - 16), againX + againW / 2, actionsY + btnH / 2 + 0.5);
      hit(api, 'result:again', againX, actionsY, againW, btnH, () => playAgain());
    }
    const backX = CX + CW - backW;
    classicGhostBtn(c, backX, actionsY, backW, btnH, 9, true);
    body(c, 11.5, 800, kaitiFont());
    c.fillStyle = CL.text;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, th.t('result.back'), backW - 12), backX + backW / 2, actionsY + btnH / 2 + 0.4);
    hit(api, 'result:back', backX, actionsY, backW, btnH, () => {
      if (onlineSession) leaveOnlineAndExit();
      else host.exitToLobby();
    });
  }

  /* ---------- 弹幕 ---------- */

  function drawDanmaku(c: any, api: GameSlotApi, k: Tok): void {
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
      body(c, 11.2, 800);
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
      body(c, 11.2, 800);
      c.fillStyle = dm.self ? k.ON : k.TEXT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(text, x + 11, cy + 0.4);
    }
    c.restore();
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
    // 事件增量与本地历史按 seq 合并（服务端只回 sinceSeq 之后的新事件）
    room = mergeIncomingRoom(onlineRoom, room);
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
    zoom = 1;
    pan = { x: 0, y: 0 };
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
          showToast(gtheme.t('game.remote.err.network'));
        }
      })
      .catch(() => {
        onlineSyncing = false;
        if (disposed) return;
        onlineSyncFails += 1;
        if (onlineSyncFails >= 2 && !onlineNetWarned) {
          onlineNetWarned = true;
          showToast(gtheme.t('game.remote.err.network'));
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
        side: roomSide,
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
        selIdx,
        zoom,
        pan: { ...pan },
        banner: banner ? banner.text : null,
        toast: toast ? toast.msg : null,
        logScroll,
        logMaxScroll,
        rulesScroll,
        rulesMaxScroll,
      },
      board: boardTap
        ? {
            ids: boardTap.ids.slice(),
            centers: Object.fromEntries(Object.entries(boardTap.centers).map(([id, p]) => [id, { x: p.x, y: p.y }])),
            r: boardTap.r,
          }
        : null,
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
    base.boardSide = v.boardSide;
    base.isBotTurn = session.isBotTurn();
    base.activeId = v.activePlayerId;
    base.current = session.currentPlayer();
    base.config = { ...session.config };
    base.players = session.players.map((p) => ({ ...p }));
    base.me = me
      ? {
          id: me.id,
          pending: me.pending.slice(),
          staged: me.staged.map((x) => ({ ...x })),
          hand: me.hand.map((h) => ({ ...h })),
          completed: me.completed.slice(),
          cubesPlaced: me.cubesPlaced,
          score: scoreOf(me, v.boardSide),
        }
      : null;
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

  let lastTapDesign: { x: number; y: number } | null = null;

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
      // 经典主题（自然和弦）整屏改用楷体/宋体；猫主题恢复默认字体
      setBodyFont(tok(api.theme).CLASSIC ? FONT_CLASSIC : FONT);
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
      gtheme = new HabitatTheme(themeId);
      gtheme.images = images;
      logCache = null;
      if (mode === 'room') roomBots = roomBotPool().slice(0, Math.max(1, roomBots.length));
      readyPromise = ensureImages();
      host.requestRender();
    },
    onPointerDown(lx: number, ly: number) {
      const p = toDesign(lx, ly);
      lastTapDesign = p;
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
    (bghScope as any).__bghHabitatDebug = {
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
    onlineSession = new OnlineHabitatSession({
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
