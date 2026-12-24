import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameEndedPayload } from '@boardgame/shared';
import {
  type BuildingId,
  type GoodId,
  type IslandAction,
  type IslandPlayerView,
  type IslandTileId,
  type RoleId,
} from '@boardgame/island-core';
import type { GameScreenProps } from '../../registry';
import { useTheme } from '../../../theme/ThemeContext';
import { Art, setIslandSkin } from './artTheme';
import {
  BuilderDrawer,
  CaptainDrawer,
  CaptainStoreDrawer,
  CraftsmanDrawer,
  EndConfirm,
  ExitSheet,
  IslandSheet,
  LogSheet,
  MayorPlaceDrawer,
  MayorTakeDrawer,
  PlayerSheet,
  RoleDrawer,
  RulesSheet,
  SettlerDrawer,
  TraderDrawer,
  BuildingSheet,
  type DrawerProps,
} from './dialogs';
import {
  ActionButtons,
  CityPanel,
  CornerLeft,
  CornerRight,
  Dock,
  GoodsPanel,
  IslandPanel,
  OppStrip,
  PlayerList,
  Raw,
  RoleCards,
  SupplyBar,
  TabBar,
  TopBar,
  type DockButton,
} from './parts';
import {
  decisionKey,
  defaultTabFor,
  endRisks,
  errText,
  formatLog,
  initialAlloc,
  myEntry,
  roleLabel,
  storePreview,
  type EndRisk,
  type MayorAlloc,
  type TabId,
} from './helpers';
import { IslandResultScreen } from './IslandResultScreen';
import './island.css';

type Panel =
  | { kind: 'drawer' }
  | { kind: 'rules' }
  | { kind: 'log' }
  | { kind: 'player'; id: string }
  | { kind: 'building'; id: BuildingId }
  | { kind: 'island' }
  | { kind: 'exit' }
  | null;

interface LoadPick {
  kind: 'ship' | 'wharf';
  good: GoodId;
  shipIndex?: number;
}

interface BannerMsg {
  id: number;
  text: string;
}

interface DanmakuItem {
  id: number;
  text: string;
  seat: number;
  lane: number;
  kind?: string;
}

const DM_LANES = [150, 196, 242];

function Danmaku({ item, onDone }: { item: DanmakuItem; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const layer = el.parentElement;
    const W = layer?.clientWidth || 375;
    const w = el.offsetWidth || 260;
    const dur = Math.max(1500, Math.min(2700, 850 + [...item.text].length * 70));
    const park = Math.max(8, Math.round((W - w) / 2));
    let finished = false;
    let timer = 0;
    const done = () => {
      if (finished) return;
      finished = true;
      onDone(item.id);
    };
    try {
      const anim = el.animate(
        [
          { transform: `translateX(${W + 10}px)`, offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
          { transform: `translateX(${park}px)`, offset: 0.16 },
          { transform: `translateX(${park}px)`, offset: 0.82 },
          { transform: `translateX(${-w - 16}px)`, offset: 1, easing: 'cubic-bezier(.5,0,.9,.6)' },
        ],
        { duration: dur, fill: 'forwards' },
      );
      anim.onfinish = done;
      timer = window.setTimeout(done, dur + 220);
    } catch {
      el.style.transform = `translateX(${park}px)`;
      timer = window.setTimeout(done, dur);
    }
    return () => window.clearTimeout(timer);
  }, [item.id, item.text, onDone]);
  return (
    <div
      ref={ref}
      className={`danmaku pseat-${item.seat}${item.kind ? ' dm-' + item.kind : ''}`}
      style={{ top: `${DM_LANES[item.lane % DM_LANES.length]}px` }}
    >
      <span className="dm-av">
        <Raw html={Art.catFace(item.seat, 24)} />
      </span>
      <span className="dm-tx">{item.text}</span>
    </div>
  );
}

