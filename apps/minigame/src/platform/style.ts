/**
 * S3 · Canvas UI 组件库 —— 主题驱动的调色板与绘制原语
 *
 * 所有组件颜色 / 圆角 / 描边 / 阴影都由 ThemeRuntime 的 tokens 派生（tone/mixHex 与 CSS color-mix 同语义），
 * 不写死任何主题外色值：两套主题（软萌手绘 / 复古奇幻）切换时整套组件同时换肤。
 */
import type { ThemeRuntime } from '../theme/index.ts';

/* ========================================================================== *
 * 颜色工具（与 main.ts 的奶油风调色板同语义；输出 #RRGGBB 以便继续参与派生）
 * ========================================================================== */

export function clampN(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = String(hex || '').trim();
  if (h.charAt(0) === '#') h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (isNaN(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** #RRGGBB → HSL（h 0~360、s/l 0~1） */
export function rgbToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0.0001) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return { h, s, l };
}

/** HSL → #RRGGBB */
export function hslToHex(h: number, s: number, l: number): string {
  const sn = clampN(s, 0, 1);
  const ln = clampN(l, 0, 1);
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const m = ln - c / 2;
  const to = (v: number) => Math.round(clampN(v + m, 0, 1) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** 在 HSL 空间微调主题色：dl 为亮度增量（-1~1）、ds 为饱和度倍率；结果仍为 #RRGGBB */
export function tone(hex: string, dl: number, ds = 1): string {
  const c = rgbToHsl(hex);
  return hslToHex(c.h, clampN(c.s * ds, 0, 1), clampN(c.l + dl, 0, 1));
}

/** 与 mix() 同语义（color 占 pct%），输出 #RRGGBB：可继续参与 tone()/rgba()/mixHex() 计算 */
export function mixHex(color: string, pct: number, base: string): string {
  const a = hexToRgb(color);
  const b = hexToRgb(base);
  const t = pct / 100;
  const h = (v: number) => Math.round(clampN(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(a.r * t + b.r * (1 - t))}${h(a.g * t + b.g * (1 - t))}${h(a.b * t + b.b * (1 - t))}`;
}

/** 颜色 → rgba(...)（接受 #RRGGBB） */
export function rgba(color: string, a: number): string {
  const { r, g, b } = hexToRgb(color);
  return `rgba(${r},${g},${b},${clampN(a, 0, 1)})`;
}

/* ========================================================================== *
 * 调色板：全部由 ThemeRuntime tokens 派生
 * ========================================================================== */

export type UiPalette = {
  isCute: boolean;
  themeId: string;
  primary: string;
  onPrimary: string;
  primaryTop: string;
  primaryLip: string;
  primaryDeep: string;
  primaryLight: string;
  primaryTintTop: string;
  primaryTintBot: string;
  softTop: string;
  softBot: string;
  softLip: string;
  tintTop: string;
  tintBot: string;
  ink: string;
  inkSoft: string;
  tagBgTop: string;
  tagBgBot: string;
  tagInk: string;
  accent: string;
  accentTop: string;
  accentBot: string;
  accentLip: string;
  accentInk: string;
  success: string;
  danger: string;
  dangerTop: string;
  dangerBot: string;
  dangerLip: string;
  surface: string;
  surfaceAlt: string;
  creamBot: string;
  creamBorder: string;
  pillBottom: string;
  inputTop: string;
  inputBot: string;
  metaBot: string;
  metaBorder: string;
  text: string;
  muted: string;
  soft: string;
  disabledBg: string;
  disabledText: string;
  ghostBorder: string;
  scrim: string;
  toastBg: string;
  toastText: string;
  /** 背景：渐变 stops + 柔光色斑 + 强度系数（非软萌主题减弱） */
  bg: { at: number; color: string }[];
  blobA: string;
  blobB: string;
  blobC: string;
  blobD: string;
  blobK: number;
  /** 圆角（来自 tokens.radius） */
  rSm: number;
  rMd: number;
  rLg: number;
  rCard: number;
  rChip: number;
};

export function buildUiPalette(t: ThemeRuntime): UiPalette {
  const firstStop = t.bgStops.length ? t.bgStops[0].color : '#FFF7EC';
  const lastStop = t.bgStops.length ? t.bgStops[t.bgStops.length - 1].color : '#FFE9D6';
  const cute = t.styleTag === 'soft-cute';
  const bg: { at: number; color: string }[] = cute
    ? [
        { at: 0, color: mixHex(t.surface, 85, firstStop) },
        { at: 0.42, color: mixHex(t.surfaceAlt, 92, '#FFFFFF') },
        { at: 0.74, color: mixHex(t.surfaceAlt, 62, lastStop) },
        { at: 1, color: tone(lastStop, -0.04, 1.02) },
      ]
    : t.bgStops.map((st) => ({ at: st.at, color: st.color }));
  const rSm = Math.round(t.radius.sm);
  const rMd = Math.round(t.radius.md);
  const rLg = Math.round(t.radius.lg);
  return {
    isCute: cute,
    themeId: t.themeId,
    primary: t.primary,
    onPrimary: t.onPrimary,
    primaryTop: mixHex(t.primary, 65, '#FFFFFF'),
    primaryLip: tone(t.primary, -0.175, 0.62),
    primaryDeep: tone(t.primary, -0.085, 0.82),
    primaryLight: mixHex(t.primary, 55, '#FFFFFF'),
    primaryTintTop: mixHex(t.primary, 37, '#FFFFFF'),
    primaryTintBot: mixHex(t.primary, 82, '#FFFFFF'),
    softTop: mixHex(t.primary, 25, '#FFFFFF'),
    softBot: mixHex(t.primary, 49, '#FFFFFF'),
    softLip: tone(t.primary, 0.004, 0.73),
    tintTop: mixHex(t.primary, 13, '#FFFFFF'),
    tintBot: mixHex(t.primary, 42, '#FFFFFF'),
    ink: tone(t.primary, -0.42, 0.3),
    inkSoft: tone(t.primary, -0.275, 0.29),
    tagBgTop: mixHex(t.primary, 13, '#FFFFFF'),
    tagBgBot: mixHex(t.primary, 27, '#FFFFFF'),
    tagInk: tone(t.primary, -0.243, 0.4),
    accent: t.accent,
    accentTop: tone(t.accent, 0.155, 1),
    accentBot: tone(t.accent, 0.07, 1),
    accentLip: tone(t.accent, -0.095, 0.73),
    accentInk: tone(t.accent, -0.345, 0.56),
    success: t.success,
    danger: t.danger,
    dangerTop: mixHex(t.danger, 55, '#FFFFFF'),
    dangerBot: t.danger,
    dangerLip: tone(t.danger, -0.16, 0.66),
    surface: t.surface,
    surfaceAlt: t.surfaceAlt,
    creamBot: mixHex(t.surface, 35, t.surfaceAlt),
    creamBorder: mixHex(t.primary, 12, t.surfaceAlt),
    pillBottom: mixHex(t.surfaceAlt, 90, '#FFFFFF'),
    inputTop: mixHex(t.surfaceAlt, 80, t.surface),
    inputBot: mixHex(t.surfaceAlt, 30, t.surface),
    metaBot: mixHex(t.surfaceAlt, 55, t.surface),
    metaBorder: mixHex(t.primary, 10, mixHex(t.surfaceAlt, 60, '#FFFFFF')),
    text: t.text,
    muted: t.textMuted,
    soft: mixHex(t.textMuted, 82, t.surface),
    disabledBg: mixHex(t.textMuted, 16, t.surface),
    disabledText: t.textMuted,
    ghostBorder: mixHex(t.textMuted, 26, t.surface),
    scrim: rgba(t.text, 0.45),
    toastBg: rgba(tone(t.text, -0.05, 1), 0.92),
    toastText: '#FFFDF9',
    bg,
    blobA: mixHex(t.primary, 28, '#FFFFFF'),
    blobB: mixHex(t.accent, 30, '#FFFFFF'),
    blobC: mixHex(t.primary, 22, '#FFF0DC'),
    blobD: mixHex(t.accent, 26, '#FFFFFF'),
    blobK: cute ? 1 : 0.45,
    rSm,
    rMd,
    rLg,
    rCard: rLg + 6,
    rChip: Math.min(18, rMd),
  };
}

const paletteCache: Record<string, UiPalette> = {};

/** 取某主题的 UI 调色板（按 themeId 缓存） */
export function getUiPalette(t: ThemeRuntime): UiPalette {
  const key = t.themeId;
  if (!paletteCache[key]) paletteCache[key] = buildUiPalette(t);
  return paletteCache[key];
}

/* ========================================================================== *
 * 绘制原语（全部接受 ctx 参数，便于组件库独立测试/复用；k = 阴影物理缩放系数）
 * ========================================================================== */

export function rrPathOn(c: any, x: number, y: number, w: number, h: number, rt: number, rb?: number): void {
  const r = Math.max(0, Math.min(rt, w / 2, h / 2));
  const r2 = Math.max(0, Math.min(rb === undefined ? rt : rb, w / 2, h / 2));
  const right = x + w;
  const bottom = y + h;
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(right - r, y);
  c.arc(right - r, y + r, r, -Math.PI / 2, 0);
  c.lineTo(right, bottom - r2);
  c.arc(right - r2, bottom - r2, r2, 0, Math.PI / 2);
  c.lineTo(x + r2, bottom);
  c.arc(x + r2, bottom - r2, r2, Math.PI / 2, Math.PI);
  c.lineTo(x, y + r);
  c.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  c.closePath();
}

export function fillRRon(c: any, x: number, y: number, w: number, h: number, r: number, fill: any, rb?: number): void {
  rrPathOn(c, x, y, w, h, r, rb);
  c.fillStyle = fill;
  c.fill();
}

export function strokeRRon(c: any, x: number, y: number, w: number, h: number, r: number, stroke: any, lw: number, rb?: number): void {
  rrPathOn(c, x, y, w, h, r, rb);
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.stroke();
}

export function shadowOn(c: any, k: number, color: string, blur: number, dy: number, dx = 0): void {
  c.shadowColor = color;
  c.shadowBlur = blur * k;
  c.shadowOffsetY = dy * k;
  c.shadowOffsetX = dx * k;
}

export function clearShadowOn(c: any): void {
  c.shadowColor = 'rgba(0,0,0,0)';
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.shadowOffsetX = 0;
}

export function gradCircleOn(c: any, cx: number, cy: number, r: number, top: string, bottom: string): void {
  const g = c.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
}

/** 玻璃高光（圆角矩形）：顶部白→透明柔光带 + 左上网层柔镜面点，裁剪在形状内 */
export function glossRectOn(c: any, x: number, y: number, w: number, h: number, r: number, alpha255: number, inset: number, ratio: number, spec: boolean, specAlpha = 130): void {
  c.save();
  rrPathOn(c, x, y, w, h, r);
  c.clip();
  const iy = inset * 0.75;
  const bh = h * ratio;
  if (bh > 2 * iy) {
    const g = c.createLinearGradient(0, y + iy, 0, y + iy + bh);
    const a = alpha255 / 255;
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.5, `rgba(255,255,255,${a * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x, y + iy, w, bh);
  }
  if (spec) {
    const ex = x + w * 0.23;
    const ey = y + h * 0.2;
    c.fillStyle = `rgba(255,255,255,${(specAlpha / 255) * 0.22})`;
    c.beginPath();
    c.ellipse(ex + 0.4, ey + 0.3, w * 0.105, h * 0.075, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = `rgba(255,255,255,${(specAlpha / 255) * 0.56})`;
    c.beginPath();
    c.ellipse(ex, ey, w * 0.08, h * 0.05, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export type GlossyStyle = {
  top: string;
  bottom: string;
  lip?: string;
  lipH?: number;
  border?: string;
  borderW?: number;
  shadow?: string;
  shadowBlur?: number;
  shadowDy?: number;
  glossAlpha?: number;
  glossInset?: number;
  glossRatio?: number;
  spec?: boolean;
};

/** 亮面立体胶囊/按钮：柔影 + 贴地硬影 + 果冻下唇 + 纵向渐变主体 + 玻璃高光 + 糖霜白描边 */
export function glossyPillOn(c: any, k: number, x: number, y: number, w: number, h: number, r: number, o: GlossyStyle): void {
  const lipH = o.lipH || 0;
  const lip = o.lip || o.bottom;
  // 1) 柔影（含下唇的整体投影）
  c.save();
  shadowOn(c, k, o.shadow || 'rgba(216,112,134,0.37)', o.shadowBlur ?? 14, o.shadowDy ?? 6);
  fillRRon(c, x, y + lipH, w, h, r, lip);
  c.restore();
  // 2) 贴地硬影（压住轮廓）
  c.save();
  shadowOn(c, k, 'rgba(120,78,68,0.20)', 2.2, 0.8);
  fillRRon(c, x, y + lipH + 1.2, w, h, r, lip);
  c.restore();
  // 3) 下唇（果冻底）
  if (lipH > 0) {
    const lg = c.createLinearGradient(0, y + lipH, 0, y + h + lipH);
    lg.addColorStop(0, lip);
    lg.addColorStop(1, mixHex(lip, 85, '#000000'));
    fillRRon(c, x, y + lipH, w, h, r, lg);
  }
  // 4) 主体纵向渐变
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.top);
  g.addColorStop(1, o.bottom);
  fillRRon(c, x, y, w, h, r, g);
  // 5) 玻璃高光
  glossRectOn(c, x, y, w, h, r, o.glossAlpha ?? 82, o.glossInset ?? 4, o.glossRatio ?? 0.42, o.spec !== false);
  // 6) 糖霜白描边（内缩半线宽）
  const bw = o.borderW ?? 2;
  if (bw > 0) {
    strokeRRon(c, x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0.5, r - bw / 2), o.border || 'rgba(255,255,255,0.95)', bw);
  }
}

export type CreamStyle = {
  top?: string;
  bottom?: string;
  border?: string;
  borderW?: number;
  outerWhite?: number;
  shadowBlur?: number;
  shadowDy?: number;
  glossAlpha?: number;
};

/** 奶油立体胶囊：白贴纸外圈 + 柔影/贴地影 + 白→奶油渐变 + 顶部柔光 + 发丝描边 */
export function creamPillOn(c: any, k: number, x: number, y: number, w: number, h: number, r: number, o: CreamStyle): void {
  const ow = o.outerWhite || 0;
  const bottom = o.bottom || mixHex('#FFF1E3', 90, '#FFFFFF');
  if (ow > 0) {
    const og = c.createLinearGradient(0, y - ow, 0, y + h + ow);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(1, '#FFFBF5');
    fillRRon(c, x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, og);
  }
  c.save();
  shadowOn(c, k, 'rgba(158,106,86,0.19)', o.shadowBlur ?? 10, o.shadowDy ?? 4);
  fillRRon(c, x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, bottom);
  c.restore();
  c.save();
  shadowOn(c, k, 'rgba(150,110,86,0.18)', 2, 1.2);
  fillRRon(c, x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, bottom);
  c.restore();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.top || '#FFFFFF');
  g.addColorStop(1, bottom);
  fillRRon(c, x, y, w, h, r, g);
  glossRectOn(c, x, y, w, h, r, o.glossAlpha ?? 95, 3.5, 0.4, false);
  const bw = o.borderW ?? 1.6;
  if (bw > 0) {
    strokeRRon(c, x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0.5, r - bw / 2), o.border || 'rgba(220,200,180,0.9)', bw);
  }
}

/** object-fit: cover：按中心裁切把图片画进目标框 */
export function drawCoverOn(c: any, img: any, x: number, y: number, w: number, h: number): void {
  if (!img) return;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
