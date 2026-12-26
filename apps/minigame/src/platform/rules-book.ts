/**
 * S24 · 统一规则手册组件（RulesBook）
 *
 * 一套「页签 + 可滚动图文块」的手册排版/绘制纯函数，大厅「玩法速览」与各桌游局内规则弹层共用：
 *   块类型：lead 导语卡 / heading 小节标题 / text 段落（支持 **加粗高亮**）/ steps 编号步骤 / flow 流程图
 *           （节点 + 箭头 + 箭头说明）/ legend 图例（徽标 + 名称 + 说明）/ table 表格 / faq 问答 / tip 提示条
 * 组件只负责手册本身：页签行、滚动视口裁剪、滚动条；弹层底板、遮罩、关闭按钮由调用方绘制。
 * 颜色全部走传入的 RulesSkin（来自 UiPalette 或各桌游 Tok / Pal），随主题换肤。
 * 调用方通过 RulesCtx.addHit 登记热区；按下态用 RulesCtx.pressedId 判定。
 */
import { drawIconOn } from './icons.ts';
import { clampN, fillRRon, mixHex, rgba, strokeRRon } from './style.ts';
import type { UiEnv } from './core.ts';

/* ========================================================================== *
 * 数据模型
 * ========================================================================== */

export type RulesTone = 'primary' | 'accent' | 'mint' | 'blue' | 'violet' | 'soft';

export type RulesFlowNode = {
  /** 节点主标题（如「② 竞拍烤炉」） */
  label: string;
  /** 节点说明（1~3 行短句，支持 **加粗**） */
  sub?: string;
  tone?: RulesTone;
  /** 指向下一个节点的箭头说明（如「城市数达标 → 进入阶段 2」） */
  arrow?: string;
};

export type RulesLegendItem = {
  /** 徽标文字（如「煤」「3 分」）；不给则用 icon 或圆点 */
  badge?: string;
  /** 徽标图标名（drawIconOn 支持的名字） */
  icon?: string;
  name: string;
  desc: string;
  tone?: RulesTone;
};

export type RulesBlock =
  | { kind: 'lead'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'steps'; title?: string; items: string[] }
  | { kind: 'flow'; title?: string; nodes: RulesFlowNode[] }
  | { kind: 'legend'; title?: string; items: RulesLegendItem[] }
  | { kind: 'table'; title?: string; cols: string[]; rows: string[][]; colW?: number[]; note?: string }
  | { kind: 'faq'; title?: string; items: { q: string; a: string }[] }
  | { kind: 'tip'; tone?: 'info' | 'good' | 'warn'; text: string };

export type RulesPage = {
  id: string;
  /** 页签短名（2~4 个字，如「流程」「FAQ」） */
  tab: string;
  /** 页内大标题 */
  title: string;
  /** 页内副标题（一句话概括本页） */
  subtitle?: string;
  blocks: RulesBlock[];
};

export type RulesBook = {
  gameId: string;
  title: string;
  pages: RulesPage[];
};

/* ========================================================================== *
 * 绘制上下文与调色
 * ========================================================================== */

export type RulesSkin = {
  isCute: boolean;
  text: string;
  muted: string;
  primary: string;
  primaryDeep: string;
  onPrimary: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  success: string;
  danger: string;
};

export type RulesCtx = {
  c: any;
  /** 设计宽度（390） */
  w: number;
  /** 阴影物理缩放（仅用于轻微投影；可传 1） */
  k: number;
  skin: RulesSkin;
  setFont: (size: number, weight: number, kind?: 'body' | 'display') => void;
  addHit: (id: string, x: number, y: number, w: number, h: number, fn: () => void) => void;
  pressedId?: string | null;
};

/** 从 UiEnv（大厅弹层）构造 RulesCtx */
export function rulesCtxFromUiEnv(env: UiEnv, pressedId?: string | null): RulesCtx {
  const P = env.P;
  return {
    c: env.ctx,
    w: env.w,
    k: env.k,
    skin: {
      isCute: P.isCute,
      text: P.text,
      muted: P.muted,
      primary: P.primary,
      primaryDeep: P.primaryDeep,
      onPrimary: P.onPrimary,
      surface: P.surface,
      surfaceAlt: P.surfaceAlt,
      border: P.creamBorder,
      accent: P.accent,
      success: P.success,
      danger: P.danger,
    },
    setFont: (size, weight, kind) => env.setFont(size, weight, kind),
    addHit: (id, x, y, w, h, fn) => env.addHit(id, x, y, w, h, fn),
    pressedId: pressedId === undefined ? env.pressedId : pressedId,
  };
}

