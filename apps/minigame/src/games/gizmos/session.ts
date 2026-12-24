/**
 * S8 · gizmos 单机对局会话（分包内，本地权威）
 *
 * 单机模式不依赖云函数：本模块直接持有内核 GizmosState，玩家操作走 gizmosCorePlugin.applyAction，
 * AI 对手走 gizmosCorePlugin.pickBotAction（与 H5 服务端托管同一套策略），
 * 对外只暴露当前玩家的 GizmosPlayerView（getPlayerView(state, 'p1')），与联机时服务端下发的数据同构。
 */
import {
  DEFAULT_CONFIG,
  gizmosCorePlugin,
  type GizmosAction,
  type GizmosConfig,
  type GizmosEvent,
  type GizmosPlayerView,
  type GizmosRanking,
  type GizmosState,
} from '@boardgame/gizmos-core';
import type { GameEventEnvelope, ValidActionDescriptor } from '@boardgame/engine-core';

export type GizmosSessionPlayer = { id: string; nickname: string; seat: number; isBot: boolean };

export type GizmosSessionOptions = {
  selfName: string;
  /** 主题词表提供的 AI 昵称（取前 3 个作为 p2..p4） */
  botNames: string[];
  /** 参与人数 2..4（默认 4） */
  playerCount?: number;
  config?: Partial<GizmosConfig>;
};

export type GizmosSubmitResult = { ok: true } | { ok: false; errorCode: string };

export type GizmosDebugEvent = GameEventEnvelope<GizmosEvent>;

/** 渲染器使用的会话接口：单机 GizmosSession 与联机 OnlineGizmosSession 都实现它 */
export interface GizmosSessionLike {
  readonly selfId: string;
  readonly players: GizmosSessionPlayer[];
  readonly config: GizmosConfig;
  readonly view: GizmosPlayerView;
  readonly stateVersion: number;
  readonly seq: number;
  readonly startedAt: number;
  readonly ended: boolean;
  readonly rankings: GizmosRanking[] | null;
  readonly seed: string;
  readonly events: GizmosDebugEvent[];
  playerName(id: string): string;
  isBot(id: string): boolean;
  currentPlayer(): GizmosSessionPlayer | null;
  isSelfTurn(): boolean;
  isBotTurn(): boolean;
  validActions(): ValidActionDescriptor<GizmosAction>[];
  canDo(action: GizmosAction): boolean;
  submit(action: GizmosAction): GizmosSubmitResult;
  botStep(): boolean;
  autoStepSelf(): boolean;
  newGame(seed?: string): void;
}

export class GizmosSession implements GizmosSessionLike {
  readonly selfId = 'p1';
  readonly players: GizmosSessionPlayer[];
  readonly config: GizmosConfig;

  state!: GizmosState;
  events: GizmosDebugEvent[] = [];
  stateVersion = 0;
  startedAt = 0;
  ended = false;
  rankings: GizmosRanking[] | null = null;
  seq = 0;
  seed = '';

  private validCache: { version: number; actions: ValidActionDescriptor<GizmosAction>[] } | null = null;

  constructor(opts: GizmosSessionOptions) {
    const botNames = (opts.botNames || []).filter((x) => !!x);
    const want = Math.max(2, Math.min(4, opts.playerCount || 4));
    const players: GizmosSessionPlayer[] = [{ id: 'p1', nickname: opts.selfName || '', seat: 0, isBot: false }];
    for (let i = 0; i < want - 1; i++) {
      players.push({ id: `p${i + 2}`, nickname: botNames[i] || `AI-${i + 1}`, seat: i + 1, isBot: true });
    }
    this.players = players;
    this.config = { ...DEFAULT_CONFIG, ...(opts.config || {}) };
    this.newGame();
  }

  newGame(seed?: string): void {
    this.seed = seed || `solo-${Date.now()}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    this.state = gizmosCorePlugin.setup({
      players: this.players.map((p) => ({ id: p.id, nickname: p.nickname, seat: p.seat })),
      config: { ...this.config },
      rngSeed: this.seed,
    });
    this.events = [];
    this.seq = 0;
    this.stateVersion += 1;
    this.startedAt = Date.now();
    this.ended = false;
    this.rankings = null;
    this.validCache = null;
  }

  get view(): GizmosPlayerView {
    return gizmosCorePlugin.getPlayerView(this.state, this.selfId);
  }

  playerName(id: string): string {
    return this.players.find((p) => p.id === id)?.nickname || '';
  }

  isBot(id: string): boolean {
    return !!this.players.find((p) => p.id === id && p.isBot);
  }

  currentPlayer(): GizmosSessionPlayer | null {
    if (this.state.phase === 'ended') return null;
    return this.players.find((p) => p.id === this.view.currentId) || null;
  }

  isSelfTurn(): boolean {
    if (this.ended || this.state.phase === 'ended') return false;
    return this.currentPlayer()?.id === this.selfId;
  }

  isBotTurn(): boolean {
    if (this.ended || this.state.phase === 'ended') return false;
    const cur = this.currentPlayer();
    return !!cur && cur.id !== this.selfId;
  }

  validActions(): ValidActionDescriptor<GizmosAction>[] {
    if (this.validCache && this.validCache.version === this.stateVersion) return this.validCache.actions;
    const actions = gizmosCorePlugin.getValidActions(this.state, this.selfId);
    this.validCache = { version: this.stateVersion, actions };
    return actions;
  }

  canDo(action: GizmosAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  private pushEvents(evs: GizmosEvent[] | undefined): void {
    for (const e of evs || []) {
      const seq = this.seq + 1;
      this.seq = seq;
      this.events.push({ id: `e${seq}`, seq, createdAt: Date.now(), event: e });
    }
  }

  private settleEnd(): void {
    const end = gizmosCorePlugin.checkGameEnd(this.state);
    if (end.ended) {
      this.ended = true;
      this.rankings = ((end.rankings as GizmosRanking[] | undefined) || []).slice();
    }
  }

  submit(action: GizmosAction): GizmosSubmitResult {
    if (this.ended || this.state.phase === 'ended') return { ok: false, errorCode: 'GAME_OVER' };
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    const res = gizmosCorePlugin.applyAction(this.state, this.selfId, action);
    if (!res.valid || !res.nextState) return { ok: false, errorCode: res.errorCode || 'INVALID_ACTION' };
    this.state = res.nextState;
    this.pushEvents(res.events as GizmosEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return { ok: true };
  }

  botStep(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id === this.selfId || this.ended || this.state.phase === 'ended') return false;
    return this.stepByBot(cur);
  }

  autoStepSelf(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId || this.ended || this.state.phase === 'ended') return false;
    return this.stepByBot(cur);
  }

  private stepByBot(cur: GizmosSessionPlayer): boolean {
    let res: { valid: boolean; nextState?: GizmosState; events?: unknown } | null = null;
    try {
      const action = gizmosCorePlugin.pickBotAction(this.state, cur.id);
      res = gizmosCorePlugin.applyAction(this.state, cur.id, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = gizmosCorePlugin.getValidActions(this.state, cur.id);
      for (const d of valid) {
        const r2 = gizmosCorePlugin.applyAction(this.state, cur.id, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    this.state = res.nextState;
    this.pushEvents(res.events as GizmosEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return true;
  }
}

export function createGizmosSession(opts: GizmosSessionOptions): GizmosSession {
  return new GizmosSession(opts);
}
