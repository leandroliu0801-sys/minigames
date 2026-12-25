/**
 * 主题包校验（theme:check）—— ThemePack v3。
 * 一个主题 = themes/<themeId>/manifest.json（设计系统 + 品牌）+ themes/<themeId>/packs/<gameId>.json（每游戏内容包）。
 * 按 pack.gameId 分组校验：gems_core / grid_core / habitat_core / island_core 各自检查自己的词表、日志模板、扩展色与必需资产槽位。
 * 用法：npm run theme:check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  THEME_SCHEMA_VERSION,
  type ResourceId,
  type ThemeGamePack,
  type ThemePackManifest,
  type TierId,
} from '../packages/shared/src/index';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = path.join(ROOT, 'themes');
const RES: ResourceId[] = ['res_1', 'res_2', 'res_3', 'res_4', 'res_5', 'wild'];
const TIERS: TierId[] = ['tier_1', 'tier_2', 'tier_3'];
const MAX_THEME_BYTES = 8 * 1024 * 1024;
const BASE_COLOR_KEYS = ['bg', 'surface', 'surfaceAlt', 'text', 'textMuted', 'primary', 'onPrimary', 'accent', 'success', 'warning', 'danger'] as const;

// ---- gems_core 分组 ----
const GEMS_REQUIRED_UI_KEYS = [
  'game.turnMe', 'game.turnOther', 'game.turnDiscard', 'game.turnPatron', 'game.finalBanner',
  'game.autoPill', 'game.autoReturn', 'game.selectedPrefix', 'game.btnTake', 'game.btnReserve',
  'game.btnBuy', 'game.cannotAfford', 'game.reservedFull', 'game.slotEmpty', 'game.deck', 'game.deckLeft',
  'game.strip.patron', 'game.assets.score', 'game.assets.hand', 'game.assets.bonus', 'game.assets.none',
  'game.assets.reserved', 'game.opp.cards', 'game.opp.reserved', 'game.sheet.cost', 'game.sheet.pay',
  'game.sheet.need', 'game.sheet.have', 'game.sheet.enough', 'game.sheet.insufficient', 'game.sheet.reserved',
  'game.sheet.bonusFrom', 'game.sheet.originBoard', 'game.sheet.originReserved', 'game.sheet.originDeck',
  'game.discard.title', 'game.discard.confirm', 'game.discard.left', 'game.patron.title', 'game.patron.sub',
  'game.patron.claim', 'game.blind.title', 'game.blind.desc', 'game.blind.ok', 'game.log.title',
  'game.rules.title', 'game.rules.body', 'game.exit.title', 'game.exit.body', 'game.exit.leave',
  'game.patron.req', 'game.patron.points', 'game.result.title', 'game.result.sub', 'game.result.again',
  'game.result.back', 'game.result.cards', 'game.result.patrons', 'game.turnTimer', 'game.round',
  'game.ruleHint', 'game.patron.none', 'game.you', 'room.waiting', 'lobby.meta', 'lobby.section',
  // 五玩法 AI 三档难度（简单 / 中等 / 困难）
  'game.room.configDifficulty', 'game.room.difficulty.easy', 'game.room.difficulty.normal', 'game.room.difficulty.hard',

];
const GEMS_REQUIRED_LOG_TEMPLATES = [
  'TAKE_RESOURCES', 'RESERVE_CARD.board', 'RESERVE_CARD.deck', 'BUY_CARD', 'DISCARD_RESOURCES',
  'CLAIM_PATRON', 'FINAL_ROUND', 'GAME_OVER', 'PROMPT_DISCARD', 'PROMPT_PATRON',
];
const GEMS_TERMS = ['card', 'bonus', 'bank', 'deck', 'reservedArea', 'patron', 'take', 'buy', 'reserve', 'discard'];

// ---- grid_core 分组 ----
const GRID_TERMS = [
  'plant', 'fuel', 'city', 'region', 'power', 'auction', 'bid', 'pass', 'build', 'step', 'round', 'market',
  'currentMarket', 'futureMarket', 'deck', 'income', 'capacity', 'storage', 'house', 'connection', 'obsolete',
  'discard', 'eco', 'hybrid', 'money',
];
const GRID_FUELS = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4'];
const GRID_REGIONS = ['region_1', 'region_2', 'region_3', 'region_4', 'region_5', 'region_6'];
const GRID_PLANT_KINDS = ['fuel_1', 'fuel_2', 'fuel_3', 'fuel_4', 'hybrid', 'eco'];
const GRID_CITIES = Array.from({ length: 42 }, (_, i) => `city_${String(i + 1).padStart(2, '0')}`);
const GRID_REQUIRED_UI_KEYS = [
  'lobby.meta', 'lobby.section', 'room.waiting',
  'room.regionTitle', 'room.regionAuto', 'room.regionManual', 'room.regionAutoNote', 'room.regionHint', 'room.regionConnect', 'room.regionOk', 'room.regionInvalid',
  'phase.auction', 'phase.auctionDiscard', 'phase.buyFuel', 'phase.discardFuel', 'phase.build', 'phase.bureaucracy', 'phase.gameOver',
  'step.1', 'step.2', 'step.3',
  'top.round', 'top.players', 'top.yourTurn', 'top.waiting', 'top.autoSuffix', 'top.settling',
  'top.hint.nominate', 'top.hint.auction', 'top.hint.discardPlant', 'top.hint.discardFuel', 'top.hint.buyFuel', 'top.hint.build', 'top.hint.power', 'top.hint.gameOver',
  'top.waitingAction', 'top.waitingBot', 'timer.turn', 'auto.banner', 'auto.return', 'auto.on', 'auto.off',
  'tab.plants', 'tab.fuel', 'tab.map', 'tab.company',
  'plants.currentMarket', 'plants.singleRow', 'plants.singleRowSub', 'plants.baseNote', 'plants.futureMarket', 'plants.futureNote',
  'plants.myPlants', 'plants.opponents', 'plants.publicInfo', 'plants.noPlants', 'plants.count', 'plants.oppSummary',
  'plants.step3Card', 'plants.deckLeft', 'plants.bidBar', 'plants.bidHigh', 'plants.storageCap', 'plants.capacityUnit',
  'plants.basePrice', 'plants.clickToNominate', 'plants.wonNote',
  'plant.namePattern', 'kind.fuel_1', 'kind.fuel_2', 'kind.fuel_3', 'kind.fuel_4', 'kind.hybrid', 'kind.eco', 'fuel.free',
  'auction.nominateTitle', 'auction.bidTitle', 'auction.nominate', 'auction.bid', 'auction.bidPass', 'auction.pass',
  'auction.youWon', 'auction.noOneBought', 'auction.nominateNote', 'auction.bidNote', 'auction.firstRoundNoPass',
  'auction.bidLabel', 'auction.myBid', 'auction.currentHigh', 'auction.leading', 'auction.basePrice', 'auction.cash',
  'auction.minBid', 'auction.bidBtn', 'auction.noAffordable', 'auction.ringTitle', 'auction.leader', 'auction.waitingOthers', 'auction.lastNominator',
  'discard.plantTitle', 'discard.fuelTitle', 'discard.plantNote', 'discard.newPlant', 'discard.oldPlant', 'discard.plantConfirm',
  'discard.fuelNote', 'discard.fuelConfirm', 'discard.fuelOk', 'discard.fuelNotOk', 'discard.fuelHold', 'discard.plantBtn', 'discard.fuelBtn',
  'build.title', 'build.startNetwork', 'build.linkCost', 'build.houseCost', 'build.total', 'build.end', 'build.confirm', 'build.cancel', 'build.close',
  'build.slotRow', 'build.pathLabel', 'build.pathArrow', 'build.pathStep', 'build.cashAfter', 'build.cannot',
  'build.reason.notInPlay', 'build.reason.owned', 'build.reason.full', 'build.reason.unreachable', 'build.reason.poor',
  'build.readonlyOk', 'build.readonlyNo', 'build.hintBuild', 'build.hintWait', 'build.hintView', 'build.slotNote',
  'build.zoomReset', 'build.zoomHint', 'build.legendMine', 'build.legendEmpty', 'build.legendOpp', 'build.legendBuildable',
  'build.legendLink', 'build.legendCost', 'build.regionInPlay', 'build.cityFull', 'build.slotEmpty', 'build.pathNone', 'build.cityDetailTitle',
  'fuel.title', 'fuel.marketTitle', 'fuel.marketNote', 'fuel.buy', 'fuel.end', 'fuel.unitPrice', 'fuel.outOfStock', 'fuel.stock', 'fuel.supply',
  'fuel.buyTitle', 'fuel.count', 'fuel.cost', 'fuel.confirm', 'fuel.cancel', 'fuel.maxHint', 'fuel.afterPrice',
  'fuel.myPool', 'fuel.capCoalOil', 'fuel.capGarbage', 'fuel.capUranium', 'fuel.capNote', 'fuel.opponents', 'fuel.noFuel', 'fuel.buyNotEnough',
  'power.title', 'power.note', 'power.auto', 'power.preview', 'power.confirm', 'power.confirmBtn', 'power.skip',
  'power.supply', 'power.cities', 'power.actual', 'power.income', 'power.citiesUnit', 'power.noPlants', 'power.needFuel',
  'power.hold', 'power.none', 'power.selected', 'power.row', 'power.insufficient', 'power.freeNote',
  'company.title', 'company.cash', 'company.cities', 'company.plants', 'company.powerable', 'company.powerableUnit',
  'company.myPlants', 'company.myCities', 'company.noCities', 'company.opponents', 'company.plantRow', 'company.cityRow',
  'company.fuelRow', 'company.none', 'company.expand', 'company.collapse', 'company.incomePreview', 'company.storageNote',
  'step2Banner', 'step3Banner', 'final.triggered', 'final.powered', 'final.cities', 'final.money', 'banner.noPurchase',
  'log.title', 'log.empty', 'log.rulesTitle', 'rules.phasesTitle', 'rules.phases', 'rules.stepsTitle', 'rules.steps',
  'rules.payTitle', 'rules.endTitle', 'rules.end', 'rules.logTitle', 'rules.btn', 'rules.close', 'game.rules.title', 'game.rules.body',
  'result.title', 'result.sub', 'result.note', 'result.again', 'result.back', 'result.you', 'result.rankDetail', 'result.score',
  'game.exit.title', 'game.exit.body', 'game.exit.stay', 'game.exit.auto', 'game.exit.leave',
  'you', 'list.sep', 'fuel.listItem', 'fuel.restockItem', 'city.fallbackPattern',
  'reason.no_purchase', 'reason.step2', 'reason.obsolete', 'reason.step3', 'reason.end_of_step3_round',
  'toast.notYourTurn', 'toast.notNow', 'toast.selectFirst',
  'err.NOT_YOUR_TURN', 'err.VERSION_CONFLICT', 'err.DUPLICATE_ACTION', 'err.GAME_ALREADY_ENDED', 'err.INVALID_ACTION', 'err.NETWORK', 'err.DEFAULT',
  // 五玩法 AI 三档难度（简单 / 中等 / 困难）
  'game.room.configDifficulty', 'game.room.difficulty.easy', 'game.room.difficulty.normal', 'game.room.difficulty.hard',

];
const GRID_REQUIRED_LOG_TEMPLATES = [
  'ROUND_START', 'AUCTION_PASS', 'AUCTION_START', 'BID', 'BID_PASS', 'PLANT_WON', 'PLANT_DISCARDED', 'FUEL_DISCARDED',
  'PLANT_REMOVED', 'PLANT_ADDED', 'STEP3_CARD_DRAWN', 'STEP_CHANGED', 'FUEL_BOUGHT', 'CITY_BUILT', 'PLANTS_POWERED',
  'MARKET_RESTOCKED', 'GAME_OVER',
];

// ---- habitat_core 分组（ThemePack v3.1 扩展槽）----
const HAB_TERMS = [
  'token', 'zone', 'board', 'cell', 'card', 'cube', 'hand', 'bag', 'take', 'place', 'habitat', 'river', 'island',
];
const HAB_TERRAINS = ['terr_grey', 'terr_blue', 'terr_brown', 'terr_green', 'terr_yellow', 'terr_red'];
const HAB_CARDS = Array.from({ length: 32 }, (_, i) => `card_${String(i + 1).padStart(2, '0')}`);
/** 原型 art.js 的水彩分件名（与 tools/prepare-habitat-bitmaps.py 一致） */
const HAB_CARD_ART = ['bear', 'bunny', 'cat', 'duck', 'fox', 'hedgehog', 'rabbit', 'squirrel'];
const HAB_PAWS = ['blue', 'cream', 'green', 'pink', 'purple', 'yellow'];
const HAB_PAPER = ['laceTop', 'tape', 'tapeMint', 'ribbon', 'flower', 'hexGarden', 'avatar', 'pouch'];
/** 官方双面蜂窝（与规则包 BOARD_CELLS 一致）：A 面 5-4-5-4-5 共 23 格；B 面 4-3-4-3-4-3-4 共 25 格 */
const HAB_CELLS = ['A', 'B', 'C', 'D', 'E'].flatMap((row, i) =>
  Array.from({ length: [5, 4, 5, 4, 5][i] }, (_, j) => `cell_${row}${j + 1}`));
