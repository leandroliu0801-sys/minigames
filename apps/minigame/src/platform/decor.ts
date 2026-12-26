/**
 * BoardGame Hub 小游戏版 · 装扮与货币绘制（S23）
 *
 * 纯 Canvas 装饰绘制：大厅（main.ts，设计坐标）与弹层（sheets.ts，逻辑坐标）共用。
 *  - 货币图标：奶油星（喵喵主题）/ 银蛇币（经典主题）；
 *  - 头像框：奶油花边 / 草莓甜环 / 星盘金环 / 星愿环（碎片限定）；
 *  - 桌布：草莓格纹 / 星盘绒布（大厅整屏铺底叠层）；
 *  - 限定头像框的示例头像底、主题碎片图标。
 * 调色板只取公共字段（CreamPalette / UiPalette 都满足 DecorPalette）。
 */
import { drawIconOn } from './icons.ts';
import { rgba } from './style.ts';

export type DecorPalette = {
  primary: string;
  primaryTop?: string;
  primaryDeep: string;
  primaryLight: string;
  primaryTintTop?: string;
  primaryTintBot?: string;
  accent: string;
  accentTop?: string;
  gold?: string;
  surface: string;
  surfaceAlt?: string;
  text: string;
  muted: string;
  success?: string;
  isCute?: boolean;
};

export const FRAME_IDS = ['frame_cream', 'frame_berry', 'frame_star', 'frame_wish', 'frame_wish_plus'] as const;
export const TABLE_IDS = ['table_gingham', 'table_starry', 'table_wish'] as const;

function rrPathLocal(c: any, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.arc(x + w - rr, y + rr, rr, -Math.PI / 2, 0);
  c.lineTo(x + w, y + h - rr);
  c.arc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2);
  c.lineTo(x + rr, y + h);
  c.arc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI);
  c.lineTo(x, y + rr);
  c.arc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5);
  c.closePath();
}

function starPath(c: any, cx: number, cy: number, outer: number, inner: number, points = 5): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rr = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

