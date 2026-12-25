/**
 * S6 回归测试：gems 完整单机对局 + 结算
 * 覆盖：
 *  1) 单机会话（4 席 / AI 昵称来自主题词表 / applyAction 校验 / 非法操作返回错误码不改状态 /
 *     AI 托管推进 / 完整打到终局 rankings / 再来一局重发牌 / 事件序号递增）；
 *  2) 主题词表 S6 新增 key（错误码文案、提示、结算、AI 昵称两主题不同）；
 *  3) 分包渲染器冒烟（假 canvas/host + 调试快照：真实对局模型 / 确认条 / 卡牌详情 / 对局记录 /
 *     合法操作推进 / AI 托管定时器 / 结算页与再来一局）。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gemsCorePlugin } from '@boardgame/gems-core';
import { GemsSession, createGemsSession } from '../../apps/minigame/src/games/gems/session.ts';
import { GemsTheme } from '../../apps/minigame/src/games/gems/theme.ts';
import {
  computeGameShellLayout,
  drawGameShell,
  makeGameSlotApi,
  type GameMountHost,
  type GameShellEnv,
  type GameShellModel,
} from '../../apps/minigame/src/platform/game-shell.ts';
import { getUiPalette } from '../../apps/minigame/src/platform/style.ts';
import { getThemeRuntime, setTheme } from '../../apps/minigame/src/theme/index.ts';

const BOT_NAMES = {
  cat_patisserie: ['小满', '栗子', '阿柚'],
  classic_grid: ['云舟', '墨白', '青禾'],
};

function newSession(botNames = BOT_NAMES.cat_patisserie, selfName = '小刘', seed = 'test-seed-1'): GemsSession {
  const s = createGemsSession({ selfName, botNames });
  s.newGame(seed);
  return s;
}

/** 让本机玩家也按内核策略走一步（模拟自动打完整局） */
function selfAutoStep(s: GemsSession): boolean {
  if (!s.isSelfTurn()) return false;
  const action = gemsCorePlugin.pickBotAction(s.state, s.selfId);
  const res = s.submit(action);
  return res.ok;
}

/* -------------------------------------------------------------------------- *
 * 1) 单机会话
 * -------------------------------------------------------------------------- */
describe('S6 gems 单机会话', () => {
  it('4 席：p1 本机玩家 + p2..p4 使用主题 AI 昵称；昵称为空回退你', () => {
    const s = newSession(BOT_NAMES.classic_grid, '');
    expect(s.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(s.players.map((p) => p.nickname)).toEqual(['', '云舟', '墨白', '青禾']);
    expect(s.players.filter((p) => p.isBot).map((p) => p.id)).toEqual(['p2', 'p3', 'p4']);
    expect(s.view.viewerId).toBe('p1');
    expect(s.view.players.length).toBe(4);
    expect(s.view.bank).toEqual({ res_1: 7, res_2: 7, res_3: 7, res_4: 7, res_5: 7, wild: 5 });
    expect(s.view.patrons.length).toBe(5);
    expect(s.view.deckCounts).toEqual({ tier_1: 36, tier_2: 26, tier_3: 16 });
  });

  it('同种子重开完全一致；再来一局换种子重新发牌并清零比分/事件', () => {
    const a = newSession(BOT_NAMES.cat_patisserie, '小刘', 'seed-x');
    const b = newSession(BOT_NAMES.cat_patisserie, '小刘', 'seed-x');
    expect(a.state).toEqual(b.state);
    const v0 = a.stateVersion;
    a.newGame();
    expect(a.stateVersion).toBe(v0 + 1);
    expect(a.events.length).toBe(0);
    expect(a.seq).toBe(0);
    expect(a.ended).toBe(false);
    expect(a.rankings).toBeNull();
    expect(a.view.round).toBe(1);
    expect(a.view.players.every((p) => p.points === 0)).toBe(true);
    expect(a.seed).not.toBe('seed-x');
  });

  it('非法操作返回错误码且不改变状态版本；非我方回合提交返回 NOT_YOUR_TURN', () => {
    // 找一个首轮由本机玩家先手/后手的种子：先把 AI 走完直到轮到我方
    const s = newSession();
    while (s.isBotTurn()) s.botStep();
    expect(s.isSelfTurn()).toBe(true);
    const v0 = s.stateVersion;
    const ev0 = s.events.length;
    // 只选 1 种食材凑 TAKE_THREE（数量不足）→ 内核 MUST_TAKE_THREE（或 BANK 相关）
    const r1 = s.submit({ type: 'TAKE_THREE', resources: ['res_1'] as any });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errorCode).toMatch(/MUST_TAKE_THREE|INVALID/);
    // 重复食材
    const r2 = s.submit({ type: 'TAKE_THREE', resources: ['res_1', 'res_1', 'res_2'] as any });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errorCode).toBeTruthy();
    // 买不起的卡（初始无资源）
    const r3 = s.submit({ type: 'BUY_BOARD', tier: 'tier_3', index: 0 });
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.errorCode).toBe('NOT_ENOUGH_RESOURCES');
    expect(s.stateVersion).toBe(v0);
    expect(s.events.length).toBe(ev0);

    // 走一步合法操作后轮到 AI，此时提交 → NOT_YOUR_TURN
    const ok = s.submit({ type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
    if (ok.ok) {
      expect(s.stateVersion).toBe(v0 + 1);
      expect(s.isBotTurn()).toBe(true);
      const r4 = s.submit({ type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] });
      expect(r4).toEqual({ ok: false, errorCode: 'NOT_YOUR_TURN' });
    }
  });

  it('合法操作高亮依据：validActions/canDo 与内核一致，预留上限 3、盲抽、买卡、终局 rankings', () => {
    const s = newSession();
    let guard = 0;
    while (!s.ended && guard < 4000) {
      guard += 1;
      if (s.isBotTurn()) {
        s.botStep();
        continue;
      }
      if (s.isSelfTurn()) {
        // 校验 canDo 与 GET_VALID_ACTIONS 一致
        const acts = s.validActions();
        expect(acts.length).toBeGreaterThan(0);
        const spot = acts[0];
        expect(s.canDo(spot.action)).toBe(true);
        expect(s.canDo({ type: 'CHOOSE_PATRON', patronId: '__nope__' } as any)).toBe(false);
        expect(selfAutoStep(s)).toBe(true);
      }
    }
    expect(s.ended).toBe(true);
    expect(s.state.phase).toBe('GAME_OVER');
    expect(s.rankings && s.rankings.length).toBe(4);
    const ranks = s.rankings!.map((r) => r.rank).sort();
    expect(ranks).toEqual([1, 2, 3, 4]);
    const top = s.rankings!.slice().sort((a, b) => a.rank - b.rank)[0];
    expect(top.score).toBeGreaterThanOrEqual(15);
    for (const r of s.rankings!) {
      expect(r.details.cards).toBeGreaterThanOrEqual(0);
      expect(r.details.cardPoints + r.details.patronPoints).toBe(r.score);
    }
    // 事件序号递增，末尾出现 GAME_OVER，且最后触发过 FINAL_ROUND
    const seqs = s.events.map((e) => e.seq);
    expect(seqs).toEqual(seqs.map((_, i) => i + 1));
    expect(s.events.some((e) => e.event.type === 'FINAL_ROUND')).toBe(true);
    expect(s.events[s.events.length - 1].event.type).toBe('GAME_OVER');
    // 结束后提交 → GAME_OVER
    expect(s.submit({ type: 'TAKE_THREE', resources: ['res_1', 'res_2', 'res_3'] })).toEqual({ ok: false, errorCode: 'GAME_OVER' });
    // 再来一局
    s.newGame();
    expect(s.ended).toBe(false);
    expect(s.state.phase).not.toBe('GAME_OVER');
    expect(s.view.round).toBe(1);
    expect(s.events.length).toBe(0);
  });
});

