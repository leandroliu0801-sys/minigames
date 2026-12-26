/**
 * S5 · GameShell —— 小游戏对局通用外壳（主包，所有玩法分包共用）
 *
 * 负责对局屏的公共骨架（设计坐标 390×844，按 min(w/390, h/844) 等比缩放，与大厅同一套设计框）：
 *   顶栏（返回 / 轮次 · 当前行动者 / 状态小胶囊）
 *   终局提示横幅（可选）
 *   紧凑玩家条（对手：首字头像 + 昵称 + 星数 + 资源数）
 *   中央版图区（含里程碑横条与卡牌市场，由平台分包槽位 renderer.renderMain 绘制）
 *   单行播报条（"对局记录" 标签 + 最新事件 / 规则提示，支持内联资源小图标）
 *   底部操作面板容器（资源区 + 我的资产区，由 renderer.renderBottom 绘制）
 *   演示控制条（S5 只读演示：初始 / 中盘 / 终局 + 换主题）
 *
 * 本模块只做布局与公共 chrome 绘制，不认识任何具体玩法；玩法相关绘制全部由分包渲染器提供。
 */
import type { ThemeRuntime } from '../theme/index.ts';
import { drawIconOn } from './icons.ts';
import {
  creamPillOn,
  drawCoverOn,
  fillRRon,
  glossyPillOn,
  mixHex,
  rgba,
  strokeRRon,
  type UiPalette,
} from './style.ts';

export type GameRect = { x: number; y: number; w: number; h: number };

export type ShellTickerPart =
  | { kind: 'text'; text: string }
  | { kind: 'icon'; img: any | null; color: string };

/** 玩家条上的分项资源（如分色计数）；提供时以 2×2 小图标+数字显示，空间不足回退到单个资源总数 */
export type ShellPlayerResPart = {
  /** 资源小图标（null 时画 color 实心圆点） */
  img?: any | null;
  color?: string;
  count: number;
};

export type ShellPlayerItem = {
  id: string;
  nickname: string;
  points: number;
  resTotal: number;
  /** 分项资源（可选，最多 4 项）：优先于单个 resIconImg + resTotal 显示 */
  resParts?: ShellPlayerResPart[];
  /** 头像图片（当前对手条为无头像首字圆，保留字段供 S7 联机使用） */
  avatar?: any | null;
  nicknameSuffix?: string;
};

/** 状态胶囊：prompt=轮到你提示 / thinking=对手思考中 / timer=倒计时 / urgent=倒计时告急；timer 为右端倒计时小计时器（如 1:58） */
export type ShellPill = { text: string; tone: 'prompt' | 'thinking' | 'timer' | 'urgent'; timer?: string; timerUrgent?: boolean };

/** 播报条右端附加小按钮（S6 返工：局内聊天入口） */
export type ShellTickerButton = { icon: string; label?: string; onClick(): void };

export type GameShellModel = {
  roundText: string;
  turnText: string;
  pill: ShellPill | null;
  /** 终局倒计时横幅文案（null = 不显示） */
  banner: string | null;
  players: ShellPlayerItem[];
  ticker: { tag: string; parts: ShellTickerPart[]; fallback: string };
  /** 播报条右端小按钮（可选；提供时 shell 预留右侧位置并绘制按钮，文本自动避让） */
  tickerButton?: ShellTickerButton | null;
  /** 播报条右端第二个小按钮（S24：排在 tickerButton 左侧，如局内规则入口） */
  tickerButton2?: ShellTickerButton | null;
  /** 底部操作面板容器高度（设计 px，由分包渲染器按自身内容申报） */
  bottomHeight: number;
  /** 对手条里资源总数前面的小图标（res_1 图标） */
  resIconImg: any | null;
  /** 整屏背景图（分包主题桌面图；null 时主包回退主题渐变背景） */
  background: any | null;
  onBack?: () => void;
};

export type GameShellView = { width: number; height: number; safeTop: number; safeBottom: number };