function strawberry(c: any, cx: number, cy: number, s: number, rot = 0): void {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  // 果身
  c.beginPath();
  c.moveTo(0, s * 1.05);
  c.quadraticCurveTo(-s * 1.05, s * 0.25, -s * 0.72, -s * 0.5);
  c.quadraticCurveTo(0, -s * 0.95, s * 0.72, -s * 0.5);
  c.quadraticCurveTo(s * 1.05, s * 0.25, 0, s * 1.05);
  c.closePath();
  c.fillStyle = '#FF6B7E';
  c.fill();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = Math.max(0.8, s * 0.22);
  c.stroke();
  // 叶子
  c.beginPath();
  c.moveTo(-s * 0.6, -s * 0.55);
  c.lineTo(0, -s * 0.95);
  c.lineTo(s * 0.6, -s * 0.55);
  c.lineTo(s * 0.18, -s * 0.42);
  c.lineTo(0, -s * 0.1);
  c.lineTo(-s * 0.18, -s * 0.42);
  c.closePath();
  c.fillStyle = '#7BC47F';
  c.fill();
  // 高光小点
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.arc(-s * 0.3, s * 0.1, Math.max(0.5, s * 0.13), 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/* ========================================================================== *
 * 货币图标：奶油星 / 银蛇币
 * ========================================================================== */

/**
 * 画一枚货币图标：themeId = classic_grid → 银蛇币；其余（喵喵主题）→ 奶油星。
 * r 为图标半径（约 1.25r 的包围盒）。
 */
export function drawCurrencyIcon(c: any, cx: number, cy: number, r: number, themeId: string): void {
  c.save();
  if (themeId === 'classic_grid') {
    // 银蛇币：银灰硬币 + 内环 + 蛇形 S
    const g = c.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#F7F9FB');
    g.addColorStop(0.55, '#D5DEE6');
    g.addColorStop(1, '#A9B7C4');
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#8696A4';
    c.lineWidth = Math.max(1, r * 0.16);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = Math.max(0.7, r * 0.1);
    c.stroke();
    // 蛇身 S 形曲线
    c.beginPath();
    c.moveTo(cx + r * 0.34, cy - r * 0.3);
    c.bezierCurveTo(cx + r * 0.02, cy - r * 0.62, cx - r * 0.36, cy - r * 0.34, cx - r * 0.04, cy - r * 0.04);
    c.bezierCurveTo(cx + r * 0.34, cy + r * 0.26, cx - r * 0.04, cy + r * 0.58, cx - r * 0.36, cy + r * 0.3);
    c.strokeStyle = '#4E6A6E';
    c.lineWidth = Math.max(1, r * 0.2);
    c.lineCap = 'round';
    c.stroke();
    // 蛇头小点 + 眼睛
    c.beginPath();
    c.arc(cx + r * 0.34, cy - r * 0.3, r * 0.17, 0, Math.PI * 2);
    c.fillStyle = '#4E6A6E';
    c.fill();
    c.beginPath();
    c.arc(cx + r * 0.39, cy - r * 0.35, r * 0.05, 0, Math.PI * 2);
    c.fillStyle = '#FFE9A8';
    c.fill();
  } else {
    // 奶油星：蜂蜜金五角星 + 奶油白芯 + 高光
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.12);
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#FFE9A6');
    g.addColorStop(0.55, '#FFC857');
    g.addColorStop(1, '#F5A93B');
    starPath(c, 0, 0, r * 1.18, r * 0.62, 5);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(0.9, r * 0.2);
    c.lineJoin = 'round';
    c.stroke();
    starPath(c, 0, 0, r * 0.6, r * 0.32, 5);
    c.fillStyle = 'rgba(255,250,235,0.92)';
    c.fill();
    c.beginPath();
    c.arc(-r * 0.26, -r * 0.34, r * 0.16, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.fill();
    c.restore();
    // 小闪光
    drawIconOn(c, 'sparkle', cx + r * 0.82, cy - r * 0.72, r * 0.62, '#FFFFFF', false);
  }
  c.restore();
}

/* ========================================================================== *
 * 头像框
 * ========================================================================== */

/**
 * 在头像外围画头像框（画在头像之后，围着头像半径 r 的外圈；不裁剪头像本身）。
 * frameId 为空 / 未知时不画。
 */
export function drawAvatarFrame(c: any, cx: number, cy: number, r: number, frameId: string, pal: DecorPalette): void {
  if (!frameId) return;
  c.save();
  const R = r * 1.14;
  if (frameId === 'frame_cream') {
    // 奶油花边：奶油色底环 + 一圈奶油挤花球 + 蜜桃描边
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = '#FFF1D8';
    c.lineWidth = Math.max(1.6, r * 0.3);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R + r * 0.13, 0, Math.PI * 2);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(0.8, r * 0.09);
    c.stroke();
    const n = 10;
    for (let i = 0; i < n; i += 1) {
      const a = (i * Math.PI * 2) / n - Math.PI / 2;
      const px = cx + Math.cos(a) * R;
      const py = cy + Math.sin(a) * R;
      c.beginPath();
      c.arc(px, py, Math.max(1.2, r * 0.2), 0, Math.PI * 2);
      c.fillStyle = i % 2 === 0 ? '#FFFDF6' : '#FFE2B8';
      c.fill();
      c.strokeStyle = '#FFC98F';
      c.lineWidth = Math.max(0.6, r * 0.06);
      c.stroke();
    }
    // 内侧粉圈
    c.beginPath();
    c.arc(cx, cy, r * 0.99, 0, Math.PI * 2);
    c.strokeStyle = pal.primary;
    c.lineWidth = Math.max(0.8, r * 0.1);
    c.stroke();
  } else if (frameId === 'frame_berry') {
    // 草莓甜环：果冻粉环 + 5 颗小草莓
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = pal.primary;
    c.lineWidth = Math.max(1.6, r * 0.26);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = Math.max(0.6, r * 0.07);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, r * 0.99, 0, Math.PI * 2);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(0.8, r * 0.1);
    c.stroke();
    const n = 5;
    for (let i = 0; i < n; i += 1) {
      const a = (i * Math.PI * 2) / n - Math.PI / 2;
      strawberry(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(2.2, r * 0.24), a + Math.PI / 2);
    }
  } else if (frameId === 'frame_star') {
    // 星盘金环：黄铜双圈 + 刻度 + 星芒
    const gold = pal.gold || '#D9A441';
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = gold;
    c.lineWidth = Math.max(1.5, r * 0.2);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R + r * 0.11, 0, Math.PI * 2);
    c.strokeStyle = '#FFE9A8';
    c.lineWidth = Math.max(0.6, r * 0.06);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, r * 0.99, 0, Math.PI * 2);
    c.strokeStyle = '#F3D58A';
    c.lineWidth = Math.max(0.7, r * 0.08);
    c.stroke();
    // 刻度
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI * 2) / 12;
      const r0 = R - r * 0.1;
      const r1 = R + r * 0.1;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      c.strokeStyle = i % 3 === 0 ? '#FFF3CF' : '#B9852C';
      c.lineWidth = Math.max(0.7, r * 0.06);
      c.lineCap = 'round';
      c.stroke();
    }
    // 四方位星芒
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 - Math.PI / 2;
      drawIconOn(c, 'sparkle', cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(3.2, r * 0.42), i % 2 === 0 ? '#FFF6D8' : '#FFE08A', false);
    }
  } else if (frameId === 'frame_wish') {
    // 星愿环：彩虹渐变环 + 星光
    const g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, '#FFB7D5');
    g.addColorStop(0.3, '#FFE08A');
    g.addColorStop(0.55, '#A8E6C1');
    g.addColorStop(0.78, '#A9D4FF');
    g.addColorStop(1, '#CDB8FF');
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(2, r * 0.36);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = g;
    c.lineWidth = Math.max(1.4, r * 0.24);
    c.stroke();
    for (let i = 0; i < 5; i += 1) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      drawIconOn(c, 'sparkle', cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(3.4, r * 0.44), '#FFFFFF', false);
    }
    drawIconOn(c, 'sparkle', cx + R * 0.72, cy - R * 0.8, Math.max(2.6, r * 0.34), '#FFF6D8', false);
  } else if (frameId === 'frame_wish_plus') {
    // 星愿环·流光（升级版）：外发光 + 彩虹双环 + 高光弧 + 星轨弧 + 顶部星冠 + 环绕星芒
    const R = r * 1.16;
    // 1) 柔和外发光
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,206,232,0.38)';
    c.lineWidth = Math.max(3, r * 0.52);
    c.stroke();
    // 2) 纯白底环 + 彩虹主环（粉→金→薄荷→天蓝→紫→粉，闭合）
    const g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, '#FF9EC8');
    g.addColorStop(0.22, '#FFD36E');
    g.addColorStop(0.45, '#8FE3B4');
    g.addColorStop(0.68, '#8CC6FF');
    g.addColorStop(0.86, '#B79CFF');
    g.addColorStop(1, '#FF9EC8');
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(2.2, r * 0.42);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = g;
    c.lineWidth = Math.max(1.6, r * 0.28);
    c.stroke();
    // 3) 左上高光弧
    c.beginPath();
    c.arc(cx, cy, R, -Math.PI * 0.9, -Math.PI * 0.42);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = Math.max(0.8, r * 0.08);
    c.lineCap = 'round';
    c.stroke();
    // 4) 金色内细环
    c.beginPath();
    c.arc(cx, cy, r * 0.99, 0, Math.PI * 2);
    c.strokeStyle = '#FFE9A8';
    c.lineWidth = Math.max(0.8, r * 0.1);
    c.stroke();
    // 5) 星轨弧（右上粉 / 左下蓝，略大于主环）
    const OR = R + r * 0.12;
    c.beginPath();
    c.arc(cx, cy, OR, -Math.PI * 0.42, -Math.PI * 0.08);
    c.strokeStyle = '#FFA8CE';
    c.lineWidth = Math.max(0.9, r * 0.1);
    c.lineCap = 'round';
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, OR, Math.PI * 0.58, Math.PI * 0.92);
    c.strokeStyle = '#8CC6FF';
    c.lineWidth = Math.max(0.9, r * 0.1);
    c.stroke();
    // 6) 顶部星冠（金色五角星）
    starPath(c, cx, cy - R, Math.max(3.2, r * 0.38), Math.max(1.5, r * 0.17), 5);
    c.fillStyle = '#FFD86B';
    c.fill();
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = Math.max(0.7, r * 0.08);
    c.lineJoin = 'round';
    c.stroke();
    // 7) 四颗环绕星芒（上两白 / 下两金）
    for (let i = 0; i < 4; i += 1) {
      const a = -Math.PI / 2 + Math.PI / 4 + i * (Math.PI / 2);
      drawIconOn(
        c,
        'sparkle',
        cx + Math.cos(a) * R,
        cy + Math.sin(a) * R,
        Math.max(3.2, r * 0.4),
        i < 2 ? '#FFFFFF' : '#FFF0B8',
        false,
      );
    }
    // 8) 星轨上的两颗流星（粉金 / 蓝紫）
    drawIconOn(c, 'sparkle', cx + Math.cos(-Math.PI * 0.25) * OR, cy + Math.sin(-Math.PI * 0.25) * OR, Math.max(2.6, r * 0.34), '#FFE08A', false);
    drawIconOn(c, 'sparkle', cx + Math.cos(Math.PI * 0.75) * OR, cy + Math.sin(Math.PI * 0.75) * OR, Math.max(2.4, r * 0.3), '#CDB8FF', false);
  }
  c.restore();
}