type ToneSet = { bg: string; fg: string; line: string };

function toneOf(skin: RulesSkin, tone?: RulesTone): ToneSet {
  const mk = (col: string, bgPct: number, fgPct: number, linePct: number, deep = false): ToneSet => ({
    bg: mixHex(col, bgPct, skin.surface),
    fg: deep ? skin.primaryDeep : mixHex(col, fgPct, '#000000'),
    line: mixHex(col, linePct, skin.surface),
  });
  switch (tone || 'primary') {
    case 'accent':
      return mk(skin.accent, 24, 56, 46);
    case 'mint':
      return mk(skin.success, 18, 60, 42);
    case 'blue':
      return mk('#5E93D6', 16, 58, 42);
    case 'violet':
      return mk('#8A6FD8', 16, 58, 42);
    case 'soft':
      return { bg: skin.surfaceAlt, fg: mixHex(skin.muted, 78, '#000000'), line: mixHex(skin.muted, 26, skin.surface) };
    default:
      return mk(skin.primary, 12, 58, 34, true);
  }
}

/* ========================================================================== *
 * 富文本折行（**加粗**）
 * ========================================================================== */

export type RichRun = { text: string; bold: boolean };
export type RichLine = { runs: RichRun[]; w: number };

function parseRich(text: string): RichRun[] {
  const parts = String(text == null ? '' : text).split('**');
  const runs: RichRun[] = [];
  for (let i = 0; i < parts.length; i++) if (parts[i]) runs.push({ text: parts[i], bold: i % 2 === 1 });
  return runs;
}

function fontFor(rc: RulesCtx, size: number, weight: number, bold: boolean): void {
  rc.setFont(size, bold ? Math.max(800, weight) : weight);
}

/** 英文/数字等连续字符（不在中间断行） */
const WORD_CHAR = /[A-Za-z0-9_~%+\-./=#]/;
/** 行首禁则字符：不允许出现在行首（紧跟前一行末尾） */
const NO_LINE_START = '，。、；：！？）】》」』”’…·,.;:!?)';

export function wrapRich(rc: RulesCtx, text: string, size: number, weight: number, maxW: number): RichLine[] {
  const c = rc.c;
  const lines: RichLine[] = [];
  const paras = String(text == null ? '' : text).split('\n');
  for (const para of paras) {
    const runs = parseRich(para);
    let line: RichLine = { runs: [], w: 0 };
    const pushLine = (): void => {
      lines.push(line);
      line = { runs: [], w: 0 };
    };
    for (const run of runs) {
      fontFor(rc, size, weight, run.bold);
      const chars = Array.from(run.text);
      let i = 0;
      while (i < chars.length) {
        // 连续英文/数字（含内部 ~ . / % 等）视为一个不可拆的「词」，中文按字断行
        let tok = chars[i];
        if (WORD_CHAR.test(tok)) {
          while (i + 1 < chars.length && WORD_CHAR.test(chars[i + 1])) {
            i += 1;
            tok += chars[i];
          }
        }
        i += 1;
        const cw = c.measureText(tok).width;
        // 行首禁则：句读/后引号不另起一行（允许轻微溢出，跟随上一行）
        const noStart = NO_LINE_START.indexOf(tok.charAt(0)) >= 0;
        if (line.w > 0 && line.w + cw > maxW && !noStart) pushLine();
        const last = line.runs[line.runs.length - 1];
        if (last && last.bold === run.bold) last.text += tok;
        else line.runs.push({ text: tok, bold: run.bold });
        line.w += cw;
      }
    }
    pushLine();
  }
  return lines.length ? lines : [{ runs: [{ text: '', bold: false }], w: 0 }];
}

type RichDrawStyle = {
  size: number;
  weight: number;
  lineH: number;
  color: string;
  boldColor?: string;
  align?: 'left' | 'center';
};

function drawRich(rc: RulesCtx, lines: RichLine[], x: number, yTop: number, o: RichDrawStyle): void {
  const c = rc.c;
  c.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cy = yTop + i * o.lineH + o.lineH / 2;
    let px = o.align === 'center' ? x - line.w / 2 : x;
    for (const run of line.runs) {
      if (!run.text) continue;
      fontFor(rc, o.size, o.weight, run.bold);
      c.fillStyle = run.bold ? o.boldColor || o.color : o.color;
      c.textAlign = 'left';
      c.fillText(run.text, px, cy + 0.3);
      px += c.measureText(run.text).width;
    }
  }
}

