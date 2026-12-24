/**
 * 平台级随机昵称：首次进入自动分配一个不易撞名的昵称；改名对话框也用它生成候选。
 * 昵称上限与 server 的 sanitizeNickname 保持一致（12 字）。
 */
export const NICK_MAX = 12;

const NICK_POOL = [
  '阿明',
  '小柚',
  '团子',
  '栗子',
  '豆包',
  '糯米',
  '小满',
  '阿桃',
  '橘子',
  '松果',
  '半糖',
  '星野',
  '阿岚',
  '小舟',
  '麦芽',
  '青柠',
];

/** 生成形如「团子42」的随机昵称（池名 + 两位数字，降低多人撞名概率） */
export function randomNickname(): string {
  const base = NICK_POOL[Math.floor(Math.random() * NICK_POOL.length)] ?? '小玩家';
  const num = Math.floor(10 + Math.random() * 90);
  return `${base}${num}`;
}
