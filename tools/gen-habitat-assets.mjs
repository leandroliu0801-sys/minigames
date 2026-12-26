/**
 * gen-habitat-assets.mjs — habitat_core 主题内容包与资产生成脚本（Gate 6）
 *
 * 视觉基准（用户 2026-12-20 裁决）：docs/design/habitat-grove/prototype/index.html
 * 画风不用程序化扁平 SVG，而是把原型 HTML 的水彩分件槽位化进主题资产。
 *
 * 为每个支持该玩法的主题生成：
 *   themes/<themeId>/packs/habitat_core.json
 *   themes/<themeId>/assets/habitat_core/bitmaps/**.png（prepare-habitat-bitmaps.py 产出）
 *   themes/<themeId>/assets/habitat_core/{board,cards,decor,bg}/*.svg（仅结构骨架）
 *   themes/<themeId>/preview/habitat-screen-{1,2}.png（原型 HTML 实际截图；并登记到 manifest）
 *   themes/<themeId>/preview/habitat-cover.svg（可选：pack.brand 指定的游戏专属封面）
 *
 * 游戏专属品牌（pack.brand）：当某主题下该玩法需要独立于主题级品牌的封面与标语时
 * （如 classic_grid 的《自然和弦》），在 SPECS 里填 brand.tagline / brand.cover，
 * 脚本会把封面写进 preview/ 并在 pack 里写 brand（运行时由 composeThemeManifest 合并）。
 *
 * 布局几何取自原型 docs/design/habitat-grove/prototype/data.js，
 * 并与规则包 packages/games/habitat-core/src/data.ts 做 ID 对齐校验。
 * 用法：node tools/gen-habitat-assets.mjs（需 python + Pillow）
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = path.join(ROOT, 'themes');
const PROTO = path.join(ROOT, 'docs/design/habitat-grove/prototype/data.js');
const PRODUCT = path.join(ROOT, 'packages/games/habitat-core/src/data.ts');
const PROTO_DIR = path.dirname(PROTO);
const PREPARE = path.join(ROOT, 'tools', 'prepare-habitat-bitmaps.py');
const PY = process.env.PYTHON || 'python';
const GAME_ID = 'habitat_core';

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => {
  const p = path.join(d, e.name);
  return n + (e.isDirectory() ? size(p) : fs.statSync(p).size);
}, 0);
const f2 = (n) => Number(Number(n).toFixed(2));

/* ---------------------------------------------------- data + ID alignment */
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(PROTO, 'utf8') + ';this.D=HAB_DATA;', ctx);
const D = ctx.D;
const productSrc = fs.readFileSync(PRODUCT, 'utf8');
const productCellIds = JSON.parse(productSrc.match(/export const CELL_IDS[^=]*=\s*(\[[^\]]*\])/)[1]);
const productTerrIds = JSON.parse(productSrc.match(/export const TERR_IDS[^=]*=\s*(\[[^\]]*\])/)[1]);
const productCardIds = [...productSrc.matchAll(/\{ id: "(card_\d\d)"/g)].map((m) => m[1]);
const protoCardIds = D.cards.map((c) => c.id);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
if (!same(productCellIds, D.cellIds)) throw new Error('CELL_IDS 与原型 data.js 不一致');
if (!same(productTerrIds, D.terrIds)) throw new Error('TERR_IDS 与原型 data.js 不一致');
if (!same(productCardIds, protoCardIds)) throw new Error('ANIMAL_CARDS ID 与原型 data.js 不一致');
console.log(`[gen-habitat-assets] ID 对齐：${D.cellIds.length} 格 / ${D.terrIds.length} 色 / ${protoCardIds.length} 卡`);

const CELLS = D.cells;
const CELL_IDS = D.cellIds;
const TERR_IDS = D.terrIds;
const R = D.cellPx.size;
const W = Math.sqrt(3) * R;
const BOARD = D.board;
const cellNodes = Object.fromEntries(CELL_IDS.map((c) => [c, { x: f2(CELLS[c].x), y: f2(CELLS[c].y) }]));
function hexPts(cx, cy, r) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 180 * (-90 + 60 * i);
    return `${f2(cx + r * Math.cos(a))},${f2(cy + r * Math.sin(a))}`;
  }).join(' ');
}
const svgDoc = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f2(w)} ${f2(h)}" width="${f2(w)}" height="${f2(h)}">\n${inner}\n</svg>\n`;
/* --------------------------------------------------------------- specs */
const UI_KEYS = [
  'lobby.meta', 'lobby.section', 'room.waiting',
  'top.round', 'top.yourTurn', 'top.waiting', 'top.bagLeft', 'top.settling',
  'phase.take', 'phase.place', 'phase.confirm', 'phase.turnEnd', 'phase.gameOver',
  'game.zoneTake', 'game.pending', 'game.placeHint', 'game.stackOn', 'game.cubePlace',
  'game.handFull', 'game.bagLeft', 'game.undo', 'game.confirm', 'game.endTurn',
  'game.sideRiver', 'game.sideIsland', 'game.takeCard', 'game.tryCube', 'game.waitConfirm',
  'game.rules.title', 'game.rules.body', 'game.log.title', 'game.exit.title', 'game.exit.body',
  'market.title', 'market.canTake', 'hand.title', 'hand.empty', 'hand.done',
  'opp.title', 'opp.back', 'opp.stats', 'sheet.habitat', 'sheet.home', 'sheet.points', 'sheet.paws',
  'result.title', 'result.sub', 'result.again', 'result.back', 'result.score',
  'score.tree', 'score.mountain', 'score.field', 'score.building', 'score.water', 'score.animal',
  'err.STAGED_PENDING', 'err.NO_HABITAT', 'err.BAD_STACK', 'err.NOT_ALL_STAGED',
  // ---- Gate 7 玩法界面补齐的句子级文案 ----
  'sheet.title', 'sheet.chip', 'sheet.chipN', 'sheet.redTop', 'sheet.homeHint', 'sheet.homeCell',
  'sheet.buildingNote', 'sheet.note', 'sheet.homeRow', 'sheet.pawLeft', 'sheet.pawDone', 'sheet.pawNeed',
  'game.selToken', 'game.stagedTip', 'game.stillLeft', 'game.zoneAria', 'game.zoomReset',
  'game.exit.stay', 'game.exit.auto', 'game.exit.leave',
  'game.rules.p1', 'game.rules.p2', 'game.rules.p3', 'game.rules.p4', 'game.rules.p5',
  'game.log.empty', 'auto.banner', 'auto.return',
  'opp.bot', 'opp.meta', 'opp.handEmpty', 'opp.doneEmpty',
  'zone.1', 'zone.2', 'zone.3', 'zone.4', 'zone.5',
  'reason.pouch_empty', 'reason.board_full', 'result.you',
  'err.NOT_YOUR_TURN', 'err.WRONG_PHASE', 'err.HAND_FULL', 'err.CARD_NOT_ON_MARKET', 'err.NO_CUBE',
  'err.PENDING_LEFT', 'err.DEFAULT',
];
const LOG_KEYS = [
  'ROUND_START', 'TOKENS_TAKEN', 'TOKEN_PLACED', 'PLACEMENT_CONFIRMED', 'CARD_TAKEN',
  'CUBE_PLACED', 'CARD_COMPLETED', 'TURN_ENDED', 'ENDGAME_TRIGGERED', 'GAME_OVER',
];
const HINTS = TERR_IDS;

