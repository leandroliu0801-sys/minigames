import type { CSSProperties, ReactNode } from 'react';
import type { ThemeApi } from '../../../theme/ThemeContext';
import {
  BUILDING_IDS,
  BUILDINGS,
  CITY_SPACES,
  GOOD_IDS,
  GOOD_PRICE,
  ISLAND_SPACES,
  LARGE_MARKET_BONUS,
  PLANTATION_IDS,
  ROLE_IDS,
  SMALL_MARKET_BONUS,
  TRADING_HOUSE_CAPACITY,
  type BuildingCategory,
  type BuildingId,
  type GoodId,
  type IslandPlayerView,
  type IslandPlayerViewEntry,
  type IslandTileId,
  type RoleId,
} from '@boardgame/island-core';
import { Art } from './artTheme';
import {
  bldCatShort,
  buildingLabel,
  buildingShort,
  buildingSpaces,
  farmTiles,
  fmtClock,
  goodBasePrice,
  goodLabel,
  goodShort,
  phaseLabel,
  playerName,
  roleLabel,
  shipKindGood,
  term,
  tileLabel,
  tileShort,
  wharfStatus,
  type TabId,
} from './helpers';

/* --------------------------------------------------------------- primitives */

/** 内联 SVG（水彩纸雕图形库 Art.*）：直接注入原型 HTML 结构，CSS 选择器与原型一致 */
export function Raw({ html }: { html: string }) {
  return <span className="raw" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function ArtImg({ src, className, alt = '' }: { src: string; className?: string; alt?: string }) {
  if (!src) return null;
  return <img className={className ? `isl-art ${className}` : 'isl-art'} src={src} alt={alt} draggable={false} />;
}

/** Gate 7 提示三角（原型图形库未内置 warn 图标，按同画风补一枚） */
export function WarnIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      className="ic-svg"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M24 6 L44 40 H4 Z"
        fill="#FFE9A8"
        stroke="#D99A2E"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path d="M24 18 V29" stroke="#B97A1E" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="24" cy="35" r="2.4" fill="#B97A1E" />
    </svg>
  );
}

function SecHead({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <div className="sec-head">
      <h2>{title}</h2>
      {right ? <span className="sec-right">{right}</span> : null}
    </div>
  );
}

/* -------------------------------------------------------------------- top */

