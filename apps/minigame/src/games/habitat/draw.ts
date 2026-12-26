/**
 * S10 · habitat 渲染器共用的绘制小工具（hex 蜂窝 / 地形贴图 / 卡面图案）
 */
import { drawIconOn } from '../../platform/icons.ts';
import { fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from '../../platform/style.ts';
import type { ThemeRuntime } from '../../theme/index.ts';
import type { HabitatTheme } from './theme.ts';

export const DESIGN_W = 390;
export const DESIGN_H = 844;
export const FONT = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';
/** 经典主题（自然和弦）的中文衬线/楷体：与 specs/habitat-ui 的 --font-d / --font-b 对齐 */
export const FONT_CLASSIC = '"Kaiti SC", "STKaiti", "KaiTi", "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
/** 经典主题墨线与装饰色 */
export const CL = {
  ink: '#7a4d28',
  inkSoft: '#a5804e',
  inkDark: '#5c3a16',
  paper: '#fbf3df',
  paper2: '#ecdcb9',
  paperDeep: '#e6d6b5',
  red: '#a93c2c',
  redDeep: '#8c2f22',
  redTop: '#bb4a37',
  redBot: '#9e3626',
  redEdge: '#5c1e15',
  gold: '#e9c08f',
  goldDeep: '#c9983a',
  green: '#3f7d4f',
  orange: '#c97a2c',
  text: '#33261a',
  muted: '#8f7a5e',
  line: '#b18c58',
  dash: '#a5804e',
};

let ACTIVE_FONT = FONT;
export function setBodyFont(font: string): void {
  ACTIVE_FONT = font || FONT;
}
export function activeFont(): string {
  return ACTIVE_FONT;
}

export type Tok = {
  S: string;
  ALT: string;
  TEXT: string;
  MUTED: string;
  PRIMARY: string;
  ON: string;
  ACCENT: string;
  SUCCESS: string;
  DANGER: string;
  /** 经典（自然和弦）走深木/羊皮纸感；猫主题（喵喵林间）走柔彩粉彩卡通风 */
  CLASSIC: boolean;
};

export function tok(T: ThemeRuntime): Tok {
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
    CLASSIC: T.themeId === 'classic_grid',
  };
}

