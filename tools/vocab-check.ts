/**
 * 架构边界扫描（vocab:check）：
 *  1. 规则包 packages/games/*\/src：去掉注释后不得出现任何中文（玩家文案）与主题/前端/服务端依赖
 *  2. 服务端 apps/server/src：不得出现玩法词汇
 *  3. 游戏界面 apps/web/src/games：不得出现玩法词汇与 #hex 字面色值
 *  4. 平台外壳 apps/web/src/platform 与 theme：不得出现具体玩法词汇
 *  5. themes/ 不得包含代码文件
 * 用法：npm run vocab:check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMEPLAY_WORDS = [
  // gems_core
  '宝石', '发展卡', '贵族', '璀璨', 'Splendor', 'splendor',
  '甜品', '蛋糕', '美食家', '美味星', '奶油', '蓝莓', '抹茶', '草莓', '可可', '金蜂蜜', '喵喵', '猫猫', '烘焙',
  // grid_core
  '电力', '电厂', '燃料', '煤炭', '石油', '垃圾', '铀', '发电', '竞拍', '拍卖', '电网', '管道', '铺设', '房屋', '城市', '区域',
  '烤炉', '糖料', '糖果', '焦糖', '汽水', '薄荷',
  // habitat_core（两主题共用玩法词 + 各自皮肤词）
  '地形', '栖息', '蜂窝', '格位', '布袋', '动物卡', '物种卡', '标本针', '猫咪标记', '采集区', '采集袋',
  '记录栏', '待客栏', '点心篮', '观察版图', '喵喵林间', '林语秘境', '见闻', '绒球',
  '奶油山丘', '蓝莓溪流', '饼干树干', '抹茶树冠', '蛋糕田野', '草莓小屋', '岩峰', '草甸', '屋舍',
  // island_core（两主题共用玩法词 + 各自皮肤词）
  '岛屿', '拓荒', '种植', '庄园', '总督', '货船', '商栈', '叫卖', '淘金', '舵手', '定居', '税收', '市集',
  '仓管', '帮工', '咖啡', '甘蔗', '玉米', '靛蓝', '烟草', '避风港', '公会', '大教堂', '海港', '船厂',
  '针织', '喵喵庄园', '新大陆总督',
];
const UI_FORBIDDEN = [...GAMEPLAY_WORDS, '猫', '喵', '甜点', '饼干', '曲奇', '预留篮', '盲盒', '常备食材', '甜品柜'];
const HEX_COLOR = /#[0-9a-fA-F]{3,8}\b/g;
const errors: string[] = [];

function walk(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'dist') continue;
      out.push(...walk(p, exts));
    } else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

/** 去掉 // 与 /* *\/ 注释，保留字符串（简单实现，足够覆盖本仓库代码风格） */
function stripComments(src: string): string {
  let out = '';
  let i = 0;
  let mode: 'code' | 'line' | 'block' | 'sq' | 'dq' | 'tpl' = 'code';
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (mode === 'code') {
      if (c === '/' && n === '/') { mode = 'line'; i += 2; continue; }
      if (c === '/' && n === '*') { mode = 'block'; i += 2; continue; }
      if (c === "'") mode = 'sq';
      else if (c === '"') mode = 'dq';
      else if (c === '`') mode = 'tpl';
      out += c; i++; continue;
    }
    if (mode === 'line') { if (c === '\n') { mode = 'code'; out += '\n'; } i++; continue; }
    if (mode === 'block') { if (c === '*' && n === '/') { mode = 'code'; i += 2; } else { if (c === '\n') out += '\n'; i++; } continue; }
    if (mode === 'sq') { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === "'") mode = 'code'; i++; continue; }
    if (mode === 'dq') { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '"') mode = 'code'; i++; continue; }
    if (mode === 'tpl') { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '`') mode = 'code'; i++; continue; }
  }
  return out;
}

function report(rel: string, line: number, msg: string) {
  errors.push(`${rel}:${line} ${msg}`);
}

// 1. 规则包：无中文（注释外）、无禁止依赖
for (const f of walk(path.join(ROOT, 'packages/games'), ['.ts']).filter((p) => p.includes(path.sep + 'src' + path.sep))) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  code.split('\n').forEach((line, idx) => {
    const m = line.match(/[\u4e00-\u9fff]+/);
    if (m) report(rel, idx + 1, `规则包出现中文（疑似玩家文案）: ${m[0]}`);
    if (/from\s+['"](@boardgame\/(server|web)|\.\.\/.*apps\/|.*themes\/)/.test(line)) report(rel, idx + 1, '规则包禁止依赖服务端/前端/主题');
    if (/\b(Date\.now|Math\.random|setTimeout|setInterval|fetch|XMLHttpRequest|document\.|window\.)/.test(line)) report(rel, idx + 1, '规则包禁止访问时间/随机/定时器/DOM/网络');
  });
}

// 2. 服务端：不得出现玩法词汇
for (const f of walk(path.join(ROOT, 'apps/server/src'), ['.ts'])) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  code.split('\n').forEach((line, idx) => {
    for (const w of GAMEPLAY_WORDS) if (line.includes(w)) report(rel, idx + 1, `服务端出现玩法词汇「${w}」`);
  });
}

// 3. 游戏界面：不得出现玩法词汇与 #hex 色值
for (const f of walk(path.join(ROOT, 'apps/web/src/games'), ['.ts', '.tsx', '.css'])) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const isCss = f.endsWith('.css');
  const code = isCss ? stripCssComments(fs.readFileSync(f, 'utf8')) : stripComments(fs.readFileSync(f, 'utf8'));
  code.split('\n').forEach((line, idx) => {
    for (const w of UI_FORBIDDEN) if (line.includes(w)) report(rel, idx + 1, `游戏界面出现玩法词汇「${w}」`);
    if (isCss) {
      const hex = line.match(HEX_COLOR);
      if (hex) report(rel, idx + 1, `游戏界面样式出现字面色值: ${hex.join(', ')}（请使用 var(--g-*)）`);
    }
  });
}

// 4. 平台外壳与主题运行时：不得出现具体玩法词汇（更严格的核心词表）
const PLATFORM_FORBIDDEN = [
  ...GAMEPLAY_WORDS,
  '甜点', '饼干', '曲奇', '预留篮', '盲盒', '常备食材', '甜品柜',
  '糖浆', '糖纸', '跳跳糖', '甜品镇',
];
for (const dir of ['apps/web/src/platform', 'apps/web/src/theme']) {
  for (const f of walk(path.join(ROOT, dir), ['.ts', '.tsx', '.css'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const isCss = f.endsWith('.css');
    const code = isCss ? stripCssComments(fs.readFileSync(f, 'utf8')) : stripComments(fs.readFileSync(f, 'utf8'));
    code.split('\n').forEach((line, idx) => {
      for (const w of PLATFORM_FORBIDDEN) if (line.includes(w)) report(rel, idx + 1, `平台外壳/主题运行时出现玩法词汇「${w}」`);
    });
  }
}

// 5. 主题目录无代码
for (const f of walk(path.join(ROOT, 'themes'), ['.ts', '.tsx', '.js', '.mjs', '.cjs'])) {
  report(path.relative(ROOT, f).replace(/\\/g, '/'), 1, '主题目录内不允许出现代码文件');
}

function stripCssComments(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '');
}

if (errors.length) {
  for (const e of errors) console.error('ERROR ' + e);
  console.error(`\n[vocab:check] 失败：${errors.length} 处边界违规`);
  process.exit(1);
}
console.log('[vocab:check] 通过：规则包 / 服务端 / 游戏界面 / 平台外壳 / 主题目录 均符合架构边界');
