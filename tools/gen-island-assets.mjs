/**
 * gen-island-assets.mjs — island_core 主题内容包与资产生成脚本（Gate 6）
 *
 * 为每个支持该玩法的主题生成（设计依据 docs/design/theme-island.md §4/§5）：
 *   themes/<themeId>/packs/island_core.json
 *   themes/<themeId>/assets/island_core/{logo.svg,bg/table.svg,goods/*,tiles/*,buildings/*,roles/*,ships/*,misc/*}（54 个 SVG）
 *   themes/<themeId>/preview/island-screen-{1,2}.png（Gate 4 原型手机截图；classic_grid 做羊皮纸调色）
 *   themes/classic_grid/preview/island-cover.svg（pack.brand 指定的游戏专属封面）
 * 并把 island 预览图登记到主题级 manifest.json 的 preview.screenshots。
 *
 * 数据来源：
 *   - 《喵喵庄园》词表/日志 = docs/design/island-harbor/prototype/data.js（原型与主题词表逐字一致）
 *   - 《波多黎各》词表/日志 = docs/design/theme-island.md §2/§3（两主题键集全等）
 *   - 数值/ID 与规则包 packages/games/island-core/src/data.ts 对齐校验
 * 用法：node tools/gen-island-assets.mjs（需 python + Pillow 生成预览调色）
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = path.join(ROOT, 'themes');
const PROTO = path.join(ROOT, 'docs/design/island-harbor/prototype/data.js');
const PROTO_SHOTS = path.join(ROOT, 'docs/design/island-harbor/prototype/screenshots');
const PRODUCT = path.join(ROOT, 'packages/games/island-core/src/data.ts');
const GAME_ID = 'island_core';
/* 界面调色板（tokens.color.ui，333 键：33 根语义色 + 300 纸雕水彩色族；两主题同值）。
 * 来源：原型 prototype/styles.css 的全量色值收敛，island.css 只消费 var(--g-ui-*)。
 * 生成器每次重写 pack 时必须带上，否则会丢失该槽位（theme:check 会报错）。 */
const UI_PALETTE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/island-ui-palette.json'), 'utf8'));
const PY = process.env.PYTHON || 'python';

const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
};

/* ---------------------------------------------------- prototype + product data */
const ctx = {};
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(PROTO, 'utf8') +
    ';this.__V=VOCAB;this.__L=LOG_TEMPLATES;this.__G=GOOD_IDS;this.__T=ISLAND_TILE_IDS;this.__R=ROLE_IDS;this.__B=BUILDING_IDS;this.__BD=BUILDINGS;',
  ctx,
);
const CAT_VOCAB = JSON.parse(JSON.stringify(ctx.__V));
// Gate 7 界面新增（两主题同键）：结算返回大厅、托管控件接管文案、大厅玩法速览（平台 RulesSheet 读 game.rules.title/body）、平台大厅 / 房间等待 / 对局离开确认读取的 theme.t key
CAT_VOCAB.ui['result.back'] = '返回大厅';
CAT_VOCAB.ui['auto.return'] = '接管回来';
CAT_VOCAB.ui['game.rules.title'] = '玩法速览 · {title}';
CAT_VOCAB.ui['game.rules.body'] = [1, 2, 3, 4, 5, 6].map((i) => `${i}. ${CAT_VOCAB.ui[`rules.${i}`]}`).join('\n');
// 平台大厅 / 房间等待 / 对局离开确认读取的 theme.t key（其它玩法 pack 均有，island 补齐避免露出原始 key）
CAT_VOCAB.ui['lobby.section'] = '今天想开哪一局？';
CAT_VOCAB.ui['lobby.meta'] = '2-4 人 · 约 60～90 分钟';
CAT_VOCAB.ui['room.waiting'] = '等猫猫伙伴入座，一起经营甜品庄园～';
CAT_VOCAB.ui['game.exit.title'] = '要离开庄园吗？';
CAT_VOCAB.ui['game.exit.body'] = '离开后本局仍会继续，由猫猫店员帮你托管哦';
CAT_VOCAB.ui['game.exit.leave'] = '离开';
const CAT_LOG = JSON.parse(JSON.stringify(ctx.__L));
const GOOD_IDS = JSON.parse(JSON.stringify(ctx.__G));
const TILE_IDS = JSON.parse(JSON.stringify(ctx.__T));
const ROLE_IDS = JSON.parse(JSON.stringify(ctx.__R));
const BUILDING_IDS = JSON.parse(JSON.stringify(ctx.__B));
const BUILDING_DEFS = JSON.parse(JSON.stringify(ctx.__BD));

const productSrc = fs.readFileSync(PRODUCT, 'utf8');
const has = (id) => productSrc.includes(`'${id}'`);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
if (GOOD_IDS.length !== 5 || !GOOD_IDS.every(has)) throw new Error('GOOD_IDS 与规则包 data.ts 不一致');
if (TILE_IDS.length !== 6 || !TILE_IDS.every(has)) throw new Error('ISLAND_TILE_IDS 与规则包 data.ts 不一致');
if (ROLE_IDS.length !== 7 || !ROLE_IDS.every(has)) throw new Error('ROLE_IDS 与规则包 data.ts 不一致');
if (BUILDING_IDS.length !== 23 || !BUILDING_IDS.every(has)) throw new Error('BUILDING_IDS 与规则包 data.ts 不一致');
if (!same(Object.keys(CAT_VOCAB.goods), GOOD_IDS)) throw new Error('原型 VOCAB.goods 键序与 GOOD_IDS 不一致');
if (!same(Object.keys(CAT_VOCAB.islandTiles), TILE_IDS)) throw new Error('原型 VOCAB.islandTiles 键序与 ISLAND_TILE_IDS 不一致');
if (!same(Object.keys(CAT_VOCAB.buildings), BUILDING_IDS)) throw new Error('原型 VOCAB.buildings 键序与 BUILDING_IDS 不一致');
if (!same(Object.keys(CAT_VOCAB.roles), ROLE_IDS)) throw new Error('原型 VOCAB.roles 键序与 ROLE_IDS 不一致');
console.log(
  `[gen-island-assets] ID 对齐：${GOOD_IDS.length} 货物 / ${TILE_IDS.length} 板块 / ${BUILDING_IDS.length} 建筑 / ${ROLE_IDS.length} 角色 / ${Object.keys(CAT_VOCAB.ui).length} ui key / ${Object.keys(CAT_LOG).length} 日志模板`,
);