export function TopBar({
  theme,
  g,
  deadline,
  now,
  activeName,
  canAct,
  onExit,
  onChat,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  deadline: number | null;
  now: number;
  activeName: string;
  canAct: boolean;
  onExit: () => void;
  onChat: () => void;
}) {
  const phaseLbl = phaseLabel(theme, g.phase);
  const gov = g.players.find((p) => p.id === g.governorId) ?? g.players[0];
  const roundText = `${theme.t('top.round', { round: g.round })} · ${phaseLbl}`;
  const statusLine = canAct
    ? theme.t('top.yourTurn')
    : activeName
      ? theme.t('top.waiting', { player: activeName })
      : phaseLbl;
  const topTitle = `${roundText} · ${statusLine} · ${theme.t('top.governor', { player: gov?.nickname ?? '' })}`;
  const remain = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const clock = fmtClock(remain);
  const timerTitle = deadline ? `倒计时 ${clock}` : statusLine;
  return (
    <header className="topbar">
      <div className="tb-left">
        <button
          type="button"
          className="tb-exit"
          data-exit="1"
          onClick={onExit}
          aria-label={theme.t('game.exit.title')}
          title={theme.t('game.exit.title')}
        >
          <Raw html={Art.icon('back', 16)} />
        </button>
        <span className="tb-badge" title={roundText} aria-label={roundText}>
          <Raw html={Art.badgeStar(28)} />
        </span>
        <span className="tb-round" title={topTitle} aria-label={topTitle}>
          <span className="tb-flag" aria-hidden="true">
            <Raw html={Art.flagMini(12)} />
          </span>
          <i className="ph ph-green" aria-hidden="true" />
          <i className="ph ph-tan" aria-hidden="true" />
          <span className="sr">{topTitle}</span>
        </span>
      </div>
      <span className="tb-mascot" aria-hidden="true">
        <Raw html={Art.mascot(58)} />
      </span>
      <div className="tb-right">
        <span
          className={`timer ${remain <= 10 && deadline ? 'warn' : ''}`}
          title={timerTitle}
          aria-label={timerTitle}
        >
          <Raw html={Art.icon('clock', 15)} />
          <i className="ph ph-tan" aria-hidden="true" />
          {deadline ? <b className="timer-tx">{clock}</b> : null}
        </span>
        <span className="tb-flower" title={term(theme, 'vp')} aria-label={term(theme, 'vp')}>
          <Raw html={Art.badgeFlower(28)} />
        </span>
        <button
          type="button"
          className="tb-chat"
          data-chat="1"
          onClick={onChat}
          aria-label="chat"
          title="chat"
        >
          <Raw html={Art.icon('chat', 16)} />
        </button>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------- tabs */

const TAB_ORDER: TabId[] = ['players', 'island', 'city', 'goods'];

export function TabBar({
  theme,
  tab,
  badges,
  onTab,
}: {
  theme: ThemeApi;
  tab: TabId;
  badges: Partial<Record<TabId, boolean>>;
  onTab: (t: TabId) => void;
}) {
  return (
    <nav className="tabs" aria-label="tabs">
      {TAB_ORDER.map((id) => {
        const label = theme.t(`tab.${id}`);
        return (
          <button
            key={id}
            type="button"
            className={`tab ${tab === id ? 'on' : ''}`}
            onClick={() => onTab(id)}
            aria-label={label}
            title={label}
            data-tab={id}
          >
            <span className="tab-ic">
              <Raw html={Art.tabIcon(id, 34)} />
            </span>
            <span className="tab-tx">{label}</span>
            {badges[id] ? <i className="reddot" /> : null}
          </button>
        );
      })}
    </nav>
  );
}

/* -------------------------------------------------------------- opp strip */

export function OppStrip({
  theme,
  g,
  onOpen,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  bots?: Set<string>;
  onOpen: (id: string) => void;
}) {
  const others = g.players.filter((p) => p.id !== g.youId);
  if (!others.length) return null;
  return (
    <div
      className="opp-strip"
      role="group"
      aria-label={`${theme.t('tab.players')} · ${term(theme, 'doubloon')} / ${term(theme, 'island')} / ${term(theme, 'city')}`}
    >
      {others.map((p) => {
        const acting = g.activePlayerId === p.id && g.phase !== 'GAME_OVER';
        const lbl = `${p.nickname}${acting ? ' · ' + phaseLabel(theme, g.phase) : ''} · ${term(theme, 'doubloon')} ${p.doubloons} · ${theme.t('game.islandSpaces', { n: p.islandFilled })} · ${theme.t('game.citySpaces', { n: p.citySpacesUsed })}`;
        return (
          <button
            key={p.id}
            type="button"
            className={`opp-card pseat-${p.seat} ${acting ? 'acting' : ''}`}
            onClick={() => onOpen(p.id)}
            title={lbl}
            aria-label={lbl}
            data-opp={p.id}
          >
            <span className="opp-top">
              <span className="opp-av">
                <Raw html={Art.catFace(p.seat, 28)} />
              </span>
              <span className="opp-name">{p.nickname}</span>
              {acting ? (
                <i className="opp-turn" aria-hidden="true">
                  <Raw html={Art.icon('clock', 11)} />
                </i>
              ) : null}
            </span>
            <span className="opp-stats">
              <span className="opp-st">
                <i>
                  <Raw html={Art.miscIcon('coin', 11)} />
                </i>
                <b>{p.doubloons}</b>
              </span>
              <span className="opp-st">
                <i>
                  <Raw html={Art.tileIcon('plant_corn', 11)} />
                </i>
                <b>{p.islandFilled}</b>/12
              </span>
              <span className="opp-st">
                <i>
                  <Raw html={Art.buildingIcon('bld_small_market', 11)} />
                </i>
                <b>{p.citySpacesUsed}</b>/12
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------- role cards */

export function RoleCards({
  theme,
  g,
  onSelect,
  onToast,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  mode?: string;
  onSelect: (role: RoleId) => void;
  onToast?: (text: string) => void;
}) {
  const n = g.players.length;
  const canAct = g.hints.canAct && g.activePlayerId === g.youId && g.phase === 'ROLE_SELECT';
  return (
    <div className="roles-grid">
      {ROLE_IDS.map((role) => {
        const rs = g.roles[role];
        const isIn = rs.inPlay;
        const sel = rs.selectedBy ? g.players.find((p) => p.id === rs.selectedBy) ?? null : null;
        const canPick = canAct && g.hints.selectableRoles.includes(role);
        const canTap = canPick || (!isIn && canAct);
        const title = `${theme.manifest.vocabulary.roles?.[role]?.desc ?? ''}${isIn ? '' : ' · ' + theme.t('game.roleOffDesc', { n })}`;
        return (
          <div
            key={role}
            className={`role-card r-${role} ${isIn ? '' : 'out'} ${sel ? 'taken' : ''} ${canPick ? 'pickable' : ''}`}
            onClick={
              canTap
                ? () => {
                    if (canPick) onSelect(role);
                    else if (!isIn) onToast?.(theme.t('game.roleOffToast', { n, role: roleLabel(theme, role) }));
                  }
                : undefined
            }
            title={title}
            data-role={role}
          >
            <span className="rc-ic">
              <Raw html={Art.roleIcon(role, 36)} />
            </span>
            <span className="rc-name">{roleLabel(theme, role)}</span>
            <span className="rc-coin">
              <Raw html={Art.miscIcon('coin', 12)} />
              <b>{rs.doubloons}</b>
            </span>
            {sel ? <span className={`rc-tag pseat-${sel.seat}`}>{sel.nickname}</span> : null}
            {!isIn ? (
              <span className="rc-off">
                <Raw html={Art.icon('lock', 11)} />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ player list */

export function PlayerList({
  theme,
  g,
  onOpen,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  bots?: Set<string>;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="players-list">
      {g.players.map((p) => {
        const you = p.id === g.youId;
        const isGov = p.id === g.governorId;
        const isActive = g.activePlayerId === p.id && g.phase !== 'GAME_OVER';
        const vpShown = you || g.phase === 'GAME_OVER' ? p.vp : theme.t('game.vp_hidden');
        return (
          <button
            key={p.id}
            type="button"
            className={`player-row pseat-${p.seat} ${you ? 'you' : ''} ${isActive ? 'active' : ''}`}
            onClick={() => onOpen(p.id)}
            data-player={p.id}
          >
            <span className="pl-avatar">
              <Raw html={Art.catFace(p.seat, 36)} />
            </span>
            <span className="pl-main">
              <span className="pl-name">
                {p.nickname}
                {you ? <i className="tag you">{theme.t('game.you')}</i> : null}
                {isGov ? (
                  <i className="tag gov">
                    <Raw html={Art.icon('crown', 10)} />
                    {term(theme, 'governor')}
                  </i>
                ) : null}
              </span>
              <span className="pl-stats">
                <span className="stat">
                  <Raw html={Art.miscIcon('coin', 12)} />
                  <b>{p.doubloons}</b>
                </span>
                <span className="stat vp">
                  <Raw html={Art.miscIcon('star', 12)} />
                  <b>{vpShown}</b>
                </span>
                <span className="stat">
                  <Raw html={Art.tileIcon('plant_corn', 12)} />
                  <b>{p.islandFilled}</b>/12
                </span>
                <span className="stat">
                  <Raw html={Art.buildingIcon('bld_small_market', 12)} />
                  <b>{p.citySpacesUsed}</b>/12
                </span>
                <span className="stat">
                  <Raw html={Art.miscIcon('colonist', 12)} />
                  <b>{p.totalColonists}</b>
                </span>
              </span>
            </span>
            <span className="pl-chev">
              <Raw html={Art.icon('chev', 14)} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ farm & town */

export function filledTiles(p: IslandPlayerViewEntry): Array<{ tile: IslandTileId; staffed: boolean }> {
  const out: Array<{ tile: IslandTileId; staffed: boolean }> = [];
  for (const t of PLANTATION_IDS) {
    const total = p.island.plantations[t] ?? 0;
    let st = p.staffed.plantations[t] ?? 0;
    for (let i = 0; i < total; i += 1) {
      const staffed = st > 0;
      if (staffed) st -= 1;
      out.push({ tile: t, staffed });
    }
  }
  let qs = p.staffed.quarries ?? 0;
  for (let i = 0; i < (p.island.quarries ?? 0); i += 1) {
    const staffed = qs > 0;
    if (staffed) qs -= 1;
    out.push({ tile: 'quarry', staffed });
  }
  return out;
}

export function FarmGrid({
  theme,
  p,
  detail,
}: {
  theme: ThemeApi;
  p: IslandPlayerViewEntry;
  detail?: boolean;
}) {
  const filled = farmTiles(p);
  const slots = ISLAND_SPACES;
  const cells: ReactNode[] = [];
  for (let i = 0; i < slots; i += 1) {
    const f = filled[i];
    if (f) {
      const lbl = tileLabel(theme, f.tile) + (f.staffed ? ' · ' + term(theme, 'colonist') : '');
      cells.push(
        <div
          key={`t-${i}`}
          className={`tile-card tk-${f.tile} ${f.staffed ? 'is-staffed' : ''}`}
          title={lbl}
          aria-label={lbl}
        >
          <span className="tc-ic">
            <Raw html={Art.tileIcon(f.tile, 34)} />
          </span>
          {f.staffed ? (
            <span className="tc-cat" aria-hidden="true">
              <Raw html={Art.mascot(22)} />
            </span>
          ) : null}
        </div>,
      );
    } else {
      cells.push(
        <div key={`e-${i}`} className="tile-card empty" aria-hidden="true">
          <span className="tc-empty">
            <Raw html={Art.miscIcon('emptySlot', 18)} />
          </span>
        </div>,
      );
    }
  }
  return <div className={`island-tiles ${detail ? 'detail' : ''}`}>{cells}</div>;
}

export function CityCells({
  theme,
  p,
  compact,
  onOpenBuilding,
}: {
  theme: ThemeApi;
  p: IslandPlayerViewEntry;
  compact?: boolean;
  onOpenBuilding?: (id: BuildingId) => void;
}) {
  const cells: ReactNode[] = [];
  p.buildings.forEach((b) => {
    const def = BUILDINGS[b.id];
    const cols = Array.from({ length: def.cap }, (_, i) =>
      i < b.colonists ? (
        <i key={i} className="ccol on" aria-hidden="true">
          <Raw html={Art.catFace(p.seat, compact ? 14 : 14)} />
        </i>
      ) : (
        <i key={i} className="ccol" />
      ),
    );
    const unocc =
      def.cat === 'large_violet' && b.colonists === 0 ? (
        <span className="unocc">{theme.t('game.unoccupied')}</span>
      ) : null;
    cells.push(
      <button
        key={`b-${b.id}`}
        type="button"
        className={`city-bld ${def.cat} span-${def.spaces} ${b.colonists > 0 ? 'occ' : ''}`}
        onClick={() => onOpenBuilding?.(b.id)}
        title={buildingLabel(theme, b.id)}
        data-town={b.id}
        data-cat={def.cat}
      >
        <span className="cb-top">
          <span className="cb-ic">
            <Raw html={Art.buildingIcon(b.id, 28)} />
          </span>
          <span className="cb-vp">
            <Raw html={Art.miscIcon('star', 10)} />
            {def.vp}
          </span>
        </span>
        <span className="cb-name">{buildingShort(theme, b.id)}</span>
        <span className="cb-cols">{cols}</span>
        {unocc}
      </button>,
    );
  });
  for (let i = p.citySpacesUsed; i < CITY_SPACES; i += 1) {
    cells.push(
      <div key={`e-${i}`} className="city-bld empty">
        <Raw html={Art.miscIcon('emptySlot', 22)} />
      </div>,
    );
  }
  return <div className={`city-grid ${compact ? 'compact' : ''}`}>{cells}</div>;
}

/* ---------------------------------------------------------- island panel */

export function IslandPanel({
  theme,
  g,
  me,
  onOpenIsland,
  onOpenBuilding,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
  onOpenIsland: () => void;
  onOpenBuilding: (id: BuildingId) => void;
}) {
  const filled = filledTiles(me);
  const extra = filled.length > ISLAND_SPACES ? filled.length - ISLAND_SPACES : 0;
  const moreLbl = theme.t('game.islandMore', { n: extra });
  const lbl = `${theme.t('game.islandSpaces', { n: me.islandFilled })} · ${theme.t('sheet.island')}`;
  const free = CITY_SPACES - me.citySpacesUsed;
  return (
    <>
      <section
        className="panel island-panel solo"
        onClick={onOpenIsland}
        aria-label={lbl}
        title={lbl}
        data-panel="island"
      >
        <div className="sea">
          <div className="scene-art" aria-hidden="true">
            <Raw html={Art.islandScene()} />
          </div>
          <FarmGrid theme={theme} p={me} />
          {extra > 0 ? (
            <button
              type="button"
              className="island-more"
              onClick={(e) => {
                e.stopPropagation();
                onOpenIsland();
              }}
              title={moreLbl}
              aria-label={moreLbl}
            >
              +{extra}
            </button>
          ) : null}
        </div>
      </section>
      <section className="town-block" aria-label={theme.t('game.citySpaces', { n: me.citySpacesUsed })}>
        <SecHead
          title={term(theme, 'city')}
          right={
            <span className="pill">
              {theme.t('game.citySpaces', { n: me.citySpacesUsed })}
              {free > 0 ? ' · ' + theme.t('game.freeSpaces', { n: free }) : ''}
            </span>
          }
        />
        <CityCells theme={theme} p={me} compact onOpenBuilding={onOpenBuilding} />
      </section>
    </>
  );
}

/* ------------------------------------------------------------ city panel */

const CATS: BuildingCategory[] = ['production', 'small_violet', 'large_violet'];

export function CityPanel({
  theme,
  g,
  me,
  onOpenBuilding,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
  onOpenBuilding: (id: BuildingId) => void;
}) {
  const inStock = BUILDING_IDS.filter((id) => (g.buildingSupply[id] ?? 0) > 0).length;
  return (
    <div className="isl-city-panel" data-panel="city">
      <SecHead
        title={`${term(theme, 'building')} · ${term(theme, 'stock')}`}
        right={<span className="pill">{`${inStock}/${BUILDING_IDS.length}`}</span>}
      />
      <div className="hint-banner">
        <Raw html={Art.miscIcon('paw', 15)} />
        <span>{`${theme.t('game.stockHint')} · ${theme.t('game.stockLegend')}`}</span>
      </div>
      <div className="isl-catlegend" aria-label={theme.t('game.bldLegend')}>
        {CATS.map((cat) => (
          <span key={cat} className={`isl-catpill cat-${cat}`}>
            <i />
            {bldCatShort(theme, cat)}
          </span>
        ))}
        <span className="isl-catlegend-tx">{theme.t('game.bldLegend')}</span>
      </div>
      <div className="supply-grid">
        {BUILDING_IDS.map((id) => {
          const rem = g.buildingSupply[id] ?? 0;
          const owned = me.buildings.some((b) => b.id === id);
          const cat = BUILDINGS[id].cat;
          return (
            <button
              key={id}
              type="button"
              className={`isl-bldcard cat-${cat} sup-card ${rem === 0 ? 'soldout' : ''} ${owned ? 'owned' : ''}`}
              onClick={() => onOpenBuilding(id)}
              title={buildingLabel(theme, id)}
              data-building={id}
              data-cat={cat}
            >
              <Raw html={Art.buildingIcon(id, 26)} />
              <i className={`isl-bldcat-pill cat-${cat}`}>{bldCatShort(theme, cat)}</i>
              <span className="sup-name">{buildingShort(theme, id)}</span>
              <span className="sup-count">{rem === 0 ? theme.t('game.soldOut') : `×${rem}`}</span>
              {owned ? (
                <i className="own-dot">
                  <Raw html={Art.icon('check', 9)} />
                </i>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- goods panel */

function previewSellPrice(theme: ThemeApi, g: IslandPlayerView, me: IslandPlayerViewEntry, good: GoodId): number {
  let p = goodBasePrice(good);
  const rs = g.roleState as unknown as { chooserId?: string } | null;
  if (g.phase === 'TRADER' && rs && rs.chooserId === me.id) p += 1;
  if (me.buildings.some((b) => b.id === 'bld_small_market' && b.colonists >= 1)) p += SMALL_MARKET_BONUS;
  if (me.buildings.some((b) => b.id === 'bld_large_market' && b.colonists >= 1)) p += LARGE_MARKET_BONUS;
  return p;
}

export function GoodsPanel({
  theme,
  g,
  me,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
}) {
  const thFull = g.tradingHouse.length >= TRADING_HOUSE_CAPACITY;
  const ws = wharfStatus(theme, g, me);
  return (
    <div className="isl-goods-panel" data-panel="goods">
      <SecHead title={term(theme, 'supply')} />
      <div className="supply-chips">
        {GOOD_IDS.map((gid) => (
          <span key={gid} className={`sup-chip good-${gid}`}>
            <Raw html={Art.goodIcon(gid, 18)} />
            <em>{goodShort(theme, gid)}</em>
            <b>{g.goodsSupply[gid] ?? 0}</b>
          </span>
        ))}
      </div>

      <SecHead
        title={term(theme, 'goods')}
        right={
          <span className="pill">
            <Raw html={Art.miscIcon('coin', 12)} />
            <b>{me.doubloons}</b>&nbsp; <Raw html={Art.miscIcon('star', 12)} />
            <b>{me.vp}</b>
          </span>
        }
      />
      <div className="goods-row">
        {GOOD_IDS.map((gid) => (
          <div key={gid} className={`good-card good-${gid}`}>
            <span className="gc-ic">
              <Raw html={Art.goodIcon(gid, 34)} />
            </span>
            <span className="gc-name">{goodShort(theme, gid)}</span>
            <span className="gc-count">×{me.goods[gid] ?? 0}</span>
          </div>
        ))}
      </div>

      <SecHead
        title={term(theme, 'tradingHouse')}
        right={
          <span className={`pill ${thFull ? 'full' : ''}`}>
            {`${g.tradingHouse.length}/${TRADING_HOUSE_CAPACITY}`}
          </span>
        }
      />
      <div className="th-row">
        {Array.from({ length: TRADING_HOUSE_CAPACITY }, (_, i) => {
          const gid = g.tradingHouse[i];
          return gid ? (
            <div key={i} className={`th-slot filled good-${gid}`}>
              <Raw html={Art.goodIcon(gid, 26)} />
              <small>{goodShort(theme, gid)}</small>
            </div>
          ) : (
            <div key={i} className="th-slot empty">
              <Raw html={Art.miscIcon('emptySlot', 22)} />
            </div>
          );
        })}
      </div>

      <SecHead title={term(theme, 'cargoShip')} right={<span className="pill">{g.ships.length}</span>} />
      <div className="ships-row">
        {g.ships.map((s, i) => {
          const kind = shipKindGood(s.kind);
          return (
            <div key={i} className={`ship-card ${kind ? 'loaded' : ''} ${s.count === s.capacity ? 'full' : ''}`}>
              <div className="sc-top">
                <Raw html={Art.shipIcon('cargo', 46)} />
                <span className="sc-title">{`${term(theme, 'cargoShip')} ${i + 1}`}</span>
                <b className="sc-count">{`${s.count}/${s.capacity}`}</b>
              </div>
              <div className="sc-pips">
                {Array.from({ length: s.capacity }, (_, j) => (
                  <i key={j} className={`pip ${j < s.count ? 'on' : ''}`} />
                ))}
              </div>
              <div className="sc-kind">
                {kind ? (
                  <>
                    <Raw html={Art.goodIcon(kind, 16)} />
                    <span>{goodShort(theme, kind)}</span>
                  </>
                ) : (
                  <span className="sc-empty">
                    <Raw html={Art.miscIcon('emptySlot', 14)} />
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {ws.owned ? (
        <>
          <SecHead
            title={buildingLabel(theme, 'bld_wharf')}
            right={<span className="pill">{theme.t('game.wharfOnce')}</span>}
          />
          <div className={`isl-wharfslot ${ws.tone}`} data-wharf={ws.tone}>
            <span className="isl-wharfslot-ic">
              <Raw html={Art.shipIcon('wharf', 30)} />
            </span>
            <span className="isl-wharfslot-tx">
              {ws.cargo ? <Raw html={Art.goodIcon(ws.cargo.good, 18)} /> : null}
              <b>{ws.text}</b>
            </span>
          </div>
        </>
      ) : null}

      <SecHead
        title={theme.t('goods.market')}
        right={
          <span className="pill">
            <Raw html={Art.miscIcon('coin', 12)} />
            {term(theme, 'doubloon')}
          </span>
        }
      />
      <div className="price-list">
        {GOOD_IDS.map((gid) => {
          const base = goodBasePrice(gid);
          const cur = previewSellPrice(theme, g, me, gid);
          return (
            <div key={gid} className={`price-row good-${gid}`}>
              <Raw html={Art.goodIcon(gid, 24)} />
              <span className="pr-name">{goodShort(theme, gid)}</span>
              <span className="pr-base">
                <Raw html={Art.miscIcon('coin', 12)} />
                <b>{base}</b>
              </span>
              <span className="pr-arrow">→</span>
              <span className={`pr-cur ${cur > base ? 'up' : ''}`}>
                <Raw html={Art.miscIcon('coin', 12)} />
                <b>{cur}</b>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- supply bar (Gate 7) */

export function SupplyBar({ theme, g }: { theme: ThemeApi; g: IslandPlayerView }) {
  const n = g.players.length;
  const colLow = g.colonistSupply <= n * 2;
  const vpLow = g.vpPool <= 10;
  return (
    <div className="isl-supplybar" data-supplybar="1">
      <span className={`isl-supbar-chip${colLow ? ' low' : ''}`} data-sup="colonists">
        <Raw html={Art.miscIcon('colonist', 14)} />
        <b>{theme.t('game.colonistSupply', { n: g.colonistSupply })}</b>
      </span>
      <span className="isl-supbar-chip" data-sup="ship">
        <Raw html={Art.shipIcon('colonist', 18)} />
        <b>{theme.t('game.colonistShip', { n: g.colonistShip })}</b>
      </span>
      <span className={`isl-supbar-chip${vpLow ? ' low' : ''}`} data-sup="vp">
        <Raw html={Art.miscIcon('star', 14)} />
        <b>{theme.t('game.vpPool', { n: g.vpPool })}</b>
      </span>
      {g.endTriggered ? (
        <span className="isl-endflag" data-endflag="1">
          {theme.t('game.endTriggered')}
        </span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------- dock */

export interface DockButton {
  label: string;
  icon?: string;
  disabled?: boolean;
  waiting?: boolean;
  confirm?: boolean;
  onClick: () => void;
}

export function CornerLeft({ theme, onRules }: { theme: ThemeApi; onRules: () => void }) {
  return (
    <span className="ab-corner">
      <button
        type="button"
        className="ab-side gear"
        onClick={onRules}
        aria-label={theme.t('sheet.rules')}
        title={theme.t('sheet.rules')}
      >
        <Raw html={Art.icon('gear', 22)} />
      </button>
      <i className="ab-cap">{theme.t('sheet.rules')}</i>
    </span>
  );
}

export function CornerRight({ theme, onLog }: { theme: ThemeApi; onLog: () => void }) {
  return (
    <span className="ab-corner">
      <button
        type="button"
        className="ab-side swirl"
        onClick={onLog}
        aria-label={theme.t('sheet.log')}
        title={theme.t('sheet.log')}
      >
        <Raw html={Art.icon('swirl', 22)} />
      </button>
      <i className="ab-cap">{theme.t('sheet.log')}</i>
    </span>
  );
}

export function CornerButtons({
  theme,
  onRules,
  onLog,
}: {
  theme: ThemeApi;
  onRules: () => void;
  onLog: () => void;
}) {
  return (
    <>
      <CornerLeft theme={theme} onRules={onRules} />
      <CornerRight theme={theme} onLog={onLog} />
    </>
  );
}

export function ActionButtons({
  theme,
  main,
  secondary,
}: {
  theme: ThemeApi;
  main: DockButton | null;
  secondary: DockButton | null;
}) {
  return (
    <div className="ab-actions">
      {main ? (
        main.waiting ? (
          <button
            type="button"
            className="btn-primary"
            disabled
            title={main.label}
            aria-label={main.label}
            data-act="main"
          >
            <span className="btn-ic">
              <Raw html={Art.icon('shipMini', 23)} />
            </span>
            <span className="btn-tx">{main.label}</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            disabled={!!main.disabled}
            onClick={main.onClick}
            title={main.label}
            aria-label={main.label}
            data-act="main"
          >
            <span className="btn-ic">
              <Raw html={Art.icon('shipMini', 23)} />
            </span>
            <span className="btn-tx">{main.label}</span>
          </button>
        )
      ) : null}
      {secondary ? (
        <button
          type="button"
          className={`btn-secondary ${secondary.confirm ? 'confirm' : ''}`}
          disabled={!!secondary.disabled}
          onClick={secondary.onClick}
          title={secondary.label}
          aria-label={secondary.label}
          data-act="secondary"
        >
          <span className="btn-ic">
            <Raw html={Art.icon('cup', 19)} />
          </span>
          <span className="btn-tx">{secondary.label}</span>
        </button>
      ) : null}
    </div>
  );
}

export function Dock({
  theme,
  main,
  secondary,
  onRules,
  onLog,
}: {
  theme: ThemeApi;
  main: DockButton | null;
  secondary: DockButton | null;
  onRules: () => void;
  onLog: () => void;
}) {
  return (
    <footer className="actionbar">
      <CornerButtons theme={theme} onRules={onRules} onLog={onLog} />
      <ActionButtons theme={theme} main={main} secondary={secondary} />
    </footer>
  );
}

export { CityCells as TownGrid };
export type { CSSProperties };
