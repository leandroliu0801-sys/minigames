/**
 * S6 · gems 单机对局会话（分包内，本地权威）
 *
 * 单机模式不依赖云函数：本模块直接持有内核 GemsState，玩家操作走 gemsCorePlugin.applyAction，
 * 三位 AI 对手走 gemsCorePlugin.pickBotAction（与 H5 服务端托管同一套策略），
 * 对外只暴露当前玩家的 GemsPlayerView（getPlayerView(state, 'p1')），与联机时服务端下发的数据同构。
 *
 * 约定：
 *   - 玩家固定 4 席：p1 = 本机玩家（昵称取微信资料），p2..p4 = 主题词表 vocabulary.botNames 里的 AI；
 *   - 每次成功操作自增 stateVersion；事件按发生顺序编号（seq 从 1 递增）写入 events，供播报条 / 对局记录渲染；
 *   - validActions() 返回内核给出的当前合法操作清单（高亮/置灰依据）；submit() 以 applyAction 的校验为准，
 *     非法操作返回 errorCode 且不改变任何状态。
 */
import {
  DEFAULT_CONFIG,
  gemsCorePlugin,
  type GemsAction,
  type GemsConfig,
  type GemsEvent,
  type GemsPlayerView,
  type GemsRanking,
  type GemsState,
} from '@boardgame/gems-core';
import type { GameEventEnvelope, ValidActionDescriptor } from '@boardgame/engine-core';

export type GemsSessionPlayer = { id: string; nickname: string; seat: number; isBot: boolean };

export type GemsSessionOptions = {
  selfName: string;
  /** 主题词表提供的 AI 昵称（取前 3 个作为 p2..p4） */
  botNames: string[];
  /** 参与人数 2..4（默认 4：1 位玩家 + 3 位 AI；不足 3 个昵称时按实际数量） */
  playerCount?: number;
  config?: Partial<GemsConfig>;
};

export type GemsSubmitResult = { ok: true } | { ok: false; errorCode: string };

export type GemsDebugEvent = GameEventEnvelope<GemsEvent>;

/**
 * 渲染器使用的会话接口：单机 GemsSession（本地权威）与联机 OnlineGemsSession（服务端权威）都实现它，
 * 渲染器据此一套 UI 同时支持单机与联机。
 */
export interface GemsSessionLike {
  readonly selfId: string;
  readonly players: GemsSessionPlayer[];
  readonly config: GemsConfig;
  readonly view: GemsPlayerView;
  readonly stateVersion: number;
  readonly seq: number;
  readonly startedAt: number;
  readonly ended: boolean;
  readonly rankings: GemsRanking[] | null;
  readonly seed: string;
  readonly events: GemsDebugEvent[];
  playerName(id: string): string;
  isBot(id: string): boolean;
  currentPlayer(): GemsSessionPlayer | null;
  isSelfTurn(): boolean;
  isBotTurn(): boolean;
  validActions(): ValidActionDescriptor<GemsAction>[];
  canDo(action: GemsAction): boolean;
  submit(action: GemsAction): GemsSubmitResult;
  botStep(): boolean;
  autoStepSelf(): boolean;
  newGame(seed?: string): void;
}

export class GemsSession implements GemsSessionLike {
  readonly selfId = 'p1';
  readonly players: GemsSessionPlayer[];
  readonly config: GemsConfig;

  state!: GemsState;
  events: GemsDebugEvent[] = [];
  stateVersion = 0;
  startedAt = 0;
  ended = false;
  rankings: GemsRanking[] | null = null;
  seq = 0;
  seed = '';

  private validCache: { version: number; actions: ValidActionDescriptor<GemsAction>[] } | null = null;

  constructor(opts: GemsSessionOptions) {
    const botNames = (opts.botNames || []).filter((x) => !!x);
    const want = Math.max(2, Math.min(4, opts.playerCount || 4));
    const players: GemsSessionPlayer[] = [
      { id: 'p1', nickname: opts.selfName || '', seat: 0, isBot: false },
    ];
    for (let i = 0; i < want - 1; i++) {
      players.push({ id: `p${i + 2}`, nickname: botNames[i] || `AI-${i + 1}`, seat: i + 1, isBot: true });
    }
    this.players = players;
    this.config = { ...DEFAULT_CONFIG, ...(opts.config || {}) };
    this.newGame();
  }

