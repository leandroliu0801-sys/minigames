/**
 * S24 · 五款桌游规则手册内容（大厅「30 秒速览」+ 电力公司 / 波多黎各完整手册）
 *
 * 词汇随主题切换（猫主题一套、经典主题一套），与 themes/{cat_patisserie,classic_grid}/packs 里的词表保持一致：
 *   糖果工坊 ↔ 电力公司（烤炉/糖料/甜品镇/糖果屋/糖果币 ↔ 电厂/燃料/城市/房屋/电力币）
 *   喵喵庄园 ↔ 波多黎各（帮工/甜品田/奶油币/奶油星 ↔ 殖民者/种植园/金币/声望）
 * 金额 / 收入表 / 人数规则取自 grid-core 与 island-core 的官方规则数据（本地常量，避免主包引入内核包）。
 */
import type { RulesBlock, RulesBook, RulesLegendItem, RulesPage } from './rules-book.ts';

export type RulesMode = 'cat' | 'classic';
export type RulesGameKey = 'gems' | 'gizmos' | 'grid' | 'island' | 'habitat';

export const RULES_GAME_KEYS: readonly RulesGameKey[] = ['gems', 'gizmos', 'grid', 'island', 'habitat'];

/** 主题 id → 词汇模式（classic_grid 走经典原版词，其余走喵喵词） */
export function rulesModeOf(themeId: string | undefined | null): RulesMode {
  return themeId === 'classic_grid' ? 'classic' : 'cat';
}

/** 兼容 'grid' 与 'grid_core' 两种写法 */
export function rulesGameKeyOf(gameId: string | undefined | null): RulesGameKey {
  const g = String(gameId || '').replace(/_core$/, '');
  if (g === 'gems' || g === 'gizmos' || g === 'grid' || g === 'island' || g === 'habitat') return g;
  return 'gems';
}

/* ========================================================================== *
 * 官方数据快照（与 packages/games/* 保持一致）
 * ========================================================================== */

/** grid-core PAYMENT_TABLE：可供电城市 0~20 → 收入 */
const PAY: number[] = [10, 22, 33, 44, 54, 64, 73, 82, 90, 98, 105, 112, 118, 124, 129, 134, 138, 142, 145, 148, 150];

const GRID_COUNTS = [
  { n: 2, regions: 3, removed: 8, maxPlants: 4, step2: 10, end: 21 },
  { n: 3, regions: 3, removed: 8, maxPlants: 3, step2: 7, end: 17 },
  { n: 4, regions: 4, removed: 4, maxPlants: 3, step2: 7, end: 17 },
];

/* ========================================================================== *
 * 通用小工具
 * ========================================================================== */

function tip(text: string, tone: 'info' | 'good' | 'warn' = 'info'): RulesBlock {
  return { kind: 'tip', tone, text };
}

function page(id: string, tab: string, title: string, subtitle: string | undefined, blocks: RulesBlock[]): RulesPage {
  return { id, tab, title, subtitle, blocks };
}

function book(gameId: string, title: string, pages: RulesPage[]): RulesBook {
  return { gameId, title, pages };
}

/* ========================================================================== *
 * 一、大厅「30 秒速览」（每款 1 页：目标 + 流程 + 得分 + 新手提示）
 * ========================================================================== */

/* ---------- gems：喵喵甜品屋 / 璀璨宝石 ---------- */

function gemsQuick(mode: RulesMode): RulesBook {
  const cat = mode === 'cat';
  const w = cat
    ? {
        name: '喵喵甜品屋',
        card: '甜品',
        res: '食材',
        bonus: '常备食材',
        bank: '甜品柜',
        wild: '金蜂蜜',
        wildUnit: '罐',
        patron: '猫猫美食家',
        vp: '美味星',
        gather: '收集',
        buy: '烘焙',
        reserve: '预留',
        held: '手头食材',
      }
    : {
        name: '璀璨宝石',
        card: '珍宝',
        res: '宝石',
        bonus: '宝石折扣',
        bank: '宝石银行',
        wild: '鎏金锭',
        wildUnit: '块',
        patron: '贵族',
        vp: '声望',
        gather: '拿取',
        buy: '购买',
        reserve: '预留',
        held: '手头珍宝',
      };
  const pg = page('quick', '速览', `${w.name} · 30 秒看懂`, cat ? '收集食材、烘焙甜品，靠常备食材和猫猫美食家攒美味星' : '拿取宝石、购买珍宝，靠宝石折扣和贵族攒声望', [
    { kind: 'lead', text: `**目标**：回合里只做一件事——${w.gather}${w.res}或${w.buy}${w.card}，用${w.bonus}滚折扣，先攒够${w.vp}的人获胜。2~4 人 · 约 20 分钟。` },
    {
      kind: 'flow',
      title: '一回合只做一件事',
      nodes: [
        {
          label: '① 四选一行动',
          sub: `**${w.gather}** 3 种不同${w.res} / 同一种拿 2 个（${w.bank}至少剩 4 个）/ **${w.reserve}** 1 张${w.card}并附赠 1 ${w.wildUnit}${w.wild} / **${w.buy}** 1 张买得起的${w.card}。`,
        },
        {
          label: '② 折扣与上限',
          sub: `${w.buy}过的${w.card}永久提供 1 份${w.bonus}（同类${w.card}限抵 1 份）；${w.wild}可 1:1 抵任何缺的${w.res}；${w.held}超过 **10 份** 要放回多余再结束回合。`,
        },
        {
          label: `③ ${w.patron}来访`,
          sub: `${w.bonus}满足要求就自动得到 1 位${w.patron}的青睐；同时满足多位只能选 1 位。`,
        },
        {
          label: '④ 有人达标 → 本轮走完',
          sub: `任意玩家达到目标${w.vp}后触发终局倒计时，本轮所有人走完后结算。`,
        },
      ],
    },
    {
      kind: 'steps',
      title: '怎么赢',
      items: [
        `${w.card}右上角的${w.vp}永久计入总分，${w.patron}也会带来${w.vp}。`,
        `${w.vp}最多者胜；同${w.vp}时${w.card}数量更少者胜。`,
      ],
    },
    tip(`新手先抢带${w.bonus}的低级${w.card}（最便宜又好滚雪球），别囤超过 10 份${w.res}；早点凑${w.patron}。`, 'good'),
  ]);
  return book('gems_core', cat ? '喵喵甜品屋' : '璀璨宝石', [pg]);
}

/* ---------- gizmos：爆珠糖屋 / 爆珠发明 ---------- */

function gizmosQuick(mode: RulesMode): RulesBook {
  const cat = mode === 'cat';
  const w = cat
    ? { name: '爆珠糖屋', card: '发明', gems: '爆珠', pool: '爆珠池', display: '展示区', research: '研究', build: '建造', file: '存档', pick: '挑选', converter: '转化器', vp: '甜心值', flavors: '4 种口味' }
    : { name: '爆珠发明', card: '造物', gems: '爆珠', pool: '能量行', display: '图纸台', research: '研究', build: '建造', file: '存档', pick: '拿取', converter: '转化器', vp: '声望', flavors: '4 种颜色' };
  const pg = page('quick', '速览', `${w.name} · 30 秒看懂`, '', [
    { kind: 'lead', text: `**目标**：${w.pick}${w.gems}、${w.build}${w.card}，让已建成的${w.card}连锁触发滚雪球，攒最高的${w.vp}。2~4 人 · 约 45 分钟。` },
    {
      kind: 'flow',
      title: '每回合从四件事里选一件',
      nodes: [
        {
          label: '① 做一件事',
          sub: `从${w.pool}**${w.pick}** 1 颗${w.gems} / **${w.build}** 1 张付得起的${w.card} / 把${w.display}的 1 张卡**${w.file}**进档案夹 / **${w.research}** 某个等级的牌堆（拿 1 张或升 1 级）。`,
        },
        {
          label: '② 连锁触发',
          sub: `已建成的${w.card}立刻连锁结算效果，每张卡每回合只触发 1 次；${w.converter}在支付时把${w.gems}当别的${cat ? '口味' : '颜色'}用，用过本回合不能再触发。`,
        },
        {
          label: '③ 手牌上限',
          sub: `${w.gems}共 ${w.flavors}，手头最多 **5 颗**；满了再${w.pick}会先弃掉最少的那种。卡的效果可能限定${cat ? '口味' : '颜色'}或等级。`,
        },
        {
          label: '④ 终局结算',
          sub: `有人建到 **16 张${w.card}**（含初始）或 **4 张 3 级${w.card}** 时触发终局，其他人各再行动 1 次后结算。`,
        },
      ],
    },
    {
      kind: 'steps',
      title: '怎么赢',
      items: [
        `${w.vp}最高者胜；同分比${w.card}数量，再多者胜；仍同则比手头${w.gems}数。`,
        `档案夹里的卡对手看不到，只有建出来才会持续生效；研究高等级牌要拿得起 3 级卡。`,
      ],
    },
    tip(`先建便宜的「${w.pick} / ${w.build}」连锁卡，让一个回合能多做几步；3 级${w.card}是终结比赛的关键。`, 'good'),
  ]);
  return book('gizmos_core', w.name, [pg]);
}

