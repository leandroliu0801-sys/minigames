/**
 * S3 · Canvas UI 组件库 —— 绘制环境（UiEnv）
 *
 * 每帧由页面构建一次并传给组件：上下文、视口安全区、当前主题与派生调色板、字体、点击热区收集、
 * 以及滚动/嵌套绘制用的临时偏移（ox/oy）与裁剪辅助。
 */
import type { ThemeRuntime } from '../theme/index.ts';
import type { UiPalette } from './style.ts';

/** 组件点击热区（逻辑像素，已包含滚动偏移） */
export type UiHit = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  action: () => void;
  /** 为 true 时在当前帧不可点（如 disabled 控件不登记热区则无需此字段） */
  disabled?: boolean;
};

export type UiFontKind = 'display' | 'body';

export type UiEnv = {
  ctx: any;
  w: number;
  h: number;
  dpr: number;
  /** 状态栏/刘海高度（logical px） */
  safeTop: number;
  /** Home 条高度（logical px） */
  safeBottom: number;
  /** 右侧为微信胶囊让出的宽度（无胶囊时 0） */
  capsuleRight: number;
  theme: ThemeRuntime;
  P: UiPalette;
  /** 阴影物理缩放系数（Canvas 阴影不受 CTM 影响，需手动乘 dpr/缩放） */
  k: number;
  /** 当前时间（ms，用于光标闪烁、loading 旋转、Toast 淡出等动画） */
  now: number;
  /** 当前按下的控件 id（按压反馈：下移 2px / 收下唇） */
  pressedId: string | null;
  /** 本帧收集到的热区（组件通过 addHit 登记） */
  hits: UiHit[];
  /** 滚动/嵌套绘制临时偏移（addHit 时会加到坐标上） */
  ox: number;
  oy: number;
  addHit(id: string, x: number, y: number, w: number, h: number, action: () => void): void;
  /** 设置字体：display = 主题标题/按钮（软萌主题走站酷快乐体，经典主题走楷体），body = 正文字体 */
  setFont(size: number, weight: number, kind?: UiFontKind): void;
  measure(text: string): number;
  /** 在圆角矩形区域内裁剪绘制 */
  clipRR(x: number, y: number, w: number, h: number, r: number, fn: () => void): void;
  /** 平移坐标系绘制（同时维护热区偏移），用于 ScrollView 内容 */
  translate(ox: number, oy: number, fn: () => void): void;
  /** 仅设置热区偏移而不平移 Canvas（ScrollView 内部自行 translate 时用） */
  withOffset(ox: number, oy: number, fn: () => void): void;
};

export type UiDispose = () => void;
