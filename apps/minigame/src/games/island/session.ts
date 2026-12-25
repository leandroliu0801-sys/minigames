/**
 * S11 · island 单机对局会话（分包内，本地权威）
 *
 * 单机模式直接持有内核 IslandState（官方波多黎各规则）：玩家操作走 islandCorePlugin.applyAction，
 * AI 对手走 islandCorePlugin.pickBotAction（与 H5 服务端托管同一套策略），
 * 对外只暴露当前玩家的 IslandPlayerView，与联机时服务端下发的数据同构。
 */
import {
  DEFAULT_CONFIG,
  islandCorePlugin,
  normalizeConfig,
  type IslandAction,
  type IslandConfig,
  type IslandEvent,
  type IslandPlayerView,
  type RankingEntry,
} from '@boardgame/island-core';
import type { GameEventEnvelope, ValidActionDescriptor } from '@boardgame/engine-core';

export type IslandSessionPlayer = { id: string; nickname: string; seat: number; isBot: boolean };

export type IslandSessionOptions = {
  selfName: string;
  /** 主题词表提供的 AI 昵称（取前 3 个作为 p2..p4） */
  botNames: string[];
  /** 参与人数 2..4（默认 2） */
  playerCount?: number;
  config?: Partial<IslandConfig>;
};

export type IslandSubmitResult = { ok: true } | { ok: false; errorCode: string };
export type IslandDebugEvent = GameEventEnvelope<IslandEvent>;

/** 渲染器使用的会话接口：单机 IslandSession 与联机 OnlineIslandSession 都实现它 */
export interface IslandSessionLike {
  readonly selfId: string;
  readonly players: IslandSessionPlayer[];
  readonly config: IslandConfig;
  readonly view: IslandPlayerView;
  readonly stateVersion: number;
  readonly seq: number;
  readonly startedAt: number;
  readonly ended: boolean;
  readonly rankings: RankingEntry[] | null;
  readonly seed: string;
  readonly events: IslandDebugEvent[];
  playerName(id: string): string;
  isBot(id: string): boolean;
  currentPlayer(): IslandSessionPlayer | null;
  isSelfTurn(): boolean;
  isBotTurn(): boolean;
  validActions(): ValidActionDescriptor<IslandAction>[];
  canDo(action: IslandAction): boolean;
  submit(action: IslandAction): IslandSubmitResult;
  botStep(): boolean;
  autoStepSelf(): boolean;
  newGame(seed?: string): void;
}

export class IslandSession implements IslandSessionLike {
  readonly selfId = 'p1';
  readonly players!: IslandSessionPlayer[];
  readonly config: IslandConfig;

  state!: ReturnType<typeof islandCorePlugin.setup>;
  events: IslandDebugEvent[] = [];
  stateVersion = 0;
  startedAt = 0;
  ended = false;
  rankings: RankingEntry[] | null = null;
  seq = 0;
  seed = '';

  private validCache: { version: number; actions: ValidActionDescriptor<IslandAction>[] } | null = null;
  /** 视图缓存：同一 stateVersion 内反复读取 session.view（渲染器每帧多处调用）不再重建 */
  private viewCache: IslandPlayerView | null = null;
  private viewCacheVersion = -1;

  constructor(opts: IslandSessionOptions) {
    const botNames = (opts.botNames || []).filter((x) => !!x);
    const want = Math.max(2, Math.min(4, opts.playerCount || 2));
    const players: IslandSessionPlayer[] = [{ id: 'p1', nickname: opts.selfName || '', seat: 0, isBot: false }];
    for (let i = 0; i < want - 1; i++) {
      players.push({ id: `p${i + 2}`, nickname: botNames[i] || `AI-${i + 1}`, seat: i + 1, isBot: true });
    }
    this.players = players;
    this.config = normalizeConfig({ ...DEFAULT_CONFIG, ...(opts.config || {}) });
    this.newGame();
  }

  newGame(seed?: string): void {
    this.seed = seed || `solo-${Date.now()}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    this.state = islandCorePlugin.setup({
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

  get view(): IslandPlayerView {
    if (this.viewCache && this.viewCacheVersion === this.stateVersion) return this.viewCache;
    const v = islandCorePlugin.getPlayerView(this.state, this.selfId);
    this.viewCache = v;
    this.viewCacheVersion = this.stateVersion;
    return v;
  }

  playerName(id: string): string {
    return this.players.find((p) => p.id === id)?.nickname || '';
  }

  isBot(id: string): boolean {
    return !!this.players.find((p) => p.id === id && p.isBot);
  }

  currentPlayer(): IslandSessionPlayer | null {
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

  validActions(): ValidActionDescriptor<IslandAction>[] {
    if (this.validCache && this.validCache.version === this.stateVersion) return this.validCache.actions;
    const actions = islandCorePlugin.getValidActions(this.state, this.selfId);
    this.validCache = { version: this.stateVersion, actions };
    return actions;
  }

  canDo(action: IslandAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  /** 判断某个动作种类 + 字段是否在合法动作里（用于按卡 / 按区判断按钮可用性） */
  canMatch(pred: (a: IslandAction) => boolean): boolean {
    return this.validActions().some((d) => pred(d.action));
  }

  private pushEvents(evs: IslandEvent[] | undefined): void {
    for (const e of evs || []) {
      const seq = this.seq + 1;
      this.seq = seq;
      this.events.push({ id: `e${seq}`, seq, createdAt: Date.now(), event: e });
      if (this.events.length > 240) this.events = this.events.slice(this.events.length - 240);
    }
  }

  private settleEnd(): void {
    const end = islandCorePlugin.checkGameEnd(this.state);
    if (end.ended) {
      this.ended = true;
      this.rankings = ((end.rankings as RankingEntry[] | undefined) || []).slice();
    }
  }

  submit(action: IslandAction): IslandSubmitResult {
    if (this.ended || this.state.phase === 'GAME_OVER') return { ok: false, errorCode: 'GAME_OVER' };
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    const res = islandCorePlugin.applyAction(this.state, this.selfId, action);
    if (!res.valid || !res.nextState) return { ok: false, errorCode: res.errorCode || 'INVALID_ACTION' };
    this.state = res.nextState;
    this.pushEvents(res.events as IslandEvent[]);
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

  private stepByBot(cur: IslandSessionPlayer): boolean {
    let res: { valid: boolean; nextState?: any; events?: unknown } | null = null;
    try {
      const action = islandCorePlugin.pickBotAction(this.state, cur.id);
      res = islandCorePlugin.applyAction(this.state, cur.id, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = islandCorePlugin.getValidActions(this.state, cur.id);
      for (const d of valid) {
        const r2 = islandCorePlugin.applyAction(this.state, cur.id, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    this.state = res.nextState;
    this.pushEvents(res.events as IslandEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return true;
  }
}

export function createIslandSession(opts: IslandSessionOptions): IslandSession {
  return new IslandSession(opts);
}
