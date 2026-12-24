#!/usr/bin/env node
/**
 * 一键开局：启动本机游戏服务（如尚未运行）+ cpolar 公网隧道，并打印公网地址。
 *
 * 地址稳定策略：
 *   1. 成功建立的公网地址会写入 <dataDir>/public-url.txt（Windows 默认 D:\boardgame-hub-data）；
 *   2. 下次启动时先探测上次的地址是否仍可访问，可用则直接复用（不再新建隧道，地址不变）；
 *   3. 游戏服务进程异常退出会自动重启，不会连带断开隧道。
 *
 * 用法：
 *   node tools/start-public.mjs            启动并在浏览器打开公网地址
 *   node tools/start-public.mjs --no-open  只启动、不打开浏览器
 *   或双击项目根目录的 start-game.bat
 *
 * 可用环境变量：
 *   PORT=8787           游戏服务端口
 *   CPOLAR_EXE=...      cpolar.exe 路径（默认自动查找 D:\cpolar\cpolar.exe 等）
 *   BGH_DATA_DIR=...    数据目录（默认 D:\boardgame-hub-data，不存在 D 盘时用 apps/server/data）
 *   BGH_NO_OPEN=1       等价于 --no-open
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8787);
const LOCAL_URL = `http://127.0.0.1:${PORT}`;
const NO_OPEN = process.argv.includes('--no-open') || process.env.BGH_NO_OPEN === '1';
const IS_WIN = process.platform === 'win32';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DATA_DIR =
  process.env.BGH_DATA_DIR || (IS_WIN && fs.existsSync('D:/') ? 'D:/boardgame-hub-data' : path.join(ROOT, 'apps/server/data'));
const URL_FILE = path.join(DATA_DIR, 'public-url.txt');
const SERVER_LOG = path.join(DATA_DIR, 'server.log');

const CPOLAR_CANDIDATES = [
  process.env.CPOLAR_EXE,
  'D:\\cpolar\\cpolar.exe',
  'C:\\Program Files\\cpolar\\cpolar.exe',
  'C:\\Program Files (x86)\\cpolar\\cpolar.exe',
].filter(Boolean);
const cpolarExe = CPOLAR_CANDIDATES.find((p) => fs.existsSync(p));

let serverProc = null;
let tunnelProc = null;
let cleaned = false;
let serverTimer = null;
let tunnelTimer = null;
let serverRestarts = 0;
let tunnelRestarts = 0;
let serverLogStart = 0;

function readServerTail(n = 8) {
  try {
    const buf = fs.readFileSync(SERVER_LOG);
    const part = buf.subarray(Math.min(serverLogStart, buf.length)).toString('utf8');
    return part
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .slice(-n)
      .join('\n');
  } catch {
    return '';
  }
}

function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  try {
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    else proc.kill('SIGTERM');
  } catch {
    /* ignore */
  }
}

function cleanup() {
  if (cleaned) return;
  cleaned = true;
  if (serverTimer) clearTimeout(serverTimer);
  if (tunnelTimer) clearTimeout(tunnelTimer);
  serverTimer = null;
  tunnelTimer = null;
  killTree(tunnelProc);
  if (serverProc) killTree(serverProc);
}

process.on('SIGINT', () => {
  console.log('\n正在停止…');
  cleanup();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});
process.on('exit', cleanup);

async function healthy() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch(`${LOCAL_URL}/api/health`, { signal: ctrl.signal });
    clearTimeout(t);
    return res.ok;
  } catch {
    return false;
  }
}

// ---- 公网地址持久化 ----
function readSavedUrl() {
  try {
    if (!fs.existsSync(URL_FILE)) return null;
    const s = fs.readFileSync(URL_FILE, 'utf8').trim().split(/\r?\n/)[0].trim();
    return /^https?:\/\/[^\s]+$/.test(s) ? s : null;
  } catch {
    return null;
  }
}

function writeSavedUrl(url) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(URL_FILE, url + '\n', 'utf8');
  } catch (e) {
    console.warn('[提示] 保存公网地址失败：' + (e && e.message ? e.message : String(e)));
  }
}

