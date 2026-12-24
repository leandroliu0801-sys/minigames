/**
 * grid_core 主题包生成脚本
 * 生成两套皮肤：
 *   themes/grid_core.classic_grid  《经典电网》（默认皮肤，手绘水彩桌游风）
 *   themes/grid_core.candy_works   《糖果工坊》（第二套皮肤，零代码换皮验证）
 *
 * 地图几何（城市坐标、连接费用牌落点、区域 Voronoi 色块、国境/湖泊/装饰）来自设计稿
 * docs/design/grid-classic/prototype/data.js —— 只写入主题布局字段（assets.cityNodes /
 * assets.regionShapes / assets.linkLabels 与 boardMap SVG），不回流产品规则数据。
 *
 * 用法：node tools/gen-grid-assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = path.join(ROOT, 'themes');
const PROTO_DATA_FILE = path.join(ROOT, 'docs/design/grid-classic/prototype/data.js');
const PRODUCT_DATA_FILE = path.join(ROOT, 'packages/games/grid-core/src/data.ts');

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

// ---------------------------------------------------------------------------
// 读取原型布局数据
// ---------------------------------------------------------------------------
const raw = fs.readFileSync(PROTO_DATA_FILE, 'utf8');
const body = raw.replace(/^[\s\S]*?const GRID_DATA\s*=\s*/, '').replace(/;\s*$/, '');
const G = Function(`"use strict"; return (${body});`)();

const CITY_IDS = Object.keys(G.cities);
const REGION_IDS = ['region_1', 'region_2', 'region_3', 'region_4', 'region_5', 'region_6'];
if (CITY_IDS.length !== 42) throw new Error('原型城市数不是 42');
if (G.links.length !== 87) throw new Error('原型连接数不是 87');
// 与产品数据做一次对齐校验（城市 / 连接 / 区域 ID 必须一致）
{
  const productSrc = fs.readFileSync(PRODUCT_DATA_FILE, 'utf8');
  for (const cid of CITY_IDS) if (!productSrc.includes(`'${cid}'`)) throw new Error(`产品数据缺少城市 ${cid}`);
  for (const rid of REGION_IDS) if (!productSrc.includes(`'${rid}'`)) throw new Error(`产品数据缺少区域 ${rid}`);
}

