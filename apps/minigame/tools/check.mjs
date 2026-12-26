#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 包体 / 清单校验（S1，S5 起追加分包校验）
 *
 * 校验 dist/：
 *  1. 必需文件存在：game.js / game.json / project.config.json
 *  2. project.config.json：appid = wxab54c747c0de7990，compileType = game
 *  3. game.json 里的 subpackages（S5 起）各自目录存在、互不嵌套
 *  4. 主包（dist 总大小 - 各分包目录）≤ 4MB；主包+分包总大小 ≤ 30MB
 *
 * 用法：在 boardgame-hub 根目录 `npm run check:minigame`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const DIST = path.join(APP_ROOT, 'dist');

const LIMIT_MAIN = 4 * 1024 * 1024;
const LIMIT_TOTAL = 30 * 1024 * 1024;
const EXPECTED_APPID = 'wxab54c747c0de7990';

const errors = [];
const fail = (msg) => errors.push(msg);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const MB = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(full);
    else if (entry.isFile()) total += fs.statSync(full).size;
  }
  return total;
}

function main() {
  if (!fs.existsSync(DIST)) {
    console.error('[check] 找不到 dist/，请先运行 npm run build:minigame');
    process.exit(1);
  }

  // 1) 必需文件
  for (const file of ['game.js', 'game.json', 'project.config.json']) {
    if (!fs.existsSync(path.join(DIST, file))) fail(`缺少 dist/${file}`);
  }

  // 2) project.config.json
  if (fs.existsSync(path.join(DIST, 'project.config.json'))) {
    const cfg = JSON.parse(fs.readFileSync(path.join(DIST, 'project.config.json'), 'utf8'));
    if (cfg.appid !== EXPECTED_APPID) fail(`appid 应为 ${EXPECTED_APPID}，实际 ${cfg.appid}`);
    if (cfg.compileType !== 'game') fail(`compileType 应为 game，实际 ${cfg.compileType}`);
  }

  // 3) game.json / 分包
  let subpackages = [];
  if (fs.existsSync(path.join(DIST, 'game.json'))) {
    const game = JSON.parse(fs.readFileSync(path.join(DIST, 'game.json'), 'utf8'));
    if (Array.isArray(game.subpackages)) subpackages = game.subpackages;
  }

  const subRoots = [];
  for (const sp of subpackages) {
    if (!sp || typeof sp.name !== 'string' || typeof sp.root !== 'string') {
      fail(`subpackages 项缺少 name/root：${JSON.stringify(sp)}`);
      continue;
    }
    const rootDir = path.join(DIST, sp.root);
    if (!fs.existsSync(rootDir)) {
      fail(`分包 ${sp.name} 的目录不存在：dist/${sp.root}`);
      continue;
    }
    if (!fs.statSync(rootDir).isDirectory()) {
      fail(`分包 ${sp.name} 的 root 必须是目录：dist/${sp.root}`);
      continue;
    }
    if (!fs.existsSync(path.join(rootDir, 'game.js'))) {
      fail(`分包 ${sp.name} 缺少入口 dist/${path.join(sp.root, 'game.js')}`);
    }
    subRoots.push({ ...sp, dir: path.resolve(rootDir), bytes: dirSize(rootDir) });
  }
  // 分包目录互不嵌套
  for (let i = 0; i < subRoots.length; i += 1) {
    for (let j = i + 1; j < subRoots.length; j += 1) {
      const a = subRoots[i].dir + path.sep;
      const b = subRoots[j].dir + path.sep;
      if (a.startsWith(b) || b.startsWith(a)) {
        fail(`分包目录互相嵌套：${subRoots[i].name} 与 ${subRoots[j].name}`);
      }
    }
  }

  // 4) 主题产物（S2：主题运行时 + 资产管线）
  if (!fs.existsSync(path.join(APP_ROOT, 'src/generated/theme-meta.ts'))) {
    fail('缺少 src/generated/theme-meta.ts（主题管线未运行，请重新 npm run build:minigame）');
  }
  for (const file of [
    'images/cover_cat_patisserie.jpg',
    'images/cover_classic_grid.jpg',
    'images/boot_art.jpg',
    'images/lobby_cover.jpg',
    'fonts/zcool_kuaile.ttf',
    'fonts/baloo2_extra_bold.ttf',
  ]) {
    if (!fs.existsSync(path.join(DIST, file))) fail(`缺少 dist/${file}`);
  }

  // 4.4) 经典主题五玩法大厅封面（AI 生成插画 + 经典卡框合成，JPEG）
  for (const g of ['gems_core', 'grid_core', 'habitat_core', 'island_core', 'gizmos_core']) {
    if (!fs.existsSync(path.join(DIST, 'images', `cover_classic_grid_${g}.jpg`))) fail(`缺少 dist/images/cover_classic_grid_${g}.jpg（经典主题玩法封面）`);
  }
  // 4.5) 用户能力产物（S4）：12 张预设头像 + 云函数 game + project.config 的 cloudfunctionRoot
  for (const id of ['fox', 'cat', 'panda', 'frog', 'tiger', 'rabbit', 'koala', 'penguin', 'octopus', 'unicorn', 'whale', 'lion']) {
    if (!fs.existsSync(path.join(DIST, 'images/avatars', `${id}.png`))) fail(`缺少 dist/images/avatars/${id}.png（S4 预设头像）`);
  }
  if (!fs.existsSync(path.join(DIST, 'cloudfunctions/game/index.js'))) fail('缺少 dist/cloudfunctions/game/index.js（S4 云函数）');
  else {
    const cloudIndex = fs.readFileSync(path.join(DIST, 'cloudfunctions/game/index.js'), 'utf8');
    for (const marker of ['ROOM_ACTIONS', 'createRoomEngine', 'room-core', 'createCloudRoomStore']) {
      if (cloudIndex.indexOf(marker) < 0) fail(`云函数 dist/cloudfunctions/game/index.js 缺少 S7 房间路由标记 ${marker}`);
    }
  }
  if (!fs.existsSync(path.join(DIST, 'cloudfunctions/game/room-core.js'))) {
    fail('缺少 dist/cloudfunctions/game/room-core.js（S7 房间内核，随云函数上传）');
  } else {
    const rc = fs.readFileSync(path.join(DIST, 'cloudfunctions/game/room-core.js'), 'utf8');
    for (const marker of ['createRoomEngine', 'createMemoryStore', 'pickBotAction', 'createRoom', 'joinRoom', 'startRoom', 'rematch', 'myRoom']) {
      if (rc.indexOf(marker) < 0) fail(`云函数房间内核 dist/cloudfunctions/game/room-core.js 缺少标记 ${marker}`);
    }
    // 内核不得依赖 wx / 云数据库（纯逻辑，便于单测与浏览器 mock 复用）
    for (const bad of ['wx-server-sdk', 'wx.cloud', 'getWXContext']) {
      if (rc.indexOf(bad) >= 0) fail(`云端房间内核不应依赖 ${bad}（应保持纯逻辑）`);
    }
  }
  if (fs.existsSync(path.join(DIST, 'project.config.json'))) {
    const cfg = JSON.parse(fs.readFileSync(path.join(DIST, 'project.config.json'), 'utf8'));
    if (cfg.cloudfunctionRoot !== 'cloudfunctions/') fail(`project.config.json 的 cloudfunctionRoot 应为 cloudfunctions/，实际 ${cfg.cloudfunctionRoot}`);
  }

  // 4.6) 喵喵主题四玩法大厅封面（S4 返工）：按玩法切换主卡片水彩面板
  for (const g of ['grid_core', 'habitat_core', 'island_core', 'gizmos_core']) {
    if (!fs.existsSync(path.join(DIST, 'images', `lobby_cover_${g}.jpg`))) fail(`缺少 dist/images/lobby_cover_${g}.jpg（喵喵主题玩法大厅封面）`);
  }

  // 4.7) S5：gems 分包 + 主包隔离校验
  const gemsSp = subpackages.find((sp) => sp && sp.name === 'gems');
  if (!gemsSp) fail('game.json 的 subpackages 缺少 gems 分包（应含 { name: "gems", root: "games/gems/" }）');
  else if (gemsSp.root !== 'games/gems/') fail(`gems 分包 root 应为 games/gems/，实际 ${gemsSp.root}`);
  const gemsEntry = path.join(DIST, 'games/gems/game.js');
  if (!fs.existsSync(gemsEntry)) {
    fail('缺少 gems 分包入口 dist/games/gems/game.js');
  } else {
    const gemsCode = fs.readFileSync(gemsEntry, 'utf8');
    for (const marker of ['gemsCorePlugin', 'gems_core', 'pickBotAction', 'GemsSession', '__bghGemsDebug', 'renderScreen', 'onKeyboardConfirm', 'bonusRowPlan', 'game.chat.entry', 'game.room.invite', 'autoStepSelf', 'game.auto.playing', 'game.auto.back', 'shortenSelfTimer']) {
      if (gemsCode.indexOf(marker) < 0) fail(`gems 分包代码缺少 S6 对局标记 ${marker}（分包可能未打进 gems-core / 单机会话 / 渲染器）`);
    }
    // S7：云房间联机（客户端会话 + 房间等候页 + 联机对局接线）
    for (const marker of ['OnlineGemsSession', 'renderOnlineRoom', 'online-room', 'online:start', 'online:ready', 'online:copy', 'online:share', 'online:addBot', 'online:leaveGo', 'online:back', 'leaveOnlineAndExit', 'game.remote.title', 'game.remote.leaveBodyPlaying', 'rematch']) {
      if (gemsCode.indexOf(marker) < 0) fail(`gems 分包代码缺少 S7 联机标记 ${marker}（分包可能未打进联机会话 / 房间页 / 联机对局）`);
    }
    if (gemsCode.indexOf('__BGH_GAME_MODULES__') < 0) fail('gems 分包代码缺少模块注册（__BGH_GAME_MODULES__）');
  }
  for (const themeId of ['cat_patisserie', 'classic_grid']) {
    const dir = path.join(DIST, 'games/gems/assets', themeId);
    if (!fs.existsSync(dir)) {
      fail(`缺少 gems 分包主题资产 dist/games/gems/assets/${themeId}`);
      continue;
    }
    const n = (function countFiles(d) {
      let c = 0;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) c += e.isDirectory() ? countFiles(path.join(d, e.name)) : 1;
      return c;
    })(dir);
    if (n < 30) fail(`gems 分包主题资产 ${themeId} 只有 ${n} 个文件（预期两套主题各 40+ 个）`);
  }
  // 4.8) S8：gizmos 分包（爆珠糖屋 / 爆珠发明）+ 主包隔离 + 云端注册
  const gizSp = subpackages.find((sp) => sp && sp.name === 'gizmos');
  if (!gizSp) fail('game.json 的 subpackages 缺少 gizmos 分包（应含 { name: "gizmos", root: "games/gizmos/" }）');
  else if (gizSp.root !== 'games/gizmos/') fail(`gizmos 分包 root 应为 games/gizmos/，实际 ${gizSp.root}`);
  const gizEntry = path.join(DIST, 'games/gizmos/game.js');
  if (!fs.existsSync(gizEntry)) {
    fail('缺少 gizmos 分包入口 dist/games/gizmos/game.js');
  } else {
    const gzCode = fs.readFileSync(gizEntry, 'utf8');
    for (const marker of ['gizmosCorePlugin', 'gizmos_core', 'GizmosSession', 'OnlineGizmosSession', 'createGizmosRenderer', 'GizmosTheme', '__bghGizmosDebug', 'renderScreen', 'onKeyboardConfirm', 'game.action.research', 'game.room.configDifficulty', 'game.remote.title', 'online:start', 'online:ready', 'online:addBot', 'leaveOnlineAndExit', 'rematch', 'shortenSelfTimer', '__BGH_GAME_MODULES__']) {
      if (gzCode.indexOf(marker) < 0) fail(`gizmos 分包代码缺少 S8 标记 ${marker}`);
    }
  }
  for (const themeId of ['cat_patisserie', 'classic_grid']) {
    const dir = path.join(DIST, 'games/gizmos/assets', themeId);
    if (!fs.existsSync(dir)) {
      fail(`缺少 gizmos 分包主题资产 dist/games/gizmos/assets/${themeId}`);
      continue;
    }
    const n = (function countFiles(d) {
      let c = 0;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) c += e.isDirectory() ? countFiles(path.join(d, e.name)) : 1;
      return c;
    })(dir);
    if (n < 15) fail(`gizmos 分包主题资产 ${themeId} 只有 ${n} 个文件（预期两套主题各 16+ 个）`);
  }
  {
    const rcPath = path.join(DIST, 'cloudfunctions/game/room-core.js');
    if (fs.existsSync(rcPath)) {
      const rc = fs.readFileSync(rcPath, 'utf8');
      for (const marker of ['gizmos_core', 'gizmosCorePlugin']) {
        if (rc.indexOf(marker) < 0) fail(`云函数房间内核 dist/cloudfunctions/game/room-core.js 缺少 S8 标记 ${marker}（应注册 gizmos_core 内核）`);
      }
    }
  }

  // 4.9) S9：grid 分包（输电网 / 糖果工坊）+ 主包隔离 + 云端注册
  const gridSp = subpackages.find((sp) => sp && sp.name === 'grid');
  if (!gridSp) fail('game.json 的 subpackages 缺少 grid 分包（应含 { name: "grid", root: "games/grid/" }）');
  else if (gridSp.root !== 'games/grid/') fail(`grid 分包 root 应为 games/grid/，实际 ${gridSp.root}`);
  const gridEntry = path.join(DIST, 'games/grid/game.js');
  if (!fs.existsSync(gridEntry)) {
    fail('缺少 grid 分包入口 dist/games/grid/game.js');
  } else {
    const grCode = fs.readFileSync(gridEntry, 'utf8');
    for (const marker of ['gridCorePlugin', 'grid_core', 'GridSession', 'OnlineGridSession', 'createGridRenderer', 'GridTheme', '__bghGridDebug', 'renderScreen', 'onKeyboardConfirm', 'room.regionManual', 'room.regionConnect', 'build.pathLabel', 'build.zoomHint', 'game.remote.title', 'online:start', 'online:ready', 'online:addBot', 'leaveOnlineAndExit', 'rematch', 'shortenSelfTimer', '__BGH_GAME_MODULES__']) {
      if (grCode.indexOf(marker) < 0) fail(`grid 分包代码缺少 S9 标记 ${marker}`);
    }
  }
  for (const themeId of ['cat_patisserie', 'classic_grid']) {
    const dir = path.join(DIST, 'games/grid/assets', themeId);
    if (!fs.existsSync(dir)) {
      fail(`缺少 grid 分包主题资产 dist/games/grid/assets/${themeId}`);
      continue;
    }
    const n = (function countFiles(d) {
      let c = 0;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) c += e.isDirectory() ? countFiles(path.join(d, e.name)) : 1;
      return c;
    })(dir);
    if (n < 24) fail(`grid 分包主题资产 ${themeId} 只有 ${n} 个文件（预期两套主题各 27 个）`);
  }
  {
    const rcPath = path.join(DIST, 'cloudfunctions/game/room-core.js');
    if (fs.existsSync(rcPath)) {
      const rc = fs.readFileSync(rcPath, 'utf8');
      for (const marker of ['grid_core', 'gridCorePlugin', 'regionSelection']) {
        if (rc.indexOf(marker) < 0) fail(`云函数房间内核 dist/cloudfunctions/game/room-core.js 缺少 S9 标记 ${marker}（应注册 grid_core 内核并支持区域配置）`);
      }
    }
  }

  // 4.10) S10：habitat 分包（自然和弦）+ 主包隔离 + 云端注册
  const habSp = subpackages.find((sp) => sp && sp.name === 'habitat');
  if (!habSp) fail('game.json 的 subpackages 缺少 habitat 分包（应含 { name: "habitat", root: "games/habitat/" }）');
  else if (habSp.root !== 'games/habitat/') fail(`habitat 分包 root 应为 games/habitat/，实际 ${habSp.root}`);
  const habEntry = path.join(DIST, 'games/habitat/game.js');
  if (!fs.existsSync(habEntry)) {
    fail('缺少 habitat 分包入口 dist/games/habitat/game.js');
  } else {
    const hbCode = fs.readFileSync(habEntry, 'utf8');
    for (const marker of ['ANIMAL_CARDS', 'habitat_core', 'HabitatSession', 'OnlineHabitatSession', 'createHabitatRenderer', '__bghHabitatDebug', 'renderScreen', 'onKeyboardConfirm', 'online:side', 'chat:quick', 'sheet:atlas', 'game.cubeOk', 'game.remote.title', 'online:start', 'online:ready', 'online:addBot', 'leaveOnlineAndExit', 'rematch', 'shortenSelfTimer', '__BGH_GAME_MODULES__']) {
      if (hbCode.indexOf(marker) < 0) fail(`habitat 分包代码缺少 S10 标记 ${marker}`);
    }
  }
  for (const themeId of ['cat_patisserie', 'classic_grid']) {
    const dir = path.join(DIST, 'games/habitat/assets', themeId);
    if (!fs.existsSync(dir)) {
      fail(`缺少 habitat 分包主题资产 dist/games/habitat/assets/${themeId}`);
      continue;
    }
    const n = (function countFiles(d) {
      let c = 0;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) c += e.isDirectory() ? countFiles(path.join(d, e.name)) : 1;
      return c;
    })(dir);
    if (n < 35) fail(`habitat 分包主题资产 ${themeId} 只有 ${n} 个文件（预期两套主题各 41 个）`);
    for (const side of ['river', 'island']) {
      const bgFile = path.join(dir, 'bitmaps/decor', `board-bg-${side}.jpg`);
      if (!fs.existsSync(bgFile)) fail(`habitat 分包主题资产 ${themeId} 缺少花园背景 ${bgFile}`);
    }
  }
  {
    const rcPath = path.join(DIST, 'cloudfunctions/game/room-core.js');
    if (fs.existsSync(rcPath)) {
      const rc = fs.readFileSync(rcPath, 'utf8');
      for (const marker of ['habitat_core', 'ANIMAL_CARDS']) {
        if (rc.indexOf(marker) < 0) fail(`云函数房间内核 dist/cloudfunctions/game/room-core.js 缺少 S10 标记 ${marker}（应注册 habitat_core 内核）`);
      }
    }
  }

  // 4.11) S11：island 分包（喵喵庄园 / 波多黎各）+ 主包隔离 + 云端注册
  const islSp = subpackages.find((sp) => sp && sp.name === 'island');
  if (!islSp) fail('game.json 的 subpackages 缺少 island 分包（应含 { name: "island", root: "games/island/" }）');
  else if (islSp.root !== 'games/island/') fail(`island 分包 root 应为 games/island/，实际 ${islSp.root}`);
  const islEntry = path.join(DIST, 'games/island/game.js');
  if (!fs.existsSync(islEntry)) {
    fail('缺少 island 分包入口 dist/games/island/game.js');
  } else {
    const isCode = fs.readFileSync(islEntry, 'utf8');
    for (const marker of ['ISLAND_THEME_DATA', 'island_core', 'IslandSession', 'OnlineIslandSession', 'createIslandRenderer', '__bghIslandDebug', 'renderScreen', 'onKeyboardConfirm', 'chat:quick', 'game.rules.body', 'bldcat.', 'game.remote.title', 'online:start', 'online:ready', 'online:addBot', 'leaveOnlineAndExit', 'rematch', 'shortenSelfTimer', '__BGH_GAME_MODULES__']) {
      if (isCode.indexOf(marker) < 0) fail(`island 分包代码缺少 S11 标记 ${marker}`);
    }
  }
  for (const themeId of ['cat_patisserie', 'classic_grid']) {
    const dir = path.join(DIST, 'games/island/assets', themeId);
    if (!fs.existsSync(dir)) {
      fail(`缺少 island 分包主题资产 dist/games/island/assets/${themeId}`);
      continue;
    }
    let pngN = 0;
    let allN = 0;
    (function countFiles(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) countFiles(path.join(d, e.name));
        else {
          allN += 1;
          if (e.name.toLowerCase().endsWith('.png')) pngN += 1;
        }
      }
    })(dir);
    if (pngN < 13) fail(`island 分包主题资产 ${themeId} 只有 ${pngN} 张 PNG（预期两套主题各 13 张：logo/背景/船/杂项）`);
    if (allN < 65) fail(`island 分包主题资产 ${themeId} 只有 ${allN} 个文件（预期 13 PNG + 52 张设计稿美术 JPG：界面 11 + 货物/田块/建筑/职业 41）`);
    for (const rel of ['art/tabs/tab_players.jpg', 'art/tabs/tab_island.jpg', 'art/tabs/tab_city.jpg', 'art/tabs/tab_goods.jpg', 'art/avatars/avatar_me.jpg', 'art/avatars/avatar_captain.jpg', 'art/avatars/avatar_merchant.jpg', 'art/avatars/avatar_artisan.jpg', 'art/scenes/shop_window.jpg', 'art/scenes/ship.jpg', 'art/misc/mascot.jpg', 'art/goods/good_corn.jpg', 'art/tiles/plant_corn.jpg', 'art/buildings/bld_hacienda.jpg', 'art/roles/role_settler.jpg']) {
      if (!fs.existsSync(path.join(dir, rel))) fail(`island 分包主题资产 ${themeId} 缺少界面美术 ${rel}`);
    }
  }
  {
    const rcPath = path.join(DIST, 'cloudfunctions/game/room-core.js');
    if (fs.existsSync(rcPath)) {
      const rc = fs.readFileSync(rcPath, 'utf8');
      for (const marker of ['island_core', 'SELECT_ROLE', 'CAPTAIN_LOAD']) {
        if (rc.indexOf(marker) < 0) fail(`云函数房间内核 dist/cloudfunctions/game/room-core.js 缺少 S11 标记 ${marker}（应注册 island_core 内核）`);
      }
    }
  }

  if (fs.existsSync(path.join(DIST, 'game.js'))) {
    const mainCode = fs.readFileSync(path.join(DIST, 'game.js'), 'utf8');
    const forbidden = ['gemsCorePlugin', 'pickBotAction', 'TAKE_THREE', 'bgh-gems-', 'GEMS_THEME_DATA', 'buildGemsFixtures', 'createGemsRenderer', 'ALL_CARDS', 'GemsSession', 'createGemsSession', 'gizmosCorePlugin', 'GIZMOS_THEME_DATA', 'createGizmosRenderer', 'GizmosSession', 'OnlineGizmosSession', 'gizmos_core.cat_patisserie', 'gridCorePlugin', 'GRID_THEME_DATA', 'createGridRenderer', 'GridSession', 'OnlineGridSession', 'grid_core.cat_patisserie', 'ANIMAL_CARDS', 'HABITAT_THEME_DATA', 'createHabitatRenderer', 'HabitatSession', 'OnlineHabitatSession', 'habitat_core.cat_patisserie', 'ISLAND_THEME_DATA', 'createIslandRenderer', 'IslandSession', 'OnlineIslandSession', 'island_core.cat_patisserie', 'ISLAND_SPACES', 'islandCorePlugin'];
    for (const marker of forbidden) {
      if (mainCode.indexOf(marker) >= 0) fail(`主包 dist/game.js 不应包含 gems/gizmos 内核或分包代码（发现标记 ${marker}）`);
    }
    if (mainCode.indexOf('__BGH_GAME_MODULES__') < 0) fail('主包缺少分包模块读取逻辑（__BGH_GAME_MODULES__）');
    if (mainCode.indexOf('loadSubpackage') < 0) fail('主包缺少分包加载调用（wx.loadSubpackage）');
    for (const marker of ['isFullScreen', 'renderScreen', 'shareAppMessage', 'timerUrgent']) {
      if (mainCode.indexOf(marker) < 0) fail(`主包缺少 S6 返工接线标记 ${marker}（整屏准备页 / 对局键盘转发 / 邀请好友）`);
    }
    // S7：大厅建房 / 加入 / 启动恢复 / 分享直达 / 宿主云能力
    for (const marker of ['callGameCloud', 'getLaunchContext', 'createRoom', 'joinRoom', 'myRoom', 'getLaunchOptionsSync', 'copyText', 'setClipboardData']) {
      if (mainCode.indexOf(marker) < 0) fail(`主包缺少 S7 联机接线标记 ${marker}（大厅建房/加入/恢复/分享直达/宿主云能力）`);
    }
    // S7：房间内核只在云函数侧（主包不得包含内核逻辑）
    for (const marker of ['createRoomEngine', 'createMemoryStore', 'RoomDoc', 'autoStep']) {
      if (mainCode.indexOf(marker) >= 0) fail(`主包 dist/game.js 不应包含房间内核逻辑（发现标记 ${marker}；应在 cloudfunctions/game/room-core.js）`);
    }
  }

  // 5) 体积
  const totalBytes = dirSize(DIST);
  const subBytes = subRoots.reduce((sum, sp) => sum + sp.bytes, 0);
  const mainBytes = totalBytes - subBytes;

  console.log('');
  console.log('── 微信小游戏包体检查 ─────────────────────────────');
  console.log(`  主包      : ${kb(mainBytes).padStart(10)} / ${kb(LIMIT_MAIN)}   (${MB(mainBytes)} / 4 MB)`);
  console.log(`  分包数量  : ${subRoots.length}`);
  for (const sp of subRoots) {
    console.log(`    - ${sp.name.padEnd(10)} ${kb(sp.bytes).padStart(10)}   (dist/${sp.root})`);
  }
  console.log(`  总包      : ${kb(totalBytes).padStart(10)} / ${kb(LIMIT_TOTAL)}   (${MB(totalBytes)} / 30 MB)`);
  console.log('───────────────────────────────────────────────────');

  if (mainBytes > LIMIT_MAIN) fail(`主包超限：${kb(mainBytes)} > ${kb(LIMIT_MAIN)}`);
  if (totalBytes > LIMIT_TOTAL) fail(`总包超限：${kb(totalBytes)} > ${kb(LIMIT_TOTAL)}`);

  if (errors.length) {
    console.error('');
    for (const e of errors) console.error(`[check] ✗ ${e}`);
    process.exit(1);
  }
  console.log(`[check] ✓ 通过：主包 ${kb(mainBytes)}，总包 ${kb(totalBytes)}，分包 ${subRoots.length} 个`);
  process.exit(0);
}

main();