/* ========================================================================== *
 * 页签行
 * ========================================================================== */

export type RulesTabsOpts = {
  x: number;
  y: number;
  w: number;
  h?: number;
  labels: string[];
  active: number;
  /** 热区 id 前缀：`${prefix}-${index}` */
  prefix: string;
  onPick?: (index: number) => void;
  gap?: number;
};

/** 横向胶囊页签（均分宽度；文字过长自动省略）；不传 onPick 时仅展示 */
export function drawRulesTabs(rc: RulesCtx, o: RulesTabsOpts): void {
  const c = rc.c;
  const skin = rc.skin;
  const n = o.labels.length;
  if (!n) return;
  const h = o.h || 30;
  const gap = o.gap === undefined ? 6 : o.gap;
  const avail = o.w - gap * (n - 1);
  let font = 11.4;
  let raws: number[] = [];
  let sumRaw = 0;
  for (;;) {
    rc.setFont(font, 800, 'body');
    raws = o.labels.map((t) => c.measureText(t).width + 12);
    sumRaw = raws.reduce((s, v) => s + v, 0);
    if (sumRaw <= avail || font <= 9.2) break;
    font = Math.round((font - 0.3) * 10) / 10;
  }
  const widths = sumRaw <= avail ? raws : o.labels.map(() => avail / n);
  let cx = o.x;
  for (let i = 0; i < n; i++) {
    const cw = widths[i];
    const active = i === o.active;
    const id = `${o.prefix}-${i}`;
    const pressed = !!o.onPick && rc.pressedId === id;
    const yy = o.y + (pressed ? 1.2 : 0);
    if (active) {
      fillRRon(c, cx, yy, cw, h, h / 2, skin.primary);
      strokeRRon(c, cx + 0.8, yy + 0.8, cw - 1.6, h - 1.6, h / 2 - 0.8, rgba('#FFFFFF', 0.5), 1.4);
    } else {
      fillRRon(c, cx, yy, cw, h, h / 2, skin.isCute ? skin.surface : mixHex(skin.primary, 6, skin.surface));
      strokeRRon(c, cx + 0.8, yy + 0.8, cw - 1.6, h - 1.6, h / 2 - 0.8, mixHex(skin.muted, 24, skin.surface), 1.4);
    }
    rc.setFont(font, 800, 'body');
    const label = o.labels[i];
    const maxW = cw - 8;
    let shown = label;
    if (c.measureText(shown).width > maxW) {
      const chars = Array.from(label);
      while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
      shown = `${chars.join('')}…`;
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = active ? skin.onPrimary : mixHex(skin.muted, 74, skin.text);
    c.fillText(shown, cx + cw / 2, yy + h / 2 + 0.3);
    if (o.onPick) {
      const idx = i;
      rc.addHit(id, cx, o.y, cw, h, () => o.onPick && o.onPick(idx));
    }
    cx += cw + gap;
  }
}

/* ========================================================================== *
 * 块布局与绘制
 * ========================================================================== */

type Laid =
  | { kind: 'lead'; h: number; lines: RichLine[] }
  | { kind: 'heading'; h: number; text: string }
  | { kind: 'text'; h: number; lines: RichLine[] }
  | { kind: 'steps'; h: number; title?: string; titleH: number; items: { lines: RichLine[]; h: number }[] }
  | {
      kind: 'flow';
      h: number;
      title?: string;
      titleH: number;
      nodes: { subLines: RichLine[]; h: number; tone: RulesTone }[];
      gaps: number[];
      arrowLabels: (string | undefined)[];
    }
  | {
      kind: 'legend';
      h: number;
      title?: string;
      titleH: number;
      rows: { bw: number; badge: string; icon?: string; tone: RulesTone; descLines: RichLine[]; h: number }[];
    }
  | {
      kind: 'table';
      h: number;
      title?: string;
      titleH: number;
      cols: string[];
      colW: number[];
      headLines: RichLine[][];
      headH: number;
      rows: { cells: RichLine[][]; h: number }[];
      noteLines: RichLine[];
      noteH: number;
    }
  | { kind: 'faq'; h: number; title?: string; titleH: number; items: { qLines: RichLine[]; aLines: RichLine[]; h: number }[] }
  | { kind: 'tip'; h: number; lines: RichLine[]; tone: 'info' | 'good' | 'warn' };

const GAP = 10;
const TITLE_H = 26;
const TIP_GAP = 4;

function layoutBlock(rc: RulesCtx, b: RulesBlock, w: number): Laid {
  const c = rc.c;
  switch (b.kind) {
    case 'lead': {
      const lines = wrapRich(rc, b.text, 12.2, 700, w - 26);
      return { kind: 'lead', lines, h: 22 + lines.length * 19 };
    }
    case 'heading':
      return { kind: 'heading', h: TITLE_H, text: b.text };
    case 'text': {
      const lines = wrapRich(rc, b.text, 11.7, 500, w);
      return { kind: 'text', lines, h: lines.length * 19 + 2 };
    }
    case 'steps': {
      const titleH = b.title ? TITLE_H : 0;
      const items = b.items.map((s) => {
        const lines = wrapRich(rc, s, 11.4, 500, w - 30);
        const h = Math.max(24, lines.length * 17.6);
        return { lines, h };
      });
      const listH = items.reduce((s, it) => s + it.h, 0) + Math.max(0, items.length - 1) * 8;
      return { kind: 'steps', title: b.title, titleH, items, h: titleH + listH + 4 };
    }
    case 'flow': {
      const titleH = b.title ? TITLE_H : 0;
      const nodes = b.nodes.map((n) => {
        const tone: RulesTone = n.tone || 'primary';
        const subLines = n.sub ? wrapRich(rc, n.sub, 10.5, 500, w - 40) : [];
        const h = 12 + 19 + (subLines.length ? 2 + subLines.length * 15.4 : 0) + 11;
        return { subLines, h, tone };
      });
      const gaps: number[] = [];
      const arrowLabels: (string | undefined)[] = [];
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = b.nodes[i].arrow;
        arrowLabels.push(a);
        gaps.push(a ? 32 : 18);
      }
      const total = nodes.reduce((s, n) => s + n.h, 0) + gaps.reduce((s, g) => s + g, 0);
      return { kind: 'flow', title: b.title, titleH, nodes, gaps, arrowLabels, h: titleH + total + 4 };
    }
    case 'legend': {
      const titleH = b.title ? TITLE_H : 0;
      const rows = b.items.map((it) => {
        const tone: RulesTone = it.tone || 'primary';
        const hasIcon = !!it.icon && !it.badge;
        let bw = 0;
        if (hasIcon) {
          bw = 30;
        } else {
          rc.setFont(9.6, 800, 'body');
          const label = it.badge || '·';
          bw = Math.max(30, c.measureText(label).width + 16);
        }
        const descLines = wrapRich(rc, it.desc, 10.6, 500, w - bw - 10);
        const h = Math.max(24, 25 + descLines.length * 15.4) + 8;
        return { bw, badge: it.badge || '', icon: hasIcon ? it.icon : undefined, tone, descLines, h };
      });
      const total = rows.reduce((s, r) => s + r.h, 0);
      return { kind: 'legend', title: b.title, titleH, rows, h: titleH + total + 2 };
    }
    case 'table': {
      const titleH = b.title ? TITLE_H : 0;
      const n = Math.max(1, b.cols.length);
      const fracs = b.colW && b.colW.length === n ? b.colW : b.cols.map(() => 1);
      const fsum = fracs.reduce((s, v) => s + v, 0) || 1;
      const colW = fracs.map((f) => (w * f) / fsum);
      const headCells = b.cols.map((t, i) => wrapRich(rc, t, 10.2, 800, colW[i] - 8));
      const headLinesN = Math.max(...headCells.map((l) => l.length));
      const headH = Math.max(24, headLinesN * 14 + 10);
      const rows = b.rows.map((r) => {
        const cells = r.map((t, i) => wrapRich(rc, String(t == null ? '' : t), 10.4, 700, colW[Math.min(i, n - 1)] - 8));
        const ln = Math.max(1, ...cells.map((l) => l.length));
        return { cells, h: Math.max(26, ln * 14.6 + 10) };
      });
      const noteLines = b.note ? wrapRich(rc, b.note, 10.2, 600, w - 4) : [];
      const noteH = noteLines.length ? 8 + noteLines.length * 15 : 0;
      const total = headH + rows.reduce((s, r) => s + r.h + 2, 0) + noteH;
      return { kind: 'table', title: b.title, titleH, cols: b.cols, colW, headLines: headCells, headH, rows, noteLines, noteH, h: titleH + total + 4 };
    }
    case 'faq': {
      const titleH = b.title ? TITLE_H : 0;
      const items = b.items.map((it) => {
        const qLines = wrapRich(rc, it.q, 11.4, 800, w - 30);
        const aLines = wrapRich(rc, it.a, 10.8, 500, w - 30);
        const h = qLines.length * 17.6 + 6 + aLines.length * 16.4;
        return { qLines, aLines, h };
      });
      const total = items.reduce((s, it) => s + it.h, 0) + Math.max(0, items.length - 1) * 11;
      return { kind: 'faq', title: b.title, titleH, items, h: titleH + total + 4 };
    }
    default: {
      // tip
      const tone = b.tone || 'info';
      const lines = wrapRich(rc, b.text, 11, 700, w - 28);
      return { kind: 'tip', tone, lines, h: 20 + lines.length * 17.4 + 2 };
    }
  }
}

