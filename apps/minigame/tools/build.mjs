#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 构建脚本（S5：分包机制 + 注册表 + gems 只读棋盘）
 *
 * 把 apps/minigame/src/** 打包成微信开发者工具可直接打开的 dist/：
 *   dist/game.js            主包代码（esbuild 打包 src/main.ts + src/theme 运行时 + src/generated/theme-meta.ts
 *                           + src/platform 组件库/GameShell/分包加载器 + src/registry 注册表；不含任何玩法内核）
 *   dist/game.json          小游戏清单（注入 subpackages：gems 分包 root games/gems/）
 *   dist/games/gems/game.js  gems 玩法分包（esbuild 打包 src/games/gems/index.ts + gems-core + engine-core + shared）
 *   dist/games/gems/assets/** gems 分包主题资产（两套主题，由 theme-pipeline 物化到 src/games/gems/assets）
 *   dist/project.config.json 开发者工具项目配置（appid wxab54c747c0de7990 / compileType game）
 *   dist/images/**          静态图片（主题封面/玩法品牌封面 PNG + 加载页插画 boot_art.jpg + 大厅专属封面 lobby_cover.jpg 与喵喵四玩法 lobby_cover_<gameId>.jpg）
 *   dist/fonts/**           加载页自定义字体子集（站酷快乐体 / Baloo 2 ExtraBold，见 src/fonts）
 *   dist/cloudfunctions/**  云函数（如 cloudfunctions/ 存在，S4 起）
 *
 * 构建前先跑主题管线 tools/theme-pipeline.mjs：
 *   - 校验两套主题 manifest/packs（theme:check 逻辑，缺 key 回退默认主题 + 打印告警 + 自检）
 *   - 物化 manifest.preview.cover / pack.brand.preview.cover 声明的封面到 src/images/
 *   - 生成 src/generated/theme-meta.ts（tokens + 大厅词汇）
 *   - 生成 src/generated/gems-theme-data.ts 并物化 gems 分包两套主题资产到 src/games/gems/assets/（仅进分包）
 *
 * 用法：在 boardgame-hub 根目录 `npm run build:minigame`
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runThemePipeline } from './theme-pipeline.mjs';
import { prepareAvatars } from './prepare_avatars.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const DIST = path.join(APP_ROOT, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf8'));

/** 当前在 SKILL 里对应的步骤标签，显示在启动页底部 */
const BUILD_TAG = 'S13：围坐房间页 + 联机托管按回合时间 + 经典主题原名';
const APPID = 'wxab54c747c0de7990';

function log(msg) {
  console.log(`[build] ${msg}`);
}