/* ---------- grid：糖果工坊 / 电力公司 ---------- */

type GridW = {
  name: string;
  plant: string;
  fuel: string;
  fuels: string[];
  city: string;
  house: string;
  coin: string;
  region: string;
  pipe: string;
  power: string;
  eco: string;
  hybrid: string;
  plantCard: string;
};

const GRID_W: Record<RulesMode, GridW> = {
  cat: {
    name: '糖果工坊',
    plant: '烤炉',
    fuel: '糖料',
    fuels: ['糖块', '糖浆', '糖纸', '跳跳糖'],
    city: '甜品镇',
    house: '糖果屋',
    coin: '糖果币',
    region: '口味区',
    pipe: '糖管',
    power: '供电',
    eco: '阳光',
    hybrid: '双拼',
    plantCard: '烤炉卡',
  },
  classic: {
    name: '电力公司',
    plant: '电厂',
    fuel: '燃料',
    fuels: ['煤炭', '石油', '垃圾', '铀'],
    city: '城市',
    house: '房屋',
    coin: '电力币',
    region: '区域',
    pipe: '连接',
    power: '发电',
    eco: '环保',
    hybrid: '混合',
    plantCard: '电厂卡',
  },
};

function gridQuick(mode: RulesMode): RulesBook {
  const g = GRID_W[mode];
  const pg = page('quick', '速览', `${g.name} · 30 秒看懂`, '', [
    {
      kind: 'lead',
      text: `**目标**：竞拍${g.plant}、采购${g.fuel}、在${g.region}扩建${g.city}，${g.power}赚${g.coin}；结束时${g.power}能力最强的人获胜。2~4 人 · 约 60 分钟。`,
    },
    {
      kind: 'flow',
      title: '一回合 5 个阶段',
      nodes: [
        { label: '① 确定顺序', sub: `${g.city}更多者先行动；平手看最高编号${g.plant}更大者。第 1 回合随机。` },
        { label: `② 竞拍${g.plant}`, sub: `轮流提名和出价，价高者得；每人每回合最多买 1 座，第 1 回合必须买。` },
        { label: `③ 采购${g.fuel}`, sub: `倒序行动，${g.fuel}买得越多单价越高；不超过现金和储存上限。` },
        { label: `④ 扩建${g.city}`, sub: `倒序花「${g.house}价 + ${g.pipe}费」建${g.house}；第一座${g.city}免${g.pipe}费。` },
        { label: `⑤ ${g.power}收钱`, sub: `选要运行的${g.plant}烧掉${g.fuel}，按可供${g.city}数查收入表领${g.coin}；随后补充${g.fuel}并刷新${g.plant}市场。` },
      ],
    },
    {
      kind: 'steps',
      title: '记住这 3 件事',
      items: [
        `阶段（Step）决定每座${g.city}能放几座${g.house}：阶段 1 只能 1 座，阶段 2 可 2 座，阶段 3 可 3 座。`,
        `收入看「实际可供${g.city}数」：供得越多领得越多，最高 20 座封顶 ${PAY[20]} ${g.coin}（一座都不运行也拿 ${PAY[0]}）。`,
        `终局：阶段 4 结束时有人${g.city}达到终局线（2 人 21 座，3~4 人 17 座）立即结束；先比可${g.power}${g.city}数，再比${g.coin}，再比${g.city}数。`,
      ],
    },
    tip(`新手先抢便宜又能回本的${g.plant}，保证每回合都能${g.power}；别让${g.city}数比自己的${g.power}能力多太多。`, 'good'),
  ]);
  return book('grid_core', g.name, [pg]);
}

/* ---------- island：喵喵庄园 / 波多黎各 ---------- */

type IslandW = {
  name: string;
  coin: string;
  vp: string;
  colonist: string;
  city: string;
  tile: string;
  quarry: string;
  goods: string;
  warehouse: string;
  windrose: string;
  trader: string;
  ship: string;
  governor: string;
  role: string;
  round: string;
  sanJuan: string;
  bld: string;
  goodsNames: string[];
  tileNames: string[];
  roleNames: Record<string, string>;
  bldNames: Record<string, string>;
};

const ISLAND_W: Record<RulesMode, IslandW> = {
  cat: {
    name: '喵喵庄园',
    coin: '奶油币',
    vp: '奶油星',
    colonist: '帮工',
    city: '小镇',
    tile: '甜品田',
    quarry: '饼干矿场',
    goods: '甜品',
    warehouse: '储藏箱',
    windrose: '小风车',
    trader: '甜品橱窗',
    ship: '货船',
    governor: '值日总督',
    role: '职业',
    round: '轮',
    sanJuan: '休息角',
    bld: '铺子',
    goodsNames: ['奶油玉米', '蓝莓酱', '方糖', '肉桂卷', '可可粉'],
    tileNames: ['奶油玉米田', '蓝莓丛', '蔗糖苗圃', '肉桂树林', '可可树坡', '饼干矿场'],
    roleNames: {
      role_settler: '拓荒猫',
      role_mayor: '管家猫',
      role_builder: '建筑猫',
      role_craftsman: '烘焙猫',
      role_trader: '叫卖猫',
      role_captain: '船长猫',
      role_prospector: '淘金猫',
    },
    bldNames: {
      bld_small_indigo: '蓝莓小坊',
      bld_small_sugar: '方糖小坊',
      bld_indigo: '蓝莓工坊',
      bld_sugar: '方糖工坊',
      bld_tobacco: '肉桂工坊',
      bld_coffee: '可可工坊',
      bld_small_market: '小甜品摊',
      bld_hacienda: '猫猫小庄园',
      bld_construction_hut: '饼干小棚',
      bld_small_warehouse: '小储藏箱',
      bld_hospice: '帮工驿站',
      bld_office: '接单台',
      bld_large_market: '大甜品摊',
      bld_large_warehouse: '大储藏箱',
      bld_factory: '甜品工厂',
      bld_university: '甜品学院',
      bld_harbor: '奶油码头',
      bld_wharf: '秘密小码头',
      bld_guild_hall: '甜点师公会',
      bld_residence: '庄园主屋',
      bld_fortress: '布丁城堡',
      bld_customs_house: '甜点海关',
      bld_city_hall: '甜品议事厅',
    },
  },
  classic: {
    name: '波多黎各',
    coin: '金币',
    vp: '声望',
    colonist: '殖民者',
    city: '城市',
    tile: '种植园',
    quarry: '采石场',
    goods: '货物',
    warehouse: '仓库',
    windrose: '风向标',
    trader: '贸易站',
    ship: '货船',
    governor: '总督',
    role: '角色',
    round: '圈',
    sanJuan: '圣胡安',
    bld: '建筑',
    goodsNames: ['玉米', '靛蓝', '糖', '烟草', '咖啡'],
    tileNames: ['玉米田', '靛蓝园', '甘蔗园', '烟草园', '咖啡园', '采石场'],
    roleNames: {
      role_settler: '拓荒者',
      role_mayor: '市长',
      role_builder: '建筑师',
      role_craftsman: '工匠',
      role_trader: '商人',
      role_captain: '船长',
      role_prospector: '淘金者',
    },
    bldNames: {
      bld_small_indigo: '小靛蓝厂',
      bld_small_sugar: '小糖厂',
      bld_indigo: '大靛蓝厂',
      bld_sugar: '大糖厂',
      bld_tobacco: '烟草厂',
      bld_coffee: '咖啡厂',
      bld_small_market: '小市场',
      bld_hacienda: '庄园',
      bld_construction_hut: '建筑小屋',
      bld_small_warehouse: '小仓库',
      bld_hospice: '收容所',
      bld_office: '办事处',
      bld_large_market: '大市场',
      bld_large_warehouse: '大仓库',
      bld_factory: '工厂',
      bld_university: '大学',
      bld_harbor: '海港',
      bld_wharf: '码头',
      bld_guild_hall: '公会大厅',
      bld_residence: '官邸',
      bld_fortress: '要塞',
      bld_customs_house: '海关',
      bld_city_hall: '市政厅',
    },
  },
};

