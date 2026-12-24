/**
 * 可复现随机数：由字符串种子（rngSeed）派生的确定性 PRNG。
 * 规则插件只能通过它获取随机性，禁止 Math.random / Date.now。
 */

/** 32 位字符串哈希（FNV-1a） */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface Rng {
  /** [0, 1) */
  next(): number;
  /** [0, max) 整数 */
  int(max: number): number;
  /** 返回洗牌后的新数组（不修改入参） */
  shuffle<T>(arr: readonly T[]): T[];
  /** 从数组中取 n 个不重复元素（返回新数组） */
  sample<T>(arr: readonly T[], n: number): T[];
  readonly seed: string;
}

/** mulberry32 */
export function createRng(seed: string): Rng {
  let a = hashSeed(seed) || 0x9e3779b9;
  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number): number => Math.floor(next() * max);
  const shuffle = <T>(arr: readonly T[]): T[] => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const sample = <T>(arr: readonly T[], n: number): T[] => shuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length)));
  return { next, int, shuffle, sample, seed };
}

/** 生成新的随机种子（仅平台层使用，规则层禁止调用） */
export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