function layoutBlocks(rc: RulesCtx, blocks: RulesBlock[], w: number): Laid[] {
  return blocks.map((b) => layoutBlock(rc, b, w));
}

function totalOf(laid: Laid[]): number {
  let h = 0;
  for (let i = 0; i < laid.length; i++) h += laid[i].h + (i < laid.length - 1 ? GAP : 0);
  return h;
}

function drawSectionTitle(rc: RulesCtx, text: string, x: number, y: number, w: number): void {
  const c = rc.c;
  const skin = rc.skin;
  fillRRon(c, x + 1, y + 7, 3.6, 12, 1.8, skin.primary);
  rc.setFont(12, 800, 'body');
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = mixHex(skin.primary, 56, skin.text);
  c.fillText(text, x + 11, y + 13.4);
  void w;
}

function drawLaid(rc: RulesCtx, l: Laid, x: number, y: number, w: number, block: RulesBlock): void {
  const c = rc.c;
  const skin = rc.skin;
  switch (l.kind) {
    case 'lead': {
      fillRRon(c, x, y, w, l.h, 14, mixHex(skin.primary, 9, skin.surface));
      strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, l.h - 1.6, 13.2, mixHex(skin.primary, 30, skin.surface), 1.4);
      drawRich(rc, l.lines, x + 13, y + 11, {
        size: 12.2,
        weight: 700,
        lineH: 19,
        color: mixHex(skin.text, 92, skin.surface),
        boldColor: skin.primaryDeep,
      });
      break;
    }
    case 'heading': {
      drawSectionTitle(rc, l.text, x, y, w);
      break;
    }
    case 'text': {
      drawRich(rc, l.lines, x, y + 1, { size: 11.7, weight: 500, lineH: 19, color: skin.text, boldColor: skin.primaryDeep });
      break;
    }
    case 'steps': {
      let yy = y;
      if (l.title) {
        drawSectionTitle(rc, l.title, x, yy, w);
        yy += l.titleH;
      }
      for (let i = 0; i < l.items.length; i++) {
        const it = l.items[i];
        const tone = toneOf(skin, 'primary');
        c.beginPath();
        c.arc(x + 11, yy + 11.5, 9.2, 0, Math.PI * 2);
        c.fillStyle = tone.bg;
        c.fill();
        strokeRRon(c, x + 11 - 9.2, yy + 11.5 - 9.2, 18.4, 18.4, 9.2, tone.line, 1.2);
        rc.setFont(9.8, 800, 'body');
        c.fillStyle = tone.fg;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(i + 1), x + 11, yy + 11.9);
        drawRich(rc, it.lines, x + 28, yy + 1, { size: 11.4, weight: 500, lineH: 17.6, color: skin.text, boldColor: skin.primaryDeep });
        yy += it.h + 8;
      }
      break;
    }
    case 'flow': {
      let yy = y;
      if (l.title) {
        drawSectionTitle(rc, l.title, x, yy, w);
        yy += l.titleH;
      }
      const nodes = (block as Extract<RulesBlock, { kind: 'flow' }>).nodes;
      for (let i = 0; i < l.nodes.length; i++) {
        const n = l.nodes[i];
        const tone = toneOf(skin, n.tone);
        fillRRon(c, x, yy, w, n.h, 13, tone.bg);
        strokeRRon(c, x + 0.8, yy + 0.8, w - 1.6, n.h - 1.6, 12.2, tone.line, 1.4);
        fillRRon(c, x + 10, yy + 11, 4, n.h - 22, 2, tone.fg);
        rc.setFont(12, 800, 'body');
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = skin.text;
        c.fillText(nodes[i].label, x + 22, yy + 12 + 9.5);
        if (n.subLines.length) {
          drawRich(rc, n.subLines, x + 22, yy + 33, {
            size: 10.5,
            weight: 500,
            lineH: 15.4,
            color: skin.muted,
            boldColor: mixHex(tone.fg, 82, skin.text),
          });
        }
        yy += n.h;
        if (i < l.nodes.length - 1) {
          const gap = l.gaps[i];
          const cx = x + w / 2;
          const tipY = yy + gap - 6;
          c.save();
          c.strokeStyle = rgba(skin.muted, 0.55);
          c.lineWidth = 1.6;
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(cx, yy + 2);
          c.lineTo(cx, tipY);
          c.stroke();
          c.beginPath();
          c.moveTo(cx - 4.4, tipY - 4.4);
          c.lineTo(cx, tipY);
          c.lineTo(cx + 4.4, tipY - 4.4);
          c.stroke();
          c.restore();
          const arrow = l.arrowLabels[i];
          if (arrow) {
            const toneA = toneOf(skin, 'accent');
            rc.setFont(9.6, 800, 'body');
            const tw = c.measureText(arrow).width;
            const pw = tw + 16;
            const px = cx - pw / 2;
            const py = yy + gap / 2 - 9;
            fillRRon(c, px, py, pw, 18, 9, skin.surface);
            strokeRRon(c, px + 0.7, py + 0.7, pw - 1.4, 16.6, 8.3, toneA.line, 1.2);
            c.fillStyle = toneA.fg;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(arrow, cx, py + 9.3);
          }
          yy += gap;
        }
      }
      break;
    }
    case 'legend': {
      let yy = y;
      if (l.title) {
        drawSectionTitle(rc, l.title, x, yy, w);
        yy += l.titleH;
      }
      const items = (block as Extract<RulesBlock, { kind: 'legend' }>).items;
      for (let i = 0; i < l.rows.length; i++) {
        const r = l.rows[i];
        const tone = toneOf(skin, r.tone);
        // 徽标
        fillRRon(c, x, yy + 2, r.bw, 22, 8, tone.bg);
        strokeRRon(c, x + 0.6, yy + 2.6, r.bw - 1.2, 20.8, 7.4, tone.line, 1.1);
        if (r.icon) {
          drawIconOn(c, r.icon, x + r.bw / 2, yy + 13, 13, tone.fg, false);
        } else {
          rc.setFont(9.6, 800, 'body');
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = tone.fg;
          let bd = r.badge;
          if (c.measureText(bd).width > r.bw - 6) {
            const chars = Array.from(bd);
            while (chars.length > 1 && c.measureText(Array.from(chars.slice(0, -1).join('')).join('')).width > r.bw - 6) chars.pop();
            bd = chars.join('');
          }
          c.fillText(bd, x + r.bw / 2, yy + 13.3);
        }
        // 名称 + 说明
        rc.setFont(11.8, 800, 'body');
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = skin.text;
        c.fillText(items[i].name, x + r.bw + 9, yy + 13);
        drawRich(rc, r.descLines, x + r.bw + 9, yy + 25, {
          size: 10.6,
          weight: 500,
          lineH: 15.4,
          color: skin.muted,
          boldColor: skin.text,
        });
        if (i < l.rows.length - 1) {
          c.save();
          c.strokeStyle = rgba(skin.border, 0.75);
          c.lineWidth = 1;
          c.beginPath();
          const ly = yy + r.h - 4.5;
          c.moveTo(x + 2, ly);
          c.lineTo(x + w - 2, ly);
          c.stroke();
          c.restore();
        }
        yy += r.h;
      }
      break;
    }
    case 'table': {
      let yy = y;
      if (l.title) {
        drawSectionTitle(rc, l.title, x, yy, w);
        yy += l.titleH;
      }
      const drawCells = (cells: RichLine[][], ry: number, rh: number, head: boolean): void => {
        let cx = x;
        for (let i = 0; i < l.colW.length; i++) {
          const ls = cells[i] || [];
          const cellH = ls.length * (head ? 14 : 14.6);
          const ty = ry + (rh - cellH) / 2;
          drawRich(rc, ls, cx + l.colW[i] / 2, ty, {
            size: head ? 10.2 : 10.4,
            weight: head ? 800 : 700,
            lineH: head ? 14 : 14.6,
            color: head ? mixHex(skin.primary, 56, skin.text) : skin.text,
            boldColor: skin.primaryDeep,
            align: 'center',
          });
          cx += l.colW[i];
        }
      };
      // 表头
      fillRRon(c, x, yy, w, l.headH, 9, mixHex(skin.primary, 13, skin.surface));
      drawCells(l.headLines, yy, l.headH, true);
      yy += l.headH + 2;
      for (let ri = 0; ri < l.rows.length; ri++) {
        const row = l.rows[ri];
        if (ri % 2 === 0) fillRRon(c, x, yy, w, row.h, 9, mixHex(skin.primary, 5, skin.surface));
        drawCells(row.cells, yy, row.h, false);
        yy += row.h + 2;
      }
      if (l.noteLines.length) {
        yy += 6;
        drawRich(rc, l.noteLines, x + 2, yy, { size: 10.2, weight: 600, lineH: 15, color: skin.muted, boldColor: skin.text });
      }
      break;
    }
    case 'faq': {
      let yy = y;
      if (l.title) {
        drawSectionTitle(rc, l.title, x, yy, w);
        yy += l.titleH;
      }
      for (let i = 0; i < l.items.length; i++) {
        const it = l.items[i];
        // 问
        const tq = toneOf(skin, 'primary');
        c.beginPath();
        c.arc(x + 10, yy + 9, 8.6, 0, Math.PI * 2);
        c.fillStyle = tq.bg;
        c.fill();
        rc.setFont(9.4, 800, 'body');
        c.fillStyle = tq.fg;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('问', x + 10, yy + 9.4);
        drawRich(rc, it.qLines, x + 24, yy + 0.5, { size: 11.4, weight: 800, lineH: 17.6, color: skin.text, boldColor: skin.primaryDeep });
        const ay = yy + it.qLines.length * 17.6 + 6;
        // 答
        const ta = toneOf(skin, 'accent');
        c.beginPath();
        c.arc(x + 10, ay + 8.5, 8.6, 0, Math.PI * 2);
        c.fillStyle = ta.bg;
        c.fill();
        rc.setFont(9.4, 800, 'body');
        c.fillStyle = ta.fg;
        c.fillText('答', x + 10, ay + 8.9);
        drawRich(rc, it.aLines, x + 24, ay, { size: 10.8, weight: 500, lineH: 16.4, color: mixHex(skin.muted, 40, skin.text), boldColor: skin.text });
        yy += it.h + 11;
      }
      break;
    }
    default: {
      // tip
      const map = {
        info: toneOf(skin, 'accent'),
        good: toneOf(skin, 'mint'),
        warn: toneOf(skin, 'primary'),
      } as const;
      const tone = map[l.tone];
      fillRRon(c, x, y, w, l.h, 13, tone.bg);
      strokeRRon(c, x + 0.8, y + 0.8, w - 1.6, l.h - 1.6, 12.2, tone.line, 1.3);
      fillRRon(c, x + 10, y + 10, 4, l.h - 20, 2, tone.fg);
      drawRich(rc, l.lines, x + 21, y + 9, { size: 11, weight: 700, lineH: 17.4, color: mixHex(skin.text, 94, tone.bg), boldColor: tone.fg });
      break;
    }
  }
  void TIP_GAP;
}

