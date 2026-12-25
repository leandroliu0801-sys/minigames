/**
 * 结算页通用绘制套件（S11 重做的精致结算页风格：金徽章 + 丝带标题 + 彩纸屑 + 排名行 + 明细面板 + 大号主按钮）
 * 供 gems / gizmos / grid / habitat 四个分包共用，按各自主题的 ThemeRuntime 换肤；
 * 每款游戏只负责内容（名次/得分/明细字段与文案），版式与质感统一。
 */
import { drawIconOn } from './icons.ts';
import { fillRRon, mixHex, rgba, rrPathOn, strokeRRon } from './style.ts';
import type { ThemeRuntime } from '../theme/index.ts';

const RK_FONT = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif';

export type RK = {
  classic: boolean;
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
  /** 丝带/金徽章用金（猫主题亮金 / 经典主题古金） */
  accent: string;
  accentD: string;
  success: string;
  line: string;
  cardLine: string;
  lip: string;
  dash: string;
  pickedBg: string;
  hintBg: string;
  coinSoft: string;
  coinInk: string;
  gold1: string;
  gold2: string;
  gold3: string;
  goldInk: string;
  star: string;
  confetti: string[];
};

export function rkOf(T: ThemeRuntime): RK {
  const classic = T.themeId === 'classic_grid';
  const surface = T.surface;
  const surface2 = T.surfaceAlt;
  const text = T.text;
  const muted = T.textMuted;
  const primary = T.primary;
  const primaryD = classic ? mixHex(primary, 62, '#000000') : mixHex(primary, 42, '#B13B5B');
  const accent = classic ? '#C69738' : T.accent;
  const accentD = classic ? '#8A4D1F' : '#B97A1C';
  const line = mixHex(muted, 32, surface);
  const lip = mixHex(line, 30, text);
  const gold = classic
    ? { gold1: '#E3BC72', gold2: '#C69738', gold3: '#9A6A28', goldInk: '#4A2E10' }
    : { gold1: '#FBDF95', gold2: '#F2B94B', gold3: '#C98A22', goldInk: '#7A4A12' };
  return {
    classic,
    surface,
    surface2,
    text,
    muted,
    primary,
    primaryD,
    onPrimary: T.onPrimary,
    priTop: mixHex(primary, classic ? 22 : 18, '#FFFFFF'),
    priBot: primary,
    priLip: classic ? mixHex(primary, 55, '#000000') : primaryD,
    priLine: classic ? '#E0B97E' : '#FFFFFF',
    accent,
    accentD,
    success: T.success,
    line,
    cardLine: mixHex(muted, 22, surface),
    lip,
    dash: mixHex(line, 28, muted),
    pickedBg: classic ? mixHex(accent, 18, surface) : mixHex(primary, 14, surface),
    hintBg: mixHex(accent, 18, surface),
    coinSoft: mixHex(accent, 24, surface),
    coinInk: mixHex(accentD, 55, '#3A2408'),
    ...gold,
    star: mixHex(accent, 85, accentD),
    confetti: classic
      ? ['#C9983A', '#B4553F', '#7D9450', '#3C6DA4', '#B06A33']
      : ['#F7A8BB', '#FFD27D', '#A8DCC0', '#9FC4F0', '#F6B3D0', '#F8C9A0'],
  };
}

