/**
 * S12 · 联机房间「围坐桌边」等待页（五款游戏共用绘制）
 *
 * 设计稿：每主题每玩法一张 800×1400 场景背景（正中一张桌 + 四位玩家分坐上/下/左/右），
 * 本模块在场景图上叠加房间等待页 UI：
 *   顶栏（返回 + 联机房间名）→ 房号卡片（房号 / 状态 / 复制 / 分享）
 *   → 四个席位名牌（头像 + 昵称 + 房主/你/机器人/已准备/未准备/离线 标签；机器人可移除；空位虚线名牌可加机器人）
 *   → 底部「设置」钮 + 主按钮（房主：开始对局 / 其他人：准备 / 取消准备）
 *   → 房间设置抽屉（目标分 / 每回合时间 / AI 难度 / 版图面 / 在玩区域等，房主可点选，其他人只读）
 *   → 离开确认弹窗。
 *
 * 所有热区 id 沿用旧版：online:back / online:copy / online:share / online:addBot / online:removeBot:<pid> /
 * online:config / online:sheetClose / online:start / online:ready / online:target|time|difficulty|side|regionMode|region:<v> /
 * online:leaveScrim / online:leavePanel / online:leaveStay / online:leaveGo。
 * 坐标均为设计坐标 390×844（与 GameShell 同一设计框）；场景图按宽度铺满、上下居中裁切纯色背景带。
 */
import { drawIconOn } from '../platform/icons.ts';
import { fillRRon, mixHex, rgba, strokeRRon } from '../platform/style.ts';

const RS_DESIGN_W = 390;
const RS_IMG_W = 800;
const RS_IMG_H = 1400;

export type SeatKey = 'top' | 'left' | 'right' | 'bottom';
export type SeatAnchors = Record<SeatKey, [number, number]>;

/** 每个「玩法 × 主题」的四个席位名牌锚点（场景图 800×1400 像素坐标：名牌中心） */
const RS_SEAT_ANCHORS: Record<string, { cat_patisserie: SeatAnchors; classic_grid: SeatAnchors }> = {
  gems: {
    cat_patisserie: { top: [400, 352], left: [118, 946], right: [688, 952], bottom: [405, 1232] },
    classic_grid: { top: [400, 405], left: [118, 880], right: [682, 872], bottom: [395, 1126] },
  },
  grid: {
    cat_patisserie: { top: [386, 354], left: [140, 968], right: [675, 975], bottom: [405, 1234] },
    classic_grid: { top: [462, 385], left: [122, 845], right: [680, 916], bottom: [240, 1130] },
  },
  habitat: {
    cat_patisserie: { top: [405, 320], left: [116, 955], right: [690, 950], bottom: [360, 1168] },
    classic_grid: { top: [400, 330], left: [110, 838], right: [690, 858], bottom: [400, 1140] },
  },
  gizmos: {
    cat_patisserie: { top: [395, 370], left: [125, 962], right: [678, 962], bottom: [405, 1230] },
    classic_grid: { top: [505, 348], left: [140, 842], right: [662, 886], bottom: [390, 1158] },
  },
  island: {
    cat_patisserie: { top: [395, 440], left: [148, 945], right: [672, 940], bottom: [520, 1172] },
    classic_grid: { top: [405, 402], left: [112, 908], right: [688, 905], bottom: [390, 1140] },
  },
};

export function roomAnchors(gameId: string, themeId: string): SeatAnchors {
  const e = RS_SEAT_ANCHORS[gameId] || RS_SEAT_ANCHORS.gems;
  return (themeId === 'classic_grid' ? e.classic_grid : e.cat_patisserie) || e.cat_patisserie;
}

/** 场景图上下纯色背景带采样色（用于铺满全屏时的底色渐变，与图无缝衔接） */
export function roomSceneTone(themeId: string): [string, string] {
  return themeId === 'classic_grid' ? ['#E7D1AD', '#E6D2B1'] : ['#F4DCC5', '#F0CDC0'];
}

export type RoomScenePal = {
  surface: string;
  alt: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accentSoft: string;
  accentDark: string;
  line: string;
  success: string;
  mutedChip: string;
  font: string;
};

