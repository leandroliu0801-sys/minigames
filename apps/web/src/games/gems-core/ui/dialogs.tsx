import type { ReactNode } from 'react';
import {
  BONUS_RESOURCE_IDS,
  RESOURCE_IDS,
  avatarAssetPath,
  type GameViewPayload,
  type ResourceId,
  type RoomMemberInfo,
  type TierId,
} from '@boardgame/shared';
import type { GemsCardDef, GemsPlayerView } from '@boardgame/gems-core';
import { ALL_PATRONS } from '@boardgame/gems-core/data';
import { useTheme, type LogContext, type LogPart } from '../../../theme/ThemeContext';
import { GIcon } from './icons';
import {
  ALL_RES,
  totalRes,
  visibleReserved,
  type ViewPlayer,
} from './helpers';

function Overlay({
  children,
  variant,
  onClose,
}: {
  children: ReactNode;
  variant?: 'sheet' | 'center';
  onClose?: () => void;
}) {
  return (
    <div
      className={`g-overlay ${variant === 'sheet' ? 'sheet-overlay' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {children}
    </div>
  );
}

function ResIcon({ id, className }: { id: ResourceId; className?: string }) {
  const theme = useTheme();
  return <img className={`res-ico ${className ?? ''}`} src={theme.resIcon(id)} alt="" draggable={false} />;
}

// ---------------------------------------------------------------------------
// 卡牌详情（底部抽屉）
// ---------------------------------------------------------------------------
interface CardSheetProps {
  card: GemsCardDef;
  source: 'board' | 'reserved';
  fromDeck?: boolean;
  g: GemsPlayerView;
  me: ViewPlayer;
  canAct: boolean;
  onClose: () => void;
  onReserve: () => void;
  onBuy: () => void;
}

export function CardSheet({ card, source, fromDeck, g, me, canAct, onClose, onReserve, onBuy }: CardSheetProps) {
  const theme = useTheme();
  const isReserved = source === 'reserved';
  const afford = isReserved ? g.hints.reserved[card.id] : g.hints.board[card.id];
  const wild = me.resources.wild ?? 0;
  const costEntries = BONUS_RESOURCE_IDS.filter((id) => (card.cost[id] ?? 0) > 0);

  const payRows = costEntries.map((id) => {
    const cost = card.cost[id] ?? 0;
    const bonus = me.bonuses[id] ?? 0;
    const need = Math.max(0, cost - bonus);
    const have = me.resources[id] ?? 0;
    const pay = afford?.pay?.[id] ?? Math.min(have, need);
    const gap = need - pay;
    const formula =
      bonus > 0
        ? `${cost} − ${Math.min(bonus, cost)} → ${theme.t('game.sheet.need', {
            need: Math.max(0, cost - Math.min(bonus, cost)),
            pay: need,
          })}`
        : theme.t('game.sheet.need', { need: cost, pay: need });
    return { id, gap, formula, have };
  });

  let goldNote: ReactNode = null;
  if (afford) {
    if (afford.status === 'free') {
      goldNote = (
        <div className="pay-gold ok">
          <GIcon name="check" size={13} />
          {theme.t('game.sheet.enough')}
        </div>
      );
    } else if (afford.status === 'withGold') {
      goldNote = (
        <div className="pay-gold">
          <ResIcon id="wild" />
          {theme.resLabel('wild')} ×{afford.goldNeeded} · {theme.t('game.sheet.need', { need: afford.shortage, pay: afford.goldNeeded })}
        </div>
      );
    } else {
      goldNote = (
        <div className="pay-gold bad">
          {theme.t('game.sheet.insufficient', { n: Math.max(0, afford.shortage - wild) })}
        </div>
      );
    }
  }

  const canBuy = canAct && !!afford && afford.status !== 'no';
  const canReserve = canAct && g.hints.canReserve;
  const buyLabel = canBuy && afford
    ? `${theme.t('game.btnBuy')} (${afford.total})`
    : theme.t('game.cannotAfford', { n: Math.max(0, (afford?.shortage ?? 0) - wild) });
  const reserveLabel = g.hints.canReserve
    ? `${theme.t('game.btnReserve')}${g.bank.wild > 0 ? ` (+1 ${theme.resLabel('wild')})` : ''}`
    : theme.t('game.reservedFull');

  const origin = isReserved
    ? fromDeck
      ? theme.t('game.sheet.originDeck')
      : theme.t('game.sheet.originReserved')
    : theme.t('game.sheet.originBoard');

  return (
    <Overlay variant="sheet" onClose={onClose}>
      <div className="g-sheet card-sheet" role="dialog" aria-modal="true">
        <div className="sheet-handle" />
        <button type="button" className="sheet-close" aria-label="close" onClick={onClose}>
          <GIcon name="close" size={13} />
        </button>
        <div className={`cs-art res-soft-${card.bonus}`}>
          <span className="cs-tier">{theme.tierName(card.tier)}</span>
          <span className="cs-art-img">
            <img src={theme.cardArt(card)} alt="" draggable={false} />
          </span>
          <span className={`cs-res-emoji res-soft-${card.bonus}`}>
            <ResIcon id={card.bonus} />
          </span>
        </div>
        <div className="cs-title">
          <h3>{theme.cardName(card)}</h3>
          <span className={`cs-bonus res-soft-${card.bonus}`}>
            <ResIcon id={card.bonus} />
            {theme.t('game.sheet.bonusFrom', { resource: theme.resLabel(card.bonus) })}
          </span>
        </div>
        <div className="cs-origin">
          {origin}
          {isReserved ? ` · ${theme.t('game.sheet.reserved')}` : ''}
        </div>
        <div className="cs-cost">
          <span className="cs-label">{theme.t('game.sheet.cost')}</span>
          {costEntries.map((id) => (
            <span className="cost-item" key={id}>
              <ResIcon id={id} />
              {theme.resLabel(id)} ×{card.cost[id]}
            </span>
          ))}
        </div>
        <div className="cs-pay">
          <span className="cs-label">{theme.t('game.sheet.pay')}</span>
          {payRows.map((r) => (
            <div className={`pay-row ${r.gap > 0 ? 'short' : ''}`} key={r.id}>
              <span className="pay-res">
                <span className={`pay-ico res-soft-${r.id}`}>
                  <ResIcon id={r.id} />
                </span>
                {theme.resLabel(r.id)}
              </span>
              <span className="pay-formula">{r.formula}</span>
              <span className="pay-have">
                {r.gap > 0
                  ? theme.t('game.sheet.have', { have: r.have, need: r.gap })
                  : theme.t('game.sheet.enough')}
              </span>
            </div>
          ))}
          {goldNote}
        </div>
        <div className="cs-actions">
          {!isReserved && (
            <button type="button" className="g-btn-ghost" disabled={!canReserve} onClick={onReserve}>
              {reserveLabel}
            </button>
          )}
          <button type="button" className="g-btn-primary" disabled={!canBuy} onClick={onBuy}>
            {buyLabel}
          </button>
        </div>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 盲抽确认
// ---------------------------------------------------------------------------
export function BlindDialog({
  tier,
  g,
  me,
  onCancel,
  onConfirm,
}: {
  tier: TierId;
  g: GemsPlayerView;
  me: ViewPlayer;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const goldLine =
    g.bank.wild > 0
      ? `${theme.resLabel('wild')} +1`
      : `${theme.resLabel('wild')} ${theme.t('game.deckEmpty')}`;
  return (
    <Overlay onClose={onCancel}>
      <div className="g-dialog" role="dialog" aria-modal="true">
        <div className="dlg-title">
          <GIcon name="bulb" size={17} />
          <span>{theme.t('game.blind.title', { tier: theme.tierName(tier) })}</span>
        </div>
        <div className={`blind-art tier-${tier.slice(-1)}`}>
          <img src={theme.cardBack(tier)} alt="" draggable={false} />
          <span>?</span>
        </div>
        <ul className="blind-list">
          <li>{theme.t('game.blind.desc')}</li>
          <li>{goldLine}</li>
        </ul>
        <div className="dlg-note">
          {theme.t('game.assets.reserved')} {me.reservedCards.length}/3
        </div>
        <div className="dlg-actions">
          <button type="button" className="g-btn-ghost" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="g-btn-primary" onClick={onConfirm}>
            {theme.t('game.blind.ok')}
          </button>
        </div>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 归还多余资源
// ---------------------------------------------------------------------------
export function DiscardDialog({
  g,
  me,
  sel,
  onChange,
  onConfirm,
}: {
  g: GemsPlayerView;
  me: ViewPlayer;
  sel: Partial<Record<ResourceId, number>>;
  onChange: (id: ResourceId, delta: number) => void;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const excess = g.mustDiscard > 0 ? g.mustDiscard : Math.max(0, totalRes(me.resources) - 10);
  const chosen = ALL_RES.reduce((s, id) => s + (sel[id] ?? 0), 0);
  return (
    <Overlay>
      <div className="g-dialog discard-dialog" role="dialog" aria-modal="true">
        <div className="dlg-title">
          <GIcon name="alert" size={17} />
          <span>{theme.t('game.discard.title', { have: totalRes(me.resources), n: excess })}</span>
        </div>
        <div className="disc-list">
          {ALL_RES.map((id) => {
            const have = me.resources[id] ?? 0;
            const n = sel[id] ?? 0;
            return (
              <div className="disc-row" key={id}>
                <span className={`disc-ico res-soft-${id}`}>
                  <ResIcon id={id} />
                </span>
                <span className="disc-name">
                  {theme.resLabel(id)}
                  <small>×{have}</small>
                </span>
                <div className="stepper">
                  <button
                    type="button"
                    className="step-btn"
                    disabled={n <= 0}
                    onClick={() => onChange(id, -1)}
                    aria-label="minus"
                  >
                    <GIcon name="minus" size={13} />
                  </button>
                  <b>{n}</b>
                  <button
                    type="button"
                    className="step-btn"
                    disabled={n >= have || chosen >= excess}
                    onClick={() => onChange(id, 1)}
                    aria-label="plus"
                  >
                    <GIcon name="plus" size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className={`disc-progress ${chosen === excess ? 'ok' : ''}`}>
          {chosen === excess ? (
            <>
              <GIcon name="check" size={13} /> {chosen} / {excess}
            </>
          ) : (
            theme.t('game.discard.left', { n: Math.max(0, excess - chosen) })
          )}
        </div>
        <button type="button" className="g-btn-primary wide" disabled={chosen !== excess} onClick={onConfirm}>
          {theme.t('game.discard.confirm')}
        </button>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 选择一位 patron
// ---------------------------------------------------------------------------
export function PatronDialog({
  ids,
  g,
  chosen,
  onChoose,
  onConfirm,
}: {
  ids: string[];
  g: GemsPlayerView;
  chosen: string | null;
  onChoose: (id: string) => void;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const items = ids.map((id) => {
    const pt = g.patrons.find((p) => p.id === id) ?? ALL_PATRONS.find((p) => p.id === id);
    if (!pt) return null;
    const reqs = BONUS_RESOURCE_IDS.filter((r) => (pt.requirements[r] ?? 0) > 0);
    return (
      <button
        type="button"
        className={`choose-item ${chosen === id ? 'selected' : ''}`}
        key={id}
        onClick={() => onChoose(id)}
      >
        <span className="patron-face">
          <img src={theme.patronPortrait(id)} alt="" draggable={false} />
        </span>
        <span className="choose-main">
          <b>{theme.patronName(id)}</b>
          <span className="patron-reqs">
            {reqs.map((r) => (
              <span className="preq" key={r}>
                <ResIcon id={r} />
                {pt.requirements[r]}
              </span>
            ))}
          </span>
        </span>
        <span className="choose-pts">
          {theme.t('game.patron.points', { points: pt.points, scoreUnit: theme.scoreUnit })}
        </span>
      </button>
    );
  });
  return (
    <Overlay>
      <div className="g-dialog" role="dialog" aria-modal="true">
        <div className="dlg-title">
          <GIcon name="crown" size={17} />
          <span>{theme.t('game.patron.title', { count: ids.length })}</span>
        </div>
        <div className="dlg-sub">{theme.t('game.patron.sub')}</div>
        <div className="choose-list">{items}</div>
        <button type="button" className="g-btn-primary wide" disabled={!chosen} onClick={onConfirm}>
          {theme.t('game.patron.claim')}
        </button>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 对手 / patron 详情
// ---------------------------------------------------------------------------
export function OpponentDialog({
  player,
  member,
  onClose,
}: {
  player: ViewPlayer;
  member?: RoomMemberInfo;
  onClose: () => void;
}) {
  const theme = useTheme();
  const total = totalRes(player.resources);
  const bonuses = BONUS_RESOURCE_IDS.filter((id) => (player.bonuses[id] ?? 0) > 0);
  const avSrc = !member?.isBot ? avatarAssetPath(member?.avatar) : null;
  return (
    <Overlay onClose={onClose}>
      <div className="g-dialog" role="dialog" aria-modal="true">
        <div className="detail-head">
          <span className={`g-avatar lg ${member?.isBot ? 'bot' : ''} ${avSrc ? 'pic' : ''}`}>
            {member?.isBot ? (
              <GIcon name="robot" size={20} />
            ) : avSrc ? (
              <img src={avSrc} alt="" draggable={false} />
            ) : (
              player.nickname.slice(0, 1)
            )}
          </span>
          <div>
            <b>{player.nickname}</b>
            <small>
              <GIcon name="star" size={11} />
              {player.points} {theme.scoreUnit} · {theme.t('game.opp.cards', { n: player.cardCount })}
            </small>
          </div>
        </div>
        <div className="detail-section">
          <h4>
            {theme.t('game.assets.hand')}（{total}/10）
          </h4>
          <div className="detail-chips">
            {ALL_RES.map((id) => (
              <span className={`req-item ${(player.resources[id] ?? 0) > 0 ? 'done' : ''}`} key={id}>
                <ResIcon id={id} />
                {theme.resLabel(id)} ×{player.resources[id] ?? 0}
              </span>
            ))}
          </div>
        </div>
        <div className="detail-section">
          <h4>{theme.t('game.assets.bonus')}</h4>
          <div className="detail-chips">
            {bonuses.length > 0 ? (
              bonuses.map((id) => (
                <span className="req-item done" key={id}>
                  <ResIcon id={id} />
                  {theme.resLabel(id)} +{player.bonuses[id]}
                </span>
              ))
            ) : (
              <span className="req-item">{theme.t('game.assets.none')}</span>
            )}
          </div>
        </div>
        <div className="detail-section">
          <h4>{theme.t('game.strip.patron')}</h4>
          <div className="detail-chips">
            <span className="req-item">{theme.t('game.opp.reserved', { n: player.reservedCards.length })}</span>
            <span className="req-item">
              {theme.manifest.vocabulary.terms.patron} {player.patrons.length}
            </span>
          </div>
        </div>
        <div className="dlg-actions">
          <button type="button" className="g-btn-primary wide" onClick={onClose}>
            知道啦
          </button>
        </div>
      </div>
    </Overlay>
  );
}

export function PatronDetailDialog({
  patronId,
  g,
  me,
  onClose,
}: {
  patronId: string;
  g: GemsPlayerView;
  me: ViewPlayer;
  onClose: () => void;
}) {
  const theme = useTheme();
  const pt = g.patrons.find((p) => p.id === patronId) ?? ALL_PATRONS.find((p) => p.id === patronId);
  if (!pt) return null;
  const reqs = BONUS_RESOURCE_IDS.filter((r) => (pt.requirements[r] ?? 0) > 0);
  return (
    <Overlay onClose={onClose}>
      <div className="g-dialog" role="dialog" aria-modal="true">
        <div className="detail-head">
          <span className="patron-face lg">
            <img src={theme.patronPortrait(patronId)} alt="" draggable={false} />
          </span>
          <div>
            <b>{theme.patronName(patronId)}</b>
            <small>
              <GIcon name="star" size={11} />
              {theme.t('game.patron.points', { points: pt.points, scoreUnit: theme.scoreUnit })}
            </small>
          </div>
        </div>
        <div className="detail-section">
          <h4>{theme.t('game.assets.bonus')}</h4>
          <div className="detail-chips">
            {reqs.map((r) => {
              const need = pt.requirements[r] ?? 0;
              const have = me.bonuses[r] ?? 0;
              return (
                <span className={`req-item ${have >= need ? 'done' : 'miss'}`} key={r}>
                  <ResIcon id={r} />
                  {theme.resLabel(r)} {Math.min(have, need)}/{need}
                </span>
              );
            })}
          </div>
        </div>
        <div className="dlg-sub" style={{ textAlign: 'left', marginTop: 8 }}>
          {theme.t('game.patron.sub')}
        </div>
        <div className="dlg-actions">
          <button type="button" className="g-btn-primary wide" onClick={onClose}>
            知道啦
          </button>
        </div>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 对局记录
// ---------------------------------------------------------------------------
export function LogSheet({
  events,
  ctx,
  onClose,
}: {
  events: GameViewPayload['recentEvents'];
  ctx: LogContext;
  onClose: () => void;
}) {
  const theme = useTheme();
  const rows = events
    .slice()
    .reverse()
    .map((env) => ({ seq: env.seq, parts: theme.formatEvent(env, ctx) }))
    .filter((r) => r.parts.length > 0);
  const renderParts = (parts: LogPart[]) =>
    parts.map((p, i) =>
      p.kind === 'text' ? (
        <span key={i}>{p.text}</span>
      ) : (
        <img key={i} className="inl-res" src={theme.resIcon(p.res)} alt="" draggable={false} />
      ),
    );
  return (
    <Overlay variant="sheet" onClose={onClose}>
      <div className="g-sheet" role="dialog" aria-modal="true">
        <div className="sheet-handle" />
        <button type="button" className="sheet-close" aria-label="close" onClick={onClose}>
          <GIcon name="close" size={13} />
        </button>
        <h3 className="sheet-title">
          <GIcon name="log" size={17} />
          {theme.t('game.log.title')}
        </h3>
        <div className="log-list">
          {rows.length === 0 ? (
            <div className="log-empty">{theme.t('game.ruleHint')}</div>
          ) : (
            rows.map((r) => (
              <div className="log-row" key={r.seq}>
                <span className="log-idx">#{r.seq}</span>
                <span className="log-text">{renderParts(r.parts)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------
// 离开确认
// ---------------------------------------------------------------------------
export function ExitDialog({
  auto,
  onStay,
  onAuto,
  onLeave,
}: {
  auto: boolean;
  onStay: () => void;
  onAuto: () => void;
  onLeave: () => void;
}) {
  const theme = useTheme();
  return (
    <Overlay onClose={onStay}>
      <div className="g-dialog" role="dialog" aria-modal="true">
        <div className="dlg-title">{theme.t('game.exit.title')}</div>
        <div className="dlg-sub">{theme.t('game.exit.body')}</div>
        <div className="dlg-actions">
          <button type="button" className="g-btn-ghost" onClick={onStay}>
            继续玩
          </button>
          {!auto && (
            <button type="button" className="g-btn-ghost" onClick={onAuto}>
              托管
            </button>
          )}
          <button type="button" className="g-btn-primary" onClick={onLeave}>
            {theme.t('game.exit.leave')}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