const SPECS = [
  {
    themeId: 'cat_patisserie', isDefault: true, mode: 'original', title: '喵喵林间', scoreUnit: '绒球',
    ink: '#6B5545', paper: '#FFFDF8', cream: '#FBF6EC', line: '#EAD9C4',
    pink: '#F2AFC0', pinkDeep: '#D97E92', accent: '#F0C976', green: '#A6CE9B',
    font: '"YouYuan", "Yuanti SC", "PingFang SC", sans-serif',
    terrain: {
      terr_grey: { main: '#E3B778', soft: '#F7E9CF' },
      terr_blue: { main: '#8E9BFF', soft: '#E4E7FF' },
      terr_brown: { main: '#9C6B4E', soft: '#EBD9C9' },
      terr_green: { main: '#9BD48A', soft: '#E2F1D9' },
      terr_yellow: { main: '#FFE08A', soft: '#FFF4D2' },
      terr_red: { main: '#FF7A93', soft: '#FFE1E7' },
    },
    terrainNames: {
      terr_grey: { label: '奶油山丘', short: '山' }, terr_blue: { label: '蓝莓溪流', short: '溪' },
      terr_brown: { label: '饼干树干', short: '干' }, terr_green: { label: '抹茶树冠', short: '冠' },
      terr_yellow: { label: '蛋糕田野', short: '田' }, terr_red: { label: '草莓小屋', short: '屋' },
    },
    player: ['#F2AFC0', '#F4B49B', '#9CC3DD', '#A6CE9B'],
    playerSoft: ['#FDE9EE', '#FDE6DD', '#E3F0F8', '#E4F1DF'],
    terms: {
      token: '地形点心', zone: '点心篮', board: '花园', cell: '格子', card: '动物卡',
      cube: '猫咪标记', hand: '待客栏', bag: '布袋', take: '取一篮', place: '摆放',
      habitat: '小窝', river: '奶油河', island: '布丁岛',
    },
    ui: {
      'lobby.meta': '{n} 人 · 约 30～45 分钟', 'lobby.section': '今日花园', 'room.waiting': '等猫猫入座…',
      'top.round': '第 {round} 轮', 'top.yourTurn': '轮到你', 'top.waiting': '{player} 行动中',
      'top.bagLeft': '布袋余 {n}', 'top.settling': '打烊结算中',
      'phase.take': '拿取一篮地形', 'phase.place': '摆放地形 · 可撤回', 'phase.confirm': '确认放置',
      'phase.turnEnd': '可选行动 / 结束回合', 'phase.gameOver': '结算',
      'game.zoneTake': '点下方一篮拿取', 'game.pending': '暂存区', 'game.placeHint': '选顶部一枚 · 点绿格暂放（可撤回）',
      'game.stackOn': '这里不能放哦（检查叠放规则）', 'game.cubePlace': '尝试放动物（找栖息地）',
      'game.handFull': '待客栏满啦', 'game.bagLeft': '布袋余量', 'game.undo': '撤回',
      'game.confirm': '确认放置', 'game.endTurn': '结束回合',
      'game.sideRiver': '奶油河', 'game.sideIsland': '布丁岛', 'game.takeCard': '领取这张卡',
      'game.tryCube': '尝试放动物', 'game.waitConfirm': '先确认放置地形，再放动物',
      'game.rules.title': '玩法速览 · 喵喵林间', 'game.rules.body': '取一篮 → 暂放 → 确认 → 招待猫猫',
      'game.log.title': '对局记录', 'game.exit.title': '离开花园？', 'game.exit.body': '进度会保留',
      'market.title': '花园上方 · 可领养', 'market.canTake': '可领', 'hand.title': '待客栏',
      'hand.empty': '领取的动物卡会放在这里', 'hand.done': '已完成',
      'opp.title': '{player} 的花园', 'opp.back': '返回我的花园', 'opp.stats': '已放动物 / 当前得分',
      'sheet.habitat': '需要拼出 {n} 格相邻图案', 'sheet.home': '动物住在爪印格',
      'sheet.points': '分值（未放 → 全满）', 'sheet.paws': '需要动物方块',
      'result.title': '打烊啦！', 'result.sub': '{title} · {n} 人局 · {round} 轮',
      'result.again': '再来一局', 'result.back': '返回大厅', 'result.score': '{n} {unit}',
      'score.tree': '树', 'score.mountain': '山', 'score.field': '田', 'score.building': '屋',
      'score.water': '水', 'score.animal': '动物',
      'err.STAGED_PENDING': '先确认放置地形', 'err.NO_HABITAT': '栖息地还没拼好',
      'err.BAD_STACK': '这里不能叠放', 'err.NOT_ALL_STAGED': '3 枚都放好才能确认',
      // ---- Gate 7 玩法界面补齐 ----
      'sheet.title': '动物卡 · 居住条件', 'sheet.chip': '{terr} {h}层', 'sheet.chipN': '{terr} {h}层 ×{n}',
      'sheet.redTop': '草莓小屋（顶层）', 'sheet.homeHint': '图中带爪印的那格',
      'sheet.homeCell': '{terr} {h}层（爪印格）',
      'sheet.buildingNote': '{terr} = 红片叠在 1 枚红/棕/灰片上（恰好 2 层、红在顶）；',
      'sheet.note': '图案可旋转 6 个方向（不可翻面），爪印格随图案一起转；每格叠层高度须与角标一致。',
      'sheet.homeRow': '动物住在哪格', 'sheet.pawLeft': '还差 {n} 只', 'sheet.pawDone': '已满员', 'sheet.pawNeed': '{n} 只',
      'game.selToken': '选择{terr}', 'game.stagedTip': '已暂放（点花园里的暂放格可撤回）',
      'game.stillLeft': '还剩 {n} 枚 · 点绿格暂放', 'game.zoneAria': '第 {n} 篮：{list}', 'game.zoomReset': '复位',
      'game.exit.stay': '继续对局', 'game.exit.auto': '托管本局', 'game.exit.leave': '离开房间',
      'game.rules.p1': '1. 每回合必做：从下方 5 篮中取一篮（恰好 3 枚），把 3 枚依次暂放到花园格上（可随时撤回重摆）；3 枚都放好后点「确认放置」才固定。可放空位，或叠放成：抹茶树冠（绿片叠在 1–2 枚饼干树干上，树干可叠树干至 2 层）、奶油山丘（灰片叠灰至 3 层）、草莓小屋（红片叠在恰好 1 枚红/棕/灰片上，2 层、红在顶；单放 1 枚红只是红片、不算小屋）。蓝莓溪流与蛋糕田野不可叠。',
      'game.rules.p2': '2. 可选：每回合领 1 张动物卡（待客栏上限 4 张）；确认放置后可把猫咪标记放上已拼出的栖息地。卡面图案带爪印的那一格就是动物居住格——图案拼成后标记落在那一格（图案可旋转 6 向、爪印格随之旋转；树/山高度须与卡示一致，小屋须为 2 层红顶；居住格不能已有标记，其余格可与别的栖息地共用）。',
      'game.rules.p3': '3. 标记放上后不撤回；一枚地形点心可同属多个栖息地；地形确认放置后不可再挪动。',
      'game.rules.p4': '4. 结算：树/山高 1/2/3 = 1/3/7 分（孤山 0 分）；每片 ≥2 连蛋糕田野 5 分；草莓小屋被 ≥3 种顶层色包围每座 5 分（单放红片不计）；最长蓝莓溪流 2/3/4/5/6 = 2/5/8/11/15（之后每枚 +4）；每张动物卡按最顶端空格计分。',
      'game.rules.p5': '5. 终局：布袋空或有人花园剩 ≤2 空格，本轮走完结算。',
      'game.log.empty': '还没有记录', 'auto.banner': '托管中 · 系统会帮你行动', 'auto.return': '接管回来',
      'opp.bot': '托管中', 'opp.meta': '第 {round} 轮 · 已放动物 {n}', 'opp.handEmpty': '待客栏是空的', 'opp.doneEmpty': '还没有完成动物卡',
      'zone.1': '第 1 篮', 'zone.2': '第 2 篮', 'zone.3': '第 3 篮', 'zone.4': '第 4 篮', 'zone.5': '第 5 篮',
      'reason.pouch_empty': '布袋空了', 'reason.board_full': '有人的花园快满啦', 'result.you': '我',
      'err.NOT_YOUR_TURN': '还没轮到你哦', 'err.WRONG_PHASE': '现在不能这么做', 'err.HAND_FULL': '待客栏满啦',
      'err.CARD_NOT_ON_MARKET': '这张卡已经被领走啦', 'err.NO_CUBE': '这张卡没有待放的猫咪标记了',
      'err.PENDING_LEFT': '还有地形没确认放置', 'err.DEFAULT': '操作没成功，再试一次',
    },
    log: {
      ROUND_START: '—— 第 {round} 轮 ——', TOKENS_TAKEN: '{player} 从{zone}端走了一篮{tokens}',
      TOKEN_PLACED: '{player} 把{token}摆在了花园里', PLACEMENT_CONFIRMED: '{player} 摆好了 {count} 枚点心',
      CARD_TAKEN: '{player} 接待了{cardName}', CUBE_PLACED: '{player} 的{cardName}住进了小窝',
      CARD_COMPLETED: '{player} 的{cardName}满员啦！', TURN_ENDED: '{player} 结束回合',
      ENDGAME_TRIGGERED: '{reason}，本轮结束后结算！', GAME_OVER: '打烊啦！正在结算绒球…',
    },
    cardNames: ['布丁鼠', '奶盖兔', '抹茶雀', '蓝莓獭', '曲奇鼹', '草莓狸', '焦糖猫', '松饼獾', '慕斯鹿', '蜜桃鸽',
      '可可熊', '芝士狐', '糖霜羊', '棉花鹅', '玛德琳猴', '栗子松鼠', '开心果蛙', '桂花雉', '薄荷鲸', '蜂蜜獭',
      '奶油驼', '泡芙雀', '樱桃貂', '杏仁鹿', '燕麦獾', '星糖兔', '柠檬莺', '云雾猫', '榛果鼠', '琥珀貉',
      '彩糖雉', '月桂狐'],
  },
  {
    themeId: 'classic_grid', isDefault: false, mode: 'sepia', title: '自然和弦', scoreUnit: '见闻',
    // 写实铜版画素材（specs/habitat-ui/exports/mock/art/classic）：12 种动物图版 + 6 张地形插画
    plates: true,
    // 该主题下 habitat_core 的品牌覆盖：大厅封面与标语不再沿用主题级《电力公司》素材
    brand: { tagline: '采集地形、拼出栖息地、记录物种见闻', cover: 'preview/habitat-cover.jpg' },
    ink: '#33261a', paper: '#fbf3df', cream: '#f1e3c4', line: '#c9b48c',
    pink: '#a93c2c', pinkDeep: '#8c2f22', accent: '#c9983a', green: '#4d8a4f',
    font: '"KaiTi", "STKaiti", "Songti SC", serif',
    terrain: {
      terr_grey: { main: '#6a5140', soft: '#d9cbb5' }, terr_blue: { main: '#3b4852', soft: '#c8d2d8' },
      terr_brown: { main: '#7c5a44', soft: '#e2d0ba' }, terr_green: { main: '#4d8a4f', soft: '#d5e5cd' },
      terr_yellow: { main: '#c49a2c', soft: '#f0e2b8' }, terr_red: { main: '#b8483a', soft: '#eed2c9' },
    },
    terrainNames: {
      terr_grey: { label: '岩峰', short: '岩' }, terr_blue: { label: '河流', short: '河' },
      terr_brown: { label: '树干', short: '干' }, terr_green: { label: '树冠', short: '冠' },
      terr_yellow: { label: '草甸', short: '草' }, terr_red: { label: '屋舍', short: '屋' },
    },
    player: ['#a93c2c', '#3d7a66', '#c9983a', '#5b6e8c'],
    playerSoft: ['#eed2c9', '#d3e4dc', '#f0e2b8', '#d8dee8'],
    terms: {
      token: '地形片', zone: '采集区', board: '观察版图', cell: '格位', card: '物种卡',
      cube: '标本针', hand: '记录栏', bag: '采集袋', take: '采集', place: '铺设',
      habitat: '栖息地', river: '河流', island: '岛屿',
    },
    ui: {
      'lobby.meta': '{n} 人 · 约 30～45 分钟', 'lobby.section': '荒野图谱', 'room.waiting': '候同行者入座…',
      'top.round': '第 {round} 轮', 'top.yourTurn': '轮到你', 'top.waiting': '{player} 考察中',
      'top.bagLeft': '采集袋余 {n}', 'top.settling': '整理见闻',
      'phase.take': '采集一区地形', 'phase.place': '铺设地形 · 可撤回', 'phase.confirm': '确认铺设',
      'phase.turnEnd': '可选行动 / 结束考察', 'phase.gameOver': '结算',
      'game.zoneTake': '点下方一区采集', 'game.pending': '待铺地形', 'game.placeHint': '选顶部一枚 · 点绿格铺设（可撤回）',
      'game.stackOn': '此格不可叠放', 'game.cubePlace': '放置标本针（寻找栖息地）',
      'game.handFull': '记录栏已满', 'game.bagLeft': '采集袋余量', 'game.undo': '撤回',
      'game.confirm': '确认铺设', 'game.endTurn': '结束考察',
      'game.sideRiver': '河流', 'game.sideIsland': '岛屿', 'game.takeCard': '收录此物种卡',
      'game.tryCube': '放置标本针', 'game.waitConfirm': '先确认铺设地形，再放置标本针',
      'game.rules.title': '考察速览 · 自然和弦', 'game.rules.body': '采集 → 铺设 → 确认 → 记录物种',
      'game.log.title': '考察记录', 'game.exit.title': '离开图谱？', 'game.exit.body': '进度会保留',
      'market.title': '版图上方 · 待收录', 'market.sub': '{n} 张图版', 'market.canTake': '可收录', 'hand.title': '记录栏',
      'hand.empty': '收录的物种卡会放在这里', 'hand.done': '已完成',
      'game.log.btn': '记录', 'top.roleRound': '领队 · 第 {round} 轮',
      'opp.title': '{player} 的观察版图', 'opp.back': '返回我的版图', 'opp.stats': '已置标本 / 当前见闻',
      'sheet.habitat': '需拼出 {n} 格相邻图案', 'sheet.home': '物种落在爪印格',
      'sheet.points': '见闻（未放 → 全满）', 'sheet.paws': '需要标本针',
      'result.title': '考察结束', 'result.sub': '{title} · {n} 人局 · {round} 轮',
      'result.again': '再考一局', 'result.back': '返回大厅', 'result.score': '{n} {unit}',
      'result.handbook': '博物考察手账', 'result.roundShort': '{n} 轮',
      'score.tree': '树', 'score.mountain': '岩', 'score.field': '田', 'score.building': '屋',
      'score.water': '水', 'score.animal': '物种',
      'err.STAGED_PENDING': '先确认铺设地形', 'err.NO_HABITAT': '栖息地尚未成形',
      'err.BAD_STACK': '此格不可叠放', 'err.NOT_ALL_STAGED': '3 枚都铺好才能确认',
      // ---- Gate 7 玩法界面补齐 ----
      'sheet.title': '物种卡 · 栖息条件', 'sheet.chip': '{terr} {h}层', 'sheet.chipN': '{terr} {h}层 ×{n}',
      'sheet.redTop': '屋舍（顶层）', 'sheet.homeHint': '图中带爪印的那格',
      'sheet.homeCell': '{terr} {h}层（爪印格）',
      'sheet.buildingNote': '{terr} = 红片叠在 1 枚红/棕/灰片上（恰好 2 层、红在顶）；',
      'sheet.note': '图案可旋转 6 个方向（不可翻面），爪印格随图案一起转；每格叠层高度须与角标一致。',
      'sheet.homeRow': '物种落在哪格', 'sheet.pawLeft': '还差 {n} 枚', 'sheet.pawDone': '已放满', 'sheet.pawNeed': '{n} 枚',
      'game.selToken': '选择{terr}', 'game.stagedTip': '已暂铺（点版图里的暂铺格可撤回）',
      'game.stillLeft': '还剩 {n} 枚 · 点绿格暂铺', 'game.zoneAria': '第 {n} 区：{list}', 'game.zoomReset': '复位',
      'game.exit.stay': '继续考察', 'game.exit.auto': '托管本局', 'game.exit.leave': '离开房间',
      'game.rules.p1': '1. 每回合必做：从下方 5 区中取一区（恰好 3 枚），把 3 枚依次暂铺到版图格位上（可随时撤回重摆）；3 枚都铺好后点「确认铺设」才固定。可放空位，或叠放成：树冠（绿片叠在 1–2 枚树干上，树干可叠树干至 2 层）、岩峰（灰片叠灰至 3 层）、屋舍（红片叠在恰好 1 枚红/棕/灰片上，2 层、红在顶；单放 1 枚红只是红片、不算屋舍）。河流与草甸不可叠。',
      'game.rules.p2': '2. 可选：每回合收录 1 张物种卡（记录栏上限 4 张）；确认铺设后可把标本针放上已成形的栖息地。卡面图案带爪印的那一格就是物种落点——图案拼成后标本针落在那一格（图案可旋转 6 向、爪印格随之旋转；树/岩高度须与卡示一致，屋舍须为 2 层红顶；落点不能已有标本针，其余格可与其他栖息地共用）。',
      'game.rules.p3': '3. 标本针落下后不撤回；一枚地形片可同属多个栖息地；地形确认铺设后不可再挪动。',
      'game.rules.p4': '4. 结算：树/岩高 1/2/3 = 1/3/7 分（孤岩 0 分）；每片 ≥2 连草甸 5 分；屋舍被 ≥3 种顶层色包围每座 5 分（单放红片不计）；最长河流 2/3/4/5/6 = 2/5/8/11/15（之后每枚 +4）；每张物种卡按最顶端空格计分。',
      'game.rules.p5': '5. 终局：采集袋空或有人版图剩 ≤2 空格，本轮走完结算。',
      'game.log.empty': '还没有记录', 'auto.banner': '托管中 · 系统会代你行动', 'auto.return': '接管回来',
      'opp.bot': '托管中', 'opp.meta': '第 {round} 轮 · 已放标本针 {n}', 'opp.handEmpty': '记录栏是空的', 'opp.doneEmpty': '还没有完成物种卡',
      'zone.1': '第 1 区', 'zone.2': '第 2 区', 'zone.3': '第 3 区', 'zone.4': '第 4 区', 'zone.5': '第 5 区',
      'reason.pouch_empty': '采集袋空了', 'reason.board_full': '有人的版图快满了', 'result.you': '我',
      'err.NOT_YOUR_TURN': '还没轮到你', 'err.WRONG_PHASE': '此刻不可行动', 'err.HAND_FULL': '记录栏已满',
      'err.CARD_NOT_ON_MARKET': '这张卡已被收录', 'err.NO_CUBE': '这张卡没有可用的标本针了',
      'err.PENDING_LEFT': '还有地形片未确认铺设', 'err.DEFAULT': '操作未成功，请重试',
    },
    log: {
      ROUND_START: '—— 第 {round} 轮 ——', TOKENS_TAKEN: '{player} 从{zone}采集了{tokens}',
      TOKEN_PLACED: '{player} 把{token}铺在版图上', PLACEMENT_CONFIRMED: '{player} 固定了 {count} 枚地形片',
      CARD_TAKEN: '{player} 收录了{cardName}', CUBE_PLACED: '{player} 为{cardName}落下标本针',
      CARD_COMPLETED: '{player} 的{cardName}记录完成', TURN_ENDED: '{player} 结束考察',
      ENDGAME_TRIGGERED: '{reason}，本轮结束后结算！', GAME_OVER: '考察结束，正在整理见闻…',
    },
    cardNames: ['岩羊', '翠鸟', '蜂虎', '河獭', '鼹鼠', '赤狐', '猞猁', '獾', '梅花鹿', '斑鸠',
      '棕熊', '赤狐', '盘羊', '灰雁', '猕猴', '松鼠', '林蛙', '雉鸡', '江豚', '水獭',
      '驼鹿', '山雀', '石貂', '狍子', '猪獾', '雪兔', '黄鹂', '荒漠猫', '田鼠', '貉',
      '虹雉', '沙狐'],
  },
];