/* ========================================================================== *
 * 手册页布局与绘制
 * ========================================================================== */

export type RulesPageLayout = {
  title: string;
  subtitle?: string;
  titleH: number;
  laid: Laid[];
  blocksH: number;
  contentH: number;
};

/** 计算单页布局（不绘制），供测试 / 预计算最大滚动量 */
export function layoutRulesPage(rc: RulesCtx, page: RulesPage, w: number, showPageTitle = true): RulesPageLayout {
  const titleH = showPageTitle ? (page.subtitle ? 46 : 30) : 0;
  const laid = layoutBlocks(rc, page.blocks, w);
  const blocksH = totalOf(laid);
  return { title: page.title, subtitle: page.subtitle, titleH, laid, blocksH, contentH: titleH + blocksH + 10 };
}

export type RulesBookOpts = {
  book: RulesBook;
  page: number;
  /** 内容/页签左边界 */
  x: number;
  w: number;
  /** 页签行顶部（showTabs 为 false 时忽略） */
  tabY: number;
  tabH?: number;
  /** 滚动视口 */
  viewTop: number;
  viewH: number;
  scroll: number;
  showTabs?: boolean;
  showPageTitle?: boolean;
  /** 页签热区 id 前缀（默认 'rb' → 'rb-0'…） */
  prefix?: string;
  onPage?: (index: number) => void;
  /** 右侧滚动条（默认 true） */
  scrollbar?: boolean;
};