export type GameShellLayout = {
  /** 设计坐标 → 逻辑像素换算（与大厅 computeLobbyFrame 同公式） */
  frame: { s: number; ox: number; oy: number };
  topInset: number;
  bottomInset: number;
  usableBottom: number;
  topbar: GameRect;
  banner: GameRect | null;
  players: GameRect;
  main: GameRect;
  ticker: GameRect;
  bottom: GameRect;
  demo: GameRect | null;
};

export type GameSlotApi = {
  ctx: any;
  P: UiPalette;
  theme: ThemeRuntime;
  /** 阴影物理缩放系数（s * dpr） */
  k: number;
  now: number;
  layout: GameShellLayout;
  setDisplay(size: number): void;
  setBody(size: number, weight: number): void;
  addHitDesign(x: number, y: number, w: number, h: number, action: () => void): void;
  host: GameMountHost;
};

export type GameSlotRenderer = {
  renderMain(rect: GameRect, api: GameSlotApi): void;
  renderBottom(rect: GameRect, api: GameSlotApi): void;
};

export type GameShellEnv = {
  ctx: any;
  P: UiPalette;
  theme: ThemeRuntime;
  k: number;
  now: number;
  /** 右侧为微信胶囊让出的宽度（设计 px；无胶囊为 0） */
  capsuleRightDesign: number;
  setDisplay(size: number): void;
  setBody(size: number, weight: number): void;
  addHitDesign(x: number, y: number, w: number, h: number, action: () => void): void;
  exitToLobby(): void;
  /** 分包 mount 宿主（传给分包渲染器的 slot api） */
  host: GameMountHost;
};

/** S7：玩法分包启动上下文——solo=单机（S6 准备页），online=云房间联机（主包已建房/加入/恢复到该房间） */
export type GameLaunchContext =
  | { mode: 'solo' }
  | { mode: 'online'; code: string; room: any };

/** 分包 mount 时拿到的宿主能力（主包提供） */
export type GameMountHost = {
  getCtx(): any;
  getViewport(): { width: number; height: number; dpr: number; safeTop: number; safeBottom: number };
  getProfile(): { nickname: string; avatar: string };
  getThemeId(): string;
  getUi(): { P: UiPalette; theme: ThemeRuntime };
  requestRender(): void;
  /** 回大厅（可选 toast：回到大厅后由主包提示，如「房间已解散」） */
  exitToLobby(toast?: string): void;
  /** 切到下一套主题（主包切主题运行时 + 通知渲染器换皮） */
  switchTheme(): void;
  createImage(): any;
  /** S6 返工：唤起 / 收起微信键盘（输入值经 main.ts 的 onKeyboardInput/Confirm/Complete 转发回渲染器） */
  showKeyboard?(opts: {
    defaultValue?: string;
    maxLength?: number;
    multiple?: boolean;
    confirmHold?: boolean;
    confirmType?: 'done' | 'next' | 'search' | 'go' | 'send';
  }): void;
  hideKeyboard?(): void;
  /** S6 返工：邀请好友（微信分享 / 复制邀请口令）；返回实际生效的方式 */
  shareInvite?(opts: { title: string; query?: string }): 'share' | 'copied' | 'none';
  /** S7：通用云函数调用（房间 create/join/sync/move 等）；不可用/超时返回 null */
  callCloud?(action: string, payload?: Record<string, any>, timeoutMs?: number): Promise<any | null>;
  /** S7：本次启动上下文（单机 or 云房间联机） */
  getLaunchContext?(): GameLaunchContext;
  /** S7：复制文本到剪贴板（复制房号用）；无能力返回 false */
  copyText?(text: string): boolean;
  /** S11：顶部右侧为微信胶囊让出的宽度（设计 px；无胶囊/取不到为 0） */
  getCapsuleRightDesign?(): number;
};