const HAB_CELLS_ISLAND = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].flatMap((row, i) =>
  Array.from({ length: [4, 3, 4, 3, 4, 3, 4][i] }, (_, j) => `cell_${row}${j + 1}`));
const HAB_REQUIRED_UI_KEYS = [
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
  // Gate 7 玩法界面补齐的句子级文案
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
  // S10：小游戏分包（房间/联机/聊天/图鉴/结算/官方规则）新增文案
  'list.sep', 'game.you', 'top.players', 'top.autoSuffix', 'top.waitingAction', 'top.waitingBot', 'timer.turn',
  'game.auto.on', 'game.auto.off', 'game.auto.pill', 'rules.btn', 'rules.logTitle',
  'game.exit.bodySolo',
  'game.room.title', 'game.room.members', 'game.room.host', 'game.room.bot', 'game.room.you', 'game.room.removeBot',
  'game.room.configPlayers', 'game.room.configTimeout', 'game.room.minutes', 'game.room.invite',
  'game.room.sideRiverSub', 'game.room.sideIslandSub', 'game.room.addBot', 'game.room.start', 'game.room.needMore',
  'game.room.configSide', 'game.room.inviteToast', 'game.room.inviteCopied', 'game.room.inviteSolo',
  'game.room.shareTitle', 'game.room.hostHint', 'game.room.sideRiverNote', 'game.room.sideIslandNote',
  'game.remote.title', 'game.remote.codeLabel', 'game.remote.copy', 'game.remote.share', 'game.remote.statusHost',
  'game.remote.statusGuest', 'game.remote.addBot', 'game.remote.seatEmpty', 'game.remote.ready',
  'game.remote.readyCancel', 'game.remote.readyDone', 'game.remote.unready', 'game.remote.offline', 'game.remote.you',
  'game.remote.waitReady', 'game.remote.leave', 'game.remote.leaveTitle', 'game.remote.leaveBody',
  'game.remote.leaveBodyPlaying', 'game.remote.leaveStay', 'game.remote.shareTitle', 'game.remote.inviteCopied',
  'game.remote.inviteNone', 'game.remote.copied', 'game.remote.copyFail', 'game.remote.turnWait',
  'game.remote.turnOffline', 'game.remote.againWait', 'game.remote.hostHint', 'game.remote.memberHint',
  'game.remote.err.notFound', 'game.remote.err.full', 'game.remote.err.started', 'game.remote.err.ended',
  'game.remote.err.badCode', 'game.remote.err.notInRoom', 'game.remote.err.network', 'game.remote.err.unknownGame',
  'game.remote.err.notAllReady', 'game.remote.err.notHost', 'game.remote.err.notStarted', 'game.remote.err.notYourTurn',
  'game.chat.title', 'game.chat.entry', 'game.chat.placeholder', 'game.chat.send', 'game.chat.empty', 'game.chat.hint',
  'game.chat.cool', 'game.chat.quick1', 'game.chat.quick2', 'game.chat.quick3', 'game.chat.quick4', 'game.chat.quick5',
  'game.chat.quick6',
  'err.GAME_OVER', 'err.GAME_ALREADY_ENDED', 'err.INVALID_ACTION', 'err.NETWORK', 'err.ALREADY_TOOK_CARD',
  'err.NO_STAGED', 'err.NO_TOKEN', 'err.BAD_CELL', 'err.BAD_ZONE', 'err.CELL_HAS_CUBE', 'err.CARD_NOT_AVAILABLE',
  'sheet.noName', 'sheet.taken', 'sheet.done',
  'toast.notYourTurn', 'toast.notNow', 'game.auto.blocked', 'game.auto.started', 'game.auto.resumed', 'rules.close',
  'market.sub', 'market.taken', 'hand.canPlace', 'zone.canTake', 'zone.empty',
  'game.cellCant', 'game.cubeDone', 'game.cubeOk',
  'game.atlas.btn', 'game.atlas.title', 'game.atlas.sub', 'game.atlas.terr', 'game.atlas.zones', 'game.atlas.cards',
  'game.atlas.terr.grey', 'game.atlas.terr.green', 'game.atlas.terr.brown', 'game.atlas.terr.red',
  'game.atlas.terr.blue', 'game.atlas.terr.yellow', 'game.atlas.cardRule',
  'result.detailTitle', 'result.todayDetail', 'result.cardsTitle', 'result.cardsEmpty', 'result.rankDetail',
  'result.total', 'result.win', 'opp.completed',
  // 五玩法 AI 三档难度（简单 / 中等 / 困难）
  'game.room.configDifficulty', 'game.room.difficulty.easy', 'game.room.difficulty.normal', 'game.room.difficulty.hard',

];
const HAB_REQUIRED_LOG_TEMPLATES = [
  'ROUND_START', 'TOKENS_TAKEN', 'TOKEN_PLACED', 'PLACEMENT_CONFIRMED', 'CARD_TAKEN',
  'CUBE_PLACED', 'CARD_COMPLETED', 'TURN_ENDED', 'ENDGAME_TRIGGERED', 'GAME_OVER',
];


