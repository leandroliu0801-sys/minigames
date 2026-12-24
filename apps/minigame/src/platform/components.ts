/**
 * S3 · Canvas UI 组件库（全部主题驱动，immediate-mode：每帧按状态重绘 + 登记热区）
 *
 * 组件清单（对应 specs/minigame/contracts/component-contract.yaml）：
 *   Screen 背景与安全区（drawScreenBg）、TopBar、Avatar、Pill/Chip（drawChip）、Button（primary/ghost/soft/danger，
 *   default/disabled/loading + 按压反馈）、Card、Tag/Badge、ProgressBar、TextInput（配合 wx.showKeyboard）、
 *   BottomSheet（可拖拽关闭）、Dialog、Toast、ScrollView 容器（见 gallery.ts 的滚动状态机 + env.clipRR/translate）。
 */
import type { UiEnv } from './core.ts';
import { drawIconOn } from './icons.ts';
import {
  clampN,
  creamPillOn,
  drawCoverOn,
  fillRRon,
  glossRectOn,
  glossyPillOn,
  gradCircleOn,
  mixHex,
  rgba,
  rrPathOn,
  shadowOn,
  strokeRRon,
  tone,
} from './style.ts';

/* ========================================================================== *
 * 文本辅助
 * ========================================================================== */

/** 设置字体后单行截断（超宽加省略号） */
export function ellipsisEnv(env: UiEnv, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (env.measure(text) <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && env.measure(chars.join('') + '…') > maxW) chars.pop();
  return chars.join('') + '…';
}

/** 多行折行（最多 maxLines 行，末行超宽加省略号）；调用前需已设置字体 */
export function wrapLinesEnv(env: UiEnv, text: string, maxW: number, maxLines: number): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    if (env.measure(cur + ch) > maxW && cur) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines) break;
    } else {
      cur += ch;
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines) {
    // 若还有剩余内容，末行加省略号
    const consumed = lines.join('').length;
    if (consumed < chars.length) {
      let last = Array.from(lines[maxLines - 1]);
      while (last.length > 1 && env.measure(last.join('') + '…') > maxW) last.pop();
      lines[maxLines - 1] = last.join('') + '…';
    }
  }
  return lines;
}

