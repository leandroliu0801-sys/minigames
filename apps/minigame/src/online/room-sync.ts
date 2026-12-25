/**
 * 联机同步的小工具（客户端渲染器 / 联机会话 / 云函数房间内核共用；纯函数、零依赖）
 *
 * 背景：联机对局每 2~3 秒会 sync 一次，若每次都把整个 PublicRoom（含整局事件历史，4 人局可达 60KB+）
 * 全量回传并整屏重绘，弱网下会拖慢响应、触发超时（「网络开小差」）并导致操作后界面长时间无反馈。
 * 这里做两件小事：
 *   1) roomSig：只对「影响界面」的公开字段做轻量签名。sync 带上本地签名，服务端比对一致时只回
 *      一个极小的 unchanged 包（不回 view / actions / events / chat），客户端也无需重绘。
 *   2) mergeIncomingRoom：服务端支持按 sinceSeq 增量下发 events（eventsDelta / eventsBaseSeq），
 *      客户端把增量事件与本地已有事件按 seq 去重合并回完整历史，对外接口保持不变。
 */

/** 轻量签名：覆盖所有会影响界面展示的公开字段（不含 view / actions / events / serverNow） */
export function roomSig(room: any): string {
  if (!room || typeof room !== 'object') return '';
  const members = Array.isArray(room.members) ? room.members : [];
  const chat = Array.isArray(room.chat) ? room.chat : [];
  const lastChat = chat.length ? chat[chat.length - 1] : null;
  const cfg = room.config && typeof room.config === 'object' ? room.config : null;
  const cfgPairs = cfg
    ? Object.keys(cfg)
        .sort()
        .map((k) => [k, cfg[k]])
    : [];
  return JSON.stringify([
    room.code || '',
    room.gameId || '',
    room.status || '',
    Number(room.stateVersion) || 0,
    Number(room.seq) || 0,
    room.selfPid || '',
    room.isHost ? 1 : 0,
    room.canStart ? 1 : 0,
    Number(room.startedAt) || 0,
    Number(room.endedAt) || 0,
    Number(room.turnStartedAt) || 0,
    Number(room.turnDeadline) || 0,
    room.ended ? 1 : 0,
    room.rankings || null,
    cfgPairs,
    members.map((m: any) => [
      Number(m.seat) || 0,
      m.pid || '',
      m.nickname || '',
      m.avatar || '',
      m.isBot ? 1 : 0,
      m.isHost ? 1 : 0,
      m.ready ? 1 : 0,
      m.isSelf ? 1 : 0,
      m.online ? 1 : 0,
      m.left ? 1 : 0,
    ]),
    [chat.length, lastChat ? lastChat.id : 0, lastChat ? lastChat.ts : 0],
  ]);
}

/**
 * 合并服务端返回的房间快照：若为事件增量（eventsDelta），把新增事件与本地旧事件按 seq 去重合并；
 * 否则原样返回（服务端未开启增量 / 首次进入对局的完整快照）。返回值是一个新的 room 对象。
 */
export function mergeIncomingRoom(prev: any, room: any): any {
  if (!room || typeof room !== 'object') return room;
  if (!room.eventsDelta) return room;
  const base = Number(room.eventsBaseSeq) || 0;
  const bySeq = new Map<number, any>();
  const prevEvents = prev && Array.isArray(prev.events) ? prev.events : [];
  for (const e of prevEvents) {
    if (e && typeof e.seq === 'number' && e.seq <= base) bySeq.set(e.seq, e);
  }
  for (const e of Array.isArray(room.events) ? room.events : []) {
    if (e && typeof e.seq === 'number') bySeq.set(e.seq, e);
  }
  const merged = Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
  return { ...room, events: merged, eventsDelta: false, eventsBaseSeq: 0 };
}
