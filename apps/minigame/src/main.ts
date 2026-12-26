/**
 * BoardGame Hub 小游戏版 · 主包入口（S5：分包机制 + 注册表 + gems 只读棋盘）
 *
 * 当前状态：
 *   1) 启动先显示**前置加载页**（设计稿 boot-loading v2 落地：水彩插画底图 boot_art.jpg +
 *      圆体品牌胶囊 + 站酷快乐体标题「动物桌游」+ 糖霜撒粒进度条 + 阶段文案/百分比气泡），
 *      「初始化」阶段静默调用云函数 game.getOrCreateProfile（openid 建档，失败/超时自动本机模式），
 *      等主题、封面图与用户头像全部就绪、主页首帧能完整画出来之后再切到大厅；
 *   2) 大厅主屏完全由**主题运行时**（src/theme）驱动：tokens（背景渐变/主色/文字色/圆角/阴影/描边/字体）、
 *      封面、玩法标题与文案全部来自 themes/<id>/manifest.json + packs（构建期由 tools/theme-pipeline.mjs
 *      校验、物化资产并生成 src/generated/theme-meta.ts）；
 *   3) 大厅交互（S4）：TopBar 真实头像/昵称（可点进「我的」资料面板改昵称、换预设头像并持久化）、
 *      房号输入条（唤起键盘、只收 6 位数字、校验提示、加入占位提示）、5 个玩法胶囊点选 + 横滑切换主卡片、
 *      主卡片「开一局 / 玩法速览」占位提示、左下角主题浮标 / 顶栏「主题」胶囊打开主题面板
 *      （两主题卡立即整套换肤）、右下角「我的」浮标打开资料面板；
 *   4) **主题演示页**：主题面板底部「主题演示」进入，展示当前主题的一组样例，点「切换主题」一键切换；
 *   5) **组件画廊（S3）**：主题演示页顶部「组件库」进入，由 src/platform 的 Canvas 组件库 +
 *      ScreenRouter 页面栈渲染（Button / Chip / Card / Tag / Avatar / ProgressBar / TextInput /
 *      BottomSheet / Dialog / Toast / ScrollView + TopBar），整套组件由主题驱动、切主题同步换肤；
 *   6) **分包机制 + 对局屏（S5）**：大厅主卡片「开一局」→ 查 src/registry.ts（gems_core 可用，其余 soon）→
 *      wx.loadSubpackage 加载 gems 分包（居中进度遮罩：进度条 / 百分比 / 阶段文案；失败可重试 / 返回大厅）→
 *      分包入口把渲染器注册到 GameGlobal.__BGH_GAME_MODULES__ → 进入对局屏：
 *      GameShell（顶栏轮次/行动者/状态胶囊、终局横幅、对手条、播报条）+ 分包渲染器（顾客横条、3 层甜品柜、资源区、我的资产区）；
 *      对局屏为 S5 只读演示：底部演示条切换「初始 / 中盘 / 终局」三张真实内核盘面，「换主题」即时整套换皮；
 *      左上角返回圆钮回大厅。主包不含任何玩法内核代码（gems-core 全部打进分包）。
 */

import {
  asset,
  currentTheme,
  getCurrentThemeId,
  getThemeRuntime,
  listThemes,
  loadStoredThemeId,
  nextThemeId,
  setCurrentGame,
  setTheme,
  t,
  type BorderSpec,
  type LobbyGame,
  type ShadowLayer,
  type ThemeRuntime,
} from './theme/index.ts';
import { ScreenRouter, type Screen } from './platform/router.ts';
import type { UiEnv } from './platform/core.ts';
import { getUiPalette, rrPathOn } from './platform/style.ts';
import { createGalleryScreen, type GalleryHost } from './platform/gallery.ts';
import {
  createLobbySheets,
  type LobbySheets,
  type LobbySheetsHost,
} from './platform/sheets.ts';
import {
  AVATAR_IDS,
  avatarSrc,
  getProfile,
  getProfileState,
  callGameCloud,
  getLastCloudDiag,
  initProfile,
  updateProfile,
} from './user/profile.ts';
import {
  applyCheckin,
  buyItem as walletBuyItem,
  canCheckin,
  currencyName,
  decidePlayAward,
  getShopItem,
  LIMITED_AVATAR_IDS,
  toggleEquip,
  todayKey,
} from './user/wallet.ts';
import { drawAvatarFrame, drawCurrencyIcon, drawTablecloth } from './platform/decor.ts';
import { getGameEntry, isGamePlayable } from './registry.ts';
import {
  computeGameShellLayout,
  drawGameDemoBar,
  drawGameShell,
  makeGameSlotApi,
  type GameLaunchContext,
  type GameMountHost,
  type GameRendererInstance,
  type GameShellEnv,
} from './platform/game-shell.ts';
import { drawGameLoader, loadGameSubpackage, type GameLoaderInfo } from './platform/game-loader.ts';

/** 小游戏基础库没有 structuredClone；规则内核的深拷贝依赖它（沿用旧工程做法） */
const globalScope: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
if (typeof globalScope.structuredClone !== 'function') {
  globalScope.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

/* ========================================================================== *
 * 一、颜色 / 文本工具（对齐 CSS color-mix(in srgb, A p%, B) 的语义）
 * ========================================================================== */

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

/** color-mix(in srgb, color pct%, base)：color 占 pct%（0~100） */
function mix(color: string, pct: number, base: string): string {
  const a = hexToRgb(color);
  const b = hexToRgb(base);
  const t = pct / 100;
  return `rgb(${Math.round(a.r * t + b.r * (1 - t))},${Math.round(a.g * t + b.g * (1 - t))},${Math.round(a.b * t + b.b * (1 - t))})`;
}

/** color-mix(in srgb, color pct%, transparent) → rgba */
function alpha(color: string, a: number): string {
  const c = hexToRgb(color);
  return `rgba(${c.r},${c.g},${c.b},${a})`;
}

/** 单行截断：超宽时末尾加省略号 */
function ellipsis(text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > maxWidth) chars.pop();
  return `${chars.join('')}…`;
}

/* ========================================================================== *
 * 二、主题运行时绑定（S2：tokens / 文案 / 资产全部来自 src/theme，不再硬编码）
 * ========================================================================== */

/** 当前生效主题运行时（切主题时由 syncThemeBinding() 重新绑定） */
let theme: ThemeRuntime = getThemeRuntime();

/** 当前选中的玩法（第一个玩法；其标题/文案/封面随主题 pack 变） */
let selectedGame: LobbyGame = theme.games[0];
setCurrentGame(selectedGame.gameId);

/** 把绘制层读的 theme / selectedGame 与运行时当前主题同步（切主题或选玩法后调用） */
function syncThemeBinding(gameId?: string): void {
  theme = currentTheme();
  const want = gameId || (selectedGame && selectedGame.gameId);
  selectedGame = theme.games.find((g) => g.gameId === want) || theme.games[0];
  setCurrentGame(selectedGame.gameId);
}

/* ========================================================================== *
 * 三、用户资料（S4：openid 静默识别 + 本机持久化；见 src/user/profile.ts）
 * ========================================================================== */

/** 当前用户资料（绘制层每次读取最新值：改昵称 / 换头像后立即生效） */
function currentProfile() {
  return getProfile();
}

/** 头像圆裁绘制：有预设动物头像图 → 圆裁画图并返回 true；首字头像返回 false（由调用方画渐变圆 + 首字） */
function drawAvatarImageCircle(ax: number, cy: number, r: number): boolean {
  const src = avatarSrc(getProfile().avatar);
  const img = src ? images[src] : null;
  if (!img) return false;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(ax - r, cy - r, r * 2, r * 2);
  drawCover(img, ax - r, cy - r, r * 2, r * 2);
  ctx.restore();
  return true;
}

/* ========================================================================== *
 * 四、画布与视口
 * ========================================================================== */

type Viewport = {
  width: number;
  height: number;
  dpr: number;
  safeTop: number;
  safeBottom: number;
};

let canvas: any = null;
let ctx: any = null;
let view: Viewport = readViewport();

function readViewport(): Viewport {
  const info: any = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
  const width: number = info.windowWidth || 375;
  const height: number = info.windowHeight || 812;
  const dpr: number = info.pixelRatio || 2;
  const safe: any = info.safeArea || null;
  const screenH: number = info.screenHeight || height;
  const safeTop: number = safe && typeof safe.top === 'number' ? safe.top : 20;
  const safeBottom: number = safe && typeof safe.bottom === 'number' ? Math.max(0, screenH - safe.bottom) : 16;
  return { width, height, dpr, safeTop, safeBottom };
}

/** 已加载完成的图片资源（key = 相对路径；由 preloadBootImages()/preloadImages() 填充） */
const images: Record<string, any> = {};

/* ---------- 点击热区（S2 仅支撑「主题浮标 → 演示页 → 切换主题 / 返回大厅」；S3 起由组件库统一承接） ---------- */

type HitRegion = { x: number; y: number; w: number; h: number; action: () => void };
let hits: HitRegion[] = [];

function clearHits(): void {
  hits = [];
}

/** 在逻辑像素坐标系里登记一个点击热区（每次 render 时重建） */
function addHit(x: number, y: number, w: number, h: number, action: () => void): void {
  hits.push({ x, y, w, h, action });
}

/** 触摸开始：命中后执行 action（后登记的热区优先） */
function handleTap(px: number, py: number): void {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
      h.action();
      return;
    }
  }
}

/* ---------- S4：大厅交互状态（房号输入 / 玩法横滑 / 弹层与 Toast） ---------- */

/** 房号输入框内容（只保留数字，最多 6 位） */
let roomInput = '';
/** 房号输入框是否聚焦（键盘唤起中） */
let roomInputFocused = false;
/** 当前键盘归属：房号输入 / 资料面板昵称输入 / 对局内聊天输入（S6 返工） */
let kbOwner: 'room' | 'profile' | 'game' | null = null;
/** 大厅按下/移动/抬起的一次触摸（用于区分「点按」与「玩法胶囊横滑」） */
let lobbyTouch: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  moved: boolean;
  picker: boolean;
  fired: boolean;
} | null = null;
/** 大厅弹层（主题面板 / 我的资料面板 / Toast），bootstrap 时创建 */
let sheets: LobbySheets | null = null;
/** 弹层动画循环定时器（弹层或 Toast 可见时运行） */
let overlayTimer: any = 0;
let overlayLastTick = 0;
/** 玩法胶囊区（设计坐标） */
const PICKER_RECT = { x: 10, y: 210, w: 370, h: 118 };

function rawToDesignX(px: number, L: LobbyFrame): number {
  return (px - L.ox) / L.s;
}
function rawToDesignY(py: number, L: LobbyFrame): number {
  return (py - L.oy) / L.s;
}

/* ========================================================================== *
 * 五、绘制基础件
 * ========================================================================== */

