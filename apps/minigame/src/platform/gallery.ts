/**
 * S3 · Canvas UI 组件库 —— 组件画廊（GalleryScreen）+ 页面栈示例（DetailScreen）
 *
 * 组件画廊是一个标准的 Screen（由 ScreenRouter 管理页面栈），从主题演示页顶部「组件库」进入：
 *   主题切换条 / Button（primary·ghost·soft·danger × default·disabled·loading + 按压反馈）/
 *   Tag + Avatar / ProgressBar / TextInput（wx.showKeyboard 唤起键盘、支持中文输入）/
 *   横向 Chip 行（横滑 ScrollView）/ Card（带封面、虚线卡）/ 页面栈 push·pop / BottomSheet（220ms 上滑入场、
 *   下拉拖动关闭、遮罩与关闭钮关闭）/ Dialog / Toast（1.8s 自动消失）。
 * 整页纵向 ScrollView 带阻尼拖拽 + 惯性 + 越界回弹；所有组件颜色/圆角/字体由当前主题 tokens 派生，切主题即换肤。
 */
import type { ThemeRuntime } from '../theme/index.ts';
import type { Screen, ScreenRouter } from './router.ts';
import { hitAt } from './router.ts';
import type { UiEnv, UiHit } from './core.ts';
import {
  drawAvatar,
  drawBottomSheet,
  drawButton,
  drawCard,
  drawChip,
  drawDialog,
  drawProgressBar,
  drawScreenBg,
  drawTag,
  drawTextInput,
  drawToast,
  drawTopBar,
  ellipsisEnv,
  wrapLinesEnv,
  type TagTone,
} from './components.ts';
import { clampN, fillRRon, rgba } from './style.ts';
import {
  createScrollState,
  scrollBeginDrag,
  scrollDrag,
  scrollEndDrag,
  scrollGlideTo,
  scrollSetBounds,
  scrollStep,
  type ScrollState,
} from './scroll.ts';

export type GalleryHost = {
  /** 与宿主共享的按压态（env.pressedId 来源） */
  pressed: { pressedId: string | null };
  getTheme(): ThemeRuntime;
  getImages(): Record<string, any>;
  getCapsuleRight(): number;
  /** 切换主题（宿主 setTheme + 同步绑定 + 预加载封面） */
  switchTheme(): void;
  /** 退出画廊（清空页面栈并回到主题演示页） */
  close(): void;
  showKeyboard(opts: { defaultValue?: string; maxLength?: number; multiple?: boolean; confirmHold?: boolean; confirmType?: string }): void;
  hideKeyboard(): void;
  /** 请求宿主立即重绘一帧（操作反馈即时可见；不依赖下一帧动画循环） */
  requestRender(): void;
};

type ToastKind = 'info' | 'success' | 'error';

type Ptr = {
  x0: number;
  y0: number;
  t0: number;
  mode: 'pending' | 'press' | 'scroll' | 'hscroll' | 'sheet-drag' | 'none';
  hit: UiHit | null;
  canV: boolean;
  canH: boolean;
  moved: boolean;
  sheetStartY: number;
  sheetStartP: number;
  sheetLastY: number;
  sheetLastT: number;
  sheetSpeed: number;
};

/** 底部版本微字（画廊/二级页面自绘：位于弹层/弹窗之下，被遮罩覆盖而不悬浮其上） */
function drawFooter(env: UiEnv): void {
  const c = env.ctx;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = rgba(env.P.muted, 0.84);
  env.setFont(9.5, 600, 'display');
  c.fillText(`v${__APP_VERSION__} · ${__BUILD_TAG__}`, env.w / 2, env.h - env.safeBottom - 5);
  c.restore();
}

/* ========================================================================== *
 * 组件画廊
 * ========================================================================== */