function islandQuick(mode: RulesMode): RulesBook {
  const w = ISLAND_W[mode];
  const pg = page('quick', '速览', `${w.name} · 30 秒看懂`, '', [
    {
      kind: 'lead',
      text: `**目标**：轮流选${w.role}、拿${w.tile}、派${w.colonist}生产${w.goods}，卖${w.goods}赚${w.coin}、装${w.ship}拿${w.vp}，再盖${w.bld}扩张。2~4 人 · 约 60~90 分钟。`,
    },
    {
      kind: 'flow',
      title: `一${w.round}怎么走`,
      nodes: [
        { label: `① 轮流选${w.role}`, sub: `从${w.governor}开始顺时针选；选中立刻拿走卡上的${w.coin}，然后执行这个${w.role}的行动。` },
        { label: '② 全员参与行动', sub: `其他人也按顺序参与（取${w.tile}、取${w.colonist}、卖${w.goods}、装上${w.ship}…）；2 人局每人每${w.round}可选 3 个${w.role}。` },
        { label: `③ ${w.round}末结算`, sub: `没被选走的${w.role}卡各 +1 ${w.coin}；${w.governor}轮换下一位，开始新一${w.round}。` },
        {
          label: '④ 终局条件',
          sub: `${w.colonist}断供 / 有人占满 12 格${w.city} / ${w.vp}池拿空——任一触发后本${w.round}走完即结算。`,
        },
      ],
    },
    {
      kind: 'steps',
      title: '三条得分路',
      items: [
        `盖${w.bld}：${w.bld}本身带${w.vp}；大${w.bld}被${w.colonist}占用还有终局加分。`,
        `装${w.ship}：每装 1 份${w.goods}得 1 ${w.vp}；卖${w.goods}换${w.coin}，再滚起来盖更多${w.bld}。`,
        `终局总分 = 已得${w.vp} + ${w.bld}印刷${w.vp} + 大${w.bld}终局加分；最高者胜，平手比${w.coin} + 手上${w.goods}份数。`,
      ],
    },
    tip(`新手优先拿${w.quarry}（盖${w.bld}打折）和便宜的${w.tile}；有${w.colonist}就往生产${w.bld}上放，先跑通「产${w.goods} → 卖 / 装${w.ship}」。`, 'good'),
  ]);
  return book('island_core', w.name, [pg]);
}

/* ---------- habitat：喵喵林间 / 自然和弦 ---------- */

function habitatQuick(mode: RulesMode): RulesBook {
  const cat = mode === 'cat';
  const w = cat
    ? { name: '喵喵林间', tile: '地形点心', basket: '点心篮', garden: '花园', card: '动物卡', cube: '猫咪标记', bag: '布袋', vp: '绒球', pile: '小窝', p1: '奶油山丘', p2: '抹茶树冠', p3: '饼干树干', p4: '草莓小屋', p5: '蓝莓溪流', p6: '蛋糕田野', river: '奶油河', island: '布丁岛' }
    : { name: '自然和弦', tile: '地形片', basket: '采集区', garden: '观察版图', card: '物种卡', cube: '标本针', bag: '采集袋', vp: '见闻', pile: '栖息地', p1: '岩峰', p2: '树冠', p3: '树干', p4: '屋舍', p5: '河流', p6: '草甸', river: '河流', island: '岛屿' };
  const pg = page('quick', '速览', `${w.name} · 30 秒看懂`, '', [
    {
      kind: 'lead',
      text: `**目标**：每回合取一篮 3 枚${w.tile}拼进自己的${w.garden}，按叠放规则拼出${w.pile}，完成${w.card}拿${w.vp}。2~4 人 · 轮流摆放。`,
    },
    {
      kind: 'flow',
      title: '每回合 5 步',
      nodes: [
        { label: '① 取一篮', sub: `从下方${w.basket}取 1 篮（恰好 3 枚${w.tile}）。` },
        { label: '② 逐枚摆放', sub: `摆进自己的${w.garden}：可放空格，也可按叠放规则叠上去；确认前可随时撤回重摆。` },
        { label: '③ 确认放置', sub: `3 枚都摆好后点确认固定下来，已确认的${w.tile}永不移动。` },
        { label: '④ 可选行动', sub: `每回合至多领养 1 张${w.card}（未完成最多 4 张）；可把${w.cube}放上已拼好的${w.pile}。` },
        { label: '⑤ 结束回合', sub: `${w.bag}取空或有人${w.garden}只剩 ≤2 空格时触发终局，本轮走完结算。` },
      ],
    },
    {
      kind: 'legend',
      title: '叠放速记',
      items: [
        { badge: '3 层', name: `${w.p1} / ${w.p2}`, desc: `${w.p1}可叠${w.p1}至 3 层；${w.p2}只能叠在 1~2 层${w.p3}上；${w.p3}可叠${w.p3}至 2 层。`, tone: 'primary' },
        { badge: '2 层', name: `${w.p4}`, desc: `${w.p4}必须叠在恰好 1 枚（同色 / 棕 / 灰）上，共 2 层且${w.p4}在顶。`, tone: 'accent' },
        { badge: '不叠', name: `${w.p5} / ${w.p6}`, desc: `${w.p5}与${w.p6}不能叠在别的${w.tile}上，也不能被叠。`, tone: 'blue' },
      ],
    },
    {
      kind: 'steps',
      title: '得分要点',
      items: [
        `${w.p1}、${w.p2}按 1/2/3 层得 1/3/7 ${w.vp}；相连的${w.p6}每片 5 ${w.vp}；被 3 种以上不同顶色围住的${w.p4}每座 5 ${w.vp}。`,
        `${w.river}取最长连通：2/3/4/5/6 枚 = 2/5/8/11/15 ${w.vp}（超过每枚 +4）；${w.island}（B 面）每组连通非${w.river}格 5 ${w.vp}。`,
        `${w.card}按剩余方块数对应卡面分值；总分高者胜。`,
      ],
    },
    tip(`先看${w.card}再摆${w.tile}：${w.p1} / ${w.p2}是叠高的主力，${w.p5} / ${w.p6}放错位置会卡住后续拼图。`, 'good'),
  ]);
  return book('habitat_core', w.name, [pg]);
}

const QUICK_BUILDERS: Record<RulesGameKey, (mode: RulesMode) => RulesBook> = {
  gems: gemsQuick,
  gizmos: gizmosQuick,
  grid: gridQuick,
  island: islandQuick,
  habitat: habitatQuick,
};

/* ========================================================================== *
 * 二、电力公司 / 糖果工坊 · 完整规则手册（6 页）
 * ========================================================================== */

