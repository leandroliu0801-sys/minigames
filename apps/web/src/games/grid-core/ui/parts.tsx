import type { ReactNode } from 'react';
import type { FuelId, GridPlayerViewPlayer } from '@boardgame/grid-core';
import { PLANT_BY_NUMBER } from '@boardgame/grid-core';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { GridIcon } from './icons';
import { fuelColor, fuelNeedShort, plantName } from './helpers';

export function FuelIcon({ theme, fuel, size = 22 }: { theme: ThemeApi; fuel: FuelId; size?: number }) {
  const rel = theme.manifest.assets.fuelIcons?.[fuel];
  if (rel) {
    return (
      <img
        className="g-fuel-ico"
        src={theme.asset(rel)}
        width={size}
        height={size}
        alt={theme.fuelLabel(fuel)}
        draggable={false}
      />
    );
  }
  return (
    <span
      className="g-fuel-dot"
      style={{ width: size, height: size, background: fuelColor(fuel) }}
      aria-label={theme.fuelLabel(fuel)}
    />
  );
}

export function Coin({ theme, size = 14 }: { theme: ThemeApi; size?: number }) {
  const rel = theme.manifest.assets.decor?.coin;
  if (rel) return <img className="g-coin" src={theme.asset(rel)} width={size} height={size} alt="" draggable={false} />;
  return <GridIcon name="coin" size={size} />;
}

export function PlantCard({
  theme,
  number,
  dim = false,
  selected = false,
  mini = false,
  onClick,
}: {
  theme: ThemeApi;
  number: number;
  dim?: boolean;
  selected?: boolean;
  mini?: boolean;
  onClick?: () => void;
}) {
  const d = PLANT_BY_NUMBER[number];
  if (!d) return null;
  const a = theme.manifest.assets;
  const art = a.plantArtByKind?.[d.kind] ?? '';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`g-plant-card ${dim ? 'dim' : ''} ${selected ? 'picked' : ''} ${mini ? 'mini' : ''}`}
      onClick={onClick}
      aria-label={plantName(theme, number)}
    >
      <span className="g-pc-num">{number}</span>
      <span className="g-pc-art">
        {art ? <img src={theme.asset(art)} alt="" draggable={false} /> : <span className={`g-pc-art-fb kind-${d.kind}`} />}
      </span>
      <span className="g-pc-meta">
        {d.kind === 'eco' ? (
          <span className="g-pc-eco">{theme.t('kind.eco')}</span>
        ) : (
          <span className="g-pc-fuel">
            {d.kind === 'hybrid' ? (
              <>
                <FuelIcon theme={theme} fuel="fuel_1" size={18} />
                <FuelIcon theme={theme} fuel="fuel_2" size={18} />
              </>
            ) : (
              <FuelIcon theme={theme} fuel={d.kind} size={18} />
            )}
            <i>×{d.fuelCost}</i>
          </span>
        )}
        <span className="g-pc-cap">
          <GridIcon name="bolt" size={11} />
          <b>{d.capacity}</b>
        </span>
      </span>
    </Tag>
  );
}

export function PlantRow({
  theme,
  number,
  right,
  sub,
  onClick,
  active = false,
}: {
  theme: ThemeApi;
  number: number;
  right?: ReactNode;
  sub?: ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  const d = PLANT_BY_NUMBER[number];
  if (!d) return null;
  const art = theme.manifest.assets.plantArtByKind?.[d.kind] ?? '';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`g-splant ${active ? 'on' : ''}`}
      onClick={onClick}
    >
      <span className="g-sp-num">{number}</span>
      <span className="g-sp-art">
        {art ? <img src={theme.asset(art)} alt="" draggable={false} /> : null}
      </span>
      <span className="g-sp-info">
        <b>{fuelNeedShort(theme, number)}</b>
        <span>
          {theme.t('plants.capacityUnit', { n: d.capacity })} · {theme.t('plants.storageCap', { n: d.storage })}
        </span>
        {sub}
      </span>
      {right ? <span className="g-sp-right">{right}</span> : null}
    </Tag>
  );
}

export function StorageBars({
  theme,
  player,
  fuel,
}: {
  theme: ThemeApi;
  player: Pick<GridPlayerViewPlayer, 'storage'>;
  fuel: Record<FuelId, number>;
}) {
  const caps = player.storage;
  const bars: Array<{ key: string; label: string; used: number; cap: number; color: string }> = [
    {
      key: 'coalOil',
      label: theme.t('fuel.capCoalOil'),
      used: fuel.fuel_1 + fuel.fuel_2,
      cap: caps.coalOilCap,
      color: fuelColor('fuel_1'),
    },
    { key: 'garbage', label: theme.t('fuel.capGarbage'), used: fuel.fuel_3, cap: caps.garbageCap, color: fuelColor('fuel_3') },
    { key: 'uranium', label: theme.t('fuel.capUranium'), used: fuel.fuel_4, cap: caps.uraniumCap, color: fuelColor('fuel_4') },
  ];
  return (
    <div className="g-sbars">
      {bars.map((b) => {
        const pct = b.cap > 0 ? Math.min(100, (b.used / b.cap) * 100) : 0;
        const over = b.used > b.cap;
        return (
          <div className={`g-sbar ${over ? 'over' : ''}`} key={b.key}>
            <span className="g-sbar-l">{b.label}</span>
            <span className="g-sbar-track">
              <span className="g-sbar-fill" style={{ width: `${pct}%`, background: b.color }} />
            </span>
            <span className="g-sbar-n">
              {b.used}/{b.cap}
            </span>
          </div>
        );
      })}
    </div>
  );
}