/* -------------------------------------------------------------------------- *
 * 2) 主题词表 S6 新增 key
 * -------------------------------------------------------------------------- */
describe('S6 主题词表扩展', () => {
  const codes = [
    'INVALID_PICK_DUPLICATE', 'BANK_EMPTY', 'MUST_TAKE_THREE', 'MUST_TAKE_ALL_AVAILABLE', 'BANK_TOO_LOW',
    'RESERVED_FULL', 'NO_CARD', 'DECK_EMPTY', 'NOT_ENOUGH_RESOURCES', 'NOT_RESERVED', 'ACTION_NOT_ALLOWED_IN_PHASE',
    'DISCARD_COUNT_MISMATCH', 'DISCARD_EXCEEDS_OWNED', 'NOTHING_TO_DISCARD', 'INVALID_DISCARD', 'PATRON_NOT_ELIGIBLE',
    'PATRON_NOT_FOUND', 'NOT_YOUR_TURN', 'GAME_OVER', 'INVALID_ACTION',
  ];

  it('两主题词表条数一致（S6 起 138 条，S7 联机文案后 178 条、S11 结算页词条后 182 条、AI 难度后 186 条、S13 围坐房间页「房间设置」后 187 条）；S6 新增 key 齐全且互不相同；错误码各有独立文案', () => {
    const cat = new GemsTheme('cat_patisserie');
    const cls = new GemsTheme('classic_grid');
    expect(Object.keys(cat.data.ui).length).toBe(187);
    expect(Object.keys(cls.data.ui).length).toBe(187);
    expect(Object.keys(cat.data.ui).sort()).toEqual(Object.keys(cls.data.ui).sort());

    const extraKeys = [
      'common.clear', 'common.cancel', 'common.gotIt',
      'game.exit.stay', 'game.exit.bodySolo',
      'game.toast.finishStep', 'game.toast.notYourTurn', 'game.toast.bankEmpty', 'game.toast.maxThree',
      'game.toast.deckEmpty', 'game.toast.singleTwo', 'game.toast.discardMax', 'game.toast.wild',
      'game.hint.twoOnly', 'game.hint.needMore', 'game.hint.allKinds', 'game.hint.twoBank',
      'game.result.summary', 'game.result.duration', 'game.result.line', 'game.result.tieChampion', 'game.result.tieBreak',
      // S6 返工：开局准备页（房间）
      'game.room.title', 'game.room.members', 'game.room.host', 'game.room.bot', 'game.room.addBot', 'game.room.removeBot',
      'game.room.invite', 'game.room.start', 'game.room.needMore', 'game.room.configTarget', 'game.room.configTimeout',
      'game.room.minutes', 'game.room.targetOption', 'game.room.hostHint', 'game.room.shareTitle',
      'game.room.inviteToast', 'game.room.inviteCopied', 'game.room.inviteSolo',
      // S6 返工：局内聊天
      'game.chat.entry', 'game.chat.title', 'game.chat.placeholder', 'game.chat.send', 'game.chat.empty',
      // S6 返工2：回合倒计时 + 超时 AI 托管
      'game.auto.playing', 'game.auto.back', 'game.auto.pill', 'game.auto.started', 'game.auto.resumed', 'game.auto.blocked',
      ...codes.map((c) => `game.err.${c}`),
    ];
    for (const k of extraKeys) {
      expect(cat.t(k)).not.toBe(k);
      expect(cls.t(k)).not.toBe(k);
    }
    // 准备页 / 聊天关键文案两主题各自主题化
    expect(cat.t('game.room.start')).not.toBe(cls.t('game.room.start'));
    expect(cat.t('game.room.configTarget')).toContain('美味星');
    expect(cls.t('game.room.configTarget')).toContain('声望');
    expect(cat.t('game.room.members', { n: 4, max: 4 })).toBe('4/4 位玩家');
    expect(cat.t('game.room.minutes', { min: 2 })).toBe('2 分钟');
    expect(cat.t('game.room.targetOption', { points: 18, unit: '美味星' })).toBe('18 美味星');
    // 机器人聊天短语：每主题 8 条、互不相同
    expect(cat.botChatLines.length).toBe(8);
    expect(cls.botChatLines.length).toBe(8);
    expect(cat.botChatLines[0]).not.toBe(cls.botChatLines[0]);
    expect(new Set(cat.botChatLines).size).toBe(8);
    // 超时托管文案：要求「AI 厨师帮你烘焙中」+ 两主题都用「我回来了」按钮
    expect(cat.t('game.auto.playing')).toBe('AI 厨师帮你烘焙中');
    expect(cls.t('game.auto.playing')).not.toBe(cat.t('game.auto.playing'));
    expect(cat.t('game.auto.back')).toBe('我回来了');
    expect(cls.t('game.auto.back')).toBe('我回来了');
    expect(cat.t('game.auto.started')).not.toBe(cls.t('game.auto.started'));
    // 错误码文案互不相同（映射到 max key 时不应全一样）
    const catErrs = codes.map((c) => cat.errText(c));
    expect(new Set(catErrs).size).toBeGreaterThanOrEqual(17);
    expect(cat.errText('SOME_UNKNOWN_CODE')).toBe(cat.t('game.err.INVALID_ACTION'));
    // 两主题各自文案不同
    expect(cat.t('game.result.title')).not.toBe(cls.t('game.result.title'));
    expect(cat.t('game.err.NOT_ENOUGH_RESOURCES')).not.toBe(cls.t('game.err.NOT_ENOUGH_RESOURCES'));
    expect(cat.t('game.btnTake')).not.toBe(cls.t('game.btnTake'));
    expect(cat.t('game.result.title')).not.toBe(cls.t('game.result.title'));
    expect(cat.t('game.turnMe')).not.toBe(cls.t('game.turnMe'));

    // botNames
    expect(cat.botNames).toEqual(BOT_NAMES.cat_patisserie);
    expect(cls.botNames).toEqual(BOT_NAMES.classic_grid);

    // 模板占位符插值
    expect(cat.t('game.result.duration', { minutes: 3, rounds: 7 })).toMatch(/3.*7/);
    expect(cat.t('game.result.line', { player: '小刘', card: '甜品', patron: '美食家', cardPoints: 5, patronPoints: 3, unit: '美味星' }))
      .toContain('小刘');
  });
});

