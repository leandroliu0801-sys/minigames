/**
 * S7 · 联机会话（服务端权威）
 *
 * 渲染器在联机模式下不再持有内核 state：玩家视图 / 事件 / 合法操作 / 倒计时截止时间全部来自云函数
 * `sync` / `move` 返回的 PublicRoom（只含自己的 playerView）；提交操作走 `move`，由云函数校验回合归属并 applyAction。
 * 本模块实现 GemsSessionLike，与单机 GemsSession 同一套渲染器交互。
 */
import type { GemsAction, GemsConfig, GemsPlayerView, GemsRanking } from '@boardgame/gems-core';
import type { ValidActionDescriptor } from '@boardgame/engine-core';
import { mergeIncomingRoom, roomSig } from '../../online/room-sync.ts';
import type {
  GemsDebugEvent,
  GemsSessionLike,
  GemsSessionPlayer,
  GemsSubmitResult,
} from './session.ts';

export type OnlineCloud = (action: string, payload?: Record<string, any>, timeoutMs?: number) => Promise<any | null>;

export type OnlineSessionOptions = {
  code: string;
  selfName: string;
  botNames: string[];
  room: any;
  call: OnlineCloud;
  /** 服务端返回新房间快照（move/sync 响应）后通知渲染器重绘 */
  onUpdate: () => void;
  /** 操作被服务端拒绝 / 网络失败（错误码） */
  onError: (code: string) => void;
};

/** 错误码 → 主题词表 key（两套主题都提供这些 key；内核 errorCode 走 game.err.<CODE>） */
export const ROOM_ERROR_KEYS: Record<string, string> = {
  ROOM_NOT_FOUND: 'game.remote.err.notFound',
  ROOM_FULL: 'game.remote.err.full',
  ROOM_STARTED: 'game.remote.err.started',
  ROOM_ENDED: 'game.remote.err.ended',
  BAD_CODE: 'game.remote.err.badCode',
  NOT_IN_ROOM: 'game.remote.err.notInRoom',
  NETWORK: 'game.remote.err.network',
  BUSY: 'game.remote.err.network',
  UNKNOWN_ACTION: 'game.remote.err.network',
  UNKNOWN_GAME: 'game.remote.err.unknownGame',
  NEED_MORE_PLAYERS: 'game.room.needMore',
  NOT_ALL_READY: 'game.remote.err.notAllReady',
  NOT_HOST: 'game.remote.err.notHost',
  ROOM_NOT_STARTED: 'game.remote.err.notStarted',
  ROOM_NOT_ENDED: 'game.remote.err.notStarted',
  BOT_NOT_FOUND: 'game.remote.err.network',
  CODE_EXHAUSTED: 'game.remote.err.network',
  GAME_OVER: 'game.remote.err.ended',
  NOT_YOUR_TURN: 'game.remote.err.notYourTurn',
};

/** 联机错误码 → 是否内核错误（使用 game.err.<CODE> 文案） */
export function isEngineErrorCode(code: string): boolean {
  return !!code && /^[A-Z][A-Z_]+$/.test(code) && !(code in ROOM_ERROR_KEYS);
}

export class OnlineGemsSession implements GemsSessionLike {
  readonly code: string;
  room: any;
  selfName: string;
  botNames: string[];
  private cloud: OnlineCloud;
  private onUpdateCb: () => void;
  private onErrorCb: (code: string) => void;
  /** 服务端时钟 - 本机时钟（ms），用于倒计时对齐 */
  private offset = 0;
  private offsetSet = false;
  private submitting = false;

  constructor(opts: OnlineSessionOptions) {
    this.code = opts.code;
    this.selfName = opts.selfName;
    this.botNames = (opts.botNames || []).slice();
    this.room = opts.room;
    this.cloud = opts.call;
    this.onUpdateCb = opts.onUpdate;
    this.onErrorCb = opts.onError;
    this.applyRoom(opts.room);
  }

  applyRoom(room: any): void {
    if (!room) return;
    // 增量事件与本地历史按 seq 合并（move / sync 响应可能只含新事件）
    this.room = mergeIncomingRoom(this.room, room);
    const serverNow = Number(room.serverNow) || Date.now();
    const diff = serverNow - Date.now();
    if (!this.offsetSet || Math.abs(diff) > 3000) {
      this.offset = diff;
      this.offsetSet = true;
    } else {
      // 轻度平滑，避免每次轮询因网络延迟抖动
      this.offset = this.offset * 0.6 + diff * 0.4;
    }
  }

  get selfId(): string {
    return (this.room && this.room.selfPid) || 'p1';
  }

