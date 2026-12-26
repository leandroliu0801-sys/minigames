/**
 * BoardGame Hub 小游戏版 · 大厅弹层（S4）：主题面板 + 我的资料面板 + Toast
 *
 * 复用 S3 组件库（BottomSheet / Button / TextInput / Avatar / Toast），随当前主题自动换肤：
 *  - 主题面板：两套主题卡（封面缩略图 / 名称 / 风格标签 / tagline / 支持玩法 / 当前徽标），
 *    点卡片立即切换并重绘整页（面板保持打开，能直接看到整套换肤）；底部说明 + 「主题演示」+「关闭」。
 *  - 我的资料面板：头像预览 + 昵称 + 奶油星/银蛇币余额 + 改昵称输入框（唤起键盘，最多 12 字，可「随机一个」）+
 *    头像池（首字 + 12 个预设动物头像；只有狐狸/小猫/熊猫免费，其余 9 个未兑换时带锁）+ 外观主题（两张主题小卡，
 *    点选立刻换肤并随账号存云端）+ 云同步状态 + 保存 / 取消。
 *  - 每日签到 + 集市面板（S23）：底部 tab 切换「每日签到」（当月日历 + 连签 + 签到领币 + 联机奖励说明）与
 *    「喵喵集市 / 宝物商城」（头像框 / 专属桌布 / 普通头像 / 限定头像 / 主题碎片，用奶油星 / 银蛇币兑换与使用）。
 *  - Toast：底部居中胶囊，1.8s 自动淡出（大厅占位提示 / 保存结果 / 切换主题提示共用）。
 *
 * 交互约定（与组件画廊一致）：按下高亮 → 抬起触发；按住弹层面板下拉可关闭；点遮罩 / 右上角关闭。
 */
import {
  drawAvatar,
  drawBottomSheet,
  drawButton,
  drawTextInput,
  drawToast,
  ellipsisEnv,
  wrapLinesEnv,
} from './components.ts';
import { drawIconOn } from './icons.ts';
import { clampN, fillRRon, rgba, rrPathOn, shadowOn, strokeRRon, drawCoverOn, mixHex } from './style.ts';
import { drawRulesBook, drawRulesTabs, rulesCtxFromUiEnv } from './rules-book.ts';
import { quickRulesFor, rulesGameKeyOf, rulesModeOf, type RulesGameKey } from './rules-data.ts';
import { drawAvatarFrame, drawCurrencyIcon, drawSampleAvatar, drawShardIcon, drawTablecloth } from './decor.ts';
import { listThemes, t, type ThemeRuntime } from '../theme/index.ts';
import {
  AVATAR_IDS,
  NICK_MAX,
  randomNickname,
  sanitizeNickname,
  type UserProfile,
} from '../user/profile.ts';
import {
  DAILY_PLAY_COIN_CAP,
  SHARD_ITEM_ID,
  SHARD_MAX,
  SHARD_MILESTONES,
  canCheckin,
  currencyName,
  currentStreak,
  getShopItem,
  isFreeAvatar,
  isItemInUse,
  marketName,
  monthGrid,
  nextCheckinReward,
  nextShardMilestone,
  playCoinsToday,
  shardMilestones,
  shopItemsByCat,
  todayKey,
  type ShardMilestoneStatus,
  type ShopCategory,
  type ShopItem,
  type Wallet,
} from '../user/wallet.ts';
import type { UiEnv, UiHit } from './core.ts';

export type LobbySheetsHost = {
  pressed: { pressedId: string | null };
  getThemeId: () => string;
  getProfile: () => UserProfile;
  cloudOk: () => boolean;
  getAvatarImage: (avatarId: string) => any | null;
  getCoverImage: (src: string) => any | null;
  switchTheme: (themeId: string) => void;
  saveProfile: (patch: { nickname?: string; avatar?: string }) => { ok: boolean; error?: string };
  ensureAvatars: () => void;
  openDemo: () => void;
  showKeyboard: (opts: Record<string, unknown>) => void;
  hideKeyboard: () => void;
  requestRender: () => void;
  /** S23：每日签到 + 集市（钱包数据在用户资料的 wallet 字段；动作由主包落盘并同步云端） */
  getWallet: () => Wallet;
  checkIn: () => { ok: true; reward: number; streak: number; day: number } | { ok: false; error: 'DONE' };
  buyItem: (itemId: string) => { ok: true; unlocked?: string } | { ok: false; error: 'NO_COINS' | 'ALREADY' | 'BAD_ITEM' | 'MAXED' };
  equipItem: (itemId: string) => { ok: true; equipped: boolean } | { ok: false; error: 'NOT_OWNED' | 'BAD_ITEM' | 'NOT_EQUIPPABLE' };
};

export type LobbySheets = {
  openTheme: () => void;
  openProfile: () => void;
  /** S23：打开每日签到 / 集市面板（默认停「每日签到」日历） */
  openCheckin: () => void;
  /** S24：打开大厅「玩法速览」（五款桌游 30 秒看懂；默认停传入玩法） */
  openRules: (gameId?: string) => void;
  close: () => void;
  /** 立即清空弹层与 Toast 状态（切页 / 离开大厅时用，不播收起动画） */
  reset: () => void;
  showToast: (text: string, kind?: 'info' | 'success' | 'error', dur?: number) => void;
  update: (dt: number, now: number) => void;
  render: (env: UiEnv) => void;
  /** 是否需要绘制（弹层可见或 Toast 未消失） */
  visible: () => boolean;
  /** 是否需要继续跑动画帧 */
  active: () => boolean;
  /** 弹层是否处于打开（含入场/收起动画中）——此时大厅底层不响应点击 */
  isOpen: () => boolean;
  pointerDown: (x: number, y: number) => void;
  pointerMove: (x: number, y: number) => void;
  pointerUp: (x: number, y: number) => void;
  pointerCancel: () => void;
  keyInput: (value: string) => void;
  keyConfirm: (value: string) => void;
  keyComplete: () => void;
};

type SheetKind = 'theme' | 'profile' | 'checkin' | 'rules';
type CheckinTab = 'calendar' | 'shop';
type ToastKind = 'info' | 'success' | 'error';
type ToastState = { text: string; kind: ToastKind; start: number; dur: number };
type Anim = { from: number; to: number; t0: number; dur: number };
type Ptr = {
  x0: number;
  y0: number;
  t0: number;
  mode: 'none' | 'press' | 'sheet-drag' | 'scroll';
  hit: UiHit | null;
  moved: boolean;
  sheetStartY: number;
  sheetStartP: number;
  sheetLastY: number;
  sheetLastT: number;
  sheetSpeed: number;
  /** 用于判定「轻点空白处收起键盘」前的原始按下点 */
  downHitId: string;
  /** 规则手册拖动滚动起点偏移 */
  scrollStart: number;
};

const TOAST_DUR = 1800;
const OPEN_MS = 220;
const CLOSE_MS = 180;

/* 主题面板布局（逻辑 px，topY = 弹层内容起点） */
const THEME_CARD_H = 102;
const THEME_CARD_GAP = 10;
const THEME_BUTTON_H = 44;

/* 我的资料面板布局 */
const PROFILE_INPUT_Y = 90;
const PROFILE_INPUT_H = 46;
const PROFILE_GRID_Y = 158;
const PROFILE_CELL = 40;
const PROFILE_CELL_GAP_Y = 14;
/* 外观主题区（在头像池与云同步状态之间） */
const PROFILE_THEME_LABEL_Y = 274;
const PROFILE_THEME_Y = 286;
const PROFILE_THEME_H = 56;
const PROFILE_CLOUD_Y = 358;
const PROFILE_BTN_Y = 372;
const PROFILE_BTN_H = 46;
/** 资料面板内容总高（顶到按钮底） */
const PROFILE_CONTENT_H = PROFILE_BTN_Y + PROFILE_BTN_H;

/* S23：每日签到 / 集市面板布局 */
const CHECKIN_STATUS_H = 40;
const CHECKIN_BTN_H = 46;
const CHECKIN_TABBAR_H = 52;
const CAL_TITLE_H = 30;
const CAL_WEEK_H = 24;
const CAL_CELL_H = 38;
const SHOP_CARD_H = 136;
const SHOP_CARD_GAP = 10;
const SHOP_ROW_GAP = 10;
const SHOP_CATS: ShopCategory[] = ['frame', 'table', 'preset', 'avatar', 'shard'];
/** 集市商品每行几个 / 至少预留几行（普通头像 9 个是 3 行，其余分类至少 2 行，切分类不显得太矮） */
const SHOP_COLS = 3;
const SHOP_MIN_ROWS = 2;
/* S23c：主题碎片分类（星愿进度条 + 四档奖励 + 兑换碎片入口）布局，总高与 3 行商品网格一致 */
const SHARD_PROGRESS_H = 88;
const SHARD_ROW_H = 58;
const SHARD_ROW_GAP = 8;
const SHARD_BUY_H = 64;
const SHARD_HINT_H = 16;
/* S24：大厅玩法速览面板 */
const RULES_TABS_H = 32;
const RULES_BTN_H = 44;

function firstChar(text: string): string {
  return Array.from(text || '玩')[0] || '玩';
}

