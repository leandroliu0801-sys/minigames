import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameEndedPayload } from '@boardgame/shared';
import { HAND_LIMIT, ZONE_IDS, type HabitatPlayerViewData } from '@boardgame/habitat-core';
import type { GameScreenProps } from '../../registry';
import { useTheme } from '../../../theme/ThemeContext';
import { HabitatIcon } from './icons';
import { HabitatBoard } from './HabitatBoard';
import { AnimalCard, HandCard, OppCard, ZoneCard } from './parts';
import { CardSheet, ExitSheet, LogSheet, RivalView, RulesSheet } from './dialogs';
import { HabitatResultScreen } from './HabitatResultScreen';
import {
  canStage,
  cardDef,
  errorText,
  fmtClock,
  formatLog,
  habitatAssets,
  phaseLabelKey,
  playerColor,
  scoreOf,
  terrShort,
  themeImageVars,
} from './helpers';
import './habitat.css';

type Overlay =
  | { kind: 'card'; cardId: string }
  | { kind: 'rules' }
  | { kind: 'log' }
  | { kind: 'exit' }
  | { kind: 'rival'; playerId: string }
  | null;

export function HabitatGameScreen({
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
  const g = view ? (view.playerView as HabitatPlayerViewData) : null;
  const selfId = room.youId;
  const selfMember = room.members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const me = g?.players.find((p) => p.id === selfId) ?? null;
  const stateVersion = view?.stateVersion ?? -1;
  const events = view?.recentEvents ?? [];
  const validActions = view?.validActions ?? [];

  const [selToken, setSelToken] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [banner, setBanner] = useState<{ id: number; text: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [now, setNow] = useState(() => Date.now());
  const bannerTimer = useRef<number | null>(null);
  const bannerSeq = useRef(0);

  const showBanner = (text: string, ms = 1800) => {
    bannerSeq.current += 1;
    setBanner({ id: bannerSeq.current, text });
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), ms);
  };

  useEffect(
    () => () => {
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    },
    [],
  );

  // server rejected an action -> local banner
  const errNonce = actionError?.nonce ?? 0;
  const errCode = actionError?.code ?? '';
  useEffect(() => {
    if (!errNonce) return;
    showBanner(errorText(theme, errCode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errNonce]);

  // countdown
  const deadline = view?.turnDeadlineAt ?? null;
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  // clear token selection when pending list changes
  useEffect(() => {
    setSelToken(0);
  }, [stateVersion]);

  const resultPayload: GameEndedPayload | null =
    ended ??
    (g && g.phase === 'GAME_OVER'
      ? {
          matchId: '',
          gameId: 'habitat_core',
          rankings: g.rankings,
          pointChanges: {},
          durationSeconds: 0,
          totalRounds: g.round,
        }
      : null);

  if (resultPayload) {
    return (
      <HabitatResultScreen
        ended={resultPayload}
        view={g}
        members={room.members}
        selfId={selfId}
        isHost={isHost}
        onRestart={restart}
        onLeave={leaveRoom}
      />
    );
  }

  const imgVars = themeImageVars(theme);
  if (!g || !me) {
    return (
      <div className="screen hab-screen" data-skin={theme.skinId} style={imgVars}>
        <div className="game-loading">
          <div className="game-loading-dot" />
        </div>
      </div>
    );
  }

  /* ----------------------------------------------------------- derived state */

  const myTurn = g.yourTurn;
  const pending = me.pending;
  const staged = me.staged;
  const selIdx = Math.min(selToken, Math.max(0, pending.length - 1));
  const selectedTerr = pending[selIdx] ?? null;
  const myPlace = myTurn && g.phase === 'TOKEN_PLACE';
  const ready = myPlace && pending.length === 0 && staged.length === 3;
  const phaseLabel = theme.t(phaseLabelKey(g, ready));
  const activePv = g.players.find((p) => p.id === g.activePlayerId) ?? null;
  const actMember = g.activePlayerId ? room.members.find((m) => m.userId === g.activePlayerId) : undefined;
  const actIsBot = !!actMember?.isBot;
  const actName = activePv?.nickname ?? '';
  const canTakeIds = new Set(
    validActions
      .filter((a) => a.type === 'TAKE_CARD')
      .map((a) => (a.action as { cardId?: string }).cardId ?? ''),
  );
  // 手牌里满足栖息地图案、可以放动物方块的卡（由引擎合法性驱动；不自动放置，由玩家点选）
  const cubeIds = new Set(
    validActions
      .filter((a) => a.type === 'PLACE_CUBE')
      .map((a) => (a.action as { cardId?: string }).cardId ?? ''),
  );
  const remain = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const assets = habitatAssets(theme);
  const paper = assets.paper ?? {};
  const icons = assets.terrainIcons ?? {};
  const paletteTotal = pending.length + staged.length;
  const paletteCls = paletteTotal ? (myPlace ? (ready ? 'has ready' : 'has active') : 'has') : '';
  const lastEv = events.length ? events[events.length - 1] : null;
  const lastLog = lastEv ? formatLog(theme, g, lastEv) : '';
  const zones = ZONE_IDS.filter((z) => g.zones[z]);
  const canTakeZone = g.phase === 'TOKEN_TAKE' && myTurn;
  const marketCanTake = g.phase === 'TOKEN_PLACE' || g.phase === 'TURN_END';

  /* --------------------------------------------------------------- actions */

  const placeAt = (cell: string) => {
    if (!myPlace || !selectedTerr) return;
    if (canStage(me, cell, selectedTerr)) {
      submitAction({ type: 'PLACE_TOKEN', cell, terr: selectedTerr });
      setSelToken(0);
    } else {
      showBanner(theme.t('game.stackOn'), 1600);
    }
  };

  const clickStaged = (cell: string) => {
    if (!myPlace) return;
    if (selectedTerr && canStage(me, cell, selectedTerr)) {
      submitAction({ type: 'PLACE_TOKEN', cell, terr: selectedTerr });
    } else {
      submitAction({ type: 'UNDO_TOKEN', cell });
    }
    setSelToken(0);
  };

  const undoAt = (cell: string) => {
    if (!myPlace || !staged.length) return;
    submitAction({ type: 'UNDO_TOKEN', cell });
    setSelToken(0);
  };

  const undoLast = () => {
    if (!myPlace || !staged.length) return;
    submitAction({ type: 'UNDO_TOKEN' });
    setSelToken(0);
  };

  const confirmPlace = () => {
    if (!ready) return;
    submitAction({ type: 'CONFIRM_PLACEMENT' });
  };

  const endTurn = () => {
    if (!myTurn || g.phase !== 'TURN_END') return;
    submitAction({ type: 'END_TURN' });
  };

  const takeCard = (cardId: string) => {
    submitAction({ type: 'TAKE_CARD', cardId });
    setOverlay(null);
  };

  const tryCube = (cardId: string) => {
    if (staged.length) {
      setOverlay(null);
      showBanner(theme.t('game.waitConfirm'));
      return;
    }
    submitAction({ type: 'PLACE_CUBE', cardId });
    setOverlay(null);
  };

  /* ------------------------------------------------------------ main button */

  let mainAction: ReactNode;
  if (!myTurn) {
    mainAction = (
      <div className="ab-main wait">
        <span>{`${theme.t('top.waiting', { player: actName })}…`}</span>
      </div>
    );
  } else if (g.phase === 'TOKEN_TAKE') {
    mainAction = (
      <div className="ab-main wait">
        <HabitatIcon name="paw" size={19} className="ab-paw" />
        <span>{theme.t('game.zoneTake')}</span>
      </div>
    );
  } else if (g.phase === 'TOKEN_PLACE') {
    if (pending.length === 0) {
      mainAction = (
        <div className="ab-split">
          <button type="button" className="ab-undo" onClick={undoLast} aria-label={theme.t('game.undo')}>
            <HabitatIcon name="back" size={12} className="ab-undo-ic" />
            <span>{theme.t('game.undo')}</span>
          </button>
          <button type="button" className="ab-main go confirm" onClick={confirmPlace}>
            <HabitatIcon name="check" size={19} className="ab-paw" />
            <span>{theme.t('game.confirm')}</span>
          </button>
        </div>
      );
    } else if (staged.length > 0) {
      mainAction = (
        <div className="ab-split">
          <button type="button" className="ab-undo" onClick={undoLast} aria-label={theme.t('game.undo')}>
            <HabitatIcon name="back" size={12} className="ab-undo-ic" />
            <span>{theme.t('game.undo')}</span>
          </button>
          <div className="ab-main wait">
            <span>{theme.t('game.stillLeft', { n: pending.length })}</span>
          </div>
        </div>
      );
    } else {
      mainAction = (
        <div className="ab-main wait">
          <HabitatIcon name="paw" size={19} className="ab-paw" />
          <span>{theme.t('game.placeHint')}</span>
        </div>
      );
    }
  } else {
    mainAction = (
      <button type="button" className="ab-main go" onClick={endTurn}>
        <HabitatIcon name="paw" size={19} className="ab-paw" />
        <span>{theme.t('game.endTurn')}</span>
      </button>
    );
  }

  /* -------------------------------------------------------------- overlays */

  const renderOverlay = () => {
    if (!overlay) return null;
    switch (overlay.kind) {
      case 'card': {
        const def = cardDef(overlay.cardId);
        if (!def) return null;
        const inHand = me.hand.find((h) => h.cardId === overlay.cardId);
        const done = me.completed.includes(overlay.cardId);
        const canCube = !!inHand && inHand.cubesLeft > 0 && myTurn && staged.length === 0 && cubeIds.has(overlay.cardId);
        const waitConfirm = !!inHand && inHand.cubesLeft > 0 && myTurn && staged.length > 0;
        return (
          <CardSheet
            theme={theme}
            def={def}
            inHandCubes={inHand ? inHand.cubesLeft : null}
            done={done}
            canTake={canTakeIds.has(overlay.cardId)}
            canCube={canCube}
            waitConfirm={waitConfirm}
            onTake={() => takeCard(overlay.cardId)}
            onTryCube={() => tryCube(overlay.cardId)}
            onClose={() => setOverlay(null)}
          />
        );
      }
      case 'rules':
        return <RulesSheet theme={theme} onClose={() => setOverlay(null)} />;
      case 'log':
        return <LogSheet theme={theme} g={g} events={events} onClose={() => setOverlay(null)} />;
      case 'exit':
        return (
          <ExitSheet
            theme={theme}
            onStay={() => setOverlay(null)}
            onAuto={() => {
              setOverlay(null);
              toggleAuto(true);
            }}
            onLeave={leaveRoom}
            onClose={() => setOverlay(null)}
          />
        );
      default:
        return null;
    }
  };

  const rival = overlay?.kind === 'rival' ? g.players.find((p) => p.id === overlay.playerId) : null;

  /* ----------------------------------------------------------------- render */

  return (
    <div className="screen hab-screen" data-skin={theme.skinId} style={imgVars}>
      {/* topbar: avatar / seat dots / palette / pouch */}
      <div className="topbar hb-topbar">
        <button type="button" className="tb-avatar" onClick={() => setOverlay({ kind: 'exit' })} aria-label="exit" title={theme.t('game.exit.title')}>
          {paper.avatar && <img src={theme.asset(paper.avatar)} alt="" />}
        </button>
        <div className="tb-dots">
          {g.players.map((pl) => (
            <i
              key={pl.id}
              className={`tb-dot ${pl.id === g.activePlayerId ? 'on' : ''}`}
              style={{ '--c': playerColor(pl.seat) } as CSSProperties}
            />
          ))}
        </div>
        <div className={`tb-palette ${paletteCls}`} title={theme.t('game.pending')}>
          {pending.map((t, i) => (
            <button
              key={`p${i}`}
              type="button"
              className={`tb-tok-btn ${selIdx === i ? 'sel' : ''}`}
              onClick={() => setSelToken(i)}
              aria-label={theme.t('game.selToken', { terr: terrShort(theme, t) })}
            >
              {icons[t] && <img className="terr-chip" src={theme.asset(icons[t])} alt="" draggable={false} />}
            </button>
          ))}
          {staged.map((st, i) => (
            <span key={`s${i}`} className="tb-tok-staged" title={theme.t('game.stagedTip')}>
              {icons[st.terr] && <img className="terr-chip" src={theme.asset(icons[st.terr])} alt="" draggable={false} />}
            </span>
          ))}
          {Array.from({ length: Math.max(0, 3 - paletteTotal) }, (_, i) => (
            <i key={`e${i}`} className={`tb-empty e${i + 1}`} />
          ))}
        </div>
        <div className="tb-bag" title={theme.t('game.bagLeft')}>
          {paper.pouch && <img src={theme.asset(paper.pouch)} alt="" />}
          <b>{g.bagCount}</b>
        </div>
        <button type="button" className="tb-chat" data-chat="1" onClick={openChat} aria-label="chat" title="chat">
          <HabitatIcon name="chat" size={19} />
        </button>
      </div>

      <div className="statusline">
        <span className="tb-round">
          <HabitatIcon name="clock" size={11} />
          {`${theme.t('top.round', { round: g.round })} · ${phaseLabel}${deadline ? ` · ${fmtClock(remain)}` : ''}`}
        </span>
        <span className={`tb-turn ${actIsBot ? 'bot' : ''}`}>
          <HabitatIcon name={actIsBot ? 'robot' : 'paw'} size={10} />
          {myTurn ? theme.t('top.yourTurn') : theme.t('top.waiting', { player: actName })}
        </span>
      </div>

      {banner && (
        <div className="banner" key={banner.id} role="status">
          {banner.text}
        </div>
      )}

      {selfMember?.auto && (
        <div className="hb-auto">
          <span className="hb-auto-text">
            <HabitatIcon name="robot" size={13} />
            {theme.t('auto.banner')}
          </span>
          <button type="button" className="hb-auto-btn" onClick={() => toggleAuto(false)}>
            {theme.t('auto.return')}
          </button>
        </div>
      )}

      <div className="tab-body">
        {/* players strip (self first so own live score & breakdown are always visible) */}
        <div className="opp-strip">
          <OppCard
            key={me.id}
            theme={theme}
            pv={me}
            acting={me.id === g.activePlayerId}
            isBot={false}
            isSelf
            score={scoreOf(me, g.boardSide).total}
            onOpen={() => setOverlay({ kind: 'rival', playerId: me.id })}
          />
          {g.players
            .filter((p) => p.id !== me.id)
            .map((p) => (
              <OppCard
                key={p.id}
                theme={theme}
                pv={p}
                acting={p.id === g.activePlayerId}
                isBot={!!room.members.find((m) => m.userId === p.id)?.isBot}
                score={scoreOf(p, g.boardSide).total}
                onOpen={() => setOverlay({ kind: 'rival', playerId: p.id })}
              />
            ))}
        </div>

        {/* market row */}
        <div className="market-row" aria-label={theme.t('market.title')}>
          {g.market.map((mid) => {
            const def = cardDef(mid);
            if (!def) return null;
            return (
              <AnimalCard
                key={mid}
                theme={theme}
                def={def}
                canTake={marketCanTake && myTurn && canTakeIds.has(mid)}
                onOpen={() => setOverlay({ kind: 'card', cardId: mid })}
              />
            );
          })}
        </div>

        {/* board */}
        <div className="board-wrap">
          <div className="board-scroll" style={{ transform: `scale(${zoom})` }}>
            <HabitatBoard
              theme={theme}
              pv={me}
              side={g.boardSide}
              showStaged
              interactive={myPlace}
              selectedTerr={selectedTerr}
              onPlace={placeAt}
              onStagedClick={clickStaged}
              onUndoAt={undoAt}
            />
          </div>
          <div className="board-tools">
            <button
              type="button"
              className="tool-btn"
              onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.15) * 100) / 100))}
              aria-label="zoom out"
            >
              <HabitatIcon name="minus" size={10} />
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.15) * 100) / 100))}
              aria-label="zoom in"
            >
              <HabitatIcon name="plus" size={10} />
            </button>
            <button type="button" className="tool-btn wide" onClick={() => setZoom(1)}>
              {theme.t('game.zoomReset')}
            </button>
          </div>
        </div>

        {/* hand strip */}
        <div className="hand-strip">
          <span className="hs-label">
            {theme.t('hand.title')}
            <b>{`${me.hand.length}/${HAND_LIMIT}`}</b>
          </span>
          {me.hand.length === 0 && <span className="hs-empty">{theme.t('hand.empty')}</span>}
          {me.hand.map((hc) => {
            const def = cardDef(hc.cardId);
            if (!def) return null;
            return (
              <HandCard
                key={hc.cardId}
                theme={theme}
                def={def}
                cubesLeft={hc.cubesLeft}
                canCube={cubeIds.has(hc.cardId)}
                onOpen={() => setOverlay({ kind: 'card', cardId: hc.cardId })}
              />
            );
          })}
          {me.completed.length > 0 && (
            <>
              <span className="hs-label done">
                {theme.t('hand.done')}
                <b>{me.completed.length}</b>
              </span>
              {me.completed.map((cid) => {
                const def = cardDef(cid);
                if (!def) return null;
                return (
                  <HandCard
                    key={cid}
                    theme={theme}
                    def={def}
                    cubesLeft={0}
                    done
                    onOpen={() => setOverlay({ kind: 'card', cardId: cid })}
                  />
                );
              })}
            </>
          )}
        </div>

        {/* zones row */}
        <div className="zones-row">
          {zones.map((z, i) => (
            <ZoneCard
              key={z}
              theme={theme}
              index={i}
              tokens={g.zones[z] ?? []}
              canTake={canTakeZone && (g.zones[z]?.length ?? 0) === 3}
              onTake={() => {
                submitAction({ type: 'TAKE_TOKENS', zone: z });
                setSelToken(0);
              }}
            />
          ))}
        </div>
      </div>

      {/* bottom */}
      <div className="bottom">
        <div className="logbar">{lastLog}</div>
        <div className="actionbar">
          <button type="button" className="ab-side dice" onClick={() => setOverlay({ kind: 'rules' })} aria-label={theme.t('game.rules.title')} title={theme.t('game.rules.title')}>
            <HabitatIcon name="dice" size={22} />
          </button>
          {mainAction}
          <button type="button" className="ab-side search" onClick={() => setOverlay({ kind: 'log' })} aria-label={theme.t('game.log.title')} title={theme.t('game.log.title')}>
            <HabitatIcon name="search" size={22} />
          </button>
        </div>
      </div>

      {renderOverlay()}

      {rival && (
        <RivalView
          theme={theme}
          g={g}
          pv={rival}
          isBot={!!room.members.find((m) => m.userId === rival.id)?.isBot}
          onClose={() => setOverlay(null)}
        />
      )}
    </div>
  );
}
