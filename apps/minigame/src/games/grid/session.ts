/**
 * S9 · grid 单机对局会话（分包内，本地权威）
 *
 * 单机模式直接持有内核 GridState：玩家操作走 gridCorePlugin.applyAction，
 * AI 对手走 gridCorePlugin.pickBotAction（与 H5 服务端托管同一套策略），
 * 对外只暴露当前玩家的 GridPlayerView，与联机时服务端下发的数据同构。
 */
import {
  DEFAULT_CONFIG,
  gridCorePlugin,
  type GridAction,
  type GridConfig,
  type GridEvent,
  type GridPlayerView,
  type GridRankingEntry,
  type GridState,
} from '@boardgame/grid-core';
import type { GameEventEnvelope, ValidActionDescriptor } from '@boardgame/engine-core';

export type GridSessionPlayer = { id: string; nickname: string; seat: number; isBot: boolean };

export type GridSessionOptions = {
  selfName: string;
  /** 主题词表提供的 AI 昵称（取前 3 个作为 p2..p4） */
  botNames: string[];
  /** 参与人数 2..4（默认 4） */
  playerCount?: number;
  config?: Partial<GridConfig>;
};

export type GridSubmitResult = { ok: true } | { ok: false; errorCode: string };
export type GridDebugEvent = GameEventEnvelope<GridEvent>;

/** 渲染器使用的会话接口：单机 GridSession 与联机 OnlineGridSession 都实现它 */
export interface GridSessionLike {
  readonly selfId: string;
  readonly players: GridSessionPlayer[];
  readonly config: GridConfig;
  readonly view: GridPlayerView;
  readonly stateVersion: number;
  readonly seq: number;
  readonly startedAt: number;
  readonly ended: boolean;
  readonly rankings: GridRankingEntry[] | null;
  readonly seed: string;
  readonly events: GridDebugEvent[];
  playerName(id: string): string;
  isBot(id: string): boolean;
  currentPlayer(): GridSessionPlayer | null;
  isSelfTurn(): boolean;
  isBotTurn(): boolean;
  validActions(): ValidActionDescriptor<GridAction>[];
  canDo(action: GridAction): boolean;
  submit(action: GridAction): GridSubmitResult;
  botStep(): boolean;
  autoStepSelf(): boolean;
  newGame(seed?: string): void;
}

export class GridSession implements GridSessionLike {
  readonly selfId = 'p1';
  readonly players: GridSessionPlayer[];
  readonly config: GridConfig;

  state!: GridState;
  events: GridDebugEvent[] = [];
  stateVersion = 0;
  startedAt = 0;
  ended = false;
  rankings: GridRankingEntry[] | null = null;
  seq = 0;
  seed = '';

  private validCache: { version: number; actions: ValidActionDescriptor<GridAction>[] } | null = null;

  constructor(opts: GridSessionOptions) {
    const botNames = (opts.botNames || []).filter((x) => !!x);
    const want = Math.max(2, Math.min(4, opts.playerCount || 4));
    const players: GridSessionPlayer[] = [{ id: 'p1', nickname: opts.selfName || '', seat: 0, isBot: false }];
    for (let i = 0; i < want - 1; i++) {
      players.push({ id: `p${i + 2}`, nickname: botNames[i] || `AI-${i + 1}`, seat: i + 1, isBot: true });
    }
    this.players = players;
    this.config = { ...DEFAULT_CONFIG, ...(opts.config || {}) };
    this.newGame();
  }

  newGame(seed?: string): void {
    this.seed = seed || `solo-${Date.now()}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    this.state = gridCorePlugin.setup({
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

  get view(): GridPlayerView {
    return gridCorePlugin.getPlayerView(this.state, this.selfId);
  }

  playerName(id: string): string {
    return this.players.find((p) => p.id === id)?.nickname || '';
  }

  isBot(id: string): boolean {
    return !!this.players.find((p) => p.id === id && p.isBot);
  }

  currentPlayer(): GridSessionPlayer | null {
    if (this.ended || this.state.phase === 'GAME_OVER') return null;
    const id = this.view.activePlayerId;
    if (!id) return null;
    return this.players.find((p) => p.id === id) || null;
  }

  isSelfTurn(): boolean {
    if (this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.currentPlayer()?.id === this.selfId;
  }

  isBotTurn(): boolean {
    if (this.ended || this.state.phase === 'GAME_OVER') return false;
    const cur = this.currentPlayer();
    return !!cur && cur.id !== this.selfId;
  }

  validActions(): ValidActionDescriptor<GridAction>[] {
    if (this.validCache && this.validCache.version === this.stateVersion) return this.validCache.actions;
    const actions = gridCorePlugin.getValidActions(this.state, this.selfId);
    this.validCache = { version: this.stateVersion, actions };
    return actions;
  }

  canDo(action: GridAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  private pushEvents(evs: GridEvent[] | undefined): void {
    for (const e of evs || []) {
      const seq = this.seq + 1;
      this.seq = seq;
      this.events.push({ id: `e${seq}`, seq, createdAt: Date.now(), event: e });
      if (this.events.length > 240) this.events = this.events.slice(this.events.length - 240);
    }
  }

  private settleEnd(): void {
    const end = gridCorePlugin.checkGameEnd(this.state);
    if (end.ended) {
      this.ended = true;
      this.rankings = ((end.rankings as GridRankingEntry[] | undefined) || []).slice();
    }
  }

  submit(action: GridAction): GridSubmitResult {
    if (this.ended || this.state.phase === 'GAME_OVER') return { ok: false, errorCode: 'GAME_OVER' };
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    const res = gridCorePlugin.applyAction(this.state, this.selfId, action);
    if (!res.valid || !res.nextState) return { ok: false, errorCode: res.errorCode || 'INVALID_ACTION' };
    this.state = res.nextState;
    this.pushEvents(res.events as GridEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return { ok: true };
  }

  botStep(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id === this.selfId || this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.stepByBot(cur);
  }

  autoStepSelf(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId || this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.stepByBot(cur);
  }

  private stepByBot(cur: GridSessionPlayer): boolean {
    let res: { valid: boolean; nextState?: GridState; events?: unknown } | null = null;
    try {
      const action = gridCorePlugin.pickBotAction(this.state, cur.id);
      res = gridCorePlugin.applyAction(this.state, cur.id, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = gridCorePlugin.getValidActions(this.state, cur.id);
      for (const d of valid) {
        const r2 = gridCorePlugin.applyAction(this.state, cur.id, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    this.state = res.nextState;
    this.pushEvents(res.events as GridEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return true;
  }
}

export function createGridSession(opts: GridSessionOptions): GridSession {
  return new GridSession(opts);
}