export function createLobbySheets(host: LobbySheetsHost): LobbySheets {
  const state = {
    kind: null as SheetKind | null,
    open: false,
    progress: 0,
    anim: null as Anim | null,
    dragging: false,
    /** 当前弹层面板高度（含 safeBottom），由 render 计算；下拉手势据此换算进度 */
    sheetH: 420,
    /** 资料面板当前帧的内容起点（逻辑 px），供头像网格定位 */
    profileTopY: 0,
    // 资料面板草稿
    draftNick: '',
    draftAvatar: '',
    nickFocused: false,
    saving: false,
    // S23：签到 / 集面子 tab 与分类
    checkinTab: 'calendar' as CheckinTab,
    shopCat: 'frame' as ShopCategory,
    // S24：大厅玩法速览
    rulesGame: 'gems' as RulesGameKey,
    rulesScroll: 0,
    rulesMax: 0,
    // Toast
    toast: null as ToastState | null,
  };

  let hits: UiHit[] = [];
  let active: Ptr | null = null;

  /* ---------- 弹层开合 ---------- */

  function openSheet(kind: SheetKind): void {
    const now = Date.now();
    state.kind = kind;
    state.open = true;
    state.dragging = false;
    state.anim = { from: 0, to: 1, t0: now, dur: OPEN_MS };
    state.progress = 0;
    host.pressed.pressedId = null;
  }

  function openTheme(): void {
    openSheet('theme');
    host.requestRender();
  }

  function openProfile(): void {
    const pf = host.getProfile();
    state.draftNick = pf.nickname;
    state.draftAvatar = pf.avatar;
    state.nickFocused = false;
    state.saving = false;
    host.ensureAvatars();
    openSheet('profile');
    host.requestRender();
  }

  function openCheckin(): void {
    state.checkinTab = 'calendar';
    state.shopCat = 'frame';
    // 集市里的限定头像需要先加载头像图
    host.ensureAvatars();
    openSheet('checkin');
    host.requestRender();
  }

  function openRules(gameId?: string): void {
    state.rulesGame = rulesGameKeyOf(gameId || '');
    state.rulesScroll = 0;
    state.rulesMax = 0;
    active = null;
    openSheet('rules');
    host.requestRender();
  }

  function blurNick(): void {
    if (!state.nickFocused) return;
    state.nickFocused = false;
    host.hideKeyboard();
  }

  function close(): void {
    if (!state.open) {
      // 收起动画已完成或未打开：只清引用
      return;
    }
    if (state.kind === 'profile') blurNick();
    state.open = false;
    state.dragging = false;
    host.pressed.pressedId = null;
    state.anim = { from: state.progress, to: 0, t0: Date.now(), dur: CLOSE_MS };
  }

  function showToast(text: string, kind: ToastKind = 'info', dur = TOAST_DUR): void {
    state.toast = { text, kind, start: Date.now(), dur };
  }

  function reset(): void {
    state.kind = null;
    state.open = false;
    state.progress = 0;
    state.anim = null;
    state.dragging = false;
    state.draftNick = '';
    state.draftAvatar = '';
    state.nickFocused = false;
    state.saving = false;
    state.checkinTab = 'calendar';
    state.shopCat = 'frame';
    state.rulesGame = 'gems';
    state.rulesScroll = 0;
    state.rulesMax = 0;
    state.toast = null;
    active = null;
    hits = [];
    host.pressed.pressedId = null;
  }

  function isOpen(): boolean {
    return state.open || state.progress > 0.001 || (state.kind !== null && !!state.anim);
  }

  function visible(): boolean {
    return state.kind !== null || !!state.toast;
  }

  function activeNow(): boolean {
    return visible() || !!state.anim || !!active || host.pressed.pressedId !== null;
  }

  /* ---------- 动作 ---------- */

  function pickTheme(themeId: string): void {
    const themes = listThemes();
    const rt = themes.find((x) => x.themeId === themeId);
    if (!rt) return;
    if (rt.themeId === host.getThemeId()) {
      showToast(t('themes.alreadyToast'), 'info');
      host.requestRender();
      return;
    }
    host.switchTheme(themeId);
    showToast(t('themes.equippedToast'), 'success');
    host.requestRender();
  }

  function pickRandomNick(): void {
    state.draftNick = randomNickname();
    host.requestRender();
  }

  function focusNick(): void {
    if (state.nickFocused) return;
    state.nickFocused = true;
    // 键盘默认留空：首个按键直接替换草稿昵称（预填旧值会让用户只能逐字删，体验差）
    host.showKeyboard({
      defaultValue: '',
      maxLength: NICK_MAX,
      multiple: false,
      confirmHold: false,
      confirmType: 'done',
    });
    host.requestRender();
  }

  function saveProfile(): void {
    if (state.saving) return;
    const nick = sanitizeNickname(state.draftNick);
    if (!nick) {
      showToast(t('nick.empty'), 'error');
      host.requestRender();
      return;
    }
    const before = host.getProfile();
    const nickChanged = nick !== before.nickname;
    const avatarChanged = state.draftAvatar !== before.avatar;
    blurNick();
    state.saving = true;
    host.requestRender();
    const res = host.saveProfile({ nickname: nick, avatar: state.draftAvatar });
    state.saving = false;
    if (!res.ok) {
      showToast(res.error === 'NICK_EMPTY' ? t('nick.empty') : t('me.saveFailed'), 'error');
      host.requestRender();
      return;
    }
    let msg = t('me.saved');
    if (nickChanged && !avatarChanged) msg = t('nick.saved');
    else if (!nickChanged && avatarChanged) msg = t('me.avatar.saved');
    close();
    showToast(msg, 'success');
    host.requestRender();
  }

  function cancelProfile(): void {
    blurNick();
    close();
    host.requestRender();
  }

  /* ---------- 动画与计时 ---------- */

  const update = (_dt: number, now: number): void => {
    const a = state.anim;
    if (a) {
      const u = clampN((now - a.t0) / a.dur, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      state.progress = a.from + (a.to - a.from) * e;
      if (u >= 1) {
        state.progress = a.to;
        state.anim = null;
        if (a.to <= 0 && state.kind) {
          // 收起完成：清掉弹层状态（Toast 仍可继续显示）
          state.kind = null;
          state.progress = 0;
          state.draftNick = '';
          state.draftAvatar = '';
        }
      }
    }
    if (state.toast && now - state.toast.start > state.toast.dur) state.toast = null;
  };

  /* ---------- 渲染 ---------- */

  function themeLayout(env: UiEnv): { baseH: number; noteLines: string[] } {
    env.setFont(11, 600, 'body');
    const noteLines = wrapLinesEnv(env, t('themes.note'), env.w - 40, 2);
    const contentH = 214 + 16 + noteLines.length * 17 + 4 + THEME_BUTTON_H + 14;
    return { baseH: 78 + contentH, noteLines };
  }

  function drawThemeCard(env: UiEnv, rt: ThemeRuntime, x: number, y: number, w: number, h: number, selected: boolean): void {
    const c = env.ctx;
    const P = env.P;
    const id = `theme-card-${rt.themeId}`;
    const pressed = host.pressed.pressedId === id;
    const yy = y + (pressed ? 1.5 : 0);
    const r = 16;
    c.save();
    shadowOn(c, env.k, rgba(P.text, 0.1), 10, pressed ? 2 : 4);
    fillRRon(c, x, yy, w, h, r, selected ? P.surface : '#FFFFFF');
    c.restore();
    if (selected) {
      strokeRRon(c, x + 1.2, yy + 1.2, w - 2.4, h - 2.4, r - 1.2, P.primary, 2.4);
    } else {
      strokeRRon(c, x + 0.9, yy + 0.9, w - 1.8, h - 1.8, r - 0.9, P.creamBorder, 1.8);
    }
    // 封面缩略图
    const th = 74;
    const tx = x + 12;
    const ty = yy + (h - th) / 2;
    const cover = host.getCoverImage(rt.cover);
    c.save();
    rrPathOn(c, tx, ty, th, th, 13);
    c.clip();
    c.fillStyle = P.surfaceAlt;
    c.fillRect(tx, ty, th, th);
    if (cover) drawCoverOn(c, cover, tx, ty, th, th);
    c.restore();
    strokeRRon(c, tx + 0.4, ty + 0.4, th - 0.8, th - 0.8, 12.6, 'rgba(255,255,255,0.92)', 2);

    const textX = tx + th + 12;
    const rightEdge = x + w - 12;
    c.textAlign = 'left';
    c.textBaseline = 'middle';

    // 当前徽标（右上）
    let badgeW = 0;
    if (selected) {
      env.setFont(9.5, 700, 'body');
      const bt = t('themes.current');
      badgeW = env.measure(bt) + 18;
      const bx = rightEdge - badgeW;
      const by = yy + 11;
      fillRRon(c, bx, by, badgeW, 20, 10, P.primary);
      c.textAlign = 'center';
      c.fillStyle = P.onPrimary;
      c.fillText(bt, bx + badgeW / 2, by + 10.6);
      c.textAlign = 'left';
    }

    // 名称
    env.setFont(15.5, 700, 'display');
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, rt.name, rightEdge - textX - (selected ? badgeW + 6 : 0)), textX, yy + 24);

    // 风格标签
    env.setFont(10, 700, 'body');
    const styleTxt = rt.styleLabel;
    const sw = env.measure(styleTxt) + 16;
    fillRRon(c, textX, yy + 36, sw, 20, 10, mixHex(P.primary, 14, P.surface));
    c.fillStyle = P.primaryDeep;
    c.textAlign = 'left';
    c.fillText(styleTxt, textX + 8, yy + 46.5);

    // tagline
    env.setFont(10.8, 600, 'body');
    c.fillStyle = P.muted;
    c.fillText(ellipsisEnv(env, rt.tagline, rightEdge - textX), textX, yy + 68);

    // 支持玩法
    env.setFont(9.5, 600, 'body');
    c.fillStyle = rgba(P.muted, 0.92);
    const titles = rt.games.map((g) => g.title).join(' · ');
    c.fillText(ellipsisEnv(env, `${t('themes.supported')}：${titles}`, rightEdge - textX), textX, yy + 87);

    env.addHit(id, x, y, w, h, () => pickTheme(rt.themeId));
  }

  function renderThemeSheet(env: UiEnv, topY: number, sheetY: number, sheetH: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const themes = listThemes();
    const currentId = host.getThemeId();
    for (let i = 0; i < themes.length; i++) {
      drawThemeCard(env, themes[i], 16, topY + i * (THEME_CARD_H + THEME_CARD_GAP), W - 32, THEME_CARD_H, themes[i].themeId === currentId);
    }
    const btnY = sheetY + sheetH - env.safeBottom - 14 - THEME_BUTTON_H;
    // 说明文案（按钮上方）
    env.setFont(11, 600, 'body');
    const noteLines = wrapLinesEnv(env, t('themes.note'), W - 40, 2);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.muted;
    let ny = btnY - 10 - (noteLines.length - 1) * 17 - 8;
    for (const line of noteLines) {
      c.fillText(line, 20, ny);
      ny += 17;
    }
    // 按钮：主题演示（ghost）+ 关闭（primary）
    const gap = 10;
    const demoW = Math.round((W - 40 - gap) * 0.46);
    drawButton(env, {
      id: 'sheet-demo',
      x: 20,
      y: btnY,
      w: demoW,
      h: THEME_BUTTON_H,
      label: t('themes.demo'),
      variant: 'ghost',
      icon: 'sparkle',
      fontSize: 13,
      onTap: () => {
        close();
        host.openDemo();
      },
    });
    drawButton(env, {
      id: 'sheet-theme-close',
      x: 20 + demoW + gap,
      y: btnY,
      w: W - 40 - gap - demoW,
      h: THEME_BUTTON_H,
      label: t('themes.close'),
      variant: 'primary',
      fontSize: 13.5,
      onTap: () => {
        close();
        host.requestRender();
      },
    });
  }

  function avatarCellRect(env: UiEnv, index: number): { cx: number; cy: number } {
    const cols = 7;
    const avail = env.w - 32;
    const gap = (avail - cols * PROFILE_CELL) / (cols - 1);
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      cx: 16 + PROFILE_CELL / 2 + col * (PROFILE_CELL + gap),
      cy: state.profileTopY + PROFILE_GRID_Y + PROFILE_CELL / 2 + row * (PROFILE_CELL + PROFILE_CELL_GAP_Y),
    };
  }

  /** 资料面板「外观主题」区：两张主题小卡（封面缩略图 + 名称 + 当前徽标），点选立刻换肤并保存到账号 */
  function renderProfileThemeSection(env: UiEnv, c: any, P: any, W: number, topY: number): void {
    const curId = host.getThemeId();
    env.setFont(10.5, 700, 'body');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.muted;
    c.fillText(t('me.theme'), 20, topY + PROFILE_THEME_LABEL_Y);
    // 右上小字：跟着账号走
    env.setFont(9.4, 600, 'body');
    c.textAlign = 'right';
    c.fillStyle = rgba(P.muted, 0.9);
    c.fillText(t('me.theme.tip'), W - 20, topY + PROFILE_THEME_LABEL_Y);
    c.textAlign = 'left';
    const themes = listThemes();
    const gap = 10;
    const cols = Math.max(1, themes.length);
    const cw = Math.floor((W - 32 - gap * (cols - 1)) / cols);
    const y = topY + PROFILE_THEME_Y;
    for (let i = 0; i < themes.length; i++) {
      const rt = themes[i];
      const x = 16 + i * (cw + gap);
      const id = `pf-theme-${rt.themeId}`;
      const selected = rt.themeId === curId;
      const pressed = host.pressed.pressedId === id;
      const yy = y + (pressed ? 1.2 : 0);
      c.save();
      shadowOn(c, env.k, rgba(selected ? P.primary : P.text, selected ? 0.2 : 0.07), selected ? 8 : 6, selected ? 3 : 2);
      fillRRon(c, x, yy, cw, PROFILE_THEME_H, 14, selected ? mixHex(P.primary, 10, P.surface) : '#FFFFFF');
      c.restore();
      if (selected) strokeRRon(c, x + 1, yy + 1, cw - 2, PROFILE_THEME_H - 2, 13, P.primary, 2);
      else strokeRRon(c, x + 0.8, yy + 0.8, cw - 1.6, PROFILE_THEME_H - 1.6, 13.2, P.creamBorder, 1.6);
      // 封面缩略图
      const th = 38;
      const tx = x + 8;
      const ty = yy + (PROFILE_THEME_H - th) / 2;
      const cover = host.getCoverImage(rt.cover);
      c.save();
      rrPathOn(c, tx, ty, th, th, 10);
      c.clip();
      c.fillStyle = P.surfaceAlt;
      c.fillRect(tx, ty, th, th);
      if (cover) drawCoverOn(c, cover, tx, ty, th, th);
      c.restore();
      strokeRRon(c, tx + 0.4, ty + 0.4, th - 0.8, th - 0.8, 9.6, 'rgba(255,255,255,0.92)', 1.6);
      // 名称 + 风格/当前徽标
      const textX = tx + th + 8;
      const maxW = x + cw - textX - 8;
      env.setFont(12, 700, 'display');
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = P.text;
      c.fillText(ellipsisEnv(env, rt.name, maxW), textX, yy + 21);
      env.setFont(9, 600, 'body');
      c.fillStyle = selected ? P.primaryDeep : P.muted;
      c.fillText(ellipsisEnv(env, selected ? t('themes.current') : rt.styleLabel, maxW), textX, yy + 38);
      if (selected) {
        c.beginPath();
        c.arc(x + cw - 12, yy + 12, 7.5, 0, Math.PI * 2);
        c.fillStyle = P.primary;
        c.fill();
        drawIconOn(c, 'check', x + cw - 12, yy + 12.2, 8, P.onPrimary, false);
      }
      env.addHit(id, x, y, cw, PROFILE_THEME_H, () => pickProfileTheme(rt.themeId));
    }
  }

  function pickProfileTheme(themeId: string): void {
    if (themeId === host.getThemeId()) {
      showToast(t('themes.alreadyToast'), 'info');
      host.requestRender();
      return;
    }
    host.switchTheme(themeId);
    showToast(t('themes.equippedToast'), 'success');
    host.requestRender();
  }

  function renderProfileSheet(env: UiEnv, topY: number, sheetY: number, sheetH: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const pf = host.getProfile();
    state.profileTopY = topY;

    // 1) 头部：大头像 + 昵称 + 奶油星/银蛇币余额（S23 返工：不再有积分）
    const avImg = pf.avatar ? host.getAvatarImage(pf.avatar) : null;
    drawAvatar(env, { cx: 46, cy: topY + 32, r: 30, label: firstChar(pf.nickname), image: avImg });
    if (pf.wallet.frame) drawAvatarFrame(c, 46, topY + 32, 30, pf.wallet.frame, P);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    env.setFont(18, 700, 'display');
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, pf.nickname, W - 100), 90, topY + 23);
    env.setFont(10.5, 600, 'body');
    c.fillStyle = P.muted;
    c.fillText(
      t('me.wallet', { coins: pf.wallet.coins, currency: currencyName(host.getThemeId()) }),
      90,
      topY + 47,
    );

    // 2) 昵称标签 + 「随机一个」
    env.setFont(10.5, 700, 'body');
    c.fillStyle = P.muted;
    c.fillText(t('me.nickname'), 20, topY + 79);
    env.setFont(10.5, 700, 'body');
    const randTxt = t('nick.random');
    const rw = env.measure(randTxt);
    const randX = W - 20 - rw;
    c.fillStyle = P.primaryDeep;
    c.fillText(randTxt, randX, topY + 79);
    drawIconOn(c, 'refresh', randX - 11, topY + 79, 11, P.primaryDeep, false);
    env.addHit('pf-random', randX - 26, topY + 66, rw + 30, 26, () => pickRandomNick());

    // 3) 昵称输入框
    const caretOn = Math.floor(env.now / 520) % 2 === 0;
    drawTextInput(env, {
      id: 'pf-nick',
      x: 16,
      y: topY + PROFILE_INPUT_Y,
      w: W - 32,
      h: PROFILE_INPUT_H,
      value: state.draftNick,
      placeholder: t('nick.placeholder'),
      focused: state.nickFocused,
      caretOn,
      icon: 'edit',
      fontSize: 15,
      onTap: () => focusNick(),
    });

    // 4) 头像池：首字 + 12 个预设头像（7 列 × 2 行）
    //    S23 返工：只有狐狸 / 小猫 / 熊猫免费，其余 9 个要在集市兑换后才能在「我的」里选用（未兑换带小锁）
    const wallet = pf.wallet;
    const themeId = host.getThemeId();
    env.setFont(10.5, 700, 'body');
    c.fillStyle = P.muted;
    c.fillText(t('me.avatar'), 20, topY + PROFILE_GRID_Y - 10);
    env.setFont(9.4, 600, 'body');
    c.textAlign = 'right';
    c.fillStyle = rgba(P.muted, 0.9);
    c.fillText(ellipsisEnv(env, t('me.avatar.tip', { market: marketName(themeId) }), 250), W - 20, topY + PROFILE_GRID_Y - 10);
    c.textAlign = 'left';
    const total = AVATAR_IDS.length + 1;
    for (let i = 0; i < total; i++) {
      const id = i === 0 ? '' : AVATAR_IDS[i - 1];
      const { cx, cy } = avatarCellRect(env, i);
      const selected = state.draftAvatar === id;
      const locked = !!id && !isFreeAvatar(id) && wallet.owned.indexOf(id) < 0;
      const img = id ? host.getAvatarImage(id) : null;
      if (selected) {
        c.beginPath();
        c.arc(cx, cy, 21.5, 0, Math.PI * 2);
        c.fillStyle = mixHex(P.primary, 16, P.surface);
        c.fill();
      }
      if (locked) {
        c.save();
        c.globalAlpha = 0.4;
        drawAvatar(env, { cx, cy, r: 17, label: firstChar(pf.nickname), image: img, ring: false });
        c.restore();
        // 右下角小锁徽标
        c.beginPath();
        c.arc(cx + 13, cy + 13, 7.6, 0, Math.PI * 2);
        c.fillStyle = rgba(P.text, 0.78);
        c.fill();
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.6;
        c.stroke();
        drawIconOn(c, 'lock', cx + 13, cy + 13.2, 8.4, '#FFFFFF', false);
      } else {
        drawAvatar(env, { cx, cy, r: 17, label: firstChar(pf.nickname), image: img, ring: false });
      }
      if (selected) {
        c.beginPath();
        c.arc(cx, cy, 20.6, 0, Math.PI * 2);
        c.strokeStyle = P.primary;
        c.lineWidth = 2.4;
        c.stroke();
        // 右下角小对勾
        c.beginPath();
        c.arc(cx + 15, cy + 15, 8, 0, Math.PI * 2);
        c.fillStyle = P.primary;
        c.fill();
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 1.8;
        c.stroke();
        drawIconOn(c, 'check', cx + 15, cy + 15.2, 9, '#FFFFFF', false);
      }
      const avatarId = id;
      const isLocked = locked;
      env.addHit(`pf-av-${i}`, cx - 22, cy - 22, 44, 44, () => {
        if (isLocked) {
          showToast(t('me.avatar.locked', { market: marketName(host.getThemeId()) }), 'info');
          host.requestRender();
          return;
        }
        state.draftAvatar = avatarId;
        host.requestRender();
      });
    }

    // 5) 外观主题：两张主题小卡（点选立刻换肤，并随账号存到云端 → 下次登录还是它）
    renderProfileThemeSection(env, c, P, W, topY);

    // 6) 云同步状态
    env.setFont(9.8, 600, 'body');
    c.textAlign = 'left';
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(t(host.cloudOk() ? 'me.cloudOn' : 'me.cloudOff'), 20, topY + PROFILE_CLOUD_Y);

    // 7) 取消 / 保存
    const btnY = topY + PROFILE_BTN_Y;
    const cancelW = 104;
    drawButton(env, {
      id: 'pf-cancel',
      x: 16,
      y: btnY,
      w: cancelW,
      h: PROFILE_BTN_H,
      label: t('me.cancel'),
      variant: 'ghost',
      fontSize: 13.5,
      onTap: () => cancelProfile(),
    });
    drawButton(env, {
      id: 'pf-save',
      x: 16 + cancelW + 10,
      y: btnY,
      w: W - 32 - cancelW - 10,
      h: PROFILE_BTN_H,
      label: state.saving ? t('me.saving') : t('me.save'),
      variant: 'primary',
      icon: 'check',
      state: state.saving ? 'loading' : 'default',
      fontSize: 14.5,
      onTap: () => saveProfile(),
    });
  }


  /* ========================================================================== *
   * S23：每日签到 + 集市面板
   * ========================================================================== */

  function checkinCalendarLayout(now: number): { rows: (string | null)[][]; cardH: number } {
    const d = new Date(now);
    const rows = monthGrid(d.getFullYear(), d.getMonth());
    const cardH = 14 + CAL_TITLE_H + CAL_WEEK_H + rows.length * CAL_CELL_H + 12;
    return { rows, cardH };
  }

  /** 某分类商品网格占几行（普通头像 9 个 → 3 行；其余至少 2 行） */
  function shopRows(cat: ShopCategory): number {
    return Math.max(SHOP_MIN_ROWS, Math.ceil(shopItemsByCat(cat).length / SHOP_COLS));
  }

  function checkinSheetLayout(tab: CheckinTab, now: number, shopCat: ShopCategory): { baseH: number; contentH: number } {
    let contentH = 0;
    if (tab === 'calendar') {
      const { cardH } = checkinCalendarLayout(now);
      contentH = CHECKIN_STATUS_H + 10 + cardH + 12 + CHECKIN_BTN_H + 4 + 14 + 14;
    } else if (shopCat === 'shard') {
      // 星愿进度条 + 四档奖励 + 兑换碎片行 + 底部提示（总高与 3 行商品网格一致）
      const msCount = SHARD_MILESTONES.length;
      contentH =
        CHECKIN_STATUS_H + 8 + 30 + 12 +
        SHARD_PROGRESS_H + 10 +
        (SHARD_ROW_H * msCount + SHARD_ROW_GAP * (msCount - 1)) + 10 +
        SHARD_BUY_H + 10 + SHARD_HINT_H + 4;
    } else {
      const rows = shopRows(shopCat);
      contentH = CHECKIN_STATUS_H + 8 + 30 + 12 + (SHOP_CARD_H * rows + SHOP_ROW_GAP * (rows - 1)) + 10 + 16 + 4;
    }
    return { contentH, baseH: 78 + contentH + CHECKIN_TABBAR_H + 20 };
  }

  /** 顶部胶囊行：左侧连签胶囊（或今日未签提示）+ 右侧货币余额胶囊 */
  function drawWalletStatusRow(env: UiEnv, topY: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const wallet = host.getWallet();
    const themeId = host.getThemeId();
    const cur = currencyName(themeId);
    const today = todayKey(new Date(env.now));
    const streak = currentStreak(wallet, today);
    const leftTxt = streak > 0 ? t('checkin.streak', { days: streak }) : t('checkin.streakNone');
    const ly = topY;
    const lh = 34;
    env.setFont(11, 700, 'body');
    const lw = 14 + 18 + 5 + env.measure(leftTxt) + 14;
    fillRRon(c, 16, ly, lw, lh, 17, mixHex(P.primary, 12, P.surface));
    strokeRRon(c, 16.6, ly + 0.6, lw - 1.2, lh - 1.2, 16.4, mixHex(P.primary, 26, P.surface), 1.4);
    drawIconOn(c, streak > 0 ? 'sparkle' : 'calendar', 16 + 15, ly + lh / 2 + 0.2, 14, P.primaryDeep, false);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.primaryDeep;
    c.fillText(leftTxt, 16 + 27, ly + lh / 2 + 0.4);

    const balTxt = t('checkin.balance', { coins: wallet.coins, currency: cur });
    env.setFont(12.5, 700, 'body');
    const bw = 12 + 20 + 6 + env.measure(balTxt) + 14;
    const bx = W - 16 - bw;
    fillRRon(c, bx, ly, bw, lh, 17, '#FFFFFF');
    strokeRRon(c, bx + 0.8, ly + 0.8, bw - 1.6, lh - 1.6, 16.2, P.creamBorder, 1.6);
    drawCurrencyIcon(c, bx + 12 + 10, ly + lh / 2, 10, themeId);
    c.textAlign = 'left';
    c.fillStyle = P.text;
    c.fillText(balTxt, bx + 12 + 20 + 6, ly + lh / 2 + 0.4);
  }

  /** 「每日签到」tab：当月日历（主题风格白卡）+ 签到按钮 */
  function renderCheckinCalendar(env: UiEnv, topY: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const wallet = host.getWallet();
    const themeId = host.getThemeId();
    const cur = currencyName(themeId);
    const nowD = new Date(env.now);
    const today = todayKey(nowD);
    drawWalletStatusRow(env, topY);

    const { rows, cardH } = checkinCalendarLayout(env.now);
    const cardX = 16;
    const cardY = topY + CHECKIN_STATUS_H + 10;
    const cardW = W - 32;
    c.save();
    shadowOn(c, env.k, rgba(P.primary, 0.14), 14, 5);
    fillRRon(c, cardX, cardY, cardW, cardH, 22, '#FFFFFF');
    c.restore();
    strokeRRon(c, cardX + 1, cardY + 1, cardW - 2, cardH - 2, 21, P.creamBorder, 1.6);
    // 角落柔光装饰（随主题主色）
    c.save();
    c.beginPath();
    c.arc(cardX + cardW - 4, cardY + 4, 46, 0, Math.PI * 2);
    c.fillStyle = rgba(P.primary, 0.08);
    c.fill();
    c.restore();

    // 月份标题行：左「2026 年 12 月」 / 右「本月已签 N 天」
    const year = nowD.getFullYear();
    const month = nowD.getMonth() + 1;
    const titleY = cardY + 14 + CAL_TITLE_H / 2 - 2;
    env.setFont(14.5, 700, 'display');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.text;
    c.fillText(t('checkin.monthTitle', { y: year, m: month }), cardX + 16, titleY);
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const monthCount = wallet.checkins.filter((d) => d.slice(0, 7) === ym).length;
    env.setFont(10.5, 600, 'body');
    c.textAlign = 'right';
    c.fillStyle = P.muted;
    c.fillText(t('checkin.monthCount', { n: monthCount }), cardX + cardW - 16, titleY + 0.6);

    // 星期表头
    const weekdays = t('checkin.weekdays').split(' ');
    const colW = (cardW - 24) / 7;
    const gridX = cardX + 12;
    const weekY = cardY + 14 + CAL_TITLE_H + 4;
    env.setFont(10, 700, 'body');
    c.textAlign = 'center';
    for (let i = 0; i < 7; i += 1) {
      c.fillStyle = i === 0 || i === 6 ? mixHex(P.primary, 30, P.muted) : rgba(P.muted, 0.95);
      c.fillText(weekdays[i] || '', gridX + colW * i + colW / 2, weekY + CAL_WEEK_H / 2 + 0.3);
    }
    // 星期表头下的细分隔线
    c.save();
    c.strokeStyle = rgba(P.creamBorder, 0.9);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cardX + 16, weekY + CAL_WEEK_H - 1.5);
    c.lineTo(cardX + cardW - 16, weekY + CAL_WEEK_H - 1.5);
    c.stroke();
    c.restore();

    // 日期网格
    const gridY = weekY + CAL_WEEK_H + 2;
    const checkedSet: Record<string, boolean> = {};
    for (const d of wallet.checkins) checkedSet[d] = true;
    for (let r = 0; r < rows.length; r += 1) {
      for (let col = 0; col < 7; col += 1) {
        const key = rows[r][col];
        if (!key) continue;
        const cx = gridX + colW * col + colW / 2;
        const cy = gridY + r * CAL_CELL_H + CAL_CELL_H / 2;
        const day = Number(key.slice(8));
        const checked = !!checkedSet[key];
        const isToday = key === today;
        const isFuture = key > today;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (checked) {
          // 已签：奶油金圆底 + 日期 + 右下货币小标；今天外加主色圆环
          c.beginPath();
          c.arc(cx, cy - 1, 14.5, 0, Math.PI * 2);
          c.fillStyle = mixHex(P.accent, 20, '#FFFFFF');
          c.fill();
          c.strokeStyle = mixHex(P.accent, 45, '#FFFFFF');
          c.lineWidth = 1.6;
          c.stroke();
          env.setFont(12.5, 700, 'body');
          c.fillStyle = P.primaryDeep;
          c.fillText(String(day), cx - 1.5, cy - 0.4);
          drawCurrencyIcon(c, cx + 10.5, cy + 7.5, 6.4, themeId);
          if (isToday) {
            c.beginPath();
            c.arc(cx, cy - 1, 17.8, 0, Math.PI * 2);
            c.strokeStyle = P.primary;
            c.lineWidth = 2;
            c.stroke();
          }
        } else if (isToday) {
          // 今天未签：主色浅底 + 虚线圆 + 右上小红点
          c.beginPath();
          c.arc(cx, cy - 1, 14.5, 0, Math.PI * 2);
          c.fillStyle = mixHex(P.primary, 14, '#FFFFFF');
          c.fill();
          c.save();
          c.strokeStyle = P.primary;
          c.lineWidth = 2;
          c.setLineDash([4, 3]);
          c.beginPath();
          c.arc(cx, cy - 1, 14.5, 0, Math.PI * 2);
          c.stroke();
          c.restore();
          env.setFont(13, 700, 'body');
          c.fillStyle = P.primaryDeep;
          c.fillText(String(day), cx, cy - 0.4);
          c.beginPath();
          c.arc(cx + 11, cy - 12, 3.6, 0, Math.PI * 2);
          c.fillStyle = '#FF5A5F';
          c.fill();
          c.strokeStyle = '#FFFFFF';
          c.lineWidth = 1.3;
          c.stroke();
        } else {
          env.setFont(12.5, isFuture ? 600 : 700, 'body');
          c.fillStyle = isFuture
            ? rgba(P.muted, 0.5)
            : col === 0 || col === 6
              ? mixHex(P.primary, 40, P.muted)
              : P.text;
          c.fillText(String(day), cx, cy - 0.4);
        }
      }
    }

    // 签到按钮 / 已签到（禁用态）
    const btnY = cardY + cardH + 12;
    if (canCheckin(wallet, today)) {
      const reward = nextCheckinReward(wallet, today);
      drawButton(env, {
        id: 'ck-btn',
        x: 16,
        y: btnY,
        w: W - 32,
        h: CHECKIN_BTN_H,
        label: t('checkin.btn', { n: reward, currency: cur }),
        variant: 'primary',
        icon: 'star',
        fontSize: 15,
        onTap: () => doCheckin(),
      });
    } else {
      drawButton(env, {
        id: 'ck-btn',
        x: 16,
        y: btnY,
        w: W - 32,
        h: CHECKIN_BTN_H,
        label: t('checkin.btnDone'),
        variant: 'primary',
        state: 'disabled',
        fontSize: 14,
      });
    }
    // 连签说明小字
    env.setFont(9.8, 600, 'body');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(t('checkin.cycleHint', { n: 20, currency: cur }), W / 2, btnY + CHECKIN_BTN_H + 4 + 7);
    // S23 返工：和真人联机打完一局 +1 币（每日上限 10），顺便显示今天已拿多少
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(
      t('checkin.playHint', { currency: cur, n: playCoinsToday(wallet, today), cap: DAILY_PLAY_COIN_CAP }),
      W / 2,
      btnY + CHECKIN_BTN_H + 4 + 7 + 14,
    );
  }

  function doCheckin(): void {
    const cur = currencyName(host.getThemeId());
    const res = host.checkIn();
    if (!res.ok) {
      showToast(t('checkin.doneToast'), 'info');
      host.requestRender();
      return;
    }
    showToast(t('checkin.okToast', { n: res.reward, currency: cur }), 'success');
    host.requestRender();
  }

  /** 集市商品卡片（3 列）：预览 + 名称 + 状态 + 底部兑换/使用胶囊 */
  function drawShopCard(env: UiEnv, item: ShopItem, x: number, y: number, w: number, h: number): void {
    const c = env.ctx;
    const P = env.P;
    const wallet = host.getWallet();
    const pf = host.getProfile();
    const themeId = host.getThemeId();
    const owned = wallet.owned.indexOf(item.id) >= 0;
    const inUse = isItemInUse(wallet, item.id, pf.avatar);
    const isAvatarItem = item.cat === 'avatar' || item.cat === 'preset';
    const id = `shop-item-${item.id}`;
    const pressed = host.pressed.pressedId === id;
    const yy = y + (pressed ? 1.5 : 0);
    c.save();
    shadowOn(c, env.k, rgba(inUse ? P.primary : P.text, inUse ? 0.16 : 0.07), inUse ? 9 : 6, inUse ? 3 : 2);
    fillRRon(c, x, yy, w, h, 16, inUse ? mixHex(P.primary, 9, P.surface) : '#FFFFFF');
    c.restore();
    strokeRRon(c, x + 0.9, yy + 0.9, w - 1.8, h - 1.8, 15.2, inUse ? P.primary : P.creamBorder, inUse ? 2 : 1.5);

    // 预览区
    const pcx = x + w / 2;
    const pcy = yy + 38;
    if (item.cat === 'frame') {
      drawSampleAvatar(c, pcx, pcy, 17, P);
      drawAvatarFrame(c, pcx, pcy, 17, item.id, P);
    } else if (item.cat === 'table') {
      const sw = 64;
      const sh = 46;
      const sx = pcx - sw / 2;
      const sy = pcy - sh / 2;
      c.save();
      rrPathOn(c, sx, sy, sw, sh, 12);
      c.clip();
      drawTablecloth(c, sx, sy, sw, sh, item.id, P, true);
      c.restore();
      strokeRRon(c, sx + 0.6, sy + 0.6, sw - 1.2, sh - 1.2, 11.4, P.creamBorder, 1.4);
    } else if (isAvatarItem) {
      const img = host.getAvatarImage(item.id);
      c.save();
      shadowOn(c, env.k, rgba(P.text, 0.14), 6, 2);
      c.beginPath();
      c.arc(pcx, pcy, 22, 0, Math.PI * 2);
      c.fillStyle = P.surfaceAlt;
      c.fill();
      c.restore();
      if (img) {
        c.save();
        c.beginPath();
        c.arc(pcx, pcy, 22, 0, Math.PI * 2);
        c.clip();
        drawCoverOn(c, img, pcx - 22, pcy - 22, 44, 44);
        c.restore();
      } else {
        drawSampleAvatar(c, pcx, pcy, 22, P);
      }
      c.beginPath();
      c.arc(pcx, pcy, 22.4, 0, Math.PI * 2);
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 1.8;
      c.stroke();
    } else {
      drawShardIcon(c, pcx, pcy, 44, P);
    }

    // 名称
    env.setFont(11.5, 700, 'display');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, t(item.nameKey), w - 10), pcx, yy + 77);

    // 副信息：已拥有
    let sub = '';
    if (!inUse && owned) sub = t('market.owned');
    if (sub) {
      env.setFont(9.2, 600, 'body');
      c.fillStyle = rgba(P.muted, 0.95);
      c.fillText(sub, pcx, yy + 92);
    }

    // 底部操作胶囊
    const pillX = x + 8;
    const pillW = w - 16;
    const pillH = 24;
    const pillY = yy + h - 8 - pillH;
    if (!owned) {
      if (item.unlockOnly) {
        fillRRon(c, pillX, pillY, pillW, pillH, 12, P.disabledBg);
        env.setFont(9.4, 700, 'body');
        c.fillStyle = P.disabledText;
        c.fillText(t('market.unlockOnly'), pcx, pillY + 12.4);
      } else {
        const afford = wallet.coins >= item.price;
        fillRRon(c, pillX, pillY, pillW, pillH, 12, afford ? P.primary : P.disabledBg);
        drawCurrencyIcon(c, pillX + 14, pillY + 12, 7.2, themeId);
        env.setFont(10.5, 700, 'body');
        c.textAlign = 'left';
        c.fillStyle = afford ? P.onPrimary : P.disabledText;
        c.fillText(String(item.price), pillX + 24, pillY + 12.4);
        c.textAlign = 'right';
        env.setFont(9.4, 700, 'body');
        c.fillText(t('market.buy'), pillX + pillW - 7, pillY + 12.4);
      }
    } else if (inUse) {
      fillRRon(c, pillX, pillY, pillW, pillH, 12, mixHex(P.primary, 14, '#FFFFFF'));
      strokeRRon(c, pillX + 0.7, pillY + 0.7, pillW - 1.4, pillH - 1.4, 11.3, P.primary, 1.4);
      env.setFont(10.2, 700, 'body');
      c.fillStyle = P.primaryDeep;
      c.fillText(t('market.inUse'), pcx, pillY + 12.4);
    } else {
      fillRRon(c, pillX, pillY, pillW, pillH, 12, P.primary);
      env.setFont(10.4, 700, 'body');
      c.fillStyle = P.onPrimary;
      c.fillText(isAvatarItem ? t('market.wear') : t('market.use'), pcx, pillY + 12.4);
    }
    env.addHit(id, x, y, w, h, () => tapShopItem(item));
  }

  /** 点已拥有的装扮：头像 → 换上；头像框 / 桌布 → 佩戴或再点卸下（与卡片/星愿奖励行共用） */
  function useOwnedItem(item: ShopItem): void {
    const pf = host.getProfile();
    const isAvatarItem = item.cat === 'avatar' || item.cat === 'preset';
    if (isAvatarItem && pf.avatar === item.id) {
      showToast(t('market.inUseToast'), 'info');
      host.requestRender();
      return;
    }
    const res = host.equipItem(item.id);
    if (!res.ok) {
      showToast(res.error === 'NOT_OWNED' ? t('market.alreadyToast') : t('market.useFailed'), 'error');
      host.requestRender();
      return;
    }
    if (isAvatarItem) showToast(t('market.avatarToast', { name: t(item.nameKey) }), 'success');
    else showToast(t(res.equipped ? 'market.equipToast' : 'market.unequipToast', { name: t(item.nameKey) }), 'success');
    host.requestRender();
  }

  function tapShopItem(item: ShopItem): void {
    const cur = currencyName(host.getThemeId());
    const pf = host.getProfile();
    const owned = pf.wallet.owned.indexOf(item.id) >= 0;
    if (!owned) {
      if (item.unlockOnly) {
        // 星愿进度 / 碎片解锁的奖励不能直接买，只能攒够碎片自动解锁
        showToast(t('market.unlockOnlyToast'), 'info');
        host.requestRender();
        return;
      }
      const res = host.buyItem(item.id);
      if (!res.ok) {
        if (res.error === 'NO_COINS') showToast(t('market.noCoins', { currency: cur }), 'error');
        else if (res.error === 'ALREADY') showToast(t('market.alreadyToast'), 'info');
        else if (res.error === 'MAXED') showToast(t('market.maxedToast'), 'info');
        host.requestRender();
        return;
      }
      if (res.unlocked) {
        const unlockedItem = getShopItem(res.unlocked);
        showToast(t('market.unlockToast', { name: t(unlockedItem ? unlockedItem.nameKey : item.nameKey) }), 'success', 2600);
      } else if (item.cat === 'shard') {
        showToast(t('market.shardToast', { n: host.getWallet().shards, max: SHARD_MAX }), 'success');
      } else {
        showToast(t('market.buyToast', { name: t(item.nameKey) }), 'success');
      }
      host.requestRender();
      return;
    }
    if (item.cat === 'shard') {
      showToast(t('market.maxedToast'), 'info');
      host.requestRender();
      return;
    }
    useOwnedItem(item);
  }

  /** 星愿进度条卡片：标题 + 彩虹进度条 + 四个档位节点（3 / 7 / 11 / 15）+ 下一档提示 */
  function drawShardProgressCard(env: UiEnv, x: number, y: number, w: number, h: number): void {
    const c = env.ctx;
    const P = env.P;
    const wallet = host.getWallet();
    const shards = Math.max(0, Math.min(SHARD_MAX, wallet.shards));
    c.save();
    shadowOn(c, env.k, rgba(P.primary, 0.14), 14, 5);
    fillRRon(c, x, y, w, h, 20, '#FFFFFF');
    c.restore();
    strokeRRon(c, x + 1, y + 1, w - 2, h - 2, 19, P.creamBorder, 1.6);
    // 角落柔光装饰（随主题主色）
    c.save();
    c.beginPath();
    c.arc(x + w - 4, y + 4, 42, 0, Math.PI * 2);
    c.fillStyle = rgba(P.primary, 0.07);
    c.fill();
    c.restore();

    // 标题 + 累计碎片数量
    env.setFont(12.5, 700, 'display');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.text;
    c.fillText(t('shard.progressTitle'), x + 16, y + 17);
    env.setFont(10.2, 600, 'body');
    c.textAlign = 'right';
    c.fillStyle = P.muted;
    c.fillText(t('shard.progressCount', { n: shards, max: SHARD_MAX }), x + w - 16, y + 17.6);

    // 彩虹进度条
    const barX = x + 16;
    const barW = w - 32;
    const barH = 10;
    const barY = y + 30;
    const barCy = barY + barH / 2;
    fillRRon(c, barX, barY, barW, barH, barH / 2, mixHex(P.primary, 12, '#FFFFFF'));
    if (shards > 0) {
      c.save();
      rrPathOn(c, barX, barY, barW, barH, barH / 2);
      c.clip();
      const g = c.createLinearGradient(barX, 0, barX + barW, 0);
      g.addColorStop(0, '#FF9EC8');
      g.addColorStop(0.28, '#FFD36E');
      g.addColorStop(0.52, '#8FE3B4');
      g.addColorStop(0.76, '#8CC6FF');
      g.addColorStop(1, '#B79CFF');
      c.fillStyle = g;
      const fw = Math.max(barH, (barW * shards) / SHARD_MAX);
      c.fillRect(barX, barY, fw, barH);
      c.restore();
    }

    // 四个档位节点（3 / 7 / 11 / 15）：已达成金色对勾 / 下一档主色亮点 / 后续灰点
    const next = nextShardMilestone(wallet);
    const nodePad = 9;
    for (const m of shardMilestones(wallet)) {
      const ratio = m.at / SHARD_MAX;
      const nx = barX + nodePad + ratio * (barW - nodePad * 2);
      const isNext = !!next && next.at === m.at;
      c.beginPath();
      c.arc(nx, barCy, 7.2, 0, Math.PI * 2);
      c.fillStyle = m.achieved ? '#FFD86B' : '#FFFFFF';
      c.fill();
      c.strokeStyle = m.achieved ? '#FFFFFF' : isNext ? P.primary : rgba(P.muted, 0.4);
      c.lineWidth = m.achieved ? 1.6 : isNext ? 1.8 : 1.4;
      c.stroke();
      if (m.achieved) {
        drawIconOn(c, 'check', nx, barCy + 0.2, 8.4, '#A86B12', false);
      } else {
        c.beginPath();
        c.arc(nx, barCy, isNext ? 2.5 : 2, 0, Math.PI * 2);
        c.fillStyle = isNext ? P.primary : rgba(P.muted, 0.45);
        c.fill();
      }
      env.setFont(9, 700, 'body');
      c.textAlign = 'center';
      c.fillStyle = m.achieved ? P.primaryDeep : rgba(P.muted, 0.95);
      c.fillText(String(m.at), nx, barY + barH + 13.5);
    }

    // 下一档提示 / 全部解锁
    drawIconOn(c, 'sparkle', x + 23, y + 74.4, 11, P.primary, false);
    env.setFont(10, 700, 'body');
    c.textAlign = 'left';
    c.fillStyle = P.primaryDeep;
    const hintTxt = next
      ? t('shard.nextHint', { left: next.left, name: t(next.item.nameKey) })
      : t('shard.allDone');
    c.fillText(ellipsisEnv(env, hintTxt, w - 56), x + 33, y + 75);
  }

  /** 星愿奖励行：预览 + 名称 / 说明 + 右侧胶囊（还差 N 枚 / 使用 / 换上 / 使用中） */
  function drawShardMilestoneRow(env: UiEnv, ms: ShardMilestoneStatus, x: number, y: number, w: number, h: number): void {
    const c = env.ctx;
    const P = env.P;
    const pf = host.getProfile();
    const item = ms.item;
    const id = `shard-ms-${item.id}`;
    const inUse = isItemInUse(pf.wallet, item.id, pf.avatar);
    const isAvatarItem = item.cat === 'avatar' || item.cat === 'preset';
    const pressed = host.pressed.pressedId === id;
    const yy = y + (pressed ? 1.2 : 0);
    c.save();
    shadowOn(c, env.k, rgba(ms.achieved ? P.primary : P.text, ms.achieved ? 0.1 : 0.05), 8, 2.5);
    fillRRon(c, x, yy, w, h, 16, ms.achieved ? mixHex(P.primary, 6, '#FFFFFF') : '#FFFFFF');
    c.restore();
    strokeRRon(c, x + 0.9, yy + 0.9, w - 1.8, h - 1.8, 15.2, ms.achieved ? mixHex(P.primary, 52, P.creamBorder) : P.creamBorder, ms.achieved ? 1.8 : 1.4);

    // 左侧预览框（头像框 / 桌布 / 头像）
    const box = 44;
    const bx = x + 8;
    const by = yy + (h - box) / 2;
    const pcx = bx + box / 2;
    const pcy = by + box / 2;
    c.save();
    rrPathOn(c, bx, by, box, box, 13);
    c.clip();
    c.fillStyle = mixHex(P.primary, 9, P.surfaceAlt);
    c.fillRect(bx, by, box, box);
    if (item.cat === 'frame') {
      drawSampleAvatar(c, pcx, pcy + 1, 10.5, P);
      drawAvatarFrame(c, pcx, pcy + 1, 10.5, item.id, P);
    } else if (item.cat === 'table') {
      const tw = 36;
      const th = 28;
      const tx = pcx - tw / 2;
      const ty = pcy - th / 2;
      drawTablecloth(c, tx, ty, tw, th, item.id, P, true);
      strokeRRon(c, tx + 0.5, ty + 0.5, tw - 1, th - 1, 6, P.creamBorder, 1.2);
    } else {
      const img = host.getAvatarImage(item.id);
      c.save();
      c.beginPath();
      c.arc(pcx, pcy, 15.5, 0, Math.PI * 2);
      c.clip();
      if (img) {
        drawCoverOn(c, img, pcx - 15.5, pcy - 15.5, 31, 31);
      } else {
        c.fillStyle = P.surfaceAlt;
        c.fillRect(pcx - 15.5, pcy - 15.5, 31, 31);
        drawSampleAvatar(c, pcx, pcy, 15.5, P);
      }
      c.restore();
      c.beginPath();
      c.arc(pcx, pcy, 15.5, 0, Math.PI * 2);
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 1.6;
      c.stroke();
    }
    if (!ms.achieved) {
      c.fillStyle = 'rgba(255,255,255,0.58)';
      c.fillRect(bx, by, box, box);
    }
    c.restore();
    if (!ms.achieved) {
      // 右下角小锁徽标
      c.beginPath();
      c.arc(bx + box - 7, by + box - 7, 7, 0, Math.PI * 2);
      c.fillStyle = rgba(P.text, 0.72);
      c.fill();
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 1.5;
      c.stroke();
      drawIconOn(c, 'lock', bx + box - 7, by + box - 6.8, 7.6, '#FFFFFF', false);
    }

    // 名称 + 说明
    const pillW = 68;
    const pillH = 28;
    const pillX = x + w - 8 - pillW;
    const pillY = yy + (h - pillH) / 2;
    const textX = bx + box + 10;
    const textW = pillX - 6 - textX;
    env.setFont(11.6, 700, 'display');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = ms.achieved ? P.text : rgba(P.text, 0.82);
    c.fillText(ellipsisEnv(env, t(item.nameKey), textW), textX, yy + 20);
    env.setFont(9.2, 600, 'body');
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(ellipsisEnv(env, t(item.descKey), textW), textX, yy + 37);

    // 右侧胶囊
    if (!ms.achieved) {
      fillRRon(c, pillX, pillY, pillW, pillH, 14, P.disabledBg);
      env.setFont(9.4, 700, 'body');
      c.textAlign = 'center';
      c.fillStyle = P.disabledText;
      c.fillText(t('shard.needLeft', { n: ms.left }), pillX + pillW / 2, pillY + 14.4);
    } else if (inUse) {
      fillRRon(c, pillX, pillY, pillW, pillH, 14, mixHex(P.primary, 14, '#FFFFFF'));
      strokeRRon(c, pillX + 0.7, pillY + 0.7, pillW - 1.4, pillH - 1.4, 13.3, P.primary, 1.4);
      env.setFont(9.8, 700, 'body');
      c.textAlign = 'center';
      c.fillStyle = P.primaryDeep;
      c.fillText(t('market.inUse'), pillX + pillW / 2, pillY + 14.4);
    } else {
      fillRRon(c, pillX, pillY, pillW, pillH, 14, P.primary);
      env.setFont(10.2, 700, 'body');
      c.textAlign = 'center';
      c.fillStyle = P.onPrimary;
      c.fillText(isAvatarItem ? t('market.wear') : t('market.use'), pillX + pillW / 2, pillY + 14.4);
    }
    env.addHit(id, x, y, w, h, () => {
      if (!ms.achieved) {
        showToast(t('shard.lockedToast', { n: ms.left }), 'info');
        host.requestRender();
        return;
      }
      useOwnedItem(item);
    });
  }

  /** 星愿进度底部：兑换主题碎片入口行（碎片图标 + 名称说明 + 价格按钮 / 已集齐） */
  function drawShardBuyRow(env: UiEnv, x: number, y: number, w: number, h: number): void {
    const c = env.ctx;
    const P = env.P;
    const wallet = host.getWallet();
    const themeId = host.getThemeId();
    const item = getShopItem(SHARD_ITEM_ID);
    if (!item) return;
    const id = `shop-item-${item.id}`;
    const pressed = host.pressed.pressedId === id;
    const yy = y + (pressed ? 1.5 : 0);
    const maxed = wallet.shards >= SHARD_MAX;
    c.save();
    shadowOn(c, env.k, rgba(P.text, 0.07), 6, 2);
    fillRRon(c, x, yy, w, h, 16, '#FFFFFF');
    c.restore();
    strokeRRon(c, x + 0.9, yy + 0.9, w - 1.8, h - 1.8, 15.2, P.creamBorder, 1.5);

    drawShardIcon(c, x + 32, yy + h / 2, 38, P);

    const pillW = 88;
    const pillH = 30;
    const pillX = x + w - 10 - pillW;
    const pillY = yy + (h - pillH) / 2;
    const textX = x + 58;
    const textW = pillX - 8 - textX;
    env.setFont(11.6, 700, 'display');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = P.text;
    c.fillText(t(item.nameKey), textX, yy + 22);
    env.setFont(9.2, 600, 'body');
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(ellipsisEnv(env, t('shard.buySub'), textW), textX, yy + 40);

    if (maxed) {
      fillRRon(c, pillX, pillY, pillW, pillH, 15, P.disabledBg);
      env.setFont(10, 700, 'body');
      c.textAlign = 'center';
      c.fillStyle = P.disabledText;
      c.fillText(t('shard.maxedBtn'), pillX + pillW / 2, pillY + 15.4);
    } else {
      const afford = wallet.coins >= item.price;
      fillRRon(c, pillX, pillY, pillW, pillH, 15, afford ? P.primary : P.disabledBg);
      drawCurrencyIcon(c, pillX + 17, pillY + 15, 8, themeId);
      env.setFont(11, 700, 'body');
      c.textAlign = 'left';
      c.fillStyle = afford ? P.onPrimary : P.disabledText;
      c.fillText(String(item.price), pillX + 28, pillY + 15.4);
      c.textAlign = 'right';
      env.setFont(9.4, 700, 'body');
      c.fillText(t('market.buy'), pillX + pillW - 9, pillY + 15.4);
    }
    env.addHit(id, x, y, w, h, () => tapShopItem(item));
  }

  /** 「主题碎片」分类：星愿进度条 + 四档奖励行 + 兑换碎片入口 + 底部提示 */
  function renderShardShop(env: UiEnv, gridY: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const cardX = 16;
    const cardW = W - 32;
    drawShardProgressCard(env, cardX, gridY, cardW, SHARD_PROGRESS_H);
    let y = gridY + SHARD_PROGRESS_H + 10;
    for (const ms of shardMilestones(host.getWallet())) {
      drawShardMilestoneRow(env, ms, cardX, y, cardW, SHARD_ROW_H);
      y += SHARD_ROW_H + SHARD_ROW_GAP;
    }
    y += 10 - SHARD_ROW_GAP;
    drawShardBuyRow(env, cardX, y, cardW, SHARD_BUY_H);
    y += SHARD_BUY_H + 10;
    env.setFont(9.8, 600, 'body');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(ellipsisEnv(env, t('market.hint.shard'), W - 32), W / 2, y + SHARD_HINT_H / 2);
  }

  /** 「喵喵集市 / 宝物商城」tab：分类 chips + 3 列商品卡 + 底部提示 */
  function renderShop(env: UiEnv, topY: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    drawWalletStatusRow(env, topY);

    // 分类 chips（S23 返工：5 个分类：头像框 / 专属桌布 / 普通头像 / 限定头像 / 主题碎片）
    const chipsY = topY + CHECKIN_STATUS_H + 8;
    const gap = 6;
    const cw = (W - 32 - gap * (SHOP_CATS.length - 1)) / SHOP_CATS.length;
    for (let i = 0; i < SHOP_CATS.length; i += 1) {
      const cat = SHOP_CATS[i];
      const id = `shop-cat-${cat}`;
      const active = state.shopCat === cat;
      const x = 16 + i * (cw + gap);
      const pressed = host.pressed.pressedId === id;
      const yy = chipsY + (pressed ? 1 : 0);
      fillRRon(c, x, yy, cw, 30, 15, active ? P.primary : '#FFFFFF');
      if (!active) strokeRRon(c, x + 0.8, yy + 0.8, cw - 1.6, 28.4, 14.2, P.creamBorder, 1.4);
      env.setFont(11, 700, 'body');
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = active ? P.onPrimary : P.muted;
      c.fillText(ellipsisEnv(env, t(`market.cat.${cat}`), cw - 8), x + cw / 2, yy + 15.4);
      env.addHit(id, x, yy, cw, 30, () => {
        if (state.shopCat !== cat) {
          state.shopCat = cat;
          host.requestRender();
        }
      });
    }

    // 商品卡片：3 列；行数按当前分类商品数（普通头像 9 个 = 3 行），面板高度随行数变化
    const gridY = chipsY + 30 + 12;
    if (state.shopCat === 'shard') {
      // 主题碎片分类：星愿进度条 + 多档奖励 + 兑换碎片入口
      renderShardShop(env, gridY);
      return;
    }
    const items = shopItemsByCat(state.shopCat);
    const rows = shopRows(state.shopCat);
    const cols = SHOP_COLS;
    const cgap = SHOP_CARD_GAP;
    const cardW = (W - 32 - cgap * (cols - 1)) / cols;
    for (let i = 0; i < items.length; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      drawShopCard(env, items[i], 16 + col * (cardW + cgap), gridY + row * (SHOP_CARD_H + SHOP_ROW_GAP), cardW, SHOP_CARD_H);
    }

    // 底部提示（当前分类的用法说明）
    const hintY = gridY + rows * SHOP_CARD_H + (rows - 1) * SHOP_ROW_GAP + 12;
    env.setFont(9.8, 600, 'body');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(ellipsisEnv(env, t(`market.hint.${state.shopCat}`), W - 32), W / 2, hintY);
  }

  /** 面板底部 tab 栏：每日签到 / 喵喵集市（宝物商城） */
  function renderCheckinTabBar(env: UiEnv, sheetY: number, sheetH: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const themeId = host.getThemeId();
    const barX = 16;
    const barW = W - 32;
    const barY = sheetY + sheetH - env.safeBottom - 10 - CHECKIN_TABBAR_H;
    fillRRon(c, barX, barY, barW, CHECKIN_TABBAR_H, 20, mixHex(P.primary, 7, P.surfaceAlt));
    strokeRRon(c, barX + 0.8, barY + 0.8, barW - 1.6, CHECKIN_TABBAR_H - 1.6, 19.2, P.creamBorder, 1.4);
    const tabs: { key: CheckinTab; icon: string; label: string }[] = [
      { key: 'calendar', icon: 'calendar', label: t('checkin.tab') },
      { key: 'shop', icon: 'shop', label: marketName(themeId) },
    ];
    const tw = (barW - 8) / 2;
    for (let i = 0; i < tabs.length; i += 1) {
      const tb = tabs[i];
      const id = `ck-tab-${tb.key}`;
      const active = state.checkinTab === tb.key;
      const x = barX + 4 + i * tw;
      const y = barY + 4;
      const h = CHECKIN_TABBAR_H - 8;
      if (active) {
        c.save();
        shadowOn(c, env.k, rgba(P.primary, 0.28), 8, 3);
        fillRRon(c, x, y, tw, h, 16, P.primary);
        c.restore();
      }
      env.setFont(12.5, 700, 'display');
      const twTxt = env.measure(tb.label);
      const iconS = 16;
      const totalW = iconS + 6 + twTxt;
      const startX = x + (tw - totalW) / 2;
      drawIconOn(c, tb.icon, startX + iconS / 2, y + h / 2 + 0.2, iconS, active ? P.onPrimary : P.muted, false);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = active ? P.onPrimary : P.muted;
      c.fillText(tb.label, startX + iconS + 6, y + h / 2 + 0.4);
      env.addHit(id, x, y, tw, h, () => {
        if (state.checkinTab !== tb.key) {
          state.checkinTab = tb.key;
          host.requestRender();
        }
      });
    }
  }

  function renderCheckinSheet(env: UiEnv, topY: number, sheetY: number, sheetH: number): void {
    if (state.checkinTab === 'calendar') renderCheckinCalendar(env, topY);
    else renderShop(env, topY);
    renderCheckinTabBar(env, sheetY, sheetH);
  }

  /* ========================================================================== *
   * S24：大厅「玩法速览」面板（五款桌游 30 秒看懂）
   * ========================================================================== */

  function rulesSheetBaseH(env: UiEnv): number {
    return Math.min(660, Math.max(440, env.h - env.safeTop - 110));
  }

  function renderRulesSheet(env: UiEnv, topY: number, sheetY: number, sheetH: number): void {
    const W = env.w;
    const themes = listThemes();
    const rt = themes.find((x) => x.themeId === host.getThemeId()) || themes[0];
    const mode = rulesModeOf(rt.themeId);
    const games = rt.games.map((g) => ({ key: rulesGameKeyOf(g.gameId), title: g.title }));
    let idx = games.findIndex((g) => g.key === state.rulesGame);
    if (idx < 0) idx = 0;
    state.rulesGame = games[idx].key;
    const rc = rulesCtxFromUiEnv(env, host.pressed.pressedId);
    // 五款桌游切换胶囊
    drawRulesTabs(rc, {
      x: 16,
      y: topY,
      w: W - 32,
      h: RULES_TABS_H,
      labels: games.map((g) => g.title),
      active: idx,
      prefix: 'rules-game',
      gap: 6,
      onPick: (i) => {
        const next = games[i];
        if (!next || next.key === state.rulesGame) return;
        state.rulesGame = next.key;
        state.rulesScroll = 0;
        state.rulesMax = 0;
        host.requestRender();
      },
    });
    const btnY = sheetY + sheetH - env.safeBottom - 14 - RULES_BTN_H;
    const viewTop = topY + RULES_TABS_H + 10;
    const viewBottom = btnY - 10;
    const viewH = Math.max(80, viewBottom - viewTop);
    const book = quickRulesFor(state.rulesGame, mode);
    const res = drawRulesBook(rc, {
      book,
      page: 0,
      x: 18,
      w: W - 38,
      tabY: topY,
      tabH: RULES_TABS_H,
      viewTop,
      viewH,
      scroll: state.rulesScroll,
      showTabs: false,
      showPageTitle: true,
      prefix: 'rules-book',
      scrollbar: true,
    });
    state.rulesMax = res.maxScroll;
    if (state.rulesScroll > res.maxScroll) state.rulesScroll = res.maxScroll;
    if (state.rulesScroll < 0) state.rulesScroll = 0;
    // 滚动命中区（覆盖 sheet-panel，按住内容上下拖动滚动）
    env.addHit('rules-body', 14, viewTop, W - 28, viewH, () => {});
    drawButton(env, {
      id: 'rules-close',
      x: 20,
      y: btnY,
      w: W - 40,
      h: RULES_BTN_H,
      label: t('rules.close'),
      variant: 'primary',
      icon: 'check',
      fontSize: 14,
      onTap: () => {
        close();
        host.requestRender();
      },
    });
  }

  const render = (env: UiEnv): void => {
    if (state.kind && state.progress > 0.001) {
      if (state.kind === 'checkin') {
        const { baseH } = checkinSheetLayout(state.checkinTab, env.now, state.shopCat);
        state.sheetH = baseH + env.safeBottom;
        const themeId = host.getThemeId();
        const cur = currencyName(themeId);
        const isCal = state.checkinTab === 'calendar';
        drawBottomSheet(env, {
          h: baseH,
          progress: state.progress,
          title: isCal ? t('checkin.title') : marketName(themeId),
          subtitle: isCal ? t('checkin.subtitle', { currency: cur }) : t('market.subtitle', { currency: cur }),
          onClose: () => {
            close();
            host.requestRender();
          },
          children: (topY, sheetY, sheetH) => renderCheckinSheet(env, topY, sheetY, sheetH),
        });
      } else if (state.kind === 'theme') {
        const { baseH } = themeLayout(env);
        state.sheetH = baseH + env.safeBottom;
        drawBottomSheet(env, {
          h: baseH,
          progress: state.progress,
          title: t('themes.title'),
          subtitle: t('themes.lead'),
          onClose: () => {
            close();
            host.requestRender();
          },
          children: (topY, sheetY, sheetH) => renderThemeSheet(env, topY, sheetY, sheetH),
        });
      } else if (state.kind === 'rules') {
        const baseH = rulesSheetBaseH(env);
        state.sheetH = baseH + env.safeBottom;
        drawBottomSheet(env, {
          h: baseH,
          progress: state.progress,
          title: t('rules.quickTitle'),
          subtitle: t('rules.quickSub'),
          onClose: () => {
            close();
            host.requestRender();
          },
          children: (topY, sheetY, sheetH) => renderRulesSheet(env, topY, sheetY, sheetH),
        });
      } else {
        const baseH = 78 + PROFILE_CONTENT_H + 20;
        state.sheetH = baseH + env.safeBottom;
        drawBottomSheet(env, {
          h: baseH,
          progress: state.progress,
          title: t('me.title'),
          subtitle: t('me.subtitle'),
          onClose: () => {
            cancelProfile();
          },
          children: (topY, sheetY, sheetH) => renderProfileSheet(env, topY, sheetY, sheetH),
        });
      }
      hits = env.hits;
    } else {
      hits = [];
    }

    // Toast 最上层
    const ts = state.toast;
    if (ts) {
      const elapsed = env.now - ts.start;
      let a = 1;
      if (elapsed < 140) a = clampN(elapsed / 140, 0, 1);
      else if (elapsed > ts.dur - 220) a = clampN((ts.dur - elapsed) / 220, 0, 1);
      drawToast(env, { text: ts.text, kind: ts.kind, alpha: a });
    }
  };

  /* ---------- 命中测试 ---------- */

  function pickHit(x: number, y: number): UiHit | null {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (h.disabled) continue;
      if (x < h.x || x > h.x + h.w || y < h.y || y > h.y + h.h) continue;
      return h;
    }
    return null;
  }

  /* ---------- 指针状态机 ---------- */

  const pointerDown = (x: number, y: number): void => {
    if (!isOpen()) return;
    const now = Date.now();
    const hit = pickHit(x, y);
    const downHitId = hit ? hit.id : '';
    // 输入框聚焦时点其他位置：先收起键盘（输入框自身除外）
    if (state.nickFocused && downHitId !== 'pf-nick') blurNick();

    const ptr: Ptr = {
      x0: x,
      y0: y,
      t0: now,
      mode: 'none',
      hit: null,
      moved: false,
      sheetStartY: y,
      sheetStartP: state.progress,
      sheetLastY: y,
      sheetLastT: now,
      sheetSpeed: 0,
      downHitId,
      scrollStart: 0,
    };
    if (hit && hit.id === 'rules-body') {
      ptr.mode = 'scroll';
      ptr.scrollStart = state.rulesScroll;
    } else if (hit && hit.id === 'sheet-panel') {
      ptr.mode = 'sheet-drag';
      state.dragging = true;
      state.anim = null;
    } else if (hit) {
      ptr.mode = 'press';
      ptr.hit = hit;
      host.pressed.pressedId = hit.id;
    }
    active = ptr;
  };

  const pointerMove = (x: number, y: number): void => {
    const ptr = active;
    if (!ptr) return;
    const now = Date.now();
    const dx = x - ptr.x0;
    const dy = y - ptr.y0;
    if (ptr.mode === 'scroll') {
      if (state.kind !== 'rules') return;
      const next = clampN(ptr.scrollStart - dy, 0, state.rulesMax);
      if (Math.abs(next - state.rulesScroll) >= 0.4) {
        state.rulesScroll = next;
        host.requestRender();
      }
      return;
    }
    if (ptr.mode === 'sheet-drag') {
      const dtS = Math.max(1, now - ptr.sheetLastT);
      ptr.sheetSpeed = ptr.sheetSpeed * 0.65 + ((y - ptr.sheetLastY) / dtS) * 0.35;
      ptr.sheetLastY = y;
      ptr.sheetLastT = now;
      const dyS = y - ptr.sheetStartY;
      state.progress = clampN(ptr.sheetStartP - dyS / Math.max(1, state.sheetH), 0, 1);
      return;
    }
    if (ptr.mode === 'press') {
      if (!ptr.moved && Math.max(Math.abs(dx), Math.abs(dy)) > 6) {
        ptr.moved = true;
        host.pressed.pressedId = null;
        ptr.hit = null;
        // 按在按钮上又往下拉：若已进入弹层面板区域则转为下拉手势
        if (dy > 8 && !ptr.downHitId.startsWith('sheet-')) {
          ptr.mode = 'sheet-drag';
          ptr.sheetStartY = y;
          ptr.sheetStartP = state.progress;
          ptr.sheetLastY = y;
          ptr.sheetLastT = now;
          ptr.sheetSpeed = 0;
          state.dragging = true;
          state.anim = null;
        }
      }
    }
  };

  const pointerUp = (x: number, y: number): void => {
    const ptr = active;
    active = null;
    if (!ptr) return;
    const now = Date.now();
    if (ptr.mode === 'scroll') {
      host.pressed.pressedId = null;
      host.requestRender();
      return;
    }
    if (ptr.mode === 'sheet-drag') {
      state.dragging = false;
      const dyS = y - ptr.sheetStartY;
      if (dyS > 64 || ptr.sheetSpeed > 0.4 || state.progress < 0.55) {
        close();
      } else {
        state.anim = { from: state.progress, to: 1, t0: now, dur: 160 };
      }
      host.requestRender();
      return;
    }
    if (ptr.mode === 'press' && ptr.hit) {
      const hit = ptr.hit;
      if (host.pressed.pressedId === hit.id) {
        host.pressed.pressedId = null;
        hit.action();
      }
      host.requestRender();
      return;
    }
    host.pressed.pressedId = null;
  };

  const pointerCancel = (): void => {
    active = null;
    host.pressed.pressedId = null;
    if (state.dragging) {
      state.dragging = false;
      state.anim = { from: state.progress, to: state.open ? 1 : 0, t0: Date.now(), dur: 160 };
    }
  };

  /* ---------- 键盘（资料面板昵称输入） ---------- */

  const keyInput = (value: string): void => {
    if (state.kind !== 'profile' || !state.nickFocused) return;
    state.draftNick = Array.from(String(value || '').replace(/[\u0000-\u001f<>]/g, '')).slice(0, NICK_MAX).join('');
  };

  const keyConfirm = (value: string): void => {
    if (state.kind !== 'profile') return;
    if (value !== undefined && value !== null && String(value) !== '') {
      state.draftNick = Array.from(String(value).replace(/[\u0000-\u001f<>]/g, '')).slice(0, NICK_MAX).join('');
    }
    blinkAndBlur();
  };

  const keyComplete = (): void => {
    if (state.kind !== 'profile') return;
    if (state.nickFocused) {
      state.nickFocused = false;
      host.requestRender();
    }
  };

  function blinkAndBlur(): void {
    if (!state.nickFocused) return;
    state.nickFocused = false;
    host.hideKeyboard();
    host.requestRender();
  }

  return {
    openTheme,
    openProfile,
    openCheckin,
    openRules,
    close,
    reset,
    showToast,
    update,
    render,
    visible,
    active: activeNow,
    isOpen,
    pointerDown,
    pointerMove,
    pointerUp,
    pointerCancel,
    keyInput,
    keyConfirm,
    keyComplete,
  };
}
