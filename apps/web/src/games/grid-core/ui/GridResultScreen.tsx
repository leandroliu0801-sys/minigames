import type { GameEndedPayload, RoomMemberInfo } from '@boardgame/shared';
import type { GridPlayerView } from '@boardgame/grid-core';
import { useTheme } from '../../../theme/ThemeContext';
import { GridIcon } from './icons';
import { playerColor } from './helpers';

interface GridResultScreenProps {
  ended: GameEndedPayload;
  view: GridPlayerView | null;
  members: RoomMemberInfo[];
  selfId: string;
  isHost: boolean;
  onRestart: () => void;
  onLeave: () => void;
}

export function GridResultScreen({ ended, view, members, selfId, isHost, onRestart, onLeave }: GridResultScreenProps) {
  const theme = useTheme();
  const rankings = ended.rankings.slice().sort((a, b) => a.rank - b.rank || b.score - a.score);
  const nameOf = (pid: string) =>
    members.find((m) => m.userId === pid)?.nickname ?? view?.players.find((p) => p.id === pid)?.nickname ?? pid;
  const seatOfPid = (pid: string) => {
    const r = rankings.find((x) => x.playerId === pid);
    const d = (r?.details ?? {}) as Record<string, unknown>;
    if (typeof d.seat === 'number') return d.seat;
    return view?.players.find((p) => p.id === pid)?.seat ?? 0;
  };
  const trophy = theme.manifest.assets.decor?.trophy ?? '';
  const round = view?.round ?? ended.totalRounds ?? 0;
  return (
    <div className="screen screen-result grid-result screen-scroll">
      <div className="g-result-hero">
        <div className="g-result-trophy">
          {trophy ? <img src={theme.asset(trophy)} alt="" /> : <GridIcon name="trophy" size={56} />}
        </div>
        <h1>{theme.t('result.title')}</h1>
        <p>{theme.t('result.sub', { round })}</p>
      </div>

      <div className="g-rank-list">
        {rankings.map((r) => {
          const d = (r.details ?? {}) as Record<string, unknown>;
          const cities = Number(d.cities ?? 0);
          const money = Number(d.money ?? 0);
          const plants = Number(d.plantCount ?? 0);
          const seat = seatOfPid(r.playerId);
          const mine = r.playerId === selfId;
          return (
            <div className={`g-rank-row ${mine ? 'me' : ''}`} key={r.playerId}>
              <span className={`g-rank-no rank-${r.rank <= 3 ? r.rank : 'n'}`}>{r.rank}</span>
              <span className="g-rank-dot" style={{ background: playerColor(seat) }} />
              <span className="g-rank-main">
                <b>
                  {nameOf(r.playerId)}
                  {mine && <em className="g-tag">{theme.t('result.you')}</em>}
                </b>
                <small>{theme.t('result.rankDetail', { cities, money, plants })}</small>
              </span>
              <span className="g-rank-score">{theme.t('result.score', { n: r.score })}</span>
            </div>
          );
        })}
      </div>

      <div className="g-result-note">
        <GridIcon name="info" size={13} />
        {theme.t('result.note')}
      </div>

      <div className="g-result-actions">
        <button type="button" className="g-btn primary wide" disabled={!isHost} onClick={onRestart}>
          {theme.t('result.again')}
        </button>
        <button type="button" className="g-btn ghost wide" onClick={onLeave}>
          {theme.t('result.back')}
        </button>
      </div>
    </div>
  );
}
