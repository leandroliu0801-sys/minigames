/**
 * 生成两套内置主题的 manifest.json（内容数据；改文案/配色/资产只需改这里或直接改 themes/<skinId>/manifest.json）
 * 用法：node tools/gen-theme-manifests.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RES = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];
const TIERS = ['tier_1', 'tier_2', 'tier_3'];

const catAssets = {
  logo: 'assets/brand/logo.svg',
  background: 'assets/bg/table.svg',
  resourceIcons: Object.fromEntries(RES.map((r) => [r, `assets/resources/${r}.svg`])),
  resourceChips: Object.fromEntries(RES.map((r) => [r, `assets/chips/${r}.svg`])),
  cardFrames: Object.fromEntries(TIERS.map((t) => [t, `assets/cards/frames/${t}.svg`])),
  cardBacks: Object.fromEntries(TIERS.map((t) => [t, `assets/cards/backs/${t}.svg`])),
  cardArtByTier: Object.fromEntries(TIERS.map((t) => [t, `assets/cards/art/${t}.res_1.svg`])),
  cardArtByTierResource: Object.fromEntries(
    TIERS.flatMap((t) => ['res_1', 'res_2', 'res_3', 'res_4', 'res_5'].map((r) => [`${t}.${r}`, `assets/cards/art/${t}.${r}.svg`])),
  ),
  patronPortrait: 'assets/patrons/default.svg',
  patronPortraits: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p-${String(i + 1).padStart(2, '0')}`, `assets/patrons/p-${String(i + 1).padStart(2, '0')}.svg`])),
  decor: { emptySlot: 'assets/decor/empty-slot.svg', star: 'assets/decor/star.svg', victory: 'assets/decor/victory.svg' },
};

const catUi = {
  'lobby.meta': '2-4 位甜点师 · 约 25 分钟 · 软萌轻策略',
  'lobby.section': '今天想开哪一局？',
  'room.waiting': '等小伙伴入座，一起开甜品店～',
  'game.turnMe': '轮到你啦，想收集点什么？',
  'game.turnOther': '{player} 的回合',
  'game.turnDiscard': '食材拿太多啦，请放回 {count} 份',
  'game.turnPatron': '有 {count} 位猫猫美食家同时来品尝，选 1 位吧',
  'game.finalBanner': '终局倒计时：{player} 已收集 {score} {scoreUnit}，本轮结束后结算！',
  'game.autoPill': '猫猫店员正在帮你代班～',
  'game.autoReturn': '点我回来',
  'game.selectedPrefix': '已选：',
  'game.btnTake': '收集！',
  'game.btnReserve': '放进预留篮',
  'game.btnBuy': '烘焙它！',
  'game.cannotAfford': '食材还差 {n} 份，再去收集一点吧',
  'game.reservedFull': '预留篮满啦（3/3）',
  'game.slotEmpty': '空',
  'game.deck': '盲盒',
  'game.deckLeft': '余 {n}',
  'game.deckEmpty': '空',
  'game.strip.patron': '美食家',
  'game.assets.score': '美味星',
  'game.assets.hand': '食材',
  'game.assets.bonus': '常备',
  'game.assets.none': '暂无',
  'game.assets.reserved': '预留篮',
  'game.opp.cards': '甜品 {n}',
  'game.opp.reserved': '预留 {n}',
  'game.sheet.cost': '原价费用',
  'game.sheet.pay': '你的常备抵扣',
  'game.sheet.need': '需要 {need} = 实付 {pay}',
  'game.sheet.have': '你有 {have}，缺 {need}',
  'game.sheet.enough': '食材充足',
  'game.sheet.insufficient': '食材不足（还差 {n} 份）',
  'game.sheet.reserved': '已在你预留篮',
  'game.sheet.bonusFrom': '常备 {resource} +1',
  'game.sheet.originBoard': '场上明牌',
  'game.sheet.originReserved': '来自预留篮',
  'game.sheet.originDeck': '盲盒抽出',
  'game.discard.title': '食材拿太多啦（{have}/10），请放回 {n} 份',
  'game.discard.confirm': '放回这些',
  'game.discard.left': '还需放回 {n} 份',
  'game.patron.title': '有 {count} 位猫猫美食家同时来啦！',
  'game.patron.sub': '先招待哪一位？（本回合只能选 1 位）',
  'game.patron.claim': '招待这位',
  'game.blind.title': '从「{tier}」盲盒里预留 1 张神秘甜品？',
  'game.blind.desc': '只有你能看到它的卡面；其他人只知道你预留了一张',
  'game.blind.ok': '抽取并预留',
  'game.log.title': '对局记录',
  'game.rules.title': '玩法速览 · {title}',
  'game.rules.body':
    '1. 轮到你时四选一：收集 3 种不同食材；同一种拿 2 个（柜里至少 4 个）；预留 1 张甜品并附赠 1 罐金蜂蜜；或烘焙一张买得起的甜品。\n2. 烘焙甜品会永久提供 1 份常备食材，之后烘焙同类甜品可抵扣 1 份；金蜂蜜可 1:1 抵任何缺的食材。\n3. 手头食材（含金蜂蜜）超过 10 份时，要放回多余的再结束回合。\n4. 常备食材满足猫猫美食家的要求时，会自动获得 1 位美食家的好评；同时满足多位时只能选 1 位。\n5. 任意玩家达到目标美味星后触发终局倒计时，本轮所有人走完后结算：星多者胜，同星时甜品更少者胜。',
  'game.exit.title': '要离开甜品屋吗？',
  'game.exit.body': '离开后本局仍会继续，由店员帮你代班哦',
  'game.exit.leave': '离开',
  'game.patron.req': '需要 {resources}',
  'game.patron.points': '+{points} {scoreUnit}',
  'game.result.title': '打烊啦！',
  'game.result.sub': '本局美味星结算',
  'game.result.again': '再来一局',
  'game.result.back': '返回大厅',
  'game.result.cards': '甜品 {cards} 张',
  'game.result.patrons': '美食家 {patrons} 位',
  'game.turnTimer': '思考中…',
  'game.round': '第 {round} 轮',
  'game.ruleHint': '点甜品柜食材收集，或点卡牌查看详情',
  'game.patron.none': '还没有美食家来访',
  'game.you': '你',
};

const catManifest = {
  schemaVersion: 1,
  skinId: 'gems_core.cat_patisserie',
  gameId: 'gems_core',
  version: '1.0.0',
  name: '喵喵甜品屋',
  tagline: '和猫猫一起烘焙美味星！',
  styleTag: 'soft-cute',
  rarity: 'standard',
  price: { type: 'free' },
  preview: { cover: 'preview/cover.svg', screenshots: ['preview/screen-1.svg'] },
  vocabulary: {
    gameTitle: '喵喵甜品屋',
    scoreUnit: '美味星',
    tiers: ['日常小点', '精致蛋糕', '梦幻招牌'],
    patronTitle: '猫猫美食家',
    terms: {
      card: '甜品',
      bonus: '常备食材',
      bank: '甜品柜',
      deck: '盲盒',
      reservedArea: '预留篮',
      patron: '美食家',
      take: '收集',
      buy: '烘焙',
      reserve: '预留',
      discard: '放回',
    },
    resources: {
      res_1: { label: '奶油', short: '奶' },
      res_2: { label: '蓝莓', short: '蓝' },
      res_3: { label: '抹茶', short: '绿' },
      res_4: { label: '草莓', short: '红' },
      res_5: { label: '可可', short: '黑' },
      wild: { label: '金蜂蜜', short: '蜜' },
    },
    cardNamePattern: '{tier}·{resource}',
    patronNames: {
      'p-01': '布丁奶奶',
      'p-02': '薄荷小姐',
      'p-03': '奶盖大叔',
      'p-04': '摩卡少爷',
      'p-05': '可可婆婆',
      'p-06': '团子妹妹',
      'p-07': '冰淇淋学长',
      'p-08': '莓莓姐姐',
      'p-09': '坚果爷爷',
      'p-10': '卷卷弟弟',
    },
    phrases: { goldGained: '，还拿到 1 罐{resource}' },
    ui: catUi,
  },
  logTemplates: {
    TAKE_RESOURCES: '{player} 收集了 {resources}',
    'RESERVE_CARD.board': '{player} 把「{cardName}」放进了预留篮{goldNote}',
    'RESERVE_CARD.deck': '{player} 从{tier}盲盒里预留了 1 张神秘甜品{goldNote}',
    BUY_CARD: '{player} 烘焙了「{cardName}」{pointsNote}',
    DISCARD_RESOURCES: '{player} 把 {resources} 放回了甜品柜',
    CLAIM_PATRON: '{player} 获得了{patronName}的好评！{pointsNote}',
    FINAL_ROUND: '终局倒计时：{player} 已收集 {score} 美味星，本轮结束后结算',
    GAME_OVER: '打烊啦！正在结算美味星…',
    PROMPT_DISCARD: '食材拿太多啦，请放回 {count} 份',
    PROMPT_PATRON: '有 {count} 位猫猫美食家同时来品尝，选 1 位吧',
  },
  tokens: {
    color: {
      bg: '#FFF4E8',
      bgGradient: 'linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%)',
      surface: '#FFFDF9',
      surfaceAlt: '#FFF1E3',
      text: '#5B4636',
      textMuted: '#9C8878',
      primary: '#FF8FA3',
      onPrimary: '#FFFFFF',
      accent: '#FFC857',
      success: '#7BC47F',
      warning: '#F6B26B',
      danger: '#F28B82',
      resource: {
        res_1: { main: '#FFE9C7', soft: '#FFF6E6' },
        res_2: { main: '#8E9BFF', soft: '#E6E9FF' },
        res_3: { main: '#9BD48A', soft: '#E8F6E2' },
        res_4: { main: '#FF7A93', soft: '#FFE4EA' },
        res_5: { main: '#9C6B4E', soft: '#F0E2D8' },
        wild: { main: '#FFC857', soft: '#FFF3D1' },
      },
    },
    font: {
      display: '"YouYuan", "Yuanti SC", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif',
      body: '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
    },
    radius: { sm: '12px', md: '18px', lg: '26px', pill: '999px' },
    shadow: {
      card: '0 2px 0 rgba(155, 120, 90, .18)',
      float: '0 8px 24px rgba(255, 143, 163, .25)',
      pop: '0 12px 32px rgba(91, 70, 54, .18)',
    },
    border: {
      card: '2px solid #EAD6C4',
      cardAffordable: '2.5px solid #7BC47F',
      cardGold: '2.5px dashed #F2B544',
    },
    motion: { fast: '120ms ease-out', normal: '220ms cubic-bezier(.34,1.56,.64,1)' },
  },
  assets: catAssets,
};

const prefixAssets = (a) => JSON.parse(JSON.stringify(a).replace(/"assets\//g, '"assets/gems_core/'));

// ---- ThemePack v3：主题级清单 + 喵喵甜品屋下的 gems_core 内容包 ----
const { resource: catResourceColors, ...catBaseColors } = catManifest.tokens.color;
const catTheme = {
  schemaVersion: 3,
  themeId: 'cat_patisserie',
  version: catManifest.version,
  name: catManifest.name,
  tagline: catManifest.tagline,
  styleTag: catManifest.styleTag,
  rarity: catManifest.rarity,
  price: catManifest.price,
  isDefault: true,
  preview: {
    cover: 'preview/cover.svg',
    screenshots: ['preview/screen-1.svg', 'preview/grid-screen-1.svg', 'preview/grid-screen-2.svg'],
  },
  tokens: { ...catManifest.tokens, color: catBaseColors },
};
const gemsPack = {
  gameId: 'gems_core',
  isDefault: true,
  vocabulary: catManifest.vocabulary,
  logTemplates: catManifest.logTemplates,
  tokens: { color: { resource: catResourceColors } },
  assets: prefixAssets(catManifest.assets),
};
const themeDir = path.join(ROOT, 'themes', 'cat_patisserie');
fs.mkdirSync(path.join(themeDir, 'packs'), { recursive: true });
fs.writeFileSync(path.join(themeDir, 'manifest.json'), JSON.stringify(catTheme, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(themeDir, 'packs', 'gems_core.json'), JSON.stringify(gemsPack, null, 2) + '\n', 'utf8');
console.log('wrote', path.join(themeDir, 'manifest.json'), '+ packs/gems_core.json');
