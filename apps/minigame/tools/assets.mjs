#!/usr/bin/env node
/**
 * BoardGame Hub 小游戏版 · 资产物化工具（S1 起，S2 接入主题管线）
 *
 * Canvas 不能直接画 SVG：对声明为 .svg 的资产用 resvg 栅格化为 PNG；
 * 对已声明的位图（png/jpg/jpeg/webp）直接复制。目标路径由 theme-pipeline.mjs 决定。
 *
 * 当前主包只物化「主题封面」两类（S2）：
 *   1) themes/<themeId>/manifest.json 的 preview.cover（主题封面，大厅/演示页/主题浮标用）
 *   2) pack.brand.preview.cover（个别主题为某个玩法单独声明的封面，如经典主题的林语秘境/新大陆总督）
 * 各游戏的盘面/卡牌等官方资产（pack.assets 声明的路径）由 S5 起在对应游戏分包内物化。
 */
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(HERE, '..');
export const REPO_ROOT = path.resolve(APP_ROOT, '../..');
export const SRC_IMAGES = path.join(APP_ROOT, 'src/images');

/** 主题封面的栅格化宽度（显示约 360px 宽，取 2x） */
export const COVER_WIDTH = 720;

/**
 * 把一个声明资产物化到目标路径。
 * @param {string} srcAbs 源文件绝对路径（themes/<themeId>/ 下）
 * @param {string} dstAbs 目标文件绝对路径（src/images/... 下）
 * @returns {{kind: 'rasterized-svg'|'copied', width: number|null, height: number|null, bytes: number}}
 */
export function materializeAsset(srcAbs, dstAbs, { width = COVER_WIDTH } = {}) {
  if (!fs.existsSync(srcAbs)) {
    throw new Error(`[assets] 声明的资产不存在：${srcAbs}`);
  }
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
  const ext = path.extname(srcAbs).toLowerCase();
  if (ext === '.svg') {
    const svg = fs.readFileSync(srcAbs, 'utf8');
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: width } });
    const png = resvg.render();
    fs.writeFileSync(dstAbs, png.asPng());
    return { kind: 'rasterized-svg', width: png.width, height: png.height, bytes: fs.statSync(dstAbs).size };
  }
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    fs.copyFileSync(srcAbs, dstAbs);
    return { kind: 'copied', width: null, height: null, bytes: fs.statSync(dstAbs).size };
  }
  throw new Error(`[assets] 不支持的资产格式（${ext}）：${srcAbs}`);
}
