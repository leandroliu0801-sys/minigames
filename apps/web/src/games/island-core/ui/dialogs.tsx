import type { ReactNode } from 'react';
import type { ThemeApi } from '../../../theme/ThemeContext';
import {
  BUILDINGS,
  CITY_SPACES,
  GOOD_IDS,
  ISLAND_SPACES,
  PLANTATION_IDS,
  ROLE_IDS,
  buildingSupplyCount,
  type BuildingId,
  type GoodId,
  type IslandPlayerView,
  type IslandPlayerViewEntry,
  type IslandTileId,
  type RoleId,
} from '@boardgame/island-core';
import { Art } from './artTheme';
import {
  type EndRisk,
  type MayorAlloc,
  allocToAction,
  allocTotal,
  bldCatLabel,
  bldCatShort,
  buildingCap,
  buildingCost,
  buildingDesc,
  buildingLabel,
  buildingShort,
  endRiskText,
  endRisks,
  formatLog,
  goodLabel,
  goodShort,
  loadKeyOf,
  playerName,
  roleDesc,
  roleLabel,
  storePreview,
  term,
  tileLabel,
  tileShort,
  wharfStatus,
} from './helpers';
import { Raw, WarnIcon, filledTiles } from './parts';

/* --------------------------------------------------------------- shell */