/* ------------------------------------------------------------ 结构 SVG
   只保留蜂窝底图 / 卡框 / 空格标记 / 纸张背景这类骨架层；
   视觉画风一律取自原型 HTML 的水彩位图分件（用户 2026-12-20 裁决）。 */
function boardHexSvg(S) {
  let inner = `<rect x="0" y="0" width="${f2(BOARD.w)}" height="${f2(BOARD.h)}" rx="14" fill="${S.cream}"/>`;
  for (const cid of CELL_IDS) {
    const c = CELLS[cid];
    inner += `<polygon points="${hexPts(c.x, c.y, R * 0.965)}" fill="${S.paper}" fill-opacity=".55" stroke="${S.line}" stroke-width="1.5" stroke-dasharray="5 4"/>\n`;
  }
  return svgDoc(BOARD.w, BOARD.h, inner);
}
function cardFrameSvg(S, back = false) {
  if (back) return svgDoc(150, 210, `<rect x="3" y="3" width="144" height="204" rx="14" fill="${S.pink}" stroke="${S.line}" stroke-width="2"/>
    <rect x="12" y="12" width="126" height="186" rx="9" fill="none" stroke="${S.paper}" stroke-width="2" stroke-dasharray="6 5"/>`);
  return svgDoc(150, 210, `<rect x="3" y="3" width="144" height="204" rx="14" fill="${S.paper}" stroke="${S.line}" stroke-width="2"/>
    <rect x="10" y="10" width="130" height="120" rx="9" fill="${S.cream}" stroke="${S.line}" stroke-width="1.6"/>
    <rect x="10" y="138" width="130" height="62" rx="8" fill="${S.paper}" stroke="${S.line}" stroke-width="1.2"/>`);
}
function emptySlotSvg(S) {
  return svgDoc(64, 64, `<circle cx="32" cy="32" r="26" fill="none" stroke="${S.line}" stroke-width="2" stroke-dasharray="5 4"/>`);
}
function tableSvg(S) {
  if (S.plates) {
    // 经典主题：深青书壳 + 羊皮纸书页（双线墨框 + 帘纹 + 晕影），对应 specs/habitat-ui 的 .paper 背景
    return svgDoc(375, 812, `<defs>
      <pattern id="grain" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M0 46C14 30 30 22 46 46" fill="none" stroke="#2c5658" stroke-width="1" opacity=".35"/><circle cx="12" cy="12" r="1" fill="#12292b" opacity=".6"/></pattern>
      <linearGradient id="paper" x1="0" y1="0" x2="0.25" y2="1"><stop offset="0" stop-color="#f8ecd4"/><stop offset="0.48" stop-color="#f1e3c4"/><stop offset="1" stop-color="#e8d6b0"/></linearGradient>
      <radialGradient id="glow" cx="0.2" cy="0" r="0.75"><stop offset="0" stop-color="#fffAeb" stop-opacity=".55"/><stop offset="0.6" stop-color="#fffAeb" stop-opacity="0"/></radialGradient>
      <radialGradient id="vignette" cx="0.5" cy="0.5" r="0.75"><stop offset="0.62" stop-color="#784c26" stop-opacity="0"/><stop offset="1" stop-color="#784c26" stop-opacity=".22"/></radialGradient>
      <pattern id="laid" width="4" height="3" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="4" height="1" fill="#785426" opacity=".05"/></pattern>
    </defs>
    <rect width="375" height="812" fill="#1d383a"/><rect width="375" height="812" fill="url(#grain)"/>
    <rect x="7" y="40" width="361" height="765" rx="10" fill="url(#paper)"/><rect x="7" y="40" width="361" height="765" rx="10" fill="url(#laid)"/>
    <rect x="7" y="40" width="361" height="765" rx="10" fill="url(#glow)"/><rect x="7" y="40" width="361" height="765" rx="10" fill="url(#vignette)"/>
    <rect x="7" y="40" width="361" height="765" rx="10" fill="none" stroke="#6d4a2a" stroke-width="2"/>
    <rect x="11" y="44" width="353" height="757" rx="7" fill="none" stroke="#fbf3df" stroke-width="2"/>
    <rect x="13" y="46" width="349" height="753" rx="6" fill="none" stroke="#b06a33" stroke-opacity=".4" stroke-width="2"/>`);
  }
  let inner = `<rect width="375" height="812" fill="${S.cream}"/>`;
  for (let x = 24; x < 375; x += 18) for (let y = 24; y < 812; y += 18) inner += `<circle cx="${x}" cy="${y}" r="1" fill="${S.line}" opacity=".45"/>`;
  return svgDoc(375, 812, inner);
}