// ---- island_core 分组（ThemePack v3.3 扩展槽）----
const ISLAND_TERMS = [
  'doubloon', 'vp', 'round', 'role', 'colonist', 'sanJuan', 'plantation', 'quarry', 'island', 'city',
  'building', 'goods', 'tradingHouse', 'cargoShip', 'colonistShip', 'windrose', 'warehouse', 'governor',
  'privilege', 'vpPool', 'deck', 'discard', 'faceup', 'stock', 'supply',
];
const ISLAND_GOODS = ['good_corn', 'good_indigo', 'good_sugar', 'good_tobacco', 'good_coffee'];
const ISLAND_TILES = ['plant_corn', 'plant_indigo', 'plant_sugar', 'plant_tobacco', 'plant_coffee', 'quarry'];
const ISLAND_BUILDINGS = [
  'bld_small_indigo', 'bld_small_sugar', 'bld_indigo', 'bld_sugar', 'bld_tobacco', 'bld_coffee',
  'bld_small_market', 'bld_hacienda', 'bld_construction_hut', 'bld_small_warehouse', 'bld_hospice',
  'bld_office', 'bld_large_market', 'bld_large_warehouse', 'bld_factory', 'bld_university',
  'bld_harbor', 'bld_wharf', 'bld_guild_hall', 'bld_residence', 'bld_fortress', 'bld_customs_house',
  'bld_city_hall',
];
const ISLAND_ROLES = [
  'role_settler', 'role_mayor', 'role_builder', 'role_craftsman', 'role_trader', 'role_captain', 'role_prospector',
];
const ISLAND_REQUIRED_UI_KEYS = [
  'lobby.meta', 'top.round', 'top.yourTurn', 'top.waiting', 'top.bot', 'top.governor', 'phase.ROLE_SELECT',
  'phase.SETTLER_HACIENDA', 'phase.SETTLER_PICK', 'phase.MAYOR_TAKE', 'phase.MAYOR_PLACE', 'phase.BUILDER',
  'phase.CRAFTSMAN', 'phase.TRADER', 'phase.CAPTAIN', 'phase.CAPTAIN_STORE', 'phase.GAME_OVER', 'tab.players',
  'tab.island', 'tab.city', 'tab.goods', 'goods.market', 'goods.hold', 'town.title', 'drawer.role_select',
  'drawer.settler', 'drawer.mayor_take', 'drawer.mayor_place', 'drawer.builder', 'drawer.craftsman', 'drawer.trader',
  'drawer.captain', 'drawer.captain_store', 'sheet.rules', 'sheet.log', 'sheet.player', 'sheet.building',
  'sheet.island', 'sheet.result', 'game.hand', 'game.islandMore', 'action.choose_role', 'action.hacienda_draw',
  'action.skip_hacienda', 'action.take_tile', 'action.pass_pick', 'action.take_colonist', 'action.pass_take',
  'action.confirm_place', 'action.suggest_place', 'action.build', 'action.pass_build', 'action.take_extra',
  'action.skip_extra', 'action.sell', 'action.pass_sell', 'action.load', 'action.confirm_store',
  'action.suggest_store', 'action.confirm_pass', 'action.confirm_wharf', 'game.you', 'game.vp_hidden',
  'game.islandSpaces', 'game.citySpaces', 'game.capacity', 'game.unoccupied', 'game.duplicateGood', 'game.wharfOnce',
  'game.soldOut', 'game.owned', 'game.noSpace', 'game.noMoney', 'game.deck', 'game.discard', 'game.quarrySupply',
  'game.colonistShip', 'game.colonistSupply', 'game.vpPool', 'game.costBreak', 'game.priceBreak', 'game.freeSpaces',
  'game.mayorSummary', 'game.rolesTaken', 'game.quota', 'game.harborBonus', 'game.captainBonus', 'game.storeSlots',
  'game.windrose', 'game.returnsPreview', 'game.haciendaHint', 'game.settlerHint', 'game.settlerSelected',
  'game.stockHint', 'game.stockLegend', 'game.picked', 'game.roleOffDesc', 'game.roleOffPill', 'game.roleOffToast',
  'game.buildScroll', 'game.buildPicked', 'game.buildHint', 'announce.pass_hacienda', 'announce.pass_pick',
  'announce.pass_take', 'announce.pass_build', 'announce.pass_extra', 'announce.pass_sell', 'announce.done',
  'announce.round_start', 'announce.round_end', 'game.traderHint', 'game.captainHint', 'game.storeHint',
  'game.loadSummary', 'rules.1', 'rules.2', 'rules.3', 'rules.4', 'rules.5', 'rules.6', 'result.title',
  'result.detailTitle', 'result.tiebreakShort',
  'result.reason.colonists', 'result.reason.city12', 'result.reason.vp_pool', 'result.score', 'result.vp',
  'result.buildingVp', 'result.largeBonus', 'result.doubloons', 'result.goodsCount', 'result.tiebreak',
  'result.islandFilled', 'result.buildings', 'result.colonists', 'result.citySpaces', 'result.again',
  'err.NOT_YOUR_TURN', 'err.INVALID_ACTION', 'err.ROLE_NOT_AVAILABLE', 'err.ROLE_ALREADY_TAKEN', 'err.NO_HACIENDA',
  'err.NO_SPACE', 'err.TILE_NOT_AVAILABLE', 'err.QUARRY_UNAVAILABLE', 'err.SHIP_EMPTY', 'err.ALREADY_PASSED',
  'err.INVALID_PLACEMENT', 'err.BUILDING_UNAVAILABLE', 'err.ALREADY_OWNED', 'err.NOT_ENOUGH_SPACES',
  'err.NOT_ENOUGH_MONEY', 'err.GOOD_NOT_AVAILABLE', 'err.GOOD_NOT_PRODUCIBLE', 'err.SUPPLY_EMPTY',
  'err.TRADE_HOUSE_FULL', 'err.DUPLICATE_GOOD', 'err.ILLEGAL_LOAD', 'err.WHARF_UNAVAILABLE', 'err.INVALID_STORAGE',
  'log.listSep', 'log.shortfall', 'log.factory', 'log.none', 'reason.take.privilege', 'reason.take.ship',
  'reason.hospice', 'reason.university', 'reason.source.faceup', 'reason.source.quarry', 'reason.colonists',
  'reason.city12', 'reason.vp_pool',
  // Gate 7 修订：建筑分类色标 / 终局确认与提示 / 私港装货状态
  'bldcat.production', 'bldcat.small_violet', 'bldcat.large_violet', 'bldcat.production.short',
  'bldcat.small_violet.short', 'bldcat.large_violet.short', 'game.bldLegend', 'game.endTag',
  'game.endTriggered', 'game.endWarnCity', 'game.endWarnVp', 'game.endWarnColonists', 'game.oneSpaceHint',
  'game.supplyTip', 'confirm.endTitle', 'confirm.endCity', 'confirm.endVp', 'confirm.endColonists',
  'confirm.endNote', 'confirm.endGo', 'confirm.endBack', 'goods.wharfLoaded', 'goods.wharfReady',
  'goods.wharfIdle', 'goods.wharfUnstaffed', 'goods.wharfUsed',
  // Gate 7 修订 2：退出确认 / 烘焙阶段产出被储备耗尽拦截的提示
  'log.produceBlocked', 'game.exit.stay', 'game.exit.auto',
  // Gate 8 修订：建筑占格数标注（1 格 / 2 格）
  'game.spaces', 'game.spacesShort',
  // 五玩法 AI 三档难度（简单 / 中等 / 困难）
  'game.room.configDifficulty', 'game.room.difficulty.easy', 'game.room.difficulty.normal', 'game.room.difficulty.hard',
  // 联机掉线/超时托管可见性（离线标签 / 回连提示 / 断网提醒）
  'game.remote.offlineTag', 'game.remote.autoOffline', 'game.remote.autoTimeout', 'game.remote.netLostAuto',

];
const ISLAND_REQUIRED_LOG_TEMPLATES = [
  'ROUND_START', 'ROLE_SELECTED', 'HACIENDA_TILE', 'TILE_TAKEN', 'TILES_REPLENISHED', 'COLONIST_PLACED',
  'COLONIST_TAKEN', 'COLONISTS_PLACED', 'COLONIST_SHIP_REFILLED', 'BUILDING_BUILT', 'GOODS_PRODUCED',
  'EXTRA_GOOD_TAKEN', 'GOOD_SOLD', 'TRADING_HOUSE_EMPTIED', 'GOODS_SHIPPED', 'WHARF_USED', 'GOODS_STORED',
  'SHIPS_UNLOADED', 'ROUND_ENDED', 'GAME_OVER',
];
const ISLAND_SHIP_KEYS = ['cargo', 'colonist', 'wharf'];
const ISLAND_MISC_KEYS = ['coin', 'vp', 'colonist', 'governor', 'tradingHouse', 'windrose', 'deckBack', 'emptySlot'];
/** v3.4：island_core 界面调色板（tokens.color.ui）必须提供的语义键（其余为纸雕水彩色族 paper-01 等） */
const ISLAND_UI_REQUIRED_KEYS = [
  'ink', 'ink-deep', 'muted', 'muted-2', 'brown', 'cream', 'cream-2', 'cream-3', 'paper',
  'pink', 'pink-deep', 'pink-soft', 'pink-soft2', 'accent', 'accent-deep', 'yellow-soft',
  'green', 'green-deep', 'green-soft', 'blue', 'blue-deep', 'blue-soft',
  'violet', 'violet-deep', 'violet-soft', 'coral', 'coral-deep', 'coral-soft',
  'warn', 'danger', 'danger-deep', 'line', 'line-2',
];