export type GameRendererInstance = {
  /** 等待当前主题的分包图片资产就绪（超时也会 resolve，不卡死） */
  ready(): Promise<void>;
  getShellModel(): GameShellModel;
  renderMain(rect: GameRect, api: GameSlotApi): void;
  renderBottom(rect: GameRect, api: GameSlotApi): void;
  onThemeChanged(themeId: string): void;
  /** S5 只读演示条状态（演示标签 / 状态段 / 换主题）；S6 真实对局起 gems 不再提供 */
  getDemoBar?(): GameDemoBarState;
  /** S6 返工：整屏自定义模式（如开局准备页）——返回 true 时主包跳过 GameShell 骨架，只调用 renderScreen */
  isFullScreen?(): boolean;
  /** S6 返工：绘制整屏自定义页面（设计坐标 390×844，热区走 api.addHitDesign） */
  renderScreen?(api: GameSlotApi): void;
  /** S6 返工：对局内键盘输入转发（配合 host.showKeyboard） */
  onKeyboardInput?(value: string): void;
  onKeyboardConfirm?(value: string): void;
  onKeyboardComplete?(): void;
  /** S6：对局内弹层 / 确认条 / Toast / 结算页（在 GameShell 之后按设计坐标绘制，热区同样走 addHitDesign） */
  renderOverlay?(api: GameSlotApi): void;
  onPointerDown?(x: number, y: number): void;
  onPointerMove?(x: number, y: number): void;
  onPointerUp?(x: number, y: number): void;
  onPointerCancel?(): void;
  /** 返回大厅 / 渲染器被替换前释放定时器等资源 */
  dispose?(): void;
};

/** 分包入口（games/<id>/game.js 执行后注册到 GameGlobal.__BGH_GAME_MODULES__[gameId]） */
export type GameSubpackageModule = {
  gameId: string;
  create(host: GameMountHost): GameRendererInstance;
};

export type GameDemoBarState = {
  tag: string;
  states: Array<{ id: string; label: string }>;
  current: string;
  switchLabel: string;
  onSelect(id: string): void;
  onSwitchTheme(): void;
};

/* ========================================================================== *
 * 布局
 * ========================================================================== */

const DESIGN_W = 390;
const DESIGN_H = 844;

export function computeGameShellLayout(
  v: GameShellView,
  opts: { hasBanner: boolean; playersCount: number; bottomHeight: number; demoBar: boolean },
): GameShellLayout {
  const s = Math.min(v.width / DESIGN_W, v.height / DESIGN_H);
  const ox = (v.width - DESIGN_W * s) / 2;
  const extra = Math.max(0, v.height - DESIGN_H * s);
  const oy = Math.min(24, extra * 0.3);
  const topInset = Math.min(64, Math.max(18, v.safeTop / s)) + 4;
  const bottomInset = Math.min(40, Math.max(10, v.safeBottom / s));
  const usableBottom = DESIGN_H - bottomInset;

  let y = topInset;
  const topbar: GameRect = { x: 0, y, w: DESIGN_W, h: 44 };
  y += 44 + 2;
  let banner: GameRect | null = null;
  if (opts.hasBanner) {
    banner = { x: 10, y, w: DESIGN_W - 20, h: 26 };
    y += 26 + 4;
  }
  const players: GameRect = { x: 0, y, w: DESIGN_W, h: opts.playersCount > 0 ? 46 : 0 };
  if (opts.playersCount > 0) y += 46 + 4;

  const demo: GameRect | null = opts.demoBar ? { x: 10, y: usableBottom - 34, w: DESIGN_W - 20, h: 34 } : null;
  const bottomEdge = demo ? demo.y - 5 : usableBottom;
  const bottom: GameRect = { x: 0, y: bottomEdge - opts.bottomHeight, w: DESIGN_W, h: opts.bottomHeight };
  const ticker: GameRect = { x: 10, y: bottom.y - 5 - 30, w: DESIGN_W - 20, h: 30 };
  const main: GameRect = { x: 0, y, w: DESIGN_W, h: Math.max(120, ticker.y - 5 - y) };

  return { frame: { s, ox, oy }, topInset, bottomInset, usableBottom, topbar, banner, players, main, ticker, bottom, demo };
}

/* ========================================================================== *
 * 绘制小工具
 * ========================================================================== */

function ellipsisW(ctx: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (ctx.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

function hardShadow(ctx: any, k: number, x: number, y: number, w: number, h: number, r: number, dy: number, color: string): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = dy * k;
  ctx.shadowColor = color;
  fillRRon(ctx, x, y, w, h, r, color);
  ctx.restore();
}

function softShadowRR(ctx: any, k: number, x: number, y: number, w: number, h: number, r: number, blur: number, dy: number, color: string): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetY = dy * k;
  ctx.shadowOffsetX = 0;
  fillRRon(ctx, x, y, w, h, r, color);
  ctx.restore();
}

