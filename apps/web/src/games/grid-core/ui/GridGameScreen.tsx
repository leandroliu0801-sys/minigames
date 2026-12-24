import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameEndedPayload } from '@boardgame/shared';
import type { CityId, FuelId, GridPlayerView } from '@boardgame/grid-core';
import { PLANT_BY_NUMBER, maxPowerable } from '@boardgame/grid-core';
import type { GameScreenProps } from '../../registry';
import { useTheme, type LogContext } from '../../../theme/ThemeContext';
import { GridIcon } from './icons';
import { Coin, FuelIcon, PlantCard, PlantRow, StorageBars } from './parts';
import { GridMap } from './GridMap';
import { GridResultScreen } from './GridResultScreen';
import {
  BidSheet,
  CitySheet,
  DiscardFuelSheet,
  DiscardPlantSheet,
  ExitSheet,
  LogSheet,
  NominateSheet,
  OpponentSheet,
  PowerSheet,
  RulesSheet,
} from './dialogs';
import {
  FUEL_ORDER,
  autoSheetFor,
  curMarket,
  decisionKey,
  defaultTabFor,
  errorKey,
  fmtTime,
  fuelColor,
  fuelSoft,
  fuelTrack,
  futMarket,
  isSingleRow,
  phaseHint,
  phaseLabel,
  playerColor,
  playerName,
  seatOf,
  totalCapacity,
  type DecisionSheet,
  type TabId,
} from './helpers';
import './grid.css';

type Overlay =
  | { kind: DecisionSheet }
  | { kind: 'city'; cityId: CityId }
  | { kind: 'opponent'; playerId: string }
  | { kind: 'rules' }
  | { kind: 'exit' }
  | { kind: 'log' }
  | null;

const TABS: Array<{ id: TabId; icon: string; labelKey: string }> = [
  { id: 'plants', icon: 'card', labelKey: 'tab.plants' },
  { id: 'fuel', icon: 'gavel', labelKey: 'tab.fuel' },
  { id: 'map', icon: 'map', labelKey: 'tab.map' },
  { id: 'company', icon: 'hammer', labelKey: 'tab.company' },
];