function gridFull(mode: RulesMode): RulesBook {
  const g = GRID_W[mode];
  const cat = mode === 'cat';
  const pages: RulesPage[] = [];

  /* 1) 流程 */
  pages.push(
    page('flow', '流程', '回合流程：5 个阶段', '每回合固定顺序，阶段 2~4 轮流行动', [
      {
        kind: 'lead',
        text: `一回合依次执行 **5 个阶段**：② 竞拍和 ⑤ ${g.power}按顺序正序，③ 采购和 ④ 扩建按顺序**倒序**。第 1 回合顺序随机，之后每回合按「${g.city}多者优先 → 最高编号${g.plant}大者优先」重排。`,
      },
      {
        kind: 'flow',
        title: '一回合的 5 个阶段',
        nodes: [
          { label: `① 确定顺序（自动）`, sub: `${g.city}更多者先行动；平手看最高编号${g.plant}更大者。`, tone: 'soft' },
          {
            label: `② 竞拍${g.plant}`,
            sub: `按顺序轮流提名当前市场的${g.plant}并开价，其他人轮流出价，价高者得。**每人每回合最多买 1 座；第 1 回合必须买。**`,
            arrow: '',
          },
          { label: `③ 采购${g.fuel}`, sub: `按倒序从市场买任意数量${g.fuel}，总额受现金和储存上限约束；买得越多单价越高。`, tone: 'accent' },
          { label: `④ 扩建${g.city}`, sub: `按倒序建${g.house}，每次付「${g.house}价 + ${g.pipe}费」；可以一次建多座。`, tone: 'mint', arrow: `有人${g.city}数达终局线 → 立即结束` },
          {
            label: `⑤ ${g.power}收钱`,
            sub: `按正序各自结算：选要运行的${g.plant}并烧掉${g.fuel}，按可供${g.city}数领${g.coin}；全员结算后补充${g.fuel}、刷新${g.plant}市场。`,
            tone: 'violet',
            arrow: '轮次 +1 → 回到 ①',
          },
        ],
      },
      {
        kind: 'table',
        title: '阶段（Step）速查',
        cols: ['阶段', `每座${g.city}`, '第 1 座', '第 2 座', '第 3 座'],
        colW: [1.1, 1.3, 0.9, 0.9, 0.9],
        rows: [
          ['阶段 1', '1 座', '10', '—', '—'],
          ['阶段 2', '2 座', '10', '15', '—'],
          ['阶段 3', '3 座', '10', '15', '20'],
        ],
        note: `数字是该座${g.house}的「建筑位价格」（${g.coin}），另加从你的${g.city}网接过来的${g.pipe}费。`,
      },
      tip(`阶段 1 → 阶段 2：阶段 4 结束时有人${g.city}数达到 ${GRID_COUNTS[1].step2} 座（2 人局 ${GRID_COUNTS[0].step2} 座）。阶段 2 → 阶段 3：牌堆抽到 **Step 3 卡** 后从下一个阶段起生效，市场变成单排 6 座全部可拍。`),
    ]),
  );

  /* 2) 竞拍 */
  pages.push(
    page('auction', `竞拍${g.plant}`, `竞拍${g.plant}`, `${g.plantCard}编号 3~50，编号越大越强`, [
      {
        kind: 'lead',
        text: `市场分「当前市场」（可竞拍）和「未来市场」（下回合才会轮上来）。买到的${g.plant}立刻进入你的${g.plant}区并生效；每人每回合最多买 1 座，超过持有上限要弃掉一座旧的。`,
      },
      {
        kind: 'steps',
        title: '怎么拍',
        items: [
          `**提名**：轮到你时，从当前市场挑 1 座${g.plant}，报出不低于编号的开价（编号 ≤ 开价 ≤ 现金）；也可以放弃——**放弃后本回合不能再出价**（第 1 回合不能放弃）。`,
          `**出价**：其他人按座位顺序轮流出价，每次至少加 1 ${g.coin}，不超过自己的现金；不想加就退出这一场（还能参加本回合后面的竞拍）。`,
          `**成交**：只剩 1 个人没退出时立即成交，按最高出价付款拿走${g.plant}。如果其他人全部退出，提名者可直接用开价拿走。`,
          `**没人买**：一个回合下来无人出价成交时，当前市场最低编号的${g.plant}会被淘汰，再从牌堆补 1 张。`,
          `**超过上限**：买第 ${GRID_COUNTS[1].maxPlants + 1} 座（2 人局第 ${GRID_COUNTS[0].maxPlants + 1} 座）时，必须从原有的${g.plant}里弃掉 1 座（新买的不能弃）；被弃的${g.plant}永久移出游戏。`,
        ],
      },
      {
        kind: 'legend',
        title: `${g.plant}的 3 种类型`,
        items: [
          { badge: '单燃料', name: '只烧一种', desc: `卡面标「烧 n 个${g.fuel} / 可供 m 座${g.city}」：每次运行必须恰好烧 n 个对应${g.fuel}，最多存 2n 个。`, tone: 'primary' },
          { badge: g.hybrid, name: `两种混烧`, desc: `可烧${g.fuels[0]}或${g.fuels[1]}，也能两种混着凑够一次消耗；合计上限同样是 2n 个。`, tone: 'accent' },
          { badge: g.eco, name: '不烧燃料', desc: `不用${g.fuel}，每回合都能运行；但可供${g.city}数通常较少，是开局回血的好帮手。`, tone: 'mint' },
        ],
      },
      tip(`储存上限：每座${g.plant}最多存「每次消耗量 × 2」个它能用的${g.fuel}。弃掉旧${g.plant}后如果${g.fuel}超过上限，多出来的要退回供应堆（不是市场）。`),
    ]),
  );

  /* 3) 燃料与建城 */
  pages.push(
    page('build', '采购扩建', `采购${g.fuel} & 扩建${g.city}`, '怎么买、怎么算钱、怎么接网', [
      {
        kind: 'heading',
        text: `采购${g.fuel}（阶段 3 · 倒序）`,
      },
      {
        kind: 'text',
        text: `市场里的${g.fuel}按「占用的最便宜格子 → 最贵格子」连续计价：买 n 个，就把从最便宜端开始连续 n 格的单价加起来付款。**买得越多，后面的单价越贵。** 只能给自己已有的${g.plant}买它用得上的${g.fuel}；不能卖${g.fuel}。`,
      },
      { kind: 'heading', text: `扩建${g.city}（阶段 4 · 倒序）` },
      {
        kind: 'steps',
        title: `${g.house}价格怎么算`,
        items: [
          `**${g.house}价** = 建筑位价格：该${g.city}已有几座${g.house}，就按第几档收——第 1 座 10、第 2 座 15（阶段 2 起）、第 3 座 20（阶段 3 起）。`,
          `**${g.pipe}费** = 从你已有${g.city}到新${g.city}的最短路线费用总和；**第一座${g.city}免${g.pipe}费**，可在任何在玩${g.region}的空${g.city}开网。`,
          `**总价 = ${g.house}价 + ${g.pipe}费**，必须一次付清${g.coin}；付不起就不能建。`,
          `最短路线可以穿过任何${g.city}（对手的、住满的都行），**穿过不用多付钱、也不受占位限制**。`,
          `未入选的${g.region}不能建${g.house}，也不能当作${g.pipe}的中转。`,
        ],
      },
      { kind: 'heading', text: '淘汰与补牌' },
      {
        kind: 'text',
        text: `只要当前市场最低编号的${g.plant} ≤ 全场最高${g.city}数，它就被**淘汰**并立刻从牌堆补 1 张，连锁直到不满足。补充${g.fuel}数量随人数和阶段变化，全员${g.power}结算后自动执行。`,
      },
      tip(`先网后建：第二座${g.city}起就要从自己的网接${g.pipe}，新${g.city}别离自己的${g.city}太远；${g.pipe}费按整条路线的连接费求和，不是只看最后一段。`, 'good'),
    ]),
  );

  /* 4) 收入表 */
  const payRows: string[][] = [
    ['0~6', ...PAY.slice(0, 7).map(String)],
    ['7~13', ...PAY.slice(7, 14).map(String)],
    ['14~20', ...PAY.slice(14, 21).map(String)],
  ];
  pages.push(
    page('income', `${g.power}收入`, `${g.power}结算与收入表`, '每回合结束时领钱的地方', [
      {
        kind: 'lead',
        text: `阶段 5 按顺序结算${g.power}：你选择这一回合要运行的${g.plant}，为每座支付它需要的${g.fuel}。**可供${g.city}数 = 运行${g.plant}各自可供${g.city}数之和，但不会超过你的${g.city}总数。** 收入查下表。`,
      },
      {
        kind: 'table',
        title: `${g.coin}收入表（表头：可供${g.city}数个位，行首：十位区间）`,
        cols: ['供电数', '0', '1', '2', '3', '4', '5', '6'],
        colW: [1.35, 1, 1, 1, 1, 1, 1, 1],
        rows: payRows,
        note: `例：可供 11 座${g.city} → 查「7~13」行第 4 列 = ${PAY[11]} ${g.coin}；可供 18 座 → 「14~20」行第 4 列 = ${PAY[18]} ${g.coin}。0 座也拿 ${PAY[0]}。`,
      },
      {
        kind: 'steps',
        title: '结算细节',
        items: [
          `只有「本次要运行」的${g.plant}才扣${g.fuel}，不运行的${g.plant}不扣。`,
          `每座${g.plant}每回合只能运行一次，消耗必须凑满（单燃料型恰好 n 个；${g.hybrid}型的两种${g.fuel}合计恰好 n 个）。`,
          `不运行任何${g.plant}也合法，直接领 ${PAY[0]} ${g.coin}；烧掉的${g.fuel}退回供应堆（不是市场）。`,
          `全员结算后自动补充${g.fuel}市场；阶段 1/2 把最高编号${g.plant}压到 Step 3 卡下再补 1 张；阶段 3 移除最低编号${g.plant}再补 1 张（牌堆空则不补）。`,
        ],
      },
      tip(`留钱买${g.fuel}：买得起${g.plant}却烧不起${g.fuel}，照样领不到那一份收入；必要时可以只运行一座便宜的${g.eco}${g.plant}保底 ${PAY[0]} ${g.coin}。`, 'warn'),
    ]),
  );

  /* 5) 图例与人数 */
  pages.push(
    page('legend', '图例人数', '图例、人数规则与终局', '开局前值得看一眼', [
      {
        kind: 'table',
        title: '人数规则（2~4 人）',
        cols: ['人数', `在玩${g.region}`, `移除${g.plant}`, `${g.plant}上限`, '进阶段 2', '终局'],
        colW: [0.8, 1.05, 1.05, 0.95, 0.95, 0.8],
        rows: GRID_COUNTS.map((r) => [
          `${r.n} 人`,
          `${r.regions} 个`,
          `${r.removed} 张`,
          `${r.maxPlants} 座`,
          `${r.step2} 座`,
          `${r.end} 座`,
        ]),
        note: `「进阶段 2 / 终局」的单位是${g.city}数；开局从 6 个${g.region}里随机抽取彼此相连的${g.region}，其余${g.region}整局不可用。`,
      },
      {
        kind: 'legend',
        title: `${g.fuel}图例（初始单价从便宜到贵）`,
        items: [
          { badge: g.fuels[0], name: g.fuels[0], desc: `最便宜的${g.fuel}（初始 1 ${g.coin}/个），由${g.fuels[0]}型${g.plant}消耗；${g.hybrid}型${g.plant}也能烧它。`, tone: 'primary' },
          { badge: g.fuels[1], name: g.fuels[1], desc: `初始 3 ${g.coin}/个，由${g.fuels[1]}型${g.plant}消耗；${g.hybrid}型${g.plant}可与${g.fuels[0]}混烧。`, tone: 'accent' },
          { badge: g.fuels[2], name: g.fuels[2], desc: `初始 7 ${g.coin}/个，单${g.fuels[2]}型${g.plant}专用；越往后越贵。`, tone: 'mint' },
          { badge: g.fuels[3], name: g.fuels[3], desc: `最贵的${g.fuel}（初始 14 ${g.coin}/个），但${g.fuels[3]}型${g.plant}往往可供很多${g.city}。`, tone: 'violet' },
        ],
      },
      {
        kind: 'steps',
        title: '终局与胜负',
        items: [
          `阶段 4 全部玩家结束扩建后判定：任意玩家${g.city}数 ≥ 终局线（表最后一列）→ 立即结束，**不进入阶段 5**。`,
          `排名先比「可${g.power}${g.city}数」（按手上${g.plant}与${g.fuel}的理论最大可供），再比${g.coin}，再比${g.city}数。`,
          `平手规则：先看可${g.power}数，相同看${g.coin}，再同看${g.city}数。`,
        ],
      },
    ]),
  );

  /* 6) FAQ */
  pages.push(
    page('faq', 'FAQ', '常见问题 FAQ', '卡住了先看这里', [
      {
        kind: 'faq',
        items: [
          {
            q: '为什么我不能出价 / 不能提名？',
            a: `可能原因：本回合已放弃（放弃后不能再出价）；本轮已经买到${g.plant}；开价低于编号或高于现金；第 1 回合不能放弃提名。`,
          },
          {
            q: `为什么不能建这座${g.city}？`,
            a: `${g.city}不在在玩${g.region}、那里已有你的${g.house}、空位已被当前阶段限制占满（阶段 1 每${g.city}最多 1 座），或${g.coin}不够付「${g.house}价 + ${g.pipe}费」。`,
          },
          {
            q: `${g.pipe}费怎么最省？`,
            a: `系统自动按「你已有${g.city} → 目标${g.city}」的最短路计算并显示分段；穿过别人的${g.city}不用加钱。先把${g.city}网铺向目标${g.region}，后面就会便宜。`,
          },
          {
            q: `买${g.fuel}为什么越买越贵？`,
            a: `价格按市场里「占用的最便宜格子 → 最贵格子」连续累计；便宜格子被买完后，下一格单价更高。可以只买刚好够用的数量。`,
          },
          {
            q: `买到第 ${GRID_COUNTS[1].maxPlants + 1} 座${g.plant}会怎样？`,
            a: `必须从你原有的${g.plant}里弃掉 1 座（新买的不能弃）；如果弃掉后${g.fuel}超过剩余${g.plant}的储存上限，超出部分退回供应堆。2 人局${g.plant}上限是 ${GRID_COUNTS[0].maxPlants} 座。`,
          },
          {
            q: '为什么我的收入这么低？',
            a: `收入只看「实际可供${g.city}数」= min(运行${g.plant}可供${g.city}数之和, 你的${g.city}总数)。常见原因：烧不起${g.fuel}没运行${g.plant}、${g.plant}运行组合没凑够燃料、或者${g.city}太多但${g.plant}可供数太少。`,
          },
          {
            q: '牌堆抽完了会怎样？',
            a: `Step 3 卡被抽到后进入阶段 3：市场变成单排 6 座全部可拍；此后每次刷新移除最低编号${g.plant}再补 1 张，牌堆空了就不再补，市场会逐渐变少。`,
          },
          {
            q: '终局那一回合还要供电吗？',
            a: `不用。阶段 4 结束时有人达到终局线就**立即结束**，不进入阶段 5，因此最后一回合的${g.coin}不会再增加；可${g.power}${g.city}数按手上${g.plant}与${g.fuel}计算。`,
          },
        ],
      },
      tip(cat ? `「糖料」市场、烤炉卡面与小镇地图上的数字都随阶段变化，点顶栏「规则」可随时回来查。` : `「燃料」市场、电厂卡面与城市地图上的数字都随阶段变化，点顶栏「规则」可随时回来查。`),
    ]),
  );

  return book('grid_core', g.name, pages);
}

