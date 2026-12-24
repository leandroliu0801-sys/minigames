/**
 * BoardGame Hub 小游戏版 · 大厅弹层（S4）：主题面板 + 我的资料面板 + Toast
 *
 * 复用 S3 组件库（BottomSheet / Button / TextInput / Avatar / Toast），随当前主题自动换肤：
 *  - 主题面板：两套主题卡（封面缩略图 / 名称 / 风格标签 / tagline / 支持玩法 / 当前徽标），
 *    点卡片立即切换并重绘整页（面板保持打开，能直接看到整套换肤）；底部说明 + 「主题演示」+「关闭」。
 *  - 我的资料面板：头像预览 + 昵称 + 改昵称输入框（唤起键盘，最多 12 字，可「随机一个」）+
 *    头像池（首字 + 12 个预设动物头像）+ 云同步状态 + 取消 / 保存。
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
import { listThemes, t, type ThemeRuntime } from '../theme/index.ts';
import {
  AVATAR_IDS,
  NICK_MAX,
  randomNickname,
  sanitizeNickname,
  type UserProfile,
} from '../user/profile.ts';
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
};

export type LobbySheets = {
  openTheme: () => void;
  openProfile: () => void;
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

type SheetKind = 'theme' | 'profile';
type ToastKind = 'info' | 'success' | 'error';
type ToastState = { text: string; kind: ToastKind; start: number; dur: number };
type Anim = { from: number; to: number; t0: number; dur: number };
type Ptr = {
  x0: number;
  y0: number;
  t0: number;
  mode: 'none' | 'press' | 'sheet-drag';
  hit: UiHit | null;
  moved: boolean;
  sheetStartY: number;
  sheetStartP: number;
  sheetLastY: number;
  sheetLastT: number;
  sheetSpeed: number;
  /** 用于判定「轻点空白处收起键盘」前的原始按下点 */
  downHitId: string;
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
const PROFILE_BTN_Y = 278;
const PROFILE_BTN_H = 46;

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

  function renderProfileSheet(env: UiEnv, topY: number, sheetY: number, sheetH: number): void {
    const c = env.ctx;
    const P = env.P;
    const W = env.w;
    const pf = host.getProfile();
    state.profileTopY = topY;

    // 1) 头部：大头像 + 昵称 + 积分
    const avImg = pf.avatar ? host.getAvatarImage(pf.avatar) : null;
    drawAvatar(env, { cx: 46, cy: topY + 32, r: 30, label: firstChar(pf.nickname), image: avImg });
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    env.setFont(18, 700, 'display');
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, pf.nickname, W - 100), 90, topY + 23);
    env.setFont(10.5, 600, 'body');
    c.fillStyle = P.muted;
    c.fillText(t('lobby.points', { points: pf.points }), 90, topY + 47);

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
    env.setFont(10.5, 700, 'body');
    c.fillStyle = P.muted;
    c.fillText(t('me.avatar'), 20, topY + PROFILE_GRID_Y - 10);
    const total = AVATAR_IDS.length + 1;
    for (let i = 0; i < total; i++) {
      const id = i === 0 ? '' : AVATAR_IDS[i - 1];
      const { cx, cy } = avatarCellRect(env, i);
      const selected = state.draftAvatar === id;
      const img = id ? host.getAvatarImage(id) : null;
      if (selected) {
        c.beginPath();
        c.arc(cx, cy, 21.5, 0, Math.PI * 2);
        c.fillStyle = mixHex(P.primary, 16, P.surface);
        c.fill();
      }
      drawAvatar(env, { cx, cy, r: 17, label: firstChar(pf.nickname), image: img, ring: false });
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
      env.addHit(`pf-av-${i}`, cx - 22, cy - 22, 44, 44, () => {
        state.draftAvatar = avatarId;
        host.requestRender();
      });
    }

    // 5) 云同步状态
    env.setFont(9.8, 600, 'body');
    c.fillStyle = rgba(P.muted, 0.95);
    c.fillText(t(host.cloudOk() ? 'me.cloudOn' : 'me.cloudOff'), 20, topY + 262);

    // 6) 取消 / 保存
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

  const render = (env: UiEnv): void => {
    if (state.kind && state.progress > 0.001) {
      if (state.kind === 'theme') {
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
      } else {
        const baseH = 78 + 324 + 20;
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
    };
    if (hit && hit.id === 'sheet-panel') {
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
