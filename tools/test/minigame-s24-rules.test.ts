/**
 * S24 统一规则手册回归测试
 * 覆盖：五款游戏两套主题的「30 秒看懂」速览数据、电力公司/波多黎各 6 页完整手册结构、
 * 组件绘制（页签热区 / 滚动量 / 裁剪平移）与大厅文案键。
 */
import { describe, expect, it } from 'vitest';
import {
  RULES_GAME_KEYS,
  fullRulesFor,
  hasFullRules,
  quickRulesFor,
  rulesGameKeyOf,
  rulesModeOf,
  type RulesMode,
} from '../../apps/minigame/src/platform/rules-data.ts';
import { drawRulesBook, layoutRulesPage, wrapRich, type RulesBlock, type RulesCtx } from '../../apps/minigame/src/platform/rules-book.ts';
import { t } from '../../apps/minigame/src/theme/index.ts';

const MODES: RulesMode[] = ['cat', 'classic'];
const GAME_TITLES: Record<string, Record<RulesMode, string>> = {
  gems: { cat: '喵喵甜品屋', classic: '璀璨宝石' },
  gizmos: { cat: '爆珠糖屋', classic: '爆珠发明' },
  grid: { cat: '糖果工坊', classic: '电力公司' },
  island: { cat: '喵喵庄园', classic: '波多黎各' },
  habitat: { cat: '喵喵林间', classic: '自然和弦' },
};

function fakeCtx(): any {
  const noop = () => {};
  return {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineWidth: 1,
    globalAlpha: 1,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    rect: noop,
    clip: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    roundRect: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    ellipse: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s: string) => ({ width: String(s).length * 10 }),
  };
}

function mkRc(): { rc: RulesCtx; hits: Array<{ id: string; y: number }>; c: any } {
  const c = fakeCtx();
  const hits: Array<{ id: string; y: number }> = [];
  const rc: RulesCtx = {
    c,
    w: 390,
    k: 1,
    skin: {
      isCute: true,
      text: '#2C1E12',
      muted: '#8A7458',
      primary: '#F8A6BC',
      primaryDeep: '#E0577A',
      onPrimary: '#FFFFFF',
      surface: '#FFFCF4',
      surfaceAlt: '#FFF3E8',
      border: '#E3CBA8',
      accent: '#F9D070',
      success: '#4CAF50',
      danger: '#E53935',
    },
    setFont: (size, weight) => {
      c.font = `${weight} ${size}px sans-serif`;
    },
    addHit: (id, _x, y) => {
      hits.push({ id, y });
    },
    pressedId: null,
  };
  return { rc, hits, c };
}

function blocksOf(kind: RulesBlock['kind'], blocks: RulesBlock[]): RulesBlock[] {
  return blocks.filter((b) => b.kind === kind);
}

function textOfBook(gameId: string, mode: RulesMode, full: boolean): string {
  const b = full ? fullRulesFor(gameId, mode) : quickRulesFor(gameId, mode);
  return JSON.stringify(b);
}

describe('S24 规则数据：五款速览', () => {
  it('每款两种主题都有 1 页有效速览，标题含主题名与「30 秒看懂」', () => {
    for (const key of RULES_GAME_KEYS) {
      for (const mode of MODES) {
        const book = quickRulesFor(key, mode);
        expect(book.pages.length).toBe(1);
        expect(book.title).toBe(GAME_TITLES[key][mode]);
        const pg = book.pages[0];
        expect(pg.title).toContain(GAME_TITLES[key][mode]);
        expect(pg.title).toContain('30 秒看懂');
        expect(pg.blocks.length).toBeGreaterThanOrEqual(3);
        expect(blocksOf('flow', pg.blocks).length).toBeGreaterThanOrEqual(1);
        const raw = JSON.stringify(book);
        expect(raw).not.toContain('undefined');
        expect(raw).not.toContain('${');
      }
    }
  });

  it('两套主题文案有区分（猫主题 / 经典主题不串词）', () => {
    const picks: Array<[string, string, string]> = [
      ['gems', '美食家', '贵族'],
      ['grid', '烤炉', '电厂'],
      ['island', '帮工', '殖民者'],
    ];
    for (const [key, catWord, classicWord] of picks) {
      const cat = textOfBook(key, 'cat', false);
      const classic = textOfBook(key, 'classic', false);
      expect(cat).toContain(catWord);
      expect(classic).toContain(classicWord);
    }
  });

  it('rulesModeOf / rulesGameKeyOf 归一化', () => {
    expect(rulesModeOf('classic_grid')).toBe('classic');
    expect(rulesModeOf('cat_patisserie')).toBe('cat');
    expect(rulesModeOf(undefined)).toBe('cat');
    expect(rulesGameKeyOf('grid_core')).toBe('grid');
    expect(rulesGameKeyOf('island_core')).toBe('island');
    expect(rulesGameKeyOf('unknown')).toBe('gems');
  });
});