/* ------------------------------------------------------- 游戏专属封面
   720×960（与主题封面同规格、同外框）；画面只用该主题 habitat 的水彩位图分件，
   以 data URI 内联（SVG 作为 <img> 加载时不能引外链）。主视觉集中在中段 y≈286–673，
   正好落在大厅封面 196px 高度的 object-fit:cover 裁切带内。 */
function habitatCoverSvg(S, dir) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const P = (rel, x, y, w, h, extra = '') => {
    const b64 = fs.readFileSync(path.join(dir, 'bitmaps', rel)).toString('base64');
    return `<image x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" href="data:image/png;base64,${b64}"${extra}/>`;
  };
  let hexBg = '';
  for (let row = -1; row < 14; row++) {
    for (let col = -1; col < 9; col++) {
      const cx = col * 90 + (row % 2 ? 45 : 0);
      const cy = 18 + row * 78;
      hexBg += `<polygon points="${hexPts(cx, cy, 52)}"/>`;
    }
  }
  const inner = [
    `<defs><linearGradient id="c" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#f1e3c4"/><stop offset="1" stop-color="#e2d2ae"/></linearGradient><clipPath id="cp"><rect x="18" y="18" width="684" height="924" rx="36"/></clipPath><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#33261a" flood-opacity=".2"/></filter></defs>`,
    `<rect width="720" height="960" fill="#1d383a"/>`,
    `<rect x="18" y="18" width="684" height="924" rx="36" fill="url(#c)" stroke="#c9983a" stroke-width="5"/>`,
    `<g clip-path="url(#cp)" fill="none" stroke="#c9b48c" stroke-width="2" opacity=".2">${hexBg}</g>`,
    // 顶部蕾丝 + 缎带题签
    P('decor/lace-top.png', 52, 44, 616, 36, ' opacity=".8"'),
    P('decor/ribbon.png', 236, 104, 248, 80),
    `<text x="360" y="151" text-anchor="middle" font-family="'KaiTi', 'STKaiti', 'Kaiti SC', 'Noto Serif SC', serif" font-size="20" fill="#33261a" opacity=".8">自然观察 · 2–4 人</text>`,
    // 主视觉：六色水彩地形片拼成的七格蜂窝花园（居中）+ 三张动物插画
    `<g filter="url(#sh)">${[
      ['terr_blue', 261.3, 290.25], ['terr_red', 360, 290.25],
      ['terr_yellow', 211.95, 375.3], ['terr_green', 310.65, 375.3], ['terr_brown', 409.35, 375.3],
      ['terr_grey', 261.3, 460.35], ['terr_green', 360, 460.35],
    ].map(([t, x, y]) => P(`terrain/hexes/${t}.png`, x, y, 98.7, 113.4)).join('')}</g>`,
    P('cards/art/hedgehog.png', 520, 296, 112, 121),
    P('cards/art/fox.png', 86, 468, 124, 134),
    P('cards/art/rabbit.png', 528, 470, 105, 114),
    P('paws/paw_green.png', 142, 292, 40, 42, ' transform="rotate(-14 162 313)"'),
    P('paws/paw_yellow.png', 556, 244, 44, 46, ' transform="rotate(12 578 267)"'),
    P('decor/flower-sprig.png', 78, 600, 100, 54),
    // 标题 + 标语 + 底部题签
    `<text x="360" y="650" text-anchor="middle" font-family="'KaiTi', 'STKaiti', 'Kaiti SC', 'Noto Serif SC', serif" font-size="78" font-weight="700" fill="#33261a">${esc(S.title)}</text>`,
    `<text x="360" y="704" text-anchor="middle" font-family="'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif" font-size="25" fill="#33261a" opacity=".74">${esc(S.brand.tagline)}</text>`,
    `<g transform="translate(210 772)"><rect width="300" height="74" rx="20" fill="${S.pink}" stroke="#33261a" stroke-width="4"/><text x="150" y="50" text-anchor="middle" font-family="'KaiTi', 'STKaiti', 'Kaiti SC', 'Noto Serif SC', serif" font-size="34" font-weight="700" fill="#fbf3df">采集地形</text></g>`,
  ].join('\n');
  return svgDoc(720, 960, inner);
}

