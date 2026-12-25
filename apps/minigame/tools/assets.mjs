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
import jpeg from 'jpeg-js';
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
 * 把 JPEG 位图按面积平均缩到最长边不超过 maxSide，再以 quality 重新编码写出（用于设计稿美术入包瘦身）。
 * 源图本来就不超过 maxSide 时只重编码。
 */
function shrinkJpeg(srcAbs, dstAbs, maxSide, quality) {
  const raw = jpeg.decode(fs.readFileSync(srcAbs), { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 128 });
  const sw = raw.width;
  const sh = raw.height;
  const data = raw.data;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));
  let out = data;
  if (scale < 1) {
    const buf = Buffer.alloc(dw * dh * 4);
    const fx = sw / dw;
    const fy = sh / dh;
    for (let y = 0; y < dh; y++) {
      const y0 = Math.floor(y * fy);
      const y1 = Math.min(sh, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
      for (let x = 0; x < dw; x++) {
        const x0 = Math.floor(x * fx);
        const x1 = Math.min(sw, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let n = 0;
        for (let yy = y0; yy < y1; yy++) {
          for (let xx = x0; xx < x1; xx++) {
            const i = (yy * sw + xx) * 4;
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            a += data[i + 3];
            n += 1;
          }
        }
        const o = (y * dw + x) * 4;
        buf[o] = Math.round(r / n);
        buf[o + 1] = Math.round(g / n);
        buf[o + 2] = Math.round(b / n);
        buf[o + 3] = Math.round(a / n);
      }
    }
    out = buf;
  }
  const jpg = jpeg.encode({ data: out, width: dw, height: dh }, quality || 84);
  fs.writeFileSync(dstAbs, jpg.data);
  return { kind: 'resized-jpeg', width: dw, height: dh, bytes: jpg.data.length };
}

/**
 * 把一个声明资产物化到目标路径。
 * @param {string} srcAbs 源文件绝对路径（themes/<themeId>/ 下）
 * @param {string} dstAbs 目标文件绝对路径（src/images/... 下）
 * @param {{width?: number, maxSide?: number, quality?: number}} [opts]
 *   width    ：SVG 栅格化宽度（默认 720）
 *   maxSide  ：位图（JPEG）最长边上限，超出时缩小并重编码（0 = 原样复制）
 *   quality  ：重编码 JPEG 质量（默认 84）
 * @returns {{kind: 'rasterized-svg'|'copied'|'resized-jpeg', width: number|null, height: number|null, bytes: number}}
 */
export function materializeAsset(srcAbs, dstAbs, { width = COVER_WIDTH, maxSide = 0, quality = 84 } = {}) {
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
  if (maxSide > 0 && (ext === '.jpg' || ext === '.jpeg')) {
    return shrinkJpeg(srcAbs, dstAbs, maxSide, quality);
  }
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    fs.copyFileSync(srcAbs, dstAbs);
    return { kind: 'copied', width: null, height: null, bytes: fs.statSync(dstAbs).size };
  }
  throw new Error(`[assets] 不支持的资产格式（${ext}）：${srcAbs}`);
}
