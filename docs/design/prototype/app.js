/* ==========================================================================
 * 喵喵甜品屋 · 可点击高保真 UI 原型（纯设计稿，非产品代码）
 * - 本地演示规则与状态，无后端；卡表来自 data.js（与设计文档一致）
 * - 主题词典对应 docs/design/theme-cat-patisserie.md
 * ========================================================================== */
(function () {
  'use strict';

  // ======================================================================
  // 1. 主题词典（喵喵甜品屋）
  // ======================================================================
  const RES = [
    { key: 'res_1', label: '奶油', short: '奶', emoji: '🍦', main: '#FFDDA8', soft: '#FFF3DF' },
    { key: 'res_2', label: '蓝莓', short: '蓝', emoji: '🫐', main: '#8E9BFF', soft: '#E6E9FF' },
    { key: 'res_3', label: '抹茶', short: '抹', emoji: '🍵', main: '#9BD48A', soft: '#E8F6E2' },
    { key: 'res_4', label: '草莓', short: '草', emoji: '🍓', main: '#FF8AA0', soft: '#FFE4EA' },
    { key: 'res_5', label: '可可', short: '可', emoji: '🍫', main: '#B07C5C', soft: '#F0E2D8' },
    { key: 'wild', label: '金蜂蜜', short: '蜜', emoji: '🍯', main: '#FFC857', soft: '#FFF3D1' },
  ];
  const BASE = [0, 1, 2, 3, 4];

  // ---- 插画工厂（art.js）快捷方法 ----
  const ART = window.ProtoArt;
  const ico = (i) => ART.resIcon(i);
  const catKey = (p) => {
    if (!p) return 'me';
    if (p.isBot) return 'bot-' + String(p.name || '').replace(/^机器人·/, '');
    if (p.id === 'me' || p.name === '阿明') return 'me';
    return p.avatar || 'me';
  };
  const avatarHtml = (p, cls) => '<span class="avatar ' + (cls || '') + '" style="background:' + (p.color || '#FFE1E8') + '">' + ART.catAvatar(p.avatar, catKey(p)) + '</span>';
  const patronFaceHtml = (pt) => '<span class="patron-face" style="background:' + pt.color + '">' + ART.catAvatar(pt.emoji, pt.id) + '</span>';
  const TIERS = {
    3: { name: '梦幻招牌', short: '招牌', emoji: '🎂', grad: 'linear-gradient(135deg,#FFF3D1,#FFE2B0)' },
    2: { name: '精致蛋糕', short: '精致', emoji: '🍰', grad: 'linear-gradient(135deg,#FFE4EA,#FFD0DE)' },
    1: { name: '日常小点', short: '小点', emoji: '🍪', grad: 'linear-gradient(135deg,#E8F6E2,#D5EFCB)' },
  };
  const PATRON_META = [
    ['p-01', '布丁奶奶', '😺', '#FFE4EA'],
    ['p-02', '薄荷小姐', '😻', '#E6E9FF'],
    ['p-03', '奶盖大叔', '😸', '#FFF3D1'],
    ['p-04', '摩卡少爷', '🐈', '#F0E2D8'],
    ['p-05', '可可婆婆', '😽', '#FFE4EA'],
    ['p-06', '团子妹妹', '🐱', '#E8F6E2'],
    ['p-07', '冰淇淋学长', '🐈‍⬛', '#E6E9FF'],
    ['p-08', '莓莓姐姐', '😼', '#FFE4EA'],
    ['p-09', '坚果爷爷', '🦁', '#FFF3D1'],
    ['p-10', '卷卷弟弟', '😹', '#F0E2D8'],
  ];
  const PATRONS = window.PROTO_DATA.patrons.map((req, i) => ({
    id: PATRON_META[i][0], name: PATRON_META[i][1], emoji: PATRON_META[i][2], color: PATRON_META[i][3], points: 3, req,
  }));
  const BOT_POOL = [
    { name: '奶糖', avatar: '🐈' },
    { name: '布丁', avatar: '😺' },
    { name: '芝麻', avatar: '🐈‍⬛' },
    { name: '年糕', avatar: '😻' },
  ];
  const BOT_COLORS = ['#E6E9FF', '#E8F6E2', '#FFF3D1', '#F0E2D8'];
  const BOT_REPLIES = [
    '喵～等你准备好就开席！',
    '我也要当最会烘焙的猫猫！',
    '这局我要拿好多美味星～',
    '快开始吧，小爪子已经等不及啦！',
  ];
  const SKINS = [
    { id: 'cat', name: '喵喵甜品屋', tag: '默认 · 免费', desc: '软糯手绘 · 15 张池插画 · 猫猫美食家', price: '使用中', state: 'current', grad: 'linear-gradient(135deg,#FFD9E4,#FFE9C9)', emoji: '🐱' },
    { id: 'geo', name: '几何小星球', tag: '内测 · 免费', desc: '极简扁平 · 同一玩法的第二套内置皮肤', price: '切换', state: 'free', grad: 'linear-gradient(135deg,#E6E9FF,#E8F6F4)', emoji: '🪐' },
    { id: 'candy', name: '云朵糖果铺', tag: '马卡龙扁平 · 积分', desc: '果冻质感 · 云朵与糖果世界', price: '800 积分', state: 'locked', grad: 'linear-gradient(135deg,#D9F0FF,#FFE4F3)', emoji: '☁️' },
    { id: 'plush', name: '毛绒森林茶会', tag: '毛毡质感 · 付费', desc: '90 张单卡插画 · 专属音效', price: '¥12', state: 'locked', grad: 'linear-gradient(135deg,#DCEFD9,#F4EBDD)', emoji: '🧸' },
    { id: 'pixel', name: '像素甜点街', tag: '像素风 · 付费', desc: '复古掌机 · 动态卡框', price: '¥18', state: 'locked', grad: 'linear-gradient(135deg,#EDE3FF,#FFE9E0)', emoji: '👾' },
  ];

  // ======================================================================
  // 2. 卡表
  // ======================================================================
  const ALL_CARDS = [];
  (function () {
    const seq = { 1: 0, 2: 0, 3: 0 };
    window.PROTO_DATA.cards.forEach(([tier, bonus, points, cost]) => {
      seq[tier] += 1;
      ALL_CARDS.push({
        id: 't' + tier + '-' + String(seq[tier]).padStart(2, '0'),
        tier, bonus, points, cost: cost.slice(),
      });
    });
  })();
  const CARD_BY_ID = {};
  ALL_CARDS.forEach((c) => { CARD_BY_ID[c.id] = c; });

  // ======================================================================
  // 3. 应用状态
  // ======================================================================
  function defaultRoom() {
    return {
      code: '482910',
      members: [
        { id: 'me', name: '阿明', avatar: '🐱', color: '#FFE1E8', isHost: true, ready: true, isBot: false },
      ],
      chat: [
        { kind: 'system', text: '房间已创建，把房号分享给朋友吧～' },
        { kind: 'system', text: '你是房主，添加机器人或等朋友加入后就能开席啦' },
      ],
    };
  }
  function defaultUI() {
    return { selected: [0, 0, 0, 0, 0, 0], sheet: null, blind: null, modal: null, discard: [0, 0, 0, 0, 0, 0], choosePatron: null, toast: null };
  }
  const app = {
    screen: 'lobby',
    user: { name: '阿明', avatar: '🐱', points: 1280 },
    room: defaultRoom(),
    game: null,
    ui: defaultUI(),
  };
  let toastTimer = null;
  let botTimer = null;
  let tickerHandle = null;

  // ======================================================================
  // 4. 规则引擎（与 docs/games/gems-core/rules-and-state-spec.md 一致）
  // ======================================================================
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const totalRes = (p) => p.res.reduce((a, b) => a + b, 0);
  const bonuses = (p) => {
    const b = [0, 0, 0, 0, 0];
    p.cards.forEach((c) => { b[c.bonus] += 1; });
    return b;
  };
  const currentPlayer = (g) => g.players.find((p) => p.seat === g.currentSeat);
  const cardName = (card) => TIERS[card.tier].name + '·' + RES[card.bonus].label;
  const patronById = (id) => PATRONS.find((p) => p.id === id);

  function newGame(members) {
    const n = members.length;
    const gemCount = n === 2 ? 4 : n === 3 ? 5 : 7;
    const bank = [gemCount, gemCount, gemCount, gemCount, gemCount, 5];
    const decks = { 1: [], 2: [], 3: [] };
    [1, 2, 3].forEach((tier) => { decks[tier] = shuffle(ALL_CARDS.filter((c) => c.tier === tier)); });
    const board = { 1: [], 2: [], 3: [] };
    [1, 2, 3].forEach((tier) => { for (let i = 0; i < 4; i++) board[tier].push(decks[tier].pop() || null); });
    const patrons = shuffle(PATRONS.slice()).slice(0, n + 1).map((p) => Object.assign({}, p));
    const startingSeat = Math.floor(Math.random() * n);
    return {
      config: { targetPoints: 15, turnTimeoutSeconds: 60 },
      phase: 'MAIN_ACTION',
      round: 1,
      startingSeat,
      currentSeat: startingSeat,
      finalRoundTriggered: false,
      bank, decks, board, patrons,
      players: members.map((m, i) => ({
        id: m.id, name: m.name, avatar: m.avatar, color: m.color, isBot: !!m.isBot, seat: i,
        res: [0, 0, 0, 0, 0, 0], cards: [], reserved: [], patrons: [], points: 0,
      })),
      events: [],
      eligiblePatrons: null,
      rankings: null,
      startedAt: Date.now(),
      endedAt: null,
      turnDeadline: null,
    };
  }

  function payment(card, p) {
    const b = bonuses(p);
    const pay = [0, 0, 0, 0, 0];
    let shortage = 0;
    for (let i = 0; i < 5; i++) {
      const need = Math.max(0, card.cost[i] - b[i]);
      pay[i] = Math.min(p.res[i], need);
      shortage += need - pay[i];
    }
    return { pay, wild: shortage, shortage, feasible: shortage <= p.res[5], total: pay.reduce((a, c) => a + c, 0) + shortage };
  }
  function affordInfo(pay) {
    return { status: pay.shortage === 0 ? 'free' : pay.feasible ? 'withGold' : 'no', wild: pay.wild, shortage: pay.shortage, total: pay.total, pay: pay.pay };
  }
  function hintsFor(g, p) {
    const board = {};
    const reserved = {};
    if (g.phase === 'MAIN_ACTION') {
      [1, 2, 3].forEach((tier) => g.board[tier].forEach((card) => { if (card) board[card.id] = affordInfo(payment(card, p)); }));
      p.reserved.forEach((r) => { reserved[r.card.id] = affordInfo(payment(r.card, p)); });
    }
    return { board, reserved };
  }
  function pushEvent(g, ev) {
    const env = { id: 'evt-' + (g.events.length + 1), seq: g.events.length + 1, createdAt: Date.now(), event: ev };
    g.events.push(env);
    return env;
  }
  function giveWild(g, p) {
    if (g.bank[5] > 0) { g.bank[5] -= 1; p.res[5] += 1; return true; }
    return false;
  }
  function settlePayment(g, p, card, pay) {
    for (let i = 0; i < 5; i++) { p.res[i] -= pay.pay[i]; g.bank[i] += pay.pay[i]; }
    p.res[5] -= pay.wild; g.bank[5] += pay.wild;
  }
  function claimPatron(g, p, pt) {
    g.patrons = g.patrons.filter((x) => x.id !== pt.id);
    p.patrons.push(pt);
    p.points += pt.points;
    pushEvent(g, { type: 'CLAIM_PATRON', actorId: p.id, patronId: pt.id, points: pt.points });
  }
  function resolvePatrons(g, p) {
    const b = bonuses(p);
    const eligible = g.patrons.filter((pt) => pt.req.every((n, i) => b[i] >= n));
    if (eligible.length === 0) { endTurn(g, p); return; }
    if (eligible.length === 1) { claimPatron(g, p, eligible[0]); endTurn(g, p); return; }
    g.phase = 'CHOOSE_PATRON';
    g.eligiblePatrons = eligible.map((x) => x.id);
    pushEvent(g, { type: 'PROMPT_PATRON', actorId: p.id, count: eligible.length });
  }
  function afterMainAction(g, p) {
    if (totalRes(p) > 10) {
      g.phase = 'DISCARD_RESOURCES';
      g.eligiblePatrons = null;
      pushEvent(g, { type: 'PROMPT_DISCARD', actorId: p.id, count: totalRes(p) - 10 });
      return;
    }
    resolvePatrons(g, p);
  }
  function endTurn(g, p) {
    g.eligiblePatrons = null;
    if (p.points >= g.config.targetPoints && !g.finalRoundTriggered) {
      g.finalRoundTriggered = true;
      pushEvent(g, { type: 'FINAL_ROUND', actorId: p.id, score: p.points });
    }
    const nextSeat = (g.currentSeat + 1) % g.players.length;
    if (nextSeat === g.startingSeat) {
      if (g.finalRoundTriggered) { gameOver(g); return; }
      g.round += 1;
    }
    g.currentSeat = nextSeat;
    g.phase = 'MAIN_ACTION';
    const next = currentPlayer(g);
    g.turnDeadline = next && !next.isBot ? Date.now() + g.config.turnTimeoutSeconds * 1000 : null;
  }
  function computeRankings(g) {
    const arr = g.players.map((p) => ({
      playerId: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, seat: p.seat,
      score: p.points,
      cardsCount: p.cards.length,
      cardPoints: p.cards.reduce((s, c) => s + c.points, 0),
      patronPoints: p.patrons.reduce((s, x) => s + x.points, 0),
    }));
    arr.sort((a, b) => b.score - a.score || a.cardsCount - b.cardsCount || a.seat - b.seat);
    let prev = null;
    arr.forEach((x, i) => {
      if (prev && prev.score === x.score && prev.cardsCount === x.cardsCount) x.rank = prev.rank;
      else x.rank = i + 1;
      prev = x;
    });
    g.rankings = arr;
    return arr;
  }
  function gameOver(g) {
    g.phase = 'GAME_OVER';
    g.turnDeadline = null;
    g.eligiblePatrons = null;
    g.endedAt = Date.now();
    pushEvent(g, { type: 'GAME_OVER' });
    computeRankings(g);
  }

  function doMainAction(g, p, action) {
    if (!action || !action.type) return '操作无效';
    switch (action.type) {
      case 'TAKE_THREE': {
        const raw = action.resources || [];
        const picks = Array.from(new Set(raw));
        if (!picks.length || picks.length !== raw.length) return '不能重复选择同一种食材';
        if (picks.some((i) => i < 0 || i > 4)) return '只能拿取基础食材哦';
        const avail = BASE.filter((i) => g.bank[i] >= 1);
        if (avail.length >= 3) {
          if (picks.length !== 3) return '食材充足时，要拿 3 种不同食材';
        } else if (picks.length !== avail.length || !avail.every((i) => picks.includes(i))) {
          return '甜品柜只剩 ' + avail.length + ' 种食材，要全部拿取';
        }
        const counts = [0, 0, 0, 0, 0, 0];
        picks.forEach((i) => { g.bank[i] -= 1; p.res[i] += 1; counts[i] += 1; });
        pushEvent(g, { type: 'TAKE_RESOURCES', actorId: p.id, resources: counts });
        break;
      }
      case 'TAKE_TWO': {
        const i = action.resource;
        if (!BASE.includes(i)) return '只能拿取基础食材哦';
        if (g.bank[i] < 4) return RES[i].label + '只剩 ' + g.bank[i] + ' 份，没法一次拿 2 个';
        g.bank[i] -= 2; p.res[i] += 2;
        const counts = [0, 0, 0, 0, 0, 0]; counts[i] = 2;
        pushEvent(g, { type: 'TAKE_RESOURCES', actorId: p.id, resources: counts });
        break;
      }
      case 'RESERVE_BOARD': {
        if (p.reserved.length >= 3) return '预留篮已经满啦（3/3）';
        const row = g.board[action.tier];
        const card = row && row[action.index];
        if (!card) return '这里已经没有甜品啦';
        row[action.index] = g.decks[action.tier].pop() || null;
        p.reserved.push({ card, fromDeck: false });
        const gainedWild = giveWild(g, p);
        pushEvent(g, { type: 'RESERVE_CARD', actorId: p.id, tier: action.tier, source: 'board', cardId: card.id, gainedWild });
        break;
      }
      case 'RESERVE_DECK': {
        if (p.reserved.length >= 3) return '预留篮已经满啦（3/3）';
        const deck = g.decks[action.tier];
        if (!deck || !deck.length) return '这个盲盒已经空啦';
        const card = deck.pop();
        p.reserved.push({ card, fromDeck: true });
        const gainedWild = giveWild(g, p);
        pushEvent(g, { type: 'RESERVE_CARD', actorId: p.id, tier: action.tier, source: 'deck', gainedWild });
        break;
      }
      case 'BUY_BOARD': {
        const row = g.board[action.tier];
        const card = row && row[action.index];
        if (!card) return '这里已经没有甜品啦';
        const pay = payment(card, p);
        if (!pay.feasible) return '食材不足（还差 ' + (pay.shortage - p.res[5]) + ' 份）';
        settlePayment(g, p, card, pay);
        row[action.index] = g.decks[action.tier].pop() || null;
        p.cards.push(card);
        p.points += card.points;
        pushEvent(g, { type: 'BUY_CARD', actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: 'board' });
        break;
      }
      case 'BUY_RESERVED': {
        const idx = p.reserved.findIndex((r) => r.card.id === action.cardId);
        if (idx < 0) return '你没有预留这张甜品';
        const card = p.reserved[idx].card;
        const pay = payment(card, p);
        if (!pay.feasible) return '食材不足（还差 ' + (pay.shortage - p.res[5]) + ' 份）';
        settlePayment(g, p, card, pay);
        p.reserved.splice(idx, 1);
        p.cards.push(card);
        p.points += card.points;
        pushEvent(g, { type: 'BUY_CARD', actorId: p.id, tier: card.tier, cardId: card.id, points: card.points, source: 'reserved' });
        break;
      }
      default:
        return '现在只能收集食材、烘焙甜品或预留甜品哦';
    }
    afterMainAction(g, p);
    return null;
  }

  function doDiscard(g, p, action) {
    const excess = totalRes(p) - 10;
    if (excess <= 0) return '现在不需要放回食材';
    const arr = action.resources;
    if (!Array.isArray(arr) || arr.length !== 6) return '操作无效';
    let sum = 0;
    for (let i = 0; i < 6; i++) {
      const n = arr[i] || 0;
      if (!Number.isInteger(n) || n < 0) return '数量不对哦';
      if (n > p.res[i]) return '放回的食材超过持有量啦';
      sum += n;
    }
    if (sum !== excess) return '要恰好放回 ' + excess + ' 份食材';
    for (let i = 0; i < 6; i++) {
      const n = arr[i] || 0;
      if (n) { p.res[i] -= n; g.bank[i] += n; }
    }
    pushEvent(g, { type: 'DISCARD_RESOURCES', actorId: p.id, resources: arr.slice() });
    g.phase = 'MAIN_ACTION';
    resolvePatrons(g, p);
    return null;
  }

  function doChoosePatron(g, p, action) {
    const eligible = g.eligiblePatrons || [];
    if (!eligible.includes(action.patronId)) return '这位美食家现在没法招待哦';
    const pt = g.patrons.find((x) => x.id === action.patronId);
    if (!pt) return '这位美食家已经不在啦';
    claimPatron(g, p, pt);
    endTurn(g, p);
    return null;
  }

  function applyAction(g, playerId, action) {
    if (g.phase === 'GAME_OVER') return { ok: false, error: '对局已经结束啦' };
    const p = currentPlayer(g);
    if (!p || p.id !== playerId) return { ok: false, error: '还没轮到你哦～' };
    let err = null;
    if (g.phase === 'MAIN_ACTION') err = doMainAction(g, p, action);
    else if (g.phase === 'DISCARD_RESOURCES') err = doDiscard(g, p, action);
    else if (g.phase === 'CHOOSE_PATRON') err = doChoosePatron(g, p, action);
    else err = '现在不能行动';
    return err ? { ok: false, error: err } : { ok: true };
  }

  // ---------------------- 托管 / 机器人 AI ----------------------
  function needScore(g, p) {
    const b = bonuses(p);
    const need = [0, 0, 0, 0, 0];
    [1, 2, 3].forEach((tier) => g.board[tier].forEach((card) => {
      if (!card) return;
      const w = 1 + card.points * 2;
      for (let i = 0; i < 5; i++) {
        const d = Math.max(0, card.cost[i] - b[i] - p.res[i]);
        if (d > 0) need[i] += Math.min(d, 3) * w * 0.3;
      }
    }));
    g.patrons.forEach((pt) => {
      for (let i = 0; i < 5; i++) {
        const d = Math.max(0, pt.req[i] - b[i]);
        if (d > 0) need[i] += d * 1.5;
      }
    });
    return need;
  }
  function buyScore(g, p, card) {
    const b = bonuses(p);
    let score = card.points * 10;
    g.patrons.forEach((pt) => {
      if (pt.req[card.bonus] > b[card.bonus]) {
        const before = pt.req.reduce((s, n, i) => s + Math.max(0, n - b[i]), 0);
        score += before - 1 <= 0 ? 12 : 3;
      }
    });
    score -= card.cost.reduce((s, n) => s + n, 0) * 0.2;
    return score;
  }
  function botMainAction(g, p) {
    const options = [];
    [1, 2, 3].forEach((tier) => g.board[tier].forEach((card, idx) => {
      if (card && payment(card, p).feasible) options.push({ score: buyScore(g, p, card), action: { type: 'BUY_BOARD', tier, index: idx } });
    }));
    p.reserved.forEach((r) => {
      if (payment(r.card, p).feasible) options.push({ score: buyScore(g, p, r.card), action: { type: 'BUY_RESERVED', cardId: r.card.id } });
    });
    if (options.length) {
      options.sort((a, b) => b.score - a.score);
      return options[0].action;
    }
    const avail = BASE.filter((i) => g.bank[i] > 0);
    if (totalRes(p) <= 7 && avail.length > 0) {
      const need = needScore(g, p);
      const picks = avail.slice().sort((a, b) => need[b] - need[a]).slice(0, Math.min(3, avail.length));
      return { type: 'TAKE_THREE', resources: picks };
    }
    const two = BASE.filter((i) => g.bank[i] >= 4);
    if (two.length && totalRes(p) <= 8) {
      const need = needScore(g, p);
      two.sort((a, b) => need[b] - need[a]);
      return { type: 'TAKE_TWO', resource: two[0] };
    }
    if (p.reserved.length < 3) {
      let best = null;
      [1, 2, 3].forEach((tier) => g.board[tier].forEach((card, idx) => {
        if (!card) return;
        const s = card.points * 10 + (tier === 3 ? 2 : 0) - card.cost.reduce((a, n) => a + n, 0) * 0.1;
        if (!best || s > best.s) best = { s, action: { type: 'RESERVE_BOARD', tier, index: idx } };
      }));
      if (best) return best.action;
      for (const tier of [1, 2, 3]) if (g.decks[tier].length) return { type: 'RESERVE_DECK', tier };
    }
    if (avail.length > 0) return { type: 'TAKE_THREE', resources: avail.slice(0, Math.min(3, avail.length)) };
    for (const tier of [1, 2, 3]) if (g.decks[tier].length) return { type: 'RESERVE_DECK', tier };
    return null;
  }
  function botDiscard(g, p) {
    const excess = totalRes(p) - 10;
    const order = [0, 1, 2, 3, 4].sort((a, b) => p.res[b] - p.res[a]).concat([5]);
    const out = [0, 0, 0, 0, 0, 0];
    let left = excess;
    for (const i of order) {
      if (left <= 0) break;
      const take = Math.min(p.res[i], left);
      out[i] = take;
      left -= take;
    }
    return { type: 'DISCARD', resources: out };
  }
  function botStep(g) {
    const p = currentPlayer(g);
    if (!p) return false;
    let action;
    if (g.phase === 'DISCARD_RESOURCES') action = botDiscard(g, p);
    else if (g.phase === 'CHOOSE_PATRON') action = { type: 'CHOOSE_PATRON', patronId: g.eligiblePatrons[0] };
    else action = botMainAction(g, p);
    if (!action) return false;
    const res = applyAction(g, p.id, action);
    if (!res.ok) {
      console.warn('[proto] bot action rejected:', res.error, action);
      return false;
    }
    return true;
  }

  // ======================================================================
  // 5. 格式化（主题模板）
  // ======================================================================
  function fmtRes(arr) {
    const parts = [];
    for (let i = 0; i < 6; i++) if (arr[i] > 0) parts.push('<span class="inl-ico">' + ico(i) + '</span>×' + arr[i]);
    return parts.join('、');
  }
  function formatEvent(env, g) {
    const e = env.event;
    const actor = g.players.find((p) => p.id === e.actorId);
    const player = actor ? actor.name : '';
    switch (e.type) {
      case 'TAKE_RESOURCES':
        return player + ' 收集了 ' + fmtRes(e.resources);
      case 'RESERVE_CARD': {
        const gold = e.gainedWild ? '，还拿到 1 罐金蜂蜜' : '';
        if (e.source === 'deck') return player + ' 从' + TIERS[e.tier].name + '盲盒里预留了 1 张神秘甜品' + gold;
        return player + ' 把「' + cardName(CARD_BY_ID[e.cardId]) + '」放进了预留篮' + gold;
      }
      case 'BUY_CARD': {
        const pts = e.points > 0 ? '（+' + e.points + ' 美味星）' : '';
        return player + ' 烘焙了「' + cardName(CARD_BY_ID[e.cardId]) + '」' + pts;
      }
      case 'DISCARD_RESOURCES':
        return player + ' 把 ' + fmtRes(e.resources) + ' 放回了甜品柜';
      case 'CLAIM_PATRON': {
        const pt = patronById(e.patronId);
        const pts = e.points > 0 ? '（+' + e.points + ' 美味星）' : '';
        return player + ' 获得了' + (pt ? pt.name : '猫猫美食家') + '的好评！' + pts;
      }
      case 'FINAL_ROUND':
        return '终局倒计时：' + player + ' 已收集 ' + e.score + ' 美味星，本轮结束后结算！';
      case 'GAME_OVER':
        return '打烊啦！正在结算美味星…';
      case 'PROMPT_DISCARD':
        return '食材拿太多啦，请放回 ' + e.count + ' 份';
      case 'PROMPT_PATRON':
        return '有 ' + e.count + ' 位猫猫美食家同时来品尝，选 1 位吧';
      default:
        return '';
    }
  }
  function formatTime(sec) {
    const s = Math.max(0, sec);
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const playerColor = (g, pid) => {
    const p = g.players.find((x) => x.id === pid);
    return p ? p.color : '#FFE1E8';
  };

  // ======================================================================
  // 6. 渲染
  // ======================================================================
  function render() {
    const el = document.getElementById('phone');
    if (!el) return;
    el.innerHTML = statusBar() + screenHtml() + overlayHtml() + toastHtml();
    afterRender();
  }
  function afterRender() {
    const cl = document.getElementById('chat-list');
    if (cl) cl.scrollTop = cl.scrollHeight;
    const clm = document.getElementById('chat-list-modal');
    if (clm) clm.scrollTop = clm.scrollHeight;
  }
  function statusBar() {
    return '<div class="statusbar"><span class="sb-time">9:41</span><span class="sb-right">' +
      '<svg width="48" height="12" viewBox="0 0 48 12" fill="none" aria-hidden="true">' +
      '<rect x="0" y="7" width="2.6" height="5" rx="1" fill="#5B4636"/><rect x="4" y="5" width="2.6" height="7" rx="1" fill="#5B4636"/><rect x="8" y="3" width="2.6" height="9" rx="1" fill="#5B4636"/><rect x="12" y="1" width="2.6" height="11" rx="1" fill="#5B4636"/>' +
      '<path d="M19 4.5c2.2-2 5.8-2 8 0M20.6 7c1.4-1.3 3.4-1.3 4.8 0M23 9.4l.9.9.9-.9" stroke="#5B4636" stroke-width="1.4" stroke-linecap="round" fill="none"/>' +
      '<rect x="31" y="1" width="15" height="10" rx="3" stroke="#5B4636" stroke-width="1.2"/><rect x="33" y="3" width="10" height="6" rx="1.5" fill="#5B4636"/><rect x="47" y="4" width="1.6" height="4" rx=".8" fill="#5B4636"/>' +
      '</svg></span></div>';
  }
  function screenHtml() {
    if (app.screen === 'room') return renderRoom();
    if (app.screen === 'game') return renderGame();
    if (app.screen === 'result') return renderResult();
    return renderLobby();
  }
  function toastHtml() {
    return app.ui.toast ? '<div class="toast">' + esc(app.ui.toast) + '</div>' : '';
  }

  // ---------------------- 大厅 ----------------------
  function renderLobby() {
    const u = app.user;
    return '<div class="screen screen-lobby">' +
      '<header class="lobby-top">' +
        '<div class="me-pill">' + avatarHtml({ avatar: u.avatar, name: u.name, id: 'me', color: '#FFE1E8' }, 'avatar-lg') +
          '<div class="me-pill-text"><b>' + esc(u.name) + '</b><small>' + ART.uiIcon('star') + ' ' + u.points + ' 积分</small></div></div>' +
        '<button class="pill-btn" data-act="open-skins">' + ART.uiIcon('hanger') + ' 装扮</button>' +
      '</header>' +
      '<div class="join-row">' +
        '<div class="join-input"><span class="ji-ico">' + ART.uiIcon('key') + '</span><input id="room-input" maxlength="6" inputmode="numeric" placeholder="输入 6 位房号" autocomplete="off"></div>' +
        '<button class="btn-ghost sm" data-act="join-by-code">加入</button>' +
      '</div>' +
      '<div class="section-title"><span>今天想开哪一局？</span><em>' + ART.uiIcon('paw') + '</em></div>' +
      '<div class="game-card">' +
        '<div class="gc-cover">' +
          ART.hero() +
          '<span class="gc-badge">首发免费</span>' +
        '</div>' +
        '<div class="gc-body">' +
          '<div class="gc-head"><h2>喵喵甜品屋</h2><span class="gc-sub">软萌轻策略</span></div>' +
          '<p class="gc-tag">和猫猫一起烘焙美味星！</p>' +
          '<div class="gc-meta"><span>' + ART.uiIcon('users') + ' 2-4 位甜点师</span><span>' + ART.uiIcon('clock') + ' 约 25 分钟</span><span>' + ART.uiIcon('cake') + ' 收集 · 烘焙 · 好评</span></div>' +
          '<div class="gc-actions"><button class="btn-primary" data-act="create-room">开一局</button><button class="btn-ghost" data-act="open-rules">玩法速览</button></div>' +
        '</div>' +
      '</div>' +
      '<div class="game-card mini locked">' +
        '<div class="gc-mini-cover" style="background:linear-gradient(135deg,#E6E9FF,#E8F6F4)">' + ART.skinCover('geo') + '</div>' +
        '<div class="gc-mini-body"><h3>几何小星球 <span class="tag">内测中</span></h3><p>极简几何风 · 同一玩法的第二套皮肤</p></div>' +
        '<button class="btn-ghost xs" data-act="geo-soon">试玩</button>' +
      '</div>' +
      '<div class="more-card">' + ART.uiIcon('sparkle') + ' 更多玩法与主题正在烘焙中…</div>' +
      '<nav class="tabbar">' +
        '<button class="tab active"><span class="tab-ico">' + ART.uiIcon('home') + '</span><span>大厅</span></button>' +
        '<button class="tab" data-act="tab-soon"><span class="tab-ico">' + ART.uiIcon('friends') + '</span><span>好友</span></button>' +
        '<button class="tab" data-act="tab-soon"><span class="tab-ico">' + ART.uiIcon('paw') + '</span><span>我的</span></button>' +
      '</nav>' +
    '</div>';
  }

  // ---------------------- 房间等待页 ----------------------
  function renderRoom() {
    const rm = app.room;
    const members = rm.members;
    const seats = members.map((m, i) =>
      '<div class="seat">' +
        '<span class="seat-no">' + (i + 1) + '</span>' +
        avatarHtml(m) +
        '<div class="seat-info"><b>' + esc(m.name) + '</b><div class="seat-tags">' +
          (m.isHost ? '<span class="tag pink">房主</span>' : '') +
          (m.id === 'me' ? '<span class="tag">你</span>' : '') +
          (m.isBot ? '<span class="tag">机器人</span>' : '') +
        '</div></div>' +
        (m.id === 'me'
          ? '<button class="ready-pill ' + (m.ready ? 'on' : '') + '" data-act="toggle-ready">' + (m.ready ? '已准备' + ART.uiIcon('check') : '准备一下') + '</button>'
          : '<span class="ready-pill static ' + (m.ready ? 'on' : '') + '">' + (m.ready ? '已准备' : '未准备') + '</span>') +
      '</div>'
    ).join('');
    const addRow = members.length < 4
      ? '<div class="seat add-seat"><span class="seat-no">' + (members.length + 1) + '</span>' +
        '<button class="add-bot-btn" data-act="add-bot">' + ART.uiIcon('robot') + ' 添加机器人</button>' +
        '<button class="add-invite-btn" data-act="invite-soon">邀请好友</button></div>'
      : '';
    const allReady = members.every((m) => m.ready);
    let startLabel = '开始游戏';
    let startDisabled = false;
    if (members.length < 2) { startLabel = '至少再来 1 位甜点师'; startDisabled = true; }
    else if (!allReady) { startLabel = '等大家准备好就开席～'; startDisabled = true; }

    const chatRows = rm.chat.map((m) => {
      if (m.kind === 'system') return '<div class="chat-sys">' + esc(m.text) + '</div>';
      return '<div class="chat-msg ' + (m.who === 'me' ? 'mine' : '') + '">' +
        '<span class="chat-name">' + esc(m.name) + '</span>' +
        '<span class="chat-bubble">' + esc(m.text) + '</span></div>';
    }).join('');

    return '<div class="screen screen-room">' +
      '<div class="topbar">' +
        '<button class="icon-btn" data-act="back-lobby" aria-label="返回大厅">' + ART.uiIcon('back') + '</button>' +
        '<div class="tb-title">房号 <b>' + rm.code + '</b></div>' +
        '<button class="pill-btn sm" data-act="open-share">分享</button>' +
      '</div>' +
      '<div class="room-theme">' +
        '<span class="rt-emoji">' + ART.catAvatar('🐱', 'chef') + '</span>' +
        '<div class="rt-main"><b>喵喵甜品屋</b><span>' + members.length + '/4 位甜点师 · 软萌轻策略</span></div>' +
        '<span class="rt-cfg">目标 15 美味星<br>每步限时 60 秒</span>' +
      '</div>' +
      '<div class="seat-list">' + seats + addRow + '</div>' +
      '<div class="chat-panel">' +
        '<div class="chat-list" id="chat-list">' + chatRows + '</div>' +
        '<div class="chat-input-row"><input id="chat-input" maxlength="60" placeholder="说点什么…" autocomplete="off"><button class="btn-primary xs" data-act="send-chat">发送</button></div>' +
      '</div>' +
      '<div class="room-footer"><button class="btn-primary wide" data-act="start-game" ' + (startDisabled ? 'disabled' : '') + '>' + startLabel + '</button></div>' +
    '</div>';
  }

  // ---------------------- 对局主界面 ----------------------
  function cardFaceHtml(card, hint) {
    const r = RES[card.bonus];
    const cls = hint ? (hint.status === 'free' ? 'afford-free' : hint.status === 'withGold' ? 'afford-gold' : '') : '';
    const cost = card.cost.map((n, i) => n > 0 ? '<span class="cost-item"><i>' + ico(i) + '</i>' + n + '</span>' : '').join('');
    return '<button class="g-card tier-' + card.tier + ' ' + cls + '" data-act="open-card" data-card="' + card.id + '" aria-label="' + cardName(card) + '">' +
      '<span class="g-card-top"><span class="pts">' + (card.points > 0 ? ART.uiIcon('star') + card.points : '') + '</span>' +
      '<span class="bonus-dot" style="background:' + r.soft + '">' + ico(card.bonus) + '</span></span>' +
      '<span class="g-card-art">' + ART.cardArt(card) + '</span>' +
      '<span class="g-card-cost">' + cost + '</span>' +
    '</button>';
  }

  function selectionInfo(g) {
    const sel = app.ui.selected;
    const picked = sel.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
    const total = sel.reduce((a, b) => a + b, 0);
    if (!total) return { total: 0, legal: false, hint: '' };
    if (picked.length === 1 && sel[picked[0]] === 2) {
      return { total, legal: g.bank[picked[0]] >= 4, hint: g.bank[picked[0]] >= 4 ? '同色双拿' : '该食材不足 4 份' };
    }
    if (sel.some((n) => n > 1)) return { total, legal: false, hint: '同色最多拿 2 份，不能再混搭其他颜色' };
    const avail = BASE.filter((i) => g.bank[i] > 0);
    if (avail.length >= 3) {
      return { total, legal: picked.length === 3, hint: picked.length === 3 ? '拿 3 种不同食材' : '再选 ' + (3 - picked.length) + ' 种不同食材' };
    }
    const all = picked.length === avail.length && avail.every((i) => picked.includes(i));
    return { total, legal: all, hint: all ? '拿光剩余的 ' + avail.length + ' 种食材' : '甜品柜只剩 ' + avail.length + ' 种，要全部选上' };
  }

  function renderGame() {
    const g = app.game;
    if (!g) return '';
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    const cur = currentPlayer(g);
    const myTurn = !!(cur && cur.id === me.id && g.phase !== 'GAME_OVER');
    const hints = hintsFor(g, me);
    const myBonuses = bonuses(me);
    const total = totalRes(me);

    // 顶部栏
    const turnLabel = myTurn
      ? (g.phase === 'MAIN_ACTION' ? '你的回合' : g.phase === 'DISCARD_RESOURCES' ? '请放回多余食材' : '请招待美食家')
      : (cur ? cur.name + ' 的回合' : '');
    const remain = g.turnDeadline ? Math.max(0, Math.ceil((g.turnDeadline - Date.now()) / 1000)) : 0;
    let timerHtml = '';
    if (myTurn && g.phase === 'MAIN_ACTION' && g.turnDeadline) {
      timerHtml = '<span class="timer-pill ' + (remain <= 10 ? 'urgent' : '') + '" id="game-timer">' + formatTime(remain) + '</span>';
    } else if (cur && cur.isBot) {
      timerHtml = '<span class="timer-pill thinking">' + ART.uiIcon('robot') + ' 思考中…</span>';
    } else if (myTurn) {
      timerHtml = '<span class="timer-pill">轮到你了</span>';
    }
    const topbar = '<div class="topbar">' +
      '<button class="icon-btn" data-act="exit-game" aria-label="退出对局">‹</button>' +
      '<div class="tb-main"><div class="tb-line"><span class="tb-round">第 ' + g.round + ' 轮</span><span class="tb-dot">·</span><span class="tb-turn">' + esc(turnLabel) + '</span></div><div class="tb-sub">' + timerHtml + '</div></div>' +
      '<div class="tb-actions"><button class="icon-btn" data-act="open-log" aria-label="对局记录">' + ART.uiIcon('log') + '</button><button class="icon-btn" data-act="open-chat" aria-label="聊天">' + ART.uiIcon('chat') + '</button></div>' +
    '</div>';

    // 终局横幅
    let finalBanner = '';
    if (g.finalRoundTriggered && g.phase !== 'GAME_OVER') {
      const leader = g.players.slice().sort((a, b) => b.points - a.points)[0];
      finalBanner = '<div class="final-banner">' + ART.uiIcon('flame') + ' 终局倒计时：' + esc(leader.name) + ' 已收集 ' + leader.points + ' 美味星，本轮结束后结算！</div>';
    }

    // 对手条
    const oppHtml = g.players.filter((p) => p.id !== me.id).map((p) =>
      '<button class="opp-card" data-act="opp-info" data-pid="' + p.id + '">' +
        avatarHtml(p) +
        '<span class="opp-main"><span class="opp-name">' + esc(p.name) + '</span>' +
        '<span class="opp-stats"><b>' + ART.uiIcon('star') + p.points + '</b><em>' + ico(0) + totalRes(p) + '</em><em>留' + p.reserved.length + '</em></span></span>' +
      '</button>'
    ).join('');
    const oppStrip = '<div class="opp-strip">' + oppHtml + '</div>';

    // 美食家横条
    const patronHtml = g.patrons.map((pt) => {
      const unmet = pt.req.reduce((s, n, i) => s + Math.max(0, n - myBonuses[i]), 0);
      const reqs = pt.req.map((n, i) => n > 0 ? '<span class="preq ' + (myBonuses[i] >= n ? 'done' : '') + '">' + ico(i) + n + '</span>' : '').join('');
      return '<button class="patron-card ' + (unmet === 1 ? 'near' : '') + '" data-act="patron-info" data-pid="' + pt.id + '">' +
        patronFaceHtml(pt) +
        '<span class="patron-meta"><b>3' + ART.uiIcon('star') + '</b><span class="patron-reqs">' + reqs + '</span></span>' +
      '</button>';
    }).join('');
    const patronStrip = '<div class="patron-strip"><span class="strip-label">美食家</span>' + patronHtml + '</div>';

    // 卡牌市场
    const boardRows = [3, 2, 1].map((tier) => {
      const t = TIERS[tier];
      const deckCount = g.decks[tier].length;
      const deckBtn = '<button class="g-deck tier-' + tier + '" data-act="blind" data-tier="' + tier + '" ' + (deckCount === 0 ? 'disabled' : '') + ' aria-label="' + t.name + '盲盒 ' + deckCount + ' 张">' +
        '<span class="g-deck-art">' + ART.cardBack(tier) + '</span><span class="g-deck-count">' + deckCount + '</span></button>';
      const cards = g.board[tier].map((card) => card ? cardFaceHtml(card, hints.board[card.id]) : '<div class="g-card empty">' + ART.uiIcon('paw') + '</div>').join('');
      return '<div class="tier-row"><div class="tier-label"><b>' + t.short + '</b><span>' + tier + '级</span></div>' + deckBtn + cards + '</div>';
    }).join('');
    const board = '<div class="board">' + boardRows + '</div>';

    // 播报条
    const lastEv = g.events[g.events.length - 1];
    const tickerText = lastEv ? formatEvent(lastEv, g) : '对局开始啦！收集食材、烘焙甜品，先到 15 美味星获胜～';
    const ticker = '<div class="ticker" data-act="open-log"><span class="ticker-tag">播报</span><span class="ticker-text">' + tickerText + '</span></div>';

    // 甜品柜
    const sel = app.ui.selected;
    const bankHtml = RES.map((r, i) => {
      const cnt = g.bank[i];
      const s = sel[i] || 0;
      const dis = !myTurn || g.phase !== 'MAIN_ACTION' || cnt <= 0;
      return '<button class="bank-chip ' + (s ? 'selected ' : '') + (dis ? 'disabled' : '') + '" data-act="pick-res" data-res="' + i + '" aria-label="' + r.label + ' ' + cnt + ' 份">' +
        '<span class="chip-ico" style="--main:' + r.main + ';--soft:' + r.soft + '">' + ico(i) + '</span>' +
        '<span class="chip-count">' + cnt + '</span>' +
        (s ? '<span class="chip-sel">+' + s + '</span>' : '') +
      '</button>';
    }).join('');
    const bank = '<div class="bank">' + bankHtml + '</div>';

    // 我的资产区
    const miniRes = RES.map((r, i) => '<span class="mini-res ' + (me.res[i] === 0 ? 'zero' : '') + '" style="--soft:' + r.soft + ';--main:' + r.main + '">' + ico(i) + '<b>' + me.res[i] + '</b></span>').join('');
    const bonusHtml = myBonuses.map((n, i) => n > 0 ? '<span class="bonus-chip" style="--soft:' + RES[i].soft + '">' + ico(i) + '+' + n + '</span>' : '').join('') || '<span class="bonus-none">暂无</span>';
    const reservedHtml = [0, 1, 2].map((i) => {
      const r = me.reserved[i];
      if (!r) return '<span class="reserved-slot empty">' + ART.uiIcon('paw') + '</span>';
      const br = RES[r.card.bonus];
      return '<button class="reserved-slot filled tier-' + r.card.tier + '" data-act="open-reserved" data-card="' + r.card.id + '" aria-label="预留的' + cardName(r.card) + '">' +
        '<span class="rs-art">' + ART.cardArt(r.card) + '</span>' +
        '<span class="rs-pts">' + (r.card.points > 0 ? ART.uiIcon('star') + r.card.points : '') + '</span>' +
        '<span class="rs-bonus" style="background:' + br.soft + '">' + ico(r.card.bonus) + '</span>' +
      '</button>';
    }).join('');
    const assetsHtml = '<div class="assets">' +
      '<div class="assets-row1">' +
        '<span class="me-score">' + ART.uiIcon('star') + ' ' + me.points + ' <small>美味星</small></span>' +
        '<span class="me-total ' + (total > 10 ? 'over' : '') + '">食材 ' + total + '/10</span>' +
        '<span class="assets-bonus"><span class="assets-label">常备</span>' + bonusHtml + '</span>' +
      '</div>' +
      '<div class="assets-row2">' + miniRes + '</div>' +
      '<div class="assets-row3"><span class="assets-label">预留篮 ' + me.reserved.length + '/3</span><div class="reserved-row">' + reservedHtml + '</div></div>' +
    '</div>';

    // 浮动确认条
    let confirmHtml = '';
    if (myTurn && g.phase === 'MAIN_ACTION') {
      const info = selectionInfo(g);
      if (info.total > 0) {
        const chips = app.ui.selected.map((n, i) => n > 0 ? '<span class="sel-chip"><span class="sc-ico" style="background:' + RES[i].soft + '">' + ico(i) + '</span>×' + n + '</span>' : '').join('');
        confirmHtml = '<div class="confirm-bar">' +
          '<div class="confirm-info"><span class="ci-label">已选</span>' + chips + (info.legal ? '' : '<span class="ci-hint">' + info.hint + '</span>') + '</div>' +
          '<div class="confirm-btns"><button class="btn-ghost xs" data-act="clear-sel">清空</button>' +
          '<button class="btn-primary sm" data-act="confirm-take" ' + (info.legal ? '' : 'disabled') + '>收集！</button></div>' +
        '</div>';
      }
    }

    return '<div class="screen screen-game">' + topbar + finalBanner + oppStrip + patronStrip + board + ticker + confirmHtml + bank + assetsHtml + '</div>';
  }

  // ---------------------- 结算页 ----------------------
  function renderResult() {
    const g = app.game;
    if (!g) return '';
    const rankings = g.rankings || computeRankings(g);
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    const myRank = rankings.find((r) => r.playerId === me.id) || rankings[0];
    const deltaFor = (rank) => (rank === 1 ? 25 : rank === 2 ? 10 : 0);
    const minutes = Math.max(1, Math.round(((g.endedAt || Date.now()) - g.startedAt) / 60000));
    const rows = rankings.map((r) =>
      '<div class="rank-row ' + (r.playerId === me.id ? 'me' : '') + '">' +
        '<span class="rank-no ' + (r.rank === 1 ? 'gold' : '') + '">' + (r.rank === 1 ? ART.uiIcon('crown') : '') + r.rank + '</span>' +
        avatarHtml({ avatar: r.avatar, name: r.name, isBot: r.isBot, color: playerColor(g, r.playerId) }) +
        '<span class="rank-name">' + esc(r.name) + (r.isBot ? ' <i class="tag">机器人</i>' : '') + '</span>' +
        '<span class="rank-score">' + r.score + ' <small>美味星</small></span>' +
        '<span class="rank-delta">' + (r.isBot ? '—' : '+' + deltaFor(r.rank) + ' 积分') + '</span>' +
      '</div>'
    ).join('');
    const myBonuses = bonuses(me);
    const bonusText = myBonuses.map((n, i) => n > 0 ? '<span class="inl-ico">' + ico(i) + '</span>×' + n : '').filter(Boolean).join(' ') || '暂无';
    const tieNote = rankings.some((r) => r.playerId !== me.id && r.score === myRank.score)
      ? '<div class="rs-line">' + ART.uiIcon('scale') + ' 同分时，已购甜品更少的一方胜出</div>' : '';
    const tieMark = rankings.filter((r) => r.rank === 1).length > 1 ? '<div class="rs-line">' + ART.uiIcon('heart') + ' 本局出现并列冠军，共同获胜！</div>' : '';

    return '<div class="screen screen-result">' +
      '<div class="result-hero">' +
        '<div class="victory-art">' + ART.victory() + '</div>' +
        '<h1>打烊啦！</h1><p>本局美味星结算</p>' +
      '</div>' +
      '<div class="rank-list">' + rows + '</div>' +
      '<div class="result-stats">' +
        '<div class="rs-title">' + ART.uiIcon('chart') + ' 本局小结</div>' +
        '<div class="rs-line">' + ART.uiIcon('clock') + ' 用时 ' + minutes + ' 分钟 · 共 ' + g.round + ' 轮</div>' +
        '<div class="rs-line">' + esc(me.name) + '：甜品 ' + myRank.cardPoints + ' 星 + 美食家 ' + myRank.patronPoints + ' 星</div>' +
        '<div class="rs-line">已购甜品 ' + myRank.cardsCount + ' 张 · 常备分布 ' + bonusText + '</div>' +
        tieMark + tieNote +
        '<button class="btn-ghost sm" data-act="open-log">查看完整对局流水</button>' +
      '</div>' +
      '<div class="result-actions">' +
        '<button class="btn-primary wide" data-act="restart">再来一局</button>' +
        '<button class="btn-ghost wide" data-act="go-lobby">回大厅</button>' +
      '</div>' +
    '</div>';
  }

  // ---------------------- 遮罩与弹窗 ----------------------
  function overlayHtml() {
    let html = '';
    const g = app.game;
    if (app.screen === 'game' && g) {
      const cur = currentPlayer(g);
      const me = g.players.find((p) => !p.isBot) || g.players[0];
      if (cur && cur.id === me.id) {
        if (g.phase === 'DISCARD_RESOURCES') html += discardModalHtml(g, me);
        else if (g.phase === 'CHOOSE_PATRON') html += choosePatronModalHtml(g);
      }
    }
    if (app.ui.sheet) html += cardSheetHtml();
    if (app.ui.blind !== null) html += blindModalHtml();
    if (app.ui.modal) html += modalHtml(app.ui.modal);
    return html;
  }

  function modalHtml(m) {
    if (!m) return '';
    switch (m.type) {
      case 'rules': return rulesModalHtml();
      case 'share': return shareModalHtml();
      case 'skins': return skinsModalHtml();
      case 'log': return logModalHtml();
      case 'chat': return chatModalHtml();
      case 'exit': return exitModalHtml();
      case 'opponent': return opponentModalHtml(m.pid);
      case 'patron': return patronModalHtml(m.pid);
      default: return '';
    }
  }

  function cardSheetHtml() {
    const g = app.game;
    if (!g) return '';
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    const s = app.ui.sheet;
    const card = CARD_BY_ID[s.cardId];
    if (!card) return '';
    const r = RES[card.bonus];
    const t = TIERS[card.tier];
    const pay = payment(card, me);
    const b = bonuses(me);
    const isReserved = s.source === 'reserved';

    const costItems = card.cost.map((n, i) => n > 0 ? '<span class="cost-item"><i>' + ico(i) + '</i>' + RES[i].label + ' ×' + n + '</span>' : '').join('');
    const payRows = [];
    for (let i = 0; i < 5; i++) {
      if (!card.cost[i]) continue;
      const need = Math.max(0, card.cost[i] - b[i]);
      const have = me.res[i];
      const gap = need - pay.pay[i];
      payRows.push('<div class="pay-row ' + (gap > 0 ? 'short' : '') + '">' +
        '<span class="pay-res"><span class="pay-ico" style="background:' + RES[i].soft + '">' + ico(i) + '</span>' + RES[i].label + '</span>' +
        '<span class="pay-formula">需要 ' + card.cost[i] + (b[i] > 0 ? ' − 常备 ' + Math.min(b[i], card.cost[i]) : '') + ' = 实付 <b>' + need + '</b></span>' +
        '<span class="pay-have">' + (gap > 0 ? '你有 ' + have + '，缺 ' + gap : '你有 ' + have + ART.uiIcon('check')) + '</span>' +
      '</div>');
    }
    let goldNote = '';
    if (pay.shortage === 0) goldNote = '<div class="pay-gold ok">' + ART.uiIcon('sparkle') + ' 常备食材足够，不用花金蜂蜜～</div>';
    else if (pay.feasible) goldNote = '<div class="pay-gold">' + ico(5) + ' 自动使用金蜂蜜 ×' + pay.wild + ' 补足缺口</div>';
    else goldNote = '<div class="pay-gold bad">还差 ' + (pay.shortage - me.res[5]) + ' 份食材，用金蜂蜜也不够呢</div>';

    const reserveDisabled = me.reserved.length >= 3;
    const reserveLabel = reserveDisabled ? '预留篮满啦 (3/3)' : '放进预留篮' + (g.bank[5] > 0 ? ' (+1 ' + ico(5) + ')' : '');
    const buyLabel = pay.feasible ? '烘焙它！（实付 ' + pay.total + ' 份）' : '食材不足（还差 ' + (pay.shortage - me.res[5]) + ' 份）';

    return '<div class="overlay sheet-overlay js-dismiss"><div class="sheet card-sheet">' +
      '<div class="sheet-handle"></div>' +
      '<button class="sheet-close" data-act="close-sheet" aria-label="关闭">' + ART.uiIcon('close') + '</button>' +
      '<div class="cs-art" style="background:linear-gradient(135deg, ' + r.soft + ', #FFFDF9 85%)">' +
        '<span class="cs-tier">' + t.name + '</span>' +
        '<span class="cs-emoji">' + ART.cardArt(card) + '</span>' +
        '<span class="cs-res-emoji" style="background:' + r.soft + '">' + ico(card.bonus) + '</span>' +
      '</div>' +
      '<div class="cs-title"><h3>' + cardName(card) + '</h3><span class="cs-bonus" style="background:' + r.soft + '">常备 ' + ico(card.bonus) + ' ' + r.label + ' +1</span></div>' +
      '<div class="cs-origin">' + (isReserved ? '来自你的预留篮' : '场上明牌') + '</div>' +
      '<div class="cs-cost"><span class="cs-label">原价费用</span>' + costItems + '</div>' +
      '<div class="cs-pay"><span class="cs-label">你的常备抵扣</span>' + payRows.join('') + goldNote + '</div>' +
      '<div class="cs-actions">' +
        (isReserved ? '' : '<button class="btn-ghost" data-act="reserve-card" ' + (reserveDisabled ? 'disabled' : '') + '>' + reserveLabel + '</button>') +
        '<button class="btn-primary" data-act="buy-card" ' + (pay.feasible ? '' : 'disabled') + '>' + buyLabel + '</button>' +
      '</div>' +
    '</div></div>';
  }

  function discardModalHtml(g, me) {
    const excess = totalRes(me) - 10;
    const sel = app.ui.discard || [0, 0, 0, 0, 0, 0];
    const chosen = sel.reduce((a, b) => a + b, 0);
    const rows = RES.map((r, i) =>
      '<div class="disc-row">' +
        '<span class="disc-ico" style="background:' + r.soft + '">' + ico(i) + '</span>' +
        '<span class="disc-name">' + r.label + '<small>拥有 ' + me.res[i] + '</small></span>' +
        '<div class="stepper">' +
          '<button class="step-btn" data-act="disc-minus" data-res="' + i + '" ' + (sel[i] <= 0 ? 'disabled' : '') + '>−</button>' +
          '<b>' + sel[i] + '</b>' +
          '<button class="step-btn" data-act="disc-plus" data-res="' + i + '" ' + (sel[i] >= me.res[i] ? 'disabled' : '') + '>+</button>' +
        '</div>' +
      '</div>'
    ).join('');
    return '<div class="overlay center"><div class="dialog discard-dialog">' +
      '<div class="dlg-title">' + ART.uiIcon('alert') + ' 食材拿太多啦</div>' +
      '<div class="dlg-sub">当前 ' + totalRes(me) + '/10，请把多拿的 <b>' + excess + '</b> 份放回甜品柜</div>' +
      '<div class="disc-list">' + rows + '</div>' +
      '<div class="disc-progress ' + (chosen === excess ? 'ok' : '') + '">已选放回：' + chosen + ' / ' + excess + ' 份</div>' +
      '<button class="btn-primary wide" data-act="confirm-discard" ' + (chosen === excess ? '' : 'disabled') + '>确认放回并继续</button>' +
    '</div></div>';
  }

  function choosePatronModalHtml(g) {
    const ids = g.eligiblePatrons || [];
    const chosen = app.ui.choosePatron || ids[0];
    const items = ids.map((id) => {
      const pt = patronById(id);
      const reqs = pt.req.map((n, i) => n > 0 ? '<span class="preq">' + ico(i) + n + '</span>' : '').join('');
      return '<button class="choose-item ' + (chosen === id ? 'selected' : '') + '" data-act="choose-patron" data-pid="' + id + '">' +
        patronFaceHtml(pt) +
        '<span class="choose-main"><b>' + pt.name + '</b><span class="patron-reqs">' + reqs + '</span></span>' +
        '<span class="choose-pts">3' + ART.uiIcon('star') + '</span>' +
      '</button>';
    }).join('');
    return '<div class="overlay center"><div class="dialog">' +
      '<div class="dlg-title">' + ART.uiIcon('crown') + ' 有 ' + ids.length + ' 位猫猫美食家同时来啦！</div>' +
      '<div class="dlg-sub">本回合只能先招待 1 位哦</div>' +
      '<div class="choose-list">' + items + '</div>' +
      '<button class="btn-primary wide" data-act="confirm-patron">确认招待</button>' +
    '</div></div>';
  }

  function blindModalHtml() {
    const tier = app.ui.blind;
    const t = TIERS[tier];
    const g = app.game;
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    const goldLine = g.bank[5] > 0 ? '同时获得 1 罐金蜂蜜 ' + ico(5) : '金蜂蜜已经发完啦，本次不再附赠';
    return '<div class="overlay center js-dismiss"><div class="dialog">' +
      '<div class="dlg-title">从「' + t.name + '」盲盒里<br>预留 1 张甜品？</div>' +
      '<div class="blind-art tier-' + tier + '">' + ART.cardBack(tier) + '<span>?</span></div>' +
      '<ul class="blind-list">' +
        '<li>从' + t.name + '牌堆顶暗抽 1 张放进预留篮</li>' +
        '<li>只有你自己能看到卡面</li>' +
        '<li>' + goldLine + '</li>' +
      '</ul>' +
      '<div class="dlg-note">当前预留篮：' + me.reserved.length + '/3</div>' +
      '<div class="dlg-actions"><button class="btn-ghost" data-act="close-blind">取消</button><button class="btn-primary" data-act="confirm-blind">确认盲抽预留</button></div>' +
    '</div></div>';
  }

  function rulesModalHtml() {
    return '<div class="overlay sheet-overlay js-dismiss"><div class="sheet">' +
      '<div class="sheet-handle"></div><button class="sheet-close" data-act="close-modal">' + ART.uiIcon('close') + '</button>' +
      '<h3 class="sheet-title"><span class="ttl-cat">' + ART.catAvatar('🐱', 'chef') + '</span>玩法速览 · 喵喵甜品屋</h3>' +
      '<p class="sheet-lead">收集食材 → 烘焙甜品 → 吸引猫猫美食家，率先收集到 15 美味星获胜！</p>' +
      '<ol class="rule-steps">' +
        '<li><b>收集食材</b><span>每回合选一种：拿 3 种不同食材各 1 份；或同一食材拿 2 份（该食材剩 ≥4 份时）。金蜂蜜不能直接拿。</span></li>' +
        '<li><b>烘焙甜品</b><span>支付食材把甜品买回家：立刻 + 美味星，并永久提供 1 份对应「常备食材」抵扣。金蜂蜜可当任意食材使用。</span></li>' +
        '<li><b>预留甜品</b><span>把场上甜品或盲盒里的一张放进预留篮（最多 3 张），附赠 1 罐金蜂蜜。</span></li>' +
        '<li><b>招待美食家</b><span>回合结束时，常备食材满足某位猫猫美食家，就自动 +3 美味星（同时满足多位只能选 1 位）。</span></li>' +
      '</ol>' +
      '<div class="rule-tips">' + ART.uiIcon('bulb') + ' 小提示：食材最多拿 10 份，超过要放回；有人到 15 星后，本轮所有玩家行动完再统一结算；同分时已购甜品更少者胜出。</div>' +
      '<button class="btn-primary wide" data-act="close-modal">知道啦～</button>' +
    '</div></div>';
  }

  function qrHtml() {
    let cells = '';
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 11; x++) {
        let on;
        const inFinder = (x < 3 && y < 3) || (x >= 8 && y < 3) || (x < 3 && y >= 8);
        if (inFinder) {
          const lx = x < 3 ? x : x - 8;
          const ly = y < 3 ? y : y - 8;
          on = lx === 0 || lx === 2 || ly === 0 || ly === 2 || (lx === 1 && ly === 1);
        } else if (x >= 4 && x <= 6 && y >= 4 && y <= 6) {
          on = false;
        } else {
          on = ((x * 7 + y * 13 + x * y * 3) % 5) < 2;
        }
        cells += '<span class="qr-cell ' + (on ? 'on' : '') + '"></span>';
      }
    }
    return '<div class="qr-wrap"><div class="qr-grid">' + cells + '</div><span class="qr-cat">' + ART.catAvatar('🐱', 'chef') + '</span></div>';
  }

  function shareModalHtml() {
    return '<div class="overlay center js-dismiss"><div class="dialog">' +
      '<div class="dlg-title">扫码进房 · 喵喵甜品屋</div>' +
      '<div class="dlg-sub">朋友扫码或输入房号即可加入（演示二维码）</div>' +
      qrHtml() +
      '<div class="room-code-big">' + app.room.code + '</div>' +
      '<div class="share-link">boardgame.hub/r/' + app.room.code + '</div>' +
      '<div class="dlg-actions"><button class="btn-ghost" data-act="copy-link">复制链接</button><button class="btn-primary" data-act="close-modal">关闭</button></div>' +
    '</div></div>';
  }

  function logModalHtml() {
    const g = app.game;
    const rows = g && g.events.length
      ? g.events.slice().reverse().map((env) => '<div class="log-row"><span class="log-idx">#' + env.seq + '</span><span>' + formatEvent(env, g) + '</span></div>').join('')
      : '<div class="log-empty">还没有流水，开一局试试吧～</div>';
    return '<div class="overlay sheet-overlay js-dismiss"><div class="sheet">' +
      '<div class="sheet-handle"></div><button class="sheet-close" data-act="close-modal">' + ART.uiIcon('close') + '</button>' +
      '<h3 class="sheet-title">' + ART.uiIcon('log') + ' 对局记录</h3>' +
      '<div class="log-list">' + rows + '</div>' +
    '</div></div>';
  }

  function chatRowsHtml() {
    return app.room.chat.map((m) => {
      if (m.kind === 'system') return '<div class="chat-sys">' + esc(m.text) + '</div>';
      return '<div class="chat-msg ' + (m.who === 'me' ? 'mine' : '') + '">' +
        '<span class="chat-name">' + esc(m.name) + '</span>' +
        '<span class="chat-bubble">' + esc(m.text) + '</span></div>';
    }).join('');
  }
  function chatModalHtml() {
    return '<div class="overlay sheet-overlay js-dismiss"><div class="sheet">' +
      '<div class="sheet-handle"></div><button class="sheet-close" data-act="close-modal">' + ART.uiIcon('close') + '</button>' +
      '<h3 class="sheet-title">' + ART.uiIcon('chat') + ' 房间聊天</h3>' +
      '<div class="chat-list" id="chat-list-modal" style="max-height:260px;margin-top:8px;">' + chatRowsHtml() + '</div>' +
      '<div class="chat-input-row"><input id="chat-input-modal" maxlength="60" placeholder="说点什么…" autocomplete="off"><button class="btn-primary xs" data-act="send-chat-modal">发送</button></div>' +
    '</div></div>';
  }

  function skinsModalHtml() {
    const items = SKINS.map((s) =>
      '<div class="skin-item ' + (s.state === 'current' ? 'current' : '') + '">' +
        '<div class="skin-cover" style="background:' + s.grad + '">' + ART.skinCover(s.id) + '</div>' +
        '<div class="skin-info"><b>' + s.name + '<span class="tag">' + s.tag + '</span></b><p>' + s.desc + '</p></div>' +
        '<div class="skin-act">' + (s.state === 'current'
          ? '<button class="btn-ghost xs" disabled>使用中</button>'
          : '<button class="btn-primary xs" data-act="skin-soon">' + s.price + '</button>') + '</div>' +
      '</div>'
    ).join('');
    return '<div class="overlay sheet-overlay js-dismiss"><div class="sheet">' +
      '<div class="sheet-handle"></div><button class="sheet-close" data-act="close-modal">' + ART.uiIcon('close') + '</button>' +
      '<h3 class="sheet-title">' + ART.uiIcon('hanger') + ' 我的装扮</h3>' +
      '<div class="skin-points"><span class="sheet-lead" style="margin:0;">个人视角皮肤：各看各的，互不影响</span><b>' + ART.uiIcon('star') + ' ' + app.user.points + ' 积分</b></div>' +
      '<div class="skin-list">' + items + '</div>' +
      '<p class="dlg-note" style="text-align:left;margin-top:10px;">原型仅演示商城货架与价格方向；切换 / 试看 / 积分解锁 / 付费将在正式版按 Phase 1–3 接入。</p>' +
    '</div></div>';
  }

  function exitModalHtml() {
    return '<div class="overlay center js-dismiss"><div class="dialog">' +
      '<div class="dlg-title">要离开甜品屋吗？</div>' +
      '<div class="dlg-sub">本局进度不会保存哦，猫猫们会想你的～</div>' +
      '<div class="dlg-actions"><button class="btn-ghost" data-act="stay-game">继续玩</button><button class="btn-primary" data-act="leave-game">回大厅</button></div>' +
    '</div></div>';
  }

  function opponentModalHtml(pid) {
    const g = app.game;
    if (!g) return '';
    const p = g.players.find((x) => x.id === pid);
    if (!p) return '';
    const b = bonuses(p);
    const resChips = RES.map((r, i) => '<span class="req-item ' + (p.res[i] > 0 ? 'done' : '') + '">' + ico(i) + ' ' + r.label + ' ×' + p.res[i] + '</span>').join('');
    const bonusChips = b.map((n, i) => n > 0 ? '<span class="req-item done">' + ico(i) + ' ' + RES[i].label + ' +' + n + '</span>' : '').join('') || '<span class="req-item">暂无</span>';
    return '<div class="overlay center js-dismiss"><div class="dialog">' +
      '<div class="detail-head">' + avatarHtml(p) +
        '<div><b>' + esc(p.name) + (p.isBot ? ' <span class="tag">机器人</span>' : '') + '</b><small>' + ART.uiIcon('star') + ' ' + p.points + ' 美味星 · 已购甜品 ' + p.cards.length + ' 张</small></div></div>' +
      '<div class="detail-section"><h4>手中的食材（' + totalRes(p) + '/10）</h4><div class="detail-chips">' + resChips + '</div></div>' +
      '<div class="detail-section"><h4>常备食材（永久抵扣）</h4><div class="detail-chips">' + bonusChips + '</div></div>' +
      '<div class="detail-section"><h4>其他公开信息</h4><div class="detail-chips"><span class="req-item">预留 ' + p.reserved.length + ' 张</span><span class="req-item">美食家 ' + p.patrons.length + ' 位</span></div></div>' +
      '<div class="dlg-actions"><button class="btn-primary wide" data-act="close-modal">知道啦</button></div>' +
    '</div></div>';
  }

  function patronModalHtml(pid) {
    const pt = patronById(pid);
    const g = app.game;
    if (!pt || !g) return '';
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    const b = bonuses(me);
    const chips = pt.req.map((n, i) => n > 0 ? '<span class="req-item ' + (b[i] >= n ? 'done' : 'miss') + '">' + ico(i) + ' ' + RES[i].label + ' ' + Math.min(b[i], n) + '/' + n + '</span>' : '').join('');
    return '<div class="overlay center js-dismiss"><div class="dialog">' +
      '<div class="detail-head">' + patronFaceHtml(pt) +
        '<div><b>' + pt.name + '</b><small>猫猫美食家 · 好评 +3 美味星</small></div></div>' +
      '<div class="detail-section"><h4>需要的常备食材（只看常备，不看手里食材）</h4><div class="detail-chips">' + chips + '</div></div>' +
      '<div class="dlg-sub" style="text-align:left;margin-top:8px;">回合结束时若满足条件会自动获得好评；同时满足多位时只能选 1 位。</div>' +
      '<div class="dlg-actions"><button class="btn-primary wide" data-act="close-modal">知道啦</button></div>' +
    '</div></div>';
  }

  // ======================================================================
  // 7. 交互与流程
  // ======================================================================
  function toast(msg) {
    app.ui.toast = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { app.ui.toast = null; render(); }, 1900);
    render();
  }

  function pushBot() {
    const rm = app.room;
    if (rm.members.length >= 4) return null;
    const used = rm.members.filter((m) => m.isBot).length;
    const def = BOT_POOL[used % BOT_POOL.length];
    const bot = {
      id: 'bot-' + (rm.members.length + 1),
      name: '机器人·' + def.name,
      avatar: def.avatar,
      color: BOT_COLORS[(rm.members.length - 1) % BOT_COLORS.length],
      isHost: false, ready: true, isBot: true,
    };
    rm.members.push(bot);
    return bot;
  }

  function startGame() {
    const rm = app.room;
    if (rm.members.length < 2) { toast('至少再来 1 位甜点师哦～'); return; }
    if (!rm.members.every((m) => m.ready)) { toast('等大家准备好再开席吧～'); return; }
    const g = newGame(rm.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, color: m.color, isBot: m.isBot })));
    app.game = g;
    app.ui = defaultUI();
    app.screen = 'game';
    const cur = currentPlayer(g);
    if (cur && !cur.isBot) g.turnDeadline = Date.now() + g.config.turnTimeoutSeconds * 1000;
    render();
    if (cur && cur.isBot) scheduleBot(900);
    ensureTicker();
  }

  function scheduleBot(delay) {
    clearTimeout(botTimer);
    const g = app.game;
    if (!g || g.phase === 'GAME_OVER') return;
    const p = currentPlayer(g);
    if (!p || !p.isBot) return;
    botTimer = setTimeout(() => {
      if (app.game !== g || g.phase === 'GAME_OVER') return;
      const cur = currentPlayer(g);
      if (!cur || !cur.isBot) return;
      botStep(g);
      if (g.phase === 'GAME_OVER') { finishGame(); return; }
      render();
      const nxt = currentPlayer(g);
      if (nxt && nxt.isBot) scheduleBot(950);
    }, delay);
  }

  function finishGame() {
    clearTimeout(botTimer);
    const g = app.game;
    if (!g) return;
    if (!g.rankings) computeRankings(g);
    if (!g.rewarded) {
      g.rewarded = true;
      const me = g.players.find((p) => !p.isBot);
      if (me) {
        const r = g.rankings.find((x) => x.playerId === me.id);
        const delta = r ? (r.rank === 1 ? 25 : r.rank === 2 ? 10 : 0) : 0;
        app.user.points += delta;
      }
    }
    app.ui.sheet = null;
    app.ui.blind = null;
    app.ui.modal = null;
    render();
    setTimeout(() => {
      if (app.game !== g) return;
      app.screen = 'result';
      render();
    }, 750);
  }

  function submitHumanAction(action) {
    const g = app.game;
    if (!g) return false;
    const cur = currentPlayer(g);
    const res = applyAction(g, cur.id, action);
    if (!res.ok) { toast(res.error); return false; }
    app.ui.selected = [0, 0, 0, 0, 0, 0];
    app.ui.sheet = null;
    app.ui.blind = null;
    if (g.phase === 'DISCARD_RESOURCES') app.ui.discard = [0, 0, 0, 0, 0, 0];
    if (g.phase === 'CHOOSE_PATRON') app.ui.choosePatron = g.eligiblePatrons[0];
    if (g.phase === 'GAME_OVER') { finishGame(); return true; }
    render();
    const nxt = currentPlayer(g);
    if (nxt && nxt.isBot) scheduleBot(850);
    return true;
  }

  function ensureTicker() {
    if (tickerHandle) return;
    tickerHandle = setInterval(() => {
      const g = app.game;
      if (app.screen !== 'game' || !g || g.phase !== 'MAIN_ACTION') return;
      const p = currentPlayer(g);
      if (!p || p.isBot || !g.turnDeadline) return;
      const remain = Math.max(0, Math.ceil((g.turnDeadline - Date.now()) / 1000));
      const el = document.getElementById('game-timer');
      if (el) {
        el.textContent = formatTime(remain);
        el.classList.toggle('urgent', remain <= 10);
      }
      if (remain <= 0 && !app.ui.modal && !app.ui.sheet && !app.ui.blind) {
        const action = botMainAction(g, p);
        if (action) {
          app.ui.selected = [0, 0, 0, 0, 0, 0];
          toast('猫猫店员帮你代班啦～');
          submitHumanAction(action);
        }
      }
    }, 300);
  }

  // ---------- 交互动作 ----------
  function openCard(cardId, source) {
    const g = app.game;
    if (!g) return;
    const cur = currentPlayer(g);
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    if (!cur || cur.id !== me.id) { toast('还没轮到你哦～'); return; }
    if (g.phase !== 'MAIN_ACTION') { toast('先把眼前这一步完成吧～'); return; }
    if (source === 'reserved' && !me.reserved.some((r) => r.card.id === cardId)) { toast('这张甜品已经不在预留篮里啦'); return; }
    app.ui.sheet = { cardId, source };
    render();
  }

  function pickRes(i) {
    const g = app.game;
    if (!g) return;
    const cur = currentPlayer(g);
    const me = g.players.find((p) => !p.isBot) || g.players[0];
    if (!cur || cur.id !== me.id || g.phase !== 'MAIN_ACTION') { toast('现在不是收集食材的时候哦～'); return; }
    if (i === 5) { toast('金蜂蜜不能直接拿哦，预留甜品时会附赠～'); return; }
    if (g.bank[i] <= 0) { toast('这份食材已经被拿光啦'); return; }
    const sel = app.ui.selected;
    const picked = sel.map((n, idx) => (n > 0 ? idx : -1)).filter((x) => x >= 0);
    if (sel[i] === 0) {
      if (picked.length >= 3) { toast('最多选 3 种食材，先取消一种吧'); return; }
      sel[i] = 1;
    } else if (sel[i] === 1) {
      if (picked.length === 1) {
        if (g.bank[i] >= 4) sel[i] = 2;
        else { sel[i] = 0; toast(RES[i].label + '只剩 ' + g.bank[i] + ' 份，没法一次拿 2 个啦'); }
      } else {
        sel[i] = 0;
      }
    } else {
      sel[i] = 0;
    }
    render();
  }

  function confirmTake() {
    const g = app.game;
    if (!g) return;
    const info = selectionInfo(g);
    if (!info.legal) { toast(info.hint || '还没选好哦'); return; }
    const sel = app.ui.selected;
    const picked = sel.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
    if (picked.length === 1 && sel[picked[0]] === 2) submitHumanAction({ type: 'TAKE_TWO', resource: picked[0] });
    else submitHumanAction({ type: 'TAKE_THREE', resources: picked });
  }

  function changeDiscard(i, d) {
    const g = app.game;
    if (!g) return;
    const p = currentPlayer(g);
    const excess = totalRes(p) - 10;
    const cur = app.ui.discard;
    const next = Math.min(p.res[i], Math.max(0, (cur[i] || 0) + d));
    const others = cur.reduce((a, b) => a + b, 0) - (cur[i] || 0);
    if (others + next > excess) { toast('只需要放回 ' + excess + ' 份哦'); return; }
    cur[i] = next;
    render();
  }

  function sendChat() {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    app.room.chat.push({ kind: 'msg', who: 'me', name: app.user.name, text });
    input.value = '';
    render();
    maybeBotReply();
  }
  function sendChatModal() {
    const input = document.getElementById('chat-input-modal');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    app.room.chat.push({ kind: 'msg', who: 'me', name: app.user.name, text });
    render();
    maybeBotReply();
  }
  function maybeBotReply() {
    const bot = app.room.members.find((m) => m.isBot);
    if (!bot) return;
    const line = BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)];
    setTimeout(() => {
      app.room.chat.push({ kind: 'msg', who: 'other', name: bot.name, text: line });
      if (app.screen === 'room' || (app.ui.modal && app.ui.modal.type === 'chat')) render();
    }, 800);
  }

  function joinByCode() {
    const input = document.getElementById('room-input');
    const code = input ? input.value.trim() : '';
    if (!code) { toast('先输入 6 位房号吧～'); return; }
    if (code === app.room.code) {
      app.screen = 'room';
      render();
    } else {
      toast('原型里只有一个演示房间：' + app.room.code);
    }
  }

  function handleAction(act, el) {
    const g = app.game;
    switch (act) {
      // ----- 大厅 -----
      case 'create-room':
        app.room = defaultRoom();
        app.screen = 'room';
        render();
        break;
      case 'join-by-code':
        joinByCode();
        break;
      case 'open-rules':
        app.ui.modal = { type: 'rules' };
        render();
        break;
      case 'geo-soon':
        toast('几何小星球正在内测中，Phase 1 见～');
        break;
      case 'open-skins':
        app.ui.modal = { type: 'skins' };
        render();
        break;
      case 'skin-soon':
        toast('原型演示：正式版会在这里试看 / 解锁皮肤～');
        break;
      case 'tab-soon':
        toast('原型先演示「大厅 → 房间 → 对局 → 结算」这条主线～');
        break;
      // ----- 房间 -----
      case 'back-lobby':
        clearTimeout(botTimer);
        app.game = null;
        app.ui = defaultUI();
        app.screen = 'lobby';
        render();
        break;
      case 'open-share':
        app.ui.modal = { type: 'share' };
        render();
        break;
      case 'copy-link':
        toast('链接已复制（原型演示）～');
        break;
      case 'toggle-ready': {
        const me = app.room.members.find((m) => m.id === 'me');
        if (me) me.ready = !me.ready;
        render();
        break;
      }
      case 'add-bot': {
        const bot = pushBot();
        if (!bot) { toast('最多 4 位甜点师哦～'); break; }
        app.room.chat.push({ kind: 'system', text: bot.name + ' 加入了房间' });
        render();
        break;
      }
      case 'invite-soon':
        toast('原型演示：正式版会生成邀请链接 / 二维码～');
        break;
      case 'send-chat':
        sendChat();
        break;
      case 'start-game':
        startGame();
        break;
      // ----- 对局 -----
      case 'exit-game':
        app.ui.modal = { type: 'exit' };
        render();
        break;
      case 'stay-game':
        app.ui.modal = null;
        render();
        break;
      case 'leave-game':
        clearTimeout(botTimer);
        app.ui = defaultUI();
        app.game = null;
        app.screen = 'lobby';
        render();
        break;
      case 'open-log':
        app.ui.modal = { type: 'log' };
        render();
        break;
      case 'open-chat':
        app.ui.modal = { type: 'chat' };
        render();
        break;
      case 'send-chat-modal':
        sendChatModal();
        break;
      case 'opp-info':
        app.ui.modal = { type: 'opponent', pid: el.dataset.pid };
        render();
        break;
      case 'patron-info':
        app.ui.modal = { type: 'patron', pid: el.dataset.pid };
        render();
        break;
      case 'pick-res':
        pickRes(Number(el.dataset.res));
        break;
      case 'clear-sel':
        app.ui.selected = [0, 0, 0, 0, 0, 0];
        render();
        break;
      case 'confirm-take':
        confirmTake();
        break;
      case 'open-card':
        openCard(el.dataset.card, 'board');
        break;
      case 'open-reserved':
        openCard(el.dataset.card, 'reserved');
        break;
      case 'close-sheet':
        app.ui.sheet = null;
        render();
        break;
      case 'buy-card': {
        if (!g || !app.ui.sheet) break;
        const card = CARD_BY_ID[app.ui.sheet.cardId];
        if (!card) break;
        if (app.ui.sheet.source === 'board') {
          const idx = g.board[card.tier].findIndex((c) => c && c.id === card.id);
          if (idx < 0) { toast('这张甜品已经不在场上啦'); break; }
          submitHumanAction({ type: 'BUY_BOARD', tier: card.tier, index: idx });
        } else {
          submitHumanAction({ type: 'BUY_RESERVED', cardId: card.id });
        }
        break;
      }
      case 'reserve-card': {
        if (!g || !app.ui.sheet) break;
        const card = CARD_BY_ID[app.ui.sheet.cardId];
        if (!card) break;
        const idx = g.board[card.tier].findIndex((c) => c && c.id === card.id);
        if (idx < 0) { toast('这张甜品已经不在场上啦'); break; }
        submitHumanAction({ type: 'RESERVE_BOARD', tier: card.tier, index: idx });
        break;
      }
      case 'blind': {
        if (!g) break;
        const tier = Number(el.dataset.tier);
        const cur = currentPlayer(g);
        const me = g.players.find((p) => !p.isBot) || g.players[0];
        if (!cur || cur.id !== me.id || g.phase !== 'MAIN_ACTION') { toast('还没轮到你哦～'); break; }
        if (me.reserved.length >= 3) { toast('预留篮已经满啦（3/3）'); break; }
        if (!g.decks[tier].length) { toast('这个盲盒已经空啦'); break; }
        app.ui.blind = tier;
        render();
        break;
      }
      case 'close-blind':
        app.ui.blind = null;
        render();
        break;
      case 'confirm-blind': {
        const tier = app.ui.blind;
        if (tier === null) break;
        submitHumanAction({ type: 'RESERVE_DECK', tier });
        break;
      }
      case 'disc-minus':
        changeDiscard(Number(el.dataset.res), -1);
        break;
      case 'disc-plus':
        changeDiscard(Number(el.dataset.res), 1);
        break;
      case 'confirm-discard': {
        if (!g) break;
        const p = currentPlayer(g);
        const excess = totalRes(p) - 10;
        const sum = app.ui.discard.reduce((a, b) => a + b, 0);
        if (sum !== excess) { toast('数量还没对上哦'); break; }
        submitHumanAction({ type: 'DISCARD', resources: app.ui.discard.slice() });
        break;
      }
      case 'choose-patron':
        app.ui.choosePatron = el.dataset.pid;
        render();
        break;
      case 'confirm-patron': {
        if (!g) break;
        const pid = app.ui.choosePatron || (g.eligiblePatrons && g.eligiblePatrons[0]);
        if (!pid) break;
        submitHumanAction({ type: 'CHOOSE_PATRON', patronId: pid });
        break;
      }
      case 'close-modal':
        app.ui.modal = null;
        render();
        break;
      // ----- 结算 -----
      case 'restart':
        clearTimeout(botTimer);
        app.game = null;
        app.ui = defaultUI();
        app.room.members.forEach((m) => { m.ready = true; });
        app.room.chat.push({ kind: 'system', text: '房主发起了「再来一局」，大家回到房间啦～' });
        app.screen = 'room';
        render();
        break;
      case 'go-lobby':
        clearTimeout(botTimer);
        app.game = null;
        app.ui = defaultUI();
        app.screen = 'lobby';
        render();
        break;
      default:
        break;
    }
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) {
      if (e.target && e.target.matches && e.target.matches('.overlay.js-dismiss')) {
        if (app.ui.sheet) app.ui.sheet = null;
        else if (app.ui.blind !== null) app.ui.blind = null;
        else if (app.ui.modal) app.ui.modal = null;
        render();
      }
      return;
    }
    handleAction(el.dataset.act, el);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    const id = e.target && e.target.id;
    if (id === 'chat-input') { e.preventDefault(); sendChat(); }
    else if (id === 'chat-input-modal') { e.preventDefault(); sendChatModal(); }
    else if (id === 'room-input') { e.preventDefault(); joinByCode(); }
  });

  // ======================================================================
  // 8. 对外导览 API + 启动
  // ======================================================================
  window.Proto = {
    jump: function (screen) {
      clearTimeout(botTimer);
      clearTimeout(toastTimer);
      app.ui = defaultUI();
      app.game = null;
      if (screen === 'room') {
        app.room = defaultRoom();
        const bot = pushBot();
        if (bot) app.room.chat.push({ kind: 'system', text: bot.name + ' 加入了房间' });
        app.screen = 'room';
      } else {
        app.room = defaultRoom();
        app.screen = 'lobby';
      }
      render();
    },
    demoGame: function () {
      clearTimeout(botTimer);
      clearTimeout(toastTimer);
      app.ui = defaultUI();
      app.room = defaultRoom();
      const bot = pushBot();
      if (bot) app.room.chat.push({ kind: 'system', text: bot.name + ' 加入了房间' });
      app.screen = 'room';
      startGame();
    },
    demoResult: function () {
      clearTimeout(botTimer);
      clearTimeout(toastTimer);
      app.ui = defaultUI();
      app.room = defaultRoom();
      pushBot();
      pushBot();
      const g = newGame(app.room.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, color: m.color, isBot: m.isBot })));
      const pick = (ids) => ids.map((id) => CARD_BY_ID[id]).filter(Boolean);
      g.players[0].cards = pick(['t3-01', 't3-02', 't3-03', 't2-11', 't2-12']);
      g.players[0].patrons = [PATRONS[0]];
      g.players[1].cards = pick(['t3-04', 't3-05', 't2-13', 't2-14', 't2-15', 't2-16']);
      g.players[2].cards = pick(['t3-06', 't3-07', 't2-26']);
      g.players.forEach((p) => {
        p.points = p.cards.reduce((s, c) => s + c.points, 0) + p.patrons.reduce((s, x) => s + x.points, 0);
      });
      g.round = 18;
      g.phase = 'GAME_OVER';
      g.finalRoundTriggered = true;
      g.startedAt = Date.now() - 22 * 60000;
      g.endedAt = Date.now();
      computeRankings(g);
      g.events.push({ id: 'evt-1', seq: 1, createdAt: Date.now(), event: { type: 'FINAL_ROUND', actorId: g.players[0].id, score: g.players[0].points } });
      g.events.push({ id: 'evt-2', seq: 2, createdAt: Date.now(), event: { type: 'GAME_OVER' } });
      app.game = g;
      app.screen = 'result';
      render();
    },
    // 仅用于设计走查：直接预览「放回多余食材」弹窗
    demoDiscard: function () {
      clearTimeout(botTimer);
      app.ui = defaultUI();
      app.room = defaultRoom();
      const bot = pushBot();
      if (bot) app.room.chat.push({ kind: 'system', text: bot.name + ' 加入了房间' });
      const g = newGame(app.room.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, color: m.color, isBot: m.isBot })));
      const me = g.players.find((p) => !p.isBot);
      g.currentSeat = me.seat;
      me.res = [3, 3, 3, 3, 2, 0];
      g.phase = 'DISCARD_RESOURCES';
      g.turnDeadline = null;
      app.ui.discard = [0, 0, 0, 0, 0, 0];
      app.game = g;
      app.screen = 'game';
      render();
    },
    // 仅用于设计走查：直接预览「同时满足两位美食家」弹窗
    demoPatron: function () {
      clearTimeout(botTimer);
      app.ui = defaultUI();
      app.room = defaultRoom();
      const bot = pushBot();
      if (bot) app.room.chat.push({ kind: 'system', text: bot.name + ' 加入了房间' });
      const g = newGame(app.room.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, color: m.color, isBot: m.isBot })));
      const me = g.players.find((p) => !p.isBot);
      g.currentSeat = me.seat;
      const picks = [PATRONS[0], PATRONS[1]].map((p) => Object.assign({}, p));
      g.patrons = picks.concat([Object.assign({}, PATRONS[2])]);
      picks.forEach((pt) => {
        pt.req.forEach((n, i) => {
          for (let k = 0; k < n; k++) {
            const card = ALL_CARDS.find((c) => c.tier === 1 && c.bonus === i);
            if (card) me.cards.push(card);
          }
        });
      });
      g.phase = 'CHOOSE_PATRON';
      g.eligiblePatrons = picks.map((p) => p.id);
      app.ui.choosePatron = picks[0].id;
      g.turnDeadline = null;
      app.game = g;
      app.screen = 'game';
      render();
    },
  };

  (function initGuide() {
    var gl = document.getElementById('guide-logo');
    if (gl && ART) gl.innerHTML = ART.catAvatar('🐱', 'chef');
  })();

  render();
  ensureTicker();
})();