/* ========================================================================== *
 * 三、波多黎各 / 喵喵庄园 · 完整规则手册（6 页）
 * ========================================================================== */

type IslandBld = { id: string; cost: number; vp: number; cap: number };

const ISLAND_PROD: IslandBld[] = [
  { id: 'bld_small_indigo', cost: 1, vp: 1, cap: 1 },
  { id: 'bld_small_sugar', cost: 2, vp: 1, cap: 1 },
  { id: 'bld_indigo', cost: 3, vp: 2, cap: 3 },
  { id: 'bld_sugar', cost: 4, vp: 2, cap: 3 },
  { id: 'bld_tobacco', cost: 5, vp: 3, cap: 3 },
  { id: 'bld_coffee', cost: 6, vp: 3, cap: 2 },
];

const ISLAND_SMALL: IslandBld[] = [
  { id: 'bld_small_market', cost: 1, vp: 1, cap: 1 },
  { id: 'bld_hacienda', cost: 2, vp: 1, cap: 1 },
  { id: 'bld_construction_hut', cost: 2, vp: 1, cap: 1 },
  { id: 'bld_small_warehouse', cost: 3, vp: 1, cap: 1 },
  { id: 'bld_hospice', cost: 4, vp: 2, cap: 1 },
  { id: 'bld_office', cost: 5, vp: 2, cap: 1 },
  { id: 'bld_large_market', cost: 5, vp: 2, cap: 1 },
  { id: 'bld_large_warehouse', cost: 6, vp: 2, cap: 1 },
  { id: 'bld_factory', cost: 7, vp: 3, cap: 1 },
  { id: 'bld_university', cost: 8, vp: 3, cap: 1 },
  { id: 'bld_harbor', cost: 8, vp: 3, cap: 1 },
  { id: 'bld_wharf', cost: 9, vp: 3, cap: 1 },
];

