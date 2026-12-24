import type { ReactNode } from 'react';
import { avatarAssetPath } from '@boardgame/shared';
import { PIcon, type PIconName } from './icons';

export function Avatar({
  name,
  avatar,
  isBot,
  size,
}: {
  name: string;
  avatar?: string;
  isBot?: boolean;
  size?: 'sm' | 'lg';
}) {
  const src = !isBot ? avatarAssetPath(avatar) : null;
  const ch = (name || '?').trim().slice(0, 1).toUpperCase();
  return (
    <span className={`p-avatar ${size ?? ''} ${isBot ? 'bot' : ''} ${src ? 'pic' : ''}`} aria-hidden="true">
      {isBot ? <PIcon name="robot" size={size === 'lg' ? 22 : 16} /> : src ? <img className="av-img" src={src} alt="" draggable={false} /> : ch}
    </span>
  );
}

export function Overlay({
  children,
  variant,
  onClose,
}: {
  children: ReactNode;
  variant?: 'sheet' | 'center';
  onClose?: () => void;
}) {
  return (
    <div
      className={`p-overlay ${variant === 'sheet' ? 'sheet-overlay' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {children}
    </div>
  );
}

export function Sheet({
  title,
  icon,
  onClose,
  children,
}: {
  title?: string;
  icon?: PIconName;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Overlay variant="sheet" onClose={onClose}>
      <div className="p-sheet" role="dialog" aria-modal="true">
        <div className="p-sheet-handle" />
        <button type="button" className="p-sheet-close" aria-label="close" onClick={onClose}>
          <PIcon name="close" size={13} />
        </button>
        {title && (
          <h3 className="p-sheet-title">
            {icon && <PIcon name={icon} size={18} />}
            {title}
          </h3>
        )}
        {children}
      </div>
    </Overlay>
  );
}

export function Dialog({
  title,
  icon,
  onClose,
  children,
}: {
  title?: ReactNode;
  icon?: PIconName;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <Overlay onClose={onClose}>
      <div className="p-dialog" role="dialog" aria-modal="true">
        {title && (
          <div className="p-dlg-title">
            {icon && <PIcon name={icon} size={17} />}
            <span>{title}</span>
          </div>
        )}
        {children}
      </div>
    </Overlay>
  );
}