/** 集市头像框预览底：柔和渐变圆 + 简笔小猫脸（让框有佩戴效果可看） */
export function drawSampleAvatar(c: any, cx: number, cy: number, r: number, pal: DecorPalette): void {
  c.save();
  const g = c.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, pal.primaryTintTop || '#FFE6EC');
  g.addColorStop(1, pal.primaryTintBot || '#FFC7D6');
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = Math.max(1, r * 0.08);
  c.stroke();
  // 小脸
  const ink = 'rgba(91,70,54,0.82)';
  c.fillStyle = ink;
  c.beginPath();
  c.arc(cx - r * 0.32, cy - r * 0.06, Math.max(1, r * 0.11), 0, Math.PI * 2);
  c.arc(cx + r * 0.32, cy - r * 0.06, Math.max(1, r * 0.11), 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = Math.max(0.8, r * 0.09);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(cx, cy + r * 0.14, r * 0.26, Math.PI * 0.15, Math.PI * 0.85);
  c.stroke();
  c.fillStyle = 'rgba(255,143,163,0.45)';
  c.beginPath();
  c.arc(cx - r * 0.56, cy + r * 0.22, r * 0.14, 0, Math.PI * 2);
  c.arc(cx + r * 0.56, cy + r * 0.22, r * 0.14, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/* ========================================================================== *
 * 桌布（大厅背景叠层 / 集市缩略图）
 * ========================================================================== */

/**
 * 桌布图案叠层：
 *  - table_gingham：粉白格纹 + 小草莓（喵喵风）；
 *  - table_starry：深青绒布 + 金色星图与刻度边（复古奇幻风）。
 * 客厅整屏用（x,y,w,h 覆盖全背景，带装饰边框）；集市缩略图传 sample=true（小格纹、无边框）。
 */
export function drawTablecloth(
  c: any,
  x: number,
  y: number,
  w: number,
  h: number,
  tableId: string,
  pal: DecorPalette,
  sample = false,
): void {
  if (!tableId) return;
  c.save();
  if (tableId === 'table_gingham') {
    const cell = sample ? 12 : 46;
    c.fillStyle = rgba(pal.primary, sample ? 0.16 : 0.09);
    c.fillRect(x, y, w, h);
    const half = cell * 0.5;
    c.fillStyle = sample ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.36)';
    for (let gx = x - (sample ? 0 : 23); gx < x + w; gx += cell) c.fillRect(Math.max(x, gx), y, Math.min(half, x + w - gx), h);
    for (let gy = y - (sample ? 0 : 23); gy < y + h; gy += cell) c.fillRect(x, Math.max(y, gy), w, Math.min(half, y + h - gy));
    if (sample) {
      strawberry(c, x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.24, 0.15);
    } else {
      // 稀疏小草莓点缀
      const step = cell * 4;
      for (let gy = 110; gy < 844; gy += step) {
        for (let gx = 70 + ((gy / step) % 2) * step * 0.5; gx < 390; gx += step) {
          if (gx > x - 10 && gx < x + w + 10) strawberry(c, gx, gy, 9.5, ((gx + gy) % 7) * 0.09 - 0.25);
        }
      }
      // 顶部/底部蕾丝波浪边（奶油白扇形）
      c.fillStyle = 'rgba(255,255,255,0.5)';
      const r = 9;
      for (let gx = x - r; gx < x + w + r; gx += r * 2) {
        c.beginPath();
        c.arc(gx + r, y + 2, r, 0, Math.PI * 2);
        c.arc(gx + r, y + h - 2, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  } else if (tableId === 'table_starry') {
    // 深青绒布洗色（保持底上的深色文字可读）
    c.fillStyle = sample ? 'rgba(46,104,96,0.88)' : 'rgba(46,104,96,0.22)';
    c.fillRect(x, y, w, h);
    const gold = '#C9983A';
    // 网格星点
    const step = sample ? 13 : 62;
    const dotR = sample ? 1.1 : 2.1;
    const startY = y + (sample ? 6 : 34);
    for (let gy = startY; gy < y + h - step * 0.4; gy += step) {
      for (let gx = x + (sample ? 6 : 34); gx < x + w - step * 0.4; gx += step) {
        const idx = Math.round((gx - x) / step) + Math.round((gy - y) / step);
        if (idx % 3 === 0) {
          drawIconOn(c, 'sparkle', gx, gy, dotR * 5.2, sample ? 'rgba(255,236,190,0.85)' : 'rgba(201,152,58,0.55)', false);
        } else if (idx % 3 === 1) {
          c.beginPath();
          c.arc(gx, gy, dotR, 0, Math.PI * 2);
          c.fillStyle = sample ? 'rgba(255,236,190,0.75)' : 'rgba(201,152,58,0.5)';
          c.fill();
        } else {
          c.beginPath();
          c.arc(gx, gy, dotR * 0.72, 0, Math.PI * 2);
          c.fillStyle = sample ? 'rgba(207,235,228,0.55)' : 'rgba(61,122,102,0.42)';
          c.fill();
        }
      }
    }
    if (!sample) {
      // 星座连线（固定几组，避免每帧随机抖动）
      const constellations: [number, number][][] = [
        [[48, 120], [96, 86], [150, 110], [168, 168]],
        [[300, 520], [342, 486], [330, 420]],
        [[30, 610], [70, 660], [46, 716]],
        [[336, 250], [368, 292], [346, 344]],
        [[150, 760], [200, 792], [252, 766], [300, 800]],
      ];
      c.strokeStyle = 'rgba(201,152,58,0.32)';
      c.lineWidth = 1.2;
      for (const pts of constellations) {
        c.beginPath();
        for (let i = 0; i < pts.length; i += 1) {
          if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
          else c.lineTo(pts[i][0], pts[i][1]);
        }
        c.stroke();
        for (const [px, py] of pts) {
          c.beginPath();
          c.arc(px, py, 3.2, 0, Math.PI * 2);
          c.fillStyle = 'rgba(201,152,58,0.6)';
          c.fill();
        }
      }
      // 四边金色刻度框 + 四角星
      rrPathLocal(c, x + 14, y + 10, w - 28, h - 20, 18);
      c.strokeStyle = 'rgba(201,152,58,0.55)';
      c.lineWidth = 2;
      c.stroke();
      rrPathLocal(c, x + 20, y + 16, w - 40, h - 32, 14);
      c.strokeStyle = 'rgba(201,152,58,0.3)';
      c.lineWidth = 1;
      c.stroke();
      for (const [px, py] of [[23, 20], [w - 23, 20], [23, h - 20], [w - 23, h - 20]]) {
        drawIconOn(c, 'sparkle', px, py, 15, 'rgba(201,152,58,0.78)', false);
      }
    } else {
      // 缩略图：金色边框 + 一颗大星
      rrPathLocal(c, x + 2, y + 2, w - 4, h - 4, 8);
      c.strokeStyle = 'rgba(201,152,58,0.85)';
      c.lineWidth = 2;
      c.stroke();
      drawIconOn(c, 'sparkle', x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.46, '#F3D58A', false);
    }
  } else if (tableId === 'table_wish') {
    // 星愿环桌布：极光粉彩渐变洗色 + 淡彩虹星愿环 + 星屑点点（大厅整屏 / 集市缩略图）
    if (sample) {
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#FFD9E8');
      g.addColorStop(0.3, '#FFF0C2');
      g.addColorStop(0.55, '#CFF3E0');
      g.addColorStop(0.78, '#CFE4FF');
      g.addColorStop(1, '#E2D6FF');
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      const ringCx = x + w * 0.36;
      const ringCy = y + h * 0.5;
      const rr = Math.min(w, h) * 0.27;
      c.beginPath();
      c.arc(ringCx, ringCy, rr, 0, Math.PI * 2);
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 2.6;
      c.stroke();
      c.beginPath();
      c.arc(ringCx, ringCy, rr, 0, Math.PI * 2);
      c.strokeStyle = '#FF9EC8';
      c.lineWidth = 1.6;
      c.stroke();
      drawIconOn(c, 'sparkle', ringCx, ringCy, rr * 1.05, '#FFFFFF', false);
      drawIconOn(c, 'sparkle', x + w * 0.74, y + h * 0.3, 9, '#F5C24B', false);
      drawIconOn(c, 'sparkle', x + w * 0.84, y + h * 0.7, 6.5, '#FFFFFF', false);
      c.beginPath();
      c.arc(x + w * 0.68, y + h * 0.68, 1.7, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      rrPathLocal(c, x + 2, y + 2, w - 4, h - 4, 8);
      c.strokeStyle = 'rgba(255,255,255,0.92)';
      c.lineWidth = 2;
      c.stroke();
    } else {
      // 1) 极光粉彩渐变洗色（低透明度，保证底下的文字与卡片清晰）
      const g = c.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, 'rgba(255,196,224,0.20)');
      g.addColorStop(0.24, 'rgba(255,236,176,0.15)');
      g.addColorStop(0.48, 'rgba(170,232,198,0.15)');
      g.addColorStop(0.72, 'rgba(170,212,255,0.17)');
      g.addColorStop(1, 'rgba(206,184,255,0.22)');
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      // 2) 淡彩虹星愿环（右上 / 左下）
      const ring = (rcx: number, rcy: number, rr: number, lw: number, a: number): void => {
        const rg = c.createLinearGradient(rcx - rr, rcy - rr, rcx + rr, rcy + rr);
        rg.addColorStop(0, `rgba(255,158,200,${a})`);
        rg.addColorStop(0.3, `rgba(255,211,110,${a})`);
        rg.addColorStop(0.55, `rgba(143,227,180,${a})`);
        rg.addColorStop(0.78, `rgba(140,198,255,${a})`);
        rg.addColorStop(1, `rgba(183,156,255,${a})`);
        c.beginPath();
        c.arc(rcx, rcy, rr, 0, Math.PI * 2);
        c.strokeStyle = rg;
        c.lineWidth = lw;
        c.stroke();
      };
      ring(x + w * 1.02, y + 150, w * 0.38, 12, 0.34);
      ring(x + w * 1.02, y + 150, w * 0.29, 4, 0.26);
      ring(x - 8, y + h - 168, w * 0.36, 11, 0.32);
      ring(x - 8, y + h - 168, w * 0.27, 4, 0.24);
      // 3) 星屑：白色 / 金色星芒 + 小圆点（固定网格抖动，避免每帧闪烁）
      const step = 58;
      for (let gy = y + 46; gy < y + h - 20; gy += step) {
        for (let gx = x + 32; gx < x + w - 20; gx += step) {
          const ix = Math.round((gx - x) / step);
          const iy = Math.round((gy - y) / step);
          const idx = ix * 3 + iy * 5;
          const jx = gx + ((idx * 37) % 17) - 8;
          const jy = gy + ((idx * 53) % 15) - 7;
          const m = ((idx % 4) + 4) % 4;
          if (m === 0) drawIconOn(c, 'sparkle', jx, jy, 14, 'rgba(255,255,255,0.88)', false);
          else if (m === 1) drawIconOn(c, 'sparkle', jx, jy, 11, 'rgba(245,194,75,0.6)', false);
          else if (m === 2) {
            c.beginPath();
            c.arc(jx, jy, 2.2, 0, Math.PI * 2);
            c.fillStyle = 'rgba(255,255,255,0.85)';
            c.fill();
          } else {
            c.beginPath();
            c.arc(jx, jy, 1.8, 0, Math.PI * 2);
            c.fillStyle = 'rgba(245,194,75,0.55)';
            c.fill();
          }
        }
      }
      // 4) 白 + 金双层细边框 + 四角星
      rrPathLocal(c, x + 14, y + 10, w - 28, h - 20, 18);
      c.strokeStyle = 'rgba(255,255,255,0.62)';
      c.lineWidth = 2;
      c.stroke();
      rrPathLocal(c, x + 20, y + 16, w - 40, h - 32, 14);
      c.strokeStyle = 'rgba(245,194,75,0.42)';
      c.lineWidth = 1;
      c.stroke();
      for (const [px, py] of [[x + 23, y + 20], [x + w - 23, y + 20], [x + 23, y + h - 20], [x + w - 23, y + h - 20]]) {
        drawIconOn(c, 'sparkle', px, py, 15, 'rgba(255,255,255,0.92)', false);
        drawIconOn(c, 'sparkle', px, py, 8, 'rgba(245,194,75,0.6)', false);
      }
    }
  }
  c.restore();
}

/* ========================================================================== *
 * 主题碎片
 * ========================================================================== */

/** 主题碎片：糖果色菱形水晶 + 白色切面高光 + 小星 */
export function drawShardIcon(c: any, cx: number, cy: number, size: number, _pal: DecorPalette): void {
  c.save();
  const s = size / 2;
  // 菱形主体
  const g = c.createLinearGradient(cx - s, cy - s, cx + s, cy + s);
  g.addColorStop(0, '#FFE9B8');
  g.addColorStop(0.5, '#FFC2D4');
  g.addColorStop(1, '#C9B6FF');
  c.beginPath();
  c.moveTo(cx, cy - s * 1.05);
  c.lineTo(cx + s * 0.82, cy - s * 0.12);
  c.lineTo(cx, cy + s * 1.05);
  c.lineTo(cx - s * 0.82, cy - s * 0.12);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = Math.max(1.2, size * 0.09);
  c.lineJoin = 'round';
  c.stroke();
  // 切面线
  c.beginPath();
  c.moveTo(cx - s * 0.82, cy - s * 0.12);
  c.lineTo(cx + s * 0.82, cy - s * 0.12);
  c.moveTo(cx, cy - s * 1.05);
  c.lineTo(cx - s * 0.3, cy - s * 0.12);
  c.lineTo(cx, cy + s * 1.05);
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = Math.max(0.8, size * 0.05);
  c.stroke();
  c.beginPath();
  c.arc(cx - s * 0.26, cy + s * 0.3, Math.max(0.8, size * 0.07), 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.fill();
  drawIconOn(c, 'sparkle', cx + s * 0.78, cy - s * 0.82, size * 0.34, '#FFFFFF', false);
  c.restore();
}