/* ========================================================================== *
 * GameShell 绘制
 * ========================================================================== */

export function drawGameShell(env: GameShellEnv, layout: GameShellLayout, model: GameShellModel, slots: GameSlotRenderer): void {
  const { ctx, P, k } = env;
  const S = P.surface;

  /* ---------- 1) 顶栏：返回圆钮 + 轮次/行动者 + 状态胶囊（右侧为微信胶囊让位） ---------- */
  const tb = layout.topbar;
  const btnCx = 27;
  const btnCy = tb.y + 22;
  const btnR = 17;
  softShadowRR(ctx, k, btnCx - btnR, btnCy - btnR, btnR * 2, btnR * 2, btnR, 0, 2, rgba(P.muted, 0.2));
  ctx.beginPath();
  ctx.arc(btnCx, btnCy, btnR, 0, Math.PI * 2);
  ctx.fillStyle = S;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(btnCx, btnCy, btnR - 1, 0, Math.PI * 2);
  ctx.strokeStyle = mixHex(P.muted, 26, S);
  ctx.lineWidth = 2;
  ctx.stroke();
  drawIconOn(ctx, 'chevronLeft', btnCx, btnCy, 18, P.text);
  // S6：渲染器可接管返回（对局中弹离开确认 / 结算后直接回大厅）；未提供时退回大厅
  env.addHitDesign(tb.x + 6, tb.y + 2, 44, 40, () => (typeof model.onBack === 'function' ? model.onBack() : env.exitToLobby()));

  const capD = env.capsuleRightDesign;
  const bandLeft = 52;
  const bandRight = DESIGN_W - (capD > 0 ? capD + 4 : 12);
  const cx = (bandLeft + bandRight) / 2;
  const maxW = Math.max(80, bandRight - bandLeft);

  // 轮次 · 当前行动者
  const fontTitle = 13.5;
  env.setBody(fontTitle, 800);
  const roundText = model.roundText;
  const dotText = ' · ';
  const wRound = ctx.measureText(roundText).width;
  const wDot = ctx.measureText(dotText).width;
  const turnShown = ellipsisW(ctx, model.turnText, Math.max(24, maxW - wRound - wDot));
  const wTurn = ctx.measureText(turnShown).width;
  const lineY = tb.y + 15;
  let x = cx - (wRound + wDot + wTurn) / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.muted;
  ctx.fillText(roundText, x, lineY);
  x += wRound;
  ctx.fillStyle = rgba(P.muted, 0.75);
  ctx.fillText(dotText, x, lineY);
  x += wDot;
  ctx.fillStyle = P.text;
  ctx.fillText(turnShown, x, lineY);

  // 状态小胶囊（提示 / 思考中 / 倒计时 / 紧急）
  if (model.pill) {
    const tone = model.pill.tone;
    let bg = mixHex(P.primary, 14, S);
    let fg = P.text;
    if (tone === 'thinking') {
      bg = mixHex(P.accent, 26, S);
      fg = mixHex(P.accent, 62, '#000000');
    } else if (tone === 'timer') {
      bg = mixHex(P.primary, 16, S);
      fg = mixHex(P.primary, 78, '#000000');
    } else if (tone === 'urgent') {
      bg = mixHex(P.danger, 22, S);
      fg = mixHex(P.danger, 76, '#000000');
    }
    env.setBody(10.5, 900);
    const tmrTxt = model.pill.timer || '';
    const tmrTw = tmrTxt ? ctx.measureText(tmrTxt).width : 0;
    // 计时小胶囊：时钟图标 9.5 + 间距 2 + 文本 + 左右内边距（4 / 6）
    const tmrChipW = tmrTxt ? 4 + 9.5 + 2 + tmrTw + 6 : 0;
    env.setBody(11.5, 800);
    const txt = ellipsisW(ctx, model.pill.text, Math.max(24, maxW - 18 - (tmrTxt ? tmrChipW + 6 : 0)));
    const tw = ctx.measureText(txt).width;
    const contentW = tw + (tmrTxt ? tmrChipW + 6 : 0);
    const pw = Math.min(maxW, contentW + 18);
    const ph = 18;
    const px = cx - pw / 2;
    const py = tb.y + 24;
    fillRRon(ctx, px, py, pw, ph, 9, bg);
    const cx0 = cx - contentW / 2;
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx0, py + ph / 2 + 0.3);
    if (tmrTxt) {
      // 右端倒计时小胶囊（与提示同一行；≤10 秒时变告急红）
      const tx = cx0 + tw + 6;
      const chipBg = model.pill.timerUrgent ? mixHex(P.danger, 80, '#000000') : mixHex(P.primary, 76, '#000000');
      fillRRon(ctx, tx, py + 2.5, tmrChipW, ph - 5, (ph - 5) / 2, chipBg);
      drawIconOn(ctx, 'clock', tx + 4 + 4.75, py + ph / 2, 9.5, P.onPrimary);
      env.setBody(10.5, 900);
      ctx.fillStyle = P.onPrimary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tmrTxt, tx + 4 + 9.5 + 2, py + ph / 2 + 0.4);
    }
  }

  /* ---------- 2) 终局倒计时横幅 ---------- */
  if (layout.banner && model.banner) {
    const b = layout.banner;
    softShadowRR(ctx, k, b.x, b.y, b.w, b.h, b.h / 2, 0, 2, rgba(P.accent, 0.4));
    fillRRon(ctx, b.x, b.y, b.w, b.h, b.h / 2, mixHex(P.accent, 32, S));
    strokeRRon(ctx, b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5, b.h / 2 - 0.75, mixHex(P.accent, 62, S), 1.5);
    env.setBody(11.5, 800);
    const txt = ellipsisW(ctx, model.banner, b.w - 34);
    const tw = ctx.measureText(txt).width;
    const tx = b.x + b.w / 2;
    drawIconOn(ctx, 'sparkle', tx - tw / 2 - 8, b.y + b.h / 2, 10, mixHex(P.accent, 52, '#000000'));
    ctx.fillStyle = mixHex(P.accent, 52, '#000000');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, tx + 4, b.y + b.h / 2 + 0.3);
  }

  /* ---------- 3) 紧凑玩家条（对手） ---------- */
  const ps = layout.players;
  if (ps.h > 0 && model.players.length) {
    const n = model.players.length;
    const gap = 6;
    const cardW = (DESIGN_W - 20 - (n - 1) * gap) / n;
    const cardH = ps.h;
    for (let i = 0; i < n; i++) {
      const p = model.players[i];
      const x0 = 10 + i * (cardW + gap);
      const y0 = ps.y;
      // 底 + 硬影 + 描边
      hardShadow(ctx, k, x0, y0, cardW, cardH, 15, 2, rgba(P.muted, 0.14));
      fillRRon(ctx, x0, y0, cardW, cardH, 15, rgba(S, 0.92));
      strokeRRon(ctx, x0 + 1, y0 + 1, cardW - 2, cardH - 2, 14, mixHex(P.muted, 20, S), 2);
      // 头像圆
      const ar = 14;
      const acx = x0 + 6 + ar;
      const acy = y0 + cardH / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(acx, acy, ar, 0, Math.PI * 2);
      ctx.fillStyle = P.surfaceAlt;
      ctx.fill();
      ctx.clip();
      if (p.avatar) {
        drawCoverOn(ctx, p.avatar, acx - ar, acy - ar, ar * 2, ar * 2);
      } else {
        env.setBody(12.5, 800);
        ctx.fillStyle = P.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(Array.from(p.nickname || '?')[0] || '?', acx, acy + 0.5);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(acx, acy, ar, 0, Math.PI * 2);
      ctx.strokeStyle = mixHex(P.muted, 18, S);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 分项资源（可选）：卡片右侧 2×2 小图标 + 数字，先量宽度给昵称/星数让位
      const tx0 = x0 + 6 + ar * 2 + 6;
      const parts = Array.isArray(p.resParts) && p.resParts.length ? p.resParts.slice(0, 4) : null;
      const partIcon = 9.5;
      let colW = 0;
      let gridX = x0 + cardW;
      if (parts) {
        env.setBody(9.5, 900);
        let maxW = 0;
        for (const pt of parts) maxW = Math.max(maxW, ctx.measureText(String(pt.count)).width);
        colW = partIcon + 1 + maxW + 3;
        const gridW = colW * 2;
        if (tx0 + 30 + gridW > x0 + cardW - 2) colW = Math.max(12, (x0 + cardW - 4 - tx0 - 30) / 2);
        gridX = x0 + cardW - 4 - colW * 2;
      }
      // 昵称
      const nameMax = Math.max(20, (parts ? gridX - 4 : x0 + cardW - 6) - tx0);
      env.setBody(12.5, 800);
      ctx.fillStyle = P.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ellipsisW(ctx, `${p.nickname}${p.nicknameSuffix || ''}`, nameMax), tx0, y0 + 15);
      // 统计：星数 + 资源（分项 2×2 或单个总数）
      const sy = y0 + 31;
      const gold = mixHex(P.accent, 58, '#000000');
      drawIconOn(ctx, 'star', tx0 + 5.5, sy, 11, gold);
      env.setBody(11.5, 900);
      const pw = ctx.measureText(String(p.points)).width;
      ctx.fillStyle = gold;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.points), tx0 + 12, sy + 0.3);
      if (parts) {
        for (let pi = 0; pi < parts.length; pi++) {
          const pt = parts[pi];
          const gx = gridX + (pi % 2) * colW;
          const gy = y0 + cardH / 2 + (pi < 2 ? -5.5 : 5.5);
          if (pt.img) {
            drawCoverOn(ctx, pt.img, gx, gy - partIcon / 2, partIcon, partIcon);
          } else {
            ctx.beginPath();
            ctx.arc(gx + partIcon / 2, gy, 4, 0, Math.PI * 2);
            ctx.fillStyle = pt.color || P.primary;
            ctx.fill();
          }
          env.setBody(9.5, 900);
          ctx.fillStyle = pt.count > 0 ? pt.color || P.text : rgba(pt.color || P.muted, 0.55);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(pt.count), gx + partIcon + 1, gy + 0.3);
        }
      } else {
        let ix = tx0 + 12 + pw + 5;
        if (ix + 22 <= x0 + cardW - 2) {
          if (model.resIconImg) {
            drawCoverOn(ctx, model.resIconImg, ix, sy - 7, 14, 14);
          } else {
            ctx.beginPath();
            ctx.arc(ix + 7, sy, 5, 0, Math.PI * 2);
            ctx.fillStyle = P.primary;
            ctx.fill();
          }
          env.setBody(11.5, 700);
          ctx.fillStyle = P.muted;
          ctx.fillText(String(p.resTotal), ix + 16, sy + 0.3);
        }
      }
    }
  }

  /* ---------- 4) 播报条（"对局记录" + 最新事件 / 规则提示 + 可选右端小按钮） ---------- */
  const tk = layout.ticker;
  fillRRon(ctx, tk.x, tk.y, tk.w, tk.h, tk.h / 2, rgba(S, 0.88));
  strokeRRon(ctx, tk.x + 0.75, tk.y + 0.75, tk.w - 1.5, tk.h - 1.5, tk.h / 2 - 0.75, mixHex(P.muted, 22, S), 1.5);
  env.setBody(11.5, 900);
  const tagText = model.ticker.tag;
  const tagW = ctx.measureText(tagText).width + 14;
  const tagH = 20;
  fillRRon(ctx, tk.x + 5, tk.y + (tk.h - tagH) / 2, tagW, tagH, tagH / 2, mixHex(P.primary, 82, S));
  ctx.fillStyle = P.onPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, tk.x + 5 + tagW / 2, tk.y + tk.h / 2 + 0.3);

  // 右端附加小按钮（S6：局内聊天入口；S24：规则入口排在聊天左侧；播报文本右侧自动避让）
  let tickerBtnW = 0;
  const tickerBtns: ShellTickerButton[] = [];
  if (model.tickerButton) tickerBtns.push(model.tickerButton);
  if (model.tickerButton2) tickerBtns.push(model.tickerButton2);
  if (tickerBtns.length) {
    env.setBody(10.5, 900);
    const rects = shellTickerButtonRects(ctx, tickerBtns.map((b) => b.label), layout);
    const bfg = mixHex(P.accent, 56, '#000000');
    for (let bi = 0; bi < tickerBtns.length; bi++) {
      const tb = tickerBtns[bi];
      const hasLabel = !!tb.label;
      const rect = rects[bi];
      const bx = rect.x;
      const bw = rect.w;
      const bh = rect.h;
      const by = rect.y;
      fillRRon(ctx, bx, by, bw, bh, bh / 2, mixHex(P.accent, 26, S));
      strokeRRon(ctx, bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5, bh / 2 - 0.75, mixHex(P.accent, 46, S), 1.5);
      drawIconOn(ctx, tb.icon, hasLabel ? bx + 6 + 5.5 : bx + bw / 2, tk.y + tk.h / 2, 11, bfg);
      if (hasLabel) {
        ctx.fillStyle = bfg;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(tb.label), bx + 6 + 11 + 2, tk.y + tk.h / 2 + 0.3);
      }
      env.addHitDesign(bx - 2, by - 3, bw + 4, bh + 6, () => tb.onClick());
    }
    const leftMost = rects[rects.length - 1];
    tickerBtnW = tk.x + tk.w - 4 - leftMost.x;
  }

  env.setBody(13, 700);
  const textX0 = tk.x + 5 + tagW + 7;
  const textMaxRight = tk.x + tk.w - 12 - (tickerBtnW ? tickerBtnW + 6 : 0);
  const parts: ShellTickerPart[] =
    model.ticker.parts && model.ticker.parts.length ? model.ticker.parts : [{ kind: 'text', text: model.ticker.fallback }];
  let tx = textX0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.text;
  for (const part of parts) {
    const remain = textMaxRight - tx;
    if (remain <= 2) break;
    if (part.kind === 'text') {
      const shown = ellipsisW(ctx, part.text, remain);
      ctx.fillStyle = P.text;
      ctx.fillText(shown, tx, tk.y + tk.h / 2 + 0.4);
      tx += ctx.measureText(shown).width;
      if (shown !== part.text) break;
    } else {
      if (remain < 16) break;
      const iy = tk.y + tk.h / 2 - 7.5;
      if (part.img) {
        drawCoverOn(ctx, part.img, tx, iy, 15, 15);
      } else {
        ctx.beginPath();
        ctx.arc(tx + 7.5, tk.y + tk.h / 2, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = part.color || P.primary;
        ctx.fill();
      }
      tx += 16;
    }
  }

  /* ---------- 5) 版图区与底部面板（分包渲染器绘制内容） ---------- */
  slots.renderBottom(layout.bottom, makeGameSlotApi(env, layout));
  slots.renderMain(layout.main, makeGameSlotApi(env, layout));
}