/** 探测公网地址是否仍指向本游戏服务 */
async function probePublic(url) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(`${url.replace(/\/+$/, '')}/api/health`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return !!data && data.ok === true && typeof data.ts === 'number';
  } catch {
    return false;
  }
}

// ---- 游戏服务 ----
function scheduleServerRestart(delay) {
  if (cleaned || serverTimer) return;
  serverTimer = setTimeout(() => {
    serverTimer = null;
    void respawnServer();
  }, delay);
}

async function ensureServer() {
  if (await healthy()) {
    console.log(`[1/2] 游戏服务已在运行（${LOCAL_URL}）`);
    return;
  }
  await launchServer();
}

async function launchServer() {
  console.log('[1/2] 正在启动游戏服务（npm run start）…');
  // 服务输出写入 <dataDir>/server.log，既方便排查启动失败，也避免管道未及时读取导致日志丢失
  let out = 'ignore';
  serverLogStart = 0;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    try {
      if (fs.statSync(SERVER_LOG).size > 200 * 1024) fs.truncateSync(SERVER_LOG, 0);
    } catch {
      /* 文件不存在 */
    }
    out = fs.openSync(SERVER_LOG, 'a');
    fs.writeSync(out, `\n===== ${new Date().toLocaleString()} 启动游戏服务 =====\n`);
    serverLogStart = fs.statSync(SERVER_LOG).size;
  } catch {
    out = 'ignore';
  }
  const proc = spawn('npm run start', {
    cwd: ROOT,
    shell: true,
    stdio: ['ignore', out, out],
    windowsHide: true,
    env: { ...process.env, PORT: String(PORT), HOST: '0.0.0.0' },
  });
  if (typeof out === 'number') {
    try {
      fs.closeSync(out);
    } catch {
      /* ignore */
    }
  }
  serverProc = proc;
  proc.on('error', (e) => {
    console.error('[提示] 游戏服务进程启动异常：' + (e && e.message ? e.message : String(e)));
  });
  proc.on('exit', (code, signal) => {
    if (cleaned || serverProc !== proc) return;
    serverProc = null;
    const tail = readServerTail(3);
    console.error(`\n[提示] 游戏服务进程已退出（code=${code} signal=${signal}），3 秒后自动重启…`);
    if (tail) console.error(tail);
    scheduleServerRestart(3000);
  });
  for (let i = 0; i < 80; i++) {
    await sleep(500);
    if (await healthy()) {
      console.log(`      游戏服务已就绪（${LOCAL_URL}）`);
      return;
    }
    if (proc.exitCode !== null) break;
  }
  const tail = readServerTail(8);
  if (proc.exitCode === null) {
    serverProc = null; // 防止退出回调再排一次重试
    killTree(proc);
  }
  throw new Error(
    `游戏服务启动失败或超时：请确认端口 ${PORT} 未被占用，或手动执行 npm run start 查看报错` +
      (tail ? `\n服务输出（${SERVER_LOG}）：\n` + tail : ''),
  );
}

async function respawnServer() {
  if (cleaned) return;
  if (await healthy()) {
    console.log('      游戏服务已在运行');
    serverRestarts = 0;
    return;
  }
  serverRestarts += 1;
  if (serverRestarts > 20) {
    console.error('\n[错误] 游戏服务连续重启失败，请手动运行 npm run start 查看报错。');
    return;
  }
  try {
    await launchServer();
    serverRestarts = 0;
  } catch (e) {
    console.error('[错误] ' + (e && e.message ? e.message : String(e)));
    console.error(`      第 ${serverRestarts} 次重启失败，5 秒后重试…`);
    scheduleServerRestart(5000);
  }
}

function openBrowser(url) {
  try {
    if (IS_WIN) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true, windowsHide: true }).unref();
    else if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
    else spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
  } catch {
    /* ignore */
  }
}