export type RoomCfgRow = {
  label: string;
  labels: string[];
  values: Array<string | number>;
  selected: number;
  idPrefix: string;
  /** 传入时该行可点选（房主）；不传为只读显示 */
  onPick?: (value: any) => void;
};

export type RoomSceneMenu = {
  open: boolean;
  setOpen: (open: boolean) => void;
  rows: RoomCfgRow[];
  extraH?: number;
  extraDraw?: (c: any, x: number, y: number, w: number) => void;
  notes?: string[];
};

export type RoomLeaveSpec = {
  open: boolean;
  title: string;
  body: string;
  stay: string;
  go: string;
  onStay: () => void;
  onGo: () => void;
};

export type RoomSceneOpts = {
  c: any;
  vx: number;
  vy: number;
  vw: number;
  vh: number;
  topbarY: number;
  usableBottom: number;
  pal: RoomScenePal;
  images: Record<string, any>;
  scenePath: string;
  gameId: string;
  themeId: string;
  t: (key: string, params?: Record<string, string | number>) => string;
  room: any;
  members: any[];
  isHost: boolean;
  maxPlayers: number;
  /** 房主：主按钮文案与是否可点（canStart） */
  startLabel: string;
  canStart: boolean;
  onStart: () => void;
  /** 非房主：准备 / 取消准备 */
  readyLabel: string;
  readyOn: boolean;
  onReady: () => void;
  onBack: () => void;
  onCopy: () => void;
  onShare: () => void;
  onAddBot: () => void;
  onRemoveBot: (pid: string) => void;
  avatarPath: (m: any, seatIndex: number) => string;
  botStyle?: (m: any) => { soft: string; main: string } | null;
  /** 点自己的名牌（如波多黎各：点名牌打开「选一位角色来扮演」；不传则名牌不可点） */
  onSelfTap?: (m: any) => void;
  /** 自己的名牌下方的小提示（配合 onSelfTap，例如「点名牌换扮演角色」） */
  selfTapHint?: string;
  hit: (id: string, x: number, y: number, w: number, h: number, fn: () => void) => void;
  menu: RoomSceneMenu;
  leave: RoomLeaveSpec | null;
  code: string;
  statusLine: string;
};

/* ------------------------------ 绘制小工具 ------------------------------ */

function rsClamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rsSetFont(c: any, size: number, weight: number, font: string): void {
  c.font = `${weight >= 700 ? 'bold' : weight} ${size}px ${font}`;
}

