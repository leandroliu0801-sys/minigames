/**
 * S3 · Canvas UI 组件库 —— ScrollView 滚动状态机（纵/横两轴复用）
 *
 * 纯状态机（不碰 Canvas）：拖拽跟随 + 越界阻尼（0.35）+ 释放惯性（按 16ms 衰减）+ 越界回弹 + 平滑定位。
 * 纵向整页滚动与横向胶囊行各自持有一个 ScrollState，由 gallery.ts 的指针状态机驱动。
 */
import { clampN } from './style.ts';

export type ScrollState = {
  /** 当前滚动偏移（px，向下/向右为正） */
  offset: number;
  min: number;
  max: number;
  /** 惯性速度（px/ms，正值 = 继续向尾部滚） */
  velocity: number;
  dragging: boolean;
  dragStartPos: number;
  dragStartOffset: number;
  /** 最近 ~90ms 的指针采样，用于释放时估算速度 */
  samples: { t: number; pos: number }[];
  glide: { from: number; to: number; t0: number; dur: number } | null;
};

export function createScrollState(): ScrollState {
  return {
    offset: 0,
    min: 0,
    max: 0,
    velocity: 0,
    dragging: false,
    dragStartPos: 0,
    dragStartOffset: 0,
    samples: [],
    glide: null,
  };
}

/** 更新可滚动范围；非拖拽状态（含回弹中）由 step 负责收尾，这里仅在非拖拽时夹紧越界 */
export function scrollSetBounds(s: ScrollState, max: number): void {
  s.max = Math.max(0, max);
  if (!s.dragging) {
    if (s.offset > s.max && !s.glide) s.offset = s.max;
    if (s.offset < s.min) s.offset = s.min;
  }
}

export function scrollBeginDrag(s: ScrollState, pos: number, now: number): void {
  s.dragging = true;
  s.glide = null;
  s.velocity = 0;
  s.dragStartPos = pos;
  s.dragStartOffset = s.offset;
  s.samples = [{ t: now, pos }];
}

/** 拖拽跟随：原始位移 = 起点偏移 - (指针对尾轴位移)；越界部分乘 0.35 阻尼 */
export function scrollDrag(s: ScrollState, pos: number, now: number): void {
  const raw = s.dragStartOffset - (pos - s.dragStartPos);
  if (raw < s.min) s.offset = s.min + (raw - s.min) * 0.35;
  else if (raw > s.max) s.offset = s.max + (raw - s.max) * 0.35;
  else s.offset = raw;
  s.samples.push({ t: now, pos });
  while (s.samples.length > 2 && now - s.samples[0].t > 90) s.samples.shift();
}

/** 释放：按最近 ~90ms 采样估算速度并进入惯性阶段（越界时 step 会先回弹） */
export function scrollEndDrag(s: ScrollState, now: number): void {
  s.dragging = false;
  const last = s.samples[s.samples.length - 1];
  const first = s.samples[0];
  let v = 0;
  if (last && first && s.samples.length >= 2 && now - last.t < 80 && last.t - first.t > 4) {
    // 手指向上划（pos 减小）→ offset 增大
    v = -(last.pos - first.pos) / (last.t - first.t);
  }
  s.velocity = clampN(v, -2.8, 2.8);
  s.samples = [];
}

/** 平滑滚动到目标偏移（键盘唤起时把输入框滚到可见区等） */
export function scrollGlideTo(s: ScrollState, target: number, now: number, dur = 240): void {
  const to = clampN(target, s.min, s.max);
  if (Math.abs(to - s.offset) < 0.5) return;
  s.glide = { from: s.offset, to, t0: now, dur };
  s.velocity = 0;
}

/** 每帧推进（dt 为毫秒） */
export function scrollStep(s: ScrollState, dt: number, now: number): void {
  if (s.dragging) return;
  const k = Math.max(0.5, dt / 16);
  if (s.glide) {
    const g = s.glide;
    const u = clampN((now - g.t0) / g.dur, 0, 1);
    const e = 1 - Math.pow(1 - u, 3);
    s.offset = g.from + (g.to - g.from) * e;
    if (u >= 1) {
      s.offset = g.to;
      s.glide = null;
    }
    return;
  }
  // 越界回弹（拖拽松手时超出边界 / 惯性撞界后）
  if (s.offset < s.min || s.offset > s.max) {
    const bound = s.offset < s.min ? s.min : s.max;
    s.offset = bound + (s.offset - bound) * Math.pow(0.8, k);
    s.velocity *= Math.pow(0.86, k);
    if (Math.abs(s.offset - bound) < 0.3) {
      s.offset = bound;
      s.velocity = 0;
    }
    return;
  }
  // 惯性
  if (Math.abs(s.velocity) > 0.01) {
    s.offset += s.velocity * dt;
    s.velocity *= Math.pow(0.945, k);
    if (s.offset < s.min) {
      s.offset = s.min;
      s.velocity = 0;
    } else if (s.offset > s.max) {
      s.offset = s.max;
      s.velocity = 0;
    }
    if (Math.abs(s.velocity) < 0.015) s.velocity = 0;
  }
}
