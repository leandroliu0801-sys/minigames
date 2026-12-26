/**
 * S11 · island 渲染器共用的调色板与绘制小工具（奶油草莓茶会 / 铜版画羊皮纸）
 */
import { drawIconOn } from '../../platform/icons.ts';
import { drawCoverOn, fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from '../../platform/style.ts';
import type { IslandTheme } from './theme.ts';

export const DESIGN_W = 390;
export const DESIGN_H = 844;
export const FONT_SANS = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';
export const FONT_SERIF = '"Songti SC", "STSong", "Noto Serif SC", "SimSun", serif';

export type Pal = {
  classic: boolean;
  /** 页面背景三段渐变 */
  bg1: string;
  bg2: string;
  bg3: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  primary: string;
  primaryD: string;
  onPrimary: string;
  priTop: string;
  priBot: string;
  priLip: string;
  priLine: string;
  accent: string;
  accentD: string;
  success: string;
  successD: string;
  danger: string;
  dangerD: string;
  line: string;
  cardLine: string;
  lip: string;
  dash: string;
  barBg: string;
  barLine: string;
  tabOnTop: string;
  tabOnBot: string;
  tabOnText: string;
  tabOnLip: string;
  tabText: string;
  pickedBg: string;
  /** 常规卡片底（半透明，透出页签主题底图） */
  cardBg: string;
  /** 虚线提示/占位卡底（半透明，透出页签主题底图） */
  softBg: string;
  pickedLine: string;
  coinSoft: string;
  coinInk: string;
  hintBg: string;
  sea1: string;
  sea2: string;
  sea3: string;
  cellBg: string;
  shadow: string;
  cProd: string;
  cSmall: string;
  cLarge: string;
};

export function palOf(th: IslandTheme): Pal {
  const classic = th.isClassic;
  const surface = th.c('cream', classic ? '#F4EBD5' : '#FFFCF4');
  const surface2 = th.c('cream-2', classic ? '#EFE2C4' : '#FFF3E8');
  const text = th.c('ink', classic ? '#2C1E12' : '#6E5240');
  const muted = th.c('muted', classic ? '#8A7458' : '#A88D74');
  const primary = th.c('pink', classic ? '#9B3024' : '#F8A6BC');
  const primaryD = th.c('pink-deep', classic ? '#7E2319' : '#E0577A');
  const accent = th.c('accent', classic ? '#C69738' : '#F9D070');
  const accentD = th.c('accent-deep', classic ? '#8A4D1F' : '#B97A1C');
  const line = th.c('line', classic ? '#B59B6F' : '#E3CBA8');
  const lip = mixHex(line, 30, text);
  return {
    classic,
    bg1: classic ? '#F6EAD0' : '#FFF7EC',
    bg2: classic ? '#F0E1C0' : '#FFE6EE',
    bg3: classic ? '#E7D4AD' : '#FFE9D6',
    surface,
    surface2,
    text,
    muted,
    primary,
    primaryD,
    onPrimary: classic ? '#FFF2D8' : '#FFFFFF',
    priTop: classic ? '#BB4936' : '#FFA3B4',
    priBot: classic ? '#A13324' : '#FF7F97',
    priLip: classic ? '#78251A' : '#DE6382',
    priLine: classic ? '#E0B97E' : '#FFFFFF',
    accent,
    accentD,
    success: th.c('green', classic ? '#4D7639' : '#7BC47F'),
    successD: mixHex(th.c('green', classic ? '#4D7639' : '#7BC47F'), 55, '#000000'),
    danger: th.c('danger', classic ? '#9B2820' : '#F09088'),
    dangerD: mixHex(th.c('danger', classic ? '#9B2820' : '#F09088'), 55, '#000000'),
    line,
    cardLine: th.c('line-2', line),
    lip,
    dash: mixHex(line, 28, muted),
    barBg: rgba(surface, 0.94),
    barLine: classic ? '#CDB27F' : '#FFE3D4',
    tabOnTop: classic ? '#2B4F51' : '#FFB7C5',
    tabOnBot: classic ? '#1D383A' : '#FF8FA3',
    tabOnText: classic ? '#F7ECD2' : '#FFFFFF',
    tabOnLip: classic ? '#122426' : '#E46D86',
    tabText: classic ? '#7D674B' : '#9A8474',
    pickedBg: classic ? rgba('#F7E8C8', 0.9) : rgba('#FFEFF3', 0.9),
    cardBg: rgba(surface, classic ? 0.8 : 0.84),
    softBg: rgba(surface2, classic ? 0.64 : 0.7),
    pickedLine: primary,
    coinSoft: mixHex(accent, 24, surface),
    coinInk: mixHex(accentD, 55, '#3A2408'),
    hintBg: mixHex(accent, 10, surface2),
    sea1: classic ? '#DFE6DC' : '#E6F5FF',
    sea2: classic ? '#F1E6C9' : '#FFF3E4',
    sea3: classic ? '#E9D7B0' : '#FFE4EC',
    cellBg: rgba(surface, classic ? 0.8 : 0.84),
    shadow: classic ? 'rgba(60,40,20,0.20)' : 'rgba(155,110,80,0.16)',
    cProd: th.c('green', classic ? '#4D7639' : '#7BC47F'),
    cSmall: primary,
    cLarge: classic ? '#C9983A' : th.c('coral', '#F6B26B'),
  };
}

export function fontFam(p: Pal): string {
  return p.classic ? FONT_SERIF : FONT_SANS;
}

export function body(c: any, size: number, weight: number, pal?: Pal): void {
  c.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${pal ? fontFam(pal) : FONT_SANS}`;
}

export function hardRR(c: any, x: number, y: number, w: number, h: number, r: number, dy: number, color: string): void {
  fillRRon(c, x, y + dy, w, h, r, color);
}

export function circle(c: any, cx: number, cy: number, r: number, fill?: string, stroke?: string, lw?: number): void {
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

export function clipRR(c: any, x: number, y: number, w: number, h: number, r: number, fn: () => void): void {
  c.save();
  rrPathOn(c, x, y, w, h, r);
  c.clip();
  try {
    fn();
  } finally {
    c.restore();
  }
}

export function clipCircle(c: any, cx: number, cy: number, r: number, fn: () => void): void {
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.clip();
  try {
    fn();
  } finally {
    c.restore();
  }
}

/** measureText 结果缓存（按字体 + 文本），滚动重绘时同一批文案不重复测量 */
const textWidthCache = new Map<string, number>();
function measureW(c: any, s: string): number {
  const f = c && c.font ? String(c.font) : '';
  const key = f + '\u0001' + s;
  const hit = textWidthCache.get(key);
  if (hit !== undefined) return hit;
  const w = c.measureText(s).width;
  if (textWidthCache.size > 6000) textWidthCache.clear();
  textWidthCache.set(key, w);
  return w;
}

export function ellipsize(c: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  const s = String(text == null ? '' : text);
  if (measureW(c, s) <= maxW) return s;
  const chars = Array.from(s);
  while (chars.length > 1 && measureW(c, `${chars.join('')}…`) > maxW) chars.pop();
  return `${chars.join('')}…`;
}

/** 按词（拉丁）或按字（中文）折行 */
export function wrapText(c: any, text: string, maxW: number): string[] {
  const out: string[] = [];
  const paras = String(text == null ? '' : text).split('\n');
  for (const para of paras) {
    if (!para) {
      out.push('');
      continue;
    }
    let line = '';
    for (const ch of Array.from(para)) {
      if (line && measureW(c, line + ch) > maxW) {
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

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

export function drawContain(c: any, img: any, x: number, y: number, w: number, h: number): boolean {
  if (!img) return false;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const sc = Math.min(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

/** 圆角图片（cover 裁切）；无图时回退底色与首字 */
export function drawPic(c: any, img: any, x: number, y: number, w: number, h: number, r: number, fallbackBg?: string): void {
  c.save();
  rrPathOn(c, x, y, w, h, r);
  c.clip();
  if (fallbackBg) {
    c.fillStyle = fallbackBg;
    c.fillRect(x, y, w, h);
  }
  if (img) drawCoverOn(c, img, x, y, w, h);
  c.restore();
}

export function drawAvatar(c: any, pal: Pal, images: Record<string, any>, path: string, cx: number, cy: number, r: number, name: string, fallbackBg: string, fallbackFg: string): void {
  const img = path ? images[path] : null;
  circle(c, cx, cy, r, fallbackBg);
  clipCircle(c, cx, cy, r, () => {
    if (!img || !drawContain(c, img, cx - r, cy - r, r * 2, r * 2)) {
      body(c, Math.max(10, r * 0.86), 800, pal);
      c.fillStyle = fallbackFg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(Array.from(name || '?')[0] || '?', cx, cy + 0.5);
    }
  });
  circle(c, cx, cy, r, undefined, pal.classic ? '#7A5528' : '#FFFFFF', Math.max(1.2, r * 0.1));
}

/* ========================================================================== *
 * 小图标（金币 / 星 / 皇冠 / 帮工 / 信息 / 书本 / 记录）
 * ========================================================================== */

export function drawCoin(c: any, cx: number, cy: number, r: number): void {
  circle(c, cx, cy, r, '#F8CE5B', '#D89A2B', Math.max(1, r * 0.22));
  circle(c, cx, cy, r * 0.64, undefined, '#EDB645', Math.max(0.8, r * 0.14));
}

export function drawStar(c: any, cx: number, cy: number, r: number, color: string): void {
  c.save();
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.46;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.restore();
}

export function drawCrown(c: any, cx: number, cy: number, s: number, color: string): void {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx - s * 0.5, cy + s * 0.34);
  c.lineTo(cx - s * 0.58, cy - s * 0.3);
  c.lineTo(cx - s * 0.22, cy - s * 0.02);
  c.lineTo(cx, cy - s * 0.46);
  c.lineTo(cx + s * 0.22, cy - s * 0.02);
  c.lineTo(cx + s * 0.58, cy - s * 0.3);
  c.lineTo(cx + s * 0.5, cy + s * 0.34);
  c.closePath();
  c.fill();
  c.fillRect(cx - s * 0.5, cy + s * 0.4, s, s * 0.17);
  c.restore();
}

export function drawWorker(c: any, cx: number, cy: number, s: number, color: string): void {
  circle(c, cx, cy - s * 0.22, s * 0.24, color);
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx - s * 0.38, cy + s * 0.42);
  c.quadraticCurveTo(cx, cy - s * 0.08, cx + s * 0.38, cy + s * 0.42);
  c.closePath();
  c.fill();
  c.restore();
}

export function drawInfo(c: any, cx: number, cy: number, s: number, color: string): void {
  circle(c, cx, cy, s * 0.46, undefined, color, Math.max(1.2, s * 0.1));
  c.fillStyle = color;
  c.beginPath();
  c.arc(cx, cy - s * 0.2, s * 0.07, 0, Math.PI * 2);
  c.fill();
  fillRRon(c, cx - s * 0.055, cy - s * 0.08, s * 0.11, s * 0.3, s * 0.055, color);
}

export function drawBook(c: any, cx: number, cy: number, s: number, color: string): void {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.3, s * 0.1);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(cx - s * 0.42, cy - s * 0.34);
  c.lineTo(cx - s * 0.42, cy + s * 0.36);
  c.quadraticCurveTo(cx - s * 0.22, cy + s * 0.26, cx, cy + s * 0.4);
  c.quadraticCurveTo(cx + s * 0.22, cy + s * 0.26, cx + s * 0.42, cy + s * 0.36);
  c.lineTo(cx + s * 0.42, cy - s * 0.34);
  c.quadraticCurveTo(cx + s * 0.22, cy - s * 0.44, cx, cy - s * 0.3);
  c.quadraticCurveTo(cx - s * 0.22, cy - s * 0.44, cx - s * 0.42, cy - s * 0.34);
  c.stroke();
  c.beginPath();
  c.moveTo(cx, cy - s * 0.3);
  c.lineTo(cx, cy + s * 0.4);
  c.stroke();
  c.restore();
}

export function drawLogIcon(c: any, cx: number, cy: number, s: number, color: string): void {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.3, s * 0.1);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  rrPathOn(c, cx - s * 0.32, cy - s * 0.42, s * 0.64, s * 0.84, s * 0.14);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(cx - s * 0.18, cy - s * 0.2 + i * s * 0.2);
    c.lineTo(cx + (i === 2 ? 0 : s * 0.18), cy - s * 0.2 + i * s * 0.2);
    c.stroke();
  }
  c.restore();
}

/* ========================================================================== *
 * 容器 / 按钮
 * ========================================================================== */

export function drawBg(c: any, pal: Pal, vx: number, vy: number, vw: number, vh: number): void {
  const g = c.createLinearGradient(vx, vy, vx + vw * 0.3, vy + vh);
  g.addColorStop(0, pal.bg1);
  g.addColorStop(0.55, pal.bg2);
  g.addColorStop(1, pal.bg3);
  c.fillStyle = g;
  c.fillRect(vx, vy, vw, vh);
  // 底纹点：合并到同一条路径里一次 fill（逐点 beginPath+fill 在滚动重绘时开销很大）
  c.save();
  c.fillStyle = pal.classic ? 'rgba(120,86,40,0.10)' : 'rgba(255,150,170,0.18)';
  const step = pal.classic ? 14 : 20;
  const dotR = pal.classic ? 0.9 : 1.5;
  c.beginPath();
  for (let yy = vy; yy < vy + vh; yy += step) {
    const rowOdd = (Math.round((yy - vy) / step) % 2) * (step / 2);
    for (let xx = vx; xx < vx + vw; xx += step) {
      const dx = xx + rowOdd;
      c.moveTo(dx + dotR, yy);
      c.arc(dx, yy, dotR, 0, Math.PI * 2);
    }
  }
  c.fill();
  c.restore();
  if (pal.classic) {
    c.save();
    c.strokeStyle = '#1D383A';
    c.lineWidth = 2;
    rrPathOn(c, vx + 4, vy + 4, vw - 8, vh - 8, 16);
    c.stroke();
    c.strokeStyle = 'rgba(176,106,51,0.6)';
    c.lineWidth = 1;
    rrPathOn(c, vx + 7.5, vy + 7.5, vw - 15, vh - 15, 12);
    c.stroke();
    c.restore();
  }
}

export function drawScrim(c: any, pal: Pal, vx: number, vy: number, vw: number, vh: number): void {
  c.fillStyle = pal.classic ? 'rgba(20,12,4,0.5)' : 'rgba(91,70,54,0.42)';
  c.fillRect(vx, vy, vw, vh);
}

/** 卡片：底部硬阴影 + 圆角面 + 描边 */
export function drawCard(c: any, pal: Pal, x: number, y: number, w: number, h: number, r = 14, opts?: { fill?: string; line?: string; lip?: number; selected?: boolean; soft?: boolean }): void {
  const fill = opts?.fill || pal.surface;
  const line = opts?.line || (opts?.selected ? pal.primary : pal.cardLine);
  const lip = opts?.lip === undefined ? 2 : opts.lip;
  if (opts?.selected) {
    c.save();
    c.shadowColor = rgba(pal.primary, 0.35);
    c.shadowBlur = 10;
    c.shadowOffsetY = 2;
    fillRRon(c, x, y, w, h, r, fill);
    c.restore();
  } else {
    fillRRon(c, x, y, w, h, r, fill);
  }
  if (lip > 0 && !opts?.soft) fillRRon(c, x, y + lip, w, h, r, mixHex(pal.lip, 55, pal.surface));
  fillRRon(c, x, y, w, h, r, fill);
  if (opts?.soft) {
    c.save();
    c.setLineDash([4, 3]);
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(0, r - 0.75), line, opts?.selected ? 2 : 1.3);
    c.restore();
  } else {
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(0, r - 0.75), line, opts?.selected ? 2 : 1.3);
  }
}

export function drawBtn(c: any, pal: Pal, x: number, y: number, w: number, h: number, label: string, variant: 'primary' | 'ghost' | 'soft', enabled: boolean, size = 12.5): void {
  const r = h / 2;
  body(c, size, 700, pal);
  const txt = ellipsize(c, label, w - 14);
  if (variant === 'primary') {
    if (enabled) {
      fillRRon(c, x, y + 2.6, w, h, r, pal.priLip);
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, pal.priTop);
      g.addColorStop(1, pal.priBot);
      fillRRon(c, x, y, w, h, r, g);
      strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, r - 0.9, rgba(pal.priLine, 0.85), 1.4);
      c.fillStyle = pal.onPrimary;
    } else {
      fillRRon(c, x, y, w, h, r, mixHex(pal.muted, 16, pal.surface));
      strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(pal.muted, 26, pal.surface), 1.2);
      c.fillStyle = pal.muted;
    }
  } else if (enabled) {
    const soft = variant === 'soft';
    fillRRon(c, x, y + 1.8, w, h, r, mixHex(pal.accent, soft ? 40 : 26, pal.surface));
    fillRRon(c, x, y, w, h, r, soft ? mixHex(pal.accent, 16, pal.surface2) : pal.classic ? '#F8EAD0' : '#FFF9EE');
    strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8, mixHex(pal.accent, 36, pal.surface), 1.5);
    c.fillStyle = soft ? pal.accentD : pal.text;
  } else {
    fillRRon(c, x, y, w, h, r, rgba(pal.surface2, 0.7));
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(pal.muted, 18, pal.surface), 1.2);
    c.fillStyle = pal.muted;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(txt, x + w / 2, y + h / 2 + 0.4);
}

/** 底部主按钮（胶囊渐变） */
export function drawMainBtn(c: any, pal: Pal, x: number, y: number, w: number, h: number, label: string, enabled: boolean, size = 15): void {
  const r = h / 2;
  body(c, size, 700, pal);
  const txt = ellipsize(c, label, w - 26);
  if (enabled) {
    fillRRon(c, x, y + 3, w, h, r, pal.priLip);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, pal.priTop);
    g.addColorStop(1, pal.priBot);
    fillRRon(c, x, y, w, h, r, g);
    strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, r - 0.9, rgba(pal.priLine, 0.9), 1.5);
    c.fillStyle = pal.onPrimary;
  } else {
    fillRRon(c, x, y, w, h, r, mixHex(pal.muted, 15, pal.surface));
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(pal.muted, 26, pal.surface), 1.2);
    c.fillStyle = pal.muted;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(txt, x + w / 2, y + h / 2 + 0.5);
}

export function drawSegRow(c: any, pal: Pal, x: number, y: number, w: number, h: number, labels: string[], selectedIdx: number, enabled: boolean): Array<{ x: number; w: number }> {
  const gap = 6;
  const n = Math.max(1, labels.length);
  const cw = (w - gap * (n - 1)) / n;
  const out: Array<{ x: number; w: number }> = [];
  for (let i = 0; i < n; i++) {
    const x0 = x + i * (cw + gap);
    out.push({ x: x0, w: cw });
    const on = i === selectedIdx;
    if (on) {
      if (enabled) hardRR(c, x0, y, cw, h, 11, 2, pal.classic ? '#122426' : pal.priLip);
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, pal.classic ? '#2B4F51' : pal.primary);
      g.addColorStop(1, pal.classic ? '#1D383A' : pal.priBot);
      fillRRon(c, x0, y, cw, h, 11, g);
      strokeRRon(c, x0 + 0.75, y + 0.75, cw - 1.5, h - 1.5, 10.25, pal.classic ? '#B8924E' : 'rgba(255,255,255,0.55)', 1.4);
      c.fillStyle = pal.classic ? '#F7ECD2' : '#FFFFFF';
    } else {
      fillRRon(c, x0, y, cw, h, 11, rgba(pal.surface2, 0.96));
      strokeRRon(c, x0 + 0.75, y + 0.75, cw - 1.5, h - 1.5, 10.25, mixHex(pal.muted, 22, pal.surface2), 1.3);
      c.fillStyle = enabled ? pal.text : pal.muted;
    }
    body(c, 11, 700, pal);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ellipsize(c, labels[i], cw - 6), x0 + cw / 2, y + h / 2 + 0.4);
  }
  return out;
}

export function drawTagChip(c: any, pal: Pal, x: number, yc: number, text: string, primary: boolean, size = 8.6, soft?: string, fg?: string): number {
  body(c, size, 700, pal);
  const tw = Math.min(84, c.measureText(text).width);
  const w0 = tw + 10;
  fillRRon(c, x, yc - 8, w0, 16, 8, soft || (primary ? pal.primary : pal.surface2));
  c.fillStyle = fg || (primary ? pal.onPrimary : pal.muted);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ellipsize(c, text, 82), x + w0 / 2, yc + 0.3);
  return w0;
}

export function drawPill(c: any, pal: Pal, x: number, yc: number, text: string, primary: boolean, size = 9): number {
  body(c, size, 700, pal);
  const tw = Math.min(150, c.measureText(text).width);
  const w0 = tw + 14;
  fillRRon(c, x, yc - 10, w0, 20, 10, primary ? pal.pickedBg : pal.surface2);
  strokeRRon(c, x + 0.5, yc - 9.5, w0 - 1, 19, 9.5, primary ? pal.primary : pal.line, 1);
  c.fillStyle = primary ? pal.primaryD : pal.muted;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ellipsize(c, text, 146), x + w0 / 2, yc + 0.3);
  return w0;
}

export { drawIconOn, fillRRon, strokeRRon, rrPathOn, mixHex, rgba, drawCoverOn };