function textShadowed(env: UiEnv, text: string, x: number, y: number, color: string, shadowColor: string, dy: number): void {
  const c = env.ctx;
  c.save();
  shadowOn(c, env.k, shadowColor, 0, dy);
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function drawSpinner(env: UiEnv, cx: number, cy: number, r: number, color: string, track: string): void {
  const c = env.ctx;
  const a0 = env.now / 130;
  c.save();
  c.lineCap = 'round';
  c.lineWidth = Math.max(2, r * 0.42);
  c.strokeStyle = track;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = color;
  c.beginPath();
  c.arc(cx, cy, r, a0, a0 + Math.PI * 1.15);
  c.stroke();
  c.restore();
}

/* ========================================================================== *
 * Screen：主题背景（渐变 + 柔光色斑 + 点阵纹理 + 软萌主题糖粒/闪星）
 * ========================================================================== */

export function drawScreenBg(env: UiEnv): void {
  const c = env.ctx;
  const P = env.P;
  const w = env.w;
  const h = env.h;
  // 1) 背景渐变（软萌主题 4 段奶油色阶，经典主题用 tokens.bgStops）
  const g = c.createLinearGradient(0, 0, w * 0.34, h);
  for (const st of P.bg) g.addColorStop(clampN(st.at, 0, 1), st.color);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // 2) 柔光色斑
  const blob = (cx: number, cy: number, r: number, col: string, a: number): void => {
    const rg = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, rgba(col, a * P.blobK));
    rg.addColorStop(0.5, rgba(col, a * 0.6 * P.blobK));
    rg.addColorStop(0.84, rgba(col, a * 0.2 * P.blobK));
    rg.addColorStop(1, rgba(col, 0));
    c.fillStyle = rg;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  blob(w * 0.08, h * 0.08, w * 0.62, P.blobA, 0.5);
  blob(w * 0.94, h * 0.16, w * 0.58, P.blobB, 0.42);
  blob(w * 0.06, h * 0.6, w * 0.56, P.blobD, 0.34);
  blob(w * 0.94, h * 0.84, w * 0.6, P.blobC, 0.42);
  // 3) 点阵纹理（主色 5% 透明度，20px 间距）
  c.save();
  c.fillStyle = rgba(P.primary, 0.055);
  const sp = 20;
  for (let yy = 10, row = 0; yy < h; yy += sp, row++) {
    for (let xx = (row % 2) * 10 + 8; xx < w; xx += sp) {
      c.beginPath();
      c.arc(xx, yy, 1.3, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
  // 4) 软萌主题：轻量糖粒 + 闪星（不抢组件内容）
  if (P.isCute) {
    const sparkles: [number, number, number, string][] = [
      [w * 0.9, h * 0.07, 7, P.primaryLight],
      [w * 0.07, h * 0.24, 6, P.accentTop],
      [w * 0.93, h * 0.44, 6, P.primaryLight],
      [w * 0.08, h * 0.78, 7, P.accentTop],
      [w * 0.88, h * 0.93, 6, P.primaryLight],
    ];
    for (const [sx, sy, sr, col] of sparkles) drawIconOn(c, 'sparkle', sx, sy, sr * 2.3, rgba(col, 0.75));
    const dots: [number, number, number, string][] = [
      [w * 0.16, h * 0.14, 2.2, P.accentTop],
      [w * 0.86, h * 0.28, 2, P.primaryLight],
      [w * 0.12, h * 0.5, 2.2, P.primaryLight],
      [w * 0.85, h * 0.7, 2.4, P.accentTop],
      [w * 0.2, h * 0.9, 2, P.blobC],
    ];
    c.save();
    for (const [dx, dy, dr, col] of dots) {
      c.fillStyle = rgba(col, 0.9);
      c.beginPath();
      c.arc(dx, dy, dr, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
}

/* ========================================================================== *
 * Avatar：糖霜圆头像（首字 / 封面裁切）+ 可选角标
 * ========================================================================== */

export type AvatarOpts = {
  cx: number;
  cy: number;
  r: number;
  label?: string;
  image?: any;
  ring?: boolean;
  badgeText?: string;
  badgeTone?: 'primary' | 'accent' | 'success' | 'danger';
};

export function drawAvatar(env: UiEnv, o: AvatarOpts): void {
  const c = env.ctx;
  const P = env.P;
  const { cx, cy, r } = o;
  // 柔影 + 白环
  c.save();
  shadowOn(c, env.k, rgba(P.muted, 0.3), 8, 3);
  c.beginPath();
  c.arc(cx, cy, r + (o.ring === false ? 0 : 2.2), 0, Math.PI * 2);
  c.fillStyle = '#FFFFFF';
  c.fill();
  c.restore();
  if (o.image) {
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = P.surfaceAlt;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawCoverOn(c, o.image, cx - r, cy - r, r * 2, r * 2);
    c.restore();
  } else {
    gradCircleOn(c, cx, cy, r, P.primaryTop, P.primary);
    // 玻璃高光
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.clip();
    const g = c.createLinearGradient(0, cy - r, 0, cy + r * 0.2);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(cx - r, cy - r, r * 2, r * 1.3);
    const letters = Array.from(o.label || '玩');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    env.setFont(r * 1.0, 700, 'display');
    textShadowed(env, letters[0] || '玩', cx, cy + r * 0.02, '#FFFFFF', rgba(P.primaryLip, 0.6), 0.8);
    c.restore();
  }
  if (o.ring !== false) {
    c.beginPath();
    c.arc(cx, cy, r + 0.4, 0, Math.PI * 2);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 2.2;
    c.stroke();
  }
  if (o.badgeText) {
    drawBadge(env, {
      cx: cx + r * 0.72,
      cy: cy - r * 0.72,
      r: Math.max(8.5, r * 0.42),
      text: o.badgeText,
      tone: o.badgeTone || 'primary',
    });
  }
}

/** 圆形数字/文字角标 */
export function drawBadge(env: UiEnv, o: { cx: number; cy: number; r?: number; text: string; tone?: 'primary' | 'accent' | 'success' | 'danger' }): void {
  const c = env.ctx;
  const P = env.P;
  const r = o.r ?? 9;
  const toneName = o.tone || 'primary';
  const top = toneName === 'primary' ? P.primaryTop : toneName === 'accent' ? P.accentTop : toneName === 'success' ? tone(P.success, 0.12, 1) : P.dangerTop;
  const bot = toneName === 'primary' ? P.primary : toneName === 'accent' ? P.accentBot : toneName === 'success' ? P.success : P.danger;
  c.save();
  shadowOn(c, env.k, rgba(P.text, 0.22), 4, 1.5);
  c.beginPath();
  c.arc(o.cx, o.cy, r + 1.6, 0, Math.PI * 2);
  c.fillStyle = '#FFFFFF';
  c.fill();
  c.restore();
  gradCircleOn(c, o.cx, o.cy, r, top, bot);
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  env.setFont(Math.max(8.5, r * 1.05), 700, 'body');
  c.fillStyle = '#FFFFFF';
  c.fillText(o.text, o.cx, o.cy + 0.4);
  c.restore();
}

/* ========================================================================== *
 * TopBar：返回/头像 + 标题 + 副标题（右侧为微信胶囊让位，不绘制任何元素）
 * ========================================================================== */

export type TopBarOpts = {
  x: number;
  y: number;
  w: number;
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  avatarLabel?: string;
  avatarImage?: any;
  id?: string;
};

export function drawTopBar(env: UiEnv, o: TopBarOpts): number {
  const c = env.ctx;
  const P = env.P;
  const h = 44;
  const cy = o.y + h / 2;
  let leftW = 0;
  if (o.backLabel && o.onBack) {
    const id = o.id || 'topbar-back';
    const pressed = env.pressedId === id;
    const dy = pressed ? 1.6 : 0;
    env.setFont(12.5, 700, 'body');
    const label = o.backLabel;
    const lw = Math.min(env.measure(label), 110);
    leftW = 14 + 11 + 4 + lw + 14;
    creamPillOn(c, env.k, o.x, o.y + dy, leftW, h, h / 2, {
      top: '#FFFFFF',
      bottom: P.pillBottom,
      border: P.creamBorder,
      borderW: 1.7,
      outerWhite: 2,
      shadowBlur: 12,
      shadowDy: pressed ? 2 : 5,
      glossAlpha: 92,
    });
    drawIconOn(c, 'chevronLeft', o.x + 14, cy + dy, 12, P.primaryDeep);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    env.setFont(12.5, 700, 'body');
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, label, 110), o.x + 26, cy + dy + 0.5);
    env.addHit(id, o.x - 4, o.y - 4, leftW + 8, h + 8, o.onBack);
  } else if (o.avatarLabel) {
    leftW = 40;
    drawAvatar(env, { cx: o.x + 20, cy, r: 18, label: o.avatarLabel, image: o.avatarImage });
  }
  const tx = o.x + leftW + (leftW > 0 ? 10 : 0);
  const rightLimit = env.w - env.capsuleRight - 8;
  const maxW = Math.max(0, Math.min(o.x + o.w - 8, rightLimit) - tx);
  if (maxW > 48) {
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const hasSub = !!o.subtitle;
    env.setFont(16.5, 700, 'display');
    const title = ellipsisEnv(env, o.title, maxW);
    textShadowed(env, title, tx, cy + (hasSub ? -7.5 : 0.5), P.text, 'rgba(255,255,255,0.82)', 1.0);
    if (hasSub) {
      env.setFont(10.5, 600, 'body');
      c.fillStyle = P.muted;
      c.fillText(ellipsisEnv(env, o.subtitle!, maxW), tx, cy + 10);
    }
  }
  return h;
}

/* ========================================================================== *
 * Tag / Badge 标签
 * ========================================================================== */

export type TagTone = 'primary' | 'accent' | 'success' | 'danger' | 'muted';

export type TagOpts = {
  x: number;
  y: number;
  text: string;
  tone?: TagTone;
  h?: number;
  icon?: string;
  fontSize?: number;
};

/** 小标签（返回绘制后的总宽度，便于连续排版） */
export function drawTag(env: UiEnv, o: TagOpts): number {
  const c = env.ctx;
  const P = env.P;
  const h = o.h ?? 22;
  const fs = o.fontSize ?? 10;
  const toneName = o.tone || 'primary';
  let bg = P.tagBgBot;
  let fg = P.tagInk;
  let border = rgba(P.primary, 0.34);
  if (toneName === 'accent') {
    bg = mixHex(P.accent, 20, P.surface);
    fg = P.accentInk;
    border = rgba(P.accent, 0.4);
  } else if (toneName === 'success') {
    bg = mixHex(P.success, 18, P.surface);
    fg = tone(P.success, -0.16, 0.8);
    border = rgba(P.success, 0.4);
  } else if (toneName === 'danger') {
    bg = mixHex(P.danger, 16, P.surface);
    fg = tone(P.danger, -0.16, 0.8);
    border = rgba(P.danger, 0.38);
  } else if (toneName === 'muted') {
    bg = P.surfaceAlt;
    fg = P.muted;
    border = P.metaBorder;
  }
  env.setFont(fs, 700, 'body');
  const tw = env.measure(o.text);
  const ico = o.icon ? fs + 3 : 0;
  const w = 9 + ico + tw + 9;
  const r = h / 2;
  fillRRon(c, o.x, o.y, w, h, r, bg);
  strokeRRon(c, o.x + 0.7, o.y + 0.7, w - 1.4, h - 1.4, r - 0.7, border, 1.4);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  if (o.icon) drawIconOn(c, o.icon, o.x + 9 + fs / 2, o.y + h / 2, fs, fg);
  c.fillStyle = fg;
  c.fillText(o.text, o.x + 9 + ico, o.y + h / 2 + 0.3);
  return w;
}

/* ========================================================================== *
 * Button：primary（亮面主按钮）/ ghost（奶油次按钮）/ soft / danger
 * 状态：default / disabled / loading；按压有下移与收下唇反馈
 * ========================================================================== */

export type ButtonVariant = 'primary' | 'ghost' | 'soft' | 'danger';
export type ButtonState = 'default' | 'disabled' | 'loading';

export type ButtonOpts = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  variant?: ButtonVariant;
  state?: ButtonState;
  icon?: string;
  /** true = 图标放在左侧白色圆徽章里（主按钮的猫爪徽章样式） */
  badgeIcon?: boolean;
  fontSize?: number;
  onTap?: () => void;
};

export function drawButton(env: UiEnv, o: ButtonOpts): void {
  const c = env.ctx;
  const P = env.P;
  const variant = o.variant || 'primary';
  const state = o.state || 'default';
  const r = Math.min(o.h / 2, P.rLg + 6, 22);
  if (state === 'disabled') {
    fillRRon(c, o.x, o.y, o.w, o.h, r, P.disabledBg);
    strokeRRon(c, o.x + 0.75, o.y + 0.75, o.w - 1.5, o.h - 1.5, Math.max(0.5, r - 0.75), P.ghostBorder, 1.5);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    env.setFont(o.fontSize ?? (variant === 'primary' ? 14.5 : 13.5), 700, 'display');
    c.fillStyle = P.disabledText;
    c.fillText(ellipsisEnv(env, o.label, o.w - 24), o.x + o.w / 2, o.y + o.h / 2 + 0.5);
    return;
  }
  const pressed = env.pressedId === o.id;
  const loading = state === 'loading';
  const dy = pressed ? 2 : 0;
  const y = o.y + dy;
  const cy = y + o.h / 2;
  if (variant === 'primary' || variant === 'danger') {
    const danger = variant === 'danger';
    glossyPillOn(c, env.k, o.x, y, o.w, o.h, r, {
      top: danger ? P.dangerTop : P.primaryTop,
      bottom: danger ? P.dangerBot : P.primary,
      lip: danger ? P.dangerLip : P.primaryLip,
      lipH: pressed ? 1.5 : 3,
      border: 'rgba(255,255,255,0.95)',
      borderW: 2.2,
      shadow: danger ? rgba(P.danger, 0.36) : 'rgba(216,112,134,0.37)',
      shadowBlur: 14,
      shadowDy: pressed ? 2 : 6,
      glossAlpha: 92,
      glossInset: 4,
      glossRatio: 0.42,
      spec: true,
    });
    const fs = o.fontSize ?? (o.h >= 40 ? 14.5 : 12.5);
    env.setFont(fs, 700, 'display');
    const label = ellipsisEnv(env, o.label, o.w - (o.badgeIcon ? 50 : 30));
    const tw = env.measure(label);
    const badgeR = Math.min(o.h * 0.32, 15);
    const showBadge = !!o.icon && !!o.badgeIcon;
    const contentW = showBadge ? badgeR * 2 + 8 + tw : tw;
    let sx = o.x + o.w / 2 - contentW / 2;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    if (showBadge) {
      const bcx = sx + badgeR;
      gradCircleOn(c, bcx, cy, badgeR, '#FFFFFF', '#FFF6ED');
      c.beginPath();
      c.arc(bcx, cy, badgeR - 0.6, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.lineWidth = 1.4;
      c.stroke();
      drawIconOn(c, o.icon!, bcx, cy + 0.4, badgeR * 1.15, danger ? P.danger : P.primary);
      sx += badgeR * 2 + 8;
    }
    if (loading) {
      const spR = Math.min(6.5, o.h * 0.19);
      drawSpinner(env, o.x + o.w / 2 - tw / 2 - spR - 7, cy, spR, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0.32)');
      textShadowed(env, label, o.x + o.w / 2 - tw / 2, cy - 0.4, P.onPrimary, rgba(danger ? P.dangerLip : P.primaryLip, 0.67), 0.9);
    } else {
      textShadowed(env, label, sx, cy - 0.4, P.onPrimary, rgba(danger ? P.dangerLip : P.primaryLip, 0.67), 0.9);
    }
  } else {
    creamPillOn(c, env.k, o.x, y, o.w, o.h, r, {
      top: '#FFFFFF',
      bottom: P.pillBottom,
      border: variant === 'soft' ? P.creamBorder : P.ghostBorder,
      borderW: 1.8,
      outerWhite: 2,
      shadowBlur: 12,
      shadowDy: pressed ? 2 : 5,
      glossAlpha: 95,
    });
    const fs = o.fontSize ?? (o.h >= 40 ? 13.8 : 12.3);
    env.setFont(fs, 700, 'display');
    const label = ellipsisEnv(env, o.label, o.w - (o.icon ? 42 : 24));
    const tw = env.measure(label);
    const ico = o.icon ? fs + 4 : 0;
    let sx = o.x + o.w / 2 - (tw + ico) / 2;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    if (o.icon) {
      drawIconOn(c, o.icon, sx + fs / 2, cy, fs, P.primaryDeep);
      sx += ico;
    }
    if (loading) {
      drawSpinner(env, sx - 14, cy, Math.min(6.5, o.h * 0.18), P.primaryDeep, rgba(P.primaryDeep, 0.28));
      c.fillStyle = P.text;
      c.fillText(label, sx, cy + 0.2);
    } else {
      c.fillStyle = P.text;
      c.fillText(label, sx, cy + 0.2);
    }
  }
  if (!loading && o.onTap) env.addHit(o.id, o.x, o.y - 2, o.w, Math.max(o.h + 4, 44), o.onTap);
}

/* ========================================================================== *
 * Chip：玩法/筛选胶囊（selected = 粉亮面 + 白心形，未选 = 奶油立体）
 * ========================================================================== */

export type ChipOpts = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  selected?: boolean;
  onTap?: () => void;
};

export function drawChip(env: UiEnv, o: ChipOpts): void {
  const c = env.ctx;
  const P = env.P;
  const r = Math.min(18, o.h / 2 - 4);
  const pressed = env.pressedId === o.id;
  const dy = pressed ? 1.5 : 0;
  const y = o.y + dy;
  if (o.selected) {
    glossyPillOn(c, env.k, o.x, y, o.w, o.h, r, {
      top: P.softTop,
      bottom: P.softBot,
      lip: P.softLip,
      lipH: pressed ? 1.4 : 2.6,
      border: 'rgba(255,255,255,0.97)',
      borderW: 2.2,
      shadow: 'rgba(240,120,145,0.42)',
      shadowBlur: 12,
      shadowDy: pressed ? 2 : 5,
      glossAlpha: 105,
      glossInset: 3.5,
      glossRatio: 0.42,
      spec: true,
    });
  } else {
    creamPillOn(c, env.k, o.x, y, o.w, o.h, r, {
      top: '#FFFFFF',
      bottom: P.pillBottom,
      border: P.creamBorder,
      borderW: 1.6,
      outerWhite: 1.6,
      shadowBlur: 8,
      shadowDy: pressed ? 1.5 : 3.5,
      glossAlpha: 85,
    });
  }
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  const hasSub = !!o.sub;
  env.setFont(14, 700, 'display');
  const titleY = hasSub ? y + 18 : y + o.h / 2 + 0.3;
  if (o.selected) textShadowed(env, ellipsisEnv(env, o.title, o.w - 26), o.x + 12, titleY, P.ink, 'rgba(255,255,255,0.55)', 0.6);
  else {
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, o.title, o.w - 24), o.x + 12, titleY);
  }
  if (hasSub) {
    env.setFont(9.2, 600, 'body');
    c.fillStyle = o.selected ? P.inkSoft : P.soft;
    c.fillText(ellipsisEnv(env, o.sub!, o.w - 24), o.x + 12, y + 35);
  }
  if (o.selected) drawIconOn(c, 'heart', o.x + o.w - 13, y + 13, 9.5, 'rgba(255,255,255,0.92)');
  if (o.onTap) env.addHit(o.id, o.x, o.y, o.w, o.h, o.onTap);
}

/* ========================================================================== *
 * Card：奶油立体卡片（白贴纸外圈 + 双层影 + 渐变卡面；可带封面图 / 标题 / 正文 / 自定义内容）
 * ========================================================================== */

export type CardOpts = {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  dashed?: boolean;
  image?: any;
  imageH?: number;
  title?: string;
  subtitle?: string;
  body?: string;
  children?: (contentX: number, contentY: number, contentW: number) => void;
  id?: string;
  onTap?: () => void;
};

export function drawCard(env: UiEnv, o: CardOpts): void {
  const c = env.ctx;
  const P = env.P;
  const r = o.r ?? P.rCard;
  if (o.dashed) {
    c.save();
    rrPathOn(c, o.x, o.y, o.w, o.h, r);
    c.setLineDash([6, 5]);
    c.strokeStyle = rgba(P.muted, 0.55);
    c.lineWidth = 1.8;
    c.stroke();
    c.restore();
  } else {
    const ow = 2.6;
    const og = c.createLinearGradient(0, o.y - ow, 0, o.y + o.h + ow);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(1, '#FFFBF5');
    fillRRon(c, o.x - ow, o.y - ow, o.w + ow * 2, o.h + ow * 2, r + ow, og);
    c.save();
    shadowOn(c, env.k, rgba(P.muted, 0.36), 18, 8);
    fillRRon(c, o.x, o.y, o.w, o.h, r, P.surface);
    c.restore();
    c.save();
    shadowOn(c, env.k, rgba(P.muted, 0.3), 2.4, 1.4);
    fillRRon(c, o.x, o.y, o.w, o.h, r, P.surface);
    c.restore();
    const g = c.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, P.creamBot);
    fillRRon(c, o.x, o.y, o.w, o.h, r, g);
    strokeRRon(c, o.x + 0.8, o.y + 0.8, o.w - 1.6, o.h - 1.6, Math.max(0.5, r - 0.8), rgba(P.creamBorder, 0.9), 1.6);
    glossRectOn(c, o.x, o.y, o.w, o.h, r, 70, 3.5, 0.2, false);
  }
  let contentTop = o.y + 14;
  if (o.image) {
    const inset = 8;
    const ih = o.imageH ?? 130;
    c.save();
    rrPathOn(c, o.x + inset, o.y + inset, o.w - inset * 2, ih, Math.max(2, r - inset + 4));
    c.clip();
    c.fillStyle = P.surfaceAlt;
    c.fillRect(o.x + inset, o.y + inset, o.w - inset * 2, ih);
    drawCoverOn(c, o.image, o.x + inset, o.y + inset, o.w - inset * 2, ih);
    const sd = c.createLinearGradient(0, o.y + inset + ih * 0.6, 0, o.y + inset + ih);
    sd.addColorStop(0, 'rgba(255,255,255,0)');
    sd.addColorStop(1, rgba(P.surface, 0.5));
    c.fillStyle = sd;
    c.fillRect(o.x + inset, o.y + inset + ih * 0.6, o.w - inset * 2, ih * 0.4);
    c.restore();
    contentTop = o.y + inset + ih + 12;
  }
  const cx = o.x + 16;
  const cw = o.w - 32;
  let cy = contentTop;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  if (o.title) {
    env.setFont(16.5, 700, 'display');
    c.fillStyle = P.text;
    c.fillText(ellipsisEnv(env, o.title, cw), cx, cy + 10);
    cy += 26;
  }
  if (o.subtitle) {
    env.setFont(11, 600, 'body');
    c.fillStyle = P.muted;
    c.fillText(ellipsisEnv(env, o.subtitle, cw), cx, cy + 4);
    cy += 20;
  }
  if (o.body) {
    env.setFont(12.2, 400, 'body');
    c.fillStyle = P.muted;
    const lines = wrapLinesEnv(env, o.body, cw, 3);
    for (const line of lines) {
      c.fillText(line, cx, cy + 8);
      cy += 19;
    }
    cy += 4;
  }
  if (o.children) o.children(cx, cy, cw);
  if (o.id && o.onTap) env.addHit(o.id, o.x, o.y, o.w, o.h, o.onTap);
}

/* ========================================================================== *
 * ProgressBar：糖霜轨道 + 亮面进度 + 猫爪/爱心滑块
 * ========================================================================== */

export type ProgressOpts = {
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
  knob?: 'paw' | 'heart' | 'none';
};

export function drawProgressBar(env: UiEnv, o: ProgressOpts): void {
  const c = env.ctx;
  const P = env.P;
  const r = o.h / 2;
  const ow = Math.min(2.4, o.h * 0.22);
  // 轨道白贴纸圈
  fillRRon(c, o.x - ow, o.y - ow, o.w + ow * 2, o.h + ow * 2, r + ow, '#FFFFFF');
  c.save();
  shadowOn(c, env.k, rgba(P.muted, 0.28), 8, 4);
  fillRRon(c, o.x - ow, o.y - ow, o.w + ow * 2, o.h + ow * 2, r + ow, '#FFFFFF');
  c.restore();
  const tg = c.createLinearGradient(0, o.y, 0, o.y + o.h);
  tg.addColorStop(0, P.surfaceAlt);
  tg.addColorStop(1, mixHex(P.surfaceAlt, 60, P.surface));
  fillRRon(c, o.x, o.y, o.w, o.h, r, tg);
  c.save();
  rrPathOn(c, o.x, o.y, o.w, o.h, r);
  c.clip();
  // 波点底
  c.fillStyle = rgba(P.surface, 0.78);
  for (let dx = r; dx < o.w; dx += 11) {
    c.beginPath();
    c.arc(o.x + dx, o.y + o.h / 2, 1.4, 0, Math.PI * 2);
    c.fill();
  }
  // 填充
  const v = clampN(o.value, 0, 1);
  const fw = Math.max(o.h, o.w * v);
  const fg = c.createLinearGradient(0, o.y, 0, o.y + o.h);
  fg.addColorStop(0, P.primaryTop);
  fg.addColorStop(1, P.primary);
  fillRRon(c, o.x, o.y, fw, o.h, r, fg);
  glossRectOn(c, o.x, o.y, fw, o.h, r, 110, 2.4, 0.44, false);
  // 糖粒
  c.fillStyle = 'rgba(255,255,255,0.78)';
  for (let i = 0; i < 16; i++) {
    const fx = (i * 0.173 + 0.05) % 1;
    const px = o.x + fx * fw;
    if (px > o.x + o.h * 0.7 && px < o.x + fw - o.h * 0.5) {
      const py = o.y + o.h * (0.3 + 0.4 * (((i * 37) % 10) / 10));
      c.beginPath();
      c.arc(px, py, 1.3, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
  strokeRRon(c, o.x + 0.8, o.y + 0.8, o.w - 1.6, o.h - 1.6, Math.max(0.5, r - 0.8), 'rgba(255,255,255,0.95)', 1.8);
  const knob = o.knob ?? 'paw';
  if (knob !== 'none') {
    const kr = Math.min(o.h * 0.86, 13);
    const kx = o.x + clampN(o.w * v, kr, o.w - kr);
    const ky = o.y + o.h / 2;
    c.save();
    shadowOn(c, env.k, rgba(P.primaryLip, 0.45), 7, 3);
    c.beginPath();
    c.arc(kx, ky, kr + 1.6, 0, Math.PI * 2);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.restore();
    gradCircleOn(c, kx, ky, kr, P.primaryTop, P.primary);
    c.save();
    c.beginPath();
    c.arc(kx, ky, kr, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.42)';
    c.beginPath();
    c.ellipse(kx - kr * 0.25, ky - kr * 0.45, kr * 0.55, kr * 0.3, -0.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
    drawIconOn(c, knob === 'heart' ? 'heart' : 'paw', kx, ky + 0.4, kr * 1.15, '#FFFFFF');
  }
}

/* ========================================================================== *
 * TextInput：内凹输入条（钥匙圆底图标 + 占位/值 + 光标）
 * ========================================================================== */

export type InputOpts = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
  placeholder?: string;
  focused?: boolean;
  caretOn?: boolean;
  icon?: string;
  fontSize?: number;
  onTap?: () => void;
};

export function drawTextInput(env: UiEnv, o: InputOpts): void {
  const c = env.ctx;
  const P = env.P;
  const r = Math.min(o.h / 2, 22);
  const g = c.createLinearGradient(0, o.y, 0, o.y + o.h);
  g.addColorStop(0, P.inputTop);
  g.addColorStop(1, P.inputBot);
  c.save();
  shadowOn(c, env.k, rgba(P.muted, 0.17), 6, 3);
  fillRRon(c, o.x, o.y, o.w, o.h, r, g);
  c.restore();
  // 顶部渐隐内阴影
  c.save();
  rrPathOn(c, o.x, o.y, o.w, o.h, r);
  c.clip();
  const sh = c.createLinearGradient(0, o.y, 0, o.y + o.h * 0.46);
  sh.addColorStop(0, rgba(tone(P.muted, -0.05), 0.24));
  sh.addColorStop(1, rgba(tone(P.muted, -0.05), 0));
  c.fillStyle = sh;
  c.fillRect(o.x, o.y, o.w, o.h * 0.46);
  c.restore();
  strokeRRon(c, o.x + 1, o.y + 1, o.w - 2, o.h - 2, Math.max(0.5, r - 1), 'rgba(255,255,255,0.9)', 1.8);
  strokeRRon(c, o.x + 0.4, o.y + 0.4, o.w - 0.8, o.h - 0.8, Math.max(0.5, r - 0.4), o.focused ? P.primary : P.metaBorder, o.focused ? 2 : 1.4);
  const icy = o.y + o.h / 2;
  const ir = Math.min(12.5, o.h * 0.3);
  const icx = o.x + Math.min(r + 2, 23);
  if (o.icon !== 'none') {
    gradCircleOn(c, icx, icy, ir, P.tintTop, P.tintBot);
    drawIconOn(c, o.icon || 'key', icx, icy, Math.min(14, o.h * 0.32), o.focused ? P.primaryDeep : P.primary, false);
  }
  const tx = o.icon === 'none' ? o.x + 14 : icx + ir + 8;
  const maxW = o.x + o.w - tx - 12;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  env.setFont(o.fontSize ?? 13.5, 700, 'body');
  const cy = icy + 0.5;
  if (o.value) {
    const shown = ellipsisEnv(env, o.value, maxW);
    c.fillStyle = P.text;
    c.fillText(shown, tx, cy);
    if (o.focused && o.caretOn) {
      const cw = Math.min(env.measure(shown), maxW) + 1.5;
      c.fillStyle = P.primaryDeep;
      c.fillRect(tx + cw, o.y + o.h * 0.26, 1.8, o.h * 0.48);
    }
  } else {
    c.fillStyle = rgba(P.muted, 0.78);
    c.fillText(ellipsisEnv(env, o.placeholder || '', maxW), tx, cy);
    if (o.focused && o.caretOn) {
      c.fillStyle = P.primaryDeep;
      c.fillRect(tx, o.y + o.h * 0.26, 1.8, o.h * 0.48);
    }
  }
  if (o.onTap) env.addHit(o.id, o.x, o.y, o.w, Math.max(o.h, 44), o.onTap);
}

/* ========================================================================== *
 * BottomSheet：底部弹层（220ms 上滑入场，可下拉关闭；遮罩可点关闭）
 * ========================================================================== */

export type BottomSheetOpts = {
  h: number;
  progress: number;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: (topY: number, sheetY: number, sheetH: number) => void;
};

export function drawBottomSheet(env: UiEnv, o: BottomSheetOpts): void {
  if (o.progress <= 0.001) return;
  const c = env.ctx;
  const P = env.P;
  const W = env.w;
  const H = env.h;
  const p = clampN(o.progress, 0, 1);
  const sheetH = o.h + env.safeBottom;
  // progress 已是「视觉进度」：入场/回弹的缓动由页面动画推进（220ms cubic-out）；拖动时线性跟手
  const e = p;
  const topY = H - sheetH * e;
  // 遮罩
  c.save();
  c.globalAlpha = e;
  c.fillStyle = P.scrim;
  c.fillRect(0, 0, W, H);
  c.restore();
  // 遮罩命中（后登记的按钮/面板会覆盖它）
  env.addHit('sheet-scrim', 0, 0, W, H, o.onClose);
  // 面板（顶圆角底直边；向下多画 40px 防止圆角漏底）
  c.save();
  shadowOn(c, env.k, rgba(P.text, 0.3), 26, -6);
  fillRRon(c, 0, topY, W, sheetH + 40, 28, P.surface, 0);
  c.restore();
  const g = c.createLinearGradient(0, topY, 0, topY + sheetH);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.5, P.surface);
  g.addColorStop(1, P.creamBot);
  fillRRon(c, 0, topY, W, sheetH + 40, 28, g, 0);
  c.save();
  rrPathOn(c, 0, topY, W, sheetH + 40, 28, 0);
  c.clip();
  strokeRRon(c, -2, topY + 1.2, W + 4, sheetH + 80, 28, 'rgba(255,255,255,0.95)', 2.4, 0);
  c.restore();
  // 把手
  fillRRon(c, W / 2 - 19, topY + 9, 38, 5, 2.5, rgba(P.muted, 0.36));
  // 标题 + 副标
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  env.setFont(16.5, 700, 'display');
  c.fillStyle = P.text;
  c.fillText(ellipsisEnv(env, o.title, W - 96), 20, topY + (o.subtitle ? 34 : 38));
  if (o.subtitle) {
    env.setFont(10.5, 600, 'body');
    c.fillStyle = P.muted;
    c.fillText(ellipsisEnv(env, o.subtitle, W - 96), 20, topY + 55);
  }
  // 面板空白区（页面据此判定「按住面板拖动关闭」；先于关闭按钮登记，让按钮热区优先）
  env.addHit('sheet-panel', 0, topY, W, sheetH, () => {});
  // 关闭按钮
  const cbcx = W - 34;
  const cbcy = topY + 36;
  const cr = 14;
  gradCircleOn(c, cbcx, cbcy, cr, P.tintTop, P.tintBot);
  c.beginPath();
  c.arc(cbcx, cbcy, cr - 0.8, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,0.92)';
  c.lineWidth = 1.5;
  c.stroke();
  drawIconOn(c, 'close', cbcx, cbcy, 11, P.primaryDeep);
  env.addHit('sheet-close', cbcx - 20, cbcy - 20, 40, 40, o.onClose);
  o.children(topY + (o.subtitle ? 78 : 64), topY, sheetH);
}

/* ========================================================================== *
 * Dialog：居中确认弹层（alpha 0→1，遮罩点击 = 取消）
 * ========================================================================== */

export type DialogOpts = {
  id?: string;
  alpha: number;
  title: string;
  body: string;
  primaryLabel: string;
  ghostLabel?: string;
  onPrimary: () => void;
  onGhost?: () => void;
};

export function drawDialog(env: UiEnv, o: DialogOpts): void {
  if (o.alpha <= 0.001) return;
  const c = env.ctx;
  const P = env.P;
  const W = env.w;
  const H = env.h;
  const a = clampN(o.alpha, 0, 1);
  const id = o.id || 'dialog';
  c.save();
  c.globalAlpha = a;
  c.fillStyle = P.scrim;
  c.fillRect(0, 0, W, H);
  c.restore();
  const dw = Math.min(W - 56, 320);
  env.setFont(12.2, 400, 'body');
  const bodyLines = wrapLinesEnv(env, o.body, dw - 44, 2);
  const dh = 64 + bodyLines.length * 19 + 12 + 44 + 18;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2 - 12;
  const r = 26;
  const ow = 3;
  c.save();
  c.globalAlpha = a;
  // 白贴纸外圈 + 面板
  fillRRon(c, dx - ow, dy - ow, dw + ow * 2, dh + ow * 2, r + ow, '#FFFFFF');
  c.save();
  shadowOn(c, env.k, rgba(P.text, 0.32), 26, 12);
  fillRRon(c, dx, dy, dw, dh, r, P.surface);
  c.restore();
  const g = c.createLinearGradient(0, dy, 0, dy + dh);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, P.creamBot);
  fillRRon(c, dx, dy, dw, dh, r, g);
  strokeRRon(c, dx + 0.9, dy + 0.9, dw - 1.8, dh - 1.8, r - 0.9, rgba(P.creamBorder, 0.95), 1.8);
  // 标题
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  env.setFont(17, 700, 'display');
  c.fillStyle = P.text;
  c.fillText(ellipsisEnv(env, o.title, dw - 44), W / 2, dy + 34);
  // 正文
  env.setFont(12.2, 400, 'body');
  c.fillStyle = P.muted;
  let ly = dy + 34 + 26;
  for (const line of bodyLines) {
    c.fillText(line, W / 2, ly);
    ly += 19;
  }
  c.restore();
  // 命中：先登记遮罩（点击取消），后登记按钮（优先）
  if (o.onGhost) env.addHit(id + '-scrim', 0, 0, W, H, o.onGhost);
  const by = dy + dh - 18 - 44;
  if (o.ghostLabel) {
    const gap = 10;
    const bw = (dw - 32 - gap) / 2;
    drawButton(env, { id: id + '-ghost', x: dx + 16, y: by, w: bw, h: 44, label: o.ghostLabel, variant: 'ghost', fontSize: 13, onTap: o.onGhost || (() => {}) });
    drawButton(env, { id: id + '-ok', x: dx + 16 + bw + gap, y: by, w: bw, h: 44, label: o.primaryLabel, variant: 'primary', fontSize: 13.5, onTap: o.onPrimary });
  } else {
    drawButton(env, { id: id + '-ok', x: dx + 22, y: by, w: dw - 44, h: 44, label: o.primaryLabel, variant: 'primary', fontSize: 13.5, onTap: o.onPrimary });
  }
}

/* ========================================================================== *
 * Toast：底部居中胶囊提示（页面控制时长与淡入淡出）
 * ========================================================================== */

export type ToastOpts = {
  text: string;
  kind?: 'info' | 'success' | 'error';
  alpha: number;
};

export function drawToast(env: UiEnv, o: ToastOpts): void {
  if (o.alpha <= 0.01) return;
  const c = env.ctx;
  const P = env.P;
  const W = env.w;
  const H = env.h;
  env.setFont(12.8, 600, 'body');
  const kindIcon = o.kind === 'success' ? 'check' : o.kind === 'error' ? 'close' : null;
  const icW = kindIcon ? 22 : 0;
  const maxTextW = W - 40 - 44 - icW;
  const shown = ellipsisEnv(env, o.text, maxTextW);
  const tw = env.measure(shown);
  const w = 22 + icW + tw + 22;
  const h = 42;
  const x = (W - w) / 2;
  const y = H - env.safeBottom - 104;
  c.save();
  c.globalAlpha = clampN(o.alpha, 0, 1);
  c.save();
  shadowOn(c, env.k, rgba(P.text, 0.28), 18, 6);
  fillRRon(c, x, y, w, h, h / 2, P.toastBg);
  c.restore();
  fillRRon(c, x, y, w, h, h / 2, P.toastBg);
  c.save();
  rrPathOn(c, x, y, w, h, h / 2);
  c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.55, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.restore();
  strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, h / 2 - 0.9, 'rgba(255,255,255,0.26)', 1.4);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  let tx = x + 20;
  if (kindIcon) {
    const col = o.kind === 'success' ? tone(P.success, 0.16, 1) : tone(P.danger, 0.18, 1);
    c.beginPath();
    c.arc(tx + 8, y + h / 2, 9.5, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
    drawIconOn(c, kindIcon, tx + 8, y + h / 2, 10, '#FFFFFF');
    tx += icW;
  }
  env.setFont(12.8, 600, 'body');
  c.fillStyle = P.toastText;
  c.fillText(shown, tx, y + h / 2 + 0.3);
  c.restore();
}