export function IslandGameScreen({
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
  setIslandSkin(theme.skinId);
  const g = view ? (view.playerView as IslandPlayerView) : null;
  const selfId = room.youId;
  const selfMember = room.members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const me = g ? myEntry(g) : null;
  const events = view?.recentEvents ?? [];
  const stateVersion = view?.stateVersion ?? -1;

  const bots = useMemo(() => {
    const set = new Set<string>();
    for (const m of room.members) if (m.isBot) set.add(m.userId);
    return set;
  }, [room.members]);

  const [tab, setTab] = useState<TabId>('players');
  const [panel, setPanel] = useState<Panel>(null);
  const [now, setNow] = useState(() => Date.now());

  // drafts for the active decision
  const [selRole, setSelRole] = useState<RoleId | null>(null);
  const [selTile, setSelTile] = useState<IslandTileId | null>(null);
  const [selBuild, setSelBuild] = useState<BuildingId | null>(null);
  const [selExtra, setSelExtra] = useState<GoodId | null>(null);
  const [selSell, setSelSell] = useState<GoodId | null>(null);
  const [selLoad, setSelLoad] = useState<string | null>(null);
  const [selLoadOpt, setSelLoadOpt] = useState<LoadPick | null>(null);
  const [alloc, setAlloc] = useState<MayorAlloc | null>(null);
  const [keepKinds, setKeepKinds] = useState<GoodId[]>([]);
  const [windroseGood, setWindroseGood] = useState<GoodId | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [lockedSeq, setLockedSeq] = useState<number | null>(null);
  const [pendingEnd, setPendingEnd] = useState<{ action: IslandAction; risks: EndRisk[] } | null>(null);

  const [banner, setBanner] = useState<BannerMsg | null>(null);
  const [danmaku, setDanmaku] = useState<DanmakuItem[]>([]);

  const lastDecision = useRef<string>('');
  const bannerSeq = useRef(0);
  const bannerTimer = useRef<number | null>(null);
  const confirmTimer = useRef<number | null>(null);
  const dmSeq = useRef(0);
  const dmLane = useRef(0);
  const lastEventSeq = useRef(0);
  const lastVersion = useRef(-1);
  const dmInit = useRef(false);

  const showBanner = useCallback((text: string) => {
    if (!text) return;
    bannerSeq.current += 1;
    setBanner({ id: bannerSeq.current, text });
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), 2800);
  }, []);

  useEffect(
    () => () => {
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
      if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    },
    [],
  );

  // countdown
  const deadline = view?.turnDeadlineAt ?? null;
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  // server action errors -> banner + unlock
  const errNonce = actionError?.nonce ?? 0;
  const errCode = actionError?.code ?? '';
  useEffect(() => {
    if (!errNonce) return;
    setLockedSeq(null);
    setConfirmKey(null);
    showBanner(errText(theme, errCode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errNonce]);

  const gKey = g ? decisionKey(g) : '';
  const canAct = !!g && g.hints.canAct && g.activePlayerId === g.youId;

  const resetDraft = useCallback((next: IslandPlayerView | null) => {
    setSelRole(null);
    setSelTile(null);
    setSelBuild(null);
    setSelExtra(null);
    setSelSell(null);
    setSelLoad(null);
    setSelLoadOpt(null);
    setKeepKinds([]);
    setWindroseGood(null);
    setConfirmKey(null);
    setLockedSeq(null);
    setPendingEnd(null);
    const own = next ? myEntry(next) : null;
    if (next && own && next.phase === 'MAYOR_PLACE') setAlloc(initialAlloc(own, next.hints));
    else setAlloc(null);
  }, []);

  // new decision point: reset drafts, switch tab, auto-open drawer for the active human
  useEffect(() => {
    if (!g) return;
    const key = decisionKey(g);
    if (key === lastDecision.current) return;
    lastDecision.current = key;
    resetDraft(g);
    if (g.phase === 'GAME_OVER') {
      setPanel(null);
      return;
    }
    setTab(defaultTabFor(g.phase));
    if (g.hints.canAct && g.activePlayerId === g.youId) setPanel({ kind: 'drawer' });
    else setPanel((p) => (p && p.kind === 'drawer' ? null : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gKey]);

  // danmaku: announce each new event from the stream
  useEffect(() => {
    if (!g) return;
    if (lastVersion.current !== -1 && stateVersion < lastVersion.current) {
      lastEventSeq.current = 0;
      setDanmaku([]);
    }
    lastVersion.current = stateVersion;
    const maxSeq = events.reduce((m, ev) => Math.max(m, ev.seq), 0);
    if (!dmInit.current) {
      dmInit.current = true;
      lastEventSeq.current = maxSeq;
      return;
    }
    if (maxSeq < lastEventSeq.current) lastEventSeq.current = 0;
    const fresh = events.filter((ev) => ev.seq > lastEventSeq.current).sort((a, b) => a.seq - b.seq);
    if (!fresh.length) return;
    lastEventSeq.current = maxSeq;
    const items: DanmakuItem[] = [];
    for (const ev of fresh) {
      const text = formatLog(theme, g, ev.event);
      if (!text) continue;
      const evAny = ev.event as { actorId?: string; governorId?: string; nextGovernorId?: string };
      const actor = evAny.actorId ?? evAny.governorId ?? evAny.nextGovernorId ?? g.youId;
      const seat = g.players.find((p) => p.id === actor)?.seat ?? 0;
      dmSeq.current += 1;
      items.push({ id: dmSeq.current, text, seat, lane: dmLane.current++ });
    }
    if (!items.length) return;
    const stamped = items;
    setDanmaku((cur) => [...cur, ...stamped].slice(-3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateVersion]);

  const removeDm = useCallback((id: number) => {
    setDanmaku((cur) => cur.filter((x) => x.id !== id));
  }, []);

  const canSubmit = canAct && !!g && lockedSeq !== g.actionSeq;
  const act = (action: IslandAction) => {
    if (!g || !canSubmit) return;
    setLockedSeq(g.actionSeq);
    setConfirmKey(null);
    submitAction(action);
  };

  /** Run an action, but ask for confirmation first when it would trigger an end-game condition. */
  const runAction = (action: IslandAction) => {
    if (!g || !me) return;
    const risks = endRisks(g, me, action);
    if (risks.length > 0) {
      setPendingEnd({ action, risks });
      return;
    }
    act(action);
  };

  const armConfirm = (key: string) => {
    if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    setConfirmKey(key);
    confirmTimer.current = window.setTimeout(() => setConfirmKey(null), 3200);
  };

  const onSecondary = (key: string, action: IslandAction) => {
    if (!canSubmit) return;
    if (confirmKey === key) act(action);
    else armConfirm(key);
  };

  /* ----------------------------------------------------------- result view */

  const resultPayload: GameEndedPayload | null =
    ended ??
    (g && g.phase === 'GAME_OVER'
      ? {
          matchId: '',
          gameId: 'island_core',
          rankings: g.rankings ?? [],
          pointChanges: {},
          durationSeconds: 0,
          totalRounds: g.round,
        }
      : null);

  if (resultPayload) {
    return (
      <IslandResultScreen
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
      <div className="screen isl-screen">
        <div className="isl-loading">
          <span className="isl-loading-dot" />
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------- derived state */

  const activeEntry = g.activePlayerId ? g.players.find((p) => p.id === g.activePlayerId) ?? null : null;
  const activeName = activeEntry?.nickname ?? '';
  const defaultTab = defaultTabFor(g.phase);
  const needsDrawer = canAct && panel?.kind !== 'drawer';
  const badges: Partial<Record<TabId, boolean>> = { [defaultTab]: needsDrawer };
  const drawerOpen = panel?.kind === 'drawer';
  const roleTake = (role: RoleId) => g.roles[role].doubloons + (role === 'role_prospector' ? 1 : 0);
  /** 主按钮：抽屉关着时先重开当前阶段抽屉（与原型一致），已打开则执行提交 */
  const viaDrawer = (fn: () => void) => {
    if (panel?.kind !== 'drawer') {
      setPanel({ kind: 'drawer' });
      return;
    }
    fn();
  };

  /* ----------------------------------------------------------- action bar */

  let mainBtn: DockButton | null = null;
  let secBtn: DockButton | null = null;
  const waitingText = activeName
    ? theme.t('top.waiting', { player: activeName })
    : theme.t('top.waiting', { player: '' });

  if (!canAct) {
    mainBtn = { label: waitingText, waiting: true, onClick: () => {} };
    secBtn = { label: theme.t(`phase.${g.phase}`), disabled: true, onClick: () => {} };
  } else {
    const dis = !canSubmit;
    switch (g.phase) {
      case 'ROLE_SELECT': {
        const plus = selRole ? ` +${roleTake(selRole)}` : '';
        mainBtn = {
          label: `${theme.t('action.choose_role')}${plus}`,
          disabled: dis || (drawerOpen && !selRole),
          onClick: () =>
            viaDrawer(() => {
              if (selRole) act({ type: 'SELECT_ROLE', role: selRole });
            }),
        };
        break;
      }
      case 'SETTLER_HACIENDA': {
        mainBtn = {
          label: theme.t('action.hacienda_draw'),
          disabled: dis,
          onClick: () => act({ type: 'SETTLER_HACIENDA', draw: true }),
        };
        secBtn = {
          label: theme.t('action.skip_hacienda'),
          disabled: dis,
          onClick: () => act({ type: 'SETTLER_HACIENDA', draw: false }),
        };
        break;
      }
      case 'SETTLER_PICK': {
        mainBtn = {
          label: theme.t('action.take_tile'),
          disabled: dis || (drawerOpen && !selTile),
          onClick: () =>
            viaDrawer(() => {
              if (selTile) act({ type: 'SETTLER_PICK', tile: selTile });
            }),
        };
        secBtn = {
          label: confirmKey === 'pass_pick' ? theme.t('action.confirm_pass') : theme.t('action.pass_pick'),
          confirm: confirmKey === 'pass_pick',
          disabled: dis,
          onClick: () => onSecondary('pass_pick', { type: 'SETTLER_PICK', tile: null }),
        };
        break;
      }
      case 'MAYOR_TAKE': {
        mainBtn = {
          label: theme.t('action.take_colonist'),
          disabled: dis,
          onClick: () => act({ type: 'MAYOR_TAKE', take: true }),
        };
        secBtn = {
          label: confirmKey === 'pass_take' ? theme.t('action.confirm_pass') : theme.t('action.pass_take'),
          confirm: confirmKey === 'pass_take',
          disabled: dis,
          onClick: () => onSecondary('pass_take', { type: 'MAYOR_TAKE', take: false }),
        };
        break;
      }
      case 'MAYOR_PLACE': {
        const cur = alloc ?? initialAlloc(me, g.hints);
        const total =
          Object.values(cur.plantations).reduce((a, n) => a + n, 0) +
          cur.quarries +
          Object.values(cur.buildings).reduce((a, n) => a + n, 0);
        const ok = total === g.hints.mayor.mustPlace;
        mainBtn = {
          label: theme.t('action.confirm_place'),
          disabled: dis || (drawerOpen && !ok),
          onClick: () =>
            viaDrawer(() => {
              if (ok) {
                runAction({
                  type: 'MAYOR_PLACE',
                  plantations: cur.plantations,
                  quarries: cur.quarries,
                  buildings: cur.buildings,
                });
              }
            }),
        };
        secBtn = {
          label: theme.t('action.suggest_place'),
          disabled: dis,
          onClick: () => {
            if (g.hints.mayor.suggested) setAlloc(initialAlloc(me, g.hints));
          },
        };
        break;
      }
      case 'BUILDER': {
        mainBtn = {
          label: theme.t('action.build'),
          disabled: dis || (drawerOpen && !selBuild),
          onClick: () =>
            viaDrawer(() => {
              if (selBuild) runAction({ type: 'BUILDER_BUILD', buildingId: selBuild });
            }),
        };
        secBtn = {
          label: confirmKey === 'pass_build' ? theme.t('action.confirm_pass') : theme.t('action.pass_build'),
          confirm: confirmKey === 'pass_build',
          disabled: dis,
          onClick: () => onSecondary('pass_build', { type: 'BUILDER_PASS' }),
        };
        break;
      }
      case 'CRAFTSMAN': {
        mainBtn = {
          label: theme.t('action.take_extra'),
          disabled: dis || (drawerOpen && !selExtra),
          onClick: () =>
            viaDrawer(() => {
              if (selExtra) act({ type: 'CRAFTSMAN_EXTRA', good: selExtra });
            }),
        };
        secBtn = {
          label: confirmKey === 'skip_extra' ? theme.t('action.confirm_pass') : theme.t('action.skip_extra'),
          confirm: confirmKey === 'skip_extra',
          disabled: dis,
          onClick: () => onSecondary('skip_extra', { type: 'CRAFTSMAN_EXTRA', good: null }),
        };
        break;
      }
      case 'TRADER': {
        mainBtn = {
          label: theme.t('action.sell'),
          disabled: dis || (drawerOpen && !selSell),
          onClick: () =>
            viaDrawer(() => {
              if (selSell) act({ type: 'TRADER_SELL', good: selSell });
            }),
        };
        secBtn = {
          label: confirmKey === 'pass_sell' ? theme.t('action.confirm_pass') : theme.t('action.pass_sell'),
          confirm: confirmKey === 'pass_sell',
          disabled: dis,
          onClick: () => onSecondary('pass_sell', { type: 'TRADER_SELL', good: null }),
        };
        break;
      }
      case 'CAPTAIN': {
        const wharf = selLoadOpt?.kind === 'wharf';
        const wharfConfirm = wharf && confirmKey === 'wharf';
        mainBtn = {
          label: wharfConfirm ? theme.t('action.confirm_wharf') : theme.t('action.load'),
          confirm: wharfConfirm,
          disabled: dis || (drawerOpen && !selLoadOpt),
          onClick: () =>
            viaDrawer(() => {
              const opt = selLoadOpt;
              if (!opt) return;
              if (opt.kind === 'wharf') {
                if (confirmKey !== 'wharf') {
                  armConfirm('wharf');
                  return;
                }
                runAction({ type: 'CAPTAIN_WHARF', good: opt.good });
              } else {
                runAction({ type: 'CAPTAIN_LOAD', good: opt.good, shipIndex: opt.shipIndex ?? 0 });
              }
            }),
        };
        break;
      }
      case 'CAPTAIN_STORE': {
        const preview = storePreview(theme, me, keepKinds, windroseGood, g.hints.captain.warehouseSlots);
        mainBtn = {
          label: theme.t('action.confirm_store'),
          disabled: dis || (drawerOpen && !preview.valid),
          onClick: () =>
            viaDrawer(() => {
              if (!preview.valid) return;
              act({
                type: 'CAPTAIN_STORE',
                warehouseKinds: keepKinds,
                ...(windroseGood ? { windroseGood } : {}),
              });
            }),
        };
        secBtn = {
          label: theme.t('action.suggest_store'),
          disabled: dis,
          onClick: () => {
            const sug = g.hints.captain.suggestedStore;
            setKeepKinds(sug ? [...(sug.warehouseKinds ?? [])] : []);
            setWindroseGood(sug?.windroseGood ?? null);
          },
        };
        break;
      }
      default:
        break;
    }
  }

  /* ------------------------------------------------------------ callbacks */

  const openBuilding = (id: BuildingId) => setPanel({ kind: 'building', id });
  const openPlayer = (id: string) => setPanel({ kind: 'player', id });

  const onTab = (next: TabId) => {
    const was = tab;
    setTab(next);
    if (canAct && next === defaultTab && (was !== next || panel?.kind !== 'drawer')) {
      setPanel({ kind: 'drawer' });
    }
  };

  const toggleKeep = (gid: GoodId) => {
    setKeepKinds((cur) => {
      if (cur.includes(gid)) return cur.filter((x) => x !== gid);
      if (cur.length >= g.hints.captain.warehouseSlots) return cur;
      return [...cur, gid];
    });
    setWindroseGood((cur) => (cur === gid ? null : cur));
  };
  const pickWindrose = (gid: GoodId | null) => {
    if (gid && keepKinds.includes(gid)) return;
    setWindroseGood(gid);
  };

  const toggleWharfConfirm = (opt: LoadPick, key: string) => {
    setSelLoad(key);
    setSelLoadOpt(opt);
    setConfirmKey(null);
  };

  const drawerFooter = (
    <div className="sheet-foot">
      <CornerLeft theme={theme} onRules={() => setPanel({ kind: 'rules' })} />
      <ActionButtons theme={theme} main={mainBtn} secondary={secBtn} />
      <CornerRight theme={theme} onLog={() => setPanel({ kind: 'log' })} />
    </div>
  );

  /* ---------------------------------------------------------- sheet render */

  const closePanel = () => setPanel(null);
  const p = panel;
  const dp: DrawerProps = { theme, g, me, onClose: closePanel, footer: drawerFooter, onToast: showBanner };

  let sheetNode: ReactNode = null;
  if (p) {
    if (p.kind === 'drawer') {
      switch (g.phase) {
        case 'ROLE_SELECT':
          sheetNode = (
            <RoleDrawer
              {...dp}
              selected={selRole}
              onSelect={(r) => {
                setSelRole(r);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'SETTLER_HACIENDA':
        case 'SETTLER_PICK':
          sheetNode = (
            <SettlerDrawer
              {...dp}
              selectedTile={selTile}
              onSelectTile={(t) => {
                setSelTile(t);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'MAYOR_TAKE':
          sheetNode = <MayorTakeDrawer {...dp} />;
          break;
        case 'MAYOR_PLACE':
          sheetNode = (
            <MayorPlaceDrawer
              {...dp}
              alloc={alloc ?? initialAlloc(me, g.hints)}
              onChange={(next) => {
                setAlloc(next);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'BUILDER':
          sheetNode = (
            <BuilderDrawer
              {...dp}
              selected={selBuild}
              onSelect={(id) => {
                setSelBuild(id);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'CRAFTSMAN':
          sheetNode = (
            <CraftsmanDrawer
              {...dp}
              selected={selExtra}
              onSelect={(gid) => {
                setSelExtra(gid);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'TRADER':
          sheetNode = (
            <TraderDrawer
              {...dp}
              selected={selSell}
              onSelect={(gid) => {
                setSelSell(gid);
                setConfirmKey(null);
              }}
            />
          );
          break;
        case 'CAPTAIN':
          sheetNode = (
            <CaptainDrawer
              {...dp}
              selectedKey={selLoad}
              onSelect={(key, opt) => toggleWharfConfirm(opt, key)}
            />
          );
          break;
        case 'CAPTAIN_STORE':
          sheetNode = (
            <CaptainStoreDrawer
              {...dp}
              keepKinds={keepKinds}
              windroseGood={windroseGood}
              onToggleKeep={toggleKeep}
              onPickWindrose={pickWindrose}
            />
          );
          break;
        default:
          sheetNode = null;
      }
    } else if (p.kind === 'rules') {
      sheetNode = <RulesSheet theme={theme} onClose={closePanel} />;
    } else if (p.kind === 'log') {
      sheetNode = <LogSheet theme={theme} g={g} events={events} onClose={closePanel} />;
    } else if (p.kind === 'player') {
      const target = g.players.find((x) => x.id === p.id);
      if (target) sheetNode = <PlayerSheet theme={theme} g={g} p={target} onClose={closePanel} />;
    } else if (p.kind === 'building') {
      sheetNode = <BuildingSheet theme={theme} g={g} me={me} id={p.id} onClose={closePanel} />;
    } else if (p.kind === 'island') {
      sheetNode = (
        <IslandSheet
          theme={theme}
          g={g}
          me={me}
          onOpenPlayer={openPlayer}
          onClose={closePanel}
        />
      );
    } else if (p.kind === 'exit') {
      sheetNode = (
        <ExitSheet
          theme={theme}
          onClose={closePanel}
          onStay={closePanel}
          onAuto={() => {
            closePanel();
            toggleAuto(true);
          }}
          onLeave={leaveRoom}
        />
      );
    }
  }

  const selfAuto = !!selfMember?.auto;
  const rootStyle = { '--pc': 'var(--g-player-1)' } as CSSProperties;

  /* --------------------------------------------------------------- render */

  return (
    <div
      className="screen isl-screen"
      style={rootStyle}
      data-phase={g.phase}
      data-you={selfId}
      data-round={g.round}
      data-skin={theme.skinId}
    >
      <TopBar
        theme={theme}
        g={g}
        deadline={deadline}
        now={now}
        activeName={activeName}
        canAct={canAct}
        onExit={() => setPanel({ kind: 'exit' })}
        onChat={openChat}
      />
      <TabBar theme={theme} tab={tab} badges={badges} onTab={onTab} />

      {selfAuto && (
        <div className="isl-auto" role="status">
          <span className="isl-auto-tx">{theme.t('top.bot')}</span>
          <button type="button" className="isl-auto-btn" onClick={() => toggleAuto(false)}>
            {theme.t('auto.return')}
          </button>
        </div>
      )}

      <main className="main-area" id="mainArea">
        <SupplyBar theme={theme} g={g} />
        <OppStrip theme={theme} g={g} bots={bots} onOpen={openPlayer} />

        {tab === 'players' && (
          <div className="isl-panel-players" data-panel="players">
            <div className="sec-head">
              <h2>{theme.manifest.vocabulary.terms?.role ?? theme.t('tab.players')}</h2>
              <span className="sec-right">
                <span className="pill">
                  {theme.t('game.quota', {
                    picked: g.picksThisRound[selfId] ?? 0,
                    quota: g.roleQuota,
                  })}
                </span>
              </span>
            </div>
            <RoleCards
              theme={theme}
              g={g}
              onSelect={(role) => {
                if (g.phase === 'ROLE_SELECT' && canAct) {
                  if (g.hints.selectableRoles.includes(role)) setSelRole(role);
                  setPanel({ kind: 'drawer' });
                }
              }}
              onToast={showBanner}
            />
            <div className="sec-head">
              <h2>{`${theme.manifest.vocabulary.terms?.island ?? ''} · ${theme.manifest.vocabulary.terms?.city ?? ''}`}</h2>
              <span className="sec-right">
                <span className="pill">
                  {g.players.length} {theme.manifest.vocabulary.terms?.colonist ?? ''}
                </span>
              </span>
            </div>
            <PlayerList theme={theme} g={g} bots={bots} onOpen={openPlayer} />
          </div>
        )}

        {tab === 'island' && (
          <IslandPanel
            theme={theme}
            g={g}
            me={me}
            onOpenIsland={() => setPanel({ kind: 'island' })}
            onOpenBuilding={openBuilding}
          />
        )}

        {tab === 'city' && <CityPanel theme={theme} g={g} me={me} onOpenBuilding={openBuilding} />}

        {tab === 'goods' && <GoodsPanel theme={theme} g={g} me={me} />}
      </main>

      {g.phase !== 'GAME_OVER' && (
        <div className="dock">
          <Dock
            theme={theme}
            main={mainBtn}
            secondary={secBtn}
            onRules={() => setPanel({ kind: 'rules' })}
            onLog={() => setPanel({ kind: 'log' })}
          />
        </div>
      )}

      {banner && (
        <div className="flash-toast" key={banner.id} role="status">
          {banner.text}
        </div>
      )}

      <div className="danmaku-layer" aria-live="polite" aria-label="行动播报">
        {danmaku.map((d) => (
          <Danmaku key={d.id} item={d} onDone={removeDm} />
        ))}
      </div>

      {sheetNode}

      {pendingEnd && (
        <EndConfirm
          theme={theme}
          risks={pendingEnd.risks}
          onCancel={() => setPendingEnd(null)}
          onConfirm={() => {
            const pending = pendingEnd.action;
            setPendingEnd(null);
            act(pending);
          }}
        />
      )}
    </div>
  );
}