/* ---------------------------------------------------- 《波多黎各》词表（classic_grid） */
const CLASSIC_TERMS = {
  doubloon: '金币', vp: '声望', round: '圈', role: '角色', colonist: '殖民者', sanJuan: '圣胡安',
  plantation: '种植园', quarry: '采石场', island: '岛屿', city: '城市', building: '建筑',
  goods: '货物', tradingHouse: '贸易站', cargoShip: '货船', colonistShip: '殖民者船',
  windrose: '风车', warehouse: '仓库', governor: '总督', privilege: '选角者特权', vpPool: '分数池',
  deck: '牌堆', discard: '弃牌堆', faceup: '正面行', stock: '建筑库存', supply: '货物储备',
};
const CLASSIC_GOODS = {
  good_corn: { label: '玉米', short: '玉米' },
  good_indigo: { label: '靛蓝', short: '靛蓝' },
  good_sugar: { label: '糖', short: '糖' },
  good_tobacco: { label: '烟草', short: '烟草' },
  good_coffee: { label: '咖啡', short: '咖啡' },
};
const CLASSIC_TILES = {
  plant_corn: { label: '玉米田', short: '玉米' },
  plant_indigo: { label: '靛蓝园', short: '靛蓝' },
  plant_sugar: { label: '甘蔗园', short: '甘蔗' },
  plant_tobacco: { label: '烟草园', short: '烟草' },
  plant_coffee: { label: '咖啡园', short: '咖啡' },
  quarry: { label: '采石场', short: '采石场' },
};
const CLASSIC_BUILDINGS = {
  bld_small_indigo: { label: '小靛蓝厂', short: '小靛蓝', desc: '生产建筑（1 圈）：被占时，工匠阶段按你靛蓝园上的殖民者数配对产靛蓝，至多 1 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_small_sugar: { label: '小糖厂', short: '小糖', desc: '生产建筑（1 圈）：被占时，工匠阶段按你甘蔗园上的殖民者数配对产糖，至多 1 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_indigo: { label: '靛蓝厂', short: '靛蓝厂', desc: '生产建筑（3 圈）：被占时，按你靛蓝园上的殖民者数配对产靛蓝，至多 3 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_sugar: { label: '糖厂', short: '糖厂', desc: '生产建筑（3 圈）：被占时，按你甘蔗园上的殖民者数配对产糖，至多 3 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_tobacco: { label: '烟草厂', short: '烟草厂', desc: '生产建筑（3 圈）：被占时，按你烟草园上的殖民者数配对产烟草，至多 3 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_coffee: { label: '咖啡厂', short: '咖啡厂', desc: '生产建筑（2 圈）：被占时，按你咖啡园上的殖民者数配对产咖啡，至多 2 桶（同种被占种植园数与殖民者数取较少者）。' },
  bld_small_market: { label: '小市场', short: '小市场', desc: '被占时，商人阶段你每卖出 1 桶货物多得 1 金币。' },
  bld_hacienda: { label: '庄园', short: '庄园', desc: '被占时，拓荒者回合可先从牌堆顶盲抽 1 张并立即放上岛屿空格（不可弃；不能用采石场代替这张盲抽），再照常取 1 块采石场或 1 张正面种植园。' },
  bld_construction_hut: { label: '简陋小屋', short: '小屋', desc: '被占时，拓荒者回合可取 1 块采石场代替正面种植园；每回合至多取 1 块采石场（有庄园的盲抽也不能换成采石场）。' },
  bld_small_warehouse: { label: '小仓库', short: '小仓库', desc: '被占时，船长阶段末：风车照常留 1 桶，另可整种保留 1 种货物的全部（选的种不占风车格）。' },
  bld_hospice: { label: '收容所', short: '收容所', desc: '被占时，拓荒者阶段放下 1 块种植园或采石场后，立即从储备（储备空则从殖民者船）取 1 名殖民者放到这块上；庄园盲抽的额外牌不触发。' },
  bld_office: { label: '办公处', short: '办公处', desc: '被占时，商人阶段可卖贸易站里已有的同种货物（贸易站满 4 桶时仍不可卖）。' },
  bld_large_market: { label: '大市场', short: '大市场', desc: '被占时，商人阶段每卖出 1 桶货物多得 2 金币（可与小市场叠加，共 +3）。' },
  bld_large_warehouse: { label: '大仓库', short: '大仓库', desc: '被占时，船长阶段末：风车照常留 1 桶，另可整种保留 2 种货物的全部（与小仓库合计可整种保留 3 种）。' },
  bld_factory: { label: '工厂', short: '工厂', desc: '被占时，工匠阶段按你本次实际产出的货物种类数从银行领金币：2 种 1 枚、3 种 2 枚、4 种 3 枚、5 种 5 枚（只产 1 种或没产出为 0；只看种类数，不看桶数）。' },
  bld_university: { label: '大学', short: '大学', desc: '被占时，建筑师阶段建成 1 间建筑后，立即从储备（储备空则从殖民者船）取 1 名殖民者放到新建筑上（多圈生产建筑也只 1 名）。' },
  bld_harbor: { label: '港口', short: '港口', desc: '被占时，船长阶段每次把货物装上货船额外 +1 声望（用私港这次也算，每装一次 +1）。' },
  bld_wharf: { label: '私港', short: '私港', desc: '被占时，船长阶段每阶段限 1 次：把 1 种自己的货物全部交回储备，并立即按桶数得声望（装完即结算、不在码头留存；容量 11，算一次装货，可叠加港口 +1；其余装货回合仍须正常装货船）。' },
  bld_guild_hall: { label: '公会大厅', short: '公会大厅', desc: '大建筑（被占时终局加分）：每座小生产建筑（小靛蓝厂/小糖厂）+1、每座大生产建筑（靛蓝厂/糖厂/烟草厂/咖啡厂）+2 声望；无论建筑是否被占，只看你是否拥有。' },
  bld_residence: { label: '宅邸', short: '宅邸', desc: '大建筑（被占时终局加分）：按岛屿已填格数（种植园 + 采石场）≤9 格 +4、10 格 +5、11 格 +6、12 格 +7 声望。' },
  bld_fortress: { label: '要塞', short: '要塞', desc: '大建筑（被占时终局加分）：你全部殖民者（岛屿、城市与圣胡安）每 3 名 +1 声望，向下取整。' },
  bld_customs_house: { label: '海关', short: '海关', desc: '大建筑（被占时终局加分）：对局中已获得的声望（声望筹码 + 池用尽后的记账分；不含建筑印刷分和终局加分）每 4 点 +1，向下取整。' },
  bld_city_hall: { label: '市政厅', short: '市政厅', desc: '大建筑（被占时终局加分）：你城市里每座「公共建筑」+1 声望（公共建筑 = 小型公共建筑 + 大型公共建筑，共 17 种，全部非生产建筑，含市政厅自身，未占用也计；小靛蓝厂、小糖厂、靛蓝厂、糖厂、烟草厂、咖啡厂这 6 种生产建筑不计）。小生产每座 +1 / 大生产每座 +2 的是「公会大厅」。' },
};
const CLASSIC_ROLES = {
  role_settler: { label: '拓荒者', short: '拓荒', desc: '选角者可取 1 块采石场或 1 张正面种植园（可放弃）；其余玩家顺时针各取 1 张正面种植园。' },
  role_mayor: { label: '市长', short: '市长', desc: '选角者先从殖民者储备取 1 名殖民者；再从殖民者船逐人取 1 名，之后重排安置全部殖民者。' },
  role_builder: { label: '建筑师', short: '建筑', desc: '选角者亲自建造少付 1 金币；每人 1 次建造机会（可放弃）。' },
  role_craftsman: { label: '工匠', short: '工匠', desc: '全员按殖民者结算产出；选角者本次有产出时，可再额外领 1 桶货物。' },
  role_trader: { label: '商人', short: '商人', desc: '选角者亲自卖出多得 1 金币；每人 1 次卖出（可放弃），贸易站满 4 桶即结束。' },
  role_captain: { label: '船长', short: '船长', desc: '选角者本阶段首次装货 +1 声望；全员必须选择合法装货，阶段末处理仓储并清空满船。' },
  role_prospector: { label: '探矿者', short: '探矿', desc: '拿走卡上全部金币，再从银行取 1 金币（无行动阶段）。' },
};
const CLASSIC_UI = {
  'lobby.section': '今日总督府',
  'lobby.meta': '2-4 人 · 约 60～90 分钟 · 经典经营策略',
  'room.waiting': '等总督同僚入座，一起出海远航…',
  'game.exit.title': '要离开总督府吗？',
  'game.exit.body': '离开后本局仍会继续，由书记官代你宣读指令',
  'game.exit.leave': '离开',
  'top.round': '第 {round} 圈',
  'top.yourTurn': '轮到你',
  'top.waiting': '等待 {player}',
  'top.bot': '托管中',
  'top.governor': '总督 {player}',
  'phase.ROLE_SELECT': '选角',
  'phase.SETTLER_HACIENDA': '庄园盲抽',
  'phase.SETTLER_PICK': '拓荒者取牌',
  'phase.MAYOR_TAKE': '市长取殖民者',
  'phase.MAYOR_PLACE': '市长安置殖民者',
  'phase.BUILDER': '建筑师建造',
  'phase.CRAFTSMAN': '工匠领额外货',
  'phase.TRADER': '商人卖货',
  'phase.CAPTAIN': '船长装货',
  'phase.CAPTAIN_STORE': '船长仓储',
  'phase.GAME_OVER': '结算',
  'tab.players': '玩家',
  'tab.island': '岛屿',
  'tab.city': '城市',
  'tab.goods': '货物',
  'goods.market': '市价行情',
  'goods.hold': '持有',
  'town.title': '我的城市',
  'drawer.role_select': '选择角色',
  'drawer.settler': '拓荒者 · 选取板块',
  'drawer.mayor_take': '市长 · 取殖民者',
  'drawer.mayor_place': '市长 · 安置殖民者',
  'drawer.builder': '建筑师 · 建造',
  'drawer.craftsman': '工匠 · 额外领取 1 桶',
  'drawer.trader': '商人 · 卖出 1 桶',
  'drawer.captain': '船长 · 装货',
  'drawer.captain_store': '船长 · 仓储',
  'sheet.rules': '玩法速览',
  'sheet.log': '对局记录',
  'sheet.player': '玩家详情',
  'sheet.building': '建筑详情',
  'sheet.island': '岛屿详情',
  'sheet.result': '结算',
  'game.hand': '可建建筑推荐',
  'game.islandMore': '还有 {n} 块板块 · 点开看岛屿详情',
  'action.choose_role': '选择这个角色',
  'action.hacienda_draw': '盲抽并放上岛',
  'action.skip_hacienda': '不盲抽',
  'action.take_tile': '取所选板块',
  'action.pass_pick': '放弃取牌',
  'action.take_colonist': '取 1 名殖民者',
  'action.pass_take': '放弃取船',
  'action.confirm_place': '确认安置',
  'action.suggest_place': '按建议分配',
  'action.build': '建造',
  'action.pass_build': '放弃建造',
  'action.take_extra': '领取这桶货',
  'action.skip_extra': '不领取',
  'action.sell': '卖出',
  'action.pass_sell': '放弃卖出',
  'action.load': '装货',
  'action.confirm_store': '确认仓储',
  'action.suggest_store': '按建议保留',
  'action.confirm_pass': '确认放弃？',
  'action.confirm_wharf': '确认私港装货',
  'game.you': '你',
  'game.vp_hidden': '?',
  'game.islandSpaces': '岛屿格 {n}/12',
  'game.citySpaces': '城市格 {n}/12',
  'game.capacity': '圈 {n}',
  'game.unoccupied': '未占不加分',
  'game.duplicateGood': '重复种类',
  'game.wharfOnce': '本阶段 1 次',
  'game.soldOut': '售罄',
  'game.owned': '已拥有',
  'game.noSpace': '格位不足',
  'game.noMoney': '金币不足',
  'game.deck': '牌堆 {n}',
  'game.discard': '弃牌 {n}',
  'game.quarrySupply': '采石场堆 {n}',
  'game.colonistShip': '殖民者船 {n}',
  'game.colonistSupply': '殖民者储备 {n}',
  'game.vpPool': '分数池 {n}',
  'game.costBreak': '基价 {base} − 采石场 {quarry} − 选角者 −{privilege} = {cost}',
  'game.priceBreak': '基价 {base} + 市场 {market} + 选角者 +{privilege} = {price}',
  'game.freeSpaces': '空城市格 {n}',
  'game.mayorSummary': '全部 {total} · 圈 {circles} · 实放 {must}',
  'game.rolesTaken': '已选：{list}',
  'game.quota': '配额 {picked}/{quota}',
  'game.harborBonus': '港口 +{n}',
  'game.captainBonus': '首装 +{n}',
  'game.storeSlots': '可整种保留 {n} 种',
  'game.windrose': '风车（留 1 桶）',
  'game.returnsPreview': '保留 {kept} → 退回 {returned}',
  'game.haciendaHint': '盲抽牌堆顶 1 张并立即放上岛屿（不选格）',
  'game.settlerHint': '先点一张正面种植园或采石场选中（带「已选」角标），再点下方粉色「取所选板块」',
  'game.settlerSelected': '已选：{tile} · 点下方「取所选板块」确认，或再点其他板块更换',
  'game.stockHint': '点任意建筑看能力与造价；你的 12 格城市已移到「岛屿」页',
  'game.stockLegend': '角标＝你已拥有 · 灰色＝售罄',
  'game.picked': '已选',
  'game.roleOffDesc': '{n} 人局按原版规则不使用；2 人 / 4 人局可选',
  'game.roleOffPill': '{n} 人局不用：{role}',
  'game.roleOffToast': '{n} 人局不用{role} · 开 2 人 / 4 人局可选',
  'game.buildScroll': '共 {n} 间可建 · 上下滑动查看',
  'game.buildPicked': '已选：{name}',
  'game.buildHint': '点一间建筑（选中后带「已选」角标）再点下方粉色「建造」；列表可上下滑动',
  'announce.pass_hacienda': '{player} 不盲抽',
  'announce.pass_pick': '{player} 放弃了取牌',
  'announce.pass_take': '{player} 放弃了殖民者',
  'announce.pass_build': '{player} 放弃建造',
  'announce.pass_extra': '{player} 不领额外货物',
  'announce.pass_sell': '{player} 放弃卖出',
  'announce.done': '{player} 结束行动',
  'announce.round_start': '第 {round} 圈 · {player} 就任总督',
  'announce.round_end': '第 {round} 圈结束 · {player} 下圈就任',
  'game.traderHint': '贸易站已有同种货物需办公处才能再卖',
  'game.captainHint': '必须装 1 种货物（无放弃）',
  'game.storeHint': '至少退回 1 桶；整种保留占 1 格',
  'game.loadSummary': '装 {count} 桶 {good} → 得 {vp} 声望',
  'bldcat.production': '生产建筑',
  'bldcat.small_violet': '小型公共建筑',
  'bldcat.large_violet': '大型公共建筑',
  'bldcat.production.short': '生产',
  'bldcat.small_violet.short': '小公共',
  'bldcat.large_violet.short': '大公共',
  'game.bldLegend': '色标区分：生产建筑 / 小型公共建筑 / 大型公共建筑（占 2 格）；「公共建筑」= 小型 + 大型公共建筑（共 17 种，市政厅按此加分）',
  'game.endTag': '触发终局',
  'game.endTriggered': '终局已触发 · 本圈结束后结算',
  'game.endWarnCity': '建成后会填满城市 12 格：本圈结束后立即结算排名',
  'game.endWarnVp': '本次装货会用尽分数池（剩余 {n}）：本圈结束后立即结算排名',
  'game.endWarnColonists': '本轮安置后殖民者储备不足下轮补充：本圈结束后立即结算排名',
  'game.oneSpaceHint': '只剩 1 格空位：只可建占 1 格的建筑；占 2 格的大型公共建筑不可建',
  'game.supplyTip': '殖民者储备 / 分数池用尽，或城市 12 格填满，都会在本圈结束后结算',
  'confirm.endTitle': '这一步会触发终局结算',
  'confirm.endCity': '你的城市 12 格即将全部填满。',
  'confirm.endVp': '这次装货会用尽分数池（剩余 {n} 枚）。',
  'confirm.endColonists': '本轮安置后，殖民者储备只剩 {supply} 名，不足以下轮补充 {need} 名。',
  'confirm.endNote': '确认后本圈仍会正常走完，圈末立即结算并公布排名。',
  'confirm.endGo': '继续 · 触发结算',
  'confirm.endBack': '再想想',
  'goods.wharfLoaded': '本阶段已装：{good} ×{count} → +{vp} 声望',
  'goods.wharfReady': '本阶段尚未使用（可用 1 次）',
  'goods.wharfIdle': '仅船长阶段可用：把 1 种持有货物的全部交回储备，按桶数得声望（不占货船）',
  'goods.wharfUnstaffed': '还没有殖民者驻守：派 1 名殖民者后才生效',
  'goods.wharfUsed': '本阶段已使用',
  'log.produceBlocked': '（{list} 未能产出：储备已被先手领完）',
  'game.exit.stay': '继续执政',
  'game.exit.auto': '交给书记官代管',
  'rules.1': '每圈依次选角 → 执行该角色行动；全员选满配额即圈末，未选角色各 +1 金币。',
  'rules.2': '建建筑付金币；采石场按列数抵扣，建筑师亲自建再 −1；每人每种建筑至多 1 座。',
  'rules.3': '殖民者安置在种植园或建筑的圈上，被占即生效；放不下的进圣胡安。',
  'rules.4': '工匠按殖民者结算产出（工厂被占时按本次实际产出的货物种类数领钱：2/3/4/5 种 → 1/2/3/5 枚）；商人卖进贸易站，船长强制装货并在阶段末仓储。',
  'rules.5': '5 座大型建筑只有被占才在终局加分（宅邸、要塞、公会大厅、海关、市政厅）。',
  'rules.6': '声望对别人保密；分数池用尽、城市 12 格填满或殖民者不足都会触发终局。',
  'result.title': '总督结算',
  'result.reason.colonists': '殖民者不足',
  'result.reason.city12': '城市 12 格已满',
  'result.reason.vp_pool': '分数池用尽',
  'result.score': '总声望',
  'result.vp': '声望（筹码/记账）',
  'result.buildingVp': '建筑印刷分',
  'result.largeBonus': '大型建筑加分',
  'result.doubloons': '剩余金币',
  'result.goodsCount': '剩余货物',
  'result.tiebreak': '平局分（币 + 货）',
  'result.islandFilled': '已填岛屿格',
  'result.buildings': '建筑数',
  'result.colonists': '殖民者数',
  'result.citySpaces': '已用城市格',
  'result.again': '再来一局',
  'result.back': '返回大厅',
  'auto.return': '接管回来',
  'err.NOT_YOUR_TURN': '还没轮到你',
  'err.INVALID_ACTION': '此操作不合法',
  'err.ROLE_NOT_AVAILABLE': '该角色本局不在场',
  'err.ROLE_ALREADY_TAKEN': '该角色已被选走',
  'err.NO_HACIENDA': '没有庄园不能盲抽',
  'err.NO_SPACE': '岛屿已经满了',
  'err.TILE_NOT_AVAILABLE': '该种植园不在正面行',
  'err.QUARRY_UNAVAILABLE': '采石场堆空或无资格',
  'err.SHIP_EMPTY': '殖民者船已经空了',
  'err.ALREADY_PASSED': '你已经放弃过了',
  'err.INVALID_PLACEMENT': '殖民者安置数不对',
  'err.BUILDING_UNAVAILABLE': '这种建筑已无库存',
  'err.ALREADY_OWNED': '已拥有同种建筑',
  'err.NOT_ENOUGH_SPACES': '城市格位不够',
  'err.NOT_ENOUGH_MONEY': '金币不够',
  'err.GOOD_NOT_AVAILABLE': '没有这种货物',
  'err.GOOD_NOT_PRODUCIBLE': '该货物不可额外领取',
  'err.SUPPLY_EMPTY': '储备里已经没有这种货',
  'err.TRADE_HOUSE_FULL': '贸易站已满',
  'err.DUPLICATE_GOOD': '贸易站已有同种，需办公处',
  'err.ILLEGAL_LOAD': '该船装不下或不能这样装',
  'err.WHARF_UNAVAILABLE': '私港不可用',
  'err.INVALID_STORAGE': '保留方案不合法',
  'log.listSep': '、',
  'log.shortfall': '（储备不足，剩余全部上船）',
  'log.factory': '，工厂收入 {n} 金币',
  'log.none': '无',
  'reason.take.privilege': '选角者特权',
  'reason.take.ship': '殖民者船',
  'reason.hospice': '收容所',
  'reason.university': '大学',
  'reason.source.faceup': '正面行',
  'reason.source.quarry': '采石场',
  'reason.colonists': '殖民者不足',
  'reason.city12': '城市 12 格已满',
  'reason.vp_pool': '分数池用尽',
};
// 大厅玩法速览：经典主题沿用「考察速览」标题（与《自然和弦》一致），正文取本主题 rules.1–6
CLASSIC_UI['game.rules.title'] = '考察速览 · {title}';
CLASSIC_UI['game.rules.body'] = [1, 2, 3, 4, 5, 6].map((i) => `${i}. ${CLASSIC_UI[`rules.${i}`]}`).join('\n');
const CLASSIC_LOG = {
  ROUND_START: '—— 第 {round} 圈 · {player} 就任总督 ——',
  ROLE_SELECTED: '{player} 选了{role}，拿走 {coins} 金币',
  HACIENDA_TILE: '{player} 的庄园盲抽到{tile}并立刻放上岛',
  TILE_TAKEN: '{player} 拿下{tile}（{source}）',
  TILES_REPLENISHED: '正面行补进 {n} 张，弃掉 {m} 张',
  COLONIST_PLACED: '{player} 的{building}放进 1 名殖民者（{reason}）',
  COLONIST_TAKEN: '{player} 从{reason}取走 1 名殖民者',
  COLONISTS_PLACED: '{player} 安置了 {placed} 名殖民者，{sanJuan} 名在圣胡安',
  COLONIST_SHIP_REFILLED: '殖民者船补进 {added} 名（需要 {need}）{shortfall}',
  BUILDING_BUILT: '{player} 建成了{building}，付 {coins} 金币',
  GOODS_PRODUCED: '{player} 产出：{list}{factory}{blocked}',
  EXTRA_GOOD_TAKEN: '{player} 额外领了 1 桶{good}',
  GOOD_SOLD: '{player} 卖出 1 桶{good}，得 {price} 金币',
  TRADING_HOUSE_EMPTIED: '贸易站被摆满了，{n} 桶货物退回储备',
  GOODS_SHIPPED: '{player} 把 {count} 桶{good}装上货船，得 {vp} 声望',
  WHARF_USED: '{player} 用私港送出 {count} 桶{good}，得 {vp} 声望',
  GOODS_STORED: '{player} 仓储：保留 {kept}，退回 {returned}',
  SHIPS_UNLOADED: '装满的货船卸货：{list}',
  ROUND_ENDED: '第 {round} 圈结束，{player} 下圈就任；未选角色：{roles}',
  GAME_OVER: '尘埃落定！正在结算声望…',
};

/* ---------------------------------------------------- 两主题规格（§4 扩展色 + 视觉参数） */
const SPECS = [
  {
    themeId: 'cat_patisserie',
    isDefault: true,
    style: 'cat',
    voice: 'cat',
    title: '喵喵庄园',
    scoreUnit: '奶油星',
    vocab: {
      gameTitle: '喵喵庄园', scoreUnit: '奶油星', terms: CAT_VOCAB.terms,
      goods: CAT_VOCAB.goods, islandTiles: CAT_VOCAB.islandTiles,
      buildings: CAT_VOCAB.buildings, roles: CAT_VOCAB.roles, ui: CAT_VOCAB.ui,
    },
    log: CAT_LOG,
    ink: '#6E5240', inkSoft: '#A98C76', paper: '#FFFDF9', cream: '#FFF4E8', accent: '#FF8FA3',
    leaf: '#8FCB7C', leafSoft: '#DDF2D2', water: '#9CC3DD', wood: '#C98B5A', gold: '#FFC857',
    cross: '#FF8FA3', sw: 2.4, br: 10, brSm: 5, bg: '#FFF4E8', bgAlt: '#FFE9D6', bgLine: '#FFD9E4',
    violet: { main: '#C7A2E8', soft: '#F1E6FA' },
    violetLarge: { main: '#A97BD6', soft: '#E4D4F5' },
    goods: {
      good_corn: { main: '#FFD66B', soft: '#FFF3CF' },
      good_indigo: { main: '#8E9BFF', soft: '#E4E7FF' },
      good_sugar: { main: '#FF9FB2', soft: '#FFE3E9' },
      good_tobacco: { main: '#C98B5A', soft: '#F3E0CE' },
      good_coffee: { main: '#8C6248', soft: '#E6D5C7' },
    },
    tiles: {
      plant_corn: { main: '#FFD66B', soft: '#FFF3CF' },
      plant_indigo: { main: '#8E9BFF', soft: '#E4E7FF' },
      plant_sugar: { main: '#FF9FB2', soft: '#FFE3E9' },
      plant_tobacco: { main: '#C98B5A', soft: '#F3E0CE' },
      plant_coffee: { main: '#8C6248', soft: '#E6D5C7' },
      quarry: { main: '#C9AE8E', soft: '#F0E3D0' },
    },
    player: ['#F2AFC0', '#F4B49B', '#9CC3DD', '#A6CE9B'],
    playerSoft: ['#FDE9EE', '#FDE6DD', '#E3F0F8', '#E4F1DF'],
  },
  {
    themeId: 'classic_grid',
    isDefault: false,
    style: 'classic',
    voice: 'classic',
    title: '波多黎各',
    scoreUnit: '声望',
    brand: { tagline: '经营庄园、装船贸易、比拼声望', cover: 'preview/island-cover.jpg' },
    vocab: {
      gameTitle: '波多黎各', scoreUnit: '声望', terms: CLASSIC_TERMS,
      goods: CLASSIC_GOODS, islandTiles: CLASSIC_TILES,
      buildings: CLASSIC_BUILDINGS, roles: CLASSIC_ROLES, ui: CLASSIC_UI,
    },
    log: CLASSIC_LOG,
    ink: '#2f2a20', inkSoft: '#7a6b55', paper: '#fbf3df', cream: '#f1e3c4', accent: '#a93c2c',
    leaf: '#6f8a4d', leafSoft: '#dde6cc', water: '#5b6e8c', wood: '#7c5a44', gold: '#c9983a',
    cross: '#a93c2c', sw: 1.9, br: 6, brSm: 3, bg: '#f1e3c4', bgAlt: '#e7d4ad', bgLine: '#d6bd8d',
    violet: { main: '#75658a', soft: '#e4deea' },
    violetLarge: { main: '#4f445f', soft: '#d8d1de' },
    goods: {
      good_corn: { main: '#d9a441', soft: '#f4e3bb' },
      good_indigo: { main: '#3b4f7a', soft: '#cbd4e4' },
      good_sugar: { main: '#b5835a', soft: '#eedcc9' },
      good_tobacco: { main: '#6e8b4a', soft: '#dde6cc' },
      good_coffee: { main: '#5a3a26', soft: '#d9c6b4' },
    },
    tiles: {
      plant_corn: { main: '#d9a441', soft: '#f4e3bb' },
      plant_indigo: { main: '#3b4f7a', soft: '#cbd4e4' },
      plant_sugar: { main: '#b5835a', soft: '#eedcc9' },
      plant_tobacco: { main: '#6e8b4a', soft: '#dde6cc' },
      plant_coffee: { main: '#5a3a26', soft: '#d9c6b4' },
      quarry: { main: '#8c7a5e', soft: '#e2d5bd' },
    },
    player: ['#a93c2c', '#3d7a66', '#c9983a', '#4a5f8a'],
    playerSoft: ['#f0d6cf', '#d3e5df', '#f2e4c6', '#d6dcec'],
  },
];

/* ---------------------------------------------------- SVG 基础工具 */
const svgDoc = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${inner}\n</svg>\n`;
function H(S) {
  const w0 = S.sw;
  const p = (d, fill, stroke = S.ink, w = w0) =>
    `<path d="${d}" fill="${fill}"${stroke && stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
  const rr = (x, y, w, h, r, fill, stroke = S.ink, sw = w0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke && stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
  const ci = (cx, cy, r, fill, stroke = S.ink, sw = w0) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${stroke && stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
  const el = (cx, cy, rx, ry, fill, stroke = S.ink, sw = w0) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${stroke && stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
  const ln = (x1, y1, x2, y2, stroke = S.ink, w = w0) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  const chip = (main, soft) => {
    const r = S.style === 'cat' ? 16 : 8;
    return (
      rr(2.5, 2.5, 59, 59, r, soft, main, S.sw) +
      (S.style === 'cat' ? `<path d="M9 15 Q11 9 17 8" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>` : '')
    );
  };
  return { p, rr, ci, el, ln, chip };
}

/* ---------------------------------------------------- 货物图标（5） */
function motifCorn(h, m, s, S) {
  return (
    h.p('M32 12 C41 22 41 44 32 53 C23 44 23 22 32 12 Z', m) +
    h.p('M32 18 V47 M25 24 H39 M24 32 H40 M25 40 H39', 'none', S.ink, 1.4) +
    h.p('M32 52 C19 50 13 41 13 32 C24 35 30 42 32 49 Z', S.leaf) +
    h.p('M32 52 C45 50 51 41 51 32 C40 35 34 42 32 49 Z', S.leaf)
  );
}
function motifIndigo(h, m, s, S) {
  return (
    h.ln(32, 46, 32, 24, S.ink, 2) +
    h.p('M32 30 C42 24 48 26 50 32 C42 36 34 34 32 30 Z', S.leaf) +
    h.p('M32 38 C22 34 16 36 14 42 C22 46 30 44 32 38 Z', S.leaf) +
    h.ci(26, 30, 6.5, m) + h.ci(38, 34, 6.5, m) + h.ci(31, 43, 6.5, m) +
    h.ci(24, 28, 1.8, '#FFFFFF', 'none') + h.ci(36, 32, 1.8, '#FFFFFF', 'none')
  );
}
function motifSugar(h, m, s, S) {
  return (
    h.rr(18, 28, 15, 15, S.brSm, '#FFFFFF', m, S.sw) +
    h.rr(31, 35, 15, 15, S.brSm, '#FFFFFF', m, S.sw) +
    h.p('M22 33 H29 M22 37 H27 M35 40 H42 M35 44 H40', 'none', m, 1.6) +
    h.p('M47 20 V26 M44 23 H50', 'none', S.gold, 2)
  );
}
function motifTobacco(h, m, s, S) {
  return (
    h.ci(32, 32, 16, m) +
    h.el(32, 32, 10, 13, s, m, 1.8) +
    h.p('M32 21 C40 25 40 39 32 43 C25 39 26 28 32 25 C37 24 37 33 32 36', 'none', m, 1.8)
  );
}
function motifCoffee(h, m, s, S) {
  return (
    h.p('M32 12 C43 19 43 45 32 52 C21 45 21 19 32 12 Z', m) +
    h.p('M32 15 C26 24 26 40 32 49', 'none', s, 2.2) +
    h.p('M26 17 C24 25 25 36 27 42', 'none', '#FFFFFF', 1.5)
  );
}
function iconGoods(S, gid) {
  const h = H(S);
  const c = S.goods[gid];
  const motifs = { good_corn: motifCorn, good_indigo: motifIndigo, good_sugar: motifSugar, good_tobacco: motifTobacco, good_coffee: motifCoffee };
  return svgDoc(64, 64, h.chip(c.main, c.soft) + motifs[gid](h, c.main, c.soft, S));
}

/* ---------------------------------------------------- 岛屿板块图标（6） */
function iconTile(S, tid) {
  const h = H(S);
  const c = S.tiles[tid];
  let m = '';
  if (tid === 'plant_corn') {
    m = motifCorn(h, c.main, c.soft, S);
  } else if (tid === 'plant_indigo') {
    m = (
      h.p('M32 52 V32', 'none', S.ink, 2) +
      h.p('M32 46 C20 44 14 34 14 24 C26 26 33 34 33 44 Z', S.leaf) +
      h.p('M32 46 C44 44 50 34 50 24 C38 26 31 34 31 44 Z', S.leaf) +
      h.ci(24, 30, 5.2, c.main) + h.ci(39, 33, 5.2, c.main) + h.ci(31, 41, 5.2, c.main)
    );
  } else if (tid === 'plant_sugar') {
    m = (
      h.rr(21, 16, 9, 38, 4, c.main) + h.rr(34, 20, 9, 34, 4, c.soft, c.main, S.sw) +
      h.ln(21, 28, 30, 28, S.ink, 1.6) + h.ln(21, 40, 30, 40, S.ink, 1.6) +
      h.ln(34, 32, 43, 32, c.main, 1.6) + h.p('M21 18 C12 14 10 8 16 8 C21 10 22 14 21 18 Z', S.leaf) +
      h.p('M43 22 C52 18 54 12 48 12 C43 14 42 18 43 22 Z', S.leaf)
    );
  } else if (tid === 'plant_tobacco') {
    m = (
      h.p('M32 52 V34', 'none', S.ink, 2.2) +
      h.p('M32 36 C22 38 12 32 12 20 C24 18 33 24 32 36 Z', c.main) +
      h.p('M32 36 C42 38 52 32 52 20 C40 18 31 24 32 36 Z', c.main) +
      h.ln(32, 36, 22, 24, c.soft, 1.8) + h.ln(32, 36, 42, 24, c.soft, 1.8)
    );
  } else if (tid === 'plant_coffee') {
    m = (
      h.ln(20, 50, 44, 20, S.ink, 3) +
      h.p('M30 32 C22 24 22 16 30 14 C36 20 36 28 30 32 Z', S.leaf) +
      h.p('M36 38 C44 32 50 34 52 42 C44 46 38 44 36 38 Z', S.leaf) +
      h.ci(24, 36, 7, c.main) + h.ci(42, 26, 7, c.main) +
      h.p('M22 32 C25 36 25 40 23 43 M40 22 C43 26 43 30 41 33', 'none', c.soft, 1.8)
    );
  } else {
    m = (
      h.p('M12 44 H52 V52 H12 Z', c.main) +
      h.rr(14, 32, 16, 12, 3, c.soft, c.main, S.sw) +
      h.rr(31, 28, 18, 16, 3, '#FFFFFF', c.main, S.sw) +
      h.p('M16 48 H48', 'none', S.ink, 1.4) +
      h.ln(26, 52, 52, 24, S.ink, 3) +
      h.p('M44 22 L56 34 L50 40 L38 28 Z', c.soft, c.main, 2)
    );
  }
  return svgDoc(64, 64, h.chip(c.main, c.soft) + m);
}

/* ---------------------------------------------------- 建筑图标（23） */
function tintOfBuilding(S, bid) {
  const def = BUILDING_DEFS[bid];
  if (def.cat === 'production') {
    const g = bid.includes('indigo') ? 'good_indigo' : bid.includes('sugar') ? 'good_sugar' : bid.includes('tobacco') ? 'good_tobacco' : 'good_coffee';
    return S.goods[g];
  }
  return def.cat === 'small_violet' ? S.violet : S.violetLarge;
}
function drawBuilding(S, bid, m, s) {
  const h = H(S);
  const P = (d, f) => h.p(d, f);
  const R = (x, y, w, hh, r, f, st = S.ink, sw = S.sw) => h.rr(x, y, w, hh, r, f, st, sw);
  const C = (cx, cy, r, f, st = S.ink, sw = S.sw) => h.ci(cx, cy, r, f, st, sw);
  const L = (x1, y1, x2, y2, st = S.ink, sw = S.sw) => h.ln(x1, y1, x2, y2, st, sw);
  const cream = S.paper;
  switch (bid) {
    case 'bld_small_indigo':
      return P('M12 31 L32 13 L52 31 Z', m) + R(17, 31, 30, 21, S.brSm, cream) + R(25, 37, 14, 11, 5, s, m, 2) + L(25, 42, 39, 42, m, 2);
    case 'bld_small_sugar':
      return P('M12 31 L32 13 L52 31 Z', m) + R(17, 31, 30, 21, S.brSm, cream) + R(21, 36, 11, 11, 3, '#FFFFFF', m, 2) + R(31, 40, 11, 11, 3, '#FFFFFF', m, 2);
    case 'bld_indigo':
      return L(17, 20, 17, 12, m, 3) + P('M9 32 L32 11 L55 32 Z', m) + R(15, 32, 34, 20, S.brSm, cream) + h.el(32, 43, 10, 7, s, m, 2) + L(27, 43, 37, 43, m, 2);
    case 'bld_sugar':
      return P('M9 32 L32 11 L55 32 Z', m) + R(15, 32, 34, 20, S.brSm, cream) + R(20, 39, 12, 11, 3, '#FFFFFF', m, 2) + R(32, 39, 12, 11, 3, '#FFFFFF', m, 2) + P('M45 20 C50 16 45 12 48 8', 'none', S.inkSoft, 2);
    case 'bld_tobacco':
      return P('M11 31 Q32 9 53 31 Z', m) + R(16, 31, 32, 21, S.brSm, cream) + P('M32 35 C41 37 42 45 32 49 C22 45 23 37 32 35 Z', s, m, 2) + L(32, 38, 32, 47, m, 1.8);
    case 'bld_coffee':
      return P('M12 30 L32 12 L52 30 Z', m) + R(17, 30, 30, 22, S.brSm, cream) + P('M32 34 C39 37 39 47 32 50 C25 47 25 37 32 34 Z', s, m, 2) + P('M32 36 C29 39 29 45 32 48', 'none', m, 1.8);
    case 'bld_small_market':
      return (
        R(10, 15, 44, 12, 6, m) +
        P('M10 27 H54 V29 Q50 34 45 29 Q41 34 36 29 Q32 34 27 29 Q23 34 18 29 Q14 34 10 29 Z', cream, m, 2) +
        L(21, 16, 21, 26, cream, 2) + L(32, 16, 32, 26, cream, 2) + L(43, 16, 43, 26, cream, 2) +
        R(15, 34, 34, 17, S.brSm, cream) + R(19, 40, 26, 5, 2, s, m, 1.6)
      );
    case 'bld_hacienda':
      return (
        R(9, 21, 46, 7, 3, m) + R(12, 28, 40, 24, S.brSm, cream) +
        P('M23 52 V40 Q32 29 41 40 V52 Z', s, m, 2) +
        R(44, 12, 10, 10, 2, s, m, 2) + L(49, 12, 49, 22, m, 1.6) + L(44, 17, 54, 17, m, 1.6)
      );
    case 'bld_construction_hut':
      return (
        P('M13 31 L32 14 L51 31 Z', m) + R(18, 31, 28, 21, S.brSm, cream) +
        L(38, 32, 26, 46, S.ink, 3) + P('M35 34 L42 27 L47 32 L40 39 Z', m)
      );
    case 'bld_small_warehouse':
      return (
        R(11, 19, 42, 8, 3, m) + R(14, 27, 36, 25, S.brSm, cream) +
        L(15, 30, 49, 49, m, 2) + L(49, 30, 15, 49, m, 2)
      );
    case 'bld_hospice':
      return (
        P('M10 25 L32 11 L54 25 Z', m) + R(13, 25, 38, 27, S.brSm, cream) +
        R(28, 31, 8, 18, 2, m) + R(23, 36, 18, 8, 2, m)
      );
    case 'bld_office':
      return (
        R(10, 18, 44, 7, 3, m) + R(13, 25, 38, 27, S.brSm, cream) +
        R(19, 31, 22, 15, 2, '#FFFFFF', m, 2) + L(23, 36, 37, 36, m, 1.6) + L(23, 41, 34, 41, m, 1.6) +
        P('M42 47 Q50 37 52 27 Q43 35 39 45 Z', m)
      );
    case 'bld_large_market':
      return (
        R(7, 13, 50, 13, 7, m) +
        P('M7 26 H57 V28 Q52 34 46 28 Q41 34 35 28 Q30 34 25 28 Q20 34 15 28 Q11 34 7 28 Z', cream, m, 2) +
        L(19, 14, 19, 25, cream, 2) + L(32, 14, 32, 25, cream, 2) + L(45, 14, 45, 25, cream, 2) +
        R(12, 34, 40, 18, S.brSm, cream) +
        R(17, 40, 8, 8, 2, s, m, 1.6) + R(28, 40, 8, 8, 2, s, m, 1.6) + R(39, 40, 8, 8, 2, s, m, 1.6)
      );
    case 'bld_large_warehouse':
      return (
        P('M9 24 L32 11 L55 24 Z', m) + R(13, 24, 38, 28, S.brSm, cream) +
        R(18, 29, 13, 11, 2, s, m, 1.8) + R(33, 29, 13, 11, 2, s, m, 1.8) + R(24, 42, 16, 8, 2, s, m, 1.8)
      );
    case 'bld_factory':
      return (
        C(50, 9, 3, s, S.inkSoft, 1.4) + C(55, 12, 2.2, s, S.inkSoft, 1.4) +
        R(43, 14, 9, 14, 2, m) +
        P('M11 28 V18 L21 26 V18 L31 26 V18 L41 26 V18 L51 26 V28 Z', m) +
        R(11, 27, 40, 25, S.brSm, cream) +
        C(28, 39, 8, s, m, 2) + C(28, 39, 3, m, m, 1.2) +
        L(28, 28, 28, 30, m, 2) + L(28, 48, 28, 50, m, 2) + L(17, 39, 19, 39, m, 2) + L(37, 39, 39, 39, m, 2) +
        R(39, 35, 8, 6, 1, s, m, 1.4)
      );
    case 'bld_university':
      return (
        P('M8 26 L32 10 L56 26 Z', m) + C(32, 20, 3.4, s, m, 1.4) +
        R(11, 26, 42, 5, 2, m) +
        R(15, 31, 5, 15, 1, cream) + R(25, 31, 5, 15, 1, cream) + R(35, 31, 5, 15, 1, cream) + R(45, 31, 5, 15, 1, cream) +
        R(10, 46, 44, 5, 2, m)
      );
    case 'bld_harbor':
      return (
        C(32, 15, 5, 'none', S.ink, 2.6) + L(32, 20, 32, 48, S.ink, 3) + L(20, 26, 44, 26, S.ink, 3) +
        P('M15 39 Q18 50 32 50 Q46 50 49 39', 'none', S.ink, 3) +
        P('M15 39 L11 44 L18 44 Z', m) + P('M49 39 L53 44 L46 44 Z', m)
      );
    case 'bld_wharf':
      return (
        R(8, 40, 48, 7, 3, m) + R(13, 29, 5, 15, 2, cream) + R(46, 29, 5, 15, 2, cream) +
        L(18, 31, 46, 29, S.inkSoft, 2) +
        P('M20 26 Q32 17 44 26 Z', s, m, 2) + L(32, 26, 32, 13, S.ink, 2) +
        P('M32 14 Q40 18 37 24 L32 24 Z', m)
      );
    case 'bld_guild_hall':
      return (
        P('M8 26 L32 10 L56 26 Z', m) + R(12, 26, 40, 26, S.brSm, cream) +
        L(19, 30, 19, 50, m, 1.8) + L(45, 30, 45, 50, m, 1.8) +
        R(27, 29, 10, 15, 2, s, m, 2) + C(32, 36, 3, m, m, 1.2)
      );
    case 'bld_residence':
      return (
        P('M8 27 L32 10 L56 27 Z', m) + R(42, 13, 6, 9, 1, m) +
        R(12, 27, 40, 25, S.brSm, cream) +
        R(17, 33, 7, 7, 1, s, m, 1.6) + R(28, 33, 7, 7, 1, s, m, 1.6) + R(39, 33, 7, 7, 1, s, m, 1.6) +
        R(28, 42, 8, 10, 2, m)
      );
    case 'bld_fortress':
      return (
        L(32, 10, 32, 22, S.ink, 2.2) + P('M32 10 L42 13 L32 16 Z', m) +
        R(10, 22, 12, 30, 2, cream) + R(42, 22, 12, 30, 2, cream) + R(20, 26, 24, 26, 2, cream) +
        R(10, 17, 4, 5, 1, m) + R(16, 17, 4, 5, 1, m) + R(42, 17, 4, 5, 1, m) + R(48, 17, 4, 5, 1, m) +
        R(20, 21, 4, 5, 1, m) + R(27, 21, 4, 5, 1, m) + R(34, 21, 4, 5, 1, m) + R(40, 21, 4, 5, 1, m) +
        R(7, 47, 50, 6, 2, m) + R(28, 38, 8, 10, 2, s, m, 1.6)
      );
    case 'bld_customs_house':
      return (
        R(9, 19, 46, 7, 3, m) + R(12, 26, 40, 26, S.brSm, cream) +
        L(32, 29, 32, 45, m, 2) + L(20, 32, 44, 32, m, 2) +
        C(20, 39, 5, s, m, 1.8) + C(44, 39, 5, s, m, 1.8) +
        L(20, 32, 20, 34, m, 1.4) + L(44, 32, 44, 34, m, 1.4)
      );
    case 'bld_city_hall':
      return (
        L(32, 12, 32, 7, S.ink, 2.2) + P('M32 7 L41 9 L32 11 Z', S.accent) +
        P('M20 29 Q20 13 32 13 Q44 13 44 29 Z', m) + R(10, 29, 44, 5, 2, m) +
        R(15, 34, 5, 13, 1, cream) + R(29, 34, 5, 13, 1, cream) + R(44, 34, 5, 13, 1, cream) +
        R(10, 47, 44, 5, 2, m)
      );
    default:
      return R(14, 20, 36, 30, S.brSm, cream);
  }
}
function iconBuilding(S, bid) {
  const t = tintOfBuilding(S, bid);
  const h = H(S);
  return svgDoc(64, 64, h.chip(t.main, t.soft) + drawBuilding(S, bid, t.main, t.soft));
}

/* ---------------------------------------------------- 角色图标（7，96×96） */
const ROLE_TINTS = {
  cat: {
    role_settler: { main: '#8FCB7C', soft: '#E8F5E1' },
    role_mayor: { main: '#FFD66B', soft: '#FFF3CF' },
    role_builder: { main: '#F4B49B', soft: '#FDE6DD' },
    role_craftsman: { main: '#FF9FB2', soft: '#FFE3E9' },
    role_trader: { main: '#9CC3DD', soft: '#E3F0F8' },
    role_captain: { main: '#8E9BFF', soft: '#E4E7FF' },
    role_prospector: { main: '#C98B5A', soft: '#F3E0CE' },
  },
  classic: {
    role_settler: { main: '#3f7d4f', soft: '#dfe9d8' },
    role_mayor: { main: '#c9983a', soft: '#f2e4c6' },
    role_builder: { main: '#b06a33', soft: '#ecdcc9' },
    role_craftsman: { main: '#a93c2c', soft: '#f0d6cf' },
    role_trader: { main: '#4a5f8a', soft: '#d6dcec' },
    role_captain: { main: '#3d7a66', soft: '#d3e5df' },
    role_prospector: { main: '#6a5140', soft: '#e3d9c9' },
  },
};
function iconRole(S, rid) {
  const t = ROLE_TINTS[S.voice][rid];
  const h = H(S);
  const m = t.main, s = t.soft, ink = S.ink, w = S.sw + 0.4;
  const badge = h.ci(48, 48, 43, s, m, 3) + h.ci(48, 48, 35, 'none', S.inkSoft, 1.4);
  let g = '';
  if (rid === 'role_settler') {
    g =
      h.p('M26 66 Q20 56 32 46 L46 58 Q42 72 26 66 Z', m, ink, w) +
      h.ln(42, 52, 64, 26, ink, 5) + h.rr(59, 20, 14, 9, 4, m, ink, w) +
      h.p('M30 52 L38 60', 'none', ink, 2);
  } else if (rid === 'role_mayor') {
    g =
      h.ci(48, 34, 11, m, ink, w) + h.p('M29 72 Q31 50 48 50 Q65 50 67 72 Z', m, ink, w) +
      h.ln(38, 62, 58, 62, s, 2.4) + h.ci(48, 62, 3.4, S.gold, ink, 1.4);
  } else if (rid === 'role_builder') {
    g =
      h.ln(34, 70, 58, 38, ink, 6) +
      h.p('M48 30 L62 20 L74 38 L60 48 Z', m, ink, w) +
      h.ln(42, 56, 48, 52, ink, 3);
  } else if (rid === 'role_craftsman') {
    for (let i = 0; i < 8; i++) g += `<rect x="43" y="13" width="10" height="17" rx="3" fill="${m}" stroke="${ink}" stroke-width="${w}" transform="rotate(${i * 45} 48 48)"/>`;
    g += h.ci(48, 48, 15, m, ink, w) + h.ci(48, 48, 6, s, ink, 2) + h.ci(48, 48, 2.2, ink, 'none');
  } else if (rid === 'role_trader') {
    g =
      h.ci(41, 42, 16, m, ink, w) + h.ci(41, 42, 10, 'none', s, 2) +
      h.ci(57, 56, 16, s, ink, w) + h.ci(57, 56, 10, 'none', m, 2) +
      h.p('M52 56 H62 M57 51 V61', 'none', ink, 2.2);
  } else if (rid === 'role_captain') {
    g =
      h.ci(48, 24, 8, 'none', ink, w) + h.ln(48, 32, 48, 70, ink, 5) +
      h.ln(31, 43, 65, 43, ink, 5) +
      h.p('M26 55 Q30 72 48 72 Q66 72 70 55', 'none', ink, 5) +
      h.p('M24 56 L33 54 L29 64 Z', m, ink, 1.6) + h.p('M72 56 L63 54 L67 64 Z', m, ink, 1.6);
  } else {
    g =
      h.ln(30, 70, 58, 34, ink, 5) +
      h.p('M40 26 Q62 20 76 38 Q62 32 50 38 Z', m, ink, w) +
      h.ci(34, 40, 9, S.gold, ink, w) + h.p('M34 35 V45 M30 39 L38 41', 'none', ink, 1.8);
  }
  return svgDoc(96, 96, badge + g);
}

/* ---------------------------------------------------- 船只（3，120×64） */
function iconShip(S, kind) {
  const h = H(S);
  const ink = S.ink, w = S.sw;
  const wave = h.p('M6 55 Q18 50 30 55 T54 55 T78 55 T102 55 T114 55', 'none', S.water, 2.4);
  if (kind === 'wharf') {
    return svgDoc(
      120, 64,
      wave +
      h.rr(12, 40, 82, 8, 3, S.wood, ink, w) +
      h.rr(20, 30, 6, 18, 2, S.paper, ink, w) + h.rr(58, 30, 6, 18, 2, S.paper, ink, w) +
      h.ln(26, 32, 58, 30, ink, 2) +
      h.p('M74 44 Q86 34 104 44 Z', S.accent, ink, w) + h.ln(89, 44, 89, 26, ink, 2.4) +
      h.p('M89 27 Q100 32 97 40 L89 40 Z', S.paper, ink, 1.8) +
      h.ci(100, 30, 3, S.gold, ink, 1.4),
    );
  }
  const sail = S.paper;
  const flag = kind === 'cargo' ? S.accent : S.player[0];
  const dots = kind === 'colonist'
    ? h.ci(38, 39, 4, S.gold, ink, 1.6) + h.ci(48, 39, 4, S.gold, ink, 1.6) + h.ci(58, 39, 4, S.gold, ink, 1.6)
    : h.rr(34, 34, 10, 8, 2, S.wood, ink, 1.6) + h.rr(46, 34, 10, 8, 2, S.wood, ink, 1.6) + h.rr(40, 26, 10, 8, 2, S.wood, ink, 1.6);
  return svgDoc(
    120, 64,
    wave +
    h.p('M20 43 Q26 57 60 57 Q94 57 102 43 Z', S.wood, ink, w) +
    h.ln(60, 42, 60, 10, ink, 3) +
    h.p('M62 13 L86 16 L62 30 Z', flag, ink, 2) +
    h.p('M59 18 L36 40 L59 42 Z', sail, ink, w) +
    h.p('M62 20 L82 40 L62 42 Z', sail, ink, w) +
    h.p('M22 47 H100', 'none', ink, 1.6) + dots,
  );
}

/* ---------------------------------------------------- 零散图标（8） */
function iconMisc(S, key) {
  const h = H(S);
  const ink = S.ink;
  if (key === 'coin') {
    return svgDoc(32, 32, h.ci(16, 16, 13, S.gold, ink, 2) + h.ci(16, 16, 8.5, 'none', S.paper, 1.6) + h.p('M16 10 L18 14 H22 L19 17 L20 21 L16 18.6 L12 21 L13 17 L10 14 H14 Z', S.paper, ink, 1));
  }
  if (key === 'vp') {
    return svgDoc(32, 32, h.ci(16, 16, 13, S.player[0], ink, 2) + h.p('M16 7.5 L18.8 13.2 L25 14.1 L20.5 18.5 L21.6 24.7 L16 21.8 L10.4 24.7 L11.5 18.5 L7 14.1 L13.2 13.2 Z', S.paper, ink, 1.3));
  }
  if (key === 'colonist') {
    return svgDoc(32, 32, h.ci(16, 10, 5.4, S.paper, ink, 1.9) + h.p('M7 27 Q8 16 16 16 Q24 16 25 27 Z', S.paper, ink, 1.9) + h.ci(16, 16, 3.2, S.accent, ink, 1.2));
  }
  if (key === 'governor') {
    return svgDoc(48, 48, h.ci(24, 24, 21, S.cream, ink, 2.2) + h.p('M11 32 L9 17 L18 24 L24 12 L30 24 L39 17 L37 32 Z', S.gold, ink, 2) + h.rr(11, 32, 26, 5, 2, S.accent, ink, 2) + h.ci(24, 24, 2.6, S.paper, ink, 1.2));
  }
  if (key === 'tradingHouse') {
    return svgDoc(48, 48, h.rr(7, 12, 34, 9, 4, S.accent, ink, 2) + h.p('M7 21 H41 V23 Q37 28 32 23 Q28 28 24 23 Q20 28 15 23 Q11 28 7 23 Z', S.paper, ink, 1.8) + h.rr(11, 27, 26, 14, 3, S.cream, ink, 2) + h.rr(14, 31, 20, 4, 1.5, S.gold, ink, 1.4));
  }
  if (key === 'windrose') {
    return svgDoc(48, 48, h.ln(24, 23, 24, 42, ink, 3) + h.rr(18, 36, 12, 6, 2, S.wood, ink, 2) + h.ci(24, 20, 4, S.gold, ink, 2) + h.p('M24 20 L24 5 M24 20 L36 29 M24 20 L12 29 M24 20 L39 14 M24 20 L9 14', 'none', ink, 2.2) + h.p('M24 4 L28 10 L20 10 Z', S.paper, ink, 1.4) + h.p('M40 14 L39 21 L35 15 Z', S.paper, ink, 1.4) + h.p('M8 14 L13 15 L9 21 Z', S.paper, ink, 1.4));
  }
  if (key === 'deckBack') {
    return svgDoc(48, 48, h.rr(10, 6, 28, 36, 5, S.cream, ink, 2.2) + h.rr(14, 10, 20, 28, 3, 'none', ink, 1.4) + h.ci(24, 24, 6, S.accent, ink, 1.6) + h.ci(24, 24, 2.2, S.paper, 'none'));
  }
  // emptySlot
  return svgDoc(48, 48, `<rect x="8" y="8" width="32" height="32" rx="${S.style === 'cat' ? 9 : 5}" fill="none" stroke="${S.inkSoft}" stroke-width="2" stroke-dasharray="4 4"/>` + h.ln(24, 18, 24, 30, S.inkSoft, 2) + h.ln(18, 24, 30, 24, S.inkSoft, 2));
}

/* ---------------------------------------------------- logo / 背景 / 专属封面 */
function logoSvg(S) {
  const h = H(S);
  const ring = S.style === 'cat' ? S.accent : S.ink;
  const inner =
    h.ci(48, 48, 43, S.paper, ring, 3) +
    h.ci(48, 48, 35, S.cream, ring, 1.8) +
    h.ci(64, 28, 9, S.gold, S.ink, 2) +
    h.p('M14 60 Q24 40 48 40 Q70 40 82 60 Z', S.leaf, S.ink, 2.2) +
    h.p('M8 62 Q24 54 40 62 T72 62 T88 62 V78 H8 Z', S.water, S.ink, 2) +
    S.style === 'cat'
      ? h.ci(36, 60, 4, S.paper, S.ink, 1.4) + h.ci(54, 58, 4, S.paper, S.ink, 1.4) + h.p('M32 58 L28 52 M40 57 L40 51 M52 56 L52 50 M60 57 L64 52', 'none', S.ink, 1.6)
      : h.ln(48, 40, 48, 22, S.ink, 2.4) + h.p('M48 22 L62 26 L48 31 Z', S.accent, S.ink, 1.8) + h.p('M22 66 H74', 'none', S.ink, 1.6);
  return svgDoc(96, 96, inner);
}
function tableBgSvg(S) {
  if (S.style === 'cat') {
    return svgDoc(
      750, 1626,
      `<defs>
  <pattern id="chk" width="48" height="48" patternUnits="userSpaceOnUse">
    <rect width="48" height="48" fill="${S.bg}"/>
    <rect width="24" height="24" fill="${S.bgAlt}" opacity=".55"/>
    <rect x="24" y="24" width="24" height="24" fill="${S.bgAlt}" opacity=".55"/>
  </pattern>
  <pattern id="dots" width="96" height="96" patternUnits="userSpaceOnUse">
    <circle cx="24" cy="24" r="4" fill="${S.bgLine}" opacity=".7"/>
    <circle cx="72" cy="72" r="4" fill="${S.bgLine}" opacity=".7"/>
  </pattern>
</defs>
<rect width="750" height="1626" fill="url(#chk)"/>
<rect width="750" height="1626" fill="url(#dots)"/>
<ellipse cx="375" cy="140" rx="330" ry="120" fill="#FFFFFF" opacity=".35"/>
<ellipse cx="375" cy="1500" rx="360" ry="140" fill="#FFD9E4" opacity=".28"/>`,
    );
  }
  return svgDoc(
    750, 1626,
    `<defs>
  <pattern id="fiber" width="60" height="60" patternUnits="userSpaceOnUse">
    <rect width="60" height="60" fill="${S.bg}"/>
    <path d="M0 15 H60 M0 45 H60" stroke="${S.bgAlt}" stroke-width="1" opacity=".55"/>
    <path d="M15 0 V60 M45 0 V60" stroke="${S.bgAlt}" stroke-width="1" opacity=".35"/>
    <circle cx="30" cy="30" r="1.6" fill="${S.bgLine}" opacity=".6"/>
  </pattern>
</defs>
<rect width="750" height="1626" fill="url(#fiber)"/>
<rect x="22" y="22" width="706" height="1582" rx="10" fill="none" stroke="${S.ink}" stroke-width="3" opacity=".28"/>
<rect x="32" y="32" width="686" height="1562" rx="7" fill="none" stroke="#b06a33" stroke-width="1.6" opacity=".55"/>
<path d="M22 78 H728 M22 1548 H728" stroke="#b06a33" stroke-width="2" opacity=".35"/>
<path d="M60 60 L92 60 L60 92 Z M690 60 L658 60 L690 92 Z M60 1566 L92 1566 L60 1534 Z M690 1566 L658 1566 L690 1534 Z" fill="#b06a33" opacity=".35"/>`,
  );
}
function classicCoverSvg(S) {
  const h = H(S);
  const title = '波多黎各';
  const sub = '经营庄园 · 装船贸易 · 比拼声望';
  return svgDoc(
    720, 960,
    `<rect width="720" height="960" fill="${S.cream}"/>
<rect x="26" y="26" width="668" height="908" rx="8" fill="${S.paper}" stroke="${S.ink}" stroke-width="8"/>
<rect x="44" y="44" width="632" height="872" rx="4" fill="none" stroke="#b06a33" stroke-width="2.4"/>
<path d="M44 100 H676 M44 860 H676" stroke="#b06a33" stroke-width="2" opacity=".6"/>
<text x="360" y="176" text-anchor="middle" font-family="KaiTi, STKaiti, SimSun, serif" font-size="76" font-weight="700" fill="#33261a" letter-spacing="8">${title}</text>
<text x="360" y="220" text-anchor="middle" font-family="KaiTi, STKaiti, SimSun, serif" font-size="24" fill="#6b5844" letter-spacing="3">${sub}</text>
<g transform="translate(168 268)">
${h.ci(192, 96, 88, S.tiles.plant_indigo.soft, S.ink, 4)}
${h.ci(192, 96, 68, 'none', '#b06a33', 2)}
${h.p('M192 28 L208 80 L192 96 L176 80 Z', '#a93c2c', S.ink, 3)}
${h.p('M192 164 L176 112 L192 96 L208 112 Z', S.cream, S.ink, 3)}
${h.p('M124 96 L176 80 L192 96 L176 112 Z', S.cream, S.ink, 3)}
${h.p('M260 96 L208 112 L192 96 L208 80 Z', S.gold, S.ink, 3)}
${h.ci(192, 96, 14, S.paper, S.ink, 2.6)}
<text x="192" y="102" text-anchor="middle" font-family="KaiTi, serif" font-size="16" fill="#33261a">N</text>
</g>
<g transform="translate(96 508)">
${h.ln(264, 176, 264, 66, S.ink, 5)}
${h.p('M268 70 L332 80 L268 118 Z', '#a93c2c', S.ink, 3.4)}
${h.p('M258 84 L148 168 L258 176 Z', S.paper, S.ink, 4)}
${h.p('M270 92 L362 168 L270 176 Z', S.paper, S.ink, 4)}
${h.p('M72 182 Q108 230 264 230 Q420 230 456 182 Z', '#7c5a44', S.ink, 4.4)}
${h.p('M40 232 Q88 218 136 232 T232 232 T328 232 T424 232 T520 232 T616 232', 'none', '#5b6e8c', 4)}
${h.p('M510 170 Q560 148 596 174 L580 196 H512 Z', '#a93c2c', S.ink, 3.4)}
${h.rr(528, 146, 14, 14, 3, S.gold, S.ink, 2.4)}
${h.rr(554, 150, 14, 14, 3, S.gold, S.ink, 2.4)}
</g>
<g transform="translate(84 742)">
${h.p('M12 30 L92 4 L172 30 Z', '#6a5140', S.ink, 3.4)}
${h.rr(28, 30, 128, 54, 4, S.cream, S.ink, 3.4)}
${h.rr(52, 48, 22, 22, 3, S.paper, S.ink, 2.4)}
${h.rr(108, 48, 22, 22, 3, S.paper, S.ink, 2.4)}
${h.p('M190 62 L262 40 L336 62 V92 H190 Z', '#8c7a5e', S.ink, 3.2)}
${h.rr(206, 68, 116, 6, 2, S.paper, S.ink, 2)}
${h.ci(386, 64, 26, S.gold, S.ink, 3.4)}
${h.ci(386, 64, 16, 'none', S.paper, 2.4)}
${h.p('M386 48 V80 M370 64 H402', 'none', S.paper, 3)}
${h.p('M452 92 Q500 22 548 92 Z', '#3d7a66', S.ink, 3.4)}
${h.ln(500, 26, 500, 6, S.ink, 3)}
${h.p('M500 6 L524 12 L500 20 Z', '#c9983a', S.ink, 2)}
</g>
<text x="360" y="908" text-anchor="middle" font-family="KaiTi, STKaiti, SimSun, serif" font-size="20" fill="#7a6b55">2～4 人 · 约 60～90 分钟 · 原创桌游规则实现</text>`,
  );
}

/* ---------------------------------------------------- 构建 */
const SHOTS = ['17-island-tab.png', '20-goods-tab.png'];
function writePreview(themeDir, idx, sepia) {
  const src = path.join(PROTO_SHOTS, SHOTS[idx]);
  const dst = path.join(themeDir, 'preview', `island-screen-${idx + 1}.png`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const code = `
import sys
from PIL import Image, ImageEnhance, ImageOps
src, dst, sep = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('RGB')
if sep == '1':
    g = ImageEnhance.Contrast(ImageOps.grayscale(im)).enhance(0.96)
    im = ImageOps.colorize(g, (58, 44, 31), (243, 230, 200)).convert('RGB')
im.save(dst, 'PNG', optimize=True)
`;
  const r = spawnSync(PY, ['-c', code, src, dst, sepia ? '1' : '0'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`预览图生成失败(${dst}): ${r.stderr || r.stdout}`);
}

function keySig(pack) {
  const v = pack.vocabulary;
  return JSON.stringify({
    terms: Object.keys(v.terms).sort(),
    goods: Object.keys(v.goods).sort(),
    islandTiles: Object.keys(v.islandTiles).sort(),
    buildings: Object.keys(v.buildings).sort(),
    roles: Object.keys(v.roles).sort(),
    ui: Object.keys(v.ui).sort(),
    log: Object.keys(pack.logTemplates).sort(),
    color: Object.keys(pack.tokens.color).sort(),
    goodsColor: Object.keys(pack.tokens.color.goods).sort(),
    tilesColor: Object.keys(pack.tokens.color.tiles).sort(),
    assets: Object.keys(pack.assets).sort(),
    goodsIcons: Object.keys(pack.assets.goodsIcons).sort(),
    tileIcons: Object.keys(pack.assets.tileIcons).sort(),
    buildingIcons: Object.keys(pack.assets.buildingIcons).sort(),
    roleIcons: Object.keys(pack.assets.roleIcons).sort(),
    ships: Object.keys(pack.assets.ships).sort(),
    misc: Object.keys(pack.assets.misc).sort(),
  });
}
const sigs = [];
const builtPacks = {};

function build(S) {
  const themeDir = path.join(THEMES, S.themeId);
  const dir = path.join(themeDir, 'assets', GAME_ID);
  const P = (rel) => `assets/${GAME_ID}/${rel}`;
  fs.rmSync(dir, { recursive: true, force: true });

  // ---- 54 个 SVG ----
  write(path.join(dir, 'logo.svg'), logoSvg(S));
  write(path.join(dir, 'bg/table.svg'), tableBgSvg(S));
  const goodsIcons = {};
  for (const gid of GOOD_IDS) { write(path.join(dir, `goods/${gid}.svg`), iconGoods(S, gid)); goodsIcons[gid] = P(`goods/${gid}.svg`); }
  const tileIcons = {};
  for (const tid of TILE_IDS) { write(path.join(dir, `tiles/${tid}.svg`), iconTile(S, tid)); tileIcons[tid] = P(`tiles/${tid}.svg`); }
  const buildingIcons = {};
  for (const bid of BUILDING_IDS) { write(path.join(dir, `buildings/${bid}.svg`), iconBuilding(S, bid)); buildingIcons[bid] = P(`buildings/${bid}.svg`); }
  const roleIcons = {};
  for (const rid of ROLE_IDS) { write(path.join(dir, `roles/${rid}.svg`), iconRole(S, rid)); roleIcons[rid] = P(`roles/${rid}.svg`); }
  const ships = {};
  for (const k of ['cargo', 'colonist', 'wharf']) { write(path.join(dir, `ships/${k}.svg`), iconShip(S, k)); ships[k] = P(`ships/${k}.svg`); }
  const miscKeys = ['coin', 'vp', 'colonist', 'governor', 'tradingHouse', 'windrose', 'deckBack', 'emptySlot'];
  const misc = {};
  for (const k of miscKeys) {
    const file = k.replace(/[A-Z]/g, (ch) => '-' + ch.toLowerCase());
    write(path.join(dir, `misc/${file}.svg`), iconMisc(S, k));
    misc[k] = P(`misc/${file}.svg`);
  }
  const svgCount = fs.readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.svg')).length;
  if (svgCount !== 54) throw new Error(`${S.themeId} 应生成 54 个 SVG，实际 ${svgCount}`);

  // ---- 预览图 + 专属封面 ----
  for (let i = 0; i < SHOTS.length; i++) writePreview(themeDir, i, S.style === 'classic');
  if (S.brand?.cover) {
    // .svg：用经典位图分件合成；.jpg/.png/.webp：预烘焙插画封面（prepare_classic_covers.mjs），只校验存在不重写
    if (/\.svg$/i.test(S.brand.cover)) write(path.join(themeDir, S.brand.cover), classicCoverSvg(S));
    if (!fs.existsSync(path.join(themeDir, S.brand.cover))) throw new Error(`${S.themeId} 缺少专属封面 ${S.brand.cover}`);
  }

  // ---- pack ----
  const pack = {
    ...(S.isDefault ? { isDefault: true } : {}),
    gameId: GAME_ID,
    ...(S.brand ? { brand: { tagline: S.brand.tagline, preview: { cover: S.brand.cover } } } : {}),
    vocabulary: {
      gameTitle: S.vocab.gameTitle,
      scoreUnit: S.vocab.scoreUnit,
      terms: S.vocab.terms,
      goods: S.vocab.goods,
      islandTiles: S.vocab.islandTiles,
      buildings: S.vocab.buildings,
      roles: S.vocab.roles,
      ui: S.vocab.ui,
    },
    logTemplates: S.log,
    tokens: { color: { goods: S.goods, tiles: S.tiles, player: S.player, playerSoft: S.playerSoft, ui: UI_PALETTE } },
    assets: {
      logo: P('logo.svg'),
      background: P('bg/table.svg'),
      goodsIcons,
      tileIcons,
      buildingIcons,
      roleIcons,
      ships,
      misc,
    },
  };
  builtPacks[S.themeId] = pack;

  // 自检：必需 key 全齐
  for (const k of Object.keys(S.vocab.terms)) if (!pack.vocabulary.terms[k]) throw new Error(`${S.themeId} 缺少 terms.${k}`);
  for (const k of Object.keys(S.vocab.ui)) if (!pack.vocabulary.ui[k]) throw new Error(`${S.themeId} 缺少 ui.${k}`);
  for (const k of Object.keys(CAT_LOG)) if (!pack.logTemplates[k]) throw new Error(`${S.themeId} 缺少 logTemplates.${k}`);
  for (const k of Object.keys(S.vocab.buildings)) if (!pack.vocabulary.buildings[k]?.desc) throw new Error(`${S.themeId} buildings.${k} 缺 desc`);
  for (const k of Object.keys(S.vocab.roles)) if (!pack.vocabulary.roles[k]?.desc) throw new Error(`${S.themeId} roles.${k} 缺 desc`);
  if (Object.keys(pack.tokens.color.ui).length !== 333) throw new Error(`${S.themeId} tokens.color.ui 必须 333 键`);

  write(path.join(themeDir, 'packs', `${GAME_ID}.json`), JSON.stringify(pack, null, 2) + '\n');

  // 登记预览图到 manifest
  const mfPath = path.join(themeDir, 'manifest.json');
  const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
  const shots = SHOTS.map((_, i) => `preview/island-screen-${i + 1}.png`);
  mf.preview.screenshots = [...mf.preview.screenshots.filter((s) => !s.startsWith('preview/island-screen-')), ...shots];
  write(mfPath, JSON.stringify(mf, null, 2) + '\n');

  const packSize = fs.statSync(path.join(themeDir, 'packs', `${GAME_ID}.json`)).size;
  console.log(
    `[gen-island-assets] ${S.themeId}/${GAME_ID}: ${svgCount} SVG, ${(sizeOf(dir) / 1024).toFixed(0)} KB, pack ${(packSize / 1024).toFixed(1)} KB, ${shots.length} 预览图${S.brand?.cover ? ` + 专属封面 ${S.brand.cover}` : ''}`,
  );
}
function sizeOf(d) {
  return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => {
    const p = path.join(d, e.name);
    return n + (e.isDirectory() ? sizeOf(p) : fs.statSync(p).size);
  }, 0);
}

for (const S of SPECS) {
  build(S);
  sigs.push(keySig(builtPacks[S.themeId]));
}
if (sigs[0] !== sigs[1]) throw new Error('两主题 pack 键集不一致（§7 要求全等）');
const catUi = Object.keys(CAT_VOCAB.ui).length;
if (Object.keys(CLASSIC_UI).length !== catUi) {
  const missing = Object.keys(CAT_VOCAB.ui).filter((k) => !(k in CLASSIC_UI));
  const extra = Object.keys(CLASSIC_UI).filter((k) => !(k in CAT_VOCAB.ui));
  throw new Error(`两主题 ui key 集不一致：missing=${JSON.stringify(missing)} extra=${JSON.stringify(extra)}`);
}
console.log('[gen-island-assets] 两主题 pack 键集全等：通过');
console.log('[gen-island-assets] 完成');
