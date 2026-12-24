/**
 * S3 Canvas UI 组件库回归测试
 * 覆盖：ScrollView 状态机（拖拽跟手 / 越界阻尼 / 释放惯性 / 越界回弹 / 平滑定位 / 边界夹紧）、
 * 主题驱动调色板（UiPalette 由 tokens 派生、按 themeId 缓存、两主题换肤口径：圆角 / 遮罩 / 禁用态 / 主色）。
 */
import { describe, expect, it } from 'vitest';
import { getThemeRuntime } from '../../apps/minigame/src/theme/index.ts';
import { buildUiPalette, getUiPalette, mixHex, rgba } from '../../apps/minigame/src/platform/style.ts';
import {
  createScrollState,
  scrollBeginDrag,
  scrollDrag,
  scrollEndDrag,
  scrollGlideTo,
  scrollSetBounds,
  scrollStep,
} from '../../apps/minigame/src/platform/scroll.ts';

describe('S3 ScrollView 滚动状态机', () => {
  it('拖拽跟手：offset = 起点偏移 -（指针对尾轴位移）', () => {
    const s = createScrollState();
    scrollSetBounds(s, 500);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 400, 16);
    expect(s.offset).toBe(200);
    scrollDrag(s, 250, 32);
    expect(s.offset).toBe(350);
  });

  it('越界阻尼：超出可滚动范围部分按 0.35 折减', () => {
    const s = createScrollState();
    scrollSetBounds(s, 500);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 0, 16); // 原始位移 600，边界 500 → 越界 100
    expect(s.offset).toBeCloseTo(535, 6);
    s.offset = 0;
    scrollBeginDrag(s, 100, 20);
    scrollDrag(s, 300, 36); // 负向越界 200 → -200 * 0.35 = -70
    expect(s.offset).toBeCloseTo(-70, 6);
  });

  it('释放惯性：速度按采样估算并随步进衰减，撞界夹紧归零', () => {
    const s = createScrollState();
    scrollSetBounds(s, 400);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 500, 16);
    scrollDrag(s, 420, 32);
    scrollEndDrag(s, 40);
    expect(s.velocity).toBeCloseTo(2.8, 5); // 5 px/ms 被夹到 2.8
    expect(s.dragging).toBe(false);
    const o0 = s.offset;
    scrollStep(s, 16, 56);
    expect(s.offset).toBeGreaterThan(o0);
    let guard = 0;
    while (s.velocity > 0 && guard++ < 400) scrollStep(s, 16, 72 + guard * 16);
    expect(s.offset).toBe(400); // 撞到上界停住
    expect(s.velocity).toBe(0);
  });

  it('慢速释放（采样间隔过长）不产生惯性', () => {
    const s = createScrollState();
    scrollSetBounds(s, 800);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 520, 16);
    scrollEndDrag(s, 140); // 距最后一次采样 124ms > 80ms
    expect(s.velocity).toBe(0);
  });

  it('越界松手后回弹收敛到边界', () => {
    const s = createScrollState();
    scrollSetBounds(s, 500);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 0, 16); // offset ≈ 535
    scrollEndDrag(s, 40);
    expect(s.offset).toBeGreaterThan(500);
    for (let i = 1; i <= 80; i++) scrollStep(s, 16, 48 + i * 16);
    expect(s.offset).toBe(500);
    expect(s.velocity).toBe(0);
  });

  it('scrollGlideTo：目标夹在 [min,max] 内并缓动到位（键盘唤起时输入框归位用）', () => {
    const s = createScrollState();
    scrollSetBounds(s, 300);
    scrollGlideTo(s, 900, 0, 240); // 越界目标 → 夹到 300
    scrollStep(s, 16, 120);
    expect(s.offset).toBeGreaterThan(0);
    expect(s.offset).toBeLessThan(300);
    scrollStep(s, 16, 240);
    expect(s.offset).toBe(300);
    expect(s.glide).toBeNull();
    scrollGlideTo(s, -50, 300, 200); // 负向目标 → 夹到 0
    scrollStep(s, 16, 600);
    expect(s.offset).toBe(0);
  });

  it('scrollSetBounds：非拖拽（含回弹外溢）时夹紧，拖拽中不打断越界阻尼', () => {
    const s = createScrollState();
    scrollSetBounds(s, 500);
    s.offset = 600;
    scrollSetBounds(s, 500);
    expect(s.offset).toBe(500);
    scrollBeginDrag(s, 600, 0);
    scrollDrag(s, 0, 16);
    expect(s.offset).toBeGreaterThan(500);
    scrollSetBounds(s, 500);
    expect(s.offset).toBeGreaterThan(500); // 拖拽中不夹紧
  });
});

describe('S3 主题驱动调色板（组件库换肤口径）', () => {
  it('喵喵甜品屋（软萌）：圆角 / 主色 / 禁用态 / 遮罩 / Toast 全部由 tokens 派生', () => {
    const t = getThemeRuntime('cat_patisserie');
    const P = buildUiPalette(t);
    expect(P.isCute).toBe(true);
    expect(P.themeId).toBe('cat_patisserie');
    expect(P.primary).toBe('#FF8FA3');
    expect(P.onPrimary).toBe('#FFFFFF');
    expect(P.rSm).toBe(12);
    expect(P.rMd).toBe(18);
    expect(P.rLg).toBe(26);
    expect(P.rCard).toBe(32);
    expect(P.rChip).toBe(18);
    // style-contract：disabled = textMuted 16% mix surface，文字 textMuted，无投影
    expect(P.disabledBg).toBe(mixHex(t.textMuted, 16, t.surface));
    expect(P.disabledText).toBe(t.textMuted);
    // overlay-scrim = rgba(text, 0.45)
    expect(P.scrim).toBe(rgba(t.text, 0.45));
    expect(P.toastText).toBe('#FFFDF9');
    expect(P.text).toBe('#5B4636');
    expect(P.muted).toBe('#9C8878');
    expect(P.bg.length).toBe(4);
    expect(P.blobK).toBe(1);
  });

  it('经典主题（复古奇幻）：同一套组件换肤为圆角 8/11/15、主题主色与遮罩', () => {
    const t = getThemeRuntime('classic_grid');
    const P = buildUiPalette(t);
    expect(P.isCute).toBe(false);
    expect(P.primary).toBe('#a93c2c');
    expect(P.onPrimary).toBe('#fff2d8');
    expect(P.rSm).toBe(8);
    expect(P.rMd).toBe(11);
    expect(P.rLg).toBe(15);
    expect(P.rCard).toBe(21);
    expect(P.rChip).toBe(11);
    expect(P.disabledBg).toBe(mixHex(t.textMuted, 16, t.surface));
    expect(P.disabledText).toBe(t.textMuted);
    expect(P.scrim).toBe(rgba(t.text, 0.45));
    expect(P.blobK).toBe(0.45);
    expect(P.bg.map((s) => s.color)).toEqual(t.bgStops.map((s) => s.color));
  });

  it('getUiPalette 按 themeId 缓存：同一主题返回同一对象，两主题对象不同', () => {
    const cat = getThemeRuntime('cat_patisserie');
    const classic = getThemeRuntime('classic_grid');
    const a = getUiPalette(cat);
    const b = getUiPalette(cat);
    const c = getUiPalette(classic);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(a.themeId).toBe('cat_patisserie');
    expect(c.themeId).toBe('classic_grid');
  });
});