export function rkFont(c: any, size: number, weight: number): void {
  c.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${RK_FONT}`;
}

function rkEllipsize(c: any, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (c.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

function rkCircle(c: any, cx: number, cy: number, r: number, fill?: any, stroke?: string, lw?: number): void {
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

function rkContain(c: any, img: any, x: number, y: number, w: number, h: number): boolean {
  if (!img) return false;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const sc = Math.min(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

export function rkStar(c: any, cx: number, cy: number, r: number, color: string): void {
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

function rkCrown(c: any, cx: number, cy: number, s: number, color: string): void {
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

/** 顶部奖章：白环 + 金渐变圆 + 徽记（传 img 则画成奶油金边圆盘托图） */
export function rkMedallion(c: any, p: RK, cx: number, cy: number, r: number, emblem: string, img?: any): void {
  c.save();
  c.shadowColor = rgba(p.accentD, 0.45);
  c.shadowBlur = 16;
  c.shadowOffsetY = 4;
  rkCircle(c, cx, cy, r + 3.4, '#FFFFFF');
  c.restore();
  rkCircle(c, cx, cy, r + 3.4, undefined, p.classic ? rgba(p.accentD, 0.55) : rgba(p.primary, 0.3), 1.2);
  if (img && img.width) {
    rkCircle(c, cx, cy, r, mixHex(p.accent, 10, p.surface), p.gold2, 2);
    rkCircle(c, cx, cy, r - 3.2, undefined, rgba(p.gold3, 0.4), 1);
    rkContain(c, img, cx - r * 0.74, cy - r * 0.74, r * 1.48, r * 1.48);
    return;
  }
  const g = c.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, p.gold1);
  g.addColorStop(0.52, p.gold2);
  g.addColorStop(1, p.gold3);
  rkCircle(c, cx, cy, r, g, mixHex(p.gold3, 58, p.gold2), 1.6);
  rkCircle(c, cx, cy, r - 5.5, undefined, rgba('#FFFFFF', 0.5), 1.1);
  rkStar(c, cx - r * 0.5, cy - r * 0.36, 3.4, rgba('#FFFFFF', 0.85));
  rkStar(c, cx + r * 0.5, cy - r * 0.2, 2.6, rgba('#FFFFFF', 0.72));
  drawIconOn(c, emblem, cx, cy + 1, r * 0.98, p.goldInk);
}

/** 丝带标题（两侧飘带尾 + 奶油底 + 虚线缝线 + 两侧小星） */
export function rkRibbon(c: any, p: RK, cx: number, top: number, bandW: number, h: number, text: string, fontSize = 21): void {
  const x = cx - bandW / 2;
  const tailOut = 11;
  const tailTop = top + 4;
  const tailBot = top + h + 4;
  const tailCol = mixHex(p.primary, 78, p.primaryD);
  const foldCol = p.primaryD;
  const poly = (pts: number[][], fill: string): void => {
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
      else c.lineTo(pts[i][0], pts[i][1]);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  poly([[x + 8, tailTop], [x - tailOut, tailTop], [x - tailOut + 7, tailTop + h / 2], [x - tailOut, tailBot], [x + 8, tailBot]], tailCol);
  poly([[x, top + h], [x + 8, tailBot], [x, tailBot]], foldCol);
  poly([[x + bandW - 8, tailTop], [x + bandW + tailOut, tailTop], [x + bandW + tailOut - 7, tailTop + h / 2], [x + bandW + tailOut, tailBot], [x + bandW - 8, tailBot]], tailCol);
  poly([[x + bandW, top + h], [x + bandW - 8, tailBot], [x + bandW, tailBot]], foldCol);
  const g = c.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, mixHex(p.accent, 8, p.surface));
  g.addColorStop(1, mixHex(p.accent, 22, p.surface2));
  fillRRon(c, x, top + 1.6, bandW, h, 9, rgba(p.accentD, 0.24));
  fillRRon(c, x, top, bandW, h, 9, g);
  strokeRRon(c, x + 0.8, top + 0.8, bandW - 1.6, h - 1.6, 8.2, mixHex(p.accentD, 58, p.line), 1.5);
  c.save();
  c.strokeStyle = rgba(p.accentD, 0.5);
  c.lineWidth = 1;
  c.setLineDash([4, 3.5]);
  rrPathOn(c, x + 4.8, top + 4.8, bandW - 9.6, h - 9.6, 5.5);
  c.stroke();
  c.restore();
  rkStar(c, x + 20, top + h / 2, 6.2, p.star);
  rkStar(c, x + bandW - 20, top + h / 2, 6.2, p.star);
  rkFont(c, fontSize, 700);
  c.fillStyle = p.text;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(rkEllipsize(c, text, bandW - 58), cx, top + h / 2 + 0.8);
}

/** 顶部彩纸屑（固定种子；skip 为文字带避让区） */
export function rkConfetti(c: any, p: RK, top: number, areaH: number, skip?: { x0: number; x1: number; y0: number; y1: number } | null): void {
  const cols = p.confetti;
  let seed = 20261225;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 26; i++) {
    const px = 8 + rnd() * (390 - 16);
    const py = top + rnd() * areaH;
    const sz = 5 + rnd() * 6;
    const rot = rnd() * Math.PI;
    const col = cols[Math.floor(rnd() * cols.length)];
    const kind = Math.floor(rnd() * 3);
    if (skip && py > skip.y0 && py < skip.y1 && px > skip.x0 && px < skip.x1) continue;
    c.save();
    c.translate(px, py);
    c.rotate(rot);
    if (kind === 0) fillRRon(c, -sz / 2, -sz / 4, sz, sz / 2, sz / 4, rgba(col, 0.75));
    else if (kind === 1) drawIconOn(c, p.classic ? 'star' : 'heart', 0, 0, sz * 1.45, rgba(col, 0.8));
    else drawIconOn(c, 'sparkle', 0, 0, sz * 1.35, rgba(col, 0.85));
    c.restore();
  }
}

export type RkChip = { text: string; kind: 'reason' | 'win' | 'soft' };

export function rkChipW(c: any, ch: RkChip): number {
  if (ch.kind === 'win') {
    rkFont(c, 10, 700);
    return Math.min(354, Math.round(c.measureText(ch.text).width) + 44);
  }
  if (ch.kind === 'soft') {
    rkFont(c, 9.6, 600);
    return Math.min(354, Math.round(c.measureText(ch.text).width) + 26);
  }
  rkFont(c, 9.8, 700);
  return Math.min(354, Math.round(c.measureText(ch.text).width) + 32);
}

/** 副标题下方胶囊行（终局原因 / 获胜 / 中性信息）；一行放不下自动上下两行；返回底边 y */
export function rkChips(c: any, p: RK, chips: RkChip[], CX: number, CW: number, top: number): number {
  if (!chips.length) return top - 8;
  const chipH = 24;
  const gapC = 7;
  const widths = chips.map((ch) => rkChipW(c, ch));
  const rowW = widths.reduce((a, b) => a + b, 0) + gapC * (chips.length - 1);
  const oneRow = rowW <= CW;
  let rowX0 = CX + CW / 2 - rowW / 2;
  let lastTop = top;
  for (let i = 0; i < chips.length; i++) {
    const ch = chips[i];
    const w0 = widths[i];
    const x0 = oneRow ? rowX0 : CX + CW / 2 - w0 / 2;
    const yc = oneRow ? top : top + i * (chipH + 6);
    lastTop = yc;
    if (ch.kind === 'win') {
      fillRRon(c, x0, yc + 2, w0, chipH, chipH / 2, p.priLip);
      const g = c.createLinearGradient(0, yc, 0, yc + chipH);
      g.addColorStop(0, p.priTop);
      g.addColorStop(1, p.priBot);
      fillRRon(c, x0, yc, w0, chipH, chipH / 2, g);
      strokeRRon(c, x0 + 0.8, yc + 0.8, w0 - 1.6, chipH - 1.6, chipH / 2 - 0.8, rgba(p.priLine, 0.85), 1.2);
      rkFont(c, 10, 700);
      const label = rkEllipsize(c, ch.text, w0 - 40);
      const lw = c.measureText(label).width;
      const sx = x0 + (w0 - (lw + 17)) / 2;
      rkCrown(c, sx + 6.5, yc + chipH / 2 + 0.3, 11, p.onPrimary);
      c.fillStyle = p.onPrimary;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, sx + 17, yc + chipH / 2 + 0.6);
    } else if (ch.kind === 'soft') {
      fillRRon(c, x0, yc, w0, chipH, chipH / 2, p.surface2);
      strokeRRon(c, x0 + 0.75, yc + 0.75, w0 - 1.5, chipH - 1.5, chipH / 2 - 0.75, mixHex(p.line, 75, p.muted), 1.1);
      rkFont(c, 9.6, 600);
      c.fillStyle = p.muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(rkEllipsize(c, ch.text, w0 - 20), x0 + w0 / 2, yc + chipH / 2 + 0.5);
    } else {
      fillRRon(c, x0, yc, w0, chipH, chipH / 2, p.hintBg);
      strokeRRon(c, x0 + 0.75, yc + 0.75, w0 - 1.5, chipH - 1.5, chipH / 2 - 0.75, mixHex(p.accentD, 36, p.surface), 1.2);
      rkFont(c, 9.8, 700);
      const label = rkEllipsize(c, ch.text, w0 - 30);
      const lw = c.measureText(label).width;
      const sx = x0 + (w0 - (lw + 12)) / 2;
      rkCircle(c, sx + 3, yc + chipH / 2, 3, p.accentD);
      c.fillStyle = p.accentD;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, sx + 12, yc + chipH / 2 + 0.5);
    }
    if (oneRow) rowX0 += w0 + gapC;
  }
  return lastTop + chipH;
}

export type RkRankTag = { text: string; kind: 'you' | 'gold' };

export type RkRankRow = {
  x: number;
  y: number;
  w: number;
  h: number;
  rank: number;
  name: string;
  isSelf: boolean;
  isFirst: boolean;
  score: string;
  unit: string;
  sub: string;
  tags?: RkRankTag[];
  /** 头像外环配色（柔色底 + 玩家色描边） */
  ringSoft: string;
  ringMain: string;
  /** 画头像圆盘（圆心 cx,cy，半径 r） */
  avatar: (cx: number, cy: number, r: number) => void;
};

/** 排名行：首名金框光晕 / 我：主题高亮 / 其他白卡 + 名次奖牌 + 头像 + 标签 + 大号总分 */
export function rkRankRow(c: any, p: RK, o: RkRankRow): void {
  const { x: CX, y: ry, w: CW, h: rowH, isSelf, isFirst } = o;
  const cy = ry + rowH / 2;
  const fill = isFirst ? mixHex(p.accent, 16, p.surface) : isSelf ? p.pickedBg : p.surface;
  const border = isFirst ? mixHex(p.accentD, 58, p.accent) : isSelf ? p.primary : p.cardLine;
  const lip = isFirst ? mixHex(p.accentD, 34, p.surface) : isSelf ? mixHex(p.primary, 44, p.surface) : mixHex(p.lip, 55, p.surface);
  fillRRon(c, CX, ry + 2.4, CW, rowH, 18, lip);
  c.save();
  if (isFirst) {
    c.shadowColor = rgba(p.accent, 0.55);
    c.shadowBlur = 14;
    c.shadowOffsetY = 3;
  } else if (isSelf) {
    c.shadowColor = rgba(p.primary, 0.32);
    c.shadowBlur = 10;
    c.shadowOffsetY = 2;
  }
  fillRRon(c, CX, ry, CW, rowH, 18, fill);
  c.restore();
  strokeRRon(c, CX + 0.9, ry + 0.9, CW - 1.8, rowH - 1.8, 17.1, border, isFirst ? 1.9 : 1.4);

  // 名次奖牌
  const rkX = CX + 25;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (isFirst) {
    rkCircle(c, rkX, cy, 14.8, '#FFFFFF', rgba(p.accentD, 0.35), 1);
    const g = c.createLinearGradient(0, cy - 13, 0, cy + 13);
    g.addColorStop(0, p.gold1);
    g.addColorStop(1, p.gold3);
    rkCircle(c, rkX, cy, 12.4, g, mixHex(p.gold3, 45, p.gold2), 1.2);
    rkFont(c, 13.5, 700);
    c.fillStyle = p.goldInk;
    c.fillText(String(o.rank || 1), rkX, cy + 0.6);
  } else {
    rkCircle(c, rkX, cy, 13, p.surface2, mixHex(p.line, 80, p.muted), 1.3);
    rkFont(c, 12.5, 700);
    c.fillStyle = mixHex(p.text, 55, p.muted);
    c.fillText(String(o.rank), rkX, cy + 0.5);
  }
  // 头像
  const avX = CX + 59;
  rkCircle(c, avX, cy, 24, o.ringSoft, mixHex(o.ringMain, 35, p.surface), 1.2);
  o.avatar(avX, cy, 20.5);
  // 昵称 + 标签 + 名次说明
  const nx = CX + 91;
  const scoreTxt = o.score;
  const unitTxt = o.unit;
  rkFont(c, 23, 700);
  const scoreW = c.measureText(scoreTxt).width;
  rkFont(c, 8.8, 600);
  const unitW = c.measureText(unitTxt).width;
  const rightX = CX + CW - 15;
  const nameMax = Math.max(60, rightX - nx - Math.max(scoreW, unitW) - 10);
  const tags = o.tags || [];
  let tagsW = 0;
  for (const tg of tags) {
    rkFont(c, 8.4, 700);
    tagsW += Math.min(84, c.measureText(tg.text).width) + 10 + 5;
  }
  rkFont(c, 13.6, 700);
  const nm = rkEllipsize(c, o.name, Math.max(30, nameMax - tagsW));
  const nameY = cy - (rowH >= 66 ? 7.5 : 6.5);
  c.fillStyle = p.text;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(nm, nx, nameY);
  let tgx = nx + c.measureText(nm).width + 6;
  for (const tg of tags) {
    rkFont(c, 8.4, 700);
    const tw = Math.min(84, c.measureText(tg.text).width) + 10;
    const soft = tg.kind === 'you' ? p.primary : p.coinSoft;
    const fg = tg.kind === 'you' ? p.onPrimary : p.coinInk;
    fillRRon(c, tgx, nameY - 8, tw, 16, 8, soft);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(rkEllipsize(c, tg.text, 82), tgx + tw / 2, nameY + 0.3);
    tgx += tw + 5;
  }
  rkFont(c, 9.2, 600);
  c.fillStyle = p.muted;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(rkEllipsize(c, o.sub, nameMax), nx, nameY + 17);
  // 总分 + 单位
  rkFont(c, 23, 700);
  c.fillStyle = isFirst ? p.accentD : p.text;
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.fillText(scoreTxt, rightX, cy - (rowH >= 66 ? 6.5 : 5.5));
  rkFont(c, 8.8, 600);
  c.fillStyle = p.muted;
  c.textAlign = 'right';
  c.fillText(unitTxt, rightX, cy + (rowH >= 66 ? 12.5 : 11.5));
}

export type RkFit = { rowH: number; rowsH: number; blockH: number; blockTop: number; panelTop: number };

/** 排名行 + 明细面板整块在 midTop..midBottom 之间自适应居中 */
export function rkFit(midTop: number, midBottom: number, n: number, panelH: number, rowGap = 8, panelGap = 12): RkFit {
  const cnt = Math.max(1, n);
  let rowH = Math.floor((midBottom - midTop - (panelH > 0 ? panelH + panelGap : 0) - (cnt - 1) * rowGap) / cnt);
  rowH = Math.max(46, Math.min(74, rowH));
  const rowsH = cnt * rowH + (cnt - 1) * rowGap;
  const blockH = rowsH + (panelH > 0 ? panelGap + panelH : 0);
  const blockTop = midTop + Math.max(0, (midBottom - midTop - blockH) / 2);
  return { rowH, rowsH, blockH, blockTop, panelTop: blockTop + rowsH + panelGap };
}

/** 明细面板卡底（圆角 + 硬投影唇 + 主题描边） */
export function rkPanel(c: any, p: RK, x: number, y: number, w: number, h: number): void {
  fillRRon(c, x, y + 2, w, h, 20, mixHex(p.lip, 55, p.surface));
  fillRRon(c, x, y, w, h, 20, p.surface);
  strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 19.2, p.cardLine, 1.3);
}

/** 明细面板标题行：左（星徽 + 标题），右（合计说明 + 大号总分） */
export function rkPanelHeader(c: any, p: RK, innerX: number, innerW: number, titleCy: number, title: string, totalLabel: string, totalVal: string): void {
  rkCircle(c, innerX + 8.5, titleCy, 8.5, mixHex(p.accent, 30, p.surface), mixHex(p.accentD, 40, p.accent), 1);
  rkStar(c, innerX + 8.5, titleCy + 0.3, 4.6, p.accentD);
  rkFont(c, 12.4, 700);
  c.fillStyle = p.text;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(rkEllipsize(c, title, innerW - 110), innerX + 22, titleCy + 0.4);
  rkFont(c, 17.5, 700);
  const totW = c.measureText(totalVal).width;
  rkFont(c, 9.4, 600);
  c.fillStyle = p.muted;
  c.textAlign = 'right';
  c.fillText(totalLabel, innerX + innerW - totW - 5, titleCy + 1);
  rkFont(c, 17.5, 700);
  c.fillStyle = p.accentD;
  c.textAlign = 'right';
  c.fillText(totalVal, innerX + innerW, titleCy + 0.4);
}

export type RkCell = { label: string; val: string; dot: string };

/** 一格得分（圆点 + 标签 + 大号数值）；返回该行宽度分配后的高度（即 cellH） */
export function rkCells(c: any, p: RK, x: number, y: number, w: number, items: RkCell[], cellH = 54, gap = 8): number {
  const n = Math.max(1, items.length);
  const cellW = (w - gap * (n - 1)) / n;
  const small = cellH < 48;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const x0 = x + i * (cellW + gap);
    fillRRon(c, x0, y, cellW, cellH, 14, mixHex(p.accent, 13, p.surface2));
    strokeRRon(c, x0 + 0.6, y + 0.6, cellW - 1.2, cellH - 1.2, 13.4, mixHex(p.accent, 34, p.surface), 1.1);
    rkCircle(c, x0 + 15, y + (small ? 14 : 17), small ? 3.8 : 4.2, it.dot);
    rkFont(c, small ? 8.8 : 9.3, 600);
    c.fillStyle = p.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(rkEllipsize(c, it.label, cellW - 28), x0 + (small ? 22 : 24), y + (small ? 14.4 : 17.4));
    rkFont(c, small ? 15.5 : 19, 700);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(it.val, x0 + 12, y + (small ? cellH - 13.5 : 37));
  }
  return cellH;
}

/** 虚线分隔线 */
export function rkDash(c: any, p: RK, x: number, y: number, w: number): void {
  c.save();
  c.strokeStyle = p.dash;
  c.lineWidth = 1;
  c.setLineDash([4, 4]);
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.stroke();
  c.restore();
}

export type RkStat = { label?: string; val?: string; text?: string; tone?: 'done' | 'plain' };

export function rkStatW(c: any, s: RkStat): number {
  if (s.text !== undefined) {
    rkFont(c, 9.4, 700);
    return Math.ceil(c.measureText(s.text).width) + 20;
  }
  rkFont(c, 9.3, 600);
  const lw = c.measureText(s.label || '').width;
  rkFont(c, 10.4, 700);
  const vw = c.measureText(s.val || '').width;
  return Math.ceil(lw + vw + 22);
}

export function rkWrapStats(c: any, stats: RkStat[], innerW: number, gapX = 5): RkStat[][] {
  const lines: RkStat[][] = [];
  let line: RkStat[] = [];
  let used = 0;
  for (const s of stats) {
    const w0 = rkStatW(c, s);
    if (line.length && used + gapX + w0 > innerW) {
      lines.push(line);
      line = [];
      used = 0;
    }
    line.push(s);
    used += (line.length > 1 ? gapX : 0) + w0;
  }
  if (line.length) lines.push(line);
  return lines;
}

/** 统计小胶囊（label 灰 + val 粗，或整串 text）；返回 chip 宽度 */
export function rkStatDraw(c: any, p: RK, x: number, y: number, w: number, h: number, s: RkStat): void {
  const done = s.tone === 'done';
  fillRRon(c, x, y, w, h, 12, done ? mixHex(p.success, 18, p.surface) : p.surface2);
  strokeRRon(c, x + 0.5, y + 0.5, w - 1, h - 1, 11.5, done ? mixHex(p.success, 38, p.surface) : mixHex(p.line, 62, p.surface), 1);
  c.textBaseline = 'middle';
  if (s.text !== undefined) {
    rkFont(c, 9.4, 700);
    c.fillStyle = p.text;
    c.textAlign = 'left';
    c.fillText(rkEllipsize(c, s.text, w - 12), x + 10, y + h / 2 + 0.4);
    return;
  }
  rkFont(c, 9.3, 600);
  c.fillStyle = p.muted;
  c.textAlign = 'left';
  c.fillText(s.label || '', x + 10, y + h / 2 + 0.4);
  rkFont(c, 10.4, 700);
  c.fillStyle = p.text;
  c.textAlign = 'right';
  c.fillText(s.val || '', x + w - 10, y + h / 2 + 0.5);
}

/** 底部大号主按钮（粉/红渐变 + 刷新图标；禁用/等待时灰底灰字） */
export function rkBigBtn(c: any, p: RK, x: number, y: number, w: number, h: number, label: string, disabled = false): void {
  const r = h / 2;
  if (disabled) {
    fillRRon(c, x, y, w, h, r, mixHex(p.muted, 15, p.surface));
    strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(p.muted, 26, p.surface), 1.2);
  } else {
    fillRRon(c, x, y + 3, w, h, r, p.priLip);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, p.priTop);
    g.addColorStop(1, p.priBot);
    fillRRon(c, x, y, w, h, r, g);
    strokeRRon(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, r - 0.9, rgba(p.priLine, 0.9), 1.5);
  }
  rkFont(c, 15, 700);
  const lbl = rkEllipsize(c, label, w - 64);
  const tw = c.measureText(lbl).width;
  const iconS = 15.5;
  const contentW = disabled ? tw : iconS + 7 + tw;
  const sx = x + (w - contentW) / 2;
  const midY = y + h / 2;
  if (!disabled) drawIconOn(c, 'refresh', sx + iconS / 2, midY + 0.4, iconS, p.onPrimary);
  c.fillStyle = disabled ? p.muted : p.onPrimary;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(lbl, sx + (disabled ? 0 : iconS + 7), midY + 0.7);
}

/** 底部次级按钮（返回大厅） */
export function rkGhostBtn(c: any, p: RK, x: number, y: number, w: number, h: number, label: string, size = 13): void {
  const r = Math.min(16, h / 2);
  fillRRon(c, x, y, w, h, r, rgba(p.surface, 0.95));
  strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75, mixHex(p.line, 82, p.muted), 1.4);
  rkFont(c, size, 700);
  c.fillStyle = p.text;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(rkEllipsize(c, label, w - 16), x + w / 2, y + h / 2 + 0.4);
}

/** 结算页底部三元素的统一纵向布局：返回按钮 y、再来一局按钮 y、内容下界 */
export function rkFoot(usableBottom: number): { btnH: number; backH: number; againY: number; backY: number; midBottom: number } {
  const btnH = 48;
  const backH = 40;
  const againY = usableBottom - 10 - btnH;
  const backY = againY - 8 - backH;
  return { btnH, backH, againY, backY, midBottom: backY - 10 };
}
