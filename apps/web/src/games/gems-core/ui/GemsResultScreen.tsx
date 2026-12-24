import { avatarAssetPath, type GameEndedPayload, type RoomMemberInfo } from '@boardgame/shared';
import { useTheme } from '../../../theme/ThemeContext';
import { GIcon } from './icons';

interface GemsResultScreenProps {
  ended: GameEndedPayload;
  view: import('@boardgame/gems-core').GemsPlayerView | null;
  members: RoomMemberInfo[];
  selfId: string;
  isHost: boolean;
  onRestart: () => void;
  onLeave: () => void;
}

export function GemsResultScreen({ ended, view, members, selfId, isHost, onRestart, onLeave }: GemsResultScreenProps) {
  const theme = useTheme();
  const unit = theme.scoreUnit;
  const rankings = ended.rankings.slice().sort((a, b) => a.rank - b.rank || a.score - b.score);
  const meRow = rankings.find((r) => r.playerId === selfId) ?? rankings[0];
  const mePlayer = view?.players.find((p) => p.id === selfId) ?? null;
  const meMember = members.find((m) => m.userId === selfId);
  const myName = meMember?.nickname ?? mePlayer?.nickname ?? theme.t('game.you');
  const humans = members.filter((m) => !m.isBot).length;
  const nameOf = (pid: string) =>
    members.find((m) => m.userId === pid)?.nickname ?? view?.players.find((p) => p.id === pid)?.nickname ?? pid;
  const isBot = (pid: string) => !!members.find((m) => m.userId === pid)?.isBot;
  const avatarOf = (pid: string) => {
    const m = members.find((x) => x.userId === pid);
    return m && !m.isBot ? avatarAssetPath(m.avatar) : null;
  };
  const minutes = Math.max(1, Math.round(ended.durationSeconds / 60));
  const tieChampion = rankings.filter((r) => r.rank === 1).length > 1;
  const sameScoreOther = rankings.some((r) => r.playerId !== selfId && meRow && r.score === meRow.score);

  const detailsOf = (pid: string) => {
    const r = rankings.find((x) => x.playerId === pid);
    const d = (r?.details ?? {}) as Record<string, number | string | undefined>;
    return {
      cards: Number(d.cards ?? 0),
      cardPoints: Number(d.cardPoints ?? 0),
      patronPoints: Number(d.patronPoints ?? 0),
    };
  };
  const myDetails = detailsOf(selfId);
  const myPatrons = mePlayer?.patrons.length ?? Math.round(myDetails.patronPoints / 3);
  const myBonuses = mePlayer?.bonuses ?? null;
  const bonusText = myBonuses
    ? Object.entries(myBonuses)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => `${theme.resLabel(id as Parameters<typeof theme.resLabel>[0])}×${n}`)
        .join(' ') || theme.t('game.assets.none')
    : theme.t('game.assets.none');

  return (
    <div className="screen screen-result screen-scroll gems-screen">
      <div className="result-hero">
        <div className="victory-art">
          <img src={theme.asset(theme.manifest.assets.decor?.victory ?? '')} alt="" />
        </div>
        <h1>{theme.t('game.result.title')}</h1>
        <p>{theme.t('game.result.sub')}</p>
      </div>

      <div className="rank-list">
        {rankings.map((r) => {
          const bot = isBot(r.playerId);
          const delta = ended.pointChanges[r.playerId] ?? 0;
          const name = nameOf(r.playerId);
          const av = avatarOf(r.playerId);
          return (
            <div className={`rank-row ${r.playerId === selfId ? 'me' : ''}`} key={r.playerId}>
              <span className={`rank-no ${r.rank === 1 ? 'gold' : ''}`}>
                {r.rank === 1 && <GIcon name="crown" size={15} />}
                {r.rank}
              </span>
              <span className={`g-avatar ${bot ? 'bot' : ''} ${av ? 'pic' : ''}`}>
                {bot ? <GIcon name="robot" size={16} /> : av ? <img src={av} alt="" draggable={false} /> : name.slice(0, 1)}
              </span>
              <span className="rank-name">
                {name}
                {r.playerId === selfId && <span className="g-tag"> {theme.t('game.you')}</span>}
              </span>
              <span className="rank-score">
                {r.score} <small>{unit}</small>
              </span>
              <span className={`rank-delta ${bot || delta <= 0 ? 'muted' : ''}`}>
                {bot ? '—' : delta > 0 ? `+${delta}` : humans >= 2 ? '+0' : '—'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="result-stats">
        <div className="rs-title">
          <GIcon name="chart" size={13} />
          本局小结
        </div>
        <div className="rs-line">
          <GIcon name="clock" size={12} />
          用时 {minutes} 分钟 · 共 {ended.totalRounds} 轮
        </div>
        <div className="rs-line">
          <GIcon name="star" size={13} />
          {myName}：{theme.manifest.vocabulary.terms.card} {myDetails.cardPoints} {unit} +{' '}
          {theme.manifest.vocabulary.terms.patron} {myDetails.patronPoints} {unit}
        </div>
        <div className="rs-line">
          <GIcon name="paw" size={13} />
          {theme.t('game.result.cards', { cards: myDetails.cards })} ·{' '}
          {theme.t('game.result.patrons', { patrons: myPatrons })}
        </div>
        <div className="rs-line">
          <GIcon name="sparkle" size={13} />
          {theme.t('game.assets.bonus')}：{bonusText}
        </div>
        {tieChampion && (
          <div className="rs-line">
            <GIcon name="heart" size={13} />
            本局出现并列冠军，共同获胜！
          </div>
        )}
        {sameScoreOther && (
          <div className="rs-line">
            <GIcon name="scale" size={13} />
            同分时，已购卡牌更少的一方胜出
          </div>
        )}
      </div>

      <div className="result-actions">
        {isHost ? (
          <button type="button" className="g-btn-primary wide" onClick={onRestart}>
            {theme.t('game.result.again')}
          </button>
        ) : (
          <button type="button" className="g-btn-ghost wide" disabled>
            {theme.t('game.result.again')}
          </button>
        )}
        <button type="button" className="g-btn-ghost wide" onClick={onLeave}>
          {theme.t('game.result.back')}
        </button>
      </div>
    </div>
  );
}