function Sheet({
  theme,
  title,
  onClose,
  children,
  footer,
  tall,
  kind,
  drawer,
}: {
  theme: ThemeApi;
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
  wide?: boolean;
  kind?: string;
  drawer?: boolean;
}) {
  return (
    <>
      <div className="mask" onClick={onClose} />
      <section
        className={`sheet ${drawer ? 'drawer' : 'panel'} ${tall ? 'tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-sheet={kind ?? ''}
      >
        <div className="sheet-head">
          <span className="sheet-grip" />
          <span className="sheet-paw left">
            <Raw html={Art.miscIcon('paw', 15)} />
          </span>
          <b className="sheet-title">{title}</b>
          <span className="sheet-paw right">
            <Raw html={Art.miscIcon('paw', 15)} />
          </span>
          <button type="button" className="sheet-x" onClick={onClose} aria-label="close">
            <Raw html={Art.icon('close', 14)} />
          </button>
          <span className="sheet-mascot" aria-hidden="true">
            <Raw html={Art.mascot(56)} />
          </span>
        </div>
        <div className="sheet-body">{children}</div>
        {footer}
      </section>
    </>
  );
}

export { Sheet };

export interface DrawerProps {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
  onClose: () => void;
  footer?: ReactNode;
  onToast?: (text: string) => void;
}

function selTag(theme: ThemeApi) {
  return (
    <i className="sel-tag">
      <Raw html={Art.icon('check', 9)} />
      {theme.t('game.picked')}
    </i>
  );
}

function listSep(theme: ThemeApi): string {
  return theme.raw('log.listSep') ?? '、';
}

/* ------------------------------------------------------------ role drawer */

export function RoleDrawer({
  theme,
  g,
  me,
  selected,
  onSelect,
  onToast,
  onClose,
  footer,
}: DrawerProps & {
  selected: RoleId | null;
  onSelect: (r: RoleId) => void;
}) {
  const n = g.players.length;
  const picked = g.picksThisRound[me.id] ?? 0;
  const takenList =
    ROLE_IDS.filter((r) => g.roles[r].selectedBy !== null)
      .map((r) => `${roleLabel(theme, r)}（${playerName(g, g.roles[r].selectedBy as string, theme.t('game.you'))}）`)
      .join(listSep(theme)) || theme.t('log.none');
  const offRoles = ROLE_IDS.filter((r) => !g.roles[r].inPlay);
  return (
    <Sheet
      theme={theme}
      kind="role_select"
      title={theme.t('drawer.role_select')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">{theme.t('game.quota', { picked, quota: g.roleQuota })}</span>
        <span className="pill">
          <Raw html={Art.miscIcon('coin', 12)} />
          {term(theme, 'doubloon')} <b>{me.doubloons}</b>
        </span>
        {offRoles.length > 0 ? (
          <span
            className="pill warn"
            title={theme.t('game.roleOffDesc', { n })}
            onClick={() =>
              onToast?.(
                theme.t('game.roleOffToast', { n, role: offRoles.map((r) => roleLabel(theme, r)).join(listSep(theme)) }),
              )
            }
          >
            <Raw html={Art.icon('lock', 11)} />
            {theme.t('game.roleOffPill', { n, role: offRoles.map((r) => roleLabel(theme, r)).join(listSep(theme)) })}
          </span>
        ) : null}
      </div>
      <div className="taken-line">{theme.t('game.rolesTaken', { list: takenList })}</div>
      <div className="rcard-grid">
        {ROLE_IDS.map((role) => {
          const card = g.roles[role];
          const isIn = card.inPlay;
          const selectable = isIn && card.selectedBy === null && g.hints.selectableRoles.includes(role);
          const sel = card.selectedBy ? playerName(g, card.selectedBy, theme.t('game.you')) : null;
          const taken = card.doubloons + (role === 'role_prospector' ? 1 : 0);
          const desc = isIn ? roleDesc(theme, role) : theme.t('game.roleOffDesc', { n });
          const isSel = selected === role;
          return (
            <button
              key={role}
              type="button"
              data-role-pick={role}
              className={`rcard r-${role} ${selectable ? 'ok' : ''} ${isSel ? 'sel' : ''} ${isIn ? '' : 'off'} ${sel ? 'taken' : ''}`}
              disabled={isIn && !selectable}
              aria-disabled={isIn ? undefined : true}
              title={isIn ? undefined : theme.t('game.roleOffDesc', { n })}
              onClick={() => {
                if (selectable) onSelect(role);
                else if (!isIn) onToast?.(theme.t('game.roleOffToast', { n, role: roleLabel(theme, role) }));
                else if (card.selectedBy) onToast?.(theme.t('err.ROLE_ALREADY_TAKEN'));
                else onToast?.(theme.t('err.ROLE_NOT_AVAILABLE'));
              }}
            >
              <span className="rc-top">
                <span className="rc-ic">
                  <Raw html={Art.roleIcon(role, 38)} />
                </span>
                <span className="rc-coin">
                  <Raw html={Art.miscIcon('coin', 12)} />
                  <b>+{taken}</b>
                </span>
              </span>
              {isSel ? selTag(theme) : null}
              <span className="rc-name">{roleLabel(theme, role)}</span>
              <span className={`rc-desc ${isIn ? '' : 'off-desc'}`}>{desc}</span>
              {sel ? <span className="rc-tag">{sel}</span> : null}
              {!isIn ? (
                <span className="rc-off">
                  <Raw html={Art.icon('lock', 11)} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/* --------------------------------------------------------- settler drawer */

export function SettlerDrawer({
  theme,
  g,
  me,
  selectedTile,
  onSelectTile,
  onClose,
  footer,
}: DrawerProps & {
  selectedTile: IslandTileId | null;
  onSelectTile: (t: IslandTileId) => void;
}) {
  if (g.phase === 'SETTLER_HACIENDA') {
    return (
      <Sheet
        theme={theme}
        kind="settler"
        title={theme.t('drawer.settler')}
        onClose={onClose}
        footer={footer}
        drawer
      >
        <div className="drawer-pills">
          <span className="pill">{theme.t('game.islandSpaces', { n: me.islandFilled })}</span>
          <span className="pill">{theme.t('game.deck', { n: g.deckCount })}</span>
          <span className="pill">{theme.t('game.discard', { n: g.discardCount })}</span>
        </div>
        <div className="hint-banner">
          <Raw html={Art.miscIcon('deckBack', 15)} />
          <span>{theme.t('game.haciendaHint')}</span>
        </div>
        <div className="hacienda-card">
          <span className="hc-icon">
            <Raw html={Art.buildingIcon('bld_hacienda', 58)} />
          </span>
          <span className="hc-text">
            <b>{buildingLabel(theme, 'bld_hacienda')}</b>
            <small>{buildingDesc(theme, 'bld_hacienda')}</small>
          </span>
        </div>
        <div className="drawer-note">
          <Raw html={Art.miscIcon('colonist', 13)} />
          {term(theme, 'sanJuan')} <b>{me.sanJuan}</b> · {term(theme, 'colonist')} <b>{me.totalColonists}</b>
        </div>
      </Sheet>
    );
  }
  const options = g.hints.settler.pickOptions;
  const current = selectedTile && options.includes(selectedTile) ? selectedTile : null;
  const kinds: IslandTileId[] = [];
  g.faceup.forEach((t) => {
    if (!kinds.includes(t)) kinds.push(t);
  });
  const countOf = (tile: IslandTileId) => g.faceup.filter((x) => x === tile).length;
  const check = (
    <i className="pick-check">
      <Raw html={Art.icon('check', 9)} />
      {theme.t('game.picked')}
    </i>
  );
  return (
    <Sheet
      theme={theme}
      kind="settler"
      title={theme.t('drawer.settler')}
      onClose={onClose}
      footer={footer}
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">{theme.t('game.islandSpaces', { n: me.islandFilled })}</span>
        <span className="pill">{theme.t('game.quarrySupply', { n: g.quarrySupply })}</span>
        <span className="pill">
          {term(theme, 'colonist')} <b>{me.totalColonists}</b>
        </span>
      </div>
      {current ? (
        <div className="hint-banner picked">
          <Raw html={Art.miscIcon('check', 13)} />
          <span>{theme.t('game.settlerSelected', { tile: tileLabel(theme, current) })}</span>
        </div>
      ) : (
        <div className="hint-banner">
          <Raw html={Art.miscIcon('paw', 15)} />
          <span>{theme.t('game.settlerHint')}</span>
        </div>
      )}
      <div className={`pick-grid ${current ? 'has-sel' : ''}`}>
        {kinds.map((tile) => {
          const ok = options.includes(tile);
          const on = current === tile;
          const n = countOf(tile);
          return (
            <button
              key={tile}
              type="button"
              className={`pick-card tk-${tile} ${ok ? 'ok' : ''} ${on ? 'sel' : ''}`}
              disabled={!ok}
              aria-pressed={on}
              title={`${tileLabel(theme, tile)}${n > 1 ? ' ×' + n : ''}`}
              onClick={() => ok && onSelectTile(tile)}
              data-pick={tile}
            >
              {on ? check : null}
              {n > 1 ? <i className="pick-n">×{n}</i> : null}
              <Raw html={Art.tileIcon(tile, 38)} />
              <span>{tileShort(theme, tile)}</span>
              <small>{tileLabel(theme, tile)}</small>
            </button>
          );
        })}
        {g.quarrySupply > 0 ? (
          <button
            type="button"
            className={`pick-card tk-quarry ${options.includes('quarry') ? 'ok' : ''} ${current === 'quarry' ? 'sel' : ''}`}
            disabled={!options.includes('quarry')}
            aria-pressed={current === 'quarry'}
            title={tileLabel(theme, 'quarry')}
            onClick={() => options.includes('quarry') && onSelectTile('quarry')}
            data-pick="quarry"
          >
            {current === 'quarry' ? check : null}
            <Raw html={Art.tileIcon('quarry', 38)} />
            <span>{tileShort(theme, 'quarry')}</span>
            <small>×{g.quarrySupply}</small>
          </button>
        ) : null}
        {kinds.length === 0 && g.quarrySupply === 0 ? (
          <div className="empty-note">
            <Raw html={Art.miscIcon('emptySlot', 28)} />
          </div>
        ) : null}
      </div>
      {g.faceup.length === 0 && g.quarrySupply === 0 ? (
        <div className="empty-note">{theme.t('log.none')}</div>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------------------------- mayor drawers */

export function MayorTakeDrawer({ theme, g, me, onClose, footer }: DrawerProps) {
  const rs = g.roleState as unknown as { passed?: string[] } | null;
  const passed = (rs?.passed ?? [])
    .map((id) => (
      <span key={id} className="pill muted">
        {playerName(g, id, theme.t('game.you'))}
      </span>
    ));
  return (
    <Sheet
      theme={theme}
      kind="mayor_take"
      title={theme.t('drawer.mayor_take')}
      onClose={onClose}
      footer={footer}
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">
          <Raw html={Art.shipIcon('colonist', 26)} />
          {theme.t('game.colonistShip', { n: g.colonistShip })}
        </span>
        <span className="pill">
          <Raw html={Art.miscIcon('colonist', 13)} />
          {theme.t('game.colonistSupply', { n: g.colonistSupply })}
        </span>
        <span className="pill">
          {term(theme, 'sanJuan')} <b>{me.sanJuan}</b>
        </span>
      </div>
      <div className="hint-banner">
        <Raw html={Art.miscIcon('colonist', 15)} />
        <span>
          {term(theme, 'colonist')} · {term(theme, 'island')}
        </span>
      </div>
      <div className="mayor-visual">
        <div className="mv-ship">
          <Raw html={Art.shipIcon('colonist', 92)} />
          <span className="mv-badge">{g.colonistShip}</span>
        </div>
        <div className="mv-arrow">
          <Raw html={Art.icon('chev', 18)} />
        </div>
        <div className={`mv-me pseat-${me.seat}`}>
          <Raw html={Art.catFace(me.seat, 42)} />
          <span>{me.nickname}</span>
        </div>
      </div>
      {passed.length > 0 ? <div className="drawer-note">{passed}</div> : null}
    </Sheet>
  );
}

export function MayorPlaceDrawer({
  theme,
  g,
  me,
  alloc,
  onChange,
  onClose,
  footer,
}: DrawerProps & {
  alloc: MayorAlloc;
  onChange: (next: MayorAlloc) => void;
}) {
  const hints = g.hints.mayor;
  const total = allocTotal(alloc);
  const must = hints.mustPlace;
  const sanJuan = Math.max(0, hints.totalColonists - total);
  const colonistsRisk =
    total === must && endRisks(g, me, allocToAction(alloc)).some((r) => r.kind === 'colonists');
  const stepP = (field: keyof typeof alloc.plantations, delta: number) => {
    const cur = alloc.plantations[field] ?? 0;
    const cap = me.island.plantations[field] ?? 0;
    const next = Math.max(0, Math.min(cap, cur + delta));
    if (delta > 0 && total >= must) return;
    onChange({ ...alloc, plantations: { ...alloc.plantations, [field]: next } });
  };
  const stepQuarry = (delta: number) => {
    const next = Math.max(0, Math.min(me.island.quarries ?? 0, alloc.quarries + delta));
    if (delta > 0 && total >= must) return;
    onChange({ ...alloc, quarries: next });
  };
  const stepBld = (id: BuildingId, delta: number) => {
    const cur = alloc.buildings[id] ?? 0;
    const cap = buildingCap(id);
    const next = Math.max(0, Math.min(cap, cur + delta));
    if (delta > 0 && total >= must) return;
    onChange({ ...alloc, buildings: { ...alloc.buildings, [id]: next } });
  };
  const row = (
    key: string,
    label: string,
    icon: ReactNode,
    value: number,
    cap: number,
    dec: () => void,
    inc: () => void,
    attr: Record<string, string> = {},
  ) => (
    <div className="place-row" key={key} {...attr}>
      <span className="pr-ic">{icon}</span>
      <span className="pr-name">
        {label}
        <small>×{value}</small>
      </span>
      <span className="stepper">
        <button
          type="button"
          className={`stp ${value <= 0 ? 'dim' : ''}`}
          data-step="-1"
          disabled={value <= 0}
          onClick={dec}
          aria-label="minus"
        >
          <Raw html={Art.icon('minus', 12)} />
        </button>
        <b className="stp-val">{value}</b>
        <button
          type="button"
          className={`stp ${value >= cap || total >= must ? 'dim' : ''}`}
          data-step="1"
          disabled={value >= cap || total >= must}
          onClick={inc}
          aria-label="plus"
        >
          <Raw html={Art.icon('plus', 12)} />
        </button>
      </span>
    </div>
  );
  return (
    <Sheet
      theme={theme}
      kind="mayor_place"
      title={theme.t('drawer.mayor_place')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">
          {theme.t('game.mayorSummary', {
            total: hints.totalColonists,
            circles: hints.totalCircles,
            must,
          })}
        </span>
      </div>
      <div className={`place-progress ${total === must ? 'ok' : 'bad'}`}>
        <span>
          {term(theme, 'colonist')} {total} / {must}
        </span>
        <span>
          {term(theme, 'sanJuan')} {sanJuan}
        </span>
      </div>
      <div className="place-list">
        {PLANTATION_IDS.filter((t) => (me.island.plantations[t] ?? 0) > 0).map((t) =>
          row(
            `p-${t}`,
            tileShort(theme, t),
            <Raw html={Art.tileIcon(t, 26)} />,
            alloc.plantations[t] ?? 0,
            me.island.plantations[t] ?? 0,
            () => stepP(t, -1),
            () => stepP(t, 1),
            { 'data-alloc': `plant:${t}` },
          ),
        )}
        {(me.island.quarries ?? 0) > 0
          ? row(
              'quarry',
              tileShort(theme, 'quarry'),
              <Raw html={Art.tileIcon('quarry', 26)} />,
              alloc.quarries,
              me.island.quarries,
              () => stepQuarry(-1),
              () => stepQuarry(1),
              { 'data-alloc': 'quarry' },
            )
          : null}
        {me.buildings.map((b) =>
          row(
            `b-${b.id}`,
            buildingShort(theme, b.id),
            <Raw html={Art.buildingIcon(b.id, 26)} />,
            alloc.buildings[b.id] ?? 0,
            buildingCap(b.id),
            () => stepBld(b.id, -1),
            () => stepBld(b.id, 1),
            { 'data-alloc': `bld:${b.id}` },
          ),
        )}
        {PLANTATION_IDS.every((t) => (me.island.plantations[t] ?? 0) <= 0) &&
        (me.island.quarries ?? 0) <= 0 &&
        me.buildings.length === 0 ? (
          <div className="empty-note">
            <Raw html={Art.miscIcon('emptySlot', 28)} />
          </div>
        ) : null}
      </div>
      {total !== must ? <div className="drawer-err">{theme.t('err.INVALID_PLACEMENT')}</div> : null}
      {colonistsRisk ? (
        <div className="isl-endwarn" data-endwarn="colonists">
          <WarnIcon size={12} />
          <span>{theme.t('game.endWarnColonists')}</span>
        </div>
      ) : null}
    </Sheet>
  );
}

/* --------------------------------------------------------- builder drawer */

export function BuilderDrawer({
  theme,
  g,
  me,
  selected,
  onSelect,
  onClose,
  footer,
}: DrawerProps & {
  selected: BuildingId | null;
  onSelect: (id: BuildingId) => void;
}) {
  const list = g.hints.builder.buildable;
  const sel = selected ? list.find((x) => x.buildingId === selected) : undefined;
  const oneSpaceLeft = g.hints.builder.freeSpaces === 1;
  return (
    <Sheet
      theme={theme}
      kind="builder"
      title={theme.t('drawer.builder')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">
          <Raw html={Art.miscIcon('coin', 12)} />
          {term(theme, 'doubloon')} <b>{me.doubloons}</b>
        </span>
        <span className="pill">{theme.t('game.freeSpaces', { n: g.hints.builder.freeSpaces })}</span>
        <span className="pill">
          <Raw html={Art.miscIcon('star', 12)} />
          {term(theme, 'vp')} <b>{me.vp}</b>
        </span>
      </div>
      {oneSpaceLeft ? (
        <div className="hint-banner">
          <Raw html={Art.miscIcon('paw', 15)} />
          <span>{theme.t('game.oneSpaceHint')}</span>
        </div>
      ) : null}
      {list.length > 6 ? (
        <div className="scroll-hint" aria-hidden="true">
          <Raw html={Art.icon('chev', 11)} />
          <span>{theme.t('game.buildScroll', { n: list.length })}</span>
        </div>
      ) : null}
      <div className="bcard-list">
        {list.length === 0 ? (
          <div className="empty-note">{theme.t('log.none')}</div>
        ) : (
          list.map((it) => {
            const id = it.buildingId;
            const def = BUILDINGS[id];
            const isSel = selected === id;
            const endsCity = !g.endTriggered && me.citySpacesUsed + it.spaces === 12;
            return (
              <button
                key={id}
                type="button"
                className={`bcard ${isSel ? 'sel' : ''}`}
                onClick={() => onSelect(id)}
                data-build={id}
                data-cat={def.cat}
              >
                {isSel ? selTag(theme) : null}
                <span className="bc-ic">
                  <Raw html={Art.buildingIcon(id, 32)} />
                </span>
                <span className="bc-main">
                  <b>
                    <i className={`isl-bldcat-pill cat-${def.cat}`}>{bldCatShort(theme, def.cat)}</i>
                    <span className="bc-name-tx">{buildingLabel(theme, id)}</span>
                    {endsCity ? (
                      <i className="isl-endtag">
                        <WarnIcon size={9} />
                        {theme.t('game.endTag')}
                      </i>
                    ) : null}
                  </b>
                  <small>
                    {buildingShort(theme, id)} · {term(theme, 'building')}
                  </small>
                </span>
                <span className="bc-right">
                  <span className="bc-cost">
                    <Raw html={Art.miscIcon('coin', 12)} />
                    <b>{it.cost}</b>
                  </span>
                  <span className="bc-vp">
                    <Raw html={Art.miscIcon('star', 11)} />
                    {def.vp}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
      {sel ? (
        <div className="sel-detail sticky" data-sel-detail="builder">
          <div className="sd-head">
            <Raw html={Art.icon('check', 10)} />
            <b>{theme.t('game.buildPicked', { name: buildingLabel(theme, sel.buildingId) })}</b>
            <span className="sd-cost">
              <Raw html={Art.miscIcon('coin', 12)} />
              <b>{sel.cost}</b>
            </span>
          </div>
          <div className="sd-line">
            {theme.t('game.costBreak', {
              base: sel.baseCost,
              quarry: sel.quarryDiscount,
              privilege: sel.privilegeDiscount,
              cost: sel.cost,
            })}
          </div>
          <div className="sd-chips">
            <span className={`isl-catpill cat-${BUILDINGS[sel.buildingId].cat}`}>
              {bldCatLabel(theme, BUILDINGS[sel.buildingId].cat)}
            </span>
            <span className="pill">{theme.t('game.capacity', { n: BUILDINGS[sel.buildingId].cap })}</span>
            <span className="pill">
              <Raw html={Art.miscIcon('star', 12)} />
              {BUILDINGS[sel.buildingId].vp}
            </span>
            <span className="pill">
              {term(theme, 'city')} {BUILDINGS[sel.buildingId].spaces}/2
            </span>
          </div>
          <p className="sd-desc">{buildingDesc(theme, sel.buildingId)}</p>
          {!g.endTriggered && me.citySpacesUsed + sel.spaces === 12 ? (
            <div className="isl-endwarn" data-endwarn="city12">
              <WarnIcon size={12} />
              <span>{theme.t('game.endWarnCity')}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="drawer-note soft">{theme.t('game.buildHint')}</div>
      )}
    </Sheet>
  );
}

/* --------------------------------------------------- craftsman / trader */

export function CraftsmanDrawer({
  theme,
  g,
  me,
  selected,
  onSelect,
  onClose,
  footer,
}: DrawerProps & {
  selected: GoodId | null;
  onSelect: (good: GoodId) => void;
}) {
  const prod = g.hints.craftsman.production;
  const opts = g.hints.craftsman.privilegeOptions;
  const prodIds = GOOD_IDS.filter((gid) => prod[gid] && (prod[gid]!.raw > 0 || prod[gid]!.got > 0));
  return (
    <Sheet
      theme={theme}
      kind="craftsman"
      title={theme.t('drawer.craftsman')}
      onClose={onClose}
      footer={footer}
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">
          {term(theme, 'goods')} <b>{GOOD_IDS.reduce((a, gid) => a + (me.goods[gid] ?? 0), 0)}</b>
        </span>
        <span className="pill">{theme.t('game.vpPool', { n: g.vpPool })}</span>
      </div>
      <div className="prod-strip">
        {prodIds.length === 0 ? (
          <span className="drawer-note soft">{theme.t('log.none')}</span>
        ) : (
          prodIds.map((gid) => (
            <span key={gid} className={`prod-chip good-${gid}`}>
              <Raw html={Art.goodIcon(gid, 20)} />
              <span>{goodShort(theme, gid)}</span>
              <b>+{prod[gid]!.got}</b>
              <small>/{prod[gid]!.raw}</small>
            </span>
          ))
        )}
      </div>
      <div className="pick-grid goods">
        {opts.length === 0 ? (
          <div className="empty-note">{theme.t('log.none')}</div>
        ) : (
          opts.map((gid) => {
            const isSel = selected === gid;
            return (
              <button
                key={gid}
                type="button"
                data-good-pick={gid}
                className={`good-pick good-${gid} ${isSel ? 'sel' : ''}`}
                onClick={() => onSelect(gid)}
              >
                {isSel ? selTag(theme) : null}
                <span className="gp-ic">
                  <Raw html={Art.goodIcon(gid, 40)} />
                </span>
                <span className="gp-name">{goodLabel(theme, gid)}</span>
                <span className="gp-plus">+1</span>
              </button>
            );
          })
        )}
      </div>
    </Sheet>
  );
}

export function TraderDrawer({
  theme,
  g,
  me,
  selected,
  onSelect,
  onClose,
  footer,
}: DrawerProps & {
  selected: GoodId | null;
  onSelect: (good: GoodId) => void;
}) {
  const list = g.hints.trader.sellable;
  const sel = selected ? list.find((x) => x.good === selected) : undefined;
  const thFull = g.tradingHouse.length >= 4;
  return (
    <Sheet
      theme={theme}
      kind="trader"
      title={theme.t('drawer.trader')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className={`pill ${thFull ? 'full' : ''}`}>
          {term(theme, 'tradingHouse')} <b>{`${g.tradingHouse.length}/4`}</b>
        </span>
        <span className="pill">
          <Raw html={Art.miscIcon('coin', 12)} />
          {term(theme, 'doubloon')} <b>{me.doubloons}</b>
        </span>
      </div>
      <div className="hint-banner">
        <Raw html={Art.miscIcon('paw', 15)} />
        <span>{theme.t('game.traderHint')}</span>
      </div>
      <div className="trade-list">
        {list.length === 0 ? (
          <div className="empty-note">{theme.t('log.none')}</div>
        ) : (
          list.map((item) => {
            const isSel = selected === item.good;
            const dup = g.tradingHouse.includes(item.good);
            return (
              <button
                key={item.good}
                type="button"
                data-sell={item.good}
                className={`trade-card good-${item.good} ${isSel ? 'sel' : ''}`}
                onClick={() => onSelect(item.good)}
              >
                {isSel ? selTag(theme) : null}
                <span className="tc-ic">
                  <Raw html={Art.goodIcon(item.good, 34)} />
                </span>
                <span className="tc-main">
                  <b>{goodLabel(theme, item.good)}</b>
                  <small>
                    {theme.t('game.priceBreak', {
                      base: item.basePrice,
                      market: item.marketBonus,
                      privilege: item.privileged ? 1 : 0,
                      price: item.price,
                    })}
                  </small>
                </span>
                <span className="tc-price">
                  <Raw html={Art.miscIcon('coin', 13)} />
                  <b>{item.price}</b>
                </span>
                {dup ? <i className="tc-dup">{theme.t('game.duplicateGood')}</i> : null}
              </button>
            );
          })
        )}
      </div>
      {sel ? (
        <div className="sel-detail">
          <div className="sd-line">
            {theme.t('game.priceBreak', {
              base: sel.basePrice,
              market: sel.marketBonus,
              privilege: sel.privileged ? 1 : 0,
              price: sel.price,
            })}
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

/* --------------------------------------------------------- captain drawers */

export function CaptainDrawer({
  theme,
  g,
  me,
  selectedKey,
  onSelect,
  onClose,
  footer,
}: DrawerProps & {
  selectedKey: string | null;
  onSelect: (key: string, opt: { kind: 'ship' | 'wharf'; good: GoodId; shipIndex?: number }) => void;
}) {
  const loads = g.hints.captain.loads;
  const ws = wharfStatus(theme, g, me);
  const rs = g.roleState as unknown as { chooserId?: string; firstLoadDone?: boolean } | null;
  const harbor = me.buildings.some((b) => b.id === 'bld_harbor' && b.colonists >= 1);
  const capBonusAvail = rs?.chooserId === g.youId && !rs?.firstLoadDone;
  const selOpt = selectedKey ? loads.find((opt, idx) => loadKeyOf(opt, idx) === selectedKey) : undefined;
  const selEmptiesPool = !!selOpt && !g.endTriggered && g.vpPool > 0 && selOpt.vp >= g.vpPool;
  const shipLoads = loads.map((opt, idx) => ({ opt, idx })).filter((x) => x.opt.kind === 'ship');
  const wharfLoads = loads.map((opt, idx) => ({ opt, idx })).filter((x) => x.opt.kind === 'wharf');
  const optBtn = ({ opt, idx }: { opt: (typeof loads)[number]; idx: number }) => {
    const key = loadKeyOf(opt, idx);
    const isSel = selectedKey === key;
    const endsPool = !g.endTriggered && g.vpPool > 0 && opt.vp >= g.vpPool;
    const ship = opt.kind === 'ship' ? g.ships[opt.shipIndex ?? 0] : null;
    return (
      <button
        key={key}
        type="button"
        data-load={key}
        className={`load-btn ${isSel ? 'sel' : ''} ${opt.kind}`}
        onClick={() => onSelect(key, { kind: opt.kind, good: opt.good, shipIndex: opt.shipIndex })}
      >
        {isSel ? selTag(theme) : null}
        {opt.kind === 'ship' ? (
          <span className="ob-ship">
            <Raw html={Art.shipIcon('cargo', 30)} />
            <small>
              <Raw html={Art.miscIcon('paw', 9)} />
              {(opt.shipIndex ?? 0) + 1} · {(ship?.count ?? 0) + opt.count}/{ship?.capacity ?? 0}
            </small>
          </span>
        ) : (
          <span className="ob-ship">
            <Raw html={Art.shipIcon('wharf', 30)} />
          </span>
        )}
        <span className="ob-main">
          <b>
            {theme.t('game.loadSummary', {
              count: opt.count,
              good: goodShort(theme, opt.good),
              vp: opt.vp,
            })}
          </b>
          <span className="ob-chips">
            {harbor ? <i className="ob-chip">{theme.t('game.harborBonus', { n: 1 })}</i> : null}
            {capBonusAvail ? <i className="ob-chip gold">{theme.t('game.captainBonus', { n: 1 })}</i> : null}
            {opt.kind === 'wharf' ? <i className="ob-chip warn">{theme.t('game.wharfOnce')}</i> : null}
            {endsPool ? (
              <i className="isl-endtag">
                <WarnIcon size={9} />
                {theme.t('game.endTag')}
              </i>
            ) : null}
          </span>
        </span>
        <span className="ob-vp">
          <Raw html={Art.miscIcon('star', 12)} />
          <b>+{opt.vp}</b>
        </span>
      </button>
    );
  };
  return (
    <Sheet
      theme={theme}
      kind="captain"
      title={theme.t('drawer.captain')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">
          {term(theme, 'goods')} <b>{GOOD_IDS.reduce((a, gid) => a + (me.goods[gid] ?? 0), 0)}</b>
        </span>
        {harbor ? (
          <span className="pill">
            {buildingShort(theme, 'bld_harbor')} {theme.t('game.harborBonus', { n: 1 })}
          </span>
        ) : null}
      </div>
      <div className="hint-banner">
        <Raw html={Art.miscIcon('paw', 15)} />
        <span>{theme.t('game.captainHint')}</span>
      </div>
      {ws.owned ? (
        <div className={`isl-wharfslot compact ${ws.tone}`} data-wharf={ws.tone}>
          <span className="isl-wharfslot-ic">
            <Raw html={Art.shipIcon('wharf', 26)} />
          </span>
          <span className="isl-wharfslot-tx">
            {ws.cargo ? <Raw html={Art.goodIcon(ws.cargo.good, 18)} /> : null}
            <b>{ws.text}</b>
          </span>
        </div>
      ) : null}
      <div className="held-row">
        {GOOD_IDS.filter((gid) => (me.goods[gid] ?? 0) > 0).length === 0 ? (
          <span className="drawer-note soft">{theme.t('log.none')}</span>
        ) : (
          GOOD_IDS.filter((gid) => (me.goods[gid] ?? 0) > 0).map((gid) => (
            <span key={gid} className={`held-chip good-${gid}`}>
              <Raw html={Art.goodIcon(gid, 18)} />
              <b>
                {goodShort(theme, gid)}×{me.goods[gid]}
              </b>
            </span>
          ))
        )}
      </div>
      <div className="load-list">
        {shipLoads.map(optBtn)}
        {wharfLoads.length > 0 ? (
          <>
            <div className="load-sep">
              <span>
                {term(theme, 'warehouse')}? · {buildingShort(theme, 'bld_wharf')}
              </span>
            </div>
            {wharfLoads.map(optBtn)}
          </>
        ) : null}
        {loads.length === 0 ? <div className="empty-note">{theme.t('log.none')}</div> : null}
      </div>
      {selEmptiesPool ? (
        <div className="isl-endwarn" data-endwarn="vp_pool">
          <WarnIcon size={12} />
          <span>{theme.t('game.endWarnVp', { n: g.vpPool })}</span>
        </div>
      ) : null}
    </Sheet>
  );
}

export function CaptainStoreDrawer({
  theme,
  g,
  me,
  keepKinds,
  windroseGood,
  onToggleKeep,
  onPickWindrose,
  onClose,
  footer,
}: DrawerProps & {
  keepKinds: GoodId[];
  windroseGood: GoodId | null;
  onToggleKeep: (g: GoodId) => void;
  onPickWindrose: (g: GoodId | null) => void;
}) {
  const slots = g.hints.captain.warehouseSlots;
  const preview = storePreview(theme, me, keepKinds, windroseGood, slots);
  const held = GOOD_IDS.filter((gid) => (me.goods[gid] ?? 0) > 0);
  const windOpts = held.filter((gid) => !keepKinds.includes(gid));
  return (
    <Sheet
      theme={theme}
      kind="captain_store"
      title={theme.t('drawer.captain_store')}
      onClose={onClose}
      footer={footer}
      tall
      drawer
    >
      <div className="drawer-pills">
        <span className="pill">{theme.t('game.storeSlots', { n: slots })}</span>
        <span className="pill">{theme.t('game.windrose')}</span>
      </div>
      <div className="hint-banner">
        <Raw html={Art.miscIcon('paw', 15)} />
        <span>{theme.t('game.storeHint')}</span>
      </div>
      <div className="store-sec-title">
        <Raw html={Art.miscIcon('warehouse', 15)} />
        {term(theme, 'warehouse')} <small>{`${keepKinds.length}/${slots}`}</small>
      </div>
      <div className="wh-row">
        {held.map((gid) => {
          const on = keepKinds.includes(gid);
          const blocked = !on && keepKinds.length >= slots;
          return (
            <button
              key={gid}
              type="button"
              data-keep={gid}
              className={`wh-btn good-${gid} ${on ? 'on' : ''} ${blocked ? 'blocked' : ''}`}
              disabled={blocked}
              onClick={() => onToggleKeep(gid)}
            >
              <Raw html={Art.goodIcon(gid, 26)} />
              <span>{goodShort(theme, gid)}</span>
              <b>×{me.goods[gid]}</b>
              <i className="wh-check">{on ? <Raw html={Art.icon('check', 10)} /> : null}</i>
            </button>
          );
        })}
      </div>
      <div className="store-sec-title">
        <Raw html={Art.miscIcon('windrose', 15)} />
        {theme.t('game.windrose')}
      </div>
      <div className="wr-row">
        {windOpts.length === 0 ? (
          <span className="drawer-note soft">{theme.t('log.none')}</span>
        ) : (
          windOpts.map((gid) => {
            const on = windroseGood === gid;
            return (
              <button
                key={gid}
                type="button"
                data-windrose={gid}
                className={`wr-btn good-${gid} ${on ? 'on' : ''}`}
                onClick={() => onPickWindrose(on ? null : gid)}
              >
                <Raw html={Art.goodIcon(gid, 22)} />
                <span>{goodShort(theme, gid)}</span>
                <b>1</b>
                <i className="wr-radio">{on ? <Raw html={Art.icon('check', 9)} /> : null}</i>
              </button>
            );
          })
        )}
      </div>
      <div className="store-preview">
        <div className="sp-title">
          {theme.t('game.returnsPreview', { kept: preview.kept, returned: preview.returned })}
        </div>
        <div className="pv-list">
          {held.map((gid) => {
            const n = me.goods[gid] ?? 0;
            const kept = keepKinds.includes(gid) ? n : windroseGood === gid ? 1 : 0;
            const back = n - kept;
            return (
              <div key={gid} className={`pv-row good-${gid}`}>
                <Raw html={Art.goodIcon(gid, 22)} />
                <span className="pv-name">{goodShort(theme, gid)}</span>
                <span className="pv-keep">
                  <Raw html={Art.miscIcon('emptySlot', 11)} /> {kept}
                </span>
                <span className="pv-back">
                  <Raw html={Art.miscIcon('emptySlot', 11)} /> {back}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {!preview.valid ? <div className="drawer-err">{theme.t('err.INVALID_STORAGE')}</div> : null}
    </Sheet>
  );
}

/* ------------------------------------------------------------ read-only */

export function RulesSheet({ theme, onClose }: { theme: ThemeApi; onClose: () => void }) {
  const rules = [1, 2, 3, 4, 5, 6];
  const title =
    (theme.manifest.vocabulary as unknown as { gameTitle?: string }).gameTitle ?? theme.t('sheet.rules');
  return (
    <Sheet theme={theme} kind="rules" title={theme.t('sheet.rules')} onClose={onClose} tall>
      <div className="rules-intro">
        <Raw html={Art.logo(34)} />
        <span>
          {title} · {theme.t('lobby.meta', { n: 3 })}
        </span>
      </div>
      <div className="rules-list">
        {rules.map((i) => (
          <div key={i} className="rule-row">
            <span className="rule-no">{i}</span>
            <p>{theme.t(`rules.${i}`)}</p>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

export function LogSheet({
  theme,
  g,
  events,
  onClose,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  events: Array<{ id: string; seq: number; event: { type: string; [k: string]: unknown } }>;
  onClose: () => void;
}) {
  const rows = events
    .slice(-40)
    .map((ev) => ({ id: ev.id, text: formatLog(theme, g, ev.event) }))
    .filter((x) => x.text);
  return (
    <Sheet theme={theme} kind="log" title={theme.t('sheet.log')} onClose={onClose} tall>
      {rows.length ? (
        <ul className="log-list">
          {rows.map((r) => (
            <li key={r.id}>{r.text}</li>
          ))}
        </ul>
      ) : (
        <div className="empty-note">{theme.t('log.none')}</div>
      )}
    </Sheet>
  );
}

export function PlayerSheet({
  theme,
  g,
  p,
  onClose,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  p: IslandPlayerViewEntry;
  onClose: () => void;
}) {
  const you = p.id === g.youId;
  const vpShown = you || g.phase === 'GAME_OVER' ? p.vp : theme.t('game.vp_hidden');
  const ws = wharfStatus(theme, g, p);
  const stat = (label: string, value: ReactNode) => (
    <div className="pd-stat">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
  const filled = filledTiles(p);
  const islCells: ReactNode[] = [];
  for (let i = 0; i < ISLAND_SPACES; i += 1) {
    const f = filled[i];
    if (f) {
      const lbl = tileLabel(theme, f.tile) + (f.staffed ? ' · ' + term(theme, 'colonist') : '');
      islCells.push(
        <div
          key={`t-${i}`}
          className={`pv-tile tk-${f.tile} ${f.staffed ? 'is-staffed' : ''}`}
          title={lbl}
          aria-label={lbl}
        >
          <span className="pv-tile-ic">
            <Raw html={Art.tileIcon(f.tile, 30)} />
          </span>
          <span className="pv-tile-name">{tileShort(theme, f.tile)}</span>
          {f.staffed ? (
            <i className="pv-col" aria-hidden="true">
              <Raw html={Art.catFace(p.seat, 12)} />
            </i>
          ) : null}
        </div>,
      );
    } else {
      islCells.push(
        <div key={`e-${i}`} className="pv-tile empty" aria-hidden="true">
          <span className="pv-empty">
            <Raw html={Art.miscIcon('emptySlot', 16)} />
          </span>
        </div>,
      );
    }
  }
  const cityCells: ReactNode[] = [];
  p.buildings.forEach((b) => {
    const def = BUILDINGS[b.id];
    const cols = Array.from({ length: def.cap }, (_, i) =>
      i < b.colonists ? (
        <i key={i} className="ccol on" aria-hidden="true">
          <Raw html={Art.catFace(p.seat, 12)} />
        </i>
      ) : (
        <i key={i} className="ccol" />
      ),
    );
    const lbl = `${buildingLabel(theme, b.id)} · ${theme.t('game.capacity', { n: def.cap })} ${b.colonists}/${def.cap}${b.colonists === 0 ? ' · ' + theme.t('game.unoccupied') : ''}`;
    cityCells.push(
      <div
        key={`b-${b.id}`}
        className={`pv-bld ${def.cat} span-${def.spaces} ${b.colonists > 0 ? 'occ' : ''}`}
        title={lbl}
        aria-label={lbl}
      >
        <span className="pv-bld-ic">
          <Raw html={Art.buildingIcon(b.id, 30)} />
        </span>
        <span className="pv-bld-name">{buildingShort(theme, b.id)}</span>
        <span className="pv-bld-foot">
          <span className="pv-cols">{cols}</span>
          <span className="pv-vp">
            <Raw html={Art.miscIcon('star', 9)} />
            {def.vp}
          </span>
        </span>
      </div>,
    );
  });
  for (let i = p.citySpacesUsed; i < CITY_SPACES; i += 1) {
    cityCells.push(
      <div key={`e-${i}`} className="pv-bld empty" aria-hidden="true">
        <span className="pv-empty">
          <Raw html={Art.miscIcon('emptySlot', 16)} />
        </span>
      </div>,
    );
  }
  const roleHeld = ROLE_IDS.filter((r) => g.roles[r].selectedBy === p.id);
  const goodsHeld = GOOD_IDS.filter((gid) => (p.goods[gid] ?? 0) > 0);
  return (
    <Sheet
      theme={theme}
      kind="player"
      title={`${theme.t('sheet.player')} · ${p.nickname}`}
      onClose={onClose}
      tall
    >
      <div className={`pd-head pseat-${p.seat}`}>
        <Raw html={Art.catFace(p.seat, 54)} />
        <div className="pd-id">
          <b>
            {p.nickname}
            {you ? <i className="tag you">{theme.t('game.you')}</i> : null}
          </b>
          <small>
            {term(theme, 'island')} {term(theme, 'city')} ·{' '}
            {p.id === g.governorId ? term(theme, 'governor') : term(theme, 'role')}
          </small>
        </div>
      </div>
      <div className="pd-stats">
        {stat(
          term(theme, 'doubloon'),
          <>
            <span className="ic">
              <Raw html={Art.miscIcon('coin', 13)} />
            </span>
            {p.doubloons}
          </>,
        )}
        {stat(
          term(theme, 'vp'),
          <>
            <span className="ic">
              <Raw html={Art.miscIcon('star', 13)} />
            </span>
            {vpShown}
          </>,
        )}
        {stat(term(theme, 'island'), `${p.islandFilled}/12`)}
        {stat(term(theme, 'city'), `${p.citySpacesUsed}/12`)}
        {stat(term(theme, 'colonist'), p.totalColonists)}
        {stat(term(theme, 'sanJuan'), p.sanJuan)}
        {stat(term(theme, 'goods'), GOOD_IDS.reduce((a, gid) => a + (p.goods[gid] ?? 0), 0))}
        {stat(term(theme, 'building'), p.buildings.length)}
      </div>
      {ws.owned ? (
        <div className={`isl-wharfslot compact ${ws.tone}`} data-wharf={ws.tone}>
          <span className="isl-wharfslot-ic">
            <Raw html={Art.shipIcon('wharf', 26)} />
          </span>
          <span className="isl-wharfslot-tx">
            {ws.cargo ? <Raw html={Art.goodIcon(ws.cargo.good, 18)} /> : null}
            <b>{`${buildingLabel(theme, 'bld_wharf')} · ${ws.text}`}</b>
          </span>
        </div>
      ) : null}
      <div className="pv-sec pv-goods">
        <h4>
          {term(theme, 'goods')}
          <span className="pill">{GOOD_IDS.reduce((a, gid) => a + (p.goods[gid] ?? 0), 0)}</span>
        </h4>
        <div className="held-row">
          {goodsHeld.length === 0 ? (
            <span className="soft">{theme.t('log.none')}</span>
          ) : (
            goodsHeld.map((gid) => (
              <span key={gid} className={`held-chip good-${gid}`}>
                <Raw html={Art.goodIcon(gid, 18)} />
                <b>
                  {goodLabel(theme, gid)} ×{p.goods[gid]}
                </b>
              </span>
            ))
          )}
        </div>
      </div>
      <div className="pv-sec">
        <h4>
          {term(theme, 'island')}
          <span className="pill">{`${p.islandFilled}/12`}</span>
        </h4>
        <div className="pv-grid pv-island">{islCells}</div>
      </div>
      <div className="pv-sec">
        <h4>
          {term(theme, 'city')}
          <span className="pill">{`${p.citySpacesUsed}/12`}</span>
        </h4>
        <div className="pv-grid pv-city">{cityCells}</div>
      </div>
      {roleHeld.length > 0 ? (
        <div className="pv-sec">
          <h4>{term(theme, 'role')}</h4>
          <div className="drawer-pills">
            {roleHeld.map((r) => (
              <span key={r} className="pill">
                {roleLabel(theme, r)}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

export function BuildingSheet({
  theme,
  g,
  id,
  onClose,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
  id: BuildingId;
  onClose: () => void;
}) {
  const def = BUILDINGS[id];
  const voc = theme.manifest.vocabulary.buildings?.[id];
  const stat = (label: string, value: ReactNode) => (
    <div className="pd-stat">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
  return (
    <Sheet
      theme={theme}
      kind="building"
      title={`${theme.t('sheet.building')} · ${voc?.short ?? buildingShort(theme, id)}`}
      onClose={onClose}
    >
      <div className="bd-head">
        <span className="bd-ic">
          <Raw html={Art.buildingIcon(id, 66)} />
        </span>
        <div className="bd-id">
          <b>{buildingLabel(theme, id)}</b>
          <small>{buildingDesc(theme, id)}</small>
          <span className={`isl-catpill cat-${def.cat}`}>
            <i />
            {bldCatLabel(theme, def.cat)}
          </span>
        </div>
      </div>
      <div className="pd-stats">
        {stat(
          term(theme, 'doubloon'),
          <>
            <span className="ic">
              <Raw html={Art.miscIcon('coin', 13)} />
            </span>
            {buildingCost(id)}
          </>,
        )}
        {stat(
          term(theme, 'vp'),
          <>
            <span className="ic">
              <Raw html={Art.miscIcon('star', 13)} />
            </span>
            {def.vp}
          </>,
        )}
        {stat(term(theme, 'colonist'), theme.t('game.capacity', { n: def.cap }))}
        {stat(term(theme, 'city'), `${def.spaces} / 2`)}
        {stat(
          term(theme, 'stock'),
          `${g.buildingSupply[id] ?? 0} / ${buildingSupplyCount(id, g.players.length)}`,
        )}
      </div>
      <div className="bd-ability">
        <h4>{buildingLabel(theme, id)}</h4>
        <p>{buildingDesc(theme, id)}</p>
      </div>
      <div className="bd-cost-note">
        {theme.t('game.costBreak', { base: def.cost, quarry: 0, privilege: 0, cost: def.cost })}
      </div>
    </Sheet>
  );
}

export function IslandSheet({
  theme,
  g,
  me,
  onOpenPlayer,
  onClose,
}: {
  theme: ThemeApi;
  g: IslandPlayerView;
  me: IslandPlayerViewEntry;
  onOpenPlayer: (id: string) => void;
  onClose: () => void;
}) {
  const tilesHtml = PLANTATION_IDS.map((tid) => {
    const total = me.island.plantations[tid] ?? 0;
    const st = me.staffed.plantations[tid] ?? 0;
    if (!total) return null;
    return (
      <span key={tid} className={`pd-tile tk-${tid}`}>
        <Raw html={Art.tileIcon(tid, 20)} />
        <span>{`${tileShort(theme, tid)} ×${total}`}</span>
        {st ? (
          <i className="pd-col">
            <Raw html={Art.miscIcon('colonist', 11)} />
            {st}
          </i>
        ) : null}
      </span>
    );
  });
  const quarryHtml =
    (me.island.quarries ?? 0) > 0 ? (
      <span className="pd-tile tk-quarry">
        <Raw html={Art.tileIcon('quarry', 20)} />
        <span>{`${tileShort(theme, 'quarry')} ×${me.island.quarries}`}</span>
        {me.staffed.quarries ? (
          <i className="pd-col">
            <Raw html={Art.miscIcon('colonist', 11)} />
            {me.staffed.quarries}
          </i>
        ) : null}
      </span>
    ) : null;
  const face = (
    <>
      {g.faceup.map((tile, i) => (
        <span key={`${tile}-${i}`} className={`face-card tk-${tile}`}>
          <Raw html={Art.tileIcon(tile, 32)} />
          <span>{tileShort(theme, tile)}</span>
        </span>
      ))}
      {g.quarrySupply > 0 ? (
        <span className="face-card tk-quarry">
          <Raw html={Art.tileIcon('quarry', 32)} />
          <span>{tileShort(theme, 'quarry')}</span>
          <i className="fc-count">×{g.quarrySupply}</i>
        </span>
      ) : null}
    </>
  );
  const others = g.players.filter((p) => p.id !== g.youId);
  return (
    <Sheet theme={theme} kind="island" title={theme.t('sheet.island')} onClose={onClose} tall>
      <div className="island-notes">
        <span className="mini-chip">
          <Raw html={Art.miscIcon('colonist', 13)} />
          {term(theme, 'sanJuan')} <b>{me.sanJuan}</b>
        </span>
        <span className="mini-chip">
          <Raw html={Art.miscIcon('star', 13)} />
          {term(theme, 'vp')} <b>{me.vp}</b>
        </span>
        <span className="mini-chip">
          <Raw html={Art.miscIcon('coin', 13)} />
          {term(theme, 'doubloon')} <b>{me.doubloons}</b>
        </span>
        <span className="mini-chip">
          <Raw html={Art.tileIcon('plant_corn', 13)} />
          {theme.t('game.islandSpaces', { n: me.islandFilled })}
        </span>
      </div>
      <div className="sec-head">
        <h2>{term(theme, 'island')}</h2>
        <span className="sec-right">
          <span className="pill">{theme.t('game.islandSpaces', { n: me.islandFilled })}</span>
        </span>
      </div>
      <div className="pd-tiles">
        {tilesHtml}
        {quarryHtml}
        {!tilesHtml.some(Boolean) && !quarryHtml ? <span className="soft">{theme.t('log.none')}</span> : null}
      </div>
      <div className="sec-head">
        <h2>{term(theme, 'faceup')}</h2>
        <span className="sec-right">
          <span className="pill">{`${g.faceup.length}/${g.players.length + 1}`}</span>
        </span>
      </div>
      <div className="faceup-row">
        {g.faceup.length === 0 && g.quarrySupply === 0 ? (
          <div className="empty-note">
            <Raw html={Art.miscIcon('emptySlot', 28)} />
          </div>
        ) : (
          face
        )}
      </div>
      <div className="mini-stats">
        <div className="mini-stat">
          <Raw html={Art.miscIcon('deckBack', 22)} />
          <span>{theme.t('game.deck', { n: g.deckCount })}</span>
        </div>
        <div className="mini-stat">
          <Raw html={Art.miscIcon('emptySlot', 22)} />
          <span>{theme.t('game.discard', { n: g.discardCount })}</span>
        </div>
        <div className="mini-stat">
          <Raw html={Art.tileIcon('quarry', 22)} />
          <span>{theme.t('game.quarrySupply', { n: g.quarrySupply })}</span>
        </div>
        <div className="mini-stat">
          <Raw html={Art.shipIcon('colonist', 30)} />
          <span>{theme.t('game.colonistShip', { n: g.colonistShip })}</span>
        </div>
        <div className="mini-stat">
          <Raw html={Art.miscIcon('colonist', 22)} />
          <span>{theme.t('game.colonistSupply', { n: g.colonistSupply })}</span>
        </div>
        <div className="mini-stat">
          <Raw html={Art.miscIcon('star', 22)} />
          <span>{theme.t('game.vpPool', { n: g.vpPool })}</span>
        </div>
      </div>
      {others.length > 0 ? (
        <>
          <div className="sec-head">
            <h2>{term(theme, 'island')}</h2>
          </div>
          <div className="opp-list">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`opp-row pseat-${p.seat}`}
                onClick={() => onOpenPlayer(p.id)}
              >
                <Raw html={Art.catFace(p.seat, 28)} />
                <span className="opp-name">{p.nickname}</span>
                <span className="opp-stat">{theme.t('game.islandSpaces', { n: p.islandFilled })}</span>
                <span className="opp-stat">
                  <Raw html={Art.tileIcon('quarry', 13)} />
                  <b>{p.island.quarries}</b>
                </span>
                <span className="opp-stat">
                  <Raw html={Art.miscIcon('colonist', 12)} />
                  <b>{p.totalColonists}</b>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------------------------- end-game confirm */

export function EndConfirm({
  theme,
  risks,
  onCancel,
  onConfirm,
}: {
  theme: ThemeApi;
  risks: EndRisk[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="isl-confirm-backdrop" data-confirm="end" onClick={onCancel}>
      <section
        className="isl-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-label={theme.t('confirm.endTitle')}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="isl-confirm-ic">
          <WarnIcon size={22} />
        </span>
        <h3>{theme.t('confirm.endTitle')}</h3>
        <ul className="isl-confirm-list">
          {risks.map((r, i) => (
            <li key={i}>{endRiskText(theme, r)}</li>
          ))}
        </ul>
        <p className="isl-confirm-note">{theme.t('confirm.endNote')}</p>
        <div className="isl-confirm-actions">
          <button type="button" className="btn-secondary" data-confirm-cancel="1" onClick={onCancel}>
            <span className="btn-tx">{theme.t('confirm.endBack')}</span>
          </button>
          <button type="button" className="btn-primary" data-confirm-go="1" onClick={onConfirm}>
            <span className="btn-tx">{theme.t('confirm.endGo')}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

/** 顶栏左上角退出：继续对局 / 交给托管 / 直接离开（与平台其它玩法一致） */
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
    <Sheet theme={theme} kind="exit" title={theme.t('game.exit.title')} onClose={onClose}>
      <div className="drawer-note isl-exit-note">{theme.t('game.exit.body')}</div>
      <div className="isl-confirm-actions isl-exit-actions">
        <button type="button" className="btn-primary" data-exit-act="stay" onClick={onStay}>
          <span className="btn-tx">{theme.t('game.exit.stay')}</span>
        </button>
        <button type="button" className="btn-secondary" data-exit-act="auto" onClick={onAuto}>
          <span className="btn-tx">{theme.t('game.exit.auto')}</span>
        </button>
        <button type="button" className="btn-secondary" data-exit-act="leave" onClick={onLeave}>
          <span className="btn-tx">{theme.t('game.exit.leave')}</span>
        </button>
      </div>
    </Sheet>
  );
}
