/**
 * S9 · grid 联机会话（服务端权威）
 *
 * 渲染器在联机模式下不持有内核 state：玩家视图 / 事件 / 合法操作 / 倒计时截止时间全部来自云函数
 * `sync` / `move` 返回的 PublicRoom（只含自己的 playerView）；提交操作走 `move`。
 * 本模块实现 GridSessionLike，与单机 GridSession 共用同一套渲染器交互。
 */
import type { GridAction, GridConfig, GridPlayerView, GridRankingEntry, RegionId } from '@boardgame/grid-core';
import type { ValidActionDescriptor } from '@boardgame/engine-core';
import type { GridDebugEvent, GridSessionLike, GridSessionPlayer, GridSubmitResult } from './session.ts';

export type OnlineCloud = (action: string, payload?: Record<string, any>, timeoutMs?: number) => Promise<any | null>;

export type OnlineSessionOptions = {
  code: string;
  selfName: string;
  botNames: string[];
  room: any;
  call: OnlineCloud;
  onUpdate: () => void;
  onError: (code: string) => void;
};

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

export function isEngineErrorCode(code: string): boolean {
  return !!code && /^[A-Z][A-Z_]+$/.test(code) && !(code in ROOM_ERROR_KEYS);
}

const VALID_TIMEOUTS = [60, 120, 180, 300];

function normTimeout(raw: any): GridConfig['turnTimeoutSeconds'] {
  const n = Number(raw);
  return (VALID_TIMEOUTS.indexOf(n) >= 0 ? n : 120) as GridConfig['turnTimeoutSeconds'];
}

export class OnlineGridSession implements GridSessionLike {
  readonly code: string;
  room: any;
  selfName: string;
  botNames: string[];
  private cloud: OnlineCloud;
  private onUpdateCb: () => void;
  private onErrorCb: (code: string) => void;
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
    this.room = room;
    const serverNow = Number(room.serverNow) || Date.now();
    const diff = serverNow - Date.now();
    if (!this.offsetSet || Math.abs(diff) > 3000) {
      this.offset = diff;
      this.offsetSet = true;
    } else {
      this.offset = this.offset * 0.6 + diff * 0.4;
    }
  }

  get selfId(): string {
    return (this.room && this.room.selfPid) || 'p1';
  }

  get players(): GridSessionPlayer[] {
    const members: any[] = (this.room && this.room.members) || [];
    return members
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({ id: String(m.pid), nickname: String(m.nickname || ''), seat: Number(m.seat) || 0, isBot: !!m.isBot }));
  }

  get config(): GridConfig {
    const c = (this.room && this.room.config) || {};
    return {
      mapId: 'usa',
      turnTimeoutSeconds: normTimeout(c.turnTimeoutSeconds),
      twoPlayerVariant: 'classic',
      regionsMode: c.regionsMode === 'manual' ? 'manual' : 'auto',
      regions: Array.isArray(c.regions) ? (c.regions.slice() as RegionId[]) : [],
    };
  }

  get view(): GridPlayerView {
    return (this.room && this.room.view) || ({} as GridPlayerView);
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

  get rankings(): GridRankingEntry[] | null {
    return (this.room && this.room.rankings) || null;
  }

  get seed(): string {
    return '';
  }

  get events(): GridDebugEvent[] {
    return ((this.room && this.room.events) || []) as GridDebugEvent[];
  }

  serverNow(): number {
    return Date.now() + this.offset;
  }

  turnDeadlineLocal(): number {
    const dl = Number((this.room && this.room.turnDeadline) || 0);
    return dl ? dl - this.offset : 0;
  }

  playerName(id: string): string {
    const v = this.room && this.room.view;
    const p = v && Array.isArray(v.players) ? v.players.find((x: any) => x.id === id) : null;
    if (p) return p.nickname || p.name || '';
    const m = ((this.room && this.room.members) || []).find((x: any) => x.pid === id);
    return m ? m.nickname : '';
  }

  isBot(id: string): boolean {
    const m = ((this.room && this.room.members) || []).find((x: any) => x.pid === id);
    return !!m && !!m.isBot;
  }

  currentPlayer(): GridSessionPlayer | null {
    const v = this.room && this.room.view;
    if (!v || v.phase === 'GAME_OVER' || this.ended) return null;
    const cur = this.players.find((p) => p.id === v.activePlayerId);
    return cur || null;
  }

  isSelfTurn(): boolean {
    const v = this.room && this.room.view;
    if (!v || this.ended || v.phase === 'GAME_OVER') return false;
    return v.activePlayerId === this.selfId;
  }

  isBotTurn(): boolean {
    return false;
  }

  validActions(): ValidActionDescriptor<GridAction>[] {
    return ((this.room && this.room.actions) || []) as ValidActionDescriptor<GridAction>[];
  }

  canDo(action: GridAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  get busy(): boolean {
    return this.submitting;
  }

  submit(action: GridAction): GridSubmitResult {
    if (this.ended) return { ok: false, errorCode: 'GAME_OVER' };
    if (!this.isSelfTurn()) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    if (this.submitting) return { ok: true };
    this.submitting = true;
    // 云函数入参顶层已有 action='move' 字段，游戏操作改用 gameAction 传递
    Promise.resolve(this.cloud('move', { code: this.code, gameAction: action }, 6000))
      .then((res) => {
        this.submitting = false;
        if (res && res.room) this.applyRoom(res.room);
        if (res && res.ok) {
          this.onUpdateCb();
          return;
        }
        const code = res && res.error ? String(res.error) : 'NETWORK';
        this.onErrorCb(code);
        this.onUpdateCb();
      })
      .catch(() => {
        this.submitting = false;
        this.onErrorCb('NETWORK');
        this.onUpdateCb();
      });
    return { ok: true };
  }

  botStep(): boolean {
    return false;
  }

  autoStepSelf(): boolean {
    return false;
  }

  newGame(): void {
    /* no-op */
  }
}
