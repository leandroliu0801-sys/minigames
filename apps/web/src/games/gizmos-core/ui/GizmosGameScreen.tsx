import { useEffect, useMemo, useRef, useState } from 'react';
import type { Card, CardLevel, Effect, GemColor, GizmosPlayerView, PayOption, Trigger } from '@boardgame/gizmos-core';
import type { GameScreenProps } from '../../registry';
import { useTheme, type ThemeApi } from '../../../theme/ThemeContext';
import './gizmos.css';

const COLORS: GemColor[] = ['red', 'yellow', 'blue', 'black'];
const LEVELS: CardLevel[] = [1, 2, 3];
const ROW_ORDER: CardLevel[] = [3, 2, 1];

function fill(tpl: string | undefined, params: Record<string, string | number>): string {
  return String(tpl ?? '').replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

/** 主题词表读取器（gizmos pack 的 cardNames / templates / resources / cardTypeNames） */
function makeVocab(theme: ThemeApi) {
  const v = (theme.manifest.vocabulary ?? {}) as any;
  const resLabel = (c: string): string => (c === 'any' ? (v.ui?.['game.pay.any'] ?? 'any') : (v.resources?.[c]?.label ?? c));
  const resShort = (c: string): string => v.resources?.[c]?.short ?? resLabel(c);
  const cardName = (id: string): string => v.cardNames?.[id] ?? id;
  const typeName = (t: string): string => v.cardTypeNames?.[t] ?? t;
  const tierName = (lv: number): string => v.tiers?.[lv - 1] ?? String(lv);
  const levelText = (lv: number): string => theme.t('game.level', { n: lv });
  const colorCfg = ((theme.manifest.tokens.color as any)?.gem ?? {}) as Record<string, { main: string; soft: string; deep: string }>;
  const colorOf = (c: string) => colorCfg[c] ?? { main: 'var(--g-primary)', soft: 'var(--g-surface-alt)', deep: 'var(--g-text)' };
  const triggerText = (tr: Trigger | undefined): string => {
    if (!tr) return '';
    const t = v.templates?.trigger ?? {};
    const cond = tr.condition;
    if (tr.action === 'pick') {
      if (cond?.kind === 'color') return fill(t.pickColor, { color: resLabel(cond.color) });
      if (cond?.kind === 'anyOf') return fill(t.pickAnyOf, { colors: cond.colors.map(resLabel).join('/') });
      return t.pick ?? '';
    }
    if (tr.action === 'build') {
      if (cond?.kind === 'color') return fill(t.buildColor, { color: resLabel(cond.color) });
      if (cond?.kind === 'anyOf') return fill(t.buildAnyOf ?? t.build, { colors: cond.colors.map(resLabel).join('或') });
      if (cond?.kind === 'level') return fill(t.buildLevel, { level: cond.level });
      if (cond?.kind === 'fromArchive') return t.buildArchive ?? '';
      return t.build ?? '';
    }
    if (tr.action === 'file') return t.file ?? '';
    if (tr.action === 'research') return t.research ?? '';
    if (tr.action === 'onBuild') return t.onBuild ?? '';
    return '';
  };
  const effectText = (ef: Effect | undefined): string => {
    if (!ef) return '';
    const t = v.templates?.effect ?? {};
    switch (ef.kind) {
      case 'randomGem':
        return fill(ef.amount > 1 ? t.randomGemUpTo : t.randomGem, { n: ef.amount });
      case 'points':
        return fill(t.points, { n: ef.amount });
      case 'upgrades':
        return ef.list
          .map((u) => fill(t[u.stat === 'gemLimit' ? 'upgradeGemLimit' : u.stat === 'storage' ? 'upgradeStorage' : 'upgradeResearch'], { n: u.amount }))
          .join('，');
      case 'discount':
        return (ef.scope === 'level2' ? t.discountLevel2 : ef.scope === 'archive' ? t.discountArchive : t.discountResearch) ?? '';
      case 'forbid':
        return (ef.action === 'file' ? t.forbidFile : t.forbidResearch) ?? '';
      case 'extraAction':
        return fill(t[ef.action === 'pick' ? 'extraPick' : ef.action === 'file' ? 'extraFile' : 'extraResearch'], { n: ef.times });
      case 'freeBuild':
        return t.freeBuild ?? '';
      case 'convert': {
        const fromArr = Array.isArray(ef.from) ? ef.from : null;
        if (ef.from === 'any') return fill(t.convertAny, {});
        if (ef.to === 'same') {
          if (fromArr) return fill(t.convertDoubleAnyOf, { colors: fromArr.map(resLabel).join('或') });
          return fill(t.convertDouble, { color: resLabel(ef.from as string) });
        }
        if (fromArr) return fill(t.convertFromAnyOf, { colors: fromArr.map(resLabel).join('或') });
        if (ef.maxUses > 1) return fill(t.convertFromUpTo, { color: resLabel(ef.from as string) });
        return fill(t.convertFrom, { color: resLabel(ef.from as string) });
      }
      case 'scorePerGem':
        return t.scorePerGem ?? '';
      case 'scorePerToken':
        return t.scorePerToken ?? '';
      default:
        return '';
    }
  };
  const logText = (event: { type: string; [k: string]: unknown }, playerName: (pid: string) => string): string => {
    const tpls = (theme.manifest.logTemplates ?? {}) as Record<string, string>;
    let key = event.type;
    if (event.type === 'BUILD_CARD') {
      if (event.fromArchive === true && tpls['BUILD_CARD.archive']) key = 'BUILD_CARD.archive';
      else if (event.fromResearch === true && tpls['BUILD_CARD.research']) key = 'BUILD_CARD.research';
    } else if (event.type === 'RESEARCH_START' && event.extra === true && tpls['RESEARCH_START.extra']) key = 'RESEARCH_START.extra';
    else if (event.type === 'RESOLVE_RESEARCH' && event.mode === 'skip' && tpls['RESOLVE_RESEARCH.skip']) key = 'RESOLVE_RESEARCH.skip';
    const tpl = tpls[key];
    if (!tpl) return '';
    const actorId = typeof event.actorId === 'string' ? event.actorId : '';
    const terms = (v.terms ?? {}) as Record<string, string>;
    return fill(tpl, {
      player: playerName(actorId),
      color: typeof event.color === 'string' ? resLabel(event.color) : '',
      n: String(event.amount ?? event.count ?? event.times ?? ''),
      count: event.count === undefined ? '' : String(event.count),
      card: typeof event.cardId === 'string' ? cardName(event.cardId) : '',
      pointsNote: typeof event.points === 'number' && event.points > 0 ? `（+${event.points} ${theme.scoreUnit}）` : '',
      level: event.level !== undefined ? levelText(Number(event.level)) : '',
      effect: event.effect && typeof event.effect === 'object' ? effectText(event.effect as Effect) : '',
      stat: event.stat === 'storage' ? terms.archive ?? '' : event.stat === 'research' ? terms.research ?? '' : terms.gems ?? '',
      action: event.action === 'file' ? terms.file ?? '' : terms.research ?? '',
    });
  };
  return { resLabel, resShort, cardName, typeName, tierName, levelText, colorOf, triggerText, effectText, logText };
}

function payDesc(v: ReturnType<typeof makeVocab>, opt: PayOption): string {
  const parts = COLORS.filter((c) => (opt.spend[c] ?? 0) > 0).map((c) => `${v.resShort(c)}×${opt.spend[c]}`);
  let s = parts.join(' ') || '—';
  if (opt.converters?.length) s += ` + ${opt.converters.map((id) => v.cardName(id)).join('、')}`;
  return s;
}

function visible(card: Card | { hidden: true; id: string; level: CardLevel }): card is Card {
  return !(card as any).hidden;
}

type SheetState = { cardId: string; source: 'display' | 'filed' | 'research' | 'built' | 'opponent'; ownerId?: string };

export function GizmosGameScreen({ room, view, ended, submitAction, toggleAuto, restart, leaveRoom, openChat, actionError }: GameScreenProps) {
  const theme = useTheme();
  const v = useMemo(() => makeVocab(theme), [theme]);
  const g = view ? (view.playerView as GizmosPlayerView) : null;
  const selfId = room.youId;
  const selfMember = room.members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const me = g?.players.find((p) => p.id === selfId) ?? null;

  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [levelPick, setLevelPick] = useState<'research' | 'extra-research' | null>(null);
  const [listKind, setListKind] = useState<'filed' | 'built' | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [oppId, setOppId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<number | null>(null);
  const stateVersion = view?.stateVersion ?? -1;
  const deadline = view?.turnDeadlineAt ?? null;

  const showToast = (msg: string) => {
    setToast({ id: Date.now() + Math.random(), msg });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };
  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);
  useEffect(() => {
    setSheet(null);
    setLevelPick(null);
    setListKind(null);
    setOppId(null);
  }, [stateVersion]);
  const errNonce = actionError?.nonce ?? 0;
  const errCode = actionError?.code ?? '';
  useEffect(() => {
    if (!errNonce) return;
    const own = theme.raw(`game.err.${errCode}`);
    showToast(own ?? theme.t('game.err.INVALID_ACTION'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errNonce]);
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  if (ended) {
    const idx = ended.rankings.findIndex((r) => r.playerId === selfId);
    const myRank = idx >= 0 ? ended.rankings[idx] : null;
    return (
      <div className="screen screen-game gizmos-screen">
        <div className="gz-result">
          <h2 className="gz-result-title">{theme.t('game.result.title')}</h2>
          <p className="gz-muted">{theme.t('game.result.sub')}</p>
          {myRank && (
            <div className="gz-panel gz-result-me">
              <div className="gz-result-rank">
                {theme.t('game.result.rank', { rank: myRank.rank })} · {myRank.score} {theme.scoreUnit}
              </div>
              <div className="gz-muted">
                {theme.t('game.result.cards', { n: Number((myRank.details as any)?.cards ?? 0) })} ·{' '}
                {theme.t('game.result.tokens', { n: Number((myRank.details as any)?.tokens ?? 0) })} ·{' '}
                {theme.t('game.result.gems', { n: Number((myRank.details as any)?.gems ?? 0) })}
              </div>
            </div>
          )}
          <div className="gz-result-list">
            {ended.rankings.map((r) => (
              <div className={`gz-result-row ${r.playerId === selfId ? 'me' : ''}`} key={r.playerId}>
                <b>#{r.rank}</b>
                <span className="gz-result-name">{room.members.find((m) => m.userId === r.playerId)?.nickname ?? r.playerId}</span>
                <span className="gz-result-score">
                  {r.score} {theme.scoreUnit}
                </span>
              </div>
            ))}
          </div>
          <div className="gz-result-btns">
            {isHost && (
              <button type="button" className="gz-btn primary" onClick={restart}>
                {theme.t('game.result.again')}
              </button>
            )}
            <button type="button" className="gz-btn" onClick={leaveRoom}>
              {theme.t('game.result.back')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!g || !me) {
    return (
      <div className="screen screen-game gizmos-screen">
        <div className="gz-loading" />
      </div>
    );
  }

  const cur = g.players.find((p) => p.id === g.currentId) ?? null;
  const myTurn = g.phase !== 'ended' && g.currentId === selfId;
  const myAction = myTurn && g.phase === 'action';
  const remain = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const myAuto = !!selfMember?.auto;
  const playerName = (pid: string): string => g.players.find((p) => p.id === pid)?.name ?? room.members.find((m) => m.userId === pid)?.nickname ?? '';
  const events = view?.recentEvents ?? [];
  const lastEv = events[events.length - 1];
  const tickerText = lastEv ? v.logText(lastEv as any, playerName) : '';
  const opp = oppId ? g.players.find((p) => p.id === oppId) ?? null : null;

  const findCard = (s: SheetState): Card | null => {
    if (s.source === 'display') {
      for (const lv of LEVELS) {
        const f = (g.display?.[lv] ?? []).find((c) => c.id === s.cardId);
        if (f) return f;
      }
    }
    if (s.source === 'research') return (g.researchPool ?? []).find((c) => c.id === s.cardId) ?? null;
    const owner = g.players.find((p) => p.id === (s.ownerId ?? selfId));
    if (!owner) return null;
    if (s.source === 'filed') return (owner.filed.filter(visible) as Card[]).find((c) => c.id === s.cardId) ?? null;
    return owner.cards.find((c) => c.id === s.cardId) ?? null;
  };

  const act = (action: any) => submitAction(action);
  const sheetCard = sheet ? findCard(sheet) : null;

  const renderCard = (card: Card, opts: { small?: boolean } = {}) => {
    const col = v.colorOf(card.cost.color);
    const buildable = myAction && (g.buildOptions?.[card.id]?.length ?? 0) > 0;
    return (
      <button
        type="button"
        key={card.id}
        className={`gz-card ${opts.small ? 'small' : ''} ${buildable ? 'ok' : ''} ${myAction && !buildable ? 'dim' : ''}`}
        style={{ borderColor: col.main, background: `linear-gradient(180deg, ${col.soft}, var(--g-surface))` }}
        onClick={() => setSheet({ cardId: card.id, source: 'display' })}
      >
        <span className="gz-card-top">
          <span className="gz-cost" style={{ background: col.main }}>
            {v.resShort(card.cost.color)}
            {card.cost.amount}
          </span>
          {card.points > 0 && <span className="gz-pts">★{card.points}</span>}
        </span>
        <span className="gz-card-name">{v.cardName(card.id)}</span>
        <span className="gz-card-sub">
          {v.levelText(card.level)} · {v.typeName(card.type)}
        </span>
        {!opts.small && (
          <>
            <span className="gz-card-trig">{v.triggerText(card.trigger)}</span>
            <span className="gz-card-eff">{v.effectText(card.effect)}</span>
          </>
        )}
      </button>
    );
  };

  /* ---------- 卡牌详情抽屉 ---------- */
  let sheetNode = null;
  if (sheet && sheetCard) {
    const card = sheetCard;
    const opts = g.buildOptions?.[card.id] ?? [];
    sheetNode = (
      <div className="gz-overlay" onClick={() => setSheet(null)}>
        <div className="gz-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="gz-sheet-head">
            <b>{v.cardName(card.id)}</b>
            <span className="gz-badge">
              {v.levelText(card.level)} · {v.typeName(card.type)}
            </span>
            <button type="button" className="gz-x" onClick={() => setSheet(null)}>
              ✕
            </button>
          </div>
          <div className="gz-sheet-body">
            <div className="gz-line">
              {card.cost.amount > 0
                ? card.cost.color === 'any'
                  ? theme.t('game.card.costAny', { n: card.cost.amount })
                  : theme.t('game.card.cost', { n: card.cost.amount, color: v.resLabel(card.cost.color) })
                : theme.t('game.card.costFree')}
              {card.points > 0 ? ` · ${theme.t('game.card.points', { n: card.points })}` : ''}
            </div>
            <div className="gz-line">
              <span className="gz-muted">{theme.t('game.card.trigger')}：</span>
              {v.triggerText(card.trigger)}
            </div>
            <div className="gz-line">
              <span className="gz-muted">{theme.t('game.card.effect')}：</span>
              {v.effectText(card.effect)}
            </div>
            {myTurn && (sheet.source === 'display' || sheet.source === 'filed') && g.phase === 'action' && (
              <div className="gz-actions-col">
                {opts.map((opt, i) => (
                  <button
                    type="button"
                    key={i}
                    className="gz-btn primary"
                    onClick={() => {
                      setSheet(null);
                      act({ type: 'BUILD_CARD', cardId: card.id, optionIndex: i });
                    }}
                  >
                    {theme.t('game.action.build')} · {payDesc(v, opt)}
                  </button>
                ))}
                {sheet.source === 'display' && (
                  <button
                    type="button"
                    className="gz-btn"
                    onClick={() => {
                      setSheet(null);
                      act({ type: 'FILE_CARD', cardId: card.id });
                    }}
                  >
                    {theme.t('game.action.file')}
                  </button>
                )}
              </div>
            )}
            {myTurn && sheet.source === 'research' && g.phase === 'research' && (
              <div className="gz-actions-col">
                {opts.map((opt, i) => (
                  <button
                    type="button"
                    key={i}
                    className="gz-btn primary"
                    onClick={() => {
                      setSheet(null);
                      act({ type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'build', optionIndex: i });
                    }}
                  >
                    {theme.t('game.action.build')} · {payDesc(v, opt)}
                  </button>
                ))}
                <button
                  type="button"
                  className="gz-btn"
                  onClick={() => {
                    setSheet(null);
                    act({ type: 'RESOLVE_RESEARCH', cardId: card.id, mode: 'file' });
                  }}
                >
                  {theme.t('game.action.file')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen screen-game gizmos-screen">
      <div className="gz-top">
        <button type="button" className="gz-round-btn" onClick={() => setExitOpen(true)}>
          ‹
        </button>
        <div className="gz-top-mid">
          <div className="gz-top-line">
            <span className="gz-muted">{theme.t('game.round', { round: g.turn })}</span> ·{' '}
            <b>{theme.t('game.turnOther', { player: myTurn ? theme.t('game.you') : cur?.name ?? '' })}</b>
          </div>
          <div className="gz-pill">
            {myTurn ? (
              <span className={remain <= 10 ? 'urgent' : ''}>
                {g.phase === 'research'
                  ? theme.t('game.turnResearch')
                  : g.phase === 'extra-file'
                    ? theme.t('game.turnExtraFile')
                    : g.phase === 'extra-research'
                      ? theme.t('game.turnExtraResearch')
                      : g.phase === 'extra-pick'
                        ? theme.t('game.turnExtraPick')
                        : g.phase === 'free-build'
                          ? theme.t('game.turnFreeBuild')
                          : g.phase === 'choose-color'
                            ? theme.t('game.turnChooseColor', { count: g.pendingColors })
                            : theme.t('game.turnMe')}
                {deadline ? ` · ${Math.floor(remain / 60)}:${String(remain % 60).padStart(2, '0')}` : ''}
              </span>
            ) : (
              <span className="thinking">{theme.t('game.turnTimer')}</span>
            )}
          </div>
        </div>
        <button type="button" className="gz-round-btn" onClick={() => setLogOpen(true)}>
          ☰
        </button>
        <button type="button" className="gz-round-btn" onClick={openChat}>
          ✉
        </button>
      </div>

      {myAuto && (
        <div className="gz-auto">
          <span>{theme.t('game.autoPill')}</span>
          <button type="button" className="gz-btn primary" onClick={() => toggleAuto(false)}>
            {theme.t('game.autoReturn')}
          </button>
        </div>
      )}
      {g.endBy && g.phase !== 'ended' && (
        <div className="gz-banner">{theme.t('game.finalBanner', { player: playerName(g.endBy), n: g.remainingTurns })}</div>
      )}

      <div className="gz-opps">
        {g.players
          .filter((p) => p.id !== selfId)
          .map((p) => (
            <button type="button" key={p.id} className="gz-opp" onClick={() => setOppId(p.id)}>
              <span className="gz-opp-name">{p.name}</span>
              <span className="gz-opp-stats">
                ★{p.points} · {COLORS.map((c) => `${v.resShort(c)}${p.gems?.[c] ?? 0}`).join(' ')}
              </span>
            </button>
          ))}
      </div>

      <div className="gz-board">
        {ROW_ORDER.map((lv) => {
          const cap = lv === 1 ? 4 : lv === 2 ? 3 : 2;
          const row = g.display?.[lv] ?? [];
          return (
            <div className="gz-row" key={lv}>
              <div className="gz-tier">
                <b>{lv}</b>
                <span>{v.tierName(lv)}</span>
              </div>
              {Array.from({ length: cap }).map((_, i) =>
                row[i] ? (
                  <div className="gz-slot" key={row[i].id}>
                    {renderCard(row[i])}
                  </div>
                ) : (
                  <div className="gz-slot gz-empty" key={`e${i}`} />
                ),
              )}
              <button
                type="button"
                className="gz-deck"
                disabled={!myAction}
                onClick={() => myAction && act({ type: 'START_RESEARCH', level: lv })}
              >
                <span>{g.deckCounts?.[lv] ?? 0}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="gz-ticker" onClick={() => setLogOpen(true)}>
        <b>{theme.t('game.log.title')}</b>
        <span>{tickerText || theme.t('game.ruleHint')}</span>
      </div>

      <div className="gz-bottom">
        <div className="gz-pool">
          <span className="gz-pool-label">{theme.t('game.strip.pool')}</span>
          {(g.gemPool ?? []).map((c, i) => {
            const col = v.colorOf(c);
            return (
              <button
                type="button"
                key={i}
                className="gz-gem"
                style={{ background: col.soft, borderColor: col.main, color: col.deep }}
                disabled={!myAction}
                onClick={() => act({ type: 'PICK_GEM', index: i })}
              >
                {v.resShort(c)}
              </button>
            );
          })}
        </div>
        <div className="gz-stats">
          <span>
            ★ {theme.t('game.strip.points', { n: me.points })}
          </span>
          <span>
            {COLORS.map((c) => `${v.resShort(c)}${me.gems?.[c] ?? 0}`).join(' ')} ({me.gemTotal}/{me.upgrades.gemLimit})
          </span>
          <span>{theme.t('game.strip.research', { n: me.upgrades.research })}</span>
          <span>{theme.t('game.strip.storage', { n: me.filedCount })}</span>
          <span>{theme.t('game.strip.triggers', { n: (g.triggered ?? []).length })}</span>
        </div>
        <div className="gz-actions">
          <button type="button" className="gz-btn" onClick={() => setListKind('filed')}>
            {theme.t('game.strip.archive')} {me.filedCount}/{me.upgrades.storage}
          </button>
          <button type="button" className="gz-btn" onClick={() => setListKind('built')}>
            {theme.t('game.strip.built')} {me.cards.length}
          </button>
          <button type="button" className="gz-btn" disabled={!myAction} onClick={() => myAction && setLevelPick('research')}>
            {theme.t('game.action.research')}
          </button>
          <button type="button" className="gz-btn primary" disabled={!myAction} onClick={() => myAction && act({ type: 'PASS' })}>
            {theme.t('game.action.pass')}
          </button>
        </div>
      </div>

      {sheetNode}

      {/* 选颜色 */}
      {myTurn && g.phase === 'choose-color' && (
        <div className="gz-overlay">
          <div className="gz-panel gz-picker">
            <b>{theme.t('game.chooseColor.title')}</b>
            <p className="gz-muted">{theme.t('game.chooseColor.left', { count: g.pendingColors })}</p>
            <div className="gz-grid2">
              {COLORS.map((c) => {
                const col = v.colorOf(c);
                return (
                  <button
                    type="button"
                    key={c}
                    className="gz-choice"
                    style={{ background: col.soft, borderColor: col.main, color: col.deep }}
                    onClick={() => act({ type: 'CHOOSE_COLOR', color: c })}
                  >
                    {v.resLabel(c)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 额外存档 */}
      {myTurn && g.phase === 'extra-file' && (
        <div className="gz-overlay">
          <div className="gz-panel gz-picker">
            <b>{theme.t('game.extraFile.title')}</b>
            <div className="gz-grid2">
              {ROW_ORDER.flatMap((lv) => g.display?.[lv] ?? []).map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className="gz-choice"
                  onClick={() => act({ type: 'RESOLVE_EXTRA_FILE', cardId: card.id })}
                >
                  {v.cardName(card.id)}
                </button>
              ))}
            </div>
            <button type="button" className="gz-btn" onClick={() => act({ type: 'RESOLVE_EXTRA_FILE' })}>
              {theme.t('game.extraFile.skip')}
            </button>
          </div>
        </div>
      )}

      {/* 额外挑选 */}
      {myTurn && g.phase === 'extra-pick' && (
        <div className="gz-overlay">
          <div className="gz-panel gz-picker">
            <b>{theme.t('game.extraPick.title')}</b>
            <p className="gz-muted">{theme.t('game.extraPick.hint', { n: g.pendingPicks })}</p>
            <div className="gz-grid2">
              {(g.gemPool ?? []).map((c, i) => {
                const col = v.colorOf(c);
                return (
                  <button
                    type="button"
                    key={i}
                    className="gz-choice"
                    style={{ background: col.soft, borderColor: col.main, color: col.deep }}
                    onClick={() => act({ type: 'RESOLVE_EXTRA_PICK', index: i })}
                  >
                    {v.resLabel(c)}
                  </button>
                );
              })}
            </div>
            <button type="button" className="gz-btn" onClick={() => act({ type: 'RESOLVE_EXTRA_PICK' })}>
              {theme.t('game.extraPick.skip')}
            </button>
          </div>
        </div>
      )}

      {/* 免费建造 1 级 */}
      {myTurn && g.phase === 'free-build' && (
        <div className="gz-overlay">
          <div className="gz-panel gz-picker">
            <b>{theme.t('game.freeBuild.title')}</b>
            <div className="gz-grid2">
              {[...(g.display?.[1] ?? []), ...(me.filed.filter(visible) as Card[]).filter((c) => c.level === 1)].map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className="gz-choice"
                  onClick={() => act({ type: 'RESOLVE_FREE_BUILD', cardId: card.id })}
                >
                  {v.cardName(card.id)}
                </button>
              ))}
            </div>
            <button type="button" className="gz-btn" onClick={() => act({ type: 'RESOLVE_FREE_BUILD' })}>
              {theme.t('game.freeBuild.skip')}
            </button>
          </div>
        </div>
      )}

      {/* 研究区处理 */}
      {myTurn && g.phase === 'research' && (
        <div className="gz-overlay">
          <div className="gz-panel gz-picker">
            <b>{theme.t('game.research.title', { level: v.levelText(g.researchLevel ?? 1), count: (g.researchPool ?? []).length })}</b>
            <p className="gz-muted">{theme.t('game.research.hint')}</p>
            <div className="gz-actions-col">
              {(g.researchPool ?? []).map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className="gz-btn"
                  onClick={() => setSheet({ cardId: card.id, source: 'research' })}
                >
                  {v.cardName(card.id)} · {v.effectText(card.effect)}
                </button>
              ))}
            </div>
            <div className="gz-row2">
              <button type="button" className="gz-btn" onClick={() => act({ type: 'CANCEL_RESEARCH' })}>
                {theme.t('game.action.return')}
              </button>
              <button type="button" className="gz-btn" onClick={() => act({ type: 'RESOLVE_RESEARCH', mode: 'skip' })}>
                {theme.t('game.action.skip')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 等级选择（研究 / 额外研究） */}
      {myTurn && ((levelPick === 'research' && g.phase === 'action') || (g.phase === 'extra-research' && !sheet)) && (
        <div className="gz-overlay" onClick={() => setLevelPick(null)}>
          <div className="gz-panel gz-picker" onClick={(e) => e.stopPropagation()}>
            <b>{theme.t(g.phase === 'extra-research' ? 'game.extraResearch.title' : 'game.action.research')}</b>
            <div className="gz-actions-col">
              {LEVELS.map((lv) => (
                <button
                  type="button"
                  key={lv}
                  className="gz-btn"
                  onClick={() => {
                    const kind = g.phase === 'extra-research' ? 'extra-research' : 'research';
                    setLevelPick(null);
                    if (kind === 'extra-research') act({ type: 'START_EXTRA_RESEARCH', level: lv });
                    else act({ type: 'START_RESEARCH', level: lv });
                  }}
                >
                  {v.levelText(lv)} · {v.tierName(lv)} · {theme.t('game.strip.deck', { n: g.deckCounts?.[lv] ?? 0 })}
                </button>
              ))}
            </div>
            {g.phase !== 'extra-research' && (
              <button type="button" className="gz-btn" onClick={() => setLevelPick(null)}>
                {theme.t('common.cancel')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 档案夹 / 已建造列表 */}
      {listKind && (
        <div className="gz-overlay" onClick={() => setListKind(null)}>
          <div className="gz-panel gz-picker" onClick={(e) => e.stopPropagation()}>
            <b>{listKind === 'filed' ? theme.t('game.strip.archive') : theme.t('game.strip.built')}</b>
            <div className="gz-actions-col">
              {(listKind === 'filed' ? (me.filed.filter(visible) as Card[]) : me.cards).map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className="gz-btn"
                  onClick={() => {
                    const k = listKind;
                    setListKind(null);
                    setSheet({ cardId: card.id, source: k });
                  }}
                >
                  {v.cardName(card.id)}
                </button>
              ))}
              {(listKind === 'filed' ? me.filed.length : me.cards.length) === 0 && (
                <span className="gz-muted">{theme.t(listKind === 'filed' ? 'game.archive.empty' : 'game.built.empty')}</span>
              )}
            </div>
            <button type="button" className="gz-btn" onClick={() => setListKind(null)}>
              {theme.t('common.gotIt')}
            </button>
          </div>
        </div>
      )}

      {/* 对手详情 */}
      {opp && (
        <div className="gz-overlay" onClick={() => setOppId(null)}>
          <div className="gz-panel gz-picker" onClick={(e) => e.stopPropagation()}>
            <b>
              {opp.name} · {theme.t('game.strip.points', { n: opp.points })}
            </b>
            <span className="gz-muted">
              {theme.t('game.opp.cards', { n: opp.cards.length })} · {theme.t('game.opp.filed', { n: opp.filedCount })} ·{' '}
              {theme.t('game.opp.gems', { n: opp.gemTotal })}
            </span>
            <div className="gz-actions-col">
              {opp.cards.slice(0, 8).map((c) => (
                <span key={c.id} className="gz-muted">
                  {v.cardName(c.id)}
                </span>
              ))}
            </div>
            <span className="gz-muted">
              {theme.t('game.strip.filedHidden')}：{theme.t('game.hidden.sub')}
            </span>
            <button type="button" className="gz-btn" onClick={() => setOppId(null)}>
              {theme.t('common.gotIt')}
            </button>
          </div>
        </div>
      )}

      {/* 对局记录 */}
      {logOpen && (
        <div className="gz-overlay" onClick={() => setLogOpen(false)}>
          <div className="gz-panel gz-log" onClick={(e) => e.stopPropagation()}>
            <div className="gz-sheet-head">
              <b>{theme.t('game.log.title')}</b>
              <button type="button" className="gz-x" onClick={() => setLogOpen(false)}>
                ✕
              </button>
            </div>
            <div className="gz-log-list">
              {[...events].reverse().map((e: any) => (
                <div key={e.seq} className="gz-log-row">
                  <span className="gz-muted">#{e.seq}</span> {v.logText(e.event, playerName)}
                </div>
              ))}
              {events.length === 0 && <span className="gz-muted">{theme.t('game.log.empty')}</span>}
            </div>
          </div>
        </div>
      )}

      {/* 离开确认 */}
      {exitOpen && (
        <div className="gz-overlay" onClick={() => setExitOpen(false)}>
          <div className="gz-panel gz-picker" onClick={(e) => e.stopPropagation()}>
            <b>{theme.t('game.exit.title')}</b>
            <p className="gz-muted">{theme.t(isHost ? 'game.exit.body' : 'game.exit.bodySolo')}</p>
            <div className="gz-row2">
              <button type="button" className="gz-btn" onClick={() => setExitOpen(false)}>
                {theme.t('game.exit.stay')}
              </button>
              <button type="button" className="gz-btn primary" onClick={leaveRoom}>
                {theme.t('game.exit.leave')}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="gz-toast">{toast.msg}</div>}
    </div>
  );
}
