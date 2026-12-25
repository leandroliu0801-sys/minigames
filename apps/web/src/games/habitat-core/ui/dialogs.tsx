import type { CSSProperties, ReactNode } from 'react';
import { HAND_LIMIT, type HabitatPlayerView, type HabitatPlayerViewData } from '@boardgame/habitat-core';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { HabitatIcon } from './icons';
import { HabitatBoard } from './HabitatBoard';
import { HabitatGlyph, HandCard, PawDots, ScoreChips, TerrChip } from './parts';
import {
  cardArt,
  cardDef,
  formatLog,
  habitatParts,
  playerColor,
  scoreOf,
  terrLabel,
  type CardDef,
} from './helpers';

/* ------------------------------------------------------------------- sheet */

export function Sheet({
  title,
  onClose,
  children,
  tall = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  tall?: boolean;
}) {
  return (
    <>
      <div className="sheet-mask" onClick={onClose} />
      <div className={`sheet ${tall ? 'tall' : ''}`} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <b>{title}</b>
          <button type="button" className="sheet-x" aria-label="close" onClick={onClose}>
            <HabitatIcon name="close" size={13} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

/* --------------------------------------------------------------- card sheet */

function chipText(theme: ThemeApi, terr: string, h: number, n = 1): string {
  const label = terrLabel(theme, terr);
  return n > 1 ? theme.t('sheet.chipN', { terr: label, h, n }) : theme.t('sheet.chip', { terr: label, h });
}

export function CardSheet({
  theme,
  def,
  inHandCubes,
  done,
  canTake,
  canCube,
  waitConfirm,
  onTake,
  onTryCube,
  onClose,
}: {
  theme: ThemeApi;
  def: CardDef;
  inHandCubes: number | null;
  done: boolean;
  canTake: boolean;
  canCube: boolean;
  waitConfirm: boolean;
  onTake: () => void;
  onTryCube: () => void;
  onClose: () => void;
}) {
  const art = cardArt(theme, def);
  const parts = habitatParts(def);
  const hasRedTop = def.habitat.some((h) => h.terr === 'red_top');
  const home = def.habitat[def.anchor];
  const homeTerr = home.terr === 'red_top' ? 'terr_red' : home.terr;
  const pawState = inHandCubes !== null ? inHandCubes : done ? 0 : def.cubes;
  const pawNote =
    inHandCubes !== null
      ? theme.t('sheet.pawLeft', { n: inHandCubes })
      : done
        ? theme.t('sheet.pawDone')
        : theme.t('sheet.pawNeed', { n: def.cubes });
  const homeLine =
    theme.t('sheet.home') +
    '：' +
    chipText(theme, home.terr, home.h) +
    (def.habitat.length > 1 ? `（${theme.t('sheet.homeHint')}）` : '');
  return (
    <Sheet title={theme.t('sheet.title')} onClose={onClose}>
      {art && (
        <div className="sheet-art">
          <img src={art} alt="" draggable={false} />
        </div>
      )}
      <div className="hab-box">
        <div className="hab-big">
          <HabitatGlyph theme={theme} def={def} big />
        </div>
        <div className="hab-info">
          <div className="hab-title">{theme.t('sheet.habitat', { n: def.habitat.length })}</div>
          <div className="hab-chips">
            {parts.map((x) => (
              <span className="hab-chip" key={`${x.terr}@${x.h}`}>
                <TerrChip theme={theme} terr={x.terr === 'red_top' ? 'terr_red' : x.terr} />
                <b>{chipText(theme, x.terr, x.h, x.n)}</b>
              </span>
            ))}
          </div>
          <div className="hab-home">
            <HabitatIcon name="paw" size={15} className="hab-paw" />
            <span>{homeLine}</span>
          </div>
          <div className="hab-note">
            {hasRedTop ? theme.t('sheet.buildingNote', { terr: terrLabel(theme, 'terr_red') }) : ''}
            {theme.t('sheet.note')}
          </div>
        </div>
      </div>
      <div className="sheet-rows">
        <div className="sr">
          <span>{theme.t('sheet.homeRow')}</span>
          <b className="sr-home">
            <TerrChip theme={theme} terr={homeTerr} />
            {theme.t('sheet.homeCell', { terr: terrLabel(theme, home.terr), h: home.h })}
          </b>
        </div>
        <div className="sr">
          <span>{theme.t('sheet.paws')}</span>
          <b className="sr-paws">
            <PawDots theme={theme} total={def.cubes} filled={pawState} />
            <em>{pawNote}</em>
          </b>
        </div>
        <div className="sr">
          <span>{theme.t('sheet.points')}</span>
          <b>
            {def.points.join(' / ')} {theme.scoreUnit}
          </b>
        </div>
      </div>
      {canTake && (
        <button type="button" className="primary wide" onClick={onTake}>
          {theme.t('game.takeCard')}
        </button>
      )}
      {canCube && (
        <button type="button" className="primary wide" onClick={onTryCube}>
          {theme.t('game.cubePlace')}
        </button>
      )}
      {waitConfirm && <div className="primary wide disabled">{theme.t('game.waitConfirm')}</div>}
    </Sheet>
  );
}

/* -------------------------------------------------------------- rules sheet */

export function RulesSheet({ theme, onClose }: { theme: ThemeApi; onClose: () => void }) {
  const paras = ['p1', 'p2', 'p3', 'p4', 'p5'].map((k) => theme.t(`game.rules.${k}`)).filter(Boolean);
  return (
    <Sheet title={theme.t('game.rules.title')} onClose={onClose} tall>
      <div className="rules-body">
        {paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- log sheet */

export function LogSheet({
  theme,
  g,
  events,
  onClose,
}: {
  theme: ThemeApi;
  g: HabitatPlayerViewData;
  events: Array<{ id: string; seq: number; event: { type: string; [k: string]: unknown } }>;
  onClose: () => void;
}) {
  const rows = events
    .slice()
    .reverse()
    .slice(0, 60)
    .map((ev) => ({ id: ev.id, text: formatLog(theme, g, ev) }))
    .filter((r) => r.text);
  return (
    <Sheet title={theme.t('game.log.title')} onClose={onClose} tall>
      {rows.length === 0 ? (
        <div className="hand-empty">{theme.t('game.log.empty')}</div>
      ) : (
        <div className="log-list">
          {rows.map((r) => (
            <div className="log-line" key={r.id}>
              {r.text}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/* --------------------------------------------------------------- rival view */

export function RivalView({
  theme,
  g,
  pv,
  isBot,
  onClose,
}: {
  theme: ThemeApi;
  g: HabitatPlayerViewData;
  pv: HabitatPlayerView;
  isBot: boolean;
  onClose: () => void;
}) {
  const sc = scoreOf(pv, g.boardSide);
  const noop = () => undefined;
  const sub = `${isBot ? `${theme.t('opp.bot')} · ` : ''}${theme.t('opp.meta', { round: g.round, n: pv.cubesPlaced })}`;
  return (
    <div className="rival-view">
      <div className="rv-head">
        <button type="button" className="rv-back" onClick={onClose} aria-label={theme.t('opp.back')}>
          <HabitatIcon name="back" size={16} />
        </button>
        <span className="opp-av lg" style={{ background: playerColor(pv.seat) } as CSSProperties}>
          <HabitatIcon name={isBot ? 'robot' : 'paw'} size={21} />
        </span>
        <div className="rv-who">
          <b>{theme.t('opp.title', { player: pv.nickname })}</b>
          <small>{sub}</small>
        </div>
        <span className="rv-total">
          <HabitatIcon name="star" size={14} />
          {sc.total}
        </span>
      </div>
      <div className="rv-body">
        <div className="rv-board">
          <HabitatBoard
            theme={theme}
            pv={pv}
            side={g.boardSide}
            showStaged={false}
            interactive={false}
            selectedTerr={null}
            onPlace={noop}
            onStagedClick={noop}
            onUndoAt={noop}
          />
        </div>
        <ScoreChips theme={theme} detail={sc as unknown as Record<string, number>} side={g.boardSide} />
        <div className="section-label">{`${theme.t('hand.title')}（${pv.hand.length}/${HAND_LIMIT}）`}</div>
        <div className="rv-cards">
          {pv.hand.length ? (
            pv.hand.map((hc) => {
              const def = cardDef(hc.cardId);
              if (!def) return null;
              return <HandCard key={hc.cardId} theme={theme} def={def} cubesLeft={hc.cubesLeft} />;
            })
          ) : (
            <span className="hand-empty">{theme.t('opp.handEmpty')}</span>
          )}
        </div>
        <div className="section-label">{`${theme.t('hand.done')}（${pv.completed.length}）`}</div>
        <div className="rv-cards">
          {pv.completed.length ? (
            pv.completed.map((cid) => {
              const def = cardDef(cid);
              if (!def) return null;
              return <HandCard key={cid} theme={theme} def={def} cubesLeft={0} done />;
            })
          ) : (
            <span className="hand-empty">{theme.t('opp.doneEmpty')}</span>
          )}
        </div>
      </div>
      <div className="rv-foot">
        <button type="button" className="primary wide" onClick={onClose}>
          {theme.t('opp.back')}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- exit sheet */

export function ExitSheet({
  theme,
  onStay,
  onAuto,
  onLeave,
  onClose,
}: {
  theme: ThemeApi;
  onStay: () => void;
  onAuto: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={theme.t('game.exit.title')} onClose={onClose}>
      <div className="sheet-note">{theme.t('game.exit.body')}</div>
      <div className="sheet-actions">
        <button type="button" className="primary wide" onClick={onStay}>
          {theme.t('game.exit.stay')}
        </button>
        <button type="button" className="ghost wide" onClick={onAuto}>
          {theme.t('game.exit.auto')}
        </button>
        <button type="button" className="ghost wide danger" onClick={onLeave}>
          {theme.t('game.exit.leave')}
        </button>
      </div>
    </Sheet>
  );
}