// ---------------------------------------------------------------------------
// 通用工具
// ---------------------------------------------------------------------------
const f1 = (n) => Number(Number(n).toFixed(1));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const svgDoc = (w, h, inner, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${extra}>${inner}</svg>`;
const polyD = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join(' ') + ' Z';

function smoothClosed(pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  let d = `M${f1(m0[0])} ${f1(m0[1])}`;
  for (let i = 0; i < n; i += 1) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    d += ` Q${f1(p[0])} ${f1(p[1])} ${f1(m[0])} ${f1(m[1])}`;
  }
  return d + ' Z';
}
const segD = (s) => `M${f1(s[0])} ${f1(s[1])} L${f1(s[2])} ${f1(s[3])}`;

// ---------------------------------------------------------------------------
// 皮肤规格：经典电网
// ---------------------------------------------------------------------------
const CLASSIC_UI = {
  'lobby.meta': '2-4 人 · 约 60 分钟 · 经典经营策略',
  'lobby.section': '今天想开哪一局？',
  'room.waiting': '等小伙伴入座，一起点亮电网～',
  'room.regionTitle': '在玩区域',
  'room.regionAuto': '随机',
  'room.regionManual': '自选',
  'room.regionAutoNote': '开局时随机抽取相连的区域',
  'room.regionHint': '点选 {need} 个相连的区域（已选 {have}）',
  'room.regionConnect': '所选区域需要彼此相连',
  'room.regionOk': '已选好：{list}',
  'room.regionInvalid': '请先选好区域再开局',
  'room.regionTitle': '在玩区域',
  'room.regionAuto': '随机',
  'room.regionManual': '自选',
  'room.regionAutoNote': '开局时随机抽取相连的区域',
  'room.regionHint': '点选 {need} 个相连的区域（已选 {have}）',
  'room.regionConnect': '所选区域需要彼此相连',
  'room.regionOk': '已选好：{list}',
  'room.regionInvalid': '请先选好区域再开局',
  'phase.auction': '竞拍电厂',
  'phase.auctionDiscard': '弃置电厂',
  'phase.buyFuel': '采购燃料',
  'phase.discardFuel': '退回燃料',
  'phase.build': '铺设城市',
  'phase.bureaucracy': '发电结算',
  'phase.gameOver': '对局结束',
  'step.1': '阶段一',
  'step.2': '阶段二',
  'step.3': '阶段三',
  'top.round': '第 {round} 回合',
  'top.players': '{n} 人局',
  'top.yourTurn': '轮到你',
  'top.waiting': '轮到 {player}',
  'top.autoSuffix': '（托管）',
  'top.settling': '结算中',
  'top.hint.nominate': '提名电厂或放弃',
  'top.hint.auction': '竞拍 {plant} · 最高 {bid}',
  'top.hint.discardPlant': '选择弃置的电厂',
  'top.hint.discardFuel': '退回燃料到供应堆',
  'top.hint.buyFuel': '从最便宜端买燃料',
  'top.hint.build': '点击城市铺设',
  'top.hint.power': '选择要运行的电厂',
  'top.hint.gameOver': '对局结束',
  'top.waitingAction': '等待 {player} · {phase}',
  'top.waitingBot': '等待 {player} 托管行动…',
  'timer.turn': '行动倒计时',
  'auto.banner': '托管中',
  'auto.return': '点我回来',
  'auto.on': '开启托管',
  'auto.off': '取消托管',
  'tab.plants': '电厂',
  'tab.fuel': '燃料',
  'tab.map': '地图',
  'tab.company': '公司',
  'plants.currentMarket': '当前市场',
  'plants.singleRow': '（阶段三 · 全部可拍）',
  'plants.singleRowSub': '单排 {n} 座',
  'plants.baseNote': '编号 = 底价',
  'plants.futureMarket': '未来市场',
  'plants.futureNote': '本回合不可拍',
  'plants.myPlants': '我的电厂',
  'plants.opponents': '对手',
  'plants.publicInfo': '信息全公开',
  'plants.noPlants': '还没有电厂',
  'plants.count': '{n}/{max}',
  'plants.oppSummary': '{plants} 厂 · 可供 {capacity} 城',
  'plants.step3Card': '阶段三标记',
  'plants.deckLeft': '牌堆余 {n}',
  'plants.bidBar': '竞拍 {plant}',
  'plants.bidHigh': '最高 {bid}（{player}）',
  'plants.storageCap': '储存上限 {n}',
  'plants.capacityUnit': '可供 {n} 城',
  'plants.basePrice': '底价 {n}',
  'plants.clickToNominate': '点击当前市场的电厂提名',
  'plants.wonNote': '本回合已买到电厂',
  'plant.namePattern': '{number} 号电厂',
  'kind.fuel_1': '煤炭电厂',
  'kind.fuel_2': '石油电厂',
  'kind.fuel_3': '垃圾电厂',
  'kind.fuel_4': '核电厂',
  'kind.hybrid': '混合电厂',
  'kind.eco': '环保电厂',
  'fuel.free': '免燃料',
  'auction.nominateTitle': '提名电厂',
  'auction.bidTitle': '出价',
  'auction.nominate': '提名并开价',
  'auction.bid': '加价',
  'auction.bidPass': '放弃出价',
  'auction.pass': '放弃提名',
  'auction.youWon': '成交！',
  'auction.noOneBought': '本轮无人买厂，淘汰最低电厂',
  'auction.nominateNote': '选一座当前市场的电厂并开价（≥ 底价、≤ 现金）。若你是最后一位有资格的玩家，可按开价直接成交。',
  'auction.bidNote': '放弃后本场拍卖不能再出价，但仍可参加后面的拍卖（除非已放弃本轮提名）。',
  'auction.firstRoundNoPass': '首回合必须买一座电厂，不能放弃提名',
  'auction.bidLabel': '开价',
  'auction.myBid': '我的出价',
  'auction.currentHigh': '当前最高 {bid} 电力币',
  'auction.leading': '领先：{player}',
  'auction.basePrice': '底价 {n}',
  'auction.cash': '现金 {n}',
  'auction.minBid': '≥ {n}',
  'auction.bidBtn': '出价 {n}',
  'auction.noAffordable': '现金不足，无法提名任何电厂',
  'auction.ringTitle': '竞拍顺序',
  'auction.leader': '领先',
  'auction.waitingOthers': '等待 {player} 出价…',
  'auction.lastNominator': '最后一位提名的玩家可按开价直接成交',
  'discard.plantTitle': '电厂已满，选择弃置一座',
  'discard.fuelTitle': '燃料超出储存上限，请退回供应堆',
  'discard.plantNote': '你已拥有上限 {max} 座电厂，新买的 {plant} 必须保留，请从原有电厂中弃置一座（被弃置的电厂移出游戏）。',
  'discard.newPlant': '新购 · 不可弃',
  'discard.oldPlant': '原有',
  'discard.plantConfirm': '确认弃置',
  'discard.fuelNote': '弃置电厂后，你的燃料超出了剩余电厂的储存上限。请退回多余燃料到供应堆（不是市场），剩余燃料满足上限后即可确认。',
  'discard.fuelConfirm': '确认退回（{n} 个）',
  'discard.fuelOk': '当前剩余燃料已满足储存上限',
  'discard.fuelNotOk': '当前剩余燃料仍超出上限，继续退回',
  'discard.fuelHold': '持有 {n}',
  'discard.plantBtn': '选择弃置的电厂',
  'discard.fuelBtn': '退回燃料',
  'build.title': '选择要铺设的城市',
  'build.startNetwork': '建立起点网络（10 电力币）',
  'build.linkCost': '连接费用',
  'build.houseCost': '建筑位费用',
  'build.total': '合计',
  'build.end': '结束铺设',
  'build.confirm': '确认建造',
  'build.cancel': '取消',
  'build.close': '关闭',
  'build.slotRow': '建筑位（第 {n} 座）',
  'build.pathLabel': '最短连接：{path}，费用 {cost}',
  'build.pathArrow': ' → ',
  'build.pathStep': '{a} ──({cost})── {b}',
  'build.cashAfter': '现金 {cash} → {after}',
  'build.cannot': '不能建造：{reasons}',
  'build.reason.notInPlay': '该区域不在本局游戏中',
  'build.reason.owned': '你已经在这里有房屋',
  'build.reason.full': '本阶段此城建筑位已满',
  'build.reason.unreachable': '无法连接到你的网络',
  'build.reason.poor': '现金不足',
  'build.readonlyOk': '若轮到你铺设，需 {total} 电力币',
  'build.readonlyNo': '当前不可建造：{reasons}',
  'build.hintBuild': '点击绿色虚线圈的城市建造',
  'build.hintWait': '等待 {player} 铺设…',
  'build.hintView': '点击城市查看详情',
  'build.slotNote': '{step}可建 {n} 座',
  'build.zoomReset': '复位',
  'build.zoomHint': '{zoom}% · 可拖动地图 · {hint}',
  'build.legendMine': '我的城市',
  'build.legendEmpty': '空城',
  'build.legendOpp': '对手城市',
  'build.legendBuildable': '可建造',
  'build.legendLink': '连接线',
  'build.legendCost': '管道费用',
  'build.regionInPlay': '在玩区域',
  'build.cityFull': '已满',
  'build.slotEmpty': '空位',
  'build.pathNone': '尚无城市，可建立起点网络',
  'build.cityDetailTitle': '{city} · {region}',
  'fuel.title': '采购燃料（本回合从你开始倒序）',
  'fuel.marketTitle': '资源市场',
  'fuel.marketNote': '从最便宜端购买 · 越买越贵',
  'fuel.trend': '价格走势',
  'fuel.buy': '购买',
  'fuel.end': '结束采购',
  'fuel.unitPrice': '单价 {n}',
  'fuel.outOfStock': '缺货',
  'fuel.stock': '存量 {n}',
  'fuel.supply': '供应堆 {n}',
  'fuel.buyTitle': '购买{fuel}',
  'fuel.count': '{n} 个',
  'fuel.cost': '= {n} 电力币',
  'fuel.confirm': '确认购买',
  'fuel.cancel': '取消',
  'fuel.maxHint': '买不下：现金或储存上限不足',
  'fuel.afterPrice': '买后单价 {n}',
  'fuel.myPool': '我的燃料池',
  'fuel.capCoalOil': '煤+油',
  'fuel.capGarbage': '垃圾',
  'fuel.capUranium': '铀',
  'fuel.capNote': '上限：煤+油 {coalOil} · 垃圾 {garbage} · 铀 {uranium}（每座电厂可存 2×燃料需求）',
  'fuel.opponents': '对手燃料',
  'fuel.noFuel': '无燃料',
  'fuel.buyNotEnough': '当前没有可购买的燃料',
  'power.title': '选择运行的电厂',
  'power.note': '勾选要运行的电厂（自动按现有燃料给出最优配比）。发电后燃料退回供应堆；收入按可供电城市数查表。',
  'power.auto': '自动最优方案',
  'power.preview': '可供 {powered} 城 · 收入 {income}',
  'power.confirm': '确认发电',
  'power.confirmBtn': '确认发电（供 {powered} 城，+{income}）',
  'power.skip': '不发电（拿 10 电力币）',
  'power.supply': '可供',
  'power.cities': '拥有城市',
  'power.actual': '实际供电',
  'power.income': '收入',
  'power.citiesUnit': '{n} 城',
  'power.noPlants': '没有电厂',
  'power.needFuel': '需要 {need}',
  'power.hold': '存 {list}',
  'power.none': '—',
  'power.selected': '已选 {n} 座',
  'power.row': '{need} → {capacity} 城',
  'power.insufficient': '燃料不足',
  'power.freeNote': '环保电厂无需燃料',
  'company.title': '我的公司',
  'company.cash': '现金',
  'company.cities': '城市',
  'company.plants': '电厂',
  'company.powerable': '可供电',
  'company.powerableUnit': '{n} 城',
  'company.myPlants': '我的电厂与燃料',
  'company.myCities': '我的城市（{n}）',
  'company.noCities': '还没有城市，去地图页签开网',
  'company.opponents': '对手',
  'company.plantRow': '{plant}（{kind}→{capacity}）',
  'company.cityRow': '城市：{cities}',
  'company.fuelRow': '燃料：{fuel}',
  'company.none': '无',
  'company.expand': '展开',
  'company.collapse': '收起',
  'company.incomePreview': '若发电 {n} 城 → 收入 {income}',
  'company.storageNote': '储存上限 {coalOil} 煤油 / {garbage} 垃圾 / {uranium} 铀',
  'step2Banner': '阶段二开始：可建第二座房屋（15 电力币）',
  'step3Banner': '阶段三开始：市场仅剩 6 座电厂（20 电力币）',
  'final.triggered': '终局触发！按可供电城市数结算',
  'final.powered': '可供电城市',
  'final.cities': '拥有城市',
  'final.money': '剩余现金',
  'banner.noPurchase': '本轮无人买厂，最低价电厂被淘汰',
  'log.title': '对局记录',
  'log.empty': '暂无记录',
  'log.rulesTitle': '规则速览 & 对局记录',
  'rules.phasesTitle': '每回合 5 个阶段',
  'rules.phases':
    '1. 确定顺序：城市多者先；并列比最高编号电厂（首回合随机）。\n2. 竞拍电厂：提名并开价 ≥ 编号；按顺序加价；每人每回合最多买 1 座（首回合必须买）。\n3. 采购燃料（逆序）：从最便宜端买，越买越贵；受「2×燃料需求」储存上限约束。\n4. 铺设城市（逆序）：建筑位 10/15/20 + 到己方城市的最短连接费用；可穿城不可穿越未入选区域。\n5. 发电结算：选运行的电厂 → 按供电城市数查表拿钱；随后补充燃料、更新电厂市场。',
  'rules.stepsTitle': '三个阶段（Step）',
  'rules.steps':
    '阶段一：每城 1 座房屋（10）。阶段二：有人达到 {step2} 城后开启，每城 2 座（第 2 座 15）。阶段三：抽到阶段三标记卡后开启，市场只剩 6 座全部可拍，每城 3 座（第 3 座 20）。',
  'rules.payTitle': '收入表（供电城市 → 电力币）',
  'rules.endTitle': '淘汰与终局',
  'rules.end':
    '当前市场出现编号 ≤ 场上最高城市数的电厂时立即淘汰补牌。有人达到终局城市数（2 人 21 / 3 人 17 / 4 人 17）后，阶段四结束即终局；按可供电城市数 → 现金 → 城市数排名。',
  'rules.logTitle': '对局记录',
  'rules.btn': '规则',
  'rules.close': '知道啦',
  'game.rules.title': '玩法速览 · {title}',
  'game.rules.body':
    '1. 每回合按顺序经历 5 个阶段：竞拍电厂、采购燃料、铺设城市、发电结算。\n2. 竞拍电厂：提名并开价 ≥ 编号，其他玩家轮流加价；每人每回合最多买 1 座，首回合必须买。\n3. 采购燃料（逆序）：从最便宜端买，越买越贵；燃料存量受电厂「2×燃料需求」储存上限约束。\n4. 铺设城市（逆序）：建筑位 10/15/20 电力币 + 到己方城市的最短连接费用；可穿城但不可穿越未入选区域。\n5. 发电结算：选择运行的电厂，按可供电城市数查表拿收入；随后补充燃料并更新电厂市场。',
  'result.title': '对局结束',
  'result.sub': '按「可供电城市数」结算 · 第 {round} 回合',
  'result.note': '终局不消耗燃料、不发收入；可供电城市数由当前电厂与燃料池计算。',
  'result.again': '再来一局',
  'result.back': '返回大厅',
  'result.you': '你',
  'result.rankDetail': '城市 {cities} · 现金 {money} · 电厂 {plants}',
  'result.score': '{n} 城',
  'game.exit.title': '要离开对局吗？',
  'game.exit.body': '离开后本局仍会继续，由系统帮你托管',
  'game.exit.stay': '继续玩',
  'game.exit.auto': '托管并离开',
  'game.exit.leave': '离开',
  'you': '你',
  'list.sep': '、',
  'fuel.listItem': '{fuel}×{n}',
  'fuel.restockItem': '{fuel}+{n}',
  'city.fallbackPattern': '城市 {n}',
  'reason.no_purchase': '无人买厂',
  'reason.step2': '阶段二',
  'reason.obsolete': '淘汰',
  'reason.step3': '阶段三',
  'reason.end_of_step3_round': '阶段三回合末',
  'toast.notYourTurn': '还没轮到你哦',
  'toast.notNow': '先把眼前这一步完成吧',
  'toast.selectFirst': '先选一座电厂吧',
  'err.NOT_YOUR_TURN': '还没轮到你',
  'err.VERSION_CONFLICT': '状态已更新，请重试',
  'err.DUPLICATE_ACTION': '操作重复，请稍候',
  'err.GAME_ALREADY_ENDED': '对局已结束',
  'err.INVALID_ACTION': '操作无效',
  'err.NETWORK': '网络异常，请检查连接',
  'err.DEFAULT': '操作未成功，请重试',
};

const CLASSIC_LOG = {
  ROUND_START: '第 {round} 回合 · {stepLabel} 开始',
  AUCTION_PASS: '{player} 放弃本轮提名',
  AUCTION_START: '{player} 提名 {plant}（底价 {number}），开价 {bid}',
  BID: '{player} 出价 {amount}',
  BID_PASS: '{player} 退出本次竞拍',
  PLANT_WON: '{player} 以 {price} 电力币拍得 {plant}',
  PLANT_DISCARDED: '{player} 弃置了 {plant}',
  FUEL_DISCARDED: '{player} 退回 {fuelList} 到供应堆',
  PLANT_REMOVED: '{plant} 被移出游戏（{reasonLabel}）',
  PLANT_ADDED: '{plant} 进入市场',
  STEP3_CARD_DRAWN: '抽到阶段三标记卡！',
  STEP_CHANGED: '进入 {stepLabel}',
  FUEL_BOUGHT: '{player} 买入 {count} 个{fuel}，花费 {cost}',
  CITY_BUILT: '{player} 铺设了 {city}（建筑 {houseCost} + 连接 {linkCost} = {totalCost}）',
  PLANTS_POWERED: '{player} 发电 {powered} 城，收入 {income}',
  MARKET_RESTOCKED: '资源市场补充：{fuelList}',
  GAME_OVER: '对局结束！',
};

const CLASSIC = {
  themeId: 'classic_grid',
  skinId: 'grid_core.classic_grid',
  gameId: 'grid_core',
  version: '1.0.0',
  name: '经典电网',
  tagline: '竞拍电厂、囤积燃料、点亮整张版图',
  styleTag: 'retro-fantasy',
  rarity: 'standard',
  price: { type: 'free' },
  preview: { cover: 'preview/cover.svg', screenshots: ['preview/screen-1.svg', 'preview/screen-2.svg'] },
  vocabulary: {
    gameTitle: '电力公司',
    scoreUnit: '城',
    terms: {
      plant: '电厂',
      fuel: '燃料',
      city: '城市',
      region: '区域',
      power: '发电',
      auction: '竞拍',
      bid: '出价',
      pass: '放弃',
      build: '铺设',
      step: '阶段',
      round: '回合',
      market: '市场',
      currentMarket: '当前市场',
      futureMarket: '未来市场',
      deck: '牌堆',
      income: '收入',
      capacity: '可供城市',
      storage: '储存上限',
      house: '房屋',
      connection: '连接',
      obsolete: '淘汰',
      discard: '弃置',
      eco: '环保',
      hybrid: '混合',
      money: '电力币',
    },
    fuels: {
      fuel_1: { label: '煤炭', short: '煤', emoji: '🪨' },
      fuel_2: { label: '石油', short: '油', emoji: '🛢️' },
      fuel_3: { label: '垃圾', short: '垃圾', emoji: '♻️' },
      fuel_4: { label: '铀', short: '铀', emoji: '☢️' },
    },
    regions: {
      region_1: '西北区',
      region_2: '西南区',
      region_3: '北部区',
      region_4: '南部区',
      region_5: '东北区',
      region_6: '东南区',
    },
    cities: {
      city_01: '西雅图', city_02: '波特兰', city_03: '博伊西', city_04: '比灵斯', city_05: '夏延',
      city_06: '奥马哈', city_07: '丹佛', city_08: '旧金山', city_09: '洛杉矶', city_10: '圣迭戈',
      city_11: '拉斯维加斯', city_12: '凤凰城', city_13: '圣菲', city_14: '盐湖城', city_15: '法戈',
      city_16: '德卢斯', city_17: '明尼阿波利斯', city_18: '芝加哥', city_19: '圣路易斯', city_20: '辛辛那提',
      city_21: '诺克斯维尔', city_22: '堪萨斯城', city_23: '俄克拉荷马城', city_24: '达拉斯', city_25: '休斯敦',
      city_26: '孟菲斯', city_27: '新奥尔良', city_28: '伯明翰', city_29: '底特律', city_30: '布法罗',
      city_31: '匹兹堡', city_32: '波士顿', city_33: '纽约', city_34: '费城', city_35: '华盛顿',
      city_36: '亚特兰大', city_37: '诺福克', city_38: '罗利', city_39: '萨凡纳', city_40: '杰克逊维尔',
      city_41: '坦帕', city_42: '迈阿密',
    },
    ui: CLASSIC_UI,
  },
  logTemplates: CLASSIC_LOG,
  tokens: {
    color: {
      bg: '#f1e3c4',
      bgGradient: 'linear-gradient(172deg, #f6ead0 0%, #f0e1c0 48%, #e7d4ad 100%)',
      frame: '#1d383a',
      surface: '#fbf3df',
      surfaceAlt: '#ecdcb9',
      text: '#33261a',
      textMuted: '#8f7a5e',
      primary: '#a93c2c',
      onPrimary: '#fff2d8',
      accent: '#b06a33',
      accentAlt: '#3d7a66',
      success: '#3f7d4f',
      warning: '#c9983a',
      danger: '#b0402f',
      fuel: {
        fuel_1: { main: '#6a5140', soft: '#e7dbc8' },
        fuel_2: { main: '#3b4852', soft: '#d6dde1' },
        fuel_3: { main: '#c49a2c', soft: '#f3e8c3' },
        fuel_4: { main: '#b0402f', soft: '#f0d5cc' },
      },
      region: {
        region_1: '#8a68a6',
        region_2: '#3f7a62',
        region_3: '#c79a3a',
        region_4: '#b4553f',
        region_5: '#7b5638',
        region_6: '#7d9450',
      },
      regionSoft: {
        region_1: '#e3d6e6',
        region_2: '#d2e2d8',
        region_3: '#f0e2bb',
        region_4: '#eed4c6',
        region_5: '#e4d5c2',
        region_6: '#e3e8cb',
      },
      player: ['#b8483a', '#3c6da4', '#4d8a4f', '#d2a32e'],
      playerSoft: ['#f2d7cf', '#d7e1ee', '#d9e7d0', '#f4e8c2'],
    },
    font: {
      display: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif SC", serif',
      body: '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif',
    },
    radius: { sm: '8px', md: '11px', lg: '15px', pill: '999px' },
    shadow: {
      card: 'inset 0 0 0 2px #fbf3df, inset 0 0 0 3px rgba(176,106,51,.32), 0 2px 0 rgba(60,40,20,.2)',
      float: '0 10px 24px rgba(0,0,0,.45)',
      pop: '0 4px 0 #5c1e15',
    },
    border: {
      card: '2px solid #7a4d28',
      cardAffordable: '2px solid #3f7d4f',
      cardGold: '2px solid #c9983a',
    },
    motion: { fast: '120ms ease-out', normal: '220ms cubic-bezier(.34,1.56,.64,1)' },
  },
  art: {
    ink: '#33261a',
    cream: '#fbf3df',
    copper: '#b06a33',
    brass: '#c9983a',
    seal: '#a93c2c',
    sealLight: '#c45a43',
    teal: '#1d383a',
    tealLight: '#2f5a5c',
    parchment: '#f1e3c4',
    parchmentDark: '#e2d2ae',
    success: '#3f7d4f',
    eco: '#7fb069',
    rust: '#c0683a',
    rustDark: '#8f4a26',
    wood: '#7c5a44',
    steel: '#4a5763',
    steelLight: '#65727e',
    gold: '#e3b23c',
    smoke: '#a89880',
    window: '#f6d9a0',
    board: {
      sea0: '#e6e5d2',
      sea1: '#d7d9c4',
      sea2: '#c4ccb8',
      seaStainA: '#c4d2c0',
      seaStainB: '#bccbbd',
      seaStainC: '#e8d8b4',
      seaStainD: '#d8c8ac',
      land0: '#f9f0da',
      land1: '#f3e7c9',
      land2: '#ecdbb6',
      coast1: '#9fb6a6',
      coast2: '#bccdbd',
      neighbor: '#e9e0c8',
      neighborStroke: '#a4977c',
      outline: '#33261a',
      lake: '#cfdcd2',
      ink: '#33261a',
      inkSoft: '#463121',
      labelFill: '#fff7e4',
      labelStroke: '#35261a',
      tree1: '#6f8a52',
      tree2: '#7d995c',
      treeStroke: '#3f5230',
      treeTrunk: '#5a4630',
      frame: '#7c441e',
      frameDot: '#c9983a',
      compassFill: 'rgba(251,243,223,.62)',
    },
  },
};

// ---------------------------------------------------------------------------
// 皮肤规格：糖果工坊（第二套皮肤，零代码换皮）
// ---------------------------------------------------------------------------
const CANDY_UI = {
  'lobby.meta': '2-4 人 · 约 60 分钟 · 甜蜜经营策略',
  'lobby.section': '今天想开哪一局？',
  'room.waiting': '等小伙伴入座，一起点亮糖果镇～',
  'room.regionTitle': '营业片区',
  'room.regionAuto': '随机',
  'room.regionManual': '自选',
  'room.regionAutoNote': '开局时随机抽取相连的片区',
  'room.regionHint': '点选 {need} 个相连的片区（已选 {have}）',
  'room.regionConnect': '所选片区需要彼此相连',
  'room.regionOk': '已选好：{list}',
  'room.regionInvalid': '请先选好片区再开局',
  'room.regionTitle': '营业片区',
  'room.regionAuto': '随机',
  'room.regionManual': '自选',
  'room.regionAutoNote': '开局时随机抽取相连的片区',
  'room.regionHint': '点选 {need} 个相连的片区（已选 {have}）',
  'room.regionConnect': '所选片区需要彼此相连',
  'room.regionOk': '已选好：{list}',
  'room.regionInvalid': '请先选好片区再开局',
  'phase.auction': '竞拍烤炉',
  'phase.auctionDiscard': '弃置烤炉',
  'phase.buyFuel': '采购糖料',
  'phase.discardFuel': '退回糖料',
  'phase.build': '开设分店',
  'phase.bureaucracy': '供电结算',
  'phase.gameOver': '对局结束',
  'step.1': '阶段一',
  'step.2': '阶段二',
  'step.3': '阶段三',
  'top.round': '第 {round} 回合',
  'top.players': '{n} 人局',
  'top.yourTurn': '轮到你',
  'top.waiting': '轮到 {player}',
  'top.autoSuffix': '（托管）',
  'top.settling': '结算中',
  'top.hint.nominate': '提名烤炉或放弃',
  'top.hint.auction': '竞拍 {plant} · 最高 {bid}',
  'top.hint.discardPlant': '选择弃置的烤炉',
  'top.hint.discardFuel': '退回糖料到供应堆',
  'top.hint.buyFuel': '从最便宜端买糖料',
  'top.hint.build': '点击甜品镇开分店',
  'top.hint.power': '选择要运行的烤炉',
  'top.hint.gameOver': '对局结束',
  'top.waitingAction': '等待 {player} · {phase}',
  'top.waitingBot': '等待 {player} 托管行动…',
  'timer.turn': '行动倒计时',
  'auto.banner': '托管中',
  'auto.return': '点我回来',
  'auto.on': '开启托管',
  'auto.off': '取消托管',
  'tab.plants': '烤炉',
  'tab.fuel': '糖料',
  'tab.map': '地图',
  'tab.company': '工坊',
  'plants.currentMarket': '当前市场',
  'plants.singleRow': '（阶段三 · 全部可拍）',
  'plants.singleRowSub': '单排 {n} 座',
  'plants.baseNote': '编号 = 底价',
  'plants.futureMarket': '未来市场',
  'plants.futureNote': '本回合不可拍',
  'plants.myPlants': '我的烤炉',
  'plants.opponents': '对手',
  'plants.publicInfo': '信息全公开',
  'plants.noPlants': '还没有烤炉',
  'plants.count': '{n}/{max}',
  'plants.oppSummary': '{plants} 台 · 可供 {capacity} 镇',
  'plants.step3Card': '阶段三标记',
  'plants.deckLeft': '牌堆余 {n}',
  'plants.bidBar': '竞拍 {plant}',
  'plants.bidHigh': '最高 {bid}（{player}）',
  'plants.storageCap': '糖料上限 {n}',
  'plants.capacityUnit': '可供 {n} 镇',
  'plants.basePrice': '底价 {n}',
  'plants.clickToNominate': '点击当前市场的烤炉提名',
  'plants.wonNote': '本回合已买到烤炉',
  'plant.namePattern': '{number} 号烤炉',
  'kind.fuel_1': '糖块烤炉',
  'kind.fuel_2': '糖浆汽水机',
  'kind.fuel_3': '糖纸焚化炉',
  'kind.fuel_4': '跳跳糖反应堆',
  'kind.hybrid': '双拼烤炉',
  'kind.eco': '阳光风车',
  'fuel.free': '免糖料',
  'auction.nominateTitle': '提名烤炉',
  'auction.bidTitle': '出价',
  'auction.nominate': '提名并开价',
  'auction.bid': '加价',
  'auction.bidPass': '放弃出价',
  'auction.pass': '放弃提名',
  'auction.youWon': '成交！',
  'auction.noOneBought': '本轮无人买烤炉，淘汰最低价烤炉',
  'auction.nominateNote': '选一台当前市场的烤炉并开价（≥ 底价、≤ 现金）。若你是最后一位有资格的玩家，可按开价直接成交。',
  'auction.bidNote': '放弃后本场竞拍不能再出价，但仍可参加后面的竞拍（除非已放弃本轮提名）。',
  'auction.firstRoundNoPass': '首回合必须买一台烤炉，不能放弃提名',
  'auction.bidLabel': '开价',
  'auction.myBid': '我的出价',
  'auction.currentHigh': '当前最高 {bid} 糖果币',
  'auction.leading': '领先：{player}',
  'auction.basePrice': '底价 {n}',
  'auction.cash': '现金 {n}',
  'auction.minBid': '≥ {n}',
  'auction.bidBtn': '出价 {n}',
  'auction.noAffordable': '现金不足，无法提名任何烤炉',
  'auction.ringTitle': '竞拍顺序',
  'auction.leader': '领先',
  'auction.waitingOthers': '等待 {player} 出价…',
  'auction.lastNominator': '最后一位提名的玩家可按开价直接成交',
  'discard.plantTitle': '烤炉已满，选择弃置一台',
  'discard.fuelTitle': '糖料超出储存上限，请退回供应堆',
  'discard.plantNote': '你已拥有上限 {max} 台烤炉，新买的 {plant} 必须保留，请从原有烤炉中弃置一台（被弃置的烤炉移出游戏）。',
  'discard.newPlant': '新购 · 不可弃',
  'discard.oldPlant': '原有',
  'discard.plantConfirm': '确认弃置',
  'discard.fuelNote': '弃置烤炉后，你的糖料超出了剩余烤炉的储存上限。请退回多余糖料到供应堆（不是市场），剩余糖料满足上限后即可确认。',
  'discard.fuelConfirm': '确认退回（{n} 份）',
  'discard.fuelOk': '当前剩余糖料已满足储存上限',
  'discard.fuelNotOk': '当前剩余糖料仍超出上限，继续退回',
  'discard.fuelHold': '持有 {n}',
  'discard.plantBtn': '选择弃置的烤炉',
  'discard.fuelBtn': '退回糖料',
  'build.title': '选择要开分店的甜品镇',
  'build.startNetwork': '建立起点网络（10 糖果币）',
  'build.linkCost': '糖管费用',
  'build.houseCost': '店铺位费用',
  'build.total': '合计',
  'build.end': '结束开店',
  'build.confirm': '确认开店',
  'build.cancel': '取消',
  'build.close': '关闭',
  'build.slotRow': '店铺位（第 {n} 间）',
  'build.pathLabel': '最短糖管：{path}，费用 {cost}',
  'build.pathArrow': ' → ',
  'build.pathStep': '{a} ──({cost})── {b}',
  'build.cashAfter': '现金 {cash} → {after}',
  'build.cannot': '不能开店：{reasons}',
  'build.reason.notInPlay': '该口味区不在本局游戏中',
  'build.reason.owned': '你已经在这里开了分店',
  'build.reason.full': '本阶段此镇店铺位已满',
  'build.reason.unreachable': '无法用糖管连到你的网络',
  'build.reason.poor': '现金不足',
  'build.readonlyOk': '若轮到你开店，需 {total} 糖果币',
  'build.readonlyNo': '当前不可开店：{reasons}',
  'build.hintBuild': '点击绿色虚线圈的甜品镇开店',
  'build.hintWait': '等待 {player} 开店…',
  'build.hintView': '点击甜品镇查看详情',
  'build.slotNote': '{step}可开 {n} 间',
  'build.zoomReset': '复位',
  'build.zoomHint': '{zoom}% · 可拖动地图 · {hint}',
  'build.legendMine': '我的分店',
  'build.legendEmpty': '空镇',
  'build.legendOpp': '对手分店',
  'build.legendBuildable': '可开店',
  'build.legendLink': '糖管',
  'build.legendCost': '糖管费用',
  'build.regionInPlay': '在玩口味区',
  'build.cityFull': '已满',
  'build.slotEmpty': '空位',
  'build.pathNone': '尚无分店，可建立起点网络',
  'build.cityDetailTitle': '{city} · {region}',
  'fuel.title': '采购糖料（本回合从你开始倒序）',
  'fuel.marketTitle': '糖料市场',
  'fuel.marketNote': '从最便宜端购买 · 越买越贵',
  'fuel.trend': '价格走势',
  'fuel.buy': '购买',
  'fuel.end': '结束采购',
  'fuel.unitPrice': '单价 {n}',
  'fuel.outOfStock': '缺货',
  'fuel.stock': '存量 {n}',
  'fuel.supply': '供应堆 {n}',
  'fuel.buyTitle': '购买{fuel}',
  'fuel.count': '{n} 份',
  'fuel.cost': '= {n} 糖果币',
  'fuel.confirm': '确认购买',
  'fuel.cancel': '取消',
  'fuel.maxHint': '买不下：现金或储存上限不足',
  'fuel.afterPrice': '买后单价 {n}',
  'fuel.myPool': '我的糖料池',
  'fuel.capCoalOil': '糖块+糖浆',
  'fuel.capGarbage': '糖纸',
  'fuel.capUranium': '跳跳糖',
  'fuel.capNote': '上限：糖块+糖浆 {coalOil} · 糖纸 {garbage} · 跳跳糖 {uranium}（每台烤炉可存 2×糖料需求）',
  'fuel.opponents': '对手糖料',
  'fuel.noFuel': '无糖料',
  'fuel.buyNotEnough': '当前没有可购买的糖料',
  'power.title': '选择运行的烤炉',
  'power.note': '勾选要运行的烤炉（自动按现有糖料给出最优配比）。供电后糖料退回供应堆；收入按可供电小镇数查表。',
  'power.auto': '自动最优方案',
  'power.preview': '可供 {powered} 镇 · 收入 {income}',
  'power.confirm': '确认供电',
  'power.confirmBtn': '确认供电（供 {powered} 镇，+{income}）',
  'power.skip': '不供电（拿 10 糖果币）',
  'power.supply': '可供',
  'power.cities': '拥有小镇',
  'power.actual': '实际供电',
  'power.income': '收入',
  'power.citiesUnit': '{n} 镇',
  'power.noPlants': '没有烤炉',
  'power.needFuel': '需要 {need}',
  'power.hold': '存 {list}',
  'power.none': '—',
  'power.selected': '已选 {n} 台',
  'power.row': '{need} → {capacity} 镇',
  'power.insufficient': '糖料不足',
  'power.freeNote': '阳光风车无需糖料',
  'company.title': '我的工坊',
  'company.cash': '现金',
  'company.cities': '小镇',
  'company.plants': '烤炉',
  'company.powerable': '可供电',
  'company.powerableUnit': '{n} 镇',
  'company.myPlants': '我的烤炉与糖料',
  'company.myCities': '我的小镇（{n}）',
  'company.noCities': '还没有小镇，去地图页签开分店',
  'company.opponents': '对手',
  'company.plantRow': '{plant}（{kind}→{capacity}）',
  'company.cityRow': '小镇：{cities}',
  'company.fuelRow': '糖料：{fuel}',
  'company.none': '无',
  'company.expand': '展开',
  'company.collapse': '收起',
  'company.incomePreview': '若供电 {n} 镇 → 收入 {income}',
  'company.storageNote': '储存上限 {coalOil} 糖块糖浆 / {garbage} 糖纸 / {uranium} 跳跳糖',
  'step2Banner': '阶段二开始：可开第二间分店（15 糖果币）',
  'step3Banner': '阶段三开始：市场仅剩 6 台烤炉（20 糖果币）',
  'final.triggered': '终局触发！按可供电小镇数结算',
  'final.powered': '可供电小镇',
  'final.cities': '拥有小镇',
  'final.money': '剩余现金',
  'banner.noPurchase': '本轮无人买烤炉，最低价烤炉被淘汰',
  'log.title': '对局记录',
  'log.empty': '暂无记录',
  'log.rulesTitle': '规则速览 & 对局记录',
  'rules.phasesTitle': '每回合 5 个阶段',
  'rules.phases':
    '1. 确定顺序：小镇多者先；并列比最高编号烤炉（首回合随机）。\n2. 竞拍烤炉：提名并开价 ≥ 编号；按顺序加价；每人每回合最多买 1 台（首回合必须买）。\n3. 采购糖料（逆序）：从最便宜端买，越买越贵；受「2×糖料需求」储存上限约束。\n4. 开设分店（逆序）：店铺位 10/15/20 + 到己方小镇的最短糖管费用；可穿镇不可穿越未入选口味区。\n5. 供电结算：选运行的烤炉 → 按供电小镇数查表拿钱；随后补充糖料、更新烤炉市场。',
  'rules.stepsTitle': '三个阶段（Step）',
  'rules.steps':
    '阶段一：每镇 1 间分店（10）。阶段二：有人达到 {step2} 镇后开启，每镇 2 间（第 2 间 15）。阶段三：抽到阶段三标记卡后开启，市场只剩 6 台全部可拍，每镇 3 间（第 3 间 20）。',
  'rules.payTitle': '收入表（供电小镇 → 糖果币）',
  'rules.endTitle': '淘汰与终局',
  'rules.end':
    '当前市场出现编号 ≤ 场上最高小镇数的烤炉时立即淘汰补牌。有人达到终局小镇数（2 人 21 / 3 人 17 / 4 人 17）后，阶段四结束即终局；按可供电小镇数 → 现金 → 小镇数排名。',
  'rules.logTitle': '对局记录',
  'rules.btn': '规则',
  'rules.close': '知道啦',
  'game.rules.title': '玩法速览 · {title}',
  'game.rules.body':
    '1. 每回合按顺序经历 5 个阶段：竞拍烤炉、采购糖料、开设分店、供电结算。\n2. 竞拍烤炉：提名并开价 ≥ 编号，其他玩家轮流加价；每人每回合最多买 1 台，首回合必须买。\n3. 采购糖料（逆序）：从最便宜端买，越买越贵；糖料存量受烤炉「2×糖料需求」储存上限约束。\n4. 开设分店（逆序）：店铺位 10/15/20 糖果币 + 到己方小镇的最短糖管费用；可穿镇但不可穿越未入选口味区。\n5. 供电结算：选择运行的烤炉，按可供电小镇数查表拿收入；随后补充糖料并更新烤炉市场。',
  'result.title': '对局结束',
  'result.sub': '按「可供电小镇数」结算 · 第 {round} 回合',
  'result.note': '终局不消耗糖料、不发收入；可供电小镇数由当前烤炉与糖料池计算。',
  'result.again': '再来一局',
  'result.back': '返回大厅',
  'result.you': '你',
  'result.rankDetail': '小镇 {cities} · 现金 {money} · 烤炉 {plants}',
  'result.score': '{n} 镇',
  'game.exit.title': '要离开对局吗？',
  'game.exit.body': '离开后本局仍会继续，由系统帮你托管',
  'game.exit.stay': '继续玩',
  'game.exit.auto': '托管并离开',
  'game.exit.leave': '离开',
  'you': '你',
  'list.sep': '、',
  'fuel.listItem': '{fuel}×{n}',
  'fuel.restockItem': '{fuel}+{n}',
  'city.fallbackPattern': '甜品镇 {n}',
  'reason.no_purchase': '无人买烤炉',
  'reason.step2': '阶段二',
  'reason.obsolete': '淘汰',
  'reason.step3': '阶段三',
  'reason.end_of_step3_round': '阶段三回合末',
  'toast.notYourTurn': '还没轮到你哦',
  'toast.notNow': '先把眼前这一步完成吧',
  'toast.selectFirst': '先选一台烤炉吧',
  'err.NOT_YOUR_TURN': '还没轮到你',
  'err.VERSION_CONFLICT': '状态已更新，请重试',
  'err.DUPLICATE_ACTION': '操作重复，请稍候',
  'err.GAME_ALREADY_ENDED': '对局已结束',
  'err.INVALID_ACTION': '操作无效',
  'err.NETWORK': '网络异常，请检查连接',
  'err.DEFAULT': '操作未成功，请重试',
};

const CANDY_LOG = {
  ROUND_START: '第 {round} 回合 · {stepLabel} 开始',
  AUCTION_PASS: '{player} 放弃本轮提名',
  AUCTION_START: '{player} 提名 {plant}（底价 {number}），开价 {bid}',
  BID: '{player} 出价 {amount}',
  BID_PASS: '{player} 退出本次竞拍',
  PLANT_WON: '{player} 以 {price} 糖果币拍得 {plant}',
  PLANT_DISCARDED: '{player} 弃置了 {plant}',
  FUEL_DISCARDED: '{player} 退回 {fuelList} 到供应堆',
  PLANT_REMOVED: '{plant} 被移出游戏（{reasonLabel}）',
  PLANT_ADDED: '{plant} 进入市场',
  STEP3_CARD_DRAWN: '抽到阶段三标记卡！',
  STEP_CHANGED: '进入 {stepLabel}',
  FUEL_BOUGHT: '{player} 买入 {count} 份{fuel}，花费 {cost}',
  CITY_BUILT: '{player} 在 {city} 开了分店（店铺 {houseCost} + 糖管 {linkCost} = {totalCost}）',
  PLANTS_POWERED: '{player} 供电 {powered} 镇，收入 {income}',
  MARKET_RESTOCKED: '糖料市场补充：{fuelList}',
  GAME_OVER: '对局结束！',
};

const CANDY_CITY_NAMES = [
  '棉花糖港', '太妃湾', '巧克力丘', '蜂蜜堡', '奶糖镇', '麦芽村', '布丁城',
  '曲奇湾', '软糖滩', '奶油岬', '焦糖谷', '果冻城', '可可港', '香草镇',
  '薄荷堡', '柠檬丘', '汽水镇', '泡泡城', '苏打湾', '糖霜港', '蜜桃镇',
  '莓果城', '樱桃湾', '芒果堡', '荔枝镇', '椰糖港', '香橙城', '蓝莓丘',
  '柠檬塔', '柚子镇', '山楂湾', '葡萄堡', '蜜瓜城', '石榴港', '杏子镇',
  '甘蔗城', '枫糖湾', '麦芽堡', '米花镇', '芝麻港', '核桃城', '杏仁湾',
];

const CANDY = {
  themeId: 'cat_patisserie',
  skinId: 'grid_core.candy_works',
  gameId: 'grid_core',
  version: '1.0.0',
  name: '糖果工坊',
  tagline: '烤炉、糖料与甜甜的小镇，点亮整座糖果镇',
  styleTag: 'soft-cute',
  rarity: 'standard',
  price: { type: 'free' },
  preview: { cover: 'preview/cover.svg', screenshots: ['preview/screen-1.svg', 'preview/screen-2.svg'] },
  vocabulary: {
    gameTitle: '糖果工坊',
    scoreUnit: '镇',
    terms: {
      plant: '烤炉',
      fuel: '糖料',
      city: '甜品镇',
      region: '口味区',
      power: '供电',
      auction: '竞拍',
      bid: '出价',
      pass: '放弃',
      build: '开店',
      step: '阶段',
      round: '回合',
      market: '市场',
      currentMarket: '当前市场',
      futureMarket: '未来市场',
      deck: '牌堆',
      income: '收入',
      capacity: '可供小镇',
      storage: '储存上限',
      house: '糖果屋',
      connection: '糖管',
      obsolete: '淘汰',
      discard: '弃置',
      eco: '阳光',
      hybrid: '双拼',
      money: '糖果币',
    },
    fuels: {
      fuel_1: { label: '糖块', short: '糖块', emoji: '🍬' },
      fuel_2: { label: '糖浆', short: '糖浆', emoji: '🍯' },
      fuel_3: { label: '糖纸', short: '糖纸', emoji: '🍥' },
      fuel_4: { label: '跳跳糖', short: '跳跳', emoji: '✨' },
    },
    regions: {
      region_1: '奶油区',
      region_2: '果酱区',
      region_3: '焦糖区',
      region_4: '可可区',
      region_5: '薄荷区',
      region_6: '汽水区',
    },
    cities: Object.fromEntries(CITY_IDS.map((cid, i) => [cid, CANDY_CITY_NAMES[i]])),
    ui: CANDY_UI,
  },
  logTemplates: CANDY_LOG,
  tokens: {
    color: {
      bg: '#fdeef4',
      bgGradient: 'linear-gradient(172deg, #fff6fa 0%, #fde6f0 48%, #f7d7e6 100%)',
      frame: '#5b3a5e',
      surface: '#fffafc',
      surfaceAlt: '#fbe6ef',
      text: '#4a2f45',
      textMuted: '#9a7f93',
      primary: '#e2557f',
      onPrimary: '#fff6fa',
      accent: '#f0a13c',
      accentAlt: '#57b8a6',
      success: '#5aa86b',
      warning: '#e9b23f',
      danger: '#d64b5a',
      fuel: {
        fuel_1: { main: '#f2a6c0', soft: '#fde3ec' },
        fuel_2: { main: '#d98a3c', soft: '#f8e4c8' },
        fuel_3: { main: '#8b8fc7', soft: '#e5e7f7' },
        fuel_4: { main: '#e2557f', soft: '#fbd9e2' },
      },
      region: {
        region_1: '#c77fb0',
        region_2: '#6fb98a',
        region_3: '#e0a64b',
        region_4: '#d9776b',
        region_5: '#8f7fd0',
        region_6: '#5fb3c9',
      },
      regionSoft: {
        region_1: '#f3dcec',
        region_2: '#d9efe2',
        region_3: '#fbe9cb',
        region_4: '#f6dcd6',
        region_5: '#e4dff5',
        region_6: '#d6ecf3',
      },
      player: ['#e2557f', '#4f8fd6', '#5aa86b', '#e9a93a'],
      playerSoft: ['#fbd9e2', '#d9e7f8', '#d9eedf', '#fbeccb'],
    },
    font: {
      display: '"YouYuan", "Yuanti SC", "PingFang SC", "Noto Sans SC", sans-serif',
      body: '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei", sans-serif',
    },
    radius: { sm: '10px', md: '14px', lg: '20px', pill: '999px' },
    shadow: {
      card: 'inset 0 0 0 2px #fffafc, inset 0 0 0 3px rgba(226,85,127,.22), 0 2px 0 rgba(120,60,90,.16)',
      float: '0 10px 24px rgba(91,58,94,.3)',
      pop: '0 4px 0 #b93a62',
    },
    border: {
      card: '2px solid #d98aa6',
      cardAffordable: '2px solid #5aa86b',
      cardGold: '2px solid #e9b23f',
    },
    motion: { fast: '120ms ease-out', normal: '220ms cubic-bezier(.34,1.56,.64,1)' },
  },
  art: {
    ink: '#4a2f45',
    cream: '#fffafc',
    copper: '#e08aa6',
    brass: '#f0a13c',
    seal: '#e2557f',
    sealLight: '#f48aa8',
    teal: '#5b3a5e',
    tealLight: '#8a5f8d',
    parchment: '#fdeef4',
    parchmentDark: '#f8dbe8',
    success: '#5aa86b',
    eco: '#7fd0a0',
    rust: '#f08a6a',
    rustDark: '#c95f45',
    wood: '#c98a6b',
    steel: '#8b8fc7',
    steelLight: '#b3b7e0',
    gold: '#f2c14e',
    smoke: '#c9b3c4',
    window: '#fff0c9',
    board: {
      sea0: '#fdeef4',
      sea1: '#f9e2ee',
      sea2: '#f3d3e3',
      seaStainA: '#f6d7e6',
      seaStainB: '#f0cfe0',
      seaStainC: '#fff0e0',
      seaStainD: '#fbe4ec',
      land0: '#fffaf3',
      land1: '#fdf3e6',
      land2: '#f9e8d6',
      coast1: '#f0bcd4',
      coast2: '#f7d2e2',
      neighbor: '#fbeef4',
      neighborStroke: '#d7a8c0',
      outline: '#4a2f45',
      lake: '#d8ecf5',
      ink: '#4a2f45',
      inkSoft: '#6b4a63',
      labelFill: '#fffafc',
      labelStroke: '#4a2f45',
      tree1: '#8fd0b0',
      tree2: '#a7dcc0',
      treeStroke: '#4f9b7e',
      treeTrunk: '#b07a5c',
      frame: '#b93a62',
      frameDot: '#f0a13c',
      compassFill: 'rgba(255,250,252,.7)',
    },
  },
};

const SPECS = [CLASSIC, CANDY];

// 两套皮肤的词表 / 日志模板键必须完全一致（界面只读 key，不读具体文案）
{
  const keysOf = (o) => Object.keys(o).sort().join(',');
  const uiA = keysOf(CLASSIC.vocabulary.ui);
  for (const s of SPECS) {
    if (keysOf(s.vocabulary.ui) !== uiA) throw new Error(`${s.skinId} vocabulary.ui 键集合与经典电网不一致`);
    if (keysOf(s.logTemplates) !== keysOf(CLASSIC.logTemplates)) throw new Error(`${s.skinId} logTemplates 键集合不一致`);
    for (const cid of CITY_IDS) if (!s.vocabulary.cities[cid]) throw new Error(`${s.skinId} 缺少城市名 ${cid}`);
    for (const rid of REGION_IDS) if (!s.vocabulary.regions[rid]) throw new Error(`${s.skinId} 缺少区域名 ${rid}`);
    for (const fid of ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4']) if (!s.vocabulary.fuels[fid]) throw new Error(`${s.skinId} 缺少燃料 ${fid}`);
  }
}

// ---------------------------------------------------------------------------
// SVG 资产（参数化调色板）
// ---------------------------------------------------------------------------
function fuelIconSvg(fid, A) {
  const ink = A.ink;
  const shadow = A.parchmentDark;
  let inner;
  if (fid === 'fuel_1') {
    inner = `
      <ellipse cx="24" cy="40" rx="17" ry="4" fill="${shadow}"/>
      <path d="M9 36 L15 20 L25 18 L30 30 L27 38 L12 39 Z" fill="${A.fuelMain.fuel_1}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M24 36 L28 24 L38 22 L41 33 L36 39 L26 39 Z" fill="${A.fuelMain.fuel_1}" opacity=".82" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M18 33 L21 25 L28 24" fill="none" stroke="${A.cream}" stroke-width="2" stroke-linecap="round" opacity=".55"/>
      <circle cx="17" cy="30" r="1.8" fill="${A.cream}" opacity=".6"/><circle cx="33" cy="31" r="1.8" fill="${A.cream}" opacity=".6"/>`;
  } else if (fid === 'fuel_2') {
    inner = `
      <ellipse cx="22" cy="41" rx="14" ry="3.5" fill="${shadow}"/>
      <rect x="9" y="14" width="24" height="26" rx="4" fill="${A.fuelMain.fuel_2}" stroke="${ink}" stroke-width="2.4"/>
      <ellipse cx="21" cy="14" rx="12" ry="4" fill="${A.fuelMain.fuel_2}" opacity=".72" stroke="${ink}" stroke-width="2.4"/>
      <path d="M9 22 H33 M9 31 H33" stroke="${ink}" stroke-width="1.8" opacity=".55"/>
      <path d="M36 22 C36 22 42 29 42 32.5 A6 6 0 0 1 30 32.5 C30 29 36 22 36 22 Z" fill="${A.fuelMain.fuel_2}" stroke="${ink}" stroke-width="2"/>`;
  } else if (fid === 'fuel_3') {
    inner = `
      <ellipse cx="24" cy="41" rx="16" ry="3.5" fill="${shadow}"/>
      <path d="M10 22 L16 12 L32 12 L38 22 L36 39 L12 39 Z" fill="${A.fuelMain.fuel_3}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M16 12 L20 18 M32 12 L28 18 M14 22 H34" stroke="${ink}" stroke-width="2" fill="none" opacity=".6"/>
      <path d="M19 30 L24 23 L29 30 Z" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M27.5 31.5 L24 36 L20.5 31.5" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    inner = `
      <ellipse cx="24" cy="41" rx="13" ry="3.5" fill="${shadow}"/>
      <rect x="12" y="13" width="24" height="27" rx="5" fill="${A.fuelMain.fuel_4}" stroke="${ink}" stroke-width="2.4"/>
      <rect x="17" y="8" width="14" height="7" rx="2.5" fill="${A.fuelMain.fuel_4}" opacity=".75" stroke="${ink}" stroke-width="2.4"/>
      <circle cx="24" cy="27" r="3" fill="${A.cream}" stroke="${ink}" stroke-width="1.6"/>
      <path d="M24 20 L28.5 24.5 L19.5 24.5 Z M24 34 L28.5 29.5 L19.5 29.5 Z M18 26 L23 23 L23 31 Z M30 26 L25 23 L25 31 Z" fill="${A.cream}" opacity=".92"/>`;
  }
  return svgDoc(48, 48, inner);
}

function fuelTokenSvg(fid, A) {
  const main = A.fuelMain[fid];
  const soft = A.fuelSoft[fid];
  return svgDoc(
    32,
    32,
    `<circle cx="16" cy="16" r="14" fill="${soft}" stroke="${A.ink}" stroke-width="2.2"/>
     <circle cx="16" cy="16" r="8" fill="${main}" stroke="${A.ink}" stroke-width="1.6"/>
     <circle cx="13" cy="13" r="2.2" fill="${A.cream}" opacity=".55"/>`,
  );
}

function plantArtSvg(kind, A) {
  const ink = A.ink;
  const ground = `<rect x="0" y="98" width="200" height="22" fill="${A.parchmentDark}"/><path d="M0 98 H200" stroke="${ink}" stroke-width="2" opacity=".3"/>`;
  let inner;
  if (kind === 'fuel_1') {
    inner = `${ground}
      <rect x="42" y="52" width="106" height="46" rx="3" fill="${A.rust}" stroke="${ink}" stroke-width="3"/>
      <path d="M36 52 L95 30 L154 52 Z" fill="${A.rustDark}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="58" y="22" width="16" height="34" rx="2" fill="${A.wood}" stroke="${ink}" stroke-width="3"/>
      <rect x="112" y="14" width="16" height="42" rx="2" fill="${A.wood}" stroke="${ink}" stroke-width="3"/>
      <path d="M66 20 C58 12 74 8 66 0 M120 12 C112 4 128 0 120 -8" fill="none" stroke="${A.smoke}" stroke-width="5" stroke-linecap="round" opacity=".8"/>
      <rect x="58" y="66" width="16" height="16" rx="2" fill="${A.window}" stroke="${ink}" stroke-width="2"/>
      <rect x="84" y="66" width="16" height="16" rx="2" fill="${A.window}" stroke="${ink}" stroke-width="2"/>
      <rect x="110" y="66" width="24" height="32" rx="2" fill="${A.rustDark}" stroke="${ink}" stroke-width="2.5"/>`;
  } else if (kind === 'fuel_2') {
    inner = `${ground}
      <rect x="34" y="56" width="52" height="42" rx="10" fill="${A.steel}" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="60" cy="56" rx="26" ry="8" fill="${A.steelLight}" stroke="${ink}" stroke-width="3"/>
      <rect x="106" y="46" width="44" height="52" rx="8" fill="${A.steel}" opacity=".85" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="128" cy="46" rx="22" ry="7" fill="${A.steelLight}" stroke="${ink}" stroke-width="3"/>
      <path d="M86 70 H106 M86 84 H106" stroke="${ink}" stroke-width="4"/>
      <path d="M150 62 H174 V98" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M168 58 C168 58 176 50 176 44 C176 38 160 38 160 44 C160 50 168 58 168 58 Z" fill="${A.steel}" stroke="${ink}" stroke-width="2.2"/>`;
  } else if (kind === 'fuel_3') {
    inner = `${ground}
      <rect x="44" y="54" width="112" height="44" rx="3" fill="${A.fuelMain.fuel_3}" stroke="${ink}" stroke-width="3"/>
      <rect x="36" y="44" width="128" height="14" rx="3" fill="${A.fuelMain.fuel_3}" opacity=".72" stroke="${ink}" stroke-width="3"/>
      <rect x="118" y="18" width="16" height="30" rx="2" fill="${A.wood}" stroke="${ink}" stroke-width="3"/>
      <path d="M126 12 C116 2 132 -6 122 -14" fill="none" stroke="${A.smoke}" stroke-width="5" stroke-linecap="round" opacity=".8"/>
      <path d="M70 96 C62 84 68 70 80 66 C78 76 86 80 84 96 Z" fill="${A.gold}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M80 96 C76 88 80 80 88 78 C87 86 92 88 90 96 Z" fill="${A.window}" stroke="${ink}" stroke-width="2"/>
      <rect x="102" y="68" width="18" height="16" rx="2" fill="${A.window}" stroke="${ink}" stroke-width="2"/>`;
  } else if (kind === 'fuel_4') {
    inner = `${ground}
      <path d="M62 98 C56 74 66 54 72 40 H128 C134 54 144 74 138 98 Z" fill="${A.steelLight}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="100" cy="40" rx="28" ry="8" fill="${A.cream}" stroke="${ink}" stroke-width="3"/>
      <circle cx="100" cy="72" r="13" fill="${A.window}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M100 60 L108 72 L92 72 Z M100 84 L108 72 L92 72 Z" fill="${A.fuelMain.fuel_4}" opacity=".9"/>
      <rect x="148" y="70" width="26" height="28" rx="3" fill="${A.fuelMain.fuel_4}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M154 76 H168 M154 82 H168" stroke="${A.cream}" stroke-width="3"/>`;
  } else if (kind === 'hybrid') {
    inner = `${ground}
      <rect x="34" y="60" width="46" height="38" rx="9" fill="${A.steel}" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="57" cy="60" rx="23" ry="7" fill="${A.steelLight}" stroke="${ink}" stroke-width="3"/>
      <rect x="92" y="50" width="66" height="48" rx="3" fill="${A.rust}" stroke="${ink}" stroke-width="3"/>
      <path d="M86 50 L125 32 L164 50 Z" fill="${A.rustDark}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="108" y="24" width="14" height="28" rx="2" fill="${A.wood}" stroke="${ink}" stroke-width="3"/>
      <rect x="134" y="30" width="14" height="22" rx="2" fill="${A.wood}" stroke="${ink}" stroke-width="3"/>
      <rect x="104" y="66" width="14" height="14" rx="2" fill="${A.window}" stroke="${ink}" stroke-width="2"/>
      <rect x="130" y="66" width="14" height="14" rx="2" fill="${A.window}" stroke="${ink}" stroke-width="2"/>
      <path d="M80 76 H92" stroke="${ink}" stroke-width="4"/>`;
  } else {
    inner = `${ground}
      <path d="M28 98 C50 78 92 80 112 98 Z" fill="${A.eco}" stroke="${ink}" stroke-width="2.5" opacity=".8"/>
      <rect x="96" y="44" width="9" height="54" rx="3" fill="${A.cream}" stroke="${ink}" stroke-width="3"/>
      <g stroke="${ink}" stroke-width="3" fill="${A.cream}" stroke-linejoin="round">
        <path d="M100 44 L84 12 L96 10 Z"/>
        <path d="M100 44 L134 54 L130 66 Z"/>
        <path d="M100 44 L72 66 L62 56 Z"/>
      </g>
      <circle cx="100" cy="44" r="7" fill="${A.copper}" stroke="${ink}" stroke-width="3"/>
      <path d="M146 92 C140 74 150 62 168 60 C166 78 160 88 146 92 Z" fill="${A.eco}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M146 92 C150 82 156 74 164 66" fill="none" stroke="${ink}" stroke-width="2"/>`;
  }
  return svgDoc(200, 120, inner);
}