/* -------------------------------------------------------------------------- *
 * 3) 渲染器冒烟（假 canvas/host + 调试快照：语义点击驱动真实对局）
 * -------------------------------------------------------------------------- */
function makeFakeCanvas() {
  const calls: Record<string, number> = {};
  const texts: string[] = [];
  const target: any = {
    measureText: (t: string) => ({ width: String(t).length * 7 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillText: (t: any) => {
      texts.push(String(t));
      calls.fillText = (calls.fillText || 0) + 1;
    },
  };
  const ctx: any = new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'canvas') return { width: 780, height: 1688 };
      return () => {
        calls[String(k)] = (calls[String(k)] || 0) + 1;
      };
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
  return { ctx, calls, texts };
}

function makeFakeHost(themeId: string, ctx: any): GameMountHost {
  return {
    getCtx: () => ctx,
    getViewport: () => ({ width: 390, height: 844, dpr: 2, safeTop: 54, safeBottom: 34 }),
    getProfile: () => ({ nickname: '小刘', avatar: 'cat' }),
    getThemeId: () => themeId,
    getUi: () => ({ P: getUiPalette(getThemeRuntime()), theme: getThemeRuntime() }),
    requestRender: () => {},
    exitToLobby: () => {},
    switchTheme: () => {},
    createImage: () => {
      const img: any = { width: 96, height: 96 };
      let src = '';
      Object.defineProperty(img, 'src', {
        get: () => src,
        set: (v: string) => {
          src = v;
          setTimeout(() => {
            if (typeof img.onload === 'function') img.onload();
          }, 0);
        },
      });
      return img;
    },
  };
}

type HitRec = { id: string; x: number; y: number; w: number; h: number; action: () => void };

describe('S6 gems 分包渲染器冒烟（真实对局 + 弹层 + 结算）', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).__bghGemsDebug;
  });

  it('喵喵主题：AI 托管推进 → 选食材确认条 → 卡牌详情 → 对局记录 → 离开确认 → 自动打到结算 → 再来一局', async () => {
    setTheme('cat_patisserie');
    (globalThis as any).__BGH_TEST__ = true;
    vi.useFakeTimers();
    const { ctx, texts } = makeFakeCanvas();
    const host = makeFakeHost('cat_patisserie', ctx);
    const kbCalls = { shown: [] as Array<Record<string, unknown>>, hidden: 0 };
    host.showKeyboard = (o) => {
      kbCalls.shown.push({ ...(o || {}) });
    };
    host.hideKeyboard = () => {
      kbCalls.hidden += 1;
    };
    const { createGemsRenderer } = await import('../../apps/minigame/src/games/gems/renderer.ts');
    const r = createGemsRenderer(host);
    const readyP = r.ready();
    await vi.advanceTimersByTimeAsync(20);
    await readyP;
    const dbg = (globalThis as any).__bghGemsDebug;
    expect(dbg && typeof dbg.snapshot === 'function').toBe(true);
    expect(typeof dbg.grantAllBonuses).toBe('function');

    const view = { width: 390, height: 844, dpr: 2, safeTop: 54, safeBottom: 34 };
    let hits: HitRec[] = [];
    const renderFrame = () => {
      const model: GameShellModel = r.getShellModel();
      const layout = computeGameShellLayout(view, {
        hasBanner: !!model.banner,
        playersCount: model.players.length,
        bottomHeight: model.bottomHeight,
        demoBar: false,
      });
      hits = [];
      const env: GameShellEnv = {
        ctx,
        P: getUiPalette(getThemeRuntime()),
        theme: getThemeRuntime(),
        k: 2,
        now: 1700000000000,
        capsuleRightDesign: 0,
        setDisplay: () => {},
        setBody: () => {},
        addHitDesign: (x, y, w, h, action) => {
          hits.push({ id: '', x, y, w, h, action });
        },
        exitToLobby: () => {},
        host,
      };
      texts.length = 0;
      expect(() => {
        if (r.isFullScreen && r.isFullScreen()) {
          r.renderScreen!(makeGameSlotApi(env, layout));
        } else {
          drawGameShell(env, layout, model, r);
          r.renderOverlay!(makeGameSlotApi(env, layout));
        }
      }).not.toThrow();
      // 用调试快照里的语义 id 给本帧热区命名（同一坐标顺序一致）
      const snap = dbg.snapshot();
      const pool = snap.hits.slice() as Array<{ id: string; x: number; y: number; w: number; h: number }>;
      for (const h of hits) {
        const idx = pool.findIndex((s) => Math.abs(s.x - h.x) < 0.01 && Math.abs(s.y - h.y) < 0.01 && Math.abs(s.w - h.w) < 0.01 && Math.abs(s.h - h.h) < 0.01);
        if (idx >= 0) {
          h.id = pool[idx].id;
          pool.splice(idx, 1);
        }
      }
      return { model, snap, layout };
    };
    const clickId = (id: string): boolean => {
      const h = [...hits].reverse().find((x) => x.id === id);
      if (!h) return false;
      h.action();
      return true;
    };
    const advance = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
    };

    /* ---------- 开局准备页（房间）：添加/移除机器人、选目标分与每回合时间、邀请好友、开始游戏 ---------- */
    let fr = renderFrame();
    let snap = dbg.snapshot();
    expect(r.isFullScreen!()).toBe(true);
    expect(snap.mode).toBe('room');
    expect(fr.model.bottomHeight).toBe(0);
    expect(fr.model.players).toEqual([]);
    const roomTexts = texts.join('|');
    expect(roomTexts).toContain('开张准备');
    expect(roomTexts).toContain('4/4 位玩家');
    expect(roomTexts).toContain('目标美味星');
    expect(roomTexts).toContain('每回合时间');
    expect(roomTexts).toContain('邀请好友');
    expect(roomTexts).toContain('开张营业');
    expect(snap.room.bots).toEqual(['小满', '栗子', '阿柚']);
    expect(snap.room.targetPoints).toBe(15);
    expect(snap.room.turnTimeoutSeconds).toBe(120);
    expect(hits.some((h) => h.id === 'room:back')).toBe(true);
    expect(hits.some((h) => h.id === 'room:invite')).toBe(true);
    expect(hits.some((h) => h.id === 'room:start')).toBe(true);
    for (const id of ['room:removeBot:0', 'room:removeBot:1', 'room:removeBot:2', 'room:target:12', 'room:target:15', 'room:target:18', 'room:time:60', 'room:time:120', 'room:time:180', 'room:time:300']) {
      expect(hits.some((h) => h.id === id)).toBe(true);
    }
    // 默认 3 个机器人已满员 → 不出现「添加机器人」
    expect(hits.some((h) => h.id === 'room:addBot')).toBe(false);

    // 邀请好友：单测宿主未提供分享能力 → 兜底 Toast
    expect(clickId('room:invite')).toBe(true);
    renderFrame();
    expect(dbg.snapshot().ui.toast).toBe('好友对战马上就来，先和猫猫伙伴练练手吧～');

    // 目标分 / 每回合时间 选项切换
    renderFrame();
    expect(clickId('room:target:18')).toBe(true);
    renderFrame();
    expect(dbg.snapshot().room.targetPoints).toBe(18);
    expect(clickId('room:target:15')).toBe(true);
    renderFrame();
    expect(clickId('room:time:180')).toBe(true);
    renderFrame();
    expect(dbg.snapshot().room.turnTimeoutSeconds).toBe(180);
    expect(clickId('room:time:120')).toBe(true);
    renderFrame();

    // 移除全部机器人 → 至少再来 1 位玩家（开始按钮禁用，硬点也不进对局）
    for (let i = 0; i < 3; i++) {
      renderFrame();
      expect(clickId('room:removeBot:0')).toBe(true);
    }
    renderFrame();
    snap = dbg.snapshot();
    expect(snap.room.players).toBe(1);
    expect(snap.room.canStart).toBe(false);
    expect(texts.join('|')).toContain('至少再来 1 位玩家');
    expect(clickId('room:start')).toBe(true);
    renderFrame();
    expect(dbg.snapshot().mode).toBe('room');

    // 加回 3 位机器人（2~4 人可开）
    for (let i = 0; i < 3; i++) {
      renderFrame();
      expect(clickId('room:addBot')).toBe(true);
    }
    renderFrame();
    snap = dbg.snapshot();
    expect(snap.room.bots).toEqual(['小满', '栗子', '阿柚']);
    expect(snap.room.canStart).toBe(true);
    expect(texts.join('|')).toContain('开张营业');
    expect(clickId('room:start')).toBe(true);
    renderFrame();
    snap = dbg.snapshot();
    expect(snap.mode).toBe('game');
    expect(r.isFullScreen!()).toBe(false);
    expect(snap.players.length).toBe(4);
    expect(snap.config.targetPoints).toBe(15);
    expect(snap.config.turnTimeoutSeconds).toBe(120);

    /* ---------- 对局初始帧：模型 + 文案（喵喵主题） ---------- */
    fr = renderFrame();
    expect(fr.model.bottomHeight).toBe(183);
    expect(fr.model.players.length).toBe(3);
    expect(fr.model.roundText).toBe('第 1 轮');
    expect(fr.model.ticker.tag).toBe('对局记录');
    expect(fr.model.tickerButton && fr.model.tickerButton.icon).toBe('chat');
    expect(texts.join('|')).toContain('第 1 轮');
    expect(dbg.snapshot().ui.toast).toBeNull();
    // S6 返工2：我方回合状态胶囊带倒计时（默认每回合 120 秒 → 2:00）
    if (dbg.snapshot().myTurn) {
      expect(fr.model.pill && fr.model.pill.timer).toBe('2:00');
      expect(texts.join('|')).toContain('2:00');
    }
    // 热区：12 张明牌 + 3 牌堆 + 5 顾客 + 6 银行 + 3 对手 + 播报条 + 聊天入口
    const ids = new Set(hits.map((h) => h.id));
    expect([...ids].filter((i) => i.startsWith('card:')).length).toBe(12);
    expect([...ids].filter((i) => i.startsWith('deck:')).length).toBe(3);
    expect([...ids].filter((i) => i.startsWith('patron:p')).length).toBe(5);
    expect([...ids].filter((i) => i.startsWith('bank:')).length).toBe(6);
    expect([...ids].filter((i) => i.startsWith('opp:')).length).toBe(3);
    expect(ids.has('ticker')).toBe(true);
    expect(ids.has('chat:open')).toBe(true);

    // AI 托管：推进会一直走到本机玩家回合（或直接结算）
    let guard = 0;
    while (!dbg.snapshot().myTurn && !dbg.snapshot().ended && guard < 200) {
      guard += 1;
      await advance(200);
      renderFrame();
    }
    snap = dbg.snapshot();
    expect(snap.myTurn || snap.ended).toBe(true);

    /* ---------- S6 返工：常备 5 种齐全时自适应换行（全部 chip 都在面板内） ---------- */
    expect(typeof dbg.grantAllBonuses).toBe('function');
    expect(dbg.grantAllBonuses()).toBe(true);
    await advance(20);
    fr = renderFrame();
    snap = dbg.snapshot();
    expect(snap.me.bonuses).toMatchObject({ res_1: expect.any(Number), res_2: expect.any(Number), res_3: expect.any(Number), res_4: expect.any(Number), res_5: expect.any(Number) });
    for (const k of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5']) expect(snap.me.bonuses[k]).toBeGreaterThan(0);
    expect(snap.layoutDebug.bonusOverflow).toBe(true);
    expect(snap.layoutDebug.bonusChips.length).toBe(5);
    expect(snap.layoutDebug.bonusChips.map((c: any) => c.id)).toEqual(['res_1', 'res_2', 'res_3', 'res_4', 'res_5']);
    // 资产区面板：设计 x 10..380，内边距 8 → chip 必须全部落在 18..372 且纵向在资产区（底部面板 205 高，资产区从 bottom.y+62 开始）
    for (const chip of snap.layoutDebug.bonusChips) {
      expect(chip.x).toBeGreaterThanOrEqual(18 - 0.01);
      expect(chip.x + chip.w).toBeLessThanOrEqual(372 + 0.01);
      expect(chip.w).toBeGreaterThan(30);
    }
    // 底部面板因常备换行加高 22（183 → 205），五个 chip 纵向都落在资产区内
    expect(fr.model.bottomHeight).toBe(205);
    const assetsTop = fr.layout.bottom.y + 56 + 6;
    const assetsBottom = fr.layout.bottom.y + fr.model.bottomHeight;
    for (const chip of snap.layoutDebug.bonusChips) {
      expect(chip.y).toBeGreaterThanOrEqual(assetsTop - 0.01);
      expect(chip.y + chip.h).toBeLessThanOrEqual(assetsBottom + 0.01);
    }
    // 常备文案「+n」5 个都画出来了（fillText 记录）
    expect(texts.join('|')).toContain('+1');

    // 非我方回合点资源 → 提示；这里在 AI 回合时测试（若开局首座就是 AI 已过；构造方式：开局第一帧若 AI 回合点一下）
    // 选食材确认条：当前若是 MAIN_ACTION 就点 3 种可用银行资源
    if (snap.myTurn && snap.phase === 'MAIN_ACTION') {
      /* ---------- S6 返工：局内聊天（唤键盘 → 输入 → 发送 → 弹幕飘过；记录保留 → 关闭面板） ---------- */
      renderFrame();
      expect(clickId('chat:open')).toBe(true);
      fr = renderFrame();
      expect(dbg.snapshot().chat.open).toBe(true);
      expect(hits.some((h) => h.id === 'chat:panel')).toBe(true);
      expect(hits.some((h) => h.id === 'chat:input')).toBe(true);
      expect(hits.some((h) => h.id === 'chat:send')).toBe(true);
      expect(hits.some((h) => h.id === 'chat:close')).toBe(true);
      expect(texts.join('|')).toContain('局内聊天');
      expect(texts.join('|')).toContain('说点什么…');
      // 点输入框 → 唤起键盘（maxLength 40）
      expect(clickId('chat:input')).toBe(true);
      renderFrame();
      expect(kbCalls.shown.length).toBe(1);
      expect(kbCalls.shown[0].maxLength).toBe(40);
      expect(dbg.snapshot().chat.kbOpen).toBe(true);
      // 键盘输入 → 草稿；确认发送 → 进入记录 + 生成弹幕 + 收起键盘
      r.onKeyboardInput!('你好呀');
      renderFrame();
      expect(dbg.snapshot().chat.draft).toBe('你好呀');
      expect(texts.join('|')).toContain('你好呀');
      r.onKeyboardConfirm!('你好呀');
      renderFrame();
      snap = dbg.snapshot();
      expect(snap.chat.kbOpen).toBe(false);
      expect(kbCalls.hidden).toBe(1);
      expect(snap.chat.draft).toBe('');
      const selfMsg = snap.chat.messages.find((m: any) => m.self && m.text === '你好呀');
      expect(selfMsg).toBeTruthy();
      expect(selfMsg.name).toBe('小刘');
      expect(snap.chat.danmaku.some((d: any) => d.self && d.text === '你好呀')).toBe(true);
      expect(texts.join('|')).toContain('你好呀');
      // 弹幕定时器：60ms 后仍存活；走完寿命（>10s）自动清空
      await advance(60);
      renderFrame();
      expect(dbg.snapshot().chat.danmaku.some((d: any) => d.self && d.text === '你好呀')).toBe(true);
      await advance(12000);
      renderFrame();
      expect(dbg.snapshot().chat.danmaku.length).toBe(0);
      // 聊天记录仍在；关闭面板
      expect(dbg.snapshot().chat.messages.some((m: any) => m.self && m.text === '你好呀')).toBe(true);
      expect(clickId('chat:close')).toBe(true);
      renderFrame();
      expect(dbg.snapshot().chat.open).toBe(false);
      snap = dbg.snapshot();
      renderFrame();

      const avail = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'].filter((id) => snap.bank[id] > 0);
      for (const id of avail.slice(0, 3)) {
        renderFrame();
        expect(clickId(`bank:${id}`)).toBe(true);
      }
      fr = renderFrame();
      snap = dbg.snapshot();
      expect(Object.keys(snap.ui.selected).length).toBeGreaterThan(0);
      expect(texts.join('|')).toContain('收集');
      expect(clickId('confirm:take')).toBe(true);
      const vBefore = snap.stateVersion;
      // 提交生效（stateVersion 前进；可能已结算）
      snap = dbg.snapshot();
      expect(snap.stateVersion).toBeGreaterThan(vBefore);
    }

    /* ---------- S6 返工：有人说话就飘弹幕——机器人对手在行动时按主题短语发言（在下方自动对局循环里断言） ---------- */
    const catChat = new GemsTheme('cat_patisserie').botChatLines;
    const botBefore = dbg.snapshot().chat.messages.filter((m: any) => !m.self).length;
    let botMsg: any = null;

    // 卡牌详情：轮到我方 MAIN_ACTION 时点一张明牌 → 抽屉打开 → 关闭
    guard = 0;
    while (!dbg.snapshot().ended && !(dbg.snapshot().myTurn && dbg.snapshot().phase === 'MAIN_ACTION') && guard < 300) {
      guard += 1;
      await advance(200);
      renderFrame();
    }
    snap = dbg.snapshot();
    if (!snap.ended) {
      expect(snap.myTurn).toBe(true);
      renderFrame();
      const cardHit = hits.find((h) => h.id.startsWith('card:'))!;
      expect(cardHit).toBeTruthy();
      const cardHitId = cardHit.id;
      cardHit.action();
      fr = renderFrame();
      snap = dbg.snapshot();
      expect(snap.ui.sheet && snap.ui.sheet.cardId).toBeTruthy();
      const cardId = snap.ui.sheet.cardId as string;
      expect(hits.some((h) => h.id === 'sheet:panel')).toBe(true);
      expect(hits.some((h) => h.id === 'sheet:close')).toBe(true);
      // 点遮罩关闭
      expect(clickId('scrim')).toBe(true);
      renderFrame();
      expect(dbg.snapshot().ui.sheet).toBeNull();

      // 预留这张明牌（若有空位）
      if (dbg.snapshot().hints.canReserve) {
        const before = dbg.snapshot().stateVersion;
        renderFrame();
        expect(clickId(cardHitId)).toBe(true);
        renderFrame();
        expect(clickId('sheet:reserve')).toBe(true);
        renderFrame();
        snap = dbg.snapshot();
        if (snap.stateVersion > before) {
          expect(snap.ui.sheet).toBeNull();
        }
      }

      // 对局记录 + 拖动滚动 + 关闭
      if (!dbg.snapshot().ended && dbg.snapshot().myTurn) {
        renderFrame();
        if (clickId('ticker')) {
          renderFrame();
          expect(dbg.snapshot().ui.logOpen).toBe(true);
          expect(hits.some((h) => h.id === 'log:panel')).toBe(true);
          const maxScroll = dbg.snapshot().ui.logMaxScroll;
          if (maxScroll > 0) {
            r.onPointerDown!(0, 500);
            r.onPointerMove!(0, 300);
            r.onPointerUp!(0, 300);
            renderFrame();
            expect(dbg.snapshot().ui.logScroll).toBeGreaterThan(0);
          }
          expect(clickId('log:close')).toBe(true);
          renderFrame();
          expect(dbg.snapshot().ui.logOpen).toBe(false);
        }
      }
    }

    // 自动把整局打完：每轮先把 AI 托管跑完，轮到我方就用内核策略提交（走真实 action：按快照选最省事的方式）
    guard = 0;
    let safety = 0;
    while (!dbg.snapshot().ended && safety < 6000) {
      safety += 1;
      await advance(200);
      renderFrame();
      snap = dbg.snapshot();
      // S6 返工：抓到机器人新发言 → 记录 + 当帧弹幕 + 文本已绘制
      if (!botMsg) {
        const bots = snap.chat.messages.filter((m: any) => !m.self);
        if (bots.length > botBefore) {
          botMsg = bots[bots.length - 1];
          expect(catChat).toContain(botMsg.text);
          expect(['小满', '栗子', '阿柚']).toContain(botMsg.name);
          expect(snap.chat.danmaku.some((d: any) => !d.self && d.text === botMsg.text && d.name === botMsg.name)).toBe(true);
          expect(texts.join('|')).toContain(botMsg.text);
        }
      }
      if (snap.ended) break;
      if (!snap.myTurn) continue;
      if (snap.phase === 'DISCARD_RESOURCES' || (snap.mustDiscard > 0 && totalReserved(snap.me) > 10)) {
        // 用弃牌界面步进器弃到不超限：逐个资源点 + 直到满足
        const need = snap.mustDiscard > 0 ? snap.mustDiscard : Math.max(0, totalReserved(snap.me) - 10);
        let left = need;
        for (const id of ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild']) {
          let have = snap.me.resources[id] || 0;
          while (have > 0 && left > 0) {
            renderFrame();
            clickId(`discard:plus:${id}`);
            left -= 1;
            have -= 1;
          }
          if (left <= 0) break;
        }
        renderFrame();
        clickId('discard:confirm');
        renderFrame();
        continue;
      }
      if (snap.phase === 'CHOOSE_PATRON') {
        renderFrame();
        const pick = `patron:${snap.eligiblePatronIds[0]}`;
        // 多项列表里再点一次确保选中，然后确认
        if (!clickId('patron:confirm')) {
          clickId(pick);
          renderFrame();
          clickId('patron:confirm');
        }
        renderFrame();
        continue;
      }
      // MAIN_ACTION：按快照自己做决策（优先买卡 → 预留 → 收集）
      const before = snap.stateVersion;
      const acted = autoMainAction(dbg, renderFrame, clickId);
      if (!acted) break;
      guard = 0;
      // 等界面落地
      for (let i = 0; i < 5 && dbg.snapshot().stateVersion === before && !dbg.snapshot().ended; i++) await advance(20);
      renderFrame();
    }
    snap = dbg.snapshot();
    expect(snap.ended).toBe(true);
    expect(snap.rankings && snap.rankings.length).toBe(4);
    // S6 返工：整局里机器人发过言（按主题短语）且弹幕曾随发言飘出
    expect(botMsg).toBeTruthy();
    expect(snap.chat.botChatCount).toBeGreaterThanOrEqual(1);
    expect(snap.chat.messages.some((m: any) => m.self && m.text === '你好呀')).toBe(true);
    fr = renderFrame();
    expect(texts.join('|')).toContain('本局小结');
    expect(hits.some((h) => h.id === 'result:block')).toBe(true);
    expect(hits.some((h) => h.id === 'result:again')).toBe(true);
    expect(hits.some((h) => h.id === 'result:back')).toBe(true);

    // 再来一局：重新发牌、回到第 1 轮、分数归零
    expect(clickId('result:again')).toBe(true);
    fr = renderFrame();
    snap = dbg.snapshot();
    expect(snap.ended).toBe(false);
    expect(snap.round).toBe(1);
    expect(snap.me.points).toBe(0);
    expect(snap.events.length).toBe(0);
    // 让 AI 首次托管定时器走完再释放
    await advance(200);
    r.dispose!();
    vi.useRealTimers();
    delete (globalThis as any).__BGH_TEST__;
  });

  it('准备页自定义配置（经典主题）：只留 1 个机器人（2 人局）+ 目标分 18 + 每回合 180 秒 → 对局按选择生效', async () => {
    setTheme('classic_grid');
    (globalThis as any).__BGH_TEST__ = true;
    vi.useFakeTimers();
    const { ctx, texts } = makeFakeCanvas();
    const host = makeFakeHost('classic_grid', ctx);
    const { createGemsRenderer } = await import('../../apps/minigame/src/games/gems/renderer.ts');
    const r = createGemsRenderer(host);
    const readyP = r.ready();
    await vi.advanceTimersByTimeAsync(20);
    await readyP;
    const dbg = (globalThis as any).__bghGemsDebug;
    const view = { width: 390, height: 844, dpr: 2, safeTop: 54, safeBottom: 34 };
    let hits: HitRec[] = [];
    const frame = () => {
      const model: GameShellModel = r.getShellModel();
      const layout = computeGameShellLayout(view, {
        hasBanner: !!model.banner,
        playersCount: model.players.length,
        bottomHeight: model.bottomHeight,
        demoBar: false,
      });
      hits = [];
      const env: GameShellEnv = {
        ctx,
        P: getUiPalette(getThemeRuntime()),
        theme: getThemeRuntime(),
        k: 2,
        now: 1700000000000,
        capsuleRightDesign: 0,
        setDisplay: () => {},
        setBody: () => {},
        addHitDesign: (x, y, w, h, action) => {
          hits.push({ id: '', x, y, w, h, action });
        },
        exitToLobby: () => {},
        host,
      };
      texts.length = 0;
      expect(() => {
        if (r.isFullScreen && r.isFullScreen()) r.renderScreen!(makeGameSlotApi(env, layout));
        else {
          drawGameShell(env, layout, model, r);
          r.renderOverlay!(makeGameSlotApi(env, layout));
        }
      }).not.toThrow();
      const snap = dbg.snapshot();
      const pool = snap.hits.slice() as Array<{ id: string; x: number; y: number; w: number; h: number }>;
      for (const h of hits) {
        const idx = pool.findIndex((s) => Math.abs(s.x - h.x) < 0.01 && Math.abs(s.y - h.y) < 0.01 && Math.abs(s.w - h.w) < 0.01 && Math.abs(s.h - h.h) < 0.01);
        if (idx >= 0) {
          h.id = pool[idx].id;
          pool.splice(idx, 1);
        }
      }
      return { model, snap };
    };
    const click = (id: string): boolean => {
      const h = [...hits].reverse().find((x) => x.id === id);
      if (!h) return false;
      h.action();
      return true;
    };

    // 经典主题准备页：主题化文案 + 经典 AI 昵称
    frame();
    let snap = dbg.snapshot();
    expect(snap.mode).toBe('room');
    expect(snap.themeId).toBe('classic_grid');
    expect(texts.join('|')).toContain('开局准备');
    expect(texts.join('|')).toContain('目标声望');
    expect(texts.join('|')).toContain('开始对局');
    expect(snap.room.bots).toEqual(['云舟', '墨白', '青禾']);
    // 移除 2 个机器人 → 2 人局（自己 + 青禾）
    for (let i = 0; i < 2; i++) {
      frame();
      expect(click('room:removeBot:0')).toBe(true);
    }
    frame();
    snap = dbg.snapshot();
    expect(snap.room.bots).toEqual(['青禾']);
    expect(snap.room.players).toBe(2);
    expect(snap.room.canStart).toBe(true);
    // 自定义目标分 18 / 每回合 180 秒
    expect(click('room:target:18')).toBe(true);
    frame();
    expect(click('room:time:180')).toBe(true);
    frame();
    snap = dbg.snapshot();
    expect(snap.room.targetPoints).toBe(18);
    expect(snap.room.turnTimeoutSeconds).toBe(180);
    // 开始对局：会话按房间选择生效（2 席 / 18 分 / 180 秒）
    expect(click('room:start')).toBe(true);
    frame();
    snap = dbg.snapshot();
    expect(snap.mode).toBe('game');
    expect(snap.players.map((p: any) => p.id)).toEqual(['p1', 'p2']);
    expect(snap.players[1].nickname).toBe('青禾');
    expect(snap.players[1].isBot).toBe(true);
    expect(snap.config.targetPoints).toBe(18);
    expect(snap.config.turnTimeoutSeconds).toBe(180);
    // S6 返工2：局内倒计时按所选的 180 秒（3:00）走（推进到本机玩家回合再断言）
    let guard2 = 0;
    while (!dbg.snapshot().myTurn && !dbg.snapshot().ended && guard2 < 200) {
      guard2 += 1;
      await vi.advanceTimersByTimeAsync(50);
      frame();
    }
    const fr2 = frame();
    snap = dbg.snapshot();
    expect(snap.timer.totalSeconds).toBe(180);
    expect(snap.myTurn).toBe(true);
    expect(snap.timer.active).toBe(true);
    expect(fr2.model.pill && fr2.model.pill.timer).toBe('3:00');
    expect(texts.join('|')).toContain('3:00');
    r.dispose!();
    vi.useRealTimers();
    delete (globalThis as any).__BGH_TEST__;
  });

  it('S6 返工2：回合倒计时（按准备页所选 1 分钟）+ 归零自动 AI 托管（AI 厨师帮你烘焙中）+ 点「我回来了」收回控制权', async () => {
    setTheme('cat_patisserie');
    (globalThis as any).__BGH_TEST__ = true;
    vi.useFakeTimers();
    const { ctx, texts } = makeFakeCanvas();
    const host = makeFakeHost('cat_patisserie', ctx);
    const { createGemsRenderer } = await import('../../apps/minigame/src/games/gems/renderer.ts');
    const r = createGemsRenderer(host);
    const readyP = r.ready();
    await vi.advanceTimersByTimeAsync(20);
    await readyP;
    const dbg = (globalThis as any).__bghGemsDebug;
    const view = { width: 390, height: 844, dpr: 2, safeTop: 54, safeBottom: 34 };
    let hits: HitRec[] = [];
    const frame = () => {
      const model: GameShellModel = r.getShellModel();
      const layout = computeGameShellLayout(view, {
        hasBanner: !!model.banner,
        playersCount: model.players.length,
        bottomHeight: model.bottomHeight,
        demoBar: false,
      });
      hits = [];
      const env: GameShellEnv = {
        ctx,
        P: getUiPalette(getThemeRuntime()),
        theme: getThemeRuntime(),
        k: 2,
        now: 1700000000000,
        capsuleRightDesign: 0,
        setDisplay: () => {},
        setBody: () => {},
        addHitDesign: (x, y, w, h, action) => {
          hits.push({ id: '', x, y, w, h, action });
        },
        exitToLobby: () => {},
        host,
      };
      texts.length = 0;
      expect(() => {
        if (r.isFullScreen && r.isFullScreen()) r.renderScreen!(makeGameSlotApi(env, layout));
        else {
          drawGameShell(env, layout, model, r);
          r.renderOverlay!(makeGameSlotApi(env, layout));
        }
      }).not.toThrow();
      const snap = dbg.snapshot();
      const pool = snap.hits.slice() as Array<{ id: string; x: number; y: number; w: number; h: number }>;
      for (const h of hits) {
        const idx = pool.findIndex((s) => Math.abs(s.x - h.x) < 0.01 && Math.abs(s.y - h.y) < 0.01 && Math.abs(s.w - h.w) < 0.01 && Math.abs(s.h - h.h) < 0.01);
        if (idx >= 0) {
          h.id = pool[idx].id;
          pool.splice(idx, 1);
        }
      }
      return { model, snap };
    };
    const click = (id: string): boolean => {
      const h = [...hits].reverse().find((x) => x.id === id);
      if (!h) return false;
      h.action();
      return true;
    };
    const advance = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
    };

    // 准备页选「1 分钟」（每回合 60 秒）→ 开始对局
    frame();
    expect(click('room:time:60')).toBe(true);
    frame();
    expect(dbg.snapshot().room.turnTimeoutSeconds).toBe(60);
    expect(click('room:start')).toBe(true);
    frame();
    let snap = dbg.snapshot();
    expect(snap.mode).toBe('game');
    expect(snap.config.turnTimeoutSeconds).toBe(60);
    expect(snap.timer.totalSeconds).toBe(60);
    let guard = 0;
    while (!dbg.snapshot().myTurn && !dbg.snapshot().ended && guard < 200) {
      guard += 1;
      await advance(50);
      frame();
    }
    let fr = frame();
    snap = dbg.snapshot();
    expect(snap.myTurn).toBe(true);

    // ① 我方回合：状态胶囊 = 「轮到你啦…」+ 倒计时 1:00（与准备页所选的 60 秒一致）
    expect(snap.timer.active).toBe(true);
    expect(snap.timer.autoPilot).toBe(false);
    expect(snap.timer.secondsLeft).toBe(60);
    expect(fr.model.pill && fr.model.pill.text).toContain('轮到你啦');
    expect(fr.model.pill && fr.model.pill.timer).toBe('1:00');
    expect(fr.model.pill && fr.model.pill.tone).toBe('prompt');
    expect(texts.join('|')).toContain('1:00');

    // ② 真实走动 1.5 秒 → 0:59
    await advance(1500);
    fr = frame();
    expect(dbg.snapshot().timer.secondsLeft).toBe(59);
    expect(fr.model.pill && fr.model.pill.timer).toBe('0:59');
    expect(texts.join('|')).toContain('0:59');

    // ③ 剩余 ≤10 秒 → 告急态（urgent + 计时变红）
    await advance(49000); // 累计 50.5 秒 → 剩 9.5 秒（向上取整显示 0:10）
    fr = frame();
    expect(dbg.snapshot().timer.secondsLeft).toBe(10);
    expect(fr.model.pill && fr.model.pill.timer).toBe('0:10');
    expect(fr.model.pill && fr.model.pill.tone).toBe('urgent');
    expect(fr.model.pill && fr.model.pill.timerUrgent).toBe(true);
    expect(texts.join('|')).toContain('0:10');

    // ④ 再走 9.8 秒越过 60 秒 → 真实时钟触发超时：自动进入 AI 托管，AI 已代走我方一步
    const vBefore = dbg.snapshot().stateVersion;
    await advance(9800);
    fr = frame();
    snap = dbg.snapshot();
    expect(snap.timer.autoPilot).toBe(true);
    expect(snap.timer.active).toBe(false);
    expect(snap.stateVersion).toBeGreaterThan(vBefore);
    expect(snap.ui.toast).toBe('时间到啦，AI 厨师先来帮你烘焙～');
    const autoTexts = texts.join('|');
    expect(autoTexts).toContain('AI 厨师帮你烘焙中');
    expect(autoTexts).toContain('我回来了');
    expect(hits.some((h) => h.id === 'auto:back')).toBe(true);
    expect(hits.some((h) => h.id === 'auto:bar')).toBe(true);
    // 托管态：胶囊换成「AI 厨师代打中」；播报条聊天入口让位给托管横条
    expect(fr.model.pill && fr.model.pill.text).toBe('AI 厨师代打中');
    expect(fr.model.pill && fr.model.pill.timer).toBeFalsy();
    expect(fr.model.tickerButton).toBeFalsy();
    expect(hits.some((h) => h.id === 'ticker')).toBe(false);
    expect(hits.some((h) => h.id === 'chat:open')).toBe(false);

    // ⑤ 托管期间手动出牌被拦截：点银行食材 → 提示点「我回来了」可接手，状态不变、不产生已选
    const vBlocked = dbg.snapshot().stateVersion;
    expect(click('bank:res_1')).toBe(true);
    frame();
    snap = dbg.snapshot();
    expect(snap.stateVersion).toBe(vBlocked);
    expect(snap.ui.toast).toBe('AI 厨师正在帮你烘焙，点「我回来了」就能接手哦');
    expect(Object.keys(snap.ui.selected).length).toBe(0);
    // 托管继续自动推进（AI 代打我方与 AI 对手回合）
    await advance(900);
    frame();
    expect(dbg.snapshot().stateVersion).toBeGreaterThan(vBlocked);
    expect(dbg.snapshot().timer.autoPilot).toBe(true);

    // ⑥ 点「我回来了」→ 收回控制权；回到我方回合后重新获得满额 1:00 倒计时，手动操作恢复
    expect(click('auto:back')).toBe(true);
    frame();
    snap = dbg.snapshot();
    expect(snap.timer.autoPilot).toBe(false);
    expect(snap.ui.toast).toBe('欢迎回来，甜品台交还给你啦！');
    expect(hits.some((h) => h.id === 'auto:back')).toBe(false);
    guard = 0;
    while (!dbg.snapshot().myTurn && !dbg.snapshot().ended && guard < 400) {
      guard += 1;
      await advance(60);
      frame();
    }
    fr = frame();
    snap = dbg.snapshot();
    expect(snap.myTurn).toBe(true);
    expect(snap.timer.active).toBe(true);
    expect(snap.timer.secondsLeft).toBe(60);
    expect(fr.model.pill && fr.model.pill.timer).toBe('1:00');
    expect(fr.model.tickerButton && fr.model.tickerButton.icon).toBe('chat');
    if (snap.phase === 'MAIN_ACTION') {
      const pick = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'].find((id) => snap.bank[id] > 0);
      if (pick) {
        frame();
        expect(click(`bank:${pick}`)).toBe(true);
        frame();
        snap = dbg.snapshot();
        expect(snap.ui.selected[pick]).toBe(1);
        expect(snap.ui.toast).not.toBe('AI 厨师正在帮你烘焙，点「我回来了」就能接手哦');
      }
    }
    r.dispose!();
    vi.useRealTimers();
    delete (globalThis as any).__BGH_TEST__;
  });
});

