/**
 * S8 · 爆珠发明（gizmos_core）回归测试
 * 覆盖：
 *  1) 两主题 gizmos pack 完整性（词表 / 卡名 / 模板 / 日志模板 / 资产文件真实存在）；
 *  2) 主题适配层 GizmosTheme（标题、资源、卡牌、触发/效果、事件日志、错误码、资产路径）；
 *  3) 单机会话 GizmosSession（建档、视图、AI 推进、打完整局至终局）；
 *  4) 房间联机内核注册 gizmos_core（建房/配置过滤/加机器人/开始/操作/终局/再来一局）；
 *  5) 小游戏注册表（第 5 玩法可玩 + 分包）与 H5 注册表（GAME_SCREENS.gizmos_core）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  gizmosCorePlugin,
  GEM_COLORS,
  ALL_CARD_IDS,
  CARD_POOL,
  cardById,
  type GizmosAction,
  type GizmosState,
} from '@boardgame/gizmos-core';
import { GizmosTheme } from '../../apps/minigame/src/games/gizmos/theme.ts';
import { GizmosSession } from '../../apps/minigame/src/games/gizmos/session.ts';
import {
  ROOM_GAME_PLUGINS,
  createMemoryStore,
  createRoomEngine,
  normalizeRoomConfig,
  type RoomDoc,
} from '../../apps/minigame/src/online/room-core.ts';
import { GAME_REGISTRY, isGamePlayable, subpackageConfigs } from '../../apps/minigame/src/registry.ts';
import { GIZMOS_THEME_DATA, GIZMOS_THEME_ORDER } from '../../apps/minigame/src/generated/gizmos-theme-data.ts';

const ROOT = path.resolve(__dirname, '../..');
const THEMES = ['cat_patisserie', 'classic_grid'] as const;

function readPack(themeId: string): any {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', themeId, 'packs', 'gizmos_core.json'), 'utf8'));
}

function collectAssetStrings(node: any, out: string[] = []): string[] {
  if (typeof node === 'string') {
    out.push(node);
  } else if (node && typeof node === 'object') {
    for (const k of Object.keys(node)) collectAssetStrings(node[k], out);
  }
  return out;
}

/* -------------------------------------------------------------------------- *
 * 1) 两主题 pack 完整性
 * -------------------------------------------------------------------------- */
