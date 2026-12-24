import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BONUS_RESOURCE_IDS,
  avatarAssetPath,
  type BonusResourceId,
  type ResourceId,
  type TierId,
} from '@boardgame/shared';
import type { GemsCardDef, GemsPlayerView } from '@boardgame/gems-core';
import { ALL_CARDS } from '@boardgame/gems-core/data';
import type { GameScreenProps } from '../../registry';
import { useTheme, type LogContext, type LogPart } from '../../../theme/ThemeContext';
import { GIcon } from './icons';
import { GemsResultScreen } from './GemsResultScreen';
import {
  BlindDialog,
  CardSheet,
  DiscardDialog,
  ExitDialog,
  LogSheet,
  OpponentDialog,
  PatronDetailDialog,
  PatronDialog,
} from './dialogs';
import {
  ALL_RES,
  ERROR_TEXT,
  findOnBoard,
  selectionInfo,
  TIER_NO,
  TIER_ORDER,
  totalRes,
  visibleReserved,
} from './helpers';
import './gems.css';

export function GemsGameScreen({
  room,
  view,
  ended,
  submitAction,
  toggleAuto,
  restart,
  leaveRoom,
  openChat,
  actionError,
}: GameScreenProps) {
  const theme = useTheme();
  const g = view ? (view.playerView as GemsPlayerView) : null;
  const selfId = room.youId;
  const selfMember = room.members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const me = g?.players.find((p) => p.id === selfId) ?? null;

  const [selected, setSelected] = useState<Partial<Record<BonusResourceId, number>>>({});
  const [sheet, setSheet] = useState<{ cardId: string; source: 'board' | 'reserved' } | null>(null);
  const [blindTier, setBlindTier] = useState<TierId | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [detail, setDetail] = useState<{ type: 'opponent' | 'patron'; id: string } | null>(null);
  const [discardSel, setDiscardSel] = useState<Partial<Record<ResourceId, number>>>({});
  const [patronChoice, setPatronChoice] = useState<string | null>(null);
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

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  // 状态推进后清理临时选择与弹窗
  useEffect(() => {
    setSelected({});
    setSheet(null);
    setBlindTier(null);
    setDiscardSel({});
    setPatronChoice(null);
    setDetail(null);
  }, [stateVersion]);

  // 服务端拒绝动作 → 本地提示
  const errNonce = actionError?.nonce ?? 0;
  const errCode = actionError?.code ?? '';
  useEffect(() => {
    if (!errNonce) return;
    showToast(ERROR_TEXT[errCode] ?? ERROR_TEXT.INVALID_ACTION);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errNonce]);

  // patron 多选时默认选中第一位
  const eligibleKey = g ? g.eligiblePatronIds.join(',') : '';
  useEffect(() => {
    if (!g || g.phase !== 'CHOOSE_PATRON' || !eligibleKey) return;
    if (!patronChoice || !g.eligiblePatronIds.includes(patronChoice)) {
      setPatronChoice(g.eligiblePatronIds[0] ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligibleKey, patronChoice, g?.phase]);

  // 倒计时
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  if (ended) {
    return (
      <GemsResultScreen
        ended={ended}
        view={g}
        members={room.members}
        selfId={selfId}
        isHost={isHost}
        onRestart={restart}
        onLeave={leaveRoom}
      />
    );
  }

  if (!g || !me) {
    return (
      <div className="screen screen-game gems-screen">
        <div className="game-loading">
          <div className="game-loading-dot" />
        </div>
      </div>
    );
  }

  const cur = g.players.find((p) => p.seat === g.currentSeat) ?? null;
  const myTurn = !!cur && cur.id === selfId && g.phase !== 'GAME_OVER';
  const myMain = myTurn && g.phase === 'MAIN_ACTION';
  const total = totalRes(me.resources);
  const selInfo = selectionInfo(g, selected, theme);
  const myReserved = visibleReserved(me);
  const curMember = cur ? room.members.find((m) => m.userId === cur.id) : undefined;
  const curIsBot = !!curMember?.isBot;
  const remain = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const fmtTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const myAuto = !!selfMember?.auto;

  const logCtx: LogContext = {
    playerName: (pid) =>
      g.players.find((p) => p.id === pid)?.nickname ??
      room.members.find((m) => m.userId === pid)?.nickname ??
      '',
    cardById: (id) => ALL_CARDS.find((c) => c.id === id),
  };
  const events = view?.recentEvents ?? [];
  const lastEv = events[events.length - 1];
  const tickerParts: LogPart[] = lastEv ? theme.formatEvent(lastEv, logCtx) : [];

  const renderParts = (parts: LogPart[]) =>
    parts.map((p, i) =>
      p.kind === 'text' ? (
        <span key={i}>{p.text}</span>
      ) : (
        <img key={i} className="inl-res" src={theme.resIcon(p.res)} alt="" draggable={false} />
      ),
    );

  // ---------- 交互 ----------
  const pickRes = (id: BonusResourceId) => {
    if (!myMain) {
      showToast(myTurn ? '先把眼前这一步完成吧' : '还没轮到你哦');
      return;
    }
    if ((g.bank[id] ?? 0) <= 0) {
      showToast('这种资源已经被拿光啦');
      return;
    }
    const picked = BONUS_RESOURCE_IDS.filter((x) => (selected[x] ?? 0) > 0);
    const next = { ...selected };
    if (!next[id]) {
      if (picked.length >= 3) {
        showToast('最多选 3 种资源，先取消一种吧');
        return;
      }
      next[id] = 1;
    } else if (next[id] === 1) {
      if (picked.length === 1) {
        if (g.bank[id] >= 4) next[id] = 2;
        else {
          delete next[id];
          showToast(`${theme.resLabel(id)} 只剩 ${g.bank[id]} 份，不能一次拿 2 份`);
        }
      } else {
        delete next[id];
      }
    } else {
      delete next[id];
    }
    setSelected(next);
  };

  const confirmTake = () => {
    if (!selInfo.legal) {
      showToast(selInfo.hint || '还没选好哦');
      return;
    }
    if (selInfo.picked.length === 1 && selected[selInfo.picked[0]] === 2) {
      submitAction({ type: 'TAKE_TWO', resource: selInfo.picked[0] });
    } else {
      submitAction({ type: 'TAKE_THREE', resources: selInfo.picked });
    }
  };

  const clickDeck = (tier: TierId) => {
    if (!myMain) {
      showToast(myTurn ? '先把眼前这一步完成吧' : '还没轮到你哦');
      return;
    }
    if (!g.hints.canReserve) {
      showToast(theme.t('game.reservedFull'));
      return;
    }
    if ((g.deckCounts[tier] ?? 0) <= 0) {
      showToast('这里已经没有卡牌啦');
      return;
    }
    setBlindTier(tier);
  };

  const changeDiscard = (id: ResourceId, delta: number) => {
    const have = me.resources[id] ?? 0;
    const excess = g.mustDiscard > 0 ? g.mustDiscard : Math.max(0, total - 10);
    const curSel = discardSel[id] ?? 0;
    const next = Math.max(0, Math.min(have, curSel + delta));
    const others = ALL_RES.reduce((s, x) => s + (discardSel[x] ?? 0), 0) - curSel;
    if (others + next > excess) {
      showToast(`最多放回 ${excess} 份`);
      return;
    }
    setDiscardSel({ ...discardSel, [id]: next });
  };

  const confirmDiscard = () => {
    const resources: Partial<Record<ResourceId, number>> = {};
    for (const id of ALL_RES) {
      const n = discardSel[id] ?? 0;
      if (n > 0) resources[id] = n;
    }
    submitAction({ type: 'DISCARD', resources });
  };

  // ---------- 派生节点 ----------
  const showDiscard = myTurn && g.phase === 'DISCARD_RESOURCES' && (g.mustDiscard > 0 || total > 10);
  const showPatron = myTurn && g.phase === 'CHOOSE_PATRON' && g.eligiblePatronIds.length > 0;
  const oppDetail = detail?.type === 'opponent' ? (g.players.find((p) => p.id === detail.id) ?? null) : null;

  let sheetNode: ReactNode = null;
  if (sheet) {
    let card: GemsCardDef | null = null;
    let fromDeck = false;
    if (sheet.source === 'reserved') {
      const r = myReserved.find((x) => x.card.id === sheet.cardId);
      if (r) {
        card = r.card;
        fromDeck = r.fromDeck;
      }
    } else {
      card = findOnBoard(g, sheet.cardId)?.card ?? null;
    }
    if (card) {
      const cardId = card.id;
      const loc = sheet.source === 'board' ? findOnBoard(g, cardId) : null;
      const source = sheet.source;
      sheetNode = (
        <CardSheet
          card={card}
          source={source}
          fromDeck={fromDeck}
          g={g}
          me={me}
          canAct={myMain}
          onClose={() => setSheet(null)}
          onReserve={() => {
            if (!loc) return;
            setSheet(null);
            submitAction({ type: 'RESERVE_BOARD', tier: loc.tier, index: loc.index });
          }}
          onBuy={() => {
            setSheet(null);
            if (source === 'reserved') submitAction({ type: 'BUY_RESERVED', cardId });
            else if (loc) submitAction({ type: 'BUY_BOARD', tier: loc.tier, index: loc.index });
          }}
        />
      );
    }
  }

  const leader = g.players.slice().sort((a, b) => b.points - a.points)[0];

  return (
    <div className="screen screen-game gems-screen">
      {/* 顶部栏 */}
      <div className="topbar g-topbar">
        <button type="button" className="g-icon-btn" aria-label="exit" onClick={() => setExitOpen(true)}>
          <GIcon name="back" size={18} />
        </button>
        <div className="tb-main">
          <div className="tb-line">
            <span className="tb-round">{theme.t('game.round', { round: g.round })}</span>
            <span className="tb-dot">·</span>
            <span className="tb-turn">
              {theme.t('game.turnOther', { player: myTurn ? theme.t('game.you') : (cur?.nickname ?? '') })}
            </span>
          </div>
          <div className="tb-sub">
            {myTurn && g.phase === 'MAIN_ACTION' && deadline ? (
              <span className={`timer-pill ${remain <= 10 ? 'urgent' : ''}`}>{fmtTime(remain)}</span>
            ) : !myTurn && curIsBot ? (
              <span className="timer-pill thinking">
                <GIcon name="robot" size={12} />
                {theme.t('game.turnTimer')}
              </span>
            ) : myTurn ? (
              <span className="timer-pill prompt">
                {g.phase === 'DISCARD_RESOURCES'
                  ? theme.t('game.turnDiscard', { count: g.mustDiscard })
                  : g.phase === 'CHOOSE_PATRON'
                    ? theme.t('game.turnPatron', { count: g.eligiblePatronIds.length })
                    : theme.t('game.turnMe')}
              </span>
            ) : null}
          </div>
        </div>
        <div className="tb-actions">
          <button type="button" className="g-icon-btn" aria-label="log" onClick={() => setLogOpen(true)}>
            <GIcon name="log" size={17} />
          </button>
          <button type="button" className="g-icon-btn" aria-label="chat" onClick={openChat}>
            <GIcon name="chat" size={17} />
          </button>
        </div>
      </div>

      {/* 托管提示条 */}
      {myAuto && (
        <div className="auto-bar">
          <span className="auto-text">
            <GIcon name="robot" size={13} />
            {theme.t('game.autoPill')}
          </span>
          <button type="button" className="auto-btn" onClick={() => toggleAuto(false)}>
            {theme.t('game.autoReturn')}
          </button>
        </div>
      )}

      {/* 终局倒计时横幅 */}
      {g.finalRoundTriggered && g.phase !== 'GAME_OVER' && leader && (
        <div className="final-banner">
          <GIcon name="flame" size={13} />
          {theme.t('game.finalBanner', {
            player: leader.nickname,
            score: leader.points,
            scoreUnit: theme.scoreUnit,
          })}
        </div>
      )}

      {/* 对手条 */}
      <div className="opp-strip">
        {g.players
          .filter((p) => p.id !== selfId)
          .map((p) => {
            const m = room.members.find((x) => x.userId === p.id);
            const avSrc = !m?.isBot ? avatarAssetPath(m?.avatar) : null;
            return (
              <button
                type="button"
                className="opp-card"
                key={p.id}
                onClick={() => setDetail({ type: 'opponent', id: p.id })}
              >
                <span className={`g-avatar ${m?.isBot ? 'bot' : ''} ${avSrc ? 'pic' : ''}`}>
                  {m?.isBot ? (
                    <GIcon name="robot" size={15} />
                  ) : avSrc ? (
                    <img src={avSrc} alt="" draggable={false} />
                  ) : (
                    p.nickname.slice(0, 1)
                  )}
                </span>
                <span className="opp-main">
                  <span className="opp-name">
                    {p.nickname}
                    {m?.auto ? ' · 托管' : ''}
                  </span>
                  <span className="opp-stats">
                    <b>
                      <GIcon name="star" size={12} />
                      {p.points}
                    </b>
                    <em>
                      <img className="res-ico" src={theme.resIcon('res_1')} alt="" />
                      {totalRes(p.resources)}
                    </em>
                  </span>
                </span>
              </button>
            );
          })}
      </div>

      {/* patron 横条 */}
      <div className="patron-strip">
        <span className="strip-label">{theme.t('game.strip.patron')}</span>
        {g.patrons.length === 0 && <span className="patron-none">{theme.t('game.patron.none')}</span>}
        {g.patrons.map((pt) => {
          const reqs = BONUS_RESOURCE_IDS.filter((r) => (pt.requirements[r] ?? 0) > 0);
          const unmet = reqs.reduce(
            (s, r) => s + Math.max(0, (pt.requirements[r] ?? 0) - (me.bonuses[r] ?? 0)),
            0,
          );
          return (
            <button
              type="button"
              className={`patron-card ${unmet === 1 ? 'near' : ''}`}
              key={pt.id}
              onClick={() => setDetail({ type: 'patron', id: pt.id })}
            >
              <span className="patron-face">
                <img src={theme.patronPortrait(pt.id)} alt="" draggable={false} />
              </span>
              <span className="patron-meta">
                <b>
                  <GIcon name="star" size={11} />
                  {pt.points}
                </b>
                <span className="patron-reqs">
                  {reqs.map((r) => (
                    <span
                      className={`preq ${(me.bonuses[r] ?? 0) >= (pt.requirements[r] ?? 0) ? 'done' : ''}`}
                      key={r}
                    >
                      <img className="res-ico" src={theme.resIcon(r)} alt="" />
                      {pt.requirements[r]}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* 卡牌市场 */}
      <div className="board">
        {TIER_ORDER.map((tier) => {
          const row = g.boardCards[tier] ?? [];
          const deckCount = g.deckCounts[tier] ?? 0;
          const no = TIER_NO[tier];
          return (
            <div className="tier-row" key={tier}>
              <div className="tier-label">
                <b>{no}</b>
                <span>{theme.tierName(tier)}</span>
              </div>
              <button
                type="button"
                className={`g-deck tier-${no}`}
                disabled={deckCount <= 0}
                onClick={() => clickDeck(tier)}
                aria-label={`${theme.t('game.deck')} ${deckCount}`}
              >
                <span className="g-deck-art">
                  <img src={theme.cardBack(tier)} alt="" draggable={false} />
                </span>
                <span className="g-deck-count">
                  {deckCount > 0 ? theme.t('game.deckLeft', { n: deckCount }) : theme.t('game.deckEmpty')}
                </span>
              </button>
              {row.map((card, index) => {
                if (!card) {
                  return (
                    <div className="g-card empty" key={`empty-${index}`}>
                      <GIcon name="empty" size={18} />
                    </div>
                  );
                }
                const afford = g.hints.board[card.id];
                const cls =
                  afford?.status === 'free' ? 'afford-free' : afford?.status === 'withGold' ? 'afford-gold' : '';
                const costEntries = BONUS_RESOURCE_IDS.filter((r) => (card.cost[r] ?? 0) > 0);
                return (
                  <button
                    type="button"
                    className={`g-card tier-${no} ${cls}`}
                    key={card.id}
                    onClick={() => setSheet({ cardId: card.id, source: 'board' })}
                    aria-label={theme.cardName(card)}
                  >
                    <span className="g-card-top">
                      <span className="pts">
                        {card.points > 0 ? (
                          <>
                            <GIcon name="star" size={12} />
                            {card.points}
                          </>
                        ) : (
                          ''
                        )}
                      </span>
                      <span className={`bonus-dot res-soft-${card.bonus}`}>
                        <img className="res-ico" src={theme.resIcon(card.bonus)} alt="" />
                      </span>
                    </span>
                    <span className="g-card-art">
                      <img src={theme.cardArt(card)} alt="" draggable={false} />
                    </span>
                    <span className={`g-card-cost ${costEntries.length >= 4 ? 'n4' : ''}`}>
                      {costEntries.map((r) => (
                        <span className="cost-item" key={r}>
                          <img className="res-ico" src={theme.resIcon(r)} alt="" />
                          {card.cost[r]}
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* 播报条 / 浮动确认条（同一槽位互斥：选资源时确认条顶替播报条，避免多占一行挤压卡牌区） */}
      {myMain && selInfo.total > 0 ? (
        <div className="confirm-bar">
          <div className="confirm-info">
            <span className="ci-label">{theme.t('game.selectedPrefix')}</span>
            {selInfo.picked.map((id) => (
              <span className="sel-chip" key={id}>
                <span className={`sc-ico res-soft-${id}`}>
                  <img className="res-ico" src={theme.resIcon(id)} alt="" />
                </span>
                ×{selected[id]}
              </span>
            ))}
            {!selInfo.legal && selInfo.hint && <span className="ci-hint">{selInfo.hint}</span>}
          </div>
          <div className="confirm-btns">
            <button type="button" className="g-btn-ghost xs" onClick={() => setSelected({})}>
              清空
            </button>
            <button type="button" className="g-btn-primary sm" disabled={!selInfo.legal} onClick={confirmTake}>
              {theme.t('game.btnTake')}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="ticker" onClick={() => setLogOpen(true)}>
          <span className="ticker-tag">{theme.t('game.log.title')}</span>
          <span className="ticker-text">
            {tickerParts.length > 0 ? renderParts(tickerParts) : theme.t('game.ruleHint')}
          </span>
        </button>
      )}

      {/* 资源区 */}
      <div className="bank">
        {ALL_RES.map((id) => {
          const cnt = g.bank[id] ?? 0;
          const s = id === 'wild' ? 0 : (selected[id as BonusResourceId] ?? 0);
          const dis = !myMain || cnt <= 0;
          return (
            <button
              type="button"
              className={`bank-chip ${s ? 'selected' : ''} ${dis ? 'disabled' : ''}`}
              key={id}
              onClick={() => {
                if (id === 'wild') {
                  if (!myMain) {
                    showToast(myTurn ? '先把眼前这一步完成吧' : '还没轮到你哦');
                    return;
                  }
                  showToast(
                    `${theme.resLabel('wild')} 不能直接拿，${theme.manifest.vocabulary.terms.reserve}时会附赠 1 份`,
                  );
                  return;
                }
                pickRes(id as BonusResourceId);
              }}
              aria-label={`${theme.resLabel(id)} ${cnt}`}
            >
              <span className={`chip-ico res-${id}`}>
                <img src={theme.resChip(id)} alt="" draggable={false} />
              </span>
              <span className="chip-count">{cnt}</span>
              {s > 0 && <span className="chip-sel">+{s}</span>}
            </button>
          );
        })}
      </div>

      {/* 我的资产区 */}
      <div className="assets">
        <div className="assets-row1">
          <span className="me-score">
            <GIcon name="star" size={16} />
            {me.points} <small>{theme.t('game.assets.score')}</small>
          </span>
          <span className={`me-total ${total > 10 ? 'over' : ''}`}>
            {theme.t('game.assets.hand')} {total}/10
          </span>
          <span className="assets-bonus">
            <span className="assets-label">{theme.t('game.assets.bonus')}</span>
            {BONUS_RESOURCE_IDS.filter((id) => (me.bonuses[id] ?? 0) > 0).map((id) => (
              <span className={`bonus-chip res-soft-${id}`} key={id}>
                <img className="res-ico" src={theme.resIcon(id)} alt="" />+{me.bonuses[id]}
              </span>
            ))}
            {BONUS_RESOURCE_IDS.every((id) => (me.bonuses[id] ?? 0) === 0) && (
              <span className="bonus-none">{theme.t('game.assets.none')}</span>
            )}
          </span>
        </div>
        <div className="assets-row2">
          {ALL_RES.map((id) => (
            <span
              className={`mini-res res-soft-${id} ${(me.resources[id] ?? 0) === 0 ? 'zero' : ''}`}
              key={id}
            >
              <img className="res-ico" src={theme.resIcon(id)} alt="" />
              <b>{me.resources[id] ?? 0}</b>
            </span>
          ))}
        </div>
        <div className="assets-row3">
          <span className="assets-label">
            {theme.t('game.assets.reserved')} {myReserved.length}/3
          </span>
          <div className="reserved-row">
            {[0, 1, 2].map((i) => {
              const r = myReserved[i];
              if (!r) {
                return (
                  <span className="reserved-slot empty" key={i}>
                    <GIcon name="empty" size={15} />
                  </span>
                );
              }
              return (
                <button
                  type="button"
                  className={`reserved-slot filled tier-${TIER_NO[r.card.tier]}`}
                  key={i}
                  onClick={() => setSheet({ cardId: r.card.id, source: 'reserved' })}
                  aria-label={theme.cardName(r.card)}
                >
                  <span className="rs-art">
                    <img src={theme.cardArt(r.card)} alt="" draggable={false} />
                  </span>
                  <span className="rs-pts">
                    {r.card.points > 0 ? (
                      <>
                        <GIcon name="star" size={11} />
                        {r.card.points}
                      </>
                    ) : (
                      ''
                    )}
                  </span>
                  <span className={`rs-bonus res-soft-${r.card.bonus}`}>
                    <img className="res-ico" src={theme.resIcon(r.card.bonus)} alt="" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 弹窗 */}
      {showDiscard && (
        <DiscardDialog g={g} me={me} sel={discardSel} onChange={changeDiscard} onConfirm={confirmDiscard} />
      )}
      {showPatron && (
        <PatronDialog
          ids={g.eligiblePatronIds}
          g={g}
          chosen={patronChoice}
          onChoose={setPatronChoice}
          onConfirm={() => {
            if (patronChoice) submitAction({ type: 'CHOOSE_PATRON', patronId: patronChoice });
          }}
        />
      )}
      {sheetNode}
      {blindTier && (
        <BlindDialog
          tier={blindTier}
          g={g}
          me={me}
          onCancel={() => setBlindTier(null)}
          onConfirm={() => {
            const t = blindTier;
            setBlindTier(null);
            submitAction({ type: 'RESERVE_DECK', tier: t });
          }}
        />
      )}
      {logOpen && <LogSheet events={events} ctx={logCtx} onClose={() => setLogOpen(false)} />}
      {exitOpen && (
        <ExitDialog
          auto={myAuto}
          onStay={() => setExitOpen(false)}
          onAuto={() => {
            setExitOpen(false);
            toggleAuto(true);
          }}
          onLeave={leaveRoom}
        />
      )}
      {oppDetail && (
        <OpponentDialog
          player={oppDetail}
          member={room.members.find((m) => m.userId === oppDetail.id)}
          onClose={() => setDetail(null)}
        />
      )}
      {detail?.type === 'patron' && (
        <PatronDetailDialog patronId={detail.id} g={g} me={me} onClose={() => setDetail(null)} />
      )}
      {toast && (
        <div className="g-toast" key={toast.id} role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
