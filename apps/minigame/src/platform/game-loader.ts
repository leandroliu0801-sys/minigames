/**
 * S5 · 分包加载封装（wx.loadSubpackage）+ 加载/失败重试遮罩
 *
 * - loadGameSubpackage()：按注册表 entry 调 wx.loadSubpackage，订阅下载进度（onProgressUpdate），
 *   成功后从 GameGlobal.__BGH_GAME_MODULES__ 取分包入口注册的模块（分包 game.js 加载后自动执行注册）；
 *   超时 / 失败 / 未注册 一律 reject 带错误码的 Error，由调用方展示重试。
 * - drawGameLoader()：大厅上层居中的加载遮罩（标题 + 进度条 + 百分比 + 阶段文案；失败时显示重试 / 返回大厅）。
 */
import { creamPillOn, fillRRon, glossyPillOn, mixHex, rgba, strokeRRon } from './style.ts';
import type { UiPalette } from './style.ts';
import type { GameSubpackageModule } from './game-shell.ts';

export const GAME_MODULE_REGISTRY_KEY = '__BGH_GAME_MODULES__';

function moduleRegistryScope(): any {
  return typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
}

/** 取分包入口已注册的玩法模块（未加载/未注册返回 null） */
export function registeredGameModule(gameId: string): GameSubpackageModule | null {
  const g = moduleRegistryScope();
  const reg = g[GAME_MODULE_REGISTRY_KEY];
  if (reg && reg[gameId] && typeof reg[gameId].create === 'function') return reg[gameId] as GameSubpackageModule;
  return null;
}

export type SubpackageEntry = { gameId: string; subpackage: string; root: string; entry?: string };

/**
 * 加载玩法分包并返回其入口模块。
 * 已经加载过（模块已注册）时直接 resolve，不再调用 wx.loadSubpackage。
 */
export function loadGameSubpackage(
  entry: SubpackageEntry,
  opts: { onProgress?: (percent: number) => void; timeoutMs?: number } = {},
): Promise<GameSubpackageModule> {
  return new Promise((resolve, reject) => {
    const timeoutMs = opts.timeoutMs ?? 15000;
    let settled = false;
    const timer = setTimeout(() => finishErr('TIMEOUT'), timeoutMs);
    function finishOk(mod: GameSubpackageModule): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(mod);
    }
    function finishErr(code: string): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(code));
    }
    const already = registeredGameModule(entry.gameId);
    if (already) {
      if (opts.onProgress) opts.onProgress(100);
      finishOk(already);
      return;
    }
    const wxApi: any = typeof wx !== 'undefined' ? wx : null;
    if (!wxApi || typeof wxApi.loadSubpackage !== 'function') {
      finishErr('UNSUPPORTED');
      return;
    }
    let task: any = null;
    try {
      task = wxApi.loadSubpackage({
        name: entry.subpackage,
        success: () => {
          const take = () => {
            const mod = registeredGameModule(entry.gameId);
            if (mod) {
              finishOk(mod);
              return true;
            }
            return false;
          };
          if (take()) return;
          // 分包入口 game.js 执行/注册可能比 success 回调稍晚：短轮询等待
          let tries = 0;
          const poll = () => {
            if (take()) return;
            tries += 1;
            if (tries > 25) {
              finishErr('NOT_REGISTERED');
              return;
            }
            setTimeout(poll, 20);
          };
          setTimeout(poll, 0);
        },
        fail: (err: any) => {
          console.warn('[game-loader] 分包加载失败', entry.subpackage, err && err.errMsg ? err.errMsg : err);
          finishErr('FAIL');
        },
      });
    } catch (e) {
      console.warn('[game-loader] wx.loadSubpackage 调用异常', e);
      finishErr('EXCEPTION');
      return;
    }
    if (task && typeof task.onProgressUpdate === 'function') {
      task.onProgressUpdate((res: any) => {
        if (!opts.onProgress) return;
        const p = Number(res && res.progress);
        opts.onProgress(Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : 0);
      });
    }
  });
}

/* ========================================================================== *
 * 加载遮罩（逻辑像素坐标）
 * ========================================================================== */

export type GameLoaderInfo = {
  title: string;
  stage: string;
  percent: number;
  kind: 'loading' | 'error';
  errorText?: string;
  retryLabel: string;
  backLabel: string;
};

type OverlayEnv = { ctx: any; w: number; h: number; P: UiPalette; k: number };

/** 遮罩卡片矩形（逻辑 px；也供热区登记复用） */
export function gameLoaderCardRect(w: number, h: number, kind: 'loading' | 'error'): { x: number; y: number; w: number; h: number } {
  const cw = Math.min(304, w - 44);
  const ch = kind === 'error' ? 206 : 152;
  return { x: (w - cw) / 2, y: Math.max(48, (h - ch) / 2 - 18), w: cw, h: ch };
}