const ISLAND_LARGE: IslandBld[] = [
  { id: 'bld_guild_hall', cost: 10, vp: 4, cap: 2 },
  { id: 'bld_residence', cost: 10, vp: 4, cap: 2 },
  { id: 'bld_fortress', cost: 10, vp: 4, cap: 2 },
  { id: 'bld_customs_house', cost: 10, vp: 4, cap: 2 },
  { id: 'bld_city_hall', cost: 10, vp: 4, cap: 2 },
];

function islandBldEffect(id: string, w: IslandW): string {
  switch (id) {
    case 'bld_small_indigo':
      return `被占时产${w.goodsNames[1]}：产出 = min(被占${w.tileNames[1]}数, 本${w.bld}${w.colonist}数)，至多 1 份。`;
    case 'bld_small_sugar':
      return `被占时产${w.goodsNames[2]}：产出 = min(被占${w.tileNames[2]}数, 本${w.bld}${w.colonist}数)，至多 1 份。`;
    case 'bld_indigo':
      return `被占时产${w.goodsNames[1]}：产出 = min(被占${w.tileNames[1]}数, 本${w.bld}${w.colonist}数)，至多 3 份。`;
    case 'bld_sugar':
      return `被占时产${w.goodsNames[2]}：产出 = min(被占${w.tileNames[2]}数, 本${w.bld}${w.colonist}数)，至多 3 份。`;
    case 'bld_tobacco':
      return `被占时产${w.goodsNames[3]}：产出 = min(被占${w.tileNames[3]}数, 本${w.bld}${w.colonist}数)，至多 3 份。`;
    case 'bld_coffee':
      return `被占时产${w.goodsNames[4]}：产出 = min(被占${w.tileNames[4]}数, 本${w.bld}${w.colonist}数)，至多 2 份。`;
    case 'bld_small_market':
      return `叫卖时你每卖出 1 份${w.goods}多得 1 ${w.coin}。`;
    case 'bld_hacienda':
      return `拓荒回合先从牌堆顶盲抽 1 张${w.tile}立刻放上岛，再照常取 1 块${w.quarry}或 1 张明牌。`;
    case 'bld_construction_hut':
      return `拓荒回合可取 1 块${w.quarry}代替明牌${w.tile}（每回合至多 1 块）。`;
    case 'bld_small_warehouse':
      return `船长阶段末：${w.windrose}照常留 1 份，另可整种保留 1 种${w.goods}。`;
    case 'bld_hospice':
      return `拓荒阶段放下 1 块田或矿后，立即从储备放 1 名${w.colonist}到这块上。`;
    case 'bld_office':
      return `叫卖时可卖${w.trader}里已有的同种${w.goods}（满 4 份仍不可卖）。`;
    case 'bld_large_market':
      return `叫卖时每份多得 2 ${w.coin}（可与小摊叠加，共 +3）。`;
    case 'bld_large_warehouse':
      return `船长阶段末：${w.windrose}照常留 1 份，另可整种保留 2 种${w.goods}。`;
    case 'bld_factory':
      return `烘焙后按本次实际产出的${w.goods}种类领${w.coin}：2 / 3 / 4 / 5 种 → 1 / 2 / 3 / 5。`;
    case 'bld_university':
      return `建成 1 间${w.bld}后，立即从储备放 1 名${w.colonist}到新${w.bld}上。`;
    case 'bld_harbor':
      return `船长阶段每次装${w.ship}额外 +1 ${w.vp}。`;
    case 'bld_wharf':
      return `船长阶段每阶段 1 次：把 1 种${w.goods}全部交回储备，按份数立刻得${w.vp}。`;
    case 'bld_guild_hall':
      return `终局加分（被占时）：每座小生产${w.bld} +1、每座大生产${w.bld} +2 ${w.vp}，只看拥有。`;
    case 'bld_residence':
      return `终局加分（被占时）：岛上已填 ≤9 格 +4，10 / 11 / 12 格 +5 / +6 / +7 ${w.vp}。`;
    case 'bld_fortress':
      return `终局加分（被占时）：全部${w.colonist}（含${w.sanJuan}）每 3 名 +1 ${w.vp}，向下取整。`;
    case 'bld_customs_house':
      return `终局加分（被占时）：对局中已获得的${w.vp}每 4 点 +1，向下取整。`;
    case 'bld_city_hall':
      return `终局加分（被占时）：每座公共${w.bld} +1 ${w.vp}（共 17 种非生产${w.bld}，含自身）。`;
    default:
      return '';
  }
}