export type RulesBookResult = { maxScroll: number; contentH: number; viewH: number; page: number };

/** 绘制手册：页签行 + 裁剪滚动内容 + 滚动条 */
export function drawRulesBook(rc: RulesCtx, o: RulesBookOpts): RulesBookResult {
  const c = rc.c;
  const skin = rc.skin;
  const pages = o.book.pages;
  const pageIdx = Math.max(0, Math.min(pages.length - 1, o.page || 0));
  const prefix = o.prefix || 'rb';
  const showTabs = o.showTabs !== false && pages.length > 1;
  if (showTabs) {
    drawRulesTabs(rc, {
      x: o.x,
      y: o.tabY,
      w: o.w,
      h: o.tabH || 30,
      labels: pages.map((p) => p.tab),
      active: pageIdx,
      prefix: `${prefix}-tab`,
      onPick: o.onPage,
    });
  }
  const page = pages[pageIdx];
  const showTitle = o.showPageTitle !== false;
  const layout = layoutRulesPage(rc, page, o.w, showTitle);
  const viewH = Math.max(10, o.viewH);
  const maxScroll = Math.max(0, layout.contentH - viewH);
  const scroll = clampN(o.scroll, 0, maxScroll);

  c.save();
  c.beginPath();
  c.rect(o.x - 4, o.viewTop, o.w + 8, viewH);
  c.clip();
  c.translate(0, -scroll);
  let yy = o.viewTop;
  if (showTitle) {
    rc.setFont(14.6, 800, 'body');
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = skin.text;
    c.fillText(page.title, o.x, yy + 14);
    yy += 30;
    if (page.subtitle) {
      rc.setFont(10.6, 600, 'body');
      c.fillStyle = skin.muted;
      c.fillText(page.subtitle, o.x, yy + 6);
      yy += 16;
    }
  }
  const blocks = page.blocks;
  for (let i = 0; i < layout.laid.length; i++) {
    drawLaid(rc, layout.laid[i], o.x, yy, o.w, blocks[i]);
    yy += layout.laid[i].h + (i < layout.laid.length - 1 ? GAP : 0);
  }
  c.restore();

  if (maxScroll > 0 && o.scrollbar !== false) {
    const trackX = o.x + o.w + 6;
    const trackY = o.viewTop + 2;
    const trackH = viewH - 4;
    const thumbH = Math.max(26, trackH * (viewH / layout.contentH));
    const thumbY = trackY + (trackH - thumbH) * (scroll / maxScroll);
    fillRRon(c, trackX, trackY, 3, trackH, 1.5, rgba(skin.muted, 0.16));
    fillRRon(c, trackX, thumbY, 3, thumbH, 1.5, rgba(skin.muted, 0.42));
  }
  return { maxScroll, contentH: layout.contentH, viewH, page: pageIdx };
}