/* ------------------------------------------------------------ 位图槽位清单
   与原型 art.js 的分件一一对应：hexArt / terrIcon / cardArt / pawIcon / lace / tape / avatar / pouch */
const CARD_ART_NAMES = ['bear', 'bunny', 'cat', 'duck', 'fox', 'hedgehog', 'rabbit', 'squirrel'];
// 经典主题写实铜版画：12 种动物图版（按卡号映射）+ 6 张地形插画（来源 specs/habitat-ui/exports/mock/art/classic）
const PLATE_ANIMALS = ['bear', 'bird', 'cat', 'deer', 'dove', 'fox', 'goose', 'mole', 'otter', 'rabbit', 'sheep', 'squirrel'];
const PLATE_CARD_SPECIES = ['sheep', 'bird', 'bird', 'otter', 'mole', 'fox', 'cat', 'bear', 'deer', 'dove', 'bear', 'fox', 'sheep', 'goose', 'squirrel', 'squirrel', 'mole', 'bird', 'otter', 'otter', 'deer', 'bird', 'fox', 'deer', 'bear', 'rabbit', 'bird', 'cat', 'mole', 'fox', 'bird', 'fox'];
const PLATE_SRC = path.join(ROOT, 'specs/habitat-ui/exports/mock/art/classic');
const PLATE_PY = `
import os, sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
for sub, size in (('animals', (512, 512)), ('terrain', (384, 384))):
    os.makedirs(os.path.join(dst, sub), exist_ok=True)
    for f in sorted(os.listdir(os.path.join(src, sub))):
        if not f.endswith('.jpg'):
            continue
        im = Image.open(os.path.join(src, sub, f)).convert('RGB').resize(size, Image.LANCZOS)
        im.save(os.path.join(dst, sub, f), 'JPEG', quality=82, optimize=True)
`;
const PAW_COLORS = ['blue', 'cream', 'green', 'pink', 'purple', 'yellow'];
const CARD_HINT_POOL = {
  terr_grey: 'cat', terr_blue: 'duck', terr_brown: 'squirrel',
  terr_green: 'hedgehog', terr_yellow: 'bear', terr_red: 'fox',
};
const PAPER_FILES = {
  laceTop: 'decor/lace-top.png', tape: 'decor/tape-pink.png', tapeMint: 'decor/tape-mint.png',
  ribbon: 'decor/ribbon.png', flower: 'decor/flower-sprig.png', hexGarden: 'decor/hex-garden.png',
  avatar: 'brand/avatar-cat.png', pouch: 'brand/pouch.png',
};
const HAB_PREVIEWS = ['preview/habitat-screen-1.png', 'preview/habitat-screen-2.png'];