function islandFull(mode: RulesMode): RulesBook {
  const w = ISLAND_W[mode];
  const cat = mode === 'cat';
  const N = w.bldNames;
  const R = w.roleNames;
  const pages: RulesPage[] = [];

  /* 1) 流程 */
  pages.push(
    page('flow', '流程', `一${w.round}怎么进行`, `${w.role} + 全员行动 + ${w.round}末轮转`, [
      {
        kind: 'lead',
        text: `每位玩家轮流从本轮还没被选走的${w.role}里选 1 个：选中后立刻拿走卡上的${w.coin}，并执行这个${w.role}的行动——**选角者享受特权，其他玩家也按顺序一起参与**。2 人局每人每${w.round}可选 3 个${w.role}，3~4 人局每人 1 个。`,
      },
      {
        kind: 'flow',
        title: `一${w.round}的流程`,
        nodes: [
          { label: `① 选${w.role}`, sub: `从${w.governor}开始顺时针；轮到你时必须从还没被选走的${w.role}里选 1 个，拿走卡上累计的${w.coin}。` },
          { label: '② 执行行动', sub: `按${w.role}卡说明结算：取${w.tile}、取${w.colonist}、建${w.bld}、产${w.goods}、卖${w.goods}、装${w.ship}。` },
          { label: `③ 继续选下一个${w.role}`, sub: `行动结束后，轮到下一位还没选满配额的玩家继续选新的${w.role}。` },
          { label: `④ ${w.round}末结算`, sub: `本${w.round}没被选走的${w.role}卡各 +1 ${w.coin}；${w.governor}轮换到下一位，开始新一${w.round}。`, arrow: '终局条件已触发 → 本圈走完结算' },
        ],
      },
      {
        kind: 'steps',
        title: '核心循环',
        items: [
          `拿${w.tile}（拓荒/拓荒猫）→ 派${w.colonist}（市长/管家猫）→ 产${w.goods}（工匠/烘焙猫）→ 卖${w.goods}换${w.coin}（商人/叫卖猫）或装${w.ship}拿${w.vp}（船长/船长猫）→ 盖${w.bld}（建筑师/建筑猫）提升效率。`,
          `每${w.round}每人只能建造 1 间${w.bld}；${w.colonist}有限，想清楚先占哪些${w.tile}和生产${w.bld}。`,
          `没有${w.role}可以选的时候（或想抢${w.coin}时），记得看卡上累计了多少${w.coin}。`,
        ],
      },
      tip(`开局推荐：1 号位先拿${w.quarry}或便宜${w.tile}，优先派${w.colonist}占生产${w.bld}；别让${w.tile}空着没人。`, 'good'),
    ]),
  );

  /* 2) 职业/角色 */
  const roleItems: RulesLegendItem[] = [
    { badge: Array.from(R.role_settler).slice(0, 2).join(''), name: R.role_settler, desc: `选角者可取 1 块${w.quarry}或 1 张明牌${w.tile}（可放弃）；其他玩家顺时针各取 1 张明牌${w.tile}（非选角者不能拿${w.quarry}）。`, tone: 'primary' },
    { badge: Array.from(R.role_mayor).slice(0, 2).join(''), name: R.role_mayor, desc: `选角者先从储备取 1 名${w.colonist}；再从${w.ship}逐人取 1 名；之后每人可以重新分配自己的全部${w.colonist}。`, tone: 'accent' },
    { badge: Array.from(R.role_builder).slice(0, 2).join(''), name: R.role_builder, desc: `选角者亲自建造少付 1 ${w.coin}；每人 1 次建造机会（可放弃）；每间${w.bld}每人至多 1 间。`, tone: 'mint' },
    { badge: Array.from(R.role_craftsman).slice(0, 2).join(''), name: R.role_craftsman, desc: `全员按被占的${w.tile}与生产${w.bld}自动结算产出；选角者本次有产出时可额外再领 1 份。`, tone: 'blue' },
    { badge: Array.from(R.role_trader).slice(0, 2).join(''), name: R.role_trader, desc: `选角者亲自卖出多得 1 ${w.coin}；每人 1 次卖出（可放弃）；${w.trader}满 4 份立即结束并清空。`, tone: 'violet' },
    { badge: Array.from(R.role_captain).slice(0, 2).join(''), name: R.role_captain, desc: `选角者本阶段第一次装${w.ship} +1 ${w.vp}；能装必须装；装完处理仓储并清空满船。`, tone: 'primary' },
    { badge: Array.from(R.role_prospector).slice(0, 2).join(''), name: R.role_prospector, desc: `只在 2 人与 4 人局出现。拿走卡上全部${w.coin}，再从银行取 1 ${w.coin}，本阶段没有行动。`, tone: 'soft' },
  ];
  pages.push(
    page('roles', `${w.role}图例`, `${w.role}一览（7 种）`, `选中即拿${w.coin}，选角者有特权`, [
      {
        kind: 'legend',
        items: roleItems,
      },
      {
        kind: 'steps',
        title: `${w.role}卡上的${w.coin}怎么涨`,
        items: [
          `每${w.round}结束时，凡是没被选走的${w.role}卡各 +1 ${w.coin}（累计不重置）。`,
          `一旦被选中，卡上的${w.coin}立刻归选角者，卡面归零；即使选角者放弃行动或特权，这${w.coin}也照拿。`,
          `选角者特权只对「亲自做对应行动」生效：例如商人/叫卖猫亲自卖才 +1，别人卖不享受。`,
        ],
      },
      tip(`想省钱就选建筑师/建筑猫（亲自建造省 1 ${w.coin}），想快速拿${w.coin}就选累计最多的${w.role}卡。`),
    ]),
  );

  /* 3) 建筑 */
  const prodRows = ISLAND_PROD.map((b) => [N[b.id], `${b.cost}`, `${b.vp}`, `${b.cap}`]);
  const smallLegends: RulesLegendItem[] = ISLAND_SMALL.map((b) => ({
    badge: `${b.cost}`,
    name: `${N[b.id]}（${b.vp} 分）`,
    desc: islandBldEffect(b.id, w),
    tone: (b.id === 'bld_small_market' || b.id === 'bld_large_market' ? 'accent' : b.id === 'bld_hacienda' || b.id === 'bld_construction_hut' || b.id === 'bld_small_warehouse' ? 'mint' : b.id === 'bld_factory' || b.id === 'bld_university' ? 'violet' : 'primary') as RulesLegendItem['tone'],
  }));
  const largeLegends: RulesLegendItem[] = ISLAND_LARGE.map((b) => ({
    badge: '10',
    name: `${N[b.id]}（4 分 · 占 2 格）`,
    desc: islandBldEffect(b.id, w),
    tone: 'violet' as const,
  }));
  pages.push(
    page('build', `${w.bld}一览`, `${w.bld}一览（23 种）`, `徽标数字 = 费用（${w.coin}）；括号是印刷${w.vp}`, [
      {
        kind: 'table',
        title: `生产${w.bld}（须被${w.colonist}占用）`,
        cols: [`生产${w.bld}`, '费用', `${w.vp}`, '圈数'],
        colW: [1.9, 0.75, 0.75, 0.75],
        rows: prodRows,
        note: `产出 = min(被占对应${w.tile}数, 本${w.bld}${w.colonist}数)，至多「圈数」份；${w.goodsNames[0]}（${w.tileNames[0]}）不需要生产${w.bld}，被占田上每名${w.colonist}产 1 份。`,
      },
      {
        kind: 'legend',
        title: `小型公共${w.bld}（12 种 · 占 1 格）`,
        items: smallLegends,
      },
      {
        kind: 'legend',
        title: `大型公共${w.bld}（5 种 · 占 2 格）`,
        items: largeLegends,
      },
      tip(`建造费 = 标价 − ${w.quarry}折扣（按该${w.bld}所在列的上限：第 1/2/3/4 列最多减 1/2/3/4）− 选角者 1 ${w.coin}（仅建筑${w.role}本人，最低 0）。每${w.round}每人最多建 1 间；同一间只能建 1 次。`, 'info'),
    ]),
  );

  /* 4) 贸易与船长 */
  pages.push(
    page('trade', '贸易出货', `叫卖、生产与船长`, `赚${w.coin}靠叫卖，拿${w.vp}靠装${w.ship}`, [
      { kind: 'heading', text: `叫卖（商人 / 叫卖猫）` },
      {
        kind: 'table',
        title: `${w.goods}基础售价（${w.coin}）`,
        cols: w.goodsNames,
        rows: [['0', '1', '2', '3', '4']],
        note: `售价 = 基础价 + 选角者 1 + 小摊/小市场 +1 + 大摊/大市场 +2。${w.goodsNames[0]}基础价 0 也能卖，有加成照样算。`,
      },
      {
        kind: 'steps',
        items: [
          `从选角者开始顺时针，每人 1 次机会卖出 1 份${w.goods}（可放弃）；卖掉的放到${w.trader}。`,
          `${w.trader}里已有的同种${w.goods}不能再卖——除非你有被占的「${N.bld_office}」；${w.trader}满 4 份时阶段立刻结束并清空。`,
          `生产（工匠 / 烘焙猫）：${w.tile}和对应生产${w.bld}都要有${w.colonist}；${w.goodsNames[0]}只需${w.tileNames[0]}上有${w.colonist}。产出受库存上限限制（先结算的人先拿）。`,
        ],
      },
      { kind: 'heading', text: `船长（装上${w.ship}）` },
      {
        kind: 'steps',
        items: [
          `**能装必须装**：轮到每人时选 1 种${w.goods}装上${w.ship}；没有可装的${w.goods}自动跳过。`,
          `同一种${w.goods}只能装在**同一艘**${w.ship}上；如果还没有船装它，只能选「能装最多」的那艘空船（并列都可）。有被占的「${N.bld_wharf}」可每阶段 1 次把 1 种${w.goods}全部交回储备直接拿${w.vp}。`,
          `每装 1 份得 1 ${w.vp}；选角者本阶段第一次装货 +1 ${w.vp}；有被占的「${N.bld_harbor}」每次装货再 +1 ${w.vp}。`,
          `装完后，手上装不下的${w.goods}要退回储备：${w.windrose}保 1 份 + 「${N.bld_small_warehouse}」整种保 1 种 / 「${N.bld_large_warehouse}」整种保 2 种（合计最多 3 种）。`,
          `满船的${w.ship}在阶段末清空回储备；没装满的船保持原样留到下次装货。`,
        ],
      },
      tip(`卖${w.goods}换${w.coin}、装${w.ship}拿${w.vp}，两者都会互相影响：${w.trader}已有同种${w.goods}就换一种卖；${w.ship}上已有同种就先装别的。`, 'good'),
    ]),
  );

  /* 5) 计分与终局 */
  pages.push(
    page('score', '计分终局', '终局与计分', `三种触发 + 大${w.bld}加分`, [
      {
        kind: 'steps',
        title: '三种终局触发（任一发生，本圈走完全部选角后结束）',
        items: [
          `**${w.colonist}断供**：市长/管家猫阶段补${w.ship}时，储备里的${w.colonist}不够需要补的数量。`,
          `**占满 12 格${w.city}**：有玩家建成占满第 12 格${w.city}的${w.bld}（大型公共${w.bld}占 2 格）。`,
          `**${w.vp}池拿空**：船长/船长猫发${w.vp}时把${w.vp}池拿光（之后继续记账拿${w.vp}）。`,
        ],
      },
      {
        kind: 'legend',
        title: '总分怎么算',
        items: [
          { badge: '已得', name: `对局中获得的${w.vp}`, desc: `装${w.ship}、码头/秘密小码头等赚到的${w.vp}。`, tone: 'primary' },
          { badge: '印刷', name: `${w.bld}印刷分`, desc: `每间${w.bld}上印的${w.vp}，建成即得，**不论有没有${w.colonist}**。`, tone: 'mint' },
          { badge: '加分', name: `大${w.bld}终局加分`, desc: `只有被至少 1 名${w.colonist}占用的大型公共${w.bld}才计算，效果见上一页。`, tone: 'violet' },
        ],
      },
      {
        kind: 'table',
        title: `大${w.bld}终局加分速查（被占时）`,
        cols: [`大型公共${w.bld}`, '终局加分'],
        colW: [1.05, 2.1],
        rows: [
          [N.bld_guild_hall, `每座小生产${w.bld} +1、每座大生产${w.bld} +2 ${w.vp}`],
          [N.bld_residence, `岛上已填 ≤9 格 +4，10 / 11 / 12 格 +5 / +6 / +7`],
          [N.bld_fortress, `全部${w.colonist}（含${w.sanJuan}）每 3 名 +1`],
          [N.bld_customs_house, `对局中已获得的${w.vp}每 4 点 +1`],
          [N.bld_city_hall, `每座公共${w.bld}（17 种非生产${w.bld}）+1`],
        ],
      },
      {
        kind: 'text',
        text: `**平手判定**：总分相同 → ${w.coin} + 手上${w.goods}份数更多者胜；仍相同则并列。`,
      },
      tip(`大${w.bld}很贵（10 ${w.coin}、4 ${w.vp}、占 2 格），只在有${w.colonist}占用时才加终局分；先滚生产${w.bld}与前期小${w.bld}，最后几${w.round}再补齐${w.city}。`, 'warn'),
    ]),
  );

  /* 6) FAQ */
  pages.push(
    page('faq', 'FAQ', '常见问题 FAQ', '卡住了先看这里', [
      {
        kind: 'faq',
        items: [
          {
            q: `为什么我不能取${w.quarry}？`,
            a: `只有选角者（拓荒/拓荒猫）或有被占「${N.bld_construction_hut}」的玩家能取${w.quarry}；每${w.round}至多取 1 块；${w.quarry}堆空了也不能取。`,
          },
          {
            q: `为什么我的生产${w.bld}不产${w.goods}？`,
            a: `生产${w.bld}上要有${w.colonist}，对应的${w.tile}上也要有${w.colonist}；产出取两者较小值。${w.goodsNames[0]}例外：只要${w.tileNames[0]}上有${w.colonist}就产，不需要生产${w.bld}。`,
          },
          {
            q: `${w.colonist}不够用怎么办？`,
            a: `选市长/管家猫：选角者先从储备拿 1 名，然后所有人轮流从${w.ship}拿 1 名；之后可以把自己的全部${w.colonist}重新分配。${w.ship}补货不够时触发终局。`,
          },
          {
            q: `为什么不能卖这种${w.goods}？`,
            a: `${w.trader}里已经有同种${w.goods}（要有被占「${N.bld_office}」才能卖同种）；或者${w.trader}已经满 4 份，阶段已结束；又或者你手上没有可卖的${w.goods}。`,
          },
          {
            q: `为什么我不能装这种${w.goods}？`,
            a: `同种${w.goods}已经装在另一艘没满的${w.ship}上（会优先装那艘）；或者没有空${w.ship}了。如果有被占「${N.bld_wharf}」，可以每阶段 1 次把整种${w.goods}交回储备直接拿${w.vp}。`,
          },
          {
            q: `${w.bld}折扣怎么算？`,
            a: `标价 − 该${w.bld}所在列上限以内的「被占${w.quarry}数」（第 1/2/3/4 列最多减 1/2/3/4）− 选角者 1 ${w.coin}（只有建筑${w.role}本人有），最低 0。${w.quarry}必须有人才算折扣。`,
          },
          {
            q: `「公共${w.bld}」指哪些？`,
            a: `除 6 种生产${w.bld}（${N.bld_small_indigo}、${N.bld_small_sugar}、${N.bld_indigo}、${N.bld_sugar}、${N.bld_tobacco}、${N.bld_coffee}）外的全部小型 + 大型公共${w.bld}，共 17 种（含「${N.bld_city_hall}」自身），未占用也计。`,
          },
          {
            q: `为什么我建了大${w.bld}却没有终局加分？`,
            a: `大${w.bld}上至少要放 1 名${w.colonist}（被占）才计算终局加分；空着只有 4 印刷分。`,
          },
          {
            q: '2 人局有什么不同？',
            a: `每人每${w.round}可选 3 个${w.role}；${w.ship}只有 2 艘（容量 4、6）；${w.ship}初始 2 名${w.colonist}；起始 3 ${w.coin}；可用${w.role}多 1 张${R.role_prospector}。`,
          },
        ],
      },
      tip(cat ? `点底栏「玩法速览」或顶栏菜单里的「规则」可随时回来查；对局记录在对局记录里。` : `点底栏「玩法速览」可随时回来查；每${w.round}的行动顺序以界面提示为准。`),
    ]),
  );

  return book('island_core', w.name, pages);
}

/* ========================================================================== *
 * 对外接口
 * ========================================================================== */

/** 大厅「30 秒速览」（每款 1 页） */
export function quickRulesFor(gameId: string, mode: RulesMode): RulesBook {
  const key = rulesGameKeyOf(gameId);
  return QUICK_BUILDERS[key](mode);
}

/** 局内规则手册：电力公司 / 波多黎各为 6 页完整手册，其余三款沿用 30 秒速览 */
export function fullRulesFor(gameId: string, mode: RulesMode): RulesBook {
  const key = rulesGameKeyOf(gameId);
  if (key === 'grid') return gridFull(mode);
  if (key === 'island') return islandFull(mode);
  return QUICK_BUILDERS[key](mode);
}

/** 该游戏是否有超过 1 页的完整手册 */
export function hasFullRules(gameId: string): boolean {
  const key = rulesGameKeyOf(gameId);
  return key === 'grid' || key === 'island';
}