function rsText(
  c: any,
  str: string,
  x: number,
  y: number,
  size: number,
  weight: number,
  color: string,
  font: string,
  align: 'left' | 'center' | 'right' = 'left',
): void {
  rsSetFont(c, size, weight, font);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

/** 先按目标字号设好字体再省略，避免用上一段的字号误测宽度 */
function rsFit(c: any, str: string, maxW: number, size: number, weight: number, font: string): string {
  rsSetFont(c, size, weight, font);
  if (maxW <= 0) return '';
  if (c.measureText(str).width <= maxW) return str;
  const chars = Array.from(str);
  while (chars.length > 1 && c.measureText(`${chars.join('')}…`).width > maxW) chars.pop();
  return `${chars.join('')}…`;
}

function rsWrapLines(c: any, str: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const ch of Array.from(para)) {
      if (line && c.measureText(line + ch).width > maxW) {
        out.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

function rsFillCircle(c: any, cx: number, cy: number, r: number, fill: string): void {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function rsContainImg(c: any, img: any, x: number, y: number, w: number, h: number): boolean {
  if (!img) return false;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const sc = Math.min(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

function rsCard(c: any, pal: RoomScenePal, x: number, y: number, w: number, h: number, r: number, fill: string, lip = 0): void {
  if (lip > 0) fillRRon(c, x, y + lip, w, h, r, rgba(pal.muted, 0.28));
  fillRRon(c, x, y, w, h, r, fill);
  strokeRRon(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(1, r - 0.75), pal.line, 1.5);
}

/** 滑块（设置）图标：三条横线 + 三个旋钮 */
function rsSlidersIcon(c: any, cx: number, cy: number, color: string): void {
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  const half = 8;
  for (const off of [-5, 0, 5]) {
    c.beginPath();
    c.moveTo(cx - half, cy + off);
    c.lineTo(cx + half, cy + off);
    c.stroke();
  }
  const knobs = [-3, 4, -1];
  for (let i = 0; i < 3; i++) {
    const kx = cx + knobs[i];
    const ky = cy - 5 + i * 5;
    rsFillCircle(c, kx, ky, 2.6, color);
  }
  c.restore();
}

function rsAvatar(
  c: any,
  pal: RoomScenePal,
  images: Record<string, any>,
  imgPath: string,
  cx: number,
  cy: number,
  r: number,
  name: string,
  soft: string,
  main: string,
): void {
  const img = imgPath ? images[imgPath] : null;
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fillStyle = soft;
  c.fill();
  c.clip();
  if (!img || !rsContainImg(c, img, cx - r, cy - r, r * 2, r * 2)) {
    rsText(c, Array.from(name || '?')[0] || '?', cx, cy + 0.5, Math.max(9, r * 1.05), 800, main, pal.font, 'center');
  }
  c.restore();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.strokeStyle = mixHex(pal.muted, 22, pal.surface);
  c.lineWidth = 1.5;
  c.stroke();
}

/* ------------------------------ 主绘制 ------------------------------ */

export function drawOnlineRoomScene(o: RoomSceneOpts): void {
  const c = o.c;
  const P = o.pal;
  const font = P.font;
  const vx = o.vx;
  const vy = o.vy;
  const vw = o.vw;
  const vh = o.vh;
  const tbY = o.topbarY;
  const usableBottom = o.usableBottom;
  const isHost = o.isHost;
  const members = o.members;

  /* ---------- 1. 全屏底色渐变 + 场景插画（按宽度铺满，上下居中裁切纯色背景带） ---------- */
  const [bandTop, bandBot] = roomSceneTone(o.themeId);
  const baseGrad = c.createLinearGradient(0, vy, 0, vy + vh);
  baseGrad.addColorStop(0, bandTop);
  baseGrad.addColorStop(1, bandBot);
  c.fillStyle = baseGrad;
  c.fillRect(vx, vy, vw, vh);

  const cardX = 14;
  const cardW = RS_DESIGN_W - 28;
  const cardY = tbY + 46;
  const cardH = 58;
  const dockH = 46;
  const btnY = usableBottom - 10 - dockH;
  const sceneTop = cardY + cardH + 8;
  const sceneBot = btnY - 10;
  const sceneH = Math.max(180, sceneBot - sceneTop);
  // 场景图宽度最多略宽于设计稿（430）：矮屏（如 375×667）世界视口更宽时不再放大插画，
  // 避免上下纯色背景带被裁掉后把底部自座位名牌挤出画面；两侧用同色底渐变自然过渡。
  const sceneW = Math.min(vw, 430);
  const sImg = sceneW / RS_IMG_W;
  const imgH = RS_IMG_H * sImg;
  const imgX = vx + (vw - sceneW) / 2;
  const imgY = sceneTop - (imgH - sceneH) / 2;
  const sceneImg = o.scenePath ? o.images[o.scenePath] : null;
  if (sceneImg) {
    c.save();
    c.beginPath();
    c.rect(vx, sceneTop, vw, sceneH);
    c.clip();
    c.drawImage(sceneImg, imgX, imgY, sceneW, imgH);
    c.restore();
  } else {
    // 图未加载完成时：柔和的圆角底板占位，避免顶部/底部纯色空白
    c.save();
    c.beginPath();
    c.rect(vx, sceneTop, vw, sceneH);
    c.clip();
    fillRRon(c, vx + 10, sceneTop + 8, vw - 20, sceneH - 16, 24, rgba('#FFFFFF', 0.28));
    c.restore();
  }

  /* ---------- 2. 顶栏：返回圆钮 + 联机房间名 ---------- */
  const backCx = 27;
  const backCy = tbY + 22;
  rsFillCircle(c, backCx, backCy + 1.5, 17, rgba(P.muted, 0.22));
  rsFillCircle(c, backCx, backCy, 17, rgba(P.surface, 0.94));
  c.beginPath();
  c.arc(backCx, backCy, 17, 0, Math.PI * 2);
  c.strokeStyle = mixHex(P.muted, 26, P.surface);
  c.lineWidth = 1.8;
  c.stroke();
  drawIconOn(c, 'chevronLeft', backCx, backCy, 18, P.text);
  o.hit('online:back', 6, tbY + 2, 44, 40, () => o.onBack());
  rsText(c, rsFit(c, o.t('game.remote.title'), 240, 16, 700, font), 54, tbY + 22.4, 16, 700, P.text, font);

  /* ---------- 3. 房号卡片 ---------- */
  rsCard(c, P, cardX, cardY, cardW, cardH, 18, rgba(P.surface, 0.94), 1.5);
  rsText(c, o.t('game.remote.codeLabel'), cardX + 16, cardY + 13.5, 9.4, 700, P.muted, font);
  const codeStr = String(o.code || '').replace(/(\d{3})(\d{3})/, '$1 $2');
  rsText(c, codeStr, cardX + 16, cardY + 33.5, 23, 800, P.text, font);
  rsText(c, rsFit(c, o.statusLine, cardW - 16 - 12 - 112 - 10, 9.4, 700, font), cardX + 16, cardY + 48.5, 9.4, 700, P.muted, font);
  const bw2 = 52;
  const bh2 = 26;
  const bgap = 6;
  const shareX = cardX + cardW - 12 - bw2;
  const copyX = shareX - bgap - bw2;
  const btnCY = cardY + (cardH - bh2) / 2;
  // 复制（描边小钮）
  rsCard(c, P, copyX, btnCY, bw2, bh2, 13, rgba(P.surface, 0.92));
  rsText(c, o.t('game.remote.copy'), copyX + bw2 / 2, btnCY + bh2 / 2 + 0.4, 10.5, 800, P.accentDark, font, 'center');
  o.hit('online:copy', copyX, btnCY, bw2, bh2, () => o.onCopy());
  // 分享（柔和强调色小钮）
  fillRRon(c, shareX, btnCY, bw2, bh2, 13, P.accentSoft);
  strokeRRon(c, shareX + 0.75, btnCY + 0.75, bw2 - 1.5, bh2 - 1.5, 12.25, mixHex(P.accentDark, 26, P.accentSoft), 1.5);
  rsText(c, o.t('game.remote.share'), shareX + bw2 / 2, btnCY + bh2 / 2 + 0.4, 10.5, 800, P.accentDark, font, 'center');
  o.hit('online:share', shareX, btnCY, bw2, bh2, () => o.onShare());

  /* ---------- 4. 围坐席位名牌 ---------- */
  const anchors = roomAnchors(o.gameId, o.themeId);
  const maxSeats = rsClamp(Number(o.maxPlayers) || 4, 1, 4);
  const self = members.find((m: any) => m && m.isSelf) || members[0] || null;
  const others = members.filter((m: any) => m !== self);
  const seatMember: Record<SeatKey, any | null> = {
    bottom: self,
    top: others[0] || null,
    left: others[1] || null,
    right: others[2] || null,
  };
  const seatOrder: SeatKey[] = (['bottom', 'top', 'left', 'right'] as SeatKey[]).slice(0, maxSeats);
  let addBotIdx = 0;

  for (const sk of seatOrder) {
    const a = anchors[sk];
    const rawX = imgX + a[0] * sImg;
    const ay = imgY + a[1] * sImg;
    const m = seatMember[sk];
    if (m) {
      const isBot = !!m.isBot;
      const name = String(m.nickname || '');
      const nameShown = rsFit(c, name, 62, 11.5, 700, font);
      const nameW = c.measureText(nameShown).width;
      const showRemove = isHost && isBot;
      const pw = 4 + 22 + 5 + nameW + (showRemove ? 19 : 8);
      const ph = 30;
      const px = rsClamp(rawX - pw / 2, 6, RS_DESIGN_W - 6 - pw);
      const py = ay - ph / 2;
      const pcx = px + pw / 2;
      // 名牌底
      fillRRon(c, px, py + 1.6, pw, ph, 15, rgba(P.muted, 0.3));
      fillRRon(c, px, py, pw, ph, 15, rgba(P.surface, 0.95));
      strokeRRon(
        c,
        px + 0.75,
        py + 0.75,
        pw - 1.5,
        ph - 1.5,
        14.25,
        m.online === false && !isBot ? rgba(P.muted, 0.5) : mixHex(P.muted, 30, P.surface),
        1.5,
      );
      // 头像
      const soft0 = isBot && o.botStyle ? (o.botStyle(m) || { soft: P.accentSoft, main: P.accentDark }) : { soft: P.accentSoft, main: P.accentDark };
      rsAvatar(c, P, o.images, o.avatarPath(m, seatOrder.indexOf(sk)), px + 15, ay, 11, name, soft0.soft, soft0.main);
      // 昵称
      rsText(c, nameShown, px + 31, ay + 0.3, 11.5, 700, m.online === false && !isBot ? P.muted : P.text, font);
      // 身份 / 准备状态小标签（名牌下方居中）
      const tags: Array<{ str: string; kind: 'primary' | 'soft' | 'success' | 'muted' }> = [];
      if (m.isHost) tags.push({ str: o.t('game.room.host'), kind: 'primary' });
      if (m.isSelf) tags.push({ str: o.t('game.you'), kind: 'soft' });
      if (isBot) tags.push({ str: o.t('game.room.bot'), kind: 'soft' });
      if (!isBot && !m.isHost) {
        tags.push(m.ready ? { str: o.t('game.remote.readyDone'), kind: 'success' } : { str: o.t('game.remote.unready'), kind: 'muted' });
      }
      if (!isBot && m.online === false) tags.push({ str: o.t('game.remote.offline'), kind: 'muted' });
      if (tags.length) {
        rsSetFont(c, 8.2, 800, font);
        const widths = tags.map((tg) => Math.min(74, c.measureText(tg.str).width) + 12);
        const totalW = widths.reduce((s, w) => s + w, 0) + 3 * (tags.length - 1);
        let tx = rsClamp(pcx - totalW / 2, 4, RS_DESIGN_W - 4 - totalW);
        const chipY = ay + 14 + 6.5;
        for (let ti = 0; ti < tags.length; ti++) {
          const tg = tags[ti];
          const tw = widths[ti];
          let fill = P.primary;
          let fg = P.onPrimary;
          if (tg.kind === 'soft') {
            fill = P.accentSoft;
            fg = P.accentDark;
          } else if (tg.kind === 'success') {
            fill = P.success;
            fg = '#FFFFFF';
          } else if (tg.kind === 'muted') {
            fill = P.mutedChip;
            fg = P.muted;
          }
          fillRRon(c, tx, chipY - 7, tw, 14, 7, fill);
          rsText(c, rsFit(c, tg.str, tw - 4, 8.2, 800, font), tx + tw / 2, chipY + 0.3, 8.2, 800, fg, font, 'center');
          tx += tw + 3;
        }
      }
      // 自己的名牌可点（如波多黎各：点名牌换一位扮演角色）
      if (o.onSelfTap && m.isSelf && !isBot) {
        if (o.selfTapHint) {
          rsSetFont(c, 8.4, 800, font);
          const hint = rsFit(c, o.selfTapHint, 132, 8.4, 800, font);
          const hw = c.measureText(hint).width + 14;
          const hx = rsClamp(pcx - hw / 2, 4, RS_DESIGN_W - 4 - hw);
          const hy = ay + 29.5;
          fillRRon(c, hx, hy, hw, 15.5, 7.75, P.accentSoft);
          strokeRRon(c, hx + 0.75, hy + 0.75, hw - 1.5, 14, 7, mixHex(P.accentDark, 26, P.accentSoft), 1.2);
          rsText(c, hint, hx + hw / 2, hy + 8.1, 8.4, 800, P.accentDark, font, 'center');
        }
        o.hit(`online:selfTap:${m.pid}`, px - 3, py - 3, pw + 6, ph + 6, () => o.onSelfTap!(m));
      }
      // 机器人移除按钮（名牌右上角小圆 ×）
      if (showRemove) {
        const rx = px + pw - 3;
        const ry = py + 3;
        rsFillCircle(c, rx, ry, 8.5, P.surface);
        c.beginPath();
        c.arc(rx, ry, 8.5, 0, Math.PI * 2);
        c.strokeStyle = mixHex(P.muted, 30, P.surface);
        c.lineWidth = 1.4;
        c.stroke();
        drawIconOn(c, 'close', rx, ry, 9, P.muted);
        o.hit(`online:removeBot:${m.pid}`, rx - 12, ry - 12, 24, 24, () => o.onRemoveBot(String(m.pid)));
      }
    } else {
      // 空位：虚线名牌（房主可点「加机器人」，其他人显示「空位」）
      const label = isHost ? o.t('game.remote.addBot') : o.t('game.remote.seatEmpty');
      rsSetFont(c, 10.2, 700, font);
      const tw = Math.min(88, c.measureText(label).width);
      const pw = tw + (isHost ? 12 + 14 : 20);
      const ph = 28;
      const px = rsClamp(rawX - pw / 2, 6, RS_DESIGN_W - 6 - pw);
      const py = ay - ph / 2;
      fillRRon(c, px, py, pw, ph, 14, rgba(P.surface, 0.74));
      c.save();
      c.setLineDash([4, 3]);
      strokeRRon(c, px + 0.75, py + 0.75, pw - 1.5, ph - 1.5, 13.25, rgba(P.muted, 0.55), 1.5);
      c.restore();
      if (isHost) {
        drawIconOn(c, 'plus', px + 16, ay, 11, P.accentDark);
        rsText(c, rsFit(c, label, tw, 10.2, 700, font), px + 25, ay + 0.3, 10.2, 700, P.accentDark, font);
        const hid = addBotIdx === 0 ? 'online:addBot' : `online:addBot:${addBotIdx}`;
        addBotIdx += 1;
        o.hit(hid, px, py, pw, ph, () => o.onAddBot());
      } else {
        rsText(c, rsFit(c, label, tw, 10.2, 700, font), px + pw / 2, ay + 0.3, 10.2, 700, P.muted, font, 'center');
      }
    }
  }

  /* ---------- 5. 底部操作栏：设置钮 + 主按钮（开始 / 准备） ---------- */
  const setX = 18;
  const setW = 48;
  fillRRon(c, setX, btnY + 2.4, setW, dockH, 16, rgba(P.muted, 0.3));
  fillRRon(c, setX, btnY, setW, dockH, 16, rgba(P.surface, 0.95));
  strokeRRon(c, setX + 0.75, btnY + 0.75, setW - 1.5, dockH - 1.5, 15.25, mixHex(P.muted, 28, P.surface), 1.5);
  rsSlidersIcon(c, setX + setW / 2, btnY + dockH / 2, P.accentDark);
  o.hit('online:config', setX, btnY, setW, dockH, () => o.menu.setOpen(true));

  const mainX = setX + setW + 8;
  const mainW = RS_DESIGN_W - 18 - mainX;
  const isPrimary = isHost ? o.canStart : !o.readyOn;
  if (isPrimary) {
    fillRRon(c, mainX, btnY + 2.6, mainW, dockH, 16, mixHex(P.primary, 58, '#000000'));
    fillRRon(c, mainX, btnY, mainW, dockH, 16, P.primary);
    strokeRRon(c, mainX + 0.75, btnY + 0.75, mainW - 1.5, dockH - 1.5, 15.25, rgba('#FFFFFF', 0.5), 1.5);
    rsText(c, rsFit(c, isHost ? o.startLabel : o.readyLabel, mainW - 20, 14.5, 800, font), mainX + mainW / 2, btnY + dockH / 2 + 0.5, 14.5, 800, P.onPrimary, font, 'center');
  } else {
    fillRRon(c, mainX, btnY + 2.4, mainW, dockH, 16, rgba(P.muted, 0.26));
    fillRRon(c, mainX, btnY, mainW, dockH, 16, rgba(P.surface, 0.95));
    strokeRRon(c, mainX + 0.75, btnY + 0.75, mainW - 1.5, dockH - 1.5, 15.25, mixHex(P.muted, 30, P.surface), 1.5);
    rsText(c, rsFit(c, isHost ? o.startLabel : o.readyLabel, mainW - 20, 14.5, 800, font), mainX + mainW / 2, btnY + dockH / 2 + 0.5, 14.5, 800, P.muted, font, 'center');
  }
  if (isHost) o.hit('online:start', mainX, btnY, mainW, dockH, () => o.onStart());
  else o.hit('online:ready', mainX, btnY, mainW, dockH, () => o.onReady());

  /* ---------- 6. 房间设置抽屉（房主可点选；其他人只读） ---------- */
  const menu = o.menu;
  if (menu.open) {
    const sheetX = 10;
    const sheetW = RS_DESIGN_W - 20;
    const padX = 18;
    const innerW = sheetW - padX * 2;
    const padTop = 16;
    const headH = 30;
    const rowH = 16 + 5 + 32 + 8;
    const notes = (menu.notes || []).filter((s) => !!s);
    rsSetFont(c, 9.6, 600, font);
    const noteLines: string[] = [];
    for (const n of notes) for (const ln of rsWrapLines(c, n, innerW)) noteLines.push(ln);
    let bodyH = padTop + headH + menu.rows.length * rowH + (menu.extraH || 0);
    if (noteLines.length) bodyH += noteLines.length * 13 + 8;
    bodyH += 14;
    const sheetY = Math.max(tbY + 52, usableBottom - bodyH);
    const sheetH = usableBottom - sheetY;
    // 遮罩
    c.fillStyle = rgba(P.text, 0.42);
    c.fillRect(vx, vy, vw, vh);
    o.hit('online:sheetScrim', vx, vy, vw, vh, () => menu.setOpen(false));
    // 面板
    fillRRon(c, sheetX, sheetY + 2, sheetW, sheetH, 22, rgba(P.muted, 0.3));
    fillRRon(c, sheetX, sheetY, sheetW, sheetH, 22, P.surface);
    strokeRRon(c, sheetX + 0.75, sheetY + 0.75, sheetW - 1.5, sheetH - 1.5, 21.25, P.line, 1.5);
    o.hit('online:sheetPanel', sheetX, sheetY, sheetW, sheetH, () => {});
    // 标题 + 关闭
    const headY = sheetY + padTop + 11;
    rsText(c, o.t('game.remote.settings'), sheetX + padX, headY + 0.5, 13.5, 800, P.text, font);
    const clCx = sheetX + sheetW - padX - 12;
    rsFillCircle(c, clCx, headY, 13, P.mutedChip);
    drawIconOn(c, 'close', clCx, headY, 12, P.muted);
    o.hit('online:sheetClose', clCx - 16, headY - 16, 32, 32, () => menu.setOpen(false));
    // 配置行
    let yy = sheetY + padTop + headH;
    for (const row of menu.rows) {
      rsText(c, row.label, sheetX + padX, yy + 8, 10.6, 800, P.accentDark, font);
      const ro = !row.onPick;
      if (ro) {
        rsText(c, rsFit(c, row.labels[row.selected] || '', innerW - 120, 10, 700, font), sheetX + padX + innerW, yy + 8, 10, 700, P.muted, font, 'right');
      }
      const sy = yy + 16 + 5;
      const gap = 6;
      const n = row.labels.length;
      const cw = (innerW - gap * (n - 1)) / n;
      const sh = 32;
      for (let i = 0; i < n; i++) {
        const x0 = sheetX + padX + i * (cw + gap);
        const on = i === row.selected;
        if (on) {
          if (!ro) fillRRon(c, x0, sy + 2, cw, sh, 12, mixHex(P.primary, 58, '#000000'));
          fillRRon(c, x0, sy, cw, sh, 12, P.primary);
          strokeRRon(c, x0 + 0.75, sy + 0.75, cw - 1.5, sh - 1.5, 11.25, rgba('#FFFFFF', 0.55), 1.5);
          rsText(c, rsFit(c, row.labels[i], cw - 8, 11, 800, font), x0 + cw / 2, sy + sh / 2 + 0.4, 11, 800, P.onPrimary, font, 'center');
        } else {
          fillRRon(c, x0, sy, cw, sh, 12, rgba(P.alt, 0.96));
          strokeRRon(c, x0 + 0.75, sy + 0.75, cw - 1.5, sh - 1.5, 11.25, mixHex(P.muted, 22, P.alt), 1.5);
          rsText(c, rsFit(c, row.labels[i], cw - 8, 11, 800, font), x0 + cw / 2, sy + sh / 2 + 0.4, 11, 800, ro ? P.muted : P.text, font, 'center');
        }
        if (!ro && row.onPick) {
          const val = row.values[i];
          o.hit(`${row.idPrefix}:${val}`, x0, sy, cw, sh, () => row.onPick && row.onPick(val));
        }
      }
      yy += rowH;
    }
    if (menu.extraDraw) {
      menu.extraDraw(c, sheetX + padX, yy, innerW);
      yy += menu.extraH || 0;
    }
    if (noteLines.length) {
      rsSetFont(c, 9.6, 600, font);
      c.fillStyle = P.muted;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const ln of noteLines) {
        c.fillText(ln, sheetX + padX, yy + 6.5);
        yy += 13;
      }
    }
  }

  /* ---------- 7. 离开确认弹窗 ---------- */
  const leave = o.leave;
  if (leave && leave.open) {
    c.fillStyle = rgba(P.text, 0.45);
    c.fillRect(vx, vy, vw, vh);
    o.hit('online:leaveScrim', vx, vy, vw, vh, () => leave.onStay());
    const w = 320;
    rsSetFont(c, 11.5, 700, font);
    const bodyLines = rsWrapLines(c, leave.body, w - 44);
    const h = 44 + bodyLines.length * 17 + 18 + 38 + 16;
    const dx = (RS_DESIGN_W - w) / 2;
    const dy = (844 - h) / 2 - 12;
    fillRRon(c, dx, dy + 2, w, h, 22, rgba(P.muted, 0.3));
    fillRRon(c, dx, dy, w, h, 22, P.surface);
    strokeRRon(c, dx + 0.75, dy + 0.75, w - 1.5, h - 1.5, 21.25, P.line, 1.5);
    o.hit('online:leavePanel', dx, dy, w, h, () => {});
    rsText(c, leave.title, dx + w / 2, dy + 29, 14, 800, P.text, font, 'center');
    rsSetFont(c, 11.5, 600, font);
    c.fillStyle = P.muted;
    let ty = dy + 46;
    for (const line of bodyLines) {
      c.fillText(line, dx + w / 2, ty + 8);
      ty += 17;
    }
    const dby = dy + h - 16 - 38;
    const bw3 = (w - 32 - 10) / 2;
    // 再待会儿（描边）
    fillRRon(c, dx + 16, dby + 1.8, bw3, 38, 13, rgba(P.muted, 0.26));
    fillRRon(c, dx + 16, dby, bw3, 38, 13, rgba(P.surface, 0.95));
    strokeRRon(c, dx + 16 + 0.75, dby + 0.75, bw3 - 1.5, 38 - 1.5, 12.25, mixHex(P.muted, 30, P.surface), 1.5);
    rsText(c, leave.stay, dx + 16 + bw3 / 2, dby + 19.5, 12, 800, P.muted, font, 'center');
    o.hit('online:leaveStay', dx + 16, dby, bw3, 38, () => leave.onStay());
    // 离开（主色）
    const lx = dx + 16 + bw3 + 10;
    fillRRon(c, lx, dby + 2, bw3, 38, 13, mixHex(P.primary, 58, '#000000'));
    fillRRon(c, lx, dby, bw3, 38, 13, P.primary);
    strokeRRon(c, lx + 0.75, dby + 0.75, bw3 - 1.5, 38 - 1.5, 12.25, rgba('#FFFFFF', 0.5), 1.5);
    rsText(c, leave.go, lx + bw3 / 2, dby + 19.5, 12, 800, P.onPrimary, font, 'center');
    o.hit('online:leaveGo', lx, dby, bw3, 38, () => leave.onGo());
  }

}