function rmrf(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(full);
    else if (entry.isFile()) total += fs.statSync(full).size;
  }
  return total;
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main() {
  log('清理 dist/ …');
  // 只清空 dist 里的内容，不删 dist 目录本身：开发者工具/云函数上传进程的工作目录若指向 dist，删掉目录会报 `ENOENT: uv_cwd`
  // S24b：保留 project.config.json / project.private.config.json（项目身份文件），避免构建瞬间「删掉再写」触发开发者工具「项目身份已改变」导致上传失败
  const KEEP_IN_DIST = new Set(['project.config.json', 'project.private.config.json']);
  fs.mkdirSync(DIST, { recursive: true });
  for (const name of fs.readdirSync(DIST)) {
    if (KEEP_IN_DIST.has(name)) continue;
    rmrf(path.join(DIST, name));
  }

  // 0) 主题管线：theme:check 校验 + 封面资产物化 + 生成 src/generated/theme-meta.ts
  log('运行主题管线（theme:check 校验 / 封面物化 / 生成 theme-meta.ts）…');
  const report = runThemePipeline();
  log(`主题管线完成：${report.themeOrder.join(' / ')}，物化封面 ${report.outputs.length} 张，缺 key 告警 ${report.warnings.length} 条`);

  // 0.5) 预设头像（S4）：网页版 SVG 头像栅格化 → src/images/avatars/*.png
  const avatars = prepareAvatars();
  log(`物化预设头像 ${avatars.length} 张 → src/images/avatars（共 ${kb(avatars.reduce((n, a) => n + a.bytes, 0))}）`);

  // 1) 主包入口：src/main.ts → dist/game.js
  log('打包主包 src/main.ts → dist/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/main.ts')],
    outfile: path.join(DIST, 'game.js'),
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });

  // 1.5) S5：gems 玩法分包（独立包，按需加载；不打进主包）
  log('打包 gems 分包 src/games/gems/index.ts → dist/games/gems/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/games/gems/index.ts')],
    outfile: path.join(DIST, 'games/gems/game.js'),
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });
  const gemsAssetsSrc = path.join(APP_ROOT, 'src/games/gems/assets');
  if (fs.existsSync(gemsAssetsSrc)) {
    fs.cpSync(gemsAssetsSrc, path.join(DIST, 'games/gems/assets'), { recursive: true });
    log(`复制 gems 分包主题资产 → dist/games/gems/assets（${kb(dirSize(path.join(DIST, 'games/gems/assets')))}）`);
  }

  // 1.6) S8：gizmos 玩法分包（独立包，按需加载；不打进主包）
  log('打包 gizmos 分包 src/games/gizmos/index.ts → dist/games/gizmos/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/games/gizmos/index.ts')],
    outfile: path.join(DIST, 'games/gizmos/game.js'),
    bundle: true,
    // 分包产物用 IIFE 包裹：顶层变量不泄漏到全局（真机按模块执行，预览壳按 <script> 执行，均不与其他脚本命名冲突）
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });
  const gizmosAssetsSrc = path.join(APP_ROOT, 'src/games/gizmos/assets');
  if (fs.existsSync(gizmosAssetsSrc)) {
    fs.cpSync(gizmosAssetsSrc, path.join(DIST, 'games/gizmos/assets'), { recursive: true });
    log(`复制 gizmos 分包主题资产 → dist/games/gizmos/assets（${kb(dirSize(path.join(DIST, 'games/gizmos/assets')))}）`);
  }

  // 1.7) S9：grid 玩法分包（独立包，按需加载；不打进主包）
  log('打包 grid 分包 src/games/grid/index.ts → dist/games/grid/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/games/grid/index.ts')],
    outfile: path.join(DIST, 'games/grid/game.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });
  const gridAssetsSrc = path.join(APP_ROOT, 'src/games/grid/assets');
  if (fs.existsSync(gridAssetsSrc)) {
    fs.cpSync(gridAssetsSrc, path.join(DIST, 'games/grid/assets'), { recursive: true });
    log(`复制 grid 分包主题资产 → dist/games/grid/assets（${kb(dirSize(path.join(DIST, 'games/grid/assets')))}）`);
  }

  // 1.8) S10：habitat 玩法分包（独立包，按需加载；不打进主包）
  log('打包 habitat 分包 src/games/habitat/index.ts → dist/games/habitat/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/games/habitat/index.ts')],
    outfile: path.join(DIST, 'games/habitat/game.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });
  const habitatAssetsSrc = path.join(APP_ROOT, 'src/games/habitat/assets');
  if (fs.existsSync(habitatAssetsSrc)) {
    fs.cpSync(habitatAssetsSrc, path.join(DIST, 'games/habitat/assets'), { recursive: true });
    log(`复制 habitat 分包主题资产 → dist/games/habitat/assets（${kb(dirSize(path.join(DIST, 'games/habitat/assets')))}）`);
  }

  // 1.9) S11：island 玩法分包（独立包，按需加载；不打进主包）
  log('打包 island 分包 src/games/island/index.ts → dist/games/island/game.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/games/island/index.ts')],
    outfile: path.join(DIST, 'games/island/game.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TAG__: JSON.stringify(BUILD_TAG),
    },
  });
  const islandAssetsSrc = path.join(APP_ROOT, 'src/games/island/assets');
  if (fs.existsSync(islandAssetsSrc)) {
    fs.cpSync(islandAssetsSrc, path.join(DIST, 'games/island/assets'), { recursive: true });
    log(`复制 island 分包主题资产 → dist/games/island/assets（${kb(dirSize(path.join(DIST, 'games/island/assets')))}）`);
  }

  // 2) 项目配置（devtools 以 dist/ 为项目根）
  const projectConfig = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'project.config.json'), 'utf8'));
  if (projectConfig.appid !== APPID) {
    throw new Error(`project.config.json 的 appid 必须是 ${APPID}，实际为 ${projectConfig.appid}`);
  }
  if (projectConfig.compileType !== 'game') {
    throw new Error('project.config.json 的 compileType 必须是 game');
  }
  const distProjectCfg = path.join(DIST, 'project.config.json');
  const projectCfgText = `${JSON.stringify(projectConfig, null, 2)}\n`;
  let prevProjectCfg = '';
  try {
    prevProjectCfg = fs.readFileSync(distProjectCfg, 'utf8');
  } catch {}
  if (prevProjectCfg !== projectCfgText) fs.writeFileSync(distProjectCfg, projectCfgText);
  log((prevProjectCfg === projectCfgText ? '保持' : '写入') + ' dist/project.config.json（appid ' + projectConfig.appid + ' / compileType game）');

  // 3) 小游戏清单
  const gameConfig = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'game.json'), 'utf8'));
  // S5：subpackages 由注册表生成（src/registry.ts 的 GAME_REGISTRY：仅 status='playable' 的玩法进入）
  // 与 src/registry.ts 的 subpackageConfigs() 保持一致；新增可玩玩法时两处同步（check.mjs 会校验 gems）
  gameConfig.subpackages = [
    { name: 'gems', root: 'games/gems/' },
    { name: 'gizmos', root: 'games/gizmos/' },
    { name: 'grid', root: 'games/grid/' },
    { name: 'habitat', root: 'games/habitat/' },
    { name: 'island', root: 'games/island/' },
  ];
  fs.writeFileSync(path.join(DIST, 'game.json'), `${JSON.stringify(gameConfig, null, 2)}\n`);
  log('写入 dist/game.json（subpackages：' + gameConfig.subpackages.map((x) => `${x.name}@${x.root}`).join(', ') + '）');

  // 4) 静态图片（S2 起：主题封面/玩法品牌封面 PNG 由 theme-pipeline 物化，boot_art.jpg 随 src/images 一起复制）
  const imagesSrc = path.join(APP_ROOT, 'src/images');
  if (fs.existsSync(imagesSrc)) {
    fs.cpSync(imagesSrc, path.join(DIST, 'images'), { recursive: true });
    log('复制 src/images → dist/images');
  }

  // 5) 加载页字体子集（S1 返工 v2：站酷快乐体 + Baloo 2 ExtraBold；运行时由 wx.loadFont 加载）
  const fontsSrc = path.join(APP_ROOT, 'src/fonts');
  if (fs.existsSync(fontsSrc)) {
    fs.cpSync(fontsSrc, path.join(DIST, 'fonts'), { recursive: true });
    log('复制 src/fonts → dist/fonts');
  }

  // 5.5) S7 云函数房间内核：src/online/room-core.ts（+ gems-core/engine-core）→ cloudfunctions/game/room-core.js（CJS，随云函数上传）
  log('打包云函数房间内核 src/online/room-core.ts → cloudfunctions/game/room-core.js …');
  await build({
    entryPoints: [path.join(APP_ROOT, 'src/online/room-core.ts')],
    outfile: path.join(APP_ROOT, 'cloudfunctions/game/room-core.js'),
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: ['node16'],
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
  });

  // 6) 云函数（S4/S7 起存在；devtools 通过 cloudfunctionRoot 识别）
  const cloudSrc = path.join(APP_ROOT, 'cloudfunctions');
  if (fs.existsSync(cloudSrc)) {
    fs.cpSync(cloudSrc, path.join(DIST, 'cloudfunctions'), { recursive: true });
    log('复制 cloudfunctions → dist/cloudfunctions');
  }

  log(`构建完成 → ${DIST}`);
  const totalBytes = dirSize(DIST);
  const subBytes = fs.existsSync(path.join(DIST, 'games')) ? dirSize(path.join(DIST, 'games')) : 0;
  log(`主包体积：${kb(totalBytes - subBytes)}（上限 4096 KB；分包 ${kb(subBytes)}；合计 ${kb(totalBytes)}；明细见 npm run check:minigame）`);
}

main().catch((err) => {
  console.error('[build] 构建失败：', err);
  process.exit(1);
});