/** 播报条右端附加按钮（如局内聊天入口）的矩形（设计坐标）；调用前需先把字体设为 10.5 / 900 */
export function shellTickerButtonRect(ctx: any, label: string | undefined, layout: GameShellLayout): GameRect {
  return shellTickerButtonRects(ctx, [label], layout)[0];
}

/** 播报条右端多个附加按钮的矩形（按 labels 顺序从右到左排；调用前先把字体设为 10.5 / 900） */
export function shellTickerButtonRects(ctx: any, labels: (string | undefined)[], layout: GameShellLayout): GameRect[] {
  const tk = layout.ticker;
  const bh = 22;
  const out: GameRect[] = [];
  let right = tk.x + tk.w - 4;
  for (const label of labels) {
    const hasLabel = !!label;
    const labelW = hasLabel ? ctx.measureText(String(label)).width : 0;
    const w = hasLabel ? 6 + 11 + 2 + labelW + 8 : 24;
    out.push({ x: right - w, y: tk.y + (tk.h - bh) / 2, w, h: bh });
    right -= w + 4;
  }
  return out;
}

/** 构造分包槽位 API（main.ts 在对局屏绘制完 GameShell 后传给 renderer.renderOverlay，补画弹层与结算页） */
export function makeGameSlotApi(env: GameShellEnv, layout: GameShellLayout): GameSlotApi {
  return {
    ctx: env.ctx,
    P: env.P,
    theme: env.theme,
    k: env.k,
    now: env.now,
    layout,
    setDisplay: env.setDisplay,
    setBody: env.setBody,
    addHitDesign: env.addHitDesign,
    host: env.host,
  };
}

