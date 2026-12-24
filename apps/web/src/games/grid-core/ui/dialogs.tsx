import type { ReactNode } from 'react';
import type { CityId, FuelId, GridPlayerView, GridPlayerViewPlayer } from '@boardgame/grid-core';
import {
  CITY_BY_ID,
  FUEL_IDS,
  PAYMENT_TABLE,
  PLANT_BY_NUMBER,
  isStorageFeasible,
  maxPowerable,
} from '@boardgame/grid-core';
import type { LogContext } from '../../../theme/ThemeContext';
import type { ThemeApi } from '../../../theme/ThemeContext';
import { GridIcon } from './icons';
import { Coin, FuelIcon, PlantCard, PlantRow, StorageBars } from './parts';
import {
  buildReasons,
  curMarket,
  fuelColor,
  fuelNeedShort,
  fuelNeedText,
  fuelSoft,
  paymentFor,
  planFuelText,
  playerColor,
  playerName,
  playerSoft,
  plantName,
  regionColor,
  seatOf,
  slotLimitOf,
  variantOf,
} from './helpers';

// ---------------------------------------------------------------------------
// 基础组件
// ---------------------------------------------------------------------------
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
      <div className="g-sheet-mask" onClick={onClose} />
      <div className={`g-sheet ${tall ? 'tall' : ''}`} role="dialog" aria-label={title}>
        <div className="g-sheet-head">
          <b>{title}</b>
          <button type="button" className="g-sheet-x" aria-label="close" onClick={onClose}>
            <GridIcon name="close" size={18} />
          </button>
        </div>
        <div className="g-sheet-body">{children}</div>
      </div>
    </>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  hint,
  disabled = false,
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="g-stepper-row">
      {label ? <span className="g-step-label">{label}</span> : null}
      <button
        type="button"
        className="g-step-btn"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label="minus"
      >
        <GridIcon name="minus" size={15} />
      </button>
      <span className="g-step-val">{value}</span>
      <button
        type="button"
        className="g-step-btn"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label="plus"
      >
        <GridIcon name="plus" size={15} />
      </button>
      {hint ? <span className="g-step-hint">{hint}</span> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 提名电厂
// ---------------------------------------------------------------------------
export function NominateSheet({
  g,
  theme,
  me,
  plant,
  bid,
  onPick,
  onBid,
  onConfirm,
  onPass,
  onClose,
}: {
  g: GridPlayerView;
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  plant: number | null;
  bid: number;
  onPick: (num: number) => void;
  onBid: (v: number) => void;
  onConfirm: () => void;
  onPass: () => void;
  onClose: () => void;
}) {
  const cur = curMarket(g);
  const canPass = g.hints.canPassAuction;
  return (
    <Sheet title={theme.t('auction.nominateTitle')} onClose={onClose}>
      <div className="g-sheet-note">{theme.t('auction.nominateNote')}</div>
      <div className="g-pick-list">
        {cur.map((num) => {
          const d = PLANT_BY_NUMBER[num];
          const ok = g.hints.nominatablePlants.includes(num);
          return (
            <button
              type="button"
              key={num}
              className={`g-pick-row ${plant === num ? 'on' : ''} ${ok ? '' : 'off'}`}
              disabled={!ok}
              onClick={() => onPick(num)}
            >
              <span className="g-radio" />
              <span className="g-pick-num">{num}</span>
              <span className="g-pick-main">
                <b>{fuelNeedText(theme, num)}</b>
                <i>
                  {theme.t('plants.capacityUnit', { n: d.capacity })} · {theme.t('plants.storageCap', { n: d.storage })}
                </i>
              </span>
              <span className="g-pick-price">{theme.t('plants.basePrice', { n: num })}</span>
            </button>
          );
        })}
        {cur.length === 0 && <div className="g-empty">{theme.t('auction.noAffordable')}</div>}
      </div>
      <Stepper
        label={theme.t('auction.bidLabel')}
        value={plant != null ? bid : 0}
        min={plant ?? 0}
        max={me.money}
        disabled={plant == null}
        onChange={onBid}
        hint={
          plant != null
            ? `${theme.t('auction.basePrice', { n: plant })} · ${theme.t('auction.cash', { n: me.money })}`
            : theme.t('auction.cash', { n: me.money })
        }
      />
      <div className="g-sheet-actions">
        <button
          type="button"
          className="g-btn primary"
          disabled={plant == null || bid < plant || bid > me.money}
          onClick={onConfirm}
        >
          {theme.t('auction.nominate')}
        </button>
        <button type="button" className="g-btn ghost" disabled={!canPass} onClick={onPass}>
          {theme.t('auction.pass')}
        </button>
      </div>
      {!canPass && <div className="g-sheet-foot">{theme.t('auction.firstRoundNoPass')}</div>}
      {plant == null && cur.length > 0 && <div className="g-sheet-foot">{theme.t('toast.selectFirst')}</div>}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 出价
// ---------------------------------------------------------------------------
export function BidSheet({
  g,
  theme,
  me,
  value,
  onChange,
  onConfirm,
  onPass,
  onClose,
}: {
  g: GridPlayerView;
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  value: number | null;
  onChange: (v: number) => void;
  onConfirm: (v: number) => void;
  onPass: () => void;
  onClose: () => void;
}) {
  const a = g.auction;
  if (!a) return null;
  const min = a.highestBid + 1;
  const max = me.money;
  const v = Math.max(min, Math.min(max, value ?? min));
  const d = PLANT_BY_NUMBER[a.plantNumber];
  const leadSeat = seatOf(g, a.highestBidder);
  return (
    <Sheet title={theme.t('auction.bidTitle')} onClose={onClose}>
      <div className="g-bid-top">
        <PlantCard theme={theme} number={a.plantNumber} mini />
        <div className="g-bid-info">
          <div className="g-bid-line">{theme.t('auction.currentHigh', { bid: a.highestBid })}</div>
          <div className="g-bid-line">
            <span className="g-dot-sm" style={{ background: playerColor(leadSeat) }} />
            {theme.t('auction.leading', {
              player: a.highestBidder === me.id ? theme.t('you') : playerName(g, a.highestBidder),
            })}
          </div>
          <div className="g-bid-line muted">
            {fuelNeedText(theme, a.plantNumber)} · {theme.t('plants.capacityUnit', { n: d.capacity })}
          </div>
        </div>
      </div>
      <Stepper
        label={theme.t('auction.myBid')}
        value={v}
        min={min}
        max={max}
        onChange={onChange}
        hint={`${theme.t('auction.minBid', { n: min })} · ${theme.t('auction.cash', { n: me.money })}`}
      />
      <div className="g-sheet-actions">
        <button type="button" className="g-btn primary" disabled={v > me.money} onClick={() => onConfirm(v)}>
          {theme.t('auction.bidBtn', { n: v })}
        </button>
        <button type="button" className="g-btn ghost" onClick={onPass}>
          {theme.t('auction.bidPass')}
        </button>
      </div>
      <div className="g-sheet-foot">{theme.t('auction.bidNote')}</div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 弃置电厂
// ---------------------------------------------------------------------------
export function DiscardPlantSheet({
  g,
  theme,
  me,
  pick,
  onPick,
  onConfirm,
  onClose,
}: {
  g: GridPlayerView;
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  pick: number | null;
  onPick: (num: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const pd = g.pendingDiscardPlant;
  if (!pd) return null;
  const sorted = me.plants.slice().sort((a, b) => a - b);
  return (
    <Sheet title={theme.t('discard.plantTitle')} onClose={onClose}>
      <div className="g-sheet-note">
        {theme.t('discard.plantNote', { max: me.maxPlants, plant: plantName(theme, pd.newPlantNumber) })}
      </div>
      <div className="g-pick-list">
        {sorted.map((num) => {
          const isNew = num === pd.newPlantNumber;
          const d = PLANT_BY_NUMBER[num];
          return (
            <button
              type="button"
              key={num}
              className={`g-pick-row ${isNew ? 'off' : ''} ${pick === num ? 'on' : ''}`}
              disabled={isNew}
              onClick={() => onPick(num)}
            >
              <span className="g-radio" />
              <span className="g-pick-num">{num}</span>
              <span className="g-pick-main">
                <b>{fuelNeedText(theme, num)}</b>
                <i>
                  {theme.t('plants.capacityUnit', { n: d.capacity })} · {theme.t('plants.storageCap', { n: d.storage })}
                </i>
              </span>
              <span className="g-pick-price">{theme.t(isNew ? 'discard.newPlant' : 'discard.oldPlant')}</span>
            </button>
          );
        })}
      </div>
      <div className="g-sheet-actions">
        <button type="button" className="g-btn primary" disabled={pick == null} onClick={onConfirm}>
          {theme.t('discard.plantConfirm')}
        </button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 退回燃料
// ---------------------------------------------------------------------------
export function DiscardFuelSheet({
  g,
  theme,
  me,
  ret,
  onChange,
  onConfirm,
  onClose,
}: {
  g: GridPlayerView;
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  ret: Partial<Record<FuelId, number>>;
  onChange: (fuel: FuelId, delta: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const remain: Record<FuelId, number> = {
    fuel_1: me.fuel.fuel_1 - (ret.fuel_1 ?? 0),
    fuel_2: me.fuel.fuel_2 - (ret.fuel_2 ?? 0),
    fuel_3: me.fuel.fuel_3 - (ret.fuel_3 ?? 0),
    fuel_4: me.fuel.fuel_4 - (ret.fuel_4 ?? 0),
  };
  const feasible = isStorageFeasible(me.plants, remain);
  const totalRet = FUEL_IDS.reduce((s, f) => s + (ret[f] ?? 0), 0);
  return (
    <Sheet title={theme.t('discard.fuelTitle')} onClose={onClose}>
      <div className="g-sheet-note">{theme.t('discard.fuelNote')}</div>
      <StorageBars theme={theme} player={me} fuel={remain} />
      <div className="g-pick-list">
        {FUEL_IDS.map((f) => (
          <div className="g-stepper-row slim" key={f}>
            <span className="g-fchip" style={{ background: fuelSoft(f), borderColor: fuelColor(f) }}>
              <FuelIcon theme={theme} fuel={f} size={20} />
            </span>
            <span className="g-step-label">{theme.fuelLabel(f)}</span>
            <span className="g-step-hint">{theme.t('discard.fuelHold', { n: me.fuel[f] })}</span>
            <button
              type="button"
              className="g-step-btn"
              disabled={(ret[f] ?? 0) <= 0}
              onClick={() => onChange(f, -1)}
              aria-label="minus"
            >
              <GridIcon name="minus" size={15} />
            </button>
            <span className="g-step-val">{ret[f] ?? 0}</span>
            <button
              type="button"
              className="g-step-btn"
              disabled={(ret[f] ?? 0) >= me.fuel[f]}
              onClick={() => onChange(f, 1)}
              aria-label="plus"
            >
              <GridIcon name="plus" size={15} />
            </button>
          </div>
        ))}
      </div>
      <div className="g-sheet-actions">
        <button type="button" className="g-btn primary" disabled={!feasible || totalRet === 0} onClick={onConfirm}>
          {theme.t('discard.fuelConfirm', { n: totalRet })}
        </button>
      </div>
      <div className="g-sheet-foot">{feasible ? theme.t('discard.fuelOk') : theme.t('discard.fuelNotOk')}</div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 城市详情 / 建造
// ---------------------------------------------------------------------------
export function CitySheet({
  g,
  theme,
  me,
  selfId,
  cityId,
  canBuildTurn,
  onBuild,
  onClose,
}: {
  g: GridPlayerView;
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  selfId: string;
  cityId: CityId;
  canBuildTurn: boolean;
  onBuild: () => void;
  onClose: () => void;
}) {
  const def = CITY_BY_ID[cityId];
  const houses = g.cities[cityId]?.houses ?? [];
  const limit = slotLimitOf(g.step);
  const q = g.hints.buildable[cityId];
  const reasons = buildReasons(theme, g, me, cityId);
  const inPlay = g.regionsInPlay.includes(def.region);
  const a = theme.manifest.assets;
  const regionName = theme.regionName(def.region);
  const slotBoxes = Array.from({ length: limit }, (_, i) => houses[i] ?? null);
  const notInPlaySuffix = inPlay ? '' : `（${theme.t('build.reason.notInPlay')}）`;
  return (
    <Sheet title={theme.t('build.cityDetailTitle', { city: theme.cityName(cityId), region: regionName })} onClose={onClose}>
      <div className="g-city-head">
        <div className="g-city-slots">
          {slotBoxes.map((pid, i) => {
            if (!pid) {
              const emptyRel = a.decor?.emptySlot ?? '';
              return (
                <span className="g-slot-house empty" key={i}>
                  {emptyRel ? <img src={theme.asset(emptyRel)} alt="" /> : null}
                </span>
              );
            }
            const seat = seatOf(g, pid);
            const rel = a.houseTokens?.[seat] ?? '';
            return (
              <span
                className="g-slot-house"
                key={i}
                style={{ borderColor: playerColor(seat), background: playerSoft(seat) }}
              >
                {rel ? <img src={theme.asset(rel)} alt="" /> : null}
              </span>
            );
          })}
          <span className="g-slot-note">{theme.t('build.slotNote', { step: theme.t('step.' + g.step), n: limit })}</span>
        </div>
        <div className="g-city-region" style={{ color: regionColor(def.region) }}>
          {regionName}
          {notInPlaySuffix}
        </div>
      </div>

      {q ? (
        <div className="g-cost-table">
          <div>
            <span>{theme.t('build.slotRow', { n: q.slot + 1 })}</span>
            <b>{q.houseCost}</b>
          </div>
          <div>
            <span>
              {theme.t('build.linkCost')}
              {q.linkCost === 0 && me.cities.length === 0 ? `（${theme.t('build.startNetwork')}）` : ''}
            </span>
            <b>{q.linkCost}</b>
          </div>
          {q.path && q.path.length > 1 ? (
            <div className="g-cost-sub">
              {theme.t('build.pathLabel', {
                path: q.path.map((id) => theme.cityName(id)).join(theme.t('build.pathArrow')),
                cost: q.linkCost,
              })}
            </div>
          ) : null}
          <div className="g-cost-total">
            <span>{theme.t('build.total')}</span>
            <b>
              {q.total} {theme.manifest.vocabulary.terms.money}
            </b>
          </div>
          <div className="g-cost-cash">
            <span>{theme.t('build.cashAfter', { cash: me.money, after: me.money - q.total })}</span>
          </div>
        </div>
      ) : null}

      {canBuildTurn ? (
        q && q.affordable ? (
          <div className="g-sheet-actions">
            <button type="button" className="g-btn primary" onClick={onBuild}>
              {theme.t('build.confirm')}
            </button>
            <button type="button" className="g-btn ghost" onClick={onClose}>
              {theme.t('build.cancel')}
            </button>
          </div>
        ) : (
          <>
            <div className="g-sheet-foot warn">
              {theme.t('build.cannot', {
                reasons: (q ? [theme.t('build.reason.poor')] : reasons).join(theme.t('list.sep')),
              })}
            </div>
            <div className="g-sheet-actions">
              <button type="button" className="g-btn ghost" onClick={onClose}>
                {theme.t('build.close')}
              </button>
            </div>
          </>
        )
      ) : (
        <>
          <div className="g-sheet-foot">
            {inPlay
              ? q
                ? q.affordable
                  ? theme.t('build.readonlyOk', { total: q.total })
                  : theme.t('build.readonlyNo', { reasons: theme.t('build.reason.poor') })
                : theme.t('build.readonlyNo', { reasons: reasons.join(theme.t('list.sep')) })
              : theme.t('build.reason.notInPlay')}
          </div>
          <div className="g-sheet-actions">
            <button type="button" className="g-btn ghost" onClick={onClose}>
              {theme.t('build.close')}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 发电结算
// ---------------------------------------------------------------------------
export function PowerSheet({
  theme,
  me,
  selected,
  onToggle,
  onAuto,
  onConfirm,
  onSkip,
  onClose,
}: {
  theme: ThemeApi;
  me: GridPlayerViewPlayer;
  selected: number[];
  onToggle: (num: number) => void;
  onAuto: () => void;
  onConfirm: (plan: Array<{ plantNumber: number; fuel: Partial<Record<FuelId, number>> }>) => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const sorted = me.plants.slice().sort((a, b) => a - b);
  const best = maxPowerable(selected, me.fuel);
  const planMap: Record<number, Partial<Record<FuelId, number>>> = {};
  for (const it of best.plan) planMap[it.plantNumber] = it.fuel;
  const cities = me.cities.length;
  const powered = Math.min(best.powered, cities);
  const income = paymentFor(powered);
  const hold = FUEL_IDS.filter((x) => me.fuel[x] > 0)
    .map((x) => `${theme.fuelShort(x)}${me.fuel[x]}`)
    .join(' ');
  return (
    <Sheet title={theme.t('power.title')} onClose={onClose} tall>
      <div className="g-sheet-note">{theme.t('power.note')}</div>
      <div className="g-pick-list">
        {sorted.map((num) => {
          const d = PLANT_BY_NUMBER[num];
          const on = selected.includes(num);
          const f = planMap[num];
          const fuelTxt =
            d.kind === 'eco'
              ? theme.t('power.freeNote')
              : f
                ? planFuelText(theme, f)
                : `${theme.t('power.insufficient')} · ${theme.t('power.needFuel', { need: fuelNeedShort(theme, num) })}`;
          return (
            <button
              type="button"
              key={num}
              className={`g-pick-row power-row ${on ? 'on' : ''}`}
              onClick={() => onToggle(num)}
            >
              <span className={`g-check ${on ? 'on' : ''}`}>{on ? <GridIcon name="check" size={13} /> : null}</span>
              <span className="g-pick-num">{num}</span>
              <span className="g-pick-main">
                <b>{theme.t('power.row', { need: fuelNeedText(theme, num), capacity: d.capacity })}</b>
                <i>{fuelTxt}</i>
              </span>
              <span className="g-pick-price">{theme.t('power.hold', { list: hold || theme.t('power.none') })}</span>
            </button>
          );
        })}
        {sorted.length === 0 && <div className="g-empty">{theme.t('power.noPlants')}</div>}
      </div>
      <div className="g-power-preview">
        <div>
          <span>{theme.t('power.supply')}</span>
          <b>{theme.t('power.citiesUnit', { n: best.powered })}</b>
        </div>
        <div>
          <span>{theme.t('power.cities')}</span>
          <b>{cities}</b>
        </div>
        <div>
          <span>{theme.t('power.actual')}</span>
          <b className="hl">{theme.t('power.citiesUnit', { n: powered })}</b>
        </div>
        <div>
          <span>{theme.t('power.income')}</span>
          <b className="hl">
            <Coin theme={theme} /> {income}
          </b>
        </div>
      </div>
      <div className="g-sheet-actions wrap">
        <button type="button" className="g-btn ghost sm" onClick={onAuto}>
          {theme.t('power.auto')}
        </button>
        <button type="button" className="g-btn primary" onClick={() => onConfirm(best.plan)}>
          {theme.t('power.confirmBtn', { powered, income })}
        </button>
        <button type="button" className="g-btn ghost sm" onClick={onSkip}>
          {theme.t('power.skip')}
        </button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 对手详情
// ---------------------------------------------------------------------------
export function OpponentSheet({
  theme,
  player,
  onClose,
}: {
  theme: ThemeApi;
  player: GridPlayerViewPlayer;
  onClose: () => void;
}) {
  const fuelTxt =
    FUEL_IDS.filter((f) => player.fuel[f] > 0)
      .map((f) => `${theme.fuelShort(f)}${player.fuel[f]}`)
      .join(' ') || theme.t('company.none');
  const cityTxt = player.cities.length
    ? player.cities.map((id) => theme.cityName(id)).join(theme.t('list.sep'))
    : theme.t('company.none');
  const sorted = player.plants.slice().sort((a, b) => a - b);
  return (
    <Sheet title={player.nickname} onClose={onClose} tall>
      <div className="g-opp-detail-head">
        <span className="g-dot-sm" style={{ background: playerColor(player.seat) }} />
        <b>{player.nickname}</b>
        <span className="g-opp-detail-stat">
          <Coin theme={theme} /> {player.money}
        </span>
        <span className="g-opp-detail-stat">
          {theme.t('company.cities')} {player.cities.length}
        </span>
        <span className="g-opp-detail-stat">
          {theme.t('company.plants')} {player.plants.length}/{player.maxPlants}
        </span>
      </div>
      <div className="g-splant-list">
        {sorted.map((n) => (
          <PlantRow key={n} theme={theme} number={n} />
        ))}
      </div>
      {sorted.length === 0 && <div className="g-empty">{theme.t('company.none')}</div>}
      <div className="g-opp-detail-line">{theme.t('company.fuelRow', { fuel: fuelTxt })}</div>
      <div className="g-opp-detail-line">{theme.t('company.cityRow', { cities: cityTxt })}</div>
      <div className="g-opp-detail-line muted">
        {theme.t('company.storageNote', {
          coalOil: player.storage.coalOilCap,
          garbage: player.storage.garbageCap,
          uranium: player.storage.uraniumCap,
        })}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// 对局记录 / 规则速览 / 离开
// ---------------------------------------------------------------------------
export function LogSheet({
  theme,
  events,
  ctx,
  onClose,
}: {
  theme: ThemeApi;
  events: Array<{ id: string; seq: number; createdAt: number; event: { type: string; [k: string]: unknown } }>;
  ctx: LogContext;
  onClose: () => void;
}) {
  const rows = events.slice().reverse().slice(0, 60);
  return (
    <Sheet title={theme.t('log.title')} onClose={onClose} tall>
      {rows.length === 0 ? (
        <div className="g-empty">{theme.t('log.empty')}</div>
      ) : (
        <div className="g-log-list">
          {rows.map((ev) => {
            const parts = theme.formatEvent(ev, ctx);
            if (parts.length === 0) return null;
            return (
              <div className="g-log-row" key={ev.id}>
                {parts.map((p, i) =>
                  p.kind === 'text' ? (
                    <span key={i}>{p.text}</span>
                  ) : (
                    <img key={i} className="g-inl-res" src={theme.resIcon(p.res)} alt="" />
                  ),
                )}
              </div>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}

export function RulesSheet({ g, theme, onClose }: { g: GridPlayerView; theme: ThemeApi; onClose: () => void }) {
  const v = variantOf(g);
  const phases = theme
    .t('rules.phases')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.replace(/^\d+[.、]\s*/, ''));
  return (
    <Sheet title={theme.t('log.rulesTitle')} onClose={onClose} tall>
      <div className="g-rule-block">
        <h4>{theme.t('rules.phasesTitle')}</h4>
        <ol className="g-rule-list">
          {phases.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </div>
      <div className="g-rule-block">
        <h4>{theme.t('rules.stepsTitle')}</h4>
        <p>{theme.t('rules.steps', { step2: v.step2Cities })}</p>
      </div>
      <div className="g-rule-block">
        <h4>{theme.t('rules.payTitle')}</h4>
        <div className="g-pay-table">
          {PAYMENT_TABLE.map((val, i) => (
            <span key={i}>
              <i>{i}</i>
              <b>{val}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="g-rule-block">
        <h4>{theme.t('rules.endTitle')}</h4>
        <p>{theme.t('rules.end')}</p>
      </div>
      <div className="g-sheet-actions">
        <button type="button" className="g-btn primary" onClick={onClose}>
          {theme.t('rules.close')}
        </button>
      </div>
    </Sheet>
  );
}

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
      <div className="g-sheet-note">{theme.t('game.exit.body')}</div>
      <div className="g-sheet-actions col">
        <button type="button" className="g-btn primary" onClick={onStay}>
          {theme.t('game.exit.stay')}
        </button>
        <button type="button" className="g-btn ghost" onClick={onAuto}>
          {theme.t('game.exit.auto')}
        </button>
        <button type="button" className="g-btn ghost danger" onClick={onLeave}>
          {theme.t('game.exit.leave')}
        </button>
      </div>
    </Sheet>
  );
}
