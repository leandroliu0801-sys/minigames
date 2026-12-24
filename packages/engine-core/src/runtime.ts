import type {
  GameEndResult,
  GameEventBase,
  GameEventEnvelope,
  GamePlugin,
  SubmitOutcome,
  TurnInfo,
  ValidActionDescriptor,
} from './types';
import { createRng, randomSeed, type Rng } from './rng';

export interface GameRuntimeOptions {
  rngSeed?: string;
  /** 事件日志上限（默认 1000） */
  maxEvents?: number;
  /** 已处理 actionId 上限（默认 2000） */
  maxProcessedActions?: number;
  /** 时钟（测试可注入） */
  now?: () => number;
}

/**
 * GameRuntime：平台侧对局宿主。
 * 负责 stateVersion、actionId 幂等、语义事件信封、胜负判定与托管兜底；不包含任何具体玩法逻辑。
 */
export class GameRuntime<
  TState,
  TAction,
  TConfig,
  TPlayerView,
  TEvent extends GameEventBase = GameEventBase,
> {
  readonly plugin: GamePlugin<TState, TAction, TConfig, TPlayerView>;
  readonly rngSeed: string;
  readonly rng: Rng;
  private state: TState;
  private version = 1;
  private processedActionIds: string[] = [];
  private processedSet = new Set<string>();
  private events: GameEventEnvelope<TEvent>[] = [];
  private endResult: GameEndResult | null = null;
  private readonly maxEvents: number;
  private readonly maxProcessedActions: number;
  private readonly now: () => number;

  constructor(
    plugin: GamePlugin<TState, TAction, TConfig, TPlayerView>,
    state: TState,
    options: GameRuntimeOptions = {},
  ) {
    this.plugin = plugin;
    this.state = state;
    this.rngSeed = options.rngSeed ?? randomSeed();
    this.rng = createRng(this.rngSeed);
    this.maxEvents = options.maxEvents ?? 1000;
    this.maxProcessedActions = options.maxProcessedActions ?? 2000;
    this.now = options.now ?? (() => Date.now());
  }

  /** 创建并初始化一局（setup 的纯函数包装） */
  static start<TState, TAction, TConfig, TPlayerView, TEvent extends GameEventBase = GameEventBase>(
    plugin: GamePlugin<TState, TAction, TConfig, TPlayerView>,
    ctx: { players: Array<{ id: string; nickname: string; seat: number }>; config: TConfig; rngSeed?: string },
    options: Omit<GameRuntimeOptions, 'rngSeed'> = {},
  ): GameRuntime<TState, TAction, TConfig, TPlayerView, TEvent> {
    const rngSeed = ctx.rngSeed ?? randomSeed();
    const state = plugin.setup({ players: ctx.players, config: ctx.config, rngSeed });
    const rt = new GameRuntime<TState, TAction, TConfig, TPlayerView, TEvent>(plugin, state, {
      ...options,
      rngSeed,
    });
    rt.refreshEnd();
    return rt;
  }

  getState(): TState {
    return this.state;
  }

  getStateVersion(): number {
    return this.version;
  }

  getTurnInfo(): TurnInfo {
    return this.plugin.getTurnInfo(this.state);
  }

  getValidActions(playerId: string): ValidActionDescriptor<TAction>[] {
    if (this.isEnded()) return [];
    return this.plugin.getValidActions(this.state, playerId);
  }

  getView(playerId: string | null): TPlayerView {
    return this.plugin.getPlayerView(this.state, playerId);
  }

  getRecentEvents(limit = 100): GameEventEnvelope<TEvent>[] {
    if (limit >= this.events.length) return this.events.slice();
    return this.events.slice(this.events.length - limit);
  }

  getLogSeq(): number {
    return this.events.length ? this.events[this.events.length - 1].seq : 0;
  }

  isEnded(): boolean {
    return !!this.endResult?.ended;
  }

  getEndResult(): GameEndResult | null {
    return this.endResult;
  }

  /** 提交一个玩家操作（幂等 + 版本校验 + 合法性校验） */
  submit(playerId: string, actionId: string, action: TAction, expectedVersion?: number): SubmitOutcome<TEvent> {
    if (this.isEnded()) return { ok: false, errorCode: 'GAME_ALREADY_ENDED' };
    if (expectedVersion !== undefined && expectedVersion !== this.version) {
      return { ok: false, errorCode: 'VERSION_CONFLICT' };
    }
    if (this.processedSet.has(actionId)) return { ok: false, errorCode: 'DUPLICATE_ACTION' };
    const turn = this.plugin.getTurnInfo(this.state);
    if (!turn.activePlayerIds.includes(playerId)) return { ok: false, errorCode: 'NOT_YOUR_TURN' };

    const result = this.plugin.applyAction(this.state, playerId, action);
    if (!result.valid || result.nextState === undefined) {
      return { ok: false, errorCode: 'INVALID_ACTION', detail: result.errorCode ?? result.error };
    }

    // 成功：替换状态、版本递增、记录 actionId、追加事件信封
    this.state = result.nextState;
    this.version += 1;
    this.rememberAction(actionId);

    const envelopes: GameEventEnvelope<TEvent>[] = [];
    for (const ev of result.events ?? []) {
      const seq = this.events.length + 1;
      const env: GameEventEnvelope<TEvent> = {
        id: `evt-${seq}`,
        seq,
        createdAt: this.now(),
        event: ev as TEvent,
      };
      envelopes.push(env);
      this.events.push(env);
    }
    if (this.events.length > this.maxEvents) {
      this.events.splice(0, this.events.length - this.maxEvents);
    }

    this.refreshEnd();
    return {
      ok: true,
      stateVersion: this.version,
      events: envelopes,
      turnInfo: this.plugin.getTurnInfo(this.state),
      ended: this.isEnded(),
      endResult: this.endResult,
    };
  }

  /**
   * 托管 / 机器人走一步：与玩家提交同一套校验流程。
   * 若 pickBotAction 返回的动作被拒绝，自动取 getValidActions 的第一个动作兜底重试，保证推进回合。
   */
  botStep(playerId: string, actionId?: string): SubmitOutcome<TEvent> {
    if (this.isEnded()) return { ok: false, errorCode: 'GAME_ALREADY_ENDED' };
    const turn = this.plugin.getTurnInfo(this.state);
    if (!turn.activePlayerIds.includes(playerId)) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    const id = actionId ?? `bot-${playerId}-${this.version}-${this.events.length}-${this.now()}`;
    let action: TAction | null = null;
    try {
      action = this.plugin.pickBotAction(this.state, playerId);
    } catch {
      action = null;
    }
    if (action !== null) {
      const out = this.submit(playerId, id, action, this.version);
      if (out.ok) return out;
      if (out.errorCode !== 'INVALID_ACTION') return out;
    }
    // 兜底：合法动作列表第一个
    const fallback = this.plugin.getValidActions(this.state, playerId)[0];
    if (!fallback) return { ok: false, errorCode: 'INVALID_ACTION', detail: 'no valid actions' };
    return this.submit(playerId, `${id}-fb`, fallback.action, this.version);
  }

  private refreshEnd(): void {
    const r = this.plugin.checkGameEnd(this.state);
    if (r.ended) this.endResult = r;
    else if (this.endResult) this.endResult = { ended: false };
  }

  private rememberAction(actionId: string): void {
    this.processedActionIds.push(actionId);
    this.processedSet.add(actionId);
    while (this.processedActionIds.length > this.maxProcessedActions) {
      const old = this.processedActionIds.shift();
      if (old !== undefined) this.processedSet.delete(old);
    }
  }
}
