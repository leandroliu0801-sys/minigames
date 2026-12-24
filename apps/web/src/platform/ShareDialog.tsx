import { useState } from 'react';
import { pt } from './i18n';
import { PIcon } from './icons';
import { Dialog } from './ui';

export function ShareDialog({
  code,
  onClose,
  onToast,
}: {
  code: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/?room=${code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    onToast(pt('share.copied'));
  };
  return (
    <Dialog title={pt('share.title')} icon="share" onClose={onClose}>
      <div className="p-dlg-sub">{pt('share.desc')}</div>
      <div className="room-code-big">{code}</div>
      <div className="share-link">{link}</div>
      <div className="p-dlg-actions">
        <button type="button" className="p-btn-ghost" onClick={() => void copy()}>
          <PIcon name={copied ? 'check' : 'copy'} size={14} />
          {copied ? pt('share.copied') : pt('share.copy')}
        </button>
        <button type="button" className="p-btn-primary" onClick={onClose}>
          {pt('share.close')}
        </button>
      </div>
    </Dialog>
  );
}
