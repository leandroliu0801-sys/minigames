/**
 * 手绘风玩家头像生成脚本
 * - 生成 12 个 96×96 的 SVG 头像徽章到 apps/web/public/avatars/<id>.svg
 * - 统一「暖棕墨线 + 粉彩底 + 圆徽章」的手绘贴纸风，替代原 emoji 头像
 * 用法：node tools/gen-avatars.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'apps/web/public/avatars');

const INK = '#5B4538';
const EYE = '#3F322B';

const stroke = (w = 2.4, color = INK) => `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

/** 眼睛：深色豆豆眼 + 两点高光 */
function eyes(x1, x2, y, rx = 3.1, ry = 4.1) {
  const one = (x) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${EYE}"/>` +
    `<circle cx="${(x - rx * 0.3).toFixed(1)}" cy="${(y - ry * 0.36).toFixed(1)}" r="${(rx * 0.42).toFixed(1)}" fill="#fff"/>` +
    `<circle cx="${(x + rx * 0.28).toFixed(1)}" cy="${(y + ry * 0.34).toFixed(1)}" r="${(rx * 0.2).toFixed(1)}" fill="#fff" opacity=".65"/>`;
  return one(x1) + one(x2);
}

/** 笑眼（弯弯的闭眼） */
function happyEyes(x1, x2, y) {
  return [x1, x2]
    .map((x) => `<path d="M${x - 3.8} ${y + 1.2} Q${x} ${y - 4.2} ${x + 3.8} ${y + 1.2}" ${stroke(2.3)}/>`)
    .join('');
}

const blush = (x, y, op = 0.42) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="2.5" fill="#FF8FA3" opacity="${op}"/>`;

const smile = (y, w = 4, d = 4) =>
  `<path d="M48 ${y} Q48 ${y + d} ${48 - w} ${y + d - 0.4} M48 ${y} Q48 ${y + d} ${48 + w} ${y + d - 0.4}" ${stroke(1.7)}/>`;

const dots = (list) =>
  list
    .map(([x, y, r, o = 0.55]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"/>`)
    .join('');