export function createGalleryScreen(host: GalleryHost, router: ScreenRouter): Screen {
  const vScroll: ScrollState = createScrollState();
  const hScroll: ScrollState = createScrollState();
  const state = {
    count: 0,
    loadingUntil: 0,
    inputValue: '',
    inputFocused: false,
    chipIdx: 0,
    toast: null as { text: string; kind: ToastKind; start: number; dur: number } | null,
    sheet: {
      open: false,
      progress: 0,
      anim: null as { from: number; to: number; t0: number; dur: number } | null,
      dragging: false,
      dragStartY: 0,
      dragStartP: 0,
      sheetH: 320,
    },
    dialog: {
      open: false,
      alpha: 0,
      anim: null as { from: number; to: number; t0: number; dur: number } | null,
    },
    /** 上一帧量出的可滚动范围（下一帧开始前写入 ScrollState） */
    vMax: 0,
    hMax: 0,
    /** 输入框在屏幕坐标里的位置（聚焦时据此把它滚到键盘上方） */
    inputScreenY: 0,
    scrollTop: 0,
  };

  let hits: UiHit[] = [];
  let contentStart = 0;
  let contentEnd = 0;
  let scrollTop = 0;
  let chipY0 = 0;
  let chipY1 = 0;
  let active: Ptr | null = null;

  /* ---------- Toast / 输入框 / 弹层状态切换 ---------- */

  function showToast(text: string, kind: ToastKind = 'info'): void {
    state.toast = { text, kind, start: Date.now(), dur: 1800 };
    host.requestRender();
  }

  function blurInput(): void {
    if (!state.inputFocused) return;
    state.inputFocused = false;
    host.hideKeyboard();
    host.requestRender();
  }

  function focusInput(): void {
    state.inputFocused = true;
    host.showKeyboard({
      defaultValue: state.inputValue,
      maxLength: 20,
      multiple: false,
      confirmHold: false,
      confirmType: 'done',
    });
    // 把输入框滚到可视区偏上（为系统键盘/预览壳输入条让出下方空间）
    const want = vScroll.offset + (state.inputScreenY - (state.scrollTop + 86));
    scrollGlideTo(vScroll, want, Date.now(), 240);
    host.requestRender();
  }

  function openSheet(): void {
    blurInput();
    const s = state.sheet;
    s.open = true;
    s.dragging = false;
    s.anim = { from: s.progress, to: 1, t0: Date.now(), dur: 220 };
    host.requestRender();
  }

  function closeSheet(): void {
    const s = state.sheet;
    if (!s.open && s.progress <= 0.001) return;
    s.open = false;
    s.dragging = false;
    s.anim = { from: s.progress, to: 0, t0: Date.now(), dur: 180 };
    host.requestRender();
  }

  function openDialog(): void {
    blurInput();
    const d = state.dialog;
    d.open = true;
    d.anim = { from: d.alpha, to: 1, t0: Date.now(), dur: 160 };
    host.requestRender();
  }

  function closeDialog(): void {
    const d = state.dialog;
    d.open = false;
    d.anim = { from: d.alpha, to: 0, t0: Date.now(), dur: 140 };
    host.requestRender();
  }

  /* ---------- 命中测试：滚动内容受视口顶栏与横向胶囊行裁剪，弹层热区不受限 ---------- */

  function pickHit(x: number, y: number): UiHit | null {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (h.disabled) continue;
      if (x < h.x || x > h.x + h.w || y < h.y || y > h.y + h.h) continue;
      if (i >= contentStart && i < contentEnd) {
        // 滚到顶栏下方的内容不可点
        if (y < scrollTop) continue;
        // 横向胶囊行只在其滚动视口内可点
        if (h.id.indexOf('chip:') === 0 && (y < chipY0 || y > chipY1)) continue;
      }
      return h;
    }
    return null;
  }

  /* ---------- 指针状态机：按压 / 纵滑 / 横滑 / 弹层下拉 ---------- */

  const onPointerDown = (x: number, y: number): void => {
    const now = Date.now();
    const hit = pickHit(x, y);
    // 输入框聚焦时点其他位置：先收起键盘（输入框自身除外）
    if (state.inputFocused && (!hit || hit.id !== 'input-nick')) blurInput();

    const ptr: Ptr = {
      x0: x,
      y0: y,
      t0: now,
      mode: 'none',
      hit: null,
      canV: false,
      canH: false,
      moved: false,
      sheetStartY: 0,
      sheetStartP: 0,
      sheetLastY: y,
      sheetLastT: now,
      sheetSpeed: 0,
    };
    const s = state.sheet;
    const d = state.dialog;
    if (s.progress > 0.001 || s.open) {
      if (hit && hit.id === 'sheet-panel') {
        // 按住弹层面板：进入下拉关闭手势
        ptr.mode = 'sheet-drag';
        ptr.sheetStartY = y;
        ptr.sheetStartP = s.progress;
        ptr.sheetLastY = y;
        ptr.sheetLastT = now;
        s.dragging = true;
        s.anim = null;
      } else if (hit) {
        ptr.mode = 'press';
        ptr.hit = hit;
        host.pressed.pressedId = hit.id;
      } else {
        ptr.mode = 'none';
      }
    } else if (d.alpha > 0.001 || d.open) {
      if (hit) {
        ptr.mode = 'press';
        ptr.hit = hit;
        host.pressed.pressedId = hit.id;
      } else {
        ptr.mode = 'none';
      }
    } else if (hit) {
      ptr.mode = 'press';
      ptr.hit = hit;
      host.pressed.pressedId = hit.id;
      ptr.canV = y >= scrollTop;
      ptr.canH = y >= chipY0 && y <= chipY1;
    } else {
      ptr.canV = y >= scrollTop;
      ptr.canH = y >= chipY0 && y <= chipY1;
      ptr.mode = ptr.canV || ptr.canH ? 'pending' : 'none';
    }
    active = ptr;
  };

  const onPointerMove = (x: number, y: number): void => {
    const ptr = active;
    if (!ptr) return;
    const now = Date.now();
    const dx = x - ptr.x0;
    const dy = y - ptr.y0;

    if (ptr.mode === 'sheet-drag') {
      const s = state.sheet;
      const dtS = Math.max(1, now - ptr.sheetLastT);
      ptr.sheetSpeed = ptr.sheetSpeed * 0.65 + ((y - ptr.sheetLastY) / dtS) * 0.35;
      ptr.sheetLastY = y;
      ptr.sheetLastT = now;
      const dyS = y - ptr.sheetStartY;
      s.progress = clampN(ptr.sheetStartP - dyS / Math.max(1, s.sheetH), 0, 1);
      return;
    }

    if (ptr.mode === 'press' || ptr.mode === 'pending') {
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);
      if (!ptr.moved && Math.max(adx, ady) > 6) {
        ptr.moved = true;
        if (ptr.mode === 'press') {
          host.pressed.pressedId = null;
          ptr.hit = null;
        }
        if (ptr.canH && adx >= ady) {
          ptr.mode = 'hscroll';
          scrollBeginDrag(hScroll, x, now);
        } else if (ptr.canV) {
          ptr.mode = 'scroll';
          scrollBeginDrag(vScroll, y, now);
        } else {
          ptr.mode = 'none';
          return;
        }
      } else {
        return;
      }
    }

    if (ptr.mode === 'scroll') scrollDrag(vScroll, y, now);
    else if (ptr.mode === 'hscroll') scrollDrag(hScroll, x, now);
  };

  const onPointerUp = (x: number, y: number): void => {
    const ptr = active;
    active = null;
    if (!ptr) return;
    const now = Date.now();

    if (ptr.mode === 'sheet-drag') {
      const s = state.sheet;
      s.dragging = false;
      const dyS = y - ptr.sheetStartY;
      if (dyS > 64 || ptr.sheetSpeed > 0.4 || s.progress < 0.55) {
        closeSheet();
      } else {
        // 没拉到位：回弹到完全打开
        s.anim = { from: s.progress, to: 1, t0: now, dur: 160 };
      }
      host.requestRender();
      return;
    }
    if (ptr.mode === 'scroll') {
      scrollEndDrag(vScroll, now);
      return;
    }
    if (ptr.mode === 'hscroll') {
      scrollEndDrag(hScroll, now);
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

  const onPointerCancel = (): void => {
    active = null;
    host.pressed.pressedId = null;
    if (vScroll.dragging) {
      vScroll.dragging = false;
      vScroll.velocity = 0;
    }
    if (hScroll.dragging) {
      hScroll.dragging = false;
      hScroll.velocity = 0;
    }
    const s = state.sheet;
    if (s.dragging) {
      s.dragging = false;
      s.anim = { from: s.progress, to: s.open ? 1 : 0, t0: Date.now(), dur: 160 };
    }
  };

  /* ---------- 每帧更新：滚动惯性 / 弹层与弹窗动画 / Toast 生命周期 ---------- */

  const update = (dt: number): void => {
    const now = Date.now();
    scrollStep(vScroll, dt, now);
    scrollStep(hScroll, dt, now);

    const s = state.sheet;
    if (s.anim) {
      const a = s.anim;
      const u = clampN((now - a.t0) / a.dur, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      s.progress = a.from + (a.to - a.from) * e;
      if (u >= 1) {
        s.progress = a.to;
        s.anim = null;
      }
    }

    const d = state.dialog;
    if (d.anim) {
      const a = d.anim;
      const u = clampN((now - a.t0) / a.dur, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      d.alpha = a.from + (a.to - a.from) * e;
      if (u >= 1) {
        d.alpha = a.to;
        d.anim = null;
      }
    }

    if (state.loadingUntil && now >= state.loadingUntil) {
      state.loadingUntil = 0;
      showToast('加载完成', 'success');
    }

    if (state.toast && now - state.toast.start > state.toast.dur) state.toast = null;
  };

  /* ---------- 渲染 ---------- */

  const render = (env: UiEnv): void => {
    const theme = host.getTheme();
    const P = env.P;
    const c = env.ctx;
    const w = env.w;
    const h = env.h;
    const now = env.now;
    const padX = 16;
    const cw = w - padX * 2;
    hits = env.hits;

    scrollSetBounds(vScroll, state.vMax);
    scrollSetBounds(hScroll, state.hMax);

    drawScreenBg(env);
    drawTopBar(env, {
      x: padX,
      y: env.safeTop + 6,
      w,
      title: '组件画廊',
      subtitle: `${theme.name} · ${theme.styleLabel}`,
      backLabel: '返回演示',
      onBack: () => host.close(),
      id: 'gallery-back',
    });

    const top = env.safeTop + 6 + 44 + 4;
    // 底部留出 Home 条 + 版本微字（v0.1.0 · 标签）的高度，滚动内容不压版本行
    const viewH = h - env.safeBottom - 26 - top;
    scrollTop = top;
    state.scrollTop = top;
    contentStart = hits.length;

    const scrollY = vScroll.offset;
    const headingGap = 26;

    env.clipRR(0, top, w, viewH, 0, () => {
      env.translate(0, top - scrollY, () => {
        let y = 8;
        const innerW = cw - 32;

        const heading = (text: string, meta?: string, tone: TagTone = 'muted'): void => {
          fillRRon(c, padX, y + 5, 4, 15, 2, P.primary);
          env.setFont(15.5, 700, 'display');
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillStyle = P.text;
          c.fillText(text, padX + 11, y + 13);
          if (meta) {
            env.setFont(10, 700, 'body');
            const mw = 9 + env.measure(meta) + 9;
            drawTag(env, { x: w - padX - mw, y: y + 2, text: meta, tone });
          }
          y += headingGap;
        };

        /* ---- 主题切换条：验证「切主题后整套组件同时换肤」 ---- */
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 68,
          children: (cx, cy, iw) => {
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            env.setFont(13.5, 700, 'display');
            c.fillStyle = P.text;
            c.fillText(ellipsisEnv(env, `当前主题 · ${theme.name}`, iw - 118), cx, cy + 13);
            env.setFont(10.5, 600, 'body');
            c.fillStyle = P.muted;
            c.fillText(
              ellipsisEnv(env, `${theme.styleLabel} · 主色 ${theme.primary} · 圆角 ${theme.radiusSm}/${theme.radiusMd}/${theme.radiusLg}`, iw - 118),
              cx,
              cy + 31,
            );
            drawButton(env, {
              id: 'btn-theme',
              x: cx + iw - 104,
              y: cy,
              w: 104,
              h: 40,
              label: '切换主题',
              variant: 'primary',
              icon: 'refresh',
              fontSize: 12.5,
              onTap: () => {
                host.switchTheme();
                showToast('已切换主题，整套组件同步换肤', 'success');
              },
            });
          },
        });
        y += 68 + 12;

        /* ---- 1. Button：primary / ghost / soft(loading) / disabled / danger + Toast ---- */
        heading('按钮 Button', `已点击 ${state.count} 次`, 'primary');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 184,
          children: (cx, cy) => {
            const iw = cw - 32;
            const colW = (iw - 10) / 2;
            const bx1 = cx;
            const bx2 = cx + colW + 10;
            const loadingNow = state.loadingUntil > 0;
            drawButton(env, {
              id: 'btn-primary',
              x: bx1,
              y: cy,
              w: colW,
              h: 46,
              label: '点我 +1',
              variant: 'primary',
              icon: 'paw',
              badgeIcon: true,
              onTap: () => {
                state.count += 1;
                showToast(`已点击 ${state.count} 次，再点一下试试`, 'success');
              },
            });
            drawButton(env, {
              id: 'btn-ghost',
              x: bx2,
              y: cy,
              w: colW,
              h: 46,
              label: '次按钮',
              variant: 'ghost',
              icon: 'star',
              onTap: () => showToast('点了 ghost 按钮'),
            });
            drawButton(env, {
              id: 'btn-loading',
              x: bx1,
              y: cy + 56,
              w: colW,
              h: 46,
              label: loadingNow ? '加载中…' : '模拟加载',
              variant: 'soft',
              state: loadingNow ? 'loading' : 'default',
              onTap: () => {
                state.loadingUntil = Date.now() + 1500;
                showToast('加载中，请稍候…');
              },
            });
            drawButton(env, {
              id: 'btn-disabled',
              x: bx2,
              y: cy + 56,
              w: colW,
              h: 46,
              label: '不可用',
              variant: 'ghost',
              state: 'disabled',
            });
            drawButton(env, {
              id: 'btn-toast',
              x: bx1,
              y: cy + 112,
              w: colW,
              h: 44,
              label: '轻提示 Toast',
              variant: 'ghost',
              icon: 'sparkle',
              fontSize: 12.5,
              onTap: () => showToast('这是一条轻提示 Toast，1.8 秒后自动消失', 'info'),
            });
            drawButton(env, {
              id: 'btn-reset',
              x: bx2,
              y: cy + 112,
              w: colW,
              h: 44,
              label: '重置计数',
              variant: 'danger',
              fontSize: 12.5,
              onTap: () => {
                state.count = 0;
                showToast('计数已重置', 'success');
              },
            });
          },
        });
        y += 184 + 12;

        /* ---- 2. Tag / Badge / Avatar ---- */
        heading('标签与头像 Tag / Avatar');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 134,
          children: (cx, cy, iw) => {
            const coverImg = host.getImages()[theme.cover];
            const acy = cy + 20;
            drawAvatar(env, { cx: cx + 20, cy: acy, r: 20, label: '玩' });
            drawAvatar(env, { cx: cx + 68, cy: acy, r: 20, label: '猫', image: coverImg, badgeText: '3', badgeTone: 'primary' });
            drawAvatar(env, { cx: cx + 112, cy: acy, r: 13, label: '桌' });
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            env.setFont(10.5, 600, 'body');
            c.fillStyle = P.muted;
            c.fillText(ellipsisEnv(env, `主色 ${theme.primary} 次色 ${theme.accent}`, iw - 136), cx + 132, cy + 12);
            c.fillText(ellipsisEnv(env, `圆角 ${theme.radiusSm}/${theme.radiusMd}/${theme.radiusLg} · 描边 ${theme.border.card.width}`, iw - 136), cx + 132, cy + 28);
            const tags: [string, TagTone, string?][] = [
              ['主标签', 'primary'],
              ['热门', 'accent', 'sparkle'],
              ['已完成', 'success', 'check'],
              ['危险', 'danger'],
              ['灰度', 'muted'],
            ];
            let tx = cx;
            let ty = cy + 54;
            for (const [text, tone, icon] of tags) {
              env.setFont(10, 700, 'body');
              const tw = 9 + (icon ? 13 : 0) + env.measure(text) + 9;
              if (tx + tw > cx + iw) {
                tx = cx;
                ty += 28;
              }
              drawTag(env, { x: tx, y: ty, text, tone, icon });
              tx += tw + 6;
            }
          },
        });
        y += 134 + 12;

        /* ---- 3. ProgressBar：第一条随时间呼吸，第二条跟随「点我 +1」计数 ---- */
        heading('进度条 ProgressBar');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 88,
          children: (cx, cy, iw) => {
            const p1 = 0.5 + 0.34 * Math.sin(now / 650);
            drawProgressBar(env, { x: cx, y: cy + 10, w: iw, h: 14, value: p1, knob: 'paw' });
            const p2 = clampN(0.15 + state.count * 0.14, 0, 1);
            drawProgressBar(env, { x: cx, y: cy + 46, w: iw, h: 10, value: p2, knob: 'heart' });
          },
        });
        y += 88 + 12;

        /* ---- 4. TextInput：点击唤起系统键盘，支持中文输入 ---- */
        heading('输入框 TextInput');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 104,
          children: (cx, cy, iw) => {
            state.inputScreenY = env.oy + cy;
            drawTextInput(env, {
              id: 'input-nick',
              x: cx,
              y: cy,
              w: iw,
              h: 48,
              value: state.inputValue,
              placeholder: '点这里输入中文昵称',
              focused: state.inputFocused,
              caretOn: (now / 530) % 1 < 0.55,
              icon: 'key',
              onTap: () => focusInput(),
            });
            c.textAlign = 'left';
            c.textBaseline = 'middle';
            env.setFont(10.5, 600, 'body');
            c.fillStyle = P.muted;
            c.fillText(
              ellipsisEnv(
                env,
                state.inputFocused ? '键盘已唤起：输入中文后点键盘「完成」或点别处收起' : '点输入框唤起键盘（wx.showKeyboard），支持中文输入',
                iw,
              ),
              cx + 4,
              cy + 68,
            );
          },
        });
        y += 104 + 12;

        /* ---- 5. 横向 Chip 行（横滑 ScrollView） ---- */
        heading('横向胶囊 Chip · 横滑', '左右拖动试试', 'muted');
        {
          const games = theme.games;
          const chipH = 60;
          const chipRowH = 78;
          const chipViewY = y;
          const screenTop = top - scrollY + chipViewY;
          chipY0 = screenTop;
          chipY1 = screenTop + chipRowH;
          const chipWs: number[] = [];
          let totalW = padX;
          for (const g of games) {
            env.setFont(14, 700, 'display');
            const tw = env.measure(g.title);
            env.setFont(9.2, 600, 'body');
            const sw = env.measure(g.sub || '');
            const gi = Math.max(104, Math.max(tw, sw) + 30);
            chipWs.push(gi);
            totalW += gi + 10;
          }
          totalW = totalW - 10 + padX;
          state.hMax = Math.max(0, totalW - w);
          env.clipRR(0, chipViewY, w, chipRowH, 0, () => {
            let x0 = padX - hScroll.offset;
            for (let i = 0; i < games.length; i++) {
              const g = games[i];
              drawChip(env, {
                id: 'chip:' + i,
                x: x0,
                y: chipViewY + 9,
                w: chipWs[i],
                h: chipH,
                title: g.title,
                sub: g.sub,
                selected: state.chipIdx === i,
                onTap: () => {
                  state.chipIdx = i;
                },
              });
              x0 += chipWs[i] + 10;
            }
          });
          y += chipRowH + 4;
        }

        /* ---- 6. Card：带封面图的主卡 + 虚线占位卡 ---- */
        heading('卡片 Card');
        {
          const coverImg = host.getImages()[theme.cover];
          const bodyText = `${theme.tagline}。点击整张卡片会弹出轻提示。`;
          env.setFont(12.2, 400, 'body');
          const bLines = wrapLinesEnv(env, bodyText, innerW, 3);
          const cardH = 8 + 120 + 12 + 26 + 20 + bLines.length * 19 + 4 + 18;
          drawCard(env, {
            id: 'demo-card',
            x: padX,
            y,
            w: cw,
            h: cardH,
            image: coverImg,
            imageH: 120,
            title: theme.name,
            subtitle: `主题封面 · ${theme.coverKey}`,
            body: bodyText,
            onTap: () => showToast(`点击了卡片「${theme.name}」`, 'info'),
          });
          y += cardH + 10;
          drawCard(env, {
            dashed: true,
            x: padX,
            y,
            w: cw,
            h: 56,
            children: (cx, cy, iw) => {
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              env.setFont(12, 600, 'body');
              c.fillStyle = P.muted;
              c.fillText(ellipsisEnv(env, '虚线占位卡 · 后续玩法入口放这里', iw - 8), cx + iw / 2, cy + 14);
              c.textAlign = 'left';
            },
          });
          y += 56 + 12;
        }

        /* ---- 7. 页面栈 ScreenRouter：push 二级页面 ---- */
        heading('页面栈 ScreenRouter', 'push / pop', 'muted');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 74,
          children: (cx, cy, iw) => {
            drawButton(env, {
              id: 'btn-push',
              x: cx,
              y: cy,
              w: iw,
              h: 46,
              label: '进入二级页面（router.push）',
              variant: 'soft',
              icon: 'layers',
              fontSize: 13,
              onTap: () => router.push(createDetailScreen(host, router, 2)),
            });
          },
        });
        y += 74 + 12;

        /* ---- 8. BottomSheet / Dialog 触发器 ---- */
        heading('弹层 BottomSheet / Dialog');
        drawCard(env, {
          x: padX,
          y,
          w: cw,
          h: 74,
          children: (cx, cy, iw) => {
            const colW = (iw - 10) / 2;
            drawButton(env, {
              id: 'btn-sheet',
              x: cx,
              y: cy,
              w: colW,
              h: 46,
              label: '上滑弹层',
              variant: 'ghost',
              icon: 'chevronRight',
              fontSize: 13,
              onTap: () => openSheet(),
            });
            drawButton(env, {
              id: 'btn-dialog',
              x: cx + colW + 10,
              y: cy,
              w: colW,
              h: 46,
              label: '确认弹窗',
              variant: 'ghost',
              icon: 'check',
              fontSize: 13,
              onTap: () => openDialog(),
            });
          },
        });
        y += 74 + 12;

        state.vMax = Math.max(0, y + 34 - viewH);
        c.textAlign = 'left';
        c.textBaseline = 'middle';
      });
    });
    contentEnd = hits.length;

    /* ---- 版本微字（在弹层之下，被遮罩覆盖） ---- */
    drawFooter(env);

    /* ---- BottomSheet ---- */
    const sh = state.sheet;
    if (sh.progress > 0.001) {
      const baseH = 236;
      sh.sheetH = baseH + env.safeBottom;
      drawBottomSheet(env, {
        h: baseH,
        progress: sh.progress,
        title: '选择玩法',
        subtitle: '按住面板下拉即可关闭 · 点遮罩或右上角也可以',
        onClose: () => closeSheet(),
        children: (topY) => {
          const games = theme.games.slice(0, 3);
          const optW = (w - 32 - 16) / 3;
          games.forEach((g, i) => {
            drawChip(env, {
              id: 'sheet-opt-' + i,
              x: 16 + i * (optW + 8),
              y: topY,
              w: optW,
              h: 60,
              title: g.title,
              sub: g.sub,
              selected: state.chipIdx === i,
              onTap: () => {
                state.chipIdx = i;
                closeSheet();
                showToast(`已选择「${g.title}」`, 'success');
              },
            });
          });
          drawButton(env, {
            id: 'sheet-done',
            x: 20,
            y: topY + 76,
            w: w - 40,
            h: 46,
            label: '选好了',
            variant: 'primary',
            icon: 'check',
            badgeIcon: true,
            onTap: () => {
              closeSheet();
              showToast('弹层已关闭', 'info');
            },
          });
        },
      });
    }

    /* ---- Dialog ---- */
    const dg = state.dialog;
    if (dg.alpha > 0.001) {
      drawDialog(env, {
        id: 'dlg-clear',
        alpha: dg.alpha,
        title: '清空计数？',
        body: `当前已点击 ${state.count} 次，清空后将归零。`,
        primaryLabel: '确认清空',
        ghostLabel: '取消',
        onPrimary: () => {
          state.count = 0;
          closeDialog();
          showToast('计数已归零', 'success');
        },
        onGhost: () => {
          closeDialog();
          showToast('已取消', 'info');
        },
      });
    }

    /* ---- Toast（最上层） ---- */
    const ts = state.toast;
    if (ts) {
      const t = now - ts.start;
      let a = 1;
      if (t < 140) a = clampN(t / 140, 0, 1);
      else if (t > ts.dur - 220) a = clampN((ts.dur - t) / 220, 0, 1);
      drawToast(env, { text: ts.text, kind: ts.kind, alpha: a });
    }
  };

  return {
    id: 'gallery',
    update,
    render,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onKeyInput(value: string) {
      if (!state.inputFocused) return;
      state.inputValue = String(value || '').slice(0, 20);
    },
    onKeyConfirm(value: string) {
      if (state.inputFocused || value) {
        state.inputValue = String(value || '').slice(0, 20);
      }
      blurInput();
    },
    onKeyComplete() {
      if (state.inputFocused) {
        state.inputFocused = false;
        host.requestRender();
      }
    },
    onEnter() {
      host.pressed.pressedId = null;
      active = null;
    },
    onExit() {
      host.pressed.pressedId = null;
      active = null;
      state.inputValue = '';
      state.inputFocused = false;
      host.hideKeyboard();
      state.sheet.open = false;
      state.sheet.progress = 0;
      state.sheet.anim = null;
      state.sheet.dragging = false;
      state.dialog.open = false;
      state.dialog.alpha = 0;
      state.dialog.anim = null;
      state.toast = null;
      state.loadingUntil = 0;
    },
  };
}