function plantFrameSvg(A, back = false) {
  const ink = A.ink;
  const base = back
    ? `<rect x="6" y="6" width="188" height="248" rx="18" fill="${A.teal}" stroke="${ink}" stroke-width="4"/>
       <rect x="18" y="18" width="164" height="224" rx="12" fill="none" stroke="${A.brass}" stroke-width="2" opacity=".8"/>
       <circle cx="100" cy="130" r="46" fill="none" stroke="${A.brass}" stroke-width="3" opacity=".85"/>
       <path d="M100 92 L112 126 L148 130 L112 134 L100 168 L88 134 L52 130 L88 126 Z" fill="${A.brass}" opacity=".85"/>
       <circle cx="100" cy="130" r="9" fill="${A.seal}" stroke="${ink}" stroke-width="2.5"/>`
    : `<rect x="6" y="6" width="188" height="248" rx="18" fill="${A.parchment}" stroke="${ink}" stroke-width="4"/>
       <rect x="18" y="18" width="164" height="224" rx="12" fill="none" stroke="${A.copper}" stroke-width="2" opacity=".75"/>
       <rect x="24" y="130" width="152" height="106" rx="9" fill="${A.parchmentDark}" opacity=".7"/>
       <circle cx="30" cy="30" r="4" fill="${A.brass}" stroke="${ink}" stroke-width="1.4"/>
       <circle cx="170" cy="30" r="4" fill="${A.brass}" stroke="${ink}" stroke-width="1.4"/>
       <circle cx="30" cy="230" r="4" fill="${A.brass}" stroke="${ink}" stroke-width="1.4"/>
       <circle cx="170" cy="230" r="4" fill="${A.brass}" stroke="${ink}" stroke-width="1.4"/>`;
  return svgDoc(200, 260, base);
}