function totalReserved(me: any): number {
  return ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'].reduce((s, id) => s + (me.resources[id] || 0), 0);
}

/** 用界面语义操作走一步 MAIN_ACTION（买/预留/收集）；返回是否成功触发一次状态变化 */
function autoMainAction(dbg: any, renderFrame: () => any, clickId: (id: string) => boolean): boolean {
  const before = dbg.snapshot().stateVersion;
  let snap = dbg.snapshot();
  // 1) 买得起且有分/低费的卡：打开卡牌详情 → 购买
  const tiers = ['tier_3', 'tier_2', 'tier_1'];
  const boardHits: Array<{ hitId: string; cardId: string }> = [];
  for (const t of tiers) {
    for (let i = 0; i < 4; i++) {
      const c = snap.boardCards[t] && snap.boardCards[t][i];
      if (c) boardHits.push({ hitId: `card:${t}:${i}`, cardId: c.id });
    }
  }
  const buyable = boardHits.find((x) => snap.hints.board[x.cardId] && snap.hints.board[x.cardId].status !== 'no' && snap.hints.affordableBoardCardIds.includes(x.cardId));
  if (buyable) {
    renderFrame();
    clickId(buyable.hitId);
    renderFrame();
    clickId('sheet:buy');
    renderFrame();
    if (dbg.snapshot().stateVersion > before) return true;
    renderFrame();
    clickId('scrim');
  }
  // 2) 无预留位限制时预留一张明牌
  snap = dbg.snapshot();
  if (snap.hints.canReserve && boardHits.length) {
    const pick = boardHits.find((x) => snap.boardCards[x.hitId.split(':')[1]][Number(x.hitId.split(':')[2])])!;
    renderFrame();
    clickId(pick.hitId);
    renderFrame();
    clickId('sheet:reserve');
    renderFrame();
    if (dbg.snapshot().stateVersion > before) return true;
    renderFrame();
    clickId('scrim');
  }
  // 3) 收集：优先凑 3 种，若只有 2 种可拿则按规则拿；银行不足 4 时改用 2 同色
  snap = dbg.snapshot();
  const rs = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'] as const;
  const avail = rs.filter((r) => snap.bank[r] > 0);
  if (avail.length >= 3) {
    for (const id of avail.slice(0, 3)) {
      renderFrame();
      clickId(`bank:${id}`);
    }
    renderFrame();
    clickId('confirm:take');
    renderFrame();
    return dbg.snapshot().stateVersion > before;
  }
  if (avail.length === 2) {
    for (const id of avail) {
      renderFrame();
      clickId(`bank:${id}`);
    }
    renderFrame();
    clickId('confirm:take');
    renderFrame();
    if (dbg.snapshot().stateVersion > before) return true;
    renderFrame();
    clickId('confirm:clear');
  }
  const two = rs.find((r) => snap.bank[r] >= 4);
  if (two) {
    renderFrame();
    clickId(`bank:${two}`);
    renderFrame();
    clickId(`bank:${two}`);
    renderFrame();
    clickId('confirm:take');
    renderFrame();
    return dbg.snapshot().stateVersion > before;
  }
  void avail;
  return false;
}
