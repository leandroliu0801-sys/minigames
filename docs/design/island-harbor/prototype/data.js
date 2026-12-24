/* ==========================================================================
 * island_core 演示数据镜像（唯一事实来源：docs/games/island-core/data-appendix.md）
 * 只含抽象 ID、数值与默认主题「喵喵甜品屋」的玩法词表（theme-island.md）。
 * 原型专用排版字段不放在这里（本作无地图坐标，仅用数量表达 12 岛格 / 12 城格）。
 * 无 emoji、无位图。
 * ========================================================================== */

const GOOD_IDS = ['good_corn', 'good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee'];
const PLANTATION_IDS = ['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee'];
const ISLAND_TILE_IDS = [...PLANTATION_IDS, 'quarry'];
const ROLE_IDS = ['role_settler', 'role_mayor', 'role_builder', 'role_craftsman', 'role_trader', 'role_captain', 'role_prospector'];
const BUILDING_IDS = [
  'bld_small_indigo', 'bld_small_sugar', 'bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee',
  'bld_small_market', 'bld_hacienda', 'bld_construction_hut', 'bld_small_warehouse', 'bld_hospice',
  'bld_office', 'bld_large_market', 'bld_large_warehouse', 'bld_factory', 'bld_university',
  'bld_harbor', 'bld_wharf', 'bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house',
  'bld_city_hall',
];
const END_REASONS = ['colonists', 'city12', 'vp_pool'];

const GOOD_PRICE = { good_corn: 0, good_indigo: 1, good_sugar: 2, good_tobacco: 3, good_coffee: 4 };
const PLANT_OF_GOOD = {
  good_corn: 'plant_corn', good_indigo: 'plant_indigo', good_sugar: 'plant_sugar',
  good_tobacco: 'plant_tobacco', good_coffee: 'plant_coffee',
};
const GOOD_OF_PLANT = {
  plant_corn: 'good_corn', plant_indigo: 'good_indigo', plant_sugar: 'good_sugar',
  plant_tobacco: 'good_tobacco', plant_coffee: 'good_coffee',
};
const PRODUCTION_BUILDING = {
  good_indigo: 'bld_indigo', good_sugar: 'bld_sugar', good_tobacco: 'bld_tobacco', good_coffee: 'bld_coffee',
};
const SMALL_PRODUCTION_IDS = ['bld_small_indigo', 'bld_small_sugar'];
const LARGE_PRODUCTION_IDS = ['bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee'];
const LARGE_BUILDING_IDS = ['bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house', 'bld_city_hall'];