/* ------------------------------------------------------------- build */
function build(S) {
  const themeDir = path.join(THEMES, S.themeId);
  const dir = path.join(themeDir, 'assets', GAME_ID);
  const P = (rel) => `assets/${GAME_ID}/${rel}`;
  const B = (rel) => P(`bitmaps/${rel}`);

  // 本生成器独占 assets/habitat_core/，先清空再重建，保证可重复执行
  fs.rmSync(dir, { recursive: true, force: true });
  const r = spawnSync(PY, [PREPARE, '--proto', PROTO_DIR, '--theme', themeDir, '--mode', S.mode], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`位图槽位化失败(${S.themeId}): ${r.stderr || r.stdout}`);
  process.stdout.write(r.stdout);
  if (S.plates) {
    const pr = spawnSync(PY, ['-c', PLATE_PY, PLATE_SRC, path.join(dir, 'bitmaps', 'plates')], { encoding: 'utf8' });
    if (pr.status !== 0) throw new Error(`经典铜版画素材复制失败(${S.themeId}): ${pr.stderr || pr.stdout}`);
  }

  // 结构骨架 SVG
  write(path.join(dir, 'board/boardHex.svg'), boardHexSvg(S));
  write(path.join(dir, 'cards/frame.svg'), cardFrameSvg(S));
  write(path.join(dir, 'cards/back.svg'), cardFrameSvg(S, true));
  write(path.join(dir, 'decor/empty-slot.svg'), emptySlotSvg(S));
  write(path.join(dir, 'bg/table.svg'), tableSvg(S));

  // 位图产物完整性（防止 python 脚本漏件或改了命名）
  const expected = [
    ...TERR_IDS.map((t) => `terrain/hexes/${t}.png`),
    ...TERR_IDS.map((t) => `terrain/badges/${t}.png`),
    ...CARD_ART_NAMES.map((n) => `cards/art/${n}.png`),
    ...PAW_COLORS.map((c) => `paws/paw_${c}.png`),
    ...Object.values(PAPER_FILES),
  ];
  for (const rel of expected) {
    if (!fs.existsSync(path.join(dir, 'bitmaps', rel))) throw new Error(`${S.themeId} 缺少位图 ${rel}`);
  }
  for (const rel of HAB_PREVIEWS) {
    if (!fs.existsSync(path.join(themeDir, rel))) throw new Error(`${S.themeId} 缺少预览图 ${rel}`);
  }
  // 可选：游戏专属封面（pack.brand.preview.cover），从该主题 habitat 位图分件合成
  if (S.brand?.cover) {
    // .svg：用 habitat 位图分件合成；.jpg/.png/.webp：预烘焙插画封面（prepare_classic_covers.mjs），只校验存在不重写
    if (/\.svg$/i.test(S.brand.cover)) write(path.join(themeDir, S.brand.cover), habitatCoverSvg(S, dir));
    if (!fs.existsSync(path.join(themeDir, S.brand.cover))) throw new Error(`${S.themeId} 缺少专属封面 ${S.brand.cover}`);
  }

  const terrainHexes = {}, terrainIcons = {}, cardArtByHint = {};
  for (const t of TERR_IDS) {
    terrainHexes[t] = B(`terrain/hexes/${t}.png`);
    terrainIcons[t] = B(`terrain/badges/${t}.png`);
    cardArtByHint[t] = B(`cards/art/${CARD_HINT_POOL[t]}.png`);
  }
  const cardArtPool = S.plates
    ? Object.fromEntries(PLATE_ANIMALS.map((n) => [n, B(`plates/animals/${n}.jpg`)]))
    : Object.fromEntries(CARD_ART_NAMES.map((n) => [n, B(`cards/art/${n}.png`)]));
  if (S.plates) {
    for (const t of TERR_IDS) {
      terrainHexes[t] = B(`plates/terrain/${t}.jpg`);
      terrainIcons[t] = B(`terrain/badges/${t}.png`);
    }
    // 与默认主题池同键（别名指向最接近的写实图版），满足 theme:check 的跨主题键一致性
    cardArtPool.bunny = cardArtPool.rabbit;
    cardArtPool.duck = cardArtPool.goose;
    cardArtPool.hedgehog = cardArtPool.mole;
  }
  const cardSpecies = S.plates ? Object.fromEntries(protoCardIds.map((id, i) => [id, PLATE_CARD_SPECIES[i]])) : null;
  const pawIcons = Object.fromEntries(PAW_COLORS.map((c) => [c, B(`paws/paw_${c}.png`)]));
  const paper = Object.fromEntries(Object.entries(PAPER_FILES).map(([k, rel]) => [k, B(rel)]));
  if (S.plates) paper.avatar = B('plates/animals/cat.jpg');

  const cardNames = Object.fromEntries(protoCardIds.map((id, i) => [id, S.cardNames[i]]));
  const pack = {
    ...(S.isDefault ? { isDefault: true } : {}),
    gameId: GAME_ID,
    ...(S.brand ? { brand: { tagline: S.brand.tagline, preview: { cover: S.brand.cover } } } : {}),
    vocabulary: {
      gameTitle: S.title, scoreUnit: S.scoreUnit,
      terms: S.terms,
      terrains: S.terrainNames,
      cardNames,
      ui: S.ui,
    },
    logTemplates: S.log,
    tokens: { color: { terrain: S.terrain, player: S.player, playerSoft: S.playerSoft } },
    assets: {
      logo: B('terrain/badges/terr_green.png'),
      background: P('bg/table.svg'),
      decor: { emptySlot: P('decor/empty-slot.svg') },
      habitat: {
        terrainHexes, terrainIcons, terrainChips: S.plates ? terrainHexes : terrainIcons,
        cardArtPool, ...(cardSpecies ? { cardSpecies } : {}), cardArtByHint, pawIcons, paper,
        boardHex: P('board/boardHex.svg'),
        cardFrame: P('cards/frame.svg'),
        cardBack: P('cards/back.svg'),
        cubeIcon: B('paws/paw_pink.png'),
        cellNodes,
      },
    },
  };
  for (const k of UI_KEYS) if (!pack.vocabulary.ui[k]) throw new Error(`${S.themeId} 缺少 ui.${k}`);
  for (const k of LOG_KEYS) if (!pack.logTemplates[k]) throw new Error(`${S.themeId} 缺少 logTemplates.${k}`);
  write(path.join(themeDir, 'packs', `${GAME_ID}.json`), JSON.stringify(pack, null, 2) + '\n');

  // 预览图登记为原型 HTML 的真实手机截图（同版式；sepia 模式为复古调色版）
  fs.rmSync(path.join(themeDir, 'preview/habitat-screen-1.svg'), { force: true });
  const mfPath = path.join(themeDir, 'manifest.json');
  const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
  mf.preview.screenshots = [
    ...mf.preview.screenshots.filter((s) => !s.startsWith('preview/habitat-screen-')),
    ...HAB_PREVIEWS,
  ];
  write(mfPath, JSON.stringify(mf, null, 2) + '\n');

  const svgs = fs.readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.svg')).length;
  console.log(`[gen-habitat-assets] ${S.themeId}/${GAME_ID}: ${expected.length} 位图 + ${svgs} 骨架 SVG, ${(size(dir) / 1024).toFixed(0)} KB, pack ${(fs.statSync(path.join(themeDir, 'packs', GAME_ID + '.json')).size / 1024).toFixed(1)} KB, ${HAB_PREVIEWS.length} 预览图${S.brand?.cover ? `, 专属封面 ${S.brand.cover}` : ''}`);
}

for (const S of SPECS) build(S);
console.log('[gen-habitat-assets] 完成');
