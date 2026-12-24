import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** apps/server/src -> 仓库根目录 */
export const ROOT_DIR = path.resolve(HERE, '../../..');

const num = (v: string | undefined, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Windows 下服务端专用数据目录（D 盘根目录；不存在时回退仓库内目录） */
export const WIN_DATA_DIR = 'D:/boardgame-hub-data';

function resolveDataDir(): string {
  if (process.env.BGH_DATA_DIR) return process.env.BGH_DATA_DIR;
  if (process.platform === 'win32') {
    try {
      if (fs.existsSync('D:/')) return WIN_DATA_DIR;
    } catch {
      /* ignore */
    }
  }
  return path.join(ROOT_DIR, 'apps/server/data');
}

export const config = {
  port: num(process.env.PORT, 8787),
  host: process.env.HOST || '0.0.0.0',
  themesDir: path.join(ROOT_DIR, 'themes'),
  webDistDir: path.join(ROOT_DIR, 'apps/web/dist'),
  dataDir: resolveDataDir(),
  tokenSecret: process.env.BGH_TOKEN_SECRET || 'bgh-dev-secret-change-me',
  /** 断线重连宽限期（默认 15 秒） */
  graceMs: num(process.env.BGH_GRACE_MS, 15000),
  /** 机器人 / 托管动作延迟（默认 450ms，测试可调小） */
  botDelayMs: num(process.env.BGH_BOT_DELAY_MS, 450),
  /** 测试用：覆盖回合超时时间（毫秒）；未设置时使用房间配置的 turnTimeoutSeconds */
  turnTimeoutOverrideMs: process.env.BGH_TURN_TIMEOUT_MS ? num(process.env.BGH_TURN_TIMEOUT_MS, 0) : 0,
  heartbeatMs: 15000,
  chatHistoryLimit: 100,
};
