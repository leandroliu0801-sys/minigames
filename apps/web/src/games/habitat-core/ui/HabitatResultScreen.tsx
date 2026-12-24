import type { GameEndedPayload, RoomMemberInfo } from '@boardgame/shared';
import type { HabitatPlayerViewData } from '@boardgame/habitat-core';
import { useTheme } from '../../../theme/ThemeContext';
import { HabitatIcon } from './icons';
import { themeImageVars } from './helpers';

interface HabitatResultScreenProps {
  ended: GameEndedPayload;
  view: HabitatPlayerViewData | null;
  members: RoomMemberInfo[];
  selfId: string;
  isHost: boolean;
  onRestart: () => void;
  onLeave: () => void;
}

export function HabitatResultScreen({ ended, view, members, selfId, isHost, onRestart, onLeave }: HabitatResultScreenProps) {
  const theme = useTheme();
  const rankings = ended.rankings.slice().sort((a, b) => a.rank - b.rank || b.score - a.score);
  const nameOf = (pid: string) =>
    members.find((m) => m.userId === pid)?.nickname ?? view?.players.find((p) => p.id === pid)?.nickname ?? pid;
  const count = view?.players.length ?? members.length;
  const round = view?.round ?? ended.totalRounds ?? 0;
  return (
    <div className="screen hab-result screen-scroll" data-skin={theme.skinId} style={themeImageVars(theme)}>
      <div className="result">
        <div className="res-title">{theme.t('result.title')}</div>
        <div className="res-sub">
          {theme.t('result.sub', { title: theme.manifest.vocabulary.gameTitle, n: count, round })}
        </div>
        {rankings.map((r) => {
          const d = (r.details ?? {}) as Record<string, unknown>;
          const num = (k: string) => Number(d[k] ?? 0);
          const mine = r.playerId === selfId;
          const detail = [
            `${theme.t('score.tree')}${num('tree')}`,
            `${theme.t('score.mountain')}${num('mountain')}`,
            `${theme.t('score.field')}${num('field')}`,
            `${theme.t('score.building')}${num('building')}`,
            `${theme.t('score.water')}${num('water')}`,
            `${theme.t('score.animal')}${num('animal')}`,
          ].join(' ');
          return (
            <div className={`res-row ${r.rank === 1 ? 'win' : ''}`} key={r.playerId}>
              <span className="res-rank">{r.rank === 1 ? <HabitatIcon name="crown" size={20} /> : `#${r.rank}`}</span>
              <span className="res-name">
                {nameOf(r.playerId)}
                {mine && <em className="res-you">{theme.t('result.you')}</em>}
              </span>
              <span className="res-score">{theme.t('result.score', { n: r.score, unit: theme.scoreUnit })}</span>
              <span className="res-detail">{detail}</span>
            </div>
          );
        })}
        <div className="res-actions">
          <button type="button" className="primary wide" disabled={!isHost} onClick={onRestart}>
            {theme.t('result.again')}
          </button>
          <button type="button" className="ghost wide" onClick={onLeave}>
            {theme.t('result.back')}
          </button>
        </div>
      </div>
    </div>
  );
}