function step3CardSvg(A) {
  const ink = A.ink;
  return svgDoc(
    200,
    260,
    `<rect x="6" y="6" width="188" height="248" rx="18" fill="${A.parchmentDark}" stroke="${ink}" stroke-width="4"/>
     <rect x="18" y="18" width="164" height="224" rx="12" fill="none" stroke="${A.copper}" stroke-width="2" opacity=".6"/>
     <g opacity=".9">
       <circle cx="100" cy="108" r="40" fill="${A.cream}" stroke="${ink}" stroke-width="3"/>
       <path d="M108 72 L82 114 H98 L92 146 L120 102 H103 Z" fill="${A.gold}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
     </g>
     <text x="100" y="186" text-anchor="middle" font-family="${A.displayFont}" font-size="42" font-weight="700" fill="${A.ink}">III</text>
     <text x="100" y="216" text-anchor="middle" font-family="${A.displayFont}" font-size="17" fill="${A.ink}" opacity=".75">${esc(A.step3Label)}</text>`,
  );
}

function houseSvg(color, A) {
  const ink = A.ink;
  return svgDoc(
    28,
    28,
    `<path d="M3.8 12.3 C3.8 11.3 4.4 10.4 5.2 9.7 L11.9 4.4 C13.2 3.4 14.8 3.4 16.1 4.4 L22.8 9.7 C23.6 10.4 24.2 11.3 24.2 12.3 V21.8 C24.2 23.6 22.8 25 21 25 H7 C5.2 25 3.8 23.6 3.8 21.8 Z" fill="${color}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
     <path d="M22.6 12.8 V21.6 C22.6 23 21.5 24.1 20.1 24.1 H17.6 C20 19.8 21.5 16.2 22.6 12.8 Z" fill="${A.ink}" opacity=".2"/>
     <path d="M6.4 11.6 C6.4 11 6.9 10.4 7.4 10 L12.9 5.7 C13.8 5 14.5 5 15.4 5.7" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
     <circle cx="10.4" cy="15.3" r="1.5" fill="${A.ink}"/><circle cx="17.6" cy="15.3" r="1.5" fill="${A.ink}"/>
     <path d="M10.3 19.4 C12.2 21.6 15.8 21.6 17.7 19.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
  );
}

function emblemSvg(A) {
  const ink = A.ink;
  return `<circle cx="32" cy="32" r="29" fill="${A.brass}" stroke="${ink}" stroke-width="3"/>
    <circle cx="32" cy="32" r="25.5" fill="none" stroke="${A.cream}" stroke-width="1.6" opacity=".8"/>
    <circle cx="32" cy="32" r="22" fill="${A.cream}" stroke="${ink}" stroke-width="2.2"/>
    <path d="M25.29 47.07 A16.5 16.5 0 0 1 15.59 30.28" fill="none" stroke="${A.seal}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M15.99 28.01 A16.5 16.5 0 0 1 30.85 15.54" fill="none" stroke="${A.gold}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M33.15 15.54 A16.5 16.5 0 0 1 48.01 28.01" fill="none" stroke="${A.success}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M48.41 30.28 A16.5 16.5 0 0 1 38.71 47.07" fill="none" stroke="${A.copper}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M32 33 L46.5 17.5" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M32 33 L46.5 17.5" stroke="${A.sealLight}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="32" cy="33" r="5" fill="${A.brass}" stroke="${ink}" stroke-width="2.2"/>
    <circle cx="30.4" cy="31.4" r="1.3" fill="${A.cream}"/>`;
}

function logoTextSvg(skin, A) {
  const title = skin.vocabulary.gameTitle;
  const sub = skin.tagline;
  return svgDoc(
    720,
    360,
    `<rect x="6" y="6" width="708" height="348" rx="30" fill="${A.parchment}" stroke="${A.teal}" stroke-width="10"/>
     <rect x="22" y="22" width="676" height="316" rx="22" fill="none" stroke="${A.copper}" stroke-width="3" opacity=".7"/>
     <g transform="translate(46 92) scale(2.75)">${emblemSvg(A)}</g>
     <text x="252" y="168" font-family="${A.displayFont}" font-size="84" font-weight="700" fill="${A.ink}">${esc(title)}</text>
     <text x="256" y="226" font-family="${A.bodyFont}" font-size="25" fill="${A.ink}" opacity=".72">${esc(sub)}</text>
     <path d="M256 252 H650" stroke="${A.copper}" stroke-width="2.5" opacity=".55"/>
     <g fill="${A.brass}" stroke="${A.ink}" stroke-width="1.4">
       <circle cx="46" cy="46" r="5"/><circle cx="674" cy="46" r="5"/><circle cx="46" cy="314" r="5"/><circle cx="674" cy="314" r="5"/>
     </g>`,
  );
}

function tableBgSvg(A) {
  return svgDoc(
    750,
    1624,
    `<defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="${A.parchment}"/><stop offset=".5" stop-color="${A.parchment}"/><stop offset="1" stop-color="${A.parchmentDark}"/>
      </linearGradient>
      <pattern id="grain" width="26" height="26" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="5" r="1.1" fill="${A.ink}" opacity=".07"/><circle cx="16" cy="14" r="1.3" fill="${A.ink}" opacity=".06"/><circle cx="9" cy="21" r="0.9" fill="${A.ink}" opacity=".07"/>
      </pattern>
    </defs>
    <rect width="750" height="1624" fill="${A.teal}"/>
    <rect x="14" y="14" width="722" height="1596" rx="34" fill="url(#bg)" stroke="${A.brass}" stroke-width="4"/>
    <rect x="26" y="26" width="698" height="1572" rx="26" fill="none" stroke="${A.copper}" stroke-width="2" opacity=".55"/>
    <rect x="14" y="14" width="722" height="1596" rx="34" fill="url(#grain)"/>
    <g fill="${A.brass}" stroke="${A.ink}" stroke-width="1.6">
      <circle cx="44" cy="44" r="6"/><circle cx="706" cy="44" r="6"/><circle cx="44" cy="1580" r="6"/><circle cx="706" cy="1580" r="6"/>
    </g>`,
    ' preserveAspectRatio="xMidYMid slice"',
  );
}

function decorSvg(name, A) {
  if (name === 'empty-slot') {
    return svgDoc(
      48,
      48,
      `<rect x="4" y="4" width="40" height="40" rx="9" fill="none" stroke="${A.copper}" stroke-width="2.4" stroke-dasharray="5 5" opacity=".8"/>
       <path d="M24 16 V32 M16 24 H32" stroke="${A.copper}" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>`,
    );
  }
  if (name === 'coin') {
    return svgDoc(
      24,
      24,
      `<circle cx="12" cy="12" r="10" fill="${A.brass}" stroke="${A.ink}" stroke-width="2"/>
       <circle cx="12" cy="12" r="7.2" fill="${A.gold}" stroke="${A.ink}" stroke-width="1.2" opacity=".9"/>
       <path d="M13 6 L8.5 12.5 H11.5 L10.5 18 L15.5 11 H12.4 Z" fill="${A.cream}" stroke="${A.ink}" stroke-width="1.2" stroke-linejoin="round"/>`,
    );
  }
  if (name === 'bolt') {
    return svgDoc(
      24,
      24,
      `<path d="M13.5 2 L5.5 13.5 H10.8 L9.6 22 L18.5 10.2 H13 Z" fill="${A.gold}" stroke="${A.ink}" stroke-width="2" stroke-linejoin="round"/>`,
    );
  }
  return svgDoc(
    48,
    48,
    `<path d="M12 6 H36 V18 C36 28 30 34 24 36 C18 34 12 28 12 18 Z" fill="${A.gold}" stroke="${A.ink}" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M12 10 H6 V16 C6 21 9 24 13 24 M36 10 H42 V16 C42 21 39 24 35 24" fill="none" stroke="${A.ink}" stroke-width="2.4" stroke-linejoin="round"/>
     <rect x="20" y="36" width="8" height="6" rx="1.5" fill="${A.brass}" stroke="${A.ink}" stroke-width="2.2"/>
     <rect x="15" y="41" width="18" height="4" rx="2" fill="${A.brass}" stroke="${A.ink}" stroke-width="2.2"/>`,
  );
}

function previewSvg(kind, skin, A) {
  const title = skin.vocabulary.gameTitle;
  if (kind === 'cover') {
    return svgDoc(
      720,
      960,
      `<defs><linearGradient id="c" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${A.parchment}"/><stop offset="1" stop-color="${A.parchmentDark}"/></linearGradient></defs>
       <rect width="720" height="960" fill="${A.teal}"/>
       <rect x="18" y="18" width="684" height="924" rx="36" fill="url(#c)" stroke="${A.brass}" stroke-width="5"/>
       <g transform="translate(170 110) scale(6)">${emblemSvg(A)}</g>
       <text x="360" y="620" text-anchor="middle" font-family="${A.displayFont}" font-size="96" font-weight="700" fill="${A.ink}">${esc(title)}</text>
       <text x="360" y="686" text-anchor="middle" font-family="${A.bodyFont}" font-size="28" fill="${A.ink}" opacity=".72">${esc(skin.tagline)}</text>
       <g transform="translate(210 760)">
         <rect width="300" height="74" rx="20" fill="${A.seal}" stroke="${A.ink}" stroke-width="4"/>
         <text x="150" y="50" text-anchor="middle" font-family="${A.displayFont}" font-size="34" font-weight="700" fill="${A.cream}">${esc(skin.vocabulary.ui['phase.auction'])}</text>
       </g>`,
    );
  }
  const rows = kind === 'screen-1'
    ? [3, 4, 5, 6].map((n, i) => `<g transform="translate(${44 + i * 160} 250)">
        <rect width="140" height="188" rx="16" fill="${A.cream}" stroke="${A.ink}" stroke-width="4"/>
        <circle cx="34" cy="34" r="20" fill="${A.brass}" stroke="${A.ink}" stroke-width="3"/>
        <text x="34" y="42" text-anchor="middle" font-family="${A.displayFont}" font-size="24" font-weight="700" fill="${A.ink}">${n}</text>
        <rect x="20" y="76" width="100" height="58" rx="8" fill="${A.parchmentDark}"/>
        <circle cx="46" cy="158" r="12" fill="${A.fuelMain['fuel_1']}" stroke="${A.ink}" stroke-width="2.4"/>
        <text x="112" y="166" text-anchor="middle" font-family="${A.displayFont}" font-size="24" font-weight="700" fill="${A.ink}">⚡${n - 2}</text>
      </g>`).join('')
    : `<g transform="translate(30 210)">
        <rect width="660" height="520" rx="26" fill="${A.board.land1}" stroke="${A.ink}" stroke-width="5"/>
        <path d="M60 150 C140 60 300 90 340 160 C380 230 520 220 600 300 C640 340 560 430 460 440 C360 450 260 380 170 340 C90 305 30 220 60 150 Z" fill="${A.regionColor.region_1}" fill-opacity=".55" stroke="${A.ink}" stroke-width="3"/>
        <path d="M340 160 C380 230 520 220 600 300 C640 340 560 430 460 440 C420 300 380 240 340 160 Z" fill="${A.regionColor.region_3}" fill-opacity=".55" stroke="${A.ink}" stroke-width="3"/>
        ${[[150, 200], [240, 260], [330, 200], [420, 300], [500, 350], [220, 350], [360, 400]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${A.cream}" stroke="${A.ink}" stroke-width="3"/>`).join('')}
        ${[[150, 200, 240, 260], [240, 260, 330, 200], [330, 200, 420, 300], [420, 300, 500, 350], [240, 260, 220, 350], [220, 350, 360, 400], [420, 300, 360, 400]].map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${A.ink}" stroke-width="3" opacity=".55"/>`).join('')}
        <circle cx="150" cy="200" r="18" fill="${A.playerColor[0]}" stroke="${A.ink}" stroke-width="3"/>
        <circle cx="420" cy="300" r="18" fill="${A.playerColor[1]}" stroke="${A.ink}" stroke-width="3"/>
      </g>`;
  return svgDoc(
    750,
    1334,
    `<rect width="750" height="1334" fill="${A.teal}"/>
     <rect x="14" y="14" width="722" height="1306" rx="34" fill="${A.parchment}" stroke="${A.brass}" stroke-width="4"/>
     <text x="44" y="120" font-family="${A.displayFont}" font-size="52" font-weight="700" fill="${A.ink}">${esc(title)}</text>
     <text x="44" y="172" font-family="${A.bodyFont}" font-size="24" fill="${A.ink}" opacity=".7">${esc(skin.vocabulary.ui[kind === 'screen-1' ? 'plants.currentMarket' : 'build.title'])}</text>
     ${rows}`,
  );
}

// ---------------------------------------------------------------------------
// 地图底图（1000×760，水彩手绘风；区域色块 + 边界 + 区域名 + 国境/湖泊/装饰）
// ---------------------------------------------------------------------------
function buildBoardSvg(skin, A) {
  const B = A.board;
  const regionColor = (rid) => skin.tokens.color.region[rid];
  const usD = smoothClosed(G.usOutline);
  const lakesD = G.usLakes.map(smoothClosed);
  const neighborD = G.neighbors.map(smoothClosed);

  let fills = '';
  let regionNames = '';
  for (const rid of REGION_IDS) {
    const color = regionColor(rid);
    for (const poly of G.regionCells[rid] ?? []) {
      if (poly.length < 3) continue;
      fills += `<path d="${polyD(poly)}" fill="${color}" fill-opacity="0.8" stroke="${color}" stroke-width="0.8" stroke-opacity="0.55" stroke-linejoin="round"/>`;
    }
    const lab = G.regionLabels[rid];
    if (lab) {
      regionNames += `<text x="${f1(lab[0])}" y="${f1(lab[1] + 8)}" text-anchor="middle" font-family="${A.displayFont}" font-size="23" font-weight="700" fill="${B.labelFill}" stroke="${B.labelStroke}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${esc(skin.vocabulary.regions[rid])}</text>`;
    }
  }
  const subD = G.subEdges.map(segD).join(' ');
  const regD = G.regionEdges.map(segD).join(' ');
  const decorSvg = G.decor
    .map(
      (d) => `<g transform="translate(${d.x} ${d.y}) scale(${d.s})" opacity=".52">
      <path d="M0 5 L0 0" stroke="${B.treeTrunk}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M0 -13 L6.5 -2 L-6.5 -2 Z" fill="${B.tree1}" stroke="${B.treeStroke}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M0 -19 L5 -9.5 L-5 -9.5 Z" fill="${B.tree2}" stroke="${B.treeStroke}" stroke-width="1.1" stroke-linejoin="round"/>
    </g>`,
    )
    .join('');

  const compass = `<g transform="translate(922 648)" opacity=".7">
      <circle r="33" fill="${B.compassFill}" stroke="${B.treeTrunk}" stroke-width="1.6"/>
      <circle r="26" fill="none" stroke="${B.treeTrunk}" stroke-width="1" stroke-dasharray="2 3.5"/>
      <path d="M0 -35 L7 -7 L35 0 L7 7 L0 35 L-7 7 L-35 0 L-7 -7 Z" fill="${A.cream}" stroke="${B.treeTrunk}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M0 -35 L7 -7 L0 0 Z" fill="${A.copper}" stroke="${B.treeTrunk}" stroke-width="1.2"/>
      <path d="M35 0 L7 7 L0 0 Z" fill="${A.copper}" stroke="${B.treeTrunk}" stroke-width="1.2" opacity=".7"/>
      <path d="M0 35 L-7 7 L0 0 Z" fill="${A.copper}" stroke="${B.treeTrunk}" stroke-width="1.2" opacity=".7"/>
      <path d="M-35 0 L-7 -7 L0 0 Z" fill="${A.copper}" stroke="${B.treeTrunk}" stroke-width="1.2"/>
      <circle r="4" fill="${A.brass}" stroke="${B.treeTrunk}" stroke-width="1.4"/>
    </g>`;
  const frame = `<g>
      <rect x="11" y="11" width="978" height="738" rx="14" fill="none" stroke="${B.frame}" stroke-width="5" opacity=".5"/>
      <rect x="21" y="21" width="958" height="718" rx="9" fill="none" stroke="${B.frame}" stroke-width="1.8" opacity=".45"/>
      <circle cx="26" cy="26" r="4.2" fill="${B.frameDot}" stroke="${B.treeTrunk}" stroke-width="1.6"/>
      <circle cx="974" cy="26" r="4.2" fill="${B.frameDot}" stroke="${B.treeTrunk}" stroke-width="1.6"/>
      <circle cx="26" cy="734" r="4.2" fill="${B.frameDot}" stroke="${B.treeTrunk}" stroke-width="1.6"/>
      <circle cx="974" cy="734" r="4.2" fill="${B.frameDot}" stroke="${B.treeTrunk}" stroke-width="1.6"/>
    </g>`;

  return svgDoc(
    1000,
    760,
    `<defs>
      <radialGradient id="seaGlow" cx="50%" cy="46%" r="72%">
        <stop offset="0%" stop-color="${B.sea0}"/><stop offset="62%" stop-color="${B.sea1}"/><stop offset="100%" stop-color="${B.sea2}"/>
      </radialGradient>
      <linearGradient id="landFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${B.land0}"/><stop offset="55%" stop-color="${B.land1}"/><stop offset="100%" stop-color="${B.land2}"/>
      </linearGradient>
      <filter id="stain" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="44"/></filter>
      <filter id="wobble" x="-4%" y="-4%" width="108%" height="108%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="grainMap" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="5" result="n"/>
        <feColorMatrix in="n" values="0 0 0 0 0.42 0 0 0 0 0.32 0 0 0 0 0.18 0 0 0 0.10 0"/>
      </filter>
      <clipPath id="usClip"><path d="${usD}"/></clipPath>
    </defs>
    <rect x="0" y="0" width="1000" height="760" fill="url(#seaGlow)"/>
    <g filter="url(#stain)" opacity=".55">
      <ellipse cx="150" cy="140" rx="220" ry="130" fill="${B.seaStainA}" opacity=".45"/>
      <ellipse cx="860" cy="640" rx="230" ry="140" fill="${B.seaStainB}" opacity=".42"/>
      <ellipse cx="520" cy="400" rx="280" ry="160" fill="${B.seaStainC}" opacity=".32"/>
      <ellipse cx="760" cy="110" rx="170" ry="90" fill="${B.seaStainD}" opacity=".32"/>
    </g>
    ${neighborD.map((d) => `<path d="${d}" fill="${B.neighbor}" stroke="${B.neighborStroke}" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="7 5" opacity=".92"/>`).join('')}
    <path d="${usD}" fill="none" stroke="${B.coast1}" stroke-width="18" stroke-linejoin="round" opacity=".42"/>
    <path d="${usD}" fill="none" stroke="${B.coast2}" stroke-width="8" stroke-linejoin="round" opacity=".5"/>
    <path d="${usD}" fill="url(#landFill)"/>
    <g clip-path="url(#usClip)">
      <g filter="url(#wobble)">
        ${fills}
        <path d="${subD}" fill="none" stroke="${B.inkSoft}" stroke-width="1.3" stroke-opacity=".2" stroke-dasharray="4 5" stroke-linecap="round"/>
        <path d="${regD}" fill="none" stroke="${B.ink}" stroke-width="9" stroke-opacity=".14" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="${regD}" fill="none" stroke="${B.ink}" stroke-width="3.4" stroke-opacity=".72" stroke-linejoin="round" stroke-linecap="round"/>
      </g>
      <g filter="url(#wobble)">${decorSvg}</g>
      <path d="${usD}" fill="none" stroke="${B.frame}" stroke-width="18" opacity=".14" stroke-linejoin="round"/>
    </g>
    <path d="${usD}" fill="none" stroke="${B.outline}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>
    ${lakesD.map((d) => `<path d="${d}" fill="${B.lake}" stroke="${B.outline}" stroke-width="2.4" stroke-linejoin="round"/>`).join('')}
    ${regionNames}
    <rect x="0" y="0" width="1000" height="760" filter="url(#grainMap)" opacity=".5"/>
    ${compass}${frame}`,
  );
}

// ---------------------------------------------------------------------------
// 写入一套皮肤
// ---------------------------------------------------------------------------
function buildSkin(skin) {
  const themeId = skin.themeId;
  const gameId = skin.gameId;
  const themeDir = path.join(THEMES, themeId);
  const dir = path.join(themeDir, 'assets', gameId);
  // 清理本游戏包旧资产，避免残留文件（不清其它游戏包与主题级 preview）
  fs.rmSync(dir, { recursive: true, force: true });

  const A = {
    ...skin.art,
    displayFont: skin.tokens.font.display.replace(/"/g, "'"),
    bodyFont: skin.tokens.font.body.replace(/"/g, "'"),
    fuelMain: Object.fromEntries(Object.entries(skin.tokens.color.fuel).map(([k, v]) => [k, v.main])),
    fuelSoft: Object.fromEntries(Object.entries(skin.tokens.color.fuel).map(([k, v]) => [k, v.soft])),
    regionColor: skin.tokens.color.region,
    playerColor: skin.tokens.color.player,
    step3Label: skin.vocabulary.ui['plants.step3Card'],
  };

  // ---- 资产（相对路径前缀 assets/<gameId>/） ----
  write(path.join(dir, 'brand/logo.svg'), logoTextSvg(skin, A));
  write(path.join(dir, 'bg/table.svg'), tableBgSvg(A));
  write(path.join(dir, 'board/usa.svg'), buildBoardSvg(skin, A));
  for (const fid of ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4']) {
    write(path.join(dir, `fuels/${fid}.svg`), fuelIconSvg(fid, A));
    write(path.join(dir, `fuels/token_${fid.replace('fuel_', '')}.svg`), fuelTokenSvg(fid, A));
  }
  for (const kind of ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4', 'hybrid', 'eco']) {
    write(path.join(dir, `plants/art_${kind}.svg`), plantArtSvg(kind, A));
  }
  write(path.join(dir, 'plants/frame.svg'), plantFrameSvg(A, false));
  write(path.join(dir, 'plants/back.svg'), plantFrameSvg(A, true));
  write(path.join(dir, 'plants/step3.svg'), step3CardSvg(A));
  for (let i = 0; i < 4; i += 1) {
    write(path.join(dir, `houses/house_${i + 1}.svg`), houseSvg(skin.tokens.color.player[i], A));
  }
  for (const name of ['empty-slot', 'coin', 'bolt', 'trophy']) {
    write(path.join(dir, `decor/${name}.svg`), decorSvg(name, A));
  }
  if (themeId === 'classic_grid') {
    write(path.join(themeDir, 'preview/cover.svg'), previewSvg('cover', skin, A));
    write(path.join(themeDir, 'preview/screen-1.svg'), previewSvg('screen-1', skin, A));
    write(path.join(themeDir, 'preview/screen-2.svg'), previewSvg('screen-2', skin, A));
  } else {
    write(path.join(themeDir, 'preview/grid-screen-1.svg'), previewSvg('screen-1', skin, A));
    write(path.join(themeDir, 'preview/grid-screen-2.svg'), previewSvg('screen-2', skin, A));
  }

  // ---- 地图布局数据（主题布局字段） ----
  const cityNodes = {};
  for (const cid of CITY_IDS) {
    const c = G.cities[cid];
    cityNodes[cid] = { x: f1(c.x), y: f1(c.y), lx: f1(c.lx), ly: f1(c.ly), anchor: c.anchor || 'middle' };
  }
  const regionShapes = {};
  for (const rid of REGION_IDS) {
    regionShapes[rid] = (G.regionCells[rid] ?? []).map(polyD).join(' ');
  }
  const linkLabels = {};
  for (const l of G.links) {
    linkLabels[`${l.a}|${l.b}`] = { x: f1(l.mx), y: f1(l.my), w: l.mw || (String(l.cost).length > 1 ? 23 : 18) };
  }

  const P = (rel) => `assets/${gameId}/${rel}`;
  const pack = {
    gameId,
    isDefault: themeId === 'classic_grid',
    vocabulary: skin.vocabulary,
    logTemplates: skin.logTemplates,
    tokens: {
      color: {
        fuel: skin.tokens.color.fuel,
        region: skin.tokens.color.region,
        regionSoft: skin.tokens.color.regionSoft,
        player: skin.tokens.color.player,
        playerSoft: skin.tokens.color.playerSoft,
      },
    },
    assets: {
      logo: P('brand/logo.svg'),
      background: P('bg/table.svg'),
      boardMap: P('board/usa.svg'),
      // 水彩位图（tools/prepare-grid-bitmaps.py 从生成稿裁出）：燃料贴纸 + 电厂卡面/插画缩略
      fuelIcons: {
        fuel_1: P('fuels/icon_fuel_1.png'),
        fuel_2: P('fuels/icon_fuel_2.png'),
        fuel_3: P('fuels/icon_fuel_3.png'),
        fuel_4: P('fuels/icon_fuel_4.png'),
      },
      fuelTokens: {
        fuel_1: P('fuels/icon_fuel_1.png'),
        fuel_2: P('fuels/icon_fuel_2.png'),
        fuel_3: P('fuels/icon_fuel_3.png'),
        fuel_4: P('fuels/icon_fuel_4.png'),
      },
      plantFrame: P('plants/frame.svg'),
      plantBack: P('plants/back.svg'),
      plantArtByKind: {
        fuel_1: P('plants/thumb_fuel_1.jpg'),
        fuel_2: P('plants/thumb_fuel_2.jpg'),
        fuel_3: P('plants/thumb_fuel_3.jpg'),
        fuel_4: P('plants/thumb_fuel_4.jpg'),
        hybrid: P('plants/thumb_hybrid.jpg'),
        eco: P('plants/thumb_eco.jpg'),
      },
      plantCards: {
        fuel_1: P('plants/card_fuel_1.jpg'),
        fuel_2: P('plants/card_fuel_2.jpg'),
        fuel_3: P('plants/card_fuel_3.jpg'),
        fuel_4: P('plants/card_fuel_4.jpg'),
        hybrid: P('plants/card_hybrid.jpg'),
        eco: P('plants/card_eco.jpg'),
      },
      houseTokens: [P('houses/house_1.svg'), P('houses/house_2.svg'), P('houses/house_3.svg'), P('houses/house_4.svg')],
      step3Card: P('plants/step3.svg'),
      decor: {
        emptySlot: P('decor/empty-slot.svg'),
        coin: P('decor/coin.svg'),
        bolt: P('decor/bolt.svg'),
        trophy: P('decor/trophy.svg'),
      },
      cityNodes,
      regionShapes,
      linkLabels,
    },
  };
  fs.mkdirSync(path.join(themeDir, 'packs'), { recursive: true });
  write(path.join(themeDir, 'packs', `${gameId}.json`), JSON.stringify(pack, null, 2) + '\n');

  if (themeId === 'classic_grid') {
    const { fuel, region, regionSoft, player, playerSoft, resource, ...baseColor } = skin.tokens.color;
    const themeManifest = {
      schemaVersion: 3,
      themeId,
      version: skin.version,
      name: skin.name,
      tagline: skin.tagline,
      styleTag: skin.styleTag,
      rarity: skin.rarity,
      price: skin.price,
      isDefault: false,
      preview: { cover: 'preview/cover.svg', screenshots: ['preview/screen-1.svg', 'preview/screen-2.svg'] },
      tokens: { ...skin.tokens, color: baseColor },
    };
    write(path.join(themeDir, 'manifest.json'), JSON.stringify(themeManifest, null, 2) + '\n');
  }

  write(
    path.join(themeDir, themeId === 'classic_grid' ? 'ART_LOG.md' : 'ART_LOG.grid_core.md'),
    `# ART_LOG · ${skin.name}\n\n` +
      `- 本主题资产为**矢量 SVG**，由 \`tools/gen-grid-assets.mjs\` 程序化生成（手绘水彩桌游风：墨线描边 + 水粉平涂 + 羊皮纸/铜/黄铜/蜡封红）。\n` +
      `- 地图底图 \`assets/${gameId}/board/usa.svg\`（1000×760）由设计稿 \`docs/design/grid-classic/prototype/data.js\` 的布局几何生成：6 区 Voronoi 色块 + 深墨区界 + 区域名 + 国境/五大湖/邻国衬底 + 装饰/罗盘/画框；**不含**连接线与节点（由界面按 \`assets.cityNodes\` / \`assets.linkLabels\` / \`assets.regionShapes\` 叠加，保证费用数字牌永远在最上层、未入选区域可降饱和）。\n` +
      `- 电厂卡面 = \`assets/${gameId}/plants/frame.svg\` + \`assets/${gameId}/plants/art_{kind}.svg\`（6 种类型池）+ 运行时叠加编号/燃料/容量数字，因此不需要 42 张独立插画。\n` +
      `- 美术迭代时替换同路径文件即可，无需改代码；替换后跑 \`npm run theme:check\` 校验槽位与体积预算。\n`,
  );

  const size = (p) => {
    let n = 0;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      n += e.isDirectory() ? size(f) : fs.statSync(f).size;
    }
    return n;
  };
  console.log(
    `[gen-grid-assets] ${themeId}/${gameId}: ${(size(dir) / 1024).toFixed(1)} KB（board ${(fs.statSync(path.join(dir, 'board/usa.svg')).size / 1024).toFixed(1)} KB, pack ${(fs.statSync(path.join(themeDir, 'packs', gameId + '.json')).size / 1024).toFixed(1)} KB）`,
  );
}

for (const skin of SPECS) buildSkin(skin);
console.log('[gen-grid-assets] 完成：' + SPECS.map((s) => s.skinId).join(' / '));
