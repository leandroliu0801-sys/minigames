import type { CSSProperties } from 'react';
import type { HabitatPlayerView } from '@boardgame/habitat-core';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { HabitatIcon } from './icons';
import {
  cardArt,
  glyphModel,
  habitatAssets,
  hexPoints,
  playerColor,
  terrShort,
  type CardDef,
} from './helpers';

/* --------------------------------------------------------------- tiny parts */

export function TerrChip({ theme, terr, className }: { theme: ThemeApi; terr: string; className?: string }) {
  const rel = habitatAssets(theme).terrainIcons?.[terr];
  if (!rel) return null;
  return <img className={`terr-chip ${className ?? ''}`} src={theme.asset(rel)} alt="" draggable={false} />;
}

export function PawDots({ theme, total, filled }: { theme: ThemeApi; total: number; filled: number }) {
  const rel = habitatAssets(theme).pawIcons?.pink;
  const src = rel ? theme.asset(rel) : '';
  return (
    <span className="paw-dots">
      {Array.from({ length: total }, (_, i) => (
        <img key={i} className={`paw-dot ${i < filled ? 'on' : 'off'}`} src={src} alt="" draggable={false} />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------- pattern glyph */

export function HabitatGlyph({ theme, def, big = false }: { theme: ThemeApi; def: CardDef; big?: boolean }) {
  const h = habitatAssets(theme);
  const model = glyphModel(def, big);
  const { R, W, bw, bh, tw, th, cells } = model;
  const hexes = h.terrainHexes ?? {};
  const pawRel = h.pawIcons?.pink;
  const pawSrc = pawRel ? theme.asset(pawRel) : '';
  const br = big ? 9.5 : 6.4;
  return (
    <svg
      className="hab-svg"
      width={bw.toFixed(1)}
      height={bh.toFixed(1)}
      viewBox={`0 0 ${bw.toFixed(1)} ${bh.toFixed(1)}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {cells.map((c, i) => {
        const color = c.terr.replace(/^terr_/, '');
        const hexRel = hexes[c.terr];
        const strokeW = big ? (c.home ? 3 : 2.4) : c.home ? 2.2 : 1.4;
        return (
          <g key={i}>
            {hexRel && (
              <image
                href={theme.asset(hexRel)}
                x={(c.x - tw / 2).toFixed(2)}
                y={(c.y - th / 2).toFixed(2)}
                width={tw.toFixed(2)}
                height={th.toFixed(2)}
                preserveAspectRatio="none"
              />
            )}
            {c.home && !big && (
              <polygon points={hexPoints(c.x, c.y, R * 0.98)} className="glyph-home-halo" strokeWidth={3.6} />
            )}
            <polygon
              points={hexPoints(c.x, c.y, R * 0.96)}
              className={`glyph-hex terr-${color} ${c.home ? 'home' : ''}`}
              strokeWidth={strokeW}
            />
            {c.h > 1 && (
              <>
                <circle
                  cx={(c.x + W * 0.3).toFixed(1)}
                  cy={(c.y - R * 0.58).toFixed(1)}
                  r={br}
                  className={`glyph-badge terr-${color}`}
                  strokeWidth={big ? 1.8 : 1.3}
                />
                <text
                  x={(c.x + W * 0.3).toFixed(1)}
                  y={(c.y - R * 0.58 + (big ? 0.5 : 0.4)).toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={big ? 12 : 8.6}
                  className="glyph-num"
                >
                  {c.h}
                </text>
              </>
            )}
            {c.home &&
              (big ? (
                <>
                  <circle cx={c.x.toFixed(1)} cy={(c.y + R * 0.38).toFixed(1)} r={10.5} className="glyph-paw-bg" strokeWidth={1.8} />
                  {pawSrc && (
                    <image
                      href={pawSrc}
                      x={(c.x - 8).toFixed(1)}
                      y={(c.y + R * 0.38 - 16 * 0.54).toFixed(1)}
                      width={16}
                      height={(16 * 1.036).toFixed(1)}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )}
                </>
              ) : (
                <>
                  <circle
                    cx={(c.x + W * 0.34).toFixed(1)}
                    cy={(c.y + R * 0.52).toFixed(1)}
                    r={5.4}
                    className="glyph-paw-bg small"
                    strokeWidth={1.2}
                  />
                  {pawSrc && (
                    <image
                      href={pawSrc}
                      x={(c.x + W * 0.34 - 4.5).toFixed(1)}
                      y={(c.y + R * 0.52 - 9 * 0.54).toFixed(1)}
                      width={9}
                      height={(9 * 1.036).toFixed(1)}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )}
                </>
              ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------------------------------------------------------- card tiles */

export function AnimalCard({
  theme,
  def,
  canTake,
  onOpen,
}: {
  theme: ThemeApi;
  def: CardDef;
  canTake: boolean;
  onOpen: () => void;
}) {
  const src = cardArt(theme, def);
  return (
    <button
      type="button"
      className={`animal-card hint-${def.colorHint} ${canTake ? 'can-take' : ''}`}
      onClick={onOpen}
      aria-label={theme.t('sheet.title')}
    >
      <span className="ac-art">{src && <img src={src} alt="" draggable={false} />}</span>
      <span className="ac-pts">
        {def.points[0]} {theme.scoreUnit}
      </span>
      {canTake && <span className="ac-take">{theme.t('market.canTake')}</span>}
      <span className="ac-hab">
        <HabitatGlyph theme={theme} def={def} />
      </span>
      <PawDots theme={theme} total={def.cubes} filled={def.cubes} />
    </button>
  );
}

export function HandCard({
  theme,
  def,
  cubesLeft,
  done = false,
  canCube = false,
  onOpen,
}: {
  theme: ThemeApi;
  def: CardDef;
  cubesLeft: number;
  done?: boolean;
  canCube?: boolean;
  onOpen?: () => void;
}) {
  const src = cardArt(theme, def);
  const cls = `hs-card ${done ? 'done' : ''} ${onOpen ? '' : 'static'} ${canCube ? 'can-cube' : ''} hint-${def.colorHint}`;
  const inner = (
    <>
      <span className="ac-art">{src && <img src={src} alt="" draggable={false} />}</span>
      {done ? (
        <span className="hs-donepts">
          {def.points[0]} {theme.scoreUnit}
        </span>
      ) : (
        <PawDots theme={theme} total={def.cubes} filled={cubesLeft} />
      )}
      {canCube && !done && (
        <span className="hs-cube" aria-hidden="true">
          <HabitatIcon name="paw" size={10} />
        </span>
      )}
    </>
  );
  if (!onOpen) return <span className={cls}>{inner}</span>;
  return (
    <button type="button" className={cls} onClick={onOpen} aria-label={theme.t('hand.title')}>
      {inner}
    </button>
  );
}

export function ZoneCard({
  theme,
  index,
  tokens,
  canTake,
  onTake,
}: {
  theme: ThemeApi;
  index: number;
  tokens: string[];
  canTake: boolean;
  onTake: () => void;
}) {
  const tint = ['z-green', 'z-pink', 'z-purple', 'z-yellow', 'z-blue'][index % 5];
  const list = tokens.map((t) => terrShort(theme, t)).join('·');
  const rels = habitatAssets(theme).terrainChips ?? {};
  return (
    <button
      type="button"
      className={`zone-card ${tint} ${canTake ? 'can' : ''}`}
      disabled={!canTake}
      onClick={onTake}
      aria-label={theme.t('game.zoneAria', { n: index + 1, list })}
    >
      <span className="zone-tri">
        {tokens.length
          ? tokens.map((t, i) =>
              rels[t] ? <img key={i} className="zone-chip" src={theme.asset(rels[t])} alt="" draggable={false} /> : null,
            )
          : Array.from({ length: 3 }, (_, i) => <i key={i} className="zone-empty" />)}
      </span>
    </button>
  );
}

export function OppCard({
  theme,
  pv,
  acting,
  isBot,
  isSelf,
  score,
  onOpen,
}: {
  theme: ThemeApi;
  pv: HabitatPlayerView;
  acting: boolean;
  isBot: boolean;
  isSelf?: boolean;
  score: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className={`opp-card ${acting ? 'acting' : ''} ${isSelf ? 'self' : ''}`}
      onClick={onOpen}
      aria-label={theme.t('opp.title', { player: pv.nickname })}
    >
      <span className="opp-av" style={{ background: playerColor(pv.seat) } as CSSProperties}>
        <HabitatIcon name={isBot ? 'robot' : 'paw'} size={13} />
      </span>
      <span className="opp-main">
        <span className="opp-name">{isSelf ? theme.t('game.you') || pv.nickname : pv.nickname}</span>
        <span className="opp-stats" title={theme.t('opp.stats')}>
          <b>
            <HabitatIcon name="paw" size={11} />
            {pv.cubesPlaced}
          </b>
          <em className="score">
            <HabitatIcon name="star" size={11} />
            {score}
          </em>
        </span>
      </span>
    </button>
  );
}

export function ScoreChips({ theme, detail, side }: { theme: ThemeApi; detail: Record<string, number>; side: 'river' | 'island' }) {
  const items: Array<[string, number]> = [
    [theme.t('score.tree'), detail.tree ?? 0],
    [theme.t('score.mountain'), detail.mountain ?? 0],
    [theme.t('score.field'), detail.field ?? 0],
    [theme.t('score.building'), detail.building ?? 0],
    [side === 'island' ? theme.t('game.sideIsland') : theme.t('score.water'), detail.water ?? 0],
    [theme.t('score.animal'), detail.animal ?? 0],
  ];
  return (
    <div className="rv-score">
      {items.map(([k, v]) => (
        <span className="rv-sc" key={k}>
          <i>{k}</i>
          <b>{v}</b>
        </span>
      ))}
    </div>
  );
}