/* 23 种建筑（顺序同 data-appendix §3；cap = 殖民者圈容量 / spaces = 城市格） */
const BUILDINGS = {
  bld_small_indigo:     { id: 'bld_small_indigo',     cat: 'production',   cost: 1,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_small_sugar:      { id: 'bld_small_sugar',      cat: 'production',   cost: 2,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_indigo:           { id: 'bld_indigo',           cat: 'production',   cost: 3,  vp: 2, col: 2, cap: 3, spaces: 1 },
  bld_sugar:            { id: 'bld_sugar',            cat: 'production',   cost: 4,  vp: 2, col: 2, cap: 3, spaces: 1 },
  bld_tobacco:          { id: 'bld_tobacco',          cat: 'production',   cost: 5,  vp: 3, col: 3, cap: 3, spaces: 1 },
  bld_coffee:           { id: 'bld_coffee',           cat: 'production',   cost: 6,  vp: 3, col: 3, cap: 2, spaces: 1 },
  bld_small_market:     { id: 'bld_small_market',     cat: 'small_violet', cost: 1,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_hacienda:         { id: 'bld_hacienda',         cat: 'small_violet', cost: 2,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_construction_hut: { id: 'bld_construction_hut', cat: 'small_violet', cost: 2,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_small_warehouse:  { id: 'bld_small_warehouse',  cat: 'small_violet', cost: 3,  vp: 1, col: 1, cap: 1, spaces: 1 },
  bld_hospice:          { id: 'bld_hospice',          cat: 'small_violet', cost: 4,  vp: 2, col: 2, cap: 1, spaces: 1 },
  bld_office:           { id: 'bld_office',           cat: 'small_violet', cost: 5,  vp: 2, col: 2, cap: 1, spaces: 1 },
  bld_large_market:     { id: 'bld_large_market',     cat: 'small_violet', cost: 5,  vp: 2, col: 2, cap: 1, spaces: 1 },
  bld_large_warehouse:  { id: 'bld_large_warehouse',  cat: 'small_violet', cost: 6,  vp: 2, col: 2, cap: 1, spaces: 1 },
  bld_factory:          { id: 'bld_factory',          cat: 'small_violet', cost: 7,  vp: 3, col: 3, cap: 1, spaces: 1 },
  bld_university:       { id: 'bld_university',       cat: 'small_violet', cost: 8,  vp: 3, col: 3, cap: 1, spaces: 1 },
  bld_harbor:           { id: 'bld_harbor',           cat: 'small_violet', cost: 8,  vp: 3, col: 3, cap: 1, spaces: 1 },
  bld_wharf:            { id: 'bld_wharf',            cat: 'small_violet', cost: 9,  vp: 3, col: 3, cap: 1, spaces: 1 },
  bld_guild_hall:       { id: 'bld_guild_hall',       cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
  bld_residence:        { id: 'bld_residence',        cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
  bld_fortress:         { id: 'bld_fortress',         cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
  bld_customs_house:    { id: 'bld_customs_house',    cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
  bld_city_hall:        { id: 'bld_city_hall',        cat: 'large_violet', cost: 10, vp: 4, col: 4, cap: 1, spaces: 2 },
};

const BUILDING_INDEX = {};
BUILDING_IDS.forEach((id, i) => { BUILDING_INDEX[id] = i; });

/* 派生常量（data-appendix §3/§5） */
const COLUMN_QUARRY_LIMIT = [1, 2, 3, 4];
const FACTORY_INCOME = [0, 0, 1, 2, 3, 5];
const RESIDENCE_BONUS = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7]; // 下标 = islandFilled 0..12
const FORTRESS_DIVISOR = 3;
const CUSTOMS_HOUSE_DIVISOR = 4;
const CITY_HALL_PER_VIOLET = 1;
const HARBOR_VP = 1;
const CAPTAIN_FIRST_LOAD_VP = 1;
const WHARF_CAPACITY = 11; // 名义容量，不构成约束（R29）
const WAREHOUSE_SLOTS = { small: 1, large: 2, windrose: 1 };
const TRADING_HOUSE_CAPACITY = 4;
const ISLAND_SPACES = 12;
const CITY_SPACES = 12;
const MAX_PER_BUILDING = 1;
const SMALL_MARKET_BONUS = 1;
const LARGE_MARKET_BONUS = 2;
const UNSELECTED_ROLE_BONUS = 1;
const TURN_TIMEOUT_SECONDS = 120;

/* 人数变体表 PLAYER_COUNT_RULES（仅 2/3/4；5 人仅留档） */
const GOODS_SUPPLY_34 = { good_corn: 10, good_indigo: 11, good_sugar: 11, good_tobacco: 9, good_coffee: 9 };
const GOODS_SUPPLY_2 = { good_corn: 8, good_indigo: 9, good_sugar: 9, good_tobacco: 7, good_coffee: 7 };
const PLANT_COUNTS_34 = { plant_corn: 10, plant_indigo: 12, plant_sugar: 11, plant_tobacco: 9, plant_coffee: 8 };
const PLANT_COUNTS_2 = { plant_corn: 7, plant_indigo: 9, plant_sugar: 8, plant_tobacco: 6, plant_coffee: 5 };
const ROLES_IN_PLAY_NO_PROSPECTOR = ['role_settler', 'role_mayor', 'role_builder', 'role_craftsman', 'role_trader', 'role_captain'];
const ROLES_IN_PLAY_WITH_PROSPECTOR = [...ROLES_IN_PLAY_NO_PROSPECTOR, 'role_prospector'];

const PLAYER_COUNT_RULES = {
  2: {
    startDoubloons: 3,
    startingPlantations: ['plant_indigo', 'plant_corn'],
    faceupCount: 3,
    quarryCount: 5,
    plantationCounts: PLANT_COUNTS_2,
    goodsSupply: GOODS_SUPPLY_2,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: 3,
    shipCapacities: [4, 6],
    colonistSupply: 40,
    vpPool: 65,
  },
  3: {
    startDoubloons: 2,
    startingPlantations: ['plant_indigo', 'plant_indigo', 'plant_corn'],
    faceupCount: 4,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_NO_PROSPECTOR,
    roleQuota: 1,
    shipCapacities: [4, 5, 6],
    colonistSupply: 55,
    vpPool: 75,
  },
  4: {
    startDoubloons: 3,
    startingPlantations: ['plant_indigo', 'plant_indigo', 'plant_corn', 'plant_corn'],
    faceupCount: 5,
    quarryCount: 8,
    plantationCounts: PLANT_COUNTS_34,
    goodsSupply: GOODS_SUPPLY_34,
    roleTypesInPlay: ROLES_IN_PLAY_WITH_PROSPECTOR,
    roleQuota: 1,
    shipCapacities: [5, 6, 7],
    colonistSupply: 75,
    vpPool: 100,
  },
};

function buildingSupplyCount(id, n) {
  const b = BUILDINGS[id];
  if (b.cat === 'large_violet') return 1;
  if (b.cat === 'small_violet') return n === 2 ? 1 : 2;
  // production
  if (n === 2) return 2;
  if (id === 'bld_small_indigo' || id === 'bld_small_sugar') return 4;
  return 3;
}

function roleQuotaFor(n) {
  return PLAYER_COUNT_RULES[n].roleQuota;
}

/* ==========================================================================
 * 默认主题词表《喵喵庄园》（cat_patisserie）——原型只用这一套主题
 * ========================================================================== */
const VOCAB = {
  gameTitle: '喵喵庄园',
  scoreUnit: '奶油星',
  terms: {
    doubloon: '奶油币', vp: '奶油星', round: '轮', role: '职业', colonist: '帮工', sanJuan: '休息角',
    plantation: '甜品田', quarry: '饼干矿场', island: '甜品岛', city: '小镇', building: '店铺与工坊',
    goods: '甜品', tradingHouse: '甜品橱窗', cargoShip: '货船', colonistShip: '帮工船', windrose: '小风车',
    warehouse: '储藏箱', governor: '值日总督', privilege: '职业特权', vpPool: '奶油星池', deck: '田块堆',
    discard: '弃牌堆', faceup: '明牌田', stock: '店铺库存', supply: '甜品储备',
  },
  goods: {
    good_corn: { label: '奶油玉米', short: '玉米' },
    good_indigo: { label: '蓝莓酱', short: '蓝莓' },
    good_sugar: { label: '方糖', short: '糖' },
    good_tobacco: { label: '肉桂卷', short: '肉桂' },
    good_coffee: { label: '可可粉', short: '可可' },
  },
  islandTiles: {
    plant_corn: { label: '奶油玉米田', short: '玉米田' },
    plant_indigo: { label: '蓝莓丛', short: '蓝莓丛' },
    plant_sugar: { label: '蔗糖苗圃', short: '蔗田' },
    plant_tobacco: { label: '肉桂树林', short: '肉桂树' },
    plant_coffee: { label: '可可树坡', short: '可可树' },
    quarry: { label: '饼干矿场', short: '矿场' },
  },
  buildings: {
    bld_small_indigo: { label: '蓝莓小坊', short: '蓝莓小坊', desc: '生产铺（1 圈）：被占时，烘焙阶段按你蓝莓丛上的帮工数配对产蓝莓酱，至多 1 罐（同种被占田数与帮工数取较少者）。' },
    bld_small_sugar: { label: '方糖小坊', short: '方糖小坊', desc: '生产铺（1 圈）：被占时，烘焙阶段按你蔗田上的帮工数配对产方糖，至多 1 份（同种被占田数与帮工数取较少者）。' },
    bld_indigo: { label: '蓝莓工坊', short: '蓝莓坊', desc: '生产铺（3 圈）：被占时，按你蓝莓丛上的帮工数配对产蓝莓酱，至多 3 罐（同种被占田数与帮工数取较少者）。' },
    bld_sugar: { label: '方糖工坊', short: '方糖坊', desc: '生产铺（3 圈）：被占时，按你蔗田上的帮工数配对产方糖，至多 3 份（同种被占田数与帮工数取较少者）。' },
    bld_tobacco: { label: '肉桂工坊', short: '肉桂坊', desc: '生产铺（3 圈）：被占时，按你肉桂树上的帮工数配对产肉桂卷，至多 3 份（同种被占田数与帮工数取较少者）。' },
    bld_coffee: { label: '可可工坊', short: '可可坊', desc: '生产铺（2 圈）：被占时，按你可可树上的帮工数配对产可可粉，至多 2 份（同种被占田数与帮工数取较少者）。' },
    bld_small_market: { label: '小甜品摊', short: '小摊', desc: '被占时，叫卖阶段你每卖出 1 份甜品多得 1 枚奶油币。' },
    bld_hacienda: { label: '猫猫小庄园', short: '小庄园', desc: '被占时，拓荒回合可先从田块堆顶盲抽 1 张并立即放上庄园空格（不可弃；不能拿矿场代替这张盲抽），再照常取 1 块矿场或 1 张明牌田。' },
    bld_construction_hut: { label: '饼干小棚', short: '小棚', desc: '被占时，拓荒回合可取 1 块矿场代替明牌田；每回合至多取 1 块矿场（有小庄园的盲抽也不能换成矿场）。' },
    bld_small_warehouse: { label: '小储藏箱', short: '小储藏', desc: '被占时，船长阶段末：风车照常留 1 份，另可整种保留 1 种甜品的全部（选的种不占风车格）。' },
    bld_hospice: { label: '帮工驿站', short: '驿站', desc: '被占时，拓荒阶段放下 1 块田或矿场后，立即从储备（储备空则从帮工船）取 1 名帮工放到这块上；小庄园盲抽的额外田不触发。' },
    bld_office: { label: '接单台', short: '接单台', desc: '被占时，叫卖阶段可卖橱窗里已有的同种甜品（橱窗满 4 份时仍不可卖）。' },
    bld_large_market: { label: '大甜品摊', short: '大摊', desc: '被占时，叫卖阶段每卖出 1 份甜品多得 2 枚奶油币（可与小摊叠加，共 +3）。' },
    bld_large_warehouse: { label: '大储藏箱', short: '大储藏', desc: '被占时，船长阶段末：风车照常留 1 份，另可整种保留 2 种甜品的全部（与小储藏箱合计可整种保留 3 种）。' },
    bld_factory: { label: '甜品工厂', short: '工厂', desc: '被占时，烘焙阶段按你本次实际产出的甜品品种数从银行领奶油币：2 种 1 枚、3 种 2 枚、4 种 3 枚、5 种 5 枚（只产 1 种或没产出为 0；只看品种数，不看桶数）。' },
    bld_university: { label: '甜品学院', short: '学院', desc: '被占时，建筑阶段建成 1 间铺子后，立即从储备（储备空则从帮工船）取 1 名帮工放到新铺子上（多圈生产铺也只 1 名）。' },
    bld_harbor: { label: '奶油码头', short: '码头', desc: '被占时，船长阶段每次把甜品装上货船额外 +1 奶油星（用秘密小码头这次也算，每装一次 +1）。' },
    bld_wharf: { label: '秘密小码头', short: '小码头', desc: '被占时，船长阶段每阶段限 1 次：把 1 种自己的甜品全部交回储备，并立即按份数得奶油星（装完即结算、不在码头留存；容量 11，算一次装货，可叠加码头 +1；其余装货回合仍须正常装货船）。' },
    bld_guild_hall: { label: '甜点师公会', short: '公会', desc: '大铺（被占时终局加分）：每座小生产铺（蓝莓小坊/方糖小坊）+1、每座大生产铺（蓝莓工坊/方糖工坊/肉桂工坊/可可工坊）+2 奶油星；无论铺子是否被占，只看你是否拥有。' },
    bld_residence: { label: '庄园主屋', short: '主屋', desc: '大铺（被占时终局加分）：按庄园已填格数（田 + 矿场）≤9 格 +4、10 格 +5、11 格 +6、12 格 +7 奶油星。' },
    bld_fortress: { label: '布丁城堡', short: '城堡', desc: '大铺（被占时终局加分）：你全部帮工（庄园、小镇与休息角）每 3 名 +1 奶油星，向下取整。' },
    bld_customs_house: { label: '甜点海关', short: '海关', desc: '大铺（被占时终局加分）：对局中已获得的奶油星（奶油星筹码 + 星池用尽后的记账分；不含铺子印刷分和终局加分）每 4 点 +1，向下取整。' },
    bld_city_hall: { label: '甜品议事厅', short: '议事厅', desc: '大铺（被占时终局加分）：你小镇里每座「公共铺」+1 奶油星（公共铺 = 小型公共铺 + 大型公共铺，共 17 种，全部非生产铺，含议事厅自身，未占用也计；蓝莓小坊、方糖小坊、蓝莓工坊、方糖工坊、肉桂工坊、可可工坊这 6 种生产铺不计）。小生产每座 +1 / 大生产每座 +2 的是「甜点师公会」。' },
  },
  roles: {
    role_settler: { label: '拓荒猫', short: '拓荒', desc: '选角者可取 1 块矿场或 1 张明牌田（可放弃）；其余猫猫顺时针各取 1 张明牌田。' },
    role_mayor: { label: '管家猫', short: '管家', desc: '选角者先从储备取 1 名帮工；再从帮工船逐人取 1 名，之后重排安置全部帮工。' },
    role_builder: { label: '建筑猫', short: '建筑', desc: '选角者亲自建造少付 1 枚奶油币；每人 1 次建造机会（可放弃）。' },
    role_craftsman: { label: '烘焙猫', short: '烘焙', desc: '全员按帮工结算产出；选角者本次有产出时，可再额外领 1 份甜品。' },
    role_trader: { label: '叫卖猫', short: '叫卖', desc: '选角者亲自卖出多得 1 枚奶油币；每人 1 次卖出（可放弃），橱窗满 4 份即结束。' },
    role_captain: { label: '船长猫', short: '船长', desc: '选角者本阶段首次装货 +1 奶油星；全员必须选择合法装货，阶段末处理仓储并清空满船。' },
    role_prospector: { label: '淘金猫', short: '淘金', desc: '拿走卡上全部奶油币，再从银行取 1 枚（无行动阶段）。' },
  },
  ui: {
    'lobby.meta': '{n} 人 · 约 60～90 分钟',
    'top.round': '第 {round} 轮',
    'top.yourTurn': '轮到你',
    'top.waiting': '等待 {player}',
    'top.bot': '托管中',
    'top.governor': '值日总督 {player}',
    'phase.ROLE_SELECT': '选职业',
    'phase.SETTLER_HACIENDA': '小庄园盲抽',
    'phase.SETTLER_PICK': '拓荒猫选田',
    'phase.MAYOR_TAKE': '管家猫请帮工',
    'phase.MAYOR_PLACE': '管家猫安排帮工',
    'phase.BUILDER': '建筑猫盖铺子',
    'phase.CRAFTSMAN': '烘焙猫领甜品',
    'phase.TRADER': '叫卖猫卖甜品',
    'phase.CAPTAIN': '船长猫装货',
    'phase.CAPTAIN_STORE': '船长猫仓储',
    'phase.GAME_OVER': '结算',
    'tab.players': '猫猫',
    'tab.island': '庄园',
    'tab.city': '店铺',
    'tab.goods': '甜品',
    'goods.market': '今日行情',
    'goods.hold': '持有',
    'town.title': '我的小镇',
    'drawer.role_select': '选择职业',
    'drawer.settler': '拓荒猫 · 选一块田',
    'drawer.mayor_take': '管家猫 · 请帮工',
    'drawer.mayor_place': '管家猫 · 安排帮工',
    'drawer.builder': '建筑猫 · 盖一间铺子',
    'drawer.craftsman': '烘焙猫 · 额外领 1 份',
    'drawer.trader': '叫卖猫 · 卖出 1 份',
    'drawer.captain': '船长猫 · 装货',
    'drawer.captain_store': '船长猫 · 仓储',
    'sheet.rules': '玩法速览',
    'sheet.log': '对局记录',
    'sheet.player': '猫猫档案',
    'sheet.building': '铺子详情',
    'sheet.island': '甜品岛详情',
    'sheet.result': '结算',
    'game.hand': '可建铺子推荐',
    'game.islandMore': '还有 {n} 块田 · 点开看岛屿详情',
    'action.choose_role': '选择这份职业',
    'action.hacienda_draw': '盲抽并放上岛',
    'action.skip_hacienda': '不盲抽',
    'action.take_tile': '取所选板块',
    'action.pass_pick': '放弃取牌',
    'action.take_colonist': '取 1 名帮工',
    'action.pass_take': '放弃取船',
    'action.confirm_place': '确认安置',
    'action.suggest_place': '按建议分配',
    'action.build': '盖这间铺子',
    'action.pass_build': '放弃建造',
    'action.take_extra': '领取这份甜品',
    'action.skip_extra': '不领取',
    'action.sell': '卖出',
    'action.pass_sell': '放弃卖出',
    'action.load': '装货',
    'action.confirm_store': '确认仓储',
    'action.suggest_store': '按建议保留',
    'action.confirm_pass': '确认放弃？',
    'action.confirm_wharf': '确认小码头装货',
    'game.you': '你',
    'game.vp_hidden': '?',
    'game.islandSpaces': '庄园格 {n}/12',
    'game.citySpaces': '小镇格 {n}/12',
    'game.capacity': '圈 {n}',
    'game.unoccupied': '未占不加分',
    'game.duplicateGood': '重复种类',
    'game.wharfOnce': '本阶段 1 次',
    'game.soldOut': '售罄',
    'game.owned': '已拥有',
    'game.noSpace': '格位不足',
    'game.noMoney': '奶油币不足',
    'game.deck': '田块堆 {n}',
    'game.discard': '弃牌 {n}',
    'game.quarrySupply': '矿场堆 {n}',
    'game.colonistShip': '帮工船 {n}',
    'game.colonistSupply': '帮工储备 {n}',
    'game.vpPool': '奶油星池 {n}',
    'game.costBreak': '基价 {base} − 矿场 {quarry} − 职业 −{privilege} = {cost}',
    'game.priceBreak': '基价 {base} + 摊点 {market} + 职业 +{privilege} = {price}',
    'game.freeSpaces': '空小镇格 {n}',
    'game.mayorSummary': '全部 {total} · 圈 {circles} · 实放 {must}',
    'game.rolesTaken': '已选：{list}',
    'game.quota': '配额 {picked}/{quota}',
    'game.harborBonus': '码头 +{n}',
    'game.captainBonus': '首装 +{n}',
    'game.storeSlots': '可整种保留 {n} 种',
    'game.windrose': '小风车（留 1 份）',
    'game.returnsPreview': '保留 {kept} → 退回 {returned}',
    'game.haciendaHint': '盲抽堆顶 1 张并立即放上庄园（不选格）',
    'game.settlerHint': '先点一张明牌田或矿场选中（带「已选」角标），再点下方粉色「取所选板块」',
    'game.settlerSelected': '已选：{tile} · 点下方粉色「取所选板块」确认，或再点其他田更换',
    'game.stockHint': '点任意铺子看能力与造价；你的 12 格小镇已移到「庄园」页',
    'game.stockLegend': '粉角标＝你已拥有 · 灰色＝售罄',
    'game.picked': '已选',
    'game.roleOffDesc': '{n} 人局按原版规则不使用；2 人 / 4 人局可选',
    'game.roleOffPill': '{n} 人局不用：{role}',
    'game.roleOffToast': '{n} 人局不用{role} · 开 2 人 / 4 人局可选',
    'game.buildScroll': '共 {n} 间可建 · 上下滑动查看',
    'game.buildPicked': '已选：{name}',
    'game.buildHint': '点一间铺子（选中后带「已选」角标）再点下方粉色「盖这间铺子」；列表可上下滑动',
    'announce.pass_hacienda': '{player} 不盲抽',
    'announce.pass_pick': '{player} 放弃了取牌',
    'announce.pass_take': '{player} 放弃了帮工',
    'announce.pass_build': '{player} 放弃建造',
    'announce.pass_extra': '{player} 不领额外甜品',
    'announce.pass_sell': '{player} 放弃卖出',
    'announce.done': '{player} 结束行动',
    'announce.round_start': '第 {round} 轮 · {player} 值日',
    'announce.round_end': '第 {round} 轮结束 · {player} 下轮值日',
    'game.traderHint': '橱窗已有同种甜品需接单台才能再卖',
    'game.captainHint': '必须装 1 种甜品（无放弃）',
    'game.storeHint': '至少退回 1 份；整种保留占 1 格',
    'game.loadSummary': '装 {count} 份 {good} → 得 {vp} 奶油星',
    'bldcat.production': '生产铺',
    'bldcat.small_violet': '小型公共铺',
    'bldcat.large_violet': '大型公共铺',
    'bldcat.production.short': '生产',
    'bldcat.small_violet.short': '小公共',
    'bldcat.large_violet.short': '大公共',
    'game.bldLegend': '色标区分：生产铺 / 小型公共铺 / 大型公共铺（占 2 格）；「公共铺」= 小型 + 大型公共铺（共 17 种，议事厅按此加分）',
    'game.endTag': '触发终局',
    'game.endTriggered': '终局已触发 · 本圈结束后结算',
    'game.endWarnCity': '建成后会填满小镇 12 格：本圈结束后立即结算排名',
    'game.endWarnVp': '本次装货会用尽奶油星池（剩余 {n}）：本圈结束后立即结算排名',
    'game.endWarnColonists': '本轮安置后帮工储备不足下轮补充：本圈结束后立即结算排名',
    'game.oneSpaceHint': '只剩 1 格空位：只可建占 1 格的铺子；占 2 格的大型公共铺不可建',
    'game.supplyTip': '帮工储备 / 奶油星池用尽，或小镇 12 格填满，都会在本圈结束后结算',
    'confirm.endTitle': '这一步会触发终局结算',
    'confirm.endCity': '你的小镇 12 格即将全部填满。',
    'confirm.endVp': '这次装货会用尽奶油星池（剩余 {n} 枚）。',
    'confirm.endColonists': '本轮安置后，帮工储备只剩 {supply} 名，不足以下轮补充 {need} 名。',
    'confirm.endNote': '确认后本圈仍会正常走完，圈末立即结算并公布排名。',
    'confirm.endGo': '继续 · 触发结算',
    'confirm.endBack': '再想想',
    'goods.wharfLoaded': '本阶段已装：{good} ×{count} → +{vp} 奶油星',
    'goods.wharfReady': '本阶段尚未使用（可用 1 次）',
    'goods.wharfIdle': '仅船长阶段可用：把 1 种持有甜品的全部交回储备，按份数得奶油星（不占货船）',
    'goods.wharfUnstaffed': '还没有帮工驻守：派 1 名帮工后才生效',
    'goods.wharfUsed': '本阶段已使用',
    'log.produceBlocked': '（{list} 未能产出：储备已被先手领完）',
    'game.exit.stay': '继续烘焙',
    'game.exit.auto': '交给猫猫托管',
    'rules.1': '每轮依次选职业 → 执行该职业行动；全员选满配额即轮末，未选职业各 +1 奶油币。',
    'rules.2': '盖铺子付奶油币；矿场按列数抵扣，建筑猫亲自盖再 −1；每人每种铺子至多 1 间。',
    'rules.3': '帮工安排在田块或铺子的圈上，被占即生效；放不下的进休息角。',
    'rules.4': '烘焙猫按帮工结算产出（工厂被占时按本次实际产出的品种数领钱：2/3/4/5 种 → 1/2/3/5 枚）；叫卖猫卖进橱窗，船长猫强制装货并在阶段末仓储。',
    'rules.5': '5 种大铺子只有被占才在终局加分（主屋、城堡、公会、海关、议事厅）。',
    'rules.6': '奶油星对别人保密；奶油星池用尽、小镇 12 格填满或帮工不足都会触发终局。',
    'result.title': '庄园打烊 · 结算',
    'result.reason.colonists': '帮工不够了',
    'result.reason.city12': '小镇 12 格已满',
    'result.reason.vp_pool': '奶油星池用尽',
    'result.score': '总奶油星',
    'result.vp': '奶油星（筹码/记账）',
    'result.buildingVp': '铺子印刷分',
    'result.largeBonus': '大铺子加分',
    'result.doubloons': '剩余奶油币',
    'result.goodsCount': '剩余甜品',
    'result.tiebreak': '平局分（币 + 货）',
    'result.islandFilled': '已填庄园格',
    'result.buildings': '铺子数',
    'result.colonists': '帮工数',
    'result.citySpaces': '已用小镇格',
    'result.again': '再经营一局',
    'err.NOT_YOUR_TURN': '还没轮到你哦',
    'err.INVALID_ACTION': '这样做不行',
    'err.ROLE_NOT_AVAILABLE': '这份职业本局不在场',
    'err.ROLE_ALREADY_TAKEN': '这份职业已被选走',
    'err.NO_HACIENDA': '没有小庄园不能盲抽',
    'err.NO_SPACE': '庄园已经满了',
    'err.TILE_NOT_AVAILABLE': '这张田不在明牌里',
    'err.QUARRY_UNAVAILABLE': '矿场堆空了或没资格取',
    'err.SHIP_EMPTY': '帮工船已经空了',
    'err.ALREADY_PASSED': '你已经放弃过了',
    'err.INVALID_PLACEMENT': '帮工还没安排完或放多了',
    'err.BUILDING_UNAVAILABLE': '这种铺子已经没有库存',
    'err.ALREADY_OWNED': '已经有一间这种铺子了',
    'err.NOT_ENOUGH_SPACES': '小镇格位不够',
    'err.NOT_ENOUGH_MONEY': '奶油币不够',
    'err.GOOD_NOT_AVAILABLE': '没有这份甜品',
    'err.GOOD_NOT_PRODUCIBLE': '这份甜品不能额外领',
    'err.SUPPLY_EMPTY': '储备里已经没有这种货了',
    'err.TRADE_HOUSE_FULL': '橱窗已经摆满了',
    'err.DUPLICATE_GOOD': '橱窗已有同种，需接单台',
    'err.ILLEGAL_LOAD': '这船装不下或不能这样装',
    'err.WHARF_UNAVAILABLE': '小码头本阶段用过了',
    'err.INVALID_STORAGE': '保留方案不对（种类或风车超了）',
  },
};

/* 日志辅助文案（theme-island.md §3 补充） */
VOCAB.ui['log.listSep'] = '、';
VOCAB.ui['log.shortfall'] = '（储备不足，剩余全部上船）';
VOCAB.ui['log.factory'] = '，工厂收入 {n} 枚奶油币';
VOCAB.ui['log.none'] = '无';
VOCAB.ui['reason.take.privilege'] = '职业特权';
VOCAB.ui['reason.take.ship'] = '帮工船';
VOCAB.ui['reason.hospice'] = '帮工驿站';
VOCAB.ui['reason.university'] = '甜品学院';
VOCAB.ui['reason.source.faceup'] = '明牌田';
VOCAB.ui['reason.source.quarry'] = '矿场';
VOCAB.ui['reason.colonists'] = '帮工不够了';
VOCAB.ui['reason.city12'] = '小镇 12 格已满';
VOCAB.ui['reason.vp_pool'] = '奶油星池用尽';

/* 20 种 IslandEvent 的日志模板（《喵喵庄园》版） */
const LOG_TEMPLATES = {
  ROUND_START: '—— 第 {round} 轮 · {player} 值日 ——',
  ROLE_SELECTED: '{player} 选了{role}，拿走 {coins} 枚奶油币',
  HACIENDA_TILE: '{player} 的小庄园盲抽到{tile}并立刻种下',
  TILE_TAKEN: '{player} 拿下{tile}（{source}）',
  TILES_REPLENISHED: '明牌补进 {n} 张，弃掉 {m} 张',
  COLONIST_PLACED: '{player} 的{building}住进 1 名帮工（{reason}）',
  COLONIST_TAKEN: '{player} 从{reason}取走 1 名帮工',
  COLONISTS_PLACED: '{player} 安排了 {placed} 名帮工，{sanJuan} 名在休息角',
  COLONIST_SHIP_REFILLED: '帮工船补进 {added} 名（需要 {need}）{shortfall}',
  BUILDING_BUILT: '{player} 盖好了{building}，付 {coins} 枚奶油币',
  GOODS_PRODUCED: '{player} 产出：{list}{factory}{blocked}',
  EXTRA_GOOD_TAKEN: '{player} 额外领了 1 份{good}',
  GOOD_SOLD: '{player} 卖出 1 份{good}，得 {price} 枚奶油币',
  TRADING_HOUSE_EMPTIED: '橱窗被摆满了，{n} 份甜品退回储备',
  GOODS_SHIPPED: '{player} 把 {count} 份{good}装上货船，得 {vp} 奶油星',
  WHARF_USED: '{player} 用秘密小码头送出 {count} 份{good}，得 {vp} 奶油星',
  GOODS_STORED: '{player} 仓储：保留 {kept}，退回 {returned}',
  SHIPS_UNLOADED: '装满的货船卸货：{list}',
  ROUND_ENDED: '第 {round} 轮结束，{player} 下轮值日；未选职业：{roles}',
  GAME_OVER: '庄园打烊！正在结算奶油星…',
};

const DEFAULT_BOT_NAMES = ['你', '橘猫厨师', '布丁店长', '奶油学徒'];