/* ========================================================================== *
 * 演示控制条（S5 只读演示：演示标签 + 初始 / 中盘 / 终局 + 换主题）
 * ========================================================================== */

export function drawGameDemoBar(env: GameShellEnv, layout: GameShellLayout, demo: GameDemoBarState): void {
  const rect = layout.demo;
  if (!rect) return;
  const { ctx, P, k } = env;
  creamPillOn(ctx, k, rect.x, rect.y, rect.w, rect.h, 17, {
    top: '#FFFFFF',
    bottom: P.pillBottom,
    border: P.creamBorder,
    borderW: 1.6,
    outerWhite: 2,
    shadowBlur: 10,
    shadowDy: 4,
    glossAlpha: 82,
  });

  // 演示小标签
  env.setBody(10.5, 800);
  const tagW = ctx.measureText(demo.tag).width + 12;
  const tagH = 20;
  const tagX = rect.x + 6;
  const tagY = rect.y + (rect.h - tagH) / 2;
  fillRRon(ctx, tagX, tagY, tagW, tagH, 10, P.surfaceAlt);
  ctx.fillStyle = P.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(demo.tag, tagX + tagW / 2, tagY + tagH / 2 + 0.3);

  // 换主题胶囊（右侧）
  env.setBody(11.5, 800);
  const chipW = ctx.measureText(demo.switchLabel).width + 16;
  const chipH = 24;
  const chipX = rect.x + rect.w - 6 - chipW;
  const chipY = rect.y + (rect.h - chipH) / 2;
  fillRRon(ctx, chipX, chipY, chipW, chipH, 12, P.surfaceAlt);
  strokeRRon(ctx, chipX + 0.75, chipY + 0.75, chipW - 1.5, chipH - 1.5, 11.25, mixHex(P.primary, 26, P.surfaceAlt), 1.5);
  ctx.fillStyle = P.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(demo.switchLabel, chipX + chipW / 2, chipY + chipH / 2 + 0.3);
  env.addHitDesign(chipX - 2, chipY - 3, chipW + 4, chipH + 6, () => demo.onSwitchTheme());

  // 三个状态段
  const segStart = tagX + tagW + 4;
  const avail = chipX - 6 - segStart;
  const n = Math.max(1, demo.states.length);
  const gap = 2;
  const segW = Math.max(44, Math.min(74, Math.floor((avail - gap * (n - 1)) / n)));
  const segH = 24;
  const segY = rect.y + (rect.h - segH) / 2;
  for (let i = 0; i < demo.states.length; i++) {
    const st = demo.states[i];
    const sx = segStart + i * (segW + gap);
    const selected = st.id === demo.current;
    if (selected) {
      glossyPillOn(ctx, k, sx, segY, segW, segH, 12, {
        top: P.primaryTop,
        bottom: P.primary,
        lip: P.primaryLip,
        lipH: 2.4,
        border: 'rgba(255,255,255,0.95)',
        borderW: 1.5,
        shadow: rgba(P.primary, 0.4),
        shadowBlur: 8,
        shadowDy: 3,
        glossAlpha: 90,
        glossInset: 3,
        glossRatio: 0.42,
        spec: false,
      });
      env.setBody(12.5, 800);
      ctx.fillStyle = P.onPrimary;
    } else {
      env.setBody(12, 700);
      ctx.fillStyle = P.text;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, sx + segW / 2, segY + segH / 2 + 0.2);
    env.addHitDesign(sx - 1, segY - 2, segW + 2, segH + 4, () => {
      if (!selected) demo.onSelect(st.id);
    });
  }
}