/* ========================================================================== *
 * 二级页面（页面栈示例）：由画廊 push 进入，返回键 / 按钮 pop 回上一页
 * ========================================================================== */

export function createDetailScreen(host: GalleryHost, router: ScreenRouter, depth: number): Screen {
  let hits: UiHit[] = [];
  let pressHit: UiHit | null = null;
  let downX = 0;
  let downY = 0;

  const render = (env: UiEnv): void => {
    hits = env.hits;
    drawScreenBg(env);
    const top = env.safeTop + 6;
    drawTopBar(env, {
      x: 16,
      y: top,
      w: env.w,
      title: '二级页面',
      subtitle: `页面栈深度 ${depth} · ScreenRouter`,
      backLabel: '返回',
      onBack: () => router.pop(),
      id: 'detail-back',
    });
    let y = top + 44 + 16;
    drawCard(env, {
      x: 16,
      y,
      w: env.w - 32,
      h: 168,
      title: `第 ${depth} 层页面`,
      subtitle: 'Screen · TopBar · Card · Button · Tag',
      body: '这是通过 ScreenRouter.push 压栈打开的新 Screen：返回键与下方按钮会 pop 出栈回到上一页，整套页面骨架共用同一套组件与主题调色板。',
    });
    y += 168 + 14;
    drawButton(env, {
      id: 'detail-pop',
      x: 16,
      y,
      w: env.w - 32,
      h: 48,
      label: '返回上一页（pop）',
      variant: 'primary',
      icon: 'chevronLeft',
      badgeIcon: true,
      onTap: () => router.pop(),
    });
    y += 48 + 10;
    if (depth < 4) {
      drawButton(env, {
        id: 'detail-push',
        x: 16,
        y,
        w: env.w - 32,
        h: 44,
        label: `再入一层（push → 第 ${depth + 1} 层）`,
        variant: 'ghost',
        icon: 'layers',
        onTap: () => router.push(createDetailScreen(host, router, depth + 1)),
      });
      y += 44 + 12;
    }
    drawTag(env, { x: 16, y, text: `页面栈深度 ${depth} / 4`, tone: depth >= 4 ? 'accent' : 'muted' });
    drawFooter(env);
  };

  return {
    id: 'detail-' + depth,
    render,
    onPointerDown(x: number, y: number) {
      const hit = hitAt(hits, x, y);
      downX = x;
      downY = y;
      pressHit = hit;
      host.pressed.pressedId = hit ? hit.id : null;
    },
    onPointerMove(x: number, y: number) {
      if (!pressHit) return;
      if (Math.abs(x - downX) > 7 || Math.abs(y - downY) > 7) {
        pressHit = null;
        host.pressed.pressedId = null;
      }
    },
    onPointerUp() {
      const hit = pressHit;
      pressHit = null;
      host.pressed.pressedId = null;
      if (hit) hit.action();
    },
    onPointerCancel() {
      pressHit = null;
      host.pressed.pressedId = null;
    },
    onEnter() {
      host.pressed.pressedId = null;
      pressHit = null;
    },
    onExit() {
      host.pressed.pressedId = null;
      pressHit = null;
    },
  };
}
