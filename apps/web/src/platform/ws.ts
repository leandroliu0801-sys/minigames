import type { ClientEvent, ServerEvent } from '@boardgame/shared';

export type ConnectionState = 'connecting' | 'online' | 'reconnecting' | 'offline';

interface RoomSocketHandlers {
  onEvent: (ev: ServerEvent) => void;
  onConnection: (state: ConnectionState) => void;
}

/**
 * 房间 WebSocket 客户端：
 * - join(roomCode, token) 建立连接并发送 room:join
 * - 非主动断开时自动重连（1s / 2s / 3s 退避），重连成功后重新 room:join，
 *   服务端会补发 room:state + game:view（或 game:ended），实现无感恢复
 * - 20s 心跳 ping，防止中间代理断开空闲连接
 */
export class RoomSocket {
  private ws: WebSocket | null = null;
  private joinPayload: { roomCode: string; token: string } | null = null;
  private closedByUser = false;
  private attempts = 0;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;

  constructor(private handlers: RoomSocketHandlers) {}

  join(roomCode: string, token: string): void {
    this.teardown(false);
    this.closedByUser = false;
    this.attempts = 0;
    this.joinPayload = { roomCode, token };
    this.open();
  }

  send(ev: ClientEvent): boolean {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(ev));
      return true;
    } catch {
      return false;
    }
  }

  leave(notifyServer = true): void {
    this.teardown(notifyServer);
    this.handlers.onConnection('offline');
  }

  private teardown(notifyServer: boolean): void {
    this.closedByUser = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    const ws = this.ws;
    this.ws = null;
    this.joinPayload = null;
    if (!ws) return;
    if (notifyServer && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'room:leave' } satisfies ClientEvent));
      } catch {
        /* ignore */
      }
    }
    try {
      ws.close(1000, 'leave');
    } catch {
      /* ignore */
    }
  }

  private open(): void {
    const payload = this.joinPayload;
    if (!payload) return;
    this.handlers.onConnection(this.attempts === 0 ? 'connecting' : 'reconnecting');
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      const first = this.attempts === 0;
      this.attempts = 0;
      this.handlers.onConnection('online');
      this.sendRaw(ws, { type: 'room:join', roomCode: payload.roomCode, token: payload.token });
      this.startHeartbeat();
      if (!first) {
        // 重连后补一次心跳，确保链路活跃
        this.sendRaw(ws, { type: 'ping' });
      }
    };
    ws.onmessage = (e: MessageEvent) => {
      if (this.ws !== ws) return;
      try {
        const ev = JSON.parse(String(e.data)) as ServerEvent;
        if (ev && typeof ev.type === 'string') this.handlers.onEvent(ev);
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopHeartbeat();
      if (this.closedByUser || !this.joinPayload) {
        this.handlers.onConnection('offline');
        return;
      }
      this.scheduleReconnect();
    };
    ws.onerror = () => {
      /* onclose 紧随其后 */
    };
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || !this.joinPayload) return;
    this.attempts += 1;
    this.handlers.onConnection('reconnecting');
    const delay = Math.min(1000 * this.attempts, 3000);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, delay);
  }

  private sendRaw(ws: WebSocket, ev: ClientEvent): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(ev));
    } catch {
      /* ignore */
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) this.sendRaw(this.ws, { type: 'ping' });
    }, 20000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}