describe('S24 规则数据：电力公司 / 波多黎各完整手册', () => {
  it('仅这两款有完整手册，各 6 页且页签为 2~4 字', () => {
    for (const key of RULES_GAME_KEYS) {
      expect(hasFullRules(key)).toBe(key === 'grid' || key === 'island');
    }
    for (const key of ['grid', 'island']) {
      for (const mode of MODES) {
        const book = fullRulesFor(key, mode);
        expect(book.pages.length).toBe(6);
        const tabs = new Set<string>();
        for (const pg of book.pages) {
          expect(pg.tab.length).toBeGreaterThanOrEqual(2);
          expect(pg.tab.length).toBeLessThanOrEqual(4);
          expect(tabs.has(pg.tab)).toBe(false);
          tabs.add(pg.tab);
          expect(pg.title.length).toBeGreaterThan(0);
          expect(pg.blocks.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('完整手册包含流程图、图例、收入表与 FAQ', () => {
    for (const key of ['grid', 'island']) {
      for (const mode of MODES) {
        const book = fullRulesFor(key, mode);
        const all = book.pages.flatMap((p) => p.blocks);
        expect(blocksOf('flow', all).length).toBeGreaterThanOrEqual(1);
        expect(blocksOf('legend', all).length).toBeGreaterThanOrEqual(2);
        expect(blocksOf('table', all).length).toBeGreaterThanOrEqual(1);
        expect(blocksOf('faq', all).length).toBeGreaterThanOrEqual(1);
        const raw = JSON.stringify(book);
        expect(raw).not.toContain('undefined');
        expect(raw).not.toContain('${');
      }
    }
  });

  it('电力公司收入表 21 档（0~20 座城市），数字与官方表一致', () => {
    const book = fullRulesFor('grid', 'classic');
    const tables = book.pages.flatMap((p) => blocksOf('table', p.blocks));
    const pay = tables.find((tb) => tb.kind === 'table' && (tb.title || '').includes('收入表'));
    expect(pay).toBeTruthy();
    if (pay && pay.kind === 'table') {
      // 转置排版：3 行（十位区间 0~6 / 7~13 / 14~20）× 7 个收入值列（行首列 + 个位 0~6），共 21 个收入值
      expect(pay.cols.length).toBe(8);
      expect(pay.rows.length).toBe(3);
      expect(pay.rows.every((r) => r.length === 8)).toBe(true);
      const val = (row: number, city: number): string => pay.rows[row][city % 7 + 1];
      expect(val(0, 0)).toBe('10');
      expect(val(0, 5)).toBe('64');
      expect(val(0, 6)).toBe('73');
      expect(val(1, 7)).toBe('82');
      expect(val(1, 10)).toBe('105');
      expect(val(1, 13)).toBe('124');
      expect(val(2, 14)).toBe('129');
      expect(val(2, 17)).toBe('142');
      expect(val(2, 20)).toBe('150');
    }
  });

  it('波多黎各完整手册覆盖 7 种角色与 23 种建筑', () => {
    const book = fullRulesFor('island', 'classic');
    const roles = book.pages.flatMap((p) => blocksOf('legend', p.blocks)).find((b) => b.kind === 'legend' && b.items.length === 7);
    expect(roles).toBeTruthy();
    const legends = book.pages.flatMap((p) => blocksOf('legend', p.blocks)).filter((b) => b.kind === 'legend');
    const pubCount = legends
      .filter((b) => b.title?.includes('公共建筑'))
      .reduce((s2, b) => s2 + (b.kind === 'legend' ? b.items.length : 0), 0);
    const tables = book.pages.flatMap((p) => blocksOf('table', p.blocks));
    const prod = tables.find((tb) => tb.kind === 'table' && (tb.title || '').includes('生产建筑'));
    expect(prod && prod.kind === 'table' ? prod.rows.length : 0).toBe(6);
    expect(pubCount).toBe(17);
    expect(12 + 5).toBe(pubCount);
    const cat = fullRulesFor('island', 'cat');
    const rawCat = JSON.stringify(cat);
    expect(rawCat).toContain('拓荒猫');
    expect(rawCat).toContain('烘焙猫');
  });
});

describe('S24 规则手册组件', () => {
  it('layoutRulesPage 对每页都能算出正内容高度', () => {
    const { rc } = mkRc();
    for (const key of ['grid', 'island']) {
      const book = fullRulesFor(key, 'cat');
      for (const pg of book.pages) {
        const l = layoutRulesPage(rc, pg, 344, true);
        expect(l.contentH).toBeGreaterThan(80);
        expect(l.laid.length).toBe(pg.blocks.length);
      }
    }
  });

  it('drawRulesBook 登记 6 个页签热区并返回滚动量', () => {
    const { rc, hits } = mkRc();
    const book = fullRulesFor('grid', 'cat');
    const res = drawRulesBook(rc, {
      book,
      page: 0,
      x: 18,
      w: 344,
      tabY: 100,
      tabH: 30,
      viewTop: 140,
      viewH: 420,
      scroll: 0,
      prefix: 'grid-rb',
      onPage: () => {},
    });
    expect(res.page).toBe(0);
    expect(res.viewH).toBe(420);
    expect(res.maxScroll).toBeGreaterThanOrEqual(0);
    const tabHits = hits.filter((h) => h.id.startsWith('grid-rb-tab-'));
    expect(tabHits.length).toBe(6);
  });

  it('showTabs=false 时不登记页签热区（三款速览单页场景）', () => {
    const { rc, hits } = mkRc();
    const book = quickRulesFor('gems', 'cat');
    const res = drawRulesBook(rc, {
      book,
      page: 0,
      x: 20,
      w: 340,
      tabY: 0,
      viewTop: 100,
      viewH: 400,
      scroll: 0,
      showTabs: false,
      prefix: 'gems-rb',
    });
    expect(res.page).toBe(0);
    expect(res.maxScroll).toBeGreaterThanOrEqual(0);
    expect(hits.filter((h) => h.id.startsWith('gems-rb'))).toEqual([]);
  });
});

describe('S24 富文本折行（禁则 / 英文单词）', () => {
  it('句号不单独落到行首', () => {
    const { rc } = mkRc();
    // fakeCtx 每字 10px；maxW=100 → 每行 10 字；把句号挤到第 11 位
    const lines = wrapRich(rc, '一二三四五六七八九十。下一句', 11, 500, 100);
    const flat = lines.map((l) => l.runs.map((r) => r.text).join(''));
    expect(flat.some((t) => t.startsWith('。'))).toBe(false);
    expect(flat.join('')).toBe('一二三四五六七八九十。下一句');
  });

  it('英文单词与数字不被拆开', () => {
    const { rc } = mkRc();
    const lines = wrapRich(rc, '把电厂压到 Step 3 卡下', 11, 500, 70);
    const flat = lines.map((l) => l.runs.map((r) => r.text).join(''));
    expect(flat.some((t) => t.includes('Ste') && !t.includes('Step'))).toBe(false);
    expect(flat.join('').replace(/\s/g, '')).toContain('Step3');
  });
});

describe('S24 大厅规则文案键', () => {
  it('速览标题 / 副标题 / 关闭按钮文案存在', () => {
    expect(t('rules.quickTitle')).toBe('玩法速览');
    expect(t('rules.quickSub').length).toBeGreaterThan(4);
    expect(t('rules.close').length).toBeGreaterThan(0);
    expect(t('rules.btn')).toBe('规则');
  });
});