export function GridGameScreen({
  room,
  view,
  ended,
  submitAction,
  toggleAuto,
  restart,
  leaveRoom,
  openChat,
  actionError,
}: GameScreenProps) {
  const theme = useTheme();
  const g = view ? (view.playerView as GridPlayerView) : null;
  const selfId = room.youId;
  const selfMember = room.members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const me = g?.players.find((p) => p.id === selfId) ?? null;

  const [tab, setTab] = useState<TabId>('plants');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [nomPlant, setNomPlant] = useState<number | null>(null);
  const [bidValue, setBidValue] = useState<number | null>(null);
  const [discardPick, setDiscardPick] = useState<number | null>(null);
  const [fuelRet, setFuelRet] = useState<Partial<Record<FuelId, number>>>({});
  const [fuelBuy, setFuelBuy] = useState<{ fuel: FuelId; count: number } | null>(null);
  const [powerPick, setPowerPick] = useState<number[]>([]);
  const [selectedCity, setSelectedCity] = useState<CityId | null>(null);
  const [banner, setBanner] = useState<{ id: number; text: string; tone: string } | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<number | null>(null);
  const bannerSeq = useRef<number | null>(null);

  const stateVersion = view?.stateVersion ?? -1;
  const deadline = view?.turnDeadlineAt ?? null;
  const events = view?.recentEvents ?? [];
  const lastEv = events.length ? events[events.length - 1] : null;

  const showToast = (msg: string) => {
    setToast({ id: Date.now() + Math.random(), msg });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  // 决策点变化：自动切页签 + 弹出对应抽屉，并清空上一决策点的临时选择
  const dKey = g ? decisionKey(g) : '';
  useEffect(() => {
    if (!g) return;
    setTab(defaultTabFor(g.phase));
    const auto = autoSheetFor(g, selfId);
    setOverlay(auto ? { kind: auto } : null);
    setNomPlant(null);
    setBidValue(null);
    setDiscardPick(null);
    setFuelRet({});
    setFuelBuy(null);
    setPowerPick(g.hints.autoPowerPlan.map((p) => p.plantNumber));
    setSelectedCity(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dKey]);

  // 服务端状态推进：清掉依赖旧状态的临时输入（保留已打开的抽屉，让其内容随新视图刷新）
  useEffect(() => {
    setFuelRet({});
    setDiscardPick(null);
    setFuelBuy(null);
  }, [stateVersion]);

  // 服务端拒绝动作 → 本地提示
  const errNonce = actionError?.nonce ?? 0;
  const errCode = actionError?.code ?? '';
  useEffect(() => {
    if (!errNonce) return;
    showToast(theme.t(errorKey(errCode)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errNonce]);

  // 倒计时
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  // 关键事件横幅
  const lastSeq = lastEv?.seq ?? null;
  useEffect(() => {
    if (!lastEv || lastSeq === null) return;
    if (bannerSeq.current === null) {
      bannerSeq.current = lastSeq;
      return;
    }
    if (bannerSeq.current === lastSeq) return;
    bannerSeq.current = lastSeq;
    const e = lastEv.event as { type: string; [k: string]: unknown };
    let text = '';
    let tone = 'info';
    if (e.type === 'STEP_CHANGED' && e.step === 2) {
      text = theme.t('step2Banner');
      tone = 'gold';
    } else if ((e.type === 'STEP_CHANGED' && e.step === 3) || e.type === 'STEP3_CARD_DRAWN') {
      text = theme.t('step3Banner');
      tone = 'gold';
    } else if (e.type === 'PLANT_REMOVED' && e.reason === 'no_purchase') {
      text = theme.t('banner.noPurchase');
      tone = 'warn';
    } else if (e.type === 'GAME_OVER') {
      text = theme.t('final.triggered');
      tone = 'gold';
    } else if (e.type === 'PLANT_WON' && e.actorId === selfId) {
      text = theme.t('auction.youWon');
      tone = 'gold';
    }
    if (text) setBanner({ id: lastSeq, text, tone });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSeq]);

  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 3500);
    return () => window.clearTimeout(id);
  }, [banner]);

  // ---------- 终局 ----------
  const resultPayload: GameEndedPayload | null =
    ended ??
    (g && g.phase === 'GAME_OVER' && g.rankings
      ? {
          matchId: '',
          gameId: 'grid_core',
          rankings: g.rankings,
          pointChanges: {},
          durationSeconds: 0,
          totalRounds: g.round,
        }
      : null);

  if (resultPayload) {
    return (
      <GridResultScreen
        ended={resultPayload}
        view={g}
        members={room.members}
        selfId={selfId}
        isHost={isHost}
        onRestart={restart}
        onLeave={leaveRoom}
      />
    );
  }

  if (!g || !me) {
    return (
      <div className="screen screen-game grid-screen">
        <div className="game-loading">
          <div className="game-loading-dot" />
        </div>
      </div>
    );
  }

  const myTurn = g.activePlayerId === selfId && g.phase !== 'GAME_OVER';
  const myAuto = !!selfMember?.auto;
  const actName = playerName(g, g.activePlayerId);
  const actMember = g.activePlayerId ? room.members.find((m) => m.userId === g.activePlayerId) : undefined;
  const actIsBot = !!actMember?.isBot;
  const remain = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;

  const turnText = !g.activePlayerId
    ? theme.t('top.settling')
    : myTurn
      ? theme.t('top.yourTurn')
      : theme.t('top.waiting', { player: actName }) + (actIsBot || actMember?.auto ? theme.t('top.autoSuffix') : '');

  const autoSheet = autoSheetFor(g, selfId);
  const attnTab: TabId | null = autoSheet
    ? autoSheet === 'discardFuel'
      ? 'fuel'
      : autoSheet === 'power'
        ? 'company'
        : 'plants'
    : null;

  const logCtx: LogContext = {
    playerName: (pid) =>
      g.players.find((p) => p.id === pid)?.nickname ??
      room.members.find((m) => m.userId === pid)?.nickname ??
      '',
    cardById: () => undefined,
  };

  // ---------- 交互 ----------
  const closeCity = () => {
    setOverlay(null);
    setSelectedCity(null);
  };

  const changeFuelRet = (fuel: FuelId, delta: number) => {
    setFuelRet((prev) => {
      const cur = prev[fuel] ?? 0;
      const next = Math.max(0, Math.min(me.fuel[fuel], cur + delta));
      const out = { ...prev };
      if (next > 0) out[fuel] = next;
      else delete out[fuel];
      return out;
    });
  };

  const submitDiscardFuel = () => {
    const payload: Partial<Record<FuelId, number>> = {};
    for (const f of FUEL_ORDER) {
      const n = fuelRet[f] ?? 0;
      if (n > 0) payload[f] = n;
    }
    submitAction({ type: 'DISCARD_FUEL', fuel: payload });
    setOverlay(null);
  };

  const myBest = maxPowerable(me.plants, me.fuel);

  // ---------- 页签：电厂 ----------
  const renderPlantsTab = () => {
    const cur = curMarket(g);
    const fut = futMarket(g);
    const single = isSingleRow(g);
    const a = g.auction;
    const canNominate = myTurn && g.phase === 'AUCTION' && !a;
    const step3Art = theme.manifest.assets.step3Card ?? '';
    const opps = g.players.filter((p) => p.id !== selfId);
    return (
      <>
        {a && (
          <div className="auc-bar">
            <span className="auc-pulse" />
            <b>{theme.t('plants.bidBar', { plant: a.plantNumber })}</b>
            <span>{theme.t('plants.bidHigh', { bid: a.highestBid, player: playerName(g, a.highestBidder) })}</span>
            <span className="auc-ring">
              {a.ring.map((pid) => (
                <i
                  key={pid}
                  style={{ background: playerColor(seatOf(g, pid)) }}
                  className={pid === a.highestBidder ? 'lead' : ''}
                />
              ))}
            </span>
          </div>
        )}

        <div className="sec-head">
          <span>
            {theme.t('plants.currentMarket')}
            {single ? ` ${theme.t('plants.singleRow')}` : ''}
          </span>
          <span className="sec-sub">
            {single
              ? `${theme.t('plants.singleRowSub', { n: cur.length })} · ${theme.t('plants.deckLeft', { n: g.deckCount })}`
              : theme.t('plants.baseNote')}
          </span>
        </div>
        {canNominate && (
          <div className="g-note">
            {g.hints.nominatablePlants.length > 0
              ? theme.t('plants.clickToNominate')
              : theme.t('auction.noAffordable')}
          </div>
        )}
        {g.phase === 'AUCTION' && g.phase2.bought.includes(selfId) && (
          <div className="g-note ok">{theme.t('plants.wonNote')}</div>
        )}
        <div className={`card-row${cur.length > 4 ? ' cols-3' : ''}`}>
          {cur.map((num) => (
            <PlantCard
              key={num}
              theme={theme}
              number={num}
              selected={canNominate && nomPlant === num}
              onClick={
                canNominate && g.hints.nominatablePlants.includes(num)
                  ? () => {
                      setNomPlant(num);
                      setBidValue(num);
                      setOverlay({ kind: 'nominate' });
                    }
                  : undefined
              }
            />
          ))}
        </div>

        {!single && (
          <>
            <div className="sec-head">
              <span>{theme.t('plants.futureMarket')}</span>
              <span className="sec-sub">{theme.t('plants.futureNote')}</span>
            </div>
            <div className="card-row">
              {fut.map((num) => (
                <PlantCard key={num} theme={theme} number={num} dim />
              ))}
              {g.step3CardInMarket && (
                <div className="g-plant-card g-step3-card" aria-label={theme.t('plants.step3Card')}>
                  {step3Art ? (
                    <img className="g-step3-img" src={theme.asset(step3Art)} alt="" draggable={false} />
                  ) : (
                    <>
                      <span className="g-pc-num">III</span>
                      <span className="g-pc-meta">
                        <span className="g-pc-eco">{theme.t('plants.step3Card')}</span>
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        <div className="sec-head">
          <span>
            {theme.t('plants.myPlants')}{' '}
            <b>{theme.t('plants.count', { n: me.plants.length, max: me.maxPlants })}</b>
          </span>
          <span className="sec-sub">
            <Coin theme={theme} size={13} /> {me.money}
          </span>
        </div>
        {me.plants.length ? (
          <div className="splant-list">
            {me.plants
              .slice()
              .sort((x, y) => x - y)
              .map((n) => (
                <PlantRow
                  key={n}
                  theme={theme}
                  number={n}
                  right={
                    <span className="sp-own">
                      <GridIcon name="check" size={14} />
                    </span>
                  }
                />
              ))}
          </div>
        ) : (
          <div className="g-empty">{theme.t('plants.noPlants')}</div>
        )}

        <div className="sec-head">
          <span>{theme.t('plants.opponents')}</span>
          <span className="sec-sub">{theme.t('plants.publicInfo')}</span>
        </div>
        <div className="opp-list">
          {opps.map((p) => (
            <button
              type="button"
              className="opp-row"
              key={p.id}
              onClick={() => setOverlay({ kind: 'opponent', playerId: p.id })}
            >
              <span className="turn-dot" style={{ background: playerColor(p.seat) }} />
              <b>{p.nickname}</b>
              <span>{theme.t('plants.oppSummary', { plants: p.plants.length, capacity: totalCapacity(p.plants) })}</span>
              <span className="opp-money">
                <Coin theme={theme} size={12} />
                {p.money}
              </span>
            </button>
          ))}
        </div>
      </>
    );
  };

  // ---------- 页签：燃料 ----------
  const renderFuelTab = () => {
    const myBuyTurn = myTurn && g.phase === 'BUY_FUEL';
    const opps = g.players.filter((p) => p.id !== selfId);
    return (
      <>
        <div className="sec-head">
          <span>{theme.t('fuel.marketTitle')}</span>
          <span className="sec-sub">{theme.t('fuel.marketNote')}</span>
        </div>
        {FUEL_ORDER.map((fuel) => {
          const stock = g.fuelMarket[fuel];
          const price = g.fuelPrices[fuel];
          const track = fuelTrack(fuel, stock);
          const open = fuelBuy?.fuel === fuel && myBuyTurn;
          const opts = g.hints.fuelBuyCost[fuel] ?? [];
          const maxN = opts.length;
          const count = Math.max(1, Math.min(Math.max(1, maxN), fuelBuy?.count ?? 1));
          const cost = opts[count - 1]?.cost ?? 0;
          return (
            <div className="frow" key={fuel}>
              <div className="frow-head">
                <span className="f-icon" style={{ background: fuelSoft(fuel), borderColor: fuelColor(fuel) }}>
                  <FuelIcon theme={theme} fuel={fuel} size={22} />
                </span>
                <span className="f-name">{theme.fuelLabel(fuel)}</span>
                <span className="f-stock">{theme.t('fuel.stock', { n: stock })}</span>
                {price != null ? (
                  <span className="f-price">{theme.t('fuel.unitPrice', { n: price })}</span>
                ) : (
                  <span className="f-price out">{theme.t('fuel.outOfStock')}</span>
                )}
                {myBuyTurn && stock > 0 && (
                  <button
                    type="button"
                    className="g-mini-btn"
                    onClick={() => setFuelBuy(open ? null : { fuel, count: 1 })}
                  >
                    {theme.t('fuel.buy')}
                  </button>
                )}
              </div>
              <div className="ftrack">
                {track.slots.map((slot, i) => (
                  <div className={`fslot ${slot.count > 0 ? 'has' : ''} ${slot.cheap ? 'cheap' : ''}`} key={i}>
                    <span className="fpr">{slot.price}</span>
                    <span className="fdot-wrap">
                      {Array.from({ length: track.per }).map((_, j) => (
                        <i key={j} className={slot.count > j ? 'on' : ''} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
              {open && (
                <div className="fbuy">
                  <button
                    type="button"
                    className="g-step-btn"
                    aria-label="minus"
                    disabled={count <= 1}
                    onClick={() => setFuelBuy({ fuel, count: Math.max(1, count - 1) })}
                  >
                    <GridIcon name="minus" size={14} />
                  </button>
                  <span className="fbuy-n">{theme.t('fuel.count', { n: count })}</span>
                  <button
                    type="button"
                    className="g-step-btn"
                    aria-label="plus"
                    disabled={count >= Math.max(1, maxN)}
                    onClick={() => setFuelBuy({ fuel, count: Math.min(Math.max(1, maxN), count + 1) })}
                  >
                    <GridIcon name="plus" size={14} />
                  </button>
                  <span className="fbuy-cost">
                    {theme.t('fuel.cost', { n: cost })}
                    {maxN === 0 ? `（${theme.t('fuel.maxHint')}）` : ''}
                  </span>
                  <button
                    type="button"
                    className="g-mini-btn solid"
                    disabled={maxN === 0}
                    onClick={() => {
                      submitAction({ type: 'BUY_FUEL', fuel, count });
                      setFuelBuy(null);
                    }}
                  >
                    {theme.t('fuel.confirm')}
                  </button>
                  <button type="button" className="g-mini-btn" onClick={() => setFuelBuy(null)}>
                    {theme.t('fuel.cancel')}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        <div className="panel">
          <div className="panel-head">
            <span>{theme.t('fuel.myPool')}</span>
            <span className="panel-sub">
              {FUEL_ORDER.map((f) => `${theme.fuelShort(f)} ${me.fuel[f]}`).join(' · ')}
            </span>
          </div>
          <StorageBars theme={theme} player={me} fuel={me.fuel} />
          <div className="cap-note">
            {theme.t('fuel.capNote', {
              coalOil: me.storage.coalOilCap,
              garbage: me.storage.garbageCap,
              uranium: me.storage.uraniumCap,
            })}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <span>{theme.t('fuel.opponents')}</span>
          </div>
          {opps.map((p) => {
            const txt =
              FUEL_ORDER.filter((f) => p.fuel[f] > 0)
                .map((f) => `${theme.fuelShort(f)}${p.fuel[f]}`)
                .join(' ') || theme.t('fuel.noFuel');
            return (
              <div className="opp-row static" key={p.id}>
                <span className="turn-dot" style={{ background: playerColor(p.seat) }} />
                <b>{p.nickname}</b>
                <span>{txt}</span>
                <span className="opp-money">
                  <Coin theme={theme} size={12} />
                  {p.money}
                </span>
              </div>
            );
          })}
        </div>
      </>
    );
  };

  // ---------- 页签：公司 ----------
  const renderCompanyTab = () => {
    const opps = g.players.filter((p) => p.id !== selfId);
    return (
      <>
        <div className="panel company-card">
          <div className="cc-head">
            <span className="turn-dot big" style={{ background: playerColor(me.seat) }} />
            <b>
              {theme.t('company.title')} · {me.nickname}
            </b>
            <span className="cc-round">{theme.t(`step.${g.step}`)}</span>
          </div>
          <div className="cc-stats">
            <div>
              <span>{theme.t('company.cash')}</span>
              <b>
                <Coin theme={theme} size={13} /> {me.money}
              </b>
            </div>
            <div>
              <span>{theme.t('company.cities')}</span>
              <b>{me.cities.length}</b>
            </div>
            <div>
              <span>{theme.t('company.plants')}</span>
              <b>{theme.t('plants.count', { n: me.plants.length, max: me.maxPlants })}</b>
            </div>
            <div>
              <span>{theme.t('company.powerable')}</span>
              <b className="hl">
                {theme.t('company.powerableUnit', { n: Math.min(myBest.powered, me.cities.length) })}
              </b>
            </div>
          </div>
        </div>

        <div className="sec-head">
          <span>{theme.t('company.myPlants')}</span>
          <span className="sec-sub">
            {theme.t('company.storageNote', {
              coalOil: me.storage.coalOilCap,
              garbage: me.storage.garbageCap,
              uranium: me.storage.uraniumCap,
            })}
          </span>
        </div>
        {me.plants.length ? (
          <div className="splant-list">
            {me.plants
              .slice()
              .sort((x, y) => x - y)
              .map((n) => {
                const ftxt =
                  FUEL_ORDER.filter((f) => me.fuel[f] > 0)
                    .map((f) => `${theme.fuelShort(f)}${me.fuel[f]}`)
                    .join(' ') || theme.t('company.none');
                return (
                  <PlantRow key={n} theme={theme} number={n} right={<span className="sp-fuel">{ftxt}</span>} />
                );
              })}
          </div>
        ) : (
          <div className="g-empty">{theme.t('plants.noPlants')}</div>
        )}

        <div className="sec-head">
          <span>{theme.t('company.myCities', { n: me.cities.length })}</span>
        </div>
        {me.cities.length ? (
          <div className="city-chips">
            {me.cities.map((cid) => (
              <button
                type="button"
                className="city-chip"
                key={cid}
                style={{ borderColor: playerColor(me.seat) }}
                onClick={() => {
                  setSelectedCity(cid);
                  setOverlay({ kind: 'city', cityId: cid });
                }}
              >
                {theme.cityName(cid)}
              </button>
            ))}
          </div>
        ) : (
          <div className="g-empty">{theme.t('company.noCities')}</div>
        )}

        <div className="sec-head">
          <span>{theme.t('company.opponents')}</span>
        </div>
        {opps.map((p) => (
          <div className="panel opp-card" key={p.id}>
            <div className="panel-head">
              <span className="opp-card-name">
                <span className="turn-dot" style={{ background: playerColor(p.seat) }} />
                <b>{p.nickname}</b>
              </span>
              <span className="panel-sub">
                <Coin theme={theme} size={12} />
                {p.money} · {theme.t('company.cities')} {p.cities.length} · {theme.t('company.plants')}{' '}
                {p.plants.length}
              </span>
            </div>
            <div className="opp-detail">
              {p.plants.length
                ? p.plants
                    .slice()
                    .sort((x, y) => x - y)
                    .map((n) => {
                      const d = PLANT_BY_NUMBER[n];
                      return theme.t('company.plantRow', {
                        plant: theme.t('plant.namePattern', { number: n }),
                        kind: d ? theme.t(`kind.${d.kind}`) : '',
                        capacity: d?.capacity ?? 0,
                      });
                    })
                    .join(theme.t('list.sep'))
                : theme.t('company.none')}
            </div>
            <div className="opp-detail">
              {theme.t('company.fuelRow', {
                fuel:
                  FUEL_ORDER.filter((f) => p.fuel[f] > 0)
                    .map((f) => `${theme.fuelShort(f)}${p.fuel[f]}`)
                    .join(' ') || theme.t('company.none'),
              })}{' '}
              ·{' '}
              {theme.t('company.cityRow', {
                cities: p.cities.length
                  ? p.cities.map((cid) => theme.cityName(cid)).join(theme.t('list.sep'))
                  : theme.t('company.none'),
              })}
            </div>
            <button
              type="button"
              className="g-mini-btn opp-more"
              onClick={() => setOverlay({ kind: 'opponent', playerId: p.id })}
            >
              {theme.t('company.expand')}
            </button>
          </div>
        ))}
      </>
    );
  };

  // ---------- 底部行动条 ----------
  const renderActionbar = () => {
    if (g.phase === 'GAME_OVER') return null;
    if (!myTurn) {
      const waitingText =
        actIsBot || actMember?.auto
          ? theme.t('top.waitingBot', { player: actName })
          : theme.t('top.waitingAction', { player: actName, phase: phaseLabel(theme, g.phase) });
      return (
        <div className="actionbar waiting">
          <span className="wait-dot" />
          <span>{waitingText}</span>
        </div>
      );
    }
    let btn: ReactNode = null;
    switch (g.phase) {
      case 'AUCTION': {
        const a = g.auction;
        if (!a) {
          btn = (
            <button
              type="button"
              className="primary"
              onClick={() => {
                setNomPlant(null);
                setBidValue(null);
                setOverlay({ kind: 'nominate' });
              }}
            >
              {theme.t('auction.nominate')}
            </button>
          );
        } else if (a.currentBidder === selfId) {
          btn = (
            <button type="button" className="primary" onClick={() => setOverlay({ kind: 'bid' })}>
              {theme.t('auction.bid')} / {theme.t('auction.bidPass')}
            </button>
          );
        } else {
          return (
            <div className="actionbar waiting">
              <span className="wait-dot" />
              <span>{theme.t('auction.waitingOthers', { player: playerName(g, a.currentBidder) })}</span>
            </div>
          );
        }
        break;
      }
      case 'AUCTION_DISCARD':
        btn = (
          <button type="button" className="primary" onClick={() => setOverlay({ kind: 'discardPlant' })}>
            {theme.t('discard.plantBtn')}
          </button>
        );
        break;
      case 'DISCARD_FUEL':
        btn = (
          <button type="button" className="primary" onClick={() => setOverlay({ kind: 'discardFuel' })}>
            {theme.t('discard.fuelBtn')}
          </button>
        );
        break;
      case 'BUY_FUEL':
        btn = (
          <button type="button" className="primary ghost" onClick={() => submitAction({ type: 'END_BUY' })}>
            {theme.t('fuel.end')}
          </button>
        );
        break;
      case 'BUILD':
        btn = (
          <button type="button" className="primary ghost" onClick={() => submitAction({ type: 'END_BUILD' })}>
            {theme.t('build.end')}
          </button>
        );
        break;
      case 'BUREAUCRACY':
        btn = (
          <button type="button" className="primary" onClick={() => setOverlay({ kind: 'power' })}>
            {theme.t('power.title')}
          </button>
        );
        break;
      default:
        break;
    }
    if (!btn) return null;
    return <div className="actionbar">{btn}</div>;
  };

  // ---------- 抽屉 ----------
  const renderOverlay = (): ReactNode => {
    if (!overlay) return null;
    switch (overlay.kind) {
      case 'nominate': {
        const min = nomPlant ?? 0;
        const bid = nomPlant == null ? 0 : Math.max(min, Math.min(me.money, bidValue ?? min));
        return (
          <NominateSheet
            g={g}
            theme={theme}
            me={me}
            plant={nomPlant}
            bid={bid}
            onPick={(num) => {
              setNomPlant(num);
              setBidValue(num);
            }}
            onBid={(v) => setBidValue(v)}
            onConfirm={() => {
              if (nomPlant == null) return;
              submitAction({ type: 'NOMINATE', plantNumber: nomPlant, bid });
              setOverlay(null);
            }}
            onPass={() => {
              submitAction({ type: 'AUCTION_PASS' });
              setOverlay(null);
            }}
            onClose={() => setOverlay(null)}
          />
        );
      }
      case 'bid':
        return (
          <BidSheet
            g={g}
            theme={theme}
            me={me}
            value={bidValue}
            onChange={(v) => setBidValue(v)}
            onConfirm={(v) => {
              submitAction({ type: 'BID', amount: v });
              setOverlay(null);
            }}
            onPass={() => {
              submitAction({ type: 'BID_PASS' });
              setOverlay(null);
            }}
            onClose={() => setOverlay(null)}
          />
        );
      case 'discardPlant':
        return (
          <DiscardPlantSheet
            g={g}
            theme={theme}
            me={me}
            pick={discardPick}
            onPick={(num) => setDiscardPick(num)}
            onConfirm={() => {
              if (discardPick == null) return;
              submitAction({ type: 'DISCARD_PLANT', plantNumber: discardPick });
              setOverlay(null);
            }}
            onClose={() => setOverlay(null)}
          />
        );
      case 'discardFuel':
        return (
          <DiscardFuelSheet
            g={g}
            theme={theme}
            me={me}
            ret={fuelRet}
            onChange={changeFuelRet}
            onConfirm={submitDiscardFuel}
            onClose={() => setOverlay(null)}
          />
        );
      case 'power':
        return (
          <PowerSheet
            theme={theme}
            me={me}
            selected={powerPick}
            onToggle={(num) =>
              setPowerPick((prev) =>
                prev.includes(num)
                  ? prev.filter((x) => x !== num)
                  : prev.concat(num).sort((x, y) => x - y),
              )
            }
            onAuto={() => setPowerPick(g.hints.autoPowerPlan.map((p) => p.plantNumber))}
            onConfirm={(plan) => {
              submitAction({ type: 'POWER_PLANTS', plan });
              setOverlay(null);
            }}
            onSkip={() => {
              submitAction({ type: 'POWER_PLANTS', plan: [] });
              setOverlay(null);
            }}
            onClose={() => setOverlay(null)}
          />
        );
      case 'city':
        return (
          <CitySheet
            g={g}
            theme={theme}
            me={me}
            selfId={selfId}
            cityId={overlay.cityId}
            canBuildTurn={myTurn && g.phase === 'BUILD'}
            onBuild={() => {
              submitAction({ type: 'BUILD_CITY', cityId: overlay.cityId });
              closeCity();
            }}
            onClose={closeCity}
          />
        );
      case 'opponent': {
        const player = g.players.find((p) => p.id === overlay.playerId);
        if (!player) return null;
        return <OpponentSheet theme={theme} player={player} onClose={() => setOverlay(null)} />;
      }
      case 'rules':
        return <RulesSheet g={g} theme={theme} onClose={() => setOverlay(null)} />;
      case 'log':
        return <LogSheet theme={theme} events={events} ctx={logCtx} onClose={() => setOverlay(null)} />;
      case 'exit':
        return (
          <ExitSheet
            theme={theme}
            onStay={() => setOverlay(null)}
            onAuto={() => {
              setOverlay(null);
              toggleAuto(true);
            }}
            onLeave={leaveRoom}
            onClose={() => setOverlay(null)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="screen screen-game grid-screen">
      {/* 顶部栏 */}
      <div className="topbar g-topbar">
        <button type="button" className="g-icon-btn" aria-label="exit" onClick={() => setOverlay({ kind: 'exit' })}>
          <GridIcon name="back" size={18} />
        </button>
        <div className="tb-main">
          <div className="tb-line">
            <span className="tb-round">{theme.t('top.round', { round: g.round })}</span>
            <span className="tb-dot">·</span>
            <span className="tb-turn">{phaseLabel(theme, g.phase)}</span>
          </div>
          <div className="tb-sub">
            {theme.t(`step.${g.step}`)} · {theme.t('top.players', { n: g.players.length })}
          </div>
        </div>
        <div className="tb-actions">
          <button type="button" className="g-chip-btn" onClick={() => setOverlay({ kind: 'rules' })}>
            <GridIcon name="info" size={13} />
            <span>{theme.t('rules.btn')}</span>
          </button>
          <button type="button" className="g-icon-btn" aria-label="log" onClick={() => setOverlay({ kind: 'log' })}>
            <GridIcon name="log" size={17} />
          </button>
          <button type="button" className="g-icon-btn" aria-label="chat" onClick={openChat}>
            <GridIcon name="chat" size={17} />
          </button>
        </div>
      </div>

      {/* 回合提示条 */}
      <div className={`turnbar g-turnbar ${myTurn ? 'mine' : ''}`}>
        <span
          className="turn-dot"
          style={{
            background: g.activePlayerId ? playerColor(seatOf(g, g.activePlayerId)) : 'var(--g-text-muted)',
          }}
        />
        <span className="turn-text">
          <b>{turnText}</b> · {phaseHint(theme, g)}
        </span>
        {deadline && (
          <span className={`timer-pill ${myTurn && remain <= 10 ? 'urgent' : ''}`}>
            <GridIcon name="clock" size={12} />
            {fmtTime(remain)}
          </span>
        )}
      </div>

      {/* 托管提示条 */}
      {myAuto && (
        <div className="auto-bar">
          <span className="auto-text">
            <GridIcon name="robot" size={13} />
            {theme.t('auto.banner')}
          </span>
          <button type="button" className="auto-btn" onClick={() => toggleAuto(false)}>
            {theme.t('auto.return')}
          </button>
        </div>
      )}

      {/* 事件横幅 */}
      {banner && (
        <div className={`g-banner tone-${banner.tone}`} key={banner.id} role="status">
          {banner.text}
        </div>
      )}

      {/* 页签 */}
      <div className="tabs g-tabs">
        {TABS.map((t) => (
          <button
            type="button"
            key={t.id}
            className={`tab g-tab ${tab === t.id ? 'on' : ''} ${attnTab === t.id && !overlay ? 'attn' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <GridIcon name={t.icon} size={15} />
            <span>{theme.t(t.labelKey)}</span>
          </button>
        ))}
      </div>

      {/* 页签内容 */}
      <div className={`content g-content ${tab === 'map' ? 'map-tab' : ''}`}>
        {tab === 'plants' && renderPlantsTab()}
        {tab === 'fuel' && renderFuelTab()}
        {tab === 'map' && (
          <GridMap
            g={g}
            theme={theme}
            selfId={selfId}
            selectedCity={selectedCity}
            onSelectCity={(id) => {
              setSelectedCity(id);
              setOverlay({ kind: 'city', cityId: id });
            }}
          />
        )}
        {tab === 'company' && renderCompanyTab()}
      </div>

      {/* 底部行动条 */}
      {renderActionbar()}

      {/* 抽屉 */}
      {renderOverlay()}

      {/* 轻提示 */}
      {toast && (
        <div className="g-toast" key={toast.id} role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
