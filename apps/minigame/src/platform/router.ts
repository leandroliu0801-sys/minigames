/**
 * S3 · Canvas UI 组件库 —— 页面骨架（ScreenRouter 页面栈）
 *
 * 极简 immediate-mode 页面栈：每个 Screen 自己负责 render(env) 与指针/键盘事件；
 * 路由只维护栈、把事件转发给栈顶页面，并在栈空时通知宿主（main.ts 回大厅）。
 */
import type { UiEnv, UiHit } from './core.ts';

export type Screen = {
  id: string;
  onEnter?(): void;
  onExit?(): void;
  /** 每帧更新（动画/惯性/toast 计时等） */
  update?(dt: number): void;
  render(env: UiEnv): void;
  onPointerDown?(x: number, y: number): void;
  onPointerMove?(x: number, y: number): void;
  onPointerUp?(x: number, y: number): void;
  onPointerCancel?(): void;
  onKeyInput?(value: string): void;
  onKeyConfirm?(value: string): void;
  onKeyComplete?(): void;
};

/** 命中测试：后登记的热区优先（视觉上更靠上的元素后画） */
export function hitAt(hits: UiHit[], x: number, y: number): UiHit | null {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (h.disabled) continue;
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

export class ScreenRouter {
  private stack: Screen[] = [];
  private readonly onChange?: () => void;

  constructor(onChange?: () => void) {
    this.onChange = onChange;
  }

  get depth(): number {
    return this.stack.length;
  }

  current(): Screen | undefined {
    return this.stack[this.stack.length - 1];
  }

  push(screen: Screen): void {
    this.stack.push(screen);
    if (screen.onEnter) screen.onEnter();
    if (this.onChange) this.onChange();
  }

  pop(): Screen | undefined {
    const top = this.stack.pop();
    if (top && top.onExit) top.onExit();
    if (this.onChange) this.onChange();
    return top;
  }

  replace(screen: Screen): void {
    const old = this.stack.pop();
    if (old && old.onExit) old.onExit();
    this.stack.push(screen);
    if (screen.onEnter) screen.onEnter();
    if (this.onChange) this.onChange();
  }

  reset(): void {
    while (this.stack.length) {
      const s = this.stack.pop();
      if (s && s.onExit) s.onExit();
    }
    if (this.onChange) this.onChange();
  }

  render(env: UiEnv): void {
    const cur = this.current();
    if (cur) cur.render(env);
  }

  update(dt: number): void {
    const cur = this.current();
    if (cur && cur.update) cur.update(dt);
  }

  pointerDown(x: number, y: number): void {
    const cur = this.current();
    if (cur && cur.onPointerDown) cur.onPointerDown(x, y);
  }

  pointerMove(x: number, y: number): void {
    const cur = this.current();
    if (cur && cur.onPointerMove) cur.onPointerMove(x, y);
  }

  pointerUp(x: number, y: number): void {
    const cur = this.current();
    if (cur && cur.onPointerUp) cur.onPointerUp(x, y);
  }

  pointerCancel(): void {
    const cur = this.current();
    if (cur && cur.onPointerCancel) cur.onPointerCancel();
  }

  keyInput(value: string): void {
    const cur = this.current();
    if (cur && cur.onKeyInput) cur.onKeyInput(value);
  }

  keyConfirm(value: string): void {
    const cur = this.current();
    if (cur && cur.onKeyConfirm) cur.onKeyConfirm(value);
  }

  keyComplete(): void {
    const cur = this.current();
    if (cur && cur.onKeyComplete) cur.onKeyComplete();
  }
}
