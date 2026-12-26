/**
 * S2 主题运行时回归测试（tools/test 下被根 vitest 收录）
 * 覆盖：两套主题 tokens/标题/封面切换、t() 参数插值与缺省回退、asset() 资源解析、未知主题回退默认主题并告警。
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  asset,
  currentTheme,
  getThemeRuntime,
  listThemes,
  nextThemeId,
  setCurrentGame,
  setTheme,
  t,
  themeWarnLog,
} from '../../apps/minigame/src/theme/index.ts';

let warnSpy: ReturnType<typeof vi.spyOn>;

beforeAll(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  setTheme('cat_patisserie');
  setCurrentGame('gems_core');
});

afterAll(() => {
  setTheme('cat_patisserie');
  setCurrentGame('gems_core');
  warnSpy.mockRestore();
});

describe('S2 主题运行时', () => {
  it('默认主题 cat_patisserie：tokens / 封面 / 5 个玩法标题与 meta 来自 manifest+packs', () => {
    const rt = getThemeRuntime('cat_patisserie');
    expect(rt.themeId).toBe('cat_patisserie');
    expect(rt.name).toBe('喵喵甜品屋');
    expect(rt.styleLabel).toBe('软萌手绘');
    expect(rt.primary).toBe('#FF8FA3');
    expect(rt.surface).toBe('#FFFDF9');
    expect(rt.text).toBe('#5B4636');
    expect(rt.radius).toEqual({ sm: 12, md: 18, lg: 26, pill: 999 });
    expect(rt.bgStops.map((s) => s.color)).toEqual(['#FFF7EC', '#FFE6EE', '#FFE9D6']);
    expect(rt.fontDisplay).toContain('YouYuan');
    expect(rt.cover).toBe('images/cover_cat_patisserie.jpg');
    expect(rt.shadow.card[0].inset).toBe(false);
    expect(rt.fallbacks).toEqual([]);

    expect(rt.games.map((g) => g.gameId)).toEqual(['gems_core', 'grid_core', 'habitat_core', 'island_core', 'gizmos_core']);
    expect(rt.games.map((g) => g.title)).toEqual(['喵喵甜品屋', '糖果工坊', '喵喵林间', '喵喵庄园', '爆珠糖屋']);
    expect(rt.games[2].meta).toEqual(['2-4 人', '约 30～45 分钟', '生态拼图']);
    // S8：gizmos_core 已有 pack（hasPack=true）；喵喵甜品屋未单独提供该玩法品牌封面，封面回退主题封面
    expect(rt.games[4].hasPack).toBe(true);
    expect(rt.games[4].cover).toBe('images/cover_cat_patisserie.jpg');
  });

  it('切换到 classic_grid：颜色 / 圆角 / 字体 / 阴影 / 封面 / 标题文案同时变', () => {
    const rt = setTheme('classic_grid');
    expect(rt.themeId).toBe('classic_grid');
    expect(currentTheme().themeId).toBe('classic_grid');
    expect(rt.primary).toBe('#a93c2c');
    expect(rt.text).toBe('#33261a');
    expect(rt.onPrimary).toBe('#fff2d8');
    expect(rt.radius).toEqual({ sm: 8, md: 11, lg: 15, pill: 999 });
    expect(rt.fontBody).toContain('Noto Serif SC');
    expect(rt.cover).toBe('images/cover_classic_grid.jpg');
    expect(rt.bgStops.map((s) => s.color)).toEqual(['#f6ead0', '#f0e1c0', '#e7d4ad']);
    // classic 的 shadow.card 是 inset 双层描边 + 小投影
    expect(rt.shadow.card.some((l) => l.inset)).toBe(true);
    expect(rt.border.card).toEqual({ width: 2, style: 'solid', color: '#7a4d28' });

    // 标题随主题变
    expect(t('game.title')).toBe('璀璨宝石');
    // 璀璨宝石有专属品牌文案与品牌封面（不得借用经典主题封面/《电力公司》tagline）
    expect(t('game.tagline')).toBe('收集宝石、购买宝石卡、赢得贵族青睐');
    expect(asset('cover', { gameId: 'gems_core' })).toBe('images/cover_classic_grid_gems_core.jpg');
    setCurrentGame('habitat_core');
    expect(currentTheme().games.find((g) => g.gameId === 'habitat_core')!.title).toBe('自然和弦');
    expect(t('game.title')).toBe('自然和弦');
    expect(t('game.tagline')).toBe('采集地形、拼出栖息地、记录物种见闻');
    expect(asset('cover', { gameId: 'habitat_core' })).toBe('images/cover_classic_grid_habitat_core.jpg');
    expect(asset('cover', { gameId: 'grid_core' })).toBe('images/cover_classic_grid_grid_core.jpg');

    setCurrentGame('gizmos_core');
    expect(t('game.title')).toBe('爆珠发明');
    setCurrentGame('gems_core');
  });

  it('大厅玩法卡片副标题各不相同；经典主题 5 个玩法用原版名称（璀璨宝石 / 电力公司 / 自然和弦 / 波多黎各 / 爆珠发明）', () => {
    // 猫主题：5 个玩法各有自己的 brand.tagline，不再都借用主题 tagline「和猫猫一起烘焙美味星！」
    const cat = setTheme('cat_patisserie');
    const catSubs = cat.games.map((g) => g.sub);
    expect(catSubs).toEqual([
      '收集甜点、烘焙甜品卡、赢得美食家青睐',
      '竞拍烤炉、囤积糖料、点亮甜品镇',
      '收集地形点心、拼出小窝、记录动物见闻',
      '种甜品田、开小镇店铺、装船赚奶油星',
      '连锁爆珠，甜蜜加倍',
    ]);
    expect(new Set(catSubs).size).toBe(5);
    expect(catSubs.every((s) => s !== '和猫猫一起烘焙美味星！')).toBe(true);

    // 经典主题：玩法名回到原版名称；副标题同样各不相同
    const classic = setTheme('classic_grid');
    expect(classic.games.map((g) => g.title)).toEqual(['璀璨宝石', '电力公司', '自然和弦', '波多黎各', '爆珠发明']);
    expect(new Set(classic.games.map((g) => g.sub)).size).toBe(5);

    setTheme('cat_patisserie');
    setCurrentGame('gems_core');
  });

  it('t(key, params)：{n} 插值与 pack 词汇；缺 key 回退默认主题 / 基础文案后仍返回字符串', () => {
    setTheme('cat_patisserie');
    setCurrentGame('habitat_core');
    expect(t('lobby.meta', { n: '2-4' })).toBe('2-4 人 · 约 30～45 分钟');
    expect(t('lobby.themes')).toBe('主题');
    expect(t('theme.name')).toBe('喵喵甜品屋');
    expect(t('game.title')).toBe('喵喵林间');

    // 完全未知的 key：告警并返回 key 本身（不返回 undefined、不白屏）
    const before = themeWarnLog.length;
    expect(t('no.such.key')).toBe('no.such.key');
    expect(themeWarnLog.length).toBeGreaterThan(before);
    expect(warnSpy).toHaveBeenCalled();
    setCurrentGame('gems_core');
  });

  it('未知主题 / 未声明资源：打印告警并回退默认主题，不抛错', () => {
    const rt = setTheme('theme_not_exist');
    expect(rt.themeId).toBe('cat_patisserie');
    expect(currentTheme().themeId).toBe('cat_patisserie');
    expect(rt.cover).toBe('images/cover_cat_patisserie.jpg');
    expect(themeWarnLog.some((m) => m.includes('theme_not_exist'))).toBe(true);

    const before = themeWarnLog.length;
    expect(asset('missing_asset_key')).toBe('images/cover_cat_patisserie.jpg');
    expect(themeWarnLog.length).toBeGreaterThan(before);
  });

  it('主题循环：listThemes 2 套、nextThemeId 在喵喵甜品屋 ↔ 经典主题之间切换', () => {
    expect(listThemes().map((x) => x.themeId)).toEqual(['cat_patisserie', 'classic_grid']);
    expect(nextThemeId('cat_patisserie')).toBe('classic_grid');
    expect(nextThemeId('classic_grid')).toBe('cat_patisserie');
  });
});