  get players(): GemsSessionPlayer[] {
    const members: any[] = (this.room && this.room.members) || [];
    return members
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({ id: String(m.pid), nickname: String(m.nickname || ''), seat: Number(m.seat) || 0, isBot: !!m.isBot }));
  }

  get config(): GemsConfig {
    const c = (this.room && this.room.config) || {};
    const d = String(c.difficulty || '');
    return {
      targetPoints: Number(c.targetPoints) || 15,
      turnTimeoutSeconds: Number(c.turnTimeoutSeconds) || 120,
      difficulty: d === 'easy' || d === 'hard' || d === 'normal' ? (d as GemsConfig['difficulty']) : 'normal',
    };
  }

  get view(): GemsPlayerView {
    return (this.room && this.room.view) || ({} as GemsPlayerView);
  }

  get hasView(): boolean {
    return !!(this.room && this.room.view);
  }

  get stateVersion(): number {
    return Number((this.room && this.room.stateVersion) || 0);
  }

  get seq(): number {
    return Number((this.room && this.room.seq) || 0);
  }

  get startedAt(): number {
    const t = Number((this.room && this.room.startedAt) || 0);
    return t ? t - this.offset : Date.now();
  }

  get ended(): boolean {
    return !!this.room && (this.room.status === 'ended' || this.room.ended === true);
  }

  get rankings(): GemsRanking[] | null {
    return (this.room && this.room.rankings) || null;
  }

  get seed(): string {
    return '';
  }

  get events(): GemsDebugEvent[] {
    return ((this.room && this.room.events) || []) as GemsDebugEvent[];
  }

  /** 服务端当前时间（本机对齐后） */
  serverNow(): number {
    return Date.now() + this.offset;
  }

  /** 当前回合截止时间换算到本机时钟（本机 ms） */
  turnDeadlineLocal(): number {
    const dl = Number((this.room && this.room.turnDeadline) || 0);
    return dl ? dl - this.offset : 0;
  }

  playerName(id: string): string {
    const v = this.room && this.room.view;
    const p = v && Array.isArray(v.players) ? v.players.find((x: any) => x.id === id) : null;
    if (p) return p.nickname;
    const m = ((this.room && this.room.members) || []).find((x: any) => x.pid === id);
    return m ? m.nickname : '';
  }

  isBot(id: string): boolean {
    const m = ((this.room && this.room.members) || []).find((x: any) => x.pid === id);
    return !!m && !!m.isBot;
  }

  currentPlayer(): GemsSessionPlayer | null {
    const v = this.room && this.room.view;
    if (!v) return null;
    const cur = this.players.find((p) => p.seat === v.currentSeat);
    return cur || null;
  }

  isSelfTurn(): boolean {
    const v = this.room && this.room.view;
    if (!v || this.ended || v.phase === 'GAME_OVER') return false;
    const me = this.players.find((p) => p.id === this.selfId);
    return !!me && me.seat === v.currentSeat;
  }

  /** 联机模式本地不做任何 AI 推进（机器人 / 离线 / 超时托管都由云函数 tick 完成） */
  isBotTurn(): boolean {
    return false;
  }

  validActions(): ValidActionDescriptor<GemsAction>[] {
    return ((this.room && this.room.actions) || []) as ValidActionDescriptor<GemsAction>[];
  }

  canDo(action: GemsAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  get busy(): boolean {
    return this.submitting;
  }

  /** 提交操作：本地先放行，云函数 move 返回后更新 room（失败回调 onError 弹提示） */
  submit(action: GemsAction): GemsSubmitResult {
    if (this.ended) return { ok: false, errorCode: 'GAME_OVER' };
    if (!this.isSelfTurn()) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    if (this.submitting) return { ok: true };
    this.submitting = true;
    this.sendMove(action, 0, this.stateVersion);
    return { ok: true };
  }

  /**
   * 发送 move（带事件增量序号 sinceSeq）。
   *  - BUSY（服务端乐观锁冲突，确定未落库）→ 自动重试；
   *  - 超时 / 断网（结果未知）→ 先 sync 对账：状态已推进说明动作已生效，直接按成功处理；
   *    确认没有变化且仍轮到自己才重发，避免一次偶发超时就弹「网络开小差」或丢动作。
   */
  private sendMove(action: GemsAction, attempt: number, baseVersion: number): void {
    Promise.resolve(this.cloud('move', { code: this.code, gameAction: action, sinceSeq: this.seq }, 10000))
      .then((res) => {
        if (res && res.room) this.applyRoom(res.room);
        if (res && res.ok) {
          this.submitting = false;
          this.onUpdateCb();
          return;
        }
        const err = res && res.error ? String(res.error) : '';
        if (err === 'BUSY' && attempt < 2) {
          this.sendMove(action, attempt + 1, baseVersion);
          return;
        }
        if (!err || err === 'BUSY') {
          this.reconcileMove(action, attempt, baseVersion);
          return;
        }
        this.submitting = false;
        this.onErrorCb(err);
        this.onUpdateCb();
      })
      .catch(() => this.reconcileMove(action, attempt, baseVersion));
  }

  /** 提交结果未知（超时/断网）：拉一次 sync 对账，再决定按成功处理还是安全重发 */
  private reconcileMove(action: GemsAction, attempt: number, baseVersion: number): void {
    Promise.resolve(this.cloud('sync', { code: this.code, sig: roomSig(this.room), sinceSeq: this.seq }, 6000))
      .then((res) => {
        if (res && res.ok && res.room) {
          this.applyRoom(res.room);
          if (res.room.stateVersion > baseVersion || res.room.status !== 'playing' || this.ended) {
            this.submitting = false;
            this.onUpdateCb();
            return;
          }
          if (this.isSelfTurn() && attempt < 2) {
            this.sendMove(action, attempt + 1, baseVersion);
            return;
          }
          this.submitting = false;
          this.onUpdateCb();
          return;
        }
        if (res && res.ok && res.unchanged && attempt < 2) {
          // 对账确认服务端没有任何变化 → 刚才的动作没生效，重发
          this.sendMove(action, attempt + 1, baseVersion);
          return;
        }
        this.submitting = false;
        this.onErrorCb('NETWORK');
        this.onUpdateCb();
      })
      .catch(() => {
        this.submitting = false;
        this.onErrorCb('NETWORK');
        this.onUpdateCb();
      });
  }

  /** 联机不本地代打（服务端托管） */
  botStep(): boolean {
    return false;
  }

  autoStepSelf(): boolean {
    return false;
  }

  /** 联机「再来一局」由渲染器调用云函数 rematch 处理，这里不本地重开 */
  newGame(): void {
    /* no-op */
  }
}