// ---- gizmos_core 分组（S8） ----
const GIZMOS_COLORS = ['red', 'yellow', 'blue', 'black'] as const;
const GIZMOS_TERMS = [
  'card', 'gems', 'pool', 'display', 'archive', 'built',
  'research', 'file', 'build', 'pick', 'converter', 'level',
];
const GIZMOS_CARD_TYPES = [
  'pick', 'build', 'file', 'research', 'upgrade', 'converter',
];
// 官方 Gizmos 108 张发明（编号 101-136 / 201-236 / 301-336）+ 起始卡
const GIZMOS_CARD_IDS = [
  'start',
  ...Array.from({ length: 36 }, (_, i) => `c${101 + i}`),
  ...Array.from({ length: 36 }, (_, i) => `c${201 + i}`),
  ...Array.from({ length: 36 }, (_, i) => `c${301 + i}`),
];
const GIZMOS_TRIGGER_TEMPLATES = [
  'pick', 'pickColor', 'pickAnyOf', 'build', 'buildColor', 'buildAnyOf', 'buildLevel',
  'buildArchive', 'file', 'research', 'onBuild',
];
const GIZMOS_EFFECT_TEMPLATES = [
  'randomGem', 'randomGemUpTo', 'points', 'upgradeGemLimit', 'upgradeStorage',
  'upgradeResearch', 'forbidFile', 'forbidResearch', 'extraPick', 'extraFile', 'extraResearch',
  'freeBuild', 'convertFrom', 'convertFromUpTo', 'convertFromAnyOf', 'convertAny',
  'convertDouble', 'convertDoubleAnyOf', 'scorePerGem', 'scorePerToken',
  'discountLevel2', 'discountArchive', 'discountResearch', 'anyColor',
];
const GIZMOS_REQUIRED_UI_KEYS = [
  'lobby.meta', 'lobby.section', 'game.room.title', 'game.room.members', 'game.room.host',
  'game.room.bot', 'game.room.addBot', 'game.room.removeBot', 'game.room.invite', 'game.room.start',
  'game.room.needMore', 'game.room.configTimeout', 'game.room.configDifficulty', 'game.room.difficulty.easy', 'game.room.difficulty.normal',
  'game.room.difficulty.hard', 'game.room.minutes', 'game.room.hostHint', 'game.room.playerHint', 'game.room.shareTitle',
  'game.room.inviteToast', 'game.room.inviteCopied', 'game.room.inviteSolo', 'game.room.maxPlayers', 'game.chat.entry',
  'game.chat.title', 'game.chat.placeholder', 'game.chat.send', 'game.chat.empty', 'game.turnMe',
  'game.turnOther', 'game.turnResearch', 'game.turnExtraFile', 'game.turnExtraResearch', 'game.turnChooseColor',
  'game.turnExtraPick', 'game.turnFreeBuild',
  'game.finalBanner', 'game.autoPill', 'game.autoReturn', 'game.auto.playing', 'game.auto.back',
  'game.auto.pill', 'game.auto.started', 'game.auto.resumed', 'game.auto.blocked', 'game.round',
  'game.ruleHint', 'game.you', 'common.clear', 'common.cancel', 'common.gotIt',
  'common.confirm', 'game.exit.title', 'game.exit.body', 'game.exit.bodySolo', 'game.exit.leave',
  'game.exit.stay', 'game.strip.pool', 'game.strip.display', 'game.strip.archive', 'game.strip.built',
  'game.strip.upgrades', 'game.strip.limit', 'game.strip.research', 'game.strip.storage', 'game.strip.points',
  'game.strip.deck', 'game.strip.triggers', 'game.strip.filedHidden', 'game.level', 'game.action.pick',
  'game.action.build', 'game.action.file', 'game.action.research', 'game.action.pass', 'game.action.skip',
  'game.action.return', 'game.action.cancel', 'game.pay.direct', 'game.pay.convert', 'game.pay.plus',
  'game.pay.any', 'game.pay.title', 'game.file.title', 'game.archive.empty', 'game.built.empty',
  'game.hidden', 'game.hidden.sub', 'game.opp.cards', 'game.opp.filed', 'game.opp.gems',
  'game.card.points', 'game.card.cost', 'game.card.costFree', 'game.card.costAny', 'game.card.start', 'game.card.built',
  'game.my.gems',
  'game.card.archive', 'game.card.research', 'game.card.trigger', 'game.card.effect', 'game.card.fromDisplay',
  'game.card.fromArchive', 'game.card.fromResearch', 'game.card.cannotBuild', 'game.card.forbidden', 'game.sheet.title',
  'game.sheet.payTitle', 'game.sheet.actions', 'game.research.title', 'game.research.hint', 'game.research.empty',
  'game.chooseColor.title', 'game.chooseColor.left', 'game.extraFile.title', 'game.extraFile.skip', 'game.extraResearch.title',
  'game.extraPick.title', 'game.extraPick.hint', 'game.extraPick.skip', 'game.freeBuild.title', 'game.freeBuild.skip',
  'game.research.remaining', 'game.log.title', 'game.log.empty', 'game.rules.title', 'game.rules.body',
  'game.turnTimer', 'game.result.title', 'game.result.sub', 'game.result.again', 'game.result.back',
  'game.result.summary', 'game.result.duration', 'game.result.line', 'game.result.detail', 'game.result.cards',
  'game.result.tokens', 'game.result.gems', 'game.result.rank', 'game.result.champion', 'game.result.tie',
  'game.remote.title', 'game.remote.codeLabel', 'game.remote.copy', 'game.remote.share', 'game.remote.copied',
  'game.remote.copyFail', 'game.remote.shareTitle', 'game.remote.inviteCopied', 'game.remote.inviteNone', 'game.remote.statusHost',
  'game.remote.statusGuest', 'game.remote.hostHint', 'game.remote.memberHint', 'game.remote.ready', 'game.remote.readyCancel',
  'game.remote.readyDone', 'game.remote.unready', 'game.remote.offline', 'game.remote.addBot', 'game.remote.seatEmpty',
  'game.remote.waitReady', 'game.remote.againWait', 'game.remote.turnWait', 'game.remote.turnOffline', 'game.remote.leaveTitle',
  'game.remote.leaveBody', 'game.remote.leaveBodyPlaying', 'game.remote.leaveStay', 'game.remote.leave', 'game.remote.you',
  'game.remote.err.notFound', 'game.remote.err.full', 'game.remote.err.started', 'game.remote.err.ended', 'game.remote.err.badCode',
  'game.remote.err.notInRoom', 'game.remote.err.network', 'game.remote.err.unknownGame', 'game.remote.err.notAllReady', 'game.remote.err.notHost',
  'game.remote.err.notStarted', 'game.remote.err.notYourTurn', 'game.err.GAME_OVER', 'game.err.NOT_YOUR_TURN', 'game.err.INVALID_ACTION',
  'game.err.ACTION_NOT_ALLOWED_IN_PHASE', 'game.err.INVALID_GEM_INDEX', 'game.err.GEM_LIMIT_REACHED', 'game.err.MISSING_CARD_ID', 'game.err.CARD_NOT_BUILDABLE',
  'game.err.START_CARD_NOT_BUILDABLE', 'game.err.NOT_ENOUGH_ENERGY', 'game.err.ARCHIVE_FORBIDDEN', 'game.err.ARCHIVE_FULL', 'game.err.CARD_NOT_IN_DISPLAY',
  'game.err.RESEARCH_FORBIDDEN', 'game.err.INVALID_LEVEL', 'game.err.DECK_EMPTY', 'game.err.INVALID_RESEARCH_CARD', 'game.err.INVALID_MODE',
  'game.err.INVALID_COLOR', 'game.err.VERSION_CONFLICT', 'game.err.DUPLICATE_ACTION', 'game.err.GAME_ALREADY_ENDED',
];
const GIZMOS_REQUIRED_LOG_TEMPLATES = [
  'PICK_GEM', 'GAIN_GEM', 'GEM_WASTED', 'EXTRA_PICK',
  'CHOOSE_COLOR', 'BUILD_CARD', 'BUILD_CARD.archive', 'BUILD_CARD.research',
  'FREE_BUILD', 'FILE_CARD', 'EXTRA_FILE', 'RESEARCH_START',
  'RESEARCH_START.extra', 'RESOLVE_RESEARCH', 'RESOLVE_RESEARCH.skip', 'RESEARCH_CANCEL',
  'TRIGGER', 'GAIN_POINTS', 'UPGRADE', 'FORBID',
  'CONVERTER_USED', 'PASS', 'END_TRIGGER', 'GAME_OVER',
];

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`[${where}] ${msg}`);