function rrPath(x: number, y: number, w: number, h: number, rt: number, rb?: number): void {
  const rTop = Math.max(0, Math.min(rt, w / 2, h / 2));
  const rBot = Math.max(0, Math.min(rb === undefined ? rt : rb, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rTop, y);
  ctx.arcTo(x + w, y, x + w, y + rTop, rTop);
  ctx.lineTo(x + w, y + h - rBot);
  ctx.arcTo(x + w, y + h, x + w - rBot, y + h, rBot);
  ctx.lineTo(x + rBot, y + h);
  ctx.arcTo(x, y + h, x, y + h - rBot, rBot);
  ctx.lineTo(x, y + rTop);
  ctx.arcTo(x, y, x + rTop, y, rTop);
  ctx.closePath();
}

function fillRR(x: number, y: number, w: number, h: number, r: number, fill: string, rb?: number): void {
  rrPath(x, y, w, h, r, rb);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRR(x: number, y: number, w: number, h: number, r: number, stroke: string, lw: number, rb?: number): void {
  rrPath(x, y, w, h, r, rb);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/** 视觉权重：700 用 bold，其余用数字权重（Canvas 支持 400/600/800） */
function setFont(size: number, weight: number, family: string): void {
  ctx.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${family}`;
}

/** 带「硬投影」的卡片：CSS box-shadow: 0 Ypx 0 <hard> + 柔和阴影 */
function hardShadowRR(x: number, y: number, w: number, h: number, r: number, offsetY: number, color: string, rb?: number): void {
  fillRR(x, y + offsetY, w, h, r, color, rb);
}

/** object-fit: cover：按中心裁切把图片画进目标框 */
function drawCover(img: any, x: number, y: number, w: number, h: number): void {
  if (!img) return;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/* ---------- 图标（24 单位盒子的矢量小图标，和网页版 PIcon 的语义对应） ---------- */

function drawIcon(name: string, cx: number, cy: number, size: number, color: string, fill = false): void {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (name) {
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 10 : 4.6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = 12 + Math.cos(a) * r;
        const py = 12 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'sparkle': {
      ctx.beginPath();
      ctx.moveTo(12, 1.5);
      ctx.quadraticCurveTo(13.6, 10.4, 22.5, 12);
      ctx.quadraticCurveTo(13.6, 13.6, 12, 22.5);
      ctx.quadraticCurveTo(10.4, 13.6, 1.5, 12);
      ctx.quadraticCurveTo(10.4, 10.4, 12, 1.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'edit': {
      ctx.beginPath();
      ctx.moveTo(4, 20);
      ctx.lineTo(4.6, 15.8);
      ctx.lineTo(15.2, 5.2);
      ctx.lineTo(18.8, 8.8);
      ctx.lineTo(8.2, 19.4);
      ctx.closePath();
      if (fill) ctx.fill();
      ctx.stroke();
      break;
    }
    case 'hanger': {
      ctx.beginPath();
      ctx.arc(12, 6.6, 2.6, Math.PI * 0.15, Math.PI * 1.55, false);
      ctx.lineTo(12, 10.6);
      ctx.moveTo(12, 10.6);
      ctx.lineTo(21.2, 17.4);
      ctx.quadraticCurveTo(22.4, 19.4, 20.2, 19.6);
      ctx.lineTo(3.8, 19.6);
      ctx.quadraticCurveTo(1.6, 19.4, 2.8, 17.4);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'key': {
      ctx.beginPath();
      ctx.arc(8, 12, 4.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12.4, 12);
      ctx.lineTo(21, 12);
      ctx.moveTo(17.4, 12);
      ctx.lineTo(17.4, 16.4);
      ctx.moveTo(20.4, 12);
      ctx.lineTo(20.4, 15.4);
      ctx.stroke();
      break;
    }
    case 'users': {
      ctx.beginPath();
      ctx.arc(9, 8, 3.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 19.4, 5.6, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17, 9.4, 2.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17.4, 19.6, 4.2, Math.PI * 1.25, Math.PI * 1.95);
      ctx.stroke();
      break;
    }
    case 'clock': {
      ctx.beginPath();
      ctx.arc(12, 12, 8.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, 6.8);
      ctx.lineTo(12, 12);
      ctx.lineTo(15.8, 13.8);
      ctx.stroke();
      break;
    }
    case 'gamepad': {
      rrPath(2.2, 7, 19.6, 11, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.4, 10.6);
      ctx.lineTo(7.4, 14.4);
      ctx.moveTo(5.5, 12.5);
      ctx.lineTo(9.3, 12.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(15.8, 11.4, 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(18.2, 14, 1.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heart': {
      // 爱心：左右两个半圆 + 下方收尖（视觉宽度 = size）
      ctx.beginPath();
      ctx.arc(6.96, 9.36, 6.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(17.04, 9.36, 6.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.72, 11.52);
      ctx.lineTo(23.28, 11.52);
      ctx.lineTo(12, 24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'paw': {
      // 猫爪印：1 掌垫 + 3 趾（奶油风主按钮徽章 / 主题装饰）
      ctx.beginPath();
      ctx.ellipse(12, 17.2, 7.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [px, py, pr] of [[5.6, 10.4, 3.5], [12, 7.0, 3.8], [18.4, 10.4, 3.5]]) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'calendar': {
      ctx.beginPath();
      ctx.moveTo(8, 5.2);
      ctx.lineTo(8, 3.4);
      ctx.moveTo(16, 5.2);
      ctx.lineTo(16, 3.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(5.4, 6.6);
      ctx.lineTo(18.6, 6.6);
      ctx.quadraticCurveTo(20, 6.6, 20, 8);
      ctx.lineTo(20, 18.6);
      ctx.quadraticCurveTo(20, 20, 18.6, 20);
      ctx.lineTo(5.4, 20);
      ctx.quadraticCurveTo(4, 20, 4, 18.6);
      ctx.lineTo(4, 8);
      ctx.quadraticCurveTo(4, 6.6, 5.4, 6.6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.4, 10.4);
      ctx.lineTo(19.6, 10.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 14.6, 1.3, 0, Math.PI * 2);
      ctx.arc(12.6, 14.6, 1.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shop': {
      ctx.beginPath();
      ctx.moveTo(5.4, 8.6);
      ctx.lineTo(18.6, 8.6);
      ctx.lineTo(17.7, 19.2);
      ctx.quadraticCurveTo(17.5, 20.6, 16.1, 20.6);
      ctx.lineTo(7.9, 20.6);
      ctx.quadraticCurveTo(6.5, 20.6, 6.3, 19.2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8.8, 8.6);
      ctx.lineTo(8.8, 7.4);
      ctx.arc(12, 7.4, 3.2, Math.PI, 0, false);
      ctx.lineTo(15.2, 8.6);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/* ========================================================================== *
 * 六、奶油可爱风调色板 + 大厅设计坐标（S2 返工：设计稿 lobby-v1 落地）
 *
 * 设计稿规格见 specs/minigame/prompts/pages/lobby.md：
 *   奶油纸纹渐变底 + 柔光色斑 + 散落糖粒/闪星；
 *   糖霜白描边贴纸 + 顶部玻璃高光 + 果冻下唇「三件套」；
 *   内凹房号输入条 / 蜂蜜亮面「加入」/ 立体玩法胶囊 / 白贴纸主卡片 + 奶油滴落层
 *   + 草莓糖霜贴纸 / 粉亮面「开一局」/ 奶油立体 FAB。
 * 颜色全部由当前主题 tokens 派生（mix 混白/混底 + HSL 微调）：喵喵主题即设计稿色值；
 * 经典主题套用同一套质感骨架时自动得到砖红/铜金/米黄的复古亮面观感。
 * 布局按设计稿 390×844 设计坐标绘制（ctx 缩放），375×812 / 430×932 等比贴合。
 * ========================================================================== */

function clampN(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** #RRGGBB → HSL（h 0~360、s/l 0~1） */
function rgbToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0.0001) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return { h, s, l };
}

/** HSL → #RRGGBB */
function hslToHex(h: number, s: number, l: number): string {
  const sn = clampN(s, 0, 1);
  const ln = clampN(l, 0, 1);
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const m = ln - c / 2;
  const to = (v: number) => Math.round(clampN(v + m, 0, 1) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** 在 HSL 空间微调主题色：dl 为亮度增量（-1~1）、ds 为饱和度倍率；结果仍为 #RRGGBB（可继续 mixHex/alpha/tone） */
function tone(hex: string, dl: number, ds = 1): string {
  const c = rgbToHsl(hex);
  return hslToHex(c.h, clampN(c.s * ds, 0, 1), clampN(c.l + dl, 0, 1));
}

/** 与 mix() 同语义（color 占 pct%），但输出 #RRGGBB：奶油风调色板需要可继续参与 alpha()/tone()/mixHex() 计算 */
function mixHex(color: string, pct: number, base: string): string {
  const a = hexToRgb(color);
  const b = hexToRgb(base);
  const t = pct / 100;
  const h = (v: number) => Math.round(clampN(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(a.r * t + b.r * (1 - t))}${h(a.g * t + b.g * (1 - t))}${h(a.b * t + b.b * (1 - t))}`;
}

type CreamPalette = {
  /** 主色系：亮面渐变 / 果冻下唇 / 深色文字 */
  primary: string;
  primaryTop: string;
  primaryLip: string;
  primaryDeep: string;
  primaryLight: string;
  primaryTintTop: string;
  primaryTintBot: string;
  softTop: string;
  softBot: string;
  softLip: string;
  tintTop: string;
  tintBot: string;
  iconKey: string;
  ink: string;
  inkSoft: string;
  tagBgTop: string;
  tagBgBot: string;
  tagInk: string;
  tagHeart: string;
  badgeTop: string;
  badgeBot: string;
  badgeLip: string;
  berryTop: string;
  berryBot: string;
  leafCol: string;
  leafDark: string;
  /** 蜂蜜系（accent） */
  accent: string;
  accentTop: string;
  accentBot: string;
  accentLip: string;
  accentInk: string;
  accentTextDeep: string;
  accentPillTop: string;
  accentPillBot: string;
  accentPillBorder: string;
  /** 奶油底 / 卡面 / 文字 */
  surface: string;
  creamBot: string;
  creamBorder: string;
  pillBottom: string;
  drip: string;
  inputTop: string;
  inputBot: string;
  metaBot: string;
  metaBorder: string;
  metaText: string;
  pinkBg: string;
  pinkFg: string;
  yellowBg: string;
  yellowFg: string;
  greenBg: string;
  greenFg: string;
  text: string;
  muted: string;
  soft: string;
  gold: string;
  /** 背景：渐变 stops + 柔光色斑 + 强度系数（经典主题减弱） */
  bg: { at: number; color: string }[];
  blobA: string;
  blobB: string;
  blobC: string;
  blobD: string;
  blobE: string;
  blobF: string;
  blobK: number;
};

function buildCreamPalette(t: ThemeRuntime): CreamPalette {
  const firstStop = t.bgStops.length ? t.bgStops[0].color : '#FFF7EC';
  const lastStop = t.bgStops.length ? t.bgStops[t.bgStops.length - 1].color : '#FFE9D6';
  const cute = t.styleTag === 'soft-cute';
  // 奶油纸面渐变（四段）：软萌主题用设计稿的奶油色阶，其余主题保留自身 tokens 渐变
  const bg = cute
    ? [
        { at: 0, color: mixHex(t.surface, 85, firstStop) },
        { at: 0.42, color: mixHex(t.surfaceAlt, 92, '#FFFFFF') },
        { at: 0.74, color: mixHex(t.surfaceAlt, 62, lastStop) },
        { at: 1, color: tone(lastStop, -0.04, 1.02) },
      ]
    : t.bgStops.map((st) => ({ at: st.at, color: st.color }));
  return {
    primary: t.primary,
    primaryTop: mixHex(t.primary, 65, '#FFFFFF'),
    primaryLip: tone(t.primary, -0.175, 0.62),
    primaryDeep: tone(t.primary, -0.085, 0.82),
    primaryLight: mixHex(t.primary, 55, '#FFFFFF'),
    primaryTintTop: mixHex(t.primary, 37, '#FFFFFF'),
    primaryTintBot: mixHex(t.primary, 82, '#FFFFFF'),
    softTop: mixHex(t.primary, 25, '#FFFFFF'),
    softBot: mixHex(t.primary, 49, '#FFFFFF'),
    softLip: tone(t.primary, 0.004, 0.73),
    tintTop: mixHex(t.primary, 13, '#FFFFFF'),
    tintBot: mixHex(t.primary, 42, '#FFFFFF'),
    iconKey: tone(t.primary, -0.1, 0.68),
    ink: tone(t.primary, -0.42, 0.3),
    inkSoft: tone(t.primary, -0.275, 0.29),
    tagBgTop: mixHex(t.primary, 13, '#FFFFFF'),
    tagBgBot: mixHex(t.primary, 27, '#FFFFFF'),
    tagInk: tone(t.primary, -0.243, 0.4),
    tagHeart: tone(t.primary, -0.012, 0.75),
    badgeTop: tone(t.primary, 0.026, 1),
    badgeBot: tone(t.primary, -0.05, 1),
    badgeLip: tone(t.primary, -0.184, 0.62),
    berryTop: tone(t.primary, 0.028, 1),
    berryBot: tone(t.primary, -0.105, 1),
    leafCol: tone(t.success, 0.08, 0.78),
    leafDark: tone(t.success, 0.02, 0.62),
    accent: t.accent,
    accentTop: tone(t.accent, 0.155, 1),
    accentBot: tone(t.accent, 0.07, 1),
    accentLip: tone(t.accent, -0.095, 0.73),
    accentInk: tone(t.accent, -0.345, 0.56),
    accentTextDeep: tone(t.accent, -0.3, 0.68),
    accentPillTop: mixHex(t.accent, 16, '#FFFFFF'),
    accentPillBot: mixHex(t.accent, 40, '#FFFFFF'),
    accentPillBorder: 'rgba(255,236,205,0.95)',
    surface: t.surface,
    creamBot: mixHex(t.surface, 35, t.surfaceAlt),
    creamBorder: mixHex(t.primary, 12, t.surfaceAlt),
    pillBottom: mixHex(t.surfaceAlt, 90, '#FFFFFF'),
    drip: mixHex(t.surfaceAlt, 42, '#FFFFFF'),
    inputTop: mixHex(t.surfaceAlt, 80, t.surface),
    inputBot: mixHex(t.surfaceAlt, 30, t.surface),
    metaBot: mixHex(t.surfaceAlt, 55, t.surface),
    metaBorder: mixHex(t.primary, 10, mixHex(t.surfaceAlt, 60, '#FFFFFF')),
    metaText: mixHex(t.text, 30, t.textMuted),
    pinkBg: mixHex(t.primary, 24, '#FFFFFF'),
    pinkFg: tone(t.primary, -0.1, 0.6),
    yellowBg: mixHex(t.accent, 22, '#FFFFFF'),
    yellowFg: tone(t.accent, -0.127, 0.66),
    greenBg: mixHex(t.success, 26, '#FFFFFF'),
    greenFg: tone(t.success, -0.12, 0.72),
    text: t.text,
    muted: t.textMuted,
    soft: mixHex(t.textMuted, 82, t.surface),
    gold: tone(t.accent, -0.027, 0.92),
    bg,
    blobA: mixHex(t.primary, 28, '#FFFFFF'),
    blobB: mixHex(t.accent, 30, '#FFFFFF'),
    blobC: mixHex(t.primary, 22, '#FFF0DC'),
    blobD: mixHex(t.accent, 26, '#FFFFFF'),
    blobE: mixHex(t.success, 30, '#FFFFFF'),
    blobF: mixHex(t.primary, 18, '#FFFFFF'),
    blobK: cute ? 1 : 0.45,
  };
}

let paletteCache: { id: string; p: CreamPalette } | null = null;

/** 当前主题的奶油风调色板（按 themeId 缓存） */
function lobbyPalette(): CreamPalette {
  if (!paletteCache || paletteCache.id !== theme.themeId) {
    paletteCache = { id: theme.themeId, p: buildCreamPalette(theme) };
  }
  return paletteCache.p;
}

/* ---------- 设计坐标变换（390×844 设计稿 → 实际画布） ---------- */

type LobbyFrame = { s: number; ox: number; oy: number };

function computeLobbyFrame(v: Viewport): LobbyFrame {
  const s = Math.min(v.width / 390, v.height / 844);
  const ox = (v.width - 390 * s) / 2;
  const extra = Math.max(0, v.height - 844 * s);
  const oy = Math.min(24, extra * 0.3);
  return { s, ox, oy };
}

/** 画布当前「设计像素 → 设备像素」换算系数（Canvas 阴影不受 CTM 影响，需手动相乘） */
let uiK = 1;

function setShadow(color: string, blur: number, dy: number, dx = 0): void {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * uiK;
  ctx.shadowOffsetY = dy * uiK;
  ctx.shadowOffsetX = dx * uiK;
}

/** 带小块投影的文字（设计稿里按钮字/昵称等用的 0.7~1px 脆影） */
function fillTextSoft(text: string, x: number, y: number, color: string, shadowColor: string, dy: number): void {
  ctx.save();
  setShadow(shadowColor, 0, dy);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** 画布上的文字阴影不需要额外模糊时用（保留当前字体/对齐） */
function fillTextShadowed(text: string, x: number, y: number, color: string, shadowColor: string, dy: number, blur = 0): void {
  ctx.save();
  setShadow(shadowColor, blur, dy);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** 玻璃高光（圆角矩形）：顶部一条白→透明柔光带 + 左上镜面点，全部裁剪在形状内 */
function drawGlossRect(x: number, y: number, w: number, h: number, r: number, alpha255: number, inset: number, ratio: number, spec: boolean, specAlpha = 130): void {
  ctx.save();
  rrPath(x, y, w, h, r);
  ctx.clip();
  const iy = inset * 0.75;
  const bh = h * ratio;
  if (bh > 2 * iy) {
    const g = ctx.createLinearGradient(0, y + iy, 0, y + iy + bh);
    const a = alpha255 / 255;
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.5, `rgba(255,255,255,${a * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y + iy, w, bh);
  }
  if (spec) {
    // 镜面点：两层椭圆叠加成柔边高光（≈ 设计稿模糊 1.6px 后的强度）
    const ex = x + w * 0.23;
    const ey = y + h * 0.2;
    ctx.fillStyle = `rgba(255,255,255,${(specAlpha / 255) * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(ex + 0.4, ey + 0.3, w * 0.105, h * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${(specAlpha / 255) * 0.56})`;
    ctx.beginPath();
    ctx.ellipse(ex, ey, w * 0.08, h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 玻璃高光（圆形头像 / 圆徽章） */
function drawGlossCircle(cx: number, cy: number, r: number, alpha255: number, inset: number, ratio: number, spec: boolean, specAlpha = 130): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const iy = inset * 0.75;
  const bh = r * 2 * ratio;
  const g = ctx.createLinearGradient(0, cy - r + iy, 0, cy - r + iy + bh);
  const a = alpha255 / 255;
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.5, `rgba(255,255,255,${a * 0.55})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, bh + iy);
  if (spec) {
    ctx.fillStyle = `rgba(255,255,255,${specAlpha / 255})`;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3, cy - r * 0.4, r * 0.2, r * 0.145, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

type GlossyOpts = {
  top: string;
  bottom: string;
  lip?: string;
  lipH?: number;
  border?: string;
  borderW?: number;
  shadow?: string;
  shadowBlur?: number;
  shadowDy?: number;
  glossAlpha?: number;
  glossInset?: number;
  glossRatio?: number;
  spec?: boolean;
};

/** 亮面立体胶囊/按钮：柔影 + 贴地硬影 + 果冻下唇 + 纵向渐变主体 + 玻璃高光 + 糖霜白描边 */
function glossyPill(x: number, y: number, w: number, h: number, r: number, o: GlossyOpts): void {
  const lipH = o.lipH || 0;
  const lip = o.lip || o.bottom;
  // 1) 柔影（含下唇的整体投影）
  ctx.save();
  setShadow(o.shadow || 'rgba(216,112,134,0.37)', o.shadowBlur ?? 14, o.shadowDy ?? 6);
  fillRR(x, y + lipH, w, h, r, lip);
  ctx.restore();
  // 2) 贴地硬影（压住轮廓，像糖牌贴在纸面上）
  ctx.save();
  setShadow('rgba(120,78,68,0.20)', 2.2, 0.8);
  fillRR(x, y + lipH + 1.2, w, h, r, lip);
  ctx.restore();
  // 3) 下唇（果冻底：自上而下压暗 15%）
  if (lipH > 0) {
    const lg = ctx.createLinearGradient(0, y + lipH, 0, y + h + lipH);
    lg.addColorStop(0, lip);
    lg.addColorStop(1, mixHex(lip, 85, '#000000'));
    fillRR(x, y + lipH, w, h, r, lg);
  }
  // 4) 主体纵向渐变
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.top);
  g.addColorStop(1, o.bottom);
  fillRR(x, y, w, h, r, g);
  // 5) 玻璃高光
  drawGlossRect(x, y, w, h, r, o.glossAlpha ?? 82, o.glossInset ?? 4, o.glossRatio ?? 0.42, o.spec !== false);
  // 6) 糖霜白描边（内缩半线宽，保住外沿圆角）
  const bw = o.borderW ?? 2;
  if (bw > 0) {
    strokeRR(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0.5, r - bw / 2), o.border || 'rgba(255,255,255,0.95)', bw);
  }
}

type CreamOpts = {
  top?: string;
  bottom?: string;
  border?: string;
  borderW?: number;
  outerWhite?: number;
  shadowBlur?: number;
  shadowDy?: number;
  glossAlpha?: number;
};

/** 奶油立体胶囊：白贴纸外圈 + 柔影/贴地影 + 白→奶油渐变 + 顶部柔光 + 发丝描边 */
function creamPill(x: number, y: number, w: number, h: number, r: number, o: CreamOpts): void {
  const ow = o.outerWhite || 0;
  const bottom = o.bottom || mixHex(theme.surfaceAlt, 90, '#FFFFFF');
  // 1) 外圈白边（糖霜贴纸环）
  if (ow > 0) {
    const og = ctx.createLinearGradient(0, y - ow, 0, y + h + ow);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(1, '#FFFBF5');
    fillRR(x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, og);
  }
  // 2) 柔影 + 贴地影
  ctx.save();
  setShadow('rgba(158,106,86,0.19)', o.shadowBlur ?? 10, o.shadowDy ?? 4);
  fillRR(x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, bottom);
  ctx.restore();
  ctx.save();
  setShadow('rgba(150,110,86,0.18)', 2, 1.2);
  fillRR(x - ow, y - ow, w + ow * 2, h + ow * 2, r + ow, bottom);
  ctx.restore();
  // 3) 奶油渐变主体
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.top || '#FFFFFF');
  g.addColorStop(1, bottom);
  fillRR(x, y, w, h, r, g);
  // 4) 顶部柔光
  drawGlossRect(x, y, w, h, r, o.glossAlpha ?? 95, 3.5, 0.4, false);
  // 5) 发丝描边
  const bw = o.borderW ?? 1.6;
  if (bw > 0) {
    strokeRR(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0.5, r - bw / 2), o.border || mixHex(theme.primary, 12, theme.surfaceAlt), bw);
  }
}

/** 渐变圆（头像 / 圆徽章底） */
function gradCircle(cx: number, cy: number, r: number, top: string, bottom: string): void {
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

/** 实心椭圆 / 多边形（草莓贴纸、滴落层用） */
function ellFill(cx: number, cy: number, rx: number, ry: number, fill: string): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function polyFill(pts: number[][], fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/* ---------- 通用主题背景（加载页 / 演示页用；大厅用上面的奶油风背景） ---------- */

function drawBackground(v: Viewport): void {
  const { width: w, height: h } = v;
  const g = ctx.createLinearGradient(0, 0, w * 0.42, h);
  for (const stop of theme.bgStops) g.addColorStop(stop.at, stop.color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // app-frame::before 的点阵纹理：primary 10% 透明度的 1.4px 圆点，20px 间距，整体再 ×0.5
  ctx.save();
  ctx.fillStyle = alpha(theme.primary, 0.05);
  for (let y = 10; y < h; y += 20) {
    for (let x = 10; x < w; x += 20) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ========================================================================== *
 * 七、奶油可爱风大厅各区块（设计稿 390×844 设计坐标）
 * ========================================================================== */

/** 大厅背景：奶油纸纹渐变 + 6 处柔光色斑 + 纸纹颗粒 + 糖粒/闪星/小圆点 */
function drawLobbyBackground(L: LobbyFrame, P: CreamPalette): void {
  const v = view;
  const left = -L.ox / L.s;
  const top = -L.oy / L.s;
  const rw = v.width / L.s;
  const rh = v.height / L.s;

  // 1) 底：竖向奶油渐变（软萌主题 4 段奶油色阶；其余主题 tokens 渐变）
  const g = ctx.createLinearGradient(0, 0, 0, 844);
  for (const st of P.bg) g.addColorStop(clampN(st.at, 0, 1), st.color);
  ctx.fillStyle = g;
  ctx.fillRect(left, top, rw, rh);

  // 2) 柔光色斑（径向渐变近似高斯模糊的椭圆色晕）
  const k = P.blobK;
  const blobs: [number, number, number, number, string, number][] = [
    [360, 90, 190, 160, P.blobA, 0.585 * k],
    [10, 300, 160, 190, P.blobB, 0.43 * k],
    [390, 600, 180, 210, P.blobC, 0.505 * k],
    [-10, 800, 200, 160, P.blobD, 0.43 * k],
    [330, 830, 150, 120, P.blobE, 0.35 * k],
    [60, 520, 100, 120, P.blobF, 0.31 * k],
  ];
  for (const [cx, cy, rx, ry, color, a] of blobs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const rr = rx * 1.42;
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
    rg.addColorStop(0, alpha(color, a));
    rg.addColorStop(0.5, alpha(color, a * 0.92));
    rg.addColorStop(0.84, alpha(color, a * 0.4));
    rg.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(-rr, -rr, rr * 2, rr * 2);
    ctx.restore();
  }

  // 3) 纸纹颗粒（确定性伪随机，细小白点/暖棕点，低对比）
  let seed = 11;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 520; i++) {
    const gx = left + rnd() * rw;
    const gy = top + rnd() * rh;
    const gs = 0.55 + rnd() * 0.8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.2)' : alpha(P.text, 0.04);
    ctx.fillRect(gx, gy, gs, gs);
  }

  // 3.5) S23 专属桌布（集市兑换）：铺在底纹之上、所有内容之下（两主题通用，经典主题也在这里之后才早退）
  const tableId = currentProfile().wallet.table;
  if (tableId) drawTablecloth(ctx, left, top, rw, rh, tableId, P, false);

  if (P.blobK < 0.8) return; // 经典主题：只保留底纹与颗粒，不撒糖粒

  // 4) 糖粒（胶囊短棒，旋转 ±30~65°）
  const sprinkles: [number, number, number, number, number, string][] = [
    [22, 44, 10, 3.0, 35, alpha('#FFFFFF', 0.82)],
    [372, 38, 9, 2.8, -30, alpha(P.primaryLight, 0.75)],
    [16, 208, 9, 2.6, 55, alpha(P.accentTop, 0.86)],
    [374, 214, 8, 2.6, -48, alpha('#FFFFFF', 0.78)],
    [30, 728, 9, 2.6, 25, alpha(P.primaryLight, 0.71)],
    [364, 734, 10, 3.0, -35, alpha(P.leafCol, 0.75)],
    [200, 716, 6, 2.4, 65, alpha(P.accentTop, 0.78)],
    [368, 472, 8, 2.4, 40, alpha('#FFFFFF', 0.75)],
    [18, 560, 8, 2.4, -25, alpha(P.primaryLight, 0.67)],
  ];
  for (const [sx, sy, ln, wd, ang, col] of sprinkles) drawCapsule(sx, sy, ln, wd, ang, col);

  // 5) 背景小闪星
  const sparkles: [number, number, number, string][] = [
    [364, 190, 8, alpha(P.gold, 0.92)],
    [341, 204, 4, alpha(P.gold, 0.78)],
    [22, 196, 5, 'rgba(255,255,255,0.9)'],
    [367, 330, 6, 'rgba(255,255,255,0.86)'],
    [26, 322, 4.5, alpha(P.gold, 0.75)],
    [352, 742, 5, alpha(P.gold, 0.78)],
  ];
  for (const [sx, sy, sr, col] of sparkles) drawIcon('sparkle', sx, sy, sr * 2.29, col);

  // 6) 分区标题周围的小圆点
  ctx.fillStyle = alpha(P.primary, 0.47);
  for (const [dx, dy] of [[300, 172], [374, 232], [20, 240], [180, 212]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** TopBar：糖霜圆头像（真实用户头像/首字）+ 昵称 + 铅笔小钮 + 蜂蜜积分胶囊 + 右上「主题」奶油立体胶囊（避让微信胶囊） */
function drawLobbyTopBar(L: LobbyFrame, P: CreamPalette): void {
  const pf = currentProfile();
  const cy = 84;

  // 0) 先算右上「签到」胶囊位置：有微信胶囊时向左让位（不让胶囊压住）
  setCute(12.5);
  const pillTxt = t('lobby.checkin');
  const tw = ctx.measureText(pillTxt).width;
  const pw = 5 + 24 + 6 + tw + 12;
  const ph = 36;
  const capD = capsuleRight > 0 ? capsuleRight / L.s : 0;
  const pillRight = 390 - (capD > 0 ? Math.max(14, capD + 2) : 14);
  const px = pillRight - pw;
  const py = 66;

  // 1) 头像：白贴纸环 +（预设头像图 或 粉渐变玻璃圆 + 首字）
  const ax = 40;
  const ar = 23;
  const ring = 25;
  ctx.save();
  setShadow('rgba(190,110,110,0.31)', 10, 4);
  const rg = ctx.createLinearGradient(0, cy - ring, 0, cy + ring);
  rg.addColorStop(0, '#FFFFFF');
  rg.addColorStop(1, '#FFF7F0');
  ctx.beginPath();
  ctx.arc(ax, cy, ring, 0, Math.PI * 2);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.restore();
  if (!drawAvatarImageCircle(ax, cy, ar)) {
    gradCircle(ax, cy, ar, P.primaryTintTop, P.primaryTintBot);
    drawGlossCircle(ax, cy, ar, 110, 3, 0.42, true, 120);
    setCute(19);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fillTextShadowed(Array.from(pf.nickname)[0] || '玩', ax, cy - 1, '#FFFFFF', alpha(P.primaryLip, 0.59), 0.8);
  }
  ctx.beginPath();
  ctx.arc(ax, cy, ar - 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.86)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // S23：已佩戴的头像框（集市兑换）
  if (pf.wallet.frame) drawAvatarFrame(ctx, ax, cy, ar, pf.wallet.frame, P);

  // 2) 昵称（过长按主题胶囊左侧可用宽度省略）+ 改昵称小圆钮
  setCute(16.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.text;
  const nameMax = Math.max(56, px - 12 - 76 - 26);
  const shownName = ellipsis(pf.nickname, nameMax);
  ctx.fillText(shownName, 76, 75);
  const nameW = ctx.measureText(shownName).width;
  const ecx = 76 + nameW + 15;
  const ecy = 75;
  const er = 10.5;
  ctx.save();
  setShadow('rgba(190,110,110,0.29)', 5, 2);
  gradCircle(ecx, ecy, er, P.tintTop, P.tintBot);
  ctx.restore();
  drawGlossCircle(ecx, ecy, er, 110, 2, 0.45, false);
  ctx.beginPath();
  ctx.arc(ecx, ecy, er - 0.7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawIcon('edit', ecx, ecy - 0.4, 12, P.primaryDeep, false);
  // 点头像 / 昵称 / 铅笔 → 打开「我的」资料面板
  addDesignHit(L, 14, 58, Math.max(110, ecx + er + 4 - 14), 52, () => openProfileSheet());

  // 3) 货币胶囊（蜂蜜渐变 + 奶油星/银蛇币图标 + 余额；S23 返工：不再显示积分）
  setFont(10.5, 600, theme.fontBody);
  const ptsTxt = t('lobby.coins', { coins: pf.wallet.coins, currency: currencyName(theme.themeId) });
  const ptsW = ctx.measureText(ptsTxt).width;
  const pbx = 76;
  const pby = 88;
  const pbh = 20;
  const pbw = 12 + 20 + 4 + ptsW + 9;
  const pg = ctx.createLinearGradient(0, pby, 0, pby + pbh);
  pg.addColorStop(0, P.accentPillTop);
  pg.addColorStop(1, P.accentPillBot);
  fillRR(pbx, pby, pbw, pbh, 10, pg);
  strokeRR(pbx + 0.6, pby + 0.6, pbw - 1.2, pbh - 1.2, 9.4, P.accentPillBorder, 1.2);
  drawCurrencyIcon(ctx, pbx + 12, 98, 9.6, theme.themeId);
  setFont(10.5, 600, theme.fontBody);
  ctx.fillStyle = P.accentTextDeep;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(ptsTxt, pbx + 25, 98.4);

  // 4) 右上「每日签到」奶油立体胶囊（主色圆底日历图标 + 站酷快乐体「签到」；今天还没签 → 右上小红点）
  creamPill(px, py, pw, ph, 18, { outerWhite: 2.2, borderW: 1.8, shadowBlur: 14, shadowDy: 5, glossAlpha: 100 });
  const hbx = px + 5 + 12;
  const hby = 84;
  gradCircle(hbx, hby, 12, P.primaryTop, P.primary);
  ctx.beginPath();
  ctx.arc(hbx, hby, 11.3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.86)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawIcon('calendar', hbx, hby + 0.4, 14, '#FFFFFF');
  setCute(12.5);
  ctx.fillStyle = P.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillTxt, px + 5 + 24 + 6, 84.5);
  if (canCheckin(pf.wallet, todayKey())) {
    ctx.beginPath();
    ctx.arc(px + pw - 4, py + 4, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = '#FF5A5F';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + pw - 4, py + 4, 5.4, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  // 点顶栏「签到」胶囊 → 打开每日签到 / 集市面板（主题入口保留在左下角主题浮标与「我的」面板）
  addDesignHit(L, px, py, pw, ph, () => openCheckinSheet());
}

/** 房号输入条（内凹，可唤起键盘输入 6 位数字）+ 蜂蜜亮面「加入」按钮 */
function drawLobbyJoinRow(L: LobbyFrame, P: CreamPalette): void {
  // 1) 内凹输入条：底 + 顶部渐隐内阴影 + 白内描边 + 发丝外描边
  const x = 14;
  const y = 122;
  const w = 278;
  const h = 42;
  const r = 21;
  const ig = ctx.createLinearGradient(0, y, 0, y + h);
  ig.addColorStop(0, P.inputTop);
  ig.addColorStop(1, P.inputBot);
  ctx.save();
  setShadow('rgba(160,110,90,0.165)', 6, 3);
  fillRR(x, y, w, h, r, ig);
  ctx.restore();
  ctx.save();
  rrPath(x, y, w, h, r);
  ctx.clip();
  const sh = ctx.createLinearGradient(0, y, 0, y + h * 0.42);
  sh.addColorStop(0, 'rgba(150,108,86,0.24)');
  sh.addColorStop(0.5, 'rgba(150,108,86,0.07)');
  sh.addColorStop(1, 'rgba(150,108,86,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(x, y, w, h * 0.42);
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 1.6;
  rrPath(x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8);
  ctx.stroke();
  ctx.restore();
  strokeRR(x + 0.85, y + 0.85, w - 1.7, h - 1.7, r - 0.85, roomInputFocused ? P.primary : P.creamBorder, roomInputFocused ? 2.2 : 1.7);

  // 钥匙圆底 + 内容（已输入房号 / 占位文案 / 光标）
  const ky = y + h / 2;
  gradCircle(x + 23, ky, 12.5, P.tintTop, P.tintBot);
  drawIcon('key', x + 23, ky, 13, P.iconKey);
  const tx = x + 44;
  const caretOn = Math.floor(Date.now() / 520) % 2 === 0;
  if (roomInput) {
    setFont(16, 700, theme.fontBody);
    ctx.fillStyle = P.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(roomInput, tx, ky + 0.4);
    if (roomInputFocused && caretOn) {
      const vw = ctx.measureText(roomInput).width;
      fillRR(tx + vw + 2, ky - 9, 2, 18, 1, P.primary);
    }
  } else {
    setFont(14, 600, theme.fontBody);
    ctx.fillStyle = P.soft;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('lobby.joinPlaceholder'), tx, ky + 0.4);
    if (roomInputFocused && caretOn) {
      fillRR(tx, ky - 9, 2, 18, 1, P.primary);
    }
  }
  addDesignHit(L, x, y, w, h, () => focusRoomInput());

  // 2) 蜂蜜亮面「加入」
  const bx = x + w + 8;
  const bw = 76;
  const by = 123;
  const bh = 40;
  glossyPill(bx, by, bw, bh, 20, {
    top: P.accentTop,
    bottom: P.accentBot,
    lip: P.accentLip,
    lipH: 3.2,
    border: 'rgba(255,252,240,0.96)',
    borderW: 2.0,
    shadow: alpha(P.accentLip, 0.41),
    shadowBlur: 12,
    shadowDy: 5,
    glossAlpha: 95,
    glossInset: 3.2,
    glossRatio: 0.44,
    spec: true,
  });
  setCute(13.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextShadowed(t('lobby.join'), bx + bw / 2, by + bh / 2 - 0.6, P.accentInk, 'rgba(255,255,255,0.5)', 0.7);
  addDesignHit(L, bx, by, bw, bh, () => submitRoomCode());
}

/** 分区标题：站酷快乐体大标题（白贴纸描边 + 软影）+ 粉色笔刷下划线 + 「选择玩法」小标 + 金色闪星 */
function drawLobbySection(P: CreamPalette): void {
  const secTxt = t('lobby.section');
  setCute(20);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const sw = ctx.measureText(secTxt).width;
  // 粉色笔刷下划线（在文字后面）
  fillRR(17, 190, sw * 0.62, 6, 3, alpha(P.primaryLight, 0.78));
  // 标题：软影（下沉 1.2）+ 白描边贴纸 + 填色
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = 'rgba(150,110,86,0.27)';
  ctx.fillStyle = 'rgba(150,110,86,0.27)';
  ctx.strokeText(secTxt, 16, 185.2);
  ctx.fillText(secTxt, 16, 185.2);
  ctx.strokeStyle = 'rgba(255,253,248,0.92)';
  ctx.fillStyle = P.text;
  ctx.strokeText(secTxt, 16, 184);
  ctx.fillText(secTxt, 16, 184);
  ctx.restore();
  // 「选择玩法」小标
  fillRR(17, 203.6, 8, 3.2, 1.6, P.primary);
  setFont(10.5, 600, theme.fontBody);
  ctx.fillStyle = P.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('lobby.chooseGame'), 30, 205);
  // 金色闪星
  drawIcon('sparkle', 358, 181, 8.5 * 2.29, P.gold);
  drawIcon('sparkle', 343, 192, 4.2 * 2.29, alpha(P.gold, 0.86));
}

/** 玩法胶囊（3 列 × 2 行）：选中 = 粉亮面 + 白心形；未选 = 奶油立体胶囊；点选 / 横滑切换 */
function drawLobbyPicker(L: LobbyFrame, P: CreamPalette): void {
  const colW = 116;
  const colGap = 7;
  const rowH = 48;
  const rowY = [216, 272];
  const games = theme.games;
  for (let i = 0; i < games.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    if (row >= 2) break;
    const g = games[i];
    const on = g.gameId === selectedGame.gameId;
    const x = 14 + col * (colW + colGap);
    const y = rowY[row];
    if (on) {
      glossyPill(x, y, colW, rowH, 18, {
        top: P.softTop,
        bottom: P.softBot,
        lip: P.softLip,
        lipH: 2.6,
        border: 'rgba(255,255,255,0.97)',
        borderW: 2.4,
        shadow: 'rgba(240,120,145,0.43)',
        shadowBlur: 13,
        shadowDy: 5,
        glossAlpha: 105,
        glossInset: 3.5,
        glossRatio: 0.42,
        spec: true,
      });
    } else {
      creamPill(x, y, colW, rowH, 18, {
        top: '#FFFFFF',
        bottom: P.pillBottom,
        border: P.creamBorder,
        borderW: 1.6,
        shadowBlur: 8,
        shadowDy: 3.5,
        outerWhite: 1.6,
        glossAlpha: 85,
      });
    }
    setCute(14);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (on) fillTextShadowed(ellipsis(g.title, colW - 24), x + 12, y + 18, P.ink, 'rgba(255,255,255,0.55)', 0.6);
    else {
      ctx.fillStyle = P.text;
      ctx.fillText(ellipsis(g.title, colW - 24), x + 12, y + 18);
    }
    setFont(9.2, 600, theme.fontBody);
    ctx.fillStyle = on ? P.inkSoft : P.soft;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ellipsis(g.sub, colW - 24), x + 12, y + 34);
    if (on) drawIcon('heart', x + colW - 13, y + 13, 9.5, 'rgba(255,255,255,0.92)');
    addDesignHit(L, x, y, colW, rowH, () => selectLobbyGame(g.gameId));
  }
}

/** 大厅专属封面来源：软萌主题每个玩法各有一张预烘焙水彩面板；缺图时回退主推玩法面板，其余主题用 pack 封面 */
const LOBBY_COVER_SRC = 'images/lobby_cover.jpg';
/** 软萌主题按玩法取水彩面板（gems_core 喵喵甜品屋复用 lobby_cover.jpg）；键缺省或图未加载时回退 LOBBY_COVER_SRC */
const LOBBY_ART_COVERS: Record<string, string> = {
  gems_core: 'images/lobby_cover.jpg',
  grid_core: 'images/lobby_cover_grid_core.jpg',
  habitat_core: 'images/lobby_cover_habitat_core.jpg',
  island_core: 'images/lobby_cover_island_core.jpg',
  gizmos_core: 'images/lobby_cover_gizmos_core.jpg',
};

/** 软萌主题大厅（任一玩法）都用整幅水彩面板 */
function lobbyUsesArtCover(): boolean {
  return theme.styleTag === 'soft-cute' && !!selectedGame;
}

/** 当前玩法对应的大厅水彩面板路径（可能尚未加载） */
function lobbyArtCoverSrc(): string {
  const id = selectedGame ? selectedGame.gameId : '';
  return LOBBY_ART_COVERS[id] || LOBBY_COVER_SRC;
}

/** 当前玩法对应的大厅水彩面板图（未加载时回退主推玩法面板；都没有则 undefined） */
function lobbyArtCoverImage(): any {
  return images[lobbyArtCoverSrc()] || images[LOBBY_COVER_SRC] || null;
}

function lobbyCoverImage(): any {
  if (lobbyUsesArtCover()) {
    const art = lobbyArtCoverImage();
    if (art) return art;
  }
  return images[selectedGame.cover] || images[theme.cover];
}

/** 封面面板：artMode = 整块铺满（预烘焙水彩面板）；否则等比适配高度 + 两侧边缘拉伸补满 */
function drawLobbyCoverPanel(img: any, x: number, y: number, w: number, h: number, artMode: boolean): void {
  if (!img) return;
  if (artMode) {
    ctx.drawImage(img, x, y, w, h);
    return;
  }
  const iw = img.width || 1;
  const ih = img.height || 1;
  const dw = Math.min(w, (iw * h) / ih);
  const dx = x + (w - dw) / 2;
  const side = (w - dw) / 2;
  if (side > 0.5) {
    ctx.drawImage(img, 0, 0, 2, ih, x, y, side + 2, h);
    ctx.drawImage(img, iw - 2, 0, 2, ih, x + w - side - 2, y, side + 2, h);
  }
  ctx.drawImage(img, dx, y, dw, h);
}

/** 奶油滴落层：封面底部一条奶油带 + 9 个大小不一的椭圆滴（带柔和投影 + 高光点） */
function drawCreamDrip(cx0: number, cw: number, baseY: number, P: CreamPalette): void {
  const drips: [number, number, number][] = [
    [28, 10, 6],
    [62, 13, 3],
    [102, 8, -2],
    [150, 15, 4],
    [198, 10, -1],
    [242, 13, 5],
    [284, 9, -2],
    [322, 14, 3],
    [352, 9, -1],
  ];
  const paint = (color: string): void => {
    fillRR(cx0 - 1, baseY - 7, cw + 2, 11, 2.5, color);
    for (const [rx, rd, off] of drips) {
      const cx = cx0 + rx;
      const cy = baseY + 4 + off;
      ellFill(cx, cy + rd * 0.35, rd, rd * 0.7, color);
    }
  };
  // 投影副本（偏移 +1.4、柔化 2.2）
  ctx.save();
  setShadow('rgba(150,100,80,0.2)', 2.2, 1.4);
  paint('rgba(150,100,80,0.2)');
  ctx.restore();
  // 奶油本体
  paint(P.drip);
  // 滴上高光点
  for (let i = 0; i < drips.length; i += 2) {
    const [rx, rd, off] = drips[i];
    ellFill(cx0 + rx - rd * 0.25, baseY + 3 + off, rd * 0.3, rd * 0.225, 'rgba(255,255,255,0.59)');
  }
}

/** 免费徽标：亮面小胶囊 + 白色闪星 + 白字 */
function drawLobbyFreeBadge(P: CreamPalette): void {
  const fw = 11;
  setCute(fw);
  const txt = t('lobby.freeBadge');
  const tw = ctx.measureText(txt).width;
  const bx = 28;
  const by = 350;
  const bw = 26 + 11 + tw + 12;
  const bh = 25;
  glossyPill(bx, by, bw, bh, 12.5, {
    top: P.badgeTop,
    bottom: P.badgeBot,
    lip: P.badgeLip,
    lipH: 2.6,
    border: 'rgba(255,255,255,0.97)',
    borderW: 2.2,
    shadow: 'rgba(210,90,112,0.43)',
    shadowBlur: 9,
    shadowDy: 4,
    glossAlpha: 100,
    glossInset: 3,
    glossRatio: 0.42,
    spec: true,
  });
  drawIcon('sparkle', bx + 14.5, by + bh / 2, 4.8 * 2.29, 'rgba(255,255,255,0.96)');
  setCute(fw);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  fillTextShadowed(txt, bx + 23, by + bh / 2 - 0.6, '#FFFFFF', 'rgba(192,71,99,0.63)', 0.7);
}

/** 草莓糖霜贴纸：奶油田奶油球 + 白描边贴纸 + 绿叶 + 渐变果体 + 籽 + 高光（旋转 8°） */
function drawStrawberrySticker(cx: number, cy: number, P: CreamPalette): void {
  const circle = (ccx: number, ccy: number, rx: number, ry: number): void => {
    ctx.beginPath();
    ctx.ellipse(ccx, ccy, rx, ry, 0, 0, Math.PI * 2);
  };
  const tri = (pts: number[][]): void => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  };
  const leaves: number[][][] = [
    [[0, -10], [-16, -25], [-3, -21]],
    [[0, -10], [14, -26], [2, -21]],
    [[0, -10], [-12, -5], [-16, -18]],
    [[0, -10], [9, -5], [16, -17]],
  ];
  const bodyTri: number[][] = [[-19, 4], [-12, 18], [0, 28], [12, 18], [19, 4], [0, 10]];
  // 果体 = 左右两个椭圆 + 底部收尖多边形（同色分三次填充，视觉上是并集）
  const paintBody = (fill: any, strokeW: number, strokeColor: string): void => {
    for (const [ccx, ccy] of [[-9, -2], [9, -2]]) {
      ctx.beginPath();
      ctx.ellipse(ccx, ccy, 12, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (strokeW > 0) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeW;
        ctx.stroke();
      }
    }
    tri(bodyTri);
    ctx.fillStyle = fill;
    ctx.fill();
    if (strokeW > 0) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((8 * Math.PI) / 180);

  // 1) 奶油球（贴纸后方）
  ellFill(-15, 6, 15, 12, '#FFFCF6');
  ellFill(15, 9, 13, 10, '#FFF8EE');

  // 2) 白色贴纸轮廓（果体 + 4 片叶，描边加粗圆角 → 平滑白边）+ 柔和投影
  ctx.save();
  setShadow('rgba(150,100,84,0.26)', 3.5, 2.5);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paintBody('#FFFFFF', 4.4, '#FFFFFF');
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.4;
  for (const lf of leaves) {
    tri(lf);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 3) 绿叶
  polyFill(leaves[2], P.leafCol);
  polyFill(leaves[3], P.leafDark);
  polyFill(leaves[0], P.leafCol);
  polyFill(leaves[1], P.leafDark);
  polyFill([[-8, -15], [-2, -19], [-1, -14]], 'rgba(196,238,205,0.67)');
  polyFill([[5, -15], [10, -19], [7, -13]], 'rgba(160,214,172,0.59)');

  // 4) 渐变果体
  const g = ctx.createLinearGradient(0, -15, 0, 28);
  g.addColorStop(0, P.berryTop);
  g.addColorStop(1, P.berryBot);
  paintBody(g, 0, '#FFFFFF');

  // 5) 籽 + 高光
  const seeds: [number, number][] = [[-9, -2], [0, -4], [9, -2], [-12, 8], [-4, 10], [4, 10], [12, 8], [-6, 18], [2, 18]];
  for (const [sx, sy] of seeds) ellFill(sx, sy, 1.35, 2.1, 'rgba(255,236,190,0.92)');
  ellFill(-9, -8, 5.5, 3.2, 'rgba(255,255,255,0.59)');
  ellFill(-14, 3, 2.6, 4.6, 'rgba(255,255,255,0.35)');
  ellFill(8, -7, 3.0, 1.8, 'rgba(255,255,255,0.33)');
  ctx.restore();

  // 6) 贴纸周围的小闪星
  drawIcon('sparkle', 304, 356, 5 * 2.29, 'rgba(255,255,255,0.92)');
  drawIcon('sparkle', 362, 410, 4.5 * 2.29, alpha(P.gold, 0.94));
  drawIcon('sparkle', 308, 396, 3.2 * 2.29, alpha(P.gold, 0.86));
}

/** 主卡片：白贴纸外框 + 奶油卡体 + 水彩封面 + 奶油滴落层 + 免费徽标/草莓贴纸 + 正文 + 双按钮 */
function drawLobbyMainCard(L: LobbyFrame, P: CreamPalette): void {
  const x = 14;
  const y = 336;
  const w = 362;
  const coverH = 232;
  const h = 372;
  const r = 30;
  const bodyTop = y + coverH; // 568
  const cute = theme.styleTag === 'soft-cute';

  // 1) 柔影 + 贴地影 + 白贴纸外框（向外 3px）
  ctx.save();
  setShadow('rgba(196,122,104,0.36)', 26, 16);
  fillRR(x - 3, y - 3, w + 6, h + 6, r + 3, '#FFFFFF');
  ctx.restore();
  ctx.save();
  setShadow('rgba(150,104,84,0.3)', 8, 4);
  fillRR(x - 3, y - 3, w + 6, h + 6, r + 3, '#FFFFFF');
  ctx.restore();
  const fg = ctx.createLinearGradient(0, y - 3, 0, y + h + 3);
  fg.addColorStop(0, '#FFFFFF');
  fg.addColorStop(1, '#FFFAF3');
  fillRR(x - 3, y - 3, w + 6, h + 6, r + 3, fg);

  // 2) 奶油卡体 + 发丝描边
  const cg = ctx.createLinearGradient(0, y, 0, y + h);
  cg.addColorStop(0, P.surface);
  cg.addColorStop(1, P.creamBot);
  fillRR(x, y, w, h, r, cg);
  strokeRR(x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8, P.creamBorder, 1.6);

  // 3) 封面（上圆角、下直角）
  const cx0 = x + 2;
  const cy0 = y + 2;
  const cw = w - 4;
  const ch = coverH - 2;
  ctx.save();
  rrPath(cx0, cy0, cw, ch, r - 2, 0);
  ctx.clip();
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(cx0, cy0, cw, ch);
  const mainArtCover = lobbyUsesArtCover() ? lobbyArtCoverImage() : null;
  drawLobbyCoverPanel(mainArtCover || lobbyCoverImage(), cx0, cy0, cw, ch, !!mainArtCover);
  // 底部 30% 奶油白渐隐，给滴落层过渡
  const sd = ctx.createLinearGradient(0, cy0 + ch * 0.7, 0, cy0 + ch);
  sd.addColorStop(0, 'rgba(255,247,238,0)');
  sd.addColorStop(1, 'rgba(255,247,238,0.275)');
  ctx.fillStyle = sd;
  ctx.fillRect(cx0, cy0 + ch * 0.7, cw, ch * 0.3);
  ctx.restore();

  // 4) 奶油滴落层（仅软萌主题）
  if (cute) drawCreamDrip(cx0, cw, y + coverH - 2, P);

  // 5) 免费徽标 + 草莓糖霜贴纸
  drawLobbyFreeBadge(P);
  if (cute) drawStrawberrySticker(342, 372, P);

  // 6) 正文 · 标题 + tagline 胶囊 + 三枚 meta 胶囊
  setFont(10.5, 600, theme.fontBody);
  const tagShown = ellipsis(selectedGame.sub, 190);
  const tagW = ctx.measureText(tagShown).width;
  const tgW = 10 + 10 + 4 + tagW + 11;
  const tgH = 26;
  const tgX = x + w - 14 - tgW;
  const tgY = bodyTop + 16;
  // tagline 胶囊
  ctx.save();
  setShadow('rgba(200,110,130,0.2)', 5, 2);
  const tgg = ctx.createLinearGradient(0, tgY, 0, tgY + tgH);
  tgg.addColorStop(0, P.tagBgTop);
  tgg.addColorStop(1, P.tagBgBot);
  fillRR(tgX, tgY, tgW, tgH, 13, tgg);
  ctx.restore();
  strokeRR(tgX + 0.8, tgY + 0.8, tgW - 1.6, tgH - 1.6, 12.2, 'rgba(255,255,255,0.92)', 1.6);
  drawIcon('heart', tgX + 13, tgY + tgH / 2, 9.5, P.tagHeart);
  setFont(10.5, 600, theme.fontBody);
  ctx.fillStyle = P.tagInk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagShown, tgX + 21, tgY + tgH / 2 + 0.2);

  // 标题
  const titleMaxW = tgX - 6 - (x + 16);
  setCute(24);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  fillTextShadowed(ellipsis(selectedGame.title, Math.max(80, titleMaxW)), x + 16, bodyTop + 29, P.text, 'rgba(255,255,255,0.59)', 1.0);

  // meta 胶囊（users / clock / gamepad，三色圆底）
  const metaIcons = ['users', 'clock', 'gamepad'];
  const metaY = bodyTop + 50;
  const metaH = 24;
  const tints: [string, string][] = [
    [P.pinkBg, P.pinkFg],
    [P.yellowBg, P.yellowFg],
    [P.greenBg, P.greenFg],
  ];
  let mx = x + 16;
  setFont(10.5, 600, theme.fontBody);
  for (let i = 0; i < selectedGame.meta.length; i++) {
    const text = selectedGame.meta[i];
    const tw = ctx.measureText(text).width;
    const pw = 4 + 16 + 4 + tw + 9;
    if (mx + pw > x + w - 16 + 0.5) break;
    ctx.save();
    setShadow('rgba(160,110,90,0.165)', 4, 2);
    const mg = ctx.createLinearGradient(0, metaY, 0, metaY + metaH);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(1, P.metaBot);
    fillRR(mx, metaY, pw, metaH, 12, mg);
    ctx.restore();
    strokeRR(mx + 0.7, metaY + 0.7, pw - 1.4, metaH - 1.4, 11.3, P.metaBorder, 1.4);
    const tint = tints[i % 3];
    const cgg = ctx.createLinearGradient(0, metaY + 4, 0, metaY + 20);
    cgg.addColorStop(0, mixHex(tint[0], 75, '#FFFFFF'));
    cgg.addColorStop(1, tint[0]);
    fillRR(mx + 4, metaY + 4, 16, 16, 8, cgg);
    drawIcon(metaIcons[i % 3], mx + 12, metaY + 12, 11.5, tint[1]);
    ctx.fillStyle = P.metaText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, mx + 24, metaY + 12 + 0.3);
    mx += pw + 6;
  }

  // 7) 操作按钮：开一局（粉亮面 + 猫爪徽章）+ 玩法速览（奶油立体）
  const btnY = bodyTop + 84;
  const btnH = 44;
  const bodyX = x + 16;
  const gap = 8;
  const usable = w - 32;
  const prW = ((usable - gap) * 181) / 322;
  const ghW = usable - gap - prW;
  glossyPill(bodyX, btnY, prW, btnH, 22, {
    top: P.primaryTop,
    bottom: P.primary,
    lip: P.primaryLip,
    lipH: 3.6,
    border: 'rgba(255,255,255,0.96)',
    borderW: 2.4,
    shadow: alpha(P.primary, 0.49),
    shadowBlur: 16,
    shadowDy: 7,
    glossAlpha: 95,
    glossInset: 4,
    glossRatio: 0.4,
    spec: true,
  });
  // 白圆底猫爪徽章
  const pawCx = bodyX + 24;
  const pawCy = btnY + btnH / 2;
  const pawR = 13;
  const pawG = ctx.createLinearGradient(0, pawCy - pawR, 0, pawCy + pawR);
  pawG.addColorStop(0, '#FFFFFF');
  pawG.addColorStop(1, '#FFF4F7');
  ctx.save();
  setShadow('rgba(180,80,100,0.22)', 4, 1.5);
  ctx.beginPath();
  ctx.arc(pawCx, pawCy, pawR, 0, Math.PI * 2);
  ctx.fillStyle = pawG;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(pawCx, pawCy, pawR - 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawIcon('paw', pawCx, pawCy + 0.3, 21, P.primary);
  setCute(16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextShadowed(t('lobby.create'), bodyX + prW / 2 + 11, btnY + btnH / 2 - 0.4, theme.onPrimary, alpha(P.primaryLip, 0.67), 1.0);

  const ghX = bodyX + prW + gap;
  creamPill(ghX, btnY, ghW, btnH, 22, {
    top: '#FFFFFF',
    bottom: P.pillBottom,
    border: P.creamBorder,
    borderW: 1.8,
    shadowBlur: 10,
    shadowDy: 4.5,
    outerWhite: 2.2,
    glossAlpha: 95,
  });
  setCute(14.2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextShadowed(t('lobby.rules'), ghX + ghW / 2, btnY + btnH / 2 - 0.4, P.text, 'rgba(255,255,255,0.67)', 0.7);
  // 开一局（S5：按注册表加载玩法分包进入对局屏；未开放玩法仍为轻提示）/ 玩法速览（S12 接入）
  addDesignHit(L, bodyX, btnY, prW, btnH, () => openLobbyCreate());
  // S24：玩法速览（五款桌游 30 秒看懂浮层）
  addDesignHit(L, ghX, btnY, ghW, btnH, () => openRulesSheet());
}

/** 卡片外提示行：「更多玩法与主题正在准备中…」两侧各一颗蜂蜜黄闪星 */
function drawLobbyMore(P: CreamPalette): void {
  const text = t('lobby.more');
  setFont(10.5, 600, theme.fontBody);
  const tw = ctx.measureText(text).width;
  const cy = 724;
  drawIcon('sparkle', 195 - tw / 2 - 12, cy, 5 * 2.29, alpha(P.gold, 0.9));
  ctx.fillStyle = P.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 195, cy + 0.4);
  drawIcon('sparkle', 195 + tw / 2 + 12, cy, 5 * 2.29, alpha(P.gold, 0.9));
}

/** 底部悬浮：theme-fab（水彩猫脸圆缩略图 + 两行字 + 衣架圆钮）+ me-fab（粉头像「玩」+ 我的） */
function drawLobbyFabs(L: LobbyFrame, P: CreamPalette): void {
  const y0 = 756;
  const h = 44;

  // theme-fab
  setCute(12.5);
  const nameW = ctx.measureText(theme.name).width;
  const textW = Math.max(48, nameW);
  const tw = 5 + 34 + 8 + textW + 7 + 22 + 9;
  const tx0 = 14;
  creamPill(tx0, y0, tw, h, 22, { outerWhite: 2.2, borderW: 1.7, shadowBlur: 16, shadowDy: 6, glossAlpha: 100 });
  // 圆形缩略图：软萌主题从大厅封面面板裁水彩猫脸（FACE 比例见 tools/prepare_lobby_cover.py）
  const td = 34;
  const thx = tx0 + 5;
  const thy = y0 + 5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(thx + td / 2, thy + td / 2, td / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(thx, thy, td, td);
  const artImg = images[LOBBY_COVER_SRC];
  if (lobbyUsesArtCover() && artImg) {
    const iw = artImg.width || 1;
    const ih = artImg.height || 1;
    const fr = ih * 0.22388;
    const fcx = iw * 0.5;
    const fcy = ih * 0.44478;
    ctx.drawImage(artImg, fcx - fr, fcy - fr, fr * 2, fr * 2, thx, thy, td, td);
  } else {
    drawCover(images[theme.cover], thx, thy, td, td);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(thx + td / 2, thy + td / 2, td / 2 + 0.2, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // 两行字
  const ttx = tx0 + 5 + 34 + 8;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(9, 600, theme.fontBody);
  ctx.fillStyle = P.muted;
  ctx.fillText(t('lobby.currentTheme'), ttx, y0 + h / 2 - 7);
  setCute(12.5);
  ctx.fillStyle = P.text;
  ctx.fillText(ellipsis(theme.name, textW + 0.5), ttx, y0 + h / 2 + 7);
  // 衣架圆钮
  const hcx = tx0 + tw - 9 - 11;
  const hcy = y0 + h / 2;
  gradCircle(hcx, hcy, 11, P.tintTop, P.tintBot);
  ctx.beginPath();
  ctx.arc(hcx, hcy, 10.3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawIcon('hanger', hcx, hcy + 0.5, 12, P.primaryDeep);
  addDesignHit(L, tx0 - 4, y0 - 4, tw + 8, h + 8, () => openThemeSheet());

  // me-fab（右对齐 376）
  setCute(13);
  const meW = ctx.measureText(t('lobby.me')).width;
  const mw = 5 + 34 + 7 + meW + 14;
  const mx0 = 376 - mw;
  creamPill(mx0, y0, mw, h, 22, { outerWhite: 2.2, borderW: 1.7, shadowBlur: 16, shadowDy: 6, glossAlpha: 100 });
  const acx = mx0 + 5 + 15;
  const acy = y0 + h / 2;
  if (!drawAvatarImageCircle(acx, acy, 14.2)) {
    gradCircle(acx, acy, 15, P.primaryTintTop, P.primaryTintBot);
    drawGlossCircle(acx, acy, 15, 105, 2.5, 0.42, false);
    setCute(13);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fillTextShadowed(Array.from(currentProfile().nickname)[0] || '玩', acx, acy - 0.5, '#FFFFFF', alpha(P.primaryLip, 0.55), 0.7);
  }
  ctx.beginPath();
  ctx.arc(acx, acy, 14.2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 2.0;
  ctx.stroke();
  if (currentProfile().wallet.frame) drawAvatarFrame(ctx, acx, acy, 13.4, currentProfile().wallet.frame, P);
  ctx.save();
  setCute(13);
  ctx.fillStyle = P.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('lobby.me'), mx0 + 5 + 34 + 7, acy - 0.4);
  ctx.restore();
  addDesignHit(L, mx0, y0, mw, h, () => openProfileSheet());
}

/** 设计坐标点击热区 → 逻辑像素热区（向外扩 4 设计像素，方便手指点中） */
function addDesignHit(L: LobbyFrame, x: number, y: number, w: number, h: number, action: () => void): void {
  addHit(L.ox + (x - 4) * L.s, L.oy + (y - 4) * L.s, (w + 8) * L.s, (h + 8) * L.s, action);
}

/** 大厅主渲染：在 390×844 设计坐标系里整页绘制（先按屏宽/屏高等比缩放，水平居中） */
function renderLobby(v: Viewport): void {
  const L = computeLobbyFrame(v);
  const P = lobbyPalette();
  uiK = L.s * (v.dpr || 1);
  ctx.save();
  ctx.translate(L.ox, L.oy);
  ctx.scale(L.s, L.s);
  drawLobbyBackground(L, P);
  drawLobbyTopBar(L, P);
  drawLobbyJoinRow(L, P);
  drawLobbySection(P);
  drawLobbyPicker(L, P);
  drawLobbyMainCard(L, P);
  drawLobbyMore(P);
  drawLobbyFabs(L, P);
  ctx.restore();
  uiK = 1;
}

/* ========================================================================== *
 * 七.5、S4 大厅交互：房号输入 / 玩法切换 / 弹层（主题面板 + 我的资料面板）
 * ========================================================================== */

/** 大厅轻提示（底部胶囊 Toast，1.8s 自动消失） */
function showLobbyToast(text: string, kind: 'info' | 'success' | 'error' = 'info'): void {
  if (!sheets) return;
  sheets.showToast(text, kind);
  scheduleOverlay();
  render();
}

function openThemeSheet(): void {
  if (boot.phase !== 'lobby' || !sheets) return;
  blurRoomInput();
  // 主题卡要显示两套主题的封面缩略图：缺的封面先补载，加载完重绘
  const missing = listThemes()
    .map((rt) => rt.cover)
    .filter((src) => src && !images[src]);
  if (missing.length) {
    preloadImages(
      missing,
      () => {
        if (boot.phase === 'lobby') render();
      },
      1500,
    );
  }
  sheets.openTheme();
  scheduleOverlay();
  render();
}

function openProfileSheet(): void {
  if (boot.phase !== 'lobby' || !sheets) return;
  blurRoomInput();
  // 「我的」面板里有外观主题两张缩略图：缺的主题封面先补载，加载完重绘
  const missing = listThemes()
    .map((rt) => rt.cover)
    .filter((src) => src && !images[src]);
  if (missing.length) {
    preloadImages(
      missing,
      () => {
        if (boot.phase === 'lobby') render();
      },
      1500,
    );
  }
  sheets.openProfile();
  scheduleOverlay();
  render();
}

/** 主题面板底部「主题演示」：停掉弹层动画帧后进入主题演示页（组件画廊入口仍在演示页顶部） */
function openDemoFromSheet(): void {
  if (overlayTimer) {
    clearTimeout(overlayTimer);
    overlayTimer = 0;
  }
  overlayLastTick = 0;
  if (sheets) sheets.reset();
  openThemeDemo();
}

/** S23：打开每日签到 / 集市面板（默认停当月日历） */
function openCheckinSheet(): void {
  if (boot.phase !== 'lobby' || !sheets) return;
  blurRoomInput();
  // 集市「限定头像」与「我的」头像池都可能用到头像图：补载一次（含 4 个限定头像）
  ensureAvatarImages();
  sheets.openCheckin();
  scheduleOverlay();
  render();
}

/** S24：打开大厅「玩法速览」（五款桌游 30 秒看懂浮层；默认停当前选中的玩法） */
function openRulesSheet(): void {
  if (boot.phase !== 'lobby' || !sheets) return;
  blurRoomInput();
  sheets.openRules(selectedGame ? selectedGame.gameId : undefined);
  scheduleOverlay();
  render();
}

/** 预加载全部预设头像（打开资料面板前调用；加载完重绘一次）——含集市兑换的限定头像 */
function ensureAvatarImages(): void {
  const srcs = (AVATAR_IDS as readonly string[]).concat(LIMITED_AVATAR_IDS as readonly string[]).map((id) => `images/avatars/${id}.png`);
  preloadImages(
    srcs,
    () => {
      if (boot.phase === 'lobby') render();
    },
    1500,
  );
}

/** 选玩法：主卡片标题/封面/tagline/meta 切到该玩法（当前主题）+ 预加载该玩法封面 */
function selectLobbyGame(gameId: string): void {
  if (selectedGame && selectedGame.gameId === gameId) return;
  const g = theme.games.find((x) => x.gameId === gameId);
  if (!g) return;
  selectedGame = g;
  setCurrentGame(g.gameId);
  // 预加载该玩法封面：软萌主题=该玩法的大厅水彩面板（同时保证回退面板在内存里）；其他主题=pack 封面
  const wanted: string[] = [];
  if (lobbyUsesArtCover()) {
    wanted.push(lobbyArtCoverSrc());
    wanted.push(LOBBY_COVER_SRC);
  } else if (selectedGame.cover) {
    wanted.push(selectedGame.cover);
  }
  const missing = wanted.filter((s, i) => !!s && wanted.indexOf(s) === i && !images[s]);
  if (missing.length) {
    preloadImages(
      missing,
      () => {
        if (boot.phase === 'lobby') render();
      },
      1500,
    );
  }
  render();
}

/** 玩法胶囊横滑：循环切到下一个 / 上一个玩法 */
function cycleLobbyGame(step: number): void {
  const games = theme.games;
  if (games.length < 2) return;
  let idx = games.findIndex((g) => g.gameId === (selectedGame && selectedGame.gameId));
  if (idx < 0) idx = 0;
  const next = (idx + step + games.length) % games.length;
  selectLobbyGame(games[next].gameId);
}

/* ---------- 房号输入（wx.showKeyboard + 6 位数字校验） ---------- */

function showWxKeyboard(opts: Record<string, unknown>): void {
  try {
    if (typeof wx.showKeyboard === 'function') wx.showKeyboard(opts);
  } catch (e) {
    console.warn('[minigame] wx.showKeyboard 调用失败', e);
  }
}

function hideWxKeyboard(): void {
  try {
    if (typeof wx.hideKeyboard === 'function') wx.hideKeyboard();
  } catch (e) {
    // 忽略：预览/基础库无键盘能力时静默
  }
}

function focusRoomInput(): void {
  if (roomInputFocused) {
    render();
    return;
  }
  roomInputFocused = true;
  kbOwner = 'room';
  showWxKeyboard({ defaultValue: roomInput, maxLength: 6, multiple: false, confirmHold: false, confirmType: 'done' });
  render();
}

function blurRoomInput(): void {
  if (!roomInputFocused) return;
  roomInputFocused = false;
  if (kbOwner === 'room') kbOwner = null;
  hideWxKeyboard();
  render();
}

function submitRoomCode(): void {
  // 先收起键盘（保留已输入内容），再按位数校验
  if (roomInputFocused) {
    roomInputFocused = false;
    if (kbOwner === 'room') kbOwner = null;
    hideWxKeyboard();
  }
  if (roomInput.length !== 6) {
    showLobbyToast(t('lobby.invalidCode'), 'error');
    return;
  }
  joinRoomByCode(roomInput, false);
}

/* ---------- S7：大厅联机（建房 / 加入 / 启动恢复 / 分享链接直达） ---------- */

/** 云房间流程互斥锁（建房 / 加入 / 恢复 同时只跑一个） */
let roomFlowBusy = false;
/** 启动参数里带来的房号（分享卡片/链接 ?room=123456），等大厅就绪后自动加入 */
let pendingRoomJoin = '';
/** 启动时 myRoom 查到的未完成房间（断线/杀进程后重进恢复） */
let bootRoomResume: any = null;
/** myRoom 探测是否已返回（云不可用/超时也返回） */
let roomProbeDone = false;

/** 从启动参数 query 里取 6 位房号（分享卡片 query: room=123456） */
function extractRoomCode(q: any): string {
  if (!q || !q.room) return '';
  const digits = String(q.room).replace(/\D/g, '').slice(0, 6);
  return digits.length === 6 ? digits : '';
}

/** 读启动参数里的房号：优先用「本次进入」参数，再退回冷启动参数，避免热启动时读到旧参数 */
function readLaunchRoomCode(): string {
  try {
    const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
    if (!w) return '';
    if (typeof w.getEnterOptionsSync === 'function') {
      const enter = w.getEnterOptionsSync();
      const c = extractRoomCode(enter && enter.query);
      if (c) return c;
    }
    if (typeof w.getLaunchOptionsSync === 'function') {
      const launch = w.getLaunchOptionsSync();
      const c = extractRoomCode(launch && launch.query);
      if (c) return c;
    }
    return '';
  } catch (e) {
    return '';
  }
}

/**
 * 收到分享卡片带来的房号（冷启动读启动参数；热启动/后台切回由 wx.onShow 带来）：
 * 在大厅就直接加入；在别的对局里先回大厅再进新房间；加载中先记下，进大厅后处理。
 */
function handleIncomingRoomCode(code: string): void {
  if (!code) return;
  try {
    if (gameLaunchCtx.mode === 'online' && gameLaunchCtx.code === code) return;
  } catch (e) {
    // 忽略：初始化早期
  }
  bootRoomResume = null;
  if (boot.phase === 'lobby') {
    if (roomFlowBusy) {
      pendingRoomJoin = code;
      return;
    }
    joinRoomByCode(code, true);
    return;
  }
  pendingRoomJoin = code;
  if (boot.phase === 'game') {
    exitGameToLobby();
    if (pendingRoomJoin && !roomFlowBusy) {
      const c = pendingRoomJoin;
      pendingRoomJoin = '';
      joinRoomByCode(c, true);
    }
  }
}

/** 云房间错误码 → 大厅提示文案 */
function lobbyRoomErrText(code: string): string {
  const map: Record<string, string> = {
    ROOM_NOT_FOUND: 'lobby.joinErr.notFound',
    ROOM_FULL: 'lobby.joinErr.full',
    ROOM_STARTED: 'lobby.joinErr.started',
    ROOM_ENDED: 'lobby.joinErr.ended',
    BAD_CODE: 'lobby.joinErr.badCode',
    NOT_IN_ROOM: 'lobby.joinErr.notFound',
    UNKNOWN_GAME: 'lobby.joinErr.unknownGame',
  };
  const key = map[code || ''];
  return key ? t(key) : t('lobby.joinNetwork');
}

/** 进入云房间：切到大厅对应玩法（若不同）并带联机上下文启动玩法分包 */
function enterOnlineRoom(gameId: string, code: string, room: any): void {
  if (boot.phase !== 'lobby') return;
  if (selectedGame && selectedGame.gameId !== gameId) selectLobbyGame(gameId);
  startGameLaunch(gameId, { mode: 'online', code, room });
}

/** 云调用失败原因（原始诊断串）→ 一句话说明 */
function cloudDiagText(raw: string): string {
  const d = raw || '';
  if (!d) return '';
  if (d === 'NO_CLOUD') return '当前微信环境没有 wx.cloud（基础库过低或未开通云开发）';
  if (d.indexOf('TIMEOUT_') === 0) return '云函数响应超时（等了 ' + Math.round(Number(d.slice(8)) / 1000) + ' 秒没返回）';
  if (d.indexOf('INIT_FAIL') === 0) return 'wx.cloud.init 失败：' + d.slice(10).trim().slice(0, 90);
  if (d.indexOf('SERVER_ERROR') === 0) {
    const msg = d.slice(13).trim().replace(/^Error:\s*/i, '');
    return '云函数执行报错：' + msg.slice(0, 100);
  }
  if (d.indexOf('CALL_FAIL') === 0) return 'callFunction 失败：' + d.slice(10).trim().slice(0, 110);
  if (d.indexOf('EMPTY_RESULT') === 0) return '云函数没有返回结果：' + d.slice(13).trim().slice(0, 100);
  return d.slice(0, 120);
}

/** 云端失败时的诊断弹窗（原生模态，文字能完整显示，便于截图排查） */
function showCloudDiagModal(title: string, lines: string[]): void {
  const content = lines
    .filter((x) => !!x)
    .join('\n')
    .slice(0, 480);
  if (!content) return;
  try {
    const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
    if (w && typeof w.showModal === 'function') {
      w.showModal({ title, content, showCancel: false, confirmText: '知道了' });
    }
  } catch (e) {
    // 忽略：弹窗失败不影响提示
  }
}

/** 云调用失败后的自检：调用云函数 diag（顺便补建缺失的集合），返回一行自检结果 */
async function cloudSelfCheck(): Promise<string> {
  const res = await callGameCloud('diag', {}, 6000);
  if (res && res.ok && res.summary) return '服务端自检：' + res.summary;
  return '服务端自检无返回：' + cloudDiagText(getLastCloudDiag());
}

/** 大厅「开一局」→ 云端建房（成功进房间页；云端不可用回退单机，不卡在大厅） */
async function openLobbyCreate(): Promise<void> {
  if (boot.phase !== 'lobby' || roomFlowBusy) return;
  const gameId = selectedGame && selectedGame.gameId;
  if (!gameId) return;
  if (!isGamePlayable(gameId)) {
    showLobbyToast(t('lobby.createSoon'), 'info');
    return;
  }
  if (roomInputFocused || kbOwner) {
    roomInputFocused = false;
    if (kbOwner === 'room') kbOwner = null;
    hideWxKeyboard();
  }
  roomFlowBusy = true;
  showLobbyToast(t('lobby.creating'), 'info');
  let res = await callGameCloud('createRoom', { gameId, config: {} }, 12000);
  let firstDiag = '';
  let selfCheck = '';
  if (!res) {
    // 连接层面失败（超时 / 冷启动 / 数据库集合还没建好）：先让服务端自检并补建集合，再试一次
    firstDiag = cloudDiagText(getLastCloudDiag());
    selfCheck = await cloudSelfCheck();
    res = await callGameCloud('createRoom', { gameId, config: {} }, 12000);
  }
  roomFlowBusy = false;
  if (boot.phase !== 'lobby') return;
  if (res && res.ok && res.room && res.room.code) {
    enterOnlineRoom(gameId, res.room.code, res.room);
    return;
  }
  if (res && res.ok === false) {
    if (res.error === 'INTERNAL') {
      showLobbyToast('云端出错了', 'error');
      showCloudDiagModal('建房失败（云端异常）', ['云函数执行报错：' + String(res.message || '未知').slice(0, 160), selfCheck]);
    } else {
      showLobbyToast(lobbyRoomErrText(res.error), 'error');
    }
    return;
  }
  // 云端不可用（云函数未部署 / 断网 / 超时）：回退单机，先让玩家玩起来
  const finalDiag = cloudDiagText(getLastCloudDiag());
  showLobbyToast(t('lobby.createFallback'), 'info');
  showCloudDiagModal('云房间没建成（已先进单机）', [firstDiag, finalDiag && finalDiag !== firstDiag ? '重试后：' + finalDiag : '', selfCheck]);
  startGameLaunch(gameId);
}

/** 大厅「加入」/ 分享链接直达：调云端 joinRoom（成功进房间页/恢复对局） */
async function joinRoomByCode(code: string, auto: boolean): Promise<void> {
  if (boot.phase !== 'lobby' || roomFlowBusy) return;
  if (roomInputFocused || kbOwner) {
    roomInputFocused = false;
    if (kbOwner === 'room') kbOwner = null;
    hideWxKeyboard();
  }
  roomFlowBusy = true;
  showLobbyToast(t('lobby.joining'), 'info');
  let res: any = null;
  let firstDiag = '';
  let selfCheck = '';
  const tries = auto ? 2 : 1;
  for (let i = 0; i < tries; i++) {
    res = await callGameCloud('joinRoom', { code }, auto ? 15000 : 12000);
    if (res && res.ok) break;
    if (res && res.ok === false && res.error !== 'BUSY') break;
    if (i + 1 < tries) await new Promise((r) => setTimeout(r, 400));
  }
  if (!res) {
    // 连接层面失败（超时 / 冷启动 / 数据库集合还没建好）：先让服务端自检并补建集合，再试一次
    firstDiag = cloudDiagText(getLastCloudDiag());
    selfCheck = await cloudSelfCheck();
    res = await callGameCloud('joinRoom', { code }, 12000);
  }
  roomFlowBusy = false;
  if (boot.phase !== 'lobby') return;
  if (res && res.ok && res.room) {
    roomInput = '';
    const joined = res.room.code || code;
    if (bootRoomResume && bootRoomResume.code === joined) bootRoomResume = null;
    if (pendingRoomJoin === joined) pendingRoomJoin = '';
    enterOnlineRoom(res.room.gameId, joined, res.room);
    return;
  }
  if (pendingRoomJoin === code) pendingRoomJoin = '';
  if (res && res.ok === false) {
    if (res.error === 'INTERNAL') {
      showLobbyToast('云端出错了', 'error');
      showCloudDiagModal('加入房间失败（云端异常）', ['云函数执行报错：' + String(res.message || '未知').slice(0, 160), selfCheck]);
    } else {
      showLobbyToast(lobbyRoomErrText(res.error), 'error');
    }
  } else {
    const finalDiag = cloudDiagText(getLastCloudDiag());
    showLobbyToast(t('lobby.joinNetwork'), 'error');
    showCloudDiagModal('连接不上云端（诊断信息）', [firstDiag, finalDiag && finalDiag !== firstDiag ? '重试后：' + finalDiag : '', selfCheck]);
  }
  // 失败/网络问题后若又收到新的分享房号，继续处理
  if (pendingRoomJoin && boot.phase === 'lobby') maybeAutoEnterRoom();
}

/** 大厅已就绪 + 启动探测完成后：有分享房号则自动加入；否则有未完成房间则恢复 */
function maybeAutoEnterRoom(): void {
  if (boot.phase !== 'lobby' || roomFlowBusy) return;
  if (pendingRoomJoin) {
    const code = pendingRoomJoin;
    pendingRoomJoin = '';
    joinRoomByCode(code, true);
    return;
  }
  if (bootRoomResume) {
    const room = bootRoomResume;
    bootRoomResume = null;
    enterOnlineRoom(room.gameId, room.code, room);
  }
}

/** 启动恢复探测（不阻塞加载）：有未完成房间先记下，进大厅后自动恢复 */
function probeResumeRoom(): void {
  const queryCode = readLaunchRoomCode();
  if (queryCode) pendingRoomJoin = queryCode;
  callGameCloud('myRoom', {}, 4000).then((res) => {
    roomProbeDone = true;
    if (res && res.ok && res.room && res.room.code) {
      if (!pendingRoomJoin || pendingRoomJoin === res.room.code) bootRoomResume = res.room;
    }
    maybeAutoEnterRoom();
    return;
  });
}

/* ---------- 弹层宿主：把主包能力交给 sheets 模块（主题面板 / 资料面板 / Toast） ---------- */

function makeLobbySheetsHost(): LobbySheetsHost {
  return {
    pressed: uiPressed,
    getThemeId: () => theme.themeId,
    getProfile: () => getProfile(),
    cloudOk: () => getProfileState().cloudOk,
    getAvatarImage: (id) => images[`images/avatars/${id}.png`] || null,
    getCoverImage: (src) => (src ? images[src] || null : null),
    switchTheme: (themeId) => {
      switchThemeTo(themeId);
    },
    // S23：每日签到 / 集市（钱包落在用户资料 wallet 字段 → 本机 + 云端同步）
    getWallet: () => getProfile().wallet,
    checkIn: () => {
      const res = applyCheckin(getProfile().wallet, todayKey());
      if (!res.ok) return { ok: false as const, error: res.reason };
      updateProfile({ wallet: res.wallet });
      render();
      return { ok: true as const, reward: res.reward, streak: res.streak, day: res.day };
    },
    buyItem: (itemId) => {
      const res = walletBuyItem(getProfile().wallet, itemId);
      if (!res.ok) return { ok: false as const, error: res.error };
      updateProfile({ wallet: res.wallet });
      render();
      return { ok: true as const, unlocked: res.unlocked };
    },
    equipItem: (itemId) => {
      const pf = getProfile();
      const item = getShopItem(itemId);
      if (!item) return { ok: false as const, error: 'BAD_ITEM' as const };
      if (item.cat === 'avatar' || item.cat === 'preset') {
        if (pf.wallet.owned.indexOf(itemId) < 0) return { ok: false as const, error: 'NOT_OWNED' as const };
        const r = updateProfile({ avatar: itemId });
        if (!r.ok) return { ok: false as const, error: 'BAD_ITEM' as const };
        render();
        return { ok: true as const, equipped: true };
      }
      const res = toggleEquip(pf.wallet, itemId);
      if (!res.ok) return { ok: false as const, error: res.error };
      updateProfile({ wallet: res.wallet });
      render();
      return { ok: true as const, equipped: res.equipped };
    },
    saveProfile: (patch) => {
      const res = updateProfile(patch);
      render();
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
    ensureAvatars: () => ensureAvatarImages(),
    openDemo: () => openDemoFromSheet(),
    showKeyboard: (opts) => {
      kbOwner = 'profile';
      showWxKeyboard(opts);
    },
    hideKeyboard: () => {
      if (kbOwner === 'profile') kbOwner = null;
      hideWxKeyboard();
    },
    requestRender: () => {
      if (boot.phase === 'lobby') render();
    },
  };
}

/** 弹层动画帧：只有弹层或 Toast 可见时才跑（弹层缓动 / Toast 淡入淡出 / 光标闪烁） */
function scheduleOverlay(): void {
  if (overlayTimer) return;
  overlayTimer = setTimeout(overlayTick, 16);
}

function overlayTick(): void {
  overlayTimer = 0;
  if (boot.phase !== 'lobby' || !sheets) {
    overlayLastTick = 0;
    return;
  }
  const now = Date.now();
  const dt = overlayLastTick ? Math.min(48, now - overlayLastTick) : 16;
  overlayLastTick = now;
  sheets.update(dt, now);
  render(now);
  if (sheets.active()) scheduleOverlay();
  else overlayLastTick = 0;
}

/* ========================================================================== *
 * 八、加载页（前置进度条）+ 大厅主渲染
 *
 * 打开小游戏先看到加载进度条：初始化 → 加载主题 → 加载封面 → 绘制主页首帧；
 * 只有全部资产就绪、主页首帧已经能完整画出来时，才切到大厅，避免出现「页面内容不全」的中间态。
 * 后续 S4（云函数/openid 用户）与 S5（分包加载）会继续往 startBoot() 的流程里插入新的加载阶段。
 * ========================================================================== */

type Phase = 'loading' | 'lobby' | 'demo' | 'gallery' | 'game';

const boot = {
  phase: 'loading' as Phase,
  /** 当前显示进度（0~1），追着 target 缓动 */
  shown: 0,
  /** 目标进度（0~1），只增不减 */
  target: 0,
  stage: '小厨师正在系围裙…',
  /** 进入加载页的时间戳，用于小动画（呼吸、蒸汽、闪星） */
  startedAt: 0,
};

/** 推进加载目标进度与阶段文案（单调不回退） */
function setBootTarget(p: number, stage?: string): void {
  boot.target = Math.min(1, Math.max(boot.target, p));
  if (stage) boot.stage = stage;
}

function drawVersion(v: Viewport): void {
  // 奶油风微字（与加载页一致：站酷快乐体 9.5px，暖棕 84%）
  ctx.fillStyle = alpha('#8C7666', 0.84);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (hasCustomCute) setCute(9.5);
  else setFont(9.5, 500, theme.fontBody);
  ctx.fillText(`v${__APP_VERSION__} · ${__BUILD_TAG__}`, v.width / 2, v.height - v.safeBottom - 5);
}

/* ---------- 加载页设计稿 v2（游戏 UI 工作流 boot-loading-v1/v2）落地 ----------
 * 视觉结构：水彩插画底图 boot_art.jpg（顶部满宽 + 底部桃色渐变延展）
 *   → 品牌胶囊（Baloo 2 ExtraBold 圆体）→ 标题「动物桌游」（站酷快乐体 + 奶油白贴纸描边 + 软影）
 *   → 主色短横线 → 糖霜撒粒进度条（白描边贴纸轨道 + 渐变填充 + 糖粒 + 大猫爪滑块）
 *   → 阶段文案（站酷快乐体）+ 百分比气泡 → 底部版本号微字。
 * 字体：站酷快乐体 / Baloo 2 ExtraBold 的子集 TTF（src/fonts/，各约 15.5 KB / 3.2 KB），
 * 经 wx.loadFont 按需加载；不可用时回退到系统圆体。布局以 390×844 为基准按屏宽等比缩放。
 * ------------------------------------------------------------------------- */

const BOOT_ART_SRC = asset('boot');
/** boot_art.jpg 的宽高比（780×1092） */
const BOOT_ART_RATIO = 1092 / 780;
/** 插画底边颜色（由 tools/prepare_boot_art.py 采样）与其下方渐变延展的终点色 */
const BOOT_ART_BOTTOM = '#F5C5AF';
const BOOT_ART_BOTTOM_END = '#F8CCB0';

const LOADING_TEXT = { brand: 'BoardGame Hub', title: '动物桌游' };

const FONT_CUTE_FALLBACK = '"YouYuan", "Yuanti SC", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif';
const FONT_BRAND_FALLBACK = '"Baloo 2", "Arial Rounded MT Bold", "Arial Rounded MT", "PingFang SC", sans-serif';
let bootFontCute = FONT_CUTE_FALLBACK;
let bootFontBrand = FONT_BRAND_FALLBACK;
let hasCustomCute = false;
let hasCustomBrand = false;

/** 启动时加载加载页自定义字体（wx.loadFont 同步返回 family 名；失败则静默回退系统字体） */
function loadBootFonts(): void {
  const loader: any = typeof (wx as any).loadFont === 'function' ? (wx as any).loadFont : null;
  if (!loader) return;
  try {
    const cute = loader('fonts/zcool_kuaile.ttf');
    if (cute) {
      bootFontCute = `"${cute}", ${FONT_CUTE_FALLBACK}`;
      hasCustomCute = true;
    }
  } catch (e) {
    console.warn('[minigame] 加载页字体 zcool_kuaile.ttf 加载失败，回退系统圆体');
  }
  try {
    const brand = loader('fonts/baloo2_extra_bold.ttf');
    if (brand) {
      bootFontBrand = `"${brand}", ${FONT_BRAND_FALLBACK}`;
      hasCustomBrand = true;
    }
  } catch (e) {
    console.warn('[minigame] 加载页字体 baloo2_extra_bold.ttf 加载失败，回退系统圆体');
  }
}

function setCute(size: number): void {
  ctx.font = hasCustomCute ? `${size}px ${bootFontCute}` : `bold ${size}px ${bootFontCute}`;
}

function setBrand(size: number): void {
  ctx.font = hasCustomBrand ? `${size}px ${bootFontBrand}` : `bold ${size}px ${bootFontBrand}`;
}

/** 胶囊形短棒（糖粒 / 圆头线段） */
function drawCapsule(cx: number, cy: number, length: number, width: number, angleDeg: number, fill: string): void {
  const a = (angleDeg * Math.PI) / 180;
  const dx = (Math.cos(a) * length) / 2;
  const dy = (Math.sin(a) * length) / 2;
  const r = width / 2;
  ctx.beginPath();
  ctx.arc(cx + dx, cy + dy, r, a - Math.PI / 2, a + Math.PI / 2, false);
  ctx.arc(cx - dx, cy - dy, r, a + Math.PI / 2, a + Math.PI * 1.5, false);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** 糖霜糖粒（确定性伪随机，铺满整条轨道；随进度填充裁剪逐步显现） */
type Sprinkle = { fx: number; dy: number; len: number; ang: number; ci: number };
const SPRINKLE_COLORS = ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.92)', 'rgba(255,232,150,0.92)', 'rgba(255,214,224,0.92)'];
const SPRINKLES: Sprinkle[] = (() => {
  let seed = 21;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const out: Sprinkle[] = [];
  const count = 22;
  for (let i = 0; i < count; i++) {
    out.push({
      fx: 0.055 + (0.86 * (i + 0.5)) / count + (rnd() - 0.5) * 0.03,
      dy: rnd() * 4.8 - 2.4,
      len: 5 + rnd() * 2.5,
      ang: rnd() * 110 - 55,
      ci: Math.floor(rnd() * SPRINKLE_COLORS.length),
    });
  }
  return out;
})();

/** 加载页：插画底图 + 品牌胶囊 + 标题 + 短横线 + 糖霜进度条 + 阶段文案/百分比气泡 + 版本号 */
function drawLoading(v: Viewport): void {
  const { width: w, height: h } = v;
  const s = Math.max(0.92, Math.min(1.16, w / 390));
  const centerX = w / 2;
  const artH = w * BOOT_ART_RATIO;

  // 1) 插画底图（已加载时）：先用延续渐变铺满全屏，再把插画顶部对齐铺满宽度
  const artImg = images[BOOT_ART_SRC];
  if (artImg) {
    const bg = ctx.createLinearGradient(0, artH, 0, h);
    bg.addColorStop(0, BOOT_ART_BOTTOM);
    bg.addColorStop(1, BOOT_ART_BOTTOM_END);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(artImg, 0, 0, w, artH);
  }

  // 2) 品牌胶囊（BoardGame Hub）：Baloo 2 ExtraBold + 主色圆点
  const brand = LOADING_TEXT.brand;
  setBrand(15 * s);
  const brandW = ctx.measureText(brand).width;
  const dotR = 4.6 * s;
  const gap = 10 * s;
  const padL = 19 * s;
  const padR = 22 * s;
  const pillH = 34 * s;
  const pillW = padL + dotR * 2 + gap + brandW + padR;
  const pillX = centerX - pillW / 2;
  const pillY = Math.max(56 * s, v.safeTop + 6);
  const pillR = pillH / 2;
  // 双层影：硬边贴地影 + 柔和柔光
  ctx.save();
  ctx.shadowColor = alpha('#9C8878', 0.42);
  ctx.shadowBlur = 2 * s;
  ctx.shadowOffsetY = 1.4 * s;
  fillRR(pillX, pillY, pillW, pillH, pillR, theme.surface);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = alpha('#5B4636', 0.1);
  ctx.shadowBlur = 8 * s;
  ctx.shadowOffsetY = 2.2 * s;
  fillRR(pillX, pillY, pillW, pillH, pillR, theme.surface);
  ctx.restore();
  strokeRR(pillX, pillY, pillW, pillH, pillR, mix(theme.textMuted, 22, theme.surface), 1);
  const pillCY = pillY + pillR;
  ctx.beginPath();
  ctx.arc(pillX + padL + dotR, pillCY, dotR, 0, Math.PI * 2);
  ctx.fillStyle = theme.primary;
  ctx.fill();
  setBrand(15 * s);
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, pillX + padL + dotR * 2 + gap, pillCY + 0.3 * s);

  // 3) 标题「动物桌游」：站酷快乐体 42px + 奶油白贴纸描边 + 下偏移软影（逐字排，带字距）
  const titleChars = Array.from(LOADING_TEXT.title);
  const titleSize = 42 * s;
  const tracking = 2.6 * s;
  const titleY = 552 * s;
  const strokeW = 10 * s;
  setCute(titleSize);
  const titleWidths = titleChars.map((c) => ctx.measureText(c).width);
  const titleTotal = titleWidths.reduce((a, b) => a + b, 0) + tracking * (titleChars.length - 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // 3a) 软影（同形状下沉 5px，淡棕）
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = alpha('#966E56', 0.27);
  ctx.fillStyle = alpha('#966E56', 0.27);
  let ttx = centerX - titleTotal / 2;
  for (let i = 0; i < titleChars.length; i++) {
    const cx = ttx + titleWidths[i] / 2;
    ctx.strokeText(titleChars[i], cx, titleY + 5 * s);
    ctx.fillText(titleChars[i], cx, titleY + 5 * s);
    ttx += titleWidths[i] + tracking;
  }
  // 3b) 贴纸描边（先描边再填色：内半边被填色盖住，只留外侧白边）
  ctx.strokeStyle = theme.surface;
  ctx.fillStyle = theme.text;
  ttx = centerX - titleTotal / 2;
  for (let i = 0; i < titleChars.length; i++) {
    const cx = ttx + titleWidths[i] / 2;
    ctx.strokeText(titleChars[i], cx, titleY);
    ctx.fillText(titleChars[i], cx, titleY);
    ttx += titleWidths[i] + tracking;
  }

  // 4) 主色短横线（带一点白色高光）
  const lineX = centerX - 26 * s;
  const lineY = 604 * s;
  fillRR(lineX, lineY, 52 * s, 6 * s, 3 * s, theme.primary);
  fillRR(lineX + 7 * s, lineY + 1.4 * s, 26 * s, 2 * s, 1 * s, alpha('#ffffff', 0.43));

  // 5) 糖霜进度条：白描边贴纸轨道 + 波点底 + 渐变填充 + 糖粒 + 高光 + 猫爪滑块
  const barX = centerX - 113 * s;
  const barY = 646 * s;
  const barW = 226 * s;
  const barH = 16 * s;
  const barR = barH / 2;
  const ring = 2.6 * s;
  // 贴纸白边（外圈）与双层影
  hardShadowRR(barX - ring, barY - ring, barW + ring * 2, barH + ring * 2, barR + ring, 3 * s, alpha('#9C7864', 0.24));
  ctx.save();
  ctx.shadowColor = alpha('#5B4636', 0.14);
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 2.6 * s;
  fillRR(barX - ring, barY - ring, barW + ring * 2, barH + ring * 2, barR + ring, theme.surface);
  ctx.restore();

  // 轨道底色 + 低对比波点
  fillRR(barX, barY, barW, barH, barR, mix(theme.primary, 14, theme.surface));
  ctx.save();
  rrPath(barX, barY, barW, barH, barR);
  ctx.clip();
  ctx.fillStyle = mix(theme.primary, 30, theme.surface);
  for (let gx = barX + 12 * s; gx <= barX + barW - 4 * s; gx += 12 * s) {
    ctx.beginPath();
    ctx.arc(gx, barY + 5 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();
    const gx2 = gx + 6 * s;
    if (gx2 <= barX + barW - 4 * s) {
      ctx.beginPath();
      ctx.arc(gx2, barY + 12 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 填充（0~1）：渐变 + 糖粒 + 高光，全部裁剪在填充圆角内
  const fillW = Math.max(0, Math.min(barW, barW * boot.shown));
  if (fillW > 0.5) {
    ctx.save();
    rrPath(barX, barY, fillW, barH, Math.min(barR, fillW / 2));
    ctx.clip();
    const fg = ctx.createLinearGradient(0, barY, 0, barY + barH);
    fg.addColorStop(0, '#FFB7C4');
    fg.addColorStop(1, theme.primary);
    ctx.fillStyle = fg;
    ctx.fillRect(barX, barY, fillW, barH);
    for (const sp of SPRINKLES) {
      const cx = barX + sp.fx * barW;
      if (cx > barX + fillW - 8 * s) continue;
      drawCapsule(cx, barY + barH / 2 + sp.dy * s, sp.len * s, 2.5 * s, sp.ang, SPRINKLE_COLORS[sp.ci]);
    }
    if (fillW > 8 * s) {
      fillRR(barX + 4 * s, barY + 2 * s, fillW - 8 * s, 4.6 * s, 2.6 * s, alpha('#ffffff', 0.27));
    }
    ctx.restore();
  }

  // 猫爪滑块：白色马卡龙球 + 主色描边 + 高光 + 爪印（1 掌 3 趾），位于填充末端
  const kcx = barX + fillW;
  const kcy = barY + barH / 2;
  const kr = 15 * s;
  // 柔和远景影
  ctx.save();
  ctx.shadowColor = alpha('#5B4636', 0.22);
  ctx.shadowBlur = 12 * s;
  ctx.shadowOffsetY = 4 * s;
  ctx.beginPath();
  ctx.arc(kcx, kcy, kr, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.restore();
  // 贴地影
  ctx.save();
  ctx.shadowColor = alpha('#9C6464', 0.45);
  ctx.shadowBlur = 2.4 * s;
  ctx.shadowOffsetY = 2.6 * s;
  ctx.beginPath();
  ctx.arc(kcx, kcy, kr, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.restore();
  // 球体 + 主色描边
  ctx.beginPath();
  ctx.arc(kcx, kcy, kr, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  // 左上高光
  ctx.save();
  ctx.translate(kcx - kr * 0.37, kcy - kr * 0.48);
  ctx.rotate(-0.6);
  ctx.beginPath();
  ctx.ellipse(0, 0, kr * 0.21, kr * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = alpha('#ffffff', 0.78);
  ctx.fill();
  ctx.restore();
  // 爪印：掌垫 + 三趾
  ctx.fillStyle = theme.primary;
  ctx.beginPath();
  ctx.ellipse(kcx, kcy + 5.2 * s, 5.6 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy, rr] of [[-6.2, -2.6, 2.9], [0, -5.4, 3.1], [6.2, -2.6, 2.9]]) {
    ctx.beginPath();
    ctx.arc(kcx + dx * s, kcy + dy * s, rr * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6) 阶段文案（站酷快乐体）+ 百分比气泡（surface 小胶囊 + 深粉数字）
  const stage = boot.stage;
  const pctText = `${Math.round(boot.shown * 100)}%`;
  const stageSize = 15 * s;
  const pctSize = 12.5 * s;
  setCute(stageSize);
  const stageW = ctx.measureText(stage).width;
  setCute(pctSize);
  const pctW = ctx.measureText(pctText).width;
  const chipPad = 9 * s;
  const chipH = 24 * s;
  const chipGap = 9 * s;
  const chipW = pctW + chipPad * 2;
  const rowTotal = stageW + chipGap + chipW;
  const rowX = centerX - rowTotal / 2;
  const rowY = 706 * s;
  setCute(stageSize);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = mix(theme.text, 42, theme.textMuted);
  ctx.fillText(stage, rowX, rowY);
  const chipX = rowX + stageW + chipGap;
  const chipY = rowY - chipH / 2;
  hardShadowRR(chipX, chipY, chipW, chipH, chipH / 2, 2 * s, alpha('#9C8878', 0.32));
  fillRR(chipX, chipY, chipW, chipH, chipH / 2, theme.surface);
  setCute(pctSize);
  ctx.textAlign = 'center';
  ctx.fillStyle = mix(theme.primary, 82, '#000000');
  ctx.fillText(pctText, chipX + chipW / 2, rowY - 0.6 * s);

  // 7) 底部版本号微字（站酷快乐体）
  setCute(10 * s);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = alpha('#96806E', 0.8);
  ctx.fillText(`v${__APP_VERSION__} · ${__BUILD_TAG__}`, centerX, h - v.safeBottom - 12);
}

/* ========================================================================== *
 * 九、主题演示页（S2）
 *
 * 从大厅左下角主题浮标进入。整页只由主题运行时 theme 驱动，画一组样例：
 *   背景渐变 + 点阵（theme.bgStops / primary）
 *   → 风格胶囊 + 标题（fontDisplay / text）+ tagline
 *   → 封面卡（theme.cover，圆角 radiusLg，阴影 shadow.card，描边 border.card）
 *   → surface 卡片（surface/surfaceAlt/radius/shadow/border + 色板 swatches）
 *   → 主色按钮「切换主题 → 下一个主题」（primary/onPrimary/渐变/硬投影）
 *   → ghost 按钮「回到大厅 · 看整页换肤」。
 * 点「切换主题」→ setTheme + syncThemeBinding + 预加载新主题封面后重绘：
 * 背景渐变、主色、文字色、圆角、封面、标题/文案同时变；返回大厅时大厅也已是新主题。
 * ========================================================================== */

type DemoLayout = {
  padX: number;
  top: number;
  rowH: number;
  coverY: number;
  coverH: number;
  cardY: number;
  cardH: number;
  primaryY: number;
  primaryH: number;
  ghostY: number;
  ghostH: number;
};

function computeDemoLayout(v: Viewport): DemoLayout {
  const padX = 16;
  const top = v.safeTop + 6;
  const rowH = 36;
  const titleBlockH = 90; // 风格胶囊 24 + 6 + 标题 36 + 4 + tagline 20
  const cardH = 158;
  const primaryH = 48;
  const ghostH = 42;
  const versionReserve = 22;
  // 行→标题 14 + 标题→封面 12 + 封面→卡片 14 + 卡片→主按钮 14 + 主按钮→ghost 10 + 底部留白 10
  const gaps = 14 + 12 + 14 + 14 + 10 + 10;
  const fixed = rowH + titleBlockH + cardH + primaryH + ghostH + versionReserve + gaps;
  const avail = v.height - top - v.safeBottom;
  const coverH = Math.max(140, Math.min(220, avail - fixed));
  const coverY = top + rowH + 14 + titleBlockH + 12;
  const cardY = coverY + coverH + 14;
  const primaryY = cardY + cardH + 14;
  const ghostY = primaryY + primaryH + 10;
  return { padX, top, rowH, coverY, coverH, cardY, cardH, primaryY, primaryH, ghostY, ghostH };
}

/** 用 tokens.shadow.* 的解析结果画卡片投影/内描边（CSS box-shadow 的 Canvas 近似） */
function drawTokenShadowCard(x: number, y: number, w: number, h: number, r: number, fill: any, layers: ShadowLayer[]): void {
  // 外层阴影（blur=0 → 硬投影；blur>0 → Canvas 模糊投影）
  for (const l of layers) {
    if (l.inset) continue;
    if (l.blur === 0) {
      fillRR(x + l.x, y + l.y, w, h, r, l.color);
    } else {
      ctx.save();
      ctx.shadowColor = l.color;
      ctx.shadowBlur = l.blur;
      ctx.shadowOffsetX = l.x;
      ctx.shadowOffsetY = l.y;
      fillRR(x, y, w, h, r, fill);
      ctx.restore();
    }
  }
  fillRR(x, y, w, h, r, fill);
  // inset 阴影：CSS 里先写的在上层 → 倒序绘制（后写的先画、先写的压在上面形成细边）
  const insets = layers.filter((l) => l.inset).reverse();
  for (const l of insets) {
    const s = Math.max(1, l.spread || l.blur || 1);
    strokeRR(x + s / 2 + l.x, y + s / 2 + l.y, w - s, h - s, Math.max(0.5, r - s / 2), l.color, s);
  }
}

/** 用 tokens.border.* 的解析结果画描边（支持 solid / dashed / dotted） */
function drawTokenBorder(x: number, y: number, w: number, h: number, r: number, b: BorderSpec): void {
  ctx.save();
  if (b.style === 'dashed') ctx.setLineDash([Math.max(4, b.width * 2.4), Math.max(3, b.width * 2)]);
  else if (b.style === 'dotted') ctx.setLineDash([b.width, b.width * 1.6]);
  strokeRR(x, y, w, h, r, b.color, b.width);
  ctx.restore();
}

/** 单段多行文字（超出行数末尾省略号；用于演示页说明文字） */
function drawWrappedText(text: string, x: number, y: number, maxW: number, lineH: number, maxLines: number): void {
  const chars = Array.from(text);
  let line = '';
  let lineIdx = 0;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      const isLast = lineIdx === maxLines - 1;
      if (isLast) {
        ctx.fillText(ellipsis(test, maxW), x, y + lineIdx * lineH);
        return;
      }
      ctx.fillText(line, x, y + lineIdx * lineH);
      line = ch;
      lineIdx += 1;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + lineIdx * lineH);
}

/** 返回箭头（演示页左上角 ghost 胶囊用） */
function drawBackArrow(cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.35, cy - size * 0.5);
  ctx.lineTo(cx - size * 0.35, cy);
  ctx.lineTo(cx + size * 0.35, cy + size * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawThemeDemo(v: Viewport): void {
  const D = computeDemoLayout(v);
  const w = v.width;
  const padX = D.padX;
  const innerW = w - padX * 2;
  const nextRt = getThemeRuntime(nextThemeId(theme.themeId));

  /* ---- 顶部行：返回大厅 ghost 胶囊 + 右侧「主题演示 · 风格」小标签 ---- */
  const backW = 100;
  const backH = 34;
  drawTokenShadowCard(padX, D.top, backW, backH, backH / 2, theme.surface, theme.shadow.card);
  strokeRR(padX + 0.5, D.top + 0.5, backW - 1, backH - 1, (backH - 1) / 2, mix(theme.textMuted, 26, theme.surface), 1.5);
  drawBackArrow(padX + 17, D.top + backH / 2, 9, theme.text);
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(12.5, 700, theme.fontBody);
  ctx.fillText(t('lobby.back'), padX + 29, D.top + backH / 2 + 0.5);
  addHit(padX - 4, D.top - 4, backW + 8, backH + 8, () => backToLobby());

  const tagText = `主题演示 · ${theme.styleLabel}`;
  setFont(10.5, 700, theme.fontBody);
  const tagW = ctx.measureText(tagText).width + 20;
  const tagH = 26;
  // 右侧为微信胶囊让位（有胶囊时右边界收窄到胶囊左侧 8px，放不下就不画，避免压胶囊）
  const rightEdge = capsuleRight > 0 ? w - 8 - capsuleRight : w - padX;
  const tagX = rightEdge - tagW;
  const tagY = D.top + (backH - tagH) / 2;

  /* ---- 组件库入口胶囊（S3：进入组件画廊） ---- */
  const galText = '组件库';
  setFont(12.5, 700, theme.fontBody);
  const galW = Math.max(78, ctx.measureText(galText).width + 38);
  const galX = padX + backW + 8;
  drawTokenShadowCard(galX, D.top, galW, backH, backH / 2, theme.surface, theme.shadow.card);
  strokeRR(galX + 0.5, D.top + 0.5, galW - 1, backH - 1, (backH - 1) / 2, mix(theme.primary, 34, theme.surface), 1.5);
  ctx.beginPath();
  ctx.arc(galX + 16, D.top + backH / 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = theme.primary;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(galX + 25, D.top + backH / 2 - 4, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.fillStyle = mix(theme.primary, 82, '#000000');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(12.5, 700, theme.fontBody);
  ctx.fillText(ellipsis(galText, galW - 34), galX + 24, D.top + backH / 2 + 0.5);
  addHit(galX, D.top - 4, galW, backH + 8, () => openGallery());

  if (tagX > galX + galW + 6) {
    fillRR(tagX, tagY, tagW, tagH, tagH / 2, mix(theme.primary, 12, theme.surface));
    strokeRR(tagX, tagY, tagW, tagH, tagH / 2, mix(theme.primary, 34, theme.surface), 1.5);
    ctx.fillStyle = mix(theme.primary, 82, '#000000');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(10.5, 700, theme.fontBody);
    ctx.fillText(tagText, tagX + tagW / 2, tagY + tagH / 2 + 0.5);
  }

  /* ---- 标题块：风格胶囊 + 主题名（fontDisplay）+ tagline ---- */
  const blockY = D.top + D.rowH + 14;
  const styleText = `风格 · ${theme.styleLabel}`;
  setFont(10.5, 700, theme.fontBody);
  const styleW = ctx.measureText(styleText).width + 20;
  const styleH = 24;
  fillRR(padX, blockY, styleW, styleH, styleH / 2, theme.surfaceAlt);
  strokeRR(padX, blockY, styleW, styleH, styleH / 2, mix(theme.textMuted, 16, theme.surfaceAlt), 1.5);
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(10.5, 700, theme.fontBody);
  ctx.fillText(styleText, padX + 10, blockY + styleH / 2 + 0.5);

  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(34, 800, theme.fontDisplay);
  ctx.fillText(ellipsis(theme.name, innerW - 8), padX, blockY + 24 + 6 + 20);
  setFont(13.5, 500, theme.fontBody);
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(ellipsis(theme.tagline, innerW), padX, blockY + 24 + 6 + 36 + 4 + 12);

  /* ---- 封面样例：theme.cover + radiusLg + shadow.card + border.card ---- */
  const coverR = theme.radiusLg;
  drawTokenShadowCard(padX, D.coverY, innerW, D.coverH, coverR, theme.surfaceAlt, theme.shadow.card);
  const coverInset = Math.max(2, theme.border.card.width);
  ctx.save();
  rrPath(padX + coverInset, D.coverY + coverInset, innerW - coverInset * 2, D.coverH - coverInset * 2, Math.max(0, coverR - coverInset));
  ctx.clip();
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(padX, D.coverY, innerW, D.coverH);
  // 封面样例：与大厅主卡同一张图/同一种铺法（软萌=当前玩法的水彩面板满铺，其他=pack 封面适配+两侧拉伸）
  const demoArtImg = lobbyUsesArtCover() ? lobbyArtCoverImage() : null;
  drawLobbyCoverPanel(demoArtImg || lobbyCoverImage(), padX, D.coverY, innerW, D.coverH, !!demoArtImg);
  ctx.restore();
  drawTokenBorder(padX, D.coverY, innerW, D.coverH, coverR, theme.border.card);

  // 封面左上角贴纸标签
  const coverBadge = '封面 · 与主页主卡同款';
  setFont(10, 700, theme.fontBody);
  const cbW = ctx.measureText(coverBadge).width + 18;
  const cbH = 22;
  fillRR(padX + 10, D.coverY + 10, cbW, cbH, cbH / 2, theme.primary);
  ctx.fillStyle = theme.onPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(10, 700, theme.fontBody);
  ctx.fillText(coverBadge, padX + 10 + cbW / 2, D.coverY + 10 + cbH / 2 + 0.5);

  /* ---- surface 卡片样例：surface / surfaceAlt / radius / shadow / border / text / textMuted ---- */
  const cardX = padX;
  const cardY = D.cardY;
  const cardR = theme.radiusLg;
  drawTokenShadowCard(cardX, cardY, innerW, D.cardH, cardR, theme.surface, theme.shadow.card);
  drawTokenBorder(cardX, cardY, innerW, D.cardH, cardR, theme.border.card);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(16, 800, theme.fontDisplay);
  ctx.fillStyle = theme.text;
  ctx.fillText(t('lobby.sampleCardTitle'), cardX + 16, cardY + 22);
  ctx.beginPath();
  ctx.arc(cardX + innerW - 20, cardY + 22, 5, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  setFont(12.5, 500, theme.fontBody);
  ctx.fillStyle = theme.textMuted;
  drawWrappedText(t('lobby.sampleCardBody'), cardX + 16, cardY + 48, innerW - 32, 18, 2);

  // tokens 值胶囊：圆角 / 主色 / 字体
  const chipTexts = [`圆角 ${theme.radiusSm}/${theme.radiusMd}/${theme.radiusLg}`, `主色 ${theme.primary}`, `字体 ${theme.styleLabel}`];
  setFont(10, 700, theme.fontBody);
  let cx = cardX + 16;
  const chipY = cardY + 84;
  const chipH = 24;
  ctx.textBaseline = 'middle';
  for (const text of chipTexts) {
    const tw = ctx.measureText(text).width;
    const cw = tw + 16;
    if (cx + cw > cardX + innerW - 14) break;
    const cr = Math.min(theme.radiusSm, chipH / 2);
    fillRR(cx, chipY, cw, chipH, cr, theme.surfaceAlt);
    strokeRR(cx, chipY, cw, chipH, cr, mix(theme.textMuted, 16, theme.surfaceAlt), 1.5, 0);
    ctx.fillStyle = mix(theme.textMuted, 62, theme.text);
    ctx.textAlign = 'center';
    ctx.fillText(text, cx + cw / 2, chipY + chipH / 2 + 0.5);
    cx += cw + 6;
  }

  // 色板 swatches
  const swatches = [theme.primary, theme.onPrimary, theme.accent, theme.success, theme.surfaceAlt, theme.text];
  const swCy = cardY + 128;
  ctx.textAlign = 'left';
  for (let i = 0; i < swatches.length; i++) {
    ctx.beginPath();
    ctx.arc(cardX + 16 + 7 + i * 22, swCy, 7, 0, Math.PI * 2);
    ctx.fillStyle = swatches[i];
    ctx.fill();
    ctx.strokeStyle = alpha(theme.textMuted, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  setFont(9.5, 700, theme.fontBody);
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(t('lobby.tokensLabel'), cardX + 16 + swatches.length * 22 + 6, swCy + 0.5);

  /* ---- 主色按钮「切换主题 → 下一个主题」 ---- */
  const btnX = padX;
  const btnY = D.primaryY;
  const btnW = innerW;
  const btnH = D.primaryH;
  const btnR = btnH / 2;
  hardShadowRR(btnX, btnY, btnW, btnH, btnR, 4, mix(theme.primary, 72, '#000000'));
  ctx.save();
  ctx.shadowColor = alpha(theme.primary, 0.3);
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  const pg = ctx.createLinearGradient(0, btnY, 0, btnY + btnH);
  pg.addColorStop(0, mix(theme.primary, 78, '#ffffff'));
  pg.addColorStop(1, theme.primary);
  fillRR(btnX, btnY, btnW, btnH, btnR, pg);
  ctx.restore();
  ctx.fillStyle = theme.onPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(15, 800, theme.fontBody);
  ctx.fillText(ellipsis(`${t('lobby.switchTheme')} → ${nextRt.name}`, btnW - 36), btnX + btnW / 2, btnY + btnH / 2 + 0.5);
  addHit(btnX, btnY, btnW, btnH + 4, () => toggleThemeInDemo());

  /* ---- ghost 按钮「回到大厅」 ---- */
  const gX = padX;
  const gY = D.ghostY;
  const gW = innerW;
  const gH = D.ghostH;
  const gR = gH / 2;
  hardShadowRR(gX, gY, gW, gH, gR, 3, alpha(theme.textMuted, 0.22));
  fillRR(gX, gY, gW, gH, gR, theme.surface);
  strokeRR(gX, gY, gW, gH, gR, mix(theme.textMuted, 26, theme.surface), 2);
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(13.5, 700, theme.fontBody);
  ctx.fillText(t('lobby.backWide'), gX + gW / 2, gY + gH / 2 + 0.5);
  addHit(gX, gY, gW, gH, () => backToLobby());
}

/* ---------- 演示页交互：切换主题 / 返回大厅（S2） ---------- */

function openThemeDemo(): void {
  if (boot.phase === 'loading') return;
  boot.phase = 'demo';
  render();
}

function backToLobby(): void {
  if (boot.phase === 'loading') return;
  boot.phase = 'lobby';
  render();
}

/**
 * 当前画面需要的图片资源：主题封面 + 当前大厅封面。
 * 软萌主题大厅按当前玩法取预烘焙水彩面板 images/lobby_cover*.jpg（见 lobbyUsesArtCover / LOBBY_ART_COVERS），
 * 并始终带上主推玩法面板 lobby_cover.jpg 作回退（主题浮标猫脸缩略图也用它）；
 * 其他主题 / 其他玩法按需加载其 pack 封面（品牌封面只在选中该玩法时加载）。
 */
function themeAssetSources(): string[] {
  const out: string[] = [theme.cover];
  const add = (s: string) => {
    if (s && out.indexOf(s) < 0) out.push(s);
  };
  if (lobbyUsesArtCover()) {
    add(lobbyArtCoverSrc());
    add(LOBBY_COVER_SRC);
  } else if (selectedGame && selectedGame.cover) {
    add(selectedGame.cover);
  }
  return out;
}

/**
 * 切换主题：运行时 setTheme → 同步绘制绑定 → 预加载新主题封面 → 重绘。
 * 先立即重绘（颜色/圆角/标题/文案立刻变，未就绪的封面用 surfaceAlt 占位），封面加载完再重绘一次；
 * 未知主题 / 缺 key 由运行时回退默认主题并告警，不会白屏或裂图。
 */
function switchThemeTo(themeId: string): void {
  const rt = setTheme(themeId);
  // 主题偏好随账号同步云端（与昵称/头像同一份资料；换设备登录也能恢复上次选的主题）
  updateProfile({ theme: rt.themeId });
  syncThemeBinding();
  const sources = themeAssetSources();
  preloadImages(sources, () => {
    if (boot.phase !== 'loading') render();
  });
  // S5：对局屏内换主题 → 通知分包渲染器换皮（预加载该主题的分包图片，就绪后再重绘一次）
  if (boot.phase === 'game' && gameRenderer) {
    const r = gameRenderer;
    r.onThemeChanged(theme.themeId);
    render();
    r.ready().then(() => {
      if (boot.phase === 'game' && gameRenderer === r) render();
    });
    return;
  }
  render();
}

function toggleThemeInDemo(): void {
  switchThemeTo(nextThemeId(theme.themeId));
}

/**
 * 启动时按「账号里记住的主题」补齐主题偏好（initProfile 完成后调用一次）：
 *  - 本机没存过主题（新设备 / 清过缓存），但账号云端记着主题 → 直接换成云端那个主题；
 *  - 本机选过主题但账号资料里还是空/旧值（旧版本升级上来）→ 把本机选择推到账号云端。
 * 本机已有主题时以本机为准（与昵称/头像「本机优先并回推云端」同一套策略）。
 */
function applyProfileTheme(): void {
  const localTheme = loadStoredThemeId();
  const savedTheme = getProfile().theme;
  if (!localTheme && savedTheme && listThemes().some((x) => x.themeId === savedTheme)) {
    switchThemeTo(savedTheme);
  } else if (localTheme && savedTheme !== localTheme) {
    updateProfile({ theme: localTheme });
  }
}

/* ========================================================================== *
 * S3：组件画廊接入（Canvas 组件库 + ScreenRouter 页面栈）
 * ========================================================================== */

/** 组件按压态（组件库写、UiEnv 读） */
const uiPressed: { pressedId: string | null } = { pressedId: null };
/** 顶部右侧为微信胶囊让出的宽度（logical px；无胶囊/取不到时为 0） */
let capsuleRight = 0;

function readCapsuleRight(v: Viewport): number {
  if (typeof wx.getMenuButtonBoundingClientRect !== 'function') return 0;
  try {
    const rect = wx.getMenuButtonBoundingClientRect();
    if (rect && typeof rect.left === 'number' && rect.left > 0 && rect.left < v.width) {
      return Math.max(0, v.width - rect.left) + 8;
    }
  } catch (e) {
    // 忽略：按无胶囊处理
  }
  return 0;
}

let galleryScreen: Screen | null = null;
let galleryTimer: any = 0;
let galleryLastTick = 0;

const galleryRouter = new ScreenRouter(() => {
  // 页面栈空 = 退出画廊，回到主题演示页
  if (boot.phase === 'gallery' && galleryRouter.depth === 0) exitGallery();
});

const galleryHost: GalleryHost = {
  pressed: uiPressed,
  getTheme: () => theme,
  getImages: () => images,
  getCapsuleRight: () => capsuleRight,
  switchTheme: () => switchThemeTo(nextThemeId(theme.themeId)),
  close: () => {
    if (galleryRouter.depth > 0) galleryRouter.reset();
    if (boot.phase === 'gallery') exitGallery();
  },
  showKeyboard: (opts) => {
    try {
      if (typeof wx.showKeyboard === 'function') wx.showKeyboard(opts);
    } catch (e) {
      console.warn('[minigame] wx.showKeyboard 调用失败', e);
    }
  },
  hideKeyboard: () => {
    try {
      if (typeof wx.hideKeyboard === 'function') wx.hideKeyboard();
    } catch (e) {
      // 忽略：预览/基础库无键盘能力时静默
    }
  },
  requestRender: () => {
    if (boot.phase === 'gallery') render(Date.now());
  },
};

/** 为组件库构建一帧的绘制环境（UiEnv）：视口安全区、胶囊让位、主题调色板、字体、热区收集、裁剪/平移 */
function makeUiEnv(now: number): UiEnv {
  const v = view;
  const c = ctx;
  const env: UiEnv = {
    ctx: c,
    w: v.width,
    h: v.height,
    dpr: v.dpr,
    safeTop: v.safeTop,
    safeBottom: v.safeBottom,
    capsuleRight,
    theme,
    P: getUiPalette(theme),
    k: v.dpr,
    now,
    pressedId: uiPressed.pressedId,
    hits: [],
    ox: 0,
    oy: 0,
    addHit(id, x, y, w, h, action) {
      env.hits.push({ id, x: x + env.ox, y: y + env.oy, w, h, action });
    },
    setFont(size, weight, kind) {
      if (kind === 'display' && hasCustomCute) {
        setCute(size);
        return;
      }
      setFont(size, weight, kind === 'display' ? theme.fontDisplay : theme.fontBody);
    },
    measure(text) {
      return c.measureText(text).width;
    },
    clipRR(x, y, w, h, r, fn) {
      c.save();
      rrPathOn(c, x, y, w, h, r);
      c.clip();
      try {
        fn();
      } finally {
        c.restore();
      }
    },
    translate(ox, oy, fn) {
      c.save();
      c.translate(ox, oy);
      env.ox += ox;
      env.oy += oy;
      try {
        fn();
      } finally {
        env.ox -= ox;
        env.oy -= oy;
        c.restore();
      }
    },
    withOffset(ox, oy, fn) {
      env.ox += ox;
      env.oy += oy;
      try {
        fn();
      } finally {
        env.ox -= ox;
        env.oy -= oy;
      }
    },
  };
  return env;
}

function openGallery(): void {
  if (boot.phase === 'loading') return;
  if (!galleryScreen) galleryScreen = createGalleryScreen(galleryHost, galleryRouter);
  galleryRouter.reset();
  boot.phase = 'gallery';
  uiPressed.pressedId = null;
  galleryRouter.push(galleryScreen);
  galleryLastTick = 0;
  render();
  scheduleGalleryTick();
}

function exitGallery(): void {
  uiPressed.pressedId = null;
  if (galleryTimer) {
    clearTimeout(galleryTimer);
    galleryTimer = 0;
  }
  galleryLastTick = 0;
  try {
    if (typeof wx.hideKeyboard === 'function') wx.hideKeyboard();
  } catch (e) {
    // 忽略
  }
  boot.phase = 'demo';
  render();
}

/** 画廊动画循环：每帧 update（惯性 / 弹层缓动 / Toast 计时）+ 重绘；离开画廊自动停止 */
function scheduleGalleryTick(): void {
  if (galleryTimer) return;
  galleryTimer = setTimeout(galleryTick, 16);
}

function galleryTick(): void {
  galleryTimer = 0;
  if (boot.phase !== 'gallery') {
    galleryLastTick = 0;
    return;
  }
  const now = Date.now();
  const dt = galleryLastTick ? Math.min(48, now - galleryLastTick) : 16;
  galleryLastTick = now;
  if (galleryRouter.depth > 0) {
    galleryRouter.update(dt);
    render(now);
  }
  scheduleGalleryTick();
}

/* ========================================================================== *
 * S5：玩法分包加载（加载遮罩 / 失败重试）与对局屏（GameShell + 分包渲染器）
 * ========================================================================== */

type GameLaunch = {
  gameId: string;
  subpackage: string;
  root: string;
  entry?: string;
  title: string;
  stage: 'loading' | 'error';
  percent: number;
  errorCode: string;
  token: number;
};

/** 正在加载/加载失败的分包（叠在大厅之上的进度遮罩；成功进入对局屏后清空） */
let gameLaunch: GameLaunch | null = null;
/** 当前对局屏渲染器（分包模块创建；返回大厅时释放） */
let gameRenderer: GameRendererInstance | null = null;
/** 每次发起/取消加载自增，防止过期回调落地 */
let gameToken = 0;
/** 分包宿主（单例，供当前对局屏渲染器回调主包能力） */
let gameHost: GameMountHost | null = null;
/** 对局屏重绘是否已排入下一帧（把同一帧内多次 requestRender 合并成一次整屏绘制） */
let gameRenderQueued = false;

/** 对局屏重绘调度：优先 requestAnimationFrame，环境不支持时退回 16ms 定时器 */
function scheduleGameRender(): void {
  if (gameRenderQueued) return;
  gameRenderQueued = true;
  const fire = (): void => {
    gameRenderQueued = false;
    if (boot.phase === 'game') render();
  };
  const g: any = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
  const raf = g && typeof g.requestAnimationFrame === 'function' ? g.requestAnimationFrame.bind(g) : null;
  if (raf) raf(fire);
  else setTimeout(fire, 16);
}

/** S23 返工：联机对局奖励（和真人打完一局 +1 奶油星/银蛇币，每天最多 10 个） ---------------------------- */

const PLAY_AWARD_KEY = 'bgh.playAwarded.v1';
/** 已发过币的对局 key（`房号:开局时间戳`），防止同一局在多次 sync / 重进时重复领 */
let playAwardedGames: string[] = (() => {
  try {
    const raw = typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function' ? wx.getStorageSync(PLAY_AWARD_KEY) : '';
    const arr = raw ? JSON.parse(String(raw)) : [];
    return Array.isArray(arr) ? arr.filter((x: unknown) => typeof x === 'string').slice(-60) : [];
  } catch (e) {
    return [];
  }
})();
/** 本局联机对局拿到的奖励提示：回到大厅时用 success toast 告诉玩家 */
let pendingPlayCoinToast = '';

function savePlayAwardedGames(): void {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(PLAY_AWARD_KEY, JSON.stringify(playAwardedGames.slice(-60)));
    }
  } catch (e) {
    // 忽略：本机存储失败不影响发奖
  }
}

/**
 * 看一次云函数返回：房间里已结束（ended）且这一局有 ≥2 位真人（自己必须是真人）→ 发 1 个币。
 * 同一局（房号 + startedAt）只发一次；每天最多 10 个（applyPlayReward 内部按本地日期封顶）。
 */
function maybeAwardPlayCoin(res: any): void {
  const decision = decidePlayAward(res, playAwardedGames, getProfile().wallet, todayKey());
  if (!decision) return;
  playAwardedGames.push(decision.key);
  savePlayAwardedGames();
  if ('capped' in decision) return; // 今天已经拿满 10 个
  updateProfile({ wallet: decision.wallet });
  const cur = currencyName(theme.themeId);
  pendingPlayCoinToast = t('lobby.playCoinToast', { currency: cur });
  console.log('[playCoin] 和真人打完一局，奖励 +1', cur, '今日', decision.todayCount);
}

function gameLoadErrorText(code: string): string {
  if (code === 'TIMEOUT') return '加载等得有点久，检查网络后再试一次吧';
  if (code === 'UNSUPPORTED') return '当前微信版本不支持分包加载，升级微信后再试';
  if (code === 'NOT_REGISTERED') return '玩法内容没有注册成功，再试一次吧';
  return '玩法内容没有加载成功，检查网络后再试一次吧';
}

function getGameHost(): GameMountHost {
  if (gameHost) return gameHost;
  gameHost = {
    getCtx: () => ctx,
    getViewport: () => ({ ...view }),
    getProfile: () => {
      const p = currentProfile();
      return { nickname: p.nickname || '', avatar: p.avatar || '' };
    },
    getThemeId: () => theme.themeId,
    getUi: () => ({ P: getUiPalette(theme), theme }),
    requestRender: () => {
      if (boot.phase === 'game') scheduleGameRender();
    },
    exitToLobby: (toast?: string) => exitGameToLobby(toast),
    switchTheme: () => switchThemeTo(nextThemeId(theme.themeId)),
    createImage: () => wx.createImage(),
    // S6 返工：对局内键盘（聊天输入）；输入值由下方 onKeyboardInput/Confirm/Complete 转发给当前渲染器
    showKeyboard: (opts) => {
      kbOwner = 'game';
      showWxKeyboard({ ...(opts || {}) });
    },
    hideKeyboard: () => {
      if (kbOwner === 'game') kbOwner = null;
      hideWxKeyboard();
    },
    // S7：云房间调用（createRoom/joinRoom/sync/move 等）；主包统一走 callGameCloud
    // S23 返工：每次收到房间快照都检查「和真人打完一局」的奖励币
    callCloud: (action, payload, timeoutMs) =>
      callGameCloud(action, payload || {}, timeoutMs || 6000).then((res) => {
        try {
          maybeAwardPlayCoin(res);
        } catch (e) {
          console.warn('[playCoin] 发奖检查失败', e);
        }
        return res;
      }),
    // S7：本次启动上下文（单机 or 云房间联机）
    getLaunchContext: () => gameLaunchCtx,
    // S7：复制文本到剪贴板（房间页复制房号）
    copyText: (text) => {
      try {
        const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
        if (w && typeof w.setClipboardData === 'function') {
          w.setClipboardData({ data: String(text || '') });
          return true;
        }
      } catch (e) {
        // 忽略：无剪贴板能力
      }
      return false;
    },
    // S11：顶部右侧胶囊让位宽度（设计 px，供整屏分包自行避让右上角胶囊）
    getCapsuleRightDesign: () => {
      if (capsuleRight <= 0) return 0;
      const s = Math.min(view.width / 390, view.height / 844);
      return s > 0 ? capsuleRight / s : 0;
    },
    // S6 返工：邀请好友（优先微信原生分享；不支持时复制邀请口令；预览壳两者皆无则返回 none）
    shareInvite: (opts) => {
      const title = (opts && opts.title) || '来和我一起玩桌游吧！';
      const query = (opts && opts.query) || '';
      try {
        const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
        if (w && typeof w.shareAppMessage === 'function') {
          w.shareAppMessage({ title, query });
          return 'share';
        }
      } catch (e) {
        // 分享失败时继续尝试复制口令
      }
      try {
        const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
        if (w && typeof w.setClipboardData === 'function') {
          w.setClipboardData({ data: `${title}${query ? ' ' + query : ''}` });
          return 'copied';
        }
      } catch (e) {
        // 忽略：无剪贴板能力
      }
      return 'none';
    },
  };
  return gameHost;
}

/** S7：玩法分包启动上下文（solo=单机准备页；online=云房间联机） */
let gameLaunchCtx: GameLaunchContext = { mode: 'solo' };

/** 大厅主卡片「开一局」/ 房间联机：按注册表加载对应玩法分包（带进度遮罩；失败可重试） */
function startGameLaunch(gameId: string, ctx: GameLaunchContext = { mode: 'solo' }): void {
  const entry = getGameEntry(gameId);
  if (!entry || !isGamePlayable(gameId) || !entry.subpackage || !entry.root) {
    showLobbyToast(t('lobby.createSoon'), 'info');
    return;
  }
  if (boot.phase !== 'lobby') return;
  // 先收起房号键盘（避免遮罩下键盘残留）
  if (roomInputFocused || kbOwner) {
    roomInputFocused = false;
    kbOwner = null;
    hideWxKeyboard();
  }
  const title = (theme.games.find((g) => g.gameId === gameId) || selectedGame).title || '';
  const token = ++gameToken;
  gameLaunchCtx = ctx;
  gameLaunch = {
    gameId,
    subpackage: entry.subpackage,
    root: entry.root,
    entry: entry.entry,
    title,
    stage: 'loading',
    percent: 0,
    errorCode: '',
    token,
  };
  render();

  loadGameSubpackage(
    { gameId, subpackage: entry.subpackage, root: entry.root, entry: entry.entry },
    {
      onProgress: (p) => {
        if (!gameLaunch || gameLaunch.token !== token) return;
        const next = Math.max(gameLaunch.percent, Math.min(100, Math.round(p)));
        if (next !== gameLaunch.percent) {
          gameLaunch.percent = next;
          render();
        }
      },
    },
  )
    .then((mod) => {
      if (!gameLaunch || gameLaunch.token !== token) return;
      if (boot.phase !== 'lobby') {
        gameLaunch = null;
        return;
      }
      if (gameRenderer && gameRenderer.dispose) gameRenderer.dispose();
      gameLaunchCtx = ctx;
      const renderer = mod.create(getGameHost());
      gameRenderer = renderer;
      gameLaunch = null;
      boot.phase = 'game';
      render();
      renderer
        .ready()
        .then(() => {
          if (boot.phase === 'game' && gameRenderer === renderer) render();
        })
        .catch(() => {
          /* ready 内部超时兜底，不会 reject */
        });
    })
    .catch((err: any) => {
      if (!gameLaunch || gameLaunch.token !== token) return;
      gameLaunch.stage = 'error';
      gameLaunch.errorCode = String((err && err.message) || err || 'FAIL');
      render();
    });
}

/** 返回大厅：释放对局渲染器，作废未完成的分包加载（toast：回到大厅后提示，如房间已解散） */
function exitGameToLobby(toast?: string): void {
  gameToken += 1;
  gameLaunch = null;
  gameLaunchCtx = { mode: 'solo' };
  if (kbOwner === 'game') {
    kbOwner = null;
    hideWxKeyboard();
  }
  if (gameRenderer && gameRenderer.dispose) gameRenderer.dispose();
  gameRenderer = null;
  if (boot.phase === 'game') {
    boot.phase = 'lobby';
    render();
    if (toast) showLobbyToast(toast, 'error');
    else if (pendingPlayCoinToast) showLobbyToast(pendingPlayCoinToast, 'success');
  }
  pendingPlayCoinToast = '';
}

/** 对局屏：整屏主题底（分包桌面图 cover 或主题渐变）+ GameShell（含分包渲染器槽位）+ 只读演示条 */
function renderGame(v: Viewport, now: number): void {
  const renderer = gameRenderer;
  if (!renderer) return;
  const P = getUiPalette(theme);
  const model = renderer.getShellModel();
  const layout = computeGameShellLayout(v, {
    hasBanner: !!model.banner,
    playersCount: model.players.length,
    bottomHeight: model.bottomHeight,
    demoBar: !!renderer.getDemoBar,
  });
  const f = layout.frame;
  uiK = f.s * (v.dpr || 1);

  // 背景（逻辑像素整屏，不受设计框缩放限制）
  if (model.background) {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, v.width, v.height);
    drawCover(model.background, 0, 0, v.width, v.height);
  } else {
    const g = ctx.createLinearGradient(0, 0, v.width * 0.42, v.height);
    for (const stop of theme.bgStops) g.addColorStop(stop.at, stop.color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.width, v.height);
  }

  ctx.save();
  ctx.translate(f.ox, f.oy);
  ctx.scale(f.s, f.s);
  const env: GameShellEnv = {
    ctx,
    P,
    theme,
    k: uiK,
    now,
    capsuleRightDesign: capsuleRight / f.s,
    setDisplay: (size: number) => {
      if (hasCustomCute) setCute(size);
      else setFont(size, 700, theme.fontDisplay);
    },
    setBody: (size: number, weight: number) => setFont(size, weight, theme.fontBody),
    addHitDesign: (x: number, y: number, w: number, h: number, action: () => void) => {
      addHit(f.ox + (x - 4) * f.s, f.oy + (y - 4) * f.s, (w + 8) * f.s, (h + 8) * f.s, action);
    },
    exitToLobby: () => exitGameToLobby(),
    host: getGameHost(),
  };
  if (renderer.isFullScreen && renderer.isFullScreen()) {
    // S6 返工：整屏自定义页面（结算前准备页等）不走 GameShell，直接由分包绘制整屏
    if (renderer.renderScreen) renderer.renderScreen(makeGameSlotApi(env, layout));
  } else {
    drawGameShell(env, layout, model, renderer);
    if (renderer.getDemoBar) {
      const demo = renderer.getDemoBar();
      if (demo) drawGameDemoBar(env, layout, demo);
    }
    if (renderer.renderOverlay) renderer.renderOverlay(makeGameSlotApi(env, layout));
  }
  ctx.restore();
  uiK = 1;
}

/** 分包加载遮罩（叠在大厅之上，逻辑像素）：进度中 / 失败重试 */
function drawGameLaunchOverlay(now: number): void {
  const g = gameLaunch;
  if (!g) return;
  const P = getUiPalette(theme);
  // 整屏拦截点击（先登记：后登记的遮罩按钮/卡片热区优先命中；大厅底层控件全部失效）
  addHit(0, 0, view.width, view.height, () => {});
  const loading = g.stage === 'loading';
  const info: GameLoaderInfo = {
    title: g.title || '玩法',
    stage: loading ? (g.percent >= 100 ? '马上就好，准备开局啦…' : '正在加载玩法内容…') : '',
    percent: g.percent,
    kind: loading ? 'loading' : 'error',
    errorText: loading ? undefined : gameLoadErrorText(g.errorCode),
    retryLabel: '重试',
    backLabel: '返回大厅',
  };
  const env: any = { ctx, w: view.width, h: view.height, P, k: view.dpr || 1, now };
  env.setDisplay = (size: number) => {
    if (hasCustomCute) setCute(size);
    else setFont(size, 700, theme.fontDisplay);
  };
  drawGameLoader(env, info, (x, y, w, h, action) => addHit(x, y, w, h, action), {
    onRetry: () => {
      if (gameLaunch) startGameLaunch(gameLaunch.gameId);
    },
    onBack: () => {
      gameToken += 1;
      gameLaunch = null;
      render();
    },
  });
}

function render(now: number = Date.now()): void {
  if (!ctx) return;
  const v = view;
  clearHits();
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  ctx.clearRect(0, 0, v.width, v.height);
  if (boot.phase === 'loading') {
    drawBackground(v);
    drawLoading(v);
  } else if (boot.phase === 'gallery') {
    // 组件画廊：背景/安全区/组件全部由 src/platform 组件库按当前主题渲染
    const env = makeUiEnv(now);
    galleryRouter.render(env);
  } else if (boot.phase === 'demo') {
    drawBackground(v);
    drawThemeDemo(v);
    drawVersion(v);
  } else if (boot.phase === 'game') {
    // S5：对局屏（GameShell + 分包渲染器 + 只读演示条）
    renderGame(v, now);
  } else {
    // 大厅：奶油可爱风自带背景（奶油渐变 / 柔光色斑 / 糖粒），不再叠 drawBackground
    renderLobby(v);
    drawVersion(v);
    // S4：主题面板 / 我的资料面板 / Toast 由组件库画在顶层（随当前主题换肤）
    if (sheets && sheets.visible()) {
      const env = makeUiEnv(now);
      sheets.render(env);
    }
    // S5：玩法分包加载遮罩（进度 / 失败重试）叠在大厅最上层
    if (gameLaunch) drawGameLaunchOverlay(now);
  }
}

/* ---------- 启动流程：加载进度条 → 资产就绪 → 主页 ---------- */

/** 预加载封面图；无论成功失败都会逐个回报，全部结束（或超时兜底）才回调 onAll */
function preloadBootImages(onOne: (loaded: number, total: number) => void, onAll: () => void): void {
  // 加载页插画底图先于大厅封面：艺术字/进度条由 Canvas 绘制，插画就绪后立即出现
  // S2 返工：软萌主题大厅封面为预烘焙水彩面板 lobby_cover.jpg，经典主题用其 pack 封面
  const sources: string[] = [];
  const lobbySrc = lobbyUsesArtCover() ? LOBBY_COVER_SRC : selectedGame.cover;
  const avatar = avatarSrc(getProfile().avatar);
  for (const src of [BOOT_ART_SRC, theme.cover, lobbySrc, avatar]) {
    if (src && sources.indexOf(src) < 0) sources.push(src);
  }
  let loaded = 0;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onAll();
  };
  const watchdog = setTimeout(finish, 4000);
  for (const src of sources) {
    const img = wx.createImage();
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) images[src] = img;
      loaded += 1;
      onOne(loaded, sources.length);
      if (loaded >= sources.length) {
        clearTimeout(watchdog);
        finish();
      }
    };
    img.onload = () => settle(true);
    img.onerror = (e: any) => {
      console.warn('[minigame] 封面加载失败', src, e && e.errMsg ? e.errMsg : '');
      settle(false);
    };
    img.src = src;
  }
}

/** 预加载缺失的图片（切换主题时用）；全部成功/失败或超时后回调 onAll，已加载过的直接跳过 */
function preloadImages(sources: string[], onAll: () => void, timeoutMs = 4000): void {
  const missing = sources.filter((src) => !!src && !images[src]);
  if (!missing.length) {
    onAll();
    return;
  }
  let loaded = 0;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onAll();
  };
  const watchdog = setTimeout(finish, timeoutMs);
  for (const src of missing) {
    const img = wx.createImage();
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) images[src] = img;
      loaded += 1;
      if (loaded >= missing.length) {
        clearTimeout(watchdog);
        finish();
      }
    };
    img.onload = () => settle(true);
    img.onerror = (e: any) => {
      console.warn('[minigame] 图片加载失败', src, e && e.errMsg ? e.errMsg : '');
      settle(false);
    };
    img.src = src;
  }
}

function enterLobby(): void {
  boot.phase = 'lobby';
  render();
  // S7：大厅就绪后处理分享房号 / 未完成房间恢复
  maybeAutoEnterRoom();
}

/** 进度缓动循环：进度条平滑走，target=1 且走满后才进入大厅 */
function tickBoot(): void {
  if (boot.phase !== 'loading') return;
  boot.shown += (boot.target - boot.shown) * 0.16;
  if (boot.target >= 1 && boot.shown >= 0.995) {
    boot.shown = 1;
    render();
    // 让 100% 停留一小拍再进入主页
    setTimeout(enterLobby, 140);
    return;
  }
  render();
  setTimeout(tickBoot, 16);
}

function startBoot(): void {
  boot.phase = 'loading';
  boot.shown = 0;
  boot.target = 0.06;
  boot.stage = '小厨师正在系围裙…';
  boot.startedAt = Date.now();
  render();
  tickBoot();

  setTimeout(() => {
    setBootTarget(0.2, '喵喵厨师正在挑选食谱…');
    // S4「初始化」阶段：静默读/建用户资料（云函数 getOrCreateProfile；云不可用/超时自动本机模式）
    initProfile(1400).then(() => {
      // 主题偏好：账号里记住的主题 → 恢复（换设备/清缓存后登录仍是上次选的主题）
      applyProfileTheme();
      // S7：静默探测是否有未完成云房间 / 启动参数带来的房号（不阻塞加载）
      probeResumeRoom();
      setBootTarget(0.3, '喵喵厨师正在烹饪美味…');
      preloadBootImages(
        (loaded, total) => setBootTarget(0.3 + 0.55 * (loaded / total), '喵喵厨师正在烹饪美味…'),
        () => {
          setBootTarget(0.88, '正在摆盘装饰…');
          setTimeout(() => setBootTarget(1, '马上就好，热腾腾上桌啦…'), 70);
        },
      );
    });
  }, 70);
}

function applyCanvasSize(): void {
  view = readViewport();
  capsuleRight = readCapsuleRight(view);
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
  render();
}

function bootstrap(): void {
  loadBootFonts();
  view = readViewport();
  capsuleRight = readCapsuleRight(view);
  canvas = wx.createCanvas();
  ctx = canvas.getContext('2d');
  sheets = createLobbySheets(makeLobbySheetsHost());
  applyCanvasSize();
  startBoot();

  // S9 返工：热启动/后台切回时（好友在聊天里点开邀请卡片）读取本次进入带来的房号并自动进房
  if (typeof wx.onShow === 'function') {
    wx.onShow((res: any) => {
      let code = extractRoomCode(res && res.query);
      if (!code) {
        try {
          const w: any = typeof wx !== 'undefined' ? (wx as any) : null;
          const enter = w && typeof w.getEnterOptionsSync === 'function' ? w.getEnterOptionsSync() : null;
          code = extractRoomCode(enter && enter.query);
        } catch (e) {
          code = '';
        }
      }
      if (!code) return;
      if (boot.phase === 'loading' || boot.phase === 'gallery') {
        pendingRoomJoin = code;
        return;
      }
      handleIncomingRoomCode(code);
    });
  }

  // 窗口尺寸变化（PC 端拖拽 / 平板旋转）时重新适配
  if (typeof wx.onWindowResize === 'function') {
    wx.onWindowResize(() => applyCanvasSize());
  }

  const readTouch = (e: any): { x: number; y: number } | null => {
    const t = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]);
    if (!t) return null;
    return { x: Number(t.clientX), y: Number(t.clientY) };
  };

  /** 弹层打开时，指针事件全部交给弹层状态机 */
  const sheetOpen = (): boolean => !!sheets && sheets.isOpen();

  // 触摸：
  //   gallery → 组件库指针状态机；lobby → 弹层状态机 / 大厅点按（抬起时命中）与玩法胶囊横滑；
  //   demo 等 → 原有按下即命中热区
  if (typeof wx.onTouchStart === 'function') {
    wx.onTouchStart((e: any) => {
      const p = readTouch(e);
      if (!p) return;
      if (boot.phase === 'gallery') {
        galleryRouter.pointerDown(p.x, p.y);
        render();
        return;
      }
      if (boot.phase === 'lobby') {
        if (sheetOpen()) {
          sheets!.pointerDown(p.x, p.y);
          render();
          return;
        }
        const L = computeLobbyFrame(view);
        const dx = (p.x - L.ox) / L.s;
        const dy = (p.y - L.oy) / L.s;
        // 点别处先收起房号键盘（点输入框自身除外，避免键盘闪一下又弹出）
        const inRoomInput = dx >= 10 && dx <= 296 && dy >= 118 && dy <= 168;
        if (roomInputFocused && !inRoomInput) {
          roomInputFocused = false;
          if (kbOwner === 'room') kbOwner = null;
          hideWxKeyboard();
        }
        lobbyTouch = {
          x: p.x,
          y: p.y,
          dx,
          dy,
          moved: false,
          picker: dx >= PICKER_RECT.x && dx <= PICKER_RECT.x + PICKER_RECT.w && dy >= PICKER_RECT.y && dy <= PICKER_RECT.y + PICKER_RECT.h,
          fired: false,
        };
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onPointerDown) gameRenderer.onPointerDown(p.x, p.y);
        handleTap(p.x, p.y);
        return;
      }
      handleTap(p.x, p.y);
    });
  }
  if (typeof wx.onTouchMove === 'function') {
    wx.onTouchMove((e: any) => {
      const p = readTouch(e);
      if (!p) return;
      if (boot.phase === 'gallery') {
        galleryRouter.pointerMove(p.x, p.y);
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onPointerMove) gameRenderer.onPointerMove(p.x, p.y);
        return;
      }
      if (boot.phase === 'lobby') {
        if (sheetOpen()) {
          sheets!.pointerMove(p.x, p.y);
          render();
          return;
        }
        const lt = lobbyTouch;
        if (!lt) return;
        if (!lt.moved && Math.hypot(p.x - lt.x, p.y - lt.y) > 8) lt.moved = true;
        if (gameLaunch) return; // 分包加载遮罩显示中：不做玩法横滑
        if (lt.picker && !lt.fired) {
          const L = computeLobbyFrame(view);
          const mx = (p.x - L.ox) / L.s - lt.dx;
          const my = (p.y - L.oy) / L.s - lt.dy;
          if (Math.abs(mx) > 26 && Math.abs(mx) > Math.abs(my)) {
            lt.fired = true;
            cycleLobbyGame(mx < 0 ? 1 : -1);
          }
        }
      }
    });
  }
  if (typeof wx.onTouchEnd === 'function') {
    wx.onTouchEnd((e: any) => {
      const p = readTouch(e);
      if (boot.phase === 'gallery') {
        galleryRouter.pointerUp(p ? p.x : 0, p ? p.y : 0);
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onPointerUp) gameRenderer.onPointerUp(p ? p.x : 0, p ? p.y : 0);
        return;
      }
      if (boot.phase === 'lobby') {
        if (sheetOpen()) {
          sheets!.pointerUp(p ? p.x : 0, p ? p.y : 0);
          render();
          return;
        }
        const lt = lobbyTouch;
        lobbyTouch = null;
        if (!lt) return;
        if (!lt.moved && !lt.fired) {
          handleTap(p ? p.x : lt.x, p ? p.y : lt.y);
        }
      }
    });
  }
  if (typeof wx.onTouchCancel === 'function') {
    wx.onTouchCancel(() => {
      if (boot.phase === 'gallery') {
        galleryRouter.pointerCancel();
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onPointerCancel) gameRenderer.onPointerCancel();
        return;
      }
      if (boot.phase === 'lobby') {
        lobbyTouch = null;
        if (sheetOpen()) {
          sheets!.pointerCancel();
          render();
        }
      }
    });
  }

  // 键盘事件（wx.showKeyboard 后的输入 / 确认 / 收起；按当前键盘归属分发）
  if (typeof wx.onKeyboardInput === 'function') {
    wx.onKeyboardInput((e: any) => {
      const value = String(e && e.value != null ? e.value : '');
      if (boot.phase === 'gallery') {
        galleryRouter.keyInput(value);
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onKeyboardInput) gameRenderer.onKeyboardInput(value);
        render();
        return;
      }
      if (boot.phase !== 'lobby') return;
      if (kbOwner === 'profile' && sheets) {
        sheets.keyInput(value);
        render();
        return;
      }
      if (kbOwner === 'room' && roomInputFocused) {
        roomInput = value.replace(/\D/g, '').slice(0, 6);
        render();
      }
    });
  }
  if (typeof wx.onKeyboardConfirm === 'function') {
    wx.onKeyboardConfirm((e: any) => {
      const value = String(e && e.value != null ? e.value : '');
      if (boot.phase === 'gallery') {
        galleryRouter.keyConfirm(value);
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onKeyboardConfirm) gameRenderer.onKeyboardConfirm(value);
        render();
        return;
      }
      if (boot.phase !== 'lobby') return;
      if (kbOwner === 'profile' && sheets) {
        sheets.keyConfirm(value);
        render();
        return;
      }
      if (kbOwner === 'room') {
        roomInput = value.replace(/\D/g, '').slice(0, 6);
        roomInputFocused = false;
        kbOwner = null;
        hideWxKeyboard();
        render();
      }
    });
  }
  if (typeof wx.onKeyboardComplete === 'function') {
    wx.onKeyboardComplete(() => {
      if (boot.phase === 'gallery') {
        galleryRouter.keyComplete();
        render();
        return;
      }
      if (boot.phase === 'game' && gameRenderer) {
        if (gameRenderer.onKeyboardComplete) gameRenderer.onKeyboardComplete();
        render();
        return;
      }
      if (boot.phase !== 'lobby') return;
      if (kbOwner === 'profile' && sheets) {
        sheets.keyComplete();
        render();
        return;
      }
      if (kbOwner === 'room' || roomInputFocused) {
        roomInputFocused = false;
        kbOwner = null;
        render();
      }
    });
  }
}

bootstrap();