function banner(publicUrl, reused) {
  const line = '='.repeat(52);
  console.log(`\n${line}`);
  console.log(reused ? '  公网地址（沿用上次的隧道，地址不变）：' : '  公网地址（发给异地朋友，直接点开即可）：');
  console.log(`  ${publicUrl}`);
  console.log(`\n  本机地址：${LOCAL_URL}`);
  console.log('  进房后点「邀请好友」复制的链接会自动带上公网地址。');
  console.log('\n  服务进程异常退出会自动重启；按 Ctrl+C 退出本脚本。');
  console.log(`${line}\n`);
}

// ---- 公网隧道 ----
function scheduleTunnelRestart(delay) {
  if (cleaned || tunnelTimer) return;
  tunnelTimer = setTimeout(() => {
    tunnelTimer = null;
    void reconnectTunnel();
  }, delay);
}

async function startTunnel() {
  if (cleaned) return;
  if (tunnelProc && tunnelProc.exitCode === null) return;

  // 先看上次的隧道是否还活着：活着就直接复用，公网地址保持不变
  const saved = readSavedUrl();
  if (saved) {
    console.log('[2/2] 正在检查上次的公网隧道…');
    if (await probePublic(saved)) {
      console.log('      上次的隧道仍可用，直接沿用该地址');
      banner(saved, true);
      if (!NO_OPEN) openBrowser(saved);
      return;
    }
    console.log('      上次的隧道已失效，重新建立…');
  }

  if (!cpolarExe) {
    throw new Error(
      '未找到 cpolar.exe：请先安装 cpolar（默认路径 D:\\cpolar\\cpolar.exe），或设置环境变量 CPOLAR_EXE 指向它',
    );
  }
  console.log('[2/2] 正在启动 cpolar 公网隧道…');
  const tun = spawn(cpolarExe, ['http', String(PORT), '-log=stdout'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  tunnelProc = tun;

  let buf = '';
  let publicUrl = null;
  const onData = (chunk) => {
    buf += chunk.toString();
    if (buf.length > 40000) buf = buf.slice(-20000);
    if (publicUrl) return;
    const m = /Tunnel established at (https:\/\/[^\s"'\\]+)/.exec(buf);
    if (!m) return;
    publicUrl = m[1];
    writeSavedUrl(publicUrl);
    tunnelRestarts = 0;
    banner(publicUrl, false);
    if (!NO_OPEN) openBrowser(publicUrl);
  };
  tun.stdout.on('data', onData);
  tun.stderr.on('data', onData);

  const t0 = Date.now();
  while (!publicUrl && Date.now() - t0 < 25000) {
    if (tun.exitCode !== null) break;
    await sleep(200);
  }
  if (!publicUrl) {
    const tail = buf
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.includes('level=debug'))
      .slice(-6)
      .join('\n');
    tunnelProc = null; // 防止退出回调再排一次重试
    killTree(tun);
    throw new Error(
      'cpolar 未返回公网地址：请确认已安装并登录 cpolar（本地管理页 http://127.0.0.1:9200），' +
        '且免费隧道数量未超限。\n' + (tail ? 'cpolar 输出：\n' + tail : ''),
    );
  }

  tun.on('exit', (code) => {
    if (cleaned || tunnelProc !== tun) return;
    tunnelProc = null;
    console.error(`\n[提示] cpolar 隧道已断开（code=${code}），3 秒后自动重连…`);
    scheduleTunnelRestart(3000);
  });
}

async function reconnectTunnel() {
  if (cleaned) return;
  tunnelRestarts += 1;
  if (tunnelRestarts > 5) {
    console.error('\n[错误] 隧道连续重连失败，请检查 cpolar 状态后重新运行本脚本。');
    return;
  }
  try {
    await startTunnel();
  } catch (e) {
    console.error('[错误] ' + (e && e.message ? e.message : String(e)));
    console.error(`      第 ${tunnelRestarts} 次重连失败，5 秒后重试…`);
    scheduleTunnelRestart(5000);
  }
}

async function main() {
  console.log('BoardGame Hub 一键开局\n');
  await ensureServer();
  await startTunnel();
  // 保持进程存活，直到用户 Ctrl+C
  await new Promise(() => {});
}

main().catch((e) => {
  console.error('\n[错误] ' + (e && e.message ? e.message : String(e)));
  cleanup();
  process.exit(1);
});