export function accentDark(c: Tok): string {
  return mixHex(c.ACCENT, 52, '#000000');
}
export function accentMid(c: Tok): string {
  return mixHex(c.ACCENT, 58, '#000000');
}
export function accentSoft(c: Tok): string {
  return mixHex(c.ACCENT, 30, c.S);
}
export function successDark(c: Tok): string {
  return mixHex(c.SUCCESS, 74, '#000000');
}
export function successSoft(c: Tok): string {
  return mixHex(c.SUCCESS, 22, c.S);
}
export function dangerSoft(c: Tok): string {
  return mixHex(c.DANGER, 18, c.S);
}
export function dangerDark(c: Tok): string {
  return mixHex(c.DANGER, 76, '#000000');
}
export function goldColor(): string {
  return '#D9A441';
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

export function body(c: any, size: number, weight: number, font?: string): void {
  c.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${font || ACTIVE_FONT}`;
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

export function ellipsize(c: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (c.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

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

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/* ========================================================================== *
 * 六边形（尖顶）与地形贴图
 * ========================================================================== */

/** 尖顶六边形路径：cx,cy 为中心，r 为外接圆半径 */
export function hexPath(c: any, cx: number, cy: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

export function fillHex(c: any, cx: number, cy: number, r: number, fill: any, stroke?: string, lw?: number): void {
  hexPath(c, cx, cy, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw || 1.5;
    c.stroke();
  }
}

export type DrawEnv = { k: Tok; th: HabitatTheme; images: Record<string, any> };

/** 画一枚地形六边形贴图（经典主题：写实铜版画六边形裁切 + 主色晕染 + 墨线；贴图未加载时回退主题地形色） */
export function drawTerrainHex(c: any, env: DrawEnv, terr: string, cx: number, cy: number, r: number, alpha = 1): void {
  const img = env.images[env.th.terrainHex(terr)];
  const prev = typeof c.globalAlpha === 'number' ? c.globalAlpha : 1;
  if (alpha < 1) c.globalAlpha = prev * alpha;
  if (img && env.k.CLASSIC) {
    const rr = r * 0.96;
    c.save();
    hexPath(c, cx, cy, rr);
    c.clip();
    const iw = img.width || 1;
    const ih = img.height || 1;
    const sc = Math.max((rr * 2.04) / iw, (rr * 2) / ih);
    const dw = iw * sc;
    const dh = ih * sc;
    c.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    // 主色 17% 晕染（近似 multiply）
    c.globalAlpha = prev * alpha * 0.17;
    c.fillStyle = env.th.terrColor(terr);
    c.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    c.restore();
    c.globalAlpha = prev * alpha;
    hexPath(c, cx, cy, rr);
    c.strokeStyle = '#3a2a1c';
    c.lineWidth = Math.max(1, rr * 0.05);
    c.lineJoin = 'round';
    c.stroke();
  } else if (!(img && drawContain(c, img, cx - r * 0.9, cy - r * 1.03, r * 1.8, r * 2.06))) {
    fillHex(c, cx, cy, r * 0.94, env.th.terrColor(terr), mixHex(env.th.terrColor(terr), 60, '#000000'), Math.max(1, r * 0.05));
  }
  c.globalAlpha = prev;
}

/** 画一枚小地形徽章：经典主题=铜版画六边形缩略（墨线框 + 主色晕染）；猫主题=方形圆角贴图 */
export function drawTerrainChip(c: any, env: DrawEnv, terr: string, x: number, y: number, w: number, h: number): void {
  if (env.k.CLASSIC) {
    const r = Math.min(w / 1.732, h / 2) * 0.98;
    drawTerrainHex(c, env, terr, x + w / 2, y + h / 2, r, 1);
    return;
  }
  const img = env.images[env.th.terrainChip(terr)];
  if (img && drawContain(c, img, x, y, w, h)) return;
  fillHex(c, x + w / 2, y + h / 2, Math.min(w, h) * 0.46, env.th.terrColor(terr), mixHex(env.th.terrColor(terr), 60, '#000000'), 1);
}

/** 爪印圆章（居住格 / 已放方块）；经典主题=羊皮纸圆 + 朱红爪印 */
export function drawPawMark(c: any, k: Tok, cx: number, cy: number, r: number, img?: any, filled = true): void {
  if (k.CLASSIC) {
    circle(c, cx, cy, r, k.S, k.PRIMARY, Math.max(1.2, r * 0.16));
    drawIconOn(c, 'paw', cx, cy + r * 0.04, r * 1.22, k.PRIMARY, true);
    return;
  }
  circle(c, cx, cy, r, filled ? k.PRIMARY : k.S, filled ? rgba('#FFFFFF', 0.9) : k.PRIMARY, Math.max(1.2, r * 0.16));
  if (img && drawContain(c, img, cx - r * 0.62, cy - r * 0.62, r * 1.24, r * 1.24)) return;
  drawIconOn(c, 'paw', cx, cy + r * 0.04, r * 1.2, filled ? k.ON : k.PRIMARY, true);
}

/* ========================================================================== *
 * 卡面栖息地图案（按 px 坐标等比缩放到给定盒子）
 * ========================================================================== */

export type PatternCell = { x: number; y: number; terr: string; h: number; building: boolean; anchor: boolean };

const HEX_R = 37;
const HEX_HALF_W = Math.sqrt(3) / 2 * HEX_R; // 32.04

/**
 * 把卡面图案（px 坐标系，单位=版图格距）等比缩放画进盒子 (bx,by,bw,bh)。
 * 返回绘制时用的比例尺（px → 屏幕），供上层叠加高亮等。
 */
export function drawPattern(
  c: any,
  env: DrawEnv,
  cells: PatternCell[],
  bx: number,
  by: number,
  bw: number,
  bh: number,
  opts?: { minR?: number; maxR?: number; showPaw?: boolean; pawImg?: any },
): { scale: number; cx: number; cy: number; r: number } {
  if (!cells.length) return { scale: 0, cx: bx + bw / 2, cy: by + bh / 2, r: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    minX = Math.min(minX, cell.x - HEX_HALF_W);
    maxX = Math.max(maxX, cell.x + HEX_HALF_W);
    minY = Math.min(minY, cell.y - HEX_R);
    maxY = Math.max(maxY, cell.y + HEX_R);
  }
  const bwP = Math.max(1, maxX - minX);
  const bhP = Math.max(1, maxY - minY);
  let scale = Math.min(bw / bwP, bh / bhP);
  let r = HEX_R * scale;
  if (opts?.maxR && r > opts.maxR) {
    scale = opts.maxR / HEX_R;
    r = opts.maxR;
  }
  if (opts?.minR && r < opts.minR) {
    scale = opts.minR / HEX_R;
    r = opts.minR;
  }
  const midPX = (minX + maxX) / 2;
  const midPY = (minY + maxY) / 2;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const at = (x: number, y: number): { x: number; y: number } => ({ x: cx + (x - midPX) * scale, y: cy + (y - midPY) * scale });

  // 建筑（red_top）先画底片再画红顶，保证红顶在最上
  const order = cells.slice().sort((a, b) => Number(a.building ? 1 : 0) - Number(b.building ? 1 : 0));
  for (const cell of order) {
    if (cell.building) {
      const p = at(cell.x, cell.y);
      // 底片（任意红/棕/灰皆合法，展示用棕底）偏下露出一点
      fillHex(c, p.x, p.y + r * 0.16, r * 0.94, env.th.terrColor('terr_brown'), mixHex(env.th.terrColor('terr_brown'), 62, '#000000'), Math.max(1, r * 0.06));
      drawTerrainHex(c, env, 'terr_red', p.x, p.y - r * 0.1, r * 0.94);
    } else {
      const p = at(cell.x, cell.y);
      drawTerrainHex(c, env, cell.terr, p.x, p.y, r * 0.96);
    }
    if (cell.anchor && env.k.CLASSIC) {
      const p = at(cell.x, cell.y);
      hexPath(c, p.x, p.y, r * 0.99);
      c.strokeStyle = env.k.S;
      c.lineWidth = Math.max(2.4, r * 0.16);
      c.lineJoin = 'round';
      c.stroke();
      hexPath(c, p.x, p.y, r * 0.99);
      c.strokeStyle = env.k.PRIMARY;
      c.lineWidth = Math.max(1.4, r * 0.09);
      c.stroke();
    }
    if (cell.h > 1 && !cell.building) {
      const p = at(cell.x, cell.y);
      if (env.k.CLASSIC) {
        const br = Math.max(6.2, r * 0.3);
        const bx = p.x + r * 0.3;
        const by = p.y - r * 0.58;
        const g = c.createLinearGradient(0, by - br, 0, by + br);
        g.addColorStop(0, '#e8cf94');
        g.addColorStop(1, '#c9a55d');
        circle(c, bx, by, br, g, '#6b4c22', Math.max(1, br * 0.14));
        body(c, Math.max(6.6, br * 0.92), 800);
        c.fillStyle = env.k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(cell.h), bx, by + 0.3);
      } else {
        const bw2 = Math.max(11, r * 0.52);
        const bh2 = Math.max(9, r * 0.36);
        fillRRon(c, p.x - r * 0.78, p.y - r * 0.86, bw2, bh2, bh2 / 2, env.k.S);
        strokeRRon(c, p.x - r * 0.78 + 0.6, p.y - r * 0.86 + 0.6, bw2 - 1.2, bh2 - 1.2, bh2 / 2 - 0.6, env.th.terrColor(cell.terr), 1.1);
        body(c, Math.max(6.6, bh2 * 0.68), 900);
        c.fillStyle = env.k.TEXT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`×${cell.h}`, p.x - r * 0.78 + bw2 / 2, p.y - r * 0.86 + bh2 / 2 + 0.3);
      }
    }
  }
  // 爪印（居住格）
  if (opts?.showPaw !== false) {
    const anchor = cells.find((x) => x.anchor);
    if (anchor) {
      const p = at(anchor.x, anchor.y);
      drawPawMark(c, env.k, p.x, p.y + r * (env.k.CLASSIC ? 0.36 : 0.12), Math.max(5.5, r * (env.k.CLASSIC ? 0.38 : 0.34)), opts?.pawImg, true);
    }
  }
  return { scale, cx, cy, r };
}

/** 从动物卡定义里取出 px 图案单元（用于卡面 / 图鉴 / 详情抽屉） */
export function patternCellsOf(def: {
  anchor: number;
  pattern: ReadonlyArray<{ terr: string; h: number; building: boolean }>;
  px: ReadonlyArray<readonly [number, number]>;
}): PatternCell[] {
  return def.pattern.map((p, i) => ({
    x: def.px[i][0],
    y: def.px[i][1],
    terr: p.building ? 'terr_red' : p.terr,
    h: p.building ? 2 : p.h,
    building: !!p.building,
    anchor: i === def.anchor,
  }));
}
