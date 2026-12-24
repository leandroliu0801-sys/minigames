#!/usr/bin/env node
/**
 * check_new_game.mjs — 核对某个 gameId 在 BoardGame Hub 仓库里的接入点是否齐全。
 *
 * 用法：
 *   node check_new_game.mjs --repo <仓库根目录> --id <gameId> [--kebab <包目录名>]
 *
 * 只读检查，不修改任何文件。全项 PASS 退出码 0，否则 1。
 */
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.repo || !args.id) {
  console.log('用法: node check_new_game.mjs --repo <仓库根目录> --id <gameId> [--kebab <包目录名>]');
  process.exit(args.help ? 0 : 1);
}

const repo = path.resolve(String(args.repo));
const id = String(args.id);
const kebab = String(args.kebab ?? id.replace(/_/g, '-'));
const pkgName = `@boardgame/${kebab}`;

let failed = 0;
let passed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail !== undefined ? ' -> ' + detail : ''}`);
  }
}

function read(rel) {
  const file = path.join(repo, rel);
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function readJson(rel) {
  const txt = read(rel);
  if (txt === null) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

function exists(rel) {
  return fs.existsSync(path.join(repo, rel));
}

function listDirs(rel) {
  try {
    return fs
      .readdirSync(path.join(repo, rel), { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  } catch {
    return [];
  }
}

console.log(`\n[check_new_game] gameId=${id} kebab=${kebab} repo=${repo}\n`);

// 1. 规则包
const pkgDir = `packages/games/${kebab}`;
const pkg = readJson(`${pkgDir}/package.json`);
check('规则包 package.json 存在', pkg !== null, `${pkgDir}/package.json`);
if (pkg) {
  check(`package.json name 为 ${pkgName}`, pkg.name === pkgName, pkg.name);
  check('package.json main 指向 ./src/index.ts', pkg.main === './src/index.ts', pkg.main);
  check('package.json 依赖 @boardgame/shared', Boolean(pkg.dependencies?.['@boardgame/shared']));
  check('package.json 依赖 @boardgame/engine-core', Boolean(pkg.dependencies?.['@boardgame/engine-core']));
}
for (const f of ['types.ts', 'data.ts', 'engine.ts', 'index.ts']) {
  check(`规则包 src/${f} 存在`, exists(`${pkgDir}/src/${f}`), `${pkgDir}/src/${f}`);
}
let testFiles = [];
try {
  testFiles = fs.readdirSync(path.join(repo, pkgDir, 'test')).filter((f) => f.endsWith('.test.ts'));
} catch {
  testFiles = [];
}
check('规则包单测存在（test/*.test.ts）', testFiles.length > 0, `${pkgDir}/test`);

// 2. 根配置
const tsconfigRaw = read('tsconfig.json') ?? '';
check(`tsconfig.json paths 含 ${pkgName}`, tsconfigRaw.includes(`"${pkgName}"`));
check('tsconfig.json include 含规则包 src', tsconfigRaw.includes(`packages/games/${kebab}/src`));
const vitestRaw = read('vitest.config.ts') ?? '';
check(`vitest.config.ts alias 含 ${pkgName}`, vitestRaw.includes(pkgName));

// 3. 服务端
const serverPkg = readJson('apps/server/package.json');
check(`apps/server/package.json 依赖 ${pkgName}`, Boolean(serverPkg?.dependencies?.[pkgName]));
const roomsRaw = read('apps/server/src/rooms.ts') ?? '';
const pluginsBlock = roomsRaw.match(/GAME_PLUGINS\s*=\s*\{[\s\S]*?\}/)?.[0] ?? '';
check(`apps/server/src/rooms.ts GAME_PLUGINS 注册 ${id}`, new RegExp(`\\b${id}\\s*:`).test(pluginsBlock));
check(`apps/server/src/rooms.ts import ${pkgName}`, roomsRaw.includes(pkgName));

// 4. 前端
const registryRaw = read('apps/web/src/games/registry.ts') ?? '';
const screensBlock = registryRaw.match(/GAME_SCREENS[^=]*=\s*\{[\s\S]*?\}/)?.[0] ?? '';
check(`apps/web/src/games/registry.ts GAME_SCREENS 注册 ${id}`, new RegExp(`\\b${id}\\s*:`).test(screensBlock));
let uiFiles = [];
function walk(dir) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  }
  return out;
}
uiFiles = walk(path.join(repo, 'apps/web/src/games', kebab));
check(
  `玩法界面 apps/web/src/games/${kebab}/ 存在 .tsx 组件`,
  uiFiles.some((f) => f.endsWith('.tsx')),
  `apps/web/src/games/${kebab}`
);
check(
  '玩法界面含独立 CSS 文件',
  uiFiles.some((f) => f.endsWith('.css')),
  `apps/web/src/games/${kebab}`
);

// 5. 主题包（ThemePack v3：主题级 manifest + packs/<id>.json）
const themeDirs = listDirs('themes').filter((d) => exists(`themes/${d}/manifest.json`));
const packThemes = [];
const defaultPackThemes = [];
for (const d of themeDirs) {
  const tm = readJson(`themes/${d}/manifest.json`);
  if (!tm) continue;
  const tmOk =
    tm.schemaVersion === 3 &&
    tm.themeId === d &&
    ['version', 'name', 'tagline', 'styleTag', 'rarity', 'price', 'preview', 'tokens'].every((k) => tm[k] !== undefined && tm[k] !== null);
  check(`主题 ${d} 主题级 manifest 合法（schemaVersion 3 / themeId 与目录名一致 / 字段齐全）`, tmOk, {
    schemaVersion: tm.schemaVersion,
    themeId: tm.themeId,
  });
  const prev = tm.preview ?? {};
  check(`主题 ${d} preview.cover 存在`, Boolean(prev.cover) && exists(`themes/${d}/${prev.cover}`), prev.cover);
  const packPath = `themes/${d}/packs/${id}.json`;
  if (!exists(packPath)) continue;
  const p = readJson(packPath);
  if (!p) continue;
  if (p.gameId !== id) {
    check(`主题 ${d} packs/${id}.json gameId === ${id}`, false, p.gameId);
    continue;
  }
  const missing = ['vocabulary', 'logTemplates', 'assets'].filter((k) => p[k] === undefined || p[k] === null);
  check(`主题 ${d} pack 必需字段齐全（vocabulary / logTemplates / assets）`, missing.length === 0, missing.join(','));
  const rels = [];
  const collect = (v) => {
    if (typeof v === 'string') rels.push(v);
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect(p.assets ?? {});
  const fileRels = rels.filter((r) => /\.[a-z0-9]+$/i.test(r));
  const badPrefix = fileRels.filter((r) => !r.startsWith(`assets/${id}/`));
  const missingFiles = fileRels.filter((r) => !exists(`themes/${d}/${r}`));
  check(`主题 ${d} pack 资产路径均以 assets/${id}/ 开头`, badPrefix.length === 0, badPrefix.slice(0, 3).join(','));
  check(`主题 ${d} pack 资产文件全部存在`, missingFiles.length === 0, missingFiles.slice(0, 3).join(','));
  check(`主题 ${d} 目录内无代码文件`, !walk(path.join(repo, 'themes', d)).some((f) => /\.(ts|tsx|js|mjs|cjs)$/.test(f)));
  packThemes.push(d);
  if (p.isDefault) defaultPackThemes.push(d);
}
check(`至少一个主题提供 packs/${id}.json`, packThemes.length >= 1, `发现 ${packThemes.length}: ${packThemes.join(', ') || '无'}`);
check(`该玩法默认主题 pack 至多一个（isDefault: true）`, defaultPackThemes.length <= 1, defaultPackThemes.join(', '));

// 6. 工具脚本
const themeCheckRaw = read('tools/theme-check.ts') ?? '';
check(`tools/theme-check.ts 含 ${id} 分组`, themeCheckRaw.includes(`'${id}'`) || themeCheckRaw.includes(`"${id}"`));
const vocabRaw = read('tools/vocab-check.ts') ?? '';
check('tools/vocab-check.ts 存在（新玩法中文词需手工加入 GAMEPLAY_WORDS）', vocabRaw.includes('GAMEPLAY_WORDS'));

// 7. 端到端脚本
const firstWord = kebab.split('-')[0];
let e2eFiles = [];
try {
  e2eFiles = fs.readdirSync(path.join(repo, 'tools')).filter((f) => f.startsWith('e2e-') && f.endsWith('.ts'));
} catch {
  e2eFiles = [];
}
const e2eMatch = e2eFiles.filter((f) => f === `e2e-${kebab}.ts` || f === `e2e-${firstWord}.ts` || f === `e2e-${id}.ts`);
check(`tools/e2e-*.ts 端到端脚本存在（e2e-${kebab}.ts 或 e2e-${firstWord}.ts）`, e2eMatch.length > 0, e2eFiles.join(', '));
const rootPkg = readJson('package.json');
const scriptValues = Object.values(rootPkg?.scripts ?? {});
check('根 package.json scripts 引用该 e2e 脚本', e2eMatch.some((f) => scriptValues.some((v) => String(v).includes(f))));

// 8. 文档（设计稿目录用 kebab 命名，如 docs/games/grid-core；也兼容下划线 id）
const docDir = [`docs/games/${kebab}`, `docs/games/${id}`].find((d) => exists(d)) ?? `docs/games/${kebab}`;
for (const f of ['rules-and-state-spec.md', 'data-appendix.md', 'ui-wireframes.md']) {
  check(`设计稿 ${docDir}/${f} 存在`, exists(`${docDir}/${f}`), `${docDir}/${f}`);
}
const readmeRaw = read('docs/README.md') ?? '';
check(`docs/README.md 提及 ${id}`, readmeRaw.includes(id));

console.log(`\n[check_new_game] PASS ${passed} / FAIL ${failed}`);
process.exit(failed === 0 ? 0 : 1);
