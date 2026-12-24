#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 头像资源物化（S4 起）
 *
 * 网页版预设头像在 apps/web/public/avatars/<id>.svg（96 viewBox 手绘动物头像）；
 * 小游戏 Canvas 不能直接画 SVG：构建期用 resvg 栅格化为 PNG 放进 src/images/avatars/，
 * 运行时按 images/avatars/<id>.png 预加载与圆裁绘制。
 *
 * 用法：由 tools/build.mjs 在「静态图片」步骤前调用；也可单独 `node tools/prepare_avatars.mjs`。
 */
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const SRC_DIR = path.join(REPO_ROOT, 'apps/web/public/avatars');
const OUT_DIR = path.join(APP_ROOT, 'src/images/avatars');

/** 与 packages/shared AVATAR_CHOICES、src/user/profile.ts 保持一致 */
export const AVATAR_IDS = [
  'fox', 'cat', 'panda', 'frog', 'tiger', 'rabbit',
  'koala', 'penguin', 'octopus', 'unicorn', 'whale', 'lion',
];

/** 头像栅格化宽度（大厅头像最大显示约 48px，取 3x） */
export const AVATAR_WIDTH = 144;

/**
 * 物化全部预设头像 → src/images/avatars/<id>.png
 * @returns {{id: string, bytes: number}[]}
 */
export function prepareAvatars() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const out = [];
  for (const id of AVATAR_IDS) {
    const src = path.join(SRC_DIR, `${id}.svg`);
    if (!fs.existsSync(src)) {
      throw new Error(`[avatars] 缺少源头像：${src}`);
    }
    const svg = fs.readFileSync(src, 'utf8');
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: AVATAR_WIDTH } });
    const png = resvg.render();
    const dst = path.join(OUT_DIR, `${id}.png`);
    fs.writeFileSync(dst, png.asPng());
    out.push({ id, bytes: fs.statSync(dst).size });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = prepareAvatars();
  const total = out.reduce((s, a) => s + a.bytes, 0);
  console.log(`[avatars] 物化 ${out.length} 张头像 → src/images/avatars（共 ${(total / 1024).toFixed(1)} KB）`);
}