export function drawGameLoader(
  env: OverlayEnv,
  info: GameLoaderInfo,
  addHit: (x: number, y: number, w: number, h: number, action: () => void) => void,
  actions: { onRetry: () => void; onBack: () => void },
): void {
  const { ctx, w, h, P, k } = env;
  // 遮罩
  ctx.save();
  ctx.fillStyle = rgba(P.text, 0.45);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const card = gameLoaderCardRect(w, h, info.kind);
  const { x, y, w: cw, h: ch } = card;
  // 卡片：白贴纸外圈 + 柔影 + 主题描边
  const bw = 2.2;
  ctx.save();
  ctx.shadowColor = rgba(P.text, 0.28);
  ctx.shadowBlur = 22 * k;
  ctx.shadowOffsetY = 10 * k;
  fillRRon(ctx, x - bw, y - bw, cw + bw * 2, ch + bw * 2, 29, '#FFFFFF');
  ctx.restore();
  softCardShadow(env, x, y, cw, ch, 27);
  const g = ctx.createLinearGradient(0, y, 0, y + ch);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, mixHex(P.surface, 88, P.surfaceAlt));
  fillRRon(ctx, x, y, cw, ch, 27, g);
  strokeRRon(ctx, x + 1, y + 1, cw - 2, ch - 2, 26, mixHex(P.primary, 22, P.surface), 2);

  // 标题
  if (env && (env as any).setDisplay) (env as any).setDisplay(17);
  else ctx.font = `800 17px ${P.text ? 'sans-serif' : 'sans-serif'}`;
  ctx.fillStyle = P.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.title, x + cw / 2, y + 34);

  if (info.kind === 'error') {
    speak(env, info.errorText || '', x + cw / 2, y + 68, 12, 600, P.muted, cw - 40, 2);
    // 按钮：重试（主色亮面） + 返回大厅（奶油）
    const btnW = Math.min(120, (cw - 44 - 10) / 2);
    const btnH = 40;
    const by = y + ch - 26 - btnH;
    const bx1 = x + (cw - (btnW * 2 + 10)) / 2;
    const bx2 = bx1 + btnW + 10;
    glossyPillOn(ctx, k, bx1, by, btnW, btnH, 20, {
      top: P.primaryTop,
      bottom: P.primary,
      lip: P.primaryLip,
      lipH: 3.2,
      border: 'rgba(255,255,255,0.96)',
      borderW: 2,
      shadow: rgba(P.primary, 0.42),
      shadowBlur: 12,
      shadowDy: 5,
      glossAlpha: 92,
      glossInset: 4,
      glossRatio: 0.42,
      spec: false,
    });
    ctx.font = `800 14px "PingFang SC", "HarmonyOS Sans SC", sans-serif`;
    ctx.fillStyle = P.onPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.retryLabel, bx1 + btnW / 2, by + btnH / 2 + 0.2);
    addHit(bx1, by, btnW, btnH, () => actions.onRetry());

    creamPillOn(ctx, k, bx2, by, btnW, btnH, 20, {
      top: '#FFFFFF',
      bottom: P.pillBottom,
      border: P.creamBorder,
      borderW: 1.6,
      outerWhite: 2,
      shadowBlur: 9,
      shadowDy: 4,
      glossAlpha: 90,
    });
    ctx.fillStyle = P.text;
    ctx.fillText(info.backLabel, bx2 + btnW / 2, by + btnH / 2 + 0.2);
    addHit(bx2, by, btnW, btnH, () => actions.onBack());
    return;
  }

  // 阶段文案
  ctx.font = `600 12px "PingFang SC", "HarmonyOS Sans SC", sans-serif`;
  ctx.fillStyle = P.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.stage, x + cw / 2, y + 60);

  // 进度条
  const pct = Math.max(0, Math.min(100, info.percent));
  const trackW = cw - 56;
  const trackH = 14;
  const tx = x + 28;
  const ty = y + 84;
  fillRRon(ctx, tx, ty, trackW, trackH, trackH / 2, mixHex(P.muted, 16, P.surface));
  const fillW = Math.max(trackH, (trackW * Math.max(4, pct)) / 100);
  const fg = ctx.createLinearGradient(0, ty, 0, ty + trackH);
  fg.addColorStop(0, P.primaryTop);
  fg.addColorStop(1, P.primary);
  fillRRon(ctx, tx, ty, Math.min(trackW, fillW), trackH, trackH / 2, fg);
  // 滑块小圆点
  const kx = tx + Math.min(trackW, fillW) - trackH / 2;
  const ky = ty + trackH / 2;
  ctx.beginPath();
  ctx.arc(kx, ky, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(kx, ky, 8, 0, Math.PI * 2);
  ctx.strokeStyle = mixHex(P.primary, 55, '#FFFFFF');
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(kx, ky, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = P.primary;
  ctx.fill();
  // 百分比
  ctx.font = `800 12.5px "PingFang SC", "HarmonyOS Sans SC", sans-serif`;
  ctx.fillStyle = P.primaryDeep;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(pct)}%`, x + cw / 2, ty + trackH + 20);
}

function softCardShadow(env: OverlayEnv, x: number, y: number, w: number, h: number, r: number): void {
  const { ctx, P, k } = env;
  ctx.save();
  ctx.shadowColor = rgba(P.text, 0.16);
  ctx.shadowBlur = 16 * k;
  ctx.shadowOffsetY = 7 * k;
  fillRRon(ctx, x, y, w, h, r, rgba(P.text, 0.08));
  ctx.restore();
}

/** 多行居中文本（最多 maxLines 行，超出加省略号） */
function speak(env: OverlayEnv, text: string, cx: number, y: number, size: number, weight: number, color: string, maxW: number, maxLines: number): void {
  const { ctx } = env;
  ctx.font = `${weight} ${size}px "PingFang SC", "HarmonyOS Sans SC", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = Array.from(text);
  const lines: string[] = [];
  let cur = '';
  for (const ch of chars) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
    } else {
      cur += ch;
    }
  }
  if (cur) lines.push(cur);
  const shownLines = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    const last = Array.from(shownLines[maxLines - 1] || '');
    while (last.length > 1 && ctx.measureText(`${last.join('')}…`).width > maxW) last.pop();
    shownLines[maxLines - 1] = `${last.join('')}…`;
  }
  const lh = size * 1.5;
  for (let i = 0; i < shownLines.length; i++) ctx.fillText(shownLines[i], cx, y + i * lh);
}