  /** 开新局（「再来一局」/ 首次进入）：重新洗牌发牌、重置比分与事件 */
  newGame(seed?: string): void {
    this.seed = seed || `solo-${Date.now()}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    this.state = gemsCorePlugin.setup({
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

  get view(): GemsPlayerView {
    return gemsCorePlugin.getPlayerView(this.state, this.selfId);
  }

  playerName(id: string): string {
    return this.players.find((p) => p.id === id)?.nickname || '';
  }

  isBot(id: string): boolean {
    return !!this.players.find((p) => p.id === id && p.isBot);
  }

  currentPlayer(): GemsSessionPlayer | null {
    return this.players.find((p) => p.seat === this.state.currentSeat) || null;
  }

  /** 当前是否轮到本机玩家行动（结算后为 false） */
  isSelfTurn(): boolean {
    if (this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.currentPlayer()?.id === this.selfId;
  }

  /** 当前是否轮到 AI 行动（渲染器据此排定时器托管推进） */
  isBotTurn(): boolean {
    if (this.ended || this.state.phase === 'GAME_OVER') return false;
    const cur = this.currentPlayer();
    return !!cur && cur.id !== this.selfId;
  }

  /** 内核给出的本机玩家当前合法操作（按 stateVersion 缓存） */
  validActions(): ValidActionDescriptor<GemsAction>[] {
    if (this.validCache && this.validCache.version === this.stateVersion) return this.validCache.actions;
    const actions = gemsCorePlugin.getValidActions(this.state, this.selfId);
    this.validCache = { version: this.stateVersion, actions };
    return actions;
  }

  /** 某个操作是否是当前合法操作（与 validActions 逐项比对，用于按钮可用态 / 高亮） */
  canDo(action: GemsAction): boolean {
    const key = JSON.stringify(action);
    return this.validActions().some((d) => JSON.stringify(d.action) === key);
  }

  private pushEvents(evs: GemsEvent[] | undefined): void {
    for (const e of evs || []) {
      const seq = this.seq + 1;
      this.seq = seq;
      this.events.push({ id: `e${seq}`, seq, createdAt: Date.now(), event: e });
    }
  }

  private settleEnd(): void {
    const end = gemsCorePlugin.checkGameEnd(this.state);
    if (end.ended) {
      this.ended = true;
      this.rankings = ((end.rankings as GemsRanking[] | undefined) || []).slice();
    }
  }

  /** 本机玩家提交操作（以 applyAction 校验为准；非法返回 errorCode，不改状态） */
  submit(action: GemsAction): GemsSubmitResult {
    if (this.ended || this.state.phase === 'GAME_OVER') return { ok: false, errorCode: 'GAME_OVER' };
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId) return { ok: false, errorCode: 'NOT_YOUR_TURN' };
    const res = gemsCorePlugin.applyAction(this.state, this.selfId, action);
    if (!res.valid || !res.nextState) return { ok: false, errorCode: res.errorCode || 'INVALID_ACTION' };
    this.state = res.nextState;
    this.pushEvents(res.events as GemsEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return { ok: true };
  }

  /** 当前行动者（AI）走一步：pickBotAction → applyAction；返回是否真的推进了状态
   *  兜底：若策略给出的操作被内核拒绝（或策略抛错），改用 getValidActions 的第一项合法操作，避免托管卡死。 */
  botStep(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id === this.selfId || this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.stepByBot(cur);
  }

  /** 超时托管：本机玩家回合由 AI 策略代走一步（与 AI 对手同一套 pickBotAction + 合法回退）；返回是否推进了状态 */
  autoStepSelf(): boolean {
    const cur = this.currentPlayer();
    if (!cur || cur.id !== this.selfId || this.ended || this.state.phase === 'GAME_OVER') return false;
    return this.stepByBot(cur);
  }

  private stepByBot(cur: GemsSessionPlayer): boolean {
    let res: { valid: boolean; nextState?: GemsState; events?: unknown } | null = null;
    try {
      const action = gemsCorePlugin.pickBotAction(this.state, cur.id);
      res = gemsCorePlugin.applyAction(this.state, cur.id, action);
    } catch {
      res = null;
    }
    if (!res || !res.valid || !res.nextState) {
      const valid = gemsCorePlugin.getValidActions(this.state, cur.id);
      for (const d of valid) {
        const r2 = gemsCorePlugin.applyAction(this.state, cur.id, d.action);
        if (r2.valid && r2.nextState) {
          res = r2;
          break;
        }
      }
    }
    if (!res || !res.valid || !res.nextState) return false;
    this.state = res.nextState;
    this.pushEvents(res.events as GemsEvent[]);
    this.stateVersion += 1;
    this.validCache = null;
    this.settleEnd();
    return true;
  }
}

export function createGemsSession(opts: GemsSessionOptions): GemsSession {
  return new GemsSession(opts);
}
