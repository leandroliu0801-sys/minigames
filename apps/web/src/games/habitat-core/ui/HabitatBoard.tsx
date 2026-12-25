import { useMemo, type ReactNode } from 'react';
import { habitatCoreInternals, type BoardSide, type HabitatPlayerView } from '@boardgame/habitat-core';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { boardGeometry, habitatAssets, hexPoints } from './helpers';

interface HabitatBoardProps {
  theme: ThemeApi;
  pv: HabitatPlayerView;
  /** board side (river = A 23 cells, island = B 25 cells) */
  side?: BoardSide;
  /** show staged (unconfirmed) tokens of this player (only the local player on the main board) */
  showStaged: boolean;
  /** allow click interactions (local player's placement phase) */
  interactive: boolean;
  /** currently selected pending token colour, if any */
  selectedTerr: string | null;
  onPlace: (cell: string) => void;
  onStagedClick: (cell: string) => void;
  onUndoAt: (cell: string) => void;
}

export function HabitatBoard({
  theme,
  pv,
  side = 'river',
  showStaged,
  interactive,
  selectedTerr,
  onPlace,
  onStagedClick,
  onUndoAt,
}: HabitatBoardProps) {
  const assets = habitatAssets(theme);
  const geo = useMemo(() => boardGeometry(assets, side), [assets, side]);
  const hexes = assets.terrainHexes ?? {};
  const pawRel = assets.pawIcons?.pink;
  const pawSrc = pawRel ? theme.asset(pawRel) : '';
  const { R, W, tileW, tileH, x0, y0, w, h, nodes } = geo;
  const { canStackOn } = habitatCoreInternals;

  const body: ReactNode[] = [];
  for (const cid of Object.keys(pv.board)) {
    const c = nodes[cid];
    if (!c) continue;
    const cell = pv.board[cid] ?? { top: null, height: 0, cube: false };
    const staged = showStaged ? pv.staged.filter((s) => s.cell === cid).map((s) => s.terr) : [];
    const committed = cell.top && cell.height > 0 ? Array.from({ length: cell.height }, () => cell.top as string) : [];
    const stack = committed.concat(staged);
    const hasStaged = staged.length > 0;
    const pts = hexPoints(c.x, c.y, R);

    let base: ReactNode = null;
    if (stack.length === 0) {
      base = <polygon points={pts} className="hex-empty" strokeWidth={1.8} strokeDasharray="6 4.6" strokeLinecap="round" />;
    } else {
      const top = stack[stack.length - 1];
      const under: ReactNode[] = [];
      for (let li = 0; li < stack.length - 1; li += 1) {
        const oy = (stack.length - 1 - li) * 4.5;
        under.push(<polygon key={li} points={hexPoints(c.x, c.y + oy, R)} className="hex-under" strokeWidth={1.6} />);
      }
      const tileRel = hexes[top];
      base = (
        <>
          {under}
          {tileRel && (
            <image
              href={theme.asset(tileRel)}
              x={(c.x - tileW / 2).toFixed(2)}
              y={(c.y - tileH / 2).toFixed(2)}
              width={tileW.toFixed(2)}
              height={tileH.toFixed(2)}
              preserveAspectRatio="none"
              pointerEvents="none"
            />
          )}
          {hasStaged && (
            <polygon points={pts} className="hex-staged" strokeWidth={2.6} strokeDasharray="6 4" strokeLinejoin="round" pointerEvents="none" />
          )}
        </>
      );
    }

    const over: ReactNode[] = [];
    if (interactive) {
      if (hasStaged) {
        const canStack = !!selectedTerr && !cell.cube && canStackOn(stack, selectedTerr);
        if (canStack) {
          over.push(
            <polygon
              key="hit"
              points={pts}
              className="hl"
              strokeWidth={2.6}
              strokeLinejoin="round"
              onClick={() => onStagedClick(cid)}
            />,
          );
        } else {
          over.push(<polygon key="hit" points={pts} className="staged-hit" onClick={() => onStagedClick(cid)} />);
        }
      } else if (selectedTerr && !cell.cube) {
        const legal = canStackOn(stack, selectedTerr);
        if (legal) {
          over.push(
            <polygon
              key="hit"
              points={pts}
              className="hl"
              strokeWidth={2.6}
              strokeLinejoin="round"
              onClick={() => onPlace(cid)}
            />,
          );
        } else {
          over.push(<polygon key="hit" points={pts} className="hex-hit" onClick={() => onPlace(cid)} />);
        }
      }
    }

    if (hasStaged) {
      const ux = c.x - W * 0.3;
      const uy = c.y - R * 0.6;
      over.push(
        <g key="undo">
          <circle cx={ux.toFixed(1)} cy={uy.toFixed(1)} r={14} className="undo-badge" onClick={() => onUndoAt(cid)} />
          <circle cx={ux.toFixed(1)} cy={uy.toFixed(1)} r={9.2} className="undo-dot" strokeWidth={1.6} pointerEvents="none" />
          <path
            d={`M ${(ux + 3.2).toFixed(1)} ${(uy - 2.2).toFixed(1)} L ${(ux - 2.6).toFixed(1)} ${(uy - 2.2).toFixed(1)} M ${(ux - 0.4).toFixed(1)} ${(uy - 4.4).toFixed(1)} L ${(ux - 2.8).toFixed(1)} ${(uy - 2.2).toFixed(1)} L ${(ux - 0.4).toFixed(1)} ${(uy).toFixed(1)}`}
            className="undo-arrow"
            strokeWidth={1.9}
            pointerEvents="none"
          />
        </g>,
      );
    }

    if (stack.length > 1) {
      const bx = c.x + W * 0.3;
      const by = c.y - R * 0.6;
      over.push(
        <g key="h">
          <circle
            cx={bx.toFixed(1)}
            cy={by.toFixed(1)}
            r={9.2}
            className={`hbadge ${hasStaged ? 'staged' : ''}`}
            strokeWidth={1.4}
            pointerEvents="none"
          />
          <text
            x={bx.toFixed(1)}
            y={(by + 0.4).toFixed(1)}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={11}
            fontWeight={800}
            className={`hbadge-txt ${hasStaged ? 'staged' : ''}`}
            pointerEvents="none"
          >
            {stack.length}
          </text>
        </g>,
      );
    }

    if (cell.cube) {
      over.push(
        <g key="cube">
          <circle cx={c.x} cy={c.y} r={13.5} className="cube-bg" fillOpacity={0.85} strokeWidth={1.2} pointerEvents="none" />
          {pawSrc && (
            <image
              href={pawSrc}
              x={(c.x - 11).toFixed(1)}
              y={(c.y - 11.5).toFixed(1)}
              width={22}
              height={23}
              pointerEvents="none"
            />
          )}
        </g>,
      );
    }

    body.push(
      <g key={cid}>
        {base}
        {over}
      </g>,
    );
  }

  return (
    <svg
      className="board-svg"
      viewBox={`${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={theme.manifest.vocabulary.gameTitle}
    >
      {body}
    </svg>
  );
}
