import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CityId, GridPlayerView } from '@boardgame/grid-core';
import { ALL_CITIES, ALL_LINKS, CITY_BY_ID } from '@boardgame/grid-core';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { GridIcon } from './icons';
import { playerColor, playerSoft, regionColor, regionSoft } from './helpers';

interface GridMapProps {
  g: GridPlayerView;
  theme: ThemeApi;
  selfId: string;
  selectedCity: CityId | null;
  onSelectCity: (id: CityId) => void;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.3;
const ZOOM_DEFAULT = 1.9;

export function GridMap({ g, theme, selfId, selectedCity, onSelectCity }: GridMapProps) {
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ active: false, x: 0, y: 0, left: 0, top: 0 });
  const a = theme.manifest.assets;
  const nodes = a.cityNodes ?? {};
  const shapes = a.regionShapes ?? {};
  const labels = a.linkLabels ?? {};
  const mapUrl = a.boardMap ? theme.asset(a.boardMap) : '';
  const regionsKey = g.regionsInPlay.join(',');

  const myBuildTurn = g.phase === 'BUILD' && g.activePlayerId === selfId;
  const activeName = g.players.find((p) => p.id === g.activePlayerId)?.nickname ?? '';
  const hint = myBuildTurn
    ? theme.t('build.hintBuild')
    : g.phase === 'BUILD'
      ? theme.t('build.hintWait', { player: activeName })
      : theme.t('build.hintView');

  const centerOnPlay = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const pts = ALL_CITIES.filter((c) => g.regionsInPlay.includes(c.region))
      .map((c) => nodes[c.id])
      .filter((n): n is { x: number; y: number } => !!n);
    if (!pts.length) return;
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2 / 1000;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2 / 760;
    el.scrollLeft = Math.max(0, cx * el.scrollWidth - el.clientWidth / 2);
    el.scrollTop = Math.max(0, cy * el.scrollHeight - el.clientHeight / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionsKey]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => centerOnPlay());
    return () => window.cancelAnimationFrame(id);
  }, [zoom, centerOnPlay]);

  const resetView = () => {
    setZoom(ZOOM_DEFAULT);
    window.requestAnimationFrame(() => centerOnPlay());
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('[data-city]')) return;
    const el = e.currentTarget;
    drag.current = { active: true, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const el = e.currentTarget;
    el.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
    el.scrollTop = drag.current.top - (e.clientY - drag.current.y);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    drag.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const inPlayRegion = (rid: string) => g.regionsInPlay.includes(rid as (typeof g.regionsInPlay)[number]);

  const playLinks = ALL_LINKS.filter((l) => {
    const ca = CITY_BY_ID[l.a];
    const cb = CITY_BY_ID[l.b];
    return inPlayRegion(ca.region) && inPlayRegion(cb.region);
  });

  return (
    <div className="g-map-wrap">
      <div className="g-map-tools">
        <button
          type="button"
          className="g-tool-btn"
          aria-label="zoom-out"
          onClick={() => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 10) / 10))}
        >
          <GridIcon name="zoomOut" size={16} />
        </button>
        <button
          type="button"
          className="g-tool-btn"
          aria-label="zoom-in"
          onClick={() => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 10) / 10))}
        >
          <GridIcon name="zoomIn" size={16} />
        </button>
        <button type="button" className="g-tool-btn wide" onClick={resetView}>
          <GridIcon name="target" size={14} />
          {theme.t('build.zoomReset')}
        </button>
        <span className="g-map-hint">{theme.t('build.zoomHint', { zoom: Math.round(zoom * 100), hint })}</span>
      </div>

      <div
        className="g-map-scroll"
        ref={scrollRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <svg
          className="g-map-svg"
          style={{ width: `${Math.round(zoom * 100)}%` }}
          viewBox="0 0 1000 760"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={theme.t('tab.map')}
        >
          {mapUrl ? (
            <image href={mapUrl} x={0} y={0} width={1000} height={760} preserveAspectRatio="none" />
          ) : (
            <>
              <rect x={0} y={0} width={1000} height={760} className="g-map-fallback-bg" />
              {g.regionsInPlay.map((rid) =>
                shapes[rid] ? <path key={rid} d={shapes[rid]} style={{ fill: regionColor(rid) }} fillOpacity={0.3} /> : null,
              )}
            </>
          )}

          {/* 未入选区域降饱和遮罩 */}
          {g.regionsInPlay.length > 0 &&
            Object.keys(shapes)
              .filter((rid) => !inPlayRegion(rid))
              .map((rid) => <path key={`veil-${rid}`} d={shapes[rid]} className="g-map-veil" pointerEvents="none" />)}

          {/* 连接线（仅在玩区域之间） */}
          <g className="g-map-links">
            {playLinks.map((l) => {
              const A = nodes[l.a];
              const B = nodes[l.b];
              if (!A || !B) return null;
              return (
                <line
                  key={`${l.a}|${l.b}`}
                  x1={A.x}
                  y1={A.y}
                  x2={B.x}
                  y2={B.y}
                  className={`g-map-link ${l.cost === 0 ? 'zero' : ''}`}
                  strokeDasharray={l.cost === 0 ? '2 7' : undefined}
                  pointerEvents="none"
                />
              );
            })}
          </g>

          {/* 城市节点与房屋 */}
          <g className="g-map-nodes">
            {ALL_CITIES.map((c) => {
              const n = nodes[c.id];
              if (!n) return null;
              const on = inPlayRegion(c.region);
              const houses = g.cities[c.id]?.houses ?? [];
              const firstSeat = houses.length ? (g.players.find((p) => p.id === houses[0])?.seat ?? 0) : -1;
              const sel = selectedCity === c.id;
              const q = g.hints.buildable[c.id];
              const canBuildHere = myBuildTurn && !!q && q.affordable && !houses.includes(selfId);
              const label = theme.cityName(c.id);
              const hw = 25.2;
              const gap = 16;
              const x0 = n.x - (hw + (houses.length - 1) * gap) / 2;
              return (
                <g key={c.id} className={`g-city-node ${on ? '' : 'off'} ${sel ? 'sel' : ''}`}>
                  {sel && <circle cx={n.x} cy={n.y} r={25} className="g-node-sel" pointerEvents="none" />}
                  {canBuildHere && <circle cx={n.x} cy={n.y} r={20} className="g-node-buildable" pointerEvents="none" />}
                  <circle cx={n.x} cy={n.y} r={15} className="g-node-ring" pointerEvents="none" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={10.5}
                    className="g-node-dot"
                    style={{
                      fill: houses.length ? playerSoft(firstSeat) : 'var(--g-surface)',
                      stroke: houses.length ? playerColor(firstSeat) : on ? 'var(--g-text)' : 'var(--g-text-muted)',
                    }}
                    pointerEvents="none"
                  />
                  {houses.map((pid, i) => {
                    const seat = g.players.find((p) => p.id === pid)?.seat ?? 0;
                    const rel = a.houseTokens?.[seat] ?? '';
                    return (
                      <image
                        key={`${pid}-${i}`}
                        href={theme.asset(rel)}
                        x={x0 + i * gap}
                        y={n.y - 11}
                        width={hw}
                        height={hw}
                        pointerEvents="none"
                      />
                    );
                  })}
                  <text
                    x={n.lx ?? n.x}
                    y={n.ly ?? n.y + 40}
                    textAnchor={n.anchor ?? 'middle'}
                    className="g-city-label"
                    pointerEvents="none"
                  >
                    {label}
                  </text>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={22}
                    fill="transparent"
                    data-city={c.id}
                    className="g-node-hit"
                    onClick={() => onSelectCity(c.id)}
                  />
                </g>
              );
            })}
          </g>

          {/* 管道费用数字牌（最上层，永不被遮挡） */}
          <g className="g-map-costs" pointerEvents="none">
            {playLinks.map((l) => {
              const A = nodes[l.a];
              const B = nodes[l.b];
              if (!A || !B) return null;
              const lab = labels[`${l.a}|${l.b}`] ?? { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, w: String(l.cost).length > 1 ? 23 : 18 };
              const w = lab.w ?? 18;
              return (
                <g key={`cost-${l.a}|${l.b}`} className={`g-cost-pill ${l.cost === 0 ? 'zero' : ''}`}>
                  <rect
                    x={lab.x - w / 2}
                    y={lab.y - 8}
                    width={w}
                    height={16}
                    rx={5.5}
                    strokeDasharray={l.cost === 0 ? '3 2.5' : undefined}
                  />
                  <text x={lab.x} y={lab.y + 4.2} textAnchor="middle">
                    {l.cost}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="g-legend regions">
        {g.regionsInPlay.map((rid) => (
          <span key={rid}>
            <i className="g-lg-wash" style={{ background: regionColor(rid), borderColor: 'var(--g-text)' }} />
            {theme.regionName(rid)}
          </span>
        ))}
      </div>
      <div className="g-legend">
        <span>
          <i className="g-lg-dot" style={{ background: 'var(--g-player-1)', borderColor: 'var(--g-text)' }} />
          {theme.t('build.legendMine')}
        </span>
        <span>
          <i className="g-lg-dot" style={{ background: 'var(--g-surface)', borderColor: 'var(--g-text)' }} />
          {theme.t('build.legendEmpty')}
        </span>
        <span>
          <i className="g-lg-tri" style={{ background: regionSoft('region_1'), borderColor: 'var(--g-text)' }} />
          {theme.t('build.legendOpp')}
        </span>
        <span>
          <i className="g-lg-ring" />
          {theme.t('build.legendBuildable')}
        </span>
        <span>
          <i className="g-lg-line" />
          {theme.t('build.legendLink')}
        </span>
        <span>
          <i className="g-lg-num">12</i>
          {theme.t('build.legendCost')}
        </span>
      </div>
    </div>
  );
}
