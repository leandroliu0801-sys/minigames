import type { CSSProperties } from 'react';
import type { GameEndedPayload, RoomMemberInfo } from '@boardgame/shared';
import type { IslandPlayerView } from '@boardgame/island-core';
import { useTheme } from '../../../theme/ThemeContext';
import { Art, setIslandSkin } from './artTheme';
import { Raw } from './parts';
import { endReasonText, playerColorVar, playerSoftVar } from './helpers';

const DETAIL_KEYS: Array<[string, string]> = [
  ['vp', 'result.vp'],
  ['buildingVp', 'result.buildingVp'],
  ['largeBonus', 'result.largeBonus'],
  ['doubloons', 'result.doubloons'],
  ['goodsCount', 'result.goodsCount'],
  ['tiebreak', 'result.tiebreak'],
  ['islandFilled', 'result.islandFilled'],
  ['buildings', 'result.buildings'],
  ['colonists', 'result.colonists'],
  ['citySpaces', 'result.citySpaces'],
];

const FLAG_COLS = ['#F793AB', '#F9CE62', '#9BCDEB', '#A6D68F', '#B7A1E4', '#F7B38C'];

function Bunting() {
  const flags = Array.from({ length: 11 }, (_, i) => {
    const x = 8 + i * 33.4;
    const y = 1 + Math.round(9 * Math.abs(Math.sin(i * 0.86 + 0.4)));
    return (
      <path
        key={i}
        d={`M${x.toFixed(1)} ${y} l15 0 l-7.5 14 z`}
        fill={FLAG_COLS[i % 6]}
        stroke="#8A6248"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    );
  });
  return (
    <svg className="res-bunting" viewBox="0 0 375 34" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M-4 3 Q90 20 187 5 T380 3"
        fill="none"
        stroke="#B98D6B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {flags}
    </svg>
  );
}

export function IslandResultScreen({
  ended,
  view,
  members,
  selfId,
  isHost,
  onRestart,
  onLeave,
}: {
  ended: GameEndedPayload;
  view: IslandPlayerView | null;
  members: RoomMemberInfo[];
  selfId: string;
  isHost: boolean;
  onRestart: () => void;
  onLeave: () => void;
}) {
  const theme = useTheme();
  setIslandSkin(theme.skinId);
  const seatOf = (pid: string) => view?.players.find((p) => p.id === pid)?.seat ?? 0;
  const nameOf = (pid: string) =>
    view?.players.find((p) => p.id === pid)?.nickname ??
    members.find((m) => m.userId === pid)?.nickname ??
    pid;
  const rankings = ended.rankings
    .slice()
    .sort((a, b) => a.rank - b.rank || seatOf(a.playerId) - seatOf(b.playerId));
  const reasons = view?.endReasons ?? [];
  return (
    <div className="screen isl-screen isl-result" data-result="island" data-skin={theme.skinId}>
      <div className="result-overlay">
        <Bunting />
        <div className="res-top">
          <span className="res-ribbon">
            {`${theme.t('sheet.result')} · ${theme.t('top.round', { round: view?.round ?? ended.totalRounds })}`}
          </span>
          <h1>{theme.t('result.title')}</h1>
          {reasons.length > 0 && (
            <div className="res-reasons">
              {reasons.map((r) => (
                <span key={r} className="reason-chip">
                  {endReasonText(theme, r)}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="res-list">
          {rankings.map((r) => {
            const seat = seatOf(r.playerId);
            const you = r.playerId === selfId;
            const d = (r.details ?? {}) as Record<string, number | string>;
            const style = {
              '--pc': playerColorVar(seat),
              '--pcs': playerSoftVar(seat),
            } as CSSProperties;
            return (
              <div
                key={r.playerId}
                className={`res-row pseat-${seat} ${you ? 'you' : ''} ${r.rank === 1 ? 'first' : ''}`}
                style={style}
                data-res-player={r.playerId}
              >
                <div className="res-head">
                  <span className="res-rank">
                    {r.rank === 1 ? <Raw html={Art.icon('crown', 18)} /> : `#${r.rank}`}
                  </span>
                  <Raw html={Art.catFace(seat, 38)} />
                  <span className="res-name">
                    {nameOf(r.playerId)}
                    {you ? <i className="tag you">{theme.t('game.you')}</i> : null}
                  </span>
                  <span className="res-score">
                    <b>{r.score}</b>
                    <small>{theme.scoreUnit}</small>
                  </span>
                </div>
                <div className="res-details">
                  {DETAIL_KEYS.map(([k, labelKey]) => (
                    <span key={k} className="res-d">
                      <em>{theme.t(labelKey)}</em>
                      <b>{d[k] ?? 0}</b>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="res-foot isl-res-foot">
          <button
            type="button"
            className="btn-primary wide"
            disabled={!isHost}
            onClick={onRestart}
            data-res="again"
            title={theme.t('result.again')}
            aria-label={theme.t('result.again')}
          >
            <span className="btn-ic">
              <Raw html={Art.icon('shipMini', 23)} />
            </span>
            <span className="btn-tx">{theme.t('result.again')}</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={onLeave}
            data-res="back"
            title={theme.t('result.back')}
            aria-label={theme.t('result.back')}
          >
            <span className="btn-ic">
              <Raw html={Art.icon('cup', 19)} />
            </span>
            <span className="btn-tx">{theme.t('result.back')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