/** 徽章底：渐变圆 + 高光 + 缝线内圈 + 小光点 */
function badge(id, bg1, bg2, inner, deco = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">
  <defs>
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="hi-${id}" cx=".26" cy=".18" r=".72">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="48" cy="48" r="47" fill="url(#bg-${id})"/>
  <circle cx="48" cy="48" r="47" fill="url(#hi-${id})"/>
  <circle cx="48" cy="48" r="43" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="1.6" stroke-dasharray="1.5 5.5" stroke-linecap="round"/>
  ${deco}
  ${inner}
</svg>
`;
}

// ---------------------------------------------------------------------------
// 12 个动物头像
// ---------------------------------------------------------------------------
const AVATARS = {
  // 1. 狐狸
  fox: () =>
    badge(
      'fox',
      '#FFE9D2',
      '#FFC59B',
      `
  <path d="M24 36 L17.5 14.5 Q17 11.6 20 12.8 L39 22.5 Z" fill="#F2924A" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M72 36 L78.5 14.5 Q79 11.6 76 12.8 L57 22.5 Z" fill="#F2924A" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M23.5 29 L20 16.5 L31 22 Z" fill="#FFD3BC"/>
  <path d="M72.5 29 L76 16.5 L65 22 Z" fill="#FFD3BC"/>
  <path d="M18 46 C18 32 31 22.5 48 22.5 C65 22.5 78 32 78 46 C78 63 64 76 48 76 C32 76 18 63 18 46 Z" fill="#F49A4E" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M20.5 54 C29 48.5 40 50.5 48 55.5 C56 50.5 67 48.5 75.5 54 C73 67 62 76 48 76 C34 76 23 67 20.5 54 Z" fill="#FFF7EC"/>
  ${eyes(35, 61, 45.5)}
  <path d="M44.4 54.6 Q48 53 51.6 54.6 Q50.4 58.4 48 58.8 Q45.6 58.4 44.4 54.6 Z" fill="${EYE}"/>
  <ellipse cx="46.4" cy="55.2" rx="1.1" ry="0.6" fill="#fff" opacity=".55"/>
  ${smile(59, 4.2, 4)}
  ${blush(27, 56, 0.4)}${blush(69, 56, 0.4)}
  `,
      dots([[15, 24, 1.7], [81, 22, 2], [82, 72, 1.5], [13, 70, 1.8]]),
    ),

  // 2. 小猫
  cat: () =>
    badge(
      'cat',
      '#FFF3D6',
      '#FFDDA2',
      `
  <path d="M26 37 L21.5 15.5 Q21.2 12.4 24.2 13.6 L42 23 Z" fill="#FFF8F0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M70 37 L74.5 15.5 Q74.8 12.4 71.8 13.6 L54 23 Z" fill="#FFF8F0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M26 30.5 L23.5 18 L34.5 23.5 Z" fill="#FFC2CC"/>
  <path d="M70 30.5 L72.5 18 L61.5 23.5 Z" fill="#FFC2CC"/>
  <ellipse cx="48" cy="51" rx="28" ry="24" fill="#FFF8F0" stroke="${INK}" stroke-width="2.4"/>
  <path d="M41 29.5 l-1.8 6.2 M48 28 v7 M55 29.5 l1.8 6.2" ${stroke(2.5, '#EFB07A')}/>
  ${eyes(36, 60, 49)}
  <path d="M45 55.2 Q48 54 51 55.2 Q49.8 58.4 48 58.8 Q46.2 58.4 45 55.2 Z" fill="#FF8FA3"/>
  ${smile(59, 4.2, 4)}
  <path d="M19 51 L8.5 48.6 M18.6 56.4 L8 58 M77 51 L87.5 48.6 M77.4 56.4 L88 58" ${stroke(1.5, '#C9A48A')}/>
  ${blush(28, 57.5, 0.42)}${blush(68, 57.5, 0.42)}
  `,
      dots([[15, 26, 1.6], [81, 24, 1.9], [82, 72, 1.5], [13, 72, 1.7]]),
    ),

  // 3. 熊猫
  panda: () =>
    badge(
      'panda',
      '#E4F7EC',
      '#C0E8D4',
      `
  <circle cx="27" cy="26" r="10.5" fill="#3E3A3F" stroke="${INK}" stroke-width="2.2"/>
  <circle cx="69" cy="26" r="10.5" fill="#3E3A3F" stroke="${INK}" stroke-width="2.2"/>
  <circle cx="27" cy="26" r="5" fill="#6B646C"/>
  <circle cx="69" cy="26" r="5" fill="#6B646C"/>
  <ellipse cx="48" cy="51" rx="28" ry="25" fill="#FFFDF8" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="35" cy="47" rx="8" ry="10" fill="#3E3A3F" transform="rotate(-22 35 47)"/>
  <ellipse cx="61" cy="47" rx="8" ry="10" fill="#3E3A3F" transform="rotate(22 61 47)"/>
  <circle cx="36" cy="47" r="3" fill="#fff"/><circle cx="36.8" cy="47.4" r="1.5" fill="${EYE}"/>
  <circle cx="60" cy="47" r="3" fill="#fff"/><circle cx="59.2" cy="47.4" r="1.5" fill="${EYE}"/>
  <ellipse cx="48" cy="58" rx="4.4" ry="3.2" fill="#3E3A3F"/>
  <ellipse cx="46.6" cy="57" rx="1.2" ry="0.6" fill="#fff" opacity=".5"/>
  ${smile(60.5, 4.2, 4)}
  ${blush(24.5, 59, 0.5)}${blush(71.5, 59, 0.5)}
  `,
      dots([[15, 25, 1.6], [81, 22, 1.9], [82, 73, 1.5], [13, 71, 1.7]]),
    ),

  // 4. 青蛙
  frog: () =>
    badge(
      'frog',
      '#EEF9DC',
      '#CBEEB0',
      `
  <circle cx="30" cy="32" r="11.5" fill="#8FD18A" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="66" cy="32" r="11.5" fill="#8FD18A" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="48" cy="54" rx="30" ry="22" fill="#8FD18A" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="30" cy="33" r="7" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
  <circle cx="66" cy="33" r="7" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
  <circle cx="31" cy="34" r="3.5" fill="${EYE}"/><circle cx="30" cy="32.8" r="1.3" fill="#fff"/>
  <circle cx="65" cy="34" r="3.5" fill="${EYE}"/><circle cx="64" cy="32.8" r="1.3" fill="#fff"/>
  <circle cx="42.5" cy="51" r="1.2" fill="${INK}" opacity=".55"/><circle cx="53.5" cy="51" r="1.2" fill="${INK}" opacity=".55"/>
  <path d="M31 58 Q48 70 65 58" ${stroke(2.5)}/>
  ${blush(24, 59, 0.42)}${blush(72, 59, 0.42)}
  <ellipse cx="48" cy="72" rx="12" ry="4.5" fill="#D8F2C8" opacity=".85"/>
  `,
      dots([[14, 24, 1.6], [82, 22, 1.9], [83, 72, 1.5], [13, 70, 1.7]]),
    ),

  // 5. 老虎
  tiger: () =>
    badge(
      'tiger',
      '#FFF3CC',
      '#FFD88C',
      `
  <circle cx="26" cy="26" r="10.5" fill="#F9B950" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="70" cy="26" r="10.5" fill="#F9B950" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="26" cy="26" r="5.2" fill="#FFD9B8"/>
  <circle cx="70" cy="26" r="5.2" fill="#FFD9B8"/>
  <ellipse cx="48" cy="51" rx="28" ry="25" fill="#F9B950" stroke="${INK}" stroke-width="2.4"/>
  <path d="M39.5 30.5 l-1.6 6.4 M48 28.5 v7.2 M56.5 30.5 l1.6 6.4" ${stroke(2.6, '#6B4A2F')}/>
  <path d="M20.5 44.5 l7 1.8 M20.5 52.5 l7 -1 M75.5 44.5 l-7 1.8 M75.5 52.5 l-7 -1" ${stroke(2.4, '#6B4A2F')}/>
  <ellipse cx="48" cy="59" rx="13.5" ry="9.5" fill="#FFF7EC"/>
  ${eyes(35.5, 60.5, 47)}
  <path d="M44.4 55.2 Q48 53.6 51.6 55.2 Q50.2 58.8 48 59.2 Q45.8 58.8 44.4 55.2 Z" fill="#D9788B"/>
  ${smile(59.5, 4.2, 4)}
  ${blush(26.5, 57, 0.4)}${blush(69.5, 57, 0.4)}
  `,
      dots([[14, 25, 1.6], [82, 23, 1.9], [83, 72, 1.5], [13, 71, 1.7]]),
    ),

  // 6. 兔子
  rabbit: () =>
    badge(
      'rabbit',
      '#FFECF2',
      '#FFCFDD',
      `
  <g transform="rotate(-9 34 23)">
    <ellipse cx="34" cy="23" rx="8.2" ry="17.5" fill="#FFF9F4" stroke="${INK}" stroke-width="2.4"/>
    <ellipse cx="34" cy="24" rx="4" ry="11.5" fill="#FFC2CC"/>
  </g>
  <g transform="rotate(9 62 23)">
    <ellipse cx="62" cy="23" rx="8.2" ry="17.5" fill="#FFF9F4" stroke="${INK}" stroke-width="2.4"/>
    <ellipse cx="62" cy="24" rx="4" ry="11.5" fill="#FFC2CC"/>
  </g>
  <ellipse cx="48" cy="55" rx="26" ry="22" fill="#FFF9F4" stroke="${INK}" stroke-width="2.4"/>
  ${eyes(36.5, 59.5, 52)}
  <path d="M45.4 58 Q48 56.8 50.6 58 Q49.6 60.8 48 61.2 Q46.4 60.8 45.4 58 Z" fill="#FF8FA3"/>
  ${smile(62, 4.4, 4)}
  <path d="M20 55 L9.5 53 M19.6 60 L9 61.5 M76 55 L86.5 53 M76.4 60 L87 61.5" ${stroke(1.5, '#D8B6A6')}/>
  ${blush(28, 61, 0.45)}${blush(68, 61, 0.45)}
  `,
      dots([[14, 30, 1.6], [82, 28, 1.9], [82, 74, 1.5], [14, 72, 1.7]]),
    ),

  // 7. 考拉
  koala: () =>
    badge(
      'koala',
      '#E8F0FA',
      '#C7DBF1',
      `
  <circle cx="24" cy="37" r="14.5" fill="#B8C2CE" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="72" cy="37" r="14.5" fill="#B8C2CE" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="24" cy="37" r="8" fill="#E9EFF6"/>
  <circle cx="72" cy="37" r="8" fill="#E9EFF6"/>
  <ellipse cx="48" cy="53" rx="24.5" ry="22.5" fill="#B8C2CE" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="48" cy="57" rx="6.6" ry="8.8" fill="#4E4A52"/>
  <ellipse cx="45.8" cy="53.8" rx="2.2" ry="1.3" fill="#fff" opacity=".35"/>
  <circle cx="33" cy="50" r="3.1" fill="${EYE}"/><circle cx="32" cy="49" r="1.1" fill="#fff"/>
  <circle cx="63" cy="50" r="3.1" fill="${EYE}"/><circle cx="62" cy="49" r="1.1" fill="#fff"/>
  ${smile(66, 3.6, 3.2)}
  ${blush(26, 61, 0.4)}${blush(70, 61, 0.4)}
  `,
      dots([[14, 24, 1.6], [82, 22, 1.9], [83, 74, 1.5], [13, 72, 1.7]]),
    ),

  // 8. 企鹅
  penguin: () =>
    badge(
      'penguin',
      '#E2F2FA',
      '#BEDFF0',
      `
  <ellipse cx="48" cy="52" rx="27" ry="26" fill="#4C5C7A" stroke="#34415A" stroke-width="2.4"/>
  <path d="M44 27 Q46 20.5 50.5 24.5 Q54.5 20.5 54 27" fill="#4C5C7A" stroke="#34415A" stroke-width="2.2" stroke-linejoin="round"/>
  <ellipse cx="48" cy="57" rx="19.5" ry="17.5" fill="#FFFDF8"/>
  <circle cx="40" cy="51" r="3.4" fill="${EYE}"/><circle cx="39" cy="49.8" r="1.2" fill="#fff"/>
  <circle cx="56" cy="51" r="3.4" fill="${EYE}"/><circle cx="55" cy="49.8" r="1.2" fill="#fff"/>
  <path d="M48 54.5 L54.5 58 L48 63 L41.5 58 Z" fill="#F5A742" stroke="#C97F2A" stroke-width="1.8" stroke-linejoin="round"/>
  ${blush(34, 61, 0.45)}${blush(62, 61, 0.45)}
  `,
      dots([[14, 24, 1.6], [82, 22, 1.9], [83, 74, 1.5], [13, 72, 1.7]]),
    ),

  // 9. 章鱼
  octopus: () =>
    badge(
      'octopus',
      '#F2E7FB',
      '#DCC5F3',
      `
  <circle cx="24" cy="70" r="8.5" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="36" cy="75" r="8.5" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="48" cy="77" r="8.5" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="60" cy="75" r="8.5" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="72" cy="70" r="8.5" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4"/>
  <path d="M20 54 C20 34 32 22 48 22 C64 22 76 34 76 54 C76 65 70 72 62 74 L34 74 C26 72 20 65 20 54 Z" fill="#EE8FB8" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="39" cy="34" r="3.2" fill="#FFC2DA" opacity=".8"/><circle cx="50" cy="29.5" r="2.2" fill="#FFC2DA" opacity=".8"/>
  <circle cx="60" cy="35" r="2.6" fill="#FFC2DA" opacity=".8"/>
  ${eyes(37, 59, 50, 3.6, 4.8)}
  ${smile(57, 4, 3.6)}
  ${blush(27, 57, 0.45)}${blush(69, 57, 0.45)}
  `,
      dots([[14, 26, 1.6], [82, 24, 1.9], [84, 70, 1.5], [12, 68, 1.7]]),
    ),

  // 10. 独角兽
  unicorn: () =>
    badge(
      'unicorn',
      '#FFF2F8',
      '#E6E1FF',
      `
  <path d="M26.5 35 L23 20.5 Q22.8 18.4 25 19.4 L38 27 Z" fill="#FFFDF9" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M69.5 35 L73 20.5 Q73.2 18.4 71 19.4 L58 27 Z" fill="#FFFDF9" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M26.5 30 L24.8 22 L32 26 Z" fill="#FFC2CC"/>
  <path d="M69.5 30 L71.2 22 L64 26 Z" fill="#FFC2CC"/>
  <path d="M48 7 L54.5 31 L41.5 31 Z" fill="#FFD36B" stroke="#C9962E" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M44.5 15.5 Q48 17.6 51.5 15.5 M43 21.5 Q48 24.4 53 21.5 M42 27.5 Q48 30.4 54 27.5" fill="none" stroke="#C9962E" stroke-width="1.7" stroke-linecap="round"/>
  <ellipse cx="48" cy="53" rx="26" ry="23" fill="#FFFDF9" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="37" cy="34.5" r="6.2" fill="#FFB3C7" stroke="${INK}" stroke-width="2"/>
  <circle cx="48" cy="31" r="6.6" fill="#FFE08A" stroke="${INK}" stroke-width="2"/>
  <circle cx="59" cy="34.5" r="6.2" fill="#A9D8F5" stroke="${INK}" stroke-width="2"/>
  ${eyes(36, 60, 52, 3.3, 4.4)}
  <path d="M31.5 49.5 l-2.6 -1.6 M64.5 49.5 l2.6 -1.6" ${stroke(1.8)}/>
  <ellipse cx="46.6" cy="58.4" rx="1.1" ry="0.8" fill="#E39AAF"/><ellipse cx="49.4" cy="58.4" rx="1.1" ry="0.8" fill="#E39AAF"/>
  ${smile(60, 3.8, 3.6)}
  ${blush(26.5, 61, 0.42)}${blush(69.5, 61, 0.42)}
  `,
      dots([[13, 30, 1.6], [83, 26, 1.9], [82, 76, 1.5], [14, 72, 1.7]]),
    ),

  // 11. 鲸鱼
  whale: () =>
    badge(
      'whale',
      '#E3F5FB',
      '#BDE5F4',
      `
  <path d="M48 33 Q48 23 39 17 M48 33 Q48 23 57 17" fill="none" stroke="#6FB6E0" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="37.5" cy="15" r="3.2" fill="#9BD8F5" stroke="#5AA6D6" stroke-width="1.6"/>
  <circle cx="48" cy="9.5" r="3.6" fill="#9BD8F5" stroke="#5AA6D6" stroke-width="1.6"/>
  <circle cx="58.5" cy="15" r="3.2" fill="#9BD8F5" stroke="#5AA6D6" stroke-width="1.6"/>
  <path d="M15 55 C15 41 29 31 48 31 C67 31 81 41 81 55 C81 67 68 76 48 76 C28 76 15 67 15 55 Z" fill="#7FB9E8" stroke="#3F5F7E" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M22 62 C30 70 66 70 74 62 C70 72 60 76 48 76 C36 76 26 72 22 62 Z" fill="#EAF6FF" opacity=".92"/>
  ${eyes(36, 60, 52, 3.4, 4.4)}
  ${smile(58.5, 4.4, 4)}
  ${blush(26, 60, 0.42)}${blush(70, 60, 0.42)}
  `,
      dots([[14, 26, 1.6], [82, 24, 1.9], [83, 72, 1.5], [13, 70, 1.7]]),
    ),

  // 12. 狮子
  lion: () =>
    badge(
      'lion',
      '#FFF2D2',
      '#FFD79A',
      `
  <g fill="#E09A4A" stroke="#8A5525" stroke-width="2.2">
    <circle cx="48" cy="19" r="9.5"/><circle cx="67" cy="24" r="9.5"/><circle cx="78" cy="40" r="9.5"/>
    <circle cx="77" cy="60" r="9.5"/><circle cx="64" cy="75" r="9.5"/><circle cx="48" cy="80" r="9.5"/>
    <circle cx="32" cy="75" r="9.5"/><circle cx="19" cy="60" r="9.5"/><circle cx="18" cy="40" r="9.5"/>
    <circle cx="29" cy="24" r="9.5"/>
  </g>
  <circle cx="48" cy="51" r="29" fill="#E09A4A"/>
  <circle cx="31" cy="33" r="8.2" fill="#F6C45E" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="65" cy="33" r="8.2" fill="#F6C45E" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="31" cy="33" r="4" fill="#FFD9B8"/>
  <circle cx="65" cy="33" r="4" fill="#FFD9B8"/>
  <ellipse cx="48" cy="52" rx="23" ry="21" fill="#F6C45E" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="48" cy="60" rx="11.5" ry="8.2" fill="#FFF3DC"/>
  ${eyes(37.5, 58.5, 48.5, 3.2, 4.2)}
  <path d="M44.6 56 Q48 54.4 51.4 56 Q50 59.6 48 60 Q46 59.6 44.6 56 Z" fill="#B5674A"/>
  ${smile(60.4, 4, 3.8)}
  ${blush(28.5, 58.5, 0.4)}${blush(67.5, 58.5, 0.4)}
  `,
      dots([[13, 26, 1.6], [83, 24, 1.9], [83, 72, 1.5], [13, 70, 1.7]]),
    ),
};

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [id, make] of Object.entries(AVATARS)) {
  const svg = make();
  const file = path.join(OUT, `${id}.svg`);
  fs.writeFileSync(file, svg, 'utf8');
  total += svg.length;
  console.log(`[avatars] ${id}.svg  ${(svg.length / 1024).toFixed(1)} KB`);
}
console.log(`[avatars] 共 ${Object.keys(AVATARS).length} 个 → ${path.relative(ROOT, OUT)}  (${(total / 1024).toFixed(1)} KB)`);