/**
 * 轻量 XML 结构校验：防止生成器把含双引号的值（如 font-family）直接插值进属性，
 * 产出浏览器拒绝加载的非法 SVG。仅检查标签属性形态，不依赖 XML 解析库。
 */
function svgShapeError(src: string): string | null {
  if (!/^\s*(<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/i.test(src)) return '根元素不是 <svg>';
  for (const tag of src.match(/<[^>]*>/g) ?? []) {
    if (!/^<\/?[a-zA-Z]/.test(tag)) continue;
    const body = tag.replace(/^<\/?[\w:-]+/, '').replace(/\/?>\s*$/, '');
    let i = 0;
    while (i < body.length) {
      while (i < body.length && /\s/.test(body[i])) i++;
      if (i >= body.length) break;
      const m = /^[\w:-]+\s*=\s*"/.exec(body.slice(i));
      if (!m) return `标签属性非法: ${tag.slice(0, 90)}`;
      i += m[0].length;
      const end = body.indexOf('"', i);
      if (end < 0) return `标签属性引号未闭合: ${tag.slice(0, 90)}`;
      i = end + 1;
      if (i < body.length && !/\s/.test(body[i])) return `属性值后有多余内容（疑似未转义双引号）: ${tag.slice(0, 90)}`;
    }
  }
  return null;
}

function dirSize(dir: string): number {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    n += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return n;
}

const dirs = fs
  .readdirSync(THEMES)
  .filter((d) => fs.statSync(path.join(THEMES, d)).isDirectory())
  .sort();
if (dirs.length === 0) err('themes', '没有发现任何主题目录');

const defaultThemes: string[] = [];
const defaultPacks: Record<string, string[]> = {};

for (const dir of dirs) {
  const base = path.join(THEMES, dir);
  const mf = path.join(base, 'manifest.json');
  if (!fs.existsSync(mf)) {
    err(dir, '缺少 manifest.json');
    continue;
  }
  let m: ThemePackManifest;
  try {
    m = JSON.parse(fs.readFileSync(mf, 'utf8')) as ThemePackManifest;
  } catch (e) {
    err(dir, 'manifest.json 不是合法 JSON: ' + (e as Error).message);
    continue;
  }
  if (m.schemaVersion !== THEME_SCHEMA_VERSION) err(dir, `schemaVersion 必须为 ${THEME_SCHEMA_VERSION}`);
  if (m.themeId !== dir) err(dir, `themeId(${m.themeId}) 与目录名不一致`);
  for (const k of ['name', 'tagline', 'version', 'styleTag', 'rarity'] as const) {
    if (!m[k]) err(dir, `缺少字段 ${k}`);
  }
  if (!m.price || !['free', 'points', 'cash'].includes(m.price.type)) err(dir, 'price 非法');
  if (m.price?.type === 'points' && !(m.price.points > 0)) err(dir, 'points 价格必须为正数');
  if (m.price?.type === 'cash' && !(m.price.cents > 0)) err(dir, 'cash 价格必须为正数');
  if (m.isDefault) defaultThemes.push(dir);

  const checkFile = (rel: string | undefined, label: string, required = true) => {
    if (!rel) {
      if (required) err(dir, `${label} 缺失`);
      return;
    }
    const f = path.join(base, rel);
    if (!fs.existsSync(f)) err(dir, `${label} 指向的文件不存在: ${rel}`);
    else if (fs.statSync(f).size === 0) err(dir, `${label} 为空文件: ${rel}`);
    else if (rel.endsWith('.svg')) {
      const bad = svgShapeError(fs.readFileSync(f, 'utf8'));
      if (bad) err(dir, `${label} 不是合法 SVG: ${rel}（${bad}）`);
    }
  };

  // ---- 主题级 tokens（设计系统）----
  const t = m.tokens;
  if (!t) {
    err(dir, '缺少 tokens');
  } else {
    for (const k of BASE_COLOR_KEYS) if (!t.color?.[k]) err(dir, `tokens.color.${k} 缺失`);
    for (const k of ['display', 'body'] as const) if (!t.font?.[k]) err(dir, `tokens.font.${k} 缺失`);
    for (const k of ['sm', 'md', 'lg', 'pill'] as const) if (!t.radius?.[k]) err(dir, `tokens.radius.${k} 缺失`);
    for (const k of ['card', 'float', 'pop'] as const) if (!t.shadow?.[k]) err(dir, `tokens.shadow.${k} 缺失`);
    for (const k of ['card', 'cardAffordable', 'cardGold'] as const) if (!t.border?.[k]) err(dir, `tokens.border.${k} 缺失`);
    for (const k of ['fast', 'normal'] as const) if (!t.motion?.[k]) err(dir, `tokens.motion.${k} 缺失`);
  }

  // ---- 主题级预览图 ----
  checkFile(m.preview?.cover, 'preview.cover');
  for (const s of m.preview?.screenshots ?? []) checkFile(s, 'preview.screenshots');
  if (!m.preview?.screenshots?.length) warnings.push(`[${dir}] preview.screenshots 为空（商店展示会少图）`);

  // ---- 游戏内容包 ----
  const packsDir = path.join(base, 'packs');
  if (!fs.existsSync(packsDir) || !fs.statSync(packsDir).isDirectory()) {
    err(dir, '缺少 packs/ 目录');
  } else {
    const packFiles = fs.readdirSync(packsDir).filter((f) => f.endsWith('.json')).sort();
    if (packFiles.length === 0) err(dir, 'packs/ 下没有任何游戏包');
    for (const file of packFiles) {
      const expectedGame = file.replace(/\.json$/, '');
      const where = `${dir}/${expectedGame}`;
      let p: ThemeGamePack;
      try {
        p = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8')) as ThemeGamePack;
      } catch (e) {
        err(where, 'pack 不是合法 JSON: ' + (e as Error).message);
        continue;
      }
      if (p.gameId !== expectedGame) err(where, `gameId(${p.gameId}) 与文件名不一致`);
      const gameId = p.gameId || expectedGame;
      if (p.isDefault) (defaultPacks[gameId] ??= []).push(dir);
      // 可选：该游戏在本主题下的品牌覆盖（标语 / 专属封面），路径相对主题目录
      if (p.brand) {
        if (p.brand.tagline !== undefined && !p.brand.tagline) err(where, 'brand.tagline 不能为空');
        const bCover = p.brand.preview?.cover;
        if (bCover) {
          if (!bCover.startsWith('preview/')) err(where, `brand.preview.cover 路径必须以 preview/ 开头: ${bCover}`);
          checkFile(bCover, 'brand.preview.cover');
        }
        for (const s of p.brand.preview?.screenshots ?? []) checkFile(s, 'brand.preview.screenshots');
      }
      const v = p.vocabulary;
      const pc = p.tokens?.color;
      const a = p.assets;
      const packCheckFile = (rel: string | undefined, label: string, required = true) => {
        if (!rel) {
          if (required) err(where, `assets.${label} 缺失`);
          return;
        }
        if (!rel.startsWith(`assets/${gameId}/`)) {
          err(where, `assets.${label} 路径必须以 assets/${gameId}/ 开头: ${rel}`);
        }
        checkFile(rel, `assets.${label}`, required);
      };

      if (gameId === 'grid_core') {
        // ================= grid_core 分组 =================
        if (!v) {
          err(where, '缺少 vocabulary');
        } else {
          for (const k of ['gameTitle', 'scoreUnit'] as const) if (!v[k]) err(where, `vocabulary.${k} 缺失`);
          for (const k of GRID_TERMS) if (!v.terms?.[k]) err(where, `vocabulary.terms.${k} 缺失`);
          for (const f of GRID_FUELS) {
            if (!v.fuels?.[f]?.label || !v.fuels?.[f]?.short) err(where, `vocabulary.fuels.${f} 缺失`);
          }
          for (const r of GRID_REGIONS) if (!v.regions?.[r]) err(where, `vocabulary.regions.${r} 缺失`);
          for (const c of GRID_CITIES) if (!v.cities?.[c]) err(where, `vocabulary.cities.${c} 缺失`);
          for (const key of GRID_REQUIRED_UI_KEYS) if (!v.ui?.[key]) err(where, `vocabulary.ui.${key} 缺失`);
        }
        for (const key of GRID_REQUIRED_LOG_TEMPLATES) {
          if (!p.logTemplates?.[key]) err(where, `logTemplates.${key} 缺失`);
        }
        if (!pc) err(where, 'pack 缺少 tokens.color 扩展色');
        else {
          for (const f of GRID_FUELS) {
            if (!pc.fuel?.[f]?.main || !pc.fuel?.[f]?.soft) err(where, `tokens.color.fuel.${f} 缺失`);
          }
          for (const r of GRID_REGIONS) {
            if (!pc.region?.[r]) err(where, `tokens.color.region.${r} 缺失`);
            if (!pc.regionSoft?.[r]) err(where, `tokens.color.regionSoft.${r} 缺失`);
          }
          if (!Array.isArray(pc.player) || pc.player.length !== 4) err(where, 'tokens.color.player 必须为 4 个颜色');
          if (!Array.isArray(pc.playerSoft) || pc.playerSoft.length !== 4) err(where, 'tokens.color.playerSoft 必须为 4 个颜色');
        }
        if (!a) err(where, '缺少 assets');
        else {
          packCheckFile(a.logo, 'logo');
          packCheckFile(a.background, 'background');
          packCheckFile(a.boardMap, 'boardMap');
          for (const f of GRID_FUELS) {
            packCheckFile(a.fuelIcons?.[f], `fuelIcons.${f}`);
            packCheckFile(a.fuelTokens?.[f], `fuelTokens.${f}`);
          }
          packCheckFile(a.plantFrame, 'plantFrame');
          packCheckFile(a.plantBack, 'plantBack');
          for (const k of GRID_PLANT_KINDS) packCheckFile(a.plantArtByKind?.[k], `plantArtByKind.${k}`);
          if (!Array.isArray(a.houseTokens) || a.houseTokens.length !== 4) err(where, 'assets.houseTokens 必须为 4 个文件');
          else a.houseTokens.forEach((rel, i) => packCheckFile(rel, `houseTokens.${i}`));
          packCheckFile(a.step3Card, 'step3Card');
          for (const k of ['emptySlot', 'coin', 'bolt', 'trophy'] as const) packCheckFile(a.decor?.[k], `decor.${k}`);
          if (!a.cityNodes) err(where, 'assets.cityNodes 缺失');
          else {
            for (const c of GRID_CITIES) {
              const n = a.cityNodes[c];
              if (!n || typeof n.x !== 'number' || typeof n.y !== 'number') err(where, `assets.cityNodes.${c} 缺失或坐标非法`);
            }
          }
          if (!a.regionShapes) err(where, 'assets.regionShapes 缺失');
          else for (const r of GRID_REGIONS) if (!a.regionShapes[r]) err(where, `assets.regionShapes.${r} 缺失`);
          if (!a.linkLabels || Object.keys(a.linkLabels).length < 80) err(where, 'assets.linkLabels 缺失或数量不足（应为 87 条连接）');
        }
      } else if (gameId === 'gems_core') {
        // ================= gems_core 分组 =================
        if (!v) {
          err(where, '缺少 vocabulary');
        } else {
          for (const k of ['gameTitle', 'scoreUnit', 'patronTitle'] as const) if (!v[k]) err(where, `vocabulary.${k} 缺失`);
          if (!Array.isArray(v.tiers) || v.tiers.length !== 3 || v.tiers.some((x) => !x)) err(where, 'vocabulary.tiers 必须为 3 个非空字符串');
          for (const k of GEMS_TERMS) {
            if (!v.terms?.[k]) err(where, `vocabulary.terms.${k} 缺失`);
          }
          for (const r of RES) {
            if (!v.resources?.[r]?.label || !v.resources?.[r]?.short) err(where, `vocabulary.resources.${r} 缺失`);
          }
          for (const key of GEMS_REQUIRED_UI_KEYS) {
            if (!v.ui?.[key]) err(where, `vocabulary.ui.${key} 缺失`);
          }
          if (!v.cardNamePattern && !v.cardNames) err(where, 'vocabulary.cardNamePattern / cardNames 至少提供一个');
        }
        for (const key of GEMS_REQUIRED_LOG_TEMPLATES) {
          if (!p.logTemplates?.[key]) err(where, `logTemplates.${key} 缺失`);
        }
        if (!pc) err(where, 'pack 缺少 tokens.color 扩展色');
        else {
          for (const r of RES) {
            if (!pc.resource?.[r]?.main || !pc.resource?.[r]?.soft) err(where, `tokens.color.resource.${r} 缺失`);
          }
        }
        if (!a) err(where, '缺少 assets');
        else {
          packCheckFile(a.logo, 'logo');
          packCheckFile(a.background, 'background', false);
          for (const r of RES) {
            packCheckFile(a.resourceIcons?.[r], `resourceIcons.${r}`);
            packCheckFile(a.resourceChips?.[r], `resourceChips.${r}`);
          }
          for (const tId of TIERS) {
            packCheckFile(a.cardFrames?.[tId], `cardFrames.${tId}`);
            packCheckFile(a.cardBacks?.[tId], `cardBacks.${tId}`);
            packCheckFile(a.cardArtByTier?.[tId], `cardArtByTier.${tId}`);
          }
          packCheckFile(a.patronPortrait, 'patronPortrait');
          for (const [id, rel] of Object.entries(a.patronPortraits ?? {})) packCheckFile(rel, `patronPortraits.${id}`);
          for (const [k, rel] of Object.entries(a.cardArtByTierResource ?? {})) packCheckFile(rel, `cardArtByTierResource.${k}`);
          for (const [k, rel] of Object.entries(a.cardArtByCard ?? {})) packCheckFile(rel, `cardArtByCard.${k}`);
          for (const k of ['emptySlot', 'star', 'victory'] as const) packCheckFile(a.decor?.[k], `decor.${k}`);
        }
      } else if (gameId === 'gizmos_core') {
        // ================= gizmos_core 分组（S8） =================
        const gv = (v ?? {}) as any;
        if (!v) {
          err(where, '缺少 vocabulary');
        } else {
          for (const k of ['gameTitle', 'scoreUnit'] as const) if (!gv[k]) err(where, `vocabulary.${k} 缺失`);
          if (!Array.isArray(gv.tiers) || gv.tiers.length !== 3 || gv.tiers.some((x: unknown) => !x)) {
            err(where, 'vocabulary.tiers 必须为 3 个非空字符串');
          }
          for (const k of GIZMOS_TERMS) if (!gv.terms?.[k]) err(where, `vocabulary.terms.${k} 缺失`);
          for (const c of GIZMOS_COLORS) {
            if (!gv.resources?.[c]?.label || !gv.resources?.[c]?.short) err(where, `vocabulary.resources.${c} 缺失`);
          }
          if (!gv.cardNames || typeof gv.cardNames !== 'object') err(where, 'vocabulary.cardNames 缺失');
          else for (const id of GIZMOS_CARD_IDS) if (!gv.cardNames[id]) err(where, `vocabulary.cardNames.${id} 缺失`);
          if (!gv.cardTypeNames || typeof gv.cardTypeNames !== 'object') err(where, 'vocabulary.cardTypeNames 缺失');
          else for (const k of GIZMOS_CARD_TYPES) if (!gv.cardTypeNames[k]) err(where, `vocabulary.cardTypeNames.${k} 缺失`);
          if (!gv.templates || typeof gv.templates !== 'object') err(where, 'vocabulary.templates 缺失');
          else {
            for (const k of GIZMOS_TRIGGER_TEMPLATES) if (!gv.templates.trigger?.[k]) err(where, `vocabulary.templates.trigger.${k} 缺失`);
            for (const k of GIZMOS_EFFECT_TEMPLATES) if (!gv.templates.effect?.[k]) err(where, `vocabulary.templates.effect.${k} 缺失`);
          }
          for (const key of GIZMOS_REQUIRED_UI_KEYS) {
            if (!gv.ui?.[key]) err(where, `vocabulary.ui.${key} 缺失`);
          }
          if (!Array.isArray(gv.botNames) || gv.botNames.length < 3) err(where, 'vocabulary.botNames 至少需要 3 个 AI 昵称');
          if (!Array.isArray(gv.botChat) || gv.botChat.length < 4) err(where, 'vocabulary.botChat 至少需要 4 句 AI 聊天');
        }
        for (const key of GIZMOS_REQUIRED_LOG_TEMPLATES) {
          if (!p.logTemplates?.[key]) err(where, `logTemplates.${key} 缺失`);
        }
        const gc = (pc ?? {}) as any;
        if (!pc) err(where, 'pack 缺少 tokens.color 扩展色');
        else {
          for (const c of GIZMOS_COLORS) {
            if (!gc.gem?.[c]?.main || !gc.gem?.[c]?.soft) err(where, `tokens.color.gem.${c} 缺失`);
          }
        }
        const ga = (a ?? {}) as any;
        if (!a) err(where, '缺少 assets');
        else {
          packCheckFile(ga.logo, 'logo');
          packCheckFile(ga.background, 'background');
          for (const c of GIZMOS_COLORS) {
            packCheckFile(ga.resourceIcons?.[c], `resourceIcons.${c}`);
            packCheckFile(ga.resourceChips?.[c], `resourceChips.${c}`);
          }
          for (const tId of TIERS) {
            packCheckFile(ga.cardFrames?.[tId], `cardFrames.${tId}`);
            packCheckFile(ga.cardBacks?.[tId], `cardBacks.${tId}`);
          }
          for (const k of ['star', 'emptySlot', 'victory'] as const) packCheckFile(ga.decor?.[k], `decor.${k}`);
        }
      } else if (gameId === 'habitat_core') {
        // ================= habitat_core 分组 =================
        if (!v) {
          err(where, '缺少 vocabulary');
        } else {
          for (const k of ['gameTitle', 'scoreUnit'] as const) if (!v[k]) err(where, `vocabulary.${k} 缺失`);
          for (const k of HAB_TERMS) if (!v.terms?.[k]) err(where, `vocabulary.terms.${k} 缺失`);
          for (const t of HAB_TERRAINS) {
            if (!v.terrains?.[t]?.label || !v.terrains?.[t]?.short) err(where, `vocabulary.terrains.${t} 缺失`);
          }
          for (const c of HAB_CARDS) if (!v.cardNames?.[c]) err(where, `vocabulary.cardNames.${c} 缺失`);
          if (!Array.isArray(v.botNames) || v.botNames.filter((x: unknown) => typeof x === 'string' && x).length < 3) {
            err(where, 'vocabulary.botNames 缺失（需至少 3 个机器人昵称）');
          }
          if (!Array.isArray(v.botChat) || v.botChat.filter((x: unknown) => typeof x === 'string' && x).length < 1) {
            err(where, 'vocabulary.botChat 缺失');
          }
          for (const key of HAB_REQUIRED_UI_KEYS) if (!v.ui?.[key]) err(where, `vocabulary.ui.${key} 缺失`);
        }
        for (const key of HAB_REQUIRED_LOG_TEMPLATES) {
          if (!p.logTemplates?.[key]) err(where, `logTemplates.${key} 缺失`);
        }
        if (!pc) err(where, 'pack 缺少 tokens.color 扩展色');
        else {
          for (const t of HAB_TERRAINS) {
            if (!pc.terrain?.[t]?.main || !pc.terrain?.[t]?.soft) err(where, `tokens.color.terrain.${t} 缺失`);
          }
        }
        if (!a) err(where, '缺少 assets');
        else {
          packCheckFile(a.logo, 'logo');
          packCheckFile(a.background, 'background');
          packCheckFile(a.decor?.emptySlot, 'decor.emptySlot');
          const h = a.habitat;
          if (!h) err(where, 'assets.habitat 缺失');
          else {
            for (const t of HAB_TERRAINS) {
              packCheckFile(h.terrainHexes?.[t], `habitat.terrainHexes.${t}`);
              packCheckFile(h.terrainIcons?.[t], `habitat.terrainIcons.${t}`);
              packCheckFile(h.terrainChips?.[t], `habitat.terrainChips.${t}`);
              packCheckFile(h.cardArtByHint?.[t], `habitat.cardArtByHint.${t}`);
            }
            for (const n of HAB_CARD_ART) packCheckFile(h.cardArtPool?.[n], `habitat.cardArtPool.${n}`);
            for (const c of HAB_PAWS) packCheckFile(h.pawIcons?.[c], `habitat.pawIcons.${c}`);
            for (const k of HAB_PAPER) packCheckFile(h.paper?.[k], `habitat.paper.${k}`);
            for (const k of ['boardHex', 'cardFrame', 'cardBack', 'cubeIcon'] as const) {
              packCheckFile(h[k], `habitat.${k}`);
            }
            for (const s of ['river', 'island'] as const) packCheckFile((h as any).boardBg?.[s], `habitat.boardBg.${s}`);
            if (!h.cellNodes) err(where, 'assets.habitat.cellNodes 缺失');
            else {
              for (const c of HAB_CELLS) {
                const n = h.cellNodes[c];
                if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) err(where, `assets.habitat.cellNodes.${c} 缺失或坐标非法`);
              }
              if (Object.keys(h.cellNodes).length !== HAB_CELLS.length) {
                err(where, `assets.habitat.cellNodes 应恰为 ${HAB_CELLS.length} 格（A 面），当前 ${Object.keys(h.cellNodes).length}`);
              }
            }
            if (!h.cellNodesIsland) err(where, 'assets.habitat.cellNodesIsland 缺失');
            else {
              for (const c of HAB_CELLS_ISLAND) {
                const n = h.cellNodesIsland[c];
                if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) err(where, `assets.habitat.cellNodesIsland.${c} 缺失或坐标非法`);
              }
              if (Object.keys(h.cellNodesIsland).length !== HAB_CELLS_ISLAND.length) {
                err(where, `assets.habitat.cellNodesIsland 应恰为 ${HAB_CELLS_ISLAND.length} 格（B 面），当前 ${Object.keys(h.cellNodesIsland).length}`);
              }
            }
          }
        }
      } else if (gameId === 'island_core') {
        // ================= island_core 分组 =================
        if (!v) {
          err(where, '缺少 vocabulary');
        } else {
          for (const k of ['gameTitle', 'scoreUnit'] as const) if (!v[k]) err(where, `vocabulary.${k} 缺失`);
          for (const k of ISLAND_TERMS) if (!v.terms?.[k]) err(where, `vocabulary.terms.${k} 缺失`);
          for (const g of ISLAND_GOODS) {
            if (!v.goods?.[g]?.label || !v.goods?.[g]?.short) err(where, `vocabulary.goods.${g} 缺失`);
          }
          for (const t of ISLAND_TILES) {
            if (!v.islandTiles?.[t]?.label || !v.islandTiles?.[t]?.short) err(where, `vocabulary.islandTiles.${t} 缺失`);
          }
          for (const b of ISLAND_BUILDINGS) {
            if (!v.buildings?.[b]?.label || !v.buildings?.[b]?.short || !v.buildings?.[b]?.desc) {
              err(where, `vocabulary.buildings.${b} 缺失（需 label/short/desc）`);
            }
          }
          for (const r of ISLAND_ROLES) {
            if (!v.roles?.[r]?.label || !v.roles?.[r]?.short || !v.roles?.[r]?.desc) {
              err(where, `vocabulary.roles.${r} 缺失（需 label/short/desc）`);
            }
          }
          for (const key of ISLAND_REQUIRED_UI_KEYS) if (!v.ui?.[key]) err(where, `vocabulary.ui.${key} 缺失`);
        }
        for (const key of ISLAND_REQUIRED_LOG_TEMPLATES) {
          if (!p.logTemplates?.[key]) err(where, `logTemplates.${key} 缺失`);
        }
        if (!pc) err(where, 'pack 缺少 tokens.color 扩展色');
        else {
          for (const g of ISLAND_GOODS) {
            if (!pc.goods?.[g]?.main || !pc.goods?.[g]?.soft) err(where, `tokens.color.goods.${g} 缺失`);
          }
          for (const t of ISLAND_TILES) {
            if (!pc.tiles?.[t]?.main || !pc.tiles?.[t]?.soft) err(where, `tokens.color.tiles.${t} 缺失`);
          }
          if (!Array.isArray(pc.player) || pc.player.length !== 4) err(where, 'tokens.color.player 必须为 4 个颜色');
          if (!Array.isArray(pc.playerSoft) || pc.playerSoft.length !== 4) err(where, 'tokens.color.playerSoft 必须为 4 个颜色');
          if (!pc.ui || typeof pc.ui !== 'object') {
            err(where, 'tokens.color.ui 缺失（island_core 界面调色板）');
          } else {
            for (const k of ISLAND_UI_REQUIRED_KEYS) {
              if (!pc.ui[k]) err(where, `tokens.color.ui.${k} 缺失`);
            }
          }
        }
        if (!a) err(where, '缺少 assets');
        else {
          packCheckFile(a.logo, 'logo');
          packCheckFile(a.background, 'background');
          for (const g of ISLAND_GOODS) packCheckFile(a.goodsIcons?.[g], `goodsIcons.${g}`);
          for (const t of ISLAND_TILES) packCheckFile(a.tileIcons?.[t], `tileIcons.${t}`);
          for (const b of ISLAND_BUILDINGS) packCheckFile(a.buildingIcons?.[b], `buildingIcons.${b}`);
          for (const r of ISLAND_ROLES) packCheckFile(a.roleIcons?.[r], `roleIcons.${r}`);
          const ships = (a.ships ?? {}) as Record<string, string | undefined>;
          const misc = (a.misc ?? {}) as Record<string, string | undefined>;
          for (const k of ISLAND_SHIP_KEYS) packCheckFile(ships[k], `ships.${k}`);
          for (const k of ISLAND_MISC_KEYS) packCheckFile(misc[k], `misc.${k}`);
        }
      } else {
        warnings.push(`[${where}] 未知 gameId「${gameId}」，仅做通用校验`);
      }
    }
  }

  // 边界：主题目录不能包含业务代码
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js|mjs|cjs)$/.test(e.name)) err(dir, `主题目录内不允许出现代码文件: ${path.relative(base, p)}`);
    }
  };
  walk(base);

  const size = dirSize(base);
  if (size > MAX_THEME_BYTES) err(dir, `主题体积 ${(size / 1024 / 1024).toFixed(2)}MB 超过预算 ${MAX_THEME_BYTES / 1024 / 1024}MB`);
  console.log(`[theme:check] ${dir}: ${(size / 1024).toFixed(0)} KB`);
}

if (defaultThemes.length > 1) err('themes', `只能有一个 isDefault 主题，当前: ${defaultThemes.join(', ')}`);
if (defaultThemes.length === 0) warnings.push('没有任何主题标记 isDefault');
for (const [gameId, list] of Object.entries(defaultPacks)) {
  if (list.length > 1) err('themes', `游戏 ${gameId} 只能有一个默认主题包，当前: ${list.join(', ')}`);
}

if (warnings.length) for (const w of warnings) console.warn('WARN ' + w);
if (errors.length) {
  for (const e of errors) console.error('ERROR ' + e);
  console.error(`\n[theme:check] 失败：${errors.length} 个问题`);
  process.exit(1);
}
console.log(`[theme:check] 通过：${dirs.length} 套主题`);
