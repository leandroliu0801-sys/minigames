import { useMemo, type CSSProperties } from 'react';
import type { RoomStatePayload } from '@boardgame/shared';
import { useTheme } from '../theme/ThemeContext';
import { ChatInput, ChatMessages } from './Chat';
import { pt } from './i18n';
import { PIcon } from './icons';
import { Avatar } from './ui';

/**
 * 通用「子集选择」配置元信息：由玩法插件通过 meta.configOptions.regionSelection 声明，
 * 房间界面只按这份数据渲染选项与校验（数量按当前人数取自 countByPlayers，且所选需连通），
 * 选项名称来自当前主题包 vocabulary（不出现任何具体玩法词汇）。
 */
interface RegionSelectionMeta {
  optionKey: string;
  modeKey: string;
  items: string[];
  adjacency: Record<string, string[]>;
  countByPlayers: Record<string, number>;
}

function isConnectedPick(picked: string[], meta: RegionSelectionMeta): boolean {
  if (picked.length === 0) return false;
  const set = new Set(picked);
  const seen = new Set<string>([picked[0]]);
  const queue = [picked[0]];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const nb of meta.adjacency[cur] ?? []) {
      if (set.has(nb) && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return seen.size === set.size;
}

/** 切到自选时预填一组数量正确且连通的默认选择（从列表首个开始沿邻接扩展） */
function pickConnectedDefault(meta: RegionSelectionMeta, need: number): string[] {
  const first = meta.items[0];
  if (need <= 0 || !first) return [];
  const out: string[] = [first];
  for (let guard = 0; guard < meta.items.length + 4 && out.length < need; guard += 1) {
    const frontier: string[] = [];
    for (const id of out) {
      for (const nb of meta.adjacency[id] ?? []) {
        if (!out.includes(nb) && !frontier.includes(nb)) frontier.push(nb);
      }
    }
    if (!frontier.length) break;
    out.push(frontier[0]);
  }
  return out.sort();
}

interface RoomScreenProps {
  room: RoomStatePayload;
  maxPlayers: number;
  configOptions?: Record<string, unknown>;
  onReady: (ready: boolean) => void;
  onAddBot: () => void;
  onRemoveBot: (userId: string) => void;
  onUpdateConfig: (config: Record<string, unknown>) => void;
  onStart: () => void;
  onLeave: () => void;
  onShare: () => void;
  onSendChat: (text: string) => void;
}

export function RoomScreen({
  room,
  maxPlayers,
  configOptions,
  onReady,
  onAddBot,
  onRemoveBot,
  onUpdateConfig,
  onStart,
  onLeave,
  onShare,
  onSendChat,
}: RoomScreenProps) {
  const theme = useTheme();
  const selfId = room.youId;
  const members = useMemo(
    () => room.members.slice().sort((a, b) => a.seat - b.seat),
    [room.members],
  );
  const self = members.find((m) => m.userId === selfId);
  const isHost = room.roomInfo.hostId === selfId;
  const cfg = room.roomInfo.config as {
    targetPoints?: number;
    turnTimeoutSeconds?: number;
    regionsMode?: string;
    regions?: string[];
  };
  const hasTarget = typeof cfg.targetPoints === 'number';
  const targetPoints = hasTarget ? (cfg.targetPoints as number) : 0;
  const turnTimeoutSeconds = typeof cfg.turnTimeoutSeconds === 'number' ? cfg.turnTimeoutSeconds : 120;
  // 限时文案：整分钟显示「2 分钟」，其余显示「秒」
  const timeoutText = (sec: number) =>
    sec >= 60 && sec % 60 === 0 ? pt('room.minutes', { min: sec / 60 }) : pt('room.seconds', { sec });

  const regionSel = (configOptions?.regionSelection ?? null) as RegionSelectionMeta | null;
  const needRegions = regionSel ? (regionSel.countByPlayers[String(members.length)] ?? 0) : 0;
  const regionMode: 'auto' | 'manual' = regionSel && cfg.regionsMode === 'manual' ? 'manual' : 'auto';
  const rawPicked = Array.isArray(cfg.regions) ? cfg.regions : [];
  const pickedRegions = regionSel ? regionSel.items.filter((id) => rawPicked.includes(id)) : [];
  const regionValid = !regionSel || regionMode === 'auto' || (pickedRegions.length === needRegions && isConnectedPick(pickedRegions, regionSel));
  const setRegionMode = (mode: 'auto' | 'manual') => {
    if (!regionSel) return;
    if (mode === 'auto') onUpdateConfig({ [regionSel.modeKey]: 'auto', [regionSel.optionKey]: [] });
    else onUpdateConfig({ [regionSel.modeKey]: 'manual', [regionSel.optionKey]: pickConnectedDefault(regionSel, needRegions) });
  };
  const toggleRegion = (id: string) => {
    if (!regionSel) return;
    const next = pickedRegions.includes(id) ? pickedRegions.filter((x) => x !== id) : [...pickedRegions, id].sort();
    onUpdateConfig({ [regionSel.modeKey]: 'manual', [regionSel.optionKey]: next });
  };

  const targetOpts = Array.isArray(configOptions?.targetPoints)
    ? (configOptions!.targetPoints as number[])
    : [];
  const timeoutOpts = Array.isArray(configOptions?.turnTimeoutSeconds)
    ? (configOptions!.turnTimeoutSeconds as number[])
    : [];

  const othersReady = members.every((m) => m.isBot || m.isHost || m.ready);
  let startLabel = pt('room.start');
  let startDisabled = false;
  let footerHint = '';
  if (members.length < 2) {
    startLabel = pt('room.needMore');
    startDisabled = true;
  } else if (!othersReady) {
    startLabel = pt('room.waitAll');
    startDisabled = true;
  } else if (!regionValid) {
    startDisabled = true;
    if (isHost) footerHint = theme.t('room.regionInvalid');
  }

  return (
    <div className="screen screen-room">
      <div className="topbar">
        <button type="button" className="p-icon-btn" aria-label={pt('room.leave')} onClick={onLeave}>
          <PIcon name="back" size={18} />
        </button>
        <div className="tb-title">
          {pt('room.code')} <b>{room.roomInfo.code}</b>
        </div>
        <button type="button" className="p-pill sm" onClick={onShare}>
          <PIcon name="share" size={13} />
          {pt('room.share')}
        </button>
      </div>

      <div className="room-theme">
        <span className="rt-logo">
          <img src={theme.asset(theme.manifest.assets.logo)} alt="" />
        </span>
        <div className="rt-main">
          <b>{theme.manifest.vocabulary.gameTitle}</b>
          <span>
            {pt('room.members', { n: members.length, max: maxPlayers })} · {theme.manifest.tagline}
          </span>
        </div>
        <span className="rt-cfg">
          {hasTarget && (
            <>
              {pt('room.target', { points: targetPoints, unit: theme.scoreUnit })}
              <br />
            </>
          )}
          {pt('room.timeout', { time: timeoutText(turnTimeoutSeconds) })}
          {regionSel && (
            <>
              <br />
              {theme.t('room.regionTitle')}：
              {regionMode === 'auto' ? theme.t('room.regionAuto') : pickedRegions.map((id) => theme.regionName(id)).join('、')}
            </>
          )}
        </span>
      </div>

      {isHost && (targetOpts.length > 0 || timeoutOpts.length > 0 || !!regionSel) && (
        <div className="cfg-editor">
          {targetOpts.length > 0 && (
            <div className="cfg-row">
              <span className="cfg-label">{pt('room.configTarget')}</span>
              <div className="cfg-opts">
                {targetOpts.map((v) => (
                  <button
                    type="button"
                    key={v}
                    className={`cfg-opt ${targetPoints === v ? 'on' : ''}`}
                    onClick={() => onUpdateConfig({ targetPoints: v })}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}
          {timeoutOpts.length > 0 && (
            <div className="cfg-row">
              <span className="cfg-label">{pt('room.configTimeout')}</span>
              <div className="cfg-opts">
                {timeoutOpts.map((v) => (
                  <button
                    type="button"
                    key={v}
                    className={`cfg-opt ${turnTimeoutSeconds === v ? 'on' : ''}`}
                    onClick={() => onUpdateConfig({ turnTimeoutSeconds: v })}
                  >
                    {timeoutText(v)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {regionSel && (
            <div className="cfg-region">
              <div className="cfg-row">
                <span className="cfg-label">{theme.t('room.regionTitle')}</span>
                <div className="cfg-opts">
                  <button
                    type="button"
                    className={`cfg-opt ${regionMode === 'auto' ? 'on' : ''}`}
                    onClick={() => setRegionMode('auto')}
                  >
                    {theme.t('room.regionAuto')}
                  </button>
                  <button
                    type="button"
                    className={`cfg-opt ${regionMode === 'manual' ? 'on' : ''}`}
                    onClick={() => setRegionMode('manual')}
                  >
                    {theme.t('room.regionManual')}
                  </button>
                </div>
              </div>
              {regionMode === 'auto' ? (
                <div className="cfg-note">{theme.t('room.regionAutoNote')}</div>
              ) : (
                <>
                  <div className="cfg-chips">
                    {regionSel.items.map((id, idx) => {
                      const on = pickedRegions.includes(id);
                      return (
                        <button
                          type="button"
                          key={id}
                          className={`cfg-chip ${on ? 'on' : ''}`}
                          style={{ '--dot': `var(--g-region-${idx + 1})` } as CSSProperties}
                          aria-pressed={on}
                          onClick={() => toggleRegion(id)}
                        >
                          <i />
                          {theme.regionName(id)}
                        </button>
                      );
                    })}
                  </div>
                  <div className={`cfg-note ${regionValid ? 'ok' : 'warn'}`}>
                    {regionValid
                      ? theme.t('room.regionOk', { list: pickedRegions.map((id) => theme.regionName(id)).join('、') })
                      : pickedRegions.length === needRegions
                        ? theme.t('room.regionConnect')
                        : theme.t('room.regionHint', { have: pickedRegions.length, need: needRegions })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="seat-list">
        {members.map((m, i) => {
          const isSelf = m.userId === selfId;
          return (
            <div className={`seat ${m.online ? '' : 'offline'}`} key={m.userId}>
              <span className="seat-no">{i + 1}</span>
              <Avatar name={m.nickname} avatar={m.avatar} isBot={m.isBot} />
              <div className="seat-info">
                <b>{m.nickname}</b>
                <div className="seat-tags">
                  {m.isHost && <span className="p-tag pink">{pt('room.host')}</span>}
                  {isSelf && <span className="p-tag">{pt('room.you')}</span>}
                  {m.isBot && <span className="p-tag">{pt('room.bot')}</span>}
                  {!m.online && !m.isBot && <span className="p-tag warn">{pt('room.offline')}</span>}
                  {m.auto && !m.isBot && <span className="p-tag warn">{pt('room.auto')}</span>}
                </div>
              </div>
              {isSelf && !m.isBot ? (
                m.isHost ? (
                  <span className="ready-pill static on">
                    <PIcon name="check" size={12} />
                    {pt('room.readyOn')}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={`ready-pill ${m.ready ? 'on' : ''}`}
                    onClick={() => onReady(!m.ready)}
                  >
                    {m.ready && <PIcon name="check" size={12} />}
                    {m.ready ? pt('room.readyOn') : pt('room.ready')}
                  </button>
                )
              ) : (
                <>
                  {isHost && m.isBot && (
                    <button
                      type="button"
                      className="p-icon-btn"
                      style={{ width: 26, height: 26, fontSize: 12 }}
                      aria-label={pt('room.removeBot')}
                      title={pt('room.removeBot')}
                      onClick={() => onRemoveBot(m.userId)}
                    >
                      <PIcon name="close" size={12} />
                    </button>
                  )}
                  <span className={`ready-pill static ${m.ready ? 'on' : ''}`}>
                    {m.ready ? pt('room.readyOn') : pt('room.readyOff')}
                  </span>
                </>
              )}
            </div>
          );
        })}
        {isHost && members.length < maxPlayers && (
          <div className="seat add-seat">
            <span className="seat-no">{members.length + 1}</span>
            <button type="button" className="add-bot-btn" onClick={onAddBot}>
              <PIcon name="plus" size={13} />
              {pt('room.addBot')}
            </button>
            <button type="button" className="add-invite-btn" onClick={onShare}>
              {pt('room.invite')}
            </button>
          </div>
        )}
      </div>

      <div className="chat-panel">
        <ChatMessages messages={room.chatHistory} selfId={selfId} />
        <ChatInput onSend={onSendChat} />
      </div>

      <div className="room-footer">
        {isHost ? (
          <button type="button" className="p-btn-primary wide" disabled={startDisabled} onClick={onStart}>
            {startLabel}
          </button>
        ) : (
          <button
            type="button"
            className={self?.ready ? 'p-btn-ghost wide' : 'p-btn-primary wide'}
            onClick={() => onReady(!self?.ready)}
          >
            {self?.ready ? pt('room.unready') : pt('room.ready')}
          </button>
        )}
        <div className="room-footer-hint">{footerHint || (isHost ? theme.t('room.waiting') : pt('room.waitingHost'))}</div>
      </div>
    </div>
  );
}