describe('S8 两主题 gizmos pack', () => {
  it('cat_patisserie《爆珠糖屋》/ classic_grid《爆珠发明》：词表 / 卡名 / 模板 / 日志模板齐全', () => {
    const titles: Record<string, string> = { cat_patisserie: '爆珠糖屋', classic_grid: '爆珠发明' };
    for (const id of THEMES) {
      const pack = readPack(id);
      expect(pack.gameId).toBe('gizmos_core');
      expect(pack.vocabulary.gameTitle).toBe(titles[id]);
      expect(pack.vocabulary.scoreUnit).toBeTruthy();
      expect(pack.vocabulary.tiers).toHaveLength(3);
      for (const color of GEM_COLORS) {
        const r = pack.vocabulary.resources[color];
        expect(r && r.label, `${id}.${color}.label`).toBeTruthy();
        expect(r && r.short, `${id}.${color}.short`).toBeTruthy();
        expect(pack.tokens.color.gem[color].main).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
      // 官方 108 张发明 + 起始卡 start 名称全覆盖（词表共 109 条）
      expect(pack.vocabulary.cardNames['start'], `${id} 缺卡名 start`).toBeTruthy();
      for (const cardId of ALL_CARD_IDS) {
        expect(pack.vocabulary.cardNames[cardId], `${id} 缺卡名 ${cardId}`).toBeTruthy();
      }
      expect(Object.keys(pack.vocabulary.cardNames)).toHaveLength(109);
      for (const t of ['pick', 'build', 'file', 'research', 'upgrade', 'converter']) {
        expect(pack.vocabulary.cardTypeNames[t], `${id} 缺类型名 ${t}`).toBeTruthy();
      }
      expect(Object.keys(pack.vocabulary.templates.trigger).length).toBeGreaterThanOrEqual(11);
      expect(Object.keys(pack.vocabulary.templates.effect).length).toBeGreaterThanOrEqual(24);
      expect(pack.vocabulary.botNames.length).toBeGreaterThanOrEqual(3);
      expect(pack.vocabulary.botChat.length).toBeGreaterThanOrEqual(3);
      for (const k of ['game.room.title', 'game.action.research', 'game.room.configDifficulty', 'game.result.title', 'game.remote.title']) {
        expect(pack.vocabulary.ui[k], `${id} 缺 ui.${k}`).toBeTruthy();
      }
      expect(pack.logTemplates).toBeTruthy();
      expect(Object.keys(pack.logTemplates).length).toBeGreaterThanOrEqual(20);
      expect(pack.brand && pack.brand.tagline, `${id} 缺 brand.tagline`).toBeTruthy();
    }
  });

  it('两主题 gizmos 资产文件真实存在（基础 SVG 占位 + 各 ≥16 张发明卡面）且 pack 引用全部命中', () => {
    for (const id of THEMES) {
      const dir = path.join(ROOT, 'themes', id, 'assets', 'gizmos_core');
      const files: string[] = [];
      const walk = (d: string) => {
        for (const name of fs.readdirSync(d)) {
          const p = path.join(d, name);
          if (fs.statSync(p).isDirectory()) walk(p);
          else files.push(p);
        }
      };
      walk(dir);
      expect(files.length, `${id} gizmos 资产数量`).toBeGreaterThanOrEqual(15);
      // 卡框 / 卡背 / 装饰 / logo 仍为 SVG 占位素材
      expect(files.filter((f) => f.endsWith('.svg')).length, `${id} SVG 占位素材`).toBeGreaterThanOrEqual(10);
      expect(files.every((f) => /\.(svg|png|jpg)$/.test(f))).toBe(true);
      // 两套主题都已换装：爆珠贴纸位图 + 发明卡面插画（与喵喵版同 16 张卡位）
      expect(files.filter((f) => /resources\/.+\.png$/.test(f)).length, `${id} 爆珠位图`).toBeGreaterThanOrEqual(4);
      expect(files.filter((f) => /cards\/art\/.+\.jpg$/.test(f)).length, `${id} 卡面插画`).toBeGreaterThanOrEqual(16);
      if (id === 'classic_grid') {
        // 经典主题另有第 5 颗万能爆珠贴纸 + 整体背景位图
        expect(files.some((f) => /resources\/any\.png$/.test(f)), 'classic 万能爆珠').toBe(true);
        expect(files.some((f) => /bg\/table\.jpg$/.test(f)), 'classic 背景位图').toBe(true);
      }
      const pack = readPack(id);
      for (const rel of collectAssetStrings(pack.assets)) {
        expect(fs.existsSync(path.join(ROOT, 'themes', id, rel)), `${id} 缺资产 ${rel}`).toBe(true);
      }
    }
  });

  it('构建期生成数据包含两主题，且资源色与卡片框架齐全', () => {
    expect([...GIZMOS_THEME_ORDER].sort()).toEqual([...THEMES].sort());
    for (const id of THEMES) {
      const d = GIZMOS_THEME_DATA[id];
      expect(d.themeId).toBe(id);
      expect(d.gameTitle).toBeTruthy();
      expect(d.assets.logo).toBeTruthy();
      expect(d.assets.background).toBeTruthy();
      for (const color of GEM_COLORS) {
        expect(d.assets.resourceIcons[color], `${id} icons.${color}`).toBeTruthy();
        expect(d.assets.resourceChips[color], `${id} chips.${color}`).toBeTruthy();
      }
      for (const lv of [1, 2, 3]) {
        expect(d.assets.cardFrames[`tier_${lv}`], `${id} frame ${lv}`).toBeTruthy();
        expect(d.assets.cardBacks[`tier_${lv}`], `${id} back ${lv}`).toBeTruthy();
      }
    }
  });
});

/* -------------------------------------------------------------------------- *
 * 2) 主题适配层
 * -------------------------------------------------------------------------- */
describe('S8 GizmosTheme 主题适配层', () => {
  const cat = new GizmosTheme('cat_patisserie');
  const cls = new GizmosTheme('classic_grid');

  it('两主题标题 / 资源 / 卡名 / 等级 / 分数单位来自各自词表', () => {
    expect(cat.data.gameTitle).toBe('爆珠糖屋');
    expect(cls.data.gameTitle).toBe('爆珠发明');
    expect(cat.data.gameTitle).not.toBe(cls.data.gameTitle);
    for (const th of [cat, cls]) {
      expect(th.resLabel('red')).toBeTruthy();
      expect(th.resShort('black')).toBeTruthy();
      expect(th.tierName(1)).toBeTruthy();
      expect(th.cardName('start')).toBeTruthy();
      expect(th.cardName('c336')).toBeTruthy();
      expect(th.typeName('converter')).toBeTruthy();
      expect(th.scoreUnit).toBeTruthy();
      expect(th.botNames.length).toBeGreaterThanOrEqual(3);
      expect(th.botChatLines.length).toBeGreaterThanOrEqual(3);
      expect(th.resColor('blue').main).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    // 同一条目在两主题下文案不同（主题隔离）
    expect(cat.cardName('start')).not.toBe(cls.cardName('start'));
  });

  it('触发 / 效果文案渲染：所有卡池卡牌的触发与效果在两个主题下都非空且无未替换占位符', () => {
    for (const th of [cat, cls]) {
      for (const cardId of ALL_CARD_IDS) {
        const card = cardById(cardId);
        expect(card, `${th.themeId} 缺卡牌定义 ${cardId}`).toBeTruthy();
        const trig = th.triggerText(card!.trigger);
        const eff = th.effectText(card!.effect);
        // onBuild 是被动效果（升级 / 转化器 / 禁行动等），没有触发条件文案；其余卡必须有触发文案
        if (card!.trigger.action === 'onBuild') {
          expect(trig, `${th.themeId} ${cardId} onBuild 不应有触发文案`).toBe('');
        } else {
          expect(trig, `${th.themeId} ${cardId} trigger`).toBeTruthy();
        }
        expect(eff, `${th.themeId} ${cardId} effect`).toBeTruthy();
        expect(trig, `${th.themeId} ${cardId} trigger 残留占位`).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(eff, `${th.themeId} ${cardId} effect 残留占位`).not.toMatch(/\{[a-zA-Z]+\}/);
      }
    }
  });

  it('日志事件格式化：文本 + 参数替换，未知事件返回空数组；错误码回退', () => {
    const ctx = { playerName: (pid: string) => (pid === 'p1' ? '小刘' : '阿珍') };
    for (const th of [cat, cls]) {
      const parts = th.formatEvent(
        { seq: 1, event: { type: 'BUILD_CARD', actorId: 'p1', cardId: 'start', level: 1, points: 2, fromArchive: false, fromResearch: false } },
        ctx,
      );
      const text = parts.map((p) => (p.kind === 'text' ? p.text : `[${p.color}]`)).join('');
      expect(text).toContain('小刘');
      expect(text).toContain(th.cardName('start'));
      expect(text).not.toMatch(/\{[a-zA-Z]+\}/);

      const pick = th.formatEvent({ seq: 2, event: { type: 'PICK_GEM', actorId: 'p2', color: 'red' } }, ctx);
      const pickText = pick.map((p) => (p.kind === 'text' ? p.text : `[${p.color}]`)).join('');
      expect(pickText).toContain('阿珍');
      expect(pickText).toContain(th.resLabel('red'));

      const skip = th.formatEvent({ seq: 3, event: { type: 'RESOLVE_RESEARCH', actorId: 'p1', mode: 'skip' } }, ctx);
      expect(skip.length).toBeGreaterThan(0);
      expect(th.formatEvent({ seq: 4, event: { type: 'NOT_A_REAL_EVENT' } }, ctx)).toEqual([]);

      expect(th.errText('GEM_LIMIT_REACHED')).toBeTruthy();
      expect(th.errText('SOME_UNKNOWN_CODE')).toBe(th.t('game.err.INVALID_ACTION'));
    }
  });

  it('资产路径：全部指向分包内 gizmos assets，且两主题占位素材齐备', () => {
    for (const th of [cat, cls]) {
      const paths = th.allAssetPaths();
      expect(paths.length).toBeGreaterThanOrEqual(12);
      expect(paths.every((p) => p.startsWith(`games/gizmos/assets/${th.themeId}/`) && /\.(png|jpg)$/.test(p))).toBe(true);
      // 构建产物里的真实文件（构建期已把 SVG 物化为 PNG；位图素材原样复制）
      // 只有全量构建（MINIGAME_GAMES 未排除 gizmos_core）才会把 gizmos 分包物化进 dist；白名单构建跳过 dist 存在性检查
      const assetRoot = path.join(ROOT, 'apps', 'minigame', 'dist');
      const distHasGizmos = fs.existsSync(path.join(assetRoot, 'games', 'gizmos', 'assets'));
      if (distHasGizmos) {
        for (const p of paths) expect(fs.existsSync(path.join(assetRoot, p)), `缺资产文件 ${p}`).toBe(true);
      }
      expect(th.logoPath()).toBeTruthy();
      expect(th.backgroundPath()).toBeTruthy();
      expect(th.cardFrame(1)).toBeTruthy();
      expect(th.cardBack(2)).toBeTruthy();
      expect(th.decorPath('star')).toBeTruthy();
      // 两套主题都有重设计的爆珠贴纸 + 发明卡面插画（经典主题按卡号映射同款 16 卡位；喵喵主题另有档案袋）
      expect(th.hasCardArt()).toBe(true);
      expect(th.cardArt('start')).toContain('/cards/art/start.');
      expect(th.cardArt('c101')).toBeTruthy();
      // 109 张发明（起始 + 官方 1/2/3 级各 36）全部都有卡面（start 专属 + 其余由 16 幅插画按卡号分配）
      const artKeys = Object.keys(th.assets.cardArt || {});
      expect(artKeys.length).toBe(109);
      const poolIds: string[] = ALL_CARD_IDS.slice();
      expect(poolIds.length).toBe(108);
      for (const id of ['start', ...poolIds]) {
        const a = th.cardArt(id);
        expect(a, `缺卡面 ${id}`).toContain('/cards/art/');
        if (distHasGizmos) expect(fs.existsSync(path.join(assetRoot, a)), `缺卡面文件 ${a}`).toBe(true);
      }
      if (th.themeId === 'cat_patisserie') {
        expect(th.decorPath('archive')).toContain('/decor/archive.');
        expect(th.resAnyIcon()).toBe('');
        expect(th.tableBackground()).toBe('');
      } else {
        // 经典主题：第 5 颗万能爆珠贴纸 + 整屏插画背景（喵喵主题维持原渐变底，不启用背景位图）
        expect(th.resAnyIcon()).toContain('/resources/any.');
        expect(th.tableBackground()).toContain('/bg/table.');
      }
      // 未知主题回退到默认主题（不抛错）
      expect(new GizmosTheme('no_such_theme').themeId).toBe('cat_patisserie');
    }
  });
});

/* -------------------------------------------------------------------------- *
 * 3) 单机会话
 * -------------------------------------------------------------------------- */
describe('S8 GizmosSession 单机会话', () => {
  it('4 人局建档：本人 + 3 个主题 AI；初始 6 色爆珠池、三层展示区与起始卡', () => {
    const th = new GizmosTheme('cat_patisserie');
    const s = new GizmosSession({ selfName: '小刘', botNames: th.botNames, playerCount: 4, config: { difficulty: 'hard' }, });
    expect(s.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(s.players[0].isBot).toBe(false);
    expect(s.players.slice(1).every((p) => p.isBot)).toBe(true);
    expect(s.config.difficulty).toBe('hard');
    const v = s.view;
    expect(v.gameId).toBe('gizmos_core');
    expect(v.phase).toBe('action');
    expect(v.gemPool.length).toBe(6);
    expect(v.players).toHaveLength(4);
    expect(v.players[0].cards.map((c) => c.id)).toEqual(['start-p1']);
    expect(v.players[0].upgrades).toEqual({ storage: 1, research: 3, gemLimit: 5 });
    // 对手档案夹对外隐藏
    expect(v.players[1].filed.every((f) => (f as any).hidden === true)).toBe(true);
    // 展示区三层都有卡且 deckCounts 为数字
    for (const lv of [1, 2, 3] as const) {
      expect(v.display[lv].length).toBeGreaterThan(0);
      expect(typeof v.deckCounts[lv]).toBe('number');
    }
  });

  it('玩家选珠 / 建造：validActions 与 applyAction 一致，非法操作被拒且不改状态', () => {
    const s = new GizmosSession({ selfName: '小刘', botNames: ['阿花', '阿草'], playerCount: 3 });
    const acts = s.validActions();
    expect(acts.some((a) => a.action.type === 'PICK_GEM')).toBe(true);
    const idx = s.view.gemPool.length > 0 ? 0 : -1;
    expect(s.submit({ type: 'PICK_GEM', index: idx })).toEqual({ ok: true });
    // 非当前回合（已轮到下一位 AI）再提交被拒
    if (!s.isSelfTurn()) {
      const r = s.submit({ type: 'PASS' });
      expect(r.ok).toBe(false);
    }
    const stateBefore = JSON.stringify(s.view);
    const bad = s.submit({ type: 'BUILD_CARD', cardId: 'c336' });
    if (!bad.ok) expect(JSON.stringify(s.view)).toBe(stateBefore);
  });

  it('单机整局：玩家用策略代打 + AI 自动推进，直至终局并产生排名', () => {
    const s = new GizmosSession({ selfName: '小刘', botNames: ['阿花', '阿草', '阿糖'], playerCount: 4 });
    let steps = 0;
    let sawTrigger = 0;
    let sawResearch = 0;
    let sawFile = 0;
    while (!s.ended && steps < 1500) {
      steps += 1;
      if (s.isSelfTurn()) {
        const action = gizmosCorePlugin.pickBotAction(s.state, s.selfId) as GizmosAction;
        const r = s.submit(action);
        if (!r.ok) {
          // 策略返回非法时退回到合法动作第一项
          const first = s.validActions()[0];
          expect(first, '玩家回合没有任何合法动作').toBeTruthy();
          expect(s.submit(first.action).ok, `fallback ${JSON.stringify(first.action)}`).toBe(true);
        }
      } else if (s.isBotTurn()) {
        expect(s.botStep()).toBe(true);
      } else {
        break;
      }
      for (const env of s.events.slice(-8)) {
        if (env.event.type === 'TRIGGER' || env.event.type === 'CONVERTER_USED') sawTrigger += 1;
        if (env.event.type === 'RESEARCH_START') sawResearch += 1;
        if (env.event.type === 'FILE_CARD' || env.event.type === 'EXTRA_FILE') sawFile += 1;
      }
    }
    expect(s.ended).toBe(true);
    expect(s.view.phase).toBe('ended');
    expect(s.rankings).toBeTruthy();
    expect(s.rankings).toHaveLength(4);
    expect(s.rankings!.map((r) => r.rank).sort()).toEqual([1, 2, 3, 4]);
    // 排名按总分降序
    for (let i = 1; i < s.rankings!.length; i++) expect(s.rankings![i - 1].score).toBeGreaterThanOrEqual(s.rankings![i].score);
    // 整局至少出现过连锁/转化事件（触发链是爆珠发明的核心机制）
    expect(sawTrigger, '整局未出现任何连锁触发').toBeGreaterThan(0);
    expect(sawResearch + sawFile).toBeGreaterThan(0);

    // 终局后重新开局：状态重置
    s.newGame('fixed-seed-2');
    expect(s.ended).toBe(false);
    expect(s.view.phase).toBe('action');
    expect(s.rankings).toBeNull();
    expect(s.view.players[0].cards.map((c) => c.id)).toEqual(['start-p1']);
  });
});

/* -------------------------------------------------------------------------- *
 * 4) 房间联机内核
 * -------------------------------------------------------------------------- */
function makeEnv() {
  let clock = 1_700_000_000_000;
  let codeSeq = 100000;
  let seedSeq = 0;
  const store = createMemoryStore();
  const engine = createRoomEngine({
    store,
    now: () => clock,
    genCode: () => String(codeSeq++),
    genSeed: () => `gizmos-seed-${++seedSeq}`,
    random: () => 0.42,
  });
  const profiles: Record<string, { nickname: string; avatar: string }> = {
    openidA: { nickname: '小刘', avatar: 'cat' },
    openidB: { nickname: '阿珍', avatar: 'fox' },
    openidC: { nickname: '大壮', avatar: 'panda' },
  };
  const call = (who: string, action: string, payload: any = {}) => engine.handle(action, who, payload, profiles[who] || {});
  const doc = async (code: string) => (await store.getRoom(code)) as RoomDoc;
  const advance = (ms: number) => {
    clock += ms;
  };
  return { store, engine, call, doc, advance };
}

describe('S8 房间联机内核（gizmos_core）', () => {
  it('内核已注册，配置按插件 configOptions 过滤（难度 / 回合时限）', () => {
    expect(ROOM_GAME_PLUGINS.gizmos_core).toBe(gizmosCorePlugin);
    expect(normalizeRoomConfig(gizmosCorePlugin, { turnTimeoutSeconds: 180, difficulty: 'hard' })).toMatchObject({
      turnTimeoutSeconds: 180,
      difficulty: 'hard',
    });
    expect(normalizeRoomConfig(gizmosCorePlugin, { turnTimeoutSeconds: 999, difficulty: 'insane' })).toMatchObject({
      turnTimeoutSeconds: 120,
      difficulty: 'normal',
    });
  });

  it('建房 → 加机器人 / 好友加入 → 配置 → 开始 → 打完 → 结算 → 再来一局', async () => {
    const env = makeEnv();
    const created = await env.call('openidA', 'createRoom', { gameId: 'gizmos_core', config: { difficulty: 'hard', turnTimeoutSeconds: 60 } });
    expect(created.ok).toBe(true);
    const code = created.room.code;
    expect(created.room.status).toBe('waiting');
    expect(created.room.selfPid).toBe('p1');
    expect(created.room.canStart).toBe(false);
    expect(created.room.config).toMatchObject({ difficulty: 'hard', turnTimeoutSeconds: 60 });
    // 只有 1 人不能开始
    expect((await env.call('openidA', 'startRoom', { code })).error).toBe('NEED_MORE_PLAYERS');

    // 房主改配置（合法值同步，非法值忽略回退）
    const upd = await env.call('openidA', 'updateRoomConfig', { code, config: { difficulty: 'easy', turnTimeoutSeconds: 300 } });
    expect(upd.ok).toBe(true);
    expect(upd.room.config).toMatchObject({ difficulty: 'easy', turnTimeoutSeconds: 300 });

    // 好友加入并准备 + 加 1 个机器人 → 3 人局
    const joined = await env.call('openidB', 'joinRoom', { code });
    expect(joined.ok).toBe(true);
    expect(joined.room.selfPid).toBe('p2');
    expect((await env.call('openidB', 'readyRoom', { code })).ok).toBe(true);
    const bot = await env.call('openidA', 'addBot', { code, name: '阿花' });
    expect(bot.ok).toBe(true);
    expect(bot.room.members).toHaveLength(3);
    const synced = await env.call('openidA', 'sync', { code });
    expect(synced.room.canStart).toBe(true);

    // 非房主不能开始
    expect((await env.call('openidB', 'startRoom', { code })).error).toBe('NOT_HOST');
    const started = await env.call('openidA', 'startRoom', { code });
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    const v = started.room.view as any;
    expect(v.gameId).toBe('gizmos_core');
    expect(v.players).toHaveLength(3);
    expect(v.players[0].cards.map((c: any) => c.id)).toEqual(['start-p1']);
    expect(v.gemPool.length).toBe(6);

    // 非当前回合的真人操作被拒且不改状态
    const whoOfPid: Record<string, string> = { p1: 'openidA', p2: 'openidB' };
    const versionBefore = started.room.stateVersion;
    const cur0 = (started.room.view as any).currentId;
    const other = cur0 === 'p1' ? 'openidB' : 'openidA';
    const wrongTurn = await env.call(other, 'move', { code, gameAction: { type: 'PASS' } });
    expect(wrongTurn.ok).toBe(false);
    expect((await env.doc(code)).stateVersion).toBe(versionBefore);

    // 自动推进整局：轮到真人时按策略代走，轮到机器人时由 tick 自动完成，直到终局
    for (let i = 0; i < 2000; i++) {
      const d = await env.doc(code);
      if (!d || d.status === 'ended') break;
      const st = d.state as GizmosState;
      const pid = gizmosCorePlugin.getTurnInfo(st).activePlayerIds[0];
      const who = whoOfPid[pid];
      if (who) {
        const action = gizmosCorePlugin.pickBotAction(st, pid) as GizmosAction;
        const r = await env.call(who, 'move', { code, gameAction: action });
        if (!r.ok) {
          const first = (gizmosCorePlugin.getValidActions(st, pid)[0] as any).action;
          const r2 = await env.call(who, 'move', { code, gameAction: first });
          expect(r2.ok, JSON.stringify({ r, first })).toBe(true);
        }
      } else {
        const r = await env.call('openidA', 'sync', { code });
        expect(r.ok).toBe(true);
      }
    }
    const done = await env.doc(code);
    expect(done.status).toBe('ended');
    const endView = await env.call('openidA', 'sync', { code });
    expect(endView.ok).toBe(true);
    expect(endView.room.ended).toBeTruthy();
    expect(Array.isArray(endView.room.rankings)).toBe(true);
    expect(endView.room.rankings).toHaveLength(3);
    expect(endView.room.stateVersion).toBeGreaterThan(versionBefore);

    // 再来一局：回到可开始的新对局，复用同一房间
    const again = await env.call('openidA', 'rematch', { code });
    expect(again.ok).toBe(true);
    expect(again.room.status).toBe('waiting');
    expect(again.room.ended).toBeFalsy();
  });

  it('卡池结构：官方 108 张卡池卡（1/2/3 级各 36）+ 起始卡，3 级每局保留 16 种', () => {
    // 直接校验内核：CARD_POOL 含 3 级卡，且 all ids 唯一
    expect(new Set(ALL_CARD_IDS).size).toBe(ALL_CARD_IDS.length);
    const poolIds = [...CARD_POOL[1], ...CARD_POOL[2], ...CARD_POOL[3]].map((c) => c.id);
    expect(poolIds.length).toBe(ALL_CARD_IDS.length);
    expect(CARD_POOL[1]!.length).toBe(36);
    expect(CARD_POOL[2]!.length).toBe(36);
    expect(CARD_POOL[3]!.length).toBe(36);
    // 官方 108 张 + 每名玩家各自的起始卡 start-pN（词表 cardNames 共 109 条含 'start'）
    expect(ALL_CARD_IDS.length).toBe(108);
    expect(ALL_CARD_IDS.some((id) => /^c3\d\d$/.test(id))).toBe(true);
    expect(cardById('start')?.level).toBe(1);
    // 三级卡每局只洗入 16 种；终局条件：16 张发明 或 4 张 3 级卡
    expect(ALL_CARD_IDS.filter((id) => cardById(id)?.level === 3).length).toBe(36);
  });
});

/* -------------------------------------------------------------------------- *
 * 5) 注册表
 * -------------------------------------------------------------------------- */
describe('S8 第 5 玩法接入注册表', () => {
  it('小游戏注册表：gizmos_core 可玩且配置 gizmos 分包', () => {
    const entry = GAME_REGISTRY.find((g) => g.gameId === 'gizmos_core')!;
    expect(entry).toBeTruthy();
    expect(entry.subpackage).toBe('gizmos');
    expect(entry.root).toBe('games/gizmos/');
    expect(entry.entry).toBe('game.js');
    expect(isGamePlayable('gizmos_core')).toBe(true);
    expect(subpackageConfigs().map((s) => s.name)).toEqual(['gems', 'grid', 'habitat', 'island', 'gizmos']);
  });

  it('H5 注册表：GAME_SCREENS 已登记 gizmos_core 界面组件', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'apps', 'web', 'src', 'games', 'registry.ts'), 'utf8');
    expect(src).toMatch(/gizmos_core:\s*GizmosGameScreen/);
    expect(fs.existsSync(path.join(ROOT, 'apps', 'web', 'src', 'games', 'gizmos-core', 'ui', 'GizmosGameScreen.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'apps', 'web', 'src', 'games', 'gizmos-core', 'ui', 'gizmos.css'))).toBe(true);
    // 小游戏分包构建产物存在（若已构建）
    const built = path.join(ROOT, 'apps', 'minigame', 'dist', 'games', 'gizmos', 'game.js');
    if (fs.existsSync(built)) {
      const js = fs.readFileSync(built, 'utf8');
      expect(js).toContain('__BGH_GAME_MODULES__');
      expect(js).toContain('gizmos_core');
    }
  });
});
